// Stable ids for PDOS records: a short kind prefix, a base-36 time part and 4 random bytes.
// They are opaque: no code may parse the time out of an id, it is only there to read logs by eye.
import { randomBytes } from 'node:crypto';

export const ID_PREFIX = {
  project: 'prj',
  goal: 'gol',
  spec: 'spc',
  task: 'tsk',
  execution: 'exe',
  event: 'evt',
  idea: 'ida',
  memory: 'mem',
  deployment: 'dep',
  verification: 'ver',
  pattern: 'pat',
};

/** Make a new id. The time is injectable so a test can keep its fixtures readable. */
export function makeId(kind, now = Date.now()) {
  const prefix = ID_PREFIX[kind];
  if (!prefix) throw new Error(`unknown id kind: ${kind}`);
  return `${prefix}_${Math.floor(now).toString(36)}_${randomBytes(4).toString('hex')}`;
}

/** True when `value` is an id of `kind` (the shape only, not whether it exists). */
export function isId(kind, value) {
  const prefix = ID_PREFIX[kind];
  if (!prefix || typeof value !== 'string') return false;
  // A fixed prefix check plus a literal regex (no RegExp built from a variable).
  return value.startsWith(`${prefix}_`) && /^[a-z]+_[0-9a-z]+_[0-9a-f]{8}$/.test(value);
}
