# Roadmap (remaining work after U17/U18)

1. **8B.4 Slack/Telegram channels (P2, DEFERRED)** — needs bot credentials, allowlist, thread↔project/chat mapping, rate limit/replay protection, approval card integration, redaction, and an offline test harness (fake Slack/Telegram endpoints). Prerequisites (profiles, audit, approval consolidation) now exist. Do not ship without a threat model and default-off switch.
2. **8B.3 task-board profile assignment/filter (P1 gap)** — add `profileId` to board-chat records and card UI/filter, plus tests; currently profiles bind only through `@name` messages.
3. **8B.3 profile automation fields (P2 gap)** — wire `defaultProjectId` and `watchers` to project selection/watcher rules, and define optional secret scope; currently stored but unused.
4. **Phase 1 modular split (P1 architecture gap)** — extract Host route/feature registrars and client feature blocks into modules with a cycle/boundary check; preserve dsh single-entry bundle format and tests.
5. **Phase 11 diagnostics (P2 gap)** — unified diagnostics view/export (storage health, switch states, audit integrity, watcher/job status) with redaction.
6. **Audit follow-ups (P3)** — record eventual approval resolution/approver for `ask` decisions; map watcher/job source ids when available; optional log repair/verify CLI; make policy rule ordering explicit in UI.
7. **Release** — version bump, 13-language notes, CI, GitHub release, npm publish, live copy update per AGENTS.md after this change set is committed and approved.
