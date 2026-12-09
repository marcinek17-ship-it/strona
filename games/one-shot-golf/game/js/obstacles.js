(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function getMovingGateState(gate, t) {
    const moveAngle = gate.moveAngle || 0;
    const speed = gate.speed || 1.6;
    const amp = gate.amplitude || 0;
    const phase0 = gate.phase || 0;
    const ph = phase0 + speed * t;
    const offset = Math.sin(ph) * amp;
    const dOffset = Math.cos(ph) * amp * speed;
    const dx = Math.cos(moveAngle);
    const dy = Math.sin(moveAngle);
    return {
      x: gate.x + dx * offset,
      y: gate.y + dy * offset,
      vx: dx * dOffset,
      vy: dy * dOffset,
      w: gate.w,
      h: gate.h,
      angle: gate.angle || 0
    };
  }

  function getSpinnerState(spinner, t) {
    const omega = spinner.angularSpeed || 1.4;
    const phase0 = spinner.phase || 0;
    return {
      x: spinner.x,
      y: spinner.y,
      w: spinner.length,
      h: spinner.thickness || 14,
      angle: phase0 + omega * t,
      omega: omega
    };
  }

  function pointInPolygon(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function pointInRoundedRect(px, py, rect) {
    const angle = rect.angle || 0;
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const dx = px - rect.x;
    const dy = py - rect.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hw = rect.w * 0.5;
    const hh = rect.h * 0.5;
    if (Math.abs(lx) > hw || Math.abs(ly) > hh) return false;
    const rx = Math.min(rect.rx || 0, hw, hh);
    if (rx <= 0) return true;
    const ix = Math.abs(lx) - (hw - rx);
    const iy = Math.abs(ly) - (hh - rx);
    if (ix <= 0 || iy <= 0) return true;
    return (ix * ix + iy * iy) <= rx * rx;
  }

  function pointInZone(px, py, zone) {
    const shape = zone.shape || 'circle';
    if (shape === 'circle') {
      const dx = px - zone.x;
      const dy = py - zone.y;
      const r = zone.r || 24;
      return (dx * dx + dy * dy) <= r * r;
    }
    if (shape === 'rect') {
      return pointInRoundedRect(px, py, zone);
    }
    if (shape === 'poly' && Array.isArray(zone.points) && zone.points.length >= 3) {
      return pointInPolygon(px, py, zone.points);
    }
    return false;
  }

  function circleVsOBB(bx, by, radius, boxX, boxY, w, h, angle) {
    const cos = Math.cos(angle || 0);
    const sin = Math.sin(angle || 0);
    const dx = bx - boxX;
    const dy = by - boxY;

    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;

    const hw = w * 0.5;
    const hh = h * 0.5;

    const clx = clamp(lx, -hw, hw);
    const cly = clamp(ly, -hh, hh);

    const diffX = lx - clx;
    const diffY = ly - cly;
    const distSq = diffX * diffX + diffY * diffY;

    if (distSq >= radius * radius) {
      return null;
    }

    let localNx, localNy, pen;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      localNx = diffX / dist;
      localNy = diffY / dist;
      pen = radius - dist;
    } else {
      const overlapX = hw - Math.abs(lx);
      const overlapY = hh - Math.abs(ly);
      if (overlapX < overlapY) {
        localNx = lx >= 0 ? 1 : -1;
        localNy = 0;
        pen = overlapX + radius;
      } else {
        localNx = 0;
        localNy = ly >= 0 ? 1 : -1;
        pen = overlapY + radius;
      }
    }

    const nx = localNx * cos - localNy * sin;
    const ny = localNx * sin + localNy * cos;
    const cx = boxX + (clx * cos - cly * sin);
    const cy = boxY + (clx * sin + cly * cos);

    return { nx, ny, penetration: pen, cx, cy };
  }

  function testBoostZone(px, py, bz) {
    if (!pointInRoundedRect(px, py, { x: bz.x, y: bz.y, w: bz.w, h: bz.h, angle: bz.angle || 0, rx: 6 })) {
      return null;
    }
    const a = bz.angle || 0;
    return {
      dx: Math.cos(a),
      dy: Math.sin(a),
      accel: bz.accel || NS.CONFIG.BOOST_DEFAULT_ACCEL,
      maxSpeed: Math.min(bz.maxSpeed || NS.CONFIG.BOOST_DEFAULT_MAX_SPEED, NS.CONFIG.MAX_SPEED)
    };
  }

  function normalizeLevel(raw) {
    return {
      id: raw.id || 1,
      boardWidth: raw.boardWidth || NS.CONFIG.BOARD_WIDTH,
      boardHeight: raw.boardHeight || NS.CONFIG.BOARD_HEIGHT,
      family: raw.family || 'handcrafted',
      introMechanic: raw.introMechanic || null,
      tutorialKey: raw.tutorialKey || null,
      ball: { x: raw.ball.x, y: raw.ball.y },
      hole: { x: raw.hole.x, y: raw.hole.y },
      walls: Array.isArray(raw.walls) ? raw.walls.map((w) => ({
        x: w.x, y: w.y, w: w.w, h: w.h, angle: w.angle || 0
      })) : [],
      movingGates: Array.isArray(raw.movingGates) ? raw.movingGates.map((g) => ({
        x: g.x, y: g.y, w: g.w, h: g.h,
        angle: g.angle || 0,
        moveAngle: g.moveAngle || 0,
        amplitude: g.amplitude || 40,
        speed: g.speed || 1.6,
        phase: g.phase || 0
      })) : [],
      water: Array.isArray(raw.water) ? raw.water.map((z) => ({
        shape: z.shape || 'circle',
        x: z.x || 0, y: z.y || 0, r: z.r || 26,
        w: z.w || 60, h: z.h || 40, angle: z.angle || 0, rx: z.rx || 12,
        points: Array.isArray(z.points) ? z.points.map((p) => ({ x: p.x, y: p.y })) : null
      })) : [],
      sand: Array.isArray(raw.sand) ? raw.sand.map((z) => ({
        shape: z.shape || 'rect',
        x: z.x || 0, y: z.y || 0, r: z.r || 32,
        w: z.w || 80, h: z.h || 50, angle: z.angle || 0, rx: z.rx || 16,
        points: Array.isArray(z.points) ? z.points.map((p) => ({ x: p.x, y: p.y })) : null
      })) : [],
      ice: Array.isArray(raw.ice) ? raw.ice.map((z) => ({
        shape: z.shape || 'rect',
        x: z.x || 0, y: z.y || 0, r: z.r || 32,
        w: z.w || 80, h: z.h || 60, angle: z.angle || 0, rx: z.rx || 14,
        points: Array.isArray(z.points) ? z.points.map((p) => ({ x: p.x, y: p.y })) : null
      })) : [],
      bumpers: Array.isArray(raw.bumpers) ? raw.bumpers.map((b, idx) => ({
        id: b.id || `bmp_${idx}`,
        x: b.x, y: b.y,
        r: b.r || 17,
        boost: b.boost || NS.CONFIG.BUMPER_DEFAULT_BOOST,
        minSpeed: b.minSpeed || NS.CONFIG.BUMPER_MIN_OUT_SPEED,
        maxSpeed: b.maxSpeed || NS.CONFIG.BUMPER_MAX_OUT_SPEED
      })) : [],
      portals: Array.isArray(raw.portals) ? raw.portals.map((p, idx) => ({
        id: p.id || `portal_${idx}`,
        colorIndex: p.colorIndex || (idx % 2),
        a: { x: p.a.x, y: p.a.y, r: p.a.r || 16 },
        b: { x: p.b.x, y: p.b.y, r: p.b.r || 16 },
        exitAngleOffset: p.exitAngleOffset || 0
      })) : [],
      boostZones: Array.isArray(raw.boostZones) ? raw.boostZones.map((bz) => ({
        x: bz.x, y: bz.y, w: bz.w, h: bz.h,
        angle: bz.angle || 0,
        accel: bz.accel || NS.CONFIG.BOOST_DEFAULT_ACCEL,
        maxSpeed: bz.maxSpeed || NS.CONFIG.BOOST_DEFAULT_MAX_SPEED
      })) : [],
      spinners: Array.isArray(raw.spinners) ? raw.spinners.map((s) => ({
        x: s.x, y: s.y,
        length: s.length || 86,
        thickness: s.thickness || 13,
        angularSpeed: s.angularSpeed || 1.45,
        phase: s.phase || 0
      })) : [],
      buttons: Array.isArray(raw.buttons) ? raw.buttons.map((bt, idx) => ({
        id: bt.id || `btn_${idx}`,
        gateId: bt.gateId || `gate_${idx}`,
        colorIndex: bt.colorIndex || (idx % 2),
        x: bt.x, y: bt.y, r: bt.r || 14
      })) : [],
      gates: Array.isArray(raw.gates) ? raw.gates.map((gt, idx) => ({
        id: gt.id || `gate_${idx}`,
        colorIndex: gt.colorIndex || (idx % 2),
        x: gt.x, y: gt.y, w: gt.w, h: gt.h,
        angle: gt.angle || 0
      })) : [],
      solution: raw.solution || null,
      meta: raw.meta || null
    };
  }

  function hasDynamicObstacles(level) {
    return (level.movingGates && level.movingGates.length > 0) ||
      (level.spinners && level.spinners.length > 0);
  }

  /**
   * Lists exact mechanic keys present on a level (matching CONFIG.MECHANIC_UNLOCKS).
   */
  function getUsedMechanics(level) {
    const used = [];
    if (level.walls && level.walls.length > 0) {
      used.push('walls');
      for (let i = 0; i < level.walls.length; i++) {
        const ang = Math.abs(level.walls[i].angle || 0);
        // Check if non-orthogonal (neither ~0 nor ~pi/2)
        const modHalfPi = ang % (Math.PI / 2);
        if (modHalfPi > 0.03 && Math.abs(modHalfPi - Math.PI / 2) > 0.03) {
          used.push('angledWalls');
          break;
        }
      }
    }
    if (level.water && level.water.length > 0) used.push('water');
    if (level.sand && level.sand.length > 0) used.push('sand');
    if (level.ice && level.ice.length > 0) used.push('ice');
    if (level.movingGates && level.movingGates.length > 0) used.push('movingGates');
    if (level.portals && level.portals.length > 0) used.push('portals');
    if (level.bumpers && level.bumpers.length > 0) used.push('bumpers');
    if (level.boostZones && level.boostZones.length > 0) used.push('boostZones');
    if (level.spinners && level.spinners.length > 0) used.push('spinners');
    if ((level.buttons && level.buttons.length > 0) || (level.gates && level.gates.length > 0)) {
      used.push('buttonsGates');
    }
    return used;
  }

  function isMechanicUnlocked(mechanic, holeNumber) {
    const unlocks = (NS.CONFIG && NS.CONFIG.MECHANIC_UNLOCKS) || {};
    const req = unlocks[mechanic];
    if (req === undefined) return true;
    return holeNumber >= req;
  }

  function getUnlockedMechanics(holeNumber) {
    const unlocks = (NS.CONFIG && NS.CONFIG.MECHANIC_UNLOCKS) || {};
    const keys = Object.keys(unlocks);
    const out = [];
    for (let i = 0; i < keys.length; i++) {
      if (holeNumber >= unlocks[keys[i]]) {
        out.push(keys[i]);
      }
    }
    return out;
  }

  function areAllMechanicsUnlocked(level, holeNumber) {
    const used = getUsedMechanics(level);
    for (let i = 0; i < used.length; i++) {
      if (!isMechanicUnlocked(used[i], holeNumber)) return false;
    }
    return true;
  }

  function countMechanics(level) {
    return getUsedMechanics(level).length;
  }

  NS.Obstacles = {
    clamp,
    getMovingGateState,
    getSpinnerState,
    pointInPolygon,
    pointInRoundedRect,
    pointInZone,
    circleVsOBB,
    testBoostZone,
    normalizeLevel,
    hasDynamicObstacles,
    getUsedMechanics,
    isMechanicUnlocked,
    getUnlockedMechanics,
    areAllMechanicsUnlocked,
    countMechanics
  };
})(window);
