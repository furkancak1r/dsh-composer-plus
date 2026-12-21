# Known limitations

## Agent profiles (U17)

- Binding happens when a user message **starts with** `@name` or when a profile is assigned on the task board; the board's profile assignment binds the profile to that chat and the board's profile filter shows only one profile's cards (kept per device). A later `@name` message can switch the chat's binding while the card keeps its board assignment; clear the card or send `@name` again to change it. Tether's task board shows the same cards without profile controls.
- `defaultProjectId` and `watchers` are stored with a profile but do not automatically select a project or attach watcher rules.
- No schedule/automation field and no optional secret scope.
- Subagents inherit the root chat's profile binding; they cannot pick a different profile.
- Model application is best-effort; a failure is reported in the hidden profile note but does not block the turn.
- Turning the switch off clears bindings and stops enforcement, but keeps profile records (turning it on again starts with no bindings).
- Profile instructions are trusted configuration and are stored in `agent-profiles.json`; do not put secrets in them.
- No Tether UI; desktop-only route and switch.

## Action audit log and policy editor (U18)

- Log entries store argument hash and non-sensitive key names only, never values; project folder basename, chat id, profile name and redacted reason are visible and may be sensitive.
- Redaction is pattern-based (tokens, Bearer, key=value secrets); it cannot guarantee removal of personal names or paths.
- `approver` for an `ask` decision is recorded as `pending`; later user approval/denial resolution is not observed.
- Watcher/job source id is not mapped yet; `source` distinguishes main/subagent/profile only.
- Active file rotates at 256 KiB; max 32 archive files; when full, new events are not recorded (`full:true`) and the user must export/remove files manually. The plugin never deletes logs.
- A tampered/non-private log fails integrity and blocks new appends until repaired or removed; there is no repair CLI.
- Policy rules use first-match order and `*`/`?` patterns; rules cannot loosen native deny/ask or Protected files/Blocked commands. Built-in rules are listed read-only in the UI.
- No Tether UI/export; desktop-only route and switch.

## Overall program gaps

- Slack/Telegram channels (8B.4) are DEFERRED.
- Phase 1 modular architecture split of `client.js`/`index.js` is PARTIAL; only Host modules were extracted.
- Phase 11 unified diagnostics/observability is PARTIAL.
- Phase 19 full multi-role independent review board was not run; a single read-only review pass is recorded in `PROGRESS.md`/`FINAL_REPORT.md`.
- PDOS stall/spend limits, cross-process locking, and model self-report verification limits remain as documented in `AGENT_RELIABILITY.md`.
- No new release-level performance benchmark was run for U17/U18; existing `PERFORMANCE.md` baseline stands.
