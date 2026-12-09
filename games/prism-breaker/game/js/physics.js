/* ==========================================================================
   PRISM BREAKER — Framerate-Independent Sub-Stepped Physics Engine
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  const WORLD = {
    width: 540,
    height: 960,
    gridLeft: 20,
    gridTop: 112,
    cellW: 52,
    cellH: 24,
    gapX: 4,
    gapY: 4,
    paddleY: 856,
    paddleH: 16,
    basePaddleW: 104,
    ballRadius: 9,
    minSpeed: 335,
    maxSpeed: 780,
    shieldY: 916
  };

  // Minimum 14-degree angle from both horizontal and vertical axes
  const MIN_AXIS_SIN = 0.242;
  const MAX_AXIS_COS = Math.sqrt(1 - MIN_AXIS_SIN * MIN_AXIS_SIN);
  const MIN_AIM_RAD = Math.asin(MIN_AXIS_SIN);
  const MAX_LAUNCH_RAD = (56 * Math.PI) / 180;

  // Central configuration for the smooth automatic pendulum aimer
  const AIM_CONFIG = {
    sweepFrequency: 1.65,       // Smooth harmonic sweep speed (rad/s)
    minAngleRad: MIN_AIM_RAD,   // Compatibility: minimum rebound angle, not launch angle
    maxAngleRad: MAX_LAUNCH_RAD,// Maximum spread angle (~56 deg)
    centerGlideMult: 1.0,       // No deadzone or acceleration through centre
    startPhase: -0.45           // Initial pendulum phase
  };

  // Central timing & behavior parameters for special block mechanics
  const BLOCK_TIMING_CONFIG = {
    phasing: {
      activeDuration: 3.0,
      inactiveDuration: 1.5,
      warningThreshold: 0.65
    },
    moving: {
      defaultSpeed: 68
    },
    regenerating: {
      duration: 6.5
    }
  };

  function getBlockRect(block) {
    const baseX = WORLD.gridLeft + block.col * (WORLD.cellW + WORLD.gapX);
    const baseY = WORLD.gridTop + block.row * (WORLD.cellH + WORLD.gapY);

    if (block.type === "moving") {
      const x = typeof block.currentX === "number" ? block.currentX : baseX;
      return { x: x, y: baseY, w: WORLD.cellW, h: WORLD.cellH };
    }

    if (block.type === "splitting" && block.isSplitChild) {
      return {
        x: typeof block.customX === "number" ? block.customX : baseX,
        y: baseY + 1,
        w: typeof block.customW === "number" ? block.customW : 24,
        h: typeof block.customH === "number" ? block.customH : WORLD.cellH - 2
      };
    }

    return {
      x: baseX,
      y: baseY,
      w: WORLD.cellW,
      h: WORLD.cellH
    };
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function ballOverlapsRect(ball, rect) {
    const closestX = clamp(ball.x, rect.x, rect.x + rect.w);
    const closestY = clamp(ball.y, rect.y, rect.y + rect.h);
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    return dx * dx + dy * dy <= ball.r * ball.r;
  }

  /**
   * Prevents infinite horizontal or vertical bounce loops by clamping the
   * normalized direction vector to at least 14 degrees from both axes
   * BEFORE scaling by total speed.
   */
  function enforceAngleBounds(ball, targetSpeed) {
    const rawMag = Math.hypot(ball.vx, ball.vy);
    const speed = targetSpeed || rawMag || WORLD.minSpeed;

    let ux;
    let uy;
    if (rawMag < 1e-6) {
      ux = MIN_AXIS_SIN;
      uy = -MAX_AXIS_COS;
    } else {
      ux = ball.vx / rawMag;
      uy = ball.vy / rawMag;
    }

    const sx = ux >= 0 ? 1 : -1;
    const sy = uy >= 0 ? 1 : -1;

    if (Math.abs(ux) < MIN_AXIS_SIN) {
      ux = sx * MIN_AXIS_SIN;
      uy = sy * MAX_AXIS_COS;
    } else if (Math.abs(uy) < MIN_AXIS_SIN) {
      uy = sy * MIN_AXIS_SIN;
      ux = sx * MAX_AXIS_COS;
    }

    ball.vx = ux * speed;
    ball.vy = uy * speed;
  }

  /**
   * Single deterministic source of truth for launch direction & velocity.
   * Shared identically by the automatic aim arrow and actual ball launch
   * (new game, next level, life lost, and Magnet catch).
   */
  function computeLaunchVelocity(aimAngleRad, speed) {
    const spd = speed || WORLD.minSpeed;
    const clampedAngle = clamp(aimAngleRad || 0, -AIM_CONFIG.maxAngleRad, AIM_CONFIG.maxAngleRad);
    const vel = {
      vx: spd * Math.sin(clampedAngle),
      vy: -spd * Math.cos(clampedAngle)
    };
    return vel;
  }

  // Free flight changes speed, not direction. Rebounds still enforce anti-loop angles.
  function normalizeSpeed(ball, speed) {
    const mag = Math.hypot(ball.vx, ball.vy);
    if (mag < 1e-6) {
      enforceAngleBounds(ball, speed);
    } else {
      ball.vx *= speed / mag;
      ball.vy *= speed / mag;
    }
  }

  function syncLatchedBall(ball, paddle) {
    const halfW = paddle.w * 0.5;
    ball.latchOffset = clamp(ball.latchOffset || 0, -halfW + ball.r, halfW - ball.r);
    ball.x = paddle.x + ball.latchOffset;
    ball.y = paddle.y - paddle.h * 0.5 - ball.r - 0.5;
  }

  function releaseLatchedBall(ball, paddle, angle) {
    syncLatchedBall(ball, paddle);
    const vel = computeLaunchVelocity(angle, ball.baseSpeed);
    ball.vx = vel.vx;
    ball.vy = vel.vy;
    ball.latched = false;
    ball.caughtByMagnet = false;
    ball.latchTimer = 0;
    ball.trail = [];
  }

  function resolveWallCollisions(ball, callbacks) {
    let bounced = false;
    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      bounced = true;
    } else if (ball.x + ball.r > WORLD.width) {
      ball.x = WORLD.width - ball.r;
      ball.vx = -Math.abs(ball.vx);
      bounced = true;
    }

    if (ball.y - ball.r < 68) {
      ball.y = 68 + ball.r;
      ball.vy = Math.abs(ball.vy);
      bounced = true;
    }

    if (bounced) {
      enforceAngleBounds(ball);
      if (callbacks && callbacks.onWall) callbacks.onWall(ball);
    }
  }

  function resolvePaddleCollision(ball, paddle, hasMagnet, callbacks) {
    if (ball.vy <= 0) return false;

    const halfW = paddle.w * 0.5;
    const halfH = paddle.h * 0.5;
    const closestX = clamp(ball.x, paddle.x - halfW, paddle.x + halfW);
    const closestY = clamp(ball.y, paddle.y - halfH, paddle.y + halfH);

    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    if (dx * dx + dy * dy > ball.r * ball.r) return false;

    // Place ball cleanly above paddle top
    ball.y = paddle.y - halfH - ball.r - 0.5;

    let offset = clamp((ball.x - paddle.x) / halfW, -0.94, 0.94);
    if (Math.abs(offset) < 0.06) {
      offset = offset >= 0 ? 0.07 : -0.07;
    }

    const maxBounceRad = (64 * Math.PI) / 180;
    const angle = offset * maxBounceRad;
    const speed = Math.hypot(ball.vx, ball.vy);

    ball.vx = speed * Math.sin(angle);
    ball.vy = -speed * Math.cos(angle);
    enforceAngleBounds(ball, speed);

    if (ball.piercedIds) ball.piercedIds.clear();

    let caughtByMagnet = false;
    if (hasMagnet) {
      ball.vx = 0;
      ball.vy = 0;
      ball.latched = true;
      ball.caughtByMagnet = true;
      ball.latchOffset = clamp(ball.x - paddle.x, -halfW + ball.r, halfW - ball.r);
      ball.latchTimer = 4.0;
      syncLatchedBall(ball, paddle);
      ball.trail = [];
      caughtByMagnet = true;
    }

    if (callbacks && callbacks.onPaddle) {
      callbacks.onPaddle(ball, caughtByMagnet, offset);
    }
    return true;
  }

  /**
   * Ghost Paddle only reflects downward-moving balls (vy > 0).
   * Upward-moving balls pass through freely so a ball can never get trapped.
   */
  function resolveGhostPaddleCollision(ball, ghostPaddle, callbacks) {
    if (!ghostPaddle || !ghostPaddle.active || ball.vy <= 0) return false;

    const halfW = ghostPaddle.w * 0.5;
    const halfH = ghostPaddle.h * 0.5;
    const closestX = clamp(ball.x, ghostPaddle.x - halfW, ghostPaddle.x + halfW);
    const closestY = clamp(ball.y, ghostPaddle.y - halfH, ghostPaddle.y + halfH);

    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    if (dx * dx + dy * dy > ball.r * ball.r) return false;

    ball.y = ghostPaddle.y - halfH - ball.r - 0.5;
    let offset = clamp((ball.x - ghostPaddle.x) / halfW, -0.9, 0.9);
    if (Math.abs(offset) < 0.06) offset = offset >= 0 ? 0.07 : -0.07;

    const angle = offset * ((56 * Math.PI) / 180);
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = speed * Math.sin(angle);
    ball.vy = -speed * Math.cos(angle);
    enforceAngleBounds(ball, speed);

    if (ball.piercedIds) ball.piercedIds.clear();
    if (callbacks && callbacks.onGhostPaddle) callbacks.onGhostPaddle(ball);
    return true;
  }

  function resolveBlockCollisions(ball, blocks, isFireBall, callbacks) {
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (blk.destroyed) continue;
      if (blk.type === "phasing" && !blk.phaseActive) continue;
      if (blk.spawnGrace && blk.spawnGrace > 0) continue;

      const rect = getBlockRect(blk);
      const closestX = clamp(ball.x, rect.x, rect.x + rect.w);
      const closestY = clamp(ball.y, rect.y, rect.y + rect.h);
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq > ball.r * ball.r) continue;

      const isDestructible = blk.type !== "unbreakable";

      // Fireball pierces right through destructible blocks without bouncing
      if (isFireBall && isDestructible) {
        if (!ball.piercedIds) ball.piercedIds = new Set();
        if (!ball.piercedIds.has(blk.id)) {
          ball.piercedIds.add(blk.id);
          if (callbacks && callbacks.onBlockHit) {
            callbacks.onBlockHit(blk, rect, ball, true);
          }
        }
        continue;
      }

      // Standard bounce resolution (including corner deflection)
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = ball.r - dist + 0.4;
        ball.x += nx * overlap;
        ball.y += ny * overlap;

        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
        }
      } else {
        ball.vy = -ball.vy;
      }

      enforceAngleBounds(ball);
      if (callbacks && callbacks.onBlockHit) {
        callbacks.onBlockHit(blk, rect, ball, false);
      }
      break;
    }
  }

  function updateSpecialBlocks(state, dt, callbacks) {
    const blocks = state.blocks;
    const pCfg = BLOCK_TIMING_CONFIG.phasing;

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (blk.destroyed) continue;

      if (blk.hitFlash > 0) blk.hitFlash = Math.max(0, blk.hitFlash - dt * 4);
      if (blk.scaleAnim < 1) blk.scaleAnim = Math.min(1, blk.scaleAnim + dt * 4.5);
      if (blk.spawnGrace && blk.spawnGrace > 0) {
        blk.spawnGrace = Math.max(0, blk.spawnGrace - dt);
      }
      if (blk.linkPulse && blk.linkPulse > 0) {
        blk.linkPulse = Math.max(0, blk.linkPulse - dt * 2.5);
      }

      // Regenerating block timer
      if (blk.type === "regenerating" && blk.hp < blk.maxHp) {
        blk.regenTimer += dt;
        if (blk.regenTimer >= (blk.regenDuration || BLOCK_TIMING_CONFIG.regenerating.duration)) {
          blk.hp = blk.maxHp;
          blk.regenTimer = 0;
          blk.hitFlash = 0.8;
          if (callbacks && callbacks.onBlockRegen) {
            callbacks.onBlockRegen(blk, getBlockRect(blk));
          }
        }
      }

      // Moving block horizontal patrol
      if (blk.type === "moving") {
        const minX = WORLD.gridLeft + blk.trackMinCol * (WORLD.cellW + WORLD.gapX);
        const maxX = WORLD.gridLeft + blk.trackMaxCol * (WORLD.cellW + WORLD.gapX);
        if (typeof blk.currentX !== "number") {
          blk.currentX = WORLD.gridLeft + blk.col * (WORLD.cellW + WORLD.gapX);
        }
        if (maxX > minX) {
          const spd = blk.moveSpeed || BLOCK_TIMING_CONFIG.moving.defaultSpeed;
          let nextX = blk.currentX + blk.moveDir * spd * dt;
          if (nextX <= minX) {
            nextX = minX;
            blk.moveDir = 1;
          } else if (nextX >= maxX) {
            nextX = maxX;
            blk.moveDir = -1;
          }

          const testRect = {
            x: nextX,
            y: WORLD.gridTop + blk.row * (WORLD.cellH + WORLD.gapY),
            w: WORLD.cellW,
            h: WORLD.cellH
          };
          let blocked = false;
          for (let j = 0; j < blocks.length; j++) {
            const other = blocks[j];
            if (other === blk || other.destroyed || other.row !== blk.row) continue;
            const oRect = getBlockRect(other);
            if (testRect.x < oRect.x + oRect.w + 2 && testRect.x + testRect.w + 2 > oRect.x) {
              blocked = true;
              break;
            }
          }
          if (blocked) {
            blk.moveDir = -blk.moveDir;
          } else {
            blk.currentX = nextX;
          }
        }
      }

      // Phasing block cyclic state transition with anti-ball-trap safety
      if (blk.type === "phasing") {
        blk.phaseTimer += dt;
        const limit = blk.phaseActive ? pCfg.activeDuration : pCfg.inactiveDuration;

        if (blk.phaseTimer >= limit) {
          if (blk.phaseActive) {
            blk.phaseActive = false;
            blk.phaseTimer = 0;
            blk.phasePendingSolid = false;
            if (callbacks && callbacks.onBlockPhase) callbacks.onBlockPhase(blk, false);
          } else {
            const rect = getBlockRect(blk);
            let ballInside = false;
            for (let b = 0; b < state.balls.length; b++) {
              if (ballOverlapsRect(state.balls[b], rect)) {
                ballInside = true;
                break;
              }
            }
            if (ballInside) {
              blk.phasePendingSolid = true;
              blk.phaseTimer = limit;
            } else {
              blk.phaseActive = true;
              blk.phasePendingSolid = false;
              blk.phaseTimer = 0;
              if (callbacks && callbacks.onBlockPhase) callbacks.onBlockPhase(blk, true);
            }
          }
        }
      }
    }
  }

  /**
   * Advances simulation by `dt` seconds using sub-steps <= 3.5px
   * so high-speed balls never tunnel through blocks or paddles.
   */
  function step(state, dt, callbacks) {
    updateSpecialBlocks(state, dt, callbacks);
    const blocks = state.blocks;

    for (let b = state.balls.length - 1; b >= 0; b--) {
      const ball = state.balls[b];

      if (ball.latched) {
        syncLatchedBall(ball, state.paddle);
        if (ball.caughtByMagnet) {
          ball.latchTimer -= dt;
          if (ball.latchTimer <= 0 || state.magnetTimer <= 0) {
            releaseLatchedBall(ball, state.paddle, state.aimAngle);
          }
        }
        continue;
      }

      const speedMult = state.slowTimer > 0 ? 0.72 : 1.0;
      const targetSpeed = clamp(ball.baseSpeed * speedMult, WORLD.minSpeed, WORLD.maxSpeed);
      normalizeSpeed(ball, targetSpeed);

      const totalDist = targetSpeed * dt;
      const subSteps = Math.max(1, Math.ceil(totalDist / 3.5));
      const subDt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        resolveWallCollisions(ball, callbacks);
        if (state.ghostPaddle && state.ghostPaddle.active) {
          resolveGhostPaddleCollision(ball, state.ghostPaddle, callbacks);
        }
        resolvePaddleCollision(ball, state.paddle, state.magnetTimer > 0, callbacks);
        if (ball.latched) break;
        resolveBlockCollisions(ball, blocks, state.fireTimer > 0, callbacks);

        if (ball.vy > 0 && ball.y + ball.r >= WORLD.shieldY && state.shieldActive) {
          state.shieldActive = false;
          ball.y = WORLD.shieldY - ball.r - 1;
          ball.vy = -Math.abs(ball.vy);
          enforceAngleBounds(ball, targetSpeed);
          if (callbacks && callbacks.onShieldSave) callbacks.onShieldSave(ball);
        }

        if (ball.y - ball.r > WORLD.height + 10) {
          state.balls.splice(b, 1);
          if (callbacks && callbacks.onBallLost) callbacks.onBallLost(ball);
          break;
        }
      }

      if (state.balls[b] === ball && !ball.latched) {
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 9) ball.trail.shift();
      }
    }
  }

  BB.Physics = {
    WORLD,
    MIN_AXIS_SIN,
    MIN_AIM_RAD,
    MAX_LAUNCH_RAD,
    AIM_CONFIG,
    BLOCK_TIMING_CONFIG,
    getBlockRect,
    clamp,
    ballOverlapsRect,
    enforceAngleBounds,
    computeLaunchVelocity,
    syncLatchedBall,
    releaseLatchedBall,
    step
  };
})(window);
