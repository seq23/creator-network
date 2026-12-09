// Model plan gate (her yes 4 Dec 2026): search-loop's model-call-check over the tracked source.
// CI runs `npm test` with no install step, so the pinned search-loop is installed first; an install
// that fails is a failed gate (exit 1), never a pass.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { installReader } from '../intelligence/providers/plan-reader.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = path.join(ROOT, 'node_modules', 'search-loop', 'bin', 'model-call-check.mjs');
if (!existsSync(CHECK)) {
  const why = installReader({ root: ROOT });
  if (why || !existsSync(CHECK)) { console.error(`MODEL_CHECK_NOT_INSTALLED ${why || 'npm ci ran but model-call-check.mjs is still missing'}`); process.exit(1); }
}
const r = spawnSync(process.execPath, [CHECK, '--root', ROOT], { stdio: 'inherit' });
process.exit(r.status === 0 ? 0 : 1);
