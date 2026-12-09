// The attention queue: what needs a human or a decision next, derived purely from state.
// Order is contractual: waiting-on-user first, then approval, verification, revision,
// failure, blocked, expired leases; inside a rank the longest-waiting task comes first.
// Ready tasks (dependencies completed) follow in priority order, mirroring the reconciler.
import { latestExecution } from './reconciler.mjs';
import { leaseValid } from './leases.mjs';

const PRIORITY = { P0: 0, P1: 1, P2: 2, P3: 3 };

const ATTENTION_REASONS = {
  WAITING_USER: [0, 'waiting for user'],
  WAITING_APPROVAL: [1, 'waiting for approval'],
  VERIFYING: [2, 'verification pending'],
  NEEDS_REVISION: [3, 'needs revision'],
  FAILED: [4, null],
  BLOCKED: [5, 'blocked'],
};

export function attentionQueue(state, now) {
  if (!Number.isFinite(now)) throw new Error('attentionQueue: now is required');
  const tasks = Object.values(state?.tasks ?? {});
  const item = (task, reason, since) => ({
    taskId: task.id, title: task.title, status: task.status, reason, since: since ?? task.updatedAt ?? task.createdAt ?? now, createdAt: task.createdAt ?? now,
  });
  const attention = [];
  for (const task of tasks) {
    const known = ATTENTION_REASONS[task.status];
    if (known) {
      const [rank, reason] = known;
      let text = reason;
      if (task.status === 'FAILED') text = task.failureReason ? `failed: ${task.failureReason}` : 'failed';
      if (task.status === 'BLOCKED' && (task.dependsOn ?? []).some((id) => state.tasks[id]?.status !== 'COMPLETED')) {
        text = 'waiting for dependencies';
      }
      attention.push({ rank, item: item(task, text) });
      continue;
    }
    if (task.status === 'RUNNING') {
      const execution = latestExecution(state, task.id);
      if (execution && !leaseValid(execution.lease, now)) {
        attention.push({ rank: 6, item: item(task, 'lease expired', execution.startedAt) });
      }
    }
  }
  attention.sort((a, b) => a.rank - b.rank || a.item.since - b.item.since);
  const ready = tasks
    .filter((task) => task.status === 'READY' && (task.dependsOn ?? []).every((id) => state.tasks[id]?.status === 'COMPLETED'))
    .sort((a, b) => (PRIORITY[a.priority] ?? 2) - (PRIORITY[b.priority] ?? 2) || (a.createdAt ?? 0) - (b.createdAt ?? 0))
    .map((task) => item(task, 'ready to start', task.createdAt));
  const attentionIds = new Set(attention.map((entry) => entry.item.taskId));
  const running = tasks
    .filter((task) => task.status === 'RUNNING' && !attentionIds.has(task.id))
    .sort((a, b) => (a.startedAt ?? a.updatedAt ?? 0) - (b.startedAt ?? b.updatedAt ?? 0))
    .map((task) => item(task, 'running', task.startedAt ?? task.updatedAt));
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const doneToday = tasks
    .filter((task) => task.status === 'COMPLETED' && (task.completedAt ?? 0) >= dayStart.getTime())
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
    .map((task) => item(task, 'completed', task.completedAt));
  return { attention: attention.map((entry) => entry.item), ready, running, doneToday };
}
