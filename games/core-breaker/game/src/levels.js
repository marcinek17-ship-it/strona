window.CoreBreaker = window.CoreBreaker || {};

(function (CB) {
  const TWO_PI = Math.PI * 2;
  const KNIFE_SPACING_RAD = 0.215; // Safe angular footprint per embedded weapon (~12.3 deg)

  const BASE_TIERS = [
    { tier: 1, theme: 'theme-bronze', maxStages: 25, bossEvery: 5, speedMult: 1.0, rewardMult: 1.0, victoryBonus: 100 },
    { tier: 2, theme: 'theme-silver', maxStages: 40, bossEvery: 8, speedMult: 1.22, rewardMult: 1.5, victoryBonus: 160 },
    { tier: 3, theme: 'theme-gold', maxStages: 60, bossEvery: 10, speedMult: 1.4, rewardMult: 2.2, victoryBonus: 240 },
    { tier: 4, theme: 'theme-diamond', maxStages: 80, bossEvery: 10, speedMult: 1.58, rewardMult: 3.0, victoryBonus: 340 },
    { tier: 5, theme: 'theme-master', maxStages: 100, bossEvery: 10, speedMult: 1.75, rewardMult: 4.5, victoryBonus: 500 }
  ];

  function getTierMeta(tierNum) {
    const t = Math.max(1, tierNum || 1);
    if (t <= 5) {
      return Object.assign({}, BASE_TIERS[t - 1], { ngLevel: 0 });
    }
    const ngLevel = t - 5;
    return {
      tier: t,
      ngLevel,
      theme: 'theme-ngplus',
      maxStages: 100 + ngLevel * 20,
      bossEvery: 10,
      speedMult: Math.min(2.35, 1.75 + ngLevel * 0.12),
      rewardMult: 4.5 + ngLevel * 1.5,
      victoryBonus: 500 + ngLevel * 150
    };
  }

  const MATERIALS = [
    { id: 'wood', labelKey: 'coreWood', outer: '#78350f', mid: '#b45309', inner: '#d97706', ring: '#fbbf24', coreGlow: '#fde68a', chunkColor: '#b45309' },
    { id: 'ice', labelKey: 'coreIce', outer: '#0369a1', mid: '#0ea5e9', inner: '#7dd3fc', ring: '#bae6fd', coreGlow: '#e0f2fe', chunkColor: '#38bdf8' },
    { id: 'steel', labelKey: 'coreSteel', outer: '#334155', mid: '#64748b', inner: '#94a3b8', ring: '#38bdf8', coreGlow: '#e0f2fe', chunkColor: '#94a3b8' },
    { id: 'obsidian', labelKey: 'coreObsidian', outer: '#311042', mid: '#6b21a8', inner: '#9333ea', ring: '#fb923c', coreGlow: '#fde047', chunkColor: '#9333ea' },
    { id: 'cyber', labelKey: 'coreCyber', outer: '#064e3b', mid: '#059669', inner: '#10b981', ring: '#6ee7b7', coreGlow: '#ffffff', chunkColor: '#10b981' }
  ];

  function getMaterialForStage(stage, bossEvery) {
    const step = Math.max(5, bossEvery || 5);
    const idx = Math.floor((stage - 1) / step) % MATERIALS.length;
    return MATERIALS[idx];
  }

  // Enforces a Circumference Occupancy Budget so every stage is 100% mathematically clearable
  function applyCircumferenceBudget(cfg) {
    let blockedArc = 0;

    for (const p of cfg.armorPlates) {
      blockedArc += (p.halfSpan * 2) + (p.moveAmp || 0) * 1.4 + 0.14;
    }
    for (const b of (cfg.energyBarriers || [])) {
      // Energy barriers turn off periodically, so they count at 50% arc pressure
      blockedArc += (b.halfSpan * 2) * 0.5 + 0.08;
    }

    // Reserve at least 1.55 rad (~89 deg) of breathing room on the circle
    const usableArc = Math.max(1.4, TWO_PI - blockedArc - 1.55);
    const maxTotalWeapons = Math.max(5, Math.floor(usableArc / KNIFE_SPACING_RAD));

    if (blockedArc > 0.3) {
      cfg.preStuckCount = Math.min(cfg.preStuckCount, 2);
    }
    if (cfg.preStuckCount + cfg.knivesRequired > maxTotalWeapons) {
      cfg.preStuckCount = Math.min(cfg.preStuckCount, Math.max(0, Math.floor(maxTotalWeapons * 0.2)));
      cfg.knivesRequired = Math.max(4, maxTotalWeapons - cfg.preStuckCount);
    }

    cfg.freeArcRatio = Number((usableArc / TWO_PI).toFixed(2));
    return cfg;
  }

  function buildStageConfig(stage, mode, tierNum) {
    const isRecords = mode === 'records';
    const meta = isRecords
      ? {
          tier: 1 + Math.floor((stage - 1) / 10),
          theme: 'theme-records',
          maxStages: Infinity,
          bossEvery: 5,
          speedMult: Math.min(2.25, 1 + Math.floor((stage - 1) / 10) * 0.13),
          rewardMult: 1.0
        }
      : getTierMeta(tierNum || 1);

    const effTier = meta.tier;
    const isBoss = stage % meta.bossEvery === 0;
    const bossIndex = Math.floor(stage / meta.bossEvery);
    const mat = getMaterialForStage(stage, meta.bossEvery);

    if (isBoss) {
      return applyCircumferenceBudget(buildBossConfig(stage, bossIndex, meta));
    }

    const tierExtraKnives = Math.min(4, effTier - 1);
    const knivesRequired = Math.min(15, 7 + Math.floor((stage - 1) * 0.26) + tierExtraKnives);
    const preStuckCount = (stage === 1 && effTier === 1)
      ? 0
      : Math.min(4, Math.floor((stage + effTier * 2) / 4));

    const shardCount = stage === 1 ? 1 : (stage % 2 === 0 ? 2 : 1);
    const baseSpeed = Math.min(3.45, (1.22 + (stage % 25) * 0.045) * meta.speedMult);

    let bonusSpotCount = 0;
    let goldSpotCount = 0;
    if (stage >= 2 && (stage % 2 === 0 || stage % 3 === 0)) {
      bonusSpotCount = stage >= 8 ? 2 : 1;
      if (stage >= 6 && stage % 3 === 0) goldSpotCount = 1;
    }

    const armorPlates = [];
    if (effTier >= 2 && stage % 3 === 0) {
      const moving = effTier >= 4;
      armorPlates.push({
        baseCenter: 0,
        center: 0,
        halfSpan: effTier >= 4 ? 0.28 : 0.25,
        moveAmp: moving ? 0.48 : 0,
        moveFreq: moving ? 1.45 : 0
      });
      if (effTier >= 4 && stage % 6 === 0) {
        armorPlates.push({
          baseCenter: Math.PI,
          center: Math.PI,
          halfSpan: 0.26,
          moveAmp: 0.48,
          moveFreq: 1.45
        });
      }
    }

    const energyBarriers = [];
    if (effTier >= 3 && stage % 3 === 1 && stage > 1) {
      energyBarriers.push({
        center: Math.PI * 0.5,
        halfSpan: 0.34,
        cyclePeriod: 3.4,
        phaseOffset: 0
      });
      if (effTier >= 5 && stage % 6 === 1) {
        energyBarriers.push({
          center: Math.PI * 1.5,
          halfSpan: 0.32,
          cyclePeriod: 3.4,
          phaseOffset: 1.7
        });
      }
    }

    let outerRing = null;
    if (effTier >= 5 && stage % 4 === 2) {
      outerRing = {
        angle: 0,
        speed: -baseSpeed * 0.65,
        segments: effTier >= 6 ? 3 : 2,
        arcSpan: effTier >= 6 ? 1.0 : 1.3
      };
    }

    let pattern = 'steady';
    if (effTier >= 4 && stage % 4 === 2) pattern = 'feint_surge';
    else if (stage >= 3 && stage % 4 === 3) pattern = 'pulse';
    else if (stage >= 6 && stage % 4 === 0) pattern = 'stop_go';
    else if (stage >= 9 && stage % 5 === 4) pattern = 'reverse_gentle';

    return applyCircumferenceBudget({
      stage,
      isBoss: false,
      material: mat,
      knivesRequired,
      preStuckCount,
      shardCount,
      bonusSpotCount,
      goldSpotCount,
      baseSpeed,
      direction: stage % 2 === 0 ? -1 : 1,
      pattern,
      armorPlates,
      energyBarriers,
      outerRing,
      bossReward: 0,
      bossNameKey: null,
      bossHintKey: null
    });
  }

  function buildBossConfig(stage, bossIndex, meta) {
    const effTier = meta.tier;
    const variant = ((bossIndex - 1) % 5) + 1;
    const rawReward = Math.min(75, 18 + bossIndex * 5);
    const bossReward = Math.round(rawReward * meta.rewardMult);
    const extraKnives = Math.min(4, effTier - 1);

    if (variant === 1) {
      return {
        stage, isBoss: true,
        material: { id: 'steel', labelKey: 'bossIronName', outer: '#1e293b', mid: '#475569', inner: '#64748b', ring: '#f43f5e', coreGlow: '#fb7185', chunkColor: '#64748b' },
        knivesRequired: 9 + extraKnives,
        preStuckCount: 1,
        shardCount: 2,
        bonusSpotCount: 2,
        goldSpotCount: 1,
        baseSpeed: 1.55 * meta.speedMult,
        direction: 1,
        pattern: 'pulse',
        armorPlates: [
          { baseCenter: 0, center: 0, halfSpan: 0.34, moveAmp: 0, moveFreq: 0 },
          { baseCenter: Math.PI, center: Math.PI, halfSpan: 0.34, moveAmp: 0, moveFreq: 0 }
        ],
        energyBarriers: [],
        outerRing: null,
        bossReward,
        bossNameKey: 'bossIronName',
        bossHintKey: 'bossIronHint'
      };
    }

    if (variant === 2) {
      return {
        stage, isBoss: true,
        material: { id: 'cyber', labelKey: 'bossVortexName', outer: '#312e81', mid: '#4f46e5', inner: '#818cf8', ring: '#38bdf8', coreGlow: '#e0f2fe', chunkColor: '#6366f1' },
        knivesRequired: 10 + extraKnives,
        preStuckCount: 2,
        shardCount: 3,
        bonusSpotCount: 2,
        goldSpotCount: 1,
        baseSpeed: 1.95 * meta.speedMult,
        direction: 1,
        pattern: effTier >= 4 ? 'feint_surge' : 'boss_vortex',
        armorPlates: [],
        energyBarriers: [],
        outerRing: null,
        bossReward,
        bossNameKey: 'bossVortexName',
        bossHintKey: 'bossVortexHint'
      };
    }

    if (variant === 3) {
      return {
        stage, isBoss: true,
        material: { id: 'ice', labelKey: 'bossFrostName', outer: '#0c4a6e', mid: '#0284c7', inner: '#38bdf8', ring: '#e0f2fe', coreGlow: '#ffffff', chunkColor: '#38bdf8' },
        knivesRequired: 11 + extraKnives,
        preStuckCount: 1,
        shardCount: 3,
        bonusSpotCount: 2,
        goldSpotCount: 1,
        baseSpeed: 1.8 * meta.speedMult,
        direction: -1,
        pattern: 'stop_go',
        armorPlates: [
          { baseCenter: 0, center: 0, halfSpan: 0.25, moveAmp: 0, moveFreq: 0 },
          { baseCenter: (Math.PI * 2) / 3, center: (Math.PI * 2) / 3, halfSpan: 0.25, moveAmp: 0, moveFreq: 0 },
          { baseCenter: (Math.PI * 4) / 3, center: (Math.PI * 4) / 3, halfSpan: 0.25, moveAmp: 0, moveFreq: 0 }
        ],
        energyBarriers: [
          { center: Math.PI / 3, halfSpan: 0.24, cyclePeriod: 3.2, phaseOffset: 0 }
        ],
        outerRing: null,
        bossReward,
        bossNameKey: 'bossFrostName',
        bossHintKey: 'bossFrostHint'
      };
    }

    if (variant === 4) {
      return {
        stage, isBoss: true,
        material: { id: 'obsidian', labelKey: 'bossPlasmaName', outer: '#4c0519', mid: '#9f1239', inner: '#e11d48', ring: '#fbbf24', coreGlow: '#fef08a', chunkColor: '#e11d48' },
        knivesRequired: 11 + extraKnives,
        preStuckCount: 1,
        shardCount: 3,
        bonusSpotCount: 3,
        goldSpotCount: 1,
        baseSpeed: 1.95 * meta.speedMult,
        direction: 1,
        pattern: 'boss_vortex',
        armorPlates: [
          { baseCenter: 0.4, center: 0.4, halfSpan: 0.32, moveAmp: 0.4, moveFreq: 1.4 },
          { baseCenter: 0.4 + Math.PI, center: 0.4 + Math.PI, halfSpan: 0.32, moveAmp: 0.4, moveFreq: 1.4 }
        ],
        energyBarriers: [],
        outerRing: null,
        bossReward,
        bossNameKey: 'bossPlasmaName',
        bossHintKey: 'bossPlasmaHint'
      };
    }

    return {
      stage, isBoss: true,
      material: { id: 'cyber', labelKey: 'bossOmegaName', outer: '#1e1b4b', mid: '#7e22ce', inner: '#c084fc', ring: '#f43f5e', coreGlow: '#fde047', chunkColor: '#a855f7' },
      knivesRequired: Math.min(14, 11 + extraKnives),
      preStuckCount: 1,
      shardCount: 4,
      bonusSpotCount: 3,
      goldSpotCount: 2,
      baseSpeed: Math.min(3.35, 2.05 * meta.speedMult),
      direction: 1,
      pattern: 'boss_vortex',
      armorPlates: [
        { baseCenter: 0, center: 0, halfSpan: 0.32, moveAmp: effTier >= 4 ? 0.32 : 0, moveFreq: 1.3 },
        { baseCenter: Math.PI, center: Math.PI, halfSpan: 0.32, moveAmp: effTier >= 4 ? 0.32 : 0, moveFreq: 1.3 }
      ],
      energyBarriers: effTier >= 3 ? [{ center: Math.PI * 0.5, halfSpan: 0.25, cyclePeriod: 3.0, phaseOffset: 0 }] : [],
      outerRing: effTier >= 3 ? { angle: 0, speed: -1.3 * meta.speedMult, segments: 2, arcSpan: 1.2 } : null,
      bossReward,
      bossNameKey: 'bossOmegaName',
      bossHintKey: 'bossOmegaHint'
    };
  }

  function getAngularVelocity(cfg, timeSec) {
    const dir = cfg.direction;
    const base = cfg.baseSpeed;
    switch (cfg.pattern) {
      case 'pulse':
        return dir * base * (0.72 + 0.58 * Math.sin(timeSec * 2.1));
      case 'stop_go': {
        const wave = Math.sin(timeSec * 1.55);
        if (wave < -0.55) return dir * base * 0.12;
        return dir * base * (0.65 + Math.max(0, wave) * 0.95);
      }
      case 'reverse_gentle':
        return dir * base * Math.sin(timeSec * 0.9) * 1.25;
      case 'feint_surge': {
        const phase = (timeSec * 0.65) % 1;
        if (phase < 0.14) return -dir * base * 0.45;
        if (phase < 0.24) return dir * base * 0.08;
        return dir * base * 1.32;
      }
      case 'boss_vortex': {
        const cycle = Math.sin(timeSec * 1.1) + 0.42 * Math.sin(timeSec * 2.5);
        return dir * base * Math.max(-1.4, Math.min(1.4, cycle * 1.08));
      }
      case 'steady':
      default:
        return dir * base;
    }
  }

  CB.levels = {
    getTierMeta,
    buildStageConfig,
    getAngularVelocity
  };
})(window.CoreBreaker);
