window.CoreBreaker = window.CoreBreaker || {};

(function (CB) {
  const TWO_PI = Math.PI * 2;

  function normalizeAngle(a) {
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  }

  function angleDiff(a, b) {
    let d = Math.abs(normalizeAngle(a) - normalizeAngle(b));
    if (d > Math.PI) d = TWO_PI - d;
    return d;
  }

  class GameEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks || {};

      this.width = 480;
      this.height = 800;
      this.dpr = 1;

      this.state = 'menu';
      this.mode = 'campaign';
      this.tier = 1;
      this.weapon = CB.weapons.getById('classic_knife');

      this.stage = 1;
      this.score = 0;
      this.runShards = 0;
      this.revivedThisRun = false;

      this.cfg = null;
      this.target = { angle: 0, angularVel: 0, recoilY: 0, hitFlash: 0, time: 0 };

      this.knivesLeft = 0;
      this.knivesTotal = 0;
      this.stuckKnives = [];
      this.shards = [];
      this.bonusSpots = [];
      this.flyingKnife = null;
      this.deflectedKnife = null;
      this.queuedThrow = false;

      this.particles = [];
      this.chunks = [];
      this.floatingTexts = [];
      this.stars = [];
      this.beamFlash = 0;

      this.shakeTime = 0;
      this.shakeMag = 0;
      this.stateTimer = 0;
      this.failReason = 'reasonKnife';

      this.lastTime = 0;
      this.rafId = null;

      this._initStars();
      this.resize();
    }

    _initStars() {
      this.stars = [];
      for (let i = 0; i < 55; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.8 + Math.random() * 1.8,
          a: 0.2 + Math.random() * 0.55,
          speed: 0.4 + Math.random() * 1.2
        });
      }
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(320, rect.width);
      this.height = Math.max(300, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.cx = this.width * 0.5;
      this.cy = this.height * 0.39;
      this.targetRadius = Math.min(this.width * 0.24, this.height * 0.142, 110);
      this.outerRingRadius = this.targetRadius + 34;
      this.knifeLen = this.targetRadius * 0.82;
      this.launchY = this.height * 0.86;
    }

    setWeapon(weapon) { this.weapon = weapon; }

    startLoop() {
      if (this.rafId) return;
      this.lastTime = performance.now();
      const tick = (now) => {
        // Clamp dt to max 25ms to eliminate high-speed tunneling on frame drops
        const dt = Math.min(0.025, (now - this.lastTime) / 1000);
        this.lastTime = now;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    setMenuBackground(previewTier) {
      this.state = 'menu';
      this.flyingKnife = null;
      this.deflectedKnife = null;
      this.chunks = [];
      this.bonusSpots = [];
      this.shards = [];
      this.stuckKnives = [];
      this.cfg = CB.levels.buildStageConfig(1, 'campaign', previewTier || 1);
    }

    startRun(options) {
      this.mode = (options && options.mode) || 'campaign';
      this.tier = (options && options.tier) || 1;
      const startStage = (options && options.startStage) || 1;
      this.stage = startStage;
      this.score = 0;
      this.runShards = 0;
      this.revivedThisRun = false;
      this.loadStage(startStage);
    }

    reviveCurrentStage() {
      this.revivedThisRun = true;
      this.deflectedKnife = null;
      this.flyingKnife = null;
      this.queuedThrow = false;
      this.state = 'playing';
      if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudState());
    }

    loadStage(stageNum) {
      this.stage = stageNum;
      this.cfg = CB.levels.buildStageConfig(stageNum, this.mode, this.tier);

      this.target.angle = Math.random() * TWO_PI;
      this.target.angularVel = this.cfg.baseSpeed * this.cfg.direction;
      this.target.recoilY = 0;
      this.target.hitFlash = 0;
      this.target.time = 0;

      this.knivesTotal = this.cfg.knivesRequired;
      this.knivesLeft = this.cfg.knivesRequired;
      this.stuckKnives = [];
      this.shards = [];
      this.bonusSpots = [];
      this.flyingKnife = null;
      this.deflectedKnife = null;
      this.queuedThrow = false;
      this.chunks = [];

      const defaultBlade = CB.weapons.getById('classic_knife');
      for (let i = 0; i < this.cfg.preStuckCount; i++) {
        const ang = this._findSafeAngle(0.45, 0.34, 0.35);
        if (ang !== null) this.stuckKnives.push({ angle: ang, weapon: defaultBlade, isPreStuck: true });
      }

      const totalSpots = this.cfg.bonusSpotCount || 0;
      const goldSpots = Math.min(totalSpots, this.cfg.goldSpotCount || 0);
      for (let i = 0; i < totalSpots; i++) {
        const isGold = i < goldSpots;
        const halfSpan = isGold ? 0.145 : 0.175;
        const ang = this._findSafeAngle(0.42, 0.28 + halfSpan, 0.52);
        if (ang !== null) {
          this.bonusSpots.push({ angle: ang, halfSpan, points: isGold ? 10 : 5, isGold, hit: false });
        }
      }

      for (let i = 0; i < this.cfg.shardCount; i++) {
        const ang = this._findSafeAngle(0.38, 0.25, 0.36);
        if (ang !== null) {
          this.shards.push({ angle: ang, collected: false, value: this.cfg.isBoss ? 2 : 1 });
        }
      }

      if (this.cfg.isBoss) {
        this.state = 'boss_intro';
        this.stateTimer = 1.65;
        CB.audio.bossWarning();
        if (this.cb.onBossIntro) this.cb.onBossIntro(this.cfg);
      } else {
        this.state = 'playing';
      }

      if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudState());
    }

    _findSafeAngle(minKnifeSpacing, hazardPadding, minFeatureSpacing) {
      for (let attempt = 0; attempt < 95; attempt++) {
        const cand = Math.random() * TWO_PI;
        let ok = true;

        for (const p of this.cfg.armorPlates) {
          const sweep = (p.moveAmp || 0) + p.halfSpan + hazardPadding;
          if (angleDiff(cand, p.baseCenter !== undefined ? p.baseCenter : p.center) < sweep) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;

        for (const b of (this.cfg.energyBarriers || [])) {
          if (angleDiff(cand, b.center) < b.halfSpan + hazardPadding) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;

        for (const k of this.stuckKnives) {
          if (angleDiff(cand, k.angle) < minKnifeSpacing) { ok = false; break; }
        }
        if (!ok) continue;

        for (const bs of this.bonusSpots) {
          if (angleDiff(cand, bs.angle) < (minFeatureSpacing || 0.45)) { ok = false; break; }
        }
        if (!ok) continue;

        for (const s of this.shards) {
          if (angleDiff(cand, s.angle) < (minFeatureSpacing || 0.42)) { ok = false; break; }
        }
        if (ok) return cand;
      }
      return null;
    }

    _isBarrierActive(barrier, timeSec) {
      const period = barrier.cyclePeriod || 3.4;
      const phase = ((timeSec + (barrier.phaseOffset || 0)) % period) / period;
      return {
        active: phase < 0.52,
        warning: phase >= 0.40 && phase < 0.52,
        comingOn: phase >= 0.86
      };
    }

    getHudState() {
      return {
        mode: this.mode,
        tier: this.tier,
        stage: this.stage,
        score: this.score,
        knivesLeft: this.knivesLeft,
        knivesTotal: this.knivesTotal,
        isBoss: this.cfg ? this.cfg.isBoss : false,
        isLaser: this.weapon.type === 'laser',
        runShards: this.runShards,
        revivedThisRun: this.revivedThisRun
      };
    }

    triggerThrow() {
      if (this.state !== 'playing' || this.knivesLeft <= 0) return;
      if (this.flyingKnife) {
        if (this.flyingKnife.y < this.cy + this.targetRadius + this.knifeLen * 2.2) this.queuedThrow = true;
        return;
      }
      this._launchKnife();
    }

    _launchKnife() {
      if (this.knivesLeft <= 0) return;
      this.queuedThrow = false;
      const isLaser = this.weapon.type === 'laser';
      this.flyingKnife = {
        y: this.launchY,
        speed: isLaser ? this.height * 4.4 : this.height * 3.5,
        weapon: this.weapon,
        passedOuterRing: false
      };
      if (isLaser) this.beamFlash = 1.0;
      CB.audio.throwWeapon(isLaser);
    }

    update(dt) {
      for (const st of this.stars) {
        st.a += Math.sin(performance.now() * 0.001 * st.speed) * 0.004;
      }
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.beamFlash > 0) this.beamFlash = Math.max(0, this.beamFlash - dt * 8);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.chunks.length - 1; i >= 0; i--) {
        const c = this.chunks[i];
        c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 980 * dt; c.rot += c.vrot * dt; c.life -= dt;
        if (c.life <= 0) this.chunks.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 52 * dt; ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      if (this.state === 'menu') {
        this.target.angle = normalizeAngle(this.target.angle + 0.7 * dt);
        return;
      }

      if (this.state === 'boss_intro') {
        this.target.time += dt;
        this.target.angle = normalizeAngle(this.target.angle + 1.2 * dt);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'playing';
          if (this.cb.onBossIntroDone) this.cb.onBossIntroDone();
        }
        return;
      }

      if (this.state === 'stage_clear') {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          const meta = CB.levels.getTierMeta(this.tier);
          if (this.mode === 'campaign' && this.stage === meta.maxStages) {
            this.state = 'campaign_win';
            const victoryReward = meta.victoryBonus;
            this.runShards += victoryReward;
            CB.audio.victoryFanfare();
            if (this.cb.onEarnShards) this.cb.onEarnShards(victoryReward);
            if (this.cb.onCampaignWin) {
              this.cb.onCampaignWin({
                tier: this.tier,
                score: this.score,
                stage: this.stage,
                runShards: this.runShards,
                victoryReward
              });
            }
          } else {
            this.loadStage(this.stage + 1);
          }
        }
        return;
      }

      if (this.state === 'fail_anim') {
        if (this.deflectedKnife) {
          const dk = this.deflectedKnife;
          dk.x += dk.vx * dt; dk.y += dk.vy * dt; dk.vy += 1250 * dt; dk.rot += dk.vrot * dt;
          dk.alpha = Math.max(0, dk.alpha - dt * 1.4);
        }
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'gameover';
          if (this.cb.onGameOver) {
            this.cb.onGameOver({
              mode: this.mode,
              tier: this.tier,
              score: this.score,
              stage: this.stage,
              runShards: this.runShards,
              reasonKey: this.failReason,
              canRevive: !this.revivedThisRun
            });
          }
        }
        return;
      }

      if (this.state !== 'playing') return;

      // Sub-step physics (2 micro-steps per frame) so fast lasers & outer ring never tunnel
      const subSteps = 2;
      const subDt = dt / subSteps;

      for (let step = 0; step < subSteps; step++) {
        if (this.state !== 'playing') break;

        this.target.time += subDt;
        this.target.angularVel = CB.levels.getAngularVelocity(this.cfg, this.target.time);
        this.target.angle = normalizeAngle(this.target.angle + this.target.angularVel * subDt);

        for (const p of this.cfg.armorPlates) {
          if (p.moveAmp > 0) {
            p.center = normalizeAngle(p.baseCenter + Math.sin(this.target.time * p.moveFreq) * p.moveAmp);
          }
        }

        if (this.cfg.outerRing) {
          this.cfg.outerRing.angle = normalizeAngle(this.cfg.outerRing.angle + this.cfg.outerRing.speed * subDt);
        }

        if (this.flyingKnife) {
          this.flyingKnife.y -= this.flyingKnife.speed * subDt;
          const tipY = this.flyingKnife.y - this.knifeLen * 0.45;

          if (this.cfg.outerRing && !this.flyingKnife.passedOuterRing) {
            const ringBottomY = this.cy + this.outerRingRadius;
            if (tipY <= ringBottomY) {
              this.flyingKnife.passedOuterRing = true;
              if (this._hitsOuterRing(this.cfg.outerRing)) {
                const fk = this.flyingKnife;
                this.flyingKnife = null;
                this._triggerFail(fk.weapon, this.cx, ringBottomY, 'reasonRing');
                break;
              }
            }
          }

          const impactY = this.cy + this.targetRadius + this.knifeLen * 0.34;
          if (this.flyingKnife.y <= impactY) {
            this._resolveImpact();
            break;
          }
        }
      }

      this.target.recoilY += (0 - this.target.recoilY) * Math.min(1, dt * 18);
      if (this.target.hitFlash > 0) this.target.hitFlash = Math.max(0, this.target.hitFlash - dt * 7);

      if (!this.flyingKnife && this.queuedThrow && this.knivesLeft > 0 && this.state === 'playing') {
        this._launchKnife();
      }
    }

    _hitsOuterRing(ring) {
      const worldImpact = Math.PI * 0.5;
      const segStep = TWO_PI / ring.segments;
      const halfArc = ring.arcSpan * 0.5;
      for (let i = 0; i < ring.segments; i++) {
        const segCenter = normalizeAngle(ring.angle + i * segStep);
        if (angleDiff(worldImpact, segCenter) < halfArc + 0.04) {
          return true;
        }
      }
      return false;
    }

    _resolveImpact() {
      const fk = this.flyingKnife;
      this.flyingKnife = null;

      const localAngle = normalizeAngle(Math.PI * 0.5 - this.target.angle);
      const impactX = this.cx;
      const impactY = this.cy + this.targetRadius;

      for (const plate of this.cfg.armorPlates) {
        if (angleDiff(localAngle, plate.center) < plate.halfSpan + 0.055) {
          this._triggerFail(fk.weapon, impactX, impactY, 'reasonArmor');
          return;
        }
      }

      for (const barrier of (this.cfg.energyBarriers || [])) {
        const st = this._isBarrierActive(barrier, this.target.time);
        if (st.active && angleDiff(localAngle, barrier.center) < barrier.halfSpan + 0.05) {
          this._triggerFail(fk.weapon, impactX, impactY, 'reasonBarrier');
          return;
        }
      }

      const minGap = 0.185;
      for (const sk of this.stuckKnives) {
        if (angleDiff(localAngle, sk.angle) < minGap) {
          this._triggerFail(fk.weapon, impactX, impactY + this.knifeLen * 0.25, 'reasonKnife');
          return;
        }
      }

      let hitAnyBonus = false;
      for (const b of this.bonusSpots) {
        if (!b.hit && angleDiff(localAngle, b.angle) <= b.halfSpan + 0.04) {
          b.hit = true;
          hitAnyBonus = true;
          this.score += b.points;
          CB.audio.hitBonusSpot(b.isGold);
          const col = b.isGold ? '#fde047' : '#34d399';
          this._spawnParticles(impactX, impactY, col, 18, 280);
          this._addFloatingText(impactX, impactY - 22, CB.i18n.t('bonusHitText', { pts: b.points }), col);

          if (this.bonusSpots.length > 1 && this.bonusSpots.every((s) => s.hit)) {
            const allClearPts = 10;
            this.score += allClearPts;
            this._addFloatingText(this.cx, this.cy - this.targetRadius - 14, CB.i18n.t('bonusAllClear', { pts: allClearPts }), '#38bdf8');
          }
          break;
        }
      }

      for (const s of this.shards) {
        if (!s.collected && angleDiff(localAngle, s.angle) < 0.25) {
          s.collected = true;
          this.runShards += s.value;
          CB.audio.collectShard();
          this._spawnParticles(impactX, impactY, '#fbbf24', 14, 240);
          this._addFloatingText(impactX + 24, impactY - 6, '+' + s.value + ' ◆', '#fbbf24');
          if (this.cb.onEarnShards) this.cb.onEarnShards(s.value);
        }
      }

      this.stuckKnives.push({ angle: localAngle, weapon: fk.weapon, isPreStuck: false });
      this.knivesLeft--;
      this.score += this.cfg.isBoss ? 2 : 1;

      this.target.recoilY = -10;
      this.target.hitFlash = 1;
      this._triggerShake(0.08, hitAnyBonus ? 5 : 3.5);

      const isLaser = fk.weapon.type === 'laser';
      CB.audio.hitCore(this.cfg.material.id, isLaser);
      this._spawnParticles(impactX, impactY, isLaser ? fk.weapon.particleColor : this.cfg.material.chunkColor, 10, 220);

      if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudState());
      if (this.knivesLeft <= 0) this._shatterCore();
    }

    _triggerFail(weapon, x, y, reasonKey) {
      this.failReason = reasonKey || 'reasonKnife';
      this.state = 'fail_anim';
      this.stateTimer = 0.65;
      this.queuedThrow = false;

      const isHazard = reasonKey !== 'reasonKnife';
      CB.audio.deflect(isHazard);
      this._triggerShake(0.22, isHazard ? 11 : 8);
      this._spawnParticles(x, y, isHazard ? '#f43f5e' : '#f8fafc', 18, 320);

      this.deflectedKnife = {
        x, y,
        vx: (Math.random() > 0.5 ? 1 : -1) * (160 + Math.random() * 140),
        vy: 140 + Math.random() * 120,
        rot: 0,
        vrot: (Math.random() > 0.5 ? 1 : -1) * 14,
        weapon,
        alpha: 1
      };
    }

    _shatterCore() {
      const isBoss = this.cfg.isBoss;
      this.state = 'stage_clear';
      this.stateTimer = isBoss ? 1.45 : 0.95;

      CB.audio.shatter(isBoss);
      this._triggerShake(isBoss ? 0.35 : 0.2, isBoss ? 13 : 7);

      const pieces = isBoss ? 12 : 8;
      for (let i = 0; i < pieces; i++) {
        const a = (i / pieces) * TWO_PI + this.target.angle;
        const spd = 160 + Math.random() * 240;
        this.chunks.push({
          x: this.cx + Math.cos(a) * this.targetRadius * 0.4,
          y: this.cy + Math.sin(a) * this.targetRadius * 0.4,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 160,
          rot: a,
          vrot: (Math.random() - 0.5) * 12,
          size: this.targetRadius * (0.35 + Math.random() * 0.25),
          color: i % 2 === 0 ? this.cfg.material.mid : this.cfg.material.outer,
          life: 1.1
        });
      }

      for (const sk of this.stuckKnives) {
        const worldAng = sk.angle + this.target.angle;
        const spd = 220 + Math.random() * 200;
        this.chunks.push({
          x: this.cx + Math.cos(worldAng) * this.targetRadius,
          y: this.cy + Math.sin(worldAng) * this.targetRadius,
          vx: Math.cos(worldAng) * spd,
          vy: Math.sin(worldAng) * spd - 120,
          rot: worldAng - Math.PI * 0.5,
          vrot: (Math.random() - 0.5) * 14,
          weapon: sk.weapon,
          life: 1.0
        });
      }
      this.stuckKnives = [];
      this.shards = [];
      this.bonusSpots = [];

      this._spawnParticles(this.cx, this.cy, this.cfg.material.coreGlow, isBoss ? 44 : 24, 380);

      if (isBoss) {
        const reward = this.cfg.bossReward;
        this.runShards += reward;
        this.score += 10;
        this._spawnParticles(this.cx, this.cy, '#fbbf24', 32, 340);
        this._addFloatingText(this.cx, this.cy - 20, '+' + reward + ' ◆', '#fbbf24');
        if (this.cb.onEarnShards) this.cb.onEarnShards(reward);
        if (this.cb.onBossDefeated) this.cb.onBossDefeated(reward, this.stage, this.mode, this.tier);
      } else {
        if (this.cb.onStageClear) this.cb.onStageClear(this.stage);
      }

      if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudState());
    }

    _triggerShake(dur, mag) { this.shakeTime = dur; this.shakeMag = mag; }

    _spawnParticles(x, y, color, count, maxSpeed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TWO_PI;
        const spd = 50 + Math.random() * maxSpeed;
        this.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 40, gravity: 480, size: 2.2 + Math.random() * 3.8, color, life: 0.35 + Math.random() * 0.35, maxLife: 0.7 });
      }
    }

    _addFloatingText(x, y, text, color) {
      this.floatingTexts.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.targetRadius * 1.55, 0, TWO_PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.targetRadius * 2.15, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();

      for (const st of this.stars) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0.08, Math.min(0.6, st.a))})`;
        ctx.beginPath();
        ctx.arc(st.x * this.width, st.y * this.height, st.r, 0, TWO_PI);
        ctx.fill();
      }

      ctx.save();
      if (this.shakeTime > 0) {
        ctx.translate((Math.random() - 0.5) * this.shakeMag * 2, (Math.random() - 0.5) * this.shakeMag * 2);
      }

      const drawCore = this.state !== 'stage_clear' && this.state !== 'campaign_win';
      const coreY = this.cy + this.target.recoilY;

      if (this.beamFlash > 0 && this.weapon.type === 'laser') {
        ctx.save();
        ctx.globalAlpha = this.beamFlash * 0.45;
        const grad = ctx.createLinearGradient(this.cx, this.launchY, this.cx, coreY + this.targetRadius);
        grad.addColorStop(0, this.weapon.bladeColor);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(this.cx - 7, coreY + this.targetRadius, 14, this.launchY - (coreY + this.targetRadius));
        ctx.restore();
      }

      if (drawCore) {
        for (const sk of this.stuckKnives) {
          const worldAng = sk.angle + this.target.angle;
          ctx.save();
          ctx.translate(this.cx, coreY);
          ctx.rotate(worldAng);
          ctx.translate(this.targetRadius + this.knifeLen * 0.34, 0);
          ctx.rotate(-Math.PI * 0.5);
          CB.weapons.drawWeapon(ctx, sk.weapon, this.knifeLen, false);
          ctx.restore();
        }

        for (const s of this.shards) {
          if (s.collected) continue;
          const worldAng = s.angle + this.target.angle;
          const dist = this.targetRadius + 15;
          this._drawShardGem(ctx, this.cx + Math.cos(worldAng) * dist, coreY + Math.sin(worldAng) * dist, worldAng + Math.PI * 0.5, s.value > 1);
        }

        this._drawTargetCore(ctx, this.cx, coreY);
        if (this.bonusSpots.length > 0) this._drawBonusSpots(ctx, this.cx, coreY);
        if (this.cfg && this.cfg.energyBarriers && this.cfg.energyBarriers.length > 0) this._drawEnergyBarriers(ctx, this.cx, coreY);
        if (this.cfg && this.cfg.armorPlates.length > 0) this._drawArmorPlates(ctx, this.cx, coreY);
        if (this.cfg && this.cfg.outerRing) this._drawOuterRing(ctx, this.cx, coreY, this.cfg.outerRing);
      }

      if (this.flyingKnife) {
        ctx.save();
        const trailLen = this.flyingKnife.weapon.type === 'laser' ? this.knifeLen * 1.5 : this.knifeLen * 0.7;
        const grad = ctx.createLinearGradient(this.cx, this.flyingKnife.y, this.cx, this.flyingKnife.y + trailLen);
        grad.addColorStop(0, this.flyingKnife.weapon.trailColor);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(this.cx - 4, this.flyingKnife.y, 8, trailLen);
        ctx.translate(this.cx, this.flyingKnife.y);
        CB.weapons.drawWeapon(ctx, this.flyingKnife.weapon, this.knifeLen, true);
        ctx.restore();
      }

      if ((this.state === 'playing' || this.state === 'boss_intro') && !this.flyingKnife && this.knivesLeft > 0) {
        ctx.save();
        ctx.strokeStyle = this.weapon.type === 'laser' ? 'rgba(192,132,252,0.38)' : 'rgba(255,255,255,0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.cx, this.launchY, this.knifeLen * 0.44, 0, TWO_PI);
        ctx.stroke();
        ctx.translate(this.cx, this.launchY);
        CB.weapons.drawWeapon(ctx, this.weapon, this.knifeLen, false);
        ctx.restore();
      }

      if (this.deflectedKnife) {
        const dk = this.deflectedKnife;
        ctx.save();
        ctx.globalAlpha = dk.alpha;
        ctx.translate(dk.x, dk.y);
        ctx.rotate(dk.rot);
        CB.weapons.drawWeapon(ctx, dk.weapon, this.knifeLen, false);
        ctx.restore();
      }

      for (const c of this.chunks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        if (c.weapon) CB.weapons.drawWeapon(ctx, c.weapon, this.knifeLen, false);
        else {
          ctx.fillStyle = c.color;
          ctx.beginPath();
          ctx.moveTo(0, -c.size * 0.6); ctx.lineTo(c.size * 0.55, c.size * 0.45); ctx.lineTo(-c.size * 0.55, c.size * 0.35);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = ft.color;
        ctx.shadowColor = 'rgba(0,0,0,0.75)';
        ctx.shadowBlur = 8;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawTargetCore(ctx, cx, cy) {
      const r = this.targetRadius;
      const mat = this.cfg ? this.cfg.material : { id: 'wood', outer: '#78350f', mid: '#b45309', inner: '#d97706', ring: '#fbbf24', coreGlow: '#fde68a' };

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.target.angle);

      ctx.shadowColor = this.cfg && this.cfg.isBoss ? 'rgba(244, 63, 94, 0.5)' : 'rgba(255, 255, 255, 0.18)';
      ctx.shadowBlur = this.cfg && this.cfg.isBoss ? 30 : 18;

      const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      grad.addColorStop(0, mat.inner);
      grad.addColorStop(0.74, mat.mid);
      grad.addColorStop(1, mat.outer);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (mat.id === 'wood') {
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.35)';
        ctx.lineWidth = 2;
        for (let k = 0.25; k <= 0.85; k += 0.2) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TWO_PI); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.2)';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); ctx.stroke();
        }
      } else if (mat.id === 'ice') {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.48)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI;
          const x = Math.cos(a) * r * 0.72, y = Math.sin(a) * r * 0.72;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); ctx.stroke();
        }
      } else if (mat.id === 'steel') {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, TWO_PI); ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TWO_PI;
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 3.2, 0, TWO_PI); ctx.fill();
        }
      } else {
        ctx.strokeStyle = mat.ring;
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TWO_PI;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); ctx.stroke();
        }
      }

      ctx.strokeStyle = mat.ring; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, TWO_PI); ctx.stroke();
      ctx.fillStyle = mat.outer; ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = mat.coreGlow; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, TWO_PI); ctx.stroke();

      if (this.target.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${this.target.hitFlash * 0.35})`;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.fill();
      }
      ctx.restore();

      if (this.state === 'playing' || this.state === 'boss_intro') {
        ctx.save();
        const vel = this.target.angularVel;
        if (Math.abs(vel) > 0.12) {
          const dirSign = vel > 0 ? 1 : -1;
          const arcR = r * 0.38;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, arcR, -Math.PI * 0.72, -Math.PI * 0.28);
          ctx.stroke();

          const tipAngle = dirSign > 0 ? -Math.PI * 0.28 : -Math.PI * 0.72;
          const tx = cx + Math.cos(tipAngle) * arcR;
          const ty = cy + Math.sin(tipAngle) * arcR;
          const tangent = tipAngle + dirSign * Math.PI * 0.5;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.beginPath();
          ctx.moveTo(tx + Math.cos(tangent) * 5, ty + Math.sin(tangent) * 5);
          ctx.lineTo(tx + Math.cos(tangent + 2.3) * 4.5, ty + Math.sin(tangent + 2.3) * 4.5);
          ctx.lineTo(tx + Math.cos(tangent - 2.3) * 4.5, ty + Math.sin(tangent - 2.3) * 4.5);
          ctx.closePath(); ctx.fill();
        }

        ctx.font = `900 ${Math.round(r * 0.28)}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 6;
        ctx.fillText(String(this.knivesLeft), cx, cy + 1);
        ctx.restore();
      }
    }

    _drawBonusSpots(ctx, cx, cy) {
      const r = this.targetRadius - 3;
      const pulse = 0.78 + 0.22 * Math.sin(performance.now() * 0.008);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.target.angle);

      for (const b of this.bonusSpots) {
        if (b.hit) continue;
        const start = b.angle - b.halfSpan;
        const end = b.angle + b.halfSpan;
        const mainColor = b.isGold ? '#fde047' : '#34d399';
        const innerColor = b.isGold ? '#ffffff' : '#ecfdf5';

        ctx.save();
        ctx.shadowColor = mainColor;
        ctx.shadowBlur = 14 * pulse;
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r, start, end); ctx.stroke();

        const bx = Math.cos(b.angle) * (r - 2);
        const by = Math.sin(b.angle) * (r - 2);
        ctx.fillStyle = innerColor;
        ctx.beginPath(); ctx.arc(bx, by, b.isGold ? 4.4 : 3.8, 0, TWO_PI); ctx.fill();

        const lx = Math.cos(b.angle) * (r - 17);
        const ly = Math.sin(b.angle) * (r - 17);
        ctx.translate(lx, ly);
        ctx.rotate(b.angle + Math.PI * 0.5);
        ctx.shadowBlur = 4;
        ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = mainColor;
        ctx.fillText('+' + b.points, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawEnergyBarriers(ctx, cx, cy) {
      const r = this.targetRadius + 6;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.target.angle);

      for (const b of this.cfg.energyBarriers) {
        const st = this._isBarrierActive(b, this.target.time);
        const start = b.center - b.halfSpan;
        const end = b.center + b.halfSpan;

        if (st.active) {
          const blink = st.warning ? (0.45 + 0.55 * Math.abs(Math.sin(performance.now() * 0.025))) : 1;
          ctx.save();
          ctx.globalAlpha = blink;
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, r, start, end); ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, r, start + 0.03, end - 0.03); ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.strokeStyle = st.comingOn ? 'rgba(251, 113, 133, 0.55)' : 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.arc(0, 0, r, start, end); ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    _drawArmorPlates(ctx, cx, cy) {
      const r = this.targetRadius + 5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.target.angle);

      for (const plate of this.cfg.armorPlates) {
        const start = plate.center - plate.halfSpan;
        const end = plate.center + plate.halfSpan;
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 11; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.arc(0, 0, r, start, end); ctx.stroke();
        ctx.strokeStyle = plate.moveAmp > 0 ? '#f59e0b' : '#f43f5e';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, r + 4.5, start, end); ctx.stroke();

        [start + 0.04, end - 0.04].forEach((a) => {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.5, 0, TWO_PI); ctx.fill();
        });
      }
      ctx.restore();
    }

    _drawOuterRing(ctx, cx, cy, ring) {
      const r = this.outerRingRadius;
      const segStep = TWO_PI / ring.segments;
      const halfArc = ring.arcSpan * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.stroke();

      for (let i = 0; i < ring.segments; i++) {
        const c = ring.angle + i * segStep;
        const start = c - halfArc;
        const end = c + halfArc;

        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r, start, end); ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r, start + 0.05, end - 0.05); ctx.stroke();
      }
      ctx.restore();
    }

    _drawShardGem(ctx, x, y, rot, isLarge) {
      const sz = isLarge ? 10 : 8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.72, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.72, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.moveTo(0, -sz * 0.55); ctx.lineTo(sz * 0.32, 0); ctx.lineTo(0, sz * 0.55); ctx.lineTo(-sz * 0.32, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  CB.GameEngine = GameEngine;
})(window.CoreBreaker);
