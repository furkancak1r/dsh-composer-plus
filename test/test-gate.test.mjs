// Test gate: a merge or a push into main waits until the project's test passed on exactly the same files. Real git
// repositories in a temporary folder, a real test command (`sh check.sh`), and dsh's listener order (outermost first).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { installTestGate, projectRule, testGateSettings, TEST_GATE_PATH } from '../src/test-gate.mjs';
import { detectTestCommand, runGit, runGoalTest, shellCommands } from '../index.js';

const subprocess = {
  resolveExecutable: async (name) => execFileSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' }).trim(),
  spawn({ argv, cwd, env, stdio, signal }) {
    const child = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...env }, detached: true });
    signal?.addEventListener('abort', () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* it ended */ } }, { once: true });
    let out = ''; let err = '';
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => {}); child.stdin.end(stdio?.stdin?.data);
    return { done: new Promise((resolve) => child.on('close', (code) => resolve({ exitCode: code, signal: null }))),
      collected: { stdout: { readFrom: () => ({ text: out, lossy: false }) }, stderr: { readFrom: () => ({ text: err }) } } };
  },
};
const root = realpathSync(mkdtempSync(join(tmpdir(), 'cp-test-gate-')));
after(() => rmSync(root, { recursive: true, force: true }));
const person = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (cwd, ...a) => execFileSync('git', ['-c', 'maintenance.auto=false', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...person } }).trim();
const put = (dir, files) => { for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text); };
const commit = (dir, message, files = { [`${message}.txt`]: `${message}\n` }) => { put(dir, files); git(dir, 'add', '.'); git(dir, 'commit', '-qm', message); return git(dir, 'rev-parse', 'HEAD'); };

/** A repository with a remote, `main` in the main folder, and the branch `feat/x` with one commit in a worktree. Each
 * test run adds its folder to `runs` (outside the repository), and a file `fail` makes the test fail. */
let count = 0;
const project = ({ files = { 'package.json': JSON.stringify({ scripts: { test: 'sh check.sh' } }) }, check = 'pwd -P >> "$RUNS"; test ! -e fail' } = {}) => {
  const home = join(root, `p${++count}`); const main = join(home, 'repo'); const origin = join(home, 'origin.git'); const runs = join(home, 'runs');
  mkdirSync(main, { recursive: true });
  git(home, 'init', '-q', '--bare', '-b', 'main', origin);
  git(main, 'init', '-q', '-b', 'main');
  commit(main, 'init', { ...files, '.gitignore': '.worktrees/\nignored.log\n', 'check.sh': check.replaceAll('$RUNS', runs) });
  git(main, 'remote', 'add', 'origin', origin); git(main, 'push', '-q', '-u', 'origin', 'main');
  const feat = join(main, '.worktrees', 'feat-x');
  git(main, 'worktree', 'add', '-q', '-b', 'feat/x', feat);
  commit(feat, 'work');
  return { home, main, origin, feat, runs: () => (existsSync(runs) ? readFileSync(runs, 'utf8').trim().split('\n') : []) };
};
const DATA = new Set(['echo', 'printf', 'grep', 'git', 'gh', 'cat', 'npm', 'docker']);
const readGit = (cwd, args, signal) => runGit(subprocess, cwd, args, signal);
/** The settings file as an object that the test can read and change. */
const store = (state) => () => ({ read: async () => testGateSettings(state), change: async (f) => { const next = f(testGateSettings(state)); for (const k of Object.keys(state)) delete state[k]; return Object.assign(state, next); } });
/** A Host with the gate on. `call(command)` runs one tool call through its listeners: the decision and the note. */
const host = (p, { on = true, rule, workspaces = [], admit = true, run } = {}) => {
  const state = { on, projects: rule === undefined ? {} : { [p.main]: rule } };
  const events = new Map(); const routes = new Map();
  const ctx = { on: (name, fn, o) => { const l = events.get(name) ?? []; if (o?.prepend) l.unshift(fn); else l.push(fn); events.set(name, l); }, effect: () => {},
    get: (name) => (name === 'workspaceRegistry' ? { list: () => workspaces } : undefined),
    connection: { browserPeer: 'me', admit: () => ({ peer: admit ? 'me' : 'other' }), fetch: { register: (r) => routes.set(r.path, r) } } };
  const worktrees = async (cwd) => git(cwd, 'worktree', 'list', '--porcelain').split('\n\n').map((b, i) => ({ path: /^worktree (.*)/.exec(b)[1], main: i === 0, branch: /^branch refs\/heads\/(.*)$/m.exec(b)?.[1] }));
  const runTest = (session, dir, command, signal, ms) => runGoalTest({ subprocess }, session, dir, command, signal, ms);
  installTestGate(ctx, join(root, 'home'), { settingsStore: store(state), shellCommands, dataPrograms: DATA, detect: detectTestCommand, worktrees, runGit: readGit, cwdOf: (s) => s?.header?.cwd,
    runTest: run === undefined ? runTest : (...a) => run(runTest, ...a) });
  let id = 0;
  const call = async (command, { cwd = p.main, name = 'bash', inner = 'allow', signal, ...args } = {}) => {
    const exec = { name, callId: `c${++id}`, arguments: JSON.stringify({ command, ...args }), agent: { id: 'chat', session: { header: { cwd } } }, signal };
    const decision = await events.get('tools/pre-execute')[0](exec, async () => ({ kind: inner }));
    const done = await events.get('tools/post-execute')[0](exec, { content: [{ type: 'text', text: 'out' }] }, async () => ({ kind: 'accept' }));
    return { ...decision, note: done.content?.[0].text ?? '' };
  };
  const request = async (method, body) => {
    const r = await routes.get(TEST_GATE_PATH).fetch(new Request(`http://localhost${TEST_GATE_PATH}`, { method, headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
    return { status: r.status, body: await r.json() };
  };
  return { call, request, state };
};
const MERGE = 'git merge --no-ff feat/x -m "Merge feat/x"';

test('a merge runs the test in the worktree of the branch, and the chat shows the command and the exit code', async () => {
  const p = project(); const h = host(p);
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'allow');
  assert.deepEqual(p.runs(), [p.feat]);
  assert.match(r.note, /Test gate: `npm test` passed \(exit code 0, \d+ s\) in .*feat-x on the files that go to main\./);
  // The merge commit has the same files, so the push needs no second run.
  git(p.main, 'merge', '-q', '--no-ff', 'feat/x', '-m', 'Merge');
  const push = await h.call('git push origin main');
  assert.equal(push.kind, 'allow');
  assert.match(push.note, /passed on the same files before/);
  assert.equal(p.runs().length, 1);
});

test('a merge and a push in one call need one run', async () => {
  const p = project(); const h = host(p);
  for (const command of [`${MERGE} && git push origin main`, `cd ${p.main} && ${MERGE} 2>&1 | tail -3; git push`, `perl -e 'alarm 60; exec @ARGV' git merge feat/x && perl -e 'alarm 60; exec @ARGV' git push origin main`]) {
    const r = await h.call(command, { cwd: command.startsWith('cd') ? p.home : p.main });
    assert.equal(r.kind, 'allow', `${command}: ${r.reason}`);
    assert.match(r.note, /npm test/, command);
  }
  assert.equal(p.runs().length, 1);
});

test('a failed test denies the call with the exit code and the end of the output', async () => {
  const p = project({ check: 'echo "12 tests, 1 failed: login"; exit 3' }); const h = host(p);
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'deny');
  assert.match(r.reason, /the merge of feat\/x into main was stopped before it ran\. `npm test` failed \(exit code \d+, \d+ s\) in .*feat-x/);
  assert.match(r.reason, /12 tests, 1 failed: login/);
  assert.equal(r.note, '', 'a denied call has no note');
  // A failure is not kept: the next call runs the test again.
  put(p.feat, { 'check.sh': 'exit 0\n' }); git(p.feat, 'commit', '-qam', 'correct');
  assert.equal((await h.call(MERGE)).kind, 'allow');
});

test('a commit after the test needs a new run', async () => {
  const p = project(); const h = host(p);
  assert.equal((await h.call(MERGE)).kind, 'allow');
  commit(p.feat, 'later');
  assert.equal((await h.call(MERGE)).kind, 'allow');
  assert.equal(p.runs().length, 2);
  commit(p.feat, 'broken', { fail: 'x' });
  assert.equal((await h.call(MERGE)).kind, 'deny');
  assert.equal(p.runs().length, 3);
});

test('a project without a test command: the reason names the project and the place in Settings, and the user has two ways out', async () => {
  const p = project({ files: { 'readme.md': 'x' } }); const h = host(p);
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'deny');
  assert.ok(r.reason.includes(`The project repo (${p.main}) has no test command`), r.reason);
  assert.match(r.reason, /Settings → Composer Plus → Test gate, or chooses "Merge without a test" there\. Only the user can change this setting\./);
  // Way 1: a command.
  assert.equal((await h.request('POST', { project: p.main, rule: { command: 'sh check.sh' } })).status, 200);
  assert.equal((await h.call(MERGE)).kind, 'allow');
  assert.equal(p.runs().length, 1);
  // Way 2: no test for this project. The chat says so.
  await h.request('POST', { project: p.main, rule: { skip: true } });
  commit(p.feat, 'more');
  const free = await h.call(MERGE);
  assert.equal(free.kind, 'allow');
  assert.match(free.note, /no test ran, because the user chose "Merge without a test"/);
  assert.equal(p.runs().length, 1);
  assert.equal((await h.call('git merge "$BRANCH"')).kind, 'allow', 'a command that cannot be read passes in such a project');
});

test('the command of a project can set an environment variable, also for a worktree of the project', async () => {
  const p = project({ check: 'pwd -P >> "$RUNS"; test "$RUN_SCRIPT_TESTS" = 1' });
  assert.equal((await host(p).call(MERGE)).kind, 'deny', 'the detected command does not set it');
  const h = host(p, { rule: { command: 'RUN_SCRIPT_TESTS=1 npm test' } });
  const r = await h.call(`git -C ${p.main} merge feat/x`, { cwd: p.feat });
  assert.equal(r.kind, 'allow', r.reason);
  assert.match(r.note, /`RUN_SCRIPT_TESTS=1 npm test` passed/);
  // Another command is another test: the old pass does not count for it.
  h.state.projects[p.main] = { command: 'RUN_SCRIPT_TESTS=1 sh check.sh' };
  assert.equal((await h.call(MERGE)).kind, 'allow');
  assert.equal(p.runs().length, 3);
});

test('a test over the time limit is stopped, and the reason names the limit and its place', async () => {
  const p = project({ check: 'echo started; sleep 30' });
  const h = host(p, { rule: { minutes: 7 }, run: (runTest, session, dir, command, signal, ms) => { assert.equal(ms, 7 * 60000); return runTest(session, dir, command, signal, 700); } });
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'deny');
  assert.match(r.reason, /`npm test` did not end in 7 min in .*feat-x, so it was stopped\. The user can change the time limit of this project in Settings → Composer Plus → Test gate\./);
  assert.match(r.reason, /started/, 'the end of the output');
  const plain = host(p, { run: async (_t, _s, _d, _c, _signal, ms) => { assert.equal(ms, 30 * 60000); return { ok: false, code: null, tail: 'bash was not found' }; } });
  assert.match((await plain.call(MERGE)).reason, /gave no exit code in .*: bash was not found/);
});

test('a stopped chat stops the test, and another chat that waits for the same test runs its own', async () => {
  const p = project({ check: 'sleep 1' }); const h = host(p); const first = new AbortController();
  const one = h.call(MERGE, { signal: first.signal }); const two = h.call(MERGE);
  setTimeout(() => first.abort(), 400);
  assert.equal((await one).kind, 'cancel');
  assert.equal((await two).kind, 'allow');
});

test('a push from a detached worktree (HEAD:main) needs a pass for its files', async () => {
  const p = project(); const h = host(p); const at = join(p.main, '.worktrees', 'main-merge');
  commit(p.main, 'other'); git(p.main, 'push', '-q'); // main moved on, so the merge makes new files
  git(p.main, 'worktree', 'add', '-q', '--detach', at, 'origin/main');
  git(at, 'merge', '-q', 'feat/x', '-m', 'Merge');
  const r = await h.call('git push origin HEAD:main', { cwd: at });
  assert.equal(r.kind, 'allow', r.reason);
  assert.deepEqual(p.runs(), [at]);
  commit(at, 'fail', { fail: 'x' });
  for (const command of ['git push origin HEAD:main', 'git push origin HEAD:refs/heads/main', `git push origin ${git(at, 'rev-parse', 'HEAD')}:main`, 'git push origin +HEAD:main', 'git push origin feat/x HEAD:main']) assert.equal((await h.call(command, { cwd: at })).kind, 'deny', command);
  assert.equal((await h.call(`git -C .worktrees/main-merge push origin HEAD:main`)).kind, 'deny');
  assert.equal((await h.call('git push origin HEAD:main', { workdir: '.worktrees/main-merge' })).kind, 'deny', 'the folder of the call');
});

test('a commit, a reset or a rebase on main is found at the push', async () => {
  const p = project(); const h = host(p);
  commit(p.main, 'direct', { fail: 'x' });
  for (const command of ['git push', 'git push origin', 'git push origin main', 'git push -u origin main', 'git push --all', 'git push origin HEAD', 'git push --force origin main', 'timeout 60 git push', 'if git push; then echo ok; fi', "bash -c 'git push origin main'", 'git push origin refs/heads/main:refs/heads/main', 'git push origin :']) {
    const r = await h.call(command);
    assert.equal(r.kind, 'deny', command); assert.match(r.reason, /the push into main was stopped.*failed/s, command);
  }
  for (const command of ['git push --dry-run', 'git push -n origin main', 'git push origin feat/x', 'git push origin main:backup', 'git push --tags', 'echo git push origin main', 'grep -rn "git push" .']) assert.equal((await h.call(command)).kind, 'allow', command);
});

test('a command that the gate cannot read is denied, and the reason names the form that works', async () => {
  const p = project(); const h = host(p); git(p.feat, 'push', '-q', 'origin', 'feat/x');
  for (const [command, why] of [
    ['B=feat/x; git merge "$B"', /cannot read the branch name/], ['git merge $(git branch --show-current)', /cannot read the branch name/],
    ['git merge -', /cannot read the branch name/], ['git push origin "$B"', /cannot read the branch name/], ['git push origin HEAD:$T', /cannot read the branch name/],
    ['cd "$D" && git push', /cannot read the folder/], ['git -C "$D" merge feat/x', /cannot read the folder/], ['git checkout "$B" && git push', /cannot read the folder or the branch/],
    ['git commit -am x && git push', /in its own call/], ['git cherry-pick feat/x; git push origin main', /in its own call/], ['npm run release && git push', /in its own call/],
    ['git fetch && git merge origin/feat/x', /git fetch in its own call first/], ['git pull origin feat/x', /git fetch in its own call first/], ['git fetch . feat/x:main', /git fetch in its own call first/],
    ['git merge feat/x feat/y', /one branch at a time/], ['gh pr merge 12 --squash', /merge that GitHub makes/], ['gh -R a/b pr merge 12', /merge that GitHub makes/],
    ['gh api -X PUT repos/a/b/pulls/12/merge', /merge that GitHub makes/], ['git $SUB feat/x', /cannot read this git command/],
  ]) {
    const r = await h.call(command);
    assert.equal(r.kind, 'deny', command); assert.match(r.reason, why, command); assert.match(r.reason, /Do not merge or push in another way/, command);
  }
  assert.deepEqual(p.runs(), []);
});

test('what brings nothing new to main passes without a test', async () => {
  const p = project(); const h = host(p); const other = join(p.home, 'other');
  git(p.home, 'clone', '-q', p.origin, other); commit(other, 'remote'); git(other, 'push', '-q'); git(p.main, 'fetch', '-q');
  for (const command of ['git merge origin/main', 'git merge --ff-only origin/main', 'git pull', 'git pull --ff-only origin main', 'git fetch && git merge origin/main', 'git fetch origin main:main', 'git merge --abort',
    'git status', 'git log main..feat/x', 'git push origin --delete feat/x', 'git push origin :feat/x', 'gh pr view 12', 'gh pr list', 'gh run watch 5', 'git merge no-such-branch', 'git merge main', 'npm test']) {
    const r = await h.call(command); assert.equal(r.kind, 'allow', `${command}: ${r.reason}`);
  }
  assert.equal((await h.call('git merge main', { cwd: p.feat })).kind, 'allow', 'main into a branch');
  assert.equal((await h.call('git push -u origin feat/x', { cwd: p.feat })).kind, 'allow', 'a push of a branch');
  assert.equal((await h.call('git push', { cwd: p.feat })).kind, 'allow');
  assert.equal((await h.call('git push', { cwd: p.home })).kind, 'allow', 'no repository');
  assert.deepEqual(p.runs(), []);
});

test('a branch without the newest main must take main first', async () => {
  const p = project(); const h = host(p); commit(p.main, 'other');
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'deny');
  assert.match(r.reason, /main has commits that feat\/x does not have.*Merge main into feat\/x first/);
  assert.deepEqual(p.runs(), []);
  git(p.feat, 'merge', '-q', 'main', '-m', 'main');
  assert.equal((await h.call(MERGE)).kind, 'allow');
});

test('the test runs only on the files that go to main', async () => {
  const p = project(); const h = host(p);
  put(p.feat, { 'new.txt': 'x' });
  const open = await h.call(MERGE);
  assert.equal(open.kind, 'deny'); assert.match(open.reason, /feat-x has changes that no commit has: new\.txt\. Commit or ignore them/);
  rmSync(join(p.feat, 'new.txt')); put(p.feat, { 'ignored.log': 'x' });
  assert.equal((await h.call(MERGE)).kind, 'allow', 'an ignored file does not count');
  // A branch that no working tree has.
  const main = project(); const g = host(main); git(main.main, 'worktree', 'remove', '--force', main.feat);
  const none = await g.call(MERGE);
  assert.equal(none.kind, 'deny'); assert.match(none.reason, /No working tree has the files of commit \w{8}.*git worktree add --detach \.worktrees\/test-gate-/);
  git(main.main, 'worktree', 'add', '-q', '--detach', '.worktrees/test-gate-1', 'feat/x');
  assert.equal((await g.call(MERGE)).kind, 'allow', 'the command of the reason works');
});

test('a change of the files or of the branch while the test runs does not count as tested', async () => {
  const p = project();
  const edits = host(p, { run: async (runTest, ...a) => { const r = await runTest(...a); put(p.feat, { 'work.txt': 'changed\n' }); return r; } });
  const r = await edits.call(MERGE);
  assert.equal(r.kind, 'deny'); assert.match(r.reason, /passed, but the files in .*feat-x changed while it ran: work\.txt/);
  git(p.feat, 'checkout', '-q', '.');
  // The branch moves to a failing commit after the run in another folder: the names are read again.
  const at = join(p.main, '.worktrees', 'copy'); git(p.main, 'worktree', 'add', '-q', '--detach', at, 'feat/x');
  let runs = 0;
  const moves = host(p, { run: async (runTest, session, dir, ...a) => { const out = await runTest(session, dir, ...a); if (++runs === 1) { git(p.feat, 'checkout', '-q', '--detach'); commit(at, 'bad', { fail: 'x' }); git(p.main, 'branch', '-f', 'feat/x', git(at, 'rev-parse', 'HEAD')); git(at, 'checkout', '-q', 'HEAD~1'); git(at, 'checkout', '-q', 'feat/x'); } return out; } });
  const moved = await moves.call(MERGE);
  assert.equal(moved.kind, 'deny'); assert.match(moved.reason, /failed/); assert.equal(runs, 2);
});

test('switched off, a denied call and other tools: the gate does nothing', async () => {
  const p = project({ check: 'exit 1' });
  assert.equal((await host(p, { on: false }).call(MERGE)).kind, 'allow');
  const h = host(p);
  for (const inner of ['deny', 'cancel']) assert.equal((await h.call(MERGE, { inner })).kind, inner);
  assert.equal((await h.call(MERGE, { name: 'read' })).kind, 'allow');
  assert.equal((await h.call(MERGE, { inner: 'ask' })).kind, 'deny', 'a call that would ask the user first gets the test');
  assert.equal((await h.call(MERGE, { name: 'pwsh' })).kind, 'deny');
  assert.deepEqual(p.runs(), []);
});

test('a cd in a subshell, in bash -c and in a substitution', async () => {
  const p = project({ check: 'pwd -P >> "$RUNS"; exit 1' }); const h = host(p);
  for (const command of [`(cd ${p.feat} && npm test); git merge feat/x`, `(cd ${p.main} && git merge feat/x)`, `bash -c 'cd ${p.main} && git merge feat/x'`, `X=$(cd ${p.feat} && pwd); git merge feat/x`,
    `cd ${p.feat} && git checkout --detach; cd ${p.main}; git merge feat/x`, `pushd ${p.main}; git merge feat/x`, 'cd /no/such/folder; git merge feat/x']) {
    assert.equal((await h.call(command)).kind, 'deny', command);
  }
  const branch = `cd ${p.main} && git checkout -b try && git merge feat/x`;
  assert.equal((await h.call(branch)).kind, 'allow', 'a merge into a new branch');
  assert.equal((await h.call(`git checkout feat/x -- work.txt; git merge feat/x`)).kind, 'deny', 'a restored file is no checkout');
  assert.equal((await h.call(`git checkout main && git merge feat/x`, { cwd: p.feat })).kind, 'deny');
});

test('settings: a damaged file is off, a rule is checked, and only the desktop window can change it', async () => {
  assert.deepEqual(testGateSettings(undefined), { on: false, projects: {} });
  assert.deepEqual(testGateSettings({ on: 'yes', projects: { '/a': { minutes: 0 }, '/b': { command: ' x ' }, '/c': 3 } }), { on: false, projects: { '/b': { command: 'x' } } });
  assert.deepEqual(projectRule({ command: '', minutes: null, skip: false }), {});
  for (const bad of [{ command: 'x'.repeat(2001) }, { command: 'a\0b' }, { minutes: 241 }, { minutes: 1.5 }, { skip: 1 }, [], null, 'x']) assert.equal(projectRule(bad), undefined);
  const p = project(); const outside = join(p.home, 'plain'); mkdirSync(outside);
  const h = host(p, { on: false, workspaces: [{ id: '1', path: p.main, title: 'Shop' }, { id: '2', path: p.feat, title: 'Shop branch' }, { id: '3', path: outside, title: 'Notes' }] });
  assert.deepEqual((await h.request('GET')).body, { on: false });
  assert.deepEqual((await h.request('POST', { on: true })).body, { on: true, minutes: 30, projects: [{ path: p.main, title: 'Shop', detected: 'npm test' }] });
  assert.deepEqual((await h.request('POST', { project: p.main, rule: { command: 'RUN=1 npm test', minutes: 45 } })).body.projects, [{ path: p.main, title: 'Shop', detected: 'npm test', command: 'RUN=1 npm test', minutes: 45 }]);
  assert.deepEqual((await h.request('POST', { project: p.main, rule: {} })).body.projects, [{ path: p.main, title: 'Shop', detected: 'npm test' }], 'an empty rule is removed');
  assert.deepEqual(h.state.projects, {});
  for (const bad of [{ on: 1 }, { on: true, project: p.main }, { project: 'relative', rule: {} }, { project: p.main, rule: { minutes: 0 } }, { project: p.main }, [], {}]) assert.equal((await h.request('POST', bad)).status, 400, JSON.stringify(bad));
  const stranger = host(p, { admit: false });
  assert.equal((await stranger.request('GET')).status, 403);
  assert.equal((await stranger.request('POST', { on: false })).status, 403);
  assert.equal(stranger.state.on, true);
  // A project that dsh does not list shows after the gate met it.
  const met = host(p); assert.deepEqual((await met.request('GET')).body.projects, []);
  await met.call(MERGE);
  assert.deepEqual((await met.request('GET')).body.projects.map((x) => x.path), [p.main]);
});
