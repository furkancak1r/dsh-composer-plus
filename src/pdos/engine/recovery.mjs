// What to do with an execution whose lease expired: a decision table, pure and testable.
// It never guesses an outcome: an external action that may have run is UNKNOWN until queried.
/**
 * facts: {
 *   sessionLive      the dsh session still runs,
 *   turnCommitted    the turn ended and its result is in the session log,
 *   workspaceChanged files or git changed since the checkpoint,
 *   externalUnknown  an external action (push, deploy, write) may have run,
 * }
 */
export function decideRecovery({ leaseExpired, facts = {} } = {}) {
  if (!leaseExpired) return { action: 'none', reason: 'the lease is valid' };
  if (facts.sessionLive) return { action: 'reattach', reason: 'the session still runs; renew the lease with a new generation' };
  if (facts.turnCommitted) return { action: 'verify', reason: 'the turn ended; verify what it did before anything else' };
  if (facts.externalUnknown) return { action: 'unknown', reason: 'an external action may have run; query it before a retry' };
  if (facts.workspaceChanged) return { action: 'verify', reason: 'the workspace changed; verify before a retry' };
  return { action: 'retry', reason: 'nothing committed; retry from the checkpoint' };
}
