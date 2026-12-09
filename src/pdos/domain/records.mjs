// Validation and normalisation of the PDOS records. One place decides what a valid record is:
// the store, the routes and the tools all call these functions, so a bad record cannot enter
// the event log through a side door.
import { isId } from './ids.mjs';
import { isTaskState } from './state.mjs';
import { isSessionRef } from './refs.mjs';

export const LIMITS = {
  title: 300,
  description: 20000,
  acceptanceItem: 500,
  acceptanceCount: 50,
  dependsOn: 100,
  sessionIds: 100,
  roots: 20,
  ideaText: 10000,
  memoryText: 10000,
  short: 200,
};

export const PROJECT_STATUSES = ['IDEA', 'EXPLORATION', 'PLANNED', 'ACTIVE', 'MAINTENANCE', 'PAUSED', 'COMPLETED', 'ARCHIVED'];
export const IDEA_TRIAGE = ['NEW', 'CLASSIFIED', 'LINKED', 'ACCEPTED', 'DEFERRED', 'ARCHIVED'];
export const IDEA_SOURCES = ['damon', 'shortcut', 'tether', 'board', 'project', 'file', 'link', 'other'];
export const MEMORY_SCOPES = ['global', 'project', 'chat'];
export const MEMORY_SOURCES = ['manual', 'suggested', 'import', 'other'];
export const GOAL_STATUSES = ['OPEN', 'ACHIEVED', 'DROPPED'];
export const DEPLOYMENT_STATUSES = ['PENDING', 'ACTIVE', 'SUCCEEDED', 'FAILED', 'ROLLED_BACK'];
export const PRIORITIES = ['P0', 'P1', 'P2', 'P3'];
export const AUTONOMY_LEVELS = [0, 1, 2, 3, 4, 5];

function text(errors, field, value, max, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) errors.push(`${field} is required`);
    return;
  }
  if (typeof value !== 'string') errors.push(`${field} must be a string`);
  else if (required && value.trim() === '') errors.push(`${field} must not be empty`);
  else if (value.length > max) errors.push(`${field} is longer than ${max}`);
}

function oneOf(errors, field, value, allowed, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) errors.push(`${field} is required`);
    return;
  }
  if (!allowed.includes(value)) errors.push(`${field} must be one of ${allowed.join(', ')}`);
}

function idList(errors, field, value, kind, max) {
  if (value === undefined) return;
  if (!Array.isArray(value)) return errors.push(`${field} must be an array`);
  if (value.length > max) errors.push(`${field} has more than ${max} items`);
  value.forEach((item, i) => {
    if (!isId(kind, item)) errors.push(`${field}[${i}] is not a ${kind} id`);
  });
}

function timestamp(errors, field, value, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) errors.push(`${field} is required`);
    return;
  }
  if (!Number.isFinite(value) || value <= 0) errors.push(`${field} must be a positive timestamp`);
}

/** Validate a task. Returns { ok, errors }. */
export function validateTask(task) {
  const errors = [];
  if (!task || typeof task !== 'object') return { ok: false, errors: ['task must be an object'] };
  if (!isId('task', task.id)) errors.push('id is not a task id');
  text(errors, 'title', task.title, LIMITS.title, { required: true });
  text(errors, 'description', task.description, LIMITS.description);
  if (task.status !== undefined && !isTaskState(task.status)) errors.push(`status is not a task state: ${task.status}`);
  oneOf(errors, 'priority', task.priority, PRIORITIES);
  idList(errors, 'dependsOn', task.dependsOn, 'task', LIMITS.dependsOn);
  if (task.status === undefined) errors.push('status is required');
  else if (!isTaskState(task.status)) errors.push(`status is not a task state: ${task.status}`);
  if (task.sessionIds !== undefined) {
    if (!Array.isArray(task.sessionIds)) errors.push('sessionIds must be an array');
    else if (task.sessionIds.length > LIMITS.sessionIds) errors.push(`sessionIds has more than ${LIMITS.sessionIds} items`);
    else task.sessionIds.forEach((s, i) => {
      if (typeof s !== 'string' || !s.startsWith('ses')) errors.push(`sessionIds[${i}] is not a session id`);
    });
  }
  if (task.acceptance !== undefined) {
    if (!Array.isArray(task.acceptance)) errors.push('acceptance must be an array');
    else {
      if (task.acceptance.length > LIMITS.acceptanceCount) errors.push(`acceptance has more than ${LIMITS.acceptanceCount} items`);
      task.acceptance.forEach((item, i) => {
        if (typeof item !== 'string' || item.length === 0 || item.length > LIMITS.acceptanceItem) {
          errors.push(`acceptance[${i}] must be a non-empty string of at most ${LIMITS.acceptanceItem}`);
        }
      });
    }
  }
  if (task.sessionRefs !== undefined) {
    if (!Array.isArray(task.sessionRefs)) errors.push('sessionRefs must be an array');
    else if (task.sessionRefs.length > LIMITS.sessionIds) errors.push(`sessionRefs has more than ${LIMITS.sessionIds} items`);
    else task.sessionRefs.forEach((ref, i) => { if (!isSessionRef(ref)) errors.push(`sessionRefs[${i}] is not a session reference`); });
  }
  for (const field of ['projectId', 'goalId', 'parentId']) {
    if (task[field] !== undefined && task[field] !== null) {
      const kind = field === 'projectId' ? 'project' : field === 'goalId' ? 'goal' : 'task';
      if (!isId(kind, task[field])) errors.push(`${field} is not a ${kind} id`);
    }
  }
  timestamp(errors, 'createdAt', task.createdAt, { required: true });
  timestamp(errors, 'updatedAt', task.updatedAt, { required: true });
  timestamp(errors, 'startedAt', task.startedAt);
  timestamp(errors, 'completedAt', task.completedAt);
  if (task.status === 'COMPLETED' && !task.completedAt) errors.push('a COMPLETED task needs completedAt');
  if (task.status === 'FAILED' && !task.failureReason) errors.push('a FAILED task needs failureReason');
  return { ok: errors.length === 0, errors };
}

/** A task with defaults for the optional fields. Does not validate. */
export function normalizeTask(input, now = Date.now()) {
  return {
    id: input.id,
    projectId: input.projectId ?? null,
    goalId: input.goalId ?? null,
    parentId: input.parentId ?? null,
    title: input.title,
    description: input.description ?? '',
    status: input.status ?? 'BACKLOG',
    priority: input.priority ?? 'P2',
    acceptance: input.acceptance ?? [],
    dependsOn: input.dependsOn ?? [],
    sessionIds: input.sessionIds ?? [],
    sessionRefs: input.sessionRefs ?? [],
    assignedAgent: input.assignedAgent ?? null,
    executionPolicy: input.executionPolicy ?? null,
    budget: input.budget ?? null,
    gitRepository: input.gitRepository ?? null,
    gitBranch: input.gitBranch ?? null,
    gitWorktree: input.gitWorktree ?? null,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
    startedAt: input.startedAt ?? null,
    completedAt: input.completedAt ?? null,
    failureReason: input.failureReason ?? null,
    verificationResult: input.verificationResult ?? null,
    revision: input.revision ?? 1,
  };
}

export function validateProject(project) {
  const errors = [];
  if (!project || typeof project !== 'object') return { ok: false, errors: ['project must be an object'] };
  if (!isId('project', project.id)) errors.push('id is not a project id');
  text(errors, 'name', project.name, LIMITS.title, { required: true });
  oneOf(errors, 'status', project.status, PROJECT_STATUSES, { required: true });
  oneOf(errors, 'autonomy', project.autonomy, AUTONOMY_LEVELS);
  if (project.routing !== undefined && project.routing !== null) {
    if (typeof project.routing !== 'object' || Array.isArray(project.routing)) errors.push('routing must be an object');
    else {
      if (project.routing.localOnly !== undefined && typeof project.routing.localOnly !== 'boolean') errors.push('routing.localOnly must be a boolean');
      if (project.routing.model !== undefined && project.routing.model !== null) {
        const model = project.routing.model;
        if (typeof model !== 'object' || typeof model.providerID !== 'string' || !model.providerID || typeof model.id !== 'string' || !model.id) {
          errors.push('routing.model needs providerID and id');
        }
      }
    }
  }
  if (project.roots !== undefined) {
    if (!Array.isArray(project.roots) || project.roots.length === 0) errors.push('roots must be a non-empty array');
    else if (project.roots.length > LIMITS.roots) errors.push(`roots has more than ${LIMITS.roots} items`);
    else project.roots.forEach((root, i) => {
      if (typeof root !== 'string' || !root.startsWith('/')) errors.push(`roots[${i}] must be an absolute path`);
    });
  }
  timestamp(errors, 'createdAt', project.createdAt, { required: true });
  timestamp(errors, 'updatedAt', project.updatedAt, { required: true });
  return { ok: errors.length === 0, errors };
}

export function validateIdea(idea) {
  const errors = [];
  if (!idea || typeof idea !== 'object') return { ok: false, errors: ['idea must be an object'] };
  if (!isId('idea', idea.id)) errors.push('id is not an idea id');
  text(errors, 'text', idea.text, LIMITS.ideaText, { required: true });
  oneOf(errors, 'source', idea.source, IDEA_SOURCES, { required: true });
  oneOf(errors, 'triage', idea.triage, IDEA_TRIAGE, { required: true });
  if (idea.projectId != null && !isId('project', idea.projectId)) errors.push('projectId is not a project id');
  timestamp(errors, 'createdAt', idea.createdAt, { required: true });
  return { ok: errors.length === 0, errors };
}

/** A memory note: global, per project, or per chat (mirrors the dsh project-memory scopes). */
export function normalizeMemory(input, now) {
  return {
    id: input.id,
    scope: input.scope,
    projectId: input.projectId ?? null,
    sessionId: input.sessionId ?? null,
    text: input.text,
    source: input.source ?? 'manual',
    staleAt: input.staleAt ?? null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

export function validateMemory(memory) {
  const errors = [];
  if (!memory || typeof memory !== 'object') return { ok: false, errors: ['memory must be an object'] };
  if (!isId('memory', memory.id)) errors.push('id is not a memory id');
  oneOf(errors, 'scope', memory.scope, MEMORY_SCOPES, { required: true });
  text(errors, 'text', memory.text, LIMITS.memoryText, { required: true });
  oneOf(errors, 'source', memory.source, MEMORY_SOURCES, { required: true });
  if (memory.scope === 'project' && !isId('project', memory.projectId)) errors.push('projectId is required for project-scope memory');
  if (memory.scope === 'chat' && (typeof memory.sessionId !== 'string' || !memory.sessionId.startsWith('ses'))) {
    errors.push('sessionId is required for chat-scope memory');
  }
  if (memory.projectId != null && !isId('project', memory.projectId)) errors.push('projectId is not a project id');
  if (memory.sessionId != null && (typeof memory.sessionId !== 'string' || !memory.sessionId.startsWith('ses'))) {
    errors.push('sessionId is not a session id');
  }
  timestamp(errors, 'createdAt', memory.createdAt, { required: true });
  timestamp(errors, 'updatedAt', memory.updatedAt, { required: true });
  timestamp(errors, 'staleAt', memory.staleAt);
  return { ok: errors.length === 0, errors };
}

/** A goal: a durable objective a spec and tasks hang from. Free-form status transitions
 * (OPEN/ACHIEVED/DROPPED) are validated here; the command layer owns revision bumps. */
export function normalizeGoal(input, now) {
  return {
    id: input.id,
    projectId: input.projectId ?? null,
    title: input.title,
    purpose: input.purpose ?? '',
    status: input.status ?? 'OPEN',
    revision: input.revision ?? 1,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

export function validateGoal(goal) {
  const errors = [];
  if (!goal || typeof goal !== 'object') return { ok: false, errors: ['goal must be an object'] };
  if (!isId('goal', goal.id)) errors.push('id is not a goal id');
  text(errors, 'title', goal.title, LIMITS.title, { required: true });
  text(errors, 'purpose', goal.purpose, LIMITS.description);
  oneOf(errors, 'status', goal.status, GOAL_STATUSES, { required: true });
  if (goal.projectId != null && !isId('project', goal.projectId)) errors.push('projectId is not a project id');
  if (!Number.isInteger(goal.revision) || goal.revision < 1) errors.push('revision must be a positive integer');
  timestamp(errors, 'createdAt', goal.createdAt, { required: true });
  timestamp(errors, 'updatedAt', goal.updatedAt, { required: true });
  return { ok: errors.length === 0, errors };
}

/** A spec version for a goal. Scope changes are a new version (the upsert command bumps
 * `version`), never an in-place edit of history - the log keeps every version's event. */
export function normalizeSpec(input, now) {
  return {
    id: input.id,
    goalId: input.goalId,
    version: input.version ?? 1,
    requirements: Array.isArray(input.requirements)
      ? input.requirements.map((r) => ({ id: r?.id, ears: r?.ears, priority: r?.priority ?? 'P2' }))
      : input.requirements,
    nonFunctional: input.nonFunctional ?? [],
    risks: input.risks ?? [],
    outOfScope: input.outOfScope ?? [],
    estimatedCost: input.estimatedCost ?? null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

export function validateSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') return { ok: false, errors: ['spec must be an object'] };
  if (!isId('spec', spec.id)) errors.push('id is not a spec id');
  if (!isId('goal', spec.goalId)) errors.push('goalId is not a goal id');
  if (!Number.isInteger(spec.version) || spec.version < 1) errors.push('version must be a positive integer');
  if (!Array.isArray(spec.requirements) || spec.requirements.length === 0) errors.push('requirements must be a non-empty array');
  else if (spec.requirements.length > 50) errors.push('requirements has more than 50 items');
  else spec.requirements.forEach((r, i) => {
    if (!r || typeof r !== 'object') { errors.push(`requirements[${i}] must be an object`); return; }
    text(errors, `requirements[${i}].id`, r.id, LIMITS.short, { required: true });
    text(errors, `requirements[${i}].ears`, r.ears, 2000, { required: true });
    oneOf(errors, `requirements[${i}].priority`, r.priority, PRIORITIES);
  });
  for (const field of ['nonFunctional', 'risks', 'outOfScope']) {
    if (spec[field] !== undefined) {
      if (!Array.isArray(spec[field]) || spec[field].length > 50) errors.push(`${field} must be an array of at most 50 items`);
      else spec[field].forEach((entry, i) => text(errors, `${field}[${i}]`, entry, 2000));
    }
  }
  if (spec.estimatedCost != null) {
    const cost = spec.estimatedCost;
    if (typeof cost !== 'object' || Array.isArray(cost)) errors.push('estimatedCost must be an object');
    else {
      text(errors, 'estimatedCost.currency', cost.currency, 10);
      if (cost.min !== undefined && (!Number.isFinite(cost.min) || cost.min < 0)) errors.push('estimatedCost.min must be a non-negative number');
      if (cost.max !== undefined && (!Number.isFinite(cost.max) || cost.max < 0)) errors.push('estimatedCost.max must be a non-negative number');
      text(errors, 'estimatedCost.note', cost.note, 500);
    }
  }
  timestamp(errors, 'createdAt', spec.createdAt, { required: true });
  timestamp(errors, 'updatedAt', spec.updatedAt, { required: true });
  return { ok: errors.length === 0, errors };
}

/** A deployment tracking record (read-only adapter data: who deployed what, where, outcome). */
export function normalizeDeployment(input, now) {
  return {
    id: input.id,
    projectId: input.projectId,
    environment: input.environment,
    ref: input.ref ?? null,
    status: input.status ?? 'PENDING',
    url: input.url ?? null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

export function validateDeployment(deployment) {
  const errors = [];
  if (!deployment || typeof deployment !== 'object') return { ok: false, errors: ['deployment must be an object'] };
  if (!isId('deployment', deployment.id)) errors.push('id is not a deployment id');
  if (!isId('project', deployment.projectId)) errors.push('projectId is not a project id');
  text(errors, 'environment', deployment.environment, 100, { required: true });
  oneOf(errors, 'status', deployment.status, DEPLOYMENT_STATUSES, { required: true });
  text(errors, 'ref', deployment.ref, 500);
  text(errors, 'url', deployment.url, 2000);
  timestamp(errors, 'createdAt', deployment.createdAt, { required: true });
  timestamp(errors, 'updatedAt', deployment.updatedAt, { required: true });
  return { ok: errors.length === 0, errors };
}

export function validateExecution(execution) {
  const errors = [];
  if (!execution || typeof execution !== 'object') return { ok: false, errors: ['execution must be an object'] };
  if (!isId('execution', execution.id)) errors.push('id is not an execution id');
  if (!isId('task', execution.taskId)) errors.push('taskId is not a task id');
  if (typeof execution.root !== 'string' || !execution.root.startsWith('/')) errors.push('root must be an absolute path');
  if (typeof execution.workerId !== 'string' || execution.workerId.length === 0) errors.push('workerId is required');
  if (!Number.isInteger(execution.attempt) || execution.attempt < 1) errors.push('attempt must be a positive integer');
  if (!execution.lease || !Number.isInteger(execution.lease.generation) || !Number.isFinite(execution.lease.expiresAt)) {
    errors.push('lease with a generation and an expiry is required');
  }
  return { ok: errors.length === 0, errors };
}

// --- Learned patterns: the PASS checks a completed task proved, keyed by their command signature. ---

export const PATTERN_STATUSES = ['ACTIVE', 'DISABLED'];

/** The deterministic signature of a check/acceptance list: the sorted unique command texts
 *  (a string entry is its own command; an object entry counts only through its `command`),
 *  encoded as a JSON array so a command containing a newline cannot collide with two commands. */
export function patternSignature(entries) {
  const commands = new Set();
  for (const entry of entries ?? []) {
    const command = typeof entry === 'string' ? entry : entry?.command;
    if (typeof command === 'string' && command.trim() !== '') commands.add(command);
  }
  if (commands.size === 0) return '';
  return JSON.stringify([...commands].sort());
}

/** A learned pattern with defaults for the optional fields. Does not validate. */
export function normalizePattern(input, now = Date.now()) {
  const checks = (Array.isArray(input.checks) ? input.checks : []).map((check) => ({
    name: check?.name,
    result: check?.result ?? 'PASS',
    ...(typeof check?.command === 'string' ? { command: check.command } : {}),
    ...(Number.isInteger(check?.exitCode) ? { exitCode: check.exitCode } : {}),
  }));
  const stats = input.stats ?? {};
  return {
    id: input.id,
    projectId: input.projectId ?? null,
    sourceTaskId: input.sourceTaskId,
    checks,
    signature: input.signature ?? patternSignature(checks),
    status: input.status ?? 'ACTIVE',
    stats: {
      runs: Number.isInteger(stats.runs) ? stats.runs : 0,
      passes: Number.isInteger(stats.passes) ? stats.passes : 0,
      lastRunAt: stats.lastRunAt ?? null,
    },
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  };
}

export function validatePattern(pattern) {
  const errors = [];
  if (!pattern || typeof pattern !== 'object') return { ok: false, errors: ['pattern must be an object'] };
  if (!isId('pattern', pattern.id)) errors.push('id is not a pattern id');
  if (pattern.projectId !== undefined && pattern.projectId !== null && !isId('project', pattern.projectId)) errors.push('projectId is not a project id');
  if (!isId('task', pattern.sourceTaskId)) errors.push('sourceTaskId is not a task id');
  if (!Array.isArray(pattern.checks) || pattern.checks.length === 0) errors.push('checks must be a non-empty array');
  else if (pattern.checks.length > 50) errors.push('checks has more than 50 items');
  else pattern.checks.forEach((check, i) => {
    if (!check || typeof check !== 'object') { errors.push(`checks[${i}] must be an object`); return; }
    text(errors, `checks[${i}].name`, check.name, LIMITS.short, { required: true });
    if (check.result !== 'PASS') errors.push(`checks[${i}] must be a PASS check`);
    if (check.command !== undefined && (typeof check.command !== 'string' || check.command.length > 2000)) errors.push(`checks[${i}].command is too long`);
    if (check.exitCode !== undefined && !Number.isInteger(check.exitCode)) errors.push(`checks[${i}].exitCode must be an integer`);
  });
  text(errors, 'signature', pattern.signature, 200000, { required: true });
  oneOf(errors, 'status', pattern.status, PATTERN_STATUSES, { required: true });
  const stats = pattern.stats;
  if (!stats || typeof stats !== 'object') errors.push('stats must be an object');
  else {
    if (!Number.isInteger(stats.runs) || stats.runs < 0) errors.push('stats.runs must be a non-negative integer');
    if (!Number.isInteger(stats.passes) || stats.passes < 0) errors.push('stats.passes must be a non-negative integer');
    if (Number.isInteger(stats.runs) && Number.isInteger(stats.passes) && stats.passes > stats.runs) errors.push('stats.passes cannot exceed stats.runs');
    if (stats.lastRunAt !== null && stats.lastRunAt !== undefined && !Number.isFinite(stats.lastRunAt)) errors.push('stats.lastRunAt must be a timestamp or null');
  }
  timestamp(errors, 'createdAt', pattern.createdAt, { required: true });
  timestamp(errors, 'updatedAt', pattern.updatedAt, { required: true });
  return { ok: errors.length === 0, errors };
}
