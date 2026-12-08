# PDOS Phase 0 - Architecture decision records

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`, 2026-12-08. Status of every ADR: **Proposed** (needs the owner's decision before implementation).

## ADR-001: PDOS lives inside dsh-composer-plus as a modular monolith

**Context.** The vision is a personal development OS, but the product today is one dsh plugin with 89 feature switches (90 documented rows), a Host half, a client half and Tether. dsh already provides storage, scheduling, subagents, goals and session persistence.

**Decision.** Build PDOS inside the existing plugin, in the dsh Host process, as a set of small ESM modules under `src/pdos/` wired by `index.js`. No new app, service, port, daemon or database.

**Alternatives.** (a) A separate Node service with its own UI; (b) a separate Electron app; (c) a full rewrite as a new product.

**Advantages.** Reuses the existing auth, UI, Tether gateway, memory, board and test pipeline; one process to install and update; no new attack surface; the user keeps one app.

**Disadvantages.** The 15.5k-line Host file and the 18k-line client file keep growing; the plugin's release cadence now carries PDOS.

**Consequences.** Strict module boundaries and per-module tests are mandatory; the client grows only through clearly delimited sections; if a phase ever needs a real daemon, that is a new ADR with evidence.

**Evidence.** `01-current-state.md` sections 2-3; `package.json` (one plugin, no runtime dependencies); `03-architecture-proposal.md` section 3.

---

## ADR-002: Domain state as an append-only event log plus a snapshot (no new database)

**Context.** PDOS needs durable tasks, transitions, executions and an auditable timeline. The repo already writes owner-only JSON atomically; dsh has its own SQLite session index.

**Decision.** Store PDOS state as `events.jsonl` (append-only, one event per line) plus a materialised `snapshot.json` with `schemaVersion`, `lastEventId` and a checksum, under `storages/dsh-composer-plus/pdos/`. Single-writer lock file. SQLite FTS5 is a later option only if a measured retrieval need exists.

**Alternatives.** (a) dsh `storageDomain` backend; (b) SQLite from day one; (c) one JSON file per task.

**Advantages.** The log is the truth and the audit trail at once; trivially inspectable and backup-able; no dependency; crash recovery is "replay"; tests can feed hostile event sequences directly.

**`dsh-storage-domain` evaluation (read from its installed README).** It offers schema-validated KV domains, synchronous in-memory reads, durable ordered writes and `domain/changed` events over a JSON or SQLite backend. It does not, by itself, give an append-only history with replay, it is optional in a composition (the plugin must degrade when it is not mounted), and its records would still need our migration, backup and audit rules. It is therefore not chosen for the event log now; the snapshot could move behind it later if a second consumer needs typed domains.

**Disadvantages.** Hand-written compaction and migration; no SQL queries; a large log needs rotation.

**Consequences.** Payloads are allowlisted and versioned; checksum + rebuild path tested; `storageDomain` can become a backend later behind the same store interface if a second consumer appears.

**Evidence.** `01-current-state.md` section 3 (storage); `03-architecture-proposal.md` section 9; durable-execution sources in `00-research.md` section 5.

---

## ADR-003: Task identity is independent of the session

**Context.** Today a board card *is* a dsh chat (`board-chats.json` keyed by session id), and `assistant-tasks.json` only tracks in-flight work (cap 50). A task can need many chats, and a chat can contain several tasks.

**Decision.** `Task` gets its own stable id. `sessionIds[]` links chats to it; `Execution` links one run of one session to one task. Deleting a chat removes a link, never the task.

**Alternatives.** (a) Keep session id as the task id; (b) one task file per chat.

**Advantages.** Tasks survive model changes, restarts and chat deletion; one task can be worked on from the board, Damon, Tether or several chats; history stays coherent.

**Disadvantages.** Two identities to keep consistent during the transition; migration from existing board rows.

**Consequences.** Shadow read + dual write for the board (ADR-009); `board-chats.json` stays the source for what it owns until the switch.

**Evidence.** `01-current-state.md` section 3 (task board); `02-gap-analysis.md` R07.1.

---

## ADR-004: The deterministic core owns state; the model only proposes

**Context.** The master prompt requires that an agent's "task is done" message never changes the system state. Damon today can create chats and drive work through dsh tools, guarded by notes and approvals.

**Decision.** All PDOS writes go through typed commands validated by `src/pdos/engine/commands.mjs` (operation id, expected revision, transition table). Damon gets PDOS tools that emit commands; it never writes the store. Completion requires a verification record.

**Alternatives.** (a) Let Damon write task state directly through a free-form tool; (b) a prompt-only policy.

**Advantages.** No fabricated completion; the reason for every state is in the event log; replay and tests are possible; the model can be swapped without losing state.

**Disadvantages.** More code than a prompt rule; Damon must learn to propose instead of assert.

**Consequences.** A refused command returns a structured reason that Damon can explain to the user; guards (existing reply guards) stay for wording, not for state.

**Evidence.** `02-gap-analysis.md` R07.6, R10.2; `01-current-state.md` section 3 (Assistant guards).

---

## ADR-005: Compose dsh primitives instead of rebuilding them

**Context.** dsh already ships `dsh-storage`, `dsh-schedule`, `dsh-subagent` (in-process/ACP/SDK/Codex/Claude Code), `dsh-tool-goal`, `dsh-tool-ralph`, `dsh-tool-todo`, `dsh-session-persistence-jsonl`, `dsh-session-query-sqlite`, `dsh-atomic-write` and `dsh-authorization`.

**Decision.** Use them: subagents for dynamic agents, the schedule service for durable timed work, goal tools for goal records where they fit, session persistence/query for chat facts, atomic-write semantics for our stores. The PDOS layer adds only what they do not have: task identity, the state machine, the event log, leases, verification and the attention model.

**Alternatives.** (a) Build a separate agent runtime; (b) adopt an external orchestration framework (LangGraph, Temporal, …).

**Advantages.** No new runtime; dsh updates keep working; the repo stays dependency-free (Ponytail).

**Disadvantages.** We inherit dsh's limits (e.g. subagent cap, session-owned state) and must handle version drift.

**Consequences.** Each borrowed primitive sits behind an adapter with a capability probe; if dsh changes, only the adapter changes.

**Evidence.** `00-research.md` section 2 (package table); `03-architecture-proposal.md` section 2.

---

## ADR-006: Execution adapter boundary, dsh first

**Context.** The master prompt asks not to depend permanently on one harness. dsh-subagent already supports several child backends.

**Decision.** Define a small adapter contract (`capabilities()`, `start(execution)`, `observe()`, `cancel()`, `artifacts()`, `usage()`) in `src/pdos/adapters/`. Implement the dsh adapter first and only it. ACP and others are added only when a real need is demonstrated, with capability discovery (an unsupported feature is refused, not faked).

**Alternatives.** (a) No abstraction (dsh calls everywhere); (b) build ACP support now.

**Advantages.** One seam for tests and version drift; no speculative adapters.

**Disadvantages.** A slightly thicker layer for the first adapter.

**Consequences.** The adapter contract is tested against the dsh implementation; no second adapter without an ADR.

**Evidence.** `02-gap-analysis.md` R32.1-R32.2; `00-research.md` section 4.

---

## ADR-007: Host modularises first; the client stays one file

**Context.** dsh loads `index.js` as the Host plugin and `client.js` as one client module. There is no build step for the client today: `package.json` exports `./client` directly to `client.js`. dsh-client-modules can share or externalise modules, but splitting the client would first require a build decision.

**Decision.** Split PDOS Host code into `src/pdos/**` imported by `index.js`. Keep `client.js` a single file; add PDOS UI as delimited sections (like the existing feature sections) and only reuse existing slots. Do not introduce a bundler for the client in the first phases.

**Alternatives.** (a) Introduce a bundler for both halves; (b) keep both monoliths.

**Advantages.** Testable Host modules now; no build-tool risk in the UI; the client load contract stays exactly as dsh expects.

**Disadvantages.** The client file keeps growing (mitigated by section discipline and the feature switch pattern).

**Consequences.** Revisit with an ADR if client sections pass a documented size or coupling threshold.

**Evidence.** `01-current-state.md` section 4; repo AGENTS.md rules 1 and 5.

---

## ADR-008: No new network surface

**Context.** PDOS could be tempted to open its own port or daemon for workers, webhooks or remote execution.

**Decision.** All PDOS routes live on dsh's existing authenticated `/api` channel. The phone reaches them through the existing Tether gateway and its allowlists. Remote computers reuse the existing computers service. No new listener, no new credential store.

**Alternatives.** (a) A dedicated local HTTP server for workers; (b) a webhook receiver for CI.

**Advantages.** Security review stays in one place; no new pairing or TLS story; the existing threat model applies.

**Disadvantages.** Some integrations (CI webhooks) need another mechanism later.

**Consequences.** A future webhook or worker listener needs its own ADR, threat model and tests.

**Evidence.** Tether map (`01-current-state.md` section 5); `02-gap-analysis.md` R14.3, R35.

---

## ADR-009: Shadow read and dual write for the board transition

**Context.** The board is used daily and must not break. PDOS changes the meaning of a card from "chat" to "task linked to chats".

**Decision.** Phase 1: PDOS reads board rows (shadow), creates task records for new rows, and writes only the new fields; `board-chats.json` stays the owner of its existing fields. A switch turns PDOS off and the board behaves exactly as today. After the PDOS tests and a review period, one later ADR may flip the owner of each field. No destructive migration: existing files are copied, never moved.

**Alternatives.** (a) Big-bang switch; (b) never integrate.

**Advantages.** Reversible, testable with real use, no data loss, honest rollback.

**Disadvantages.** Temporary duplication (documented per field).

**Consequences.** A field-ownership table in `07-migration-rollback.md`; a test proves the board is byte-identical when the switch is off.

**Evidence.** `01-current-state.md` section 3 (task board); `07-migration-rollback.md`.

---

## ADR-010: Evidence-based verification is a first-class record

**Context.** Goal Check exists, and the repo's own test discipline is strong, but the board's "done" is just "chat finished". The master prompt forbids accepting an agent's claim.

**Decision.** A `Verification` record stores named checks with command, exit code, artifact hash, time and result; `COMPLETED` requires it. A reviewer must differ from the coder role when a review check is claimed. A manual close by the user is stored separately from the machine result.

**Alternatives.** (a) Trust the agent's summary; (b) only run the repo test suite.

**Advantages.** The board becomes trustworthy; the timeline shows why; verification is testable and auditable.

**Disadvantages.** Verification costs time and tokens; some tasks need manual checks.

**Consequences.** Checks are declared per task (risk-based, not all checks for every task); expensive checks are opt-in; a failed check is shown, never hidden.

**Evidence.** `02-gap-analysis.md` R23.1-R23.3, R07.6.
