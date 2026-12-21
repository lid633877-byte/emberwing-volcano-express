// EMBERWING: Volcano Express — game shell.
// Screen state machine (menu / hangar / briefing / flying / paused /
// debrief), keyboard + mouse + touch input, persistent save (coins,
// aircraft, upgrades, achievements), deterministic screenshot modes
// (?shot=cover|cargo|landing|hangar) and the main loop.

import { AIRCRAFT, MISSIONS, UPGRADES } from './data.js';
import { newSortie, stepFlight, dropCrate } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, drawMenu, drawHangar, drawBriefing, drawDebrief, drawPause } from './hud.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- persistent save -------------------------------------------------
const SAVE_KEY = 'emberwing-save-v1';
function defaultSave() {
  return {
    coins: 150, unlocked: 1, completed: [], owned: ['sparrow'],
    aircraft: 'sparrow', upgrades: { engine: 0, wings: 0, tank: 0 },
    achievements: [],
  };
}
let save = defaultSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...defaultSave(), ...JSON.parse(raw) };
} catch { /* private mode: play unsaved */ }
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

// ---- game state ------------------------------------------------------
let screen = 'menu'; // menu | hangar | briefing | flying | paused | debrief
let sortie = null;
let briefingMission = MISSIONS[0];
let earnedCoins = 0;
let buttons = [];
let toast = '';
let toastTimer = 0;
const keys = new Set();
let touchBank = 0, touchPitch = 0;

function aircraft() { return AIRCRAFT.find(a => a.id === save.aircraft) || AIRCRAFT[0]; }

function startSortie(mission) {
  sortie = newSortie(mission, aircraft(), save.upgrades);
  screen = 'flying';
  statusEl.textContent = `Mission ${mission.n}: ${mission.name}. ${mission.brief}`;
}

function unlockAchievement(id) {
  if (save.achievements.includes(id)) return;
  save.achievements.push(id);
  persist();
  toast = 'ACHIEVEMENT UNLOCKED';
  toastTimer = 2.6;
  audio.achievementFanfare();
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') {
      audio.ringChime(e.combo);
      unlockAchievement('first-ring');
      if (e.combo >= 5) unlockAchievement('combo-5');
      if (e.combo >= 10) unlockAchievement('combo-10');
    } else if (e.type === 'thermal') {
      audio.thermalWhoosh();
      if (sortie.thermalGain >= 300) unlockAchievement('thermal-ace');
    } else if (e.type === 'crate-good') {
      audio.crateThud(true);
      if (sortie.bullseyes > 0) unlockAchievement('bullseye');
    } else if (e.type === 'crate-bad') audio.crateThud(false);
    else if (e.type === 'ash') audio.scrapeSound();
    else if (e.type === 'warn') audio.warningBeep();
    else if (e.type === 'landed') {
      audio.landingSting(e.perfect);
      if (e.perfect) unlockAchievement('greased');
      finishSortie(true);
    } else if (e.type === 'crashed') { audio.crashSting(); finishSortie(false); }
    else if (e.type === 'ditched') finishSortie(false);
  }
}

function finishSortie(success) {
  const s = sortie;
  earnedCoins = Math.round(s.score / 10);
  if (success) {
    earnedCoins += s.mission.reward;
    if (!save.completed.includes(s.mission.n)) save.completed.push(s.mission.n);
    save.unlocked = Math.max(save.unlocked, Math.min(12, s.mission.n + 1));
    if (s.hull >= s.aircraft.hull) unlockAchievement('untouched');
    if (s.time <= s.mission.par) unlockAchievement('under-par');
    if (s.mission.n >= 6) unlockAchievement('halfway');
    if (s.mission.n >= 12) unlockAchievement('legend');
  }
  save.coins += earnedCoins;
  if (save.coins >= 2000) unlockAchievement('rich');
  persist();
  audio.engineSound(0, false);
  setTimeout(() => { if (screen === 'flying') screen = 'debrief'; }, 1400);
}

// ---- input -----------------------------------------------------------
window.addEventListener('keydown', (ev) => {
  audio.ensureAudio();
  const k = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  if (k === 'm') { audio.setMuted(!audio.isMuted()); toast = audio.isMuted() ? 'MUTED' : 'SOUND ON'; toastTimer = 1.6; }
  if (screen === 'flying') {
    if (k === ' ') { if (dropCrate(sortie)) audio.dropWhistle(); }
    if (k === 'f') { sortie.flaps = !sortie.flaps; toast = sortie.flaps ? 'FLAPS DOWN' : 'FLAPS UP'; toastTimer = 1.2; }
    if (k === 'p' || k === 'escape') screen = 'paused';
  } else if (screen === 'paused' && (k === 'p' || k === 'escape' || k === 'enter')) {
    screen = 'flying';
  } else if (screen === 'briefing' && k === 'enter') {
    startSortie(briefingMission);
  } else if (screen === 'menu' && k === 'enter') {
    briefingMission = MISSIONS[Math.min(save.unlocked, 12) - 1];
    screen = 'briefing';
  }
  keys.add(k);
});
window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));

canvas.addEventListener('pointerdown', (ev) => {
  audio.ensureAudio();
  const x = ev.clientX, y = ev.clientY;
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      audio.uiClick();
      activate(b.id);
      return;
    }
  }
  if (screen === 'flying') {
    // Touch steering: hold left/right/top/bottom thirds to bank and pitch.
    touchBank = x < W * 0.33 ? -1 : x > W * 0.67 ? 1 : 0;
    touchPitch = y < H * 0.4 ? 1 : y > H * 0.75 ? -1 : 0;
  }
});
canvas.addEventListener('pointerup', () => { touchBank = 0; touchPitch = 0; });
canvas.addEventListener('dblclick', () => {
  if (screen === 'flying' && dropCrate(sortie)) audio.dropWhistle();
});

function activate(id) {
  if (id.startsWith('mission:')) {
    briefingMission = MISSIONS[Number(id.split(':')[1]) - 1];
    screen = 'briefing';
  } else if (id === 'fly-next') {
    briefingMission = MISSIONS[Math.min(save.unlocked, 12) - 1];
    screen = 'briefing';
  } else if (id === 'hangar') screen = 'hangar';
  else if (id === 'menu') screen = 'menu';
  else if (id === 'launch') startSortie(briefingMission);
  else if (id === 'resume') screen = 'flying';
  else if (id === 'retry') startSortie(sortie.mission);
  else if (id === 'next-mission') {
    briefingMission = MISSIONS[Math.min(11, sortie.mission.n)];
    screen = 'briefing';
  } else if (id.startsWith('buy-aircraft:')) {
    const ac = AIRCRAFT.find(a => a.id === id.split(':')[1]);
    if (ac && save.coins >= ac.price && !save.owned.includes(ac.id)) {
      save.coins -= ac.price;
      save.owned.push(ac.id);
      save.aircraft = ac.id;
      if (save.owned.length >= 3) unlockAchievement('fleet');
      persist();
    } else { toast = 'NOT ENOUGH COINS'; toastTimer = 1.8; }
  } else if (id.startsWith('select-aircraft:')) {
    save.aircraft = id.split(':')[1];
    persist();
  } else if (id.startsWith('buy-upgrade:')) {
    const up = UPGRADES.find(u => u.id === id.split(':')[1]);
    const level = save.upgrades[up.id];
    if (level < 2 && save.coins >= up.costs[level]) {
      save.coins -= up.costs[level];
      save.upgrades[up.id]++;
      persist();
    } else { toast = 'NOT ENOUGH COINS'; toastTimer = 1.8; }
  }
}

function readInput() {
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  return {
    bank: (right ? 1 : 0) - (left ? 1 : 0) + touchBank,
    pitch: (up ? 1 : 0) - (down ? 1 : 0) + touchPitch,
    throttle: (keys.has('shift') ? 1 : 0) - (keys.has('control') ? 1 : 0),
  };
}

// ---- deterministic screenshot modes ----------------------------------
const shotMode = new URLSearchParams(location.search).get('shot');
function setupShot(mode) {
  save = { ...defaultSave(), coins: 1850, unlocked: 8, completed: [1, 2, 3, 4, 5, 6, 7], owned: ['sparrow', 'kestrel'], aircraft: 'sparrow', upgrades: { engine: 1, wings: 1, tank: 1 } };
  if (mode === 'hangar') {
    sortie = newSortie(MISSIONS[7], aircraft(), save.upgrades);
    screen = 'hangar';
    return;
  }
  const mission = mode === 'landing' ? MISSIONS[10] : MISSIONS[7];
  sortie = newSortie(mission, aircraft(), save.upgrades);
  screen = 'flying';
  const rings = sortie.course.objectives.filter(o => o.kind === 'ring');
  const ring = rings[Math.min(2, rings.length - 1)];
  const pad = sortie.course.objectives.find(o => o.kind === 'drop');
  if (mode === 'cover' && ring) {
    sortie.z = ring.z - 720;
    sortie.x = ring.x - 0.1;
    sortie.alt = ring.alt + 16;
    sortie.bank = 0.34;
    sortie.wind = 9;
    sortie.speed = 138;
    sortie.throttle = 0.82;
    sortie.score = 2450;
    sortie.combo = 6;
    sortie.popups.push({ text: 'RING +325', life: 1.5, combo: 6 });
    sortie.cargo = 3;
  } else if (mode === 'cargo' && pad) {
    sortie.z = pad.z - 680;
    sortie.x = pad.x - 0.06;
    sortie.alt = 600;
    sortie.bank = -0.18;
    sortie.wind = -7;
    sortie.speed = 104;
    sortie.throttle = 0.55;
    sortie.score = 1680;
    sortie.combo = 4;
    sortie.cargo = 2;
    sortie.crates.push({ x: pad.x, z: pad.z - 240, alt: 330, vz: 120, vy: -60, landed: false });
    sortie.popups.push({ text: 'DELIVERED +250', life: 1.5, combo: 4 });
  } else if (mode === 'landing') {
    sortie.z = sortie.course.strip.z - 400;
    sortie.x = 0.03;
    sortie.alt = 138;
    sortie.bank = 0.08;
    sortie.speed = 84;
    sortie.throttle = 0.36;
    sortie.score = 3120;
    sortie.combo = 8;
    sortie.cargo = 0;
    sortie.flaps = true;
    sortie.wind = 6;
    sortie.popups.push({ text: 'FINAL APPROACH', life: 1.5, combo: 8 });
  }
  // Mark earlier objectives done so banner and counter tell one story.
  const focusZ = mode === 'cargo' && pad ? pad.z : mode === 'cover' && ring ? ring.z : sortie.z;
  for (const o of sortie.course.objectives) {
    if (o.z < focusZ - 10) o.done = true;
  }
  sortie.time = 74;
  sortie.fuel = 96;
  sortie.hull = 92;
  // Warm the trace so the recorder has a route.
  for (let z = 0; z < sortie.z; z += 90) {
    sortie.trace.push({ x: Math.sin(z * 0.002) * 0.4, z, alt: 650 });
  }
}
if (shotMode) setupShot(shotMode);

// Menu backdrop sortie: slow scenic flight behind the screens.
if (!sortie) {
  sortie = newSortie(MISSIONS[7], aircraft(), save.upgrades);
  sortie.z = 1500;
  sortie.alt = 780;
  sortie.bank = 0.3;
}

// ---- main loop ---------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (screen === 'flying' && !shotMode) {
    const events = stepFlight(sortie, readInput(), dt, save.upgrades);
    handleEvents(events);
    audio.engineSound(sortie.throttle, sortie.state === 'flying');
  } else if (screen !== 'flying' && !shotMode) {
    // Scenic backdrop drift.
    sortie.z += dt * 130;
    if (sortie.z > sortie.course.length - 1600) sortie.z = 600;
    sortie.bank = Math.sin(t * 0.5) * 0.35;
    sortie.x = Math.sin(t * 0.23) * 0.3;
    audio.engineSound(0, false);
  }
  if (toastTimer > 0) toastTimer -= dt;

  ctx.save();
  if (sortie.shake > 0) {
    ctx.translate((Math.random() - 0.5) * sortie.shake * 14, (Math.random() - 0.5) * sortie.shake * 10);
  }
  drawScene(ctx, W, H, sortie, shotMode ? 12.5 : t);
  ctx.restore();

  buttons = [];
  if (screen !== 'flying' && screen !== 'paused') {
    ctx.fillStyle = 'rgba(10,16,24,0.78)';
    ctx.fillRect(0, 0, W, H);
  }
  if (screen === 'flying' || screen === 'paused') drawHud(ctx, W, H, sortie, t);
  if (screen === 'menu') buttons = drawMenu(ctx, W, H, save, t);
  else if (screen === 'hangar') buttons = drawHangar(ctx, W, H, save, t, sortie);
  else if (screen === 'briefing') buttons = drawBriefing(ctx, W, H, briefingMission, save);
  else if (screen === 'debrief') buttons = drawDebrief(ctx, W, H, sortie, save, earnedCoins);
  else if (screen === 'paused') buttons = drawPause(ctx, W, H);

  if (toastTimer > 0 && toast) {
    ctx.textAlign = 'center';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText(toast, W / 2, 64);
    ctx.shadowBlur = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: lets the automated playtest drive and inspect the game.
window.__emberwing = {
  get screen() { return screen; },
  get sortie() { return sortie; },
  get save() { return save; },
  start: (n) => startSortie(MISSIONS[n - 1]),
  drop: () => dropCrate(sortie),
  press: (k) => keys.add(k),
  release: (k) => keys.delete(k),
};
