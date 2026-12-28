# Test matrix

`npm test` runs `test:all` (220 checks) with empty `DSH_HOME`/`HOME`. CI: `test`, `test-node22`, `browser` (smoke: `browser-pdos.mjs`, `browser-assistant-renew.mjs`, `browser-suggestions.mjs`).

| Risk / feature | Unit / integration tests | Browser (manual unless noted) | Status |
| --- | --- | --- | --- |
| Agent profiles storage/validation/tamper | `test/agent-profiles.test.mjs`, `test/agent-profiles-client.test.mjs` | `test/browser-agent-profiles.mjs` (both RCs) | PASS |
| `@name` binding, subagent inheritance, hidden-note rejection | `test/agent-profiles.test.mjs` | `browser-agent-profiles.mjs` real `@mention` turn | PASS |
| Tool allowlist, ask/read-only policy, native deny precedence | `test/agent-profiles.test.mjs` | — | PASS |
| Profile memory isolation (`none`/`profile`/`project`) | `test/agent-profiles.test.mjs` | — | PASS |
| Profile model apply/failure note | `test/agent-profiles.test.mjs` (stub applyModel) | — | PASS |
| Audit switch/auth/validation/state tamper | `test/audit-policy.test.mjs` | `test/browser-audit-log.mjs` (both RCs) | PASS |
| Audit redaction (no values/message text/secrets) | `test/audit-policy.test.mjs` raw-log assertions | `browser-audit-log.mjs` asserts arg value absent | PASS |
| Audit hash-chain tamper/restore, no delete | `test/audit-policy.test.mjs` | — | PASS |
| Audit rotation/archive cap/export/filters | `test/audit-policy.test.mjs` | `browser-audit-log.mjs` filter/export | PASS |
| Policy precedence vs native deny/ask | `test/audit-policy.test.mjs` | `browser-audit-log.mjs` real blocked bash call | PASS |
| Settings registry/categories/toggles | `test/toggles.test.mjs`, `test/category-filter.test.mjs`, `test/feature-filter.test.mjs` | — | PASS |
| Screenshots/docs/locales/routes/Tether parity | `test/shots.test.mjs`, `test/feature-docs.test.mjs`, `test/locale.test.mjs`, `test/routes.test.mjs`, `test/readme-labels.test.mjs`, `test/tether-parity.test.mjs`, `test/browser-inventory.test.mjs` | — | PASS |
| Existing reliability/security suite | `test/pdos-*.test.mjs`, `test/watchers*.test.mjs`, `test/durable-jobs.test.mjs`, `test/jobs-*.test.mjs`, `test/removal-guard.test.mjs`, `test/assistant-guards.test.mjs`, etc. | CI smoke 3 tests | PASS (218/218) |
| Real cleanup lifecycle | `test/merged-worktree-cleanup.test.mjs` | `browser-merged-worktree-cleanup.mjs` (earlier U16) | PASS |
| Channels (Slack/Telegram) | none | none | DEFERRED |
| Task board profile assignment/filter | `test/task-board.test.mjs`, `test/task-board-client.test.mjs`, `test/agent-profiles.test.mjs` | — | PASS (U19) |
| Profile automation (watchers, schedule, secret scope, board default project) | `test/agent-profiles.test.mjs`, `test/profile-schedules.test.mjs`, `test/secret-input.test.mjs`, `test/watchers.test.mjs`, `test/task-board-client.test.mjs`, `test/agent-profiles-client.test.mjs` | `test/browser-agent-profiles.mjs` (existing) | PASS (U22) |
| Audit follow-ups (approval resolution, source ids, move-rule, verify/repair) | `test/audit-policy.test.mjs` | `test/browser-audit-log.mjs` (existing) | PASS (U23) |
| Diagnostics (on-by-default desktop switch, saved off stays off, metadata-only allowlist, export, redaction, tamper) | `test/diagnostics.test.mjs`, `test/diagnostics-client.test.mjs` | `test/browser-diagnostics.mjs` (manual, 0.2.0-rc.2 SHOT=1, 0.2.2-rc.5 no SHOT) | PASS (U24) |
| Turn duration (completed turns h/m/s, non-completed hidden, switch) | `test/turn-duration-client.test.mjs` | `test/browser-turn-duration.mjs` (manual, 0.2.0-rc.2 SHOT=1, 0.2.2-rc.5 no SHOT) | PASS (feature request) |
| Project search menu item (no sidebar message icon) + unclipped project dropdown + legacy fallback | `test/assistant-todos-client.test.mjs`, `test/project-tools.test.mjs`, `test/locale.test.mjs`, `test/feature-docs.test.mjs`, `test/tether-parity.test.mjs` | `test/browser-assistant-todos.mjs` (copyProjectPath/projectPin off, 0.2.0-rc.2 PASS), `browser-card-stack.mjs`, `browser-project-pin.mjs` (0.2.0-rc.2 all PASS; 0.2.2-rc.5 project-pin/card-stack PASS) | PASS (U27 / 1.50.1–1.50.2) |
| Status panel hover-only card growth (hovered/focused/open-menu card only, click-safe hold) | `test/assistant-todos-client.test.mjs`, `test/has-selectors.test.mjs` | `test/browser-panel-narrow.mjs` (manual, 0.2.0-rc.2 and 0.2.2-rc.5 PASS) | PASS (1.50.3) |
| UI animations (uiMotion: one-shot transitions, off switch, prefers-reduced-motion) | `test/ui-motion.test.mjs`, `test/toggles.test.mjs`, `test/shots.test.mjs`, `test/feature-docs.test.mjs`, `test/tether-parity.test.mjs` | `test/browser-motion.mjs` (manual, 0.2.0-rc.2 SHOT=1, 0.2.2-rc.5 no SHOT PASS) | PASS (1.51.0) |
| U29 Damon autonomy, critical items, single approval, project panel, compact canvas, native quote pill, memory suggestions (1.52.0) | `test/assistant-queue-dispatch.test.mjs`, `test/assistant-queue-start.test.mjs`, `test/removal-guard.test.mjs`, `test/assistant-todos-client.test.mjs`, `test/decision-dialog.test.mjs`, `test/status-canvas.test.mjs`, `test/quote-reply.test.mjs`, `test/toggles.test.mjs`, `test/feature-docs.test.mjs`, `test/tether-parity.test.mjs` | `browser-quote-menu.mjs`, `browser-card-stack.mjs`, `browser-assistant-todos.mjs`, `browser-status-canvas.mjs`, `browser-suggestions.mjs`, `browser-panel-narrow.mjs`, `browser-running-filter.mjs` (updated; local run blocked by macOS user-session Chrome launch; CI smoke runs 0.2.1-rc.2) | PASS (unit 220/220; browser unrun locally) |
| Status panel Problem title Full text / Show less fold + tab persistence + one-time Sorun switch | `test/assistant-todos-client.test.mjs`, `test/approve-button.test.mjs` | `test/browser-dismiss-task.mjs` (manual, 0.2.0-rc.2 and 0.2.2-rc.5 PASS); `browser-panel-narrow.mjs` both RCs PASS; `browser-assistant-todos.mjs` 0.2.0-rc.2 PASS, 0.2.2-rc.5 pre-existing red on main `f7219e71` (auto-queue ledger `uncertain`) | PASS (1.51.0) |
| U35 Automatic memory notes saved without a question (all or none, withdrawn message, switch, only typed messages) | `test/memory-suggest.test.mjs`, `test/toggles.test.mjs` | `test/browser-memory-features.mjs` `ONLY=suggest` (manual, 0.3.0-rc.2 and 0.2.2-rc.5 PASS) | PASS (1.54.0) |
| U36 Damon virtual memory: a rolled-back message does not go to the model and leaves the archive (both markers, `/compact`, fork, older chats, failed deletion, new chat) | `test/corvid-memory.test.mjs` | `test/browser-corvid-memory.mjs` (manual, real `corvidkv`, 0.3.0-rc.2 and 0.2.2-rc.5 PASS) | PASS |
| U36 New Damon chat: no read of an unchanged old log, and parts of a fixed size for a live old chat (live and saved old chat, read error, failed removal, stop, fork, three chats, long line, late rollback in an older chat, no token, damaged log, the plugin holds one saved log) | `test/corvid-former-chat.test.mjs` | not run in a real dsh; dsh's own cache is not in the test | PASS |
| U37 Quote in reply on the Damon reply cards (floating button, right-click menu at the pointer, whole card, triple click, two cards, withdrawn or not ready, switch off) | `test/quote-reply.test.mjs`, `test/reply-cards.test.mjs` | `test/browser-reply-quote.mjs` (red on `df2c8d54`) and `test/browser-quote-menu.mjs` (manual, 0.3.0-rc.2, 0.2.2-rc.5, 0.2.0-rc.2 and 0.2.1-rc.2 PASS) | PASS |
| U38 The message box stays in place on the Trajectory tab of the Damon chat (1440 and 768 px; dsh's Session panel docked and closed; another chat width; back from another chat; reload with that panel closed) | `test/assistant-todos-client.test.mjs` | `test/browser-process-flow-tab.mjs` (red on `8ea88c3e`; manual, 0.3.0-rc.2, 0.2.2-rc.5, 0.2.1-rc.2 and 0.2.0-rc.2 PASS) | PASS |
| U39 The Damon chat opens with its reply cards: no frame shows the chat first (first and second view, reload, slow Host answer, Damon at work, a new view after a failed request, back from Trajectory; the chat shows when the answer fails or stays out, with Show the chat and with the feature off) | `test/reply-cards.test.mjs` | `test/browser-reply-open.mjs` (red on `2e2eea01`; manual, 0.3.0-rc.2, 0.2.2-rc.5, 0.2.1-rc.2 and 0.2.0-rc.2 PASS) | PASS |
| U40 Automatic memory notes are on trial first: not in the prompt or the AGENTS.md export, only their number; lasting when the user says it again in another chat or on another day, at once for a rule or a change of a lasting note; a message that contradicts one removes it (same message twice, same chat on the same day, fork, copy, merge, Open memory, Improve prompt) | `test/memory-suggest.test.mjs`, `test/project-memory.test.mjs`, `test/memory-export.test.mjs`, `test/memory-copy.test.mjs`, `test/memory-editor.test.mjs`, `test/memory-migrate.test.mjs`, `test/prompt-improve.test.mjs` | `test/browser-memory-features.mjs` (`ONLY=suggest`, manual, 0.3.0-rc.2 and 0.2.2-rc.5 PASS) | PASS |
| U41 dsh 0.3.0-rc.5 and 0.4.0-alpha.1: the folder of a workspace, a project with more folders stays, the copy of a chat, the renamed services, `session/page`, the model list of the phone, Quote in the file preview, Resume queue, find in the code preview, the timed Computer use question; Copy message link, Mark all as read and Clean up merged worktrees | `test/services.test.mjs` (new), `test/pdos-routes.test.mjs`, `test/branch-tree.test.mjs`, `test/worktree-chats.test.mjs`, `test/default-workspace.test.mjs`, `test/merged-worktree-cleanup.test.mjs`, `test/desktop-request.test.mjs`, `test/tether-gateway.test.mjs`, `test/preview-quote.test.mjs`, `test/continue.test.mjs`, `test/find-in-chat.test.mjs`, `test/task-board-client.test.mjs`, `test/message-link.test.mjs`, `test/mark-read.test.mjs`, `test/toggles.test.mjs` | The browser tests on both versions (manual; the list is in U41 of `IMPLEMENTATION_PLAN.md`) | PASS |
| Modular split / architecture gate (manifest concat, cycles/boundaries, routes, audit order) | `test/architecture.test.mjs`, `scripts/build-client.mjs --check`, `scripts/build-locales.mjs --check` | — | PASS (U25) |
| Live-copy check includes `src/**` and rejects symlinks | `test/live-copy-check.test.mjs` | — | PASS (U25) |

## Evidence commands run for U17/U18

- `node test/agent-profiles.test.mjs`
- `node test/agent-profiles-client.test.mjs`
- `node test/audit-policy.test.mjs`
- `npm test` → `test:all: 212/212 passed in 160s (4 jobs)`
- `PLAYWRIGHT=... SHOT=1 node test/browser-agent-profiles.mjs .../dsh-0.2.1-rc.2/.../bin.js` (screenshot)
- `PLAYWRIGHT=... node test/browser-agent-profiles.mjs .../dsh-0.2.1-rc.2/.../bin.js` and `dsh-0.2.0-rc.2`
- `PLAYWRIGHT=... SHOT=1 node test/browser-audit-log.mjs .../dsh-0.2.1-rc.2/.../bin.js` (screenshot)
- `PLAYWRIGHT=... node test/browser-audit-log.mjs .../dsh-0.2.1-rc.2/.../bin.js` and `dsh-0.2.0-rc.2`

## Evidence commands run for U22–U26

- `node test/profile-schedules.test.mjs`, `node test/secret-input.test.mjs`, `node test/watchers.test.mjs`, `node test/agent-profiles.test.mjs`, `node test/agent-profiles-client.test.mjs`, `node test/task-board-client.test.mjs`
- `node test/audit-policy.test.mjs`, `node test/diagnostics.test.mjs`, `node test/diagnostics-client.test.mjs`, `node test/turn-duration-client.test.mjs`
- `node scripts/build-client.mjs --check`, `node scripts/build-locales.mjs --check`, `node test/architecture.test.mjs`, `node test/live-copy-check.test.mjs`
- `node test/toggles.test.mjs`, `node test/shots.test.mjs`, `node test/feature-docs.test.mjs`, `node test/routes.test.mjs`, `node test/readme-labels.test.mjs`, `node test/tether-parity.test.mjs`, `node test/locale.test.mjs`, `node test/meta.test.mjs`
- `PLAYWRIGHT=... SHOT=1 node test/browser-diagnostics.mjs .../dsh-0.2.0-rc.2/.../bin.js` (screenshot 59,034 bytes; title/switch/sections captured)
- `PLAYWRIGHT=... SHOT=1 node test/browser-turn-duration.mjs .../dsh-0.2.0-rc.2/.../bin.js` (screenshot 3,214 bytes)
- `npm test` → `test:all: 218/218 passed` (final run after review fixes and before release commit)
- `node scripts/bench-agent-layer.mjs` → see `PERFORMANCE.md`

- U27 (1.50.1): `node test/assistant-todos-client.test.mjs`, `node test/locale.test.mjs`, `node test/feature-docs.test.mjs`, `node test/tether-parity.test.mjs`, `node test/toggles.test.mjs`, `node test/shots.test.mjs`; browser `browser-assistant-todos.mjs`, `browser-card-stack.mjs`, `browser-project-pin.mjs` on 0.2.0-rc.2 PASS, and `browser-project-pin.mjs`/`browser-card-stack.mjs` on 0.2.2-rc.5 PASS; `npm test` 218/218.
