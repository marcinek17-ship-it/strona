// =====================================================================
// 7. SILNIK GRY MATCH-3 (LOGIKA, POWER-UPY, FUZJE, BOSS 2x2, REZONATOR)
// =====================================================================
const gameCanvas = document.getElementById('game-canvas');
const gCtx = gameCanvas.getContext('2d');
const lobbyBgCanvas = document.getElementById('lobby-bg-canvas');
const lBgCtx = lobbyBgCanvas.getContext('2d');
const gameBgCanvas = document.getElementById('game-bg-canvas');
const gBgCtx = gameBgCanvas.getContext('2d');

let tileUidCounter = 1;
const gameState = {
    active: false,
    busy: false,
    levelDef: null,
    rows: 7,
    cols: 7,
    grid: [],
    movesLeft: 25,
    score: 0,
    goals: [],
    selected: null,
    activeBooster: null,
    particles: [],
    beams: [],
    shockwaves: [],
    spikes: [],
    wisps: [],
    floatingTexts: [],
    boss: null,
    enemies: [],
    curseDestroyed: false,
    cellSize: 48,
    offsetX: 0,
    offsetY: 0
};

// =====================================================================
// ŁADOWANIE TŁA LOBBY Z FOLDERU assets/ (ch1_0..ch1_5, ch2_0..ch2_5)
// =====================================================================
const LOBBY_BG_IMAGES = { 1: {}, 2: {} };

function preloadLobbyBackgrounds() {
    const manifest = {
        1: [0, 1, 2, 3, 4, 5],
        2: [0, 1, 2, 3, 4, 5]
    };
    Object.entries(manifest).forEach(([chStr, steps]) => {
        const ch = Number(chStr);
        steps.forEach(st => {
            const img = new Image();
            img.onload = () => {
                if (img.naturalWidth > 0) LOBBY_BG_IMAGES[ch][st] = img;
            };
            img.onerror = () => {
                // Brakujący plik nie blokuje ani nie wysypuje gry
            };
            img.src = `assets/ch${ch}_${st}.jpg`;
        });
    });
}

// Zwraca załadowany obrazek dla danego rozdziału i etapu (lub najbliższy niższy istniejący)
function getLobbyBgImage(chapterId, step) {
    const map = LOBBY_BG_IMAGES[chapterId];
    if (!map) return null;
    for (let s = Math.max(0, step); s >= 0; s--) {
        if (map[s] && map[s].complete && map[s].naturalWidth > 0) {
            return map[s];
        }
    }
    return null;
}

// Rysuje obrazek w trybie cover (wypełnia cały ekran bez rozciągania)
function drawImageCover(ctx, img, w, h, alpha = 1, scale = 1) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let drawW, drawH;
    if (imgRatio > boxRatio) {
        drawH = h * scale;
        drawW = drawH * imgRatio;
    } else {
        drawW = w * scale;
        drawH = drawW / imgRatio;
    }
    const dx = (w - drawW) * 0.5;
    const dy = (h - drawH) * 0.5;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
}

// Animacja pokazu budowy w tle Lobby (1,5s crossfade + rozbłysk + złote iskierki)
const lobbyAnim = {
    active: false,
    popChapter: 0,
    popStep: 0,
    prevStep: 0,
    targetChapter: 0,
    targetStep: 0,
    popStart: 0,
    popDuration: 1500,
    sparkles: [],
    timerId: null
};

function triggerLobbyBuildEffect(chapterId, stepNum, onComplete = null, transitionTarget = null) {
    const prevStep = Math.max(0, stepNum - 1);
    lobbyAnim.active = true;
    lobbyAnim.popChapter = chapterId;
    lobbyAnim.popStep = stepNum;
    lobbyAnim.prevStep = prevStep;
    lobbyAnim.targetChapter = transitionTarget ? transitionTarget.chapterId : chapterId;
    lobbyAnim.targetStep = transitionTarget ? transitionTarget.step : stepNum;
    lobbyAnim.popStart = performance.now();
    lobbyAnim.popDuration = 1500;

    const lobbyScreen = document.getElementById('lobby-screen');
    if (lobbyScreen) lobbyScreen.classList.add('cutscene-active');

    const w = lobbyBgCanvas.getBoundingClientRect().width || 380;
    const h = lobbyBgCanvas.getBoundingClientRect().height || 720;
    const cx = w / 2;
    const baseY = h * 0.54;

    for (let i = 0; i < 52; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 5.0;
        lobbyAnim.sparkles.push({
            x: cx + (Math.random() - 0.5) * 180,
            y: baseY + (Math.random() - 0.5) * 130,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.6,
            life: 1,
            decay: 0.014 + Math.random() * 0.012,
            size: 2.8 + Math.random() * 4.2,
            color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#fde047' : '#f59e0b')
        });
    }

    if (lobbyAnim.timerId) clearTimeout(lobbyAnim.timerId);
    lobbyAnim.timerId = setTimeout(() => {
        lobbyAnim.active = false;
        lobbyAnim.timerId = null;
        if (lobbyScreen) lobbyScreen.classList.remove('cutscene-active');
        if (typeof onComplete === 'function') onComplete();
    }, lobbyAnim.popDuration);
}

// Poziomy 1–20: tylko pierwsze 5 żywiołów; od poziomu 21: wszystkie 6 żywiołów (w tym 'nova')
function getActiveElements() {
    const lvlId = gameState.levelDef ? gameState.levelDef.id : 1;
    return lvlId >= 21 ? ELEMENTS : ELEMENTS.slice(0, 5);
}

function randomElementId() {
    const pool = getActiveElements();
    return pool[Math.floor(Math.random() * pool.length)].id;
}

function createTile(element, power = POWER_TYPES.NONE, r = 0, c = 0, yOffset = 0) {
    return {
        uid: tileUidCounter++,
        element,
        power,
        drawX: c,
        drawY: r + yOffset,
        vy: 0,
        bounceOffset: 0,
        bounceVel: 0,
        scale: 1
    };
}

function waitMs(ms) {
    return new Promise(res => setTimeout(res, ms));
}

function spawnParticles(r, c, color, count = 10) {
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 3.8;
        gameState.particles.push({
            x: gameState.offsetX + (c + 0.5) * gameState.cellSize,
            y: gameState.offsetY + (r + 0.5) * gameState.cellSize,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.8,
            life: 1,
            size: 2.5 + Math.random() * 4,
            color
        });
    }
}

function spawnBeam(r1, c1, r2, c2, color = '#38bdf8', decay = 0.09) {
    gameState.beams.push({
        x1: gameState.offsetX + (c1 + 0.5) * gameState.cellSize,
        y1: gameState.offsetY + (r1 + 0.5) * gameState.cellSize,
        x2: gameState.offsetX + (c2 + 0.5) * gameState.cellSize,
        y2: gameState.offsetY + (r2 + 0.5) * gameState.cellSize,
        color,
        life: 1,
        decay
    });
}

function spawnShockwave(r, c, color = '#fde047', maxCells = 2.6, duration = 420, lineWidth = 6) {
    gameState.shockwaves.push({
        x: gameState.offsetX + (c + 0.5) * gameState.cellSize,
        y: gameState.offsetY + (r + 0.5) * gameState.cellSize,
        maxR: maxCells * gameState.cellSize,
        color,
        lineWidth,
        start: performance.now(),
        duration
    });
}

function spawnFloatingText(r, c, text, color = '#fde047') {
    gameState.floatingTexts.push({
        x: gameState.offsetX + (c + 0.5) * gameState.cellSize,
        y: gameState.offsetY + (r + 0.35) * gameState.cellSize,
        text,
        color,
        life: 1
    });
}

function getGoalIconHTML(goal) {
    let spriteKey = 'elem_fire';
    if (goal.type === 'ice') spriteKey = 'obstacle_ice_2';
    else if (goal.type === 'moss') spriteKey = 'obstacle_moss';
    else if (goal.type === 'stone') spriteKey = 'obstacle_stone_2';
    else if (goal.type === 'resonator') spriteKey = 'obstacle_resonator_2';
    else if (goal.type === 'boss') spriteKey = 'obstacle_boss';
    else if (goal.type === 'enemy') spriteKey = 'enemy_guard';
    else if (goal.type === 'key') spriteKey = 'item_key';
    else if (goal.type === 'curse') spriteKey = 'obstacle_curse';
    else if (goal.type === 'element') spriteKey = `elem_${goal.element}`;
    return `<canvas class="goal-sprite-canvas" width="52" height="52" data-sprite="${spriteKey}"></canvas>`;
}

function updateGameHUD() {
    const movesEl = document.getElementById('hud-moves');
    movesEl.textContent = gameState.movesLeft;
    movesEl.classList.toggle('low', gameState.movesLeft <= 5);

    document.getElementById('hud-level-tag').textContent = `Poz. ${gameState.levelDef.id}`;
    document.getElementById('hud-score').textContent = gameState.score;

    const th = gameState.levelDef.starThresholds;
    const maxTh = th[2];
    const pct = Math.min(100, (gameState.score / maxTh) * 100);
    document.getElementById('hud-score-fill').style.width = `${pct}%`;
    document.getElementById('hud-star-1').classList.toggle('lit', gameState.score >= th[0]);
    document.getElementById('hud-star-2').classList.toggle('lit', gameState.score >= th[1]);
    document.getElementById('hud-star-3').classList.toggle('lit', gameState.score >= th[2]);

    const goalsWrap = document.getElementById('hud-goals');
    goalsWrap.innerHTML = gameState.goals.map(g => `
        <div class="goal-chip">
            ${getGoalIconHTML(g)}
            <span class="goal-count ${g.remaining <= 0 ? 'done' : ''}">${g.remaining <= 0 ? '✓' : g.type === 'key' ? (g.count-g.remaining)+'/'+g.count : g.remaining}</span>
        </div>
    `).join('');

    goalsWrap.querySelectorAll('canvas[data-sprite]').forEach(cv => {
        const sp = SPRITE_CACHE[cv.dataset.sprite];
        if (sp) {
            const ctx = cv.getContext('2d');
            ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.drawImage(sp, 0, 0, cv.width, cv.height);
        }
    });

    document.getElementById('cnt-hammer').textContent = player.boosters.hammer || 0;
    document.getElementById('cnt-swap').textContent = player.boosters.swap || 0;
    document.getElementById('cnt-shuffle').textContent = player.boosters.shuffle || 0;
}

function registerGoalProgress(type, element = null) {
    gameState.goals.forEach(g => {
        if (g.remaining <= 0) return;
        if (g.type === type && (type !== 'element' || g.element === element)) {
            g.remaining = Math.max(0, g.remaining - 1);
        }
    });
}

function trackPowerUsageStat(powerType) {
    addEventStat('power_any', 1);
    if (powerType === POWER_TYPES.ROCKET_H || powerType === POWER_TYPES.ROCKET_V) addEventStat('power_rocket', 1);
    else if (powerType === POWER_TYPES.BOMB) addEventStat('power_bomb', 1);
    else if (powerType === POWER_TYPES.WISP) addEventStat('power_wisp', 1);
    else if (powerType === POWER_TYPES.ORB) addEventStat('power_orb', 1);
}

function findAllMatches() {
    const matchedSet = new Set();
    const groups = [];
    const squares = [];

    // Poziome
    for (let r = 0; r < gameState.rows; r++) {
        let c = 0;
        while (c < gameState.cols) {
            const cell = gameState.grid[r][c];
            if (!cell.active || !cell.tile || cell.stone > 0 || cell.resonator > 0 || cell.resonatorFiring || cell.boss || cell.tile.power !== POWER_TYPES.NONE) {
                c++;
                continue;
            }
            const elem = cell.tile.element;
            let end = c + 1;
            while (
                end < gameState.cols &&
                gameState.grid[r][end].active &&
                gameState.grid[r][end].stone === 0 &&
                gameState.grid[r][end].resonator === 0 &&
                !gameState.grid[r][end].resonatorFiring &&
                !gameState.grid[r][end].boss &&
                gameState.grid[r][end].tile &&
                gameState.grid[r][end].tile.power === POWER_TYPES.NONE &&
                gameState.grid[r][end].tile.element === elem
            ) end++;
            if (end - c >= 3) {
                const cells = [];
                for (let k = c; k < end; k++) {
                    matchedSet.add(`${r},${k}`);
                    cells.push({ r, c: k });
                }
                groups.push({ dir: 'h', element: elem, cells });
            }
            c = end;
        }
    }

    // Pionowe
    for (let c = 0; c < gameState.cols; c++) {
        let r = 0;
        while (r < gameState.rows) {
            const cell = gameState.grid[r][c];
            if (!cell.active || !cell.tile || cell.stone > 0 || cell.resonator > 0 || cell.resonatorFiring || cell.boss || cell.tile.power !== POWER_TYPES.NONE) {
                r++;
                continue;
            }
            const elem = cell.tile.element;
            let end = r + 1;
            while (
                end < gameState.rows &&
                gameState.grid[end][c].active &&
                gameState.grid[end][c].stone === 0 &&
                gameState.grid[end][c].resonator === 0 &&
                !gameState.grid[end][c].resonatorFiring &&
                !gameState.grid[end][c].boss &&
                gameState.grid[end][c].tile &&
                gameState.grid[end][c].tile.power === POWER_TYPES.NONE &&
                gameState.grid[end][c].tile.element === elem
            ) end++;
            if (end - r >= 3) {
                const cells = [];
                for (let k = r; k < end; k++) {
                    matchedSet.add(`${k},${c}`);
                    cells.push({ r: k, c });
                }
                groups.push({ dir: 'v', element: elem, cells });
            }
            r = end;
        }
    }

    // Kwadraty 2x2 -> Śmigiełko
    for (let r = 0; r < gameState.rows - 1; r++) {
        for (let c = 0; c < gameState.cols - 1; c++) {
            const a = gameState.grid[r][c];
            const b = gameState.grid[r][c + 1];
            const d = gameState.grid[r + 1][c];
            const e = gameState.grid[r + 1][c + 1];
            if (
                a.active && b.active && d.active && e.active &&
                a.stone === 0 && b.stone === 0 && d.stone === 0 && e.stone === 0 &&
                a.resonator === 0 && b.resonator === 0 && d.resonator === 0 && e.resonator === 0 &&
                !a.resonatorFiring && !b.resonatorFiring && !d.resonatorFiring && !e.resonatorFiring &&
                !a.boss && !b.boss && !d.boss && !e.boss &&
                a.tile && b.tile && d.tile && e.tile &&
                a.tile.power === POWER_TYPES.NONE && b.tile.power === POWER_TYPES.NONE &&
                d.tile.power === POWER_TYPES.NONE && e.tile.power === POWER_TYPES.NONE &&
                a.tile.element === b.tile.element &&
                a.tile.element === d.tile.element &&
                a.tile.element === e.tile.element
            ) {
                const cells = [{ r, c }, { r, c: c + 1 }, { r: r + 1, c }, { r: r + 1, c: c + 1 }];
                cells.forEach(p => matchedSet.add(`${p.r},${p.c}`));
                squares.push({ element: a.tile.element, cells });
            }
        }
    }

    return { matchedSet, groups, squares };
}

const ENEMY_TYPES={
 key_guard:{name:'Strażnik Kluczy',size:1,hp:8,phases:[{every:3,abilities:['key']}],keyLimit:3},
 shadow_mage:{name:'Mag Cienia',size:1,hp:8,phases:[{every:4,abilities:['curse']}]},
 boss20:{name:'Kryształowy Strażnik',size:2,hp:24,boss:true,phases:[{every:5,abilities:['ice']}]},
 boss40:{name:'Strażnik Kryształowej Zatoki',size:2,hp:36,boss:true,phases:[{every:4,abilities:['ice','barrier']},{at:18,every:3,abilities:['ice','barrier','curse']}]}
};
const COLLECTIBLE_TYPES={key:{goal:'key',stat:'keys_collected',sprite:'item_key'}};
const CARDINALS=[[-1,0],[1,0],[0,-1],[0,1]];
function tileIsCollectible(t){return !!t&&!!COLLECTIBLE_TYPES[t.item];}
function createCollectible(item,r,c){const t=createTile(item,'collectible',r,c,0);t.item=item;return t;}
function makeEnemy(def,idx){const cfg=ENEMY_TYPES[def.type];return {...def,...cfg,id:'enemy_'+idx,maxHp:cfg.hp,hp:cfg.hp,phase:0,turns:cfg.phases[0].every,abilityIndex:0,barrier:0,keysCreated:0,hitFlash:0};}
function damageBoss(amount,r,c,special=false){
 const enemy=gameState.grid[r]?.[c]?.enemy;if(!enemy||enemy.hp<=0)return;
 if(enemy.barrier){if(!special){spawnFloatingText(r,c,'BARIERA','#7dd3fc');return;}enemy.barrier=0;spawnShockwave(r,c,'#7dd3fc',2,300,4);}
 const dmg=Math.min(enemy.hp,Math.max(1,amount));enemy.hp-=dmg;enemy.hitFlash=1;gameState.score+=dmg*130;
 if(enemy.boss)for(let i=0;i<dmg;i++)registerGoalProgress('boss');
 spawnParticles(r,c,'#f43f5e',14);spawnFloatingText(r,c,'-'+dmg+' HP','#fda4af');
 if(enemy.hp<=0){if(!enemy.boss)registerGoalProgress('enemy');spawnShockwave(r,c,'#fde047',3,500,6);
 for(let rr=enemy.r;rr<enemy.r+enemy.size;rr++)for(let cc=enemy.c;cc<enemy.c+enemy.size;cc++){const cell=gameState.grid[rr][cc];cell.boss=false;cell.enemy=null;spawnParticles(rr,cc,'#e879f9',16);}return;}
 const next=enemy.phases[enemy.phase+1];if(next&&enemy.hp<=next.at){enemy.phase++;enemy.turns=next.every;enemy.abilityIndex=0;enemy.phaseChanged=true;spawnShockwave(r,c,'#e879f9',4,600,7);spawnFloatingText(r,c,'FAZA '+(enemy.phase+1),'#fde047');}
}
function updateCurseGoal(){const n=gameState.grid.flat().filter(c=>c.curse).length;for(const g of gameState.goals)if(g.type==='curse'&&g.all){g.remaining=n;g.count=Math.max(g.count,n);}}
function destroyCurse(r,c){const cell=gameState.grid[r]?.[c];if(!cell?.curse)return;cell.curse=false;gameState.curseDestroyed=true;gameState.score+=90;addEventStat('obs_curse',1);addEventStat('obs_any',1);updateCurseGoal();spawnParticles(r,c,'#c084fc',12);spawnShockwave(r,c,'#c084fc',1.2,260,3);}
function eligible(cell){return cell?.active&&cell.tile&&!tileIsCollectible(cell.tile)&&!cell.exit&&!cell.ice&&!cell.stone&&!cell.moss&&!cell.resonator&&!cell.resonatorFiring&&!cell.boss&&!cell.curse;}
function putCurse(r,c){const cell=gameState.grid[r]?.[c];if(!eligible(cell)||gameState.grid.flat().filter(t=>t.curse).length>=(gameState.levelDef.curseLimit||0))return false;cell.curse=true;updateCurseGoal();spawnShockwave(r,c,'#a855f7',1.5,300,4);return true;}
function spreadCurse(){if(gameState.curseDestroyed)return;const candidates=[];gameState.grid.forEach((row,r)=>row.forEach((cell,c)=>{if(cell.curse)for(const [dr,dc] of CARDINALS)if(eligible(gameState.grid[r+dr]?.[c+dc]))candidates.push([r+dr,c+dc]);}));if(candidates.length)putCurse(...candidates[Math.floor(Math.random()*candidates.length)]);}
function canReachExit(r,c){const seen=new Set(),queue=[[r,c]];while(queue.length){const [rr,cc]=queue.shift(),k=rr+','+cc;if(seen.has(k))continue;seen.add(k);const cell=gameState.grid[rr]?.[cc];if(!cell?.active||cell.boss)continue;if(cell.exit)return true;for(const dc of [-1,0,1]){let nr=rr+1;if(!dc)while(nr<gameState.rows&&!gameState.grid[nr][cc].active)nr++;if(gameState.grid[nr]?.[cc+dc]?.active)queue.push([nr,cc+dc]);}}return false;}
function collectAtExits(){let found=false;gameState.grid.forEach((row,r)=>row.forEach((cell,c)=>{if(!cell.exit||!tileIsCollectible(cell.tile))return;const item=COLLECTIBLE_TYPES[cell.tile.item];cell.tile=null;found=true;registerGoalProgress(item.goal);addEventStat(item.stat,1);gameState.score+=150;spawnShockwave(r,c,'#fde047',2,350,4);spawnFloatingText(r,c,'KLUCZ!','#fde047');}));return found;}
function runEnemyAbility(enemy,ability){
 const cells=[];gameState.grid.forEach((row,r)=>row.forEach((cell,c)=>cells.push({cell,r,c})));
 const adj=({r,c})=>((r===enemy.r-1||r===enemy.r+enemy.size)&&c>=enemy.c&&c<enemy.c+enemy.size)||((c===enemy.c-1||c===enemy.c+enemy.size)&&r>=enemy.r&&r<enemy.r+enemy.size);
 if(ability==='barrier'){enemy.barrier=2;spawnShockwave(enemy.r,enemy.c,'#38bdf8',2.4,400,5);return true;}
 if(ability==='ice'){const targets=cells.filter(p=>adj(p)&&eligible(p.cell)).sort(()=>Math.random()-.5).slice(0,2);for(const {cell,r,c} of targets){cell.ice=1;cell.generatedIce=true;spawnParticles(r,c,'#bae6fd',14);}return !!targets.length;}
 if(ability==='curse'){const a=cells.filter(p=>eligible(p.cell));if(!a.length)return false;const p=a[Math.floor(Math.random()*a.length)];return putCurse(p.r,p.c);}
 if(ability==='key'&&enemy.keysCreated<enemy.keyLimit){const a=cells.filter(p=>p.r<Math.ceil(gameState.rows/3)&&eligible(p.cell)&&p.cell.tile.power===POWER_TYPES.NONE&&canReachExit(p.r,p.c));if(!a.length)return false;const p=a[Math.floor(Math.random()*a.length)];p.cell.tile=createCollectible('key',p.r,p.c);enemy.keysCreated++;let g=gameState.goals.find(g=>g.type==='key');if(!g){g={type:'key',count:0,remaining:0};gameState.goals.push(g);}g.count++;g.remaining++;spawnShockwave(p.r,p.c,'#fde047',1.5,300,4);return true;}return false;
}
async function advanceEnemies(){for(const enemy of gameState.enemies){if(enemy.hp<=0)continue;if(enemy.barrier)enemy.barrier--;if(enemy.phaseChanged){enemy.phaseChanged=false;continue;}if(--enemy.turns>0)continue;const phase=enemy.phases[enemy.phase];enemy.turns=phase.every;const ability=phase.abilities[enemy.abilityIndex++%phase.abilities.length];if(runEnemyAbility(enemy,ability)){spawnFloatingText(enemy.r,enemy.c,{ice:'LÓD',barrier:'BARIERA',curse:'KLĄTWA',key:'KLUCZ'}[ability],'#f0abfc');await waitMs(180);}}}
// Zsynchronizowany wystrzał Rezonatora:
// Rezonator pozostaje na polu w rozbłysku przez 160 ms, wystrzeliwuje 4 ostre kolce w sąsiednie pola,
// a w momencie uderzenia (160 ms) niszczy sąsiadów i rozpada się razem z nimi!
async function launchResonatorSpikes(r, c, targets) {
    const originCell = gameState.grid[r]?.[c];
    if (originCell) originCell.resonatorFiring = true;

    const startX = gameState.offsetX + (c + 0.5) * gameState.cellSize;
    const startY = gameState.offsetY + (r + 0.5) * gameState.cellSize;
    const now = performance.now();
    const duration = 165;

    const launched = targets.map(t => {
        const endX = gameState.offsetX + (t.c + 0.5) * gameState.cellSize;
        const endY = gameState.offsetY + (t.r + 0.5) * gameState.cellSize;
        const angle = Math.atan2(endY - startY, endX - startX);
        const spike = {
            x: startX,
            y: startY,
            startX,
            startY,
            endX,
            endY,
            angle,
            start: now,
            duration
        };
        gameState.spikes.push(spike);
        return { spike, target: t };
    });

    await waitMs(duration);

    gameState.spikes = gameState.spikes.filter(s => !launched.some(l => l.spike === s));
    if (originCell) {
        originCell.resonatorFiring = false;
        spawnParticles(r, c, '#fb7185', 14);
        spawnParticles(r, c, '#fde047', 10);
    }

    const blastDamaged = new Set();
    const followUpTasks = [];
    const triggeredPowers = new Set();

    launched.forEach(({ target }) => {
        spawnParticles(target.r, target.c, '#f43f5e', 12);
        spawnParticles(target.r, target.c, '#fde047', 8);
        destroyCell(target.r, target.c, triggeredPowers, blastDamaged, followUpTasks);
    });

    await drainAsyncTasks(followUpTasks);
}

function triggerResonatorBlast(r, c, triggeredPowers = new Set(), asyncTasks = null) {
    const range = 1;
    spawnFloatingText(r, c, 'SALWA +', '#fb7185');

    const targets = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    dirs.forEach(([dr, dc]) => {
        for (let step = 1; step <= range; step++) {
            const nr = r + dr * step;
            const nc = c + dc * step;
            if (nr < 0 || nr >= gameState.rows || nc < 0 || nc >= gameState.cols) break;
            if (!gameState.grid[nr][nc].active) continue;
            targets.push({ r: nr, c: nc });
        }
    });

    if (targets.length === 0) return;

    if (asyncTasks) {
        asyncTasks.push(launchResonatorSpikes(r, c, targets));
    } else {
        const blastDamaged = new Set();
        targets.forEach(t => {
            spawnParticles(t.r, t.c, '#f43f5e', 10);
            destroyCell(t.r, t.c, triggeredPowers, blastDamaged, null);
        });
    }
}

function damageObstacleAt(r, c, damagedSet = null, triggeredPowers = null, asyncTasks = null, special = false) {
    if (r < 0 || r >= gameState.rows || c < 0 || c >= gameState.cols) return;
    const key = `${r},${c}`;
    if (damagedSet && damagedSet.has(key)) return;
    const cell = gameState.grid[r][c];
    if (!cell.active) return;

    if (cell.boss) {
        const k=cell.enemy?.id||key;if(damagedSet?.has(k))return;if(damagedSet)damagedSet.add(k);damageBoss(1,r,c,special);return;
    }
    if(cell.curse){if(damagedSet)damagedSet.add(key);destroyCurse(r,c);return;}
    if (cell.resonator > 0) {
        if (damagedSet) damagedSet.add(key);
        cell.resonator -= 1;
        gameState.score += 110;
        spawnParticles(r, c, cell.resonator === 1 ? '#fb7185' : '#38bdf8', 12);
        if (cell.resonator === 0) {
            registerGoalProgress('resonator');
            addEventStat('obs_resonator', 1);
            addEventStat('obs_any', 1);
            triggerResonatorBlast(r, c, triggeredPowers || new Set(), asyncTasks);
        } else {
            spawnFloatingText(r, c, 'UZBROJONY!', '#fda4af');
        }
        return;
    }
    if (cell.stone > 0) {
        if (damagedSet) damagedSet.add(key);
        cell.stone -= 1;
        gameState.score += 90;
        spawnParticles(r, c, '#d6d3d1', 10);
        if (cell.stone === 0) {
            registerGoalProgress('stone');
            addEventStat('obs_stone', 1);
            addEventStat('obs_any', 1);
            spawnParticles(r, c, '#fde047', 12);
        }
        return;
    }
    if (cell.ice > 0) {
        if (damagedSet) damagedSet.add(key);
        cell.ice -= 1;
        gameState.score += 75;
        spawnParticles(r, c, '#bae6fd', 10);
        if (cell.ice === 0) {
            if(!cell.generatedIce)registerGoalProgress('ice');cell.generatedIce=false;
            addEventStat('obs_ice', 1);
            addEventStat('obs_any', 1);
        }
    }
}

function pickWispTarget(excludeSet = new Set()) {
    const candidates = [];
    const needIce = gameState.goals.some(g => g.type === 'ice' && g.remaining > 0);
    const needMoss = gameState.goals.some(g => g.type === 'moss' && g.remaining > 0);
    const needStone = gameState.goals.some(g => g.type === 'stone' && g.remaining > 0);
    const needResonator = gameState.goals.some(g => g.type === 'resonator' && g.remaining > 0);
    const needBoss = gameState.goals.some(g => ['boss','enemy'].includes(g.type) && g.remaining > 0);
    const neededElems = new Set(gameState.goals.filter(g => g.type === 'element' && g.remaining > 0).map(g => g.element));

    for (let rr = 0; rr < gameState.rows; rr++) {
        for (let cc = 0; cc < gameState.cols; cc++) {
            const key = `${rr},${cc}`;
            if (excludeSet.has(key)) continue;
            const t = gameState.grid[rr][cc];
            if (!t.active) continue;
            if (t.boss && needBoss) candidates.push({ r: rr, c: cc, prio: 6 + Math.random() * 0.5 });
            else if(t.curse)candidates.push({r:rr,c:cc,prio:5.8});
            else if (t.resonator > 0 && needResonator) candidates.push({ r: rr, c: cc, prio: 5.5 + Math.random() * 0.5 });
            else if (t.stone > 0 && needStone) candidates.push({ r: rr, c: cc, prio: 5 + Math.random() * 0.5 });
            else if (t.ice > 0 && needIce) candidates.push({ r: rr, c: cc, prio: 4.5 + Math.random() * 0.5 });
            else if (t.moss > 0 && needMoss) candidates.push({ r: rr, c: cc, prio: 4 + Math.random() * 0.5 });
            else if (t.tile && neededElems.has(t.tile.element)) candidates.push({ r: rr, c: cc, prio: 3 + Math.random() * 0.5 });
            else if (t.tile && !tileIsCollectible(t.tile)) candidates.push({ r: rr, c: cc, prio: 1 + Math.random() });
        }
    }
    candidates.sort((a, b) => b.prio - a.prio);
    return candidates[0] || null;
}

async function launchWispFlight(fromR, fromC, target, extraPayload = null) {
    if (!target) return;
    const startX = gameState.offsetX + (fromC + 0.5) * gameState.cellSize;
    const startY = gameState.offsetY + (fromR + 0.5) * gameState.cellSize;
    const endX = gameState.offsetX + (target.c + 0.5) * gameState.cellSize;
    const endY = gameState.offsetY + (target.r + 0.5) * gameState.cellSize;
    const ctrlX = (startX + endX) / 2 + (Math.random() - 0.5) * 110;
    const ctrlY = Math.min(startY, endY) - 65 - Math.random() * 25;

    const wispObj = { x: startX, y: startY, rot: 0 };
    gameState.wisps.push(wispObj);

    const dur = 380;
    const t0 = performance.now();
    while (true) {
        const p = Math.min(1, (performance.now() - t0) / dur);
        const inv = 1 - p;
        wispObj.x = inv * inv * startX + 2 * inv * p * ctrlX + p * p * endX;
        wispObj.y = inv * inv * startY + 2 * inv * p * ctrlY + p * p * endY;
        wispObj.rot += 0.45;
        if (p >= 1) break;
        await waitMs(16);
    }

    gameState.wisps = gameState.wisps.filter(w => w !== wispObj);
    spawnShockwave(target.r, target.c, '#38bdf8', 1.5, 280, 5);

    const asyncTasks = [];
    if (extraPayload === POWER_TYPES.BOMB) {
        spawnShockwave(target.r, target.c, '#fb923c', 2.4, 340, 6);
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                destroyCell(target.r + dr, target.c + dc, new Set(), null, asyncTasks);
            }
        }
    } else if (extraPayload === POWER_TYPES.ROCKET_H) {
        spawnBeam(target.r, 0, target.r, gameState.cols - 1, '#38bdf8');
        for (let cc = 0; cc < gameState.cols; cc++) destroyCell(target.r, cc, new Set(), null, asyncTasks);
    } else if (extraPayload === POWER_TYPES.ROCKET_V) {
        spawnBeam(0, target.c, gameState.rows - 1, target.c, '#38bdf8');
        for (let rr = 0; rr < gameState.rows; rr++) destroyCell(rr, target.c, new Set(), null, asyncTasks);
    } else {
        destroyCell(target.r, target.c, new Set(), null, asyncTasks);
    }
    await drainAsyncTasks(asyncTasks);
}

async function runOrbDischargeSequence(originR, originC, targetElement, transformPower = null) {
    const targets = [];
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            const cell = gameState.grid[r][c];
            if (cell.active && cell.tile && cell.stone === 0 && cell.resonator === 0 && !cell.resonatorFiring && !cell.boss && cell.tile.element === targetElement) {
                targets.push({ r, c });
            }
        }
    }

    spawnShockwave(originR, originC, '#e879f9', 3.4, 520, 7);
    for (const t of targets) {
        spawnBeam(originR, originC, t.r, t.c, '#f0abfc');
        spawnParticles(t.r, t.c, '#fde047', 5);
        if (transformPower && gameState.grid[t.r][t.c].tile) {
            const pw = transformPower === 'rocket_random'
                ? (Math.random() < 0.5 ? POWER_TYPES.ROCKET_H : POWER_TYPES.ROCKET_V)
                : transformPower;
            gameState.grid[t.r][t.c].tile.power = pw;
            addEventStat('power_created',1);
        }
        await waitMs(28);
    }

    await waitMs(120);
    const asyncTasks = [];
    const triggered = new Set();
    for (const t of targets) {
        destroyCell(t.r, t.c, triggered, null, asyncTasks);
    }
    await drainAsyncTasks(asyncTasks);
}

function activatePowerAt(r, c, powerType, triggeredPowers = new Set(), damagedSet = null, asyncTasks = null, orbTargetElem = null) {
    const key = `${r},${c}`;
    if (triggeredPowers.has(key)) return;
    triggeredPowers.add(key);
    if(!damagedSet)damagedSet=new Set();
    trackPowerUsageStat(powerType);

    if (powerType === POWER_TYPES.ROCKET_H) {
        spawnBeam(r, 0, r, gameState.cols - 1, '#38bdf8');
        for (let cc = 0; cc < gameState.cols; cc++) destroyCell(r, cc, triggeredPowers, damagedSet, asyncTasks);
    } else if (powerType === POWER_TYPES.ROCKET_V) {
        spawnBeam(0, c, gameState.rows - 1, c, '#38bdf8');
        for (let rr = 0; rr < gameState.rows; rr++) destroyCell(rr, c, triggeredPowers, damagedSet, asyncTasks);
    } else if (powerType === POWER_TYPES.BOMB) {
        spawnShockwave(r, c, '#fb923c', 2.3, 360, 7);
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                destroyCell(r + dr, c + dc, triggeredPowers, damagedSet, asyncTasks);
            }
        }
    } else if (powerType === POWER_TYPES.WISP) {
        const usedTargets = new Set([key]);
        for (let i = 0; i < 3; i++) {
            const tgt = pickWispTarget(usedTargets);
            if (tgt) {
                usedTargets.add(`${tgt.r},${tgt.c}`);
                if (asyncTasks) asyncTasks.push(launchWispFlight(r, c, tgt));
            }
        }
    } else if (powerType === POWER_TYPES.ORB) {
        const elem = orbTargetElem || randomElementId();
        if (asyncTasks) asyncTasks.push(runOrbDischargeSequence(r, c, elem));
    }
}

function destroyCell(r, c, triggeredPowers = new Set(), damagedSet = null, asyncTasks = null) {
    if (r < 0 || r >= gameState.rows || c < 0 || c >= gameState.cols) return;
    const cell = gameState.grid[r][c];
    if (!cell.active || tileIsCollectible(cell.tile)) return;
    if(cell.curse)destroyCurse(r,c);

    if (cell.boss) {
        damageObstacleAt(r, c, damagedSet, triggeredPowers, asyncTasks,true);
        return;
    }
    if (cell.resonator > 0 || cell.resonatorFiring) {
        if (cell.resonator > 0) damageObstacleAt(r, c, damagedSet, triggeredPowers, asyncTasks);
        return;
    }
    if (cell.stone > 0) {
        damageObstacleAt(r, c, damagedSet, triggeredPowers, asyncTasks);
        return;
    }
    if (cell.ice > 0) {
        damageObstacleAt(r, c, damagedSet, triggeredPowers, asyncTasks);
        return;
    }
    if (cell.moss > 0) {
        cell.moss = 0;
        gameState.score += 65;
        registerGoalProgress('moss');
        addEventStat('obs_moss', 1);
        addEventStat('obs_any', 1);
        spawnParticles(r, c, '#4ade80', 10);
    }

    if (!cell.tile) return;
    const tile = cell.tile;
    cell.tile = null;
    gameState.score += 50;

    const elemDef = ELEMENTS.find(e => e.id === tile.element);
    spawnParticles(r, c, elemDef ? elemDef.color : '#fde047', 8);

    if (tile.power === POWER_TYPES.NONE) {
        registerGoalProgress('element', tile.element);
        addEventStat(`elem_${tile.element}`, 1);
        addEventStat('elem_any', 1);
    } else {
        activatePowerAt(r, c, tile.power, triggeredPowers, damagedSet, asyncTasks);
    }
}

async function drainAsyncTasks(tasks) {
    if (tasks && tasks.length > 0) await Promise.all(tasks);
}

function canSwapForMatch(r,c,nr,nc){
    const a=gameState.grid[r]?.[c],b=gameState.grid[nr]?.[nc];
    if(isCellBlockedForFall(a)||isCellBlockedForFall(b)||!a.tile||!b.tile)return false;
    const ka=tileIsCollectible(a.tile),kb=tileIsCollectible(b.tile);
    if(ka&&kb)return false;
    if((ka&&!canReachExit(nr,nc))||(kb&&!canReachExit(r,c)))return false;
    if((ka&&b.tile.power!==POWER_TYPES.NONE)||(kb&&a.tile.power!==POWER_TYPES.NONE))return false;
    if(!ka&&!kb&&(a.tile.power!==POWER_TYPES.NONE||b.tile.power!==POWER_TYPES.NONE))return true;
    const tmp=a.tile;a.tile=b.tile;b.tile=tmp;
    const ok=findAllMatches().matchedSet.size>0;
    b.tile=a.tile;a.tile=tmp;return ok;
}
function hasPossibleMoves(){
    for(let r=0;r<gameState.rows;r++)for(let c=0;c<gameState.cols;c++){
        const cell=gameState.grid[r][c];
        if(isCellBlockedForFall(cell)||!cell.tile)continue;
        if(!tileIsCollectible(cell.tile)&&cell.tile.power!==POWER_TYPES.NONE)return true;
        if(canSwapForMatch(r,c,r,c+1)||canSwapForMatch(r,c,r+1,c))return true;
    }return false;
}
async function reshuffleBoardForMoves(silent=false){
    const cells=[],tiles=[];
    for(const row of gameState.grid)for(const cell of row){
        if(!isCellBlockedForFall(cell)&&cell.tile&&cell.tile.power===POWER_TYPES.NONE){cells.push(cell);tiles.push(cell.tile);}
    }
    const original=tiles.slice(),colors=original.map(t=>t.element);
    let valid=false;
    for(let attempt=0;attempt<120;attempt++){
        for(let i=tiles.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
        cells.forEach((cell,idx)=>{cell.tile=tiles[idx];});
        if(findAllMatches().matchedSet.size===0&&hasPossibleMoves()){valid=true;break;}
    }
    // A very constrained board may have no valid permutation. Change only movable normal jewels,
    // leaving collectibles, enemies, powers, obstacles and all level goals untouched.
    if(!valid)for(let attempt=0;attempt<160;attempt++){
        for(const cell of cells)cell.tile.element=randomElementId();
        if(findAllMatches().matchedSet.size===0&&hasPossibleMoves()){valid=true;break;}
    }
    if(!valid){cells.forEach((cell,i)=>{cell.tile=original[i];cell.tile.element=colors[i];});return false;}
    if(!silent){showToast('Przetasowano planszę!');await waitMs(220);}return true;
}

function isCellBlockedForFall(cell) {
    return !cell || !cell.active || cell.ice > 0 || cell.stone > 0 || cell.resonator > 0 || cell.resonatorFiring || cell.boss;
}

// Naturalna grawitacja: klocki najpierw opadają pionowo, potem zsuwają się po skosie,
// a funkcja czeka dokładnie do momentu, aż wszystkie klocki fizycznie wylądują na swoich miejscach!
async function applyGravityAndRefill() {
    const topActiveRow = Array(gameState.cols).fill(-1);
    for (let c = 0; c < gameState.cols; c++) {
        for (let r = 0; r < gameState.rows; r++) {
            if (gameState.grid[r][c].active) { topActiveRow[c] = r; break; }
        }
    }
    const spawnedInCol = Array(gameState.cols).fill(0);
    let moved = true;
    let guard = 0;

    while (moved && guard < 300) {
        moved = false;
        guard++;

        // 1. Spadanie pionowe w kolumnach
        for (let c = 0; c < gameState.cols; c++) {
            for (let r = gameState.rows - 1; r >= 0; r--) {
                const dest = gameState.grid[r][c];
                if (dest.tile || isCellBlockedForFall(dest)) continue;
                for (let sr = r - 1; sr >= 0; sr--) {
                    const src = gameState.grid[sr][c];
                    if (!src.active) continue;
                    if (isCellBlockedForFall(src)) break;
                    if (src.tile) {
                        if(tileIsCollectible(src.tile)&&!canReachExit(r,c))break;
                        dest.tile = src.tile;
                        src.tile = null;
                        moved = true;
                        break;
                    }
                }
            }
        }

        if(collectAtExits())moved=true;
        // 2. Dopełnianie od góry każdej kolumny
        for (let c = 0; c < gameState.cols; c++) {
            const tr = topActiveRow[c];
            if (tr === -1) continue;
            const topCell = gameState.grid[tr][c];
            if (!topCell.tile && !isCellBlockedForFall(topCell)) {
                spawnedInCol[c] += 1;
                topCell.tile = createTile(randomElementId(), POWER_TYPES.NONE, tr, c, -1.05 - (spawnedInCol[c] - 1) * 1.1);
                moved = true;
            }
        }

        // 3. Zsuwanie po skosie tylko do pól zablokowanych od góry przeszkodą
        if (!moved) {
            for (let r = gameState.rows - 1; r >= 1; r--) {
                for (let c = 0; c < gameState.cols; c++) {
                    const dest = gameState.grid[r][c];
                    if (dest.tile || isCellBlockedForFall(dest)) continue;
                    const dirs = ((r + c) % 2 === 0) ? [-1, 1] : [1, -1];
                    for (const dc of dirs) {
                        const sc = c + dc;
                        if (sc < 0 || sc >= gameState.cols) continue;
                        const src = gameState.grid[r - 1][sc];
                        if (src && src.tile && !isCellBlockedForFall(src) && (!tileIsCollectible(src.tile)||canReachExit(r,c))) {
                            dest.tile = src.tile;
                            src.tile = null;
                            moved = true;
                            break;
                        }
                    }
                }
            }
        }
    }

    collectAtExits();
    // Czekamy, aż wszystkie klocki faktycznie dolecą na swoje docelowe pola (maks. 650 ms)
    const maxWaitStart = performance.now();
    while (performance.now() - maxWaitStart < 650) {
        let anyFalling = false;
        for (let r = 0; r < gameState.rows; r++) {
            for (let c = 0; c < gameState.cols; c++) {
                const t = gameState.grid[r][c].tile;
                if (t && (Math.abs(r - t.drawY) > 0.04 || Math.abs(c - t.drawX) > 0.04)) {
                    anyFalling = true;
                    break;
                }
            }
            if (anyFalling) break;
        }
        if (!anyFalling) break;
        await waitMs(16);
    }
    await waitMs(55);
}

async function processBoardCascade(preferredPivot = null) {
    let combo = 0;
    while (true) {
        const { matchedSet, groups, squares } = findAllMatches();
        if (matchedSet.size === 0) break;
        combo++;

        const powersToSpawn = [];
        const cellMembership = new Map();
        groups.forEach((g, idx) => {
            g.cells.forEach(p => {
                const k = `${p.r},${p.c}`;
                if (!cellMembership.has(k)) cellMembership.set(k, []);
                cellMembership.get(k).push(idx);
            });
        });

        const usedGroupIdx = new Set();
        groups.forEach((g, idx) => {
            if (g.cells.length >= 5) {
                usedGroupIdx.add(idx);
                const piv = preferredPivot && g.cells.some(p => p.r === preferredPivot.r && p.c === preferredPivot.c)
                    ? preferredPivot : g.cells[Math.floor(g.cells.length / 2)];
                powersToSpawn.push({ r: piv.r, c: piv.c, element: g.element, power: POWER_TYPES.ORB });
            }
        });

        cellMembership.forEach((idxs, key) => {
            if (idxs.length >= 2 && idxs.every(i => !usedGroupIdx.has(i))) {
                idxs.forEach(i => usedGroupIdx.add(i));
                const [r, c] = key.split(',').map(Number);
                powersToSpawn.push({ r, c, element: groups[idxs[0]].element, power: POWER_TYPES.BOMB });
            }
        });

        groups.forEach((g, idx) => {
            if (!usedGroupIdx.has(idx) && g.cells.length === 4) {
                usedGroupIdx.add(idx);
                const piv = preferredPivot && g.cells.some(p => p.r === preferredPivot.r && p.c === preferredPivot.c)
                    ? preferredPivot : g.cells[1];
                powersToSpawn.push({
                    r: piv.r, c: piv.c, element: g.element,
                    power: g.dir === 'h' ? POWER_TYPES.ROCKET_V : POWER_TYPES.ROCKET_H
                });
            }
        });

        squares.forEach(sq => {
            const piv = preferredPivot && sq.cells.some(p => p.r === preferredPivot.r && p.c === preferredPivot.c)
                ? preferredPivot : sq.cells[0];
            if (!powersToSpawn.some(sp => sp.r === piv.r && sp.c === piv.c)) {
                powersToSpawn.push({ r: piv.r, c: piv.c, element: sq.element, power: POWER_TYPES.WISP });
            }
        });

        const damagedSet = new Set();
        const obstacleNeighbors = new Set();
        matchedSet.forEach(key => {
            const [r, c] = key.split(',').map(Number);
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
                const nr = r + dr, nc = c + dc;
                const adj = gameState.grid[nr]?.[nc];
                if (adj && adj.active && (adj.ice > 0 || adj.stone > 0 || adj.resonator > 0 || adj.boss || adj.curse)) {
                    obstacleNeighbors.add(`${nr},${nc}`);
                }
            });
        });

        const asyncTasks = [];
        const triggeredPowers = new Set();
        matchedSet.forEach(key => {
            const [r, c] = key.split(',').map(Number);
            destroyCell(r, c, triggeredPowers, damagedSet, asyncTasks);
        });
        obstacleNeighbors.forEach(key => {
            const [r, c] = key.split(',').map(Number);
            damageObstacleAt(r, c, damagedSet, triggeredPowers, asyncTasks);
        });

        await drainAsyncTasks(asyncTasks);

        const usedSpawnKeys = new Set();
        powersToSpawn.forEach(sp => {
            const k = `${sp.r},${sp.c}`;
            const cell = gameState.grid[sp.r][sp.c];
            if (!usedSpawnKeys.has(k) && cell.active && !cell.tile && cell.ice === 0 && cell.stone === 0 && cell.resonator === 0 && !cell.resonatorFiring && !cell.boss) {
                usedSpawnKeys.add(k);
                cell.tile = createTile(sp.element, sp.power, sp.r, sp.c, 0);
                addEventStat('power_created',1);
            }
        });

        if (combo >= 2) {
            gameState.score += combo * 60;
            spawnFloatingText(Math.floor(gameState.rows / 2), Math.floor(gameState.cols / 2), `COMBO x${combo}!`, '#fde047');
        }

        preferredPivot = null;
        updateGameHUD();
        await waitMs(110);
        await applyGravityAndRefill();
    }
}

async function executePowerFusion(r1, c1, r2, c2) {
    const cellA = gameState.grid[r1][c1];
    const cellB = gameState.grid[r2][c2];
    const pA = cellA.tile.power;
    const pB = cellB.tile.power;
    const elemA = cellA.tile.element;
    const elemB = cellB.tile.element;

    addEventStat('power_combo', 1);
    trackPowerUsageStat(pA);
    trackPowerUsageStat(pB);

    cellA.tile = null;
    cellB.tile = null;

    const asyncTasks = [];
    const triggered = new Set();
    const damaged = new Set();

    if (pA === POWER_TYPES.ORB && pB === POWER_TYPES.ORB) {
        spawnShockwave(r2, c2, '#fde047', 6, 600, 10);
        for (let r = 0; r < gameState.rows; r++) {
            for (let c = 0; c < gameState.cols; c++) {
                destroyCell(r, c, triggered, damaged, asyncTasks);
            }
        }
    } else if (pA === POWER_TYPES.ORB || pB === POWER_TYPES.ORB) {
        const otherP = pA === POWER_TYPES.ORB ? pB : pA;
        const otherE = pA === POWER_TYPES.ORB ? elemB : elemA;
        const tPow = (otherP === POWER_TYPES.ROCKET_H || otherP === POWER_TYPES.ROCKET_V) ? 'rocket_random' : otherP;
        asyncTasks.push(runOrbDischargeSequence(r2, c2, otherE, tPow));
    } else if (pA === POWER_TYPES.BOMB && pB === POWER_TYPES.BOMB) {
        spawnShockwave(r2, c2, '#fb923c', 3.4, 480, 9);
        for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
                destroyCell(r2 + dr, c2 + dc, triggered, damaged, asyncTasks);
            }
        }
    } else if ((pA === POWER_TYPES.BOMB && (pB === POWER_TYPES.ROCKET_H || pB === POWER_TYPES.ROCKET_V)) ||
               (pB === POWER_TYPES.BOMB && (pA === POWER_TYPES.ROCKET_H || pA === POWER_TYPES.ROCKET_V))) {
        for (let d = -1; d <= 1; d++) {
            if (r2 + d >= 0 && r2 + d < gameState.rows) {
                spawnBeam(r2 + d, 0, r2 + d, gameState.cols - 1, '#fb923c');
                for (let cc = 0; cc < gameState.cols; cc++) destroyCell(r2 + d, cc, triggered, damaged, asyncTasks);
            }
            if (c2 + d >= 0 && c2 + d < gameState.cols) {
                spawnBeam(0, c2 + d, gameState.rows - 1, c2 + d, '#fb923c');
                for (let rr = 0; rr < gameState.rows; rr++) destroyCell(rr, c2 + d, triggered, damaged, asyncTasks);
            }
        }
    } else if (pA === POWER_TYPES.WISP || pB === POWER_TYPES.WISP) {
        const otherP = pA === POWER_TYPES.WISP ? pB : pA;
        const count = otherP === POWER_TYPES.WISP ? 6 : 3;
        const used = new Set();
        for (let i = 0; i < count; i++) {
            const tgt = pickWispTarget(used);
            if (tgt) {
                used.add(`${tgt.r},${tgt.c}`);
                const payload = otherP === POWER_TYPES.WISP ? null : otherP;
                asyncTasks.push(launchWispFlight(r2, c2, tgt, payload));
            }
        }
    } else {
        spawnBeam(r2, 0, r2, gameState.cols - 1, '#38bdf8');
        spawnBeam(0, c2, gameState.rows - 1, c2, '#38bdf8');
        for (let cc = 0; cc < gameState.cols; cc++) destroyCell(r2, cc, triggered, damaged, asyncTasks);
        for (let rr = 0; rr < gameState.rows; rr++) destroyCell(rr, c2, triggered, damaged, asyncTasks);
    }

    await drainAsyncTasks(asyncTasks);
}

async function attemptSwap(r1, c1, r2, c2) {
    if (gameState.busy || !gameState.active) return;
    const cellA = gameState.grid[r1]?.[c1];
    const cellB = gameState.grid[r2]?.[c2];
    if (!cellA?.active || !cellB?.active || Math.abs(r1-r2)+Math.abs(c1-c2)!==1) return;

    if (cellA.boss || cellB.boss) {
        spawnFloatingText(cellA.boss ? r1 : r2, cellA.boss ? c1 : c2, 'BOSS!', '#fda4af');
        return;
    }
    if (cellA.stone > 0 || cellB.stone > 0 || cellA.resonator > 0 || cellB.resonator > 0 || cellA.resonatorFiring || cellB.resonatorFiring || cellA.ice > 0 || cellB.ice > 0) return;
    if (!cellA.tile || !cellB.tile) return;

    const isFreeSwap = gameState.activeBooster === 'swap';
    gameState.busy = true;
    gameState.selected = null;

    const pA = tileIsCollectible(cellA.tile)?POWER_TYPES.NONE:cellA.tile.power;
    const pB = tileIsCollectible(cellB.tile)?POWER_TYPES.NONE:cellB.tile.power;
    if((tileIsCollectible(cellA.tile)||tileIsCollectible(cellB.tile))&&(pA!==POWER_TYPES.NONE||pB!==POWER_TYPES.NONE)){gameState.busy=false;return;}
    if((tileIsCollectible(cellA.tile)&&!canReachExit(r2,c2))||(tileIsCollectible(cellB.tile)&&!canReachExit(r1,c1))){gameState.busy=false;return;}
    gameState.curseDestroyed=false;

    if (pA !== POWER_TYPES.NONE && pB !== POWER_TYPES.NONE) {
        if (isFreeSwap) {
            setActiveBooster(null);
            player.boosters.swap = Math.max(0, player.boosters.swap - 1);
            addEventStat('boosters_used', 1);
            savePlayerState();
        } else {
            gameState.movesLeft = Math.max(0, gameState.movesLeft - 1);
        }
        await executePowerFusion(r1, c1, r2, c2);
        updateGameHUD();
        await waitMs(150);
        await applyGravityAndRefill();
        await processBoardCascade();
        await finishTurnCheck(true);
        return;
    }

    if (pA === POWER_TYPES.ORB || pB === POWER_TYPES.ORB) {
        if (isFreeSwap) {
            setActiveBooster(null);
            player.boosters.swap = Math.max(0, player.boosters.swap - 1);
            addEventStat('boosters_used', 1);
            savePlayerState();
        } else {
            gameState.movesLeft = Math.max(0, gameState.movesLeft - 1);
        }
        const orbR = pA === POWER_TYPES.ORB ? r1 : r2;
        const orbC = pA === POWER_TYPES.ORB ? c1 : c2;
        const targetElem = pA === POWER_TYPES.ORB ? cellB.tile.element : cellA.tile.element;
        gameState.grid[orbR][orbC].tile = null;
        trackPowerUsageStat(POWER_TYPES.ORB);
        await runOrbDischargeSequence(orbR, orbC, targetElem);
        updateGameHUD();
        await waitMs(140);
        await applyGravityAndRefill();
        await processBoardCascade();
        await finishTurnCheck(true);
        return;
    }

    const tmp = cellA.tile;
    cellA.tile = cellB.tile;
    cellB.tile = tmp;
    await waitMs(140);

    const hasMatch = findAllMatches().matchedSet.size > 0;
    const hasSinglePower = (pA !== POWER_TYPES.NONE || pB !== POWER_TYPES.NONE);

    if (!hasMatch && !hasSinglePower && !isFreeSwap) {
        cellB.tile = cellA.tile;
        cellA.tile = tmp;
        await waitMs(130);
        gameState.busy = false;
        return;
    }

    if (isFreeSwap) {
        setActiveBooster(null);
        player.boosters.swap = Math.max(0, player.boosters.swap - 1);
        addEventStat('boosters_used', 1);
        savePlayerState();
    } else {
        gameState.movesLeft = Math.max(0, gameState.movesLeft - 1);
    }

    if (hasSinglePower && !hasMatch) {
        const asyncTasks = [];
        const triggered = new Set();
        if (cellA.tile && cellA.tile.power !== POWER_TYPES.NONE) destroyCell(r1, c1, triggered, null, asyncTasks);
        if (cellB.tile && cellB.tile.power !== POWER_TYPES.NONE) destroyCell(r2, c2, triggered, null, asyncTasks);
        await drainAsyncTasks(asyncTasks);
        updateGameHUD();
        await waitMs(140);
        await applyGravityAndRefill();
    }

    await processBoardCascade({ r: r2, c: c2 });
    await finishTurnCheck(true);
}

async function finishTurnCheck(validTurn=false) {
    // A free swap may deliver a key without producing a match or a cascade.
    if(collectAtExits()){await applyGravityAndRefill();await processBoardCascade();}
    if(validTurn && !gameState.goals.every(g=>g.remaining<=0)){await advanceEnemies();spreadCurse();updateCurseGoal();}
    if(!validTurn)for(const enemy of gameState.enemies)enemy.phaseChanged=false;
    if (!gameState.goals.every(g => g.remaining <= 0) && gameState.movesLeft > 0 && !hasPossibleMoves()) {
        if(!await reshuffleBoardForMoves(false)){
            gameState.active=false;gameState.busy=false;savePlayerState();
            openModal('Brak dostępnych ruchów','Nie znaleziono prawidłowego przetasowania. Możesz rozpocząć ponownie.',[
                {text:'Spróbuj ponownie',className:'btn-primary',onClick:()=>{closeModal();startLevel(gameState.levelDef.id);}},
                {text:'Wróć do lobby',className:'btn-secondary',onClick:()=>{closeModal();returnToLobby();}}
            ]);return;
        }
    }
    updateGameHUD();
    gameState.busy = false;
    checkWinOrLose();
    savePlayerState();
}

async function handleCellTap(r, c) {
    if (gameState.busy || !gameState.active) return;
    const cell = gameState.grid[r]?.[c];
    if (!cell || !cell.active) return;

    if (gameState.activeBooster === 'hammer') {
        if(tileIsCollectible(cell.tile))return;gameState.curseDestroyed=false;
        gameState.busy = true;
        setActiveBooster(null);
        player.boosters.hammer = Math.max(0, player.boosters.hammer - 1);
        addEventStat('boosters_used', 1);
        savePlayerState();
        spawnBeam(0, c, r, c, '#fde047');
        const asyncTasks = [];
        if (cell.boss) {
            damageBoss(2, r, c,true);
        } else {
            destroyCell(r, c, new Set(), null, asyncTasks);
        }
        await drainAsyncTasks(asyncTasks);
        updateGameHUD();
        await waitMs(220);
        await applyGravityAndRefill();
        await processBoardCascade();
        await finishTurnCheck(false);
        return;
    }

    if (cell.boss) {
        spawnFloatingText(r, c, 'DOPASUJ OBOK!', '#fda4af');
        return;
    }
    if (cell.stone > 0 || cell.resonator > 0 || cell.resonatorFiring || cell.ice > 0 || !cell.tile) return;

    if (!gameState.selected && !tileIsCollectible(cell.tile) && cell.tile.power !== POWER_TYPES.NONE && gameState.activeBooster !== 'swap') {
        gameState.busy = true;gameState.curseDestroyed=false;
        gameState.movesLeft = Math.max(0, gameState.movesLeft - 1);
        const asyncTasks = [];
        destroyCell(r, c, new Set(), null, asyncTasks);
        await drainAsyncTasks(asyncTasks);
        updateGameHUD();
        await waitMs(150);
        await applyGravityAndRefill();
        await processBoardCascade();
        await finishTurnCheck(true);
        return;
    }

    if (!gameState.selected) {
        gameState.selected = { r, c };
        return;
    }

    const prev = gameState.selected;
    if (prev.r === r && prev.c === c) {
        gameState.selected = null;
        return;
    }

    if (Math.abs(prev.r - r) + Math.abs(prev.c - c) === 1) {
        await attemptSwap(prev.r, prev.c, r, c);
    } else {
        gameState.selected = { r, c };
    }
}

function setActiveBooster(name) {
    gameState.activeBooster = gameState.activeBooster === name ? null : name;
    document.getElementById('btn-booster-hammer').classList.toggle('active', gameState.activeBooster === 'hammer');
    document.getElementById('btn-booster-swap').classList.toggle('active', gameState.activeBooster === 'swap');
}

function checkWinOrLose() {
    const won = gameState.goals.every(g => g.remaining <= 0);
    if (won) {
        gameState.active = false;
        const th = gameState.levelDef.starThresholds;
        // Score tier remains a monetary multiplier, not a star reward.
        const scoreTier = gameState.score >= th[2] ? 3 : (gameState.score >= th[1] ? 2 : 1);
        const isBoss = !!gameState.levelDef.isBossLevel;
        const bossBonus = isBoss ? 200 : 0;
        const id = gameState.levelDef.id;
        const firstWin = !player.completedLevels.includes(id);
        const totalStarsEarned = firstWin ? 1 : 0;
        const coinsEarned = firstWin || isDeveloperMode() ? 75 + scoreTier * 30 + gameState.movesLeft * 5 + bossBonus : 0;
        player.coins += coinsEarned;
        if (firstWin) {
            player.completedLevels.push(id);
            if (isDeveloperMode()) {
                player.stars += 1;
                player.altarStars += 1;
            } else syncCampaignStars(player);
            addEventStat('levels_won', 1);
            addEventStat('stars_earned', 1);
            if (isBoss) addEventStat('bosses_won', 1);
            addEventStat('enemies_won',gameState.enemies.filter(e=>!e.boss&&e.hp<=0).length);
            if (gameState.movesLeft >= 5) addEventStat('wins_5_moves', 1);
        }
        addEventStat('coins_earned', coinsEarned);
        addEventStat('gameplay_coins_earned', coinsEarned);
        if (id === player.level) player.level = id + 1;
        savePlayerState();

        const starsHtml = totalStarsEarned ? '⭐' : '✓';
        const bossNote = isBoss && coinsEarned
            ? '<div style="margin-top:6px;color:#fde047;font-weight:900">👑 Skarb Bossa wliczony: +200 🪙!</div>'
            : '';
        openModal(
            isBoss ? `BOSS POKONANY! (Poziom ${gameState.levelDef.id})` : `Poziom ${gameState.levelDef.id} Ukończony!`,
            `<div class="stars-row">${starsHtml}</div>
             <div>Wynik: <strong style="color:#fde047">${gameState.score} pkt</strong></div>
             <div style="margin-top:6px;color:#86efac">Nagrody: +${coinsEarned} 🪙 • +${totalStarsEarned} ⭐</div>
             ${bossNote}`,
            [
                { text: 'Powrót do Sanktuarium', className: 'btn-primary', onClick: () => { closeModal(); returnToLobby(); } },
                { text: player.level > CONFIG.MAX_LEVEL ? 'Finał rozdziału' : `Następny Poziom (${player.level})`, className: 'btn-secondary', onClick: () => { closeModal(); if (typeof handlePlayButtonClick === 'function') handlePlayButtonClick(); else startLevel(player.level); } }
            ]
        );
        return;
    }

    if (gameState.movesLeft <= 0) {
        gameState.active = false;
        openModal(
            'Koniec Ruchów!',
            `<div>Zabrakło niewiele do ukończenia poziomu ${gameState.levelDef.id}.</div>
             <div style="margin-top:8px;color:#fde047">Możesz dokupić +5 ruchów za 90 🪙 lub spróbować ponownie.</div>`,
            [
                {
                    text: '+5 Ruchów (90 🪙)',
                    className: 'btn-primary gold',
                    onClick: () => {
                        if (player.coins < 90) { showToast('Za mało Złotych Run!'); return; }
                        player.coins -= 90;
                        addEventStat('coins_spent', 90);
                        savePlayerState();
                        gameState.movesLeft += 5;
                        gameState.active = true;
                        updateGameHUD();
                        closeModal();
                    }
                },
                { text: 'Spróbuj Ponownie', className: 'btn-primary', onClick: () => { closeModal(); startLevel(gameState.levelDef.id); } },
                { text: 'Powrót do Lobby', className: 'btn-secondary', onClick: () => { closeModal(); returnToLobby(); } }
            ]
        );
    }
}

function startLevel(levelNum) {
    if (!Number.isInteger(levelNum) || levelNum < 1 || levelNum > CONFIG.MAX_LEVEL) {
        showToast('Nie ma kolejnego dostępnego poziomu.'); return;
    }
    if (!isDeveloperMode() && (levelNum !== player.level || player.completedLevels.includes(levelNum) || isChapter1GateActive() || isChapter2GateActive())) {
        showToast('Ten poziom nie jest dostępny w kampanii.'); return;
    }
    const def = getLevelDefinition(levelNum);
    if (!def) { showToast('Poziom jest niedostępny.'); return; }
    gameState.levelDef = def;
    gameState.rows = def.layout.length;
    gameState.cols = def.layout[0].length;
    gameState.movesLeft = def.moves;
    gameState.score = 0;
    gameState.selected = null;
    gameState.activeBooster = null;
    gameState.busy = false;
    gameState.active = true;
    gameState.particles = [];
    gameState.beams = [];
    gameState.shockwaves = [];
    gameState.spikes = [];
    gameState.wisps = [];
    gameState.floatingTexts = [];
    gameState.boss = null;gameState.enemies=[];gameState.curseDestroyed=false;

    let bossOrigin = null;
    gameState.grid = Array.from({ length: gameState.rows }, (_, r) =>
        Array.from({ length: gameState.cols }, (_, c) => {
            const code = def.layout[r][c];
            if (code === 7 && !bossOrigin) bossOrigin = { r, c };
            return {
                active: code !== 0,
                ice: code === 2 ? 1 : (code === 3 ? 2 : (code === 8 ? 3 : 0)),
                moss: code === 4 ? 1 : 0,
                stone: code === 5 ? 1 : (code === 6 ? 2 : (code === 9 ? 3 : 0)),
                resonator: code === 10 ? 2 : (code === 11 ? 1 : 0),
                resonatorFiring: false,
                boss: [7,15,16].includes(code),enemy:null,curse:code===14,exit:code===13,generatedIce:false,
                tile: null
            };
        })
    );

    gameState.enemies=(def.enemies||[]).map(makeEnemy);
    for(const enemy of gameState.enemies)for(let r=enemy.r;r<enemy.r+enemy.size;r++)for(let c=enemy.c;c<enemy.c+enemy.size;c++){const cell=gameState.grid[r][c];cell.boss=true;cell.enemy=enemy;}
    gameState.boss=gameState.enemies.find(enemy=>enemy.boss)||null;

    const obstacleCounts = { ice: 0, moss: 0, stone: 0, resonator: 0 };
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            if (gameState.grid[r][c].ice > 0) obstacleCounts.ice++;
            if (gameState.grid[r][c].moss > 0) obstacleCounts.moss++;
            if (gameState.grid[r][c].stone > 0) obstacleCounts.stone++;
            if (gameState.grid[r][c].resonator > 0) obstacleCounts.resonator++;
        }
    }
    gameState.goals = def.goals.map(g => {
        if (g.type === 'boss') {
            const hp = gameState.boss ? gameState.boss.maxHp : g.count;
            return { ...g, count: hp, remaining: hp };
        }
        const maxC = obstacleCounts[g.type] !== undefined ? obstacleCounts[g.type] : g.count;
        const safeC = Math.min(g.count, maxC);
        return { ...g, count: safeC, remaining: safeC };
    });

    for(let r=0;r<gameState.rows;r++)for(let c=0;c<gameState.cols;c++){const cell=gameState.grid[r][c];if(def.layout[r][c]===12)cell.tile=createCollectible('key',r,c);else if(def.initial[r][c])cell.tile=createTile(def.initial[r][c],POWER_TYPES.NONE,r,c,0);}
    if(findAllMatches().matchedSet.size||!hasPossibleMoves())throw Error('Nieprawidłowa plansza '+levelNum);
    updateCurseGoal();

    const gameScreen = document.getElementById('game-screen');
    gameScreen.classList.toggle('theme-bay', def.id >= 21);
    document.getElementById('lobby-screen').classList.add('hidden');
    gameScreen.classList.remove('hidden');
    setActiveBooster(null);
    resizeAllCanvases();
    updateGameHUD();
    if((levelNum===25||levelNum===28)&&!player['tutorial_'+levelNum]){player['tutorial_'+levelNum]=true;savePlayerState();openModal(levelNum===25?'Magiczne Klucze':'Klątwa Cienia',levelNum===25?'Sprowadź klucze do złotych wyjść. Nie można ich zniszczyć mocami.':'Niszcz klątwy dopasowaniami obok lub mocami. Cień rozprzestrzenia się po ruchu bez zniszczenia klątwy.',[{text:'Rozumiem',className:'btn-primary',onClick:closeModal}]);}
}

function returnToLobby() {
    gameState.active = false;
    document.getElementById('game-screen').classList.add('hidden');
    document.getElementById('lobby-screen').classList.remove('hidden');
    renderLobby();
    resizeAllCanvases();
}

// =====================================================================
// 8. RENDERING CANVAS (TŁA Z assets/ + CROSSFADE + FALLBACK 2.5D)
// =====================================================================
function resizeAllCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    [lobbyBgCanvas, gameBgCanvas, gameCanvas].forEach(cv => {
        const rect = cv.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            cv.width = Math.round(rect.width * dpr);
            cv.height = Math.round(rect.height * dpr);
            const ctx = cv.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    });

    const rect = gameCanvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
        const pad = 12;
        const cs = Math.floor(Math.min((rect.width - pad * 2) / gameState.cols, (rect.height - pad * 2) / gameState.rows));
        gameState.cellSize = Math.max(1, cs);
        gameState.offsetX = Math.floor((rect.width - gameState.cellSize * gameState.cols) / 2);
        gameState.offsetY = Math.floor((rect.height - gameState.cellSize * gameState.rows) / 2);
    }
}

// Pomocnicza skala sprężystego wyskakiwania dla świeżo zbudowanego etapu (fallback 2.5D)
function getStepPopScale(chapterId, targetStep) {
    if (lobbyAnim.popChapter !== chapterId || lobbyAnim.popStep !== targetStep) return 1;
    const elapsed = performance.now() - lobbyAnim.popStart;
    if (elapsed < 0 || elapsed > lobbyAnim.popDuration) return 1;
    const t = elapsed / lobbyAnim.popDuration;
    return 1 + Math.sin(t * Math.PI * 2.5) * 0.22 * (1 - t);
}

// Rysuje wypukły postument 2.5D (bez płaskich konturów)
function drawPedestal25D(ctx, cx, cy, rx, ry, height, topColors, sideColors, rimColor) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + height + 6, rx * 1.06, ry * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();

    const sideGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
    sideGrad.addColorStop(0, sideColors[0]);
    sideGrad.addColorStop(0.5, sideColors[1]);
    sideGrad.addColorStop(1, sideColors[2]);
    ctx.fillStyle = sideGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + height, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(cx - rx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();

    const topGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    topGrad.addColorStop(0, topColors[0]);
    topGrad.addColorStop(1, topColors[1]);
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, 0, Math.PI * 2);
    ctx.stroke();
}

// Rysuje cieniowaną kolumnę 2.5D
function drawColumn25D(ctx, x, baseY, colW, colH, isMarble) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, baseY + 3, colW * 0.9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const shaftGrad = ctx.createLinearGradient(x - colW / 2, baseY, x + colW / 2, baseY);
    if (isMarble) {
        shaftGrad.addColorStop(0, '#cbd5e1');
        shaftGrad.addColorStop(0.35, '#ffffff');
        shaftGrad.addColorStop(0.75, '#f1f5f9');
        shaftGrad.addColorStop(1, '#94a3b8');
    } else {
        shaftGrad.addColorStop(0, '#a8a29e');
        shaftGrad.addColorStop(0.35, '#fafaf9');
        shaftGrad.addColorStop(0.75, '#e7e5e4');
        shaftGrad.addColorStop(1, '#78716c');
    }
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.roundRect(x - colW / 2, baseY - colH, colW, colH, 4);
    ctx.fill();

    [baseY - 8, baseY - colH - 4].forEach(py => {
        const capGrad = ctx.createLinearGradient(x - colW * 0.7, py, x + colW * 0.7, py);
        capGrad.addColorStop(0, '#b45309');
        capGrad.addColorStop(0.4, '#fde047');
        capGrad.addColorStop(1, '#92400e');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.roundRect(x - colW * 0.68, py, colW * 1.36, 9, 3);
        ctx.fill();
    });
}

// Zapasowy generator 2.5D (używany tylko wtedy, gdy dla danego rozdziału brak jeszcze plików JPG)
function drawLobbyProceduralFallback(timeSec, w, h, chapterId, step) {
    const cx = w / 2;
    const baseY = h * 0.60;

    if (chapterId === 1) {
        const sky = lBgCtx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0284c7');
        sky.addColorStop(0.28, '#38bdf8');
        sky.addColorStop(0.50, '#bae6fd');
        sky.addColorStop(0.62, '#4ade80');
        sky.addColorStop(0.84, '#16a34a');
        sky.addColorStop(1, '#14532d');
        lBgCtx.fillStyle = sky;
        lBgCtx.fillRect(0, 0, w, h);

        const sunGrad = lBgCtx.createRadialGradient(cx, h * 0.16, 12, cx, h * 0.16, w * 0.75);
        sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
        sunGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.36)');
        sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        lBgCtx.fillStyle = sunGrad;
        lBgCtx.fillRect(0, 0, w, h * 0.65);

        const meadowGrad = lBgCtx.createLinearGradient(0, h * 0.54, 0, h);
        meadowGrad.addColorStop(0, '#4ade80');
        meadowGrad.addColorStop(0.35, '#22c55e');
        meadowGrad.addColorStop(1, '#15803d');
        lBgCtx.fillStyle = meadowGrad;
        lBgCtx.beginPath();
        lBgCtx.ellipse(cx, h * 0.76, w * 0.95, h * 0.26, 0, 0, Math.PI * 2);
        lBgCtx.fill();

        drawPedestal25D(
            lBgCtx, cx, baseY, 128, 34, 14,
            ['#fffbeb', '#e7e5e4'],
            ['#78716c', '#a8a29e', '#57534e'],
            '#f59e0b'
        );

        if (step >= 3) {
            drawColumn25D(lBgCtx, -76 + cx, baseY - 4, 22, 86, false);
            drawColumn25D(lBgCtx, 76 + cx, baseY - 4, 22, 86, false);
        }
    } else {
        const baySky = lBgCtx.createLinearGradient(0, 0, 0, h);
        baySky.addColorStop(0, '#0284c7');
        baySky.addColorStop(0.32, '#22d3ee');
        baySky.addColorStop(0.56, '#5eead4');
        baySky.addColorStop(0.78, '#0d9488');
        baySky.addColorStop(1, '#115e59');
        lBgCtx.fillStyle = baySky;
        lBgCtx.fillRect(0, 0, w, h);

        const lagGlow = lBgCtx.createRadialGradient(cx, h * 0.18, 12, cx, h * 0.18, w * 0.75);
        lagGlow.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
        lagGlow.addColorStop(0.45, 'rgba(153, 246, 228, 0.35)');
        lagGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        lBgCtx.fillStyle = lagGlow;
        lBgCtx.fillRect(0, 0, w, h * 0.68);

        lBgCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        lBgCtx.lineWidth = 2;
        for (let row = 0; row < 5; row++) {
            const wy = h * (0.56 + row * 0.08);
            lBgCtx.beginPath();
            for (let x = 0; x <= w; x += 22) {
                const y = wy + Math.sin(x * 0.03 + timeSec * 1.8 + row) * 4.5;
                if (x === 0) lBgCtx.moveTo(x, y); else lBgCtx.lineTo(x, y);
            }
            lBgCtx.stroke();
        }

        drawPedestal25D(
            lBgCtx, cx, baseY, 132, 35, 16,
            ['#ffffff', '#e2e8f0'],
            ['#94a3b8', '#cbd5e1', '#64748b'],
            '#f59e0b'
        );

        if (step >= 2) {
            drawColumn25D(lBgCtx, -86 + cx, baseY - 4, 24, 112, true);
            drawColumn25D(lBgCtx, 86 + cx, baseY - 4, 24, 112, true);
        }
    }
}

function drawLobbyBackground(timeSec) {
    const w = lobbyBgCanvas.getBoundingClientRect().width;
    const h = lobbyBgCanvas.getBoundingClientRect().height;
    if (!w || !h) return;

    const chapterId = player.chapterId || 1;
    const step = player.chapterStep || 0;
    const cx = w / 2;
    const baseY = h * 0.54;

    const currentImg = getLobbyBgImage(chapterId, step);

    if (currentImg) {
        lBgCtx.clearRect(0, 0, w, h);

        // Sprawdzamy, czy trwa 1,5s pokaz budowy
        const elapsed = performance.now() - lobbyAnim.popStart;
        const inCutscene = lobbyAnim.active && elapsed >= 0 && elapsed <= lobbyAnim.popDuration;

        if (inCutscene) {
            const t = Math.min(1, elapsed / lobbyAnim.popDuration);
            // Płynna krzywa ease-in-out
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const prevImg = getLobbyBgImage(lobbyAnim.popChapter, lobbyAnim.prevStep);
            const nextImg = getLobbyBgImage(lobbyAnim.targetChapter || lobbyAnim.popChapter, lobbyAnim.targetStep) || currentImg;

            if (prevImg && nextImg && prevImg !== nextImg) {
                // Poprzedni etap lekko oddala się pod spodem, a nowy (lub kolejny rozdział) wchodzi przez crossfade
                drawImageCover(lBgCtx, prevImg, w, h, 1, 1 + ease * 0.03);
                drawImageCover(lBgCtx, nextImg, w, h, ease, 1.05 - ease * 0.05);
            } else {
                // Ten sam obrazek (np. 6. etap Rozdziału 2) — subtelny puls kamery
                const zoomPulse = 1 + Math.sin(t * Math.PI) * 0.035;
                drawImageCover(lBgCtx, nextImg, w, h, 1, zoomPulse);
            }

            // Rozbłysk światła w szczytowym momencie budowy (t ~ 0.32)
            const flashPeak = Math.exp(-Math.pow((t - 0.32) / 0.18, 2));
            if (flashPeak > 0.01) {
                const flashGrad = lBgCtx.createRadialGradient(cx, baseY, 10, cx, baseY, Math.max(w, h) * 0.72);
                flashGrad.addColorStop(0, `rgba(255, 255, 255, ${0.88 * flashPeak})`);
                flashGrad.addColorStop(0.45, `rgba(254, 240, 138, ${0.52 * flashPeak})`);
                flashGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
                lBgCtx.fillStyle = flashGrad;
                lBgCtx.fillRect(0, 0, w, h);
            }
        } else {
            // Normalny widok Lobby z minimalnym, żywym oddechem sceny
            const idleZoom = 1.008 + Math.sin(timeSec * 0.7) * 0.008;
            drawImageCover(lBgCtx, currentImg, w, h, 1, idleZoom);
        }
    } else {
        drawLobbyProceduralFallback(timeSec, w, h, chapterId, step);
    }

    // Delikatne unoszące się złote pyłki atmosferyczne w tle Lobby
    for (let i = 0; i < 16; i++) {
        const px = ((i * 83 + Math.sin(timeSec + i) * 16) % w + w) % w;
        const py = (h - ((timeSec * 18 + i * 57) % h));
        lBgCtx.fillStyle = 'rgba(254, 249, 195, 0.72)';
        lBgCtx.beginPath();
        lBgCtx.arc(px, py, 2.2, 0, Math.PI * 2);
        lBgCtx.fill();
    }

    // Złote iskierki efektu budowy w Lobby
    lobbyAnim.sparkles = lobbyAnim.sparkles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.life -= (p.decay || 0.018);
        if (p.life <= 0) return false;
        lBgCtx.save();
        lBgCtx.globalAlpha = p.life;
        lBgCtx.fillStyle = p.color;
        lBgCtx.shadowColor = '#fde047';
        lBgCtx.shadowBlur = 8;
        lBgCtx.beginPath();
        lBgCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        lBgCtx.fill();
        lBgCtx.restore();
        return true;
    });
}

function drawGameBackground(timeSec) {
    const w = gameBgCanvas.getBoundingClientRect().width;
    const h = gameBgCanvas.getBoundingClientRect().height;
    if (!w || !h) return;

    const lvlId = gameState.levelDef ? gameState.levelDef.id : 1;
    const isCrystalBay = lvlId >= 21;

    if (!isCrystalBay) {
        const sky = gBgCtx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#38bdf8');
        sky.addColorStop(0.35, '#bae6fd');
        sky.addColorStop(0.62, '#86efac');
        sky.addColorStop(0.85, '#22c55e');
        sky.addColorStop(1, '#15803d');
        gBgCtx.fillStyle = sky;
        gBgCtx.fillRect(0, 0, w, h);

        const sunGlow = gBgCtx.createRadialGradient(w * 0.5, h * 0.16, 10, w * 0.5, h * 0.16, w * 0.72);
        sunGlow.addColorStop(0, 'rgba(254, 249, 195, 0.82)');
        sunGlow.addColorStop(0.45, 'rgba(253, 224, 71, 0.26)');
        sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        gBgCtx.fillStyle = sunGlow;
        gBgCtx.fillRect(0, 0, w, h * 0.7);

        gBgCtx.fillStyle = 'rgba(74, 222, 128, 0.52)';
        gBgCtx.beginPath();
        gBgCtx.ellipse(w * 0.22, h * 0.86, w * 0.68, h * 0.18, 0, 0, Math.PI * 2);
        gBgCtx.fill();

        gBgCtx.fillStyle = 'rgba(22, 163, 74, 0.6)';
        gBgCtx.beginPath();
        gBgCtx.ellipse(w * 0.8, h * 0.91, w * 0.72, h * 0.2, 0, 0, Math.PI * 2);
        gBgCtx.fill();

        for (let i = 0; i < 22; i++) {
            const px = ((i * 73 + Math.sin(timeSec * 0.8 + i) * 18) % w + w) % w;
            const py = (h - ((timeSec * 20 + i * 61) % h));
            gBgCtx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.75)' : 'rgba(255, 255, 255, 0.6)';
            gBgCtx.beginPath();
            gBgCtx.arc(px, py, i % 3 === 0 ? 2.8 : 2, 0, Math.PI * 2);
            gBgCtx.fill();
        }
    } else {
        const bay = gBgCtx.createLinearGradient(0, 0, 0, h);
        bay.addColorStop(0, '#06b6d4');
        bay.addColorStop(0.32, '#22d3ee');
        bay.addColorStop(0.65, '#0d9488');
        bay.addColorStop(1, '#115e59');
        gBgCtx.fillStyle = bay;
        gBgCtx.fillRect(0, 0, w, h);

        const lagGlow = gBgCtx.createRadialGradient(w * 0.5, h * 0.22, 12, w * 0.5, h * 0.22, w * 0.78);
        lagGlow.addColorStop(0, 'rgba(224, 242, 254, 0.68)');
        lagGlow.addColorStop(0.5, 'rgba(94, 234, 212, 0.24)');
        lagGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        gBgCtx.fillStyle = lagGlow;
        gBgCtx.fillRect(0, 0, w, h * 0.78);

        gBgCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        gBgCtx.lineWidth = 2;
        for (let row = 0; row < 4; row++) {
            const wy = h * (0.72 + row * 0.07);
            gBgCtx.beginPath();
            for (let x = 0; x <= w; x += 24) {
                const y = wy + Math.sin(x * 0.03 + timeSec * 1.6 + row) * 4.5;
                if (x === 0) gBgCtx.moveTo(x, y); else gBgCtx.lineTo(x, y);
            }
            gBgCtx.stroke();
        }

        for (let i = 0; i < 24; i++) {
            const px = ((i * 67 + Math.cos(timeSec * 0.9 + i) * 16) % w + w) % w;
            const py = (h - ((timeSec * 22 + i * 59) % h));
            gBgCtx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(255, 255, 255, 0.65)';
            gBgCtx.beginPath();
            gBgCtx.arc(px, py, i % 3 === 0 ? 2.6 : 1.9, 0, Math.PI * 2);
            gBgCtx.fill();
        }
    }
}

function drawGameBoard(timeSec) {
    const w = gameCanvas.getBoundingClientRect().width;
    const h = gameCanvas.getBoundingClientRect().height;
    if (!w || !h || !gameState.levelDef) return;

    gCtx.clearRect(0, 0, w, h);
    const cs = gameState.cellSize;
    const ox = gameState.offsetX;
    const oy = gameState.offsetY;
    const isCrystalBay = gameState.levelDef.id >= 21;

    // 0. Rzeźbiona rama opływająca WYŁĄCZNIE aktywne pola planszy
    gCtx.save();
    gCtx.shadowColor = 'rgba(0, 0, 0, 0.36)';
    gCtx.shadowBlur = 16;
    gCtx.shadowOffsetY = 6;
    gCtx.fillStyle = isCrystalBay ? '#f59e0b' : '#d97706';
    gCtx.beginPath();
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            if (!gameState.grid[r][c].active) continue;
            gCtx.roundRect(ox + c * cs - 7, oy + r * cs - 7, cs + 14, cs + 14, 16);
        }
    }
    gCtx.fill();
    gCtx.restore();

    gCtx.fillStyle = isCrystalBay ? '#f8fafc' : '#f5f5f4';
    gCtx.beginPath();
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            if (!gameState.grid[r][c].active) continue;
            gCtx.roundRect(ox + c * cs - 4.5, oy + r * cs - 4.5, cs + 9, cs + 9, 14);
        }
    }
    gCtx.fill();

    gCtx.fillStyle = isCrystalBay ? '#0e7490' : '#15803d';
    gCtx.beginPath();
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            if (!gameState.grid[r][c].active) continue;
            gCtx.roundRect(ox + c * cs - 1.5, oy + r * cs - 1.5, cs + 3, cs + 3, 11);
        }
    }
    gCtx.fill();

    // 1. Płytki tła i Mech
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            const cell = gameState.grid[r][c];
            if (!cell.active) continue;
            const x = ox + c * cs;
            const y = oy + r * cs;

            if (!isCrystalBay) {
                gCtx.fillStyle = (r + c) % 2 === 0 ? 'rgba(22, 60, 42, 0.92)' : 'rgba(17, 48, 33, 0.94)';
            } else {
                gCtx.fillStyle = (r + c) % 2 === 0 ? 'rgba(14, 65, 76, 0.92)' : 'rgba(10, 52, 62, 0.94)';
            }
            gCtx.beginPath();
            gCtx.roundRect(x + 1.5, y + 1.5, cs - 3, cs - 3, 9);
            gCtx.fill();

            if(cell.exit)gCtx.drawImage(SPRITE_CACHE.item_exit,x+1,y+1,cs-2,cs-2);
            if (cell.moss > 0 && SPRITE_CACHE['obstacle_moss']) {
                gCtx.drawImage(SPRITE_CACHE['obstacle_moss'], x + 1, y + 1, cs - 2, cs - 2);
            }
        }
    }

    // 2. Żywioły, Głazy, Rezonatory, Lód
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            const cell = gameState.grid[r][c];
            if (!cell.active) continue;

            if (cell.resonator > 0 || cell.resonatorFiring) {
                const sp = cell.resonator >= 2 ? SPRITE_CACHE['obstacle_resonator_2'] : SPRITE_CACHE['obstacle_resonator_1'];
                if (sp) {
                    if (cell.resonator === 1 || cell.resonatorFiring) {
                        const pulse = cell.resonatorFiring ? 1.12 : (1 + Math.sin(timeSec * 5) * 0.055);
                        const rx = ox + c * cs + cs / 2;
                        const ry = oy + r * cs + cs / 2;
                        gCtx.save();
                        gCtx.translate(rx, ry);
                        gCtx.scale(pulse, pulse);
                        gCtx.drawImage(sp, -cs / 2 + 1, -cs / 2 + 1, cs - 2, cs - 2);
                        gCtx.restore();
                    } else {
                        gCtx.drawImage(sp, ox + c * cs + 1, oy + r * cs + 1, cs - 2, cs - 2);
                    }
                }
                continue;
            }

            if (cell.stone > 0) {
                const sp = cell.stone >= 3 ? SPRITE_CACHE['obstacle_stone_3'] : (cell.stone === 2 ? SPRITE_CACHE['obstacle_stone_2'] : SPRITE_CACHE['obstacle_stone_1']);
                if (sp) gCtx.drawImage(sp, ox + c * cs + 1, oy + r * cs + 1, cs - 2, cs - 2);
                continue;
            }

            if (cell.tile) {
                const t = cell.tile;

                // Płynny ruch poziomy (przy zamianie / zsuwaniu)
                t.drawX += (c - t.drawX) * 0.36;
                if (Math.abs(c - t.drawX) < 0.01) t.drawX = c;

                // Fizyka grawitacji z przyspieszeniem i lekkim dobiciem przy lądowaniu
                const dy = r - t.drawY;
                if (dy > 0.005) {
                    t.vy = Math.min(0.68, (t.vy || 0) + 0.055);
                    t.drawY += t.vy;
                    if (t.drawY >= r) {
                        t.drawY = r;
                        if (t.vy > 0.18) {
                            t.bounceVel = -Math.min(0.14, t.vy * 0.24);
                        }
                        t.vy = 0;
                    }
                } else if (dy < -0.005) {
                    // Zamiana w górę
                    t.drawY += dy * 0.38;
                    if (Math.abs(r - t.drawY) < 0.01) t.drawY = r;
                    t.vy = 0;
                } else {
                    t.drawY = r;
                    t.vy = 0;
                }

                // Tłumione odbicie sprężyste po wylądowaniu
                if (t.bounceOffset || t.bounceVel) {
                    t.bounceOffset = (t.bounceOffset || 0) + (t.bounceVel || 0);
                    t.bounceVel = (t.bounceVel || 0) + 0.032;
                    if (t.bounceOffset >= 0) {
                        t.bounceOffset = 0;
                        t.bounceVel = 0;
                    }
                }

                const tx = ox + t.drawX * cs;
                const ty = oy + (t.drawY + (t.bounceOffset || 0)) * cs;

                let key = `elem_${t.element}`;
                if (t.power !== POWER_TYPES.NONE) key = `power_${t.power}`;
                if(tileIsCollectible(t))key=COLLECTIBLE_TYPES[t.item].sprite;
                const sp = SPRITE_CACHE[key];
                const isSel = gameState.selected && gameState.selected.r === r && gameState.selected.c === c;
                const pad = isSel ? 1 : Math.max(1,Math.min(4,cs*.1));
                if (sp) gCtx.drawImage(sp, tx + pad, ty + pad, cs - pad * 2, cs - pad * 2);

                if (isSel) {
                    gCtx.strokeStyle = '#fde047';
                    gCtx.lineWidth = 3;
                    gCtx.beginPath();
                    gCtx.roundRect(ox + c * cs + 2, oy + r * cs + 2, cs - 4, cs - 4, 10);
                    gCtx.stroke();
                }
            }

            if(cell.curse)gCtx.drawImage(SPRITE_CACHE.obstacle_curse,ox+c*cs+1,oy+r*cs+1,cs-2,cs-2);
            if (cell.ice > 0) {
                const iceSp = cell.ice >= 3 ? SPRITE_CACHE['obstacle_ice_3'] : (cell.ice === 2 ? SPRITE_CACHE['obstacle_ice_2'] : SPRITE_CACHE['obstacle_ice_1']);
                if (iceSp) gCtx.drawImage(iceSp, ox + c * cs + 1, oy + r * cs + 1, cs - 2, cs - 2);
            }
        }
    }

    for(const enemy of gameState.enemies.filter(e=>!e.boss&&e.hp>0)){const x=ox+enemy.c*cs,y=oy+enemy.r*cs;gCtx.drawImage(SPRITE_CACHE[enemy.type==='key_guard'?'enemy_guard':'enemy_mage'],x+1,y+1,cs-2,cs-2);drawEnemyStatus(enemy,x,y,cs,cs);}
    // 2b. BOSS 2x2
    if (gameState.boss && gameState.boss.hp > 0) {
        const b = gameState.boss;
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - 0.08);
        const bx = ox + b.c * cs + 3;
        const by = oy + b.r * cs + 3;
        const bw = cs * b.size - 6;
        const bh = cs * b.size - 6;
        const bcx = bx + bw / 2;
        const bcy = by + bh / 2;
        const hpRatio = b.hp / b.maxHp;

        gCtx.save();
        if (b.hitFlash > 0) {
            const shake = b.hitFlash * 4;
            gCtx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }

        const aura = gCtx.createRadialGradient(bcx, bcy, bw * 0.12, bcx, bcy, bw * 0.65);
        aura.addColorStop(0, 'rgba(244, 63, 94, 0.55)');
        aura.addColorStop(0.6, 'rgba(147, 51, 234, 0.28)');
        aura.addColorStop(1, 'rgba(15, 10, 40, 0)');
        gCtx.fillStyle = aura;
        gCtx.beginPath();
        gCtx.arc(bcx, bcy, bw * 0.65, 0, Math.PI * 2);
        gCtx.fill();

        const bodyGrad = gCtx.createLinearGradient(bx, by, bx + bw, by + bh);
        bodyGrad.addColorStop(0, b.hitFlash > 0.2 ? '#fda4af' : b.type==='boss40'?'#0e7490':'#4c1d95');
        bodyGrad.addColorStop(0.5, '#1e1b4b');
        bodyGrad.addColorStop(1, '#09061a');
        gCtx.fillStyle = bodyGrad;
        gCtx.beginPath();
        gCtx.roundRect(bx, by, bw, bh, 18);
        gCtx.fill();
        gCtx.strokeStyle = b.hitFlash > 0.2 ? '#ffffff' : '#fde047';
        gCtx.lineWidth = 3;
        gCtx.stroke();

        const pulse = 1 + Math.sin(timeSec * 4.5) * 0.06;
        gCtx.save();
        gCtx.translate(bcx, bcy - 6);
        gCtx.scale(pulse, pulse);
        const coreGrad = gCtx.createRadialGradient(0, 0, 2, 0, 0, bw * 0.34);
        coreGrad.addColorStop(0, '#fef08a');
        coreGrad.addColorStop(0.45, '#f43f5e');
        coreGrad.addColorStop(1, '#7e22ce');
        gCtx.fillStyle = coreGrad;
        gCtx.beginPath();
        gCtx.moveTo(0, -bw * 0.30);
        gCtx.lineTo(bw * 0.24, 0);
        gCtx.lineTo(0, bw * 0.30);
        gCtx.lineTo(-bw * 0.24, 0);
        gCtx.closePath();
        gCtx.fill();
        gCtx.strokeStyle = '#ffe4e6';
        gCtx.lineWidth = 2;
        gCtx.stroke();

        gCtx.fillStyle = '#09061a';
        gCtx.beginPath();
        gCtx.ellipse(0, 0, bw * 0.06, bw * 0.13, 0, 0, Math.PI * 2);
        gCtx.fill();
        gCtx.restore();

        if (hpRatio < 0.66) {
            gCtx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
            gCtx.lineWidth = 2;
            gCtx.beginPath();
            gCtx.moveTo(bx + 12, by + 14);
            gCtx.lineTo(bcx - 10, bcy - 10);
            if (hpRatio < 0.35) {
                gCtx.moveTo(bx + bw - 12, by + 16);
                gCtx.lineTo(bcx + 12, bcy - 4);
                gCtx.moveTo(bx + 18, by + bh - 22);
                gCtx.lineTo(bcx - 6, bcy + 8);
            }
            gCtx.stroke();
        }

        const barW = bw - 16;
        const barH = 11;
        const barX = bx + 8;
        const barY = by + bh - 17;
        gCtx.fillStyle = 'rgba(9, 6, 26, 0.92)';
        gCtx.beginPath();
        gCtx.roundRect(barX, barY, barW, barH, 6);
        gCtx.fill();
        gCtx.fillStyle = hpRatio > 0.4 ? '#f43f5e' : '#facc15';
        gCtx.beginPath();
        gCtx.roundRect(barX + 1.5, barY + 1.5, Math.max(0, (barW - 3) * hpRatio), barH - 3, 5);
        gCtx.fill();

        gCtx.font = '900 9px Inter, sans-serif';
        gCtx.textAlign = 'center';
        gCtx.fillStyle = '#ffffff';
        gCtx.fillText(`${b.hp} / ${b.maxHp} HP`, bcx, barY + 8.5);
        gCtx.restore();
    }

    // 3. Shockwaves
    const now = performance.now();
    gameState.shockwaves = gameState.shockwaves.filter(sw => {
        const p = (now - sw.start) / sw.duration;
        if (p >= 1) return false;
        gCtx.save();
        gCtx.strokeStyle = sw.color;
        gCtx.globalAlpha = 1 - p;
        gCtx.lineWidth = sw.lineWidth * (1 - p * 0.5);
        gCtx.beginPath();
        gCtx.arc(sw.x, sw.y, sw.maxR * p, 0, Math.PI * 2);
        gCtx.stroke();
        gCtx.restore();
        return true;
    });

    // 3b. Lecące kryształowe kolce z Rezonatora
    gameState.spikes.forEach(sp => {
        const p = Math.min(1, (now - sp.start) / sp.duration);
        const curX = sp.startX + (sp.endX - sp.startX) * p;
        const curY = sp.startY + (sp.endY - sp.startY) * p;

        gCtx.save();
        gCtx.strokeStyle = 'rgba(251, 113, 133, 0.82)';
        gCtx.lineWidth = 7;
        gCtx.lineCap = 'round';
        gCtx.beginPath();
        gCtx.moveTo(sp.startX, sp.startY);
        gCtx.lineTo(curX, curY);
        gCtx.stroke();

        gCtx.translate(curX, curY);
        gCtx.rotate(sp.angle);
        const len = cs * 0.50;
        const wid = cs * 0.19;
        const spGrad = gCtx.createLinearGradient(-len, 0, len * 0.5, 0);
        spGrad.addColorStop(0, '#9f1239');
        spGrad.addColorStop(0.55, '#f43f5e');
        spGrad.addColorStop(1, '#fef08a');
        gCtx.fillStyle = spGrad;
        gCtx.beginPath();
        gCtx.moveTo(len * 0.65, 0);
        gCtx.lineTo(-len * 0.4, -wid);
        gCtx.lineTo(-len * 0.15, 0);
        gCtx.lineTo(-len * 0.4, wid);
        gCtx.closePath();
        gCtx.fill();
        gCtx.strokeStyle = '#ffffff';
        gCtx.lineWidth = 1.8;
        gCtx.stroke();
        gCtx.restore();
    });

    // 4. Wiązki
    gameState.beams = gameState.beams.filter(bm => {
        bm.life -= (bm.decay || 0.09);
        if (bm.life <= 0) return false;
        gCtx.save();
        gCtx.strokeStyle = bm.color;
        gCtx.globalAlpha = bm.life;
        gCtx.lineWidth = 10 * bm.life;
        gCtx.lineCap = 'round';
        gCtx.beginPath();
        gCtx.moveTo(bm.x1, bm.y1);
        gCtx.lineTo(bm.x2, bm.y2);
        gCtx.stroke();
        gCtx.restore();
        return true;
    });

    // 5. Lecące Śmigiełka
    gameState.wisps.forEach(wsp => {
        const sp = SPRITE_CACHE['power_wisp'];
        if (sp) {
            gCtx.save();
            gCtx.translate(wsp.x, wsp.y);
            gCtx.rotate(wsp.rot);
            gCtx.drawImage(sp, -cs * 0.45, -cs * 0.45, cs * 0.9, cs * 0.9);
            gCtx.restore();
        }
    });

    // 6. Cząsteczki
    gameState.particles = gameState.particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.life -= 0.04;
        if (p.life <= 0) return false;
        gCtx.save();
        gCtx.globalAlpha = p.life;
        gCtx.fillStyle = p.color;
        gCtx.beginPath();
        gCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        gCtx.fill();
        gCtx.restore();
        return true;
    });

    // 7. Pływające napisy
    gameState.floatingTexts = gameState.floatingTexts.filter(ft => {
        ft.y -= 0.9;
        ft.life -= 0.025;
        if (ft.life <= 0) return false;
        gCtx.save();
        gCtx.globalAlpha = ft.life;
        gCtx.font = '900 14px Inter, sans-serif';
        gCtx.textAlign = 'center';
        gCtx.strokeStyle = '#09061a';
        gCtx.lineWidth = 4;
        gCtx.strokeText(ft.text, ft.x, ft.y);
        gCtx.fillStyle = ft.color;
        gCtx.fillText(ft.text, ft.x, ft.y);
        gCtx.restore();
        return true;
    });
}

function drawEnemyStatus(enemy,x,y,w,h){const ctx=gCtx;ctx.save();if(enemy.barrier){ctx.strokeStyle='#7dd3fc';ctx.lineWidth=3;ctx.strokeRect(x+2,y+2,w-4,h-4);}ctx.fillStyle='#111827';ctx.fillRect(x+2,y+h-6,w-4,5);ctx.fillStyle='#4ade80';ctx.fillRect(x+2,y+h-6,(w-4)*enemy.hp/enemy.maxHp,5);ctx.font='900 '+Math.max(9,Math.min(13,w*.27))+'px Inter,sans-serif';ctx.textAlign='center';ctx.strokeStyle='#111827';ctx.lineWidth=3;ctx.strokeText(enemy.hp+'♥ · '+enemy.turns+'↻',x+w/2,y+10);ctx.fillStyle='#fef3c7';ctx.fillText(enemy.hp+'♥ · '+enemy.turns+'↻',x+w/2,y+10);ctx.restore();}
function animateLoop(ts) {
    const timeSec = ts / 1000;
    if (!document.getElementById('lobby-screen').classList.contains('hidden')) {
        drawLobbyBackground(timeSec);
    }
    if (!document.getElementById('game-screen').classList.contains('hidden')) {
        drawGameBackground(timeSec);
        drawGameBoard(timeSec);
        const b=gameState.boss;if(b?.hp>0)drawEnemyStatus(b,gameState.offsetX+b.c*gameState.cellSize,gameState.offsetY+b.r*gameState.cellSize,b.size*gameState.cellSize,b.size*gameState.cellSize);
    }
    requestAnimationFrame(animateLoop);
}

// =====================================================================
// 9. OBSŁUGA DOTYKU / MYSZY NA PLANSZY I PRZYCISKÓW UI
// =====================================================================
let dragStart = null;

function getCellFromPointer(clientX, clientY) {
    const rect = gameCanvas.getBoundingClientRect();
    const c = Math.floor((clientX - rect.left - gameState.offsetX) / gameState.cellSize);
    const r = Math.floor((clientY - rect.top - gameState.offsetY) / gameState.cellSize);
    if (r >= 0 && r < gameState.rows && c >= 0 && c < gameState.cols) return { r, c };
    return null;
}

gameCanvas.addEventListener('pointerdown', e => {
    if (gameState.busy || !gameState.active) return;
    const pos = getCellFromPointer(e.clientX, e.clientY);
    if (!pos) return;
    dragStart = { r: pos.r, c: pos.c, x: e.clientX, y: e.clientY, swiped: false };
});

gameCanvas.addEventListener('pointermove', e => {
    if (!dragStart || dragStart.swiped || gameState.busy || !gameState.active) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > gameState.cellSize * 0.36) {
        dragStart.swiped = true;
        let dr = 0, dc = 0;
        if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
        else dr = dy > 0 ? 1 : -1;
        attemptSwap(dragStart.r, dragStart.c, dragStart.r + dr, dragStart.c + dc);
    }
});

gameCanvas.addEventListener('pointercancel', () => { dragStart = null; });
gameCanvas.addEventListener('pointerup', () => {
    if (dragStart && !dragStart.swiped) {
        handleCellTap(dragStart.r, dragStart.c);
    }
    dragStart = null;
});

document.getElementById('btn-play-level').addEventListener('click', () => {
    if (typeof handlePlayButtonClick === 'function') {
        handlePlayButtonClick();
    } else {
        startLevel(player.level);
    }
});
document.getElementById('btn-open-chapter').addEventListener('click', () => openChapterModal(false));
document.getElementById('btn-open-event').addEventListener('click', () => openEventOverlay('sequential'));
document.getElementById('btn-open-event-daily').addEventListener('click', () => openEventOverlay('daily'));
document.getElementById('btn-close-event').addEventListener('click', closeEventOverlay);
document.getElementById('btn-save-menu').addEventListener('click', openSaveAndTestModal);

document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        if (btn.classList.contains('locked')) {
            showToast('Ta zakładka pojawi się wkrótce!');
            return;
        }
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('lobby-home-view').classList.toggle('hidden', tab !== 'lobby');
        document.getElementById('shop-view').classList.toggle('hidden', tab !== 'shop');
    });
});

document.getElementById('btn-pause-game').addEventListener('click', () => {
    if(gameState.busy||!gameState.active)return;
    openModal(
        `Poziom ${gameState.levelDef.id} — Pauza`,
        `<div>${gameState.levelDef.shapeName}</div>`,
        [
            { text: 'Wznów Grę', className: 'btn-primary', onClick: closeModal },
            { text: 'Restartuj Poziom', className: 'btn-secondary', onClick: () => { closeModal(); startLevel(gameState.levelDef.id); } },
            { text: 'Wyjdź do Lobby', className: 'btn-secondary', onClick: () => { closeModal(); returnToLobby(); } }
        ]
    );
});

document.getElementById('btn-booster-hammer').addEventListener('click', () => {
    if (gameState.busy) return;
    if ((player.boosters.hammer || 0) <= 0) { showToast('Brak Piorunów! Kup w Sklepie.'); return; }
    setActiveBooster('hammer');
});

document.getElementById('btn-booster-swap').addEventListener('click', () => {
    if (gameState.busy) return;
    if ((player.boosters.swap || 0) <= 0) { showToast('Brak Zamian! Kup w Sklepie.'); return; }
    setActiveBooster('swap');
});

document.getElementById('btn-booster-shuffle').addEventListener('click', async () => {
    if (gameState.busy || !gameState.active) return;
    if ((player.boosters.shuffle || 0) <= 0) { showToast('Brak Tasowań! Kup w Sklepie.'); return; }
    gameState.busy = true;
    player.boosters.shuffle -= 1;
    addEventStat('boosters_used', 1);
    savePlayerState();
    updateGameHUD();
    if(!await reshuffleBoardForMoves(false)){showToast('Nie udało się przetasować planszy — booster zwrócono.');player.boosters.shuffle+=1;savePlayerState();}
    await finishTurnCheck(false);
});

window.addEventListener('resize', resizeAllCanvases);

window.onload = function () {
    preloadLobbyBackgrounds();
    buildSpriteCache();
    buildCampaignSprites();
    renderLobby();
    resizeAllCanvases();
    requestAnimationFrame(animateLoop);
};