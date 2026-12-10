// Referencje DOM
const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');

const canvasContainer = document.getElementById('canvas-container');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('high-score');
const hudModeEl = document.getElementById('hud-mode');
const menuHighscoreEl = document.getElementById('menu-highscore');

const energyBarWrap = document.getElementById('energy-bar-wrap');
const energyBarFill = document.getElementById('energy-bar-fill');

const menuOverlay = document.getElementById('menu-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const gameoverSummary = document.getElementById('gameover-summary');
const newRecordBadge = document.getElementById('new-record-badge');
const finalScoreEl = document.getElementById('final-score');
const finalHighscoreEl = document.getElementById('final-highscore');

const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');
const pauseBtn = document.getElementById('pause-btn');
const hudMenuBtn = document.getElementById('hud-menu-btn');
const resumeBtn = document.getElementById('resume-btn');
const pauseMenuBtn = document.getElementById('pause-menu-btn');

const modeCards = document.querySelectorAll('.mode-card');
const sizeButtons = document.querySelectorAll('#size-grid .pill-btn');
const speedButtons = document.querySelectorAll('#speed-grid .pill-btn');
const themeButtons = document.querySelectorAll('#theme-grid .pill-btn');

// Definicje motywów kolorystycznych
const THEMES = {
    emerald: {
        bgDeep: '#071117',
        bgPanel: 'rgba(11, 24, 32, 0.84)',
        bgCard: 'rgba(18, 38, 49, 0.88)',
        bgCardHover: 'rgba(26, 53, 68, 0.95)',
        borderSubtle: 'rgba(52, 211, 153, 0.25)',
        tileA: '#0c1b24',
        tileB: '#10232f',
        tileBorder: 'rgba(52, 211, 153, 0.08)',
        snakeBody: '#10b981',
        snakeHead: '#34d399',
        snakeHighlight: 'rgba(167, 243, 208, 0.45)',
        accent: '#10b981',
        accentLight: '#34d399',
        accentDark: '#059669',
        accentGlow: 'rgba(16, 185, 129, 0.26)',
        crystal: '#f59e0b',
        crystalLight: '#fbbf24',
        pylonFill: '#281320',
        pylonStroke: '#f43f5e'
    },
    ocean: {
        bgDeep: '#060f1d',
        bgPanel: 'rgba(10, 22, 42, 0.84)',
        bgCard: 'rgba(16, 34, 64, 0.88)',
        bgCardHover: 'rgba(24, 48, 88, 0.95)',
        borderSubtle: 'rgba(56, 189, 248, 0.25)',
        tileA: '#0b182e',
        tileB: '#0f203c',
        tileBorder: 'rgba(56, 189, 248, 0.08)',
        snakeBody: '#0ea5e9',
        snakeHead: '#38bdf8',
        snakeHighlight: 'rgba(186, 230, 253, 0.45)',
        accent: '#0ea5e9',
        accentLight: '#38bdf8',
        accentDark: '#0284c7',
        accentGlow: 'rgba(14, 165, 233, 0.26)',
        crystal: '#f59e0b',
        crystalLight: '#fbbf24',
        pylonFill: '#291224',
        pylonStroke: '#fb7185'
    },
    amethyst: {
        bgDeep: '#0e081a',
        bgPanel: 'rgba(21, 13, 38, 0.84)',
        bgCard: 'rgba(32, 20, 56, 0.88)',
        bgCardHover: 'rgba(46, 29, 78, 0.95)',
        borderSubtle: 'rgba(192, 132, 252, 0.25)',
        tileA: '#150d26',
        tileB: '#1c1233',
        tileBorder: 'rgba(192, 132, 252, 0.08)',
        snakeBody: '#a855f7',
        snakeHead: '#c084fc',
        snakeHighlight: 'rgba(233, 213, 255, 0.45)',
        accent: '#a855f7',
        accentLight: '#c084fc',
        accentDark: '#7e22ce',
        accentGlow: 'rgba(168, 85, 247, 0.26)',
        crystal: '#fbbf24',
        crystalLight: '#fde68a',
        pylonFill: '#2d1122',
        pylonStroke: '#f43f5e'
    },
    amber: {
        bgDeep: '#140d06',
        bgPanel: 'rgba(30, 20, 10, 0.84)',
        bgCard: 'rgba(46, 31, 15, 0.88)',
        bgCardHover: 'rgba(64, 43, 20, 0.95)',
        borderSubtle: 'rgba(251, 191, 36, 0.25)',
        tileA: '#1c1309',
        tileB: '#25190c',
        tileBorder: 'rgba(251, 191, 36, 0.08)',
        snakeBody: '#f59e0b',
        snakeHead: '#fbbf24',
        snakeHighlight: 'rgba(254, 243, 199, 0.48)',
        accent: '#f59e0b',
        accentLight: '#fbbf24',
        accentDark: '#d97706',
        accentGlow: 'rgba(245, 158, 11, 0.26)',
        crystal: '#10b981',
        crystalLight: '#34d399',
        pylonFill: '#2e1116',
        pylonStroke: '#ef4444'
    }
};

// Tryby rozgrywki
const MODES = {
    classic: {
        name: 'Klasyczny',
        wrapWalls: false,
        obstacleRatio: 0,
        survival: false,
        bonusMultiplier: 1.0
    },
    wrap: {
        name: 'Bez ścian',
        wrapWalls: true,
        obstacleRatio: 0,
        survival: false,
        bonusMultiplier: 1.0
    },
    obstacles: {
        name: 'Pylony',
        wrapWalls: false,
        obstacleRatio: 0.034,
        survival: false,
        bonusMultiplier: 1.5
    },
    survival: {
        name: 'Przetrwanie',
        wrapWalls: false,
        obstacleRatio: 0,
        survival: true,
        bonusMultiplier: 1.5
    }
};

// Rozmiary planszy (synchronizowane z gęstością kafelków w tle)
const SIZES = {
    small: { label: 'Mała', tiles: 15, bgTileTarget: 54 },
    medium: { label: 'Średnia', tiles: 20, bgTileTarget: 38 },
    large: { label: 'Duża', tiles: 25, bgTileTarget: 26 }
};

// Prędkości gry i tła
const SPEEDS = {
    slow: { name: 'Wolna', interval: 145, points: 10 },
    normal: { name: 'Normalna', interval: 108, points: 10 },
    fast: { name: 'Szybka', interval: 76, points: 15 },
    extreme: { name: 'Ekstremalna', interval: 52, points: 20 }
};

// Aktualnie wybrana konfiguracja
let currentMode = 'classic';
let currentSizeKey = 'medium';
let currentSpeedKey = 'normal';
let currentThemeKey = 'emerald';

let tileCount = SIZES[currentSizeKey].tiles;
let gridSize = 20;

// Stan głównej gry
let snake = [];
let prevSnake = [];
let obstacles = [];
let crystal = { x: 14, y: 10 };
let supernova = null;
let particles = [];

let dx = 1;
let dy = 0;
let directionQueue = [];
let score = 0;
let highScore = 0;
let crystalsCollected = 0;
let survivalEnergy = 100;

let isGameRunning = false;
let isPaused = false;
let lastLogicTime = 0;
let gameRenderInterp = 0;
let animTime = 0;

// Stan żywego tła AI za menu głównym
const bgState = {
    cols: 24,
    rows: 16,
    tileSize: 38,
    offsetX: 0,
    offsetY: 0,
    snake: [],
    prevSnake: [],
    dx: 1,
    dy: 0,
    crystal: { x: 12, y: 8 },
    supernova: null,
    obstacles: [],
    particles: [],
    energy: 100,
    crystalsEaten: 0,
    lastTick: 0
};

// Zastosowanie wybranego motywu kolorystycznego do CSS i płócien
function applyTheme(themeKey) {
    const t = THEMES[themeKey] || THEMES.emerald;
    const root = document.documentElement.style;
    root.setProperty('--bg-deep', t.bgDeep);
    root.setProperty('--bg-panel', t.bgPanel);
    root.setProperty('--bg-card', t.bgCard);
    root.setProperty('--bg-card-hover', t.bgCardHover);
    root.setProperty('--border-subtle', t.borderSubtle);
    root.setProperty('--accent', t.accent);
    root.setProperty('--accent-light', t.accentLight);
    root.setProperty('--accent-dark', t.accentDark);
    root.setProperty('--accent-glow', t.accentGlow);
    root.setProperty('--crystal', t.crystal);
    root.setProperty('--crystal-light', t.crystalLight);
}

// Zarządzanie rekordami w localStorage
function getStorageKey() {
    return `neonviper_v3_hs_${currentMode}_${currentSizeKey}_${currentSpeedKey}`;
}

function loadHighScore() {
    try {
        return parseInt(localStorage.getItem(getStorageKey()), 10) || 0;
    } catch (e) {
        return 0;
    }
}

function saveHighScore(val) {
    try {
        localStorage.setItem(getStorageKey(), val.toString());
    } catch (e) {}
}

function updateConfigUI() {
    modeCards.forEach(c => c.classList.toggle('active', c.dataset.mode === currentMode));
    sizeButtons.forEach(b => b.classList.toggle('active', b.dataset.size === currentSizeKey));
    speedButtons.forEach(b => b.classList.toggle('active', b.dataset.speed === currentSpeedKey));
    themeButtons.forEach(b => b.classList.toggle('active', b.dataset.theme === currentThemeKey));

    tileCount = SIZES[currentSizeKey].tiles;
    highScore = loadHighScore();
    highScoreEl.textContent = highScore;
    menuHighscoreEl.textContent = highScore;
    hudModeEl.textContent = `${MODES[currentMode].name} • ${tileCount}×${tileCount}`;
    applyTheme(currentThemeKey);
}
