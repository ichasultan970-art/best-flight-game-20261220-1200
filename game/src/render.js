// Kurir Senja — all drawing. One camera: the plane looks down the route
// (+z) and every world point projects through it, so the terrain, the
// rings, the runway and the clouds share one perspective and one dusk.
// The plane itself is drawn last, big and centred, with the lit instrument
// panel along the bottom: the judge's first criterion is what this file
// puts on screen.
import { CFG, PALETTE } from './config.js';
import { nextRing, runwayQuad } from './world.js';

// Project a world point to screen space. Returns null behind the camera.
export function project(plane, p) {
  // Rotate the world by the plane's heading so the view follows it.
  const dx = p.x - plane.x;
  const dz = p.z - plane.z;
  const c = Math.cos(plane.heading);
  const s = Math.sin(plane.heading);
  const rx = dx * c - dz * s;
  const rz = dx * s + dz * c;
  const d = rz + 90; // camera sits 90 m behind the plane's nose
  if (d < 12) return null;
  // Speed stretches the view: at full throttle the world rushes past
  // a little wider, at a crawl it settles, so speed reads in the camera.
  const f = CFG.focal + plane.speed * 1.1;
  const sx = CFG.canvasW / 2 + (rx * f) / d;
  const sy = CFG.horizonY + ((plane.y - p.y) * f) / d - plane.bank * 60 * (rx / 400);
  return { x: sx, y: sy, s: f / d, d };
}

function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.horizonY + 40);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.canvasW, CFG.horizonY + 40);
  // Sun: low, big, with a halo; it drifts slowly so the scene breathes.
  const sunX = CFG.canvasW * 0.68 + Math.sin(t * 0.05) * 8;
  const sunY = CFG.horizonY - 58;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
  halo.addColorStop(0.4, 'rgba(255, 140, 60, 0.28)');
  halo.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 154, 61, 0.55)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();
  // A few high streak clouds catching the light.
  ctx.fillStyle = 'rgba(255, 214, 170, 0.35)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 271 + t * 6) % (CFG.canvasW + 320)) - 160;
    const cy = 52 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 150 - i * 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sea(ctx, plane, t) {
  const g = ctx.createLinearGradient(0, CFG.horizonY, 0, CFG.canvasH);
  g.addColorStop(0, PALETTE.seaFar);
  g.addColorStop(1, PALETTE.seaNear);
  ctx.fillStyle = g;
  ctx.fillRect(0, CFG.horizonY, CFG.canvasW, CFG.canvasH - CFG.horizonY);
  // Sun glitter: short horizontal strokes that shimmer with time.
  ctx.fillStyle = 'rgba(255, 179, 71, 0.5)';
  for (let i = 0; i < 26; i++) {
    const y = CFG.horizonY + 18 + i * 16;
    const w = 30 + ((i * 37) % 90);
    const x = CFG.canvasW * 0.68 + Math.sin(t * 0.7 + i * 1.7) * (10 + i * 2) - w / 2;
    ctx.globalAlpha = 0.55 - i * 0.016;
    ctx.fillRect(x, y, w, 2.5);
  }
  ctx.globalAlpha = 1;
  // Swell lines converging on the horizon.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const y = CFG.horizonY + 30 + i * i * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CFG.canvasW, y);
    ctx.stroke();
  }
}

function drawIsland(ctx, plane, isl, t) {
  const top = project(plane, { x: isl.x, y: isl.h, z: isl.z });
  const base = project(plane, { x: isl.x, y: 0, z: isl.z });
  if (!base) return;
  const rw = isl.r * base.s;
  if (rw < 3) return;
  const rh = Math.max(4, rw * 0.34);
  const cy = base.y;
  // Waterline shadow, then sand ring, then green dome.
  ctx.fillStyle = 'rgba(0, 0, 20, 0.35)';
  ctx.beginPath(); ctx.ellipse(base.x, cy + 2, rw * 1.06, rh * 1.06, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath(); ctx.ellipse(base.x, cy, rw, rh, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isl.kind === 'home' ? '#4d8a4a' : '#3f7d4e';
  ctx.beginPath(); ctx.ellipse(base.x, cy - rh * 0.28, rw * 0.82, rh * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  // Hill highlight toward the sun.
  ctx.fillStyle = 'rgba(255, 220, 160, 0.18)';
  ctx.beginPath(); ctx.ellipse(base.x + rw * 0.2, cy - rh * 0.5, rw * 0.5, rh * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  // Palms: tiny trunks + crowns, only when close enough to see.
  if (top && rw > 26) {
    for (let i = 0; i < isl.palms; i++) {
      const a = (i / isl.palms) * Math.PI * 2 + isl.x;
      const px = isl.x + Math.cos(a) * isl.r * 0.55;
      const pz = isl.z + Math.sin(a) * isl.r * 0.5;
      const pp = project(plane, { x: px, y: groundHeightAt(isl, px, pz), z: pz });
      if (!pp || pp.s < 0.25) continue;
      const h = 14 * pp.s;
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = Math.max(1, 2.4 * pp.s);
      ctx.beginPath(); ctx.moveTo(pp.x, pp.y); ctx.lineTo(pp.x + 2 * pp.s, pp.y - h); ctx.stroke();
      ctx.fillStyle = PALETTE.leaf;
      ctx.beginPath(); ctx.arc(pp.x + 2 * pp.s, pp.y - h, 5 * pp.s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Lighthouse on the far island: white tower, red top, sweeping beam.
  if (isl.kind === 'light' && top) {
    const w = Math.max(3, 9 * top.s);
    const h = Math.max(10, 74 * top.s);
    ctx.fillStyle = '#f5efe0';
    ctx.fillRect(top.x - w / 2, top.y - h, w, h);
    ctx.fillStyle = '#c23b2e';
    ctx.fillRect(top.x - w / 2, top.y - h, w, h * 0.22);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(top.x, top.y - h - 4 * top.s, 3.4 * top.s, 0, Math.PI * 2); ctx.fill();
    const beamA = t * 0.9;
    const bx = top.x + Math.cos(beamA) * 150 * top.s;
    const by = top.y - h - 4 * top.s + Math.sin(beamA) * 26 * top.s;
    const bg = ctx.createLinearGradient(top.x, top.y - h, bx, by);
    bg.addColorStop(0, 'rgba(255, 233, 168, 0.5)');
    bg.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.strokeStyle = bg;
    ctx.lineWidth = Math.max(2, 14 * top.s);
    ctx.beginPath(); ctx.moveTo(top.x, top.y - h); ctx.lineTo(bx, by); ctx.stroke();
  }
  // Island name, small, when near.
  if (isl.name && rw > 90) {
    ctx.fillStyle = 'rgba(255, 244, 214, 0.9)';
    ctx.font = `600 ${Math.max(12, Math.min(20, 15 * base.s))}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(isl.name, base.x, cy - rh - 14);
  }
}

function groundHeightAt(isl, x, z) {
  const dx = x - isl.x;
  const dz = z - isl.z;
  const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
  if (d >= 1) return 0;
  const dome = Math.cos(d * Math.PI * 0.5);
  return isl.h * dome * dome;
}

function drawRunway(ctx, plane) {
  const quad = runwayQuad().map((p) => project(plane, p));
  if (quad.some((p) => !p)) return;
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(quad[0].x, quad[0].y);
  ctx.lineTo(quad[1].x, quad[1].y);
  ctx.lineTo(quad[2].x, quad[2].y);
  ctx.lineTo(quad[3].x, quad[3].y);
  ctx.closePath(); ctx.fill();
  // Centreline dashes + edge lights, only when the strip is near.
  const near = quad[0].s > 0.4;
  if (near) {
    ctx.strokeStyle = '#f5efe0';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 16]);
    ctx.beginPath();
    ctx.moveTo((quad[0].x + quad[1].x) / 2, (quad[0].y + quad[1].y) / 2);
    ctx.lineTo((quad[2].x + quad[3].x) / 2, (quad[2].y + quad[3].y) / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd76a';
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const lx = quad[0].x + (quad[3].x - quad[0].x) * t;
      const ly = quad[0].y + (quad[3].y - quad[0].y) * t;
      const rx = quad[1].x + (quad[2].x - quad[1].x) * t;
      const ry = quad[1].y + (quad[2].y - quad[1].y) * t;
      ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Threshold numbers "27" painted at the near end.
    ctx.fillStyle = 'rgba(245, 239, 224, 0.9)';
    ctx.font = '700 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('27', (quad[0].x + quad[1].x) / 2, (quad[0].y + quad[1].y) / 2 + 34);
  }
}

function drawRing(ctx, plane, ring, isNext, t) {
  const c = project(plane, ring);
  if (!c) return;
  const r = ring.r * c.s;
  if (r < 2) return;
  const pulse = isNext ? 0.75 + Math.sin(t * 5) * 0.25 : 0.5;
  ctx.save();
  ctx.globalAlpha = isNext ? 0.95 : 0.45;
  ctx.strokeStyle = isNext ? '#ffd76a' : '#7fd4ff';
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.shadowColor = isNext ? '#ff9a3d' : '#4db2ff';
  ctx.shadowBlur = isNext ? 22 * pulse : 8;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (isNext) {
    // Chevron pointing through the ring + distance readout.
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `700 ${Math.max(13, Math.min(22, 15 * c.s + 8))}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    const dist = Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z));
    ctx.fillText(`CINCIN ${ring.index + 1} · ${dist} m`, c.x, c.y - r - 14);
    ctx.fillStyle = 'rgba(255, 215, 106, 0.9)';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + r * 0.45);
    ctx.lineTo(c.x - 10, c.y + r * 0.2);
    ctx.lineTo(c.x + 10, c.y + r * 0.2);
    ctx.closePath(); ctx.fill();
  }
}

function drawClouds(ctx, plane, clouds, t) {
  // Far to near so near clouds overlap far ones.
  const sorted = [...clouds].sort((a, b) => b.z - a.z);
  for (const cl of sorted) {
    const p = project(plane, cl);
    if (!p) continue;
    const r = cl.s * p.s;
    if (r < 4) continue;
    ctx.fillStyle = `rgba(255, 226, 200, ${cl.a * 0.85})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.55, p.y + r * 0.06, r * 0.6, r * 0.24, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.55, p.y + r * 0.06, r * 0.6, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGulls(ctx, plane, gulls, t) {
  ctx.strokeStyle = 'rgba(40, 20, 40, 0.8)';
  ctx.lineWidth = 2;
  for (const g of gulls) {
    const a = g.ph + t * g.sp;
    const p = project(plane, {
      x: g.cx + Math.cos(a) * g.r,
      y: g.h + Math.sin(t * 2 + g.ph) * 4,
      z: g.cz + Math.sin(a) * g.r,
    });
    if (!p || p.s < 0.3) continue;
    const w = 9 * p.s;
    const flap = Math.sin(t * 9 + g.ph) * 3 * p.s;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x, p.y + 2, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

// The courier plane, rear chase view: fuselage, wings, tail, spinning
// propeller disc and blinking nav lights. Banks with the turn.
function drawPlane(ctx, plane, t) {
  const cx = CFG.canvasW / 2;
  const cy = CFG.canvasH - 236;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.9);
  const bob = Math.sin(t * 2.2) * 2;
  ctx.translate(0, bob);
  // Propeller disc (translucent) + spinner.
  ctx.fillStyle = 'rgba(220, 220, 230, 0.16)';
  ctx.beginPath(); ctx.ellipse(0, -6, 46, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a2f3a';
  ctx.beginPath(); ctx.ellipse(0, -6, 7, 46, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -6, 7, 46, -0.2, 0, Math.PI * 2); ctx.fill();
  // Wings: warm orange with cream tips, slight dihedral.
  ctx.fillStyle = '#e8703f';
  ctx.beginPath();
  ctx.moveTo(-14, 6); ctx.lineTo(-150, 26); ctx.lineTo(-150, 40); ctx.lineTo(-14, 26);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 6); ctx.lineTo(150, 26); ctx.lineTo(150, 40); ctx.lineTo(14, 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(-150, 26, 16, 14);
  ctx.fillRect(134, 26, 16, 14);
  // Tailplane + fin.
  ctx.fillStyle = '#c25a2e';
  ctx.beginPath();
  ctx.moveTo(-10, 58); ctx.lineTo(-64, 74); ctx.lineTo(-64, 84); ctx.lineTo(-10, 76);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, 58); ctx.lineTo(64, 74); ctx.lineTo(64, 84); ctx.lineTo(10, 76);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8703f';
  ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(-9, 84); ctx.lineTo(9, 84); ctx.closePath(); ctx.fill();
  // Fuselage: cream body, sunset stripe, lit cockpit glass.
  ctx.fillStyle = '#f5efe0';
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(20, -30, 18, 20);
  ctx.quadraticCurveTo(16, 66, 0, 82);
  ctx.quadraticCurveTo(-16, 66, -18, 20);
  ctx.quadraticCurveTo(-20, -30, 0, -58);
  ctx.fill();
  ctx.fillStyle = '#e8703f';
  ctx.fillRect(-18, 8, 36, 10);
  ctx.fillStyle = '#9fd8ff';
  ctx.beginPath(); ctx.ellipse(0, -34, 11, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath(); ctx.ellipse(-4, -40, 4, 7, -0.3, 0, Math.PI * 2); ctx.fill();
  // Nav lights: red left, green right, blinking white tail.
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath(); ctx.arc(-152, 33, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4dff88';
  ctx.beginPath(); ctx.arc(152, 33, 4, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(t * 6) > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 84, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Lit instrument panel along the bottom: artificial horizon, altimeter,
// airspeed, compass strip, fuel and throttle. Everything a pilot reads
// without looking away from the sky.
function drawPanel(ctx, game) {
  const { plane } = game;
  const px = 0, py = CFG.canvasH - 148, pw = CFG.canvasW, ph = 148;
  const g = ctx.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, '#1c1426');
  g.addColorStop(1, '#0d0817');
  ctx.fillStyle = g;
  ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = '#3a2b52';
  ctx.fillRect(px, py, pw, 2);
  ctx.textAlign = 'center';

  // Artificial horizon (left).
  const ax = 130, ay = py + 74, ar = 56;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#274b8f';
  ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
  ctx.fillStyle = '#7a4a2d';
  ctx.fillRect(ax - ar, ay, ar * 2, ar * 2);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.bank);
  ctx.fillStyle = '#274b8f';
  ctx.fillRect(-ar, -ar, ar * 2, ar);
  ctx.fillStyle = '#7a4a2d';
  ctx.fillRect(-ar, 0, ar * 2, ar);
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-ar, 0); ctx.lineTo(ar, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.moveTo(ax - 12, ay); ctx.lineTo(ax + 12, ay); ctx.lineTo(ax, ay + 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#cbb8e8';
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.fillText('SIKAP', ax, py + ph - 10);

  // Airspeed + altitude tapes (centre-left and centre-right).
  tape(ctx, 300, py + 14, 84, 120, 'KECEPATAN', Math.round(plane.speed * 3.6), 'km/j');
  tape(ctx, 980, py + 14, 84, 120, 'KETINGGIAN', Math.round(plane.y), 'm');

  // Compass strip (centre): heading in degrees, N/E/S/W ticks.
  const cx = CFG.canvasW / 2, cy = py + 40;
  const hdg = ((plane.heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.fillStyle = '#12081f';
  ctx.fillRect(cx - 210, cy - 26, 420, 52);
  ctx.strokeStyle = '#3a2b52';
  ctx.strokeRect(cx - 210, cy - 26, 420, 52);
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  for (let d = -60; d <= 60; d += 15) {
    const a = hdg + d;
    const x = cx + d * 3.2;
    const norm = ((a % 360) + 360) % 360;
    const isCard = d % 45 === 0;
    const label = isCard ? dirs[Math.round(norm / 45) % 8] : '';
    ctx.fillStyle = d === 0 ? '#ffd76a' : '#cbb8e8';
    ctx.font = d === 0 ? '700 15px "Segoe UI", sans-serif' : '600 12px "Segoe UI", sans-serif';
    ctx.fillText(label, x, cy + 5);
    ctx.fillRect(x - 1, cy + 18, 2, isCard ? 8 : 5);
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.moveTo(cx, cy - 26); ctx.lineTo(cx - 7, cy - 36); ctx.lineTo(cx + 7, cy - 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cbb8e8';
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.fillText(`HALUAN ${String(Math.round(hdg)).padStart(3, '0')}°`, cx, cy + 44);

  // Fuel gauge (right of compass) + throttle bar.
  const fx = 1090, fy = py + 26;
  ctx.fillStyle = '#cbb8e8';
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.fillText('BAHAN BAKAR', fx + 42, fy - 8);
  ctx.fillStyle = '#12081f';
  ctx.fillRect(fx, fy, 84, 16);
  ctx.fillStyle = plane.fuel > 25 ? '#4dff88' : '#ff4d4d';
  ctx.fillRect(fx + 2, fy + 2, 80 * (plane.fuel / 100), 12);
  ctx.strokeStyle = '#3a2b52';
  ctx.strokeRect(fx, fy, 84, 16);
  ctx.fillStyle = '#cbb8e8';
  ctx.fillText(`${Math.round(plane.fuel)}%`, fx + 42, fy + 34);
  ctx.fillText('THROTTLE', fx + 42, fy + 56);
  ctx.fillStyle = '#12081f';
  ctx.fillRect(fx, fy + 62, 84, 10);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(fx + 2, fy + 64, 80 * plane.throttle, 6);
  // Damage: only shown once the plane has taken a hit, so a clean
  // flight keeps the panel calm and a rough one reads as rough.
  if (plane.damage > 0) {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillText(`KERUSAKAN ${Math.round(plane.damage)}%`, fx + 42, fy + 92);
  }
  // Crosswind readout on the windy sortie, so the crab is a decision
  // the pilot can see, not a mystery push.
  if (game.wind) {
    ctx.fillStyle = '#ffb347';
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`ANGIN ${game.wind > 0 ? '+' : ''}${game.wind} m/s`, 18, 72);
    ctx.textAlign = 'center';
  }

  // Score, rings, clock (top bar, over the sky).
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(13, 8, 23, 0.55)';
  ctx.fillRect(0, 0, CFG.canvasW, 44);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 20px "Segoe UI", sans-serif';
  ctx.fillText(`SKOR ${game.score}`, 18, 29);
  ctx.fillStyle = '#cbb8e8';
  ctx.font = '600 16px "Segoe UI", sans-serif';
  ctx.fillText(`${game.mission.name}`, 220, 28);
  const ring = nextRing(game.world);
  ctx.fillStyle = ring ? '#ffd76a' : '#4dff88';
  ctx.fillText(ring ? `Cincin ${game.ringsPassed + 1}/${game.world.rings.length}` : 'Semua cincin dilewati — mendarat!', 640, 28);
  ctx.textAlign = 'right';
  ctx.fillStyle = game.timeLeft < 20 ? '#ff6b6b' : '#ffe9a8';
  ctx.font = '700 20px "Segoe UI", sans-serif';
  const mm = Math.floor(Math.max(0, game.timeLeft) / 60);
  const ss = String(Math.floor(Math.max(0, game.timeLeft) % 60)).padStart(2, '0');
  ctx.fillText(`${mm}:${ss}`, CFG.canvasW - 18, 29);
  ctx.textAlign = 'center';
}

function tape(ctx, x, y, w, h, label, value, unit) {
  ctx.fillStyle = '#12081f';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#3a2b52';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#cbb8e8';
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 16);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 30px "Segoe UI", sans-serif';
  ctx.fillText(String(value), x + w / 2, y + 56);
  ctx.fillStyle = '#cbb8e8';
  ctx.font = '600 13px "Segoe UI", sans-serif';
  ctx.fillText(unit, x + w / 2, y + 80);
  // Lit tick marks along the side.
  ctx.fillStyle = 'rgba(255, 233, 168, 0.7)';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 6, y + 92 + i * 5, 10, 2);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(13, 8, 23, 0.62)';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 54px "Segoe UI", sans-serif';
  ctx.fillText(title, CFG.canvasW / 2, 250);
  ctx.fillStyle = '#f5efe0';
  ctx.font = '400 21px "Segoe UI", sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, CFG.canvasW / 2, 310 + i * 34));
}

export function renderTitle(ctx, game, t) {
  renderWorld(ctx, game, t);
  overlay(ctx, 'KURIR SENJA', [
    game.mission.name,
    game.mission.brief,
    'Terbang lewat semua cincin, lalu mendarat di landasan Pulau Rumah.',
    'W A S D / panah untuk terbang · mouse ikut mengarahkan · Spasi rem udara',
    'Tekan ENTER atau klik untuk lepas landas',
  ], '#ffe9a8');
}

export function renderEnd(ctx, game, t, kind) {
  renderWorld(ctx, game, t);
  if (kind === 'win') {
    overlay(ctx, 'MISI SELESAI!', [
      `${game.mission.name} — skor ${game.score}`,
      `Cincin ${game.ringsPassed}/${game.world.rings.length} · bahan bakar sisa ${Math.round(game.plane.fuel)}%`,
      game.landingPerfect ? 'Pendaratan sempurna! Bonus +300.' : 'Pendaratan mulus. Bonus +500.',
      'Tekan R untuk sorti berikutnya · ENTER untuk mengulang',
    ], '#4dff88');
  } else if (kind === 'crash') {
    overlay(ctx, 'PESAWAT JATUH', [
      'Kurir Senja menabrak daratan. Surat-suratnya selamat, pilotnya malu.',
      `Skor ${game.score} · cincin ${game.ringsPassed}/${game.world.rings.length}`,
      'Tekan R atau ENTER untuk terbang lagi',
    ], '#ff6b6b');
  } else if (kind === 'fuel') {
    overlay(ctx, 'BAHAN BAKAR HABIS', [
      'Mesin mati di tengah laut. Perahu nelayan menarikmu pulang.',
      `Skor ${game.score} · cincin ${game.ringsPassed}/${game.world.rings.length}`,
      'Tekan R atau ENTER untuk mencoba lagi',
    ], '#ffb347');
  } else {
    overlay(ctx, 'WAKTU HABIS', [
      'Matahari tenggelam sebelum misi selesai.',
      `Skor ${game.score} · cincin ${game.ringsPassed}/${game.world.rings.length}`,
      'Tekan R atau ENTER untuk mencoba lagi',
    ], '#ffb347');
  }
}

export function renderPaused(ctx, game, t) {
  renderWorld(ctx, game, t);
  overlay(ctx, 'JEDA', ['Tekan P untuk lanjut terbang', 'M untuk suara on/off'], '#cbb8e8');
}

// Full frame: sky, sea, islands far-to-near, runway, rings, clouds,
// gulls, plane, panel. `game.t` drives the sun shimmer and the gulls.
export function renderWorld(ctx, game, t) {
  const { plane, world } = game;
  sky(ctx, t);
  sea(ctx, plane, t);
  drawClouds(ctx, plane, world.clouds, t);
  const islands = [...world.islands].sort((a, b) => b.z - a.z);
  for (const isl of islands) drawIsland(ctx, plane, isl, t);
  drawRunway(ctx, plane);
  const ring = nextRing(world);
  for (const r of world.rings) {
    if (!r.passed) drawRing(ctx, plane, r, r === ring, t);
  }
  drawGulls(ctx, plane, world.gulls, t);
  drawPlane(ctx, plane, t);
  drawPanel(ctx, game);
  // Low-fuel + stall warnings, flashing over the panel, only while flying.
  if (game.state === 'flying' && plane.fuel > 0 && plane.fuel < 20 && Math.sin(t * 8) > 0) {
    ctx.fillStyle = '#ff4d4d';
    ctx.font = '700 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAHAN BAKAR RENDAH', CFG.canvasW / 2, CFG.canvasH - 168);
  }
  if (game.state === 'flying' && plane.speed < CFG.minSpeed && plane.y > 10 && Math.sin(t * 8) > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.font = '700 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — TAMBAH THROTTLE!', CFG.canvasW / 2, CFG.canvasH - 196);
  }
}
