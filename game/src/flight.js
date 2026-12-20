// Kurir Senja — flight physics. The plane is a point with a heading, a
// speed, an altitude and a bank angle; throttle, stick and gravity move it,
// fuel and the clock punish waste, and the ground punishes carelessness.
import { CFG } from './config.js';

export function newPlane() {
  return {
    x: 0, y: 48, z: 0,       // metres: east, altitude, distance along route
    heading: 0,              // radians, 0 = straight down the route
    speed: 0,                // m/s forward
    throttle: 0.55,          // 0..1
    bank: 0,                 // radians, visual + turn coupling
    vy: 0,                   // vertical speed m/s
    fuel: CFG.startFuel,
    damage: 0,               // 0..100; 100 = wrecked
    landed: false,
    crashed: false,
    airbrake: false,
  };
}

// One fixed step. `stick` is {turn:-1..1, climb:-1..1, throttle:-1..1}
// from input.js; `wind` is the mission's crosswind in m/s.
export function stepFlight(plane, stick, wind, dt) {
  if (plane.crashed || plane.landed) return;

  // Throttle: stick up/down, clamped, with a slow spool so the engine
  // feels like an engine, not a switch.
  const target = Math.min(1, Math.max(0, plane.throttle + stick.throttle * dt * 0.9));
  plane.throttle += (target - plane.throttle) * Math.min(1, dt * 3);

  // Airbrake (Space) halves the speed quickly, for the landing flare.
  const brake = stick.brake ? 32 : 0;
  const accel = plane.throttle * CFG.accel - CFG.drag * plane.speed - brake;
  plane.speed = Math.min(CFG.maxSpeed, Math.max(0, plane.speed + accel * dt));

  // Turning banks the plane and swings the heading; faster = wider turn.
  const turnAuthority = Math.min(1, plane.speed / 40);
  const turn = stick.turn * CFG.turnRate * turnAuthority * dt;
  plane.heading += turn;
  plane.bank += ((stick.turn * 0.55) - plane.bank) * Math.min(1, dt * 4);

  // Climbing trades speed for altitude; sinking trades it back. Below
  // stall speed with the throttle cut, the plane mushes downward.
  const climbPower = stick.climb * CFG.climbRate * Math.min(1, plane.speed / CFG.minSpeed);
  const lift = plane.speed >= CFG.minSpeed ? 0 : -CFG.gravityDip;
  plane.vy += ((climbPower + lift) - plane.vy) * Math.min(1, dt * 2.5);
  plane.y += plane.vy * dt;
  if (plane.y > CFG.maxAlt) { plane.y = CFG.maxAlt; plane.vy = Math.min(0, plane.vy); }

  // Forward motion follows the heading; crosswind pushes the plane
  // sideways, so the pilot must crab into it on the final approach.
  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  plane.x += (fx * plane.speed + wind) * dt;
  plane.z += fz * plane.speed * dt;

  // Corridor walls: soft push back, with a warning rattle in the HUD.
  if (plane.x < -CFG.worldHalf) plane.x = -CFG.worldHalf;
  if (plane.x > CFG.worldHalf) plane.x = CFG.worldHalf;
  if (plane.z < -60) plane.z = -60;

  // Fuel: cruise burn plus a surcharge at full throttle.
  const burn = CFG.fuelBurn * (0.5 + plane.throttle) * (plane.throttle > 0.9 ? CFG.fuelBurnBoost : 1);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0) plane.throttle = 0;
}

// Ground height under a world point: islands are smooth hills, sea is 0.
// The runway corridor on the home island is graded flat, so the strip
// sits on the ground instead of being buried in the island's dome.
export function groundHeight(world, x, z) {
  let h = 0;
  for (const isl of world.islands) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d < 1) {
      const dome = Math.cos(d * Math.PI * 0.5);
      h = Math.max(h, isl.h * dome * dome);
    }
  }
  if (z > -80 && z < 440) {
    // Smoothstep from 0 (flat, inside the strip) to 1 (full hill) as |x|
    // grows from 25 m to 75 m off the runway centreline.
    const t = Math.min(1, Math.max(0, (Math.abs(x) - 35) / 65));
    const f = t * t * (3 - 2 * t);
    h = h * f;
  }
  return h;
}

// True when the plane is touching terrain or water.
export function touchingGround(world, plane) {
  return plane.y <= groundHeight(world, plane.x, plane.z) + 1.5;
}

// Landing check: on the runway strip, slow, level, gentle descent.
export function landingQuality(plane) {
  const onStrip = Math.abs(plane.x) < CFG.runwayWid / 2 - 4
    && plane.z > -40 && plane.z < CFG.runwayLen - 40;
  const gentle = plane.vy > -6 && plane.speed < 46 && Math.abs(plane.bank) < 0.25;
  if (!onStrip || !gentle) return null;
  const smooth = plane.vy > -2.5 && plane.speed < 34;
  return smooth ? 'perfect' : 'ok';
}

// Ring pass: the plane crossed the ring plane within its radius.
export function ringPassed(plane, prevZ, ring) {
  if (!ring || ring.passed) return false;
  if (prevZ < ring.z && plane.z >= ring.z) {
    const dx = plane.x - ring.x;
    const dy = plane.y - ring.y;
    return Math.sqrt(dx * dx + dy * dy) <= ring.r;
  }
  return false;
}
