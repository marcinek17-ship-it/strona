// =====================================================================
        // 5. GENERATOR GRAFIK 2.5D (SPRITE CACHE 128x128)
        // =====================================================================
        const SPRITE_CACHE = {};

        // Optional PNG power assets. Add a new source and its cache keys here;
        // the procedural sprites below remain the immediate fallback.
        const PNG_POWER_SPRITES = [
            {
                src: 'assets/powers/rocket_h.png',
                variants: [
                    { key: 'power_rocket_h', rotation: 0 },
                    { key: 'power_rocket_v', rotation: -Math.PI / 2 }
                ]
            },
            { src: 'assets/powers/bomb.png', variants: [{ key: 'power_bomb', rotation: 0 }] },
            { src: 'assets/powers/wisp.png', variants: [{ key: 'power_wisp', rotation: 0 }] },
            { src: 'assets/powers/orb.png', variants: [{ key: 'power_orb', rotation: 0 }] }
        ];
        const PNG_POWER_SPRITE_LOADS = new Map();

        function getPngContentBounds(image) {
            const width = image.naturalWidth;
            const height = image.naturalHeight;
            if (!width || !height) throw new Error('Empty PNG sprite');
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(image, 0, 0);
            let data;
            try {
                data = ctx.getImageData(0, 0, width, height).data;
            } catch (error) {
                // Some browsers restrict reading pixels from local file:// images.
                // Drawing the image still works; retain the full transparent frame.
                if (error.name === 'SecurityError') return { x: 0, y: 0, width, height };
                throw error;
            }
            let minX = width, minY = height, maxX = -1, maxY = -1;
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    if (data[(y * width + x) * 4 + 3] === 0) continue;
                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x);
                    maxY = Math.max(maxY, y);
                }
            }
            if (maxX < minX || maxY < minY) throw new Error('Fully transparent PNG sprite');
            return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
        }

        function createPngPowerSprite(image, bounds, size, rotation) {
            // Fit the visible artwork inside the existing 128x128 sprite frame,
            // keeping a small transparent margin and a uniform aspect ratio.
            const cos = Math.abs(Math.cos(rotation));
            const sin = Math.abs(Math.sin(rotation));
            const rotatedWidth = bounds.width * cos + bounds.height * sin;
            const rotatedHeight = bounds.width * sin + bounds.height * cos;
            const scale = size * 0.90 / Math.max(rotatedWidth, rotatedHeight);
            const width = bounds.width * scale;
            const height = bounds.height * scale;
            return createOffscreenSprite(size, (ctx, cx, cy) => {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(rotation);
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(image, bounds.x, bounds.y, bounds.width, bounds.height,
                    -width / 2, -height / 2, width, height);
                ctx.restore();
            });
        }

        function loadPngPowerSprites(size) {
            return Promise.all(PNG_POWER_SPRITES.map(asset => {
                // Both rocket variants share one Image request and one set of
                // pre-rendered canvases, even if the sprite cache is rebuilt.
                if (!PNG_POWER_SPRITE_LOADS.has(asset.src)) {
                    const load = new Promise((resolve, reject) => {
                        const image = new Image();
                        image.onload = () => resolve(image);
                        image.onerror = () => reject(new Error('Cannot load ' + asset.src));
                        image.src = asset.src;
                    }).then(image => {
                        const bounds = getPngContentBounds(image);
                        return asset.variants.map(({ key, rotation = 0 }) => [
                            key, createPngPowerSprite(image, bounds, size, rotation)
                        ]);
                    }).catch(error => {
                        // Never overwrite the procedural fallback on failure.
                        if (typeof console !== 'undefined') console.warn('[Power PNG]', asset.src, error);
                        return [];
                    });
                    PNG_POWER_SPRITE_LOADS.set(asset.src, load);
                }
                return PNG_POWER_SPRITE_LOADS.get(asset.src).then(entries => {
                    // Replace both variants only after successful preparation.
                    for (const [key, sprite] of entries) SPRITE_CACHE[key] = sprite;
                });
            }));
        }

        function createOffscreenSprite(size, drawFn) {
            const c = document.createElement('canvas');
            c.width = size;
            c.height = size;
            const ctx = c.getContext('2d');
            drawFn(ctx, size / 2, size / 2, size);
            return c;
        }

        function buildSpriteCache() {
            const S = 128;

            // 1. OGIEŃ (fasetowany rubinowy płomień)
            SPRITE_CACHE['elem_fire'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);
                const g = ctx.createRadialGradient(-10, -14, 6, 0, 4, 48);
                g.addColorStop(0, '#fef08a');
                g.addColorStop(0.35, '#fb923c');
                g.addColorStop(0.75, '#dc2626');
                g.addColorStop(1, '#7f1d1d');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(0, -48);
                ctx.bezierCurveTo(36, -18, 46, 16, 28, 38);
                ctx.quadraticCurveTo(0, 52, -28, 38);
                ctx.bezierCurveTo(-46, 16, -36, -18, 0, -48);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#fecaca';
                ctx.lineWidth = 3;
                ctx.stroke();

                // Wewnętrzna iskra
                ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
                ctx.beginPath();
                ctx.moveTo(0, -16);
                ctx.quadraticCurveTo(16, 8, 0, 26);
                ctx.quadraticCurveTo(-16, 8, 0, -16);
                ctx.fill();
                ctx.restore();
            });

            // 2. WODA (szafirowa kropla)
            SPRITE_CACHE['elem_water'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);
                const g = ctx.createRadialGradient(-14, -10, 6, 0, 8, 48);
                g.addColorStop(0, '#e0f2fe');
                g.addColorStop(0.35, '#38bdf8');
                g.addColorStop(0.75, '#1d4ed8');
                g.addColorStop(1, '#1e3a8a');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(0, -48);
                ctx.bezierCurveTo(34, -8, 42, 22, 26, 38);
                ctx.arc(0, 14, 34, 0.25 * Math.PI, 0.75 * Math.PI);
                ctx.bezierCurveTo(-42, 22, -34, -8, 0, -48);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#bae6fd';
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
                ctx.beginPath();
                ctx.ellipse(-12, 0, 7, 15, -0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });

            // 3. NATURA (szmaragdowy liść)
            SPRITE_CACHE['elem_nature'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);
                const g = ctx.createLinearGradient(-32, -36, 32, 42);
                g.addColorStop(0, '#bbf7d0');
                g.addColorStop(0.4, '#22c55e');
                g.addColorStop(1, '#14532d');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(0, -46);
                ctx.quadraticCurveTo(46, -12, 34, 28);
                ctx.quadraticCurveTo(0, 50, -34, 28);
                ctx.quadraticCurveTo(-46, -12, 0, -46);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#dcfce7';
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.strokeStyle = 'rgba(220, 252, 231, 0.78)';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.moveTo(0, -32);
                ctx.lineTo(0, 34);
                ctx.moveTo(0, -4);
                ctx.lineTo(16, -14);
                ctx.moveTo(0, 10);
                ctx.lineTo(-16, 0);
                ctx.stroke();
                ctx.restore();
            });

            // 4. BŁYSKAWICA (złoty diament z piorunem)
            SPRITE_CACHE['elem_lightning'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);
                const g = ctx.createRadialGradient(-10, -14, 6, 0, 0, 50);
                g.addColorStop(0, '#fef9c3');
                g.addColorStop(0.45, '#facc15');
                g.addColorStop(0.85, '#ca8a04');
                g.addColorStop(1, '#713f12');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(0, -48);
                ctx.lineTo(44, 0);
                ctx.lineTo(0, 48);
                ctx.lineTo(-44, 0);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(6, -24);
                ctx.lineTo(-14, 2);
                ctx.lineTo(-1, 2);
                ctx.lineTo(-8, 25);
                ctx.lineTo(15, -3);
                ctx.lineTo(2, -3);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            });

            // 5. ETER (ametystowy sześciokąt)
            SPRITE_CACHE['elem_ether'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);
                const g = ctx.createRadialGradient(-10, -12, 5, 0, 0, 48);
                g.addColorStop(0, '#f3e8ff');
                g.addColorStop(0.4, '#c084fc');
                g.addColorStop(0.8, '#7e22ce');
                g.addColorStop(1, '#3b0764');
                ctx.fillStyle = g;
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = (i * Math.PI) / 3 - Math.PI / 6;
                    const x = Math.cos(a) * 44;
                    const y = Math.sin(a) * 44;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#f3e8ff';
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
                ctx.beginPath();
                ctx.moveTo(0, -20);
                ctx.lineTo(15, 0);
                ctx.lineTo(0, 20);
                ctx.lineTo(-15, 0);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            });

            // 6. NOWA / GWIAZDA (6. ŻYWIOŁ — fasetowana różowo-magentowa gwiazda)
            SPRITE_CACHE['elem_nova'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);

                const outerR = 49;
                const innerR = 20;

                const g = ctx.createRadialGradient(-10, -12, 4, 0, 0, 48);
                g.addColorStop(0, '#fdf2f8');
                g.addColorStop(0.32, '#f472b6');
                g.addColorStop(0.72, '#db2777');
                g.addColorStop(1, '#831843');

                ctx.fillStyle = g;
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const r = i % 2 === 0 ? outerR : innerR;
                    const a = (i * Math.PI) / 4 - Math.PI / 2;
                    const x = Math.cos(a) * r;
                    const y = Math.sin(a) * r;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();

                for (let i = 0; i < 4; i++) {
                    const aMain = (i * Math.PI) / 2 - Math.PI / 2;
                    const aPrev = aMain - Math.PI / 4;
                    const aNext = aMain + Math.PI / 4;

                    ctx.fillStyle = (i === 0 || i === 3) ? 'rgba(255, 255, 255, 0.34)' : 'rgba(255, 255, 255, 0.14)';
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(aMain) * outerR, Math.sin(aMain) * outerR);
                    ctx.lineTo(Math.cos(aPrev) * innerR, Math.sin(aPrev) * innerR);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = (i === 1 || i === 2) ? 'rgba(80, 7, 36, 0.38)' : 'rgba(80, 7, 36, 0.16)';
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(aMain) * outerR, Math.sin(aMain) * outerR);
                    ctx.lineTo(Math.cos(aNext) * innerR, Math.sin(aNext) * innerR);
                    ctx.closePath();
                    ctx.fill();
                }

                ctx.strokeStyle = '#fbcfe8';
                ctx.lineWidth = 3;
                ctx.lineJoin = 'round';
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const r = i % 2 === 0 ? outerR : innerR;
                    const a = (i * Math.PI) / 4 - Math.PI / 2;
                    const x = Math.cos(a) * r;
                    const y = Math.sin(a) * r;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();

                const core = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
                core.addColorStop(0, '#ffffff');
                core.addColorStop(0.55, 'rgba(251, 207, 232, 0.85)');
                core.addColorStop(1, 'rgba(244, 114, 182, 0)');
                ctx.fillStyle = core;
                ctx.beginPath();
                ctx.arc(0, 0, 16, 0, Math.PI * 2);
                ctx.fill();

                ctx.restore();
            });

            // POWER 1: DWUSTRONNE RAKIETY RUNICZNE 2.5D (POZIOMA I PIONOWA)
            ['h', 'v'].forEach(dir => {
                SPRITE_CACHE[`power_rocket_${dir}`] = createOffscreenSprite(S, (ctx, cx, cy) => {
                    ctx.save();
                    ctx.translate(cx, cy);
                    if (dir === 'v') ctx.rotate(Math.PI / 2);

                    // 1. Energetyczna poświata kierunkowa
                    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 56);
                    aura.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
                    aura.addColorStop(0.65, 'rgba(250, 204, 21, 0.24)');
                    aura.addColorStop(1, 'rgba(14, 165, 233, 0)');
                    ctx.fillStyle = aura;
                    ctx.beginPath();
                    ctx.arc(0, 0, 56, 0, Math.PI * 2);
                    ctx.fill();

                    // 2. Cień 2.5D pod korpusem rakiety
                    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
                    ctx.beginPath();
                    ctx.roundRect(-34, -12, 68, 30, 14);
                    ctx.fill();

                    // 3. Stateczniki (skrzydełka boczne po obu stronach korpusu)
                    [[-20, -1], [20, 1]].forEach(([fx, side]) => {
                        ctx.fillStyle = '#0369a1';
                        ctx.strokeStyle = '#bae6fd';
                        ctx.lineWidth = 2;

                        // Górny statecznik
                        ctx.beginPath();
                        ctx.moveTo(fx - side * 8, -12);
                        ctx.lineTo(fx - side * 14, -29);
                        ctx.lineTo(fx + side * 6, -15);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();

                        // Dolny statecznik
                        ctx.beginPath();
                        ctx.moveTo(fx - side * 8, 12);
                        ctx.lineTo(fx - side * 14, 29);
                        ctx.lineTo(fx + side * 6, 15);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                    });

                    // 4. Dwa ostre, złoto-szkarłatne groty strzelające w obie strony (lewo i prawo)
                    [-1, 1].forEach(dirSign => {
                        const tipX = dirSign * 57;
                        const baseX = dirSign * 26;

                        // Górna fasetka grotu (jasne złoto)
                        ctx.fillStyle = '#fde047';
                        ctx.beginPath();
                        ctx.moveTo(tipX, 0);
                        ctx.lineTo(baseX, -22);
                        ctx.lineTo(baseX + dirSign * 4, 0);
                        ctx.closePath();
                        ctx.fill();

                        // Dolna fasetka grotu (ciepły bursztyn/czerwień)
                        ctx.fillStyle = '#ea580c';
                        ctx.beginPath();
                        ctx.moveTo(tipX, 0);
                        ctx.lineTo(baseX, 22);
                        ctx.lineTo(baseX + dirSign * 4, 0);
                        ctx.closePath();
                        ctx.fill();

                        // Kontur grotu
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 2.2;
                        ctx.lineJoin = 'round';
                        ctx.beginPath();
                        ctx.moveTo(tipX, 0);
                        ctx.lineTo(baseX, -22);
                        ctx.lineTo(baseX + dirSign * 4, 0);
                        ctx.lineTo(baseX, 22);
                        ctx.closePath();
                        ctx.stroke();
                    });

                    // 5. Fasetowany cylindryczny korpus kryształowy (2.5D)
                    const bodyGrad = ctx.createLinearGradient(0, -17, 0, 17);
                    bodyGrad.addColorStop(0, '#ffffff');
                    bodyGrad.addColorStop(0.32, '#7dd3fc');
                    bodyGrad.addColorStop(0.68, '#0284c7');
                    bodyGrad.addColorStop(1, '#1e3a8a');

                    ctx.fillStyle = bodyGrad;
                    ctx.beginPath();
                    ctx.roundRect(-29, -16, 58, 32, 12);
                    ctx.fill();

                    ctx.strokeStyle = '#fef08a';
                    ctx.lineWidth = 3;
                    ctx.stroke();

                    // 6. Złote pierścienie wzmacniające korpus
                    [-17, 17].forEach(rx => {
                        ctx.fillStyle = '#f59e0b';
                        ctx.fillRect(rx - 3, -16, 6, 32);
                        ctx.fillStyle = '#fef9c3';
                        ctx.fillRect(rx - 2, -14, 4, 10);
                    });

                    // 7. Centralny klejnot rdzenia napędu
                    const gemGrad = ctx.createRadialGradient(-2, -3, 1, 0, 0, 12);
                    gemGrad.addColorStop(0, '#ffffff');
                    gemGrad.addColorStop(0.45, '#fde047');
                    gemGrad.addColorStop(1, '#dc2626');
                    ctx.fillStyle = gemGrad;
                    ctx.beginPath();
                    ctx.arc(0, 0, 11, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.stroke();

                    ctx.restore();
                });
            });

            // POWER 2: RUNICZNA BOMBA
            SPRITE_CACHE['power_bomb'] = createOffscreenSprite(S, (ctx, cx, cy) => {
                ctx.save();
                ctx.translate(cx, cy);
                const g = ctx.createRadialGradient(-10, -10, 6, 0, 0, 44);
                g.addColorStop(0, '#fde047');
                g.addColorStop(0.35, '#f97316');
                g.addColorStop(0.75, '#451a03');
                g.addColorStop(1, '#0f172a');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(0, 4, 38, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#fb923c';
                ctx.lineWidth = 4;
                ctx.stroke();

                ctx.strokeStyle = '#fde68a';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(0, -34);
                ctx.quadraticCurveTo(10, -48, 22, -44);
                ctx.stroke();
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(24, -44, 9, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });

            // POWER 3: ASTRALNE ŚMIGIEŁKO (WISP)
            SPRITE_CACHE['power_wisp'] = createOffscreenSprite(S, (ctx, cx, cy) => {
                ctx.save();
                ctx.translate(cx, cy);
                for (let i = 0; i < 3; i++) {
                    ctx.save();
                    ctx.rotate((i * Math.PI * 2) / 3);
                    const g = ctx.createLinearGradient(0, 0, 0, -44);
                    g.addColorStop(0, '#fde047');
                    g.addColorStop(0.5, '#38bdf8');
                    g.addColorStop(1, '#c084fc');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.bezierCurveTo(18, -14, 16, -42, 0, -46);
                    ctx.bezierCurveTo(-16, -42, -18, -14, 0, 0);
                    ctx.fill();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.fillStyle = '#fef9c3';
                ctx.beginPath();
                ctx.arc(0, 0, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });

            // POWER 4: ASTRALNY RDZEŃ / PRYZMATYCZNY ARTEFAKT
            SPRITE_CACHE['power_orb'] = createOffscreenSprite(S, (ctx, cx, cy) => {
                ctx.save();
                ctx.translate(cx, cy);

                const outerGlow = ctx.createRadialGradient(0, 0, 16, 0, 0, 56);
                outerGlow.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
                outerGlow.addColorStop(0.55, 'rgba(192, 132, 252, 0.35)');
                outerGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
                ctx.fillStyle = outerGlow;
                ctx.beginPath();
                ctx.arc(0, 0, 56, 0, Math.PI * 2);
                ctx.fill();

                ctx.save();
                ctx.rotate(-Math.PI / 4);
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 7.5;
                ctx.beginPath();
                ctx.ellipse(0, 0, 48, 22, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 3.5;
                ctx.stroke();
                ctx.restore();

                const rCore = 30;
                const coreGrad = ctx.createRadialGradient(-8, -8, 2, 0, 0, rCore);
                coreGrad.addColorStop(0, '#ffffff');
                coreGrad.addColorStop(0.35, '#38bdf8');
                coreGrad.addColorStop(0.7, '#7e22ce');
                coreGrad.addColorStop(1, '#1e1b4b');

                ctx.fillStyle = coreGrad;
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const a = (i * Math.PI) / 4 - Math.PI / 8;
                    const x = Math.cos(a) * rCore;
                    const y = Math.sin(a) * rCore;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();

                const facetColors = [
                    'rgba(244, 63, 94, 0.55)',
                    'rgba(250, 204, 21, 0.55)',
                    'rgba(74, 222, 128, 0.55)',
                    'rgba(56, 189, 248, 0.6)',
                    'rgba(192, 132, 252, 0.6)',
                    'rgba(244, 114, 182, 0.6)',
                    'rgba(56, 189, 248, 0.45)',
                    'rgba(255, 255, 255, 0.45)'
                ];
                for (let i = 0; i < 8; i++) {
                    const a1 = (i * Math.PI) / 4 - Math.PI / 8;
                    const a2 = a1 + Math.PI / 4;
                    ctx.fillStyle = facetColors[i];
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(a1) * rCore, Math.sin(a1) * rCore);
                    ctx.lineTo(Math.cos(a2) * rCore, Math.sin(a2) * rCore);
                    ctx.closePath();
                    ctx.fill();
                }

                ctx.strokeStyle = '#e0f2fe';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const a = (i * Math.PI) / 4 - Math.PI / 8;
                    const x = Math.cos(a) * rCore;
                    const y = Math.sin(a) * rCore;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();

                ctx.save();
                ctx.rotate(Math.PI / 4);
                const ringGrad = ctx.createLinearGradient(-48, -22, 48, 22);
                ringGrad.addColorStop(0, '#fef08a');
                ringGrad.addColorStop(0.5, '#f59e0b');
                ringGrad.addColorStop(1, '#fef08a');
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 8;
                ctx.beginPath();
                ctx.ellipse(0, 0, 48, 22, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.strokeStyle = ringGrad;
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.restore();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const r = i % 2 === 0 ? 18 : 6;
                    const a = (i * Math.PI) / 4;
                    const x = Math.cos(a) * r;
                    const y = Math.sin(a) * r;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();

                const sparks = [
                    { x: -34, y: -34, c: '#fb7185' },
                    { x: 34, y: -34, c: '#38bdf8' },
                    { x: 34, y: 34, c: '#4ade80' },
                    { x: -34, y: 34, c: '#facc15' }
                ];
                sparks.forEach(sp => {
                    ctx.fillStyle = sp.c;
                    ctx.beginPath();
                    ctx.arc(sp.x, sp.y, 5.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(sp.x, sp.y, 2.3, 0, Math.PI * 2);
                    ctx.fill();
                });

                ctx.restore();
            });

            // PRZESZKODA 1, 2 & 3: LÓD (3, 2 I 1 WARSTWA)
            [3, 2, 1].forEach(hp => {
                SPRITE_CACHE[`obstacle_ice_${hp}`] = createOffscreenSprite(S, (ctx) => {
                    ctx.save();
                    const alphaBg = hp === 3 ? 0.62 : (hp === 2 ? 0.44 : 0.28);
                    const g = ctx.createLinearGradient(0, 0, S, S);
                    if (hp === 3) {
                        g.addColorStop(0, `rgba(255, 255, 255, ${alphaBg + 0.22})`);
                        g.addColorStop(0.45, `rgba(125, 211, 252, ${alphaBg + 0.08})`);
                        g.addColorStop(1, `rgba(14, 165, 233, ${alphaBg + 0.14})`);
                    } else {
                        g.addColorStop(0, `rgba(240, 249, 255, ${alphaBg + 0.20})`);
                        g.addColorStop(0.5, `rgba(125, 211, 252, ${alphaBg})`);
                        g.addColorStop(1, `rgba(56, 189, 248, ${alphaBg + 0.12})`);
                    }
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.roundRect(6, 6, S - 12, S - 12, 20);
                    ctx.fill();

                    ctx.strokeStyle = hp === 3 ? '#ffffff' : (hp === 2 ? '#f0f9ff' : '#e0f2fe');
                    ctx.lineWidth = hp === 3 ? 8.5 : (hp === 2 ? 6.5 : 4.5);
                    ctx.stroke();

                    ctx.strokeStyle = 'rgba(2, 132, 199, 0.55)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.roundRect(5, 5, S - 10, S - 10, 21);
                    ctx.stroke();

                    if (hp === 3) {
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
                        ctx.lineWidth = 3.5;
                        ctx.beginPath();
                        ctx.roundRect(16, 16, S - 32, S - 32, 14);
                        ctx.stroke();

                        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
                        [[10, 10, 38, 10, 10, 38], [S - 10, 10, S - 38, 10, S - 10, 38],
                         [10, S - 10, 38, S - 10, 10, S - 38], [S - 10, S - 10, S - 38, S - 10, S - 10, S - 38]]
                            .forEach(([x1, y1, x2, y2, x3, y3]) => {
                                ctx.beginPath();
                                ctx.moveTo(x1, y1);
                                ctx.lineTo(x2, y2);
                                ctx.lineTo(x3, y3);
                                ctx.closePath();
                                ctx.fill();
                            });
                    } else {
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
                        ctx.beginPath();
                        ctx.moveTo(S - 10, S - 36);
                        ctx.lineTo(S - 10, S - 10);
                        ctx.lineTo(S - 36, S - 10);
                        ctx.closePath();
                        ctx.fill();
                    }

                    ctx.save();
                    ctx.translate(64, 64);
                    ctx.strokeStyle = hp === 3 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.65)';
                    ctx.lineWidth = hp === 3 ? 3.5 : 2.5;
                    ctx.lineCap = 'round';
                    for (let i = 0; i < 3; i++) {
                        ctx.rotate(Math.PI / 3);
                        ctx.beginPath();
                        ctx.moveTo(0, -24);
                        ctx.lineTo(0, 24);
                        ctx.moveTo(-6, -16);
                        ctx.lineTo(0, -10);
                        ctx.lineTo(6, -16);
                        ctx.moveTo(-6, 16);
                        ctx.lineTo(0, 10);
                        ctx.lineTo(6, 16);
                        ctx.stroke();
                    }
                    ctx.restore();

                    ctx.fillStyle = hp === 3 ? 'rgba(255, 255, 255, 0.52)' : 'rgba(255, 255, 255, 0.40)';
                    ctx.beginPath();
                    ctx.moveTo(18, 14);
                    ctx.lineTo(56, 14);
                    ctx.lineTo(14, 56);
                    ctx.lineTo(14, 18);
                    ctx.closePath();
                    ctx.fill();

                    if (hp === 1) {
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(22, 26);
                        ctx.lineTo(58, 52);
                        ctx.lineTo(96, 36);
                        ctx.moveTo(58, 52);
                        ctx.lineTo(44, 96);
                        ctx.moveTo(58, 52);
                        ctx.lineTo(104, 88);
                        ctx.stroke();
                    }
                    ctx.restore();
                });
            });

            // PRZESZKODA 3: MAGICZNY MECH
            SPRITE_CACHE['obstacle_moss'] = createOffscreenSprite(S, (ctx) => {
                ctx.save();
                const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
                g.addColorStop(0, 'rgba(34, 197, 94, 0.58)');
                g.addColorStop(0.7, 'rgba(21, 128, 61, 0.72)');
                g.addColorStop(1, 'rgba(20, 83, 45, 0.85)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.roundRect(6, 6, S - 12, S - 12, 22);
                ctx.fill();

                ctx.strokeStyle = 'rgba(134, 239, 172, 0.72)';
                ctx.lineWidth = 4;
                ctx.stroke();

                ctx.strokeStyle = 'rgba(22, 101, 52, 0.85)';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.moveTo(16, 104);
                ctx.quadraticCurveTo(46, 66, 92, 34);
                ctx.moveTo(28, 28);
                ctx.quadraticCurveTo(66, 56, 108, 96);
                ctx.stroke();

                ctx.fillStyle = 'rgba(74, 222, 128, 0.78)';
                [[28, 34], [96, 30], [32, 94], [94, 92], [64, 24], [64, 102]].forEach(([lx, ly]) => {
                    ctx.beginPath();
                    ctx.ellipse(lx, ly, 11, 6, lx * 0.1, 0, Math.PI * 2);
                    ctx.fill();
                });

                ctx.fillStyle = '#fef08a';
                [[40, 48], [84, 54], [52, 86], [78, 78], [62, 42]].forEach(([sx, sy]) => {
                    ctx.beginPath();
                    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                });
                ctx.restore();
            });

            // PRZESZKODA 4, 5 & 6: RUNICZNY GŁAZ (3, 2 I 1 HP)
            [3, 2, 1].forEach(hp => {
                SPRITE_CACHE[`obstacle_stone_${hp}`] = createOffscreenSprite(S, (ctx) => {
                    ctx.save();

                    ctx.fillStyle = hp === 3 ? '#78350f' : '#57534e';
                    ctx.beginPath();
                    ctx.roundRect(7, 12, S - 14, S - 16, 18);
                    ctx.fill();

                    const bodyGrad = ctx.createLinearGradient(8, 8, S - 8, S - 8);
                    if (hp === 3) {
                        bodyGrad.addColorStop(0, '#fffbeb');
                        bodyGrad.addColorStop(0.35, '#e7e5e4');
                        bodyGrad.addColorStop(1, '#a8a29e');
                    } else if (hp === 2) {
                        bodyGrad.addColorStop(0, '#f5f5f4');
                        bodyGrad.addColorStop(0.45, '#d6d3d1');
                        bodyGrad.addColorStop(1, '#78716c');
                    } else {
                        bodyGrad.addColorStop(0, '#e7e5e4');
                        bodyGrad.addColorStop(0.5, '#a8a29e');
                        bodyGrad.addColorStop(1, '#57534e');
                    }
                    ctx.fillStyle = bodyGrad;
                    ctx.beginPath();
                    ctx.roundRect(7, 6, S - 14, S - 18, 16);
                    ctx.fill();

                    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
                    ctx.beginPath();
                    ctx.moveTo(20, 8);
                    ctx.lineTo(S - 20, 8);
                    ctx.lineTo(S - 28, 18);
                    ctx.lineTo(28, 18);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = 'rgba(87, 83, 78, 0.35)';
                    ctx.beginPath();
                    ctx.moveTo(20, S - 14);
                    ctx.lineTo(S - 20, S - 14);
                    ctx.lineTo(S - 28, S - 24);
                    ctx.lineTo(28, S - 24);
                    ctx.closePath();
                    ctx.fill();

                    const innerGrad = ctx.createLinearGradient(20, 20, S - 20, S - 20);
                    innerGrad.addColorStop(0, hp === 3 ? '#d6d3d1' : '#a8a29e');
                    innerGrad.addColorStop(1, hp === 3 ? '#f5f5f4' : '#e7e5e4');
                    ctx.fillStyle = innerGrad;
                    ctx.beginPath();
                    ctx.roundRect(20, 20, S - 40, S - 44, 10);
                    ctx.fill();
                    ctx.strokeStyle = hp === 3 ? 'rgba(217, 119, 6, 0.55)' : 'rgba(120, 113, 108, 0.45)';
                    ctx.lineWidth = 2.5;
                    ctx.stroke();

                    ctx.strokeStyle = hp === 3 ? '#d97706' : (hp === 2 ? '#a8a29e' : '#78716c');
                    ctx.lineWidth = hp === 3 ? 5 : 4;
                    ctx.beginPath();
                    ctx.roundRect(7, 6, S - 14, S - 18, 16);
                    ctx.stroke();

                    if (hp === 3) {
                        const corners = [
                            [10, 9, 1, 1],
                            [S - 10, 9, -1, 1],
                            [10, S - 15, 1, -1],
                            [S - 10, S - 15, -1, -1]
                        ];
                        corners.forEach(([x, y, dx, dy]) => {
                            ctx.fillStyle = '#facc15';
                            ctx.beginPath();
                            ctx.moveTo(x, y);
                            ctx.lineTo(x + dx * 22, y);
                            ctx.lineTo(x + dx * 16, y + dy * 8);
                            ctx.lineTo(x + dx * 8, y + dy * 8);
                            ctx.lineTo(x + dx * 8, y + dy * 16);
                            ctx.lineTo(x, y + dy * 22);
                            ctx.closePath();
                            ctx.fill();
                            ctx.strokeStyle = '#92400e';
                            ctx.lineWidth = 1.5;
                            ctx.stroke();

                            ctx.fillStyle = '#fef9c3';
                            ctx.beginPath();
                            ctx.arc(x + dx * 6, y + dy * 6, 2.5, 0, Math.PI * 2);
                            ctx.fill();
                        });
                    }

                    if (hp >= 2) {
                        const aura = ctx.createRadialGradient(64, 62, 4, 64, 62, 34);
                        if (hp === 3) {
                            aura.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
                            aura.addColorStop(0.55, 'rgba(250, 204, 21, 0.35)');
                            aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
                        } else {
                            aura.addColorStop(0, 'rgba(14, 165, 233, 0.35)');
                            aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
                        }
                        ctx.fillStyle = aura;
                        ctx.beginPath();
                        ctx.arc(64, 62, 34, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    const drawRunePath = () => {
                        ctx.beginPath();
                        ctx.moveTo(64, 30);
                        ctx.lineTo(64, 92);
                        ctx.moveTo(42, 52);
                        ctx.lineTo(64, 34);
                        ctx.lineTo(86, 52);
                        ctx.moveTo(46, 76);
                        ctx.lineTo(82, 60);
                    };

                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.strokeStyle = hp === 3 ? '#0369a1' : '#57534e';
                    ctx.lineWidth = 8;
                    drawRunePath();
                    ctx.stroke();

                    ctx.strokeStyle = hp === 3 ? '#38bdf8' : (hp === 2 ? '#0ea5e9' : 'rgba(14, 165, 233, 0.55)');
                    ctx.lineWidth = hp === 3 ? 4.5 : 3.5;
                    drawRunePath();
                    ctx.stroke();

                    if (hp === 2) {
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                        ctx.lineWidth = 4;
                        ctx.beginPath();
                        ctx.moveTo(18, 30);
                        ctx.lineTo(44, 52);
                        ctx.lineTo(36, 80);
                        ctx.stroke();

                        ctx.strokeStyle = '#57534e';
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(17, 29);
                        ctx.lineTo(43, 51);
                        ctx.lineTo(35, 79);
                        ctx.stroke();
                    }

                    if (hp === 1) {
                        const cracks = [
                            [[14, 28], [46, 54], [64, 58], [108, 40]],
                            [[64, 58], [52, 86], [34, 108]],
                            [[64, 58], [88, 78], [106, 98]],
                            [[82, 14], [74, 38]]
                        ];
                        cracks.forEach(pts => {
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                            ctx.lineWidth = 5.5;
                            ctx.beginPath();
                            pts.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x + 1.5, y + 1.5) : ctx.lineTo(x + 1.5, y + 1.5));
                            ctx.stroke();

                            ctx.strokeStyle = '#44403c';
                            ctx.lineWidth = 3.8;
                            ctx.beginPath();
                            pts.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
                            ctx.stroke();
                        });
                    }

                    ctx.restore();
                });
            });

            // PRZESZKODA 7: KRYSZTAŁOWY REZONATOR (2 HP -> 1 HP)
            [2, 1].forEach(hp => {
                SPRITE_CACHE[`obstacle_resonator_${hp}`] = createOffscreenSprite(S, (ctx, cx, cy) => {
                    ctx.save();
                    ctx.translate(cx, cy);

                    const isCritical = hp === 1;

                    ctx.fillStyle = isCritical ? '#7f1d1d' : '#57534e';
                    ctx.beginPath();
                    ctx.roundRect(-55, -51, 110, 108, 22);
                    ctx.fill();

                    const baseGrad = ctx.createLinearGradient(-54, -54, 54, 54);
                    if (isCritical) {
                        baseGrad.addColorStop(0, '#ffe4e6');
                        baseGrad.addColorStop(0.5, '#fecdd3');
                        baseGrad.addColorStop(1, '#fda4af');
                    } else {
                        baseGrad.addColorStop(0, '#ffffff');
                        baseGrad.addColorStop(0.5, '#e7e5e4');
                        baseGrad.addColorStop(1, '#a8a29e');
                    }
                    ctx.fillStyle = baseGrad;
                    ctx.beginPath();
                    ctx.roundRect(-55, -55, 110, 106, 20);
                    ctx.fill();

                    ctx.strokeStyle = isCritical ? '#e11d48' : '#b45309';
                    ctx.lineWidth = 4.5;
                    ctx.stroke();

                    const spikeLen = isCritical ? 58 : 49;
                    const spikeBase = isCritical ? 30 : 28;
                    const spikeHalfW = isCritical ? 11 : 9;

                    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ang => {
                        ctx.save();
                        ctx.rotate(ang);

                        ctx.fillStyle = isCritical ? '#9f1239' : '#92400e';
                        ctx.beginPath();
                        ctx.roundRect(-13, -46, 26, 18, 5);
                        ctx.fill();

                        const spGrad = ctx.createLinearGradient(-spikeHalfW, -spikeLen, spikeHalfW, -spikeBase);
                        if (isCritical) {
                            spGrad.addColorStop(0, '#fef08a');
                            spGrad.addColorStop(0.45, '#f43f5e');
                            spGrad.addColorStop(1, '#9f1239');
                        } else {
                            spGrad.addColorStop(0, '#e0f2fe');
                            spGrad.addColorStop(0.5, '#38bdf8');
                            spGrad.addColorStop(1, '#0369a1');
                        }
                        ctx.fillStyle = spGrad;
                        ctx.beginPath();
                        ctx.moveTo(0, -spikeLen);
                        ctx.lineTo(spikeHalfW, -spikeBase);
                        ctx.lineTo(-spikeHalfW, -spikeBase);
                        ctx.closePath();
                        ctx.fill();

                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 1.8;
                        ctx.stroke();
                        ctx.restore();
                    });

                    [[-38, -38], [38, -38], [-38, 34], [38, 34]].forEach(([bx, by]) => {
                        ctx.fillStyle = isCritical ? '#be123c' : '#78716c';
                        ctx.beginPath();
                        ctx.roundRect(bx - 12, by - 12, 24, 24, 7);
                        ctx.fill();

                        ctx.fillStyle = isCritical ? '#fde047' : '#facc15';
                        ctx.beginPath();
                        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = '#451a03';
                        ctx.lineWidth = 1.5;
                        ctx.stroke();
                    });

                    ctx.fillStyle = isCritical ? '#4c0519' : '#1e293b';
                    ctx.beginPath();
                    ctx.arc(0, -2, 27, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = isCritical ? '#fb7185' : '#f59e0b';
                    ctx.lineWidth = 3.5;
                    ctx.stroke();

                    const coreGlow = ctx.createRadialGradient(0, -2, 2, 0, -2, 25);
                    if (isCritical) {
                        coreGlow.addColorStop(0, '#ffffff');
                        coreGlow.addColorStop(0.45, '#fde047');
                        coreGlow.addColorStop(0.85, '#f43f5e');
                        coreGlow.addColorStop(1, 'rgba(159, 18, 57, 0)');
                    } else {
                        coreGlow.addColorStop(0, '#ffffff');
                        coreGlow.addColorStop(0.5, '#38bdf8');
                        coreGlow.addColorStop(1, 'rgba(2, 132, 199, 0)');
                    }
                    ctx.fillStyle = coreGlow;
                    ctx.beginPath();
                    ctx.arc(0, -2, 25, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.strokeStyle = isCritical ? '#fff1f2' : '#e0f2fe';
                    ctx.lineWidth = 3;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(0, -14);
                    ctx.lineTo(0, 10);
                    ctx.moveTo(-12, -2);
                    ctx.lineTo(12, -2);
                    ctx.stroke();

                    if (isCritical) {
                        ctx.strokeStyle = '#881337';
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(-44, -14);
                        ctx.lineTo(-24, -8);
                        ctx.moveTo(44, 10);
                        ctx.lineTo(24, 4);
                        ctx.moveTo(-12, 42);
                        ctx.lineTo(-6, 23);
                        ctx.stroke();
                    }

                    ctx.restore();
                });
            });

            // PRZESZKODA 6: IKONA BOSSA DO HUD CELÓW
            SPRITE_CACHE['obstacle_boss'] = createOffscreenSprite(S, (ctx, cx, cy, sz) => {
                ctx.save();
                ctx.translate(cx, cy);

                const aura = ctx.createRadialGradient(0, 0, 14, 0, 0, 58);
                aura.addColorStop(0, 'rgba(244, 63, 94, 0.65)');
                aura.addColorStop(0.65, 'rgba(126, 34, 206, 0.35)');
                aura.addColorStop(1, 'rgba(9, 6, 26, 0)');
                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(0, 0, 58, 0, Math.PI * 2);
                ctx.fill();

                const spikeGrad = ctx.createLinearGradient(-48, -48, 48, 48);
                spikeGrad.addColorStop(0, '#fef08a');
                spikeGrad.addColorStop(0.5, '#f59e0b');
                spikeGrad.addColorStop(1, '#92400e');
                ctx.fillStyle = spikeGrad;
                ctx.beginPath();
                for (let i = 0; i < 16; i++) {
                    const r = i % 2 === 0 ? 54 : 40;
                    const a = (i * Math.PI) / 8 - Math.PI / 2;
                    const x = Math.cos(a) * r;
                    const y = Math.sin(a) * r;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#451a03';
                ctx.lineWidth = 2.5;
                ctx.stroke();

                const shieldGrad = ctx.createRadialGradient(-8, -10, 4, 0, 0, 40);
                shieldGrad.addColorStop(0, '#4c1d95');
                shieldGrad.addColorStop(0.55, '#1e1b4b');
                shieldGrad.addColorStop(1, '#09061a');
                ctx.fillStyle = shieldGrad;
                ctx.beginPath();
                ctx.arc(0, 0, 39, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 3;
                ctx.stroke();

                const eyeGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
                eyeGrad.addColorStop(0, '#fef08a');
                eyeGrad.addColorStop(0.45, '#f97316');
                eyeGrad.addColorStop(0.85, '#dc2626');
                eyeGrad.addColorStop(1, '#7f1d1d');

                ctx.fillStyle = eyeGrad;
                ctx.beginPath();
                ctx.moveTo(-29, 0);
                ctx.quadraticCurveTo(0, -24, 29, 0);
                ctx.quadraticCurveTo(0, 24, -29, 0);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 2.5;
                ctx.stroke();

                ctx.fillStyle = '#09061a';
                ctx.beginPath();
                ctx.moveTo(0, -15);
                ctx.quadraticCurveTo(7.5, 0, 0, 15);
                ctx.quadraticCurveTo(-7.5, 0, 0, -15);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
                ctx.beginPath();
                ctx.ellipse(-7, -5, 4.5, 2.5, -0.4, 0, Math.PI * 2);
                ctx.fill();

                ctx.restore();
            });

            // Install PNG overrides asynchronously; Canvas fallbacks are ready now.
            return loadPngPowerSprites(S);
        }
function buildCampaignSprites(){
const paint=(name,fn)=>SPRITE_CACHE[name]=createOffscreenSprite(128,(ctx,cx,cy)=>{ctx.translate(cx,cy);fn(ctx);});
paint('item_key',ctx=>{ctx.strokeStyle='#78350f';ctx.lineWidth=15;ctx.lineCap='round';ctx.beginPath();ctx.arc(-17,-18,20,0,Math.PI*2);ctx.moveTo(-2,-3);ctx.lineTo(39,38);ctx.lineTo(47,30);ctx.moveTo(27,26);ctx.lineTo(36,17);ctx.stroke();ctx.strokeStyle='#fde047';ctx.lineWidth=9;ctx.stroke();});
paint('item_exit',ctx=>{ctx.fillStyle='#713f12';ctx.beginPath();ctx.roundRect(-42,-42,84,84,18);ctx.fill();ctx.strokeStyle='#fde047';ctx.lineWidth=7;ctx.stroke();ctx.fillStyle='#fef3c7';ctx.beginPath();ctx.moveTo(-24,-5);ctx.lineTo(24,-5);ctx.lineTo(0,29);ctx.closePath();ctx.fill();});
paint('obstacle_curse',ctx=>{ctx.strokeStyle='#d8b4fe';ctx.lineWidth=5;ctx.fillStyle='rgba(76,29,149,.38)';ctx.beginPath();ctx.roundRect(-49,-49,98,98,19);ctx.fill();ctx.stroke();for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(-40,-39);ctx.quadraticCurveTo(-3,-8,24,-43);ctx.stroke();}});
for(const [name,color,mark] of [['enemy_guard','#b45309','K'],['enemy_mage','#581c87','C']])paint(name,ctx=>{const g=ctx.createRadialGradient(-10,-20,4,0,0,55);g.addColorStop(0,'#fef3c7');g.addColorStop(.4,color);g.addColorStop(1,'#111827');ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(-48,-50,96,100,24);ctx.fill();ctx.strokeStyle='#fde047';ctx.lineWidth=5;ctx.stroke();ctx.font='900 48px Inter,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff7ed';ctx.fillText(mark,0,0);});}
