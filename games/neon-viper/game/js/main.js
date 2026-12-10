// Stały krok czasowy z zachowaniem reszty czasu pomiędzy klatkami.
// Po dłuższej przerwie nie wykonujemy serii zaległych, niewidocznych ruchów.
function advanceSnakeClock(last, now, interval, step, canStep = () => true) {
    if (now < last) last = now;
    if (now - last > interval * 4) last = now - interval;
    let count = 0;
    while (now - last >= interval && count < 4 && canStep()) {
        last += interval;
        step();
        count++;
    }
    return { last, interp: Math.max(0, Math.min(1, (now - last) / interval)) };
}

function mainAnimationLoop(timestamp) {
    animTime = timestamp * 0.001;
    const interval = SPEEDS[currentSpeedKey].interval;
    const isMenuVisible = !document.body.classList.contains('in-game');

    if (isMenuVisible) {
        const frame = advanceSnakeClock(bgState.lastTick || timestamp, timestamp, interval, updateBackgroundSimulation);
        bgState.lastTick = frame.last;
        drawBackgroundScene(frame.interp);
    } else {
        if (isGameRunning && !isPaused) {
            const frame = advanceSnakeClock(lastLogicTime, timestamp, interval, stepGameLogic, () => isGameRunning && !isPaused);
            lastLogicTime = frame.last;
            gameRenderInterp = isGameRunning ? frame.interp : 1;
        }
        drawGameScene(gameRenderInterp);
    }
    requestAnimationFrame(mainAnimationLoop);
}

/* ============================================================================
   5. OBSŁUGA STEROWANIA I INTERAKCJI W MENU
   ============================================================================ */

function queueDirection(dirName) {
    if (!isGameRunning || isPaused) return;

    const lastPlanned = directionQueue.length > 0
        ? directionQueue[directionQueue.length - 1]
        : { x: dx, y: dy };

    let next = null;
    if (dirName === 'UP' && lastPlanned.y === 0) next = { x: 0, y: -1 };
    else if (dirName === 'DOWN' && lastPlanned.y === 0) next = { x: 0, y: 1 };
    else if (dirName === 'LEFT' && lastPlanned.x === 0) next = { x: -1, y: 0 };
    else if (dirName === 'RIGHT' && lastPlanned.x === 0) next = { x: 1, y: 0 };

    if (next && directionQueue.length < 2) {
        directionQueue.push(next);
    }
}

document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
    }

    if (key === ' ' || key === 'p') {
        if (isGameRunning) togglePause();
        return;
    }

    if (key === 'enter' && !isGameRunning) {
        if (!gameoverOverlay.classList.contains('hidden')) {
            startGame();
        } else if (!menuOverlay.classList.contains('hidden')) {
            startGame();
        }
        return;
    }

    if (key === 'arrowup' || key === 'w') queueDirection('UP');
    else if (key === 'arrowdown' || key === 's') queueDirection('DOWN');
    else if (key === 'arrowleft' || key === 'a') queueDirection('LEFT');
    else if (key === 'arrowright' || key === 'd') queueDirection('RIGHT');
});

// Przyciski dotykowe pod planszą
document.querySelectorAll('.ctrl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        queueDirection(btn.dataset.dir);
    });
});

// Gesty przesunięcia palcem (swipe) na ekranie areny
let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', (e) => {
    if (e.changedTouches.length > 0) {
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
    }
}, { passive: true });

canvas.addEventListener('touchend', (e) => {
    if (e.changedTouches.length === 0) return;
    const diffX = e.changedTouches[0].clientX - touchStartX;
    const diffY = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(diffX) > Math.abs(diffY)) {
        if (Math.abs(diffX) > 22) queueDirection(diffX > 0 ? 'RIGHT' : 'LEFT');
    } else {
        if (Math.abs(diffY) > 22) queueDirection(diffY > 0 ? 'DOWN' : 'UP');
    }
}, { passive: true });

// Kliknięcia w opcje menu głównego — natychmiastowa aktualizacja tła i motywu
modeCards.forEach(card => {
    card.addEventListener('click', () => {
        currentMode = card.dataset.mode;
        updateConfigUI();
        spawnBgObstacles();
    });
});

sizeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        currentSizeKey = btn.dataset.size;
        updateConfigUI();
        resizeGameCanvas();
        initBackgroundSimulation();
    });
});

speedButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        currentSpeedKey = btn.dataset.speed;
        updateConfigUI();
    });
});

themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        currentThemeKey = btn.dataset.theme;
        updateConfigUI();
    });
});

// Przyciski nawigacji
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
menuBtn.addEventListener('click', returnToMenu);
hudMenuBtn.addEventListener('click', returnToMenu);
pauseBtn.addEventListener('click', togglePause);
resumeBtn.addEventListener('click', togglePause);
pauseMenuBtn.addEventListener('click', returnToMenu);

window.addEventListener('resize', () => {
    resizeGameCanvas();
    initBackgroundSimulation();
});

// Start aplikacji po załadowaniu okna
window.addEventListener('load', function () {
    updateConfigUI();
    resizeGameCanvas();
    initBackgroundSimulation();
    requestAnimationFrame(mainAnimationLoop);
});
