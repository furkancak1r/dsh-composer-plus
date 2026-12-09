# PDOS Phase 0 - Feature gap analysis

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`, 2026-12-08.

Status vocabulary (from the master prompt): `IMPLEMENTED`, `PARTIALLY_IMPLEMENTED`, `NOT_IMPLEMENTED`, `NOT_APPLICABLE`, `UNVERIFIED`.

How to read it: a requirement is marked PARTIAL only when the source code shows a working part. "Evidence" points to the file and section of `01-current-state.md` or to a route/feature name. "Proposal" is the smallest step that closes the gap, not a wish list.

Summary of the 83 requirement rows below: **5 IMPLEMENTED, 53 PARTIALLY_IMPLEMENTED, 24 NOT_IMPLEMENTED, 1 UNVERIFIED.** The three NOT_APPLICABLE items (R45, R47, R49/R50) are process instructions of the master prompt, not product capabilities, so they have no row. No requirement is marked IMPLEMENTED unless the code and its tests were read.

## D1. Platform, compatibility, harness independence (§5, §32, §39)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R05.1 | Modular monolith, local-first, Node.js, no heavy infra | PARTIAL | one Cordis plugin, no runtime deps; but one 15.5k-line Host file and one 18k-line Client file | no internal module boundaries | Host modules under `src/pdos/` imported by `index.js`; client stays one built file | P1 |
| R32.1 | Harness-independent execution adapter interface (`getCapabilities`, `createExecution`, …) | PARTIAL | `dsh-subagent` already supports in-process, ACP, SDK, Codex and Claude Code children | no PDOS adapter contract; no capability discovery | define a thin `ExecutionAdapter` contract over dsh-subagent providers; dsh first | P2 |
| R32.2 | Do not fake unsupported adapter capabilities | NOT_IMPLEMENTED | - | - | capabilities object per adapter, tested | P2 |
| R39.1 | Keep compatibility with current dsh versions; isolate internal API use | PARTIAL | `NATIVE_FEATURES` detection, version checks, `ponytail:` notes, tests on 0.2.0-rc.2 / 0.2.1-rc.2 per AGENTS.md | internal DOM/API dependencies are spread over client.js | keep, and put each new dsh dependency in one adapter module with a compatibility test | P0 |

## D2. Persistent work model: task, goal, dependency, spec (§7, §8, §9)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R07.1 | A task has an identity independent of chats; many chats per task; chat deletion does not delete it | PARTIAL | board card *is* a dsh session id (`board-chats.json`); `assistant-tasks.json` in-flight only, cap 50 | no task object, no multi-session link | `Task` record with its own id and `sessionIds[]`; board rows link to it | P0 |
| R07.2 | Optional hierarchy Portfolio > Vision > Project > Goal > Milestone > Task > Subtask > Execution | NOT_IMPLEMENTED | projects are folders/memory scopes; dsh has goals per session | no portfolio, milestone, subtask, execution objects | minimal core: Project, Goal, Task (parentId), Execution; portfolio/vision/milestone optional fields | P1 |
| R07.3 | Rich task fields (requirements, acceptance criteria, budgets, evidence, git refs, policies…) | PARTIAL | board stores `prompt/tags/at/hidden`; dsh stores session model/status | most fields missing | typed record with required minimal fields; optional fields added per phase | P0 |
| R07.4 | Explicit state machine (IDEA … ARCHIVED) with validated transitions | NOT_IMPLEMENTED | board columns are derived from dsh live state (doing/review/done) | no persisted status, no transition table | transition table + `canTransition()` + event on every transition | P0 |
| R07.5 | Every state transition is verifiable and recorded | NOT_IMPLEMENTED | dsh session log only | no domain event log | append-only `TaskEvent` log (see R33) | P0 |
| R07.6 | A task is COMPLETED only with verification, not because the agent chat ended | PARTIAL | Goal Check exists; board "done" = chat finished | board conflates chat end with task completion | `VERIFYING` state and a verification record before `COMPLETED` | P0 |
| R07.7 | Goal Check integrated into task verification | PARTIAL | `goal-check` route/feature | not linked to tasks | verification step calls the existing Goal Check | P1 |
| R08.1 | Goal -> structured spec (purpose, scope, requirements, acceptance, risks, cost…) | NOT_IMPLEMENTED | `IMPLEMENTATION_PLAN.md` is a human convention; dsh goals are session-level | no spec object, no traceability | `Spec` per goal with size-based depth (direct / short plan / full spec), EARS-style acceptance criteria | P1 |
| R08.2 | Traceability requirement -> tasks/tests/branches/docs; versioned scope changes | NOT_IMPLEMENTED | - | - | requirement ids in task records + `specVersion` | P1 |
| R09.1 | Dependency DAG: cycles blocked, ready tasks, parallel waves, critical path | NOT_IMPLEMENTED | `plannedSteps` is a model-written plan, not a user DAG | no dependencies | `dependsOn[]` + cycle check + ready computation + wave grouping | P0 |

## D3. Orchestration, recovery, agents, models, resources (§10-§14)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R10.1 | Deterministic orchestration: scheduling, lifecycle, concurrency, retry, checkpoints, cancellation | PARTIAL | resume/outage/continue/rollback are deterministic Host code; dsh scheduler runs tools | no PDOS scheduler loop; no retry budget; no checkpoint object | `Reconciler` loop (event + interval) over the task store; explicit run ids and idempotency keys | P0 |
| R10.2 | LLM proposes, deterministic state transitions; agent's "done" is not enough | PARTIAL | Damon guard notes; board tags are model calls only | Damon can still drive chats directly; no typed command path | PDOS tools are the only write path (`task_*` tools validate commands) | P0 |
| R10.3 | No duplicate side effects on repeated commands | PARTIAL | settingsStore serialises writes; queue/busy sets | no operation ids for task commands | `operationId` on every command, dedupe by id | P1 |
| R11.1 | Survive app/computer crash, network loss, provider outage, context limit, agent crash, worker loss, unknown outcome | PARTIAL | Resume after restart, outage resume, Continue, rollback/redo, session persistence | no checkpoint/journal per task; no UNKNOWN reconciliation; no lease | `Execution` record + checkpoint (git sha, step, artifacts, budgets, error), recovery on startup | P0 |
| R11.2 | Never guess a crashed external result; UNKNOWN + reconciliation | NOT_IMPLEMENTED | - | - | action ledger with PREPARED/IN_FLIGHT/SUCCEEDED/UNKNOWN + provider id + receipt | P1 |
| R11.3 | Retry with backoff, jitter, budget, no infinite loops | PARTIAL | progress guard (3 identical results), outage caps | no general retry policy | retry policy per task with attempt budget and backoff | P1 |
| R12.1 | Dynamic agent roles, one agent per needed skill, not all roles per task | PARTIAL | dsh subagent presets; Damon delegation; `assistant-subagent-models` | no role catalogue or assignment policy | role presets as adapter config; assignment recorded per execution | P2 |
| R12.2 | Per-agent context/model/tools/permissions/budgets | PARTIAL | dsh agent presets, model selection, tool scoping | not per PDOS task | execution policy fields (model, tools, budget) | P2 |
| R12.3 | Structured short messages, send/delivery tracked, no agent chatter loops | PARTIAL | Damon subagent result lines translated; progress guard | no mailbox/message record | keep dsh subagent messaging; record only request/result refs | P2 |
| R12.4 | Queue at subagent cap instead of failing | PARTIAL | dsh enforces the cap; Damon gets a limit note | no PDOS queue | scheduler respects a concurrency limit and waits | P1 |
| R13.1 | Intelligent model router (complexity, reliability, cost, availability, privacy, past success) | PARTIAL | per-feature model settings (predict, complete, board tags), dsh default model | no routing policy or outcome history | policy object per project + recorded task outcome; manual override always wins | P2 |
| R13.2 | No silent sensitive-data move from local to cloud model | PARTIAL | Privacy Shield blocks PII/images to the cloud; model choice is manual | router does not know data sensitivity | router refuses a cloud model for marked-private tasks; test | P1 |
| R14.1 | Multi-computer resource manager: worker registry, capabilities, heartbeat, limits | PARTIAL | Remote computers feature (gateway `mode: 'computer'`, `computers.json`, port 19392) shows and drives other computers | no registry of capabilities/health, no task dispatch, no leases | extend the existing computers service with a capability/health record; lease per execution | P2 |
| R14.2 | Decide placement by OS, tools, RAM, load, model access, data sensitivity, cost | NOT_IMPLEMENTED | - | - | placement function with explicit inputs; manual override | P3 |
| R14.3 | Pairing, encrypted comms, revocable authorization, fencing | PARTIAL | Tether gateway: pinning, one-time code + approval, hashed token, allowlists; computer door separate | no fencing token / lease for tasks | lease + fencing token in the execution record | P1 |
| R14.4 | Respect user load (games, render), global/project/worker concurrency limits | NOT_IMPLEMENTED | - | - | concurrency limits + a "busy" heuristic; off by default | P3 |

## D4. Memory and context (§15, §16)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R15.1 | Layered memory (working, episodic, semantic, procedural, decision, personal, relationship) | PARTIAL | project/global memory, history (50/scope), journal.jsonl, source links, per-chat switch, stale check | no layer field, no decision/relationship records, no confidence/validity | add `layer`, `source`, `confidence`, `validFrom/verifiedAt` to the note metadata; map existing notes to layers | P1 |
| R15.2 | Notes are viewable, editable, removable by the user | IMPLEMENTED | memory editor with preview/apply, history restore, export, copy | - | keep | - |
| R15.3 | Detect wrong/outdated memory, no silent merge of contradictions | PARTIAL | `memory-stale` checks paths/scripts/branches; review prompt updates notes | no contradiction detection or confidence | stale + conflict flag in review; ask the user when sources disagree | P1 |
| R15.4 | Resist memory poisoning and prompt injection; memory text is not an instruction | PARTIAL | memory section is data in the prompt; Privacy Shield masks egress | no explicit test of injected instructions from a note | mark note text as data, test a hostile note, refuse tool-like content | P1 |
| R15.5 | Keep Obsidian/Markdown support | IMPLEMENTED | memory folder can be an Obsidian vault, human-readable Markdown | - | keep | - |
| R15.6 | Optional FTS5/embeddings, no mandatory vector DB | NOT_IMPLEMENTED | only linear scan per scope | no retrieval ranking | measure first; SQLite FTS5 if a measured need exists | P3 |
| R16.1 | Context Packet per agent (task, goal, criteria, files, memory, decisions, deps, risks, budget) | PARTIAL | context breakdown, handoff/continue-in-new-chat, memory section, planned steps | no packet object, no budgeted assembly | `buildContextPacket(task)` as a pure function with a token budget and source refs | P1 |
| R16.2 | Context isolation between projects and handoff before overflow | PARTIAL | per-project memory, handoff chat, continue in new chat, compaction | no automatic handoff; project switch can mix chats | packet contains only the task's project; warn before overflow | P2 |
| R16.3 | Compaction keeps acceptance criteria, security rules, approvals | UNVERIFIED | dsh `/compact` is dsh's own; our memory survives | not measured | test a long task with compaction and assert the packet keeps criteria | P2 |

## D5. Capture, portfolio, lifecycle (§17, §18, §19)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R17.1 | Global idea inbox, zero-friction capture from Damon, shortcut, desktop, Tether, board, project | PARTIAL | feature-ideas deck inside one chat; `later.json` per project; history | no global inbox, no capture outside a chat, no triage | global `ideas.json` + capture command + Tether route; triage states | P1 |
| R17.2 | Ideas as text/voice/image/file/link/note | PARTIAL | deck saves text titles/summaries | no attachments, no global store | text first; attachments reuse dsh attachments | P2 |
| R17.3 | Damon classifies, links, dedupes, researches, converts, never auto-starts | PARTIAL | suggest + history avoids repeats; accept starts a chat | no dedupe across sources, no research stage | classification field + similarity check before accept | P2 |
| R18.1 | Project is not just a folder: multiple repos, services, environments, components | PARTIAL | project = dsh workspace folder; memory per project; project status | no project entity, no multi-repo link | `Project` record keyed by id with `roots[]`, status, links to tasks/goals | P1 |
| R18.2 | Portfolio views, cross-project dependencies | NOT_IMPLEMENTED | - | - | portfolio list from project records; dependency edges across projects | P2 |
| R19.1 | End-to-end lifecycle (idea → release → maintenance) per project type | PARTIAL | lifecycle stages exist as separate features (ideas, branches, changes, CI not) | no stage field, no guidance | `stage` on the project + suggested next step | P2 |

## D6. Attention, autonomy, approvals (§20, §21)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R20.1 | One attention model across status panel, decisions, approvals, board, waiting chats | PARTIAL | all five exist but as separate surfaces; decision dialog, approval card, reply cards, board, next-waiting | no shared ranking or dedupe | one `AttentionItem` shape + ranking used by all surfaces | P1 |
| R20.2 | Each decision shows project, why, change, options, risk, reversibility, cost of delay, blocked tasks, evidence | PARTIAL | decision dialog shows options, recommended, another answer; approval card shows the sentences | most fields missing | add the fields to the decision record (optional, shown when known) | P2 |
| R20.3 | Low-risk reversible actions per policy; high-risk explicit approval; no weakening of existing gates | PARTIAL | grants TTL, protected files, blocked commands, Auto review | no autonomy levels | policy object, default deny, test that it never exceeds existing gates | P1 |
| R20.4 | Batch review, defer, focus mode, grouped notifications | PARTIAL | Later in the panel, notification batching rules, Tether push hours | no focus mode, no batch review | group items and add a focus toggle that mutes non-critical | P2 |
| R21.1 | Autonomy levels 0-5 per project/task | NOT_IMPLEMENTED | - | - | enum on project + task; engine enforces it | P1 |
| R21.2 | Approvals bounded by tool, args, project, branch, path, env, risk, scope, expiry, artifact sha | PARTIAL | grants are per chat+tool with TTL; approvals are dsh's own | no scope fields | extend the grant record with scope fields (backward compatible) | P1 |

## D7. Git, verification, delivery, maintenance (§22-§25)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R22.1 | Branch/worktree per task; no agent overwrites another's work | PARTIAL | Branch per chat, worktree chats, branch tree, changes panel, rollback | no file ownership or task branch binding | task records `gitBranch`/`gitWorktree`; scheduler assigns one worktree per execution | P1 |
| R22.2 | Merge preconditions (branch current, conflicts, criteria, tests, security, review, docs, approval, CI) | PARTIAL | hand merge process in IMPLEMENTATION_PLAN; CI runs npm test; branch tree shows merged/waiting | not automated, no merge queue | `mergeReady(task)` computing evidence; merge queue later | P2 |
| R22.3 | Rollback separates Git changes from external effects | PARTIAL | turn rollback restores files; README states external effects are not undone | - | state it in the task UI; record external actions separately | P1 |
| R23.1 | Verification evidence per task (diff, unit/integration/e2e, build, lint, types, security, screenshot, perf, CI, artifact hash) | PARTIAL | Goal Check; repo's own 180-command test chain; changes panel; browser tests | no evidence model per task | `Verification` record with named checks, command, exit code, artifact hash, time | P0 |
| R23.2 | Reviewer independent from the coder; LLM review is not a test | PARTIAL | repo practice uses separate review subagents | not enforced by the system | record `agentRole` and refuse self-review for a task's merge gate | P2 |
| R23.3 | Definition of Done; manual close is a separate outcome from verification | NOT_IMPLEMENTED | - | - | `verificationResult` and `closedBy` as separate fields | P1 |
| R24.1 | Central CI/CD and deployment tracking with adapters | NOT_IMPLEMENTED | only this repo's GitHub workflows; no deployment feature | - | start read-only: GitHub Actions status for linked repos; deployment adapters later | P3 |
| R25.1 | Proactive maintenance findings (CI, build, issues, PRs, deps, security, stale branches/worktrees, docs, debt) | PARTIAL | session doctor, update check, memory stale, startup cleanup of old rollback stores | nothing for CI/issues/deps/docs | a maintenance scan that writes findings as tasks (only after opt-in) | P2 |

## D8. Human productivity and UI/UX (§26-§31)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R26.1 | Today view: goals, projects, decisions, done, blocked, ideas, risks | PARTIAL | Assistant status panel groups (approval, problem, for you, running, done, decisions, summary, projects) | lives inside the Damon chat, not global | a Today section in the board page (existing full page) fed by the same data | P1 |
| R26.2 | Project Resume (where I left, done, changes, decisions, problems, next step) | PARTIAL | handoff, continue, project detail, memory | no resume summary | compute from task events + git + open decisions | P2 |
| R26.3 | WIP limits, resource warnings, no silent goal change | NOT_IMPLEMENTED | - | - | advisory WIP count; never rewrites a goal | P3 |
| R27.1 | Macro/mezo/mikro navigation | NOT_IMPLEMENTED | no app shell; 84 slots into dsh's chrome | no navigation concept | do not build a second app; add Today/Project/Task drill-down inside the two existing full pages | P1 |
| R28.1 | Today dashboard with the recommended order and no fake progress | PARTIAL | status panel is the closest surface | not global, mixed with assistant chat | reuse `AttentionItem` ranking in the board page | P1 |
| R29.1 | Global command palette with local fuzzy search, no LLM per search | NOT_IMPLEMENTED | only 2 registered dsh commands | no action registry | start with an action registry + 10 actions in dsh's command UI | P2 |
| R30.1 | Tether: capture, Damon, decide, approve, project status, start/stop, results | PARTIAL | Tether has Damon chat, approvals, board, memory, ideas, project rows | no offline capture/outbox, no decision actions | idea capture route + persisted outbox; decision actions in the sheet | P1 |
| R30.2 | No duplicate notifications per device, consistent state, no stale approval reuse | PARTIAL | push rules per Mac, first answer wins, approvals expire in 10 min | outbox and stale decision protection not built | sequence/expiry checks on each decision action | P2 |
| R31.1 | Reusable visual workflows (JSON model, versioned, approval gates) | NOT_IMPLEMENTED | plannedSteps is a model-written plan | no workflow definition | `Workflow` JSON (steps, deps, gates) after the engine is stable; visual editor last | P3 |

## D9. Events, storage, security, cost, performance (§33-§37)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R33.1 | Structured domain events with ids, correlation, actor, payload | NOT_IMPLEMENTED | dsh session events exist; per-feature JSON stores | no domain event log | append-only JSONL with `eventId/type/ts/projectId/taskId/executionId/actor/correlationId/payload` | P0 |
| R33.2 | No secrets/PII in the event log; task timeline shows why | NOT_IMPLEMENTED | - | - | allowlist payload fields; a timeline view from events | P1 |
| R34.1 | Local-first storage with transactions, migrations, backup, integrity | PARTIAL | atomic JSON stores, memory journal/undo, backups feature | no transactional multi-record write, no schema version, no integrity check | event log + snapshot with `schemaVersion`, checksum, backup before migration; SQLite only if measured | P0 |
| R34.2 | One authoritative source per data type; no forced migration of existing data | PARTIAL | old stores deliberately not read; memory migrated | duplicated truth (board vs task) during transition | shadow read + dual write during the transition, documented owner per field | P1 |
| R35.1 | Keep existing security gates | IMPLEMENTED | protected files, blocked commands, privacy shield, secret input, approvals, grants | - | no change without a test | P0 |
| R35.2 | New attack surface for memory, MCP, workers, approvals, supply chain, logs | PARTIAL | tests for path traversal, grants TTL, blocked commands, privacy | no threat model for PDOS data; event log could leak | threat model + tests: hostile task text, poisoned memory, forged event, replay, cross-project read | P0 |
| R36.1 | Measure tokens/cost per project and task; budgets | PARTIAL | dsh shows turns/tokens/cache per chat; model settings | no per-task record or budget | record usage from session events per execution; budget field; warn/stop policy | P2 |
| R37.1 | Scale: 100 projects, thousands of chats/tasks, multiple workers; no busy polling | PARTIAL | SQLite chat index, content search measured in README, `ui-lag` test; status panel polls every 5 s | no task-scale data; polling | index the task store, paginate, measure before claiming | P2 |

## D10. Codebase, observability, metrics, tests, docs (§38-§43)

| ID | Requirement | Status | Evidence | Gap | Proposal | Prio |
|---|---|---|---|---|---|---|
| R38.1 | Modularize incrementally, no big-bang rewrite | NOT_IMPLEMENTED | monolithic files | - | Strangler: new PDOS modules in `src/pdos/`, `index.js` only imports and wires | P1 |
| R40.1 | Structured logs, metrics, health, error classification, timeline | PARTIAL | activity lines, doctor, access log, task timeline in the board progress | no structured log or metrics | event log doubles as the timeline; a health endpoint for the engine | P2 |
| R40.2 | Explain why a task did not start/stop/wait/model/cost | PARTIAL | status panel gives reasons; progress guard explains denials | not for tasks | every wait/block writes a reason into the event | P1 |
| R41.1 | Measure real productivity, baseline now | NOT_IMPLEMENTED | - | no metrics | Phase 0 baseline from the event log later; record human interventions per task | P2 |
| R42.1 | Keep and run the existing repository test suite | IMPLEMENTED | 180 `test:all` commands, isolated `DSH_HOME`/`HOME`, 182 node test files, 94 browser scripts; green on 2026-12-08 | - | keep | P0 |
| R42.2 | PDOS-specific tests: crash, duplicate event, double start, approval expiry, artifact change, false success, git conflict, dependency failure, worker reconnect, migration, backup, context limit, stale memory, injection, cross-project, cancel, background, old Tether, dsh update, UNKNOWN action, budget, concurrent files, corrupt data | NOT_IMPLEMENTED | no PDOS code yet | all PDOS scenarios | each phase ships unit + integration + crash/recovery + security tests; the 26 scenarios are mapped in `08-validation-plan.md` | P0 |
| R43.1 | Documented, 13 languages, generated docs untouched | IMPLEMENTED | docs pipeline | new routes/features need rows | every new route gets a `docs/features.json` row; Tether parity row | P0 |

## Not applicable

- R45 (how agents are organised for this master task): process instruction, not a product capability.
- R47 (prioritisation principles): adopted in this document (P0-P3), not a feature.
- R49/R50 (don'ts and final instruction): constraints on the work, followed here.

## What the user would notice first

The highest-value gaps are the ones that make the existing surfaces trustworthy: a task that survives its chat (R07.1), a status the agent cannot fake (R07.4-7.6), a board that shows why something is stuck (R40.2), and a Tonight/Today view that gathers what already exists instead of adding screens (R20.1, R26.1, R28.1).
