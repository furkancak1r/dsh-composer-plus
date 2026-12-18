// Real-app check of PDOS (Today & tasks) on a throwaway dsh: a fake model, an isolated DSH_HOME,
// one made-up project and three seeded tasks (one waits for an approval, one is ready, one runs).
// It checks that Today shows the three groups, that a task opens the sheet with its acceptance
// criteria, and that Esc closes it.
// PLAYWRIGHT=/path/to/playwright node test/browser-pdos.mjs /path/to/dsh/lib/bin.js
// SHOT=1 also writes assets/features/pdos.webp (English UI, made-up data).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass a dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- fake OpenAI-compatible model: not called by this check, but the profile needs one ---
const fake = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const base = { id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo' };
    res.write(`data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: { role: 'assistant', content: 'Done.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'Demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.com' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'maintenance.auto=false', ...args], { cwd, encoding: 'utf8', env: gitEnv });

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
try {
  const bin = process.argv[2];
  const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-pdos-')));
  const profile = join(home, 'profiles/web');
  const project = join(home, 'projects', 'acme-web');
  await mkdir(join(profile, 'node_modules'), { recursive: true });
  await mkdir(join(project, 'src'), { recursive: true });
  await writeFile(join(project, 'README.md'), '# acme-web\nA demo project.\n');
  git(project, 'init', '-q', '-b', 'main'); git(project, 'add', '-A'); git(project, 'commit', '-q', '-m', 'Start');
  await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
  await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'pdos-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
          - { id: demo, name: Demo model, contextWindow: 100000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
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

  // Seed tasks through the real store (the same commands the Host uses).
  const store = new PdosStore(join(home, 'storages/dsh-composer-plus/pdos'));
  store.open();
  const { projectId } = store.execute({ operationId: 'seed-project', type: 'project.upsert',
    payload: { project: { name: 'Pricing', roots: [project] } } });
  const make = (title, acceptance, projectId) => store.execute({ operationId: `seed-${title}`, type: 'task.create', payload: { title, acceptance, projectId } }).taskId;
  const review = make('Review the pricing page', ['The new plan shows on the pricing page', 'A test covers the old link'], projectId);
  store.execute({ operationId: 'seed-review-ready', type: 'task.transition', payload: { taskId: review, to: 'READY' } });
  store.execute({ operationId: 'seed-review-run', type: 'task.transition', payload: { taskId: review, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: Date.now() + 60000 } } } });
  store.execute({ operationId: 'seed-review-wait', type: 'task.transition', payload: { taskId: review, to: 'WAITING_APPROVAL', reason: 'Approve the deploy line' } });
  const notes = make('Write the release notes', []);
  store.execute({ operationId: 'seed-notes-ready', type: 'task.transition', payload: { taskId: notes, to: 'READY' } });
  const login = make('Fix the login redirect', []);
  store.execute({ operationId: 'seed-login-ready', type: 'task.transition', payload: { taskId: login, to: 'READY' } });
  store.execute({ operationId: 'seed-login-run', type: 'task.transition', payload: { taskId: login, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: Date.now() + 60000 } } } });
  store.close();

  let child; let log = '';
  const childEnv = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
  delete childEnv.DSH_PDOS_DIR; // the seeded temp-home store must be the one the spawned dsh opens
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3208', '--no-open'], {
    cwd: project, env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  try {
    let url;
    for (let i = 0; i < 200 && !url; i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-2000)}`); url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; if (!url) await pause(250); }
    assert.ok(url, 'test server URL available');
    const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' });
    await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false,"defaultWorkspace":false,"idleSwitch":false,"notifications":false}'); });
    const page = await context.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url);
    for (const name of [/^Continue$/, /^Configure later$/]) {
      const b = page.getByRole('button', { name });
      if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
    }
    const closeWelcome = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
    if (await closeWelcome.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await closeWelcome.click(); await closeWelcome.waitFor({ state: 'hidden' }); }
    await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });

    await page.getByRole('button', { name: 'Task board', exact: true }).click();
    await page.locator('[data-cpb-columns]').waitFor({ timeout: 15000 });
    const today = page.locator('[data-cpd-today]');
    const diag = await page.evaluate(async () => {
      const get = async (path) => { const r = await fetch(path); return { status: r.status, body: await r.json().catch(() => null) }; };
      return { sw: await get('/api/composer-plus.pdos'), tasks: await get('/api/composer-plus.pdos-tasks'), toggles: localStorage.getItem('dsh-composer-plus.features'), today: document.querySelectorAll('[data-cpd-today]').length };
    });
    console.log('pdos diagnostics:', JSON.stringify({ sw: diag.sw, tasks: { status: diag.tasks.status, rev: diag.tasks.body?.rev, n: diag.tasks.body?.tasks?.length }, toggles: diag.toggles, today: diag.today }));
    await today.waitFor({ timeout: 15000 });

    const needs = today.locator('[data-cpd-group="needs"]');
    const ready = today.locator('[data-cpd-group="ready"]');
    const running = today.locator('[data-cpd-group="running"]');
    await needs.getByText('Review the pricing page').waitFor();
    await ready.getByText('Write the release notes').waitFor();
    await running.getByText('Fix the login redirect').waitFor();
    assert.match(await today.innerText(), /1 need you · 1 running/);

    if (process.env.SHOT) {
      await page.mouse.move(5, 5); await pause(400);
      const box = await today.boundingBox();
      const png = join(home, 'pdos.png');
      await page.screenshot({ path: png, clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
      const out = join(repo, 'assets/features/pdos.webp');
      execFileSync('cwebp', ['-quiet', '-q', '74', '-resize', String(Math.min(960, Math.round(box.width))), '0', png, '-o', out]);
      console.log(`  shot: assets/features/pdos.webp ${(await stat(out)).size} bytes`);
    }

    await needs.getByText('Review the pricing page').click();
    const sheet = page.locator('[data-cpd-sheet]');
    await sheet.waitFor();
    await sheet.getByText('A test covers the old link').waitFor();
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    const selectProject = async (name) => {
      await page.locator('[data-cpb-project-button]').click();
      await page.locator('[data-cpb-projects-menu] .cpb-nav', { hasText: name }).click();
      await page.locator('[data-composer-plus-board] h1', { hasText: name }).waitFor();
    };
    await selectProject('acme-web');
    assert.deepEqual(await today.locator('.cpd-title').allInnerTexts(), ['Review the pricing page']);
    assert.match(await today.innerText(), /1 need you · 0 running/);
    await today.locator('h2').click();
    await page.keyboard.press('Enter');
    await sheet.getByText('A test covers the old link').waitFor();
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    await selectProject('All projects');
    await running.getByText('Fix the login redirect').waitFor();
    assert.deepEqual(errors, []);
    console.log('browser-pdos: ok');
    await context.close();
  } catch (error) {
    console.error(`FAIL: ${error?.stack ?? error}\n--- dsh log (end) ---\n${log.slice(-3000)}`);
    process.exitCode = 1;
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => (child.exitCode !== null ? r() : child.once('exit', r)));
    if (process.exitCode !== 1) await rm(home, { recursive: true, force: true });
  }
} finally {
  await browser.close();
  fake.close();
}
