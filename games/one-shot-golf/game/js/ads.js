(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  /**
   * Rewarded-only ad integration module.
   * - No forced interstitials.
   * - No automatic test ads between runs.
   * - Rewarded retry button stays hidden unless a real ad provider is registered
   *   OR devMockEnabled is explicitly toggled on for local development.
   */
  let provider = null;
  let devMockEnabled = false;
  let adActive = false;

  function isRewardedAvailable() {
    if (provider && typeof provider.showRewarded === 'function') {
      if (typeof provider.isReady === 'function') {
        try { return Boolean(provider.isReady()); } catch (e) { return false; }
      }
      return true;
    }
    return devMockEnabled;
  }

  function runDevSimulation(onRewarded, onCancelled) {
    const overlay = typeof document !== 'undefined' ? document.getElementById('adSimOverlay') : null;
    const bar = typeof document !== 'undefined' ? document.getElementById('adSimBar') : null;
    const timerEl = typeof document !== 'undefined' ? document.getElementById('adSimTimer') : null;

    if (!overlay || !bar || !timerEl) {
      adActive = false;
      if (NS.Audio) NS.Audio.resumeAfterAd();
      if (typeof onCancelled === 'function') onCancelled();
      return;
    }

    adActive = true;
    if (NS.Audio) NS.Audio.suspendForAd();
    overlay.classList.remove('hidden');

    const totalMs = 2000;
    const tStart = performance.now();
    const handle = setInterval(() => {
      const elapsed = performance.now() - tStart;
      const ratio = Math.min(1, elapsed / totalMs);
      bar.style.width = `${Math.round(ratio * 100)}%`;
      timerEl.textContent = `${Math.max(0, Math.ceil((totalMs - elapsed) / 1000))}s`;

      if (ratio >= 1) {
        clearInterval(handle);
        overlay.classList.add('hidden');
        adActive = false;
        if (NS.Audio) NS.Audio.resumeAfterAd();
        if (typeof onRewarded === 'function') onRewarded();
      }
    }, 50);
  }

  function showRewardedRetry(onRewarded, onCancelled) {
    if (adActive) return false;
    if (!isRewardedAvailable()) {
      if (typeof onCancelled === 'function') onCancelled();
      return false;
    }

    if (provider && typeof provider.showRewarded === 'function') {
      adActive = true;
      if (NS.Audio) NS.Audio.suspendForAd();
      let settled = false;
      const finish = (granted) => {
        if (settled) return;
        settled = true;
        adActive = false;
        if (NS.Audio) NS.Audio.resumeAfterAd();
        if (granted === true) {
          if (typeof onRewarded === 'function') onRewarded();
        } else {
          if (typeof onCancelled === 'function') onCancelled();
        }
      };

      try {
        const res = provider.showRewarded(
          () => finish(true),
          () => finish(false)
        );
        if (res && typeof res.then === 'function') {
          res.then((granted) => finish(Boolean(granted))).catch(() => finish(false));
        }
      } catch (e) {
        finish(false);
      }
      return true;
    }

    if (devMockEnabled) {
      runDevSimulation(onRewarded, onCancelled);
      return true;
    }

    if (typeof onCancelled === 'function') onCancelled();
    return false;
  }

  NS.Ads = {
    setProvider(customProvider) {
      provider = customProvider || null;
    },
    getProvider() {
      return provider;
    },
    setDevMockEnabled(flag) {
      devMockEnabled = Boolean(flag);
    },
    isDevMockEnabled() {
      return devMockEnabled;
    },
    isRewardedAvailable,
    isAdActive: () => adActive,
    showRewardedRetry
  };
})(window);
