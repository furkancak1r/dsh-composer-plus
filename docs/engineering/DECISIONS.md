# Decisions (ADR-style, U17/U18)

## D17.1 — Profiles bind by explicit `@name` in a user message

- Context: profiles need to be selectable without adding a new chat creation flow; dsh has no plugin slot for chat profile assignment.
- Decision: a user message whose trimmed text starts with `@name` binds the profile to the root chat; a later `@name` switches it. Hidden `composer-plus-*` messages cannot bind. Subagents inherit the root chat binding. Unknown names are ordinary text.
- Consequence: no accidental binding from text that merely mentions `@name` mid-sentence; task-board assignment/filter remains separate future work. Binding is stored in `agent-profile-bindings.json` and cleared when the switch turns off or the profile is removed.

## D17.2 — Profile memory isolation by scope

- Decision: `none` disables memory tools and prompt section; `profile` uses `memory/profiles/<id>` (own store and scope, no project/global mix); `project` keeps existing project memory behavior.
- Consequence: switching a chat between profiles does not share profile notes; review is skipped for non-project scopes to avoid leaking project context into profile memory.

## D17.3 — Profiles only narrow native permissions

- Decision: tool allowlist and approval policy are enforced at `tools/pre-execute` before approvals; native deny/ask decisions are never loosened; model apply is best-effort with failure shown in the hidden profile note.
- Consequence: profile config cannot grant capabilities dsh would refuse; a profile with `read-only` still allows read/web tools listed in its allowlist.

## D18.1 — Audit log is append-only hash-chained JSONL, never deleted by the plugin

- Decision: per-line SHA-256 chain over payload + previous hash; archives `events.N.jsonl`; rotation at 256 KiB; stop appending at 32 archives (`full:true`) instead of deleting; no delete/clear route/UI; tamper/non-private fails closed and blocks new appends.
- Consequence: disk usage is bounded without data loss; repair/removal is a manual owner action; export still works when integrity fails so evidence can be preserved.

## D18.2 — Audit never stores argument values or message text

- Decision: record `argsHash` (SHA-256) and non-sensitive argument key names only; reasons pass pattern redaction; project basename/chat id/profile/source are recorded for filtering.
- Consequence: some sensitive context (project folder name, paths in reasons) can still appear; documented as a limit. If richer summaries are needed later, they must be redacted allowlist fields, not raw values.

## D18.3 — Policy rules run after native gates and cannot loosen them

- Decision: audit hook wraps `next()`; deny stays deny; ask stays ask unless policy blocks; policy `ask` upgrades allow; policy `allow` never downgrades native ask/deny. First matching pattern rule wins (patterns support `*`/`?`).
- Consequence: built-in Protected files, Blocked commands and native approvals remain authoritative; the policy editor only adds restrictions or keeps allowed calls.

## D18.4 — Audit installed last tool gate in `apply()`

- Decision: `installAuditPolicy` runs after every other tool-gate install so its prepended `tools/pre-execute` wrapper sees every built-in gate's final decision; only the read-only `installDiagnostics` route installer follows it.
- Consequence: ordering is a maintenance invariant; `test/architecture.test.mjs` asserts no other `install*` follows audit except diagnostics and that its `tools/pre-execute` registration uses `{ prepend: true }`.

## D8B.4 — Slack/Telegram channels deferred

- Decision: do not implement 8B.4 in this pass.
- Reason: external credentials and bot/socket infrastructure, new network surface, allowlist/replay/rate-limit/thread-mapping security requirements, and no offline integration harness. Profiles + audit are now available as prerequisites.
- Consequence: feature remains absent; documented in `KNOWN_LIMITATIONS.md` and `ROADMAP.md`; acceptance for channels is not claimed.

## D1 — Modular split of client/index done incrementally

- Decision: new Host features live in `src/*.mjs`; U25 splits the client byte-preservingly into `src/client/*.js` fragments with a manifest + `scripts/build-client.mjs`, extracts Host leaf modules (`host/tools`, `secrets`, `default-workspace`, `send-first`), and adds `test/architecture.test.mjs`; closure-based client extraction and full `index.js` decomposition remain future work.
- Reason: high regression risk in a 7 MB client single-entry bundle; byte-identical fragments keep all existing tests and the dsh single-entry format while allowing boundary/cycle checks.
- Consequence: architecture criterion remains PARTIAL but is now gated; recorded in `AUDIT.md` and `ROADMAP.md`.

## D22.1 — Profile secret scope `session|none`

- Decision: default `session` keeps the existing `request_secret` behavior; `none` refuses the tool before an ask opens. Legacy records without the field normalize to `session`.
- Consequence: a profile can narrow secret access but cannot grant it beyond the Host switch; subagents inherit the root profile scope.

## D22.2 — Profile weekly schedule = one dsh Automation task per profile

- Decision: a profile with `schedule: {time, weekdays, prompt}` gets one task through dsh's schedule service (both edit and delete service shapes) delivering to a dedicated chat in `defaultProjectId` or the first project; the chat is bound to the profile and its model applied best-effort.
- Consequence: dsh's Automation service is required; when it is absent or deletion fails the entry and error are kept and retried on the next profile change/start instead of forgetting an active task; create/bind/save failures roll back the new task and binding.

## D22.3 — Profile watcher binding and board default project

- Decision: a watcher plan rule listed in a profile's `watchers` binds the plan chat to the profile with `source: watcher:<ruleId>`; binding rolls back on `/plan` or setup failure. Task board New task uses the active profile's `defaultProjectId` when All projects is selected and a profile filter is active, else the existing default.
- Consequence: explicit Host binding substitutes for the human `@name` mention; a later `@name` can still rebind.

## D23.1 — Audit approval resolution, source ids, rule order and repair

- Decision: `approval/asked` + `approval/decided` append a follow-up `type: 'approval'` event (original ask remains `approver: pending`); explicit `callId` must match exactly, stale asks clear on `tool/result`/`turn/end`; cancelled outcomes use `approver: system`; `sourceId` carries watcher/job/schedule ids; `move-rule` reorders first-match rules with rollback/audit; `scripts/audit-log.mjs verify|repair` is metadata-only and repair moves files to `audit/broken-<timestamp>/` without deleting, returning ok only after a fresh verify (run with dsh stopped).
- Consequence: audit records explain who allowed/denied an ask and where it came from without changing append-only events; live repair remains an operator action.

## D24.1 — Diagnostics is metadata-only and allowlisted

- Decision: diagnostics is desktop-only and, since 1.53.0, on by default (the owner's choice, 2026-12-23; before that it was off by default). A saved off stays off, and a damaged settings file answers 503. Diagnostics reports only a fixed allowlist of `storages/dsh-composer-plus/` metadata, known Host switch states, audit status and sanitized watcher/job counts; no contents, secrets, chat/project/profile ids or absolute paths. Settings export merges browser switches; route export returns Host view only.
- Consequence: diagnostics is useful for support without becoming a data exfiltration path; storage checksums cover only profiles/bindings/audit state.

## D25.1 — Turn duration only for completed turns

- Decision: the hover info row shows a duration only when dsh's turn-tail reason kind is `completed`; aborted/failed/blocked/stopped/missing reasons show nothing. Duration is clamped to at least 1 s and formatted h/m/s with localized units; index built once per chat snapshot.
- Consequence: stopped turns never look like completed runs; desktop only, client-only on-by-default switch, no Host route/storage.

## D25.2 — Byte-preserving client fragments + Host leaf extraction

- Decision: `client.js` is concatenated byte-for-byte from `src/client/manifest.json` fragments; `build-locales` writes the language fragment then rebuilds; Host leaf modules are extracted and re-exported from `index.js`; architecture gate checks boundaries/cycles/order; live-copy-check covers `src/**` and rejects non-regular entries.
- Consequence: future client edits target fragments and run `npm run build:client`; live copy updates must copy the whole `src/**` closure from one main commit.

## D26.1 — Three independent read-only review passes

- Decision: U26 used three read-only reviewers (security, correctness/edge cases, docs/tests/compat) instead of a full seven-role board; all P1/P2 findings and applicable P3 fixed with tests.
- Consequence: Phase 19 remains PARTIAL (full seven-role board not run); findings/fixes recorded in `PROGRESS.md`.

## D27.1 — Work-continuing features on by default (2026-12-23)

- Decision: the owner asked that the features that keep work going start by themselves. `assistantAutoQueue`, `assistantNotify`, `goalContinue`, `resumeAfterRestart`, `pdos`, `watchers`, `durableJobs`, `memorySuggest`, `virtualMemory`, `projectMemory` and `plannedSteps` are on by default. A missing settings file means on, and a saved off stays off. `mergedWorktreeCleanup` stays off by default by the owner's explicit choice.
- Consequence: `OFF_BY_DEFAULT` has 12 ids (`diagnostics` left the list on the same day, see D24.1); the other 11 features start without a click, and a user can still switch each one off in Settings.

## D27.2 — Automatic memory notes are saved without a question (2026-12-23)

- Decision: the owner asked that Composer Plus saves the suggested notes by itself, without a window. This replaces the decision of `f253aceb` (2026-12-18), which saved a note only after **Accept**.
- Rules: the Host reads only messages that the user typed (`humanPrompt`), because nobody checks the notes. All notes of a turn are saved, or none. A withdrawn message, the feature switch and "memory off for this chat" stop a running call. A new turn does not stop it: its messages are read when that call ends.
- Consequence: the dialog, the watcher, the confirmation of the switch and the GET method of `memory-suggest` are gone. The manual POST of `memory-suggest` stays for clients. The user corrects or removes a note in **Open memory**. Each note keeps its chat and message as the source, and the journal actor is `suggest`.

## D27.3 — A rolled-back message leaves Damon virtual memory (2026-12-23)

- Decision: a message that a rollback withdraws after its copy does not go to the model again, and the next run deletes its page from the archive. Both markers count (`composer-plus-rollback`, `dsh-rewind`). dsh's `/compact` does not count.
- Rules: a page has only its text, so the comparison is by text, and a page stays when a kept message has the same text. The first check of a chat also reads the Damon chats before it. No note goes to the model before that check. Until the page is deleted, or when the deletion fails, the pre-step hook leaves the page out.
- Consequence: `corvid-bridge.py` has a `forget` operation, `corvid-state.json` keeps the chat id and the newest checked marker, and a new Damon chat is copied from its start.
- Change (2026-12-28, issue #39): `corvid-state.json` also keeps the position of the last complete check. The first check of a new Damon chat starts there in the older chat, reads a live chat in parts, and compares the logs only when a rollback gives a text to remove.

## D27.4 — An automatic memory note is on trial first (2026-12-23)

- Decision: the owner asked to use the idea of [CLS-RSI](https://arxiv.org/abs/2612.35114): a lesson of one event does not go into the text that every chat loads. An automatic note has `trial: yes`. It stays out of the prompt and of the AGENTS.md export, and `memory_recall` finds it. This changes D27.2: the notes are still saved without a question, but each one starts on trial.
- Rules: a note becomes lasting when the user says it again in another chat or on another day. A fork on the same day does not count, because the same message can be written again there. A note that came from a fork has the tag `fork: yes`, so a repeat in the parent chat on that day does not count too. A rule for the future, or a message that changes what a lasting note says, is lasting at once. A message that contradicts a note on trial removes it. The automatic call never changes a lasting note. A save by the user's own request is lasting. Improve prompt gets no note on trial: the user sends the improved text as an own message, which would confirm the note. A message that shares words with a note on trial goes to the model also when the Python check drops it.
- Not done: the paper counts the tasks that a lesson repairs and the tasks that it breaks. That needs a result that a program can check, and a chat has none. The gain of the paper is not verified for Composer Plus. The main text of the paper was read, the appendices were not.
- Consequence: no new feature id, switch or model call. Notes that an older version saved stay lasting.
