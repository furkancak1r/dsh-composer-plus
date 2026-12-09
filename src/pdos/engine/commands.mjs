// Typed PDOS commands. A command is the only way to change the store: it validates the
// payload, checks the state machine and returns the events to append. The model (Damon) may
// ask for a command, but it cannot write an event itself.
import { isId } from '../domain/ids.mjs';
import { canTransition } from '../domain/state.mjs';
import { findCycle } from '../domain/dag.mjs';
import { makeSessionRef } from '../domain/refs.mjs';
import {
  IDEA_SOURCES,
  IDEA_TRIAGE,
  LIMITS,
  PRIORITIES,
  PROJECT_STATUSES,
  AUTONOMY_LEVELS,
  normalizeTask,
  normalizeMemory,
  normalizeGoal,
  normalizeSpec,
  normalizeDeployment,
  validateIdea,
  validateMemory,
  validateGoal,
  validateSpec,
  validateDeployment,
  validateProject,
  validateTask,
} from '../domain/records.mjs';

export class CommandError extends Error {
  constructor(message, code = 'INVALID') {
    super(message);
    this.name = 'CommandError';
    this.code = code;
  }
}

const TASK_PATCH_FIELDS = new Set([
  'title', 'description', 'priority', 'acceptance', 'dependsOn', 'projectId', 'goalId', 'parentId',
  'assignedAgent', 'executionPolicy', 'budget', 'gitRepository', 'gitBranch', 'gitWorktree',
]);

const VERIFICATION_RESULTS = ['PASS', 'FAIL', 'PARTIAL', 'MANUAL'];

function taskOf(state, id) {
  if (typeof id !== 'string' || !Object.hasOwn(state.tasks, id)) throw new CommandError(`no task ${id}`, 'NOT_FOUND');
  return state.tasks[id];
}

function ideaOf(state, id) {
  if (typeof id !== 'string' || !Object.hasOwn(state.ideas, id)) throw new CommandError(`no idea ${id}`, 'NOT_FOUND');
  return state.ideas[id];
}

function checkTask(task) {
  const check = validateTask(task);
  if (!check.ok) throw new CommandError(check.errors.join('; '), 'INVALID');
}

function checkDepends(tasks, taskId, dependsOn) {
  if (dependsOn.includes(taskId)) throw new CommandError('a task cannot depend on itself', 'CYCLE');
  const list = Object.entries(tasks).map(([id, t]) => (id === taskId ? { ...t, dependsOn } : t));
  let cycle;
  try { cycle = findCycle(list); } catch (error) { throw new CommandError(String(error?.message ?? error), 'CYCLE'); }
  if (cycle) throw new CommandError(`dependency cycle: ${cycle.join(' -> ')}`, 'CYCLE');
}

function checkRefExists(collection, id, label) {
  if (id !== null && id !== undefined && !Object.hasOwn(collection ?? {}, id)) {
    throw new CommandError(`no ${label} ${id}`, 'NOT_FOUND');
  }
}

function checkParent(state, taskId, parentId) {
  if (parentId === null || parentId === undefined) return;
  checkRefExists(state.tasks, parentId, 'parent task');
  const seen = new Set([taskId]);
  let cursor = parentId;
  while (cursor !== null && cursor !== undefined) {
    if (seen.has(cursor)) throw new CommandError('a task cannot be its own ancestor', 'CYCLE');
    seen.add(cursor);
    cursor = state.tasks[cursor]?.parentId ?? null;
  }
}

function validateVerification(verification) {
  if (!verification || typeof verification !== 'object') throw new CommandError('verification is required');
  if (!VERIFICATION_RESULTS.includes(verification.result)) throw new CommandError(`verification.result must be one of ${VERIFICATION_RESULTS.join(', ')}`);
  if (!Array.isArray(verification.checks) || verification.checks.length === 0) throw new CommandError('verification needs at least one check');
  if (verification.checks.length > 50) throw new CommandError('verification has more than 50 checks');
  verification.checks.forEach((check, i) => {
    if (!check || typeof check !== 'object') throw new CommandError(`check ${i} must be an object`);
    if (typeof check.name !== 'string' || !check.name || check.name.length > LIMITS.short) throw new CommandError(`check ${i} needs a short name`);
    if (!['PASS', 'FAIL', 'SKIP', 'REFUSED'].includes(check.result)) throw new CommandError(`check ${i} result must be PASS, FAIL, SKIP or REFUSED`);
    if (check.command !== undefined && (typeof check.command !== 'string' || check.command.length > 2000)) throw new CommandError(`check ${i} command is too long`);
    if (check.exitCode !== undefined && !Number.isInteger(check.exitCode)) throw new CommandError(`check ${i} exitCode must be an integer`);
  });
  if (verification.result === 'PASS' && verification.checks.some((check) => check.result !== 'PASS')) {
    throw new CommandError('a PASS verification needs every check to pass');
  }
}

/** The result a command returned, derived from its first event (for replay after a crash). */
export function resultOfEvent(event) {
  const p = event.payload ?? {};
  switch (event.type) {
    case 'project.upsert': return { projectId: p.project.id };
    case 'task.created': return { taskId: p.task.id };
    case 'task.updated': return { taskId: p.taskId };
    case 'task.transitioned': return { taskId: p.taskId, from: p.from, to: p.to };
    case 'task.sessionLinked': return { taskId: p.taskId, sessionId: p.sessionId };
    case 'task.refLinked': return { taskId: p.taskId, ref: p.ref };
    case 'task.verified': return { taskId: p.taskId, result: p.verification.result };
    case 'idea.captured': return { ideaId: p.idea.id };
    case 'idea.triaged': return { ideaId: p.ideaId, triage: p.triage };
    case 'memory.put': return { memoryId: p.memory.id };
    case 'memory.removed': return { memoryId: p.memoryId };
    case 'goal.upsert': return { goalId: p.goal.id, revision: p.goal.revision };
    case 'spec.upsert': return { specId: p.spec.id, version: p.spec.version };
    case 'deployment.upsert': return { deploymentId: p.deployment.id };
    default: return null;
  }
}

export const COMMANDS = {
  'project.upsert'(state, payload, { ids, now }) {
    const input = payload.project;
    if (!input || typeof input !== 'object') throw new CommandError('project is required');
    if (input.id !== undefined && !state.projects[input.id]) throw new CommandError(`no project ${input.id}`, 'NOT_FOUND');
    const project = {
      id: input.id ?? ids('project'),
      name: input.name,
      roots: input.roots ?? [],
      status: input.status ?? 'IDEA',
      autonomy: input.autonomy ?? 2,
      routing: input.routing ?? null,
      createdAt: input.id ? state.projects[input.id].createdAt : now,
      updatedAt: now,
    };
    const check = validateProject(project);
    if (!check.ok) throw new CommandError(check.errors.join('; '));
    return { events: [{ type: 'project.upsert', payload: { project } }], result: { projectId: project.id } };
  },

  'task.create'(state, payload, { ids, now }) {
    const task = normalizeTask({
      id: ids('task'),
      title: payload.title,
      description: payload.description,
      projectId: payload.projectId,
      goalId: payload.goalId,
      parentId: payload.parentId,
      priority: payload.priority,
      acceptance: payload.acceptance,
      dependsOn: payload.dependsOn,
      sessionIds: payload.sessionIds,
      assignedAgent: payload.assignedAgent,
      executionPolicy: payload.executionPolicy,
      budget: payload.budget,
      status: 'BACKLOG',
      createdAt: now,
      updatedAt: now,
    }, now);
    checkTask(task);
    if (task.projectId !== null && !Object.hasOwn(state.projects, task.projectId)) throw new CommandError(`no project ${task.projectId}`, 'NOT_FOUND');
    if (task.parentId !== null && !Object.hasOwn(state.tasks, task.parentId)) throw new CommandError(`no parent task ${task.parentId}`, 'NOT_FOUND');
    checkRefExists(state.goals, task.goalId, 'goal');
    if (task.dependsOn.length) checkDepends(state.tasks, task.id, task.dependsOn);
    return { events: [{ type: 'task.created', payload: { task } }], result: { taskId: task.id } };
  },

  'task.update'(state, payload, { now }) {
    const task = taskOf(state, payload.taskId);
    const patch = {};
    for (const [field, value] of Object.entries(payload.patch ?? {})) {
      if (!TASK_PATCH_FIELDS.has(field)) throw new CommandError(`field ${field} cannot be changed`);
      patch[field] = value;
    }
    if (Object.keys(patch).length === 0) throw new CommandError('patch is empty');
    const merged = { ...task, ...patch, updatedAt: now };
    checkTask(merged);
    if (patch.projectId !== undefined) checkRefExists(state.projects, patch.projectId, 'project');
    if (patch.goalId !== undefined) checkRefExists(state.goals, patch.goalId, 'goal');
    if (patch.parentId !== undefined) checkParent(state, task.id, patch.parentId);
    if (patch.dependsOn !== undefined) checkDepends(state.tasks, task.id, patch.dependsOn);
    return { events: [{ type: 'task.updated', payload: { taskId: task.id, patch } }], result: { taskId: task.id } };
  },

  'task.transition'(state, payload, { now }) {
    const task = taskOf(state, payload.taskId);
    const evidence = payload.evidence ?? {};
    const stored = task.verificationResult;
    if (payload.to === 'COMPLETED') {
      const manual = stored?.result === 'MANUAL' && typeof evidence.acceptedBy === 'string' && evidence.acceptedBy.trim() !== '';
      if (stored?.result !== 'PASS' && !manual) {
        throw new CommandError('COMPLETED needs a stored PASS verification or a manual acceptance with a name', 'INVALID_TRANSITION');
      }
    }
    const verification = stored?.result === 'PASS' ? 'PASS' : stored?.result === 'MANUAL' ? 'MANUAL' : evidence.verification;
    const check = canTransition(task.status, payload.to, { ...evidence, verification, now });
    if (!check.ok) throw new CommandError(check.reason, 'INVALID_TRANSITION');
    const reason = payload.reason ?? evidence.failureReason ?? null;
    const kept = {
      verification: evidence.verification,
      acceptedBy: evidence.acceptedBy,
      leaseGeneration: evidence.lease?.generation,
      failureReason: evidence.failureReason,
    };
    const event = { type: 'task.transitioned', payload: { taskId: task.id, from: task.status, to: payload.to, reason, evidence: kept } };
    // A completion also records the verification that allowed it.
    if (payload.to === 'COMPLETED') event.payload.verification = stored ?? null;
    return { events: [event], result: { taskId: task.id, from: task.status, to: payload.to } };
  },

  'task.linkSession'(state, payload) {
    const task = taskOf(state, payload.taskId);
    if (typeof payload.sessionId !== 'string' || !payload.sessionId.startsWith('ses')) throw new CommandError('sessionId is not a session id');
    if (task.sessionIds.includes(payload.sessionId)) throw new CommandError('the session is already linked');
    if (task.sessionIds.length >= LIMITS.sessionIds) throw new CommandError('the task has too many sessions');
    return { events: [{ type: 'task.sessionLinked', payload: { taskId: task.id, sessionId: payload.sessionId } }], result: { taskId: task.id, sessionId: payload.sessionId } };
  },

  'task.linkSessionRef'(state, payload) {
    const task = taskOf(state, payload.taskId);
    let ref;
    try {
      ref = makeSessionRef({ platform: payload.platform, instanceId: payload.instanceId, sessionId: payload.sessionId, workspaceId: payload.workspaceId });
    } catch (error) {
      throw new CommandError(String(error?.message ?? error));
    }
    const refs = task.sessionRefs ?? [];
    if (refs.some((r) => r.platform === ref.platform && r.instanceId === ref.instanceId && r.sessionId === ref.sessionId)) {
      throw new CommandError('the session is already linked');
    }
    if (refs.length >= LIMITS.sessionIds) throw new CommandError('the task has too many sessions');
    return { events: [{ type: 'task.refLinked', payload: { taskId: task.id, ref } }], result: { taskId: task.id, ref } };
  },

  'task.verify'(state, payload, { now }) {
    const task = taskOf(state, payload.taskId);
    if (!['RUNNING', 'VERIFYING', 'WAITING_USER'].includes(task.status)) {
      throw new CommandError('verification is recorded only on a running, verifying or waiting task', 'INVALID');
    }
    validateVerification(payload.verification);
    if (payload.verification.at !== undefined && !Number.isFinite(payload.verification.at)) {
      throw new CommandError('verification.at must be a timestamp');
    }
    const verification = { ...payload.verification, at: payload.verification.at ?? now };
    return { events: [{ type: 'task.verified', payload: { taskId: task.id, verification } }], result: { taskId: task.id, result: verification.result } };
  },

  'task.cancel'(state, payload) {
    const task = taskOf(state, payload.taskId);
    const check = canTransition(task.status, 'CANCELLED');
    if (!check.ok) throw new CommandError(check.reason, 'INVALID_TRANSITION');
    const reason = typeof payload.reason === 'string' && payload.reason ? payload.reason : 'cancelled by the user';
    return {
      events: [{ type: 'task.transitioned', payload: { taskId: task.id, from: task.status, to: 'CANCELLED', reason } }],
      result: { taskId: task.id, from: task.status, to: 'CANCELLED' },
    };
  },

  'idea.capture'(state, payload, { ids, now }) {
    const idea = {
      id: ids('idea'),
      text: payload.text,
      source: payload.source ?? 'other',
      projectId: payload.projectId ?? null,
      triage: 'NEW',
      createdAt: now,
      updatedAt: now,
    };
    if (!IDEA_SOURCES.includes(idea.source)) throw new CommandError(`source must be one of ${IDEA_SOURCES.join(', ')}`);
    checkRefExists(state.projects, idea.projectId, 'project');
    const check = validateIdea(idea);
    if (!check.ok) throw new CommandError(check.errors.join('; '));
    return { events: [{ type: 'idea.captured', payload: { idea } }], result: { ideaId: idea.id } };
  },

  'idea.triage'(state, payload, { now }) {
    const idea = ideaOf(state, payload.ideaId);
    if (!IDEA_TRIAGE.includes(payload.triage)) throw new CommandError(`triage must be one of ${IDEA_TRIAGE.join(', ')}`);
    if (payload.projectId !== undefined && payload.projectId !== null && !Object.hasOwn(state.projects ?? {}, payload.projectId)) {
      throw new CommandError(`no project ${payload.projectId}`, 'NOT_FOUND');
    }
    if (payload.duplicateOf !== undefined && !isId('idea', payload.duplicateOf)) throw new CommandError('duplicateOf is not an idea id');
    if (payload.duplicateOf !== undefined && payload.duplicateOf === idea.id) throw new CommandError('an idea cannot duplicate itself');
    if (payload.duplicateOf !== undefined && !Object.hasOwn(state.ideas ?? {}, payload.duplicateOf)) throw new CommandError(`no idea ${payload.duplicateOf}`, 'NOT_FOUND');
    if (payload.links !== undefined && (!Array.isArray(payload.links) || payload.links.some((link) => typeof link !== 'string'))) {
      throw new CommandError('links must be an array of strings');
    }
    const event = {
      type: 'idea.triaged',
      payload: { ideaId: idea.id, triage: payload.triage, projectId: payload.projectId, links: payload.links, duplicateOf: payload.duplicateOf, at: now },
    };
    return { events: [event], result: { ideaId: idea.id, triage: payload.triage } };
  },

  'memory.put'(state, payload, { ids, now }) {
    const input = payload.memory;
    if (!input || typeof input !== 'object') throw new CommandError('memory is required');
    const existing = input.id ? state.memories?.[input.id] : undefined;
    if (input.id && !existing) throw new CommandError(`no memory ${input.id}`, 'NOT_FOUND');
    const memory = normalizeMemory(
      { ...input, id: existing?.id ?? ids('memory'), createdAt: existing?.createdAt },
      now,
    );
    const check = validateMemory(memory);
    if (!check.ok) throw new CommandError(check.errors.join('; '));
    if (memory.projectId !== null && !Object.hasOwn(state.projects, memory.projectId)) {
      throw new CommandError(`no project ${memory.projectId}`, 'NOT_FOUND');
    }
    return { events: [{ type: 'memory.put', payload: { memory } }], result: { memoryId: memory.id } };
  },

  'memory.remove'(state, payload) {
    if (!state.memories?.[payload.memoryId]) throw new CommandError(`no memory ${payload.memoryId}`, 'NOT_FOUND');
    return { events: [{ type: 'memory.removed', payload: { memoryId: payload.memoryId } }], result: { memoryId: payload.memoryId } };
  },

  'goal.upsert'(state, payload, { ids, now }) {
    const input = payload.goal;
    if (!input || typeof input !== 'object') throw new CommandError('goal is required');
    const existing = input.id ? state.goals?.[input.id] : undefined;
    if (input.id && !existing) throw new CommandError(`no goal ${input.id}`, 'NOT_FOUND');
    if (input.projectId != null && !Object.hasOwn(state.projects, input.projectId)) {
      throw new CommandError(`no project ${input.projectId}`, 'NOT_FOUND');
    }
    const goal = normalizeGoal(
      { ...input, id: existing?.id ?? ids('goal'), revision: existing ? existing.revision + 1 : 1, createdAt: existing?.createdAt },
      now,
    );
    const check = validateGoal(goal);
    if (!check.ok) throw new CommandError(check.errors.join('; '));
    return { events: [{ type: 'goal.upsert', payload: { goal } }], result: { goalId: goal.id, revision: goal.revision } };
  },

  'spec.upsert'(state, payload, { ids, now }) {
    const input = payload.spec;
    if (!input || typeof input !== 'object') throw new CommandError('spec is required');
    const existing = input.id ? state.specs?.[input.id] : undefined;
    if (input.id && !existing) throw new CommandError(`no spec ${input.id}`, 'NOT_FOUND');
    checkRefExists(state.goals, input.goalId, 'goal');
    const spec = normalizeSpec(
      { ...input, id: existing?.id ?? ids('spec'), version: existing ? existing.version + 1 : 1, createdAt: existing?.createdAt },
      now,
    );
    const check = validateSpec(spec);
    if (!check.ok) throw new CommandError(check.errors.join('; '));
    return { events: [{ type: 'spec.upsert', payload: { spec } }], result: { specId: spec.id, version: spec.version } };
  },

  'deployment.upsert'(state, payload, { ids, now }) {
    const input = payload.deployment;
    if (!input || typeof input !== 'object') throw new CommandError('deployment is required');
    const existing = input.id ? state.deployments?.[input.id] : undefined;
    if (input.id && !existing) throw new CommandError(`no deployment ${input.id}`, 'NOT_FOUND');
    if (!Object.hasOwn(state.projects, input.projectId)) {
      throw new CommandError(`no project ${input.projectId}`, 'NOT_FOUND');
    }
    const deployment = normalizeDeployment(
      { ...input, id: existing?.id ?? ids('deployment'), status: input.status ?? existing?.status ?? 'PENDING', createdAt: existing?.createdAt },
      now,
    );
    const check = validateDeployment(deployment);
    if (!check.ok) throw new CommandError(check.errors.join('; '));
    return { events: [{ type: 'deployment.upsert', payload: { deployment } }], result: { deploymentId: deployment.id } };
  },
};

export { PROJECT_STATUSES, AUTONOMY_LEVELS, PRIORITIES };
