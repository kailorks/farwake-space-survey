// The sector chart (M): everything found so far, unexplored dark, and a click to plot a course with its fuel and day cost.
import { W, H, drawBackdrop } from './space-view.js';
import { SECTOR_RADIUS, kindInfo } from './sector.js';
import { routeEstimate } from './clock.js';
import { drawLogPanel } from './hud.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const MAP = { cx: 500, cy: 382, r: 318 };

function mapPoint(x, y) {
  const k = MAP.r / SECTOR_RADIUS;
  return { x: MAP.cx + x * k, y: MAP.cy + y * k };
}

/** Everything a click on the chart can pick: known stars, known or scanned sites, and Kettle Dock. */
function chartTargets(game) {
  const { sector } = game;
  const list = sector.systems.filter((s) => s.known).map((s) => ({ ref: s, x: s.x, y: s.y }));
  for (const s of sector.sites) if (s.known || s.scanned) list.push({ ref: s, x: s.x, y: s.y });
  list.push({ ref: sector.dock, x: 0, y: 0 });
  return list;
}

export function chartClick(game, mx, my) {
  let best = null, bestD = 22;
  for (const t of chartTargets(game)) {
    const p = mapPoint(t.x, t.y);
    const d = Math.hypot(p.x - mx, p.y - my);
    if (d < bestD) { best = t.ref; bestD = d; }
  }
  if (best) game.navTarget = best;
  return best;
}

export function drawStarmap(g, game, hover) {
  const { sector, ship } = game;
  drawBackdrop(g, { x: 0, y: 0, z: 0.25 }, sector.seed);
  g.fillStyle = 'rgba(3,6,16,0.6)'; g.fillRect(0, 0, W, H);

  g.font = `800 22px ${FONT}`; g.fillStyle = '#ffcf6e';
  g.fillText('CHART OF THE LANTERN REACH', 40, 46);
  g.font = `13px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.65)';
  g.fillText('Click a star or site to plot a course.  M or Esc returns to the helm.', 40, 68);

  // Fog of war: the dark is lifted only where the Wren has flown or scanned.
  g.save();
  g.beginPath(); g.arc(MAP.cx, MAP.cy, MAP.r, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(10,14,30,0.92)'; g.fillRect(MAP.cx - MAP.r, MAP.cy - MAP.r, MAP.r * 2, MAP.r * 2);
  for (const p of game.explored) {
    const q = mapPoint(p.x, p.y), r = 1700 * MAP.r / SECTOR_RADIUS;
    const lift = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    lift.addColorStop(0, 'rgba(40,70,120,0.35)'); lift.addColorStop(1, 'rgba(40,70,120,0)');
    g.fillStyle = lift; g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(120,170,255,0.08)'; g.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    g.beginPath(); g.moveTo(MAP.cx + i * MAP.r / 6, MAP.cy - MAP.r); g.lineTo(MAP.cx + i * MAP.r / 6, MAP.cy + MAP.r); g.stroke();
    g.beginPath(); g.moveTo(MAP.cx - MAP.r, MAP.cy + i * MAP.r / 6); g.lineTo(MAP.cx + MAP.r, MAP.cy + i * MAP.r / 6); g.stroke();
  }
  g.restore();
  g.strokeStyle = 'rgba(255,233,168,0.35)'; g.lineWidth = 2; g.setLineDash([6, 8]);
  g.beginPath(); g.arc(MAP.cx, MAP.cy, MAP.r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);

  // The ship's path so far.
  if (game.path.length > 1) {
    g.strokeStyle = 'rgba(79,209,255,0.55)'; g.lineWidth = 1.5;
    g.beginPath();
    game.path.forEach((p, i) => { const q = mapPoint(p.x, p.y); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
    g.stroke();
  }

  for (const sys of sector.systems) {
    if (!sys.known) continue;
    const p = mapPoint(sys.x, sys.y);
    const glow = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 18);
    glow.addColorStop(0, sys.glow + 'cc'); glow.addColorStop(1, sys.glow + '00');
    g.fillStyle = glow; g.beginPath(); g.arc(p.x, p.y, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = sys.core; g.beginPath(); g.arc(p.x, p.y, 5, 0, Math.PI * 2); g.fill();
    sys.worlds.forEach((w, i) => {
      const a = (i / sys.worlds.length) * Math.PI * 2 - Math.PI / 2;
      g.fillStyle = w.surveyed ? '#78ffbe' : w.scanned ? '#9fb3d8' : 'rgba(160,180,220,0.35)';
      g.beginPath(); g.arc(p.x + Math.cos(a) * 11, p.y + Math.sin(a) * 11, 2.6, 0, Math.PI * 2); g.fill();
    });
    g.font = `700 12px ${FONT}`; g.fillStyle = '#e6eeff';
    g.fillText(sys.name, p.x + 14, p.y - 6);
    const done = sys.worlds.filter((w) => w.surveyed).length;
    g.font = `10.5px ${FONT}`; g.fillStyle = done === sys.worlds.length ? '#78ffbe' : 'rgba(200,215,255,0.6)';
    g.fillText(`${done}/${sys.worlds.length} surveyed`, p.x + 14, p.y + 7);
  }
  for (const s of sector.sites) {
    if (!s.known && !s.scanned) continue;
    const p = mapPoint(s.x, s.y);
    const info = kindInfo(s);
    g.strokeStyle = info.color; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(p.x, p.y - 6); g.lineTo(p.x + 6, p.y); g.lineTo(p.x, p.y + 6); g.lineTo(p.x - 6, p.y); g.closePath(); g.stroke();
    if (s.surveyed) { g.fillStyle = info.color; g.fill(); }
    g.font = `10.5px ${FONT}`; g.fillStyle = info.color;
    g.fillText(s.name, p.x + 9, p.y + 4);
  }
  const gates = sector.sites.filter((s) => s.kind === 'gate' && s.known);
  if (gates.length === 2) {
    const a = mapPoint(gates[0].x, gates[0].y), b = mapPoint(gates[1].x, gates[1].y);
    g.strokeStyle = 'rgba(196,139,255,0.4)'; g.setLineDash([2, 6]);
    g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(MAP.cx, MAP.cy - 120, b.x, b.y); g.stroke(); g.setLineDash([]);
  }
  const d = mapPoint(0, 0);
  g.strokeStyle = '#9fb3c8'; g.lineWidth = 2; g.beginPath(); g.arc(d.x, d.y, 7, 0, Math.PI * 2); g.stroke();
  g.font = `700 11px ${FONT}`; g.fillStyle = '#9fb3c8'; g.fillText('Kettle Dock', d.x + 10, d.y + 16);

  const sp = mapPoint(ship.x, ship.y);
  if (game.navTarget) {
    const q = mapPoint(game.navTarget.x, game.navTarget.y);
    g.strokeStyle = '#ffcf6e'; g.lineWidth = 2; g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(sp.x, sp.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(q.x, q.y, 11, 0, Math.PI * 2); g.stroke();
  }
  g.save(); g.translate(sp.x, sp.y); g.rotate(ship.angle);
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath(); g.fill();
  g.restore();

  drawRoutePanel(g, game, hover);
  drawLogPanel(g, game, 1002, 66, 266, 520);
}

function drawRoutePanel(g, game, hover) {
  const x = 858, y = 604, w = 410, h = 100;
  const target = game.navTarget;
  g.fillStyle = 'rgba(6,10,24,0.85)'; g.strokeStyle = 'rgba(255,207,110,0.4)';
  g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke();
  g.font = `800 12px ${FONT}`; g.fillStyle = '#ffcf6e'; g.fillText('PLOTTED COURSE', x + 14, y + 22);
  if (!target) {
    g.font = `13px ${FONT}`; g.fillStyle = 'rgba(200,215,255,0.7)'; g.fillText('No course set. Click a star or site.', x + 14, y + 50);
    return;
  }
  const est = routeEstimate(game.ship, target.x, target.y);
  const enough = est.fuel <= game.ship.fuel;
  g.font = `700 17px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText(target.name ?? 'Waypoint', x + 14, y + 48);
  g.font = `13px ${FONT}`; g.fillStyle = 'rgba(220,230,255,0.85)';
  g.fillText(`${Math.round(est.dist)} km   ·   ~${est.days} days   ·   ~${est.fuel} fuel of ${Math.round(game.ship.fuel)}`, x + 14, y + 70);
  g.fillStyle = enough ? '#78ffbe' : '#ff8a6a';
  g.fillText(enough ? 'Fuel holds for this leg.' : 'Not enough fuel for a clean stop: find ice or a gas giant first.', x + 14, y + 90);
}
