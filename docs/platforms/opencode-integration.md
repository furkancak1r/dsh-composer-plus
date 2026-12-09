# OpenCode integration (planned, not implemented yet)

Status: the server MVP exists (`opencode/src/index.mjs`: PDOS store, three tools, native permission assert, platform-qualified session link, cleanup) and is tested with a mock OpenCode context (`test/opencode-pdos.test.mjs`). It was **not yet run inside a live OpenCode**; the GUI/TUI parts are not started.

## What OpenCode provides (from the official docs)

A plugin is one npm package with up to four parts, all from one `@opencode/plugin` dependency:

- **Server** (`./server` or `.`): `Plugin.define({ id, setup(ctx) })`. `setup` may return a cleanup function. `ctx` is the server client plus plugin extras: storage, sessions, tools, events, permissions, models/providers, agents, commands, worktrees, VCS, skills, MCP, references, websearch, integrations, forms.
- **TUI** (`./tui`): commands, routes, slots, Markdown renderers.
- **GUI** (`./gui-experimental`): runs `setup` in every desktop window and `main` in the Electron main process; panels, commands, settings pages, window slots, composer pills, menu items, titlebar items, code blocks. The docs mark it experimental; the bundle is one prebuilt CommonJS file built with the Vite preset (`@opencode/plugin/gui/vite`).
- **RPC** (`./rpc`): a typed contract the server implements and the other parts call.

Loading is `plugins` in `opencode.json(c)` or `.opencode/plugins/`. One entry loads every part. A package with no server part takes its id from the package name.

## Planned parts for `opencode-composer-plus`

| Part | First content | Status |
|---|---|---|
| Server | PDOS store initialisation (native `ctx.storage` or a platform data dir), `task_*` / `idea_capture` tools through the command layer, session event -> task link, permission assert inside every tool | Phase C |
| GUI (experimental) | A PDOS side panel (Today + task detail) and a settings page; reuse native OpenCode components (`ctx.ui`) | Phase D |
| TUI | Commands and a task list; not every GUI feature | Phase D/E |
| RPC | Typed methods between the server part and the GUI/TUI | Phase C/D |

## Native-first decisions (evidence in `native-capabilities.md`)

- Sessions, agents, models, providers, permissions, worktrees, VCS, storage, events, tools: use OpenCode's own.
- Mobile access: OpenCode's own app; no Tether port.
- Plan mode, context compaction, subagents, notifications, themes: use OpenCode's where they exist (some still `U`).
- PDOS adds what OpenCode lacks: persistent tasks that outlive sessions, the state machine, verification evidence, the attention queue, the idea inbox.

## Hard constraints

- Do not modify OpenCode source, do not fork it, no undocumented patches.
- No new network listener: all PDOS calls go through the plugin context or the RPC.
- Native permissions stay authoritative; every PDOS tool calls `ctx.permission.assert` where it acts.
- Untrusted text (task titles, memory notes) never becomes an instruction.

## Not verified yet

- The exact server API of the latest stable `@opencode/plugin` package (the local SDK is older: 1.18.27 with a smaller v2 context).
- OpenCode's mobile app capabilities.
- Whether native rollback, task board or notifications exist in the current release.
These are Phase C's first checks, run against the installed OpenCode before code.
