// Real-app check of Diagnostics: Settings switch (on by default, desktop Host), metadata-only panel,
// JSON export, reload persistence, secret redaction, cleanup. SHOT=1 writes assets/features/diagnostics.webp.
// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-diagnostics.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer, request as httpRequest } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass a dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shot = process.env.SHOT === '1';
const api = '/api/composer-plus.diagnostics';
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
// dsh 0.2.3 and later have separate sign-in providers.
const modern = existsSync(join(bin, '../../../dsh-host-authentication-token'));
const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-diagnostics-')));
const profileDir = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
const env = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(home, 'npm-cache'),
  npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
for (const key of Object.keys(env)) if (key.startsWith('GIT_') || key === 'DSH_PDOS_DIR') delete env[key];
const png = join(home, 'shot.png');
// dsh's own desktop sign-in (dsh-host-authentication-desktop 0.3.0-rc.4) is only in the desktop app. This
// plugin accepts the same cookie in the same way, so the check can send what the desktop shell sends.
const desktopCookie = 'dsh-desktop-session=' + randomBytes(32).toString('base64url');
const desktopPlugin = `export const name = 'test-authentication-desktop';
export const inject = ['connection', 'connection.authentication'];
export function apply(ctx) {
  const peer = ctx.connection.createPeer({ principal: { kind: 'owner' } });
  ctx.connection.authentication.register({ authenticate(request) {
    const cookie = request.headers instanceof Headers ? request.headers.get('cookie') : request.headers.cookie;
    return cookie === ${JSON.stringify(desktopCookie)} ? peer : undefined;
  } });
}
`;
let browser, child, context, page, port;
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
  await mkdir(project, { recursive: true });
  await symlink(repo, join(profileDir, 'node_modules/dsh-composer-plus'));
  const bundles = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'];
  await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'diagnostics-test', private: true, dsh: { profile: { bundles } } }));
  await writeFile(join(profileDir, 'cordis.yml'), '[]\n');
  await writeFile(join(home, 'desktop-auth.mjs'), desktopPlugin);
  await writeFile(join(profileDir, 'cordis.patch.yml'), `${modern ? `- insert:
    - id: test-authentication-desktop
      name: ${join(home, 'desktop-auth.mjs')}
` : ''}- id: ui-settings-general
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
  const store = join(home, 'storages/dsh-composer-plus'); await mkdir(store, { recursive: true });
  await writeFile(join(store, 'secrets.json'), JSON.stringify({ on: true, token: 'TOP-SECRET-DIAGNOSTICS-42' }), { mode: 0o600 });
  await writeFile(join(store, 'protected-files.json'), JSON.stringify({ on: true, patterns: [] }), { mode: 0o600 });
  await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
    global: { initialized: true, workspaceIds: [workspaceId], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspaceId },
    tables: { workspaces: { [workspaceId]: { path: project, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
  let log = '';
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '38931', '--no-open'], { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  let url;
  for (let i = 0; i < 200 && !url; i++) {
    if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-900).replace(/token=\S+/g, 'token=…')}`);
    url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0];
    if (!url) await pause(250);
  }
  assert.ok(url, 'test server URL available');
  port = new URL(url).port;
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
const read = (query = '') => page.evaluate(async ({ route, query }) => {
  const response = await fetch(route + query);
  if (!response.ok) throw Error('Diagnostics status HTTP ' + response.status);
  return response.json();
}, { route: api, query });
// The desktop shell takes `origin` and `sec-fetch-site` away and sends its own cookie only.
const shell = (path, body, headers = { cookie: desktopCookie }) => new Promise((resolve, reject) => {
  const req = httpRequest({ host: '127.0.0.1', port, path, method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, text }));
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
try {
  await start();
  await settings();
  const sw = page.getByRole('switch', { name: 'Diagnostics', exact: true });
  await sw.waitFor();
  assert.equal((await read()).on, true, 'on by default');
  assert.equal(await sw.isChecked(), true);
  const toggle = async (on) => {
    const [saved] = await Promise.all([page.waitForResponse((r) => r.url().endsWith(api) && r.request().method() === 'POST'), sw.click()]);
    assert.equal(saved.status(), 200); assert.equal((await saved.json()).on, on);
    await sw.waitFor(); assert.equal(await sw.isChecked(), on);
  };
  await page.locator('[data-composer-plus-diagnostics]').waitFor();
  const panel = page.locator('[data-composer-plus-diagnostics]');
  for (const section of ['switches', 'storage', 'audit', 'watchers', 'features']) await panel.locator(`[data-diagnostics-section="${section}"]`).waitFor();
  const text = await panel.innerText();
  assert.match(text, /storages\/dsh-composer-plus\/secrets\.json/);
  assert.match(text, /Host switches/);
  assert.match(text, /Browser switches/);
  assert.equal(text.includes('TOP-SECRET-DIAGNOSTICS-42'), false, 'secret values never show');
  const exported = await page.evaluate(async (route) => (await fetch(route + '?action=export')).json(), api);
  assert.equal(exported.on, true); assert.equal(exported.redacted, true);
  assert.equal(JSON.stringify(exported).includes('TOP-SECRET-DIAGNOSTICS-42'), false);
  // A saved off stays off after a reload, and on shows the panel again.
  await toggle(false);
  await panel.waitFor({ state: 'detached' });
  // The switch works again at once, without a new visit to Settings.
  await toggle(true);
  await panel.waitFor();
  await toggle(false);
  await page.reload(); await page.locator('[data-composer-input]').waitFor();
  const refreshed = page.waitForResponse((r) => r.url().endsWith(api) && r.request().method() === 'GET').catch(() => null);
  await settings(); await sw.waitFor(); await refreshed;
  for (let i = 0; i < 50 && (await sw.isChecked() || await sw.isDisabled()); i++) await pause(100);
  assert.equal(await sw.isChecked(), false, 'a saved off survives the reload');
  assert.equal(await panel.count(), 0);
  await toggle(true);
  await page.locator('[data-composer-plus-diagnostics]').waitFor();
  if (shot) {
    const row = sw.locator('xpath=ancestor::div[.//div[text()="Diagnostics"]][1]');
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
    const title = await row.getByText('Diagnostics').first().boundingBox();
    const swBox = await sw.boundingBox();
    assert.ok(title && title.y >= 0 && title.y < vp.height, 'Diagnostics title is in the viewport');
    assert.ok(swBox && swBox.y >= 0 && swBox.y < vp.height, 'Diagnostics switch is in the viewport');
    const y = Math.max(0, box.y);
    const clip = { x: Math.max(0, box.x - 12), y, width: Math.min(vp.width - Math.max(0, box.x - 12), box.width + 24), height: Math.min(vp.height - y - 12, 760) };
    await page.screenshot({ path: png, animations: 'disabled', clip });
  }
  await toggle(false);
  assert.equal((await read()).on, false);
  assert.deepEqual(errors, []);
  if (modern) for (const path of [api, '/api/composer-plus.audit-log', '/api/composer-plus.agent-profiles', '/api/composer-plus.merged-worktree-cleanup', '/api/composer-plus.test-gate', '/api/composer-plus.protected-files', '/api/composer-plus.blocked-commands', '/api/composer-plus.secrets']) {
    for (const on of [true, false]) {
      const saved = await shell(path, { on });
      assert.equal(saved.status, 200, path + ' ' + saved.text); assert.equal(JSON.parse(saved.text).on, on, path);
      assert.equal(JSON.parse((await shell(path)).text).on, on, path);
    }
    assert.equal((await shell(path, { on: true }, { cookie: desktopCookie, 'x-composer-plus-via': 'computer' })).status, 403, path);
    assert.equal((await shell(path, { on: true }, { cookie: 'dsh-desktop-session=' + 'x'.repeat(43) })).status, 401, path);
  }
  if (shot) {
    const out = join(repo, 'assets/features/diagnostics.webp');
    execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '900', '0', png, '-o', out]);
    assert.ok((await stat(out)).size <= 61440);
  }
  console.log('browser diagnostics: ok');
} finally {
  try { await stop(); } finally { fake.close(); fake.closeAllConnections(); try { await browser?.close(); } catch {} await rm(home, { recursive: true, force: true }).catch(() => {}); }
}
