// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-merged-worktree-cleanup.mjs /path/to/dsh/lib/bin.js
// SHOT=1 captures only Settings. Without SHOT exercise the scheduler in a fresh local repository.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, mkdtemp, mkdir, writeFile, symlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass a dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shot = process.env.SHOT === '1';
const api = '/api/composer-plus.merged-worktree-cleanup';
const errors = [], posts = [];
const branch = 'feat/demo-cleanup';
const calls = [];
let release, held;
const gate = new Promise(resolve => { release = resolve; });
const fake = createServer(async (req, res) => {
  if (!req.url.includes('chat/completions')) { res.end('{"data":[{"id":"demo"}]}'); return; }
  let data = '';
  for await (const part of req) data += part;
  const { messages, tools } = JSON.parse(data);
  const contentOf = m => typeof m?.content === 'string' ? m.content : (m?.content ?? []).map(part => part.text).join('\n');
  const system = contentOf(messages[0]);
  const user = contentOf(messages.findLast(m => m.role === 'user'));
  const asks = text => messages.some(m => m.role === 'user' && contentOf(m).split('\n').some(line => line.trim() === text));
  // Predictions quote the user prompt. Real turns include tools and may end with a separate context message.
  const kind = system.includes('You name a git branch') ? 'branch'
    : system.includes('You predict the next message') ? 'prediction'
    : /session title/i.test(user) ? 'title'
    : tools?.length && asks('Review demo cleanup') ? 'worktree'
    : tools?.length && asks('Prepare the demo') ? 'main' : 'other';
  if (process.env.TRACE_CLEANUP === '1') console.log('request', kind, tools?.length, messages.filter(m => m.role === 'user').map(m => contentOf(m).length));
  calls.push(kind);

  const content = { prediction: '', other: 'Demo ready', branch, title: 'Demo task', main: 'Demo ready', worktree: 'Review complete' }[kind];
  const chunk = (delta, finish_reason = null) => 'data: ' + JSON.stringify({ id: 'demo', object: 'chat.completion.chunk',
    created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason }] }) + '\n\n';
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  if (kind === 'worktree') {
    held = res;
    res.write(': waiting for demo\n\n');
    const heartbeat = setInterval(() => res.write(': demo\n\n'), 5000);
    try { await gate; } finally { clearInterval(heartbeat); }
  }
  res.end(chunk({ role: 'assistant', content }) + chunk({}, 'stop') + 'data: [DONE]\n\n');
}).listen(0, '127.0.0.1');
await new Promise(resolve => fake.once('listening', resolve));
const fakePort = fake.address().port;
const launch = () => chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
const bin = process.argv[2];
const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-cleanup-')));
const profile = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
const env = { ...process.env, HOME: home, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(home, 'npm-cache'),
  npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
for (const key of Object.keys(env)) if (key.startsWith('GIT_') || key === 'DSH_PDOS_DIR') delete env[key];
Object.assign(env, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'Demo',
  GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.com' });
const git = (cwd, ...args) => execFileSync('/usr/bin/git', ['-c', 'maintenance.auto=false', ...args], { cwd, env, encoding: 'utf8' }).trim();
const png = join(home, 'shot.png');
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
  browser = await launch();
  await mkdir(join(profile, 'node_modules'), { recursive: true });
  await mkdir(project, { recursive: true });
  if (!shot) {
    git(project, 'init', '-q', '-b', 'main');
    await writeFile(join(project, 'README.md'), '# Demo\n');
    git(project, 'add', 'README.md');
    git(project, 'commit', '-qm', 'Start demo');
  }
  await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
  const bundles = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app'];
  // RC0 ships Schedule separately. WITH_SCHEDULE=1 also exercises the official optional activity provider.
  if (!shot && process.env.WITH_SCHEDULE === '1' && existsSync(join(bin, '../../../dsh-experimental-schedule-bundle/package.json'))) {
    bundles.push('@deepseek-ai/dsh-experimental-schedule-bundle');
    console.log('Using the official optional Schedule bundle in the disposable RC0 profile');
  }
  bundles.push('dsh-composer-plus');
  await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'cleanup-test', private: true, dsh: { profile: { bundles } } }));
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

  let log = '';
  // Optional diagnostics in this disposable process only. Emit source coordinates, never error text or paths.
  const trace = process.env.TRACE_CLEANUP === '1';
  const hook = `import { registerHooks } from 'node:module';
    registerHooks({load(url, context, next) {
      const result = next(url, context);
      if (!url.endsWith('/src/merged-worktree-cleanup.mjs')) return result;
      console.error('CLEANUP_TRACE loaded []');
      const report = "e=>console.error('CLEANUP_TRACE',e?.name,JSON.stringify([...String(e?.stack).matchAll(/merged-worktree-cleanup[.]mjs:([0-9]+:[0-9]+)/g)].map(m=>m[1])))";
      const source = result.source.toString()
        .replace("const children = get('subagents');", "const children = get('subagents'); console.error('CLEANUP_TRACE services',JSON.stringify([typeof jobs.events?.subscribe === 'function',!!get('schedule'),!!get('approval'),browser?.owners instanceof Map,!!children?.listDescendants].map(Number)));")
        .replace("if (!ok) throw new Error('Worktree retirement deferred');", "if (!ok) { ("+report+")(new Error()); throw new Error('Worktree retirement deferred'); }")
        .replace("retire(r, signal).catch(() => {", "retire(r, signal).catch(err => { ("+report+")(err);");
      return { ...result, source };
    }});`;
  const preload = trace ? ['--import', 'data:text/javascript,' + encodeURIComponent(hook)] : [];
  child = spawn(process.execPath, [...preload, bin, '--profile', 'web', '--port', process.env.PORT || '38916', '--no-open'], {
    cwd: project, env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let offset = 0;
  const collect = d => {
    log += d;
    if (trace) {
      const end = log.lastIndexOf('\n') + 1;
      for (const entry of log.slice(offset, end).match(/CLEANUP_TRACE [a-zA-Z]+ \[[0-9:,"]*\]/g) ?? []) console.log(entry);
      offset = end;
    }
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  let url;
  for (let i = 0; i < 200 && !url; i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode}): ${log.slice(-900).replace(/token=\S+/g, "token=…")}`); url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; if (!url) await pause(250); }
  assert.ok(url, 'test server URL available');
  context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await context.addInitScript(() => {
    localStorage.setItem('dsh-composer-plus.features', JSON.stringify({ autoUpdate: false, nextPrediction: false, mergedWorktreeCleanup: true }));
  }); // A stale browser preference must never enable Host cleanup.
  page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('request', request => {
    if (request.url().endsWith(api) && request.method() === 'POST') posts.push(request.postDataJSON());
  });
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
  const direct = page.getByRole('button', { name: 'Settings', exact: true });
  if (await direct.isVisible()) await direct.click();
  else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
  await page.getByText('Composer Plus', { exact: true }).click();
  await page.locator('[data-composer-plus-settings]').waitFor();
};
const read = () => page.evaluate(async route => {
  const response = await fetch(route);
  if (!response.ok) throw Error('Cleanup status HTTP ' + response.status);
  return response.json();
}, api);
try {
  await start();
  const sw = page.getByRole('switch', { name: 'Clean up merged worktrees', exact: true });
  async function check(on) {
    await sw.waitFor();
    assert.deepEqual(await read(), { on });
    await sw.click({ trial: true });
    assert.equal(await sw.isChecked(), on);
  }
  async function toggle(on) {
    const response = page.waitForResponse(r => r.url().endsWith(api) && r.request().method() === 'POST');
    await sw.click();
    const saved = await response;
    assert.equal(saved.status(), 200);
    assert.deepEqual(await saved.json(), { on });
    await check(on);
  }
  if (process.env.TRACE_CLEANUP === '1') console.log('schedule.json exists', existsSync(join(home, 'storages/schedule.json')));
  await settings();
  await check(false);
  await toggle(true);
  await page.reload();
  await page.locator('[data-composer-input]').waitFor();
  await settings();
  await check(true);
  if (shot) {
    const row = sw.locator('xpath=ancestor::div[.//div[text()="Clean up merged worktrees"]][1]');
    const label = row.getByText(/^Off by default\. Automatically retire/);
    await row.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const box = await row.boundingBox();
    const { x } = await label.boundingBox();
    await page.screenshot({ path: png, animations: 'disabled',
      clip: { x, y: box.y, width: box.x + box.width - x, height: box.height } });
  }
  if (!shot) {
    await page.keyboard.press('Escape');
    await page.locator('[data-composer-plus-settings]').waitFor({ state: 'hidden' });
    assert.deepEqual(calls, [], 'enabling the switch never prompts a model');
    await exercise();
    await settings();
  }
  await toggle(false);
  if (shot) assert.deepEqual(calls, []);
  assert.deepEqual(posts, [{ on: true }, { on: false }]);
  assert.deepEqual(errors, []);
  if (shot) {
    const out = join(repo, 'assets/features/mergedWorktreeCleanup.webp');
    execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '1000', '0', png, '-o', out]);
    assert.ok((await stat(out)).size <= 61440);
  }
} finally {
  release();
  try { await stop(); }
  finally {
    fake.close();
    fake.closeAllConnections();
    try { await browser?.close(); }
    finally { await rm(home, { recursive: true, force: true }); }
  }
}
console.log('PASS mergedWorktreeCleanup off → on → reload → off', bin);

async function until(condition, message, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await condition()) return;
    await pause(250);
  }
  assert.fail(message + ' (model calls: ' + calls.join(', ') + ')');
}

async function exercise() {
  const chip = page.locator('[data-composer-plus-new-branch-chip]');
  if (await chip.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
    await chip.click();
    await page.getByText('Current branch (main)', { exact: true }).click();
  }
  await page.locator('[data-composer-input]').click();
  await page.keyboard.type('Prepare the demo');
  await page.keyboard.press('Enter');
  await page.getByText('Demo ready', { exact: true }).first().waitFor();
  const current = page.locator('[data-row-key^="session:"][aria-selected="true"]');
  const sessionId = (await current.getAttribute('data-row-key')).slice(8);
  const started = await page.evaluate(async sessionId => {
    const response = await fetch('/api/composer-plus.worktrees', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, action: 'start', text: 'Review demo cleanup' }) });
    return response.json();
  }, sessionId);
  assert.ok(started.sessionId, JSON.stringify(started));
  assert.equal(started.branch, branch);
  const tree = join(project, '.worktrees', 'feat-demo-cleanup');
  assert.equal(started.path, tree);
  const store = join(home, 'storages/dsh-composer-plus/merged-worktree-cleanup');
  const receipts = async () => (await readFile(join(store, 'events.jsonl'), 'utf8')).trim().split('\n')
    .map(line => JSON.parse(line).receipt).filter(r => r?.sessionId === started.sessionId);
  const [managed] = await receipts();
  assert.equal(managed?.state, 'managed', 'Composer recorded the new worktree');
  assert.equal(managed.branch, branch);
  assert.equal(await realpath(tree), tree);
  const treeId = (await stat(tree, { bigint: true })).ino;
  assert.equal(git(tree, 'branch', '--show-current'), branch);
  await until(() => held, 'child model request missing');
  const file = 'demo.txt', data = 'Keep this content\n';
  await writeFile(join(tree, file), data, { flag: 'wx' });
  git(tree, 'add', file);
  git(tree, 'commit', '-qm', 'Demo update');
  const tip = git(tree, 'rev-parse', 'HEAD');
  assert.notEqual(tip, git(project, 'rev-parse', 'HEAD'));
  assert.equal(git(tree, 'status', '--porcelain'), '');
  git(project, 'merge', '--ff-only', branch);
  assert.equal(git(project, 'rev-parse', 'main'), tip);
  const ref = 'refs/heads/' + branch;
  const list = () => git(project, 'for-each-ref', '--format=%(refname)', ref);
  const active = held;
  // Keep the same model response open across the Host’s full 60 s fallback sweep plus margin.
  await pause(65000);
  assert.ok(active === held && !active.destroyed && !active.writableEnded, 'same child request still running');
  assert.equal(list(), ref);
  assert.equal((await stat(tree, { bigint: true })).ino, treeId);
  assert.equal(await readFile(join(tree, file), 'utf8'), data);
  console.log('PASS running session retains merged worktree and ref');
  release();
  await until(async () => !existsSync(tree) && !list() && (await receipts()).at(-1).state === 'retired', 'idle merged worktree still present', 70000);
  assert.equal(git(project, 'branch', '--show-current'), 'main');
  assert.equal(git(project, 'rev-parse', 'HEAD'), tip);
  assert.equal(await readFile(join(project, file), 'utf8'), data);
  assert.ok(!git(project, 'worktree', 'list', '--porcelain').includes(tree));
  const recovery = git(project, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/composer-plus/retired/');
  const [savedRef, savedTip] = recovery.split(' ');
  assert.match(savedRef, /^refs\/composer-plus\/retired\/[a-z0-9-]+$/);
  assert.equal(savedTip, tip);
  assert.equal(savedRef, 'refs/composer-plus/retired/' + managed.id);
  const quarantine = join(store, managed.id);
  assert.equal((await receipts()).at(-1).state, 'retired');
  assert.equal((await stat(join(quarantine, 'tree'), { bigint: true })).ino, treeId);
  assert.equal(await readFile(join(quarantine, 'tree', file), 'utf8'), data);
  assert.equal(await readFile(join(quarantine, 'admin/HEAD'), 'utf8'), 'ref: ' + ref + '\n');
  assert.equal(git(project, 'show', savedRef + ':' + file), data.trim());
  assert.deepEqual(calls.filter(kind => !['title', 'prediction'].includes(kind)), ['main', 'branch', 'worktree'],
    'only the initial chat, branch naming and actual child turn called the model');
  console.log('PASS merged local branch and worktree retired, main intact');
}
