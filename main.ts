// Demolition Yard — make.fun hand-in program (Node 22, standard library only).
//
// Written for the best-physics-sandbox-game bounty: the game is plain static
// files under game/ (index.html plus its ES modules, no library, no network
// request), and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, using the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic on purpose: same repository, same bytes out.
// It refuses loudly (exit 1, reasons on stderr) instead of handing in a
// broken entry, so a local run is where a problem gets caught.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as this competition's gate states them: the game
// tree stays under 993 entries and 48 MiB with short paths, index.html
// under 1 MiB, at most 4 screenshots of 256 KiB each, and the dossier text
// capped at 160 KiB. buildDossier enforces them; the caps object below is
// the single place they are named.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(dossierRefusalReport(outDir, err));
    process.exitCode = 1;
  }
}

handIn();

// ---- dossier refusal report: my own small checker, run only when
// buildDossier refuses, so the local run names every problem at once ----

import { lstatSync, readdirSync } from 'node:fs';

/** One line per problem found under the output dir, in plain words. */
function listDossierProblems(dir: string): string[] {
  const problems: string[] = [];
  const count = (v: number): string => v.toLocaleString('en-US');

  const walk = (path: string, label: string, budget: { entries: number; bytes: number }): void => {
    let entries = 0;
    let bytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing: ReturnType<typeof readdirSync>;
      try {
        listing = readdirSync(rel === '' ? path : join(path, rel), { withFileTypes: true });
      } catch {
        problems.push(`dossier: ${label} cannot be read`);
        return;
      }
      for (const entry of listing) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > caps.game_path_max_bytes) {
          problems.push(`dossier cap: ${label}/${relPath} path is over ${count(caps.game_path_max_bytes)} bytes`);
        }
        entries++;
        const full = join(path, relPath);
        const stat = lstatSync(full);
        if (stat.isDirectory()) stack.push(relPath);
        else if (stat.isFile()) bytes += stat.size;
        else problems.push(`dossier: ${label}/${relPath} is not a plain file`);
      }
    }
    if (entries > budget.entries) problems.push(`dossier cap: ${label} has ${count(entries)} entries (max ${count(budget.entries)})`);
    if (bytes > budget.bytes) problems.push(`dossier cap: ${label} totals ${count(bytes)} bytes (max ${count(budget.bytes)})`);
  };

  walk(join(dir, 'game'), 'game', { entries: caps.game_max_files, bytes: caps.game_max_bytes });
  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  } catch {
    problems.push('dossier: screenshots/ is missing');
  }
  if (shots.length > 4) problems.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max 4)`);
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > 262144) problems.push(`dossier cap: screenshots/${name} is ${count(size)} bytes (max 256 KiB)`);
  }
  return problems;
}

/** What main.ts prints on stderr when buildDossier refuses the entry. */
function dossierRefusalReport(dir: string, err: Error): string {
  let found: string[] = [];
  try {
    found = listDossierProblems(dir);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still apply.
  }
  const head = 'main.ts: no dossier.json written: buildDossier refuses this entry';
  if (found.length === 0) return `${head}: ${err.message}`;
  return [
    `${head} (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
