(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  // Single easily editable campaign unlock & intro level schedule
  const PROGRESSION_SCHEDULE = [
    { level: 1,   mechanic: 'basic',        type: 'handcrafted' },
    { level: 2,   mechanic: 'walls',        type: 'handcrafted' },
    { level: 5,   mechanic: 'angledWalls',  type: 'handcrafted' },
    { level: 10,  mechanic: 'water',        type: 'handcrafted' },
    { level: 15,  mechanic: 'sand',         type: 'handcrafted' },
    { level: 20,  mechanic: 'ice',          type: 'handcrafted' },
    { level: 30,  mechanic: 'movingGates',  type: 'handcrafted' },
    { level: 40,  mechanic: 'portals',      type: 'handcrafted' },
    { level: 50,  mechanic: 'bumpers',      type: 'handcrafted' },
    { level: 60,  mechanic: 'boostZones',   type: 'handcrafted' },
    { level: 75,  mechanic: 'spinners',     type: 'handcrafted' },
    { level: 100, mechanic: 'buttonsGates', type: 'handcrafted' }
  ];

  const MECHANIC_UNLOCKS = {};
  const INTRO_LEVELS = [];
  for (let i = 0; i < PROGRESSION_SCHEDULE.length; i++) {
    const item = PROGRESSION_SCHEDULE[i];
    MECHANIC_UNLOCKS[item.mechanic] = item.level;
    INTRO_LEVELS.push(item.level);
  }

  NS.CONFIG = {
    VERSION: '1.3.1',
    GENERATOR_VERSION: 6,
    GENERATOR_SEED: 20261208,

    // Set to false in portal production builds to completely disable DEBUG tools
    DEBUG_TOOLS_ALLOWED: true,

    // Campaign progression schedule (single source of truth)
    PROGRESSION_SCHEDULE: PROGRESSION_SCHEDULE,
    MECHANIC_UNLOCKS: MECHANIC_UNLOCKS,
    INTRO_LEVELS: INTRO_LEVELS,

    // Three-lives system
    MAX_LIVES: 3,
    LIFE_RECOVERY_INTERVAL: 5, // Recover +1 life after completing holes 5, 10, 15, ...

    // Logical board dimensions (vertical portrait golf table)
    BOARD_WIDTH: 360,
    BOARD_HEIGHT: 600,
    RAIL_THICKNESS: 18,

    // Inner playable turf bounds
    PLAY_MIN_X: 18,
    PLAY_MAX_X: 342,
    PLAY_MIN_Y: 18,
    PLAY_MAX_Y: 582,

    // Ball & hole dimensions
    BALL_RADIUS: 10,
    HOLE_RADIUS: 16.5,
    HOLE_CAPTURE_RADIUS: 15.2,
    HOLE_MAX_CAPTURE_SPEED: 540,
    HOLE_LIP_RADIUS: 20.5,
    HOLE_LIP_MAX_SPEED: 260,
    HOLE_LIP_PULL: 190,

    // Fixed physics constants (identical across all levels, aim preview, and solver)
    FIXED_DT: 1 / 120,
    MAX_SUBSTEP_DIST: 3.4, // <= 0.35 * BALL_RADIUS
    MAX_SPEED: 960,
    MIN_LAUNCH_SPEED: 85,
    MAX_LAUNCH_SPEED: 860,
    STOP_SPEED: 9.0,
    MAX_SHOT_TIME: 11.0,

    // Friction model: deceleration = (LINEAR_DRAG * speed + ROLLING_FRICTION) * surfaceMult
    TURF_LINEAR_DRAG: 0.72,
    TURF_ROLLING_FRICTION: 58.0,
    SAND_FRICTION_MULT: 2.5,
    ICE_FRICTION_MULT: 0.3,

    // Collision & mechanics tuning
    RAIL_RESTITUTION: 0.82,
    WALL_RESTITUTION: 0.82,
    GATE_RESTITUTION: 0.84,
    SPINNER_RESTITUTION: 0.85,
    BUMPER_RESTITUTION: 1.05,
    BUMPER_DEFAULT_BOOST: 1.18,
    BUMPER_MIN_OUT_SPEED: 380,
    BUMPER_MAX_OUT_SPEED: 760,
    BUMPER_COOLDOWN: 0.09,

    PORTAL_COOLDOWN: 0.28,
    PORTAL_MIN_EXIT_SPEED: 130,

    BOOST_DEFAULT_ACCEL: 780,
    BOOST_DEFAULT_MAX_SPEED: 640,

    // Input & aiming
    AIM_DEADZONE_LOGICAL: 10,
    AIM_MAX_DRAG_LOGICAL: 140,
    AIM_PREVIEW_MAX_TIME: 11.0,
    AIM_PREVIEW_DOT_SPACING: 15,
    AIM_SHORT_INDICATOR_MIN: 34,
    AIM_SHORT_INDICATOR_MAX: 88,

    // Generator & solver budgets
    HANDCRAFTED_COUNT: INTRO_LEVELS.length,
    GENERATOR_MAX_ATTEMPTS: 22,
    GENERATOR_TIME_BUDGET_MS: 55,
    GENERATOR_PREGEN_AHEAD: 3,
    GENERATOR_CACHE_LIMIT: 260,

    // Difficulty progression thresholds
    PROGRESSION: {
      TIER_1_MAX: 20,
      TIER_2_MAX: 49,
      TIER_3_MAX: 99
    },

    // Scoring
    SCORE_DIRECT: 1,
    SCORE_BANK: 2,
    GEMS_DIRECT: 1,
    GEMS_BANK: 2,

    // Storage keys
    STORAGE_KEY: 'one_shot_golf_save_v2',
    LEGACY_STORAGE_KEYS: [
      'one_shot_golf_save_v1',
      'one_shot_golf_save',
      'oneshot_golf_save',
      'osg_save'
    ],

    // 10 cosmetic ball skins (identical physics); classic is the free starter.
    BALLS: [
      { id: 'classic', cost: 0,   primary: '#ffffff', secondary: '#dde4ec', accent: '#c0cad6', style: 'classic' },
      { id: 'gold',    cost: 50,   primary: '#ffd54f', secondary: '#e09f1f', accent: '#fff7d6', style: 'gold' },
      { id: 'neon',    cost: 50,   primary: '#4af2c5', secondary: '#0d9f80', accent: '#d8fff4', style: 'neon' },
      { id: 'ruby',    cost: 50,   primary: '#ff5268', secondary: '#a8132d', accent: '#ffc2cb', style: 'ruby' },
      { id: 'ice',     cost: 50,  primary: '#bfefff', secondary: '#5aa9d6', accent: '#ffffff', style: 'ice' },
      { id: 'fire',    cost: 50, primary: '#ff9636', secondary: '#c72c1c', accent: '#fff0a8', style: 'fire' },
      { id: 'galaxy',  cost: 50, primary: '#5643a8', secondary: '#18123b', accent: '#a78bfa', style: 'galaxy' },
      { id: 'ocean', cost: 50, primary: '#3498f5', secondary: '#124c96', accent: '#c4f5ff', style: 'ocean' },
      { id: 'copper', cost: 50, primary: '#d88c53', secondary: '#7b3c23', accent: '#ffe2b8', style: 'copper' },
      { id: 'obsidian', cost: 50, primary: '#555b70', secondary: '#171b28', accent: '#d3d9e8', style: 'obsidian' }
    ],

    // Mechanic visual colors (natural golf palette + distinct readable mechanic hues)
    COLORS: {
      PORTAL_PAIRS: [
        { main: '#38bdf8', glow: '#bae6fd', dark: '#0369a1' },
        { main: '#c084fc', glow: '#f3e8ff', dark: '#6b21a8' }
      ],
      GATE_PAIRS: [
        { main: '#f59e0b', light: '#fef3c7', dark: '#92400e' },
        { main: '#ec4899', light: '#fce7f3', dark: '#9d174d' }
      ]
    },

    // Audio throttling
    AUDIO_COOLDOWNS_MS: {
      bounce: 38,
      bumper: 65,
      sand: 220,
      ice: 240,
      boost: 220,
      portal: 140,
      button: 120,
      gate: 150
    }
  };
})(window);
