# Testing across platforms

## Existing base (kept)

`npm test` runs 186 `test:all` commands with an isolated `DSH_HOME`/`HOME`: 182 node test files (plus `pdos-platform`), 94 browser checks, shared fixtures, the docs `--check` steps. CI runs `npm test` on Ubuntu.

## New levels

| Level | File (today or planned) | Status |
|---|---|---|
| Shared domain | `test/pdos-domain.test.mjs`, `pdos-store`, `pdos-engine` | exists |
| Adapter contract / capability resolution / refs | `test/pdos-platform.test.mjs` | exists (Phase B) |
| OpenCode server | `test/opencode-*.test.mjs` (planned) | Phase C |
| OpenCode GUI | browser/desktop check where supported | Phase D |
| Real integration | a real OpenCode run with the plugin installed | Phase C/F |
| Cross-platform references | `pdos-platform` (collision between Macs and platforms) | exists |
| Migration | `test/pdos-store` + `docs/platforms/migration.md` matrix | partly exists |
| Security regression | hostile fixtures per platform | partly exists |
| Packaging | `npm pack --dry-run` per package | partly exists |
| Feature disposal | switch off -> every listener/route/slot removed | dsh: exists; OpenCode: Phase C |

## Proof list (required by the architecture prompt)

| # | Proof | Status today |
|---|---|---|
| 1 | Composer Plus still works in DeepSeek Harness | proven: `npm test` green, `browser-pdos` |
| 2 | The OpenCode plugin installs | not yet |
| 3 | A user creates a PDOS task in OpenCode | not yet |
| 4 | The task links to a native OpenCode session | not yet |
| 5 | Execution state is observed correctly | dsh side exists (`pdos-routes`); OpenCode not yet |
| 6 | Native permissions stay effective | dsh proven; OpenCode by design (assert), not yet tested |
| 7 | Verification evidence determines completion | proven (`pdos-store`) |
| 8 | An interrupted execution recovers safely | decision table proven (`pdos-engine`); the adapter not yet |
| 9 | Native functionality is not duplicated | matrix + resolver proven (`pdos-platform`) |
| 10 | Unsupported capabilities fail gracefully | resolver proven; OpenCode runtime not yet |
| 11 | Disabling the plugin removes listeners and resources | dsh proven (`toggles`); OpenCode not yet |
| 12 | Existing user data remains intact | dsh migration tests exist; OpenCode not yet |

Rules: mock tests alone are not enough for a final claim; a test is only "passed" when it was run; a red test is never called pre-existing without running it on the previous version too.
