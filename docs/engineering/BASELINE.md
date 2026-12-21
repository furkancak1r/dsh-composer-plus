# Baseline (before U17/U18, main d54da380, 2026-12-21)

- Repository: `furkancak1r/dsh-composer-plus`, branch `main`, commit `d54da380` (release 1.46.0 plus CI fixes).
- Test suite: `npm test` → `test:all: 209/209 passed` (about 109–168 s, 4 jobs), browser CI smoke set 3 tests.
- Feature registry: 98 feature ids in `FEATURES` (99 rows in `docs/features.json`, including `language`), 13 language packs, 98 shipped screenshots.
- Host and client are still mostly monolithic: `client.js` ≈ 7.2 MB, `index.js` ≈ 1.45 MB. Earlier modular work exists in `src/`: `src/pdos/*`, `watchers.mjs`, `jobs-host.mjs`, `merged-worktree-cleanup.mjs`, `login-runner.mjs`, `durable-jobs.mjs`, `intent-engine*.mjs`.
- Shipped autonomy foundation (U01–U16): Watchers (off by default), Durable jobs (off by default), Start dsh at login (off by default), Clean up merged worktrees (off by default), scoped Damon handover and automatic queue review, decision/approval consolidation, quote reply/canvas, project scope/filter, automatic memory suggestions (off by default), Tether parity rows.
- Engineering evidence present at baseline: `IMPLEMENTATION_PLAN.md`, `docs/engineering/AGENT_RELIABILITY.md`, `docs/engineering/PERFORMANCE.md` (chat-switch measurement; no release-level speed claim).
- Gaps found by the Phase 0 audit against the `/goal` attachment:
  1. 8B.3 Agent profiles: absent.
  2. 8B.5 Action audit log and policy editor: absent.
  3. 8B.4 Slack/Telegram channels: absent.
  4. Phase 1 modular split of `client.js`/`index.js`: not done.
  5. Phase 11 diagnostics/observability: only partial (logs/status panels, no unified diagnostics).
  6. Phase 17 persistent engineering evidence set: only two files.
- Baseline release state: 1.46.0 published on GitHub and npm, live copy `MATCH d54da380`, no dsh restart.
