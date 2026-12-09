// DeepSeek Harness as a PDOS platform. The implementation of these capabilities is the existing
// Host half (index.js) and the Tether gateway; this descriptor is what the capability resolver
// reads, so the core never imports dsh directly.
import { definePlatform, cap } from '../contracts/platform.mjs';

export const DSH_PLATFORM = definePlatform({
  id: 'dsh',
  name: 'DeepSeek Harness',
  version: '0.2.x', // the installed package set is 0.2.0-rc.2; the desktop runtime is 0.2.2-rc.5
  capabilities: {
    sessions: cap('native', 'dsh Session Controller (create, prompt, cancel, fork, resume)'),
    events: cap('native', 'session/event and the agent/* hook chain'),
    tools: cap('native', 'agent-scoped tool registry'),
    permissions: cap('native', 'approval cards, permission presets, Auto review'),
    workspace: cap('native', 'Workspace registry and worktrees'),
    models: cap('native', 'model selection per agent'),
    context: cap('native', 'system-prompt/assemble and compaction'),
    storage: cap('native', 'dsh-storage / owner-only file stores'),
    subagents: cap('native', 'dsh-subagent (in-process, ACP, SDK, Codex, Claude Code)'),
    schedule: cap('native', 'dsh-schedule'),
    mobileAccess: cap('native', 'Tether iPhone app through the Mac gateway'),
    notifications: cap('native', 'dsh notifications and Tether push'),
    taskBoard: cap('native', 'Composer Plus Task board'),
    turnRollback: cap('native', 'Composer Plus Turn rollback / dsh rewind'),
    projectMemory: cap('native', 'Composer Plus Project memory'),
  },
  // No domains here yet: the dsh implementation is the existing Host code in index.js. Adding a
  // domain object before it has a real consumer would be an empty layer.
});
