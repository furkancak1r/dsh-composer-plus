// Real-app check of Damon virtual memory (CorvidKV) on each dsh given: a fake model and the real corvidkv package
// (PYTHONPATH), a throwaway DSH_HOME and HOME, a made-up project (acme-web). Never the normal DSH_HOME.
// 1. Switching virtual memory on (the Host route) shows its row in the status panel (the Notes tab) and in the header's "…" menu.
// 2. "Index now" ingests the Damon chat (the fact below becomes a page).
// 3. Asking about the fact brings the injected passage into Damon's turn (the fake model answers from it).
// 4. A message that is rolled back after its copy (↶ → Chat only) does not go to the model again, and "index now" takes
//    its text out of the archive file.
// 5. Switching it off removes the row.
// 6. New Damon chat: a message that was rolled back in the older chat while the feature was off leaves the archive too
//    (dsh saves the link to the older chat as `@<chat id>`), and the kept messages of the older chat still ride along.
// PLAYWRIGHT=/path/to/playwright PYTHONPATH=/path/to/corvidkv node test/browser-corvid-memory.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, realpath, rm, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './temp-home.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass the dsh CLI entry path');
try { execFileSync('python3', ['-c', 'import corvidkv.scale_mmu']); }
catch { throw Error('corvidkv bulunamadı: PYTHONPATH=/path/to/corvidkv ile koşun (pip install corvidkv de olur)'); }
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');

// Fake model: anything whose newest own message carries the fact answers with it (the injected passage does);
// everything else is a short 'ok'.
const requests = []; // the message texts of each chat turn's model request
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const say = (t) => { send({ role: 'assistant', content: t }); send({}, 'stop'); res.end('data: [DONE]\n\n'); };
    const system = textOf(msgs.find((m) => m.role === 'system' || m.role === 'developer')?.content);
    if (/^You keep the long-term memory/.test(system)) return say('ok');
    if (system.startsWith('You write a handoff note')) return say('## Task\n- Keep the notes of acme-web');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return say('Demo chat');
    if (/You predict the next message|You complete the message that the user is typing|label a coding task|Translate each line/.test(msgs.map((m) => textOf(m.content)).join('\n'))) return say('');
    const isOwn = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus → Assistant\] These to-do items wait/.test(textOf(m.content).trim());
    const newest = textOf(msgs.findLast(isOwn)?.content ?? '');
    requests.push(msgs.map((m) => textOf(m.content)));
    if (/5200/.test(newest)) return say('Port 5200');
    return say('ok');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

const browser = await chromium.launch({ headless: true, chromiumSandbox: true });
try {
  for (const bin of process.argv.slice(2)) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-corvid-')));
    const dshHome = join(home, '.dsh');
    const profile = join(dshHome, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'corvid-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
    const dir = join(home, 'projects', 'acme-web'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'README.md'), '# acme-web\n');
    const wid = randomUUID(); const now = new Date().toISOString();
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [wid], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: wid }, tables: { workspaces: { [wid]: { path: dir, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3278', '--no-open'], { cwd: dir,
      env: { ...process.env, HOME: home, DSH_HOME: dshHome, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; const contexts = []; let page; let passed = false;
    const note = (line) => console.log(`  ${line}`);
    try {
      for (let i = 0; i < 400 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' }); contexts.push(context);
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"idleSwitch":false,"assistantReplyCards":false}'); }); // the cards hide your messages and their ↶
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      const corvidNet = [];
      page.on('response', (r) => { if (r.url().includes('corvid-memory')) corvidNet.push(`${r.request().method()} ${r.status()}`); });
      await page.goto(url);
      for (const name of [/^Continue$/, /^Configure later$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
      }
      const close = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
      if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
      const input = page.locator('[data-composer-input]').first(); await input.waitFor({ timeout: 20000 });
      const send = async (text) => { await input.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.type(text, { delay: 5 }); await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); };
      const corvidStatus = () => page.evaluate(async () => (await (await fetch('/api/composer-plus.corvid-memory')).json()));

      // 1. A fact in the Damon chat first (the panel mounts with the first message), then switch on and reload:
      // the client bootstrap read turns the feature on and its panel row appears.
      await page.locator('button[aria-label="Damon"]').click();
      const input2 = page.locator('[data-composer-input]').first();
      await send('Not: staging portu 5200, token salı 03:00 UTC doluyor');
      await page.locator('[data-composer-plus-todos]').waitFor({ timeout: 30000 });
      const turnedOn = await page.evaluate(async () => (await (await fetch('/api/composer-plus.corvid-memory', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on: true }) })).json()));
      assert.equal(turnedOn.on, true, 'the switch turns on');
      await page.reload();
      await input.waitFor({ timeout: 20000 });
      await page.locator('button[aria-label="Damon"]').click();
      const panel = page.locator('[data-composer-plus-todos]');
      const corvidState = panel.locator('[data-corvid-state]');
      // The state line is in the Notes tab (since 2026-12-15): open it.
      const notesTab = panel.locator('[role="tab"][data-tab="notes"]'); await notesTab.waitFor({ timeout: 30000 });
      if ((await notesTab.getAttribute('aria-selected')) !== 'true') await notesTab.click();
      await corvidState.waitFor({ timeout: 30000 }).catch(async (e) => {
        console.log('  [dbg] corvid status:', JSON.stringify(await corvidStatus()));
        console.log('  [dbg] storage:', JSON.stringify(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => /toggle|feature|corvid/i.test(k)).map(([k, v]) => [k, String(v).slice(0, 220)])))));
        console.log('  [dbg] panel html has vm state:', await page.locator('[data-composer-plus-todos]').evaluate((el) => el.innerHTML.includes('data-corvid-state')).catch(() => 'panel-yok'));
        console.log('  [dbg] corvid net:', JSON.stringify(corvidNet.slice(-8)));
        throw e;
      });
      assert.equal(await panel.locator('button[data-composer-plus-corvid]').count(), 0, 'no Index now button: indexing runs by itself');
      // The header's "…" menu (dsh's Menu, portaled) has the faint state row too.
      await panel.locator('[data-composer-plus-status-menu]').click();
      const vmRow = page.locator('[role="menuitem"][data-composer-plus-vm]'); await vmRow.waitFor({ timeout: 5000 });
      assert.equal(await vmRow.getAttribute('aria-disabled'), 'true', 'the menu row only shows the state');
      await page.keyboard.press('Escape'); await vmRow.waitFor({ state: 'detached', timeout: 5000 });
      note('1: switched on: the panel status line (Notes tab) and the menu row show');

      // 2. No click needed: switching on starts the catch-up ingest by itself.
      await until(async () => (await corvidStatus()).available === true, 'the bridge is available');
      const indexed = await until(async () => { const s = await corvidStatus(); return s.pages > 0 && s; }, 'the fact is indexed', 90000);
      assert.ok(indexed.pages >= 1, 'pages indexed');
      note(`2: indexed (${indexed.pages} pages)`);
      if (process.env.SHOT) {
        await until(async () => (await corvidStatus()).ingesting === false, 'indexing done', 60000);
        await page.mouse.move(5, 5); await pause(400);
        const box = await panel.boundingBox();
        const png = join(home, 'virtualMemory.png');
        await page.screenshot({ path: png, clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
        const out = join(repo, 'assets/features/virtualMemory.webp');
        execFileSync('cwebp', ['-quiet', '-q', '74', '-resize', String(Math.min(960, Math.round(box.width))), '0', png, '-o', out]);
        console.log(`  shot: assets/features/virtualMemory.webp ${(await stat(out)).size} bytes`);
      }

      // 3. Asking brings the passage into the turn: the fake model could only answer from the injection.
      await send('staging portu neydi?');
      await until(() => page.evaluate(() => (document.body.innerText.match(/Port 5200/g) ?? []).length >= 2), 'the injected answer', 90000);
      note('3: the answer carries the injected fact');

      // 4. A rollback after the copy: the message leaves the notes at once and the archive at the next indexing.
      const indexNow = async () => {
        await page.evaluate(async () => { await fetch('/api/composer-plus.corvid-memory', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'ingestNow' }) }); });
        await until(async () => (await corvidStatus()).ingesting === false, 'indexing done');
      };
      const archived = (word) => readFileSync(join(dshHome, 'storages/dsh-composer-plus/corvid/pages.db')).includes(word);
      /** Asks in the Damon chat and gives the model request of that turn: its hidden note (the newest; those of earlier turns stay in the chat) and all its text. */
      const asked = async (text) => {
        const from = requests.length;
        await send(text);
        const sent = await until(async () => requests.slice(from).find((r) => r.some((t) => t.includes(text))), `the request for "${text}"`);
        await page.locator('[data-chat-flow]').getByText(text, { exact: true }).first().waitFor({ timeout: 30000 });
        return { note: sent.findLast((t) => t.startsWith('[Composer Plus → Sanal hafıza]')) ?? '', all: sent.join('\n') };
      };
      /** ↶ → Chat only on the message with this text. */
      const rollBack = async (text) => {
        const row = page.locator('[data-chat-flow-kind="user"], [data-chat-flow-kind="steering"]').filter({ hasText: text }).first();
        const back = row.getByRole('button', { name: 'Roll back to before this message' });
        await until(async () => { await row.hover(); return back.isVisible(); }, 'the rollback button');
        await back.click();
        const pop = page.locator('[data-composer-plus-rollback]');
        await pop.getByRole('button', { name: /^Chat only/ }).click();
        await pop.waitFor({ state: 'detached', timeout: 20000 });
      };
      await asked('Not: kasa kodu 7781 oldu');
      await until(async () => { await indexNow(); return archived('7781'); }, 'the message is in the archive', 30000);
      assert.match((await asked('kasa kodu acaba neydi?')).note, /7781/, 'before the rollback the message rides along');
      await rollBack('Not: kasa kodu 7781 oldu');
      const later = await asked('kasa kodu ve staging portu peki neydi?');
      assert.match(later.note, /5200/, 'the kept messages still ride along');
      assert.ok(!later.all.includes('7781'), 'the model does not get the rolled-back message');
      await until(async () => { await indexNow(); return !archived('7781'); }, 'the text leaves the archive file', 30000);
      assert.equal((await corvidStatus()).lastError, null, 'no error');
      note('4: a rolled-back message does not go to the model and leaves the archive file');

      // 5. Switching off removes the row.
      await asked('Not: depo kodu 4410 oldu'); // for step 6
      await until(async () => { await indexNow(); return archived('4410'); }, 'the second message is in the archive', 30000);
      const setOn = (on) => page.evaluate(async (value) => { await fetch('/api/composer-plus.corvid-memory', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on: value }) }); }, on);
      await setOn(false);
      await corvidState.waitFor({ state: 'hidden', timeout: 45000 });
      note('5: switched off: the status line is gone');

      // 6. The rollback comes while the feature is off, so only the check of the new chat can remove the page.
      await rollBack('Not: depo kodu 4410 oldu');
      const damon = () => page.evaluate(async () => (await (await fetch('/api/composer-plus.assistant-status')).json()).sessionId);
      const old = await damon();
      await panel.locator('[data-composer-plus-status-menu]').click();
      await page.locator('[role="menuitem"][data-composer-plus-renew]').click();
      const confirm = page.locator('[data-composer-plus-renew-confirm]'); await confirm.waitFor({ timeout: 5000 });
      const [made] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/composer-plus.assistant-renew'), { timeout: 90000 }), confirm.click()]);
      assert.equal(made.status(), 200, 'a new Damon chat');
      await until(async () => { const id = await damon(); return id && id !== old; }, 'the new Damon chat is the Damon chat');
      await page.getByText('Continue this work. The earlier chat, for reference only:', { exact: false }).first().waitFor({ state: 'attached', timeout: 20000 });
      assert.ok(archived('4410'), 'the page of the older chat is still in the archive');
      await setOn(true);
      await until(async () => { await indexNow(); return !archived('4410'); }, 'the text of the older chat leaves the archive file', 30000);
      const renewed = await asked('depo kodu ve staging portu neydi acaba?');
      assert.match(renewed.note, /5200/, 'the kept messages of the older chat still ride along');
      assert.doesNotMatch(renewed.note, /4410/, 'the rolled-back message of the older chat does not');
      assert.equal((await corvidStatus()).lastError, null, 'no error');
      note('6: New Damon chat: a message rolled back in the older chat leaves the archive file');

      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
      console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  page errors: ${JSON.stringify(errors)}\n  home kept: ${home}\n${log.split('\n').filter((l) => /error|warn|corvid/i.test(l) && !l.includes('token=')).slice(-30).join('\n')}`);
      for (const c of contexts) await c.close().catch(() => {});
      if (child.exitCode === null) { child.kill('SIGTERM'); await new Promise((r) => { if (child.exitCode !== null) r(); else child.once('exit', r); }); }
      if (passed) await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  }
} finally { await browser.close(); fake.close(); }
