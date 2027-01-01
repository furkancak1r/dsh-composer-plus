// Test gate: a merge or a push into main waits until the project's test passed on exactly the same files. Real git
// repositories in a temporary folder, a real test command (`sh check.sh`), and dsh's listener order (outermost first).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { evaluateGithubRuns, installTestGate, parseGithubRepo } from '../src/test-gate.mjs';
import { checkGithubCi, detectTestCommand, runGit, runGoalTest, shellCommands } from '../index.js';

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
/** A Host with the mandatory built-in gate (always on, no Settings switch or skip bypass). `call(command)` runs one tool
 * call through its listeners, as dsh does: the decision, then `meanwhile` (the time of an approval), then the run. */
const host = (p, { run, recheck, checkCi } = {}) => {
  const events = new Map();
  const ctx = { on: (name, fn, o) => { const l = events.get(name) ?? []; if (o?.prepend) l.unshift(fn); else l.push(fn); events.set(name, l); }, effect: () => {} };
  const worktrees = async (cwd) => git(cwd, 'worktree', 'list', '--porcelain').split('\n\n').map((b, i) => ({ path: /^worktree (.*)/.exec(b)[1], main: i === 0, branch: /^branch refs\/heads\/(.*)$/m.exec(b)?.[1] }));
  const runTest = (session, dir, command, signal, ms) => runGoalTest({ subprocess }, session, dir, command, signal, ms);
  const { running } = installTestGate(ctx, join(root, 'home'), { recheck, checkCi, shellCommands, dataPrograms: DATA, detect: detectTestCommand, worktrees, runGit: readGit, cwdOf: (s) => s?.header?.cwd,
    runTest: run === undefined ? runTest : (...a) => run(runTest, ...a) });
  let waits = 0; // how many times a chat found that the same test runs already
  const get = running.get.bind(running); running.get = (key) => { const busy = get(key); if (busy !== undefined) waits += 1; return busy; };
  let id = 0;
  const call = async (command, { cwd = p.main, name = 'bash', inner = 'allow', signal, meanwhile, ...args } = {}) => {
    const exec = { name, callId: `c${++id}`, arguments: JSON.stringify({ command, ...args }), agent: { id: 'chat', session: { header: { cwd } } }, signal };
    const decision = await events.get('tools/pre-execute')[0](exec, async () => ({ kind: inner }));
    meanwhile?.();
    let ran = false; let result = { content: [{ type: 'text', text: 'out' }] };
    if (decision.kind === 'allow' || decision.kind === 'ask') result = await events.get('tools/execute')[0](exec, async () => { ran = true; return result; });
    const done = await events.get('tools/post-execute')[0](exec, result, async () => ({ kind: 'accept' }));
    return { ...decision, ran, result, note: done.content?.[0].text ?? '' };
  };
  return { call, waits: () => waits };
};
/** Waits for an event, never for a fixed time. Past the limit the test fails and names what did not happen. */
const until = async (ready, what) => { const end = Date.now() + 60000; while (!ready()) { assert.ok(Date.now() < end, `not reached in 60 s: ${what}`); await new Promise((r) => setTimeout(r, 10)); } };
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

test('a clean repository with neither a local test command nor GitHub workflows passes with a note', async () => {
  const p = project({ files: { 'readme.md': 'x' } }); const h = host(p);
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'allow', r.reason);
  assert.match(r.note, /no local test command or GitHub Actions workflow was found/);
  // Unreadable commands are still denied (no skip bypass exists).
  assert.equal((await h.call('git merge "$BRANCH"')).kind, 'deny');
});

test('a test over the 30 minute time limit is stopped cleanly', async () => {
  const p = project({ check: 'echo started; sleep 30' });
  // A short limit in place of the 30 minutes. On a computer with a high load npm can need more time to start the command.
  const h = host(p, { run: async (runTest, session, dir, command, signal, ms) => {
    assert.equal(ms, 30 * 60000);
    for (let limit = 700; ; limit *= 2) { const r = await runTest(session, dir, command, signal, limit); if (/started/.test(r.tail) || limit > 15000) return r; }
  } });
  const r = await h.call(MERGE);
  assert.equal(r.kind, 'deny');
  assert.match(r.reason, /`npm test` did not end in 30 min in .*feat-x, so it was stopped\./);
  assert.match(r.reason, /started/, 'the end of the output');
  const plain = host(p, { run: async (_t, _s, _d, _c, _signal, ms) => { assert.equal(ms, 30 * 60000); return { ok: false, code: null, tail: 'bash was not found' }; } });
  assert.match((await plain.call(MERGE)).reason, /gave no exit code in .*: bash was not found/);
});

test('a stopped chat stops the test, and another chat that waits for the same test runs its own', async () => {
  // The stop comes when the test command runs and the second chat waits for it. After a fixed time, the gate can still read
  // git: a git that the stop ends gives no answer, so the gate answers "deny" and no test started (seen with a high load).
  // The loop has a limit, and "go" always comes: a failed assertion must not leave a shell that runs without an end.
  const p = project({ check: 'pwd -P >> "$RUNS"; i=0; while [ ! -e "$RUNS.go" ]; do i=$((i+1)); [ $i -le 1200 ] || exit 1; sleep 0.05; done' }); const h = host(p); const first = new AbortController();
  const go = () => writeFileSync(join(p.home, 'runs.go'), '');
  try {
    const one = h.call(MERGE, { signal: first.signal });
    await until(() => p.runs().length === 1, 'the test of the first chat runs');
    const two = h.call(MERGE);
    await until(() => h.waits() === 1, 'the second chat waits for this test');
    first.abort();
    const stopped = await one; // the test cannot end by itself before "go"
    assert.equal(stopped.kind, 'cancel'); assert.equal(stopped.ran, false, 'the merge did not run');
    go();
    assert.equal((await two).kind, 'allow'); assert.equal(p.runs().length, 2, 'its own test');
  } finally { go(); }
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

test('a denied call and other tools: the gate does nothing, and mandatory enforcement runs on ask and pwsh', async () => {
  const p = project({ check: 'exit 1' });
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

// Each of these commands put untested files on main past an earlier version of the gate (review, 2026-12-30). The test of
// the project fails, so each one must be denied: after the test, or because the gate cannot read the command.
test('no other form of a merge or a push passes the gate', async () => {
  const p = project({ check: 'exit 1' }); const h = host(p); const { main, feat } = p;
  git(main, 'branch', 'spare', 'main'); git(main, 'branch', 'feat/main', 'feat/x');
  const denied = async (commands, options) => { for (const command of commands) assert.equal((await h.call(command, options)).kind, 'deny', command); };
  await denied([
    // git or its words in a variable, also as a stored text.
    `G="git -C ${main}"; $G merge feat/x && $G push origin main`, 'CMD="git merge feat/x"; $CMD', 'GIT=git; $GIT push origin feat/x:main', 'for c in "git merge feat/x"; do $c; done', '"$(which git)" merge feat/x',
    // A new or a moved main in each form that git takes.
    'git checkout -Bmain feat/x && git push origin main', 'git checkout -qB main feat/x && git push origin main', 'git switch -Cmain feat/x && git push origin main', 'git switch --force-c main feat/x && git push origin main',
    'git switch -c x --detach; git branch -v -f main feat/x && git push origin main', 'git update-ref refs/heads/main feat/x && git push origin main', 'git tag -f main feat/x && git push origin main',
    // More than one ref, shortened options, another name of main, a URL.
    'git push origin {main,feat/x}', "git push origin 'refs/*:refs/*'", 'git push origin feat/x:{main,b}', 'git push origin feat/x:heads/main', 'git push origin feat/x:refs/heads/main', `git push ${p.origin} feat/x:main`, `git push file://${p.origin} feat/x:main`,
    // A shell that reads its commands from somewhere else, and shells in shells.
    "echo 'git push origin feat/x:main' | bash", "printf 'git merge feat/x' | sh -s", 'bash <<< "git push origin feat/x:main"', "bash <<'EOF'\ngit push origin feat/x:main\nEOF", 'bash < <(echo git push origin feat/x:main)',
    "bash -c \"bash -c \\\"bash -c 'eval git push origin feat/x:main'\\\"\"", 'echo feat/x | xargs git merge', 'eval "git merge feat/x"',
    // Another folder or repository than the one that the text shows.
    `cd ${main} || cd ${feat}; git merge feat/x`, `f(){ git merge feat/x; }; cd ${main}; f`, `function f { git merge feat/x; }; cd ${main}; f`, `pushd ${main}; pushd ${feat}; popd; git merge feat/x`,
    `export GIT_DIR=${main}/.git GIT_WORK_TREE=${main}; git merge feat/x`, `GIT_DIR=${main}/.git git merge feat/x`, `git --git-dir=${main}/.git --work-tree=${main} merge feat/x`, `git -C ${main} -C . merge feat/x`, `git -C ${p.home} -C repo merge feat/x`,
    `ln -s ${main} ${p.home}/link && cd ${p.home}/link && git merge feat/x`, `cp -R ${main} ${p.home}/copy && git -C ${p.home}/copy push origin feat/x:main`, `HOME=${p.home} git push origin feat/x:main`,
    // A changed name of the remote main would hide that a commit is new.
    'git fetch . +feat/x:refs/remotes/origin/main && git push origin feat/x:main', 'git update-ref refs/remotes/origin/main feat/x; git push origin feat/x:main',
  ], { cwd: main });
  await denied([`cd ${main} || cd ${feat}; git merge feat/x`, `cd ${main} && git merge feat/x`, `cd ${feat}/../.. && git merge feat/x`, `env -C ${main} git merge feat/x`], { cwd: feat });
  await denied([`cd ${main}; git merge feat/x`], { cwd: '/' });
  await denied(["& 'C:\\Program Files\\Git\\cmd\\git.exe' push origin feat/x:main", '$g = "git"; & $g push origin feat/x:main', 'git push origin feat/x:main; if ($LASTEXITCODE -eq 0) { "ok" }', `Push-Location ${feat}; Pop-Location; git merge feat/x`, "iex 'git merge feat/x'", "'git merge feat/x' | iex"], { name: 'pwsh' });
  // Two projects in one call: both projects are gated, with no skip escape hatch.
  const other = project({ files: { 'readme.md': 'docs' } });
  for (const command of [`git -C ${other.main} merge "$X"; git -C ${main} merge feat/x`, `git -C ${other.main} merge feat/x; git -C ${main} merge feat/x`, `D=${main}; cd "$D" && git push origin feat/x:main`, 'gh -R a/b pr merge 5']) assert.equal((await h.call(command, { cwd: other.main })).kind, 'deny', command);
  assert.equal((await h.call(`git merge "$X"`, { cwd: other.main })).kind, 'deny');
  // Shortened options that also push main, when main has a commit that its remote does not have.
  const short = ['git push --al origin', 'git push --mirro origin', 'git push --bra'];
  for (const command of short) assert.equal((await h.call(command)).kind, 'allow', `${command}: nothing new on main`);
  commit(main, 'direct');
  await denied(short);
});

test('main of another remote is a branch like each other one', async () => {
  const p = project({ check: 'exit 1' }); const h = host(p); const fork = join(p.home, 'fork.git');
  git(p.home, 'init', '-q', '--bare', '-b', 'main', fork); git(p.main, 'remote', 'add', 'fork', fork); git(p.feat, 'push', '-q', 'fork', 'feat/x:main'); git(p.main, 'fetch', '-q', 'fork');
  for (const command of ['git merge fork/main', 'git merge remotes/fork/main', 'git pull fork main', 'git push origin fork/main:main', 'git push origin feat/x:main']) assert.equal((await h.call(command)).kind, 'deny', command);
  assert.equal((await h.call('git push fork feat/x:main')).kind, 'allow', 'that main has these files already');
});

test('the names are read again right before the command runs', async () => {
  const p = project(); const h = host(p);
  const kept = await h.call(MERGE, { inner: 'ask' });
  assert.equal(kept.kind, 'ask'); assert.equal(kept.ran, true); assert.match(kept.note, /`npm test` passed/);
  // The branch gets a commit while the user reads the approval.
  const late = await h.call(MERGE, { inner: 'ask', meanwhile: () => commit(p.feat, 'late') });
  assert.equal(late.kind, 'ask'); assert.equal(late.ran, false, 'the merge did not run');
  assert.equal(late.result.isError, true); assert.match(late.result.error.message, /The commits that it names changed after the gate read them\. Run it again/); assert.equal(late.result.content[0].text, `Error: ${late.result.error.message}`);
  assert.equal(p.runs().length, 1, 'no test runs in the time of the command');
  // An earlier call of the same message can do that too. A command without a merge is not stopped.
  assert.equal((await h.call('git push origin feat/x:main', { meanwhile: () => commit(p.feat, 'later') })).ran, false);
  assert.equal((await h.call('git status', { meanwhile: () => commit(p.feat, 'last') })).ran, true);
});

test('Review lock answers again after a test ran', async () => {
  const p = project(); let asked = 0; let locked = false;
  const h = host(p, { recheck: async (exec) => { asked += 1; assert.equal(exec.name, 'bash'); return locked ? { kind: 'deny', reason: 'review lock' } : undefined; }, run: async (runTest, ...a) => { const r = await runTest(...a); locked = true; return r; } });
  const r = await h.call(MERGE);
  assert.deepEqual([r.kind, r.reason, asked, r.note], ['deny', 'review lock', 1, '']);
  assert.equal((await h.call(MERGE)).kind, 'allow', 'no test ran, so the answer that Review lock gave for this call counts'); assert.equal(asked, 1);
});

test('two chats share a pass only, and a stopped chat does not wait for the test of the other one', async () => {
  const p = project(); let runs = 0; let end;
  const held = new Promise((r) => { end = r; }); // the test of the first chat ends only when this test says so
  const h = host(p, { run: async (runTest, ...a) => { runs += 1; if (runs > 1) return runTest(...a); await held; return { ok: false, code: 1, tail: 'read-only sandbox' }; } });
  const one = h.call(MERGE); await until(() => runs === 1, 'the test of the first chat runs');
  const stop = new AbortController(); const two = h.call(MERGE); const three = h.call(MERGE, { signal: stop.signal });
  await until(() => h.waits() === 2, 'both other chats wait for this test');
  stop.abort();
  const answer = await Promise.race([three, new Promise((r) => setTimeout(r, 20000, 'no answer before the test of the other chat ended').unref())]);
  assert.equal(answer.kind, 'cancel', String(answer)); end();
  assert.equal((await one).kind, 'deny'); assert.equal((await two).kind, 'allow'); assert.equal(runs, 2);
});

test('a file that git does not compare, and a file that the test makes', async () => {
  for (const mark of ['--skip-worktree', '--assume-unchanged']) {
    const p = project(); const h = host(p); git(p.feat, 'update-index', mark, 'work.txt'); put(p.feat, { 'work.txt': 'other text\n' });
    const r = await h.call(MERGE); assert.equal(r.kind, 'deny', mark); assert.match(r.reason, /work\.txt \(marked skip-worktree or assume-unchanged\)/);
  }
  const p = project({ check: 'pwd -P >> "$RUNS"; echo x > made-by-test.txt' });
  const r = await host(p).call(MERGE); assert.equal(r.kind, 'allow'); assert.match(r.note, /These files are new since the test started, and no commit has them: made-by-test\.txt\./);
});

test('commands that are near a merge or a push, and that put nothing untested on main', async () => {
  const p = project({ check: 'exit 1' }); const h = host(p); const { main, feat } = p;
  mkdirSync(join(main, 'app', '[id]'), { recursive: true }); git(main, 'branch', 'feat/main', 'feat/x'); git(main, 'branch', 'backup/master', 'feat/x');
  for (const command of ['git checkout -qb try && git merge feat/x', 'git switch -c try && git merge feat/x', 'git push origin feat/main', 'git push origin backup/master', 'git push origin feat/x:backup/main', 'git push origin feat/$NAME', 'gh api repos/a/b/pulls/12/merge',
    "gh api repos/a/b/issues -f title=x -f body='see repos/a/b/pulls/12/merge'", "gh issue create -b 'git push origin main'", 'git commit -m "Merge and push later"', `git -C ${feat} commit -qm "push main"`, 'npm test && git status', 'ls | bash -c "cat"', 'echo "$X" | grep merge',
    `cd ${feat} && git merge main && git push`, `cd "app/[id]" && git push`, 'git log --merges main | head -3', 'git stash push -m x', '$EDITOR notes.txt']) {
    const r = await h.call(command); assert.equal(r.kind, 'allow', `${command}: ${r.reason}`); assert.ok(r.ran, command);
  }
  for (const command of ['git push origin feat/x; if ($LASTEXITCODE -eq 0) { "pushed" }', '$b = git branch --show-current; git push origin feat/x']) { const r = await h.call(command, { name: 'pwsh' }); assert.equal(r.kind, 'allow', `${command}: ${r.reason}`); }
  // The usual merge with a wrapper needs the test, and it is read.
  const ok = project(); const g = host(ok);
  for (const command of ["perl -e 'alarm 300; exec @ARGV' bash -c 'git merge feat/x'", "timeout 30 bash -c 'git merge feat/x && git push origin main'", "env A=1 bash -c 'git merge feat/x'", 'git merge feat/x && git branch -d feat/x && git push origin main', 'set -e\ngit fetch origin\ngit merge --no-ff feat/x\ngit push origin main']) {
    const r = await g.call(command); assert.equal(r.kind, 'allow', `${command}: ${r.reason}`); assert.match(r.note, /npm test/, command);
  }
  assert.equal(ok.runs().length, 1);
  const pwsh = await g.call('git merge feat/x; if ($LASTEXITCODE -eq 0) { git push origin main }', { name: 'pwsh' }); assert.equal(pwsh.kind, 'allow', pwsh.reason);
});

test('Phase 3A: universal detectTestCommand recognizes .NET (.sln/.csproj) and Swift (Package.swift) safely', async () => {
  const { symlinkSync } = await import('node:fs');
  const dirDotnetSln = join(root, 'detect-sln'); mkdirSync(dirDotnetSln); writeFileSync(join(dirDotnetSln, 'App.sln'), '');
  assert.equal(await detectTestCommand(dirDotnetSln), 'dotnet test');
  const dirCsproj = join(root, 'detect-csproj'); mkdirSync(dirCsproj); writeFileSync(join(dirCsproj, 'Api.csproj'), '<Project/>');
  assert.equal(await detectTestCommand(dirCsproj), 'dotnet test');
  const dirSwift = join(root, 'detect-swift'); mkdirSync(dirSwift); writeFileSync(join(dirSwift, 'Package.swift'), '// swift-tools-version:5.9\n');
  assert.equal(await detectTestCommand(dirSwift), 'swift test');
  // Symlink escaping the folder must be ignored (AGENTS.md Rule 6).
  const outsideFile = join(root, 'outside.csproj'); writeFileSync(outsideFile, '<Project/>');
  const dirEscape = join(root, 'detect-escape'); mkdirSync(dirEscape); symlinkSync(outsideFile, join(dirEscape, 'Bad.csproj'));
  assert.equal(await detectTestCommand(dirEscape), undefined);
  // FIFO named like a .csproj must not hang and must not match (AGENTS.md Rule 6).
  if (process.platform !== 'win32') {
    const dirFifo = join(root, 'detect-fifo'); mkdirSync(dirFifo);
    const fifo = join(dirFifo, 'Hang.csproj');
    execFileSync('mkfifo', [fifo]);
    const { open } = await import('node:fs/promises');
    const unhang = setTimeout(() => { open(fifo, 'w').then((h) => h.close()).catch(() => {}); }, 2000);
    try { assert.equal(await detectTestCommand(dirFifo), undefined, 'FIFO ignored without hanging'); }
    finally { clearTimeout(unhang); }
  }
});

test('universal GitHub CI proof: parseGithubRepo, evaluateGithubRuns, and checkGithubCi fail closed', async () => {
  assert.equal(parseGithubRepo('https://github.com/acme/app.git'), 'acme/app');
  assert.equal(parseGithubRepo('https://github.com/acme/app/'), 'acme/app');
  assert.equal(parseGithubRepo('git@github.com:acme/app.git'), 'acme/app');
  assert.equal(parseGithubRepo('ssh://git@github.com/acme/app.git'), 'acme/app');
  for (const bad of ['https://gitlab.com/acme/app.git', '/tmp/local.git', 'https://github.com/../app', 'https://github.com/a..b/app', 'https://github.com/acme/app/extra', '', null]) {
    assert.equal(parseGithubRepo(bad), undefined, String(bad));
  }
  const sha = 'a'.repeat(40);
  const other = 'b'.repeat(40);
  const wf = ['.github/workflows/quality.yml'];
  assert.deepEqual(evaluateGithubRuns([], sha, wf), { pass: false, state: 'none' });
  assert.deepEqual(evaluateGithubRuns([{ id: 1, workflow_id: 10, name: 'CI', path: '.github/workflows/quality.yml', head_sha: other, status: 'completed', conclusion: 'success' }], sha, wf), { pass: false, state: 'none' });
  assert.deepEqual(evaluateGithubRuns([
    { id: 1, workflow_id: 10, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'failure' },
    { id: 2, workflow_id: 10, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'success' },
  ], sha, wf), { pass: true, sha, workflows: ['Quality'] }, 'newer passing run of same workflow supersedes older failure');
  assert.equal(evaluateGithubRuns([
    { id: 1, workflow_id: 10, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'success' },
    { id: 2, workflow_id: 10, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'failure' },
  ], sha, wf).state, 'failed', 'newer failure overrides older pass');
  assert.equal(evaluateGithubRuns([
    { id: 1, workflow_id: 10, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'success' },
    { id: 2, workflow_id: 11, name: 'Windows', path: '.github/workflows/windows.yml', head_sha: sha, status: 'in_progress', conclusion: null },
  ], sha, ['.github/workflows/quality.yml', '.github/workflows/windows.yml']).state, 'pending', 'any in-progress workflow blocks');
  assert.equal(evaluateGithubRuns([
    { id: 1, workflow_id: 10, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'skipped' },
  ], sha, wf).state, 'failed', 'skipped conclusion does not count as passing');
  assert.deepEqual(evaluateGithubRuns([
    { id: 1, workflow_id: 99, name: 'pages-build-deployment', path: 'dynamic/pages/pages-build-deployment', head_sha: sha, status: 'completed', conclusion: 'success' },
  ], sha, wf), { pass: false, state: 'none' }, 'GitHub dynamic workflows never count as repo CI');
  assert.equal(evaluateGithubRuns([
    { id: 1, head_sha: sha, status: 'completed', conclusion: 'success' },
  ], sha, wf).state, 'error', 'malformed run missing workflow_id fails closed');

  // checkGithubCi with fake subprocess: passing, pagination overflow, failing exit code, bad JSON, missing gh, invalid repo/sha.
  const fakeSub = (response) => ({
    resolveExecutable: async () => (response.missing ? null : '/usr/bin/gh'),
    spawn: ({ argv }) => {
      response.argv = argv;
      return {
        done: Promise.resolve({ exitCode: response.code ?? 0, signal: null }),
        collected: { stdout: { readFrom: () => ({ text: response.stdout ?? '', lossy: response.lossy === true }) }, stderr: { readFrom: () => ({ text: response.stderr ?? '' }) } },
      };
    },
  });
  const okSub = { stdout: JSON.stringify({ total_count: 1, workflow_runs: [{ id: 5, workflow_id: 1, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'success' }] }) };
  assert.deepEqual(await checkGithubCi(fakeSub(okSub), { dir: root, repo: 'acme/app', sha, workflowFiles: wf }), { pass: true, sha, workflows: ['Quality'] });
  assert.deepEqual(okSub.argv, ['/usr/bin/gh', 'api', '--hostname=github.com', `repos/acme/app/actions/runs?head_sha=${sha}&per_page=100`]);
  const pagedSub = { stdout: JSON.stringify({ total_count: 105, workflow_runs: [{ id: 5, workflow_id: 1, name: 'Quality', path: '.github/workflows/quality.yml', head_sha: sha, status: 'completed', conclusion: 'success' }] }) };
  assert.equal((await checkGithubCi(fakeSub(pagedSub), { dir: root, repo: 'acme/app', sha, workflowFiles: wf })).state, 'error', 'over-100 runs pagination fails closed');
  assert.equal((await checkGithubCi(fakeSub({ missing: true }), { dir: root, repo: 'acme/app', sha })).state, 'error');
  assert.equal((await checkGithubCi(fakeSub({ code: 1, stderr: 'HTTP 401' }), { dir: root, repo: 'acme/app', sha })).state, 'error');
  assert.equal((await checkGithubCi(fakeSub({ stdout: '{bad' }), { dir: root, repo: 'acme/app', sha })).state, 'error');
  assert.equal((await checkGithubCi(fakeSub({ stdout: '{}', lossy: true }), { dir: root, repo: 'acme/app', sha })).state, 'error');
  assert.equal((await checkGithubCi(fakeSub(okSub), { dir: root, repo: 'acme/..', sha })).state, 'error');
  assert.equal((await checkGithubCi(fakeSub(okSub), { dir: root, repo: './app', sha })).state, 'error');
  assert.equal((await checkGithubCi(fakeSub(okSub), { dir: root, repo: 'acme/app', sha: 'short' })).state, 'error');
});

test('universal GitHub CI proof lets a CI-only repo merge/push when exact tree passed CI, without bypassing local tests', async () => {
  const p = project({ files: { 'README.md': 'monorepo' } });
  mkdirSync(join(p.feat, '.github', 'workflows'), { recursive: true });
  const featSha = commit(p.feat, 'ci-workflow', { '.github/workflows/quality.yml': 'name: Quality\non: [push]\n' });
  // Point origin URL at GitHub for remote parsing while keeping push/fetch tests offline.
  git(p.main, 'remote', 'set-url', 'origin', 'https://github.com/acme/monorepo.git');

  let ciState = { pass: false, state: 'none' };
  const queried = [];
  let rechecked = 0;
  const h = host(p, {
    checkCi: async ({ repo, sha }) => { queried.push([repo, sha]); return typeof ciState === 'function' ? ciState(sha) : ciState; },
    recheck: async () => { rechecked += 1; return undefined; },
  });

  // 1. No passing CI run yet -> denied with clear CI guidance.
  const none = await h.call(MERGE);
  assert.equal(none.kind, 'deny');
  assert.match(none.reason, /No passing GitHub CI run was found for these files/);
  assert.deepEqual(queried, [['acme/monorepo', featSha]]);

  // 2. Pending / failed CI -> denied with CI reason.
  ciState = { pass: false, state: 'pending', reason: `GitHub CI is still running on ${featSha.slice(0, 8)} (Quality)` };
  const pend = await h.call(MERGE);
  assert.equal(pend.kind, 'deny');
  assert.match(pend.reason, /GitHub CI is still running/);

  // 3. Green CI on exact featSha -> allowed, Review lock rechecked, and cached per (project, tree, repo).
  queried.length = 0;
  ciState = (sha) => (sha === featSha ? { pass: true, sha: featSha, workflows: ['Quality'] } : { pass: false, state: 'none' });
  const ok = await h.call(MERGE);
  assert.equal(ok.kind, 'allow', ok.reason);
  assert.match(ok.note, /GitHub CI passed on the same files.*Quality/);
  assert.equal(rechecked, 1);

  // Merge locally (--no-ff creates a new merge commit whose parent featSha has the exact same tree):
  // cached pass counts immediately for the same repo, and switching origin to another repo misses cache!
  git(p.main, 'merge', '-q', '--no-ff', 'feat/x', '-m', 'Merge feat/x');
  git(p.main, 'remote', 'set-url', 'origin', p.origin);
  git(p.main, 'fetch', '-q', 'origin');
  git(p.main, 'remote', 'set-url', 'origin', 'https://github.com/acme/monorepo.git');
  const pushCached = await h.call('git push origin main');
  assert.equal(pushCached.kind, 'allow', pushCached.reason);
  assert.match(pushCached.note, /GitHub CI passed on the same files before/);
  assert.equal(queried.length, 1, 'cached pass avoided duplicate GitHub query');

  // Switching remote URL to another repo must NOT reuse the cached pass from acme/monorepo.
  git(p.main, 'remote', 'set-url', 'origin', 'https://github.com/other/real.git');
  ciState = { pass: false, state: 'none' };
  const wrongRepo = await h.call('git push origin main');
  assert.equal(wrongRepo.kind, 'deny', 'CI pass cache is scoped to the target repository');
  git(p.main, 'remote', 'set-url', 'origin', 'https://github.com/acme/monorepo.git');

  // Fresh host checks parent commit with matching tree, and refuses if target merge commit itself failed CI.
  const freshQueries = [];
  const mergeSha = git(p.main, 'rev-parse', 'HEAD');
  const failedTarget = host(p, {
    checkCi: async ({ sha }) => (sha === mergeSha ? { pass: false, state: 'failed', reason: 'Quality failed' } : { pass: true, sha, workflows: ['Quality'] }),
  });
  assert.equal((await failedTarget.call('git push origin main')).kind, 'deny', 'failed target commit must not fall back to older passing parent');

  const freshHost = host(p, { checkCi: async ({ sha }) => { freshQueries.push(sha); return sha === featSha ? { pass: true, sha: featSha, workflows: ['Quality'] } : { pass: false, state: 'none' }; } });
  const pushFresh = await freshHost.call('git push origin main');
  assert.equal(pushFresh.kind, 'allow', pushFresh.reason);
  assert.ok(freshQueries.includes(featSha), 'checked parent commit whose tree matches the merge commit tree');

  // Abort during checkCi returns cancel, not deny.
  const ac = new AbortController();
  const abortHost = host(p, { checkCi: async () => { ac.abort(); return { pass: false, state: 'error', reason: 'aborted' }; } });
  assert.equal((await abortHost.call('git push origin main', { signal: ac.signal })).kind, 'cancel', 'abort during CI check cancels cleanly');

  // 4. Changing files after green CI -> new tree has no green CI -> denied!
  commit(p.main, 'untested-edit', { 'extra.txt': 'changed' });
  const changed = await freshHost.call('git push origin main');
  assert.equal(changed.kind, 'deny');

  // 5. Repo WITH a local root test command STILL runs the local test (CI must never bypass local tests, even if package.json is deleted in a dirty worktree).
  const local = project({ check: 'exit 1' });
  mkdirSync(join(local.feat, '.github', 'workflows'), { recursive: true });
  commit(local.feat, 'wf', { '.github/workflows/lint.yml': 'name: Lint\n' });
  git(local.main, 'remote', 'set-url', 'origin', 'https://github.com/acme/local.git');
  let ciCalled = false;
  const localHost = host(local, { checkCi: async () => { ciCalled = true; return { pass: true, sha: 'a'.repeat(40), workflows: ['Lint'] }; } });
  const localDenied = await localHost.call(MERGE);
  assert.equal(localDenied.kind, 'deny');
  assert.equal(ciCalled, false, 'local test command takes precedence over GitHub CI');
  rmSync(join(local.feat, 'package.json'));
  const dirtyBypass = await localHost.call(MERGE);
  assert.equal(dirtyBypass.kind, 'deny');
  assert.equal(ciCalled, false, 'deleting package.json in a dirty tree must never fall back to CI');

  // 6. Non-ASCII workflow filenames (e.g. Turkish characters) are read unquoted with -z and still enforce GitHub CI.
  const uni = project({ files: { 'README.md': 'uni' } });
  mkdirSync(join(uni.feat, '.github', 'workflows'), { recursive: true });
  commit(uni.feat, 'unicode-wf', { '.github/workflows/türkçe.yml': 'name: Turkce\non: [push]\n' });
  git(uni.main, 'remote', 'set-url', 'origin', 'https://github.com/acme/uni.git');
  const uniHost = host(uni, { checkCi: async () => ({ pass: false, state: 'none' }) });
  const uniDenied = await uniHost.call(MERGE);
  assert.equal(uniDenied.kind, 'deny', 'non-ASCII workflow file must enforce CI, never fail open');
  assert.match(uniDenied.reason, /No passing GitHub CI run was found/);

  // 7. Failing git ls-tree when checking .github/workflows must fail closed (never treat as workflow-less repo).
  const lsFail = project({ files: { 'README.md': 'lsfail' } });
  const lsEvents = new Map();
  installTestGate(
    { on: (name, fn, o) => { const l = lsEvents.get(name) ?? []; if (o?.prepend) l.unshift(fn); else l.push(fn); lsEvents.set(name, l); }, effect: () => {} },
    join(root, 'home'),
    {
      shellCommands, dataPrograms: DATA, detect: detectTestCommand, cwdOf: (s) => s?.header?.cwd,
      worktrees: async (cwd) => git(cwd, 'worktree', 'list', '--porcelain').split('\n\n').map((b, i) => ({ path: /^worktree (.*)/.exec(b)[1], main: i === 0, branch: /^branch refs\/heads\/(.*)$/m.exec(b)?.[1] })),
      runGit: (cwd, args, signal) => (args[0] === 'ls-tree' ? Promise.resolve({ code: 128, stdout: '', truncated: false, stderr: 'bad tree' }) : readGit(cwd, args, signal)),
      runTest: (session, dir, command, signal, ms) => runGoalTest({ subprocess }, session, dir, command, signal, ms),
    },
  );
  const lsDecision = await lsEvents.get('tools/pre-execute')[0]({ name: 'bash', callId: 'ls1', arguments: JSON.stringify({ command: MERGE }), agent: { id: 'chat', session: { header: { cwd: lsFail.main } } } }, async () => ({ kind: 'allow' }));
  assert.equal(lsDecision.kind, 'deny', 'ls-tree failure must fail closed');
  assert.match(lsDecision.reason, /Could not read \.github\/workflows/);
});
