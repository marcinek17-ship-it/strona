/* ==========================================================================
   PRISM BREAKER — Optional Rewarded Ad Adapter Interface
   Button stays hidden until a real ad SDK provider is configured.
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  let provider = null;

  /**
   * Register an external rewarded-ad provider (e.g., Portal SDK or Capacitor AdMob).
   * Expected shape: { isReady: () => boolean, showRewarded: () => Promise<boolean> }
   */
  function registerProvider(customProvider) {
    if (customProvider && typeof customProvider.showRewarded === "function") {
      provider = customProvider;
    }
  }

  function isRewardedAvailable() {
    if (!provider) return false;
    if (typeof provider.isReady === "function") {
      return Boolean(provider.isReady());
    }
    return true;
  }

  function showRewarded() {
    if (!isRewardedAvailable()) {
      return Promise.resolve(false);
    }
    try {
      return Promise.resolve(provider.showRewarded()).then(function (rewarded) {
        return Boolean(rewarded);
      });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  BB.Ads = {
    registerProvider,
    isRewardedAvailable,
    showRewarded
  };
})(window);
