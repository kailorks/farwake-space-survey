// The captain's log: every star charted, world surveyed and jump made, stamped with the mission day.
import { DAY_SECONDS } from './clock.js';

export function addLog(game, title, text, color = '#cfe3ff', kind = 'note') {
  const day = Math.floor(game.t / DAY_SECONDS) + 1;
  game.log.unshift({ day, title, text, color, kind, fresh: 1 });
  if (game.log.length > 60) game.log.pop();
}

export function fadeLog(game, dt) {
  for (const entry of game.log) entry.fresh = Math.max(0, entry.fresh - dt * 0.4);
}
