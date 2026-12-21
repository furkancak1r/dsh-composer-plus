# Acceptance against `/goal` success criteria

| Criterion | Status | Evidence |
| --- | --- | --- |
| client.js/index.js split into logical modules with boundaries/cycle checks | PARTIAL | Host modules in `src/`; monoliths remain; no cycle gate. `ARCHITECTURE.md`, `DECISIONS.md` D1. |
| Deployment format / Harness plugin compatibility preserved | VERIFIED | `package.json` files include `src/*.mjs`; 212/212 tests; browser tests both RCs; `docs/ROUTES.md` generated. |
| Critical modules independently testable | VERIFIED | `test/agent-profiles.test.mjs`, `test/audit-policy.test.mjs`, PDOS/watchers/jobs tests. |
| Verified critical/high vulnerabilities fixed | PARTIAL | U17/U18 security properties tested; full external penetration/security audit not run. |
| Native permission boundaries preserved | VERIFIED | Profile/policy precedence tests; native deny/ask stay; audit hook after native gates. |
| Data loss scenarios tested | VERIFIED | Tamper/fail-closed tests; rotation without deletion; existing rollback/backup/cleanup tests. |
| Tether / Remote Computers boundaries verified | VERIFIED | Host switches desktop-only and not in `PLUS`; `tether-parity.test.mjs`. |
| Secret leak checks pass | VERIFIED (U17/U18 scope) | Audit raw-log assertions, redaction tests; existing secret-input tests in `test:all`. |
| Release integrity verified | VERIFIED (prior 1.46.0) | Release 1.46.0 GitHub/npm/live copy state in `IMPLEMENTATION_PLAN.md`; new U17/U18 release not yet cut. |
| Threat model + redaction tests for watcher/channel/audit | PARTIAL | `THREAT_MODEL.md` covers audit/profiles; watcher evidence earlier; channels DEFERRED. |
| New network features default off + allowlist/approval | VERIFIED | Profiles/audit default off, desktop-only; no new network ports; channels not shipped. |
| Baseline vs final benchmarks; CPU/model calls reduced; leaks fixed | PARTIAL | `PERFORMANCE.md` baseline; U17/U18 add no timers/polling; no new full benchmark run. |
| Autonomy: wrong completion risk reduced, repeated failures detected, durable state, recovery, duplicate prevention, stop/pause, watchers, durable jobs, profiles, channels, audit | PARTIAL | Earlier U01–U16 + U17/U18 verified by tests; channels DEFERRED; PDOS limits open. |
| Audit complete, secret-free, exportable | VERIFIED (documented limits) | `audit-policy.test.mjs`, `browser-audit-log.mjs`; `KNOWN_LIMITATIONS.md`. |
| Test suite passes, regression/security/migration/restore/real runtime tests, Tether parity, CI | VERIFIED (local) | `npm test` 212/212; browser both RCs; CI/push for new change not yet run. |
| UX: existing features/data/settings/backward compat/13 languages/new install/update/disable | VERIFIED | 13 locale checks, README/docs/limits generated, toggles/shots/routes tests, browser switch persistence/reload. |
| New autonomy features off by default and individually switchable | VERIFIED | `OFF_BY_DEFAULT` includes `agentProfiles`, `auditLog`; `toggles.test.mjs` count 100. |
| Final report with real evidence | VERIFIED | `FINAL_REPORT.md`. |
