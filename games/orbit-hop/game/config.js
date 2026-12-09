/**
 * KONFIGURACJA GRY, PALETY KOLORÓW, STATKI ORAZ USTAWIENIA REKLAM
 */
const CONFIG = {
  // Fizyka lotu i orbity
  baseOrbitSpeed: 2.35,       // rad/s na orbicie
  maxOrbitSpeed: 3.35,        // maksymalna prędkość kątowa na wyższych poziomach
  launchSpeed: 640,           // prędkość wystrzału z orbity (px/s)
  shipRadius: 9,

  // Generowanie świata
  corridorHalfWidth: 165,     // bezpieczny korytarz w poziomie
  minStepY: 165,              // minimalny dystans pionowy między planetami
  maxStepY: 225,              // maksymalny dystans pionowy między planetami
  minPlanetRadius: 24,
  maxPlanetRadius: 42,
  orbitPadding: 15,           // odstęp linii orbity od powierzchni planety

  // Przeszkody
  magmaDuration: 3.4,         // czas do zapadnięcia planety magmowej (s)
  blackHolePullRadius: 125,   // zasięg przyciągania czarnej dziury
  blackHolePullForce: 290,    // siła grawitacji czarnej dziury
  blackHoleCoreRadius: 15,    // promień zabójczego środka czarnej dziury

  // Granice przegranej
  maxHorizontalOut: 430,      // maksymalne oddalenie w bok od osi świata
  maxDropBelowLowest: 320,    // maksymalny spadek poniżej najniższej planety

  // Zapis w przeglądarce
  storageKey: 'orbit_hop_save_v2'
};

/**
 * USTAWIENIA MONETYZACJI / REKLAM
 */
const AD_CONFIG = {
  testMode: false,             // true = symuluje 2s reklamę podglądową; false = wywołuje prawdziwe SDK
  maxRevivesPerRun: 1,        // maks. liczba wskrzeszeń "Graj dalej" na jedną rundę
  interstitialMinRounds: 6,   // po ilu zakończonych rundach pokazać reklamę pełnoekranową
  interstitialMinSeconds: 90  // minimalny odstęp czasu (w sekundach) między reklamami
};

/**
 * 6 SPÓJNYCH, TRÓJKOLOROWYCH PALET (FLAT VECTOR)
 * Zmieniają się płynnie co 10 punktów wyniku.
 */
const PALETTES = [
  {
    name: 'Łupek i Koral',
    bg: '#161b26',
    planet: '#f4f6fb',
    planetShadow: '#cfd6e6',
    accent: '#ff6b6b',
    danger: '#ff4757'
  },
  {
    name: 'Indygo i Mięta',
    bg: '#181a2f',
    planet: '#edf2f7',
    planetShadow: '#c7d2e4',
    accent: '#2ed573',
    danger: '#ff4757'
  },
  {
    name: 'Głęboki Ocean',
    bg: '#10232e',
    planet: '#f1f8fc',
    planetShadow: '#c4dce8',
    accent: '#ffa502',
    danger: '#ff4757'
  },
  {
    name: 'Ametyst i Złoto',
    bg: '#23172b',
    planet: '#f7f1fa',
    planetShadow: '#d8c6e3',
    accent: '#ffd166',
    danger: '#ff4757'
  },
  {
    name: 'Grafit i Cyjan',
    bg: '#171c1e',
    planet: '#eef4f5',
    planetShadow: '#c7d4d6',
    accent: '#1e90ff',
    danger: '#ff4757'
  },
  {
    name: 'Karmazyn i Piasek',
    bg: '#26171a',
    planet: '#faf3ef',
    planetShadow: '#dfd0c8',
    accent: '#ff9f43',
    danger: '#ff4757'
  }
];

/**
 * DOSTĘPNE STATKI W HANGARZE
 */
const SHIPS = [
  {
    id: 'viper',
    name: 'VIPER',
    cost: 0,
    color: '#ffffff',
    trailColor: 'rgba(255, 255, 255, 0.35)'
  },
  {
    id: 'swift',
    name: 'SWIFT',
    cost: 15,
    color: '#ffd166',
    trailColor: 'rgba(255, 209, 102, 0.38)'
  },
  {
    id: 'titan',
    name: 'TITAN',
    cost: 35,
    color: '#2ed573',
    trailColor: 'rgba(46, 213, 115, 0.38)'
  },
  {
    id: 'apex',
    name: 'APEX',
    cost: 70,
    color: '#ff6b6b',
    trailColor: 'rgba(255, 107, 107, 0.38)'
  },
  {id:'nova',name:'NOVA',cost:100,color:'#68dfff',trailColor:'rgba(104,223,255,.55)'},
  {id:'phantom',name:'PHANTOM',cost:150,color:'#b694ff',trailColor:'rgba(182,148,255,.55)'},
  {id:'eclipse',name:'ECLIPSE',cost:225,color:'#ffad72',trailColor:'rgba(255,173,114,.55)'},
  {id:'nebula',name:'NEBULA',cost:350,color:'#ff83c8',trailColor:'rgba(255,131,200,.55)'}
];
const MODES = {
  classic:{speed:1, difficulty:1, hazards:1, guide:true, time:0, revive:true},
  rush:{speed:1.08, difficulty:1.25, hazards:1.12, guide:true, time:60, revive:false},
  hardcore:{speed:1.24, difficulty:1.65, hazards:1.35, guide:false, time:0, revive:false}
};
const STEP = 1/120;

/* Minimum score before a new mechanic can occur on the upcoming segment. */
const PROGRESSION={
 classic:{magma:2,moving:5,hole:7,guarded:9,boost:14,reverse:21,asteroid:29},
 rush:{magma:1,moving:3,hole:5,guarded:6,boost:10,reverse:15,asteroid:21},
 hardcore:{magma:1,moving:3,hole:4,guarded:5,boost:9,reverse:14,asteroid:19}
};
const ORBIT_VARIANTS={boostMax:1.6,boostRamp:2.5,reversePeriod:2.6,reverseWarning:.45};
