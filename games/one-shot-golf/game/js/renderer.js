(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  const turfTextures = new Map();
  function boardConfig(level) {
    const C = NS.CONFIG, W = level.boardWidth || C.BOARD_WIDTH, H = level.boardHeight || C.BOARD_HEIGHT;
    return {...C, BOARD_WIDTH:W, BOARD_HEIGHT:H, PLAY_MAX_X:W-C.RAIL_THICKNESS, PLAY_MAX_Y:H-C.RAIL_THICKNESS};
  }

  function getTurfTexture(C) {
    const key = C.BOARD_WIDTH+'x'+C.BOARD_HEIGHT;
    if (turfTextures.has(key)) return turfTextures.get(key);
    if (typeof document === 'undefined') return null;
    const off = document.createElement('canvas');
    off.width = C.BOARD_WIDTH;
    off.height = C.BOARD_HEIGHT;
    const g = off.getContext('2d');

    const stripes = 11;
    const innerH = C.PLAY_MAX_Y - C.PLAY_MIN_Y;
    const stripeH = innerH / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#2f8a4e' : '#297c45';
      g.fillRect(C.PLAY_MIN_X, C.PLAY_MIN_Y + i * stripeH, C.PLAY_MAX_X - C.PLAY_MIN_X, stripeH + 1);
    }

    let seed = 1337;
    const nextR = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 1600; i++) {
      const gx = C.PLAY_MIN_X + nextR() * (C.PLAY_MAX_X - C.PLAY_MIN_X);
      const gy = C.PLAY_MIN_Y + nextR() * (C.PLAY_MAX_Y - C.PLAY_MIN_Y);
      g.fillStyle = nextR() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.042)';
      g.fillRect(gx, gy, 1.5, 2.2);
    }

    const topSh = g.createLinearGradient(0, C.PLAY_MIN_Y, 0, C.PLAY_MIN_Y + 14);
    topSh.addColorStop(0, 'rgba(0,0,0,0.28)');
    topSh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = topSh;
    g.fillRect(C.PLAY_MIN_X, C.PLAY_MIN_Y, C.PLAY_MAX_X - C.PLAY_MIN_X, 14);

    const leftSh = g.createLinearGradient(C.PLAY_MIN_X, 0, C.PLAY_MIN_X + 12, 0);
    leftSh.addColorStop(0, 'rgba(0,0,0,0.24)');
    leftSh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = leftSh;
    g.fillRect(C.PLAY_MIN_X, C.PLAY_MIN_Y, 12, C.PLAY_MAX_Y - C.PLAY_MIN_Y);

    const rightSh = g.createLinearGradient(C.PLAY_MAX_X, 0, C.PLAY_MAX_X - 10, 0);
    rightSh.addColorStop(0, 'rgba(0,0,0,0.18)');
    rightSh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rightSh;
    g.fillRect(C.PLAY_MAX_X - 10, C.PLAY_MIN_Y, 10, C.PLAY_MAX_Y - C.PLAY_MIN_Y);

    const botSh = g.createLinearGradient(0, C.PLAY_MAX_Y, 0, C.PLAY_MAX_Y - 12);
    botSh.addColorStop(0, 'rgba(0,0,0,0.20)');
    botSh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = botSh;
    g.fillRect(C.PLAY_MIN_X, C.PLAY_MAX_Y - 12, C.PLAY_MAX_X - C.PLAY_MIN_X, 12);

    turfTextures.set(key, off);
    return off;
  }

  function traceRoundedRect(ctx, x, y, w, h, r) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const rx = Math.min(r || 0, hw, hh);
    ctx.beginPath();
    ctx.moveTo(x - hw + rx, y - hh);
    ctx.lineTo(x + hw - rx, y - hh);
    ctx.quadraticCurveTo(x + hw, y - hh, x + hw, y - hh + rx);
    ctx.lineTo(x + hw, y + hh - rx);
    ctx.quadraticCurveTo(x + hw, y + hh, x + hw - rx, y + hh);
    ctx.lineTo(x - hw + rx, y + hh);
    ctx.quadraticCurveTo(x - hw, y + hh, x - hw, y + hh - rx);
    ctx.lineTo(x - hw, y - hh + rx);
    ctx.quadraticCurveTo(x - hw, y - hh, x - hw + rx, y - hh);
    ctx.closePath();
  }

  function traceZoneShape(ctx, zone) {
    const shape = zone.shape || 'circle';
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.r || 24, 0, Math.PI * 2);
      ctx.closePath();
    } else if (shape === 'rect') {
      ctx.save();
      ctx.translate(zone.x, zone.y);
      ctx.rotate(zone.angle || 0);
      traceRoundedRect(ctx, 0, 0, zone.w, zone.h, zone.rx || 14);
      ctx.restore();
    } else if (shape === 'poly' && Array.isArray(zone.points) && zone.points.length >= 3) {
      ctx.beginPath();
      ctx.moveTo(zone.points[0].x, zone.points[0].y);
      for (let i = 1; i < zone.points.length; i++) {
        ctx.lineTo(zone.points[i].x, zone.points[i].y);
      }
      ctx.closePath();
    }
  }

  function drawWoodenFrame(ctx, C) {
    const W = C.BOARD_WIDTH;
    const H = C.BOARD_HEIGHT;
    const R = C.RAIL_THICKNESS;

    const woodGrad = ctx.createLinearGradient(0, 0, W, H);
    woodGrad.addColorStop(0, '#784826');
    woodGrad.addColorStop(0.5, '#5d351a');
    woodGrad.addColorStop(1, '#472611');
    ctx.fillStyle = woodGrad;
    traceRoundedRect(ctx, W * 0.5, H * 0.5, W, H, 16);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 224, 185, 0.22)';
    ctx.lineWidth = 2;
    traceRoundedRect(ctx, W * 0.5, H * 0.5, W - 2, H - 2, 15);
    ctx.stroke();

    ctx.fillStyle = '#3c1f0d';
    ctx.fillRect(R - 2, R - 2, W - (R - 2) * 2, H - (R - 2) * 2);

    const turf = getTurfTexture(C);
    if (turf) {
      ctx.drawImage(turf, 0, 0);
    } else {
      ctx.fillStyle = '#2d8a4e';
      ctx.fillRect(R, R, W - R * 2, H - R * 2);
    }

    ctx.strokeStyle = 'rgba(255, 215, 165, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(R - 0.6, R - 0.6, W - R * 2 + 1.2, H - R * 2 + 1.2);
  }

  function drawWaterZone(ctx, z, time) {
    ctx.save();
    traceZoneShape(ctx, z);

    const grad = ctx.createRadialGradient(z.x - 8, z.y - 8, 4, z.x, z.y, (z.r || Math.max(z.w || 60, z.h || 60) * 0.6));
    grad.addColorStop(0, '#2ea8d6');
    grad.addColorStop(0.65, '#1979a8');
    grad.addColorStop(1, '#10577d');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(205, 245, 255, 0.25)';
    ctx.lineWidth = 1.6;
    const rippleOffset = (time * 16) % 24;
    const span = (z.r ? z.r * 2 : Math.max(z.w || 80, z.h || 80)) + 20;
    for (let dy = -span * 0.5; dy <= span * 0.5; dy += 16) {
      ctx.beginPath();
      const yLine = z.y + dy;
      for (let dx = -span * 0.5; dx <= span * 0.5; dx += 10) {
        const wave = Math.sin((dx + rippleOffset) * 0.14 + dy * 0.08 + time * 2.1) * 2.2;
        if (dx === -span * 0.5) ctx.moveTo(z.x + dx, yLine + wave);
        else ctx.lineTo(z.x + dx, yLine + wave);
      }
      ctx.stroke();
    }
    ctx.restore();

    traceZoneShape(ctx, z);
    ctx.strokeStyle = 'rgba(186, 238, 255, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawSandZone(ctx, z) {
    ctx.save();
    traceZoneShape(ctx, z);
    const grad = ctx.createLinearGradient(z.x - 40, z.y - 40, z.x + 40, z.y + 40);
    grad.addColorStop(0, '#ecd394');
    grad.addColorStop(1, '#d7b56b');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    const spanX = z.r ? z.r : (z.w || 80) * 0.5;
    const spanY = z.r ? z.r : (z.h || 60) * 0.5;
    let s = Math.floor(Math.abs(z.x * 13 + z.y * 29)) + 7;
    for (let i = 0; i < 48; i++) {
      s = (s * 48271) % 2147483647;
      const rx = ((s % 1000) / 1000) * 2 - 1;
      s = (s * 48271) % 2147483647;
      const ry = ((s % 1000) / 1000) * 2 - 1;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 102, 42, 0.24)' : 'rgba(255, 248, 220, 0.34)';
      ctx.fillRect(z.x + rx * spanX, z.y + ry * spanY, 2, 2);
    }
    ctx.restore();

    traceZoneShape(ctx, z);
    ctx.strokeStyle = '#b9934d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawIceZone(ctx, z, time) {
    ctx.save();
    traceZoneShape(ctx, z);
    const grad = ctx.createLinearGradient(z.x - 50, z.y - 60, z.x + 50, z.y + 60);
    grad.addColorStop(0, '#c8f1ff');
    grad.addColorStop(0.5, '#99dcf4');
    grad.addColorStop(1, '#75c7e8');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    const shift = Math.sin(time * 0.9) * 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(z.x + i * 38 - 60 + shift, z.y - 140);
      ctx.lineTo(z.x + i * 38 + 60 + shift, z.y + 140);
      ctx.stroke();
    }
    ctx.restore();

    traceZoneShape(ctx, z);
    ctx.strokeStyle = 'rgba(230, 250, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawBoostZone(ctx, bz, time) {
    ctx.save();
    ctx.translate(bz.x, bz.y);
    ctx.rotate(bz.angle || 0);

    traceRoundedRect(ctx, 0, 0, bz.w, bz.h, 7);
    ctx.fillStyle = 'rgba(18, 92, 62, 0.82)';
    ctx.fill();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    traceRoundedRect(ctx, 0, 0, bz.w - 4, bz.h - 4, 5);
    ctx.clip();

    const spacing = 22;
    const offset = (time * 58) % spacing;
    const hw = bz.w * 0.5;
    const chevH = Math.min(13, bz.h * 0.34);

    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let x = -hw - spacing + offset; x <= hw + spacing; x += spacing) {
      const alpha = 0.45 + 0.55 * (1 - Math.abs(x) / (hw + spacing));
      ctx.strokeStyle = `rgba(110, 231, 183, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(x - 7, -chevH);
      ctx.lineTo(x + 4, 0);
      ctx.lineTo(x - 7, chevH);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawPortalPair(ctx, pair, time) {
    const pal = NS.CONFIG.COLORS.PORTAL_PAIRS[pair.colorIndex % NS.CONFIG.COLORS.PORTAL_PAIRS.length];
    const ends = [pair.a, pair.b];
    for (let i = 0; i < ends.length; i++) {
      const p = ends[i];
      const r = p.r || 16;
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.beginPath();
      ctx.arc(0, 2, r + 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();

      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      grad.addColorStop(0, '#090d1a');
      grad.addColorStop(0.55, pal.dark);
      grad.addColorStop(1, pal.main);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.rotate(time * (i === 0 ? 2.6 : -2.6));
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        const a0 = (Math.PI * 2 * k) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.65, a0, a0 + 1.15);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = pal.main;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawWoodenWall(ctx, x, y, w, h, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);

    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    traceRoundedRect(ctx, 2, 4, w, h, 5);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    grad.addColorStop(0, '#a16638');
    grad.addColorStop(0.5, '#7e4b24');
    grad.addColorStop(1, '#583115');
    ctx.fillStyle = grad;
    traceRoundedRect(ctx, 0, 0, w, h, 5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 224, 182, 0.35)';
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, 0, 0, w - 1, h - 1, 4.5);
    ctx.stroke();

    ctx.restore();
  }

  function drawMovingGate(ctx, gate, time) {
    const st = NS.Obstacles.getMovingGateState(gate, time);

    const dx = Math.cos(gate.moveAngle || 0) * gate.amplitude;
    const dy = Math.sin(gate.moveAngle || 0) * gate.amplitude;
    ctx.save();
    ctx.strokeStyle = 'rgba(12, 34, 20, 0.45)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gate.x - dx, gate.y - dy);
    ctx.lineTo(gate.x + dx, gate.y + dy);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(gate.x - dx, gate.y - dy);
    ctx.lineTo(gate.x + dx, gate.y + dy);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.angle || 0);

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    traceRoundedRect(ctx, 2, 4, st.w, st.h, 5);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, -st.h * 0.5, 0, st.h * 0.5);
    grad.addColorStop(0, '#8596a8');
    grad.addColorStop(0.5, '#526375');
    grad.addColorStop(1, '#364452');
    ctx.fillStyle = grad;
    traceRoundedRect(ctx, 0, 0, st.w, st.h, 5);
    ctx.fill();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, 0, 0, st.w - 1, st.h - 1, 4.5);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-st.w * 0.34, 0, 2.4, 0, Math.PI * 2);
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.arc(st.w * 0.34, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSpinner(ctx, sp, time) {
    const st = NS.Obstacles.getSpinnerState(sp, time);

    ctx.save();
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.w * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.angle);

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    traceRoundedRect(ctx, 2, 4, st.w, st.h, 6);
    ctx.fill();

    const grad = ctx.createLinearGradient(-st.w * 0.5, 0, st.w * 0.5, 0);
    grad.addColorStop(0, '#c2410c');
    grad.addColorStop(0.5, '#ea580c');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    traceRoundedRect(ctx, 0, 0, st.w, st.h, 6);
    ctx.fill();

    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 1.3;
    traceRoundedRect(ctx, 0, 0, st.w - 1, st.h - 1, 5.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, st.h * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  function drawBumper(ctx, bmp, pulse) {
    const scale = 1 + (pulse || 0) * 0.18;
    const r = (bmp.r || 17) * scale;
    ctx.save();
    ctx.translate(bmp.x, bmp.y);

    ctx.beginPath();
    ctx.arc(2, 4, r + 1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fill();

    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, '#f8fafc');
    rim.addColorStop(0.5, '#94a3b8');
    rim.addColorStop(1, '#475569');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = rim;
    ctx.fill();

    const cap = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.1, 0, 0, r * 0.78);
    cap.addColorStop(0, '#fde047');
    cap.addColorStop(0.42, '#f97316');
    cap.addColorStop(1, '#dc2626');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = cap;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.restore();
  }

  function drawButton(ctx, btn, isPressed) {
    const pal = NS.CONFIG.COLORS.GATE_PAIRS[btn.colorIndex % NS.CONFIG.COLORS.GATE_PAIRS.length];
    const r = btn.r || 14;
    ctx.save();
    ctx.translate(btn.x, btn.y);

    ctx.beginPath();
    ctx.arc(0, 1.5, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const innerR = isPressed ? r * 0.52 : r * 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.fillStyle = isPressed ? pal.light : pal.main;
    ctx.fill();

    ctx.restore();
  }

  function drawLinkedGate(ctx, gate, isOpen) {
    const pal = NS.CONFIG.COLORS.GATE_PAIRS[gate.colorIndex % NS.CONFIG.COLORS.GATE_PAIRS.length];
    ctx.save();
    ctx.translate(gate.x, gate.y);
    ctx.rotate(gate.angle || 0);

    if (isOpen) {
      ctx.strokeStyle = pal.main;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      traceRoundedRect(ctx, 0, 0, gate.w, gate.h, 4);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    traceRoundedRect(ctx, 2, 4, gate.w, gate.h, 5);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, -gate.h * 0.5, 0, gate.h * 0.5);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.25, pal.main);
    grad.addColorStop(1, pal.dark);
    ctx.fillStyle = grad;
    traceRoundedRect(ctx, 0, 0, gate.w, gate.h, 5);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, 0, 0, gate.w - 1, gate.h - 1, 4.5);
    ctx.stroke();

    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.save();
    traceRoundedRect(ctx, 0, 0, gate.w - 4, gate.h - 4, 3);
    ctx.clip();
    for (let x = -gate.w; x <= gate.w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, -gate.h);
      ctx.lineTo(x + 12, gate.h);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawHoleAndFlag(ctx, hole, time, highlightAim) {
    const r = NS.CONFIG.HOLE_RADIUS;
    ctx.save();
    ctx.translate(hole.x, hole.y);

    if (highlightAim) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 5 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();

    const cup = ctx.createRadialGradient(-3, -3, 2, 0, 0, r);
    cup.addColorStop(0, '#171c19');
    cup.addColorStop(0.75, '#090c0a');
    cup.addColorStop(1, '#030504');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = cup;
    ctx.fill();

    const wave = Math.sin(time * 4.5) * 2.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(2, 1);
    ctx.lineTo(14, -26);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(1, -34);
    ctx.quadraticCurveTo(11, -30 + wave * 0.5, 20, -27 + wave);
    ctx.quadraticCurveTo(10, -23 + wave * 0.4, 1, -20);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawBall(ctx, x, y, radius, skinId, time, scale) {
    const skins = NS.CONFIG.BALLS;
    const skin = skins.find((b) => b.id === skinId) || skins[0];
    const r = radius * (scale || 1);

    ctx.save();
    ctx.translate(x, y);

    ctx.beginPath();
    ctx.ellipse(1.8, 3.2, r * 0.96, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);

    const g = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.12, 0, 0, r * 1.05);
    g.addColorStop(0, skin.accent);
    g.addColorStop(0.48, skin.primary);
    g.addColorStop(1, skin.secondary);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    if (skin.style === 'classic') {
      ctx.fillStyle = 'rgba(120, 138, 158, 0.25)';
      const pts = [[-3.5, -2], [1, -4], [4, 0], [-1, 3.5], [3, 4], [-4, 3]];
      for (let i = 0; i < pts.length; i++) {
        ctx.beginPath();
        ctx.arc(pts[i][0] * (r / 10), pts[i][1] * (r / 10), 1.2 * (r / 10), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (skin.style === 'gold') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.2);
      ctx.lineTo(r, -r * 0.2);
      ctx.stroke();
    } else if (skin.style === 'neon') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    } else if (skin.style === 'ruby') {
      ctx.fillStyle = 'rgba(255, 230, 235, 0.38)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(r * 0.45, 0);
      ctx.lineTo(0, r * 0.58);
      ctx.lineTo(-r * 0.45, 0);
      ctx.closePath();
      ctx.fill();
    } else if (skin.style === 'ice') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = r * 0.12;
      for (let k = 0; k < 3; k++) {
        const a = (Math.PI * k) / 3;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(a) * r * 0.6, -Math.sin(a) * r * 0.6);
        ctx.lineTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
        ctx.stroke();
      }
    } else if (skin.style === 'fire') {
      const core = ctx.createRadialGradient(0, r * 0.2, 0, 0, 0, r * 0.85);
      core.addColorStop(0, 'rgba(255, 250, 180, 0.75)');
      core.addColorStop(0.6, 'rgba(255, 110, 20, 0.25)');
      core.addColorStop(1, 'rgba(180, 20, 10, 0)');
      ctx.fillStyle = core;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    } else if (skin.style === 'galaxy') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const stars = [[-4, -3, 1.1], [3, -2, 0.9], [1, 3, 1.2], [-3, 4, 0.8], [5, 2, 0.7]];
      for (let i = 0; i < stars.length; i++) {
        ctx.beginPath();
        ctx.arc(stars[i][0] * (r / 10), stars[i][1] * (r / 10), stars[i][2] * (r / 10), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (skin.style === 'ocean') {
      ctx.strokeStyle = '#bdeeff';
      ctx.lineWidth = r * .16;
      ctx.lineCap = 'round';
      for (const y of [-.04,.42]) {
        ctx.beginPath();
        ctx.moveTo(-r*.95, r*y);
        ctx.bezierCurveTo(-r*.5,r*(y-.52),r*.3,r*(y+.45),r*.95,r*(y-.16));
        ctx.stroke();
      }
    } else if (skin.style === 'copper') {
      ctx.strokeStyle = '#ffe3b5';
      ctx.lineWidth = r * .12;
      ctx.beginPath();ctx.ellipse(0,0,r*.78,r*.4,-.65,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.ellipse(0,0,r*.78,r*.4,.65,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle = '#fff1cb';ctx.beginPath();ctx.arc(0,0,r*.16,0,Math.PI*2);ctx.fill();
    } else if (skin.style === 'obsidian') {
      ctx.strokeStyle = '#b4c5ea';
      ctx.lineWidth = r*.13;
      ctx.beginPath();
      ctx.moveTo(-r*.63,-r*.25);ctx.lineTo(-r*.12,-r*.6);ctx.lineTo(r*.25,-r*.12);
      ctx.lineTo(r*.68,-r*.4);ctx.moveTo(r*.25,-r*.12);ctx.lineTo(-r*.06,r*.35);ctx.lineTo(r*.34,r*.72);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.28, r * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  function powerColor(power) {
    if (power < 0.45) return '#4ade80';
    if (power < 0.78) return '#facc15';
    return '#f87171';
  }

  /**
   * Two-tier aim assistance:
   * - mode === 'full' (intro levels / debug override): full physics trajectory, bounce rings, sink highlight
   * - mode === 'limited' (regular procedural levels): short initial launch direction indicator + power only
   */
  function drawAimPreview(ctx, ballX, ballY, aimState, C) {
    if (!aimState || !aimState.active || aimState.power <= 0) return;

    const pColor = powerColor(aimState.power);

    // Pull-back sling line behind the ball (both modes)
    ctx.save();
    const pullLen = 18 + aimState.power * 62;
    const bx = ballX - Math.cos(aimState.angle) * pullLen;
    const by = ballY - Math.sin(aimState.angle) * pullLen;
    ctx.strokeStyle = pColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(ballX, ballY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fillStyle = pColor;
    ctx.fill();
    ctx.restore();

    if (aimState.assistMode === 'full' && aimState.preview && Array.isArray(aimState.preview.path)) {
      const pts = aimState.preview.path;
      const total = pts.length;
      ctx.save();
      for (let i = 1; i < total; i++) {
        const pt = pts[i];
        const fade = Math.max(0.18, 1 - (i / Math.max(12, total)) * 0.72);
        const dotR = pt.portalJump ? 4.2 : Math.max(2.0, 3.6 - (i / Math.max(16, total)) * 1.4);
        ctx.globalAlpha = fade;
        ctx.fillStyle = aimState.preview.outcome === 'water'
          ? '#38bdf8'
          : (aimState.preview.outcome === 'sink' ? '#fde047' : '#ffffff');
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Highlight obstacle/rail bounce contact points ONLY in full assist mode
      if (Array.isArray(aimState.preview.bouncePoints)) {
        for (let i = 0; i < Math.min(4, aimState.preview.bouncePoints.length); i++) {
          const bp = aimState.preview.bouncePoints[i];
          ctx.globalAlpha = 0.78;
          ctx.strokeStyle = pColor;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (aimState.assistMode === 'medium' && aimState.preview && Array.isArray(aimState.preview.path)) {
      const pts=aimState.preview.path;
      ctx.save();
      for(let i=1;i<Math.min(pts.length,13);i++) {
        const pt=pts[i]; if(pt.portalJump || pt.seg!==0) break;
        const bounce=aimState.preview.bouncePoints?.[0];
        if(bounce && Math.hypot(pt.x-ballX,pt.y-ballY)>Math.hypot(bounce.x-ballX,bounce.y-ballY)-2) break;
        ctx.globalAlpha=Math.max(.2,.85-i*.045);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(pt.x,pt.y,2.7,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    } else if (aimState.assistMode === 'limited') {
      // Short initial launch direction indicator ONLY (no bounces, no full path, no hole hint)
      const len = C.AIM_SHORT_INDICATOR_MIN + aimState.power * (C.AIM_SHORT_INDICATOR_MAX - C.AIM_SHORT_INDICATOR_MIN);
      const dx = Math.cos(aimState.angle);
      const dy = Math.sin(aimState.angle);
      const dots = 5;

      ctx.save();
      for (let i = 1; i <= dots; i++) {
        const t = i / dots;
        const dist = 14 + t * (len - 14);
        const px = ballX + dx * dist;
        const py = ballY + dy * dist;
        // Stop before drawing outside inner rails
        if (px < C.PLAY_MIN_X + 3 || px > C.PLAY_MAX_X - 3 || py < C.PLAY_MIN_Y + 3 || py > C.PLAY_MAX_Y - 3) {
          break;
        }
        ctx.globalAlpha = 0.85 - t * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 3.2 - t * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFloatingTexts(ctx, texts) {
    for (let i = 0; i < texts.length; i++) {
      const ft = texts[i];
      const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 22, 15, 0.75)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color || '#ffffff';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function renderBoard(ctx, state) {
    const sim = state.sim;
    const level = sim.level;
    const t = sim.time;

    const board = boardConfig(level);
    drawWoodenFrame(ctx, board);

    for (let i = 0; i < level.sand.length; i++) drawSandZone(ctx, level.sand[i]);
    for (let i = 0; i < level.ice.length; i++) drawIceZone(ctx, level.ice[i], t);
    for (let i = 0; i < level.water.length; i++) drawWaterZone(ctx, level.water[i], t);
    for (let i = 0; i < level.boostZones.length; i++) drawBoostZone(ctx, level.boostZones[i], t);

    for (let i = 0; i < level.portals.length; i++) drawPortalPair(ctx, level.portals[i], t);
    for (let i = 0; i < level.buttons.length; i++) {
      const btn = level.buttons[i];
      drawButton(ctx, btn, Boolean(sim.pressedButtons[btn.id]));
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(level.ball.x, level.ball.y, NS.CONFIG.BALL_RADIUS + 5.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Hole highlight ONLY in full assist mode (intro levels / debug override)
    const highlightHole = Boolean(
      state.aim && state.aim.active && state.aim.assistMode === 'full' &&
      state.aim.preview && state.aim.preview.outcome === 'sink' &&
      !NS.Obstacles.hasDynamicObstacles(level)
    );
    drawHoleAndFlag(ctx, level.hole, t, highlightHole);

    for (let i = 0; i < level.walls.length; i++) {
      const w = level.walls[i];
      drawWoodenWall(ctx, w.x, w.y, w.w, w.h, w.angle);
    }
    for (let i = 0; i < level.gates.length; i++) {
      const g = level.gates[i];
      drawLinkedGate(ctx, g, Boolean(sim.openedGates[g.id]));
    }
    for (let i = 0; i < level.movingGates.length; i++) {
      drawMovingGate(ctx, level.movingGates[i], t);
    }
    for (let i = 0; i < level.spinners.length; i++) {
      drawSpinner(ctx, level.spinners[i], t);
    }
    for (let i = 0; i < level.bumpers.length; i++) {
      const bmp = level.bumpers[i];
      const pulse = (state.bumperPulses && state.bumperPulses[bmp.id]) || 0;
      drawBumper(ctx, bmp, pulse);
    }

    if (state.aim && state.aim.active) {
      drawAimPreview(ctx, sim.x, sim.y, state.aim, board);
    }

    if (state.ballVisible !== false) {
      drawBall(ctx, sim.x, sim.y, NS.CONFIG.BALL_RADIUS, state.ballSkin, t, state.ballScale || 1);
    }

    drawParticles(ctx, state.particles || []);
    drawFloatingTexts(ctx, state.floatingTexts || []);
  }

  function renderObstacleIcon(canvas, type, time) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const t = time || 0;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#2d8a4e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#277a44';
    ctx.fillRect(0, h * 0.5, w, h * 0.5);

    switch (type) {
      case 'wall':
        drawWoodenWall(ctx, cx, cy, w * 0.72, 13, 0);
        break;
      case 'angled':
        drawWoodenWall(ctx, cx - 10, cy + 7, w * 0.50, 11, -0.58);
        drawWoodenWall(ctx, cx + 12, cy - 8, w * 0.46, 11, 0.58);
        break;
      case 'moving':
        drawMovingGate(ctx, { x: cx, y: cy, w: w * 0.44, h: 12, angle: 0, moveAngle: 0, amplitude: w * 0.22, speed: 1.6, phase: 0 }, t);
        break;
      case 'water':
        drawWaterZone(ctx, { shape: 'circle', x: cx, y: cy, r: h * 0.34 }, t);
        break;
      case 'sand':
        drawSandZone(ctx, { shape: 'rect', x: cx, y: cy, w: w * 0.74, h: h * 0.58, rx: 14 });
        break;
      case 'ice':
        drawIceZone(ctx, { shape: 'rect', x: cx, y: cy, w: w * 0.74, h: h * 0.58, rx: 12 }, t);
        break;
      case 'bumper':
        drawBumper(ctx, { x: cx, y: cy, r: h * 0.30 }, 0);
        break;
      case 'portal':
        drawPortalPair(ctx, { colorIndex: 0, a: { x: cx - 17, y: cy + 5, r: 12 }, b: { x: cx + 17, y: cy - 5, r: 12 } }, t);
        break;
      case 'boost':
        drawBoostZone(ctx, { x: cx, y: cy, w: w * 0.72, h: h * 0.46, angle: 0 }, t);
        break;
      case 'spinner':
        drawSpinner(ctx, { x: cx, y: cy, length: w * 0.66, thickness: 10, angularSpeed: 1.4, phase: 0.4 }, t);
        break;
      case 'button':
        drawButton(ctx, { x: cx - 18, y: cy + 8, r: 10, colorIndex: 0 }, false);
        drawLinkedGate(ctx, { x: cx + 14, y: cy - 8, w: 32, h: 11, angle: 0, colorIndex: 0 }, false);
        break;
    }
  }

  function renderBallPreview(canvas, skinId, time) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#246f3f';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.46, 0, Math.PI * 2);
    ctx.fill();
    drawBall(ctx, w * 0.5, h * 0.5, Math.min(w, h) * 0.30, skinId, time || 0, 1);
  }

  NS.Renderer = {
    renderBoard,
    renderObstacleIcon,
    renderBallPreview,
    powerColor
  };
})(window);
