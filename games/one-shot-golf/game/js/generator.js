(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  // 16 distinct procedural level families with their minimum required mechanics
  const FAMILY_DEFS = [
    { name: 'single_wall',       requires: ['walls'] },
    { name: 'alternating_walls', requires: ['walls'] },
    { name: 'central_island',    requires: ['walls'] },
    { name: 'side_corridors',    requires: ['walls'] },
    { name: 'angled_ricochet',   requires: ['walls', 'angledWalls'] },
    { name: 'water_passage',     requires: ['water'] },
    { name: 'sand_challenge',    requires: ['walls', 'sand'] },
    { name: 'ice_slide',         requires: ['walls', 'ice'] },
    { name: 'mixed_combo',       requires: ['walls', 'angledWalls', 'sand', 'ice'] },
    { name: 'moving_gate',       requires: ['walls', 'movingGates'] },
    { name: 'portal_jump',       requires: ['walls', 'portals'] },
    { name: 'bumper_pinball',    requires: ['walls', 'angledWalls', 'bumpers'] },
    { name: 'boost_runway',      requires: ['sand', 'boostZones'] },
    { name: 'multi_section',     requires: ['movingGates', 'boostZones', 'water'] },
    { name: 'spinner_gauntlet',  requires: ['water', 'spinners'] },
    { name: 'button_gate',       requires: ['walls', 'buttonsGates'] }
  ];

  const FAMILIES = FAMILY_DEFS.map((f) => f.name);

  // Deterministic PRNG (Mulberry32)
  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashSeed(baseSeed, holeNumber, attempt, version) {
    let h = ((baseSeed >>> 0) ^ (Math.imul(version | 0, 374761393))) >>> 0;
    h = Math.imul(h ^ Math.imul(holeNumber | 0, 668265263), 2246822519) >>> 0;
    h = Math.imul(h ^ Math.imul(attempt | 0, 3266489917), 668265263) >>> 0;
    return (h ^ (h >>> 15)) >>> 0;
  }

  function assertRng(rng) {
    if (typeof rng !== 'function') {
      throw new TypeError('Generator RNG must be a valid function');
    }
    return rng;
  }

  function rngRange(rng, min, max) {
    const fn = assertRng(rng);
    return min + fn() * (max - min);
  }

  function rngInt(rng, min, max) {
    return Math.floor(rngRange(rng, min, max + 0.9999));
  }

  function rngPick(rng, arr) {
    const fn = assertRng(rng);
    if (!Array.isArray(arr) || arr.length === 0) return null;
    return arr[Math.floor(fn() * arr.length) % arr.length];
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function fingerprintLevel(level) {
    const q = (v) => Math.round(v / 26);
    const parts = [
      level.family,
      `B${q(level.ball.x)},${q(level.ball.y)}`,
      `H${q(level.hole.x)},${q(level.hole.y)}`,
      `W${level.walls.length}`,
      `M${level.movingGates.length}`,
      `Wa${level.water.length}`,
      `Sa${level.sand.length}`,
      `Ic${level.ice.length}`,
      `Bm${level.bumpers.length}`,
      `Po${level.portals.length}`,
      `Bs${level.boostZones.length}`,
      `Sp${level.spinners.length}`,
      `Bt${level.buttons.length}`
    ];
    if (level.walls.length > 0) {
      parts.push(`w0:${q(level.walls[0].x)},${q(level.walls[0].y)},${Math.round((level.walls[0].angle || 0) * 3)}`);
    }
    return parts.join('|')+'|'+JSON.stringify([level.boardWidth,level.boardHeight,level.ball,level.hole,...['walls','movingGates','water','sand','ice','bumpers','portals','boostZones','spinners','buttons','gates'].map(k=>level[k])]);
  }

  /**
   * Returns all families whose required mechanics are unlocked at holeNumber.
   */
  function getEligibleFamilies(holeNumber) {
    const eligible = [];
    for (let i = 0; i < FAMILY_DEFS.length; i++) {
      const def = FAMILY_DEFS[i];
      let ok = true;
      for (let j = 0; j < def.requires.length; j++) {
        if (!NS.Obstacles.isMechanicUnlocked(def.requires[j], holeNumber)) {
          ok = false;
          break;
        }
      }
      if (ok) eligible.push(def.name);
    }
    return eligible.length > 0 ? eligible : ['single_wall'];
  }

  function getDifficultyProfile(holeNumber) {
    const P = NS.CONFIG.PROGRESSION;
    let tier = 1;
    let maxMechs = 2;
    let minAngleTol = 1.8;
    let minPowerTol = 8.0;
    let minTimeWindow = 0.32;

    if (holeNumber <= 9) {
      tier = 1; maxMechs = 2;
      minAngleTol = 2.0; minPowerTol = 9.0; minTimeWindow = 0.35;
    } else if (holeNumber <= P.TIER_1_MAX) {
      tier = 1; maxMechs = 3;
      minAngleTol = 1.8; minPowerTol = 8.0; minTimeWindow = 0.32;
    } else if (holeNumber <= P.TIER_2_MAX) {
      tier = 2; maxMechs = 3;
      minAngleTol = 1.5; minPowerTol = 6.5; minTimeWindow = 0.28;
    } else if (holeNumber <= P.TIER_3_MAX) {
      tier = 3; maxMechs = 4;
      minAngleTol = 1.35; minPowerTol = 6.0; minTimeWindow = 0.25;
    } else {
      tier = 4; maxMechs = 4;
      minAngleTol = 1.25; minPowerTol = 5.5; minTimeWindow = 0.25;
    }

    // Pacing wave: alternating easier breather holes and slightly spicier ones
    const wave = (holeNumber % 4 === 0) ? -1 : ((holeNumber % 5 === 0) ? 1 : 0);
    if (wave < 0) {
      maxMechs = Math.max(1, maxMechs - 1);
      minAngleTol += 0.35;
      minPowerTol += 2.0;
    }

    return { tier, wave, maxMechs, minAngleTol, minPowerTol, minTimeWindow };
  }

  function pickFamily(holeNumber, attempt, prevFamily) {
    const rng = createRng(hashSeed(NS.CONFIG.GENERATOR_SEED, holeNumber, attempt + 101, NS.CONFIG.GENERATOR_VERSION));
    let pool = getEligibleFamilies(holeNumber);

    // Avoid repeating the exact same family back-to-back when alternatives exist
    if (prevFamily && pool.length > 1) {
      const filtered = pool.filter((f) => f !== prevFamily);
      if (filtered.length > 0) pool = filtered;
    }

    // Encourage featuring newly unlocked mechanics shortly after their intro level
    if (attempt === 0) {
      const recentUnlocks = {
        6: 'angled_ricochet',
        11: 'water_passage',
        16: 'sand_challenge',
        21: 'ice_slide',
        31: 'moving_gate',
        41: 'portal_jump',
        51: 'bumper_pinball',
        61: 'boost_runway',
        76: 'spinner_gauntlet',
        101: 'button_gate'
      };
      const featured = recentUnlocks[holeNumber];
      if (featured && pool.includes(featured)) {
        return featured;
      }
    }

    return rngPick(rng, pool);
  }

  /**
   * Safely adds an optional secondary mechanic strictly from mechanics unlocked at holeNumber.
   */
  function tryAddSecondaryMechanic(raw, holeNumber, rng, forbidden) {
    const isUnlocked = (m) => NS.Obstacles.isMechanicUnlocked(m, holeNumber);
    const bx = raw.ball.x, by = raw.ball.y;
    const hx = raw.hole.x, hy = raw.hole.y;

    const farFromEndpoints = (x, y, minDist) =>
      Math.hypot(x - bx, y - by) > minDist && Math.hypot(x - hx, y - hy) > minDist;

    const options = [];
    if (isUnlocked('walls') && !forbidden.includes('walls')) options.push('walls');
    if (isUnlocked('water') && !forbidden.includes('water')) options.push('water');
    if (isUnlocked('sand') && !forbidden.includes('sand')) options.push('sand');
    if (isUnlocked('ice') && !forbidden.includes('ice')) options.push('ice');
    if (isUnlocked('movingGates') && !forbidden.includes('movingGates')) options.push('movingGates');
    if (isUnlocked('bumpers') && !forbidden.includes('bumpers')) options.push('bumpers');
    if (isUnlocked('boostZones') && !forbidden.includes('boostZones')) options.push('boostZones');
    if (isUnlocked('spinners') && !forbidden.includes('spinners')) options.push('spinners');

    if (options.length === 0) return;

    const pick = rngPick(rng, options);
    const sx = rngRange(rng, 75, 285);
    const sy = rngRange(rng, 195, 420);

    if (pick === 'sand' && farFromEndpoints(sx, sy, 68)) {
      raw.sand.push({
        shape: rng() < 0.5 ? 'rect' : 'circle',
        x: sx, y: sy,
        r: rngRange(rng, 34, 48),
        w: rngRange(rng, 90, 145), h: rngRange(rng, 58, 92),
        angle: rngRange(rng, -0.25, 0.25), rx: 22
      });
    } else if (pick === 'ice' && farFromEndpoints(sx, sy, 62)) {
      raw.ice.push({
        shape: 'rect',
        x: sx, y: sy,
        w: rngRange(rng, 86, 140), h: rngRange(rng, 95, 165),
        angle: rngRange(rng, -0.2, 0.2), rx: 18
      });
    } else if (pick === 'water' && farFromEndpoints(sx, sy, 78)) {
      const wx = rng() < 0.5 ? rngRange(rng, 52, 112) : rngRange(rng, 248, 308);
      const wy = rngRange(rng, 205, 400);
      if (farFromEndpoints(wx, wy, 76)) {
        const shape = rngPick(rng, ['circle', 'rect', 'poly']);
        if (shape === 'poly') {
          const r = rngRange(rng, 30, 42);
          const pts = [];
          const sides = 6;
          for (let i = 0; i < sides; i++) {
            const a = (Math.PI * 2 * i) / sides;
            const rad = r * rngRange(rng, 0.78, 1.15);
            pts.push({ x: wx + Math.cos(a) * rad, y: wy + Math.sin(a) * rad });
          }
          raw.water.push({ shape: 'poly', x: wx, y: wy, points: pts });
        } else {
          raw.water.push({
            shape: shape,
            x: wx, y: wy,
            r: rngRange(rng, 28, 42),
            w: rngRange(rng, 64, 92), h: rngRange(rng, 52, 82),
            angle: rngRange(rng, -0.25, 0.25), rx: 18
          });
        }
      }
    } else if (pick === 'bumpers' && farFromEndpoints(sx, sy, 72)) {
      raw.bumpers.push({
        id: `bmp_s_${raw.bumpers.length}`,
        x: sx, y: sy,
        r: rngRange(rng, 16, 21),
        boost: rngRange(rng, 1.10, 1.22),
        minSpeed: 360,
        maxSpeed: 680
      });
    } else if (pick === 'boostZones' && farFromEndpoints(sx, sy, 68)) {
      const angToHole = Math.atan2(hy - sy, hx - sx) + rngRange(rng, -0.35, 0.35);
      raw.boostZones.push({
        x: sx, y: sy,
        w: rngRange(rng, 84, 115), h: rngRange(rng, 40, 48),
        angle: angToHole,
        accel: rngRange(rng, 720, 860),
        maxSpeed: rngRange(rng, 560, 650)
      });
    } else if (pick === 'walls' && farFromEndpoints(sx, sy, 72)) {
      const allowAngle = isUnlocked('angledWalls');
      raw.walls.push({
        x: sx, y: sy,
        w: rngRange(rng, 76, 130), h: 15,
        angle: allowAngle ? rngRange(rng, -0.65, 0.65) : 0
      });
    } else if (pick === 'movingGates' && farFromEndpoints(180, sy, 74)) {
      raw.movingGates.push({
        x: 180, y: sy,
        w: rngRange(rng, 74, 98), h: 15,
        angle: 0,
        moveAngle: rng() < 0.75 ? 0 : rngRange(rng, -0.45, 0.45),
        amplitude: rngRange(rng, 56, 86),
        speed: rngRange(rng, 1.15, 1.75),
        phase: rngRange(rng, 0, Math.PI * 2)
      });
    } else if (pick === 'spinners' && farFromEndpoints(sx, sy, 86)) {
      raw.spinners.push({
        x: clamp(sx, 98, 262), y: clamp(sy, 225, 385),
        length: rngRange(rng, 76, 102),
        thickness: 13,
        angularSpeed: (rng() < 0.5 ? 1 : -1) * rngRange(rng, 1.05, 1.55),
        phase: rngRange(rng, 0, Math.PI * 2)
      });
    }
  }

  /**
   * Builds a candidate level for one of the 16 families using ONLY unlocked mechanics.
   */
  function buildCandidate(holeNumber, family, rng, profile) {
    assertRng(rng);
    const allowAngled = NS.Obstacles.isMechanicUnlocked('angledWalls', holeNumber);
    const allowSpinners = NS.Obstacles.isMechanicUnlocked('spinners', holeNumber);

    const raw = {
      id: holeNumber,
      family: family,
      tutorialKey: null,
      ball: { x: rngRange(rng, 72, 288), y: rngRange(rng, 482, 534) },
      hole: { x: rngRange(rng, 72, 288), y: rngRange(rng, 82, 152) },
      walls: [],
      movingGates: [],
      water: [],
      sand: [],
      ice: [],
      bumpers: [],
      portals: [],
      boostZones: [],
      spinners: [],
      buttons: [],
      gates: []
    };

    const bx = raw.ball.x, by = raw.ball.y;
    const hx = raw.hole.x, hy = raw.hole.y;
    const midX = (bx + hx) * 0.5;
    const midY = (by + hy) * 0.5;
    const forbidden = [];

    switch (family) {
      case 'single_wall': {
        const side = rng() < 0.5 ? -1 : 1;
        raw.ball.x = side < 0 ? rngRange(rng, 76, 148) : rngRange(rng, 212, 284);
        raw.hole.x = side < 0 ? rngRange(rng, 76, 156) : rngRange(rng, 204, 284);
        const wy = rngRange(rng, 255, 365);
        const wLen = rngRange(rng, 155, 220);
        const wx = side < 0 ? 18 + wLen * 0.5 : 342 - wLen * 0.5;
        raw.walls.push({
          x: wx, y: wy, w: wLen, h: 16,
          angle: allowAngled ? rngRange(rng, -0.14, 0.14) : 0
        });
        forbidden.push('walls');
        break;
      }

      case 'alternating_walls': {
        const leftFirst = rng() < 0.5;
        raw.ball.x = leftFirst ? rngRange(rng, 215, 280) : rngRange(rng, 80, 145);
        raw.hole.x = leftFirst ? rngRange(rng, 80, 145) : rngRange(rng, 215, 280);
        const w1 = rngRange(rng, 118, 152);
        const w2 = rngRange(rng, 118, 152);
        const y1 = rngRange(rng, 355, 405);
        const y2 = rngRange(rng, 205, 255);
        raw.walls.push({
          x: leftFirst ? 18 + w1 * 0.5 : 342 - w1 * 0.5,
          y: y1, w: w1, h: 16,
          angle: allowAngled ? rngRange(rng, -0.12, 0.12) : 0
        });
        raw.walls.push({
          x: leftFirst ? 342 - w2 * 0.5 : 18 + w2 * 0.5,
          y: y2, w: w2, h: 16,
          angle: allowAngled ? rngRange(rng, -0.12, 0.12) : 0
        });
        forbidden.push('walls');
        break;
      }

      case 'angled_ricochet': {
        const dir = rng() < 0.5 ? 1 : -1;
        raw.ball.x = dir > 0 ? rngRange(rng, 76, 128) : rngRange(rng, 232, 284);
        raw.hole.x = dir > 0 ? rngRange(rng, 232, 284) : rngRange(rng, 76, 128);
        raw.walls.push({
          x: 180 - dir * rngRange(rng, 12, 38),
          y: rngRange(rng, 315, 375),
          w: rngRange(rng, 125, 162), h: 15,
          angle: -dir * rngRange(rng, 0.38, 0.65)
        });
        raw.walls.push({
          x: 180 - dir * rngRange(rng, 30, 62),
          y: rngRange(rng, 155, 205),
          w: rngRange(rng, 110, 142), h: 15,
          angle: -dir * rngRange(rng, 0.45, 0.72)
        });
        forbidden.push('walls');
        break;
      }

      case 'central_island': {
        raw.ball.x = rngRange(rng, 135, 225);
        raw.hole.x = rngRange(rng, 135, 225);
        raw.walls.push({
          x: rngRange(rng, 155, 205),
          y: rngRange(rng, 270, 345),
          w: rngRange(rng, 95, 138),
          h: rngRange(rng, 68, 115),
          angle: allowAngled ? rngRange(rng, -0.35, 0.35) : 0
        });
        forbidden.push('walls');
        break;
      }

      case 'side_corridors': {
        const openRight = rng() < 0.5;
        raw.ball.x = openRight ? rngRange(rng, 80, 145) : rngRange(rng, 215, 280);
        raw.hole.x = openRight ? rngRange(rng, 215, 278) : rngRange(rng, 82, 145);
        const wLen = rngRange(rng, 155, 195);
        raw.walls.push({
          x: openRight ? 18 + wLen * 0.5 : 342 - wLen * 0.5,
          y: rngRange(rng, 310, 360),
          w: wLen, h: 16, angle: 0
        });
        raw.walls.push({
          x: openRight ? rngRange(rng, 165, 200) : rngRange(rng, 160, 195),
          y: rngRange(rng, 170, 225),
          w: 16, h: rngRange(rng, 95, 135), angle: 0
        });
        forbidden.push('walls');
        break;
      }

      case 'water_passage': {
        const flip = rng() < 0.5;
        raw.ball.x = flip ? rngRange(rng, 82, 148) : rngRange(rng, 212, 278);
        raw.hole.x = flip ? rngRange(rng, 212, 278) : rngRange(rng, 82, 148);
        const shapeA = rngPick(rng, ['circle', 'rect', 'poly']);
        const wx1 = rngRange(rng, 64, 110);
        const wy1 = rngRange(rng, 255, 360);
        if (shapeA === 'poly') {
          const pts = [];
          const rad = rngRange(rng, 36, 48);
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 * i) / 6;
            const rr = rad * rngRange(rng, 0.78, 1.15);
            pts.push({ x: wx1 + Math.cos(a) * rr, y: wy1 + Math.sin(a) * rr });
          }
          raw.water.push({ shape: 'poly', x: wx1, y: wy1, points: pts });
        } else {
          raw.water.push({
            shape: shapeA, x: wx1, y: wy1,
            r: rngRange(rng, 38, 52), w: rngRange(rng, 90, 120), h: rngRange(rng, 85, 115),
            angle: rngRange(rng, -0.2, 0.2), rx: 24
          });
        }
        raw.water.push({
          shape: rng() < 0.5 ? 'circle' : 'rect',
          x: rngRange(rng, 250, 296), y: rngRange(rng, 245, 355),
          r: rngRange(rng, 38, 52), w: rngRange(rng, 90, 118), h: rngRange(rng, 85, 115),
          angle: rngRange(rng, -0.2, 0.2), rx: 24
        });
        forbidden.push('water');
        break;
      }

      case 'sand_challenge': {
        raw.sand.push({
          shape: rng() < 0.7 ? 'rect' : 'circle',
          x: rngRange(rng, 145, 215), y: rngRange(rng, 285, 360),
          r: rngRange(rng, 62, 82), w: rngRange(rng, 175, 240), h: rngRange(rng, 92, 130),
          angle: rngRange(rng, -0.18, 0.18), rx: 28
        });
        const side = rng() < 0.5 ? -1 : 1;
        const wl = rngRange(rng, 125, 165);
        raw.walls.push({
          x: side < 0 ? 18 + wl * 0.5 : 342 - wl * 0.5,
          y: rngRange(rng, 205, 245), w: wl, h: 16, angle: 0
        });
        forbidden.push('sand');
        break;
      }

      case 'ice_slide': {
        const flip = rng() < 0.5;
        raw.ball.x = flip ? rngRange(rng, 76, 132) : rngRange(rng, 228, 284);
        raw.hole.x = flip ? rngRange(rng, 228, 284) : rngRange(rng, 76, 132);
        raw.ice.push({
          shape: 'rect',
          x: rngRange(rng, 155, 205), y: rngRange(rng, 270, 335),
          w: rngRange(rng, 145, 200), h: rngRange(rng, 220, 310),
          angle: rngRange(rng, -0.15, 0.15), rx: 24
        });
        const wl = rngRange(rng, 120, 155);
        raw.walls.push({
          x: flip ? 342 - wl * 0.5 : 18 + wl * 0.5,
          y: rngRange(rng, 295, 360), w: wl, h: 16, angle: 0
        });
        forbidden.push('ice');
        break;
      }

      case 'moving_gate': {
        const moveType = rngPick(rng, ['horizontal', 'vertical', 'diagonal']);
        const moveAngle = moveType === 'horizontal' ? 0 : (moveType === 'vertical' ? Math.PI / 2 : rngPick(rng, [0.45, -0.45]));
        raw.movingGates.push({
          x: rngRange(rng, 150, 210),
          y: rngRange(rng, 285, 355),
          w: rngRange(rng, 78, 108), h: 16,
          angle: moveType === 'vertical' ? Math.PI / 2 : 0,
          moveAngle: moveAngle,
          amplitude: rngRange(rng, 62, 92),
          speed: rngRange(rng, 1.2, 1.85),
          phase: rngRange(rng, 0, Math.PI * 2)
        });
        const side = rng() < 0.5 ? -1 : 1;
        const wl = rngRange(rng, 110, 148);
        raw.walls.push({
          x: side < 0 ? 18 + wl * 0.5 : 342 - wl * 0.5,
          y: rngRange(rng, 205, 245), w: wl, h: 16, angle: 0
        });
        forbidden.push('movingGates');
        break;
      }

      case 'spinner_gauntlet': {
        raw.ball.x = rngRange(rng, 115, 245);
        raw.hole.x = rngRange(rng, 115, 245);
        raw.spinners.push({
          x: rngRange(rng, 150, 210),
          y: rngRange(rng, 280, 345),
          length: rngRange(rng, 90, 122),
          thickness: 13,
          angularSpeed: (rng() < 0.5 ? 1 : -1) * rngRange(rng, 1.05, 1.55),
          phase: rngRange(rng, 0, Math.PI * 2)
        });
        if (rng() < 0.65) {
          const wy = rngRange(rng, 235, 325);
          raw.water.push({ shape: 'circle', x: 64, y: wy, r: rngRange(rng, 28, 36) });
          raw.water.push({ shape: 'circle', x: 296, y: wy, r: rngRange(rng, 28, 36) });
        }
        forbidden.push('spinners');
        break;
      }

      case 'portal_jump': {
        raw.ball.x = rngRange(rng, 115, 245);
        const holeRight = rng() < 0.5;
        raw.hole.x = holeRight ? rngRange(rng, 215, 282) : rngRange(rng, 78, 145);
        raw.hole.y = rngRange(rng, 95, 142);
        const divY = rngRange(rng, 280, 325);
        raw.walls.push({ x: 180, y: divY, w: 324, h: 18, angle: 0 });
        const ax = holeRight ? rngRange(rng, 88, 155) : rngRange(rng, 205, 272);
        const ay = rngRange(rng, divY + 65, divY + 115);
        const bxExit = holeRight ? rngRange(rng, 165, 225) : rngRange(rng, 135, 195);
        const byExit = rngRange(rng, divY - 105, divY - 62);
        const inAng = Math.atan2(ay - raw.ball.y, ax - raw.ball.x);
        const outAng = Math.atan2(raw.hole.y - byExit, raw.hole.x - bxExit);
        raw.portals.push({
          id: `p_${holeNumber}_0`,
          colorIndex: holeNumber % 2,
          a: { x: ax, y: ay, r: 18 },
          b: { x: bxExit, y: byExit, r: 18 },
          exitAngleOffset: outAng - inAng + rngRange(rng, -0.08, 0.08)
        });
        forbidden.push('portals', 'walls');
        break;
      }

      case 'bumper_pinball': {
        const count = rngInt(rng, 2, 3);
        for (let i = 0; i < count; i++) {
          const px = clamp(82 + i * rngRange(rng, 80, 105) + rngRange(rng, -20, 20), 68, 292);
          const py = rngRange(rng, 225, 385);
          if (Math.hypot(px - bx, py - by) > 70 && Math.hypot(px - hx, py - hy) > 70) {
            raw.bumpers.push({
              id: `bmp_${holeNumber}_${i}`,
              x: px, y: py,
              r: rngRange(rng, 17, 22),
              boost: rngRange(rng, 1.12, 1.22),
              minSpeed: 370, maxSpeed: 680
            });
          }
        }
        const side = rng() < 0.5 ? -1 : 1;
        raw.walls.push({
          x: side < 0 ? rngRange(rng, 82, 128) : rngRange(rng, 232, 278),
          y: rngRange(rng, 185, 235),
          w: rngRange(rng, 110, 140), h: 15,
          angle: side * rngRange(rng, 0.35, 0.62)
        });
        forbidden.push('bumpers');
        break;
      }

      case 'boost_runway': {
        const angToHole = Math.atan2(hy - midY, hx - midX) + rngRange(rng, -0.22, 0.22);
        raw.boostZones.push({
          x: clamp(midX + rngRange(rng, -32, 32), 95, 265),
          y: clamp(midY + rngRange(rng, -32, 32), 235, 385),
          w: rngRange(rng, 105, 145), h: rngRange(rng, 44, 54),
          angle: angToHole,
          accel: rngRange(rng, 760, 860),
          maxSpeed: rngRange(rng, 580, 650)
        });
        const offSide = midX > 180 ? rngRange(rng, 65, 118) : rngRange(rng, 242, 295);
        raw.sand.push({
          shape: 'rect', x: offSide, y: rngRange(rng, 235, 355),
          w: rngRange(rng, 82, 108), h: rngRange(rng, 95, 130), angle: 0, rx: 22
        });
        forbidden.push('boostZones');
        break;
      }

      case 'button_gate': {
        const gateRight = rng() < 0.5;
        raw.ball.x = gateRight ? rngRange(rng, 85, 138) : rngRange(rng, 222, 275);
        raw.hole.x = gateRight ? rngRange(rng, 220, 275) : rngRange(rng, 85, 140);
        const barrierY = rngRange(rng, 215, 255);
        const wallW = rngRange(rng, 132, 154);
        const gateW = 324 - wallW;
        raw.walls.push({
          x: gateRight ? 18 + wallW * 0.5 : 342 - wallW * 0.5,
          y: barrierY, w: wallW, h: 16, angle: 0
        });
        const cid = holeNumber % 2;
        const gateId = `g_${holeNumber}_0`;
        raw.gates.push({
          id: gateId, colorIndex: cid,
          x: gateRight ? 342 - gateW * 0.5 : 18 + gateW * 0.5,
          y: barrierY, w: gateW, h: 16, angle: 0
        });
        const tBtn = rngRange(rng, 0.26, 0.36);
        const btnX = clamp(raw.ball.x + (raw.hole.x - raw.ball.x) * tBtn + rngRange(rng, -12, 12), 62, 298);
        const btnY = clamp(raw.ball.y + (raw.hole.y - raw.ball.y) * tBtn, barrierY + 95, raw.ball.y - 78);
        raw.buttons.push({
          id: `b_${holeNumber}_0`, gateId: gateId, colorIndex: cid,
          x: btnX, y: btnY, r: 18
        });
        forbidden.push('buttonsGates', 'walls');
        break;
      }

      case 'mixed_combo': {
        const flip = rng() < 0.5;
        raw.ball.x = flip ? rngRange(rng, 84, 140) : rngRange(rng, 220, 276);
        raw.hole.x = flip ? rngRange(rng, 220, 276) : rngRange(rng, 84, 140);
        raw.sand.push({
          shape: 'rect',
          x: flip ? rngRange(rng, 95, 145) : rngRange(rng, 215, 265),
          y: rngRange(rng, 310, 375),
          w: rngRange(rng, 96, 124), h: rngRange(rng, 84, 108), angle: 0, rx: 22
        });
        raw.ice.push({
          shape: 'rect',
          x: flip ? rngRange(rng, 215, 265) : rngRange(rng, 95, 145),
          y: rngRange(rng, 225, 295),
          w: rngRange(rng, 96, 124), h: rngRange(rng, 115, 155), angle: 0, rx: 20
        });
        raw.walls.push({
          x: flip ? rngRange(rng, 100, 145) : rngRange(rng, 215, 260),
          y: rngRange(rng, 210, 255),
          w: rngRange(rng, 110, 140), h: 15,
          angle: flip ? rngRange(rng, 0.15, 0.38) : rngRange(rng, -0.38, -0.15)
        });
        forbidden.push('sand', 'ice');
        break;
      }

      case 'multi_section':
      default: {
        const flip = rng() < 0.5;
        raw.ball.x = flip ? rngRange(rng, 215, 272) : rngRange(rng, 88, 145);
        raw.hole.x = flip ? rngRange(rng, 88, 145) : rngRange(rng, 215, 272);
        if (!allowSpinners || rng() < 0.55) {
          raw.movingGates.push({
            x: 180, y: rngRange(rng, 345, 385),
            w: rngRange(rng, 76, 98), h: 15, angle: 0, moveAngle: 0,
            amplitude: rngRange(rng, 64, 86), speed: rngRange(rng, 1.2, 1.65),
            phase: rngRange(rng, 0, Math.PI * 2)
          });
        } else {
          raw.spinners.push({
            x: 180, y: rngRange(rng, 340, 380),
            length: rngRange(rng, 84, 104), thickness: 13,
            angularSpeed: (rng() < 0.5 ? 1 : -1) * rngRange(rng, 1.1, 1.45),
            phase: rngRange(rng, 0, Math.PI * 2)
          });
        }
        const angBoost = Math.atan2(raw.hole.y - 255, raw.hole.x - 180) + rngRange(rng, -0.2, 0.2);
        raw.boostZones.push({
          x: rngRange(rng, 140, 220), y: rngRange(rng, 240, 275),
          w: rngRange(rng, 96, 120), h: 44, angle: angBoost,
          accel: 780, maxSpeed: 600
        });
        const waterX = flip ? rngRange(rng, 265, 300) : rngRange(rng, 60, 95);
        raw.water.push({ shape: 'circle', x: waterX, y: rngRange(rng, 215, 265), r: rngRange(rng, 34, 44) });
        forbidden.push('movingGates', 'spinners', 'boostZones', 'water');
        break;
      }
    }

    // Layer optional secondary mechanics ONLY from unlocked pool
    const normCheck = NS.Obstacles.normalizeLevel(raw);
    const currentCount = NS.Obstacles.countMechanics(normCheck);
    const targetMax = Math.min(profile.maxMechs, 4);
    const extras = Math.max(0, rngInt(rng, 0, Math.max(0, targetMax - currentCount)));
    for (let e = 0; e < extras; e++) {
      tryAddSecondaryMechanic(raw, holeNumber, rng, forbidden);
    }

    return NS.Obstacles.normalizeLevel(raw);
  }

  // Runtime caches & background pre-generation queue
  const cache = new Map();
  const recentFingerprints = [];
  const pregenQueue = [];
  let pregenScheduled = false;

  const stats = {
    checked: 0,
    generated: 0,
    rejected: 0,
    fallbacksUsed: 0,
    errorsCaught: 0
  };

  function rememberFingerprint(fp) {
    recentFingerprints.push(fp);
    if (recentFingerprints.length > 24) recentFingerprints.shift();
  }

  function cacheSet(holeNumber, level) {
    if (cache.size >= NS.CONFIG.GENERATOR_CACHE_LIMIT) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
    cache.set(holeNumber, level);
  }

  /**
   * Synchronously generates or retrieves a verified level for holeNumber.
   * Never throws unhandled errors and never returns an unverified or lock-violating level.
   */
  // Fixed-work generation: no wall clock, visit order, or mutable history in layout selection.
  const shapes=[[360,600],[360,680],[420,600],[420,680]];
  const keys=['walls','movingGates','water','sand','ice','bumpers','portals','boostZones','spinners','buttons','gates'];
  let templates=null;
  function getTemplates(){if(!templates)templates=[...NS.Levels.getAllFallbacks(),...NS.Levels.getAllHandcrafted().filter(l=>l.id!==1)];return templates;}
  function focusFor(n){const k=NS.CONFIG.PROGRESSION_SCHEDULE.filter(x=>x.level<n).pop();return k&&k.mechanic!=='basic'&&n-k.level<=3?k.mechanic:null;}
  function boardSize(n,a){return n<21||a>=8?shapes[0]:shapes[n%5===0?1+n%3:n%7===0?2:0];}
  // Quality gate: a winning shot is not enough if a straight shot also works.
  function isBreather(n){return n>20&&n%11===0&&!focusFor(n);}
  function hasDirectRoute(l){
    const ang=Math.atan2(l.hole.y-l.ball.y,l.hole.x-l.ball.x),times=NS.Obstacles.hasDynamicObstacles(l)?[0,.8,1.6,2.4]:[0];
    for(const t of times)for(const d of [0,-.025,.025])for(const p of [.35,.45,.55,.65,.75,.85,.95,1]){
      const v=NS.Physics.velocityFromAnglePower(ang+d,p),r=NS.Physics.simulateShot(l,v.vx,v.vy,t);
      if(r.outcome==='sink')return true;
    }
    return false;
  }
  function directBlocked(l){
    const O=NS.Obstacles,dx=l.hole.x-l.ball.x,dy=l.hole.y-l.ball.y;
    for(let i=8;i<=92;i+=2){const x=l.ball.x+dx*i/100,y=l.ball.y+dy*i/100;
      if(l.water.some(z=>O.pointInZone(x,y,z))||[...l.walls,...l.gates].some(w=>O.circleVsOBB(x,y,NS.CONFIG.BALL_RADIUS,w.x,w.y,w.w,w.h,w.angle)))return true;
    }
    return false;
  }
  function quality(l){
    if(isBreather(l.id))return true;
    return directBlocked(l)&&!hasDirectRoute(l);
  }
  function turnLayout(l,flipX,flipY){
    const sx=flipX?-1:1,sy=flipY?-1:1,ang=a=>Math.atan2(sy*Math.sin(a),sx*Math.cos(a));
    const coord=o=>{if(flipX)o.x=l.boardWidth-o.x;if(flipY)o.y=l.boardHeight-o.y;};
    for(const o of [l.ball,l.hole,...keys.flatMap(k=>l[k])]){
      if(o.a){coord(o.a);coord(o.b);o.exitAngleOffset*=sx*sy;continue;}
      coord(o);if(o.points)for(const p of o.points)coord(p);
      if(o.angle!==undefined)o.angle=ang(o.angle);
      if(o.moveAngle!==undefined)o.moveAngle=ang(o.moveAngle);
      if(o.angularSpeed!==undefined){o.phase=ang(o.phase);o.angularSpeed*=sx*sy;}
    }
    return l;
  }
  function solutionFor(l,angle,power,startTime,focus,tolerance=true){
    const v=NS.Physics.velocityFromAnglePower(angle,power),r=NS.Physics.simulateShot(l,v.vx,v.vy,startTime,{recordEvents:true});
    if(r.outcome!=='sink'||r.bounces>6)return null;
    const directAngle=Math.atan2(l.hole.y-l.ball.y,l.hole.x-l.ball.x);
    if(!isBreather(l.id)&&Math.abs(Math.atan2(Math.sin(angle-directAngle),Math.cos(angle-directAngle)))<.075)return null;
    const ev=r.events.map(e=>e.type);
    if(focus==='portals'&&!r.portalUses||focus==='buttonsGates'&&!r.buttonHits||focus==='sand'&&!ev.includes('sand')||focus==='ice'&&!ev.includes('ice')||focus==='boostZones'&&!ev.includes('boost')||(focus==='walls'||focus==='angledWalls')&&!r.bounces)return null;
    if(!isBreather(l.id)&&!r.bounces&&!r.portalUses&&!r.bumperHits&&!r.buttonHits&&Math.abs(Math.atan2(Math.sin(angle-Math.atan2(l.hole.y-l.ball.y,l.hole.x-l.ball.x)),Math.cos(angle-Math.atan2(l.hole.y-l.ball.y,l.hole.x-l.ball.x))))<.10)return null;
    if(focus==='bumpers'&&!r.bumperHits)return null;
    if(focus==='water'&&!r.bounces){const d=Math.atan2(l.hole.y-l.ball.y,l.hole.x-l.ball.x),q=NS.Physics.velocityFromAnglePower(d,.8);if(NS.Physics.simulateShot(l,q.vx,q.vy,0).outcome==='sink')return null;}
    const solution={angle,power,vx:v.vx,vy:v.vy,startTime,bounces:r.bounces,portalUses:r.portalUses,bumperHits:r.bumperHits,buttonHits:r.buttonHits};
    // Combined execution errors, and timing for every dynamic board, not only practice holes.
    const d=(l.id<=20?2:1.5)*Math.PI/180,dp=l.id<=20?.07:.05;
    let good=0,total=0;
    for(const da of [-d,0,d])for(const delta of [-dp,0,dp]){
      if(!da&&!delta)continue;
      total++;const p=Math.max(.05,Math.min(1,power+delta)),q=NS.Physics.velocityFromAnglePower(angle+da,p);
      if(NS.Physics.simulateShot(l,q.vx,q.vy,startTime).outcome==='sink')good++;
    }
    if(good<6)return null;
    solution.toleranceProbesPassed=good;
    if(NS.Obstacles.hasDynamicObstacles(l)){
      const q=l.movingGates[0],z=l.spinners[0];
      const period=q?2*Math.PI/Math.abs(q.speed):Math.PI/Math.abs(z.angularSpeed);
      let wins=0;
      for(let i=0;i<8;i++){if(NS.Physics.simulateShot(l,v.vx,v.vy,startTime+i*period/8).outcome==='sink')wins++;}
      if(wins<3||((focus==='movingGates'||focus==='spinners')&&wins>7))return null;
      let local=0;
      for(const dt of [-.25,-.125,.125,.25]){if(NS.Physics.simulateShot(l,v.vx,v.vy,Math.max(0,startTime+dt)).outcome==='sink')local++;}
      if(local<3)return null;
      solution.timingProbesPassed=wins;
    }
    return solution;
  }
  function setMeta(l,n,seed,attempt,kind){l.id=n;l.tutorialKey=null;l.introMechanic=null;l.meta={isHandcrafted:false,isFallback:kind==='fallback',family:l.family,attempt,seed,fingerprint:fingerprintLevel(l),mechanics:NS.Obstacles.getUsedMechanics(l),focus:focusFor(n),source:kind,rejectedBeforeAccept:attempt};return l;}
  function tryCandidate(n,family,rng,focus,size){
    const l=buildCandidate(n,family,rng,getDifficultyProfile(n));
    const dx=(size[0]-360)/2,dy=(size[1]-600)/2;
    if(dx||dy){for(const o of [l.ball,l.hole,...keys.flatMap(k=>l[k])]){if(o.a){o.a.x+=dx;o.a.y+=dy;o.b.x+=dx;o.b.y+=dy;}else{o.x+=dx;o.y+=dy;if(o.points)for(const p of o.points){p.x+=dx;p.y+=dy;}}}l.boardWidth=size[0];l.boardHeight=size[1];}
    if(focus&&!NS.Obstacles.getUsedMechanics(l).includes(focus)||!NS.Obstacles.areAllMechanicsUnlocked(l,n))return null;
    if(n>=8){turnLayout(l,rng()<.5,n>=14&&rng()<.35);}
    if(!isBreather(n)&&!directBlocked(l)) {
      // If the original geometry is too open, introduce a real obstacle across the direct route.
      const t=rngRange(rng,.32,.68),x=l.ball.x+(l.hole.x-l.ball.x)*t,y=l.ball.y+(l.hole.y-l.ball.y)*t;
      if(focus==='water'||n>=10&&rng()<.40)l.water.push({shape:'circle',x,y,r:rngRange(rng,29,53),w:60,h:60,angle:0,rx:12,points:null});
      else l.walls.push({x,y,w:rngRange(rng,65,112),h:15,angle:focus==='angledWalls'?.38:(Math.abs(l.hole.x-l.ball.x)>Math.abs(l.hole.y-l.ball.y)?Math.PI/2:0)});
    }
    if(!quality(l))return null;
    const bx=l.ball.x,by=l.ball.y,hx=l.hole.x,hy=l.hole.y;
    const targets=[[hx,hy],[56-hx,hy],[2*(l.boardWidth-28)-hx,hy],[hx,56-hy],...l.portals.map(p=>[p.a.x,p.a.y]),...l.buttons.map(p=>[p.x,p.y]),...l.bumpers.map(p=>[p.x,p.y]),...l.boostZones.map(p=>[p.x,p.y])];
    const times=NS.Obstacles.hasDynamicObstacles(l)?[0,.85,1.7]:[0];
    for(const [x,y] of targets)for(const power of [.62,.78,.92,.45,.99])for(const delta of [0,-.045,.045])for(const t of times){const shot=solutionFor(l,Math.atan2(y-by,x-bx)+delta,power,t,focus);if(shot){l.solution=shot;return l;}}
    return null;
  }
  function variant(n,base,rng,size,attempt){
    const l=NS.Obstacles.normalizeLevel(JSON.parse(JSON.stringify(base))),W=size[0],H=size[1];
    const flipX=rng()<.5,flipY=n>=25&&rng()<.22,sx=flipX?-1:1,sy=flipY?-1:1;
    const dx=W>360?(attempt%3===0?0:attempt%3===1?W-360:(W-360)/2):0,dy=H>600?(attempt%2===0?0:H-600):0;
    const shiftX=attempt<8?rngRange(rng,-15,15):0,shiftY=attempt<8?rngRange(rng,-18,18):0;
    const coord=o=>{o.x=(flipX?360-o.x:o.x)+dx+shiftX;o.y=(flipY?600-o.y:o.y)+dy+shiftY;},ang=a=>Math.atan2(sy*Math.sin(a),sx*Math.cos(a));
    for(const o of [l.ball,l.hole,...keys.flatMap(k=>l[k])]){if(o.a){coord(o.a);coord(o.b);o.exitAngleOffset*=sx*sy;continue;}coord(o);if(o.points)for(const q of o.points)coord(q);if(o.angle!==undefined)o.angle=ang(o.angle);if(o.moveAngle!==undefined)o.moveAngle=ang(o.moveAngle);if(o.angularSpeed!==undefined){o.phase=ang(o.phase);o.angularSpeed*=sx*sy;}}
    l.boardWidth=W;l.boardHeight=H;l.id=n;
    if(attempt<8){l.hole.x+=rngRange(rng,-12,12);l.hole.y+=rngRange(rng,-14,14);l.ball.x+=rngRange(rng,-9,9);l.ball.y+=rngRange(rng,-10,10);for(const o of l.walls)o.w*=rngRange(rng,.88,1.10);for(const o of [...l.water,...l.sand,...l.ice]){if(o.shape==='circle')o.r*=rngRange(rng,.88,1.10);else if(o.shape==='rect'){o.w*=rngRange(rng,.88,1.10);o.h*=rngRange(rng,.88,1.10);}}}
    for(const o of [l.ball,l.hole])if(o.x<36||o.x>W-36||o.y<36||o.y>H-36)return null;
    if(!NS.Obstacles.areAllMechanicsUnlocked(l,n)||!quality(l))return null;
    const angle=ang(base.solution.angle),pow=base.solution.power,st=base.solution.startTime||0,focus=focusFor(n);
    for(const delta of [0,-.025,.025,-.05,.05])for(const dp of [0,.035,-.035]){const shot=solutionFor(l,angle+delta,Math.max(.05,Math.min(1,pow+dp)),st,focus,attempt<8);if(shot){l.solution=shot;return l;}}
    return null;
  }
  // Construct challenges around actual simulated bank / bumper routes.
  // Vary the starting edge and rail, then place a hazard across the shortcut.
  function routeCandidate(n,rng,focus,size,attempt) {
    const W=size[0],H=size[1],O=NS.Obstacles,C=NS.CONFIG;
    const available=['walls','angledWalls','water','sand','ice','bumpers','boostZones','buttonsGates'].filter(k=>O.isMechanicUnlocked(k,n));
    const mode=focus||available[n%available.length];
    if(!['walls','angledWalls','water','sand','ice','bumpers','boostZones','movingGates','spinners','buttonsGates'].includes(mode))return null;
    const edge=(n+attempt)%4;
    const B={x:rngRange(rng,W*.27,W*.73),y:rngRange(rng,H*.25,H*.75)};
    if(edge===0)B.y=rngRange(rng,H*.74,H*.87);
    if(edge===1)B.x=rngRange(rng,W*.13,W*.24);
    if(edge===2)B.y=rngRange(rng,H*.13,H*.26);
    if(edge===3)B.x=rngRange(rng,W*.76,W*.87);
    // Initial shot points toward a side rail with a component along the course.
    const dest=edge===0||edge===2?{x:rng()<.5?28:W-28,y:rngRange(rng,H*.35,H*.65)}:{x:rngRange(rng,W*.36,W*.64),y:rng()<.5?28:H-28};
    let angle=Math.atan2(dest.y-B.y,dest.x-B.x),power=rngRange(rng,.70,.97),ux=Math.cos(angle),uy=Math.sin(angle);
    const raw={id:n,boardWidth:W,boardHeight:H,family:'route_'+mode,ball:B,hole:{x:W*.5,y:H*.5}};
    // Use a dummy cup away from the shot while tracing the path.
    raw.hole={x:B.x-ux*36,y:B.y-uy*36};
    const distance=Math.min(110,Math.hypot(dest.x-B.x,dest.y-B.y)*.45),x=B.x+ux*distance,y=B.y+uy*distance;
    if(mode==='bumpers'){
      const side=rng()<.5?-1:1,r=rngRange(rng,17,22),offset=(r+C.BALL_RADIUS)*rngRange(rng,.58,.84)*side;
      raw.bumpers=[{id:'route_bumper',x:x-uy*offset,y:y+ux*offset,r,boost:1.18,minSpeed:380,maxSpeed:720}];
      power=rngRange(rng,.55,.85);
    }
    if(mode==='sand')raw.sand=[{shape:'rect',x,y,w:rngRange(rng,68,100),h:rngRange(rng,45,65),angle,rx:14}];
    if(mode==='ice')raw.ice=[{shape:'rect',x,y,w:rngRange(rng,85,130),h:rngRange(rng,55,80),angle,rx:15}];
    if(mode==='boostZones')raw.boostZones=[{x,y,w:85,h:56,angle:angle+(rng()<.5?-.3:.3),accel:780,maxSpeed:650}];
    if(mode==='movingGates')raw.movingGates=[{x:x-uy*36,y:y+ux*36,w:72,h:15,angle:angle+Math.PI/2,moveAngle:angle+Math.PI/2,amplitude:42,speed:1.5,phase:0}];
    if(mode==='spinners')raw.spinners=[{x:x-uy*35,y:y+ux*35,length:78,thickness:13,angularSpeed:1.4,phase:rngRange(rng,0,Math.PI)}];
    const l=O.normalizeLevel(raw);
    const v=NS.Physics.velocityFromAnglePower(angle,power),trace=NS.Physics.simulateShot(l,v.vx,v.vy,0,{recordPath:true,recordEvents:true,dotSpacing:7});
    if(!trace.bounces&&!trace.bumperHits)return null;
    const hit=trace.bouncePoints[0];
    if(!hit)return null;
    let hitIdx=0,dist=Infinity;
    for(let i=0;i<trace.path.length;i++){const p=trace.path[i],d=Math.hypot(p.x-hit.x,p.y-hit.y);if(d<dist){dist=d;hitIdx=i;}}
    const pts=trace.path.slice(hitIdx+9,-2).filter(p=>p.x>48&&p.x<W-48&&p.y>48&&p.y<H-48&&Math.hypot(p.x-B.x,p.y-B.y)>150);
    if(!pts.length)return null;
    // Choose a later point, avoiding cups just after the rebound and tiny shots.
    const offset=Math.floor(rng()*pts.length);
    for(let k=0;k<Math.min(pts.length,8);k++){
      const p=pts[(offset+k*5)%pts.length];l.hole={x:p.x,y:p.y};
      const d=Math.hypot(p.x-B.x,p.y-B.y),tx=(p.x-B.x)/d,ty=(p.y-B.y)/d;
      if([...l.bumpers,...l.movingGates,...l.spinners].some(o=>Math.hypot(o.x-p.x,o.y-p.y)<65))continue;
      if(mode==='buttonsGates'){
        const vertical=Math.abs(p.x-B.x)>Math.abs(p.y-B.y),axis=vertical?'x':'y';
        const gateAt=(B[axis]+p[axis])*.5;
        const crossing=trace.path.findIndex(q=>(q[axis]-gateAt)*(B[axis]-gateAt)<=0);
        if(crossing<9)continue;
        const directDist=q=>Math.abs((q.x-B.x)*ty-(q.y-B.y)*tx);
        const choices=trace.path.slice(5,crossing-4).filter(q=>directDist(q)>32&&Math.abs(q[axis]-gateAt)>32&&Math.hypot(q.x-B.x,q.y-B.y)>40&&q.x>40&&q.x<W-40&&q.y>40&&q.y<H-40);
        if(!choices.length)continue;
        const q=choices[Math.floor(rng()*choices.length)];
        l.buttons=[{id:'route_button',gateId:'route_gate',colorIndex:n%2,x:q.x,y:q.y,r:18}];
        l.gates=[{id:'route_gate',colorIndex:n%2,x:vertical?gateAt:W/2,y:vertical?H/2:gateAt,w:vertical?H-36:W-36,h:16,angle:vertical?Math.PI/2:0}];
        const shot=solutionFor(l,angle,power,0,mode);
        if(shot&&quality(l)){l.solution=shot;return l;}
        l.buttons=[];l.gates=[];continue;
      }
      for(const f of [.48,.36,.62]){
        const hx=B.x+(p.x-B.x)*f,hy=B.y+(p.y-B.y)*f;
        const water=mode==='water'||mode==='spinners';
        const obstacle=water?{shape:attempt%2?'circle':'rect',x:hx,y:hy,r:31+attempt%4*5,w:68+attempt%3*12,h:55,angle:0,rx:16,points:null}:{x:hx,y:hy,w:70+attempt%4*12,h:15,angle:mode==='angledWalls'?Math.atan2(ty,tx)+Math.PI/2:(Math.abs(tx)>Math.abs(ty)?Math.PI/2:0)};
        const arr=water?l.water:l.walls;arr.push(obstacle);
        const shot=solutionFor(l,angle,power,0,focus||mode);
        if(shot&&quality(l)&&O.areAllMechanicsUnlocked(l,n)){l.solution=shot;return l;}
        arr.pop();
      }
    }
    return null;
  }
  function generate(n,seedBase=NS.CONFIG.GENERATOR_SEED,record=false){
    const C=NS.CONFIG,focus=record?null:focusFor(n),pool=getTemplates().filter(l=>NS.Obstacles.areAllMechanicsUnlocked(l,n)&&(!focus||NS.Obstacles.getUsedMechanics(l).includes(focus)));
    const families=getEligibleFamilies(n).filter(f=>!focus||FAMILY_DEFS.find(d=>d.name===f).requires.includes(focus)),options=families.length?families:getEligibleFamilies(n);
    if(n%3===0||focus==='bumpers'||focus==='buttonsGates'||focus&&n%3===1){for(let a=0;a<24;a++){const seed=hashSeed(seedBase,n,300+a,C.GENERATOR_VERSION),rng=createRng(seed);stats.checked++;const l=routeCandidate(n,rng,focus,boardSize(n,a),a);if(l){stats.generated++;return setMeta(l,n,seed,a,'route_generated');}stats.rejected++;}}
    for(let a=0;a<14;a++){const seed=hashSeed(seedBase,n,a,C.GENERATOR_VERSION),rng=createRng(seed);stats.checked++;const fam=options[(n+a)%options.length];const l=fam==='button_gate'?routeCandidate(n,rng,'buttonsGates',boardSize(n,a),a):tryCandidate(n,fam,rng,focus,boardSize(n,a));if(l){stats.generated++;return setMeta(l,n,seed,a,'generated');}stats.rejected++;}
    for(let a=0;a<40;a++){const seed=hashSeed(seedBase,n,a+100,C.GENERATOR_VERSION),rng=createRng(seed),base=pool[(n+a)%pool.length];stats.checked++;const l=variant(n,base,rng,boardSize(n,a),a);if(l){stats.generated++;return setMeta(l,n,seed,a+3,'verified_variant');}stats.rejected++;}
    for(let a=0;a<60;a++){const seed=hashSeed(seedBase,n,500+a,C.GENERATOR_VERSION);stats.checked++;const l=routeCandidate(n,createRng(seed),focus,boardSize(n,a),a);if(l){stats.generated++;return setMeta(l,n,seed,a+54,'route_generated');}stats.rejected++;}
    const base=pool[n%pool.length],l=NS.Obstacles.normalizeLevel(JSON.parse(JSON.stringify(base)));stats.fallbacksUsed++;return setMeta(l,n,hashSeed(seedBase,n,777,C.GENERATOR_VERSION),27,'fallback');
  }
  function getLevel(holeNumber,options){
    const n=Math.max(1,Math.floor(Number(holeNumber)||1));if(NS.Levels.isIntroLevel(n))return NS.Levels.getHandcraftedLevel(n);
    const opts=options||{};if(opts.bypassCache!==true&&cache.has(n))return cache.get(n);
    const saved=NS.CampaignCatalog&&NS.CampaignCatalog[n],l=saved?NS.Obstacles.normalizeLevel(JSON.parse(JSON.stringify(saved))):generate(n);
    if(opts.bypassCache!==true)cacheSet(n,l);return l;
  }

  function schedulePreGenerate(currentHole) {
    const ahead = NS.CONFIG.GENERATOR_PREGEN_AHEAD;
    for (let i = 1; i <= ahead; i++) {
      const target = currentHole + i;
      if (!NS.Levels.isIntroLevel(target) && !cache.has(target) && !pregenQueue.includes(target)) {
        pregenQueue.push(target);
      }
    }
    if (!pregenScheduled && pregenQueue.length > 0) {
      pregenScheduled = true;
      const runSlice = () => {
        pregenScheduled = false;
        if (pregenQueue.length === 0) return;
        const nextHole = pregenQueue.shift();
        if (!cache.has(nextHole)) {
          try {
            getLevel(nextHole, { timeBudgetMs: 32, maxAttempts: 12 });
          } catch (e) {
            stats.errorsCaught++;
          }
        }
        if (pregenQueue.length > 0) {
          scheduleNextTick(runSlice);
        }
      };
      scheduleNextTick(runSlice);
    }
  }

  function scheduleNextTick(fn) {
    if (typeof global.requestIdleCallback === 'function') {
      global.requestIdleCallback(() => fn(), { timeout: 140 });
    } else {
      setTimeout(fn, 24);
    }
  }

  function clearCache() {
    cache.clear();
    recentFingerprints.length = 0;
    pregenQueue.length = 0;
  }

  NS.Generator = {
    FAMILIES,
    FAMILY_DEFS,
    createRng,
    hashSeed,
    rngRange,
    rngInt,
    rngPick,
    getEligibleFamilies,
    focusFor,
    getRecordLevel: (n,seed) => {const num=Math.max(1,Math.floor(Number(n)||1));const choices=NS.RecordCatalog&&NS.RecordCatalog[num];const roll=hashSeed((Number(seed)>>>0)^0x91ab25df,num,19,6);const l=choices&&choices.length?NS.Obstacles.normalizeLevel(JSON.parse(JSON.stringify(choices[roll%choices.length]))):generate(Math.max(2,num),roll,true);l.id=num;l.meta.focus=null;l.meta.mode='record';return l;},
    hasDirectRoute,
    directBlocked,
    isBreather,
    getLevel,
    schedulePreGenerate,
    clearCache,
    fingerprintLevel,
    getStats: () => ({ ...stats })
  };
})(window);
