// Leases: one owner at a time for an execution, with a generation that fences old writers.
// A lease is data (stored in the execution record); these helpers are pure.
export const LEASE_MS = 5 * 60 * 1000;

/** A new lease for `ownerId`; the generation always grows, so an old owner loses its writes. */
export function takeLease(previous, ownerId, now, ms = LEASE_MS) {
  if (typeof ownerId !== 'string' || ownerId === '') throw new Error('takeLease: ownerId is required');
  return { ownerId, generation: (previous?.generation ?? 0) + 1, expiresAt: now + ms };
}

export function leaseValid(lease, now) {
  return Boolean(lease) && Number.isInteger(lease.generation) && lease.generation > 0
    && Number.isFinite(lease.expiresAt) && lease.expiresAt > now;
}

/** True when a writer holding `generation` may still write under `lease` (not expired). */
export function fences(lease, generation, now = Date.now()) {
  return Boolean(lease) && lease.generation === generation
    && Number.isInteger(lease.generation) && lease.generation > 0
    && Number.isFinite(lease.expiresAt) && lease.expiresAt > now;
}
