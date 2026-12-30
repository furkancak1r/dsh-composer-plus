// The first click on the Damon chat after a dsh start: its routes share one read of the stored log (src/host/chat-read.mjs).
// The invented dsh below reads as dsh's session query does (dsh-session-query observation.ts): it keeps the result of a read
// that ended, it does not join two reads that run, a start of an agent writes to the log before the chat is in memory, and
// a chat in memory is read without a decode. The test counts the decodes and holds each step.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const root = mkdtempSync(join(tmpdir(), 'cp-chat-read-'));
after(() => rmSync(root, { recursive: true, force: true }));
process.env.HOME = join(root, 'user'); process.env.USERPROFILE = process.env.HOME; // the folder of Assistant is in the home
process.env.DSH_HOME = join(root, 'first');
const { apply, ASSISTANT_PATH, ROLLBACK_PATH, ROLLBACK_SOURCE, SIDE_CHAT_PATH } = await import('../index.js');

const said = (seq, source, more) => ({ seq, type: 'user/message', data: { source: { kind: source } }, ...more });
const LOG = [said(0, 'user'), said(3, 'user'), said(5, ROLLBACK_SOURCE, { sourceEventSeqs: [3, 4] }), said(7, 'user')];
const gate = () => { let open; const passed = new Promise((r) => { open = r; }); return { passed, open }; };
const free = { passed: Promise.resolve() };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what) => { const end = Date.now() + 5000; while (!fn()) { if (Date.now() > end) throw new Error(`timed out: ${what}`); await pause(5); } };
const soon = (promise) => Promise.race([promise, pause(1000).then(() => 'it waits')]);

let homes = 0;
/** A plugin in an invented dsh with the stored chat `damon`. `hold`: the gates of a decode, of the time between the write to
 * the log and the chat in memory, and of the time until the agent is ready. */
async function start(hold = {}) {
  const home = join(root, `home-${++homes}`); process.env.DSH_HOME = home;
  mkdirSync(join(home, 'storages', 'dsh-composer-plus'), { recursive: true });
  writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'assistant.json'), JSON.stringify({ sessionId: 'damon' }));
  // The memory archive reads the chat once at the start of dsh, before it knows it. That read is not part of a click.
  writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'corvid-switch.json'), '{"on":false}');
  const s = { decodes: [], open: 0, starts: 0, hold: { decode: free, enter: free, ready: free, ...hold }, broken: false };
  const header = { id: 'damon', cwd: root }; const events = [...LOG]; let revision = 1; let memo; let resume;
  const sessions = new Map(); const agents = new Map(); const listeners = []; const routes = new Map();
  s.live = () => sessions.has('damon'); s.append = (e) => events.push(e);
  const lease = () => { s.open++; return { header, inheritedEventCount: 0, events: [...events], [Symbol.dispose]: () => { s.open--; } }; };
  const observeSession = async (id, { signal } = {}) => {
    if (sessions.has(id)) return lease();
    if (id !== 'damon') throw Object.assign(new Error(`session "${id}" not found`), { code: 'SESSION_QUERY_SESSION_NOT_FOUND' });
    const at = revision; await null;
    if (memo !== at) {
      const decode = { stopped: false }; s.decodes.push(decode);
      await Promise.race([s.hold.decode.passed, new Promise((_, reject) => signal?.addEventListener('abort', () => { decode.stopped = true; reject(new Error('session observation was aborted')); }))]);
      if (s.broken) throw Object.assign(new Error('the stored log is damaged'), { code: 'SESSION_QUERY_CORRUPT_SESSION' });
      memo = at;
    }
    return lease();
  };
  const startAgent = async (id) => {
    s.starts++;
    (await observeSession(id))[Symbol.dispose]();
    revision++; await s.hold.enter.passed; // the resume marker is in the log, and the chat is not in memory yet
    const session = { id, header, inheritedEventCount: 0, snapshotEvents: () => [...events] };
    sessions.set(id, session); for (const fn of listeners) fn(session);
    await s.hold.ready.passed; agents.set(id, { id, status: 'idle', session, ctx: {} });
    return { agent: agents.get(id) };
  };
  s.resolveAgent = async (id) => {
    if (agents.has(id)) return { agent: agents.get(id) };
    if (id !== 'damon') return { error: { code: 'session/not-found' } };
    return (resume ??= startAgent(id).finally(() => { resume = undefined; }));
  };
  apply({
    on: (name, fn) => { if (name === 'session/created') listeners.push(fn); },
    subprocess: { resolveExecutable: async () => { throw new Error('no programs in this test'); }, spawn: () => { throw new Error('no programs in this test'); } },
    connection: { fetch: { register: (r) => { routes.set(r.path, r); return () => routes.delete(r.path); } } },
    sessionQuery: { observeSession }, sessionController: { resolveAgent: s.resolveAgent },
    get: (name) => ({ sessions: { get: (id) => sessions.get(id) }, agents: { get: (id) => agents.get(id), list: () => [...agents.values()] } })[name],
  });
  await until(() => routes.has(ASSISTANT_PATH), 'the assistant route');
  const ask = async (path, query = {}) => { const r = await routes.get(path).fetch(new Request(`http://h${path}?${new URLSearchParams(query)}`)); return { status: r.status, json: await r.json() }; };
  return Object.assign(s, {
    assistant: () => ask(ASSISTANT_PATH), side: (id = 'damon') => ask(SIDE_CHAT_PATH, { sessionId: id }),
    full: () => ask(ROLLBACK_PATH, { sessionId: 'damon' }), light: () => ask(ROLLBACK_PATH, { sessionId: 'damon', withdrawn: '1' }),
  });
}
const CUT = { withdrawn: [[3, 5]], inherited: 0, moved: 0 };

test('all requests of the first click share one decode, and the start of the agent needs no other', async () => {
  const s = await start({ decode: gate() });
  const all = [s.assistant(), s.side(), s.full(), s.light()];
  await until(() => s.decodes.length > 0, 'the first decode'); await pause(50);
  assert.equal(s.decodes.length, 1, 'one decode at the same moment');
  assert.equal(s.starts, 0, 'the agent starts after the read');
  s.hold.decode.open();
  const [assistant, side, full, light] = await Promise.all(all);
  assert.deepEqual(assistant, { status: 200, json: { sessionId: 'damon' } });
  assert.deepEqual(side, { status: 404, json: { error: 'not a side chat', fork: false } });
  assert.deepEqual([full.status, full.json.spans, full.json.withdrawn], [200, [[3, 5]], [[3, 5]]]);
  assert.deepEqual(light, { status: 200, json: CUT });
  assert.deepEqual([s.decodes.length, s.starts, s.open], [1, 1, 0], 'one decode, one start, each read released');
});

test('the light answer, then the full one: one decode', async () => {
  const s = await start();
  assert.deepEqual(await s.light(), { status: 200, json: CUT }); assert.equal(s.starts, 0, 'no agent starts');
  assert.equal((await s.full()).status, 200); assert.deepEqual([s.decodes.length, s.starts], [1, 1]);
});

test('a start of the assistant route: a light answer does not decode the log again after the write of dsh', async () => {
  const s = await start({ enter: gate() });
  const assistant = s.assistant(); await until(() => s.starts === 1, 'the start'); await pause(20);
  assert.deepEqual(await soon(s.light()), { status: 200, json: CUT }, 'it does not wait for the agent');
  assert.equal(s.decodes.length, 1); s.hold.enter.open(); assert.equal((await assistant).status, 200);
});

test('a start that dsh itself makes: the read stops when the chat is in memory, and each caller gets the live chat', async () => {
  const s = await start({ enter: gate() });
  const own = s.resolveAgent('damon'); await until(() => s.starts === 1 && s.decodes.length === 1, 'the start of dsh'); await pause(20);
  s.hold.decode = gate(); // it never opens: only the live chat can give an answer
  const both = [s.light(), s.side()]; await until(() => s.decodes.length === 2, 'the read of the new log'); await pause(20);
  assert.equal(s.decodes.length, 2, 'the two callers share it');
  s.hold.enter.open();
  assert.deepEqual(await soon(both[0]), { status: 200, json: CUT });
  assert.equal((await soon(both[1])).status, 404);
  assert.equal(s.decodes[1].stopped, true, 'the decode does not continue without a reader');
  await own; assert.equal(s.open, 0);
});

test('a rollback while the agent is not ready: the light answer has the new span', async () => {
  const s = await start({ ready: gate() });
  const full = s.full(); await until(() => s.live(), 'the chat in memory');
  s.append(said(9, ROLLBACK_SOURCE, { sourceEventSeqs: [7, 8] }));
  assert.deepEqual((await soon(s.light())).json?.withdrawn, [[3, 5], [7, 9]]);
  s.hold.ready.open(); assert.deepEqual((await full).json.withdrawn, [[3, 5], [7, 9]]);
});

test('a read that fails: each caller gets its own error, and the next request reads again', async () => {
  const s = await start({ decode: gate() }); s.broken = true;
  const both = [s.light(), s.side()]; await until(() => s.decodes.length > 0, 'the read'); await pause(20); s.hold.decode.open();
  const [light, side] = await Promise.all(both);
  assert.deepEqual([light.status, side.status, side.json], [500, 500, { error: 'the stored log is damaged' }]);
  assert.equal((await s.side('missing')).status, 404, 'an unknown chat');
  s.broken = false; assert.deepEqual(await s.light(), { status: 200, json: CUT }); assert.equal(s.open, 0);
});
