(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  const DEFAULT_DATA = {
    schemaVersion: 3,
    campaignNext: 1,
    campaignSelected: 1,
    campaignCompleted: 0,
    bestScore: 0,
    highestHole: 1,
    gamesPlayed: 0,
    totalSinks: 0,
    totalBankShots: 0,
    gems: 0,
    unlockedBalls: ['classic'],
    selectedBall: 'classic',
    settings: {
      sound: true,
      aimGuide: true
    },
    language: 'pl',
    languageChosen: false
  };

  let memoryFallback = null;
  let data = cloneDefault();
  let sandboxMode = false;
  const rewardedTokens = new Set();

  function cloneDefault() {
    return {
      schemaVersion: DEFAULT_DATA.schemaVersion,
      campaignNext: 1,
      campaignSelected: 1,
      campaignCompleted: 0,
      bestScore: DEFAULT_DATA.bestScore,
      highestHole: DEFAULT_DATA.highestHole,
      gamesPlayed: DEFAULT_DATA.gamesPlayed,
      totalSinks: DEFAULT_DATA.totalSinks,
      totalBankShots: DEFAULT_DATA.totalBankShots,
      gems: DEFAULT_DATA.gems,
      unlockedBalls: DEFAULT_DATA.unlockedBalls.slice(),
      selectedBall: DEFAULT_DATA.selectedBall,
      settings: {
        sound: DEFAULT_DATA.settings.sound,
        aimGuide: DEFAULT_DATA.settings.aimGuide
      },
      language: DEFAULT_DATA.language,
      languageChosen: DEFAULT_DATA.languageChosen
    };
  }

  function safeInt(val, min, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.floor(n));
  }

  function getValidBallIds() {
    return (NS.CONFIG && NS.CONFIG.BALLS ? NS.CONFIG.BALLS : []).map((b) => b.id);
  }

  function sanitize(raw) {
    const clean = cloneDefault();
    if (!raw || typeof raw !== 'object') return clean;

    clean.campaignCompleted = Math.min(200,safeInt(raw.campaignCompleted,0,0));
    clean.campaignNext = Math.min(200,clean.campaignCompleted+1);
    clean.campaignSelected = Math.min(clean.campaignNext,safeInt(raw.campaignSelected,1,clean.campaignNext));
    clean.bestScore = safeInt(raw.bestScore ?? raw.best, 0, 0);
    clean.highestHole = safeInt(raw.highestHole ?? raw.maxHole, 1, 1);
    clean.gamesPlayed = safeInt(raw.gamesPlayed, 0, 0);
    clean.totalSinks = safeInt(raw.totalSinks, 0, 0);
    clean.totalBankShots = safeInt(raw.totalBankShots, 0, 0);
    clean.gems = safeInt(raw.gems ?? raw.crystals, 0, 0);

    const validIds = getValidBallIds();
    const freeIds = (NS.CONFIG && NS.CONFIG.BALLS ? NS.CONFIG.BALLS : [])
      .filter((b) => b.cost === 0)
      .map((b) => b.id);

    const unlockedSet = new Set(freeIds.length ? freeIds : DEFAULT_DATA.unlockedBalls);
    if (Array.isArray(raw.unlockedBalls)) {
      for (const id of raw.unlockedBalls) {
        if (typeof id === 'string' && (!validIds.length || validIds.includes(id))) {
          unlockedSet.add(id);
        }
      }
    }
    // Removed skin: return its original purchase price once, when an old save is migrated.
    if (Array.isArray(raw.unlockedBalls) && raw.unlockedBalls.includes('rainbow')) clean.gems += 350;
    clean.unlockedBalls = Array.from(unlockedSet);

    const reqSelected = raw.selectedBall ?? raw.ballId ?? 'classic';
    clean.selectedBall = unlockedSet.has(reqSelected) ? reqSelected : 'classic';

    if (raw.settings && typeof raw.settings === 'object') {
      clean.settings.sound = raw.settings.sound !== undefined ? Boolean(raw.settings.sound) : true;
      clean.settings.aimGuide = raw.settings.aimGuide !== undefined ? Boolean(raw.settings.aimGuide) : true;
    } else if (typeof raw.muted === 'boolean') {
      clean.settings.sound = !raw.muted;
    }

    const lang = raw.language ?? raw.lang;
    clean.language = (lang === 'en' || lang === 'pl') ? lang : 'pl';
    clean.languageChosen = raw.languageChosen === true;

    return clean;
  }

  function tryGetLocalStorage() {
    try {
      const ls = global.localStorage;
      if (!ls) return null;
      const testKey = '__osg_ls_test__';
      ls.setItem(testKey, '1');
      ls.removeItem(testKey);
      return ls;
    } catch (e) {
      return null;
    }
  }

  function load() {
    const ls = tryGetLocalStorage();
    const primaryKey = NS.CONFIG.STORAGE_KEY;
    let parsed = null;

    if (ls) {
      try {
        const str = ls.getItem(primaryKey);
        if (str) parsed = JSON.parse(str);
      } catch (e) {
        parsed = null;
      }

      if (!parsed && Array.isArray(NS.CONFIG.LEGACY_STORAGE_KEYS)) {
        for (const oldKey of NS.CONFIG.LEGACY_STORAGE_KEYS) {
          try {
            const oldStr = ls.getItem(oldKey);
            if (oldStr) {
              parsed = JSON.parse(oldStr);
              break;
            }
          } catch (e) {}
        }
      }
    } else if (memoryFallback) {
      try {
        parsed = JSON.parse(memoryFallback);
      } catch (e) {
        parsed = null;
      }
    }

    data = sanitize(parsed);
    if (!sandboxMode) save();
    return getData();
  }

  function save() {
    if (sandboxMode) return false;
    const serialized = JSON.stringify(data);
    memoryFallback = serialized;
    const ls = tryGetLocalStorage();
    if (ls) {
      try {
        ls.setItem(NS.CONFIG.STORAGE_KEY, serialized);
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  function getData() {
    return {
      ...data,
      unlockedBalls: data.unlockedBalls.slice(),
      settings: { ...data.settings }
    };
  }

  /**
   * When sandboxMode is enabled (e.g. DEBUG testing), gameplay never modifies
   * records, highestHole, gamesPlayed, sinks, gems, or unlocks.
   */
  function setSandboxMode(flag) {
    sandboxMode = Boolean(flag);
  }

  function isSandboxMode() {
    return sandboxMode;
  }

  function recordGameStart() {
    if (sandboxMode) return;
    data.gamesPlayed += 1;
    save();
  }

  function recordSink(token, scoreAfter, holeNumber, isBank, gemsEarned) {
    if (sandboxMode) {
      return { applied: false, isNewRecord: false, sandboxBlocked: true };
    }
    if (token && rewardedTokens.has(token)) {
      return { applied: false, isNewRecord: false };
    }
    if (token) rewardedTokens.add(token);

    let isNewRecord = false;
    if (scoreAfter > data.bestScore) {
      data.bestScore = scoreAfter;
      isNewRecord = true;
    }
    if (holeNumber + 1 > data.highestHole) {
      data.highestHole = holeNumber + 1;
    }
    data.totalSinks += 1;
    if (isBank) data.totalBankShots += 1;
    data.gems += Math.max(0, Math.floor(gemsEarned || 0));
    save();
    return { applied: true, isNewRecord };
  }

  // Campaign rewards only on the first clear. Completing an earlier hole never resets progress.
  function recordCampaignSink(holeNumber,isBank,gemsEarned){
    if(sandboxMode)return {applied:false,isNewRecord:false,sandboxBlocked:true};
    const n=Math.floor(Number(holeNumber)||0);
    if(n<1||n>200||n>data.campaignNext)return {applied:false,isNewRecord:false};
    const first=n===data.campaignCompleted+1;
    if(first){
      data.campaignCompleted=n;data.campaignNext=Math.min(200,n+1);
      data.gems+=Math.max(0,Math.floor(gemsEarned||0));
      data.totalSinks++;if(isBank)data.totalBankShots++;
    }
    data.campaignSelected=Math.min(data.campaignNext,n+1);
    save();return {applied:first,isNewRecord:false};
  }
  function selectCampaignHole(n){
    if(sandboxMode)return false;
    data.campaignSelected=Math.min(data.campaignNext,Math.max(1,Math.floor(Number(n)||1)));save();return true;
  }
  function recordHoleReached(holeNumber) {
    if (sandboxMode) return;
    if (holeNumber > data.highestHole) {
      data.highestHole = holeNumber;
      save();
    }
  }

  function selectBall(ballId) {
    if (!data.unlockedBalls.includes(ballId)) return false;
    data.selectedBall = ballId;
    if (!sandboxMode) save();
    return true;
  }

  function unlockBall(ballId) {
    if (sandboxMode) return { ok: false, reason: 'sandbox' };
    const cfg = (NS.CONFIG.BALLS || []).find((b) => b.id === ballId);
    if (!cfg) return { ok: false, reason: 'invalid' };
    if (data.unlockedBalls.includes(ballId)) {
      data.selectedBall = ballId;
      save();
      return { ok: true, alreadyUnlocked: true };
    }
    if (data.gems < cfg.cost) {
      return { ok: false, reason: 'insufficient_gems' };
    }
    data.gems -= cfg.cost;
    data.unlockedBalls.push(ballId);
    data.selectedBall = ballId;
    save();
    return { ok: true, alreadyUnlocked: false };
  }

  function setSetting(key, val) {
    if (key === 'sound' || key === 'aimGuide') {
      data.settings[key] = Boolean(val);
      if (!sandboxMode) save();
    }
  }

  function setLanguage(lang) {
    if (lang === 'pl' || lang === 'en') {
      data.language = lang;
      data.languageChosen = true;
      if (!sandboxMode) save();
    }
  }

  function _clearRewardTokens() {
    rewardedTokens.clear();
  }

  NS.Storage = {
    load,
    save,
    getData,
    sanitize,
    setSandboxMode,
    isSandboxMode,
    recordGameStart,
    recordSink,
    recordHoleReached,
    recordCampaignSink,
    selectCampaignHole,
    selectBall,
    unlockBall,
    setSetting,
    setLanguage,
    _clearRewardTokens
  };
})(window);
