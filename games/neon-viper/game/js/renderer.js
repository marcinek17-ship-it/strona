/* ============================================================================
   2. WSPÓLNE FUNKCJE RYSOWANIA OBIEKTÓW (WĄŻ, KRYSZTAŁY, PYLONY, SUPERNOWA)
   ============================================================================ */

function drawCrystalEntity(targetCtx, cx, cy, cellSize, theme) {
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cellSize) || cellSize <= 0) return;

    const pulse = 1 + Math.sin(animTime * 2.4) * 0.1;
    const r = Math.max(1, cellSize * 0.35 * pulse);
    const outerR = Math.max(2, cellSize * 0.65);

    targetCtx.save();
    const grad = targetCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, outerR);
    grad.addColorStop(0, theme.crystalLight + '66');
    grad.addColorStop(1, 'transparent');
    targetCtx.fillStyle = grad;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, outerR, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.translate(cx, cy);
    targetCtx.rotate(Math.sin(animTime * 1.4) * 0.15);

    targetCtx.fillStyle = theme.crystal;
    targetCtx.beginPath();
    targetCtx.moveTo(0, -r);
    targetCtx.lineTo(r * 0.78, 0);
    targetCtx.lineTo(0, r);
    targetCtx.lineTo(-r * 0.78, 0);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.fillStyle = theme.crystalLight;
    targetCtx.beginPath();
    targetCtx.moveTo(0, -r * 0.55);
    targetCtx.lineTo(r * 0.42, 0);
    targetCtx.lineTo(0, r * 0.55);
    targetCtx.lineTo(-r * 0.42, 0);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.restore();
}

function drawSupernovaEntity(targetCtx, cx, cy, cellSize, theme, ratio) {
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cellSize) || cellSize <= 0) return;

    const r = Math.max(2, cellSize * 0.42);
    targetCtx.save();

    // Pierścień czasu wokół bonusu
    targetCtx.strokeStyle = theme.accentLight + '99';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, ratio));
    targetCtx.stroke();

    targetCtx.translate(cx, cy);
    targetCtx.rotate(animTime * 1.8);

    targetCtx.fillStyle = theme.accentLight;
    targetCtx.beginPath();
    for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.44;
        const ang = (Math.PI * i) / 4;
        if (i === 0) targetCtx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else targetCtx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.restore();
}

function drawPylonEntity(targetCtx, cx, cy, cellSize, theme) {
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cellSize) || cellSize <= 0) return;

    const r = Math.max(2, cellSize * 0.38);
    targetCtx.save();
    targetCtx.fillStyle = theme.pylonFill;
    targetCtx.strokeStyle = theme.pylonStroke;
    targetCtx.lineWidth = 2;

    targetCtx.beginPath();
    targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.stroke();

    targetCtx.fillStyle = theme.pylonStroke;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.restore();
}

// Rysowanie węża na ciągłej ścieżce siatki. Logika kolizji pozostaje dyskretna.
function snakeGridDelta(a, b, size, wrap) {
    const d = b - a;
    if (!wrap) return d;
    return d > size / 2 ? d - size : d < -size / 2 ? d + size : d;
}

function snakeStep(a, b, cols, rows, wrap) {
    return {
        x: snakeGridDelta(a.x, b.x, cols, wrap),
        y: snakeGridDelta(a.y, b.y, rows, wrap)
    };
}

function lerpSnakePoint(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function appendSnakePoint(path, p) {
    const last = path[path.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 1e-8) path.push(p);
}

// Współrzędne nie są zawijane podczas budowania ścieżki: portal jest
// zwykłym krokiem o jedno pole, a nie teleportacją przez całą planszę.
function buildSnakeRenderPath(segs, prevSegs, interp, cols, rows, wrap) {
    if (!segs.length) return null;
    const t = Math.max(0, Math.min(1, interp));
    const cells = [{ ...segs[0] }];
    for (let i = 1; i < segs.length; i++) {
        const d = snakeStep(segs[i - 1], segs[i], cols, rows, wrap);
        const last = cells[i - 1];
        cells.push({ x: last.x + d.x, y: last.y + d.y });
    }

    const old = prevSegs && prevSegs[0];
    const movement = old ? snakeStep(old, segs[0], cols, rows, wrap) : { x: 0, y: 0 };
    const moved = cells.length > 1 && Math.abs(movement.x) + Math.abs(movement.y) === 1 &&
        old.x === segs[1].x && old.y === segs[1].y;

    const forward = segs.length > 1 ? snakeStep(segs[1], segs[0], cols, rows, wrap) : { x: 1, y: 0 };
    const angle = Math.atan2(forward.y, forward.x);
    let heading = angle;
    const path = [];

    if (moved) {
        appendSnakePoint(path, lerpSnakePoint(cells[1], cells[0], t));
        // Zachowaj wszystkie narożniki, również ten przed końcówką ogona.
        for (let i = 1; i < cells.length; i++) appendSnakePoint(path, cells[i]);
        if (prevSegs.length === segs.length) {
            const tail = segs[segs.length - 1];
            const previousTail = prevSegs[prevSegs.length - 1];
            const d = snakeStep(tail, previousTail, cols, rows, wrap);
            if (Math.abs(d.x) + Math.abs(d.y) === 1) {
                const end = cells[cells.length - 1];
                appendSnakePoint(path, { x: end.x + d.x * (1 - t), y: end.y + d.y * (1 - t) });
            }
        }
        // Podczas wzrostu ogon zostaje w poprzednim miejscu.
        if (prevSegs.length > 1) {
            const oldForward = snakeStep(prevSegs[1], prevSegs[0], cols, rows, wrap);
            const oldAngle = Math.atan2(oldForward.y, oldForward.x);
            const turn = Math.atan2(Math.sin(angle - oldAngle), Math.cos(angle - oldAngle));
            const u = Math.min(1, t / 0.45);
            heading = oldAngle + turn * u * u * (3 - 2 * u);
        }
    } else {
        for (const p of cells) appendSnakePoint(path, p);
    }
    return { path, head: path[0], heading };
}

// Niewielki promień tylko na rzeczywistych zakrętach. Punkty początku
// i końca pozostają dokładne, więc ogon nie ścina zakrętów po skosie.
function roundSnakePath(path) {
    if (path.length < 3) return path.slice();
    const out = [path[0]];
    for (let i = 1; i < path.length - 1; i++) {
        const a = path[i - 1], b = path[i], c = path[i + 1];
        const u = { x: a.x - b.x, y: a.y - b.y };
        const v = { x: c.x - b.x, y: c.y - b.y };
        const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
        if (!lu || !lv || Math.abs(u.x * v.x + u.y * v.y) > 1e-8) {
            appendSnakePoint(out, b);
            continue;
        }
        const radius = Math.min(0.24, lu * 0.45, lv * 0.45);
        const p = { x: b.x + u.x / lu * radius, y: b.y + u.y / lu * radius };
        const q = { x: b.x + v.x / lv * radius, y: b.y + v.y / lv * radius };
        appendSnakePoint(out, p);
        for (let k = 1; k <= 5; k++) {
            const t = k / 5, s = 1 - t;
            appendSnakePoint(out, { x: s*s*p.x + 2*s*t*b.x + t*t*q.x, y: s*s*p.y + 2*s*t*b.y + t*t*q.y });
        }
    }
    appendSnakePoint(out, path[path.length - 1]);
    return out;
}

// Wyświetl kopie tylko w obszarach przecinających widoczną planszę.
function snakeWrapCopies(points, cols, rows, wrap, margin = 0.7) {
    if (!wrap) return [{ x: 0, y: 0 }];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const copies = [];
    for (let y = Math.ceil((-0.5 - maxY - margin) / rows); y <= Math.floor((rows - 0.5 - minY + margin) / rows); y++) {
        for (let x = Math.ceil((-0.5 - maxX - margin) / cols); x <= Math.floor((cols - 0.5 - minX + margin) / cols); x++) {
            copies.push({ x: x * cols, y: y * rows });
        }
    }
    return copies;
}

function drawSmoothSnake(targetCtx, segs, prevSegs, interp, cellSize, offX, offY, cols, rows, theme, energyRatio, wrap = false) {
    if (!segs || !segs.length || !Number.isFinite(cellSize) || cellSize <= 0) return;
    const shape = buildSnakeRenderPath(segs, prevSegs, interp, cols, rows, wrap);
    const path = roundSnakePath(shape.path);
    const lengths = [0];
    for (let i = 1; i < path.length; i++) lengths.push(lengths[i-1] + Math.hypot(path[i].x-path[i-1].x, path[i].y-path[i-1].y));
    const total = lengths[lengths.length - 1] || 1;
    const toPx = (p, shift) => ({
        x: offX + (p.x + shift.x + 0.5) * cellSize,
        y: offY + (p.y + shift.y + 0.5) * cellSize
    });
    const copies = snakeWrapCopies(path, cols, rows, wrap);
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(offX, offY, cols * cellSize, rows * cellSize);
    targetCtx.clip();
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';

    for (const shift of copies) {
        const pixels = path.map(p => toPx(p, shift));
        // Grubość zależy od długości ścieżki, nie od liczby kratek.
        targetCtx.strokeStyle = theme.snakeBody;
        for (let i = pixels.length - 1; i >= 1; i--) {
            const a = pixels[i-1], b = pixels[i];
            const n = Math.max(1, Math.ceil((lengths[i] - lengths[i-1]) / 0.5));
            for (let j = n - 1; j >= 0; j--) {
                const start = lerpSnakePoint(a, b, j / n);
                const end = lerpSnakePoint(a, b, (j+1) / n);
                const progress = (lengths[i-1] + (lengths[i] - lengths[i-1]) * (j+0.5)/n) / total;
                targetCtx.lineWidth = cellSize * (0.40 + 0.38 * (1 - progress));
                targetCtx.beginPath();
                targetCtx.moveTo(start.x, start.y);
                targetCtx.lineTo(end.x, end.y);
                targetCtx.stroke();
            }
        }
        if (pixels.length > 1) {
            targetCtx.strokeStyle = theme.snakeHighlight;
            targetCtx.lineWidth = Math.max(1.5, cellSize * 0.11);
            targetCtx.beginPath();
            targetCtx.moveTo(pixels[0].x, pixels[0].y);
            for (let i = 1; i < pixels.length; i++) targetCtx.lineTo(pixels[i].x, pixels[i].y);
            targetCtx.stroke();
        }
    }

    const dirX = Math.cos(shape.heading), dirY = Math.sin(shape.heading);
    const perpX = -dirY, perpY = dirX;
    const headRadius = cellSize * 0.42;
    for (const shift of snakeWrapCopies([shape.head], cols, rows, wrap)) {
        const head = toPx(shape.head, shift);
        if (energyRatio !== null) {
            targetCtx.strokeStyle = energyRatio < 0.3 ? '#ef4444' : theme.crystalLight;
            targetCtx.lineWidth = 2.5;
            targetCtx.beginPath();
            targetCtx.arc(head.x, head.y, cellSize * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, energyRatio));
            targetCtx.stroke();
        }
        targetCtx.fillStyle = theme.snakeHead;
        targetCtx.beginPath();
        targetCtx.arc(head.x, head.y, headRadius, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#04100c';
        for (const side of [-1, 1]) {
            targetCtx.beginPath();
            targetCtx.arc(head.x + dirX * headRadius * 0.36 + perpX * headRadius * 0.45 * side,
                head.y + dirY * headRadius * 0.36 + perpY * headRadius * 0.45 * side,
                Math.max(1.8, cellSize * 0.095), 0, Math.PI * 2);
            targetCtx.fill();
        }
    }
    targetCtx.restore();
}

function drawGameScene(interp) {
    const theme = THEMES[currentThemeKey];
    const modeCfg = MODES[currentMode];
    gridSize = canvas.width / tileCount;

    ctx.fillStyle = theme.bgDeep;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Pełne pole zaokrąglonych kafelków szachownicy na głównej arenie
    const gap = Math.max(1.5, gridSize * 0.07);
    const radius = Math.max(3, gridSize * 0.18);

    for (let r = 0; r < tileCount; r++) {
        for (let c = 0; c < tileCount; c++) {
            const px = c * gridSize + gap * 0.5;
            const py = r * gridSize + gap * 0.5;
            const size = gridSize - gap;

            ctx.fillStyle = (r + c) % 2 === 0 ? theme.tileA : theme.tileB;
            ctx.beginPath();
            ctx.roundRect(px, py, size, size, radius);
            ctx.fill();

            ctx.strokeStyle = theme.tileBorder;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

    // Oznaczenie krawędzi portalu w trybie Bez ścian
    if (modeCfg.wrapWalls) {
        ctx.save();
        ctx.strokeStyle = theme.accent + '88';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -animTime * 22;
        ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
        ctx.restore();
    }

    // Pylony
    obstacles.forEach(obs => {
        drawPylonEntity(
            ctx,
            obs.x * gridSize + gridSize * 0.5,
            obs.y * gridSize + gridSize * 0.5,
            gridSize,
            theme
        );
    });

    // Kryształ Energii
    if (crystal) {
        drawCrystalEntity(
            ctx,
            crystal.x * gridSize + gridSize * 0.5,
            crystal.y * gridSize + gridSize * 0.5,
            gridSize,
            theme
        );
    }

    // Rdzeń Supernowej
    if (supernova) {
        drawSupernovaEntity(
            ctx,
            supernova.x * gridSize + gridSize * 0.5,
            supernova.y * gridSize + gridSize * 0.5,
            gridSize,
            theme,
            supernova.ttl / supernova.maxTtl
        );
    }

    // Ciągły wąż gracza
    if (snake.length > 0) {
        drawSmoothSnake(
            ctx,
            snake,
            prevSnake,
            interp,
            gridSize,
            0,
            0,
            tileCount,
            tileCount,
            theme,
            modeCfg.survival ? survivalEnergy / 100 : null,
            modeCfg.wrapWalls
        );
    }

    // Cząsteczki rozbłysków
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.045;
        if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
