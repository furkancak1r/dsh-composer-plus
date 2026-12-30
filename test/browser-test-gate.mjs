// Real-app check of Test gate: off by default in Settings (Host switch, desktop only). Real chats run real git commands in
// a demo repository with a bare remote: a failed test stops the merge, a passed test lets it run, the push of the same files
// runs no second test, a project can have its own command and time limit, a project without a test command is stopped until
// "Merge without a test", and with the switch off nothing is stopped. Fake model; all repositories are in the temp home.
// SHOT=1 writes assets/features/testGate.webp.
// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-test-gate.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass a dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const bin = process.argv[2];
const modern = existsSync(join(bin, '../../../dsh-host-authentication-token'));
const shot = process.env.SHOT === '1';
const api = '/api/composer-plus.test-gate';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errors = [];

// The fake model: a chat message `[test-gate-<n>]` makes one bash call with the command of that case, then the turn ends.
const cases = new Map();
const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } } : {}) })}\n\n`;
const textOf = (m) => (typeof m?.content === 'string' ? m.content : Array.isArray(m?.content) ? m.content.map((b) => b?.text ?? '').join('') : '');
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const { messages = [], tools } = JSON.parse(body);
    const send = (delta, finish) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(chunk({ role: 'assistant', ...delta }) + chunk({}, finish) + 'data: [DONE]\n\n'); };
    const hit = messages.filter((m) => m.role === 'user').map((m) => /\[test-gate-(\d+)\]/.exec(textOf(m))).find(Boolean);
    const state = hit && cases.get(hit[1]);
    if (!state || !tools?.some((t) => t.function?.name === 'bash')) { send({ content: 'Demo' }, 'stop'); return; }
    const results = messages.filter((m) => m.role === 'tool').map(textOf);
    if (results.length === 0) { send({ tool_calls: [{ index: 0, id: 'call_' + randomUUID().slice(0, 8), type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command: state.command, description: state.title }) } }] }, 'tool_calls'); return; }
    send({ content: `Finished ${hit[1]}.` }, 'stop');
    state.done(results[0]);
  });
}).listen(0, '127.0.0.1');
await new Promise((resolve) => fake.once('listening', resolve));

const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-test-gate-')));
const profileDir = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
const docs = join(home, 'projects', 'docs-site');
const origin = join(home, 'remotes', 'acme-web.git');
const env = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(home, 'npm-cache'),
  npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
for (const key of Object.keys(env)) if (key.startsWith('GIT_') || key === 'DSH_PDOS_DIR') delete env[key];
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const testRuns = () => (existsSync(join(home, 'runs.log')) ? readFileSync(join(home, 'runs.log'), 'utf8').trim().split('\n') : []);
/** A demo repository: `main`, and the branch `feat/x` with one new file in a worktree. */
const demo = async (dir, files) => {
  await mkdir(dir, { recursive: true });
  for (const [name, text] of Object.entries({ 'README.md': '# Demo\n', '.gitignore': '.worktrees/\n', ...files })) await writeFile(join(dir, name), text);
  git(dir, 'init', '-q'); git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'Start');
  git(dir, 'worktree', 'add', '-q', '-b', 'feat/x', join('.worktrees', 'feat-x'));
  await addCommit(dir, 'search.txt');
};
const addCommit = async (dir, file) => {
  const feat = join(dir, '.worktrees', 'feat-x');
  await writeFile(join(feat, file), 'demo\n'); git(feat, 'add', '.'); git(feat, 'commit', '-qm', `Add ${file}`);
};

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
const ids = { 'acme-web': randomUUID(), 'docs-site': randomUUID() };
async function start() {
  await writeFile(join(home, '.gitconfig'), '[user]\n\tname = Demo\n\temail = demo@example.com\n[init]\n\tdefaultBranch = main\n[maintenance]\n\tauto = false\n');
  // The test of acme-web needs a variable, as a project with slow script tests does. A file `broken` makes it fail.
  await demo(project, { 'package.json': JSON.stringify({ name: 'acme-web', scripts: { test: 'sh check.sh' } }),
    'check.sh': `pwd -P >> '${join(home, 'runs.log')}'\ntest "$RUN_SCRIPT_TESTS" = 1 || { echo "3 script tests did not run"; exit 1; }\ntest ! -e broken\n` });
  await demo(docs, {});
  git(home, 'init', '-q', '--bare', origin); git(project, 'remote', 'add', 'origin', origin); git(project, 'push', '-q', '-u', 'origin', 'main');
  await mkdir(join(profileDir, 'node_modules'), { recursive: true });
  await symlink(repo, join(profileDir, 'node_modules/dsh-composer-plus'));
  await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'test-gate-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
        baseURL: http://127.0.0.1:${fake.address().port}/v1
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
  const now = new Date().toISOString(); const store = join(home, 'storages/dsh-composer-plus');
  await mkdir(store, { recursive: true });
  await writeFile(join(store, 'worktrees.json'), JSON.stringify({ on: false }), { mode: 0o600 });
  const row = (path, title) => ({ path, title, sessionIds: [], createdAt: now, updatedAt: now });
  await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
    global: { initialized: true, workspaceIds: Object.values(ids), archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: ids['acme-web'] },
    tables: { workspaces: { [ids['acme-web']]: row(project, 'acme-web'), [ids['docs-site']]: row(docs, 'docs-site') } } }));
  let log = '';
  child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '38957', '--no-open'], { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  let url;
  for (let i = 0; i < 200 && !url; i++) {
    if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-900).replace(/token=\S+/g, 'token=…')}`);
    url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0];
    if (!url) await pause(250);
  }
  assert.ok(url, 'test server URL available');
  port = new URL(url).port;
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await context.addInitScript(() => localStorage.setItem('dsh-composer-plus.features', JSON.stringify({ autoUpdate: false, nextPrediction: false, worktreeChats: false })));
  page = await context.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  for (const name of [/^Continue$/, /^Configure later$/]) {
    const b = page.getByRole('button', { name });
    if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
  }
  const welcome = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
  if (await welcome.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await welcome.click(); await welcome.waitFor({ state: 'hidden' }); }
  await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
}
async function stop() {
  if (child && child.exitCode === null && !child.signalCode) {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    const force = setTimeout(() => child.kill('SIGKILL'), 15000);
    try { child.kill('SIGTERM'); await exited; } finally { clearTimeout(force); }
    assert.equal(child.exitCode, 0, 'graceful SIGTERM');
  }
}
const shown = () => page.locator('[data-composer-plus-settings]');
const openSettings = async () => {
  await pause(400);
  const direct = page.getByRole('button', { name: 'Settings', exact: true });
  if (await direct.isVisible()) await direct.click();
  else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
  const item = page.getByText('Composer Plus', { exact: true });
  await item.waitFor();
  // On a busy machine a click can reach the page and still end with a timeout: the page decides, not the click.
  for (let i = 0; i < 3; i++) {
    const failed = await item.click({ timeout: 5000 }).then(() => false, () => true);
    if (failed ? await shown().isVisible() : await shown().waitFor({ timeout: 4000 }).then(() => true, () => false)) return;
    await pause(300);
  }
  throw Error('Composer Plus settings did not open: ' + (await page.evaluate(() => document.body.innerText.slice(0, 1500))));
};
const closeSettings = async () => {
  if (await shown().count()) { await page.keyboard.press('Escape'); await shown().waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {}); }
};
const read = () => page.evaluate(async (route) => (await fetch(route)).json(), api);
/** Waits for the save of `act`, and answers what the Host saved. */
const saved = async (act) => {
  const [r] = await Promise.all([page.waitForResponse((x) => x.url().endsWith(api) && x.request().method() === 'POST'), act()]);
  assert.equal(r.status(), 200); return r.json();
};
const shell = (body, headers = { cookie: desktopCookie }) => new Promise((resolve, reject) => {
  const req = httpRequest({ host: '127.0.0.1', port, path: api, method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, text }));
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
/** A new chat in `name` where the model runs `command`. The answer is the text of the tool result, as the model reads it. */
let count = 0;
const run = async (name, title, command) => {
  const id = String(++count); let done; const result = new Promise((resolve) => { done = resolve; });
  cases.set(id, { command, title, done });
  await closeSettings();
  const group = page.locator(`[data-row-key="workspace:${ids[name]}"]`).first();
  await group.waitFor({ timeout: 15000 }); await group.hover();
  await page.getByRole('button', { name: `New session in ${name}`, exact: true }).click();
  await pause(900);
  const input = page.locator('[data-composer-input]');
  await input.waitFor({ timeout: 15000 }); await input.click(); await input.fill(`${title} [test-gate-${id}]`); await page.keyboard.press('Enter');
  const text = await Promise.race([result, pause(60000).then(() => undefined)]);
  assert.ok(text !== undefined, `${title}: the command ended`);
  await page.getByText(`Finished ${id}.`, { exact: true }).last().waitFor();
  return text;
};
const MERGE = 'git merge --no-ff feat/x -m "Merge feat/x"';
const stopped = (text) => /Composer Plus → Test gate: the merge of feat\/x into main was stopped before it ran\./.test(text);
const head = (dir, ref = 'main') => git(dir, 'rev-parse', ref);
try {
  await start();
  const sw = page.getByRole('switch', { name: 'Test gate', exact: true });
  const row = (path) => page.locator(`[data-test-gate-project="${path}"]`);
  const field = (path, name) => row(path).locator(`[data-test-gate-field="${name}"]`);
  const save = (path) => row(path).locator('[data-test-gate-save]');
  const checked = async (on) => { for (let i = 0; i < 50 && (await sw.isChecked()) !== on; i++) await pause(100); assert.equal(await sw.isChecked(), on); };

  // 1. Off by default: no project rows, and the switch is the Host's.
  await openSettings(); await sw.waitFor(); await checked(false);
  assert.deepEqual(await read(), { on: false });
  assert.equal(await page.locator('[data-composer-plus-test-gate]').count(), 0);
  assert.equal((await saved(() => sw.click())).on, true);
  await row(project).waitFor(); await checked(true);
  assert.equal(await field(project, 'command').getAttribute('placeholder'), 'Empty: npm test');
  assert.equal(await field(docs, 'command').getAttribute('placeholder'), 'No test command found');
  assert.match(await row(docs).locator('[data-test-gate-missing]').innerText(), /This project has no test command, so each merge into main is denied\./);
  assert.equal(await row(project).locator('[data-test-gate-missing]').count(), 0);
  assert.equal(await save(project).isDisabled(), true, 'nothing to save yet');

  // 2. The test that the project's files name fails: the merge does not run, and the model reads why.
  const base = head(project);
  const failed = await run('acme-web', 'Merge the search page', MERGE);
  assert.ok(stopped(failed), failed); assert.match(failed, /`npm test` failed \(exit code 1, \d+ s\)/); assert.match(failed, /3 script tests did not run/);
  assert.equal(head(project), base, 'main did not move');
  assert.deepEqual(testRuns(), [join(project, '.worktrees', 'feat-x')], 'the test ran in the worktree of the branch');

  // 3. The project gets its own command and time limit. A wrong limit is not saved.
  await openSettings(); await field(project, 'command').fill('RUN_SCRIPT_TESTS=1 npm test'); await field(project, 'minutes').fill('500');
  await save(project).click();
  assert.equal(await row(project).getByRole('alert').innerText(), 'Enter whole minutes from 1 to 240.');
  await field(project, 'minutes').fill('45');
  const rule = (await saved(() => field(project, 'minutes').press('Enter'))).projects.find((p) => p.path === project);
  assert.deepEqual([rule.command, rule.minutes], ['RUN_SCRIPT_TESTS=1 npm test', 45]);
  await page.reload(); await page.locator('[data-composer-input]').waitFor(); await openSettings(); await row(project).waitFor(); await checked(true);
  assert.deepEqual([await field(project, 'command').inputValue(), await field(project, 'minutes').inputValue()], ['RUN_SCRIPT_TESTS=1 npm test', '45'], 'saved over the reload');
  if (shot) await picture(sw);

  // 4. The test passes, the merge runs, and the push of the same files needs no second run.
  const merged = await run('acme-web', 'Merge the search page', MERGE);
  assert.match(merged, /^Composer Plus → Test gate: `RUN_SCRIPT_TESTS=1 npm test` passed \(exit code 0, \d+ s\) in .*feat-x on the files that go to main\./);
  assert.notEqual(head(project), base, 'git ran the merge'); assert.equal(testRuns().length, 2);
  const pushed = await run('acme-web', 'Push main', 'git push origin main');
  assert.match(pushed, /passed on the same files before/); assert.equal(head(origin), head(project), 'git ran the push'); assert.equal(testRuns().length, 2);

  // 5. A project without a test command: stopped with the place in Settings, then the user's choice lets it pass.
  const none = await run('docs-site', 'Merge the new page', MERGE);
  assert.ok(stopped(none), none); assert.match(none, /The project docs-site \(.*\) has no test command.*Settings → Composer Plus → Test gate.*"Merge without a test"/);
  await openSettings(); await row(docs).getByRole('checkbox', { name: 'Merge without a test' }).check();
  assert.equal((await saved(() => save(docs).click())).projects.find((p) => p.path === docs).skip, true);
  await row(docs).locator('[data-test-gate-missing]').waitFor({ state: 'hidden' });
  const free = await run('docs-site', 'Merge the new page', MERGE);
  assert.match(free, /no test ran, because the user chose "Merge without a test"/); assert.equal(head(docs), head(docs, 'HEAD')); assert.ok(git(docs, 'log', '--oneline').includes('Merge feat/x'));

  // 6. main has the merge commit now, so the branch must take it first. Then a commit with a failure is stopped by the test.
  // With the switch off, the same command runs, also after a reload.
  await addCommit(project, 'broken');
  const behind = await run('acme-web', 'Merge again', MERGE);
  assert.match(behind, /main has commits that feat\/x does not have.*Merge main into feat\/x first/); assert.equal(testRuns().length, 2);
  git(join(project, '.worktrees', 'feat-x'), 'merge', '-q', 'main', '-m', 'Merge main');
  const again = await run('acme-web', 'Merge again', MERGE);
  assert.ok(stopped(again), again); assert.equal(testRuns().length, 3);
  await openSettings(); assert.deepEqual(await saved(() => sw.click()), { on: false }); await checked(false);
  await page.locator('[data-composer-plus-test-gate]').waitFor({ state: 'detached' });
  await page.reload(); await page.locator('[data-composer-input]').waitFor(); await openSettings(); await sw.waitFor(); await checked(false);
  const off = await run('acme-web', 'Merge again', MERGE);
  assert.ok(!off.includes('Test gate'), off); assert.equal(testRuns().length, 3, 'no test ran');
  assert.ok(existsSync(join(project, 'broken')), 'git ran the merge');

  // 7. The desktop window's request (no origin header) works; a remote computer and a stranger get no answer.
  if (modern) {
    assert.equal(JSON.parse((await shell({ on: true })).text).projects.find((p) => p.path === project).command, 'RUN_SCRIPT_TESTS=1 npm test', 'the rule stays while the switch is off');
    assert.equal(JSON.parse((await shell({ on: false })).text).on, false);
    assert.equal((await shell({ on: true }, { cookie: desktopCookie, 'x-composer-plus-via': 'computer' })).status, 403);
    assert.equal((await shell({ on: true }, { cookie: 'dsh-desktop-session=' + 'x'.repeat(43) })).status, 401);
  }
  assert.deepEqual(errors, []);
  console.log('browser test gate: off → on → failed test stops the merge → own command → merge and push run → no command → merge without a test → off: ok');
} finally {
  try { await stop(); } finally { fake.close(); fake.closeAllConnections(); await browser?.close().catch(() => {}); await rm(home, { recursive: true, force: true }).catch(() => {}); }
}
/** The Settings row with its projects. The temporary folder is not a demo name, so the picture shows `/Users/demo`. */
async function picture(sw) {
  const item = sw.locator('xpath=ancestor::div[.//div[text()="Test gate"]][1]');
  await item.evaluate((el, from) => {
    for (const span of el.querySelectorAll('[data-test-gate-project] span[title]')) span.textContent = span.textContent.replace(from, '/Users/demo');
    let p = el.parentElement;
    while (p && !(/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight)) p = p.parentElement;
    if (p) p.scrollTop += el.getBoundingClientRect().top - p.getBoundingClientRect().top - 8;
  }, home);
  await pause(200); await page.mouse.move(0, 0);
  const box = await item.boundingBox(); const view = page.viewportSize(); const at = await sw.boundingBox();
  assert.ok(at && at.y >= 0 && at.y < view.height, 'the switch is in the picture');
  const x = Math.max(0, box.x - 12); const y = Math.max(0, box.y);
  const png = join(home, 'shot.png'); const out = join(repo, 'assets/features/testGate.webp');
  await page.screenshot({ path: png, animations: 'disabled', clip: { x, y, width: Math.min(view.width - x, box.width + 24), height: Math.min(view.height - y - 12, box.height + 8, 760) } });
  execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '900', '0', png, '-o', out]);
  assert.ok((await stat(out)).size <= 61440);
}
