// Proves the PDOS Host routes: the switch (off by default, owner-only file), the board shadow
// import (once per chat), typed commands with operation-id dedupe, the task detail, the engine
// status, the 409 while off and the 503 when another writer holds the store.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installPdos, PDOS_PATH, PDOS_TASKS_PATH, PDOS_TASK_PATH, PDOS_ENGINE_PATH } from '../src/pdos/routes/host-routes.mjs';

delete process.env.DSH_PDOS_DIR; // an inherited override must not point the store at a real home

const root = mkdtempSync(join(tmpdir(), 'cp-pdos-routes-'));
const home = join(root, 'dsh');
const dir = join(home, 'storages', 'dsh-composer-plus');

function fakeCtx() {
  const routes = new Map();
  const effects = [];
  const warnings = [];
  return {
    routes,
    effects,
    warnings,
    ctx: {
      logger: { warn: (m) => warnings.push(m) },
      effect: (fn) => { effects.push(fn()); return () => {}; },
      connection: { fetch: { register: (x) => { routes.set(x.path, x); return () => routes.delete(x.path); } } },
    },
  };
}

const call = async (routes, path, { query = '', body } = {}) => {
  const route = routes.get(path);
  assert.ok(route, `route ${path} is registered`);
  const request = new Request(`http://h${path}${query}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) });
  const response = await route.fetch(request);
  return { status: response.status, body: await response.json() };
};

try {
  // A fresh store with no board and no command: reads answer with an empty state (never a 500).
  const fresh = fakeCtx();
  installPdos(fresh.ctx, join(root, 'fresh-home'));
  assert.deepEqual((await call(fresh.routes, PDOS_PATH)).body, { on: false });
  assert.equal((await call(fresh.routes, PDOS_ENGINE_PATH)).body.available, false, 'the store stays closed while the switch is off');
  await call(fresh.routes, PDOS_PATH, { body: { on: true } });
  const empty = await call(fresh.routes, PDOS_TASKS_PATH);
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.tasks, []);
  assert.equal(empty.body.rev, 0);
  fresh.effects.forEach((off) => off?.());

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'board-chats.json'), JSON.stringify({
    rev: 3,
    chats: {
      ses_one: { prompt: 'Fix the parser\nmore text', tags: ['bug'], at: 1 },
      ses_two: { prompt: '', tags: [], at: 2 },
    },
    hidden: {},
  }));

  const one = fakeCtx();
  installPdos(one.ctx, home);
  const { routes } = one;

  // Off by default: the switch answers, the data routes refuse.
  assert.deepEqual((await call(routes, PDOS_PATH)).body, { on: false });
  assert.equal((await call(routes, PDOS_TASKS_PATH)).status, 409, 'tasks are refused while off');
  assert.equal((await call(routes, PDOS_TASK_PATH, { query: '?id=tsk_x' })).status, 409);
  assert.equal((await call(routes, PDOS_ENGINE_PATH)).body.on, false);

  // Switch on: the board is imported once per chat.
  assert.deepEqual((await call(routes, PDOS_PATH, { body: { on: true } })).body, { on: true });
  const mode = statSync(join(dir, 'pdos-switch.json')).mode & 0o777;
  assert.equal(mode, 0o600, 'the switch file is owner-only');
  assert.equal((await call(routes, PDOS_PATH, { body: { on: 'yes' } })).status, 400);
  const list = (await call(routes, PDOS_TASKS_PATH)).body;
  assert.equal(list.tasks.length, 2, 'one task per board chat');
  assert.equal(list.tasks.find((t) => t.sessionIds[0] === 'ses_one').title, 'Fix the parser');
  assert.equal(list.tasks.find((t) => t.sessionIds[0] === 'ses_two').title, 'Board chat');
  // A second switch-on does not import again.
  await call(routes, PDOS_PATH, { body: { on: false } });
  await call(routes, PDOS_PATH, { body: { on: true } });
  assert.equal((await call(routes, PDOS_TASKS_PATH)).body.tasks.length, 2);

  // A typed command, then the same operation id again: one task.
  const created = await call(routes, PDOS_TASKS_PATH, { body: { operationId: 'op-a', type: 'task.create', payload: { title: 'Mine' } } });
  assert.equal(created.status, 200);
  const taskId = created.body.result.taskId;
  const again = await call(routes, PDOS_TASKS_PATH, { body: { operationId: 'op-a', type: 'task.create', payload: { title: 'Other' } } });
  assert.deepEqual(again.body.result, created.body.result);
  assert.equal((await call(routes, PDOS_TASKS_PATH)).body.tasks.length, 3);
  assert.equal((await call(routes, PDOS_TASKS_PATH, { body: { operationId: 'op-b', type: 'nope' } })).status, 400);
  assert.equal((await call(routes, PDOS_TASKS_PATH, { body: { operationId: 'op-c', type: 'task.update', payload: { taskId: 'missing', patch: { title: 'x' } } } })).status, 404);
  assert.equal((await call(routes, PDOS_TASKS_PATH, { body: { type: 'task.create' } })).status, 400, 'no operation id');

  // Detail: the task, its events and its executions.
  const detail = (await call(routes, PDOS_TASK_PATH, { query: `?id=${taskId}` })).body;
  assert.equal(detail.task.id, taskId);
  assert.ok(detail.events.some((e) => e.type === 'task.created'));
  assert.deepEqual(detail.executions, []);
  assert.equal((await call(routes, PDOS_TASK_PATH, { query: '?id=tsk_missing' })).status, 404);
  assert.equal((await call(routes, PDOS_TASK_PATH, { query: '?id=__proto__' })).status, 404);

  // The incremental read: same revision answers {same:true}; the list filters and pages.
  const rev = (await call(routes, PDOS_TASKS_PATH)).body.rev;
  assert.deepEqual((await call(routes, PDOS_TASKS_PATH, { query: `?rev=${rev}` })).body, { on: true, rev, same: true });
  const firstPage = (await call(routes, PDOS_TASKS_PATH, { query: '?limit=1' })).body;
  assert.equal(firstPage.tasks.length, 1);
  assert.ok(Number.isFinite(firstPage.nextBefore), 'a full page gives the next cursor');
  assert.equal(typeof firstPage.nextBeforeId, 'string', 'the cursor carries the boundary task id');
  const older = (await call(routes, PDOS_TASKS_PATH, { query: `?limit=1&before=${firstPage.nextBefore}&beforeId=${firstPage.nextBeforeId}` })).body;
  assert.equal(older.tasks.length, 1);
  assert.notEqual(older.tasks[0].id, firstPage.tasks[0].id);
  // Walking every page with the (timestamp, id) cursor loses and repeats nothing.
  const seen = [];
  let cursor = '';
  for (let guard = 0; guard < 10; guard += 1) {
    const pageBody = (await call(routes, PDOS_TASKS_PATH, { query: `?limit=1${cursor}` })).body;
    seen.push(...pageBody.tasks.map((t) => t.id));
    if (pageBody.nextBefore === null) break;
    cursor = `&before=${pageBody.nextBefore}&beforeId=${pageBody.nextBeforeId}`;
  }
  assert.equal(new Set(seen).size, seen.length, 'pages do not repeat a task');
  assert.equal(seen.length, 3, 'every task is reached through the cursor');
  const backlog = (await call(routes, PDOS_TASKS_PATH, { query: '?status=BACKLOG' })).body;
  assert.ok(backlog.tasks.every((task) => task.status === 'BACKLOG'));
  assert.equal((await call(routes, PDOS_TASKS_PATH, { query: '?status=READY' })).body.tasks.length, 2, 'the two imported board tasks are READY');

  // A second writer in the same home: the routes answer 503 instead of crashing the Host.
  const two = fakeCtx();
  installPdos(two.ctx, home);
  const status = (await call(two.routes, PDOS_ENGINE_PATH)).body;
  assert.equal(status.available, false);
  assert.match(status.problem, /locked/);
  assert.ok(two.warnings.length >= 1);
  two.effects.forEach((off) => off?.());

  // Dispose closes the store and releases the lock.
  one.effects.forEach((off) => off?.());
  const three = fakeCtx();
  installPdos(three.ctx, home);
  assert.equal((await call(three.routes, PDOS_ENGINE_PATH)).body.available, true);
  three.effects.forEach((off) => off?.());

  // Damon sync callbacks: manual creates/completions report; board imports and
  // Damon-originated sync writes do not echo back.
  const createdTitles = [];
  const completedIds = [];
  const syncCtx = fakeCtx();
  const syncHome = join(root, 'sync-home');
  const syncDir = join(syncHome, 'storages', 'dsh-composer-plus');
  mkdirSync(syncDir, { recursive: true });
  writeFileSync(join(syncDir, 'board-chats.json'), JSON.stringify({ rev: 1, chats: { ses_sync: { prompt: 'Board işi', tags: [], at: 1 } }, hidden: {} }));
  installPdos(syncCtx.ctx, syncHome, undefined, {
    onTaskCreated: (t) => createdTitles.push(t.title),
    onTaskCompleted: (t) => completedIds.push(t.id),
  });
  await call(syncCtx.routes, PDOS_PATH, { body: { on: true } });
  assert.deepEqual(createdTitles, [], 'the board import does not report to the Damon sync');
  const manual = await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'manual-1', type: 'task.create', payload: { title: 'Elle görev' } } });
  assert.deepEqual(createdTitles, ['Elle görev'], 'a manual create reports to the Damon sync');
  await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'damon-todo:abcd1234', type: 'task.create', payload: { title: 'Sync görevi' } } });
  assert.deepEqual(createdTitles, ['Elle görev'], 'a sync-originated create does not echo');
  const mid = manual.body.result.taskId;
  await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'manual-2', type: 'task.transition', payload: { taskId: mid, to: 'READY' } } });
  await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'manual-3', type: 'task.transition', payload: { taskId: mid, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: Date.now() + 60000 } } } } });
  await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'manual-4', type: 'task.transition', payload: { taskId: mid, to: 'VERIFYING' } } });
  await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'manual-5', type: 'task.verify', payload: { taskId: mid, verification: { result: 'PASS', checks: [{ name: 'x', result: 'PASS' }] } } } });
  await call(syncCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'manual-6', type: 'task.transition', payload: { taskId: mid, to: 'COMPLETED' } } });
  assert.deepEqual(completedIds, [mid], 'a manual completion reports to the Damon sync');
  syncCtx.effects.forEach((off) => off?.());

  // Pattern actions ride the engine route: refused while off, typed commands while on.
  const patCtx = fakeCtx();
  const patHome = join(root, 'pat-home');
  installPdos(patCtx.ctx, patHome);
  assert.equal((await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternList' } })).status, 409, 'pattern actions are refused while off');
  await call(patCtx.routes, PDOS_PATH, { body: { on: true } });
  const patTask = (await call(patCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'pat-create', type: 'task.create', payload: { title: 'Pattern source' } } })).body.result.taskId;
  await call(patCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'pat-r', type: 'task.transition', payload: { taskId: patTask, to: 'READY' } } });
  await call(patCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'pat-run', type: 'task.transition', payload: { taskId: patTask, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: Date.now() + 60000 } } } } });
  await call(patCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'pat-v', type: 'task.transition', payload: { taskId: patTask, to: 'VERIFYING' } } });
  await call(patCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'pat-verify', type: 'task.verify', payload: { taskId: patTask, verification: { result: 'PASS', checks: [{ name: 'tests', result: 'PASS', command: 'npm test' }] } } } });
  await call(patCtx.routes, PDOS_TASKS_PATH, { body: { operationId: 'pat-done', type: 'task.transition', payload: { taskId: patTask, to: 'COMPLETED' } } });
  const learnedViaRoute = await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternLearn', operationId: 'pat-learn', taskId: patTask } });
  assert.equal(learnedViaRoute.status, 200, 'patternLearn answers while on');
  const patId = learnedViaRoute.body.result.patternId;
  const listed = await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternList' } });
  assert.equal(listed.body.patterns.length, 1, 'patternList shows the learned pattern');
  assert.equal(listed.body.patterns[0].signature, '["npm test"]');
  const runViaRoute = await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternRecordRun', operationId: 'pat-run-1', patternId: patId, taskId: patTask, passed: true } });
  assert.equal(runViaRoute.body.result.passes, 1, 'patternRecordRun records the run');
  await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternDisable', operationId: 'pat-disable', patternId: patId } });
  assert.equal((await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternList' } })).body.patterns[0].status, 'DISABLED');
  await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternEnable', operationId: 'pat-enable', patternId: patId } });
  assert.equal((await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'patternList' } })).body.patterns[0].status, 'ACTIVE');
  assert.equal((await call(patCtx.routes, PDOS_ENGINE_PATH, { body: { action: 'nope', operationId: 'pat-nope' } })).status, 400, 'an unknown pattern action is refused');
  patCtx.effects.forEach((off) => off?.());

  console.log('pdos-routes: ok');
} finally {
  rmSync(root, { recursive: true, force: true });
}
