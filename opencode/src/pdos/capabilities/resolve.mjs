// Capability resolution: before a feature is implemented on a platform, decide who owns it.
// Native platform functionality wins over anything we could write (native-first architecture).
export const OWNERS = ['native', 'shared', 'adapter', 'experimental', 'unsupported'];

/**
 * Resolve one feature against a platform's capabilities.
 *
 * capabilities = {
 *   platform: 'opencode',
 *   native: { turnRollback: true, taskBoard: true },        // the platform already does it
 *   shared: { projectMemory: true },                        // our platform-free logic
 *   adapter: { sessionEvents: true, toolRegistration: true }, // platform-specific integration
 *   experimental: { guiPanels: true },                      // an unstable official API
 *   permissions: { remoteAccess: ['network:tailnet'] },
 *   limitations: { mobileCapture: 'not inside the mobile app' },
 *   compatibility: { sessionEvents: 'stable', guiPanels: 'experimental' },
 * }
 *
 * Returns { featureId, available, owner, implementation, permissions, limitations, compatibility }.
 * The order is fixed: native > shared > adapter > experimental > unsupported.
 */
export function resolveFeature(featureId, capabilities = {}) {
  const has = (group) => capabilities?.[group]?.[featureId] === true;
  let owner = 'unsupported';
  if (has('native')) owner = 'native';
  else if (has('shared')) owner = 'shared';
  else if (has('adapter')) owner = 'adapter';
  else if (has('experimental')) owner = 'experimental';

  const platform = typeof capabilities?.platform === 'string' ? capabilities.platform : 'unknown';
  return {
    featureId,
    available: owner !== 'unsupported',
    owner,
    implementation: owner === 'unsupported' ? null : owner === 'native' ? `native:${platform}` : `composer-plus:${owner}`,
    permissions: capabilities?.permissions?.[featureId] ?? [],
    limitations: capabilities?.limitations?.[featureId] ?? null,
    compatibility: capabilities?.compatibility?.[featureId] ?? 'unknown',
  };
}

/** Resolve a list of feature ids and keep the order. */
export function resolveAll(featureIds, capabilities) {
  return featureIds.map((id) => resolveFeature(id, capabilities));
}

/** Group the resolutions for a UI or a report: { native: [...], shared: [...], ... }. */
export function groupByOwner(resolutions) {
  const groups = Object.fromEntries(OWNERS.map((owner) => [owner, []]));
  for (const resolution of resolutions) groups[resolution.owner].push(resolution.featureId);
  return groups;
}
