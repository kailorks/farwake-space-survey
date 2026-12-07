// The cockpit display: resource gauges, mission clock, captain's log, minimap, nav readout, prompts and discovery banners.
import { W, H, toScreen } from './space-view.js';
import { SHIP, speedOf } from './ship.js';
import { missionDay, MISSION_DAYS, routeEstimate } from './clock.js';
import { SECTOR_RADIUS, kindInfo } from './sector.js';
import { SURVEY_MAX_SPEED, surveyValue } from './survey.js';
import { goalRows, GOAL_BONUS } from './goals.js';
import { rankFor } from './screens.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

function panel(g, x, y, w, h, alpha = 0.72) {
  g.fillStyle = `rgba(6,10,24,${alpha})`;
  g.strokeStyle = 'rgba(120,170,255,0.28)'; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke();
}

function gauge(g, x, y, w, label, value, max, color, warn) {
  g.font = `700 11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.75)';
  g.fillText(label, x, y);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, y + 6, w, 12);
  const f = Math.max(0, value / max);
  g.fillStyle = warn && f < 0.25 ? (Math.floor(performance.now() / 300) % 2 ? '#ff5a4a' : '#7a2020') : color;
  g.fillRect(x, y + 6, w * f, 12);
  g.font = `700 13px ${FONT}`; g.fillStyle = '#ffffff';
  g.fillText(`${Math.ceil(value)}`, x + w + 8, y + 17);
}

export function drawHud(g, game, cam) {
  drawTopBar(g, game);
  drawLogPanel(g, game, 1002, 66, 266, 430);
  drawMinimap(g, game, 14, 506, 200, 200);
  drawGoals(g, game, 1002, 506, 266, 200);
  drawNavReadout(g, game, cam);
  drawPrompt(g, game);
  drawBanner(g, game);
}

function drawTopBar(g, game) {
  const { ship } = game;
  panel(g, 12, 10, W - 24, 46, 0.78);
  g.font = `800 18px ${FONT}`; g.fillStyle = '#ffcf6e';
  g.fillText('FARWAKE', 26, 40);
  g.font = `11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.6)';
  g.fillText('survey skiff WREN', 128, 40);
  gauge(g, 240, 25, 150, 'FUEL', ship.fuel, SHIP.maxFuel, '#ffb347', true);
  gauge(g, 440, 25, 150, 'HULL', ship.hull, SHIP.maxHull, '#4fe0c0', true);
  const stat = (x, label, value, color = '#ffffff') => {
    g.font = `700 11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.75)'; g.fillText(label, x, 25);
    g.font = `700 17px ${FONT}`; g.fillStyle = color; g.fillText(value, x, 45);
  };
  stat(640, 'SURVEY DATA', `${game.data}`, '#7cf0ff');
  stat(760, 'MISSION DAY', `${missionDay(game.t)} / ${MISSION_DAYS}`, missionDay(game.t) > MISSION_DAYS - 10 ? '#ff8a6a' : '#ffffff');
  const surveyed = game.sector.worlds.filter((w) => w.surveyed).length;
  stat(900, 'WORLDS', `${surveyed} / ${game.sector.worlds.length}`);
  const charted = game.sector.systems.filter((s) => s.known).length;
  stat(1000, 'STARS CHARTED', `${charted} / ${game.sector.systems.length}`);
  stat(1140, 'VELOCITY', `${Math.round(speedOf(ship))}`, '#cfe3ff');
}

function wrapText(g, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (g.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawLogPanel(g, game, x, y, w, h) {
  panel(g, x, y, w, h);
  g.font = `800 13px ${FONT}`; g.fillStyle = '#ffcf6e';
  g.fillText("CAPTAIN'S LOG", x + 14, y + 22);
  g.font = `11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.55)';
  g.fillText(`${game.discoveries} discoveries`, x + w - 92, y + 22);
  g.save();
  g.beginPath(); g.rect(x, y + 30, w, h - 34); g.clip();
  let cy = y + 46;
  for (const entry of game.log) {
    if (cy > y + h) break;
    if (entry.fresh > 0) { g.fillStyle = `rgba(255,207,110,${entry.fresh * 0.18})`; g.fillRect(x + 4, cy - 13, w - 8, 18); }
    g.fillStyle = entry.color; g.fillRect(x + 12, cy - 9, 4, 12);
    g.font = `700 11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.55)';
    g.fillText(`DAY ${entry.day}`, x + 22, cy);
    g.font = `700 13px ${FONT}`; g.fillStyle = entry.color;
    g.fillText(entry.title, x + 76, cy);
    cy += 15;
    g.font = `11.5px ${FONT}`; g.fillStyle = 'rgba(225,232,250,0.82)';
    for (const line of wrapText(g, entry.text, w - 34).slice(0, 3)) { g.fillText(line, x + 22, cy); cy += 14; }
    cy += 8;
  }
  g.restore();
}

export function drawGoals(g, game, x, y, w, h) {
  panel(g, x, y, w, h, 0.78);
  g.font = `800 13px ${FONT}`; g.fillStyle = '#ffcf6e';
  g.fillText('CHARTER GOALS', x + 14, y + 22);
  g.font = `11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.55)';
  g.fillText(`+${GOAL_BONUS} data each`, x + w - 92, y + 22);
  let cy = y + 46;
  for (const row of goalRows(game)) {
    g.strokeStyle = row.done ? '#78ffbe' : 'rgba(200,215,255,0.5)'; g.lineWidth = 1.5;
    g.strokeRect(x + 14, cy - 11, 13, 13);
    if (row.done) {
      g.strokeStyle = '#78ffbe'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x + 16, cy - 5); g.lineTo(x + 20, cy); g.lineTo(x + 27, cy - 12); g.stroke();
    }
    g.font = `${row.done ? 600 : 400} 13px ${FONT}`; g.fillStyle = row.done ? '#c8ffe4' : 'rgba(225,232,250,0.85)';
    g.fillText(row.label, x + 36, cy);
    cy += 24;
  }
  g.font = `700 12px ${FONT}`; g.fillStyle = '#9fe8ff';
  g.fillText(`Rank: ${rankFor(game.data)}`, x + 14, y + h - 14);
}

export function drawMinimap(g, game, x, y, w, h) {
  const { sector, ship } = game;
  panel(g, x, y, w, h, 0.8);
  const scale = (w / 2 - 10) / SECTOR_RADIUS;
  const cx = x + w / 2, cy = y + h / 2;
  const at = (px, py) => ({ x: cx + px * scale, y: cy + py * scale });
  g.strokeStyle = 'rgba(255,233,168,0.18)';
  g.beginPath(); g.arc(cx, cy, SECTOR_RADIUS * scale, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(79,209,255,0.06)';
  for (const p of game.explored) { const q = at(p.x, p.y); g.beginPath(); g.arc(q.x, q.y, 1700 * scale, 0, Math.PI * 2); g.fill(); }
  for (const sys of sector.systems) {
    if (!sys.known) continue;
    const q = at(sys.x, sys.y);
    const done = sys.worlds.every((wd) => wd.surveyed);
    g.fillStyle = sys.glow; g.beginPath(); g.arc(q.x, q.y, 3.5, 0, Math.PI * 2); g.fill();
    if (done) { g.strokeStyle = '#78ffbe'; g.beginPath(); g.arc(q.x, q.y, 6, 0, Math.PI * 2); g.stroke(); }
  }
  for (const s of sector.sites) {
    if (!s.known && !s.scanned) continue;
    const q = at(s.x, s.y);
    g.fillStyle = kindInfo(s).color; g.fillRect(q.x - 2, q.y - 2, 4, 4);
  }
  const d = at(0, 0);
  g.strokeStyle = '#9fb3c8'; g.strokeRect(d.x - 3, d.y - 3, 6, 6);
  if (game.navTarget) { const q = at(game.navTarget.x, game.navTarget.y); g.strokeStyle = '#ffcf6e'; g.beginPath(); g.moveTo(at(ship.x, ship.y).x, at(ship.x, ship.y).y); g.lineTo(q.x, q.y); g.stroke(); }
  const s = at(ship.x, ship.y);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s.x, s.y, 3, 0, Math.PI * 2); g.fill();
  g.font = `700 10px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.6)';
  g.fillText('LANTERN REACH  [M] chart', x + 8, y + h - 8);
}

function drawNavReadout(g, game, cam) {
  const target = game.navTarget;
  if (!target) return;
  const est = routeEstimate(game.ship, target.x, target.y);
  const p = toScreen(cam, target.x, target.y);
  const inView = p.x > 0 && p.x < W && p.y > 60 && p.y < H;
  const label = target.name ?? 'Waypoint';
  const text = `${label}  ·  ${Math.round(est.dist)} km  ·  ~${est.fuel} fuel  ·  ~${est.days} days`;
  if (!inView) {
    const a = Math.atan2(p.y - H / 2, p.x - W / 2);
    const ex = W / 2 + Math.cos(a) * 300, ey = H / 2 + Math.sin(a) * 250;
    g.save(); g.translate(ex, ey); g.rotate(a);
    g.fillStyle = '#ffcf6e'; g.beginPath(); g.moveTo(14, 0); g.lineTo(-6, -9); g.lineTo(-2, 0); g.lineTo(-6, 9); g.closePath(); g.fill();
    g.restore();
  }
  g.font = `600 13px ${FONT}`;
  const tw = g.measureText(text).width;
  panel(g, W / 2 - tw / 2 - 12, 64, tw + 24, 26, 0.7);
  g.fillStyle = est.fuel > game.ship.fuel ? '#ff8a6a' : '#ffcf6e';
  g.textAlign = 'center'; g.fillText(text, W / 2, 82); g.textAlign = 'left';
}

function drawPrompt(g, game) {
  const lines = [];
  const { ship } = game;
  const target = game.survey.target;
  if (game.docked) lines.push(['Docked at Kettle Dock — refuelling and patching the hull', '#9fe8ff']);
  else if (ship.fuel <= 0) lines.push(['Out of fuel — press Q to call a tow home (costs 10 days)', '#ff8a6a']);
  else if (target && speedOf(ship) > SURVEY_MAX_SPEED) lines.push([`Too fast to survey ${target.name} — brake with S`, '#ffcf6e']);
  else if (target) {
    const frontier = Math.round((surveyValue(target) / kindInfo(target).data - 1) * 100);
    lines.push([`Hold E to survey ${target.name}  (${kindInfo(target).label}, ${surveyValue(target)} data${kindInfo(target).fuel ? `, +${kindInfo(target).fuel} fuel` : ''}${frontier > 4 ? `, frontier +${frontier}%` : ''})`, '#78ffbe']);
  }
  if (ship.inBelt) lines.push([speedOf(ship) > 110 ? 'ASTEROID BELT — too fast, the hull is grinding. Slow below 110' : 'Asteroid belt — holding a safe speed', speedOf(ship) > 110 ? '#ff8a6a' : '#c8b9a6']);
  if (ship.atEdge) lines.push(['Edge of the Lantern Reach — the current turns you back', '#ffe9a8']);
  if (ship.heat > 0.1) lines.push(['HULL HEATING — pull away from the star', '#ff6a4a']);
  if (game.scanReport && game.scanReport.life > 0) lines.push([game.scanReport.text, '#7cf0ff']);
  else if (game.scan.cooldown > 0 && !game.scan.active) lines.push([`Scanner recharging ${game.scan.cooldown.toFixed(1)}s`, 'rgba(200,215,255,0.5)']);
  g.textAlign = 'center';
  let y = H - 28 - (lines.length - 1) * 24;
  for (const [text, color] of lines) {
    g.font = `700 15px ${FONT}`;
    const tw = g.measureText(text).width;
    panel(g, W / 2 - tw / 2 - 14, y - 18, tw + 28, 26, 0.7);
    g.fillStyle = color; g.fillText(text, W / 2, y);
    y += 30;
  }
  g.textAlign = 'left';
  g.font = `11px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.45)';
  g.fillText('W thrust · A/D turn · S brake · Shift boost · Space/right-click scan · E survey · click to set course · wheel zoom', 230, H - 8);
}

function drawBanner(g, game) {
  const b = game.banner;
  if (!b || b.life <= 0) return;
  const a = Math.min(1, b.life / 0.6, (4.2 - b.life) / 0.3);
  g.save();
  g.globalAlpha = Math.max(0, a);
  g.textAlign = 'center';
  g.font = `600 15px ${FONT}`;
  const textWidth = g.measureText(b.text).width;
  g.font = `800 30px ${FONT}`;
  const tw = Math.max(g.measureText(b.title).width, textWidth, 340);
  const grad = g.createLinearGradient(W / 2 - tw / 2 - 40, 0, W / 2 + tw / 2 + 40, 0);
  grad.addColorStop(0, 'rgba(6,10,24,0)'); grad.addColorStop(0.2, 'rgba(6,10,24,0.85)'); grad.addColorStop(0.8, 'rgba(6,10,24,0.85)'); grad.addColorStop(1, 'rgba(6,10,24,0)');
  g.fillStyle = grad; g.fillRect(W / 2 - tw / 2 - 60, 104, tw + 120, 78);
  g.fillStyle = b.color; g.fillRect(W / 2 - tw / 2, 106, tw, 2); g.fillRect(W / 2 - tw / 2, 178, tw, 2);
  g.shadowColor = b.color; g.shadowBlur = 18;
  g.fillStyle = '#ffffff'; g.fillText(b.title, W / 2, 144);
  g.shadowBlur = 0;
  g.font = `600 15px ${FONT}`; g.fillStyle = b.color; g.fillText(b.text, W / 2, 168);
  g.restore();
}
