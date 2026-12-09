/* ==========================================================================
   PRISM BREAKER — Main Game Controller, Auto-Aimer, Power-Ups & QuickTest
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  const CAPS = {
    maxBalls: 6,
    maxLives: 5,
    wideTier1Mult: 1.38,
    wideTier2Mult: 1.65,
    maxParticles: 180
  };

  // Central configuration for timed power-ups and special active effects
  const POWERUP_CONFIG = {
    wide:          { duration: 16.0 },
    slow:          { duration: 14.0 },
    fire:          { duration: 12.0 },
    magnet:        { duration: 18.0 },
    double:        { duration: 15.0 },
    laser:         { duration: 10.0, fireInterval: 0.7, boltSpeed: 740 },
    explosiveBall: { duration: 10.0, blastRadius: 72 },
    ghostPaddle:   { duration: 8.0, widthRatio: 0.75, offsetY: 54, height: 12 }
  };

  let canvas = null;
  let ctx = null;

  // Single-loop guard token to prevent duplicate rAF loops on restart
  let loopToken = 0;
  let lastFrameTime = 0;
  let elapsedClock = 0;
  let nextDynamicBlockId = 10000;

  // Session-only test unlock toggle (never overwrites localStorage progress)
  let testUnlockAllSession = false;

  const keys = { left: false, right: false };
  let touchPointerId = null;
  let touchStartLogicalX = null;
  let lastPointerLogicalX = null;
  let touchMoved = false;

  const worldDefaults = (BB.Physics && BB.Physics.WORLD) || {
    width: 540,
    height: 960,
    paddleY: 856,
    paddleH: 16,
    basePaddleW: 104,
    ballRadius: 9,
    maxSpeed: 780,
    shieldY: 916
  };

  const aimDefaults = (BB.Physics && BB.Physics.AIM_CONFIG) || {
    sweepFrequency: 1.65,
    minAngleRad: 0.245,
    maxAngleRad: (56 * Math.PI) / 180,
    centerGlideMult: 1.55,
    startPhase: -0.45
  };

  const state = {
    status: "menu", // menu | playing | paused | win | gameover
    mode: "campaign", // campaign | endless
    levelNum: 1,
    wave: 1,
    levelName: "",
    score: 0,
    bestScore: 0,
    lives: 3,
    combo: 0,
    blocksDestroyedInRun: 0,
    rewardedUsedThisRun: false,

    // Smooth harmonic pendulum aimer state
    aimPhase: aimDefaults.startPhase,
    aimAngle: Math.sin(aimDefaults.startPhase) * aimDefaults.maxAngleRad,
    launchCooldown: 0,

    paddle: {
      x: worldDefaults.width * 0.5,
      y: worldDefaults.paddleY,
      w: worldDefaults.basePaddleW,
      targetW: worldDefaults.basePaddleW,
      h: worldDefaults.paddleH
    },

    ghostPaddle: {
      active: false,
      x: worldDefaults.width * 0.5,
      y: worldDefaults.paddleY - POWERUP_CONFIG.ghostPaddle.offsetY,
      w: Math.round(worldDefaults.basePaddleW * POWERUP_CONFIG.ghostPaddle.widthRatio),
      h: POWERUP_CONFIG.ghostPaddle.height,
      alpha: 0
    },

    balls: [],
    blocks: [],
    drops: [],
    laserBolts: [],
    particles: [],
    popups: [],

    // Timed & charge power-up states
    wideTimer: 0,
    wideTier: 0,
    slowTimer: 0,
    fireTimer: 0,
    magnetTimer: 0,
    doubleTimer: 0,
    laserTimer: 0,
    laserCooldown: 0,
    explosiveBallTimer: 0,
    ghostPaddleTimer: 0,
    shieldActive: false,

    discoveryTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0
  };

  function getSavedState() {
    if (BB.Storage && typeof BB.Storage.get === "function") {
      return BB.Storage.get();
    }
    return {
      unlockedLevel: 1,
      levelScores: {},
      levelStars: {},
      endlessBest: 0,
      language: "pl",
      discoveredBlocks: [],
      settings: { sound: true, shake: true, sensitivity: "normal" }
    };
  }

  function isTestUnlockAll() {
    return testUnlockAllSession;
  }

  function setTestUnlockAll(flag) {
    testUnlockAllSession = Boolean(flag);
    if (BB.UI.getActiveScreen() === "levels") BB.UI.renderLevelsGrid();
    if (BB.UI.getActiveScreen() === "help") BB.UI.renderLegend();
  }

  function getSensitivityMult() {
    const sens = getSavedState().settings.sensitivity;
    if (sens === "low") return 0.78;
    if (sens === "high") return 1.32;
    return 1.0;
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const W = BB.Physics.WORLD.width;
    const H = BB.Physics.WORLD.height;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const W = BB.Physics.WORLD.width;
    const H = BB.Physics.WORLD.height;
    if (!rect.width || !rect.height) {
      return { x: W * 0.5, y: H * 0.5 };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  function clampPaddle() {
    const hw = state.paddle.w * 0.5;
    state.paddle.x = BB.Physics.clamp(state.paddle.x, hw + 6, BB.Physics.WORLD.width - hw - 6);
    state.balls.forEach(function (ball) {
      if (ball.latched) BB.Physics.syncLatchedBall(ball, state.paddle);
    });
    if (state.ghostPaddle.active) {
      state.ghostPaddle.x = state.paddle.x;
    }
  }

  function getLatchedBall() {
    for (let i = 0; i < state.balls.length; i++) {
      if (state.balls[i].latched) return state.balls[i];
    }
    return null;
  }

  function syncAimAngleFromPhase() {
    const cfg = BB.Physics.AIM_CONFIG;
    state.aimAngle = Math.sin(state.aimPhase) * cfg.maxAngleRad;
  }

  /**
   * Initializes/resets the smooth harmonic pendulum aimer consistently for:
   * 1. New game start
   * 2. Next level start
   * 3. Respawn after life lost
   * 4. Magnet catch
   */
  function resetAimSweeper(cooldownSec) {
    const cfg = BB.Physics.AIM_CONFIG;
    state.aimPhase = cfg.startPhase;
    syncAimAngleFromPhase();
    state.launchCooldown = typeof cooldownSec === "number" ? cooldownSec : 0.1;
  }

  function updateAimSweeper(dt) {
    if (!getLatchedBall()) return;
    const cfg = BB.Physics.AIM_CONFIG;
    state.aimPhase += cfg.sweepFrequency * dt;
    if (state.aimPhase > Math.PI * 2) {
      state.aimPhase -= Math.PI * 2;
    }
    syncAimAngleFromPhase();
  }

  function getCurrentLaunchVelocity(ball) {
    const refBall = ball || getLatchedBall() || state.balls[0];
    const spd = refBall ? refBall.baseSpeed : BB.Physics.WORLD.minSpeed;
    return BB.Physics.computeLaunchVelocity(state.aimAngle, spd);
  }

  function resetAllEffects() {
    state.wideTimer = 0;
    state.wideTier = 0;
    state.slowTimer = 0;
    state.fireTimer = 0;
    state.magnetTimer = 0;
    state.doubleTimer = 0;
    state.laserTimer = 0;
    state.laserCooldown = 0;
    state.explosiveBallTimer = 0;
    state.ghostPaddleTimer = 0;
    state.shieldActive = false;

    state.paddle.targetW = BB.Physics.WORLD.basePaddleW;
    state.paddle.w = BB.Physics.WORLD.basePaddleW;

    state.ghostPaddle.active = false;
    state.ghostPaddle.alpha = 0;
    state.laserBolts = [];
  }

  function spawnInitialBall(baseSpeed) {
    resetAimSweeper(0.1);
    const initVel = BB.Physics.computeLaunchVelocity(state.aimAngle, baseSpeed);
    state.balls = [
      {
        x: state.paddle.x,
        y: state.paddle.y - state.paddle.h * 0.5 - BB.Physics.WORLD.ballRadius - 0.5,
        vx: initVel.vx,
        vy: initVel.vy,
        r: BB.Physics.WORLD.ballRadius,
        baseSpeed: baseSpeed,
        latched: true,
        caughtByMagnet: false,
        latchOffset: 0,
        latchTimer: 0,
        trail: [],
        piercedIds: new Set()
      }
    ];
  }

  function launchLatchedBalls(ignoreCooldown) {
    if (!ignoreCooldown && state.launchCooldown > 0) return false;
    let launchedAny = false;
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      if (b.latched) {
        BB.Physics.releaseLatchedBall(b, state.paddle, state.aimAngle);
        launchedAny = true;
      }
    }
    if (launchedAny) {
      BB.Audio.play("paddle");
      BB.UI.updateHUD(state);
    }
    return launchedAny;
  }

  function checkNewBlockDiscovery(blocks) {
    for (let i = 0; i < blocks.length; i++) {
      const t = blocks[i].type;
      if (t === "normal") continue;
      if (!BB.Storage.isBlockDiscovered(t)) {
        BB.Storage.markBlockDiscovered(t);
        state.discoveryTimer = 4.4;
        BB.UI.showDiscoveryToast(t);
        BB.Audio.play("discover");
        break;
      }
    }
  }

  function loadStageData(mode, levelNum) {
    const levelData =
      mode === "campaign" && BB.Levels.isHandcraftedLevel(levelNum)
        ? BB.Levels.getHandcraftedLevel(levelNum)
        : BB.Generator.generateLevel(levelNum, {
            mode: mode,
            seed: 202612
          });

    state.levelName =
      levelData.nameKey === "lvl_proc"
        ? BB.I18n.t("lvl_proc", { n: levelNum })
        : BB.I18n.t(levelData.nameKey);

    state.blocks = levelData.blocks.map(function (b, idx) {
      return Object.assign({}, b, {
        destroyed: false,
        scaleAnim: 0.15 + (idx % 6) * 0.05
      });
    });

    state.drops = [];
    state.laserBolts = [];
    state.paddle.x = BB.Physics.WORLD.width * 0.5;
    state.ghostPaddle.x = state.paddle.x;
    spawnInitialBall(levelData.baseSpeed);

    if (state.status === "playing") {
      checkNewBlockDiscovery(state.blocks);
    }
  }

  function startCampaignLevel(levelNum) {
    BB.Audio.unlock();
    const saved = getSavedState();

    state.mode = "campaign";
    state.levelNum = levelNum;
    state.wave = levelNum;
    state.score = 0;
    state.bestScore = saved.levelScores[String(levelNum)] || 0;
    state.lives = 3;
    state.combo = 0;
    state.blocksDestroyedInRun = 0;
    state.rewardedUsedThisRun = false;
    state.particles = [];
    state.popups = [];
    state.discoveryTimer = 0;
    BB.UI.hideDiscoveryToast();

    resetAllEffects();
    state.status = "playing";
    loadStageData("campaign", levelNum);
    BB.Storage.addStats(1, 0);

    BB.UI.showScreen("game");
    BB.UI.updateHUD(state);
    startLoop();
  }

  function startEndlessMode() {
    BB.Audio.unlock();
    const saved = getSavedState();

    state.mode = "endless";
    state.levelNum = 1;
    state.wave = 1;
    state.score = 0;
    state.bestScore = saved.endlessBest || 0;
    state.lives = 3;
    state.combo = 0;
    state.blocksDestroyedInRun = 0;
    state.rewardedUsedThisRun = false;
    state.particles = [];
    state.popups = [];
    state.discoveryTimer = 0;
    BB.UI.hideDiscoveryToast();

    resetAllEffects();
    state.status = "playing";
    loadStageData("endless", 1);
    BB.Storage.addStats(1, 0);

    BB.UI.showScreen("game");
    BB.UI.updateHUD(state);
    startLoop();
  }

  function startEndlessWave(waveNum) {
    startEndlessMode();
    const target = Math.max(1, Math.floor(waveNum || 1));
    if (target > 1) {
      state.wave = target;
      state.levelNum = target;
      loadStageData("endless", target);
      BB.UI.updateHUD(state);
    }
  }

  function spawnParticles(x, y, color, count, ring) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length >= CAPS.maxParticles) {
        state.particles.shift();
      }
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: ring ? 26 : 3 + Math.random() * 3.5,
        color: color,
        life: ring ? 0.32 : 0.35 + Math.random() * 0.25,
        maxLife: ring ? 0.32 : 0.55,
        ring: Boolean(ring)
      });
    }
  }

  function addPopup(x, y, text, color) {
    state.popups.push({
      x: x,
      y: y,
      vy: -42,
      text: text,
      color: color || "#fef08a",
      life: 0.85,
      maxLife: 0.85
    });
  }

  function triggerShake(intensity, duration) {
    if (!getSavedState().settings.shake) return;
    state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
    state.shakeTimer = Math.max(state.shakeTimer, duration);
  }

  function pickUnlockedPowerUpType() {
    const stageNum = state.mode === "endless" ? state.wave : state.levelNum;
    const unlocked = testUnlockAllSession
      ? Object.keys(BB.Levels.POWERUP_UNLOCK_CONFIG)
      : BB.Levels.getAvailablePowerUps(state.mode, stageNum);
    if (!unlocked || unlocked.length === 0) return "multiball";

    let totalWeight = 0;
    for (let i = 0; i < unlocked.length; i++) {
      const cfg = BB.Levels.POWERUP_UNLOCK_CONFIG[unlocked[i]];
      totalWeight += cfg ? cfg.weight : 1;
    }

    let roll = Math.random() * totalWeight;
    for (let i = 0; i < unlocked.length; i++) {
      const key = unlocked[i];
      const cfg = BB.Levels.POWERUP_UNLOCK_CONFIG[key];
      roll -= cfg ? cfg.weight : 1;
      if (roll <= 0) return key;
    }
    return unlocked[unlocked.length - 1];
  }

  function maybeSpawnPowerUp(rect, guaranteed) {
    if (!guaranteed && Math.random() > 0.14) return;
    const type = pickUnlockedPowerUpType();
    state.drops.push({
      x: rect.x + rect.w * 0.5,
      y: rect.y + rect.h * 0.5,
      vy: 168,
      type: type
    });
  }

  function applyPowerUp(type) {
    BB.Audio.play("powerup");
    const px = state.paddle.x;
    const py = state.paddle.y - 24;

    switch (type) {
      case "multiball": {
        if (state.balls.length >= CAPS.maxBalls) {
          addScore(250, px, py);
          break;
        }
        const sources = state.balls.slice(0, 2);
        sources.forEach(function (src) {
          const offsets = [-0.38, 0.38];
          offsets.forEach(function (angDelta) {
            if (state.balls.length >= CAPS.maxBalls) return;
            const baseAng = src.latched ? state.aimAngle : Math.atan2(src.vx, -src.vy);
            const curAngle = baseAng + angDelta;
            const spd = src.baseSpeed;
            const nb = {
              x: src.x,
              y: src.y - (src.latched ? 8 : 0),
              vx: spd * Math.sin(curAngle),
              vy: -spd * Math.cos(curAngle),
              r: src.r,
              baseSpeed: spd,
              latched: false,
              caughtByMagnet: false,
              latchOffset: 0,
              latchTimer: 0,
              trail: [],
              piercedIds: new Set()
            };
            BB.Physics.enforceAngleBounds(nb, spd);
            state.balls.push(nb);
          });
        });
        addPopup(px, py, "MULTIBALL!", "#38bdf8");
        break;
      }
      case "wide": {
        state.wideTimer = POWERUP_CONFIG.wide.duration;
        state.wideTier = Math.min(2, state.wideTier + 1);
        const mult = state.wideTier === 2 ? CAPS.wideTier2Mult : CAPS.wideTier1Mult;
        state.paddle.targetW = Math.round(BB.Physics.WORLD.basePaddleW * mult);
        addPopup(px, py, "WIDE PADDLE", "#818cf8");
        break;
      }
      case "slow": {
        state.slowTimer = POWERUP_CONFIG.slow.duration;
        addPopup(px, py, "SLOW BALL", "#2dd4bf");
        break;
      }
      case "fire": {
        state.fireTimer = POWERUP_CONFIG.fire.duration;
        addPopup(px, py, "FIRE BALL!", "#f97316");
        break;
      }
      case "life": {
        if (state.lives < CAPS.maxLives) {
          state.lives += 1;
          addPopup(px, py, "+1 LIFE", "#fb7185");
        } else {
          addScore(500, px, py);
        }
        break;
      }
      case "shield": {
        if (!state.shieldActive) {
          state.shieldActive = true;
          addPopup(px, py, "SHIELD ON", "#22d3ee");
        } else {
          addScore(300, px, py);
        }
        break;
      }
      case "magnet": {
        state.magnetTimer = POWERUP_CONFIG.magnet.duration;
        addPopup(px, py, "MAGNET", "#c084fc");
        break;
      }
      case "double": {
        state.doubleTimer = POWERUP_CONFIG.double.duration;
        addPopup(px, py, "2X POINTS!", "#fbbf24");
        break;
      }
      case "laser": {
        const wasInactive = state.laserTimer <= 0;
        state.laserTimer = POWERUP_CONFIG.laser.duration;
        if (wasInactive) {
          state.laserCooldown = 0.15;
        }
        addPopup(px, py, "LASER!", "#f43f5e");
        break;
      }
      case "explosiveBall": {
        state.explosiveBallTimer = POWERUP_CONFIG.explosiveBall.duration;
        addPopup(px, py, "EXPLOSIVE BALL!", "#fb923c");
        break;
      }
      case "ghostPaddle": {
        state.ghostPaddleTimer = POWERUP_CONFIG.ghostPaddle.duration;
        state.ghostPaddle.active = true;
        state.ghostPaddle.x = state.paddle.x;
        state.ghostPaddle.y = state.paddle.y - POWERUP_CONFIG.ghostPaddle.offsetY;
        state.ghostPaddle.w = Math.round(BB.Physics.WORLD.basePaddleW * POWERUP_CONFIG.ghostPaddle.widthRatio);
        state.ghostPaddle.h = POWERUP_CONFIG.ghostPaddle.height;
        BB.Audio.play("ghost");
        addPopup(px, py, "GHOST PADDLE", "#a78bfa");
        break;
      }
      default:
        break;
    }

    BB.UI.updateHUD(state);
  }

  function addScore(basePoints, x, y) {
    const comboMult = Math.min(5, 1 + Math.max(0, state.combo - 1) * 0.5);
    const doubleMult = state.doubleTimer > 0 ? 2 : 1;
    const gained = Math.round(basePoints * comboMult * doubleMult);
    state.score += gained;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
    }
    if (x !== undefined && y !== undefined) {
      addPopup(x, y, "+" + gained, doubleMult > 1 ? "#fbbf24" : "#e0f2fe");
    }
  }

  function splitBlock(blk, rect) {
    blk.destroyed = true;
    BB.Audio.play("split");
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;
    spawnParticles(cx, cy, "#a78bfa", 9, false);

    const fragW = 24;
    const fragH = 22;
    const leftFrag = {
      id: nextDynamicBlockId++,
      col: blk.col,
      row: blk.row,
      type: "splitting",
      hp: 1,
      maxHp: 1,
      points: 80,
      required: true,
      color: "#8b5cf6",
      accent: "#ede9fe",
      isSplitChild: true,
      splitSide: -1,
      customX: rect.x,
      customW: fragW,
      customH: fragH,
      spawnGrace: 0.06,
      hitFlash: 0.7,
      scaleAnim: 0.75,
      destroyed: false
    };
    const rightFrag = {
      id: nextDynamicBlockId++,
      col: blk.col,
      row: blk.row,
      type: "splitting",
      hp: 1,
      maxHp: 1,
      points: 80,
      required: true,
      color: "#8b5cf6",
      accent: "#ede9fe",
      isSplitChild: true,
      splitSide: 1,
      customX: rect.x + rect.w - fragW,
      customW: fragW,
      customH: fragH,
      spawnGrace: 0.06,
      hitFlash: 0.7,
      scaleAnim: 0.75,
      destroyed: false
    };
    state.blocks.push(leftFrag, rightFrag);
  }

  function detonateExplosive(originRect, visitedIds) {
    const cx = originRect.x + originRect.w * 0.5;
    const cy = originRect.y + originRect.h * 0.5;
    const blastRadius = 92;

    BB.Audio.play("explosion");
    triggerShake(9, 0.24);
    spawnParticles(cx, cy, "#fb7185", 18, false);
    spawnParticles(cx, cy, "#fef08a", 1, true);

    for (let i = 0; i < state.blocks.length; i++) {
      const other = state.blocks[i];
      if (other.destroyed || other.type === "unbreakable") continue;
      if (visitedIds && visitedIds.has(other.id)) continue;
      const r = BB.Physics.getBlockRect(other);
      const ox = r.x + r.w * 0.5;
      const oy = r.y + r.h * 0.5;
      if (Math.hypot(ox - cx, oy - cy) <= blastRadius) {
        if (visitedIds) visitedIds.add(other.id);
        damageBlock(other, r, 2, true, false, visitedIds);
      }
    }
  }

  function triggerExplosiveBallShockwave(originRect, originBlockId) {
    const cx = originRect.x + originRect.w * 0.5;
    const cy = originRect.y + originRect.h * 0.5;
    const blastRadius = POWERUP_CONFIG.explosiveBall.blastRadius;
    const visited = new Set([originBlockId]);

    BB.Audio.play("explosion");
    triggerShake(5, 0.14);
    spawnParticles(cx, cy, "#fb923c", 10, false);
    spawnParticles(cx, cy, "#fef08a", 1, true);

    for (let i = 0; i < state.blocks.length; i++) {
      const other = state.blocks[i];
      if (other.destroyed || other.type === "unbreakable") continue;
      if (other.type === "phasing" && !other.phaseActive) continue;
      if (visited.has(other.id)) continue;

      const r = BB.Physics.getBlockRect(other);
      const ox = r.x + r.w * 0.5;
      const oy = r.y + r.h * 0.5;
      if (Math.hypot(ox - cx, oy - cy) <= blastRadius) {
        visited.add(other.id);
        damageBlock(other, r, 1, true, false, visited);
      }
    }
  }

  function damageBlock(blk, rect, amount, fromExplosion, fromLinkTransfer, visitedIds) {
    if (blk.destroyed) return;
    if (blk.type === "unbreakable") {
      blk.hitFlash = 0.6;
      BB.Audio.play("unbreakable");
      spawnParticles(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, "#cbd5e1", 4, false);
      return;
    }

    if (blk.type === "splitting" && !blk.isSplitChild && amount < 50) {
      splitBlock(blk, rect);
      return;
    }

    blk.hp -= amount;
    blk.hitFlash = 1.0;

    if (blk.type === "regenerating" && blk.hp > 0) {
      blk.regenTimer = 0;
    }

    if (blk.type === "linked" && blk.partnerId && !fromLinkTransfer) {
      const partnerId = blk.partnerId;
      for (let i = 0; i < state.blocks.length; i++) {
        const partner = state.blocks[i];
        if (!partner.destroyed && partner.id === partnerId) {
          blk.linkPulse = 1.0;
          partner.linkPulse = 1.0;
          BB.Audio.play("link");
          const pRect = BB.Physics.getBlockRect(partner);
          damageBlock(partner, pRect, 1, fromExplosion, true, visitedIds);
          break;
        }
      }
    }

    if (blk.hp <= 0) {
      blk.destroyed = true;
      state.combo += 1;
      state.blocksDestroyedInRun += 1;
      BB.Storage.addStats(0, 1);

      if (blk.type === "linked" && blk.partnerId) {
        for (let i = 0; i < state.blocks.length; i++) {
          if (state.blocks[i].id === blk.partnerId) {
            state.blocks[i].partnerId = null;
            break;
          }
        }
        blk.partnerId = null;
      }

      const cx = rect.x + rect.w * 0.5;
      const cy = rect.y + rect.h * 0.5;

      addScore(blk.points, cx, cy);
      spawnParticles(cx, cy, blk.color, 10, false);
      BB.Audio.play("destroy", state.combo);

      for (let i = 0; i < state.balls.length; i++) {
        state.balls[i].baseSpeed = Math.min(
          BB.Physics.WORLD.maxSpeed,
          state.balls[i].baseSpeed + 2.0
        );
      }

      if (blk.type === "explosive") {
        const seen = visitedIds || new Set([blk.id]);
        seen.add(blk.id);
        detonateExplosive(rect, seen);
      }

      maybeSpawnPowerUp(rect, blk.type === "bonus");
    } else {
      BB.Audio.play("hit", state.combo);
      spawnParticles(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, blk.accent, 5, false);
    }
  }

  function fireLaserPair() {
    const offset = state.paddle.w * 0.36;
    const muzzleY = state.paddle.y - state.paddle.h * 0.5 - 8;
    state.laserBolts.push(
      { x: state.paddle.x - offset, y: muzzleY, vy: -POWERUP_CONFIG.laser.boltSpeed },
      { x: state.paddle.x + offset, y: muzzleY, vy: -POWERUP_CONFIG.laser.boltSpeed }
    );
    BB.Audio.play("laser");
  }

  function updateLasers(dt) {
    if (state.laserTimer > 0) {
      state.laserCooldown -= dt;
      if (state.laserCooldown <= 0) {
        state.laserCooldown = POWERUP_CONFIG.laser.fireInterval;
        fireLaserPair();
      }
    }

    for (let i = state.laserBolts.length - 1; i >= 0; i--) {
      const bolt = state.laserBolts[i];
      bolt.y += bolt.vy * dt;

      if (bolt.y < 68) {
        state.laserBolts[i] = state.laserBolts[state.laserBolts.length - 1];
        state.laserBolts.pop();
        continue;
      }

      let hit = false;
      for (let b = 0; b < state.blocks.length; b++) {
        const blk = state.blocks[b];
        if (blk.destroyed) continue;
        if (blk.type === "phasing" && !blk.phaseActive) continue;

        const rect = BB.Physics.getBlockRect(blk);
        if (
          bolt.x >= rect.x - 2 &&
          bolt.x <= rect.x + rect.w + 2 &&
          bolt.y - 8 <= rect.y + rect.h &&
          bolt.y + 8 >= rect.y
        ) {
          hit = true;
          spawnParticles(bolt.x, rect.y + rect.h, "#fda4af", 4, false);
          damageBlock(blk, rect, 1, false, false);
          break;
        }
      }

      if (hit) {
        state.laserBolts[i] = state.laserBolts[state.laserBolts.length - 1];
        state.laserBolts.pop();
      }
    }
  }

  function checkStageCleared() {
    for (let i = 0; i < state.blocks.length; i++) {
      const b = state.blocks[i];
      if (!b.destroyed && b.required) return false;
    }
    return true;
  }

  function handleStageClear() {
    BB.UI.hideDiscoveryToast();
    if (state.mode === "endless") {
      BB.Audio.play("win");
      BB.Storage.recordEndless(state.score, state.wave);
      addPopup(
        BB.Physics.WORLD.width * 0.5,
        BB.Physics.WORLD.height * 0.45,
        BB.I18n.t("wave_cleared", { n: state.wave }),
        "#34d399"
      );
      state.wave += 1;
      state.levelNum = state.wave;
      loadStageData("endless", state.wave);
      BB.UI.updateHUD(state);
      return;
    }

    state.status = "win";
    BB.Audio.play("win");
    const stars = state.lives >= 3 ? 3 : state.lives === 2 ? 2 : 1;
    BB.Storage.recordLevelWin(state.levelNum, state.score, stars);
    const best = getSavedState().levelScores[String(state.levelNum)] || state.score;
    BB.UI.showWinModal(state.levelNum, state.levelName, state.score, best, stars);
  }

  function handleBallLost() {
    if (state.balls.length > 0) {
      return;
    }

    state.combo = 0;
    state.lives -= 1;
    BB.Audio.play("lifeLost");
    triggerShake(8, 0.22);
    BB.UI.updateHUD(state);

    if (state.lives > 0) {
      const resumeSpeed = Math.min(615, 465 + Math.min(state.levelNum, 50) * 2.5);
      spawnInitialBall(resumeSpeed);
      BB.UI.updateHUD(state);
    } else {
      BB.UI.hideDiscoveryToast();
      state.status = "gameover";
      BB.Audio.play("gameover");
      let isNewRecord = false;
      if (state.mode === "endless") {
        isNewRecord = BB.Storage.recordEndless(state.score, state.wave);
      }
      BB.UI.showGameOverModal(
        state.score,
        state.bestScore,
        isNewRecord,
        !state.rewardedUsedThisRun
      );
    }
  }

  function update(dt) {
    elapsedClock += dt;

    if (state.status !== "playing") {
      return;
    }

    if (state.launchCooldown > 0) {
      state.launchCooldown = Math.max(0, state.launchCooldown - dt);
    }

    if (state.discoveryTimer > 0) {
      state.discoveryTimer = Math.max(0, state.discoveryTimer - dt);
      if (state.discoveryTimer === 0) {
        BB.UI.hideDiscoveryToast();
      }
    }

    // Smooth harmonic pendulum aimer sweep whenever a ball is attached to the paddle
    updateAimSweeper(dt);

    // Keyboard paddle movement
    const sens = getSensitivityMult();
    const keySpeed = 540 * sens;
    if (keys.left && !keys.right) {
      state.paddle.x -= keySpeed * dt;
      clampPaddle();
    } else if (keys.right && !keys.left) {
      state.paddle.x += keySpeed * dt;
      clampPaddle();
    }

    // Smooth paddle width animation
    if (Math.abs(state.paddle.w - state.paddle.targetW) > 0.5) {
      state.paddle.w += (state.paddle.targetW - state.paddle.w) * Math.min(1, dt * 10);
      clampPaddle();
    } else {
      state.paddle.w = state.paddle.targetW;
    }

    // Update all independent power-up timers
    if (state.wideTimer > 0) {
      state.wideTimer = Math.max(0, state.wideTimer - dt);
      if (state.wideTimer === 0) {
        state.wideTier = 0;
        state.paddle.targetW = BB.Physics.WORLD.basePaddleW;
      }
    }
    if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
    if (state.fireTimer > 0) state.fireTimer = Math.max(0, state.fireTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.doubleTimer > 0) state.doubleTimer = Math.max(0, state.doubleTimer - dt);
    if (state.laserTimer > 0) state.laserTimer = Math.max(0, state.laserTimer - dt);
    if (state.explosiveBallTimer > 0) {
      state.explosiveBallTimer = Math.max(0, state.explosiveBallTimer - dt);
    }

    if (state.ghostPaddleTimer > 0) {
      state.ghostPaddleTimer = Math.max(0, state.ghostPaddleTimer - dt);
      state.ghostPaddle.active = true;
      state.ghostPaddle.x = state.paddle.x;
      state.ghostPaddle.y = state.paddle.y - POWERUP_CONFIG.ghostPaddle.offsetY;
      const fadeIn = Math.min(1, (POWERUP_CONFIG.ghostPaddle.duration - state.ghostPaddleTimer) * 4);
      const fadeOut = Math.min(1, state.ghostPaddleTimer / 1.2);
      state.ghostPaddle.alpha = Math.min(fadeIn, fadeOut);
      if (state.ghostPaddleTimer === 0) {
        state.ghostPaddle.active = false;
        state.ghostPaddle.alpha = 0;
      }
    } else if (state.ghostPaddle.active) {
      state.ghostPaddle.active = false;
      state.ghostPaddle.alpha = 0;
    }

    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);

    // Step physics
    BB.Physics.step(state, dt, {
      onWall: function () {
        BB.Audio.play("wall");
      },
      onPaddle: function (ball, caughtByMagnet) {
        state.combo = 0;
        if (caughtByMagnet && !state.balls.some(function (other) { return other !== ball && other.latched; })) {
          resetAimSweeper(0.05);
        }
        BB.Audio.play("paddle");
      },
      onGhostPaddle: function () {
        BB.Audio.play("paddle");
      },
      onBlockHit: function (blk, rect, ball, isFire) {
        const hitId = blk.id;
        const wasDestructible = blk.type !== "unbreakable";
        damageBlock(blk, rect, isFire ? 99 : 1, false, false);
        if (wasDestructible && state.explosiveBallTimer > 0) {
          triggerExplosiveBallShockwave(rect, hitId);
        }
      },
      onBlockRegen: function (blk, rect) {
        BB.Audio.play("regen");
        spawnParticles(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, "#34d399", 7, false);
      },
      onBlockPhase: function () {
        BB.Audio.play("phase");
      },
      onShieldSave: function (ball) {
        BB.Audio.play("powerup");
        spawnParticles(ball.x, BB.Physics.WORLD.shieldY, "#22d3ee", 14, false);
        addPopup(ball.x, BB.Physics.WORLD.shieldY - 18, BB.I18n.t("shield_saved"), "#22d3ee");
      },
      onBallLost: function () {
        handleBallLost();
      }
    });

    updateLasers(dt);

    for (let i = state.drops.length - 1; i >= 0; i--) {
      const drop = state.drops[i];
      drop.y += drop.vy * dt;

      const hw = state.paddle.w * 0.5 + 16;
      const hh = state.paddle.h * 0.5 + 12;
      if (
        Math.abs(drop.x - state.paddle.x) <= hw &&
        Math.abs(drop.y - state.paddle.y) <= hh
      ) {
        const collectedType = drop.type;
        state.drops[i] = state.drops[state.drops.length - 1];
        state.drops.pop();
        applyPowerUp(collectedType);
        continue;
      }

      if (drop.y > BB.Physics.WORLD.height + 24) {
        state.drops[i] = state.drops[state.drops.length - 1];
        state.drops.pop();
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 180 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles[i] = state.particles[state.particles.length - 1];
        state.particles.pop();
      }
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) {
        state.popups[i] = state.popups[state.popups.length - 1];
        state.popups.pop();
      }
    }

    if (state.status === "playing" && checkStageCleared()) {
      handleStageClear();
    }

    BB.UI.updateHUD(state);
  }

  function startLoop() {
    loopToken += 1;
    const myToken = loopToken;
    lastFrameTime = performance.now();

    function frame(now) {
      if (myToken !== loopToken) return;
      const rawDt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      update(dt);
      BB.Renderer.render(ctx, state, elapsedClock, dt);

      global.requestAnimationFrame(frame);
    }

    global.requestAnimationFrame(frame);
  }

  function pauseGame() {
    if (state.status !== "playing") return;
    touchPointerId = null;
    keys.left = keys.right = false;
    state.status = "paused";
    document.getElementById("pause-subtitle").textContent =
      state.mode === "endless"
        ? BB.I18n.t("hud_wave", { n: state.wave })
        : BB.I18n.t("hud_level", { n: state.levelNum }) + " — " + state.levelName;
    BB.UI.updateSoundIcons(BB.Audio.isEnabled());
    BB.UI.showScreen("pause");
  }

  function resumeGame() {
    if (state.status !== "paused") return;
    state.status = "playing";
    state.launchCooldown = 0.14;
    lastFrameTime = performance.now();
    BB.UI.showScreen("game");
    BB.UI.updateHUD(state);
  }

  function restartCurrent() {
    if (state.mode === "endless") {
      startEndlessMode();
    } else {
      startCampaignLevel(state.levelNum);
    }
  }

  function nextLevel() {
    startCampaignLevel(state.levelNum + 1);
  }

  function returnToMenu() {
    touchPointerId = null;
    BB.UI.hideDiscoveryToast();
    state.status = "menu";
    BB.UI.showScreen("menu");
  }

  // -------------------------------------------------------------------------
  // Quick Test / Developer Helper Drawer
  // -------------------------------------------------------------------------
  function openQuickTest() {
    const modal = document.getElementById("quicktest-modal");
    if (!modal) return;
    if (state.status === "playing") {
      pauseGame();
    }
    const chkUnlock = document.getElementById("qt-chk-unlock");
    if (chkUnlock) chkUnlock.checked = testUnlockAllSession;
    const lvlInput = document.getElementById("qt-level-input");
    if (lvlInput) lvlInput.value = String(state.levelNum || 1);
    const waveInput = document.getElementById("qt-wave-input");
    if (waveInput) waveInput.value = String(state.wave || 1);
    modal.classList.remove("hidden");
  }

  function closeQuickTest() {
    const modal = document.getElementById("quicktest-modal");
    if (modal) modal.classList.add("hidden");
  }

  function initQuickTestPanel() {
    const modal = document.getElementById("quicktest-modal");
    if (!modal) return;

    document.getElementById("btn-qt-close").addEventListener("click", closeQuickTest);

    document.getElementById("btn-qt-go-level").addEventListener("click", function () {
      const val = Math.max(1, parseInt(document.getElementById("qt-level-input").value, 10) || 1);
      closeQuickTest();
      startCampaignLevel(val);
    });

    document.querySelectorAll("[data-qt-level]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const lvl = parseInt(btn.getAttribute("data-qt-level"), 10) || 1;
        closeQuickTest();
        startCampaignLevel(lvl);
      });
    });

    document.getElementById("btn-qt-go-wave").addEventListener("click", function () {
      const val = Math.max(1, parseInt(document.getElementById("qt-wave-input").value, 10) || 1);
      closeQuickTest();
      startEndlessWave(val);
    });

    document.querySelectorAll("[data-qt-wave]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const w = parseInt(btn.getAttribute("data-qt-wave"), 10) || 1;
        closeQuickTest();
        startEndlessWave(w);
      });
    });

    const puRow = document.getElementById("qt-powerups-list");
    if (puRow && BB.Levels && BB.Levels.POWERUP_UNLOCK_CONFIG) {
      Object.keys(BB.Levels.POWERUP_UNLOCK_CONFIG).forEach(function (key) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "qt-chip";
        btn.textContent = key;
        btn.addEventListener("click", function () {
          closeQuickTest();
          if (state.status === "paused") resumeGame();
          if (state.status !== "playing") startCampaignLevel(state.levelNum || 1);
          applyPowerUp(key);
        });
        puRow.appendChild(btn);
      });
    }

    document.getElementById("qt-chk-unlock").addEventListener("change", function (e) {
      setTestUnlockAll(e.target.checked);
    });

    document.getElementById("btn-qt-reset-disc").addEventListener("click", function () {
      const saved = BB.Storage.get();
      saved.discoveredBlocks = [];
      BB.Storage.save(saved);
      document.getElementById("qt-output").textContent = "Discovery flags reset.";
    });

    document.getElementById("btn-qt-selftest").addEventListener("click", function () {
      if (BB.SelfTest && typeof BB.SelfTest.run === "function") {
        const res = BB.SelfTest.run(150);
        const out = document.getElementById("qt-output");
        out.textContent =
          "SelfTest(150): passed=" + res.passed + ", failed=" + res.failed +
          (res.errors.length ? " | " + res.errors.join("; ") : " | OK");
      }
    });

    // 5 quick taps on logo opens Quick Test (mobile-friendly trigger)
    let logoTapCount = 0;
    let logoTapTimer = 0;
    const logoBlock = document.querySelector(".logo-block");
    if (logoBlock) {
      logoBlock.addEventListener("click", function () {
        logoTapCount += 1;
        clearTimeout(logoTapTimer);
        if (logoTapCount >= 5) {
          logoTapCount = 0;
          openQuickTest();
        } else {
          logoTapTimer = setTimeout(function () {
            logoTapCount = 0;
          }, 1200);
        }
      });
    }

    if (global.location && global.location.search && global.location.search.indexOf("test=1") !== -1) {
      openQuickTest();
    }
  }

  function bindEvents() {
    global.addEventListener("keydown", function (e) {
      if (e.code === "F2" || e.code === "KeyT" || (e.ctrlKey && e.shiftKey && e.code === "KeyD")) {
        e.preventDefault();
        const modal = document.getElementById("quicktest-modal");
        if (modal && !modal.classList.contains("hidden")) closeQuickTest();
        else openQuickTest();
        return;
      }

      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        keys.left = true;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        keys.right = true;
      } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        if (state.status === "playing" && BB.UI.getActiveScreen() === "game") {
          e.preventDefault();
          if (!e.repeat) launchLatchedBalls(false);
        }
      } else if (e.code === "Escape" || e.code === "KeyP") {
        const modal = document.getElementById("quicktest-modal");
        if (modal && !modal.classList.contains("hidden")) {
          closeQuickTest();
          return;
        }
        if (state.status === "playing") pauseGame();
        else if (state.status === "paused") resumeGame();
      }
    });

    global.addEventListener("keyup", function (e) {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    });

    // Mouse controls: moving mouse moves paddle smoothly; clicking launches from exact displayed arrow
    canvas.addEventListener("mousemove", function (e) {
      if (state.status !== "playing" || BB.UI.getActiveScreen() !== "game") return;
      const pt = clientToLogical(e.clientX, e.clientY);
      state.paddle.x = pt.x;
      clampPaddle();
    });

    canvas.addEventListener("mousedown", function (e) {
      if (e.button !== 0 || state.status !== "playing" || BB.UI.getActiveScreen() !== "game") return;
      const pt = clientToLogical(e.clientX, e.clientY);
      if (pt.y < 68) return; // Ignore clicks in top HUD area
      BB.Audio.unlock();

      // If a ball is latched, launch from its current displayed position & arrow without teleporting
      if (getLatchedBall()) {
        launchLatchedBalls(false);
      } else {
        state.paddle.x = pt.x;
        clampPaddle();
      }
    });

    // Touch controls: sliding finger moves paddle; tapping launches along current auto-aim arrow
    canvas.addEventListener(
      "touchstart",
      function (e) {
        if (state.status !== "playing" || BB.UI.getActiveScreen() !== "game") return;
        e.preventDefault();
        BB.Audio.unlock();
        if (touchPointerId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          const pt = clientToLogical(t.clientX, t.clientY);
          if (pt.y < 68) return;
          touchPointerId = t.identifier;
          touchStartLogicalX = pt.x;
          lastPointerLogicalX = pt.x;
          touchMoved = false;
        }
      },
      { passive: false }
    );

    canvas.addEventListener(
      "touchmove",
      function (e) {
        if (state.status !== "playing" || BB.UI.getActiveScreen() !== "game") return;
        e.preventDefault();
        const sens = getSensitivityMult();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === touchPointerId) {
            const curX = clientToLogical(t.clientX, t.clientY).x;
            if (touchStartLogicalX !== null && Math.abs(curX - touchStartLogicalX) > 9) {
              touchMoved = true;
            }
            if (lastPointerLogicalX !== null) {
              const delta = (curX - lastPointerLogicalX) * (1.12 * sens);
              state.paddle.x += delta;
              clampPaddle();
            }
            lastPointerLogicalX = curX;
          }
        }
      },
      { passive: false }
    );

    function endTouch(e) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchPointerId) {
          const wasTap = e.type === "touchend" && !touchMoved;
          touchPointerId = null;
          touchStartLogicalX = null;
          lastPointerLogicalX = null;
          touchMoved = false;
          if (wasTap && state.status === "playing" && BB.UI.getActiveScreen() === "game") {
            launchLatchedBalls(false);
          }
        }
      }
    }
    canvas.addEventListener("touchend", endTouch);
    canvas.addEventListener("touchcancel", endTouch);

    document.addEventListener("visibilitychange", function () {
      if (document.hidden && state.status === "playing") {
        pauseGame();
      }
    });

    global.addEventListener("blur", function () {
      if (state.status === "playing") {
        pauseGame();
      }
    });

    global.addEventListener("resize", resizeCanvas);

    // UI Navigation Buttons
    document.getElementById("btn-menu-play").addEventListener("click", function () {
      BB.Audio.unlock();
      startCampaignLevel(getSavedState().unlockedLevel);
    });

    document.getElementById("btn-menu-modes").addEventListener("click", function () {
      BB.UI.showScreen("modes");
    });

    document.getElementById("btn-menu-levels").addEventListener("click", function () {
      BB.UI.showScreen("levels");
    });

    document.getElementById("btn-menu-help").addEventListener("click", function () {
      BB.UI.showScreen("help");
    });

    document.getElementById("btn-menu-settings").addEventListener("click", function () {
      BB.UI.showScreen("settings");
    });

    document.querySelectorAll(".btn-nav-back").forEach(function (btn) {
      btn.addEventListener("click", function () {
        BB.UI.showScreen(btn.getAttribute("data-target") || "menu");
      });
    });

    document.getElementById("btn-mode-campaign").addEventListener("click", function () {
      startCampaignLevel(getSavedState().unlockedLevel);
    });

    document.getElementById("btn-mode-endless").addEventListener("click", function () {
      startEndlessMode();
    });

    document.getElementById("btn-hud-pause").addEventListener("click", function (e) {
      e.stopPropagation();
      pauseGame();
    });
    document.getElementById("btn-pause-resume").addEventListener("click", resumeGame);
    document.getElementById("btn-pause-restart").addEventListener("click", restartCurrent);
    document.getElementById("btn-pause-menu").addEventListener("click", returnToMenu);

    document.getElementById("btn-win-next").addEventListener("click", nextLevel);
    document.getElementById("btn-win-replay").addEventListener("click", restartCurrent);
    document.getElementById("btn-win-menu").addEventListener("click", returnToMenu);

    document.getElementById("btn-go-retry").addEventListener("click", restartCurrent);
    document.getElementById("btn-go-menu").addEventListener("click", returnToMenu);

    document.getElementById("btn-rewarded-continue").addEventListener("click", function () {
      if (state.rewardedUsedThisRun) return;
      BB.Ads.showRewarded().then(function (ok) {
        if (ok) {
          state.rewardedUsedThisRun = true;
          state.lives = 1;
          state.status = "playing";
          lastFrameTime = performance.now();
          spawnInitialBall(500);
          BB.UI.showScreen("game");
          BB.UI.updateHUD(state);
        }
      });
    });

    function toggleSoundSetting() {
      const cur = getSavedState().settings.sound;
      const next = !cur;
      BB.Storage.updateSettings({ sound: next });
      BB.Audio.setEnabled(next);
      if (next) BB.Audio.unlock();
      BB.UI.updateSoundIcons(next);
      BB.UI.refreshSettingsView();
    }

    document.getElementById("btn-quick-sound").addEventListener("click", toggleSoundSetting);
    document.getElementById("btn-pause-sound").addEventListener("click", toggleSoundSetting);
    document.getElementById("toggle-sound").addEventListener("click", toggleSoundSetting);

    document.getElementById("toggle-shake").addEventListener("click", function () {
      const next = !getSavedState().settings.shake;
      BB.Storage.updateSettings({ shake: next });
      BB.UI.refreshSettingsView();
    });

    document.getElementById("select-sensitivity").addEventListener("change", function (e) {
      BB.Storage.updateSettings({ sensitivity: e.target.value });
    });

    function switchLanguage(nextLang) {
      BB.Storage.setLanguage(nextLang);
      BB.I18n.setLanguage(nextLang);
      BB.UI.refreshMenuStats();
      BB.UI.refreshSettingsView();
      if (BB.UI.getActiveScreen() === "help") BB.UI.renderLegend();
      if (state.status === "playing" || state.status === "paused") {
        BB.UI.updateHUD(state);
      }
    }

    document.getElementById("btn-quick-lang").addEventListener("click", function () {
      const next = BB.I18n.getLanguage() === "pl" ? "en" : "pl";
      switchLanguage(next);
    });

    document.getElementById("select-language").addEventListener("change", function (e) {
      switchLanguage(e.target.value);
    });

    document.getElementById("btn-reset-progress").addEventListener("click", function () {
      if (global.confirm(BB.I18n.t("reset_confirm"))) {
        BB.Storage.resetAll();
        BB.UI.refreshMenuStats();
        BB.UI.refreshSettingsView();
      }
    });

    initQuickTestPanel();
  }

  function init() {
    canvas = document.getElementById("game-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");

    state.paddle.x = BB.Physics.WORLD.width * 0.5;
    state.paddle.y = BB.Physics.WORLD.paddleY;
    state.paddle.w = BB.Physics.WORLD.basePaddleW;
    state.paddle.targetW = BB.Physics.WORLD.basePaddleW;
    state.paddle.h = BB.Physics.WORLD.paddleH;

    const saved = getSavedState();
    BB.I18n.setLanguage(saved.language);
    BB.Audio.setEnabled(saved.settings.sound);

    resizeCanvas();
    bindEvents();

    // Load Level 1 backdrop preview behind the Main Menu
    loadStageData("campaign", 1);
    state.status = "menu";
    BB.UI.showScreen("menu");
    startLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  BB.Game = {
    POWERUP_CONFIG,
    CAPS,
    state,
    startCampaignLevel,
    startEndlessMode,
    startEndlessWave,
    pauseGame,
    resumeGame,
    restartCurrent,
    applyPowerUp,
    launchLatchedBalls,
    resetAimSweeper,
    updateAimSweeper,
    getCurrentLaunchVelocity,
    checkStageCleared,
    damageBlock,
    update,
    isTestUnlockAll,
    setTestUnlockAll
  };

  BB.QuickTest = {
    open: openQuickTest,
    close: closeQuickTest,
    level: startCampaignLevel,
    wave: startEndlessWave,
    powerUp: applyPowerUp,
    unlockAll: setTestUnlockAll
  };
})(window);
