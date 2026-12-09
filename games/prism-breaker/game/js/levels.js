/* ==========================================================================
   PRISM BREAKER — Central Mechanics Config, Power-Up Unlocks & Campaign Levels
   Grid: 9 Columns x 13 Rows
   Legend:
     '.' = empty
     'N' = normal (1 HP)
     'R' = reinforced (2 HP)
     'A' = armored (3 HP)
     'E' = explosive (1 HP, AoE blast)
     'B' = bonus (1 HP, guaranteed unlocked power-up)
     'U' = unbreakable (obstacle, not required)
     'G' = regenerating (2 HP, heals after 6.5s)
     'M' = moving (1 HP, horizontal patrol track)
     'S' = splitting (2 hits: splits into two 1 HP fragments)
     'P' = phasing (1 HP, cycles 3.0s solid / 1.5s intangible)
     'L' = linked (2 HP, energy-paired 1-to-1)
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  const GRID_COLS = 9;
  const GRID_ROWS = 13;

  const CHAR_TO_TYPE = {
    N: "normal",
    R: "reinforced",
    A: "armored",
    E: "explosive",
    B: "bonus",
    U: "unbreakable",
    G: "regenerating",
    M: "moving",
    S: "splitting",
    P: "phasing",
    L: "linked"
  };

  // Central configuration for all 11 block types
  const BLOCK_MECHANICS_CONFIG = {
    normal: {
      id: "normal",
      char: "N",
      unlockLevel: 1,
      endlessWave: 1,
      hp: 1,
      points: 50,
      required: true,
      placementRule: "any",
      maxPerBoard: 60,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 10,
      compatibleWith: ["reinforced", "armored", "explosive", "bonus", "unbreakable", "regenerating", "moving", "splitting", "phasing", "linked"],
      color: "#38bdf8",
      accent: "#bae6fd"
    },
    reinforced: {
      id: "reinforced",
      char: "R",
      unlockLevel: 2,
      endlessWave: 1,
      hp: 2,
      points: 110,
      required: true,
      placementRule: "any",
      maxPerBoard: 26,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 6,
      compatibleWith: ["normal", "armored", "explosive", "bonus", "unbreakable", "regenerating", "moving", "splitting", "phasing", "linked"],
      color: "#6366f1",
      accent: "#c7d2fe"
    },
    explosive: {
      id: "explosive",
      char: "E",
      unlockLevel: 3,
      endlessWave: 2,
      hp: 1,
      points: 130,
      required: true,
      placementRule: "interior",
      maxPerBoard: 5,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 3.2,
      compatibleWith: ["normal", "reinforced", "armored", "bonus", "unbreakable", "regenerating", "moving", "splitting", "phasing", "linked"],
      color: "#ef4444",
      accent: "#fecaca"
    },
    bonus: {
      id: "bonus",
      char: "B",
      unlockLevel: 6,
      endlessWave: 3,
      hp: 1,
      points: 100,
      required: true,
      placementRule: "any",
      maxPerBoard: 3,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 2.6,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "unbreakable", "regenerating", "moving", "splitting", "phasing", "linked"],
      color: "#a855f7",
      accent: "#f3e8ff"
    },
    armored: {
      id: "armored",
      char: "A",
      unlockLevel: 10,
      endlessWave: 4,
      hp: 3,
      points: 180,
      required: true,
      placementRule: "mid_upper",
      maxPerBoard: 12,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 3.4,
      compatibleWith: ["normal", "reinforced", "explosive", "bonus", "unbreakable", "regenerating", "moving", "splitting", "phasing", "linked"],
      color: "#f59e0b",
      accent: "#fde68a"
    },
    unbreakable: {
      id: "unbreakable",
      char: "U",
      unlockLevel: 15,
      endlessWave: 6,
      hp: Infinity,
      points: 0,
      required: false,
      placementRule: "corridor_safe",
      maxPerBoard: 6,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 2.2,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "bonus", "regenerating", "splitting", "phasing", "linked"],
      color: "#475569",
      accent: "#94a3b8"
    },
    regenerating: {
      id: "regenerating",
      char: "G",
      unlockLevel: 20,
      endlessWave: 8,
      hp: 2,
      points: 150,
      required: true,
      placementRule: "mid_upper",
      maxPerBoard: 5,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 2.8,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "bonus", "unbreakable", "moving", "splitting", "phasing", "linked"],
      color: "#10b981",
      accent: "#a7f3d0"
    },
    moving: {
      id: "moving",
      char: "M",
      unlockLevel: 30,
      endlessWave: 10,
      hp: 1,
      points: 140,
      required: true,
      placementRule: "track_lane",
      maxPerBoard: 4,
      spaceRequirement: { cols: 3, rows: 1 },
      weight: 2.7,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "bonus", "regenerating", "splitting", "phasing", "linked"],
      color: "#ea580c",
      accent: "#fed7aa"
    },
    splitting: {
      id: "splitting",
      char: "S",
      unlockLevel: 40,
      endlessWave: 13,
      hp: 2,
      points: 160,
      required: true,
      placementRule: "any",
      maxPerBoard: 6,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 3.0,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "bonus", "unbreakable", "regenerating", "moving", "phasing", "linked"],
      color: "#7c3aed",
      accent: "#ddd6fe"
    },
    phasing: {
      id: "phasing",
      char: "P",
      unlockLevel: 55,
      endlessWave: 16,
      hp: 1,
      points: 145,
      required: true,
      placementRule: "any",
      maxPerBoard: 6,
      spaceRequirement: { cols: 1, rows: 1 },
      weight: 2.9,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "bonus", "unbreakable", "regenerating", "moving", "splitting", "linked"],
      color: "#06b6d4",
      accent: "#cffafe"
    },
    linked: {
      id: "linked",
      char: "L",
      unlockLevel: 70,
      endlessWave: 20,
      hp: 2,
      points: 175,
      required: true,
      placementRule: "paired",
      maxPerBoard: 6, // 3 pairs max
      spaceRequirement: { cols: 1, rows: 1, paired: true },
      weight: 2.8,
      compatibleWith: ["normal", "reinforced", "armored", "explosive", "bonus", "unbreakable", "regenerating", "moving", "splitting", "phasing"],
      color: "#e11d48",
      accent: "#ffe4e6"
    }
  };

  // Alias for backwards compatibility
  const BLOCK_DEFS = BLOCK_MECHANICS_CONFIG;

  // Central configuration for all 11 power-ups (unlock levels & drop weights)
  const POWERUP_UNLOCK_CONFIG = {
    multiball:     { id: "multiball",     unlockLevel: 1,  endlessWave: 1,  weight: 1.0 },
    wide:          { id: "wide",          unlockLevel: 1,  endlessWave: 1,  weight: 1.0 },
    slow:          { id: "slow",          unlockLevel: 1,  endlessWave: 1,  weight: 1.0 },
    life:          { id: "life",          unlockLevel: 1,  endlessWave: 1,  weight: 0.65 },
    double:        { id: "double",        unlockLevel: 1,  endlessWave: 1,  weight: 0.95 },
    shield:        { id: "shield",        unlockLevel: 5,  endlessWave: 3,  weight: 0.9 },
    fire:          { id: "fire",          unlockLevel: 8,  endlessWave: 4,  weight: 0.9 },
    magnet:        { id: "magnet",        unlockLevel: 12, endlessWave: 6,  weight: 0.9 },
    laser:         { id: "laser",         unlockLevel: 25, endlessWave: 7,  weight: 0.72 },
    explosiveBall: { id: "explosiveBall", unlockLevel: 35, endlessWave: 9,  weight: 0.72 },
    ghostPaddle:   { id: "ghostPaddle",   unlockLevel: 50, endlessWave: 12, weight: 0.72 }
  };

  const ROW_THEMES = [
    { color: "#f472b6", accent: "#fbcfe8" },
    { color: "#818cf8", accent: "#e0e7ff" },
    { color: "#6366f1", accent: "#c7d2fe" },
    { color: "#38bdf8", accent: "#bae6fd" },
    { color: "#2dd4bf", accent: "#99f6e4" },
    { color: "#34d399", accent: "#a7f3d0" }
  ];

  // Mixed campaign handcrafted milestone levels mapped by exact level number
  const HANDCRAFTED_MAP = {
    // Level 1: Normal blocks only
    1: {
      id: 1,
      nameKey: "lvl_1",
      baseSpeed: 460,
      rows: [
        ".........",
        ".NNNNNNN.",
        "NNNNNNNNN",
        "NN.....NN",
        "NNNNNNNNN",
        ".NNNNNNN.",
        "........."
      ]
    },
    // Level 2: Introduces Reinforced blocks (R)
    2: {
      id: 2,
      nameKey: "lvl_2",
      baseSpeed: 470,
      rows: [
        "R.......R",
        "RN.....NR",
        "RNN...NNR",
        "RNNN.NNNR",
        "RNNNNNNNR",
        ".RRRRRRR.",
        "........."
      ]
    },
    // Level 3: Introduces Explosive blocks (E)
    3: {
      id: 3,
      nameKey: "lvl_3",
      baseSpeed: 480,
      rows: [
        "...NNN...",
        "..NNNNN..",
        ".NNENENN.",
        "NNNNENNNN",
        ".NNENENN.",
        "..NNNNN..",
        "...NNN..."
      ]
    },
    // Level 4: Combination of N, R, E
    4: {
      id: 4,
      nameKey: "lvl_4",
      baseSpeed: 488,
      rows: [
        ".NRRRRRN.",
        "RN..E..NR",
        "R.NNNNN.R",
        "RN.NEN.NR",
        "R.NNNNN.R",
        ".NRRRRRN.",
        "........."
      ]
    },
    // Level 5: Consolidation of N, R, E
    5: {
      id: 5,
      nameKey: "lvl_5",
      baseSpeed: 495,
      rows: [
        "RR.NNN.RR",
        "RNNNNNNNR",
        ".RNENENR.",
        "..NNNNN..",
        ".RNENENR.",
        "RNNNNNNNR",
        "........."
      ]
    },
    // Level 6: Introduces Bonus blocks (B) alongside N, R, E
    6: {
      id: 6,
      nameKey: "lvl_6",
      baseSpeed: 500,
      rows: [
        ".NNN.NNN.",
        ".NBN.NBN.",
        ".NNN.NNN.",
        "...NEN...",
        ".RRR.RRR.",
        ".RBR.RBR.",
        ".RRR.RRR."
      ]
    },
    // Level 10: Introduces Armored blocks (A) alongside N, R, E, B
    10: {
      id: 10,
      nameKey: "lvl_10",
      baseSpeed: 510,
      rows: [
        "..NNNNN..",
        ".NRRRRRN.",
        "NRBNNNBRN",
        "NRNENENRN",
        ".AAAAAAA.",
        "..A...A..",
        "........."
      ]
    },
    // Level 15: Introduces Unbreakable obstacles (U) with wide passages
    15: {
      id: 15,
      nameKey: "lvl_15",
      baseSpeed: 520,
      rows: [
        ".NNNNNNN.",
        ".NBNENBN.",
        ".RRRRRRR.",
        ".........",
        "UU..A..UU",
        "UU.NRN.UU",
        "....B...."
      ]
    },
    // Level 20: Introduces Regenerating blocks (G)
    20: {
      id: 20,
      nameKey: "lvl_20",
      baseSpeed: 528,
      rows: [
        "..RRRRR..",
        ".RNNNNNR.",
        "RN.GGG.NR",
        "RN.GBG.NR",
        "RN.GGG.NR",
        ".RNNNNNR.",
        "..RRRRR.."
      ]
    },
    // Level 30: Introduces Moving blocks (M) with clear horizontal patrol tracks
    30: {
      id: 30,
      nameKey: "lvl_30",
      baseSpeed: 536,
      rows: [
        ".NRBGBRN.",
        "..NNNNN..",
        ".M.....M.",
        "...NEN...",
        ".M.....M.",
        "..RRRRR..",
        "........."
      ]
    },
    // Level 40: Introduces Splitting blocks (S)
    40: {
      id: 40,
      nameKey: "lvl_40",
      baseSpeed: 544,
      rows: [
        ".ANNNNNA.",
        ".R.SSS.R.",
        "RNSNBNSNR",
        ".R.SSS.R.",
        "..N.E.N..",
        ".RR...RR.",
        "........."
      ]
    },
    // Level 55: Introduces Phasing blocks (P)
    55: {
      id: 55,
      nameKey: "lvl_55",
      baseSpeed: 552,
      rows: [
        "RNNNNNNNR",
        "R.PP.PP.R",
        "R.PBEBP.R",
        "R.PP.PP.R",
        ".ARRRRRA.",
        "..S...S..",
        "........."
      ]
    },
    // Level 70: Introduces Linked blocks (L) in symmetric energy pairs
    70: {
      id: 70,
      nameKey: "lvl_70",
      baseSpeed: 560,
      rows: [
        "L.NNNNN.L",
        ".R.PBP.R.",
        "L.N.E.N.L",
        ".S.AAA.S.",
        "..M...M..",
        ".RR...RR.",
        "........."
      ]
    }
  };

  const HANDCRAFTED_LEVELS = Object.keys(HANDCRAFTED_MAP)
    .map(Number)
    .sort(function (a, b) { return a - b; })
    .map(function (id) { return HANDCRAFTED_MAP[id]; });

  function getAvailableBlockTypes(mode, stageNum) {
    const isEndless = mode === "endless";
    return Object.keys(BLOCK_MECHANICS_CONFIG).filter(function (key) {
      const cfg = BLOCK_MECHANICS_CONFIG[key];
      const threshold = isEndless ? cfg.endlessWave : cfg.unlockLevel;
      return stageNum >= threshold;
    });
  }

  function getAvailablePowerUps(mode, stageNum) {
    const isEndless = mode === "endless";
    return Object.keys(POWERUP_UNLOCK_CONFIG).filter(function (key) {
      const cfg = POWERUP_UNLOCK_CONFIG[key];
      const threshold = isEndless ? cfg.endlessWave : cfg.unlockLevel;
      return stageNum >= threshold;
    });
  }

  function createBlockFromChar(ch, col, row, uid) {
    const type = CHAR_TO_TYPE[ch];
    if (!type) return null;
    const def = BLOCK_MECHANICS_CONFIG[type];
    const theme = type === "normal" ? ROW_THEMES[row % ROW_THEMES.length] : null;
    const blockId = uid || (row * GRID_COLS + col + 1);

    const blk = {
      id: blockId,
      col: col,
      row: row,
      type: type,
      hp: def.hp,
      maxHp: def.hp,
      points: def.points,
      required: def.required,
      color: theme ? theme.color : def.color,
      accent: theme ? theme.accent : def.accent,
      regenTimer: 0,
      regenDuration: 6.5,
      hitFlash: 0,
      scaleAnim: 0,
      destroyed: false
    };

    if (type === "moving") {
      blk.trackMinCol = col;
      blk.trackMaxCol = col;
      blk.currentX = null; // initialized by Physics on first step/render
      blk.moveDir = (row + col) % 2 === 0 ? 1 : -1;
      blk.moveSpeed = 68;
    } else if (type === "splitting") {
      blk.isSplitChild = false;
      blk.splitSide = 0;
      blk.customX = null;
      blk.customW = null;
      blk.customH = null;
      blk.spawnGrace = 0;
    } else if (type === "phasing") {
      blk.phaseTimer = ((col + row) % 3) * 0.65;
      blk.phaseActive = true;
      blk.phasePendingSolid = false;
    } else if (type === "linked") {
      blk.partnerId = null;
      blk.linkPulse = 0;
    }

    return blk;
  }

  /**
   * Computes horizontal patrol tracks for moving blocks using contiguous
   * empty cells on the same row, and pairs linked blocks 1-to-1.
   */
  function finalizeSpecialBlocks(blocks, rows) {
    const grid = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      grid.push(new Array(GRID_COLS).fill("."));
    }
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.row >= 0 && b.row < GRID_ROWS && b.col >= 0 && b.col < GRID_COLS) {
        grid[b.row][b.col] = CHAR_TO_TYPE[b.type] ? b.type : BLOCK_MECHANICS_CONFIG[b.type].char;
      }
    }

    // Reserve non-overlapping horizontal tracks for moving blocks
    const reserved = [];
    for (let r = 0; r < GRID_ROWS; r++) reserved.push(new Array(GRID_COLS).fill(false));
    for (let i = 0; i < blocks.length; i++) {
      reserved[blocks[i].row][blocks[i].col] = true;
    }

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.type !== "moving") continue;
      let minC = b.col;
      let maxC = b.col;
      while (minC - 1 >= 0 && !reserved[b.row][minC - 1] && b.col - (minC - 1) <= 2) {
        minC--;
        reserved[b.row][minC] = true;
      }
      while (maxC + 1 < GRID_COLS && !reserved[b.row][maxC + 1] && (maxC + 1) - b.col <= 2) {
        maxC++;
        reserved[b.row][maxC] = true;
      }
      b.trackMinCol = minC;
      b.trackMaxCol = maxC;
    }

    // Pair linked blocks 1-to-1 (row-major order)
    const unlinked = blocks.filter(function (b) {
      return b.type === "linked" && !b.partnerId;
    });
    for (let i = 0; i + 1 < unlinked.length; i += 2) {
      const a = unlinked[i];
      const b = unlinked[i + 1];
      a.partnerId = b.id;
      b.partnerId = a.id;
    }
    // If an odd linked block remained unpaired, safely convert it to reinforced
    if (unlinked.length % 2 === 1) {
      const lone = unlinked[unlinked.length - 1];
      const rDef = BLOCK_MECHANICS_CONFIG.reinforced;
      lone.type = "reinforced";
      lone.hp = rDef.hp;
      lone.maxHp = rDef.hp;
      lone.points = rDef.points;
      lone.color = rDef.color;
      lone.accent = rDef.accent;
      delete lone.partnerId;
      delete lone.linkPulse;
    }

    return blocks;
  }

  function parseGridStrings(rows) {
    const blocks = [];
    let nextId = 1;
    for (let r = 0; r < Math.min(rows.length, GRID_ROWS); r++) {
      const line = rows[r];
      for (let c = 0; c < Math.min(line.length, GRID_COLS); c++) {
        const blk = createBlockFromChar(line[c], c, r, nextId++);
        if (blk) blocks.push(blk);
      }
    }
    return finalizeSpecialBlocks(blocks, rows);
  }

  function getHandcraftedLevel(levelNum) {
    const template = HANDCRAFTED_MAP[levelNum];
    if (!template) return null;
    return {
      levelNum: template.id,
      nameKey: template.nameKey,
      isProcedural: false,
      family: "handcrafted",
      baseSpeed: template.baseSpeed,
      blocks: parseGridStrings(template.rows)
    };
  }

  function isHandcraftedLevel(levelNum) {
    return Boolean(HANDCRAFTED_MAP[levelNum]);
  }

  BB.Levels = {
    GRID_COLS,
    GRID_ROWS,
    BLOCK_MECHANICS_CONFIG,
    BLOCK_DEFS,
    POWERUP_UNLOCK_CONFIG,
    CHAR_TO_TYPE,
    HANDCRAFTED_MAP,
    HANDCRAFTED_LEVELS,
    getAvailableBlockTypes,
    getAvailablePowerUps,
    createBlockFromChar,
    finalizeSpecialBlocks,
    parseGridStrings,
    getHandcraftedLevel,
    isHandcraftedLevel
  };
})(window);
