// OpenCode as a PDOS platform. Evidence: the official plugin docs on opencode.ai (server, GUI,
// TUI, RPC pages, read 2026-12-08) and the locally installed SDK types
// (@opencode-ai/plugin 1.18.27 in ~/.config/opencode, opencode v2.3.0).
// A capability marked verified:false was NOT checked against a running OpenCode.
import { definePlatform, cap } from '../contracts/platform.mjs';

export const OPENCODE_PLATFORM = definePlatform({
  id: 'opencode',
  name: 'OpenCode',
  version: 'v2.3.0 (CLI) / @opencode-ai/plugin 1.18.27 (local SDK)',
  capabilities: {
    sessions: cap('native', 'ctx.session: create, get, list, prompt, command, interrupt, wait, remove, context, instructions, forms'),
    events: cap('native', 'ctx.event.subscribe (public typed event stream)'),
    tools: cap('native', 'ctx.tool.transform: register, update, remove tools'),
    permissions: cap('native', 'ctx.permission.assert + session permission rules; native rules stay authoritative'),
    workspace: cap('native', 'ctx.location, ctx.worktree, ctx.vcs'),
    models: cap('native', 'ctx.model / ctx.provider transforms and selection'),
    context: cap('native', 'session context hook, compaction, instructions entries'),
    storage: cap('native', 'ctx.storage: durable JSON values scoped to the plugin'),
    subagents: cap('native', 'native agents and subagent mode'),
    mobileAccess: cap('native', 'OpenCode mobile app (the Tether app is DeepSeek-only)', { verified: false }),
    notifications: cap('native', 'the OpenCode app notifications', { verified: false }),
    taskBoard: cap('native', 'not checked: no native task board was found in the docs', { verified: false }),
    turnRollback: cap('native', 'not checked: no native rollback was found in the docs', { verified: false }),
    projectMemory: cap('native', 'not checked: no native project memory was found in the docs', { verified: false }),
    serverPlugin: cap('plugin', 'Plugin.define({ id, setup(ctx) }) with a cleanup function'),
    guiPanels: cap('experimental', 'GUI plugin API via ./gui-experimental (SolidJS + Vite, may change)'),
    tui: cap('experimental', 'TUI plugin API via ./tui'),
    rpc: cap('plugin', 'typed RPC via ./rpc between the server part and the other parts'),
  },
});
