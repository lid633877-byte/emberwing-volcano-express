// Chase-view pseudo-3D renderer: sunset sky, erupting volcano on the
// horizon, perspective valley floor with a glowing lava river, canyon
// walls, golden rings, cargo pads, thermal columns, ash clouds and a
// big banked aircraft in frame. All art is drawn in code, no assets.

import { REGIONS } from './data.js';
import { terrainHeight, lavaRiverX, clamp, makeRng } from './world.js';

export function project(s, W, H, x, z, alt) {
  const dz = Math.max(1, z - s.z);
  const scale = 620 / dz;
  const horizon = H * 0.42 + (s.alt - 650) * 0.045 + s.pitch * 60;
  return {
    px: W / 2 + (x - s.x) * 900 * scale,
    py: horizon + (s.alt - alt) * scale * 0.27,
    scale,
    dz,
  };
}

export function drawScene(ctx, W, H, s, t) {
  const region = REGIONS[s.mission.region];
  drawSky(ctx, W, H, region, s);
  drawVolcano(ctx, W, H, s, t, region);
  drawValley(ctx, W, H, s, region);
  drawObjectives(ctx, W, H, s, t, region);
  drawClouds(ctx, W, H, s);
  drawCrates(ctx, W, H, s);
  drawAircraft(ctx, W, H, s, t);
  drawEmbers(ctx, W, H, s, t);
}

function drawSky(ctx, W, H, region, s) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, region.sky[0]);
  g.addColorStop(0.55, region.sky[1]);
  g.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun low over the island, huge and warm.
  const sunX = W * 0.78, sunY = H * 0.3;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,210,63,0.85)');
  glow.addColorStop(0.35, 'rgba(255,140,60,0.35)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = region.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 54, 0, Math.PI * 2); ctx.fill();
  // Distant ridge silhouettes.
  ctx.fillStyle = 'rgba(26,11,18,0.55)';
  ridge(ctx, W, H * 0.44, 46, 3);
  ctx.fillStyle = 'rgba(26,11,18,0.8)';
  ridge(ctx, W, H * 0.475, 30, 7);
}

function ridge(ctx, W, baseY, amp, seed) {
  const rng = makeRng(seed * 131);
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= W; x += W / 14) {
    ctx.lineTo(x, baseY - rng() * amp);
  }
  ctx.lineTo(W, baseY + amp);
  ctx.closePath();
  ctx.fill();
}

function drawVolcano(ctx, W, H, s, t, region) {
  // The volcano sits beyond the home strip; it grows as you approach.
  const dist = clamp(1 - s.z / (s.course.length + 2600), 0.25, 1);
  const cx = W * 0.5 - s.x * 60;
  const baseY = H * 0.5;
  const peakY = H * (0.52 - 0.27 * dist);
  const halfW = W * 0.34 * dist;
  const g = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
  g.addColorStop(0, '#3a1c2c');
  g.addColorStop(0.5, '#6b3550');
  g.addColorStop(1, '#2a1420');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY);
  ctx.lineTo(cx - halfW * 0.16, peakY);
  ctx.lineTo(cx + halfW * 0.16, peakY);
  ctx.lineTo(cx + halfW, baseY);
  ctx.closePath();
  ctx.fill();
  // Crater glow and lava runs down the cone.
  ctx.fillStyle = region.lava;
  ctx.beginPath();
  ctx.ellipse(cx, peakY, halfW * 0.17, 12 * dist + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = region.lava;
  ctx.lineWidth = 5 * dist + 2;
  ctx.lineCap = 'round';
  for (const off of [-0.08, 0.02, 0.1]) {
    ctx.beginPath();
    ctx.moveTo(cx + halfW * off, peakY + 6);
    ctx.quadraticCurveTo(cx + halfW * (off * 2.4), (peakY + baseY) / 2, cx + halfW * (off * 3.6), baseY);
    ctx.stroke();
  }
  // Smoke plume drifting sideways.
  ctx.fillStyle = 'rgba(40,30,40,0.5)';
  for (let i = 0; i < 7; i++) {
    const px = cx + Math.sin(t * 0.3 + i) * 14 + i * 34;
    const py = peakY - 26 - i * 26;
    ctx.beginPath();
    ctx.ellipse(px, py, 34 + i * 16, 15 + i * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawValley(ctx, W, H, s, region) {
  const horizon = project(s, W, H, 0, s.z + 3400, 0).py;
  // Valley floor: one warm gradient from horizon to the bottom of frame.
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, shadeColor(region.ground, 0.75));
  g.addColorStop(0.45, shadeColor(region.ground, 1.15));
  g.addColorStop(1, shadeColor(region.ground, 1.55));
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, H - horizon);

  // Contour lines sweeping toward the camera give the speed read.
  ctx.lineWidth = 2;
  for (let dz = 3400; dz > 140; dz -= 230) {
    const z = s.z + dz - (s.z % 230);
    const y = project(s, W, H, 0, z, 0).py;
    if (y < horizon || y > H) continue;
    ctx.strokeStyle = `rgba(255,180,110,${0.05 + 0.16 * (1 - dz / 3400)})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  drawCanyonWalls(ctx, W, H, s);
  drawLavaRiver(ctx, W, H, s, region);
  drawFloorRocks(ctx, W, H, s);
  drawHomeStrip(ctx, W, H, s);
}

function drawCanyonWalls(ctx, W, H, s) {
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? 'rgba(23,10,16,0.92)' : 'rgba(30,13,20,0.92)';
    ctx.beginPath();
    const edgeX = side < 0 ? 0 : W;
    ctx.moveTo(edgeX, H);
    for (let dz = 160; dz <= 3400; dz += 270) {
      const z = s.z + dz;
      const top = project(s, W, H, side * 1.04, z, terrainHeight(side, z, s.mission.region));
      ctx.lineTo(clamp(top.px, -80, W + 80), Math.max(top.py, H * 0.3));
    }
    ctx.lineTo(edgeX, H * 0.42);
    ctx.closePath();
    ctx.fill();
    // Rim highlight along the wall crest.
    ctx.strokeStyle = 'rgba(255,150,80,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let dz = 160; dz <= 3400; dz += 270) {
      const z = s.z + dz;
      const top = project(s, W, H, side * 1.04, z, terrainHeight(side, z, s.mission.region));
      const px = clamp(top.px, -80, W + 80), py = Math.max(top.py, H * 0.3);
      if (dz === 160) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

function drawLavaRiver(ctx, W, H, s, region) {
  // Glowing ribbon following the river bend, far to near.
  for (const [widthMul, alpha] of [[2.1, 0.22], [1, 0.95]]) {
    ctx.fillStyle = region.lava;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    const pts = [];
    for (let dz = 3400; dz >= 270; dz -= 170) {
      const z = s.z + dz;
      const p = project(s, W, H, lavaRiverX(z), z, 0);
      const w = Math.min(105, Math.max(2, 78 * p.scale)) * widthMul;
      pts.push({ x: p.px, y: Math.min(p.py, H + 30), w });
    }
    pts.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x - pt.w, pt.y);
      else ctx.lineTo(pt.x - pt.w, pt.y);
    });
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x + pts[i].w, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Bright core line.
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let dz = 3400; dz >= 620; dz -= 170) {
    const z = s.z + dz;
    const p = project(s, W, H, lavaRiverX(z), z, 0);
    if (dz === 3400) ctx.moveTo(p.px, Math.min(p.py, H));
    else ctx.lineTo(p.px, Math.min(p.py, H + 20));
  }
  ctx.stroke();
}

function drawFloorRocks(ctx, W, H, s) {
  ctx.fillStyle = 'rgba(20,10,14,0.8)';
  const base = Math.floor(s.z / 300);
  for (let i = 0; i < 16; i++) {
    const z = (base + i) * 300 + ((i * 137) % 180);
    const dz = z - s.z;
    if (dz < 180 || dz > 3200) continue;
    const side = i % 2 ? 1 : -1;
    const x = side * (0.55 + ((i * 53) % 40) / 100);
    const p = project(s, W, H, x, z, 0);
    const size = Math.min(46, Math.max(3, 42 * p.scale));
    ctx.beginPath();
    ctx.moveTo(p.px - size, p.py);
    ctx.lineTo(p.px - size * 0.3, p.py - size * 0.9);
    ctx.lineTo(p.px + size * 0.5, p.py - size * 0.55);
    ctx.lineTo(p.px + size, p.py);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHomeStrip(ctx, W, H, s) {
  const strip = s.course.strip;
  if (strip.z + strip.len < s.z) return;
  const near = project(s, W, H, strip.x, Math.max(strip.z, s.z + 30), 0);
  const far = project(s, W, H, strip.x, strip.z + strip.len, 0);
  if (far.dz > 3600) return;
  const wNear = Math.min(230, Math.max(6, 150 * near.scale));
  const wFar = Math.max(3, 150 * far.scale);
  ctx.fillStyle = '#232323';
  ctx.beginPath();
  ctx.moveTo(near.px - wNear, near.py);
  ctx.lineTo(near.px + wNear, near.py);
  ctx.lineTo(far.px + wFar, far.py);
  ctx.lineTo(far.px - wFar, far.py);
  ctx.closePath(); ctx.fill();
  // Centreline dashes and edge lights.
  ctx.fillStyle = '#ffd23f';
  for (let i = 0; i < 9; i++) {
    const z = strip.z + 40 + i * 75;
    if (z < s.z + 20) continue;
    const p = project(s, W, H, strip.x, z, 0);
    const w = Math.max(2, 16 * p.scale);
    ctx.fillRect(p.px - w / 2, p.py - w * 0.2, w, Math.max(2, w * 0.5));
    ctx.fillStyle = '#7bf1a8';
    ctx.beginPath(); ctx.arc(p.px - 150 * p.scale, p.py, Math.max(2, 7 * p.scale), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.px + 150 * p.scale, p.py, Math.max(2, 7 * p.scale), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23f';
  }
}

function drawObjectives(ctx, W, H, s, t, region) {
  const sorted = [...s.course.objectives].sort((a, b) => b.z - a.z);
  for (const o of sorted) {
    const dz = o.z - s.z;
    if (dz < -80 || dz > 3400) continue;
    if (o.kind === 'ring') drawRing(ctx, W, H, s, o, t);
    else if (o.kind === 'drop') drawPad(ctx, W, H, s, o, t);
    else drawThermal(ctx, W, H, s, o, t, region);
  }
}

function drawRing(ctx, W, H, s, o, t) {
  const p = project(s, W, H, o.x, o.z, o.alt);
  const r = Math.min(185, Math.max(6, o.r * p.scale));
  const pulse = 1 + Math.sin(t * 4) * 0.03;
  ctx.save();
  ctx.lineWidth = Math.max(3, r * 0.09);
  ctx.strokeStyle = o.done ? 'rgba(123,241,168,0.5)' : o.missed ? 'rgba(140,140,140,0.4)' : '#ffd23f';
  ctx.shadowColor = '#ffb703';
  ctx.shadowBlur = o.done || o.missed ? 0 : 26;
  ctx.beginPath();
  ctx.ellipse(p.px, p.py, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath();
  ctx.ellipse(p.px, p.py, r * 0.9 * pulse, r * 0.83 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (!o.done && !o.missed && p.dz < 1500 && p.dz > 300) {
    ctx.fillStyle = '#fff3d6';
    ctx.font = `900 ${Math.min(27, Math.max(15, r * 0.34))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('RING', p.px, p.py - r - 12);
  }
}

function drawPad(ctx, W, H, s, o, t) {
  const p = project(s, W, H, o.x, o.z, 0);
  const rx = Math.min(175, Math.max(10, 170 * p.scale));
  const ry = rx * 0.34;
  ctx.save();
  ctx.fillStyle = o.done ? 'rgba(123,241,168,0.75)' : o.missed ? 'rgba(120,120,120,0.5)' : 'rgba(255,107,26,0.85)';
  ctx.shadowColor = '#ff6b1a';
  ctx.shadowBlur = o.done || o.missed ? 0 : 30;
  ctx.beginPath(); ctx.ellipse(p.px, p.py, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(p.px, p.py, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c1121f';
  ctx.beginPath(); ctx.ellipse(p.px, p.py, rx * 0.24, ry * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Light pillar so the pad reads from far away.
  if (!o.done && !o.missed) {
    const grad = ctx.createLinearGradient(0, p.py - ry * 7, 0, p.py);
    grad.addColorStop(0, 'rgba(255,210,63,0)');
    grad.addColorStop(1, 'rgba(255,210,63,0.4)');
    ctx.fillStyle = grad;
    ctx.fillRect(p.px - rx * 0.3, p.py - ry * 7, rx * 0.6, ry * 7);
    if (p.dz < 1700) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = `900 ${Math.min(27, Math.max(15, rx * 0.4))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('DROP PAD', p.px, p.py - ry * 7 - 10 + Math.sin(t * 3) * 3);
    }
  }
}

function drawThermal(ctx, W, H, s, o, t, region) {
  const p = project(s, W, H, o.x, o.z, 0);
  if (p.dz > 2600) return;
  const w = Math.min(135, Math.max(14, 230 * p.scale));
  const top = p.py - Math.min(430, Math.max(60, 800 * p.scale));
  const grad = ctx.createLinearGradient(0, top, 0, p.py);
  grad.addColorStop(0, 'rgba(255,180,84,0)');
  grad.addColorStop(1, 'rgba(255,107,26,0.34)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p.px - w, p.py);
  ctx.lineTo(p.px - w * 0.45, top);
  ctx.lineTo(p.px + w * 0.45, top);
  ctx.lineTo(p.px + w, p.py);
  ctx.closePath(); ctx.fill();
  // Rising ember spirals inside the column.
  ctx.fillStyle = '#ffd23f';
  for (let i = 0; i < 9; i++) {
    const phase = (t * 0.55 + i / 9) % 1;
    const ex = p.px + Math.sin(phase * 9 + i) * w * (0.75 - phase * 0.4);
    const ey = p.py - phase * (p.py - top);
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath(); ctx.arc(ex, ey, Math.min(5, Math.max(2, 5 * p.scale)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!o.done && p.dz < 1700) {
    ctx.fillStyle = '#ffe8d6';
    ctx.font = `900 ${Math.min(26, Math.max(14, w * 0.32))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('▲ THERMAL', p.px, top - 10);
  }
}

function drawClouds(ctx, W, H, s) {
  for (const c of s.course.clouds) {
    const dz = c.z - s.z;
    if (dz < 420 || dz > 3000) continue;
    const p = project(s, W, H, c.x, c.z, c.alt);
    const r = Math.min(108, Math.max(16, 260 * p.scale));
    ctx.fillStyle = c.hit ? 'rgba(70,60,70,0.3)' : 'rgba(45,35,48,0.62)';
    for (const [ox, oy, rr] of [[-0.6, 0.1, 0.62], [0, -0.16, 0.85], [0.62, 0.08, 0.6], [0.1, 0.22, 0.7]]) {
      ctx.beginPath();
      ctx.ellipse(p.px + ox * r, p.py + oy * r * 0.6, rr * r, rr * r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,140,60,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.px, p.py + r * 0.3, r * 0.8, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrates(ctx, W, H, s) {
  for (const c of s.crates) {
    const dz = c.z - s.z;
    if (dz < -60 || dz > 2200) continue;
    const p = project(s, W, H, c.x, c.z, c.alt);
    const size = Math.min(44, Math.max(5, 46 * p.scale));
    ctx.fillStyle = '#b07d4f';
    ctx.fillRect(p.px - size / 2, p.py - size / 2, size, size);
    ctx.strokeStyle = '#6f4a26';
    ctx.lineWidth = Math.max(1, size * 0.08);
    ctx.strokeRect(p.px - size / 2, p.py - size / 2, size, size);
    if (!c.landed) {
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath();
      ctx.arc(p.px, p.py - size * 0.85, size * 0.75, Math.PI, 0);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawAircraft(ctx, W, H, s, t, opts = {}) {
  const cx = opts.cx ?? W / 2;
  const cy = opts.cy ?? H * 0.66;
  const size = opts.size ?? Math.min(W, H) * 0.62;
  const bank = opts.bank ?? s.bank;
  const ac = s.aircraft;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 2.1) * 4);
  ctx.rotate(bank * 0.5);
  const u = size / 100;

  // Wing shadow glow from the lava below.
  ctx.fillStyle = 'rgba(255,107,26,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 26 * u, 52 * u, 10 * u, 0, 0, Math.PI * 2); ctx.fill();

  // Tailplane and fin.
  ctx.fillStyle = shadeColor(ac.paint, 0.72);
  wingShape(ctx, -16 * u, 13 * u, -40 * u, 20 * u, -38 * u, 26 * u, -12 * u, 19 * u);
  wingShape(ctx, 16 * u, 13 * u, 40 * u, 20 * u, 38 * u, 26 * u, 12 * u, 19 * u);
  ctx.fillStyle = ac.trim;
  ctx.beginPath();
  ctx.moveTo(-3 * u, 14 * u); ctx.lineTo(0, -2 * u); ctx.lineTo(4 * u, 14 * u);
  ctx.closePath(); ctx.fill();

  // Main wings, swept, with trim stripes and roundels.
  for (const side of [-1, 1]) {
    const g = ctx.createLinearGradient(0, 0, side * 58 * u, 0);
    g.addColorStop(0, shadeColor(ac.paint, 1.12));
    g.addColorStop(1, shadeColor(ac.paint, 0.66));
    ctx.fillStyle = g;
    wingShape(ctx, side * 6 * u, 2 * u, side * 58 * u, 12 * u, side * 57 * u, 21 * u, side * 7 * u, 13 * u);
    ctx.fillStyle = ac.trim;
    wingShape(ctx, side * 44 * u, 9.4 * u, side * 58 * u, 12 * u, side * 57 * u, 21 * u, side * 44 * u, 18.4 * u);
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(side * 33 * u, 11.5 * u, 5.4 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c1121f';
    ctx.beginPath(); ctx.arc(side * 33 * u, 11.5 * u, 2.6 * u, 0, Math.PI * 2); ctx.fill();
    // Wingtip light.
    ctx.fillStyle = side < 0 ? '#ff3355' : '#2ee66b';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(side * 57.5 * u, 16 * u, 1.8 * u, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Fuselage: tapered body with a lit canopy.
  const body = ctx.createLinearGradient(-9 * u, 0, 9 * u, 0);
  body.addColorStop(0, shadeColor(ac.paint, 0.62));
  body.addColorStop(0.5, shadeColor(ac.paint, 1.18));
  body.addColorStop(1, shadeColor(ac.paint, 0.62));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -24 * u);
  ctx.quadraticCurveTo(9 * u, -14 * u, 8 * u, 4 * u);
  ctx.quadraticCurveTo(7 * u, 18 * u, 0, 22 * u);
  ctx.quadraticCurveTo(-7 * u, 18 * u, -8 * u, 4 * u);
  ctx.quadraticCurveTo(-9 * u, -14 * u, 0, -24 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = ac.trim;
  ctx.fillRect(-8 * u, 8 * u, 16 * u, 2.6 * u);
  const canopy = ctx.createLinearGradient(0, -18 * u, 0, -2 * u);
  canopy.addColorStop(0, '#bfe9ff');
  canopy.addColorStop(1, '#2a6f97');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -9 * u, 5.2 * u, 9.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-1.8 * u, -13 * u, 1.6 * u, 4.6 * u, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Cargo crate slung under the belly while any remain.
  if (s.cargo > 0 && !opts.clean) {
    ctx.fillStyle = '#b07d4f';
    ctx.fillRect(-6 * u, 19 * u, 12 * u, 9 * u);
    ctx.strokeStyle = '#6f4a26';
    ctx.lineWidth = 1.2 * u;
    ctx.strokeRect(-6 * u, 19 * u, 12 * u, 9 * u);
    ctx.beginPath();
    ctx.moveTo(-6 * u, 19 * u); ctx.lineTo(6 * u, 28 * u);
    ctx.moveTo(6 * u, 19 * u); ctx.lineTo(-6 * u, 28 * u);
    ctx.stroke();
  }

  // Propeller blur disc at the nose (top of frame in chase view).
  ctx.fillStyle = 'rgba(240,240,240,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -24 * u, 17 * u, 4.6 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath(); ctx.ellipse(0, -24 * u, 17 * u, 4.6 * u, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(0, -24 * u, 2.6 * u, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function wingShape(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawEmbers(ctx, W, H, s, t) {
  ctx.fillStyle = '#ffb703';
  const rng = makeRng(4242);
  for (let i = 0; i < 42; i++) {
    const seedX = rng(), seedY = rng(), speed = 0.4 + rng();
    const x = ((seedX + t * 0.012 * speed) % 1) * W;
    const y = H - ((seedY + t * 0.03 * speed) % 1) * H * 0.75;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i));
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function shadeColor(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((n & 255) * factor), 0, 255);
  return `rgb(${r},${g},${b})`;
}
