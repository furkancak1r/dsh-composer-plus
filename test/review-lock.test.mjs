// Review lock: a review counts only when the reviewer changed no file and gave a clear verdict. The Host records tree ids
// before and after a reviewer subagent run, denies a merge/push into main with the reason otherwise (without cancelling
// the agent, so the model reads the reason and ends its turn), and never starts a review round.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installReviewLock, provideReviewLockHost, classifyVerdict, reviewOutcome, writeCapableTool, targetsMain, pushArgs, pushDestination, gitSubcommand, REVIEW_LOCK_PATH, REVIEW_CLEAN } from '../src/review-lock.mjs';
import { snapshotStore, runGit, shellCommands } from '../index.js';

const subprocess = {
  resolveExecutable: async () => execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(),
  spawn({ argv, cwd, env, stdio, signal }) {
    const child = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...env } });
    signal?.addEventListener('abort', () => child.kill('SIGKILL'), { once: true });
    let out = ''; let err = '';
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => {});
    if (stdio?.stdin?.data !== undefined) child.stdin.end(stdio.stdin.data); else child.stdin.end();
    return { done: new Promise((resolve) => child.on('close', (code) => resolve({ exitCode: code, signal: null }))),
      collected: { stdout: { readFrom: () => ({ text: out, lossy: false }) }, stderr: { readFrom: () => ({ text: err }) } } };
  },
};
const git = (cwd, ...a) => execFileSync('git', ['-c', 'maintenance.auto=false', ...a], { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
provideReviewLockHost({ shellCommands, argsOf: (raw) => (typeof raw === 'string' ? JSON.parse(raw) : raw), desktopRequest: () => true,
  json: (v, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json' } }) });
const root = mkdtempSync(join(tmpdir(), 'cp-review-lock-'));
const locks = [];
const findings = '[P3] src/x.mjs:10 - `const a = 1` - A minor finding.';
const blockingP2 = '[P2] src/x.mjs:10 - `const a = 1` - An actionable P2 finding.';
const blockingP1 = '[P1] src/x.mjs:12 - `const b = 2` - A P1 bug.';
const blockingP0 = '[P0] src/x.mjs:14 - `eval(x)` - A P0 security issue.';
const LIMIT_MS = 30000;
/** Waits for an event, never for a fixed time. Past the limit the test fails and names what did not happen. */
const reached = (promise, what) => {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`not reached in ${LIMIT_MS / 1000} s: ${what}`)), LIMIT_MS); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
};
try {
  const repo = join(root, 'repo'); mkdirSync(repo); git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'file.txt'), 'one\n'); git(repo, 'add', 'file.txt'); git(repo, 'commit', '-qm', 'init');
  const snapshots = snapshotStore({ subprocess, dir: join(root, 'rollback') });
  const quietTools = new Set(['read', 'grep', 'glob']);
  /** A fresh Host with one after_review root chat `chatId` in `cwd`. */
  const setup = ({ chatId, cwd = repo, store = snapshots, switchOnFile = true, enable = true } = {}) => {
    const events = new Map(); const routes = new Map(); const agents = new Map(); const cancelled = []; const warnings = [];
    const ctx = { logger: { warn: (text) => { warnings.push(text); } },
      on: (name, fn, opts) => { const list = events.get(name) ?? []; if (opts?.prepend) list.unshift(fn); else list.push(fn); events.set(name, list); },
      connection: { fetch: { register: (r) => routes.set(r.path, r) } } };
    const host = { ctx, events, routes, agents, cancelled, warnings, emit: (name, ...args) => { for (const fn of events.get(name) ?? []) fn(...args); } };
    const main = { id: chatId, status: 'running', session: { header: { cwd, origin: 'user' },
      snapshotEvents: () => [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Merge after review.' }] } }] } };
    main.cancel = (cause) => { cancelled.push(cause); };
    agents.set(chatId, main); host.main = main;
    const home = join(root, 'home-' + chatId); mkdirSync(join(home, 'storages', 'dsh-composer-plus'), { recursive: true });
    if (switchOnFile) writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'review-lock.json'), JSON.stringify({ on: true }));
    const lock = installReviewLock(ctx, home, { snapshots: store, get: (name) => (name === 'agents' ? { get: (id) => agents.get(id) } : undefined),
      mergeKept: () => chatId !== 'chat-plain', quietTools, cwdOf: (s) => s?.header?.cwd, runGit: (c, args, signal) => runGit(subprocess, c, args, signal), ...(enable ? { on: true } : {}) });
    locks.push(lock); host.lock = lock;
    /** One tool call through every pre-execute listener, nested as dsh runs them (cordis `waterfall`: outermost first).
     * `inner` is the decision of the gates below this plugin. */
    const call = (exec, inner = 'allow') => {
      const list = [...events.get('tools/pre-execute')];
      const next = async () => { const fn = list.shift(); return fn ? fn(exec, next) : { kind: inner }; };
      return next();
    };
    host.pre = (name, command, agent = main) => call({ name, arguments: { command }, agent });
    host.tool = (name, agent, inner) => call({ name, arguments: {}, agent }, inner);
    host.start = (runId, childId, parent = chatId) => {
      agents.set(childId, { id: childId, session: { header: { cwd, origin: 'subagent', parentSession: parent } } });
      host.emit('subagent/start', { runId, id: childId, parentSessionId: parent, local: true, provider: 'in-process' });
    };
    /** The Host took the before snapshot of this run (or decided that the run does not count). */
    host.started = (runId) => reached(lock.runs.get(runId).ready, `the start of ${runId} is recorded`);
    host.end = (runId, output, stopReason = 'completed') => {
      host.emit('subagent/end', { runId, id: runId, parentSessionId: chatId, stopReason, lastAssistantMessage: output === undefined ? undefined : [{ type: 'text', text: output }] });
      return reached(lock.settle(), `the result of ${runId} is recorded`);
    };
    return host;
  };

  // 1. Clean pass: no file change and the clear no-findings sentence lets the merge run.
  {
    const h = setup({ chatId: 'chat-clean' });
    h.start('run-clean', 'child-clean'); await h.started('run-clean');
    assert.equal((await h.pre('bash', 'git merge feat/x')).kind, 'deny', 'review still running: blocked');
    await h.end('run-clean', REVIEW_CLEAN);
    assert.equal((await h.pre('bash', 'git merge feat/x')).kind, 'allow', 'clean pass allows merge');
    assert.equal(h.lock.isOn(), true);
  }
  // 2. Changed file: the reviewer edits a file during its run; merge is denied with the reason; the agent is not
  // cancelled (a cancel aborts the turn before dsh sends the deny reason to the model).
  {
    const h = setup({ chatId: 'chat-edit' });
    h.start('run-edit', 'child-edit'); await h.started('run-edit');
    writeFileSync(join(repo, 'file.txt'), 'changed by reviewer\n');
    await h.end('run-edit', REVIEW_CLEAN);
    const changed = await h.pre('bash', 'git merge feat/x');
    assert.equal(changed.kind, 'deny'); assert.match(changed.reason, /changed files/);
    assert.match(changed.reason, /does not start a second review round/);
    assert.equal(h.cancelled.length, 0, 'the agent is not cancelled, so the deny reason reaches the model');
    writeFileSync(join(repo, 'file.txt'), 'one\n');
  }
  // 3. No verdict: files unchanged, reviewer output empty.
  {
    const h = setup({ chatId: 'chat-nov' });
    h.start('run-nov', 'child-nov'); await h.started('run-nov');
    await h.end('run-nov', '');
    const nov = await h.pre('bash', 'git merge feat/x');
    assert.equal(nov.kind, 'deny'); assert.match(nov.reason, /no clear verdict/);
  }
  // 4. Ambiguous verdict: two conflicting forms in the reviewer output.
  {
    const h = setup({ chatId: 'chat-amb' });
    h.start('run-amb', 'child-amb'); await h.started('run-amb');
    await h.end('run-amb', `${REVIEW_CLEAN}\n${findings}`);
    const amb = await h.pre('bash', 'git merge feat/x');
    assert.equal(amb.kind, 'deny'); assert.match(amb.reason, /ambiguous verdict/);
  }
  // 5. Another agent's write-capable call during the review window: cannot verify, not "changed files".
  {
    const h = setup({ chatId: 'chat-other' });
    h.start('run-other', 'child-other'); await h.started('run-other');
    writeFileSync(join(repo, 'file.txt'), 'changed by monkey\n');
    const monkey = { id: 'other-root', status: 'running', session: { header: { cwd: repo, origin: 'user' } } };
    await h.tool('write', monkey);
    await h.end('run-other', REVIEW_CLEAN);
    const other = await h.pre('bash', 'git merge feat/x');
    assert.equal(other.kind, 'deny'); assert.match(other.reason, /another agent ran a write-capable tool/);
    writeFileSync(join(repo, 'file.txt'), 'one\n');
  }
  // 6. Snapshot error: a broken store blocks with snapshot-error.
  {
    const h = setup({ chatId: 'chat-err', store: { snapshot: async () => { throw new Error('snapshot failed'); } } });
    h.start('run-err', 'child-err'); await h.started('run-err'); await h.end('run-err', REVIEW_CLEAN);
    const err = await h.pre('bash', 'git merge feat/x');
    assert.equal(err.kind, 'deny'); assert.match(err.reason, /snapshot failed/);
  }
  // 7. A findings verdict counts; a merge on another branch and a push of another branch are allowed; a push into main is blocked.
  {
    const h = setup({ chatId: 'chat-find' });
    h.start('run-find', 'child-find'); await h.started('run-find');
    await h.end('run-find', findings);
    git(repo, 'checkout', '-q', '-b', 'feat/x');
    assert.equal((await h.pre('bash', 'git merge origin/main')).kind, 'allow', 'not on main: merge allowed');
    assert.equal((await h.pre('bash', 'git push origin feat/x')).kind, 'allow', 'push of another branch: allowed');
    git(repo, 'checkout', '-q', 'main');
    assert.equal((await h.pre('bash', 'git merge feat/x')).kind, 'allow', 'findings verdict counts on main');
    assert.equal((await h.pre('bash', 'git push origin main')).kind, 'allow', 'push into main allowed after a passing review');
    // In a chat without after_review, nothing is blocked.
    const plain = setup({ chatId: 'chat-plain' });
    await plain.lock.ready;
    assert.equal((await plain.pre('bash', 'git merge feat/x')).kind, 'allow');
  }
  // 8. Switch route: desktop-only GET/POST {on}; the saved choice is read at start, and off never blocks.
  {
    const h = setup({ chatId: 'chat-switch', enable: false, switchOnFile: false });
    const call = (method, body) => h.routes.get(REVIEW_LOCK_PATH).fetch(new Request('http://h' + REVIEW_LOCK_PATH, { method, ...(body ? { body: JSON.stringify(body) } : {}) }));
    assert.deepEqual(await (await call('GET')).json(), { on: false });
    await h.lock.ready;
    assert.deepEqual(await (await call('POST', { on: true })).json(), { on: true });
    assert.deepEqual(await (await call('GET')).json(), { on: true });
    assert.deepEqual(await (await call('POST', { on: false })).json(), { on: false });
    h.start('run-off', 'child-off'); await h.started('run-off');
    await h.end('run-off', '');
    assert.equal((await h.pre('bash', 'git merge feat/x')).kind, 'allow', 'switch off: no merge block');
  }
  // 9. Pure verdict and parser behavior.
  assert.equal(classifyVerdict(findings).kind, 'findings');
  assert.equal(classifyVerdict(REVIEW_CLEAN).kind, 'clean');
  assert.equal(classifyVerdict('Verdict: ready').kind, 'clean');
  assert.equal(classifyVerdict('').kind, 'no-verdict');
  assert.equal(classifyVerdict('İnceleme tamamlanamadı: eksik.').kind, 'no-verdict');
  assert.equal(classifyVerdict('yapıldı').kind, 'ambiguous');
  assert.equal(reviewOutcome({ before: 'a', after: 'a', verdict: { kind: 'clean' } }).pass, true);
  const contaminatedClean = reviewOutcome({ before: 'a', after: 'a', verdict: { kind: 'clean' }, contaminated: true });
  assert.equal(contaminatedClean.pass, false, 'another agent ran a write-capable tool: the review does not pass');
  assert.equal(contaminatedClean.status, 'cannot-verify', 'even when the before and after tree ids are equal');
  assert.equal(reviewOutcome({ before: 'a', after: 'b', verdict: { kind: 'clean' } }).status, 'changed-files');
  assert.equal(reviewOutcome({ before: 'a', after: 'b', verdict: { kind: 'clean' }, contaminated: true }).status, 'cannot-verify');
  assert.equal(reviewOutcome({ before: undefined, after: 'a', verdict: { kind: 'clean' } }).status, 'snapshot-error');
  assert.equal(writeCapableTool('bash', quietTools), true); assert.equal(writeCapableTool('grep', quietTools), false); assert.equal(writeCapableTool('subagent', quietTools), false);
  assert.deepEqual(gitSubcommand(['git', 'merge', 'feat/x']), { sub: 'merge', dir: undefined, args: ['feat/x'] });
  assert.deepEqual(gitSubcommand(['git', '-C', '/x', '-c', 'a=b', 'push', 'origin', 'main']), { sub: 'push', dir: '/x', args: ['origin', 'main'] });
  assert.equal(gitSubcommand(['npm', 'run', 'build']), undefined);
  assert.equal(pushDestination('+HEAD:refs/heads/main', 'feat/x'), 'main');
  assert.equal(targetsMain({ sub: 'merge', args: [] }, 'main'), true); assert.equal(targetsMain({ sub: 'merge', args: [] }, 'feat/x'), false);
  assert.equal(targetsMain({ sub: 'merge', args: ['--abort'] }, 'main'), false, 'merge --abort is not a merge into main');
  assert.equal(targetsMain({ sub: 'merge', args: ['--continue'] }, 'main'), false, 'merge --continue is not a merge into main');
  assert.equal(targetsMain({ sub: 'push', args: ['--signed', 'origin', 'main'] }, 'feat/x'), true, '--signed takes no value; origin is the remote and main the ref');
  assert.equal(targetsMain({ sub: 'push', args: ['--repo=origin', '--push-option=x', 'origin', 'main'] }, 'feat/x'), true, '--repo= and --push-option= forms leave the refspec visible');
  assert.equal(targetsMain({ sub: 'push', args: ['origin', 'main'] }, 'feat/x'), true);
  assert.equal(targetsMain({ sub: 'push', args: ['origin', 'feat/x'] }, 'feat/x'), false);
  assert.equal(targetsMain({ sub: 'push', args: [] }, 'main'), true); assert.equal(targetsMain({ sub: 'push', args: [] }, 'feat/x'), false);
  assert.deepEqual(pushArgs(['-u', 'origin', 'HEAD:main']), ['origin', 'HEAD:main']);
  // 10. A non-completed reviewer run with a clean-looking last message does not pass.
  {
    const h = setup({ chatId: 'chat-failed' });
    h.start('run-failed', 'child-failed'); await h.started('run-failed');
    await h.end('run-failed', REVIEW_CLEAN, 'error');
    const failed = await h.pre('bash', 'git merge feat/x');
    assert.equal(failed.kind, 'deny'); assert.match(failed.reason, /did not complete/);
  }
  // An empty answer from dsh may end with a non-completed stop reason (no verdict): the reason is still "no clear verdict".
  {
    const h = setup({ chatId: 'chat-nov-empty' });
    h.start('run-nov-empty', 'child-nov-empty'); await h.started('run-nov-empty');
    await h.end('run-nov-empty', '', 'completed-empty');
    const nov = await h.pre('bash', 'git merge feat/x');
    assert.equal(nov.kind, 'deny'); assert.match(nov.reason, /no clear verdict/);
  }
  // 11. A subagent of the after_review chat cannot run the merge while the review did not pass.
  {
    const h = setup({ chatId: 'chat-delegated' });
    const worker = { id: 'child-worker', status: 'running', session: { header: { cwd: repo, origin: 'subagent', parentSession: 'chat-delegated' }, snapshotEvents: () => [] } };
    h.agents.set('child-worker', worker);
    assert.equal((await h.pre('bash', 'git merge feat/x', worker)).kind, 'deny', 'a subagent merge is gated by the root chat lock state');
  }
  // 12. The reviewer ends while its before snapshot is still waiting; another agent writes before that snapshot is taken.
  // The run must stay watched until its outcome is recorded, so the write marks it contaminated and the merge is denied.
  {
    let enterBefore; let releaseBefore;
    const beforeStarted = new Promise((resolve) => { enterBefore = resolve; });
    const gate = new Promise((resolve) => { releaseBefore = resolve; });
    let calls = 0;
    const gatedStore = {
      snapshot: async (id, cwd, seq) => {
        if (id === 'child-window' && ++calls === 1) { enterBefore(); await gate; }
        return snapshots.snapshot(id, cwd, seq);
      },
    };
    const h = setup({ chatId: 'chat-window', store: gatedStore });
    h.start('run-window', 'child-window');
    await reached(beforeStarted, 'the before snapshot of run-window starts');
    const ending = h.end('run-window', REVIEW_CLEAN);
    writeFileSync(join(repo, 'file.txt'), 'changed after the reviewer ended\n');
    const monkey = { id: 'other-root-2', status: 'running', session: { header: { cwd: repo, origin: 'user' } } };
    await h.tool('write', monkey);
    releaseBefore();
    await ending;
    const late = await h.pre('bash', 'git merge feat/x');
    assert.equal(late.kind, 'deny'); assert.match(late.reason, /another agent ran a write-capable tool/);
    writeFileSync(join(repo, 'file.txt'), 'one\n');
  }

  // Parallel reviewers of one chat (#35): the merge waits for the result of each started run, and each one must pass.
  const merge = (h) => h.pre('bash', 'git merge feat/x');
  /** A chat with the reviewers run-a and run-b, both started before one of them ends. */
  const pair = async (chatId, store = snapshots) => {
    const h = setup({ chatId, store });
    h.start('run-a', `${chatId}-a`); h.start('run-b', `${chatId}-b`);
    await h.started('run-a'); await h.started('run-b');
    return h;
  };
  const orders = [['run-a', 'run-b'], ['run-b', 'run-a']];
  // 13. Both clean, in both end orders: blocked until the last one ends, free after it.
  for (const [first, last] of orders) {
    const h = await pair(`chat-pair-${first}`);
    await h.end(first, REVIEW_CLEAN);
    const between = await merge(h);
    assert.equal(between.kind, 'deny', `${last} still runs: blocked`); assert.match(between.reason, /still running/);
    await h.end(last, REVIEW_CLEAN);
    assert.equal((await merge(h)).kind, 'allow', `${first} then ${last}, both clean: the chat is free after the last one`);
  }
  // 14. Both end in the same step.
  {
    const h = await pair('chat-pair-same-step');
    await Promise.all([h.end('run-a', REVIEW_CLEAN), h.end('run-b', findings)]);
    assert.equal((await merge(h)).kind, 'allow', 'both end in one step and pass');
  }
  // 15. One fails or is stopped, first or last: the clean one does not hide it, and the reason names the failure. A later
  // clean run (a second round) does not clear it.
  for (const [name, output, stopReason, reason] of [
    ['failed', REVIEW_CLEAN, 'error', /did not complete/],
    ['stopped', undefined, 'aborted', /no clear verdict/],
    ['stopped-text', REVIEW_CLEAN, 'aborted', /did not complete/],
  ]) for (const [first, last] of orders) {
    const h = await pair(`chat-pair-${name}-${first}`);
    const end = (runId) => (runId === 'run-a' ? h.end(runId, output, stopReason) : h.end(runId, REVIEW_CLEAN));
    await end(first);
    assert.match((await merge(h)).reason, /still running/, `${name}, ${first} ended: ${last} still runs`);
    await end(last);
    const after = await merge(h);
    assert.equal(after.kind, 'deny', `${name}, ${first} first: a clean parallel run does not hide it`); assert.match(after.reason, reason);
    h.start('run-c', `chat-pair-${name}-${first}-c`); await h.started('run-c'); await h.end('run-c', REVIEW_CLEAN);
    const again = await merge(h);
    assert.equal(again.kind, 'deny', `${name}: a second round does not clear the first one`); assert.match(again.reason, /earlier review run/);
  }
  // 16. The late result of an old reviewer: its after snapshot is still open when the newer one is done. The merge waits
  // for that result and reads it.
  for (const [verdict, kind] of [[REVIEW_CLEAN, 'allow'], ['yapıldı', 'deny']]) {
    let release; const gate = new Promise((resolve) => { release = resolve; });
    const chatId = `chat-late-${kind}`;
    const h = await pair(chatId, { snapshot: async (id, cwd, seq) => { if (id === `${chatId}-a` && seq === 1) await gate; return snapshots.snapshot(id, cwd, seq); } });
    const newer = h.lock.runs.get('run-b');
    const ending = [h.end('run-a', verdict), h.end('run-b', REVIEW_CLEAN)];
    const asked = merge(h);
    await reached(newer.finish, 'the result of the newer reviewer is recorded');
    assert.deepEqual([...h.lock.runs.keys()], ['run-a'], 'the newer run is done, the old one is still followed');
    release(); await Promise.all(ending);
    assert.equal((await reached(asked, 'the merge decision after the late result')).kind, kind, `late ${kind} result of the old reviewer`);
    assert.equal((await merge(h)).kind, kind);
  }
  // 17. A repeated or unknown end does not count as the end of the other reviewer.
  {
    const h = await pair('chat-pair-repeat');
    await Promise.all([h.end('run-a', REVIEW_CLEAN), h.end('run-a', 'a second end of the same run')]);
    await h.end('run-a', REVIEW_CLEAN); await h.end('run-unknown', REVIEW_CLEAN);
    const open = await merge(h);
    assert.equal(open.kind, 'deny', 'run-b still runs'); assert.match(open.reason, /still running/);
    await h.end('run-b', REVIEW_CLEAN);
    assert.equal((await merge(h)).kind, 'allow');
  }
  // 18. A write-capable tool call of one reviewer (a shell too) still makes the parallel review unverifiable.
  {
    const h = await pair('chat-pair-shell');
    await h.tool('bash', h.agents.get('chat-pair-shell-b'));
    await h.end('run-a', REVIEW_CLEAN); await h.end('run-b', REVIEW_CLEAN);
    const shell = await merge(h);
    assert.equal(shell.kind, 'deny'); assert.match(shell.reason, /another agent ran a write-capable tool/);
  }
  // 19. A running reviewer of another chat on the same Host does not block this chat.
  {
    const h = setup({ chatId: 'chat-one' });
    h.agents.set('chat-two', { ...h.main, id: 'chat-two' });
    h.start('run-one', 'child-one'); h.start('run-two', 'child-two', 'chat-two');
    await h.started('run-one'); await h.started('run-two');
    await h.end('run-one', REVIEW_CLEAN);
    assert.equal((await merge(h)).kind, 'allow', 'chat-one is free');
    assert.match((await h.pre('bash', 'git merge feat/x', h.agents.get('chat-two'))).reason, /still running/);
    await h.end('run-two', REVIEW_CLEAN);
  }
  // 20. A write-capable call that a gate denied or cancelled never ran: it does not make the open review unverifiable. An
  // allowed call and one that asks for approval do.
  for (const [inner, kind] of [['deny', 'allow'], ['cancel', 'allow'], ['allow', 'deny'], ['ask', 'deny']]) {
    const h = setup({ chatId: `chat-inner-${inner}` });
    h.start('run-inner', `child-inner-${inner}`); await h.started('run-inner');
    assert.equal((await h.tool('write', h.main, inner)).kind, inner, 'the watch does not change the decision');
    await h.end('run-inner', REVIEW_CLEAN);
    const after = await merge(h);
    assert.equal(after.kind, kind, `a call with the decision ${inner} during the review`);
    if (kind === 'deny') assert.match(after.reason, /another agent ran a write-capable tool/);
  }
  // 21. The merge that the lock denied while the reviewers run does not keep the chat locked after their clean results.
  {
    const h = await pair('chat-pair-early-merge');
    for (let i = 0; i < 2; i++) assert.match((await merge(h)).reason, /still running/, 'both reviewers run: denied');
    await h.end('run-a', REVIEW_CLEAN);
    assert.match((await merge(h)).reason, /still running/, 'run-b runs: denied');
    await h.end('run-b', REVIEW_CLEAN);
    assert.equal((await merge(h)).kind, 'allow', 'an early merge attempt does not lock the chat');
  }
  // 22. dsh 0.2.1-rc.2 sends no `parentSessionId` with the lifecycle events: only runId, provider, id and local. The
  // parent is then in the header of the child. The run counts as strictly as with the newer event.
  {
    const event = (runId, id) => ({ runId, id, local: true, provider: 'in-process' });
    const startOld = (h, runId, childId, parent) => {
      h.agents.set(childId, { id: childId, session: { header: { cwd: repo, origin: 'subagent', ...(parent ? { parentSession: parent } : {}) } } });
      h.emit('subagent/start', event(runId, childId));
    };
    for (const [name, output, kind] of [['clean', REVIEW_CLEAN, 'allow'], ['vague', 'yapıldı', 'deny']]) {
      const chatId = `chat-old-${name}`; const h = setup({ chatId });
      startOld(h, 'run-old', `child-old-${name}`, chatId);
      assert.ok(h.lock.runs.has('run-old'), 'the run is followed without parentSessionId'); await h.started('run-old');
      assert.match((await merge(h)).reason, /still running/);
      // A worker of the reviewer is not a review: its clean text does not count, and its end does not open the lock.
      startOld(h, 'run-old-worker', `child-old-${name}-worker`, `child-old-${name}`);
      assert.equal(h.lock.runs.has('run-old-worker'), false, 'a nested worker is not a reviewer run');
      await h.end('run-old', output);
      assert.equal((await merge(h)).kind, kind, `${name} result of a run without parentSessionId`);
    }
    // A child whose parent is unknown is nobody's reviewer: it gives no pass, so the merge stays denied. The log names it.
    const h = setup({ chatId: 'chat-old-unknown' });
    startOld(h, 'run-unknown-parent', 'child-unknown-parent');
    h.emit('subagent/start', event('run-unknown-child', 'child-not-in-agents'));
    assert.equal(h.lock.runs.size, 0);
    assert.deepEqual(h.warnings.filter((w) => /parent chat of subagent \S+ is unknown/.test(w)).map((w) => /subagent (\S+) is/.exec(w)[1]),
      ['child-unknown-parent', 'child-not-in-agents'], 'the log names each run that is not recorded');
    assert.match((await merge(h)).reason, /No reviewer subagent run is recorded/);
  }
  // 23. Phase 3A: non-reviewer coding/research subagents do not track or lock the chat (even when prompt mentions "Auto review" or "incele"); real reviewer runs do.
  {
    const h = setup({ chatId: 'chat-non-reviewer' });
    const worker = { id: 'child-coder', session: { header: { cwd: repo, origin: 'subagent', parentSession: 'chat-non-reviewer', preset: 'damon-worker', description: 'Fix auth bug' } } };
    h.agents.set('child-coder', worker);
    h.emit('subagent/start', { runId: 'run-coder', id: 'child-coder', parentSessionId: 'chat-non-reviewer', preset: 'damon-worker', description: 'Fix auth bug', prompt: 'Fix auth bug.\nIf Auto review denies a step, stop and report.' });
    assert.equal(h.lock.runs.has('run-coder'), false, 'damon-worker subagent with Auto review text is not tracked');
    // Un-preset Turkish worker saying "Logları incele ve düzelt" is not tracked either.
    const trWorker = { id: 'child-tr', session: { header: { cwd: repo, origin: 'subagent', parentSession: 'chat-non-reviewer' } } };
    h.agents.set('child-tr', trWorker);
    h.emit('subagent/start', { runId: 'run-tr', id: 'child-tr', parentSessionId: 'chat-non-reviewer', description: 'Logları incele ve düzelt', prompt: 'Logları incele ve düzelt. If Auto review denies a step, stop.' });
    assert.equal(h.lock.runs.has('run-tr'), false, 'Turkish coding worker is not tracked');
    // Worker edits files and finishes with plain prose; chat must NOT become permanently locked.
    writeFileSync(join(repo, 'file.txt'), 'fixed by worker\n');
    h.emit('subagent/end', { runId: 'run-coder', id: 'child-coder', parentSessionId: 'chat-non-reviewer', stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'Done implementing fix.' }] });
    await h.lock.settle('chat-non-reviewer');
    assert.equal(h.lock.reviews.has('chat-non-reviewer'), false, 'non-reviewer end records no failing review');
    // Now real reviewer subagent runs and passes cleanly -> merge allowed!
    h.agents.set('child-rev', { id: 'child-rev', session: { header: { cwd: repo, origin: 'subagent', parentSession: 'chat-non-reviewer', preset: 'damon-reviewer' } } });
    h.emit('subagent/start', { runId: 'run-rev', id: 'child-rev', parentSessionId: 'chat-non-reviewer', preset: 'damon-reviewer', description: 'Run review-guard on final diff' });
    assert.equal(h.lock.runs.has('run-rev'), true, 'damon-reviewer subagent is tracked');
    await h.started('run-rev');
    await h.end('run-rev', REVIEW_CLEAN);
    assert.equal((await merge(h)).kind, 'allow', 'merge passes after worker + clean reviewer');
    writeFileSync(join(repo, 'file.txt'), 'one\n');
  }
  // 24. Phase 3A: open P0/P1/P2 findings (including bulleted/unformatted lines alongside P3) block merge into main; a clean re-review started after fixes supersedes blocking-findings (unlike integrity failures).
  for (const [label, text] of [['P0', blockingP0], ['P1', blockingP1], ['P2', blockingP2], ['bulleted P1 + P3', `${findings}\n- [P1] b.js:2 - \`eval(y)\` - critical RCE`], ['unquoted P0 + P3', `${findings}\n[P0] b.js:2 - eval(y) - critical RCE`]]) {
    assert.equal(classifyVerdict(text).kind, 'blocking-findings', `${label} classified as blocking-findings`);
    const h = setup({ chatId: `chat-block-${label.replace(/\W+/g, '-')}` });
    h.start(`run-${label}`, `child-${label}`); await h.started(`run-${label}`);
    await h.end(`run-${label}`, text);
    const res = await merge(h);
    assert.equal(res.kind, 'deny', `${label} finding blocks merge into main`);
    assert.match(res.reason, /P0\/P1\/P2 findings/);
    // A subsequent clean review started after blocking-findings ended unlocks merge.
    h.start(`run-fix-${label}`, `child-fix-${label}`); await h.started(`run-fix-${label}`);
    await h.end(`run-fix-${label}`, REVIEW_CLEAN);
    assert.equal((await merge(h)).kind, 'allow', `${label}: subsequent clean re-review supersedes blocking-findings`);
  }
  // 25. Phase 3A: mergeTargetsMain is fail-closed when shellCommands throws on a git/gh command.
  {
    const h = setup({ chatId: 'chat-unreadable' });
    provideReviewLockHost({ shellCommands: () => { throw new Error('boom'); } });
    try {
      const res = await merge(h);
      assert.equal(res.kind, 'deny', 'unreadable git command fails closed');
      assert.match(res.reason, /unreadable git\/gh merge or push command/);
    } finally {
      provideReviewLockHost({ shellCommands });
    }
  }
  console.log('review lock checks passed');
} finally { for (const lock of locks) await reached(lock.settle(), 'the open review runs end').catch(() => {}); rmSync(root, { recursive: true, force: true }); }
