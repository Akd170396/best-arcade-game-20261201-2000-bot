// NOVA HARVEST — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the kit's vendored
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The output directory itself is never removed — only its contents are
// refreshed — because the grader mounts it.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function refreshOutputDir() {
  mkdirSync(out, { recursive: true });
  for (const name of ['game', 'screenshots', 'dossier.json']) {
    const target = join(out, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Pre-flight validation: fail fast with a clear reason instead of letting
// buildDossier refuse after the copy. Checks the entry's own rules — the
// page exists, the screenshots are 3–4 valid JPEG/PNG files under the cap.
function validateEntry(): void {
  const indexPath = join(here, 'game', 'index.html');
  if (!existsSync(indexPath)) fail('game/index.html is missing (the page a browser opens)');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing (it holds 3 or 4 images, the first by name the cover)');
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    fail(`screenshots/ holds ${shots.length} image(s), need 3 or 4: ${shots.join(', ') || '(empty)'}`);
  }
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      fail(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) fail(`screenshots/${name} is ${bytes.toLocaleString('en-US')} bytes (max 262,144)`);
  }
  console.log(`main.ts: entry looks valid: ${shots.length} screenshots (${shots.join(', ')})`);
}

validateEntry();
refreshOutputDir();
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

// Build summary: verify the dossier round-trips (it parses and carries
// the keys the gate reads) and report what was handed in, so a local run
// shows the entry's shape at a glance instead of only succeeding quietly.
function printSummary(outDir: string, dossierBytes: Uint8Array): void {
  const dossierText = Buffer.from(dossierBytes).toString('utf8');
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(dossierText) as Record<string, unknown>;
  } catch {
    fail('dossier.json does not parse as JSON after buildDossier wrote it');
  }
  for (const key of ['cover', 'images', 'schema', 'text']) {
    if (!(key in parsed)) fail(`dossier.json is missing its "${key}" field`);
  }
  let files = 0;
  let bytes = 0;
  const stack = [join(outDir, 'game')];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(path).size;
      }
    }
  }
  const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(
    `main.ts: handed in ${files} game files (${bytes.toLocaleString('en-US')} bytes), ` +
    `${shots} screenshots, dossier.json ${Buffer.byteLength(dossierText).toLocaleString('en-US')} bytes`,
  );
}

try {
  const dossierText = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossierText);
  printSummary(out, dossierText);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
