(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  function boot() {
    if (!NS.Game) return;
    NS.Game.init();
    if (NS.Debug && typeof NS.Debug.init === 'function') {
      NS.Debug.init();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
