// Drawing the things in space: stars, painted worlds, deep-space sites, Kettle Dock and the Wren herself.
import { makeRng } from './rng.js';
import { WORLD_KINDS, SITE_KINDS } from './sector.js';

const spriteCache = new Map();
const SPRITE_SCALE = 2;

/** Paints a world's surface once into an offscreen canvas; shading is added live so the lit side faces its star. */
function worldSprite(w) {
  let sprite = spriteCache.get(w.id);
  if (sprite) return sprite;
  const r = w.r * SPRITE_SCALE;
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(r * 2 + 4);
  const g = c.getContext('2d');
  const rng = makeRng(w.seed);
  const [light, mid, dark] = WORLD_KINDS[w.kind].colors;
  g.translate(c.width / 2, c.height / 2);
  g.save();
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.clip();
  const base = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  base.addColorStop(0, light); base.addColorStop(0.55, mid); base.addColorStop(1, dark);
  g.fillStyle = base; g.fillRect(-r, -r, r * 2, r * 2);
  if (w.kind === 'gas') {
    for (let y = -r; y < r; y += r / rng.int(6, 9)) {
      g.fillStyle = rng.pick([light, mid, dark, '#f7e3c0']);
      g.globalAlpha = rng.range(0.25, 0.55);
      g.beginPath(); g.moveTo(-r, y);
      for (let x = -r; x <= r; x += 4) g.lineTo(x, y + Math.sin(x * 0.08 + y) * 3);
      g.lineTo(r, y + r / 7); g.lineTo(-r, y + r / 7); g.fill();
    }
    g.globalAlpha = 0.7; g.fillStyle = '#b8482f';
    g.beginPath(); g.ellipse(r * 0.25, r * 0.3, r * 0.18, r * 0.09, 0, 0, Math.PI * 2); g.fill();
  } else if (w.kind === 'rock' || w.kind === 'ember') {
    for (let i = 0; i < 22; i++) {
      const x = rng.range(-r, r), y = rng.range(-r, r), cr = rng.range(r * 0.05, r * 0.2);
      g.globalAlpha = 0.45; g.fillStyle = dark; g.beginPath(); g.arc(x, y, cr, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.3; g.strokeStyle = light; g.lineWidth = 1.5; g.beginPath(); g.arc(x - 1, y - 1, cr, Math.PI, Math.PI * 1.6); g.stroke();
    }
    if (w.kind === 'ember') {
      g.globalAlpha = 0.9; g.strokeStyle = '#ffb347'; g.lineWidth = 2.2; g.shadowColor = '#ff6a00'; g.shadowBlur = 8;
      for (let i = 0; i < 9; i++) {
        g.beginPath(); let x = rng.range(-r, r), y = rng.range(-r, r); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += rng.range(-r * 0.3, r * 0.3); y += rng.range(-r * 0.3, r * 0.3); g.lineTo(x, y); }
        g.stroke();
      }
      g.shadowBlur = 0;
    }
  } else if (w.kind === 'ice') {
    g.globalAlpha = 0.5; g.strokeStyle = '#4f7ea8'; g.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      g.beginPath(); let x = rng.range(-r, r), y = rng.range(-r, r); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rng.range(-r * 0.35, r * 0.35); y += rng.range(-r * 0.2, r * 0.2); g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 0.85; g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(0, -r * 0.92, r * 0.7, r * 0.22, 0, 0, Math.PI * 2); g.fill();
  } else if (w.kind === 'garden') {
    g.fillStyle = '#1d4f8a'; g.globalAlpha = 0.85; g.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 7; i++) {
      const x = rng.range(-r * 0.8, r * 0.8), y = rng.range(-r * 0.8, r * 0.8);
      g.globalAlpha = 1; g.fillStyle = rng.pick(['#3f9a5a', '#5bb36a', '#8a9a4a']);
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = r * rng.range(0.15, 0.38); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.fill();
    }
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) { g.globalAlpha = rng.range(0.35, 0.7); g.beginPath(); g.ellipse(rng.range(-r, r), rng.range(-r, r), r * rng.range(0.2, 0.5), r * 0.07, rng.range(-0.3, 0.3), 0, Math.PI * 2); g.fill(); }
  } else if (w.kind === 'ruin') {
    g.globalAlpha = 0.9; g.strokeStyle = '#3b2a6b'; g.lineWidth = 1.4;
    for (let i = -r; i < r; i += r / 5) { g.beginPath(); g.moveTo(i, -r); g.lineTo(i + r * 0.3, r); g.stroke(); g.beginPath(); g.moveTo(-r, i); g.lineTo(r, i - r * 0.2); g.stroke(); }
    g.fillStyle = '#ffe8a0'; g.shadowColor = '#ffd36b'; g.shadowBlur = 6;
    for (let i = 0; i < 26; i++) { g.globalAlpha = rng.range(0.5, 1); g.fillRect(rng.range(-r, r), rng.range(-r, r), 2.2, 2.2); }
    g.shadowBlur = 0;
  }
  g.restore();
  sprite = c;
  spriteCache.set(w.id, sprite);
  return sprite;
}

export function drawStar(g, s, sx, sy, z, t) {
  const r = s.r * z;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 6);
  glow.addColorStop(0, s.glow + 'cc'); glow.addColorStop(0.25, s.glow + '44'); glow.addColorStop(1, s.glow + '00');
  g.fillStyle = glow; g.beginPath(); g.arc(sx, sy, r * 6, 0, Math.PI * 2); g.fill();
  g.lineWidth = Math.max(1, r * 0.035);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + t * 0.05;
    const len = r * (1.1 + 0.6 * Math.sin(t * 1.3 + i * 2.1) + (i % 2 ? 0 : 0.6));
    const x0 = sx + Math.cos(a) * r * 0.9, y0 = sy + Math.sin(a) * r * 0.9;
    const x1 = sx + Math.cos(a) * (r + len), y1 = sy + Math.sin(a) * (r + len);
    const ray = g.createLinearGradient(x0, y0, x1, y1);
    ray.addColorStop(0, s.glow + 'aa'); ray.addColorStop(1, s.glow + '00');
    g.strokeStyle = ray;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  g.restore();
  const core = g.createRadialGradient(sx - r * 0.2, sy - r * 0.2, r * 0.1, sx, sy, r);
  core.addColorStop(0, '#ffffff'); core.addColorStop(0.6, s.core); core.addColorStop(1, s.glow);
  g.fillStyle = core; g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.fill();
}

function moonsOf(w) {
  if (w.moons) return w.moons;
  const rng = makeRng(w.seed ^ 0x2545f491);
  const count = w.kind === 'gas' ? rng.int(1, 3) : rng.chance(0.3) ? 1 : 0;
  w.moons = Array.from({ length: count }, (_, i) => ({ d: w.r * (1.9 + i * 0.7 + rng.next() * 0.3), a: rng.next() * Math.PI * 2, s: rng.range(4, 7), speed: rng.range(0.2, 0.5), color: rng.pick(['#c9c2b8', '#9fb3c8', '#d8c3a0']) }));
  return w.moons;
}

function drawMoons(g, w, sx, sy, z, front) {
  const t = performance.now() / 1000;
  for (const m of moonsOf(w)) {
    const a = m.a + t * m.speed;
    const inFront = Math.sin(a) > 0;
    if (inFront !== front) continue;
    const x = sx + Math.cos(a) * m.d * z, y = sy + Math.sin(a) * m.d * z * 0.35;
    const r = m.s * z;
    const grad = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.5, m.color); grad.addColorStop(1, '#1a1c26');
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
}

export function drawWorld(g, w, sx, sy, z) {
  const r = w.r * z;
  drawMoons(g, w, sx, sy, z, false);
  const star = w.system;
  const la = Math.atan2(star.y - w.y, star.x - w.x);
  if (w.ringed) drawRing(g, w, sx, sy, r, true);
  if (w.kind === 'garden' || w.kind === 'ice' || w.kind === 'ruin') {
    const atmo = g.createRadialGradient(sx, sy, r * 0.9, sx, sy, r * 1.35);
    atmo.addColorStop(0, WORLD_KINDS[w.kind].colors[0] + '88'); atmo.addColorStop(1, WORLD_KINDS[w.kind].colors[0] + '00');
    g.fillStyle = atmo; g.beginPath(); g.arc(sx, sy, r * 1.35, 0, Math.PI * 2); g.fill();
  }
  const sprite = worldSprite(w);
  g.drawImage(sprite, sx - sprite.width / (2 * SPRITE_SCALE) * z, sy - sprite.height / (2 * SPRITE_SCALE) * z, sprite.width / SPRITE_SCALE * z, sprite.height / SPRITE_SCALE * z);
  // Night side: a terminator across the disc away from the star, then limb darkening and a lit rim.
  const cx = Math.cos(la), cy = Math.sin(la);
  const night = g.createLinearGradient(sx + cx * r * 0.35, sy + cy * r * 0.35, sx - cx * r, sy - cy * r);
  night.addColorStop(0, 'rgba(2,4,12,0)'); night.addColorStop(0.35, 'rgba(2,4,12,0.35)'); night.addColorStop(0.6, 'rgba(2,4,12,0.82)'); night.addColorStop(1, 'rgba(2,4,12,0.95)');
  g.fillStyle = night; g.beginPath(); g.arc(sx, sy, r + 0.5, 0, Math.PI * 2); g.fill();
  const limb = g.createRadialGradient(sx, sy, r * 0.7, sx, sy, r);
  limb.addColorStop(0, 'rgba(2,4,12,0)'); limb.addColorStop(1, 'rgba(2,4,12,0.35)');
  g.fillStyle = limb; g.beginPath(); g.arc(sx, sy, r + 0.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(1, r * 0.04);
  g.beginPath(); g.arc(sx, sy, r - g.lineWidth / 2, la - 1.1, la + 1.1); g.stroke();
  if (w.ringed) drawRing(g, w, sx, sy, r, false);
  drawMoons(g, w, sx, sy, z, true);
}

function drawRing(g, w, sx, sy, r, back) {
  g.save();
  g.translate(sx, sy); g.rotate(0.35);
  g.strokeStyle = back ? 'rgba(240,210,160,0.35)' : 'rgba(250,225,180,0.75)';
  for (const [k, lw] of [[1.6, 3], [1.85, 2], [2.05, 1.2]]) {
    g.lineWidth = lw * Math.max(0.6, r / 40);
    g.beginPath(); g.ellipse(0, 0, r * k, r * k * 0.28, 0, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI); g.stroke();
  }
  g.restore();
}

export function drawSite(g, s, sx, sy, z, t) {
  const info = SITE_KINDS[s.kind];
  const r = s.r * z;
  g.save();
  g.translate(sx, sy);
  if (s.kind === 'derelict') {
    g.rotate(0.6 + Math.sin(t * 0.2) * 0.05);
    g.fillStyle = '#5a5650'; g.strokeStyle = '#a89a86'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-r * 1.6, -r * 0.4); g.lineTo(r * 0.9, -r * 0.5); g.lineTo(r * 1.4, 0); g.lineTo(r * 0.6, r * 0.45); g.lineTo(-r * 0.4, r * 0.3); g.lineTo(-r * 0.7, r * 0.6); g.lineTo(-r * 1.6, r * 0.4); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2b2925'; g.fillRect(-r * 0.6, -r * 0.2, r * 0.9, r * 0.35);
    g.fillStyle = Math.sin(t * 5) > 0.6 ? '#ffb36b' : '#5a3a20'; g.beginPath(); g.arc(r * 0.9, -r * 0.2, Math.max(1.5, r * 0.12), 0, Math.PI * 2); g.fill();
  } else if (s.kind === 'beacon') {
    for (let i = 0; i < 3; i++) {
      const k = ((t * 0.6 + i / 3) % 1);
      g.strokeStyle = `rgba(124,240,255,${(1 - k) * 0.7})`; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, r * (0.6 + k * 3), 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#cfefff'; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.4, r * 0.6); g.lineTo(-r * 0.4, r * 0.6); g.closePath(); g.fill();
    g.fillStyle = '#7cf0ff'; g.beginPath(); g.arc(0, -r, Math.max(2, r * 0.22), 0, Math.PI * 2); g.fill();
  } else if (s.kind === 'comet') {
    g.globalCompositeOperation = 'lighter';
    const tail = g.createLinearGradient(0, 0, r * 9, -r * 3);
    tail.addColorStop(0, 'rgba(190,240,255,0.7)'); tail.addColorStop(1, 'rgba(190,240,255,0)');
    g.fillStyle = tail; g.beginPath(); g.moveTo(0, -r * 0.6); g.lineTo(r * 9, -r * 4); g.lineTo(r * 9, -r * 1.5); g.lineTo(0, r * 0.6); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, r * 0.6, 0, Math.PI * 2); g.fill();
  } else if (s.kind === 'gate') {
    g.rotate(t * 0.3);
    const swirl = g.createRadialGradient(0, 0, 0, 0, 0, r);
    swirl.addColorStop(0, 'rgba(255,255,255,0.9)'); swirl.addColorStop(0.4, 'rgba(196,139,255,0.5)'); swirl.addColorStop(1, 'rgba(60,20,120,0)');
    g.fillStyle = swirl; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8f86a8'; g.lineWidth = Math.max(2, r * 0.16);
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e0c8ff';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.fillRect(Math.cos(a) * r - 2, Math.sin(a) * r - 2, 4, 4); }
  } else if (s.kind === 'farwake') {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      g.rotate(t * 0.05 + i);
      const aur = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 4);
      aur.addColorStop(0, 'rgba(255,233,168,0.16)'); aur.addColorStop(0.4, i % 2 ? 'rgba(120,255,214,0.09)' : 'rgba(255,140,200,0.09)'); aur.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = aur; g.beginPath(); g.ellipse(0, 0, r * 4, r * 1.4, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = `rgba(255,226,150,${0.55 - i * 0.15})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, 0, r * (0.7 + i * 0.35), r * (0.7 + i * 0.35) * 0.45, t * (0.2 + i * 0.1), 0, Math.PI * 2); g.stroke();
    }
    const core = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
    core.addColorStop(0, '#ffffff'); core.addColorStop(0.5, '#fff1c4'); core.addColorStop(1, 'rgba(255,220,140,0)');
    g.fillStyle = core; g.beginPath(); g.arc(0, 0, r * 0.45, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return info;
}

export function drawDock(g, d, sx, sy, z, t) {
  const r = d.r * z;
  g.save();
  g.translate(sx, sy);
  g.strokeStyle = '#9fb3c8'; g.lineWidth = Math.max(2, r * 0.14);
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.rotate(t * 0.25);
  g.lineWidth = Math.max(1, r * 0.06);
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(r * 0.25, 0); g.lineTo(r, 0); g.stroke(); }
  g.fillStyle = '#d8e4f0'; g.beginPath(); g.arc(0, 0, r * 0.28, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillStyle = (i + Math.floor(t * 3)) % 3 === 0 ? '#ffcf6e' : '#4fd1ff';
    g.fillRect(Math.cos(a) * r - 1.5, Math.sin(a) * r - 1.5, 3, 3);
  }
  g.restore();
}

/** The Wren: a swept survey skiff in white and ember orange, drawn at a fixed screen size so she always reads. */
export function drawShip(g, ship, sx, sy, t, scale = 1.5) {
  g.save();
  g.translate(sx, sy);
  g.rotate(ship.angle);
  g.scale(scale, scale);
  if (ship.thrusting || ship.braking) {
    const flick = 0.8 + Math.sin(t * 60) * 0.2;
    const len = (ship.boosting ? 34 : 20) * flick;
    g.globalCompositeOperation = 'lighter';
    const flame = g.createLinearGradient(-10, 0, -10 - len, 0);
    flame.addColorStop(0, ship.boosting ? '#fff2c0' : '#d8fbff'); flame.addColorStop(0.4, ship.boosting ? '#ff9a3c' : '#4fd1ff'); flame.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = flame;
    if (ship.thrusting) { g.beginPath(); g.moveTo(-9, -4); g.lineTo(-10 - len, 0); g.lineTo(-9, 4); g.fill(); }
    if (ship.braking) { g.beginPath(); g.moveTo(10, -6); g.lineTo(20, -9); g.lineTo(10, -3); g.fill(); g.beginPath(); g.moveTo(10, 6); g.lineTo(20, 9); g.lineTo(10, 3); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }
  g.fillStyle = '#e9edf5'; g.strokeStyle = '#0b1020'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(17, 0); g.lineTo(2, -5); g.lineTo(-6, -13); g.lineTo(-11, -12); g.lineTo(-8, -4); g.lineTo(-10, 0); g.lineTo(-8, 4); g.lineTo(-11, 12); g.lineTo(-6, 13); g.lineTo(2, 5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ff8a3d'; g.beginPath(); g.moveTo(-6, -13); g.lineTo(-11, -12); g.lineTo(-9, -8); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-6, 13); g.lineTo(-11, 12); g.lineTo(-9, 8); g.closePath(); g.fill();
  g.fillRect(-4, -1.2, 10, 2.4);
  g.fillStyle = '#4fd1ff'; g.beginPath(); g.ellipse(7, 0, 4, 2.2, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}
