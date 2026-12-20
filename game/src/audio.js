// Procedural WebAudio: engine hum tied to throttle, ring chimes that rise
// with the combo, cargo thuds, thermal whoosh, landing and crash stingers.
// No audio files, no network. Starts on first user gesture.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

export function setMuted(value) {
  muted = value;
  if (engineGain) engineGain.gain.value = 0;
}
export function isMuted() { return muted; }

export function engineSound(throttle, flying) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + throttle * 95, t, 0.08);
  engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.03 : 0, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function ringChime(combo) {
  const base = 660 * Math.pow(1.059, Math.min(combo, 12));
  tone(base, 0.22, 'sine', 0.14);
  tone(base * 1.5, 0.3, 'sine', 0.1, null, 0.05);
}
export function dropWhistle() { tone(1400, 0.5, 'sine', 0.05, 500); }
export function crateThud(good) {
  tone(good ? 180 : 90, 0.25, 'triangle', 0.18, 60);
  if (good) { tone(880, 0.2, 'sine', 0.12, null, 0.06); tone(1320, 0.28, 'sine', 0.1, null, 0.14); }
}
export function thermalWhoosh() { tone(300, 0.7, 'sine', 0.07, 900); }
export function warningBeep() { tone(980, 0.12, 'square', 0.05); }
export function scrapeSound() { tone(140, 0.3, 'sawtooth', 0.12, 70); }
export function landingSting(perfect) {
  [523, 659, 784].forEach((f, i) => tone(f, 0.35, 'triangle', 0.13, null, i * 0.09));
  if (perfect) tone(1046, 0.5, 'triangle', 0.14, null, 0.3);
}
export function crashSting() {
  tone(220, 0.8, 'sawtooth', 0.16, 40);
  tone(110, 1.0, 'triangle', 0.18, 35, 0.05);
}
export function uiClick() { tone(740, 0.07, 'sine', 0.07); }
export function achievementFanfare() {
  [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, null, i * 0.08));
}
