// Kurir Senja — tuning constants. One place for every number the rest of
// the game reads, so a balance tweak never means hunting through render code.
export const CFG = {
  canvasW: 1280,
  canvasH: 800,
  horizonY: 330,          // sky/sea split on screen
  focal: 520,             // perspective focal length (px)
  worldHalf: 900,         // half-width of the flyable corridor (m)
  worldLength: 3800,      // route length, home island to lighthouse (m)
  maxAlt: 260,            // ceiling (m)
  minSpeed: 26,           // stall speed (m/s)
  maxSpeed: 96,
  cruiseSpeed: 58,
  accel: 26,              // throttle accel (m/s^2)
  drag: 0.14,
  turnRate: 1.55,         // rad/s of heading at full stick
  climbRate: 22,          // m/s of vertical speed at full pull
  fuelMax: 100,
  fuelBurn: 0.32,         // per second at cruise throttle
  fuelBurnBoost: 1.25,     // extra burn at full throttle
  ringScore: 150,
  ringTimeBonus: 12,      // seconds added per ring
  landScore: 500,
  perfectLandBonus: 300,
  startFuel: 100,
  startTime: 150,         // seconds on the clock for sortie 1
  ringRadius: 26,
  runwayLen: 420,
  runwayWid: 46,
  gravityDip: 9,          // sink when throttle is cut (m/s^2)
};

export const MISSIONS = [
  {
    id: 1,
    name: 'Sorti 1 — Antar Surat ke Mercusuar',
    brief: 'Terbang lewat 5 cincin menuju Pulau Mercusuar, lalu mendarat di landasan rumah.',
    rings: 5,
    time: 150,
  },
  {
    id: 2,
    name: 'Sorti 2 — Slalom Kepulauan',
    brief: 'Enam cincin berliku di antara pulau-pulau. Hemat bahan bakar, jangan menabrak karang.',
    rings: 6,
    time: 170,
  },
  {
    id: 3,
    name: 'Sorti 3 — Badai Senja',
    brief: 'Tujuh cincin, angin kencang, bahan bakar tipis. Mendarat sempurna untuk bonus besar.',
    rings: 7,
    time: 190,
  },
];

// Sunset palette, shared by sky, sea and instruments so the whole game
// reads as one dusk, not a collage of hues.
export const PALETTE = {
  skyTop: '#2a1450',
  skyMid: '#7a2d63',
  skyLow: '#e8703f',
  sunCore: '#ffe9a8',
  sunGlow: '#ff9a3d',
  seaFar: '#5a2d63',
  seaNear: '#1d3a5e',
  seaGlint: '#ffb347',
  sand: '#e8c98a',
  palm: '#2e7d4f',
  leaf: '#3fae6a',
  rock: '#6b4a3a',
};
