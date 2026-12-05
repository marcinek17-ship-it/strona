// =====================================================================
// 1. KONFIGURACJA, ŻYWIOŁY, SKLEP I SYSTEM ROZDZIAŁÓW (2x 6 ETAPÓW)
// =====================================================================
const CONFIG = {
    START_LEVEL: 1,
    MAX_LEVEL: 40,
    MAX_LIVES: 100
};

const ELEMENTS = [
    { id: 'fire',      name: 'Ogień',      color: '#ef4444', light: '#fca5a5', dark: '#991b1b' },
    { id: 'water',     name: 'Woda',       color: '#3b82f6', light: '#93c5fd', dark: '#1d4ed8' },
    { id: 'nature',    name: 'Natura',     color: '#22c55e', light: '#86efac', dark: '#15803d' },
    { id: 'lightning', name: 'Błyskawica', color: '#eab308', light: '#fef08a', dark: '#a16207' },
    { id: 'ether',     name: 'Eter',       color: '#a855f7', light: '#e9d5ff', dark: '#6b21a8' },
    { id: 'nova',      name: 'Nowa',       color: '#ec4899', light: '#fbcfe8', dark: '#9d174d' }
];

const POWER_TYPES = {
    NONE: 'none',
    ROCKET_H: 'rocket_h',
    ROCKET_V: 'rocket_v',
    BOMB: 'bomb',
    WISP: 'wisp',
    ORB: 'orb'
};

// Każdy rozdział: 20 poziomów = 20 gwiazdek, ostatni etap wymaga pokonania bossa.
const CHAPTERS = {
    1: {
        id: 1,
        name: 'Słoneczna Polana — Ogród Żywiołów',
        shortName: 'Słoneczna Polana',
        bossLevel: 20,
        completionReward: { coins: 400, hammer: 1, swap: 1, shuffle: 1 },
        steps: [
            { title: 'Oczyść Fontannę i Ścieżkę',       cost: 1, rewardCoins: 80  },
            { title: 'Zasadź Kwitnące Drzewa',           cost: 2, rewardCoins: 110 },
            { title: 'Wznieś Kamienny Łuk',              cost: 3, rewardCoins: 140 },
            { title: 'Zapal Złote Latarnie',             cost: 4, rewardCoins: 180 },
            { title: 'Odbuduj Ołtarz i Kryształ',        cost: 4, rewardCoins: 230 },
            { title: 'Otwórz Portal Kryształowej Zatoki', cost: 6, rewardCoins: 300, requiresBossLevel: 20 }
        ]
    },
    2: {
        id: 2,
        name: 'Kryształowa Zatoka — Świątynia Fal',
        shortName: 'Kryształowa Zatoka',
        bossLevel: 40,
        completionReward: { coins: 650, hammer: 2, swap: 2, shuffle: 2 },
        steps: [
            { title: 'Wznieś Marmurowy Taras i Schody',   cost: 1,  rewardCoins: 150 },
            { title: 'Zbuduj Kamienno-Złote Łuki',        cost: 2,  rewardCoins: 190 },
            { title: 'Zapal Latarnie Ścieżek Zatoki',     cost: 3,  rewardCoins: 240 },
            { title: 'Osadź Wielki Kryształ Zatoki',      cost: 4,  rewardCoins: 290 },
            { title: 'Przebudź Runiczny Krąg Ognia',      cost: 4,  rewardCoins: 350 },
            { title: 'Otwórz Szlak Dalszych Krain',       cost: 6, rewardCoins: 450, requiresBossLevel: 40 }
        ]
    }
};

const SHOP_CHESTS = [
    { id: 'chest_small', name: 'Skrzynia Żywiołów', icon: '🎁', cost: 180, desc: '1–2 losowe boostery + zwrot Run', rewards: () => ({ hammer: 1, shuffle: 1, coins: 40 }) },
    { id: 'chest_mid',   name: 'Skrzynia Mistrza',  icon: '🧰', cost: 340, desc: 'Po 2 sztuki boosterów',          rewards: () => ({ hammer: 2, swap: 2, shuffle: 1 }) },
    { id: 'chest_mega',  name: 'Skrzynia Arcymaga', icon: '👑', cost: 580, desc: 'Po 3 boostery + 120 Run',        rewards: () => ({ hammer: 3, swap: 3, shuffle: 3, coins: 120 }) }
];

const SHOP_BOOSTERS = [
    { id: 'buy_hammer',  name: 'Piorun ×2',  icon: '⚡', cost: 120, desc: 'Niszczy wybrane pole',  rewards: () => ({ hammer: 2 }) },
    { id: 'buy_swap',    name: 'Zamiana ×2', icon: '⇄',  cost: 120, desc: 'Darmowa zamiana pól',   rewards: () => ({ swap: 2 }) },
    { id: 'buy_shuffle', name: 'Tasuj ×2',   icon: '🌀', cost: 100, desc: 'Nowy układ planszy',    rewards: () => ({ shuffle: 2 }) }
];

// =====================================================================
// 3. STAN GRACZA I AUTOZAPIS (LOCALSTORAGE)
// =====================================================================
const STORAGE_KEY = 'zywioly_magia_save_v2';
const SAVE_VERSION = 3;

function getBuiltStarCost(state) {
    const current = CHAPTERS[state.chapterId] || CHAPTERS[1];
    return Object.values(CHAPTERS).filter(ch => ch.id < current.id)
        .reduce((sum,ch) => sum + ch.steps.reduce((n,st) => n + st.cost, 0), 0)
        + current.steps.slice(0, state.chapterStep).reduce((sum,st) => sum + st.cost, 0);
}

function syncCampaignStars(state) {
    state.altarStars = state.completedLevels.length;
    state.stars = Math.max(0, state.altarStars - getBuiltStarCost(state));
}

function normalizeCampaignSave(state, parsed) {
    // Stars from old score thresholds are replaced by the one-star campaign budget.
    // Legacy saves did not distinguish developer jumps from actual wins.
    const clampLevel = n => Math.max(1, Math.min(CONFIG.MAX_LEVEL + 1, Math.trunc(Number(n) || 1)));
    const legacy = parsed.saveVersion !== SAVE_VERSION || !Array.isArray(parsed.completedLevels);
    const oldLevel = clampLevel(parsed.level);
    const inferred = legacy ? Math.max(oldLevel - 1, state.chapterId === 2 ? 20 : 0,
        state.chapterStep === 6 ? CHAPTERS[state.chapterId].bossLevel : 0) : 0;
    const ids = legacy ? Array.from({length: inferred}, (_,i) => i+1) : parsed.completedLevels;
    const unique = new Set(ids.filter(n => Number.isInteger(n) && n >= 1 && n <= CONFIG.MAX_LEVEL));
    // Campaign progression is contiguous; malformed non-contiguous entries cannot unlock content.
    let next = 1;
    while (unique.has(next) && next <= CONFIG.MAX_LEVEL) next++;
    state.completedLevels = Array.from({length: next-1}, (_,i) => i+1);
    state.level = next;
    if (state.chapterId === 2 && next < 21) {
        state.chapterId = 1;
        state.chapterStep = 0;
    }
    if (state.chapterId === 1 && state.chapterStep === 6 && next >= 21) {
        state.chapterId = 2;
        state.chapterStep = 0;
    }
    state.saveVersion = SAVE_VERSION;
    syncCampaignStars(state);
    return state;
}


function loadPlayerState() {
    const defaultState = {
        level: CONFIG.START_LEVEL,
        coins: 450,
        stars: 0,
        saveVersion: SAVE_VERSION,
        completedLevels: [],
        chapterId: 1,
        chapterStep: 0,
        altarStars: 0,
        lives: CONFIG.MAX_LIVES,
        boosters: { hammer: 3, swap: 3, shuffle: 3 },
        eventData: createDefaultEventData(EVENT_CONFIG),
        dailyEventData: createDefaultEventData(EVENT_DAILY_CONFIG)
    };
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState));
            return defaultState;
        }
        const parsed = JSON.parse(raw);
        const ev = parsed.eventData && parsed.eventData.id === EVENT_CONFIG.id
            ? {
                ...createDefaultEventData(EVENT_CONFIG),
                ...parsed.eventData,
                stats: { ...(parsed.eventData.stats || {}) },
                claimedTasks: { ...(parsed.eventData.claimedTasks || {}) },
                claimedMilestones: { ...(parsed.eventData.claimedMilestones || {}) }
            }
            : createDefaultEventData(EVENT_CONFIG);

        const dev = parsed.dailyEventData && parsed.dailyEventData.id === EVENT_DAILY_CONFIG.id
            ? {
                ...createDefaultEventData(EVENT_DAILY_CONFIG),
                ...parsed.dailyEventData,
                stats: { ...(parsed.dailyEventData.stats || {}) },
                claimedTasks: { ...(parsed.dailyEventData.claimedTasks || {}) },
                claimedMilestones: { ...(parsed.dailyEventData.claimedMilestones || {}) }
            }
            : createDefaultEventData(EVENT_DAILY_CONFIG);

        const state = {
            ...defaultState,
            ...parsed,
            level: Math.max(1, parsed.level || CONFIG.START_LEVEL),
            chapterId: parsed.chapterId === 2 ? 2 : 1,
            chapterStep: Math.max(0, Math.min(6, parsed.chapterStep || 0)),
            boosters: { ...defaultState.boosters, ...(parsed.boosters || {}) },
            eventData: ev,
            dailyEventData: dev
        };

        return normalizeCampaignSave(state, parsed);
    } catch (err) {
        return defaultState;
    }
}

let player = loadPlayerState();
let normalPlayer = null;

function isDeveloperMode() { return normalPlayer !== null; }
function enterDeveloperMode() {
    if (!isDeveloperMode()) {
        normalPlayer = player;
        player = JSON.parse(JSON.stringify(player));
    }
}
function exitDeveloperMode() {
    if (isDeveloperMode()) {
        player = normalPlayer;
        normalPlayer = null;
        renderLobby();
    }
}
function isCampaignComplete() {
    return player.level > CONFIG.MAX_LEVEL && player.chapterId === 2 &&
        player.chapterStep >= CHAPTERS[2].steps.length;
}


function savePlayerState() {
    if (isDeveloperMode()) return;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
    } catch (err) {}
}

function getCurrentChapter() {
    return CHAPTERS[player.chapterId] || CHAPTERS[1];
}

// Blokada 21. poziomu, dopóki Rozdział 1 nie ma ukończonych wszystkich 6 etapów
function isChapter1GateActive() {
    return (player.level >= 21) && (player.chapterId === 1) && ((player.chapterStep || 0) < CHAPTERS[1].steps.length);
}

// Blokada 41. poziomu, dopóki Rozdział 2 nie ma ukończonych wszystkich 6 etapów
function isChapter2GateActive() {
    return (player.level >= 41) && (player.chapterId === 2) && ((player.chapterStep || 0) < CHAPTERS[2].steps.length);
}

// Sprawdza, czy dany etap rozdziału jest zablokowany przez niepokonanego Bossa
function isStepBossLocked(stepDef) {
    if (!stepDef || !stepDef.requiresBossLevel) return false;
    return isDeveloperMode() ? player.level <= stepDef.requiresBossLevel : !player.completedLevels.includes(stepDef.requiresBossLevel);
}

// =====================================================================
// 6. UI, MODALE, TOAST, LOBBY & SKLEP
// =====================================================================
let toastTimer = null;
function showToast(msg) {
    const box = document.getElementById('toast-box');
    box.textContent = msg;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 2800);
}

function openModal(title, bodyHtml, actions = []) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    const actWrap = document.getElementById('modal-actions');
    actWrap.innerHTML = '';
    actions.forEach(a => {
        const btn = document.createElement('button');
        btn.className = a.className || 'btn-secondary';
        btn.textContent = a.text;
        btn.addEventListener('click', a.onClick);
        actWrap.appendChild(btn);
    });
    document.getElementById('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
}

function renderLobby() {
    document.getElementById('btn-save-menu').title = isDeveloperMode() ? 'Tryb testowy — bez zapisu' : 'Ustawienia i tryb testowy';
    document.getElementById('btn-save-menu').classList.toggle('dev-active', isDeveloperMode());
    document.getElementById('res-lives').textContent = player.lives;
    document.getElementById('res-coins').textContent = player.coins;
    document.getElementById('res-stars').textContent = player.stars;

    const ch = getCurrentChapter();
    const totalSteps = ch.steps.length;
    const step = Math.min(totalSteps, player.chapterStep || 0);

    const lobbyScreen = document.getElementById('lobby-screen');
    lobbyScreen.classList.toggle('chapter-2', ch.id === 2);

    // Prawy przycisk dolny: Rozdział X • Y/6
    const chapterTagEl = document.getElementById('chapter-tag');
    const chapterCountEl = document.getElementById('chapter-step-count');
    const chapterFillEl = document.getElementById('chapter-progress-fill');
    const chapterBtnEl = document.getElementById('btn-open-chapter');

    if (chapterTagEl) chapterTagEl.textContent = `Rozdział ${ch.id}`;
    if (chapterCountEl) chapterCountEl.textContent = `${step}/${totalSteps}`;
    if (chapterFillEl) chapterFillEl.style.width = `${(step / totalSteps) * 100}%`;

    const gate1Active = isChapter1GateActive();
    const gate2Active = isChapter2GateActive();
    const anyGateActive = gate1Active || gate2Active;

    const nextStepDef = step < totalSteps ? ch.steps[step] : null;
    const nextLockedByBoss = isStepBossLocked(nextStepDef);
    const canAffordNext = nextStepDef && !nextLockedByBoss && player.stars >= nextStepDef.cost;

    if (chapterBtnEl) {
        chapterBtnEl.classList.toggle('needs-build', anyGateActive || canAffordNext);
    }

    // Lewy przycisk dolny: Poziom X
    const lvlDef = player.level <= CONFIG.MAX_LEVEL ? getLevelDefinition(player.level) : null;
    const playBtn = document.getElementById('btn-play-level');
    const playTitle = document.getElementById('play-btn-title');
    const playSub = document.getElementById('play-btn-sub');
    const subPill = document.getElementById('lobby-level-subtitle');

    if (isCampaignComplete()) {
        playBtn.classList.remove('boss-btn', 'locked-btn');
        if (playTitle) playTitle.textContent = 'Kampania ukończona';
        if (playSub) playSub.textContent = 'WIĘCEJ WKRÓTCE';
        if (subPill) subPill.textContent = 'Kryształowa Zatoka • 40/40';
    } else if (anyGateActive) {
        playBtn.classList.remove('boss-btn');
        playBtn.classList.add('locked-btn');
        if (playTitle) playTitle.textContent = player.level > CONFIG.MAX_LEVEL ? '🔒 Finał rozdziału' : `🔒 Poziom ${player.level}`;
        if (playSub) playSub.textContent = `DOKOŃCZ ROZDZIAŁ ${ch.id}`;
        if (subPill) subPill.textContent = `${ch.shortName} • Zbuduj ${totalSteps - step} etapy`;
    } else if (lvlDef) {
        playBtn.classList.remove('locked-btn');
        playBtn.classList.toggle('boss-btn', !!lvlDef.isBossLevel);
        if (playTitle) {
            playTitle.textContent = lvlDef.isBossLevel ? `👑 Poziom ${player.level}` : `Poziom ${player.level}`;
        }
        if (playSub) {
            playSub.textContent = lvlDef.isBossLevel ? 'WALKA Z BOSSEM' : 'GRAJ';
        }
        if (subPill) {
            const worldLabel = player.level >= 21 ? 'Kryształowa Zatoka' : 'Słoneczna Polana';
            subPill.textContent = `${worldLabel} • ${lvlDef.shapeName}`;
        }
    }

    // Badges dla obu wydarzeń
    const evBadge = document.getElementById('event-fab-badge');
    const c1 = getEventClaimableCount('sequential');
    evBadge.textContent = c1;
    evBadge.classList.toggle('hidden', c1 <= 0);

    const dBadge = document.getElementById('event-daily-fab-badge');
    const c2 = getEventClaimableCount('daily');
    dBadge.textContent = c2;
    dBadge.classList.toggle('hidden', c2 <= 0);

    renderShop();
}

function handlePlayButtonClick() {
    if (isCampaignComplete()) {
        openModal('Kampania ukończona!', '<div>Ukończono 40 poziomów i oba rozdziały. Nowa zawartość pojawi się w przyszłości.</div>', [{ text: 'Wróć do lobby', className: 'btn-primary', onClick: closeModal }]);
        return;
    }
    if (isDeveloperMode() && player.level <= CONFIG.MAX_LEVEL) { startLevel(player.level); return; }
    if (isChapter1GateActive()) {
        showToast('Otwórz portal w Rozdziale 1, aby odblokować Poziom 21!');
        openChapterModal(true);
        return;
    }
    if (isChapter2GateActive()) {
        showToast('Dokończ finał Rozdziału 2, aby wyruszyć dalej!');
        openChapterModal(true);
        return;
    }
    startLevel(player.level);
}

function renderShop() {
    const chestsGrid = document.getElementById('shop-chests-grid');
    const boostGrid = document.getElementById('shop-boosters-grid');
    chestsGrid.innerHTML = '';
    boostGrid.innerHTML = '';

    SHOP_CHESTS.forEach(item => {
        const card = document.createElement('div');
        card.className = 'shop-card';
        card.innerHTML = `
            <div class="shop-card-icon">${item.icon}</div>
            <div class="shop-card-name">${item.name}</div>
            <div class="shop-card-desc">${item.desc}</div>
            <button class="btn-shop-buy">${item.cost} 🪙</button>
        `;
        card.querySelector('button').addEventListener('click', () => buyShopItem(item, true));
        chestsGrid.appendChild(card);
    });

    SHOP_BOOSTERS.forEach(item => {
        const card = document.createElement('div');
        card.className = 'shop-card';
        card.innerHTML = `
            <div class="shop-card-icon">${item.icon}</div>
            <div class="shop-card-name">${item.name}</div>
            <div class="shop-card-desc">${item.desc}</div>
            <button class="btn-shop-buy">${item.cost} 🪙</button>
        `;
        card.querySelector('button').addEventListener('click', () => buyShopItem(item, false));
        boostGrid.appendChild(card);
    });
}

function buyShopItem(item, isChest) {
    if (player.coins < item.cost) {
        showToast('Za mało Złotych Run!');
        return;
    }
    player.coins -= item.cost;
    addEventStat('coins_spent', item.cost);
    if (isChest) addEventStat('chests_opened', 1);
    const bundle = item.rewards();
    grantRewardBundle(bundle);
    savePlayerState();
    renderLobby();
    showToast(`Kupiono ${item.name}: ${formatRewardShort(bundle)}`);
}

function openChapterModal(fromLevelGate = false) {
    const ch = getCurrentChapter();
    const totalSteps = ch.steps.length;

    const listHtml = ch.steps.map((st, idx) => {
        const isDone = idx < player.chapterStep;
        const isNext = idx === player.chapterStep;
        const bossLocked = isStepBossLocked(st);

        let rightHtml = '';
        if (isDone) {
            rightHtml = `<span style="color:#15803d;font-weight:900;font-size:0.78rem">✓ Gotowe</span>`;
        } else if (isNext && bossLocked) {
            rightHtml = `<span style="background:#fee2e2;border:1.5px solid #ef4444;color:#991b1b;border-radius:10px;padding:4px 8px;font-weight:900;font-size:0.68rem;text-align:center">👑 Pokonaj Bossa<br>(Poz. ${st.requiresBossLevel})</span>`;
        } else if (isNext) {
            rightHtml = `<button class="btn-primary gold" style="width:auto;padding:6px 13px;font-size:0.76rem" data-build-step="${idx}">${st.cost} ⭐</button>`;
        } else if (bossLocked) {
            rightHtml = `<span style="color:#78716c;font-weight:800;font-size:0.7rem;text-align:right">🔒 Boss Poz. ${st.requiresBossLevel}<br>(${st.cost} ⭐)</span>`;
        } else {
            rightHtml = `<span style="color:#78716c;font-weight:800;font-size:0.74rem">🔒 ${st.cost} ⭐</span>`;
        }

        return `
            <div class="chapter-step-row ${isDone ? 'done' : (isNext && !bossLocked ? 'next-step' : '')}">
                <div>
                    <div style="font-size:0.8rem;font-weight:900;color:#1c1917">${idx + 1}. ${st.title}</div>
                    <div style="font-size:0.69rem;font-weight:800;color:#b45309">Nagroda: +${st.rewardCoins} 🪙</div>
                </div>
                ${rightHtml}
            </div>
        `;
    }).join('');

    const gateBanner = fromLevelGate
        ? `<div style="background:#fef3c7;border:1.5px solid #f59e0b;border-radius:12px;padding:7px 10px;margin-bottom:8px;font-size:0.75rem;font-weight:800;color:#78350f">
            🔒 Aby wyruszyć na <strong>Poziom ${player.level}</strong>, dokończ wszystkie 6 etapów Rozdziału ${ch.id}!
           </div>`
        : '';

    openModal(
        `Rozdział ${ch.id}: ${ch.name}`,
        `${gateBanner}
         <div style="margin-bottom:8px;font-size:0.79rem;color:#44403c">Masz obecnie <strong>${player.stars} ⭐</strong>. Ukończ wszystkie ${totalSteps} etapów budowy!</div>
         <div class="chapter-steps-list no-scrollbar">${listHtml}</div>`,
        [{ text: 'Zamknij', className: 'btn-secondary', onClick: closeModal }]
    );

    document.querySelectorAll('[data-build-step]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.buildStep);
            const stepDef = ch.steps[idx];
            if (player.chapterId !== ch.id || idx !== player.chapterStep || !stepDef) return;

            if (isStepBossLocked(stepDef)) {
                showToast(`Najpierw pokonaj Bossa na Poziomie ${stepDef.requiresBossLevel}!`);
                return;
            }
            if (player.stars < stepDef.cost) {
                showToast(`Potrzebujesz ${stepDef.cost} ⭐!`);
                return;
            }

            // 1. Odjęcie gwiazdek, aktualizacja etapu i nagroda za etap
            player.stars -= stepDef.cost;
            player.chapterStep = idx + 1;
            player.coins += stepDef.rewardCoins;
            addEventStat('stars_spent', stepDef.cost);
            addEventStat('build_steps', 1);
            addEventStat('coins_earned', stepDef.rewardCoins);

            const builtChapterId = ch.id;
            const builtStep = player.chapterStep;
            const isChapterFinished = builtStep >= totalSteps;

            // Przy 6. etapie Rozdziału 1 przejście odbywa się bezpośrednio z ch1_5.jpg -> ch2_0.jpg
            const transitionTarget = (isChapterFinished && builtChapterId === 1)
                ? { chapterId: 2, step: 0 }
                : null;

            if (isChapterFinished) {
                const reward = ch.completionReward;
                grantRewardBundle(reward);
                if (builtChapterId === 1) {
                    player.chapterId = 2;
                    player.chapterStep = 0;
                }
            }

            if (!isDeveloperMode()) syncCampaignStars(player);
            savePlayerState();
            closeModal();
            renderLobby();

            // 2. Uruchomienie 1,5s pokazu budowy (zniknięcie UI, crossfade tła, rozbłysk i złote iskierki)
            const onCutsceneEnd = () => {
                if (!isChapterFinished) {
                    openChapterModal(fromLevelGate);
                    showToast(`Zbudowano: ${stepDef.title}! (+${stepDef.rewardCoins} 🪙)`);
                    return;
                }

                const reward = ch.completionReward;
                if (builtChapterId === 1) {
                    openModal(
                        '🎉 Rozdział 1 Ukończony!',
                        `<div style="font-size:1.8rem;margin-bottom:6px">🏛️✨🌊</div>
                         <div>Odbudowałeś w pełni <strong>Słoneczną Polanę</strong> i otworzyłeś przejście!</div>
                         <div style="margin-top:8px;padding:8px 10px;background:#fef3c7;border:1.5px solid #f59e0b;border-radius:12px;font-weight:900;color:#78350f">
                            Nagroda Rozdziału: ${formatRewardShort(reward)}
                         </div>
                         <div style="margin-top:8px;font-size:0.8rem;color:#0e7490;font-weight:800">
                            Witaj w Rozdziale 2: Kryształowa Zatoka (Świątynia Fal)!
                         </div>`,
                        [
                            {
                                text: `Zagraj Poziom ${player.level}!`,
                                className: 'btn-primary',
                                onClick: () => { closeModal(); startLevel(player.level); }
                            },
                            {
                                text: 'Odkrywaj Kryształową Zatokę',
                                className: 'btn-primary gold',
                                onClick: () => { closeModal(); renderLobby(); }
                            }
                        ]
                    );
                } else {
                    openModal(
                        '👑 Rozdział 2 Ukończony!',
                        `<div style="font-size:1.8rem;margin-bottom:6px">🌊💎🔥</div>
                         <div><strong>Kryształowa Zatoka</strong> lśni pełnią swojej mocy!</div>
                         <div style="margin-top:8px;padding:8px 10px;background:#fef3c7;border:1.5px solid #f59e0b;border-radius:12px;font-weight:900;color:#78350f">
                            Nagroda Główna: ${formatRewardShort(reward)}
                         </div>`,
                        [{ text: 'Wspaniale!', className: 'btn-primary gold', onClick: closeModal }]
                    );
                }
            };

            if (typeof triggerLobbyBuildEffect === 'function') {
                triggerLobbyBuildEffect(builtChapterId, builtStep, onCutsceneEnd, transitionTarget);
            } else {
                onCutsceneEnd();
            }
        });
    });
}

function openSaveAndTestModal() {
    const testLevelStart = 1;
    const testLevelEnd = 40;

    const levelButtons = Array.from({ length: testLevelEnd - testLevelStart + 1 }, (_, i) => {
        const num = testLevelStart + i;
        const isCur = num === player.level;
        const isBoss = !!getLevelDefinition(num)?.isBossLevel;
        const label = isBoss ? `${num}👑` : `${num}`;
        return `<button class="btn-level-jump ${isCur ? 'current' : ''}" data-jump-lvl="${num}">${label}</button>`;
    }).join('');

    const dailyPair=getEventPair('daily');
    const dailyUnlocked = getEffectiveUnlockedStage(dailyPair.cfg,dailyPair.ev);

    openModal(
        isDeveloperMode() ? 'Tryb testowy (bez zapisu)' : 'Ustawienia i Wybór Poziomu',
        `<div style="font-size:0.78rem;color:#44403c;text-align:left">
            Przeskocz na dowolny poziom w trybie testowym. Zmiany testowe nie są zapisywane w kampanii.
         </div>
         <div class="level-jump-grid">${levelButtons}</div>
         <div style="font-size:0.74rem;color:#0e7490;font-weight:800;text-align:left;margin-top:4px">
            Kronika 7 Dni: obecnie odblokowany <strong>Dzień ${dailyUnlocked}/6</strong>
         </div>`,
        [
            {
                text: '+10 ⭐ do testów budowy',
                className: 'btn-primary gold',
                onClick: () => {
                    enterDeveloperMode();
                    player.stars += 10;
                    savePlayerState();
                    renderLobby();
                    closeModal();
                    showToast('Dodano +10 ⭐ do testów!');
                }
            },
            {
                text: '+1 Dzień w Kronice 7 Dni (Test)',
                className: 'btn-primary',
                onClick: () => {
                    enterDeveloperMode();
                    getEventPair('daily');
                    player.dailyEventData.devDayOffset = Math.min(5, (player.dailyEventData.devDayOffset || 0) + 1);
                    savePlayerState();
                    renderLobby();
                    closeModal();
                    const curD = getEffectiveUnlockedStage(EVENT_DAILY_CONFIG, player.dailyEventData);
                    showToast(`Kronika 7 Dni: odblokowano Dzień ${curD}!`);
                }
            },
            ...(isDeveloperMode() ? [{ text: 'Wyjdź z trybu testowego', className: 'btn-primary', onClick: () => { closeModal(); exitDeveloperMode(); } }] : []),
            { text: 'Zamknij', className: 'btn-secondary', onClick: closeModal }
        ]
    );

    document.querySelectorAll('[data-jump-lvl]').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetLvl = Number(btn.dataset.jumpLvl);
            enterDeveloperMode();
            player.level = targetLvl;
            player.chapterId = targetLvl > 20 ? 2 : 1;
            player.chapterStep = 0;
            savePlayerState();
            renderLobby();
            closeModal();
            showToast(`Ustawiono Poziom ${targetLvl}`);
        });
    });
}