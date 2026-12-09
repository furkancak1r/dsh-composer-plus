# Migration across platforms

## Rules

1. Existing DeepSeek installations keep their current storage under `$DSH_HOME/storages/dsh-composer-plus/` unless the owner approves an explicit, backed-up migration.
2. OpenCode uses a platform-native data location (its plugin storage or `$XDG_DATA_HOME/opencode/composer-plus/`-style path, decided in Phase C against the installed OpenCode).
3. Stores are never silently merged: one logical schema, separate physical stores per platform and installation.
4. A shared store, if ever introduced, keeps the single-writer lock, fencing, platform-qualified references, crash recovery and a documented owner - and still no background service to coordinate it.
5. Migrations are idempotent and reversible, with a backup first (`src/pdos/store/paths.mjs`, `backupStore`).
6. Legacy data is never deleted automatically.

## Session references

Legacy records keep a bare `sessionIds: ['ses_...']`. The domain adds `sessionRefs: [{ platform, instanceId, sessionId }]`:

- `normalizeSessionRef` accepts a legacy id only together with its platform and instance.
- `migrateSessionIds(task, context)` appends the references, deduplicates them and leaves `sessionIds` untouched (no data loss).
- `refKey` (`platform:instance:session`) prevents collisions between two Macs or two platforms that reuse an id.

## Test matrix (required before a migration ships)

| Case | Expected |
|---|---|
| Legacy dsh install with PDOS data | opens unchanged; refs migrate lazily |
| Fresh dsh install | empty store, schema 1 |
| Fresh OpenCode install | separate store, schema 1 |
| Existing PDOS data + schema upgrade | backup first, forward migration, restore tested |
| Corrupt snapshot | kept aside as `.broken-<time>`, rebuilt with a warning |
| Interrupted write | torn tail cut off, no corrupt middle accepted |
| Two host processes | second is read-only (lock) |
| Backup and restore | byte-identical restore |
| Plugin disabled | no listener, no route, no store write |
