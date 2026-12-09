(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  let canvas = null;
  let ctx = null;
  let inputCtrl = null;
  let initialized = false;

  // Game states: 'menu' | 'aiming' | 'rolling' | 'sinking' | 'retrying' | 'paused' | 'gameover'
  let gameState = 'menu';
  let stateBeforePause = 'aiming';

  let mode = 'campaign';
  let recordSeed = 0;
  let missesThisHole = 0;
  let runCounter = 0;
  let score = 0;
  let holeNumber = 1;
  let runGems = 0;
  let lives = 3;
  let retryUsedThisRun = false;
  let beatRecordThisRun = false;
  let shotOutcomeHandled = false;
  let recoveredLifeHoles = new Set();

  // Debug testing controls (only toggled via js/debug.js)
  let debugMode = false;
  const debugOptions = {
    infiniteLives: false,
    forceFullAim: false
  };

  let currentLevel = null;
  let sim = null;
  let accumulator = 0;
  let lastFrameMs = 0;
  let sinkTimer = 0;
  let retryDelayTimer = 0;
  let ballScale = 1;
  let ballVisible = true;

  // Aiming state
  const aim = {
    active: false,
    angle: -Math.PI / 2,
    power: 0,
    assistMode: 'limited', // 'full' | 'limited' | 'none'
    preview: null,
    lastPreviewTime: -1,
    lastPreviewAngle: 0,
    lastPreviewPower: 0
  };

  let particles = [];
  let floatingTexts = [];
  let bumperPulses = {};

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (speed || 120) * (0.35 + Math.random() * 0.75);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.2 + Math.random() * 2.8,
        color: color,
        life: 0.32 + Math.random() * 0.30,
        maxLife: 0.62
      });
    }
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({
      x: x,
      y: y,
      vy: -36,
      text: text,
      color: color || '#ffffff',
      life: 0.85,
      maxLife: 0.85
    });
  }

  function resizeCanvas() {
    if (!canvas) return;
    const stage = canvas.parentElement;
    if (!stage) return;

    const availW = stage.clientWidth || global.innerWidth;
    const availH = stage.clientHeight || global.innerHeight;
    const width = currentLevel?.boardWidth || NS.CONFIG.BOARD_WIDTH;
    const height = currentLevel?.boardHeight || NS.CONFIG.BOARD_HEIGHT;
    const aspect = width / height;

    let cssW = availW;
    let cssH = cssW / aspect;
    if (cssH > availH) {
      cssH = availH;
      cssW = cssH * aspect;
    }

    canvas.style.width = `${Math.floor(cssW)}px`;
    canvas.style.height = `${Math.floor(cssH)}px`;

    const dpr = Math.min(global.devicePixelRatio || 1, 2.5);
    const targetW = Math.max(1, Math.round(width * dpr));
    const targetH = Math.max(1, Math.round(height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  /**
   * Determines active aim assist tier for holeNumber:
   * - Intro levels (1, 2, 5, 10, 15, 20, 30, 40, 50, 60, 75, 100) -> 'full' (unless aimGuide disabled in settings)
   * - Regular procedural levels -> 'limited' (short direction + power only; no trajectory/bounces/hole highlight)
   * - Debug override forceFullAim -> 'full'
   */
  function getAimAssistMode(num) {
    if (debugMode && debugOptions.forceFullAim) {
      return 'full';
    }
    const save = NS.Storage.getData();
    const settingOn = Boolean(save.settings.aimGuide);
    if (!settingOn) return 'limited';
    if(num===holeNumber && missesThisHole>0)return 'full';
    return (mode==='campaign'&&NS.Levels.isIntroLevel(num)) || num <= 10 ? 'full' : num <= 20 ? 'medium' : 'limited';
  }

  /**
   * Loads hole num safely — guards against any generator exception using fallback
   * so gameplay can NEVER stall or spam console errors.
   */
  function loadHole(num, keepMenuMode) {
    const targetNum = Math.max(1, Math.floor(Number(num) || 1));
    holeNumber = mode==='campaign' && !debugMode ? Math.min(200,targetNum) : targetNum;
    missesThisHole=0;

    let lvl = null;
    try {
      lvl = mode==='record' ? NS.Generator.getRecordLevel(holeNumber,recordSeed) : NS.Generator.getLevel(holeNumber);
    } catch (e) {
      lvl = NS.Levels.getFallbackLevel(holeNumber, holeNumber);
    }
    if (!lvl || !lvl.ball || !lvl.hole) {
      lvl = NS.Levels.getFallbackLevel(holeNumber, holeNumber);
    }

    currentLevel = lvl;
    resizeCanvas();
    sim = NS.Physics.createSimState(currentLevel, 0);
    accumulator = 0;
    sinkTimer = 0;
    retryDelayTimer = 0;
    shotOutcomeHandled = false;
    ballScale = 1;
    ballVisible = true;
    particles = [];
    floatingTexts = [];
    bumperPulses = {};
    clearAim();

    if(!keepMenuMode){if(mode==='record')NS.Storage.recordHoleReached(holeNumber);else NS.Storage.selectCampaignHole(holeNumber);}
    if(mode==='campaign')NS.Generator.schedulePreGenerate(holeNumber);

    const save = NS.Storage.getData();
    NS.UI.updateMode(mode);
    NS.UI.updateHUD(score, save.bestScore, holeNumber, save.gems);
    NS.UI.updateLives(lives, NS.CONFIG.MAX_LIVES, null, debugMode && debugOptions.infiniteLives);
    NS.UI.setTutorial(keepMenuMode ? null : currentLevel.tutorialKey || (holeNumber===11?'tutorialAimMedium':holeNumber===21?'tutorialAimLimited':null));

    if (!keepMenuMode) {
      gameState = 'aiming';
      NS.UI.setScreen('playing');
      resizeCanvas();
    }

    if (NS.Debug && NS.Debug.isActive()) {
      NS.Debug.refreshMeta();
    }
  }

  function startNewRun() {
    mode='record';recordSeed=(Math.random()*4294967296)>>>0;
    runCounter++;
    score = 0;
    runGems = 0;
    lives = NS.CONFIG.MAX_LIVES;
    retryUsedThisRun = false;
    beatRecordThisRun = false;
    recoveredLifeHoles = new Set();
    NS.Storage.recordGameStart();
    NS.UI.closeModal();
    loadHole(1, false);
  }

  function startCampaign(num){
    const save=NS.Storage.getData();
    mode='campaign';runCounter++;score=0;runGems=0;lives=NS.CONFIG.MAX_LIVES;
    retryUsedThisRun=false;beatRecordThisRun=false;recoveredLifeHoles=new Set();
    NS.UI.closeModal();
    const target=Math.max(1,Math.min(debugMode?200:save.campaignNext,Math.floor(Number(num)||save.campaignSelected)));
    loadHole(target,false);
  }
  function restartCurrentMode(){
    if(mode==='campaign'){resetSameHoleForRetry();return;}
    startNewRun();
  }
  function returnToMenu() {
    clearAim();
    NS.UI.closeModal();
    gameState = 'menu';
    mode='campaign';
    lives = NS.CONFIG.MAX_LIVES;
    loadHole(1, true);
    NS.UI.setScreen('menu');
    resizeCanvas();
  }

  /**
   * Resets ball and ALL obstacles/buttons/gates to their initial state on the EXACT same level.
   * Never generates a new board.
   */
  function resetSameHoleForRetry() {
    if (!currentLevel) return;
    sim = NS.Physics.createSimState(currentLevel, 0);
    accumulator = 0;
    sinkTimer = 0;
    retryDelayTimer = 0;
    shotOutcomeHandled = false;
    ballScale = 1;
    ballVisible = true;
    bumperPulses = {};
    clearAim();
    gameState = 'aiming';
    NS.UI.setScreen('playing');
    NS.UI.setTutorial(missesThisHole>0&&NS.Storage.getData().settings.aimGuide?'tutorialRetryAim':currentLevel.tutorialKey || (holeNumber===11?'tutorialAimMedium':holeNumber===21?'tutorialAimLimited':null));
    NS.UI.updateLives(lives, NS.CONFIG.MAX_LIVES, null, debugMode && debugOptions.infiniteLives);
  }

  function handleRetryWithAd() {
    if (mode!=='record'||retryUsedThisRun||gameState!=='gameover') return;
    const requestRun=runCounter,requestHole=holeNumber;
    NS.Ads.showRewardedRetry(
      () => {
        if(mode!=='record'||gameState!=='gameover'||runCounter!==requestRun||holeNumber!==requestHole||retryUsedThisRun)return;
        retryUsedThisRun = true;
        lives = 1;
        resetSameHoleForRetry();
      },
      () => {}
    );
  }

  function togglePause() {
    if (gameState === 'paused') {
      resumeGame();
    } else if (gameState === 'aiming' || gameState === 'rolling') {
      stateBeforePause = gameState;
      clearAim();
      gameState = 'paused';
      NS.UI.setScreen('paused');
    }
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    NS.UI.closeModal();
    gameState = stateBeforePause;
    NS.UI.setScreen('playing');
  }

  function clearAim() {
    aim.active = false;
    aim.power = 0;
    aim.preview = null;
    NS.UI.updatePowerIndicator(false, 0);
  }

  function updateAimPreview(force) {
    if (!aim.active || aim.power <= 0 || !currentLevel || !sim) {
      aim.preview = null;
      return;
    }

    aim.assistMode = getAimAssistMode(holeNumber);
    if (aim.assistMode === 'limited') {
      aim.preview = null;
      return;
    }

    const isDyn = NS.Obstacles.hasDynamicObstacles(currentLevel);
    const angleDiff = Math.abs(aim.angle - aim.lastPreviewAngle);
    const powerDiff = Math.abs(aim.power - aim.lastPreviewPower);
    const timeDiff = Math.abs(sim.time - aim.lastPreviewTime);

    if (!force && angleDiff < 0.002 && powerDiff < 0.002 && (!isDyn || timeDiff < 0.045)) {
      return;
    }

    const v = NS.Physics.velocityFromAnglePower(aim.angle, aim.power);
    aim.preview = NS.Physics.simulateShot(currentLevel, v.vx, v.vy, sim.time, {
      maxTime: aim.assistMode === 'medium' ? .42 : NS.CONFIG.AIM_PREVIEW_MAX_TIME,
      recordPath: true,
      recordEvents: true,
      dotSpacing: NS.CONFIG.AIM_PREVIEW_DOT_SPACING
    });
    aim.lastPreviewAngle = aim.angle;
    aim.lastPreviewPower = aim.power;
    aim.lastPreviewTime = sim.time;
  }

  function executeShot(aimData) {
    if (gameState !== 'aiming' || !sim) return;
    const v = NS.Physics.velocityFromAnglePower(aimData.angle, aimData.power);
    clearAim();
    NS.UI.setTutorial(null);
    shotOutcomeHandled = false;
    NS.Physics.launch(sim, v.vx, v.vy);
    gameState = 'rolling';
    if (NS.Audio) NS.Audio.playShoot(aimData.power);
  }

  /**
   * Handles a failed shot (miss, water, or timeout).
   * Guaranteed to subtract at most ONE life per failed shot.
   */
  function handleFailedShot(reason) {
    if (shotOutcomeHandled) return;
    shotOutcomeHandled = true;
    clearAim();

    missesThisHole++;
    const infinite = mode==='campaign'||(debugMode && debugOptions.infiniteLives);
    if (!infinite) {
      lives = Math.max(0, lives - 1);
      NS.UI.updateLives(lives, NS.CONFIG.MAX_LIVES, 'loss', false);
    }

    if (lives > 0 || infinite) {
      if (NS.Audio && reason !== 'water') {if(mode==='campaign')NS.Audio.playMiss();else NS.Audio.playLifeLost();}
      if (!infinite) {
        spawnFloatingText(sim.x, Math.max(60, sim.y - 18), NS.I18n.t('lifeLost'), '#f87171');
      }
      gameState = 'retrying';
      retryDelayTimer = 0.52;
    } else {
      if (NS.Audio && reason !== 'water') NS.Audio.playMiss();
      triggerGameOver(reason);
    }
  }

  function processPhysicsEvents() {
    if (!sim || !sim.events || sim.events.length === 0) return;

    for (let i = 0; i < sim.events.length; i++) {
      const ev = sim.events[i];
      switch (ev.type) {
        case 'bounce':
          if (NS.Audio) NS.Audio.playBounce(ev.intensity);
          spawnParticles(ev.x, ev.y, '#fef3c7', 5, 85);
          break;
        case 'bumper':
          bumperPulses[ev.id] = 1.0;
          if (NS.Audio) NS.Audio.playBumper();
          spawnParticles(ev.x, ev.y, '#fb923c', 12, 160);
          break;
        case 'portal':
          if (NS.Audio) NS.Audio.playPortal();
          {
            const pal = NS.CONFIG.COLORS.PORTAL_PAIRS[ev.colorIndex % NS.CONFIG.COLORS.PORTAL_PAIRS.length];
            spawnParticles(ev.fromX, ev.fromY, pal.main, 12, 130);
            spawnParticles(ev.toX, ev.toY, pal.glow, 12, 140);
          }
          break;
        case 'boost':
          if (NS.Audio) NS.Audio.playBoost();
          spawnParticles(ev.x, ev.y, '#6ee7b7', 8, 130);
          break;
        case 'sand':
          if (NS.Audio) NS.Audio.playSand();
          spawnParticles(ev.x, ev.y, '#e7cc88', 6, 65);
          break;
        case 'ice':
          if (NS.Audio) NS.Audio.playIce();
          spawnParticles(ev.x, ev.y, '#e0f7ff', 6, 75);
          break;
        case 'button':
          if (NS.Audio) {
            NS.Audio.playButton();
            NS.Audio.playGateOpen();
          }
          {
            const pal = NS.CONFIG.COLORS.GATE_PAIRS[ev.colorIndex % NS.CONFIG.COLORS.GATE_PAIRS.length];
            spawnParticles(ev.x, ev.y, pal.light, 14, 140);
          }
          break;
        case 'water':
          if (NS.Audio) NS.Audio.playWater();
          spawnParticles(ev.x, ev.y, '#bae6fd', 20, 150);
          ballVisible = false;
          handleFailedShot('water');
          break;
        case 'sink':
          handleSink(ev.bounces > 0);
          break;
        case 'miss':
          handleFailedShot('miss');
          break;
        case 'timeout':
          handleFailedShot('timeout');
          break;
      }
    }
    sim.events.length = 0;
  }

  function handleSink(isBank) {
    if (shotOutcomeHandled) return;
    shotOutcomeHandled = true;

    const C = NS.CONFIG;
    const pts = isBank ? C.SCORE_BANK : C.SCORE_DIRECT;
    const gems = isBank ? C.GEMS_BANK : C.GEMS_DIRECT;
    score += pts;
    runGems += gems;

    const rewardToken = `run_${runCounter}_hole_${holeNumber}`;
    const res = mode==='campaign'?NS.Storage.recordCampaignSink(holeNumber,isBank,gems):NS.Storage.recordSink(rewardToken, score, holeNumber, isBank, gems);
    if(mode==='campaign'&&!res.applied&&!NS.Storage.isSandboxMode())runGems-=gems;

    if (NS.Audio) NS.Audio.playSink(isBank);
    if (res.isNewRecord && !beatRecordThisRun) {
      beatRecordThisRun = true;
      if (NS.Audio) NS.Audio.playNewRecord();
      spawnFloatingText(currentLevel.hole.x, currentLevel.hole.y - 44, NS.I18n.t('newRecord'), '#fde047');
    }

    // Recover +1 life after completing every 10th hole (10, 20, 30...) if below max, max once per hole per run
    const interval = C.LIFE_RECOVERY_INTERVAL || 10;
    if (mode==='record'&&holeNumber % interval === 0 && !recoveredLifeHoles.has(holeNumber)) {
      recoveredLifeHoles.add(holeNumber);
      if (lives < C.MAX_LIVES) {
        lives = Math.min(C.MAX_LIVES, lives + 1);
        NS.UI.updateLives(lives, C.MAX_LIVES, 'gain', debugMode && debugOptions.infiniteLives);
        NS.UI.showLifeToast(NS.I18n.t('lifeRecovered'), 'gain');
        if (NS.Audio) NS.Audio.playLifeGain();
      }
    }

    spawnParticles(currentLevel.hole.x, currentLevel.hole.y, isBank ? '#fde047' : '#86efac', isBank ? 26 : 18, 175);
    spawnFloatingText(
      currentLevel.hole.x,
      currentLevel.hole.y - 20,
      NS.I18n.t(isBank ? 'bankShot' : 'directHit'),
      isBank ? '#fde047' : '#ffffff'
    );

    const save = NS.Storage.getData();
    NS.UI.updateHUD(score, save.bestScore, holeNumber, save.gems);

    gameState = 'sinking';
    sinkTimer = 0.56;
  }

  function triggerGameOver(reason) {
    if (gameState === 'gameover') return;
    clearAim();
    gameState = 'gameover';
    const save = NS.Storage.getData();
    NS.UI.showGameOver({
      reason: reason,
      score: score,
      bestScore: save.bestScore,
      holeNumber: holeNumber,
      runGems: runGems,
      canRetryWithAd: !retryUsedThisRun
    });
  }

  function updateVisuals(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    const keys = Object.keys(bumperPulses);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      bumperPulses[k] = Math.max(0, bumperPulses[k] - dt * 5.2);
      if (bumperPulses[k] <= 0) delete bumperPulses[k];
    }
  }

  function tick(nowMs) {
    const rawDt = lastFrameMs ? (nowMs - lastFrameMs) / 1000 : NS.CONFIG.FIXED_DT;
    lastFrameMs = nowMs;
    const frameDt = Math.min(Math.max(rawDt, 0.0005), 0.05);

    const pausedOrAd = gameState === 'paused' || (NS.Ads && NS.Ads.isAdActive());

    if (!pausedOrAd && sim) {
      const fixedDt = NS.CONFIG.FIXED_DT;
      accumulator += frameDt;
      while (accumulator >= fixedDt) {
        if (gameState === 'rolling') {
          NS.Physics.stepFixed(sim, fixedDt, true);
          processPhysicsEvents();
        } else {
          sim.time += fixedDt;
        }
        accumulator -= fixedDt;
      }

      if (gameState === 'aiming' && aim.active) {
        updateAimPreview(false);
      }

      if (gameState === 'sinking') {
        sinkTimer -= frameDt;
        ballScale = Math.max(0.15, sinkTimer / 0.56);
        if (sinkTimer <= 0) {
          // Guarded transition so even unexpected errors never loop on sinking state
          gameState = 'aiming';
          if(mode==='campaign'&&holeNumber>=200&&!debugMode){returnToMenu();NS.UI.openModal('campaign');}
          else loadHole(holeNumber + 1, false);
        }
      } else if (gameState === 'retrying') {
        retryDelayTimer -= frameDt;
        if (retryDelayTimer <= 0) {
          resetSameHoleForRetry();
        }
      }

      updateVisuals(frameDt);
    }

    if (ctx && sim) {
      const dprX = canvas.width / (currentLevel.boardWidth || NS.CONFIG.BOARD_WIDTH);
      const dprY = canvas.height / (currentLevel.boardHeight || NS.CONFIG.BOARD_HEIGHT);
      ctx.setTransform(dprX, 0, 0, dprY, 0, 0);

      const save = NS.Storage.getData();
      NS.Renderer.renderBoard(ctx, {
        sim: sim,
        aim: aim,
        ballSkin: save.selectedBall,
        ballScale: ballScale,
        ballVisible: ballVisible,
        particles: particles,
        floatingTexts: floatingTexts,
        bumperPulses: bumperPulses
      });
    }

    if (NS.UI && NS.UI.isModalOpen() && sim) {
      NS.UI.animateModalCanvases(sim.time);
    }

    global.requestAnimationFrame(tick);
  }

  // Debug API methods (used exclusively by js/debug.js & SelfTest)
  function setDebugMode(flag) {
    debugMode = Boolean(flag);
    if (NS.Storage) NS.Storage.setSandboxMode(debugMode);
  }

  function setDebugOptions(opts) {
    if (!opts) return;
    if (opts.infiniteLives !== undefined) debugOptions.infiniteLives = Boolean(opts.infiniteLives);
    if (opts.forceFullAim !== undefined) debugOptions.forceFullAim = Boolean(opts.forceFullAim);
    NS.UI.updateLives(lives, NS.CONFIG.MAX_LIVES, null, debugMode && debugOptions.infiniteLives);
    if (aim.active) updateAimPreview(true);
  }

  function debugLoadLevel(num, startPlaying, selectedMode='campaign') {
    if (!debugMode) return;
    NS.Storage.setSandboxMode(true);
    mode=selectedMode==='record'?'record':'campaign';
    if(mode==='record'&&!recordSeed)recordSeed=123456;
    runCounter++;score=0;runGems=0;recoveredLifeHoles=new Set();retryUsedThisRun=false;beatRecordThisRun=false;lives=NS.CONFIG.MAX_LIVES;
    NS.UI.closeModal();
    if (lives <= 0) lives = NS.CONFIG.MAX_LIVES;
    loadHole(num, !startPlaying);
  }

  function debugRestartCurrent() {
    if (!debugMode) return;
    resetSameHoleForRetry();
  }

  function init() {
    if (initialized) return true;
    canvas = document.getElementById('gameCanvas');
    if (!canvas) return false;
    ctx = canvas.getContext('2d');

    const save = NS.Storage.load();
    NS.I18n.setLang(save.language);
    NS.Audio.setEnabled(save.settings.sound);

    NS.UI.init({
      onStartGame: startNewRun,
      onStartCampaign: startCampaign,
      onTogglePause: togglePause,
      onResume: resumeGame,
      onRestart: restartCurrentMode,
      onReturnMenu: returnToMenu,
      onRetryWithAd: handleRetryWithAd,
      onBallChanged: () => {},
      onSettingsChanged: () => {
        if (aim.active) updateAimPreview(true);
      }
    });

    inputCtrl = NS.Input.createController(canvas, {
      getBoardSize: () => ({width:currentLevel?.boardWidth || NS.CONFIG.BOARD_WIDTH,height:currentLevel?.boardHeight || NS.CONFIG.BOARD_HEIGHT}),
      canStartAim: () => gameState === 'aiming' && !NS.UI.isModalOpen(),
      onAimUpdate: (a) => {
        aim.active = a.active && !a.cancelled;
        aim.angle = a.angle;
        aim.power = a.cancelled ? 0 : a.power;
        aim.assistMode = getAimAssistMode(holeNumber);
        NS.UI.updatePowerIndicator(aim.active, aim.power);
        if (aim.active) updateAimPreview(true);
        else aim.preview = null;
      },
      onAimCancel: () => {
        clearAim();
      },
      onShoot: (a) => {
        executeShot(a);
      }
    });

    global.addEventListener('resize', resizeCanvas);
    if (global.visualViewport) {
      global.visualViewport.addEventListener('resize', resizeCanvas);
    }

    global.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (NS.UI.isModalOpen()) {
          NS.UI.closeModal();
        } else if (gameState === 'aiming' || gameState === 'rolling' || gameState === 'paused') {
          togglePause();
        }
      }
    });

    resizeCanvas();
    lives = NS.CONFIG.MAX_LIVES;
    loadHole(1, true);
    NS.UI.setScreen('menu');
    resizeCanvas();

    // Warm up first procedural levels (3, 4) in background idle time
    NS.Generator.schedulePreGenerate(2);

    initialized = true;
    lastFrameMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    global.requestAnimationFrame(tick);
    return true;
  }

  NS.Game = {
    init,
    startNewRun,
    startCampaign,
    returnToMenu,
    togglePause,
    getAimAssistMode,
    setDebugMode,
    setDebugOptions,
    debugLoadLevel,
    debugRestartCurrent,
    isInitialized: () => initialized,
    getState: () => ({
      gameState,
      mode,recordSeed,missesThisHole,
      score,
      holeNumber,
      runGems,
      lives,
      maxLives: NS.CONFIG.MAX_LIVES,
      debugMode,
      debugOptions: { ...debugOptions },
      level: currentLevel,
      sim: sim
    }),
    // Test helpers used exclusively by SelfTest
    _testSimulateFail: (reason) => handleFailedShot(reason || 'miss'),
    _testSimulateSink: (isBank) => handleSink(Boolean(isBank)),
    _testResetSameHole: () => resetSameHoleForRetry(),
    _testLoadHole: (num) => loadHole(num, false),
    _testAdvance: () => {if(!NS.Storage.isSandboxMode()||gameState!=='sinking')return;loadHole(holeNumber+1,false);}
  };
})(window);
