window.CoreBreaker = window.CoreBreaker || {};

(function (CB) {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function playTone(f0, f1, dur, type, gVal, delay) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    gain.gain.setValueAtTime(gVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function playNoise(dur, freq, gVal) {
    const c = ensureCtx();
    if (!c) return;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = freq || 1200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(gVal || 0.14, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  CB.audio = {
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    throwWeapon(isLaser) {
      if (isLaser) { playTone(980, 260, 0.11, 'sawtooth', 0.08); playTone(1420, 620, 0.08, 'triangle', 0.06); }
      else { playTone(460, 180, 0.08, 'triangle', 0.08); playNoise(0.06, 2000, 0.06); }
    },
    hitCore(mat, isLaser) {
      if (isLaser) playTone(620, 220, 0.1, 'square', 0.07);
      if (mat === 'wood') { playTone(190, 80, 0.09, 'triangle', 0.18); playNoise(0.05, 800, 0.12); }
      else if (mat === 'ice') { playTone(1150, 720, 0.11, 'sine', 0.12); playTone(1800, 1200, 0.07, 'triangle', 0.08); }
      else if (mat === 'steel' || mat === 'cyber') { playTone(540, 260, 0.1, 'square', 0.09); playTone(1320, 900, 0.08, 'sine', 0.08); }
      else { playTone(140, 60, 0.12, 'sawtooth', 0.14); }
    },
    hitBonusSpot(isGold) {
      playTone(isGold ? 784 : 660, isGold ? 1175 : 990, 0.1, 'triangle', 0.12, 0);
      playTone(isGold ? 1175 : 990, isGold ? 1568 : 1320, 0.13, 'sine', 0.11, 0.05);
    },
    collectShard() { playTone(880, 1320, 0.09, 'sine', 0.12); playTone(1320, 1760, 0.12, 'triangle', 0.1, 0.05); },
    deflect(isArmor) {
      if (isArmor) { playTone(320, 95, 0.24, 'sawtooth', 0.18); playTone(1100, 520, 0.18, 'square', 0.1); playNoise(0.14, 1600, 0.15); }
      else { playTone(860, 210, 0.22, 'sawtooth', 0.15); playTone(1480, 640, 0.16, 'triangle', 0.12); }
    },
    shatter(isBoss) {
      playNoise(isBoss ? 0.42 : 0.24, isBoss ? 650 : 1000, isBoss ? 0.24 : 0.16);
      playTone(220, 55, isBoss ? 0.4 : 0.22, 'sawtooth', 0.16);
      if (isBoss) {
        playTone(523, 659, 0.14, 'triangle', 0.12, 0.1);
        playTone(659, 784, 0.14, 'triangle', 0.12, 0.2);
        playTone(784, 1046, 0.28, 'sine', 0.15, 0.3);
      } else { playTone(520, 780, 0.14, 'sine', 0.1, 0.06); }
    },
    victoryFanfare() {
      playTone(523, 523, 0.14, 'triangle', 0.13, 0);
      playTone(659, 659, 0.14, 'triangle', 0.13, 0.12);
      playTone(784, 784, 0.14, 'triangle', 0.13, 0.24);
      playTone(1046, 1046, 0.36, 'sine', 0.16, 0.36);
    },
    bossWarning() { playTone(220, 180, 0.16, 'sawtooth', 0.11, 0); playTone(220, 180, 0.16, 'sawtooth', 0.11, 0.22); },
    uiClick() { playTone(660, 840, 0.05, 'sine', 0.07); },
    unlockWeapon() {
      playTone(523, 659, 0.1, 'triangle', 0.11, 0);
      playTone(659, 784, 0.1, 'triangle', 0.11, 0.08);
      playTone(784, 1175, 0.22, 'sine', 0.14, 0.16);
    }
  };
})(window.CoreBreaker);
