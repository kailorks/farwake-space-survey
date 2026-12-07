// Farwake: boot, the frame loop and the flow between title, helm, sector chart and the survey report.
import { generateSector, placeWorlds, surveyTargets } from './sector.js';
import { makeShip, stepShip, speedOf, SHIP } from './ship.js';
import { makeScan, startScan, stepScan, makeSurvey, stepSurvey, checkGates } from './survey.js';
import { addLog, fadeLog } from './log.js';
import { DAY_SECONDS, MISSION_DAYS } from './clock.js';
import { makeInput, held, tapped, endFrame } from './input.js';
import { W, H, drawSpace, toWorld, spawnExhaust, burst, stepParticles } from './space-view.js';
import { drawHud } from './hud.js';
import { drawStarmap, chartClick } from './starmap.js';
import { drawTitle, drawReport } from './screens.js';
import { wakeAudio, setEngine, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { updateGoals } from './goals.js';

const canvas = document.getElementById('screen');
const g = canvas.getContext('2d');
const input = makeInput(canvas);
const params = new URLSearchParams(location.search);

export function newGame(seed) {
  const sector = generateSector(seed);
  const game = {
    sector, ship: makeShip(0, 150), t: 0, data: 0, discoveries: 0, log: [],
    scan: makeScan(), survey: makeSurvey(), navTarget: null, banner: null, particles: [],
    explored: [{ x: 0, y: 0 }], path: [{ x: 0, y: 150 }], mode: 'title', endReason: null,
    docked: false, gateCooldown: 0, scanReport: null, farwakeFound: false, endTimer: 0, cam: { x: 0, y: 150, z: 0.7 },
  };
  const nearest = sector.systems.filter((s) => s.known).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  game.navTarget = nearest;
  addLog(game, 'Charter begins', 'The Wren leaves Kettle Dock. Three nearby stars are on the chart; the rest of the Reach is dark.', '#9fe8ff');
  return game;
}

let game = newGame(Number(params.get('seed') ?? Date.now() % 100000));
let titleTime = 0;

function launch() {
  wakeAudio();
  game = newGame(game.mode === 'end' ? game.sector.seed + 1 : game.sector.seed);
  game.mode = 'play';
  const first = game.navTarget?.name ?? 'the nearest star';
  game.banner = { title: 'Charter begins', text: `Course set for ${first}.  Space scans  ·  hold E to survey  ·  M opens the chart`, color: '#9fe8ff', life: 4 };
}

function pickCourse(sx, sy) {
  const p = toWorld(game.cam, sx, sy);
  const reach = 50 / game.cam.z;
  let best = null, bestD = Infinity;
  const candidates = [...surveyTargets(game.sector).filter((t) => t.scanned || t.known || t.system?.known), ...game.sector.systems.filter((s) => s.known), game.sector.dock];
  for (const c of candidates) {
    const d = Math.hypot(c.x - p.x, c.y - p.y) - (c.r ?? 0);
    if (d < reach && d < bestD) { best = c; bestD = d; }
  }
  game.navTarget = best ?? { x: p.x, y: p.y, name: 'Waypoint' };
}

function updatePlay(dt) {
  const { ship } = game;
  const controls = {
    turn: (held(input, 'KeyD', 'ArrowRight') ? 1 : 0) - (held(input, 'KeyA', 'ArrowLeft') ? 1 : 0),
    thrust: held(input, 'KeyW', 'ArrowUp'),
    boost: held(input, 'ShiftLeft', 'ShiftRight'),
    brake: held(input, 'KeyS', 'ArrowDown'),
  };
  game.t += dt;
  placeWorlds(game.sector, game.t);
  for (const ev of stepShip(ship, game.sector, controls, dt)) {
    if (ev === 'impact') { sfx.impact(); burst(game, ship.x, ship.y, '255,140,90', 24, 160); game.shake = 0.5; }
    if (ev === 'grind') { sfx.impact(); burst(game, ship.x, ship.y, '200,180,150', 6, 90); game.shake = Math.max(game.shake ?? 0, 0.25); }
    if (ev === 'dry') { sfx.warn(); addLog(game, 'Tanks dry', 'The Wren is drifting. A tow from Kettle Dock will cost days.', '#ff8a6a'); }
  }
  setEngine(ship.thrusting || ship.braking ? 1 : 0, ship.boosting);
  spawnExhaust(game);

  if (tapped(input, 'Space') || input.mouse.right) { if (startScan(game)) { sfx.scan(); game.explored.push({ x: ship.x, y: ship.y }); } }
  if (stepScan(game, dt) > 0) sfx.ping();
  const survey = stepSurvey(game, held(input, 'KeyE'), dt);
  if (survey.done) {
    const target = survey.done.target;
    if (target.kind === 'farwake') sfx.farwake(); else sfx.discovery();
    burst(game, target.x, target.y, '255,220,140', 60, 260);
  }
  game.gateCooldown = Math.max(0, game.gateCooldown - dt);
  if (checkGates(game)) { sfx.jump(); game.jumped = true; }
  if (updateGoals(game).length) sfx.discovery();

  const dock = game.sector.dock;
  game.docked = Math.hypot(dock.x - ship.x, dock.y - ship.y) < 170 && speedOf(ship) < 140;
  if (game.docked) { ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + 30 * dt); ship.hull = Math.min(SHIP.maxHull, ship.hull + 25 * dt); }
  if (ship.fuel <= 0 && tapped(input, 'KeyQ')) {
    Object.assign(ship, { x: dock.x, y: dock.y + 160, vx: 0, vy: 0, fuel: 45 });
    ship.trail.length = 0;
    game.t += 10 * DAY_SECONDS;
    addLog(game, 'Towed home', 'A Kettle Dock tug hauled the Wren back. Ten days lost.', '#ff8a6a');
  }

  const last = game.explored[game.explored.length - 1];
  if (Math.hypot(last.x - ship.x, last.y - ship.y) > 500) game.explored.push({ x: ship.x, y: ship.y });
  const lastPath = game.path[game.path.length - 1];
  if (Math.hypot(lastPath.x - ship.x, lastPath.y - ship.y) > 120) game.path.push({ x: ship.x, y: ship.y });

  if (input.mouse.clicked) pickCourse(input.mouse.x, input.mouse.y);
  if (input.wheel) game.cam.z = Math.max(0.25, Math.min(1.5, game.cam.z * Math.pow(0.88, input.wheel)));

  stepParticles(game.particles, dt);
  fadeLog(game, dt);
  if (game.banner) game.banner.life -= dt;
  if (game.scanReport) game.scanReport.life -= dt;
  if (game.flare) game.flare.life -= dt;

  if (ship.hull <= 0) endGame('lost');
  else if (game.t >= MISSION_DAYS * DAY_SECONDS) endGame('complete');
  else if (game.farwakeFound && (game.endTimer += dt) > 5) endGame('farwake');
  if (tapped(input, 'KeyM', 'Tab')) game.mode = 'map';
  else if (tapped(input, 'KeyP', 'Escape')) { game.mode = 'paused'; setEngine(0, false); }
}

function drawPaused() {
  drawSpace(g, game, game.cam);
  drawHud(g, game, game.cam);
  g.fillStyle = 'rgba(3,6,16,0.6)'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.font = '900 56px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#ffe9b0';
  g.fillText('PAUSED', W / 2, H / 2 - 10);
  g.font = '16px "Segoe UI", system-ui, sans-serif'; g.fillStyle = 'rgba(220,230,255,0.85)';
  g.fillText('P or Esc to fly on  ·  M for the sector chart', W / 2, H / 2 + 26);
  g.textAlign = 'left';
}

function endGame(reason) {
  game.endReason = reason;
  game.mode = 'end';
  setEngine(0, false);
  addLog(game, reason === 'lost' ? 'Signal lost' : 'Charter closed', reason === 'lost' ? 'The hull gave way. The log was recovered by beacon.' : `Final survey: ${game.data} data.`, reason === 'lost' ? '#ff8a6a' : '#ffe9b0');
}

function followCamera(dt) {
  const { ship, cam } = game;
  const tx = ship.x + ship.vx * 0.35, ty = ship.y + ship.vy * 0.35;
  const k = 1 - Math.exp(-dt * 4);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  // A hit shakes the view for a moment.
  if (game.shake > 0) {
    game.shake = Math.max(0, game.shake - dt);
    cam.x += (Math.random() - 0.5) * game.shake * 40 / cam.z;
    cam.y += (Math.random() - 0.5) * game.shake * 40 / cam.z;
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (game.mode === 'title') {
    titleTime += dt;
    drawTitle(g, game, titleTime);
    if (tapped(input, 'Enter', 'Space') || input.mouse.clicked) launch();
  } else if (game.mode === 'play') {
    updatePlay(dt);
    followCamera(dt);
    drawSpace(g, game, game.cam);
    drawHud(g, game, game.cam);
  } else if (game.mode === 'paused') {
    drawPaused();
    if (tapped(input, 'KeyP', 'Escape')) game.mode = 'play';
    else if (tapped(input, 'KeyM')) game.mode = 'map';
  } else if (game.mode === 'map') {
    setEngine(0, false);
    if (input.mouse.clicked) chartClick(game, input.mouse.x, input.mouse.y);
    drawStarmap(g, game);
    if (tapped(input, 'KeyM', 'Tab', 'Escape')) game.mode = 'play';
  } else if (game.mode === 'end') {
    titleTime += dt;
    drawReport(g, game, titleTime);
    if (tapped(input, 'Enter')) launch();
  }
  endFrame(input);
  window.__farwake = { mode: game.mode, t: game.t, data: game.data, fuel: game.ship.fuel, hull: game.ship.hull, log: game.log.length, x: game.ship.x, y: game.ship.y };
  requestAnimationFrame(frame);
}

if (params.has('shot')) {
  game = newGame(Number(params.get('seed') ?? 7));
  stageShot(game, params.get('shot'));
  const t = game.t;
  const draw = () => {
    if (game.mode === 'title') drawTitle(g, game, 2.1);
    else if (game.mode === 'map') drawStarmap(g, game);
    else if (game.mode === 'end') drawReport(g, game, 1.0);
    else { drawSpace(g, game, game.cam); drawHud(g, game, game.cam); }
  };
  game.t = t;
  draw();
  document.body.dataset.ready = '1';
} else {
  requestAnimationFrame(frame);
}

export { W, H };
