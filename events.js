// =====================================================================
        // WYDARZENIE 1: PRÓBA ŻYWIOŁÓW (5 ETAPÓW x 6 ZADAŃ = 30 ZADAŃ, 6 DNI)
        // WYDARZENIE 2: KRONIKA 7 DNI (6 ETAPÓW x 6 ZADAŃ = 36 ZADAŃ, 7 DNI, CO DZIEŃ +1 ETAP)
        // =====================================================================
        const EVENT_CONFIG = {
            id: 'trial_of_elements_v1',
            name: 'Próba Żywiołów',
            subtitle: '5 etapów • odblokowanie po ukończeniu poprzedniego',
            unlockMode: 'sequential',
            durationDays: 6,
            maxPoints: 600,
            milestones: [
                { id: 'ms_1', pts: 50,  icon: '🪙', label: '+150 Run',       rewards: { coins: 150 } },
                { id: 'ms_2', pts: 120, icon: '⚡', label: '1⚡ 1🌀',         rewards: { hammer: 1, shuffle: 1 } },
                { id: 'ms_3', pts: 210, icon: '🪙', label: '+300 Run',       rewards: { coins: 300 } },
                { id: 'ms_4', pts: 320, icon: '⇄',  label: '2⚡ 2⇄',         rewards: { hammer: 2, swap: 2 } },
                { id: 'ms_5', pts: 450, icon: '🎁', label: '+450 & 2🌀',     rewards: { coins: 450, shuffle: 2 } },
                { id: 'ms_6', pts: 600, icon: '👑', label: 'Skarb Arcymaga', rewards: { coins: 900, hammer: 3, swap: 3, shuffle: 3 } }
            ],
            stages: [
                {
                    stage: 1,
                    tasks: [
                        { id: 's1_t1', title: 'Zbierz 25 klejnotów Ognia',            stat: 'elem_fire',      target: 25,  pts: 10, reward: { coins: 40 } },
                        { id: 's1_t2', title: 'Zbierz 25 klejnotów Wody',             stat: 'elem_water',     target: 25,  pts: 10, reward: { coins: 40 } },
                        { id: 's1_t3', title: 'Użyj 2 Rakiet kierunkowych',           stat: 'power_rocket',   target: 2,   pts: 10, reward: { coins: 50 } },
                        { id: 's1_t4', title: 'Rozbij 10 pól Lodu',                   stat: 'obs_ice',        target: 10,  pts: 10, reward: { coins: 50 } },
                        { id: 's1_t5', title: 'Ukończ 1 poziom',                      stat: 'levels_won',     target: 1,   pts: 10, reward: { shuffle: 1 } },
                        { id: 's1_t6', title: 'Zdobądź 2 Gwiazdki',                   stat: 'stars_earned',   target: 2,   pts: 10, reward: { coins: 60 } }
                    ]
                },
                {
                    stage: 2,
                    tasks: [
                        { id: 's2_t1', title: 'Zbierz 40 klejnotów Natury',           stat: 'elem_nature',    target: 40,  pts: 15, reward: { coins: 60 } },
                        { id: 's2_t2', title: 'Zbierz 40 klejnotów Błyskawicy',       stat: 'elem_lightning', target: 40,  pts: 15, reward: { coins: 60 } },
                        { id: 's2_t3', title: 'Odpal 2 Runiczne Bomby',               stat: 'power_bomb',     target: 2,   pts: 15, reward: { coins: 70 } },
                        { id: 's2_t4', title: 'Oczyść 15 pól Magicznego Mchu',        stat: 'obs_moss',       target: 15,  pts: 15, reward: { coins: 70 } },
                        { id: 's2_t5', title: 'Zdobądź łącznie 200 Złotych Run',      stat: 'coins_earned',   target: 200, pts: 15, reward: { hammer: 1 } },
                        { id: 's2_t6', title: 'Użyj 1 Boostera na planszy',           stat: 'boosters_used',  target: 1,   pts: 15, reward: { coins: 80 } }
                    ]
                },
                {
                    stage: 3,
                    tasks: [
                        { id: 's3_t1', title: 'Zbierz 60 klejnotów Eteru',            stat: 'elem_ether',     target: 60,  pts: 20, reward: { coins: 80 } },
                        { id: 's3_t2', title: 'Wypuść 3 Astralne Śmigiełka',          stat: 'power_wisp',     target: 3,   pts: 20, reward: { coins: 90 } },
                        { id: 's3_t3', title: 'Zniszcz łącznie 25 przeszkód',         stat: 'obs_any',        target: 25,  pts: 20, reward: { coins: 90 } },
                        { id: 's3_t4', title: 'Wydaj 150 Złotych Run',                stat: 'coins_spent',    target: 150, pts: 20, reward: { swap: 1 } },
                        { id: 's3_t5', title: 'Wydaj 2 Gwiazdki na odbudowę',         stat: 'stars_spent',    target: 2,   pts: 20, reward: { coins: 100 } },
                        { id: 's3_t6', title: 'Ukończ 3 poziomy',                     stat: 'levels_won',     target: 3,   pts: 20, reward: { coins: 110 } }
                    ]
                },
                {
                    stage: 4,
                    tasks: [
                        { id: 's4_t1', title: 'Zbierz łącznie 300 dowolnych żywiołów', stat: 'elem_any',      target: 300, pts: 25, reward: { coins: 110 } },
                        { id: 's4_t2', title: 'Odpal 2 Pryzmatyczne Sfery',            stat: 'power_orb',     target: 2,   pts: 25, reward: { hammer: 1 } },
                        { id: 's4_t3', title: 'Użyj łącznie 12 dowolnych Powerów',     stat: 'power_any',     target: 12,  pts: 25, reward: { coins: 120 } },
                        { id: 's4_t4', title: 'Rozbij 10 Runicznych Głazów',           stat: 'obs_stone',     target: 10,  pts: 25, reward: { coins: 120 } },
                        { id: 's4_t5', title: 'Otwórz 1 Skrzynię w Sklepie',           stat: 'chests_opened', target: 1,   pts: 25, reward: { shuffle: 1 } },
                        { id: 's4_t6', title: 'Zdobądź łącznie 8 Gwiazdek',            stat: 'stars_earned',  target: 8,   pts: 25, reward: { coins: 140 } }
                    ]
                },
                {
                    stage: 5,
                    tasks: [
                        { id: 's5_t1', title: 'Zbierz łącznie 600 dowolnych żywiołów', stat: 'elem_any',      target: 600, pts: 30, reward: { coins: 160 } },
                        { id: 's5_t2', title: 'Wykonaj 3 Fuzje dwóch Powerów',         stat: 'power_combo',   target: 3,   pts: 30, reward: { swap: 1 } },
                        { id: 's5_t3', title: 'Użyj łącznie 22 dowolnych Powerów',     stat: 'power_any',     target: 22,  pts: 30, reward: { hammer: 1 } },
                        { id: 's5_t4', title: 'Zdobądź łącznie 750 Złotych Run',       stat: 'coins_earned',  target: 750, pts: 30, reward: { coins: 180 } },
                        { id: 's5_t5', title: 'Wydaj łącznie 400 Złotych Run',         stat: 'coins_spent',   target: 400, pts: 30, reward: { shuffle: 2 } },
                        { id: 's5_t6', title: 'Ukończ łącznie 6 poziomów',             stat: 'levels_won',    target: 6,   pts: 30, reward: { coins: 250 } }
                    ]
                }
            ]
        };

        const EVENT_DAILY_CONFIG = {
            id: 'chronicle_7days_v1',
            name: 'Kronika 7 Dni',
            subtitle: '6 dni zadań • codziennie odblokowuje się nowy dzień',
            unlockMode: 'daily',
            durationDays: 7,
            maxPoints: 720,
            milestones: [
                { id: 'dms_1', pts: 60,  icon: '🪙', label: '+150 Run',        rewards: { coins: 150 } },
                { id: 'dms_2', pts: 150, icon: '🌀', label: '2🌀',             rewards: { shuffle: 2 } },
                { id: 'dms_3', pts: 270, icon: '🪙', label: '+350 Run',        rewards: { coins: 350 } },
                { id: 'dms_4', pts: 410, icon: '⚡', label: '2⚡ 2⇄',          rewards: { hammer: 2, swap: 2 } },
                { id: 'dms_5', pts: 560, icon: '🎁', label: '+500 & 2⚡',      rewards: { coins: 500, hammer: 2 } },
                { id: 'dms_6', pts: 720, icon: '👑', label: 'Skarb Kroniki',   rewards: { coins: 1100, hammer: 3, swap: 3, shuffle: 3 } }
            ],
            stages: [
                {
                    stage: 1,
                    tasks: [
                        { id: 'd1_t1', title: 'Zbierz 30 klejnotów Wody',              stat: 'elem_water',     target: 30,  pts: 10, reward: { coins: 40 } },
                        { id: 'd1_t2', title: 'Zbierz 30 klejnotów Natury',            stat: 'elem_nature',    target: 30,  pts: 10, reward: { coins: 40 } },
                        { id: 'd1_t3', title: 'Użyj 2 Rakiet kierunkowych',            stat: 'power_rocket',   target: 2,   pts: 10, reward: { coins: 50 } },
                        { id: 'd1_t4', title: 'Ukończ 1 poziom',                       stat: 'levels_won',     target: 1,   pts: 10, reward: { coins: 50 } },
                        { id: 'd1_t5', title: 'Zdobądź 2 Gwiazdki',                    stat: 'stars_earned',   target: 2,   pts: 10, reward: { shuffle: 1 } },
                        { id: 'd1_t6', title: 'Zdobądź 150 Złotych Run',               stat: 'coins_earned',   target: 150, pts: 10, reward: { coins: 60 } }
                    ]
                },
                {
                    stage: 2,
                    tasks: [
                        { id: 'd2_t1', title: 'Zbierz 45 klejnotów Ognia',             stat: 'elem_fire',      target: 45,  pts: 15, reward: { coins: 60 } },
                        { id: 'd2_t2', title: 'Zbierz 45 klejnotów Eteru',             stat: 'elem_ether',     target: 45,  pts: 15, reward: { coins: 60 } },
                        { id: 'd2_t3', title: 'Rozbij 15 pól Lodu',                    stat: 'obs_ice',        target: 15,  pts: 15, reward: { coins: 70 } },
                        { id: 'd2_t4', title: 'Odpal 2 Runiczne Bomby',                stat: 'power_bomb',     target: 2,   pts: 15, reward: { hammer: 1 } },
                        { id: 'd2_t5', title: 'Użyj 1 Boostera na planszy',            stat: 'boosters_used',  target: 1,   pts: 15, reward: { coins: 70 } },
                        { id: 'd2_t6', title: 'Ukończ 2 poziomy',                      stat: 'levels_won',     target: 2,   pts: 15, reward: { coins: 80 } }
                    ]
                },
                {
                    stage: 3,
                    tasks: [
                        { id: 'd3_t1', title: 'Zbierz 60 klejnotów Błyskawicy',        stat: 'elem_lightning', target: 60,  pts: 20, reward: { coins: 80 } },
                        { id: 'd3_t2', title: 'Oczyść 18 pól Magicznego Mchu',         stat: 'obs_moss',       target: 18,  pts: 20, reward: { coins: 90 } },
                        { id: 'd3_t3', title: 'Wypuść 3 Astralne Śmigiełka',           stat: 'power_wisp',     target: 3,   pts: 20, reward: { swap: 1 } },
                        { id: 'd3_t4', title: 'Wydaj 150 Złotych Run',                 stat: 'coins_spent',    target: 150, pts: 20, reward: { coins: 90 } },
                        { id: 'd3_t5', title: 'Zdobądź łącznie 6 Gwiazdek',            stat: 'stars_earned',   target: 6,   pts: 20, reward: { coins: 100 } },
                        { id: 'd3_t6', title: 'Zbierz łącznie 250 dowolnych żywiołów', stat: 'elem_any',       target: 250, pts: 20, reward: { coins: 100 } }
                    ]
                },
                {
                    stage: 4,
                    tasks: [
                        { id: 'd4_t1', title: 'Rozbij 12 Runicznych Głazów',           stat: 'obs_stone',      target: 12,  pts: 20, reward: { coins: 100 } },
                        { id: 'd4_t2', title: 'Odpal 2 Pryzmatyczne Sfery',            stat: 'power_orb',      target: 2,   pts: 20, reward: { hammer: 1 } },
                        { id: 'd4_t3', title: 'Użyj łącznie 12 dowolnych Powerów',     stat: 'power_any',      target: 12,  pts: 20, reward: { coins: 110 } },
                        { id: 'd4_t4', title: 'Wydaj 3 Gwiazdki na odbudowę',          stat: 'stars_spent',    target: 3,   pts: 20, reward: { shuffle: 1 } },
                        { id: 'd4_t5', title: 'Otwórz 1 Skrzynię w Sklepie',           stat: 'chests_opened',  target: 1,   pts: 20, reward: { coins: 120 } },
                        { id: 'd4_t6', title: 'Ukończ łącznie 4 poziomy',              stat: 'levels_won',     target: 4,   pts: 20, reward: { coins: 120 } }
                    ]
                },
                {
                    stage: 5,
                    tasks: [
                        { id: 'd5_t1', title: 'Zbierz łącznie 480 dowolnych żywiołów', stat: 'elem_any',       target: 480, pts: 25, reward: { coins: 130 } },
                        { id: 'd5_t2', title: 'Zniszcz łącznie 45 przeszkód',          stat: 'obs_any',        target: 45,  pts: 25, reward: { coins: 140 } },
                        { id: 'd5_t3', title: 'Wykonaj 2 Fuzje dwóch Powerów',         stat: 'power_combo',    target: 2,   pts: 25, reward: { swap: 1 } },
                        { id: 'd5_t4', title: 'Zdobądź łącznie 600 Złotych Run',       stat: 'coins_earned',   target: 600, pts: 25, reward: { coins: 150 } },
                        { id: 'd5_t5', title: 'Użyj 3 Boosterów na planszy',           stat: 'boosters_used',  target: 3,   pts: 25, reward: { hammer: 1 } },
                        { id: 'd5_t6', title: 'Zdobądź łącznie 10 Gwiazdek',           stat: 'stars_earned',   target: 10,  pts: 25, reward: { coins: 160 } }
                    ]
                },
                {
                    stage: 6,
                    tasks: [
                        { id: 'd6_t1', title: 'Zbierz łącznie 750 dowolnych żywiołów', stat: 'elem_any',       target: 750, pts: 30, reward: { coins: 180 } },
                        { id: 'd6_t2', title: 'Użyj łącznie 25 dowolnych Powerów',     stat: 'power_any',      target: 25,  pts: 30, reward: { hammer: 1 } },
                        { id: 'd6_t3', title: 'Wykonaj 4 Fuzje dwóch Powerów',         stat: 'power_combo',    target: 4,   pts: 30, reward: { swap: 1 } },
                        { id: 'd6_t4', title: 'Wydaj łącznie 450 Złotych Run',         stat: 'coins_spent',    target: 450, pts: 30, reward: { shuffle: 2 } },
                        { id: 'd6_t5', title: 'Otwórz 2 Skrzynie w Sklepie',           stat: 'chests_opened',  target: 2,   pts: 30, reward: { coins: 200 } },
                        { id: 'd6_t6', title: 'Ukończ łącznie 7 poziomów',             stat: 'levels_won',     target: 7,   pts: 30, reward: { coins: 280 } }
                    ]
                }
            ]
        };

        function createDefaultEventData(cfg = EVENT_CONFIG) {
            return {
                id: cfg.id,
                points: 0,
                unlockedStage: 1,
                startedAt: Date.now(),
                devDayOffset: 0,
                stats: {},
                claimedTasks: {},
                claimedMilestones: {}
            };
        }

// =====================================================================
        // 4. SYSTEM WYDARZEŃ (PRÓBA ŻYWIOŁÓW + KRONIKA 7 DNI)
        // =====================================================================
        let activeEventKey = 'sequential';
        let activeEventStageTab = 1;

        function getEventPair(key = activeEventKey) {
            if (key === 'daily') {
                if (!player.dailyEventData) player.dailyEventData = createDefaultEventData(EVENT_DAILY_CONFIG);
                return { cfg: EVENT_DAILY_CONFIG, ev: player.dailyEventData };
            }
            if (!player.eventData) player.eventData = createDefaultEventData(EVENT_CONFIG);
            return { cfg: EVENT_CONFIG, ev: player.eventData };
        }

        function getEffectiveUnlockedStage(cfg, ev) {
            if (cfg.unlockMode === 'daily') {
                const elapsedMs = Math.max(0, Date.now() - (ev.startedAt || Date.now()));
                const realDays = Math.floor(elapsedMs / 86400000);
                return Math.min(cfg.stages.length, 1 + realDays + (ev.devDayOffset || 0));
            }
            return Math.min(cfg.stages.length, ev.unlockedStage || 1);
        }

        function getEventRemainingText(cfg, ev) {
            const totalMs = (cfg.durationDays || 6) * 86400000;
            const elapsedMs = Math.max(0, Date.now() - (ev.startedAt || Date.now())) + (ev.devDayOffset || 0) * 86400000;
            const leftMs = Math.max(0, totalMs - elapsedMs);
            const days = Math.floor(leftMs / 86400000);
            const hours = Math.floor((leftMs % 86400000) / 3600000);
            if (leftMs <= 0) return '⏳ Ostatnie godziny wydarzenia';
            return `⏳ Pozostało: ${days}d ${hours}h (trwa ${cfg.durationDays} dni)`;
        }

        function addEventStat(statKey, amount = 1) {
            if (!amount || amount <= 0) return;
            if (!player.eventData) player.eventData = createDefaultEventData(EVENT_CONFIG);
            if (!player.dailyEventData) player.dailyEventData = createDefaultEventData(EVENT_DAILY_CONFIG);
            player.eventData.stats[statKey] = (player.eventData.stats[statKey] || 0) + amount;
            player.dailyEventData.stats[statKey] = (player.dailyEventData.stats[statKey] || 0) + amount;
        }

        function formatRewardShort(rewardObj) {
            const parts = [];
            if (rewardObj.coins) parts.push(`+${rewardObj.coins} 🪙`);
            if (rewardObj.hammer) parts.push(`+${rewardObj.hammer} ⚡`);
            if (rewardObj.swap) parts.push(`+${rewardObj.swap} ⇄`);
            if (rewardObj.shuffle) parts.push(`+${rewardObj.shuffle} 🌀`);
            return parts.join(' ');
        }

        function grantRewardBundle(rewardObj) {
            if (!rewardObj) return;
            if (rewardObj.coins) {
                player.coins += rewardObj.coins;
                addEventStat('coins_earned', rewardObj.coins);
            }
            if (rewardObj.hammer) player.boosters.hammer = (player.boosters.hammer || 0) + rewardObj.hammer;
            if (rewardObj.swap) player.boosters.swap = (player.boosters.swap || 0) + rewardObj.swap;
            if (rewardObj.shuffle) player.boosters.shuffle = (player.boosters.shuffle || 0) + rewardObj.shuffle;
        }

        function getEventClaimableCount(key = 'sequential') {
            const { cfg, ev } = getEventPair(key);
            if (!ev) return 0;
            const unlocked = getEffectiveUnlockedStage(cfg, ev);
            let count = 0;

            cfg.milestones.forEach(ms => {
                if (ev.points >= ms.pts && !ev.claimedMilestones[ms.id]) count++;
            });

            cfg.stages.forEach(st => {
                if (st.stage > unlocked) return;
                st.tasks.forEach(t => {
                    const cur = ev.stats[t.stat] || 0;
                    if (cur >= t.target && !ev.claimedTasks[t.id]) count++;
                });
            });
            return count;
        }

        function openEventOverlay(key = 'sequential') {
            activeEventKey = key;
            const { cfg, ev } = getEventPair(key);
            activeEventStageTab = getEffectiveUnlockedStage(cfg, ev);
            renderEventOverlay();
            document.getElementById('event-overlay').classList.remove('hidden');
        }

        function closeEventOverlay() {
            document.getElementById('event-overlay').classList.add('hidden');
            renderLobby();
        }

        function claimEventTask(taskId) {
            const { cfg, ev } = getEventPair(activeEventKey);
            const unlocked = getEffectiveUnlockedStage(cfg, ev);
            let foundStage = null, foundTask = null;
            for (const st of cfg.stages) {
                const t = st.tasks.find(x => x.id === taskId);
                if (t) { foundStage = st; foundTask = t; break; }
            }
            if (!foundTask || !foundStage || foundStage.stage > unlocked || ev.claimedTasks[taskId]) return;
            if ((ev.stats[foundTask.stat] || 0) < foundTask.target) return;

            ev.claimedTasks[taskId] = true;
            ev.points = Math.min(cfg.maxPoints, ev.points + foundTask.pts);
            grantRewardBundle(foundTask.reward);

            let unlockedNext = false;
            if (cfg.unlockMode === 'sequential') {
                const allClaimedInStage = foundStage.tasks.every(t => !!ev.claimedTasks[t.id]);
                if (allClaimedInStage && foundStage.stage === ev.unlockedStage && ev.unlockedStage < cfg.stages.length) {
                    ev.unlockedStage += 1;
                    activeEventStageTab = ev.unlockedStage;
                    unlockedNext = true;
                }
            }

            savePlayerState();
            renderLobby();
            renderEventOverlay();
            showToast(unlockedNext
                ? `Odblokowano Etap ${ev.unlockedStage}! (+${foundTask.pts} pkt)`
                : `Odebrano: +${foundTask.pts} pkt i ${formatRewardShort(foundTask.reward)}`);
        }

        function claimEventMilestone(msId) {
            const { cfg, ev } = getEventPair(activeEventKey);
            const ms = cfg.milestones.find(m => m.id === msId);
            if (!ms || ev.claimedMilestones[msId] || ev.points < ms.pts) return;
            ev.claimedMilestones[msId] = true;
            grantRewardBundle(ms.rewards);
            savePlayerState();
            renderLobby();
            renderEventOverlay();
            showToast(`Nagroda (${ms.pts} pkt): ${formatRewardShort(ms.rewards)}!`);
        }

        function renderEventOverlay() {
            const { cfg, ev } = getEventPair(activeEventKey);
            const unlockedStage = getEffectiveUnlockedStage(cfg, ev);

            document.getElementById('event-title').textContent = `✦ ${cfg.name.toUpperCase()} ✦`;
            document.getElementById('event-subtitle').textContent = cfg.subtitle;
            document.getElementById('event-timer-pill').textContent = getEventRemainingText(cfg, ev);
            document.getElementById('event-pts-total').textContent = `${ev.points} / ${cfg.maxPoints} pkt`;
            document.getElementById('event-track-bar-fill').style.width = `${Math.min(100, Math.round((ev.points / cfg.maxPoints) * 100))}%`;

            const msGrid = document.getElementById('event-milestones-grid');
            msGrid.innerHTML = '';
            cfg.milestones.forEach(ms => {
                const isClaimed = !!ev.claimedMilestones[ms.id];
                const isClaimable = !isClaimed && ev.points >= ms.pts;
                const node = document.createElement('div');
                node.className = 'milestone-node' + (isClaimed ? ' claimed' : (isClaimable ? ' claimable' : ''));
                node.innerHTML = `
                    <div class="milestone-icon">${isClaimed ? '✓' : ms.icon}</div>
                    <div class="milestone-pts">${ms.pts}</div>
                    <div class="milestone-status">${isClaimed ? 'Gotowe' : (isClaimable ? 'Odbierz!' : ms.label)}</div>
                `;
                if (isClaimable) node.addEventListener('click', () => claimEventMilestone(ms.id));
                msGrid.appendChild(node);
            });

            const stagesBar = document.getElementById('event-stages-bar');
            stagesBar.classList.toggle('cols-6', cfg.stages.length === 6);
            stagesBar.innerHTML = '';
            cfg.stages.forEach(st => {
                const isUnlocked = st.stage <= unlockedStage;
                const claimedCount = st.tasks.filter(t => !!ev.claimedTasks[t.id]).length;
                const isDone = claimedCount === st.tasks.length;
                const readyCount = isUnlocked
                    ? st.tasks.filter(t => !ev.claimedTasks[t.id] && (ev.stats[t.stat] || 0) >= t.target).length
                    : 0;
                const prefix = cfg.unlockMode === 'daily' ? 'D' : 'E';

                const btn = document.createElement('button');
                btn.className = 'stage-tab'
                    + (activeEventStageTab === st.stage ? ' active' : '')
                    + (isDone ? ' completed' : '')
                    + (!isUnlocked ? ' locked' : '');
                btn.innerHTML = `
                    ${readyCount > 0 ? `<span class="stage-tab-dot">${readyCount}</span>` : ''}
                    <span>${isDone ? '✓' : (!isUnlocked ? '🔒' : '')} ${prefix}${st.stage}</span>
                    <span class="stage-tab-sub">${claimedCount}/6</span>
                `;
                btn.addEventListener('click', () => {
                    activeEventStageTab = st.stage;
                    renderEventOverlay();
                });
                stagesBar.appendChild(btn);
            });

            const curStageDef = cfg.stages.find(s => s.stage === activeEventStageTab) || cfg.stages[0];
            const isStageUnlocked = curStageDef.stage <= unlockedStage;
            const banner = document.getElementById('event-stage-banner');
            if (!isStageUnlocked) {
                if (cfg.unlockMode === 'daily') {
                    const daysLeft = curStageDef.stage - unlockedStage;
                    banner.textContent = `🔒 Dzień ${curStageDef.stage} odblokuje się za ${daysLeft} ${daysLeft === 1 ? 'dzień' : 'dni'} (postęp już się nalicza! Do testów użyj ⚙️ w Lobby).`;
                } else {
                    banner.textContent = `🔒 Ukończ i odbierz wszystkie 6 zadań z Etapu ${curStageDef.stage - 1}, aby odbierać nagrody z Etapu ${curStageDef.stage} (postęp już się nalicza!).`;
                }
                banner.classList.remove('hidden');
            } else {
                banner.classList.add('hidden');
            }

            const tasksList = document.getElementById('event-tasks-list');
            tasksList.innerHTML = '';
            curStageDef.tasks.forEach(t => {
                const rawVal = ev.stats[t.stat] || 0;
                const clampedVal = Math.min(t.target, rawVal);
                const progressPct = Math.min(100, Math.round((clampedVal / t.target) * 100));
                const isClaimed = !!ev.claimedTasks[t.id];
                const isComplete = rawVal >= t.target;
                const canClaim = isStageUnlocked && isComplete && !isClaimed;

                const card = document.createElement('div');
                card.className = 'event-task-card' + (isClaimed ? ' claimed' : (canClaim ? ' ready' : ''));

                let btnLabel = `${clampedVal}/${t.target}`;
                let btnClass = 'btn-claim-task';
                let btnDisabled = true;

                if (isClaimed) {
                    btnLabel = '✓ Odebrano';
                    btnClass += ' claimed-btn';
                } else if (canClaim) {
                    btnLabel = 'Odbierz';
                    btnDisabled = false;
                } else if (!isStageUnlocked && isComplete) {
                    btnLabel = cfg.unlockMode === 'daily' ? `🔒 Dzień ${curStageDef.stage}` : `🔒 Etap ${curStageDef.stage}`;
                } else if (!isStageUnlocked) {
                    btnLabel = '🔒';
                }

                card.innerHTML = `
                    <div class="event-task-info">
                        <div class="event-task-title">${t.title}</div>
                        <div class="event-task-meta">
                            <span>+${t.pts} pkt</span>
                            <span class="event-task-reward-pill">${formatRewardShort(t.reward)}</span>
                        </div>
                        <div class="task-progress-wrap">
                            <div class="task-progress-bar">
                                <div class="task-progress-fill" style="width:${progressPct}%"></div>
                            </div>
                            <span class="task-progress-text">${clampedVal}/${t.target}</span>
                        </div>
                    </div>
                    <button class="${btnClass}" ${btnDisabled ? 'disabled' : ''}>${btnLabel}</button>
                `;
                if (canClaim) card.querySelector('button').addEventListener('click', () => claimEventTask(t.id));
                tasksList.appendChild(card);
            });
        }
