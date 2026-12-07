# farwake-space-survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kailorks/farwake-space-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kailorks/farwake-space-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Farwake** is a deep-space survey game for desktop browsers, played with keyboard and mouse. Fly the survey skiff *Wren* out of Kettle Dock into the Lantern Reach: a seeded sector of eleven stars, thirty-odd orbiting worlds, derelicts, comets, lost beacons and a pair of rift gates. Thrust and drift under real gravity wells (a dotted coast line shows where gravity will carry you), thread asteroid belts slowly or grind the hull, pulse your scanner to identify what is out there, and hold close orbit to survey a world. Every survey writes to the captain's log and changes the next move: ice moons and gas giants refill the tanks, frontier worlds far from the dock pay up to 80% more data, ruin worlds and beacons mark hidden stars and sites, and somewhere past the last star burns the Farwake itself. Five charter goals (a living world, a fully surveyed system, a salvaged derelict, a rift jump, the Farwake) each pay a bonus. Ninety days of charter, one tank of fuel at a time.

![Farwake](screenshots/1-cover.jpg)

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | thrust (Shift: boost, burns fuel faster) |
| A D / ← → | turn: you keep drifting until you burn the other way |
| S / ↓ | brake |
| Space / right-click | scan pulse: identify worlds and hidden sites |
| E (hold) | survey a world or site from close orbit |
| Click | set a course (distance, fuel and days shown) |
| M / Tab | sector chart with fog of war; click a star to plot a course |
| Q | call a tow home when the tanks are dry (costs 10 days) |
| P / Esc | pause |
| Mouse wheel | zoom |

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
node tools/shoot.mjs   # renders the screenshots from the game's own ?shot= scenes
node tools/playtest.mjs && node tools/rules-check.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/sector.js` the seeded sector, world and site kinds; `ship.js` thrust, drift, gravity and heat; `survey.js` scan pulse, orbit survey and reveals; `clock.js` mission days and route estimates; `log.js` the captain's log; `goals.js` charter goals
- `game/src/space-view.js` flight view; `bodies.js` stars, worlds, sites and the Wren; `hud.js` gauges, log, minimap and prompts; `starmap.js` the sector chart; `screens.js` title and survey report; `audio.js` synthesised sound; `shots.js` screenshot scenes
- `main.ts` hands the game in with the kit's `vendor/makefun-game.ts`

All names, art (drawn in code) and sounds (synthesised) are original. MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
