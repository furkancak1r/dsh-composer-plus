import { createHash, randomUUID } from 'node:crypto';
import { constants, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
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

export function installWatchers(ctx, home, deps) {
  const { serviceOf, pdosHandle, push, isRootChat, now = Date.now } = deps;
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const file = join(dir, 'watchers.json');
  const running = new Map();
  // Keep a separate immutable session marker. Removing a rule, pruning notices or
  // losing watchers.json must never turn a watcher-created chat into a writable one.
  const markers = join(dir, 'watcher-plans');
  const protectedIds = new Map();
  const plans = new Map();
  const guarded = new WeakSet(), checked = new WeakSet();
  let closed = false, timer;
  let state = { on: false, rules: [], notices: [], claims: [] };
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
    state = saved;
  } catch (err) {
    if (err.code !== 'ENOENT') closed = true; // never erase a damaged claim history
  }
  try {
    for (const name of readdirSync(markers)) {
      const [key, requestId] = name.split('.');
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
    if (!plan?.rule || closed || !state.on || plans.get(plan.id) !== plan || !state.rules.includes(plan.rule)) return false;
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
  function revoke(plan) {
    if (plans.get(plan.id) === plan) plans.delete(plan.id);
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
    guarded.add(agent);
    const plan = owner(agent);
    if (!live(plan)) drain(agent, plan);
    // The Host listener can disappear while controller.prompt is awaiting admission.
    // This listener belongs to the agent and survives until its own scope is disposed.
    agent.ctx.on('agent/inbox/inserted', ({ agent: target, message }) => {
      if (target === agent && !live(plan) && watcherMessage(message, plan)) drain(agent, plan);
    });
  }
  ctx.on('agent/created', ({ agent }) => { protect(agent); });
  ctx.on('agent/inbox/claimed', ({ agent, message }) => {
    const plan = plans.get(agent?.session?.id);
    if (plan && watcherMessage(message, plan)) plan.claimed = true;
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
    if (plan?.claimed) plans.delete(session.id);
  });
  if (protectedIds.size) {
    const agents = serviceOf('agents');
    for (const agent of agents?.list?.() ?? agents?.roots?.() ?? []) protect(agent);
  }

  function stop() {
    clearInterval(timer);
    for (const plan of plans.values()) revoke(plan);
    for (const controller of running.values()) controller.abort();
  }
  function dispose() { closed = true; stop(); }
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

  async function dispatch(r, notice, signal, guard, target) {
    if (target) {
      guard();
      notice.taskId = target.store.execute({ type: 'task.create', actor: 'engine', operationId: 'watcher:' + notice.id,
        payload: { title: notice.text, description: 'Watcher workspace ' + r.workspaceId, projectId: target.projectId } }).taskId;
    }
    if (r.action === 'plan') {
      const commands = serviceOf('commands');
      requireThat(typeof commands?.execute === 'function', 'Plan mode unavailable');
      const controller = ctx.sessionController;
      guard();
      const { sessionId } = await controller.create({ workspaceId: r.workspaceId });
      guard();
      const found = await controller.resolveAgent(sessionId);
      guard();
      requireThat(found.agent && commands.find?.(found.agent, 'plan'), 'Plan mode unavailable');
      const done = await commands.execute(found.agent, '/plan', [], signal);
      guard();
      requireThat(done?.result?.kind === 'success', 'Plan mode failed');
      const agent = found.agent;
      requireThat(agent.session?.id === sessionId && isRootChat(agent.session), 'Invalid plan session');
      // These RCs register their filesystem tools on the agent, not necessarily globally.
      // Pin the installed read definition before any model input. Never trust a later replacement.
      const tool = serviceOf('tools')?.get?.('read', agent);
      const read = tool?.name === 'read' && tool.parameters?.properties?.file_path?.type === 'string' ? tool : undefined;
      const plan = { id: sessionId, requestId: randomUUID(), agent, read, rule: r, claimed: false };
      const key = digest(sessionId);
      requireThat(!protectedIds.has(key), 'Plan session already used');
      mkdirSync(markers, { recursive: true, mode: 0o700 });
      writeFileSync(join(markers, key + '.' + plan.requestId), '', { flag: 'wx', mode: 0o600, flush: true });
      protectedIds.set(key, plan.requestId);
      plans.set(sessionId, plan);
      const abort = () => revoke(plan);
      signal.addEventListener('abort', abort, { once: true });
      try {
        protect(agent);
        guard();
        await controller.prompt({ requestId: plan.requestId, sessionId, mode: 'queue',
          content: [{ type: 'text', text: planPrefix + notice.text }] }, signal);
        guard();
      } catch (error) {
        revoke(plan);
        throw error;
      } finally {
        signal.removeEventListener('abort', abort);
        // Both RCs check the signal only on entry. followup may have inserted after abort.
        if (!live(plan)) drain(agent, plan);
      }
      notice.sessionId = sessionId;
    }
    guard();
    push(notice);
  }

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
    running.set(r.id, controller);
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
      pending.shift();
      state.claims.push(fingerprint);
      claimed = true;
      r.used++;
      if (r.used === r.budget) r.nextCheck = 0;
      r.reason = text;
      r.error = 'Action unconfirmed';
      const notice = { id: randomUUID(), workspaceId: r.workspaceId, text, at: now() };
      save(); // atomic claim before any external effect, including session creation
      await dispatch(r, notice, signal, guard, target);
      if (!active()) return;
      r.error = '';
      r.lastAction = now();
      state.notices.unshift({ ...notice, identity: r.identity });
      state.notices.length = Math.min(state.notices.length, 200);
    } catch (err) {
      if (active()) r.error = err.watcherStatus ? err.message : claimed ? 'Watcher action failed' : 'Watcher poll failed';
    } finally {
      running.delete(r.id);
      if (active()) save();
    }
  }
  function start() {
    timer = setInterval(() => {
      if (closed || !state.on || running.size) return;
      const next = state.rules.filter(r => r.used < r.budget && r.nextCheck <= now()).sort((a,b) => a.nextCheck - b.nextCheck)[0];
      if (next) check(next, false).catch(dispose);
    }, 5000);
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
                save();
                if (state.on) start(); else stop();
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
              state.rules.push({ ...b.rule, id: randomUUID(), identity, repo, pending: [], lastCheck: 0, nextCheck: now() + b.rule.intervalMinutes * 60000,
                reason: '', lastAction: 0, error: '', used: 0 });
              save();
            } else {
              requireThat(exact(b, ['action','id']) && ['remove','check'].includes(b.action));
              const r = state.rules.find(r => r.id === b.id);
              requireThat(r, 'Unknown rule', 404);
              if (b.action === 'check') await check(r, true);
              else {
                running.get(r.id)?.abort();
                for (const plan of plans.values()) if (plan.rule === r) revoke(plan);
                state.rules.splice(state.rules.indexOf(r), 1);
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
}
