// Scans and surveys: the pulse that answers, the orbit survey that turns a world into a discovery, and what it reveals.
import { surveyTargets, kindInfo, SECTOR_RADIUS } from './sector.js';
import { SHIP, speedOf } from './ship.js';
import { addLog } from './log.js';

export const SCAN_RANGE = 1700;
export const SCAN_TIME = 1.25;
export const SCAN_COOLDOWN = 2.6;
export const SURVEY_TIME = 2.2;
export const SURVEY_REACH = 150;
export const SURVEY_MAX_SPEED = 150;

/** What a survey of this body pays in data: frontier worlds far from Kettle Dock are worth up to 80% more. */
export function surveyValue(target) {
  const frontier = Math.min(1, Math.hypot(target.x, target.y) / SECTOR_RADIUS);
  return Math.round((kindInfo(target).data * (1 + 0.8 * frontier)) / 5) * 5;
}

export function makeScan() {
  return { active: false, r: 0, t: 0, cooldown: 0, x: 0, y: 0, pings: [] };
}

export function startScan(game) {
  const scan = game.scan;
  if (scan.active || scan.cooldown > 0) return false;
  Object.assign(scan, { active: true, r: 0, t: 0, x: game.ship.x, y: game.ship.y });
  return true;
}

/** Grows the pulse; each body the ring crosses is identified and pinged on screen and on the chart. */
export function stepScan(game, dt) {
  const scan = game.scan;
  scan.cooldown = Math.max(0, scan.cooldown - dt);
  scan.pings = scan.pings.filter((p) => (p.life -= dt) > 0);
  if (!scan.active) return 0;
  const before = scan.r;
  scan.t += dt;
  scan.r = SCAN_RANGE * Math.min(1, scan.t / SCAN_TIME);
  let found = 0;
  for (const target of surveyTargets(game.sector)) {
    const d = Math.hypot(target.x - scan.x, target.y - scan.y);
    if (d > before && d <= scan.r) {
      scan.pings.push({ target, life: 5 });
      if (!target.scanned) { target.scanned = true; found++; }
      if (target.system && !target.system.known) {
        target.system.known = true;
        addLog(game, 'Star charted', `${target.system.name}, a ${target.system.cls}, ${target.system.worlds.length} worlds.`, target.system.glow);
      }
      if (target.known === false) target.known = true;
    }
  }
  for (const sys of game.sector.systems) {
    const d = Math.hypot(sys.x - scan.x, sys.y - scan.y);
    if (d > before && d <= scan.r && !sys.known) {
      sys.known = true;
      addLog(game, 'Star charted', `${sys.name}, a ${sys.cls}, ${sys.worlds.length} worlds.`, sys.glow);
    }
  }
  scan.found = (scan.found ?? 0) + found;
  if (scan.t >= SCAN_TIME) {
    scan.active = false; scan.cooldown = SCAN_COOLDOWN;
    const inRange = surveyTargets(game.sector).filter((t) => !t.surveyed && Math.hypot(t.x - scan.x, t.y - scan.y) < SCAN_RANGE);
    const best = inRange.sort((a, b) => surveyValue(b) - surveyValue(a))[0];
    game.scanReport = { life: 4, text: inRange.length ? `Scan: ${scan.found} new contact${scan.found === 1 ? '' : 's'}, ${inRange.length} unsurveyed in range. Richest: ${best.name} (${surveyValue(best)} data)` : 'Scan: nothing unsurveyed in range. Push further out.' };
    scan.found = 0;
  }
  return found;
}

/** The body the ship can survey right now: close, slow enough, and not yet surveyed. */
export function surveyCandidate(game) {
  const { ship, sector } = game;
  let best = null, bestD = Infinity;
  for (const target of surveyTargets(sector)) {
    if (target.surveyed) continue;
    const d = Math.hypot(target.x - ship.x, target.y - ship.y) - target.r;
    if (d < SURVEY_REACH && d < bestD) { best = target; bestD = d; }
  }
  return best;
}

export function makeSurvey() {
  return { target: null, progress: 0 };
}

/** Holding survey while in reach fills the ring; leaving reach or flying too fast breaks it. */
export function stepSurvey(game, holding, dt) {
  const survey = game.survey;
  const target = surveyCandidate(game);
  const tooFast = speedOf(game.ship) > SURVEY_MAX_SPEED;
  if (!target || !holding || tooFast) {
    survey.progress = Math.max(0, survey.progress - dt * 1.5);
    if (target !== survey.target) survey.progress = 0;
    survey.target = target;
    return { target, tooFast, done: null };
  }
  if (target !== survey.target) { survey.target = target; survey.progress = 0; }
  survey.progress += dt / SURVEY_TIME;
  if (survey.progress >= 1) {
    survey.progress = 0;
    survey.target = null;
    return { target, tooFast, done: completeSurvey(game, target) };
  }
  return { target, tooFast, done: null };
}

/** Applies a survey's finding: data, fuel and hull, a log entry, and whatever the world reveals next. */
export function completeSurvey(game, target) {
  const info = kindInfo(target);
  const { ship } = game;
  target.surveyed = true;
  target.scanned = true;
  const bonus = target.system && target.system.worlds.every((w) => w.surveyed || w === target) ? 80 : 0;
  const value = surveyValue(target);
  game.data += value + bonus;
  ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + info.fuel);
  ship.hull = Math.max(1, Math.min(SHIP.maxHull, ship.hull + info.hull));
  game.discoveries++;

  const parts = [];
  if (info.data) parts.push(`+${value + bonus} data`);
  if (info.fuel) parts.push(`+${info.fuel} fuel`);
  if (info.hull) parts.push(`${info.hull > 0 ? '+' : ''}${info.hull} hull`);
  let text = info.note;
  if (bonus) text += ` System ${target.system.name} fully surveyed.`;

  if (info.reveals) {
    const named = reveal(game, target, info.reveals);
    if (named.length) text += ` Marked: ${named.join(', ')}.`;
  }
  if (target.kind === 'gate' && target.twin) {
    target.twin.known = true; target.twin.scanned = true;
    text += ' Fly through it to jump.';
  }
  const color = info.colors ? info.colors[0] : info.color;
  addLog(game, `${target.name}`, `${text} (${parts.join(', ')})`, color, target.kind);
  game.banner = { title: target.kind === 'farwake' ? 'THE FARWAKE' : `Discovery: ${target.name}`, text: info.label + ' — ' + parts.join('  '), color, life: 4 };
  game.flare = { target, life: 1.8, color };
  if (target.kind === 'farwake') game.farwakeFound = true;
  return { target, info, parts };
}

function reveal(game, from, count) {
  const { sector } = game;
  const named = [];
  if (from.kind === 'beacon') {
    const hidden = sector.sites.filter((s) => !s.known && s !== from);
    hidden.sort((a, b) => (a.kind === 'farwake' ? -1 : 0) - (b.kind === 'farwake' ? -1 : 0) || Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y));
    for (const s of hidden.slice(0, count)) { s.known = true; named.push(s.name); game.navTarget = s; }
  } else {
    const hidden = sector.systems.filter((s) => !s.known);
    hidden.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    for (const s of hidden.slice(0, count)) { s.known = true; named.push(s.name); }
  }
  return named;
}

/** A rift gate whose twin is known throws the ship across the sector. */
export function checkGates(game) {
  const { ship, sector } = game;
  if (game.gateCooldown > 0) return null;
  for (const g of sector.sites) {
    if (g.kind !== 'gate' || !g.surveyed || !g.twin) continue;
    if (Math.hypot(g.x - ship.x, g.y - ship.y) < g.r * 0.7) {
      ship.x = g.twin.x + 120; ship.y = g.twin.y; ship.trail.length = 0;
      g.twin.surveyed = true; g.twin.scanned = true; g.twin.known = true;
      game.gateCooldown = 3;
      addLog(game, 'Rift jump', `Folded through ${g.name} to ${g.twin.name}.`, '#c48bff', 'gate');
      return g.twin;
    }
  }
  return null;
}
