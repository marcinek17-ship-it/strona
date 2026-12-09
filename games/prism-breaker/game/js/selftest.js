/* ==========================================================================
   PRISM BREAKER — Built-In Diagnostic & Automated Self-Test Suite
   Run in browser DevTools Console via: BB.SelfTest.run(150)
   ========================================================================== */
(function (global) {
  "use strict";

  const BB = (global.BB = global.BB || {});

  function assert(cond, msg) {
    if (!cond) throw new Error("Assertion failed: " + msg);
  }

  function approxEqual(a, b, eps) {
    return Math.abs(a - b) <= (eps || 1e-5);
  }

  function run(proceduralCount) {
    const count = proceduralCount || 150;
    const results = {
      passed: 0,
      failed: 0,
      errors: [],
      generatorReport: null
    };

    function test(name, fn) {
      try {
        fn();
        results.passed += 1;
      } catch (err) {
        results.failed += 1;
        results.errors.push(name + " -> " + err.message);
      }
    }

    // 1. Validate all handcrafted milestone levels & unlock compliance
    test("Handcrafted milestone levels & unlock schedule", function () {
      const milestoneIds = Object.keys(BB.Levels.HANDCRAFTED_MAP).map(Number);
      assert(milestoneIds.length >= 13, "Missing milestone handcrafted levels");
      milestoneIds.forEach(function (lvlNum) {
        const lvl = BB.Levels.getHandcraftedLevel(lvlNum);
        assert(lvl && lvl.blocks.length >= 10, "Level " + lvlNum + " missing blocks");
        const allowed = new Set(BB.Levels.getAvailableBlockTypes("campaign", lvlNum));
        lvl.blocks.forEach(function (b) {
          assert(allowed.has(b.type), "Level " + lvlNum + " uses locked block: " + b.type);
        });
      });
    });

    // 2. Physics angle clamping against infinite horizontal & vertical loops
    test("Physics angle clamping against infinite loops", function () {
      const ball = { vx: 500, vy: 0.01 };
      BB.Physics.enforceAngleBounds(ball, 500);
      assert(Math.abs(ball.vy) >= 500 * 0.24, "vy not clamped on near-horizontal vector");
      assert(approxEqual(Math.hypot(ball.vx, ball.vy), 500, 1e-4), "speed altered after horizontal clamp");

      const ballNeg = { vx: -500, vy: -0.01 };
      BB.Physics.enforceAngleBounds(ballNeg, 500);
      assert(ballNeg.vy <= -500 * 0.24, "negative vy not clamped on near-horizontal vector");
      assert(ballNeg.vx < 0, "vx sign flipped during clamp");

      const ball2 = { vx: 0.01, vy: -500 };
      BB.Physics.enforceAngleBounds(ball2, 500);
      assert(Math.abs(ball2.vx) >= 500 * 0.24, "vx not clamped on near-vertical vector");
      assert(approxEqual(Math.hypot(ball2.vx, ball2.vy), 500, 1e-4), "speed altered after vertical clamp");
    });

    // 3. High-speed anti-tunneling collision test
    test("Physics anti-tunneling at max speed (780 px/s)", function () {
      const blk = BB.Levels.createBlockFromChar("N", 4, 5, 1);
      const rect = BB.Physics.getBlockRect(blk);
      let hitCount = 0;

      const simState = {
        blocks: [blk],
        paddle: { x: 270, y: 856, w: 104, h: 16 },
        balls: [
          {
            x: rect.x + rect.w * 0.5,
            y: rect.y + rect.h + 15,
            vx: 0,
            vy: -780,
            r: 9,
            baseSpeed: 780,
            latched: false,
            caughtByMagnet: false,
            latchOffset: 0,
            latchTimer: 0,
            trail: [],
            piercedIds: new Set()
          }
        ],
        slowTimer: 0,
        fireTimer: 0,
        magnetTimer: 0,
        shieldActive: false
      };

      BB.Physics.step(simState, 0.05, {
        onBlockHit: function () { hitCount += 1; }
      });
      assert(hitCount >= 1, "Fast ball tunneled through block");
    });

    // 4. Automatic aimer sweep, left/right direction parity & Magnet consistency
    test("Smooth auto-aimer and exact launch through vertical", function () {
      const g = BB.Game.state;
      const previous = {status:g.status, aimAngle:g.aimAngle, aimPhase:g.aimPhase, balls:g.balls, launchCooldown:g.launchCooldown, paddle:Object.assign({},g.paddle)};
      const mk = () => ({x:270,y:838.5,vx:0,vy:0,r:9,baseSpeed:500,latched:true,caughtByMagnet:false,latchOffset:0,latchTimer:0,trail:[],piercedIds:new Set()});
      try {
        g.status = "playing";
        g.balls = [mk()];
        BB.Game.resetAimSweeper();
        let prev = g.aimAngle, nearZero = false, left = false, right = false;
        for (let k=0;k<600;k++) {
          BB.Game.updateAimSweeper(1/120);
          assert(Math.abs(g.aimAngle-prev) < 0.02, "discontinuous sweep");
          nearZero = nearZero || Math.abs(g.aimAngle)<0.01;
          left = left || g.aimAngle < -0.9;
          right = right || g.aimAngle > 0.9;
          prev = g.aimAngle;
        }
        assert(nearZero && left && right, "missing centre or endpoints");
        for (const angle of [-0.5,0.5,-0.02,0,0.02]) {
          for (const magnet of [false,true]) {
            g.aimAngle=angle;
            g.paddle.x=350;
            const b=mk();b.caughtByMagnet=magnet;b.latchOffset=magnet?22:0;b.latchTimer=4;
            g.balls=[b];
            const preview=BB.Game.getCurrentLaunchVelocity(b);
            assert(BB.Game.launchLatchedBalls(true),"launch failed");
            assert(approxEqual(b.x,350+(magnet?22:0)) && approxEqual(b.y,838.5),"stale paddle origin");
            assert(approxEqual(b.vx,preview.vx)&&approxEqual(b.vy,preview.vy),"preview mismatch");
            const sx=b.x,sy=b.y;
            const sim={balls:[b],blocks:[],paddle:g.paddle,slowTimer:0,fireTimer:0,magnetTimer:0,shieldActive:false};
            BB.Physics.step(sim,0.05,{});
            assert(approxEqual(b.x-sx,preview.vx*.05)&&approxEqual(b.y-sy,preview.vy*.05),"launch changed in flight");
            assert(approxEqual(Math.atan2(b.vx,-b.vy),angle),"angle mismatch");
          }
        }
      } finally {
        Object.assign(g,previous);
      }
    });

    test("Magnet capture, offset and automatic release", function () {
      const b={x:292,y:830,vx:0,vy:500,r:9,baseSpeed:500,latched:false,latchOffset:0,latchTimer:0,trail:[],piercedIds:new Set()};
      const sim={balls:[b],blocks:[],paddle:{x:270,y:856,w:104,h:16},magnetTimer:18,slowTimer:0,fireTimer:0,shieldActive:false,aimAngle:0};
      BB.Physics.step(sim,.05,{});
      assert(b.latched && b.caughtByMagnet && b.vx===0 && b.vy===0,"catch failed");
      assert(approxEqual(b.x,292)&&approxEqual(b.y,838.5)&&approxEqual(b.latchTimer,4),"catch position/timer");
      sim.paddle.x=330;
      BB.Physics.step(sim,.05,{});
      assert(approxEqual(b.x,352),"caught ball failed to follow paddle");
      b.latchTimer=.01;
      BB.Physics.step(sim,.05,{});
      assert(!b.latched&&b.vx===0&&b.vy===-500,"timer release changed direction");
      b.latched=true;b.caughtByMagnet=true;b.latchTimer=3;sim.magnetTimer=0;sim.aimAngle=-.02;
      BB.Physics.step(sim,.05,{});
      assert(!b.latched&&approxEqual(Math.atan2(b.vx,-b.vy),-.02),"expiry release changed direction");
    });

    // 5. New block types: Moving, Splitting, Phasing, Linked
    test("New block mechanics (Moving, Splitting, Phasing, Linked)", function () {
      // Moving block movement & collision rect
      const mov = BB.Levels.createBlockFromChar("M", 3, 2, 10);
      mov.trackMinCol = 2;
      mov.trackMaxCol = 4;
      const r0 = BB.Physics.getBlockRect(mov);
      BB.Physics.step({ blocks: [mov], balls: [], paddle: { x: 270, y: 856, w: 104, h: 16 } }, 0.25, {});
      const r1 = BB.Physics.getBlockRect(mov);
      assert(r1.x !== r0.x, "Moving block did not translate horizontally");

      // Phasing block active vs inactive state
      const ph = BB.Levels.createBlockFromChar("P", 4, 2, 20);
      ph.phaseActive = false;
      ph.phaseTimer = 0;
      let phaseHits = 0;
      const rectP = BB.Physics.getBlockRect(ph);
      BB.Physics.step({
        blocks: [ph],
        paddle: { x: 270, y: 856, w: 104, h: 16 },
        balls: [{
          x: rectP.x + rectP.w * 0.5,
          y: rectP.y + rectP.h * 0.5,
          vx: 0,
          vy: -400,
          r: 9,
          baseSpeed: 400,
          latched: false,
          trail: [],
          piercedIds: new Set()
        }],
        slowTimer: 0,
        fireTimer: 0,
        magnetTimer: 0,
        shieldActive: false
      }, 0.01, {
        onBlockHit: function () { phaseHits++; }
      });
      assert(phaseHits === 0, "Inactive phasing block must not collide");

      // Linked blocks shared damage without infinite recursion
      const gState = BB.Game.state;
      const prevBlocks = gState.blocks.slice();
      const l1 = BB.Levels.createBlockFromChar("L", 1, 1, 301);
      const l2 = BB.Levels.createBlockFromChar("L", 7, 1, 302);
      BB.Levels.finalizeSpecialBlocks([l1, l2]);
      gState.blocks = [l1, l2];
      BB.Game.damageBlock(l1, BB.Physics.getBlockRect(l1), 1, false, false);
      assert(l1.hp === 1 && l2.hp === 1, "Linked pair did not share 1 HP damage cleanly");

      // Splitting block splits into 2 required fragments
      const sp = BB.Levels.createBlockFromChar("S", 4, 3, 401);
      gState.blocks = [sp];
      BB.Game.damageBlock(sp, BB.Physics.getBlockRect(sp), 1, false, false);
      const activeFrags = gState.blocks.filter(function (b) { return !b.destroyed && b.isSplitChild; });
      assert(activeFrags.length === 2, "Splitting block must spawn 2 active fragments");
      assert(!BB.Game.checkStageCleared(), "Stage must not clear while split fragments remain");

      gState.blocks = prevBlocks;
    });

    // 6. Generator diagnostics across 150+ levels + unlock boundaries + Endless progression
    test("Generator diagnostics (" + count + " levels) + unlock boundaries + Endless", function () {
      const report = BB.Generator.runDiagnostics(count);
      results.generatorReport = report;

      assert(report.checkedLevels === count, "Did not check " + count + " levels");
      assert(report.validLevels === count, "Invalid procedural levels: " + (count - report.validLevels));
      assert(report.illegalMechanicsDetected === 0, "Illegal mechanics detected");
      assert(report.geometricIssuesDetected === 0, "Geometric issues detected");
      assert(report.deterministic === true, "Generator failed determinism check");
      assert(report.familiesUsedCount >= 10, "Too few pattern families used");

      // Boundary checks right before and after unlock milestones
      const boundaries = [
        { before: 29, after: 31, type: "moving" },
        { before: 39, after: 41, type: "splitting" },
        { before: 54, after: 56, type: "phasing" },
        { before: 69, after: 71, type: "linked" }
      ];
      boundaries.forEach(function (bnd) {
        const beforeAvail = new Set(BB.Levels.getAvailableBlockTypes("campaign", bnd.before));
        const afterAvail = new Set(BB.Levels.getAvailableBlockTypes("campaign", bnd.after));
        assert(!beforeAvail.has(bnd.type), bnd.type + " unlocked too early at " + bnd.before);
        assert(afterAvail.has(bnd.type), bnd.type + " not unlocked at " + bnd.after);
      });

      // Endless independent progression check
      assert(!new Set(BB.Levels.getAvailableBlockTypes("endless", 1)).has("linked"), "Linked unlocked too early in Endless");
      assert(new Set(BB.Levels.getAvailableBlockTypes("endless", 20)).has("linked"), "Linked not unlocked at Endless wave 20");
    });

    test("Campaign layouts independent of restarts and Endless history", function () {
      const layout = n => JSON.stringify(BB.Generator.generateLevel(n,{mode:"campaign",seed:202612}).blocks);
      const levels=[7,11,21,35,75];
      const first=levels.map(layout);
      levels.slice().reverse().forEach(function(n) {
        assert(layout(n)===first[levels.indexOf(n)], "campaign replay differs at "+n);
      });
      // Exercise the stateful Endless path, then verify every campaign layout again.
      for(let n=1;n<=5;n++) BB.Generator.generateLevel(n,{mode:"endless",seed:202612,dryRun:true});
      levels.forEach(function(n,i){assert(layout(n)===first[i],"campaign changed after Endless generation: "+n);});
    });

    // 7. Translation completeness check (PL & EN)
    test("I18n PL & EN dictionary parity", function () {
      const plKeys = Object.keys(BB.I18n.DICT.pl);
      const enKeys = Object.keys(BB.I18n.DICT.en);
      assert(plKeys.length === enKeys.length, "PL/EN key count mismatch");
      plKeys.forEach(function (k) {
        assert(typeof BB.I18n.DICT.en[k] === "string", "Missing EN key: " + k);
      });
    });

    console.log("[PrismBreaker SelfTest]", results);
    return results;
  }

  BB.SelfTest = { run };
})(window);
