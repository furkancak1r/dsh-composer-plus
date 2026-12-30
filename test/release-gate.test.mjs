// Release gate (scripts/release-gate.mjs, issues #36 and #37): npm gets a version one time, and only after each CI job of
// the same commit passed. All answers of GitHub and npm are invented: no test reads the network or runs the real npm.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CI_JOBS, ciVerdict, isAccepted, npmVersion, publishOnce, waitForCi, waitForNpm } from '../scripts/release-gate.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SHA = 'a'.repeat(40);
const URL_OF = (id) => `https://github.test/runs/${id}`;

// The gate names exactly the jobs of test.yml: a new or renamed job must come into the gate too.
const testYml = read('.github/workflows/test.yml');
assert.doesNotMatch(testYml, /^    name:/m, 'a job-level name: replaces the job id in the GitHub answer: write that name in CI_JOBS and in this check');
const matrix = (key) => new RegExp(`^        ${key}: \\[([^\\]]+)\\]$`, 'm').exec(testYml)[1].split(',').map((v) => v.trim().replaceAll("'", ''));
const browserJobs = matrix('dsh').flatMap((v) => matrix('part').map((part) => `browser (${v}, ${part})`));
const jobNames = [...testYml.split(/^jobs:$/m)[1].matchAll(/^  ([\w-]+):$/gm)].flatMap(([, id]) => (id === 'browser' ? browserJobs : [id]));
assert.deepEqual([...CI_JOBS].sort(), jobNames.sort(), 'CI_JOBS is the job list of test.yml');
// With only a branches filter, GitHub starts no run for a tag (GitHub documentation, on.push.<branches|tags>). The complete
// text of `on:`: one more filter could start the tests for a tag again, or start none for a branch that the gate reads.
assert.ok(testYml.includes("\non:\n  push:\n    branches: ['**']\n  pull_request:\npermissions:\n"), 'a push to each branch and a pull request start the tests, a tag push does not');
assert.doesNotMatch(read('.github/workflows/release.yml'), /cache/i, 'the publish restores no cache: a cache of test.yml must not reach npm');

// --- CI: invented answers of the GitHub API ---
const done = (name, conclusion = 'success') => ({ name, status: 'completed', conclusion });
const green = CI_JOBS.map((name) => done(name));
const swap = (name, job) => green.map((x) => (x.name === name ? job : x));
const run = (id, jobs = green, extra = {}) => ({ id, head_sha: SHA, event: 'push', status: 'completed', conclusion: 'success', html_url: URL_OF(id), jobs, ...extra });

/** Runs waitForCi on a list of polls. Each poll is the list of runs; the last one repeats. */
async function ci(polls, { answer } = {}) {
  const seen = { urls: [], sleeps: 0, ms: 0, headers: new Set(), logs: [] };
  let runs = [];
  let poll = -1;
  const fetch = async (url, { headers }) => {
    seen.urls.push(url); seen.headers.add(headers.authorization);
    const special = answer?.(url, seen.urls.length);
    if (special !== undefined) return special;
    const id = /\/runs\/(\d+)\/jobs/.exec(url)?.[1];
    if (id !== undefined) { const { jobs } = runs.find((x) => String(x.id) === id); return Response.json({ total_count: jobs.length, jobs }); }
    poll += 1;
    runs = polls[Math.min(poll, polls.length - 1)];
    return Response.json({ total_count: runs.length, workflow_runs: runs.map(({ jobs, ...x }) => x) });
  };
  const result = await waitForCi({ api: 'https://api.test', repo: 'o/r', sha: SHA, headers: { authorization: 'Bearer SECRET' }, fetch, sleep: async (ms) => { seen.sleeps += 1; seen.ms += ms; }, log: (line) => seen.logs.push(line) })
    .then((passed) => ({ passed: passed.map((x) => x.id) }), (error) => ({ error: error.message }));
  return { ...result, ...seen };
}

const all = await ci([[run(1), run(2)]]);
assert.deepEqual(all.passed, [1, 2], 'all jobs of both push runs (main and another branch) passed');
assert.equal(all.sleeps, 0);
assert.equal(all.urls[0], `https://api.test/repos/o/r/actions/workflows/test.yml/runs?head_sha=${SHA}&event=push&per_page=100`, 'only push runs of exactly this commit');

// A tag push starts no tests, so the main run of the commit can be the only run: it alone decides. Each job says success
// here, so the state of the run itself must stop the publish.
const onlyMain = (status, conclusion) => ci([[run(1, green, { head_branch: 'main', status, conclusion })]]);
assert.deepEqual((await onlyMain('completed', 'success')).passed, [1], 'the green main run of this commit is sufficient');
for (const conclusion of ['failure', 'cancelled', 'skipped', 'timed_out', 'startup_failure', 'stale', null]) {
  assert.equal((await onlyMain('completed', conclusion)).error, `CI did not pass on ${SHA}: test run: ${conclusion ?? 'completed'} (${URL_OF(1)})`, `main run ${conclusion}`);
}
for (const status of ['queued', 'in_progress', 'waiting', 'requested', 'pending']) {
  assert.equal((await onlyMain(status, null)).error, `CI is not complete on ${SHA}: test run: ${status} (${URL_OF(1)})`, `main run ${status}`);
}

for (const name of CI_JOBS) {
  const missing = await ci([[run(1, green.filter((x) => x.name !== name))]]);
  assert.equal(missing.error, `CI did not pass on ${SHA}: ${name}: missing (${URL_OF(1)})`, `${name}: a missing job stops the publish`);
  for (const conclusion of ['failure', 'cancelled', 'skipped', 'timed_out', 'neutral', 'action_required', null]) {
    // The run says success: the job result alone must stop the publish.
    const bad = await ci([[run(1, swap(name, done(name, conclusion)))]]);
    assert.ok(bad.error?.startsWith(`CI did not pass on ${SHA}: ${name}: ${conclusion ?? 'completed'} (`), `${name} ${conclusion} stops the publish: ${bad.error}`);
    assert.equal(bad.sleeps, 0, 'a bad result does not wait');
  }
}
assert.match((await ci([[run(1), run(2, swap('test', done('test', 'failure')), { conclusion: 'failure' })]])).error, /test: failure .*runs\/2/, 'one red run of two stops the publish');
assert.match((await ci([[run(1, green, { conclusion: 'cancelled' })]])).error, /test run: cancelled/, 'a cancelled run stops the publish');
assert.match((await ci([[run(1, [...green, done('new-job', 'failure')])]])).error, /new-job: failure/, 'a job that the gate does not know counts too');

// Still running: the gate waits, then it passes or stops.
const working = run(1, swap('test-windows', { name: 'test-windows', status: 'in_progress', conclusion: null }), { status: 'in_progress', conclusion: null });
const waited = await ci([[], [run(1, [], { status: 'queued', conclusion: null })], [working], [run(1)]]);
assert.deepEqual([waited.passed, waited.sleeps], [[1], 3], 'no run yet, no job yet, running, then green');
assert.match(waited.logs[0], /no test run for this commit/); assert.match(waited.logs[2], /test-windows: in_progress/);
assert.match((await ci([[working], [run(1, swap('test-windows', done('test-windows', 'cancelled')), { conclusion: 'cancelled' })]])).error, /test-windows: cancelled/, 'running, then cancelled');
const stuck = await ci([[working]]);
assert.match(stuck.error, /^CI is not complete on a+: test-windows: in_progress/, 'a run that never ends stops the publish'); assert.equal(stuck.ms, 3_600_000, 'after one hour');
const none = await ci([[]]);
assert.match(none.error, /no test run for this commit/, 'a commit without a test run stops the publish'); assert.equal(none.ms, 300_000, 'after five minutes');
assert.match((await ci([[run(1, green, { head_sha: 'b'.repeat(40) })]])).error, /no test run/, 'a run of another commit does not count');
assert.match((await ci([[run(1, green, { event: 'pull_request' })]])).error, /no test run/, 'a pull request run tests a merge commit: it does not count');
assert.deepEqual(ciVerdict([]), { failed: [], open: ['no test run for this commit'] });

// The state cannot be read: three tries, then the publish stops. The token is not in the error.
for (const [what, answer, text] of [
  ['HTTP 500', () => new Response('x', { status: 500 }), 'HTTP 500'],
  ['HTTP 403', () => new Response('x', { status: 403 }), 'HTTP 403'],
  ['no JSON', () => new Response('<html>'), 'SyntaxError'],
  ['no network', () => { throw new TypeError('fetch failed: Bearer SECRET', { cause: { code: 'ECONNRESET' } }); }, 'ECONNRESET'],
  ['a header error', () => { throw new TypeError('invalid header value Bearer SECRET'); }, 'TypeError'],
]) {
  const unread = await ci([[run(1)]], { answer });
  assert.ok(unread.error?.startsWith('cannot read https://api.test/') && unread.error.endsWith(`: ${text}`), `${what}: ${unread.error}`);
  assert.equal(unread.urls.length, 3, `${what}: three tries`);
  assert.doesNotMatch(unread.error + unread.logs.join(), /SECRET/, `${what}: no token`);
}
assert.deepEqual((await ci([[run(1)]], { answer: (url, n) => (n === 1 ? new Response('x', { status: 502 }) : undefined) })).passed, [1], 'one short outage is not an error');
for (const [what, body] of [['a cut list', { total_count: 6, jobs: green }], ['no list', { total_count: 5 }], ['null', null]]) {
  assert.match((await ci([[run(1)]], { answer: (url) => (url.includes('/jobs?') ? Response.json(body) : undefined) })).error, /no complete list of jobs/, what);
}
assert.match((await ci([[run(1)]], { answer: () => new Response('x', { status: 404 }) })).error, /no complete list of workflow_runs/, 'no test.yml');

// --- npm: invented answers of the registry ---
const V = '1.56.0';
const REGISTRY = 'https://registry.npmjs.org/dsh-composer-plus';
const npm = (...answers) => {
  const io = { urls: [], waits: [], log: () => {}, sleep: async (ms) => { io.waits.push(ms); }, fetch: async (url) => { io.urls.push(url); return answers[Math.min(io.urls.length, answers.length) - 1](); } };
  return io;
};
const has = () => Response.json({ version: V, gitHead: SHA });
const not = () => Response.json(`version not found: ${V}`, { status: 404 });
const down = () => new Response('x', { status: 503 });
const listed = npm(has);
assert.equal((await npmVersion(V, listed)).gitHead, SHA); assert.deepEqual(listed.urls, [`${REGISTRY}/${V}`], 'the exact version');
assert.equal(await npmVersion(V, npm(not)), undefined);
await assert.rejects(npmVersion(V, npm(down)), /cannot read .*HTTP 503/, 'an unread registry is not "not published"');
await assert.rejects(npmVersion(V, npm(() => Response.json({ version: '1.55.0' }))), /another answer/);
await assert.rejects(npmVersion(V, npm(() => Response.json(null))), /another answer/);

// The real lines of run 52243913684 (1.56.0).
const STAGED = ['npm notice Publishing to https://registry.npmjs.org/ with tag latest and public access', 'npm error code E409',
  `npm error 409 Conflict - PUT ${REGISTRY} - Cannot publish over previously staged version "${V}".`, 'npm error A complete log of this run can be found in: /x/debug-0.log', ''].join('\n');
assert.equal(isAccepted(STAGED, V), true); assert.equal(isAccepted(STAGED.replaceAll('\n', '\r\n'), V), true);
assert.equal(isAccepted(STAGED, '1.56'), false, 'another version'); assert.equal(isAccepted(STAGED, '1x56.0'), false);
const LISTED = `npm error You cannot publish over the previously published versions: ${V}.\nnpm error A complete log of this run can be found in: /x/debug-0.log\n`;
const publish = (code, stderr) => { let calls = 0; return publishOnce({ version: V, npmPublish: async () => { calls += 1; return { code, stderr }; } }).then((text) => ({ text, calls }), (error) => ({ error: error.message, calls })); };
assert.deepEqual(await publish(0, ''), { text: `npm accepted ${V}`, calls: 1 });
assert.deepEqual(await publish(1, STAGED), { text: `npm already has ${V}: nothing published`, calls: 1 }, 'the second trigger ends green');
assert.deepEqual(await publish(1, LISTED), { text: `npm already has ${V}: nothing published`, calls: 1 }, 'listed while this run tested');
// A real publish error stays an error, and there is no second publish. (The command test below repeats this while npm
// lists the version: that must not hide the error.)
for (const stderr of ['npm error code E403\nnpm error 403 Forbidden', 'npm error code ENEEDAUTH', 'npm error code 1\nnpm error command sh -c npm test', '',
  `npm error code E409\nnpm error 409 Conflict - PUT ${REGISTRY} - Failed to save packument.`,
  STAGED.replace(V, '1.55.0'), STAGED.replace('E409', 'E403'), STAGED.replace('dsh-composer-plus', 'other-package'), LISTED.replace(V, '1.55.0'), `x ${LISTED}`]) {
  assert.deepEqual(await publish(1, stderr), { error: 'npm publish failed (exit 1)', calls: 1 }, stderr);
}
assert.match((await publish(null, '')).error, /npm publish failed/, 'npm stopped by a signal');

// The run ends only when npm lists the version, so that a run that waits for it sees the version.
const later = npm(not, not, has);
assert.equal((await waitForNpm({ version: V, ...later })).version, V); assert.deepEqual(later.waits, [30_000, 30_000]);
// The publish is done: an outage of the registry is only a reason to wait, not a red run.
const outage = npm(not, not, down, down, down, down, has);
assert.equal((await waitForNpm({ version: V, ...outage })).version, V); assert.equal(outage.urls.length, 7, 'one read for each wait');
const never = npm(not);
await assert.rejects(waitForNpm({ version: V, ...never }), /did not list it in time \(1\.56\.0 is not listed yet\)/); assert.equal(never.waits.reduce((a, b) => a + b, 0), 3_600_000, 'after one hour');
await assert.rejects(waitForNpm({ version: V, ...npm(down) }), /did not list it in time \(cannot read .*HTTP 503\)/, 'the last problem is named');

// --- The commands as release.yml runs them: a copy of the script outside the repository, in the folder of the tag ---
const dir = mkdtempSync(join(tmpdir(), 'cp-release-gate-'));
try {
  const repo = join(dir, 'repo');
  const bin = join(dir, 'bin');
  mkdirSync(repo); mkdirSync(bin); mkdirSync(join(dir, 'real')); symlinkSync(join(dir, 'real'), join(dir, 'link'));
  copyFileSync(fileURLToPath(new URL('../scripts/release-gate.mjs', import.meta.url)), join(dir, 'real', 'release-gate.mjs'));
  writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'dsh-composer-plus', version: V }));
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  git('init', '-q'); git('add', 'package.json');
  git('-c', 'user.email=ci@example.com', '-c', 'user.name=ci', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'x');
  const head = git('rev-parse', 'HEAD');
  // A fake npm that notes each call, and a fake fetch that answers from a file.
  writeFileSync(join(bin, 'npm'), `#!${process.execPath}\nrequire('fs').appendFileSync(process.env.CALLS, process.argv.slice(2).join(' ') + '\\n'); process.stderr.write(process.env.NPM_ERR || ''); process.exit(process.env.NPM_ERR ? 1 : 0);\n`);
  chmodSync(join(bin, 'npm'), 0o755);
  writeFileSync(join(dir, 'fetch.mjs'), `import { readFileSync } from 'node:fs';
const answers = JSON.parse(readFileSync(process.env.ANSWERS, 'utf8'));
globalThis.fetch = async (url, { headers } = {}) => {
  if (url.startsWith('https://api.test/') && headers.authorization !== 'Bearer SECRET') return new Response('x', { status: 401 });
  const hit = Object.entries(answers).find(([part]) => url.includes(part));
  return hit === undefined ? new Response('"not found"', { status: 404 }) : Response.json(hit[1]);
};\n`);
  const calls = join(dir, 'calls'); const output = join(dir, 'output');
  const gate = (command, { answers = {}, ...env } = {}) => {
    for (const f of [calls, output]) rmSync(f, { force: true });
    writeFileSync(join(dir, 'answers.json'), JSON.stringify(answers));
    const r = spawnSync(process.execPath, ['--import', join(dir, 'fetch.mjs'), join(dir, 'link', 'release-gate.mjs'), command], { cwd: repo, encoding: 'utf8',
      env: { PATH: `${bin}${delimiter}${process.env.PATH}`, HOME: dir, ANSWERS: join(dir, 'answers.json'), CALLS: calls, GITHUB_OUTPUT: output, GITHUB_API_URL: 'https://api.test', GITHUB_REPOSITORY: 'o/r', TAG: `v${V}`, ...env } });
    const text = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
    return { code: r.status, out: r.stdout + r.stderr, calls: text(calls), output: text(output) };
  };
  const onNpm = (gitHead) => ({ [`dsh-composer-plus/${V}`]: { version: V, gitHead } });
  assert.deepEqual(gate('published', { answers: onNpm(head) }), { code: 0, out: `npm lists ${V}\n`, calls: '', output: 'published=true\n' });
  assert.deepEqual(gate('published'), { code: 0, out: `npm does not list ${V}\n`, calls: '', output: 'published=false\n' });
  assert.match(gate('published', { answers: onNpm(SHA) }).out, /^::warning::npm has 1\.56\.0 from commit a+, not from/m, 'the version came from another commit');
  assert.match(gate('listed', { answers: onNpm(head) }).out, /npm lists 1\.56\.0/);

  const github = (jobs) => ({ '/actions/workflows/test.yml/runs?': { total_count: 1, workflow_runs: [{ ...run(1), jobs: undefined, head_sha: head }] }, '/actions/runs/1/jobs?': { total_count: jobs.length, jobs } });
  const passed = gate('ci', { answers: github(green), GH_TOKEN: 'SECRET' });
  assert.deepEqual([passed.code, passed.out], [0, `CI passed on ${head}: ${URL_OF(1)}\n`], 'the commit is HEAD of the checked-out tag');
  const red = gate('ci', { answers: github(swap('test-windows', done('test-windows', 'cancelled'))), GH_TOKEN: 'SECRET' });
  assert.equal(red.code, 1); assert.match(red.out, /^::error::CI did not pass .*test-windows: cancelled/m); assert.doesNotMatch(red.out, /SECRET/);
  assert.equal(gate('ci', { answers: github(green) }).code, 1, 'no token: the state cannot be read');

  assert.deepEqual(gate('publish'), { code: 0, out: `npm accepted ${V}\n`, calls: 'publish\n', output: '' });
  const second = gate('publish', { NPM_ERR: STAGED });
  assert.equal(second.code, 0, 'the second trigger ends green'); assert.equal(second.calls, 'publish\n');
  assert.match(second.out, /^npm already has 1\.56\.0: nothing published$/m); assert.match(second.out, /^npm error code E409$/m, "npm's own lines stay in the log");
  const refused = gate('publish', { NPM_ERR: 'npm error code E403\n', answers: onNpm(head) });
  assert.equal(refused.code, 1); assert.match(refused.out, /npm error code E403/, "npm's own error is in the log"); assert.match(refused.out, /::error::npm publish failed \(exit 1\)/);
  const wrongTag = gate('publish', { TAG: 'v1.55.0' });
  assert.deepEqual([wrongTag.code, wrongTag.calls], [1, ''], 'a wrong tag publishes nothing'); assert.match(wrongTag.out, /tag v1\.55\.0 does not match package\.json version 1\.56\.0/);
  assert.equal(gate('other').code, 1, 'an unknown command is an error');
} finally { rmSync(dir, { recursive: true, force: true }); }

// --- release.yml uses the gate in this order ---
const workflow = read('.github/workflows/release.yml');
const steps = workflow.split(/^    steps:$/m)[1].split(/^      - /m).slice(1);
const at = (text) => { const found = steps.flatMap((step, i) => (step.includes(text) ? [i] : [])); assert.equal(found.length, 1, `one step has ${text}`); return found[0]; };
const order = ['git show "$GITHUB_WORKFLOW_SHA:scripts/release-gate.mjs"', 'node scripts/release-notes.mjs', 'release-gate.mjs" published', 'release-gate.mjs" ci', 'release-gate.mjs" publish\n', 'gh release create "$GITHUB_REF_NAME"', 'release-gate.mjs" listed'].map(at);
assert.deepEqual(order, [...order].sort((a, b) => a - b), 'notes, npm check, CI gate, publish, GitHub release, npm list');
// The complete text of the steps that decide: one more condition or "|| true" could start a publish without green CI.
const plain = (step) => step.replace(/^ *#.*\n/gm, '').trimEnd().split('\n').map((line) => line.replace(/^ {8}/, ''));
assert.deepEqual(plain(steps[order[2]]), ['name: Check if npm has this version', 'id: npm', "if: env.TAG != ''", 'run: node "$RUNNER_TEMP/release-gate.mjs" published']);
assert.deepEqual(plain(steps[order[3]]), ['name: Wait for the CI jobs of this commit', "if: steps.npm.outputs.published != 'true'", 'env:', '  GH_TOKEN: ${{ github.token }}', 'run: node "$RUNNER_TEMP/release-gate.mjs" ci']);
assert.deepEqual(plain(steps[order[4]]), ['name: Publish', "if: steps.npm.outputs.published != 'true'", 'run: |', '  if [ -z "$TAG" ]; then',
  "    VERSION=$(node -p \"require('./package.json').version\")", '    npm version "$VERSION-trust.$GITHUB_RUN_NUMBER" --no-git-tag-version', '    npm publish --tag trust-check',
  '  else', '    node "$RUNNER_TEMP/release-gate.mjs" publish', '  fi']);
assert.doesNotMatch(workflow, /continue-on-error|always\(\)|failure\(\)|cancelled\(\)|npm view/, 'no step runs after a failed gate');
assert.equal(steps.filter((step) => /^\s*npm publish/m.test(step)).length, 1, 'only the check publish calls npm directly');
assert.equal(JSON.parse(read('package.json')).scripts.prepublishOnly, 'npm test', 'npm runs the tests before each publish: release.yml has no test step of its own');
assert.doesNotMatch(workflow + read('scripts/release-gate.mjs'), /ignore-scripts/, 'no publish without these tests');
assert.match(workflow, /^permissions:\n  actions: read [^\n]*\n  contents: write [^\n]*\n  id-token: write [^\n]*\n(?!  )/m, 'only the permissions that the steps use');
assert.ok(workflow.includes("ref: ${{ env.TAG && format('refs/tags/{0}', env.TAG) }}"), 'the tag, not a branch with the same name');
console.log(`release gate: ok (${CI_JOBS.length} CI jobs)`);
