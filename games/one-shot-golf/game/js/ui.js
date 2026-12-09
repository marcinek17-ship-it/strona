(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  const OBSTACLE_GUIDE_ITEMS = [
    { type: 'wall',    mechanic: 'walls',        titleKey: 'obs_wall_title',    descKey: 'obs_wall_desc' },
    { type: 'angled',  mechanic: 'angledWalls',  titleKey: 'obs_angled_title',  descKey: 'obs_angled_desc' },
    { type: 'water',   mechanic: 'water',        titleKey: 'obs_water_title',   descKey: 'obs_water_desc' },
    { type: 'sand',    mechanic: 'sand',         titleKey: 'obs_sand_title',    descKey: 'obs_sand_desc' },
    { type: 'ice',     mechanic: 'ice',          titleKey: 'obs_ice_title',     descKey: 'obs_ice_desc' },
    { type: 'moving',  mechanic: 'movingGates',  titleKey: 'obs_moving_title',  descKey: 'obs_moving_desc' },
    { type: 'portal',  mechanic: 'portals',      titleKey: 'obs_portal_title',  descKey: 'obs_portal_desc' },
    { type: 'bumper',  mechanic: 'bumpers',      titleKey: 'obs_bumper_title',  descKey: 'obs_bumper_desc' },
    { type: 'boost',   mechanic: 'boostZones',   titleKey: 'obs_boost_title',   descKey: 'obs_boost_desc' },
    { type: 'spinner', mechanic: 'spinners',     titleKey: 'obs_spinner_title', descKey: 'obs_spinner_desc' },
    { type: 'button',  mechanic: 'buttonsGates', titleKey: 'obs_button_title',  descKey: 'obs_button_desc' }
  ];

  let els = {};
  let handlers = {};
  let previewBallId = 'classic';
  let activeModal = null;
  let guideCanvases = [];
  let ballItemCanvases = [];
  let modalAnimTime = 0;
  let campaignPage=0;
  let currentMode='campaign';

  function $(id) {
    return document.getElementById(id);
  }

  function bindClick(el, fn) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (NS.Audio) {
        NS.Audio.unlock();
        NS.Audio.playClick();
      }
      fn(e);
    });
  }

  function init(callbacks) {
    handlers = callbacks || {};

    els = {
      hud: $('hud'),
      hudScore: $('hudScore'),
      hudBest: $('hudBest'),
      hudHole: $('hudHole'),
      hudGems: $('hudGems'),
      hudLives: $('hudLives'),
      pauseBtn: $('pauseBtn'),
      tutorialBanner: $('tutorialBanner'),
      lifeToast: $('lifeToast'),
      powerPill: $('powerPill'),
      powerFill: $('powerFill'),
      powerPct: $('powerPct'),

      menuOverlay: $('menuOverlay'),
      menuBestVal: $('menuBestVal'),
      menuGemsVal: $('menuGemsVal'),
      btnPlay: $('btnPlay'),
      btnCampaign: $('btnCampaign'), campaignModal: $('campaignModal'), campaignGrid: $('campaignGrid'), campaignProgress: $('campaignProgress'), campaignContinue: $('campaignContinue'), campaignPrev: $('campaignPrev'), campaignNext: $('campaignNext'), campaignPage: $('campaignPage'), hudMode: $('hudMode'), hudRecord: $('hudRecord'),
      btnMenuBalls: $('btnMenuBalls'),
      btnMenuGuide: $('btnMenuGuide'),
      btnMenuStats: $('btnMenuStats'),
      btnMenuSettings: $('btnMenuSettings'),

      pauseOverlay: $('pauseOverlay'),
      btnResume: $('btnResume'),
      btnPauseRestart: $('btnPauseRestart'),
      btnPauseSettings: $('btnPauseSettings'),
      btnPauseMenu: $('btnPauseMenu'),

      gameOverOverlay: $('gameOverOverlay'),
      goReason: $('goReason'),
      goScore: $('goScore'),
      goBest: $('goBest'),
      goHole: $('goHole'),
      goGems: $('goGems'),
      btnRetryAd: $('btnRetryAd'),
      btnGameOverRestart: $('btnGameOverRestart'),
      btnGameOverBalls: $('btnGameOverBalls'),
      btnGameOverMenu: $('btnGameOverMenu'),

      modalBackdrop: $('modalBackdrop'),
      ballsModal: $('ballsModal'),
      ballsGrid: $('ballsGrid'),
      ballPreviewCanvas: $('ballPreviewCanvas'),
      ballPreviewName: $('ballPreviewName'),
      ballPreviewAction: $('ballPreviewAction'),
      ballsGemsVal: $('ballsGemsVal'),
      ballsMessage: $('ballsMessage'),

      guideModal: $('guideModal'),
      guideList: $('guideList'),

      statsModal: $('statsModal'),
      statsGrid: $('statsGrid'),

      settingsModal: $('settingsModal'),
      languageOverlay: $('languageOverlay'),
      firstLangPl: $('firstLangPl'), firstLangEn: $('firstLangEn'),
      btnLangPl: $('btnLangPl'),
      btnLangEn: $('btnLangEn'),
      btnToggleSound: $('btnToggleSound'),
      btnToggleAim: $('btnToggleAim')
    };

    bindClick(els.btnPlay, () => handlers.onStartGame && handlers.onStartGame());
    bindClick(els.btnCampaign,()=>openModal('campaign'));
    bindClick(els.campaignContinue,()=>handlers.onStartCampaign&&handlers.onStartCampaign(NS.Storage.getData().campaignSelected));
    bindClick(els.campaignPrev,()=>{campaignPage=Math.max(0,campaignPage-1);renderCampaign();});
    bindClick(els.campaignNext,()=>{campaignPage=Math.min(9,campaignPage+1);renderCampaign();});
    bindClick(els.btnMenuBalls, () => openModal('balls'));
    bindClick(els.btnMenuGuide, () => openModal('guide'));
    bindClick(els.btnMenuStats, () => openModal('stats'));
    bindClick(els.btnMenuSettings, () => openModal('settings'));

    bindClick(els.pauseBtn, () => handlers.onTogglePause && handlers.onTogglePause());
    bindClick(els.btnResume, () => handlers.onResume && handlers.onResume());
    bindClick(els.btnPauseRestart, () => handlers.onRestart && handlers.onRestart());
    bindClick(els.btnPauseSettings, () => openModal('settings'));
    bindClick(els.btnPauseMenu, () => handlers.onReturnMenu && handlers.onReturnMenu());

    bindClick(els.btnRetryAd, () => handlers.onRetryWithAd && handlers.onRetryWithAd());
    bindClick(els.btnGameOverRestart, () => handlers.onRestart && handlers.onRestart());
    bindClick(els.btnGameOverBalls, () => openModal('balls'));
    bindClick(els.btnGameOverMenu, () => handlers.onReturnMenu && handlers.onReturnMenu());

    bindClick(els.ballPreviewAction, handleBallActionClick);

    const firstLanguage = (lang) => { setLanguage(lang); els.languageOverlay.classList.add('hidden'); if(els.menuOverlay) els.menuOverlay.inert=false; };
    bindClick(els.firstLangPl, () => firstLanguage('pl'));
    bindClick(els.firstLangEn, () => firstLanguage('en'));
    if (els.languageOverlay) { const chosen=NS.Storage.getData().languageChosen; els.languageOverlay.classList.toggle('hidden', chosen); if(els.menuOverlay) els.menuOverlay.inert=!chosen; }
    bindClick(els.btnLangPl, () => setLanguage('pl'));
    bindClick(els.btnLangEn, () => setLanguage('en'));
    bindClick(els.btnToggleSound, toggleSound);
    bindClick(els.btnToggleAim, toggleAimGuide);

    const closeBtns = document.querySelectorAll('[data-close-modal]');
    for (let i = 0; i < closeBtns.length; i++) {
      bindClick(closeBtns[i], closeModal);
    }

    if (els.modalBackdrop) {
      els.modalBackdrop.addEventListener('pointerdown', (e) => e.stopPropagation());
      els.modalBackdrop.addEventListener('click', (e) => {
        if (e.target === els.modalBackdrop) closeModal();
      });
    }

    NS.I18n.onChange(() => {
      NS.I18n.applyToDOM();
      refreshDynamicTexts();
    });

    buildGuideList();
    NS.I18n.applyToDOM();
    syncFromStorage();
    updateLives(NS.CONFIG.MAX_LIVES, NS.CONFIG.MAX_LIVES, null, false);
  }

  function setLanguage(lang) {
    NS.Storage.setLanguage(lang);
    NS.I18n.setLang(lang);
    updateSettingsUI();
  }

  function toggleSound() {
    const save = NS.Storage.getData();
    const next = !save.settings.sound;
    NS.Storage.setSetting('sound', next);
    NS.Audio.setEnabled(next);
    updateSettingsUI();
  }

  function toggleAimGuide() {
    const save = NS.Storage.getData();
    const next = !save.settings.aimGuide;
    NS.Storage.setSetting('aimGuide', next);
    updateSettingsUI();
    if (handlers.onSettingsChanged) handlers.onSettingsChanged();
  }

  function syncFromStorage() {
    const save = NS.Storage.getData();
    previewBallId = save.selectedBall || 'classic';
    if (els.hudBest) els.hudBest.textContent = String(save.bestScore);
    if (els.hudGems) els.hudGems.textContent = String(save.gems);
    if (els.menuBestVal) els.menuBestVal.textContent = String(save.bestScore);
    if (els.menuGemsVal) els.menuGemsVal.textContent = String(save.gems);
    if (els.ballsGemsVal) els.ballsGemsVal.textContent = String(save.gems);
    updateSettingsUI();
    if(els.btnCampaign)els.btnCampaign.textContent=NS.I18n.t('campaign')+' · '+save.campaignCompleted+'/200';
  }

  function updateHUD(score, best, hole, gems) {
    if (els.hudScore) els.hudScore.textContent = currentMode==='campaign'?String(hole)+'/200':String(score);
    if (els.hudBest) els.hudBest.textContent = String(best);
    if (els.hudHole) els.hudHole.textContent = String(hole);
    if (els.hudGems) els.hudGems.textContent = String(gems);
  }

  /**
   * Renders the 3 heart icons in the HUD with optional subtle loss/gain animations.
   * animType: 'loss' | 'gain' | null
   */
  function updateMode(mode){
    currentMode=mode;
    if(els.hudMode)els.hudMode.textContent=NS.I18n.t(mode==='record'?'recordMode':'campaign');
    if(els.hudRecord)els.hudRecord.classList.toggle('hidden',mode==='campaign');
    if(els.hudLives)els.hudLives.classList.toggle('hidden',mode==='campaign');
    if(els.btnPauseRestart){els.btnPauseRestart.setAttribute('data-i18n',mode==='campaign'?'retryHole':'restart');els.btnPauseRestart.textContent=NS.I18n.t(mode==='campaign'?'retryHole':'restart');}
  }
  function updateLives(lives, maxLives, animType, isInfinite) {
    if (!els.hudLives) return;
    const total = maxLives || NS.CONFIG.MAX_LIVES || 3;
    const hearts = els.hudLives.querySelectorAll('.heart-icon');
    els.hudLives.classList.toggle('lives-infinite', Boolean(isInfinite));

    for (let i = 0; i < hearts.length && i < total; i++) {
      const h = hearts[i];
      const active = isInfinite || i < lives;
      h.classList.toggle('active', active);
      h.classList.toggle('lost', !active);
      h.classList.remove('anim-loss', 'anim-gain');

      if (animType === 'loss' && i === lives) {
        // Trigger reflow for CSS animation replay
        void h.offsetWidth;
        h.classList.add('anim-loss');
      } else if (animType === 'gain' && i === lives - 1) {
        void h.offsetWidth;
        h.classList.add('anim-gain');
      }
    }
  }

  let toastTimer = null;
  function showLifeToast(text, kind) {
    if (!els.lifeToast) return;
    if (toastTimer) clearTimeout(toastTimer);
    els.lifeToast.textContent = text;
    els.lifeToast.className = `life-toast ${kind || 'gain'}`;
    els.lifeToast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      if (els.lifeToast) els.lifeToast.classList.add('hidden');
    }, 1500);
  }

  function setTutorial(tutorialKey) {
    if (!els.tutorialBanner) return;
    if (!tutorialKey) {
      els.tutorialBanner.classList.add('hidden');
      els.tutorialBanner.removeAttribute('data-tut-key');
      return;
    }
    els.tutorialBanner.setAttribute('data-tut-key', tutorialKey);
    els.tutorialBanner.textContent = NS.I18n.t(tutorialKey);
    els.tutorialBanner.classList.remove('hidden');
  }

  function updatePowerIndicator(active, power) {
    if (!els.powerPill) return;
    if (!active || power <= 0) {
      els.powerPill.classList.add('hidden');
      return;
    }
    const pct = Math.round(power * 100);
    const col = NS.Renderer.powerColor(power);
    els.powerPill.classList.remove('hidden');
    els.powerFill.style.width = `${pct}%`;
    els.powerFill.style.backgroundColor = col;
    els.powerPct.textContent = `${pct}%`;
    els.powerPct.style.color = col;
  }

  function setScreen(screen) {
    if(document.body)document.body.classList.toggle('course-active',screen!=='menu');
    if (els.menuOverlay) els.menuOverlay.classList.toggle('hidden', screen !== 'menu');
    if (els.hud) els.hud.classList.toggle('hidden', screen === 'menu');
    if (els.pauseOverlay) els.pauseOverlay.classList.toggle('hidden', screen !== 'paused');
    if (els.gameOverOverlay) els.gameOverOverlay.classList.toggle('hidden', screen !== 'gameover');

    if (screen !== 'playing') {
      updatePowerIndicator(false, 0);
    }
    if (screen === 'menu') {
      syncFromStorage();
    }
  }

  function showGameOver(info) {
    setScreen('gameover');
    const reasonKey = info.reason === 'water'
      ? 'waterSplash'
      : (info.reason === 'timeout' ? 'timeoutMiss' : 'missedShot');

    if (els.goReason) {
      els.goReason.setAttribute('data-i18n', reasonKey);
      els.goReason.textContent = NS.I18n.t(reasonKey);
    }
    if (els.goScore) els.goScore.textContent = String(info.score);
    if (els.goBest) els.goBest.textContent = String(info.bestScore);
    if (els.goHole) els.goHole.textContent = String(info.holeNumber);
    if (els.goGems) els.goGems.textContent = `+${info.runGems}`;

    const canRetry = Boolean(info.canRetryWithAd && NS.Ads && NS.Ads.isRewardedAvailable());
    if (els.btnRetryAd) {
      els.btnRetryAd.classList.toggle('hidden', !canRetry);
    }
  }

  function openModal(name) {
    activeModal = name;
    if (els.modalBackdrop) els.modalBackdrop.classList.remove('hidden');
    if (els.campaignModal) els.campaignModal.classList.toggle('hidden',name!=='campaign');
    if (els.ballsModal) els.ballsModal.classList.toggle('hidden', name !== 'balls');
    if (els.guideModal) els.guideModal.classList.toggle('hidden', name !== 'guide');
    if (els.statsModal) els.statsModal.classList.toggle('hidden', name !== 'stats');
    if (els.settingsModal) els.settingsModal.classList.toggle('hidden', name !== 'settings');

    if(name==='campaign'){campaignPage=Math.floor((NS.Storage.getData().campaignSelected-1)/20);renderCampaign();}
    else if (name === 'balls') {
      const save = NS.Storage.getData();
      previewBallId = save.selectedBall || 'classic';
      if (els.ballsMessage) els.ballsMessage.textContent = '';
      renderBallsModal();
    } else if (name === 'guide') {
      buildGuideList();
      animateModalCanvases(modalAnimTime);
    } else if (name === 'stats') {
      renderStatsModal();
    } else if (name === 'settings') {
      updateSettingsUI();
    }
  }

  function closeModal() {
    activeModal = null;
    if (els.modalBackdrop) els.modalBackdrop.classList.add('hidden');
    if(els.campaignModal)els.campaignModal.classList.add('hidden');
    if (els.ballsModal) els.ballsModal.classList.add('hidden');
    if (els.guideModal) els.guideModal.classList.add('hidden');
    if (els.statsModal) els.statsModal.classList.add('hidden');
    if (els.settingsModal) els.settingsModal.classList.add('hidden');
  }

  function isModalOpen() {
    return activeModal !== null;
  }

  function renderCampaign(){
    const save=NS.Storage.getData(),t=NS.I18n.t;
    if(!els.campaignGrid)return;
    els.campaignProgress.textContent=save.campaignCompleted+'/200 · '+t('campaignCleared');
    els.campaignContinue.textContent=t('campaignContinue')+' '+save.campaignSelected;
    els.campaignPage.textContent=(campaignPage*20+1)+'–'+(campaignPage*20+20);
    els.campaignPrev.disabled=campaignPage===0;els.campaignNext.disabled=campaignPage===9;
    els.campaignGrid.innerHTML='';
    for(let n=campaignPage*20+1;n<=campaignPage*20+20;n++){
      const b=document.createElement('button');b.type='button';
      b.className='campaign-hole'+(n<=save.campaignCompleted?' cleared':'')+(n===save.campaignSelected?' selected-hole':'');
      b.textContent=(n<=save.campaignCompleted?'✓ ':'')+n;b.disabled=n>save.campaignNext;
      bindClick(b,()=>handlers.onStartCampaign&&handlers.onStartCampaign(n));els.campaignGrid.appendChild(b);
    }
  }
  function renderBallsModal() {
    if (!els.ballsGrid) return;
    const save = NS.Storage.getData();
    const t = NS.I18n.t;
    if (els.ballsGemsVal) els.ballsGemsVal.textContent = String(save.gems);

    els.ballsGrid.innerHTML = '';
    ballItemCanvases = [];

    for (let i = 0; i < NS.CONFIG.BALLS.length; i++) {
      const b = NS.CONFIG.BALLS[i];
      const unlocked = save.unlockedBalls.includes(b.id);
      const equipped = save.selectedBall === b.id;
      const inspecting = previewBallId === b.id;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ball-card${equipped ? ' equipped' : ''}${inspecting ? ' inspecting' : ''}${!unlocked ? ' locked' : ''}`;

      const cv = document.createElement('canvas');
      cv.width = 56;
      cv.height = 56;
      cv.className = 'ball-thumb';
      ballItemCanvases.push({ canvas: cv, id: b.id });

      const nameEl = document.createElement('div');
      nameEl.className = 'ball-card-name';
      nameEl.textContent = t(`ball_${b.id}`);

      const statusEl = document.createElement('div');
      statusEl.className = 'ball-card-status';
      if (equipped) {
        statusEl.textContent = t('selected');
      } else if (unlocked) {
        statusEl.textContent = t('select');
      } else {
        statusEl.textContent = `${b.cost}`;
        statusEl.classList.add('price-tag');
      }

      card.appendChild(cv);
      card.appendChild(nameEl);
      card.appendChild(statusEl);

      bindClick(card, () => {
        previewBallId = b.id;
        if (els.ballsMessage) els.ballsMessage.textContent = '';
        if (unlocked) {
          NS.Storage.selectBall(b.id);
          if (handlers.onBallChanged) handlers.onBallChanged(b.id);
        }
        renderBallsModal();
      });

      els.ballsGrid.appendChild(card);
    }

    updateBallPreviewBox();
    animateModalCanvases(modalAnimTime);
  }

  function updateBallPreviewBox() {
    const save = NS.Storage.getData();
    const t = NS.I18n.t;
    const cfg = NS.CONFIG.BALLS.find((b) => b.id === previewBallId) || NS.CONFIG.BALLS[0];
    const unlocked = save.unlockedBalls.includes(cfg.id);
    const equipped = save.selectedBall === cfg.id;

    if (els.ballPreviewName) els.ballPreviewName.textContent = t(`ball_${cfg.id}`);
    if (els.ballPreviewAction) {
      els.ballPreviewAction.disabled = equipped;
      if (equipped) {
        els.ballPreviewAction.textContent = t('selected');
        els.ballPreviewAction.className = 'btn btn-secondary btn-sm';
      } else if (unlocked) {
        els.ballPreviewAction.textContent = t('select');
        els.ballPreviewAction.className = 'btn btn-primary btn-sm';
      } else {
        els.ballPreviewAction.textContent = `${t('unlock')} (${cfg.cost})`;
        els.ballPreviewAction.className = save.gems >= cfg.cost ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm';
      }
    }
  }

  function handleBallActionClick() {
    const save = NS.Storage.getData();
    const t = NS.I18n.t;
    if (save.unlockedBalls.includes(previewBallId)) {
      NS.Storage.selectBall(previewBallId);
      if (handlers.onBallChanged) handlers.onBallChanged(previewBallId);
      renderBallsModal();
      return;
    }
    const res = NS.Storage.unlockBall(previewBallId);
    if (res.ok) {
      if (NS.Audio) NS.Audio.playUnlock();
      if (els.ballsMessage) {
        els.ballsMessage.textContent = t('unlocked');
        els.ballsMessage.className = 'modal-feedback ok';
      }
      if (handlers.onBallChanged) handlers.onBallChanged(previewBallId);
      syncFromStorage();
      renderBallsModal();
    } else {
      if (els.ballsMessage) {
        els.ballsMessage.textContent = t('notEnoughGems');
        els.ballsMessage.className = 'modal-feedback warn';
      }
    }
  }

  function buildGuideList() {
    if (!els.guideList) return;
    const t = NS.I18n.t;
    const save = NS.Storage.getData();
    const highestHole = Math.max(save.highestHole || 1,save.campaignNext||1);
    const unlocks = NS.CONFIG.MECHANIC_UNLOCKS || {};

    els.guideList.innerHTML = '';
    guideCanvases = [];

    for (let i = 0; i < OBSTACLE_GUIDE_ITEMS.length; i++) {
      const item = OBSTACLE_GUIDE_ITEMS[i];
      const unlockLvl = unlocks[item.mechanic] || 1;
      const isLocked = highestHole < unlockLvl;

      const row = document.createElement('div');
      row.className = `guide-item${isLocked ? ' guide-locked' : ''}`;

      const cv = document.createElement('canvas');
      cv.width = 76;
      cv.height = 56;
      cv.className = 'guide-icon';
      guideCanvases.push({ canvas: cv, type: item.type });

      const textWrap = document.createElement('div');
      textWrap.className = 'guide-text';

      const headRow = document.createElement('div');
      headRow.className = 'guide-item-head';

      const title = document.createElement('div');
      title.className = 'guide-item-title';
      title.textContent = t(item.titleKey);

      const badge = document.createElement('span');
      badge.className = `unlock-badge${isLocked ? ' locked' : ' unlocked'}`;
      if (isLocked) {
        badge.innerHTML =
          `<svg class="lock-svg" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">` +
          `<rect x="4" y="11" width="16" height="10" rx="2"></rect>` +
          `<path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>` +
          `<span>${t('levelPrefix')} ${unlockLvl}</span>`;
      } else {
        badge.textContent = `${t('levelPrefix')} ${unlockLvl}`;
      }

      headRow.appendChild(title);
      headRow.appendChild(badge);

      const desc = document.createElement('div');
      desc.className = 'guide-item-desc';
      desc.textContent = t(item.descKey);

      textWrap.appendChild(headRow);
      textWrap.appendChild(desc);
      row.appendChild(cv);
      row.appendChild(textWrap);
      els.guideList.appendChild(row);
    }
  }

  function renderStatsModal() {
    if (!els.statsGrid) return;
    const save = NS.Storage.getData();
    const t = NS.I18n.t;
    const rows = [
      { label: t('campaignCleared'), val: save.campaignCompleted+'/200' },
      { label: t('statsBestScore'),   val: save.bestScore },
      { label: t('statsHighestHole'), val: save.highestHole },
      { label: t('statsGamesPlayed'), val: save.gamesPlayed },
      { label: t('statsTotalSinks'),  val: save.totalSinks },
      { label: t('statsBankShots'),   val: save.totalBankShots },
      { label: t('statsGems'),        val: save.gems }
    ];
    els.statsGrid.innerHTML = '';
    for (let i = 0; i < rows.length; i++) {
      const card = document.createElement('div');
      card.className = 'stat-card';
      const v = document.createElement('div');
      v.className = 'stat-card-val';
      v.textContent = String(rows[i].val);
      const l = document.createElement('div');
      l.className = 'stat-card-label';
      l.textContent = rows[i].label;
      card.appendChild(v);
      card.appendChild(l);
      els.statsGrid.appendChild(card);
    }
  }

  function updateSettingsUI() {
    const save = NS.Storage.getData();
    const t = NS.I18n.t;
    const lang = NS.I18n.getLang();

    if (els.btnLangPl) els.btnLangPl.classList.toggle('active', lang === 'pl');
    if (els.btnLangEn) els.btnLangEn.classList.toggle('active', lang === 'en');

    if (els.btnToggleSound) {
      els.btnToggleSound.textContent = save.settings.sound ? t('soundOn') : t('soundOff');
      els.btnToggleSound.classList.toggle('active', save.settings.sound);
    }
    if (els.btnToggleAim) {
      els.btnToggleAim.textContent = save.settings.aimGuide ? t('aimGuideOn') : t('aimGuideOff');
      els.btnToggleAim.classList.toggle('active', save.settings.aimGuide);
    }
  }

  function refreshDynamicTexts() {
    if (els.tutorialBanner && els.tutorialBanner.hasAttribute('data-tut-key')) {
      els.tutorialBanner.textContent = NS.I18n.t(els.tutorialBanner.getAttribute('data-tut-key'));
    }
    updateMode(currentMode);
    if(els.btnCampaign)els.btnCampaign.textContent=NS.I18n.t('campaign')+' · '+NS.Storage.getData().campaignCompleted+'/200';
    if(activeModal==='campaign')renderCampaign();
    if (activeModal === 'balls') renderBallsModal();
    if (activeModal === 'guide') buildGuideList();
    if (activeModal === 'stats') renderStatsModal();
    if (activeModal === 'settings') updateSettingsUI();
  }

  function animateModalCanvases(time) {
    modalAnimTime = time || 0;
    if (activeModal === 'guide') {
      for (let i = 0; i < guideCanvases.length; i++) {
        NS.Renderer.renderObstacleIcon(guideCanvases[i].canvas, guideCanvases[i].type, modalAnimTime);
      }
    } else if (activeModal === 'balls') {
      if (els.ballPreviewCanvas) {
        NS.Renderer.renderBallPreview(els.ballPreviewCanvas, previewBallId, modalAnimTime);
      }
      for (let i = 0; i < ballItemCanvases.length; i++) {
        NS.Renderer.renderBallPreview(ballItemCanvases[i].canvas, ballItemCanvases[i].id, modalAnimTime);
      }
    }
  }

  NS.UI = {
    init,
    syncFromStorage,
    updateHUD,
    updateMode,
    updateLives,
    showLifeToast,
    setTutorial,
    updatePowerIndicator,
    setScreen,
    showGameOver,
    openModal,
    closeModal,
    isModalOpen,
    animateModalCanvases
  };
})(window);
