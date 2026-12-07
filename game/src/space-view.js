// The flight view: parallax starfield, nebulae, orbits, bodies, the scan ring, labels, exhaust and the nav line.
import { makeRng } from './rng.js';
import { kindInfo, SECTOR_RADIUS } from './sector.js';
import { drawStar, drawWorld, drawSite, drawDock, drawShip } from './bodies.js';
import { SURVEY_REACH, surveyValue } from './survey.js';
import { predictPath, speedOf } from './ship.js';

export const W = 1280, H = 720;
const TILE = 1024;
let starTiles = null;
let nebulae = null;

function makeStarTiles() {
  const rng = makeRng(77);
  return [0.15, 0.35, 0.6].map((depth, layer) => {
    const c = document.createElement('canvas');
    c.width = c.height = TILE;
    const g = c.getContext('2d');
    const count = [520, 260, 110][layer];
    for (let i = 0; i < count; i++) {
      const size = rng.range(0.4, 1.1) * (layer + 1) * 0.8;
      g.globalAlpha = rng.range(0.35, 1);
      g.fillStyle = rng.pick(['#ffffff', '#cfe3ff', '#ffe6c4', '#d8d0ff']);
      g.beginPath(); g.arc(rng.next() * TILE, rng.next() * TILE, size, 0, Math.PI * 2); g.fill();
    }
    return { canvas: c, depth };
  });
}

function makeNebulae(seed) {
  const rng = makeRng(seed ^ 0x5bd1e995);
  const list = [];
  for (let i = 0; i < 16; i++) {
    const a = rng.next() * Math.PI * 2, d = Math.sqrt(rng.next()) * SECTOR_RADIUS;
    list.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: rng.range(900, 2000), color: rng.pick(['80,60,170', '30,110,150', '150,50,110', '40,90,120', '120,70,40']) });
  }
  return list;
}

export function toScreen(cam, x, y) {
  return { x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 };
}

export function toWorld(cam, sx, sy) {
  return { x: (sx - W / 2) / cam.z + cam.x, y: (sy - H / 2) / cam.z + cam.y };
}

export function drawBackdrop(g, cam, seed) {
  starTiles ??= makeStarTiles();
  if (!nebulae || nebulae.seed !== seed) { nebulae = makeNebulae(seed); nebulae.seed = seed; }
  g.fillStyle = '#04060f';
  g.fillRect(0, 0, W, H);
  for (const n of nebulae) {
    const p = { x: (n.x - cam.x) * cam.z * 0.6 + W / 2, y: (n.y - cam.y) * cam.z * 0.6 + H / 2 };
    const r = n.r * cam.z * 0.6;
    if (p.x + r < 0 || p.x - r > W || p.y + r < 0 || p.y - r > H) continue;
    const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, `rgba(${n.color},0.22)`); grad.addColorStop(0.6, `rgba(${n.color},0.08)`); grad.addColorStop(1, `rgba(${n.color},0)`);
    g.fillStyle = grad; g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  for (const layer of starTiles) {
    const ox = -((cam.x * layer.depth) % TILE + TILE) % TILE;
    const oy = -((cam.y * layer.depth) % TILE + TILE) % TILE;
    for (let x = ox; x < W; x += TILE) for (let y = oy; y < H; y += TILE) g.drawImage(layer.canvas, x, y);
  }
}

const onScreen = (p, margin) => p.x > -margin && p.x < W + margin && p.y > -margin && p.y < H + margin;

const ROCK_SHADES = ['#8d8172', '#6d6357', '#a89a86'];

function drawBelt(g, sys, p, z, t) {
  const belt = sys.belt;
  g.strokeStyle = 'rgba(200,180,150,0.06)'; g.lineWidth = belt.w * z;
  g.beginPath(); g.arc(p.x, p.y, belt.r * z, 0, Math.PI * 2); g.stroke();
  for (const rock of belt.rocks) {
    const a = rock.a + t * 0.004;
    const rr = (belt.r + rock.off) * z;
    const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr;
    if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
    const s = Math.max(1, rock.size * z);
    g.fillStyle = ROCK_SHADES[rock.shade];
    g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + s * 0.3, y + s * 0.9); g.lineTo(x - s * 0.8, y + s * 0.5); g.lineTo(x - s * 0.7, y - s * 0.6); g.lineTo(x + s * 0.2, y - s); g.closePath(); g.fill();
  }
}

export function drawSpace(g, game, cam) {
  const { sector, ship, t } = game;
  drawBackdrop(g, cam, sector.seed);

  // Sector edge.
  const centre = toScreen(cam, 0, 0);
  g.strokeStyle = 'rgba(255,233,168,0.12)'; g.setLineDash([10, 14]); g.lineWidth = 2;
  g.beginPath(); g.arc(centre.x, centre.y, SECTOR_RADIUS * cam.z, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);

  for (const sys of sector.systems) {
    const p = toScreen(cam, sys.x, sys.y);
    const reach = (sys.worlds.at(-1).orbit + 80) * cam.z;
    if (!onScreen(p, reach)) continue;
    g.lineWidth = 1;
    for (const w of sys.worlds) {
      g.strokeStyle = w.surveyed ? 'rgba(120,255,190,0.22)' : 'rgba(160,190,255,0.13)';
      g.beginPath(); g.arc(p.x, p.y, w.orbit * cam.z, 0, Math.PI * 2); g.stroke();
    }
    if (sys.belt) drawBelt(g, sys, p, cam.z, t);
    drawStar(g, sys, p.x, p.y, cam.z, t);
    for (const w of sys.worlds) {
      const wp = toScreen(cam, w.x, w.y);
      if (onScreen(wp, w.r * cam.z * 3)) drawWorld(g, w, wp.x, wp.y, cam.z);
    }
  }
  const dock = toScreen(cam, sector.dock.x, sector.dock.y);
  if (onScreen(dock, 120)) drawDock(g, sector.dock, dock.x, dock.y, cam.z, t);
  for (const s of sector.sites) {
    const p = toScreen(cam, s.x, s.y);
    const near = Math.hypot(s.x - ship.x, s.y - ship.y) < 520;
    if ((s.scanned || s.known || near || s.kind === 'farwake') && onScreen(p, s.r * cam.z * 10)) drawSite(g, s, p.x, p.y, cam.z, t);
  }

  drawTrail(g, ship, cam);
  drawCoast(g, game, cam);
  drawScan(g, game, cam);
  drawNavLine(g, game, cam);
  drawSurveyRing(g, game, cam);
  drawFlare(g, game, cam);
  drawLabels(g, game, cam);
  drawParticles(g, game.particles, cam);
  const sp = toScreen(cam, ship.x, ship.y);
  drawShip(g, ship, sp.x, sp.y, t);
  const vignette = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,6,0.45)');
  g.fillStyle = vignette; g.fillRect(0, 0, W, H);
  if (ship.heat > 0.05) {
    g.fillStyle = `rgba(255,90,40,${Math.min(0.35, ship.heat * 0.4)})`;
    g.fillRect(0, 0, W, H);
  }
}

function drawTrail(g, ship, cam) {
  if (ship.trail.length < 2) return;
  g.lineWidth = 2;
  for (let i = 1; i < ship.trail.length; i++) {
    const a = toScreen(cam, ship.trail[i - 1].x, ship.trail[i - 1].y), b = toScreen(cam, ship.trail[i].x, ship.trail[i].y);
    g.strokeStyle = `rgba(79,209,255,${(i / ship.trail.length) * 0.35})`;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
}

/** The coast line: where gravity will carry the Wren if she stops burning, red if it ends in a star. */
function drawCoast(g, game, cam) {
  const { ship, sector } = game;
  if (speedOf(ship) < 25) return;
  const path = predictPath(ship, sector, 4.5);
  g.fillStyle = path.hit ? 'rgba(255,110,80,0.85)' : 'rgba(160,230,255,0.75)';
  path.forEach((p, i) => {
    if (i % 2) return;
    const s = toScreen(cam, p.x, p.y);
    g.globalAlpha = 0.35 + 0.65 * (1 - i / path.length);
    g.beginPath(); g.arc(s.x, s.y, 3, 0, Math.PI * 2); g.fill();
  });
  g.globalAlpha = 1;
  const s = toScreen(cam, ship.x, ship.y);
  g.strokeStyle = 'rgba(124,240,255,0.9)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + ship.vx * 0.18 * cam.z, s.y + ship.vy * 0.18 * cam.z); g.stroke();
}

function drawScan(g, game, cam) {
  const scan = game.scan;
  if (!scan.active) return;
  const p = toScreen(cam, scan.x, scan.y);
  const r = scan.r * cam.z;
  const fade = 1 - scan.t / 1.25;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const band = g.createRadialGradient(p.x, p.y, Math.max(0, r - 60), p.x, p.y, r);
  band.addColorStop(0, 'rgba(79,209,255,0)'); band.addColorStop(0.85, `rgba(79,209,255,${0.25 * fade})`); band.addColorStop(1, `rgba(200,250,255,${0.8 * fade})`);
  g.fillStyle = band; g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = `rgba(200,250,255,${0.9 * fade + 0.1})`; g.lineWidth = 2.5;
  g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = `rgba(79,209,255,${0.35 * fade})`; g.lineWidth = 1;
  g.beginPath(); g.arc(p.x, p.y, r * 0.82, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/** A discovery lands: rings of light roll off the surveyed world and rays fan out from it. */
function drawFlare(g, game, cam) {
  const flare = game.flare;
  if (!flare || flare.life <= 0) return;
  const p = toScreen(cam, flare.target.x, flare.target.y);
  const k = 1 - flare.life / 1.8;
  const r = flare.target.r * cam.z;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const kk = Math.max(0, k - i * 0.12);
    g.strokeStyle = `rgba(255,226,150,${(1 - kk) * 0.8})`; g.lineWidth = 3 - i;
    g.beginPath(); g.arc(p.x, p.y, r + 10 + kk * 220 * cam.z, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const inner = r + 8, outer = r + 30 + (i % 2 ? 40 : 90) * (1 - k * 0.5) * cam.z;
    const ray = g.createLinearGradient(p.x + Math.cos(a) * inner, p.y + Math.sin(a) * inner, p.x + Math.cos(a) * outer, p.y + Math.sin(a) * outer);
    ray.addColorStop(0, `rgba(255,240,190,${0.7 * (1 - k)})`); ray.addColorStop(1, 'rgba(255,240,190,0)');
    g.strokeStyle = ray; g.lineWidth = 2;
    g.beginPath(); g.moveTo(p.x + Math.cos(a) * inner, p.y + Math.sin(a) * inner); g.lineTo(p.x + Math.cos(a) * outer, p.y + Math.sin(a) * outer); g.stroke();
  }
  const glow = g.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 2.6);
  glow.addColorStop(0, `rgba(255,230,160,${0.45 * (1 - k)})`); glow.addColorStop(1, 'rgba(255,230,160,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawNavLine(g, game, cam) {
  const target = game.navTarget;
  if (!target) return;
  const a = toScreen(cam, game.ship.x, game.ship.y), b = toScreen(cam, target.x, target.y);
  g.strokeStyle = 'rgba(255,207,110,0.55)'; g.lineWidth = 1.5; g.setLineDash([6, 8]);
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
  if (onScreen(b, 0)) {
    g.strokeStyle = '#ffcf6e'; g.lineWidth = 2;
    const s = 16 + Math.sin(game.t * 4) * 3;
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(b.x, b.y); g.rotate(i * Math.PI / 2);
      g.beginPath(); g.moveTo(-s, -s + 6); g.lineTo(-s, -s); g.lineTo(-s + 6, -s); g.stroke(); g.restore();
    }
  }
}

function drawSurveyRing(g, game, cam) {
  const target = game.survey.target;
  if (!target) return;
  const p = toScreen(cam, target.x, target.y);
  const r = (target.r + SURVEY_REACH) * cam.z;
  g.strokeStyle = 'rgba(120,255,190,0.25)'; g.lineWidth = 1; g.setLineDash([3, 6]);
  g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  if (game.survey.progress > 0) {
    // The survey beam: a fan of light from the Wren sweeping the world's face.
    const s = toScreen(cam, game.ship.x, game.ship.y);
    const a = Math.atan2(p.y - s.y, p.x - s.x);
    const spread = target.r * cam.z * 0.9;
    const sweep = Math.sin(game.t * 5) * spread * 0.4;
    const ex = p.x - Math.sin(a) * sweep, ey = p.y + Math.cos(a) * sweep;
    const beam = g.createLinearGradient(s.x, s.y, ex, ey);
    beam.addColorStop(0, 'rgba(120,255,190,0.55)'); beam.addColorStop(1, 'rgba(120,255,190,0.08)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = beam;
    g.beginPath(); g.moveTo(s.x, s.y);
    g.lineTo(ex - Math.sin(a) * spread, ey + Math.cos(a) * spread);
    g.lineTo(ex + Math.sin(a) * spread, ey - Math.cos(a) * spread);
    g.closePath(); g.fill(); g.restore();
    g.strokeStyle = '#78ffbe'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(p.x, p.y, target.r * cam.z + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * game.survey.progress); g.stroke();
    g.lineCap = 'butt';
  }
}

function outlined(g, text, x, y) {
  g.strokeStyle = 'rgba(2,4,12,0.85)'; g.lineWidth = 4; g.lineJoin = 'round';
  g.strokeText(text, x, y);
  g.fillText(text, x, y);
}

function drawLabels(g, game, cam) {
  const { sector } = game;
  g.textAlign = 'center';
  const pinged = new Set(game.scan.pings.map((p) => p.target));
  for (const sys of sector.systems) {
    if (!sys.known) continue;
    const p = toScreen(cam, sys.x, sys.y);
    if (!onScreen(p, 0)) continue;
    g.font = '600 15px "Segoe UI", system-ui, sans-serif'; g.fillStyle = sys.glow;
    outlined(g, sys.name.toUpperCase(), p.x, p.y - sys.r * cam.z - 18);
    g.font = '12px "Segoe UI", system-ui, sans-serif'; g.fillStyle = 'rgba(220,230,255,0.6)';
    outlined(g, sys.cls, p.x, p.y - sys.r * cam.z - 4);
  }
  for (const target of [...sector.worlds, ...sector.sites]) {
    if (!target.scanned && !pinged.has(target)) continue;
    const p = toScreen(cam, target.x, target.y);
    if (!onScreen(p, 0)) continue;
    const info = kindInfo(target);
    const y = p.y + target.r * cam.z + 18;
    if (pinged.has(target)) {
      const r = target.r * cam.z + 9;
      g.strokeStyle = 'rgba(124,240,255,0.85)'; g.lineWidth = 1.5;
      g.strokeRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    g.font = '600 13px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = target.surveyed ? '#78ffbe' : '#e6eeff';
    outlined(g, (target.surveyed ? '✓ ' : '') + target.name, p.x, y);
    g.font = '11px "Segoe UI", system-ui, sans-serif'; g.fillStyle = 'rgba(200,215,255,0.65)';
    outlined(g, info.label + (target.surveyed ? ' · surveyed' : ` · ${surveyValue(target)} data${info.fuel ? ` · +${info.fuel} fuel` : ''}`), p.x, y + 14);
  }
  g.textAlign = 'left';
}

export function spawnExhaust(game) {
  const { ship } = game;
  if (!ship.thrusting) return;
  const back = ship.angle + Math.PI;
  for (let i = 0; i < (ship.boosting ? 3 : 1); i++) {
    game.particles.push({
      x: ship.x + Math.cos(back) * 12, y: ship.y + Math.sin(back) * 12,
      vx: ship.vx + Math.cos(back + (Math.random() - 0.5) * 0.5) * 160, vy: ship.vy + Math.sin(back + (Math.random() - 0.5) * 0.5) * 160,
      life: 0.6, max: 0.6, color: ship.boosting ? '255,160,70' : '120,220,255', size: 2.5,
    });
  }
}

export function burst(game, x, y, color, count = 40, speed = 220) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
    game.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.4, max: 1.4, color, size: 3 });
  }
}

export function stepParticles(particles, dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
}

function drawParticles(g, particles, cam) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const s = toScreen(cam, p.x, p.y);
    g.fillStyle = `rgba(${p.color},${p.life / p.max})`;
    g.beginPath(); g.arc(s.x, s.y, p.size * (0.5 + p.life / p.max), 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
