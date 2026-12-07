// Plays the real game in headless Chrome with key presses and clicks, and checks the state it reports.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveGame, launchChrome, openPage } from './chrome.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const { server, port } = await serveGame(join(root, 'game'));
const chrome = await launchChrome();
try {
  const page = await openPage(chrome, 'about:blank');
  await page.goto(`http://127.0.0.1:${port}/index.html?seed=7`);
  for (let i = 0; i < 50 && !(await page.evaluate('Boolean(window.__farwake)')); i++) await wait(100);
  await wait(200);
  const state = () => page.evaluate('JSON.stringify(window.__farwake)').then((s) => JSON.parse(s ?? '{}'));
  check((await state()).mode === 'title', 'opens on the title card');
  await page.key('keyDown', 'Enter', 'Enter'); await wait(60); await page.key('keyUp', 'Enter', 'Enter');
  await wait(300);
  let s = await state();
  check(s.mode === 'play', 'Enter launches the charter');
  const start = { x: s.x, y: s.y };
  await page.key('keyDown', 'KeyW', 'w'); await wait(1400); await page.key('keyUp', 'KeyW', 'w');
  s = await state();
  check(s.fuel < 100 && Math.hypot(s.x - start.x, s.y - start.y) > 100, `thrust moves the Wren (fuel ${s.fuel.toFixed(1)})`);
  const drifted = { x: s.x, y: s.y };
  await wait(700);
  s = await state();
  check(Math.hypot(s.x - drifted.x, s.y - drifted.y) > 50, 'she keeps drifting with no thrust');
  await page.key('keyDown', 'KeyD', 'd'); await wait(400); await page.key('keyUp', 'KeyD', 'd');
  await page.key('keyDown', 'Space', ' '); await wait(60); await page.key('keyUp', 'Space', ' ');
  await wait(1600);
  await page.key('keyDown', 'KeyS', 's'); await wait(900); await page.key('keyUp', 'KeyS', 's');
  await page.mouse('mousePressed', 900, 300); await page.mouse('mouseReleased', 900, 300);
  await wait(200);
  await page.key('keyDown', 'KeyM', 'm'); await wait(60); await page.key('keyUp', 'KeyM', 'm');
  await wait(300);
  check((await state()).mode === 'map', 'M opens the sector chart');
  await page.mouse('mousePressed', 500, 382); await page.mouse('mouseReleased', 500, 382);
  await page.key('keyDown', 'Escape', 'Escape'); await wait(60); await page.key('keyUp', 'Escape', 'Escape');
  await wait(300);
  s = await state();
  check(s.mode === 'play', 'Esc returns to the helm');
  await page.key('keyDown', 'KeyP', 'p'); await wait(60); await page.key('keyUp', 'KeyP', 'p');
  await wait(300);
  const paused = await state();
  await wait(500);
  check(paused.mode === 'paused' && (await state()).t === paused.t, 'P pauses the clock');
  await page.key('keyDown', 'KeyP', 'p'); await wait(60); await page.key('keyUp', 'KeyP', 'p');
  await wait(300);
  check((await state()).mode === 'play', 'P resumes');
  check(s.t > 3, `mission clock runs (${s.t.toFixed(1)} s)`);
  check(page.errors.length === 0, `no page errors${page.errors.length ? ': ' + page.errors.join(' | ') : ''}`);
  page.close();
} finally {
  chrome.proc.kill();
  server.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
