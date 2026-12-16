import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

import { INTENT_ENGINE_PATH, INTENT_ENGINE_STATUS_PATH, installIntentEngine } from '../src/intent-engine.mjs';

const TOKEN = 'x'.repeat(32);
const INPUT = { issue: 'test', phase: 'start', goal: 'fix' };
function bind(env) {
  const routes = new Map();
  installIntentEngine({ connection: { fetch: { register: (route) => {
    assert.equal(route.path, route.methods[0] === 'GET' ? INTENT_ENGINE_STATUS_PATH : INTENT_ENGINE_PATH);
    assert.equal(route.methods.length, 1);
    routes.set(route.methods[0], route);
  } } } }, env);
  assert.equal(routes.get('GET').requestBody, 'buffered');
  assert.equal(routes.get('POST').requestBody, 'streaming');
  return (request) => routes.get(request.method).fetch(request);
}

async function ephemeral(t, callback) {
  const server = createServer(callback);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return server.address().port;
}

const envFor = (port) => ({ COMPOSER_PLUS_INTENTENGINE: '1', INTENTENGINE_PREVIEW_TOKEN: TOKEN,
  COMPOSER_PLUS_INTENTENGINE_PORT: String(port) });

const req = (payload = INPUT, contentType = 'application/json') =>
  new Request('http://127.0.0.1' + INTENT_ENGINE_PATH, {
    method: 'POST', headers: { 'Content-Type': contentType }, body: JSON.stringify(payload),
  });
const get = () => new Request('http://127.0.0.1' + INTENT_ENGINE_STATUS_PATH);
const answer = (res, data) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
};

test('disabled, invalid port and malformed calls do not contact IntentEngine', async (t) => {
  let calls = 0;
  const port = await ephemeral(t, (_request, res) => { calls += 1; res.end(); });
  const disabled = bind({ ...envFor(port), COMPOSER_PLUS_INTENTENGINE: '0' });
  assert.deepEqual(await (await disabled(get())).json(), { enabled: false });
  const denied = await disabled(req());
  assert.equal(denied.status, 503);
  assert.deepEqual(await denied.json(), { status: 'disabled' });
  const badPort = bind({ ...envFor(port), COMPOSER_PLUS_INTENTENGINE_PORT: port + '\n' });
  assert.deepEqual(await (await badPort(get())).json(), { enabled: false });
  const enabled = bind(envFor(port));
  assert.deepEqual(await (await enabled(get())).json(), { enabled: true });
  for (const payload of [{ ...INPUT, chat: 'must not forward' }, { ...INPUT, phase: 'untrusted' },
    'x'.repeat(2000)]) {
    assert.equal((await enabled(req(payload))).status, 400);
  }
  assert.equal((await enabled(req(INPUT, 'text/plain'))).status, 400);
  assert.equal(calls, 0);
});

const MODEL = 'a'.repeat(64), POLICY = 'b'.repeat(64);
const GET = ['/v1/capabilities', '/v1/health', '/v1/model/status'];
const POST = ['/v1/explain', '/v1/predict-action'];
const CAPABILITIES = {
  contract_version: 1, recommendation_protocol: {
    id: 'intentengine.recommendation-only', major: 1, minor: 1, preview_mode: 'guarded',
  },
  scope: 'preview', batch_assisted: false, execution_enabled: false, request_correlation: true,
  limits: { body_bytes: 65536 }, routes: { GET, POST },
  explanation_schema: {
    version: 1, execution_allowed: false,
    reasons: ['local', 'out_of_distribution', 'insufficient_support', 'out_of_profile',
      'no_permission', 'low_confidence', 'operational_guidance', 'operational_abstention'],
    signals: ['approval', 'dependency', 'budget', 'context'],
    blockers: ['approval', 'dependency', 'budget', 'context', 'terminal_phase', 'no_allowed_action', 'model_support'],
  },
};
const STATUS = { model_version: MODEL, policy_sha256: POLICY, assisted: false, execution_enabled: false };
const P = { action: 'ANALYZE_FAILURE', mode: 'guarded', model_version: MODEL, reason: 'local',
  confidence: 0.9, predicted_success: 0.8, requires_approval: false, execution_allowed: false,
  fallback_required: false, advisor_calls: 0, llm_calls: 0, input_tokens: 0, output_tokens: 0,
  candidates: ['ANALYZE_FAILURE'], additional_detail: 'private' };
const X = { reason: 'local', schema_version: 1, policy_sha256: POLICY, supported_family: true,
  eligible_count: 17, operational_guidance: false, active_blockers: [], policy_signal: null,
  model_scored: true, execution_allowed: false };
const valid = { prediction: P, explanation: X };
const expected = { status: 'suggested', action: 'ANALYZE_FAILURE',
  confidence: 0.9, predictedSuccess: 0.8, requiresApproval: false, guidance: false };

async function listener(t, alter = () => {}) {
  const seen = [];
  const port = await ephemeral(t, async (incoming, res) => {
    const chunks = [];
    for await (const part of incoming) chunks.push(part);
    const id = incoming.headers['x-intentengine-request-id'];
    const step = ['/v1/capabilities', '/v1/model/status', '/v1/explain'].indexOf(incoming.url);
    seen.push({ method: incoming.method, url: incoming.url, host: incoming.headers.host,
      auth: incoming.headers.authorization, id, payload: chunks.length ? JSON.parse(Buffer.concat(chunks)) : null });
    res.setHeader('X-IntentEngine-Request-ID', id ?? 'missing');
    const data = structuredClone([CAPABILITIES, STATUS, valid][step]);
    if (alter(step, data, res, seen.length) !== false) answer(res, data);
  });
  return { port, seen, handle: bind(envFor(port)) };
}

test('Host accepts only the separate preview credential and validated pins, without ever probing on status', async (t) => {
  const { port, seen } = await listener(t);
  for (const changes of [
    { INTENTENGINE_PREVIEW_TOKEN: undefined, INTENTENGINE_TOKEN: TOKEN },
    { INTENTENGINE_TOKEN: 'y'.repeat(32) }, { INTENTENGINE_PREVIEW_TOKEN: TOKEN + '\n' },
    { INTENTENGINE_PREVIEW_TOKEN: 'short' }, { COMPOSER_PLUS_INTENTENGINE_MODEL_SHA256: '0' },
    { COMPOSER_PLUS_INTENTENGINE_POLICY_SHA256: POLICY + '\n' }, { COMPOSER_PLUS_INTENTENGINE_PORT: '65536' },
  ]) {
    const api = bind({ ...envFor(port), ...changes });
    assert.deepEqual(await (await api(get())).json(), { enabled: false });
    assert.equal((await api(req())).status, 503);
  }
  const api = bind(envFor(port));
  assert.deepEqual(await (await api(get())).json(), { enabled: true });
  for (const scenario of [null, 'other', 'approval_pending', true, {}]) {
    assert.equal((await api(req({ ...INPUT, scenario }))).status, 400);
  }
  for (const body of ['{"issue":"test","phase":"start","goal":"fix","\\u0067oal":"verify"}',
    '{"issue":"test","phase":"start","goal":"fix","mode":"assisted"}', '[]', '{"issue":1e600}']) {
    const r = await api(new Request('http://127.0.0.1' + INTENT_ENGINE_PATH, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    }));
    assert.equal(r.status, 400);
  }
  assert.equal(seen.length, 0);
});

test('click negotiates once, pins identity and sends only selected enums over three correlated local calls', async (t) => {
  const { port, seen } = await listener(t);
  const handle = bind({ ...envFor(port), COMPOSER_PLUS_INTENTENGINE_MODEL_SHA256: MODEL,
    COMPOSER_PLUS_INTENTENGINE_POLICY_SHA256: POLICY });
  const result = await handle(req());
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await result.json(), expected);
  assert.deepEqual(seen.map(({ method, url, payload }) => [method, url, payload]), [
    ['GET', '/v1/capabilities', null], ['GET', '/v1/model/status', null], ['POST', '/v1/explain',
      { state: { issue: 'test', phase: 'start' }, goal: 'fix', mode: 'guarded' }],
  ]);
  for (const row of seen) {
    assert.equal(row.host, '127.0.0.1:' + port);
    assert.equal(row.auth, 'Bearer ' + TOKEN);
    assert.match(row.id, /^[0-9a-f]{32}$/);
  }
  assert.equal(new Set(seen.map((s) => s.id)).size, 3);
  assert.deepEqual(await (await handle(req())).json(), expected);
  assert.equal(new Set(seen.map((s) => s.id)).size, 6);
});

test('no payload is sent under broader, stale, uncorrelated or incompatible offers', async (t) => {
  let change;
  const { port, seen, handle } = await listener(t, (step, data, res) => change(step, data, res));
  for (const [stage, mutator] of [
    [0, (d) => { d.scope = 'listener'; }], [0, (d) => { d.execution_enabled = 0; }],
    [0, (d) => { d.recommendation_protocol.minor = 0; }], [0, (d) => { delete d.recommendation_protocol; }],
    [0, (d) => { d.routes.POST.push('/other'); }], [0, (d) => { d.limits.body_bytes = 1; }],
    [0, (d) => { d.explanation_schema.blockers.pop(); }], [0, (d) => { d.request_correlation = false; }],
    [0, (_d, r) => { r.removeHeader('X-IntentEngine-Request-ID'); }],
    [1, (_d, r) => { r.setHeader('X-IntentEngine-Request-ID', 'stale'); }],
    [1, (d) => { d.assisted = true; }], [1, (d) => { d.execution_enabled = true; }],
    [1, (d) => { d.policy_sha256 = '#'; }], [1, (d) => { d.model_version = 'old'; }],
  ]) {
    const before = seen.length;
    change = (step, d, res) => { if (step === stage) mutator(d, res); };
    const r = await handle(req());
    assert.equal(r.status, 502);
    assert.deepEqual(await r.json(), { status: 'incompatible' });
    assert.equal(seen.length - before, stage + 1);
  }
  change = () => {};
  for (const key of ['MODEL', 'POLICY']) {
    const api = bind({ ...envFor(port), ['COMPOSER_PLUS_INTENTENGINE_' + key + '_SHA256']: '0'.repeat(64) });
    assert.deepEqual(await (await api(req())).json(), { status: 'incompatible' });
  }
  assert.ok(seen.every((s) => s.method === 'GET'));
});

test('rejects malformed or inconsistent explanations, candidate masks and identity changes', async (t) => {
  let mutation;
  const { handle } = await listener(t, (step, d) => {
    if (step === 2) mutation(d.prediction, d.explanation);
  });
  for (const [field, val] of Object.entries({
    confidence: '0.95', predicted_success: null, execution_allowed: 0, fallback_required: true,
    model_version: POLICY, mode: 'assisted', llm_calls: 1, input_tokens: false,
    advisor_calls: 2, requires_approval: true, action: 'RUN_TEST', candidates: ['ANALYZE_FAILURE', 'ANALYZE_FAILURE'],
  })) {
    mutation = (p) => { p[field] = val; };
    assert.deepEqual(await (await handle(req())).json(), { status: 'incompatible' }, field);
  }
  for (const [field, val] of Object.entries({
    schema_version: true, policy_sha256: MODEL, reason: 'unknown', supported_family: false,
    eligible_count: 18, active_blockers: ['unknown'], policy_signal: 'approval',
    operational_guidance: true, model_scored: false, execution_allowed: true,
  })) {
    mutation = (_, x) => { x[field] = val; };
    assert.deepEqual(await (await handle(req())).json(), { status: 'incompatible' }, field);
  }
  for (const action of ['DELEGATE_TASK', 'VERIFY_RESULT', 'PROPOSE_COMPLETION']) {
    mutation = (p) => { Object.assign(p, { action, candidates: [action], requires_approval: action !== 'VERIFY_RESULT' }); };
    assert.deepEqual(await (await handle(req())).json(), { status: 'incompatible' });
  }
  mutation = () => {};
  assert.deepEqual(await (await handle(req({ ...INPUT, phase: 'resolved' }))).json(), { status: 'incompatible' });
});

test('predefined scenarios send synthetic state only; policy confidence stays absent', async (t) => {
  let guidance;
  const { seen, handle } = await listener(t, (step, d) => {
    if (step !== 2) return;
    const [signal, , action, eligible] = guidance;
    Object.assign(d.prediction, { action, candidates: [action], confidence: null,
      requires_approval: signal === 'approval', reason: 'operational_guidance' });
    Object.assign(d.explanation, { active_blockers: [signal], policy_signal: signal, operational_guidance: true,
      reason: 'operational_guidance', eligible_count: eligible, model_scored: false });
  });
  for (guidance of [['approval', { approval_pending: true }, 'REQUEST_USER_INPUT', 2],
    ['dependency', { dependency_ready: false }, 'WAIT_FOR_DEPENDENCY', 3],
    ['budget', { budget: 4 }, 'MARK_BLOCKED', 3], ['context', { context_pct: 95 }, 'COMPACT_CONTEXT', 4]]) {
    const [scenario, state, action] = guidance;
    const response = await handle(req({ ...INPUT, scenario }));
    assert.deepEqual(await response.json(), { ...expected, confidence: null, action, guidance: true,
      requiresApproval: scenario === 'approval' });
    assert.deepEqual(seen.at(-1).payload, { state: { issue: 'test', phase: 'start', ...state }, goal: 'fix', mode: 'guarded' });
  }
});

test('abstention never exposes raw confidence, internal fields, or the engine summary', async (t) => {
  const { handle } = await listener(t, (step, d) => {
    if (step !== 2) return;
    Object.assign(d.prediction, { reason: 'out_of_distribution', action: null, candidates: [],
      fallback_required: true, confidence: 0, predicted_success: null });
    Object.assign(d.explanation, { reason: 'out_of_distribution', supported_family: false,
      eligible_count: 0, model_scored: false, active_blockers: ['no_allowed_action', 'model_support'] });
  });
  const r = await handle(req({ ...INPUT, issue: 'unknown' }));
  assert.deepEqual(await r.json(), { status: 'abstained', reason: 'unsupported' });
});

test('malformed envelopes, redirect, quota and body bounds fail closed with no automatic retry', async (t) => {
  let n = 0;
  const { seen, handle } = await listener(t, (_step, _data, res) => {
    n++;
    if (n === 1) { res.writeHead(307, { Location: '/never-follow' }); res.end(); }
    else if (n === 2) { res.writeHead(429); res.end('private arbitrary error'); }
    else if (n === 3) answer(res, { other: 'x'.repeat(12000) });
    else if (n === 4) { res.setHeader('Content-Type', 'application/json'); res.end('{"a":"value","a":false}'); }
    else if (n === 5) { res.setHeader('Content-Type', 'application/json'); res.write('{}'); res.end(); }
    else { res.setHeader('Content-Type', 'application/json'); res.end(Buffer.from([0xff])); }
    return false;
  });
  for (const status of ['unavailable', 'limited', 'incompatible', 'incompatible', 'incompatible', 'incompatible']) {
    const result = await handle(req());
    assert.equal(result.status, status === 'limited' ? 429 : 502);
    assert.deepEqual(await result.json(), { status });
  }
  assert.equal(seen.length, 6);
});

test('single-flight guard, shared upstream deadline, explicit abort and recovery', async (t) => {
  let entered;
  const started = new Promise((resolve) => { entered = resolve; });
  const { handle, seen } = await listener(t, (_step, _data, _res, count) => {
    if (count === 1) { entered(); return false; }
  });
  const active = handle(req());
  await started;
  assert.equal((await handle(req())).status, 409);
  assert.equal((await active).status, 502);
  const controller = new AbortController();
  controller.abort();
  assert.equal((await handle(new Request(req(), { signal: controller.signal }))).status, 400);
  assert.equal((await handle(req())).status, 200);
  assert.equal(seen.length, 4);
});
