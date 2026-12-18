// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-watchers.mjs /path/to/dsh/lib/bin.js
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

// --- fake OpenAI-compatible model: starts a demo chat, but the profile needs one ---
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
  const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-watchers-')));
  const profile = join(home, 'profiles/web');
  const project = join(home, 'projects', 'acme-web');
  await mkdir(join(profile, 'node_modules'), { recursive: true });
  await mkdir(join(project, 'src'), { recursive: true });
  await writeFile(join(project, 'README.md'), '# acme-web\nA demo project.\n');
  git(project, 'init', '-q', '-b', 'main'); git(project, 'add', '-A'); git(project, 'commit', '-q', '-m', 'Start');
  await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
  await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'watchers-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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

  let child; let log = '';
  const childEnv = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
  delete childEnv.DSH_PDOS_DIR; // the seeded temp-home store must be the one the spawned dsh opens
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3238', '--no-open'], {
    cwd: project, env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  try {
    let url;
    for (let i = 0; i < 200 && !url; i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-2000)}`); url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; if (!url) await pause(250); }
    assert.ok(url, 'test server URL available');
    const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2, colorScheme: process.env.SHOT === '1' ? 'light' : 'dark' });
    await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false,"defaultWorkspace":false,"idleSwitch":false,"notifications":false}'); });
    const page = await context.newPage();
    page.setDefaultTimeout(8000); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url);
    for (const name of [/^Continue$/, /^Configure later$/]) {
      const b = page.getByRole('button', { name });
      if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
    }
    const closeWelcome = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
    if (await closeWelcome.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await closeWelcome.click(); await closeWelcome.waitFor({ state: 'hidden' }); }
    await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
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
      const sw = page.getByRole('switch', { name: 'Watchers', exact: true });
      const rules = '/api/composer-plus.watcher-rules';
      const get = (url) => page.evaluate(async (path) => (await fetch(path)).json(), url);
      const panel = page.locator('[data-watchers]');
      const toggle = async (on) => {
        await settings();
        await sw.waitFor();
        assert.equal(await sw.isChecked(), !on);
        const saved = page.waitForResponse((r) => r.url().endsWith('/api/composer-plus.watchers') && r.request().method() === 'POST');
        await sw.click();
        assert.equal((await (await saved).json()).on, on);
        await back();
      };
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
      await toggle(true);
      await page.locator('[data-composer-input]').click();
      await page.keyboard.type('Review the release checklist');
      await page.keyboard.press('Enter');
      await page.getByText('Done.', { exact: true }).first().waitFor({ timeout: 20000 });
      const entry = page.getByText('Watchers', { exact: true }).first();
      if (!(await entry.isVisible())) await page.locator('button[aria-label*="ight sidebar" i], button[aria-label*="ight panel" i]').first().click();
      await entry.click();
      await panel.waitFor();
      const field = (name) => panel.locator('[name="' + name + '"]');
      await field('workspaceId').selectOption(workspaceId);
      await field('source').selectOption('main');
      await field('action').selectOption('task');
      await field('budget').fill('3');
      await panel.getByText('Watchers work only while dsh is running.').waitFor();
      const draft = field('dedupeKey');
      await draft.fill('release');
      const refresh = await page.waitForRequest((r) => r.url().endsWith(rules) && r.method() === 'GET', { timeout: 15000 });
      assert.ok((await refresh.response())?.ok());
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await draft.inputValue(), 'release');
      assert.ok(await draft.evaluate((el) => document.activeElement === el && !el.disabled));
      const rows = panel.locator('[data-watcher-rule]');
      const add = panel.getByRole('button', { name: 'Add rule' });
      const check = async () => {
        const index = await rows.count();
        await add.click();
        await rows.nth(index).getByRole('button', { name: 'Check now' }).click();
      };
      await check();
      const colors = await add.evaluate((button) => {
        const style = getComputedStyle(button);
        return [style.color, style.backgroundColor, getComputedStyle(button.closest('form')).backgroundColor];
      });
      assert.notEqual(colors[0], colors[1]);
      console.log('Button text, fill, card', colors);
      const notice = panel.locator('[data-watcher-notice]');
      await notice.waitFor();
      const sha = git(project, 'rev-parse', 'HEAD').slice(0, 12);
      assert.ok((await notice.innerText()).includes(sha));
      assert.ok(await panel.evaluate((el) => {
        el.style.width = '250px';
        const fits = el.scrollWidth <= el.clientWidth;
        el.style.removeProperty('width');
        el.scrollTop = 0;
        return fits;
      }), 'narrow sidebar has no horizontal overflow');
      if (process.env.SHOT === '1') {
        const png = join(home, 'watchers.png');
        await page.mouse.move(0, 0);
        await field('workspaceId').evaluate((el) => { el.selectedOptions[0].textContent = 'acme-web'; });
        await panel.evaluate((el) => { el.scrollTop = 0; });
        await panel.screenshot({ path: png });
        const out = join(repo, 'assets/features/watchers.webp');
        execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '600', '0', png, '-o', out]);
        assert.ok((await stat(out)).size <= 61440);
      }
      await check();
      await rows.last().getByText('Already handled').waitFor();
      const state = await get(rules);
      assert.deepEqual(state.rules.map((r) => r.used), [1, 0]);
      assert.equal(state.notices.length, 1);
      assert.ok(state.notices[0].taskId);
      assert.deepEqual((await get(tasks)).tasks.map((t) => [t.id, t.projectId]), [[state.notices[0].taskId, seeded.result.projectId]]);
      await rows.last().getByRole('button', { name: 'Remove' }).click();
      await rows.nth(1).waitFor({ state: 'detached' });
      await toggle(false);
      assert.equal(await page.locator('style').filter({ hasText: '.cpw-feed' }).count(), 0);
      await panel.waitFor({ state: 'detached' });
      assert.equal((await get('/api/composer-plus.watchers')).on, false);
      assert.deepEqual(errors, []);
      console.log('browser-watchers: ok', bin);
      await context.close();
    } catch (error) {
      console.error(error.message.replace(/token=\S+/g, 'token=…'));
      process.exitCode = 1;
    } finally {
      const force = setTimeout(() => child.kill('SIGKILL'), 5000);
      child.kill('SIGTERM');
      if (child.exitCode === null && !child.signalCode) await new Promise((resolve) => child.once('exit', resolve));
      clearTimeout(force);
      await rm(home, { recursive: true, force: true });
    }
} finally { await browser.close(); fake.close(); }
