# Roadmap (remaining work after U22–U26 / 1.50.0)

1. **8B.4 Slack/Telegram channels (P2, DEFERRED)** — needs bot credentials, allowlist, thread↔project/chat mapping, rate limit/replay protection, approval card integration, redaction, and an offline test harness (fake Slack/Telegram endpoints). Prerequisites (profiles, audit, approval consolidation) now exist. Do not ship without a threat model and default-off switch.
2. **Phase 1 modular split (P1 architecture gap, remaining part)** — client is now generated from manifest fragments (`src/client/*.js`, `scripts/build-client.mjs`) and Host leaf modules are extracted with an import-cycle/boundary gate; next: closure-based extraction of settings tools, further Host decomposition of `index.js`, and lazy/easier language packs without changing the dsh single-entry bundle format.
3. **Phase 19 full review board (P2)** — this pass ran three read-only review passes (security, correctness/edge cases, docs/tests/compat) and fixed all P1/P2 findings; a full seven-role review board and independent penetration-style security review remain open.
4. **PDOS limits** — stall/spend limits, cross-process locking, and stronger self-report verification (see `AGENT_RELIABILITY.md`).
5. **Profile schedule retry** — cleanup/removal retries only on the next profile change or Host start; a timer or explicit retry button would make recovery sooner. Failed rollback save can leave disk state ahead until the next successful save.
6. **Optional browser-level performance run** — existing `PERFORMANCE.md` has the chat-switch baseline; new agent-layer microbenchmark covers tool-gate overhead only. A release-level browser benchmark would need a separate controlled run and is not claimed.
7. **Release cadence** — 1.50.0 is the latest release; future changes follow the release checklist in `AGENTS.md`.

## After 1.52.0 (U29)

- U29 UI/autonomy changes shipped; see PROGRESS.md. Remaining from the previous roadmap: Slack/Telegram channels (8B.4, DEFERRED), Phase 1 modular split remainder (PARTIAL), PDOS stall/spend limits, profile schedule retry, optional browser benchmark, full seven-role review board. Local real-dsh/browser verification for U29 is pending on a healthy macOS user session (CI smoke covers 0.2.1-rc.2).
