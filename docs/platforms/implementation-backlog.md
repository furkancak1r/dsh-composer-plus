# Implementation backlog (multi-platform)

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`, 2026-12-08. Each task has an acceptance criterion. Sizes: S hours, M a day or two, L a week class. Priorities P0-P3.

## Phase A - audit and architecture (done in this step)

| ID | Task | Acceptance | Status |
|---|---|---|---|
| A1 | Verified baseline | `npm test` green, branch state recorded in `IMPLEMENTATION_PLAN.md` | done |
| A2 | OpenCode research from primary sources | server/GUI docs read; local SDK and CLI version checked; `U` marks where unverified | done |
| A3 | Repository audit | `docs/pdos/01-current-state.md` reconciled with the code | done (Phase 0) |
| A4 | Architecture docs + ADRs | `docs/platforms/*` written; ADR-001/005/006/007/008/009 amended and 5 new ADRs | done |
| A5 | Smallest safe integration path | Phase C list below, native-first | done |

## Phase B - shared core foundation (done in this step)

| ID | Task | Acceptance | Status |
|---|---|---|---|
| B1 | Capability contract | `definePlatform`, `cap`, `assertAdapter`, `supports`; a missing capability is explicit | done |
| B2 | Capability resolver | native > shared > adapter > experimental > unsupported; tested | done |
| B3 | Platform-qualified references | `SessionReference`, `refKey` unique across Macs/platforms, legacy migration without touching the old field | done |
| B4 | Platform descriptors | dsh and OpenCode descriptors with evidence and `verified` flags; no cross-import | done |
| B5 | Contract test | `test/pdos-platform.test.mjs` in `test:all` | done |
| B6 | Preserve dsh behaviour | full `npm test` green | done |

## Phase C - OpenCode MVP (next)

| ID | Task | Depends | Acceptance | Size |
|---|---|---|---|---|
| C1 | Verify the installed OpenCode API against the docs (probe `ctx.storage`, `ctx.session`, `ctx.tool`, `ctx.event`, `ctx.permission`) | - | a written capability table with the checked version, `U` removed where checked | M |
| C2 | `opencode-composer-plus` package (server part only, shared core by relative import or a workspace package) | C1 | `opencode.json(c)` loads it; no Tether files; `npm pack --dry-run` lists only its files | M |
| C3 | PDOS store on OpenCode: `ctx.storage` for records, or a platform data dir with the same event log module | C2 | store opens, schema version, backup path documented | M |
| C4 | Register `task_create`, `task_list`, `task_transition`, `idea_capture` tools through the command layer, each calling `ctx.permission.assert` | C2 | an invalid command is refused; a denied permission stops the tool; native rules win | L |
| C5 | Link a task to a native session (session event -> `task.linkSessionRef`) | C4 | creating a session and prompting links it once | M |
| C6 | End-to-end demo and test | C3-C5 | a task is created, linked, run, verified and completed in a real OpenCode | L |
| C7 | Cleanup test | C2 | disabling the plugin removes tools, hooks and listeners | S |

## Phase D - native GUI/TUI

| ID | Task | Acceptance | Size |
|---|---|---|---|
| D1 | GUI panel: Today + task detail (experimental API, off by default) | panel lists tasks, opens a detail, respects the native components | L |
| D2 | Settings page with the PDOS switch and the unsupported notes | a toggle per available capability, limitation text otherwise | M |
| D3 | TUI commands: task list, task create, attention summary | keyboard reachable, no graphical-only feature forced | M |
| D4 | RPC contract between the server part and the GUI/TUI | typed methods, validated inputs | M |

## Phase E - feature coverage

Process `feature-matrix.md` row by row. Implement only the `SHARED`, `ADAPTER` and `EXPERIMENTAL` rows that are missing; never reimplement a `NATIVE` row. Each row ends with a test or a documented limitation.

## Phase F - hardening and release

Security review, recovery tests, performance, packaging, migration matrix, compatibility table, docs, release workflow. A release needs the owner's explicit authorization.
