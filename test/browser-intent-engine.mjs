// Isolated real dsh browser check against the private standalone local engine.
// INTENTENGINE_ROOT=/path/to/intent-engine PLAYWRIGHT=/path/to/playwright \
// node test/browser-intent-engine.mjs /path/to/dsh/lib/bin.js ...
// SHOT=1 updates only assets/features/advisor.webp (English, synthetic inputs).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const root = process.env.INTENTENGINE_ROOT;
const bins = process.argv.slice(2).map((p) => resolve(p));
if (!root || !process.env.PLAYWRIGHT || !bins.length) throw new Error('Set INTENTENGINE_ROOT and PLAYWRIGHT, and pass dsh bin(s)');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT);
const temp = await mkdtemp(join(tmpdir(), 'cp-ie-browser-'));
const engineHome = join(temp, 'engine');
const previewToken = randomBytes(33).toString('base64url');
const env = { PATH: process.env.PATH, HOME: temp, TMPDIR: temp,
  LANG: 'en_US.UTF-8', OPENBLAS_NUM_THREADS: '1', VECLIB_MAXIMUM_THREADS: '1', OMP_NUM_THREADS: '1',
  PYTHONDONTWRITEBYTECODE: '1', INTENTENGINE_PREVIEW_TOKEN: previewToken };
const engineEnv = { ...env, INTENTENGINE_TOKEN: randomBytes(33).toString('base64url') };
const python = process.env.PYTHON3 ?? 'python3';
const readOutput = (child, ready, title) => new Promise((promise, reject) => {
  const line = createInterface({ input: child.stdout });
  const abort = AbortSignal.timeout(30000);
  abort.addEventListener('abort', () => reject(new Error('Timeout waiting for ' + title)), { once: true });
  child.once('error', () => reject(new Error('Failed to start ' + title)));
  child.once('exit', (code) => reject(new Error(title + ' exited ' + code)));
  line.on('line', (l) => { const match = ready(l); if (match !== null) promise(match); });
});
const stop = async (child) => {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  const timer = setTimeout(() => child.kill('SIGKILL'), 2500);
  try { await exited; } finally { clearTimeout(timer); }
};
const port = async () => {
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const number = server.address().port;
  await new Promise((r) => server.close(r));
  return number;
};
const open = async (page) => {
  for (const name of [/^Continue$/, /^Configure later$/]) {
    const b = page.getByRole('button', { name });
    if (await b.waitFor({ timeout: 1300 }).then(() => true, () => false)) await b.click();
  }
  const welcome = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
  if (await welcome.waitFor({ timeout: 1300 }).then(() => true, () => false)) await welcome.click();
  await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  if (await settings.isVisible()) await settings.click();
  else {
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    await page.getByRole('menuitem', { name: /^Settings/ }).click();
  }
  await page.getByText('Composer Plus', { exact: true }).click();
  await page.locator('[data-composer-plus-settings]').waitFor({ timeout: 12000 });
  const filter = page.locator('[data-composer-plus-settings]').getByRole('searchbox').first();
  if (await filter.isVisible()) await filter.fill('Advisor');
  try { await page.locator('[data-composer-plus-intent-engine]').waitFor({ timeout: 12000 }); }
  catch (error) {
    const host = await page.evaluate(async () => {
      const r = await fetch('/api/composer-plus.intent-engine-status');
      return { status: r.status, enabled: (await r.json().catch(() => ({}))).enabled ?? null };
    }).catch(() => ({ status: null, enabled: null }));
    const advisor = await page.locator('[data-composer-plus-help="advisor"]').count();
    throw Error('Preview missing: Host ' + JSON.stringify(host) + ', Advisor row ' + advisor, { cause: error });
  }
};

let engine, browser;
try {
  execFileSync(python, ['-B', '-m', 'intentengine', '--home', engineHome, 'bootstrap'], { cwd: root, env: engineEnv, timeout: 12000 });
  engine = spawn(python, ['-B', '-m', 'intentengine', '--home', engineHome, 'serve', '--port', '0'],
    { cwd: root, env: engineEnv, stdio: ['ignore', 'pipe', 'ignore'] });
  const enginePort = await readOutput(engine, (line) => line.match(/"port": (\d+)/)?.[1] ?? null, 'IntentEngine');
  const probe = JSON.parse(execFileSync(python, ['-B', '-m', 'intentengine', '--home', engineHome,
    'preview-check', '--port', enginePort], { cwd: root, env, timeout: 15000, encoding: 'utf8' }));
  assert.ok(probe.conformant && probe.scope === 'preview' && probe.execution_allowed === false);
  const options = { headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' };
  if (process.env.CP_CHROMIUM_PATH) options.executablePath = process.env.CP_CHROMIUM_PATH;
  browser = await chromium.launch(options);
  for (const [i, bin] of bins.entries()) {
    const home = join(temp, 'dsh-' + i);
    const profile = join(home, 'profiles', 'web');
    const demo = join(home, 'demo-app');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await mkdir(join(home, 'storages'), { recursive: true });
    await mkdir(demo);
    await symlink(repo, join(profile, 'node_modules', 'dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'intent-engine-preview-test', private: true,
      dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    await writeFile(join(profile, 'cordis.patch.yml'), [
      '- id: ui-settings-general', '  name: "@deepseek-ai/dsh-client-ui-settings-general"',
      '  config:', '    welcomeNoticeVersion: 2026-09-28.1', '',
    ].join('\n'));
    const workspaceId = randomUUID(), now = new Date().toISOString();
    await writeFile(join(home, 'storages', 'workspace.json'), JSON.stringify({
      unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [workspaceId], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspaceId },
      tables: { workspaces: { [workspaceId]: { path: demo, title: 'demo-app', sessionIds: [], createdAt: now, updatedAt: now } } },
    }));
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', String(await port()), '--no-open'], {
      cwd: demo, env: { ...env, DSH_HOME: home, COMPOSER_PLUS_INTENTENGINE: '1',
        COMPOSER_PLUS_INTENTENGINE_PORT: enginePort, COMPOSER_PLUS_INTENTENGINE_MODEL_SHA256: probe.model_version,
        COMPOSER_PLUS_INTENTENGINE_POLICY_SHA256: probe.policy_sha256, npm_config_update_notifier: 'false' },
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let context;
    try {
      const url = await readOutput(child, (line) => line.match(/http:\/\/\S*token=\S+/)?.[0] ?? null, 'test harness');
      const origin = new URL(url).origin;
      context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'light' });
      await context.route('**/*', async (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await context.addInitScript(() => localStorage.setItem('dsh-composer-plus.features',
        JSON.stringify({ autoUpdate: false, worktreeChats: false, advisor: false })));
      const page = await context.newPage();
      const jsErrors = [];
      page.on('pageerror', (e) => jsErrors.push(e.name));
      await page.goto(url);
      await open(page);
      const panel = page.locator('[data-composer-plus-intent-engine]');
      const preview = panel.getByRole('button', { name: 'Preview next action' });
      const status = panel.getByRole('status');
      const payloads = [];
      page.on('request', (r) => {
        if (r.url().endsWith('/api/composer-plus.intent-engine') && r.method() === 'POST') payloads.push(r.postDataJSON());
      });
      assert.equal(payloads.length, 0);
      await preview.click();
      await status.getByText(/^(ANALYZE_FAILURE|INSPECT_CODE)$/).waitFor();
      assert.deepEqual(payloads, [{ issue: 'test', phase: 'start', goal: 'fix' }]);
      if (process.env.SHOT === '1' && i === bins.length - 1) {
        const png = join(temp, 'advisor.png');
        await panel.scrollIntoViewIfNeeded();
        const advisorRow = panel.locator('../..');
        await advisorRow.screenshot({ path: png });
        const shot = join(repo, 'assets', 'features', 'advisor.webp');
        execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', png, '-vf', "scale='min(880,iw)':-1",
          '-quality', '78', shot], { timeout: 5000, stdio: 'ignore' });
        assert.ok((await stat(shot)).size < 60 * 1024);
      }
      await panel.getByLabel('Issue').selectOption('unknown');
      await preview.click();
      await status.getByText('No recommendation for this state.').waitFor();
      assert.deepEqual(payloads[1], { issue: 'unknown', phase: 'start', goal: 'fix' });
      await status.getByText(/outside the model/).waitFor({ timeout: 5000 });
      await panel.getByLabel('Issue').selectOption('test');
      for (const [scenario, action] of [['approval', 'REQUEST_USER_INPUT'], ['dependency', 'WAIT_FOR_DEPENDENCY'],
        ['budget', 'MARK_BLOCKED'], ['context', 'COMPACT_CONTEXT']]) {
        await panel.getByLabel('Constraint').selectOption(scenario);
        assert.equal(await status.count(), 0);
        await preview.click();
        await status.getByText(action, { exact: true }).waitFor({ timeout: 5000 });
        assert.match(await status.innerText(), /Rule-based suggestion/);
        assert.doesNotMatch(await status.innerText(), /Confidence:/);
        assert.deepEqual(payloads.at(-1), { issue: 'test', phase: 'start', goal: 'fix', scenario });
      }
      await panel.getByLabel('Phase').selectOption('blocked');
      await preview.click();
      await status.getByText(/no next action/).waitFor({ timeout: 5000 });
      assert.equal(payloads.length, 7);
      await page.setViewportSize({ width: 880, height: 760 });
      assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      assert.ok(!(await panel.innerText()).includes(previewToken));
      assert.equal(jsErrors.length, 0);
      console.log('dsh binary ' + (i + 1) + ': scoped UI preview passed: model, unknown, four policy constraints and terminal state');
    } finally {
      await context?.close();
      await stop(child);
    }
  }
} finally {
  await browser?.close();
  await stop(engine);
  await rm(temp, { recursive: true, force: true });
}
