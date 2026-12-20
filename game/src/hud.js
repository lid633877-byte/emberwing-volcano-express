// HUD and screens: big lit instruments (speed / altitude / heading),
// objective banner, score and combo popups, plus the menu, hangar,
// briefing, pause and flight-recorder debrief screens. Buttons are
// returned as hit boxes for the mouse handler in main.js.

import { AIRCRAFT, MISSIONS, UPGRADES, ACHIEVEMENTS, CONTROLS, REGIONS } from './data.js';
import { objectivesDone, objectivesTotal, nextObjective } from './flight.js';
import { drawAircraft } from './render.js';
import { clamp } from './world.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

export function drawHud(ctx, W, H, s, t) {
  // Top instrument bar: huge readable numbers, lit amber on dark glass.
  panel(ctx, 14, 12, W - 28, 86, 0.78);
  const cells = [
    ['SPD', String(Math.round(s.speed)), 'KT'],
    ['ALT', String(Math.max(0, Math.round(s.alt))), 'FT'],
    ['HDG', String(Math.round(s.heading)).padStart(3, '0') + '°', ''],
    ['SCORE', String(s.score), ''],
  ];
  cells.forEach(([label, value, unit], i) => {
    const x = 44 + i * (W - 88) / 4;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(label, x, 40);
    ctx.fillStyle = '#fff8e7';
    ctx.font = `900 46px ${FONT}`;
    ctx.fillText(value, x, 86);
    const w = ctx.measureText(value).width;
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(unit, x + w + 6, 86);
  });

  // Objective banner under the bar.
  const next = nextObjective(s);
  const done = objectivesDone(s), total = objectivesTotal(s);
  let banner;
  if (s.z > s.course.strip.z - 1400) banner = '▼ LAND ON THE LIT STRIP ▼';
  else if (next?.kind === 'ring') banner = `◎ THREAD THE GOLDEN RING — ${Math.max(0, Math.round(next.z - s.z))} m`;
  else if (next?.kind === 'drop') banner = `▽ DROP CARGO ON THE PAD [SPACE] — ${Math.max(0, Math.round(next.z - s.z))} m`;
  else if (next?.kind === 'thermal') banner = `▲ RIDE THE LAVA THERMAL — ${Math.max(0, Math.round(next.z - s.z))} m`;
  else banner = 'HEAD FOR THE HOME STRIP';
  ctx.textAlign = 'center';
  ctx.font = `900 30px ${FONT}`;
  const bw = ctx.measureText(banner).width + 56;
  panel(ctx, W / 2 - bw / 2, 108, bw, 46, 0.72);
  ctx.fillStyle = '#ffe8d6';
  ctx.fillText(banner, W / 2, 141);
  ctx.font = `800 19px ${FONT}`;
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`OBJECTIVES ${done}/${total}   ·   ${s.mission.name.toUpperCase()}   ·   ${formatTime(s.time)} / PAR ${formatTime(s.mission.par)}`, W / 2, 182);

  // Combo flame.
  if (s.combo >= 2) {
    ctx.textAlign = 'right';
    ctx.font = `900 ${44 + Math.sin(t * 8) * 3}px ${FONT}`;
    ctx.fillStyle = '#ff6b1a';
    ctx.shadowColor = '#ff4800';
    ctx.shadowBlur = 22;
    ctx.fillText(`COMBO ×${s.combo} 🔥`, W - 34, 210);
    ctx.shadowBlur = 0;
  }

  // Score popups centre-screen.
  s.popups.forEach((p, i) => {
    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.font = `900 40px ${FONT}`;
    ctx.fillStyle = '#7bf1a8';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 10;
    ctx.fillText(p.text, W / 2, H * 0.34 - i * 48 - (1.6 - p.life) * 26);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  });

  if (s.messageTimer > 0 && s.message) {
    ctx.textAlign = 'center';
    ctx.font = `900 30px ${FONT}`;
    ctx.fillStyle = '#ff5964';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText(s.message, W / 2, H * 0.26);
    ctx.shadowBlur = 0;
  }
  if (s.inThermal) {
    ctx.textAlign = 'center';
    ctx.font = `900 30px ${FONT}`;
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('▲▲ THERMAL LIFT ▲▲', W / 2, H * 0.82);
  }

  drawGauges(ctx, W, H, s);
}

function drawGauges(ctx, W, H, s) {
  // Bottom-left: hull / fuel / cargo bars. Bottom-right: throttle lever.
  const x = 18, y = H - 118;
  panel(ctx, x, y, 300, 100, 0.78);
  bar(ctx, x + 18, y + 16, 264, 'HULL', s.hull / s.aircraft.hull, s.hull > 35 ? '#7bf1a8' : '#ff5964');
  bar(ctx, x + 18, y + 48, 264, 'FUEL', clamp(s.fuel / 150, 0, 1), s.fuel > 18 ? '#ffd23f' : '#ff5964');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('CARGO', x + 18, y + 92);
  ctx.font = `900 22px ${FONT}`;
  ctx.fillStyle = '#fff8e7';
  ctx.fillText('📦'.repeat(Math.max(0, s.cargo)) || '— empty —', x + 92, y + 93);

  const tx = W - 118, ty = H - 168;
  panel(ctx, tx, ty, 100, 150, 0.78);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('THROTTLE', tx + 50, ty + 24);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(tx + 38, ty + 36, 24, 92);
  const fillH = 92 * s.throttle;
  const g = ctx.createLinearGradient(0, ty + 128, 0, ty + 36);
  g.addColorStop(0, '#ff6b1a');
  g.addColorStop(1, '#ffd23f');
  ctx.fillStyle = g;
  ctx.fillRect(tx + 38, ty + 128 - fillH, 24, fillH);
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 20px ${FONT}`;
  ctx.fillText(Math.round(s.throttle * 100) + '%', tx + 50, ty + 146);
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(label, x, y + 15);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 62, y, w - 62, 17);
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y, (w - 62) * clamp(frac, 0, 1), 17);
}

export function panel(ctx, x, y, w, h, alpha = 0.8) {
  ctx.fillStyle = `rgba(16,8,14,${alpha})`;
  ctx.strokeStyle = 'rgba(255,183,3,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  ctx.fillStyle = opts.primary ? '#ff6b1a' : 'rgba(16,8,14,0.85)';
  ctx.strokeStyle = opts.primary ? '#ffd23f' : 'rgba(255,183,3,0.6)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = opts.primary ? '#fff8e7' : '#ffe8d6';
  ctx.font = `900 ${opts.font ?? 24}px ${FONT}`;
  ctx.fillText(label, x + w / 2, y + h / 2 + (opts.font ?? 24) * 0.36);
  buttons.push({ id, x, y, w, h });
}

export function drawMenu(ctx, W, H, save, t) {
  const buttons = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 92px ${FONT}`;
  ctx.shadowColor = '#ff4800';
  ctx.shadowBlur = 34;
  ctx.fillText('EMBERWING', W / 2, 128);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText('🌋 VOLCANO EXPRESS 📦', W / 2, 182);
  ctx.font = `700 23px ${FONT}`;
  ctx.fillStyle = '#ffe8d6';
  ctx.fillText('12 missions · 3 aircraft · lava thermals · cargo drops · 9 upgrades · 12 achievements', W / 2, 220);

  // Mission grid: 12 big numbered cards.
  const cols = 6, cw = 168, ch = 92, gap = 14;
  const gridW = cols * cw + (cols - 1) * gap;
  const gx = W / 2 - gridW / 2, gy = 252;
  MISSIONS.forEach((m, i) => {
    const x = gx + (i % cols) * (cw + gap);
    const y = gy + Math.floor(i / cols) * (ch + gap);
    const unlocked = m.n <= save.unlocked;
    const done = save.completed.includes(m.n);
    ctx.fillStyle = done ? 'rgba(46,90,60,0.88)' : unlocked ? 'rgba(16,8,14,0.88)' : 'rgba(16,8,14,0.55)';
    ctx.strokeStyle = done ? '#7bf1a8' : unlocked ? '#ffb703' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, cw, ch, 12);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = unlocked ? '#ffd23f' : '#8a8a8a';
    ctx.font = `900 34px ${FONT}`;
    ctx.fillText(String(m.n), x + 14, y + 42);
    ctx.fillStyle = unlocked ? '#fff8e7' : '#8a8a8a';
    ctx.font = `800 16.5px ${FONT}`;
    wrapText(ctx, m.name, x + 14, y + 66, cw - 24, 19);
    ctx.textAlign = 'right';
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = done ? '#7bf1a8' : '#ffb703';
    ctx.fillText(done ? '✓ DONE' : unlocked ? `🪙${m.reward}` : '🔒', x + cw - 10, y + 26);
    if (unlocked) buttons.push({ id: 'mission:' + m.n, x, y, w: cw, h: ch });
  });

  const by = gy + 2 * (ch + gap) + 26;
  button(ctx, buttons, 'hangar', W / 2 - 330, by, 300, 62, `🛩 HANGAR · 🪙${save.coins}`, { font: 25 });
  button(ctx, buttons, 'fly-next', W / 2 + 30, by, 300, 62, '▶ FLY NEXT MISSION', { primary: true, font: 25 });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,232,214,0.92)';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(CONTROLS.map(([k, v]) => `${k} ${v}`).join('   ·   '), W / 2, H - 26);
  return buttons;
}

export function drawHangar(ctx, W, H, save, t, previewSortie) {
  const buttons = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText('🛩 THE HANGAR', W / 2, 84);
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(`🪙 ${save.coins} coins`, W / 2, 128);

  // Aircraft cards with a big rendered plane on the selected card.
  const cw = 360, ch = 322, gap = 24;
  const gx = W / 2 - (cw * 3 + gap * 2) / 2;
  AIRCRAFT.forEach((ac, i) => {
    const x = gx + i * (cw + gap), y = 156;
    const owned = save.owned.includes(ac.id);
    const selected = save.aircraft === ac.id;
    ctx.fillStyle = selected ? 'rgba(90,40,16,0.92)' : 'rgba(16,8,14,0.88)';
    ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(255,183,3,0.5)';
    ctx.lineWidth = selected ? 4 : 2.5;
    roundRect(ctx, x, y, cw, ch, 16);
    ctx.fill(); ctx.stroke();
    const preview = { ...previewSortie, aircraft: ac, cargo: ac.cargo, bank: Math.sin(t * 1.4 + i) * 0.16 };
    drawAircraft(ctx, W, H, preview, t, { cx: x + cw / 2, cy: y + 118, size: 300, clean: true });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8e7';
    ctx.font = `900 36px ${FONT}`;
    ctx.fillText(ac.name, x + cw / 2, y + 208);
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 16.5px ${FONT}`;
    ctx.fillText(`${ac.role} · 📦×${ac.cargo} · hull ${ac.hull} · fuel ${ac.fuel}`, x + cw / 2, y + 234);
    ctx.fillStyle = 'rgba(255,232,214,0.9)';
    ctx.font = `700 17px ${FONT}`;
    wrapText(ctx, ac.blurb, x + cw / 2, y + 258, cw - 36, 19, true);
    if (!owned) {
      button(ctx, buttons, 'buy-aircraft:' + ac.id, x + 70, y + ch - 58, cw - 140, 46, `BUY 🪙${ac.price}`, { primary: save.coins >= ac.price, font: 22 });
    } else if (!selected) {
      button(ctx, buttons, 'select-aircraft:' + ac.id, x + 70, y + ch - 58, cw - 140, 46, 'SELECT', { font: 22 });
    } else {
      ctx.fillStyle = '#7bf1a8';
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText('✓ SELECTED', x + cw / 2, y + ch - 24);
    }
  });

  // Upgrade rows.
  const uy = 156 + ch + 22;
  UPGRADES.forEach((up, i) => {
    const x = gx + i * (cw + gap);
    const level = save.upgrades[up.id];
    panel(ctx, x, uy, cw, 118, 0.88);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23f';
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText(`${up.icon} ${up.name}`, x + 20, uy + 38);
    ctx.fillStyle = '#fff8e7';
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(up.levels[level], x + 20, uy + 66);
    ctx.fillStyle = 'rgba(255,232,214,0.85)';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(up.effect, x + 20, uy + 90);
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = '#ffb703';
    ctx.fillText('●'.repeat(level) + '○'.repeat(2 - level), x + cw - 86, uy + 38);
    if (level < 2) {
      button(ctx, buttons, 'buy-upgrade:' + up.id, x + cw - 150, uy + 58, 130, 44, `🪙${up.costs[level]}`, { primary: save.coins >= up.costs[level], font: 21 });
    }
  });

  button(ctx, buttons, 'menu', W / 2 - 150, H - 84, 300, 58, '← BACK TO MISSIONS', { font: 23 });
  return buttons;
}

export function drawBriefing(ctx, W, H, mission, save) {
  const buttons = [];
  panel(ctx, W / 2 - 430, 120, 860, 470, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = `900 26px ${FONT}`;
  ctx.fillText(`MISSION ${mission.n} · ${REGIONS[mission.region].name}`, W / 2, 182);
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText(mission.name, W / 2, 246);
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = '#ffe8d6';
  wrapText(ctx, mission.brief, W / 2, 296, 760, 34, true);
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`◎ ${mission.rings} rings    📦 ${mission.drops} drops    ▲ ${mission.thermals} thermals    🛬 land home`, W / 2, 392);
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = '#fff8e7';
  ctx.fillText(`Par ${formatTime(mission.par)} · Reward 🪙${mission.reward} · Aircraft: ${AIRCRAFT.find(a => a.id === save.aircraft).name}`, W / 2, 442);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = 'rgba(255,232,214,0.9)';
  ctx.fillText('Arrows/WASD fly · SHIFT/CTRL throttle · SPACE drops cargo · ride thermals to climb free', W / 2, 492);
  button(ctx, buttons, 'launch', W / 2 - 330, 620, 300, 66, '▶ TAKE OFF', { primary: true, font: 28 });
  button(ctx, buttons, 'menu', W / 2 + 30, 620, 300, 66, '← MISSIONS', { font: 28 });
  return buttons;
}

export function drawDebrief(ctx, W, H, s, save, earned) {
  const buttons = [];
  const success = s.state === 'landed';
  panel(ctx, W / 2 - 460, 86, 920, 560, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = success ? '#7bf1a8' : '#ff5964';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillText(success ? `🛬 ${s.landingGrade}` : s.state === 'ditched' ? '🛬 DITCHED — WALKED HOME' : '💥 CRASHED', W / 2, 162);
  ctx.fillStyle = '#ffe8d6';
  ctx.font = `700 24px ${FONT}`;
  if (!success && s.message) ctx.fillText(s.message, W / 2, 202);

  const rows = [
    ['Rings threaded', `${s.ringsHit}/${s.mission.rings}`],
    ['Cargo delivered', `${s.dropsHit}/${s.mission.drops}${s.bullseyes ? `  (🎯 ${s.bullseyes} bullseye)` : ''}`],
    ['Thermals ridden', `${s.thermalsRidden}/${s.mission.thermals}`],
    ['Best combo', `×${s.bestCombo}`],
    ['Flight time', `${formatTime(s.time)}  (par ${formatTime(s.mission.par)})`],
    ['Hull remaining', `${Math.max(0, Math.round(s.hull))}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 258 + i * 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(k, W / 2 - 380, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff8e7';
    ctx.font = `900 27px ${FONT}`;
    ctx.fillText(v, W / 2 + 60, y);
  });

  // Flight-recorder route trace.
  const tx = W / 2 + 110, ty = 226, tw = 270, th = 250;
  ctx.strokeStyle = 'rgba(255,183,3,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, tx, ty, tw, th, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('FLIGHT RECORDER', tx + tw / 2, ty + 24);
  if (s.trace.length > 1) {
    ctx.strokeStyle = '#7bf1a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    s.trace.forEach((p, i) => {
      const px = tx + tw / 2 + p.x * tw * 0.42;
      const py = ty + th - 16 - (p.z / s.course.length) * (th - 56);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 20px ${FONT}`;
  ctx.fillText('🌋', tx + tw / 2, ty + 52);
  ctx.fillText('🛬', tx + tw / 2, ty + th - 22);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(`SCORE ${s.score}   ·   EARNED 🪙${earned}`, W / 2, 560);
  const ach = save.achievements.length;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffe8d6';
  ctx.fillText(`Achievements ${ach}/${ACHIEVEMENTS.length} · Coins 🪙${save.coins}`, W / 2, 596);
  button(ctx, buttons, 'retry', W / 2 - 470, H - 96, 290, 62, '↻ FLY AGAIN', { font: 25 });
  button(ctx, buttons, 'menu', W / 2 - 145, H - 96, 290, 62, 'MISSIONS', { font: 25 });
  if (success && s.mission.n < 12) {
    button(ctx, buttons, 'next-mission', W / 2 + 180, H - 96, 290, 62, 'NEXT MISSION ▶', { primary: true, font: 25 });
  } else {
    button(ctx, buttons, 'hangar', W / 2 + 180, H - 96, 290, 62, '🛩 HANGAR', { primary: true, font: 25 });
  }
  return buttons;
}

export function drawPause(ctx, W, H) {
  const buttons = [];
  ctx.fillStyle = 'rgba(10,4,8,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText('⏸ PAUSED', W / 2, H / 2 - 90);
  button(ctx, buttons, 'resume', W / 2 - 160, H / 2 - 40, 320, 62, '▶ RESUME', { primary: true, font: 27 });
  button(ctx, buttons, 'menu', W / 2 - 160, H / 2 + 42, 320, 62, 'ABANDON SORTIE', { font: 27 });
  return buttons;
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, center = false) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  const prevAlign = ctx.textAlign;
  if (center) ctx.textAlign = 'center';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  ctx.textAlign = prevAlign;
  return yy;
}
