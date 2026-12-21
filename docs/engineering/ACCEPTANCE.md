# Acceptance against `/goal` success criteria

| Criterion | Status | Evidence |
| --- | --- | --- |
| client.js/index.js split into logical modules with boundaries/cycle checks | PARTIAL | Client fragments under `src/client/*.js` built byte-for-byte into `client.js`; Host leaf modules (`host/tools`, `secrets`, `default-workspace`, `send-first`, profiles/audit/diagnostics/watchers/PDOS/...); `test/architecture.test.mjs` gate (manifest concat, cycles/boundaries, routes, audit order, package/cordis); remaining: client still one bundle, `index.js` still large. `ARCHITECTURE.md`, `DECISIONS.md` D1/D25. |
| Deployment format / Harness plugin compatibility preserved | VERIFIED | `package.json` files include `src/`, `client.js` line 12 id, cordis patch, one loader; 218/218 tests; browser diagnostics/turn-duration on 0.2.0-rc.2, profiles/audit on both RCs; `docs/ROUTES.md` generated. |
| Critical modules independently testable | VERIFIED | `test/agent-profiles.test.mjs`, `test/profile-schedules.test.mjs`, `test/audit-policy.test.mjs`, `test/diagnostics.test.mjs`, `test/watchers.test.mjs`, PDOS/watchers/jobs tests. |
| Verified critical/high vulnerabilities fixed | PARTIAL | U17–U25 security properties tested; three read-only review passes fixed all P1/P2 findings; full external penetration/security audit not run. |
| Native permission boundaries preserved | VERIFIED | Profile/policy precedence tests; native deny/ask stay; audit hook prepended/outermost and last tool gate; architecture test asserts `{ prepend: true }`. |
| Data loss scenarios tested | VERIFIED | Tamper/fail-closed tests; rotation without deletion; audit repair moves never deletes; profile schedule rollback/retained entries; existing rollback/backup/cleanup tests. |
| Tether / Remote Computers boundaries verified | VERIFIED | Host switches desktop-only and not in `PLUS`; diagnostics and turnDuration parity rows; `tether-parity.test.mjs`. |
| Secret leak checks pass | VERIFIED (U17–U24 scope) | Audit raw-log assertions, diagnostics redaction/allowlist tests, secrets symlink gate and sweep tests, existing secret-input tests in `test:all`. |
| Release integrity verified | VERIFIED (1.50.0 prepared) | Release commit/CI/GitHub/npm/live-copy steps per `AGENTS.md`; live-copy-check now covers `src/**` closure; prior 1.49.0 state recorded in `IMPLEMENTATION_PLAN.md`. |
| Threat model + redaction tests for watcher/channel/audit | PARTIAL | `THREAT_MODEL.md` covers audit/profiles/diagnostics/schedules; watcher evidence earlier; channels DEFERRED. |
| New network features default off + allowlist/approval | VERIFIED | Profiles/audit/diagnostics default off and desktop-only; no new network ports; channels not shipped. |
| Baseline vs final benchmarks; CPU/model calls reduced; leaks fixed | PARTIAL | `PERFORMANCE.md` baseline plus `scripts/bench-agent-layer.mjs` tool-gate microbenchmark; no release-level browser speed claim; U17–U24 add no timers/polling except dsh schedule service tasks. |
| Autonomy: wrong completion risk reduced, repeated failures detected, durable state, recovery, duplicate prevention, stop/pause, watchers, durable jobs, profiles, channels, audit | PARTIAL | Earlier U01–U16 + U17–U24 verified by tests; channels DEFERRED; PDOS limits open; profile schedule retry only on next change/start. |
| Audit complete, secret-free, exportable | VERIFIED (documented limits) | `audit-policy.test.mjs`, `browser-audit-log.mjs`; approval resolution/source ids/move-rule/verify+repair; `KNOWN_LIMITATIONS.md`. |
| Test suite passes, regression/security/migration/restore/real runtime tests, Tether parity, CI | VERIFIED (local) | `npm test` 218/218; browser checks; CI/push for 1.50.0 release commit follows. |
| UX: existing features/data/settings/backward compat/13 languages/new install/update/disable | VERIFIED | 13 locale checks, README/docs/limits generated, toggles/shots/routes tests, browser switch persistence/reload; new features have screenshots, 13-language docs/limits, Tether rows. |
| New autonomy features off by default and individually switchable | VERIFIED | `OFF_BY_DEFAULT` includes `agentProfiles`, `auditLog`, `diagnostics`; `turnDuration` is an on-by-default cosmetic switch; `toggles.test.mjs` counts 102 switches/77 on. |
| Final report with real evidence | VERIFIED | `FINAL_REPORT.md`. |
