import { createHash, randomUUID } from 'node:crypto';
import { constants, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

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

async function poll(r, root, signal, { subprocess, runGit, runTool, outcomes }) {
  const { source, condition } = r;
  if (source === 'audit') return audit(root, condition);
  if (source === 'test') return outcomes.get(r.workspaceId);
  function output(result) {
    requireThat(result.code === 0 && !result.truncated, 'Watcher poll failed');
    return result.stdout.trim();
  }
  const git = async args => output(await runGit(subprocess, root, args, signal));
  requireThat(await git(['rev-parse', '--show-toplevel']) === root, 'Workspace must be a repository root');
  if (source === 'main') {
    const sha = await git(['rev-parse', '--verify', 'refs/heads/main']);
    requireThat(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sha), 'Invalid main revision');
    return [sha, 'Local main at ' + sha.slice(0, 12)];
  }
  const url = await git(['config', '--local', '--no-includes', '--get', 'remote.origin.url']);
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w-]{1,39})\/([\w.-]{1,100}?)(?:\.git)?$/.exec(url);
  requireThat(match && !/^\.+$/.test(match[2]), 'Expected a GitHub origin');
  const repo = match[1] + '/' + match[2];
  const gh = await subprocess.resolveExecutable('gh');
  requireThat(isAbsolute(gh), 'GitHub CLI unavailable');
  async function get(path) {
    signal.throwIfAborted();
    const args = ['api', '--hostname', 'github.com', '--method', 'GET', 'repos/' + repo + '/' + path];
    const env = { GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' };
    for (const key of ['GH_TOKEN', 'GITHUB_TOKEN']) if (process.env[key]) env[key] = process.env[key];
    return JSON.parse(output(await runTool(subprocess, gh, root, args, signal, { env })));
  }
  let row, text;
  if (source === 'workflow') {
    const data = await get('actions/runs?status=completed&per_page=20');
    row = data.workflow_runs.find(x => condition === 'any' || x.conclusion === condition);
    if (row) {
      requireThat(typeof row.conclusion === 'string' && /^[a-z_]{1,32}$/.test(row.conclusion), 'Invalid workflow result');
      text = 'Workflow ' + row.conclusion;
    }
  } else if (source === 'issue') {
    const filter = condition.startsWith('label:') ? 'labels=' : 'assignee=';
    const rows = await get('issues?state=open&per_page=20&' + filter + encodeURIComponent(condition.slice(condition.indexOf(':') + 1)));
    row = rows.find(x => !x.pull_request);
    text = 'Matching issue';
  } else {
    const rows = await get('pulls/' + (condition ? condition + '/' : '') + 'comments?sort=created&direction=desc&per_page=1');
    requireThat(Array.isArray(rows), 'Invalid reviews');
    row = rows[0];
    text = 'PR review comment';
  }
  if (row !== undefined) {
    requireThat(number(row.id, 1, Number.MAX_SAFE_INTEGER), 'Invalid GitHub event');
    return [[repo, row.id, source === 'workflow' && number(row.run_attempt, 1, 100000) ? row.run_attempt : 0], text + ' #' + (source === 'issue' && number(row.number, 1, 1e9) ? row.number : row.id)];
  }
}

export function installWatchers(ctx, home, deps) {
  const { serviceOf, pdosHandle, push, isRootChat, now = Date.now } = deps;
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const file = join(dir, 'watchers.json');
  const running = new Map(), outcomes = new Map();
  let closed = false, timer;
  let state = { on: false, rules: [], notices: [], claims: [] };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    requireThat(typeof saved.on === 'boolean' && Array.isArray(saved.rules) && saved.rules.length <= 64
      && Array.isArray(saved.notices) && Array.isArray(saved.claims) && saved.claims.every(k => /^[a-f0-9]{64}$/.test(k)));
    for (const r of saved.rules) {
      validate(r);
      requireThat(string(r.id, 64) && string(r.identity, 64) && number(r.used, 0, r.budget)
        && Number.isSafeInteger(r.nextCheck) && Number.isSafeInteger(r.lastCheck));
    }
    state = saved;
  } catch (err) {
    if (err.code !== 'ENOENT') closed = true; // never erase a damaged claim history
  }
  function save() {
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmp = file + '.' + randomUUID();
      writeFileSync(tmp, JSON.stringify(state), { flag: 'wx', mode: 0o600, flush: true });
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
  function stop() {
    clearInterval(timer);
    outcomes.clear();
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
    for (const r of state.rules) {
      if (r.source !== 'test' || r.used >= r.budget) continue;
      try {
        const w = workspace(r.workspaceId);
        if (w.identity !== r.identity || !w.sessions?.includes(session) || realpathSync(path) !== w.root) continue;
        outcomes.set(r.workspaceId, [digest(session, exec.callId ?? randomUUID()), 'npm test exited with code ' + v.exitCode]);
      } catch { /* unavailable workspace */ }
    }
  });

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
      const text = 'Read-only investigation. Propose a plan only. Do not modify files or external systems. ' + notice.text;
      await controller.prompt({ requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text }] }, signal);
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
      const event = await poll(r, guard(), signal, { ...deps, subprocess: ctx.subprocess, outcomes });
      guard();
      if (!event) { r.reason = 'No matching event'; return; }
      const [key, text] = event;
      const fingerprint = digest(r.workspaceId, r.source, r.dedupeKey, key);
      if (state.claims.includes(fingerprint)) { r.reason = 'Already handled'; return; }
      requireThat(state.claims.length < 10000, 'Watcher claim limit reached');
      const target = r.action === 'task' ? taskTarget(guard()) : undefined;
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
      state.notices.unshift(notice);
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
              const { identity } = workspace(b.rule.workspaceId);
              state.rules.push({ ...b.rule, id: randomUUID(), identity, lastCheck: 0, nextCheck: now() + b.rule.intervalMinutes * 60000,
                reason: '', lastAction: 0, error: '', used: 0 });
              save();
            } else {
              requireThat(exact(b, ['action','id']) && ['remove','check'].includes(b.action));
              const r = state.rules.find(r => r.id === b.id);
              requireThat(r, 'Unknown rule', 404);
              if (b.action === 'check') await check(r, true);
              else {
                running.get(r.id)?.abort();
                state.rules.splice(state.rules.indexOf(r), 1);
                if (!state.rules.some(x => x.source === 'test' && x.workspaceId === r.workspaceId)) outcomes.delete(r.workspaceId);
                save();
              }
            }
          }
          return json(toggle ? { on: state.on } : { rules: state.rules.map(({ identity, ...r }) => r), notices: state.notices });
        } catch (err) { return json({ error: err.watcherStatus ? err.message : 'Invalid watcher request' }, err.watcherStatus ?? 400); }
      },
    });
  }
}
