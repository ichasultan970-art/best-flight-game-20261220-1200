// Kurir Senja — deterministic screenshot scenes. Each ?shot= name places
// the plane, the rings and the clock at one fixed moment, so a screenshot
// is a real render of the game's own code and repeats byte for byte:
//   ?shot=start — title screen over the home island at dusk
//   ?shot=play  — mid-flight, first ring glowing ahead
//   ?shot=ring  — about to thread a ring between two islands
//   ?shot=land  — final approach, runway lights ahead, gear down low
import { CFG } from './config.js';
import { buildWorld } from './world.js';
import { newPlane } from './flight.js';
import { MISSIONS } from './config.js';

export function applyShot(game, shot, seed) {
  game.mission = MISSIONS[0];
  game.missionIndex = 0;
  game.seed = seed;
  game.world = buildWorld(seed, game.mission);
  game.plane = newPlane();
  game.score = 0;
  game.ringsPassed = 0;
  game.timeLeft = game.mission.time;
  game.wind = 0;
  const p = game.plane;

  if (shot === 'start') {
    game.state = 'title';
    p.x = 0; p.y = 118; p.z = -320; p.speed = 0; p.throttle = 0.55;
  } else if (shot === 'play') {
    game.state = 'flying';
    p.x = -24; p.y = 92; p.z = 700; p.speed = 58; p.throttle = 0.72;
    p.heading = 0.06; p.bank = 0.12;
    game.score = 150; game.ringsPassed = 1; game.timeLeft = 132;
    game.world.rings[0].passed = true;
  } else if (shot === 'ring') {
    game.state = 'flying';
    const r = game.world.rings[2];
    p.x = r.x - 18; p.y = r.y + 4; p.z = r.z - 220;
    p.speed = 66; p.throttle = 0.8; p.heading = 0.05; p.bank = 0.08;
    game.score = 300; game.ringsPassed = 2; game.timeLeft = 118;
    game.world.rings[0].passed = true;
    game.world.rings[1].passed = true;
  } else if (shot === 'land') {
    game.state = 'flying';
    game.world.rings.forEach((r) => { r.passed = true; });
    p.x = 8; p.y = 26; p.z = -260; p.speed = 34; p.throttle = 0.3;
    p.heading = -0.02; p.bank = -0.04; p.vy = -3;
    game.score = 750; game.ringsPassed = 5; game.timeLeft = 41;
  } else {
    game.state = 'title';
  }
  game.shot = shot;
}
