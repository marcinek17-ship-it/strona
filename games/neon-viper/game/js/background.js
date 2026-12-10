/* ============================================================================
   1. ŻYWE ANIMOWANE TŁO AI ZSYNCHRONIZOWANE Z MENU GŁÓWNYM
   ============================================================================ */

function initBackgroundSimulation() {
    const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
    const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
    bgCanvas.width = w;
    bgCanvas.height = h;

    const targetTile = SIZES[currentSizeKey].bgTileTarget;
    bgState.cols = Math.max(10, Math.floor(bgCanvas.width / targetTile));
    bgState.rows = Math.max(8, Math.floor(bgCanvas.height / targetTile));

    const tileW = bgCanvas.width / bgState.cols;
    const tileH = bgCanvas.height / bgState.rows;
    bgState.tileSize = Math.max(8, Math.min(tileW, tileH));

    // Wypełniamy pełny ekran kafelkami dopasowanymi do gęstości
    bgState.cols = Math.max(1, Math.ceil(bgCanvas.width / bgState.tileSize));
    bgState.rows = Math.max(1, Math.ceil(bgCanvas.height / bgState.tileSize));
    bgState.offsetX = (bgCanvas.width - bgState.cols * bgState.tileSize) * 0.5;
    bgState.offsetY = (bgCanvas.height - bgState.rows * bgState.tileSize) * 0.5;

    const startX = Math.floor(bgState.cols / 2);
    const startY = Math.floor(bgState.rows / 2);

    bgState.snake = [];
    for (let i = 0; i < 6; i++) {
        bgState.snake.push({
            x: Math.max(0, startX - i),
            y: startY
        });
    }
    bgState.prevSnake = bgState.snake.map(s => ({ ...s }));
    bgState.dx = 1;
    bgState.dy = 0;
    bgState.energy = 100;
    bgState.crystalsEaten = 0;
    bgState.supernova = null;
    bgState.particles = [];
    bgState.lastTick = performance.now();

    spawnBgObstacles();
    spawnBgCrystal();
}

function isBgCellOccupied(x, y, includeSnake = true) {
    if (includeSnake && bgState.snake.some(s => s.x === x && s.y === y)) return true;
    if (bgState.obstacles.some(o => o.x === x && o.y === y)) return true;
    if (bgState.crystal && bgState.crystal.x === x && bgState.crystal.y === y) return true;
    if (bgState.supernova && bgState.supernova.x === x && bgState.supernova.y === y) return true;
    return false;
}

function spawnBgObstacles() {
    bgState.obstacles = [];
    const modeCfg = MODES[currentMode];
    if (!modeCfg || modeCfg.obstacleRatio <= 0) return;

    const count = Math.floor(bgState.cols * bgState.rows * modeCfg.obstacleRatio);
    const head = bgState.snake[0];

    for (let i = 0; i < count; i++) {
        let attempts = 0;
        while (attempts < 80) {
            const rx = Math.floor(Math.random() * bgState.cols);
            const ry = Math.floor(Math.random() * bgState.rows);
            const nearHead = head && Math.abs(rx - head.x) <= 3 && Math.abs(ry - head.y) <= 3;

            if (!nearHead && !isBgCellOccupied(rx, ry, true)) {
                bgState.obstacles.push({ x: rx, y: ry });
                break;
            }
            attempts++;
        }
    }
}

function spawnBgCrystal() {
    let attempts = 0;
    while (attempts < 200) {
        const rx = Math.floor(Math.random() * bgState.cols);
        const ry = Math.floor(Math.random() * bgState.rows);
        if (!isBgCellOccupied(rx, ry, true)) {
            bgState.crystal = { x: rx, y: ry };
            return;
        }
        attempts++;
    }
}

function spawnBgSupernova() {
    let attempts = 0;
    while (attempts < 150) {
        const rx = Math.floor(Math.random() * bgState.cols);
        const ry = Math.floor(Math.random() * bgState.rows);
        if (!isBgCellOccupied(rx, ry, true)) {
            bgState.supernova = { x: rx, y: ry, ttl: 55 };
            return;
        }
        attempts++;
    }
}

function spawnBgBurst(gx, gy, color) {
    const cx = bgState.offsetX + gx * bgState.tileSize + bgState.tileSize * 0.5;
    const cy = bgState.offsetY + gy * bgState.tileSize + bgState.tileSize * 0.5;
    for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
        const speed = 1.2 + Math.random() * 2.2;
        bgState.particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1.0,
            color
        });
    }
}

// Inteligentne sterowanie AI dla węża w tle dopasowane do wybranego trybu
function updateBackgroundSimulation() {
    if (bgState.cols <= 1 || bgState.rows <= 1 || bgState.snake.length === 0) return;

    bgState.prevSnake = bgState.snake.map(s => ({ ...s }));
    const modeCfg = MODES[currentMode];
    const head = bgState.snake[0];
    const target = bgState.supernova ? bgState.supernova : bgState.crystal;

    const possibleDirs = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
    ].filter(d => !(d.x === -bgState.dx && d.y === -bgState.dy));

    let bestDir = null;
    let bestScore = Infinity;

    for (const dir of possibleDirs) {
        let nx = head.x + dir.x;
        let ny = head.y + dir.y;

        if (modeCfg.wrapWalls) {
            nx = (nx + bgState.cols) % bgState.cols;
            ny = (ny + bgState.rows) % bgState.rows;
        } else {
            if (nx < 0 || nx >= bgState.cols || ny < 0 || ny >= bgState.rows) continue;
        }

        // Unikanie ciała (poza końcówką ogona, która się przesunie)
        const hitsBody = bgState.snake.slice(0, -1).some(s => s.x === nx && s.y === ny);
        if (hitsBody) continue;

        // Unikanie pylonów
        const hitsObstacle = bgState.obstacles.some(o => o.x === nx && o.y === ny);
        if (hitsObstacle) continue;

        // Obliczenie dystansu do celu
        let distX = Math.abs(nx - target.x);
        let distY = Math.abs(ny - target.y);
        if (modeCfg.wrapWalls) {
            distX = Math.min(distX, bgState.cols - distX);
            distY = Math.min(distY, bgState.rows - distY);
        }

        // Lekka premia za wolną przestrzeń wokół kolejnego pola, by unikać ślepych zaułków
        let freeNeighbors = 0;
        const checkDirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
        for (const cd of checkDirs) {
            let cx = nx + cd.x;
            let cy = ny + cd.y;
            if (modeCfg.wrapWalls) {
                cx = (cx + bgState.cols) % bgState.cols;
                cy = (cy + bgState.rows) % bgState.rows;
            }
            if (
                cx >= 0 && cx < bgState.cols &&
                cy >= 0 && cy < bgState.rows &&
                !bgState.snake.some(s => s.x === cx && s.y === cy) &&
                !bgState.obstacles.some(o => o.x === cx && o.y === cy)
            ) {
                freeNeighbors++;
            }
        }

        const heuristic = distX + distY - freeNeighbors * 0.35 + (Math.random() * 0.25);
        if (heuristic < bestScore) {
            bestScore = heuristic;
            bestDir = dir;
        }
    }

    // Jeśli wąż AI zapędzi się w róg, płynnie odradza się na środku ekranu
    if (!bestDir) {
        initBackgroundSimulation();
        return;
    }

    bgState.dx = bestDir.x;
    bgState.dy = bestDir.y;

    let nextX = head.x + bgState.dx;
    let nextY = head.y + bgState.dy;

    if (modeCfg.wrapWalls) {
        nextX = (nextX + bgState.cols) % bgState.cols;
        nextY = (nextY + bgState.rows) % bgState.rows;
    }

    const newHead = { x: nextX, y: nextY };
    bgState.snake.unshift(newHead);

    const theme = THEMES[currentThemeKey];
    let ateSomething = false;

    if (newHead.x === bgState.crystal.x && newHead.y === bgState.crystal.y) {
        ateSomething = true;
        bgState.crystalsEaten++;
        bgState.energy = Math.min(100, bgState.energy + 35);
        spawnBgBurst(newHead.x, newHead.y, theme.crystalLight);
        spawnBgCrystal();

        if (!bgState.supernova && bgState.crystalsEaten % 4 === 0) {
            spawnBgSupernova();
        }
    } else if (bgState.supernova && newHead.x === bgState.supernova.x && newHead.y === bgState.supernova.y) {
        ateSomething = true;
        bgState.energy = 100;
        spawnBgBurst(newHead.x, newHead.y, theme.accentLight);
        bgState.supernova = null;
    }

    // W tle utrzymujemy estetyczną długość węża (maks. 14 segmentów)
    if (!ateSomething || bgState.snake.length > 14) {
        bgState.snake.pop();
    }

    if (bgState.supernova) {
        bgState.supernova.ttl--;
        if (bgState.supernova.ttl <= 0) {
            bgState.supernova = null;
        }
    }

    if (modeCfg.survival) {
        bgState.energy -= 2.2;
        if (bgState.energy <= 15) {
            bgState.energy = 100;
        }
    }
}

function drawBackgroundScene(interp) {
    if (bgCanvas.width <= 1 || bgCanvas.height <= 1) {
        if (window.innerWidth > 1 && window.innerHeight > 1) {
            initBackgroundSimulation();
        } else {
            return;
        }
    }

    const theme = THEMES[currentThemeKey];
    const ts = bgState.tileSize;
    const modeCfg = MODES[currentMode];

    bgCtx.fillStyle = theme.bgDeep;
    bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);

    // Rysowanie pełnego pola kafelków szachownicy w tle
    const gap = Math.max(1.5, ts * 0.06);
    const radius = Math.max(3, ts * 0.16);

    for (let r = 0; r < bgState.rows; r++) {
        for (let c = 0; c < bgState.cols; c++) {
            const px = bgState.offsetX + c * ts + gap * 0.5;
            const py = bgState.offsetY + r * ts + gap * 0.5;
            const size = ts - gap;

            bgCtx.fillStyle = (r + c) % 2 === 0 ? theme.tileA : theme.tileB;
            bgCtx.beginPath();
            bgCtx.roundRect(px, py, size, size, radius);
            bgCtx.fill();

            bgCtx.strokeStyle = theme.tileBorder;
            bgCtx.lineWidth = 1;
            bgCtx.stroke();
        }
    }

    // W trybie "Bez ścian" subtelnie podświetlamy krawędzie portalu
    if (modeCfg.wrapWalls) {
        bgCtx.save();
        bgCtx.strokeStyle = theme.accent + '55';
        bgCtx.lineWidth = 3;
        bgCtx.setLineDash([12, 10]);
        bgCtx.lineDashOffset = -animTime * 24;
        bgCtx.strokeRect(2, 2, bgCanvas.width - 4, bgCanvas.height - 4);
        bgCtx.restore();
    }

    // Rysowanie pylonów w tle (jeśli wybrano tryb Pylony)
    bgState.obstacles.forEach(obs => {
        const ox = bgState.offsetX + obs.x * ts + ts * 0.5;
        const oy = bgState.offsetY + obs.y * ts + ts * 0.5;
        drawPylonEntity(bgCtx, ox, oy, ts, theme);
    });

    // Rysowanie kryształu w tle
    if (bgState.crystal) {
        const cx = bgState.offsetX + bgState.crystal.x * ts + ts * 0.5;
        const cy = bgState.offsetY + bgState.crystal.y * ts + ts * 0.5;
        drawCrystalEntity(bgCtx, cx, cy, ts, theme);
    }

    // Rysowanie Rdzenia Supernowej w tle
    if (bgState.supernova) {
        const sx = bgState.offsetX + bgState.supernova.x * ts + ts * 0.5;
        const sy = bgState.offsetY + bgState.supernova.y * ts + ts * 0.5;
        drawSupernovaEntity(bgCtx, sx, sy, ts, theme, bgState.supernova.ttl / 55);
    }

    // Rysowanie ciągłego, gładkiego węża AI w tle
    drawSmoothSnake(
        bgCtx,
        bgState.snake,
        bgState.prevSnake,
        interp,
        ts,
        bgState.offsetX,
        bgState.offsetY,
        bgState.cols,
        bgState.rows,
        theme,
        modeCfg.survival ? bgState.energy / 100 : null,
        modeCfg.wrapWalls
    );

    // Cząsteczki w tle
    for (let i = bgState.particles.length - 1; i >= 0; i--) {
        const p = bgState.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.04;
        if (p.life <= 0) {
            bgState.particles.splice(i, 1);
            continue;
        }
        bgCtx.save();
        bgCtx.globalAlpha = Math.max(0, p.life);
        bgCtx.fillStyle = p.color;
        bgCtx.beginPath();
        bgCtx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.restore();
    }
}
