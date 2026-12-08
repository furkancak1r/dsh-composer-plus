# PDOS Phase 0 - Validation plan

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`. The rule behind every line: a claim needs a check that can fail, and a check that cannot fail proves nothing.

## 1. Baseline (recorded 2026-12-08 in this worktree)

- `npm test`: green - all 180 `test:all` commands reached the end (`live-copy-check.test.mjs: ok`). No duration recorded yet (estimate 2-4 min, unverified).
- Inventory: 89 feature switches in `FEATURES` plus the docs-only `language` row, 70 route entries (118 method rows), 182 node test files, 94 browser test scripts, 13 doc languages, 815 Tether string keys.
- Code size: index.js 15,506 lines, client.js 17,954 lines, gateway 1,216 lines.
- No PDOS code exists on the base; this branch adds only documentation so far.

## 2. Test levels per phase

| Level | Tooling (already in the repo) | What PDOS adds |
|---|---|---|
| Unit | plain `node:assert` scripts, one per file | domain, state machine, DAG, store, commands, ranker |
| Integration (Host) | `apply()` with fake dsh services + temp `DSH_HOME` | store + routes + adapter with fake sessionController |
| Client | `client.js` evaluated with a fake window/React runtime | task sheet, Today, inbox, palette stores |
| Browser (real dsh) | Playwright + headless Chrome, throwaway profile | the board/Today flows on 0.2.0-rc.2 and 0.2.1-rc.2 |
| Tether gateway | `test/tether-gateway.test.mjs` style | new `PLUS` routes and refusals |
| iOS | XCTest + shared fixtures | outbox, decision actions |
| Crash/recovery | scripted kill points (new) | E3.6, E3.12 |
| Property-based | random DAG/state sequences (new) | E1.4, E3.2 |
| Security | hostile fixtures (new) | path traversal, injection, replay, forged event, cross-project |
| Performance | benchmark script (new) | 100 projects / 10k tasks / 100k events |

Every new test is added by name to `test:all`; every Host route gets a `docs/features.json` row and a `docs/ROUTES.md` entry; every new feature gets a `FEATURES` switch, a screenshot and a Tether parity row (repo AGENTS.md).

## 3. The master prompt's 26 required scenarios, mapped

| # | Scenario | Where it is tested | Expected result |
|---|---|---|---|
| 1 | App closes during a task | E3.6/E3.12 crash points | no duplicate execution; task resumes or verifies |
| 2 | Worker disconnects | E3.6 (worker lost row) | lease expires, re-attach or retry from checkpoint |
| 3 | The same event is sent again | E1.8, E3.4 | one effect (operation id / event id) |
| 4 | A task is started twice | E3.1, E3.2 | second start refused (lease generation) |
| 5 | Model limit reached | E3.7 | classified failure with a reason, retry budget respected |
| 6 | Subagent limit reached | E3.8 | tasks wait as READY, no error |
| 7 | Approval expires | E3.2 approval validity | task waits again; no execution with a stale approval |
| 8 | Artifact changes after approval | E4.4 | approval invalidated by hash |
| 9 | Agent reports a false success | E5.4, E4.1 | no PASS evidence -> no COMPLETED |
| 10 | Git conflict | E9.3 (merge readiness) + task failure path | conflict is visible, no silent file loss |
| 11 | A dependency fails | E3.2 | dependants wait; independent tasks continue |
| 12 | Remote worker reconnects | E3.6 (lease/fencing now) + E8.1 (a real remote worker, P5) | lease/fencing, no double write |
| 13 | Database migration fails | E1.7 | restore works, no partial state |
| 14 | Backup and restore | E1.7 | byte-identical restore |
| 15 | Context limit reached | E6.2 (packet budget) + compaction test | criteria and security rules survive |
| 16 | Old or wrong memory | E6.3 | flagged, not silently merged |
| 17 | Prompt injection attempt | E6.4 | treated as data; no tool call |
| 18 | Unauthorised cross-project access | E3.3 containment test | refused |
| 19 | User cancels the task | E3.9 | no orphan session; CANCELLED with reason |
| 20 | A new task while background work runs | E3.2 concurrency | queued, not failed |
| 21 | Tether connects to an old Composer Plus | gateway matrix | 403 -> the phone hides the feature |
| 22 | dsh update breaks compatibility | E10.7 capability probe test | PDOS turns off, the rest keeps working |
| 23 | External action outcome unknown | E3.11 | UNKNOWN, query before retry |
| 24 | Cost budget exceeded | E8.5 | visible WAITING_RESOURCE, no silent spend |
| 25 | Concurrent file changes | E3.13 (one worktree per execution) + E9.3 | no overwrite; conflict surfaced |
| 26 | Event or checkpoint data corrupt | E1.5/E1.9 | detected by checksum, read-only or rebuilt |

## 4. Acceptance script (master prompt section 48), manual end-to-end

Setup: a throwaway home/profile with three made-up projects (one with a red test), one pending approval, one idea.

Steps: ask Damon to review projects, identify priorities, save a new mobile-app idea, improve performance, fix the ERP errors, order the work, start the safe reversible work within an autonomy level, and come back only for important decisions.

Pass criteria (checked by reading the event log and the UI, not by trusting the assistant):
1. One idea exists in the inbox, linked to (or deliberately not linked with) a project.
2. One task per requested work item, with acceptance criteria and a state; no duplicate for the same request.
3. Safe tasks have an execution and a verification record; risky ones wait with a named approval.
4. The decision queue has one item per real decision, not one per agent message.
5. No action outside the recorded autonomy level.
6. After a restart of the throwaway dsh, the tasks, executions and decisions are all still there.
7. The final report matches the event log (it may be incomplete, but it may not claim more).

## 5. Metrics

| Kind | Metric | How | Recorded by |
|---|---|---|---|
| Correctness | false completion rate | a task marked COMPLETED with a check that later fails (target 0 in tests) | E1.3 (state machine), E5.4 (agent cannot complete) |
| Recovery | MTTR after a kill point | crash test duration to a consistent state | E3.12 |
| Reliability | duplicate executions / lost tasks | counted from the event log in 1000 simulated ticks | E3.2 (ticks) + E3.12 (crash points) |
| Performance | reconciler tick time, store load time | benchmark at 10k tasks | E10.3 |
| Cost | tokens per completed task | recorded from session events | E8.5 |
| Human | interventions per task, time to resume a project | event log + a real use week | E10.6 |
| Attention | decision latency, waiting time for approval | event log | E10.6 |

No metric is shown in the UI before it is measured.

## 6. Phase exit gates

A phase is done only when: all its tasks have their checks green; `npm test` is green; the browser tests of the changed surfaces pass on the required dsh versions; a separate review (review-guard, not the implementer) has no P0/P1; the docs and Tether parity rows are updated; and the switch-off path is tested.

## 7. Review and honesty rules

- The reviewer is a separate subagent or the owner; a subagent never approves its own work.
- Every unverified claim is written as unverified in the plan and the report.
- A red test is never called "pre-existing" unless it is red on the previous dsh version too (repo rule).
- Numbers (performance, cost, productivity) are only reported from the benchmark or the event log.
