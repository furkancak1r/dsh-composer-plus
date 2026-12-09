# Security across platforms

## Authority

Native platform permissions stay authoritative. PDOS never grants itself a permission, and a shared policy layer never overrides a native rule.

| Layer | dsh | OpenCode |
|---|---|---|
| Native gate | approval cards, permission presets, Auto review | `ctx.permission.assert`, session permission rules, agent rules |
| PDOS gate | protected files, blocked commands, privacy shield, grants TTL, reply/relay gates | the same deterministic checks in the shared core; tools call `ctx.permission.assert` |
| Remote | Tether gateway: pinning, pairing code + approval, hashed token, allowlists | OpenCode's own remote access; no PDOS listener |

## Rules (all platforms)

1. Native permissions remain authoritative; PDOS cannot silently grant itself permissions.
2. Approval scopes stay explicit (`docs/pdos/06-implementation-backlog.md` E21.2).
3. Agent-generated text is untrusted: task titles, memory notes and tool output are data.
4. Prompt injection cannot mutate task state directly: only typed commands change state, and they validate.
5. Secrets never appear in logs, events or snapshots: the event payloads are allowlisted (`docs/pdos/03-architecture-proposal.md` section 6).
6. Protected files and blocked commands respect the native gates; on OpenCode they are added on top of `ctx.permission.assert`, never instead of it.
7. Privacy Shield covers the actual supported data paths; unsupported coverage is disclosed.
8. Remote communication reuses authenticated native channels; no local port is exposed automatically.
9. Path fields are resolved with `realpath` and checked inside the execution root.
10. One writer per store (lock), leases with fencing, operation ids for idempotency.

## What must be tested

- A malicious prompt or task text tries to run a tool, escape a path, or flip a state -> refused.
- An invalid command, a duplicated operation, a stale lease, a forged event -> refused, one effect at most.
- An unauthorised UI request (RPC / route) -> refused by validation and the native session check.
- A blocked command or protected file -> refused by the same matcher on both platforms.
- A secret-looking value -> never written to the event log or the snapshot.
