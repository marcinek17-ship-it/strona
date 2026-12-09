/* ==========================================================================
   PRISM BREAKER — Procedural Web Audio API Sound Synthesizer
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  let ctx = null;
  let enabled = true;
  const lastPlayedMs = {};

  const MIN_EVENT_GAP = {
    laser: 70,
    explosion: 90,
    split: 65,
    phase: 180,
    link: 75,
    destroy: 45,
    hit: 40,
    wall: 35,
    unbreakable: 50
  };

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
        } catch (e) {
          ctx = null;
        }
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
  }

  function isEnabled() {
    return enabled;
  }

  function canTrigger(event) {
    const gap = MIN_EVENT_GAP[event];
    if (!gap) return true;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const prev = lastPlayedMs[event] || 0;
    if (now - prev < gap) return false;
    lastPlayedMs[event] = now;
    return true;
  }

  function playTone(opts) {
    const ac = ensureContext();
    if (!ac) return;

    const now = ac.currentTime;
    const type = opts.type || "sine";
    const freq = opts.freq || 440;
    const endFreq = opts.endFreq || freq;
    const dur = opts.dur || 0.1;
    const vol = opts.vol || 0.12;
    const delay = opts.delay || 0;

    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
    }

    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(vol, now + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  }

  function playNoise(dur, vol) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const sampleCount = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
    }

    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + dur);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  function play(event, combo) {
    if (!enabled) return;
    if (!canTrigger(event)) return;
    const c = Math.min(combo || 1, 10);

    switch (event) {
      case "paddle":
        playTone({ type: "triangle", freq: 290, endFreq: 420, dur: 0.075, vol: 0.11 });
        break;
      case "wall":
        playTone({ type: "sine", freq: 220, endFreq: 190, dur: 0.05, vol: 0.06 });
        break;
      case "hit":
        playTone({ type: "triangle", freq: 380 + c * 18, endFreq: 320, dur: 0.07, vol: 0.1 });
        break;
      case "unbreakable":
        playTone({ type: "sine", freq: 780, endFreq: 640, dur: 0.06, vol: 0.07 });
        break;
      case "destroy": {
        const base = 440 + c * 28;
        playTone({ type: "sine", freq: base, endFreq: base * 1.35, dur: 0.11, vol: 0.12 });
        break;
      }
      case "explosion":
        playNoise(0.28, 0.2);
        playTone({ type: "sine", freq: 130, endFreq: 42, dur: 0.25, vol: 0.16 });
        break;
      case "powerup":
        playTone({ type: "sine", freq: 523.25, dur: 0.09, vol: 0.11, delay: 0 });
        playTone({ type: "sine", freq: 659.25, dur: 0.09, vol: 0.11, delay: 0.06 });
        playTone({ type: "sine", freq: 783.99, dur: 0.14, vol: 0.12, delay: 0.12 });
        break;
      case "regen":
        playTone({ type: "sine", freq: 420, endFreq: 620, dur: 0.14, vol: 0.08 });
        break;
      case "laser":
        playTone({ type: "sawtooth", freq: 920, endFreq: 310, dur: 0.075, vol: 0.07 });
        break;
      case "ghost":
        playTone({ type: "sine", freq: 340, endFreq: 560, dur: 0.16, vol: 0.09, delay: 0 });
        playTone({ type: "triangle", freq: 510, endFreq: 720, dur: 0.18, vol: 0.08, delay: 0.07 });
        break;
      case "split":
        playTone({ type: "triangle", freq: 540, endFreq: 760, dur: 0.08, vol: 0.1, delay: 0 });
        playTone({ type: "triangle", freq: 640, endFreq: 880, dur: 0.09, vol: 0.09, delay: 0.045 });
        break;
      case "phase":
        playTone({ type: "sine", freq: 480, endFreq: 560, dur: 0.09, vol: 0.045 });
        break;
      case "link":
        playTone({ type: "sine", freq: 610, endFreq: 820, dur: 0.1, vol: 0.085 });
        break;
      case "discover":
        playTone({ type: "triangle", freq: 587.33, dur: 0.11, vol: 0.1, delay: 0 });
        playTone({ type: "triangle", freq: 880, dur: 0.18, vol: 0.11, delay: 0.09 });
        break;
      case "lifeLost":
        playTone({ type: "sawtooth", freq: 260, endFreq: 110, dur: 0.28, vol: 0.09 });
        break;
      case "win":
        playTone({ type: "triangle", freq: 523.25, dur: 0.12, vol: 0.12, delay: 0 });
        playTone({ type: "triangle", freq: 659.25, dur: 0.12, vol: 0.12, delay: 0.1 });
        playTone({ type: "triangle", freq: 783.99, dur: 0.14, vol: 0.12, delay: 0.2 });
        playTone({ type: "triangle", freq: 1046.5, dur: 0.28, vol: 0.14, delay: 0.3 });
        break;
      case "gameover":
        playTone({ type: "triangle", freq: 330, dur: 0.16, vol: 0.11, delay: 0 });
        playTone({ type: "triangle", freq: 277, dur: 0.16, vol: 0.11, delay: 0.14 });
        playTone({ type: "triangle", freq: 220, dur: 0.3, vol: 0.12, delay: 0.28 });
        break;
      default:
        break;
    }
  }

  BB.Audio = {
    unlock: ensureContext,
    setEnabled,
    isEnabled,
    play
  };
})(window);
