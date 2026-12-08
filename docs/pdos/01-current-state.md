# PDOS Phase 0 - Current state report

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be` (2026-12-08). Every claim below was read from the repository or from the locally installed dsh packages in this session; inferences are marked.

## 1. Repository and baseline

| Item | Value (measured) |
|---|---|
| Package | `dsh-composer-plus` 1.36.0, MIT, type module, no runtime dependencies |
| Host half | `index.js` - 15,506 lines, ~1.1 MB |
| Client half | `client.js` - 17,954 lines, ~5.7 MB text (6.8 MB on disk) |
| Tether gateway | `tether/gateway/server.mjs` - 1,216 lines (Node standard library only) |
| iOS app | `tether/ios/` - SwiftUI, `Core.swift` 5,261 lines, `UI.swift` 5,540 lines, 815 localised keys (en + tr) |
| Feature switches | 89 ids in `FEATURES` (client.js:13627); `docs/features.json` has 90 feature rows (the extra row is `language`, a Settings-only entry). `tether/FEATURES.md`: 89 rows, 61 yes / 28 no |
| Host routes | 70 route entries in `docs/features.json` (118 method rows: 58 POST, 60 GET); all registered by `index.js` |
| Tests | 180 commands in `test:all`, 182 node test files, 94 browser test scripts, 2 manual Electron checks, 1 manual Tether E2E |
| Docs | 13 READMEs + `llms.txt` + `docs/ROUTES.md`, generated from `docs/features.json` by `scripts/build-docs.mjs` |
| CI | `.github/workflows/test.yml`: Ubuntu, Node 24, `npm test` only (no browser tests, no macOS job) |

The full `npm test` suite was run in this session on 2026-12-08 and passed: the `&&` chain reached its last command (`live-copy-check.test.mjs: ok`), so all 180 commands exited 0. No duration was recorded.

## 2. Platform: what dsh already provides

Read from `~/.dsh/profiles/node_modules/@deepseek-ai/` (dsh 0.2.0-rc.2 package set; desktop runtime manifest `desktopVersion: 0.2.2-rc.5`). Details and sources are in `00-research.md` section 2.

- Profiles are ordered bundle patch layers plus `cordis.patch.yml` overlays; Composer Plus is one inserted Cordis plugin (`cordis.patch.yml:1-3`).
- Existing services that a PDOS layer should compose rather than replace: `dsh-storage`/`storageDomain`, `dsh-schedule` (durable cron/reminders), `dsh-subagent` (in-process/ACP/SDK/Codex/Claude Code children), `dsh-workflow-worker-thread`, `dsh-tool-goal`, `dsh-tool-ralph`, `dsh-tool-todo`, `dsh-session-persistence-jsonl`, `dsh-session-query-sqlite`, `dsh-atomic-write`, `dsh-agent`/`dsh-agent-loop`, `dsh-authorization`.
- Composer Plus injects `connection`, `subprocess`, `sessionQuery`, `sessionController` (index.js:39); the client injects `slots`, `sessions`, `locale`, `remote`, `remote.commands`, `configForms` (client.js:14106-14108).

## 3. Host half (`index.js`)

One 15,506-line module with a single composition root: `export function apply(ctx, config)` (index.js:2276), which refuses the real dsh home in a test (2278), detects a first start (2280) and installs every feature in a fixed order (2613-2664). Injects `connection`, `subprocess`, `sessionQuery`, `sessionController` (39).

- **Extension points**: HTTP routes through `ctx.connection.fetch.register({path, methods, requestBody: 'buffered', fetch})` (first at 2291-2313); dsh event hooks `agent/pre-step`, `agent/status`, `agent/created`, `agent/disposed`, `session/event`, `tools/pre-execute`, `tools/post-execute`, `user-questions/request`, `llm/stream`, `system-prompt/assemble`; capability scopes `ctx.inject([...])`; lifecycle `ctx.effect(fn, label)`.
- **Routes**: 70 `/api/composer-plus.<name>` paths grouped as chat/input/queue/recovery (continue, resume, outage-resume, rollback, delete-chat, queue-move/edit, send-first, export, handoff, side-chat, context, unread, content-search), changes/git/projects (changes, diff, graph, file-chats, branches, worktrees, branch-tree, default-workspace, new-session-workspace), composer/ideas/planning (ideas, later, idea-history, predict, complete, improve, goal-check, planned-steps, advisor, turkish-skill, untangle-codebase), memory (8 routes), Assistant (10 routes), Tether/computers (mobile, computers, unread), backup/update/assets, grants/secrets/privacy/gates, task board (3), issue-report, approve-button.
- **Storage**: dozens of owner-only JSON stores under `storages/dsh-composer-plus/`, written by one atomic helper `settingsStore` (promise-queued write, temp file + rename, 0600, index.js:3624-3647) or hand-written equivalents; folder stores for `mobile/`, `computers/`, `memory/` (Markdown + journal + history), `privacy-vault/`, `backups/`, bare-git rollback snapshots in `cache/composer-plus/rollback/<chat>.git`, dsh's SQLite session index in `cache/composer-plus/session-search.db`, Trash fallback, and `~/Assistant` as the Assistant chat's project folder. Broken stores are renamed `.broken-<time>`; old formats are deliberately not read (`grants.json`, `board.json`) or migrated (memory folder, main-file names, worktree memories).
- **Damon/Assistant engine**: Damon is a normal dsh chat (a real session in `~/Assistant`) driven by dsh's agent loop, not a custom model loop. The Host adds a system-prompt section (10504-10531), wakes/steers the chat through dsh's inbox with hidden markers (1310-1318, 2285-2290), wraps `followup`/`steer` so typed messages join the running turn (12595-12666), and gives it chat tools `chats_list`, `chat_read`, `chat_send`, `chat_new`, `chat_stop`, `chat_archive` (11094-11290) that subagents of Damon cannot use. Reply guards (13151-13364), a progress guard (3 identical tool results -> deny, 13611-13736) and delegated-turn guards (13366-13571) constrain it. Subagents are dsh's own `subagent`/`subagent_fork` tools; delegated chats are tracked in `assistant-tasks.json` (cap 50).
- **Task board**: a card *is* a dsh chat. `board-chats.json` keeps only `{prompt, tags, at}` per session id plus hidden marks, with merged atomic writes and a `rev` counter; status comes from dsh's live session state, not a stored column. Board columns are a read-only derivation (doing/review/done). New task = dsh's own new-chat screen; first message becomes the prompt (skipping fork-inherited and rolled-back events).
- **Memory**: Markdown notes under `memory/` (`global/` + `projects/<hash>` or readable `Genel/` + `Projeler/<project>/`), main file `<project> hafıza.md`, topic files with `[[links]]`, `project.json`, `journal.jsonl`, versioned `history/` (50 per scope), all-or-nothing batches with undo, a debounced model review after each turn, stale-note detection against real project paths, per-chat switch, migration/import/export, and `memory_remember`/`memory_forget`/`memory_recall` tools.
- **Resume/recovery**: `resume.json` tracks up to 20 top-level chats; on dsh's ready signal `wakeSession` reopens a crashed chat (closed as `interrupted`), restores dropped inbox messages, re-arms a goal round and sends the hidden continue step (1347-1386). One-click Continue validates idle + newest turn edge. Outage resume classifies AIProxy errors (499/connection/429/500/503/504/409), polls the health address, waits, then continues each failed root chat once (2/hour/chat, 20 chats). Redo forks a rolled-back chat at `markerSeq - 1`. Startup cleanup removes dead host files and rollback stores older than 14 days unless another dsh runs on this home.
- **Security gates** (deterministic, in dsh's hook chain): Protected files (realpath-based, default `.env*`, `*.pem`, `*.key`, narrow env-template exception), Blocked commands (real shell-word parser incl. `bash -c`, `eval`, here-docs, pwsh `-Command`; wildcard matcher; block/ask modes), Privacy Shield (reversible Turkish pseudonymisation + fail-closed egress checks on prompts, tool results and the LLM stream; vault locked out of agent file tools), Secret input (owner-only file, masked results, sweep at turn edges, refused in subagents), reply images for the phone (named by the reply, inside the chat folder, magic-byte checked), approval/deploy/relay gates, and grants (`chat-grants.json`, TTL 15 min-8 h, default 1 h, stored by the Host and enforced by Tether/Auto review).
- **Tether integration**: `mobileGateway()` wraps the gateway and is started inside the `webServer` scope when the `mobile.json` switch is on; the phone calls `PLUS` routes and dsh RPC/stream allowlists; approvals and questions are held for the phone while it is connected.
- **Seams and risks for PDOS** (from the Host audit): no unified event log or task state machine; task identity is only the dsh session id; some Assistant state is memory-only (`endedTasks`, outage `stalled`); no scheduler/queue of its own, no worker leases/heartbeats/retries; no cross-process coordination (single-dsh-process assumption, admitted races); one monolithic module with a ~390-line `apply`; many in-memory Maps and safety caps; model calls run inline in routes; authority is split between Host gates, dsh approval/Auto review and the Tether gateway.

## 4. Client half (`client.js`)

- Not ESM: `window.__ModuleLoader__.load({ id: 'dsh-composer-plus', factory(require) {...} })` (11-14), React via `require('react')`, plain `React.createElement` (no build step).
- One `feature(id, setup)` primitive (14111-14112): `setup()` installs and returns disposers; `apply()` reconciles on every switch change (17911-17918). 76 of 89 features have a `feature()` registration; 13 are switch-only (Host-side or Settings-only work).
- 84 `ctx.slots.inject(...)` registrations - the only mounting mechanism. Two full pages (`main` slot): Task board and Assistant. DOM hosts/portals are used where dsh has no slot (`useRowHosts` 8444, `watchBody` 8422).
- 40 hand-written observable stores (`createX()` returning `{ getSnapshot, subscribe, actions }`) read by React through `useSyncExternalStore`; no shared state layer. Host-switch stores go through `createMobile(route)` (10894-10924) with a sequence-number guard.
- i18n: `en`/`zh` dictionaries inline (1,282 keys each, 14285-16867), 11 other languages as one generated `LANGUAGE_PACKS` line (6162), built from `locales/<id>.json` by `scripts/build-locales.mjs`; `locale/*.json` are not runtime UI strings - they carry only the plugin's `meta.title`/`meta.description`.
- Major surfaces: Changes panel, Task board, Assistant/Damon panel + status panel + decision dialog + reply cards, Project memory editor, Feature-ideas deck, Mobile connect / Remote computers, Privacy shield, Backup/Session doctor/Rescue console, Settings switch list.

## 5. Tether (iPhone app + Mac gateway)

- Gateway runs inside the dsh Host process (started by `index.js:2467-2556`), off by default; HTTPS with a self-signed certificate; the phone pins the certificate fingerprint from the QR code.
- Pairing: QR `tether://pair?...` with a one-time 128-bit code (5 min) + explicit Mac approval (120 s); 256-bit bearer token, SHA-256 stored on the Mac, 30-day sliding TTL, Keychain `ThisDeviceOnly`.
- Network gate: LAN subnet or tailnet only; "Tailscale only" also stops Bonjour. RPC, WebSocket-stream and Composer Plus route allowlists (`PLUS`, server.mjs:49-58); switch-like bodies (`on`, `model`, `ttlMs`) are refused.
- The app has three tabs (Sessions, Assistant/Damon, Settings) and sheets for approvals, Changes, ideas, memory, task board, Status, Context, side chat, handoff, issue report, secret, queue edit, rollback/redo.
- `tether/FEATURES.md` tracks parity per feature id (61 yes / 28 no); "Assistant chat: gaps" lists the Damon parity gaps with sizes; `test/tether-parity.test.mjs` enforces the table, the PLUS routes and the per-route `plus.contains(...)` gate.
- Extension seam: add a Host route, add it to `PLUS`, call it from Swift behind `plus.contains(...)`; older Macs answer 403 and the phone hides the feature.

## 6. Test and docs infrastructure

- `npm test` = `scripts/test.mjs`: a fresh empty `DSH_HOME` and `HOME` per run, then `npm run test:all`, a sequential `&&` chain of 180 commands that stops at the first failure. `test/real-home.test.mjs` guards that `apply()` refuses the real `~/.dsh` from a test script.
- 175 of 182 node tests are plain scripts with `node:assert/strict`; 7 use `node:test`. Each file states what it proves in its header comment.
- Host tests import `index.js` and call `apply()` with fake dsh services and temp homes/git repos; client tests `eval` the real `client.js` against a fake `window`/`document`/React runtime. 94 browser tests drive a real dsh with Playwright + headless Chrome on throwaway profiles; they are not part of `npm test`.
- Docs are generated: `scripts/build-docs.mjs` writes 15 files (13 READMEs, llms.txt, ROUTES.md) and `--check` fails on stale output; `scripts/build-locales.mjs` embeds the 11 language packs into `client.js`. `feature-docs`, `readme`, `readme-labels`, `routes` and `shots` tests enforce the pipeline.

## 7. Security boundaries (as read)

- Host gates in `index.js`: Protected files, Blocked commands, Privacy shield, Auto review grants, approvals; these are deterministic checks, not model judgement.
- Tether: certificate pinning, one-time pairing code plus human approval, hashed bearer tokens, allowlists, loopback-only admin page with a Host-header check and `x-dsh-admin` header, rate limit and bad-auth IP block.
- Tests never use the real dsh home; `apply()` refuses it from `test/` scripts.

## 8. Verified vs unverified in this report

Verified: file sizes and counts, feature/route/test inventories, the dsh package list, Tether's gateway model and allowlists, the docs pipeline, the CI workflow.

Not verified in this session: the runtime behaviour of every feature (only the code paths and tests were read); which dsh version the live desktop actually loads today (the runtime manifest says 0.2.2-rc.5 while the profile package set is 0.2.0-rc.2, and the live app.asar was not inspected); external product claims (secondary web sources only).
