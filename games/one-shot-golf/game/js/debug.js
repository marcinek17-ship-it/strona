(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  let active = false;
  let collapsed = false;
  let panelEl = null;
  let els = {};

  function isDebugRequested() {
    if (!NS.CONFIG || !NS.CONFIG.DEBUG_TOOLS_ALLOWED) return false;
    try {
      const search = (global.location && global.location.search) || '';
      const params = new URLSearchParams(search);
      return params.get('debug') === '1' || params.get('debug') === 'true';
    } catch (e) {
      return /(?:[?&])debug=(?:1|true)(?:&|$)/.test((global.location && global.location.search) || '');
    }
  }

  function stopBubble(el) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => e.stopPropagation());
  }

  function buildPanel() {
    panelEl = document.getElementById('debugPanel');
    if (!panelEl) return;

    const introLevels = NS.CONFIG.INTRO_LEVELS || [1, 2, 5, 10, 15, 20, 30, 40, 50, 60, 75, 100];
    const quickBtnsHtml = introLevels
      .map((n) => `<button type="button" class="dbg-chip" data-dbg-jump="${n}">${n}</button>`)
      .join('');

    panelEl.innerHTML = `
      <div class="dbg-head">
        <span class="dbg-title" data-i18n="debugTitle">DEBUG</span>
        <button id="dbgCollapseBtn" type="button" class="dbg-mini-btn">−</button>
      </div>
      <div id="dbgBody" class="dbg-body">
        <div class="dbg-note" data-i18n="debugSandboxNote">Tryb testowy — bez zapisu rekordów</div>
        <div class="dbg-row">
          <button id="dbgPrevBtn" type="button" class="dbg-btn" title="Prev">◀</button>
          <input id="dbgLevelInput" type="number" min="1" max="9999" value="1" class="dbg-input" />
          <button id="dbgGoBtn" type="button" class="dbg-btn dbg-btn-accent" data-i18n="debugGo">Idź</button>
          <button id="dbgNextBtn" type="button" class="dbg-btn" title="Next">▶</button>
        </div>
        <div class="dbg-row">
          <button id="dbgPlayBtn" type="button" class="dbg-btn dbg-btn-primary" data-i18n="debugPlay">Graj tutaj</button>
          <button id="dbgRestartBtn" type="button" class="dbg-btn" data-i18n="debugRetry">Reset</button>
        </div>
        <div class="dbg-toggles">
          <label class="dbg-check">
            <input id="dbgInfLives" type="checkbox" />
            <span data-i18n="debugInfLives">Nieskończone życia</span>
          </label>
          <label class="dbg-check">
            <input id="dbgFullAim" type="checkbox" />
            <span data-i18n="debugFullAim">Pełna pomoc</span>
          </label>
        </div>
        <div class="dbg-sublabel" data-i18n="debugIntroJump">Poziomy wprowadzające</div>
        <div class="dbg-chips">${quickBtnsHtml}</div>
        <div id="dbgMeta" class="dbg-meta"></div>
      </div>
    `;

    panelEl.classList.remove('hidden');
    stopBubble(panelEl);

    els = {
      collapseBtn: document.getElementById('dbgCollapseBtn'),
      body: document.getElementById('dbgBody'),
      prevBtn: document.getElementById('dbgPrevBtn'),
      nextBtn: document.getElementById('dbgNextBtn'),
      levelInput: document.getElementById('dbgLevelInput'),
      goBtn: document.getElementById('dbgGoBtn'),
      playBtn: document.getElementById('dbgPlayBtn'),
      restartBtn: document.getElementById('dbgRestartBtn'),
      infLives: document.getElementById('dbgInfLives'),
      fullAim: document.getElementById('dbgFullAim'),
      meta: document.getElementById('dbgMeta')
    };

    const goToInput = () => {
      const n = Math.max(1, Math.floor(Number(els.levelInput.value) || 1));
      els.levelInput.value = String(n);
      NS.Game.debugLoadLevel(n, true);
      refreshMeta();
    };

    els.collapseBtn.addEventListener('click', () => {
      collapsed = !collapsed;
      els.body.classList.toggle('hidden', collapsed);
      els.collapseBtn.textContent = collapsed ? '+' : '−';
    });

    els.goBtn.addEventListener('click', goToInput);
    els.levelInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') goToInput();
    });

    els.playBtn.addEventListener('click', () => {
      const n = Math.max(1, Math.floor(Number(els.levelInput.value) || 1));
      NS.Game.debugLoadLevel(n, true);
      refreshMeta();
    });

    els.prevBtn.addEventListener('click', () => {
      const st = NS.Game.getState();
      const target = Math.max(1, (st.holeNumber || 1) - 1);
      els.levelInput.value = String(target);
      NS.Game.debugLoadLevel(target, true);
      refreshMeta();
    });

    els.nextBtn.addEventListener('click', () => {
      const st = NS.Game.getState();
      const target = (st.holeNumber || 1) + 1;
      els.levelInput.value = String(target);
      NS.Game.debugLoadLevel(target, true);
      refreshMeta();
    });

    els.restartBtn.addEventListener('click', () => {
      NS.Game.debugRestartCurrent();
      refreshMeta();
    });

    els.infLives.addEventListener('change', () => {
      NS.Game.setDebugOptions({ infiniteLives: els.infLives.checked });
    });

    els.fullAim.addEventListener('change', () => {
      NS.Game.setDebugOptions({ forceFullAim: els.fullAim.checked });
    });

    const chips = panelEl.querySelectorAll('[data-dbg-jump]');
    for (let i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', () => {
        const lvlNum = Number(chips[i].getAttribute('data-dbg-jump'));
        els.levelInput.value = String(lvlNum);
        NS.Game.debugLoadLevel(lvlNum, true);
        refreshMeta();
      });
    }

    if (NS.I18n) {
      NS.I18n.applyToDOM(panelEl);
      NS.I18n.onChange(() => NS.I18n.applyToDOM(panelEl));
    }
  }

  function refreshMeta() {
    if (!active || !els.meta || !NS.Game) return;
    const st = NS.Game.getState();
    const lvl = st.level;
    if (!lvl) return;

    if (els.levelInput && document.activeElement !== els.levelInput) {
      els.levelInput.value = String(st.holeNumber);
    }

    const meta = lvl.meta || {};
    const mechs = (meta.mechanics || NS.Obstacles.getUsedMechanics(lvl)).join(', ') || 'basic';
    const seedStr = meta.seed !== undefined ? String(meta.seed) : '-';
    const fbStr = meta.isFallback ? 'YES' : 'no';
    const kindStr = meta.isHandcrafted ? 'intro' : 'proc';

    els.meta.innerHTML =
      `<div><b>#${st.holeNumber}</b> (${kindStr}) · <span>${lvl.family}</span></div>` +
      `<div>mech: ${mechs}</div>` +
      `<div>seed: ${seedStr} · fallback: ${fbStr}</div>`;
  }

  function init() {
    if (!isDebugRequested()) {
      active = false;
      return false;
    }
    active = true;
    // Isolate test runs so they NEVER touch normal saved records, gems, or unlocks
    if (NS.Storage) NS.Storage.setSandboxMode(true);
    if (NS.Game) NS.Game.setDebugMode(true);
    buildPanel();
    refreshMeta();
    return true;
  }

  NS.Debug = {
    init,
    isActive: () => active,
    refreshMeta
  };
})(window);
