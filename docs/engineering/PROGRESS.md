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
