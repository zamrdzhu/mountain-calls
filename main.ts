// When the Mountain Calls — hand-in program (Node 22, standard library only).
// The game is the static site under game/ (ASCII roguelike, no build step, no
// network). This program copies game/ and screenshots/ beside this file into
// the output directory and writes dossier.json with the vendored make.fun
// game library, exactly as the kit requires.
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(out, caps);
if (Buffer.byteLength(dossier) > DOSSIER_MAX_BYTES) {
  console.error('dossier.json is over the size cap');
  process.exitCode = 1;
} else {
  writeFileSync(join(out, 'dossier.json'), dossier);
  // Deterministic: same game/ and screenshots/ always write the same dossier.
  console.log('handed in: game/, screenshots/, dossier.json');
}
