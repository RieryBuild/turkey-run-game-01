// main.ts — Gobble Dash hand-in (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the grader's
// output directory and writes dossier.json with the kit's vendored
// make.fun library, so the sealed scorer can check the game files, the
// references, the screenshots and the dossier byte for byte.
// Runs twice in the grader; both runs write identical bytes (plain
// copies + a deterministic dossier — no timestamps, no randomness).
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Same limits the scorer enforces: 4 screenshots at most, each at most
// 256 KiB; game/ at most 993 files and 48 MiB; dossier text at most
// 160 KiB; paths at most 1000 bytes.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
