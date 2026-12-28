// Damon virtual memory (Host half) with a fake bridge: the same one-shot protocol as corvid-bridge.py, backed by a
// JSON list in the store dir, so the plumbing runs anywhere python3 does. Real CorvidKV is covered by
// test/browser-corvid-memory.mjs (manual, needs the corvidkv package). Default (owner, 2026-12-23): on when
// corvid-switch.json is missing; a saved {"on": false} stays off and starts nothing.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORVID_MEMORY_PATH, handoffMessage, installCorvidMemory, sessionLink } from '../index.js';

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
def save(rows):  # in one step: the test reads this file while the bridge runs, and open(..., "w") empties it first
    with open(pages_file + ".tmp", "w") as f:
        json.dump(rows, f)
    os.replace(pages_file + ".tmp", pages_file)
op = req.get("op")
if op == "ingest":
    lo = len(pages)
    pages += req.get("texts") or []
    save(pages)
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
elif op == "forget":
    if os.path.exists(os.path.join(store, "no-forget")):
        print(json.dumps({"error": "forget failed"}))
    else:
        gone = set(req.get("texts") or [])
        kept = [t for t in pages if t not in gone]
        save(kept)
        print(json.dumps({"ok": True, "removed": len(pages) - len(kept)}))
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
    spawns.push({ argv, cwdExists: cwd === undefined ? undefined : existsSync(cwd), op: JSON.parse(stdio.stdin.data).op });
    const chunks = [];
    const done = new Promise((resolve) => {
      const child = spawn(argv[0], argv.slice(1), { env: { ...process.env, ...(env ?? {}) } });
      let out = ''; let err = '';
      child.stdout.on('data', (d) => { out += d; });
      child.stderr.on('data', (d) => { err += d; });
      if (signal) signal.addEventListener('abort', () => { try { child.kill(); } catch { /* already gone */ } }, { once: true });
      child.on('error', () => { chunks.push({ stdout: out, stderr: err }); resolve({ exitCode: 1 }); });
      child.on('close', (code) => { chunks.push({ stdout: out, stderr: err }); resolve({ exitCode: code ?? 1 }); });
      child.stdin.on('error', () => {}); // like dsh: a child that ends before it reads its input (EPIPE) is no crash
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
const typed = (seq, text) => msg(seq, 'user/message', text, { source: { kind: 'user' } });
/** The marker of a rollback (both kinds) or of dsh's /compact: it hides `seqs`. */
const marker = (seq, kind, seqs) => ({ ...msg(seq, 'user/message', '(empty message)', { source: { kind } }), sourceEventSeqs: seqs });
/** The Damon agent as dsh gives it to the pre-step hook: its session has the live log. */
const agentOf = (events, id = 'damon1', inheritedEventCount = 0) => ({ id, session: { inheritedEventCount, snapshotEvents: () => events } });
const isNote = (m) => m?.source?.kind === 'composer-plus-corvid-memory';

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
    for (const fn of fake.handlers.get('agent/pre-step') ?? []) out = await fn({ agent: agentOf(events) }, async () => out);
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
  await until(async () => { const s = (await call(fake.routes, { method: 'GET' })).body; return s.pages > 0 && !s.ingesting; }, 'the catch-up ingest');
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
    for (const fn of broken.handlers.get('agent/pre-step') ?? []) bout = await fn({ agent: agentOf(events) }, async () => bout);
    assert.deepEqual(bout.messages, q1, 'a failed route leaves the turn untouched');
    broken.effects.forEach((off) => off?.());
    assert.ok(handle.isOn() === false, 'the first handle stayed off');
  }

  // 7. A message that a rollback withdraws after its copy: it never goes to the model again, and the next tick removes its
  // page. `chats` holds the logs by chat id: {events, inheritedEventCount} or an error to throw.
  const world = async (name, chats, { id = 'damon1', state } = {}) => {
    const wHome = join(root, name); const wDir = join(wHome, 'storages', 'dsh-composer-plus');
    mkdirSync(join(wDir, 'corvid'), { recursive: true });
    if (state) { writeFileSync(join(wDir, 'corvid-state.json'), JSON.stringify(state.saved)); writeFileSync(join(wDir, 'corvid', 'fake-pages.json'), JSON.stringify(state.pages)); }
    const w = fakeCtx([]);
    w.ctx.sessionQuery = { observeSession: async (sid) => { const c = chats[sid]; if (c === undefined || c instanceof Error) throw c ?? new Error(`unexpected chat ${sid}`); return { inheritedEventCount: 0, ...c }; } };
    const who = { id: () => id, isAssistant: (a) => a?.id === id };
    const h = installCorvidMemory(w.ctx, wHome, who, { dir: wDir, bridgePath: fakeBridge });
    const status = async () => (await call(w.routes, { method: 'GET' })).body;
    await until(async () => { const s = await status(); return (s.available || s.lastError) && !s.ingesting && s.lastIngestAt; }, `${name}: the first ingest`);
    return {
      h, status, dir: wDir, warnings: w.warnings,
      pages: () => JSON.parse(readFileSync(join(wDir, 'corvid', 'fake-pages.json'), 'utf8')),
      saved: () => JSON.parse(readFileSync(join(wDir, 'corvid-state.json'), 'utf8')),
      set: (on) => call(w.routes, { body: { on } }),
      /** The text of the hidden note for a question, or undefined. */
      ask: async (text) => {
        let out = { kind: 'enter', messages: [userMsg('q', text)] };
        for (const fn of w.handlers.get('agent/pre-step') ?? []) out = await fn({ agent: agentOf(chats[id].events, id, chats[id].inheritedEventCount) }, async () => out);
        return out.messages.find(isNote)?.content[0].text;
      },
      end: () => w.effects.forEach((off) => off?.()),
    };
  };
  const kept = typed(1, 'kasa dairesi üçüncü katta duruyor');
  const secret = typed(2, 'kasa şifresi mavi balina kelimesidir');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    const chats = { damon1: { events: [kept, secret] } };
    const w = await world(`withdraw-${kind}`, chats);
    assert.equal(w.pages().length, 2, `${kind}: both messages are copied`);
    assert.match(await w.ask('kasa şifresi nedir acaba?'), /mavi balina/, `${kind}: before the rollback the message rides along`);
    chats.damon1.events = [kept, secret, marker(3, kind, [2])];
    // Before the next tick the page is still in the archive: the hook leaves it out.
    const early = await w.ask('kasa şifresi neydi peki?');
    assert.equal(w.pages().length, 2, `${kind}: the page is still in the archive`);
    assert.match(early, /üçüncü katta/, `${kind}: the kept message still rides along`);
    assert.doesNotMatch(early, /mavi balina/, `${kind}: the withdrawn message does not go to the model before the tick`);
    await w.h.ingestNow();
    assert.deepEqual(w.pages(), ['Kullanıcı: kasa dairesi üçüncü katta duruyor'], `${kind}: the tick removes only the withdrawn page`);
    assert.equal((await w.status()).pages, 1, `${kind}: the page count follows`);
    const at = spawns.length;
    await w.h.ingestNow();
    assert.equal(spawns.length, at, `${kind}: a later tick asks nothing again`);
    // The user writes the same text again and keeps it: it is copied and stays.
    chats.damon1.events = [...chats.damon1.events, typed(4, 'kasa şifresi mavi balina kelimesidir'), typed(5, 'geçici not: yarın silinecek'), marker(6, kind, [5])];
    await w.h.ingestNow();
    assert.ok(w.pages().includes('Kullanıcı: kasa şifresi mavi balina kelimesidir'), `${kind}: a kept message with the same text stays`);
    assert.match(await w.ask('kasa şifresi hangi kelimeydi?'), /mavi balina/, `${kind}: and rides along`);
    w.end();
  }

  // 7b. dsh's /compact hides messages that the user did not withdraw: their pages stay (AGENTS.md rule 9).
  {
    const chats = { damon1: { events: [kept, secret] } };
    const w = await world('compact', chats);
    chats.damon1.events = [kept, secret, marker(3, 'compact-checkpoint', [1, 2])];
    assert.match(await w.ask('kasa şifresi nedir acaba?'), /mavi balina/, 'compact: the message still rides along');
    await w.h.ingestNow();
    assert.ok(w.pages().includes('Kullanıcı: kasa şifresi mavi balina kelimesidir'), 'compact: the page stays');
    w.end();
  }

  // 7c. A forked chat (AGENTS.md rule 10): the copy of the parent's events, also a marker in it, is not its own.
  {
    const chats = { damon1: { events: [kept, secret, marker(3, 'dsh-rewind', [2]), typed(4, 'kasa dairesi üçüncü katta duruyor')], inheritedEventCount: 3 } };
    const w = await world('fork', chats, { state: { saved: { lastSeq: null, pages: 1 }, pages: ['Kullanıcı: kasa şifresi mavi balina kelimesidir'] } });
    assert.deepEqual(w.pages(), ['Kullanıcı: kasa şifresi mavi balina kelimesidir', 'Kullanıcı: kasa dairesi üçüncü katta duruyor'], 'fork: only its own events count');
    // Its own message is rolled back: the inherited message with the same text does not keep it.
    chats.damon1.events = [...chats.damon1.events, marker(5, 'dsh-rewind', [4])];
    assert.doesNotMatch(await w.ask('kasa dairesi nerede acaba?'), /üçüncü katta/, 'fork: the hook reads only its own events');
    w.end();
  }

  // 7d. The removal fails: one log line, the message still does not go to the model, and a later tick removes it.
  {
    const chats = { damon1: { events: [kept, secret] } };
    const w = await world('forget-fails', chats);
    chats.damon1.events = [kept, secret, marker(3, 'composer-plus-rollback', [2])];
    writeFileSync(join(w.dir, 'corvid', 'no-forget'), '');
    for (let i = 0; i < 3; i++) await w.h.ingestNow();
    assert.match((await w.status()).lastError, /forget failed/, 'the failed removal is reported');
    assert.equal(w.warnings.length, 1, 'one log line for the same error');
    assert.equal(w.pages().length, 2, 'the page is still in the archive');
    assert.doesNotMatch(await w.ask('kasa şifresi nedir acaba?'), /mavi balina/, 'a failed removal: the message does not go to the model');
    rmSync(join(w.dir, 'corvid', 'no-forget'));
    await w.h.ingestNow();
    assert.equal(w.pages().length, 1, 'the next tick removes it');
    assert.equal((await w.status()).lastError, null, 'and the error goes');
    w.end();
  }

  // 7e. Rolled back while the feature was off: the switch-on removes the page.
  {
    const chats = { damon1: { events: [kept, secret] } };
    const w = await world('rollback-while-off', chats);
    await w.set(false);
    chats.damon1.events = [kept, secret, marker(3, 'composer-plus-rollback', [2])];
    await w.h.ingestNow();
    assert.equal(w.pages().length, 2, 'off: nothing is removed');
    await w.set(true);
    await until(() => w.pages().length === 1, 'the switch-on removes the withdrawn page');
    w.end();
  }

  // 7f. A state file of 1.53.0 and older (no chat, no marker): the first check removes the withdrawn pages that are already
  // in the archive, also those of the Damon chats before this one. No page goes to the model before that check.
  {
    const old = { events: [kept, secret, marker(3, 'composer-plus-rollback', [2]), typed(4, 'garaj kodu 7781 olarak kaldı')] };
    // dsh saves the link of the handoff message as `@<chat id>`; without its session references the link stays.
    const after0 = (link) => ({ events: [typed(1, handoffMessage('Özet: kasa işi sürüyor.', link)), typed(2, 'depo kodu 4410 oldu'), marker(3, 'dsh-rewind', [2])] });
    const next = after0('@damon0');
    const pagesBefore = ['Kullanıcı: kasa dairesi üçüncü katta duruyor', 'Kullanıcı: kasa şifresi mavi balina kelimesidir', 'Kullanıcı: garaj kodu 7781 olarak kaldı', 'Kullanıcı: depo kodu 4410 oldu'];
    const state = { saved: { lastSeq: 3, pages: 4, lastIngestAt: 1 }, pages: pagesBefore };
    const chats = { damon0: old, damon1: next };
    for (const [name, link] of [['saved', '@damon0'], ['link', sessionLink('damon0')]]) {
      const w = await world(`old-state-${name}`, { damon0: old, damon1: after0(link) }, { state });
      assert.deepEqual(w.pages(), [pagesBefore[0], pagesBefore[2]], `${name}: the withdrawn pages of both chats are gone`);
      assert.deepEqual({ chat: w.saved().chat, cleanedSeq: w.saved().cleanedSeq, pages: w.saved().pages }, { chat: 'damon1', cleanedSeq: 3, pages: 2 }, `${name}: the state names the chat and the newest marker`);
      w.end();
    }
    // The older chat was deleted or is damaged: this chat's own pages are still cleaned.
    for (const code of ['SESSION_QUERY_SESSION_NOT_FOUND', 'SESSION_QUERY_CORRUPT_SESSION']) {
      const gone = await world(`old-chat-${code}`, { damon0: Object.assign(new Error('no log'), { code }), damon1: next }, { state });
      assert.deepEqual(gone.pages(), pagesBefore.slice(0, 3), `${code}: only this chat is checked`);
      gone.end();
    }
    // The older chat cannot be read now: no note until a check succeeds.
    chats.damon0 = Object.assign(new Error('disk busy'), { code: 'SESSION_QUERY_PERSISTENCE_FAILED' });
    const late = await world('old-chat-unreadable', chats, { state });
    assert.match((await late.status()).lastError, /disk busy/, 'the read error is reported');
    assert.equal(await late.ask('kasa şifresi nedir acaba?'), undefined, 'before the first check no page goes to the model');
    chats.damon0 = old;
    await late.h.ingestNow();
    assert.deepEqual(late.pages(), [pagesBefore[0], pagesBefore[2]], 'the next tick checks again');
    const after = await late.ask('kasa şifresi nedir acaba?');
    assert.match(after, /üçüncü katta/, 'after the check the notes work');
    assert.doesNotMatch(after, /mavi balina/, 'and leave the withdrawn message out');
    late.end();
  }

  // 7g. A New Damon chat: the saved lastSeq is of the older chat, so the new chat is copied from its start.
  {
    const chats = { damon0: { events: [kept, secret] }, damon1: { events: [typed(1, 'yeni sohbetin ilk mesajı'), typed(2, 'yeni sohbetin ikinci mesajı')] } };
    const w = await world('renewed', chats, { state: { saved: { chat: 'damon0', cleanedSeq: -1, lastSeq: 2, pages: 0 }, pages: [] } });
    assert.equal(w.pages().length, 2, 'both messages of the new chat are copied');
    w.end();
    // The older chat had a rollback that no tick cleaned. The first read of the new chat fails: no note until a check succeeds.
    chats.damon0 = { events: [kept, secret, marker(3, 'composer-plus-rollback', [2])] };
    chats.damon1 = Object.assign(new Error('disk busy'), { code: 'SESSION_QUERY_PERSISTENCE_FAILED' });
    const late = await world('renewed-pending', chats, { state: { saved: { chat: 'damon0', cleanedSeq: -1, lastSeq: 2, pages: 2, lastIngestAt: 1 }, pages: ['Kullanıcı: kasa dairesi üçüncü katta duruyor', 'Kullanıcı: kasa şifresi mavi balina kelimesidir'] } });
    chats.damon1 = { events: [typed(1, handoffMessage('Özet: sürüyor.', '@damon0'))] };
    assert.equal(await late.ask('kasa şifresi nedir acaba?'), undefined, 'the check of the older chat does not count for the new chat');
    await late.h.ingestNow();
    assert.equal(late.pages().some((t) => t.includes('mavi balina')), false, 'the first check of the new chat removes the page of the older chat');
    assert.match(await late.ask('kasa şifresi nedir acaba?'), /üçüncü katta/, 'then the notes work');
    late.end();
    // A tick between the creation of the new chat and its handoff message: it waits, so the older chat is still checked.
    chats.damon1 = { events: [] };
    const early = await world('renewed-empty', chats, { state: { saved: { chat: 'damon0', cleanedSeq: -1, lastSeq: 2, pages: 2, lastIngestAt: 1 }, pages: ['Kullanıcı: kasa dairesi üçüncü katta duruyor', 'Kullanıcı: kasa şifresi mavi balina kelimesidir'] } });
    assert.equal(early.saved().chat, 'damon0', 'an empty new chat changes no state');
    chats.damon1 = { events: [typed(1, handoffMessage('Özet: sürüyor.', '@damon0'))] };
    await early.h.ingestNow();
    assert.equal(early.pages().some((t) => t.includes('mavi balina')), false, 'the handoff message comes later: the older chat is checked then');
    early.end();
  }

  // 7h. A cut inside an emoji gives no half character: in the page (character 1,200) SQLite would refuse the whole batch,
  // and the note cuts a page again (character 900).
  {
    const w = await world('emoji', { damon1: { events: [typed(1, `${'a'.repeat(1199)}😀 son`)] } });
    assert.equal(w.pages()[0].isWellFormed(), true, 'the page text is well formed');
    w.end();
    const page = `${'Kullanıcı: kasa '.padEnd(899, 'a')}😀 son`;
    const cut = await world('emoji-note', { damon1: { events: [typed(1, page.slice('Kullanıcı: '.length))] } });
    assert.deepEqual(cut.pages(), [page], 'the page is not cut');
    const text = await cut.ask('kasa nerede acaba?');
    assert.match(text, /aaa/, 'the page rides along');
    assert.equal(text.isWellFormed(), true, 'the note text is well formed');
    cut.end();
  }

  // 7i. The withdrawn pages fill the first three results: the hook asks for more, so a kept page still rides along.
  {
    const lost = [2, 3, 4].map((seq) => typed(seq, `kasa şifresi mavi balina ${seq}`));
    const chats = { damon1: { events: [kept, ...lost] } };
    const w = await world('many-lost', chats);
    chats.damon1.events = [kept, ...lost, marker(5, 'composer-plus-rollback', [2, 3, 4])];
    const text = await w.ask('kasa şifresi mavi neydi?');
    assert.match(text, /üçüncü katta/, 'a kept page rides along');
    assert.doesNotMatch(text, /mavi balina/, 'no withdrawn page');
    w.end();
  }

  // 7j. Already-indexed Damon chat at startup: waits for assistant.ready and live session/created instead of cold-decoding
  // via observeSession, reads live snapshotEvents (including rollback cleanup), never throws synchronously from session/created,
  // handles live-at-startup / non-array snapshotEvents / switch-off while waiting, and still falls back cold on explicit POST.
  {
    const wHome = join(root, 'defer-cold-start');
    const wDir = join(wHome, 'storages', 'dsh-composer-plus');
    mkdirSync(join(wDir, 'corvid'), { recursive: true });
    writeFileSync(join(wDir, 'corvid-state.json'), JSON.stringify({ chat: 'damon1', lastSeq: 2, cleanedSeq: -1, pages: 2, lastIngestAt: 1 }));
    writeFileSync(join(wDir, 'corvid', 'fake-pages.json'), JSON.stringify(['Kullanıcı: kasa dairesi üçüncü katta duruyor', 'Kullanıcı: kasa şifresi mavi balina kelimesidir']));
    let observed = 0;
    const coldEvents = [kept, secret, marker(3, 'composer-plus-rollback', [2]), typed(4, 'canlı oturumdan gelen not')];
    const w = fakeCtx([]);
    let liveSession;
    w.ctx.get = (name) => (name === 'sessions' ? { get: (id) => (id === 'damon1' ? liveSession : undefined) } : undefined);
    w.ctx.sessionQuery = { observeSession: async () => { observed++; return { events: coldEvents, inheritedEventCount: 0 }; } };
    let resolvedId;
    let releaseReady;
    const delayedReady = new Promise((r) => { releaseReady = r; });
    const who = { ready: delayedReady, id: () => resolvedId, isAssistant: (a) => a?.id === 'damon1' };
    const h = installCorvidMemory(w.ctx, wHome, who, { dir: wDir, bridgePath: fakeBridge });
    await sleep(60);
    assert.equal(h.isOn(), false, 'on stays false until assistant.ready settles');
    assert.equal(observed, 0, 'no cold observeSession while assistant.ready is pending');
    resolvedId = 'damon1';
    releaseReady();
    await until(async () => (await call(w.routes, { method: 'GET' })).body.available === true, 'startup refreshStats finishes');
    await sleep(150);
    assert.equal(observed, 0, 'already-indexed chat does not cold-call observeSession at startup');
    const createdHandlers = w.handlers.get('session/created') ?? [];
    assert.ok(createdHandlers.length > 0, 'listens to session/created');
    // Unrelated session/created does not wake ingest; throwing assistant.id() never throws synchronously.
    for (const fn of createdHandlers) fn({ id: 'other', inheritedEventCount: 0, snapshotEvents: () => [] });
    const realId = who.id;
    who.id = () => { throw new Error('boom'); };
    assert.doesNotThrow(() => { for (const fn of createdHandlers) fn({ id: 'damon1', inheritedEventCount: 0, snapshotEvents: () => [] }); }, 'session/created never throws synchronously');
    who.id = realId;
    await sleep(100);
    assert.equal(observed, 0, 'unrelated/throwing session/created did not cold-call observeSession');
    // Damon opens live: ingest reads live snapshotEvents (respecting inheritedEventCount) and cleans rollbacks without observeSession.
    const liveLog = [typed(0, 'ebeveyn kopyası'), kept, secret, marker(3, 'composer-plus-rollback', [2]), typed(4, 'canlı oturumdan gelen not')];
    liveSession = { id: 'damon1', inheritedEventCount: 1, snapshotEvents: () => liveLog };
    for (const fn of createdHandlers) fn(liveSession);
    await until(async () => { const s = (await call(w.routes, { method: 'GET' })).body; return s.pages === 2 && !s.ingesting && s.lastIngestAt > 1; }, 'live session/created ingests seq 4 and removes rolled-back seq 2');
    assert.equal(observed, 0, 'session/created used live snapshotEvents without observeSession');
    const savedPages = JSON.parse(readFileSync(join(wDir, 'corvid', 'fake-pages.json'), 'utf8'));
    assert.ok(savedPages.includes('Kullanıcı: canlı oturumdan gelen not'), 'live event indexed');
    assert.ok(!savedPages.includes('Kullanıcı: kasa şifresi mavi balina kelimesidir'), 'rolled-back page removed on live path');
    assert.ok(!savedPages.includes('Kullanıcı: ebeveyn kopyası'), 'inherited event skipped');
    // Negative inheritedEventCount is clamped to 0 while live.
    liveLog.push(typed(5, 'beşinci canlı not'));
    liveSession = { id: 'damon1', inheritedEventCount: -5, snapshotEvents: () => liveLog.slice(1) };
    await h.ingestNow();
    assert.equal(observed, 0, 'tick while live uses live session without observeSession');
    assert.equal((await call(w.routes, { method: 'GET' })).body.pages, 3);
    // Non-array snapshotEvents() falls back to observeSession instead of wiping lastSeq/cleanedSeq with [].
    liveSession = { id: 'damon1', inheritedEventCount: 0, snapshotEvents: () => null };
    coldEvents.push(typed(5, 'beşinci canlı not'), typed(6, 'altıncı soğuk not'));
    await call(w.routes, { body: { action: 'ingestNow' } });
    await until(async () => { const s = (await call(w.routes, { method: 'GET' })).body; return s.pages === 4 && !s.ingesting; }, 'non-array snapshotEvents falls back to observeSession');
    assert.equal(observed, 1, 'non-array snapshotEvents fell back to observeSession');
    w.effects.forEach((off) => off?.());

    // Switch off while waitingLive ignores subsequent session/created.
    const wHome2 = join(root, 'defer-off-while-waiting');
    const wDir2 = join(wHome2, 'storages', 'dsh-composer-plus');
    mkdirSync(join(wDir2, 'corvid'), { recursive: true });
    writeFileSync(join(wDir2, 'corvid-state.json'), JSON.stringify({ chat: 'damon1', lastSeq: 2, cleanedSeq: -1, pages: 2, lastIngestAt: 1 }));
    writeFileSync(join(wDir2, 'corvid', 'fake-pages.json'), JSON.stringify(['Kullanıcı: kasa dairesi üçüncü katta duruyor', 'Kullanıcı: kasa şifresi mavi balina kelimesidir']));
    let obs2 = 0;
    const w2 = fakeCtx([]);
    w2.ctx.sessionQuery = { observeSession: async () => { obs2++; return { events: [kept, secret, typed(3, 'yeni')], inheritedEventCount: 0 }; } };
    installCorvidMemory(w2.ctx, wHome2, { ready: Promise.resolve(), id: () => 'damon1', isAssistant: (a) => a?.id === 'damon1' }, { dir: wDir2, bridgePath: fakeBridge });
    await until(async () => (await call(w2.routes, { method: 'GET' })).body.available === true, 'w2 refreshStats');
    await call(w2.routes, { body: { on: false } });
    for (const fn of w2.handlers.get('session/created') ?? []) fn({ id: 'damon1', inheritedEventCount: 0, snapshotEvents: () => [kept, secret, typed(3, 'kapalıyken gelmemeli')] });
    await sleep(100);
    assert.equal(obs2, 0);
    assert.equal((await call(w2.routes, { method: 'GET' })).body.pages, 2, 'switch off while waitingLive ignores session/created');
    w2.effects.forEach((off) => off?.());

    // Already live at startup: ingests immediately from live session without observeSession.
    const wHome3 = join(root, 'live-at-startup');
    const wDir3 = join(wHome3, 'storages', 'dsh-composer-plus');
    mkdirSync(join(wDir3, 'corvid'), { recursive: true });
    writeFileSync(join(wDir3, 'corvid-state.json'), JSON.stringify({ chat: 'damon1', lastSeq: 2, cleanedSeq: -1, pages: 2, lastIngestAt: 1 }));
    writeFileSync(join(wDir3, 'corvid', 'fake-pages.json'), JSON.stringify(['Kullanıcı: kasa dairesi üçüncü katta duruyor', 'Kullanıcı: kasa şifresi mavi balina kelimesidir']));
    let obs3 = 0;
    const w3 = fakeCtx([]);
    const liveAtBoot = { id: 'damon1', inheritedEventCount: 0, snapshotEvents: () => [kept, secret, typed(3, 'açılışta canlı not')] };
    w3.ctx.get = (name) => (name === 'agents' ? { get: (id) => (id === 'damon1' ? { id: 'damon1', session: liveAtBoot } : undefined) } : undefined);
    w3.ctx.sessionQuery = { observeSession: async () => { obs3++; return { events: [], inheritedEventCount: 0 }; } };
    installCorvidMemory(w3.ctx, wHome3, { ready: Promise.resolve(), id: () => 'damon1', isAssistant: (a) => a?.id === 'damon1' }, { dir: wDir3, bridgePath: fakeBridge });
    await until(async () => { const s = (await call(w3.routes, { method: 'GET' })).body; return s.pages === 3 && !s.ingesting; }, 'live-at-startup ingests immediately');
    assert.equal(obs3, 0, 'live-at-startup did not call observeSession');
    w3.effects.forEach((off) => off?.());
  }

  // 8. The `forget` step of the real bridge on a real FTS5 table, with a stand-in for the package (its table and calls).
  {
    const pkg = join(root, 'pkg'); const store = join(root, 'real-store');
    mkdirSync(join(pkg, 'corvidkv'), { recursive: true });
    writeFileSync(join(pkg, 'corvidkv', '__init__.py'), '');
    writeFileSync(join(pkg, 'corvidkv', 'scale_mmu.py'), `
import os, sqlite3
class CorvidScaleMMU:
    def __init__(self, store):
        os.makedirs(store, exist_ok=True)
        self._db = sqlite3.connect(os.path.join(store, "pages.db"))
        self._db.execute("CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(text)")
        self._db.commit()
    def ingest_pages_batch(self, texts):
        self._db.executemany("INSERT INTO pages(text) VALUES (?)", [(t,) for t in texts])
        self._db.commit()
        return (0, len(texts))
    def storage_stats(self):
        return {"l2_pages": self._db.execute("SELECT COUNT(*) FROM pages").fetchone()[0]}
    def close(self):
        self._db.close()
`);
    const bridge = fileURLToPath(new URL('../corvid-bridge.py', import.meta.url));
    const ask = (payload) => {
      const run = spawnSync('python3', [bridge, store], { input: JSON.stringify({ store, ...payload }), encoding: 'utf8', env: { ...process.env, PYTHONPATH: pkg } });
      return JSON.parse(run.stdout);
    };
    // One commit per message, as the ticks do: FTS5 merges its index between them, and old copies stay in free pages.
    const filled = spawnSync('python3', ['-c', `
import sys
from corvidkv.scale_mmu import CorvidScaleMMU
mmu = CorvidScaleMMU(sys.argv[1])
for i in range(64):
    mmu.ingest_pages_batch(["kasa şifresi mavibalina" if i in (0, 3) else f"sayfa {i} konusu"])
mmu.close()
`, store], { encoding: 'utf8', env: { ...process.env, PYTHONPATH: pkg } });
    assert.equal(filled.status, 0, filled.stderr);
    ask({ op: 'ingest', texts: ['kasa dairesi'] });
    const inFile = () => readFileSync(join(store, 'pages.db')).includes('mavibalina');
    assert.equal(inFile(), true, 'the word is in the file');
    assert.deepEqual(ask({ op: 'forget', texts: ['kasa şifresi mavibalina', 'kasa', 'no such page'] }), { ok: true, removed: 2 }, 'every page with exactly this text goes');
    assert.equal(ask({ op: 'stats' }).stats.l2_pages, 63, 'the other pages stay');
    assert.equal(inFile(), false, 'the word is no longer in the file');
    assert.deepEqual(ask({ op: 'forget', texts: ['kasa şifresi mavibalina'] }), { ok: true, removed: 0 }, 'a second time removes nothing');
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log('corvid-memory: ok');
