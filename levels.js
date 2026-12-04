// =====================================================================
// 2. BAZA POZIOMÓW (1–24 RĘCZNIE ZAPROJEKTOWANE + GENERATOR 25+)
// 0=puste, 1=zwykłe, 2=Lód 1, 3=Lód 2, 4=Mech, 5=Głaz 1, 6=Głaz 2, 7=Boss 2x2, 8=Lód 3, 9=Głaz 3, 10=Rezonator 2, 11=Rezonator 1
// =====================================================================
const LEVELS_DATA = [
  {
    id: 1, seed: 10111, shapeName: 'Brama Sanktuarium', difficulty: 'Łatwy', moves: 22,
    starThresholds: [1800, 3600, 5400],
    goals: [{ type: 'element', element: 'fire', count: 16 }, { type: 'element', element: 'water', count: 16 }],
    layout: [
      [1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1]
    ]
  },
  {
    id: 2, seed: 20227, shapeName: 'Kryształowy Krzyż', difficulty: 'Łatwy', moves: 24,
    starThresholds: [2000, 4000, 6000],
    goals: [{ type: 'ice', count: 9 }, { type: 'element', element: 'nature', count: 18 }],
    layout: [
      [0,1,1,1,1,1,0],
      [1,1,1,2,1,1,1],
      [1,1,2,2,2,1,1],
      [1,2,2,1,2,2,1],
      [1,1,1,2,1,1,1],
      [1,1,1,1,1,1,1],
      [0,1,1,1,1,1,0]
    ]
  },
  {
    id: 3, seed: 30341, shapeName: 'Ogród Mchu', difficulty: 'Łatwy', moves: 24,
    starThresholds: [2200, 4400, 6600],
    goals: [{ type: 'moss', count: 12 }, { type: 'element', element: 'lightning', count: 20 }],
    layout: [
      [1,1,1,1,1,1,1],
      [1,4,4,1,4,4,1],
      [1,4,1,1,1,4,1],
      [1,1,1,4,1,1,1],
      [1,4,1,1,1,4,1],
      [1,4,4,1,4,4,1],
      [1,1,1,1,1,1,1]
    ]
  },
  {
    id: 4, seed: 40459, shapeName: 'Lodowy Pierścień', difficulty: 'Średni', moves: 25,
    starThresholds: [2500, 5000, 7500],
    goals: [{ type: 'ice', count: 12 }, { type: 'element', element: 'ether', count: 22 }],
    layout: [
      [0,1,1,1,1,1,0],
      [1,2,2,1,2,2,1],
      [1,2,1,1,1,2,1],
      [1,1,1,3,1,1,1],
      [1,2,1,1,1,2,1],
      [1,2,2,1,2,2,1],
      [0,1,1,1,1,1,0]
    ]
  },
  {
    id: 5, seed: 50581, shapeName: 'Podwójny Ołtarz', difficulty: 'Średni', moves: 25,
    starThresholds: [2600, 5200, 7800],
    goals: [{ type: 'moss', count: 14 }, { type: 'ice', count: 8 }],
    layout: [
      [1,1,1,0,1,1,1],
      [1,4,4,1,4,4,1],
      [1,4,2,1,2,4,1],
      [1,1,2,3,2,1,1],
      [1,4,2,1,2,4,1],
      [1,4,4,1,4,4,1],
      [1,1,1,0,1,1,1]
    ]
  },
  {
    id: 6, seed: 60693, shapeName: 'Komnata Iskier', difficulty: 'Średni', moves: 26,
    starThresholds: [2800, 5600, 8400],
    goals: [{ type: 'ice', count: 12 }, { type: 'element', element: 'fire', count: 24 }],
    layout: [
      [1,1,1,1,1,1,1],
      [1,2,1,2,1,2,1],
      [1,1,3,1,3,1,1],
      [1,2,1,3,1,2,1],
      [1,1,3,1,3,1,1],
      [1,2,1,2,1,2,1],
      [1,1,1,1,1,1,1]
    ]
  },
  {
    id: 7, seed: 70717, shapeName: 'Astralna Komnata', difficulty: 'Średni', moves: 26,
    starThresholds: [3000, 6000, 9000],
    goals: [{ type: 'ice', count: 12 }, { type: 'moss', count: 10 }],
    layout: [
      [0,1,1,1,1,1,0],
      [1,2,4,1,4,2,1],
      [1,4,3,2,3,4,1],
      [1,1,2,4,2,1,1],
      [1,4,3,2,3,4,1],
      [1,2,4,1,4,2,1],
      [0,1,1,1,1,1,0]
    ]
  },
  {
    id: 8, seed: 80833, shapeName: 'Zwierciadło Żywiołów', difficulty: 'Średni', moves: 26,
    starThresholds: [3200, 6400, 9600],
    goals: [{ type: 'ice', count: 10 }, { type: 'moss', count: 12 }, { type: 'element', element: 'water', count: 24 }],
    layout: [
      [1,1,1,0,1,1,1],
      [1,4,2,1,2,4,1],
      [1,4,3,1,3,4,1],
      [0,1,1,4,1,1,0],
      [1,4,3,1,3,4,1],
      [1,4,2,1,2,4,1],
      [1,1,1,0,1,1,1]
    ]
  },
  {
    id: 9, seed: 90947, shapeName: 'Kamienna Strażnica', difficulty: 'Wyzwanie', moves: 27,
    starThresholds: [3300, 6600, 9900],
    goals: [{ type: 'stone', count: 6 }, { type: 'ice', count: 8 }],
    layout: [
      [1,1,1,1,1,1,1],
      [1,2,1,5,1,2,1],
      [1,1,5,2,5,1,1],
      [1,2,1,6,1,2,1],
      [1,1,5,2,5,1,1],
      [1,2,1,1,1,2,1],
      [1,1,1,1,1,1,1]
    ]
  },
  {
    id: 10, seed: 101051, shapeName: 'Bastion Run', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [3500, 7000, 10500],
    goals: [{ type: 'stone', count: 6 }, { type: 'moss', count: 12 }, { type: 'element', element: 'ether', count: 24 }],
    layout: [
      [0,1,1,1,1,1,0],
      [1,4,4,5,4,4,1],
      [1,4,6,1,6,4,1],
      [1,1,1,5,1,1,1],
      [1,4,6,1,6,4,1],
      [1,4,4,1,4,4,1],
      [0,1,1,1,1,1,0]
    ]
  },
  {
    id: 11, seed: 114291, shapeName: 'Labirynt Mchu', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [3600, 7200, 10800],
    goals: [{ type: 'stone', count: 7 }, { type: 'moss', count: 8 }],
    layout: [
      [1,1,1,1,1,1,1],
      [1,5,4,1,4,5,1],
      [1,4,2,5,2,4,1],
      [1,1,5,6,5,1,1],
      [1,4,2,5,2,4,1],
      [1,5,4,1,4,5,1],
      [1,1,1,1,1,1,1]
    ]
  },
  {
    id: 12, seed: 125813, shapeName: 'Lodowy Bastion', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [3700, 7400, 11100],
    goals: [{ type: 'ice', count: 12 }, { type: 'stone', count: 6 }],
    layout: [
      [0,1,1,1,1,1,0],
      [1,3,2,5,2,3,1],
      [1,2,1,6,1,2,1],
      [1,5,1,2,1,5,1],
      [1,2,1,6,1,2,1],
      [1,3,2,5,2,3,1],
      [0,1,1,1,1,1,0]
    ]
  },
  {
    id: 13, seed: 137119, shapeName: 'Serce Świątyni', difficulty: 'Trudny', moves: 29,
    starThresholds: [3800, 7600, 11400],
    goals: [{ type: 'moss', count: 16 }, { type: 'stone', count: 5 }, { type: 'ice', count: 8 }],
    layout: [
      [1,1,4,0,4,1,1],
      [1,4,2,5,2,4,1],
      [4,2,4,6,4,2,4],
      [1,5,6,1,6,5,1],
      [4,2,4,6,4,2,4],
      [1,4,2,5,2,4,1],
      [1,1,4,0,4,1,1]
    ]
  },
  {
    id: 14, seed: 149027, shapeName: 'Korona Eteru', difficulty: 'Trudny', moves: 29,
    starThresholds: [3800, 7600, 11400],
    goals: [{ type: 'stone', count: 8 }, { type: 'ice', count: 12 }, { type: 'element', element: 'nature', count: 28 }],
    layout: [
      [0,1,1,1,1,1,0],
      [1,2,5,1,5,2,1],
      [1,5,3,2,3,5,1],
      [1,1,2,1,2,1,1],
      [1,5,3,2,3,5,1],
      [1,2,5,1,5,2,1],
      [0,1,1,1,1,1,0]
    ]
  },
  {
    id: 15, seed: 158317, shapeName: 'Lodowa Klepsydra', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [3800, 7600, 11400],
    goals: [{ type: 'ice', count: 8 }, { type: 'moss', count: 10 }, { type: 'element', element: 'water', count: 26 }],
    layout: [
      [1,1,1,1,1,1,1],
      [1,8,1,2,1,8,1],
      [0,1,4,4,4,1,0],
      [0,1,4,8,4,1,0],
      [0,1,4,2,4,1,0],
      [0,1,4,4,4,1,0],
      [1,8,1,2,1,8,1],
      [1,1,1,1,1,1,1]
    ]
  },
  {
    id: 16, seed: 169423, shapeName: 'Runiczny Monolit', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [3900, 7800, 11700],
    goals: [{ type: 'stone', count: 8 }, { type: 'ice', count: 4 }, { type: 'element', element: 'fire', count: 28 }],
    layout: [
      [1,1,0,1,0,1,1],
      [1,1,1,2,1,1,1],
      [1,9,1,3,1,9,1],
      [1,5,6,1,6,5,1],
      [1,9,1,3,1,9,1],
      [1,1,1,2,1,1,1],
      [1,1,0,1,0,1,1]
    ]
  },
  {
    // Poziom 17: Ukośny Liść — otwarta grawitacja, maks. 1 przeszkoda na kolumnę
    id: 17, seed: 174509, shapeName: 'Ogród Przodków', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [4100, 8200, 12300],
    goals: [{ type: 'moss', count: 16 }, { type: 'ice', count: 4 }, { type: 'stone', count: 2 }],
    layout: [
      [0,0,1,1,1,1,1,1],
      [0,1,3,4,4,1,8,1],
      [1,1,4,9,4,4,1,1],
      [1,4,4,4,4,4,4,1],
      [1,1,4,4,9,4,1,1],
      [1,8,1,4,4,3,1,0],
      [1,1,1,1,1,1,0,0]
    ]
  },
  {
    // Poziom 18: Brama z dwoma filarami — 3 szerokie korytarze i pełny pas na Rakiety w rzędzie 4
    id: 18, seed: 189353, shapeName: 'Podwójna Brama', difficulty: 'Trudny', moves: 29,
    starThresholds: [4400, 8800, 13200],
    goals: [{ type: 'ice', count: 12 }, { type: 'stone', count: 2 }, { type: 'element', element: 'lightning', count: 30 }],
    layout: [
      [0,1,1,1,1,1,1,0],
      [1,1,2,1,1,2,1,1],
      [1,1,0,2,2,0,1,1],
      [1,8,0,3,3,0,8,1],
      [1,1,1,1,1,1,1,1],
      [1,2,9,1,1,9,2,1],
      [1,1,2,0,0,2,1,1],
      [1,1,1,0,0,1,1,1]
    ]
  },
  {
    // Poziom 19: Świątynny Krzyż 8x8 — wycięte rogi 2x2 i otwarty środek pod fuzje przed Bossem
    id: 19, seed: 198413, shapeName: 'Przedsionek Strażnika', difficulty: 'Trudny', moves: 29,
    starThresholds: [4600, 9200, 13800],
    goals: [{ type: 'ice', count: 6 }, { type: 'stone', count: 4 }, { type: 'moss', count: 10 }],
    layout: [
      [0,0,1,1,1,1,0,0],
      [0,0,1,2,2,1,0,0],
      [1,1,8,4,4,8,1,1],
      [1,6,4,1,1,4,6,1],
      [1,4,4,1,1,4,4,1],
      [1,1,9,4,4,9,1,1],
      [0,0,1,2,2,1,0,0],
      [0,0,1,1,1,1,0,0]
    ]
  },
  {
    id: 20, seed: 209999, shapeName: 'BOSS: Kryształowy Strażnik', difficulty: 'BOSS', moves: 31,
    isBossLevel: true,
    bossName: 'Kryształowy Strażnik',
    bossMaxHp: 24,
    starThresholds: [5000, 9500, 14500],
    goals: [{ type: 'boss', count: 24 }, { type: 'ice', count: 4 }],
    layout: [
      [0,1,1,1,1,1,1,0],
      [1,1,1,1,1,1,1,1],
      [1,1,8,1,1,8,1,1],
      [1,1,1,7,7,1,1,1],
      [1,1,1,7,7,1,1,1],
      [1,1,8,1,1,8,1,1],
      [1,1,1,1,1,1,1,1],
      [0,1,1,1,1,1,1,0]
    ]
  },
  {
    // Poziom 21: Wprowadzenie 6. żywiołu (Nowa) i Kryształowych Rezonatorów (10=2 HP, 11=1 HP)
    id: 21, seed: 214951, shapeName: 'Komnata Rezonansu', difficulty: 'Wyzwanie', moves: 29,
    starThresholds: [4500, 9000, 13500],
    goals: [
      { type: 'resonator', count: 6 },
      { type: 'element', element: 'nova', count: 24 },
      { type: 'ice', count: 8 }
    ],
    layout: [
      [0,1,1,1,1,1,1,0],
      [1,1,2,1,1,2,1,1],
      [1,1,10,1,1,10,1,1],
      [1,2,1,11,11,1,2,1],
      [1,2,1,1,1,1,2,1],
      [1,1,10,1,1,10,1,1],
      [1,1,2,1,1,2,1,1],
      [0,1,1,1,1,1,1,0]
    ]
  },
  {
    // Poziom 22: Diamentowa dolina — gęsty Mech, Głazy w osi i 2 taktyczne Rezonatory po bokach
    id: 22, seed: 226133, shapeName: 'Dolina Zarośli', difficulty: 'Wyzwanie', moves: 28,
    starThresholds: [4600, 9200, 13800],
    goals: [
      { type: 'moss', count: 20 },
      { type: 'stone', count: 6 },
      { type: 'element', element: 'nature', count: 26 }
    ],
    layout: [
      [0,0,1,1,1,1,0,0],
      [0,1,4,4,4,4,1,0],
      [1,4,4,6,6,4,4,1],
      [1,4,10,1,1,10,4,1],
      [1,4,1,5,5,1,4,1],
      [1,4,4,6,6,4,4,1],
      [0,1,4,4,4,4,1,0],
      [0,0,1,1,1,1,0,0]
    ]
  },
  {
    // Poziom 23: Arena z dziurą 2x2 w środku — Rezonatory między Wiecznym Mrozem a Monolitami
    id: 23, seed: 237409, shapeName: 'Lodowe Katakumby', difficulty: 'Wyzwanie', moves: 29,
    starThresholds: [4900, 9800, 14700],
    goals: [
      { type: 'ice', count: 14 },
      { type: 'stone', count: 2 },
      { type: 'resonator', count: 2 }
    ],
    layout: [
      [1,1,1,1,1,1,1,1],
      [1,2,3,1,1,3,2,1],
      [1,3,8,1,1,8,3,1],
      [1,1,10,0,0,10,1,1],
      [1,1,1,0,0,1,1,1],
      [1,3,9,1,1,9,3,1],
      [1,2,3,1,1,3,2,1],
      [1,1,1,1,1,1,1,1]
    ]
  },
  {
    // Poziom 24: Forteca 8x8 — 4 ciężkie bastiony (Lód 3 HP + Monolit 3 HP) i 2 Rezonatory w centrum
    id: 24, seed: 248821, shapeName: 'Cytadela Nowej', difficulty: 'Trudny', moves: 30,
    starThresholds: [5200, 10400, 15600],
    goals: [
      { type: 'stone', count: 4 },
      { type: 'ice', count: 4 },
      { type: 'element', element: 'nova', count: 30 }
    ],
    layout: [
      [1,1,1,0,0,1,1,1],
      [1,8,4,1,1,4,8,1],
      [1,4,9,1,1,9,4,1],
      [0,1,1,10,10,1,1,0],
      [0,1,1,4,4,1,1,0],
      [1,4,9,1,1,9,4,1],
      [1,8,4,1,1,4,8,1],
      [1,1,1,0,0,1,1,1]
    ]
  }
];

function createSeededRNG(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getLevelDefinition(levelNum) {
  const found = LEVELS_DATA.find(l => l.id === levelNum);
  if (found) return found;
  const normalLevels = LEVELS_DATA.filter(l => !l.isBossLevel);
  const template = normalLevels[(levelNum - 1) % normalLevels.length];
  const rng = createSeededRNG(levelNum * 13397);
  const elem = ELEMENTS[Math.floor(rng() * ELEMENTS.length)].id;
  return {
    ...template,
    id: levelNum,
    seed: levelNum * 15973,
    shapeName: `${template.shapeName} II`,
    moves: Math.max(22, template.moves - 1),
    goals: template.goals.map(g => g.type === 'element' ? { ...g, element: elem, count: g.count + 4 } : { ...g })
  };
}