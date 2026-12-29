// Real-app check of New Damon chat (a row of the "…" menu of Assistant status panel's header, since 2026-12-15) on each dsh given: a fake model, a throwaway
// DSH_HOME and HOME, a made-up project (acme-web). Never the normal DSH_HOME, no real model. Headless, with Chromium's
// sandbox.
// 1. The Damon chat has a to-do note; the status panel header's "…" menu has the New Damon chat row (it opens a dialog).
// 2. A click opens the dialog and the focus moves into it; Escape closes it; Cancel closes it. Nothing changes.
// 3. A subagent of Damon runs, and its task has the typed message word for word: Start new chat is refused, the dialog
//    shows the reason (role=alert), Damon stays.
// 4. The subagent ends: Start new chat makes a new Damon chat with the handoff note as its first message; the old chat is
//    archived and the to-do list is in the new chat. The first message also has the newest typed message word for word.
//    The click waits for dsh's notice turn about the ended subagent.
// 5. Each of the 13 UI languages (the system language of a new browser context): the row has its label; in the
//    header, in the row and in the dialog no text is cut and nothing covers another; Escape closes the dialog.
// PLAYWRIGHT=/path/to/playwright node test/browser-assistant-renew.mjs /path/to/dsh/lib/bin.js [...]
// SHOTS=<folder> writes screenshots there.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, realpath, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './temp-home.mjs';
import { SUBAGENT_LINES } from '../index.js';
import { withoutWords, withWords, wordsBlock } from '../src/user-words.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.env.SHOTS;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(200); }
};
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');
const BUSY = 'Damon is working. Try again when its turn and its subagents end.';
const NOTE = '## Task\n- Keep the shopping list of acme-web\n## Next action\n- Check the list';
const pack = (id) => JSON.parse(readFileSync(join(repo, 'locales', `${id}.json`), 'utf8'))['dsh-composer-plus'];
// [system locale, <html lang>, the button's label]
const LANGS = [['en-US', 'en', 'New Damon chat'], ['zh-CN', 'zh-CN', '新的 Damon 对话'],
  ...[['tr-TR', 'tr'], ['es-ES', 'es'], ['pt-BR', 'pt-BR'], ['fr-FR', 'fr'], ['de-DE', 'de'], ['ru-RU', 'ru'], ['ja-JP', 'ja'], ['ko-KR', 'ko'], ['id-ID', 'id'], ['vi-VN', 'vi'], ['hi-IN', 'hi']]
    .map(([locale, id]) => [locale, id, pack(id)['renew.button']])];

// Fake model: the handoff note; "Remember: buy milk" adds a note of the user; "Research Rome" starts a subagent that
// answers only after `gate.open`. `gate.settled` is true when the Damon chat got dsh's notice that the subagent ended.
const gate = { open: false, child: false, settled: false };
const seen = []; // the text of each handoff note request
const got = { child: undefined, handover: undefined }; // the subagent's task, and the first message of the new Damon chat
const said = []; // the tool results that the chat got (printed when the check fails)
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const say = (t) => { send({ role: 'assistant', content: t }); send({}, 'stop'); res.end('data: [DONE]\n\n'); };
    const tool = (name, args) => { send({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${randomUUID().slice(0, 8)}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }); send({}, 'tool_calls'); res.end('data: [DONE]\n\n'); };
    const system = textOf(msgs.find((m) => m.role === 'system' || m.role === 'developer')?.content);
    if (system.startsWith('You write a handoff note')) { seen.push(textOf(msgs.at(-1)?.content)); return say(NOTE); }
    if (/^You keep the long-term memory/.test(system)) return say('ok');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return say('Demo chat');
    if (/You predict the next message|You complete the message that the user is typing|label a coding task|Translate each line/.test(msgs.map((m) => textOf(m.content)).join('\n'))) return say('');
    if (msgs.some((m) => m.role === 'user' && /Background subagent \S+ finished/.test(textOf(m.content)))) gate.settled = true;
    // Composer Plus's guard notes ("Task discipline: …", "Composer Plus: …") are not the user's.
    const isOwn = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus → Assistant\] These to-do items wait/.test(textOf(m.content).trim());
    // Without the user's words that the Host copies into a task and a handover: the fake model answers the text around them.
    const message = textOf(msgs.findLast(isOwn)?.content ?? ''); const newest = withoutWords(message);
    const after = msgs.slice(msgs.findLastIndex(isOwn) + 1).some((m) => m.role === 'tool');
    if (/CHILD: find flights/.test(newest)) { got.child = message; gate.child = true; const wait = () => (gate.open ? say('Flights found: 3 options') : setTimeout(wait, 200)); return wait(); }
    // dsh adds its own message ("Referenced sessions") after the handover, because the handover has a chat link.
    got.handover ??= msgs.filter((m) => m.role === 'user').map((m) => textOf(m.content)).find((t) => t.includes('Continue this work. The earlier chat'));
    if (after) { said.push(textOf(msgs.findLast((m) => m.role === 'tool')?.content).slice(0, 300)); return say('ok'); }
    if (/Remember: buy milk/.test(newest)) return tool('todo_list_add', { text: 'Buy milk', owner: 'user' });
    if (/Research Rome/.test(newest)) {
      // 0.2.0's tool waits unless run_in_background is true; 0.2.1+ always returns at once (no such parameter).
      const bg = (parsed.tools ?? []).find((t) => t.function?.name === 'subagent')?.function?.parameters?.properties?.run_in_background !== undefined;
      // A subagent prompt of Damon must have the fixed lines and the typed message (index.js refuses the call without them).
      return tool('subagent', { description: 'Rome flights', prompt: withWords(`CHILD: find flights to Rome\n\n${SUBAGENT_LINES.join('\n')}`, wordsBlock(newest)), ...(bg ? { run_in_background: true } : {}) });
    }
    return say('ok');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

// Each row of the panel header keeps its children inside it, and no two children overlap (as in
// test/browser-status-refresh.mjs). `width` narrows the panel as a narrow chat does.
const layoutFaults = (panel, width) => panel.evaluate((root, w) => {
  root.style.width = w === undefined ? '' : `${w}px`;
  const turns = root.getAnimations({ subtree: true }); for (const a of turns) { a.pause(); a.currentTime = 0; }
  const r = (el) => el.getBoundingClientRect();
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5;
  const name = (el) => (typeof el.className === 'string' && el.className !== '' ? el.className : el.tagName.toLowerCase());
  const faults = [];
  for (const row of root.querySelectorAll('.cp-st-top, .cp-st-top > h2, .cp-td-head')) {
    const kids = [...row.children].filter((k) => r(k).width > 0 && getComputedStyle(k).display !== 'none' && !k.matches('style, .cp-st-sr'));
    kids.forEach((a, i) => {
      if (!inside(r(a), r(row))) faults.push(`${name(a)} leaves ${name(row)}`);
      for (const b of kids.slice(i + 1)) if (hit(r(a), r(b))) faults.push(`${name(a)} covers ${name(b)} in ${name(row)}`);
    });
  }
  root.style.width = ''; for (const a of turns) a.play();
  return faults;
}, width);
// The dialog: no text and no button is cut, the buttons stay in it and do not cover each other.
const dialogFaults = (dialog) => dialog.evaluate((root) => {
  const r = (el) => el.getBoundingClientRect();
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const shown = (el) => r(el).width > 0 && getComputedStyle(el).display !== 'none';
  const label = (el) => (el.textContent.trim() || el.getAttribute('aria-label') || el.tagName).slice(0, 40);
  const box = r(root); const faults = [];
  const buttons = [...root.querySelectorAll('button')].filter(shown);
  buttons.forEach((a, i) => {
    if (r(a).left < box.left - 0.5 || r(a).right > box.right + 0.5) faults.push(`"${label(a)}" leaves the dialog`);
    for (const b of buttons.slice(i + 1)) if (hit(r(a), r(b))) faults.push(`"${label(a)}" covers "${label(b)}"`);
  });
  for (const el of root.querySelectorAll('*')) {
    const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
    if (!shown(el) || (!text && !el.matches('button')) || getComputedStyle(el).display === 'inline') continue;
    if (el.scrollWidth > el.clientWidth + 1) faults.push(`"${label(el)}" is cut`);
  }
  return faults;
});
const focusInDialog = () => document.activeElement?.closest('dialog, [role="dialog"]')?.querySelector('[data-composer-plus-renew-confirm]') != null;
// The row closes with its menu: the focus goes back to the row or to the menu's "…" button.
const focusOnButton = () => document.activeElement?.hasAttribute('data-composer-plus-renew') === true || document.activeElement?.hasAttribute('data-composer-plus-status-menu') === true;
/** Opens the header's "…" menu of the panel `root` (dsh's Menu, portaled into the page `p`): its New Damon chat row. */
const renewRow = async (p, root) => {
  await root.locator('[data-composer-plus-status-menu]').click();
  const row = p.locator('[role="menuitem"][data-composer-plus-renew]'); await row.waitFor({ timeout: 5000 }); return row;
};
/** The texts of the row (and its children) that are cut. */
const rowCut = (row) => row.evaluate((el) => [el, ...el.querySelectorAll('*')].filter((k) => k.getBoundingClientRect().width > 0 && k.scrollWidth > k.clientWidth + 1).map((k) => k.textContent.trim()));
// The dialog's opening animation ends first: in it the dialog is still transparent and its boxes are scaled. Only time-based
// animations: dsh 0.3.0's dockkit tab strip has scroll-driven animations (scroll timeline) that never finish.
const settle = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline && a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));

if (SHOTS) await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
try {
  for (const bin of process.argv.slice(2)) {
    gate.open = false; gate.child = false; gate.settled = false; seen.length = 0; got.child = undefined; got.handover = undefined;
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-assistant-renew-')));
    const dshHome = join(home, '.dsh');
    const profile = join(dshHome, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'assistant-renew-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3277', '--no-open'], { cwd: dir,
      env: { ...process.env, HOME: home, DSH_HOME: dshHome, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; const contexts = []; let page; let passed = false;
    const note = (line) => console.log(`  ${line}`);
    const shot = async (name, target) => { if (SHOTS) await target.screenshot({ path: join(SHOTS, `${version}-${name}.png`) }); };
    try {
      for (let i = 0; i < 400 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' }); contexts.push(context);
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"idleSwitch":false}'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      for (const name of [/^Continue$/, /^Configure later$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
      }
      const close = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
      if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
      const input = page.locator('[data-composer-input]').first(); await input.waitFor({ timeout: 20000 });
      const send = async (text) => { await input.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.type(text, { delay: 5 }); await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); };
      const panel = page.locator('[data-composer-plus-todos]');
      const dialog = page.getByRole('dialog').filter({ has: page.locator('[data-composer-plus-renew-confirm]') });
      const confirm = dialog.locator('[data-composer-plus-renew-confirm]');
      const alert = dialog.getByRole('alert');
      const damon = () => page.evaluate(async () => (await (await fetch('/api/composer-plus.assistant-status')).json()).sessionId);
      // One click on Start new chat and the Host's answer to it.
      const start = async () => {
        const [response] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/composer-plus.assistant-renew'), { timeout: 90000 }), confirm.click()]);
        return { status: response.status(), body: await response.json() };
      };

      // 1. The Damon chat with a note of the user: the row in the panel header's "…" menu.
      await page.locator('button[aria-label="Damon"]').click();
      const old = await until(damon, 'the Damon chat');
      await send('Remember: buy milk');
      await until(async () => (await panel.locator('button.cp-dc-open').count()) === 1, 'the note of the user', 30000);
      await panel.locator('[data-composer-plus-status-menu]').waitFor({ timeout: 10000 });
      await page.mouse.move(10, 10); await shot('1-panel', panel);
      const button = await renewRow(page, panel);
      assert.equal((await button.innerText()).trim(), 'New Damon chat');
      assert.equal(await button.getAttribute('aria-haspopup'), 'dialog');
      note('1: the panel header\'s "…" menu has New Damon chat (aria-haspopup dialog)');

      // 2. The dialog takes the focus; Escape and Cancel close it.
      await button.click(); await dialog.waitFor({ timeout: 5000 });
      await until(() => page.evaluate(focusInDialog), 'the focus moves into the dialog', 5000);
      assert.match(await dialog.innerText(), /Start a new Damon chat\?/);
      await settle(page); await shot('2-dialog', dialog);
      await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden', timeout: 5000 });
      const back = await until(() => page.evaluate(focusOnButton), 'focus back', 2000).catch(() => false);
      await (await renewRow(page, panel)).click(); await dialog.waitFor({ timeout: 5000 });
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).last().click();
      await dialog.waitFor({ state: 'hidden', timeout: 5000 });
      assert.equal(await damon(), old, 'Escape and Cancel change nothing');
      note(`2: the focus moves into the dialog; Escape closes it (focus back on the row or the "…" button: ${back ? 'yes' : 'no'}); Cancel closes it`);

      // 3. A subagent of Damon runs: refused, with the reason in the dialog.
      await send('Research Rome');
      await until(() => gate.child, 'the subagent runs', 120000); // CI runners start the subagent much slower
      assert.ok(got.child.includes(wordsBlock('Research Rome')), `the subagent's task has the typed message word for word: ${got.child}`);
      await (await renewRow(page, panel)).click(); await dialog.waitFor({ timeout: 5000 });
      const refusedAnswer = await start();
      assert.deepEqual(refusedAnswer, { status: 409, body: { error: BUSY } });
      await alert.waitFor({ timeout: 5000 });
      assert.equal(await alert.innerText(), `Could not make a new chat: ${BUSY}`);
      assert.equal(await confirm.isEnabled(), true, 'Start new chat can run again');
      assert.equal(await damon(), old, 'still the same Damon chat');
      await page.mouse.move(10, 10); await settle(page); await shot('3-refused', dialog);
      note('3: a subagent runs: 409 and "Could not make a new chat: Damon is working…" in the dialog');

      // 4. The subagent ends: the new Damon chat.
      // A moment after the subagent stops, dsh starts a Damon turn with a notice that the subagent ended. A click before
      // that turn sees an idle Damon, and the turn then makes dsh refuse the archive: the Host puts back each step and
      // answers 409 with the busy text and the state. Wait until the turn starts. While it runs, the busy checks answer 409.
      gate.open = true;
      await until(() => gate.settled, 'the Damon chat gets the notice that the subagent ended', 60000);
      let made;
      for (let i = 0; i < 30 && made === undefined; i++) {
        const answer = await start();
        if (answer.status === 200) made = answer.body;
        else {
          assert.equal(answer.status, 409, JSON.stringify(answer));
          assert.ok([BUSY, `${BUSY} This chat stays the Damon chat.`].includes(answer.body?.error), JSON.stringify(answer));
          await pause(1000);
        }
      }
      assert.ok(made, 'a new Damon chat');
      await dialog.waitFor({ state: 'hidden', timeout: 5000 });
      assert.notEqual(made.sessionId, old); assert.deepEqual(made.schedules, []);
      assert.equal(await until(async () => { const id = await damon(); return id !== old && id; }, 'the new Damon chat'), made.sessionId);
      // dsh can fold a long first message: the text is in the open chat, not always visible.
      await page.getByText('Continue this work. The earlier chat, for reference only:', { exact: false }).first().waitFor({ state: 'attached', timeout: 20000 });
      assert.ok(seen.at(-1)?.includes('Remember: buy milk'), 'the note reads the old chat');
      const handover = await until(() => got.handover, 'the new Damon chat reads its first message');
      assert.ok(handover.includes(wordsBlock('Research Rome')), `the handover has the newest typed message word for word: ${handover}`);
      await until(async () => JSON.parse(await readFile(join(dshHome, 'storages/workspace.json'), 'utf8')).global?.archivedSessionIds?.includes(old), 'the old chat is archived', 15000);
      const lists = JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8')).lists;
      assert.deepEqual([lists[old]?.map((item) => item.text), lists[made.sessionId]], [['Buy milk'], undefined], 'the to-do list stays with Damon: its first chat is the key');
      await until(async () => (await panel.locator('button.cp-dc-open').count()) === 1, 'the new panel has the note', 20000);
      await page.mouse.move(10, 10); await shot('4-new-chat', page);
      note('4: the subagent ended: a new Damon chat with the handoff note; the old chat is archived; its panel shows the same to-do list');

      // 5. Each UI language: the label, the header and the dialog fit; Escape closes it.
      const state = await context.storageState();
      const narrow = []; const backs = [];
      for (const [locale, lang, label] of LANGS) {
        const c = await browser.newContext({ locale, storageState: state, viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' }); contexts.push(c);
        const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`${lang}: ${e}`));
        await p.goto(url);
        await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 20000 });
        await p.keyboard.press('Escape');
        await p.locator('button[aria-label="Damon"]').click();
        const pp = p.locator('[data-composer-plus-todos]');
        await pp.locator('[data-composer-plus-status-menu]').waitFor({ timeout: 20000 });
        const b = await renewRow(p, pp);
        assert.equal((await b.innerText()).trim(), label, `${lang}: the label`);
        const row = await rowCut(b);
        const header = [...await layoutFaults(pp), ...await layoutFaults(pp, 300)];
        const at280 = await layoutFaults(pp, 280); if (at280.length > 0) narrow.push(`${lang}: ${at280.join('; ')}`);
        await b.click();
        const d = p.getByRole('dialog').filter({ has: p.locator('[data-composer-plus-renew-confirm]') });
        await d.waitFor({ timeout: 5000 });
        await until(() => p.evaluate(focusInDialog), `${lang}: the focus moves into the dialog`, 5000);
        await settle(p);
        assert.deepEqual({ header, row, dialog: await dialogFaults(d) }, { header: [], row: [], dialog: [] }, `${lang}: the header, the menu row and the dialog fit`);
        await p.mouse.move(10, 10); await shot(`5-${lang}`, d);
        await p.keyboard.press('Escape'); await d.waitFor({ state: 'hidden', timeout: 5000 });
        if (!(await until(() => p.evaluate(focusOnButton), 'focus back', 2000).catch(() => false))) backs.push(lang);
        await c.close(); contexts.pop();
      }
      note(`5: 13 languages: the label, no cut text, no overlap in the header (also 300 px), the menu row and the dialog; Escape closes it. 280 px: ${narrow.join(' | ') || 'fits'}. Focus not back on the row or the "…" button after Escape: ${backs.join(', ') || 'none'}`);
      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
      console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${home}\n  tool results: ${JSON.stringify(said)}\n${log.split('\n').filter((l) => /error|warn|renew/i.test(l) && !l.includes('token=')).slice(-30).join('\n')}`);
      for (const c of contexts) await c.close().catch(() => {});
      if (child.exitCode === null) { child.kill('SIGTERM'); await new Promise((r) => { if (child.exitCode !== null) r(); else child.once('exit', r); }); }
      if (passed) await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  }
} finally { await browser.close(); fake.close(); }
