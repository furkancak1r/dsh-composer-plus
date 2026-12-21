# Final report — Composer Plus ultimate harness continuation (2026-12-21)

## Scope completed in this pass

Base: `main d54da380` (release 1.46.0). New work is committed on `main` as the U17/U18 change-set commit (see `git log`).

1. **U17 Agent profiles (8B.3, P1)** — shipped core profile layer:
   - Host module `src/agent-profiles.mjs`: validated/checksummed private storage, desktop-only `/api/composer-plus.agent-profiles`, `@name` binding at message start, subagent root inheritance, prompt section, hidden profile note, optional model apply, tool allowlist, approval policy (`default`/`ask`/`read-only`), audit events, removal/off cleanup.
   - Profile memory isolation in `installMemory`: `none` disables memory tools/section, `profile` uses isolated `memory/profiles/<id>` store, `project` keeps project memory.
   - Client `agentProfiles` feature: Settings switch + manager panel, templates (CI doctor, PR reviewer, dependency updater, release manager), edit/remove, field validation, one save at a time; off by default.
   - Screenshot `assets/features/agentProfiles.webp` (30,816 bytes), 13-language strings, feature/route/limits/README/llms docs, Tether parity row.
   - Tests: `test/agent-profiles.test.mjs`; `test/agent-profiles-client.test.mjs`; `test/browser-agent-profiles.mjs` PASS on dsh 0.2.0-rc.2 and 0.2.1-rc.2 (switch, template, reload, real `@mention` turn, off).
   - Status: **PARTIAL** — core verified; task-board assignment/filter, wiring of `defaultProjectId`/`watchers`, secret scope, and schedule remain open.

2. **U18 Action audit log and policy editor (8B.5, P2)** — shipped:
   - Host module `src/audit-policy.mjs`: append-only hash-chained JSONL (`audit/events.jsonl` + `events.N.jsonl` archives), SHA-256 chain verification, tamper/non-private fail-closed, rotation at 256 KiB, archive cap 32 without deletion, desktop-only `/api/composer-plus.audit-log` (GET filters/export, POST switch/rules, no delete), policy rules (`allow`/`ask`/`block`, `*`/`?` patterns) that cannot loosen native deny/ask or Protected files/Blocked commands.
   - Redaction: argument values/message content never logged; `argsHash` + non-sensitive key names only; `redactReason` strips tokens/Bearer/key-value secrets and control chars.
   - Client `auditLog` feature: Settings switch + panel with project/chat/tool/decision filters, event list with decision chips and reasons, JSONL export, rule editor with built-in rules note; off by default.
   - Screenshot `assets/features/auditLog.webp` (47,056 bytes), 13-language strings, feature/route/limits/README/llms docs, Tether parity row.
   - Tests: `test/audit-policy.test.mjs`; `test/browser-audit-log.mjs` PASS on dsh 0.2.0-rc.2 and 0.2.1-rc.2 (switch, rule, reload, real blocked `bash` tool call, filter/export, rule removal, off).
   - Status: **VERIFIED** with documented limits (`approver: pending` for asks, watcher/job source not mapped, redaction residual risk, no repair CLI).

3. **Engineering evidence set (Phase 17)** — `docs/engineering/` now contains `BASELINE.md`, `AUDIT.md`, `ROADMAP.md`, `PROGRESS.md`, `ARCHITECTURE.md`, `THREAT_MODEL.md`, `SECURITY.md`, `COMPATIBILITY.md`, `TEST_MATRIX.md`, `DECISIONS.md`, `KNOWN_LIMITATIONS.md`, `ACCEPTANCE.md`, `FINAL_REPORT.md`, plus existing `AGENT_RELIABILITY.md` and `PERFORMANCE.md`.

4. **Verification evidence**
   - `npm test` → `test:all: 212/212 passed` (final run recorded below after review fixes).
   - Focused: `agent-profiles.test.mjs`, `audit-policy.test.mjs`, `locale.test.mjs` (11 languages × 6787 strings), `toggles.test.mjs` (100 rows), `category-filter.test.mjs`, `feature-filter.test.mjs`, `shots.test.mjs` (99 images), `feature-docs.test.mjs` (101 rows × 13 pages), `routes.test.mjs` (153 route methods), `readme-labels.test.mjs` (12470 labels), `tether-parity.test.mjs` (100 features), `browser-inventory.test.mjs` (3 smoke, 106 manual, 109 total).
   - Real browser tests on both dsh 0.2.0-rc.2 and 0.2.1-rc.2 for profiles and audit log; SHOT=1 used only for the changed feature each time; `git status --short assets/features` lists only the two new images.

## Not done / deferred (truthful gaps)

- **8B.4 Slack/Telegram channels: DEFERRED.** External credentials/bot infrastructure, new network surface, allowlist/replay/rate-limit/thread-mapping/redaction security requirements and no offline integration harness. Prerequisite layer (profiles + audit) is now present. See `DECISIONS.md` D8B.4.
- **Phase 1 modular split: PARTIAL.** `client.js` (~7.2 MB) and `index.js` (~1.45 MB) remain monolithic; new Host features live in `src/*.mjs`. Dedicated incremental split with boundary/cycle gates is next.
- **8B.3 gaps**: `defaultProjectId`/`watchers` automation wiring; optional secret scope; schedule. Task-board profile assignment/filter was added in U19 after the 1.47.0 release.
- **Phase 11 diagnostics**: no unified diagnostics bundle/export.
- **Phase 19 independent review**: one read-only reviewer pass requested; result recorded below (update `PROGRESS.md` after it returns). Full seven-role review board not run.
- **New release**: 1.46.0 is the latest published release; U17/U18 are not yet version-bumped, released, or copied to the live dsh folder. Per AGENTS.md that needs its own release commit/notes/CI/GitHub/npm/live-copy steps and explicit owner direction.

## Review result

One read-only `auto-reviewer` pass on the uncommitted diff reported **P0 0, P1 2, P2 4, P3 4**. All findings were verified against source/tests and fixed; details and new tests are in `PROGRESS.md` ("Independent review round"). Summary: audit hook is now outermost (`prepend: true`), `@name` requires human provenance and ignores subagent prompts, memory suggestions respect profile scope, audit redaction covers auth/URL/CLI/key patterns, client stores are single-flight, `rootIdOf` handles forks and missing parents (fail-closed for unresolved subagents), restart strings added in 13 languages, persistence rolls back on failed writes, policy changes are audited, and log append rejects non-regular files with `O_NONBLOCK`. Re-ran `npm test` and browser tests after fixes.
