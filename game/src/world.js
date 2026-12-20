// Course generation: one seeded volcanic island run per mission.
// The course is a straight valley (distance along +z, lateral x in [-1, 1],
// altitude in feet). Rings, cargo pads, lava thermals, ash clouds and the
// home strip are placed along it; terrain height rises toward the walls.

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Terrain height (ft) at lateral x and distance z. Valley floor near the
// lava river, canyon walls at the edges, gentle swells along the run.
export function terrainHeight(x, z, region) {
  const wall = Math.pow(Math.abs(x), 3.2) * (region === 2 ? 1500 : 950);
  const swell = Math.sin(z * 0.0016 + x * 2.1) * 90 + Math.sin(z * 0.0007) * 60;
  return Math.max(0, wall + swell - 40);
}

export function lavaRiverX(z) {
  return Math.sin(z * 0.0011) * 0.45;
}

export function buildCourse(mission) {
  const rng = makeRng(1000 + mission.n * 7919);
  const objectives = [];
  const total = mission.rings + mission.drops + mission.thermals;
  const span = mission.length - 900;
  const kinds = [];
  for (let i = 0; i < mission.rings; i++) kinds.push('ring');
  for (let i = 0; i < mission.drops; i++) kinds.push('drop');
  for (let i = 0; i < mission.thermals; i++) kinds.push('thermal');
  // Interleave deterministically so drops and thermals spread along the run.
  kinds.sort((a, b) => hashKind(a, rng) - hashKind(b, rng));
  let lastX = 0;
  kinds.forEach((kind, i) => {
    const z = 650 + (span * (i + 0.5)) / Math.max(total, 1) + (rng() - 0.5) * 160;
    const x = clamp(lastX + (rng() - 0.5) * 1.1, -0.72, 0.72);
    lastX = x;
    if (kind === 'ring') {
      objectives.push({ kind, x, z, alt: 420 + rng() * 620, r: 150, done: false, missed: false });
    } else if (kind === 'drop') {
      objectives.push({ kind, x: clamp(x, -0.6, 0.6), z, alt: 0, r: 0.16, done: false, missed: false });
    } else {
      objectives.push({ kind, x: lavaRiverX(z), z, alt: 0, r: 0.34, len: 520, done: false, missed: false, gained: 0 });
    }
  });
  objectives.sort((a, b) => a.z - b.z);

  const clouds = [];
  const cloudCount = 6 + mission.region * 4;
  for (let i = 0; i < cloudCount; i++) {
    clouds.push({
      x: (rng() - 0.5) * 1.5,
      z: 500 + rng() * (mission.length - 800),
      alt: 500 + rng() * 800,
      r: 0.22 + rng() * 0.18,
      hit: false,
    });
  }

  const strip = { x: 0, z: mission.length, len: 700 };
  return { objectives, clouds, strip, length: mission.length + strip.len };
}

function hashKind(kind, rng) {
  const base = kind === 'ring' ? 0 : kind === 'drop' ? 0.33 : 0.66;
  return base + rng() * 0.3;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
