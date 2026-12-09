(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  function degToRad(d) {
    return (d * Math.PI) / 180;
  }

  /**
   * Collects smart candidate aim angles: direct to hole, rail banks, portals,
   * buttons, bumpers, boost zones, plus a coarse full-circle sweep.
   */
  function buildCandidateAngles(level) {
    const C = NS.CONFIG;
    const edgeX = (level.boardWidth || C.BOARD_WIDTH) - C.RAIL_THICKNESS;
    const edgeY = (level.boardHeight || C.BOARD_HEIGHT) - C.RAIL_THICKNESS;
    const bx = level.ball.x;
    const by = level.ball.y;
    const hx = level.hole.x;
    const hy = level.hole.y;
    const angles = [];

    const addAngleTo = (tx, ty) => {
      angles.push(Math.atan2(ty - by, tx - bx));
    };

    // Direct to hole
    addAngleTo(hx, hy);

    // Single-rail mirror reflections (left, right, top, bottom)
    addAngleTo(2 * C.PLAY_MIN_X - hx, hy);
    addAngleTo(2 * edgeX - hx, hy);
    addAngleTo(hx, 2 * C.PLAY_MIN_Y - hy);
    addAngleTo(hx, 2 * edgeY - hy);

    // Double-rail mirror corners
    addAngleTo(2 * C.PLAY_MIN_X - hx, 2 * C.PLAY_MIN_Y - hy);
    addAngleTo(2 * edgeX - hx, 2 * C.PLAY_MIN_Y - hy);

    // Target portals, buttons, bumpers, boost zones
    for (let i = 0; i < level.portals.length; i++) {
      addAngleTo(level.portals[i].a.x, level.portals[i].a.y);
      addAngleTo(level.portals[i].b.x, level.portals[i].b.y);
    }
    for (let i = 0; i < level.buttons.length; i++) {
      addAngleTo(level.buttons[i].x, level.buttons[i].y);
    }
    for (let i = 0; i < level.bumpers.length; i++) {
      addAngleTo(level.bumpers[i].x, level.bumpers[i].y);
    }
    for (let i = 0; i < level.boostZones.length; i++) {
      addAngleTo(level.boostZones[i].x, level.boostZones[i].y);
    }

    // Coarse 36-direction radial sweep (every 10 deg)
    for (let deg = -180; deg < 180; deg += 10) {
      angles.push(degToRad(deg));
    }

    return angles;
  }

  /**
   * Tests a single (angle, power, startTime) shot through the real physics engine.
   */
  function evalShot(level, angle, power, startTime) {
    const v = NS.Physics.velocityFromAnglePower(angle, power);
    const res = NS.Physics.simulateShot(level, v.vx, v.vy, startTime, {
      recordPath: false,
      recordEvents: false
    });
    return {
      angle: angle,
      power: power,
      vx: v.vx,
      vy: v.vy,
      startTime: startTime,
      outcome: res.outcome,
      bounces: res.bounces,
      minHoleDist: res.minHoleDist,
      portalUses: res.portalUses,
      bumperHits: res.bumperHits,
      buttonHits: res.buttonHits,
      elapsed: res.elapsed
    };
  }

  /**
   * Measures angle tolerance (deg), power tolerance (%), and timing window ratio
   * around a verified winning shot to reject razor-thin / impractical solutions.
   */
  function evaluateTolerance(level, sol) {
    // 1. Angle tolerance (test symmetric offsets in degrees)
    let anglePlus = 0;
    let angleMinus = 0;
    const angleStep = 0.6;
    for (let d = angleStep; d <= 9.0; d += angleStep) {
      if (evalShot(level, sol.angle + degToRad(d), sol.power, sol.startTime).outcome === 'sink') {
        anglePlus = d;
      } else {
        break;
      }
    }
    for (let d = angleStep; d <= 9.0; d += angleStep) {
      if (evalShot(level, sol.angle - degToRad(d), sol.power, sol.startTime).outcome === 'sink') {
        angleMinus = d;
      } else {
        break;
      }
    }
    const angleToleranceDeg = anglePlus + angleMinus;

    // 2. Power tolerance (test symmetric offsets in normalized power)
    let powPlus = 0;
    let powMinus = 0;
    const powStep = 0.025;
    for (let p = powStep; p <= 0.35; p += powStep) {
      if (sol.power + p <= 1.0 && evalShot(level, sol.angle, sol.power + p, sol.startTime).outcome === 'sink') {
        powPlus = p;
      } else {
        break;
      }
    }
    for (let p = powStep; p <= 0.35; p += powStep) {
      if (sol.power - p >= 0.05 && evalShot(level, sol.angle, sol.power - p, sol.startTime).outcome === 'sink') {
        powMinus = p;
      } else {
        break;
      }
    }
    const powerTolerancePct = (powPlus + powMinus) * 100;

    // 3. Timing window for dynamic obstacles
    let timeWindowRatio = 1.0;
    if (NS.Obstacles.hasDynamicObstacles(level)) {
      const sampleCount = 12;
      let period = 4.0;
      if (level.movingGates.length > 0) {
        period = (Math.PI * 2) / Math.max(0.4, Math.abs(level.movingGates[0].speed));
      } else if (level.spinners.length > 0) {
        period = Math.PI / Math.max(0.4, Math.abs(level.spinners[0].angularSpeed));
      }
      let okCount = 0;
      for (let i = 0; i < sampleCount; i++) {
        const t = (period * i) / sampleCount;
        if (evalShot(level, sol.angle, sol.power, t).outcome === 'sink') {
          okCount++;
        }
      }
      timeWindowRatio = okCount / sampleCount;
    }

    const mechCount = NS.Obstacles.countMechanics(level);
    const difficultyScore = Math.max(
      1,
      Math.min(
        10,
        Math.round(
          (10 - Math.min(8, angleToleranceDeg * 1.1)) * 0.45 +
          (10 - Math.min(8, powerTolerancePct * 0.35)) * 0.25 +
          Math.min(4, sol.bounces) * 0.65 +
          mechCount * 0.55 +
          (1 - timeWindowRatio) * 3.0
        )
      )
    );

    return {
      angleToleranceDeg: Number(angleToleranceDeg.toFixed(2)),
      powerTolerancePct: Number(powerTolerancePct.toFixed(1)),
      timeWindowRatio: Number(timeWindowRatio.toFixed(2)),
      mechanicsCount: mechCount,
      difficultyScore: difficultyScore
    };
  }

  /**
   * Multi-stage solver:
   * 1. Coarse candidate scan across smart targets & radial sweep
   * 2. Test angles & power tiers (plus start phases for dynamic levels)
   * 3. Local refinement around closest / winning shots
   * 4. Real sink verification
   * 5. Tolerance & practicality filter
   *
   * Note: Uses bounded sampling — verifies an executable human-playable solution
   * rather than claiming an exhaustive mathematical proof of unsolvability.
   */
  function solve(level, options) {
    const opts = options || {};
    const minAngleTol = opts.minAngleTol !== undefined ? opts.minAngleTol : 1.2;
    const minPowerTol = opts.minPowerTol !== undefined ? opts.minPowerTol : 5.0;
    const minTimeWindow = opts.minTimeWindow !== undefined ? opts.minTimeWindow : 0.25;
    const requireBounce = Boolean(opts.requireBounce);
    const maxBudgetMs = opts.maxBudgetMs || 35;

    const tStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const isDynamic = NS.Obstacles.hasDynamicObstacles(level);
    const timeSamples = isDynamic ? [0, 0.85, 1.7, 2.55] : [0];
    const powerTiers = [0.32, 0.52, 0.72, 0.90];
    const angles = buildCandidateAngles(level);

    const bestCandidates = [];
    let bestSink = null;

    const considerCandidate = (cand) => {
      if (cand.outcome === 'sink') {
        if (!requireBounce || cand.bounces > 0) {
          if (!bestSink || cand.bounces < bestSink.bounces) {
            bestSink = cand;
          }
        }
      }
      if (cand.outcome !== 'water') {
        bestCandidates.push(cand);
      }
    };

    // Stage 1 & 2: Coarse scan
    outer:
    for (let ti = 0; ti < timeSamples.length; ti++) {
      const st = timeSamples[ti];
      for (let ai = 0; ai < angles.length; ai++) {
        const ang = angles[ai];
        for (let pi = 0; pi < powerTiers.length; pi++) {
          const res = evalShot(level, ang, powerTiers[pi], st);
          considerCandidate(res);
          if (bestSink && ti === 0 && ai < 14) {
            // Early promising sink found; still refine to center it in tolerance window
            break outer;
          }
        }
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        if (now - tStart > maxBudgetMs * 0.65) break outer;
      }
    }

    // Stage 3: Local refinement around closest misses (or best sink)
    bestCandidates.sort((a, b) => a.minHoleDist - b.minHoleDist);
    const seeds = [];
    if (bestSink) seeds.push(bestSink);
    for (let i = 0; i < Math.min(5, bestCandidates.length); i++) {
      seeds.push(bestCandidates[i]);
    }

    let chosenSink = bestSink;
    for (let s = 0; s < seeds.length; s++) {
      const seed = seeds[s];
      let cur = seed;

      // 2 refinement rounds: coarse local grid -> fine local grid
      const scales = [
        { dAng: degToRad(3.2), dPow: 0.09 },
        { dAng: degToRad(1.1), dPow: 0.035 }
      ];

      for (let sc = 0; sc < scales.length; sc++) {
        const dA = scales[sc].dAng;
        const dP = scales[sc].dPow;
        for (let da = -2; da <= 2; da++) {
          for (let dp = -2; dp <= 2; dp++) {
            if (da === 0 && dp === 0) continue;
            const testP = NS.Obstacles.clamp(cur.power + dp * dP, 0.08, 0.99);
            const testA = cur.angle + da * dA;
            const res = evalShot(level, testA, testP, cur.startTime);
            if (res.outcome === 'sink' && (!requireBounce || res.bounces > 0)) {
              chosenSink = res;
              cur = res;
              break;
            } else if (res.outcome !== 'water' && res.minHoleDist < cur.minHoleDist) {
              cur = res;
            }
          }
          if (chosenSink && chosenSink === cur && sc === 1) break;
        }
      }

      if (chosenSink) {
        // Stage 4 & 5: Verify real sink & measure human tolerance
        const verify = evalShot(level, chosenSink.angle, chosenSink.power, chosenSink.startTime);
        if (verify.outcome === 'sink') {
          const tol = evaluateTolerance(level, verify);
          if (
            tol.angleToleranceDeg >= minAngleTol &&
            tol.powerTolerancePct >= minPowerTol &&
            tol.timeWindowRatio >= minTimeWindow
          ) {
            return {
              solvable: true,
              solution: {
                angle: verify.angle,
                power: verify.power,
                vx: verify.vx,
                vy: verify.vy,
                startTime: verify.startTime,
                bounces: verify.bounces,
                portalUses: verify.portalUses,
                bumperHits: verify.bumperHits,
                buttonHits: verify.buttonHits,
                angleToleranceDeg: tol.angleToleranceDeg,
                powerTolerancePct: tol.powerTolerancePct,
                timeWindowRatio: tol.timeWindowRatio,
                mechanicsCount: tol.mechanicsCount,
                difficultyScore: tol.difficultyScore
              }
            };
          }
        }
        chosenSink = null;
      }

      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (now - tStart > maxBudgetMs) break;
    }

    return { solvable: false, solution: null };
  }

  /**
   * Re-simulates a stored solution to confirm exact replayability.
   */
  function verifySolution(level, solution) {
    if (!solution) return false;
    const res = NS.Physics.simulateShot(level, solution.vx, solution.vy, solution.startTime || 0, {
      recordPath: false,
      recordEvents: false
    });
    return res.outcome === 'sink';
  }

  NS.Solver = {
    solve,
    verifySolution,
    evaluateTolerance
  };
})(window);
