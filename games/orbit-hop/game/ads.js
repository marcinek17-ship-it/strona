/**
 * MODUŁ REKLAM (WRAPPER POD POKI / CRAZYGAMES / ADSENSE / ADMOB)
 *
 * Jak podpiąć prawdziwe reklamy później:
 * 1. Ustaw AD_CONFIG.testMode = false w pliku config.js.
 * 2. W metodach showRewarded() i showInterstitial() poniżej wklej wywołanie
 *    swojego SDK (np. PokiSDK.rewardedBreak() / PokiSDK.commercialBreak()
 *    lub bridge do AdMoba na Androidzie).
 */
const ADS = (() => {
  let roundsSinceLastAd = 0;
  let lastAdTimestamp = Date.now();
  let isShowing = false;

  const overlay = () => document.getElementById('adOverlay');
  const typeLabel = () => document.getElementById('adTypeLabel');
  const titleEl = () => document.getElementById('adTitle');
  const barEl = () => document.getElementById('adProgressBar');
  const timerEl = () => document.getElementById('adCountdown');

  function runMockAd(label, title, durationMs, onComplete) {
    isShowing = true;
    AUDIO.suspendForAd();

    const el = overlay();
    if (!el) {
      isShowing = false;
      AUDIO.resumeAfterAd();
      if (onComplete) onComplete(true);
      return;
    }

    typeLabel().textContent = label;
    titleEl().textContent = title;
    barEl().style.width = '0%';
    timerEl().textContent = `${Math.ceil(durationMs / 1000)}s`;
    el.classList.remove('hidden');

    const start = performance.now();
    const interval = setInterval(() => {
      const elapsed = performance.now() - start;
      const progress = Math.min(1, elapsed / durationMs);
      barEl().style.width = `${Math.round(progress * 100)}%`;
      const remaining = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
      timerEl().textContent = `${remaining}s`;

      if (progress >= 1) {
        clearInterval(interval);
        el.classList.add('hidden');
        isShowing = false;
        lastAdTimestamp = Date.now();
        roundsSinceLastAd = 0;
        AUDIO.resumeAfterAd();
        if (onComplete) onComplete(true);
      }
    }, 50);
  }

  return {
    isAdActive() {
      return isShowing;
    },

    recordRoundEnd() {
      roundsSinceLastAd++;
    },

    shouldShowInterstitial() {
      const secondsPassed = (Date.now() - lastAdTimestamp) / 1000;
      return (
        roundsSinceLastAd >= AD_CONFIG.interstitialMinRounds &&
        secondsPassed >= AD_CONFIG.interstitialMinSeconds
      );
    },

    /**
     * Reklama z nagrodą ("Graj dalej")
     * @param {Function} onRewarded - wywoływane po obejrzeniu reklamy
     * @param {Function} onClosedWithoutReward - wywoływane gdy gracz zamknie reklamę przed czasem
     */
    showRewarded(onRewarded, onClosedWithoutReward) {
      if (isShowing) return;

      if (AD_CONFIG.testMode) {
        runMockAd('REKLAMA Z NAGRODĄ', 'Przywracanie statku na orbitę...', 2000, (success) => {
          if (success && onRewarded) onRewarded();
          else if (onClosedWithoutReward) onClosedWithoutReward();
        });
        return;
      }

      // --- MIEJSCE NA PRAWDZIWE SDK (REWARDED) ---
      AUDIO.suspendForAd();
      // Przykład Poki SDK:
      // PokiSDK.rewardedBreak().then((withReward) => {
      //   AUDIO.resumeAfterAd();
      //   lastAdTimestamp = Date.now();
      //   roundsSinceLastAd = 0;
      //   if (withReward && onRewarded) onRewarded();
      //   else if (onClosedWithoutReward) onClosedWithoutReward();
      // });
      AUDIO.resumeAfterAd();
      if (onRewarded) onRewarded();
    },

    /**
     * Reklama pełnoekranowa między rundami (Interstitial)
     * @param {Function} onComplete - wywoływane po zakończeniu reklamy
     */
    showInterstitial(onComplete) {
      if (isShowing) return;

      if (AD_CONFIG.testMode) {
        runMockAd('REKLAMA', 'Chwila przerwy przed kolejnym lotem...', 1800, () => {
          if (onComplete) onComplete();
        });
        return;
      }

      // --- MIEJSCE NA PRAWDZIWE SDK (INTERSTITIAL) ---
      AUDIO.suspendForAd();
      // Przykład Poki SDK:
      // PokiSDK.commercialBreak().then(() => {
      //   AUDIO.resumeAfterAd();
      //   lastAdTimestamp = Date.now();
      //   roundsSinceLastAd = 0;
      //   if (onComplete) onComplete();
      // });
      AUDIO.resumeAfterAd();
      lastAdTimestamp = Date.now();
      roundsSinceLastAd = 0;
      if (onComplete) onComplete();
    }
  };
})();
