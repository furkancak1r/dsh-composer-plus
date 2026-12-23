import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate as yieldTurn } from 'node:timers/promises';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';
import { installWatchers } from '../src/watchers.mjs';

const rule = { workspaceId: 'a', source: 'main', condition: '', action: 'notify', budget: 3,
  intervalMinutes: 5, quiet: '', window: '', dedupeKey: '' };
const prefix = '/api/composer-plus.';
function fixture(t) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'job-host-')));
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const state = join(dir, 'watchers.json'), log = join(dir, 'jobs/events.jsonl');
  const workspaces = ['a','b'].map(id => ({ id, path: join(home, id), sessionIds: [] }));
  for (const w of workspaces) mkdirSync(w.path);
  const routes = {}, hooks = {}, events = [], prompts = [], pushes = [], changes = [];
  let dispose, api, now = new Date(2026, 0, 2, 10).getTime();
  const session = { id: 'watcher-chat', header: { cwd: workspaces[0].path }, snapshotEvents: () => events };
  const agent = { id: session.id, session, status: 'idle', ctx: { on(name, fn) { hooks[name] = fn; }, tools: { guard() {} } },
    inbox: { nextTurn: [], nextStep: [], remove(id) { this.nextTurn = this.nextTurn.filter(x => x.id !== id); } },
    cancel() { changes.push('stop'); } };
  const services = { workspaceRegistry: { list: () => workspaces }, agents: { list: () => [agent] },
    llm: { stream() {}, prepareCall() {} }, commands: { find: () => true,
      execute: async () => { events.push({ type: 'plan/mode', data: { active: true } }); return { result: { kind: 'success' } }; } } };
  const ctx = {
    effect: f => { dispose = f(); }, on: (name, fn) => { hooks[name] = fn; },
    connection: { fetch: { register: r => { routes[r.path] = r.fetch; } } },
    sessionController: { create: async () => { workspaces[0].sessionIds.push(session.id); return { sessionId: session.id }; },
      resolveAgent: async () => ({ agent }), prompt: async req => { prompts.push(req); } },
    sessionQuery: { observeSession: async () => ({ events, inheritedEventCount: 0 }) },
  };
  const login = { supported: true, profile: 'web', on: false };
  const deps = { now: () => now, serviceOf: name => services[name], isRootChat: () => true,
    push: n => pushes.push(n), runGit: async (_, root, args) =>
      ({ code: 0, stdout: args.includes('--show-toplevel') ? root : '1'.repeat(40) }),
    loginRunner: { status: () => ({ ...login }), setOn: async on => { changes.push(on); login.on = on; return { ...login }; } },
    confirmLogin: async () => false };
  function restart() { dispose?.(); api = installWatchers(ctx, home, deps); }
  restart();
  t.after(() => { dispose(); rmSync(home, { recursive: true, force: true }); });
  async function call(path, body, code = 200, headers = {}) {
    const req = new Request('http://localhost' + prefix + path, body === undefined ? {} : {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const res = await routes[new URL(req.url).pathname](req);
    const data = await res.json();
    assert.equal(res.status, code, JSON.stringify(data));
    return data;
  }
  async function enable() { await call('watchers', { on: true }); await call('durable-jobs', { on: true }); }
  async function add(patch = {}) { return (await call('watcher-rules', { action: 'add', rule: { ...rule, ...patch } })).rules.at(-1).id; }
  async function check(id) {
    const r = await call('watcher-rules', { action: 'check', id });
    await yieldTurn();
    return r;
  }
  const list = async (scope = 'a') => (await call('jobs?workspaceId=' + scope)).jobs;
  const control = (action, id, code) => call('jobs', { action, id, workspaceId: 'a' }, code);
  async function tick(ms = 5000) { now += ms; t.mock.timers.tick(5000); await yieldTurn(); }
  function rewind(reason) {
    dispose();
    const entries = readFileSync(log, 'utf8').trim().split('\n');
    const i = entries.findLastIndex(line => JSON.parse(line).job.reason === reason);
    assert.ok(i >= 0);
    writeFileSync(log, entries.slice(0, i + 1).join('\n') + '\n');
    restart();
  }
  function claim() {
    const message = { id: 'm', source: { kind: 'user', rpcId: prompts[0].requestId } };
    hooks['agent/inbox/claimed']({ agent, message });
    events.push({ type: 'turn/start', data: { turn: 1 } }, { type: 'user/message', data: message });
  }
  function finish(kind = 'completed') {
    const event = { type: 'turn/end', data: { turn: 1, reason: { kind } } };
    events.push(event);
    hooks['session/event'](session, event);
  }
  const signal = new AbortController().signal;
  const request = () => hooks['agent/request']({ agent, signal }, async () => ({ provider: 'fake', maxTokens: 4000 }));
  const stream = config => hooks['llm/stream']({ sessionId: session.id, signal, ...config }, () => 'streamed');
  return { home, state, log, events, session, prompts, pushes, changes, login, agent, deps, services, ctx, hooks,
    workspaces, restart, dispose: () => dispose(), owns: id => api.ownsSession(id), get api() { return api; },
    call, enable, add, check, tick, list, control, rewind, claim, finish, request, stream };
}

test('settings alone never dispatch, login requires explicit local confirmation and supported profile', async t => {
  const f = fixture(t);
  assert.deepEqual(await f.call('durable-jobs'), { on: true });
  assert.equal((await f.call('login-runner')).on, false);
  assert.equal((await f.call('watchers')).on, true);
  assert.deepEqual(await f.list(), [], 'no rule and no job: nothing runs');
  await f.call('durable-jobs', { on: false });
  await f.call('watchers', { on: false });
  assert.deepEqual(await f.call('durable-jobs'), { on: false });
  assert.equal((await f.call('watchers')).on, false);
  await f.call('login-runner', { on: true }, 403);
  await f.call('login-runner', { on: true, command: 'bad' }, 400);
  f.deps.confirmLogin = async () => true;
  f.restart();
  await f.call('login-runner', { on: true }, 403, { 'x-composer-plus-via': 'computer' });
  await f.call('login-runner', { on: true }, 403, { 'sec-fetch-site': 'cross-site' });
  assert.deepEqual(f.changes, []);
  assert.equal((await f.call('login-runner', { on: true })).on, true);
  await f.call('login-runner', { on: false });
  f.login.supported = false;
  assert.equal((await f.call('login-runner', { on: true })).on, false);
  assert.deepEqual(f.changes, [true, false]);
  assert.deepEqual(f.prompts, []);
});

test('jobs are watcher-only, filtered before pagination and bound to canonical workspace', async t => {
  const f = fixture(t);
  await f.call('durable-jobs', { on: false });
  assert.deepEqual(await f.call('durable-jobs'), { on: false });
  await f.call('watchers', { on: true });
  await f.check(await f.add());
  assert.deepEqual(await f.list(), []);
  await f.enable();
  for (const [workspaceId, dedupeKey] of [['a','1'], ['b','2'], ['a','3'], ['b','4']]) await f.check(await f.add({ workspaceId, dedupeKey }));
  const page1 = await f.call('jobs?workspaceId=a&limit=1');
  assert.equal(page1.more, true);
  assert.equal(page1.jobs[0].state, 'done');
  assert.equal(page1.jobs[0].workspaceId, 'a');
  assert.ok(!('checkpoint' in page1.jobs[0]));
  const page2 = await f.call('jobs?workspaceId=a&offset=1&limit=1');
  assert.equal(page2.more, false);
  assert.notEqual(page2.jobs[0].id, page1.jobs[0].id);
  await f.control('cancel', (await f.list('b'))[0].id, 404);
  await f.control('create', page1.jobs[0].id, 400);
  for (const q of ['', '?workspaceId=z', '?workspaceId=a&offset=-1', '?workspaceId=a&limit=101', '?workspaceId=a&workspaceId=b']) await f.call('jobs' + q, undefined, 400);
  f.workspaces[0].path = f.workspaces[1].path;
  assert.deepEqual(await f.list(), []);
  await f.control('pause', page1.jobs[0].id, 404);
});

test('no rule keeps the job store closed, the first rule opens it', async t => {
  const f = fixture(t);
  assert.deepEqual(await f.call('durable-jobs'), { on: true });
  assert.equal((await f.call('watchers')).on, true);
  assert.equal(existsSync(join(f.log, '..')), false, 'no rule: no jobs folder');
  assert.equal(f.api.status().jobs.available, false, 'no rule: the job store is not open');
  assert.deepEqual(await f.list(), [], 'no rule: the job list is empty');
  const id = await f.add();
  assert.equal(existsSync(join(f.log, '..')), true, 'the first rule opens the job store folder');
  assert.equal(f.api.status().jobs.available, true, 'the job store is open');
  assert.equal(existsSync(f.log), false, 'no job yet: no journal until the first job');
  await f.check(id);
  assert.equal(existsSync(f.log), true, 'the first job writes jobs/events.jsonl');
  f.restart();
  assert.equal(f.api.status().jobs.available, true, 'a saved rule opens the store at start');
  assert.equal((await f.list()).length, 1, 'the saved job survives the restart');
});

test('crash between fsync and watcher projection repairs a single claim, paused/cancelled jobs survive restart', async t => {
  const f = fixture(t);
  await f.enable();
  const id = await f.add();
  const before = readFileSync(f.state);
  await f.check(id);
  f.rewind('queued');
  f.dispose();
  writeFileSync(f.state, before);
  f.pushes.length = 0;
  f.restart();
  const job = (await f.list())[0];
  const view = await f.call('watcher-rules');
  assert.equal(view.rules[0].used, 1);
  await f.control('pause', job.id);
  f.restart();
  await f.tick();
  assert.equal((await f.list())[0].reason, 'paused');
  await f.control('resume', job.id);
  await f.control('cancel', job.id);
  f.restart();
  await f.tick();
  await f.check(id);
  assert.equal((await f.list())[0].state, 'cancelled');
  assert.equal((await f.list()).length, 1);
  assert.deepEqual(f.pushes, []);
});

test('PDOS operation receipt survives a crash before checkpoint with no second task', async t => {
  const f = fixture(t);
  const store = new PdosStore(join(f.home, 'pdos'));
  store.open();
  try {
    const project = store.execute({ type: 'project.upsert', operationId: 'seed', payload: { project: { name: 'Demo', roots: [f.workspaces[0].path] } } });
    f.deps.pdosHandle = { isOn: () => true, store: () => store };
    f.restart();
    await f.enable();
    const id = await f.add({ action: 'task' });
    const before = readFileSync(f.state);
    await f.check(id);
    const task = (await f.list())[0].taskId;
    assert.equal(store.state.tasks[task].projectId, project.projectId);
    f.rewind('task pending');
    f.dispose();
    writeFileSync(f.state, before);
    f.pushes.length = 0;
    f.restart();
    await f.tick();
    const [out] = await f.list();
    assert.equal(out.state, 'done');
    assert.equal(out.taskId, task);
    assert.equal(f.pushes.length, 1);
    assert.equal(Object.keys(store.state.tasks).length, 1);
    f.rewind('notify pending');
    await f.tick();
    assert.equal((await f.list())[0].state, 'done');
    assert.equal(f.pushes.length, 1);
  } finally { store.close(); }
});

test('plan charges each stream and retry before dispatch, enforces output ceiling and refuses duplicate streams', async t => {
  const f = fixture(t);
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  assert.equal(f.prompts.length, 1);
  assert.ok(f.owns(f.session.id));
  f.claim();
  for (let i = 1; i <= 4; i++) {
    const config = await f.request();
    assert.equal(config.maxTokens, 2048);
    assert.equal(JSON.parse(readFileSync(f.log, 'utf8').trim().split('\n').at(-1)).job.tokensReserved, i * 2048);
    assert.equal(f.stream(config), 'streamed');
    assert.throws(() => f.stream(config));
  }
  await assert.rejects(f.request(), /tokens/);
  f.finish('error');
  await yieldTurn();
  const [job] = await f.list();
  assert.equal(job.lastError, 'tokens');
  assert.equal(job.tokensReserved, job.budget.maxTokens);
  assert.equal(job.state, 'blocked');
  assert.equal(f.pushes.length, 0);
});

test('matching completed own turn is evidence, inherited or missing turns do not replay', async t => {
  const f = fixture(t);
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  f.claim();
  f.stream(await f.request());
  f.finish();
  await yieldTurn();
  assert.equal((await f.list())[0].state, 'done');
  f.rewind('output tokens reserved');
  await f.tick();
  assert.equal((await f.list())[0].state, 'done');
  f.ctx.sessionQuery.observeSession = async () => ({ events: f.events, inheritedEventCount: f.events.length });
  f.rewind('output tokens reserved');
  await f.tick();
  assert.equal((await f.list())[0].state, 'blocked');
  assert.equal(f.prompts.length, 1);
});

for (const action of ['cancel', 'pause', 'durable-jobs', 'watchers']) test(action + ' aborts running plan without replay', async t => {
  const f = fixture(t);
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  const [job] = await f.list();
  f.claim();
  const config = await f.request();
  if (action.includes('-') || action === 'watchers') await f.call(action, { on: false });
  else await f.control(action, job.id);
  assert.throws(() => f.stream(config));
  assert.deepEqual(f.changes, ['stop']);
  f.restart();
  await f.tick();
  assert.equal(f.prompts.length, 1);
  assert.equal(f.pushes.length, 0);
});

test('unknown notification outcome stays blocked, no fallback when a metering service is missing', async t => {
  const f = fixture(t);
  await f.enable();
  f.deps.push = () => { throw Error('PRIVATE'); };
  delete f.services.llm;
  f.restart();
  await f.check(await f.add());
  await f.check(await f.add({ action: 'plan', dedupeKey: 'plan' }));
  f.restart();
  await f.tick();
  const jobs = await f.list();
  assert.equal(jobs[1].state, 'blocked');
  assert.equal(jobs[0].lastError, 'unsupported');
  assert.doesNotMatch(JSON.stringify(jobs), /PRIVATE/);
  assert.equal(f.prompts.length, 0);
});

test('quiet hours postpone recovery without losing an attempt or reviving a paused job', async t => {
  const f = fixture(t);
  await f.enable();
  await f.check(await f.add({ quiet: '10:01-10:02' }));
  f.rewind('queued');
  f.pushes.length = 0;
  await f.tick(60000);
  const [job] = await f.list();
  assert.equal(job.state, 'waiting');
  assert.equal(job.reason, 'Quiet hours');
  assert.equal(job.attempts, 0);
  await f.control('pause', job.id);
  await f.tick(60000);
  assert.equal((await f.list())[0].reason, 'paused');
  await f.control('resume', job.id);
  await f.tick();
  assert.equal((await f.list())[0].state, 'done');
});

test('only a transient lookup before admission retries, using the same created session', async t => {
  const f = fixture(t);
  const resolve = f.ctx.sessionController.resolveAgent;
  f.ctx.sessionController.resolveAgent = async () => { throw Object.assign(new Error('private'), { status: 503 }); };
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  const [retry] = await f.list();
  assert.equal(retry.state, 'retrying');
  assert.equal(retry.lastError, 'server');
  assert.equal(f.prompts.length, 0);
  f.ctx.sessionController.resolveAgent = resolve;
  f.ctx.sessionController.prompt = async req => { f.prompts.push(req); throw Object.assign(new Error('ambiguous'), { status: 503 }); };
  await f.tick();
  assert.equal(f.prompts[0].sessionId, retry.sessionId);
  assert.equal((await f.list())[0].state, 'blocked');
  f.restart();
  await f.tick();
  assert.equal(f.prompts.length, 1);
  assert.equal(f.workspaces[0].sessionIds.length, 1);
});

test('budget guard rejects an overridden ceiling, independent side streams and late admission', async t => {
  const f = fixture(t);
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  f.claim();
  const config = await f.request();
  assert.throws(() => f.stream({ ...config, purpose: 'title' }), /tokens/);
  assert.throws(() => f.stream({ ...config, maxTokens: 999999 }), /tokens/);
  f.finish('error');
  await yieldTurn();
  assert.equal((await f.list())[0].lastError, 'tokens');
  assert.throws(() => f.stream(config));
});

test('discarding a queued native request persists user stop', async t => {
  const f = fixture(t);
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  f.hooks['agent/inbox/discarded']({ agent: f.agent, message: { source: { kind: 'user', rpcId: f.prompts[0].requestId } } });
  await yieldTurn();
  f.restart();
  await f.tick();
  assert.equal((await f.list())[0].state, 'cancelled');
  assert.equal(f.prompts.length, 1);
});

test('busy plan admits queued checks, bypasses aliases and nested roots for sibling, wakes without timer', { timeout: 3000 }, async t => {
  const f = fixture(t);
  const root = f.workspaces[0].path, alias = join(f.home, 'alias'), nested = join(root, 'child');
  symlinkSync(root, alias, 'dir');
  mkdirSync(nested);
  f.workspaces.push({ id: 'alias', path: alias }, { id: 'nested', path: nested });
  await f.enable();
  await f.check(await f.add({ action: 'plan' }));
  f.claim();
  f.stream(await f.request());
  for (const workspaceId of ['a', 'alias', 'nested']) {
    await f.check(await f.add({ workspaceId, dedupeKey: workspaceId }));
    assert.equal((await f.list(workspaceId))[0].state, 'queued');
  }
  // Even a slow manual probe on A must not occupy B's dispatch slot.
  const git = f.deps.runGit, gate = Promise.withResolvers(), entered = Promise.withResolvers();
  f.deps.runGit = async (...args) => {
    if (args[1] === root) { entered.resolve(); await gate.promise; }
    return git(...args);
  };
  const duplicate = f.check(await f.add({ dedupeKey: 'a' }));
  await entered.promise;
  const id = await f.add({ workspaceId: 'b' });
  const admission = await f.call('watcher-rules', { action: 'check', id });
  assert.equal(admission.rules.at(-1).used, 1);
  assert.deepEqual(admission.notices, []);
  assert.equal((await f.list('b'))[0].state, 'queued');
  await yieldTurn();
  assert.equal((await f.list('b'))[0].state, 'done');
  assert.equal((await f.list())[1].state, 'running');
  assert.equal(f.pushes.length, 1);
  gate.resolve();
  await duplicate;
  f.finish();
  for (let i = 0; i < 5; i++) await yieldTurn();
  for (const id of ['a', 'alias', 'nested']) assert.equal((await f.list(id))[0].state, 'done');
  assert.equal(f.pushes.length, 5);
  assert.equal(f.prompts.length, 1);
});
