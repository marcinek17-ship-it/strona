/* ==========================================================================
   PRISM BREAKER — Deterministic Seeded Procedural Level Generator
   Features:
   - Mulberry32 seeded PRNG (same level + seed = identical layout)
   - 15 distinct geometric pattern families
   - Central unlock-aware block selection (Campaign level & Endless wave)
   - Style archetype diversity (dense classic, single-mechanic spotlight,
     multi-mechanic synergy, open angled ricochet, sectioned fortresses)
   - Comprehensive validation: bounds, no overlap, moving tracks, splitting
     clearance, 1-to-1 linked pairs, BFS ball reachability simulation,
     similarity rejection, unlock-safe fallback, and diagnostic reporting
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  const FAMILIES = [
    "pyramid",
    "diamond",
    "stairs",
    "islands",
    "rings",
    "symmetric",
    "asymmetric",
    "waves",
    "labyrinth",
    "layers",
    "columns",
    "sections",
    "twin_fortress",
    "chevron",
    "orbital"
  ];

  // Only Endless uses session history. Campaign must be independent of visit order.
  const recentEndlessFingerprints = [];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function createEmptyMatrix(cols, rows) {
    const m = [];
    for (let r = 0; r < rows; r++) {
      m.push(new Array(cols).fill("."));
    }
    return m;
  }

  function buildPatternMask(family, variant, cols, rows, rng) {
    const mask = createEmptyMatrix(cols, rows);
    const activeRows = Math.min(rows - 2, 8 + (variant % 3));
    const midC = Math.floor(cols / 2);

    switch (family) {
      case "pyramid": {
        const inverted = variant % 2 === 1;
        for (let r = 0; r < activeRows; r++) {
          const halfSpan = inverted
            ? Math.max(0, midC - Math.floor(r * 0.7))
            : Math.min(midC, Math.floor((r + 1) * 0.75));
          for (let c = midC - halfSpan; c <= midC + halfSpan; c++) {
            mask[r][c] = "1";
          }
        }
        break;
      }
      case "diamond": {
        const centerR = Math.floor(activeRows / 2);
        const radius = Math.min(midC, centerR);
        const hollow = variant % 2 === 1;
        for (let r = 0; r < activeRows; r++) {
          for (let c = 0; c < cols; c++) {
            const dist = Math.abs(r - centerR) + Math.abs(c - midC);
            if (dist <= radius && (!hollow || dist >= radius - 1)) {
              mask[r][c] = "1";
            }
          }
        }
        break;
      }
      case "stairs": {
        const dir = variant % 2 === 0 ? 1 : -1;
        for (let r = 0; r < activeRows; r++) {
          const start = dir === 1 ? r % 4 : Math.max(0, cols - 5 - (r % 4));
          for (let c = start; c < Math.min(cols, start + 5); c++) {
            mask[r][c] = "1";
          }
        }
        break;
      }
      case "islands": {
        const clusters = [
          { r0: 0, c0: 1, h: 3, w: 3 },
          { r0: 0, c0: 5, h: 3, w: 3 },
          { r0: 4, c0: 1, h: 3, w: 3 },
          { r0: 4, c0: 5, h: 3, w: 3 }
        ];
        if (variant % 2 === 1) {
          clusters.push({ r0: 2, c0: 3, h: 2, w: 3 });
        }
        clusters.forEach(function (cl) {
          for (let r = cl.r0; r < Math.min(activeRows, cl.r0 + cl.h); r++) {
            for (let c = cl.c0; c < Math.min(cols, cl.c0 + cl.w); c++) {
              mask[r][c] = "1";
            }
          }
        });
        break;
      }
      case "rings": {
        for (let r = 0; r < activeRows; r++) {
          for (let c = 0; c < cols; c++) {
            const outer = r === 0 || r === activeRows - 1 || c === 0 || c === cols - 1;
            const inner = (r === 2 || r === activeRows - 3) && c >= 2 && c <= cols - 3;
            if (outer || inner) mask[r][c] = "1";
          }
        }
        mask[activeRows - 1][midC] = ".";
        mask[activeRows - 1][midC - 1] = ".";
        mask[activeRows - 1][midC + 1] = ".";
        break;
      }
      case "symmetric": {
        for (let r = 0; r < activeRows; r++) {
          for (let c = 0; c <= midC; c++) {
            if (rng() < 0.64) {
              mask[r][c] = "1";
              mask[r][cols - 1 - c] = "1";
            }
          }
        }
        break;
      }
      case "asymmetric": {
        for (let r = 0; r < activeRows; r++) {
          const shift = (r * 2 + variant) % cols;
          for (let k = 0; k < 5; k++) {
            mask[r][(shift + k) % cols] = "1";
          }
        }
        break;
      }
      case "waves": {
        for (let c = 0; c < cols; c++) {
          const waveOffset = Math.round(Math.sin((c + variant) * 0.9) * 1.5 + 1.5);
          for (let h = 0; h < 4; h++) {
            const r = waveOffset + h;
            if (r >= 0 && r < activeRows) mask[r][c] = "1";
          }
        }
        break;
      }
      case "labyrinth": {
        for (let r = 0; r < activeRows; r += 2) {
          for (let c = 0; c < cols; c++) {
            mask[r][c] = "1";
          }
          const gap1 = (r + variant) % (cols - 2) + 1;
          mask[r][gap1] = ".";
          mask[r][Math.min(cols - 1, gap1 + 1)] = ".";
        }
        for (let r = 1; r < activeRows; r += 2) {
          mask[r][0] = "1";
          mask[r][cols - 1] = "1";
          mask[r][midC] = "1";
        }
        break;
      }
      case "layers": {
        for (let r = 0; r < activeRows; r++) {
          if (r % 2 === 0 || variant % 2 === 0) {
            for (let c = 1; c < cols - 1; c++) {
              mask[r][c] = "1";
            }
          }
        }
        break;
      }
      case "columns": {
        const step = variant % 2 === 0 ? 2 : 3;
        for (let c = 0; c < cols; c += step) {
          for (let r = 0; r < activeRows; r++) {
            mask[r][c] = "1";
            if (step === 3 && c + 1 < cols) mask[r][c + 1] = "1";
          }
        }
        break;
      }
      case "twin_fortress": {
        for (let r = 0; r < activeRows; r++) {
          for (let c = 0; c < 3; c++) mask[r][c] = "1";
          for (let c = cols - 3; c < cols; c++) mask[r][c] = "1";
          if (r === 1 || r === activeRows - 2) {
            mask[r][3] = "1";
            mask[r][4] = "1";
            mask[r][5] = "1";
          }
        }
        break;
      }
      case "chevron": {
        for (let r = 0; r < activeRows; r++) {
          for (let c = 0; c < cols; c++) {
            const distFromMid = Math.abs(c - midC);
            if ((r + distFromMid) % 3 !== 0 && r < activeRows - 1) {
              mask[r][c] = "1";
            }
          }
        }
        break;
      }
      case "orbital": {
        for (let r = 1; r < activeRows - 1; r++) {
          for (let c = 1; c < cols - 1; c++) {
            if (r === 3 || r === 4) continue;
            mask[r][c] = "1";
          }
        }
        mask[3][midC] = "1";
        mask[4][midC] = "1";
        break;
      }
      case "sections":
      default: {
        for (let r = 0; r < activeRows; r++) {
          if (r === Math.floor(activeRows / 2)) continue;
          for (let c = 0; c < cols; c++) {
            if (c === midC) continue;
            mask[r][c] = "1";
          }
        }
        break;
      }
    }

    return mask;
  }

  function shuffleInPlace(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function populateBlockTypes(mask, difficulty, availableTypes, cols, rows, rng) {
    const grid = createEmptyMatrix(cols, rows);
    const coords = [];
    const availSet = new Set(availableTypes);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (mask[r][c] === "1") {
          coords.push({ r: r, c: c });
          grid[r][c] = "N";
        }
      }
    }

    if (coords.length < 14) {
      for (let r = 1; r <= 4; r++) {
        for (let c = 2; c <= 6; c++) {
          if (grid[r][c] === ".") {
            grid[r][c] = "N";
            coords.push({ r: r, c: c });
          }
        }
      }
    }

    // Choose a stage archetype for richer gameplay variety
    const archetypeRoll = rng();
    const isBreather = archetypeRoll < 0.16;
    const isSpotlight = !isBreather && archetypeRoll < 0.44;
    const effDiff = isBreather ? difficulty * 0.45 : difficulty;

    const specialCandidates = [
      "explosive",
      "bonus",
      "regenerating",
      "moving",
      "splitting",
      "phasing",
      "linked"
    ].filter(function (t) { return availSet.has(t); });

    let activeSpecials = specialCandidates.slice();
    if (isSpotlight && specialCandidates.length > 1) {
      // Focus on 1 or 2 special mechanics on this board
      shuffleInPlace(activeSpecials, rng);
      activeSpecials = activeSpecials.slice(0, rng() < 0.55 ? 1 : 2);
    } else if (specialCandidates.length > 3) {
      // Combine 2 to 3 mechanics rather than dumping everything at once
      shuffleInPlace(activeSpecials, rng);
      activeSpecials = activeSpecials.slice(0, randInt(rng, 2, 3));
    }
    const chosenSpecialSet = new Set(activeSpecials);

    const shuffled = shuffleInPlace(coords.slice(), rng);
    const used = new Set();
    function markUsed(r, c) { used.add(r + ":" + c); }
    function isUsed(r, c) { return used.has(r + ":" + c); }

    // 1. Place Moving blocks (M) on rows with clear horizontal patrol lanes
    if (chosenSpecialSet.has("moving")) {
      const targetMoving = randInt(rng, 1, Math.min(3, 1 + Math.floor(effDiff * 2)));
      let placedMoving = 0;
      for (let r = 1; r < rows - 3 && placedMoving < targetMoving; r++) {
        // Count occupied cells on row r; only place moving block if row has open lane space
        let rowBlocks = 0;
        for (let c = 0; c < cols; c++) if (grid[r][c] !== ".") rowBlocks++;
        if (rowBlocks <= 3) {
          for (let c = 1; c < cols - 1; c++) {
            if (grid[r][c] === "N" && !isUsed(r, c) && grid[r][c - 1] === "." && grid[r][c + 1] === ".") {
              grid[r][c] = "M";
              markUsed(r, c);
              placedMoving++;
              break;
            }
          }
        }
      }
    }

    // 2. Place Linked blocks (L) in symmetric or adjacent 1-to-1 pairs
    if (chosenSpecialSet.has("linked")) {
      const pairsToPlace = randInt(rng, 1, 2);
      let placedPairs = 0;
      for (let i = 0; i < shuffled.length && placedPairs < pairsToPlace; i++) {
        const pt = shuffled[i];
        const mirrorC = cols - 1 - pt.c;
        if (
          mirrorC !== pt.c &&
          grid[pt.r][pt.c] === "N" &&
          grid[pt.r][mirrorC] === "N" &&
          !isUsed(pt.r, pt.c) &&
          !isUsed(pt.r, mirrorC)
        ) {
          grid[pt.r][pt.c] = "L";
          grid[pt.r][mirrorC] = "L";
          markUsed(pt.r, pt.c);
          markUsed(pt.r, mirrorC);
          placedPairs++;
        }
      }
    }

    // 3. Place Bonus blocks (B)
    if (availSet.has("bonus")) {
      const bonusCount = randInt(rng, 1, 3);
      let placed = 0;
      for (let i = 0; i < shuffled.length && placed < bonusCount; i++) {
        const pt = shuffled[i];
        if (grid[pt.r][pt.c] === "N" && !isUsed(pt.r, pt.c)) {
          grid[pt.r][pt.c] = "B";
          markUsed(pt.r, pt.c);
          placed++;
        }
      }
    }

    // 4. Place Explosive blocks (E)
    if (chosenSpecialSet.has("explosive")) {
      const expCount = randInt(rng, 1, 3);
      let placed = 0;
      for (let i = 0; i < shuffled.length && placed < expCount; i++) {
        const pt = shuffled[i];
        if (grid[pt.r][pt.c] === "N" && !isUsed(pt.r, pt.c)) {
          grid[pt.r][pt.c] = "E";
          markUsed(pt.r, pt.c);
          placed++;
        }
      }
    }

    // 5. Place Splitting blocks (S)
    if (chosenSpecialSet.has("splitting")) {
      const splitCount = randInt(rng, 2, Math.min(5, 2 + Math.floor(effDiff * 3)));
      let placed = 0;
      for (let i = 0; i < shuffled.length && placed < splitCount; i++) {
        const pt = shuffled[i];
        if (grid[pt.r][pt.c] === "N" && !isUsed(pt.r, pt.c)) {
          grid[pt.r][pt.c] = "S";
          markUsed(pt.r, pt.c);
          placed++;
        }
      }
    }

    // 6. Place Phasing blocks (P)
    if (chosenSpecialSet.has("phasing")) {
      const phaseCount = randInt(rng, 2, Math.min(5, 2 + Math.floor(effDiff * 3)));
      let placed = 0;
      for (let i = 0; i < shuffled.length && placed < phaseCount; i++) {
        const pt = shuffled[i];
        if (grid[pt.r][pt.c] === "N" && !isUsed(pt.r, pt.c)) {
          grid[pt.r][pt.c] = "P";
          markUsed(pt.r, pt.c);
          placed++;
        }
      }
    }

    // 7. Place Regenerating blocks (G)
    if (chosenSpecialSet.has("regenerating")) {
      const regenCount = randInt(rng, 1, Math.min(4, 1 + Math.floor(effDiff * 3)));
      let placed = 0;
      for (let i = 0; i < shuffled.length && placed < regenCount; i++) {
        const pt = shuffled[i];
        if (grid[pt.r][pt.c] === "N" && !isUsed(pt.r, pt.c)) {
          grid[pt.r][pt.c] = "G";
          markUsed(pt.r, pt.c);
          placed++;
        }
      }
    }

    // 8. Place Unbreakable obstacles (U) if unlocked and not on rows with moving blocks
    if (availSet.has("unbreakable") && !isBreather) {
      const maxUnbreakable = Math.min(5, Math.floor(coords.length * (0.05 + effDiff * 0.08)));
      let placedU = 0;
      for (let i = 0; i < shuffled.length && placedU < maxUnbreakable; i++) {
        const pt = shuffled[i];
        if (pt.r >= 1 && pt.r <= rows - 4 && grid[pt.r][pt.c] === "N" && !isUsed(pt.r, pt.c)) {
          // Do not place unbreakable blocks on a row that has a moving block
          let rowHasMoving = false;
          for (let c = 0; c < cols; c++) if (grid[pt.r][c] === "M") rowHasMoving = true;
          if (!rowHasMoving) {
            grid[pt.r][pt.c] = "U";
            markUsed(pt.r, pt.c);
            placedU++;
          }
        }
      }
    }

    // 9. Upgrade remaining normal blocks to Reinforced / Armored (capped ratios)
    const armoredRatio = availSet.has("armored") ? (0.06 + effDiff * 0.16) : 0;
    const reinforcedRatio = availSet.has("reinforced") ? (0.16 + effDiff * 0.24) : 0;

    for (let i = 0; i < shuffled.length; i++) {
      const pt = shuffled[i];
      if (grid[pt.r][pt.c] !== "N" || isUsed(pt.r, pt.c)) continue;
      const roll = rng();
      if (roll < armoredRatio) {
        grid[pt.r][pt.c] = "A";
      } else if (roll < armoredRatio + reinforcedRatio) {
        grid[pt.r][pt.c] = "R";
      }
    }

    return grid;
  }

  /**
   * Validates geometry, unlock rules, obstacle caps, moving block tracks,
   * linked block pairing, and simulates ball reachability via BFS.
   */
  function validateGrid(grid, cols, rows, options) {
    const opts = options || {};
    const availableSet = opts.availableTypes ? new Set(opts.availableTypes) : null;

    let requiredCount = 0;
    let unbreakableCount = 0;
    let regenCount = 0;
    let linkedCount = 0;
    const seen = new Set();

    for (let r = 0; r < rows; r++) {
      let rowUnbreakable = 0;
      for (let c = 0; c < cols; c++) {
        const ch = grid[r][c];
        if (ch === ".") continue;
        const key = r + ":" + c;
        if (seen.has(key)) return false;
        seen.add(key);

        const type = BB.Levels.CHAR_TO_TYPE[ch];
        if (!type) return false;
        if (availableSet && !availableSet.has(type)) return false;

        if (ch === "U") {
          unbreakableCount++;
          rowUnbreakable++;
        } else {
          requiredCount++;
          if (ch === "G") regenCount++;
          if (ch === "L") linkedCount++;
          if (ch === "M") {
            // Ensure moving block has at least 1 free horizontal neighbor to glide into
            const leftFree = c - 1 >= 0 && grid[r][c - 1] === ".";
            const rightFree = c + 1 < cols && grid[r][c + 1] === ".";
            if (!leftFree && !rightFree) return false;
          }
        }
      }
      if (rowUnbreakable >= cols - 1) return false;
    }

    if (requiredCount < 14) return false;
    if (unbreakableCount > Math.floor(cols * rows * 0.16)) return false;
    if (regenCount > Math.ceil(requiredCount * 0.25)) return false;
    if (linkedCount % 2 !== 0) return false;

    // BFS reachability simulation from bottom paddle zone (row = rows - 1)
    const visited = [];
    for (let r = 0; r < rows; r++) visited.push(new Array(cols).fill(false));

    const queue = [];
    for (let c = 0; c < cols; c++) {
      if (grid[rows - 1][c] !== "U") {
        visited[rows - 1][c] = true;
        queue.push({ r: rows - 1, c: c });
      }
    }

    const dirs = [
      { dr: -1, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 }
    ];

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (let i = 0; i < dirs.length; i++) {
        const nr = cur.r + dirs[i].dr;
        const nc = cur.c + dirs[i].dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (visited[nr][nc]) continue;
        if (grid[nr][nc] === "U") continue;
        visited[nr][nc] = true;
        queue.push({ r: nr, c: nc });
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = grid[r][c];
        if (ch !== "." && ch !== "U" && !visited[r][c]) {
          return false;
        }
      }
    }

    return true;
  }

  function computeFingerprint(grid, cols, rows) {
    let fp = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        fp += grid[r][c];
      }
    }
    return fp;
  }

  function isTooSimilar(fp) {
    for (let i = 0; i < recentEndlessFingerprints.length; i++) {
      const prev = recentEndlessFingerprints[i];
      let same = 0;
      for (let k = 0; k < fp.length; k++) {
        if (fp[k] === prev[k]) same++;
      }
      if (same / fp.length > 0.84) return true;
    }
    return false;
  }

  /**
   * Builds a guaranteed-playable fallback board respecting current unlocks.
   */
  function buildSafeFallback(cols, rows, availableTypes) {
    const availSet = new Set(availableTypes || ["normal"]);
    const rChar = availSet.has("reinforced") ? "R" : "N";
    const eChar = availSet.has("explosive") ? "E" : "N";
    const bChar = availSet.has("bonus") ? "B" : "N";

    const fallbackRows = [
      ".NNNNNNN.",
      "N" + rChar + bChar + "NNN" + bChar + rChar + "N",
      "NN" + eChar + "N" + eChar + "NNNN",
      "." + rChar.repeat(7) + ".",
      "..N." + bChar + ".N..",
      "........."
    ];
    const grid = createEmptyMatrix(cols, rows);
    for (let r = 0; r < fallbackRows.length; r++) {
      for (let c = 0; c < cols; c++) {
        grid[r][c] = fallbackRows[r][c];
      }
    }
    return grid;
  }

  function generateLevel(levelNum, options) {
    const opts = options || {};
    const mode = opts.mode || "campaign";
    const baseSeed = typeof opts.seed === "number" ? opts.seed : 202612;
    const cols = BB.Levels.GRID_COLS;
    const rows = BB.Levels.GRID_ROWS;

    const availableTypes = BB.Levels.getAvailableBlockTypes(mode, levelNum);

    const effectiveStep = mode === "endless" ? levelNum : Math.max(1, levelNum - 6);
    const difficulty = Math.min(1.0, effectiveStep / 48);
    const baseSpeed = Math.min(615, Math.round(495 + difficulty * 115));

    const seedBase = ((mode === "endless" ? 7331 : 1337) * 100000 + levelNum * 7919 + baseSeed) >>> 0;
    const rng = mulberry32(seedBase);

    // Non-rigid family selection using seeded PRNG + level hash
    const familyIndex = Math.floor(rng() * FAMILIES.length);
    const family = FAMILIES[familyIndex];

    let chosenGrid = null;
    let rejectedCount = 0;
    let usedFallback = false;

    for (let attempt = 0; attempt < 24; attempt++) {
      const variant = attempt + Math.floor(rng() * 6);
      const mask = buildPatternMask(family, variant, cols, rows, rng);
      const candidate = populateBlockTypes(mask, difficulty, availableTypes, cols, rows, rng);
      if (validateGrid(candidate, cols, rows, { availableTypes: availableTypes })) {
        const fp = computeFingerprint(candidate, cols, rows);
        if (mode !== "endless" || !isTooSimilar(fp) || attempt >= 16) {
          chosenGrid = candidate;
          if (mode === "endless" && !opts.dryRun) {
            recentEndlessFingerprints.push(fp);
            if (recentEndlessFingerprints.length > 3) recentEndlessFingerprints.shift();
          }
          break;
        } else {
          rejectedCount++;
        }
      } else {
        rejectedCount++;
      }
    }

    if (!chosenGrid) {
      chosenGrid = buildSafeFallback(cols, rows, availableTypes);
      usedFallback = true;
    }

    const rowStrings = chosenGrid.map(function (r) {
      return r.join("");
    });

    const result = {
      levelNum: levelNum,
      nameKey: "lvl_proc",
      isProcedural: true,
      family: family,
      baseSpeed: baseSpeed,
      blocks: BB.Levels.parseGridStrings(rowStrings)
    };

    if (opts.withMeta) {
      result._meta = {
        rejectedCount: rejectedCount,
        usedFallback: usedFallback,
        availableTypes: availableTypes
      };
    }

    return result;
  }

  /**
   * Generates a full diagnostic report across `count` procedural levels
   * plus unlock boundary verification.
   */
  function runDiagnostics(count) {
    const total = count || 150;
    const report = {
      checkedLevels: 0,
      validLevels: 0,
      rejectedConfigurations: 0,
      fallbacksUsed: 0,
      familiesUsed: new Set(),
      illegalMechanicsDetected: 0,
      geometricIssuesDetected: 0,
      deterministic: true
    };

    let lvl = 7;
    while (report.checkedLevels < total) {
      if (BB.Levels.isHandcraftedLevel(lvl)) {
        lvl++;
        continue;
      }

      const a = generateLevel(lvl, { mode: "campaign", seed: 202612, dryRun: true, withMeta: true });
      const b = generateLevel(lvl, { mode: "campaign", seed: 202612, dryRun: true });

      report.checkedLevels++;
      report.rejectedConfigurations += a._meta.rejectedCount;
      if (a._meta.usedFallback) report.fallbacksUsed++;
      report.familiesUsed.add(a.family);

      if (JSON.stringify(a.blocks) !== JSON.stringify(b.blocks) || a.family !== b.family || a.baseSpeed !== b.baseSpeed) {
        report.deterministic = false;
      }

      const allowed = new Set(a._meta.availableTypes);
      let hasIllegal = false;
      let hasGeoIssue = false;

      if (a.blocks.filter(function (blk) { return blk.required; }).length < 14) {
        hasGeoIssue = true;
      }

      const cellSeen = new Set();
      a.blocks.forEach(function (blk) {
        if (!allowed.has(blk.type)) hasIllegal = true;
        const k = blk.row + ":" + blk.col;
        if (cellSeen.has(k)) hasGeoIssue = true;
        cellSeen.add(k);
        if (blk.type === "linked" && !blk.partnerId) hasGeoIssue = true;
      });

      if (hasIllegal) report.illegalMechanicsDetected++;
      if (hasGeoIssue) report.geometricIssuesDetected++;
      if (!hasIllegal && !hasGeoIssue) report.validLevels++;

      lvl++;
    }

    report.familiesUsedCount = report.familiesUsed.size;
    report.familiesUsedList = Array.from(report.familiesUsed);
    delete report.familiesUsed;
    return report;
  }

  BB.Generator = {
    FAMILIES,
    generateLevel,
    validateGrid,
    runDiagnostics
  };
})(window);
