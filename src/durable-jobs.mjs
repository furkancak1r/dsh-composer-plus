import { randomUUID, createHash } from 'node:crypto';
import { isAbsolute, join, sep } from 'node:path';
import { EventLog, CorruptLogError } from './pdos/store/event-log.mjs';
import { backoffMs } from './pdos/engine/retry.mjs';

const states = ['queued', 'running', 'waiting', 'retrying', 'failed', 'done', 'cancelled', 'blocked'];
const kinds = { notify: ['notify'], task: ['task', 'notify'], plan: ['session', 'plan', 'prompt', 'notify'] };
const terminal = job => ['done', 'failed', 'cancelled'].includes(job.state);
const integer = (n, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
const identifier = s => typeof s === 'string' && /^[\w:.-]{1,128}$/.test(s) && !/^\.+$/.test(s);
const checksum = job => createHash('sha256').update(JSON.stringify(job)).digest('hex');
const historyLimit = 50;
const transient = new Set(['network', 'rate-limit', 'server', 'aiproxy-outage']);
const permanent = new Set(['denied', 'stopped', 'deadline', 'tokens', 'destructive', 'unsupported']);
const noticeText = /^(?:Workflow [a-z_]{1,32} #[0-9]{1,16}|(?:Matching issue|PR review comment) #[0-9]{1,16}|Local main at [a-f0-9]{12}|npm test exited with code [0-9]{1,3}|Dependency audit: [0-9]{1,8} findings)$/;
function check(ok) {
  if (!ok) throw new TypeError('Invalid durable job or transition');
}

// Only trusted adapters classify failures. Error messages, stderr and remote payloads never enter the log.
export class JobFailure extends Error {
  constructor(code, { notDispatched = false } = {}) {
    if (integer(code, 500, 599)) code = 'server';
    if (code === 429) code = 'rate-limit';
    super(transient.has(code) || permanent.has(code) ? code : 'permanent');
    this.notDispatched = notDispatched === true;
  }
}

function validate(job) {
  const b = job.budget;
  check(identifier(job.workspaceId) && identifier(job.idempotencyKey) && typeof job.kind === 'string'
    && Object.hasOwn(kinds, job.kind) && (job.sessionId === null || identifier(job.sessionId))
    && typeof job.destructive === 'boolean' && integer(b?.maxAttempts, 1, 100)
    && integer(b.maxElapsedMs, 1, 30 * 86400000) && integer(b.maxTokens, 0, 100000000)
    && integer(job.tokensReserved, 0, b.maxTokens) && integer(job.attempts, 0, b.maxAttempts)
    && states.includes(job.state) && identifier(job.id) && identifier(job.requestId)
    && integer(job.createdAt, 0) && integer(job.nextRun, 0)
    && ['pending', 'approved', 'denied', 'none'].includes(job.approvalState));
  const cp = job.checkpoint;
  check(cp && Object.keys(cp).every(k => ['ruleId', 'noticeId', 'identity', 'text', 'projectId', 'taskId', 'steps', 'pending'].includes(k)));
  for (const key of ['ruleId', 'noticeId', 'identity', 'projectId', 'taskId']) {
    if (Object.hasOwn(cp, key)) check(identifier(cp[key]));
  }
  if (Object.hasOwn(cp, 'text')) check(typeof cp.text === 'string' && cp.text.length <= 96 && noticeText.test(cp.text));
  const order = kinds[job.kind];
  check(Array.isArray(cp.steps) && cp.steps.length <= order.length && cp.steps.every((s, i) => s === order[i])
    && (cp.pending === null || (typeof cp.pending === 'string' && cp.pending === order[cp.steps.length])));
}

function receipt(job, value) {
  const { pending, steps } = job.checkpoint;
  const checkpoint = { ...job.checkpoint, steps: [...steps, pending], pending: null };
  if (pending === 'task' || pending === 'session') check(identifier(value));
  else check(value === true);
  if (pending === 'task') checkpoint.taskId = value;
  return { checkpoint, ...(pending === 'session' && { sessionId: value }) };
}

// Roots are canonical directories supplied by the Host. Unknown roots run alone.
export function hasProjectSlot(root, occupied) {
  return occupied.length < 2 && occupied.every(other => root && other && !overlaps(root, other));
}
function overlaps(a, b) {
  return a === b || a.startsWith(b + sep) || b.startsWith(a + sep);
}

// Pull-driven. The Host owns the opt-in switch, workspace guards and polling cadence.
// execute(job, { step, signal }) must put EVERY effect inside await step(name, fn, tokenCeiling).
// Callbacks return the session/task ID for those operations and true for confirmed plan,
// prompt and notify. Repeated completed steps return their receipt without invoking fn.
// reconcile(job, signal) is read-only and returns { status: 'applied', value } with a verified
// receipt, { status: 'absent' } only for proof of non-dispatch, or no evidence (blocked).
export function openDurableJobs(home, { execute, reconcile, beforeRun, rootOf, polling = () => [], wake, now = Date.now, random = Math.random }) {
  check(isAbsolute(home) && typeof execute === 'function' && (!reconcile || typeof reconcile === 'function'));
  const log = new EventLog(join(home, 'storages', 'dsh-composer-plus', 'jobs'), { now });
  const jobs = new Map(), keys = new Map(), circuits = new Map();
  let closed = false, storageError;
  const active = new Map();
  // A manual check may collect events on an already occupied plan root.
  function occupiedRoots(manualRoot) {
    const occupied = [...polling()];
    for (const { root } of active.values()) {
      if (root && manualRoot && overlaps(root, manualRoot)) continue;
      // Count a probe and its owning job once, retaining the wider boundary.
      const i = root && active.size === 1 ? occupied.findIndex(other => other && overlaps(root, other)) : -1;
      if (i < 0) occupied.push(root);
      else if (root.length < occupied[i].length) occupied[i] = root;
    }
    return occupied;
  }
  function lane(j) {
    try {
      const root = rootOf?.(j.workspaceId);
      return typeof root === 'string' && isAbsolute(root) ? root : null;
    } catch { return null; }
  }
  const circuitKey = j => j.workspaceId + '/' + j.kind;
  function apply(job, at) {
    const old = jobs.get(job.id);
    const history = old?.history ?? [];
    history.push({ at, state: job.state, attempt: job.attempts, reason: job.reason, error: job.lastError });
    if (history.length > historyLimit) history.shift();
    jobs.set(job.id, { ...job, history });
    keys.set(job.idempotencyKey, job.id);
    const key = circuitKey(job);
    if (job.state === 'done') circuits.delete(key);
    if (old?.state === 'running' && ['failed', 'retrying'].includes(job.state) && transient.has(job.lastError)) {
      const previous = circuits.get(key);
      const count = previous && at - previous.at < 60000 ? previous.count + 1 : 1;
      circuits.set(key, { count, at, until: count >= 3 ? at + 60000 : 0 });
    }
    return jobs.get(job.id);
  }
  try {
    let seq = 0;
    for (const event of log.open()) {
      const j = event.job;
      if (event.type !== 'job' || event.seq !== ++seq || !integer(event.ts, 0) || !j || checksum(j) !== event.hash
        || (keys.has(j.idempotencyKey) && keys.get(j.idempotencyKey) !== j.id)
        || (jobs.has(j.id) && (terminal(jobs.get(j.id)) || jobs.get(j.id).requestId !== j.requestId))) {
        throw new CorruptLogError('Invalid durable job journal');
      }
      validate(j);
      apply(j, event.ts);
    }
  } catch (error) { log.close(); throw error; }

  function close() {
    closed = true;
    for (const a of active.values()) a.controller.abort();
    log.close();
  }
  function save(job, changes) {
    check(!closed && jobs.get(job.id) === (job.history ? job : undefined));
    const { history, ...next } = { ...job, ...changes };
    validate(next);
    try {
      const event = log.append({ type: 'job', job: next, hash: checksum(next) });
      return apply(next, event.ts);
    } catch (error) { storageError = error; close(); throw error; }
  }
  function find(id) {
    check(!closed && jobs.has(id));
    return jobs.get(id);
  }
  function enqueue(input) {
    check(!closed && input && Object.keys(input).every(k => ['workspaceId', 'sessionId', 'kind', 'budget',
      'idempotencyKey', 'checkpoint', 'destructive', 'approvalState'].includes(k)));
    const { workspaceId, sessionId = null, kind, budget, idempotencyKey, destructive = false,
      approvalState = 'none', checkpoint = {} } = input;
    check(['pending', 'none'].includes(approvalState) && (!destructive || approvalState === 'pending')
      && checkpoint && typeof checkpoint === 'object' && !Array.isArray(checkpoint)
      && !['steps', 'pending', 'taskId'].some(k => Object.hasOwn(checkpoint, k)));
    const createdAt = now();
    const waiting = approvalState === 'pending';
    const job = { id: randomUUID(), requestId: randomUUID(), workspaceId, sessionId, kind, idempotencyKey,
      destructive, createdAt, approvalState, budget: { maxAttempts: budget?.maxAttempts,
        maxElapsedMs: budget?.maxElapsedMs, maxTokens: budget?.maxTokens },
      attempts: 0, tokensReserved: 0, checkpoint: { ...checkpoint, steps: [], pending: null },
      state: waiting ? 'waiting' : 'queued', nextRun: waiting ? 0 : createdAt,
      reason: waiting ? 'approval' : 'queued', lastError: '' };
    validate(job);
    if (keys.has(idempotencyKey)) {
      const prior = find(keys.get(idempotencyKey));
      check(prior.workspaceId === workspaceId && prior.kind === kind);
      return structuredClone(prior);
    }
    const saved = save(job, {});
    wake?.();
    return structuredClone(saved);
  }

  function hold(j, reason, nextRun) {
    const result = save(j, { state: 'waiting', reason, nextRun });
    active.get(j.id)?.controller.abort();
    return structuredClone(result);
  }
  const scheduled = j => ['queued', 'retrying'].includes(j.state) ||
    (j.state === 'waiting' && !['paused', 'approval'].includes(j.reason));

  function control(id, action) {
    const j = find(id);
    if (terminal(j)) return structuredClone(j);
    let patch;
    if (action === 'cancel' || action === 'deny') {
      patch = { state: 'cancelled', reason: action === 'deny' ? 'denied' : 'stopped', nextRun: 0,
        ...(action === 'deny' && { approvalState: 'denied' }) };
    } else if (action === 'pause') {
      check(j.state !== 'blocked' && j.reason !== 'paused' && j.approvalState !== 'pending');
      patch = { state: 'waiting', reason: 'paused' };
    } else {
      check(j.state === 'waiting' && (j.approvalState === 'pending' ? action === 'approve' : action === 'resume'));
      const uncertain = j.checkpoint.pending !== null;
      patch = { state: uncertain ? 'blocked' : 'queued', reason: uncertain ? 'unknown effect' : 'queued',
        nextRun: uncertain ? 0 : Math.max(j.nextRun, now()), ...(action === 'approve' && { approvalState: 'approved' }) };
    }
    const result = save(j, patch);
    active.get(id)?.controller.abort();
    wake?.();
    return structuredClone(result);
  }

  async function run(id) {
    let j = find(id);
    const recovering = j.state === 'running' || (j.state === 'blocked' && j.checkpoint.pending !== null);
    const root = lane(j);
    if (active.has(id) || !hasProjectSlot(root, occupiedRoots()) || (!recovering && (!scheduled(j) || j.nextRun > now()))) return structuredClone(j);
    const deadline = j.createdAt + j.budget.maxElapsedMs;
    const write = patch => { j = save(j, patch); };
    const end = (state, reason, lastError = '') => write({ state, reason, lastError, nextRun: 0 });
    const controller = new AbortController();
    const { signal } = controller;
    active.set(id, { root, controller });
    let timer;
    const current = () => !closed && jobs.get(id) === j && active.get(id)?.controller === controller;
    function guard() {
      if (!current() || signal.aborted || now() >= deadline) throw new JobFailure('deadline');
    }
    // The timer never writes. Timeout and storage errors settle the caller's promise.
    // Race uncooperative adapters too. A late step cannot pass guard after shutdown.
    function arm() {
      const left = deadline - now();
      if (left <= 0) return controller.abort();
      timer = setTimeout(arm, Math.min(left, 2147483647));
    }
    const interrupted = new Promise(resolve => {
      signal.addEventListener('abort', () => resolve(undefined), { once: true });
    });
    // The native loop may make multiple model calls (including retries) inside
    // one prompt. Charge each requested output ceiling before admitting it.
    function reserve(tokens) {
      guard();
      check(j.checkpoint.pending === 'prompt' && integer(tokens, 1));
      if (tokens > j.budget.maxTokens - j.tokensReserved) throw new JobFailure('tokens');
      write({ tokensReserved: j.tokensReserved + tokens, reason: 'output tokens reserved' });
    }
    async function step(name, fn, tokens = 0) {
      guard();
      const cp = j.checkpoint;
      check(!cp.pending && typeof fn === 'function' && typeof name === 'string' && kinds[j.kind].includes(name));
      if (cp.steps.includes(name)) return name === 'session' ? j.sessionId : name === 'task' ? cp.taskId : true;
      const metered = name === 'prompt' && tokens === reserve;
      check(kinds[j.kind][cp.steps.length] === name && (metered || (integer(tokens, 0) && (name !== 'prompt' || tokens > 0))));
      const before = j.tokensReserved;
      const charge = metered ? 0 : tokens;
      if (charge > j.budget.maxTokens - before) throw new JobFailure('tokens');
      write({ checkpoint: { ...cp, pending: name }, tokensReserved: before + charge, reason: name + ' pending' });
      guard();
      let result;
      try { result = await fn(signal); }
      catch (error) {
        guard();
        if (error instanceof JobFailure && error.notDispatched === true && transient.has(error.message)) {
          write({ checkpoint: cp, reason: 'verified absent' });
        }
        throw error;
      }
      guard();
      if (metered && j.tokensReserved === before) throw new JobFailure('tokens');
      write({ ...receipt(j, result), reason: name + ' confirmed' });
      return result;
    }
    try {
      if (j.checkpoint.steps.includes('notify')) {
        end('done', 'verified');
        return structuredClone(j);
      }
      arm();
      guard();
      const stop = beforeRun?.(structuredClone(j));
      if (stop) {
        if (stop.wait) return hold(j, stop.wait, Math.min(now() + 60000, deadline));
        end('blocked', stop.block);
        return structuredClone(j);
      }
      if (j.checkpoint.pending) {
        if (!reconcile) {
          if (j.state !== 'blocked') end('blocked', 'unknown effect');
          return structuredClone(j);
        }
        const evidence = await Promise.race([reconcile(structuredClone(j), signal), interrupted]);
        guard();
        if (evidence?.status === 'applied') {
          const value = ['session', 'task'].includes(j.checkpoint.pending) ? evidence.value : true;
          write({ ...receipt(j, value), state: 'running', reason: 'verified' });
        } else if (evidence?.status === 'absent' && !j.destructive) {
          write({ checkpoint: { ...j.checkpoint, pending: null }, state: 'running', reason: 'verified absent' });
        } else {
          if (j.state !== 'blocked') end('blocked', 'unknown effect');
          return structuredClone(j);
        }
      }
      if (j.checkpoint.steps.includes('notify')) end('done', 'verified');
      else if (now() >= deadline) end('failed', 'deadline', 'deadline');
      else if (j.attempts && j.destructive) end('blocked', 'destructive');
      else if (j.attempts >= j.budget.maxAttempts) end('failed', 'attempt limit', j.lastError);
      else if (circuits.get(circuitKey(j))?.until > now()) {
        const nextRun = circuits.get(circuitKey(j)).until;
        if (nextRun >= deadline) end('failed', 'deadline', 'deadline');
        else write({ state: 'retrying', reason: 'circuit open', nextRun });
      } else {
        write({ state: 'running', attempts: j.attempts + 1, nextRun: 0, reason: 'started', lastError: '' });
        guard();
        await Promise.race([execute(structuredClone(j), { signal, step, reserve }), interrupted]);
        guard();
        check(!j.checkpoint.pending && j.checkpoint.steps.includes('notify'));
        end('done', 'completed');
      }
    } catch (err) {
      if (storageError) throw storageError;
      if (current()) {
        const code = err instanceof JobFailure && (transient.has(err.message)
          || permanent.has(err.message)) ? err.message : 'permanent';
        if (signal.aborted || now() >= deadline) end(j.checkpoint.pending ? 'blocked' : 'failed', 'deadline', 'deadline');
        else if (code === 'denied' || code === 'stopped') control(id, code === 'denied' ? 'deny' : 'cancel');
        else if (j.checkpoint.pending) end('blocked', code === 'tokens' ? 'output budget' : 'unknown effect', code);
        else if (transient.has(code) && !j.destructive && j.attempts < j.budget.maxAttempts) {
          const due = now() + backoffMs(j.attempts, { random });
          const circuit = circuits.get(circuitKey(j));
          const opens = circuit?.count >= 2 && now() - circuit.at < 60000;
          const nextRun = opens ? Math.max(due, now() + 60000) : due;
          if (nextRun >= deadline) end('failed', 'deadline', code);
          else write({ state: 'retrying', reason: opens ? 'circuit open' : 'backoff', nextRun, lastError: code });
        } else end('failed', code, code);
      }
    } finally {
      clearTimeout(timer);
      active.delete(id);
      if (!closed) wake?.();
    }
    return structuredClone(jobs.get(id));
  }
  return {
    enqueue, run, close, occupiedRoots, get: id => structuredClone(find(id)),
    list(limit = 50, offset = 0, matches = () => true) {
      check(!closed && integer(limit, 1, 100) && integer(offset, 0));
      return structuredClone(Array.from(jobs.values()).reverse().filter(matches).slice(offset, offset + limit));
    },
    suspend(reason) {
      for (const j of jobs.values()) {
        if ((j.state === 'running' || scheduled(j)) && j.reason !== reason) hold(j, reason, j.nextRun);
      }
    },
    cancelRule(ruleId) {
      for (const j of jobs.values()) if (j.checkpoint.ruleId === ruleId && !terminal(j)) control(j.id, 'cancel');
    },
    pause: id => control(id, 'pause'), resume: id => control(id, 'resume'),
    cancel: id => control(id, 'cancel'), approve: id => control(id, 'approve'), deny: id => control(id, 'deny'),
    async tick() {
      check(!closed);
      const occupied = occupiedRoots();
      if (occupied.length >= 2) return null;
      const at = now();
      let due;
      for (const j of jobs.values()) {
        if (active.has(j.id)) continue;
        const recovering = j.state === 'running';
        if (!recovering && (!scheduled(j) || j.nextRun > at || (due && j.nextRun >= due.nextRun))) continue;
        if (!hasProjectSlot(lane(j), occupied)) continue;
        if (recovering) return run(j.id);
        due = j;
      }
      return due ? run(due.id) : null;
    },
  };
}
