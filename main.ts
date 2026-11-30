// main.ts — Tidekeeper's hand-in (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library,
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shotCount = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length
    : 0;
  console.log(`main.ts: dossier.json written (${Buffer.byteLength(dossier)} bytes, ${shotCount} screenshots)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listRefusals(out).join('\n'));
  process.exitCode = 1;
}

// Every refusal buildDossier would make, one line each, so a local run
// shows all of them at once instead of stopping at the first.
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const walk = (root: string, rel: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    let entries;
    try {
      entries = readdirSync(join(root, rel), { withFileTypes: true });
    } catch {
      found.push(`dossier: ${rel || root}/ cannot be read`);
      return { files, bytes };
    }
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      files++;
      const st = lstatSync(join(root, path));
      if (!st.isFile() && !st.isDirectory()) found.push(`dossier: ${path} is a symbolic link or special file`);
      if (Buffer.byteLength(path) > 1000) found.push(`dossier cap: ${path} is over 1000 bytes`);
      if (st.isDirectory()) {
        const sub = walk(root, path);
        files += sub.files;
        bytes += sub.bytes;
      } else if (st.isFile()) {
        bytes += st.size;
        if (path === 'index.html' && st.size > 1048576) found.push('dossier cap: game/index.html is over 1 MiB');
      }
    }
    return { files, bytes };
  };
  const game = walk(join(dir, 'game'), '');
  if (game.files > 993) found.push(`dossier cap: game/ has ${game.files} entries (max 993)`);
  if (game.bytes > 50331648) found.push(`dossier cap: game/ is ${game.bytes} bytes (max 48 MiB)`);
  const shots = existsSync(join(dir, 'screenshots'))
    ? readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.'))
    : [];
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
  for (const name of shots) {
    const bytes = lstatSync(join(dir, 'screenshots', name)).size;
    if (bytes > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 256 KiB)`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name} has an invalid name`);
  }
  return found;
}
