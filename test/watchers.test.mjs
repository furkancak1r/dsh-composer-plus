import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { open } from 'node:fs/promises';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';
import { createHash } from 'node:crypto';
import { constants, existsSync, linkSync, readFileSync, readdirSync, mkdtempSync, mkdirSync, realpathSync, symlinkSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { installWatchers, jobErrorKey } from '../src/watchers.mjs';

const rule = { workspaceId: 'w', source: 'workflow', condition: 'failure', action: 'notify',
  intervalMinutes: 5, budget: 3, quiet: '', window: '', dedupeKey: '' };
const ok = stdout => ({ code: 0, stdout });
// Old tests expect direct dispatch, so the default fixture saves watchers off with durableJobs false.
// Pass { save: null } for a fresh home with no saved file.
function fixture(t, { save = { on: false, durableJobs: false, rules: [], notices: [], claims: [] } } = {}) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'watchers-')));
  const root = join(home, 'repo');
  mkdirSync(root);
  const events = [], routes = {}, hooks = {};
  let dispose, clock = new Date(2026, 1, 1, 23, 30).getTime();
  const workspace = { id: 'w', path: root, sessionIds: ['s'] };
  const commands = { find: () => true, execute: async (_, cmd) => { events.push(cmd); return { result: { kind: 'success' } }; } };
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const file = join(dir, 'watchers.json');
  const read = { name: 'read', parameters: { properties: { file_path: { type: 'string' } } } };
  const guards = [], scoped = {};
  const agent = { id: 'new', session: { id: 'new', header: { cwd: root } },
    ctx: { tools: { guard: fn => guards.push(fn) }, on: (name, fn) => { scoped[name] = fn; } },
    inbox: { nextStep: [], nextTurn: [], remove(id) {
      for (const lane of ['nextStep', 'nextTurn']) this[lane] = this[lane].filter(m => m.id !== id);
    } }, cancel: () => events.push('cancelled') };
  const services = { commands, tools: { get: (name, scope) => scope === agent && name === 'read' ? read : undefined }, agents: { list: () => [agent] },
    fs: { resolve: async (name, { cwd }) => realpathSync(name.startsWith('/') ? name : join(cwd, name)), processPath: t => t },
    workingDirectory: { ensure: async () => root, get: () => root }, workspaceRegistry: { list: () => [workspace] } };
  const ctx = {
    effect: f => { dispose = f(); }, on: (name, f) => { hooks[name] = f; },
    connection: { fetch: { register: r => { routes[r.path.split('.').pop()] = r.fetch; } } },
    subprocess: { resolveExecutable: async () => '/fake/gh' },
    sessionController: { create: async () => ({ sessionId: 'new' }), resolveAgent: async () => ({ agent }),
      prompt: async req => events.push(req.content[0].text) },
  };
  const deps = {
    now: () => clock, serviceOf: name => services[name],
    isRootChat: s => s.header.origin !== 'subagent',
    pdosHandle: { isOn: () => true, store: () => ({ state: { projects: { p: { id: 'p', roots: [root] } } }, execute: op => { events.push(op); return { taskId: 'task1' }; } }) },
    push: n => events.push(n.text),
    runGit: async (_, cwd, args) => ok(args.includes('--show-toplevel') ? cwd : args[0] === 'config' ? 'git@github.com:a/b.git' : 'a'.repeat(40)),
    runTool: async (_, exe, cwd, args) => {
      assert.deepEqual(args.slice(0, 5), ['api','--hostname','github.com','--method','GET']);
      assert.ok(args[5].startsWith('repos/a/b/'));
      return ok(JSON.stringify(args[5].includes('actions/') ? { workflow_runs: [{ id: 7, conclusion: 'failure' }] } : [{ id: 8, body: 'SECRET' }]));
    },
  };
  let handle; function restart() { dispose?.(); handle = installWatchers(ctx, home, deps); }
  if (save !== null) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(save));
  }
  restart();
  t.after(() => { dispose(); rmSync(home, { recursive: true, force: true }); });
  async function request(body, status = 200, route = 'watcher-rules') {
    const res = await routes[route](new Request('http://localhost/', body ? { method: 'POST', body: JSON.stringify(body) } : {}));
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data));
    return data;
  }
  return { root, dir, file, agent, guards, services, scoped, ctx, events, deps, hooks, commands, workspace, restart, request, dispose: () => dispose(),
    jobsDir: join(dir, 'jobs'),
    durableJobs: on => request({ on }, 200, 'durable-jobs'),
    status: () => handle.status(), sourceOf: (agent) => handle.sourceOf(agent),
    advance: (minutes = 6) => { clock += minutes * 60000; },
    toggle: on => request(on === undefined ? undefined : { on }, 200, 'watchers'),
    add: async (patch = {}, status) => (await request({ action: 'add', rule: { ...rule, ...patch } }, status)).rules?.at(-1).id,
    check: (id, status) => request({ action: 'check', id }, status) };
}

test('a saved off, strict input, atomic task claim survives restart and re-add', async t => {
  const f = fixture(t);
  assert.deepEqual(await f.toggle(), { on: false });
  for (const patch of [{ source: 'test', condition: 'npm test; exit' }, { action: 'push' }, { action: 'merge' }, { action: 'comment' },
    { workspaceId: '../w' }, { workspaceId: 'unknown' }, { intervalMinutes: 4 }, { budget: 1.5 }, { quiet: '24:00-03:00' },
    { source: 'audit', condition: '--registry=x' }, { source: 'review', condition: '../' }, { source: 'issue', condition: 'label:x&y' }]) await f.add(patch, 400);
  const id = await f.add({ action: 'task' });
  await f.check(id, 409);
  await f.toggle(true);
  assert.equal((await f.check(id)).notices[0].taskId, 'task1');
  f.restart();
  f.advance();
  assert.equal((await f.check(id)).rules[0].used, 1);
  await f.request({ action: 'remove', id });
  await f.check(await f.add({ action: 'task' }));
  assert.equal(f.events.length, 2);
  assert.equal(f.events[0].type, 'task.create');
});

test('quiet, window, budget, main, review, issue and sanitized failures', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const id = await f.add({ source: 'main', condition: '', quiet: '23:00-01:00', window: '02:00-03:00', budget: 1 });
  assert.equal((await f.check(id)).rules[0].reason, 'Quiet hours');
  f.advance(100);
  assert.equal((await f.check(id)).rules[0].reason, 'Outside work window');
  f.advance(60);
  await f.check(id);
  f.advance();
  assert.equal((await f.check(id)).rules[0].reason, 'Budget exhausted');
  await f.check(await f.add({ source: 'issue', condition: 'label:needs help' }));
  await f.check(await f.add({ source: 'review', condition: '42' }));
  assert.equal(f.events.length, 3);
  f.deps.runTool = async () => ({ code: 1, stderr: 'SECRET' });
  const data = await f.check(await f.add());
  assert.ok(data.rules.at(-1).error);
  assert.ok(!JSON.stringify(data).includes('SECRET'));
});

test('strict plan before first prompt, no fallback or replay after failure', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const prompt = f.ctx.sessionController.prompt;
  f.ctx.sessionController.prompt = req => {
    f.message = { source: { kind: 'user', rpcId: req.requestId } };
    return prompt(req);
  };
  await f.check(await f.add({ action: 'plan' }));
  assert.equal(f.events[0], '/plan');
  assert.match(f.events[1], /Read-only/);
  f.hooks['agent/inbox/claimed']({ agent: f.agent, message: f.message });
  f.hooks['session/event'](f.agent.session, { type: 'turn/end' });
  f.commands.execute = async () => ({ result: { kind: 'error' } });
  const id = await f.add({ action: 'plan', dedupeKey: 'other' });
  assert.ok((await f.check(id)).rules.at(-1).error);
  f.restart();
  f.advance();
  f.commands.execute = async () => f.events.push('replayed');
  await f.check(id);
  assert.equal(f.events.length, 3);
});

test('completed foreground npm test only, canonical cwd or explicit old workdir, no tool invocation', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const id = await f.add({ source: 'test', condition: 'npm test' });
  const exec = { name: 'bash', arguments: { command: 'npm test' }, agent: { session: { id: 's', header: {} } }, callId: 'c' };
  function result(value, patch = {}, isError = false) {
    f.hooks['tools/result']({ ...exec, ...patch }, { isError, value: { kind: 'foreground', exitCode: 1, stdout: 'SECRET', ...value } });
  }
  result({});
  for (const v of [{ stopped: true }, { cwd: '/' }, { timedOut: true }, { aborted: true }, { signal: 'SIGINT' }, { exitCode: null }, { kind: 'background' }]) result({ cwd: f.root, ...v });
  result({ cwd: f.root }, { agent: { session: { id: 's', header: { origin: 'subagent' } } } });
  result({ cwd: f.root }, { arguments: { command: 'npm test && echo hi' } });
  result({ cwd: f.root }, {}, true);
  assert.equal((await f.check(id)).notices.length, 0);
  f.advance();
  result({ cwd: f.root });
  await f.check(id);
  f.advance();
  result({ exitCode: 0 }, { arguments: { command: 'npm test', workdir: f.root }, callId: 'c2' });
  await f.check(id);
  assert.deepEqual(f.events, ['npm test exited with code 1', 'npm test exited with code 0']);
});

test('audit stays local and rejects symlinks', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const report = JSON.stringify({ metadata: { vulnerabilities: { high: 1, critical: 0 } } });
  writeFileSync(join(f.root, 'npm-audit.json'), report);
  const id = await f.add({ source: 'audit', condition: 'high' });
  await f.check(id);
  assert.equal(f.events.length, 1);
  f.advance();
  const outside = join(f.root, '..', 'outside');
  writeFileSync(outside, report);
  rmSync(join(f.root, 'npm-audit.json'));
  symlinkSync(outside, join(f.root, 'npm-audit.json'));
  assert.ok((await f.check(id)).rules[0].error);
});

for (const action of ['disable', 'remove', 'dispose', 'replace']) test(action + ' cancels pending dispatch', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const id = await f.add({ action: 'plan' });
  const gate = Promise.withResolvers(), started = Promise.withResolvers();
  f.deps.runTool = async () => { started.resolve(); return gate.promise; };
  const pending = f.check(id);
  await started.promise;
  await f.check(id, 409);
  if (action === 'disable') await f.toggle(false);
  if (action === 'remove') await f.request({ action, id });
  if (action === 'dispose') f.dispose();
  if (action === 'replace') f.workspace.path = tmpdir();
  gate.resolve(ok('{"workflow_runs":[{"id":1,"conclusion":"failure"}]}'));
  await pending;
  assert.deepEqual(f.events, []);
});

test('audit rejects a real FIFO without blocking', { skip: process.platform === 'win32' }, async t => {
  const f = fixture(t);
  const fifo = join(f.root, 'npm-audit.json');
  execFileSync('mkfifo', [fifo]);
  await f.toggle(true);
  const id = await f.add({ source: 'audit', condition: 'critical' });
  let blocked = false;
  const unblock = setTimeout(async () => {
    blocked = true;
    try { await (await open(fifo, constants.O_WRONLY | constants.O_NONBLOCK)).close(); } catch { /* no reader */ }
  }, 1500);
  try {
    assert.ok((await f.check(id)).rules[0].error);
    assert.equal(blocked, false);
    assert.deepEqual(f.events, []);
  } finally { clearTimeout(unblock); }
});

test('real PDOS engine requires exactly one canonical project before spending budget', async t => {
  const f = fixture(t);
  const store = new PdosStore(join(f.root, 'pdos'));
  store.open();
  try {
    const project = (name, path) => store.execute({ type: 'project.upsert', operationId: 'project-' + name,
      payload: { project: { name, roots: [path] } } }).projectId;
    project('Elsewhere', tmpdir());
    f.deps.pdosHandle = { store: () => store, isOn: () => true };
    f.restart();
    await f.toggle(true);
    const id = await f.add({ action: 'task', budget: 1 });
    const missing = (await f.check(id)).rules[0];
    assert.equal(missing.used, 0);
    assert.match(missing.error, /No matching PDOS/);
    assert.equal(Object.keys(store.state.tasks).length, 0);
    const expected = project('Demo', f.root);
    f.advance();
    const data = await f.check(id);
    assert.equal(data.rules[0].error, '');
    const task = store.state.tasks[data.notices[0].taskId];
    assert.equal(task.projectId, expected);
    assert.equal(task.status, 'BACKLOG');
    project('Duplicate', f.root);
    const other = await f.add({ action: 'task', dedupeKey: 'other' });
    assert.match((await f.check(other)).rules.at(-1).error, /Ambiguous/);
    assert.equal(Object.keys(store.state.tasks).length, 1);
  } finally { store.close(); }
});

test('one timer, persisted off, no automatic retries beyond budget', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const f = fixture(t);
  let calls = 0;
  f.deps.runTool = async () => ok(JSON.stringify({ workflow_runs: [{ id: ++calls, conclusion: 'failure' }] }));
  const id = await f.add({ budget: 1 });
  async function tick() {
    f.advance();
    t.mock.timers.tick(5000);
    await new Promise(resolve => setImmediate(resolve));
  }
  await tick();
  assert.equal(calls, 0);
  await f.toggle(true);
  await f.toggle(true);
  await tick();
  assert.equal(calls, 1);
  await f.toggle(false);
  f.restart();
  await f.check(id, 409);
  await tick();
  assert.equal((await f.toggle()).on, false);
  await f.toggle(true);
  await tick();
  const data = await f.check(id);
  assert.equal(calls, 1);
  assert.equal(data.rules[0].nextCheck, 0);
  assert.equal(data.notices.length, 1);
});

test('off during /plan blocks the first prompt and preserves the spent claim', async t => {
  const f = fixture(t);
  const entered = Promise.withResolvers(), finish = Promise.withResolvers();
  f.commands.execute = async (_, cmd, args, signal) => {
    entered.resolve(signal);
    return finish.promise;
  };
  await f.toggle(true);
  const id = await f.add({ action: 'plan', budget: 1 });
  const pending = f.check(id);
  const signal = await entered.promise;
  await f.toggle(false);
  assert.equal(signal.aborted, true);
  finish.resolve({ result: { kind: 'success' } });
  await pending;
  f.restart();
  await f.toggle(true);
  f.advance();
  const data = await f.check(id);
  assert.equal(data.rules[0].used, 1);
  assert.equal(data.notices.length, 0);
  assert.deepEqual(f.events, []);
});

const tests = { source: 'test', condition: 'npm test' };
function outcome(f, callId, exitCode) {
  f.hooks['tools/result']({ name: 'bash', arguments: { command: 'npm test' }, callId,
    agent: { session: { id: 's', header: {} } } }, { isError: false,
    value: { kind: 'foreground', cwd: f.workspace.path, exitCode, stdout: 'PRIVATE_OUTPUT' } });
}

test('test backlog is ordered, survives restart and cannot cross a recycled workspace ID', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const a = await f.add(tests);
  outcome(f, 'first', 1);
  outcome(f, 'first', 1);
  outcome(f, 'second', 2);
  f.restart();
  const bRoot = join(f.root, '..', 'different');
  mkdirSync(bRoot);
  f.workspace.path = bRoot;
  const b = await f.add(tests);
  assert.equal((await f.check(b)).notices.length, 0);
  outcome(f, 'first', 3);
  f.advance();
  assert.equal((await f.check(b)).notices[0].text, 'npm test exited with code 3');
  f.workspace.path = f.root;
  assert.equal((await f.request()).notices.length, 0);
  await f.check(a);
  f.restart();
  f.advance();
  await f.check(a);
  assert.deepEqual(f.events, [3, 1, 2].map(n => 'npm test exited with code ' + n));
  assert.doesNotMatch(readFileSync(f.file, 'utf8'), /PRIVATE_OUTPUT/);
});

test('a burst cannot evict older test results or grow storage without bound', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const id = await f.add({ ...tests, budget: 100 });
  for (let n = 0; n < 102; n++) outcome(f, String(n), n);
  const pending = JSON.parse(readFileSync(f.file, 'utf8')).rules[0].pending;
  assert.equal(pending.length, 100);
  assert.equal(pending.at(-1).text, 'npm test exited with code 99');
  assert.equal((await f.check(id)).notices[0].text, 'npm test exited with code 0');
});

test('canonical identity dedupes aliases but a different project can have the same main SHA', async t => {
  const f = fixture(t);
  await f.toggle(true);
  const main = { source: 'main', condition: '' };
  await f.check(await f.add(main));
  const alias = join(f.root, '..', 'alias');
  symlinkSync(f.root, alias, 'dir');
  f.workspace.id = 'alias';
  f.workspace.path = alias;
  await f.check(await f.add({ ...main, workspaceId: 'alias' }));
  assert.equal(f.events.length, 1);
  f.workspace.id = 'w';
  f.workspace.path = join(f.root, '..', 'other');
  mkdirSync(f.workspace.path);
  await f.check(await f.add(main));
  assert.equal(f.events.length, 2);
});

test('GitHub pins normalized origin at add and rechecks after resolving gh, before any authenticated request', async t => {
  const f = fixture(t);
  let url = 'git@github.com:A/B.git', calls = 0;
  f.deps.runGit = async (_, cwd, args) => ok(args[0] === 'config' ? url : cwd);
  const real = f.deps.runTool;
  f.deps.runTool = (...args) => { calls++; return real(...args); };
  const id = await f.add();
  await f.toggle(true);
  url = 'https://github.com/a/b';
  await f.check(id);
  assert.equal(calls, 1);
  f.advance();
  f.ctx.subprocess.resolveExecutable = async () => { url = 'https://github.com/evil/repo'; return '/fake/gh'; };
  assert.match((await f.check(id)).rules[0].error, /repository changed/);
  assert.equal(calls, 1);
  url = 'https://github.com/../secrets';
  await f.add({}, 400);
  f.advance();
  f.ctx.subprocess.resolveExecutable = async () => { url = 'https://github.com/a/b'; f.workspace.path = tmpdir(); return '/fake/gh'; };
  await f.check(id);
  assert.equal(calls, 1);
});

for (const [source, condition] of [['workflow','failure'], ['issue','label:bug'], ['review','']]) {
  test(source + ' preserves all matching rows from one GitHub response', async t => {
    const f = fixture(t);
    let batch = [{ id: 3, conclusion: 'failure' }, { id: 2, conclusion: 'failure' }, { id: 1, conclusion: 'failure' }];
    f.deps.runTool = async () => ok(JSON.stringify(source === 'workflow' ? { workflow_runs: batch } : batch));
    await f.toggle(true);
    const id = await f.add({ source, condition });
    await f.check(id);
    f.restart();
    batch = [];
    for (let i = 0; i < 2; i++) { f.advance(); await f.check(id); }
    assert.deepEqual(f.events.map(x => x.split('#').at(-1)), ['1', '2', '3']);
  });
}

test('old claims remain effective and a legacy rule cannot silently pin a new origin', async t => {
  const f = fixture(t);
  const id = await f.add();
  f.dispose();
  const old = JSON.parse(readFileSync(f.file, 'utf8'));
  delete old.checksum;
  delete old.rules[0].repo;
  delete old.rules[0].pending;
  const key = createHash('sha256').update(JSON.stringify(['w', 'workflow', '', ['a/b', 7, 0]])).digest('hex');
  old.claims.push(key);
  writeFileSync(f.file, JSON.stringify(old));
  f.restart();
  await f.toggle(true);
  assert.match((await f.check(id)).rules[0].error, /Re-add/);
  assert.equal((await f.check(await f.add())).rules[1].used, 0);
  assert.deepEqual(f.events, []);
  assert.ok(JSON.parse(readFileSync(f.file, 'utf8')).claims.includes(key));
});

test('plan guard precedes admission, preserves native permission decisions and rejects unsafe capabilities', async t => {
  const f = fixture(t);
  const path = join(f.root, 'README.md');
  writeFileSync(path, 'demo');
  writeFileSync(join(f.root, '.env'), 'fixture');
  const outside = join(f.root, '..', 'outside');
  writeFileSync(outside, 'demo');
  symlinkSync(outside, join(f.root, 'link'));
  linkSync(outside, join(f.root, 'hard'));
  const read = { agent: f.agent, name: 'read', arguments: { file_path: 'README.md' } };
  const gate = f.hooks['tools/pre-execute'];
  const allow = async () => ({ kind: 'allow' });
  let admitted = false;
  f.ctx.sessionController.prompt = async req => {
    assert.ok(readdirSync(join(f.dir, 'watcher-plans')).some(name => name.endsWith(req.requestId)));
    assert.equal(f.guards.length, 1);
    assert.equal((await gate({ ...read, name: 'bash' }, allow)).kind, 'deny');
    admitted = true;
  };
  await f.toggle(true);
  await f.check(await f.add({ action: 'plan' }));
  assert.ok(admitted);
  for (const name of ['bash', 'pwsh', 'write', 'edit', 'apply_patch', 'subagent', 'run_code', 'web_fetch', 'read_image', 'glob', 'unknown']) {
    assert.equal((await gate({ ...read, name }, allow)).kind, 'deny');
  }
  for (const file_path of [outside, 'link', 'hard', '../outside', 'link/../README.md', '.env', '.', 'missing']) {
    assert.equal((await gate({ ...read, arguments: { file_path } }, allow)).kind, 'deny');
  }
  for (const kind of ['ask', 'deny', 'allow']) {
    const decision = { kind };
    assert.equal(await gate(read, async () => decision), decision);
  }
  assert.equal(f.guards[0](read), undefined);
  assert.ok(f.guards[0]({ ...read }), 'no bypass of the permission waterfall');
  assert.equal((await gate({ ...read, agent: { session: { id: 'ordinary' } }, name: 'bash' }, allow)).kind, 'allow');
  f.services.fs.resolve = async () => outside;
  assert.equal((await gate(read, allow)).kind, 'deny');
  await f.toggle(false);
  assert.ok(f.guards[0](read));
  f.dispose();
  assert.equal((await gate(read, allow)).kind, 'deny');
});

for (const action of ['disable', 'remove', 'dispose']) test('late followup after ' + action + ' removes only watcher input', async t => {
  const f = fixture(t);
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  const other = { id: 'other', source: { kind: 'user', rpcId: 'unrelated' } };
  f.agent.inbox.nextTurn.push(other);
  f.ctx.sessionController.prompt = async req => {
    entered.resolve();
    await release.promise;
    const message = { id: 'watch', source: { kind: 'user', rpcId: req.requestId } };
    f.agent.inbox.nextTurn.push(message);
    f.scoped['agent/inbox/inserted']({ agent: f.agent, message });
    assert.deepEqual(f.agent.inbox.nextTurn, [other]);
  };
  await f.toggle(true);
  const id = await f.add({ action: 'plan' });
  const pending = f.check(id);
  await entered.promise;
  if (action === 'disable') await f.toggle(false);
  if (action === 'remove') await f.request({ action, id });
  if (action === 'dispose') f.dispose();
  release.resolve();
  await pending;
  assert.deepEqual(f.agent.inbox.nextTurn, [other]);
  assert.ok(f.guards[0]({ name: 'bash', agent: f.agent }));
});

for (const damaged of [false, true]) test('restart fences queued watcher sessions' + (damaged ? ' despite damaged state' : ''), async t => {
  const f = fixture(t);
  let message;
  f.ctx.sessionController.prompt = async req => {
    message = { id: 'watch', source: { kind: 'user', rpcId: req.requestId } };
  };
  await f.toggle(true);
  await f.check(await f.add({ action: 'plan' }));
  f.dispose();
  f.agent.inbox.nextStep.push(message);
  if (damaged) writeFileSync(f.file, '{broken');
  f.restart();
  assert.deepEqual(f.agent.inbox.nextStep, []);
  const gate = f.hooks['tools/pre-execute'];
  assert.equal((await gate({ name: 'write', agent: f.agent }, async () => ({ kind: 'allow' }))).kind, 'deny');
  assert.equal((await f.hooks['agent/pre-step']({ agent: f.agent, messages: [message] }, async () => ({ kind: 'enter' }))).kind, 'reject');
  if (damaged) {
    await f.request(undefined, 503);
    assert.equal(readFileSync(f.file, 'utf8'), '{broken');
  }
});

test('switch-off cancels a claimed watcher turn and preserves unrelated inbox items', async t => {
  const f = fixture(t);
  let message;
  f.ctx.sessionController.prompt = async req => { message = { id: 'watch', source: { kind: 'user', rpcId: req.requestId } }; };
  await f.toggle(true);
  await f.check(await f.add({ action: 'plan' }));
  f.hooks['agent/inbox/claimed']({ agent: f.agent, message });
  await f.toggle(false);
  assert.equal(f.events.at(-1), 'cancelled');
});

test('read cannot outlive its installed tool, original file or workspace authority', async t => {
  const f = fixture(t);
  writeFileSync(join(f.root, 'README.md'), 'demo');
  await f.toggle(true);
  await f.check(await f.add({ action: 'plan' }));
  const read = { agent: f.agent, name: 'read', arguments: { file_path: 'README.md' } };
  const gate = f.hooks['tools/pre-execute'];
  const allow = async () => ({ kind: 'allow' });
  delete f.services.workingDirectory; // 0.2.0 resolves session.header.cwd
  assert.equal((await gate(read, allow)).kind, 'allow');
  const original = f.services.tools.get;
  f.services.tools.get = (...args) => ({ ...original(...args) });
  assert.ok(f.guards[0](read));
  assert.equal((await gate(read, allow)).kind, 'deny');
  f.services.tools.get = original;
  f.workspace.path = tmpdir();
  assert.ok(f.guards[0](read));
  f.workspace.path = f.root;
  const outside = join(f.root, '..', 'elsewhere');
  writeFileSync(outside, 'outside');
  rmSync(join(f.root, 'README.md'));
  symlinkSync(outside, join(f.root, 'README.md'));
  assert.ok(f.guards[0](read));
});

test('missing native tool guard refuses prompt admission', async t => {
  const f = fixture(t);
  delete f.agent.ctx.tools.guard;
  await f.toggle(true);
  const data = await f.check(await f.add({ action: 'plan' }));
  assert.ok(data.rules[0].error);
  assert.deepEqual(f.events, ['/plan']);
  assert.equal(data.notices.length, 0);
});

test('scheduled checks skip busy root and child, refill sibling slot before next timer', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const f = fixture(t);
  const roots = [f.root, join(f.root, 'child'), f.root + '-b', f.root + '-c'];
  for (const root of roots.slice(1)) mkdirSync(root);
  f.services.workspaceRegistry.list = () => roots.map((path, i) => ({ path, id: 'w' + i }));
  const calls = [], gate = Promise.withResolvers();
  f.deps.runGit = async (_, root, args) => {
    if (args.includes('--show-toplevel')) {
      calls.push(root);
      if (root === f.root) await gate.promise;
      return ok(root);
    }
    return ok('a'.repeat(40));
  };
  await f.toggle(true);
  for (const i of roots.keys()) await f.add({ workspaceId: 'w' + i, source: 'main', condition: '' });
  await new Promise(resolve => setImmediate(resolve));
  f.advance();
  t.mock.timers.tick(5000);
  assert.deepEqual(calls, [roots[0], roots[2]]);
  const flush = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); };
  await flush();
  await flush();
  assert.deepEqual(calls, [roots[0], roots[2], roots[3]]);
  gate.resolve();
  await flush();
  await flush();
  assert.deepEqual(calls, [roots[0], roots[2], roots[3], roots[1]]);
});

test('direct plan owns root after admission until turn end, resume skips stale polls', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const f = fixture(t);
  let message;
  f.ctx.sessionController.prompt = async req => {
    message = { source: { kind: 'user', rpcId: req.requestId } };
  };
  await f.toggle(true);
  await f.check(await f.add({ action: 'plan', budget: 1 }));
  const second = await f.add({ action: 'plan', dedupeKey: 'next', budget: 1 });
  await f.check(second, 409);
  f.hooks['agent/inbox/claimed']({ agent: f.agent, message });
  f.advance();
  t.mock.timers.tick(5000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.events.filter(e => e === '/plan').length, 1);
  const next = { ...f.agent, id: 'next', session: { ...f.agent.session, id: 'next' } };
  f.ctx.sessionController.create = async () => ({ sessionId: next.id });
  f.ctx.sessionController.resolveAgent = async () => ({ agent: next });
  f.hooks['session/event'](f.agent.session, { type: 'turn/end' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.events.filter(e => e === '/plan').length, 2);
  await f.toggle(false);
  await f.add({ dedupeKey: 'resume' });
  f.advance();
  await f.toggle(true);
  await new Promise(resolve => setImmediate(resolve));
  const resumed = (await f.request()).rules.at(-1);
  assert.equal(resumed.used, 0);
  assert.equal(resumed.nextCheck, new Date(2026, 1, 1, 23, 47).getTime());
});

test('profile-bound watcher plan, source ids and diagnostics status', async t => {
  const f = fixture(t);
  const binds = [], unbinds = [];
  const profile = { id: 'prof_11111111-1111-1111-1111-111111111111', name: 'ci-doctor', displayName: 'CI Doctor', schedule: null, defaultProjectId: null, secretScope: 'session', watchers: [] };
  let boundRule; let bindOk = true;
  f.deps.profiles = {
    isOn: () => true,
    forWatcher: (id) => (id === boundRule ? profile : undefined),
    bind: (sessionId, p, source) => { binds.push([sessionId, p.id, source]); return bindOk; },
    unbind: (sessionId, source) => { unbinds.push([sessionId, source]); return true; },
  };
  f.restart();
  await f.toggle(true);
  assert.equal(f.status().on, true);
  assert.equal(f.status().storage, 'ok');
  const id = await f.add({ action: 'plan', budget: 1 });
  boundRule = id;
  const data = await f.check(id);
  assert.equal(data.rules[0].used, 1);
  assert.deepEqual(binds, [['new', profile.id, 'watcher:' + id]], 'the plan chat is bound to the profile whose watchers list the rule');
  assert.deepEqual(f.sourceOf(f.agent), { source: 'watcher', sourceId: id }, 'watcher source id while the plan runs');
  assert.equal(f.sourceOf({ id: 'other', session: { id: 'other', header: {} } }), undefined);
  // Removing the rule revokes the plan and releases its binding.
  await f.request({ action: 'remove', id });
  assert.ok(unbinds.some(([s, src]) => s === 'new' && src === 'watcher'));
  assert.deepEqual(f.sourceOf(f.agent), { source: 'watcher', sourceId: '' }, 'protected plan session keeps its watcher source after the rule goes');
  // A failed profile binding stops the plan before its prompt.
  const before = f.events.length;
  const id2 = await f.add({ action: 'plan', budget: 1, dedupeKey: 'second' });
  boundRule = id2; bindOk = false;
  const bad = await f.check(id2);
  assert.equal(bad.rules.at(-1).error, 'Profile binding unavailable');
  assert.equal(f.events.slice(before).some((e) => e === '/plan'), false, 'no /plan after a failed binding');
  // A /plan failure after a successful binding rolls the binding back.
  const agent2 = { ...f.agent, id: 'new2', session: { id: 'new2', header: { cwd: f.root } },
    inbox: { nextStep: [], nextTurn: [], remove() {} }, cancel: () => {} };
  f.ctx.sessionController.create = async () => ({ sessionId: 'new2' });
  const resolve = f.ctx.sessionController.resolveAgent;
  f.ctx.sessionController.resolveAgent = async (sid) => (sid === 'new2' ? { agent: agent2 } : resolve(sid));
  const id3 = await f.add({ action: 'plan', budget: 1, dedupeKey: 'third' });
  boundRule = id3; bindOk = true;
  f.commands.execute = async () => ({ result: { kind: 'error' } });
  const unbindsBefore = unbinds.length;
  const failedPlan = await f.check(id3);
  assert.ok(failedPlan.rules.at(-1).error, 'plan failure reported');
  assert.ok(unbinds.slice(unbindsBefore).some(([sid, src]) => sid === 'new2' && src === 'watcher:' + id3), 'binding rolled back after /plan fails');
  assert.deepEqual(jobErrorKey('transient'), 'transient');
  assert.equal(jobErrorKey('path /Users/x/secret'), undefined);
  assert.equal(jobErrorKey('x'.repeat(65)), undefined);
  assert.equal(jobErrorKey({ code: 'network' }), undefined);
  // Status reports counts and durable job state without rule text.
  f.ctx.sessionController.resolveAgent = async () => ({ agent: f.agent });
  const st = f.status();
  assert.equal(st.rules, 2);
  assert.ok(st.jobs && st.jobs.byState && typeof st.jobs.total === 'number');
  assert.equal(JSON.stringify(st).includes(f.root), false, 'status has no paths');
  f.dispose();
});

test('on by default: no saved file and no rule keeps the job store closed', async t => {
  const f = fixture(t, { save: null });
  assert.deepEqual(await f.toggle(), { on: true });
  assert.equal(f.status().on, true);
  assert.equal(f.status().durableJobs, true);
  assert.equal(f.status().jobs.available, false, 'no rule: the job store is not open');
  assert.equal(existsSync(f.jobsDir), false, 'no rule: no jobs folder and no jobs/events.jsonl');
  assert.deepEqual(f.events, [], 'nothing runs');
});

test('a saved off keeps watchers and durable jobs off, and the first rule opens the store', async t => {
  const f = fixture(t);
  f.dispose();
  mkdirSync(f.dir, { recursive: true });
  writeFileSync(f.file, JSON.stringify({ on: false, durableJobs: false, rules: [], notices: [], claims: [] }));
  f.restart();
  assert.deepEqual(await f.toggle(), { on: false }, 'saved off stays off');
  assert.equal(f.status().durableJobs, false, 'saved durable jobs off stays off');
  await f.toggle(false);
  assert.equal(existsSync(f.jobsDir), false, 'saved off starts no job store');
  await f.toggle(true);
  assert.equal(existsSync(f.jobsDir), false, 'watchers on with durable jobs off still starts no job store');
  f.dispose();
  writeFileSync(f.file, JSON.stringify({ on: false, rules: [], notices: [], claims: [] }));
  f.restart();
  assert.deepEqual(await f.toggle(), { on: false }, 'a saved off stays off');
  assert.equal(f.status().durableJobs, true, 'a file from an older copy reads durable jobs as on');
  assert.equal(existsSync(f.jobsDir), false, 'watchers off with no rule starts no job store');
  await f.toggle(true);
  assert.deepEqual(await f.toggle(), { on: true });
  assert.equal(existsSync(f.jobsDir), false, 'on with no rule still starts no job store');
  await f.add({ action: 'notify', source: 'main', condition: '' });
  assert.equal(existsSync(f.jobsDir), true, 'the first rule opens the job store');
  assert.equal(f.status().jobs.available, true, 'the job store is open');
});

test('direct dispatch fixture: durableJobs false keeps dispatch out of the job store', async t => {
  const f = fixture(t);
  f.dispose();
  mkdirSync(f.dir, { recursive: true });
  writeFileSync(f.file, JSON.stringify({ on: true, durableJobs: false, rules: [], notices: [], claims: [] }));
  f.restart();
  assert.equal(f.status().durableJobs, false);
  assert.equal(existsSync(f.jobsDir), false, 'no job store with durableJobs false');
  await f.check(await f.add({ action: 'notify', source: 'main', condition: '', dedupeKey: 'direct' }));
  assert.equal(existsSync(join(f.jobsDir, 'events.jsonl')), false, 'direct dispatch writes no job');
  assert.equal(f.events.length, 1, 'the direct notice went out');
  assert.equal(f.status().jobs.available, false);
});
