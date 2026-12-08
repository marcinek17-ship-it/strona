/**
 * SILNIK RENDEROWANIA FLAT-VECTOR (HTML5 CANVAS 2D)
 */
const RENDERER = (() => {
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function lerpColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  function getActivePalette(score) {
    const stage = Math.floor(score / 10);
    const progress = (score % 10) / 10;
    const smoothT = progress * progress * (3 - 2 * progress);

    const current = PALETTES[stage % PALETTES.length];
    const next = PALETTES[(stage + 1) % PALETTES.length];

    return {
      bg: lerpColor(current.bg, next.bg, smoothT),
      planet: lerpColor(current.planet, next.planet, smoothT),
      planetShadow: lerpColor(current.planetShadow, next.planetShadow, smoothT),
      accent: lerpColor(current.accent, next.accent, smoothT),
      danger: current.danger
    };
  }

  function drawBackground(ctx, width, height, camX, camY, palette) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    // Subtelne, ostre punkty odniesienia w tle (paralaksa)
    const grid = 140;
    const startCol = Math.floor((camX * 0.25 - width * 0.6) / grid);
    const endCol = Math.ceil((camX * 0.25 + width * 0.6) / grid);
    const startRow = Math.floor((camY * 0.25 - height * 0.6) / grid);
    const endRow = Math.ceil((camY * 0.25 + height * 0.6) / grid);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const hash = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.45) {
          const sx = c * grid + frac * 60 - camX * 0.25 + width * 0.5;
          const sy = r * grid + ((frac * 97) % 60) - camY * 0.25 + height * 0.5;
          const size = frac > 0.85 ? 2.5 : 1.5;
          ctx.fillRect(sx, sy, size, size);
        }
      }
    }
  }

  function drawPlanet(ctx, planet, palette, isCurrent) {
    if (planet.collapsed) return;

    // Tor ruchu dla planet ruchomych
    if (planet.type === 'moving') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(planet.baseX - planet.moveAmp, planet.y);
      ctx.lineTo(planet.baseX + planet.moveAmp, planet.y);
      ctx.stroke();
      ctx.restore();
    }

    // Linia orbity
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.orbitRadius, 0, Math.PI * 2);
    ctx.strokeStyle = isCurrent
      ? 'rgba(255, 255, 255, 0.34)'
      : 'rgba(255, 255, 255, 0.13)';
    ctx.lineWidth = isCurrent ? 2 : 1.5;
    if (!isCurrent) ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.restore();

    // Korpus planety (flat cel-shading)
    const bodyColor = planet.type === 'magma' ? palette.accent : palette.planet;
    const shadowColor = planet.type === 'magma' ? '#b33939' : palette.planetShadow;

    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.fillStyle = bodyColor;
    ctx.fill();

    // Ostry cień sierpowy
    ctx.clip();
    ctx.beginPath();
    ctx.arc(
      planet.x + planet.radius * 0.32,
      planet.y + planet.radius * 0.28,
      planet.radius,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = shadowColor;
    ctx.fill();
    ctx.restore();

    // Odliczanie na planecie magmowej
    if (planet.type === 'magma') {
      const ratio = Math.max(0, 1 - planet.magmaTimer / CONFIG.magmaDuration);
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        planet.x,
        planet.y,
        planet.radius + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * ratio
      );
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Strażnik (asteroida na orbicie)
    if (planet.hasGuard) {
      const gx = planet.x + Math.cos(planet.guardAngle) * planet.orbitRadius;
      const gy = planet.y + Math.sin(planet.guardAngle) * planet.orbitRadius;

      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy, planet.guardRadius, 0, Math.PI * 2);
      ctx.fillStyle = palette.danger;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBlackHole(ctx, bh, palette) {
    // Czysty, statyczny punkt zagrożenia bez obracających się łuków dookoła
    ctx.save();
    ctx.beginPath();
    ctx.arc(bh.x, bh.y, bh.coreRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#090b10';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = palette.danger;
    ctx.stroke();
    ctx.restore();
  }

  function drawCrystal(ctx, crystal, time) {
    if (crystal.collected) return;
    const bobY = crystal.y + Math.sin(time * 4 + crystal.bobPhase) * 3;
    const r = crystal.radius;

    ctx.save();
    ctx.translate(crystal.x, bobY);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();

    // Jasna lewa połówka kryształu
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffe699';
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ctx, ship, shipSkin, trail, invulnerableTimer, time) {
    // Wstęga śladu za statkiem
    if (trail.length > 1) {
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const ratio = (i + 1) / trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, CONFIG.shipRadius * 0.55 * ratio, 0, Math.PI * 2);
        ctx.fillStyle = shipSkin.trailColor;
        ctx.fill();
      }
    }

    // Migotanie tuż po wskrzeszeniu "Graj dalej"
    if (invulnerableTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      return;
    }

    // Linia kierunkowa wystrzału podczas krążenia na orbicie
    if (ship.state === 'ORBIT') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(
        ship.x + Math.cos(ship.heading) * 44,
        ship.y + Math.sin(ship.heading) * 44
      );
      ctx.stroke();
      ctx.restore();
    }

    // Kadłub statku
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.heading);

    ctx.fillStyle = shipSkin.color;
    ctx.beginPath();

    if (shipSkin.id === 'swift') {
      // Smukła strzała
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, 8);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, -8);
    } else if (shipSkin.id === 'titan') {
      // Masywny myśliwiec ze skrzydłami
      ctx.moveTo(13, 0);
      ctx.lineTo(2, 9);
      ctx.lineTo(-9, 9);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-9, -9);
      ctx.lineTo(2, -9);
    } else if (shipSkin.id === 'apex') {
      // Delta
      ctx.moveTo(15, 0);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-7, 3);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-7, -3);
      ctx.lineTo(-10, -10);
    } else {
      // Klasyczny VIPER
      ctx.moveTo(13, 0);
      ctx.lineTo(-9, 7.5);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-9, -7.5);
    }

    ctx.closePath();
    ctx.fill();

    // Kokpit
    ctx.beginPath();
    ctx.arc(2, 0, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#161b26';
    ctx.fill();

    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return {
    render(ctx, width, height, camera, worldData, ship, shipSkin, trail, particles, score, invulnerableTimer, time) {
      const palette = getActivePalette(score);

      drawBackground(ctx, width, height, camera.x, camera.y, palette);

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      for (const p of worldData.planets) {
        drawPlanet(ctx, p, palette, ship.planet && ship.planet.id === p.id);
      }

      for (const bh of worldData.blackHoles) {
        drawBlackHole(ctx, bh, palette);
      }

      for (const c of worldData.crystals) {
        drawCrystal(ctx, c, time);
      }

      if (ship.alive) {
        drawShip(ctx, ship, shipSkin, trail, invulnerableTimer, time);
      }

      drawParticles(ctx, particles);

      ctx.restore();
    }
  };
})();
