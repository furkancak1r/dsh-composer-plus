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
