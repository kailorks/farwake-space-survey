// The mission clock: the survey charter runs a fixed number of days, so every detour has a cost in time.

export const DAY_SECONDS = 4;
export const MISSION_DAYS = 90;

export function missionDay(t) {
  return Math.min(MISSION_DAYS, Math.floor(t / DAY_SECONDS) + 1);
}

export function daysLeft(t) {
  return Math.max(0, MISSION_DAYS - t / DAY_SECONDS);
}

/** Rough cost of flying to a point: a burn to cruise, a coast, a burn to stop. */
export function routeEstimate(ship, x, y) {
  const dist = Math.hypot(x - ship.x, y - ship.y);
  const cruise = 420;
  const fuel = Math.round(Math.min(100, 6 + dist / 260));
  const days = Math.max(1, Math.round(dist / cruise / DAY_SECONDS + 0.5));
  return { dist, fuel, days };
}
