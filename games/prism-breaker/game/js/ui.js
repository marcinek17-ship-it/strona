/* ==========================================================================
   PRISM BREAKER — UI Controller & Screen Manager (All 9 Screens + QuickTest)
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  const SCREENS = [
    "menu",
    "modes",
    "levels",
    "game",
    "pause",
    "win",
    "gameover",
    "settings",
    "help"
  ];

  let activeScreen = "menu";
  let lastHudPowerupSig = "";

  function getEffectiveUnlockedLevel() {
    if (BB.Game && typeof BB.Game.isTestUnlockAll === "function" && BB.Game.isTestUnlockAll()) {
      return 999;
    }
    return BB.Storage.get().unlockedLevel;
  }

  function showScreen(name) {
    activeScreen = name;
    const hud = document.getElementById("hud");

    SCREENS.forEach(function (scr) {
      const el = document.getElementById("screen-" + scr);
      if (!el) return;
      el.classList.toggle("active", scr === name);
    });

    if (name === "game" || name === "pause" || name === "win" || name === "gameover") {
      hud.classList.remove("hidden");
    } else {
      hud.classList.add("hidden");
    }

    if (name === "menu" || name === "modes") refreshMenuStats();
    if (name === "levels") renderLevelsGrid();
    if (name === "settings") refreshSettingsView();
    if (name === "help") renderLegend();
  }

  function getActiveScreen() {
    return activeScreen;
  }

  function refreshMenuStats() {
    const data = BB.Storage.get();
    const t = BB.I18n.t;

    const unlockedEl = document.getElementById("menu-unlocked-val");
    const endlessEl = document.getElementById("menu-endless-val");
    const campMeta = document.getElementById("mode-campaign-meta");
    const endMeta = document.getElementById("mode-endless-meta");

    if (unlockedEl) unlockedEl.textContent = String(data.unlockedLevel);
    if (endlessEl) endlessEl.textContent = String(data.endlessBest);
    if (campMeta) campMeta.textContent = t("mode_campaign_badge", { n: data.unlockedLevel });
    if (endMeta) endMeta.textContent = t("mode_endless_badge", { score: data.endlessBest });

    updateSoundIcons(data.settings.sound);
  }

  function updateSoundIcons(isOn) {
    const quickUse = document.querySelector("#ico-quick-sound-svg use");
    if (quickUse) quickUse.setAttribute("href", isOn ? "#ico-sound-on" : "#ico-sound-off");

    const pauseUse = document.querySelector("#btn-pause-sound use");
    if (pauseUse) pauseUse.setAttribute("href", isOn ? "#ico-sound-on" : "#ico-sound-off");

    const pauseLabel = document.getElementById("pause-sound-label");
    if (pauseLabel) pauseLabel.textContent = BB.I18n.t(isOn ? "sound_on" : "sound_off");
  }

  function renderLevelsGrid() {
    const grid = document.getElementById("levels-grid");
    if (!grid) return;

    const data = BB.Storage.get();
    const effUnlocked = getEffectiveUnlockedLevel();
    const maxShown = Math.max(72, Math.min(120, Math.max(data.unlockedLevel + 8, effUnlocked === 999 ? 75 : 72)));
    grid.innerHTML = "";

    for (let n = 1; n <= maxShown; n++) {
      const unlocked = n <= effUnlocked;
      const stars = data.levelStars[String(n)] || 0;
      const isMilestone = BB.Levels && BB.Levels.isHandcraftedLevel(n);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-tile" + (unlocked ? "" : " locked") + (!isMilestone ? " procedural" : "");
      btn.disabled = !unlocked;

      const numSpan = document.createElement("span");
      numSpan.className = "level-num";
      numSpan.textContent = String(n);
      btn.appendChild(numSpan);

      if (unlocked) {
        const starsDiv = document.createElement("div");
        starsDiv.className = "level-stars";
        for (let s = 1; s <= 3; s++) {
          starsDiv.innerHTML +=
            '<svg class="' + (s <= stars ? "" : "empty") + '"><use href="#ico-star"/></svg>';
        }
        btn.appendChild(starsDiv);

        btn.addEventListener("click", function () {
          BB.Game.startCampaignLevel(n);
        });
      } else {
        btn.innerHTML += '<svg class="ico-sm"><use href="#ico-lock"/></svg>';
      }

      grid.appendChild(btn);
    }
  }

  function refreshSettingsView() {
    const data = BB.Storage.get();
    const t = BB.I18n.t;

    const btnSound = document.getElementById("toggle-sound");
    const btnShake = document.getElementById("toggle-shake");
    const selSens = document.getElementById("select-sensitivity");
    const selLang = document.getElementById("select-language");
    const statsEl = document.getElementById("settings-stats-summary");

    if (btnSound) {
      btnSound.classList.toggle("active", data.settings.sound);
      btnSound.setAttribute("aria-pressed", String(data.settings.sound));
    }
    if (btnShake) {
      btnShake.classList.toggle("active", data.settings.shake);
      btnShake.setAttribute("aria-pressed", String(data.settings.shake));
    }
    if (selSens) selSens.value = data.settings.sensitivity;
    if (selLang) selLang.value = data.language;
    if (statsEl) {
      statsEl.textContent = t("stats_line", {
        games: data.stats.gamesPlayed,
        blocks: data.stats.blocksDestroyed
      });
    }
  }

  function buildUnlockBadgeHtml(unlockLevel, effUnlocked) {
    const t = BB.I18n.t;
    if (unlockLevel <= 1) {
      return '<span class="unlock-tag unlock-starter">' + t("unlock_starter") + "</span>";
    }
    if (unlockLevel <= effUnlocked) {
      return '<span class="unlock-tag unlock-done">' + t("unlock_done") + " • #" + unlockLevel + "</span>";
    }
    return (
      '<span class="unlock-tag unlock-locked">' +
      '<svg class="unlock-lock-ico"><use href="#ico-lock"/></svg>' +
      t("unlock_at_lvl", { n: unlockLevel }) +
      "</span>"
    );
  }

  function renderLegend() {
    const t = BB.I18n.t;
    const blocksContainer = document.getElementById("help-blocks-list");
    const puContainer = document.getElementById("help-powerups-list");
    if (!blocksContainer || !puContainer) return;

    const effUnlocked = getEffectiveUnlockedLevel();

    const blockKeys = [
      "normal",
      "reinforced",
      "explosive",
      "bonus",
      "armored",
      "unbreakable",
      "regenerating",
      "moving",
      "splitting",
      "phasing",
      "linked"
    ];

    blocksContainer.innerHTML = "";
    blockKeys.forEach(function (key) {
      const cfg = BB.Levels.BLOCK_MECHANICS_CONFIG[key];
      const isLocked = cfg.unlockLevel > effUnlocked;

      const row = document.createElement("div");
      row.className = "legend-item" + (isLocked ? " is-locked" : "");

      const previewWrap = document.createElement("div");
      previewWrap.className = "legend-preview-wrap";
      const cv = document.createElement("canvas");
      cv.className = "legend-canvas";
      previewWrap.appendChild(cv);
      row.appendChild(previewWrap);

      const textBox = document.createElement("div");
      textBox.className = "legend-text";
      textBox.innerHTML =
        '<div class="legend-title-row">' +
        "<strong>" + t("blk_" + key + "_name") + "</strong>" +
        buildUnlockBadgeHtml(cfg.unlockLevel, effUnlocked) +
        "</div>" +
        "<span>" + t("blk_" + key + "_desc") + "</span>";
      row.appendChild(textBox);

      blocksContainer.appendChild(row);
      BB.Renderer.renderBlockPreview(cv, key);
    });

    const puKeys = [
      "multiball",
      "wide",
      "slow",
      "life",
      "double",
      "shield",
      "fire",
      "magnet",
      "laser",
      "explosiveBall",
      "ghostPaddle"
    ];
    puContainer.innerHTML = "";
    puKeys.forEach(function (key) {
      const cfg = BB.Levels.POWERUP_UNLOCK_CONFIG[key];
      const isLocked = cfg.unlockLevel > effUnlocked;

      const row = document.createElement("div");
      row.className = "legend-item" + (isLocked ? " is-locked" : "");

      const previewWrap = document.createElement("div");
      previewWrap.className = "legend-preview-wrap legend-preview-pu";
      const cv = document.createElement("canvas");
      cv.className = "legend-canvas legend-canvas-pu";
      previewWrap.appendChild(cv);
      row.appendChild(previewWrap);

      const textBox = document.createElement("div");
      textBox.className = "legend-text";
      textBox.innerHTML =
        '<div class="legend-title-row">' +
        "<strong>" + t("pu_" + key + "_name") + "</strong>" +
        buildUnlockBadgeHtml(cfg.unlockLevel, effUnlocked) +
        "</div>" +
        "<span>" + t("pu_" + key + "_desc") + "</span>";
      row.appendChild(textBox);

      puContainer.appendChild(row);
      BB.Renderer.renderPowerUpPreview(cv, key);
    });
  }

  function showDiscoveryToast(blockType) {
    const toast = document.getElementById("discovery-toast");
    const cv = document.getElementById("discovery-canvas");
    const titleEl = document.getElementById("discovery-title");
    const descEl = document.getElementById("discovery-desc");
    if (!toast || !cv || !titleEl || !descEl) return;

    const t = BB.I18n.t;
    titleEl.textContent = t("discover_prefix") + ": " + t("blk_" + blockType + "_name");
    descEl.textContent = t("blk_" + blockType + "_desc");
    BB.Renderer.renderBlockPreview(cv, blockType);
    toast.classList.remove("hidden");
  }

  function hideDiscoveryToast() {
    const toast = document.getElementById("discovery-toast");
    if (toast) toast.classList.add("hidden");
  }

  function updateHUD(state) {
    const t = BB.I18n.t;
    document.getElementById("hud-score").textContent = String(state.score);
    document.getElementById("hud-best").textContent = String(state.bestScore);

    const modeTag = document.getElementById("hud-mode-tag");
    modeTag.textContent =
      state.mode === "endless"
        ? t("hud_wave", { n: state.wave })
        : t("hud_level", { n: state.levelNum });

    const livesWrap = document.getElementById("hud-lives");
    const displaySlots = Math.max(3, state.lives);
    let heartsHtml = "";
    for (let i = 1; i <= displaySlots; i++) {
      heartsHtml +=
        '<svg class="hud-heart' + (i <= state.lives ? "" : " lost") + '"><use href="#ico-heart"/></svg>';
    }
    livesWrap.innerHTML = heartsHtml;

    const comboEl = document.getElementById("hud-combo");
    if (state.combo > 1) {
      const mult = Math.min(5, 1 + (state.combo - 1) * 0.5);
      comboEl.textContent = "COMBO x" + mult.toFixed(1);
      comboEl.classList.remove("hidden");
    } else {
      comboEl.classList.add("hidden");
    }

    const puBar = document.getElementById("hud-powerups");
    const activeItems = [];
    const timed = [
      { key: "wide", timer: state.wideTimer },
      { key: "slow", timer: state.slowTimer },
      { key: "fire", timer: state.fireTimer },
      { key: "magnet", timer: state.magnetTimer },
      { key: "double", timer: state.doubleTimer },
      { key: "laser", timer: state.laserTimer },
      { key: "explosiveBall", timer: state.explosiveBallTimer },
      { key: "ghostPaddle", timer: state.ghostPaddleTimer }
    ];

    timed.forEach(function (item) {
      if (item.timer > 0) {
        activeItems.push({ key: item.key, label: Math.ceil(item.timer) + "s" });
      }
    });
    if (state.shieldActive) {
      activeItems.push({ key: "shield", label: "1×" });
    }

    const sig = activeItems.map(function (it) { return it.key + ":" + it.label; }).join("|");
    if (sig !== lastHudPowerupSig) {
      lastHudPowerupSig = sig;
      puBar.innerHTML = "";
      activeItems.forEach(function (it) {
        const chip = document.createElement("span");
        chip.className = "pu-chip";

        const miniCv = document.createElement("canvas");
        miniCv.className = "pu-mini-icon";
        BB.Renderer.renderPowerUpPreview(miniCv, it.key, 28, 16);
        chip.appendChild(miniCv);

        const txt = document.createElement("span");
        txt.textContent = it.label;
        chip.appendChild(txt);

        puBar.appendChild(chip);
      });
    }

    const hasLatched = state.balls.some(function (b) {
      return b.latched;
    });
    document.getElementById("launch-hint").classList.toggle("hidden", !hasLatched);
  }

  function showWinModal(levelNum, levelName, score, bestScore, stars) {
    document.getElementById("win-level-name").textContent =
      BB.I18n.t("hud_level", { n: levelNum }) + " — " + levelName;
    document.getElementById("win-score").textContent = String(score);
    document.getElementById("win-best").textContent = String(bestScore);

    let starsHtml = "";
    for (let s = 1; s <= 3; s++) {
      starsHtml += '<svg class="' + (s <= stars ? "" : "empty") + '"><use href="#ico-star"/></svg>';
    }
    document.getElementById("win-stars").innerHTML = starsHtml;
    showScreen("win");
  }

  function showGameOverModal(score, bestScore, isNewRecord, canRewardContinue) {
    document.getElementById("go-score").textContent = String(score);
    document.getElementById("go-best").textContent = String(bestScore);
    document.getElementById("gameover-new-record").classList.toggle("hidden", !isNewRecord);

    const adBtn = document.getElementById("btn-rewarded-continue");
    const showAd = Boolean(canRewardContinue && BB.Ads.isRewardedAvailable());
    adBtn.classList.toggle("hidden", !showAd);

    showScreen("gameover");
  }

  BB.UI = {
    showScreen,
    getActiveScreen,
    refreshMenuStats,
    updateSoundIcons,
    renderLevelsGrid,
    refreshSettingsView,
    renderLegend,
    showDiscoveryToast,
    hideDiscoveryToast,
    updateHUD,
    showWinModal,
    showGameOverModal
  };
})(window);
