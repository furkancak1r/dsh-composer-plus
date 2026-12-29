// Real-app check of the chat model selection (2026-12-18) on each dsh given: a fake model server with two models (demo is
// dsh's default, pro is the Settings → Assistant → Model of new chats), a throwaway DSH_HOME and HOME, a made-up git
// project (acme-web). Never the normal DSH_HOME, no real model. Headless.
// 1. chat_new (Allow once) without and with branch: the new chat's turn runs on pro.
// 2. Side chat and New branch of that chat: their turns run on pro too (the source chat's own model).
// 3. dsh's default model is still demo (dsh's selectModel would have saved pro as the default of every new chat).
// PLAYWRIGHT=/path/to/playwright node test/browser-model-selection.mjs /path/to/dsh/lib/bin.js [...]
// PORT=<port> uses another port than 3251.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, realpath, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutWords } from '../src/user-words.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');
// Each chat turn: its newest own user text and the model that dsh asked for.
const seen = []; let branches = 0;
const MARKS = ['Start the plain task', 'Start the branch task', 'MARK-PLAIN', 'MARK-BRANCH', 'MARK-SIDE', 'MARK-NEWBRANCH', '[Composer Plus → Assistant news]'];
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"},{"id":"pro"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const chunk = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const say = (t) => { chunk({ role: 'assistant', content: t }); chunk({}, 'stop'); res.end('data: [DONE]\n\n'); };
    const call = (name, args) => { chunk({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${randomUUID().slice(0, 8)}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }); chunk({}, 'tool_calls'); res.end('data: [DONE]\n\n'); };
    const all = msgs.map((m) => textOf(m.content)).join('\n');
    if (/branch name/i.test(all.slice(0, 2000))) return say(`feat/model-check-${++branches}`);
    if (/session title/i.test(textOf(msgs.at(-1)?.content)) || /You predict the next message|You complete the message that the user is typing|label a coding task/.test(all)) return say('Demo chat');
    // dsh adds its own context messages as user messages: the newest user message with a known text is the prompt.
    // Without the user's words that the Host copies into a task: the worker's text has only its own mark.
    const own = msgs.filter((m) => m.role === 'user').map((m) => withoutWords(textOf(m.content)));
    const newest = own.findLast((t) => MARKS.some((k) => t.includes(k))) ?? own.at(-1) ?? '';
    const after = msgs.at(-1)?.role === 'tool';
    seen.push({ newest, model: parsed.model });
    if (/\[Composer Plus → Assistant news\]/.test(newest)) return say('[quiet]');
    if (newest.includes('Start the plain task')) return after ? say('Started the plain task.') : call('chat_new', { project: 'acme-web', text: 'MARK-PLAIN say hi', title: 'Plain pro' });
    if (newest.includes('Start the branch task')) return after ? say('Started the branch task.') : call('chat_new', { project: 'acme-web', text: 'MARK-BRANCH say hi', branch: true, title: 'Branch pro' });
    return say('ok');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;
const modelsOf = (mark) => seen.filter((s) => s.newest.includes(mark)).map((s) => s.model);

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const bin of process.argv.slice(2)) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    seen.length = 0;
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-model-selection-')));
    const dshHome = join(home, '.dsh'); const profile = join(dshHome, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'model-selection-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
          - { id: pro, name: Pro model, contextWindow: 100000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
    const dir = join(home, 'projects', 'acme-web'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'README.md'), '# acme-web\n');
    for (const args of [['init', '-q', '-b', 'main'], ['add', '-A'], ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', 'commit', '-q', '-m', 'init']]) {
      assert.equal(spawnSync('git', args, { cwd: dir }).status, 0, `git ${args.join(' ')}`);
    }
    const wid = randomUUID(); const now = new Date().toISOString();
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [wid], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: wid }, tables: { workspaces: { [wid]: { path: dir, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '3251', '--no-open'], { cwd: dir,
      env: { ...process.env, HOME: home, DSH_HOME: dshHome, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; let context; let passed = false;
    try {
      for (let i = 0; i < 200 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 } });
      await context.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"predict":false}'); });
      const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      for (const name of [/^Continue$/, /^Configure later$/]) { const b = page.getByRole('button', { name }); if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); } }
      const close = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
      if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
      const api = (path, body) => page.evaluate(async ([p, b]) => { const r = await fetch(p, b === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, data: await r.json() }; }, [path, body]);
      // Settings → Assistant → Model of new chats: pro.
      const set = await api('/api/composer-plus.assistant-switch', { model: { provider: 'demo', model: 'pro' } });
      assert.equal(set.status, 200, JSON.stringify(set.data)); assert.deepEqual(set.data.model, { provider: 'demo', model: 'pro' });
      await page.locator('button[aria-label="Damon"]').click();
      const input = page.locator('[data-composer-input]'); await input.waitFor({ timeout: 20000 });
      const assistantId = await until(async () => (await api('/api/composer-plus.assistant')).data?.sessionId, 'the assistant chat');
      const send = async (text) => { await input.click(); await page.keyboard.type(text, { delay: 5 }); await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); };
      const allow = async () => { const b = page.getByRole('button', { name: 'Allow once', exact: true }).first(); await b.waitFor({ timeout: 30000 }); await b.click(); };
      const taskId = (title) => until(async () => (await api(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(assistantId)}`)).data?.tasks?.find((t) => t.title === title)?.id, `the task ${title}`);
      const ranOn = async (mark) => { await until(() => modelsOf(mark).length > 0, `a turn for ${mark}`); assert.deepEqual([...new Set(modelsOf(mark))], ['pro'], `${mark} runs on the model of new chats`); };
      // 1. chat_new without and with branch.
      await send('Start the plain task'); await allow();
      // The Damon chat shows the reply in its Updates card; the transcript copy stays hidden.
      await page.locator('text=Started the plain task. >> visible=true').first().waitFor({ timeout: 30000 });
      const plainId = await taskId('Plain pro');
      await ranOn('MARK-PLAIN');
      await send('Start the branch task'); await allow();
      await page.locator('text=Started the branch task. >> visible=true').first().waitFor({ timeout: 60000 });
      await ranOn('MARK-BRANCH');
      // 2. Side chat and New branch of the plain chat (once its turn ended): its own model.
      const side = await until(async () => { const r = await api('/api/composer-plus.side-chat', { sessionId: plainId, text: 'MARK-SIDE what now' }); return r.status === 409 && /nothing to copy|still starting/.test(r.data?.error ?? '') ? undefined : r; }, 'the side chat starts');
      assert.equal(side.status, 200, JSON.stringify(side.data));
      await ranOn('MARK-SIDE');
      const branch = await api('/api/composer-plus.worktrees', { action: 'start', sessionId: plainId, text: 'MARK-NEWBRANCH go on' });
      assert.equal(branch.status, 200, JSON.stringify(branch.data));
      await ranOn('MARK-NEWBRANCH');
      // 3. dsh's default model did not change.
      const after = await api('/api/composer-plus.assistant-switch?catalog=1');
      assert.deepEqual(after.data.catalog?.default, { provider: 'demo', model: 'demo' }, 'dsh\'s default model stays demo');
      assert.deepEqual([...new Set(seen.filter((s) => s.newest.includes('Start the plain task')).map((s) => s.model))], ['demo'], 'the Damon chat itself stays on dsh\'s default');
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed) { await context?.pages().at(-1)?.screenshot({ path: join(home, 'failed.png') }).catch(() => {}); await writeFile(join(home, 'server.log'), log); console.log(`FAIL dsh ${version}; kept: ${home}; turns: ${JSON.stringify(seen.map((s) => [s.newest.slice(0, 40), s.model]))}`); }
      await context?.close().catch(() => {});
      child.kill('SIGTERM'); await new Promise((r) => { if (child.exitCode !== null) r(); else { child.once('exit', r); setTimeout(r, 5000); } });
      if (passed) await rm(home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); fake.close(); }
