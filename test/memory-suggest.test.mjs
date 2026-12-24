// Suggest memory notes from a chat. Host: POST {sessionId} makes one call to the chat's own model (the newest request
// header's route), with no tools, the saved notes and the chat's own numbered lines: a fork's copy of its parent is left out
// (it starts at inheritedEventCount), messages withdrawn by composer-plus-rollback and dsh-rewind are left out, and lines
// before a /compact marker stay. The answer is cleaned (a secret, a repeat, a saved note, a bad topic: left out) and each
// suggestion keeps the seq of its chat line. Nothing is saved until {accept: {id, index}}: then the note is saved with
// `[source: <chat id> #<seq>]` and the journal actor `suggest`, once. One call per chat at a time (409); not in a subagent
// chat or a chat with the memory off; one memory action at a time for accept (409 busy).
// Automatic (on by default): after a completed turn, the Host reads the new messages that the user typed and saves the notes
// without a question, all or none. A withdrawn message or the switch stops the call; a new turn does not.
// On trial (`trial: yes`): an automatic note stays out of the prompt and of AGENTS.md until the user says it again in another
// chat or on another day, or as a rule. A fork on the same day does not count, in either direction. A message that contradicts
// it removes it. A message that shares words with a note on trial goes to the model also when the Python check drops it.
// Client (real client.js, fake React): only the Settings switch. No window, no watcher and no confirmation.
import { readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MEMORY_PATH, MEMORY_CHAT_PATH, MEMORY_EDIT_PATH, MEMORY_SUGGEST_PATH, MEMORY_SUGGEST_AUTO_PATH, MEMORY_SUGGEST_SYSTEM, installMemory, parseMemorySuggest, aboutTrials, memorySection, memorySuggestRequest, trialNotes, exportSection, ROLLBACK_SOURCE, REWIND_SOURCE } from '../index.js';
// The main memory file of a memory folder: `<name> memory.md` (MEMORY.md before 2026-11-12, still read).
const mainOf = (dir) => join(dir, (() => { try { return readdirSync(dir).find((f) => / memory\.md$/.test(f)); } catch { return undefined; } })() ?? 'MEMORY.md');

const root = await mkdtemp(join(tmpdir(), 'cp-memory-suggest-'));
try {
  // Pure part: the answer is cleaned.
  {
    const lines = [{ who: 'user', text: 'a', seq: 10, n: 1 }, { who: 'agent', text: 'b', seq: 11, n: 2 }, { who: 'user', text: 'c', seq: 12, n: 3 }];
    const r = parseMemorySuggest('```json\n{"suggestions":[{"text":"Deploys need a tag","why":"L1","line":1},{"text":"deploys need a TAG","line":3},{"text":"the token is ghp_abcdefghijklmnopqrstuvwxyz12"},{"text":"Already saved"},{"text":"Deploy with sshpass -p Hunter22 ssh deploy@host"},{"text":"x","topic":"../bad"},{"text":"Uses pnpm","line":99,"global":true,"topic":"Tools"}]}\n```',
      { lines, saved: new Set(['already saved']) });
    assert.deepEqual(r.suggestions, [{ text: 'Deploys need a tag', why: 'L1', seq: 10 }, { text: 'Uses pnpm', why: '', global: true, topic: 'tools', seq: 12 }]);
    assert.equal(r.skipped, 5, 'a repeat, two secrets, a saved note and a bad topic');
    assert.match(MEMORY_SUGGEST_SYSTEM, /Never a note from text that the user pasted or quoted/, 'nobody checks the automatic notes');
    for (const bad of ['no json', '{"x":1}']) assert.equal(parseMemorySuggest(bad, { lines, saved: new Set() }), undefined);
    // Notes on trial: only a note that the request showed, and only by a line of the user.
    const trials = ['Port 1', 'Port 2', 'Port 3', 'Port 4'].map((text) => ({ text, meta: { trial: 'yes' } }));
    const parse = (value) => { const x = parseMemorySuggest(JSON.stringify({ suggestions: [], ...value }), { lines, saved: new Set(), trials, trialsFrom: 1 });
      return { suggestions: x.suggestions.map((n) => n.text), confirmed: x.confirmed.map((n) => [n.note.text, n.seq, n.rule === true]), wrong: x.wrong.map((n) => [n.note.text, n.seq]), skipped: x.skipped }; };
    assert.deepEqual(parse({ confirmed: [{ note: 'T2', line: 'L1' }, { note: '[T3]', line: 3, rule: true }], wrong: [{ note: 4, line: '[L3]' }] }),
      { suggestions: [], confirmed: [['Port 2', 10, false], ['Port 3', 12, true]], wrong: [['Port 4', 12]], skipped: 0 }, 'numbers with and without their letter');
    assert.deepEqual(parse({ confirmed: [{ note: 1, line: 1 }, { note: 9, line: 1 }, { note: 2, line: 2 }, { note: 2, line: 7 }, { note: 2 }, null], wrong: [{ note: 0, line: 1 }, { note: '-2', line: 1 }, { line: 1 }] }),
      { suggestions: [], confirmed: [], wrong: [], skipped: 9 }, 'a note that was not shown, no such note, an agent line, no such line');
    assert.deepEqual(parse({ confirmed: [{ note: 2, line: 1 }, { note: 3, line: 1 }], wrong: [{ note: 2, line: 3 }] }), { suggestions: [], confirmed: [['Port 3', 10, false]], wrong: [], skipped: 1 }, 'in both lists: neither');
    assert.deepEqual(parse({ confirmed: 'x', wrong: { note: 2, line: 1 } }), { suggestions: [], confirmed: [], wrong: [], skipped: 0 }, 'not a list');
    assert.deepEqual(parse({ suggestions: [{ text: 'port 2', line: 1, rule: true }, { text: 'Port 3', line: 2 }, { text: 'Port 5', line: 3 }] }),
      { suggestions: ['Port 5'], confirmed: [['Port 2', 10, true]], wrong: [], skipped: 1 }, 'a suggestion with the text of a note on trial confirms it, by a line of the user only');
    assert.match(MEMORY_SUGGEST_SYSTEM, /pasted or quoted confirms nothing and makes nothing wrong/);
    // A rule needs a line of the user that the request showed (`"L1"` is line 1): the newest user line is only a guess.
    const ruled = parseMemorySuggest(JSON.stringify({ suggestions: [{ text: 'Rule A', line: 'L1', rule: true }, { text: 'Rule B', line: 99, rule: true }, { text: 'Rule C', rule: true }, { text: 'Rule D', line: 2, rule: true }, { text: 'Port 2', line: 99, rule: true }] }), { lines, saved: new Set(), trials });
    assert.deepEqual(ruled.suggestions.map((n) => [n.text, n.seq, n.rule === true]), [['Rule A', 10, true], ['Rule B', 12, false], ['Rule C', 12, false], ['Rule D', 11, false]]);
    assert.deepEqual([ruled.confirmed, ruled.skipped], [[], 1], 'no such line confirms nothing');
    // Which messages are about a note on trial: two shared words, or one with a weak sign; words that most notes have do not count.
    const said = ['That is wrong: the staging server is not on Hetzner', 'Dosyaya bakıver', 'the server is slow', 'The user wants tabs'];
    const about = (weak) => [...aboutTrials(said, weak, [{ text: 'The staging server is on Hetzner' }, { text: 'The user wants short answers' }]).about].sort();
    assert.deepEqual([about([]), about([1, 2, 3])], [[0], [0, 2]]);
  }

  const project = join(root, 'acme-web'); await mkdir(project);
  let seq = 0;
  const ev = (type, data, extra = {}) => ({ seq: seq++, type, data, ...extra });
  const user = (text, kind = 'user') => ev('user/message', { source: { kind }, content: [{ type: 'text', text }] });
  const reply = (text) => ev('assistant/message', { message: { content: [{ type: 'text', text }] } });
  const marker = (kind, hides) => ev('user/message', { source: { kind }, content: [{ type: 'text', text: '(empty message)' }] }, { sourceEventSeqs: hides });
  // A fork: the parent's copy, then its own lines; one rolled back, one rewound, one before a /compact marker.
  const parent = [ev('request/header', { header: { config: { provider: 'demo', model: 'chat-model' } } }), user('PARENT says use yarn'), reply('ok')];
  const keep = user('We release only from the main branch, after a git tag');
  const own = [keep, reply('Understood'), user('WITHDRAWN use docker'), reply('x'), marker(ROLLBACK_SOURCE, [5, 6]), user('REWOUND use podman'), marker(REWIND_SOURCE, [8]),
    user('COMPACTED but kept: tests run with vitest'), marker('compact-checkpoint', [10]), user('hidden context', 'goal'), reply('Done')];
  const sessions = { 'session-fork': { events: [...parent, ...own], header: { cwd: project }, inheritedEventCount: parent.length },
    'session-sub': { events: [user('x')], header: { cwd: project, origin: 'subagent', parentSession: 'session-fork' } },
    'session-empty': { events: [reply('only the agent')], header: { cwd: project } } };
  const calls = []; let answer = ''; let hold;
  const llm = { prepareCall: async (route, signal, configure) => ({ config: { ...route, ...configure({}, { defaultMaxTokens: 32000 }) },
    async *stream(req) { calls.push(req); if (hold) await hold; yield { type: 'text-delta', text: typeof answer === 'function' ? answer(req.messages[0].content[0].text) : answer }; yield { type: 'finish', reason: { kind: 'stop' } }; } }) };
  const routes = new Map();
  const hooks = {}; const warned = [];
  const ctx = {
    on: (name, fn) => { hooks[name] = fn; }, effect: () => {}, logger: { warn: (line) => warned.push(String(line)) },
    get: (name) => (name === 'llm' ? llm : name === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'demo', model: 'default-model' }) }
      : name === 'agents' ? { get: (id) => (sessions[id] ? { id, session: { header: sessions[id].header } } : undefined) }
        : name === 'llmModelCatalog' ? undefined : undefined),
    connection: { fetch: { register: (r) => routes.set(r.path, r) } },
    sessionQuery: { observeSession: async (id) => { if (!sessions[id]) throw new Error('unknown session'); return { ...sessions[id] }; } },
    inject: () => ({ dispose: () => {} }),
  };
  const home = join(root, 'home');
  const mem = installMemory(ctx, home);
  await mem.ready;
  const call = async (path, body) => { const r = await routes.get(path.split("?")[0]).fetch(new Request(`http://h${path}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  // Project memory is on by default; the old "off" scenario starts with the user's saved off choice.
  assert.equal((await call(MEMORY_PATH)).body.on, true, 'memory on by default');
  await call(MEMORY_PATH, { on: false });
  assert.equal((await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-fork' })).status, 409, 'off: no suggestions');
  await call(MEMORY_PATH, { on: true });
  const scope = mem.store.project(project);
  await mem.store.add({ scope, text: 'The user wants short answers', actor: 'agent' });
  for (const bad of [{}, { sessionId: '' }, { sessionId: 'a', x: 1 }, { accept: { id: 'x' } }, { accept: { id: 'x', index: -1 } }]) assert.equal((await call(MEMORY_SUGGEST_PATH, bad)).status, 400, JSON.stringify(bad));
  // The ask: the chat's own lines, the right model, no tools.
  answer = (req) => JSON.stringify({ suggestions: [
    { text: 'Releases go only from the main branch, after a git tag', why: 'The user said so.', line: Number(/\[L(\d+)\] User: We release only/.exec(req)[1]) },
    { text: 'The user wants short answers', line: 1 },
    { text: 'Tests run with vitest', line: Number(/\[L(\d+)\] User: COMPACTED/.exec(req)[1]), topic: 'testing' }] });
  const asked = await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-fork' });
  assert.equal(asked.status, 200, JSON.stringify(asked.body));
  const sent = calls.at(-1).messages[0].content[0].text;
  assert.equal(calls.at(-1).system, MEMORY_SUGGEST_SYSTEM); assert.equal(calls.at(-1).tools, undefined, 'no tools');
  assert.equal(calls.at(-1).model, 'chat-model', 'the chat\'s own model');
  assert.doesNotMatch(sent, /PARENT says/, 'a fork reads only its own lines'); assert.doesNotMatch(sent, /WITHDRAWN|REWOUND/, 'withdrawn by rollback and rewind');
  assert.match(sent, /COMPACTED but kept/, '/compact keeps its lines'); assert.doesNotMatch(sent, /hidden context/);
  assert.match(sent, /\(project\) The user wants short answers/, 'the saved notes go along');
  assert.deepEqual(asked.body.suggestions.map((x) => [x.text, x.seq, x.topic ?? null]), [['Releases go only from the main branch, after a git tag', keep.seq, null], ['Tests run with vitest', own[7].seq, 'testing']]);
  assert.equal(asked.body.skipped, 1, 'a saved note is left out');
  assert.equal((await readFile(mainOf(scope.dir), 'utf8')).includes('main branch'), false, 'nothing is saved before Accept');
  // Accept: saved with its source, once; journal actor suggest.
  const ok = await call(MEMORY_SUGGEST_PATH, { accept: { id: asked.body.id, index: 0 } });
  assert.equal(ok.status, 200); assert.equal(ok.body.saved, true);
  assert.match(await readFile(mainOf(scope.dir), 'utf8'), new RegExp(`main branch, after a git tag \\[source: session-fork #${keep.seq}; added: `));
  assert.equal((await call(MEMORY_SUGGEST_PATH, { accept: { id: asked.body.id, index: 0 } })).status, 409, 'once');
  assert.equal((await call(MEMORY_SUGGEST_PATH, { accept: { id: asked.body.id, index: 7 } })).status, 410);
  assert.equal((await call(MEMORY_SUGGEST_PATH, { accept: { id: 'gone', index: 0 } })).status, 410);
  await call(MEMORY_SUGGEST_PATH, { accept: { id: asked.body.id, index: 1 } });
  assert.match(await readFile(join(scope.dir, 'testing.md'), 'utf8'), /Tests run with vitest \[source: session-fork #\d+;/);
  const journal = (await readFile(join(home, 'storages', 'dsh-composer-plus', 'memory', 'journal.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(journal.slice(-2).map((r) => r.actor), ['suggest', 'suggest']);
  // Refused: a subagent chat, a chat with no message of its own, an unknown chat, a chat with the memory off.
  assert.match((await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-sub' })).body.error, /switched off|subagent/);
  assert.equal((await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-empty' })).status, 409);
  assert.equal((await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-none' })).status, 404);
  await call(MEMORY_CHAT_PATH, { sessionId: 'session-fork', off: true });
  const n = calls.length;
  assert.equal((await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-fork' })).status, 409, 'memory off for this chat');
  assert.equal(calls.length, n, 'no model call');
  await call(MEMORY_CHAT_PATH, { sessionId: 'session-fork', off: false });
  // Python pre-gate on the suggest input: only candidate/suspect user lines (agent lines stay) reach the
  // suggest call; without the gate service every line goes (fail-open, as above).
  {
    let checks = 0; // the Python checks that run now
    ctx.subprocess = {
      resolveExecutable: async (name) => (name === 'python3' ? 'python3' : undefined),
      spawn: ({ argv, stdio, cwd }) => {
        assert.equal(typeof cwd, 'string', 'dsh validates cwd before spawning');
        const child = spawn(argv[0], argv.slice(1), { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
        checks += 1; child.on('close', () => { checks -= 1; });
        let out = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stdin.on('error', () => {}); // like dsh: a child that ends before it reads its input (EPIPE) is no crash
        child.stdin.end(stdio?.stdin?.data ?? '');
        return { done: new Promise((res) => child.on('close', (code) => res({ exitCode: code }))), collected: { stdout: { readFrom: () => ({ text: out }) } } };
      },
    };
    sessions['session-gate'] = { events: [user('Dosyaya bakıver, şunu incele'), reply('tamam'), user('Staging portu 5200')], header: { cwd: project } };
    answer = '{"suggestions":[]}';
    const gated = await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-gate' });
    assert.equal(gated.status, 200, JSON.stringify(gated.body));
    const sentGate = calls.at(-1).messages[0].content[0].text;
    assert.match(sentGate, /Staging portu 5200/, 'the candidate line reaches the suggest call');
    assert.doesNotMatch(sentGate, /Dosyaya bakıver/, 'a line in neither group does not reach the suggest call');
    sessions['session-gate-suspect'] = { events: [user('Ali ile görüştük, belki yarın devam ederiz'), reply('tamam')], header: { cwd: project } };
    const suspectAsk = await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-gate-suspect' });
    assert.equal(suspectAsk.status, 200, JSON.stringify(suspectAsk.body));
    assert.match(calls.at(-1).messages[0].content[0].text, /Ali ile görüştük/, 'a suspect line reaches the suggest call');
    const toggle = (on) => call(MEMORY_SUGGEST_AUTO_PATH, on === undefined ? undefined : { on });
    const post = (event, id = 'session-gate') => {
      sessions[id].events.push(event);
      hooks['session/event']({ id, header: sessions[id].header }, event);
      return event;
    };
    // A message that the user typed: the dsh GUI's prompt (humanPrompt). `source` replaces it.
    const type = (text, source = { rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' }, id) => post(ev('user/message', { source: { kind: 'user', ...source }, content: [{ type: 'text', text }] }), id);
    const end = (kind = 'completed', id) => post(ev('turn/end', { reason: { kind } }), id);
    const tick = (ms = 10) => new Promise((resolve) => setTimeout(resolve, ms));
    const until = async (fn, what) => { for (const stop = Date.now() + 30000; ;) { const v = await fn(); if (v) return v; if (Date.now() > stop) throw new Error(`timed out: ${what}`); await tick(); } };
    // An automatic call makes a Python check first: when no check runs any more, a call that comes has come.
    const settled = async () => { await tick(50); await until(() => checks === 0, 'the Python checks end'); await tick(50); };
    const quiet = async (count, why) => { await settled(); assert.equal(calls.length, count, why); };
    const asked2 = () => calls.at(-1).messages[0].content[0].text;
    const memoryText = async () => (await Promise.all([mainOf(scope.dir), join(scope.dir, 'deploy.md'), mainOf(mem.store.GLOBAL.dir)].map((f) => readFile(f, 'utf8').catch(() => '')))).join('\n');
    // A note is in its file before its save and its call end (the journal row comes later, and a client's call gets 409 until
    // then). The saves run in order: after an empty one, that save and its call have ended. A save that failed took it back.
    const noted = async (port, what) => {
      const note = new RegExp(`Port ${port}`);
      await until(async () => note.test(await memoryText()), what); await mem.store.batch([scope], async () => {}); await tick();
      assert.match(await memoryText(), note, what);
    };
    const rows = async () => (await readFile(join(home, 'storages', 'dsh-composer-plus', 'memory', 'journal.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
    // The model suggests one note for each "portu N" line that it gets.
    const byPort = (extra = {}) => (req) => JSON.stringify({ suggestions: [...req.matchAll(/^\[L(\d+)\] User: .*portu (\d+)/gm)].map((m) => ({ text: `Port ${m[2]} is in use`, line: Number(m[1]), ...(extra[m[2]] ?? {}) })) });
    answer = byPort();
    assert.deepEqual(routes.get(MEMORY_SUGGEST_PATH).methods, ['POST'], 'no list of waiting suggestions any more');

    // The switch: on by default, saved off, a bad body.
    const before = calls.length;
    assert.deepEqual((await toggle()).body, { on: true });
    assert.deepEqual((await toggle(false)).body, { on: false });
    const autoFile = join(home, 'storages', 'dsh-composer-plus', 'memory-suggest-auto.json');
    assert.deepEqual(JSON.parse(await readFile(autoFile, 'utf8')), { on: false });
    assert.equal((await toggle('true')).status, 400);
    type('Staging portu 5300'); end();
    await quiet(before, 'saved off: no call');
    assert.deepEqual((await toggle(true)).body, { on: true });
    assert.deepEqual(JSON.parse(await readFile(autoFile, 'utf8')), { on: true });
    // No call: a turn that failed or was stopped, a subagent chat, no Python, no lasting fact, a message that the user did
    // not type in this chat (the assistant's task, a handoff note), a secret, a chat with the memory off.
    type('Staging portu 5400'); end('error');
    type('Staging portu 5410'); end('cancelled');
    type('Staging portu 5420', undefined, 'session-sub'); end('completed', 'session-sub');
    const python = ctx.subprocess;
    ctx.subprocess = undefined; type('Staging portu 5430'); end(); await tick(); ctx.subprocess = python;
    type('Ali ile görüştük, belki yarın devam ederiz'); end(); await settled();
    type('Staging portu 5440', { rpcId: randomUUID() }); type('Staging portu 5450', { rpcId: 'composer-plus-handoff' }); type('Staging portu 5460', {}); end();
    for (const secret of ['Staging portu 5470 ghp_abcdefghijklmnopqrstuvwxyz12', 'Staging portu 5471: postgres://admin:Hunter22@10.0.0.5:5432/shop',
      'Bundan sonra portu 5472\nAPI_TOKEN=a1b2c3d4e5f6 kullan', 'Her zaman sshpass -p Hunter22 ssh deploy@host, portu 5473']) { type(secret); end(); await settled(); }
    await call(MEMORY_CHAT_PATH, { sessionId: 'session-gate', off: true });
    type('Staging portu 5480'); end();
    await call(MEMORY_CHAT_PATH, { sessionId: 'session-gate', off: false });
    end();
    await quiet(before, 'none of these turns makes a call');

    // A finished turn: the notes are saved by themselves, with the chat and the message as the source.
    answer = byPort({ 5710: { topic: 'deploy' }, 5720: { global: true } });
    const journalBefore = (await rows()).length;
    type('Ali ile görüştük, belki yarın devam ederiz');
    type('Staging portu 5730 ghp_abcdefghijklmnopqrstuvwxyz12');
    const facts = [type('Staging portu 5700'), type('Deploy portu 5710'), type('Genel portu 5720', { rpcId: randomUUID().toUpperCase() })]; // the last one: Tether's prompt
    post(reply('PRIVATE REPLY')); end(); end();
    await until(async () => (await rows()).length === journalBefore + 3, 'three notes saved');
    assert.equal(calls.length, before + 1, 'one call for the turn');
    assert.equal(calls.at(-1).tools, undefined, 'no tools');
    assert.doesNotMatch(asked2(), /Ali ile|PRIVATE REPLY|portu 5[234]|ghp_|5730/, 'only the new messages that the user typed');
    assert.deepEqual((await rows()).slice(-3).map((r) => [r.op, r.actor]), Array(3).fill(['add', 'suggest']));
    for (const [file, port, at] of [[mainOf(scope.dir), 5700, 0], [join(scope.dir, 'deploy.md'), 5710, 1], [mainOf(mem.store.GLOBAL.dir), 5720, 2]]) {
      assert.match(await readFile(file, 'utf8'), new RegExp(`Port ${port} is in use \\[source: session-gate #${facts[at].seq}; trial: yes; added: `));
    }

    // A call that runs: `start` holds the model's answer until `release()`.
    const start = async (...texts) => {
      let release; hold = new Promise((resolve) => { release = () => { hold = undefined; resolve(); }; });
      const count = calls.length; const sent2 = texts.map((text) => type(text)); end();
      await until(() => calls.length === count + 1, `the call for ${texts[0]}`);
      return { release, sent: sent2, signal: calls.at(-1).signal };
    };
    // A new turn does not stop it. The message of that turn is read when the call ends; the one of a turn that still runs, or
    // that was stopped, is not.
    {
      const run = await start('Yeni portu 5810');
      post(ev('turn/start', {})); type('Sonraki portu 5820'); end(); post(ev('turn/start', {})); type('Suren portu 5830');
      assert.equal(run.signal.aborted, false, 'a new turn does not stop the call');
      const count = calls.length; run.release();
      await noted(5820, 'the message that waited, without another turn');
      assert.match(await memoryText(), /Port 5810/); assert.doesNotMatch(asked2(), /User: .*5810/);
      end('cancelled'); await quiet(count + 1, 'one more call'); assert.doesNotMatch(await memoryText(), /Port 5830/);
    }
    // A withdrawn message (rollback, rewind) stops it: nothing of it is saved, and a new call reads the message that stays.
    for (const [kind, kept, gone] of [[ROLLBACK_SOURCE, 5910, 5911], [REWIND_SOURCE, 5920, 5921]]) {
      const run = await start(`Kalan portu ${kept}`, `Silinen portu ${gone}`);
      post(marker(kind, [run.sent[1].seq]));
      assert.equal(run.signal.aborted, true, `${kind} stops the call`);
      run.release();
      await noted(kept, `${kind}: the message that stays`);
      assert.doesNotMatch(asked2(), new RegExp(String(gone)), `${kind}: the withdrawn message is not read again`);
      assert.doesNotMatch(await memoryText(), new RegExp(`Port ${gone}`), `${kind}: and it makes no note`);
    }
    // Withdrawn while the save waits for another save: nothing is saved.
    {
      let open; const other = mem.store.batch([scope], () => new Promise((resolve) => { open = resolve; }));
      const count = calls.length; const sent3 = type('Bekleyen portu 5930'); end();
      await until(() => calls.length === count + 1, 'the call'); await tick(50);
      post(marker(ROLLBACK_SOURCE, [sent3.seq])); open(); await other;
      await mem.store.batch([scope], async () => {}); // the saves run in order: the waiting one has ended
      assert.doesNotMatch(await memoryText(), /Port 5930/);
    }
    // Withdrawn while the notes are written: the batch puts the files back, and only the message that stays makes a note.
    {
      const batch = mem.store.batch; const run = await start('Kalan portu 5935', 'Yazilirken portu 5936');
      mem.store.batch = (scopes, job) => { mem.store.batch = batch; return batch(scopes, (now) => { let n = 0;
        return job({ ...now, add: async (a) => { const r = await now.add(a); if (n++ === 0) post(marker(ROLLBACK_SOURCE, [run.sent[1].seq])); return r; } }); }); };
      const count = calls.length; run.release();
      await until(() => calls.length === count + 1, 'one more call'); await noted(5935, 'the message that stays'); await settled();
      assert.doesNotMatch(await memoryText(), /Port 5936/); assert.equal((await memoryText()).split('Port 5935').length, 2, 'once');
    }
    // A closed chat (dsh drops its agent) keeps its note: the call reads the saved chat.
    {
      const run = await start('Kapatilan portu 5937');
      hooks['agent/disposed']({ agent: { id: 'session-gate', session: { header: sessions['session-gate'].header } } });
      run.release(); await noted(5937, 'the note of the closed chat');
    }
    // A turn that ends while a client's own call runs is read when that call ends.
    {
      let release; hold = new Promise((resolve) => { release = () => { hold = undefined; resolve(); }; });
      const count = calls.length; const manual = call(MEMORY_SUGGEST_PATH, { sessionId: 'session-gate' });
      await until(() => calls.length === count + 1, 'the manual call');
      type('Elle portu 5938'); end(); release(); assert.equal((await manual).status, 200);
      await noted(5938, 'the turn that waited for it');
    }
    // A fork: its copy of the parent's messages makes no note.
    {
      sessions['session-gate-fork'] = { events: [], header: { cwd: project } };
      type('Ebeveyn portu 5939', undefined, 'session-gate-fork'); sessions['session-gate-fork'].inheritedEventCount = 1;
      type('Dal portu 5941', undefined, 'session-gate-fork'); end('completed', 'session-gate-fork');
      await noted(5941, 'the note of the fork'); assert.doesNotMatch(asked2(), /5939/);
    }
    // The switch and "memory off for this chat" stop it too.
    for (const [port, off, back] of [[5940, () => toggle(false), () => toggle(true)],
      [5950, () => call(MEMORY_CHAT_PATH, { sessionId: 'session-gate', off: true }), () => call(MEMORY_CHAT_PATH, { sessionId: 'session-gate', off: false })]]) {
      const run = await start(`Kapanan portu ${port}`);
      await off(); assert.equal(run.signal.aborted, true);
      run.release(); await tick(50); await back(); end(); await settled();
      assert.doesNotMatch(await memoryText(), new RegExp(`Port ${port}`));
    }
    // The last note cannot be written: no note of the turn stays, no journal row, and the log has no text of the chat.
    {
      answer = byPort({ 5961: { global: true } });
      const was = await memoryText(); const count = (await rows()).length; warned.length = 0;
      const run = await start('Yazilamayan portu 5960', 'Genel portu 5961');
      await chmod(mem.store.GLOBAL.dir, 0o500);
      try { run.release(); await until(() => warned.length > 0, 'the failure is logged'); } finally { await chmod(mem.store.GLOBAL.dir, 0o700); }
      assert.equal(await memoryText(), was, 'all or none'); assert.equal((await rows()).length, count);
      assert.match(warned.join(), /no automatic notes for session-gate: E(ACCES|PERM)$/); assert.doesNotMatch(warned.join(), /596/);
      const n = calls.length; end(); await quiet(n, 'a failed call is not repeated');
      warned.length = 0; answer = 'sorry, no list 5970'; type('Bozuk portu 5970'); end();
      await until(() => warned.length > 0, 'a bad answer is logged'); assert.match(warned.join(), /session-gate: bad-answer$/); assert.doesNotMatch(warned.join(), /5970|sorry/);
      answer = '{"suggestions":[]}';
    }

    // Notes on trial. `turn` is one finished turn of a chat, up to the end of its save; the model answers with `make(L, T)`,
    // where L gives the number of a chat line and T the number of a note on trial.
    {
      const number = (letter, kind) => (req) => (text) => Number(new RegExp(`^\\[${letter}(\\d+)\\] ${kind}${text}`, 'm').exec(req)?.[1]);
      const lineOf = number('L', 'User: .*'); const trialOf = number('T', '\\((?:project|global)\\) ');
      const replies = (make) => (req) => JSON.stringify({ suggestions: [], ...make(lineOf(req), trialOf(req)) });
      const saved = async () => { await tick(50); await mem.store.batch([scope], async () => {}); }; // the saves run in order
      const turn = async (id, text, make) => {
        sessions[id] ??= { events: [], header: { cwd: project } };
        answer = replies(make); const count = calls.length; const sent = type(text, undefined, id); end('completed', id);
        await until(() => calls.length === count + 1, text); await saved();
        return sent.seq;
      };
      const learn = (id, port, extra = {}) => turn(id, `Staging portu ${port}`, (L) => ({ suggestions: [{ text: `Port ${port} is in use`, line: L(`Staging portu ${port}`), ...extra }] }));
      const again = (id, port, extra = {}) => turn(id, `Yine staging portu ${port}`, (L, T) => ({ confirmed: [{ note: T(`Port ${port} is in use`), line: L(`Yine staging portu ${port}`), ...extra }] }));
      const notes = async (port) => (await memoryText()).split('\n').filter((l) => l.startsWith(`- Port ${port} is in use [`));
      const lasting = (id, seq2) => new RegExp(`\\[source: ${id} #${seq2}; added: `);
      const tried = (id, seq2, fork = '') => new RegExp(`\\[source: ${id} #${seq2}; trial: yes; ${fork}added: `);
      const one = async (port, pattern, why) => { const got = await notes(port); assert.equal(got.length, 1, `${why}: ${got}`); assert.match(got[0], pattern, why); };
      const recall = (query) => mem.tools.find((t) => t.name === 'memory_recall').execute({ query }, { agent: { id: 'session-a', session: { header: { cwd: project } } } });

      // One event: the note is on trial. It is not in the prompt (only the count) and not in AGENTS.md; memory_recall has it.
      const first = await learn('session-a', 6000);
      await one(6000, tried('session-a', first), 'a new note is on trial');
      const count = trialNotes(mem.store, scope).filter((n) => n.scope === scope).length;
      assert.doesNotMatch(memorySection(mem.store, scope), /Port 6000/); assert.match(memorySection(mem.store, scope), new RegExp(`\\(Entries on trial that are not shown here: ${count}\\. `));
      assert.doesNotMatch(exportSection(mem.store.load(scope)), /Port 6000/);
      assert.match(await recall('6000'), /Port 6000 is in use \[source: session-a #\d+; trial: yes; /);

      // The same chat on the same day, and a fork of it on the same day (Redo, Branch): still one event.
      await again('session-a', 6000);
      assert.match(asked2(), /Notes on trial:\n(?:.*\n)*\[T\d+\] \(project\) Port 6000 is in use/); assert.doesNotMatch(asked2(), /^- \(project\) Port 6000/m, 'not with the saved notes');
      await one(6000, tried('session-a', first), 'the same chat on the same day');
      sessions['session-a-branch'] = { events: [], header: { cwd: project, parentSession: 'session-a' } };
      await again('session-a-branch', 6000); await one(6000, tried('session-a', first), 'a branch on the same day');
      sessions['session-a-redo'] = { events: [ev('user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: 'The copy' }] })], header: { cwd: project }, inheritedEventCount: 1 };
      await turn('session-a-redo', 'Yine staging portu 6000', (L, T) => ({ confirmed: [{ note: T('Port 6000 is in use'), line: L('Yine staging portu 6000') }] }));
      await one(6000, tried('session-a', first), 'a redo on the same day');
      // The other way round: a note that came from a fork, said again on the same day in its parent chat.
      const forked = await learn('session-a-branch', 6005);
      await one(6005, tried('session-a-branch', forked, 'fork: yes; '), 'a note of a branch'); await again('session-a', 6005);
      await one(6005, tried('session-a-branch', forked, 'fork: yes; '), 'the parent on the same day');

      // Another chat: lasting, with that message as its source, and in the prompt.
      const second2 = await again('session-b', 6000);
      await one(6000, lasting('session-b', second2), 'another chat makes it lasting');
      assert.match(memorySection(mem.store, scope), /Port 6000 is in use/); assert.match(exportSection(mem.store.load(scope)), /Port 6000 is in use/);
      assert.deepEqual((await rows()).slice(-1).map((r) => [r.op, r.actor, /trial: yes/.test(r.before), /trial/.test(r.after)]), [['replace', 'suggest', true, false]]);
      // No automatic call changes or removes a lasting note: it has no number, and an answer with its text does nothing.
      const kept = await memoryText();
      await turn('session-c', 'Artik staging portu 6000 degil', (L) => ({ suggestions: [{ text: 'port 6000 is in use', line: 1 }], wrong: [{ note: 'Port 6000 is in use', line: L('Artik') }] }));
      assert.doesNotMatch(asked2(), /\[T\d+\] \(project\) Port 6000/); assert.equal(await memoryText(), kept);

      // Another day in the same chat (the assistant's chat runs for weeks), also for a fork.
      for (const [port, id, fork] of [[6010, 'session-a', false], [6011, 'session-day', true]]) {
        if (fork) sessions[id] = { events: [], header: { cwd: project, parentSession: 'session-a' } };
        await learn(id, port);
        const file = mainOf(scope.dir); const text = await readFile(file, 'utf8');
        await writeFile(file, text.replace(new RegExp(`(Port ${port} is in use \\[.*added: )[\\d-]+`), '$12026-01-05'));
        await one(port, /trial: yes; (?:fork: yes; )?added: 2026-01-05\]/, 'an older note on trial');
        if (!fork) { // the message that made the note, read again on another day, is still one event
          const first2 = sessions[id].events.findLast((e) => e.type === 'user/message'); const count2 = calls.length;
          answer = replies((L, T) => ({ confirmed: [{ note: T(`Port ${port} is in use`), line: L(`Staging portu ${port}`) }] }));
          hooks['session/event']({ id, header: sessions[id].header }, first2); end('completed', id); await until(() => calls.length === count2 + 1, 'the same message'); await saved();
          await one(port, /trial: yes; added: 2026-01-05\]/, 'the same message read twice');
        }
        await one(port, lasting(id, await again(id, port)), 'another day makes it lasting');
      }
      // A rule for the future is lasting at once: a new note, and one that is on trial.
      await one(6020, lasting('session-a', await learn('session-a', 6020, { rule: true })), 'a rule');
      await learn('session-a', 6021); await one(6021, lasting('session-a', await again('session-a', 6021, { rule: true })), 'said again as a rule in the same chat');
      // A global note on trial is confirmed from another project, and stays global. A note with a topic keeps its topic.
      await learn('session-a', 6030, { global: true }); await learn('session-a', 6031, { topic: 'deploy' });
      const other = join(root, 'acme-api'); await mkdir(other); sessions['session-api'] = { events: [], header: { cwd: other } };
      const third = await again('session-api', 6030);
      assert.match(await readFile(mainOf(mem.store.GLOBAL.dir), 'utf8'), new RegExp(`Port 6030 is in use ${lasting('session-api', third).source}`));
      const fourth = await again('session-b', 6031);
      assert.match(await readFile(join(scope.dir, 'deploy.md'), 'utf8'), new RegExp(`Port 6031 is in use ${lasting('session-b', fourth).source}`)); assert.equal((await notes(6031)).length, 1);
      // The words of a note on trial, said again word for word: the Python check still gives them to the model.
      await turn('session-a', 'Staging portu 6040 kullanimda', (L) => ({ suggestions: [{ text: 'Staging portu 6040 kullanimda', line: L('Staging portu 6040') }] }));
      const same = await turn('session-b', 'Staging portu 6040 kullanimda', (L) => ({ suggestions: [{ text: 'Staging portu 6040 kullanimda', line: L('Staging portu 6040') }] }));
      assert.match(await memoryText(), new RegExp(`- Staging portu 6040 kullanimda ${lasting('session-b', same).source}`));
      // A repeat or a correction without any sign of a lasting fact still goes to the model, because it shares words with the note.
      const HOST = 'The staging server is on Hetzner'; const hetzner = async () => (await memoryText()).split('\n').filter((l) => l.startsWith(`- ${HOST} [`));
      const learnHost = () => turn('session-a', 'We use Hetzner for the staging server', () => ({ suggestions: [{ text: HOST, line: 1 }] }));
      for (const [text, start] of [['That is wrong: the staging server is not on Hetzner', 'That is wrong'], ['Bu yanlış, staging sunucusu Hetzner değil', 'Bu yanl']]) {
        await learnHost(); assert.match((await hetzner())[0], /trial: yes/);
        await turn('session-b', text, (L, T) => ({ wrong: [{ note: T(HOST), line: L(start) }] })); assert.deepEqual(await hetzner(), [], text);
      }
      await learnHost(); const repeated = await turn('session-b', 'the staging server is on Hetzner', (L, T) => ({ confirmed: [{ note: T(HOST), line: L('the staging server') }] }));
      assert.match((await hetzner())[0], lasting('session-b', repeated), 'a plain repeat'); assert.equal((await hetzner()).length, 1);
      const n2 = calls.length; type('Dosyaya bakıver', undefined, 'session-b'); end('completed', 'session-b'); await quiet(n2, 'no sign and no shared word: no call');
      // A rule for later work has no other sign: the Python check knows "from now on" and "bundan sonra".
      for (const [text, note] of [['From now on answer in English', 'The user wants answers in English'], ['Bundan sonra raporlar tek sayfa olsun', 'Raporlar tek sayfa olur']]) {
        const at = await turn('session-b', text, (L) => ({ suggestions: [{ text: note, line: L(text.slice(0, 8)), rule: true }] }));
        assert.match(await memoryText(), new RegExp(`- ${note} ${lasting('session-b', at).source}`));
      }
      // A message that contradicts a note on trial removes it, and the new fact is on trial.
      await learn('session-a', 6050);
      const fifth = await turn('session-b', 'Staging portu 6050 degil, 6051', (L, T) => ({ wrong: [{ note: T('Port 6050 is in use'), line: L('Staging portu 6050') }], suggestions: [{ text: 'Port 6051 is in use', line: 1 }] }));
      assert.deepEqual(await notes(6050), []); await one(6051, tried('session-b', fifth), 'the new fact');

      // What changes while the call runs wins: a note that went, that has other words now, or that is lasting now stays so.
      for (const port of [6060, 6061, 6062]) await learn('session-a', port);
      {
        let release2; hold = new Promise((resolve) => { release2 = () => { hold = undefined; resolve(); }; });
        const count2 = calls.length; sessions['session-late'] = { events: [], header: { cwd: project } };
        answer = replies((L, T) => ({ confirmed: [6060, 6061].map((p) => ({ note: T(`Port ${p} is in use`), line: L('Hepsi') })), wrong: [{ note: T('Port 6062 is in use'), line: L('Hepsi') }] }));
        type('Hepsi portu 6060', undefined, 'session-late'); end('completed', 'session-late'); await until(() => calls.length === count2 + 1, 'the call');
        await mem.store.remove({ scope, match: 'Port 6060 is in use', actor: 'agent' });
        await mem.store.replace({ scope, match: 'Port 6061 is in use', text: 'Port 6061 is free', actor: 'agent' });
        await mem.store.add({ scope, text: 'Port 6062 is in use', actor: 'agent' });
        const now = await memoryText(); assert.doesNotMatch(now, /Port 606\d.*trial/);
        release2(); await saved(); assert.equal(await memoryText(), now, 'the user\'s own change stays');
      }
      // All or none: the removed, the confirmed and the new notes come back when the last file cannot be written.
      await learn('session-a', 6070); await learn('session-a', 6071);
      {
        const was = await memoryText(); const count3 = (await rows()).length; warned.length = 0;
        await chmod(mem.store.GLOBAL.dir, 0o500);
        try {
          await turn('session-b', 'Staging portu 6070 oldu', (L, T) => ({ wrong: [{ note: T('Port 6070 is in use'), line: 1 }], confirmed: [{ note: T('Port 6071 is in use'), line: 1 }], suggestions: [{ text: 'Port 6072 is in use', line: 1, global: true }] }));
          await until(() => warned.length > 0, 'the failure is logged');
        } finally { await chmod(mem.store.GLOBAL.dir, 0o700); }
        assert.equal(await memoryText(), was); assert.equal((await rows()).length, count3);
      }
      // The user's own save makes a note on trial lasting: Accept in a client (that request shows no notes on trial), and
      // memory_remember, with the same words or with replace.
      await learn('session-a', 6080); await learn('session-a', 6081); await learn('session-a', 6082);
      answer = replies((L) => ({ suggestions: [{ text: 'Port 6080 is in use', line: L('Staging portu 6080'), rule: true }] }));
      const offer = await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-a' });
      assert.doesNotMatch(asked2(), /Notes on trial|Port 6080/); assert.deepEqual(offer.body.suggestions.map((x) => x.text), ['Port 6080 is in use']);
      assert.equal('rule' in offer.body.suggestions[0], false, 'a client gets no key that it does not know');
      assert.match((await notes(6080))[0], /trial: yes/, 'nothing changes before Accept');
      assert.equal((await call(MEMORY_SUGGEST_PATH, { accept: { id: offer.body.id, index: 0 } })).body.saved, true);
      const remember = (args) => mem.tools.find((t) => t.name === 'memory_remember').execute(args, { agent: { id: 'session-a', session: { header: { cwd: project } } } });
      await remember({ text: 'Port 6081 is in use' }); await remember({ text: 'Port 6082 is free', replace: 'Port 6082 is in use' });
      for (const port of [6080, 6081]) await one(port, /\[source: session-a[^;]*; added: /, 'saved by the user');
      assert.match(await memoryText(), /Port 6082 is free \[(?!.*trial)/); assert.deepEqual(await notes(6082), []);
      // The request gives the newest notes on trial that fit, with their numbers in the whole list.
      {
        const many = Array.from({ length: 400 }, (_, i) => ({ text: `Note ${i + 1} ${'x'.repeat(100)}`, meta: { trial: 'yes' }, scope }));
        const req = memorySuggestRequest(mem.store, scope, [{ who: 'user', text: 'x', seq: 1 }], many);
        assert.ok(req.trialsFrom > 0 && req.trialsFrom < 400); assert.match(req.text, new RegExp(`^\\[T${req.trialsFrom + 1}\\] \\(project\\) Note ${req.trialsFrom + 1} `, 'm')); assert.match(req.text, /^\[T400\] \(project\) Note 400 /m);
        assert.doesNotMatch(req.text, new RegExp(`Note ${req.trialsFrom} x`));
        // An old note that the message is about is shown, also when the newest ones alone fill the request.
        const old = { text: HOST, meta: { trial: 'yes' }, scope }; const { trials: sorted } = aboutTrials(['the staging server is not on Hetzner'], [], [old, ...many]);
        const shown = (list) => /^\[T(\d+)\] \(project\) The staging server is on Hetzner$/m.exec(memorySuggestRequest(mem.store, scope, [{ who: 'user', text: 'x', seq: 1 }], list).text)?.[1];
        assert.deepEqual([shown([old, ...many]), shown(sorted)], [undefined, '401']);
        assert.doesNotMatch(memorySuggestRequest(mem.store, scope, [{ who: 'user', text: 'x', seq: 1 }]).text, /on trial/i);
      }
      answer = '{"suggestions":[]}';
    }
    ctx.subprocess = undefined;
    const open = await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-gate' });
    assert.equal(open.status, 200, JSON.stringify(open.body));
    assert.match(calls.at(-1).messages[0].content[0].text, /Dosyaya bakıver/, 'gate unavailable: every line goes (fail-open)');
  }
  // One call per chat at a time; an accept while another memory action runs → 409 busy.
  answer = '{"suggestions":[{"text":"Use the staging box first","line":1}]}';
  let release; hold = new Promise((r) => { release = r; });
  const running = call(MEMORY_SUGGEST_PATH, { sessionId: 'session-fork' });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal((await call(MEMORY_SUGGEST_PATH, { sessionId: 'session-fork' })).status, 409, 'one call per chat');
  const editing = call(MEMORY_EDIT_PATH, { preview: { project: scope.id, text: 'x' } });
  await new Promise((r) => setTimeout(r, 20));
  release(); hold = undefined;
  const second = (await running).body; await editing;
  hold = new Promise((r) => { release = r; });
  const editing2 = call(MEMORY_EDIT_PATH, { preview: { project: scope.id, text: 'y' } });
  await new Promise((r) => setTimeout(r, 20));
  const busy = await call(MEMORY_SUGGEST_PATH, { accept: { id: second.id, index: 0 } });
  assert.equal(busy.status, 409); assert.equal(busy.body.busy, 'preview');
  release(); hold = undefined; await editing2;
  assert.equal((await call(MEMORY_SUGGEST_PATH, { accept: { id: second.id, index: 0 } })).status, 200, 'after the other action ends');

  // Client (real client.js, fake React): the Settings switch only.
  {
    const memStore = new Map();
    globalThis.localStorage = { getItem: (k) => (memStore.has(k) ? memStore.get(k) : null), setItem: (k, v) => memStore.set(k, String(v)) };
    let enabled = true; const urls = [];
    globalThis.fetch = async (url, init) => {
      urls.push(url);
      if (url === '/api/composer-plus.memory') return Response.json({ on: true });
      if (url === MEMORY_SUGGEST_AUTO_PATH) { if (init?.body) enabled = JSON.parse(init.body).on; return Response.json({ on: enabled }); }
      return new Response('{}', { status: 404 });
    };
    let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, confirm: () => { throw new Error('the switch asks nothing'); } };
    eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
    let cur;
    const React = { Fragment: 'F', createElement: (t, p, ...c) => ({ t, p: p ?? {}, c: c.flat() }),
      useState: (v) => { const i = cur.si++; const st = cur.state; if (!(i in st)) st[i] = v; return [st[i], (x) => { st[i] = typeof x === 'function' ? x(st[i]) : x; }]; },
      useRef: (v) => ({ current: v }), useEffect: (f) => { f(); }, useLayoutEffect: () => {}, useSyncExternalStore: (_, get) => get() };
    const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Input: 'Input', Modal: 'Modal', Button: 'Button' } : {}));
    const live = new Map(); let next = 0;
    plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
      slots: { inject: (n, f) => { const off = f(); return () => off(); }, register: (o, C) => { const key = next++; live.set(key, [o, C]); return () => live.delete(key); } } });
    await new Promise((r) => setTimeout(r, 20));
    const [opts, Settings] = [...live.values()].find(([o]) => o.id === 'composer-plus');
    const section = opts.inject(); const inst = { state: [] };
    const row = () => { cur = inst; inst.si = 0; return Settings({ useComposerPlusToggles: (f) => f(section.hooks.composerPlusToggles.getSnapshot()), setFeature: section.setFeature, memory: section.memory, t: (k) => k }).c.find((r) => r?.p?.key === 'memorySuggest').c[2].p; };
    const ids = () => [...live.values()].map(([o]) => String(o.id ?? o.key)).sort();
    const shown = ids();
    assert.equal(row().checked, true, 'on by default');
    assert.deepEqual(shown.filter((id) => id.startsWith('memory-suggest')), [], 'no window and no watcher');
    for (const on of [false, true]) {
      row().onChange(on); await new Promise((r) => setTimeout(r, 10));
      assert.equal(enabled, on, 'saved on the Host, without a question'); assert.equal(row().checked, on); assert.deepEqual(ids(), shown);
    }
    assert.deepEqual(urls.filter((u) => u.startsWith(MEMORY_SUGGEST_PATH) && u !== MEMORY_SUGGEST_AUTO_PATH), [], 'the browser asks for no suggestions');
  }
  console.log('memory suggest checks passed');
} finally { await rm(root, { recursive: true, force: true }); }
