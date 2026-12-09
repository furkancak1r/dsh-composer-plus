# Native capabilities (evidence first)

Rule: before a feature is implemented, check whether the target platform already has it. The classifications below are the evidence base for `feature-matrix.md`. `V` = checked against a primary source today; `U` = not verified yet.

## DeepSeek Harness (dsh)

Source: the repository itself and the installed dsh packages (0.2.0-rc.2), `docs/pdos/01-current-state.md`.

| Capability | Evidence | V |
|---|---|---|
| Sessions, prompting, cancel, fork, resume | `dsh-api-session-controller` | V |
| Event stream and lifecycle hooks | `session/event`, `agent/*`, `tools/*`, `llm/stream`, `system-prompt/assemble` | V |
| Subagents (in-process, ACP, SDK, Codex, Claude Code) | `dsh-subagent` README | V |
| Scheduling | `dsh-schedule` | V |
| Storage | `dsh-storage`, `dsh-storage-domain`, `dsh-storage-json` | V |
| Worktrees and workspaces | Workspace registry, `index.js` worktree chats | V |
| Permissions and approvals | Approval cards, permission presets, Auto review, grants TTL | V |
| Mobile access | Tether iPhone app + Mac gateway | V |
| Rollback | Turn rollback / dsh rewind | V |
| Project memory | Composer Plus memory files + tools | V |

## OpenCode

Source: opencode.ai docs read 2026-12-08 (plugins overview, server, GUI), local SDK `@opencode-ai/plugin` 1.18.27, `opencode --version` = v2.3.0, and live probes on 2026-12-09 against the installed desktop app (2.5.0 background serve). The local 1.18.27 SDK types lag the live server ctx (no `rpc`/`storage`/`session` members in its v2 types, though the live ctx has them); live evidence below wins over the types.

| Capability | Evidence | V |
|---|---|---|
| Server plugin lifecycle | `Plugin.define({ id, setup(ctx) })`, cleanup returned from `setup` | V |
| Durable plugin storage | `ctx.storage.get/set/remove/scan` (JSON, plugin-scoped) | V |
| Sessions | `ctx.session.create/get/list/prompt/command/generate/synthetic/interrupt/wait/remove/context/compact` | V |
| Session instructions | `ctx.session.instructions.entry.put/list/remove` | V |
| Forms (structured questions) | `ctx.session.form.create/get/reply/cancel/list` | V |
| Tools | `ctx.tool.transform` with `add/update/remove`, `context.signal`, `context.progress` | V |
| Events | `ctx.event.subscribe({ types?, signal })` | V |
| Permissions | `ctx.permission.assert/list/get/reply`, session permission rules | V |
| Models and providers | `ctx.model`/`ctx.provider` transforms, `ctx.generate` (experimental) | V |
| Agents | `ctx.agent.list/get/transform/reload` | V |
| Commands | `ctx.command.list/transform` | V |
| Worktrees and VCS | `ctx.worktree.create/list/remove`, `ctx.vcs.get/branch/status/diff` | V |
| Skills, MCP, references, websearch | `ctx.skill`, `ctx.mcp`, `ctx.reference`, `ctx.websearch` | V |
| Hooks | `ctx.session.hook('prompt'|'fork'|'context'| ...)` | V |
| Typed RPC | server `ctx.rpc.register(token, impl)` + client `ctx.client.rpc(token).method(...)`; a plain structural token object (id + JSON-schema methods) worked cross-process without the `@opencode/plugin/rpc` package | V (live 2026-12-09) |
| GUI extension API | `./gui-experimental` prebuilt CommonJS bundle (panels, commands, settings pages, slots, pills, menu items, code blocks) - **experimental**; hand-written CJS with a plain `{setup, main}` definition was accepted by the loader (no `@opencode/plugin/gui` package installed), `main` ran in the Electron main process and the window `setup` ran after the background serve restarted (the serve snapshots the GUI feature at plugin load, so adding the export needs a serve restart, not just an app restart) | V (live 2026-12-09) |
| TUI extension API | `./tui` part beside the server part (auto-loaded; TUI-only packages go in `cli.json`): `Plugin.define` from `@opencode/plugin/tui`, `context.keymap.layer` commands, host dialogs/toasts/slots, `context.client.rpc`. Our implementation uses dialogs only (no JSX); mock-tested 2026-12-09, live terminal probe pending (PTY attempt disrupted the session) | U |
| Mobile app | mentioned as native in the guidance; the plugin docs do not describe a plugin surface inside it | U |
| Native rollback | not found in the plugin docs | U |
| Native task board | not found in the plugin docs | U |
| Native project memory | not found in the plugin docs | U |
| Native notifications | not read in this session | U |

## Consequence

OpenCode's plugin surface is strong on the server (sessions, tools, events, permissions, storage), experimental on the GUI, and unknown on mobile. So: PDOS server logic is shared, GUI panels are experimental, and anything about OpenCode's mobile app is marked `U` until checked - and never replaced by a Tether port.
