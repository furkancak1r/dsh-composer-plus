// The task state machine. A transition is allowed only by this table, and a few target states
// need evidence: an agent that ends its chat cannot move a task to COMPLETED (see canTransition).
export const TASK_STATES = [
  'IDEA',
  'BACKLOG',
  'READY',
  'PLANNING',
  'WAITING_DEPENDENCY',
  'WAITING_RESOURCE',
  'RUNNING',
  'PAUSED',
  'WAITING_USER',
  'WAITING_APPROVAL',
  'BLOCKED',
  'VERIFYING',
  'NEEDS_REVISION',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'ARCHIVED',
];

// Every edge, written out so a review can read it. A state with no edge out is terminal
// except for the archive edge of a finished task.
const EDGES = {
  IDEA: ['BACKLOG', 'ARCHIVED'],
  BACKLOG: ['IDEA', 'READY', 'ARCHIVED'],
  READY: ['PLANNING', 'RUNNING', 'WAITING_DEPENDENCY', 'WAITING_RESOURCE', 'BLOCKED', 'CANCELLED', 'BACKLOG'],
  PLANNING: ['READY', 'BLOCKED', 'CANCELLED'],
  WAITING_DEPENDENCY: ['READY', 'BLOCKED', 'CANCELLED'],
  WAITING_RESOURCE: ['READY', 'BLOCKED', 'CANCELLED'],
  RUNNING: ['VERIFYING', 'PAUSED', 'WAITING_USER', 'WAITING_APPROVAL', 'NEEDS_REVISION', 'FAILED', 'CANCELLED'],
  PAUSED: ['RUNNING', 'BLOCKED', 'CANCELLED'],
  WAITING_USER: ['RUNNING', 'PAUSED', 'CANCELLED'],
  WAITING_APPROVAL: ['RUNNING', 'PAUSED', 'BLOCKED', 'CANCELLED'],
  BLOCKED: ['READY', 'CANCELLED'],
  VERIFYING: ['COMPLETED', 'NEEDS_REVISION', 'FAILED', 'WAITING_USER'],
  NEEDS_REVISION: ['READY', 'FAILED', 'CANCELLED'],
  COMPLETED: ['ARCHIVED'],
  FAILED: ['READY', 'ARCHIVED'],
  CANCELLED: ['ARCHIVED'],
  ARCHIVED: [],
};

export function isTaskState(state) {
  return TASK_STATES.includes(state);
}

export function nextStates(from) {
  return EDGES[from] ? [...EDGES[from]] : [];
}

/**
 * Decide whether `from -> to` is allowed.
 * `evidence` carries what the caller knows about the transition:
 *   verification: 'PASS' | 'FAIL' | 'MANUAL' | ...
 *   acceptedBy: who accepted a MANUAL result
 *   lease: a lease object for RUNNING
 *   failureReason: for FAILED
 * Returns { ok: true } or { ok: false, reason }.
 */
export function canTransition(from, to, evidence = {}) {
  if (!isTaskState(from)) return { ok: false, reason: `unknown state: ${from}` };
  if (!isTaskState(to)) return { ok: false, reason: `unknown state: ${to}` };
  if (!EDGES[from].includes(to)) return { ok: false, reason: `${from} -> ${to} is not allowed` };

  if (to === 'COMPLETED') {
    const manual = evidence.verification === 'MANUAL' && typeof evidence.acceptedBy === 'string' && evidence.acceptedBy.trim() !== '';
    if (evidence.verification !== 'PASS' && !manual) {
      return { ok: false, reason: 'COMPLETED needs a PASS verification or a manual acceptance with a name' };
    }
  }
  if (to === 'RUNNING') {
    const lease = evidence.lease;
    if (!lease || !Number.isInteger(lease.generation) || !Number.isFinite(lease.expiresAt)) {
      return { ok: false, reason: 'RUNNING needs a lease with a generation and an expiry' };
    }
    if (Number.isFinite(evidence.now) && lease.expiresAt <= evidence.now) {
      return { ok: false, reason: 'RUNNING needs an unexpired lease' };
    }
  }
  if (to === 'FAILED' && !evidence.failureReason) {
    return { ok: false, reason: 'FAILED needs a failure reason' };
  }
  return { ok: true };
}
