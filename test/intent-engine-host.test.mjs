import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

import { INTENT_ENGINE_PATH, INTENT_ENGINE_STATUS_PATH, installIntentEngine } from '../src/intent-engine.mjs';

const TOKEN = 'x'.repeat(32);
const INPUT = { issue: 'test', phase: 'start', goal: 'fix' };
const INTERNAL = { action: 'ANALYZE_FAILURE', execution_allowed: false, fallback_required: false,
  confidence: 0.9, predicted_success: 0.8, requires_approval: false,
  reason: 'must not expose internal metadata' };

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

const envFor = (port) => ({ COMPOSER_PLUS_INTENTENGINE: '1', INTENTENGINE_TOKEN: TOKEN,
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

test('forwards only structured fields via validated loopback and narrows response', async (t) => {
  const seen = [];
  const port = await ephemeral(t, async (incoming, res) => {
    const parts = [];
    for await (const chunk of incoming) parts.push(chunk);
    seen.push({ host: incoming.headers.host, auth: incoming.headers.authorization,
      path: incoming.url, method: incoming.method, payload: JSON.parse(Buffer.concat(parts)) });
    answer(res, seen.length === 1 ? INTERNAL : { ...INTERNAL, action: null, predicted_success: null, fallback_required: true });
  });
  const handle = bind(envFor(port));
  const r = await handle(req());
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await r.json(), { status: 'suggested', action: 'ANALYZE_FAILURE',
    confidence: 0.9, predictedSuccess: 0.8, requiresApproval: false });
  assert.deepEqual(seen[0], { host: '127.0.0.1:' + port, auth: 'Bearer ' + TOKEN, path: '/v1/predict-action',
    method: 'POST', payload: { state: { issue: 'test', phase: 'start' }, goal: 'fix', mode: 'guarded' } });
  assert.equal((await (await handle(req())).json()).status, 'abstained');
});

test('never follows redirect and rejects oversized, unsafe or invalid upstream outputs', async (t) => {
  let attempts = 0;
  const port = await ephemeral(t, (_request, res) => {
    attempts += 1;
    if (attempts === 1) { res.writeHead(307, { Location: '/never-follow' }); res.end(); }
    else if (attempts === 2) answer(res, { ...INTERNAL, other: 'x'.repeat(12000) });
    else if (attempts === 3) answer(res, { ...INTERNAL, execution_allowed: true });
    else if (attempts === 4) answer(res, { ...INTERNAL, confidence: '0.95' });
    else if (attempts === 5) answer(res, { ...INTERNAL, fallback_required: true });
    else answer(res, { ...INTERNAL, action: 'PROPOSE_COMPLETION' });
  });
  const handle = bind(envFor(port));
  for (let i = 0; i < 6; i++) {
    const result = await handle(req());
    assert.equal(result.status, 502);
    assert.deepEqual(await result.json(), { status: 'unavailable' });
    assert.equal(attempts, i + 1);
  }
});

test('single-flight guard, hard upstream deadline and recovery', async (t) => {
  let entered;
  const started = new Promise((resolve) => { entered = resolve; });
  let count = 0;
  const port = await ephemeral(t, (_request, res) => {
    count += 1;
    if (count === 1) { entered(); return; }
    answer(res, INTERNAL);
  });
  const handle = bind(envFor(port));
  const active = handle(req());
  await started;
  assert.equal((await handle(req())).status, 409);
  assert.equal((await active).status, 502);
  assert.equal((await handle(req())).status, 200);
  assert.equal(count, 2);
});
