// Proves the PDOS domain rules: ids, the task state machine, the dependency graph and record
// validation. These are pure modules, so the test needs no dsh home and no temp profile.
import assert from 'node:assert/strict';
import { makeId, isId } from '../src/pdos/domain/ids.mjs';
import { canTransition, nextStates } from '../src/pdos/domain/state.mjs';
import { findCycle, unknownDependencies, readyTasks, dependencyWaves, criticalPath } from '../src/pdos/domain/dag.mjs';
import { validateTask, normalizeTask, validateProject, validateIdea, validateDeployment, validatePattern, normalizePattern, patternSignature } from '../src/pdos/domain/records.mjs';
import { attentionQueue } from '../src/pdos/engine/attention.mjs';
import { resolveModel } from '../src/pdos/engine/routing.mjs';

// --- ids ---
const taskId = makeId('task', 1000);
assert.equal(isId('task', taskId), true, 'a made task id is a task id');
assert.equal(isId('project', taskId), false, 'a task id is not a project id');
assert.throws(() => makeId('nonsense'), /unknown id kind/);

// --- state machine ---
assert.deepEqual(canTransition('BACKLOG', 'READY'), { ok: true });
assert.equal(canTransition('READY', 'COMPLETED').ok, false, 'no jump from READY to COMPLETED');
assert.equal(canTransition('VERIFYING', 'COMPLETED').ok, false, 'a completion needs evidence');
assert.equal(canTransition('VERIFYING', 'COMPLETED', { verification: 'PASS' }).ok, true);
assert.equal(canTransition('VERIFYING', 'COMPLETED', { verification: 'MANUAL', acceptedBy: 'Furkan' }).ok, true);
assert.equal(canTransition('VERIFYING', 'COMPLETED', { verification: 'MANUAL' }).ok, false, 'a manual close needs a name');
assert.equal(canTransition('VERIFYING', 'COMPLETED', { verification: 'MANUAL', acceptedBy: '   ' }).ok, false, 'a blank manual acceptance is no name');
assert.equal(canTransition('READY', 'RUNNING').ok, false, 'running needs a lease');
assert.equal(canTransition('READY', 'RUNNING', { lease: { generation: 1, expiresAt: 5 } }).ok, true);
assert.equal(canTransition('READY', 'RUNNING', { lease: { generation: 1, expiresAt: 5 }, now: 10 }).ok, false, 'an expired lease cannot start a run');
assert.equal(canTransition('RUNNING', 'FAILED').ok, false, 'a failure needs a reason');
assert.equal(canTransition('RUNNING', 'FAILED', { failureReason: 'the model limit' }).ok, true);
assert.equal(canTransition('ARCHIVED', 'READY').ok, false);
assert.deepEqual(nextStates('ARCHIVED'), []);

// --- dependency graph ---
const graph = [
  { id: 'a', status: 'COMPLETED' },
  { id: 'b', status: 'READY', dependsOn: ['a'] },
  { id: 'c', status: 'READY', dependsOn: ['b'] },
  { id: 'd', status: 'READY' },
];
assert.equal(findCycle(graph), null);
const cycle = findCycle([{ id: 'x', dependsOn: ['y'] }, { id: 'y', dependsOn: ['x'] }]);
assert.ok(cycle && cycle[0] === cycle[cycle.length - 1], 'a cycle starts and ends with the same task');
assert.throws(() => findCycle([{ id: 's', dependsOn: ['s'] }]), /depends on itself/);
assert.deepEqual(unknownDependencies(graph), []);
assert.deepEqual(unknownDependencies([{ id: 'a', dependsOn: ['ghost'] }]), [{ task: 'a', dependsOn: 'ghost' }]);
assert.deepEqual(readyTasks(graph).map((t) => t.id), ['b', 'd'], 'only tasks whose dependencies are done');
assert.deepEqual(dependencyWaves(graph), [['a', 'd'], ['b'], ['c']]);
assert.throws(() => dependencyWaves([{ id: 'a', dependsOn: ['ghost'] }]), /unknown dependency/, 'a ghost dependency blocks waves instead of being ignored');
const timed = [
  { id: 'a', estimatedMs: 10, dependsOn: [] },
  { id: 'b', estimatedMs: 5, dependsOn: ['a'] },
  { id: 'c', estimatedMs: 1, dependsOn: ['b'] },
  { id: 'd', estimatedMs: 20, dependsOn: [] },
];
assert.deepEqual(criticalPath(timed), { ms: 20, path: ['d'] });
// 10k tasks: no stack overflow, no quadratic path copying.
const chain = Array.from({ length: 10000 }, (_, i) => ({ id: `c${i}`, dependsOn: i ? [`c${i - 1}`] : [], estimatedMs: 1 }));
assert.equal(findCycle(chain), null);
assert.equal(criticalPath(chain).path.length, 10000);
assert.equal(criticalPath(chain).ms, 10000);

// --- property: 500 random graphs. A failure shows the seed and the graph, so a person can repeat it ---
let loops = 0;
for (let seed = 1; seed <= 500; seed += 1) {
  let state = seed;
  const rnd = (n) => Math.floor(((state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff) / 2 ** 31) * n);
  const pick = (list) => list[rnd(list.length)];
  // A task depends only on tasks before it in `order`, so the graph has no cycle. The list itself is sorted by id.
  const order = Array.from({ length: rnd(9) }, (_, i) => `t${i}`);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = rnd(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  let tasks = order.map((id, i) => ({
    id,
    status: pick(['READY', 'READY', 'COMPLETED', 'COMPLETED', 'BACKLOG']),
    estimatedMs: pick([undefined, 0, 1, 2, 5, 9]),
    dependsOn: Array.from({ length: i && rnd(4) }, () => order[rnd(i)]), // can repeat a dependency, as a record can
  })).sort((a, b) => a.id.localeCompare(b.id));
  const depsOf = (id) => tasks.find((t) => t.id === id).dependsOn;
  const msOf = (id) => tasks.find((t) => t.id === id).estimatedMs ?? 0;
  try {
    const waves = dependencyWaves(tasks);
    const waveOf = (id) => waves.findIndex((wave) => wave.includes(id));
    assert.deepEqual(waves.flat().sort(), tasks.map((t) => t.id), 'the waves contain each task once');
    for (const { id } of tasks) assert.equal(waveOf(id), Math.max(-1, ...depsOf(id).map(waveOf)) + 1, `${id} is in the first wave after its dependencies`);

    const longest = (id) => msOf(id) + Math.max(0, ...depsOf(id).map(longest)); // brute force: it tries every chain
    const { ms, path } = criticalPath(tasks);
    assert.equal(ms, Math.max(0, ...order.map(longest)), 'the critical path is the longest chain');
    assert.equal(path.reduce((sum, id) => sum + msOf(id), 0), ms, `the durations of ${path} add up to the result`);
    path.slice(1).forEach((id, i) => assert.ok(depsOf(id).includes(path[i]), `${id} depends on ${path[i]} in the critical path`));

    // The two ends of a loop: a task and one of its direct or indirect dependencies.
    const from = pick(order.filter((id) => depsOf(id).length));
    let to = from;
    while (to && depsOf(to).length && (to === from || rnd(2))) to = pick(depsOf(to));

    tasks = tasks.map((t) => (rnd(4) ? t : { ...t, dependsOn: ['ghost', ...t.dependsOn] }));
    assert.equal(findCycle(tasks), null, 'an acyclic graph has no cycle, also with an unknown dependency');
    const done = new Set(tasks.filter((t) => t.status === 'COMPLETED').map((t) => t.id));
    const ready = tasks.filter((t) => t.status === 'READY' && !t.dependsOn.some((dep) => !done.has(dep)));
    assert.deepEqual(readyTasks(tasks), ready, 'only tasks whose dependencies are all known and done are ready');

    if (!from) continue;
    loops += 1;
    tasks = tasks.map((t) => (t.id === to ? { ...t, dependsOn: [...t.dependsOn, from] } : t));
    const loop = findCycle(tasks);
    assert.ok(loop?.length > 2 && loop[0] === loop.at(-1), `${to} -> ${from} closes a loop, but the result is ${loop}`);
    loop.slice(1).forEach((id, i) => assert.ok(depsOf(loop[i]).includes(id), `${loop[i]} depends on ${id} in the loop ${loop}`));
  } catch (cause) {
    throw new Error(`random graph with seed ${seed}: ${JSON.stringify(tasks)}`, { cause });
  }
}
assert.ok(loops > 300, `the random graphs must also test loops: ${loops}`);

// --- records ---
const validTask = normalizeTask({ id: taskId, title: 'Ship the store' }, 1000);
assert.deepEqual(validateTask(validTask), { ok: true, errors: [] });
assert.equal(validateTask({ ...validTask, id: 'nope' }).ok, false);
assert.equal(validateTask({ ...validTask, title: 'x'.repeat(301) }).ok, false);
assert.equal(validateTask({ ...validTask, status: 'DONE' }).ok, false);
assert.equal(validateTask({ ...validTask, sessionIds: ['abc'] }).ok, false);
assert.equal(validateTask({ ...validTask, acceptance: [''] }).ok, false);
assert.equal(validateTask({ ...validTask, status: 'COMPLETED' }).ok, false, 'COMPLETED needs completedAt');

const project = { id: makeId('project'), name: 'Composer Plus', roots: ['/tmp/x'], status: 'ACTIVE', autonomy: 2, createdAt: 1, updatedAt: 1 };
assert.deepEqual(validateProject(project), { ok: true, errors: [] });
assert.equal(validateProject({ ...project, roots: ['relative'] }).ok, false);
assert.equal(validateProject({ ...project, status: 'WAT' }).ok, false);
assert.equal(validateProject({ ...project, autonomy: 9 }).ok, false);

const idea = { id: makeId('idea'), text: 'A global inbox', source: 'damon', triage: 'NEW', createdAt: 1 };
assert.deepEqual(validateIdea(idea), { ok: true, errors: [] });
assert.equal(validateIdea({ ...idea, triage: 'MAYBE' }).ok, false);

// --- attention queue (pure derivation, ordering is contractual) ---
{
  const t = (id, status, extra = {}) => ({ id, title: id, status, priority: 'P2', dependsOn: [], createdAt: 1, updatedAt: 1, ...extra });
  const state = {
    tasks: {
      a: t('a', 'WAITING_USER', { updatedAt: 50 }),
      b: t('b', 'VERIFYING', { updatedAt: 10 }),
      c: t('c', 'BLOCKED', { updatedAt: 5, dependsOn: ['d'] }),
      d: t('d', 'BACKLOG'),
      e: t('e', 'FAILED', { failureReason: 'model limit' }),
      f: t('f', 'RUNNING'),
      g: t('g', 'RUNNING'),
      h: t('h', 'READY', { priority: 'P3', createdAt: 3 }),
      i: t('i', 'READY', { priority: 'P0', createdAt: 9 }),
      j: t('j', 'READY', { dependsOn: ['d'] }),
      k: t('k', 'COMPLETED', { completedAt: 1500, createdAt: 1200, updatedAt: 1500 }),
    },
    executions: {
      x1: { id: 'x1', taskId: 'f', attempt: 1, startedAt: 40, lease: { ownerId: 'w', generation: 1, expiresAt: 5000 } },
      x2: { id: 'x2', taskId: 'g', attempt: 1, startedAt: 20, lease: { ownerId: 'w', generation: 1, expiresAt: 500 } },
    },
    projects: {},
  };
  const queue = attentionQueue(state, 2000);
  assert.deepEqual(queue.attention.map((item) => [item.taskId, item.reason]), [
    ['a', 'waiting for user'],
    ['b', 'verification pending'],
    ['e', 'failed: model limit'],
    ['c', 'waiting for dependencies'],
    ['g', 'lease expired'],
  ]);
  assert.deepEqual(queue.ready.map((item) => item.taskId), ['i', 'h'], 'ready ignores dependency-blocked tasks and orders by priority');
  assert.deepEqual(queue.running.map((item) => item.taskId), ['f'], 'running lists valid-lease runs only');
  assert.deepEqual(queue.doneToday.map((item) => item.taskId), ['k'], 'doneToday lists completions from today');
  assert.throws(() => attentionQueue(state), /now is required/);
}

// --- model routing (precedence + privacy refusal) ---
{
  const proj = { id: 'prj_1', routing: { model: { providerID: 'cloud', id: 'big' } } };
  const state = { projects: { prj_1: proj }, tasks: {} };
  const base = { projectId: 'prj_1' };
  assert.deepEqual(resolveModel(state, base), { model: { providerID: 'cloud', id: 'big' }, source: 'project', refused: null });
  assert.equal(resolveModel(state, { ...base, executionPolicy: { model: { providerID: 'local', id: 'small' } } }).source, 'task');
  assert.deepEqual(resolveModel(state, { projectId: null }, { defaultModel: { providerID: 'd', id: 'm' } }).source, 'default');
  assert.equal(resolveModel(state, { projectId: null }).model, null);
  const refused = resolveModel(state, { ...base, executionPolicy: { privacy: 'local' } });
  assert.equal(refused.model, null);
  assert.match(refused.refused, /not a local provider/);
  assert.equal(resolveModel(state, { ...base, executionPolicy: { privacy: 'local' } }, { localProviders: ['cloud'] }).model?.id, 'big');
  assert.equal(validateProject({ ...project, routing: { model: { providerID: 'x' } } }).ok, false);
  assert.equal(validateProject({ ...project, routing: { model: { providerID: 'x', id: 'y' }, localOnly: true } }).ok, true);
}

// --- deployments ---
{
  const deployment = { id: makeId('deployment'), projectId: project.id, environment: 'staging', ref: 'abc123', status: 'ACTIVE', url: null, createdAt: 1, updatedAt: 1 };
  assert.deepEqual(validateDeployment(deployment), { ok: true, errors: [] });
  assert.equal(validateDeployment({ ...deployment, status: 'DONE' }).ok, false);
  assert.equal(validateDeployment({ ...deployment, projectId: 'nope' }).ok, false);
}


// --- learned patterns: signature, defaults and validation ---
{
  const patternChecks = [
    { name: 'lint', result: 'PASS', command: 'npm run lint' },
    { name: 'tests', result: 'PASS', command: 'npm test' },
  ];
  assert.equal(patternSignature(patternChecks), '["npm run lint","npm test"]', 'the signature is the sorted command union');
  assert.equal(patternSignature([{ name: 'x', result: 'PASS' }]), '', 'checks without a command contribute nothing');
  assert.equal(patternSignature(['b', { command: 'a' }, 'b']), '["a","b"]', 'acceptance strings and commands share one signature');
  assert.notEqual(patternSignature(['a\nb']), patternSignature(['a', 'b']), 'a newline inside one command cannot collide with two commands');
  const pattern = normalizePattern({ id: makeId('pattern', 1000), projectId: null, sourceTaskId: taskId, checks: patternChecks }, 1000);
  assert.equal(pattern.signature, '["npm run lint","npm test"]');
  assert.deepEqual(pattern.stats, { runs: 0, passes: 0, lastRunAt: null });
  assert.equal(pattern.status, 'ACTIVE');
  assert.deepEqual(validatePattern(pattern), { ok: true, errors: [] });
  assert.equal(validatePattern({ ...pattern, status: 'OFF' }).ok, false);
  assert.equal(validatePattern({ ...pattern, signature: '' }).ok, false, 'an empty signature is not a pattern');
  assert.equal(validatePattern({ ...pattern, stats: { runs: 2, passes: 3, lastRunAt: null } }).ok, false, 'passes cannot exceed runs');
  assert.equal(validatePattern({ ...pattern, checks: Array(51).fill(patternChecks[0]) }).ok, false, 'checks are bounded at 50');
  assert.equal(validatePattern({ ...pattern, checks: [{ name: 'x', result: 'FAIL' }] }).ok, false, 'only PASS checks are learned');
}

console.log('pdos-domain: ok');
