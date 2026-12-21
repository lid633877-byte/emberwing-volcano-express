// Chase-view pseudo-3D renderer: dawn sky with lit clouds, a faceted
// erupting volcano, patchwork island valley (fields, pine forest,
// village, lava river), golden rings, cargo pads, thermal spirals,
// ash clouds and a detailed banked aircraft. Scenery lives in
// scenery.js; all art is drawn in code, no assets.

import { REGIONS } from './data.js';
import { terrainHeight, lavaRiverX, clamp, makeRng } from './world.js';
import { drawPatchworkFields, drawSideHills, drawPineForest, drawVillage, drawRunwayComplex } from './scenery.js';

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
  drawSky(ctx, W, H, region, s, t);
  drawVolcano(ctx, W, H, s, t, region);
  drawValley(ctx, W, H, s, region, t);
  drawObjectives(ctx, W, H, s, t, region);
  drawClouds(ctx, W, H, s);
  drawCrates(ctx, W, H, s);
  drawBursts(ctx, W, H, s);
  drawAircraftShadow(ctx, W, H, s);
  drawAircraft(ctx, W, H, s, t);
  drawSpeedStreaks(ctx, W, H, s, t);
  drawEmbers(ctx, W, H, s, t);
}

function drawSky(ctx, W, H, region, s, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.58);
  g.addColorStop(0, region.sky[0]);
  g.addColorStop(0.6, region.sky[1]);
  g.addColorStop(1, '#ffc98a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sunX = W * 0.8, sunY = H * 0.27;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  glow.addColorStop(0, 'rgba(255,220,120,0.9)');
  glow.addColorStop(0.35, 'rgba(255,160,80,0.35)');
  glow.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = region.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();
  // Lit cumulus drifting slowly (parallax against the bank).
  for (let i = 0; i < 7; i++) {
    const rng = makeRng(900 + i * 77);
    const cx = ((rng() + t * 0.004 * (1 + i % 3)) % 1.2 - 0.1) * W - s.bank * 30;
    const cy = H * (0.1 + rng() * 0.2);
    const r = 34 + rng() * 46;
    ctx.fillStyle = 'rgba(255,244,226,0.92)';
    for (const [ox, oy, rr] of [[-0.9, 0.16, 0.62], [-0.35, -0.12, 0.85], [0.3, -0.2, 1], [0.9, 0.14, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r * 0.6, rr * r, rr * r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,170,110,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.34, r * 1.25, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant birds.
  ctx.strokeStyle = 'rgba(30,40,55,0.75)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = W * (0.14 + i * 0.045) + Math.sin(t * 0.7 + i) * 8;
    const by = H * 0.2 + i * 13 + Math.sin(t * 2 + i * 2) * 3;
    const flap = Math.sin(t * 7 + i * 1.6) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  // Far ridge silhouettes, blue-hazed.
  ctx.fillStyle = 'rgba(46,74,94,0.5)';
  ridge(ctx, W, H * 0.45, 40, 3);
  ctx.fillStyle = 'rgba(52,72,70,0.75)';
  ridge(ctx, W, H * 0.48, 26, 7);
}

function ridge(ctx, W, baseY, amp, seed) {
  const rng = makeRng(seed * 131);
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= W; x += W / 14) ctx.lineTo(x, baseY - rng() * amp);
  ctx.lineTo(W, baseY + amp);
  ctx.closePath();
  ctx.fill();
}

function drawVolcano(ctx, W, H, s, t, region) {
  const dist = clamp(1 - s.z / (s.course.length + 2600), 0.3, 1);
  const cx = W * 0.5 - s.x * 70;
  const baseY = H * 0.52;
  const peakY = H * (0.54 - 0.3 * dist);
  const halfW = W * 0.36 * dist;
  // Faceted cone: sunlit left face, shadowed right face, ash gullies.
  const faces = [
    [-1, -0.16, '#7a4a52'], [-0.16, 0.02, '#96606a'], [0.02, 0.18, '#5d3a4a'], [0.18, 1, '#453040'],
  ];
  for (const [a, b, color] of faces) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx + halfW * a, baseY);
    ctx.lineTo(cx + halfW * (a < 0 ? Math.max(a, -0.16) : a), peakY);
    ctx.lineTo(cx + halfW * (b > 0.18 ? 0.18 : b), peakY);
    ctx.lineTo(cx + halfW * b, baseY);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,18,26,0.35)';
  ctx.lineWidth = 3;
  for (const off of [-0.55, -0.3, 0.34, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(cx + halfW * off * 0.3, peakY + 14);
    ctx.quadraticCurveTo(cx + halfW * off * 0.7, (peakY + baseY) / 2, cx + halfW * off, baseY);
    ctx.stroke();
  }
  // Crater glow, lava runs, ember fountain.
  ctx.fillStyle = region.lava;
  ctx.shadowColor = region.lava; ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.ellipse(cx, peakY, halfW * 0.17, 11 * dist + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = region.lava;
  ctx.lineCap = 'round';
  for (const [off, wMul] of [[-0.09, 1], [0.03, 1.5], [0.11, 0.8]]) {
    ctx.lineWidth = (4.5 * dist + 2) * wMul;
    ctx.beginPath();
    ctx.moveTo(cx + halfW * off, peakY + 6);
    ctx.quadraticCurveTo(cx + halfW * (off * 2.6), (peakY + baseY) / 2, cx + halfW * (off * 4), baseY);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23f';
  for (let i = 0; i < 16; i++) {
    const phase = (t * 0.5 + i / 16) % 1;
    const ex = cx + Math.sin(i * 2.4) * halfW * 0.12 * phase;
    const ey = peakY - phase * 64 * dist + phase * phase * 40;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath(); ctx.arc(ex, ey, 2.6 - phase * 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Smoke plume, pale against the sky.
  for (let i = 0; i < 7; i++) {
    const px = cx + 18 + i * 40 + Math.sin(t * 0.35 + i) * 12;
    const py = peakY - 30 - i * 24;
    ctx.fillStyle = `rgba(235,228,222,${0.62 - i * 0.06})`;
    ctx.beginPath();
    ctx.ellipse(px, py, 32 + i * 17, 14 + i * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawValley(ctx, W, H, s, region, t) {
  const horizon = project(s, W, H, 0, s.z + 3400, 0).py;
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, shadeColor(region.ground, 0.8));
  g.addColorStop(0.5, shadeColor(region.ground, 1.05));
  g.addColorStop(1, shadeColor(region.ground, 1.3));
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, H - horizon);
  drawPatchworkFields(ctx, W, H, s, project);
  drawSideHills(ctx, W, H, s, project, terrainHeight);
  drawLavaRiver(ctx, W, H, s, region);
  drawVillage(ctx, W, H, s, project, t);
  drawPineForest(ctx, W, H, s, project);
  drawRunwayComplex(ctx, W, H, s, project, t);
}

function drawLavaRiver(ctx, W, H, s, region) {
  for (const [widthMul, alpha, color] of [[2.4, 0.2, region.lava], [1, 0.95, region.lava], [0.42, 1, '#ffd23f']]) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    const pts = [];
    for (let dz = 3400; dz >= 240; dz -= 150) {
      const z = s.z + dz;
      const p = project(s, W, H, lavaRiverX(z), z, 0);
      const w = clamp(58 * p.scale, 1.6, 74) * widthMul;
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
  // Basalt banks.
  ctx.strokeStyle = 'rgba(35,22,26,0.55)';
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let dz = 3400; dz >= 500; dz -= 170) {
      const z = s.z + dz;
      const p = project(s, W, H, lavaRiverX(z) + side * 0.075, z, 0);
      if (dz === 3400) ctx.moveTo(p.px, Math.min(p.py, H));
      else ctx.lineTo(p.px, Math.min(p.py, H + 16));
    }
    ctx.stroke();
  }
}

function drawObjectives(ctx, W, H, s, t, region) {
  const sorted = [...s.course.objectives].sort((a, b) => b.z - a.z);
  // Only the next few gates draw: a clean line to fly, not a pile-up.
  const upcoming = s.course.objectives.filter(o => !o.done && !o.missed && o.z > s.z - 80);
  const visible = new Set(upcoming.slice(0, 4));
  for (const o of sorted) {
    if (!o.done && !o.missed && !visible.has(o)) continue;
    const dz = o.z - s.z;
    if (dz < -80 || dz > 3400) continue;
    if ((o.done || o.missed) && dz < 1300) continue; // scored gates leave the frame
    if (o.kind === 'ring') drawRing(ctx, W, H, s, o, t);
    else if (o.kind === 'drop') drawPad(ctx, W, H, s, o, t);
    else drawThermal(ctx, W, H, s, o, t, region);
  }
}

function drawRing(ctx, W, H, s, o, t) {
  const p = project(s, W, H, o.x, o.z, o.alt);
  const r = clamp(o.r * p.scale, 6, 150);
  const pulse = 1 + Math.sin(t * 4) * 0.02;
  ctx.save();
  ctx.lineWidth = Math.max(3, r * 0.075);
  ctx.strokeStyle = o.done ? 'rgba(80,220,140,0.55)' : o.missed ? 'rgba(140,140,140,0.4)' : '#ffbe0b';
  ctx.shadowColor = '#ffb703';
  ctx.shadowBlur = o.done || o.missed ? 0 : 20;
  ctx.beginPath();
  ctx.ellipse(p.px, p.py, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.4, r * 0.026);
  ctx.beginPath();
  ctx.ellipse(p.px, p.py, r * 0.9 * pulse, r * 0.85 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Chevron ticks at the cardinal points: a gate, not a soap bubble.
  if (!o.done && !o.missed && r > 26) {
    ctx.fillStyle = '#fff3d6';
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const tx = p.px + Math.cos(a) * r * pulse;
      const ty = p.py + Math.sin(a) * r * 0.94 * pulse;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(a + Math.PI / 2);
      const cs = r * 0.13;
      ctx.beginPath();
      ctx.moveTo(-cs, -cs * 0.5); ctx.lineTo(0, cs * 0.6); ctx.lineTo(cs, -cs * 0.5);
      ctx.lineTo(cs * 0.55, -cs * 0.5); ctx.lineTo(0, cs * 0.05); ctx.lineTo(-cs * 0.55, -cs * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawPad(ctx, W, H, s, o, t) {
  const p = project(s, W, H, o.x, o.z, 0);
  const rx = clamp(155 * p.scale, 10, 155);
  const ry = rx * 0.34;
  ctx.save();
  ctx.fillStyle = o.done ? 'rgba(80,220,140,0.8)' : o.missed ? 'rgba(120,120,120,0.5)' : 'rgba(255,107,26,0.9)';
  ctx.shadowColor = '#ff6b1a';
  ctx.shadowBlur = o.done || o.missed ? 0 : 24;
  ctx.beginPath(); ctx.ellipse(p.px, p.py, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(p.px, p.py, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c1121f';
  ctx.beginPath(); ctx.ellipse(p.px, p.py, rx * 0.25, ry * 0.25, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (!o.done && !o.missed) {
    const grad = ctx.createLinearGradient(0, p.py - ry * 6, 0, p.py);
    grad.addColorStop(0, 'rgba(255,210,63,0)');
    grad.addColorStop(1, 'rgba(255,210,63,0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(p.px - rx * 0.22, p.py - ry * 6, rx * 0.44, ry * 6);
    // Corner strobes.
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ffffff' : '#ffd23f';
    for (const a of [0.4, 2.7, 3.5, 5.9]) {
      ctx.beginPath();
      ctx.arc(p.px + Math.cos(a) * rx, p.py + Math.sin(a) * ry, Math.max(2, rx * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawThermal(ctx, W, H, s, o, t, region) {
  const p = project(s, W, H, o.x, o.z, 0);
  if (p.dz > 2600) return;
  if (s.z > s.course.strip.z - 1500) return; // final approach stays clean
  const w = clamp(200 * p.scale, 14, 120);
  const top = p.py - clamp(720 * p.scale, 56, 380);
  const grad = ctx.createLinearGradient(0, top, 0, p.py);
  grad.addColorStop(0, 'rgba(255,180,84,0)');
  grad.addColorStop(1, 'rgba(255,107,26,0.3)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p.px - w, p.py);
  ctx.lineTo(p.px - w * 0.42, top);
  ctx.lineTo(p.px + w * 0.42, top);
  ctx.lineTo(p.px + w, p.py);
  ctx.closePath(); ctx.fill();
  // Rising spiral rings inside the column.
  for (let i = 0; i < 6; i++) {
    const phase = (t * 0.42 + i / 6) % 1;
    const ey = p.py - phase * (p.py - top);
    const ew = w * (1 - phase * 0.55);
    ctx.strokeStyle = `rgba(255,210,63,${0.75 * (1 - phase)})`;
    ctx.lineWidth = Math.max(1.6, 3.4 * p.scale);
    ctx.beginPath();
    ctx.ellipse(p.px, ey, ew, ew * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23f';
  for (let i = 0; i < 9; i++) {
    const phase = (t * 0.55 + i / 9) % 1;
    const ex = p.px + Math.sin(phase * 9 + i) * w * (0.72 - phase * 0.38);
    const ey = p.py - phase * (p.py - top);
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath(); ctx.arc(ex, ey, clamp(5 * p.scale, 1.6, 5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawClouds(ctx, W, H, s) {
  for (const c of s.course.clouds) {
    const dz = c.z - s.z;
    if (dz < 750 || dz > 3000) continue;
    const p = project(s, W, H, c.x, c.z, c.alt);
    const r = clamp(200 * p.scale, 12, 76);
    ctx.fillStyle = c.hit ? 'rgba(90,80,90,0.24)' : 'rgba(58,48,60,0.46)';
    for (const [ox, oy, rr] of [[-0.6, 0.1, 0.62], [0, -0.16, 0.85], [0.62, 0.08, 0.6], [0.1, 0.22, 0.7]]) {
      ctx.beginPath();
      ctx.ellipse(p.px + ox * r, p.py + oy * r * 0.6, rr * r, rr * r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,150,80,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.px, p.py + r * 0.3, r * 0.8, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrates(ctx, W, H, s) {
  for (const c of s.crates) {
    const dz = c.z - s.z;
    if (dz < -60 || dz > 2200) continue;
    const p = project(s, W, H, c.x, c.z, c.alt);
    const size = clamp(46 * p.scale, 5, 44);
    if (!c.landed) {
      // Parachute canopy with rigging lines.
      ctx.strokeStyle = 'rgba(255,248,231,0.85)';
      ctx.lineWidth = Math.max(1, size * 0.045);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(p.px + side * size * 0.85, p.py - size * 0.95);
        ctx.lineTo(p.px + side * size * 0.3, p.py - size * 0.4);
        ctx.stroke();
      }
      ctx.fillStyle = '#e63b2e';
      ctx.beginPath();
      ctx.arc(p.px, p.py - size * 0.9, size * 0.9, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(p.px, p.py - size * 0.9, size * 0.45, Math.PI, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#b07d4f';
    ctx.fillRect(p.px - size / 2, p.py - size / 2, size, size);
    ctx.strokeStyle = '#6f4a26';
    ctx.lineWidth = Math.max(1, size * 0.08);
    ctx.strokeRect(p.px - size / 2, p.py - size / 2, size, size);
    ctx.beginPath();
    ctx.moveTo(p.px - size / 2, p.py - size / 2); ctx.lineTo(p.px + size / 2, p.py + size / 2);
    ctx.moveTo(p.px + size / 2, p.py - size / 2); ctx.lineTo(p.px - size / 2, p.py + size / 2);
    ctx.stroke();
  }
}

function drawBursts(ctx, W, H, s) {
  // Objective burst: expanding gold ring + sparks at the scored point.
  for (const b of s.bursts || []) {
    const p = project(s, W, H, b.x, b.z, b.alt);
    const age = 0.9 - b.life;
    const r = 24 + age * 190;
    ctx.strokeStyle = `rgba(255,210,63,${Math.max(0, b.life)})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(p.px, p.py, r, r * 0.9, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + age * 2;
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.beginPath();
      ctx.arc(p.px + Math.cos(a) * r, p.py + Math.sin(a) * r * 0.9, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawAircraftShadow(ctx, W, H, s) {
  const p = project(s, W, H, s.x, s.z + 260, 0);
  const w = clamp(260 * p.scale, 30, 230) * clamp(1.4 - s.alt / 1600, 0.35, 1.2);
  ctx.fillStyle = 'rgba(20,26,20,0.32)';
  ctx.beginPath();
  ctx.ellipse(p.px, Math.min(p.py, H - 8), w, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpeedStreaks(ctx, W, H, s, t) {
  if (s.speed < 118) return;
  const strength = clamp((s.speed - 118) / 60, 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.34 * strength})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const rng = makeRng(31337);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const y = rng() * H;
    const x = side < 0 ? rng() * W * 0.16 : W - rng() * W * 0.16;
    const len = (46 + rng() * 70) * strength;
    const drift = ((t * 900 + i * 173) % 220) - 110;
    ctx.beginPath();
    ctx.moveTo(x, y + drift * 0.24);
    ctx.lineTo(x - side * len, y + drift * 0.24 + len * 0.16);
    ctx.stroke();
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
  // Canopy frame bars and pilot silhouette.
  ctx.strokeStyle = 'rgba(30,40,50,0.8)';
  ctx.lineWidth = 0.8 * u;
  ctx.beginPath();
  ctx.ellipse(0, -9 * u, 5.2 * u, 9.5 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5 * u, -10 * u); ctx.lineTo(5 * u, -10 * u); ctx.stroke();
  ctx.fillStyle = 'rgba(38,32,28,0.85)';
  ctx.beginPath(); ctx.arc(0, -6.4 * u, 2.1 * u, 0, Math.PI * 2); ctx.fill();

  // Wing panel lines, aileron hinges and struts to the fuselage.
  ctx.strokeStyle = 'rgba(60,20,16,0.4)';
  ctx.lineWidth = 0.55 * u;
  for (const side of [-1, 1]) {
    for (const fx of [18, 30, 44]) {
      ctx.beginPath();
      ctx.moveTo(side * fx * u, (4 + fx * 0.16) * u);
      ctx.lineTo(side * fx * u, (13 + fx * 0.13) * u);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(side * 10 * u, 12.6 * u);
    ctx.lineTo(side * 56 * u, 19.6 * u);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,26,20,0.75)';
    ctx.lineWidth = 0.9 * u;
    ctx.beginPath();
    ctx.moveTo(side * 7 * u, 13 * u);
    ctx.lineTo(side * 30 * u, 10.6 * u);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,20,16,0.4)';
    ctx.lineWidth = 0.55 * u;
  }
  // Exhaust stubs with a heat shimmer flame at high throttle.
  if ((s.throttle ?? 0) > 0.55 && !opts.clean) {
    for (const side of [-1, 1]) {
      const fl = (s.throttle - 0.5) * 15 * u * (0.85 + Math.sin(t * 40 + side) * 0.2);
      const fg = ctx.createLinearGradient(side * 8 * u, 12 * u, side * 8 * u, 12 * u + fl);
      fg.addColorStop(0, 'rgba(140,200,255,0.85)');
      fg.addColorStop(0.5, 'rgba(255,170,60,0.7)');
      fg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(side * 6.4 * u, 11 * u);
      ctx.lineTo(side * 9.4 * u, 11 * u);
      ctx.lineTo(side * 7.9 * u, 11 * u + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Tail stripes.
  ctx.fillStyle = ac.trim;
  ctx.fillRect(-2.4 * u, 4 * u, 4.8 * u, 1.7 * u);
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
