// Headless check of the game rules (no browser): sector generation, flight, scanning, surveying, reveals and gates.
import { generateSector, placeWorlds, surveyTargets } from '../game/src/sector.js';
import { makeShip, stepShip, speedOf } from '../game/src/ship.js';
import { makeScan, startScan, stepScan, makeSurvey, stepSurvey, checkGates } from '../game/src/survey.js';

let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

for (const seed of [1, 7, 42, 99, 1234]) {
  const sector = generateSector(seed);
  const game = { sector, ship: makeShip(0, 150), t: 0, data: 0, discoveries: 0, log: [], scan: makeScan(), survey: makeSurvey(), navTarget: null, banner: null, particles: [], explored: [], path: [], gateCooldown: 0 };
  check(sector.systems.length === 11 && sector.worlds.length >= 22, `seed ${seed}: 11 systems, ${sector.worlds.length} worlds, ${sector.sites.length} sites`);
  check(sector.systems.filter((s) => s.known).length === 3, `seed ${seed}: 3 stars charted at launch`);
  const nearest = Math.min(...sector.systems.map((s) => Math.hypot(s.x, s.y)));
  check(nearest > 1500, `seed ${seed}: nearest star ${Math.round(nearest)} from dock`);

  // Burn for two seconds: speed rises, fuel falls.
  for (let i = 0; i < 120; i++) stepShip(game.ship, sector, { turn: 0, thrust: true, boost: false, brake: false }, 1 / 60);
  check(speedOf(game.ship) > 300 && game.ship.fuel < 95, `seed ${seed}: thrust gives speed ${Math.round(speedOf(game.ship))}, fuel ${game.ship.fuel.toFixed(1)}`);
  // Coast: drift keeps most of the speed.
  const before = speedOf(game.ship);
  for (let i = 0; i < 60; i++) stepShip(game.ship, sector, { turn: 0, thrust: false, boost: false, brake: false }, 1 / 60);
  check(speedOf(game.ship) > before * 0.9, `seed ${seed}: drift holds speed (${Math.round(speedOf(game.ship))})`);

  // Park beside a world, scan, then hold survey until it completes.
  const w = sector.worlds[0];
  placeWorlds(sector, game.t);
  Object.assign(game.ship, { x: w.x + w.r + 60, y: w.y, vx: 0, vy: 0 });
  check(startScan(game), `seed ${seed}: scan starts`);
  for (let i = 0; i < 90; i++) stepScan(game, 1 / 60);
  check(w.scanned, `seed ${seed}: scan identifies ${w.name}`);
  let done = null;
  for (let i = 0; i < 200 && !done; i++) {
    Object.assign(game.ship, { x: w.x + w.r + 60, y: w.y, vx: 0, vy: 0 });
    done = stepSurvey(game, true, 1 / 60).done;
  }
  check(done && w.surveyed && game.data > 0 && game.log.length > 0, `seed ${seed}: survey of ${w.name} (${w.kind}) logs "${game.log[0]?.text}"`);

  // Parked beside the innermost world with engines off, the world's sphere of influence holds the Wren for a survey.
  const inner = [...sector.worlds].sort((a, b) => a.orbit - b.orbit)[0];
  Object.assign(game.ship, { x: inner.x + inner.r + 70, y: inner.y, vx: 20, vy: -10 });
  for (let i = 0; i < 150; i++) { placeWorlds(sector, game.t += 1 / 60); stepShip(game.ship, sector, { turn: 0, thrust: false, boost: false, brake: false }, 1 / 60); }
  const gap = Math.hypot(game.ship.x - inner.x, game.ship.y - inner.y) - inner.r;
  check(gap < 150 && speedOf(game.ship) < 150, `seed ${seed}: parked by inner world ${inner.name}: gap ${Math.round(gap)}, speed ${Math.round(speedOf(game.ship))}`);

  // A beacon marks a new site; a surveyed gate jumps to its twin.
  const beacon = sector.sites.find((s) => s.kind === 'beacon');
  const knownBefore = sector.sites.filter((s) => s.known).length;
  Object.assign(game.ship, { x: beacon.x + 40, y: beacon.y, vx: 0, vy: 0 });
  done = null;
  for (let i = 0; i < 200 && !done; i++) { Object.assign(game.ship, { x: beacon.x + 40, y: beacon.y, vx: 0, vy: 0 }); done = stepSurvey(game, true, 1 / 60).done; }
  check(sector.sites.filter((s) => s.known).length > knownBefore && game.navTarget, `seed ${seed}: beacon marks ${game.navTarget?.name}`);
  const gate = sector.sites.find((s) => s.kind === 'gate');
  gate.surveyed = true;
  Object.assign(game.ship, { x: gate.x, y: gate.y });
  check(checkGates(game) === gate.twin && Math.hypot(game.ship.x - gate.twin.x, game.ship.y - gate.twin.y) < 200, `seed ${seed}: rift gate jumps to its twin`);
  check(surveyTargets(sector).every((t) => Number.isFinite(t.x) && Number.isFinite(t.y)), `seed ${seed}: every body has a position`);
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
