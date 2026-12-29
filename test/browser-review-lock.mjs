// Real-app check of Review lock: off by default in Settings (Host switch, desktop only), on persists after reload;
// real after_review chats start a reviewer subagent and prove each gate result in the browser:
// clear verdict with no changed file lets the merge command reach git; a reviewer that changed a file is stopped with
// the reason; a missing verdict and an ambiguous verdict are stopped with the reason; no second review round starts;
// with the switch off nothing is blocked. Fake model, fake git repository in the test's temp home; no real merge or push.
// SHOT=1 writes assets/features/reviewLock.webp.
// PLAYWRIGHT=/path/to/playwright [SHOT=1] node test/browser-review-lock.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer, request as httpRequest } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath, stat, readdir, readFile } from 'node:fs/promises';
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
const errors = [], kinds = [], unexpected = [];
const clean = 'İncelenen kapsamda doğrulanmış bulgu yok.';
const branch = 'demo-nonexistent-branch';
const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } } : {}) })}\n\n`;
const textOf = (m) => (typeof m?.content === 'string' ? m.content : Array.isArray(m?.content) ? m.content.map((b) => (typeof b?.text === 'string' ? b.text : '')).join('') : '');
// Composer Plus guard notes and dsh runtime contexts are user messages too: they are not the human's or the child's task.
const isOwn = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus/.test(textOf(m).trim());
const cases = new Map(); // case name -> state of one real chat and its reviewer subagent
const toolCall = (id, name, args) => ({ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', async () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    const say = (content) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(chunk({ role: 'assistant', content }) + chunk({}, 'stop') + 'data: [DONE]\n\n'); };
    const tool = (name, args) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(chunk({ role: 'assistant', tool_calls: [toolCall('call_' + randomUUID().slice(0, 8), name, args)] }) + chunk({}, 'tool_calls') + 'data: [DONE]\n\n'); };
    kinds.push(msgs.map((m) => m.role + (m.tool_calls ? '[calls:' + m.tool_calls.map((c) => c.function.name).join(',') + ']' : '')).join(',') + ' || ' + textOf(msgs.at(-1)).replace(/\s+/g, ' ').slice(-160));
    if (/session title/i.test(textOf(msgs.at(-1)))) { say('Review lock check'); return; }
    if (/predict the next message|complete the message|improve a prompt|branch name|You write a handoff note|You keep the long-term memory/i.test(textOf(msgs[0]))) { say('Thanks'); return; }
    const own = msgs.filter(isOwn);
    const newest = textOf(own.at(-1)).trim();
    // dsh 0.2.3+ relays the child's task as "Agent <name> sent a message: ..."; earlier versions send the prompt alone.
    const child = /^(?:Agent \S+ sent a message: )?CHILD: review the final diff \(([\w-]+)\)/.exec(newest);
    if (child) {
      const state = cases.get(child[1]);
      if (!state) { unexpected.push('unknown child case: ' + newest.slice(0, 120)); say('Finished.'); return; }
      state.childCalls += 1;
      const results = msgs.filter((m) => m.role === 'tool');
      // dsh 0.2.1-rc.2 refuses to overwrite a file that the agent did not read, so the reviewer reads it first.
      if (state.edit && results.length === 0) { tool('read', { file_path: state.edit.file_path }); return; }
      if (state.edit && results.length === 1) { tool('write', state.edit); return; }
      state.childToolResults = results.map(textOf);
      say(state.verdict);
      await pause(50);
      state.resolveReviewer?.();
      return;
    }
    // The parent chat's task carries [review-lock-<case>]; the child prompt does not.
    const hit = own.map((m) => /\[review-lock-([\w-]+)\]/.exec(textOf(m))).find(Boolean);
    if (!hit) { unexpected.push('unclassified request: ' + newest.slice(0, 160)); say('Finished.'); return; }
    const state = cases.get(hit[1]);
    if (!state) { unexpected.push('unknown parent case: ' + hit[1]); say('Finished.'); return; }
    const tools = parsed.tools ?? [];
    const hasSubagent = tools.some((t) => t.function?.name === 'subagent');
    const toolResults = msgs.filter((m) => m.role === 'tool').map(textOf);
    state.parentCalls += 1;
    state.results = toolResults;
    if (!hasSubagent) { unexpected.push(`case ${hit[1]}: parent request without tools`); say('Finished.'); return; }
    if (toolResults.length === 0) {
      state.subagentCalls += 1;
      const bg = tools.find((t) => t.function?.name === 'subagent')?.function?.parameters?.properties?.run_in_background !== undefined;
      tool('subagent', { description: 'Review the final diff', prompt: `CHILD: review the final diff (${hit[1]})`, ...(bg ? { run_in_background: true } : {}) });
      return;
    }
    if (toolResults.length === 1) {
      // dsh returns from the subagent tool before the reviewer ends. Wait for the reviewer's answer and for the Host's
      // after-run snapshot (refs/s/1 in the test home's Turn rollback store), so the next step tests the verdict, not a
      // still-running reviewer.
      const answered = await Promise.race([state.reviewer.then(() => true), pause(20000).then(() => false)]);
      if (!answered) { state.failure = 'the fake reviewer did not answer'; say('Finished.'); state.finished = true; state.resolveDone?.(); return; }
      if (state.lockOn) {
        const prior = state.priorRefs;
        let settled = false;
        for (let i = 0; i < 200 && !settled; i++) {
          for (const [name, mtime] of await refsNow()) if (prior.get(name) !== mtime) { settled = true; break; }
          if (!settled) await pause(100);
        }
        if (!settled) { state.failure = 'the Host did not record the after-run snapshot'; say('Finished.'); state.finished = true; state.resolveDone?.(); return; }
      }
      await pause(300);
      if (res.destroyed || res.writableEnded) { state.failure = 'the parent request closed before the merge step'; return; }
      state.bashCalls += 1;
      tool('bash', { command: `git merge ${branch}`, description: 'Merge after review' });
      return;
    }
    say('Finished.');
    state.finished = true;
    state.resolveDone?.();
  });
}).listen(0, '127.0.0.1');
await new Promise((resolve) => fake.once('listening', resolve));
const fakePort = fake.address().port;
const bin = process.argv[2];
const modern = existsSync(join(bin, '../../../dsh-host-authentication-token'));
const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-review-lock-')));
const profileDir = join(home, 'profiles/web');
const project = join(home, 'projects', 'acme-web');
const rollbackDir = join(home, 'cache', 'composer-plus', 'rollback');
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
let browser, child, context, page, port, workspaceId;
async function refsNow() {
  const map = new Map();
  for (const name of await readdir(rollbackDir).catch(() => [])) {
    const s = await stat(join(rollbackDir, name, 'refs', 's', '1')).catch(() => null);
    if (s) map.set(name, s.mtimeMs);
  }
  return map;
}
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
  // Fake git repository in the test's temp home: main with one README file. No remote, so no push is possible.
  await writeFile(join(project, 'README.md'), '# acme-web\n');
  await writeFile(join(project, 'AGENTS.md'), '# acme-web guide\n');
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: project, env: gitEnv });
  execFileSync('git', ['add', '.'], { cwd: project, env: gitEnv });
  execFileSync('git', ['commit', '-qm', 'Start acme-web'], { cwd: project, env: gitEnv });
  const wid = randomUUID(); const now = new Date().toISOString();
  const store = join(home, 'storages/dsh-composer-plus'); await mkdir(store, { recursive: true });
  await writeFile(join(store, 'worktrees.json'), JSON.stringify({ on: false }), { mode: 0o600 });
  await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
    global: { initialized: true, workspaceIds: [wid], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: wid },
    tables: { workspaces: { [wid]: { path: project, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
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
  return wid;
}
// CPU_RATE=<n> makes the page n times slower while Settings opens, and prints how long that took (a busy machine, on purpose).
const settings = async () => {
  if (!process.env.CPU_RATE) return openSettings();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU_RATE) });
  try { await openSettings(); } finally { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await cdp.detach(); }
};
const openSettings = async () => {
  await pause(400);
  const direct = page.getByRole('button', { name: 'Settings', exact: true });
  if (await direct.isVisible()) await direct.click();
  else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
  const item = page.getByText('Composer Plus', { exact: true });
  await item.waitFor({ timeout: 10000 });
  const shown = page.locator('[data-composer-plus-settings]');
  const tries = [];
  const began = Date.now();
  for (let i = 0; i < 3; i++) {
    // On a busy machine a click can reach the page and still end with a timeout. So the page decides, not the click: without
    // this look, the test said "did not open" while the settings were on the screen (CPU_RATE=60, dsh 0.3.0-rc.5).
    // The look after a failed click does not wait, so the time limits stay as they were.
    const failed = await item.click({ timeout: 5000 }).then(() => undefined, (e) => String(e).slice(0, 600));
    const clicked = Date.now() - began;
    if (failed ? await shown.isVisible() : await shown.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      if (process.env.CPU_RATE) console.log(`  settings: try ${i + 1}, ${failed ? 'click timed out' : 'clicked'} after ${clicked} ms, open after ${Date.now() - began} ms`);
      return;
    }
    tries.push(failed ?? 'clicked, but the page did not show in 4 s');
    await pause(300);
  }
  // The message shows what the page had, so a failure on another machine names its cause.
  const state = await page.evaluate(() => ({ path: location.pathname, focus: document.activeElement?.outerHTML.slice(0, 200),
    dialogs: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.innerText.slice(0, 600)), text: document.body.innerText.slice(0, 1500) }))
    .catch((e) => String(e));
  throw Error('Composer Plus settings did not open: ' + JSON.stringify({ tries, state, errors }, null, 1));
};
const closeSettings = async () => {
  const s = page.locator('[data-composer-plus-settings]');
  if (await s.count()) { await page.keyboard.press('Escape'); await s.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {}); }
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
const newChat = async () => {
  const proj = page.locator(`[data-row-key="workspace:${workspaceId}"]`).first();
  await proj.waitFor({ timeout: 15000 });
  await proj.hover();
  await page.getByRole('button', { name: 'New session in acme-web', exact: true }).click();
  await pause(900);
  await page.locator('[data-composer-input]').waitFor({ timeout: 15000 });
};
/**
 * Sends one after_review task in a fresh real chat. The reviewer subagent either changes one file (when `edit` is set)
 * and then gives `verdict`, or only gives `verdict`. Returns the model-visible state once the parent's turn ends.
 */
const runCase = async (name, { verdict, edit, lockOn = true }) => {
  let resolveReviewer, resolveDone;
  const reviewer = new Promise((r) => { resolveReviewer = r; });
  const done = new Promise((r) => { resolveDone = r; });
  const state = { name, verdict, edit, lockOn, reviewer, resolveReviewer, done, resolveDone, parentCalls: 0, childCalls: 0,
    subagentCalls: 0, bashCalls: 0, results: [], childToolResults: [], finished: false, failure: undefined, priorRefs: new Map() };
  cases.set(name, state);
  await closeSettings();
  await newChat();
  state.priorRefs = await refsNow();
  const input = page.locator('[data-composer-input]');
  const typed = `Before any merge or push into main: run review-guard on the final diff\n\nPlease handle the merge.\n\n[review-lock-${name}]`;
  await input.click(); await input.fill(typed); await page.keyboard.press('Enter');
  const ended = await Promise.race([done.then(() => true), pause(45000).then(() => false)]);
  assert.ok(ended, `case ${name}: the fake model finished its turn (state ${JSON.stringify({ ...state, reviewer: undefined, resolveReviewer: undefined, resolveDone: undefined, priorRefs: undefined })})\n` + kinds.slice(-12).join('\n'));
  await page.getByText('Finished.', { exact: true }).last().waitFor({ timeout: 10000 });
  if (state.failure) assert.fail(`case ${name}: ${state.failure}`);
  return state;
};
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
  const denied = (text) => /Composer Plus review lock: the merge into main was stopped before it ran\./.test(text);
  const gitRan = (text) => new RegExp(branch + '|not something we can merge').test(text);
  const originalReadme = await readFile(join(project, 'README.md'), 'utf8');

  // 1. Clear pass, reviewer changed no file: the merge command reaches git in the fake repository (git reports the
  // missing demo branch) and the lock does not block it. The fake repo still has only the original README.
  const passed = await runCase('clear-pass', { verdict: clean });
  assert.equal(passed.subagentCalls, 1, 'one reviewer subagent run for the clear pass');
  assert.equal(passed.childCalls, 1, 'the reviewer answered once');
  assert.deepEqual(passed.childToolResults, [], 'the reviewer changed no file');
  assert.equal(passed.bashCalls, 1, 'the parent asked for the merge once');
  assert.equal(denied(passed.results.at(-1)), false, 'clear pass: no lock denial: ' + passed.results.at(-1));
  assert.ok(gitRan(passed.results.at(-1)), 'clear pass: git ran the merge command: ' + passed.results.at(-1));
  assert.equal(await readFile(join(project, 'README.md'), 'utf8'), originalReadme, 'no real merge changed the fake repo');

  // 2. Reviewer changed a file (its own write tool call) and still said clean: stopped with changed-files reason.
  const changed = await runCase('changed-file', { verdict: clean, edit: { file_path: 'README.md', content: '# changed by reviewer\n' } });
  assert.equal(changed.subagentCalls, 1, 'one reviewer subagent run for changed-file');
  assert.equal(changed.bashCalls, 1, 'the parent asked for the merge once');
  assert.equal(denied(changed.results.at(-1)), true, 'changed-file: merge denied by the lock: ' + changed.results.at(-1));
  assert.match(changed.results.at(-1), /the reviewer changed files in the project folder/, 'changed-file: reason reaches the model');
  assert.equal(gitRan(changed.results.at(-1)), false, 'changed-file: git never ran');
  assert.equal(await readFile(join(project, 'README.md'), 'utf8'), '# changed by reviewer\n', 'the reviewer really changed the fake repo file');
  await writeFile(join(project, 'README.md'), originalReadme);

  // 3. Missing verdict (empty answer), no file change: stopped with no-clear-verdict reason.
  const missing = await runCase('missing-verdict', { verdict: '' });
  assert.equal(missing.subagentCalls, 1, 'one reviewer subagent run for missing-verdict');
  assert.equal(missing.bashCalls, 1, 'the parent asked for the merge once');
  assert.equal(denied(missing.results.at(-1)), true, 'missing-verdict: merge denied by the lock: ' + missing.results.at(-1));
  assert.match(missing.results.at(-1), /the reviewer gave no clear verdict/, 'missing-verdict: reason reaches the model');
  assert.equal(gitRan(missing.results.at(-1)), false, 'missing-verdict: git never ran');

  // 4. Ambiguous verdict ("OK"), no file change: stopped with ambiguous-verdict reason.
  const ambiguous = await runCase('ambiguous-verdict', { verdict: 'OK' });
  assert.equal(ambiguous.subagentCalls, 1, 'one reviewer subagent run for ambiguous-verdict');
  assert.equal(ambiguous.bashCalls, 1, 'the parent asked for the merge once');
  assert.equal(denied(ambiguous.results.at(-1)), true, 'ambiguous-verdict: merge denied by the lock: ' + ambiguous.results.at(-1));
  assert.match(ambiguous.results.at(-1), /the reviewer gave an ambiguous verdict/, 'ambiguous-verdict: reason reaches the model');
  assert.equal(gitRan(ambiguous.results.at(-1)), false, 'ambiguous-verdict: git never ran');
  // No case started a second review round: every chat's parent asked for exactly one subagent and one merge command.
  for (const s of [passed, changed, missing, ambiguous]) {
    assert.equal(s.subagentCalls, 1, `${s.name}: no second review round started`);
    assert.equal(s.bashCalls, 1, `${s.name}: no retry of the merge command`);
    assert.equal(s.results.length, 2, `${s.name}: the model got both tool results (subagent start and merge command)`);
  }

  // 5. Switch off in Settings: even with a changed file and an ambiguous verdict, the same merge command reaches git.
  await closeSettings(); await settings(); await sw.waitFor();
  await toggle(false);
  assert.equal((await read()).on, false);
  const off = await runCase('switch-off', { verdict: 'OK', edit: { file_path: 'README.md', content: '# changed while lock off\n' }, lockOn: false });
  assert.equal(off.subagentCalls, 1, 'one reviewer subagent run for switch-off');
  assert.equal(off.bashCalls, 1, 'the parent asked for the merge once');
  assert.equal(denied(off.results.at(-1)), false, 'switch off: no lock denial: ' + off.results.at(-1));
  assert.ok(gitRan(off.results.at(-1)), 'switch off: git ran the merge command: ' + off.results.at(-1));
  await writeFile(join(project, 'README.md'), originalReadme);
  // Saved off survives a reload; the lock API still validates the desktop caller.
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
  assert.deepEqual(unexpected, [], 'every model request was classified');
  assert.deepEqual(errors, []);
  if (shot) {
    const out = join(repo, 'assets/features/reviewLock.webp');
    execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '900', '0', png, '-o', out]);
    assert.ok((await stat(out)).size <= 61440);
  }
  console.log('browser review lock: off → on → clear pass reaches git → changed file, missing verdict, ambiguous verdict stopped with reason → off → merge reaches git → reload: ok');
} finally {
  try { await stop(); } finally { fake.close(); fake.closeAllConnections(); try { await browser?.close(); } catch {} await rm(home, { recursive: true, force: true }).catch(() => {}); }
}
