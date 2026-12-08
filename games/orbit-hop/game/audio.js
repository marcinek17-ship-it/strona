/**
 * SYNTEZATOR DŹWIĘKÓW (WEB AUDIO API)
 * Bezpieczny na urządzeniach mobilnych oraz wspierający pauzowanie pod reklamy.
 */
const AUDIO = (() => {
  let ctx = null;
  let muted = false;
  let suspended = false;

  function ensureContext() {
    if (muted || suspended) return null;
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.12) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(audio.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      // Ignoruj błędy audio na zablokowanych kartach
    }
  }

  return {
    unlock() {
      ensureContext();
    },

    setMuted(value) {
      muted = Boolean(value);
      if (muted && ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      } else if (!muted && !suspended && ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },

    isMuted() {
      return muted;
    },

    // Wstrzymanie dźwięku na czas wyświetlania reklamy
    suspendForAd() {
      suspended = true;
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    },

    // Wznowienie dźwięku po zamknięciu reklamy
    resumeAfterAd() {
      suspended = false;
      if (!muted && ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },

    playLaunch() {
      playTone(260, 560, 0.14, 'triangle', 0.13);
    },

    playLand(combo = 0) {
      const pitchBoost = Math.min(combo * 18, 180);
      playTone(340 + pitchBoost, 490 + pitchBoost, 0.11, 'sine', 0.12);
    },

    playCrystal() {
      playTone(680, 1080, 0.15, 'sine', 0.12);
    },

    playCrash() {
      playTone(190, 48, 0.32, 'sawtooth', 0.16);
    },

    playRevive() {
      playTone(330, 660, 0.22, 'triangle', 0.14);
      playTone(520, 880, 0.24, 'sine', 0.06);
    },

    playClick() {
      playTone(440, 520, 0.06, 'sine', 0.08);
    }
  };
})();
