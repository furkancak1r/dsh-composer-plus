# opencode-composer-plus

The OpenCode server part of Composer Plus / PDOS. The DeepSeek Harness package is `dsh-composer-plus` (the same repository, the shared core in `src/pdos/`).

Status: MVP, experimental. Verified against the local SDK types (`@opencode-ai/plugin` 1.18.27, OpenCode CLI v2.3.0) and the official docs of 2026-12-08, but **not yet run inside a live OpenCode**. The plugin uses plain structural exports (`{ id, setup }`), which is what `Plugin.define` returns, so no SDK import is needed at runtime; the runtime provides the context.

## What it does

- Opens the PDOS store in a platform data directory (`$XDG_DATA_HOME/opencode/composer-plus` or `~/.local/share/opencode/composer-plus`; `options.dataDir` overrides it).
- Registers three tools when OpenCode provides `ctx.tool.transform`:
  - `pdos_task_create` - creates a task and links it to the current OpenCode session as a platform-qualified reference (`opencode:<instance>:<session>`).
  - `pdos_task_list` - lists the tasks, filtered by state.
  - `pdos_task_transition` - moves a task through the shared state machine (a completion still needs a stored verification).
- Asks `ctx.permission.assert` before each action when OpenCode provides it. Native permission rules stay authoritative.
- Returns a cleanup function; disabling the plugin disposes the tool registrations and closes the store.

Unsupported capabilities (an older OpenCode without `ctx.tool.transform` or `ctx.permission`) fail gracefully: no tool is registered, nothing is simulated, and the plugin still unloads cleanly.

## What it does not do

- No Tether, no mobile gateway, no second iOS app: Tether stays with DeepSeek Harness. OpenCode uses its own mobile app.
- No new network listener, no OpenCode fork, no source modification.
- No GUI or TUI part yet (planned; the GUI API is experimental).

## Install (when published)

Add it to `plugins` in `opencode.json(c)`, or load the local folder:

```jsonc
{ "plugins": ["./opencode"] }
```

`npm test` in the repository root runs the mock-context test of this plugin (`test/opencode-pdos.test.mjs`).
