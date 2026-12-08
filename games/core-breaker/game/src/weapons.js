window.CoreBreaker = window.CoreBreaker || {};

(function (CB) {
  const WEAPONS = [
    { id: 'classic_knife', type: 'blade', price: 0, name: { pl: 'Klasyczny Nóż', en: 'Classic Knife' }, bladeColor: '#e2e8f0', edgeColor: '#ffffff', handleColor: '#475569', accentColor: '#38bdf8', trailColor: 'rgba(226,232,240,0.5)', particleColor: '#e2e8f0', shape: 'classic' },
    { id: 'pulse_laser', type: 'laser', price: 20, name: { pl: 'Laser Impulsowy', en: 'Pulse Laser' }, bladeColor: '#38bdf8', edgeColor: '#e0f2fe', handleColor: '#0f172a', accentColor: '#0ea5e9', trailColor: 'rgba(56,189,248,0.85)', particleColor: '#38bdf8', shape: 'laser_bolt' },
    { id: 'frost_dagger', type: 'blade', price: 40, name: { pl: 'Lodowy Sztylet', en: 'Frost Dagger' }, bladeColor: '#7dd3fc', edgeColor: '#f0f9ff', handleColor: '#1e3a8a', accentColor: '#38bdf8', trailColor: 'rgba(125,211,252,0.7)', particleColor: '#bae6fd', shape: 'crystal' },
    { id: 'shadow_kunai', type: 'blade', price: 65, name: { pl: 'Kunai Cienia', en: 'Shadow Kunai' }, bladeColor: '#334155', edgeColor: '#f43f5e', handleColor: '#0f172a', accentColor: '#fb7185', trailColor: 'rgba(244,63,94,0.65)', particleColor: '#fb7185', shape: 'kunai' },
    { id: 'plasma_lance', type: 'laser', price: 95, name: { pl: 'Lanca Plazmowa', en: 'Plasma Lance' }, bladeColor: '#c084fc', edgeColor: '#faf5ff', handleColor: '#2e1065', accentColor: '#a855f7', trailColor: 'rgba(192,132,252,0.9)', particleColor: '#d8b4fe', shape: 'plasma_lance' },
    { id: 'golden_edge', type: 'blade', price: 130, name: { pl: 'Złote Ostrze', en: 'Golden Edge' }, bladeColor: '#fbbf24', edgeColor: '#fef9c3', handleColor: '#78350f', accentColor: '#f59e0b', trailColor: 'rgba(251,191,36,0.75)', particleColor: '#fde047', shape: 'royal' },
    { id: 'ruby_beam', type: 'laser', price: 175, name: { pl: 'Laser Rubinowy', en: 'Ruby Beam' }, bladeColor: '#fb7185', edgeColor: '#fff1f2', handleColor: '#4c0519', accentColor: '#e11d48', trailColor: 'rgba(244,63,94,0.92)', particleColor: '#fda4af', shape: 'laser_bolt' },
    { id: 'cyber_katana', type: 'blade', price: 230, name: { pl: 'Cyber Katana', en: 'Cyber Katana' }, bladeColor: '#10b981', edgeColor: '#d1fae5', handleColor: '#064e3b', accentColor: '#34d399', trailColor: 'rgba(52,211,153,0.8)', particleColor: '#6ee7b7', shape: 'katana' },
    { id: 'volt_spear', type: 'laser', price: 300, name: { pl: 'Dzida Błyskawic', en: 'Volt Spear' }, bladeColor: '#facc15', edgeColor: '#fefce8', handleColor: '#422006', accentColor: '#eab308', trailColor: 'rgba(250,204,21,0.9)', particleColor: '#fef08a', shape: 'plasma_lance' },
    { id: 'void_ray', type: 'laser', price: 400, name: { pl: 'Promień Pustki', en: 'Void Ray' }, bladeColor: '#e879f9', edgeColor: '#ffffff', handleColor: '#1e1b4b', accentColor: '#818cf8', trailColor: 'rgba(232,121,249,0.95)', particleColor: '#f0abfc', shape: 'void_ray' }
  ];

  function drawWeapon(ctx, weapon, len, isFlying) {
    ctx.save();
    const w = len * 0.22;
    const half = len * 0.5;
    if (weapon.type === 'laser') {
      ctx.shadowColor = weapon.bladeColor;
      ctx.shadowBlur = isFlying ? 20 : 12;
      ctx.fillStyle = weapon.handleColor;
      ctx.beginPath();
      ctx.roundRect(-w * 0.52, half * 0.16, w * 1.04, half * 0.82, 4);
      ctx.fill();
      ctx.fillStyle = weapon.accentColor;
      ctx.fillRect(-w * 0.62, half * 0.18, w * 1.24, len * 0.055);
      ctx.fillRect(-w * 0.56, half * 0.44, w * 1.12, len * 0.04);
      if (weapon.shape === 'void_ray') {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.moveTo(0, -half * 1.08); ctx.lineTo(w * 0.55, half * 0.18); ctx.lineTo(0, half * 0.02); ctx.lineTo(-w * 0.55, half * 0.18);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.edgeColor;
        ctx.beginPath();
        ctx.moveTo(0, -half * 0.95); ctx.lineTo(w * 0.18, half * 0.16); ctx.lineTo(-w * 0.18, half * 0.16);
        ctx.closePath(); ctx.fill();
      } else if (weapon.shape === 'plasma_lance') {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.moveTo(0, -half * 1.06); ctx.lineTo(w * 0.48, -half * 0.15); ctx.lineTo(w * 0.26, half * 0.18); ctx.lineTo(-w * 0.26, half * 0.18); ctx.lineTo(-w * 0.48, -half * 0.15);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.edgeColor;
        ctx.fillRect(-w * 0.13, -half * 0.82, w * 0.26, half * 0.96);
      } else {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.roundRect(-w * 0.34, -half, w * 0.68, half * 1.2, w * 0.34);
        ctx.fill();
        ctx.fillStyle = weapon.edgeColor;
        ctx.beginPath();
        ctx.roundRect(-w * 0.14, -half * 0.92, w * 0.28, half * 1.06, w * 0.14);
        ctx.fill();
      }
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 6;
      if (weapon.shape === 'kunai') {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.moveTo(0, -half); ctx.lineTo(w * 0.65, -half * 0.08); ctx.lineTo(0, half * 0.26); ctx.lineTo(-w * 0.65, -half * 0.08);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = weapon.edgeColor; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = weapon.handleColor; ctx.fillRect(-w * 0.18, half * 0.22, w * 0.36, half * 0.5);
        ctx.strokeStyle = weapon.accentColor; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, half * 0.84, w * 0.42, 0, Math.PI * 2); ctx.stroke();
      } else if (weapon.shape === 'crystal') {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.moveTo(0, -half); ctx.lineTo(w * 0.56, -half * 0.25); ctx.lineTo(w * 0.36, half * 0.22); ctx.lineTo(-w * 0.36, half * 0.22); ctx.lineTo(-w * 0.56, -half * 0.25);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.edgeColor;
        ctx.beginPath(); ctx.moveTo(0, -half); ctx.lineTo(w * 0.2, half * 0.18); ctx.lineTo(0, half * 0.1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.accentColor; ctx.fillRect(-w * 0.72, half * 0.2, w * 1.44, len * 0.07);
        ctx.fillStyle = weapon.handleColor; ctx.fillRect(-w * 0.26, half * 0.28, w * 0.52, half * 0.68);
      } else if (weapon.shape === 'katana') {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, -half * 1.04); ctx.lineTo(w * 0.32, -half * 0.72); ctx.lineTo(w * 0.26, half * 0.22); ctx.lineTo(-w * 0.26, half * 0.22);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.edgeColor; ctx.fillRect(w * 0.08, -half * 0.78, w * 0.16, half * 0.96);
        ctx.fillStyle = weapon.accentColor; ctx.fillRect(-w * 0.65, half * 0.2, w * 1.3, len * 0.06);
        ctx.fillStyle = weapon.handleColor; ctx.fillRect(-w * 0.25, half * 0.28, w * 0.5, half * 0.7);
      } else {
        ctx.fillStyle = weapon.bladeColor;
        ctx.beginPath();
        ctx.moveTo(0, -half);
        ctx.quadraticCurveTo(w * 0.62, -half * 0.35, w * 0.42, half * 0.24);
        ctx.lineTo(-w * 0.42, half * 0.24);
        ctx.quadraticCurveTo(-w * 0.62, -half * 0.35, 0, -half);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.edgeColor;
        ctx.beginPath(); ctx.moveTo(0, -half); ctx.lineTo(w * 0.14, half * 0.22); ctx.lineTo(-w * 0.06, half * 0.22); ctx.closePath(); ctx.fill();
        ctx.fillStyle = weapon.accentColor;
        ctx.beginPath(); ctx.roundRect(-w * 0.78, half * 0.2, w * 1.56, len * 0.08, 3); ctx.fill();
        ctx.fillStyle = weapon.handleColor;
        ctx.beginPath(); ctx.roundRect(-w * 0.3, half * 0.3, w * 0.6, half * 0.68, 4); ctx.fill();
      }
    }
    ctx.restore();
  }

  CB.weapons = {
    list: WEAPONS,
    getById(id) { return WEAPONS.find((w) => w.id === id) || WEAPONS[0]; },
    getName(weapon, lang) { return (weapon.name && weapon.name[lang]) || weapon.name.en; },
    drawWeapon
  };
})(window.CoreBreaker);
