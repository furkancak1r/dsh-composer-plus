import { hasProjectSlot, openDurableJobs, JobFailure } from './durable-jobs.mjs';
import { installJobsHost } from './jobs-host.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { constants, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';

const levels = ['low', 'moderate', 'high', 'critical'];
const hours = /^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/;
const conditions = {
  workflow: /^(failure|success|any)$/,
  issue: /^(label:[\p{L}\p{N} _.:+/-]{1,64}|assignee:[a-zA-Z0-9-]{1,39})$/u,
  review: /^(?:[1-9]\d{0,8})?$/,
  main: /^$/,
  test: /^npm test$/,
  audit: /^(low|moderate|high|critical)$/,
};
const fields = 'workspaceId source condition action intervalMinutes quiet window budget dedupeKey'.split(' ');
const digest = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const string = (s, max) => typeof s === 'string' && s.length <= max && !/[\x00-\x1f\x7f]/.test(s);
const number = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const exact = (obj, keys) => obj && typeof obj === 'object' && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));
function requireThat(ok, message = 'Invalid watcher request', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { watcherStatus: status });
}
function validate(r) {
  requireThat(string(r.workspaceId, 128) && /^[\w.:-]+$/.test(r.workspaceId) && !/^\.+$/.test(r.workspaceId)
    && typeof r.source === 'string' && Object.hasOwn(conditions, r.source)
    && string(r.condition, 96) && r.condition === r.condition.trim() && conditions[r.source].test(r.condition)
    && ['notify', 'task', 'plan'].includes(r.action)
    && number(r.intervalMinutes, 5, 1440) && number(r.budget, 1, 100)
    && string(r.dedupeKey, 128) && r.dedupeKey === r.dedupeKey.trim()
    && [r.quiet, r.window].every(v => v === '' || (string(v, 11) && hours.test(v) && v.slice(0, 5) !== v.slice(6))));
}
function pause(r, now) {
  const date = new Date(now);
  const time = [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
  function inside(range) {
    const [a, b] = range.split('-');
    return a < b ? time >= a && time < b : time >= a || time < b;
  }
  if (r.used >= r.budget) return 'Budget exhausted';
  if (r.quiet && inside(r.quiet)) return 'Quiet hours';
  if (r.window && !inside(r.window)) return 'Outside work window';
  return '';
}

// Consume a local npm audit --json report. Never send a lockfile or read project npm configuration.
async function audit(root, level) {
  const path = join(root, 'npm-audit.json');
  const stat = statSync(path);
  requireThat(realpathSync(path) === path && stat.isFile() && stat.size <= 2 ** 20, 'Invalid audit report');
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  try {
    const actual = await file.stat();
    requireThat(actual.isFile() && actual.ino === stat.ino && actual.dev === stat.dev, 'Audit report changed');
    const buf = Buffer.alloc(stat.size + 1);
    const { bytesRead } = await file.read(buf, 0, buf.length, 0);
    requireThat(bytesRead === stat.size, 'Audit report changed');
    const report = JSON.parse(buf.toString('utf8', 0, bytesRead));
    const counts = levels.slice(levels.indexOf(level)).map(k => report.metadata.vulnerabilities[k]);
    requireThat(!report.error && counts.every(n => number(n, 0, 1000000)), 'Invalid audit report');
    const total = counts.reduce((a, b) => a + b);
    if (total) return [digest(report.vulnerabilities, counts), 'Dependency audit: ' + total + ' findings'];
  } finally { await file.close(); }
}

const github = source => ['workflow', 'issue', 'review'].includes(source);
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const repoPattern = /^([a-z0-9-]{1,39})\/([a-z0-9_.-]{1,100})$/;
const maxPending = 100;
const planPrefix = 'Read-only investigation. Propose a plan only. Do not modify files or external systems. ';
const denial = 'Watcher plans allow only local project text reads.';
function output(result) {
  requireThat(result.code === 0 && !result.truncated, 'Watcher poll failed');
  return result.stdout.trim();
}
async function origin(git) {
  const url = await git(['config', '--local', '--no-includes', '--get', 'remote.origin.url']);
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([a-z0-9-]{1,39}\/[a-z0-9_.-]{1,100}?)(?:\.git)?$/i.exec(url);
  requireThat(match && !/\/\.+$/.test(match[1]), 'Expected a GitHub origin');
  return match[1];
}
async function poll(r, guard, signal, { subprocess, runGit, runTool }) {
  const { source, condition } = r;
  const root = guard();
  if (source === 'audit') {
    const event = await audit(root, condition);
    return event ? [event] : [];
  }
  const git = async args => output(await runGit(subprocess, root, args, signal));
  requireThat(await git(['rev-parse', '--show-toplevel']) === root, 'Workspace must be a repository root');
  if (source === 'main') {
    const sha = await git(['rev-parse', '--verify', 'refs/heads/main']);
    requireThat(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sha), 'Invalid main revision');
    return [[sha, 'Local main at ' + sha.slice(0, 12)]];
  }
  requireThat(r.repo, 'Re-add this rule to pin its GitHub repository');
  const gh = await subprocess.resolveExecutable('gh');
  requireThat(isAbsolute(gh), 'GitHub CLI unavailable');
  let path;
  if (source === 'workflow') path = 'actions/runs?status=completed&per_page=20';
  else if (source === 'issue') {
    const filter = condition.startsWith('label:') ? 'labels=' : 'assignee=';
    path = 'issues?state=open&per_page=20&' + filter + encodeURIComponent(condition.slice(condition.indexOf(':') + 1));
  } else path = 'pulls/' + (condition ? condition + '/' : '') + 'comments?sort=created&direction=desc&per_page=20';
  const raw = await origin(git);
  requireThat(raw.toLowerCase() === r.repo, 'GitHub repository changed');
  guard();
  const args = ['api', '--hostname', 'github.com', '--method', 'GET', 'repos/' + r.repo + '/' + path];
  const env = { GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' };
  for (const key of ['GH_TOKEN', 'GITHUB_TOKEN']) if (process.env[key]) env[key] = process.env[key];
  const data = JSON.parse(output(await runTool(subprocess, gh, root, args, signal, { env })));
  const rows = source === 'workflow' ? data.workflow_runs : data;
  requireThat(Array.isArray(rows) && rows.length <= 20, 'Invalid GitHub events');
  const events = [];
  for (const row of rows.reverse()) {
    if (source === 'issue' && row.pull_request) continue;
    if (source === 'workflow' && condition !== 'any' && row.conclusion !== condition) continue;
    requireThat(number(row.id, 1, Number.MAX_SAFE_INTEGER), 'Invalid GitHub event');
    let text = source === 'issue' ? 'Matching issue' : 'PR review comment';
    if (source === 'workflow') {
      requireThat(typeof row.conclusion === 'string' && /^[a-z_]{1,32}$/.test(row.conclusion), 'Invalid workflow result');
      text = 'Workflow ' + row.conclusion;
    }
    const attempt = source === 'workflow' && number(row.run_attempt, 1, 100000) ? row.run_attempt : 0;
    const id = source === 'issue' && number(row.number, 1, 1e9) ? row.number : row.id;
    events.push([[r.repo, row.id, attempt], text + ' #' + id, [raw, row.id, attempt]]);
  }
  return events;
}

/** Safe diagnostics key for a job error: fixed codes only, never free text or paths. */
export const jobErrorKey = (err) => (typeof err === 'string' && /^[A-Za-z0-9_.:-]{1,64}$/.test(err) ? err : undefined);
export function installWatchers(ctx, home, deps) {
  const { serviceOf, pdosHandle, push, isRootChat, now = Date.now, profiles } = deps;
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const file = join(dir, 'watchers.json');
  const running = new Map();
  // Keep a separate immutable session marker. Removing a rule, pruning notices or
  // losing watchers.json must never turn a watcher-created chat into a writable one.
  const markers = join(dir, 'watcher-plans');
  const protectedIds = new Map();
  const plans = new Map();
  const guarded = new WeakSet(), checked = new WeakSet();
  const metered = new Set();
  let closed = false, timer, jobs, immediate;
  function polling() {
    const roots = Array.from(running.values(), entry => entry.root);
    // Direct prompts outlive admission. Durable plans already own a job slot.
    for (const plan of plans.values()) {
      if (!plan.finish && !running.has(plan.rule.id)) roots.push(plan.root);
    }
    return roots;
  }
  function pollRoot(r) {
    try { return workspace(r.workspaceId).root; } catch { return null; }
  }
  // Both switches are on unless saved off (the owner's choice, 2026-12-23). Without a rule, nothing runs.
  let state = { on: true, durableJobs: true, rules: [], notices: [], claims: [] };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    if (Object.hasOwn(saved, 'checksum')) {
      const { checksum, ...payload } = saved;
      requireThat(checksum === digest(payload));
      delete saved.checksum;
    }
    requireThat(typeof saved.on === 'boolean' && Array.isArray(saved.rules) && saved.rules.length <= 64
      && Array.isArray(saved.notices) && Array.isArray(saved.claims) && saved.claims.length <= 10000 && saved.claims.every(hash));
    for (const r of saved.rules) {
      validate(r);
      requireThat(string(r.id, 64) && hash(r.identity) && number(r.used, 0, r.budget)
        && Number.isSafeInteger(r.nextCheck) && Number.isSafeInteger(r.lastCheck));
      if (r.repo !== undefined) requireThat(github(r.source) && typeof r.repo === 'string' && repoPattern.test(r.repo) && !/\/\.+$/.test(r.repo));
      r.pending ??= [];
      requireThat(Array.isArray(r.pending) && r.pending.length <= maxPending && r.pending.every(e =>
        exact(e, ['fingerprint', 'text']) && hash(e.fingerprint) && string(e.text, 96)
        && /^(?:npm test exited with code [0-9]{1,3}|(?:Workflow [a-z_]{1,32}|Matching issue|PR review comment) #[0-9]{1,16})$/.test(e.text)));
    }
    requireThat(saved.durableJobs === undefined || typeof saved.durableJobs === 'boolean');
    state = { durableJobs: true, ...saved };
  } catch (err) {
    if (err.code !== 'ENOENT') closed = true; // never erase a damaged claim history
  }
  try {
    for (const name of readdirSync(markers)) {
      const [key, requestId, kind] = name.split('.');
      if (kind === 'job') metered.add(key);
      protectedIds.set(key, requestId);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  for (const n of state.notices) {
    if (typeof n?.sessionId !== 'string') continue;
    const key = digest(n.sessionId);
    if (!protectedIds.has(key)) protectedIds.set(key, null);
  }

  function save() {
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmp = file + '.' + randomUUID();
      writeFileSync(tmp, JSON.stringify({ ...state, checksum: digest(state) }), { flag: 'wx', mode: 0o600, flush: true });
      renameSync(tmp, file);
    } catch {
      dispose();
      requireThat(false, 'Watcher storage unavailable', 503);
    }
  }
  function workspace(id) {
    const matches = serviceOf('workspaceRegistry')?.list?.().filter(w => w.id === id);
    requireThat(matches?.length === 1 && string(matches[0].path, 4096) && isAbsolute(matches[0].path), 'Unknown workspace');
    const root = realpathSync(matches[0].path);
    const stat = statSync(root);
    requireThat(stat.isDirectory() && join(root, '..') !== root, 'Invalid workspace');
    return { root, identity: digest(root, stat.dev, stat.ino), sessions: matches[0].sessionIds };
  }
  function protectedAgent(agent) {
    const id = agent?.session?.id;
    return protectedIds.size > 0 && typeof id === 'string' && (protectedIds.has(digest(id)) ||
      (agent.session.header?.parentSession && protectedIds.has(digest(agent.session.header.parentSession))));
  }
  function live(plan) {
    if (!plan?.rule || (plan.reserve && (!state.durableJobs || plan.signal.aborted)) || closed || !state.on || plans.get(plan.id) !== plan || !state.rules.includes(plan.rule)) return false;
    try { return workspace(plan.rule.workspaceId).identity === plan.rule.identity; } catch { return false; }
  }
  function owner(agent) {
    return plans.get(agent.session.id) ?? { requestId: protectedIds.get(digest(agent.session.id)) };
  }
  function watcherMessage(message, plan) {
    return message?.source?.kind === 'user' && (plan?.requestId
      ? message.source.rpcId === plan.requestId
      : message.content?.some?.(part => part.type === 'text' && part.text?.startsWith?.(planPrefix)));
  }
  function drain(agent, plan) {
    const inbox = agent?.inbox;
    for (const message of [...(inbox?.nextStep ?? []), ...(inbox?.nextTurn ?? [])]) {
      if (watcherMessage(message, plan)) {
        try { inbox.remove(message.id); } catch { /* already claimed: pre-step still rejects it */ }
      }
    }
  }
  function releaseProfile(plan) {
    if (plan?.profileId && profiles?.isOn?.()) profiles.unbind?.(plan.id, 'watcher');
  }
  function revoke(plan) {
    plan.finish?.('stopped');
    if (plans.get(plan.id) === plan) plans.delete(plan.id);
    releaseProfile(plan);
    drain(plan.agent, plan);
    if (plan.claimed) {
      try { plan.agent.cancel({ kind: 'user' }, { keepInbox: true }); } catch { /* disposed */ }
      plan.claimed = false;
    }
  }
  // Recheck synchronously at the native monotonic guard, including after any approval.
  // Reject aliases, links, hidden paths, special files and non-local read implementations.
  function readable(exec) {
    const { agent, arguments: args } = exec;
    const plan = plans.get(agent.session.id);
    if (!live(plan) || plan.agent !== agent || exec.name !== 'read' || exec.parent || !args || !isRootChat(agent.session)) return false;
    try {
      const root = workspace(plan.rule.workspaceId).root;
      const cwd = serviceOf('workingDirectory')?.get?.(agent.session) ?? agent.session.header.cwd;
      if (!plan.read || plan.read !== serviceOf('tools')?.get?.('read', agent) ||
        !isAbsolute(cwd) || realpathSync(cwd) !== root) return false;
      if (!string(args.file_path, 4096) || !args.file_path || args.file_path.includes('\\') ||
        args.file_path.split('/').some(part => part === '..' || part === '~') ||
        !Object.keys(args).every(k => ['file_path', 'offset', 'limit'].includes(k)) ||
        (args.offset !== undefined && !number(args.offset, 1, 10000000)) ||
        (args.limit !== undefined && !number(args.limit, 1, 2000))) return false;
      const file = isAbsolute(args.file_path) ? args.file_path : join(root, args.file_path);
      const rel = relative(root, file);
      if (!rel || isAbsolute(rel) || rel.split(sep).some(part => part.startsWith('.')) ||
        /(?:^|[\/])(?:id_rsa|id_ed25519|credentials|secrets?)(?:\.|$)|\.(?:key|pem|p12|pfx)$/i.test(rel)) return false;
      if (realpathSync(file) !== file) return false;
      const info = lstatSync(file);
      return info.isFile() && info.nlink === 1;
    } catch { return false; }
  }
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!protectedAgent(exec.agent)) return next();
    if (!readable(exec)) return { kind: 'deny', reason: denial };
    try {
      const fs = exec.agent.ctx.get?.('fs') ?? serviceOf('fs');
      // 0.2.0 resolves read paths against the session header, 0.2.1 calls ensure().
      const wd = exec.agent.ctx.get?.('workingDirectory') ?? serviceOf('workingDirectory');
      const cwd = wd == null ? exec.agent.session.header.cwd : await wd.ensure(exec.agent, exec.signal);
      const root = workspace(plans.get(exec.agent.session.id).rule.workspaceId).root;
      const requested = exec.arguments.file_path;
      const target = await fs.resolve(requested, { cwd, signal: exec.signal });
      if (realpathSync(cwd) !== root || fs.processPath(target) !== (isAbsolute(requested) ? requested : join(root, requested))) {
        return { kind: 'deny', reason: denial };
      }
    } catch { return { kind: 'deny', reason: denial }; }
    const decision = await next();
    if (decision?.kind !== 'allow' && decision?.kind !== 'ask') return decision;
    if (!readable(exec)) return { kind: 'deny', reason: denial };
    checked.add(exec);
    return decision;
  });
  function protect(agent) {
    if (!protectedAgent(agent) || guarded.has(agent)) return;
    // Agent-scoped effects outlive Host disposal while a prompt is in flight. A
    // skipped pre-execute waterfall can never grant access via this final guard.
    agent.ctx.tools.guard(exec => checked.has(exec) && readable(exec) ? undefined : denial);
    if (metered.has(digest(agent.session.id))) agent.ctx.on('agent/request', capRequest);
    guarded.add(agent);
    const plan = owner(agent);
    if (!live(plan)) drain(agent, plan);
    // The Host listener can disappear while controller.prompt is awaiting admission.
    // This listener belongs to the agent and survives until its own scope is disposed.
    agent.ctx.on('agent/inbox/inserted', ({ agent: target, message }) => {
      if (target === agent && !live(owner(agent)) && watcherMessage(message, owner(agent))) drain(agent, owner(agent));
    });
  }
  ctx.on('agent/created', ({ agent }) => { protect(agent); });
  ctx.on('agent/inbox/claimed', ({ agent, message }) => {
    const plan = plans.get(agent?.session?.id);
    if (plan && watcherMessage(message, plan)) plan.claimed = true;
  });
  ctx.on('agent/inbox/discarded', ({ agent, message }) => {
    const plan = plans.get(agent?.session?.id);
    if (plan && watcherMessage(message, plan)) {
      if (plan.finish) plan.finish('stopped');
      else if (!plan.claimed) { plans.delete(plan.id); releaseProfile(plan); wake(); }
    }
  });
  // Both reviewed RCs re-enter agent/request on each model retry. Charge the
  // full output allowance before dispatch, then match exactly one stream.
  async function capRequest({ agent, signal }, next) {
    const id = agent?.session?.id;
    if (!metered.size || !id || !metered.has(digest(id))) return next();
    const plan = plans.get(id);
    if (!live(plan) || !plan.claimed || plan.agent !== agent || !signal || signal.aborted) throw new JobFailure('stopped');
    plan.guard();
    const config = await next();
    if (!live(plan) || signal.aborted) throw new JobFailure('stopped');
    plan.guard();
    const maxTokens = Math.min(2048, config.maxTokens ?? 2048);
    try { plan.reserve(maxTokens); }
    catch (error) { plan.failure = 'tokens'; throw error; }
    plan.permit = { maxTokens, signal };
    return { ...config, maxTokens };
  }
  ctx.on('llm/stream', (options, next) => {
    const id = options?.sessionId;
    if (!metered.size || !id || !metered.has(digest(id))) return next();
    const plan = plans.get(id);
    const permit = plan?.permit;
    if (!live(plan) || !permit || permit.signal.aborted || options.signal !== permit.signal ||
      options.maxTokens !== permit.maxTokens || options.purpose !== undefined) {
      // A denied side call (for example a title) must not invalidate the admitted turn.
      if (plan && permit && options.signal === permit.signal && options.purpose === undefined) plan.failure = 'tokens';
      throw new JobFailure('tokens');
    }
    plan.guard();
    plan.permit = undefined;
    plan.streams++;
    return next();
  });
  ctx.on('agent/pre-step', async ({ agent, messages }, next) => {
    if (!protectedAgent(agent)) return next();
    const plan = owner(agent);
    const decision = await next();
    if (decision.kind === 'reject') return decision;
    if (!live(plan) && (plan?.claimed || messages.some(m => watcherMessage(m, plan)))) return { kind: 'reject' };
    return decision;
  });
  ctx.on('session/event', (session, event) => {
    if (event?.type !== 'turn/end') return;
    const plan = plans.get(session.id);
    if (plan?.claimed) {
      plans.delete(session.id);
      releaseProfile(plan);
      wake();
      const reason = event.data?.reason?.kind;
      plan.finish?.(plan.failure ?? (reason === 'completed' && plan.streams && !plan.permit ? 'completed'
        : reason === 'aborted' || reason === 'blocked' ? 'stopped' : 'unknown'));
    }
  });
  if (protectedIds.size) {
    const agents = serviceOf('agents');
    for (const agent of agents?.list?.() ?? agents?.roots?.() ?? []) protect(agent);
  }

  function stop() {
    clearInterval(timer);
    clearImmediate(immediate);
    immediate = undefined;
    for (const plan of plans.values()) revoke(plan);
    for (const { controller } of running.values()) controller.abort();
  }
  function dispose() { closed = true; stop(); jobs?.close(); }
  ctx.effect?.(() => dispose, 'dsh-composer-plus: watchers');

  ctx.on('tools/result', (exec, result) => {
    if (closed || !state.on || exec?.name !== 'bash' || exec.arguments?.command !== 'npm test'
      || !exec.agent?.session?.header || !isRootChat(exec.agent.session) || result?.isError !== false
      || exec.signal?.aborted || exec.agent.phase?.abort?.signal?.aborted) return;
    const v = result.value;
    if (v?.kind !== 'foreground' || !number(v.exitCode, 0, 255) || v.stopped || v.sandbox?.denied || v.sandbox?.runnerFailed || v.timedOut || v.timeout || v.signal || v.aborted || v.abort) return;
    const path = v.cwd === undefined ? exec.arguments.workdir : v.cwd;
    if (!string(path, 4096) || !isAbsolute(path)) return;
    const session = exec.agent.session.id;
    const key = digest(session, exec.callId ?? randomUUID());
    let changed = false;
    for (const r of state.rules) {
      if (r.source !== 'test' || r.used >= r.budget) continue;
      try {
        const w = workspace(r.workspaceId);
        if (w.identity !== r.identity || !w.sessions?.includes(session) || realpathSync(path) !== w.root) continue;
        const event = candidate(r, key, 'npm test exited with code ' + v.exitCode);
        if (!event || r.pending.some(e => e.fingerprint === event.fingerprint)) continue;
        if (r.pending.length < maxPending) r.pending.push(event);
        else r.error = 'Test backlog full';
        changed = true;
      } catch { /* unavailable workspace */ }
    }
    if (changed) {
      try { save(); } catch { /* save disables all checks on failure */ }
    }
  });

  function candidate(r, key, text, legacyKey = key) {
    // Pre-upgrade claims had only workspaceId and the original case of the origin.
    const fingerprint = digest(r.identity, r.source, r.dedupeKey, key);
    if (state.claims.includes(fingerprint) || state.claims.includes(digest(r.workspaceId, r.source, r.dedupeKey, legacyKey))) return;
    return { fingerprint, text };
  }

  function taskTarget(root) {
    const store = pdosHandle.store();
    requireThat(pdosHandle.isOn() && store, 'PDOS unavailable');
    const projects = Object.values(store.state.projects).filter(project => project.roots.some(path => {
      try { return isAbsolute(path) && realpathSync(path) === root; } catch { return false; }
    }));
    requireThat(projects.length === 1, projects.length ? 'Ambiguous PDOS project' : 'No matching PDOS project');
    return { store, projectId: projects[0].id };
  }

  function inPlan(agent) {
    const events = agent.session.snapshotEvents().slice(agent.session.inheritedEventCount ?? 0);
    return events.findLast(e => e.type === 'plan/mode')?.data?.active === true;
  }

  function remember(r, notice) {
    r.error = '';
    r.lastAction = now();
    state.notices.unshift({ ...notice, identity: r.identity });
    state.notices.length = Math.min(state.notices.length, 200);
  }

  async function dispatch(r, notice, signal, guard, target, job, { step = (_, fn) => fn(), reserve } = {}) {
    if (target) {
      guard();
      notice.taskId = await step('task', () => {
        guard();
        return target.store.execute({ type: 'task.create', actor: 'engine', operationId: 'watcher:' + notice.id,
          payload: { title: notice.text, description: 'Watcher workspace ' + r.workspaceId, projectId: target.projectId } }).taskId;
      });
    }
    if (r.action === 'plan' && !job?.checkpoint.steps.includes('prompt')) {
      const commands = serviceOf('commands');
      requireThat(typeof commands?.execute === 'function', 'Plan mode unavailable');
      const controller = ctx.sessionController;
      const requestId = job?.requestId ?? randomUUID();
      guard();
      const sessionId = await step('session', async () => {
        guard();
        const created = await controller.create({ workspaceId: r.workspaceId });
        return created.sessionId;
      });
      guard();
      // Resolution is read-only. Only a typed transient failure here proves
      // the prompt wasn't sent. Never infer that from an admission exception.
      let found;
      try { found = await controller.resolveAgent(sessionId); }
      catch (error) {
        if (!job) throw error;
        if (['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'ECONNREFUSED'].includes(error?.code)) throw new JobFailure('network');
        throw new JobFailure(error?.status);
      }
      guard();
      const agent = found.agent;
      requireThat(agent?.session?.id === sessionId && isRootChat(agent.session), 'Invalid plan session');
      // A watcher plan that a profile lists in its `watchers` runs as that profile; the
      // explicit Host binding is needed because a watcher prompt is not a human @mention.
      const profile = profiles?.isOn?.() ? profiles.forWatcher?.(r.id) : undefined;
      let boundProfile = false;
      let plan;
      let completed;
      try {
        if (profile) { requireThat(profiles.bind(sessionId, profile, 'watcher:' + r.id), 'Profile binding unavailable', 503); boundProfile = true; }
        const key = digest(sessionId);
        requireThat(!protectedIds.has(key) || (job && protectedIds.get(key) === requestId && metered.has(key)), 'Plan session already used');
        if (job) {
          const llm = agent.ctx.get?.('llm') ?? serviceOf('llm');
          if (typeof llm?.stream !== 'function' || typeof llm.prepareCall !== 'function') throw new JobFailure('unsupported');
          requireThat(workspace(r.workspaceId).sessions?.includes(sessionId) && realpathSync(agent.session.header.cwd) === guard()
            && agent.status === 'idle' && agent.inbox.nextStep.length === 0 && agent.inbox.nextTurn.length === 0 &&
            !agent.session.snapshotEvents().some(e => e.type === 'turn/start'), 'Plan session not fresh');
        }
        await step('plan', async () => {
          guard();
          requireThat(commands.find?.(agent, 'plan'), 'Plan mode unavailable');
          const done = await commands.execute(agent, '/plan', [], signal);
          guard();
          requireThat(done?.result?.kind === 'success', 'Plan mode failed');
          return true;
        });
        guard();
        if (job) requireThat(inPlan(agent), 'Plan mode not active');
        const tool = serviceOf('tools')?.get?.('read', agent);
        const read = tool?.name === 'read' && tool.parameters?.properties?.file_path?.type === 'string' ? tool : undefined;
        completed = job && Promise.withResolvers();
        plan = { id: sessionId, requestId, agent, read, root: guard(), rule: r, claimed: false, signal,
          profileId: profile?.id, jobId: job?.id, reserve, guard, streams: 0, finish: completed?.resolve };
        if (!protectedIds.has(key)) {
          mkdirSync(markers, { recursive: true, mode: 0o700 });
          writeFileSync(join(markers, key + '.' + requestId + (job ? '.job' : '')), '', { flag: 'wx', mode: 0o600, flush: true });
          protectedIds.set(key, requestId);
          if (job) metered.add(key);
        }
        plans.set(sessionId, plan);
      } catch (error) {
        if (boundProfile) { try { profiles.unbind?.(sessionId, 'watcher:' + r.id); } catch { /* best effort */ } }
        throw error;
      }
      const abort = () => revoke(plan);
      signal.addEventListener('abort', abort, { once: true });
      try {
        protect(agent);
        await step('prompt', async () => {
          guard();
          await controller.prompt({ requestId, sessionId, mode: 'queue',
            content: [{ type: 'text', text: planPrefix + notice.text }] }, signal);
          guard();
          if (job) {
            const result = await completed.promise;
            if (result !== 'completed') throw new JobFailure(result);
          }
          return true;
        }, reserve);
      } catch (error) {
        revoke(plan);
        throw error;
      } finally {
        signal.removeEventListener('abort', abort);
        if (!live(plan)) drain(agent, plan);
      }
      notice.sessionId = sessionId;
    }
    guard();
    await step('notify', () => {
      guard();
      if (job && state.notices.some(n => n.id === notice.id && n.identity === r.identity)) return true;
      push(notice);
      remember(r, notice);
      if (job) save();
      return true;
    });
  }

  function jobRule(job) {
    return state.rules.find(r => r.id === job.checkpoint.ruleId && r.identity === job.checkpoint.identity &&
      r.workspaceId === job.workspaceId && r.action === job.kind);
  }
  function beforeRun(job) {
    if (closed || !state.durableJobs || !state.on) return { wait: 'disabled' };
    const r = jobRule(job);
    if (!r) return { block: 'rule removed' };
    try {
      if (workspace(r.workspaceId).identity !== r.identity) return { block: 'workspace changed' };
    } catch { return { block: 'workspace unavailable' }; }
    // This event already spent one watcher trigger when it was queued.
    const quiet = pause({ ...r, used: 0 }, now());
    if (quiet) return { wait: quiet };
    if (r.action === 'task') {
      if (!pdosHandle.isOn() || !pdosHandle.store()) return { wait: 'PDOS unavailable' };
      try {
        if (taskTarget(workspace(r.workspaceId).root).projectId !== job.checkpoint.projectId) return { block: 'PDOS project changed' };
      } catch { return { block: 'PDOS project unavailable' }; }
    }
  }
  async function execute(job, controls) {
    const r = jobRule(job), cp = job.checkpoint;
    const guard = () => {
      controls.signal.throwIfAborted();
      requireThat(!beforeRun(job), 'Watcher stopped');
      return workspace(job.workspaceId).root;
    };
    const root = guard();
    const notice = { id: cp.noticeId, workspaceId: job.workspaceId, text: cp.text, at: now(),
      ...(job.sessionId && { sessionId: job.sessionId }) };
    await dispatch(r, notice, controls.signal, guard, job.kind === 'task' ? taskTarget(root) : null, job, controls);
  }
  async function reconcile(job, signal) {
    const cp = job.checkpoint;
    if (cp.pending === 'notify') {
      if (state.notices.some(n => n.id === cp.noticeId && n.identity === cp.identity)) return { status: 'applied' };
    } else if (cp.pending === 'task') {
      const store = pdosHandle.store(), op = 'watcher:' + cp.noticeId;
      if (store.hasOperation(op)) {
        const id = store.applied.get(op)?.taskId;
        if (id && store.state.tasks[id]?.projectId === cp.projectId) return { status: 'applied', value: id };
      } else if (store.mode === 'ready' && !store.warning) return { status: 'absent' };
    } else if (cp.pending === 'plan' && job.sessionId) {
      const { agent } = await ctx.sessionController.resolveAgent(job.sessionId);
      if (agent && inPlan(agent)) return { status: 'applied' };
    } else if (cp.pending === 'prompt' && job.sessionId && job.tokensReserved > 0) {
      // Only an own user message with this rpcId and its matching completed
      // turn is a receipt. Missing evidence never authorizes another prompt.
      const observation = await ctx.sessionQuery.observeSession(job.sessionId, { signal, projectionMode: 'none' });
      try {
        let turn, matched = false;
        for (const e of observation.events.slice(observation.inheritedEventCount ?? 0)) {
          if (e.type === 'turn/start') { turn = e.data.turn; matched = false; }
          if (e.type === 'user/message' && e.data.source?.kind === 'user' && e.data.source.rpcId === job.requestId) matched = true;
          if (matched && e.type === 'turn/end' && Number.isInteger(turn) && e.data.turn === turn) {
            if (e.data.reason?.kind === 'completed') return { status: 'applied' };
            if (['aborted', 'blocked'].includes(e.data.reason?.kind)) throw new JobFailure('stopped');
            return;
          }
        }
      } finally { observation[Symbol.dispose]?.(); }
    }
  }

  function openJobs() {
    if (jobs) return jobs;
    jobs = openDurableJobs(home, { beforeRun, execute, reconcile, now, wake, polling, rootOf: id => workspace(id).root });
    // The journal append is the atomic claim. Repair the watcher projection if
    // the Host died between that fsync and the following watchers.json rename.
    let changed = false;
    const claims = new Set(state.claims);
    for (let offset = 0; ; offset += 100) {
      const page = jobs.list(100, offset);
      for (const job of page) {
        if (claims.has(job.idempotencyKey)) continue;
        const r = jobRule(job);
        requireThat(hash(job.idempotencyKey) && r && r.used < r.budget && claims.size < 10000, 'Invalid watcher job');
        claims.add(job.idempotencyKey);
        state.claims.push(job.idempotencyKey);
        r.pending = r.pending.filter(e => e.fingerprint !== job.idempotencyKey);
        r.used++;
        if (r.used === r.budget) r.nextCheck = 0;
        r.reason = job.checkpoint.text;
        changed = true;
      }
      if (page.length < 100) break;
    }
    if (changed) save();
    if (!state.durableJobs || !state.on) jobs.suspend(state.on ? 'Durable jobs off' : 'Watchers off');
    return jobs;
  }
  function setEnabled(on) {
    if (on === !!state.durableJobs) return;
    if (on) openJobs();
    state.durableJobs = on;
    save();
    // A poll begun under the previous policy cannot fall back to direct dispatch.
    for (const { controller } of running.values()) controller.abort();
    if (!on) jobs?.suspend('Durable jobs off');
    wake();
  }
  // The job store has one writer (its lock): open it only when there is work for it, so a second dsh without rules
  // does not lose its watchers to the lock. Adding the first rule opens it too.
  if (!closed && ((state.durableJobs && state.rules.length > 0) || existsSync(join(dir, 'jobs', 'events.jsonl')))) {
    try { openJobs(); } catch { dispose(); }
  }
  installJobsHost(ctx, { loginRunner: deps.loginRunner, confirm: deps.confirmLogin, isClosed: () => closed,
    enabled: () => !!state.durableJobs, setEnabled, store: () => jobs, workspace });

  async function check(r, manual) {
    requireThat(state.on && !closed && !running.has(r.id), 'Watcher disabled or busy', 409);
    const at = now();
    if (manual && r.lastCheck && at - r.lastCheck < 30000) return;
    const reason = pause(r, at);
    if (reason) {
      r.reason = reason;
      r.nextCheck = r.used >= r.budget ? 0 : Math.max(r.lastCheck + r.intervalMinutes * 60000, at + 60000);
      save();
      return;
    }
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]);
    // Manual durable checks only collect events. Dispatch always goes through tick.
    const root = pollRoot(r);
    const occupied = jobs?.occupiedRoots(manual && state.durableJobs ? root : undefined) ?? polling();
    requireThat(hasProjectSlot(root, occupied), 'Watcher busy', 409);
    running.set(r.id, { controller, root });
    const active = () => !closed && state.on && !controller.signal.aborted && state.rules.includes(r);
    let claimed = false;
    function guard() {
      signal.throwIfAborted();
      requireThat(active(), 'Watcher stopped');
      const reason = pause(claimed ? { ...r, used: r.used - 1 } : r, now());
      requireThat(!reason, reason);
      const w = workspace(r.workspaceId);
      requireThat(w.identity === r.identity, 'Workspace changed');
      return w.root;
    }
    try {
      r.lastCheck = at;
      r.nextCheck = at + r.intervalMinutes * 60000;
      r.error = '';
      const batch = github(r.source);
      let events = [];
      if (r.source !== 'test') {
        events = await poll(r, guard, signal, { ...deps, subprocess: ctx.subprocess });
        guard();
      } else guard();
      const pending = batch || r.source === 'test' ? r.pending : [];
      for (const row of events) {
        const event = candidate(r, ...row);
        if (event && !pending.some(e => e.fingerprint === event.fingerprint) && pending.length < maxPending) pending.push(event);
      }
      while (pending.length && state.claims.includes(pending[0].fingerprint)) pending.shift();
      if (!pending.length) { r.reason = events.length ? 'Already handled' : 'No matching event'; return; }
      const { fingerprint, text } = pending[0];
      requireThat(state.claims.length < 10000, 'Watcher claim limit reached');
      const target = r.action === 'task' ? taskTarget(guard()) : undefined;
      const notice = { id: randomUUID(), workspaceId: r.workspaceId, text, at: now() };
      const job = state.durableJobs && jobs.enqueue({
        kind: r.action, workspaceId: r.workspaceId, idempotencyKey: fingerprint,
        budget: { maxAttempts: 3, maxElapsedMs: 86400000, maxTokens: r.action === 'plan' ? 8192 : 0 },
        checkpoint: { noticeId: notice.id, identity: r.identity, ruleId: r.id, text,
          ...(target && { projectId: target.projectId }) },
      });
      pending.shift();
      state.claims.push(fingerprint);
      claimed = true;
      r.used++;
      if (r.used === r.budget) r.nextCheck = 0;
      r.reason = text;
      r.error = job ? '' : 'Action unconfirmed';
      save();
      if (!job) await dispatch(r, notice, signal, guard, target);
    } catch (err) {
      if (active()) r.error = err.watcherStatus ? err.message : claimed ? 'Watcher action failed' : 'Watcher poll failed';
    } finally {
      running.delete(r.id);
      if (active()) save();
      wake();
    }
  }
  function pump() {
    if (closed || !state.on) return;
    if (state.durableJobs && jobs) {
      // tick reserves synchronously. Never join one project's pending model turn.
      for (let i = 0; i < 2; i++) jobs.tick().catch(dispose);
    }
    const occupied = jobs?.occupiedRoots() ?? polling();
    if (occupied.length >= 2) return;
    const due = state.rules.filter(r => !running.has(r.id) && r.used < r.budget && r.nextCheck <= now())
      .sort((a, b) => a.nextCheck - b.nextCheck);
    for (const r of due) {
      const root = pollRoot(r);
      if (!hasProjectSlot(root, occupied)) continue;
      check(r, false).catch(dispose);
      if (running.has(r.id)) occupied.push(root);
      if (occupied.length >= 2) break;
    }
  }
  function wake() {
    if (closed || !state.on || immediate) return;
    immediate = setImmediate(() => { immediate = undefined; pump(); });
    immediate.unref?.();
  }
  function start() {
    wake();
    timer = setInterval(pump, 5000);
    timer.unref?.();
  }
  if (!closed && state.on) start();
  for (const name of ['watchers', 'watcher-rules']) {
    const toggle = name === 'watchers';
    ctx.connection.fetch.register({
      path: '/api/composer-plus.' + name, methods: ['GET', 'POST'], requestBody: 'buffered',
      async fetch(request) {
        const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
        try {
          const raw = request.method === 'POST' ? await request.text() : '';
          requireThat(!closed, 'Watchers unavailable', 503);
          if (request.method === 'POST') {
            requireThat(raw.length <= 4096);
            const b = JSON.parse(raw);
            if (toggle) {
              requireThat(exact(b, ['on']) && typeof b.on === 'boolean');
              if (b.on !== state.on) {
                state.on = b.on;
                if (state.on) {
                  const at = now();
                  for (const r of state.rules) {
                    if (r.used < r.budget && r.nextCheck <= at) r.nextCheck = at + r.intervalMinutes * 60000;
                  }
                }
                save();
                if (state.on) start(); else { jobs?.suspend('Watchers off'); stop(); }
              }
            } else if (b?.action === 'add') {
              requireThat(exact(b, ['action', 'rule']) && exact(b.rule, fields) && state.rules.length < 64);
              validate(b.rule);
              const { identity, root } = workspace(b.rule.workspaceId);
              let repo;
              if (github(b.rule.source)) {
                const git = async args => output(await deps.runGit(ctx.subprocess, root, args, request.signal));
                requireThat(await git(['rev-parse', '--show-toplevel']) === root, 'Workspace must be a repository root');
                repo = (await origin(git)).toLowerCase();
                requireThat(!closed && state.rules.length < 64 && workspace(b.rule.workspaceId).identity === identity);
              }
              if (state.durableJobs) {
                try { openJobs(); } catch { requireThat(false, 'Job storage unavailable', 503); }
              }
              state.rules.push({ ...b.rule, id: randomUUID(), identity, repo, pending: [], lastCheck: 0, nextCheck: now() + b.rule.intervalMinutes * 60000,
                reason: '', lastAction: 0, error: '', used: 0 });
              save();
            } else {
              requireThat(exact(b, ['action','id']) && ['remove','check'].includes(b.action));
              const r = state.rules.find(r => r.id === b.id);
              requireThat(r, 'Unknown rule', 404);
              if (b.action === 'check') await check(r, true);
              else {
                jobs?.cancelRule(r.id);
                running.get(r.id)?.controller.abort();
                for (const plan of plans.values()) if (plan.rule === r) revoke(plan);
                state.rules.splice(state.rules.indexOf(r), 1);
                wake();
                save();
              }
            }
          }
          return json(toggle ? { on: state.on } : { rules: state.rules.map(({ identity, repo, pending, ...r }) => r),
            notices: state.notices.filter(n => {
              try { return workspace(n.workspaceId).identity === n.identity; } catch { return false; }
            }).map(({ identity, ...n }) => n) });
        } catch (err) { return json({ error: err.watcherStatus ? err.message : 'Invalid watcher request' }, err.watcherStatus ?? 400); }
      },
    });
  }
  function sourceOf(agent) {
    const id = agent?.session?.id ?? agent?.id;
    if (typeof id !== 'string' || id === '') return undefined;
    const plan = plans.get(id);
    if (plan) return plan.jobId ? { source: 'job', sourceId: plan.jobId } : { source: 'watcher', sourceId: plan.rule.id };
    if (protectedIds.has(digest(id))) return { source: 'watcher', sourceId: '' };
    return undefined;
  }
  function status() {
    const jobsStatus = { available: !!jobs, total: 0, byState: {}, lastError: {}, truncated: false };
    if (jobs) {
      try {
        const states = ['queued', 'running', 'waiting', 'retrying', 'failed', 'done', 'cancelled', 'blocked'];
        for (const s of states) jobsStatus.byState[s] = 0;
        let offset = 0;
        for (;;) {
          const page = jobs.list(100, offset);
          for (const j of page) {
            if (Object.hasOwn(jobsStatus.byState, j.state)) jobsStatus.byState[j.state] += 1;
            jobsStatus.total += 1;
            const err = jobErrorKey(j.lastError && typeof j.lastError === 'object' ? j.lastError.code : j.lastError);
            if (err !== undefined && (Object.hasOwn(jobsStatus.lastError, err) || Object.keys(jobsStatus.lastError).length < 32)) {
              jobsStatus.lastError[err] = (jobsStatus.lastError[err] ?? 0) + 1;
            }
          }
          offset += page.length;
          if (page.length < 100) break;
          if (offset >= 2000) { jobsStatus.truncated = true; break; }
        }
      } catch { jobsStatus.available = false; }
    }
    return { on: state.on && !closed, durableJobs: !!state.durableJobs, rules: state.rules.length, running: running.size,
      notices: state.notices.length, errors: state.rules.filter(r => r.error).length, storage: closed ? 'invalid' : (state.on ? 'ok' : 'off'),
      unavailable: closed, jobs: jobsStatus };
  }
  return { ownsSession: id => typeof id === 'string' && protectedIds.has(digest(id)), sourceOf, status, isOn: () => state.on && !closed };
}
