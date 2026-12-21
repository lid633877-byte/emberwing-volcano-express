// Island scenery: patchwork fields, pine forest, a lit village, the
// home-strip complex (runway markings, approach lights, hangars, tower,
// windsock) and rolling side hills. Everything is projected through the
// chase camera in render.js; deterministic placement, no assets.

import { clamp, makeRng } from './world.js';

const FIELD_COLORS = ['#7a9a4e', '#a8a04c', '#5d8a52', '#8f7a4a', '#6f9a6a', '#b5a15a', '#4f7d5c', '#96795a'];

export function drawPatchworkFields(ctx, W, H, s, project) {
  // Far-to-near field strips split into lateral plots: the ground reads
  // as farmed island valley instead of one flat wash.
  const seg = 420;
  const base = Math.floor(s.z / seg);
  for (let i = 9; i >= 0; i--) {
    const z0 = (base + i) * seg;
    const z1 = z0 + seg;
    if (z1 < s.z + 120) continue;
    const rng = makeRng(z0 * 7 + s.mission.region * 131);
    let x = -1.25;
    while (x < 1.25) {
      const w = 0.34 + rng() * 0.5;
      const x1 = Math.min(1.25, x + w);
      const c = FIELD_COLORS[Math.floor(rng() * FIELD_COLORS.length)];
      const a = project(s, W, H, x, z1, 0);
      const b = project(s, W, H, x1, z1, 0);
      const d = project(s, W, H, x1, Math.max(z0, s.z + 90), 0);
      const e = project(s, W, H, x, Math.max(z0, s.z + 90), 0);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py);
      ctx.lineTo(d.px, Math.min(d.py, H + 40)); ctx.lineTo(e.px, Math.min(e.py, H + 40));
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      // Crop rows on the nearer plots.
      if (i <= 3) {
        ctx.strokeStyle = 'rgba(40,60,30,0.25)';
        ctx.lineWidth = 1.5;
        for (let r = 1; r < 4; r++) {
          const xr = x + (w * r) / 4;
          const p0 = project(s, W, H, xr, z1, 0);
          const p1 = project(s, W, H, xr, Math.max(z0, s.z + 90), 0);
          ctx.beginPath(); ctx.moveTo(p0.px, p0.py);
          ctx.lineTo(p1.px, Math.min(p1.py, H + 20)); ctx.stroke();
        }
      }
      x = x1;
    }
  }
}

export function drawSideHills(ctx, W, H, s, project, terrainHeight) {
  for (const side of [-1, 1]) {
    // Two layered hill bands, warm rim light on the crest.
    for (const [xEdge, color] of [[1.3, 'rgba(52,64,54,0.95)'], [1.08, 'rgba(74,84,58,0.97)']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      const edgeX = side < 0 ? -60 : W + 60;
      ctx.moveTo(edgeX, H + 20);
      for (let dz = 200; dz <= 3400; dz += 240) {
        const z = s.z + dz;
        const top = project(s, W, H, side * xEdge, z, terrainHeight(side, z, s.mission.region) * 0.82);
        ctx.lineTo(clamp(top.px, -90, W + 90), Math.max(top.py, H * 0.34));
      }
      ctx.lineTo(edgeX, H * 0.4);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,190,110,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let dz = 200; dz <= 3400; dz += 240) {
      const z = s.z + dz;
      const top = project(s, W, H, side * 1.08, z, terrainHeight(side, z, s.mission.region) * 0.82);
      const px = clamp(top.px, -90, W + 90), py = Math.max(top.py, H * 0.34);
      if (dz === 200) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

export function drawPineForest(ctx, W, H, s, project) {
  const base = Math.floor(s.z / 260);
  for (let i = 12; i >= 0; i--) {
    const zBase = (base + i) * 260;
    const rng = makeRng(zBase * 13 + 7);
    for (let k = 0; k < 7; k++) {
      const side = rng() < 0.5 ? -1 : 1;
      const x = side * (0.62 + rng() * 0.55);
      const z = zBase + rng() * 240;
      const dz = z - s.z;
      if (dz < 200 || dz > 3200) continue;
      const p = project(s, W, H, x, z, 0);
      const h = clamp(120 * p.scale, 4, 64);
      const w = h * 0.42;
      ctx.fillStyle = '#4a3626';
      ctx.fillRect(p.px - w * 0.06, p.py - h * 0.18, w * 0.12, h * 0.18);
      ctx.fillStyle = k % 3 ? '#2e5d3a' : '#3a7048';
      for (let tier = 0; tier < 3; tier++) {
        const ty = p.py - h * (0.14 + tier * 0.27);
        const tw = w * (1 - tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(p.px - tw / 2, ty);
        ctx.lineTo(p.px + tw / 2, ty);
        ctx.lineTo(p.px, ty - h * 0.42);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

export function drawVillage(ctx, W, H, s, project, t) {
  // Two hamlets along the valley: whitewashed houses, red roofs, lit
  // windows and a church tower — the post route has people on it.
  const hamlets = [1400, 3400];
  for (const hz of hamlets) {
    if (hz - s.z < -500 || hz - s.z > 3200) continue;
    const rng = makeRng(hz);
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (0.42 + rng() * 0.3);
      const z = hz + (rng() - 0.5) * 520;
      const dz = z - s.z;
      if (dz < 420 || dz > 3200) continue;
      const p = project(s, W, H, x, z, 0);
      const w = clamp(58 * p.scale, 5, 40);
      const h = w * (0.55 + rng() * 0.3);
      ctx.fillStyle = i % 3 ? '#e8ddc8' : '#d9c8a8';
      ctx.fillRect(p.px - w / 2, p.py - h, w, h);
      ctx.fillStyle = '#a63d2a';
      ctx.beginPath();
      ctx.moveTo(p.px - w * 0.62, p.py - h);
      ctx.lineTo(p.px + w * 0.62, p.py - h);
      ctx.lineTo(p.px, p.py - h - w * 0.42);
      ctx.closePath(); ctx.fill();
      if (w > 16) {
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(p.px - w * 0.3, p.py - h * 0.62, w * 0.16, h * 0.3);
        ctx.fillRect(p.px + w * 0.14, p.py - h * 0.62, w * 0.16, h * 0.3);
      }
    }
    // Church tower.
    const tp = project(s, W, H, 0.55, hz + 60, 0);
    if (tp.dz > 220 && tp.dz < 3200) {
      const w = clamp(40 * tp.scale, 4, 34);
      ctx.fillStyle = '#efe4cc';
      ctx.fillRect(tp.px - w / 2, tp.py - w * 3.1, w, w * 3.1);
      ctx.fillStyle = '#5d7a8c';
      ctx.beginPath();
      ctx.moveTo(tp.px - w * 0.7, tp.py - w * 3.1);
      ctx.lineTo(tp.px + w * 0.7, tp.py - w * 3.1);
      ctx.lineTo(tp.px, tp.py - w * 4.3);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawRunwayComplex(ctx, W, H, s, project, t) {
  const strip = s.course.strip;
  if (strip.z + strip.len < s.z - 100) return;
  const far = project(s, W, H, strip.x, strip.z + strip.len, 0);
  if (far.dz > 3800) return;

  // Approach light row leading to the threshold.
  for (let i = 6; i >= 1; i--) {
    const z = strip.z - i * 85;
    if (z < s.z + 60) continue;
    const p = project(s, W, H, strip.x, z, 0);
    const r = clamp(9 * p.scale, 1.5, 7);
    ctx.fillStyle = '#fff6d8';
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(p.px, p.py, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    const bw = clamp(46 * p.scale, 3, 26);
    ctx.fillRect(p.px - bw / 2, p.py - r * 0.35, bw, Math.max(1.5, r * 0.7));
  }

  // Asphalt with white edge lines.
  const near = project(s, W, H, strip.x, Math.max(strip.z, s.z + 40), 0);
  const wNear = clamp(205 * near.scale, 8, 330);
  const wFar = clamp(205 * far.scale, 4, 330);
  ctx.fillStyle = '#2e3138';
  quad(ctx, near.px - wNear, near.py, near.px + wNear, near.py, far.px + wFar, far.py, far.px - wFar, far.py);
  ctx.fillStyle = '#454b54';
  quad(ctx, near.px - wNear * 0.82, near.py, near.px + wNear * 0.82, near.py,
    far.px + wFar * 0.82, far.py, far.px - wFar * 0.82, far.py);
  ctx.strokeStyle = '#f4f1de';
  ctx.lineWidth = Math.max(2, wNear * 0.03);
  line(ctx, near.px - wNear * 0.9, near.py, far.px - wFar * 0.9, far.py);
  line(ctx, near.px + wNear * 0.9, near.py, far.px + wFar * 0.9, far.py);

  // Threshold piano keys, centreline dashes, touchdown bars and edge
  // lights — all projected quads so they lie flat on the asphalt.
  const flatQuad = (x0, x1, z0, z1, color) => {
    const a = project(s, W, H, x0, z1, 0);
    const b = project(s, W, H, x1, z1, 0);
    const c = project(s, W, H, x1, Math.max(z0, s.z + 40), 0);
    const d = project(s, W, H, x0, Math.max(z0, s.z + 40), 0);
    ctx.fillStyle = color;
    quad(ctx, a.px, a.py, b.px, b.py, c.px, Math.min(c.py, H + 20), d.px, Math.min(d.py, H + 20));
  };
  const half = 0.145; // runway half-width in lateral units
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    flatQuad(k * half * 0.26 - half * 0.09, k * half * 0.26 + half * 0.09,
      strip.z + 18, strip.z + 118, '#ffffff');
  }
  for (let i = 0; i < 9; i++) {
    const z = strip.z + 170 + i * 62;
    flatQuad(-half * 0.07, half * 0.07, z, z + 34, '#ffffff');
    if (i === 1 || i === 2) {
      flatQuad(-half * 0.72, -half * 0.34, z, z + 40, '#ffffff');
      flatQuad(half * 0.34, half * 0.72, z, z + 40, '#ffffff');
    }
  }
  for (let i = 0; i < 12; i++) {
    const z = strip.z + 20 + i * 58;
    if (z < s.z + 30) continue;
    const p = project(s, W, H, strip.x, z, 0);
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#7bf1a8';
      ctx.shadowColor = '#2ee66b'; ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.px + side * clamp(205 * p.scale, 5, 320), p.py, clamp(8 * p.scale, 1.5, 6), 0, Math.PI * 2);
      ctx.fill(); ctx.shadowBlur = 0;
    }
  }

  drawAirfieldBuildings(ctx, W, H, s, project, t, strip);
}

function drawAirfieldBuildings(ctx, W, H, s, project, t, strip) {
  // Hangars, control tower and windsock beside the far half of the strip.
  const spots = [
    { x: 0.52, z: strip.z + 420, kind: 'hangar' },
    { x: 0.66, z: strip.z + 560, kind: 'hangar' },
    { x: -0.5, z: strip.z + 480, kind: 'tower' },
    { x: -0.38, z: strip.z + 180, kind: 'sock' },
  ];
  for (const spot of spots) {
    const dz = spot.z - s.z;
    if (dz < 160 || dz > 3400) continue;
    const p = project(s, W, H, spot.x, spot.z, 0);
    if (spot.kind === 'hangar') {
      const w = clamp(150 * p.scale, 8, 130);
      const h = w * 0.52;
      ctx.fillStyle = '#7d8a94';
      ctx.beginPath();
      ctx.moveTo(p.px - w / 2, p.py);
      ctx.lineTo(p.px - w / 2, p.py - h * 0.55);
      ctx.quadraticCurveTo(p.px, p.py - h * 1.25, p.px + w / 2, p.py - h * 0.55);
      ctx.lineTo(p.px + w / 2, p.py);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3d454e';
      ctx.fillRect(p.px - w * 0.34, p.py - h * 0.62, w * 0.68, h * 0.62);
      ctx.fillStyle = '#c1121f';
      ctx.fillRect(p.px - w / 2, p.py - h * 0.14, w, h * 0.14);
    } else if (spot.kind === 'tower') {
      const w = clamp(46 * p.scale, 5, 40);
      ctx.fillStyle = '#e8ddc8';
      ctx.fillRect(p.px - w * 0.32, p.py - w * 2.6, w * 0.64, w * 2.6);
      ctx.fillStyle = '#2a6f97';
      ctx.fillRect(p.px - w * 0.55, p.py - w * 3.3, w * 1.1, w * 0.75);
      ctx.fillStyle = '#c1121f';
      ctx.beginPath();
      ctx.moveTo(p.px - w * 0.62, p.py - w * 3.3);
      ctx.lineTo(p.px + w * 0.62, p.py - w * 3.3);
      ctx.lineTo(p.px, p.py - w * 3.85);
      ctx.closePath(); ctx.fill();
    } else {
      const h = clamp(90 * p.scale, 8, 74);
      ctx.strokeStyle = '#f4f1de';
      ctx.lineWidth = Math.max(2, h * 0.05);
      line(ctx, p.px, p.py, p.px, p.py - h);
      const flap = Math.sin(t * 6) * h * 0.06;
      ctx.fillStyle = '#ff6b1a';
      ctx.beginPath();
      ctx.moveTo(p.px, p.py - h);
      ctx.lineTo(p.px + h * 0.85, p.py - h * 0.92 + flap);
      ctx.lineTo(p.px + h * 0.85, p.py - h * 0.78 + flap);
      ctx.lineTo(p.px, p.py - h * 0.84);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.px + h * 0.3, p.py - h * 0.975 + flap * 0.4);
      ctx.lineTo(p.px + h * 0.55, p.py - h * 0.95 + flap * 0.7);
      ctx.lineTo(p.px + h * 0.55, p.py - h * 0.81 + flap * 0.7);
      ctx.lineTo(p.px + h * 0.3, p.py - h * 0.835 + flap * 0.4);
      ctx.closePath(); ctx.fill();
    }
  }
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
