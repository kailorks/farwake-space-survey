// The survey skiff Wren: thrust, drift, gravity wells, star heat and collisions. Fuel is spent only on thrust.

import { BELT_SAFE_SPEED, SECTOR_RADIUS } from './sector.js';

export const SHIP = {
  turnRate: 3.3,        // radians per second
  thrust: 230,          // units per second squared
  boost: 2.0,           // afterburner multiplier
  fuelPerSecond: 3.2,   // fuel burnt per second of main thrust
  drag: 0.035,          // faint drag so a drift slowly settles
  maxFuel: 100,
  maxHull: 100,
};

const STAR_GM = 1.15e7;
const WORLD_GM = 2.4e5;
const HILL_REACH = 170;

export function makeShip(x, y) {
  return { x, y, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.maxFuel, hull: SHIP.maxHull, thrusting: false, boosting: false, braking: false, heat: 0, trail: [] };
}

/** The world whose sphere of influence holds this point, if any: inside it the star's pull is shielded. */
export function hillWorld(sector, x, y) {
  for (const w of sector.worlds) {
    if (Math.hypot(w.x - x, w.y - y) < w.r + HILL_REACH) return w;
  }
  return null;
}

/** Gravity felt at a point from every star (strong, unless a world shields it) and every nearby world (weak). */
export function gravityAt(sector, x, y) {
  let ax = 0, ay = 0;
  const held = hillWorld(sector, x, y);
  for (const s of sector.systems) {
    if (held && held.system === s) continue;
    const dx = s.x - x, dy = s.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 1600 * 1600) continue;
    const d = Math.sqrt(d2);
    const a = STAR_GM * (s.r / 100) / Math.max(d2, (s.r * 1.2) ** 2);
    ax += (dx / d) * a; ay += (dy / d) * a;
  }
  for (const w of sector.worlds) {
    const dx = w.x - x, dy = w.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 500 * 500) continue;
    const d = Math.sqrt(d2);
    const a = WORLD_GM * (w.r / 30) / Math.max(d2, (w.r * 1.5) ** 2);
    ax += (dx / d) * a; ay += (dy / d) * a;
  }
  return { ax, ay };
}

/** One physics step. controls: { turn: -1..1, thrust: bool, boost: bool, brake: bool }. Returns events for sound and log. */
export function stepShip(ship, sector, controls, dt) {
  const events = [];
  ship.angle += controls.turn * SHIP.turnRate * dt;
  ship.thrusting = false; ship.boosting = false; ship.braking = false;
  if (ship.fuel > 0) {
    if (controls.thrust) {
      const mult = controls.boost ? SHIP.boost : 1;
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * mult * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * mult * dt;
      ship.fuel -= SHIP.fuelPerSecond * (controls.boost ? 2.6 : 1) * dt;
      ship.thrusting = true; ship.boosting = controls.boost;
    } else if (controls.brake) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 2) {
        const cut = Math.min(sp, SHIP.thrust * 0.8 * dt);
        ship.vx -= (ship.vx / sp) * cut; ship.vy -= (ship.vy / sp) * cut;
        ship.fuel -= SHIP.fuelPerSecond * 0.7 * dt;
        ship.braking = true;
      }
    }
    if (ship.fuel <= 0) { ship.fuel = 0; events.push('dry'); }
  }
  const g = gravityAt(sector, ship.x, ship.y);
  ship.vx += g.ax * dt; ship.vy += g.ay * dt;
  // Past the edge of the Reach a slow current turns the Wren back toward the stars.
  const out = Math.hypot(ship.x, ship.y) - (SECTOR_RADIUS + 500);
  ship.atEdge = out > 0;
  if (ship.atEdge) {
    const d = Math.hypot(ship.x, ship.y);
    const push = Math.min(260, 40 + out * 0.25);
    ship.vx -= (ship.x / d) * push * dt; ship.vy -= (ship.y / d) * push * dt;
  }
  // Inside a world's sphere of influence its thin upper air bleeds off speed, so a careful pilot can park and survey.
  const keep = Math.max(0, 1 - (hillWorld(sector, ship.x, ship.y) ? 0.9 : SHIP.drag) * dt);
  ship.vx *= keep; ship.vy *= keep;
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;

  // Asteroid belts grind a hull that crosses them fast.
  ship.inBelt = false;
  for (const s of sector.systems) {
    if (!s.belt) continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (Math.abs(d - s.belt.r) < s.belt.w / 2) {
      ship.inBelt = true;
      const over = Math.hypot(ship.vx, ship.vy) - BELT_SAFE_SPEED;
      if (over > 0) { ship.hull -= over * 0.06 * dt; if (Math.random() < dt * 4) events.push('grind'); }
    }
  }

  // Star heat and impacts.
  ship.heat = 0;
  for (const s of sector.systems) {
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < s.r * 2.4) {
      ship.heat = Math.max(ship.heat, 1 - (d - s.r) / (s.r * 1.4));
      ship.hull -= 9 * Math.max(0, ship.heat) * dt;
    }
    if (d < s.r) { bounce(ship, s, d); ship.hull -= 25; events.push('impact'); }
  }
  for (const w of sector.worlds) {
    const d = Math.hypot(w.x - ship.x, w.y - ship.y);
    if (d < w.r + 6) {
      const sp = Math.hypot(ship.vx, ship.vy);
      bounce(ship, w, d);
      if (sp > 60) { ship.hull -= Math.min(30, sp * 0.06); events.push('impact'); }
    }
  }
  ship.hull = Math.max(0, Math.min(SHIP.maxHull, ship.hull));

  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 90) ship.trail.shift();
  return events;
}

function bounce(ship, body, d) {
  const nx = (ship.x - body.x) / (d || 1), ny = (ship.y - body.y) / (d || 1);
  const along = ship.vx * nx + ship.vy * ny;
  if (along < 0) { ship.vx -= 1.6 * along * nx; ship.vy -= 1.6 * along * ny; }
  ship.x = body.x + nx * (body.r + 8); ship.y = body.y + ny * (body.r + 8);
}

/** Where the Wren will coast over the next seconds if nothing fires: the dotted course line on the flight view. */
export function predictPath(ship, sector, seconds = 4, step = 0.1) {
  const p = { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy };
  const points = [];
  for (let t = 0; t < seconds; t += step) {
    const g = gravityAt(sector, p.x, p.y);
    p.vx += g.ax * step; p.vy += g.ay * step;
    p.x += p.vx * step; p.y += p.vy * step;
    points.push({ x: p.x, y: p.y });
    if (sector.systems.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.r)) { points.hit = true; break; }
  }
  return points;
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
