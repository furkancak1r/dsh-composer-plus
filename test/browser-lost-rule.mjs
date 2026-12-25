// Real-app check of Lost rule warning: on by default (Settings Host switch), project picker, a demo git project with
// an instruction file and a deny rule removed since the last commit, reload persistence, switch off hides the panel.
// SHOT=1 writes assets/features/lostRuleWarning.webp.
// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-lost-rule.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, unlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass a dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shot = process.env.SHOT === '1';
const api = '/api/composer-plus.lost-rule-warning';
const errors = [];
const fake = createServer((req, res) => {
  if (!req.url.includes('chat/completions')) { res.end('{"data":[{"id":"demo"}]}'); return; }
  req.resume();
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.end('data: {"id":"x","object":"chat.completion.chunk","created":1,"model":"demo","choices":[{"index":0,"delta":{"role":"assistant","content":"Demo ready"},"finish_reason":"stop"}],"usage":{"prompt_tokens":5,"completion_tokens":2,"total_tokens":7}}\n\ndata: [DONE]\n\n');
}).listen(0, '127.0.0.1');
await new Promise((resolve) => fake.once('listening', resolve));
const fakePort = fake.address().port;
const bin = process.argv[2];
const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-lost-rule-')));
const profileDir = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
const env = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(home, 'npm-cache'),
  npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
for (const key of Object.keys(env)) if (key.startsWith('GIT_') || key === 'DSH_PDOS_DIR') delete env[key];
const png = join(home, 'shot.png');
const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'demo', GIT_COMMITTER_EMAIL: 'demo@example.com' };
const git = (...args) => execFileSync('git', ['-c', 'maintenance.auto=false', ...args], { cwd: project, env: gitEnv, encoding: 'utf8' });
let browser, child, context, page;
async function stop() {
  if (child && child.exitCode === null && !child.signalCode) {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    const force = setTimeout(() => child.kill('SIGKILL'), 15000);
    try { child.kill('SIGTERM'); await exited; } finally { clearTimeout(force); }
    assert.equal(child.exitCode, 0, 'graceful SIGTERM');
  }
  await context?.close();
}
async function start() {
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' });
  await mkdir(join(profileDir, 'node_modules'), { recursive: true });
  await mkdir(join(project, '.claude'), { recursive: true });
  await symlink(repo, join(profileDir, 'node_modules/dsh-composer-plus'));
  const bundles = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'];
  await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'lost-rule-test', private: true, dsh: { profile: { bundles } } }));
  await writeFile(join(profileDir, 'cordis.yml'), '[]\n');
  await writeFile(join(profileDir, 'cordis.patch.yml'), `- id: ui-settings-general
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
  const workspaceId = randomUUID(); const now = new Date().toISOString();
  await mkdir(join(home, 'storages/dsh-composer-plus'), { recursive: true });
  await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
    global: { initialized: true, workspaceIds: [workspaceId], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspaceId },
    tables: { workspaces: { [workspaceId]: { path: project, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
  // Demo git project: the last commit has an instruction file and a deny rule; now the file is gone and the rule is weaker.
  await writeFile(join(project, 'README.md'), '# acme-web\n');
  await writeFile(join(project, 'AGENTS.md'), 'Read the README first.\n');
  await writeFile(join(project, 'CLAUDE.md'), 'Check every change twice.\n');
  await writeFile(join(project, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(git status)'], deny: ['Read(.env)'] } }, null, 2));
  git('init', '-q', '-b', 'main'); git('add', 'README.md', 'AGENTS.md', 'CLAUDE.md', '.claude/settings.json'); git('commit', '-qm', 'Start acme-web');
  await unlink(join(project, 'CLAUDE.md'));
  await writeFile(join(project, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(git status)'], ask: ['Read(.env)'] } }, null, 2));
  let log = '';
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '38942', '--no-open'], { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  let url;
  for (let i = 0; i < 200 && !url; i++) {
    if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-900).replace(/token=\S+/g, 'token=…')}`);
    url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0];
    if (!url) await pause(250);
  }
  assert.ok(url, 'test server URL available');
  context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await context.addInitScript(() => localStorage.setItem('dsh-composer-plus.features', JSON.stringify({ autoUpdate: false, nextPrediction: false })));
  page = await context.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  for (const name of [/^Continue$/, /^Configure later$/]) {
    const b = page.getByRole('button', { name });
    if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
  }
  const closeWelcome = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
  if (await closeWelcome.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await closeWelcome.click(); await closeWelcome.waitFor({ state: 'hidden' }); }
  await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
  return workspaceId;
}
const settings = async () => {
  await pause(400);
  const direct = page.getByRole('button', { name: 'Settings', exact: true });
  if (await direct.isVisible()) await direct.click();
  else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
  const item = page.getByText('Composer Plus', { exact: true });
  await item.waitFor({ timeout: 10000 });
  for (let i = 0; i < 3; i++) {
    try { await item.click({ timeout: 5000 }); } catch { await pause(300); continue; }
    if (await page.locator('[data-composer-plus-settings]').waitFor({ timeout: 4000 }).then(() => true, () => false)) return;
    await pause(300);
  }
  throw Error('Composer Plus settings did not open');
};
const read = () => page.evaluate(async (route) => {
  const response = await fetch(route);
  if (!response.ok) throw Error('Lost rule warning status HTTP ' + response.status);
  return response.json();
}, api);
let workspaceId;
try {
  workspaceId = await start();
  await settings();
  const sw = page.getByRole('switch', { name: 'Lost rule warning', exact: true });
  await sw.waitFor();
  assert.equal((await read()).on, true, 'on by default');
  assert.equal(await sw.isChecked(), true);
  const panel = page.locator('[data-composer-plus-lost-rule]');
  await panel.waitFor();
  const picker = page.locator('[data-lost-rule-project]');
  await picker.waitFor();
  await picker.selectOption(workspaceId);
  await page.locator('[data-lost-rule-count]').waitFor({ timeout: 10000 });
  assert.equal(await page.locator('[data-lost-rule-report]').count(), 1, 'the report box is in the real panel DOM');
  const text = await panel.innerText();
  assert.match(text, /Instruction file is gone: CLAUDE\.md/, 'a removed instruction file is reported');
  assert.ok(!/Instruction file is gone: AGENTS\.md/.test(text), 'a present instruction file is not reported');
  assert.match(text, /Rule Read\(\.env\) in \.claude\/settings\.json was deny, now ask/, 'a weaker rule is reported with both levels');
  assert.ok(!/Rule Bash\(git status\)/.test(text), 'an unchanged rule is not reported');
  assert.match(text, /2 item\(s\) from the last commit are missing or weaker now\./);
  assert.equal(await page.locator('[data-lost-rule-finding="lostInstruction"]').count(), 1);
  assert.equal(await page.locator('[data-lost-rule-finding="lostRule"]').count(), 1);
  // The report is read-only: the project's files are as they were before the check.
  const { readFile } = await import('node:fs/promises');
  assert.equal((await readFile(join(project, '.claude', 'settings.json'), 'utf8')).includes('"ask"'), true);
  // Reload: the panel and the report come back after picking the project again.
  await page.reload(); await page.locator('[data-composer-input]').waitFor();
  await settings(); await sw.waitFor();
  await panel.waitFor();
  await picker.waitFor();
  await picker.selectOption(workspaceId);
  await page.locator('[data-lost-rule-count]').waitFor({ timeout: 10000 });
  assert.equal(await page.locator('[data-lost-rule-report]').count(), 1, 'the report box is back after reload');
  assert.match(await panel.innerText(), /Instruction file is gone: CLAUDE\.md/);
  if (shot) {
    const row = sw.locator('xpath=ancestor::div[.//div[text()="Lost rule warning"]][1]');
    await row.evaluate((el) => {
      let p = el.parentElement;
      while (p && p !== document.body) {
        const style = getComputedStyle(p);
        if (/(auto|scroll)/.test(style.overflowY) && p.scrollHeight > p.clientHeight) {
          const top = el.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop;
          p.scrollTop = Math.max(0, top - 8);
          return;
        }
        p = p.parentElement;
      }
      el.scrollIntoView({ block: 'start' });
    });
    await pause(200); await page.mouse.move(0, 0);
    const box = await row.boundingBox(); const vp = page.viewportSize();
    const title = await row.getByText('Lost rule warning').first().boundingBox();
    const swBox = await sw.boundingBox();
    assert.ok(title && title.y >= 0 && title.y < vp.height, 'Lost rule warning title is in the viewport');
    assert.ok(swBox && swBox.y >= 0 && swBox.y < vp.height, 'Lost rule warning switch is in the viewport');
    const y = Math.max(0, box.y);
    const clip = { x: Math.max(0, box.x - 12), y, width: Math.min(vp.width - Math.max(0, box.x - 12), box.width + 24), height: Math.min(vp.height - y - 12, 760) };
    await page.screenshot({ path: png, animations: 'disabled', clip });
  }
  const toggle = async (on) => {
    const [saved] = await Promise.all([page.waitForResponse((r) => r.url().endsWith(api) && r.request().method() === 'POST'), sw.click()]);
    assert.equal(saved.status(), 200); assert.equal((await saved.json()).on, on);
    await sw.waitFor(); assert.equal(await sw.isChecked(), on);
  };
  await toggle(false);
  await panel.waitFor({ state: 'detached' });
  assert.equal((await read()).on, false);
  await page.reload(); await page.locator('[data-composer-input]').waitFor();
  await settings(); await sw.waitFor();
  for (let i = 0; i < 50 && (await sw.isChecked() !== false); i++) await pause(100);
  assert.equal(await sw.isChecked(), false, 'a saved off survives the reload');
  assert.equal(await panel.count(), 0);
  await toggle(true);
  await panel.waitFor();
  assert.equal((await read()).on, true);
  assert.deepEqual(errors, []);
  if (shot) {
    const out = join(repo, 'assets/features/lostRuleWarning.webp');
    execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '900', '0', png, '-o', out]);
    assert.ok((await stat(out)).size <= 61440);
  }
  console.log('browser lost rule warning: on → report → reload → off → on: ok');
} finally {
  try { await stop(); } finally { fake.close(); fake.closeAllConnections(); try { await browser?.close(); } catch {} await rm(home, { recursive: true, force: true }).catch(() => {}); }
}
