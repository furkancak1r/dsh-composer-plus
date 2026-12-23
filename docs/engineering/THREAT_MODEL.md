# Threat model (U17/U18 focus)

## Assets and trust boundaries

- User files/projects, dsh chat logs, model prompts, credentials/secrets, dsh home storage, and the desktop session.
- Trusted: dsh Host process, authenticated desktop browser peer, user-entered profile/policy configuration.
- Untrusted: model output, tool arguments/results, chat messages, files, web pages, Tether/remote-computer clients (for Host switches), other local users (file permissions), corrupted/tampered storage files.

## Threats and mitigations

| Threat | Mitigation | Evidence |
| --- | --- | --- |
| Profile widens permissions or bypasses native gates | Profile gates run before approvals and only narrow: tool allowlist denial returns `deny` without calling downstream; read-only denies mutating tools; `ask` upgrades allowed mutating tools to approval; native deny stays deny; native ask stays ask. Profile cannot change dsh sandbox/Auto Review/Protected files/Blocked commands. | `test/agent-profiles.test.mjs`; `test/audit-policy.test.mjs` policy precedence cases. |
| Two profiles read each other's memory | `memoryScope: 'profile'` uses `memory/profiles/<id>` store; `'none'` refuses tools and returns empty prompt section; project memory is not mixed into profile scope. | `test/agent-profiles.test.mjs` (A/B isolation, project note excluded, quiet profile refused). |
| Hidden message injects a profile binding | Mention binding ignores messages whose `source.kind` starts with `composer-plus-` and only accepts a user message whose trimmed text starts with `@name`; unknown names are ordinary text. | `test/agent-profiles.test.mjs` hidden-note case. |
| Secret/credential leaks into audit log | Log stores argument SHA-256 hash and non-sensitive key names only; never values or message content. Reasons pass `redactReason` (tokens, Bearer, `key=value` secrets, control chars, length cap). | `test/audit-policy.test.mjs` raw-log assertions; `redactReason`/`argKeys` tests. |
| Audit log tampering/deletion | Append-only JSONL with per-line SHA-256 chain (`prev`+payload); load verifies every archive + active line; tamper sets `integrity:false` and blocks new appends; no delete/clear route or UI action; rotation renames archives and stops at cap instead of deleting. | `test/audit-policy.test.mjs` tamper/restore, rotation/cap, no-delete tests. |
| Policy rule loosens built-in security | Policy evaluated only after `next()`; deny stays deny; ask stays ask unless blocked; allow only keeps downstream allow. Built-in rules listed read-only in UI. | `test/audit-policy.test.mjs` native deny/ask + policy allow cases; browser blocked-tool test. |
| Non-desktop caller toggles audit/profiles or reads logs | Routes require `desktop(ctx, request)` (same-origin, admitted browser peer, JSON content-type on POST, no `x-composer-plus-via`); switch routes are not in Tether `PLUS`. | 403 tests in both new test files; `tether-parity.test.mjs`. |
| Storage tampering/symlink/hardlink/permission leak | 0700/0600 writes, atomic rename, checksummed state; read checks regular file, `nlink===1`, mode 0600, `O_NOFOLLOW|O_NONBLOCK`, inode/size limits; fail closed with 503. | Profile tamper test; audit state tamper test; shared private-read pattern. |
| Log unbounded growth/disk exhaustion | Active file rotates at 256 KiB; max 32 archives; then appends stop (`full:true`) without deleting. No automatic cleanup. | `test/audit-policy.test.mjs` rotation/cap tests. |
| Redaction misses a path/project name | Accepted residual risk: project basename, chat id and profile name are logged for filtering; paths can still be sensitive. Documented in `KNOWN_LIMITATIONS.md`. | Limit statement. |
| Approver attribution overstated | The ask event keeps `approver: 'pending'`; the later `approval/asked` + `approval/decided` append a follow-up `type: 'approval'` event with `approver: user`/`auto` (cancelled: `system`), exact `callId` matching, and stale-ask clearing on `tool/result`/`turn/end`. | `test/audit-policy.test.mjs` approval/mismatch/cancelled/stale cases; `KNOWN_LIMITATIONS.md` limit for asks not routed through the audit hook. |
| Profile automation leaks secrets or runs tasks after removal | `secretScope: 'none'` refuses `request_secret` before an ask opens; schedule tasks are tracked and removal failures/missing service keep the entry + error; create/bind/save/old-removal failures roll back; watcher binding rolls back if `/plan` fails. | `test/secret-input.test.mjs`, `test/profile-schedules.test.mjs`, `test/watchers.test.mjs`. |
| Secret file gate bypass through a symlinked home or folder swap | `realpath` resolves the secrets folder for the file-tool gate; sweep checks `lstat(folder).isDirectory()` before listing/unlinking and refuses symlinked folders; files remain 0600 in 0700 folder. | `test/secret-input.test.mjs` symlinked home and folder-swap cases. |
| Diagnostics becomes an exfiltration path | Desktop-only route (on by default since 1.53.0; it only answers the signed-in desktop window or browser), strict `{on}` body, fixed storage allowlist with metadata only, no contents/secrets/ids/absolute paths, sanitized job error keys, redacted JSON export; Settings merges only browser switches; not in Tether `PLUS`. | `test/diagnostics.test.mjs`, `test/diagnostics-client.test.mjs`, `test/browser-diagnostics.mjs`, `test/tether-parity.test.mjs`. |
| Audit repair damages or deletes evidence | Repair moves `events*.jsonl` into an owner-only `audit/broken-<timestamp>/` folder, never deletes/rewrites; refuses non-private/symlinked audit directory; returns `ok` only after a fresh verify; CLI prints metadata/hashes only; documented to run with dsh stopped. | `test/audit-policy.test.mjs` repair failure/retry; `scripts/audit-log.mjs`. |

## Out of scope / deferred

- Slack/Telegram channel ingress/egress (deferred; would need its own threat model for bot tokens, allowlist, replay, rate limits and redaction).
- Multi-user host isolation (dsh runs as the desktop user; files are protected by OS permissions).

- Diagnostics storage internals beyond the fixed metadata allowlist, PDOS task details/log collection, and a live-Host guard for audit repair.
