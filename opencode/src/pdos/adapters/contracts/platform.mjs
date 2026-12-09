// The platform adapter contract. It is deliberately small: a platform declares what it can
// do (with an explicit supported flag), and the PDOS core asks the capability resolver instead
// of assuming anything. No adapter imports another platform's implementation.
export const PLATFORM_PATTERN = /^[a-z][a-z0-9-]{1,30}$/;

/**
 * One capability answer. `mode` says where it comes from:
 *   native       - the platform itself does it
 *   plugin       - an official plugin API does it
 *   experimental - an official but unstable API does it
 *   none         - not available
 * `verified` is false until the claim was checked against a real platform version.
 */
export function cap(mode, detail, { verified = true } = {}) {
  if (!['native', 'plugin', 'experimental', 'none'].includes(mode)) throw new Error(`cap: unknown mode ${mode}`);
  return Object.freeze({ supported: mode !== 'none', mode, detail: detail ?? null, verified });
}

/**
 * Build a platform descriptor: an id, a name, the version it was checked against and the
 * capabilities. Domains (sessions, execution, ...) are optional and are added only with a
 * real implementation, never as an empty placeholder.
 */
export function definePlatform({ id, name, version = 'unknown', capabilities = {}, domains = {} }) {
  if (typeof id !== 'string' || !PLATFORM_PATTERN.test(id)) throw new Error('definePlatform: bad id');
  if (typeof name !== 'string' || name === '') throw new Error('definePlatform: name is required');
  for (const [key, value] of Object.entries(capabilities)) {
    if (!value || typeof value.supported !== 'boolean' || !['native', 'plugin', 'experimental', 'none'].includes(value.mode)) {
      throw new Error(`definePlatform: capability ${key} must come from cap()`);
    }
  }
  return Object.freeze({
    id,
    name,
    version,
    capabilities: () => ({ ...capabilities }),
    domains: Object.freeze({ ...domains }),
  });
}

/** Throws when a descriptor or one of the required capabilities is missing. */
export function assertAdapter(adapter, required = []) {
  if (!adapter || typeof adapter.capabilities !== 'function') throw new Error('assertAdapter: not a platform descriptor');
  if (typeof adapter.id !== 'string' || !PLATFORM_PATTERN.test(adapter.id)) throw new Error('assertAdapter: bad id');
  const caps = adapter.capabilities();
  const missing = required.filter((name) => caps[name]?.supported !== true);
  if (missing.length) throw new Error(`${adapter.id}: missing capabilities: ${missing.join(', ')}`);
  return true;
}

/** True only for an explicit supported capability. */
export function supports(adapter, name) {
  return adapter?.capabilities?.()[name]?.supported === true;
}

/** The capability answer for a feature id, or an explicit unsupported answer. */
export function capabilityOf(adapter, name) {
  return adapter?.capabilities?.()[name] ?? cap('none', 'not declared');
}
