// Proves the deterministic engine core: leases fence old writers, planTick is deterministic and
// bounded, a recovery decision never guesses, and retries are bounded.
import assert from 'node:assert/strict';
import { takeLease, leaseValid, fences, LEASE_MS } from '../src/pdos/engine/leases.mjs';
import { planTick, latestExecution } from '../src/pdos/engine/reconciler.mjs';
import { decideRecovery } from '../src/pdos/engine/recovery.mjs';
import { backoffMs, retryAllowed } from '../src/pdos/engine/retry.mjs';

const NOW = 1_000_000;

// --- leases: a new owner gets a new generation, an old writer is fenced out ---
const first = takeLease(undefined, 'host', NOW);
assert.deepEqual(first, { ownerId: 'host', generation: 1, expiresAt: NOW + LEASE_MS });
const second = takeLease(first, 'worker-2', NOW + 10);
assert.equal(second.generation, 2);
assert.equal(fences(second, 1, NOW + 11), false, 'the old generation cannot write');
assert.equal(fences(second, 2, NOW + 11), true);
assert.equal(fences(first, 1, NOW + LEASE_MS), false, 'an expired lease no longer fences');
assert.equal(leaseValid(first, NOW + 1), true);
assert.equal(leaseValid(first, NOW + LEASE_MS), false, 'a lease ends at its expiry');
assert.throws(() => takeLease(undefined, '', NOW), /ownerId/);

// --- reconciler ---
const task = (id, status, extra = {}) => ({ id, title: id, status, priority: 'P2', createdAt: 1, dependsOn: [], sessionIds: [], ...extra });
const execution = (id, taskId, lease, attempt = 1) => ({ id, taskId, attempt, lease });

const base = {
  tasks: {
    tsk_ready_aaaaaaaa: task('tsk_ready_aaaaaaaa', 'READY'),
    tsk_dependent_aaaaaaaa: task('tsk_dependent_aaaaaaaa', 'READY', { dependsOn: ['tsk_ready_aaaaaaaa'] }),
    tsk_verify_aaaaaaaa: task('tsk_verify_aaaaaaaa', 'VERIFYING'),
    tsk_run_aaaaaaaa: task('tsk_run_aaaaaaaa', 'RUNNING'),
  },
  executions: {},
};
// An expired lease is settled before anything else, and the tick is deterministic.
const withRun = { ...base, executions: { exe_1_aaaaaaaa: execution('exe_1_aaaaaaaa', 'tsk_run_aaaaaaaa', { ownerId: 'host', generation: 1, expiresAt: NOW - 1 }) } };
const actions = planTick(withRun, { now: NOW, concurrencyLimit: 1 });
assert.equal(actions[0].action, 'recover', 'an expired lease is settled first');
assert.equal(actions[0].executionId, 'exe_1_aaaaaaaa');
assert.deepEqual(planTick(withRun, { now: NOW, concurrencyLimit: 1 }), actions, 'the same state gives the same actions');

// A RUNNING task with no execution record is recovered too, never left holding its slot.
const noExec = planTick(base, { now: NOW, concurrencyLimit: 2, autonomyOf: () => 3 });
const noExecRecover = noExec.find((a) => a.taskId === 'tsk_run_aaaaaaaa');
assert.equal(noExecRecover?.action, 'recover', 'running without an execution is recovered');
assert.equal(noExecRecover?.executionId, null);

// A retry lease grows from the previous execution's generation, never back to 1.
const retryState = {
  tasks: { tsk_retry_aaaaaaaa: task('tsk_retry_aaaaaaaa', 'READY') },
  executions: { exe_old_aaaaaaaa: execution('exe_old_aaaaaaaa', 'tsk_retry_aaaaaaaa', { ownerId: 'host', generation: 5, expiresAt: NOW - 1 }, 2) },
};
const retryActions = planTick(retryState, { now: NOW, autonomyOf: () => 3 });
assert.equal(retryActions.find((a) => a.action === 'start')?.lease.generation, 6, 'the retry lease grows from generation 5');

// Latest execution: attempt first, then the newest start, regardless of insertion order.
const tied = {
  executions: {
    exe_newer_aaaaaaaa: { id: 'exe_newer_aaaaaaaa', taskId: 'tsk_retry_aaaaaaaa', attempt: 1, startedAt: 9 },
    exe_older_aaaaaaaa: { id: 'exe_older_aaaaaaaa', taskId: 'tsk_retry_aaaaaaaa', attempt: 1, startedAt: 5 },
  },
};
assert.equal(latestExecution(tied, 'tsk_retry_aaaaaaaa').id, 'exe_newer_aaaaaaaa', 'the newest start wins a tie');

// Autonomy below 3 never starts work.
const low = planTick(base, { now: NOW, concurrencyLimit: 2, autonomyOf: () => 2 });
assert.equal(low.some((a) => a.action === 'start'), false);
assert.match(low.find((a) => a.taskId === 'tsk_ready_aaaaaaaa').reason, /autonomy/);

// Autonomy 3 starts the ready task; the dependent one waits; the running task holds a slot.
const high = planTick(base, { now: NOW, concurrencyLimit: 2, autonomyOf: () => 3 });
assert.equal(high.find((a) => a.taskId === 'tsk_ready_aaaaaaaa').action, 'start');
assert.match(high.find((a) => a.taskId === 'tsk_dependent_aaaaaaaa').reason, /dependencies/);
assert.equal(high.filter((a) => a.action === 'start').length, 1);

// The concurrency limit bounds the starts.
const twoReady = { tasks: { tsk_ready_aaaaaaaa: task('tsk_ready_aaaaaaaa', 'READY'), tsk_ready2_aaaaaaaa: task('tsk_ready2_aaaaaaaa', 'READY') }, executions: {} };
const limited = planTick(twoReady, { now: NOW, concurrencyLimit: 1, autonomyOf: () => 3 });
assert.equal(limited.filter((a) => a.action === 'start').length, 1, 'one start at a time');
assert.equal(limited.filter((a) => a.action === 'wait' && /slot/.test(a.reason)).length, 1);

// Priority order: P0 before P3.
const prio = planTick({ tasks: { tsk_low_aaaaaaaa: task('tsk_low_aaaaaaaa', 'READY', { priority: 'P3', createdAt: 1 }), tsk_high_aaaaaaaa: task('tsk_high_aaaaaaaa', 'READY', { priority: 'P0', createdAt: 2 }) }, executions: {} }, { now: NOW, concurrencyLimit: 1, autonomyOf: () => 3 });
assert.equal(prio.find((a) => a.action === 'start').taskId, 'tsk_high_aaaaaaaa');

// A bounded result must still start #59 after 58 non-actionable rows.
const crowded = Array.from({ length: 59 }, (_, i) =>
  task(String(i + 1), i < 24 ? 'VERIFYING' : 'READY', { createdAt: i }));
const page = planTick({ tasks: Object.fromEntries(crowded.map(t => [t.id, t])) }, {
  now: NOW, autonomyOf: () => 3, canStart: t => t.id === '59',
});
assert.equal(page.length, 50);
assert.deepEqual(page.filter(a => a.action === 'start').map(a => a.taskId), ['59']);
const lanes = planTick({ tasks: crowded.slice(-3) }, {
  now: NOW, autonomyOf: () => 3,
  canStart: (t, selected) => !selected.length || t.id === '59',
});
assert.deepEqual(lanes.filter(a => a.action === 'start').map(a => a.taskId), ['57', '59']);

// --- property: 300 random states stay bounded and never start a task twice ---
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const statuses = ['READY', 'RUNNING', 'VERIFYING', 'WAITING_APPROVAL', 'BLOCKED', 'COMPLETED', 'BACKLOG'];
for (let i = 0; i < 300; i += 1) {
  const tasks = {};
  const n = 1 + Math.floor(rnd() * 12);
  for (let j = 0; j < n; j += 1) {
    const id = `tsk_${j}_aaaaaaaa`;
    tasks[id] = task(id, statuses[Math.floor(rnd() * statuses.length)], {
      priority: ['P0', 'P1', 'P2', 'P3'][Math.floor(rnd() * 4)],
      dependsOn: rnd() > 0.7 ? [`tsk_${Math.floor(rnd() * n)}_aaaaaaaa`] : [],
    });
  }
  const executions = {};
  for (const [id, t] of Object.entries(tasks)) {
    if (t.status === 'RUNNING' && rnd() > 0.3) executions[`exe_${id}_aaaaaaaa`] = execution(`exe_${id}_aaaaaaaa`, id, { ownerId: 'host', generation: 1, expiresAt: NOW + (rnd() > 0.5 ? 1000 : -1000) });
  }
  const limit = 1 + Math.floor(rnd() * 3);
  const out = planTick({ tasks, executions }, { now: NOW, concurrencyLimit: limit, autonomyOf: () => 3, maxActions: 1000 });
  const starts = out.filter((a) => a.action === 'start');
  assert.ok(starts.length <= limit, `at most ${limit} starts`);
  assert.equal(new Set(starts.map((a) => a.taskId)).size, starts.length, 'no task is started twice');
}

// --- recovery: the decision table, in order ---
assert.equal(decideRecovery({ leaseExpired: false }).action, 'none');
assert.equal(decideRecovery({ leaseExpired: true, facts: { sessionLive: true } }).action, 'reattach');
assert.equal(decideRecovery({ leaseExpired: true, facts: { turnCommitted: true } }).action, 'verify');
assert.equal(decideRecovery({ leaseExpired: true, facts: { externalUnknown: true } }).action, 'unknown');
assert.equal(decideRecovery({ leaseExpired: true, facts: { workspaceChanged: true } }).action, 'verify');
assert.equal(decideRecovery({ leaseExpired: true }).action, 'retry');
assert.equal(decideRecovery({ leaseExpired: true, facts: { sessionLive: true, turnCommitted: true } }).action, 'reattach', 'a live session wins');

// --- retry: bounded, growing, jittered ---
const half = () => 0;
const full = () => 1 - Number.EPSILON;
assert.equal(backoffMs(1, { random: half }), 1000);
assert.equal(backoffMs(1, { random: full }), 2000);
assert.ok(backoffMs(5, { random: half }) <= backoffMs(5, { random: full }));
assert.equal(backoffMs(50, { random: full }), 5 * 60 * 1000, 'capped');
assert.throws(() => backoffMs(0), /attempt/);
assert.equal(retryAllowed(1), true);
assert.equal(retryAllowed(3), false, 'the attempt limit');
assert.equal(retryAllowed(1, { spentMs: 60 * 60 * 1000 }), false, 'the time budget');

// --- learned patterns: suggest-pattern is a pure suggestion on READY tasks ---
{
  const patTask = (acceptance) => ({ id: 'tsk_pat_aaaaaaaa', title: 'pat', status: 'READY', priority: 'P2', createdAt: 1, dependsOn: [], sessionIds: [], acceptance });
  const activePattern = { id: 'pat_1_aaaaaaaa', projectId: null, signature: '["npm test"]', status: 'ACTIVE' };
  const matching = { tasks: { tsk_pat_aaaaaaaa: patTask(['npm test']) }, executions: {}, patterns: { pat_1_aaaaaaaa: activePattern } };
  const first = planTick(matching, { now: NOW, autonomyOf: () => 2 });
  const suggestion = first.find((a) => a.action === 'suggest-pattern');
  assert.equal(suggestion?.taskId, 'tsk_pat_aaaaaaaa');
  assert.equal(suggestion?.patternId, 'pat_1_aaaaaaaa', 'a signature match suggests the pattern');
  assert.deepEqual(planTick(matching, { now: NOW, autonomyOf: () => 2 }), first, 'planTick stays pure with patterns');
  const mismatched = { tasks: { tsk_pat_aaaaaaaa: patTask(['other check']) }, executions: {}, patterns: { pat_1_aaaaaaaa: activePattern } };
  assert.equal(planTick(mismatched, { now: NOW }).some((a) => a.action === 'suggest-pattern'), false, 'no match, no suggestion');
  const disabled = { tasks: { tsk_pat_aaaaaaaa: patTask(['npm test']) }, executions: {}, patterns: { pat_1_aaaaaaaa: { ...activePattern, status: 'DISABLED' } } };
  assert.equal(planTick(disabled, { now: NOW }).some((a) => a.action === 'suggest-pattern'), false, 'a disabled pattern is not suggested');
  const otherProject = { tasks: { tsk_pat_aaaaaaaa: patTask(['npm test']) }, executions: {}, patterns: { pat_1_aaaaaaaa: { ...activePattern, projectId: 'prj_other_aaaaaaaa' } } };
  assert.equal(planTick(otherProject, { now: NOW }).some((a) => a.action === 'suggest-pattern'), false, 'a pattern from another project is not suggested');
}

console.log('pdos-engine: ok');
