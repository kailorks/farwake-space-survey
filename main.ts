// Farwake's hand-in (Node 22, standard library only). It copies the static game (game/) and the maker's screenshots
// (screenshots/) to /output, then writes /output/dossier.json with the kit's buildDossier, the summary the judge reads.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own limits: at most 4 screenshots of 256 KiB, 993 game entries, 48 MiB of game files, 160 KiB of source text.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copies a directory of the repository into the output, refusing to hand in an entry that is missing one. */
function handIn(dir: string): void {
  const from = join(repo, dir);
  if (!existsSync(from) || !statSync(from).isDirectory()) throw new Error(`${dir}/ is missing from the repository`);
  cpSync(from, join(output, dir), { recursive: true });
}

/** The screenshots the gate will read, in name order: the first is the cover. */
function screenshotNames(): string[] {
  return readdirSync(join(output, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
}

mkdirSync(output, { recursive: true });
handIn('game');
handIn('screenshots');

const shots = screenshotNames();
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shots.length} images; the gate takes 3 or 4`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
