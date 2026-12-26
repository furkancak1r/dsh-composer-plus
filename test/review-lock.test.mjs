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
const findings = '[P2] src/x.mjs:10 - `const a = 1` - An actionable finding.';
try {
  const repo = join(root, 'repo'); mkdirSync(repo); git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'file.txt'), 'one\n'); git(repo, 'add', 'file.txt'); git(repo, 'commit', '-qm', 'init');
  const snapshots = snapshotStore({ subprocess, dir: join(root, 'rollback') });
  const quietTools = new Set(['read', 'grep', 'glob']);
  /** A fresh Host with one after_review root chat `chatId` in `cwd`. */
  const setup = ({ chatId, cwd = repo, store = snapshots, switchOnFile = true, enable = true } = {}) => {
    const events = new Map(); const routes = new Map(); const agents = new Map(); const cancelled = [];
    const ctx = { logger: { warn: () => {} },
      on: (name, fn, opts) => { const list = events.get(name) ?? []; if (opts?.prepend) list.unshift(fn); else list.push(fn); events.set(name, list); },
      connection: { fetch: { register: (r) => routes.set(r.path, r) } } };
    const host = { ctx, events, routes, agents, cancelled, emit: (name, ...args) => { for (const fn of events.get(name) ?? []) fn(...args); } };
    const main = { id: chatId, status: 'running', session: { header: { cwd, origin: 'user' },
      snapshotEvents: () => [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Merge after review.' }] } }] } };
    main.cancel = (cause) => { cancelled.push(cause); };
    agents.set(chatId, main); host.main = main;
    const home = join(root, 'home-' + chatId); mkdirSync(join(home, 'storages', 'dsh-composer-plus'), { recursive: true });
    if (switchOnFile) writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'review-lock.json'), JSON.stringify({ on: true }));
    const lock = installReviewLock(ctx, home, { snapshots: store, get: (name) => (name === 'agents' ? { get: (id) => agents.get(id) } : undefined),
      mergeKept: () => chatId !== 'chat-plain', quietTools, cwdOf: (s) => s?.header?.cwd, runGit: (c, args, signal) => runGit(subprocess, c, args, signal), ...(enable ? { on: true } : {}) });
    locks.push(lock); host.lock = lock;
    host.pre = (name, command, agent = main) => events.get('tools/pre-execute').at(-1)({ name, arguments: { command }, agent }, async () => ({ kind: 'allow' }));
    host.start = (runId, childId, dir = cwd) => {
      agents.set(childId, { id: childId, session: { header: { cwd: dir, origin: 'subagent', parentSession: chatId } } });
      host.emit('subagent/start', { runId, id: childId, parentSessionId: chatId, local: true, provider: 'in-process' });
    };
    host.end = (runId, output, stopReason = 'completed') => {
      host.emit('subagent/end', { runId, id: runId, parentSessionId: chatId, stopReason, lastAssistantMessage: output === undefined ? undefined : [{ type: 'text', text: output }] });
      return host.lock.settle();
    };
    return host;
  };
  const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));

  // 1. Clean pass: no file change and the clear no-findings sentence lets the merge run.
  {
    const h = setup({ chatId: 'chat-clean' });
    h.start('run-clean', 'child-clean'); await wait(80);
    assert.equal((await h.pre('bash', 'git merge feat/x')).kind, 'deny', 'review still running: blocked');
    await h.end('run-clean', REVIEW_CLEAN);
    assert.equal((await h.pre('bash', 'git merge feat/x')).kind, 'allow', 'clean pass allows merge');
    assert.equal(h.lock.isOn(), true);
  }
  // 2. Changed file: the reviewer edits a file during its run; merge is denied with the reason; the agent is not
  // cancelled (a cancel aborts the turn before dsh sends the deny reason to the model).
  {
    const h = setup({ chatId: 'chat-edit' });
    h.start('run-edit', 'child-edit'); await wait(80);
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
    h.start('run-nov', 'child-nov'); await wait(80);
    await h.end('run-nov', '');
    const nov = await h.pre('bash', 'git merge feat/x');
    assert.equal(nov.kind, 'deny'); assert.match(nov.reason, /no clear verdict/);
  }
  // 4. Ambiguous verdict: two conflicting forms in the reviewer output.
  {
    const h = setup({ chatId: 'chat-amb' });
    h.start('run-amb', 'child-amb'); await wait(80);
    await h.end('run-amb', `${REVIEW_CLEAN}\n${findings}`);
    const amb = await h.pre('bash', 'git merge feat/x');
    assert.equal(amb.kind, 'deny'); assert.match(amb.reason, /ambiguous verdict/);
  }
  // 5. Another agent's write-capable call during the review window: cannot verify, not "changed files".
  {
    const h = setup({ chatId: 'chat-other' });
    h.start('run-other', 'child-other'); await wait(80);
    writeFileSync(join(repo, 'file.txt'), 'changed by monkey\n');
    const monkey = { id: 'other-root', status: 'running', session: { header: { cwd: repo, origin: 'user' } } };
    for (const fn of h.events.get('tools/pre-execute')) await fn({ name: 'write', arguments: { file_path: join(repo, 'file.txt') }, agent: monkey }, async () => ({ kind: 'allow' }));
    await h.end('run-other', REVIEW_CLEAN);
    const other = await h.pre('bash', 'git merge feat/x');
    assert.equal(other.kind, 'deny'); assert.match(other.reason, /another agent ran a write-capable tool/);
    writeFileSync(join(repo, 'file.txt'), 'one\n');
  }
  // 6. Snapshot error: a broken store blocks with snapshot-error.
  {
    const h = setup({ chatId: 'chat-err', store: { snapshot: async () => { throw new Error('snapshot failed'); } } });
    h.start('run-err', 'child-err'); await wait(80); await h.end('run-err', REVIEW_CLEAN);
    const err = await h.pre('bash', 'git merge feat/x');
    assert.equal(err.kind, 'deny'); assert.match(err.reason, /snapshot failed/);
  }
  // 7. A findings verdict counts; a merge on another branch and a push of another branch are allowed; a push into main is blocked.
  {
    const h = setup({ chatId: 'chat-find' });
    h.start('run-find', 'child-find'); await wait(80);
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
    h.start('run-off', 'child-off'); await wait(80);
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
    h.start('run-failed', 'child-failed'); await wait(80);
    await h.end('run-failed', REVIEW_CLEAN, 'error');
    const failed = await h.pre('bash', 'git merge feat/x');
    assert.equal(failed.kind, 'deny'); assert.match(failed.reason, /did not complete/);
  }
  // An empty answer from dsh may end with a non-completed stop reason (no verdict): the reason is still "no clear verdict".
  {
    const h = setup({ chatId: 'chat-nov-empty' });
    h.start('run-nov-empty', 'child-nov-empty'); await wait(80);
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
    await beforeStarted;
    const ending = h.end('run-window', REVIEW_CLEAN);
    writeFileSync(join(repo, 'file.txt'), 'changed after the reviewer ended\n');
    const monkey = { id: 'other-root-2', status: 'running', session: { header: { cwd: repo, origin: 'user' } } };
    for (const fn of h.events.get('tools/pre-execute')) await fn({ name: 'write', arguments: { file_path: join(repo, 'file.txt') }, agent: monkey }, async () => ({ kind: 'allow' }));
    releaseBefore();
    await ending;
    const late = await h.pre('bash', 'git merge feat/x');
    assert.equal(late.kind, 'deny'); assert.match(late.reason, /another agent ran a write-capable tool/);
    writeFileSync(join(repo, 'file.txt'), 'one\n');
  }
  console.log('review lock checks passed');
} finally { for (const lock of locks) await lock.settle?.().catch(() => {}); rmSync(root, { recursive: true, force: true }); }
