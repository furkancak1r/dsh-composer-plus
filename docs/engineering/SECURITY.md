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
