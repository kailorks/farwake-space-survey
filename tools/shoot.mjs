// Renders the game's own ?shot= scenes in headless Chrome and saves them as JPEGs under the 256 KiB cap.
// Usage: node tools/shoot.mjs            (shots.json -> screenshots/)
//        SHOTS_FILE=x.json SHOTS_OUT=dir node tools/shoot.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveGame, launchChrome, openPage } from './chrome.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = JSON.parse(readFileSync(process.env.SHOTS_FILE ?? join(root, 'shots.json'), 'utf8'));
const outDir = process.env.SHOTS_OUT ?? join(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

const { server, port } = await serveGame(join(root, 'game'));
const chrome = await launchChrome();
try {
  const page = await openPage(chrome, 'about:blank');
  for (const shot of shots) {
    await page.goto(`http://127.0.0.1:${port}/index.html${shot.query}`);
    for (let i = 0; i < 40; i++) {
      if (await page.evaluate('document.body.dataset.ready === "1"')) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    await new Promise((r) => setTimeout(r, 250));
    let quality = 92, bytes;
    do {
      const shotRes = await page.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } });
      bytes = Buffer.from(shotRes.result.data, 'base64');
      quality -= 4;
    } while (bytes.length > 255 * 1024 && quality > 40);
    writeFileSync(join(outDir, shot.name), bytes);
    console.log(`${shot.name}  ${shot.query}  ${(bytes.length / 1024).toFixed(0)} KiB  q${quality + 4}`);
  }
  if (page.errors.length) console.log('page errors:\n  ' + page.errors.join('\n  '));
  page.close();
} finally {
  chrome.proc.kill();
  server.close();
}
