# PDOS Phase 0 - Architecture proposal

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`. Decisions are recorded in `04-adrs.md`; this file is the design.

## 1. Principles

1. **One app, one process, no new infrastructure.** PDOS lives inside the existing dsh-composer-plus plugin (Cordis) in the dsh Host process. No second desktop app, no microservice, no message broker, no Kubernetes, no external database (ADR-001).
2. **Build on dsh.** `dsh-subagent`, `dsh-schedule`, goal tools, session persistence/query and atomic writes are the substrate; PDOS adds the durable work model and the deterministic controller on top (ADR-005).
3. **The deterministic core owns state; the model only proposes.** Damon (the existing dsh chat) may suggest, but every state change goes through a validated typed command. An agent saying "done" changes nothing (ADR-004).
4. **A task outlives its chats.** Sessions are executions of a task, not the task (ADR-003).
5. **One authoritative source per fact.** During the board transition the board stays the owner of what it owns today; PDOS owns the new fields. Ownership is written down per field (ADR-009).
6. **Fail closed at trust boundaries, remain readable otherwise.** A bad event, a corrupt snapshot or a second writer stops writes and keeps a read-only view; it never guesses.
7. **Local-first and owner-readable.** Files are human-inspectable Markdown/JSON/JSONL under the dsh home, owner-only, atomically written, backed up before migration.
8. **Every capability is a switch with complete disposal** (repo AGENTS.md rule 1), and every new route is documented (rule 4).

## 2. Target logical architecture

```text
Human
  |
  +-- Damon chat (existing dsh session)          <-- proposes, asks, summarises
  |     |
  |     +-- PDOS tools (task_create, task_ask, idea_capture, ...)   typed commands only
  |
  +-- Composer Plus UI (existing client.js slots)
  |     +-- Today / Board / Projects (inside the existing board page)
  |     +-- Task detail (events, evidence, executions, git)
  |     +-- Decision queue (existing dialogs)
  |
  +-- Deterministic PDOS Core (in-process, Host half)
        |
        +-- Command layer ---- validate -> append event -> snapshot
        +-- Task/Goal/Spec model + state machine
        +-- Reconciler (scheduler)
        +-- Execution manager (lease, checkpoint, recovery)
        +-- Verification engine
        +-- Attention ranker (shared by all surfaces)
        +-- Idea inbox / project portfolio
        +-- Policy + approval scope (never above dsh's own gates)
        +-- Usage/cost recorder
        |
        +-- Execution adapters
              +-- dsh session / subagent (first)
              +-- remote computer (existing computers service)
              +-- ACP agent (later)
```

## 3. Modules in the repository

The Host stays the plugin entry `index.js` (dsh loads it), but its PDOS part grows as small ESM modules under `src/pdos/`. `index.js` imports and wires them. The client stays one file for now: `client.js` is loaded as one module and has no build step; dsh-client-modules can share modules, but splitting the client first needs a build decision (ADR-007). PDOS UI code is added as clearly delimited sections of `client.js`.

```text
src/pdos/
  domain/
    ids.mjs            stable ids (prefix + time + random), no crypto dependency
    records.mjs        Task, Project, Goal, Spec, Execution, Idea, Verification validation
    state.mjs          states, transition table, canTransition(reason)
    dag.mjs            dependency cycle check, ready set, waves, critical path
  store/
    event-log.mjs      append-only JSONL, per-process lock, checksum, rotation
    snapshot.mjs       materialised state, schemaVersion, lastEventId, atomic replace
    paths.mjs          pdos directory, owner-only, backup helper
  engine/
    commands.mjs       typed commands, operation ids, idempotency, revision check
    reconciler.mjs     ready tasks -> leases -> executions, bounded tick
    execution.mjs      lease/fencing, checkpoints, cancellation, recovery
    verification.mjs   evidence checks (command, exit code, artifact hash, goal check)
    attention.mjs      one AttentionItem shape + ranking
  adapters/
    dsh/               session start/observe/cancel, subagent, worktree, git facts
    tether.mjs         phone-facing route handlers (only what the phone needs)
  tools/
    pdos-tools.mjs     model-facing tool registration (task_*, idea_*, memory links)
  routes/
    host-routes.mjs    /api/composer-plus.pdos* handlers
```

Rule: a module under `src/pdos/` may not read `client.js` and may not touch dsh internals directly; it goes through `adapters/dsh`. Each module has its own test file. Packaging: `src/` is added to `files` in `package.json` (it is not there today), and `npm pack --dry-run` must list every module that `index.js` imports.

## 4. Domain model (minimal core, optional fields grow per phase)

```text
Project
  id            "prj_..."
  name          string
  roots[]       absolute repository/workspace paths (one project may span repos)
  status        IDEA | EXPLORATION | PLANNED | ACTIVE | MAINTENANCE | PAUSED | COMPLETED | ARCHIVED
  autonomy      level 0..5 (default 2: plan and propose)
  createdAt, updatedAt, archivedAt?

Goal
  id            "gol_..."
  projectId
  title, purpose
  specId?       -> Spec
  status        OPEN | ACHIEVED | DROPPED
  revision      integer

Spec
  id            "spc_..."
  goalId
  version       integer (scope changes are a new version, never an edit)
  requirements[] { id, ears, priority }     acceptance criteria in EARS form
  nonFunctional[], risks[], outOfScope[]
  estimatedCost? { currency, min, max, note }

Task
  id            "tsk_..."
  projectId?, goalId?, parentId?
  title, description
  status        TaskState (section 5)
  priority      P0..P3
  acceptance[]  criteria (plain or EARS), each verifiable
  dependsOn[]   task ids (DAG)
  sessionIds[]  chats that worked on it (many)
  assignedAgent? { preset, model?, role? }
  executionPolicy? { maxAttempts, timeoutMs, autonomy, concurrencyKey? }
  budget?       { tokens?, cost? }
  gitRepository?, gitBranch?, gitWorktree?
  createdAt, updatedAt, startedAt?, completedAt?
  failureReason?
  verificationResult?  -> Verification

Execution
  id            "exe_..."
  taskId
  root          absolute execution root (the worktree/workspace of this run)
  sessionId?    dsh session that runs it
  workerId      this Host or a remote computer
  attempt       integer
  lease         { ownerId, generation, expiresAt }   fencing
  checkpoint    { step, lastCommittedEvent, gitHead?, artifactRefs[], remainingBudget, error?, unknown? }
  startedAt, endedAt?

Verification
  id, taskId, executionId, at
  checks[]      { name, kind, command, exitCode, artifactHash?, url?, seconds }
  result        PASS | FAIL | PARTIAL | MANUAL
  manualAccepted? { by, at }   separate from the machine result

Idea
  id, text, source (damon|shortcut|tether|board|project|file|link), projectId?, createdAt
  triage        NEW | CLASSIFIED | LINKED | ACCEPTED | DEFERRED | ARCHIVED
  links[]       task/goal ids, duplicateOf?

Worker
  id, name, kind (host|computer|ci|acp), capabilities[], concurrencyLimit, health, lastSeen
  trustLevel, permissions (reuse the computers service where possible)
```

Not every field is required. A small task is `{id, title, status, acceptance, sessionIds}`; the hierarchy is optional (the master prompt's "the whole hierarchy is not mandatory").

## 5. Task state machine

States (master prompt list, with the practical subset active at first):

```text
IDEA -> BACKLOG -> READY -> RUNNING -> VERIFYING -> COMPLETED
                     |  \        \-> NEEDS_REVISION -> READY (attempt < max)
                     |   \-> WAITING_APPROVAL / WAITING_USER / WAITING_DEPENDENCY / WAITING_RESOURCE
                     \-> BLOCKED / FAILED / CANCELLED -> ARCHIVED
PAUSED <-> RUNNING (user)
PLANNING -> READY (spec enough)
```

Rules (a table in `state.mjs`, tested):
- `COMPLETED` only from `VERIFYING` with `verification.result = PASS` (or `MANUAL` plus an explicit user acceptance recorded separately, R23.3).
- `FAILED` only with a failure reason and an attempt record.
- `CANCELLED` by the user only; the engine never cancels a task that has a live session without recording why.
- Every transition carries `reason`, `actor` and `at`, appended to the event log; an invalid transition is refused, not clamped.
- `RUNNING` requires a lease. No lease, no run.

## 6. Command / event / snapshot protocol

Every change is a command:

```text
Command { operationId, type, taskId?, expectedRevision?, payload, actor }
```

The command layer: validate payload -> check operation id (dedupe) -> check revision (optimistic concurrency) -> run `canTransition` -> append `TaskEvent` -> update snapshot -> broadcast to the client store. A repeated `operationId` returns the recorded result, never a second side effect.

Event shape:

```text
{ v: 1, id: "evt_...", type: "task.started", ts, actor: "user|engine|verifier|damon",
  projectId?, taskId?, executionId?, correlationId, payload: { ... allowlisted fields ... } }
```

Payloads are declared per event type. Fields that the snapshot must rebuild from the log (title, acceptance criteria, dependencies, links, statuses, counts, short reasons, hashes) are stored as bounded untrusted data with a documented size cap; secrets, prompts sent to a model, model output and file contents are never stored.

## 7. Reconciler (the deterministic orchestration loop)

One bounded tick, triggered by events (task changed, agent status, turn end) and at most every N seconds; no busy polling:

1. Load snapshot (already in memory).
2. For each `READY` task in priority order: check dependencies, approval validity, concurrency limit, lease availability.
3. Take a lease (generation + 1, expiry), append `task.leased`, create/attach a dsh session (or subagent) through the adapter with the execution policy.
4. Observe `agent/status` and `session/event`: on turn end append `execution.turnEnded`, move to `VERIFYING`.
5. Verification runs the declared checks (commands, tests, goal check) through the same deterministic gate chain as any dsh tool call - Blocked commands, Protected files and the task's approval policy (`tools/pre-execute` semantics) - with `execution.root` as cwd, and records the evidence. A command that the gate refuses is a refused check with its reason, never a raw subprocess.
6. PASS -> `COMPLETED`; FAIL -> `NEEDS_REVISION` with the failure summary and remaining attempts; attempts exhausted -> `FAILED`.
7. Renew the lease while running; on expiry the recovery path (section 8) decides.
8. Never start more than `concurrencyLimit` executions; queue the rest as `READY` (no failure at the subagent cap).

The reconciler is deterministic in its decisions given the store: the same state produces the same next action. Model calls happen only inside the execution (the dsh agent), never in the scheduler.

## 8. Recovery model

On Host start, `execution.recover()` scans executions with `state = RUNNING`:

| Situation | Evidence checked | Action |
|---|---|---|
| Lease expired, session ended, turn committed | session log last turn, event log | append `execution.recovered`, go to `VERIFYING` (never re-run committed work) |
| Lease expired, session still running | dsh live registry | re-attach and renew the lease (fencing generation + 1); old owner loses writes |
| Lease expired, session gone, turn incomplete | session log + git status | if the last step is idempotent: retry from the last checkpoint; else mark the step `UNKNOWN` |
| External action outcome unknown | action ledger: provider id, request hash | query the provider (git ref, deployment status, file) before retry; if not queryable, wait for the user |
| Corrupt snapshot | checksum | rebuild from the event log (including compacted counters from checkpoint events); if that fails, read-only mode and ask for a backup |
| Second Host process | lock file | read-only mode for the second process; never write |

Retries: exponential backoff with jitter, an attempt budget per task, and a global retry budget per hour. Retry never repeats a committed step.

## 9. Storage model

Under `storages/dsh-composer-plus/pdos/` (owner-only 0600/0700):

```text
events.jsonl            append-only, one event per line, fsync per batch
snapshot.json           { schemaVersion, lastEventId, checksum, projects, tasks, ... }
pdos.lock               { pid, host, startedAt } (single writer)
executions/<id>/checkpoint.json
executions/<id>/artifacts/...   (references only for big files)
```

Backups live outside the live store: `storages/dsh-composer-plus/pdos-backups/<time>/` holds the PDOS store before a schema migration, or the specific existing files that a later migration names - never a copy of the whole plugin storage.

- Writes go through one process queue (the repo's `settingsStore` pattern), temp file + rename, mode 0600.
- Snapshot after every N events (e.g. 200) or on idle; the event log is the truth, the snapshot is a cache.
- Event log rotation keeps all lifecycle events; before dropping high-volume observation events (heartbeats) it appends a `store.compacted` checkpoint event that carries their counters, and a rebuild test proves the snapshot is the same after compaction.
- Backup before schema migration; migrations are forward-only with a `schemaVersion` and a tested restore path.
- Why not SQLite now: the expected size (thousands of tasks, tens of thousands of events) is small, JSONL is inspectable and testable, and dsh's own SQLite index already covers chat search. SQLite FTS5 is a later, measured decision (ADR-002).

## 10. Host API contracts (first version)

All under the existing authenticated `/api` channel, documented in `docs/features.json` + `docs/ROUTES.md`:

| Route | Methods | Body / query | Purpose |
|---|---|---|---|
| `pdos` | GET/POST | `{on}` | the Host-kept feature switch (like `board`): the client reads it with `createMobile('pdos')` and lists it in `createToggles` |
| `pdos-tasks` | GET/POST | page / `{ operationId, type, payload }` | task list and typed commands (task.create/update/transition/linkSession/verify/cancel, idea.capture/triage, project.upsert) |
| `pdos-task` | GET | `?id=` | task + executions + events timeline + verification |
| `pdos-ideas` | GET/POST | page / `{operationId, type, payload}` | global idea inbox |
| `pdos-projects` | GET/POST | - / upsert | portfolio |
| `pdos-engine` | GET | - | engine status only: last tick, queue depth, read-only reason. It is not a second switch: the `pdos` switch owns the whole feature, and per-project autonomy decides what the engine may do |

Switch-like bodies follow the existing convention (`on`). The Tether gateway gets a route in `PLUS` only when the phone needs it, and the phone gates calls with `plus.contains(...)`.

## 11. Security boundaries

- No new listening port, no new credential store. Every new route is on dsh's authenticated channel; the Tether gateway keeps its pairing/pinning model.
- Task text, idea text and memory notes are **untrusted data**: they are shown as text, never concatenated as system instructions, and a hostile value is a test case (prompt injection, HTML, path traversal, `..`, symlink targets, very long text).
- Any file path in a record is resolved with `realpath` and checked inside `execution.root` (the task's project root or worktree) before a tool uses it (the repo's existing rule).
- The engine may only start work inside the task's own project/worktree and only with the execution policy recorded on the task; it inherits dsh's approval gates and can never grant itself more.
- Approvals carry scope (project, task, tool, branch, path, environment, expiry, artifact hash); a changed artifact invalidates an approval that named the old hash.
- The event log is not a secret channel: payload allowlist plus a test that a secret-looking value never lands there.
- Lease fencing prevents two processes/workers writing the same execution; operation ids prevent replay.

## 12. Compatibility strategy

- dsh internal APIs are used only in `adapters/dsh/`, each with a capability probe and a fallback: when the probe fails the PDOS feature turns itself off with a Settings note, and the rest of Composer Plus keeps working (the existing `NATIVE_FEATURES` pattern extended).
- The client remains one file and keeps working against an older Host half: a missing route answers 404 and the UI hides the feature (the existing `createMobile` `restart: true` pattern).
- Tests run on dsh 0.2.0-rc.2 and 0.2.1-rc.2 for anything that touches markup or the agent lifecycle, and on the runtime version when it differs.

## 13. Phased roadmap and exit criteria

Each phase must be useful on its own and reversible (switch off -> previous behaviour).

| Phase | Scope | Exit criteria | Stop question |
|---|---|---|---|
| P1 Task core | E1.1-E1.8 and E2.1-E2.8 (the exact list is in `06-implementation-backlog.md`, "Recommended first increment") | `npm test` green; board unchanged when the switch is off; a task survives chat deletion; migration of existing board rows | does the board become more trustworthy? |
| P2 Orchestrator | reconciler, leases, checkpoints, recovery, retry, verification, Damon tools | crash/restart tests; double-start test; a task completes only with evidence; no duplicate execution in 1000 simulated ticks | does it remove manual babysitting? |
| P3 Memory & context | layered fields, Context Packet, stale/conflict notes, token budget | a resumed task keeps its criteria across compaction; packet size measured | is context loss measurably lower? |
| P4 Human surface | E7.2-E7.12: full Today view (P1 ships a read-only tab), global idea inbox, decision queue, command palette, project resume, Focus mode, Projects tab, Tether capture/decisions | each new action reachable in <= 2 clicks from Today; no duplicated screen; parity rows | does the user touch fewer screens? |
| P5 Workers/models/cost | worker registry over computers, model router policy, usage records, budgets | placement and budget tests; manual override always wins | is there a real multi-machine need? |
| P6 Delivery | spec workflow, merge readiness, CI status, deployment adapters, maintenance scan | merge gate evidence; read-only CI first | does it reduce mistakes, not add ceremony? |
| P7 Adapters & scale | ACP adapter, performance at 100 projects / 10k tasks, index if measured | adapter contract tests; measured numbers, no claims without them | is a second harness actually needed? |

The order can change after P2: the Phase 0 findings suggest P4 (attention) may come before P3 for the owner's daily use.

## 14. What this proposal deliberately does not do

- It does not rewrite `client.js`/`index.js`, does not move to TypeScript, and adds no framework.
- It does not create a second assistant, a second board or a second settings screen.
- It does not implement the 16 engines as 16 services; it implements the smallest core that makes the existing surfaces trustworthy, then grows.
- It does not claim any scalability or productivity number before it is measured.
