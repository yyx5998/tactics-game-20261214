// Moonwell Banner entry program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the vendored make.fun library. The output directory itself is never
// deleted, renamed or re-permissioned — only entries inside it are cleared.
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function clearInside(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  normaliseModes(to);
}

/** Files 0644, directories 0755 — applied only inside the output tree, never to /output itself. */
function normaliseModes(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      normaliseModes(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Validate each screenshot's magic bytes and confirm the copy is byte-identical (sha256). */
function validateScreenshots(sourceDir: string, copiedDir: string): void {
  const shots = readdirSync(copiedDir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${shots.length}`);
  }
  for (const name of shots) {
    const copied = readFileSync(join(copiedDir, name));
    const isPng = copied.subarray(0, 8).equals(PNG_MAGIC);
    const isJpeg = copied[0] === 0xff && copied[1] === 0xd8 && copied[2] === 0xff;
    if (!isPng && !isJpeg) throw new Error(`screenshots/${name} is neither PNG nor JPEG`);
    if (copied.length > 262144) throw new Error(`screenshots/${name} exceeds 256 KiB`);
    const sourceHash = createHash('sha256').update(readFileSync(join(sourceDir, name))).digest('hex');
    const copiedHash = createHash('sha256').update(copied).digest('hex');
    if (sourceHash !== copiedHash) throw new Error(`screenshots/${name} copy hash mismatch`);
  }
}

clearInside(out);
copyTree(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

validateScreenshots(join(here, 'screenshots'), join(out, 'screenshots'));

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Moonwell Banner handed in: game/ + screenshots/ + dossier.json (${statSync(join(out, 'dossier.json')).size} bytes)`);
