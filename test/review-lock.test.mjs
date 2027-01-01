// Review lock: a review counts only when the reviewer changed no file and gave a clear verdict. The Host records tree ids
// before and after a reviewer subagent run, denies a merge/push into main with the reason otherwise (without cancelling
// the agent, so the model reads the reason and ends its turn), and never starts a review round.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installReviewLock, provideReviewLockHost, classifyVerdict, isReviewerRun, reviewOutcome, reviewTask, taskOf, writeCapableTool, targetsMain, pushArgs, pushDestination, gitSubcommand, REVIEW_LOCK_PATH, REVIEW_CLEAN } from '../src/review-lock.mjs';
import { mainChanges } from '../src/main-changes.mjs';
import { reviewResults } from '../src/review-results.mjs';
import { MERGE_MAIN_LINES, snapshotStore, runGit, shellCommands, withTaskLines } from '../index.js';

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
// The same helpers as index.js gives: git with options, the working trees, and the reader of Test gate.
const readGit = (cwd, args, signal, options) => runGit(subprocess, cwd, args, signal, options);
const worktrees = async (cwd) => git(cwd, 'worktree', 'list', '--porcelain').trim().split('\n\n').map((b, i) => ({ path: /^worktree (.*)/.exec(b)[1], main: i === 0, branch: /^branch refs\/heads\/(.*)$/m.exec(b)?.[1] }));
const readChanges = async ({ text, pwsh, cwd, signal }) => {
  const seen = {};
  const commands = shellCommands(text, pwsh, 0, false, seen);
  return mainChanges({ text, commands, over: seen.over === true, cwd, dataPrograms: new Set(['echo', 'printf', 'grep', 'git', 'gh', 'cat', 'npm']), runGit: readGit, signal });
};
provideReviewLockHost({ shellCommands, argsOf: (raw) => (typeof raw === 'string' ? JSON.parse(raw) : raw), desktopRequest: () => true,
  json: (v, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json' } }) });
const root = mkdtempSync(join(tmpdir(), 'cp-review-lock-'));
const locks = [];
const starts = []; // the before snapshot of each run, also of a run that is no review: it must end before the folder goes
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
    const host = { ctx, events, routes, agents, cancelled, warnings, gate: 'on', asked: [], git: readGit, emit: (name, ...args) => { for (const fn of events.get(name) ?? []) fn(...args); } };
    const main = { id: chatId, status: 'running', session: { header: { cwd, origin: 'user' },
      snapshotEvents: () => [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Merge after review.' }] } }] } };
    main.cancel = (cause) => { cancelled.push(cause); };
    agents.set(chatId, main); host.main = main;
    const home = join(root, 'home-' + chatId); mkdirSync(join(home, 'storages', 'dsh-composer-plus'), { recursive: true });
    if (switchOnFile) writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'review-lock.json'), JSON.stringify({ on: true }));
    const lock = installReviewLock(ctx, home, { snapshots: store, get: (name) => (name === 'agents' ? { get: (id) => agents.get(id) } : undefined),
      mergeKept: () => chatId !== 'chat-plain', quietTools, cwdOf: (s) => s?.header?.cwd, runGit: (...a) => host.git(...a), worktrees,
      mainChanges: async (call) => { if (host.unread) throw host.unread; return readChanges(call); },
      testGate: async (project) => { host.asked.push(project); if (host.gate instanceof Error) throw host.gate; return host.gate; }, ...(enable ? { on: true } : {}) });
    locks.push(lock); host.lock = lock;
    /** One tool call through every pre-execute listener, nested as dsh runs them (cordis `waterfall`: outermost first).
     * `inner` is the decision of the gates below this plugin. */
    const call = (exec, inner = 'allow') => {
      const list = [...events.get('tools/pre-execute')];
      const next = async () => { const fn = list.shift(); return fn ? fn(exec, next) : { kind: inner }; };
      return next();
    };
    host.pre = (name, command, agent = main, more = {}) => call({ name, arguments: { command, ...more }, agent });
    host.tool = (name, agent, inner) => call({ name, arguments: {}, agent }, inner);
    host.start = (runId, childId, parent = chatId, folder = cwd) => {
      agents.set(childId, { id: childId, session: { header: { cwd: folder, origin: 'subagent', parentSession: parent } } });
      host.emit('subagent/start', { runId, id: childId, parentSessionId: parent, local: true, provider: 'in-process' });
      starts.push(lock.runs.get(runId)?.ready);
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
  /** A repository of its own: main has one commit, and feat/x has one more, which the review reads. main is checked out. */
  const project = (name) => {
    const dir = join(root, name); mkdirSync(dir); git(dir, 'init', '-q', '-b', 'main');
    const save = (files, message = 'c') => { for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text); git(dir, 'add', '--', ...Object.keys(files)); git(dir, 'commit', '-qm', message); };
    save({ 'file.txt': 'one\n' }); git(dir, 'branch', 'feat/x');
    const p = { dir, git: (...a) => git(dir, ...a),
      on: (branch, act) => { git(dir, 'checkout', '-q', branch); try { act(); } finally { git(dir, 'checkout', '-q', 'main'); } },
      commit: (branch, files) => p.on(branch, () => save(files)) };
    p.commit('feat/x', { 'file.txt': 'two\n' });
    return p;
  };
  const review = async (h, runId, output, stopReason) => { h.start(runId, `${h.main.id}-${runId}`); await h.started(runId); await h.end(runId, output, stopReason); };
  /** A chat in a repository of its own, after a review of feat/x with this output. */
  const reviewed = async (name, output = blockingP1, prepare = () => {}) => {
    const p = project(name); await prepare(p);
    const h = setup({ chatId: `chat-${name}`, cwd: p.dir });
    await review(h, 'run-1', output);
    return { p, h };
  };
  const denied = async (answer, reason, message) => { const res = await answer; assert.equal(res.kind, 'deny', message); assert.match(res.reason, reason, message); };
  const allowed = async (answer, message) => { const res = await answer; assert.equal(res.kind, 'allow', `${message}: ${res.reason}`); };
  const NO_CHANGE = /P0\/P1\/P2 findings.*no commit in this command changes a file after that review.*A second review is not necessary/;
  // 24. Open P0/P1/P2 findings (also in a list and next to a P3) block the merge into main. A clean second review does not
  // clear them: a file change after the review does.
  for (const [label, text] of [['P0', blockingP0], ['P1', blockingP1], ['P2', blockingP2], ['bulleted P1 + P3', `${findings}\n- [P1] b.js:2 - \`eval(y)\` - critical RCE`], ['unquoted P0 + P3', `${findings}\n[P0] b.js:2 - eval(y) - critical RCE`]]) {
    assert.equal(classifyVerdict(text).kind, 'blocking-findings', `${label} classified as blocking-findings`);
    const { p, h } = await reviewed(`block-${label.replace(/\W+/g, '-')}`, text);
    await denied(merge(h), NO_CHANGE, `${label} finding blocks merge into main`);
    await review(h, 'run-2', REVIEW_CLEAN);
    await denied(merge(h), NO_CHANGE, `${label}: a clean second review without a file change clears nothing`);
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), `${label}: corrected after the review, Test gate on`);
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
  // 26. Files changed after the review, but no test runs: Test gate is off, skipped for the project, or not readable. The
  // reason names what is missing, and a clean second review does not replace the test.
  for (const [name, gate, reason] of [['off', 'off', /Test gate is off, so no test runs/], ['skipped', 'skipped', /Test gate is set to "Merge without a test" for this project/],
    ['error', new Error('test-gate.json is damaged'), /Test gate is not readable \(test-gate\.json is damaged\)/]]) {
    const { p, h } = await reviewed(`gate-${name}`);
    h.gate = gate; p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await denied(merge(h), reason, `Test gate ${name}`);
    await review(h, 'run-2', REVIEW_CLEAN);
    await denied(merge(h), reason, `Test gate ${name}, after a clean second review`);
    assert.deepEqual([...new Set(h.asked)], [realpathSync(p.dir)], 'the lock asks for the project of the repository');
    h.gate = 'on';
    await allowed(merge(h), `Test gate on again after ${name}`);
  }
  // 27. Changes that correct nothing: a merge of main into the branch, a rebase, an amend, an empty commit, a commit of the
  // files that the reviewer already saw, and the plan file. A correction after each of them opens the lock.
  // Findings 6 and 7 of the review: an attempt that a revert takes back, and a clean rebase or squash next to a change that
  // main made in the same file (main changes line 1, the branch has line 3).
  const lines = (changed) => `${[1, 2, 3, 4, 5].map((n) => changed[n] ?? n).join('\n')}\n`;
  const nearBranch = (p) => { p.commit('main', { 'lines.txt': lines({}) }); p.on('feat/x', () => p.git('merge', '-q', '--no-edit', 'main')); p.commit('feat/x', { 'lines.txt': lines({ 3: 'three' }) }); };
  const nearMain = (p) => p.commit('main', { 'lines.txt': lines({ 1: 'one' }) });
  for (const [name, change, prepare] of [
    ['main-merge', (p) => { p.commit('main', { 'main.txt': 'main\n' }); p.on('feat/x', () => p.git('merge', '-q', '--no-edit', 'main')); }],
    ['rebase', (p) => { p.commit('main', { 'main.txt': 'main\n' }); p.git('rebase', '-q', 'main', 'feat/x'); p.git('checkout', '-q', 'main'); }],
    ['amend', (p) => p.on('feat/x', () => p.git('commit', '-q', '--amend', '-m', 'another message'))],
    ['empty', (p) => p.on('feat/x', () => p.git('commit', '-q', '--allow-empty', '-m', 'empty'))],
    ['open-files', (p) => p.on('feat/x', () => { p.git('add', 'new.txt'); p.git('commit', '-qm', 'open file'); }), (p) => writeFileSync(join(p.dir, 'new.txt'), 'reviewed\n')],
    ['plan-only', (p) => p.commit('feat/x', { 'IMPLEMENTATION_PLAN.md': 'findings\n' })],
    ['revert', (p) => { p.commit('feat/x', { 'file.txt': 'attempt\n' }); p.on('feat/x', () => p.git('revert', '--no-edit', 'HEAD')); p.commit('feat/x', { 'IMPLEMENTATION_PLAN.md': 'findings\n' }); }],
    ['revert-after-main', (p) => { nearMain(p); p.on('feat/x', () => p.git('merge', '-q', '--no-edit', 'main')); p.commit('feat/x', { 'lines.txt': 'attempt\n' }); p.on('feat/x', () => p.git('revert', '--no-edit', 'HEAD')); }, nearBranch],
    ['near-rebase', (p) => { nearMain(p); p.git('rebase', '-q', 'main', 'feat/x'); p.git('checkout', '-q', 'main'); }, nearBranch],
    ['near-squash', (p) => { nearMain(p); p.on('feat/x', () => { const tip = p.git('rev-parse', 'HEAD').trim(); p.git('reset', '-q', '--hard', 'main'); p.git('merge', '-q', '--squash', tip); p.git('commit', '-qm', 'squash'); }); }, nearBranch],
  ]) {
    const { p, h } = await reviewed(`same-${name}`, blockingP2, prepare);
    change(p);
    await denied(merge(h), NO_CHANGE, `${name} is not a correction`);
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), `a correction after ${name}`);
  }
  // A new commit that takes a reviewed change out is a change.
  {
    const { p, h } = await reviewed('removal', blockingP2, (r) => r.commit('feat/x', { 'extra.txt': 'extra\n' }));
    p.on('feat/x', () => { p.git('rm', '-q', 'extra.txt'); p.git('commit', '-qm', 'remove'); });
    await allowed(merge(h), 'the file with the finding is removed');
  }
  // 28. The push after the allowed merge is allowed too. A merge that the lock did not see does not open the push.
  const origin = (p) => { const bare = `${p.dir}.git`; git(root, 'init', '-q', '--bare', '-b', 'main', bare); p.git('remote', 'add', 'origin', bare); p.git('push', '-q', '-u', 'origin', 'main', 'feat/x'); }; // -u: git refuses a plain `git push` of a branch without an upstream
  {
    const { p, h } = await reviewed('push', blockingP1, origin);
    p.git('merge', '-q', 'feat/x');
    await denied(h.pre('bash', 'git push origin main'), NO_CHANGE, 'main has the reviewed commit without a correction');
    p.git('reset', '-q', '--hard', 'origin/main');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), 'corrected');
    p.git('merge', '-q', 'feat/x');
    await allowed(h.pre('bash', 'git push origin main'), 'the push after the allowed merge');
    await denied(h.pre('bash', 'gh pr merge 1'), /merge that GitHub makes/, 'gh pr merge');
    await allowed(h.pre('bash', 'git push origin feat/x'), 'a push of the branch');
  }
  // A push without a new commit for main is free, except one that deletes main or takes commits out of it (finding 10).
  {
    const { p, h } = await reviewed('push-none', blockingP1, (r) => { r.commit('main', { 'main.txt': 'main\n' }); origin(r); });
    for (const text of ['git push --tags', 'git push origin main', 'git push', 'git push --dry-run origin :main', 'git push -n origin main', 'git push origin --delete feat/x', 'git push --force-with-lease origin feat/x', 'git commit -m "no git push origin :main"']) {
      await allowed(h.pre('bash', text), text);
    }
    const wrap = "perl -e 'alarm 9; exec @ARGV' ";
    for (const text of ['git push origin :main', 'git push origin "+:refs/heads/main"', 'git push origin --delete main', 'git push -d origin main', 'git push --mirror origin', `${wrap}git push origin :main`, `${wrap}git push origin --delete main`, 'git push --force origin main~1:main', 'git push origin +main~1:main']) {
      await denied(h.pre('bash', text), /P0\/P1\/P2 findings.*This push deletes main or takes commits out of it/, text);
    }
    // An error of git is not the answer "main has the commit" (finding 12). A repository without a local main is no error.
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    h.git = (cwd, args, ...rest) => (args[0] === 'merge-base' ? { code: 128, stdout: '', stderr: 'fatal: bad object' } : readGit(cwd, args, ...rest));
    await denied(h.pre('bash', 'git push origin feat/x:main'), /could not read what changed after that review \(git merge-base failed: fatal: bad object\)/, 'git merge-base fails');
    h.git = readGit;
    p.git('checkout', '-q', 'feat/x'); p.git('branch', '-q', '-D', 'main');
    await allowed(h.pre('bash', 'git push origin feat/x:main'), 'no local main');
  }
  // 29. A review that changed files or did not finish stays a refusal, also after a new commit and with Test gate on.
  for (const [name, output, stopReason, reason] of [['changed', blockingP1, 'completed', /changed files/], ['aborted', blockingP1, 'aborted', /did not complete/], ['silent', '', 'completed', /no clear verdict/]]) {
    const p = project(`final-${name}`); const h = setup({ chatId: `chat-final-${name}`, cwd: p.dir });
    h.start('run-1', `child-final-${name}`); await h.started('run-1');
    if (name === 'changed') writeFileSync(join(p.dir, 'by-reviewer.txt'), 'x\n');
    await h.end('run-1', output, stopReason);
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await denied(merge(h), reason, `${name}: a correction does not replace a review`);
  }
  // 30. Parallel reviewers, one clean and one with a P2: the finding counts, in both end orders.
  for (const [first, last] of orders) {
    const p = project(`mixed-${first}`); const h = setup({ chatId: `chat-mixed-${first}`, cwd: p.dir });
    h.start('run-a', `mixed-${first}-a`); h.start('run-b', `mixed-${first}-b`); await h.started('run-a'); await h.started('run-b');
    for (const runId of [first, last]) await h.end(runId, runId === 'run-a' ? REVIEW_CLEAN : blockingP2);
    await denied(merge(h), NO_CHANGE, `${first} first: the clean run does not hide the finding`);
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), `${first} first, corrected`);
  }
  // 31. A new finding after a correction needs a new correction.
  {
    const { p, h } = await reviewed('again');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await review(h, 'run-2', blockingP2);
    await denied(merge(h), NO_CHANGE, 'the newest finding has no change after it');
    p.commit('feat/x', { 'file.txt': 'corrected again\n' });
    await allowed(merge(h), 'corrected again');
  }
  // 32. A commit in another repository corrects nothing here, and the review does not count there.
  {
    const { p, h } = await reviewed('here'); const other = project('elsewhere');
    other.commit('feat/x', { 'file.txt': 'corrected\n' });
    await denied(h.pre('bash', `git -C ${other.dir} merge feat/x`), /That review was in another repository/, 'another repository');
    await denied(merge(h), NO_CHANGE, 'no correction in this repository');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), 'corrected here');
  }
  // Each repository has its own result (finding 5): one review neither locks nor opens the other repository.
  {
    const { p, h } = await reviewed('repo-a', blockingP2); const other = project('repo-b');
    const inOther = () => h.pre('bash', `git -C ${other.dir} merge feat/x`);
    const reviewOther = async (runId, output) => { h.start(runId, `repo-b-${runId}`, h.main.id, other.dir); await h.started(runId); await h.end(runId, output); };
    await reviewOther('run-2', REVIEW_CLEAN);
    await allowed(inOther(), 'a clean review of B opens B');
    await denied(merge(h), NO_CHANGE, 'A keeps its finding');
    await reviewOther('run-3', blockingP1);
    await denied(inOther(), NO_CHANGE, 'a finding in B');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), 'the finding in B does not remove the state of A');
    const both = `git merge feat/x && git -C ${other.dir} merge feat/x`;
    await denied(h.pre('bash', both), NO_CHANGE, 'B is not corrected');
    other.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(h.pre('bash', both), 'both are corrected');
  }
  // 33. The lock reads the merge behind another program, with `workdir`, and in a working tree next to the chat's folder.
  {
    const { p, h } = await reviewed('wrapped'); const far = join(root, 'wrapped-far'); mkdirSync(far);
    const chat = setup({ chatId: 'chat-wrapped-none', cwd: p.dir });
    const forms = ["perl -e 'alarm 300; exec @ARGV' git merge feat/x", 'timeout 9 git merge feat/x', 'env A=1 git merge feat/x', 'A=1 git merge feat/x', `cd ${p.dir} && git merge feat/x`];
    for (const text of forms) {
      await denied(h.pre('bash', text), NO_CHANGE, text);
      await denied(chat.pre('bash', text), /No reviewer subagent run is recorded.*when dsh stopped during it/, `${text}, without a review`);
    }
    await denied(h.pre('bash', 'git merge feat/x', h.main, { workdir: p.dir }), NO_CHANGE, 'workdir');
    const outside = setup({ chatId: 'chat-wrapped-outside', cwd: far });
    await denied(outside.pre('bash', 'git merge feat/x', outside.main, { workdir: p.dir }), /No reviewer subagent run/, 'workdir of another folder');
    await denied(h.pre('bash', 'B=feat/x; git merge "$B"'), /P0\/P1\/P2 findings/, 'a branch name that the lock cannot read');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    for (const text of forms) await allowed(h.pre('bash', text), `${text}, corrected`);
  }
  // 34. Only a real review counts. dsh sends the task after the start event: until then the run is followed, then its task
  // decides. `source`: 'agent-message' in newer versions of dsh, 'user' in 0.2.1-rc.2.
  const taskEvent = (text, kind = 'agent-message', seq = 1) => ({ seq, type: 'user/message', data: { source: { kind }, content: [{ type: 'text', text }] } });
  const subagentCall = (seq, args) => ({ seq, type: 'tool/call', data: { name: 'subagent', arguments: JSON.stringify(args) } });
  for (const kind of ['agent-message', 'user']) {
    const h = setup({ chatId: `chat-task-${kind}` });
    const tell = (childId, text) => h.emit('session/event', { id: childId, header: {} }, taskEvent(text, kind));
    h.start('run-code', `code-${kind}`); h.start('run-rev', `rev-${kind}`);
    tell(`code-${kind}`, 'Fix the login bug. If Auto review denies a step, stop and report.'); tell(`rev-${kind}`, 'Run review-guard on the final diff.');
    assert.deepEqual([...h.lock.runs.keys()], ['run-rev'], `${kind}: only the review is followed`);
    await h.started('run-rev'); await h.end('run-code', 'Done.');
    await denied(merge(h), /still running/, 'the review still runs');
    await h.end('run-rev', REVIEW_CLEAN);
    await allowed(merge(h), 'the text of the coding subagent does not count');
  }
  // A coding subagent next to the call of a review: each run gets its own call, so the text of the review does not count for it.
  {
    const h = setup({ chatId: 'chat-calls' }); const start = h.main.session.snapshotEvents();
    const calls = [{ description: 'Son farkı incele', prompt: 'Run review-guard on the diff.' }, { description: 'Kodla', prompt: 'Write the login page.' }];
    h.main.session.snapshotEvents = () => [...start, ...calls.map((c, i) => subagentCall(i + 2, c))];
    h.start('run-code', 'calls-code'); h.start('run-rev', 'calls-rev');
    h.emit('session/event', { id: 'calls-code', header: {} }, taskEvent('Write the login page.')); h.emit('session/event', { id: 'calls-rev', header: {} }, taskEvent('Run review-guard on the diff.'));
    assert.deepEqual([...h.lock.runs.keys()], ['run-rev']);
    await h.started('run-rev'); await h.end('run-rev', REVIEW_CLEAN);
    // A fork starts with the messages of its parent: they are not its task.
    h.start('run-fork', 'calls-fork'); const fork = { id: 'calls-fork', header: {}, inheritedEventCount: 5 };
    h.emit('session/event', fork, taskEvent('Run review-guard on the diff.', 'user', 1));
    assert.equal(h.lock.runs.get('run-fork').review, undefined, 'an inherited message does not decide');
    h.emit('session/event', fork, taskEvent('Update the documents.', 'agent-message', 5));
    assert.equal(h.lock.runs.has('run-fork'), false, 'its own task decides');
    await allowed(merge(h), 'one clean review');
  }
  for (const [text, yes] of [['Run review-guard on the diff', true], ['Do a code review of this branch.', true], ['Please review the final diff.', true], ["Son diff'i incele", true],
    ['Fix the review-guard findings', false], ['Correct the findings of review-guard.', false], ['Write the tests. Do not start a code review.', false],
    ['If Auto review denies a step, stop and report.', false], ['The lead will run review-guard after you.', false], ['review-guard reported three findings.', false], ['Logları incele ve düzelt', false]]) {
    assert.equal(reviewTask(text), yes, text);
  }
  // Findings 1 and 2 of the review: a text that only names a review asks for none, and a negation counts only for the review.
  const mergeLine = MERGE_MAIN_LINES.after_review;
  // Older chats have the line without the proof that the test can fail.
  const formerMergeLine = mergeLine.replace('fix, show that the test fails without the fix (run it before the fix, or use a test copy), and run', 'fix, and run');
  const wrong = [
    ...['Edit no file and review the diff.', 'Without edits run review-guard on the branch.', 'Make no change and run review-guard.', 'This will be a code review of the branch.', 'You will run review-guard on the branch.',
      'Do not edit files while you run review-guard.', 'Run exactly one review-guard round on aec1234e..b39bce45.', 'Read ~/.dsh/skills/review-guard/SKILL.md first.', 'Check the final diff with the skill `review-guard`.',
      '/review-guard main..feat/x', 'Code review of feat/x', 'Goal: a strict, read-only code review.', 'You are the review-guard reviewer.', 'Son fark için tek review-guard turu yap.', 'review-guard çalıştır, bulguları yaz.'].map((text) => [text, true]),
    ...['The review-guard round reported [P2] src/a.js:3. Correct it and commit.', 'The review-guard reviewer found a P2 in src/a.js. Correct it.', 'These findings came from review-guard round 1. Correct them.',
      'review-guard turunun P2 bulgusunu düzelt.', 'The review-guard round is closed. Write the documents.', 'review-guard P2 finding: change src/a.js.', 'Correct what the code review found.', 'Do not commit, push or run a code review.',
      'You do not need to run review-guard.', 'The lead must run review-guard later.', 'After the code review, write the documents.', 'There is no code review after this.', 'review-guard çalıştırma.', 'review-guard çalıştırıldı, 2 bulgu var.',
      'Run node test/review-guard.test.mjs.', mergeLine, formerMergeLine, withTaskLines(`Write the login page.\n\n${mergeLine}`)].map((text) => [text, false]),
  ].filter(([text, yes]) => reviewTask(text) !== yes);
  assert.notEqual(formerMergeLine, mergeLine);
  assert.deepEqual(wrong.map(([text, yes]) => `${yes ? 'is a review' : 'is no review'}: ${text.slice(0, 80)}`), []);
  for (const name of ['reviewer', 'review-guard', 'damon-reviewer', 'review-lock-reviewer', 'reviewer-2', 'code-review', 'review-1', 'inceleme']) assert.equal(isReviewerRun({ info: { name }, task: 'Read the branch.' }), true, `the role ${name}`);
  for (const name of ['review-lock-docs', 'review-lock-code', 'review-lock', 'review-fixes', 'reviewer-fixes']) assert.equal(isReviewerRun({ info: { name }, task: 'Update the documents.' }), false, `the name ${name}`);
  // A subagent that corrects the finding is no review: its commit opens the merge, and its report does not lock the chat.
  for (const [name, text] of [['task', 'The review-guard round reported [P2] file.txt:1. Correct it and commit.'], ['line', `Correct file.txt.\n\n${mergeLine}`]]) {
    const { p, h } = await reviewed(`corrector-${name}`, blockingP2);
    h.start('run-fix', `corrector-${name}`);
    h.emit('session/event', { id: `corrector-${name}`, header: {} }, taskEvent(text));
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await h.end('run-fix', 'Corrected and committed.');
    await allowed(merge(h), `the ${name} of a correction`);
  }
  assert.equal(taskOf(taskEvent('<system-reminder>x')), undefined, 'a text of dsh is no task');
  assert.equal(taskOf(taskEvent('Task', 'composer-plus-rollback')), undefined, 'a message of another source is no task');
  // 35. A blocking finding counts in each form of a line, and a P3 in the same form does not block.
  for (const form of ['1. [P1] a.js:1 - x', '2) [P2] a.js:1 - x', '### [P1] a.js:1', '**[P0]** a.js:1', '[P1]: a.js:1 - x', '> [P2] a.js:1', '| [P1] | a.js:1 |']) {
    assert.equal(classifyVerdict(`${findings}\n${form}`).kind, 'blocking-findings', form);
    assert.notEqual(classifyVerdict(`${findings}\n${form.replace(/P\d/, 'P3')}`).kind, 'blocking-findings', form.replace(/P\d/, 'P3'));
  }
  // Findings 3 and 4 of the review: other forms of a level next to a valid P3 line also block. A level without a finding does not.
  const verdicts = [
    ...['F1 [P2] src/a.js:3 - x', 'P2: src/a.js:3 - x', '**P1** src/a.js:3 - x', 'Finding 1 - [P1] src/a.js:3', 'Bulgu 1: [P2] src/a.js:3', '- P1 src/a.js:3', '(P0) src/a.js:3', '| 1 | P1 | src/a.js:3 |', 'P2 - the lock loses its state',
      '[P1] No check of the token', '[P1] None of the callers reads the result', 'P0: 0, P1: 2, P2: 0', '1 P2 finding', '### [P1]\nsrc/a.js:3 - x', '### P2 findings\n\n- src/a.js:3 - x'].map((text) => [`${findings}\n${text}`, 'blocking-findings']),
    ...['### [P1]\nNone', '### [P1]\n\nYok.', '| [P1] | 0 |', '[P1] none', 'P0: 0, P1: 0, P2: 0', 'P0 0, P1 0, P2 0, P3 0', 'P0-P2: none', 'P0/P1/P2 findings: none', '### P0\n### P1\n### P2', '| P0 | P1 | P2 |\n|---|---|---|\n| 0 | 0 | 0 |',
      'P2 fixes need a test.'].flatMap((text) => [[`${text}\n${REVIEW_CLEAN}`, 'clean'], [`${text}\n${findings}`, 'findings']]),
  ].filter(([text, kind]) => classifyVerdict(text).kind !== kind);
  assert.deepEqual(verdicts.map(([text, kind]) => `${kind}: ${text}`), []);
  // A message that has only a line with the number of findings of each level is a verdict. With other text, the line can be a
  // quote, an example or a part of a negative review, so the message stays "ambiguous". An unclear line never opens the merge.
  const zero = 'P0: 0, P1: 0, P2: 0, P3: 0, P4: 0'; const minor = 'P0: 0, P1: 0, P2: 0, P3: 2, P4: 1';
  const opens = (kind) => kind === 'clean' || kind === 'findings';
  const counted = [
    ...[zero, `${zero}.`, `**${zero}**`, `- ${zero}`, `Result: ${zero}`, `Findings: ${zero}`, `Sonuç: ${zero}`, `Bulgu sayıları: ${zero}`, `İnceleme sonucu: ${zero}`, 'P0=0 P1=0 P2=0 P3=0 P4=0', 'P0: 0 | P1: 0 | P2: 0 | P3: 0 | P4: 0', '0 P0, 0 P1, 0 P2, 0 P3, 0 P4',
      '0 P0, 0 P1, 0 P2, 0 P3 and 0 P4 findings.', '[P0] 0, [P1] 0, [P2] 0, [P3] 0, [P4] 0', 'P4: 0, P3: 0, P2: 0, P1: 0, P0: 0', `\n${zero}\n\n`, `${zero}\n${zero}`].map((text) => [text, 'clean']),
    ...[minor, `${minor}.`, `Summary: ${minor}`, '0 P0, 0 P1, 0 P2, 2 P3, 1 P4', `${zero}\n${findings}`].map((text) => [text, 'findings']),
    ...['P0: 0, P1: 1, P2: 0, P3: 0, P4: 0', 'P0: 1, P1: 0, P2: 0, P3: 0, P4: 0.', '0 P0, 0 P1, 3 P2, 0 P3, 0 P4', `${zero}\n${blockingP1}`, `${zero}\nP0: 0, P1: 0, P2: 1`, `Before: P0: 0, P1: 0, P2: 1, P3: 0, P4: 0\n${zero}`].map((text) => [text, 'blocking-findings']),
    ...[`P0: 0, P1: 0, P2: 1, P3: 0, P4: 0\n${REVIEW_CLEAN}`, 'P0: 0, P1: 0, P2: 0', 'P0: 0, P1: 0, P2: 0.', 'P0: 0, P1: 0, P2: 0, P3: 0, P3: 0', 'P0: 0, P1: 0, P2: 0, P3: 0, P4: 0, P0: 0', `> ${zero}`, `Expected form: ${zero}`, `Previous round: ${zero}`,
      'P00 P10 P20 P30 P40', 'P00, P10, P20, P30, P40', `\`\`\`\n${zero}\n\`\`\``].map((text) => [text, 'ambiguous']),
    [`İnceleme tamamlanamadı: src/ yok.\n${zero}`, 'no-verdict'],
    // Review of this branch, P2-1 and P2-2: a negative, a quoted and an incomplete review next to the line.
    ...['Verdict: not ready', 'Do not merge this branch.', 'One P1 remains open: src/a.js loses data.', 'Critical: src/a.js:3 deletes user data.', 'Previous round:', 'Expected form:',
      'The review is incomplete: no access to src/.', 'I could not complete the review.', 'src/b.js was not reviewed.', 'Not reviewed: src/b.js', 'Could not read src/b.js.', 'We could not read src/b.js.', 'The review stopped after src/a.js.', 'The diff could not be read.',
      'src/b.js incelenemedi.', 'Dosyaya erişilemedi.', 'İnceleme yarıda kaldı.', 'İncelemeyi tamamlayamadım.', 'I read the diff and ran the tests.', 'review '.repeat(20000)].flatMap((text) => [zero, minor].flatMap((line) => [[`${text}\n${line}`, 'ambiguous'], [`${line}\n\n${text}`, 'ambiguous']])),
  ].filter(([text, kind]) => classifyVerdict(text).kind !== kind);
  assert.deepEqual(counted.map(([text, kind]) => `${kind}, not ${classifyVerdict(text).kind}: ${text.slice(0, 120)}`), []);
  for (const number of ['0?', '0-2', '~0', '0+', '0/1', '?', 'x', '', '0.5', '-1', '1000', 'none?']) for (const at of [0, 2, 4]) {
    const line = [0, 1, 2, 3, 4].map((level) => `P${level}: ${level === at ? number : 0}`).join(', ');
    assert.equal(opens(classifyVerdict(line).kind), false, `a doubtful number does not open the merge: ${line}`);
  }
  for (const [name, text, kind] of [['zero', zero, 'allow'], ['minor', minor, 'allow'], ['short', 'P0: 0, P1: 0, P2: 0', 'deny']]) {
    const { h } = await reviewed(`count-${name}`, text);
    assert.equal((await merge(h)).kind, kind, `the merge after only "${text}"`);
  }
  {
    const { p, h } = await reviewed('count-open', 'P0: 0, P1: 0, P2: 1, P3: 0, P4: 0');
    await denied(merge(h), NO_CHANGE, 'a count of an open P2');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(h), 'corrected after a count line');
  }
  // 36. The reader of the command fails: the answer is a refusal with the reason, not an error, also after a correction.
  {
    const { p, h } = await reviewed('reader-error');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    h.unread = new Error('reader broke');
    await denied(merge(h), /P0\/P1\/P2 findings.*The lock could not read this command \(reader broke\)/, 'an open finding');
    h.unread = undefined;
    await allowed(merge(h), 'the reader works again');
    const none = setup({ chatId: 'chat-reader-none', cwd: p.dir }); none.unread = new Error('reader broke');
    await denied(merge(none), /No reviewer subagent run is recorded/, 'no review');
  }
  // 37. The state of the repository cannot be read at the end of the review (finding 8): the finding stays open with the real
  // cause, and the lock reads the state at the next merge call. Then only a commit from after that call counts.
  {
    const p = project('unread'); const h = setup({ chatId: 'chat-unread', cwd: p.dir });
    p.git('worktree', 'add', '-q', '-b', 'other', `${p.dir}-far`); const far = realpathSync(`${p.dir}-far`);
    h.git = (cwd, args, ...rest) => { if (args[0] === 'status' && cwd === far) throw new Error('status broke'); return readGit(cwd, args, ...rest); };
    await review(h, 'run-1', blockingP2);
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await denied(merge(h), /P0\/P1\/P2 findings.*could not read the repository at the end of that review \(status broke\)/, 'the cause');
    h.git = readGit;
    await denied(merge(h), /no commit in this command changes a file after that review.*could read the repository only now/, 'the state from now');
    await denied(merge(h), /only now/, 'no commit since then');
    p.commit('feat/x', { 'file.txt': 'corrected again\n' });
    await allowed(merge(h), 'a commit after the first refusal with the state');
  }
  // An open file of another working tree that git cannot read has an unknown content. The other open files keep theirs.
  {
    const p = project('unread-file'); const h = setup({ chatId: 'chat-unread-file', cwd: p.dir });
    const far = `${p.dir}-far`; p.git('worktree', 'add', '-q', '-b', 'other', far);
    for (const file of ['a.txt', 'gone.txt', 'new.txt']) writeFileSync(join(far, file), 'reviewed\n');
    h.git = (cwd, args, ...rest) => { if (args[0] === 'hash-object') rmSync(join(far, 'gone.txt'), { force: true }); return readGit(cwd, args, ...rest); };
    await review(h, 'run-1', blockingP2);
    h.git = readGit;
    p.commit('feat/x', { 'gone.txt': 'later\n' });
    await denied(merge(h), NO_CHANGE, 'the reviewer can have seen this content');
    p.commit('feat/x', { 'a.txt': 'reviewed\n', 'new.txt': 'reviewed\n' });
    await denied(merge(h), NO_CHANGE, 'the reviewed content');
    p.commit('feat/x', { 'new.txt': 'corrected\n' });
    await allowed(merge(h), 'a correction of an open file');
  }
  // 38. The results are on disk: after a restart of dsh (a new lock with the same home), the lock decides as before.
  const NO_RECORD = /No reviewer subagent run is recorded/;
  const resultsDir = (chatId) => join(root, `home-${chatId}`, 'storages', 'dsh-composer-plus', 'review-lock-results');
  const fileOf = (chatId) => { const names = readdirSync(resultsDir(chatId)); assert.equal(names.length, 1, 'one file for one chat'); return join(resultsDir(chatId), names[0]); };
  const restart = async (h) => { const next = setup({ chatId: h.main.id, cwd: h.main.session.header.cwd }); await next.lock.ready; return next; };
  for (const [name, output] of [['clean', REVIEW_CLEAN], ['minor', findings], ['count', zero]]) {
    const { h } = await reviewed(`disk-${name}`, output);
    await allowed(merge(await restart(h)), `${name}: a review that passed counts after a restart`);
    if (process.platform !== 'win32') for (const [path, mode] of [[fileOf(h.main.id), 0o600], [resultsDir(h.main.id), 0o700]]) assert.equal(statSync(path).mode & 0o777, mode, 'only the owner reads the results');
  }
  {
    // An open finding keeps the state of the repository at the end of its review, also the open files.
    const { p, h } = await reviewed('disk-finding', blockingP2, (r) => writeFileSync(join(r.dir, 'new.txt'), 'reviewed\n'));
    await denied(merge(await restart(h)), NO_CHANGE, 'the finding is open after a restart');
    p.on('feat/x', () => { p.git('add', 'new.txt'); p.git('commit', '-qm', 'open file'); });
    await denied(merge(await restart(h)), NO_CHANGE, 'a commit of a file that the reviewer read');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    const next = await restart(h);
    await allowed(merge(next), 'corrected after the restart, without a second review');
    await review(next, 'run-2', REVIEW_CLEAN);
    assert.equal((await restart(next)).lock.reviews.get(h.main.id).size, 1, 'one result for the repository');
    assert.doesNotMatch(readFileSync(fileOf(h.main.id), 'utf8'), /actionable|const a/, 'no text of the reviewer is in the file');
  }
  for (const [name, output, reason] of [['vague', 'yapıldı', /ambiguous verdict/], ['empty', '', /no clear verdict/]]) {
    const { h } = await reviewed(`disk-${name}`, output);
    const next = await restart(h);
    await denied(merge(next), reason, `${name}: the failure stays`);
    await review(next, 'run-2', REVIEW_CLEAN);
    await denied(merge(await restart(next)), /earlier review run/, `${name}: a second round does not clear it`);
  }
  {
    // Each repository keeps its own result.
    const { p, h } = await reviewed('disk-a', blockingP1); const other = project('disk-b');
    h.start('run-b', 'disk-b-child', h.main.id, other.dir); await h.started('run-b'); await h.end('run-b', REVIEW_CLEAN);
    const next = await restart(h);
    await allowed(next.pre('bash', `git -C ${other.dir} merge feat/x`), 'the clean repository');
    await denied(merge(next), NO_CHANGE, 'the repository with the finding');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(next), 'corrected');
  }
  // A damaged, missing or changed file opens nothing. The same file without the change opens the merge.
  {
    const { h } = await reviewed('disk-damaged', REVIEW_CLEAN); const file = fileOf(h.main.id); const good = readFileSync(file, 'utf8');
    const open = await reviewed('disk-changed', blockingP2); const finding = readFileSync(fileOf(open.h.main.id), 'utf8');
    const change = (text, edit) => { const value = JSON.parse(text); edit(value); return JSON.stringify(value); };
    const asPass = change(finding, (v) => { v.id = h.main.id; v.results[0].pass = true; v.results[0].status = 'pass'; });
    for (const [name, text] of [['empty', ''], ['cut', good.slice(0, -9)], ['not JSON', 'x'], ['null', 'null'], ['no content', '{}'], ['a list', '[]'],
      ['another version', change(good, (v) => { v.version += 1; })], ['no digest', change(good, (v) => { delete v.digest; })], ['a finding as a pass', asPass],
      ['another chat id', change(good, (v) => { v.id = 'chat-x'; })], ['the repository', change(good, (v) => { v.results[0].repo = '/other'; })], ['a second result', change(good, (v) => { v.results.push(v.results[0]); })],
      ['the file of another chat', finding]]) {
      writeFileSync(file, good); await allowed(merge(await restart(h)), `the file before the change (${name})`);
      writeFileSync(file, text); const next = await restart(h);
      await denied(merge(next), NO_RECORD, name);
      assert.ok(next.warnings.some((w) => /saved results.*do not count/.test(w)), `the log names the damaged file (${name})`);
      await review(next, 'run-2', REVIEW_CLEAN);
      await allowed(merge(await restart(next)), `a new review after ${name}`);
    }
    rmSync(file); await denied(merge(await restart(h)), NO_RECORD, 'no file');
    mkdirSync(file); await denied(merge(await restart(h)), NO_RECORD, 'a folder in place of the file'); rmSync(file, { recursive: true });
    // A pass of another chat in its own file, and a copy of this pass with another name, give this chat nothing.
    writeFileSync(join(resultsDir(h.main.id), 'copy.json'), good); await denied(merge(await restart(h)), NO_RECORD, 'another file name');
    rmSync(resultsDir(h.main.id), { recursive: true }); writeFileSync(resultsDir(h.main.id), good); await denied(merge(await restart(h)), NO_RECORD, 'a file in place of the folder');
  }
  // dsh stops while a review runs: no older pass opens the merge, an older finding stays, and a new review can pass. A
  // subagent that is no review changes nothing.
  {
    const second = async (h) => { h.start('run-2', `${h.main.id}-second`); await h.started('run-2'); };
    const { h } = await reviewed('disk-running', REVIEW_CLEAN);
    await allowed(merge(await restart(h)), 'the pass');
    await second(h); const next = await restart(h);
    await denied(merge(next), NO_RECORD, 'the older pass does not count');
    await review(next, 'run-3', REVIEW_CLEAN);
    await allowed(merge(await restart(next)), 'a new review passes');
    const open = await reviewed('disk-running-open', blockingP2);
    await second(open.h); const later = await restart(open.h);
    await denied(merge(later), NO_CHANGE, 'the older finding stays');
    open.p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(later), 'corrected');
    // A quit of dsh stops the reviewer first, so the run ends as "aborted". Such a run has no result: this dsh refuses the
    // merge, and the file gets no pass and no failure from it. Without this rule, each quit locks the chat for good.
    for (const [name, output, reason] of [['silent', '', 'aborted'], ['text', REVIEW_CLEAN, 'aborted'], ['error', '', 'error']]) {
      const { h: cut } = await reviewed(`disk-stopped-${name}`, REVIEW_CLEAN);
      await second(cut); await cut.end('run-2', output, reason);
      await denied(merge(cut), /did not complete|no clear verdict/, `${name}: this dsh`);
      await review(cut, 'run-3', REVIEW_CLEAN);
      await denied(merge(cut), /earlier review run/, `${name}: this dsh, after a clean review`);
      const after = await restart(cut);
      await denied(merge(after), NO_RECORD, `${name}: no pass after a restart`);
      await review(after, 'run-4', REVIEW_CLEAN);
      await allowed(merge(await restart(after)), `${name}: a new review after the restart`);
    }
    const kept = await reviewed('disk-stopped-open', blockingP2);
    await second(kept.h); await kept.h.end('run-2', '', 'aborted');
    await denied(merge(kept.h), /no clear verdict/, 'this dsh');
    const back = await restart(kept.h);
    await denied(merge(back), NO_CHANGE, 'the finding from before the stopped review');
    kept.p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(back), 'the finding is corrected');
    const found = await reviewed('disk-stopped-found', REVIEW_CLEAN);
    await second(found.h); await found.h.end('run-2', '', 'aborted'); await review(found.h, 'run-3', blockingP2);
    await denied(merge(await restart(found.h)), NO_CHANGE, 'the finding from after the stopped review');
    // The stopped reviewer changed a file: that is a result, and it stays, also when the reviewer already wrote some text.
    // When another agent ran a tool there, the lock cannot name who changed the file: a stopped run then has no result.
    for (const [name, output] of [['silent', ''], ['text', 'I read src/a.js.']]) {
      const wrote = await reviewed(`disk-stopped-wrote-${name}`, REVIEW_CLEAN);
      await second(wrote.h); writeFileSync(join(wrote.p.dir, 'file.txt'), 'by the reviewer\n'); await wrote.h.end('run-2', output, 'aborted');
      await denied(merge(wrote.h), /changed files/, `${name}: the stopped reviewer changed a file, this dsh`);
      await denied(merge(await restart(wrote.h)), /changed files/, `${name}: the stopped reviewer changed a file`);
      const shared = await reviewed(`disk-stopped-shared-${name}`, REVIEW_CLEAN);
      await second(shared.h);
      await shared.h.tool('write', { id: 'other-root', session: { header: { cwd: shared.p.dir, origin: 'user' } } });
      writeFileSync(join(shared.p.dir, 'new.txt'), 'by another agent\n'); await shared.h.end('run-2', output, 'aborted');
      await denied(merge(shared.h), /another agent ran a write-capable tool|did not complete/, `${name}: another agent used the folder, this dsh`);
      const after = await restart(shared.h);
      await denied(merge(after), NO_RECORD, `${name}: another agent used the folder, after a restart`);
      await review(after, 'run-3', REVIEW_CLEAN);
      await allowed(merge(await restart(after)), `${name}: a new review after the restart`);
    }
  }
  {
    // A stopped review in one repository also takes the pass of the other one out of the file: one pass opens each repository.
    const { h } = await reviewed('disk-stop-a', REVIEW_CLEAN); const other = project('disk-stop-b');
    h.start('run-b', 'disk-stop-b-child', h.main.id, other.dir); await h.started('run-b'); await h.end('run-b', '', 'aborted');
    await denied((await restart(h)).pre('bash', `git -C ${other.dir} merge feat/x`), NO_RECORD, 'the repository of the stopped review');
    // The snapshot after a complete review fails, for example because dsh closes: this run has no result either.
    const p = project('disk-snapshot'); let calls = 0;
    const store = { ...snapshots, snapshot: (...args) => { calls += 1; if (calls === 2) throw new Error('the subprocess service is closed'); return snapshots.snapshot(...args); } };
    const broken = setup({ chatId: 'chat-disk-snapshot', cwd: p.dir, store });
    await review(broken, 'run-1', REVIEW_CLEAN);
    await denied(merge(broken), /snapshot failed/, 'this dsh');
    const next = await restart(broken);
    await denied(merge(next), NO_RECORD, 'after a restart');
    await review(next, 'run-2', REVIEW_CLEAN); await allowed(merge(next), 'a new review');
  }
  {
    const { h } = await reviewed('disk-worker', REVIEW_CLEAN);
    h.start('run-code', 'disk-worker-child'); await h.started('run-code');
    h.emit('session/event', { id: 'disk-worker-child', header: {} }, taskEvent('Write the login page.')); await h.lock.settle();
    await allowed(merge(await restart(h)), 'a coding subagent does not remove the pass');
  }
  // The write of a new result fails: the file keeps no older pass.
  {
    const { h } = await reviewed('disk-full', REVIEW_CLEAN); const file = fileOf(h.main.id);
    await allowed(merge(await restart(h)), 'the pass');
    mkdirSync(`${file}.${process.pid}.tmp`);
    await review(h, 'run-2', blockingP2);
    await denied(merge(h), NO_CHANGE, 'this dsh still knows the finding');
    assert.ok(h.warnings.some((w) => /could not save the review results/.test(w)), 'the log names the error');
    await denied(merge(await restart(h)), NO_RECORD, 'after a restart');
  }
  // The state that the lock could read only at the first refusal is kept too.
  {
    const p = project('disk-late'); const h = setup({ chatId: 'chat-disk-late', cwd: p.dir });
    h.git = (cwd, args, ...rest) => { if (args[0] === 'status') throw new Error('status broke'); return readGit(cwd, args, ...rest); };
    await review(h, 'run-1', blockingP2);
    const next = await restart(h);
    await denied(merge(next), /could read the repository only now/, 'the state from now');
    p.commit('feat/x', { 'file.txt': 'corrected\n' });
    await allowed(merge(await restart(next)), 'a commit after the first refusal, then a restart');
  }
  // Two dsh processes write at the same time: no old pass comes back, and no result of another chat goes away.
  const aPass = { pass: true, status: 'pass', verdict: 'clean', repo: '/r' };
  {
    const place = join(root, 'two'); const [one, two] = [reviewResults(place), reviewResults(place)];
    for (let i = 0; i < 20; i++) {
      await one.put('chat-gone', [aPass]);
      await Promise.all([one.put('chat-gone', []).then(() => one.put(`chat-one-${i}`, [aPass])), two.put(`chat-two-${i}`, [aPass])]);
      const ids = [...(await one.load()).keys()];
      assert.equal(ids.includes('chat-gone'), false, `round ${i}: the old pass stays away`);
      assert.equal(ids.length, 2 * (i + 1), `round ${i}: each other result is there`);
    }
  }
  // The store cannot read a file (root can read each file, and Windows has no such mode): its older pass does not stay, and
  // the other chats keep their results.
  if (process.platform !== 'win32' && process.getuid() !== 0) {
    const place = join(root, 'unreadable'); const store = reviewResults(place); const files = () => readdirSync(place).map((name) => join(place, name));
    for (const id of ['chat-a', 'chat-b']) await store.put(id, [aPass]);
    for (const file of files()) chmodSync(file, 0o000);
    await store.put('chat-a', []); await store.put('chat-c', [aPass]);
    for (const file of files()) chmodSync(file, 0o600);
    assert.deepEqual([...(await store.load()).keys()].sort(), ['chat-b', 'chat-c']);
  }
  // The folder holds the newest chats, by the time of their files. A change of one chat keeps the other ones, and the newest
  // one is never too large. A file that a stop of dsh left in the middle of a write is no result.
  {
    const place = join(root, 'limit'); const store = reviewResults(place); let before = new Set();
    const putAt = async (id, results, time) => { await store.put(id, results); for (const name of readdirSync(place)) if (!before.has(name)) utimesSync(join(place, name), time, time); before = new Set(readdirSync(place)); };
    for (let i = 0; i < 100; i++) await putAt(`chat-${i}`, [aPass], 1e9 + i);
    assert.equal((await store.load()).size, 100);
    await store.put('chat-0', [{ ...aPass, repo: '/other' }]); await store.put('chat-100', [aPass]); await store.put('chat-6', []);
    const chats = await store.load();
    assert.deepEqual(['chat-0', 'chat-1', 'chat-2', 'chat-6', 'chat-100'].filter((id) => chats.has(id)), ['chat-0', 'chat-2', 'chat-100'], 'the chat with the oldest file goes, and a changed chat is new');
    assert.equal(chats.size, 99, 'chat-1 is over the limit, and chat-6 has no result'); assert.equal(chats.get('chat-0')[0].repo, '/other');
    writeFileSync(join(place, 'x.json.1.tmp'), 'half'); assert.equal((await store.load()).size, 99);
    const large = { pass: false, status: 'blocking-findings', reason: 'x', repo: '/r', state: { repo: '/r', tips: [], trees: new Set(), open: new Set(['x'.repeat(9e6)]) } };
    await store.put('chat-large', [large]);
    assert.deepEqual([...(await store.load()).keys()], ['chat-large']);
    assert.deepEqual((await store.load()).get('chat-large')[0].state, large.state, 'the sets come back');
  }
  console.log('review lock checks passed');
} finally {
  await reached(Promise.allSettled(starts), 'the before snapshots end').catch(() => {});
  for (const lock of locks) await reached(lock.settle(), 'the open review runs end').catch(() => {});
  rmSync(root, { recursive: true, force: true });
}
