// Proves the OpenCode server part of PDOS with a mock OpenCode context: the plugin registers its
// three tools through the native tool transform, asks the native permission before each action,
// creates a task linked to the session as a platform-qualified reference, dedupes a repeated
// tool call, refuses an invalid transition, and disposes everything on unload. An older
// OpenCode without the tool API loads and unloads without a tool (nothing is simulated).
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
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
  (token) => ({ list: async (input) => rpcRegistrations.find((entry) => entry.token === token)?.impl?.list?.(input, {}) }),
  {
    register: async (token, impl) => {
      const entry = { token, impl, disposed: false };
      rpcRegistrations.push(entry);
      return { dispose: () => { entry.disposed = true; }, events: { emit() {} } };
    },
  },
);
const ctx = {
  options: { dataDir: root },
  rpc,
  tool: { transform: async (fn) => { fn(editor(tools)); return { dispose: () => { disposed += 1; } }; } },
  permission: { assert: async (input) => { asked.push(input); } },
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

  const dispose = await plugin.setup(ctx);
  assert.equal(plugin.id, PLUGIN_ID);
  assert.deepEqual(tools.map((t) => t.name).sort(), ['task_create', 'task_list', 'task_transition']);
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

  // The shared state machine: READY works, COMPLETED needs evidence.
  assert.match((await tool('task_transition').execute({ taskId: created.taskId, to: 'READY' }, { ...session, id: 'call-2' })).content, /READY/);
  assert.match((await tool('task_transition').execute({ taskId: created.taskId, to: 'COMPLETED' }, { ...session, id: 'call-3' })).content, /Refused: INVALID_TRANSITION/);

  await dispose();
  assert.equal(disposed, 1, 'the tool registration is disposed');
  assert.equal(rpcRegistrations[0].disposed, true, 'the RPC registration is disposed on unload');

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
  assert.equal(persisted.tasks.length, 1, 'the task survived the unload');
  await second();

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
    return request === '@opencode/plugin/gui' ? { Panel: 'PanelToken', MenuItem: 'MenuItemToken' } : originalLoad.call(this, request, ...rest);
  };
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ style: {}, children: [], textContent: '', appendChild(child) { this.children.push(child); } }),
  };
  try {
    const layoutOpened = [];
    guiBundle.default.setup({
      id: PLUGIN_ID,
      t: (key) => key,
      add: (token, item) => contributions.push({ token, item }),
      sessions: { current: () => ({ id: 'ses_abc' }) },
      layout: { open: (key, session) => layoutOpened.push([key, session.id]), state: () => 'open' },
      client: { rpc: () => ({ list: async () => ({ rev: 1, tasks: [{ id: 'tsk_1', title: 'Gui task', status: 'READY', sessions: [] }] }) }) },
    });
    assert.deepEqual(contributions.map((entry) => entry.token), ['PanelToken', 'MenuItemToken']);
    const panel = contributions[0].item;
    assert.deepEqual(panel.list({ open: ['main'] }).map((tab) => tab.id), ['main']);
    assert.deepEqual(panel.list({ open: [] }), []);
    const element = panel.render({});
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    const texts = [];
    const walk = (node) => { if (node.textContent) texts.push(node.textContent); for (const child of node.children ?? []) walk(child); };
    walk(element);
    assert.ok(texts.some((text) => text.includes('Gui task') && text.includes('READY')), `the panel lists the RPC task: ${texts.join(' | ')}`);
    const menuItem = contributions[1].item();
    assert.equal(menuItem.menu, 'session.panel');
    menuItem.run();
    assert.deepEqual(layoutOpened, [[`${PLUGIN_ID}:main`, 'ses_abc']]);
  } finally {
    Module._load = originalLoad;
    globalThis.document = previousDocument;
  }

  console.log('opencode-pdos: ok');
} finally {
  rmSync(root, { recursive: true, force: true });
}
