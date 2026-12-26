// CodeQL alerts from issue #22: workflow permissions, PDOS error responses and a test helper that read a file with cat.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installPdos, PDOS_PATH, PDOS_TASKS_PATH, PDOS_ENGINE_PATH } from '../src/pdos/routes/host-routes.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

// The test workflow asks for read-only repository contents at the top level; every job inherits it.
const workflow = read('../.github/workflows/test.yml');
const header = workflow.split(/^jobs:\s*$/m)[0];
assert.match(header, /^permissions:\s*\n\s+contents:\s*read\s*$/m, 'test.yml has a top-level read-only permissions block');
assert.doesNotMatch(workflow, /\bwrite-all\b|^\s*[a-z-]+:\s*write\s*$/m, 'the test workflow asks for no write scope');

// The browser test reads a JSON fixture with fs, not with a cat subprocess.
const browserTest = read('./browser-damon-projects.mjs');
assert.equal(/\bexecFileSync\(\s*['"]cat['"]/.test(browserTest), false, 'the browser test does not run cat');
assert.match(browserTest, /function readFileSyncSafe\(path\) \{ try \{ return readFileSync\(path, 'utf8'\); \} catch \{ return ''; \} \}/);

const base = realpathSync(mkdtempSync(join(tmpdir(), 'cp-codeql-alerts-')));
const call = async (routes, path, { query = '', body } = {}) => {
  const route = routes.get(path);
  assert.ok(route, `route ${path} is registered`);
  const response = await route.fetch(new Request(`http://h${path}${query}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, text: await response.clone().text(), body: await response.json() };
};
const fakeCtx = (registry) => {
  const routes = new Map();
  const effects = [];
  const warnings = [];
  const ctx = {
    logger: { warn: (message) => warnings.push(message) },
    effect: (fn) => { effects.push(fn()); return () => {}; },
    connection: { fetch: { register: (x) => { routes.set(x.path, x); return () => routes.delete(x.path); } } },
    get: (name) => (name === 'workspaceRegistry' ? registry : undefined),
  };
  return { ctx, routes, effects, warnings };
};

try {
  const home = join(base, 'home');
  const work = join(base, 'work');
  mkdirSync(work);
  const registry = { list: () => [{ id: 'ws1', path: work }], archiveSession: async () => {} };
  const first = fakeCtx(registry);
  const pdos = installPdos(first.ctx, home);
  await call(first.routes, PDOS_PATH);
  const store = pdos.store();
  assert.ok(store, 'the store is open');

  const project = await call(first.routes, PDOS_TASKS_PATH, { body: { operationId: 'op-project', type: 'project.upsert',
    payload: { project: { name: 'LeakCheck', roots: [work], autonomy: 3 } } } });
  assert.equal(project.status, 200);
  const taskId = (await call(first.routes, PDOS_TASKS_PATH, { body: { operationId: 'op-task', type: 'task.create',
    payload: { title: 'Leak check', projectId: project.body.result.projectId } } })).body.result.taskId;
  assert.equal((await call(first.routes, PDOS_TASKS_PATH, { body: { operationId: 'op-ready', type: 'task.transition',
    payload: { taskId, to: 'READY' } } })).status, 200);

  // A known command refusal keeps its status and code, with fixed text and no internal exception message.
  const missing = await call(first.routes, PDOS_TASKS_PATH, { body: { operationId: 'op-missing', type: 'task.update',
    payload: { taskId: 'missing', patch: { title: 'x' } } } });
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'not found', code: 'NOT_FOUND' });

  // An unexpected store failure: a fixed 500 answer, with the detail only in the Host log.
  const execute = store.execute.bind(store);
  const secret = 'SECRET_MARKER_7f at /private/secret.js:9';
  store.execute = () => { throw new Error(secret); };
  for (const [path, body] of [
    [PDOS_TASKS_PATH, { operationId: 'op-boom', type: 'task.update', payload: { taskId, patch: { title: 'x' } } }],
    [PDOS_ENGINE_PATH, { action: 'patternLearn', operationId: 'op-pattern-boom', taskId }],
  ]) {
    const failed = await call(first.routes, path, { body });
    assert.equal(failed.status, 500, path);
    assert.deepEqual(failed.body, { error: 'PDOS request failed' }, path);
    assert.equal(failed.text.includes('SECRET_MARKER_7f'), false, path);
    assert.equal(failed.text.includes('/private/secret.js'), false, path);
  }
  assert.equal(first.warnings.filter((message) => message.includes('SECRET_MARKER_7f')).length, 2, 'the Host log has the detail');
  store.execute = execute;

  // Executor failures: no chat creation detail and no prompt detail in the answer.
  first.ctx.sessionController = {
    create: async () => { throw new Error('SECRET_MARKER_CREATE /private/create.js'); },
    prompt: async () => { throw new Error('SECRET_MARKER_PROMPT /private/prompt.js'); },
  };
  const createFailed = await call(first.routes, PDOS_ENGINE_PATH, { body: { action: 'taskStart', operationId: 'op-start-1', taskId } });
  assert.equal(createFailed.status, 502);
  assert.deepEqual(createFailed.body, { error: 'executor: chat could not be created' });
  assert.equal(first.warnings.some((message) => message.includes('SECRET_MARKER_CREATE')), true);
  first.ctx.sessionController.create = async () => ({ sessionId: 'ses_codeql_ok' });
  const promptFailed = await call(first.routes, PDOS_ENGINE_PATH, { body: { action: 'taskStart', operationId: 'op-start-2', taskId } });
  assert.equal(promptFailed.status, 502);
  assert.deepEqual(promptFailed.body, { error: 'executor: dispatch unknown', sessionId: 'ses_codeql_ok' });
  assert.equal(promptFailed.text.includes('SECRET_MARKER_PROMPT'), false);
  assert.equal(first.warnings.some((message) => message.includes('SECRET_MARKER_PROMPT')), true);

  // A locked store: the route and the engine view name a safe category; the log keeps the original message.
  const second = fakeCtx(registry);
  installPdos(second.ctx, home);
  const engine = await call(second.routes, PDOS_ENGINE_PATH);
  assert.equal(engine.body.available, false);
  assert.equal(engine.body.problem, 'locked');
  const refused = await call(second.routes, PDOS_TASKS_PATH);
  assert.equal(refused.status, 503);
  assert.deepEqual(refused.body, { error: 'the PDOS store is unavailable', reason: 'locked' });
  assert.equal(JSON.stringify(engine.body).includes(`pid ${process.pid}`), false);
  assert.equal(second.warnings.some((message) => /locked|pid/.test(message)), true, 'the Host log names the lock holder');
  second.effects.forEach((off) => off?.());

  // A switch that cannot be saved: fixed 500 answer, detail only in the log.
  const blockedHome = join(base, 'not-a-dir');
  writeFileSync(blockedHome, 'x');
  const third = fakeCtx(registry);
  installPdos(third.ctx, blockedHome);
  const save = await call(third.routes, PDOS_PATH, { body: { on: true } });
  assert.equal(save.status, 500);
  assert.deepEqual(save.body, { error: 'PDOS switch could not be saved' });
  assert.equal(save.text.includes(blockedHome), false);
  assert.equal(third.warnings.some((message) => /ENOTDIR|not a directory/.test(message)), true);
  third.effects.forEach((off) => off?.());
  first.effects.forEach((off) => off?.());
} finally {
  rmSync(base, { recursive: true, force: true });
}
console.log('codeql-alerts: ok');
