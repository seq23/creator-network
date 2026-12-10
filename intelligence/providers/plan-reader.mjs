// The one way this repo asks a model: the model plan (boss-os src/shared/models/chains.json,
// her yes 4 Dec 2026) read through search-loop's free reader, $0 lanes only, first to last.
// No model id or provider lives here. Social posts are public bulk writing (kind 4); the QA
// audit is reading and sorting (kind 3).
//
// The workflows install the pinned reader with `npm ci` (engfix #13: never at runtime). Nothing
// answering is an Error named by the reader's stop (NO_FREE_MODEL, FREE_MODEL_KEY_MISSING,
// MODEL_PLAN_UNREADABLE, ...), never a default
// model; a reported cost throws the reader's PaidCostError.

export const KIND = { generation: 4, qa: 3 };
let readerModule = null;
export async function ensureReader({ importer = () => import('search-loop/free-reader') } = {}) {
  if (readerModule) return readerModule;
  try { readerModule = await importer(); return readerModule; } catch (e) {
    if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
    throw Object.assign(new Error('FREE_READER_NOT_INSTALLED: search-loop is not installed; the workflow runs npm ci first'), { code: 'FREE_READER_NOT_INSTALLED' });
  }
}

/** One read on the plan. Returns { text, lane, model, kind }; throws a named Error when nothing answered. */
export async function planChat({ kind, messages, maxTokens = 1500, temperature = 0.3, reader, read } = {}) {
  const freeRead = read || (await (reader ? reader() : ensureReader())).freeRead;
  const r = await freeRead({ kind, messages, maxTokens, temperature });
  if (!r?.ok) throw Object.assign(new Error(`${r?.stop || 'NO_FREE_MODEL'}: ${r?.reason || 'the plan reader returned no answer'}`), { code: r?.stop || 'NO_FREE_MODEL' });
  if (!String(r.text || '').trim()) throw Object.assign(new Error('GENERATION_EMPTY: the plan reader answered with no text'), { code: 'GENERATION_EMPTY' });
  return { text: r.text, lane: r.lane, model: r.model, kind: r.kind };
}
