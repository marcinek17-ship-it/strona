(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  /**
   * Unified mouse + touch input controller with:
   * - Single active pointer tracking
   * - Pointer capture
   * - Logical board coordinate conversion independent of viewport/DPR
   * - Clean aim cancel (release inside deadzone, right-click, pointercancel, blur)
   * - Isolation from UI buttons/overlays
   */
  function createController(canvas, callbacks) {
    let activePointerId = null;
    let startLogical = null;
    let curLogical = null;
    let enabled = true;

    function clientToLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
      const size = callbacks.getBoardSize ? callbacks.getBoardSize() : {width:NS.CONFIG.BOARD_WIDTH,height:NS.CONFIG.BOARD_HEIGHT};
      const scaleX = size.width / rect.width;
      const scaleY = size.height / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    function computeAim() {
      if (!startLogical || !curLogical) {
        return { active: false, angle: 0, power: 0, cancelled: true };
      }
      const dx = startLogical.x - curLogical.x;
      const dy = startLogical.y - curLogical.y;
      const dist = Math.hypot(dx, dy);
      const deadzone = NS.CONFIG.AIM_DEADZONE_LOGICAL;
      const maxDrag = NS.CONFIG.AIM_MAX_DRAG_LOGICAL;

      if (dist < deadzone) {
        return { active: true, angle: Math.atan2(dy, dx), power: 0, cancelled: true };
      }

      const power = NS.Obstacles.clamp((dist - deadzone) / (maxDrag - deadzone), 0, 1);
      return {
        active: true,
        angle: Math.atan2(dy, dx),
        power: power,
        cancelled: false
      };
    }

    function cancelAim() {
      if (activePointerId !== null) {
        try {
          if (canvas.hasPointerCapture && canvas.hasPointerCapture(activePointerId)) {
            canvas.releasePointerCapture(activePointerId);
          }
        } catch (e) {}
      }
      activePointerId = null;
      startLogical = null;
      curLogical = null;
      if (callbacks.onAimCancel) callbacks.onAimCancel();
    }

    function onPointerDown(e) {
      if (!enabled) return;
      if (NS.Ads && NS.Ads.isAdActive()) return;

      // Right-click cancels active aim without firing
      if (e.button === 2) {
        if (activePointerId !== null) {
          e.preventDefault();
          cancelAim();
        }
        return;
      }
      // Only primary button / touch
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      // Only allow starting directly on the canvas (never through UI buttons)
      if (e.target !== canvas) return;

      // Single active pointer guard
      if (activePointerId !== null) return;

      if (callbacks.canStartAim && !callbacks.canStartAim()) return;

      e.preventDefault();
      if (NS.Audio) NS.Audio.unlock();

      activePointerId = e.pointerId;
      startLogical = clientToLogical(e.clientX, e.clientY);
      curLogical = { x: startLogical.x, y: startLogical.y };

      try {
        if (canvas.setPointerCapture) {
          canvas.setPointerCapture(e.pointerId);
        }
      } catch (err) {}

      if (callbacks.onAimUpdate) callbacks.onAimUpdate(computeAim());
    }

    function onPointerMove(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      curLogical = clientToLogical(e.clientX, e.clientY);
      if (callbacks.onAimUpdate) callbacks.onAimUpdate(computeAim());
    }

    function onPointerUp(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      curLogical = clientToLogical(e.clientX, e.clientY);
      const finalAim = computeAim();

      try {
        if (canvas.hasPointerCapture && canvas.hasPointerCapture(activePointerId)) {
          canvas.releasePointerCapture(activePointerId);
        }
      } catch (err) {}

      activePointerId = null;
      startLogical = null;
      curLogical = null;

      if (!finalAim.cancelled && finalAim.power > 0) {
        if (callbacks.onShoot) callbacks.onShoot(finalAim);
      } else {
        if (callbacks.onAimCancel) callbacks.onAimCancel();
      }
    }

    function onPointerCancel(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      cancelAim();
    }

    function onContextMenu(e) {
      if (activePointerId !== null) {
        e.preventDefault();
        cancelAim();
      }
    }

    function onWindowBlur() {
      if (activePointerId !== null) {
        cancelAim();
      }
    }

    function onVisibilityChange() {
      if (document.hidden && activePointerId !== null) {
        cancelAim();
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    global.addEventListener('pointermove', onPointerMove, { passive: false });
    global.addEventListener('pointerup', onPointerUp, { passive: false });
    global.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
    global.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return {
      setEnabled(flag) {
        enabled = Boolean(flag);
        if (!enabled) cancelAim();
      },
      cancelAim,
      isAiming: () => activePointerId !== null,
      clientToLogical,
      destroy() {
        canvas.removeEventListener('pointerdown', onPointerDown);
        global.removeEventListener('pointermove', onPointerMove);
        global.removeEventListener('pointerup', onPointerUp);
        global.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('contextmenu', onContextMenu);
        global.removeEventListener('blur', onWindowBlur);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }

  NS.Input = {
    createController
  };
})(window);
