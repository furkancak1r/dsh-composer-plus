// Browser-test inventory: every test/browser-*.mjs is accounted for exactly once — either in the CI smoke set
// (run by the `browser` job in .github/workflows/test.yml on each dsh version in its matrix) or in MANUAL with the
// reason it is run by hand. A new browser test must be classified here, so none of them silently stops being run.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const SMOKE = [
  "browser-pdos.mjs",
  "browser-assistant-renew.mjs",
  "browser-suggestions.mjs",
  "browser-reply-look.mjs",
  "browser-dismiss-task.mjs",
  "browser-status-refresh.mjs",
  "browser-harness-ideas.mjs"
];
const DSH_VERSIONS = ['0.2.1-rc.2', '0.3.0-rc.5'];
const MANUAL = {
  "browser-corvid-memory.mjs": "needs the corvidkv package from its private git repo (PYTHONPATH=/path/to/corvidkv); CI cannot clone it",
  "browser-advisor.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-agentbox-ideas.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-approval-card.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-approve-button.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-answers.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-callouts.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-card-answer.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-chat-tasks.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-morning.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-pending.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-pinned.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-reload.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-rollback.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-stay.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-steer.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-subagent-models.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-todos.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant-welcome.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-assistant.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-backup.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-branch-tree.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-canvas-fit.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-canvas-mockup.mjs": "screenshot generator (writes pictures), not a gate",
  "browser-card-stack.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-changes-tree.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-codex-theme.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-complete.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-computer-loading.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-computer-top.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-computers.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-content-search.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-continue-queue.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-damon-projects.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-default-workspace.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-audit-log.mjs": "manual on both dsh RCs: real Settings panel, policy rule, reload, a blocked tool call, audit list/export and cleanup",
  "browser-diagnostics.mjs": "manual on both dsh RCs: real Settings panel, diagnostics metadata panel, export, reload, redaction and cleanup",
  "browser-turn-duration.mjs": "manual on both dsh RCs: real chat turn, hover duration row, switch off/on and cleanup",
  "browser-agent-profiles.mjs": "manual on both dsh RCs: real Settings panel, template profile, reload persistence, a real @mention turn and cleanup",
  "browser-merged-worktree-cleanup.mjs": "manual on both dsh RCs: disposable Git lifecycle with a 65 s active session across the real 60 s sweep, then idle retirement and quarantine checks exceeds the CI smoke budget",
  "browser-durable-jobs.mjs": "manual on both RCs: isolated Git, two dsh restarts, one with SIGKILL and a held model response",
  "browser-export-markdown.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-feature-ideas.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-five-features.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-goal-check.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-grant-ttl.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-header-fit.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-history.mjs": "run manually per its header (PLAYWRIGHT + dsh bin, or a running dsh web URL); outside the time-bounded CI smoke set",
  "browser-idle-cpu.mjs": "performance measurement for local runs, not a CI gate",
  "browser-idle-switch.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-intent-engine.mjs": "separate IntentEngine Python checkout + NumPy, Playwright and two dsh test binaries; read docs/INTENT_ENGINE.md",
  "browser-instruction-check.mjs": "manual on dsh 0.3.0-rc.2: real Settings panel with a demo git project, live report, reload, switch off and cleanup; SHOT=1 writes assets/features/instructionCheck.webp",
  "browser-issue-report.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-keep-focus.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-language.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-load-older.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-long-paste.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-lost-rule.mjs": "manual on dsh 0.3.0-rc.2: real Settings panel with a demo git project whose last commit had an instruction file and a deny rule, live report, reload, switch off and cleanup; SHOT=1 writes assets/features/lostRuleWarning.webp",
  "browser-memory-features.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-memory-typing.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-mobile-connect.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-model-selection.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-outage-resume.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-panel-cap.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-motion.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-panel-narrow.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-panel-shots.mjs": "screenshot generator (writes pictures), not a gate",
  "browser-perf.mjs": "performance measurement for local runs, not a CI gate",
  "browser-planned-steps.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-predict.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-preview-quote.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-process-flow-tab.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-project-memory.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-project-picker.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-prompt-improve.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-question-fit.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-queue-drag.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-queue-edit.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-queue-stop-send.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-quote-menu-speed.mjs": "performance measurement for local runs, not a CI gate",
  "browser-quote-menu.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-readme-anchors.mjs": "needs github.com (renders the READMEs through the GitHub Markdown API)",
  "browser-recent-finished.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-recent-tree.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-remote-copy.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-reply-images.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-reply-order.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-reply-open.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-reply-quote.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-reply-pages.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-reply-scroll.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-resume-queue.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-resume-restart.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-review-lock.mjs": "manual on dsh 0.3.0-rc.2: real review-lock Settings switch, real after_review chats with a fake model and a fake git repo (clear pass, changed file, missing/ambiguous verdict, switch off), reload and cleanup; SHOT=1 writes assets/features/reviewLock.webp",
  "browser-test-gate.mjs": "manual on dsh 0.2.1-rc.2 and 0.3.0-rc.5: real test-gate Settings switch and project row, real chats with a fake model and a fake git repo with a bare remote (test fails, passes, runs once, no test command, merge without a test, switch off), reload and cleanup; SHOT=1 writes assets/features/testGate.webp",
  "browser-running-filter.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-settings-shots.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-sidebar-projects.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-project-pin.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-six-features.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-status-canvas.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-status-order.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-subagent-running.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-summary-cards.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-t3code-ideas.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-task-board.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-turkish-skill.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-turn-rollback.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-untangle-codebase.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-watchers.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside time-bounded CI smoke set",
  "browser-whats-new.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-window-size.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set",
  "browser-worktree-chats.mjs": "run manually per its header (PLAYWRIGHT + dsh bin); outside the time-bounded CI smoke set"
};

const onDisk = readdirSync(new URL('./', import.meta.url)).filter((f) => f.startsWith('browser-') && f.endsWith('.mjs') && f !== 'browser-inventory.test.mjs').sort();
const classified = [...SMOKE, ...Object.keys(MANUAL)];
assert.equal(new Set(classified).size, classified.length, 'no browser test is classified twice');
assert.deepEqual([...classified].sort(), onDisk, 'every browser test is in the smoke set or MANUAL (and nothing extra)');
for (const [file, reason] of Object.entries(MANUAL)) assert.ok(reason.trim() !== '', `${file}: a manual reason`);
const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
// The shell text of a step of test.yml runs here with functions that only print their arguments (GitHub runs `bash -e`).
// The empty PATH stops each other command: `npm test` also runs on the developer's Mac and in the publish job.
const runStep = (name, functions, env) => {
  const text = /run: \|\n((?: {10}.*\n)+)/.exec(workflow.split(`- name: ${name}`)[1])[1].replaceAll('${{ matrix.dsh }}', 'X');
  const { status, stdout } = spawnSync('/bin/bash', ['-e', '-c', `${functions}\n${text}`], { cwd: '/', env: { PATH: '', ...env }, encoding: 'utf8' });
  return { status, lines: stdout.trim().split('\n') };
};
assert.deepEqual(runStep('Browser smoke tests', 'node() { uname; }', { PART: '1' }), { status: 127, lines: [''] }, 'a command without a function does not run');
// Each smoke script runs one time for each dsh version, and a script that fails makes its part fail.
const parts = /^        part: \[([^\]]+)\]$/m.exec(workflow)?.[1].split(',').map((value) => value.trim()) ?? [];
const runPart = (part, red = '') => runStep('Browser smoke tests', 'node() { echo "$1 $2"; [ "$1" != "$RED" ]; }', { PART: part, RED: red });
const calls = parts.flatMap((part) => { const { status, lines } = runPart(part); assert.equal(status, 0, `part ${part}`); return lines; });
assert.deepEqual(calls.sort(), SMOKE.map((file) => `test/${file} //node_modules/@deepseek-ai/dsh/lib/bin.js`).sort(), 'the parts run each smoke script one time');
for (const file of SMOKE) assert.equal(parts.filter((part) => runPart(part, `test/${file}`).status !== 0).length, 1, `CI is red when ${file} fails`);
assert.equal(runPart('9').status, 1, 'a part without scripts is red');
assert.ok(workflow.includes('PART: ${{ matrix.part }}'), 'the smoke step gets the part of the matrix');
// The YAML around the shell text must not skip a part or a step, or hide a failure.
const browserJob = workflow.split(/^  browser:$/m)[1].split(/^  [\w-]+:$/m)[0];
const SKIPS = /^ +(?:- )?(?:if|continue-on-error|exclude|include):/m;
assert.doesNotMatch(browserJob, SKIPS, 'the browser job skips nothing and hides no failure');
for (const line of ['    continue-on-error: true', '        exclude:', '        include:', '      - if: matrix.part != 4', '        if: matrix.part != 4']) assert.match(`${browserJob}${line}\n`, SKIPS, line);
for (const [, id] of browserJob.matchAll(/steps\.([\w-]+)\.outputs/g)) assert.ok(browserJob.includes(`- id: ${id}\n`), `the step ${id} exists`);
assert.ok(browserJob.includes('DEBS_CACHED: ${{ steps.debs.outputs.cache-hit }}'), 'the install step knows if the cache has the packages');
// The system packages come from the cache only when the cache has all of them. Otherwise apt gets them, as without a cache.
const install = (cached, red = '') => runStep('Install browser test tools', ['npm', 'npx', 'sudo', 'mkdir', 'cp', 'rm'].map((name) => `${name}() { echo "${name} $*"; [ "${name} $*" != "$RED" ]; }`).join('\n'),
  { HOME: '/h', DEBS_CACHED: cached, RED: red });
const NPM = 'npm i --no-save playwright @deepseek-ai/dsh@X';
const DPKG = 'sudo dpkg -i /h/debs/*.deb';
const CHECK = 'npx playwright install-deps --dry-run chromium';
const APT = ['sudo apt-get update', 'sudo apt-get --fix-broken install -y', 'npx playwright install-deps chromium', 'mkdir -p /h/debs', 'cp /var/cache/apt/archives/*.deb /h/debs'];
const BROWSER = 'npx playwright install --only-shell chromium';
assert.deepEqual(install('true'), { status: 0, lines: [NPM, DPKG, CHECK, 'The system packages came from the cache', BROWSER] }, 'a cache hit does not use the mirror');
assert.deepEqual(install(''), { status: 0, lines: [NPM, ...APT, BROWSER] }, 'no cache');
assert.deepEqual(install('true', DPKG), { status: 0, lines: [NPM, DPKG, ...APT, BROWSER] }, 'a damaged package in the cache');
assert.deepEqual(install('true', CHECK), { status: 0, lines: [NPM, DPKG, CHECK, ...APT, BROWSER] }, 'a package that the cache does not have');
assert.deepEqual(install('', APT[4]), { status: 0, lines: [NPM, ...APT, 'rm -rf /h/debs', BROWSER] }, 'a failed copy leaves no part of the packages for the cache');
for (const red of [NPM, ...APT.slice(0, 3), BROWSER]) assert.notEqual(install('', red).status, 0, `CI is red when "${red}" fails`);
const dshVersions = /^        dsh: \[([^\]]+)\]$/m.exec(workflow)?.[1].split(',').map((value) => value.trim().replace(/^['"]|['"]$/g, ''));
assert.deepEqual(dshVersions, DSH_VERSIONS, 'the browser job runs each dsh version in the matrix');
assert.match(workflow, /strategy:\s*\n\s+fail-fast: false\s*\n\s+matrix:\s*\n\s+dsh:/, 'the browser matrix keeps each version result');
assert.ok(workflow.includes('@deepseek-ai/dsh@${{ matrix.dsh }}'), 'the browser job installs the matrix dsh version');
for (const file of ['browser-reply-look.mjs', 'browser-dismiss-task.mjs', 'browser-status-refresh.mjs', 'browser-harness-ideas.mjs']) assert.match(readFileSync(new URL(file, import.meta.url), 'utf8'),
  /chromiumSandbox: process\.env\.CP_CHROMIUM_SANDBOX !== '0'/, `${file} keeps the Chromium sandbox on by default`);
// Fixed waits: `await` of a wait of 500 ms or more. The old ones stay, and a new one needs a reason. When you remove some,
// lower the limit. A comment, a string and a time limit in Promise.race do not count.
// ponytail: patterns, not a parser. If a limit below hides real waits, use a parser (a new dev dependency).
// - Not counted: a computed time (`pause(WAIT + 500)`), a wait inside a template string, `Promise.all([pause(500)])` and
//   `setTimeout(() => r(), 500)`.
// - A template string inside a template string reads as code, so a wait in its text counts.
// - A regular expression after `)`, `+` or a word other than `return` reads as code. A quote in it can hide the code after it.
const MAX_FIXED_WAITS = 475;
const NOT_CODE = /\/\/.*|\/\*[^]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[^]|[^`\\])*`|(?<=(?:[(,=:[!&|?{};>]|\breturn)\s*)\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\//g;
const REASON = /^\/\/.*\bfixed wait: *\S/;
const WAIT = /\bawait\s+(?:(?:[\w$]+(?:\[\d+\])?\??\.)*(?:pause|sleep|delay|wait|waitForTimeout|setTimeout)\(|new\s+Promise\(\(?(\w+)(?:\s*,\s*\w+)?\)?\s*=>\s*\{?\s*setTimeout\(\s*\1\s*,)\s*([\d_]+(?:e\d+)?)\s*[,)]/g;
const fixedWaits = (source) => [...source.replace(NOT_CODE, (text) => text.replace(/.+/g, REASON.test(text) ? '\0' : /^\/[/*]/.test(text) ? ' ' : '""')).replace(/.*\0.*/g, '').matchAll(WAIT)]
  .filter((match) => Number(match[2].replaceAll('_', '')) >= 500).length;
const checkWaits = (sources, limit) => {
  const count = sources.reduce((sum, source) => sum + fixedWaits(source), 0);
  assert.ok(count <= limit, `${count} fixed waits of 500 ms or more in test/browser-*.mjs, the limit is ${limit}. Wait for a condition (for example locator.waitFor), or write "// fixed wait: <reason>" at the end of the line where the wait starts`);
  return count;
};
for (const [source, count] of [
  ['await pause(500);', 1], ['await pause(499);', 0], ['await page.waitForTimeout(1_500);', 1], ['await pause(600); await pause(300); await pause(700);', 2],
  ['await sleep(500);', 1], ['await delay(500);', 1], ['await wait(500);', 1], ['await pause(1e3);', 1], ['await pages[0].waitForTimeout(500);', 1], ['await page?.waitForTimeout(500);', 1],
  ['await new Promise((r) => setTimeout(r, 1000));', 1], ['await new Promise((resolve) => { setTimeout(resolve, 3000); });', 1], ['await setTimeout(1000);', 1],
  ['await new Promise((resolve, reject) => setTimeout(resolve, 1000));', 1], ['await new Promise((r) => setTimeout(other, 1000));', 0],
  ["await new Promise((r) => { child.once('exit', r); setTimeout(r, 5000); });", 0], ['await Promise.race([exited, pause(15000)]);', 0], ['const pause = (ms) => new Promise((r) => setTimeout(r, ms));', 0],
  ['// await pause(500);', 0], ['/* a\n * await pause(500);\n */', 0], ["say('await pause(500)');", 0], ['say("await pause(500)");', 0], ['say(`a\nawait pause(500)`);', 0],
  ['/* a */ await pause(500); /* b */', 1], ['await pause(/* ms */ 500);', 1], ['await pause(\n  // the timer\n  500);', 1],
  ["go('https://example.com'); await pause(500);", 1], ["say('it\\'s'); await pause(500); // '", 1],
  ['x.replace(/[/`\'"]/g, y); await pause(500); // `', 1], ['x.replace(/[`\'"]/g, y); await pause(500); // `', 1], ['return /`/.test(x) || await pause(500); // `', 1],
  ['await pause(500); // fixed wait: the timer of the page is 500 ms', 0], ['await pause(500); // the timer, fixed wait: 500 ms', 0], ['await pause(500); // fixed wait:', 1],
  ['await pause(500); // unfixed wait: x', 1], ['await pause(500); /* fixed wait: the timer */', 1], ['/* fixed wait: x\n */ await pause(500);', 1],
  ['await pause(500); // wait', 1], ["await pause(500); say('// fixed wait: no comment');", 1], ['// fixed wait: only for its own line\nawait pause(500);', 1],
]) assert.equal(fixedWaits(source), count, source);
const sources = onDisk.map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'));
const waits = checkWaits(sources, MAX_FIXED_WAITS);
// With the count of the real files as the limit: one more is red, the same, fewer and one more with a reason are green.
assert.throws(() => checkWaits([...sources, 'await pause(500);'], waits), /fixed waits of 500 ms or more/, 'one more wait is red');
assert.equal(checkWaits(sources, waits), waits, 'the same number is green');
assert.equal(checkWaits(['await pause(500);'], 2), 1, 'fewer waits are green');
assert.equal(checkWaits([...sources, 'await pause(500); // fixed wait: the timer of the page'], waits), waits, 'one more wait with a reason is green');
console.log(`browser inventory: ok (${SMOKE.length} smoke, ${Object.keys(MANUAL).length} manual, ${onDisk.length} total, ${waits} of at most ${MAX_FIXED_WAITS} fixed waits)`);
