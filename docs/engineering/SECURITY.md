# Security controls and verification

## Controls added in U17/U18

1. **Least-privilege profiles** (`src/agent-profiles.mjs`): tool allowlist, read-only mode, ask-before-mutations policy; enforced at `tools/pre-execute` before approval cards; a profile can only narrow native behavior.
2. **Isolated profile memory**: `none` disables memory tools/section; `profile` uses a separate store per profile; `project` uses existing project memory; memory review skipped for non-project profile scopes.
3. **Desktop-only Host switches**: `/api/composer-plus.agent-profiles` and `/api/composer-plus.audit-log` reject cross-site, Tether/computer header, and non-JSON POST; routes are not forwarded by the Tether gateway.
4. **Fail-closed storage**: private 0700/0600, single-link regular files, `O_NOFOLLOW|O_NONBLOCK`, atomic writes, checksums for state; tampered state returns 503; tampered audit log stops appends and reports `integrity:false`.
5. **Append-only audit**: hash-chained JSONL; no delete/clear endpoint; rotation preserves archives; archive cap stops appends.
6. **Redaction**: arguments reduced to SHA-256 hash + non-sensitive key names; reason text redacted and truncated; message content never logged.
7. **Policy precedence**: built-in protected files, blocked commands, native deny/ask cannot be loosened; policy only keeps, asks or blocks allowed tools.

## Secret handling

- No secret values are stored by either feature. Profile instructions are user-authored config and may contain sensitive text; they are stored in `agent-profiles.json` (0600) and injected into prompts as trusted instructions. The UI does not scan them for secrets; do not put secrets there (see `KNOWN_LIMITATIONS.md`).
- Audit redaction is pattern-based; paths, project folder basename, chat ids and profile names are intentionally logged for filtering. Export files inherit these fields.

## Verification evidence

- `node test/agent-profiles.test.mjs` — switch/auth/validation/persistence/tamper/binding/subagent inheritance/tool allowlist/ask/read-only/memory isolation/model failure note/removal/off cleanup.
- `node test/audit-policy.test.mjs` — switch/auth/validation/redaction/hash-chain tamper/no-delete/export/filters/rotation/archive cap/policy precedence/profile event record/off behavior.
- `test/browser-agent-profiles.mjs` and `test/browser-audit-log.mjs` — real Settings UI, persistence across reload, real `@mention` model prompt, real blocked tool call (dsh 0.2.0-rc.2 and 0.2.1-rc.2).
- `test/tether-parity.test.mjs` — both features have Tether parity rows; no switch route in `PLUS`.

## Not verified / open

- Full seven-role independent security review board was not run; review status is recorded in `PROGRESS.md`.
- Audit approver for user-approved `ask` calls is recorded as `pending`, not the eventual user identity/time.
- Redaction cannot guarantee removal of personal names or paths written in project folder names.
- Slack/Telegram channel security surface is deferred (not implemented).

## Controls added in U22–U25

1. **Profile automation least privilege**: `secretScope: 'none'` refuses `request_secret` before an ask opens; watcher plan chats bind only through the profile's explicit `watchers` list and roll the binding back if `/plan` or later setup fails; schedule chats are bound by the Host with an explicit `schedule` source and the profile model is applied best-effort.
2. **Schedule task lifecycle**: off-by-default profile switch owns `profile-schedules.json` (owner-only 0600, atomic, field-validated); task removal failures/missing service keep the tracked entry + error instead of forgetting an active dsh task; create/bind/save failures remove the new task and roll back the new binding.
3. **Secrets file gate fixes**: `src/secrets.mjs` imports `realpath` so the pre-execute gate compares canonical paths even when the dsh home/storage path has symlink components; the startup/unload sweep refuses a symlinked secrets folder and never deletes files through a link.
4. **Audit follow-ups**: approval resolution events use exact `callId` matching, clear stale pending asks on `tool/result` and `turn/end`, record `approver: user|auto` (cancelled: `system`), and carry watcher/job/schedule `sourceId`; policy rules have explicit up/down ordering (`move-rule`, audited); `verifyAuditLog`/`repairAuditLog`/`scripts/audit-log.mjs` print metadata/hashes only and move a broken log to an owner-only `audit/broken-<timestamp>/` folder without deleting or rewriting events; repair returns `ok` only after a fresh verify and refuses a non-private/symlinked audit directory.
5. **Diagnostics**: desktop-only checksummed switch, on by default since 1.53.0 (a saved off stays off, a damaged file answers 503); strict `{on}` body; metadata-only fixed allowlist of storage names (size/private/checksumOk only, no contents); no chat/project/profile ids, message text, secrets or absolute paths; job error keys sanitized (`^[A-Za-z0-9_.:-]{1,64}$`, max 32); Settings export merges only browser feature switches; route not in Tether `PLUS`.
6. **Private default-workspace settings store**: `lstat` + `O_NOFOLLOW|O_NONBLOCK` read, random `wx` 0600 temp file + atomic rename, 0700 directory.
7. **Architecture gate**: `test/architecture.test.mjs` blocks relative import cycles, `src/**` imports of `index.js`/`client.js`, non-`/api/composer-plus.` route literals, client ESM/extra requires, manifest drift, and verifies audit is the last tool gate with `{ prepend: true }`; `.gitattributes` keeps LF; live-copy-check rejects symlinked/non-regular live files and compares the `src/**` closure.
8. **Watcher diagnostics**: `watchers.status()` sanitizes `lastError` keys through `jobErrorKey` so free text/paths cannot leak into diagnostics.

## Verification evidence (U22–U25)

- `test/secret-input.test.mjs` — symlinked home alias gate (alias and real paths denied), symlinked secrets-folder sweep leaves target files, secretScope refusal.
- `test/profile-schedules.test.mjs` — schedule task create/reuse/edit/remove, rollback on create/bind/save/old-removal failure, failed removal/missing service keeps tracked state and retries, model apply.
- `test/watchers.test.mjs` — profile binding and rollback on `/plan` failure, `jobErrorKey` sanitization.
- `test/audit-policy.test.mjs` — approval exact callId/mismatch/stale clearing/cancelled, source ids, move-rule, verify/repair failure and retry.
- `test/diagnostics.test.mjs` / `test/diagnostics-client.test.mjs` — metadata allowlist, valid audit checksum, redaction, export, desktop guard, tamper fail-closed, single-flight store.
- `test/architecture.test.mjs`, `test/live-copy-check.test.mjs`, `scripts/build-client.mjs --check`, `scripts/build-locales.mjs --check`.
- Browser: `test/browser-diagnostics.mjs`, `test/browser-turn-duration.mjs` on dsh 0.2.0-rc.2 (no page errors, real switch/panel/turn).

## Not verified / open

- Full seven-role independent security review board was not run; three read-only review passes (security, correctness/edge cases, docs/tests/compat) are recorded in `PROGRESS.md` and all P1/P2 findings were fixed.
- Audit `repair` has no live-Host guard (documented: run with dsh stopped); redaction still cannot guarantee removal of personal names or paths in project folder names; diagnostics covers only a fixed storage allowlist.
- Slack/Telegram channel security surface is deferred (not implemented).
