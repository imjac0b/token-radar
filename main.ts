// main.ts — the token launch radar's entrypoint.
//
// Pipeline, in order:
//   1. locate the sealed snapshot (default /input/snapshot.json, override with --input)
//   2. parse it and let lib/model.ts do all of the scoring work
//   3. sanity-check the finished board against the gate's own rules before writing anything
//   4. emit board.json and the dashboard's data.js into the output directory
//   5. carry this repository's dashboard/ and screenshots/ across, verifying the
//      screenshots on the way (the dossier library refuses bad ones too, but a clear
//      message here beats a stack trace from inside the vendored code)
//   6. seal the output with dossier.json, produced by vendor/makefun-board.ts
//
// The output directory is /output unless MAKEFUN_OUTPUT_DIR names another one; the
// kit's local workflow runs it as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
// Node 22 standard library only. TypeScript is erasable-syntax only, so Node runs
// this file as-is with no build step.

import { cpSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier, PLAIN_NAME } from './vendor/makefun-board.ts';

// --- tunables that mirror the gate -------------------------------------------------

const TEXT_CAP_BYTES = 65_536; // dossier text budget the scorer compares against
const SHOT_COUNT_WANTED = 3; // the bounty wants a board, a detail and a filtered view
const SHOT_COUNT_CAP = 4; // dossier cap handed to buildDossier
const SHOT_BYTE_CAP = 524_288; // 512 KiB per screenshot, both here and in the dossier
const DASH_FILE_CAP = 400; // dashboard file-count cap handed to buildDossier
const DASH_BYTE_CAP = 4_194_304; // 4 MiB dashboard cap handed to buildDossier

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_HEADER = [0xff, 0xd8, 0xff];

// --- small helpers -----------------------------------------------------------------

/** This file's directory: dashboard/ and screenshots/ live beside main.ts. */
function repoDir(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/** Read one flag's value out of argv ("--input path"), or null when the flag is absent. */
function flagValue(argv: string[], flag: string): string | null {
  const at = argv.indexOf(flag);
  if (at === -1) return null;
  const value = argv[at + 1];
  if (value === undefined) throw new Error(`${flag} needs a value after it`);
  return value;
}

/** True when the buffer opens with every byte of the given magic sequence. */
function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  if (bytes.length < magic.length) return false;
  for (let i = 0; i < magic.length; i++) if (bytes[i] !== magic[i]) return false;
  return true;
}

/**
 * The screenshot gate, checked before anything is copied: exactly three images,
 * each with a plain dossier-legal name, no more than 512 KiB, and genuinely a
 * PNG or JPEG as far as its header can tell. Anything else is a hard stop,
 * because the sealed scorer would refuse the entry for the same reasons.
 */
function verifyScreenshots(dir: string): string[] {
  const names = readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => /\.(?:png|jpe?g)$/i.test(name))
    .sort();
  if (names.length !== SHOT_COUNT_WANTED) {
    throw new Error(`screenshots/: expected ${SHOT_COUNT_WANTED} images, found ${names.length} (${names.join(', ') || 'none'})`);
  }
  for (const name of names) {
    if (!PLAIN_NAME.test(name)) throw new Error(`screenshots/${name}: not a plain file name`);
    const path = join(dir, name);
    const info = statSync(path);
    if (!info.isFile()) throw new Error(`screenshots/${name}: not a regular file`);
    if (info.size > SHOT_BYTE_CAP) {
      throw new Error(`screenshots/${name}: ${info.size} bytes is over the ${SHOT_BYTE_CAP}-byte cap`);
    }
    const bytes = readFileSync(path);
    const isPng = startsWith(bytes, PNG_HEADER);
    const isJpeg = startsWith(bytes, JPEG_HEADER);
    if (!isPng && !isJpeg) throw new Error(`screenshots/${name}: does not start with PNG or JPEG magic`);
  }
  return names;
}

// --- the run ------------------------------------------------------------------------

function run(): void {
  const argv = process.argv.slice(2);
  const inputPath = resolve(flagValue(argv, '--input') ?? '/input/snapshot.json');
  // Precedence: an explicit --output flag beats the environment, which beats /output.
  const outputDir = resolve(flagValue(argv, '--output') ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const home = repoDir();

  // 1-2. Load and score. parseSnapshot refuses anything that is not the sealed
  // shape; buildRadar returns both the board rows and the dashboard's dataset.
  const snapshot = parseSnapshot(readFileSync(inputPath, 'utf8'));
  const { board, radar } = buildRadar(snapshot);

  // 3. Never write a board the gate would refuse: coverage, ranks, ordering and
  // farm-step lengths are all cheap to check here and expensive to learn later.
  const problem = boardIssue(board, snapshot);
  if (problem !== null) throw new Error(`board failed its own check: ${problem}`);

  // The screenshots are verified before the copy so a bad set stops the run
  // before any output lands, not halfway through it.
  const shots = verifyScreenshots(join(home, 'screenshots'));

  // 4. The two generated files. board.json is the object form ({"rows": [...]});
  // data.js is the model's own serialisation of the dashboard dataset.
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
  writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

  // 5. Static assets travel unchanged: the page and its pictures are the entry's
  // face, and the dossier below is computed from these exact copies.
  cpSync(join(home, 'dashboard'), join(outputDir, 'dashboard'), { recursive: true });
  cpSync(join(home, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

  // 6. Seal it. The caps beyond the text budget only refuse, never reshape, so
  // passing them all is both a self-check and a byte-exact dossier.
  const dossier = buildDossier(outputDir, {
    text_max_bytes: TEXT_CAP_BYTES,
    screenshots: { max: SHOT_COUNT_CAP, max_bytes: SHOT_BYTE_CAP },
    dashboard: { max_files: DASH_FILE_CAP, max_bytes: DASH_BYTE_CAP },
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  console.log(
    `token radar: ${board.length} rows (${radar.watchlist_size} watchlist, ${radar.early_size} early), ` +
      `${shots.length} screenshots, dossier ${Buffer.byteLength(dossier)} bytes -> ${outputDir}`,
  );
}

try {
  run();
} catch (err) {
  console.error(`token radar: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
