// The Lantern Reach: one seeded sector of star systems, orbiting worlds and deep-space sites around Kettle Dock.
import { makeRng, hashSeed } from './rng.js';
import { starName, worldName, ROMAN } from './names.js';

export const SECTOR_RADIUS = 7200;

// What each kind of world is, how it looks and what a survey of it yields.
export const WORLD_KINDS = {
  ice:    { label: 'Ice moon',     colors: ['#e8f4ff', '#9cc8e8', '#5a86b0'], fuel: 35, data: 40,  hull: 0,   note: 'Frozen ocean under the crust. Tanks topped up with meltwater.' },
  gas:    { label: 'Gas giant',    colors: ['#f2c58a', '#c9774a', '#7d3f2c'], fuel: 55, data: 30,  hull: 0,   note: 'Skimmed the upper bands for fuel.' },
  rock:   { label: 'Barren rock',  colors: ['#c8b9a6', '#8a7766', '#4c3f37'], fuel: 0,  data: 60,  hull: 20,  note: 'Ore veins mapped. Hull patched with salvage.' },
  ember:  { label: 'Ember world',  colors: ['#ffcf6e', '#e0532c', '#3a1210'], fuel: 0,  data: 95,  hull: -12, note: 'Lava seas glimpsed. The heat scarred the hull.' },
  garden: { label: 'Living world', colors: ['#8fe0a8', '#2f8f74', '#1c3f6e'], fuel: 10, data: 220, hull: 10,  note: 'Life! Forests under drifting cloud.' },
  ruin:   { label: 'Ruin world',   colors: ['#d9b8ff', '#7a59b8', '#2c2150'], fuel: 0,  data: 140, hull: 0,   note: 'Old towers, still lit. Their charts name hidden systems.', reveals: 2 },
};

export const SITE_KINDS = {
  derelict: { label: 'Derelict hulk',  color: '#ffb36b', fuel: 25, data: 100, hull: 0,  note: 'A silent hauler. Its tanks were not quite empty.' },
  beacon:   { label: 'Lost beacon',    color: '#7cf0ff', fuel: 0,  data: 50,  hull: 0,  note: 'A looping signal points far out. A new site is marked.', reveals: 1 },
  comet:    { label: 'Wandering comet',color: '#bff3ff', fuel: 45, data: 30,  hull: 0,  note: 'Ice tail scooped into the tanks.' },
  gate:     { label: 'Rift gate',      color: '#c48bff', fuel: 0,  data: 80,  hull: 0,  note: 'A ring of old metal folds space to its twin.' },
  farwake:  { label: 'The Farwake',    color: '#ffe9a8', fuel: 0,  data: 600, hull: 0,  note: 'The light at the edge of the Reach. You found it.' },
};

const STAR_CLASSES = [
  { cls: 'amber dwarf', core: '#fff3d6', glow: '#ffae4a', r: [60, 80] },
  { cls: 'white main',  core: '#ffffff', glow: '#cfe3ff', r: [75, 100] },
  { cls: 'blue giant',  core: '#f0f8ff', glow: '#6fa8ff', r: [95, 125] },
  { cls: 'red giant',   core: '#ffe0cc', glow: '#ff5a3c', r: [100, 135] },
];

const KIND_WEIGHTS = [['rock', 5], ['ice', 4], ['gas', 4], ['ember', 3], ['garden', 1.4], ['ruin', 1.2]];

function weightedKind(rng) {
  const total = KIND_WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let roll = rng.next() * total;
  for (const [kind, w] of KIND_WEIGHTS) { roll -= w; if (roll <= 0) return kind; }
  return 'rock';
}

function spacedPoint(rng, taken, minGap, minR, maxR) {
  for (let tries = 0; tries < 400; tries++) {
    const a = rng.next() * Math.PI * 2;
    const d = minR + Math.sqrt(rng.next()) * (maxR - minR);
    const p = { x: Math.cos(a) * d, y: Math.sin(a) * d };
    if (taken.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > minGap)) { taken.push(p); return p; }
  }
  const p = { x: rng.range(-maxR, maxR), y: rng.range(-maxR, maxR) };
  taken.push(p);
  return p;
}

/** Some stars hold an asteroid belt between two orbits: rich-looking, and it grinds the hull of a ship that rushes it. */
function makeBelt(seed, index, sys) {
  const rng = makeRng(hashSeed(seed, 'belt', index));
  if (!rng.chance(0.55)) return null;
  const k = rng.int(0, sys.worlds.length - 2);
  const inner = sys.worlds[k].orbit, outer = sys.worlds[k + 1]?.orbit ?? inner + 220;
  const belt = { r: (inner + outer) / 2, w: Math.min(90, (outer - inner) * 0.45), rocks: [] };
  for (let i = 0; i < 170; i++) {
    belt.rocks.push({ a: rng.next() * Math.PI * 2, off: (rng.next() - 0.5) * belt.w, size: rng.range(2, 6.5), shade: rng.int(0, 2), spin: rng.next() * 6 });
  }
  return belt;
}

export const BELT_SAFE_SPEED = 110;

export function generateSector(seed) {
  const rng = makeRng(seed);
  const used = new Set();
  const taken = [{ x: 0, y: 0 }];
  const systems = [];
  const worlds = [];
  const sites = [];

  for (let i = 0; i < 11; i++) {
    const at = spacedPoint(rng, taken, 1900, 1700, SECTOR_RADIUS - 900);
    const sc = rng.pick(STAR_CLASSES);
    const sys = { id: 's' + i, name: starName(rng), x: at.x, y: at.y, cls: sc.cls, core: sc.core, glow: sc.glow, r: rng.range(sc.r[0], sc.r[1]), known: false, worlds: [] };
    while (systems.some((s) => s.name === sys.name)) sys.name = starName(rng);
    const count = rng.int(2, 4);
    let orbit = sys.r * 2.6 + rng.range(40, 90);
    for (let k = 0; k < count; k++) {
      const kind = k === 0 && i % 4 === 0 ? 'garden' : weightedKind(rng);
      const w = {
        id: sys.id + 'w' + k, kind, system: sys, name: worldName(rng, used) + ' ' + ROMAN[k],
        orbit, angle0: rng.next() * Math.PI * 2, spin: rng.range(0.006, 0.018) * (rng.chance(0.5) ? 1 : -1),
        r: kind === 'gas' ? rng.range(50, 68) : rng.range(26, 40), ringed: kind === 'gas' && rng.chance(0.6),
        seed: rng.int(1, 1e9), scanned: false, surveyed: false, x: 0, y: 0,
      };
      sys.worlds.push(w);
      worlds.push(w);
      orbit += rng.range(170, 260);
    }
    sys.belt = makeBelt(seed, i, sys);
    systems.push(sys);
  }

  const addSite = (kind, minR, maxR, gap = 1100) => {
    const at = spacedPoint(rng, taken, gap, minR, maxR);
    const s = { id: kind + sites.length, kind, x: at.x, y: at.y, r: kind === 'gate' ? 46 : kind === 'farwake' ? 90 : 22, seed: rng.int(1, 1e9), scanned: false, surveyed: false, known: false, name: SITE_KINDS[kind].label };
    sites.push(s);
    return s;
  };
  for (let i = 0; i < 4; i++) addSite('derelict', 1200, SECTOR_RADIUS - 600);
  for (let i = 0; i < 3; i++) addSite('comet', 1400, SECTOR_RADIUS - 600);
  for (let i = 0; i < 3; i++) addSite('beacon', 1600, SECTOR_RADIUS - 1200);
  const gateA = addSite('gate', 1500, 3200);
  const gateB = addSite('gate', SECTOR_RADIUS - 2200, SECTOR_RADIUS - 600, 2200);
  gateA.twin = gateB; gateB.twin = gateA;
  gateA.name = 'Rift gate Near'; gateB.name = 'Rift gate Far';
  const farwake = addSite('farwake', SECTOR_RADIUS - 500, SECTOR_RADIUS - 200, 1400);

  // The nearest systems are on the chart from the start; the rest must be found.
  const byDistance = [...systems].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  byDistance.slice(0, 3).forEach((s) => { s.known = true; });
  gateA.known = true;

  const sector = { seed, systems, worlds, sites, farwake, dock: { x: 0, y: 0, r: 70, name: 'Kettle Dock' } };
  placeWorlds(sector, 0);
  return sector;
}

/** Moves every world along its orbit to the given mission time (seconds). */
export function placeWorlds(sector, t) {
  for (const w of sector.worlds) {
    const a = w.angle0 + t * w.spin;
    w.x = w.system.x + Math.cos(a) * w.orbit;
    w.y = w.system.y + Math.sin(a) * w.orbit;
  }
}

/** Every body a scan or survey can touch: worlds and deep-space sites. */
export function surveyTargets(sector) {
  return [...sector.worlds, ...sector.sites];
}

export function kindInfo(target) {
  return WORLD_KINDS[target.kind] ?? SITE_KINDS[target.kind];
}
