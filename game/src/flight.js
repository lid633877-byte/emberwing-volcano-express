// Flight model and sortie rules: throttle/bank/climb physics, stall,
// lava-thermal lift, ash-cloud damage, ring threading, cargo drops with
// falling crates, and the landing evaluator for the home strip.

import { buildCourse, terrainHeight, clamp } from './world.js';

export function newSortie(mission, aircraft, upgrades) {
  const course = buildCourse(mission);
  return {
    mission, aircraft, course,
    x: 0, z: 0, alt: 650, heading: 352, speed: 96, throttle: 0.62,
    bank: 0, pitch: 0, vy: 0,
    hull: aircraft.hull, fuel: aircraft.fuel + upgrades.tank * 30,
    cargo: aircraft.cargo, crates: [],
    score: 0, combo: 0, bestCombo: 0, comboTimer: 0,
    time: 0, state: 'flying', // flying | landed | crashed | ditched
    message: '', messageTimer: 0, popups: [], trace: [],
    ringsHit: 0, dropsHit: 0, thermalsRidden: 0, bullseyes: 0,
    thermalGain: 0, inThermal: false, lowWarned: false,
    landingGrade: '', shake: 0,
    wind: 0, flaps: false, bursts: [],
  };
}

export function stepFlight(s, input, dt, upgrades) {
  const events = [];
  if (s.state !== 'flying') return events;
  const ac = s.aircraft;
  const engineBoost = 1 + upgrades.engine * 0.12;
  const wingBoost = 1 + upgrades.wings * 0.15;

  // Throttle and speed: drag pulls speed toward the throttle setting,
  // climbing bleeds speed, diving gains it. Below 52 kt she stalls.
  s.throttle = clamp(s.throttle + input.throttle * dt * 0.55, 0, 1);
  // Flaps: extra lift and drag for slow flight and short landings.
  const flapDrag = s.flaps ? 0.8 : 1;
  const targetSpeed = (38 + s.throttle * 128) * ac.speed * engineBoost * flapDrag;
  s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 0.7);
  s.speed -= s.pitch * dt * 26;
  const stalled = s.speed < (s.flaps ? 42 : 52);
  // Crosswind gusts off the caldera push the plane sideways; crab into it.
  s.wind = Math.sin(s.time * 0.14 + s.mission.n * 1.7) * (5 + s.mission.region * 5)
    + Math.sin(s.time * 0.53) * 3;

  // Bank rolls into lateral movement and heading change.
  const bankTarget = input.bank * 0.85;
  s.bank += (bankTarget - s.bank) * Math.min(1, dt * 5);
  s.x = clamp(s.x + (s.bank * 0.85 * ac.turn * wingBoost + s.wind * 0.0045) * dt, -1.05, 1.05);
  s.heading = (s.heading + s.bank * dt * 22 + 360) % 360;

  // Pitch and vertical speed, plus thermal lift over the lava river.
  const pitchTarget = stalled ? -0.55 : input.pitch * 0.7;
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 4);
  let lift = s.pitch * 300 * ac.climb * engineBoost * (s.speed / 110) + (s.flaps ? 52 : 0);
  const thermal = currentThermal(s);
  s.inThermal = Boolean(thermal);
  if (thermal) {
    const gain = 260 * wingBoost * dt;
    lift += 260 * wingBoost;
    thermal.gained += gain;
    s.thermalGain += gain;
    if (!thermal.counted && thermal.gained > 120) {
      thermal.counted = true;
      s.thermalsRidden++;
      addScore(s, 150, 'THERMAL +150', events, 'thermal');
    }
  }
  s.vy = lift;
  s.alt += lift * dt;
  s.z += s.speed * dt * 2.6;
  s.time += dt;

  // Fuel burn scales with throttle; empty tanks mean a glide home.
  s.fuel = Math.max(0, s.fuel - dt * (0.55 + s.throttle * 1.5));
  if (s.fuel <= 0) s.throttle = Math.max(0, s.throttle - dt * 0.4);
  if (s.fuel < 18 && !s.lowWarned) { s.lowWarned = true; events.push({ type: 'warn', text: 'LOW FUEL' }); }

  // Combo decay.
  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) s.combo = 0;
  }

  checkObjectives(s, events);
  stepCrates(s, dt, events);
  checkAshClouds(s, events);
  checkGround(s, events);

  if (s.messageTimer > 0) s.messageTimer -= dt;
  s.popups = s.popups.filter(p => (p.life -= dt) > 0);
  s.bursts = s.bursts.filter(b => (b.life -= dt) > 0);
  s.shake = Math.max(0, s.shake - dt * 2.2);
  if (s.trace.length === 0 || s.z - s.trace[s.trace.length - 1].z > 60) {
    s.trace.push({ x: s.x, z: s.z, alt: s.alt });
  }
  return events;
}

function currentThermal(s) {
  for (const o of s.course.objectives) {
    if (o.kind !== 'thermal') continue;
    if (s.z > o.z - o.len / 2 && s.z < o.z + o.len / 2 && Math.abs(s.x - o.x) < o.r && s.alt < 1900) return o;
  }
  return null;
}

function addScore(s, points, label, events, type) {
  s.combo++;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.comboTimer = 9;
  const total = Math.round(points * (1 + (s.combo - 1) * 0.25));
  s.score += total;
  s.popups.push({ text: label.replace(/\+\d+/, '+' + total), life: 1.6, combo: s.combo });
  s.bursts.push({ x: s.x, z: s.z + 120, alt: s.alt, life: 0.9, combo: s.combo });
  events.push({ type, combo: s.combo, points: total });
}

function breakCombo(s, label) {
  s.combo = 0;
  s.comboTimer = 0;
  s.message = label;
  s.messageTimer = 2.2;
}

function checkObjectives(s, events) {
  for (const o of s.course.objectives) {
    if (o.done || o.missed) continue;
    if (o.kind === 'ring' && s.z >= o.z) {
      const dx = (s.x - o.x) * 900;
      const dy = s.alt - o.alt;
      if (Math.hypot(dx, dy) < o.r) {
        o.done = true;
        s.ringsHit++;
        addScore(s, 200, 'RING +200', events, 'ring');
      } else {
        o.missed = true;
        breakCombo(s, 'RING MISSED');
        events.push({ type: 'miss', text: 'RING MISSED' });
      }
    }
    if (o.kind === 'drop' && s.z > o.z + 420 && !o.done) {
      o.missed = true;
      breakCombo(s, 'PAD MISSED — NO CRATE');
      events.push({ type: 'miss', text: 'PAD MISSED' });
    }
    if (o.kind === 'thermal' && s.z > o.z + o.len / 2 && !o.done) {
      o.done = o.counted || o.gained > 40;
      if (!o.done) { o.missed = true; }
    }
  }
}

export function dropCrate(s) {
  if (s.state !== 'flying' || s.cargo <= 0) return false;
  s.cargo--;
  s.crates.push({ x: s.x, z: s.z, alt: s.alt - 30, vz: s.speed * 2.6, vy: 0, landed: false });
  return true;
}

function stepCrates(s, dt, events) {
  for (const c of s.crates) {
    if (c.landed) continue;
    c.vy -= 320 * dt;
    c.alt += c.vy * dt;
    c.z += c.vz * dt;
    c.vz *= (1 - dt * 0.55);
    const ground = terrainHeight(c.x, c.z, s.mission.region);
    if (c.alt <= ground + 6) {
      c.alt = ground + 6;
      c.landed = true;
      const pad = s.course.objectives.find(o => o.kind === 'drop' && !o.done && !o.missed &&
        Math.abs(c.x - o.x) < o.r * 1.6 && Math.abs(c.z - o.z) < 260);
      if (pad) {
        pad.done = true;
        s.dropsHit++;
        const centre = Math.abs(c.x - pad.x) < 0.05 && Math.abs(c.z - pad.z) < 90;
        if (centre) s.bullseyes++;
        addScore(s, centre ? 400 : 250, centre ? 'BULLSEYE +400' : 'DELIVERED +250', events, 'crate-good');
      } else {
        breakCombo(s, 'CRATE LOST IN THE ASH');
        events.push({ type: 'crate-bad' });
      }
    }
  }
}

function checkAshClouds(s, events) {
  for (const c of s.course.clouds) {
    if (c.hit) continue;
    if (Math.abs(s.z - c.z) < 60 && Math.abs(s.x - c.x) < c.r && Math.abs(s.alt - c.alt) < 170) {
      c.hit = true;
      s.hull -= 9;
      s.shake = 1;
      s.speed *= 0.92;
      s.message = 'ASH CLOUD — HULL DAMAGE';
      s.messageTimer = 2.2;
      events.push({ type: 'ash' });
      if (s.hull <= 0) finishCrash(s, events, 'The ash took her apart.');
    }
  }
}

function checkGround(s, events) {
  const ground = terrainHeight(s.x, s.z, s.mission.region);
  const strip = s.course.strip;
  const overStrip = Math.abs(s.x - strip.x) < 0.22 && s.z > strip.z - 120 && s.z < strip.z + strip.len;
  if (s.alt > ground + 4 && !(overStrip && s.alt < 90)) return;

  if (overStrip && s.alt < 120) {
    const sink = -s.vy;
    if (s.speed > 128 || sink > 260) {
      finishCrash(s, events, s.speed > 128 ? 'Too fast — she bounced and broke.' : 'Slammed in. The strip wins.');
      return;
    }
    s.state = 'landed';
    s.alt = Math.max(ground, 0);
    const perfect = s.speed < 92 && sink < 90 && Math.abs(s.x) < 0.08;
    const good = s.speed < 112 && sink < 170;
    s.landingGrade = perfect ? 'PERFECT FLARE' : good ? 'SMOOTH TOUCHDOWN' : 'ROUGH BUT HOME';
    const bonus = perfect ? 500 : good ? 300 : 150;
    s.score += bonus;
    s.popups.push({ text: s.landingGrade + ' +' + bonus, life: 2.4, combo: s.combo });
    events.push({ type: 'landed', perfect, grade: s.landingGrade });
    return;
  }
  if (s.alt <= ground + 4) {
    if (s.speed < 62 && Math.abs(s.x) < 0.5) {
      s.state = 'ditched';
      s.message = 'DITCHED IN THE ASH — WALKED HOME';
      events.push({ type: 'ditched' });
    } else {
      finishCrash(s, events, 'Into the mountainside.');
    }
  }
}

function finishCrash(s, events, why) {
  if (s.state !== 'flying') return;
  s.state = 'crashed';
  s.shake = 1.6;
  s.message = why;
  events.push({ type: 'crashed', text: why });
}

export function objectivesDone(s) {
  return s.course.objectives.filter(o => o.done).length;
}
export function objectivesTotal(s) {
  return s.course.objectives.length;
}
export function nextObjective(s) {
  return s.course.objectives.find(o => !o.done && !o.missed && o.z > s.z - 200) || null;
}
