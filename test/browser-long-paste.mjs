// Real-app check of "Long paste as file" (longPaste, issue #10) with a fake model, on each dsh given. No real model,
// never the normal DSH_HOME, no real clipboard (the paste is a paste event with its own DataTransfer). Headless.
// 1. Switch off (as today): a 6,000-character paste goes into the composer as text (the issue's problem).
// 2. Switch on: the same paste leaves the composer empty and shows one pasted-text-<date>-<time>.txt file card. After
//    Send, the model's request names the file and does not hold the pasted text. A short paste still goes in as text.
// PLAYWRIGHT=/path/to/playwright node test/browser-long-paste.mjs /path/to/dsh/lib/bin.js [...]
// SHOT=1 also writes assets/features/longPaste.webp (English UI, demo project only). REPORT_SHOT=<file.png> writes the
// same view as a PNG for a report.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('\n') : '');

// A made-up build log of 6,000 characters with a mark in the middle: the mark must never reach the model.
const MARK = 'MIDDLE-MARK-4417';
const LOG = (() => { let s = ''; for (let i = 1; s.length < 6000; i++) s += `[build] step ${String(i).padStart(3, '0')}: compile src/module-${i}.ts ok\n`; return s.slice(0, 3000) + MARK + s.slice(3000 + MARK.length, 6000); })();
assert.equal(LOG.length, 6000);

const sent = []; // the user's own text of each chat request
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const msgs = JSON.parse(body).messages ?? [];
    const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const answer = (text) => res.end(chunk({ role: 'assistant', content: text }) + chunk({}, 'stop') + 'data: [DONE]\n\n');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return answer('Build log');
    if (/You predict the next message|You complete the message that the user is typing|long-term memory/.test(JSON.stringify(msgs))) return answer('');
    sent.push(msgs.filter((m) => m.role === 'user').map((m) => textOf(m.content)).join('\n'));
    answer('Done.');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

/** Paste `text` into the composer as the browser does: a cancelable paste event with its own clipboard data. */
const pasteText = (page, text) => page.locator('[data-composer-input]').evaluate((el, value) => {
  el.focus();
  const data = new DataTransfer(); data.setData('text/plain', value);
  el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true, composed: true }));
}, text);
const draftText = (page) => page.locator('[data-composer-input]').evaluate((el) => el.innerText.replace(/\u200b/g, '').trim());
const cards = (page) => page.locator('[data-composer-card] [title^="pasted-text-"]');

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-longpaste-')));
    const profile = join(home, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'long-paste-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
    const project = join(home, 'projects', 'acme-web'); await mkdir(project, { recursive: true });
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3196', '--no-open'], { cwd: project, env: { ...process.env, DSH_HOME: home, DEMO_KEY: 'demo', DSH_MOBILE_ADMIN_PORT: '0', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; const contexts = []; let passed = false;
    try {
      for (let i = 0; i < 200 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      const open = async (on) => {
        const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' }); contexts.push(context);
        await context.addInitScript((features) => { localStorage.setItem('dsh-composer-plus.features', features); }, JSON.stringify({ autoUpdate: false, longPaste: on }));
        const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(url);
        for (const name of [/^(Continue|Devam et)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
          const b = page.getByRole('button', { name });
          if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
        }
        await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
        await page.locator('button:visible', { hasText: 'New Session' }).first().click(); await pause(600);
        return page;
      };

      // 1. Switch off: the whole text goes into the composer (the problem of issue #10).
      const off = await open(false);
      await pasteText(off, LOG); await pause(500);
      const offDraft = await draftText(off);
      assert.ok(offDraft.length >= 5900 && offDraft.includes(MARK), `switch off: the long text is in the composer (${offDraft.length} characters)`);
      assert.equal(await cards(off).count(), 0, 'switch off: no file card');
      await contexts.pop().close();

      // 2. Switch on: an empty composer and one .txt file card.
      const page = await open(true);
      await pasteText(page, LOG); await pause(500);
      assert.equal(await draftText(page), '', 'switch on: the long text does not go into the composer');
      await cards(page).first().waitFor({ timeout: 10000 });
      assert.equal(await cards(page).count(), 1, 'one file card');
      const name = await cards(page).first().getAttribute('title');
      assert.match(name, /^pasted-text-\d{8}-\d{6}-\d{3}\.txt$/, 'the card names the .txt file');
      // dsh uploads the file at once; the card shows its type and size when the upload is ready.
      await page.waitForFunction(() => /TXT/.test(document.querySelector('[data-composer-card] [title^="pasted-text-"]')?.innerText ?? ''), null, { timeout: 15000 });
      // A short paste still goes into the composer as text.
      await pasteText(page, 'Why does step 42 fail?'); await pause(400);
      assert.equal(await draftText(page), 'Why does step 42 fail?', 'a short paste stays text');
      if (index === 0 && (process.env.SHOT || process.env.REPORT_SHOT)) {
        await page.mouse.move(5, 5); await pause(300);
        const card = await page.locator('[data-composer-card]').first().boundingBox();
        const top = Math.max(0, card.y - 120);
        const clip = { x: Math.max(0, card.x - 20), y: top, width: card.width + 40, height: card.y + card.height + 16 - top };
        const png = join(home, 'longPaste.png'); await page.screenshot({ path: png, clip });
        if (process.env.REPORT_SHOT) await copyFile(png, process.env.REPORT_SHOT);
        if (process.env.SHOT) execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(Math.round(clip.width * 1.25)), '0', png, '-o', join(repo, 'assets/features/longPaste.webp')]);
      }
      // Send: the model gets the file's name (and path), not the pasted text.
      const before = sent.length;
      await page.locator('[data-composer-input]').click(); await page.keyboard.press('Enter');
      await page.waitForFunction(() => (document.body.innerText.match(/Done\./g) ?? []).length >= 1, null, { timeout: 20000 });
      assert.ok(sent.length > before, 'the model got the message');
      const request = sent.at(-1);
      assert.ok(request.includes(name), `the model request names the pasted file: ${request.slice(-600)}`);
      assert.ok(request.includes('Why does step 42 fail?'), 'the typed question is in the request');
      assert.ok(!request.includes(MARK), 'the pasted text itself is not in the request');
      assert.deepEqual(errors, [], 'no browser exceptions');
      passed = true;
      console.log(`PASS ${bin}\n  switch off: ${offDraft.length} characters in the composer; switch on: file card ${name}, request ${request.length} characters, no pasted text`);
    } catch (error) {
      const page = contexts.at(-1)?.pages().at(-1);
      if (page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      console.error(`kept for inspection: ${home}; page errors: ${JSON.stringify(errors)}`);
      throw error;
    } finally {
      for (const context of contexts) await context.close().catch(() => {});
      await writeFile(join(home, 'server.log'), log); // the token stays inside the temporary home, never stdout
      child.kill('SIGTERM'); await new Promise((resolve) => { child.once('exit', resolve); setTimeout(resolve, 3000); });
      if (passed && !process.env.KEEP) await rm(home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); fake.close(); }
