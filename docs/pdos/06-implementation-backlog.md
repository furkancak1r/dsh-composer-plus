# PDOS Phase 0 - Implementation backlog

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`. Every task is small enough for one chat step, has an acceptance criterion and a way to check it. Sizes: S (hours), M (a day or two), L (a week class). Priority: P0 blocks the phase, P1 high value, P2 later, P3 optional.

Phase 0 (this branch) is done when these documents and the `IMPLEMENTATION_PLAN.md` checkpoint exist and are reviewed: `00-research`, `01-current-state`, `02-gap-analysis`, `03-architecture-proposal`, `04-adrs`, `05-ux-proposal`, `06-backlog`, `07-migration-rollback`, `08-validation-plan`.

## Registration rule (every epic that adds a user-visible feature)

AGENTS.md rules 1-4 and 8 apply to each new feature, not only to the first increment: a `FEATURES` id with its switch and complete disposal (and `OFF_BY_DEFAULT` when it runs work without a click), a Settings screenshot, `en`+`zh` texts in `client.js` plus all 11 `locales/<id>.json` and `npm run build:locales`, a `docs/features.json` row (13 languages), `npm run build:readme`, and a Tether parity row (or the reason a phone does not need it). A task table below lists the specific ids and routes for its epic; the rule is not repeated in every row.

## Recommended first increment (P1 Task core, after the owner approves the ADRs)

Scope: E1.1-E1.8 and E2.1-E2.8 (this includes E2.3's routes: `pdos` GET/POST `{on}`, `pdos-tasks` GET/POST and `pdos-task` GET - five method rows - and E2.5 Today read-only). Roughly one focused branch. Exit: the board works exactly as before with the switch off; with it on, a task has its own id, survives chat deletion, has a recorded state machine and a timeline; `npm test` green; docs and Tether parity rows added; a separate review has no P0/P1.

## E1. Foundation and storage

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E1.1 | `src/pdos/` scaffolding, module boundaries, one test file per module | - | index.js imports `registerPdos(ctx)`; no client.js reference from src; `src/` is added to `files` in package.json and `npm pack --dry-run` lists every imported module | `npm test` with a stub module + pack dry-run | low | P0 | S |
| E1.2 | Domain records and validation (`records.mjs`) | E1.1 | each record accepts a minimal valid shape and refuses bad ids/types; optional fields ignored when absent | unit test with valid/invalid fixtures | low | P0 | S |
| E1.3 | State machine table + `canTransition` | E1.2 | every allowed edge and a sample of refused edges tested; COMPLETED only with PASS evidence | table-driven unit test | low | P0 | S |
| E1.4 | DAG utilities: cycle check, ready set, waves, critical path | E1.2 | a cycle is refused, waves group independent tasks, a diamond graph is correct | unit + property test on random DAGs | medium | P0 | M |
| E1.5 | Event log store: append, single-writer lock, checksum, bounded rotation | E1.2 | two writers -> second is read-only; a torn last line is dropped on read; checksum mismatch is detected | unit test with a second process and a corrupted line | medium | P0 | M |
| E1.6 | Snapshot store: materialise, replay, rebuild from log | E1.5 | rebuilding from the log equals the snapshot for the same events; a rebuild from an empty snapshot works; a rebuild after a `store.compacted` checkpoint gives the same counters | round-trip test | medium | P0 | M |
| E1.7 | Schema version, forward migration, backup before migration, restore test | E1.6 | a v1 store migrates to v2 and a backup restores byte-identical | migration fixture + restore test | medium | P0 | M |
| E1.8 | Command layer: operation id dedupe, expected revision, refusal reasons | E1.3-E1.6 | the same operation id twice makes one event; a stale revision is refused with a reason | unit test | medium | P0 | M |
| E1.9 | Store health: checksum, lock info, read-only mode surfaced | E1.5-E1.7 | a corrupt store gives a readable read-only state, never a crash | fault injection test | low | P1 | S |

## E2. Task identity and board integration

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E2.1 | Shadow read of `board-chats.json` into task records (idempotent) | E1.8 | running twice creates no duplicate; prompt/tags/hidden mapped | unit test with a fixture board file | medium | P0 | M |
| E2.2 | Dual write: new board chat also creates/updates its task | E2.1 | board behaviour unchanged; task exists and links the session | integration test through the board route | medium | P0 | M |
| E2.3 | Host routes `pdos` GET/POST `{on}`, `pdos-tasks` GET/POST, `pdos-task` GET (five method rows) | E1.8 | documented bodies, validation, 400 on bad command, 404 on unknown id | route test with fake dsh | low | P0 | M |
| E2.4 | Task detail sheet (client): header, criteria, next action, chats, events, evidence | E2.3 | opens from a board card, Esc closes and restores focus to the card; J/K moves between rows; every status has a word and a screen-reader name, never colour only; reduced motion respected; board scroll restored | client test + browser test | medium | P0 | M |
| E2.5 | Today tab (read-only): needs you, changed, focus, capture box | E2.4 | groups correct from fixtures; no fake progress; empty state; J/K and Enter work; no colour-only status; reduced motion respected | client + browser test | medium | P1 | M |
| E2.6 | Feature switch `pdos` (Host-kept, off by default) with complete disposal | E2.2 | the Host keeps the switch (`pdos` GET/POST `{on}`, stored owner-only), the client uses `createMobile('pdos')` and has a `createToggles` entry; `pdos` is in `OFF_BY_DEFAULT` as the client fallback; the toggles test proves the default is off and that switching off removes every route, listener, slot and style it added | `toggles.test.mjs` extension | medium | P0 | S |
| E2.7 | Docs: `docs/features.json` row (13 languages), `docs/ROUTES.md`, screenshot, Tether parity row, `npm run build:readme`, `npm run build:locales` | E2.5 | `build-docs --check` and `build-locales --check` pass; shots test passes | `npm test` docs tests | low | P0 | S |
| E2.8 | Field ownership table + test that the board is unchanged when the switch is off | E2.6 | the old board output equals main's for the same input | comparison test | medium | P0 | S |

## E3. Deterministic orchestrator

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E3.1 | Lease model with fencing generation on every write | E1.8 | an old generation write is refused after a new lease | unit test with two simulated owners | high | P0 | M |
| E3.2 | Reconciler tick: bounded, deterministic, event + interval triggered | E3.1 | same state -> same action; a tick never starts more than the limit; an expired approval never starts an execution (the task returns to WAITING_APPROVAL with a reason); the GET `pdos-engine` status route is registered and documented | property test over random states | high | P0 | M |
| E3.3 | dsh execution adapter: start a session/subagent for a task policy | E3.2 | starts once per lease; records session id; refuses if a session is already attached; a path outside `execution.root` is refused (symlink, `..` and absolute tests) | integration test with fake sessionController | high | P0 | L |
| E3.13 | One worktree/workspace per execution; concurrent executions of one project do not share a working copy | E3.3 | two executions get different roots; a file written by one is not visible in the other; the root is recorded | integration test | high | P1 | M |
| E3.4 | Observe `agent/status` and turn end -> VERIFYING | E3.3 | a turn end moves exactly one execution; a second event does nothing | event-sequence test | medium | P0 | M |
| E3.5 | Checkpoint writer (step, last event, git head, budget, error) | E3.4 | every committed step has a checkpoint | unit test | medium | P0 | S |
| E3.6 | Startup recovery matrix (see `03-architecture-proposal.md` section 8) | E3.5 | each row has a test: re-attach, verify, retry, UNKNOWN, corrupt, second process | table-driven crash tests | high | P0 | L |
| E3.7 | Retry policy: backoff + jitter + attempt and hourly budget | E3.6 | no infinite retry; budget exhaustion is a visible failure reason | unit test with a fake clock | medium | P0 | M |
| E3.8 | Concurrency limit + queue for the subagent cap | E3.2 | the N+1th task waits as READY, no error, no limit note needed | unit test | medium | P0 | S |
| E3.9 | Cancellation propagation (user cancel -> session cancel -> task CANCELLED) | E3.3 | no orphan session; reason recorded | integration test | medium | P0 | M |
| E3.10 | Operation ledger for external actions (git push, deploy): id, request hash, status, provider id, receipt | E3.5 | a repeat with the same id is a no-op; same id with different input is refused | unit test | high | P1 | M |
| E3.11 | UNKNOWN reconciliation path (query before retry) | E3.10 | an unknown action waits for a verified query; never retried blindly | fault injection test | high | P1 | M |
| E3.12 | Crash-point test suite (kill between every step boundary) | E3.6 | every kill point recovers to a consistent state with no duplicate side effect | scripted fault injection | high | P0 | L |

## E4. Verification engine

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E4.1 | Verification record model + storage in the event log | E1.2 | a record with checks, result and time round-trips | unit test | low | P0 | S |
| E4.2 | Command check runner: cwd inside the project, timeout, captured exit code, bounded output, same gate chain as dsh tools | E4.1 | a failing command is FAIL with its tail; a timeout is FAIL (timeout), not a hang; a Blocked-commands or Protected-files refusal is a refused check with its reason (test) | unit test with a temp repo | high | P0 | M |
| E4.3 | Goal Check as one check kind | E4.2 | the existing goal-check result becomes a named check | integration test | medium | P1 | S |
| E4.4 | Artifact hash (diff, test output, file) | E4.2 | the same input gives the same hash; a changed artifact invalidates a named approval | unit test | medium | P1 | S |
| E4.5 | Reviewer role must differ from the coder for a review check | E4.1 | a self-review is refused at the merge gate | unit test | low | P2 | S |
| E4.6 | Manual close is stored apart from the machine result | E4.1 | a user close shows "closed by user, verification FAIL" honestly | unit test | low | P1 | S |
| E4.7 | Evidence UI in the task sheet (check, result, output tail, time) | E2.4, E4.1 | each check is visible with its result; a failure is never hidden | client + browser test | medium | P1 | M |

## E5. Damon integration

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E5.1 | PDOS tools for Damon (`task_create`, `task_update`, `task_ask`, `idea_capture`, `project_list`) as typed commands | E2.3 | a refused command returns a structured reason; no tool writes the store directly | host test with a fake assistant tool registry | medium | P1 | M |
| E5.2 | Assistant prompt section: propose, never assert; how to read refusals | E5.1 | a prompt fixture contains the rules; the section is only for the assistant agent | unit test | low | P1 | S |
| E5.3 | Proposal queue: Damon proposes, the user accepts in the board | E5.1 | a proposal changes nothing before the accept | integration test | medium | P1 | M |
| E5.4 | Guard test: an agent reply "done" cannot complete a task | E5.1 | the task stays RUNNING/VERIFYING without evidence | regression test | low | P0 | S |

## E6. Memory and context

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E6.1 | Note metadata: layer, source, confidence, validFrom, verifiedAt (backward compatible) | E2.3 | old notes still load; new fields round-trip | unit test with old and new fixtures | medium | P1 | M |
| E6.2 | Context Packet builder with a token budget and source refs | E6.1 | a packet contains task, goal, criteria, relevant files/memory, risks, budget; over-budget drops lowest rank; after a long-task compaction the criteria and security rules are still in the packet (test) | unit test with a fake memory | medium | P1 | M |
| E6.3 | Stale/conflict notes: flag, never silently merge; ask the user | E6.1 | a conflict is visible in the task sheet and the review prompt | unit test | medium | P1 | M |
| E6.4 | Prompt-injection resistance: a note with instructions is data | E6.2 | a hostile note cannot trigger a tool; the test proves it | security test | high | P0 | M |
| E6.5 | Retrieval measurement, then an FTS5 decision | E6.2 | a measured number (search time at N notes) decides yes/no | benchmark script | medium | P3 | M |

## E7. Attention and human surface

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E7.1 | `AttentionItem` model + ranker shared by the panel and the board | E2.5 | one ranking function; a live-system item first, then approvals, then questions | unit test with fixtures | medium | P1 | M |
| E7.2 | Today full view (needs you, changed, focus, capture, portfolio line) | E7.1 | each group from real data; no group when empty; J/K navigation, Esc restores focus, screen-reader names, no colour-only status, reduced motion | client + browser test | medium | P1 | M |
| E7.3 | Global idea inbox store + routes | E2.3 | an idea without a project is valid; Later and history still work | host + client test | medium | P1 | M |
| E7.4 | Idea triage UI: classify, link, dedupe, accept as task, defer, archive | E7.3 | each action one click; a duplicate is proposed, not merged silently | client + browser test | medium | P1 | M |
| E7.5 | Decision queue aggregation (existing decisions + pending questions) | E7.1 | the existing dialog shows the queue; approvals stay dsh's own | client test | medium | P1 | M |
| E7.6 | Action registry + command palette overlay (10 actions, fuzzy, no LLM) | E2.5 | every action runs the same code as its button; search is local | client test + browser test | medium | P2 | M |
| E7.7 | Project resume card (last place, done, changes, decisions, problems, next step) | E2.5, E7.1 | built from events + git + open decisions; no chat re-reading | unit test with a fixture project | medium | P2 | M |
| E7.8 | Focus mode (mute non-critical, keep everything) | E7.2 | nothing is lost while muted; a summary shows afterwards | client test | low | P2 | S |
| E7.9 | Tether: persisted outbox + idea capture route | E7.3 | offline capture survives app restart and syncs once | gateway + Swift test | high | P1 | L |
| E7.10 | Tether: decision actions on a card | E7.5 | the answer goes as the user's message; a stale decision is refused by expiry | gateway + Swift test | high | P1 | M |
| E7.11 | Tether parity rows and strings for the new surfaces | E7.9-E7.10 | `tether-parity` and `tether-strings` pass | `npm test` | low | P1 | S |
| E7.12 | Projects tab + `pdos-projects` route (list/upsert), project detail with resume card | E7.7 | the portfolio line and the project detail read the same records; a project without tasks is valid | client + browser test | medium | P2 | M |

## E8. Workers, models, cost

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E8.1 | Worker registry over the existing computers service (capabilities, health, last seen) | E3.3 | the local Host is worker 0; a remote computer has a capability record | host test | medium | P2 | M |
| E8.2 | Placement function with explicit inputs + manual override | E8.1 | every input is recorded in the event; an override always wins | unit test | medium | P2 | M |
| E8.3 | Model router policy + outcome history (success, cost, latency per model) | E4.1 | a simple task is not sent to an expensive model by default; the user can pin a model | unit test | medium | P2 | M |
| E8.4 | Privacy-aware routing: a private task never goes to a cloud model silently | E8.3 | refused or asks; security test mandatory | security test | high | P2 | S |
| E8.5 | Usage recorder + budgets (task/project/day) with a warn/stop policy | E3.5 | tokens from the session events; a budget hit is a visible WAITING_RESOURCE | unit test | medium | P2 | M |
| E8.6 | Global/project/worker concurrency limits | E3.8 | each limit enforced; the reason is recorded | unit test | low | P2 | S |

## E9. Delivery and lifecycle

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E9.1 | Spec records with EARS criteria, versions, traceability to tasks/tests | E1.2 | a scope change is a new version; the links survive | unit test | medium | P2 | M |
| E9.2 | Workflow JSON model + sequential/parallel steps, approval gates, retries | E3.2 | a workflow runs and stops at its gate; versioned | unit test | high | P2 | L |
| E9.3 | Merge readiness: a computed checklist with evidence | E4.1, E9.1 | each item has evidence or is shown as missing; never auto-merges | unit test | medium | P2 | M |
| E9.4 | Read-only CI status for linked repositories (GitHub first) | E3.3 | read-only token use; a failure becomes a task finding | host test with a fake API | medium | P2 | M |
| E9.5 | Deployment adapter interface + one read-only adapter | E9.4 | capabilities advertised; an unsupported action is refused | unit test | high | P3 | M |
| E9.6 | Maintenance scan (CI, issues, deps, stale worktrees, docs) -> findings as tasks, only after opt-in | E9.4 | no automatic code change; a finding has a source and a reason | host test | medium | P2 | M |

## E10. Adapters, scale, observability

| ID | Task | Depends | Acceptance | Verify | Risk | Prio | Size |
|---|---|---|---|---|---|---|---|
| E10.1 | ACP execution adapter through the existing dsh ACP support | E3.3 | a task runs on an ACP agent; capabilities are honest | contract test | high | P3 | L |
| E10.2 | Adapter capability tests shared by both adapters | E10.1 | the same contract suite runs for dsh and ACP | unit test | medium | P3 | M |
| E10.3 | Scale benchmark: 100 projects, 10k tasks, 100k events (load, query, memory) | E1.6 | measured numbers are recorded; no claim without them | benchmark script | medium | P2 | M |
| E10.4 | Index decision from the benchmark (SQLite FTS5 only if needed) | E10.3 | a written decision with the measured numbers | benchmark report | medium | P3 | M |
| E10.5 | Structured diagnostics: engine health, last tick, queue depth, per-task reason | E3.2 | a health view explains why nothing runs | unit test | low | P2 | S |
| E10.6 | Productivity metrics baseline (interventions per task, time to resume, waiting time) | E7.2 | captured from the event log, never guessed | report from a real use week | low | P2 | S |
| E10.7 | Capability probe test: a missing dsh feature turns PDOS off with a Settings note and the rest of Composer Plus keeps working | E3.3 | the simulated old dsh runs every other feature test green | compatibility test | high | P1 | M |
