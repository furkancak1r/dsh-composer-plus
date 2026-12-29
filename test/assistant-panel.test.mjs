// Damon's panel and scheduled tasks when the Damon chat changes or is lost (Host half, a fake dsh, invented data):
// a damaged, an old and an unwritable panel record; a stop in the middle of a recovery and of New Damon chat; a rollback
// that fails; an archive that fails; two windows; a second recovery; a late memory list; a late schedule service; and the
// auto queue's saved job after a chat change; a file that cannot be read for a moment; and the data that an older version
// saved after a downgrade. In each case the to-do list stays visible in the Damon chat, and each scheduled task is there
// exactly once and targets the Damon chat.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { ASSISTANT_AUTO_QUEUE_PATH, ASSISTANT_RENEW_PATH, installAssistant, installAssistantRenew, installAssistantTodos } from '../index.js';

const root = await mkdtemp(join(tmpdir(), 'cp-assistant-panel-'));
const ITEMS = [{ id: 'aaaaaaaa', text: 'Karar ver: release day', owner: 'user', created: 1 }];
let homes = 0;
const worlds = [];

/** One dsh home with its chats and tasks. `start()` is one dsh start: a second call ends the dsh that runs and reads the
 * same disk again. `stop()` ends it: the disposers run, as in dsh. Without them, the auto queue's timer of an ended dsh
 * still writes assistant-auto-queue.json, also while the test removes the folder (ENOTEMPTY, main CI of 2026-12-29). */
async function world({ saved = { sessionId: 'd1' }, lists = { d1: ITEMS } } = {}) {
  const home = join(root, `home-${++homes}`);
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const folder = join(home, 'Assistant');
  await mkdir(dir, { recursive: true });
  const put = (name, value) => writeFile(join(dir, name), typeof value === 'string' ? value : JSON.stringify(value));
  await put('assistant.json', saved);
  await put('assistant-todos.json', { lists });
  const agents = new Map(); const archived = new Set(); const tasks = new Map(); const log = []; const off = new Map();
  const w = { dir, put, agents, archived, tasks, log, off, created: 0, edit: async () => {}, archive: async () => {}, schedule: true, memoryReady: Promise.resolve() };
  const addAgent = (id) => agents.set(id, { id, status: 'idle', inbox: { prepend: () => {}, nextStep: [], nextTurn: [] },
    session: { id, header: { cwd: folder }, inheritedEventCount: 0, snapshotEvents: () => [] },
    ctx: { tools: { register: () => () => {}, restrict: () => () => {}, guard: () => {} } } });
  addAgent('d1');
  w.addAgent = addAgent;
  const running = []; // the disposers of the dsh that runs
  w.stop = () => { for (const off of running.splice(0).reverse()) off?.(); };
  worlds.push(w);
  let clock = 0;
  for (const id of ['t1', 't2']) tasks.set(id, { id, title: `Task ${id}`, prompt: `Report to d1 (${id}).`, target: { kind: 'session', sessionId: 'd1' }, status: 'active', updatedAt: `v${++clock}` });
  const schedule = {
    catalog: async () => [...tasks.values()].map((t) => ({ ...t, target: { ...t.target } })),
    edit: async ({ id, patch, expectedUpdatedAt }) => {
      const t = tasks.get(id);
      const refusal = await w.edit(id, patch);
      if (refusal !== undefined || expectedUpdatedAt !== t.updatedAt) return { id, code: refusal ?? 'schedule_conflict' };
      if (archived.has(patch.target?.sessionId)) throw new Error('the target is archived');
      Object.assign(t, patch, { updatedAt: `v${++clock}` });
      return { ...t };
    },
  };
  const workspaces = [];
  const registry = { list: () => workspaces, get archivedSessionIds() { return [...archived]; },
    create: async (path, title) => { if (workspaces.length === 0) workspaces.push({ id: 'w', path, title, sessionIds: [] }); return workspaces[0]; },
    archiveSession: async (id) => { await w.archive(id); archived.add(id); }, unarchiveSession: async (id) => { archived.delete(id); } };
  const llm = { prepareCall: async (route, signal, configure) => ({ config: { ...route, ...configure({}, {}) },
    async *stream() { yield { type: 'text-delta', text: 'NOTE' }; yield { type: 'finish', reason: { kind: 'stop' } }; } }),
  listProviders: () => [{ id: 'chat', name: 'Chat' }], listModels: async () => [{ provider: 'chat', id: 'big', name: 'Big' }] };
  w.start = async () => {
    w.stop();
    const routes = new Map();
    const services = { agents: { get: (id) => agents.get(id), list: () => [...agents.values()] }, workspaceRegistry: registry, llm,
      agentDefaultModel: { currentSelection: () => ({ provider: 'chat', model: 'big' }) },
      sessionPersistence: { stat: async (id) => (agents.has(id) ? { header: { id } } : undefined) } };
    const ctx = {
      logger: { warn: (text) => log.push(String(text)) },
      get: (name) => (name === 'schedule' ? (w.schedule ? schedule : undefined) : services[name]),
      on: () => () => {}, effect: (run) => { running.push(run()); },
      inject: (deps, setup) => { setup({ systemPrompt: { section: () => {}, context: () => {} } }); return { dispose: () => {} }; },
      connection: { fetch: { register: (route) => { routes.set(route.path, route); return async () => { routes.delete(route.path); }; } } },
      sessionQuery: { observeSession: async (id) => ({ header: { cwd: folder }, inheritedEventCount: 0, [Symbol.dispose]() {},
        events: [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `Work of ${id}` }] } }] }), readTitle: async () => ({ title: 'Damon' }) },
      sessionController: {
        list: async () => ({ items: [] }),
        create: async () => { const id = `n${++w.created}`; addAgent(id); return { sessionId: id }; },
        resolveAgent: async (id) => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found' } }),
        rename: async () => {}, prompt: async (p, signal) => { signal.throwIfAborted(); },
      },
    };
    const memory = { ready: w.memoryReady, chatOff: { of: (id) => off.get(id), set: async (id, time) => { if (time === undefined) off.delete(id); else off.set(id, time); } } };
    const assistant = installAssistant(ctx, home, { folder, zone: 'UTC', memory });
    await assistant.ready;
    const todos = installAssistantTodos(ctx, home, assistant);
    await todos.ready;
    installAssistantRenew(ctx, assistant, { todos, memory });
    const renew = async () => {
      const r = await routes.get(ASSISTANT_RENEW_PATH).fetch(new Request('http://x/', { method: 'POST', body: JSON.stringify({ sessionId: assistant.id() }) }));
      return { status: r.status, body: await r.json() };
    };
    const queue = async () => (await routes.get(ASSISTANT_AUTO_QUEUE_PATH).fetch(new Request('http://x/'))).status;
    return { assistant, todos, renew, queue };
  };
  /** The state that each case must end in. */
  w.good = (what, { assistant, todos }, id) => {
    assert.equal(assistant.isOn(), true, `${what}: Assistant is on`);
    assert.equal(assistant.id(), id, `${what}: the Damon chat`);
    assert.equal(archived.has(id), false, `${what}: the Damon chat is not archived`);
    assert.deepEqual(todos.store.of(id), ITEMS, `${what}: the to-do list`);
    assert.deepEqual([...tasks.values()].map((t) => [t.id, t.target.sessionId, t.prompt]), ['t1', 't2'].map((t) => [t, id, `Report to ${id} (${t}).`]), `${what}: each task once, on the Damon chat`);
  };
  /** The Damon chat is gone from dsh (deleted). */
  w.lose = (id) => agents.delete(id);
  return w;
}
const never = new Promise(() => {});

try {
  // An old state (no panel record): the saved chat owns the list. Its loss, then the loss of its replacement.
  {
    const w = await world();
    const run = await w.start();
    assert.equal(await run.assistant.ensure(), 'd1'); w.good('old state', run, 'd1');
    w.lose('d1');
    // Two windows and a third call at the same time: one new chat.
    assert.deepEqual(await Promise.all([run.assistant.ensure(), run.assistant.ensure(), run.assistant.ensure()]), ['n1', 'n1', 'n1']);
    w.good('recovery', run, 'n1');
    w.lose('n1');
    assert.equal(await run.assistant.ensure(), 'n2'); w.good('second recovery', run, 'n2');
    assert.equal(w.created, 2);

    // A damaged panel record: the list stays, the damaged file is kept, and Assistant stays on.
    for (const damaged of ['{"owner":', '[]', '{"owner":"d1"}']) {
      await w.put('assistant-panel.json', damaged);
      const next = await w.start();
      w.good(`damaged record ${damaged}`, next, 'n2');
      assert.equal(await next.assistant.ensure(), 'n2');
      for (const id of ['d1', 'n1']) await assert.rejects(next.todos.store.change(id, () => ({ list: [] })), /no longer Damon/, `an earlier chat ${id} stays retired`);
      await pause(2); // the names of the kept files have the time in milliseconds
    }
    const kept = (await readdir(w.dir)).filter((name) => name.startsWith('assistant-panel.json.broken-'));
    assert.equal(kept.length, 3, 'each damaged file is kept');
    assert.ok(w.log.some((line) => /panel record.*damaged/.test(line)), 'the log names the damaged record');
    // The other file is lost: the panel record alone finds the owner.
    await w.put('assistant.json', 'not json');
    const last = await w.start();
    assert.equal(await last.assistant.ensure(), 'n3'); w.good('lost assistant.json', last, 'n3');
  }

  // The panel record cannot be written: Assistant stays on and the chat change is complete; the next start repairs it.
  {
    const w = await world();
    const blocked = join(w.dir, `assistant-panel.json.${process.pid}.tmp`);
    await mkdir(blocked);
    const run = await w.start();
    w.good('no write at the start', run, 'd1');
    // A move without its record is refused before the first task changes.
    w.lose('d1');
    await assert.rejects(run.assistant.ensure(), { code: 'EISDIR' });
    assert.deepEqual([...w.tasks.values()].map((t) => t.target.sessionId), ['d1', 'd1'], 'no task changed');
    await rm(blocked, { recursive: true });
    const next = await w.start();
    const id = await next.assistant.ensure();
    w.good('the record works again', next, id);
  }

  // The record cannot be written after the tasks moved: the next open writes the new state, not the old one of the file.
  {
    const w = await world();
    w.lose('d1');
    const run = await w.start();
    const blocked = join(w.dir, `assistant-panel.json.${process.pid}.tmp`);
    w.edit = async (id) => { if (id === 't2') await mkdir(blocked); };
    assert.equal(await run.assistant.ensure(), 'n1');
    w.good('no write after the move', run, 'n1');
    await rm(blocked, { recursive: true });
    w.edit = async () => {};
    assert.equal(await run.assistant.ensure(), 'n1');
    assert.deepEqual(JSON.parse(await readFile(join(w.dir, 'assistant-panel.json'), 'utf8')), { owner: 'd1', session: 'n1', previous: [] });
    assert.ok(run.assistant.panelSessions().has('n1'));
  }

  // A stop in the middle of a recovery: the first task moved, the second did not. The next start ends the move.
  {
    const w = await world();
    w.lose('d1');
    w.edit = (id) => (id === 't2' ? never : undefined);
    const run = await w.start();
    void run.assistant.ensure();
    while (w.tasks.get('t1').target.sessionId === 'd1') await pause(5);
    w.edit = async () => {};
    const next = await w.start();
    assert.equal(await next.assistant.ensure(), 'n1', 'the chat of the stopped recovery is used');
    w.good('stop in a recovery', next, 'n1');
    assert.equal(w.created, 1);
  }

  // A stop in the middle of New Damon chat: the Damon chat still exists, so its task comes back.
  {
    const w = await world();
    w.edit = (id) => (id === 't2' ? never : undefined);
    const run = await w.start();
    void run.renew();
    while (w.tasks.get('t1').target.sessionId === 'd1') await pause(5);
    // Another window opens Damon while New Damon chat runs: it takes no task back.
    w.edit = async () => {};
    assert.equal(await run.assistant.ensure(), 'd1');
    assert.equal(w.tasks.get('t1').target.sessionId, 'n1', 'a running move keeps its tasks');
    // The next start cannot change a task at first: Damon opens, and the next open tries again.
    const next = await w.start();
    w.edit = async () => 'schedule_conflict';
    assert.equal(await next.assistant.ensure(), 'd1');
    assert.equal(w.tasks.get('t1').target.sessionId, 'n1');
    w.edit = async () => {};
    assert.equal(await next.assistant.ensure(), 'd1');
    w.good('stop in New Damon chat', next, 'd1');
    // New Damon chat still works after it.
    const made = await next.renew();
    assert.equal(made.status, 200, JSON.stringify(made.body));
    w.good('New Damon chat', next, made.body.sessionId);
  }

  // A rollback that fails: the new chat keeps a task and stays. The next try uses that chat and moves the rest.
  {
    const w = await world();
    w.lose('d1');
    const run = await w.start();
    w.edit = async (id, patch) => (id === 't2' || patch.target.sessionId === 'd1' ? 'schedule_conflict' : undefined);
    await assert.rejects(run.assistant.ensure(), /schedule_conflict.*Could not restore the scheduled task "Task t1"; kept n1/s);
    // The second try fails too: the chat holds a task, so it is not archived.
    await assert.rejects(run.assistant.ensure(), /schedule_conflict/);
    assert.equal(w.archived.has('n1'), false);
    w.edit = async () => {};
    assert.equal(await run.assistant.ensure(), 'n1');
    w.good('failed rollback', run, 'n1');
    assert.equal(w.created, 1);
  }

  // The archive of a failed recovery's chat fails: the next tries use that chat and make no more chats.
  {
    const w = await world();
    w.lose('d1');
    const run = await w.start();
    w.edit = async (id) => (id === 't1' ? 'schedule_conflict' : undefined);
    w.archive = async () => { throw new Error('the disk is full'); };
    await assert.rejects(run.assistant.ensure(), /schedule_conflict.*Could not archive n1: the disk is full/s);
    await assert.rejects(run.assistant.ensure(), /schedule_conflict/);
    assert.equal(w.created, 1);
    w.edit = async () => {};
    assert.equal(await run.assistant.ensure(), 'n1');
    w.good('failed archive', run, 'n1');
  }

  // The schedule service starts after the recovery: the next open moves the tasks.
  {
    const w = await world();
    w.lose('d1'); w.schedule = false;
    const run = await w.start();
    assert.equal(await run.assistant.ensure(), 'n1');
    assert.equal(await run.assistant.ensure(), 'n1');
    w.schedule = true;
    assert.equal(await run.assistant.ensure(), 'n1');
    w.good('late schedule service', run, 'n1');
  }

  // Delete chat: dsh deletes the active tasks of the chat with it (archiveSession with stopActivity). The new chat keeps the
  // list and gets no task, and a task of another chat does not change.
  {
    const w = await world();
    const other = { id: 't3', title: 'Task t3', prompt: 'Report to c1.', target: { kind: 'session', sessionId: 'c1' }, status: 'active', updatedAt: 'v9' };
    w.tasks.set('t3', { ...other, target: { ...other.target } });
    const edited = [];
    w.edit = async (id) => { edited.push(id); };
    const run = await w.start();
    assert.equal(await run.assistant.ensure(), 'd1');
    w.lose('d1');
    for (const id of ['t1', 't2']) w.tasks.delete(id);
    assert.equal(await run.assistant.ensure(), 'n1');
    assert.deepEqual(run.todos.store.of('n1'), ITEMS, 'Delete chat: the to-do list stays');
    assert.deepEqual([...w.tasks.values()], [other], 'Delete chat: no task comes back, and the task of another chat stays');
    assert.deepEqual(edited, [], 'Delete chat: no task is changed');
  }

  // "Do not use the memory in this chat" is read only when the memory has loaded its list.
  {
    const w = await world();
    w.lose('d1');
    w.memoryReady = pause(30).then(() => { w.off.set('d1', 123); });
    const run = await w.start();
    const id = await run.assistant.ensure();
    assert.equal(w.off.get(id), 123, 'the new chat keeps the memory choice');
  }

  // The auto queue has a saved job for the Damon chat, but an earlier Damon chat already started that item: no second start.
  {
    const item = { id: 'bbbbbbbb', text: 'Check docs', owner: 'agent', created: 22 };
    const key = createHash('sha256').update(JSON.stringify([item.id, item.created, item.text])).digest('hex');
    const w = await world({ saved: { sessionId: 'd2', owner: 'd1', previous: [] }, lists: { d1: [item] } });
    w.agents.set('d2', { ...w.agents.get('d1'), id: 'd2', session: { ...w.agents.get('d1').session, id: 'd2' } });
    const woken = [];
    w.agents.get('d2').inbox = { prepend: (_, m) => woken.push(m), nextStep: [], nextTurn: [] };
    const ledger = join(w.dir, 'assistant-auto-queue.json');
    const pending = { id: 'd2', marker: randomUUID(), backlog: true, entries: [{ key, dispatch: false }] };
    for (const [effects, wakes] of [[{ [`d1/${key}`]: { state: 'delegated' } }, false], [{}, true]]) {
      woken.length = 0;
      await writeFile(ledger, JSON.stringify({ on: true, claims: {}, backlog: { d2: [key] }, effects, pending }));
      const run = await w.start();
      assert.deepEqual(run.todos.store.of('d2'), [item]);
      const read = async () => JSON.parse(await readFile(ledger, 'utf8'));
      if (wakes) {
        for (let i = 0; i < 150 && woken.length === 0; i++) await pause(20);
        assert.ok(woken.length > 0, 'the check of this test: without the earlier start, the job wakes Damon');
      } else {
        for (let i = 0; i < 150 && (await read()).pending !== undefined; i++) await pause(20);
        assert.equal((await read()).pending, undefined, 'the saved job is dropped');
        assert.equal(woken.length, 0, 'Damon is not woken for an item that an earlier Damon chat started');
      }
      w.stop();
      assert.equal(await run.queue(), 503, 'the queue of an ended dsh is closed: it writes no file');
    }
  }

  // The saved job of the auto queue goes with its chat or its item: each later start can read the queue file (200, not
  // 503), and an item that is still on the list stays queued.
  {
    const item = { id: 'cccccccc', text: 'Check docs', owner: 'agent', created: 22 };
    const key = createHash('sha256').update(JSON.stringify([item.id, item.created, item.text])).digest('hex');
    const ledger = { on: true, claims: {}, effects: {}, backlog: { d1: [key] }, pending: { id: 'd1', marker: randomUUID(), backlog: true, entries: [{ key, dispatch: true }] } };
    // The file of an ended dsh: 250 ms after a start, the review saves a new job for the queued item.
    const queued = async (w) => { w.stop(); const { backlog, pending } = JSON.parse(await readFile(join(w.dir, 'assistant-auto-queue.json'), 'utf8')); return { backlog, pending: pending?.id }; };
    // assistant.json is damaged, and dsh starts two times before Damon opens.
    const damaged = await world({ saved: 'not json', lists: { d1: [item] } });
    await damaged.put('assistant-panel.json', { owner: 'd1', session: 'd1', previous: [] });
    await damaged.put('assistant-auto-queue.json', ledger);
    assert.equal(await (await damaged.start()).queue(), 200, 'damaged assistant.json: the first start');
    const second = await damaged.start();
    assert.equal(await second.queue(), 200, 'damaged assistant.json: the second start');
    assert.equal(await second.assistant.ensure(), 'n1');
    assert.equal(await (await damaged.start()).queue(), 200, 'damaged assistant.json: after Damon opened');
    assert.deepEqual((await queued(damaged)).backlog, { n1: [key] }, 'the item is queued for the new chat');
    // The Damon chat is lost, and dsh stops before a review removes the job of the old chat.
    const lost = await world({ lists: { d1: [item] } });
    lost.lose('d1');
    assert.equal(await (await lost.start()).assistant.ensure(), 'n1');
    lost.stop(); // before the write: the queue of the dsh that runs can replace the file
    await lost.put('assistant-auto-queue.json', ledger);
    // The start itself removes the old job. A busy chat gets no review, so no new job comes before the file is read.
    lost.agents.get('n1').status = 'running';
    assert.equal(await (await lost.start()).queue(), 200, 'lost chat: the first start');
    assert.deepEqual(await queued(lost), { backlog: { n1: [key] }, pending: undefined }, 'the job of the old chat is gone, the item is queued');
    assert.equal(await (await lost.start()).queue(), 200, 'lost chat: the second start');
    // The item of the job is gone from the list, and dsh stops before a review removes the job.
    const removed = await world();
    await removed.put('assistant-auto-queue.json', ledger);
    assert.equal(await (await removed.start()).queue(), 200, 'removed item: the first start');
    assert.equal(await (await removed.start()).queue(), 200, 'removed item: the second start');
  }

  // A file that cannot be read now (here: a folder has its name, EISDIR) is not a lost chat: no new chat, no moved task and
  // no renamed file. When the file is back, the same Damon chat opens.
  {
    const w = await world();
    const run = await w.start();
    const hide = async (name) => { await rename(join(w.dir, name), join(w.dir, `${name}.away`)); await mkdir(join(w.dir, name)); };
    const show = async (name) => { await rm(join(w.dir, name), { recursive: true }); await rename(join(w.dir, `${name}.away`), join(w.dir, name)); };
    const untouched = async (what) => {
      assert.equal(w.created, 0, `${what}: no new chat`);
      assert.equal((await readdir(w.dir)).some((name) => name.includes('.broken-')), false, `${what}: no file is called damaged`);
    };
    await hide('assistant.json');
    await assert.rejects(run.assistant.ensure(), { code: 'EISDIR' });
    await untouched('assistant.json while dsh runs');
    w.good('assistant.json while dsh runs', run, 'd1');
    await show('assistant.json');
    assert.equal(await run.assistant.ensure(), 'd1');
    // At a start. The panel record has a task move that did not end: the next good open ends it.
    await w.put('assistant-panel.json', { owner: 'd1', session: 'd1', previous: [], move: { from: ['d1'], to: 'n9' } });
    Object.assign(w.tasks.get('t1'), { target: { kind: 'session', sessionId: 'n9' }, prompt: 'Report to n9 (t1).' });
    for (const name of ['assistant.json', 'assistant-panel.json']) {
      await hide(name);
      const next = await w.start();
      assert.equal(next.assistant.isOn(), true, `${name} at the start: Assistant is on`);
      await assert.rejects(next.assistant.ensure(), { code: 'EISDIR' });
      await untouched(`${name} at the start`);
      assert.equal(w.tasks.get('t1').target.sessionId, 'n9');
      await show(name);
      if (name === 'assistant.json') continue;
      assert.equal(await next.assistant.ensure(), 'd1');
      w.good('the files are back', next, 'd1');
    }
  }

  // An older version ran after a recovery: it saved its panel under the ids of the Damon chats that it had (n1, then n2).
  {
    const later = (id, text) => ({ id, text, owner: 'user', created: 2 });
    const suggestion = (title) => ({ title, text: 'Do it', why: 'Faster', source: 'the list' });
    const w = await world({ saved: { sessionId: 'n2' }, lists: { d1: ITEMS, n1: [later('dddddddd', 'Added in n1')], n2: [later('eeeeeeee', ITEMS[0].text), later('ffffffff', 'Added in n2')] } });
    w.addAgent('n2');
    await w.put('assistant-panel.json', { owner: 'd1', session: 'n1', previous: [] });
    await w.put('assistant-summary.json', { chats: { d1: { at: 1, projects: [{ project: 'P', text: 'old' }] }, n2: { at: 2, projects: [{ project: 'P', text: 'new' }] } } });
    await w.put('assistant-suggestions.json', { chats: { d1: { at: 5, items: [suggestion('Newer')] }, n2: { at: 2, items: [suggestion('Older')] } } });
    for (const what of ['the upgrade', 'the start after it']) {
      const { todos } = await w.start();
      // The items of the Damon chat of the moment come first: they get the free places of a list that is almost full.
      assert.deepEqual(todos.store.of('n2').map((i) => i.text), [ITEMS[0].text, 'Added in n2', 'Added in n1'], `${what}: each item once`);
      assert.equal(todos.summaries.of('n2').projects[0].text, 'new', `${what}: the newest summary`);
      assert.equal(todos.suggestions.of('n2').items[0].title, 'Newer', `${what}: the newest suggestions`);
    }
    assert.deepEqual(Object.keys(JSON.parse(await readFile(join(w.dir, 'assistant-todos.json'), 'utf8')).lists), ['d1'], 'one list is left');
    // A full list takes no more items: the others stay in the file.
    const full = Array.from({ length: 100 }, (_, i) => later(String(i).padStart(8, '0'), `Item ${i}`));
    const f = await world({ saved: { sessionId: 'n1' }, lists: { d1: full, n1: [later('dddddddd', 'One more')] } });
    f.addAgent('n1');
    await f.put('assistant-panel.json', { owner: 'd1', session: 'n1', previous: [] });
    assert.equal((await f.start()).todos.store.of('n1').length, 100);
    assert.deepEqual(JSON.parse(await readFile(join(f.dir, 'assistant-todos.json'), 'utf8')).lists.n1.map((i) => i.text), ['One more'], 'no item is lost');
    assert.ok(f.log.some((line) => /the list is full, 1 items/.test(line)), 'the log names the items that stay');
  }
  console.log('assistant panel checks passed');
} finally {
  for (const w of worlds) w.stop();
  await rm(root, { recursive: true, force: true });
}
process.exit(0); // the stopped moves stay open
