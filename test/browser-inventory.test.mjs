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
// The shell text of the smoke step runs here for each part of the matrix, with a `node` that only prints its script. So
// each smoke script runs one time for each dsh version, and a script that fails makes its part fail.
const parts = /^        part: \[([^\]]+)\]$/m.exec(workflow)?.[1].split(',').map((value) => value.trim()) ?? [];
const smokeStep = /^          PART: \$\{\{ matrix\.part \}\}\n        run: \|\n((?: {10}.*\n)+)/m.exec(workflow)?.[1] ?? '';
const runPart = (part, red = '') => spawnSync('bash', ['-e', '-c', `node() { echo "$1 $2"; [ "$1" != "$RED" ]; }\n${smokeStep}`],
  { cwd: '/', env: { ...process.env, PART: part, RED: red }, encoding: 'utf8' });
const calls = parts.flatMap((part) => { const { status, stdout } = runPart(part); assert.equal(status, 0, `part ${part}`); return stdout.trim().split('\n'); });
assert.deepEqual(calls.sort(), SMOKE.map((file) => `test/${file} //node_modules/@deepseek-ai/dsh/lib/bin.js`).sort(), 'the parts run each smoke script one time');
for (const file of SMOKE) assert.equal(parts.filter((part) => runPart(part, `test/${file}`).status !== 0).length, 1, `CI is red when ${file} fails`);
assert.equal(runPart('9').status, 1, 'a part without scripts is red');
const dshVersions = /^        dsh: \[([^\]]+)\]$/m.exec(workflow)?.[1].split(',').map((value) => value.trim().replace(/^['"]|['"]$/g, ''));
assert.deepEqual(dshVersions, DSH_VERSIONS, 'the browser job runs each dsh version in the matrix');
assert.match(workflow, /strategy:\s*\n\s+fail-fast: false\s*\n\s+matrix:\s*\n\s+dsh:/, 'the browser matrix keeps each version result');
assert.ok(workflow.includes('@deepseek-ai/dsh@${{ matrix.dsh }}'), 'the browser job installs the matrix dsh version');
for (const file of ['browser-reply-look.mjs', 'browser-dismiss-task.mjs', 'browser-status-refresh.mjs', 'browser-harness-ideas.mjs']) assert.match(readFileSync(new URL(file, import.meta.url), 'utf8'),
  /chromiumSandbox: process\.env\.CP_CHROMIUM_SANDBOX !== '0'/, `${file} keeps the Chromium sandbox on by default`);
console.log(`browser inventory: ok (${SMOKE.length} smoke, ${Object.keys(MANUAL).length} manual, ${onDisk.length} total)`);
