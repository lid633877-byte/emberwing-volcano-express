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
  // Compact instrument bar: lit speed / altitude / heading / score
  // plus a live artificial horizon, so the frame stays on the flying.
  panel(ctx, 14, 10, W - 28, 66, 0.8);
  const cells = [
    ['SPD', String(Math.round(s.speed)), 'KT'],
    ['ALT', String(Math.max(0, Math.round(s.alt))), 'FT'],
    ['HDG', String(Math.round(s.heading)).padStart(3, '0') + '\u00b0', ''],
    ['SCORE', String(s.score), ''],
  ];
  cells.forEach(([label, value, unit], i) => {
    const x = 40 + i * (W - 260) / 4;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(label, x, 32);
    ctx.fillStyle = '#fff8e7';
    ctx.font = `900 36px ${FONT}`;
    ctx.fillText(value, x, 68);
    const w = ctx.measureText(value).width;
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(unit, x + w + 5, 68);
  });
  drawArtificialHorizon(ctx, W - 92, 43, 27, s);

  // Objective banner: one line, one quiet subline, nothing else up top.
  const next = nextObjective(s);
  const done = objectivesDone(s), total = objectivesTotal(s);
  let banner;
  if (s.z > s.course.strip.z - 1400) banner = 'LAND ON THE LIT STRIP';
  else if (next?.kind === 'ring') banner = `THREAD THE GOLDEN RING \u2014 ${Math.max(0, Math.round(next.z - s.z))} m`;
  else if (next?.kind === 'drop') banner = `DROP CARGO ON THE PAD [SPACE] \u2014 ${Math.max(0, Math.round(next.z - s.z))} m`;
  else if (next?.kind === 'thermal') banner = `RIDE THE LAVA THERMAL \u2014 ${Math.max(0, Math.round(next.z - s.z))} m`;
  else banner = 'HEAD FOR THE HOME STRIP';
  ctx.textAlign = 'center';
  ctx.font = `900 25px ${FONT}`;
  const bw = Math.min(W - 240, ctx.measureText(banner).width + 52);
  panel(ctx, W / 2 - bw / 2, 86, bw, 40, 0.72);
  ctx.fillStyle = '#ffe8d6';
  ctx.fillText(banner, W / 2, 114);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = 'rgba(255,232,214,0.95)';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 6;
  ctx.fillText(`OBJECTIVES ${done}/${total}  \u00b7  ${s.mission.name.toUpperCase()}  \u00b7  ${formatTime(s.time)} / PAR ${formatTime(s.mission.par)}`, W / 2, 146);
  ctx.shadowBlur = 0;

  // Combo, kept clear of the banner.
  if (s.combo >= 2) {
    ctx.textAlign = 'right';
    ctx.font = `900 ${32 + Math.sin(t * 8) * 2}px ${FONT}`;
    ctx.fillStyle = '#ff7b2e';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 10;
    ctx.fillText(`COMBO \u00d7${s.combo}`, W - 30, 150);
    ctx.shadowBlur = 0;
  }

  // Score popups, below the banner line.
  s.popups.forEach((p, i) => {
    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.font = `900 34px ${FONT}`;
    ctx.fillStyle = '#7bf1a8';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 10;
    ctx.fillText(p.text, W / 2, H * 0.3 - i * 42 - (1.6 - p.life) * 22);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  });

  if (s.messageTimer > 0 && s.message) {
    ctx.textAlign = 'center';
    ctx.font = `900 27px ${FONT}`;
    ctx.fillStyle = '#ff5964';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText(s.message, W / 2, H * 0.24);
    ctx.shadowBlur = 0;
  }
  if (s.inThermal) {
    ctx.textAlign = 'center';
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = '#ffd23f';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 8;
    ctx.fillText('THERMAL LIFT', W / 2, H * 0.86);
    ctx.shadowBlur = 0;
  }

  drawGauges(ctx, W, H, s);
  drawWindFlapPill(ctx, W, H, s);
}

function drawArtificialHorizon(ctx, cx, cy, r, s) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-s.bank * 0.7);
  const pitchPx = clamp(s.pitch, -0.8, 0.8) * r * 0.55;
  ctx.fillStyle = '#3d7ea6';
  ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 1.4, pitchPx - 1, r * 2.8, 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,183,3,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.18, cy);
  ctx.moveTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawWindFlapPill(ctx, W, H, s) {
  const wind = Math.round(s.wind || 0);
  const arrow = wind > 1 ? '\u2192' : wind < -1 ? '\u2190' : '\u00b7';
  const label = `WIND ${arrow} ${Math.abs(wind)} KT    FLAPS ${s.flaps ? 'DOWN [F]' : 'UP [F]'}`;
  ctx.font = `800 16px ${FONT}`;
  const w = ctx.measureText(label).width + 40;
  panel(ctx, W / 2 - w / 2, H - 52, w, 36, 0.78);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.flaps ? '#7bf1a8' : '#ffe8d6';
  ctx.fillText(label, W / 2, H - 28);
}

function drawGauges(ctx, W, H, s) {
  const x = 16, y = H - 104;
  panel(ctx, x, y, 272, 88, 0.8);
  bar(ctx, x + 16, y + 12, 240, 'HULL', s.hull / s.aircraft.hull, s.hull > 35 ? '#7bf1a8' : '#ff5964');
  bar(ctx, x + 16, y + 40, 240, 'FUEL', clamp(s.fuel / 150, 0, 1), s.fuel > 18 ? '#ffd23f' : '#ff5964');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText('CARGO', x + 16, y + 80);
  for (let i = 0; i < Math.max(0, s.cargo); i++) {
    const bx = x + 82 + i * 26;
    ctx.fillStyle = '#b07d4f';
    ctx.fillRect(bx, y + 62, 20, 18);
    ctx.strokeStyle = '#6f4a26';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(bx, y + 62, 20, 18);
    ctx.beginPath();
    ctx.moveTo(bx, y + 62); ctx.lineTo(bx + 20, y + 80);
    ctx.moveTo(bx + 20, y + 62); ctx.lineTo(bx, y + 80);
    ctx.stroke();
  }
  if (s.cargo <= 0) {
    ctx.fillStyle = '#fff8e7';
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText('empty', x + 82, y + 79);
  }

  const tx = W - 104, ty = H - 146;
  panel(ctx, tx, ty, 88, 130, 0.8);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText('THROTTLE', tx + 44, ty + 21);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(tx + 33, ty + 30, 22, 80);
  const fillH = 80 * s.throttle;
  const g = ctx.createLinearGradient(0, ty + 110, 0, ty + 30);
  g.addColorStop(0, '#ff6b1a');
  g.addColorStop(1, '#ffd23f');
  ctx.fillStyle = g;
  ctx.fillRect(tx + 33, ty + 110 - fillH, 22, fillH);
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 18px ${FONT}`;
  ctx.fillText(Math.round(s.throttle * 100) + '%', tx + 44, ty + 128);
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
  ctx.fillText('VOLCANO EXPRESS', W / 2, 182);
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
    ctx.fillText(done ? 'DONE' : unlocked ? `${m.reward}c` : 'LOCKED', x + cw - 10, y + 26);
    if (unlocked) buttons.push({ id: 'mission:' + m.n, x, y, w: cw, h: ch });
  });

  const by = gy + 2 * (ch + gap) + 26;
  button(ctx, buttons, 'hangar', W / 2 - 330, by, 300, 62, `HANGAR \u00b7 ${save.coins} coins`, { font: 25 });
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
  ctx.fillText('THE HANGAR', W / 2, 84);
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(`${save.coins} coins`, W / 2, 128);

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
    drawAircraft(ctx, W, H, preview, t, { cx: x + cw / 2, cy: y + 102, size: 262, clean: true });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8e7';
    ctx.font = `900 36px ${FONT}`;
    ctx.fillText(ac.name, x + cw / 2, y + 196);
    ctx.fillStyle = '#ffb703';
    ctx.font = `800 16.5px ${FONT}`;
    ctx.fillText(`${ac.role} \u00b7 cargo ${ac.cargo} \u00b7 hull ${ac.hull} \u00b7 fuel ${ac.fuel}`, x + cw / 2, y + 220);
    ctx.fillStyle = 'rgba(255,232,214,0.9)';
    ctx.font = `700 17px ${FONT}`;
    wrapText(ctx, ac.blurb, x + cw / 2, y + 244, cw - 44, 19, true);
    if (!owned) {
      button(ctx, buttons, 'buy-aircraft:' + ac.id, x + 70, y + ch - 58, cw - 140, 46, `BUY ${ac.price} coins`, { primary: save.coins >= ac.price, font: 22 });
    } else if (!selected) {
      button(ctx, buttons, 'select-aircraft:' + ac.id, x + 70, y + ch - 58, cw - 140, 46, 'SELECT', { font: 22 });
    } else {
      ctx.fillStyle = '#7bf1a8';
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText('SELECTED', x + cw / 2, y + ch - 24);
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
      button(ctx, buttons, 'buy-upgrade:' + up.id, x + cw - 150, uy + 58, 130, 44, `${up.costs[level]}c`, { primary: save.coins >= up.costs[level], font: 21 });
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
  ctx.fillText(`${mission.rings} rings    ${mission.drops} cargo drops    ${mission.thermals} thermals    land home`, W / 2, 392);
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = '#fff8e7';
  ctx.fillText(`Par ${formatTime(mission.par)} \u00b7 Reward ${mission.reward} coins \u00b7 Aircraft: ${AIRCRAFT.find(a => a.id === save.aircraft).name}`, W / 2, 442);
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
  ctx.fillText(success ? s.landingGrade : s.state === 'ditched' ? 'DITCHED \u2014 WALKED HOME' : 'CRASHED', W / 2, 162);
  ctx.fillStyle = '#ffe8d6';
  ctx.font = `700 24px ${FONT}`;
  if (!success && s.message) ctx.fillText(s.message, W / 2, 202);

  const rows = [
    ['Rings threaded', `${s.ringsHit}/${s.mission.rings}`],
    ['Cargo delivered', `${s.dropsHit}/${s.mission.drops}${s.bullseyes ? `  (${s.bullseyes} bullseye)` : ''}`],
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
  ctx.fillText('VOLCANO', tx + tw / 2, ty + 52);
  ctx.fillText('STRIP', tx + tw / 2, ty + th - 22);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(`SCORE ${s.score}   \u00b7   EARNED ${earned} coins`, W / 2, 560);
  const ach = save.achievements.length;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffe8d6';
  ctx.fillText(`Achievements ${ach}/${ACHIEVEMENTS.length} \u00b7 Coins ${save.coins}`, W / 2, 596);
  button(ctx, buttons, 'retry', W / 2 - 470, H - 96, 290, 62, '↻ FLY AGAIN', { font: 25 });
  button(ctx, buttons, 'menu', W / 2 - 145, H - 96, 290, 62, 'MISSIONS', { font: 25 });
  if (success && s.mission.n < 12) {
    button(ctx, buttons, 'next-mission', W / 2 + 180, H - 96, 290, 62, 'NEXT MISSION ▶', { primary: true, font: 25 });
  } else {
    button(ctx, buttons, 'hangar', W / 2 + 180, H - 96, 290, 62, 'HANGAR', { primary: true, font: 25 });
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
  ctx.fillText('PAUSED', W / 2, H / 2 - 90);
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
