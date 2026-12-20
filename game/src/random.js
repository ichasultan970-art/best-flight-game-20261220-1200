// Kurir Senja — seeded RNG. Every world layout comes from one seed, so a
// screenshot scene (?shot=...&seed=N) renders the same islands every time
// and two runs of the game never disagree about where a ring sits.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Smooth 1-D noise for the sea swell and the island silhouettes: a few
// octaves of value noise, cheap and deterministic per seed.
export function makeNoise(seed) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(256);
  for (let i = 0; i < 256; i++) grid[i] = rng();
  const at = (x) => {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = grid[((xi % 256) + 256) % 256];
    const b = grid[(((xi + 1) % 256) + 256) % 256];
    const u = xf * xf * (3 - 2 * xf);
    return a + (b - a) * u;
  };
  return (x) => 0.6 * at(x) + 0.3 * at(x * 2.7 + 13.1) + 0.1 * at(x * 6.3 + 71.7);
}
