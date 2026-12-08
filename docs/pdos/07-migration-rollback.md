# PDOS Phase 0 - Migration and rollback plan

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`. The migration is incremental and reversible by design (ADR-009). The normal rollback is one switch; restoring files is the rare, tested path.

## 1. Principles

1. **Copy, never move.** Existing stores (`board-chats.json`, `later.json`, memory files, ...) are read, and a copy is written into the PDOS area. Nothing in place is rewritten during the transition.
2. **One switch.** `pdos` is off by default. Off means the board and every other feature behave exactly as on `origin/main`.
3. **Shadow first, write second.** PDOS reads the old data and compares before it writes anything.
4. **Dual write only for new facts.** While both systems run, PDOS writes only the fields it owns; the old system keeps its own.
5. **No destructive step without a later ADR.** Changing the owner of an existing field is a new decision after a review period.
6. **Every migration is backed up and restorable**, and the restore is tested, not assumed.

## 2. Data inventory and what happens to it

| Existing data | Owner today | PDOS action in P1 | Later |
|---|---|---|---|
| `board-chats.json` `{chats, hidden, rev}` | board | read-only import into `Task` records (idempotent), linked by session id | ownership of prompt/tags may move after ADR |
| dsh session store (chats, status) | dsh | read through `sessionQuery`/live registry; never copied | stays dsh's |
| `assistant-tasks.json` (in-flight, cap 50) | assistant | read for the task link; no migration | replaced by executions when P2 lands |
| `later.json`, `idea-history.json` | feature ideas | imported into the global inbox as DEFERRED/ARCHIVED with their project | becomes the inbox source after ADR |
| `memory/` Markdown + journal + history | memory feature | metadata fields added on the next save; files unchanged | layered fields after E6.1 |
| `assistant-todos.json` | assistant | not migrated (it is today's list, not a task store) | feeds the decision queue in P4 |
| `chat-grants.json` | grants | unchanged; PDOS approvals reference it, never replace it | extended scope fields in P1/P2 |

## 3. Migration steps

```text
M0  Baseline: npm test green on the branch base (recorded 2026-12-08).
M1  Backup before any migration that touches existing files: copy only the
    specific files a migration can change (for example board-chats.json) to
    storages/dsh-composer-plus/pdos-backups/<time>/ with a manifest. Before a
    PDOS schema migration, copy only the PDOS store to pdos-backups/<time>/pdos/.
    Never copy storages/dsh-composer-plus/ into a subfolder of itself.
M2  Create the PDOS store (schemaVersion 1) with an empty event log.
M3  Import board chats: for each session id -> task.create (operationId = "import:<sessionId>").
    Re-running imports nothing new (dedupe by operation id).
M4  Compare: shadow read must match the board (same ids, prompts, tags, hidden).
    A mismatch is a bug, not a merge.
M5  Dual write on: a new board chat -> a new task; a task action -> only PDOS fields.
M6  Switch on for the owner after tests + a separate review; observe at least one week.
M7  (Later ADR) Flip one field at a time, with a test that the old reader agrees.
```

Each step is a small commit with its own test. M3-M5 are one branch; M6 is the owner's decision.

## 4. Field ownership during the transition

| Field | Owner in P1 | Notes |
|---|---|---|
| board visibility, board order, board filters | board (`board-chats.json`) | PDOS only reads |
| task id, state, acceptance, deps, executions, evidence | PDOS | no board equivalent today |
| prompt, tags of a board card | board | PDOS keeps a copy for the task title/description |
| hidden/removed cards | board | PDOS mirrors it as `ARCHIVED` only when the board hides |
| session link | both (board by key, PDOS by `sessionIds`) | one session id, no second chat |

A test (E2.8) proves that with the switch off the board's output for the same input is identical to `origin/main`.

## 5. Rollback

| Failure | Rollback | Data |
|---|---|---|
| A bug in the new UI/engine | switch `pdos` off (one click, Settings) | PDOS files stay; board untouched |
| Wrong or missing task after import | switch off. The live store is never deleted: if PDOS has no user data yet, restore the pre-import copy; otherwise export the PDOS-only records and events first, then merge or archive the wrong task with a note | nothing created after the backup is lost |
| Corrupt event log or snapshot | read-only mode; rebuild from the event log; if that fails, copy the corrupt store aside for diagnosis and restore only `pdos-backups/<time>/pdos/` (never the whole plugin storage) | restore tested in E1.7 |
| Migration to a new schema fails | restore the pre-migration backup (forward migration is versioned) | no partial state is written: migration runs on a copy then swaps |
| A dual write wrote a bad board field | the board remains the owner; fix the field through the board's own route | PDOS never rewrites board fields in P1 |
| A Tether route breaks an older Mac | the phone hides it (403 -> feature hidden) | no Mac change |
| A lease or duplicate execution suspected | stop the engine switch; the event log names the owner and generation | sessions keep running on dsh; nothing is killed silently |

Rollback never deletes dsh chats, memory files or board records.

## 6. Compatibility matrix

| Host half (includes the Mac gateway) | Client half | iPhone app | Result |
|---|---|---|---|
| new (PDOS routes) | new | new | full |
| new | old | old | old UI works; no PDOS surface |
| old | new | new | PDOS routes 404 -> the UI hides the features (`createMobile` restart pattern) |
| new | new | old | the app calls only what it knows; new routes stay unused |

## 7. What is explicitly forbidden in a migration step

- Moving or rewriting `memory/`, `board-chats.json`, `chat-grants.json` in place.
- Deleting events to "clean up".
- A partial patch of generated files (READMEs, llms.txt, ROUTES.md): regenerate.
- Touching the live desktop copy or restarting dsh (the owner's rules).
