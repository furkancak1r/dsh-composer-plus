# PDOS Phase 0 - Research notes

Branch: `feat/pdos-foundation` (worktree `.worktrees/feat-pdos-foundation`), base `origin/main` @ `988101be`, 2026-12-08.

This file records what was read, what was learned and what was **not** researched yet. A claim without a source is marked as inference.

## 1. Method

- Local, read-only source inspection of dsh itself: the installed packages under `~/.dsh/profiles/node_modules/@deepseek-ai/` (dsh 0.2.0-rc.2 package set; the desktop runtime manifest says `desktopVersion: 0.2.2-rc.5`). This is the authoritative plugin API for this machine.
- Repository reading: `AGENTS.md`, `tether/AGENTS.md`, `package.json`, `docs/features.json`, `README.md`, `IMPLEMENTATION_PLAN.md`, `cordis.patch.yml`, and code maps of `index.js`, `client.js` and `tether/`.
- Web research with the search tool on 2026-12-08 for the external ecosystem (sources listed per section). Web summaries are secondary sources: they are useful for direction, not for a claim about a tool's exact current behaviour.

The live desktop app on this Mac is DeepSeek Harness 0.2.2-rc.5 (`~/.dsh/dsh-runtimes/dsh-primary-runtime/runtime.json`), but its dsh packages are packed inside `app.asar`; only a few unpacked add-ons are readable. The readable API source in this session is the 0.2.0-rc.2 package set in `~/.dsh/profiles/node_modules/@deepseek-ai/` (the repo's own compatibility rules also name 0.2.1-rc.2 and behaviours from 0.2.2+). API drift between those versions is handled in this plan by capability probes in one adapter layer, not by assuming a version.

## 2. DeepSeek Harness platform (verified from local source)

The `dsh` command is a launcher: a profile is an ordered stack of plugin-bundle patch layers (`dsh.profile.bundles`) plus the profile's `cordis.patch.yml`, the home-level patch and `--patch` overlays (`@deepseek-ai/dsh/README.md` lines 37-46). Plugins are Cordis plugins; Composer Plus is inserted as `id: composer-plus, name: dsh-composer-plus` by `cordis.patch.yml:1-3`.

Primitives that already exist in dsh 0.2.0-rc.2 and matter for a personal-development OS:

| Package | What it gives | Why it matters for PDOS |
|---|---|---|
| `dsh-storage` + `dsh-storage-domain` + `dsh-storage-json` | durable typed application data through `ctx.storageDomain`, outside session history | task/event/worker records can be stored without inventing a second persistence stack |
| `dsh-schedule` | one-shot, fixed-rate, daily, weekly, cron reminders as follow-up messages; tasks survive Host restart; each recurring task contributes only its latest missed occurrence | the scheduler/reminder half of a portfolio engine already exists |
| `dsh-subagent` (+ `dsh-tool-subagent`, `dsh-tool-subagent-control`, `dsh-subagent-in-process-driver`, `dsh-subagent-spawn-in-process`, `dsh-subagent-fork-in-process`) | delegation seam with in-process, ACP, SDK, Codex, Claude Code child backends; continuable children; inspect without resuming | dynamic agent organization can be composed from this instead of a new runtime |
| `dsh-workflow-worker-thread`, `dsh-tool-workflow` | worker-thread execution and workflow tooling | background/parallel execution seam |
| `dsh-tool-goal` | persisted goals (`get_goal`, `create_goal`, `update_goal`), revisions, pause/resume/complete/block | goal identity and revisioning exist |
| `dsh-tool-ralph` | fresh-agent loop toward one immutable objective with a bounded report per round | a pattern to compare with (not to replace) the orchestration design |
| `dsh-tool-todo` | session-owned todo list, whole-list replacement, survives turns | the per-session task list exists, but it is session-owned |
| `dsh-session-persistence-jsonl` + `dsh-session-query-sqlite` | session log as JSONL; SQLite query/index layer | event history and search substrate |
| `dsh-atomic-write` | atomic file replacement + cross-process writer locking | the correct primitive for every PDOS state file |
| `dsh-agent`, `dsh-agent-loop` | Agent handle, live registry, `agent/*` event vocabulary, turn/step driver | the lifecycle hooks a deterministic engine can observe |
| `dsh-authorization` | authorization flow registry (credentials that need a human) | approval/authorization seam |

Inference: a PDOS orchestration layer should be a *composition* of these services plus its own durable records, not a parallel agent runtime. This matches the repository's Ponytail rule.

## 3. ADE / agent-workspace landscape (2026, secondary sources)

Sources checked 2026-12-08: uxdev.org ADE guide (2026-10-27), agentgrid.sh (2026-10-29), strangerbuilds.com (2026-10-31), paradev.com ADE/agent comparisons, dev.to (2026-12-08).

What the category converges on:

- **An ADE is coordination around agents**, not an editor with a chatbot: task lists, parallel sessions, Git worktrees per task, previews, diffs, sometimes remote execution.
- **Execution locality is the decisive question**: local agent, cloud VM, persistent CLI, or a remote server; "the model is in the cloud" says nothing about where the loop, repository and tests run.
- **Isolation per task**: Cursor runs up to 8 parallel agents in local worktrees plus cloud VMs; Zed has parallel agent threads with optional worktree isolation; Codex offers Local / Worktree / Cloud; Devin Desktop (formerly Windsurf) has an Agent Command Center; agent workspaces (Conductor, Orca, Paradev, Parallel Code) dispatch CLI agents into worktrees with diff review and merge.
- **Verification is the weak point**: products return screenshots, logs and PRs, but review and merge remain human/manual in most of them; "worktrees do not guarantee compatible changes or isolate shared services".
- Names and pricing move fast (Windsurf → Devin Desktop in 2026); anything not checked today is marked unverified.

Implication for PDOS: the differentiator is not "more agents" but the deterministic layer that tracks task identity, verification evidence and merge readiness. That is exactly the gap between a chat-based board and an orchestration core.

## 4. Protocols

Sources: agentclientprotocol GitHub docs, danilchenko.dev (2026-10-04), blocks.ai (2026-11-09), crystl.dev (2026-07-31), metronforge.dev (2026-09-10), aiaagentinterviews (2026-11-24).

- **MCP** (Model Context Protocol) = agent to tools/resources/prompts. Stewarded by the Agentic AI Foundation (Linux Foundation). Spec 2026-07-28 in the checked source.
- **A2A** (Agent2Agent) = agent to agent, cross-vendor, long-running tasks with their own lifecycle and artifacts; v1.0.0 in March 2026, joined the Agentic AI Foundation in August 2026.
- **ACP** is an overloaded name. The live one is Zed/JetBrains **Agent Client Protocol** = client (editor/orchestrator) to coding agent, JSON-RPC over stdio, stable v1 (schema 1.24.1 on 2026-09-30). IBM's Agent Communication Protocol was merged into A2A in 2025 and is archived. Two more ACPs exist (Agentic Commerce Protocol, AGNTCY Agent Connect Protocol).
- DSH already has an `acp` profile and `dsh-acp` packages: the harness can act as an ACP agent.

Implication for PDOS: use MCP for tools, ACP for driving external coding agents, A2A only when a task is handed to an independent agent with its own lifecycle. Do not build "agent-to-agent chat" where a tool call or an in-process subagent is enough.

## 5. Durable execution and recovery

Sources: mehmetozen.dev (2026-10-27), revisit.tech (2026-10-11), zylos.ai (2026-02-17), aik8s.run (2026-10-14), Temporal docs, hastcode.com (2026-11-16), agentscamp.com comparison.

Distilled rules that the PDOS recovery design must follow:

1. Workflow code must be deterministic; clock, randomness, network and model calls live inside recorded steps.
2. Steps are **at-least-once**: a recorded result is applied once, but the external side effect can run again. Every external write needs an idempotency key or a verification query.
3. The hardest window is "tool succeeded, result not yet recorded". Record `PREPARED / IN_FLIGHT / SUCCEEDED / UNKNOWN` with an external provider id and a receipt; never guess a timeout means failure.
4. Recovery = replay from a durable journal, skipping committed steps; version the workflow so old journals are not replayed by incompatible code.
5. Task records must keep: identity, goal, acceptance criteria, step status, input hash, output reference, workspace/artifact hash, tool/model versions, retry count, cost, deadline, external ids, approval records, cancellation state, worker lease/generation (fencing).
6. Separate four recovery layers: session (messages), workflow (steps), environment (files/repo), execution site (process/VM).
7. A lease + fencing token prevents two recoverers from executing the same task.
8. Exactly-once is impossible in general; design for idempotent at-least-once plus reconciliation.

This maps directly onto the master prompt's Durable Execution & Recovery Engine and gives the ADR basis for a journal + task record + lease design.

## 6. Spec-driven development

Source: kiro.dev docs (feature specs, requirements-first, design-first, best practices, 2026).

Kiro's shape: `requirements.md` (user stories, EARS "WHEN ... THE SYSTEM SHALL ..."), `design.md` (architecture, sequence diagrams, data models, error handling, testing strategy), `tasks.md` (discrete tasks with dependencies; execution groups independent tasks into dependency waves). Two workflows (requirements-first, design-first) and a Quick Spec for well-understood work.

Implication: adopt the *three-artifact* idea with size-based depth (direct execution / short plan / full spec), EARS-style acceptance criteria that tests can map to, and waves from the dependency graph. Do not force every small task through a spec.

## 7. Personal knowledge management and attention

Sources: ETH Library (2026-11-04), Glasp (2026-03-15), atlasworkspace.ai (2026-05-06), pkmhq.com (2026-08-05), CHI '26 papers on intentional digital living and notification summarization, ACM HCI 2025 notification-overload study.

- PARA (Projects, Areas, Resources, Archive) organizes by actionability; GTD is the inbox-to-next-action loop; Zettelkasten is atomic linked notes. They are complementary: PARA for filing, GTD for commitments, Zettelkasten for thinking.
- The recurring failure mode is a "digital graveyard": capture without triage. Systems need a triage layer and a weekly review, not just an inbox.
- HCI evidence (2025-2026): users want fewer, better-timed, summarized notifications; deferral and grouping help; intent-aware timing beats keyword rules. Notifications should be batched and respect focus.
- Implication: the Idea Inbox must have a triage state machine (captured → classified → linked → accepted/deferred/archived) and the Today dashboard must rank by "needs you now", not by activity volume.

## 8. What is NOT researched yet

These are deliberately left to later phases, each with an explicit "unverified" mark in the plan:

- Exhaustive per-product hands-on comparison of the ~40 named IDEs/ADEs/CLIs in the master prompt (only the 2026 summaries above were read; no product was tested).
- Enterprise orchestration products (OpenAI Symphony, Microsoft Agent Framework, Prefect, Dagster, Temporal Cloud) beyond the durable-execution pattern summaries.
- Linear/Jira/Notion/Obsidian/Things/Todoist/Raycast/Superhuman current feature sets (only the PKM method literature was read).
- LSP/DAP/OpenTelemetry integration details for a future observability phase.
- Local embedding models and SQLite FTS5 benchmarks on this machine (no measurement was run; the plan says "measure first").
