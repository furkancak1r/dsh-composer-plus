# Task progress records

## U17 — Agent profiles (8B.3, P1)

- **Description**: persistent specialist profiles with instructions, optional model, tool allowlist, approval policy, memory scope, templates, Settings manager, `@name` binding and audit identity.
- **Priority / risk**: P1 / medium (permission narrowing and memory isolation are security-sensitive).
- **Dependencies**: existing `installMemory`, `usableModel`/`selectChatModel`, desktop route pattern from `merged-worktree-cleanup`.
- **Start state**: absent at main `d54da380`.
- **Acceptance criteria**: off by default; desktop-only route; validated/checksummed private storage; `@name` binds root chat and subagents inherit; prompt section + hidden note; tool allowlist and ask/read-only enforced before approvals; native denials/asks preserved; profile memory isolated (`none`/`profile`/`project`); model failure reported in note; removal/off clears bindings and stops enforcement; templates; switch/screenshot/13 locales/docs/Tether row/tests.
- **Changes**: `src/agent-profiles.mjs`; `index.js` wiring (`installAgentProfiles`, `installMemory` `profileOf`, profile memory stores/refusal/review skip); `client.js` `agentProfiles` feature + `AgentProfilesPanel`; `locales/*.json` + `client.js` en/zh; `docs/features.json` + generated docs/limits/README/llms/ROUTES; `tether/FEATURES.md`; `assets/features/agentProfiles.webp`; `test/agent-profiles.test.mjs`; `test/browser-agent-profiles.mjs`; `test/browser-inventory.test.mjs`; `package.json` test:all; `test/toggles.test.mjs` counts.
- **Commit reference**: the U17/U18 change-set commit (see `git log`).
- **Test evidence**: `node test/agent-profiles.test.mjs` pass; `browser-agent-profiles.mjs` pass on dsh 0.2.1-rc.2 and 0.2.0-rc.2 (SHOT=1 generated 30,816-byte `agentProfiles.webp`); `npm test` 212/212 after U18.
- **Benchmark**: no new timers/polling; no model call until a user sends a `@name` message; model apply only when profile has a model. No separate benchmark run.
- **Independent review**: one read-only `auto-reviewer` pass on the full change-set diff before commit. Findings P1×2, P2×4, P3×4; all fixed (see review section below). Re-run `npm test` 212/212 after fixes.
- **Open issues**: task-board assignment/filter not implemented; `defaultProjectId`/`watchers` stored but not wired; no secret scope; schedule not implemented.
- **Status**: PARTIAL (core profile layer VERIFIED; listed gaps open).

## U18 — Action audit log and policy editor (8B.5, P2)

- **Description**: append-only hash-chained JSONL audit of tool decisions, redaction, rotation/cap without deletion, tamper detection, Settings filters/export, and tool/pattern policy rules that cannot loosen built-in security gates.
- **Priority / risk**: P2 / medium-high (audit integrity, secret redaction, policy precedence).
- **Dependencies**: profiles (identity in log), existing native gates ordering, desktop route/storage patterns.
- **Start state**: absent at main `d54da380`.
- **Acceptance criteria**: off by default; desktop-only; no argument values/message content in log; sensitive keys omitted and reasons redacted; hash chain verified; tampered/non-private fails closed; no delete/clear action; rotation bounded and archives retained; filters/export; policy allow/ask/block cannot override native deny/ask or built-in rules; switch/screenshot/13 locales/docs/Tether row/tests.
- **Changes**: `src/audit-policy.mjs`; `index.js` wiring (install last, profile audit mapping); `client.js` `auditLog` feature + `AuditLogPanel`/`createAuditLog`; locale/docs/limits/Tether/route entries; `assets/features/auditLog.webp`; `test/audit-policy.test.mjs`; `test/browser-audit-log.mjs`; `test/browser-inventory.test.mjs`; `package.json` test:all; `test/toggles.test.mjs` counts.
- **Commit reference**: the U17/U18 change-set commit (see `git log`).
- **Test evidence**: `node test/audit-policy.test.mjs` pass; `browser-audit-log.mjs` pass on dsh 0.2.1-rc.2 and 0.2.0-rc.2 (SHOT=1 generated 47,056-byte `auditLog.webp`); `npm test` 212/212.
- **Benchmark**: append-only file writes only when switch is on and a tool decision occurs; rotation/cap tested with small limits; no polling/timers. No release-level performance claim.
- **Independent review**: one read-only `auto-reviewer` pass; findings fixed (audit hook outermost, redaction, policy events, append guard, rollback, restart strings, client single-flight).
- **Open issues**: approver for `ask` recorded as `pending`; watcher/job source id not mapped; redaction cannot remove project names/paths; no repair CLI.
- **Status**: VERIFIED (with documented limits).

## Independent review round (auto-reviewer, change-set diff)

Verified findings and fixes:

- **P1 audit hook was innermost** (`src/audit-policy.mjs`): registered with `{ prepend: true }` so its `tools/pre-execute` wrapper is outermost and sees every built-in gate's final decision; test now mirrors Cordis order (first/prepend outermost) and adds wrapping + short-circuiting gates.
- **P1 `@name` binding trusted model/agent-authored user messages** (`src/agent-profiles.mjs`): now requires the same `humanPrompt` provenance as index.js (GUI UUID + clientTimeZone or Tether upper-case UUID), skips subagent agents; tests cover `chat_send`, schedule, subagent task, hidden note.
- **P2 memory suggestions bypassed profile memory scope** (`index.js`): `ask`, auto `session/event`, GET pending and accept now refuse/skip unless the root profile scope is `project`; tests for `none`/`profile` return 409.
- **P2 audit redaction gaps** (`src/audit-policy.mjs`): redacts Authorization headers (Basic/Bearer/Digest), standalone schemes, URL credentials, `*_KEY`/`*_PWD`/`AWS_SECRET_ACCESS_KEY`, CLI `--password value`; tests assert secrets never reach raw log/export.
- **P2 client switch single-flight** (`client.js`): `createAgentProfiles.setOn` now holds `saving`/`available` guard; `createAuditLog.available` includes `!saving`; `test/agent-profiles-client.test.mjs` verifies ignored concurrent switch/save/rule calls and one POST per change.
- **P2 `rootIdOf` followed forks/missing parents** (`src/agent-profiles.mjs`, `src/audit-policy.mjs`): only `origin === 'subagent'` inherits; forks are own roots; lineage map from `agent/created` resolves nested subagents after parent unload; unresolved subagent gets `UNRESOLVED_PROFILE` (no tools, no prompt section, no memory) fail-closed; audit uses best known ancestor. Tests added.
- **P3 missing restart strings**: `agentProfiles.restart` and `auditLog.restart` added to en/zh + 11 locales, `build:locales` run.
- **P3 mutation before persistence / rollback**: profile and audit POST handlers snapshot and restore state/bindings/rules on write failure, return 503; profile `bind()` catches bindings write errors; switch-off rollback restores old bindings file; tests for failed switch-off rollback on both features.
- **P3 policy changes were not audited**: switch on/off, rule add/remove now append `type: 'policy'` events; test checks `policy:add`.
- **P3 append guard**: active log lstat regular/nlink/mode check, `O_NONBLOCK`, fstat isFile/nlink; directory-at-log test asserts integrity false and no append.

No P0 findings. Remaining limits documented in `KNOWN_LIMITATIONS.md`.

## U19 — Task board profile assignment and filter (8B.3 gap, P2)

- **Description**: assign a profile to any task-board chat (stored as `profileId` in `board-chats.json` and bound through `agentProfiles` so the chat's next turn runs under the profile's policy), clear it, show the assigned profile on the card, and filter the board by profile (kept per device).
- **Changes**: `src/agent-profiles.mjs` (`unbind`, audit event, return); `index.js` (`boardChatsStore` validates/preserves `profileId`; `installBoard` accepts `profiles`; POST board-chats `{sessionId, profileId}` validates profile/switch, binds/unbinds with rollback; board route docs); `client.js` (`BoardProfilePicker`, header profile filter, `board.columns` `profileFilter`, `assignProfile`/`setProfileFilter`, 4 new locale keys in en/zh + 11 locales); `docs/features.json` taskBoard how/llms/route; `tether/FEATURES.md` row; `docs/engineering/*` updates.
- **Tests**: `test/task-board.test.mjs` (store normalization, route validation/binding/clear/off/unknown/failure), `test/task-board-client.test.mjs` (filter columns/counts, picker, filter menu, assignment guard/error), `test/agent-profiles.test.mjs` (`unbind`). Focused checks pass.
- **Commit/status**: implemented on main after 1.47.0; commit/release pending decision.

## U20 — Status panel project picker (UI fix)

- **Description**: the status panel's project filter is a dsh-like dropdown (a borderless trigger, a popover with a search box and one row per project) instead of a native `<select>`; it lists only projects with something in the panel (the Host's recent projects, or owners of the chat's items/tasks), so idle workspaces such as corvidkv with nothing there stay out. Search folds case and Turkish ı, Esc clears the query first and then closes, Enter picks the first match, a press outside or Tab closes it, and the selected project stays available to clear the filter.
- **Changes**: `client.js` (`StatusPanel` project filter: state, menu, search, keyboard, outside-press/blur close, `activeProjectIds` from recent projects + item/task owners, CSS matching the board's dsh-style dropdown); `test/assistant-todos-client.test.mjs` (dropdown rows, active-only rule, idle workspace hidden/shown with a waiting task, search, Enter, Esc, selection, no dropdown when nothing is active); `test/approve-button.test.mjs` and browser tests `browser-assistant-todos.mjs`, `browser-card-stack.mjs`, `browser-task-board.mjs` updated to drive the dropdown; `docs/features.json` (13 languages + llms) and generated docs.
- **Tests**: `node test/assistant-todos-client.test.mjs` and `node test/approve-button.test.mjs` pass; full `npm test` 212/212; `browser-card-stack.mjs` (SHOT=1, `assets/features/assistantTodos.webp` 19,788 bytes), `browser-assistant-todos.mjs` and `browser-task-board.mjs` PASS on dsh 0.2.0-rc.2.
- **Status**: VERIFIED (no Tether change: the phone has no project filter).

## U21 — Kararlar closes by itself after the last answer (UI fix)

- **Description**: the Kararlar dialog no longer stays on an "All done" screen with a Close button after the last decision or note is answered, skipped or removed; it closes by itself (Furkan, 2026-12-21: "şu uyarı çıkmasın tamam gönder diyorum zaten"). An empty dialog opened on purpose keeps its line.
- **Changes**: `client.js` (`DecisionDialog`: `hadOpen` + layout effect closes when the open decisions/notes count reaches zero); `test/decision-dialog.test.mjs` and `test/browser-card-stack.mjs` updated to expect the close and the focus return; `docs/features.json` (13 languages + llms) and generated docs.
- **Tests**: `node test/decision-dialog.test.mjs` passes; full `npm test` 212/212; `browser-card-stack.mjs` PASS on dsh 0.2.0-rc.2 (dialog closes by itself after the last choice and after the last note, focus returns to the buttons).
- **Status**: VERIFIED (Mac only; Tether has no Kararlar dialog).

## U22 — Profile automation fields (8B.3 gap, P2)

- **Description**: wire `defaultProjectId`, `watchers`, `secretScope` and weekly `schedule` on agent profiles; bind matching watcher plan chats to the profile; refuse `request_secret` when `secretScope: 'none'`; use the active profile's default project for task-board New task when All projects is selected and a profile filter is active.
- **Changes**: `src/agent-profiles.mjs` (fields validation/normalization `secretScope` default `session`, `schedule` shape/time/weekdays/prompt, `onChange`/`forWatcher`/`section`); new `src/profile-schedules.mjs` (one dsh Automation task per scheduled profile in default/first project, dedicated chat create/reuse, binding, best-effort model apply, cleanup/rollback); `src/watchers.mjs` (profile binding for listed rules, source ids, status); `src/secrets.mjs` profile refusal; `index.js` wiring (`applyProfileModel`, `installProfileSchedules`, `profiles` in watchers/secrets/board); `client.js` Agent profiles panel fields (`secretScope`, schedule time/days/prompt, parsed with `profileScheduleDays`), board New task default project; en/zh + 11 locales; docs/features.json 13-language how/llms + limits; Tether rows; tests `test/agent-profiles.test.mjs`, `test/agent-profiles-client.test.mjs`, `test/profile-schedules.test.mjs`, `test/secret-input.test.mjs`, `test/watchers.test.mjs`, `test/task-board-client.test.mjs`.
- **Test evidence**: focused tests pass; full `npm test` 218/218; browser `test/browser-agent-profiles.mjs` earlier on both RCs; schedule client parsing covered in `agent-profiles-client.test.mjs`.
- **Status**: VERIFIED (with limits: dsh schedule service required, cleanup retry on next change/start, model apply best-effort).

## U23 — Audit follow-ups (8B.5 follow-up, P3)

- **Description**: record later approval resolution/approver for asks, map watcher/job/schedule source ids, explicit policy rule order in UI/API, and verify/repair CLI.
- **Changes**: `src/audit-policy.mjs` (`type: 'approval'` follow-up events from `approval/asked`+`approval/decided` with exact `callId` match, stale clearing on `tool/result`/`turn/end`, `approver user|auto`, cancelled `system`; `sourceId`/`approval` fields; `schedule` source; `move-rule` up/down with rollback/policy audit; `verifyAuditLog`/`repairAuditLog` metadata-only, backup move, fresh verify, private/symlink dir check); `scripts/audit-log.mjs` CLI; `index.js` source/sourceId mapping; `client.js` Audit log panel rule up/down, approver/sourceId display; locales/docs/Tether/limits; tests `test/audit-policy.test.mjs`.
- **Test evidence**: `node test/audit-policy.test.mjs` pass (approval mismatch/cancelled/stale, source id, move-rule, repair failure/retry, CLI); full `npm test` 218/218.
- **Status**: VERIFIED (with limits: repair run with dsh stopped; asks not routed through audit hook are not resolved).

## U24 — Unified diagnostics (Phase 11, new feature `diagnostics`)

- **Description**: one desktop-only, off-by-default diagnostics view/export: metadata-only storage health allowlist, Host/browser switch states, audit status, watcher/job counts, redacted JSON.
- **Changes**: new `src/diagnostics.mjs` (checksummed `diagnostics.json`, desktop route GET/POST `{on}` + `?action=export`, allowlisted metadata only, valid raw-SHA-256 audit state checksum check, sanitized watcher job error keys); `client.js` `createDiagnostics` single-flight store + `DiagnosticsPanel` (switch, refresh, sections, Settings export merges browser feature switches, redaction note), `FEATURES`/`OFF_BY_DEFAULT`/`SHOT_OF`, `SHOTS`; `index.js` route + handles; `assets/features/diagnostics.webp` (59,034 bytes via `test/browser-diagnostics.mjs SHOT=1`); en/zh + 11 locales; docs/features.json + route + 13-language how/llms; limits 13; Tether row; `test/diagnostics.test.mjs`, `test/diagnostics-client.test.mjs`; toggles/shots/routes/feature-docs/locale tests updated.
- **Test evidence**: `node test/diagnostics.test.mjs`, `node test/diagnostics-client.test.mjs` pass; browser `test/browser-diagnostics.mjs` pass on dsh 0.2.0-rc.2 (SHOT=1, clean title/switch screenshot) and dsh 0.2.2-rc.5 (no SHOT); full `npm test` 218/218.
- **Status**: VERIFIED (with documented limits).

## Turn duration — hover info row shows how long a finished reply took (user request)

- **Description**: “ai yanıtına hover gelince altta bilgiler çıkıyor ya orada kaç dk saat saniyeden tamamlamış o da görünsün” — the hover info row under a finished AI reply shows hours/minutes/seconds; non-completed turns show nothing.
- **Changes**: `client.js` (`TurnDuration` in `conversation.chat.assistant-actions`, id `turn-duration`, order 5; `durationIndex` WeakMap cache per chat snapshot; only `reason.kind === 'completed'`; minimum 1 s; localized units via `turnDuration.took/hours/minutes/seconds`), `FEATURES`/`OFF_BY_DEFAULT`/`SHOT_OF`, `SHOTS`; en/zh + 11 locales; docs/features.json 13-language how/llms + limits; Tether row; `assets/features/turnDuration.webp` (3,214 bytes via `test/browser-turn-duration.mjs SHOT=1`); `test/turn-duration-client.test.mjs`.
- **Test evidence**: `node test/turn-duration-client.test.mjs` pass (h/m/s, clamp 1 s, all non-completed reasons hidden, unknown/missing, two-message index, localized units); browser `test/browser-turn-duration.mjs` pass on dsh 0.2.0-rc.2 (SHOT=1) and dsh 0.2.2-rc.5 (no SHOT); full `npm test` 218/218.
- **Status**: VERIFIED (desktop only; phone chat has no hover info row).

## U25 — Modular split Phase 1 + architecture gate

- **Description**: byte-preserving client fragments, Host leaf module extraction, cycle/boundary/order gate, `src/**` closure in codeChanged/live-copy-check.
- **Changes**: `src/client/manifest.json` + 9 fragments (`00-header.js`, `10-core.js`, `20-languages.js`, `30-core.js`, `35-settings-tools.js`, `40-settings-panels.js`, `45-feature-registry.js`, `50-settings-ui.js`, `60-apply.js`); `scripts/build-client.mjs` (+ `--check`, `build:client` script, `test:all` check); `scripts/build-locales.mjs` writes language fragment + rebuilds client, portable `pathToFileURL(resolve(argv[1]))`; Host modules `src/host/tools.mjs`, `src/secrets.mjs`, `src/default-workspace.mjs`, `src/send-first.mjs` extracted with re-exports; private settings store hardened; `CODE_FILES` includes local `src/**` import closure; `scripts/live-copy-check.mjs` compares `src/**` tree (blob hashes) and rejects non-regular live entries; `.gitattributes` LF; `test/architecture.test.mjs` added to `test:all`; `test/live-copy-check.test.mjs` extended; AGENTS.md live-copy copy list updated.
- **Test evidence**: `node scripts/build-client.mjs --check`, `node scripts/build-locales.mjs --check`, `node test/architecture.test.mjs`, `node test/live-copy-check.test.mjs` pass; client.js byte-identical after split; full `npm test` 218/218.
- **Status**: PARTIAL (client still one generated bundle; Host leaf extraction incremental; gate in place).

## U26 — Review board, benchmark, release 1.50.0

- **Review**: three independent read-only passes on the full uncommitted diff (security, correctness/edge cases, docs/tests/compat). Findings fixed with tests:
  - **P1** `src/secrets.mjs` missing `realpath` import (symlinked home/storage bypassed secret file gate) — fixed + symlinked-home and folder-swap tests.
  - **P2** secrets sweep followed a swapped-in symlinked folder — fixed (`lstat` real-dir guard) + test.
  - **P2** profile-schedules cleanup forgot tasks when removal failed/missing service, and left created chats/tasks/bindings on create/bind/save/old-removal failure — fixed with tracked-state retention, rollback and error retry + tests; model apply wired; unchanged-signature error clearing persisted.
  - **P2** diagnostics audit checksum double-stringified — fixed with raw SHA-256 helper + valid-state test.
  - **P2** audit approval fallback could consume wrong pending ask; stale asks never cleared; cancelled attribution — fixed exact callId, tool/result+turn/end clearing, `system` approver + tests.
  - **P2** `repairAuditLog` returned ok on failed/partial moves and followed symlinked audit dir — fixed fresh verify, real private dir check, rollback/cleanup, failure test.
  - **P2** watcher profile binding leaked when `/plan`/setup failed — fixed try/catch unbind + test; watcher lastError keys sanitized + `jobErrorKey` test.
  - **P2** client schedule weekdays parsed empty as 0 — fixed `profileScheduleDays` (blank/trailing/invalid/dedupe/sort) + test.
  - **P2** diagnostics screenshot cut title/switch — browser test now scrolls row top, asserts title/switch in viewport, taller clip, regenerated 59,034-byte image; reload waits for GET/checked state.
  - **P2** `build-locales.mjs` main detection failed on Windows/spaces — fixed `pathToFileURL(resolve(argv[1]))`.
  - **P2** docs/ROUTES missing `move-rule` — features.json + regenerated docs.
  - **Release CI follow-up**: release workflow `npm test` hit a pre-existing backup-host race (rescue console switch-off racing a backup's rescue refresh left one console file). Fixed `backup.mjs` `writeRescue` unique temp names + cleanup, serialized rescue operations in `index.js`, closed checks in the startup boot, and added regression tests (concurrent `writeRescue`, switch-off during backup). Local `npm test` 218/218 after fix.
  - **P3** diagnostics wording “paths” → “absolute paths” in client/locales/docs; route export vs Settings browser-switch merge clarified; Tether rows moved to main table; TurnDuration only completed + cached per snapshot; architecture test scans src routes and asserts audit prepend; dead test assertion removed; live-copy-check symlink comment/handling; browser-turn-duration waits/regex/clip fixed; default-workspace private store hardened.
- **Benchmark**: `scripts/bench-agent-layer.mjs` created; 5,000 calls: off 0.29 µs median / 0.71 µs p95; profile on 0.38/1.25 µs; audit on 33.71/83.58 µs; both 30.33/73.83 µs (in-process tool gate only; no release-level speed claim). Recorded in `PERFORMANCE.md`.
- **Docs**: `AUDIT`, `ARCHITECTURE`, `KNOWN_LIMITATIONS`, `ROADMAP`, `TEST_MATRIX`, `SECURITY`, `COMPATIBILITY`, `ACCEPTANCE`, `DECISIONS`, `THREAT_MODEL`, `PERFORMANCE`, `PROGRESS`, `FINAL_REPORT`, `IMPLEMENTATION_PLAN` updated.
- **Release**: version 1.50.0, 13-language `release-notes.json`, README version notes, full `npm test`, commit/push, CI, GitHub release `v1.50.0` with assets, npm publish verify, live copy backup/update including `src/**` closure, live-copy-check MATCH, Obsidian update.
- **Status**: COMPLETED (release publish/live-copy steps executed per AGENTS.md after the release commit; see `IMPLEMENTATION_PLAN.md` Last checkpoint).


## U27 — Assistant status panel UI fixes (1.50.1, user requests)

- **Project search in the project menu**: removed the message icon button portaled beside every sidebar project row (and its pin copy); added the project context-menu item **Search in this project** (native dsh `contextMenus.register` on 0.2.2+, legacy `ProjectPathMenu` on 0.2.0/0.2.1). The dialog host (`ProjectSearchHost` in `shell.overlay`) is independent of the panel/chat, still selects the project in the Damon panel/canvas and opens the matching chat; 13-language menu label and feature descriptions/docs/limits updated.
- **Project dropdown not clipped**: the Status panel project dropdown is positioned `fixed` below its trigger (measured on open/resize/scroll) instead of absolute inside the clipped `.cp-cs-fixed` scroll area, so all project rows are visible and the menu can extend downward within the viewport.
- **Tests**: `test/assistant-todos-client.test.mjs` asserts the removed icon, project search menu registration/target/label/run and empty workspace; browser `browser-assistant-todos.mjs`, `browser-card-stack.mjs`, `browser-project-pin.mjs` updated to right-click → Search in this project and assert the fixed dropdown position/visibility. All three PASS on dsh 0.2.0-rc.2; on dsh 0.2.2-rc.5 project-pin and card-stack PASS (assistant-todos reaches and passes step 5a project search, then hits an unrelated pre-existing auto-queue native delegation timeout at step 11).
- **Release**: 1.50.1 patch release (fixes only; awesome-dsh-plugin line names no new feature, no PR); live copy updated.
- **Review follow-up (1.50.2)**: review found two P3 issues: a dead `data-cp-project-host` exception in `useRowHosts` after the message-icon removal, and the legacy dsh 0.2.0/0.2.1 search menu item depending on `copyProjectPath`/`projectPin` being mounted. Fixed by deleting the dead branch and adding `ProjectSearchMenu` fallback overlay (registered by `assistantTodos`) that handles right-click only when no native contextMenus and no legacy `ProjectPathMenu` is mounted; `browser-assistant-todos.mjs` now turns both features off so the fallback is exercised on dsh 0.2.0-rc.2 (PASS). Full `npm test` 218/218; release 1.50.2; live copy updated.


## U28 — Status panel hover-only card growth (1.50.3, user request)

- **Request**: Furkan, 2026-12-21: "sağ panelde hover gelince tüm projeler vs büyüyor ama sadece üstüne gelinen büyüsün".
- **Cause**: the status panel CSS collapsed hidden card button rows only while the whole tab body was not hovered, so entering the body opened every card's row at once.
- **Fix**: `src/client/10-core.js` now collapses `.cp-cs-btns` on every card except the card under the pointer (`:hover`), the card with keyboard focus (`:has(:focus-visible)`), or the card whose own "…" menu is open (`[data-more][aria-expanded="true"]` / `details[open]`); Senden active and choice cards still always show their rows. A short `data-cp-hold` marker on a focused card keeps it open during a mousedown on another card's button so the click is not lost when the rows shift. Removed the now-unused `data-menu-open` body marker and `bodyMenus` set.
- **Tests**: `test/browser-panel-narrow.mjs` check 3 asserts only the hovered card's row is shown and grows (and Tab focus opens its row), check 5 still verifies mousedown/up/click hit the second card's button with focus in the first card; `test/assistant-todos-client.test.mjs` asserts the card menu anchor `aria-expanded` mark. Browser `browser-panel-narrow.mjs` PASS on dsh 0.2.0-rc.2 and 0.2.2-rc.5; `browser-assistant-todos.mjs` PASS on dsh 0.2.0-rc.2; full `npm test` 218/218. Patch release 1.50.3 with 13-language notes; awesome-dsh-plugin line unchanged (no new feature, no PR).

## U29 — Ultimate harness UX/autonomy wave (1.52.0, 2026-12-22)

- **Request**: Furkan's 2026-12-22 list: auto-start Damon's queued work without reminders and without unnecessary approval cards; safe routine branch/worktree cleanup without approval (merged branch/worktree), live deploy still asks; one approval place (panel); single decision center in the Notes tab, critical-only Senden/Decisions/Notes, non-critical decisions handled by Damon with its recommended option; suggestions leave the list when sent and can be cancelled while starting; compact readable canvas; project-filter panel with project conversations; memory-suggestion button removed (automatic/proactive, OFF_BY_DEFAULT checked); quote in reply uses the harness selection pill and native composer quote chip; tab spacing; panel always at the right; finish with tests, merge and release.
- **Host (index.js)**: auto queue refreshes from the current store and auto-dispatches up to 8 exact tasks per batch (project: chat_new {project,title,text,branch:true}; unassigned: subagent); exact queue-authorized chat_new skips only Composer Plus's own ask wrapper (native ask/deny and sandbox stay); live-deploy-looking items stay out of auto-dispatch; a completed backlog turn with no tool call records uncertain effects and clears the pending job (no idle loop); todo_list_add gains critical and refuses options on non-critical items; ASSISTANT/APPROVE/TODO sections strengthened for "yap" not re-asked and live deploy still explicit; routine removal guard allows plain non-force git branch -d/--delete and git worktree remove (excluding main/master/current/force/remote/variables/chains); new test/assistant-queue-dispatch.test.mjs added to test:all.
- **Client (src/client/10-core.js, 60-apply.js)**: Senden/decisions/notes critical-only (Senden card with a task keeps the task in Sürüyor); single Kararlar + Get suggestions center in the Notlar tab with one dialog (critical decisions then critical notes); project panel shows selected project's chats and search link; tab body 8 px top padding; compact canvas (280 px islands, max 180 px, x=-420/140, hub radius 64, bounds 840x560 at 100%); suggestion sent card hidden immediately and Durdur works while asking; native dsh text-interaction Quote pill no longer shadowed, our floating button hides while it shows and uses harness floating tokens; whole messages use native insertQuote chip when available.
- **Tether**: manual Suggest for memory button/sheet/suggester removed; FEATURES.md memorySuggest row and gaps updated; quoteReply gap updated; assistantAutoQueue gap updated.
- **Docs**: docs/features.json (assistantTodos, assistantAutoQueue, quoteReply, memorySuggest how in 13 languages + llms), generated feature pages/READMEs/llms.txt, docs/limits/en.md and tr.md, TEST_MATRIX, FINAL_REPORT, ROADMAP, KNOWN_LIMITATIONS, IMPLEMENTATION_PLAN.
- **Verification**: unit suite 220/220 with a temporary os.userInfo shim (the sandbox's macOS Directory Services lookup failed during this session: os.userInfo() throws uv_os_get_passwd ENOENT, so real-home/login-runner/removal-guard fail without it; baseline main also failed 216/219). Browser tests updated for the new UI but not run locally because Chrome/Chromium cannot start (bootstrap_check_in failure from the same broken user-session lookup); CI browser smoke on 0.2.1-rc.2 runs browser-assistant-renew/suggestions/pdos. Docs/build and all doc/locale/tether parity checks pass.
- **Status**: PARTIAL (unit + docs verified; browser tests and real dsh 0.2.0-rc.2/0.2.1-rc.2 reruns blocked by the host environment; CI smoke pending).

## U30 — Work-continuing features on by default (1.53.0, 2026-12-23)

- **Request**: the owner asked that the features that keep work going start by themselves. The 11 ids are `assistantAutoQueue`, `assistantNotify`, `goalContinue`, `resumeAfterRestart`, `pdos`, `watchers`, `durableJobs`, `memorySuggest`, `virtualMemory`, `projectMemory` and `plannedSteps`. `mergedWorktreeCleanup` stays off by default by the owner's explicit choice.
- **Docs and release**: `package.json` version 1.53.0, the 13 READMEs and `docs/limits/<lang>.md` say these features are on by default (a saved off stays off), `docs/engineering/ACCEPTANCE.md` and `AUDIT.md` record the new default, `release-notes.json` has the 13-language notes for 1.53.0, and `DECISIONS.md` records D27.1. The fix for the desktop switches and the to-do handover on dsh 0.2.3 and later is in `src/desktop-request.mjs` and the Host routes.
- **Status**: COMPLETED for the docs and release notes; code and builds are in the lead agent's commit.

## U35 — Automatic memory notes without a question (1.54.0, 2026-12-23)

- **Request**: the owner asked that the suggested notes are saved by themselves and that no window opens (D27.2).
- **Host**: `installMemory` saves the notes of the automatic call in one `store.batch` with the source `<chat> #<seq>` and the actor `suggest`. The list of waiting suggestions and the GET method are gone.
- **Client**: the dialog, the watcher and the confirmation are gone. Only the Settings switch stays.
- **Tests**: `test/memory-suggest.test.mjs`, `test/toggles.test.mjs`; `test/browser-memory-features.mjs` with `ONLY=suggest` passed on dsh 0.3.0-rc.2 and 0.2.2-rc.5. It did not run on dsh 0.2.0-rc.2 and 0.2.1-rc.2: not verified there.
- **Status**: COMPLETED. The live copy, the GitHub release and npm need a separate approval.

## U36 — A rolled-back message leaves Damon virtual memory (2026-12-23)

- **Request**: the owner asked for a fix of the open point of U34 (D27.3).
- **Host**: `installCorvidMemory` leaves withdrawn pages out of the hidden note at once, and the next run deletes them with the new `forget` operation of `corvid-bridge.py`. A new Damon chat is copied from its start. A cut inside an emoji no longer makes SQLite refuse the batch.
- **Live copy check**: `scripts/live-copy-check.mjs` also compares `corvid-bridge.py`.
- **Tests**: `test/corvid-memory.test.mjs`, `test/live-copy-check.test.mjs`; `test/browser-corvid-memory.mjs` with the real `corvidkv` package passed on dsh 0.3.0-rc.2 and 0.2.2-rc.5. It did not run on dsh 0.2.0-rc.2 and 0.2.1-rc.2: not verified there.
- **Follow-up (2026-12-28, issue #39)**: the first check of a new Damon chat no longer reads the whole log of the older chat (`test/corvid-former-chat.test.mjs`). It did not run in a real dsh: not verified there.
- **Status**: COMPLETED. The release, the live copy and npm need a separate approval.

## U37 — Quote in reply works on the Damon reply cards (2026-12-23)

- **Request**: the owner reported that a text selection in a Damon reply card shows no Quote option.
- **Cause**: Quote in reply knew only the rows of dsh's chat. The cards lie over the chat and are not such rows.
- **Client**: a reply card of the feed is a quote source. The quote uses the message seq of the card, with the same rollback check as a chat row. The New label and the time are left out.
- **Right-click menu**: on dsh 0.3.0 the menu opened in the bottom right corner of the page, also in the normal chat. A menu that mounts open puts its list into the page before the box that it is anchored to. The closed menu now stays mounted, and a right-click only opens it.
- **Tests**: `test/quote-reply.test.mjs`, `test/reply-cards.test.mjs`; the new `test/browser-reply-quote.mjs` and `test/browser-quote-menu.mjs` passed on dsh 0.3.0-rc.2, 0.2.2-rc.5, 0.2.0-rc.2 and 0.2.1-rc.2. `browser-reply-quote.mjs` is red on the code before this change.
- **Tether**: no code change. Touch and hold a Damon card → Quote already quotes the topic of that card (read in `ios/Sources/UI.swift`, not tested on a phone).
- **Status**: COMPLETED. The release, the live copy and npm need a separate approval.

## U38 — The message box stays in place on the Trajectory tab (2026-12-23)

- **Request**: the owner reported that the message box moves when the Trajectory tab opens in the Damon chat.
- **Cause**: Composer Plus pads the chat at the right to make room for the status panel. On Trajectory, dsh takes the message box out of the flow, so that padding has no effect on it. The box went 143 or 166 px to the right at 1440 px, under the status panel. At 768 px it became 316 px wider, behind the panel.
- **Client**: on Trajectory the message box gets the same room as its right offset. While dsh's own Session panel is docked, dsh sets that room; the client keeps this value for Trajectory.
- **Known limit**: with dsh's Session panel docked, a reload or a resize on Trajectory loses this value. The next change to Chat then moves the box once. The same occurs when that panel opens or closes in another chat while the Damon chat is on Trajectory.
- **Tests**: `test/assistant-todos-client.test.mjs`; `test/browser-process-flow-tab.mjs` measures the box in both tabs and is red on the code before this change. Its step for a choice waited for a button that 1.46.0 removed; it now uses the decision center.
- **Tether**: no change. The phone has no status panel beside the chat.
- **Status**: COMPLETED. The release, the live copy and npm need a separate approval.

## U39 — The Damon chat opens with its cards (2026-12-23)

- **Request**: the owner reported that the chat shows for a moment before the reply cards when he opens Damon.
- **Cause**: the cards wait for the Host's answer about withdrawn messages. Until that answer, no card area was there and dsh's chat showed. With an answer that took 1.5 s, the chat showed for 2.8 s. After a page reload, the client also had to ask the Host which chat is Damon's.
- **Client**: while the answer is on its way, an empty card area hides the chat. When the request fails, the chat shows at once. When no answer comes in 8 seconds, the chat shows, and a late answer still gives the cards. The second time on a page, the cards are in the first paint.
- **After a failed request**: the next view of Damon asks again. An open view does not ask again for the same state.
- **Saved id**: the browser keeps the id of the last Damon chat. Only the places of the cards and of the status panel use it before the Host answers. Another answer corrects it, and an empty answer removes it.
- **Known limits**: the first reload in a browser without a saved id can still show the chat for a moment. A message that was rolled back in another window can show as a card for one request.
- **Tests**: `test/reply-cards.test.mjs`; the new `test/browser-reply-open.mjs` reads each frame and passed on dsh 0.3.0-rc.2, 0.2.2-rc.5, 0.2.1-rc.2 and 0.2.0-rc.2. It is red on the code before this change.
- **Older red tests**: `test/browser-reply-order.mjs` and `test/browser-reply-pages.mjs` were red before this change too. They expected buttons in the card (the status panel holds them since 2026-12-18) and a fixed number of demo replies. Both now follow the current behavior and passed on dsh 0.3.0-rc.2 and 0.2.2-rc.5.
- **Tether**: no change. The phone draws the cards in the chat list itself, so it has no hidden chat behind them (read in `ios/Sources/UI.swift`, not tested on a phone).
- **Status**: COMPLETED. The release, the live copy and npm need a separate approval.

## U40 — Automatic memory notes start on trial (2026-12-23)

- **Request**: the owner gave an X post about CLS-RSI (arXiv 2612.35114) and asked to use it in Composer Plus.
- **Code**: `index.js` (`onTrial`, `trialNotes`, `saidAgain`, the store, the prompt section, the suggestion call, the export, the copy, the merge, Improve prompt), the label **On trial** in **Open memory** and in Tether. See D27.4.
- **Python check**: `memory-candidates.py` also picks "from now on" and "bundan sonra". `aboutTrials` in `index.js` adds the messages that share words with a note on trial, so a plain repeat or a correction gets to the model. Such a message can start a call that did not run before.
- **Tests**: `test/memory-suggest.test.mjs` (the life of a note on trial), `test/project-memory.test.mjs`, `test/memory-export.test.mjs`, `test/memory-copy.test.mjs`, `test/memory-editor.test.mjs`, `test/memory-migrate.test.mjs`, `test/prompt-improve.test.mjs`, `test/browser-memory-features.mjs` `ONLY=suggest`, `MemoryEditorTests` in Tether.
- **Not measured**: how well a real model sees a repeat or a contradiction. The tests use a fake model.
- **Status**: COMPLETED. The release, the live copy and npm need a separate approval.

## U41 — Composer Plus works with dsh 0.3.0-rc.5 and 0.4.0-alpha.1 (2026-12-23)

- **Request**: the owner asked for a check of the newest dsh versions and for a fix of each part of Composer Plus that they change.
- **Cause**: 0.3.0-rc.5 changes nothing that Composer Plus uses. 0.4.0-alpha.1 separates a project from its folder (`Workspace.path` is gone), refuses the seed of `agents.create`, renames two services, answers 404 to `session/page` and shows files with CodeMirror. The table is in `COMPATIBILITY.md`.
- **Host**: the new `src/host/services.mjs` gives each project record its main folder again, so the other modules do not know the dsh version. A project with a second folder is not removed: `removeSole` reads the record again immediately before the removal. `copyChatTo` forks the chat's data and keeps the seed for older dsh. `src/desktop-request.mjs` waits for both service names. The listeners use `{ prepend: true }`.
- **Client**: Quote in the file preview reads CodeMirror (also the optional new preview of dsh 0.3), plain text and PDF pages. Continue leaves dsh's **Resume queue** button in its place. **Find in chat** leaves Cmd+F to dsh in the code preview. The task board stops the clock of a timed Computer use question while the user is in its panel.
- **Older product bugs** (all four were in 0.3.0-rc.4 too): **Copy message link** selected a row of the previous chat when the message was in another chat. **Mark all as read** did not show in the project menu since dsh 0.2.3-alpha.4. **Clean up merged worktrees** (off by default) did no work since dsh 0.2.2, because `schedule.list()` gives a page object. The model list on the phone stayed at "Loading models…", because dsh 0.3 has no `session/modelCatalog`.
- **Tether**: when dsh answers 404 to an old method name, the gateway sends the same request with the new name (`session/page` to `session/events`, `session/modelCatalog` to `models/catalog`). The list of permitted routes did not change. The iPhone app did not change.
- **Known limits**: U41 in `KNOWN_LIMITATIONS.md`.
- **Tests**: the new `test/services.test.mjs` with `test/fixtures/registry-04.mjs`; the changed unit tests are in `TEST_MATRIX.md`. The browser tests ran on both versions; U41 of `IMPLEMENTATION_PLAN.md` has the list.
- **Status**: COMPLETED. The release, the live copy and npm need a separate approval.

## Release 1.54.0 (2026-12-24)

- **Request**: the owner approved the release, the live copy, the GitHub release and npm.
- **Contents**: U35 to U41. The notes are in `release-notes.json` in 13 languages.
- **Status**: COMPLETED. The GitHub release `v1.54.0`, npm 1.54.0 and the live copy are all from commit `721d42cd`.
- **After the release**: the second release run (tag push) stopped on `write EPIPE` in `test/chat-changes.test.mjs`. The test's fake `subprocess` had no `error` listener on the child's stdin. dsh has one. Seven tests now have the same listener.
