/**
 * GENERATOR ŚWIATA, PLANET, KRYSZTAŁÓW I PRZESZKÓD
 */
const WORLD = (() => {
  let planets = [];
  let crystals = [];
  let blackHoles = [];
  let nextPlanetId = 1;

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function createPlanet(index, prevPlanet) {
    if (index === 0) {
      return {
        id: nextPlanetId++,
        index: 0,
        x: 0,
        y: 0,
        baseX: 0,
        radius: 38,
        orbitRadius: 38 + CONFIG.orbitPadding,
        type: 'normal',       // 'normal' | 'magma' | 'moving' | 'guarded'
        orbitDir: 1,
        orbitSpeed: CONFIG.baseOrbitSpeed,
        visited: true,
        magmaTimer: 0,
        magmaGrace: 0,
        collapsed: false,
        moveAmp: 0,
        moveFreq: 0,
        movePhase: 0,
        hasGuard: false,
        guardAngle: 0,
        guardSpeed: 0,
        guardRadius: 7
      };
    }

    const difficulty = Math.min(1, index / 35);
    const stepY = randomRange(CONFIG.minStepY, CONFIG.maxStepY);
    const y = prevPlanet.y - stepY;

    // Wybór pozycji X w bezpiecznym korytarzu, unikając pionowej linii nad poprzednią planetą
    let x = randomRange(-CONFIG.corridorHalfWidth, CONFIG.corridorHalfWidth);
    if (Math.abs(x - prevPlanet.baseX) < 55) {
      x += x >= prevPlanet.baseX ? 65 : -65;
      x = Math.max(-CONFIG.corridorHalfWidth, Math.min(CONFIG.corridorHalfWidth, x));
    }

    const radius = randomRange(
      CONFIG.maxPlanetRadius - difficulty * 10,
      CONFIG.maxPlanetRadius - difficulty * 4
    );

    // Dobór typu planety zależnie od wysokości
    let type = 'normal';
    const roll = Math.random();
    if (index >= 3 && roll < 0.22 + difficulty * 0.12) {
      type = 'magma';
    } else if (index >= 5 && roll < 0.44 + difficulty * 0.14) {
      type = 'moving';
    } else if (index >= 9 && roll < 0.60 + difficulty * 0.15) {
      type = 'guarded';
    }

    const orbitSpeed = Math.min(
      CONFIG.maxOrbitSpeed,
      CONFIG.baseOrbitSpeed + difficulty * 0.85 + randomRange(-0.15, 0.2)
    );

    const planet = {
      id: nextPlanetId++,
      index,
      x,
      y,
      baseX: x,
      radius,
      orbitRadius: radius + CONFIG.orbitPadding,
      type,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      orbitSpeed,
      visited: false,
      magmaTimer: 0,
      magmaGrace: 0,
      collapsed: false,
      moveAmp: type === 'moving' ? randomRange(42, 78) : 0,
      moveFreq: type === 'moving' ? randomRange(1.2, 1.9) : 0,
      movePhase: randomRange(0, Math.PI * 2),
      hasGuard: type === 'guarded',
      guardAngle: randomRange(0, Math.PI * 2),
      guardSpeed: (Math.random() < 0.5 ? 1 : -1) * randomRange(1.5, 2.2),
      guardRadius: 7.5
    };

    // Kryształ na trasie między planetami (ok. 55% szans)
    if (Math.random() < 0.55) {
      const t = randomRange(0.38, 0.62);
      const cx = prevPlanet.baseX + (planet.baseX - prevPlanet.baseX) * t + randomRange(-24, 24);
      const cy = prevPlanet.y + (planet.y - prevPlanet.y) * t;
      crystals.push({
        x: cx,
        y: cy,
        radius: 9,
        collected: false,
        bobPhase: randomRange(0, Math.PI * 2)
      });
    }

    // Czarna dziura z boku trasy (od 4. planety, ok. 32% szans)
    if (index >= 4 && Math.random() < 0.32 + difficulty * 0.12) {
      const midX = (prevPlanet.baseX + planet.baseX) * 0.5;
      const midY = (prevPlanet.y + planet.y) * 0.5;
      const side = midX > 0 ? -1 : 1;
      const bhX = midX + side * randomRange(85, 130);
      const bhY = midY + randomRange(-22, 22);

      blackHoles.push({
        x: bhX,
        y: bhY,
        coreRadius: CONFIG.blackHoleCoreRadius,
        pullRadius: CONFIG.blackHolePullRadius
      });
    }

    return planet;
  }

  return {
    reset() {
      planets = [];
      crystals = [];
      blackHoles = [];
      nextPlanetId = 1;

      let prev = null;
      for (let i = 0; i < 14; i++) {
        const p = createPlanet(i, prev);
        planets.push(p);
        prev = p;
      }
    },

    ensureAhead(targetY) {
      let topPlanet = planets[planets.length - 1];
      while (topPlanet && topPlanet.y > targetY) {
        const next = createPlanet(topPlanet.index + 1, topPlanet);
        planets.push(next);
        topPlanet = next;
      }
    },

    cleanupBelow(minY) {
      if (planets.length > 18) {
        planets = planets.filter((p) => p.y < minY || p.visited);
        if (planets.length > 22) {
          planets.splice(0, planets.length - 22);
        }
      }
      crystals = crystals.filter((c) => !c.collected && c.y < minY);
      blackHoles = blackHoles.filter((bh) => bh.y < minY);
    },

    update(dt, time, activePlanetId) {
      for (const p of planets) {
        if (p.collapsed) continue;

        if (p.type === 'moving') {
          p.x = p.baseX + Math.sin(time * p.moveFreq + p.movePhase) * p.moveAmp;
        }

        if (p.hasGuard) {
          p.guardAngle += p.guardSpeed * dt;
        }

        if (p.type === 'magma' && p.id === activePlanetId) {
          if (p.magmaGrace > 0) {
            p.magmaGrace = Math.max(0, p.magmaGrace - dt);
          } else {
            p.magmaTimer += dt;
            if (p.magmaTimer >= CONFIG.magmaDuration) {
              p.collapsed = true;
            }
          }
        }
      }
    },

    /**
     * Przygotowuje planetę do bezpiecznego wskrzeszenia po reklamie "Graj dalej"
     */
    preparePlanetForRevive(planet, safeShipAngle) {
      if (!planet) return;
      planet.collapsed = false;
      planet.magmaTimer = 0;
      planet.magmaGrace = 0.7; // 0.7s bezpiecznej pauzy przed odliczaniem magmy

      // Odsuń strażnika po przeciwnej stronie orbity niż statek
      if (planet.hasGuard) {
        planet.guardAngle = safeShipAngle + Math.PI;
      }
    },

    getPlanets() {
      return planets;
    },

    getCrystals() {
      return crystals;
    },

    getBlackHoles() {
      return blackHoles;
    },

    getLowestPlanetY() {
      let lowest = -Infinity;
      for (const p of planets) {
        if (!p.collapsed && p.y > lowest) {
          lowest = p.y;
        }
      }
      return lowest === -Infinity ? 0 : lowest;
    }
  };
})();
