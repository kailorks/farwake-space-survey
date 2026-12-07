// Title card and the end-of-charter survey report.
import { W, H, drawBackdrop } from './space-view.js';
import { drawStar, drawWorld, drawShip } from './bodies.js';
import { drawLogPanel } from './hud.js';
import { missionDay } from './clock.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export function drawTitle(g, game, t) {
  const sector = game.sector;
  drawBackdrop(g, { x: t * 20, y: t * 6, z: 0.8 }, sector.seed);
  const sys = sector.systems.find((s) => s.worlds.some((w) => w.kind === 'garden')) ?? sector.systems[0];
  const star = { ...sys, x: 0, y: 0 };
  drawStar(g, star, 1060, 140, 0.9, t);
  const world = sys.worlds.find((w) => w.kind === 'garden') ?? sys.worlds[0];
  const big = { ...world, id: world.id + ":title", moons: [], r: 150, x: 0, y: 0, system: { x: 900, y: -700 } };
  drawWorld(g, big, 900, 560, 1);
  const ship = { angle: -0.35 + Math.sin(t * 0.7) * 0.05, thrusting: true, boosting: false, braking: false };
  drawShip(g, ship, 640 + Math.sin(t * 0.5) * 20, 430 + Math.cos(t * 0.6) * 10, t, 3);

  g.textAlign = 'left';
  g.shadowColor = '#ffcf6e'; g.shadowBlur = 30;
  g.font = `900 108px ${FONT}`; g.fillStyle = '#ffe9b0';
  g.fillText('FARWAKE', 70, 200);
  g.shadowBlur = 0;
  g.font = `600 22px ${FONT}`; g.fillStyle = '#9fe8ff';
  g.fillText('A deep-space survey of the Lantern Reach', 76, 240);

  const lines = [
    ['W / ↑', 'thrust  (Shift: boost, burns fuel faster)'],
    ['A D / ← →', 'turn — you drift until you burn the other way'],
    ['S / ↓', 'brake'],
    ['Space / right-click', 'scan pulse: identify worlds and hidden sites'],
    ['E (hold)', 'survey a world from close orbit'],
    ['Click', 'set a course   ·   M  sector chart   ·   wheel  zoom'],
  ];
  g.font = `14px ${FONT}`;
  let y = 300;
  for (const [key, what] of lines) {
    g.fillStyle = 'rgba(6,10,24,0.6)'; g.fillRect(74, y - 17, 520, 24);
    g.fillStyle = '#ffcf6e'; g.font = `700 14px ${FONT}`; g.fillText(key, 86, y);
    g.fillStyle = '#dfe8ff'; g.font = `14px ${FONT}`; g.fillText(what, 250, y);
    y += 30;
  }
  g.font = `15px ${FONT}`; g.fillStyle = 'rgba(220,230,255,0.8)';
  g.fillText('Ninety days of charter. Fuel for one bold leg at a time. Somewhere past the last star', 76, y + 22);
  g.fillText('burns the Farwake, a light no surveyor has reached. Chart what you can, and come home.', 76, y + 44);
  const pulse = 0.6 + Math.sin(t * 3) * 0.4;
  g.font = `800 22px ${FONT}`; g.fillStyle = `rgba(255,207,110,${pulse})`;
  g.fillText('Press Enter or click to launch', 76, y + 96);
}

export function rankFor(data) {
  if (data >= 2200) return 'Cartographer of the Reach';
  if (data >= 1400) return 'Pathfinder';
  if (data >= 700) return 'Surveyor';
  return 'Cadet Surveyor';
}

export function drawReport(g, game, t) {
  const { sector } = game;
  drawBackdrop(g, { x: t * 10, y: 0, z: 0.6 }, sector.seed);
  g.fillStyle = 'rgba(3,6,16,0.55)'; g.fillRect(0, 0, W, H);
  const reason = game.endReason;
  const title = reason === 'farwake' ? 'THE FARWAKE IS CHARTED' : reason === 'lost' ? 'SIGNAL LOST' : 'CHARTER COMPLETE';
  const color = reason === 'lost' ? '#ff8a6a' : '#ffe9b0';
  g.shadowColor = color; g.shadowBlur = 24;
  g.font = `900 40px ${FONT}`; g.fillStyle = color; g.fillText(title, 70, 104);
  g.shadowBlur = 0;
  g.font = `600 18px ${FONT}`; g.fillStyle = '#9fe8ff';
  g.fillText(`Survey rank: ${rankFor(game.data)}`, 74, 146);

  const surveyed = sector.worlds.filter((w) => w.surveyed);
  const stats = [
    ['Survey data', game.data],
    ['Worlds surveyed', `${surveyed.length} / ${sector.worlds.length}`],
    ['Stars charted', `${sector.systems.filter((s) => s.known).length} / ${sector.systems.length}`],
    ['Sites found', sector.sites.filter((s) => s.surveyed).length],
    ['Living worlds', surveyed.filter((w) => w.kind === 'garden').length],
    ['Days flown', missionDay(game.t)],
  ];
  let y = 200;
  for (const [label, value] of stats) {
    g.fillStyle = 'rgba(6,10,24,0.7)'; g.fillRect(70, y - 26, 420, 40);
    g.font = `15px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.8)'; g.fillText(label, 86, y);
    g.font = `800 22px ${FONT}`; g.fillStyle = '#ffffff'; g.textAlign = 'right'; g.fillText(String(value), 474, y + 1); g.textAlign = 'left';
    y += 48;
  }
  // A strip of every surveyed world, painted as it was found.
  let x = 86;
  for (const w of surveyed.slice(0, 9)) {
    drawWorld(g, { ...w, id: w.id + ":strip", r: 18, moons: [] }, x, y + 22, 1);
    x += 46;
  }
  g.font = `800 20px ${FONT}`; g.fillStyle = `rgba(255,207,110,${0.6 + Math.sin(t * 3) * 0.4})`;
  g.fillText('Press Enter to fly a new charter', 74, H - 50);
  drawLogPanel(g, game, 640, 60, 600, 600);
}
