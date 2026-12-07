// Screenshot scenes (?shot=cover|chart|orbit|report|title&seed=N): a real charter is flown forward by the game's own
// survey rules, then the frame is held so the maker's screenshots show the game exactly as it plays.
import { placeWorlds } from './sector.js';
import { completeSurvey, surveyCandidate, stepScan } from './survey.js';
import { addLog } from './log.js';
import { DAY_SECONDS } from './clock.js';
import { updateGoals } from './goals.js';

/** A survey as the game scores it: the finding, then any charter goal it meets. */
function surveyAndScore(game, target) {
  const result = completeSurvey(game, target);
  updateGoals(game);
  return result;
}
import { burst } from './space-view.js';

/** Flies a believable charter: the nearest worlds and sites surveyed in route order, each on its own day. */
function flyCharter(game, stops, skip = []) {
  const { sector, ship } = game;
  let at = { x: 0, y: 0 };
  const pool = [...sector.worlds.filter((w) => w.system.known), ...sector.sites.filter((s) => s.kind !== 'farwake' && s.kind !== 'gate')].filter((t) => !skip.includes(t));
  for (let i = 0; i < stops; i++) {
    pool.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
    const next = pool.shift();
    if (!next) break;
    game.t += DAY_SECONDS * (2 + (i % 3));
    placeWorlds(sector, game.t);
    game.path.push({ x: next.x + 60, y: next.y + 40 });
    game.explored.push({ x: next.x, y: next.y });
    if (next.system && !next.system.known) next.system.known = true;
    surveyAndScore(game, next);
    ship.fuel = Math.max(18, ship.fuel - 14);
    ship.hull = Math.max(55, ship.hull - 4);
    at = next;
    pool.push(...sector.worlds.filter((w) => w.system.known && !w.surveyed && !pool.includes(w) && !skip.includes(w)));
  }
  for (const e of game.log) e.fresh = 0;
  game.banner = null;
}

function parkNear(game, target, dist, angleOffset = 2.4) {
  const { ship } = game;
  const a = Math.atan2(target.y - target.system.y, target.x - target.system.x) + angleOffset * 0.25;
  ship.x = target.x + Math.cos(a) * (target.r + dist);
  ship.y = target.y + Math.sin(a) * (target.r + dist);
  ship.angle = a + Math.PI * 0.55;
  ship.vx = Math.cos(ship.angle) * 70; ship.vy = Math.sin(ship.angle) * 70;
  ship.trail = Array.from({ length: 60 }, (_, i) => ({ x: ship.x - ship.vx * (60 - i) * 0.03 - Math.sin(i * 0.08) * 30, y: ship.y - ship.vy * (60 - i) * 0.03 }));
}

function scanPulse(game, radius) {
  const scan = game.scan;
  Object.assign(scan, { active: true, r: radius, t: 1.25 * radius / 1700, x: game.ship.x, y: game.ship.y });
  for (const target of [...game.sector.worlds, ...game.sector.sites]) {
    if (Math.hypot(target.x - scan.x, target.y - scan.y) < radius) { target.scanned = true; scan.pings.push({ target, life: 4 }); }
  }
}

function exhaust(game, n) {
  const { ship } = game;
  ship.thrusting = true;
  for (let i = 0; i < n; i++) {
    const back = ship.angle + Math.PI + (Math.random() - 0.5) * 0.35;
    const d = 14 + i * 4;
    game.particles.push({ x: ship.x + Math.cos(back) * d, y: ship.y + Math.sin(back) * d, vx: 0, vy: 0, life: 0.6 - i * 0.03, max: 0.6, color: '120,220,255', size: 2.6 });
  }
}

export function stageShot(game, name) {
  const { sector } = game;
  game.mode = 'play';
  if (name === 'title') { game.mode = 'title'; return; }
  const home = sector.systems.find((s) => s.known && s.worlds.some((w) => w.kind === 'garden')) ?? sector.systems.find((s) => s.known);
  home.known = true;

  if (name === 'cover') {
    const living = sector.systems.filter((s) => s.worlds.some((w) => w.kind === 'garden'));
    living.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    const sys = living[0] ?? home;
    const chosen = sys.worlds.find((w) => w.kind === 'garden') ?? sys.worlds[0];
    flyCharter(game, 7, [chosen]);
    sys.known = true;
    const garden = sys.worlds.find((w) => w.kind === 'garden') ?? sys.worlds[0];
    garden.surveyed = false;
    placeWorlds(sector, game.t);
    parkNear(game, garden, 120, 1.2);
    scanPulse(game, 10);
    stepScan(game, 2);
    game.scanReport.life = 3;
    scanPulse(game, 600);
    game.t += DAY_SECONDS;
    surveyAndScore(game, garden);
    game.banner.life = 3;
    game.flare.life = 1.35;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996, d = garden.r + 14 + Math.abs(Math.sin(i * 12.9898)) * 120;
      game.particles.push({ x: garden.x + Math.cos(a) * d, y: garden.y + Math.sin(a) * d, vx: 0, vy: 0, life: 0.2 + Math.abs(Math.sin(i * 78.233)) * 1.1, max: 1.4, color: i % 3 ? '255,220,140' : '140,255,200', size: 2.6 });
    }
    game.navTarget = sector.farwake;
    exhaust(game, 10);
    const zoom = Number(new URLSearchParams(location.search).get('zoom') ?? 0.92);
    game.cam = { x: game.ship.x * 0.55 + sys.x * 0.45 - 110, y: game.ship.y * 0.55 + sys.y * 0.45 + 30, z: zoom };
    game.ship.fuel = 58; game.ship.hull = 81;
  } else if (name === 'orbit') {
    flyCharter(game, 4);
    const giant = sector.worlds.find((w) => w.kind === 'gas' && w.ringed && w.system.known) ?? sector.worlds.find((w) => w.kind === 'gas');
    giant.system.known = true;
    giant.surveyed = false;
    parkNear(game, giant, 58, 1);
    game.ship.braking = true;
    scanPulse(game, 520);
    game.survey.target = giant;
    game.survey.progress = 0.4;
    game.cam = { x: game.ship.x * 0.5 + giant.x * 0.5, y: game.ship.y * 0.5 + giant.y * 0.5, z: 1.35 };
    game.ship.fuel = 22; game.ship.hull = 74;
    addLog(game, 'Fuel low', `Fuel at 22. ${giant.name} can be skimmed for fuel.`, '#ffb347');
  } else if (name === 'farwake') {
    flyCharter(game, 13);
    surveyAndScore(game, sector.sites.find((s) => s.kind === 'beacon'));
    game.jumped = true;
    updateGoals(game);
    game.banner = null; game.flare = null;
    game.t += DAY_SECONDS * 9;
    const fw = sector.farwake;
    const a = Math.atan2(fw.y, fw.x) + Math.PI + 0.5;
    Object.assign(game.ship, { x: fw.x + Math.cos(a) * 205, y: fw.y + Math.sin(a) * 205, angle: a + Math.PI - 0.25, fuel: 31, hull: 63 });
    game.ship.vx = Math.cos(game.ship.angle) * 60; game.ship.vy = Math.sin(game.ship.angle) * 60;
    game.ship.trail = Array.from({ length: 60 }, (_, i) => ({ x: game.ship.x - game.ship.vx * (60 - i) * 0.05, y: game.ship.y - game.ship.vy * (60 - i) * 0.05 + Math.sin(i * 0.1) * 20 }));
    exhaust(game, 8);
    game.navTarget = fw;
    fw.scanned = true; fw.known = true;
    game.survey.target = fw;
    game.survey.progress = 0.55;
    scanPulse(game, 420);
    addLog(game, 'Signal rising', 'The light at the edge fills the canopy. Every instrument hums.', '#ffe9a8');
    game.cam = { x: game.ship.x * 0.45 + fw.x * 0.55, y: game.ship.y * 0.45 + fw.y * 0.55 + 20, z: 0.85 };
  } else if (name === 'chart') {
    flyCharter(game, 11);
    const beacon = sector.sites.find((s) => s.kind === 'beacon');
    surveyAndScore(game, beacon);
    game.banner = null;
    game.navTarget = sector.farwake;
    game.ship.x = beacon.x + 80; game.ship.y = beacon.y; game.ship.angle = Math.atan2(sector.farwake.y - beacon.y, sector.farwake.x - beacon.x);
    game.ship.fuel = 71;
    game.mode = 'map';
  } else if (name === 'report') {
    flyCharter(game, 16);
    for (const w of sector.worlds.filter((x) => x.kind === 'garden' && !x.surveyed).slice(0, 2)) {
      game.t += DAY_SECONDS * 3;
      w.system.known = true;
      surveyAndScore(game, w);
    }
    const beacon = sector.sites.find((s) => s.kind === 'beacon');
    surveyAndScore(game, beacon);
    game.t += DAY_SECONDS * 6;
    surveyAndScore(game, sector.farwake);
    game.endReason = 'farwake';
    addLog(game, 'Charter closed', `Final survey: ${game.data} data.`, '#ffe9b0');
    game.mode = 'end';
  }
  for (const e of game.log) e.fresh = 0;
  if (game.log[0]) game.log[0].fresh = 0.8;
}
