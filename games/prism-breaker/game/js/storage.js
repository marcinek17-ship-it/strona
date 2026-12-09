/* ==========================================================================
   PRISM BREAKER — Safe Persistent Storage & Migration (Prefix: bb_prism_v1_)
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});
  const PREFIX = "bb_prism_v1_";
  const SCHEMA_VERSION = 2;

  const DEFAULT_DATA = {
    schemaVersion: SCHEMA_VERSION,
    unlockedLevel: 1,
    levelScores: {},   // { "1": 1200, ... }
    levelStars: {},    // { "1": 3, ... }
    endlessBest: 0,
    endlessBestWave: 1,
    language: "pl",
    discoveredBlocks: [],
    settings: {
      sound: true,
      shake: true,
      sensitivity: "normal"
    },
    stats: {
      gamesPlayed: 0,
      blocksDestroyed: 0
    }
  };

  let memoryFallback = null;
  let state = null;

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function isStorageAvailable() {
    try {
      const testKey = PREFIX + "__probe__";
      global.localStorage.setItem(testKey, "1");
      global.localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  function sanitizeAndMigrate(raw) {
    const base = cloneDefaults();
    if (!raw || typeof raw !== "object") return base;

    if (typeof raw.unlockedLevel === "number" && raw.unlockedLevel >= 1) {
      base.unlockedLevel = Math.floor(raw.unlockedLevel);
    }
    if (raw.levelScores && typeof raw.levelScores === "object") {
      Object.keys(raw.levelScores).forEach(function (k) {
        const v = Number(raw.levelScores[k]);
        if (Number.isFinite(v) && v >= 0) base.levelScores[k] = Math.floor(v);
      });
    }
    if (raw.levelStars && typeof raw.levelStars === "object") {
      Object.keys(raw.levelStars).forEach(function (k) {
        const v = Number(raw.levelStars[k]);
        if (Number.isFinite(v) && v >= 0 && v <= 3) base.levelStars[k] = Math.floor(v);
      });
    }
    if (typeof raw.endlessBest === "number" && raw.endlessBest >= 0) {
      base.endlessBest = Math.floor(raw.endlessBest);
    }
    if (typeof raw.endlessBestWave === "number" && raw.endlessBestWave >= 1) {
      base.endlessBestWave = Math.floor(raw.endlessBestWave);
    }
    if (raw.language === "pl" || raw.language === "en") {
      base.language = raw.language;
    }
    if (Array.isArray(raw.discoveredBlocks)) {
      const allowed = new Set();
      raw.discoveredBlocks.forEach(function (item) {
        if (typeof item === "string" && item.length <= 24) allowed.add(item);
      });
      base.discoveredBlocks = Array.from(allowed);
    }
    if (raw.settings && typeof raw.settings === "object") {
      if (typeof raw.settings.sound === "boolean") base.settings.sound = raw.settings.sound;
      if (typeof raw.settings.shake === "boolean") base.settings.shake = raw.settings.shake;
      if (["low", "normal", "high"].indexOf(raw.settings.sensitivity) !== -1) {
        base.settings.sensitivity = raw.settings.sensitivity;
      }
    }
    if (raw.stats && typeof raw.stats === "object") {
      if (typeof raw.stats.gamesPlayed === "number" && raw.stats.gamesPlayed >= 0) {
        base.stats.gamesPlayed = Math.floor(raw.stats.gamesPlayed);
      }
      if (typeof raw.stats.blocksDestroyed === "number" && raw.stats.blocksDestroyed >= 0) {
        base.stats.blocksDestroyed = Math.floor(raw.stats.blocksDestroyed);
      }
    }

    base.schemaVersion = SCHEMA_VERSION;
    return base;
  }

  function save(nextState) {
    if (nextState) {
      state = sanitizeAndMigrate(nextState);
    } else if (!state) {
      state = cloneDefaults();
    }

    if (!isStorageAvailable()) {
      memoryFallback = state;
      return false;
    }
    try {
      global.localStorage.setItem(PREFIX + "state", JSON.stringify(state));
      return true;
    } catch (e) {
      memoryFallback = state;
      return false;
    }
  }

  function load() {
    if (!isStorageAvailable()) {
      if (!memoryFallback) memoryFallback = cloneDefaults();
      state = sanitizeAndMigrate(memoryFallback);
      return state;
    }
    try {
      const rawStr = global.localStorage.getItem(PREFIX + "state");
      if (!rawStr) {
        save(cloneDefaults());
        return state;
      }
      const parsed = JSON.parse(rawStr);
      const needsMigration = !parsed || parsed.schemaVersion !== SCHEMA_VERSION;
      state = sanitizeAndMigrate(parsed);
      if (needsMigration) {
        save(state);
      }
      return state;
    } catch (e) {
      save(cloneDefaults());
      return state;
    }
  }

  function get() {
    if (!state) {
      state = load();
    }
    return state;
  }

  function updateSettings(partial) {
    const current = get();
    Object.assign(current.settings, partial);
    save();
  }

  function setLanguage(lang) {
    const current = get();
    current.language = lang;
    save();
  }

  function isBlockDiscovered(blockType) {
    const current = get();
    return current.discoveredBlocks.indexOf(blockType) !== -1;
  }

  function markBlockDiscovered(blockType) {
    const current = get();
    if (current.discoveredBlocks.indexOf(blockType) === -1) {
      current.discoveredBlocks.push(blockType);
      save();
      return true;
    }
    return false;
  }

  function recordLevelWin(levelNum, score, stars) {
    const current = get();
    const key = String(levelNum);
    if (levelNum >= current.unlockedLevel) {
      current.unlockedLevel = levelNum + 1;
    }
    if (!current.levelScores[key] || score > current.levelScores[key]) {
      current.levelScores[key] = score;
    }
    if (!current.levelStars[key] || stars > current.levelStars[key]) {
      current.levelStars[key] = stars;
    }
    save();
  }

  function recordEndless(score, wave) {
    const current = get();
    let isNew = false;
    if (score > current.endlessBest) {
      current.endlessBest = score;
      isNew = true;
    }
    if (wave > current.endlessBestWave) {
      current.endlessBestWave = wave;
    }
    save();
    return isNew;
  }

  function addStats(gamesDelta, blocksDelta) {
    const current = get();
    current.stats.gamesPlayed += gamesDelta || 0;
    current.stats.blocksDestroyed += blocksDelta || 0;
    save();
  }

  function resetAll() {
    const current = get();
    const lang = current.language;
    const settings = Object.assign({}, current.settings);
    const fresh = cloneDefaults();
    fresh.language = lang;
    fresh.settings = settings;
    save(fresh);
    return state;
  }

  state = load();

  BB.Storage = {
    PREFIX,
    SCHEMA_VERSION,
    get,
    save,
    load,
    updateSettings,
    setLanguage,
    isBlockDiscovered,
    markBlockDiscovered,
    recordLevelWin,
    recordEndless,
    addStats,
    resetAll
  };
})(window);
