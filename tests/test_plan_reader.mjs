// The daily job asks models only through the model plan (boss-os chains.json via search-loop's free reader).
import assert from 'node:assert/strict';
import { planChat, ensureReader, KIND } from '../intelligence/providers/plan-reader.mjs';
import { makeStepFactory } from '../runtime/lib/step-factory.mjs';

let failed = 0;
async function ok(name, fn) { try { await fn(); console.log(`ok ${name}`); } catch (e) { failed++; console.error(`FAIL ${name}: ${e.stack || e}`); } }

await ok('kinds: social posts are public bulk (4), the QA audit is reading (3)', () => { assert.equal(KIND.generation, 4); assert.equal(KIND.qa, 3); });

await ok('an answer carries the lane and model the plan used', async () => {
  const seen = [];
  const r = await planChat({ kind: 4, messages: [{ role: 'user', content: 'hi' }], read: async (a) => { seen.push(a); return { ok: true, text: 'answer', lane: 'openrouter_free', model: 'some/model:free', kind: '4' }; } });
  assert.equal(seen[0].kind, 4); assert.equal(r.text, 'answer'); assert.equal(r.lane, 'openrouter_free'); assert.equal(r.model, 'some/model:free');
});

for (const stop of ['NO_FREE_MODEL', 'FREE_MODEL_KEY_MISSING', 'MODEL_PLAN_UNREADABLE']) {
  await ok(`an outage (${stop}) is a named refusal, never an answer`, async () => {
    await assert.rejects(planChat({ kind: 4, messages: [{ role: 'user', content: 'hi' }], read: async () => ({ ok: false, stop, reason: 'every lane out' }) }), (e) => e.code === stop);
  });
}

await ok('an empty answer is refused', async () => {
  await assert.rejects(planChat({ kind: 3, messages: [{ role: 'user', content: 'hi' }], read: async () => ({ ok: true, text: '  ', lane: 'gemini_free', model: 'm' }) }), (e) => e.code === 'GENERATION_EMPTY');
});

await ok('a reported cost from the reader is thrown, never swallowed', async () => {
  class PaidCostError extends Error {}
  await assert.rejects(planChat({ kind: 4, messages: [{ role: 'user', content: 'hi' }], read: async () => { throw new PaidCostError('cost 0.001'); } }), PaidCostError);
});

await ok('a reader that cannot be installed is FREE_READER_NOT_INSTALLED', async () => {
  const missing = async () => { throw Object.assign(new Error('nope'), { code: 'ERR_MODULE_NOT_FOUND' }); };
  await assert.rejects(ensureReader({ importer: missing, install: () => 'npm ci exited 1' }), (e) => e.code === 'FREE_READER_NOT_INSTALLED');
});

await ok('the pinned reader loads from node_modules (the real path, no network)', async () => {
  const m = await ensureReader({ install: () => 'install must not run when the reader is present' });
  assert.equal(typeof m.freeRead, 'function');
});

// The real step factory: INTELLIGENCE and QA go through the plan and their receipts name the lane.
function harness(chat) {
  const receipts = [];
  const stateClient = { get: async (_k, d) => d, put: async () => {}, health: async () => {}, receipt: async (r) => receipts.push(r) };
  const steps = makeStepFactory({ stateClient, runId: 'TEST', chat })({ creator_id: 'marcus_vale' });
  return { steps, receipts };
}
function echoAssignment(messages) {
  const m = messages[0].content.match(/Assigned experiment (\{.*?\})\. Return/);
  const x = JSON.parse(m[1]);
  return JSON.stringify({ experiment_id: x.id, icp_id: x.icp_id || x.icp, hook_family: x.hook_family, format: x.format, text: 'TEST post', caption: 'TEST', desired_mode: 'EDITED_SOCIAL' });
}

await ok('step factory: INTELLIGENCE asks kind 4 and QA kind 3, receipts name the lane', async () => {
  const kinds = [];
  const chat = async ({ kind, messages }) => { kinds.push(kind); return { text: kind === 4 ? echoAssignment(messages) : '{"unsupportedClaims":false,"personaViolation":false,"duplicationRisk":0}', lane: 'gemini_free', model: 'plan-model', kind: String(kind) }; };
  const { steps, receipts } = harness(chat);
  await steps.PRECHECK(); await steps.INTELLIGENCE(); await steps.QA();
  assert.deepEqual(kinds, [4, 3]);
  const intel = receipts.find((r) => r.step === 'INTELLIGENCE');
  assert.equal(intel.status, 'PASS'); assert.equal(intel.detail.lane, 'gemini_free'); assert.equal(intel.detail.plan_kind, '4');
  assert.equal(receipts.find((r) => r.step === 'QA').detail.lane, 'gemini_free');
});

await ok('step factory: a plan outage stops INTELLIGENCE with no PASS receipt', async () => {
  const { steps, receipts } = harness(async () => { throw Object.assign(new Error('NO_FREE_MODEL: every lane out'), { code: 'NO_FREE_MODEL' }); });
  await steps.PRECHECK();
  await assert.rejects(steps.INTELLIGENCE(), /NO_FREE_MODEL/);
  assert.equal(receipts.some((r) => r.step === 'INTELLIGENCE'), false);
});

if (failed) { console.error(`${failed} failed`); process.exit(1); }
