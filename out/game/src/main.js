// Kurir Senja — game loop, states and scoring. States: title → flying →
// paused / win / crash / fuel / time. A mission is won by flying every
// ring and landing on the home runway before the clock or the fuel runs
// out; the next sortie reuses the same plane with a harder route.
import { CFG, MISSIONS } from './config.js';
import { buildWorld, nextRing, ringDistance } from './world.js';
import { newPlane, stepFlight, groundHeight, touchingGround, landingQuality, ringPassed } from './flight.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld, renderTitle, renderEnd, renderPaused } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

export const game = {
  missionIndex: 0,
  mission: MISSIONS[0],
  world: null,
  plane: null,
  state: 'title', // title | flying | paused | win | crash | fuel | time
  score: 0,
  ringsPassed: 0,
  timeLeft: MISSIONS[0].time,
  landingPerfect: false,
  wind: 0,
  seed: 7,
  t: 0,
  message: '',
  messageUntil: 0,
  shot: null,
};

function startMission(index, seed) {
  game.missionIndex = index;
  game.mission = MISSIONS[index];
  game.seed = seed;
  game.world = buildWorld(seed, game.mission);
  game.plane = newPlane();
  game.score = 0;
  game.ringsPassed = 0;
  game.timeLeft = game.mission.time;
  game.landingPerfect = false;
  // Sorti 3 adds a crosswind; the earlier sorties fly in calm dusk air.
  game.wind = index === 2 ? 6 : 0;
  game.state = 'title';
}

function launch() {
  game.plane = newPlane();
  game.state = 'flying';
  audio.click();
}

function restart() {
  startMission(game.missionIndex, game.seed);
  launch();
}

function nextMission() {
  const next = (game.missionIndex + 1) % MISSIONS.length;
  startMission(next, game.seed + 1);
  launch();
}

// One fixed step of the flying state.
function step(dt) {
  const plane = game.plane;
  const prevZ = plane.z;
  stepFlight(plane, input.stick(), game.wind, dt);
  audio.update(plane.throttle, plane.speed, game.state === 'flying');

  // Ring crossing: score, chime, and time back on the clock.
  const ring = nextRing(game.world);
  if (ring && ringPassed(plane, prevZ, ring)) {
    ring.passed = true;
    game.ringsPassed++;
    game.score += CFG.ringScore;
    game.timeLeft += CFG.ringTimeBonus;
    plane.fuel = Math.min(CFG.fuelMax, plane.fuel + 6);
    audio.ring();
    flash(`Cincin ${game.ringsPassed} dilewati! +${CFG.ringScore} · +${CFG.ringTimeBonus} detik · +6 bahan bakar`);
  }

  // Ground contact: a good landing wins the mission, anything else wrecks.
  if (touchingGround(game.world, plane)) {
    const q = landingQuality(plane);
    if (q && !ring) {
      plane.landed = true;
      plane.y = groundHeight(game.world, plane.x, plane.z);
      game.landingPerfect = q === 'perfect';
      game.score += CFG.landScore + (q === 'perfect' ? CFG.perfectLandBonus : 0);
      game.score += Math.round(plane.fuel) * 2;
      game.state = 'win';
      audio.land();
    } else if (q && ring) {
      // Touched down early with rings left: a hard bounce, keep flying.
      plane.damage += 18;
      plane.y = groundHeight(game.world, plane.x, plane.z) + 2;
      plane.vy = 12;
      audio.crash();
      flash('Mendarat di luar landasan — lepas landas lagi!');
      if (plane.damage >= 100) { plane.crashed = true; game.state = 'crash'; }
    } else {
      plane.crashed = true;
      game.state = 'crash';
      audio.crash();
    }
  }

  // Fuel out while airborne: glide down, then the sea takes the plane.
  if (plane.fuel <= 0 && plane.y <= 4) {
    game.state = 'fuel';
  }

  // Clock.
  game.timeLeft -= dt;
  if (game.timeLeft <= 0 && game.state === 'flying') {
    game.timeLeft = 0;
    game.state = 'time';
  }
}

function flash(text) {
  game.message = text;
  game.messageUntil = game.t + 2.4;
}

// Frame: read keys, step, draw. The loop runs on requestAnimationFrame;
// a ?shot= URL instead renders one frozen frame for the screenshots.
function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  game.t += dt;

  if (input.wasPressed('KeyM')) audio.toggle();
  if (game.state === 'title' && (input.wasPressed('Enter') || input.wasPressed('NumpadEnter'))) launch();
  if (game.state === 'flying' && input.wasPressed('KeyP')) { game.state = 'paused'; audio.update(0, 0, false); }
  else if (game.state === 'paused' && input.wasPressed('KeyP')) game.state = 'flying';
  if ((game.state === 'win' || game.state === 'crash' || game.state === 'fuel' || game.state === 'time')) {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter')) restart();
    if (game.state === 'win' && input.wasPressed('KeyN')) nextMission();
  }
  if (game.state === 'flying') step(dt);
  if (game.state === 'title' && input.state.mouseDown) launch();

  draw();
  requestAnimationFrame(frame);
}

function draw() {
  ctx.clearRect(0, 0, CFG.canvasW, CFG.canvasH);
  if (game.state === 'title') renderTitle(ctx, game, game.t);
  else if (game.state === 'paused') renderPaused(ctx, game, game.t);
  else if (game.state === 'win') renderEnd(ctx, game, game.t, 'win');
  else if (game.state === 'crash') renderEnd(ctx, game, game.t, 'crash');
  else if (game.state === 'fuel') renderEnd(ctx, game, game.t, 'fuel');
  else if (game.state === 'time') renderEnd(ctx, game, game.t, 'time');
  else renderWorld(ctx, game, game.t);

  // Toast message over the panel.
  if (game.message && game.t < game.messageUntil && game.state === 'flying') {
    ctx.fillStyle = 'rgba(13, 8, 23, 0.7)';
    const w = ctx.measureText(game.message).width + 36;
    ctx.fillRect((CFG.canvasW - w) / 2, 56, w, 38);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 19px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, CFG.canvasW / 2, 81);
  }
  // Next-ring guide arrow at the top when the ring is off-screen.
  if (game.state === 'flying') {
    const ring = nextRing(game.world);
    if (ring) {
      const d = ringDistance(game.plane, ring);
      ctx.fillStyle = '#cbb8e8';
      ctx.font = '600 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`Cincin berikutnya ${Math.round(d)} m`, CFG.canvasW - 18, 72);
    }
  }
}

// Boot: mission 1, seed 7. A ?shot= URL freezes one deterministic scene.
startMission(0, 7);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? 7);
  applyShot(game, shot, seed);
  game.t = 1.6; // fixed time so shimmer, gulls and sun sit still
  document.getElementById('hint').style.display = 'none';
  draw();
  document.title = `Kurir Senja — shot ${shot}`;
} else {
  requestAnimationFrame(frame);
}
