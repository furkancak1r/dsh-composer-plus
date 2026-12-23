// Damon virtual memory (Host half) with a fake bridge: the same one-shot protocol as corvid-bridge.py, backed by a
// JSON list in the store dir, so the plumbing runs anywhere python3 does. Real CorvidKV is covered by
// test/browser-corvid-memory.mjs (manual, needs the corvidkv package). Default (owner, 2026-12-23): on when
// corvid-switch.json is missing; a saved {"on": false} stays off and starts nothing.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CORVID_MEMORY_PATH, installCorvidMemory } from '../index.js';

const root = mkdtempSync(join(tmpdir(), 'corvid-memory-test-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 15000) => { const end = Date.now() + ms; for (;;) { if (await fn()) return; if (Date.now() > end) throw new Error(`timed out: ${what}`); await sleep(50); } };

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
// `spawns` counts every spawn and records the argv and whether cwd exists when it starts.
let spawns = [];
const fakeSubprocess = {
  resolveExecutable: async () => 'python3',
  spawn: ({ argv, stdio, signal, env, cwd }) => {
    spawns.push({ argv, cwdExists: cwd === undefined ? undefined : existsSync(cwd) });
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

function fakeCtx(events, { subprocess = fakeSubprocess } = {}) {
  const routes = new Map(); const effects = []; const handlers = new Map(); const warnings = [];
  const ctx = {
    logger: { warn: (m) => warnings.push(m) },
    subprocess,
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
  // 1. A saved off choice: every old scenario starts from an off switch, and nothing starts or is written.
  const fake = fakeCtx(events);
  const assistant = { id: () => 'damon1', isAssistant: (a) => a?.id === 'damon1' };
  const dir = join(home, 'storages', 'dsh-composer-plus');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'corvid-switch.json'), JSON.stringify({ on: false }));
  const before = spawns.length;
  const handle = installCorvidMemory(fake.ctx, home, assistant, { dir, bridgePath: fakeBridge });
  await sleep(100);
  let r = await call(fake.routes, { method: 'GET' });
  assert.deepEqual({ on: r.body.on, available: r.body.available }, { on: false, available: false }, 'saved off: nothing loaded');
  assert.equal(spawns.length, before, 'saved off: no bridge started');
  assert.equal(existsSync(join(dir, 'corvid')), false, 'saved off: no store opened');
  for (let i = 0; i < 3; i++) await handle.ingestNow();
  await sleep(100);
  assert.equal(spawns.length, before, 'saved off: ingestNow spawns nothing');
  assert.equal(handle.isOn(), false, 'saved off: isOn is false');

  // The pre-step hook exists but does nothing while off.
  const preStep = async (messages) => {
    let out = { kind: 'enter', messages };
    for (const fn of fake.handlers.get('agent/pre-step') ?? []) out = await fn({ agent: { id: 'damon1' } }, async () => out);
    return out;
  };
  const userMsg = (id, text) => ({ id, role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } });
  const q1 = [userMsg('m9', 'staging token ne zaman doluyordu?')];
  assert.deepEqual((await preStep(q1)).messages, q1, 'off: the turn is untouched');
  const offTurn = await preStep(q1);
  assert.equal(offTurn.messages.length, 1, 'off: no note and no bridge call for the turn');
  assert.equal(spawns.length, before, 'off: the pre-step hook spawns nothing');

  // Switch on: the status route answers, the catch-up ingest indexes the seeded chat.
  r = await call(fake.routes, { body: { on: true } });
  assert.equal(r.body.on, true);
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
  await sleep(300);
  assert.equal((await call(fake.routes, { method: 'GET' })).body.pages, 3, 'a second ingest adds nothing');

  // Switch off: the hook goes quiet again.
  await call(fake.routes, { body: { on: false } });
  const off = await preStep([userMsg('m10', 'staging token ne zaman doluyordu?')]);
  assert.equal(off.messages.some((m) => m?.source?.kind === 'composer-plus-corvid-memory'), false, 'off: no injection');
  assert.equal((await call(fake.routes, { method: 'GET' })).body.on, false);
  fake.effects.forEach((off) => off?.());

  // 2. No file: on by itself, indexes, and creates the data dir in a brand-new home.
  {
    const freshHome = join(root, 'fresh-home');
    const freshDir = join(freshHome, 'storages', 'dsh-composer-plus');
    assert.equal(existsSync(freshHome), false, 'the home does not exist yet');
    const fresh = fakeCtx(events);
    const start = spawns.length;
    // Only GET: a POST {on: true} here would switch it on and hide a wrong default.
    const h = installCorvidMemory(fresh.ctx, freshHome, assistant, { bridgePath: fakeBridge });
    await until(async () => (await call(fresh.routes, { method: 'GET' })).body.pages > 0, 'default on: the catch-up ingest');
    const status = (await call(fresh.routes, { method: 'GET' })).body;
    assert.equal(status.on, true, 'no file: on');
    assert.equal(status.available, true, 'no file: the bridge answered');
    assert.deepEqual(fresh.warnings, [], 'no file: no log line');
    assert.ok(spawns.length > start, 'no file: the bridge was asked');
    assert.ok(spawns.slice(start).every((s) => s.cwdExists === true), 'the data dir exists before the bridge starts');
    assert.ok(existsSync(freshDir), 'the data dir was created for a new home');
    assert.equal(h.isOn(), true, 'no file: isOn is true');
    fresh.effects.forEach((off) => off?.());
  }

  // 2b. A damaged settings file reads as off (the lost choice can be an off): nothing starts, and the file stays as it is.
  {
    const damagedHome = join(root, 'damaged-home');
    const damagedDir = join(damagedHome, 'storages', 'dsh-composer-plus');
    mkdirSync(damagedDir, { recursive: true });
    writeFileSync(join(damagedDir, 'corvid-switch.json'), '{broken');
    const damaged = fakeCtx(events);
    const start = spawns.length;
    const h = installCorvidMemory(damaged.ctx, damagedHome, assistant, { dir: damagedDir, bridgePath: fakeBridge });
    assert.equal((await call(damaged.routes, { method: 'GET' })).body.on, false, 'damaged file: off');
    await h.ingestNow();
    await sleep(100);
    assert.equal(h.isOn(), false, 'damaged file: isOn is false');
    assert.equal(spawns.length, start, 'damaged file: no bridge started');
    assert.equal(readFileSync(join(damagedDir, 'corvid-switch.json'), 'utf8'), '{broken', 'damaged file: not replaced');
    damaged.effects.forEach((off) => off?.());
  }

  // 3. Tool missing: exactly one log line, and no second lookup while the ticks keep coming (a tick runs ingestNow()).
  {
    const noToolHome = join(root, 'no-python-home');
    const noToolDir = join(noToolHome, 'storages', 'dsh-composer-plus');
    mkdirSync(noToolDir, { recursive: true });
    writeFileSync(join(noToolDir, 'corvid-switch.json'), JSON.stringify({ on: true }));
    const broken = fakeCtx(events);
    let resolved = 0;
    broken.ctx.subprocess = { resolveExecutable: async () => { resolved++; return undefined; }, spawn: () => { throw new Error('spawn must not be called without python3'); } };
    const h = installCorvidMemory(broken.ctx, noToolHome, assistant, { dir: noToolDir });
    await until(async () => (await call(broken.routes, { method: 'GET' })).body.lastError, 'the missing python error');
    const st = (await call(broken.routes, { method: 'GET' })).body;
    assert.equal(st.available, false, 'no python3: unavailable');
    assert.match(st.lastError, /python3/, 'the reason names python3');
    const linesAfterFirst = broken.warnings.length;
    assert.equal(linesAfterFirst, 1, 'one log line for the missing tool');
    const resolvesAfterFirst = resolved;
    for (let i = 0; i < 5; i++) await h.ingestNow();
    await sleep(200);
    assert.equal(broken.warnings.length, linesAfterFirst, 'no more log lines');
    assert.equal(resolved, resolvesAfterFirst, 'no second lookup');
    // The user's "index now" (POST) resets: it looks again once, and logs nothing new (same error).
    await call(broken.routes, { body: { action: 'ingestNow' } });
    await sleep(200);
    assert.equal(resolved, resolvesAfterFirst + 1, 'index now looks for the tool again, once');
    assert.equal(broken.warnings.length, linesAfterFirst, 'the same error is not logged twice');
    // A switch off then on resets again: one lookup for the pair of calls in begin().
    const beforeOn = resolved;
    await call(broken.routes, { body: { on: false } });
    await call(broken.routes, { body: { on: true } });
    await sleep(200);
    assert.ok(resolved > beforeOn, 'switch on looks for the tool again');
    assert.equal(resolved - beforeOn, 1, 'the path is looked for once per start');
    assert.equal(broken.warnings.length, linesAfterFirst, 'still one log line');
    broken.effects.forEach((off) => off?.());
  }

  // 4. A bridge that answers "corvidkv bulunamadı": one log line and no second spawn on later ticks.
  {
    const noPkgHome = join(root, 'no-package-home');
    const noPkgDir = join(noPkgHome, 'storages', 'dsh-composer-plus');
    writeFileSync(join(root, 'nopkg-bridge.py'), 'import json, sys\njson.load(sys.stdin)\nprint(json.dumps({"error": "corvidkv bulunamadı (pip install corvidkv): missing"}))\n');
    const broken = fakeCtx(events);
    const start = spawns.length;
    mkdirSync(noPkgDir, { recursive: true });
    const h = installCorvidMemory(broken.ctx, noPkgHome, assistant, { dir: noPkgDir, bridgePath: join(root, 'nopkg-bridge.py') });
    await until(async () => broken.warnings.length > 0, 'the missing package error');
    await sleep(150);
    assert.equal(broken.warnings.length, 1, 'missing package: one log line');
    const afterFirst = spawns.length;
    assert.ok(afterFirst > start, 'the bridge was called at least once');
    for (let i = 0; i < 5; i++) await h.ingestNow();
    await sleep(150);
    assert.equal(spawns.length, afterFirst, 'missing package: no more spawns until begin()');
    assert.equal(broken.warnings.length, 1, 'missing package: one log line only');
    await call(broken.routes, { body: { action: 'ingestNow' } });
    await sleep(150);
    assert.ok(spawns.length > afterFirst, 'ingestNow calls begin() and asks again');
    broken.effects.forEach((off) => off?.());
  }

  // 5. No Damon chat yet: silent. The start asks for the page count once, and a tick makes no bridge call.
  {
    const quietHome = join(root, 'quiet-home');
    const quietDir = join(quietHome, 'storages', 'dsh-composer-plus');
    mkdirSync(quietDir, { recursive: true });
    const quiet = fakeCtx(events);
    const noChat = { id: () => undefined, isAssistant: () => false };
    const start = spawns.length;
    const h = installCorvidMemory(quiet.ctx, quietHome, noChat, { dir: quietDir, bridgePath: fakeBridge });
    await until(async () => (await call(quiet.routes, { method: 'GET' })).body.available, 'the page count at the start');
    assert.equal(spawns.length, start + 1, 'the start asks for the page count once');
    const res = await h.ingestNow();
    await sleep(100);
    assert.equal(res.started, false, 'no Damon chat: nothing starts');
    assert.equal(quiet.warnings.length, 0, 'no Damon chat: no log line');
    assert.equal(spawns.length, start + 1, 'no Damon chat: a tick makes no bridge call');
    const status = (await call(quiet.routes, { method: 'GET' })).body;
    assert.equal(status.on, true, 'no file: on');
    assert.equal(status.lastError, null, 'no Damon chat: no error');
    quiet.effects.forEach((off) => off?.());
  }

  // 6. A broken bridge: one log line per error, unavailable is reported, the turn still proceeds untouched.
  {
    const broken = fakeCtx(events);
    const badDir = join(root, 'badhome', 'storages', 'dsh-composer-plus');
    mkdirSync(badDir, { recursive: true });
    writeFileSync(join(badDir, 'corvid-switch.json'), JSON.stringify({ on: false }));
    const start = spawns.length;
    installCorvidMemory(broken.ctx, root + '/badhome', assistant, { dir: badDir, bridgePath: join(root, 'missing-bridge.py') });
    await sleep(100);
    assert.equal(spawns.length, start, 'saved off: nothing started for the broken bridge');
    await call(broken.routes, { body: { on: true } });
    await until(async () => (await call(broken.routes, { method: 'GET' })).body.lastError, 'the broken bridge error');
    const badStatus = (await call(broken.routes, { method: 'GET' })).body;
    assert.equal(badStatus.available, false, 'a missing bridge reports unavailable');
    assert.ok(typeof badStatus.lastError === 'string' && badStatus.lastError !== '', 'with the reason');
    let bout = { kind: 'enter', messages: q1 };
    for (const fn of broken.handlers.get('agent/pre-step') ?? []) bout = await fn({ agent: { id: 'damon1' } }, async () => bout);
    assert.deepEqual(bout.messages, q1, 'a failed route leaves the turn untouched');
    broken.effects.forEach((off) => off?.());
    assert.ok(handle.isOn() === false, 'the first handle stayed off');
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log('corvid-memory: ok');
