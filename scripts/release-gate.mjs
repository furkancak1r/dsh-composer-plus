// The rules of .github/workflows/release.yml: npm gets each version one time, and only after each job of test.yml passed
// on the same commit. release.yml runs one command per step, in the folder of the checked-out tag:
//   published  writes published=true|false to GITHUB_OUTPUT: does npm list the version of package.json?
//   ci         waits for test.yml on HEAD; a missing, cancelled, skipped or failed job, or an unread state, is an error
//   publish    npm publish; the answer "npm already has this version" is not an error, each other failure is
//   listed     waits until npm lists the version
// It uses only Node: release.yml runs a copy of this file outside the repository. Test: test/release-gate.test.mjs.
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PACKAGE_URL = 'https://registry.npmjs.org/dsh-composer-plus';
/** The job names of .github/workflows/test.yml (the test compares both lists). */
export const CI_JOBS = ['test', 'test-node22', 'test-windows',
  'browser (0.2.1-rc.2, 1)', 'browser (0.2.1-rc.2, 2)', 'browser (0.2.1-rc.2, 3)', 'browser (0.2.1-rc.2, 4)',
  'browser (0.3.0-rc.5, 1)', 'browser (0.3.0-rc.5, 2)', 'browser (0.3.0-rc.5, 3)', 'browser (0.3.0-rc.5, 4)'];
const POLL_MS = 30_000;
const POLLS = 120; // one hour: npm's publish time of 1.52.1 to 1.56.0 is 4 to 26 minutes after it accepted them
const POLLS_WITHOUT_RUN = 10; // five minutes: GitHub creates the test run together with the push of a branch, not of a tag

/** The JSON answer, or undefined for 404. After the last failed try it throws: an unread state is never an answer.
 *  The error names only a status or an error code, because the message of a header error contains the token. */
async function readJson(url, { fetch, sleep, headers, tries = 3 }) {
  let problem;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    if (attempt > 0) await sleep(10_000);
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
      if (response.status === 404) return undefined;
      if (response.ok) return await response.json();
      problem = `HTTP ${response.status}`;
    } catch (error) { problem = error.cause?.code ?? error.name; }
  }
  throw new Error(`cannot read ${url}: ${problem}`);
}

/** A complete list of a GitHub answer. A cut list could hide a failed job. */
async function readList(url, key, io) {
  const answer = await readJson(url, io);
  if (!Array.isArray(answer?.[key]) || answer[key].length !== answer.total_count) throw new Error(`cannot read ${url}: no complete list of ${key}`);
  return answer[key];
}

/** What stops the publish (`failed`) and what is not finished (`open`). Both lists are empty only when each run of the
 *  commit is green and has each CI job. */
export function ciVerdict(runs) {
  const failed = [];
  const open = runs.length === 0 ? ['no test run for this commit'] : [];
  for (const run of runs) {
    const add = (item, text) => (item.status === 'completed' ? failed : open).push(`${text} (${run.html_url})`);
    for (const name of CI_JOBS) if (!run.jobs.some((job) => job.name === name)) add(run, `${name}: missing`);
    for (const item of [...run.jobs, { ...run, name: 'test run' }]) {
      if (item.status !== 'completed' || item.conclusion !== 'success') add(item, `${item.name}: ${item.conclusion ?? item.status}`);
    }
  }
  return { failed, open };
}

/** Resolves when test.yml passed on `sha`. Only push runs count: a pull request run tests a merge commit. */
export async function waitForCi({ api, repo, sha, ...io }) {
  const base = `${api}/repos/${repo}/actions`;
  for (let poll = 0; ; poll += 1) {
    const runs = (await readList(`${base}/workflows/test.yml/runs?head_sha=${sha}&event=push&per_page=100`, 'workflow_runs', io))
      .filter((run) => run.head_sha === sha && run.event === 'push');
    for (const run of runs) run.jobs = await readList(`${base}/runs/${run.id}/jobs?filter=latest&per_page=100`, 'jobs', io);
    const { failed, open } = ciVerdict(runs);
    if (failed.length > 0) throw new Error(`CI did not pass on ${sha}: ${failed.join(', ')}`);
    if (open.length === 0) return runs;
    if (poll >= (runs.length === 0 ? POLLS_WITHOUT_RUN : POLLS)) throw new Error(`CI is not complete on ${sha}: ${open.join(', ')}`);
    io.log(`waiting for CI: ${open.join(', ')}`);
    await io.sleep(POLL_MS);
  }
}

/** npm's record of this version, or undefined when npm does not list it (it can still be in process). */
export async function npmVersion(version, io) {
  const record = await readJson(`${PACKAGE_URL}/${version}`, io);
  if (record !== undefined && record?.version !== version) throw new Error(`cannot read ${PACKAGE_URL}/${version}: another answer`);
  return record;
}

/** npm's two refusals of a version that it has: it lists the version since this run looked (check of the npm client), or
 *  it accepted the version before and does not list it yet (run 52243913684). Only these exact lines: each other error,
 *  also another E409, stays an error. */
export function isAccepted(stderr, version) {
  const lines = stderr.split(/\r?\n/);
  return lines.includes(`npm error You cannot publish over the previously published versions: ${version}.`)
    || (lines.includes('npm error code E409')
      && lines.includes(`npm error 409 Conflict - PUT ${PACKAGE_URL} - Cannot publish over previously staged version "${version}".`));
}

/** Publishes, or finds that npm has the version already. */
export async function publishOnce({ version, npmPublish }) {
  const { code, stderr } = await npmPublish();
  if (code === 0) return `npm accepted ${version}`;
  if (isAccepted(stderr, version)) return `npm already has ${version}: nothing published`;
  throw new Error(`npm publish failed (exit ${code})`);
}

/** Resolves when npm lists the version. npm accepted it before, so a registry that does not answer is only a reason to
 *  wait: a red run after a good publish would be a false alarm. */
export async function waitForNpm({ version, ...io }) {
  for (let poll = 0; ; poll += 1) {
    let state = `${version} is not listed yet`;
    try {
      const record = await npmVersion(version, { ...io, tries: 1 });
      if (record !== undefined) return record;
    } catch (error) { state = error.message; }
    if (poll >= POLLS) throw new Error(`npm accepted ${version} but did not list it in time (${state}): open ${PACKAGE_URL}/${version}, then run the workflow again`);
    io.log(`waiting for npm: ${state}`);
    await io.sleep(POLL_MS);
  }
}

/** Shows npm's output and keeps stderr, where npm writes its errors. */
const runNpmPublish = () => new Promise((resolve, reject) => {
  const child = spawn('npm', ['publish'], { stdio: ['ignore', 'inherit', 'pipe'] });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (text) => { process.stderr.write(text); stderr += text; });
  child.on('error', reject);
  child.on('close', (code) => resolve({ code, stderr }));
});

async function main(command, env) {
  const io = { fetch, sleep: (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }), log: console.log };
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  if (env.TAG && env.TAG !== `v${version}`) throw new Error(`tag ${env.TAG} does not match package.json version ${version}`);
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const listed = (record) => {
    console.log(`npm lists ${version}`);
    if (record.gitHead !== undefined && record.gitHead !== sha) console.log(`::warning::npm has ${version} from commit ${record.gitHead}, not from ${sha}`);
  };
  if (command === 'published') {
    const record = await npmVersion(version, io);
    if (record === undefined) console.log(`npm does not list ${version}`);
    else listed(record);
    appendFileSync(env.GITHUB_OUTPUT, `published=${record !== undefined}\n`);
  } else if (command === 'ci') {
    if (!env.GH_TOKEN) throw new Error('GH_TOKEN is not set');
    const headers = { accept: 'application/vnd.github+json', authorization: `Bearer ${env.GH_TOKEN}` };
    const runs = await waitForCi({ api: env.GITHUB_API_URL, repo: env.GITHUB_REPOSITORY, sha, headers, ...io });
    console.log(`CI passed on ${sha}: ${runs.map((run) => run.html_url).join(', ')}`);
  } else if (command === 'publish') {
    console.log(await publishOnce({ version, npmPublish: runNpmPublish }));
  } else if (command === 'listed') {
    listed(await waitForNpm({ version, ...io }));
  } else throw new Error(`unknown command ${command}`);
}

// realpath: with a symlink in the path, a plain comparison is false, and a gate that does nothing would exit 0.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv[2], process.env); } catch (error) {
    console.log(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
