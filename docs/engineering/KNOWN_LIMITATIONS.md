# Known limitations

## Agent profiles (U17/U19/U22)

- Binding happens when a user message **starts with** `@name`, when a profile is assigned on the task board, when a watcher plan rule is listed in the profile's `watchers`, or when the profile's weekly schedule creates its dedicated chat. A later `@name` message can switch the chat's binding while the board card keeps its board assignment; clear the card or send `@name` again to change it. Tether's task board shows the same cards without profile controls.
- `defaultProjectId` is used for the profile's schedule chat (first project when empty or missing) and for the task board's New task when All projects is selected and a profile filter is active; it does not change dsh's global default workspace.
- A profile's `watchers` list binds its matching watcher plan chats to the profile; an explicit `@name` later can rebind the chat. A failed `/plan` or later dispatch setup rolls the binding back.
- `secretScope: 'none'` refuses `request_secret` before an ask opens; `'session'` (default) keeps the existing behavior. Subagents inherit the root profile.
- Weekly `schedule` needs dsh's Automation schedule service (`schedule` service) and creates one dsh task plus a dedicated chat in the default project; edits recreate the task, removal/profile removal/switch-off delete it. If the schedule service is missing or deletion fails, the entry is kept with an error and retried on the next profile change or Host start. A failed rollback save can leave disk state ahead until the next successful save. Profile `model` is applied best-effort to the schedule chat (failure is logged, not shown as a note).
- Profile model application in the `@name` path is best-effort; a failure is reported in the hidden profile note but does not block the turn.
- Turning the switch off clears bindings and stops enforcement, and removes profile schedule tasks, but keeps profile records (turning it on again starts with no bindings).
- Profile instructions are trusted configuration and are stored in `agent-profiles.json`; do not put secrets in them.
- No Tether UI; desktop-only route and switch.

## Action audit log and policy editor (U18/U23)

- Log entries store argument hash and non-sensitive key names only, never values; project folder basename, chat id, profile name, source/sourceId and redacted reason are visible and may be sensitive.
- Redaction is pattern-based (tokens, Bearer, key=value secrets); it cannot guarantee removal of personal names or paths.
- An `ask` decision at pre-execute time still records `approver: pending`; the later `approval/asked` + `approval/decided` events append a follow-up `type: 'approval'` event with `approver: user` or `auto` (Auto review) and `system` for cancelled. Matching uses the explicit `callId` exactly; without one it falls back to the newest pending ask in the chat with the same tool. Stale pending asks clear on `tool/result` and `turn/end`; an approval event whose call never asked through the audit hook is not recorded.
- Watcher/job/schedule sources carry `sourceId` when the Host resolver knows it (`watcher:<ruleId>` or job id); profile events use their own source kinds.
- Active file rotates at 256 KiB; max 32 archive files; when full, new events are not recorded (`full:true`) and the user must export/remove files manually. The plugin never deletes logs.
- A tampered/non-private log fails integrity and blocks new appends. `node scripts/audit-log.mjs verify|repair [--home <dsh home>]` verifies without printing events; `repair` moves `events*.jsonl` into an owner-only `audit/broken-<timestamp>/` folder (never deletes/rewrites events) and returns `ok:true` only when a fresh verify passes. Run `repair` while dsh is stopped: a live Host keeps its chain position in memory.
- Policy rules use first-match order and `*`/`?` patterns; rules can be reordered with up/down (`move-rule`) and cannot loosen native deny/ask or Protected files/Blocked commands. Built-in rules are listed read-only in the UI.
- No Tether UI/export; desktop-only route and switch.

## Diagnostics (U24)

- On by default since 1.53.0 and desktop-only (route not in Tether `PLUS`). Shows only metadata for a fixed allowlist of `storages/dsh-composer-plus/` files/dirs (kind, size, private flag, checksumOk for profiles/bindings/audit state), Host switch states, audit status and watcher/job counts. It never shows file contents, secrets, chat text, project/chat/profile ids or absolute paths; fixed relative storage names are shown.
- Error text is generic/redacted; job `lastError` keys are limited to short fixed code characters and 32 distinct keys. Watcher storage internals, PDOS task details and logs are not collected.
- The route's `?action=export` returns the Host view only; the Settings panel's downloaded JSON additionally merges the browser feature switch snapshot. Storage health checks checksums only for profile/bindings/audit state; other files report metadata only.

## Turn duration (feature request)

- Desktop chat only: the hover info row under dsh replies has no phone counterpart. Reads dsh's turn-tail start/end times from the open chat; only completed turns show a duration (aborted, failed, blocked, stopped or unknown turns show nothing). Minimum shown duration is 1 s (as dsh's own run duration); unknown message ids or missing times show nothing. No Host route or storage.

## Overall program gaps

- Slack/Telegram channels (8B.4) are DEFERRED.
- Phase 1 modular split is PARTIAL: the client is generated from manifest fragments and Host leaf modules are extracted with an architecture gate, but `client.js` is still one bundle and `index.js` remains large; closure-based extraction and lazy language loading are not done.
- Phase 19 full seven-role independent review board was not run; three read-only review passes (security, correctness, docs/tests) on the U22–U25 diff are recorded in `PROGRESS.md`/`FINAL_REPORT.md`.
- PDOS stall/spend limits, cross-process locking, and model self-report verification limits remain as documented in `AGENT_RELIABILITY.md`.
- No new browser-level release speed claim was measured; the new `scripts/bench-agent-layer.mjs` is an in-process microbenchmark of the profiles/audit tool gate only (see `PERFORMANCE.md`).

## U29 (1.52.0)

- Auto queue auto-dispatch skips items whose text looks like a live deploy (they stay queued and need explicit approval); a completed backlog turn that calls no tool marks its entries uncertain and does not retry them automatically. Exact queue-authorized chat_new bypasses only Composer Plus's own ask card; native permissions/sandbox and native asks/denies stay.
- Noncritical decisions with options are refused by todo_list_add with guidance to mark critical or apply the recommended option; existing noncritical decisions/notes stay on the Host list but are hidden by the panel.
- Routine removal allows only plain non-force git branch -d/--delete (not main/master/current) and git worktree remove (not force); all other branch/worktree removals still need a typed approval.
- Native selection Quote pill and composer quote chip exist on dsh 0.2.2+; older dsh and file previews use the plugin's floating button and 2,000-character cap. Tether has no selection pill/native chip yet (gap in tether/FEATURES.md).
- On a Damon reply card, Quote in reply uses the plugin's floating button on every dsh, because dsh shows its own pill only over its chat column. It does not work over two cards. The canvas has no quote, because the message box is hidden while the canvas is open.
- The phone has no manual Suggest for memory button. Since 1.54.0 it needs none: the Host saves the automatic notes by itself, and the phone shows them in Project memory.
- An automatic memory note is on trial until the user says the same thing again (U40). The chat's model decides if it is the same thing, so it can miss a repeat or see one that is not there. No test measures how often. The model gets a repeat or a correction only when the Python check picks the message, or when the message shares words with the note (two, or one with a weak sign; the first 5 letters of a word count). A repeat in quite other words is not seen. A text without spaces between its words (Chinese, Japanese) is one long word, so there only the Python check picks a message. One call shows at most 16,000 characters of notes on trial. A note on trial has no end date. The automatic call never changes a lasting note, so an old decision can stay next to the new one. The notes that an older version saved are lasting.
- Automatic memory notes (1.54.0) are saved without a check by the user, so a note can be wrong. The first message of a chat that Composer Plus itself starts (for example New worktree) is not read. A call that fails, or that dsh's quit cuts, is not repeated.
- Damon virtual memory compares a rolled-back message with the archive by its text. After the first check of a chat, it does not read the older Damon chats again: when an older Damon chat has a message with exactly the same text, that page is deleted too.
- The first check of a new Damon chat reads only the events of the older Damon chats that came after their last check. Two cases still cost the size of an old log. When a rollback came after that check, the old logs are compared in parts of 2,000 events. When an old chat is not live (after a restart of dsh) and its log changed, dsh decodes the whole saved log. Composer Plus holds at most one saved log at a time, but dsh keeps the last decoded logs in its own cache (`preparedSessionCacheSize`: 1 in the settings of Composer Plus, 5 in dsh). So two or more decoded logs can be in memory while dsh reads the next one. dsh before 0.4 cannot show that a saved log did not change, so there the newest older chat is always read when it is not live, and a late rollback in the chats before it is not seen until dsh gives a token. A late rollback in a Damon chat that was already replaced before this update is not seen either.
- Local U29 browser tests and real dsh 0.2.0-rc.2/0.2.1-rc.2 runs were blocked in the authoring session by a broken macOS Directory Services lookup (os.userInfo ENOENT, Chromium bootstrap_check_in); CI browser smoke covers 0.2.1-rc.2.

## U41 (dsh 0.3.0-rc.5 and 0.4.0-alpha.1)

- A compaction takes the messages before it out of the model context. Composer Plus refuses a Turn rollback on such a message ("this message is no longer in the model context"). This is not new in dsh 0.4: 0.2.2-rc.5 and 0.3.0-rc.4 do the same.
- dsh 0.3.0-rc.4 and later reject a Computer use question by themselves after some seconds. The Mac shows the time that is left, and the task board stops it while the user is in its panel. The phone shows no time (gap in `tether/FEATURES.md`).
- dsh 0.4 names no line in the page for its code preview. Quote reads the lines from CodeMirror's own `cmTile` view. Without that field, the quote has only the lines that are drawn on the screen and the file name, with no line number.
- Projects that share one folder (dsh 0.4 permits it) share one Damon marker, because Composer Plus stores the marker for the folder.
- Some dsh texts have no Turkish, Brazilian Portuguese, Korean, Indonesian, Vietnamese or Hindi translation, so they show in English. A rough count gave about 450 texts in 0.3.0-rc.5 and about 670 in 0.4.0-alpha.1.
- Not verified on 0.4.0-alpha.1: a backup of 0.4 that an older dsh opens, the token count of `goalUsage`, the new helper model calls of dsh in Watchers, and Protected files in the additional folders of an environment.
