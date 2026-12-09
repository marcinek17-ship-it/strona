(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  /**
   * Creates a clean, deterministic simulation state for a level at startTime.
   * Used identically by live gameplay, aim preview, and the solver.
   */
  function createSimState(level, startTime) {
    return {
      level: level,
      x: level.ball.x,
      y: level.ball.y,
      vx: 0,
      vy: 0,
      moving: false,
      time: startTime || 0,
      shotElapsed: 0,
      bounces: 0,
      outcome: 'idle', // 'idle' | 'rolling' | 'sink' | 'miss' | 'water' | 'timeout'
      portalCooldown: 0,
      lastPortalExitId: null,
      bumperCooldowns: {},
      pressedButtons: {},
      openedGates: {},
      inSand: false,
      inIce: false,
      inBoost: false,
      portalUses: 0,
      bumperHits: 0,
      buttonHits: 0,
      events: []
    };
  }

  function launch(simState, vx, vy) {
    const C = NS.CONFIG;
    let spd = Math.hypot(vx, vy);
    if (spd > C.MAX_SPEED) {
      const k = C.MAX_SPEED / spd;
      vx *= k;
      vy *= k;
    }
    simState.vx = vx;
    simState.vy = vy;
    simState.moving = true;
    simState.shotElapsed = 0;
    simState.bounces = 0;
    simState.outcome = 'rolling';
    simState.portalCooldown = 0;
    simState.lastPortalExitId = null;
    simState.bumperCooldowns = {};
    simState.pressedButtons = {};
    simState.openedGates = {};
    simState.events = [];
  }

  function clampSpeed(simState) {
    const maxS = NS.CONFIG.MAX_SPEED;
    const s2 = simState.vx * simState.vx + simState.vy * simState.vy;
    if (s2 > maxS * maxS) {
      const k = maxS / Math.sqrt(s2);
      simState.vx *= k;
      simState.vy *= k;
    }
  }

  function pushEvent(simState, recordEvents, ev) {
    if (recordEvents) {
      simState.events.push(ev);
    }
  }

  /**
   * Checks if position (x, y) overlaps any solid static wall or closed gate.
   * Used to prevent portal exits from placing the ball inside solid geometry.
   */
  function resolvePortalExitSafe(simState, x, y, dirX, dirY) {
    const C = NS.CONFIG;
    const Obs = NS.Obstacles;
    const R = C.BALL_RADIUS;
    const maxX = (simState.level.boardWidth || C.BOARD_WIDTH) - C.RAIL_THICKNESS;
    const maxY = (simState.level.boardHeight || C.BOARD_HEIGHT) - C.RAIL_THICKNESS;
    let px = Obs.clamp(x, C.PLAY_MIN_X + R + 0.5, maxX - R - 0.5);
    let py = Obs.clamp(y, C.PLAY_MIN_Y + R + 0.5, maxY - R - 0.5);

    const level = simState.level;
    for (let iter = 0; iter < 5; iter++) {
      let pushed = false;
      for (let i = 0; i < level.walls.length; i++) {
        const w = level.walls[i];
        const hit = Obs.circleVsOBB(px, py, R, w.x, w.y, w.w, w.h, w.angle);
        if (hit) {
          px += hit.nx * (hit.penetration + 0.6);
          py += hit.ny * (hit.penetration + 0.6);
          pushed = true;
        }
      }
      for (let i = 0; i < level.gates.length; i++) {
        const g = level.gates[i];
        if (simState.openedGates[g.id]) continue;
        const hit = Obs.circleVsOBB(px, py, R, g.x, g.y, g.w, g.h, g.angle);
        if (hit) {
          px += hit.nx * (hit.penetration + 0.6);
          py += hit.ny * (hit.penetration + 0.6);
          pushed = true;
        }
      }
      px = Obs.clamp(px, C.PLAY_MIN_X + R + 0.5, maxX - R - 0.5);
      py = Obs.clamp(py, C.PLAY_MIN_Y + R + 0.5, maxY - R - 0.5);
      if (!pushed) break;
    }
    return { x: px, y: py };
  }

  /**
   * Performs one atomic substep of physics.
   */
  function subStep(simState, dt, recordEvents) {
    const C = NS.CONFIG;
    const Obs = NS.Obstacles;
    const level = simState.level;
    const R = C.BALL_RADIUS;
    const edgeX = (level.boardWidth || C.BOARD_WIDTH) - C.RAIL_THICKNESS;
    const edgeY = (level.boardHeight || C.BOARD_HEIGHT) - C.RAIL_THICKNESS;

    simState.time += dt;
    simState.shotElapsed += dt;

    if (simState.portalCooldown > 0) {
      simState.portalCooldown = Math.max(0, simState.portalCooldown - dt);
    }

    const bKeys = Object.keys(simState.bumperCooldowns);
    for (let i = 0; i < bKeys.length; i++) {
      const k = bKeys[i];
      simState.bumperCooldowns[k] -= dt;
      if (simState.bumperCooldowns[k] <= 0) delete simState.bumperCooldowns[k];
    }

    // 1. Advance position
    simState.x += simState.vx * dt;
    simState.y += simState.vy * dt;

    // 2. Outer rails collision
    const minX = C.PLAY_MIN_X + R;
    const maxX = edgeX - R;
    const minY = C.PLAY_MIN_Y + R;
    const maxY = edgeY - R;

    if (simState.x < minX) {
      simState.x = minX;
      if (simState.vx < 0) {
        const impact = Math.abs(simState.vx);
        simState.vx = -simState.vx * C.RAIL_RESTITUTION;
        simState.bounces++;
        pushEvent(simState, recordEvents, { type: 'bounce', x: C.PLAY_MIN_X, y: simState.y, intensity: impact / 500 });
      }
    } else if (simState.x > maxX) {
      simState.x = maxX;
      if (simState.vx > 0) {
        const impact = Math.abs(simState.vx);
        simState.vx = -simState.vx * C.RAIL_RESTITUTION;
        simState.bounces++;
        pushEvent(simState, recordEvents, { type: 'bounce', x: edgeX, y: simState.y, intensity: impact / 500 });
      }
    }

    if (simState.y < minY) {
      simState.y = minY;
      if (simState.vy < 0) {
        const impact = Math.abs(simState.vy);
        simState.vy = -simState.vy * C.RAIL_RESTITUTION;
        simState.bounces++;
        pushEvent(simState, recordEvents, { type: 'bounce', x: simState.x, y: C.PLAY_MIN_Y, intensity: impact / 500 });
      }
    } else if (simState.y > maxY) {
      simState.y = maxY;
      if (simState.vy > 0) {
        const impact = Math.abs(simState.vy);
        simState.vy = -simState.vy * C.RAIL_RESTITUTION;
        simState.bounces++;
        pushEvent(simState, recordEvents, { type: 'bounce', x: simState.x, y: edgeY, intensity: impact / 500 });
      }
    }

    // 3. Static wooden walls (2 solver passes prevent corner wedging)
    for (let pass = 0; pass < 2; pass++) {
      let anyHit = false;
      for (let i = 0; i < level.walls.length; i++) {
        const w = level.walls[i];
        const hit = Obs.circleVsOBB(simState.x, simState.y, R, w.x, w.y, w.w, w.h, w.angle);
        if (hit) {
          anyHit = true;
          simState.x += hit.nx * (hit.penetration + 0.05);
          simState.y += hit.ny * (hit.penetration + 0.05);
          const vn = simState.vx * hit.nx + simState.vy * hit.ny;
          if (vn < 0) {
            simState.vx -= (1 + C.WALL_RESTITUTION) * vn * hit.nx;
            simState.vy -= (1 + C.WALL_RESTITUTION) * vn * hit.ny;
            simState.bounces++;
            pushEvent(simState, recordEvents, { type: 'bounce', x: hit.cx, y: hit.cy, intensity: Math.abs(vn) / 500 });
          }
        }
      }

      // 4. Closed linked gates
      for (let i = 0; i < level.gates.length; i++) {
        const g = level.gates[i];
        if (simState.openedGates[g.id]) continue;
        const hit = Obs.circleVsOBB(simState.x, simState.y, R, g.x, g.y, g.w, g.h, g.angle);
        if (hit) {
          anyHit = true;
          simState.x += hit.nx * (hit.penetration + 0.05);
          simState.y += hit.ny * (hit.penetration + 0.05);
          const vn = simState.vx * hit.nx + simState.vy * hit.ny;
          if (vn < 0) {
            simState.vx -= (1 + C.GATE_RESTITUTION) * vn * hit.nx;
            simState.vy -= (1 + C.GATE_RESTITUTION) * vn * hit.ny;
            simState.bounces++;
            pushEvent(simState, recordEvents, { type: 'bounce', x: hit.cx, y: hit.cy, intensity: Math.abs(vn) / 500 });
          }
        }
      }
      if (!anyHit) break;
    }

    // 5. Moving gates (includes gate's linear velocity in collision response)
    for (let i = 0; i < level.movingGates.length; i++) {
      const mg = level.movingGates[i];
      const st = Obs.getMovingGateState(mg, simState.time);
      const hit = Obs.circleVsOBB(simState.x, simState.y, R, st.x, st.y, st.w, st.h, st.angle);
      if (hit) {
        simState.x += hit.nx * (hit.penetration + 0.15);
        simState.y += hit.ny * (hit.penetration + 0.15);
        const relVx = simState.vx - st.vx;
        const relVy = simState.vy - st.vy;
        const relVn = relVx * hit.nx + relVy * hit.ny;
        if (relVn < 0) {
          simState.vx -= (1 + C.GATE_RESTITUTION) * relVn * hit.nx;
          simState.vy -= (1 + C.GATE_RESTITUTION) * relVn * hit.ny;
          simState.bounces++;
          pushEvent(simState, recordEvents, { type: 'bounce', x: hit.cx, y: hit.cy, intensity: Math.abs(relVn) / 480 });
        }
      }
    }

    // 6. Rotating obstacles (includes rotational tangential velocity at contact point)
    for (let i = 0; i < level.spinners.length; i++) {
      const sp = level.spinners[i];
      const st = Obs.getSpinnerState(sp, simState.time);
      const hit = Obs.circleVsOBB(simState.x, simState.y, R, st.x, st.y, st.w, st.h, st.angle);
      if (hit) {
        simState.x += hit.nx * (hit.penetration + 0.18);
        simState.y += hit.ny * (hit.penetration + 0.18);
        const armX = hit.cx - st.x;
        const armY = hit.cy - st.y;
        const rotVx = -st.omega * armY;
        const rotVy = st.omega * armX;
        const relVx = simState.vx - rotVx;
        const relVy = simState.vy - rotVy;
        const relVn = relVx * hit.nx + relVy * hit.ny;
        if (relVn < 0) {
          simState.vx -= (1 + C.SPINNER_RESTITUTION) * relVn * hit.nx;
          simState.vy -= (1 + C.SPINNER_RESTITUTION) * relVn * hit.ny;
          simState.bounces++;
          pushEvent(simState, recordEvents, { type: 'bounce', x: hit.cx, y: hit.cy, intensity: Math.abs(relVn) / 480 });
        }
      }
    }

    // 7. Circular spring bumpers (speed boost capped + anti-double-trigger cooldown)
    for (let i = 0; i < level.bumpers.length; i++) {
      const bmp = level.bumpers[i];
      const dx = simState.x - bmp.x;
      const dy = simState.y - bmp.y;
      const minDist = R + bmp.r;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const nx = dx / dist;
        const ny = dy / dist;
        simState.x = bmp.x + nx * (minDist + 0.4);
        simState.y = bmp.y + ny * (minDist + 0.4);

        if (!simState.bumperCooldowns[bmp.id]) {
          const vn = simState.vx * nx + simState.vy * ny;
          if (vn < 0) {
            simState.vx -= 2 * vn * nx;
            simState.vy -= 2 * vn * ny;
          } else {
            // Glancing push outward along normal
            const curS = Math.hypot(simState.vx, simState.vy);
            simState.vx = nx * curS;
            simState.vy = ny * curS;
          }
          const spd = Math.hypot(simState.vx, simState.vy) || 1;
          const boosted = Obs.clamp(
            Math.max(spd * bmp.boost, bmp.minSpeed),
            bmp.minSpeed,
            Math.min(bmp.maxSpeed, C.MAX_SPEED)
          );
          const scale = boosted / spd;
          simState.vx *= scale;
          simState.vy *= scale;
          simState.bumperCooldowns[bmp.id] = C.BUMPER_COOLDOWN;
          simState.bounces++;
          simState.bumperHits++;
          pushEvent(simState, recordEvents, { type: 'bumper', id: bmp.id, x: bmp.x, y: bmp.y });
        }
      }
    }

    // Re-clamp inside outer rails after obstacle separation so nothing pushes ball out of board
    simState.x = Obs.clamp(simState.x, minX, maxX);
    simState.y = Obs.clamp(simState.y, minY, maxY);

    // 8. Pressure buttons (open linked gate for remainder of shot)
    for (let i = 0; i < level.buttons.length; i++) {
      const btn = level.buttons[i];
      if (simState.pressedButtons[btn.id]) continue;
      const dx = simState.x - btn.x;
      const dy = simState.y - btn.y;
      const trigR = btn.r + R * 0.55;
      if (dx * dx + dy * dy <= trigR * trigR) {
        simState.pressedButtons[btn.id] = true;
        simState.openedGates[btn.gateId] = true;
        simState.buttonHits++;
        pushEvent(simState, recordEvents, { type: 'button', id: btn.id, gateId: btn.gateId, x: btn.x, y: btn.y, colorIndex: btn.colorIndex });
      }
    }

    // 9. Portals (with cooldown and safe exit nudge)
    if (simState.portalCooldown <= 0 && level.portals.length > 0) {
      for (let i = 0; i < level.portals.length; i++) {
        const pair = level.portals[i];
        const daSq = (simState.x - pair.a.x) ** 2 + (simState.y - pair.a.y) ** 2;
        const dbSq = (simState.x - pair.b.x) ** 2 + (simState.y - pair.b.y) ** 2;
        const ra = pair.a.r + R * 0.25;
        const rb = pair.b.r + R * 0.25;

        let entered = null;
        let exit = null;
        let rot = 0;

        if (daSq <= ra * ra) {
          entered = pair.a;
          exit = pair.b;
          rot = pair.exitAngleOffset || 0;
        } else if (dbSq <= rb * rb) {
          entered = pair.b;
          exit = pair.a;
          rot = -(pair.exitAngleOffset || 0);
        }

        if (entered && exit) {
          const curSpeed = Math.max(Math.hypot(simState.vx, simState.vy), C.PORTAL_MIN_EXIT_SPEED);
          const curAngle = Math.atan2(simState.vy, simState.vx) + rot;
          const dirX = Math.cos(curAngle);
          const dirY = Math.sin(curAngle);
          simState.vx = dirX * curSpeed;
          simState.vy = dirY * curSpeed;

          const safePos = resolvePortalExitSafe(
            simState,
            exit.x + dirX * (exit.r * 0.25),
            exit.y + dirY * (exit.r * 0.25),
            dirX,
            dirY
          );
          simState.x = safePos.x;
          simState.y = safePos.y;
          simState.portalCooldown = C.PORTAL_COOLDOWN;
          simState.portalUses++;
          pushEvent(simState, recordEvents, {
            type: 'portal',
            fromX: entered.x, fromY: entered.y,
            toX: safePos.x, toY: safePos.y,
            colorIndex: pair.colorIndex
          });
          break;
        }
      }
    }

    // 10. Water hazard check
    for (let i = 0; i < level.water.length; i++) {
      if (Obs.pointInZone(simState.x, simState.y, level.water[i])) {
        simState.moving = false;
        simState.vx = 0;
        simState.vy = 0;
        simState.outcome = 'water';
        pushEvent(simState, recordEvents, { type: 'water', x: simState.x, y: simState.y });
        return;
      }
    }

    // 11. Boost zones (controlled directional acceleration capped at maxSpeed)
    let hitBoost = false;
    for (let i = 0; i < level.boostZones.length; i++) {
      const b = Obs.testBoostZone(simState.x, simState.y, level.boostZones[i]);
      if (b) {
        hitBoost = true;
        const proj = simState.vx * b.dx + simState.vy * b.dy;
        if (proj < b.maxSpeed) {
          const add = Math.min(b.accel * dt, b.maxSpeed - proj);
          simState.vx += b.dx * add;
          simState.vy += b.dy * add;
        }
        if (!simState.inBoost) {
          pushEvent(simState, recordEvents, { type: 'boost', x: simState.x, y: simState.y });
        }
      }
    }
    simState.inBoost = hitBoost;

    // 12. Hole lip pull & capture condition
    const hdx = level.hole.x - simState.x;
    const hdy = level.hole.y - simState.y;
    const hDist = Math.hypot(hdx, hdy);
    const speedNow = Math.hypot(simState.vx, simState.vy);

    if (hDist <= C.HOLE_CAPTURE_RADIUS && speedNow <= C.HOLE_MAX_CAPTURE_SPEED) {
      simState.x = level.hole.x;
      simState.y = level.hole.y;
      simState.vx = 0;
      simState.vy = 0;
      simState.moving = false;
      simState.outcome = 'sink';
      pushEvent(simState, recordEvents, { type: 'sink', x: level.hole.x, y: level.hole.y, bounces: simState.bounces });
      return;
    }

    if (hDist < C.HOLE_LIP_RADIUS && hDist > 0.5 && speedNow < C.HOLE_LIP_MAX_SPEED) {
      const pullFactor = (1 - hDist / C.HOLE_LIP_RADIUS) * C.HOLE_LIP_PULL;
      simState.vx += (hdx / hDist) * pullFactor * dt;
      simState.vy += (hdy / hDist) * pullFactor * dt;
    }

    // 13. Surface friction (turf vs sand 2.5x vs ice 0.3x)
    let onSand = false;
    let onIce = false;
    for (let i = 0; i < level.sand.length; i++) {
      if (Obs.pointInZone(simState.x, simState.y, level.sand[i])) {
        onSand = true;
        break;
      }
    }
    if (!onSand) {
      for (let i = 0; i < level.ice.length; i++) {
        if (Obs.pointInZone(simState.x, simState.y, level.ice[i])) {
          onIce = true;
          break;
        }
      }
    }

    if (onSand && !simState.inSand) {
      pushEvent(simState, recordEvents, { type: 'sand', x: simState.x, y: simState.y });
    } else if (onIce && !simState.inIce) {
      pushEvent(simState, recordEvents, { type: 'ice', x: simState.x, y: simState.y });
    }
    simState.inSand = onSand;
    simState.inIce = onIce;

    let frictionMult = 1.0;
    if (onSand) frictionMult = C.SAND_FRICTION_MULT;
    else if (onIce) frictionMult = C.ICE_FRICTION_MULT;

    clampSpeed(simState);
    const spd = Math.hypot(simState.vx, simState.vy);
    if (spd > 0) {
      const decel = (C.TURF_LINEAR_DRAG * spd + C.TURF_ROLLING_FRICTION) * frictionMult * dt;
      const newSpd = spd - decel;
      if (newSpd <= C.STOP_SPEED && !hitBoost) {
        // Final hole check on stop
        const finalDist = Math.hypot(level.hole.x - simState.x, level.hole.y - simState.y);
        if (finalDist <= C.HOLE_CAPTURE_RADIUS) {
          simState.x = level.hole.x;
          simState.y = level.hole.y;
          simState.outcome = 'sink';
          pushEvent(simState, recordEvents, { type: 'sink', x: level.hole.x, y: level.hole.y, bounces: simState.bounces });
        } else {
          simState.outcome = 'miss';
          pushEvent(simState, recordEvents, { type: 'miss', x: simState.x, y: simState.y });
        }
        simState.vx = 0;
        simState.vy = 0;
        simState.moving = false;
        return;
      }
      if (newSpd > 0) {
        const k = newSpd / spd;
        simState.vx *= k;
        simState.vy *= k;
      } else {
        simState.vx = 0;
        simState.vy = 0;
      }
    }

    // 14. Max shot simulation time safeguard
    if (simState.shotElapsed >= C.MAX_SHOT_TIME) {
      simState.vx = 0;
      simState.vy = 0;
      simState.moving = false;
      simState.outcome = 'timeout';
      pushEvent(simState, recordEvents, { type: 'timeout', x: simState.x, y: simState.y });
    }
  }

  /**
   * Advances simulation by one fixed step (with adaptive substepping against tunneling).
   */
  function stepFixed(simState, dt, recordEvents) {
    if (!simState.moving) {
      simState.time += dt;
      return;
    }
    const spd = Math.hypot(simState.vx, simState.vy);
    const maxDist = NS.CONFIG.MAX_SUBSTEP_DIST;
    const steps = Math.max(1, Math.min(12, Math.ceil((spd * dt) / maxDist)));
    const subDt = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (!simState.moving) break;
      subStep(simState, subDt, recordEvents);
    }
  }

  /**
   * Full deterministic shot simulation used by Aim Preview, Solver, and SelfTest.
   * Uses the exact same stepFixed(FIXED_DT) loop as live gameplay.
   */
  function simulateShot(level, vx, vy, startTime, options) {
    const C = NS.CONFIG;
    const opts = options || {};
    const maxTime = opts.maxTime !== undefined ? opts.maxTime : C.MAX_SHOT_TIME;
    const recordPath = Boolean(opts.recordPath);
    const recordEvents = Boolean(opts.recordEvents);
    const dotSpacing = opts.dotSpacing || C.AIM_PREVIEW_DOT_SPACING;

    const sim = createSimState(level, startTime || 0);
    launch(sim, vx, vy);

    const path = [];
    const bouncePoints = [];
    let minHoleDist = Math.hypot(level.hole.x - sim.x, level.hole.y - sim.y);
    let lastDotX = sim.x;
    let lastDotY = sim.y;
    let segmentId = 0;

    if (recordPath) {
      path.push({ x: sim.x, y: sim.y, seg: segmentId });
    }

    const fixedDt = C.FIXED_DT;
    const maxSteps = Math.ceil(maxTime / fixedDt) + 2;

    for (let step = 0; step < maxSteps; step++) {
      if (!sim.moving) break;
      const prevPortalUses = sim.portalUses;
      const prevEventsLen = sim.events.length;

      stepFixed(sim, fixedDt, recordEvents || recordPath);

      const dHole = Math.hypot(level.hole.x - sim.x, level.hole.y - sim.y);
      if (dHole < minHoleDist) minHoleDist = dHole;

      if (recordPath) {
        if (sim.portalUses > prevPortalUses) {
          segmentId++;
          path.push({ x: sim.x, y: sim.y, seg: segmentId, portalJump: true });
          lastDotX = sim.x;
          lastDotY = sim.y;
        }
        if (sim.events.length > prevEventsLen) {
          for (let eIdx = prevEventsLen; eIdx < sim.events.length; eIdx++) {
            const ev = sim.events[eIdx];
            if (ev.type === 'bounce' || ev.type === 'bumper') {
              bouncePoints.push({ x: ev.x, y: ev.y, type: ev.type });
            }
          }
        }
        const distSinceDot = Math.hypot(sim.x - lastDotX, sim.y - lastDotY);
        if (distSinceDot >= dotSpacing || !sim.moving) {
          path.push({ x: sim.x, y: sim.y, seg: segmentId });
          lastDotX = sim.x;
          lastDotY = sim.y;
        }
      }
    }

    return {
      outcome: sim.outcome,
      bounces: sim.bounces,
      finalX: sim.x,
      finalY: sim.y,
      elapsed: sim.shotElapsed,
      minHoleDist: minHoleDist,
      portalUses: sim.portalUses,
      bumperHits: sim.bumperHits,
      buttonHits: sim.buttonHits,
      path: path,
      bouncePoints: bouncePoints,
      events: sim.events
    };
  }

  /**
   * Computes launch velocity (vx, vy) from angle (radians) and normalized power [0..1].
   */
  function velocityFromAnglePower(angle, power) {
    const C = NS.CONFIG;
    const p = Math.max(0, Math.min(1, power));
    const speed = C.MIN_LAUNCH_SPEED + p * (C.MAX_LAUNCH_SPEED - C.MIN_LAUNCH_SPEED);
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed: speed
    };
  }

  NS.Physics = {
    createSimState,
    launch,
    stepFixed,
    simulateShot,
    velocityFromAnglePower
  };
})(window);
