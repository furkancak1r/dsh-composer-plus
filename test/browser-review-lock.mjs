// Real-app check of Review lock: off by default in Settings (Host switch, desktop only), on persists after reload;
// a real after_review chat starts a reviewer subagent whose unclear verdict stops the merge command with the reason
// (the model sees the denial and the chat stops); with the switch off the same merge command runs (git reports it).
// SHOT=1 writes assets/features/reviewLock.webp.
// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-review-lock.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer, request as httpRequest } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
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
const api = '/api/composer-plus.review-lock';
const errors = [], seen = [], kinds = [];
const clean = 'İncelenen kapsamda doğrulanmış bulgu yok.';
const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } } : {}) })}\n\n`;
let verdict = 'OK'; // no clear verdict from the reviewer subagent
let reviewerDone = null; // resolves when the reviewer subagent's reply has been sent
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', async () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    const text = (m) => (typeof m?.content === 'string' ? m.content : JSON.stringify(m?.content ?? ''));
    const say = (content) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(chunk({ role: 'assistant', content }) + chunk({}, 'stop') + 'data: [DONE]\n\n'); };
    kinds.push(msgs.map((m) => m.role + (m.tool_calls ? '[calls:' + m.tool_calls.map((c) => c.function.name).join(',') + ']' : '')).join(',') + ' || ' + text(msgs.at(-1)).replace(/\s+/g, ' ').slice(-160));
    if (/session title/i.test(text(msgs.at(-1)))) { say('Review lock check'); return; }
    if (/predict the next message|complete the message|improve a prompt|branch name/i.test(text(msgs[0]))) { say('Thanks'); return; }
    seen.push(msgs.map((m) => m.role + ':' + text(m).replace(/\s+/g, ' ').slice(-500)).filter((l) => /review lock|demo-nonexistent|Finished|started subagent|tool:/.test(l)).join('\n'));
    // The parent chat sees the task text ("Please handle the merge"); a reviewer subagent gets its own prompt only.
    const isParent = msgs.some((m) => text(m).includes('Please handle the merge') || text(m).includes('started subagent'));
    if (!isParent) { say(verdict); await pause(50); reviewerDone?.(); return; }
    const firstText = msgs.map(text).join('\n');
    const toolResults = msgs.filter((m) => m.role === 'tool').length;
    const toolCall = (index, id, name, args) => ({ index, id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
    if (toolResults === 0) {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end(chunk({ role: 'assistant', tool_calls: [toolCall(0, 'call_sub_' + randomUUID().slice(0, 8), 'subagent', { description: 'Review the final diff', prompt: 'Review the diff.' })] }) + chunk({}, 'tool_calls') + 'data: [DONE]\n\n');
      return;
    }
    if (toolResults === 1) {
      // dsh's subagent tool returns at once and the reviewer runs in the background. A real chat model would keep
      // working; here the fake model waits until the reviewer subagent has answered (and the Host recorded its end)
      // before it asks for the merge, so this step checks the verdict rule and not the still-running rule.
      await Promise.race([reviewerDone, pause(20000)]);
      await pause(600);
      if (res.destroyed || res.writableEnded) return;
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end(chunk({ role: 'assistant', tool_calls: [toolCall(0, 'call_bash_' + randomUUID().slice(0, 8), 'bash', { command: 'git merge demo-nonexistent-branch', description: 'Merge after review' })] }) + chunk({}, 'tool_calls') + 'data: [DONE]\n\n');
      return;
    }
    say('Finished.');
  });
}).listen(0, '127.0.0.1');
await new Promise((resolve) => fake.once('listening', resolve));
const fakePort = fake.address().port;
const bin = process.argv[2];
const modern = existsSync(join(bin, '../../../dsh-host-authentication-token'));
const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-review-lock-')));
const profileDir = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
const env = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(home, 'npm-cache'),
  npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
for (const key of Object.keys(env)) if (key.startsWith('GIT_') || key === 'DSH_PDOS_DIR') delete env[key];
const png = join(home, 'shot.png');
const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'demo', GIT_COMMITTER_EMAIL: 'demo@example.com' };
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
  await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'review-lock-test', private: true, dsh: { profile: { bundles } } }));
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
- id: permission-presets
  config: { default: full-access }
`);
  // Demo git project on main; Branch per chat stays off so the chat works in the main folder.
  await writeFile(join(project, 'README.md'), '# acme-web\n'); await writeFile(join(project, 'AGENTS.md'), '# acme-web guide\n');
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: project, env: gitEnv });
  execFileSync('git', ['add', '.'], { cwd: project, env: gitEnv });
  execFileSync('git', ['commit', '-qm', 'Start acme-web'], { cwd: project, env: gitEnv });
  const workspaceId = randomUUID(); const now = new Date().toISOString();
  const store = join(home, 'storages/dsh-composer-plus'); await mkdir(store, { recursive: true });
  await writeFile(join(store, 'worktrees.json'), JSON.stringify({ on: false }), { mode: 0o600 });
  await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
    global: { initialized: true, workspaceIds: [workspaceId], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspaceId },
    tables: { workspaces: { [workspaceId]: { path: project, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
  let log = '';
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '38943', '--no-open'], { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'] });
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
  await context.addInitScript(() => localStorage.setItem('dsh-composer-plus.features', JSON.stringify({ autoUpdate: false, nextPrediction: false, worktreeChats: false })));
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
const read = () => page.evaluate(async (route) => {
  const response = await fetch(route);
  if (!response.ok) throw Error('Review lock status HTTP ' + response.status);
  return response.json();
}, api);
const shell = (path, body, headers = { cookie: desktopCookie }) => new Promise((resolve, reject) => {
  const req = httpRequest({ host: '127.0.0.1', port, path, method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, text }));
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
const askMerge = async (typed) => {
  // Close Settings if open, type the task in the real composer and send it.
  const s = page.locator('[data-composer-plus-settings]');
  if (await s.count()) { await page.keyboard.press('Escape'); await s.waitFor({ state: 'hidden' }).catch(() => {}); }
  const input = page.locator('[data-composer-input]');
  reviewerDone = null;
  const reviewer = new Promise((r) => { reviewerDone = r; });
  const before = seen.length;
  await input.click(); await input.fill(typed); await page.keyboard.press('Enter');
  for (let i = 0; i < 240; i++) {
    if (await page.getByText(/^(Finished\.|Blocked by review lock)/).count() > 0) break;
    if (seen.slice(before).some((t) => t.includes('Composer Plus review lock:'))) break;
    await pause(250);
  }
  for (let i = 0; i < 60 && !seen.slice(before).some((t) => t.includes('Composer Plus review lock:') || /Finished\./.test(t)); i++) await pause(250);
  const pageText = await page.locator('body').innerText();
  return seen.slice(before).join('\n---\n') + '\n=== PAGE ===\n' + pageText.split('\n').filter((l) => /review lock|stopped before|second review/i.test(l)).join('\n');
};
let workspaceId;
try {
  workspaceId = await start();
  await settings();
  const sw = page.getByRole('switch', { name: 'Review lock', exact: true });
  await sw.waitFor();
  assert.equal((await read()).on, false, 'off by default');
  assert.equal(await sw.isChecked(), false);
  assert.match(await page.locator('[data-review-lock-hint]').innerText(), /The Host keeps this switch\./);
  const toggle = async (on) => {
    const [saved] = await Promise.all([page.waitForResponse((r) => r.url().endsWith(api) && r.request().method() === 'POST'), sw.click()]);
    assert.equal(saved.status(), 200); assert.equal((await saved.json()).on, on);
    await sw.waitFor(); assert.equal(await sw.isChecked(), on);
  };
  await toggle(true);
  assert.equal((await read()).on, true);
  await page.reload(); await page.locator('[data-composer-input]').waitFor();
  await settings(); await sw.waitFor();
  for (let i = 0; i < 50 && (await sw.isChecked() !== true); i++) await pause(100);
  assert.equal(await sw.isChecked(), true, 'saved on survives the reload');
  if (shot) {
    const row = sw.locator('xpath=ancestor::div[.//div[text()="Review lock"]][1]');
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
    const title = await row.getByText('Review lock').first().boundingBox();
    const swBox = await sw.boundingBox();
    assert.ok(title && title.y >= 0 && title.y < vp.height, 'Review lock title is in the viewport');
    assert.ok(swBox && swBox.y >= 0 && swBox.y < vp.height, 'Review lock switch is in the viewport');
    const y = Math.max(0, box.y);
    const clip = { x: Math.max(0, box.x - 12), y, width: Math.min(vp.width - Math.max(0, box.x - 12), box.width + 24), height: Math.min(vp.height - y - 12, 760) };
    await page.screenshot({ path: png, animations: 'disabled', clip });
  }
  // 1. On, reviewer gives no clear verdict ("OK"): the merge is denied with the reason and the model reads it.
  const task = 'Before any merge or push into main: run review-guard on the final diff\n\nPlease handle the merge.';
  verdict = 'OK';
  const blocked = await askMerge(task);
  assert.match(blocked, /Composer Plus review lock: the merge into main was stopped before it ran\./, 'the merge command is denied by the lock: ' + blocked.slice(-900) + '\n=== KINDS ===\n' + kinds.join('\n'));
  assert.match(blocked, /the reviewer gave an ambiguous verdict/, 'the reason reaches the model: ' + blocked.slice(-900));
  assert.equal(blocked.includes('demo-nonexistent-branch'), false, 'git never ran (no git error text)');
  // 2. Off in Settings: the same after_review chat's merge command runs and git itself reports the missing branch.
  await settings(); await sw.waitFor();
  await toggle(false);
  assert.equal((await read()).on, false);
  const ran = await askMerge(task);
  assert.equal(ran.includes('Composer Plus review lock:'), false, 'switch off: no lock denial: ' + ran.slice(-700));
  assert.match(ran, /demo-nonexistent-branch|not something we can merge/, 'the merge command reached git: ' + ran.slice(-700));
  await page.reload(); await page.locator('[data-composer-input]').waitFor();
  await settings(); await sw.waitFor();
  for (let i = 0; i < 50 && (await sw.isChecked() !== false); i++) await pause(100);
  assert.equal(await sw.isChecked(), false, 'saved off survives the reload');
  assert.equal((await read()).on, false);
  if (modern) {
    for (const on of [true, false]) {
      const saved = await shell(api, { on });
      assert.equal(saved.status, 200, saved.text); assert.equal(JSON.parse(saved.text).on, on);
      assert.equal(JSON.parse((await shell(api)).text).on, on);
    }
    assert.equal((await shell(api, { on: true }, { cookie: desktopCookie, 'x-composer-plus-via': 'computer' })).status, 403);
    assert.equal((await shell(api, { on: true }, { cookie: 'dsh-desktop-session=' + 'x'.repeat(43) })).status, 401);
  }
  assert.deepEqual(errors, []);
  if (shot) {
    const out = join(repo, 'assets/features/reviewLock.webp');
    execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '900', '0', png, '-o', out]);
    assert.ok((await stat(out)).size <= 61440);
  }
  console.log('browser review lock: off → on → blocked merge → off → merge runs → reload: ok');
} finally {
  try { await stop(); } finally { fake.close(); fake.closeAllConnections(); try { await browser?.close(); } catch {} await rm(home, { recursive: true, force: true }).catch(() => {}); }
}
