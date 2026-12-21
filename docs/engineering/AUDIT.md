# Gap audit against the `/goal` attachment

Statuses: `VERIFIED` = implemented and checked by tests; `PARTIAL` = useful part shipped with named gaps; `DEFERRED` = intentionally not implemented, with reason; `COMPLETED` = implementation + evidence complete.

| Area | Spec reference | Status | Evidence / gap |
| --- | --- | --- | --- |
| Baseline, risk register, regression safety | Phase 0 | VERIFIED | `BASELINE.md`, `TEST_MATRIX.md`; 212/212 tests after U17/U18. |
| Modular architecture (client/index split) | Phase 1, success criterion "Mimari" | PARTIAL | Host modules under `src/` (`pdos`, `watchers`, `jobs-host`, `merged-worktree-cleanup`, `agent-profiles`, `audit-policy`); `client.js` and `index.js` remain monolithic. No dependency-cycle gate yet. |
| Security and threat model | Phase 2 | VERIFIED | `THREAT_MODEL.md`, `SECURITY.md`; native gates remain outermost/last as designed; profile and audit storage are private and fail closed; redaction tests. |
| Goal / verification reliability | Phase 3 | PARTIAL | PDOS contract/verification, queue review and `AGENT_RELIABILITY.md`; model self-reports can still be wrong; external resource sharing across independent roots not fully modeled. |
| PDOS maturity | Phase 4 | PARTIAL | `src/pdos/*`, `test/pdos-*.test.mjs`; stall/spend limits and cross-process locking remain open (documented in `AGENT_RELIABILITY.md`). |
| Performance benchmarks | Phase 5 | VERIFIED (baseline) | `PERFORMANCE.md`; `test/perf.test.mjs` runs in `test:all`. New U17/U18 code adds no timers or polling; no new benchmark claim. |
| DSH compatibility | Phase 6 | VERIFIED | Tests run on Node 26 and Node 22 in CI; browser checks exercised on dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`browser-agent-profiles.mjs`, `browser-audit-log.mjs`, `browser-merged-worktree-cleanup.mjs`). |
| Memory | Phase 7 | VERIFIED (with limits) | Project memory, history/export/copy/stale/per-chat/suggest; U17 adds profile-isolated memory scope (`none`/`profile`/`project`), covered in `test/agent-profiles.test.mjs`. |
| Damon assistant | Phase 8 | VERIFIED (with limits) | Queue review, scoped handover, automatic queue review; remaining limits in `AGENT_RELIABILITY.md`. |
| 8B.1 Watchers | Phase 8B.1 | VERIFIED | Off by default, local/GitHub/test sources, read-only plan tools, tests `watchers*.test.mjs`, browser manual test. |
| 8B.2 Durable jobs | Phase 8B.2 | VERIFIED | Off by default, 3 attempts / 24 h, restart/crash tests `durable-jobs.test.mjs`, `jobs-host.test.mjs`, browser manual test. |
| 8B.3 Agent profiles | Phase 8B.3 | PARTIAL | U17: profile storage, `@name` binding, prompt section, model apply, tool allowlist, approval policy, memory isolation, audit identity, 4 templates, Settings manager, switch + screenshot + 13 languages + Tether parity row + tests. U19: task-board profile assignment (stores `profileId` on the board-chat record and binds the profile to the chat) and profile filter. Gaps: `defaultProjectId` and `watchers` fields are stored but not used for automatic launch/binding; no optional secret scope; schedule is not implemented. |
| 8B.4 Slack/Telegram channels | Phase 8B.4 | DEFERRED | Not implemented. Reason: external app credentials, socket/bot infrastructure, allowlist/replay/rate-limit security surface, and no offline integration test harness; profiles and audit are now the prerequisite layer. Documented in `KNOWN_LIMITATIONS.md` and `ROADMAP.md`. |
| 8B.5 Action audit log + policy editor | Phase 8B.5 | VERIFIED | U18: append-only hash-chained JSONL, redaction (hash + non-sensitive keys only, redacted reasons), rotation at 256 KiB and 32-archive cap without deletion, tamper detection fail-closed, filters, export, policy rules (allow/ask/block) that cannot loosen built-in gates, Settings UI, switch + screenshot + 13 languages + Tether parity row + tests. |
| Phase 9 recovery | Phase 9 | PARTIAL | Existing durable-job crash recovery, queue restore, startup cleanup; audit log has no repair command (manual repair/removal documented). |
| Phase 10 tests | Phase 10 | VERIFIED | `TEST_MATRIX.md`; 212/212 `test:all`; real browser checks on both dsh RCs. |
| Phase 11 diagnostics/observability | Phase 11 | PARTIAL | Structured `ctx.logger.warn` messages, audit log with integrity/status flags, status panels; no unified diagnostics bundle/export. |
| Phase 12 code quality | Phase 12 | PARTIAL | New Host features live in `src/*.mjs` with focused tests; monolith split and lint gate remain open. |
| Phase 17 docs/evidence | Phase 17 | VERIFIED | This `docs/engineering/` set plus `IMPLEMENTATION_PLAN.md` task records. |
| Phase 19 independent review | Phase 19 | PARTIAL | Review findings recorded in `PROGRESS.md`; no full seven-role review board. |
| Phase 21 final report | Phase 21 | VERIFIED | `FINAL_REPORT.md`. |
