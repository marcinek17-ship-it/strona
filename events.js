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


// 27 task types, 106 variants. Legacy fixed stages above remain for migration only.
const TASK_TYPE_DEFS = [
  [
    "elements",
    "elem_fire",
    "Zbierz klejnoty Ognia",
    [
      50
    ],
    [
      100,
      150
    ],
    [
      250
    ]
  ],
  [
    "elements",
    "elem_water",
    "Zbierz klejnoty Wody",
    [
      50
    ],
    [
      100,
      150
    ],
    [
      250
    ]
  ],
  [
    "elements",
    "elem_nature",
    "Zbierz klejnoty Natury",
    [
      50
    ],
    [
      100,
      150
    ],
    [
      250
    ]
  ],
  [
    "elements",
    "elem_lightning",
    "Zbierz klejnoty Błyskawicy",
    [
      50
    ],
    [
      100,
      150
    ],
    [
      250
    ]
  ],
  [
    "elements",
    "elem_ether",
    "Zbierz klejnoty Eteru",
    [
      50
    ],
    [
      100,
      150
    ],
    [
      250
    ]
  ],
  [
    "elements",
    "elem_nova",
    "Zbierz klejnoty Nowej",
    [
      50
    ],
    [
      100,
      150
    ],
    [
      250
    ]
  ],
  [
    "elements",
    "elem_any",
    "Zbierz dowolne żywioły",
    [
      100
    ],
    [
      250,
      500,
      750
    ],
    [
      1000
    ]
  ],
  [
    "powers",
    "power_rocket",
    "Aktywuj rakiety",
    [
      2
    ],
    [
      4,
      8
    ],
    [
      12
    ]
  ],
  [
    "powers",
    "power_bomb",
    "Aktywuj bomby",
    [
      2
    ],
    [
      4,
      6
    ],
    [
      10
    ]
  ],
  [
    "powers",
    "power_wisp",
    "Aktywuj śmigiełka",
    [
      2
    ],
    [
      4,
      6
    ],
    [
      10
    ]
  ],
  [
    "powers",
    "power_orb",
    "Aktywuj sfery",
    [
      1
    ],
    [
      2,
      3
    ],
    [
      5
    ]
  ],
  [
    "powers",
    "power_any",
    "Aktywuj dowolne moce",
    [
      5
    ],
    [
      10,
      20
    ],
    [
      30
    ]
  ],
  [
    "powers",
    "power_combo",
    "Połącz dwie moce",
    [
      1
    ],
    [
      2,
      3
    ],
    [
      5
    ]
  ],
  [
    "powers",
    "power_created",
    "Stwórz dowolne moce",
    [
      5
    ],
    [
      10,
      20
    ],
    [
      30
    ]
  ],
  [
    "obstacles",
    "obs_ice",
    "Zniszcz lód",
    [
      5
    ],
    [
      10,
      20
    ],
    [
      30
    ]
  ],
  [
    "obstacles",
    "obs_moss",
    "Usuń mech",
    [
      5
    ],
    [
      10,
      20
    ],
    [
      30
    ]
  ],
  [
    "obstacles",
    "obs_stone",
    "Zniszcz głazy",
    [
      3
    ],
    [
      6,
      10
    ],
    [
      15
    ]
  ],
  [
    "obstacles",
    "obs_resonator",
    "Zniszcz rezonatory",
    [
      2
    ],
    [
      4,
      6
    ],
    [
      8
    ]
  ],
  [
    "obstacles",
    "obs_curse",
    "Zniszcz Klątwy Cienia",
    [
      3
    ],
    [
      6,
      10
    ],
    [
      15
    ]
  ],
  [
    "obstacles",
    "obs_any",
    "Zniszcz dowolne przeszkody",
    [
      10
    ],
    [
      25,
      40
    ],
    [
      60
    ]
  ],
  [
    "enemies",
    "keys_collected",
    "Zbierz klucze",
    [
      1
    ],
    [
      3,
      5
    ],
    [
      8
    ]
  ],
  [
    "enemies",
    "enemies_won",
    "Pokonaj przeciwników",
    [
      1
    ],
    [
      2,
      3
    ],
    [
      5
    ]
  ],
  [
    "enemies",
    "bosses_won",
    "Pokonaj bossów",
    [],
    [
      1
    ],
    [
      2
    ]
  ],
  [
    "progress",
    "levels_won",
    "Ukończ poziomy",
    [
      1
    ],
    [
      3,
      5,
      10
    ],
    [
      15
    ]
  ],
  [
    "progress",
    "gameplay_coins_earned",
    "Zdobądź runy za rozgrywkę",
    [
      200
    ],
    [
      500,
      1000
    ],
    [
      2000
    ]
  ],
  [
    "progress",
    "build_steps",
    "Wykonaj etapy budowy",
    [
      1
    ],
    [
      2
    ],
    [
      3
    ]
  ],
  [
    "progress",
    "wins_5_moves",
    "Wygraj z co najmniej 5 pozostałymi ruchami",
    [
      1
    ],
    [
      2
    ],
    [
      3
    ]
  ]
];
const EVENT_TASK_POOL = TASK_TYPE_DEFS.flatMap(([category,type,name,easy,medium,hard]) =>
    [easy,medium,hard].flatMap((values,i) => values.map(target => ({
        id: type+'_'+target, type, stat:type, name, title:name+' — '+target, description:name+' ('+target+')',
        target, difficulty:['easy','medium','hard'][i], category,
        reward:{coins:[50,100,170][i]}, availability:{source:'remaining_campaign',stat:type}
    })))
);
const EVENT_DIFFICULTY_PLANS = {
    sequential:[[2,4,0],[0,5,1],[0,4,2],[0,3,3],[0,2,4]],
    daily:[[2,4,0],[0,5,1],[0,4,2],[0,3,3],[0,2,4],[0,1,5]]
};
const EVENT_STAGE_POINTS={sequential:[10,15,20,25,30],daily:[10,15,20,20,25,30]};
const EVENT_DAY_MS=86400000;
// A conservative finite-campaign estimate: at most six new levels/day, no repeat farming,
// map object counts are hard bounds; normal gem/power/win estimates are heuristic.
const EVENT_LEVELS_PER_DAY=6;
function estimateEventCapacity(state, days){
    const from=Math.max(1,state.level||1), max=from+Math.max(0,Math.floor(days*EVENT_LEVELS_PER_DAY))-1;
    const finished=new Set(state.completedLevels||[]);
    const levels=LEVELS_DATA.filter(l=>l.id>=from&&l.id<=max&&!finished.has(l.id));
    const cap={};
    const add=(k,n)=>{cap[k]=(cap[k]||0)+n;};
    const obstacleStats={2:'obs_ice',3:'obs_ice',8:'obs_ice',4:'obs_moss',5:'obs_stone',6:'obs_stone',9:'obs_stone',10:'obs_resonator',11:'obs_resonator',14:'obs_curse'};
    for(const l of levels){
        const tiles=l.layout.flat();
        // Initial objects only. Enemy-generated keys, ice and curses are not guaranteed.
        for(const code of tiles){const k=obstacleStats[code];if(k){add(k,1);add('obs_any',1);}if(code===12)add('keys_collected',1);}
        add('enemies_won',(l.enemies||[]).filter(e=>!e.type.startsWith('boss')).length);
        if(l.isBossLevel)add('bosses_won',1);
        add('levels_won',1);
        add('gameplay_coins_earned',105+(l.isBossLevel?200:0));
        const active=tiles.filter(x=>x!==0).length;
        const total=Math.max(60,Math.floor(active*1.35));
        add('elem_any',total);
        for(const type of ['fire','water','nature','lightning','ether','nova'].slice(0,l.id>=21?6:5))add('elem_'+type,Math.floor(total/(l.id>=21?6:5)));
        add('power_rocket',2);add('power_bomb',1.25);add('power_wisp',1.25);add('power_orb',.6);
        add('power_any',4);add('power_created',4);add('power_combo',.65);
        add('wins_5_moves',.45);
    }
    // Construction budgets depend on earned stars and boss gate, not just chapter count.
    let stars=state.stars||0, last=levels.length?levels[levels.length-1].id:from-1;
    stars+=levels.length;
    for(const ch of Object.values(CHAPTERS).sort((a,b)=>a.id-b.id)){
        if(ch.id<(state.chapterId||1))continue;
        if(ch.id>(state.chapterId||1)&&last<ch.bossLevel-19)break;
        const start=ch.id===(state.chapterId||1)?(state.chapterStep||0):0;
        for(const step of ch.steps.slice(start)){
            if(stars<step.cost||(step.requiresBossLevel&&last<step.requiresBossLevel&&!finished.has(step.requiresBossLevel)))break;
            stars-=step.cost;add('build_steps',1);
        }
        if(last<ch.bossLevel&&!finished.has(ch.bossLevel))break;
    }
    for(const k in cap)cap[k]=Math.floor(cap[k]+1e-8);
    return cap;
}
function generateEventStages(cfg,state,random=Math.random){
    if((state.level||1)>40)return null;
    const plan=EVENT_DIFFICULTY_PLANS[cfg.unlockMode], stagePts=EVENT_STAGE_POINTS[cfg.unlockMode];
    const whole=estimateEventCapacity(state,cfg.durationDays);
    // Earlier stages must be attainable without reaching far-away campaign content.
    const horizons=plan.map((_,i)=>estimateEventCapacity(state,Math.min(cfg.durationDays,i+1+(i>0?1:0))));
    const allowed=horizons.map(cap=>EVENT_TASK_POOL.filter(t=>t.target<=(whole[t.stat]||0)&&t.target<=(cap[t.stat]||0)));
    let best=null,bestScore=-Infinity;
    for(let trial=0;trial<180;trial++){
        const usedIds=new Set(),usedTypes=new Set(),lastTarget={},stages=[];
        let fallback=0,diversity=0,failed=false;
        for(let i=0;i<plan.length;i++){
            const chosen=[],typeHere=new Set(),categories={};
            const [easy,medium,hard]=plan[i];
            const slots=[...Array(hard).fill('hard'),...Array(medium).fill('medium'),...Array(easy).fill('easy')];
            for(const difficulty of slots){
                let a=allowed[i].filter(t=>t.difficulty===difficulty&&!usedIds.has(t.id)&&!typeHere.has(t.type)&&t.target>(lastTarget[t.type]||0));
                if(!a.length&&difficulty==='hard'){a=allowed[i].filter(t=>t.difficulty==='medium'&&!usedIds.has(t.id)&&!typeHere.has(t.type)&&t.target>(lastTarget[t.type]||0));if(a.length)fallback++;}
                if(!a.length){failed=true;break;}
                let winner=null,max=-Infinity;
                for(const t of a){
                    const unused=!usedTypes.has(t.type);
                    // Unique types dominate. Favor categories absent from this stage, and low targets
                    // when using a type for the first time, retaining harder variants for later stages.
                    const future=allowed.slice(i+1).reduce((n,list)=>n+list.filter(v=>v.type===t.type&&v.target>t.target).length,0);
                    const score=(unused?100:0)-(categories[t.category]||0)*13+(unused&&future===0?8:0)
                        +(future>0?4:0)-t.target/Math.max(1,whole[t.stat]||1)*8+random()*34;
                    if(score>max){winner=t;max=score;}
                }
                const t={...winner,pts:stagePts[i],reward:{coins:winner.reward.coins+5*i}};
                chosen.push(t);usedIds.add(t.id);usedTypes.add(t.type);typeHere.add(t.type);lastTarget[t.type]=t.target;
                categories[t.category]=(categories[t.category]||0)+1;
            }
            if(failed)break;
            diversity+=Object.keys(categories).length;
            chosen.sort((a,b)=>['easy','medium','hard'].indexOf(a.difficulty)-['easy','medium','hard'].indexOf(b.difficulty));
            stages.push({stage:i+1,tasks:chosen});
        }
        if(failed)continue;
        const score=-fallback*10000+usedTypes.size*100+diversity;
        if(score>bestScore){bestScore=score;best={stages,fallback,uniqueTypes:usedTypes.size};}
        if(fallback===0&&usedTypes.size===27&&diversity>=plan.length*5)break;
    }
    return best;
}

function createDefaultEventData(cfg=EVENT_CONFIG){
    return {id:cfg.id,editionId:null,status:'pending',points:0,unlockedStage:1,startedAt:null,endsAt:null,
        startLevel:null,devDayOffset:0,stats:{},claimedTasks:{},claimedMilestones:{},stages:null,
        archive:[],attemptKey:null};
}
let activeEventKey='sequential';
let activeEventStageTab=1;
function eventStateKey(cfg){return cfg.unlockMode==='daily'?'dailyEventData':'eventData';}
function eventClock(ev,now=Date.now()){return now+(ev.devDayOffset||0)*EVENT_DAY_MS;}
function getEffectiveUnlockedStage(cfg,ev){
    if(!ev?.stages?.length&&['pending','unavailable'].includes(ev?.status))return 0;
    if(ev?.status==='expired')return ev.finishedStage||1;
    const count=(ev?.stages||cfg.stages).length;
    if(cfg.unlockMode==='daily'){
        return Math.min(count,1+Math.floor(Math.max(0,eventClock(ev)-(ev.startedAt||Date.now()))/EVENT_DAY_MS));
    }return Math.min(count,ev.unlockedStage||1);
}
function getEventRemainingText(cfg,ev){
    if(ev.status==='unavailable')return 'Wydarzenie obecnie niedostępne';
    if(ev.status==='pending')return 'Oczekuje na rozpoczęcie';
    if(ev.status==='expired')return 'Zakończono • podsumowanie';
    const left=Math.max(0,ev.endsAt-eventClock(ev));
    return '⏳ Pozostało: '+Math.floor(left/EVENT_DAY_MS)+'d '+Math.floor(left%EVENT_DAY_MS/3600000)+'h';
}
function hasLegacyProgress(ev){
    return !!(ev.startedAt&&(ev.points||Object.keys(ev.stats||{}).length||Object.keys(ev.claimedTasks||{}).length||Object.keys(ev.claimedMilestones||{}).length));
}
function beginEdition(cfg,ev,force=false){
    const key=[player.level,player.chapterId,player.chapterStep,player.stars].join(':');
    if(!force&&ev.attemptKey===key)return false;
    ev.attemptKey=key;
    const result=generateEventStages(cfg,player);
    if(!result){ev.status='unavailable';savePlayerState();return false;}
    const now=Date.now();
    const edition={...createDefaultEventData(cfg),archive:ev.archive||[],editionId:cfg.id+'_'+now+'_'+Math.random().toString(36).slice(2,9),
        status:'active',startedAt:now,endsAt:now+cfg.durationDays*EVENT_DAY_MS,startLevel:player.level,
        stages:result.stages,uniqueTypes:result.uniqueTypes,difficultyFallbacks:result.fallback,attemptKey:key};
    player[eventStateKey(cfg)]=edition;savePlayerState();return true;
}
function getEventPair(key=activeEventKey,allowStart=true){
    const base=key==='daily'?EVENT_DAILY_CONFIG:EVENT_CONFIG, prop=eventStateKey(base);
    let ev=player[prop]||(player[prop]=createDefaultEventData(base));
    if(!ev.editionId&&hasLegacyProgress(ev)){
        // Preserve already earned rewards and exact existing task IDs for the old edition.
        ev.editionId=base.id+'_legacy_'+ev.startedAt;
        ev.stages=base.stages;ev.status='active';
        ev.endsAt=ev.startedAt+base.durationDays*EVENT_DAY_MS;ev.startLevel=ev.startLevel||player.level;
        savePlayerState();
    }
    if(allowStart&&(!ev.editionId)&&['pending','unavailable'].includes(ev.status||'pending')){
        beginEdition(base,ev);ev=player[prop];
    }
    if(ev.status==='active'&&eventClock(ev)>=ev.endsAt){
        ev.finishedStage=getEffectiveUnlockedStage({...base,stages:ev.stages},ev);
        ev.status='expired';ev.expiredAt=ev.endsAt;savePlayerState();
    }
    return {cfg:{...base,stages:ev.stages||[]},ev};
}
function addEventStat(statKey,amount=1){
    if(!Number.isFinite(amount)||amount<=0)return;
    for(const key of ['sequential','daily']){
        const {ev}=getEventPair(key,false);
        if(ev.status==='active')ev.stats[statKey]=(ev.stats[statKey]||0)+amount;
    }
}
function nextEventEdition(key){
    const {cfg,ev}=getEventPair(key,false);
    if(ev.status==='expired'&&getEventClaimableCount(key)>0){showToast('Najpierw odbierz zdobyte nagrody.');return;}
    if(!['expired','unavailable','pending'].includes(ev.status))return;
    if(ev.status==='expired'){
        const {archive,...summary}=ev;
        const fresh=createDefaultEventData(cfg);fresh.archive=[...(archive||[]),summary];
        player[eventStateKey(cfg)]=fresh;beginEdition(cfg,fresh,true);
    }else beginEdition(cfg,ev,true);
    activeEventStageTab=1;savePlayerState();renderLobby();renderEventOverlay();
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
            activeEventStageTab = Math.max(1,getEffectiveUnlockedStage(cfg, ev));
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
            if (cfg.unlockMode === 'sequential' && ev.status==='active') {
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
            const banner = document.getElementById('event-stage-banner');
            const tasksList = document.getElementById('event-tasks-list');
            const appendEditionButton=(label)=>{
                const btn=document.createElement('button');btn.className='btn-primary gold';btn.textContent=label;
                btn.addEventListener('click',()=>nextEventEdition(activeEventKey));banner.appendChild(btn);
            };
            if(!curStageDef){
                tasksList.innerHTML='';banner.textContent='Za mało dostępnej zawartości do wylosowania pełnej wykonalnej listy. Spróbuj przy kolejnych poziomach.';
                banner.classList.remove('hidden');
                if(player.level<=40)appendEditionButton('Sprawdź dostępność');return;
            }
            const isStageUnlocked = curStageDef.stage <= unlockedStage;
            if(ev.status==='expired'){
                banner.textContent='Edycja zakończona. Odbierz nagrody zdobyte przed upływem czasu.';
                banner.classList.remove('hidden');
                if(getEventClaimableCount(activeEventKey)===0&&player.level<=40)appendEditionButton('Rozpocznij kolejną edycję');
            }else if (!isStageUnlocked) {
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
                            <span>${t.difficulty?({easy:'Łatwe',medium:'Średnie',hard:'Trudne'}[t.difficulty]+' • '):''}+${t.pts} pkt</span>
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

// Refresh the visible timer and freeze the edition even if the overlay remains open.
if(typeof window!=='undefined'&&typeof window.setInterval==='function')window.setInterval(()=>{const el=document.getElementById('event-overlay');if(el&&!el.classList.contains('hidden'))renderEventOverlay();},30000);
