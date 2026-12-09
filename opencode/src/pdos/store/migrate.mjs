// Forward-only schema migrations. A store from a newer plugin is refused (never guessed),
// and a backup is taken by the caller before a migration runs (see paths.mjs).
export const MIGRATIONS = new Map(); // from version -> (state) => state with the next schemaVersion

export function migrate(state, target) {
  if (!state || typeof state !== 'object') throw new Error('migrate: state is required');
  const to = target ?? state.schemaVersion;
  let current = state.schemaVersion;
  if (!Number.isInteger(current) || current < 1) throw new Error(`migrate: bad schemaVersion ${current}`);
  if (current > to) throw new Error(`migrate: the store has schema ${current}, this plugin supports ${to}`);
  let next = state;
  while (current < to) {
    const step = MIGRATIONS.get(current);
    if (!step) throw new Error(`migrate: no migration from schema ${current}`);
    next = step(next);
    if (!Number.isInteger(next.schemaVersion) || next.schemaVersion <= current) {
      throw new Error(`migrate: migration from ${current} did not advance the schema version`);
    }
    current = next.schemaVersion;
  }
  return next;
}
