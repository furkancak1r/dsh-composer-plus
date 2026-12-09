# Compatibility across platforms

## Principle

A version number is a hint, a capability is a fact. Every integration checks what the platform actually provides (a service, a method, a field) and degrades explicitly when it is missing - never by assuming a version.

## DeepSeek Harness

- Existing strategy, kept: `NATIVE_FEATURES` probes, version checks, a feature falls back off with a Settings note, and the rest of Composer Plus keeps working (`docs/pdos/01-current-state.md`).
- Known drift in this session: the installed package set is 0.2.0-rc.2 while the desktop runtime manifest says 0.2.2-rc.5. Compatibility checks run on the versions named in `AGENTS.md` (0.2.0-rc.2 and 0.2.1-rc.2 for markup/lifecycle changes).

## OpenCode

Evidence of drift: the official docs describe a server context (`storage`, `session`, `tool`, `event`, `permission`, ...) that the locally installed SDK 1.18.27 does not have in its `v2/promise` context (it has options, agent, aisdk, catalog, command, integration, plugin, reference, skill). So:

- The OpenCode adapter must probe capabilities at setup, not check a version.
- A missing API disables only its feature (the plugin still loads and the rest keeps working).
- Experimental APIs (GUI) are off by default and marked `experimental` in the resolver.
- The compatibility table in `feature-matrix.md` records the checked version for each claim; `U` means unchecked.

## Package compatibility

- `dsh-composer-plus` keeps its exports and its dsh peer range.
- `opencode-composer-plus` declares its own OpenCode compatibility; it must not ship Tether.
- Neither package requires the other's dependencies (`npm pack --dry-run` checks).

## Verified drift (live probes, 2026-12-09)

Versions in play here: OpenCode Desktop 2.5.0 with its persistent background serve (CLI 2.5.0-arm64; the serve survives desktop app restarts and is re-probed by the new main process), local SDK `@opencode-ai/plugin` 1.18.27 (types only), dsh installed packages 0.2.0-rc.2 / desktop manifest 0.2.2-rc.5.

| Finding | Evidence | Adapter response |
|---|---|---|
| Live server ctx is richer than the 1.18.27 SDK types (`rpc`, `storage`, `session`, `event`, `permission`, `worktree` present at runtime) | probe plugin logged ctx keys in the running serve | probe with `typeof`, never trust SDK types; missing API disables only its feature |
| The host loads a fresh module copy of the plugin per location setup (three loads in one process) | server log "loading plugin" x3; second setup failed on the writer lock | shared in-process state lives on `globalThis[Symbol.for(...)]`, not in module scope |
| `ctx.event.subscribe({ types })` delivered nothing; unfiltered subscribe delivered everything | debug capture: filtered = silent, unfiltered = `session.step.*` flowing | subscribe unfiltered, filter by type in code |
| Turn end in the public stream is `session.step.ended` with `finish: "stop"`, and interim text steps also end with `stop` | live debug capture (`finish: "stop"` mid-turn, more steps followed) | treat stop as turn end only after a 3s quiet window with no new step for that session |
| `session.idle` / `session.status` never appear in the public stream | binary defines them (TUI-side events), capture saw none | do not depend on them; step.ended is the trigger |
| The serve snapshots a plugin's GUI feature at load time | GUI contributions appeared only after a serve restart, not after an app restart (the serve persists across app restarts) | adding `./gui-experimental` requires a serve restart; document it |
| Editing a `.ts` plugin at the same path can keep serving the old transpiled module | `goal.ts` kept failing after content fixes (even as a regular file); a new path loaded immediately | deploy changed TS plugins at a new path, or restart the serve |
| Watcher reloads pick up server entry changes but not necessarily transpiled imports | new `memory.put` tool answered "unknown command" until a serve restart | restart the serve after core (vendored) changes |
| A plain structural RPC token and a plain-object GUI definition work without `@opencode/plugin/*` packages | cross-process RPC ping/pong and GUI main/window setups ran with hand-written objects | no SDK dependency at runtime; host-provided modules are used only inside GUI `setup` |

## Migration rules

- PDOS store schema stays v1 and additive: new collections (`memories`, `executions`) default when absent, old snapshots load under new code, new event types are ignored-and-counted by older readers, and a checksum mismatch rebuilds from the log with the broken snapshot kept aside (`.broken-<time>`). A snapshot ahead of the log is kept with a warning, never silently truncated.
- `goals.json` legacy entries (pre-redesign `{iteration}` shape) are normalized on read: finite mode, 25-iteration ceiling, zeroed counters — an old active goal can never loop uncapped.
- Session references are platform-qualified (`platform:instanceId:sessionId`); legacy bare ids migrate only with context (ADR-013), never by guessing.
- Removing the plugin from `opencode.jsonc` unloads tools, RPC, hooks and GUI contributions (verified both directions, 2026-12-09); restoring the entry brings them back without a serve restart for the server entry.
