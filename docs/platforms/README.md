# Composer Plus on several platforms

Status: Phase A (audit and architecture) and Phase B (shared core foundation) started on branch `feat-pdos-foundation`, 2026-12-08. No OpenCode plugin is implemented yet; this folder records what is verified, what is planned and what is not known.

The product stays one thing: Composer Plus and PDOS as a layer that **enhances** existing coding platforms, not another editor or agent.

| Document | Content |
|---|---|
| [architecture.md](architecture.md) | The platform-independent modular monolith and how it maps onto this repository |
| [feature-matrix.md](feature-matrix.md) | Every current feature and PDOS requirement with its platform classification |
| [adapter-contracts.md](adapter-contracts.md) | The capability contract, the resolver and platform-qualified references |
| [native-capabilities.md](native-capabilities.md) | What OpenCode and DeepSeek Harness already provide (evidence) |
| [dsh-integration.md](dsh-integration.md) | The existing DeepSeek integration, including Tether as a DeepSeek-only boundary |
| [opencode-integration.md](opencode-integration.md) | The planned OpenCode parts (server, GUI, TUI, RPC) and their status |
| [compatibility.md](compatibility.md) | Version strategy, capability probes and API drift |
| [migration.md](migration.md) | Storage per platform, legacy references, no silent merge |
| [security.md](security.md) | Native authority, PDOS gates, new surfaces and their tests |
| [testing.md](testing.md) | Contract tests, mock platform and the real-platform requirements |
| [implementation-backlog.md](implementation-backlog.md) | The increments from Phase A to Phase F |

## Verified baseline (2026-12-08)

- Branch `feat/pdos-foundation` at `c58d2c85`, two commits ahead of `origin/main` (`988101be`); worktree clean at the start.
- `npm test` green (185 `test:all` commands) before this phase's changes.
- DeepSeek Harness: installed package set 0.2.0-rc.2; desktop runtime manifest 0.2.2-rc.5.
- OpenCode: CLI `v2.3.0`; local SDK `@opencode-ai/plugin` 1.18.27 in `~/.config/opencode`; official docs read from opencode.ai.
