// PLAYWRIGHT=/path/to/playwright node test/browser-durable-jobs.mjs /path/to/dsh/lib/bin.js
// Optional: SHOT=1 FEATURE=durableJobs or SHOT=1 FEATURE=loginRunner. One English demo image per run.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass a dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shot = process.env.SHOT === '1' ? process.env.FEATURE : '';
assert.ok(['', 'durableJobs', 'loginRunner'].includes(shot), 'Select exactly one FEATURE for SHOT=1');
const api = '/api/composer-plus.';
const calls = [];
const errors = [];
let phase = 'initial';
const prefix = 'Read-only investigation. Propose a plan only. Do not modify files or external systems. Local main at ';
const until = async (read, what) => {
  for (let i = 0; i < 160; i++) {
    const value = await read();
    if (value) return value;
    await pause(125);
  }
  throw new Error('Timed out waiting for ' + what);
};

// Only the demo plan requests count. Titles, suggestions and the seed chat do not.
const fake = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const base = { id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo' };
    const send = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta, finish_reason }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } })}\n\n`);
    const parsed = JSON.parse(body);
    const messages = parsed.messages ?? [];
    const prompt = messages.find((m) => m.role === 'user' && JSON.stringify(m.content).includes(prefix));
    const plan = prompt && parsed.tools?.some((t) => t.function.name === 'read');
    if (plan) {
      calls.push({ phase, max: parsed.max_tokens ?? parsed.max_completion_tokens,
        mode: messages.some((m) => m.role === 'system' && JSON.stringify(m.content).includes('You are in plan mode.')),
        prompt: JSON.stringify(prompt.content) });
      if (phase === 'crash') return; // SIGKILL while the model still owes its first response
      if (phase === 'budget' && calls.filter((c) => c.phase === phase).length <= 4) {
        send({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_read_' + calls.length, type: 'function',
          function: { name: 'read', arguments: JSON.stringify({ file_path: 'README.md', limit: calls.length }) } }] });
        send({}, 'tool_calls');
        return res.end('data: [DONE]\n\n');
      }
    }
    send({ role: 'assistant', content: plan ? 'Review the updated main branch.' : 'Done.' });
    send({}, 'stop');
    res.write('data: [DONE]\n\n');
    res.end();
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'Demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.com' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'maintenance.auto=false', ...args], { cwd, encoding: 'utf8', env: gitEnv });

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
const bin = process.argv[2];
const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-jobs-')));
const profile = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
await mkdir(join(profile, 'node_modules'), { recursive: true });
await mkdir(join(project, 'src'), { recursive: true });
await writeFile(join(project, 'README.md'), '# acme-web\nA demo project.\n');
git(project, 'init', '-q', '-b', 'main'); git(project, 'add', '-A'); git(project, 'commit', '-q', '-m', 'Start');
await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'jobs-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
await writeFile(join(profile, 'cordis.yml'), '[]\n');
await writeFile(join(profile, 'cordis.patch.yml'), `- id: ui-settings-general
  name: "@deepseek-ai/dsh-client-ui-settings-general"
  config:
    welcomeNoticeVersion: 2026-09-28.1
- id: llm-pi-ai
  config:
    providers:
      demo:
        displayName: Demo
        api: openai-completions
        baseURL: http://127.0.0.1:${fakePort}/v1
        apiKeyEnv: DEMO_KEY
        retryPolicy: { mode: normal, maxRetries: 0 }
        models:
          - { id: demo, name: Demo model, contextWindow: 100000, maxTokens: 4096, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
const workspaceId = randomUUID();
const now = new Date().toISOString();
await mkdir(join(home, 'storages/dsh-composer-plus'), { recursive: true });
await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
  global: { initialized: true, workspaceIds: [workspaceId], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspaceId },
  tables: { workspaces: { [workspaceId]: { path: project, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
await writeFile(join(home, 'storages/dsh-composer-plus/pdos-switch.json'), JSON.stringify({ on: true }));
const sha = git(project, 'rev-parse', 'HEAD').slice(0, 12);
const png = join(home, 'shot.png');
let child, context, page, loginReads = 0;
async function stop(signal) {
  if (child && child.exitCode === null && !child.signalCode) {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    const force = setTimeout(() => child.kill('SIGKILL'), 15000);
    try { child.kill(signal); await exited; } finally { clearTimeout(force); }
    if (signal === 'SIGKILL') assert.equal(child.signalCode, signal);
    else assert.equal(child.exitCode, 0, 'graceful SIGTERM');
  }
  await context?.close();
  fake.closeAllConnections();
}
async function start() {
  let log = '';
  const childEnv = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
  delete childEnv.DSH_PDOS_DIR; // the seeded temp-home store must be the one the spawned dsh opens
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '38906', '--no-open'], {
    cwd: project, env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  let url;
  for (let i = 0; i < 200 && !url; i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-900).replace(/token=\S+/g, "token=…")}`); url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; if (!url) await pause(250); }
  assert.ok(url, 'test server URL available');
  context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: shot === 'durableJobs' ? 1650 : 950 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false,"defaultWorkspace":false,"idleSwitch":false,"notifications":false}'); });
  page = await context.newPage();
  await context.route('**/api/composer-plus.login-runner', (route) => {
    if (route.request().method() !== 'GET') {
      errors.push('Unexpected login mutation');
      return route.abort();
    }
    loginReads++;
    return route.fulfill({ json: { supported: shot === 'loginRunner', profile: 'web', on: false } });
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  if (phase === 'restart') {
    await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
    return;
  }
  for (const name of [/^Continue$/, /^Configure later$/]) {
    const b = page.getByRole('button', { name });
    if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
  }
  const closeWelcome = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
  if (await closeWelcome.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await closeWelcome.click(); await closeWelcome.waitFor({ state: 'hidden' }); }
  await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
}
const settings = async () => {
  const direct = page.getByRole('button', { name: 'Settings', exact: true });
  if (await direct.isVisible()) await direct.click();
  else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
  await page.getByText('Composer Plus', { exact: true }).click();
  await page.locator('[data-composer-plus-settings]').waitFor();
};
const back = async () => {
  const overlay = page.locator('[class*="_overlay"]').filter({ has: page.locator('[data-composer-plus-settings]') });
  const button = overlay.getByRole('button', { name: /^Close$/ });
  if (await button.count()) await button.first().click(); else await page.keyboard.press('Escape');
  await overlay.waitFor({ state: 'detached' }); await pause(400);
};
const get = (name) => page.evaluate(async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw Error('GET ' + url + ' failed: ' + response.status);
  return response.json();
}, api + name);
const jobs = async () => (await get('jobs?workspaceId=' + workspaceId + '&offset=0&limit=50')).jobs;
const waitJob = (id, state) => until(async () => (await jobs()).find((j) => j.id === id && j.state === state), state + ' job');
const toggle = async (name, route, on) => {
  const sw = page.getByRole('switch', { name, exact: true });
  await sw.waitFor();
  assert.equal(await sw.isChecked(), !on);
  const saved = page.waitForResponse((r) => r.url().endsWith(api + route) && r.request().method() === 'POST');
  await sw.click();
  assert.equal((await (await saved).json()).on, on);
};
const watcher = () => page.locator('[data-watchers]');
const check = async (action, key) => {
  const panel = watcher();
  const rows = panel.locator('[data-watcher-rule]');
  await panel.locator('[name=action]').selectOption(action);
  await panel.locator('[name=dedupeKey]').fill(key);
  const index = await rows.count();
  await panel.getByRole('button', { name: 'Add rule' }).click();
  const row = rows.nth(index);
  const checked = page.waitForResponse((r) => r.url().endsWith(api + 'watcher-rules') && r.request().postDataJSON()?.action === 'check');
  await row.getByRole('button', { name: 'Check now' }).click();
  const rule = (await (await checked).json()).rules.at(-1);
  assert.equal(rule.error, '');
  return rule;
};
const capture = async (locator) => {
  await page.mouse.move(0, 0);
  await locator.scrollIntoViewIfNeeded();
  await locator.screenshot({ path: png, animations: 'disabled' });
};
try {
  await start();
  await settings();
  const login = page.getByRole('switch', { name: 'Start dsh at login', exact: true });
  const hint = page.locator('[data-job-setting=loginRunner]');
  await hint.getByText(shot === 'loginRunner' ? /next login .*Web/ : /Unavailable here/).waitFor();
  assert.equal(await login.isChecked(), false);
  assert.equal(await login.isDisabled(), shot !== 'loginRunner');
  assert.ok(loginReads > 0);
  if (shot === 'loginRunner') {
    // Exclude the previous feature thumbnail from its own Settings screenshot.
    const row = hint.locator('xpath=../..');
    await row.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const box = await row.boundingBox();
    const { x } = await hint.boundingBox();
    await page.screenshot({ path: png, animations: 'disabled',
      clip: { x, y: box.y, width: box.x + box.width - x, height: box.height } });
  }
  // Both are on by default. Each switch changes only its own state.
  assert.equal((await get('durable-jobs')).on, true);
  assert.equal((await get('watchers')).on, true);
  await toggle('Durable jobs', 'durable-jobs', false);
  assert.equal((await get('watchers')).on, true);
  await toggle('Watchers', 'watchers', false);
  await toggle('Durable jobs', 'durable-jobs', true);
  assert.equal((await get('watchers')).on, false);
  assert.deepEqual(await jobs(), []);
  await toggle('Watchers', 'watchers', true);
  await back();
  const tasks = '/api/composer-plus.pdos-tasks';
  const seeded = await page.evaluate(async ({ tasks, project }) => {
    const response = await fetch(tasks, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ operationId: 'demo-project', type: 'project.upsert',
        payload: { project: { name: 'acme-web', roots: [project], autonomy: 2 } } }),
    });
    return response.json();
  }, { tasks, project });
  assert.ok(seeded.result?.projectId, JSON.stringify(seeded));
  await page.locator('[data-composer-input]').click();
  await page.keyboard.type('Review the release checklist');
  await page.keyboard.press('Enter');
  await page.getByText('Done.', { exact: true }).first().waitFor({ timeout: 20000 });
  const entry = page.getByText('Watchers', { exact: true }).first();
  if (!(await entry.isVisible())) await page.locator('button[aria-label*="ight sidebar" i], button[aria-label*="ight panel" i]').first().click();
  await entry.click();
  const panel = watcher();
  await panel.waitFor();
  const field = (name) => panel.locator('[name="' + name + '"]');
  await field('workspaceId').selectOption(workspaceId);
  await field('source').selectOption('main');
  await field('action').selectOption('task');
  await field('budget').fill('3');
  await check('task', 'release');
  assert.equal((await check('task', 'release')).reason, 'Already handled');
  const [task] = await jobs();
  assert.ok(task.taskId && task.state === 'done');
  const verifyTask = async () => assert.deepEqual((await get('pdos-tasks')).tasks.map((t) => [t.id, t.projectId]), [[task.taskId, seeded.result.projectId]]);
  await verifyTask();
  assert.equal(calls.length, 0);
  phase = 'complete';
  await check('plan', 'complete');
  const [plan] = await jobs();
  const finished = await waitJob(plan.id, 'done');
  assert.ok(finished.sessionId);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].mode && calls[0].prompt.includes(prefix + sha));
  assert.equal(calls[0].max, 2048);
  assert.equal(finished.tokensReserved, calls[0].max);
  console.log('Scoped task and metered plan completed');
  phase = 'budget';
  await check('plan', 'budget');
  const [budget] = await jobs();
  const exhausted = await waitJob(budget.id, 'blocked');
  assert.equal(exhausted.reason, 'output budget');
  assert.equal(exhausted.tokensReserved, exhausted.budget.maxTokens);
  assert.deepEqual(calls.filter((c) => c.phase === phase).map((c) => c.max), [2048, 2048, 2048, 2048]);
  console.log('Output budget stopped the fifth model request');

  phase = 'crash';
  await check('plan', 'interrupted');
  await until(() => calls.some((c) => c.phase === 'crash'), 'pending model request');
  const [interrupted] = await jobs();
  assert.equal(interrupted.state, 'running');
  await check('notify', 'cancel');
  const [cancel] = await jobs();
  assert.equal(cancel.state, 'queued');
  await check('notify', 'recover');
  const [recover] = await jobs();
  assert.equal(recover.state, 'queued');
  await page.getByRole('button', { name: 'New tab', exact: true }).click();
  await page.getByText('Activity', { exact: true }).filter({ visible: true }).first().click();
  const activity = page.locator('[data-jobs=activity]');
  await activity.locator('[data-jobs-project]').selectOption(workspaceId);
  const card = (id) => activity.locator('[data-job-id="' + id + '"]');
  const action = async (id, name, state) => {
    await card(id).locator('[data-job-action=' + name + ']').click();
    await activity.locator('[data-job-id="' + id + '"][data-job-state=' + state + ']').waitFor();
  };
  await action(cancel.id, 'pause', 'waiting');
  await action(cancel.id, 'resume', 'queued');
  await action(cancel.id, 'cancel', 'cancelled');
  await card(cancel.id).locator('summary').click();
  await card(cancel.id).getByText(/paused/).waitFor();
  await page.getByRole('button', { name: 'Task board', exact: true }).click();
  const board = page.locator('[data-jobs=board]');
  await board.locator('[data-job-id="' + task.id + '"]').waitFor();
  assert.match(await page.locator('[data-cpb-project-button]').innerText(), /acme-web/);
  if (shot === 'durableJobs') await capture(board);
  console.log('Activity controls and board project verified');
  phase = 'restart';
  await stop('SIGKILL');
  await start();
  await waitJob(recover.id, 'done');
  const verify = async () => {
    await verifyTask();
    const list = await jobs();
    assert.equal(list.length, 6);
    const byId = (id) => list.find((j) => j.id === id);
    assert.equal(byId(task.id).taskId, task.taskId);
    assert.equal(byId(plan.id).sessionId, finished.sessionId);
    assert.equal(byId(cancel.id).state, 'cancelled');
    assert.equal(byId(recover.id).state, 'done');
    assert.ok(['blocked', 'cancelled'].includes(byId(interrupted.id).state));
    assert.equal(byId(interrupted.id).sessionId, interrupted.sessionId);
    const notices = (await get('watcher-rules')).notices;
    assert.equal(notices.length, 3);
    assert.equal(notices.filter((n) => n.taskId === task.taskId).length, 1);
    assert.equal(notices.filter((n) => n.sessionId === finished.sessionId).length, 1);
    assert.equal(calls.length, 6, 'no duplicate model calls or overspending');
  };
  await verify();
  console.log('SIGKILL recovery verified');
  await stop('SIGTERM');
  await start();
  await pause(5500);
  await verify();
  await settings();
  await toggle('Durable jobs', 'durable-jobs', false);
  await toggle('Watchers', 'watchers', false);
  await back();
  await page.getByRole('button', { name: 'Task board', exact: true }).click();
  await page.locator('[data-cpb-columns]').waitFor();
  assert.equal(await page.locator('[data-jobs]').count(), 0);
  assert.equal((await get('durable-jobs')).on, false);
  assert.deepEqual(errors, []);
  if (shot) {
    const out = join(repo, 'assets/features/' + shot + '.webp');
    execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '1000', '0', png, '-o', out]);
    assert.ok((await stat(out)).size <= 61440);
  }
  console.log('SIGTERM recovery and cleanup verified', bin);
} catch (error) {
  if (page && !page.isClosed()) console.error('Jobs:', (await jobs().catch(() => [])).map(({ kind, state, reason, lastError }) => [kind, state, reason, lastError]), 'Model calls:', calls.map((c) => [c.phase, c.max]));
  throw error;
} finally {
  try { await stop('SIGTERM'); }
  finally {
    fake.close(); fake.closeAllConnections();
    await browser.close();
    await rm(home, { recursive: true, force: true });
  }
}
