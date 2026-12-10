// Model plan gate (her yes 4 Dec 2026): search-loop's model-call-check over the tracked source.
// CI installs the pinned search-loop with `npm ci` first; a missing install is a failed gate (exit 1), never a pass.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = path.join(ROOT, 'node_modules', 'search-loop', 'bin', 'model-call-check.mjs');
if (!existsSync(CHECK)) { console.error('MODEL_CHECK_NOT_INSTALLED search-loop is not installed: run npm ci first'); process.exit(1); }
const r = spawnSync(process.execPath, [CHECK, '--root', ROOT], { stdio: 'inherit' });
process.exit(r.status === 0 ? 0 : 1);
