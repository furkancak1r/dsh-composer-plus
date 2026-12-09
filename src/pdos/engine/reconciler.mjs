// The reconciler's decision, as a pure function: given the store and a few limits, what should
// happen next. It starts no work itself; the Host adapter executes the actions. Deterministic:
// the same state and options give the same list, so a test can prove every rule.
import { takeLease, leaseValid } from './leases.mjs';
import { patternSignature } from '../domain/records.mjs';

const PRIORITY = { P0: 0, P1: 1, P2: 2, P3: 3 };
const AUTONOMY_TO_START = 3; // below it the engine proposes, the user starts

export function latestExecution(state, taskId) {
  let latest = null;
  for (const execution of Object.values(state.executions ?? {})) {
    if (execution.taskId !== taskId) continue;
    if (latest === null
      || (execution.attempt ?? 0) > (latest.attempt ?? 0)
      || ((execution.attempt ?? 0) === (latest.attempt ?? 0) && (execution.startedAt ?? 0) >= (latest.startedAt ?? 0))) {
      latest = execution;
    }
  }
  return latest;
}

const order = (a, b) => (PRIORITY[a.priority] ?? 2) - (PRIORITY[b.priority] ?? 2) || a.createdAt - b.createdAt;

/**
 * One tick. Returns actions in the order to do them:
 *   { action: 'recover', taskId, executionId, reason } - a running task whose lease expired
 *   { action: 'verify', taskId, reason }                - a task whose turn ended
 *   { action: 'start', taskId, reason, lease }          - a ready task in a free slot with autonomy >= 3
 *   { action: 'wait', taskId, reason }                  - ready but not startable (why is recorded)
 */
export function planTick(state, { now, concurrencyLimit = 2, autonomyOf = (task) => task.autonomy ?? 2, ownerId = 'host', maxActions = 50 } = {}) {
  if (!Number.isFinite(now)) throw new Error('planTick: now is required');
  const tasks = Object.values(state.tasks ?? {});
  const actions = [];

  // 1. A lease that expired is the first thing to settle: never start beside a possibly live run.
  const running = tasks.filter((task) => task.status === 'RUNNING');
  for (const task of running) {
    const execution = latestExecution(state, task.id);
    if (!execution) {
      actions.push({ action: 'recover', taskId: task.id, executionId: null, reason: 'running without an execution record' });
    } else if (!leaseValid(execution.lease, now)) {
      actions.push({ action: 'recover', taskId: task.id, executionId: execution.id, reason: 'the lease expired' });
    }
  }

  // 2. A turn that ended is verified before anything new starts for it.
  for (const task of tasks.filter((t) => t.status === 'VERIFYING').sort(order)) {
    actions.push({ action: 'verify', taskId: task.id, reason: 'the turn ended' });
  }

  // 3. Ready tasks, in priority order, while a slot is free.
  let free = Math.max(0, concurrencyLimit - running.length);
  for (const task of tasks.filter((t) => t.status === 'READY').sort(order)) {
    // A learned pattern is only ever a suggestion: it never starts work, raises autonomy
    // or changes acceptance. Silence is the default when nothing matches.
    const signature = patternSignature(task.acceptance ?? []);
    if (signature) {
      const pattern = Object.values(state.patterns ?? {}).find((candidate) => candidate.status === 'ACTIVE'
        && (candidate.projectId ?? null) === (task.projectId ?? null) && candidate.signature === signature);
      if (pattern) actions.push({ action: 'suggest-pattern', taskId: task.id, patternId: pattern.id, reason: 'matching learned pattern' });
    }
    const blocked = (task.dependsOn ?? []).filter((id) => state.tasks[id]?.status !== 'COMPLETED');
    if (blocked.length > 0) { actions.push({ action: 'wait', taskId: task.id, reason: `waiting for ${blocked.length} dependencies` }); continue; }
    if (free <= 0) { actions.push({ action: 'wait', taskId: task.id, reason: 'no free slot' }); continue; }
    const autonomy = autonomyOf(task);
    if (autonomy < AUTONOMY_TO_START) { actions.push({ action: 'wait', taskId: task.id, reason: 'autonomy is below start' }); continue; }
    actions.push({ action: 'start', taskId: task.id, reason: 'ready', lease: takeLease(latestExecution(state, task.id)?.lease, ownerId, now) });
    free -= 1;
  }
  return actions.slice(0, maxActions);
}
