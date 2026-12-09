// Platform-qualified references: a session id alone can collide between platforms and
// installations (two Macs, dsh and OpenCode, two profiles). The domain stores the full key.
export const PLATFORM_PATTERN = /^[a-z][a-z0-9-]{1,30}$/;
export const INSTANCE_PATTERN = /^[A-Za-z0-9._-]{1,200}$/;

export function isSessionRef(value) {
  return Boolean(value) && typeof value === 'object'
    && typeof value.platform === 'string' && PLATFORM_PATTERN.test(value.platform)
    && typeof value.instanceId === 'string' && INSTANCE_PATTERN.test(value.instanceId) && value.instanceId !== '.' && value.instanceId !== '..'
    && typeof value.sessionId === 'string' && value.sessionId.startsWith('ses') && value.sessionId.length <= 200
    && (value.workspaceId === undefined || (typeof value.workspaceId === 'string' && value.workspaceId.length <= 200));
}

/** Validate a reference and return a frozen copy (unknown fields are dropped). */
export function makeSessionRef({ platform, instanceId, sessionId, workspaceId }) {
  const ref = { platform, instanceId, sessionId, ...(workspaceId === undefined ? {} : { workspaceId }) };
  if (!isSessionRef(ref)) throw new Error('makeSessionRef: invalid session reference');
  return Object.freeze(ref);
}

/** The unique key of a reference: two installations never share one. */
export function refKey(ref) {
  if (!isSessionRef(ref)) throw new Error('refKey: invalid session reference');
  return `${ref.platform}:${ref.instanceId}:${ref.sessionId}`;
}

/**
 * Read a stored value that may be a legacy bare session id (a string) or a full reference.
 * A legacy string needs the context it came from: the platform and the instance id.
 * A string never guesses its instance, so a missing context is an error, not a default.
 */
export function normalizeSessionRef(value, { platform, instanceId } = {}) {
  if (isSessionRef(value)) return value;
  if (typeof value === 'string' && value.startsWith('ses')) {
    if (typeof platform !== 'string' || typeof instanceId !== 'string') {
      throw new Error('normalizeSessionRef: a legacy session id needs its platform and instance');
    }
    return makeSessionRef({ platform, instanceId, sessionId: value });
  }
  throw new Error('normalizeSessionRef: not a session id or reference');
}

/** Migrate a task's legacy `sessionIds` into `sessionRefs` without touching the old field. */
export function migrateSessionIds(task, context) {
  const refs = [...(task.sessionRefs ?? [])];
  const seen = new Set(refs.map(refKey));
  for (const id of task.sessionIds ?? []) {
    const ref = normalizeSessionRef(id, context);
    if (!seen.has(refKey(ref))) { refs.push(ref); seen.add(refKey(ref)); }
  }
  return refs;
}
