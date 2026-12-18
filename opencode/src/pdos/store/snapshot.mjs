// Materialised PDOS state and its snapshot file.
// The event log is the truth; the snapshot is a cache that can always be rebuilt from it.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const SCHEMA_VERSION = 1;

export function emptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    lastEventId: null,
    lastSeq: 0,
    rev: 0,
    counters: { events: 0, tasks: 0, executions: 0, patterns: 0 },
    projects: {},
    tasks: {},
    ideas: {},
    memories: {},
    plannedSteps: {},
    assistantSessions: {},
    featureHistory: {},
    featureLater: {},
    goals: {},
    specs: {},
    deployments: {},
    patterns: {},
    executions: {},
    operations: {},
  };
}

/** Deterministic JSON: sorted keys, so a checksum does not depend on insertion order. */
export function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function checksumOf(state) {
  return createHash('sha256').update(stableJson(state)).digest('hex');
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function put(map, id, value) {
  map[id] = value;
}

/**
 * Apply one event to a state draft (mutates it) and return the draft.
 * Unknown event types are ignored and counted, so an older snapshot reader does not crash
 * on a newer event; the log keeps the event for a newer code.
 */
export function applyEvent(state, event) {
  const p = event.payload ?? {};
  if (!state.memories) state.memories = {}; // additive: snapshots from before memory existed
  if (!state.plannedSteps) state.plannedSteps = {}; // additive: same for planned steps
  if (!state.assistantSessions) state.assistantSessions = {}; // additive: same for assistant sessions
  if (!state.featureHistory) state.featureHistory = {}; // additive: same for feature-idea history
  if (!state.featureLater) state.featureLater = {}; // additive: same for feature-idea later lists
  if (!state.goals) state.goals = {}; // additive: same for goals
  if (!state.specs) state.specs = {}; // additive: same for specs
  if (!state.deployments) state.deployments = {}; // additive: same for deployments
  if (!state.patterns) state.patterns = {}; // additive: same for learned patterns
  state.lastEventId = event.id;
  state.lastSeq = Math.max(state.lastSeq ?? 0, event.seq ?? 0);
  state.rev += 1;
  state.counters.events += 1;

  switch (event.type) {
    case 'project.upsert':
      put(state.projects, p.project.id, p.project);
      break;
    case 'task.created':
      put(state.tasks, p.task.id, p.task);
      state.counters.tasks += 1;
      break;
    case 'task.updated': {
      const task = state.tasks[p.taskId];
      if (task) Object.assign(task, p.patch, { updatedAt: event.ts });
      break;
    }
    case 'task.transitioned': {
      const task = state.tasks[p.taskId];
      if (task) {
        task.status = p.to;
        if (p.to === 'RUNNING') task.verificationResult = null;
        task.updatedAt = event.ts;
        if (p.to === 'COMPLETED') task.completedAt = event.ts;
        if (p.to === 'FAILED') task.failureReason = p.reason ?? task.failureReason;
        task.lastTransition = { from: p.from, to: p.to, reason: p.reason ?? null, at: event.ts, actor: event.actor ?? null };
      }
      break;
    }
    case 'task.sessionLinked': {
      const task = state.tasks[p.taskId];
      if (task && !task.sessionIds.includes(p.sessionId)) task.sessionIds.push(p.sessionId);
      break;
    }
    case 'task.refLinked': {
      const task = state.tasks[p.taskId];
      const ref = p.ref;
      if (task && ref && !(task.sessionRefs ?? []).some((r) => r.platform === ref.platform && r.instanceId === ref.instanceId && r.sessionId === ref.sessionId)) {
        task.sessionRefs = [...(task.sessionRefs ?? []), ref];
      }
      break;
    }
    case 'task.verified': {
      const task = state.tasks[p.taskId];
      if (task) task.verificationResult = p.verification;
      break;
    }
    case 'idea.captured':
      put(state.ideas, p.idea.id, p.idea);
      break;
    case 'idea.triaged': {
      const idea = state.ideas[p.ideaId];
      if (idea) {
        idea.triage = p.triage;
        if (p.projectId !== undefined) idea.projectId = p.projectId;
        if (p.links !== undefined) idea.links = p.links;
        if (p.duplicateOf !== undefined) idea.duplicateOf = p.duplicateOf;
        idea.updatedAt = event.ts;
      }
      break;
    }
    case 'memory.put':
      put(state.memories, p.memory.id, p.memory);
      break;
    case 'memory.removed':
      delete state.memories[p.memoryId];
      break;
    case 'plan.set':
      state.plannedSteps[p.sessionId] = { steps: p.steps, updatedAt: event.ts };
      break;
    case 'plan.cleared':
      delete state.plannedSteps[p.sessionId];
      break;
    case 'assistant.registered':
      state.assistantSessions[p.sessionId] = { registeredAt: event.ts };
      break;
    case 'assistant.unregistered':
      delete state.assistantSessions[p.sessionId];
      break;
    case 'idea.history': {
      const list = (state.featureHistory[p.directory] ??= []);
      for (const title of p.titles ?? []) if (title && !list.includes(title)) list.push(title);
      state.featureHistory[p.directory] = list.slice(-200);
      break;
    }
    case 'idea.later': {
      const list = (state.featureLater[p.directory] ??= []).filter((entry) => entry.title !== p.idea?.title);
      if (p.idea?.title) list.push({ title: p.idea.title, why: p.idea.why ?? '' });
      state.featureLater[p.directory] = list.slice(-50);
      break;
    }
    case 'idea.laterRemoved':
      if (state.featureLater[p.directory]) {
        state.featureLater[p.directory] = state.featureLater[p.directory].filter((entry) => entry.title !== p.title);
      }
      break;
    case 'goal.upsert':
      put(state.goals, p.goal.id, p.goal);
      break;
    case 'spec.upsert':
      put(state.specs, p.spec.id, p.spec);
      break;
    case 'deployment.upsert':
      put(state.deployments, p.deployment.id, p.deployment);
      break;
    case 'pattern.learned':
      put(state.patterns, p.pattern.id, p.pattern);
      state.counters.patterns = (state.counters.patterns ?? 0) + 1;
      break;
    case 'pattern.run': {
      const pattern = state.patterns[p.patternId];
      if (pattern) {
        pattern.stats = {
          runs: p.stats?.runs ?? pattern.stats?.runs ?? 0,
          passes: p.stats?.passes ?? pattern.stats?.passes ?? 0,
          lastRunAt: p.stats?.lastRunAt ?? event.ts,
        };
        pattern.updatedAt = event.ts;
      }
      break;
    }
    case 'pattern.disabled': {
      const pattern = state.patterns[p.patternId];
      if (pattern) {
        pattern.status = 'DISABLED';
        pattern.updatedAt = event.ts;
      }
      break;
    }
    case 'pattern.enabled': {
      const pattern = state.patterns[p.patternId];
      if (pattern) {
        pattern.status = 'ACTIVE';
        pattern.updatedAt = event.ts;
      }
      break;
    }
    case 'execution.started':
      put(state.executions, p.execution.id, p.execution);
      state.counters.executions += 1;
      break;
    case 'execution.ended': {
      const execution = state.executions[p.executionId];
      if (execution) {
        execution.endedAt = event.ts;
        execution.endReason = p.reason ?? null;
        execution.checkpoint = p.checkpoint ?? execution.checkpoint ?? null;
      }
      break;
    }
    case 'store.compacted':
      for (const [key, value] of Object.entries(p.counters ?? {})) {
        state.counters[key] = (state.counters[key] ?? 0) + value;
      }
      break;
    default:
      state.counters.unknown = (state.counters.unknown ?? 0) + 1;
  }
  return state;
}

/** Rebuild a state from events (used on a missing or corrupt snapshot). */
export function reduceEvents(events, initial = emptyState()) {
  const state = cloneState(initial);
  for (const event of events) applyEvent(state, event);
  return state;
}

export class SnapshotStore {
  constructor(dir, { now = Date.now } = {}) {
    this.file = path.join(dir, 'snapshot.json');
    this.now = now;
  }

  /** { state, reason? }: a corrupt snapshot returns state null with a reason, never throws. */
  load() {
    if (!fs.existsSync(this.file)) return { state: null, reason: 'missing' };
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const { checksum, state } = parsed;
      if (checksumOf(state) !== checksum) return { state: null, reason: 'checksum' };
      return { state };
    } catch {
      return { state: null, reason: 'unreadable' };
    }
  }

  save(state) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 });
    const tmp = `${this.file}.${process.pid}.tmp`;
    const body = JSON.stringify({ checksum: checksumOf(state), savedAt: this.now(), state });
    fs.writeFileSync(tmp, body, { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
}
