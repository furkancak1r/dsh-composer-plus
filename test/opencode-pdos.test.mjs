// Proves the OpenCode server part of PDOS with a mock OpenCode context: the plugin registers its
// three tools through the native tool transform, asks the native permission before each action,
// creates a task linked to the session as a platform-qualified reference, dedupes a repeated
// tool call, refuses an invalid transition, and disposes everything on unload. An older
// OpenCode without the tool API loads and unloads without a tool (nothing is simulated).
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import plugin, { PLUGIN_ID, PDOS_RPC, dataDirOf, instanceIdOf } from '../opencode/src/index.mjs';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';

const root = mkdtempSync(join(tmpdir(), 'cp-opencode-'));
const session = { sessionID: 'ses_abc', id: 'call-1', agent: 'build', messageID: 'msg_1' };
const tools = [];
const asked = [];
let disposed = 0;
const editor = (list) => ({
  namespace: () => {},
  add: (tool) => list.push(tool),
  update() {}, remove() {}, list() { return []; }, get() {},
});
const rpcRegistrations = [];
const rpc = Object.assign(
  (token) => new Proxy({}, {
    get: (_target, method) => async (input) => {
      const entry = rpcRegistrations.find((e) => e.token === token);
      if (!entry) throw new Error(`no RPC registration for ${String(token)}`);
      return entry.impl[method](input, {});
    },
  }),
  {
    register: async (token, impl) => {
      const entry = { token, impl, disposed: false };
      rpcRegistrations.push(entry);
      return { dispose: () => { entry.disposed = true; }, events: { emit() {} } };
    },
  },
);
const entryPuts = [];
const promptHooks = [];
const permHooks = [];
const ctx = {
  options: { dataDir: root },
  location: { directory: root, project: { id: 'oc-test', canonical: root } },
  rpc,
  session: {
    hook: async (name, fn) => { promptHooks.push({ name, fn }); return { dispose() {} }; },
    instructions: {
      entry: {
        put: async (entry) => { entryPuts.push(entry); },
        remove: async () => {},
      },
    },
  },
  tool: { transform: async (fn) => { fn(editor(tools)); return { dispose: () => { disposed += 1; } }; } },
  permission: {
    assert: async (input) => { asked.push(input); },
    hook: async (name, fn) => { permHooks.push({ name, fn }); return { dispose() {} }; },
  },
};

const treeOf = (dir, base = dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? treeOf(join(dir, entry.name), base) : [join(dir, entry.name).slice(base.length + 1)]));

try {
  // The vendored core in opencode/src/pdos must stay byte-identical to src/pdos: npm pack ships
  // only this package, and a drifted copy would run different code on OpenCode than on dsh.
  const here = dirname(fileURLToPath(import.meta.url));
  const coreA = join(here, '..', 'src', 'pdos');
  const coreB = join(here, '..', 'opencode', 'src', 'pdos');
  const filesA = treeOf(coreA).sort();
  assert.deepEqual(treeOf(coreB).sort(), filesA, 'the vendored PDOS core has the same files as src/pdos');
  for (const file of filesA) {
    assert.equal(readFileSync(join(coreB, file), 'utf8'), readFileSync(join(coreA, file), 'utf8'), `vendored core drifted: ${file}`);
  }
  // privacy.mjs ships in the dsh package from the repo root; the OpenCode copy must not drift.
  assert.equal(
    readFileSync(join(here, '..', 'opencode', 'src', 'privacy.mjs'), 'utf8'),
    readFileSync(join(here, '..', 'privacy.mjs'), 'utf8'),
    'vendored privacy.mjs drifted from the repo root copy',
  );

  const dispose = await plugin.setup(ctx);
  assert.equal(plugin.id, PLUGIN_ID);
  assert.deepEqual(tools.map((t) => t.name).sort(), ['backup_create', 'idea_capture', 'memory_put', 'task_create', 'task_list', 'task_transition', 'task_verify']);
  assert.equal(dataDirOf(ctx), root);
  assert.equal(instanceIdOf(root), instanceIdOf(root), 'the instance id is stable');

  const tool = (name) => tools.find((t) => t.name === name);
  const created = JSON.parse((await tool('task_create').execute({ title: 'First task', acceptance: ['a test passes'] }, session)).content);
  assert.match(created.taskId, /^tsk_/);
  assert.deepEqual(asked.at(-1), {
    sessionID: 'ses_abc', agent: 'build', source: { type: 'tool', messageID: 'msg_1', id: 'call-1' }, action: 'pdos.task.create', resources: ['First task'],
  });

  // The same call id twice: one task (operation id).
  const again = JSON.parse((await tool('task_create').execute({ title: 'Other' }, session)).content);
  assert.equal(again.taskId, created.taskId);

  // Linked to the session as a platform-qualified reference.
  const list = JSON.parse((await tool('task_list').execute({}, session)).content);
  assert.equal(list.tasks.length, 1);
  assert.equal(list.tasks[0].sessions[0], `opencode:${instanceIdOf(root)}:ses_abc`);

  // The GUI reads the same tasks over the registered RPC (same listing as the tool).
  assert.equal(rpcRegistrations.length, 1);
  assert.deepEqual(rpcRegistrations[0].token, PDOS_RPC);
  const rpcList = await rpcRegistrations[0].impl.list({}, {});
  assert.equal(rpcList.rev, list.rev);
  assert.deepEqual(rpcList.tasks, list.tasks);

  // RPC writes run the same typed commands: create, transition, guarded verify, ideas.
  const rpcImpl = rpcRegistrations[0].impl;
  const rpcCreated = await rpcImpl.create({ title: 'Via RPC' }, {});
  assert.match(rpcCreated.taskId, /^tsk_/);
  const rpcDetail = await rpcImpl.get({ taskId: rpcCreated.taskId }, {});
  assert.equal(rpcDetail.task.title, 'Via RPC');
  assert.equal(rpcDetail.task.status, 'BACKLOG');
  assert.equal(rpcDetail.task.priority, 'P2');
  await assert.rejects(() => rpcImpl.verify({ taskId: rpcCreated.taskId, result: 'PASS', checks: [{ name: 'c', result: 'PASS' }] }, {}), /verification is recorded only/);
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'READY' }, {})).to, 'READY');
  // RUNNING attaches a fresh lease automatically; the full lifecycle then passes.
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'RUNNING' }, {})).to, 'RUNNING');
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'PAUSED' }, {})).to, 'PAUSED');
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'RUNNING' }, {})).to, 'RUNNING');
  assert.deepEqual(await rpcImpl.verify({ taskId: rpcCreated.taskId, result: 'PASS', checks: [{ name: 'rpc check', result: 'PASS' }] }, {}), { taskId: rpcCreated.taskId, result: 'PASS' });
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'VERIFYING' }, {})).to, 'VERIFYING');
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'COMPLETED' }, {})).to, 'COMPLETED');
  const rpcIdea = await rpcImpl.ideaCapture({ text: 'An idea from the panel' }, {});
  assert.match(rpcIdea.ideaId, /^ida_/);
  assert.deepEqual((await rpcImpl.ideas({}, {})).ideas.map((idea) => [idea.text, idea.triage]), [['An idea from the panel', 'NEW']]);
  assert.deepEqual(await rpcImpl.ideaTriage({ ideaId: rpcIdea.ideaId, triage: 'ACCEPTED' }, {}), { ideaId: rpcIdea.ideaId, triage: 'ACCEPTED' });
  const rpcStatus = await rpcImpl.status({}, {});
  assert.equal(rpcStatus.platform, 'opencode');
  assert.ok(rpcStatus.tasks >= 2 && rpcStatus.ideas >= 1, `status counts: ${JSON.stringify(rpcStatus)}`);
  const rpcMemory = await rpcImpl.memoryPut({ scope: 'global', text: 'Prefer short answers' }, {});
  assert.match(rpcMemory.memoryId, /^mem_/);
  assert.deepEqual((await rpcImpl.memoryList({}, {})).memories.map((m) => [m.scope, m.text]), [['global', 'Prefer short answers']]);
  assert.deepEqual(await rpcImpl.memoryRemove({ memoryId: rpcMemory.memoryId }, {}), { memoryId: rpcMemory.memoryId });
  assert.deepEqual((await rpcImpl.memoryList({}, {})).memories, []);

  // The chat tools expose the same writes: verify is refused on a READY task, ideas capture.
  assert.match((await tool('task_verify').execute({ taskId: rpcCreated.taskId, result: 'PASS', checks: [{ name: 'c', result: 'PASS' }] }, { ...session, id: 'call-verify' })).content, /Refused/);
  assert.match(JSON.parse((await tool('idea_capture').execute({ text: 'An idea from chat' }, { ...session, id: 'call-idea' })).content).ideaId, /^ida_/);
  assert.match(JSON.parse((await tool('memory_put').execute({ scope: 'global', text: 'Via tool' }, { ...session, id: 'call-memory' })).content).memoryId, /^mem_/);

  // Backup copies the live store outside itself (sync copy: no append can interleave).
  const backupResult = JSON.parse((await tool('backup_create').execute({}, { ...session, id: 'call-backup' })).content);
  assert.match(backupResult.path, /pdos-backups/);
  assert.ok(existsSync(join(backupResult.path, 'events.jsonl')) || existsSync(join(backupResult.path, 'snapshot.json')));
  assert.match((await rpcImpl.backup({}, {})).path, /pdos-backups/);

  // The prompt hook keeps the session's pdos-memory instructions entry current (idempotent put).
  assert.ok(promptHooks.some((hook) => hook.name === 'prompt'));
  assert.equal(entryPuts.at(-1).key, 'pdos-memory');
  assert.match(entryPuts.at(-1).value, /Via tool/);
  await promptHooks.find((hook) => hook.name === 'prompt').fn({ sessionID: 'ses_abc' });
  assert.match(entryPuts.at(-1).value, /Via tool/);

  // The same hook masks personal data in the prompt text before admission (vault-backed).
  const maskEvent = { sessionID: 'ses_abc', prompt: { text: 'Mail ahmet.yilmaz@gmail.com kart 4111 1111 1111 1111' } };
  await promptHooks.find((hook) => hook.name === 'prompt').fn(maskEvent);
  assert.ok(!maskEvent.prompt.text.includes('ahmet.yilmaz@gmail.com'), `email masked: ${maskEvent.prompt.text}`);
  assert.ok(!maskEvent.prompt.text.includes('4111'), `card masked: ${maskEvent.prompt.text}`);
  assert.ok(existsSync(join(root, 'privacy', 'ses_abc.json')), 'the vault persisted under the data dir');

  // Permission guards: default protected patterns deny secrets, templates pass, blocked
  // rules come from plugin options (separate setup so the main default stays untouched).
  const evaluate = permHooks.find((hook) => hook.name === 'evaluate')?.fn;
  assert.equal(typeof evaluate, 'function');
  writeFileSync(join(root, '.env'), 'SECRET=1');
  writeFileSync(join(root, 'server.pem'), 'KEY');
  const envEvent = { action: 'edit', resources: [join(root, '.env')], effect: 'allow' };
  await evaluate(envEvent);
  assert.equal(envEvent.effect, 'deny');
  assert.match(envEvent.message, /Protected file/);
  const pemEvent = { action: 'read', resources: [join(root, 'server.pem')], effect: 'allow' };
  await evaluate(pemEvent);
  assert.equal(pemEvent.effect, 'deny');
  const templateEvent = { action: 'edit', resources: [join(root, '.env.example')], effect: 'allow' };
  await evaluate(templateEvent);
  assert.equal(templateEvent.effect, 'allow', 'a new .env.example is a template, not a secret');
  const guardHooksBefore = permHooks.length;
  const disposedBeforeGuard = disposed;
  const guardDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'guardplace'), blockedRules: ['rm *', { rule: 'npm publish', mode: 'ask' }] },
  });
  const guardEvaluate = permHooks.slice(guardHooksBefore).find((hook) => hook.name === 'evaluate')?.fn;
  const rmEvent = { action: 'bash', resources: ['rm -rf build'], effect: 'allow' };
  await guardEvaluate(rmEvent);
  assert.equal(rmEvent.effect, 'deny');
  const nestedEvent = { action: 'bash', resources: ['bash -c -x "rm x"'], effect: 'allow' };
  await guardEvaluate(nestedEvent);
  assert.equal(nestedEvent.effect, 'deny', 'nested bash -c text is read again');
  const askEvent = { action: 'bash', resources: ['npm publish --tag next'], effect: 'allow' };
  await guardEvaluate(askEvent);
  assert.equal(askEvent.effect, 'ask');
  const okEvent = { action: 'bash', resources: ['echo ok'], effect: 'allow' };
  await guardEvaluate(okEvent);
  assert.equal(okEvent.effect, 'allow');
  await guardDispose();
  assert.equal(disposed, disposedBeforeGuard + 1, 'the guard setup disposed its own registration');

  // The shared state machine: READY works, COMPLETED needs evidence.
  assert.match((await tool('task_transition').execute({ taskId: created.taskId, to: 'READY' }, { ...session, id: 'call-2' })).content, /READY/);
  assert.match((await tool('task_transition').execute({ taskId: created.taskId, to: 'COMPLETED' }, { ...session, id: 'call-3' })).content, /Refused: INVALID_TRANSITION/);

  await dispose();
  assert.ok(disposed > disposedBeforeGuard + 1, 'the tool registration is disposed');
  assert.equal(rpcRegistrations[0].disposed, true, 'the RPC registration is disposed on unload');

  // Execution records: the RPC lifecycle opened two attempts (RUNNING x2) and closed both.
  const execReader = new PdosStore(join(root, 'pdos'));
  execReader.open();
  const rpcExecutions = Object.values(execReader.state.executions ?? {}).filter((entry) => entry.taskId === rpcCreated.taskId);
  assert.equal(rpcExecutions.length, 2, 'two execution attempts for the RPC task');
  assert.deepEqual(rpcExecutions.map((entry) => entry.lease.generation).sort(), [1, 2], 'lease generations fence attempts');
  assert.ok(rpcExecutions.every((entry) => entry.endedAt), 'both attempts ended');
  execReader.close();

  // An older OpenCode without the tool API: no tool, a clean unload.
  const oldDispose = await plugin.setup({ options: { dataDir: join(root, 'old') } });
  await oldDispose();

  // A store locked by someone outside the plugin: the tools report the reason instead of throwing.
  const holderDir = join(root, 'locked');
  const holder = new PdosStore(join(holderDir, 'pdos'));
  holder.open();
  const lockedCtx = { ...ctx, options: { dataDir: holderDir }, tool: { transform: async (fn) => { tools.length = 0; fn(editor(tools)); return { dispose() {} }; } } };
  const lockedDispose = await plugin.setup(lockedCtx);
  const locked = JSON.parse((await tool('task_list').execute({}, session)).content);
  assert.equal(locked.error, 'the PDOS store is unavailable');
  assert.match(String(locked.reason), /locked/);
  holder.close();
  await lockedDispose();

  // Two setups on one dir share the store (OpenCode may set up a plugin more than once),
  // and the lock is released only when the last one unloads.
  const sharedCtx = { ...ctx, options: { dataDir: join(root, 'shared') }, tool: { transform: async (fn) => { tools.length = 0; fn(editor(tools)); return { dispose() {} }; } } };
  const firstSetup = await plugin.setup(sharedCtx);
  const secondSetup = await plugin.setup(sharedCtx);
  assert.equal(JSON.parse((await tool('task_list').execute({}, session)).content).error, undefined, 'the second setup reuses the open store');
  await firstSetup();
  assert.equal(JSON.parse((await tool('task_list').execute({}, session)).content).error, undefined, 'the store stays open while one setup holds it');
  await secondSetup();

  // The host loads a fresh module copy per setup (seen live in the OpenCode log): a second copy
  // must reuse the same store through the globalThis registry instead of failing on the writer lock.
  const freshTools = [];
  const freshCtx = { ...ctx, options: { dataDir: join(root, 'freshcopy') }, tool: { transform: async (fn) => { fn(editor(freshTools)); return { dispose() {} }; } } };
  const freshDispose = await plugin.setup(freshCtx);
  freshTools.length = 0;
  const freshCopy = await import('../opencode/src/index.mjs?fresh-copy=1');
  const freshDispose2 = await freshCopy.default.setup(freshCtx);
  const freshList = () => freshTools.find((t) => t.name === 'task_list');
  assert.equal(JSON.parse((await freshList().execute({}, session)).content).error, undefined, 'a fresh module copy reuses the open store');
  await freshDispose();
  assert.equal(JSON.parse((await freshList().execute({}, session)).content).error, undefined, 'the store stays open for the fresh copy after the first unload');
  await freshDispose2();
  const reopened = new PdosStore(join(root, 'freshcopy', 'pdos'));
  reopened.open();
  reopened.close();

  // The store persisted: a second load sees the same task.
  const second = await plugin.setup({ ...ctx, tool: { transform: async (fn) => { tools.length = 0; fn(editor(tools)); return { dispose() {} }; } } });
  const persisted = JSON.parse((await tool('task_list').execute({}, session)).content);
  assert.equal(persisted.tasks.length, 2, 'the tasks survived the unload');
  await second();

  // Project-scope memories join the packet only in a location belonging to that project.
  const seed = new PdosStore(join(root, 'projplace', 'pdos'));
  seed.open();
  const seededProject = seed.execute({ operationId: 'seed-proj', type: 'project.upsert', payload: { project: { name: 'Proj', roots: ['/work/x'] } } });
  seed.execute({ operationId: 'seed-mem', type: 'memory.put', payload: { memory: { scope: 'project', projectId: seededProject.projectId, text: 'Project secret note' } } });
  seed.close();
  const projDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'projplace') },
    location: { directory: '/work/x/sub', project: { id: 'oc-proj', canonical: '/work/x' } },
  });
  entryPuts.length = 0;
  await promptHooks.at(-1).fn({ sessionID: 'ses_proj' });
  assert.match(entryPuts.at(-1).value, /Project secret note/);
  await projDispose();

  // Executor tick: an expired lease recovers (retry -> NEEDS_REVISION) and an autonomy>=3
  // READY task starts in a fresh native session with a lease and an execution record.
  const tickDir = join(root, 'tickplace');
  const tickSeed = new PdosStore(join(tickDir, 'pdos'));
  tickSeed.open();
  const tickProj = tickSeed.execute({ operationId: 'tick-proj', type: 'project.upsert', payload: { project: { name: 'TickProj', roots: ['/work/tick'], autonomy: 3 } } });
  const stuck = tickSeed.execute({ operationId: 'tick-stuck', type: 'task.create', payload: { title: 'Stuck', projectId: tickProj.projectId } });
  tickSeed.execute({ operationId: 'tick-stuck-ready', type: 'task.transition', payload: { taskId: stuck.taskId, to: 'READY' } });
  const expiredLease = { ownerId: 'opencode:old', generation: 1, expiresAt: Date.now() - 1000 };
  tickSeed.execute({ operationId: 'tick-stuck-running', type: 'task.transition', payload: { taskId: stuck.taskId, to: 'RUNNING', evidence: { lease: expiredLease } } });
  tickSeed.appendEvent({
    type: 'execution.started',
    payload: { execution: { id: tickSeed.ids('execution'), taskId: stuck.taskId, root: '/work/tick', workerId: 'opencode:old', attempt: 1, lease: expiredLease, startedAt: Date.now() - 10000 } },
  });
  const startable = tickSeed.execute({ operationId: 'tick-ready', type: 'task.create', payload: { title: 'Startable', projectId: tickProj.projectId } });
  tickSeed.execute({ operationId: 'tick-ready-go', type: 'task.transition', payload: { taskId: startable.taskId, to: 'READY' } });
  tickSeed.close();
  const tickPrompts = [];
  const tickDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: tickDir },
    location: { directory: '/work/tick', project: { id: 'oc-tick', canonical: '/work/tick' } },
    session: {
      ...ctx.session,
      create: async () => ({ id: 'ses_tick' }),
      prompt: async (args) => { tickPrompts.push(args); },
      get: async () => { throw new Error('no such session'); },
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 120));
  await tickDispose();
  const tickReader = new PdosStore(join(tickDir, 'pdos'));
  tickReader.open();
  assert.equal(tickReader.state.tasks[stuck.taskId].status, 'NEEDS_REVISION', 'expired lease recovered to NEEDS_REVISION');
  assert.equal(tickReader.state.tasks[startable.taskId].status, 'RUNNING', 'autonomy>=3 task started');
  const started = Object.values(tickReader.state.executions ?? {}).find((entry) => entry.taskId === startable.taskId);
  assert.equal(started?.sessionId, 'ses_tick');
  assert.ok(!started?.endedAt, 'the started execution is open');
  assert.equal(tickPrompts.length, 1);
  assert.match(tickPrompts[0].text, /Startable/);
  tickReader.close();

  // The TUI part registers palette/slash commands over a keymap layer; commands call the
  // server RPC through the TUI client and show host dialogs/toasts (no JSX of our own).
  const tuiModule = await import('../opencode/src/tui.ts');
  assert.equal(tuiModule.default.id, 'composer-plus.pdos.tui');
  const tuiDialogs = [];
  const tuiToasts = [];
  const tuiCreated = [];
  let tuiLayer = null;
  const tuiCleanup = tuiModule.default.setup({
    client: {
      rpc: () => ({
        list: async () => ({ rev: 1, tasks: [{ id: 'tsk_1', title: 'Tui task', status: 'BLOCKED', sessions: [] }] }),
        create: async ({ title }) => { tuiCreated.push(title); return { taskId: 'tsk_new' }; },
      }),
    },
    keymap: { layer: (factory) => { tuiLayer = factory(); return () => {}; } },
    ui: {
      toast: { show: (toast) => tuiToasts.push(toast) },
      dialog: {
        select: async (args) => { tuiDialogs.push(args); return args.options[0]?.value; },
        prompt: async () => 'Dialog task',
      },
    },
  });
  assert.equal(typeof tuiCleanup, 'function');
  const tuiCommand = (id) => tuiLayer.commands.find((command) => command.id === id);
  assert.deepEqual(tuiLayer.bindings, ['pdos.tasks', 'pdos.create', 'pdos.today']);
  await tuiCommand('pdos.tasks').run();
  assert.equal(tuiDialogs.at(-1).title, 'PDOS tasks');
  assert.deepEqual(tuiDialogs.at(-1).options, [{ title: 'Tui task', value: 'tsk_1', description: 'BLOCKED' }]);
  await tuiCommand('pdos.create').run('');
  assert.deepEqual(tuiCreated, ['Dialog task']);
  await tuiCommand('pdos.today').run();
  assert.match(tuiToasts.at(-1).message, /Tui task — BLOCKED/);
  tuiCleanup();

  // The GUI bundle is plain CommonJS the host evaluates itself: shape, token parity with the
  // server part, and a window setup against a fake GUI ctx (Panel + MenuItem contributions).
  const guiBundle = createRequire(import.meta.url)('../opencode/src/gui.cjs');
  assert.equal(typeof guiBundle.default.setup, 'function');
  assert.equal(typeof guiBundle.default.main, 'function');
  assert.deepEqual(guiBundle.PDOS_RPC, PDOS_RPC, 'GUI and server RPC tokens must not drift');
  guiBundle.default.main({ log: { write() {} } });
  const contributions = [];
  const originalLoad = Module._load;
  Module._load = function (request, ...rest) {
    return request === '@opencode/plugin/gui' ? { Panel: 'PanelToken', MenuItem: 'MenuItemToken', SettingsPage: 'SettingsPageToken' } : originalLoad.call(this, request, ...rest);
  };
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement: (tag = 'div') => ({
      tag,
      style: {},
      children: [],
      textContent: '',
      value: '',
      placeholder: '',
      onclick: null,
      appendChild(child) { this.children.push(child); },
      replaceChildren(...nodes) { this.children = [...nodes]; },
    }),
  };
  try {
    const layoutOpened = [];
    const prompted = [];
    const guiTasks = [
      { id: 'tsk_1', title: 'Gui task', status: 'BACKLOG', sessions: [], verificationResult: null },
      { id: 'tsk_2', title: 'Blocked task', status: 'BLOCKED', sessions: [], verificationResult: null },
    ];
    const guiIdeas = [];
    const guiMemories = [];
    guiBundle.default.setup({
      id: PLUGIN_ID,
      t: (key) => key,
      add: (token, item) => contributions.push({ token, item }),
      sessions: { current: () => ({ id: 'ses_abc' }) },
      layout: { open: (key, session) => layoutOpened.push([key, session.id]), state: () => 'open' },
      client: {
        session: {
          create: async () => ({ id: 'ses_assistant' }),
          prompt: async (args) => { prompted.push(args); },
        },
        rpc: () => ({
          list: async () => ({ rev: 1, tasks: guiTasks.map((t) => ({ id: t.id, title: t.title, status: t.status, sessions: t.sessions })) }),
          get: async ({ taskId }) => ({ task: { ...guiTasks.find((t) => t.id === taskId), description: '', priority: 'P2', projectId: null, acceptance: [], createdAt: 1, updatedAt: 1 } }),
          create: async ({ title }) => { const t = { id: `tsk_${guiTasks.length + 1}`, title, status: 'BACKLOG', sessions: [], verificationResult: null }; guiTasks.push(t); return { taskId: t.id }; },
          transition: async ({ taskId, to }) => { const t = guiTasks.find((task) => task.id === taskId); const from = t.status; t.status = to; return { taskId, from, to }; },
          verify: async ({ taskId }) => ({ taskId, result: 'PASS' }),
          ideas: async () => ({ rev: 1, ideas: [...guiIdeas] }),
          ideaCapture: async ({ text }) => { guiIdeas.push({ id: 'idea_1', text, source: 'other', triage: 'NEW', createdAt: 1 }); return { ideaId: 'idea_1' }; },
          ideaTriage: async ({ ideaId, triage }) => { guiIdeas.find((idea) => idea.id === ideaId).triage = triage; return { ideaId, triage }; },
          memoryList: async () => ({ rev: 1, memories: [...guiMemories] }),
          memoryPut: async ({ scope, text }) => { const m = { id: `mem_${guiMemories.length + 1}`, scope, text, source: 'manual', projectId: null, sessionId: null, staleAt: null, createdAt: 1, updatedAt: 1 }; guiMemories.push(m); return { memoryId: m.id }; },
          memoryRemove: async ({ memoryId }) => { const i = guiMemories.findIndex((m) => m.id === memoryId); if (i >= 0) guiMemories.splice(i, 1); return { memoryId }; },
          status: async () => ({ rev: 1, tasks: guiTasks.length, ideas: guiIdeas.length, memories: 0, instanceId: 'test-instance', platform: 'opencode' }),
        }),
      },
    });
    assert.deepEqual(contributions.map((entry) => entry.token), ['PanelToken', 'MenuItemToken', 'MenuItemToken', 'SettingsPageToken']);
    const panel = contributions[0].item;
    assert.deepEqual(panel.list({ open: ['main'] }).map((tab) => tab.id), ['main']);
    assert.deepEqual(panel.list({ open: ['main', 'assistant'] }).map((tab) => tab.id), ['main', 'assistant']);
    assert.deepEqual(panel.list({ open: [] }), []);
    const element = panel.render({});
    const flush = async () => { await new Promise((resolve) => setImmediate(resolve)); await new Promise((resolve) => setImmediate(resolve)); };
    const collect = (node, out = []) => { out.push(node); for (const child of node.children ?? []) collect(child, out); return out; };
    const texts = () => collect(element).map((node) => node.textContent).filter(Boolean);
    const findButton = (label) => collect(element).find((node) => node.tag === 'button' && node.textContent === label);
    await flush();
    assert.ok(texts().includes('Gui task') && texts().some((text) => text.includes('BACKLOG')), `the panel lists the RPC task: ${texts().join(' | ')}`);

    // Create from the panel input, then transition the first task with its READY button.
    const titleInput = collect(element).find((node) => node.tag === 'input' && node.placeholder === 'New task title');
    titleInput.value = 'Panel task';
    findButton('Add task').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('Panel task')), `the created task appears: ${texts().join(' | ')}`);
    findButton('READY').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('— READY')), `the transition is shown: ${texts().join(' | ')}`);
    assert.ok(findButton('RUNNING'), 'READY tasks offer RUNNING (the server attaches a lease)');

    // Detail toggle loads the task over RPC.
    findButton('Gui task').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('Priority P2')), `the detail is shown: ${texts().join(' | ')}`);

    // Today surfaces the blocked task; the settings page renders the RPC status.
    assert.ok(texts().includes('Today') && texts().some((text) => text.includes('Blocked task — BLOCKED')), `today is shown: ${texts().join(' | ')}`);

    // Memory section: add a global note from the panel, then delete it again.
    const memoryInputEl = collect(element).find((node) => node.tag === 'input' && node.placeholder === 'New memory (global)');
    memoryInputEl.value = 'Panel memory note';
    findButton('Add memory').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('Panel memory note — global')), `memory is shown: ${texts().join(' | ')}`);
    findButton('Delete').onclick();
    await flush();
    assert.ok(!texts().some((text) => text.includes('Panel memory note')), `memory removed: ${texts().join(' | ')}`);
    const settingsElement = contributions[3].item.render({});
    await flush();
    const settingsTexts = collect(settingsElement).map((node) => node.textContent).filter(Boolean);
    assert.ok(settingsTexts.some((text) => text.includes(`Tasks: ${guiTasks.length}`)), `settings status is shown: ${settingsTexts.join(' | ')}`);
    const menuItem = contributions[1].item();
    assert.equal(menuItem.menu, 'session.panel');
    menuItem.run();
    assert.deepEqual(layoutOpened, [[`${PLUGIN_ID}:main`, 'ses_abc']]);

    // Assistant tab: sends to a lazily created native session; its menu entry opens the tab.
    const assistantElement = panel.render({ tab: { id: 'assistant' } });
    const assistantTexts = collect(assistantElement).map((node) => node.textContent).filter(Boolean);
    assert.ok(assistantTexts.includes('Assistant (Damon)'), `assistant tab is shown: ${assistantTexts.join(' | ')}`);
    const askInput = collect(assistantElement).find((node) => node.tag === 'input');
    askInput.value = 'hello damon';
    collect(assistantElement).find((node) => node.tag === 'button' && node.textContent === 'Send').onclick();
    await flush();
    assert.deepEqual(prompted.at(-1), { sessionID: 'ses_assistant', text: 'hello damon' });
    const assistantMenuItem = contributions[2].item();
    assistantMenuItem.run();
    assert.deepEqual(layoutOpened.at(-1), [`${PLUGIN_ID}:assistant`, 'ses_abc']);
  } finally {
    Module._load = originalLoad;
    globalThis.document = previousDocument;
  }

  console.log('opencode-pdos: ok');
} finally {
  rmSync(root, { recursive: true, force: true });
}
