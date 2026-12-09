/* ==========================================================================
   PRISM BREAKER — Pseudo-3D Neo-Arcade Canvas 2D Renderer
   Includes shared renderers for all 11 block types and all 11 power-up icons.
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  const POWERUP_STYLES = {
    multiball:     { color: "#0284c7", accent: "#7dd3fc", iconColor: "#38bdf8" },
    wide:          { color: "#4f46e5", accent: "#a5b4fc", iconColor: "#818cf8" },
    slow:          { color: "#0d9488", accent: "#5eead4", iconColor: "#2dd4bf" },
    fire:          { color: "#ea580c", accent: "#fdba74", iconColor: "#fb923c" },
    life:          { color: "#e11d48", accent: "#fda4af", iconColor: "#fb7185" },
    shield:        { color: "#0891b2", accent: "#67e8f9", iconColor: "#22d3ee" },
    magnet:        { color: "#9333ea", accent: "#d8b4fe", iconColor: "#c084fc" },
    double:        { color: "#d97706", accent: "#fde68a", iconColor: "#fbbf24" },
    laser:         { color: "#be123c", accent: "#fda4af", iconColor: "#fb7185" },
    explosiveBall: { color: "#c2410c", accent: "#fed7aa", iconColor: "#fb923c" },
    ghostPaddle:   { color: "#6d28d9", accent: "#c4b5fd", iconColor: "#a78bfa" }
  };

  let ambientDots = null;

  function initAmbient(w, h) {
    ambientDots = [];
    for (let i = 0; i < 28; i++) {
      ambientDots.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2.2,
        vy: -8 - Math.random() * 14,
        alpha: 0.12 + Math.random() * 0.25
      });
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawBackground(ctx, w, h, time, dt) {
    if (!ambientDots) initAmbient(w, h);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#090d24");
    grad.addColorStop(0.55, "#10173a");
    grad.addColorStop(1, "#080c1f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const radGlow = ctx.createRadialGradient(w * 0.5, h * 0.28, 20, w * 0.5, h * 0.28, w * 0.72);
    radGlow.addColorStop(0, "rgba(99, 102, 241, 0.14)");
    radGlow.addColorStop(1, "rgba(99, 102, 241, 0)");
    ctx.fillStyle = radGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.045)";
    ctx.lineWidth = 1;
    const step = 45;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 68);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 112; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    for (let i = 0; i < ambientDots.length; i++) {
      const p = ambientDots[i];
      p.y += p.vy * (dt || 0.016);
      if (p.y < 60) {
        p.y = h + 5;
        p.x = Math.random() * w;
      }
      ctx.fillStyle = "rgba(125, 211, 252, " + p.alpha.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 68);
    ctx.lineTo(w, 68);
    ctx.stroke();
  }

  function drawBlockSymbol(ctx, blk, cx, cy, w, h, time) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.lineWidth = 1.6;

    switch (blk.type) {
      case "reinforced": {
        const rx = w * 0.36;
        const ry = h * 0.28;
        [[-rx, -ry], [rx, -ry], [-rx, ry], [rx, ry]].forEach(function (pt) {
          ctx.beginPath();
          ctx.arc(cx + pt[0], cy + pt[1], 1.7, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(blk.hp), cx, cy + 0.5);
        break;
      }
      case "armored": {
        ctx.strokeRect(cx - w * 0.34, cy - h * 0.28, w * 0.68, h * 0.56);
        ctx.font = "900 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(blk.hp), cx, cy + 0.5);
        break;
      }
      case "explosive": {
        const shimmer = 0.9 + Math.sin(time * 6) * 0.1;
        ctx.save();
        ctx.globalAlpha = shimmer;

        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI) / 8;
          let rad;
          if (i % 4 === 0) rad = 9.6;
          else if (i % 2 === 0) rad = 6.4;
          else rad = 3.0;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = "#fef08a";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#450a0a";
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case "bonus": {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const rad = i % 2 === 0 ? 7.2 : 3.2;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = "#fef08a";
        ctx.fill();
        break;
      }
      case "unbreakable": {
        ctx.strokeStyle = "rgba(203, 213, 225, 0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.36, cy - h * 0.3);
        ctx.lineTo(cx + w * 0.36, cy + h * 0.3);
        ctx.moveTo(cx + w * 0.36, cy - h * 0.3);
        ctx.lineTo(cx - w * 0.36, cy + h * 0.3);
        ctx.stroke();
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
        break;
      }
      case "regenerating": {
        const progress = blk.hp < blk.maxHp ? blk.regenTimer / (blk.regenDuration || 6.5) : 1;
        ctx.strokeStyle = "rgba(167, 243, 208, 0.32)";
        ctx.beginPath();
        ctx.arc(cx, cy, 6.4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ecfdf5";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 6.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();
        break;
      }
      case "moving": {
        ctx.strokeStyle = "#fff7ed";
        ctx.fillStyle = "#fff7ed";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 11, cy);
        ctx.lineTo(cx + 11, cy);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - 14, cy);
        ctx.lineTo(cx - 9, cy - 3.5);
        ctx.lineTo(cx - 9, cy + 3.5);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx + 14, cy);
        ctx.lineTo(cx + 9, cy - 3.5);
        ctx.lineTo(cx + 9, cy + 3.5);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case "splitting": {
        if (blk.isSplitChild) {
          ctx.fillStyle = "#ede9fe";
          ctx.beginPath();
          ctx.moveTo(cx, cy - 4);
          ctx.lineTo(cx + 4, cy);
          ctx.lineTo(cx, cy + 4);
          ctx.lineTo(cx - 4, cy);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.strokeStyle = "#f5f3ff";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy - h * 0.34);
          ctx.lineTo(cx - 2.2, cy);
          ctx.lineTo(cx + 2.2, cy + 2);
          ctx.lineTo(cx, cy + h * 0.34);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(cx - 7, cy - 3.5);
          ctx.lineTo(cx - 11, cy);
          ctx.lineTo(cx - 7, cy + 3.5);
          ctx.moveTo(cx + 7, cy - 3.5);
          ctx.lineTo(cx + 11, cy);
          ctx.lineTo(cx + 7, cy + 3.5);
          ctx.stroke();
        }
        break;
      }
      case "phasing": {
        ctx.strokeStyle = "#ecfeff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([2.5, 2.5]);
        ctx.beginPath();
        ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case "linked": {
        ctx.strokeStyle = "#fff1f2";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx - 3.5, cy, 4.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 3.5, cy, 4.2, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }

  function drawCracks(ctx, x, y, w, h, severity) {
    ctx.save();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.78)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y);
    ctx.lineTo(x + w * 0.36, y + h * 0.45);
    ctx.lineTo(x + w * 0.28, y + h * 0.8);
    if (severity >= 2) {
      ctx.moveTo(x + w * 0.74, y + h);
      ctx.lineTo(x + w * 0.62, y + h * 0.52);
      ctx.lineTo(x + w * 0.72, y + h * 0.2);
      ctx.moveTo(x + w * 0.36, y + h * 0.45);
      ctx.lineTo(x + w * 0.62, y + h * 0.52);
    }
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Shared single-block renderer used on the gameplay canvas,
   * in the Instructions legend, and in the discovery toast.
   */
  function drawSingleBlock(ctx, blk, x, y, w, h, time) {
    ctx.save();

    const isPhasing = blk.type === "phasing";
    const isInactivePhase = isPhasing && blk.phaseActive === false;

    if (isInactivePhase) {
      ctx.globalAlpha = 0.26;
    }

    ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
    roundRectPath(ctx, x + 1, y + 3, w, h, 6);
    ctx.fill();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, blk.accent);
    grad.addColorStop(0.22, blk.color);
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, w, h, 6);
    ctx.fill();

    const damaged = Number.isFinite(blk.maxHp) && blk.hp < blk.maxHp && blk.type !== "splitting";
    ctx.fillStyle = damaged ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.32)";
    roundRectPath(ctx, x + 2, y + 1.5, w - 4, h * 0.34, 4);
    ctx.fill();

    if (isInactivePhase) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 1.4;
    } else {
      ctx.strokeStyle = blk.hitFlash > 0 ? "#ffffff" : "rgba(255, 255, 255, 0.34)";
      ctx.lineWidth = blk.type === "armored" ? 2 : 1.1;
    }
    roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isPhasing && BB.Physics && BB.Physics.BLOCK_TIMING_CONFIG) {
      const pCfg = BB.Physics.BLOCK_TIMING_CONFIG.phasing;
      const limit = blk.phaseActive ? pCfg.activeDuration : pCfg.inactiveDuration;
      const remaining = limit - (blk.phaseTimer || 0);
      if (remaining <= pCfg.warningThreshold) {
        const warnAlpha = 0.45 + 0.45 * Math.sin(time * 22);
        ctx.globalAlpha = warnAlpha;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        roundRectPath(ctx, x - 1, y - 1, w + 2, h + 2, 7);
        ctx.stroke();
        ctx.globalAlpha = isInactivePhase ? 0.26 : 1.0;
      }
    }

    if (damaged) {
      drawCracks(ctx, x, y, w, h, blk.maxHp - blk.hp);
    }

    drawBlockSymbol(ctx, blk, x + w * 0.5, y + h * 0.5, w, h, time);
    ctx.restore();
  }

  function drawMovingTracks(ctx, blocks) {
    const W = BB.Physics.WORLD;
    ctx.save();
    ctx.strokeStyle = "rgba(251, 146, 60, 0.24)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (blk.destroyed || blk.type !== "moving") continue;
      if (blk.trackMaxCol <= blk.trackMinCol) continue;

      const minX = W.gridLeft + blk.trackMinCol * (W.cellW + W.gapX) + 8;
      const maxX = W.gridLeft + blk.trackMaxCol * (W.cellW + W.gapX) + W.cellW - 8;
      const cy = W.gridTop + blk.row * (W.cellH + W.gapY) + W.cellH * 0.5;

      ctx.beginPath();
      ctx.moveTo(minX, cy);
      ctx.lineTo(maxX, cy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLinkedTethers(ctx, blocks, time) {
    const byId = {};
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.destroyed && b.type === "linked" && b.partnerId) {
        byId[b.id] = b;
      }
    }

    const drawnPairs = new Set();
    ctx.save();
    Object.keys(byId).forEach(function (idStr) {
      const a = byId[idStr];
      const b = byId[a.partnerId];
      if (!b) return;
      const pairKey = a.id < b.id ? a.id + ":" + b.id : b.id + ":" + a.id;
      if (drawnPairs.has(pairKey)) return;
      drawnPairs.add(pairKey);

      const ra = BB.Physics.getBlockRect(a);
      const rb = BB.Physics.getBlockRect(b);
      const ax = ra.x + ra.w * 0.5;
      const ay = ra.y + ra.h * 0.5;
      const bx = rb.x + rb.w * 0.5;
      const by = rb.y + rb.h * 0.5;

      const pulse = Math.max(a.linkPulse || 0, b.linkPulse || 0);
      ctx.strokeStyle = pulse > 0
        ? "rgba(255, 228, 230, " + (0.45 + pulse * 0.55).toFixed(2) + ")"
        : "rgba(251, 113, 133, 0.36)";
      ctx.lineWidth = pulse > 0 ? 2.6 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -time * 24;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);

      if (pulse > 0) {
        const t = 1 - pulse;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawBlocks(ctx, blocks, time) {
    drawMovingTracks(ctx, blocks);
    drawLinkedTethers(ctx, blocks, time);

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (blk.destroyed) continue;

      const rect = BB.Physics.getBlockRect(blk);
      const sc = blk.scaleAnim !== undefined ? blk.scaleAnim : 1;
      const w = rect.w * sc;
      const h = rect.h * sc;
      const x = rect.x + (rect.w - w) * 0.5;
      const y = rect.y + (rect.h - h) * 0.5;

      drawSingleBlock(ctx, blk, x, y, w, h, time);
    }
  }

  function drawPaddle(ctx, paddle, state, time) {
    const x = paddle.x - paddle.w * 0.5;
    const y = paddle.y - paddle.h * 0.5;
    const w = paddle.w;
    const h = paddle.h;

    ctx.save();
    ctx.shadowColor = state.magnetTimer > 0 ? "#c084fc" : "#38bdf8";
    ctx.shadowBlur = 14;

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "#e0f2fe");
    grad.addColorStop(0.35, state.magnetTimer > 0 ? "#a855f7" : "#0ea5e9");
    grad.addColorStop(1, "#1e1b4b");

    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, w, h, h * 0.5);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = state.wideTimer > 0 ? "#818cf8" : "#38bdf8";
    roundRectPath(ctx, x + 2, y + 2, 12, h - 4, 5);
    ctx.fill();
    roundRectPath(ctx, x + w - 14, y + 2, 12, h - 4, 5);
    ctx.fill();

    if (state.laserTimer > 0) {
      const offset = w * 0.36;
      [-offset, offset].forEach(function (dx) {
        const cx = paddle.x + dx;
        ctx.fillStyle = "#f43f5e";
        roundRectPath(ctx, cx - 3.5, y - 6, 7, 9, 2);
        ctx.fill();
        ctx.fillStyle = "#fecdd3";
        ctx.fillRect(cx - 1.5, y - 8, 3, 3);
      });
    }

    if (state.magnetTimer > 0) {
      const pulse = (time * 3) % 1;
      ctx.strokeStyle = "rgba(216, 180, 254, " + (0.65 * (1 - pulse)).toFixed(2) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(paddle.x, paddle.y - 4, 24 + pulse * 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawGhostPaddle(ctx, ghostPaddle) {
    if (!ghostPaddle || !ghostPaddle.active || ghostPaddle.alpha <= 0.01) return;
    const x = ghostPaddle.x - ghostPaddle.w * 0.5;
    const y = ghostPaddle.y - ghostPaddle.h * 0.5;
    const w = ghostPaddle.w;
    const h = ghostPaddle.h;

    ctx.save();
    ctx.globalAlpha = ghostPaddle.alpha * 0.72;
    ctx.shadowColor = "#a78bfa";
    ctx.shadowBlur = 12;

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "#ddd6fe");
    grad.addColorStop(0.5, "#8b5cf6");
    grad.addColorStop(1, "rgba(76, 29, 149, 0.4)");

    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, w, h, h * 0.5);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "#ede9fe";
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawLasers(ctx, bolts) {
    if (!bolts || bolts.length === 0) return;
    ctx.save();
    ctx.shadowColor = "#fb7185";
    ctx.shadowBlur = 10;
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      ctx.fillStyle = "#fda4af";
      roundRectPath(ctx, b.x - 2.5, b.y - 10, 5, 20, 2.5);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(b.x - 1, b.y - 8, 2, 16);
    }
    ctx.restore();
  }

  function drawAimGuide(ctx, ball, state) {
    const speed = ball.baseSpeed || BB.Physics.WORLD.minSpeed;
    const vel = BB.Physics.computeLaunchVelocity(state.aimAngle || 0, speed);
    const ux = vel.vx / speed;
    const uy = vel.vy / speed;

    const startDist = ball.r + 5;
    const endDist = 92;
    const sx = ball.x + ux * startDist;
    const sy = ball.y + uy * startDist;
    const ex = ball.x + ux * endDist;
    const ey = ball.y + uy * endDist;

    ctx.save();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.88)";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    const headLen = 9;
    const angle = Math.atan2(uy, ux);
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.moveTo(ex + ux * 3, ey + uy * 3);
    ctx.lineTo(
      ex - headLen * Math.cos(angle - Math.PI / 6),
      ey - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      ex - headLen * Math.cos(angle + Math.PI / 6),
      ey - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBalls(ctx, balls, state, time) {
    const isFire = state.fireTimer > 0;
    const isExplosive = state.explosiveBallTimer > 0;
    const isSlow = state.slowTimer > 0;

    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i];

      for (let t = 0; t < ball.trail.length; t++) {
        const pt = ball.trail[t];
        const ratio = (t + 1) / ball.trail.length;
        ctx.fillStyle = isFire
          ? "rgba(249, 115, 22, " + (ratio * 0.3).toFixed(2) + ")"
          : isExplosive
          ? "rgba(251, 146, 60, " + (ratio * 0.25).toFixed(2) + ")"
          : isSlow
          ? "rgba(45, 212, 191, " + (ratio * 0.24).toFixed(2) + ")"
          : "rgba(56, 189, 248, " + (ratio * 0.22).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ball.r * (0.45 + ratio * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      if (isExplosive) {
        ctx.save();
        const pulse = 1 + Math.sin(time * 12) * 0.22;
        ctx.strokeStyle = "rgba(254, 240, 138, 0.78)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, (ball.r + 4.5) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.shadowColor = isFire ? "#f97316" : isExplosive ? "#fb923c" : isSlow ? "#2dd4bf" : "#7dd3fc";
      ctx.shadowBlur = isFire || isExplosive ? 16 : 11;

      const bGrad = ctx.createRadialGradient(
        ball.x - ball.r * 0.3,
        ball.y - ball.r * 0.3,
        1,
        ball.x,
        ball.y,
        ball.r
      );
      if (isFire) {
        bGrad.addColorStop(0, "#fef08a");
        bGrad.addColorStop(0.55, "#f97316");
        bGrad.addColorStop(1, "#dc2626");
      } else if (isExplosive) {
        bGrad.addColorStop(0, "#ffffff");
        bGrad.addColorStop(0.5, "#fb923c");
        bGrad.addColorStop(1, "#9a3412");
      } else if (isSlow) {
        bGrad.addColorStop(0, "#ffffff");
        bGrad.addColorStop(0.6, "#2dd4bf");
        bGrad.addColorStop(1, "#0f766e");
      } else {
        bGrad.addColorStop(0, "#ffffff");
        bGrad.addColorStop(0.65, "#bae6fd");
        bGrad.addColorStop(1, "#0284c7");
      }

      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (ball.latched) {
        drawAimGuide(ctx, ball, state);
      }
    }
  }

  function drawShield(ctx, active, w, time) {
    if (!active) return;
    const y = BB.Physics.WORLD.shieldY;
    ctx.save();
    const alpha = 0.65 + Math.sin(time * 6) * 0.2;
    ctx.strokeStyle = "rgba(34, 211, 238, " + alpha.toFixed(2) + ")";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(w - 12, y);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * High-contrast luminous vector icons drawn inside the dark medallion recess
   * of each power-up capsule so every symbol pops clearly at all sizes.
   */
  function drawPowerUpSymbol(ctx, type, cx, cy) {
    const st = POWERUP_STYLES[type] || { iconColor: "#38bdf8" };
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.65;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (type) {
      case "multiball": {
        const balls = [
          { x: cx, y: cy - 3.6, c: "#ffffff" },
          { x: cx - 5.0, y: cy + 3.0, c: st.iconColor },
          { x: cx + 5.0, y: cy + 3.0, c: st.iconColor }
        ];
        balls.forEach(function (pt) {
          ctx.fillStyle = pt.c;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.7, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case "wide": {
        ctx.fillStyle = st.iconColor;
        roundRectPath(ctx, cx - 5.5, cy - 1.8, 11, 3.6, 1.5);
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(cx - 7.5, cy);
        ctx.lineTo(cx - 13.0, cy);
        ctx.moveTo(cx - 10.2, cy - 2.8);
        ctx.lineTo(cx - 13.2, cy);
        ctx.lineTo(cx - 10.2, cy + 2.8);

        ctx.moveTo(cx + 7.5, cy);
        ctx.lineTo(cx + 13.0, cy);
        ctx.moveTo(cx + 10.2, cy - 2.8);
        ctx.lineTo(cx + 13.2, cy);
        ctx.lineTo(cx + 10.2, cy + 2.8);
        ctx.stroke();
        break;
      }
      case "slow": {
        ctx.strokeStyle = st.iconColor;
        ctx.beginPath();
        ctx.arc(cx, cy + 0.8, 6.0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(cx - 2.2, cy - 6.8);
        ctx.lineTo(cx + 2.2, cy - 6.8);
        ctx.moveTo(cx, cy + 0.8);
        ctx.lineTo(cx, cy - 2.8);
        ctx.moveTo(cx, cy + 0.8);
        ctx.lineTo(cx + 3.2, cy + 2.0);
        ctx.stroke();
        break;
      }
      case "fire": {
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 7.4);
        ctx.bezierCurveTo(cx + 5.8, cy - 2.4, cx + 6.6, cy + 3.6, cx, cy + 6.8);
        ctx.bezierCurveTo(cx - 6.6, cy + 3.6, cx - 5.8, cy - 2.4, cx, cy - 7.4);
        ctx.fill();

        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 2.6);
        ctx.bezierCurveTo(cx + 2.8, cy + 0.2, cx + 3.0, cy + 3.8, cx, cy + 5.4);
        ctx.bezierCurveTo(cx - 3.0, cy + 3.8, cx - 2.8, cy + 0.2, cx, cy - 2.6);
        ctx.fill();
        break;
      }
      case "life": {
        // Vivid rose-pink heart paired with crisp white '+' symbol
        const hx = cx - 4.2;
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.moveTo(hx, cy + 5.4);
        ctx.bezierCurveTo(hx - 6.8, cy + 0.4, hx - 5.4, cy - 5.4, hx, cy - 2.0);
        ctx.bezierCurveTo(hx + 5.4, cy - 5.4, hx + 6.8, cy + 0.4, hx, cy + 5.4);
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(cx + 6.5, cy - 3.4);
        ctx.lineTo(cx + 6.5, cy + 3.4);
        ctx.moveTo(cx + 3.1, cy);
        ctx.lineTo(cx + 9.9, cy);
        ctx.stroke();
        break;
      }
      case "shield": {
        ctx.fillStyle = "rgba(34, 211, 238, 0.28)";
        ctx.strokeStyle = "#67e8f9";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6.6);
        ctx.lineTo(cx + 6.0, cy - 4.0);
        ctx.lineTo(cx + 5.2, cy + 1.8);
        ctx.lineTo(cx, cy + 6.6);
        ctx.lineTo(cx - 5.2, cy + 1.8);
        ctx.lineTo(cx - 6.0, cy - 4.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 4.0);
        ctx.lineTo(cx, cy + 4.0);
        ctx.stroke();
        break;
      }
      case "magnet": {
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy - 0.6, 4.8, Math.PI, 0, false);
        ctx.lineTo(cx + 4.8, cy + 5.2);
        ctx.moveTo(cx - 4.8, cy - 0.6);
        ctx.lineTo(cx - 4.8, cy + 5.2);
        ctx.stroke();

        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(cx - 6.3, cy + 2.8, 3.0, 2.8);
        ctx.fillRect(cx + 3.3, cy + 2.8, 3.0, 2.8);
        break;
      }
      case "double": {
        ctx.fillStyle = "#fef08a";
        ctx.font = "900 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("2×", cx, cy + 0.6);
        break;
      }
      case "laser": {
        ctx.strokeStyle = "#fda4af";
        ctx.lineWidth = 2.1;
        [-4.8, 4.8].forEach(function (dx) {
          ctx.beginPath();
          ctx.moveTo(cx + dx, cy + 5.6);
          ctx.lineTo(cx + dx, cy - 3.6);
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(cx + dx - 2.2, cy - 3.0);
          ctx.lineTo(cx + dx, cy - 6.6);
          ctx.lineTo(cx + dx + 2.2, cy - 3.0);
          ctx.closePath();
          ctx.fill();
        });
        break;
      }
      case "explosiveBall": {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2);
          ctx.lineTo(cx + Math.cos(a) * 7.6, cy + Math.sin(a) * 7.6);
          ctx.stroke();
        }
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx - 1.1, cy - 1.1, 1.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "ghostPaddle": {
        ctx.strokeStyle = "#ddd6fe";
        ctx.setLineDash([2.5, 2]);
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(cx - 8.0, cy - 3.0);
        ctx.lineTo(cx + 8.0, cy - 3.0);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#38bdf8";
        roundRectPath(ctx, cx - 10.5, cy + 1.4, 21, 3.6, 1.8);
        ctx.fill();
        break;
      }
      default:
        break;
    }

    ctx.restore();
  }

  /**
   * Shared single power-up capsule renderer with inner dark emblem medallion
   * used in gameplay, HUD chips, and the Instructions legend.
   */
  function drawSinglePowerUp(ctx, type, cx, cy, w, h, withGlow) {
    const st = POWERUP_STYLES[type] || { color: "#0284c7", accent: "#7dd3fc" };
    const x = cx - w * 0.5;
    const y = cy - h * 0.5;

    ctx.save();
    if (withGlow) {
      ctx.shadowColor = st.accent;
      ctx.shadowBlur = 11;
    }

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, st.accent);
    grad.addColorStop(0.35, st.color);
    grad.addColorStop(1, "#090d24");

    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, w, h, h * 0.5);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Inner dark emblem medallion for crisp high-contrast icon readability
    const padX = Math.max(3, w * 0.11);
    const padY = Math.max(2.5, h * 0.14);
    ctx.fillStyle = "rgba(8, 12, 30, 0.86)";
    roundRectPath(ctx, x + padX, y + padY, w - padX * 2, h - padY * 2, (h - padY * 2) * 0.5);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h * 0.5);
    ctx.stroke();

    drawPowerUpSymbol(ctx, type, cx, cy);
    ctx.restore();
  }

  function drawPowerUps(ctx, drops) {
    for (let i = 0; i < drops.length; i++) {
      const p = drops[i];
      drawSinglePowerUp(ctx, p.type, p.x, p.y, 44, 23, true);
    }
  }

  function drawEffects(ctx, particles, popups) {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      if (pt.ring) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1.8 - alpha), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillRect(pt.x - pt.r * 0.5, pt.y - pt.r * 0.5, pt.r, pt.r);
      }
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < popups.length; i++) {
      const pop = popups[i];
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color || "#fef08a";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 4;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function renderBlockPreview(canvas, type) {
    if (!canvas || !BB.Levels || !BB.Levels.BLOCK_MECHANICS_CONFIG[type]) return;
    const def = BB.Levels.BLOCK_MECHANICS_CONFIG[type];
    const logW = 54;
    const logH = 26;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = logW * dpr;
    canvas.height = logH * dpr;
    const pctx = canvas.getContext("2d");
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, logW, logH);

    const sampleBlock = {
      type: type,
      hp: def.hp,
      maxHp: def.hp,
      color: def.color,
      accent: def.accent,
      regenTimer: type === "regenerating" ? 4.5 : 0,
      regenDuration: 6.5,
      phaseActive: true,
      phaseTimer: 0,
      isSplitChild: false,
      hitFlash: 0
    };
    drawSingleBlock(pctx, sampleBlock, 1, 1, 52, 24, 0.35);
  }

  function renderPowerUpPreview(canvas, type, customW, customH) {
    if (!canvas || !POWERUP_STYLES[type]) return;
    const logW = customW || 48;
    const logH = customH || 25;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = logW * dpr;
    canvas.height = logH * dpr;
    const pctx = canvas.getContext("2d");
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, logW, logH);

    drawSinglePowerUp(pctx, type, logW * 0.5, logH * 0.5, logW - 4, logH - 2, false);
  }

  function render(ctx, state, time, dt) {
    const W = BB.Physics.WORLD.width;
    const H = BB.Physics.WORLD.height;

    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = state.shakeIntensity * (state.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawBackground(ctx, W, H, time, dt);
    drawBlocks(ctx, state.blocks, time);
    drawShield(ctx, state.shieldActive, W, time);
    drawLasers(ctx, state.laserBolts);
    drawPowerUps(ctx, state.drops);
    drawGhostPaddle(ctx, state.ghostPaddle);
    drawPaddle(ctx, state.paddle, state, time);
    drawBalls(ctx, state.balls, state, time);
    drawEffects(ctx, state.particles, state.popups);

    ctx.restore();
  }

  BB.Renderer = {
    POWERUP_STYLES,
    drawSingleBlock,
    drawSinglePowerUp,
    drawPowerUpSymbol,
    renderBlockPreview,
    renderPowerUpPreview,
    render
  };
})(window);
