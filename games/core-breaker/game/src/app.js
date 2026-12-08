window.CoreBreaker = window.CoreBreaker || {};

(function (CB) {
  const SAVE_KEY = 'core_breaker_save_v2_1';
  const REVIVE_COST = 20;

  const DEFAULT_SAVE = {
    lang: null,
    muted: false,
    shards: 0,
    campaignWins: 0,
    highestUnlockedTier: 1,
    selectedTier: 1,
    checkpoints: { '1': 1 },
    bestRecordScore: 0,
    bestRecordWave: 1,
    unlockedWeapons: ['classic_knife'],
    equippedWeapon: 'classic_knife'
  };

  let save = loadSave();
  let currentFilter = 'all';
  let armoryReturnTarget = 'menu';
  let engine = null;
  let toastTimer = null;

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SAVE));
      const parsed = JSON.parse(raw);
      const merged = Object.assign({}, JSON.parse(JSON.stringify(DEFAULT_SAVE)), parsed);
      if (!Array.isArray(merged.unlockedWeapons) || !merged.unlockedWeapons.length) merged.unlockedWeapons = ['classic_knife'];
      if (!merged.checkpoints || typeof merged.checkpoints !== 'object') merged.checkpoints = { '1': 1 };
      return merged;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_SAVE));
    }
  }

  function persistSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }

  const el = {
    canvas: document.getElementById('game-canvas'),
    hud: document.getElementById('hud'),
    hudStageLabel: document.getElementById('hud-stage-label'),
    hudStageVal: document.getElementById('hud-stage-val'),
    hudTierBadge: document.getElementById('hud-tier-badge'),
    hudBossTag: document.getElementById('hud-boss-tag'),
    hudScoreVal: document.getElementById('hud-score-val'),
    hudShardsVal: document.getElementById('hud-shards-val'),
    ammoRack: document.getElementById('ammo-rack'),

    bossBanner: document.getElementById('boss-banner'),
    bossBannerKicker: document.getElementById('boss-banner-kicker'),
    bossBannerName: document.getElementById('boss-banner-name'),
    bossBannerHint: document.getElementById('boss-banner-hint'),
    stageToast: document.getElementById('stage-toast'),
    stageToastText: document.getElementById('stage-toast-text'),

    overlayLang: document.getElementById('overlay-lang'),
    overlayMenu: document.getElementById('overlay-menu'),
    overlayArmory: document.getElementById('overlay-armory'),
    overlayGameover: document.getElementById('overlay-gameover'),
    overlayVictory: document.getElementById('overlay-victory'),

    menuShardsVal: document.getElementById('menu-shards-val'),
    menuWeaponPreview: document.getElementById('menu-weapon-preview'),
    menuEquippedName: document.getElementById('menu-equipped-name'),

    lblModeCampaign: document.getElementById('lbl-mode-campaign'),
    menuWinsVal: document.getElementById('menu-wins-val'),
    btnTierPrev: document.getElementById('btn-tier-prev'),
    btnTierNext: document.getElementById('btn-tier-next'),
    tierNameVal: document.getElementById('tier-name-val'),
    tierMechanicTag: document.getElementById('tier-mechanic-tag'),
    campaignCpInfo: document.getElementById('campaign-cp-info'),
    btnPlayCampaign: document.getElementById('btn-play-campaign'),

    lblModeRecords: document.getElementById('lbl-mode-records'),
    lblBestScore: document.getElementById('lbl-best-score'),
    menuBestScore: document.getElementById('menu-best-score'),
    recordsSubInfo: document.getElementById('records-sub-info'),
    btnPlayRecords: document.getElementById('btn-play-records'),

    btnArmory: document.getElementById('btn-armory'),
    btnArmoryText: document.getElementById('btn-armory-text'),
    armoryBadge: document.getElementById('armory-badge'),
    menuControlsHint: document.getElementById('menu-controls-hint'),

    armoryTitle: document.getElementById('armory-title'),
    armorySub: document.getElementById('armory-sub'),
    armoryShardsVal: document.getElementById('armory-shards-val'),
    armoryGrid: document.getElementById('armory-grid'),
    btnArmoryClose: document.getElementById('btn-armory-close'),
    tabAll: document.getElementById('tab-all'),
    tabBlade: document.getElementById('tab-blade'),
    tabLaser: document.getElementById('tab-laser'),

    goReason: document.getElementById('go-reason'),
    goTitle: document.getElementById('go-title'),
    goCpNotice: document.getElementById('go-cp-notice'),
    goLblScore: document.getElementById('go-lbl-score'),
    goValScore: document.getElementById('go-val-score'),
    goLblStage: document.getElementById('go-lbl-stage'),
    goValStage: document.getElementById('go-val-stage'),
    goLblShards: document.getElementById('go-lbl-shards'),
    goValShards: document.getElementById('go-val-shards'),
    goNewBest: document.getElementById('go-new-best'),
    btnRevive: document.getElementById('btn-revive'),
    btnReviveText: document.getElementById('btn-revive-text'),
    reviveCostVal: document.getElementById('revive-cost-val'),
    btnRetry: document.getElementById('btn-retry'),
    btnGoArmory: document.getElementById('btn-go-armory'),
    btnGoMenu: document.getElementById('btn-go-menu'),

    vicKicker: document.getElementById('vic-kicker'),
    vicTitle: document.getElementById('vic-title'),
    vicDesc: document.getElementById('vic-desc'),
    vicRewardPill: document.getElementById('vic-reward-pill'),
    vicUnlockPill: document.getElementById('vic-unlock-pill'),
    vicLblWins: document.getElementById('vic-lbl-wins'),
    vicValWins: document.getElementById('vic-val-wins'),
    vicLblScore: document.getElementById('vic-lbl-score'),
    vicValScore: document.getElementById('vic-val-score'),
    vicLblShards: document.getElementById('vic-lbl-shards'),
    vicValShards: document.getElementById('vic-val-shards'),
    btnVicNextTier: document.getElementById('btn-vic-next-tier'),
    btnVicArmory: document.getElementById('btn-vic-armory'),
    btnVicMenu: document.getElementById('btn-vic-menu'),

    btnHome: document.getElementById('btn-home'),
    btnSound: document.getElementById('btn-sound'),
    btnSoundMenu: document.getElementById('btn-sound-menu'),
    soundIcon: document.getElementById('sound-icon'),
    soundIconMenu: document.getElementById('sound-icon-menu'),
    btnLangHud: document.getElementById('btn-lang-hud'),
    btnLangMenu: document.getElementById('btn-lang-menu')
  };

  function applyTheme(themeClass) {
    document.body.className = themeClass || 'theme-bronze';
  }

  function getTierTitle(tierNum) {
    const t = CB.i18n.t;
    if (tierNum <= 5) return t('tier' + tierNum + 'Name');
    return t('tier6Name', { ng: tierNum - 5 });
  }

  function getTierShortBadge(tierNum) {
    if (tierNum <= 5) return 'TIER ' + ['I', 'II', 'III', 'IV', 'V'][tierNum - 1];
    return 'NG+' + (tierNum - 5);
  }

  function getTierMechanicSummary(tierNum) {
    const t = CB.i18n.t;
    const meta = CB.levels.getTierMeta(tierNum);
    if (tierNum <= 5) return t('tier' + tierNum + 'Mech');
    return t('tier6Mech', { max: meta.maxStages });
  }

  function getActiveCheckpoint(tierNum) {
    const key = String(tierNum || save.selectedTier || 1);
    return (save.checkpoints && save.checkpoints[key]) || 1;
  }

  function hasAffordableNewWeapon() {
    return CB.weapons.list.some((w) => !save.unlockedWeapons.includes(w.id) && save.shards >= w.price);
  }

  function applyTranslations() {
    const t = CB.i18n.t;
    const langUpper = CB.i18n.getLang().toUpperCase();

    el.btnLangHud.textContent = langUpper;
    el.btnLangMenu.textContent = langUpper;

    el.hudBossTag.textContent = t('bossTag');
    el.lblModeCampaign.textContent = t('modeCampaign');
    el.lblModeRecords.textContent = t('modeRecords');
    el.lblBestScore.textContent = t('bestScore');
    el.btnPlayRecords.textContent = t('playRecords');
    el.btnArmoryText.textContent = t('armory');
    el.menuControlsHint.textContent = t('controlsHint');

    el.armoryTitle.textContent = t('armoryTitle');
    el.armorySub.textContent = t('armorySub');
    el.tabAll.textContent = t('tabAll');
    el.tabBlade.textContent = t('tabBlade');
    el.tabLaser.textContent = t('tabLaser');

    el.goTitle.textContent = t('gameOver');
    el.goLblScore.textContent = t('score');
    el.goLblShards.textContent = t('earnedShards');
    el.goNewBest.textContent = t('newBest');
    el.btnReviveText.textContent = t('revive');
    el.reviveCostVal.textContent = String(REVIVE_COST);
    el.btnGoArmory.textContent = t('armory');
    el.btnGoMenu.textContent = t('menu');

    el.vicTitle.textContent = t('victoryTitle');
    el.vicDesc.textContent = t('victoryDesc');
    el.vicLblWins.textContent = 'WINS';
    el.vicLblScore.textContent = t('score');
    el.vicLblShards.textContent = t('earnedShards');
    el.btnVicArmory.textContent = t('armory');
    el.btnVicMenu.textContent = t('menu');

    el.bossBannerKicker.textContent = t('bossWarning');

    refreshStatsUI();
    renderMenuWeaponPreview();
    if (!el.overlayArmory.classList.contains('hidden')) renderArmoryGrid();
  }

  function refreshStatsUI() {
    const t = CB.i18n.t;
    const selTier = save.selectedTier || 1;
    const meta = CB.levels.getTierMeta(selTier);

    if (engine && engine.state === 'menu') {
      applyTheme(meta.theme);
    }

    el.hudShardsVal.textContent = String(save.shards);
    el.menuShardsVal.textContent = String(save.shards);
    el.armoryShardsVal.textContent = String(save.shards);

    el.menuWinsVal.textContent = String(save.campaignWins);
    el.menuBestScore.textContent = String(save.bestRecordScore);
    el.recordsSubInfo.innerHTML = t('recordsSub', { wave: '<strong>' + save.bestRecordWave + '</strong>' });

    el.tierNameVal.textContent = getTierTitle(selTier);
    el.tierMechanicTag.textContent = getTierMechanicSummary(selTier);
    el.btnTierPrev.disabled = selTier <= 1;
    el.btnTierNext.disabled = selTier >= (save.highestUnlockedTier || 1);

    const cp = getActiveCheckpoint(selTier);
    el.campaignCpInfo.textContent = t('checkpointInfo', { cp, max: meta.maxStages });
    el.btnPlayCampaign.textContent = cp > 1 ? t('playCampaignResume', { cp }) : t('playCampaign');

    if (hasAffordableNewWeapon()) el.armoryBadge.classList.remove('hidden');
    else el.armoryBadge.classList.add('hidden');

    const icon = save.muted ? '🔇' : '🔊';
    el.soundIcon.textContent = icon;
    el.soundIconMenu.textContent = icon;
  }

  function renderMenuWeaponPreview() {
    const w = CB.weapons.getById(save.equippedWeapon);
    el.menuEquippedName.textContent = CB.weapons.getName(w, CB.i18n.getLang());
    const c = el.menuWeaponPreview;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(c.width * 0.5, c.height * 0.5);
    ctx.rotate(-0.32);
    CB.weapons.drawWeapon(ctx, w, 92, w.type === 'laser');
    ctx.restore();
  }

  function renderAmmoRack(total, left, isLaser) {
    el.ammoRack.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const pip = document.createElement('div');
      pip.className = 'ammo-pip' + (isLaser ? ' laser' : '') + (i >= left ? ' used' : '');
      el.ammoRack.appendChild(pip);
    }
  }

  function showToast(text, durationMs) {
    if (toastTimer) clearTimeout(toastTimer);
    el.stageToastText.textContent = text;
    el.stageToast.classList.remove('hidden');
    toastTimer = setTimeout(() => el.stageToast.classList.add('hidden'), durationMs || 1000);
  }

  function openMenu() {
    el.hud.classList.add('hidden');
    el.ammoRack.classList.add('hidden');
    el.bossBanner.classList.add('hidden');
    el.overlayArmory.classList.add('hidden');
    el.overlayGameover.classList.add('hidden');
    el.overlayVictory.classList.add('hidden');
    el.overlayMenu.classList.remove('hidden');
    const selTier = save.selectedTier || 1;
    applyTheme(CB.levels.getTierMeta(selTier).theme);
    engine.setMenuBackground(selTier);
    refreshStatsUI();
    renderMenuWeaponPreview();
  }

  function startCampaign(overrideTier) {
    const tierNum = overrideTier || save.selectedTier || 1;
    save.selectedTier = tierNum;
    persistSave();
    const meta = CB.levels.getTierMeta(tierNum);
    const cp = getActiveCheckpoint(tierNum);

    applyTheme(meta.theme);
    el.overlayMenu.classList.add('hidden');
    el.overlayArmory.classList.add('hidden');
    el.overlayGameover.classList.add('hidden');
    el.overlayVictory.classList.add('hidden');
    el.hud.classList.remove('hidden');
    el.ammoRack.classList.remove('hidden');
    engine.setWeapon(CB.weapons.getById(save.equippedWeapon));
    engine.startRun({ mode: 'campaign', tier: tierNum, startStage: cp });
  }

  function startRecords() {
    applyTheme('theme-records');
    el.overlayMenu.classList.add('hidden');
    el.overlayArmory.classList.add('hidden');
    el.overlayGameover.classList.add('hidden');
    el.overlayVictory.classList.add('hidden');
    el.hud.classList.remove('hidden');
    el.ammoRack.classList.remove('hidden');
    engine.setWeapon(CB.weapons.getById(save.equippedWeapon));
    engine.startRun({ mode: 'records', tier: 1, startStage: 1 });
  }

  function openArmory(returnTo) {
    armoryReturnTarget = returnTo || 'menu';
    el.overlayMenu.classList.add('hidden');
    el.overlayGameover.classList.add('hidden');
    el.overlayVictory.classList.add('hidden');
    el.overlayArmory.classList.remove('hidden');
    refreshStatsUI();
    renderArmoryGrid();
  }

  function closeArmory() {
    el.overlayArmory.classList.add('hidden');
    if (armoryReturnTarget === 'gameover') el.overlayGameover.classList.remove('hidden');
    else if (armoryReturnTarget === 'victory') el.overlayVictory.classList.remove('hidden');
    else openMenu();
  }

  function renderArmoryGrid() {
    const lang = CB.i18n.getLang();
    const t = CB.i18n.t;
    el.armoryGrid.innerHTML = '';

    const items = CB.weapons.list.filter((w) => currentFilter === 'all' || w.type === currentFilter);
    items.forEach((w) => {
      const unlocked = save.unlockedWeapons.includes(w.id);
      const equipped = save.equippedWeapon === w.id;
      const canAfford = save.shards >= w.price;

      const tile = document.createElement('div');
      tile.className = 'weapon-tile' + (equipped ? ' equipped' : '');

      const mini = document.createElement('canvas');
      mini.width = 96; mini.height = 96; mini.className = 'weapon-canvas-icon';
      const mctx = mini.getContext('2d');
      mctx.save(); mctx.translate(48, 48); mctx.rotate(-0.35);
      CB.weapons.drawWeapon(mctx, w, 72, w.type === 'laser');
      mctx.restore();

      const nameEl = document.createElement('div');
      nameEl.className = 'weapon-name';
      nameEl.textContent = CB.weapons.getName(w, lang);

      const typeEl = document.createElement('div');
      typeEl.className = 'weapon-type-pill' + (w.type === 'laser' ? ' laser' : '');
      typeEl.textContent = w.type === 'laser' ? t('typeLaser') : t('typeBlade');

      const actionEl = document.createElement('div');
      if (equipped) { actionEl.className = 'weapon-action active-eq'; actionEl.textContent = t('equipped'); }
      else if (unlocked) { actionEl.className = 'weapon-action owned'; actionEl.textContent = t('equip'); }
      else { actionEl.className = 'weapon-action' + (canAfford ? '' : ' cant-afford'); actionEl.textContent = '◆ ' + w.price; }

      tile.appendChild(mini);
      tile.appendChild(nameEl);
      tile.appendChild(typeEl);
      tile.appendChild(actionEl);

      tile.addEventListener('click', () => {
        if (equipped) return;
        if (unlocked) {
          save.equippedWeapon = w.id;
          persistSave();
          engine.setWeapon(w);
          CB.audio.uiClick();
          renderArmoryGrid();
          renderMenuWeaponPreview();
        } else if (save.shards >= w.price) {
          save.shards -= w.price;
          save.unlockedWeapons.push(w.id);
          save.equippedWeapon = w.id;
          persistSave();
          engine.setWeapon(w);
          CB.audio.unlockWeapon();
          refreshStatsUI();
          renderArmoryGrid();
          renderMenuWeaponPreview();
        }
      });

      el.armoryGrid.appendChild(tile);
    });
  }

  function toggleLang() {
    const next = CB.i18n.getLang() === 'pl' ? 'en' : 'pl';
    CB.i18n.setLang(next);
    save.lang = next;
    persistSave();
    CB.audio.uiClick();
    applyTranslations();
  }

  function toggleMute() {
    save.muted = !save.muted;
    CB.audio.setMuted(save.muted);
    persistSave();
    refreshStatsUI();
    if (!save.muted) CB.audio.uiClick();
  }

  let nextTierToPlay = 1;

  function init() {
    CB.audio.setMuted(save.muted);
    CB.i18n.setLang(save.lang || 'pl');

    engine = new CB.GameEngine(el.canvas, {
      onHudUpdate(hud) {
        const t = CB.i18n.t;
        if (hud.mode === 'campaign') {
          const meta = CB.levels.getTierMeta(hud.tier);
          el.hudStageLabel.textContent = t('stage');
          el.hudStageVal.textContent = hud.stage + '/' + meta.maxStages;
          el.hudTierBadge.classList.remove('hidden');
          el.hudTierBadge.textContent = getTierShortBadge(hud.tier);
        } else {
          el.hudStageLabel.textContent = t('wave');
          el.hudStageVal.textContent = hud.stage + ' ∞';
          el.hudTierBadge.classList.remove('hidden');
          el.hudTierBadge.textContent = 'ENDLESS';
          if (hud.stage > save.bestRecordWave) {
            save.bestRecordWave = hud.stage;
            persistSave();
          }
        }

        el.hudScoreVal.textContent = String(hud.score);
        if (hud.isBoss) el.hudBossTag.classList.remove('hidden');
        else el.hudBossTag.classList.add('hidden');
        renderAmmoRack(hud.knivesTotal, hud.knivesLeft, hud.isLaser);
      },
      onEarnShards(amount) {
        save.shards += amount;
        persistSave();
        refreshStatsUI();
      },
      onBossIntro(cfg) {
        el.bossBannerKicker.textContent = CB.i18n.t('bossWarning');
        el.bossBannerName.textContent = CB.i18n.t(cfg.bossNameKey);
        el.bossBannerHint.textContent = CB.i18n.t(cfg.bossHintKey);
        el.bossBanner.classList.remove('hidden');
      },
      onBossIntroDone() {
        el.bossBanner.classList.add('hidden');
      },
      onStageClear() {
        showToast(CB.i18n.t('coreShattered'), 820);
      },
      onBossDefeated(reward, stage, mode, tierNum) {
        if (mode === 'campaign') {
          const meta = CB.levels.getTierMeta(tierNum);
          if (stage < meta.maxStages) {
            const nextCp = stage + 1;
            save.checkpoints[String(tierNum)] = nextCp;
            persistSave();
            refreshStatsUI();
            showToast(CB.i18n.t('checkpointSaved', { cp: nextCp }), 1400);
            return;
          }
        }
        showToast(CB.i18n.t('bossDefeatedToast', { reward }), 1300);
      },
      onCampaignWin(summary) {
        const t = CB.i18n.t;
        const clearedTier = summary.tier;
        const meta = CB.levels.getTierMeta(clearedTier);

        save.campaignWins += 1;
        save.checkpoints[String(clearedTier)] = 1;

        const nextTier = clearedTier + 1;
        let unlockedNew = false;
        if (nextTier > (save.highestUnlockedTier || 1)) {
          save.highestUnlockedTier = nextTier;
          save.checkpoints[String(nextTier)] = 1;
          unlockedNew = true;
        }
        save.selectedTier = nextTier;
        nextTierToPlay = nextTier;

        persistSave();
        refreshStatsUI();

        el.vicKicker.textContent = t('victoryKicker', { tier: getTierTitle(clearedTier), max: meta.maxStages });
        el.vicValWins.textContent = String(save.campaignWins);
        el.vicValScore.textContent = String(summary.score);
        el.vicValShards.textContent = '+' + summary.runShards;
        el.vicRewardPill.textContent = t('victoryReward', { reward: summary.victoryReward });

        const nextTitle = getTierTitle(nextTier);
        if (unlockedNew) {
          el.vicUnlockPill.textContent = t('unlockedNextTier', { tier: nextTitle });
          el.vicUnlockPill.classList.remove('hidden');
        } else {
          el.vicUnlockPill.classList.add('hidden');
        }
        el.btnVicNextTier.textContent = t('vicNextTierBtn', { tier: nextTitle });

        el.overlayVictory.classList.remove('hidden');
      },
      onGameOver(summary) {
        const t = CB.i18n.t;
        let isNewBest = false;

        if (summary.mode === 'records') {
          if (summary.score > save.bestRecordScore) {
            save.bestRecordScore = summary.score;
            isNewBest = true;
          }
          if (summary.stage > save.bestRecordWave) {
            save.bestRecordWave = summary.stage;
          }
        }
        persistSave();
        refreshStatsUI();

        el.goReason.textContent = t(summary.reasonKey);
        el.goLblStage.textContent = summary.mode === 'campaign' ? t('stage') : t('wave');
        el.goValScore.textContent = String(summary.score);
        el.goValStage.textContent = String(summary.stage);
        el.goValShards.textContent = '+' + summary.runShards;

        if (summary.mode === 'campaign') {
          const cp = getActiveCheckpoint(summary.tier);
          el.goCpNotice.textContent = t('cpSavedNotice', { cp });
          el.goCpNotice.classList.remove('hidden');
          el.btnRetry.textContent = cp > 1 ? t('retryCheckpoint', { cp }) : t('retry');
        } else {
          el.goCpNotice.classList.add('hidden');
          el.btnRetry.textContent = t('retry');
        }

        if (isNewBest && summary.score > 0) el.goNewBest.classList.remove('hidden');
        else el.goNewBest.classList.add('hidden');

        if (summary.canRevive) {
          el.btnRevive.classList.remove('hidden');
          el.btnRevive.disabled = save.shards < REVIVE_COST;
        } else {
          el.btnRevive.classList.add('hidden');
        }

        el.overlayGameover.classList.remove('hidden');
      }
    });

    engine.setWeapon(CB.weapons.getById(save.equippedWeapon));
    engine.setMenuBackground(save.selectedTier || 1);
    engine.startLoop();

    applyTranslations();

    el.overlayMenu.classList.add('hidden');
    el.overlayLang.classList.remove('hidden');

    window.addEventListener('resize', () => engine.resize());

    el.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      engine.triggerThrow();
    });

    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Space' || e.code === 'ArrowUp') && engine.state === 'playing') {
        e.preventDefault();
        engine.triggerThrow();
      }
    });

    document.querySelectorAll('.lang-pick').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.getAttribute('data-lang');
        save.lang = picked;
        CB.i18n.setLang(picked);
        persistSave();
        CB.audio.uiClick();
        el.overlayLang.classList.add('hidden');
        applyTranslations();
        openMenu();
      });
    });

    el.btnTierPrev.addEventListener('click', () => {
      if ((save.selectedTier || 1) <= 1) return;
      save.selectedTier -= 1;
      persistSave();
      CB.audio.uiClick();
      engine.setMenuBackground(save.selectedTier);
      refreshStatsUI();
    });

    el.btnTierNext.addEventListener('click', () => {
      if ((save.selectedTier || 1) >= (save.highestUnlockedTier || 1)) return;
      save.selectedTier += 1;
      persistSave();
      CB.audio.uiClick();
      engine.setMenuBackground(save.selectedTier);
      refreshStatsUI();
    });

    el.btnPlayCampaign.addEventListener('click', () => { CB.audio.uiClick(); startCampaign(); });
    el.btnPlayRecords.addEventListener('click', () => { CB.audio.uiClick(); startRecords(); });

    el.btnArmory.addEventListener('click', () => { CB.audio.uiClick(); openArmory('menu'); });
    el.btnArmoryClose.addEventListener('click', () => { CB.audio.uiClick(); closeArmory(); });

    document.querySelectorAll('.tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        tab.classList.add('active');
        currentFilter = tab.getAttribute('data-filter');
        CB.audio.uiClick();
        renderArmoryGrid();
      });
    });

    el.btnHome.addEventListener('click', () => { CB.audio.uiClick(); openMenu(); });
    el.btnSound.addEventListener('click', toggleMute);
    el.btnSoundMenu.addEventListener('click', toggleMute);
    el.btnLangHud.addEventListener('click', toggleLang);
    el.btnLangMenu.addEventListener('click', toggleLang);

    el.btnRevive.addEventListener('click', () => {
      if (save.shards < REVIVE_COST) return;
      save.shards -= REVIVE_COST;
      persistSave();
      refreshStatsUI();
      CB.audio.uiClick();
      el.overlayGameover.classList.add('hidden');
      engine.reviveCurrentStage();
    });

    el.btnRetry.addEventListener('click', () => {
      CB.audio.uiClick();
      if (engine.mode === 'campaign') startCampaign(engine.tier);
      else startRecords();
    });

    el.btnGoArmory.addEventListener('click', () => { CB.audio.uiClick(); openArmory('gameover'); });
    el.btnGoMenu.addEventListener('click', () => { CB.audio.uiClick(); openMenu(); });

    el.btnVicNextTier.addEventListener('click', () => { CB.audio.uiClick(); startCampaign(nextTierToPlay); });
    el.btnVicArmory.addEventListener('click', () => { CB.audio.uiClick(); openArmory('victory'); });
    el.btnVicMenu.addEventListener('click', () => { CB.audio.uiClick(); openMenu(); });
  }

  init();
})(window.CoreBreaker);
