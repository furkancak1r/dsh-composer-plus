# opencode-composer-plus

The OpenCode part of Composer Plus / PDOS. The DeepSeek Harness package is `dsh-composer-plus` (the same repository, the shared core in `src/pdos/`).

Status: experimental, verified live against OpenCode Desktop 2.5.0 (background serve) on 2026-12-09. The plugin uses plain structural exports (`{ id, setup }`), so no SDK import is needed at runtime; the runtime provides the context. Capabilities are probed at setup (`typeof` checks) — a missing API disables only its feature, nothing is simulated.

## What it does

- Opens the PDOS store in a platform data directory (`$XDG_DATA_HOME/opencode/composer-plus` or `~/.local/share/opencode/composer-plus`; `options.dataDir` overrides it). Tasks, ideas, memories, projects, goals, specs, deployments and planned steps persist there as an append-only event log plus a snapshot — the same store the dsh side uses (different directory per platform host).
- Registers tools (when OpenCode provides `ctx.tool.transform`): `task_create`, `task_list`, `task_transition`, `task_verify`, `idea_capture`, `memory_put`, `memory_suggest`, `memory_history`, `memory_export`, `plan_next_steps`, `project_upsert`, `goal_upsert`, `spec_upsert`, `deployment_upsert`, `deployment_run`, `backup_create`, `session_doctor`, `issue_report`, `merge_readiness`, `ci_status`, `maintenance_scan`, `context_breakdown`, `usage_report`, `model_route`, `handoff`, `prompt_improve`, `assistant_notify` — and `advisor` only when a model is configured (see Options).
- Serves GUI and TUI clients over a typed RPC (`composer-plus.pdos`): task/idea/memory/project/goal/spec/deployment reads and writes, Today (attention queue), merge readiness, CI status, maintenance scan, backup, doctor, privacy-masked transcript generation.
- GUI part (`./gui-experimental`, experimental API): a side panel with Today, tasks (create, detail, transitions, verification), ideas, memory, planned steps, projects, changes, deployments, feature ideas (with a durable Later list) and an Assistant (Damon) tab that talks to a dedicated native session; plus a Settings page with store status and a one-click issue report. The assistant session is registered with the server, where `assistantFree` keeps it free: long work is denied there unless it goes to a background subagent.
- TUI part (`./tui`): palette/slash commands `/pdos-tasks`, `/pdos-create`, `/pdos-today` over the same RPC.
- Skills: `untangle-codebase` (user-invocable only, vendored from caldoai/skills, MIT © 2026 Maze) and `turkish-anti-ai-skill` (vendored snapshot of yucezerey/turkish-anti-ai-skill, MIT) register through `ctx.skill.transform` when available.
- Permission guards (`evaluate` hook): protected files (default `.env*` with the env-template exception, `*.pem`, `*.key`) and blocked commands (empty by default) — the same matchers as the dsh host, including nested shell texts. Native permission rules stay authoritative; the guards only escalate.
- Privacy: outgoing prompt text is masked per session with format-preserving fakes (the repo's `privacy.mjs` engine; vault files stay in the data directory, mode 0600). Attachments are not masked yet and replies are not unmasked yet.
- Executor tick (every 30s): lease recovery through the shared recovery table, and session starts only at autonomy ≥ 3 — the entry requires a routed model (`switchModel`) when the task/project policy names one; privacy-local routing refusals block the start.
- Asks `ctx.permission.assert` before tool/RPC actions when OpenCode provides it. Returns a cleanup function; disabling the plugin disposes tools, RPC, hooks and GUI contributions.

Unsupported capabilities (an older OpenCode without the tool/RPC/skill transforms) fail gracefully: the missing surface simply does not register.

## Options

Pass them in object form in `opencode.json(c)`:

```jsonc
{
  "plugins": [{
    "package": "opencode-composer-plus",
    "options": {
      "advisor": { "model": { "providerID": "anthropic", "id": "claude-sonnet-4-5" }, "maxUses": 3 },
      "deployCommands": { "staging": ["npm", "run", "deploy:staging"] },
      "autoBackup": { "intervalHours": 24 },
      "routing": { "defaultModel": { "providerID": "openai", "id": "gpt-5" }, "localProviders": ["ollama"] }
    }
  }]
}
```

| Option | Default | Meaning |
|---|---|---|
| `dataDir` | platform data dir | PDOS store location |
| `advisor.model` | — (tool absent) | model for the advisor tool (each use is a paid call) |
| `advisor.maxUses` | 3 | advisor uses per session (1–20) |
| `advisor.allowSubagents` | false | subagent sessions may use the advisor |
| `deployCommands` | — | per-environment argv arrays `deployment_run` may execute |
| `autoBackup` | off | `true` or `{ intervalHours }` (default 24) |
| `protectedPatterns` | dsh defaults | strings or `{pattern, mode}`; `[]` disables |
| `blockedRules` | `[]` | strings (block) or `{rule, mode: "block"\|"ask"}` |
| `privacy` | on | `false` disables prompt masking |
| `assistantFree` | on | `false` disables the assistant-session gate |
| `untangleCodebase` | on | `false` unregisters the skill |
| `turkishSkill` | on | `false` unregisters the skill |
| `routing.defaultModel` | — | fallback model for executor starts |
| `routing.localProviders` | `[]` | provider ids allowed for privacy-local tasks |

## Limits

- Planned steps cannot run without a model call on OpenCode (no primary-request answering hook); the plan is carried in session instructions and executed by the model.
- Memory suggestions need a working generate channel; without one they return empty rather than guessing.
- Deployment *execution* runs only operator-configured argv from `deployCommands` — there are no provider-specific deploy adapters yet.
- No Tether, no mobile gateway, no second iOS app: Tether stays with DeepSeek Harness. OpenCode uses its own mobile app.
- No new network listener, no OpenCode fork, no source modification. After updating the package, restart OpenCode (the background serve snapshots plugin features and caches transpiled imports).

## Install

Published package:

```jsonc
{ "plugins": ["opencode-composer-plus"] }
```

Or load a local folder (clone the repository, then point at its `opencode/` directory):

```jsonc
{ "plugins": ["./opencode"] }
```

`npm test` in the repository root runs the mock-context test of this plugin (`test/opencode-pdos.test.mjs`).
