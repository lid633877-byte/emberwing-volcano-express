// EMBERWING: Volcano Express — static game data.
// 3 aircraft, 12 missions across 3 volcanic regions, 9 upgrade levels,
// 12 achievements. Everything the hangar, briefing and debrief screens read.

export const AIRCRAFT = [
  {
    id: 'sparrow', name: 'SPARROW', role: 'Mail biplane', price: 0,
    speed: 1.0, climb: 1.0, turn: 1.15, hull: 100, fuel: 100, cargo: 3,
    paint: '#e63b2e', trim: '#ffd23f', blurb: 'Slow, honest, turns on a coin. The island postman.',
  },
  {
    id: 'kestrel', name: 'KESTREL', role: 'Cargo monoplane', price: 900,
    speed: 1.25, climb: 1.1, turn: 0.95, hull: 130, fuel: 125, cargo: 5,
    paint: '#1f7a8c', trim: '#f4f1de', blurb: 'Bigger belly, bigger tank. Built for the ash runs.',
  },
  {
    id: 'phoenix', name: 'PHOENIX', role: 'Thermal jet', price: 2400,
    speed: 1.55, climb: 1.45, turn: 0.85, hull: 110, fuel: 150, cargo: 4,
    paint: '#f2f2f2', trim: '#ff6b1a', blurb: 'Rides lava thermals like a lift. Fast and thirsty.',
  },
];

export const REGIONS = [
  { id: 'caldera', name: 'CALDERA RIM', sky: ['#2b1055', '#7597de'], sun: '#ffd23f', ground: '#5a3d4d', lava: '#ff6b1a' },
  { id: 'ashfall', name: 'ASHFALL COAST', sky: ['#1a0b12', '#8c2f39'], sun: '#ffb703', ground: '#4d2c33', lava: '#ff4800' },
  { id: 'obsidian', name: 'OBSIDIAN CANYON', sky: ['#0d1b2a', '#415a77'], sun: '#ffe8d6', ground: '#2c3e57', lava: '#ff8500' },
];

// kind: rings | cargo | thermal | landing | mixed — objective mix per mission.
export const MISSIONS = [
  { n: 1,  name: 'First Post',        region: 0, kind: 'rings',   rings: 5,  drops: 0, thermals: 1, length: 2600, par: 75,  reward: 120, brief: 'Thread 5 golden rings over the caldera rim.' },
  { n: 2,  name: 'Medicine Drop',     region: 0, kind: 'cargo',   rings: 2,  drops: 2, thermals: 1, length: 3000, par: 90,  reward: 180, brief: 'Drop medicine crates on the two lit pads.' },
  { n: 3,  name: 'Thermal School',    region: 0, kind: 'thermal', rings: 3,  drops: 0, thermals: 3, length: 3200, par: 95,  reward: 220, brief: 'Ride 3 lava thermals to climb for free.' },
  { n: 4,  name: 'Rim Runner',        region: 0, kind: 'mixed',   rings: 6,  drops: 1, thermals: 2, length: 3800, par: 110, reward: 300, brief: 'Rings, one drop, then home along the rim.' },
  { n: 5,  name: 'Ashfall Letters',   region: 1, kind: 'cargo',   rings: 3,  drops: 3, thermals: 1, length: 4000, par: 115, reward: 360, brief: 'Three letter sacks through the ashfall.' },
  { n: 6,  name: 'Ember Slalom',      region: 1, kind: 'rings',   rings: 8,  drops: 0, thermals: 2, length: 4200, par: 115, reward: 420, brief: 'Eight rings between the ember columns.' },
  { n: 7,  name: 'Hot Cargo',         region: 1, kind: 'mixed',   rings: 4,  drops: 3, thermals: 2, length: 4600, par: 130, reward: 520, brief: 'Volatile cargo. Gentle hands, low drops.' },
  { n: 8,  name: 'Eruption Window',   region: 1, kind: 'thermal', rings: 5,  drops: 1, thermals: 4, length: 4800, par: 130, reward: 620, brief: 'The mountain is awake. Use its breath.' },
  { n: 9,  name: 'Canyon Post',       region: 2, kind: 'rings',   rings: 9,  drops: 1, thermals: 2, length: 5200, par: 140, reward: 720, brief: 'Nine rings down the obsidian canyon.' },
  { n: 10, name: 'Night Freight',     region: 2, kind: 'cargo',   rings: 4,  drops: 4, thermals: 2, length: 5600, par: 150, reward: 850, brief: 'Four night drops. Trust the pad lights.' },
  { n: 11, name: 'Phoenix Trial',     region: 2, kind: 'mixed',   rings: 8,  drops: 2, thermals: 4, length: 6000, par: 155, reward: 1000, brief: 'Everything at once, against the clock.' },
  { n: 12, name: 'The Last Eruption', region: 2, kind: 'mixed',   rings: 10, drops: 3, thermals: 5, length: 6800, par: 170, reward: 1500, brief: 'Evacuate the island post before the big one.' },
];

export const UPGRADES = [
  { id: 'engine',  name: 'ENGINE',  icon: '⚙', levels: ['Stock pistons', 'Turbocharger', 'Phoenix turbine'], costs: [300, 800], effect: '+12% speed / climb' },
  { id: 'wings',   name: 'WINGS',   icon: '🪽', levels: ['Canvas wings', 'Slotted flaps', 'Thermal foils'], costs: [250, 700], effect: '+15% turn / lift' },
  { id: 'tank',    name: 'TANK',    icon: '⛽', levels: ['Belly tank', 'Wing tanks', 'Ferry tank'], costs: [200, 600], effect: '+30 fuel' },
];

export const ACHIEVEMENTS = [
  { id: 'first-ring',   name: 'First Ring',      desc: 'Thread your first golden ring' },
  { id: 'combo-5',      name: 'Combo ×5',        desc: 'Chain 5 objectives without a miss' },
  { id: 'combo-10',     name: 'Combo ×10',       desc: 'Chain 10 objectives without a miss' },
  { id: 'bullseye',     name: 'Bullseye',        desc: 'Land a crate in the pad centre' },
  { id: 'thermal-ace',  name: 'Thermal Ace',     desc: 'Gain 300 ft in one thermal' },
  { id: 'greased',      name: 'Greased It',      desc: 'Land with a perfect flare' },
  { id: 'untouched',    name: 'Untouched',       desc: 'Finish a mission at full hull' },
  { id: 'under-par',    name: 'Under Par',       desc: 'Beat a mission par time' },
  { id: 'rich',         name: 'Island Rich',     desc: 'Hold 2,000 coins at once' },
  { id: 'fleet',        name: 'Full Fleet',      desc: 'Own all 3 aircraft' },
  { id: 'halfway',      name: 'Halfway Post',    desc: 'Complete mission 6' },
  { id: 'legend',       name: 'Volcano Legend',  desc: 'Complete all 12 missions' },
];

export const CONTROLS = [
  ['← → / A D', 'Bank left / right'],
  ['↑ ↓ / W S', 'Climb / dive'],
  ['SHIFT / CTRL', 'Throttle up / down'],
  ['SPACE', 'Drop cargo crate'],
  ['P', 'Pause'],
  ['M', 'Mute'],
  ['ENTER', 'Confirm / next'],
];
