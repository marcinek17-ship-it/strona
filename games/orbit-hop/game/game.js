/**
 * GŁÓWNA PĘTLA GRY, FIZYKA LOTU, KAMERA I INTERFEJS
 */
const GAME = (() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Elementy UI
  const scoreDisplay = document.getElementById('scoreDisplay');
  const bestScoreDisplay = document.getElementById('bestScoreDisplay');
  const crystalsDisplay = document.getElementById('crystalsDisplay');
  const startOverlay = document.getElementById('startOverlay');
  const shipBar = document.getElementById('shipBar');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const finalScoreDisplay = document.getElementById('finalScoreDisplay');
  const finalBestDisplay = document.getElementById('finalBestDisplay');
  const runCrystalsBadge = document.getElementById('runCrystalsBadge');
  const reviveBtn = document.getElementById('reviveBtn');
  const restartBtn = document.getElementById('restartBtn');
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');

  // Zapisany postęp gracza
  let saveData = {
    bestScore: 0,
    crystals: 0,
    selectedShip: 'viper',
    unlockedShips: ['viper'],
    muted: false
  };

  // Stan rozgrywki
  let state = 'START'; // 'START' | 'PLAYING' | 'GAMEOVER'
  let score = 0;
  let runCrystals = 0;
  let revivesUsedThisRun = 0;
  let lastSafePlanet = null;
  let invulnerableTimer = 0;
  let launchCooldown = 0;
  let elapsedTime = 0;
  let lastFrameTime = performance.now();

  // Wymiary ekranu
  let viewWidth = window.innerWidth;
  let viewHeight = window.innerHeight;
  let dpr = 1;

  // Kamera
  const camera = {
    x: 0,
    y: -110,
    zoom: 1
  };

  // Statek gracza
  const ship = {
    state: 'ORBIT', // 'ORBIT' | 'FLYING'
    planet: null,
    angle: -Math.PI / 2,
    heading: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    alive: true
  };

  let trail = [];
  let particles = [];

  function loadSave() {
    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        saveData = { ...saveData, ...parsed };
      }
    } catch (e) {
      // Brak dostępu do localStorage
    }
    AUDIO.setMuted(saveData.muted);
    updateSoundIcons();
  }

  function writeSave() {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(saveData));
    } catch (e) {
      // Ignoruj
    }
  }

  function updateSoundIcons() {
    if (AUDIO.isMuted()) {
      soundOnIcon.classList.add('hidden');
      soundOffIcon.classList.remove('hidden');
    } else {
      soundOnIcon.classList.remove('hidden');
      soundOffIcon.classList.add('hidden');
    }
  }

  function getSelectedShipConfig() {
    return SHIPS.find((s) => s.id === saveData.selectedShip) || SHIPS[0];
  }

  function spawnParticles(x, y, color, count = 14, speed = 180) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 2.5 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  function resizeCanvas() {
    viewWidth = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    viewHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
  }

  function renderShipBar() {
    shipBar.innerHTML = '';
    for (const item of SHIPS) {
      const unlocked = saveData.unlockedShips.includes(item.id);
      const selected = saveData.selectedShip === item.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ship-chip ${unlocked ? 'unlocked' : 'locked'} ${selected ? 'selected' : ''}`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'ship-chip-name';
      nameSpan.style.color = item.color;
      nameSpan.textContent = item.name;

      const subSpan = document.createElement('span');
      subSpan.className = 'ship-chip-sub';
      subSpan.textContent = unlocked
        ? selected
          ? 'WYBRANY'
          : 'GOTOWY'
        : `◆ ${item.cost}`;

      btn.appendChild(nameSpan);
      btn.appendChild(subSpan);

      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        AUDIO.unlock();

        if (unlocked) {
          saveData.selectedShip = item.id;
          writeSave();
          AUDIO.playClick();
          renderShipBar();
        } else if (saveData.crystals >= item.cost) {
          saveData.crystals -= item.cost;
          saveData.unlockedShips.push(item.id);
          saveData.selectedShip = item.id;
          writeSave();
          updateHud();
          AUDIO.playCrystal();
          renderShipBar();
        } else {
          AUDIO.playClick();
        }
      });

      shipBar.appendChild(btn);
    }
  }

  function updateHud() {
    scoreDisplay.textContent = score;
    bestScoreDisplay.textContent = saveData.bestScore;
    crystalsDisplay.textContent = saveData.crystals;
  }

  function placeShipOnPlanet(planet, angle = -Math.PI / 2) {
    ship.state = 'ORBIT';
    ship.planet = planet;
    ship.angle = angle;
    ship.x = planet.x + Math.cos(angle) * planet.orbitRadius;
    ship.y = planet.y + Math.sin(angle) * planet.orbitRadius;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = angle + (Math.PI / 2) * planet.orbitDir;
    ship.alive = true;
    trail = [];
  }

  function startNewRun(immediateLaunch = false) {
    WORLD.reset();
    score = 0;
    runCrystals = 0;
    revivesUsedThisRun = 0;
    invulnerableTimer = 0;
    particles = [];
    trail = [];

    const startPlanet = WORLD.getPlanets()[0];
    lastSafePlanet = startPlanet;
    placeShipOnPlanet(startPlanet, -Math.PI / 2);

    camera.x = startPlanet.x;
    camera.y = startPlanet.y - viewHeight * 0.16;
    camera.zoom = 1;

    gameOverOverlay.classList.add('hidden');
    updateHud();

    if (immediateLaunch) {
      state = 'PLAYING';
      startOverlay.classList.add('hidden');
      scoreDisplay.classList.remove('hidden');
      launchCooldown = 0.12;
    } else {
      state = 'START';
      startOverlay.classList.remove('hidden');
      scoreDisplay.classList.add('hidden');
      renderShipBar();
    }
  }

  function launchShip() {
    if (ship.state !== 'ORBIT' || !ship.planet) return;

    const tangentAngle = ship.angle + (Math.PI / 2) * ship.planet.orbitDir;
    ship.state = 'FLYING';
    ship.vx = Math.cos(tangentAngle) * CONFIG.launchSpeed;
    ship.vy = Math.sin(tangentAngle) * CONFIG.launchSpeed;
    ship.heading = tangentAngle;
    ship.planet = null;

    spawnParticles(ship.x, ship.y, getSelectedShipConfig().color, 10, 140);
    AUDIO.playLaunch();
  }

  function triggerGameOver() {
    if (state === 'GAMEOVER') return;
    state = 'GAMEOVER';
    ship.alive = false;

    spawnParticles(ship.x, ship.y, '#ff4757', 22, 230);
    AUDIO.playCrash();
    ADS.recordRoundEnd();

    if (score > saveData.bestScore) {
      saveData.bestScore = score;
    }
    writeSave();
    updateHud();

    finalScoreDisplay.textContent = score;
    finalBestDisplay.textContent = saveData.bestScore;
    runCrystalsBadge.textContent = `+${runCrystals} kryształów`;

    // Pokaż przycisk 1x "Graj dalej", jeśli jeszcze nie użyto w tej rundzie
    if (revivesUsedThisRun < AD_CONFIG.maxRevivesPerRun && lastSafePlanet) {
      reviveBtn.classList.remove('hidden');
    } else {
      reviveBtn.classList.add('hidden');
    }

    scoreDisplay.classList.add('hidden');
    gameOverOverlay.classList.remove('hidden');
  }

  function revivePlayer() {
    if (!lastSafePlanet || revivesUsedThisRun >= AD_CONFIG.maxRevivesPerRun) return;

    revivesUsedThisRun++;
    const safeAngle = -Math.PI / 2;
    WORLD.preparePlanetForRevive(lastSafePlanet, safeAngle);
    placeShipOnPlanet(lastSafePlanet, safeAngle);

    invulnerableTimer = 1.1;
    launchCooldown = 0.15;
    particles = [];
    state = 'PLAYING';

    gameOverOverlay.classList.add('hidden');
    scoreDisplay.classList.remove('hidden');
    AUDIO.playRevive();
    spawnParticles(ship.x, ship.y, '#ffd166', 18, 190);
  }

  function handlePrimaryAction() {
    if (ADS.isAdActive()) return;
    AUDIO.unlock();

    if (state === 'START') {
      state = 'PLAYING';
      startOverlay.classList.add('hidden');
      scoreDisplay.classList.remove('hidden');
      launchShip();
      return;
    }

    if (state === 'PLAYING' && launchCooldown <= 0) {
      launchShip();
    }
  }

  function update(dt) {
    elapsedTime += dt;
    if (launchCooldown > 0) launchCooldown = Math.max(0, launchCooldown - dt);
    if (invulnerableTimer > 0) invulnerableTimer = Math.max(0, invulnerableTimer - dt);

    // Aktualizacja cząsteczek
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state === 'GAMEOVER') return;

    const activePlanetId = ship.state === 'ORBIT' && ship.planet ? ship.planet.id : null;
    WORLD.update(dt, elapsedTime, activePlanetId);

    const planets = WORLD.getPlanets();
    const crystals = WORLD.getCrystals();
    const blackHoles = WORLD.getBlackHoles();

    if (ship.state === 'ORBIT' && ship.planet) {
      // Sprawdź czy planeta magmowa się nie zapadła
      if (ship.planet.collapsed) {
        triggerGameOver();
        return;
      }

      ship.angle += ship.planet.orbitSpeed * ship.planet.orbitDir * dt;
      ship.x = ship.planet.x + Math.cos(ship.angle) * ship.planet.orbitRadius;
      ship.y = ship.planet.y + Math.sin(ship.angle) * ship.planet.orbitRadius;
      ship.heading = ship.angle + (Math.PI / 2) * ship.planet.orbitDir;

      // Kolizja ze strażnikiem na orbicie
      if (ship.planet.hasGuard && invulnerableTimer <= 0) {
        const gx = ship.planet.x + Math.cos(ship.planet.guardAngle) * ship.planet.orbitRadius;
        const gy = ship.planet.y + Math.sin(ship.planet.guardAngle) * ship.planet.orbitRadius;
        const distGuard = Math.hypot(ship.x - gx, ship.y - gy);
        if (distGuard < CONFIG.shipRadius + ship.planet.guardRadius - 2) {
          triggerGameOver();
          return;
        }
      }

      // Płynne podążanie kamery za aktywną planetą
      const targetCamX = ship.planet.x * 0.7;
      const targetCamY = ship.planet.y - viewHeight * 0.16;
      camera.x += (targetCamX - camera.x) * Math.min(1, dt * 6);
      camera.y += (targetCamY - camera.y) * Math.min(1, dt * 6);
      camera.zoom += (1.0 - camera.zoom) * Math.min(1, dt * 5);
    } else if (ship.state === 'FLYING') {
      // Grawitacja czarnych dziur
      for (const bh of blackHoles) {
        const dx = bh.x - ship.x;
        const dy = bh.y - ship.y;
        const dist = Math.hypot(dx, dy);

        if (dist < bh.coreRadius + CONFIG.shipRadius * 0.65 && invulnerableTimer <= 0) {
          triggerGameOver();
          return;
        }

        if (dist < bh.pullRadius && dist > 1) {
          const pull = (1 - dist / bh.pullRadius) * CONFIG.blackHolePullForce;
          ship.vx += (dx / dist) * pull * dt;
          ship.vy += (dy / dist) * pull * dt;
        }
      }

      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      ship.heading = Math.atan2(ship.vy, ship.vx);

      // Ślad za statkiem
      trail.push({ x: ship.x, y: ship.y });
      if (trail.length > 14) trail.shift();

      // Generuj planety z wyprzedzeniem podczas lotu
      WORLD.ensureAhead(ship.y - viewHeight * 1.4);

      // Kamera podąża za statkiem w locie z lekkim wyprzedzeniem i oddaleniem
      const targetCamX = ship.x * 0.75 + ship.vx * 0.16;
      const targetCamY = ship.y + ship.vy * 0.18 - viewHeight * 0.1;
      camera.x += (targetCamX - camera.x) * Math.min(1, dt * 7);
      camera.y += (targetCamY - camera.y) * Math.min(1, dt * 7);
      camera.zoom += (0.9 - camera.zoom) * Math.min(1, dt * 4);

      // Zbieranie kryształów
      for (const c of crystals) {
        if (!c.collected && Math.hypot(ship.x - c.x, ship.y - c.y) < c.radius + CONFIG.shipRadius + 6) {
          c.collected = true;
          runCrystals++;
          saveData.crystals++;
          writeSave();
          updateHud();
          AUDIO.playCrystal();
          spawnParticles(c.x, c.y, '#ffd166', 10, 130);
        }
      }

      // Przechwycenie przez kolejną planetę
      for (const p of planets) {
        if (p.collapsed) continue;
        if (lastSafePlanet && p.id === lastSafePlanet.id) continue;

        const dx = ship.x - p.x;
        const dy = ship.y - p.y;
        const dist = Math.hypot(dx, dy);

        // Kolizja ze strażnikiem w locie
        if (p.hasGuard && invulnerableTimer <= 0) {
          const gx = p.x + Math.cos(p.guardAngle) * p.orbitRadius;
          const gy = p.y + Math.sin(p.guardAngle) * p.orbitRadius;
          if (Math.hypot(ship.x - gx, ship.y - gy) < CONFIG.shipRadius + p.guardRadius - 2) {
            triggerGameOver();
            return;
          }
        }

        // Wejście w zasięg orbity planety
        if (dist <= p.orbitRadius + 14) {
          const entryAngle = Math.atan2(dy, dx);
          // Ustal kierunek orbity zgodny z wektorem prędkości statku
          const cross = dx * ship.vy - dy * ship.vx;
          p.orbitDir = cross >= 0 ? 1 : -1;

          placeShipOnPlanet(p, entryAngle);
          lastSafePlanet = p;

          if (!p.visited) {
            p.visited = true;
            score += Math.max(1, p.index - score);
            if (score > saveData.bestScore) {
              saveData.bestScore = score;
            }
            writeSave();
            updateHud();
          }

          AUDIO.playLand(score);
          spawnParticles(ship.x, ship.y, '#ffffff', 12, 130);
          WORLD.ensureAhead(p.y - viewHeight * 1.4);
          WORLD.cleanupBelow(p.y + viewHeight * 1.2);
          break;
        }
      }

      // Sprawdzenie wylotu w pustkę (za daleko w bok lub poniżej najniższej planety)
      const lowestY = WORLD.getLowestPlanetY();
      if (
        Math.abs(ship.x) > CONFIG.maxHorizontalOut ||
        ship.y > lowestY + CONFIG.maxDropBelowLowest
      ) {
        triggerGameOver();
        return;
      }
    }

    // Zabezpieczenie przed NaN kamery
    if (!Number.isFinite(camera.x)) camera.x = 0;
    if (!Number.isFinite(camera.y)) camera.y = 0;
    if (!Number.isFinite(camera.zoom) || camera.zoom <= 0) camera.zoom = 1;
  }

  function loop(now) {
    const rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    const dt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0.001), 0.05) : 0.016;

    if (!ADS.isAdActive()) {
      update(dt);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    RENDERER.render(
      ctx,
      viewWidth,
      viewHeight,
      camera,
      {
        planets: WORLD.getPlanets(),
        crystals: WORLD.getCrystals(),
        blackHoles: WORLD.getBlackHoles()
      },
      ship,
      getSelectedShipConfig(),
      trail,
      particles,
      score,
      invulnerableTimer,
      elapsedTime
    );

    requestAnimationFrame(loop);
  }

  // Zdarzenia wejścia
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handlePrimaryAction();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (state === 'GAMEOVER') return;
      handlePrimaryAction();
    }
  });

  soundToggleBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    AUDIO.unlock();
    saveData.muted = !AUDIO.isMuted();
    AUDIO.setMuted(saveData.muted);
    writeSave();
    updateSoundIcons();
    AUDIO.playClick();
  });

  reviveBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    AUDIO.playClick();
    ADS.showRewarded(
      () => {
        revivePlayer();
      },
      () => {
        // Gracz zamknął reklamę przed końcem
      }
    );
  });

  restartBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    AUDIO.playClick();
    if (ADS.shouldShowInterstitial()) {
      ADS.showInterstitial(() => {
        startNewRun(true);
      });
    } else {
      startNewRun(true);
    }
  });

  window.addEventListener('resize', resizeCanvas);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
  }

  // Start aplikacji
  loadSave();
  resizeCanvas();
  startNewRun(false);
  requestAnimationFrame(loop);

  return {
    startNewRun
  };
})();
