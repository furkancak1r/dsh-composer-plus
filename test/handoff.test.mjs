// Continue in a new chat (Host half). `POST {sessionId}`: one call to the chat's own model writes a handoff note from the
// chat's own events (a fork's copied events and steps withdrawn by Turn rollback or dsh-rewind left out; /compact kept).
// `POST {sessionId, note, start: true}`: a new chat in the same project (its sidebar group) gets the note and a link to the
// old chat as its first message; a failed send archives the new chat (all or none). One action per chat at a time.
// After the message went, the Host keeps the time (movedStore), so that the approvals that wait in the old chat end.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installHandoff, handoffInput, handoffMessage, movedStore, sessionLink, HANDOFF_PATH, HANDOFF_NOTE_MAX, SIDE_LEAD } from '../index.js';
import { WORDS_END, WORDS_HANDOFF_NOTE, WORDS_START } from '../src/user-words.mjs';

// The store of the moves (H15, error review of 2026-12-30): one owner-only file, read again after a restart. A record
// lives 24 hours, as an approval does. A damaged file is empty, and a failed save is logged and still counts in this run.
{
  const dir = mkdtempSync(join(tmpdir(), 'cp-moved-')); const file = join(dir, 'state', 'moved.json');
  try {
    let now = 1_000_000_000; const logged = []; const open = () => movedStore(file, { now: () => now, log: (text) => logged.push(text) });
    const store = open(); await store.ready;
    assert.equal(store.at('s1'), 0, 'no record'); assert.equal(store.at('constructor'), 0, 'a name of every object is no record');
    await Promise.all([store.add('s1'), store.add('s2')]);
    assert.equal(store.at('s1'), now); assert.equal(store.at('s2'), now, 'two moves at once: both stay');
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { s1: now, s2: now }); assert.equal((statSync(file).mode & 0o777).toString(8), '600');
    now += 3_600_000; await store.add('s1');
    const again = open(); await again.ready; assert.equal(again.at('s1'), now, 'a new start reads the newest move'); assert.equal(again.at('s2'), now - 3_600_000);
    now += 23 * 3_600_000; assert.equal(again.at('s2'), 0, 'after 24 hours: no record'); assert.equal(again.at('s1'), now - 23 * 3_600_000);
    await again.add('s3'); assert.deepEqual(Object.keys(JSON.parse(readFileSync(file, 'utf8'))).sort(), ['s1', 's3'], 'an old record leaves the file');
    now -= 2 * 3_600_000; assert.equal(again.at('s3'), 0, 'a time that is still to come (the clock went back) ends no approval'); now += 2 * 3_600_000;
    for (const text of ['{broken', '[]', 'null', '{"s1":"x","s2":null,"s3":-5}']) { writeFileSync(file, text); const damaged = open(); await damaged.ready; for (const id of ['s1', 's2', 's3']) assert.equal(damaged.at(id), 0, text); }
    rmSync(join(dir, 'state'), { recursive: true }); writeFileSync(join(dir, 'state'), 'a file where the folder must be');
    assert.equal(logged.length, 0); await again.add('s4'); assert.equal(again.at('s4'), now, 'a failed save counts in this run'); assert.equal(logged.length, 1, 'and is logged');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

let seq = 0;
const ev = (type, data, extra = {}) => ({ seq: ++seq, time: seq, type, data, ...extra });
const user = (text, kind = 'user') => ev('user/message', { source: { kind }, content: [{ type: 'text', text }] });
const reply = (text) => ev('assistant/message', { message: { content: [{ type: 'reasoning', text: 'hidden thoughts' }, { type: 'text', text }] } });
const call = (name, args) => ev('tool/call', { callId: `c${seq + 1}`, name, arguments: JSON.stringify(args) });
const marker = (kind, from, to) => ev('user/message', { source: { kind }, content: [{ type: 'text', text: '(empty message)' }] }, { sourceEventSeqs: [from, to] });

// The input: own events, both withdraw kinds out, /compact kept, a fork's copy out.
const parent = [user('PARENT ASK'), reply('PARENT REPLY')];
const own = [user('Add a logout button'), reply('Added src/logout.ts.'), call('bash', { command: 'npm test' }),
  user('WITHDRAWN ONE'), reply('WITHDRAWN REPLY')];
own.push(marker('composer-plus-rollback', own[3].seq, own[4].seq));
own.push(user('REWOUND')); own.push(marker('dsh-rewind', own.at(-1).seq, own.at(-1).seq));
own.push(ev('user/message', { source: { kind: 'compact-checkpoint' }, content: [{ type: 'text', text: 'summary' }] }, { sourceEventSeqs: [own[0].seq, own[1].seq] }));
const events = [...parent, ...own];
const input = handoffInput(events, parent.length);
assert.match(input, /User: Add a logout button\n\nAgent: Added src\/logout\.ts\.\n\nTool call bash: \{"command":"npm test"\}/);
for (const gone of ['PARENT', 'WITHDRAWN', 'REWOUND', 'hidden thoughts']) assert.ok(!input.includes(gone), `no ${gone}`);
assert.equal(sessionLink('s1'), 'dsh-session:InMxIg', 'dsh\'s link form (base64url of the JSON id)');
assert.equal(handoffMessage('  Task\n- x  \n', 'dsh-session:InMxIg'), 'Task\n- x\n\nContinue this work. The earlier chat, for reference only: dsh-session:InMxIg');

// The route, with fake dsh services.
const routes = new Map();
const asked = [];
let answer = '<think>x</think>## Task\n- Add a logout button\n## Next action\n- Write a test';
let gate = () => Promise.resolve();
const llm = {
  prepareCall: async (route, signal, configure) => ({
    config: { ...route, ...configure({}, { reasoning: { efforts: [{ id: 'low' }] }, defaultMaxTokens: 64000 }) },
    async *stream(request) { asked.push(request); await gate(request.signal); if (request.signal?.aborted) { yield { type: 'finish', reason: { kind: 'aborted' } }; return; } yield { type: 'text-delta', text: answer }; yield { type: 'finish', reason: { kind: 'stop' } }; },
  }),
  listProviders: () => [{ id: 'chat', name: 'Chat' }], listModels: async () => [{ provider: 'chat', id: 'big', name: 'Big' }],
};
let origin = 'user';
let observed = { header: { cwd: '/work/acme' }, inheritedEventCount: parent.length, events: [ev('request/header', { header: { config: { provider: 'chat', model: 'big' } } }), ...events] };
observed.inheritedEventCount = parent.length + 1;
const created = []; const prompts = []; const archived = [];
let promptFails = false;
const services = { llm, agentDefaultModel: { currentSelection: () => ({ provider: 'chat', model: 'big' }) },
  workspaceRegistry: { list: () => [{ id: 'w1', sessionIds: ['s1'] }], archiveSession: async (id, o) => { archived.push([id, o]); } } };
const installed = {
  get: (name) => services[name],
  connection: { fetch: { register: (r) => routes.set(r.path, r) } },
  sessionQuery: { observeSession: async () => ({ ...observed, header: { ...observed.header, origin }, [Symbol.dispose]() {} }) },
  sessionController: {
    create: async (o) => { created.push(o); return { sessionId: `new${created.length}` }; },
    resolveAgent: async (id) => ({ agent: { id } }),
    prompt: async (p) => { if (promptFails) throw new Error('queue refused'); prompts.push(p); },
  },
};
const moves = []; // [the old chat, the messages sent by then]
installHandoff(installed, '/tmp/unused-home', { add: async (id) => { moves.push([id, prompts.length]); } });
const post = async (body) => {
  const r = await routes.get(HANDOFF_PATH).fetch(new Request(`http://h${HANDOFF_PATH}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { status: r.status, data: await r.json() };
};
for (const body of ['nope', 'null', '[]', {}, { sessionId: '' }, { sessionId: 's1', start: true }, { sessionId: 's1', note: 'x' }, { sessionId: 's1', note: '  ', start: true },
  { sessionId: 's1', note: 'x'.repeat(HANDOFF_NOTE_MAX + 1), start: true }, { sessionId: 's1', note: 'x', start: 'yes' }, { sessionId: 's1', extra: 1 }]) {
  assert.equal((await post(body)).status, 400, JSON.stringify(body).slice(0, 60));
}
assert.equal(asked.length + created.length, 0, 'nothing done for a bad request');

// The note: the chat's model, lowest effort, the own events only; nothing is created.
let r = await post({ sessionId: 's1' });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.deepEqual(r.data, { note: '## Task\n- Add a logout button\n## Next action\n- Write a test', model: 'big' });
assert.equal(asked[0].model, 'big'); assert.equal(asked[0].reasoningEffort, 'low');
assert.match(asked[0].system, /Task, Outputs, Completed, Decisions, Open issues, Next action/); assert.match(asked[0].system, /Never invent/);
const sent = asked[0].messages[0].content[0].text;
assert.ok(sent.includes('Add a logout button') && !sent.includes('PARENT') && !sent.includes('WITHDRAWN'), 'own, not withdrawn');
assert.equal(created.length, 0, 'a note creates no chat');
assert.deepEqual(moves, [], 'a note moves nothing');

// Review finding P2-3: a newer note stops the older call (a closed dialog never locks the chat); a start waits while a
// note runs and runs to its end; another chat is not blocked.
let release;
gate = (signal) => new Promise((res) => { release = res; signal?.addEventListener?.('abort', res); });
const slow = post({ sessionId: 's1' });
await new Promise((res) => setTimeout(res, 10));
const older = asked.at(-1);
assert.equal((await post({ sessionId: 's1', note: 'x', start: true })).status, 409, 'no start while a note is written');
gate = () => Promise.resolve();
assert.equal((await post({ sessionId: 's2' })).status, 200, 'another chat');
assert.equal(older.signal.aborted, false, 'another chat does not stop it');
r = await post({ sessionId: 's1' });
assert.equal(r.status, 200, 'a newer note runs at once'); assert.equal(older.signal.aborted, true, 'and stops the older call');
assert.deepEqual(await slow, { status: 409, data: { error: 'a newer handoff note replaced this one' } });
{ // A page that leaves stops its own call; the chat is free again.
  gate = (signal) => new Promise((res) => signal?.addEventListener?.('abort', res));
  const page = new AbortController();
  const left = routes.get(HANDOFF_PATH).fetch(new Request('http://h', { method: 'POST', body: JSON.stringify({ sessionId: 's1' }), signal: page.signal })).catch(() => 'gone');
  await new Promise((res) => setTimeout(res, 10)); page.abort(); await left;
  gate = () => Promise.resolve();
  assert.equal((await post({ sessionId: 's1' })).status, 200, 'free after the page left');
}
// A start blocks a second start and a note of the same chat while it runs.
{ let go; const prompt = installed.sessionController.prompt;
  installed.sessionController.prompt = async (p) => { await new Promise((res) => { go = res; }); return prompt(p); };
  const first = post({ sessionId: 's1', note: 'n', start: true });
  await new Promise((res) => setTimeout(res, 10));
  assert.equal((await post({ sessionId: 's1', note: 'n', start: true })).status, 409);
  assert.equal((await post({ sessionId: 's1' })).status, 409, 'no note while the new chat starts');
  go(); assert.equal((await first).status, 200);
  installed.sessionController.prompt = prompt; created.length = 0; prompts.length = 0; moves.length = 0; }

// Start: a new chat in the same sidebar group with the edited note and the link; the old chat stays.
r = await post({ sessionId: 's1', note: '  My edited note  ', start: true });
assert.deepEqual(r, { status: 200, data: { sessionId: `new${created.length}` } });
assert.deepEqual(created.at(-1), { workspaceId: 'w1' });
assert.equal(prompts.at(-1).sessionId, 'new1'); assert.equal(prompts.at(-1).mode, 'queue');
assert.equal(prompts.at(-1).content[0].text, 'My edited note\n\nContinue this work. The earlier chat, for reference only: dsh-session:InMxIg');
assert.equal(archived.length, 0);
assert.deepEqual(moves, [['s1', 1]], 'the move is kept after the message went');
// A chat outside a sidebar group: its folder.
r = await post({ sessionId: 's9', note: 'n', start: true }); assert.deepEqual(created.at(-1), { cwd: '/work/acme' });
// All or none: a failed send archives the new chat and says so.
promptFails = true;
r = await post({ sessionId: 's1', note: 'n', start: true });
assert.equal(r.status, 502); assert.match(r.data.error, /queue refused; the new chat was archived/);
assert.deepEqual(archived.at(-1), [`new${created.length}`, { stopActivity: true }]);
assert.deepEqual(moves.map(([id]) => id), ['s1', 's9'], 'a failed start is no move: the approvals of the old chat stay');
promptFails = false;

// The newest message that the user typed goes between the note and the link, unchanged. The link stays last.
{ const saved = observed;
  const LINK = '\n\nContinue this work. The earlier chat, for reference only: dsh-session:InMxIg';
  const withBlock = (text, note = 'My note') => `${note}\n\n${WORDS_HANDOFF_NOTE}\n${WORDS_START}\n${text}\n${WORDS_END}${LINK}`;
  const said = (text, source) => ev('user/message', { source, content: [{ type: 'text', text }] });
  const typed = (text) => said(text, { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' });
  const served = (text) => said(text, { kind: 'user', rpcId: randomUUID() }); // a message of the Host (chat_send, a handover)
  const startText = async (list, inherited = 0) => {
    observed = { ...saved, inheritedEventCount: inherited, events: list };
    const res = await post({ sessionId: 's1', note: 'My note', start: true });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    return prompts.at(-1).content[0].text;
  };
  const ASK = 'Şu ekranı düzelt:  "başlık" kayıyor.\n\n  - iki  boşluk kalsın…';
  assert.equal(await startText([typed('Eski istek'), reply('ok'), typed(ASK), reply('done')]), withBlock(ASK), 'the newest typed message, unchanged');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    const list = [typed('Eski istek'), reply('ok'), typed(ASK)];
    list.push(marker(kind, list[2].seq, list[2].seq));
    assert.equal(await startText(list), withBlock('Eski istek'), `${kind}: a withdrawn message does not go`);
  }
  assert.equal(await startText([typed(ASK), reply('ok')], 2), `My note${LINK}`, "a fork: not its parent's message");
  assert.equal(await startText([served('Fix the footer.'), reply('ok')]), `My note${LINK}`, 'a chat without words of the user');
  // A chat that began with a handover or a task passes on the words that it got, until the user types there.
  const got = [served(withBlock(ASK, 'Older note')), reply('ok')];
  assert.equal(await startText(got), withBlock(ASK), 'the words of the first handover');
  assert.equal(await startText([...got, typed('Yeni istek')]), withBlock('Yeni istek'), 'a newer typed message');
  // The first message of a new branch, and the question of a side chat without the lead: the user typed both.
  const marked = (text) => said(text, { kind: 'user', rpcId: `typed-${randomUUID()}` });
  assert.equal(await startText([marked(ASK), reply('ok')]), withBlock(ASK), 'the first message of a new branch');
  assert.equal(await startText([typed('Üst sohbet'), reply('ok'), marked(`${SIDE_LEAD}${ASK}`), reply('ok')], 2), withBlock(ASK), 'the question of a side chat, without the lead');
  assert.equal(await startText([marked(ASK), reply('ok'), typed('Yeni istek')]), withBlock('Yeni istek'), 'a newer typed message in that chat');
  assert.equal(handoffMessage(`Task\n${WORDS_START}\ninvented\n${WORDS_END}`, 'dsh-session:InMxIg', 'Gerçek'), withBlock('Gerçek', 'Task\n\ninvented'), 'a note cannot bring its own markers');
  // The note route does not give the words to the browser: Start reads them again.
  observed = { ...saved, inheritedEventCount: 1, events: [saved.events[0], typed(ASK), reply('ok')] };
  r = await post({ sessionId: 's1' }); assert.deepEqual(Object.keys(r.data).sort(), ['model', 'note']);
  observed = saved; }

// Refusals: a subagent chat, a chat with no own messages (only a fork's copy), no model, a cut-off answer, a model error.
origin = 'subagent'; assert.equal((await post({ sessionId: 's1' })).status, 409); origin = 'user';
{ const saved = observed; observed = { ...saved, inheritedEventCount: saved.events.length };
  r = await post({ sessionId: 's1' }); assert.equal(r.status, 409); assert.match(r.data.error, /no messages of its own/); observed = saved; }
answer = '<think>only</think>'; r = await post({ sessionId: 's1' }); assert.equal(r.status, 502); answer = 'ok';
{ const prepare = llm.prepareCall;
  llm.prepareCall = async () => ({ config: {}, async *stream() { yield { type: 'text-delta', text: '## Task\n- half' }; yield { type: 'finish', reason: { kind: 'max-tokens' } }; } });
  r = await post({ sessionId: 's1' }); assert.equal(r.status, 502); assert.match(r.data.error, /token limit/);
  llm.prepareCall = async () => ({ config: {}, async *stream() { yield { type: 'finish', reason: { kind: 'error', failure: { message: 'rate limited' } } }; } });
  r = await post({ sessionId: 's1' }); assert.equal(r.status, 502); assert.equal(r.data.error, 'rate limited');
  llm.prepareCall = prepare; }
answer = 'x'.repeat(20000); r = await post({ sessionId: 's1' }); assert.equal(r.data.note.length, HANDOFF_NOTE_MAX, 'a long note is cut');
services.llm = undefined; assert.equal((await post({ sessionId: 's1' })).status, 409);
console.log('handoff checks passed');
