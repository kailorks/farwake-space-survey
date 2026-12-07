// Charter goals: five standing orders from Kettle Dock, each paying a data bonus the moment it is met.
import { addLog } from './log.js';

export const GOAL_BONUS = 100;

export const GOALS = [
  { id: 'living', label: 'Survey a living world', met: (g) => g.sector.worlds.some((w) => w.kind === 'garden' && w.surveyed) },
  { id: 'system', label: 'Fully survey a star system', met: (g) => g.sector.systems.some((s) => s.worlds.every((w) => w.surveyed)) },
  { id: 'derelict', label: 'Salvage a derelict hulk', met: (g) => g.sector.sites.some((s) => s.kind === 'derelict' && s.surveyed) },
  { id: 'gate', label: 'Fold through a rift gate', met: (g) => g.jumped === true },
  { id: 'farwake', label: 'Reach the Farwake', met: (g) => g.farwakeFound === true },
];

/** Marks newly met goals, pays their bonus and logs them. Returns the goals met this call. */
export function updateGoals(game) {
  game.goalsMet ??= new Set();
  const fresh = [];
  for (const goal of GOALS) {
    if (game.goalsMet.has(goal.id) || !goal.met(game)) continue;
    game.goalsMet.add(goal.id);
    game.data += GOAL_BONUS;
    addLog(game, 'Goal met', `${goal.label} (+${GOAL_BONUS} data).`, '#ffe9a8', 'goal');
    fresh.push(goal);
  }
  return fresh;
}

export function goalRows(game) {
  const met = game.goalsMet ?? new Set();
  return GOALS.map((goal) => ({ label: goal.label, done: met.has(goal.id) }));
}
