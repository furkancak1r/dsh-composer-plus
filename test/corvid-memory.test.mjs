// Damon virtual memory (Host half) with a fake bridge: the same one-shot protocol as corvid-bridge.py, backed by a
// JSON list in the store dir, so the plumbing runs anywhere python3 does. Real CorvidKV is covered by
// test/browser-corvid-memory.mjs (manual, needs the corvidkv package).
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CORVID_MEMORY_PATH, installCorvidMemory } from '../index.js';

const root = mkdtempSync(join(tmpdir(), 'corvid-memory-test-'));

const fakeBridge = join(root, 'fake-bridge.py');
writeFileSync(fakeBridge, `
import json, os, sys
req = json.load(sys.stdin)
store = req["store"]
os.makedirs(store, exist_ok=True)
pages_file = os.path.join(store, "fake-pages.json")
pages = json.load(open(pages_file)) if os.path.exists(pages_file) else []
op = req.get("op")
if op == "ingest":
    lo = len(pages)
    pages += req.get("texts") or []
    json.dump(pages, open(pages_file, "w"))
    print(json.dumps({"ok": True, "from": lo, "to": len(pages)}))
elif op == "route":
    q = set((req.get("query") or "").lower().split())
    scored = []
    for i, t in enumerate(pages):
        words = set(t.lower().split())
        scored.append((len(q & words), i, t))
    scored.sort(key=lambda x: (-x[0], x[1]))
    hits = [{"page_num": i, "score": s, "text": t} for s, i, t in scored[: int(req.get("top_k") or 3)] if s > 0]
    print(json.dumps({"ok": True, "route_ms": 1, "pages": hits}, ensure_ascii=False))
elif op == "stats":
    print(json.dumps({"ok": True, "stats": {"l2_pages": len(pages)}}))
else:
    print(json.dumps({"error": "unknown op"}))
`);

// Fake dsh subprocess service: argv spawn with stdin data, bounded stdout, AbortSignal timeouts.
const fakeSubprocess = {
  resolveExecutable: async () => 'python3',
  spawn: ({ argv, stdio, signal, env }) => {
    const chunks = [];
    const done = new Promise((resolve) => {
      const child = spawn(argv[0], argv.slice(1), { env: { ...process.env, ...(env ?? {}) } });
      let out = ''; let err = '';
      child.stdout.on('data', (d) => { out += d; });
      child.stderr.on('data', (d) => { err += d; });
      if (signal) signal.addEventListener('abort', () => { try { child.kill(); } catch { /* already gone */ } }, { once: true });
      child.on('error', () => { chunks.push({ stdout: out, stderr: err }); resolve({ exitCode: 1 }); });
      child.on('close', (code) => { chunks.push({ stdout: out, stderr: err }); resolve({ exitCode: code ?? 1 }); });
      child.stdin.end(stdio?.stdin?.data ?? '');
    });
    return {
      done,
      collected: {
        stdout: { readFrom: () => ({ text: chunks.map((c) => c.stdout).join(''), lossy: false }) },
        stderr: { readFrom: () => ({ text: chunks.map((c) => c.stderr).join('') }) },
      },
    };
  },
};

function fakeCtx(events) {
  const routes = new Map(); const effects = []; const handlers = new Map(); const warnings = [];
  const ctx = {
    logger: { warn: (m) => warnings.push(m) },
    subprocess: fakeSubprocess,
    sessionQuery: { observeSession: async () => ({ events, inheritedEventCount: 0 }) },
    get: () => undefined,
    effect: (fn) => { const off = fn(); effects.push(off); return () => {}; },
    on: (name, fn) => { if (!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(fn); },
    connection: { fetch: { register: (x) => { routes.set(x.path, x); return () => routes.delete(x.path); } } },
  };
  return { ctx, routes, effects, handlers, warnings };
}

const call = async (routes, { body, method = 'POST' } = {}) => {
  const route = routes.get(CORVID_MEMORY_PATH);
  assert.ok(route, 'the corvid route is registered');
  const res = await route.fetch(new Request(`http://x${CORVID_MEMORY_PATH}`, method === 'POST' ? { method, body: JSON.stringify(body) } : undefined));
  return { status: res.status, body: await res.json().catch(() => ({})) };
};

const msg = (seq, type, text, extra = {}) => ({ seq, time: 1700000000000 + seq * 1000, type, data: { content: [{ type: 'text', text }], ...extra } });

try {
  const home = join(root, 'home');
  const events = [
    msg(1, 'user/message', 'Staging portu 5200, token salı 03:00 UTC doluyor', { source: { kind: 'user' } }),
    msg(2, 'assistant/message', 'Not ettim: staging 5200, token salı 03:00 UTC.'),
    msg(3, 'user/message', 'Task discipline: bu not motive edilmeli', { source: { kind: 'user' } }),
    msg(4, 'user/message', 'Gizli not', { source: { kind: 'composer-plus-status-suggest' } }),
    msg(5, 'assistant/message', 'Promes CI tarih testi padli format ile düzeltildi.'),
  ];
  const fake = fakeCtx(events);
  const assistant = { id: () => 'damon1', isAssistant: (a) => a?.id === 'damon1' };
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const handle = installCorvidMemory(fake.ctx, home, assistant, { dir, bridgePath: fakeBridge });
  await new Promise((r) => setTimeout(r, 50));
  let r = await call(fake.routes, { method: 'GET' });
  assert.deepEqual({ on: r.body.on, available: r.body.available }, { on: false, available: false }, 'off by default, nothing loaded');
  assert.equal(existsSync(join(dir, 'corvid')), false, 'off: no store opened');

  // The pre-step hook exists but does nothing while off.
  const preStep = async (messages) => {
    let out = { kind: 'enter', messages };
    for (const fn of fake.handlers.get('agent/pre-step') ?? []) out = await fn({ agent: { id: 'damon1' } }, async () => out);
    return out;
  };
  const userMsg = (id, text) => ({ id, role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } });
  const q1 = [userMsg('m9', 'staging token ne zaman doluyordu?')];
  assert.deepEqual((await preStep(q1)).messages, q1, 'off: the turn is untouched');

  // Switch on: the status route answers, the catch-up ingest indexes the seeded chat.
  r = await call(fake.routes, { body: { on: true } });
  assert.equal(r.body.on, true);
  const until = async (fn, what, ms = 30000) => { const end = Date.now() + ms; for (;;) { if (await fn()) return; if (Date.now() > end) throw new Error(`timed out: ${what}`); await new Promise((x) => setTimeout(x, 100)); } };
  await until(async () => (await call(fake.routes, { method: 'GET' })).body.pages > 0, 'the catch-up ingest');
  r = await call(fake.routes, { method: 'GET' });
  assert.equal(r.body.available, true, 'the bridge answered');
  assert.equal(r.body.pages, 3, 'user + two assistant pages; the guard and hidden notes are skipped');
  const savedPages = JSON.parse(readFileSync(join(dir, 'corvid', 'fake-pages.json'), 'utf8'));
  assert.ok(savedPages.some((t) => t.includes('5200')), 'the staging fact is indexed');

  // The turn injection: the fact rides along as one hidden note right after the user's message.
  const asked = await preStep(q1);
  const note = asked.messages.find((m) => m?.source?.kind === 'composer-plus-corvid-memory');
  assert.ok(note, 'the relevant passage is injected');
  assert.match(note.content[0].text, /5200/, 'the note carries the fact');
  assert.equal(asked.messages.indexOf(note), 1, 'the note sits after the user message');
  const again = await preStep(q1);
  assert.equal(again.messages.filter((m) => m?.source?.kind === 'composer-plus-corvid-memory').length, 0, 'the same question is not injected twice in a row');

  // ingestNow is accepted and harmless when caught up.
  r = await call(fake.routes, { body: { action: 'ingestNow' } });
  assert.equal(r.status, 200);
  await new Promise((x) => setTimeout(x, 300));
  assert.equal((await call(fake.routes, { method: 'GET' })).body.pages, 3, 'a second ingest adds nothing');

  // Switch off: the hook goes quiet again.
  await call(fake.routes, { body: { on: false } });
  const off = await preStep([userMsg('m10', 'staging token ne zaman doluyordu?')]);
  assert.equal(off.messages.some((m) => m?.source?.kind === 'composer-plus-corvid-memory'), false, 'off: no injection');
  assert.equal((await call(fake.routes, { method: 'GET' })).body.on, false);
  fake.effects.forEach((off) => off?.());

  // A broken bridge: unavailable is reported, the turn still proceeds untouched.
  const broken = fakeCtx(events);
  const bad = installCorvidMemory(broken.ctx, home, assistant, { dir: join(root, 'badhome', 'storages', 'dsh-composer-plus'), bridgePath: join(root, 'missing-bridge.py') });
  await new Promise((x) => setTimeout(x, 50));
  await call(broken.routes, { body: { on: true } });
  await new Promise((x) => setTimeout(x, 1500));
  const badStatus = (await call(broken.routes, { method: 'GET' })).body;
  assert.equal(badStatus.available, false, 'a missing bridge reports unavailable');
  assert.ok(typeof badStatus.lastError === 'string' && badStatus.lastError !== '', 'with the reason');
  let bout = { kind: 'enter', messages: q1 };
  for (const fn of broken.handlers.get('agent/pre-step') ?? []) bout = await fn({ agent: { id: 'damon1' } }, async () => bout);
  assert.deepEqual(bout.messages, q1, 'a failed route leaves the turn untouched');
  broken.effects.forEach((off) => off?.());
  assert.ok(handle.isOn() === false, 'the first handle stayed off');
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log('corvid-memory: ok');
