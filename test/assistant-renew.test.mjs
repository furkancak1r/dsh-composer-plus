// New Damon chat (Assistant status panel, Host half) with a fake dsh. POST {sessionId} of the Damon chat: the chat's
// model writes the handoff note; a new chat in ~/Assistant becomes the Damon chat and shows the same to-do list and
// status summary (they stay with Damon); it gets a copy of the per-chat memory off switch; each active scheduled task for
// the old chat gets the new chat as target, and the old id in an active task's prompt becomes the new id (the answer lists
// them); the old chat is archived
// without stopActivity (that would delete its tasks); the note goes to the new chat last. Refused while Damon or its
// subagent runs, for a chat that is not the Damon chat now (a second click), while a renew runs, and on a dsh whose
// schedule service cannot move a task. All or none: a failure in a middle step and in the last step put back each
// store, each task and the Damon id, and archive the new chat. dsh's refusal to archive an active Damon chat (a turn or a
// subagent that started after the busy checks, a background job) is a conflict (409), not a server error (500).
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSISTANT_RENEW_PATH, handoffMessage, installAssistant, installAssistantRenew, installAssistantTodos, sessionLink } from '../index.js';

const home = await mkdtemp(join(tmpdir(), 'cp-assistant-renew-'));
try {
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const folder = join(home, 'Assistant');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'assistant.json'), JSON.stringify({ sessionId: 's-damon' }));
  await writeFile(join(dir, 'assistant-tasks.json'), JSON.stringify({ tasks: { 's-web': { at: 1, rpc: [] } } }));

  // A fake dsh.
  const listeners = new Map(); const routes = new Map(); const agents = new Map();
  const archived = new Set(); const archiveCalls = []; const prompts = []; const presets = []; const renames = [];
  const workspaces = [{ id: 'w-web', title: 'acme-web', path: '/demo/acme-web', sessionIds: ['s-web'] }];
  const logs = { 's-damon': [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Plan the acme-web release' }] } },
    { seq: 2, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'I started the release chat.' }] } } }] };
  const newAgent = (id, header = { cwd: folder }) => {
    const agent = { id, status: 'idle', session: { id, header, snapshotEvents: () => logs[id] ?? [] },
      ctx: { tools: { register: () => () => {}, restrict: () => () => {} } } };
    agents.set(id, agent); return agent;
  };
  newAgent('s-damon'); newAgent('s-web', { cwd: '/demo/acme-web' });
  // archiveFails: false, the activity (a kind or a list of kinds) for which dsh refuses to archive the Damon chat
  // (WorkspaceActiveSessionError names it, as dsh-workspace does: 'turn', 'subagent', 'job'), or 'disk' (another error).
  let created = 0; let promptFails = false; let archiveFails = false;
  const registry = { list: () => workspaces, get archivedSessionIds() { return [...archived]; },
    create: async (path, title) => { let w = workspaces.find((x) => x.path === path); if (!w) { w = { id: `w-${workspaces.length}`, title, path, sessionIds: [] }; workspaces.push(w); } return w; },
    archiveSession: async (id, options) => {
      archiveCalls.push(id);
      assert.equal(options?.stopActivity, undefined, 'never stopActivity: it deletes the chat\'s scheduled tasks');
      if (archiveFails === 'disk' && id === 's-damon') throw new Error('the disk is full');
      if (archiveFails && id === 's-damon') {
        const kinds = [archiveFails].flat();
        throw Object.assign(new Error(`cannot archive session 's-damon': the session is active (${kinds.join(', ')})`),
          { name: 'WorkspaceActiveSessionError', activity: kinds.map((kind) => ({ kind })) });
      }
      archived.add(id);
    },
    unarchiveSession: async (id) => { archived.delete(id); } };
  // dsh's schedule service (0.2.2+ shape): catalog and edit with expectedUpdatedAt.
  let clock = 0; const edits = []; let failEdit = () => false;
  const tasks = new Map();
  const addTask = (id, title, prompt, target, status = 'active') => tasks.set(id, { id, title, prompt, target, status, updatedAt: `t${++clock}` });
  addTask('task-morning', 'Morning summary', 'Write the morning summary.', { kind: 'session', sessionId: 's-damon' });
  addTask('task-check', 'Release check', 'Read chat s-damon and tell s-damon the result.', { kind: 'session', sessionId: 's-damon' });
  addTask('task-report', 'Daily report', 'Send the report to chat s-damon.', { kind: 'new', create: {} });
  addTask('task-paused', 'Paused', 'Ask s-damon.', { kind: 'session', sessionId: 's-damon' }, 'paused');
  addTask('task-web', 'Web check', 'Check the site.', { kind: 'session', sessionId: 's-web' });
  const snapshot = () => JSON.stringify([...tasks.values()].map(({ updatedAt, ...t }) => t));
  const schedule = {
    catalog: async () => [...tasks.values()].map((t) => ({ ...t, target: { ...t.target } })),
    edit: async (req, actor) => {
      edits.push([req, actor]);
      const t = tasks.get(req.id);
      if (t === undefined) return { id: req.id, code: 'schedule_not_found' };
      if (failEdit(req) || (req.expectedUpdatedAt !== undefined && req.expectedUpdatedAt !== t.updatedAt)) return { id: req.id, code: 'schedule_conflict' };
      if (req.patch.target?.kind === 'session' && archived.has(req.patch.target.sessionId)) throw new Error(`target Session "${req.patch.target.sessionId}" is archived.`);
      if (req.patch.prompt !== undefined) t.prompt = req.patch.prompt;
      if (req.patch.target !== undefined) t.target = req.patch.target;
      t.updatedAt = `t${++clock}`;
      return { ...t };
    },
  };
  // The chat's model writes the note.
  let gate = () => Promise.resolve();
  const llm = {
    prepareCall: async (route, signal, configure) => ({ config: { ...route, ...configure({}, {}) },
      async *stream() { await gate(); yield { type: 'text-delta', text: 'NOTE: continue the acme-web release.' }; yield { type: 'finish', reason: { kind: 'stop' } }; } }),
    listProviders: () => [{ id: 'chat', name: 'Chat' }], listModels: async () => [{ provider: 'chat', id: 'big', name: 'Big' }],
  };
  const services = { agents: { get: (id) => agents.get(id), list: () => [...agents.values()] }, workspaceRegistry: registry, schedule, llm,
    agentDefaultModel: { currentSelection: () => ({ provider: 'chat', model: 'big' }) },
    permissionPresets: { names: ['workspace-write'], set: (session, name) => presets.push([session.id, name]) },
    sessionPersistence: { stat: async (id) => (agents.has(id) ? { header: { id } } : undefined) } };
  const running = []; // the disposers of the fake dsh that runs
  const ctx = {
    logger: { warn: () => {} },
    get: (name) => services[name],
    on: (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
    effect: (run) => { running.push(run()); },
    inject: (deps, setup) => { setup({ systemPrompt: { section: () => {}, context: () => {} } }); return { dispose: () => {} }; },
    connection: { fetch: { register: (route) => { routes.set(route.path, route); return async () => { routes.delete(route.path); }; } } },
    sessionQuery: {
      observeSession: async (id) => ({ header: agents.get(id)?.session.header ?? {}, events: logs[id] ?? [], inheritedEventCount: 0, [Symbol.dispose]() {} }),
      readTitle: async () => ({ title: 'Damon' }),
    },
    sessionController: {
      create: async ({ workspaceId }) => { created += 1; const id = `s-new-${created}`; newAgent(id); workspaces.find((w) => w.id === workspaceId).sessionIds.push(id); return { sessionId: id }; },
      resolveAgent: async (id) => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found' } }),
      rename: async (r) => { renames.push(r); },
      // dsh's prompt() calls signal.throwIfAborted(): a call without a signal fails as in a real dsh.
      prompt: async (p, signal) => { signal.throwIfAborted(); if (promptFails) throw new Error('the queue refused the message'); prompts.push(p); },
    },
  };
  // The memory off switch of a chat (installMemory's chatOff).
  const off = new Map([['s-damon', 123]]);
  const memory = { chatOff: { of: (id) => off.get(id), set: async (id, time) => { if (time === undefined) off.delete(id); else off.set(id, time); } } };
  /** End the fake dsh of `host` (installAssistant), before the next start and before the test removes the folder. The
   * disposers stop the auto queue's timer. They do not stop the write of assistant-projects.json: the first excluded.rule()
   * that sees a new project starts it, and the Host does not wait for it. It put the file in the folder during the removal
   * (ENOTEMPTY). So ask for the rule here, and wait until the file has each project. Then no write is left. */
  const stop = async (host) => {
    for (const end of running.splice(0).reverse()) end?.();
    await host.excluded.ready;
    host.excluded.rule();
    const saved = async () => { try { return JSON.parse(await readFile(join(dir, 'assistant-projects.json'), 'utf8')); } catch (error) { if (error.code === 'ENOENT') return {}; throw error; } };
    for (const limit = Date.now() + 5000; ;) {
      const known = await saved();
      if (workspaces.every((w) => known[w.id]?.path === w.path)) return;
      assert.ok(Date.now() < limit, `timed out: assistant-projects.json has only ${JSON.stringify(known)}`);
      await new Promise((res) => setTimeout(res, 5));
    }
  };
  const assistant = installAssistant(ctx, home, { folder, zone: 'UTC' });
  await assistant.ready;
  const todos = installAssistantTodos(ctx, home, assistant);
  await todos.ready;
  const moves = []; // the chats whose work moved (movedStore): their waiting approvals end
  installAssistantRenew(ctx, assistant, { todos, memory, moved: { add: async (id) => { moves.push([id, prompts.length]); } } });
  const items = [{ id: 'aaaaaaaa', text: 'Karar ver: release day', owner: 'user', created: 1 }];
  await todos.store.change('s-damon', () => ({ list: items }));
  const summary = { at: 5, projects: [{ project: 'acme-web', text: 'The release waits for QA.' }] };
  await todos.summaries.set('s-damon', summary);
  const post = async (body) => {
    const r = await routes.get(ASSISTANT_RENEW_PATH).fetch(new Request(`http://x${ASSISTANT_RENEW_PATH}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
    return { status: r.status, body: await r.json() };
  };
  const savedId = async () => JSON.parse(await readFile(join(dir, 'assistant.json'), 'utf8')).sessionId;
  const tasksFile = await readFile(join(dir, 'assistant-tasks.json'), 'utf8');
  const before = snapshot();
  /** Nothing moved: the Damon chat, its stores and the tasks are as before; each new chat is archived. */
  const unchanged = async (what) => {
    assert.equal(assistant.id(), 's-damon', `${what}: the old chat stays the Damon chat`);
    assert.equal(await savedId(), 's-damon', `${what}: assistant.json`);
    assert.equal(archived.has('s-damon'), false, `${what}: the old chat is not archived`);
    assert.deepEqual(todos.store.of('s-damon'), items, `${what}: the to-do list`);
    assert.deepEqual(todos.summaries.of('s-damon'), summary, `${what}: the summary`);
    assert.equal(snapshot(), before, `${what}: the scheduled tasks`);
    for (let i = 1; i <= created; i++) {
      const id = `s-new-${i}`;
      assert.ok(archived.has(id), `${what}: the new chat ${id} is archived`);
      assert.deepEqual(todos.store.of(id), [], `${what}: no to-do list on ${id}`);
      assert.equal(todos.summaries.of(id), undefined, `${what}: no summary on ${id}`);
      assert.equal(off.has(id), false, `${what}: no memory switch on ${id}`);
    }
    assert.equal(prompts.length, 0, `${what}: no message sent`);
    assert.deepEqual(moves, [], `${what}: no move is kept, so the approvals of the Damon chat stay`);
  };

  // Bad requests.
  for (const body of ['nope', 'null', '[]', {}, { sessionId: '' }, { sessionId: 's-damon', extra: 1 }]) assert.equal((await post(body)).status, 400, JSON.stringify(body));
  // Not the Damon chat.
  assert.equal((await post({ sessionId: 's-web' })).status, 409);
  assert.equal(created, 0, 'no chat for a refused request');

  // Damon or its subagent runs: refused, nothing made.
  agents.get('s-damon').status = 'running';
  let r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 409); assert.match(r.body.error, /Damon is working/);
  agents.get('s-damon').status = 'idle';
  const sub = newAgent('s-damon-sub', { origin: 'subagent', parentSession: 's-damon' }); sub.status = 'running';
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 409, 'a running subagent of Damon'); assert.match(r.body.error, /Damon is working/);
  agents.delete('s-damon-sub');
  assert.equal(created, 0);

  // A dsh whose schedule service cannot change a task (0.2.0, 0.2.1): refused while a task must move.
  services.schedule = { catalog: schedule.catalog };
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 409); assert.match(r.body.error, /cannot move scheduled tasks/);
  services.schedule = schedule;
  await unchanged('no schedule edit');

  // A failure in a middle step: the second task does not move. The first task, the stores and the id come back.
  failEdit = (req) => req.id === 'task-check' && req.patch.target?.sessionId !== 's-damon';
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 500, JSON.stringify(r.body)); assert.match(r.body.error, /Release check.*schedule_conflict.*stays the Damon chat/s);
  failEdit = () => false;
  assert.equal(created, 1);
  await unchanged('middle failure');

  // The archive step: dsh refuses it while a turn or a subagent of the Damon chat runs that started after the busy checks
  // (for example dsh's notice turn when a subagent ends): 409 with the busy text, as the busy checks answer. Also when a
  // background job runs at the same time.
  for (const kind of ['turn', 'subagent', ['job', 'turn']]) {
    archiveFails = kind;
    r = await post({ sessionId: 's-damon' });
    assert.equal(r.status, 409, JSON.stringify(r.body));
    assert.equal(r.body.error, 'Damon is working. Try again when its turn and its subagents end. This chat stays the Damon chat.');
    await unchanged(`archive refused: ${kind}`);
  }
  // A background job of the Damon chat: 409 with dsh's text, which names it.
  archiveFails = 'job';
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error, "cannot archive session 's-damon': the session is active (job). This chat stays the Damon chat.");
  await unchanged('archive refused: a job');
  // Another archive error stays a failure (500).
  archiveFails = 'disk';
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 500); assert.match(r.body.error, /disk is full.*stays the Damon chat/s);
  archiveFails = false;
  await unchanged('archive failure');

  // A failure in the last step: the message does not go.
  promptFails = true;
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 500); assert.match(r.body.error, /queue refused the message.*stays the Damon chat/s);
  promptFails = false;
  await unchanged('last failure');
  assert.equal(created, 7);

  // Two clicks at once: one renew.
  let release; gate = () => new Promise((res) => { release = res; });
  const first = post({ sessionId: 's-damon' });
  await new Promise((res) => setTimeout(res, 20));
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 409, 'a second click while one runs'); assert.match(r.body.error, /already/);
  // A message that the user types while the model writes the note is the newest one: the new chat gets it.
  const typed = (seq, text) => ({ seq, type: 'user/message', data: { source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' }, content: [{ type: 'text', text }] } });
  logs['s-damon'].push(typed(3, 'Bunu da not et: yayın cuma günü.'));
  gate = () => Promise.resolve(); release();
  r = await first;
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const fresh = 's-new-8';
  assert.equal(created, 8); assert.equal(r.body.sessionId, fresh);
  assert.deepEqual(moves, [['s-damon', 1]], 'the move of the old Damon chat is kept after the note went');
  // The tasks: the two active tasks of the old chat move, the old id in an active prompt becomes the new id.
  assert.deepEqual(r.body.schedules, [
    { id: 'task-morning', title: 'Morning summary', target: true, prompt: false },
    { id: 'task-check', title: 'Release check', target: true, prompt: true },
    { id: 'task-report', title: 'Daily report', target: false, prompt: true },
  ]);
  assert.deepEqual(tasks.get('task-morning').target, { kind: 'session', sessionId: fresh });
  assert.equal(tasks.get('task-check').prompt, `Read chat ${fresh} and tell ${fresh} the result.`);
  assert.deepEqual(tasks.get('task-report').target, { kind: 'new', create: {} }, 'a task for new chats keeps its target');
  assert.equal(tasks.get('task-report').prompt, `Send the report to chat ${fresh}.`);
  assert.equal(tasks.get('task-paused').target.sessionId, 's-damon', 'a paused task does not change');
  assert.equal(tasks.get('task-web').prompt, 'Check the site.');
  assert.ok(edits.filter(([req]) => req.action === 'update').every(([req]) => typeof req.expectedUpdatedAt === 'string'), 'each change names the time it read');
  assert.ok(edits.slice(-3).every(([, actor]) => actor === fresh), 'the new chat is the actor: no change notice in it');
  // The Damon chat is the new chat; the old one is archived; the stores moved; the delegated chats stay.
  assert.equal(assistant.id(), fresh); assert.equal(await savedId(), fresh);
  assert.ok(archived.has('s-damon'));
  assert.deepEqual(todos.store.of(fresh), items); assert.deepEqual(todos.store.of('s-damon'), []);
  assert.deepEqual(todos.summaries.of(fresh), summary); assert.equal(todos.summaries.of('s-damon'), undefined);
  assert.equal(off.get(fresh), 123, 'the memory off switch is copied');
  assert.equal(await readFile(join(dir, 'assistant-tasks.json'), 'utf8'), tasksFile, 'the delegated chats stay');
  assert.ok(assistant.tasks.has('s-web'), 'their news go to the Damon chat of the moment (assistant.id())');
  assert.deepEqual(presets.at(-1), [fresh, 'workspace-write']); assert.deepEqual(renames.at(-1), { sessionId: fresh, title: 'Damon' });
  // The note goes last, with the link to the old chat.
  assert.equal(prompts.length, 1);
  assert.equal(prompts[0].sessionId, fresh); assert.equal(prompts[0].mode, 'queue');
  assert.equal(prompts[0].content[0].text, handoffMessage('NOTE: continue the acme-web release.', sessionLink('s-damon'), 'Bunu da not et: yayın cuma günü.'));

  // A new chat changes the panel's reader, not its durable data.
  assert.equal(assistant.panelId(), 's-damon');
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'assistant-todos.json'), 'utf8')).lists['s-damon'], items);
  await assert.rejects(todos.store.change('s-damon', () => ({ list: [] })), /no longer Damon/);
  assert.deepEqual(todos.store.of(fresh), items);
  // A second click with the old id (a page that did not update yet): refused, nothing made.
  r = await post({ sessionId: 's-damon' });
  assert.equal(r.status, 409); assert.equal(created, 8);
  assert.equal(assistant.id(), fresh);
  const notes = { at: 17, items: [{ title: 'Check', text: 'Check status', why: 'Review', source: 'Damon' }] };
  await todos.suggestions.set(fresh, notes);
  const attempted = { id: 'bbbbbbbb', text: 'Check docs', owner: 'agent', created: 22 };
  const pending = { ...attempted, id: 'cccccccc', text: 'Check links' };
  const fingerprint = i => createHash('sha256').update(JSON.stringify([i.id, i.created, i.text])).digest('hex');
  await todos.store.change(fresh, () => ({ list: [...items, attempted, pending] }));
  const ledger = join(dir, 'assistant-auto-queue.json');
  await stop(assistant);
  await writeFile(ledger, JSON.stringify({ on: true, claims: {}, backlog: {},
    effects: { [fresh + '/' + fingerprint(attempted)]: { state: 'delegated' } } }));
  // Simulate the lost chat pointer that used to leave all three panel sections empty.
  await writeFile(join(dir, 'assistant.json'), '{}');
  const restored = installAssistant(ctx, home, { folder, zone: 'UTC', memory });
  await restored.ready;
  const panel = installAssistantTodos(ctx, home, restored);
  await panel.ready;
  failEdit = req => req.id === 'task-check';
  for (let n = 0; n < 2; n++) {
    const before = created;
    await assert.rejects(restored.ensure(), /schedule_conflict/);
    assert.equal(created, before + 1);
    assert.ok(archived.has('s-new-' + created), 'failed recovery must archive its new chat');
    assert.equal(tasks.get('task-morning').target.sessionId, fresh);
    assert.equal(off.has('s-new-' + created), false);
  }
  failEdit = () => false;
  // Simulate a full/unwritable session pointer after the schedule edits succeeded.
  const blockedWrite = join(dir, 'assistant.json.' + process.pid + '.tmp');
  await mkdir(blockedWrite);
  await assert.rejects(restored.ensure(), { code: 'EISDIR' });
  await rm(blockedWrite, { recursive: true });
  assert.equal(JSON.parse(await readFile(join(dir, 'assistant-panel.json'), 'utf8')).session, fresh);
  assert.ok(archived.has('s-new-' + created));
  assert.equal(tasks.get('task-morning').target.sessionId, fresh);
  const replacement = await restored.ensure();
  assert.notEqual(replacement, fresh);
  assert.deepEqual(panel.store.of(replacement), [...items, attempted, pending]);
  assert.deepEqual(panel.summaries.of(replacement), summary);
  assert.deepEqual(panel.suggestions.of(replacement), notes);
  assert.equal(tasks.get('task-morning').target.sessionId, replacement);
  assert.ok(tasks.get('task-report').prompt.includes(replacement));
  assert.equal(off.get(replacement), 123);
  assert.deepEqual(panel.store.of(fresh), []);
  await stop(restored);
  const restarted = installAssistant(ctx, home, { folder, zone: 'UTC', memory });
  await restarted.ready;
  const again = installAssistantTodos(ctx, home, restarted);
  await again.ready;
  const saved = JSON.parse(await readFile(ledger, 'utf8'));
  assert.deepEqual(saved.backlog[replacement], [fingerprint(pending)], 'only new work is eligible after recovery');
  for (const old of ['s-damon', fresh]) {
    await assert.rejects(again.store.change(old, () => ({ list: [] })), /no longer Damon/);
    await assert.rejects(again.summaries.set(old, undefined), /no longer Damon/);
    await assert.rejects(again.suggestions.set(old, undefined), /no longer Damon/);
  }
  assert.deepEqual(again.store.of(replacement), [...items, attempted, pending]);
  await stop(restarted);
  console.log('assistant renew checks passed');
} finally {
  await rm(home, { recursive: true, force: true });
}
