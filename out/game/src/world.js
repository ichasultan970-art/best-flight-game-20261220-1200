// Kurir Senja — world generation. One seed builds the whole archipelago:
// home island with the runway, a chain of islands along the route, the
// lighthouse island at the far end, the rings of the current mission, and
// the clouds. Nothing here is placed by hand per frame; main.js asks for
// the world once per mission and render.js only projects what it returns.
import { CFG } from './config.js';
import { mulberry32, range } from './random.js';

export function buildWorld(seed, mission) {
  const rng = mulberry32(seed * 7919 + mission.id * 131);
  const islands = [];
  const L = CFG.worldLength;

  // Home island: wide, flat, runway along its spine at z = 0.
  islands.push({
    x: 0, z: 60, r: 340, h: 26, kind: 'home',
    palms: 14, name: 'Pulau Rumah',
  });

  // Mid-route islands, kept off the ring line so a ring never hides
  // inside a hill. Each gets palms and a couple of rocks.
  const spots = [
    { z: 0.16, x: -420 }, { z: 0.22, x: 380 }, { z: 0.34, x: -300 },
    { z: 0.42, x: 480 }, { z: 0.52, x: -460 }, { z: 0.60, x: 300 },
    { z: 0.70, x: -360 }, { z: 0.80, x: 430 }, { z: 0.88, x: -280 },
  ];
  for (const s of spots) {
    islands.push({
      x: s.x + range(rng, -60, 60),
      z: Math.round(L * s.z),
      r: range(rng, 120, 210),
      h: range(rng, 18, 46),
      kind: 'isle',
      palms: Math.floor(range(rng, 4, 11)),
      name: '',
    });
  }

  // Lighthouse island at the far end, taller, with the lighthouse itself.
  islands.push({
    x: 60, z: L - 120, r: 260, h: 64, kind: 'light',
    palms: 8, name: 'Pulau Mercusuar',
  });

  // Rings: a gentle slalom down the route, altitudes the pilot can
  // actually reach, never inside an island.
  const rings = [];
  const n = mission.rings;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 1);
    const z = Math.round(500 + t * (L - 900));
    const x = Math.round(Math.sin(t * Math.PI * 2.2) * 260);
    const y = Math.round(70 + Math.sin(t * Math.PI * 1.4) * 55 + range(rng, -8, 8));
    rings.push({ x, y, z, r: CFG.ringRadius, passed: false, index: i });
  }

  // Clouds: soft billboards drifting above the sea, three height bands.
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      x: range(rng, -CFG.worldHalf, CFG.worldHalf),
      y: range(rng, 150, 240),
      z: range(rng, 200, L),
      s: range(rng, 60, 170),
      a: range(rng, 0.35, 0.8),
    });
  }

  // Gulls: a few birds circling the home island, pure ambience.
  const gulls = [];
  for (let i = 0; i < 7; i++) {
    gulls.push({
      cx: range(rng, -260, 260), cz: range(rng, -40, 320),
      r: range(rng, 40, 120), h: range(rng, 55, 110),
      ph: range(rng, 0, Math.PI * 2), sp: range(rng, 0.25, 0.6),
    });
  }

  return { seed, mission, islands, rings, clouds, gulls };
}

// Runway strip on the home island: four corners in world space, so
// render.js can project it like any other ground quad.
export function runwayQuad() {
  const w = CFG.runwayWid / 2;
  const len = CFG.runwayLen;
  return [
    { x: -w, y: 2, z: -40 },
    { x: w, y: 2, z: -40 },
    { x: w, y: 2, z: len - 40 },
    { x: -w, y: 2, z: len - 40 },
  ];
}

// Next ring the pilot must fly through, or null when the route is done.
export function nextRing(world) {
  return world.rings.find((r) => !r.passed) ?? null;
}

// Distance from the plane to the centre of the next ring, in metres.
export function ringDistance(plane, ring) {
  if (!ring) return 0;
  const dx = ring.x - plane.x;
  const dy = ring.y - plane.y;
  const dz = ring.z - plane.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
