/* ============================================================================
   3. LOGIKA GŁÓWNEJ GRY NA ARENIE
   ============================================================================ */

function resizeGameCanvas() {
    const inGame = document.body.classList.contains('in-game');

    if (inGame) {
        const hudEl = document.querySelector('.hud');
        const mobileCtrlEl = document.querySelector('.mobile-controls');

        const hudHeight = hudEl ? hudEl.offsetHeight : 60;
        const energyHeight = energyBarWrap.classList.contains('visible') ? 16 : 0;
        const mobileVisible = mobileCtrlEl && window.getComputedStyle(mobileCtrlEl).display !== 'none';
        const mobileHeight = mobileVisible ? mobileCtrlEl.offsetHeight + 12 : 0;

        const availW = window.innerWidth - 24;
        const availH = window.innerHeight - hudHeight - energyHeight - mobileHeight - 36;
        const boardSize = Math.max(240, Math.floor(Math.min(availW, availH)));

        canvasContainer.style.width = `${boardSize}px`;
        canvasContainer.style.height = `${boardSize}px`;
        canvas.width = boardSize;
        canvas.height = boardSize;
    } else {
        canvasContainer.style.width = '';
        canvasContainer.style.height = '';
        const rect = canvasContainer.getBoundingClientRect();
        const size = Math.max(240, Math.floor(rect.width || 440));
        canvas.width = size;
        canvas.height = size;
    }

    gridSize = canvas.width / tileCount;
}

function isCellOccupied(x, y, includeSnake = true) {
    if (includeSnake && snake.some(s => s.x === x && s.y === y)) return true;
    if (obstacles.some(o => o.x === x && o.y === y)) return true;
    if (crystal && crystal.x === x && crystal.y === y) return true;
    if (supernova && supernova.x === x && supernova.y === y) return true;
    return false;
}

function spawnObstacles() {
    obstacles = [];
    const modeCfg = MODES[currentMode];
    if (modeCfg.obstacleRatio <= 0) return;

    const count = Math.floor(tileCount * tileCount * modeCfg.obstacleRatio);
    const mid = Math.floor(tileCount / 2);

    for (let i = 0; i < count; i++) {
        let attempts = 0;
        while (attempts < 100) {
            const rx = Math.floor(Math.random() * tileCount);
            const ry = Math.floor(Math.random() * tileCount);
            // Bezpieczna strefa startowa na środku planszy
            const nearStart = Math.abs(rx - mid) <= 4 && Math.abs(ry - mid) <= 2;

            if (!nearStart && !isCellOccupied(rx, ry, true)) {
                obstacles.push({ x: rx, y: ry });
                break;
            }
            attempts++;
        }
    }
}

function spawnCrystal() {
    let attempts = 0;
    while (attempts < 300) {
        const rx = Math.floor(Math.random() * tileCount);
        const ry = Math.floor(Math.random() * tileCount);
        if (!isCellOccupied(rx, ry, true)) {
            crystal = { x: rx, y: ry };
            return;
        }
        attempts++;
    }
}

function spawnSupernova() {
    let attempts = 0;
    while (attempts < 200) {
        const rx = Math.floor(Math.random() * tileCount);
        const ry = Math.floor(Math.random() * tileCount);
        if (!isCellOccupied(rx, ry, true)) {
            supernova = { x: rx, y: ry, ttl: 65, maxTtl: 65 };
            return;
        }
        attempts++;
    }
}

function spawnBurst(gx, gy, color) {
    const cx = gx * gridSize + gridSize * 0.5;
    const cy = gy * gridSize + gridSize * 0.5;
    for (let i = 0; i < 14; i++) {
        const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
        const speed = 1.6 + Math.random() * 2.8;
        particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1.0,
            color
        });
    }
}

function startGame() {
    document.body.classList.add('in-game');
    updateConfigUI();

    const mid = Math.floor(tileCount / 2);
    snake = [
        { x: mid, y: mid },
        { x: mid - 1, y: mid },
        { x: mid - 2, y: mid }
    ];
    prevSnake = snake.map(s => ({ ...s }));

    dx = 1;
    dy = 0;
    directionQueue = [];
    score = 0;
    crystalsCollected = 0;
    survivalEnergy = 100;
    supernova = null;
    particles = [];

    scoreEl.textContent = '0';
    energyBarWrap.classList.toggle('visible', MODES[currentMode].survival);
    energyBarFill.style.width = '100%';

    resizeGameCanvas();
    spawnObstacles();
    spawnCrystal();

    menuOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');

    isGameRunning = true;
    isPaused = false;
    pauseBtn.textContent = 'Pauza';
    lastLogicTime = performance.now();
    gameRenderInterp = 0;
}

function togglePause() {
    if (!isGameRunning) return;
    isPaused = !isPaused;
    pauseOverlay.classList.toggle('hidden', !isPaused);
    pauseBtn.textContent = isPaused ? 'Wznów' : 'Pauza';
    if (!isPaused) {
        // Kontynuuj dokładnie od ostatniej narysowanej pozycji.
        lastLogicTime = performance.now() - gameRenderInterp * SPEEDS[currentSpeedKey].interval;
    }
}

function returnToMenu() {
    document.body.classList.remove('in-game');
    isGameRunning = false;
    isPaused = false;
    pauseOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    energyBarWrap.classList.remove('visible');
    updateConfigUI();
    resizeGameCanvas();
    initBackgroundSimulation();
}

function triggerGameOver() {
    isGameRunning = false;
    isPaused = false;

    const isNewRecord = score > 0 && score >= highScore;
    newRecordBadge.classList.toggle('hidden', !isNewRecord);

    gameoverSummary.textContent = `${MODES[currentMode].name} • ${tileCount}×${tileCount} • ${SPEEDS[currentSpeedKey].name}`;
    finalScoreEl.textContent = score;
    finalHighscoreEl.textContent = highScore;

    gameoverOverlay.classList.remove('hidden');
}

function stepGameLogic() {
    if (!isGameRunning || isPaused) return;

    prevSnake = snake.map(s => ({ ...s }));

    if (directionQueue.length > 0) {
        const nextDir = directionQueue.shift();
        dx = nextDir.x;
        dy = nextDir.y;
    }

    const modeCfg = MODES[currentMode];
    const speedCfg = SPEEDS[currentSpeedKey];
    const theme = THEMES[currentThemeKey];

    let nextX = snake[0].x + dx;
    let nextY = snake[0].y + dy;

    if (modeCfg.wrapWalls) {
        nextX = (nextX + tileCount) % tileCount;
        nextY = (nextY + tileCount) % tileCount;
    } else {
        if (nextX < 0 || nextX >= tileCount || nextY < 0 || nextY >= tileCount) {
            triggerGameOver();
            return;
        }
    }

    // Kolizja z własnym ciałem (z wyłączeniem ostatniego segmentu ogona, który zniknie)
    if (snake.slice(0, -1).some(s => s.x === nextX && s.y === nextY)) {
        triggerGameOver();
        return;
    }

    // Kolizja z pylonami
    if (obstacles.some(o => o.x === nextX && o.y === nextY)) {
        triggerGameOver();
        return;
    }

    const newHead = { x: nextX, y: nextY };
    snake.unshift(newHead);

    let grew = false;

    if (newHead.x === crystal.x && newHead.y === crystal.y) {
        grew = true;
        crystalsCollected++;
        const gained = Math.round(speedCfg.points * modeCfg.bonusMultiplier);
        score += gained;
        scoreEl.textContent = score;

        if (score > highScore) {
            highScore = score;
            highScoreEl.textContent = highScore;
            saveHighScore(highScore);
        }

        if (modeCfg.survival) {
            survivalEnergy = Math.min(100, survivalEnergy + 34);
        }

        spawnBurst(newHead.x, newHead.y, theme.crystalLight);
        spawnCrystal();

        if (!supernova && crystalsCollected % 5 === 0) {
            spawnSupernova();
        }
    } else if (supernova && newHead.x === supernova.x && newHead.y === supernova.y) {
        grew = true;
        const bonus = Math.round(speedCfg.points * 3 * modeCfg.bonusMultiplier);
        score += bonus;
        scoreEl.textContent = score;

        if (score > highScore) {
            highScore = score;
            highScoreEl.textContent = highScore;
            saveHighScore(highScore);
        }

        if (modeCfg.survival) {
            survivalEnergy = 100;
        }

        spawnBurst(newHead.x, newHead.y, theme.accentLight);
        supernova = null;
    }

    if (!grew) {
        snake.pop();
    }

    if (supernova) {
        supernova.ttl--;
        if (supernova.ttl <= 0) {
            supernova = null;
        }
    }

    if (modeCfg.survival) {
        survivalEnergy -= 2.4;
        energyBarFill.style.width = `${Math.max(0, survivalEnergy)}%`;
        if (survivalEnergy <= 0) {
            triggerGameOver();
            return;
        }
    }
}
