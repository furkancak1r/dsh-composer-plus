// Proves the PDOS domain rules: ids, the task state machine, the dependency graph and record
// validation. These are pure modules, so the test needs no dsh home and no temp profile.
import assert from 'node:assert/strict';
import { makeId, isId } from '../src/pdos/domain/ids.mjs';
import { canTransition, nextStates } from '../src/pdos/domain/state.mjs';
import { findCycle, unknownDependencies, readyTasks, dependencyWaves, criticalPath } from '../src/pdos/domain/dag.mjs';
import { validateTask, normalizeTask, validateProject, validateIdea } from '../src/pdos/domain/records.mjs';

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
assert.equal(canTransition('READY', 'RUNNING').ok, false, 'running needs a lease');
assert.equal(canTransition('READY', 'RUNNING', { lease: { generation: 1, expiresAt: 5 } }).ok, true);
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

console.log('pdos-domain: ok');
