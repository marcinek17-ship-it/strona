(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  let ctx = null;
  let enabled = true;
  let suspendedForAd = false;
  const lastPlayed = {};

  function getNowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function canPlay(category) {
    if (!enabled || suspendedForAd) return false;
    const cooldown = (NS.CONFIG && NS.CONFIG.AUDIO_COOLDOWNS_MS && NS.CONFIG.AUDIO_COOLDOWNS_MS[category]) || 0;
    if (cooldown > 0) {
      const now = getNowMs();
      if (lastPlayed[category] && now - lastPlayed[category] < cooldown) {
        return false;
      }
      lastPlayed[category] = now;
    }
    return true;
  }

  function ensureContext() {
    if (!enabled || suspendedForAd) return null;
    try {
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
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

  function playTone(freqStart, freqEnd, duration, type, volume, delaySec) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const t0 = audio.currentTime + (delaySec || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(25, freqStart), t0);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume || 0.1, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.01);
    } catch (e) {}
  }

  function playNoise(duration, volume, filterFreq) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const sampleRate = audio.sampleRate;
      const len = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = audio.createBuffer(1, len, sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        channel[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = audio.createBufferSource();
      src.buffer = buffer;

      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 900;
      filter.Q.value = 1.2;

      const gain = audio.createGain();
      const t0 = audio.currentTime;
      gain.gain.setValueAtTime(volume || 0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.destination);
      src.start(t0);
    } catch (e) {}
  }

  NS.Audio = {
    unlock() {
      ensureContext();
    },

    setEnabled(val) {
      enabled = Boolean(val);
      if (!enabled && ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      } else if (enabled && !suspendedForAd && ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },

    isEnabled() {
      return enabled;
    },

    suspendForAd() {
      suspendedForAd = true;
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    },

    resumeAfterAd() {
      suspendedForAd = false;
      if (enabled && ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },

    playShoot(powerRatio) {
      if (!canPlay('shoot')) return;
      const p = Math.max(0.15, Math.min(1, powerRatio || 0.5));
      playTone(170 + p * 90, 95, 0.09, 'triangle', 0.14);
      playNoise(0.05, 0.05 * p, 1400);
    },

    playBounce(intensity) {
      if (!canPlay('bounce')) return;
      const k = Math.max(0.2, Math.min(1, intensity || 0.6));
      playTone(220 + k * 140, 140, 0.065, 'triangle', 0.09 * k);
    },

    playBumper() {
      if (!canPlay('bumper')) return;
      playTone(280, 620, 0.11, 'sine', 0.14);
      playTone(420, 860, 0.12, 'triangle', 0.08, 0.02);
    },

    playPortal() {
      if (!canPlay('portal')) return;
      playTone(320, 940, 0.16, 'sine', 0.12);
      playTone(640, 420, 0.18, 'triangle', 0.07, 0.04);
    },

    playBoost() {
      if (!canPlay('boost')) return;
      playTone(260, 740, 0.16, 'sawtooth', 0.06);
      playTone(390, 980, 0.15, 'sine', 0.07, 0.03);
    },

    playSand() {
      if (!canPlay('sand')) return;
      playNoise(0.13, 0.065, 700);
    },

    playIce() {
      if (!canPlay('ice')) return;
      playTone(1180, 1520, 0.09, 'sine', 0.04);
    },

    playButton() {
      if (!canPlay('button')) return;
      playTone(520, 780, 0.09, 'square', 0.08);
    },

    playGateOpen() {
      if (!canPlay('gate')) return;
      playTone(260, 520, 0.16, 'triangle', 0.10, 0.03);
      playTone(390, 680, 0.14, 'sine', 0.08, 0.08);
    },

    playWater() {
      if (!canPlay('water')) return;
      playTone(320, 120, 0.22, 'sine', 0.12);
      playNoise(0.24, 0.11, 550);
    },

    playSink(isBank) {
      if (!canPlay('sink')) return;
      playTone(523.25, 523.25, 0.11, 'sine', 0.13, 0);
      playTone(659.25, 659.25, 0.12, 'sine', 0.13, 0.07);
      playTone(783.99, 783.99, 0.18, 'triangle', 0.14, 0.14);
      if (isBank) {
        playTone(1046.5, 1046.5, 0.24, 'sine', 0.14, 0.21);
      }
    },

    playMiss() {
      if (!canPlay('miss')) return;
      playTone(240, 150, 0.18, 'triangle', 0.11);
      playTone(170, 110, 0.22, 'sine', 0.10, 0.11);
    },

    playLifeLost() {
      if (!canPlay('lifeLost')) return;
      playTone(280, 190, 0.12, 'triangle', 0.09);
    },

    playLifeGain() {
      if (!canPlay('lifeGain')) return;
      playTone(523.25, 659.25, 0.12, 'sine', 0.11, 0);
      playTone(659.25, 880, 0.16, 'triangle', 0.12, 0.09);
    },

    playUnlock() {
      if (!canPlay('unlock')) return;
      playTone(440, 554.37, 0.10, 'triangle', 0.11, 0);
      playTone(554.37, 659.25, 0.10, 'triangle', 0.11, 0.08);
      playTone(659.25, 880, 0.22, 'sine', 0.13, 0.16);
    },

    playNewRecord() {
      if (!canPlay('record')) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        playTone(n, n * 1.01, 0.16, 'triangle', 0.12, idx * 0.075);
      });
    },

    playClick() {
      if (!canPlay('click')) return;
      playTone(480, 560, 0.045, 'sine', 0.07);
    }
  };
})(window);
