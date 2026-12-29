// Real-app check of Refresh and Get summary in the Assistant status panel (the card stack above the Damon chat) on each dsh given: a fake model, a throwaway
// DSH_HOME and HOME, a made-up project (acme-web), Turkish UI. Never the normal DSH_HOME, no real model. Headless, with
// Chromium's sandbox.
// 1. Setup: the assistant adds a to-do item (a note of the user: the Kararlar button in the Notlar tab counts it). The
//    stack shows no summary card: only the header with "Liste HH:MM", Özet getir, Refresh and "…" (Projeler is a row of
//    "…" since 2026-12-15). (A summary of a news turn stays closed: test/assistant-status.test.mjs and the client test.)
// 2. Refresh: within 100 ms the button turns and is aria-disabled, the header says "Yenileniyor…", the old content stays
//    in place (dimmed), the polite status line says it. The lists come back in less than a second. No summary request.
// 3. Özet getir: the card says "Özet hazırlanıyor…" while the assistant's turn writes it (a hidden note, not a chat
//    bubble); it is the only place with that text and the only spinner (the button keeps "Özet getir", aria-disabled);
//    a second click and Refresh send no second request; the card then shows the new summary (its project names: the
//    texts are in the summary window, which the answer opens by itself: Esc closes it, test/browser-summary-cards.mjs).
//    Close: the card goes; a summary that you ask for in the chat opens it again.
//    In the header and the card no icon or text covers another, also in a narrow panel (300 px and 280 px: the count bar has three buttons now, below about 280 px its title button has no room).
// 4. A turn that ends without a summary: "Yeni özet gelmedi." and Try again (the 5-minute timer itself is in
//    test/assistant-todos-client.test.mjs).
// 5. Errors (the Host answers 500/502): a short reason and Try again; Try again works.
// 6. Keyboard (Enter keeps the focus), reduced motion (no turning, only the text), dark theme (the text reads).
// 7. The morning summary: the assistant makes a scheduled task (schedule_create, dsh delivers it as `source: schedule`);
//    the status_summary_set of that turn opens the card without a click.
// PLAYWRIGHT=/path/to/playwright node test/browser-status-refresh.mjs /path/to/dsh/lib/bin.js [...]
// DSH_NODE=<node or Electron binary> runs dsh with it (ELECTRON_RUN_AS_NODE=1 for the DeepSeek Harness app's own dsh).
// SHOTS=<folder> writes panel screenshots there.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, symlink, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = process.env.REPO || fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(100); }
};
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');
const NOTE = /^\[Composer Plus → Status panel\] The user clicked "Get summary"/;
const calls = [];
const model = { summary: 'write', delay: 2500, rrule: true }; // the answer to the note: 'write' (status_summary_set) or 'skip'; schedule_create's shape
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const say = (t) => { send({ role: 'assistant', content: t }); send({}, 'stop'); res.end('data: [DONE]\n\n'); };
    const tool = (name, args) => { send({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${randomUUID().slice(0, 8)}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }); send({}, 'tool_calls'); res.end('data: [DONE]\n\n'); };
    const all = msgs.map((m) => textOf(m.content)).join('\n');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return say('Demo chat');
    if (/You predict the next message|You complete the message that the user is typing|label a coding task|Translate each line/.test(all)) return say('');
    // Composer Plus's guard notes (installAssistantProgressGuard: "Task discipline: …", "Composer Plus: …") and its hidden
    // to-do note after a typed message ("[Composer Plus → Assistant] These to-do items wait …", index.js
    // `composer-plus-todo-close`) are not yours. The Status panel's "Get summary" note stays yours.
    const isOwn = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus → Assistant\] These to-do items wait/.test(textOf(m.content).trim());
    const newest = textOf(msgs.findLast(isOwn)?.content ?? '').trim();
    const after = msgs.slice(msgs.findLastIndex(isOwn) + 1).some((m) => m.role === 'tool');
    calls.push({ newest, after });
    if (after) return say('ok');
    if (/Morning summary please/.test(newest)) return tool('status_summary_set', { projects: [{ project: 'acme-api', text: 'Giriş sayfası yapılıyor.' }] });
    if (/Remember: buy milk/.test(newest)) return tool('todo_list_add', { text: 'Süt al', owner: 'user', critical: true });
    if (/Plan the morning summary/.test(newest)) return tool('schedule_create', model.rrule
      ? { title: 'Morning summary', prompt: 'Morning summary time.', target: 'this_session', rrule: `DTSTART:${new Date(Date.now() + 15000).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')}\nRRULE:FREQ=DAILY;COUNT=1` }
      : { title: 'Morning summary', prompt: 'Morning summary time.', after_seconds: 15 });
    if (/Morning summary time/.test(newest)) return tool('status_summary_set', { projects: [{ project: 'acme-docs', text: 'Sabah: giriş sayfası yayında.' }] });
    if (NOTE.test(newest)) {
      const answer = model.summary === 'write' ? () => tool('status_summary_set', { projects: [{ project: 'acme-web', text: 'Giriş sayfası bitti, testler geçiyor.' }] }) : () => say('ok');
      return setTimeout(answer, model.delay);
    }
    return say('ok');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

// Each row of the header and the card keeps its children inside it, and no two children overlap (the header's chevron
// once drew over the summary spinner). `width` narrows the panel as a narrow chat does (its max-width).
const layoutFaults = (panel, width) => panel.evaluate((root, w) => {
  root.style.width = w === undefined ? '' : `${w}px`;
  // A turning spinner's box grows with the turn: measure each icon unturned.
  const turns = root.getAnimations({ subtree: true }); for (const a of turns) { a.pause(); a.currentTime = 0; }
  const r = (el) => el.getBoundingClientRect();
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5;
  const name = (el) => (typeof el.className === 'string' && el.className !== '' ? el.className : el.tagName.toLowerCase());
  const faults = [];
  for (const row of root.querySelectorAll('.cp-st-top, .cp-st-top > h2, .cp-td-head, .cp-st-ask, .cp-st-summary h3, .cp-st-wait')) {
    const kids = [...row.children].filter((k) => r(k).width > 0 && getComputedStyle(k).display !== 'none' && !k.matches('style, .cp-st-sr'));
    kids.forEach((a, i) => {
      if (!inside(r(a), r(row))) faults.push(`${name(a)} leaves ${name(row)}`);
      for (const b of kids.slice(i + 1)) if (hit(r(a), r(b))) faults.push(`${name(a)} covers ${name(b)} in ${name(row)}`);
    });
  }
  // A text that does not fit ends with "…" (not cut in a letter).
  for (const el of root.querySelectorAll('.cp-st-time')) if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis') faults.push(`${name(el)} is cut without "…"`);
  root.style.width = ''; for (const a of turns) a.play();
  return faults;
}, width);
// The elements (not the screen reader line) that say "Özet hazırlanıyor…", and the spinners that show.
const pendingMarks = (panel) => panel.evaluate((root) => ({
  texts: [...root.querySelectorAll('*')].filter((el) => !el.closest('.cp-st-sr') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes('Özet hazırlanıyor…'))).map((el) => el.className),
  spinners: [...root.querySelectorAll('.cp-st-spin')].filter((el) => getComputedStyle(el).display !== 'none').length,
}));
const browser = await chromium.launch({ headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
try {
  for (const bin of process.argv.slice(2)) {
    calls.length = 0; model.summary = 'write';
    // The version of this dsh itself, not of its folder name (CI installs it in node_modules). Node cannot read inside app.asar.
    const version = bin.includes('app.asar') ? 'app' : JSON.parse(await readFile(join(bin, '../../package.json'), 'utf8')).version;
    model.rrule = !/^0\.2\.[01]-/.test(version); // 0.2.0/0.2.1: schedule_create({after_seconds}); 0.2.2: an rrule
    console.log(`dsh ${version}`);
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-status-refresh-')));
    const dshHome = join(home, '.dsh');
    const profile = join(dshHome, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'status-refresh-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    // dsh 0.2.0's web profile has no schedule plugin: add it (as test/browser-assistant.mjs does).
    const webApp = await readFile(join(bin, '../../../..', '@deepseek-ai/dsh-web-app/cordis.patch.yml'), 'utf8').catch(() => '');
    const scheduleRows = webApp.includes("'@deepseek-ai/dsh-schedule'") ? '' : `- insert:
    - id: time-context
      name: '@deepseek-ai/dsh-time-context'
    - id: schedule
      name: '@deepseek-ai/dsh-schedule'
    - id: ui-schedule
      name: '@deepseek-ai/dsh-client-ui-schedule'
`;
    await writeFile(join(profile, 'cordis.patch.yml'), `${scheduleRows}- id: ui-settings-general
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
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
    const wid = randomUUID(); const now = new Date().toISOString();
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [wid], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: wid }, tables: { workspaces: { [wid]: { path: dir, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
    const child = spawn(process.env.DSH_NODE || process.execPath, [...(process.env.DSH_NODE ? ['--expose-internals'] : []), bin, '--profile', 'web', '--port', process.env.PORT || '3261', '--no-open'], { cwd: dir,
      env: { ...process.env, HOME: home, DSH_HOME: dshHome, DEMO_KEY: 'demo', TZ: 'Europe/Istanbul', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; let context; let page; let passed = false;
    const note = (line) => console.log(`  ${line}`);
    const shot = async (name) => { if (process.env.SHOTS) await page.locator('[data-composer-plus-todos]').screenshot({ path: join(process.env.SHOTS, `${name}.png`) }); };
    try {
      for (let i = 0; i < 400 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})\n${log.slice(-2000)}`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"idleSwitch":false}'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url); await page.waitForFunction(() => document.documentElement.lang === 'tr');
      for (const name of [/^(Continue|Devam et)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
      }
      await page.keyboard.press('Escape');
      const input = page.locator('[data-composer-input]'); await input.waitFor({ timeout: 20000 });
      const send = async (text) => { await input.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.type(text, { delay: 5 }); await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); };
      const panel = page.locator('[data-composer-plus-todos]');
      const card = panel.locator('.cp-st-summary');
      const refresh = panel.locator('.cp-st-top > button.cp-td-btn[id$="-refresh"]'); // the place button is a .cp-td-btn too
      const ask = panel.locator('button[id$="-summarize"]');
      const spoken = () => panel.locator('[role="status"][aria-live="polite"]:not([data-composer-plus-active])').innerText();
      // The answer to Özet getir opens the summary window by itself (Damon, 2026-11-27; test/browser-summary-cards.mjs): Esc closes it.
      const win = page.locator('dialog[data-composer-plus-summary]');
      // The focus is back on the row's open icon as soon as the window is gone (no timer that could take it from Refresh later).
      const closeWin = async () => {
        await win.waitFor({ timeout: 5000 }); await page.keyboard.press('Escape'); await win.waitFor({ state: 'detached', timeout: 3000 });
        assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute('data-composer-plus-summary-open')), true, 'Esc gives the focus back to the open icon of the summary row');
      };

      // 1. Setup: no summary card by default.
      await page.locator('button[aria-label="Damon"]').click();
      const sessionId = await until(async () => (await page.evaluate(async () => (await (await fetch('/api/composer-plus.assistant-status')).json()).sessionId)), 'assistant id');
      // The note is behind the Kararlar button ("1 not"): the button is the old content in view for the Refresh check.
      const decide = panel.locator('button.cp-dc-open');
      await send('Remember: buy milk');
      // The Kararlar button is in the Notlar tab (2026-12-15: tabs).
      const notesTab = panel.locator('[role="tab"][data-tab="notes"]'); await notesTab.waitFor({ timeout: 30000 });
      if ((await notesTab.getAttribute('aria-selected')) !== 'true') await notesTab.click();
      await until(async () => (await notesTab.getAttribute('aria-selected')) === 'true', 'the Notlar tab shows', 5000);
      await until(async () => (await decide.count()) === 1 && (await decide.getAttribute('aria-label')) === 'Kararlar: 1', 'the Kararlar button counts the note', 30000);
      await decide.waitFor({ state: 'visible', timeout: 5000 });
      await pause(1500); await page.mouse.move(10, 10);
      assert.equal(await card.count(), 0, 'no summary card by default');
      assert.equal(await ask.getAttribute('aria-label'), 'Özet getir');
      assert.match(await panel.locator('h2').innerText(), /Liste \d{2}[.:]\d{2}/, 'the list time is named "Liste"');
      await shot(`${version}-0-default`);
      note('1: no summary card by default; "Liste HH:MM", Özet getir and Refresh');

      // 2. Refresh: the loading state in the same frame, the lists in less than a second, no summary request.
      const summaryPosts = []; page.on('request', (r) => { if (r.method() === 'POST' && /"action":"summary"/.test(r.postData() ?? '')) summaryPosts.push(r); });
      const listRead = page.waitForResponse((r) => r.url().includes('refresh=1'));
      const ms = await refresh.evaluate((button) => new Promise((resolve) => {
        const t0 = performance.now(); button.click();
        const check = () => {
          const root = button.closest('[data-composer-plus-todos]');
          if (button.dataset.refreshing === 'true' && button.getAttribute('aria-disabled') === 'true' && root.querySelector('h2')?.textContent.includes('Yenileniyor…')) resolve(performance.now() - t0);
          else requestAnimationFrame(check);
        };
        check();
      }));
      assert.ok(ms < 100, `the loading state shows within 100 ms (${ms.toFixed(1)} ms)`);
      await shot(`${version}-1-refreshing`);
      assert.equal(await spoken(), 'Yenileniyor…', 'the polite status line says it');
      assert.equal(await decide.isVisible(), true, 'the old content stays in place');
      await until(async () => Number(await panel.locator('section[data-group="decisions"]').evaluate((el) => getComputedStyle(el).opacity)) < 0.6, 'and is dimmed (after its .15 s fade)', 400);
      const clickedAt = Date.now(); const read = await listRead; await read.finished();
      assert.ok(Date.now() - clickedAt < 1000, 'the lists come back in less than a second');
      await until(async () => (await refresh.getAttribute('aria-disabled')) === 'false', 'Refreshing ends after the read', 3000);
      assert.match(await panel.locator('h2').innerText(), /Liste \d/);
      assert.equal(summaryPosts.length, 0, 'Refresh asks for no summary'); assert.equal(await card.count(), 0, 'and opens no card');
      note(`2: Refresh: loading state in ${ms.toFixed(1)} ms (button turns, aria-disabled, header "Yenileniyor…"), the lists in less than a second, no summary`);

      // 3. Özet getir: the card waits, then shows the new summary; one request at a time; close hides it.
      model.delay = 5000;
      await ask.click();
      await card.getByText('Özet hazırlanıyor…').waitFor({ timeout: 3000 });
      assert.deepEqual({ marks: await pendingMarks(panel), faults: [...await layoutFaults(panel), ...await layoutFaults(panel, 280)] },
        { marks: { texts: ['cp-st-wait'], spinners: 1 }, faults: [] }, 'only the card says it, with one spinner; no icon covers another (also 280 px wide)');
      assert.equal(await ask.getAttribute('aria-label'), 'Özet getir'); assert.equal(await ask.getAttribute('aria-disabled'), 'true');
      assert.equal(await spoken(), 'Özet hazırlanıyor…');
      // At once, while it waits (Playwright's click waits for a stable element; the summary could come meanwhile).
      await ask.evaluate((b) => b.click()); await refresh.evaluate((b) => b.click()); await pause(800);
      assert.equal(summaryPosts.length, 1, 'one summary request: a second click and Refresh send none');
      await page.mouse.move(10, 10); await shot(`${version}-2-summary-waiting`);
      await card.getByText('acme-web').waitFor({ timeout: 30000 });
      await closeWin();
      assert.deepEqual(await pendingMarks(panel), { texts: [], spinners: 0 }, 'the summary ends the wait everywhere');
      assert.match(await card.locator('h3').innerText(), /^Özet · \d{2}[.:]\d{2}/, 'the summary time is named "Özet"');
      assert.equal(calls.filter((c) => NOTE.test(c.newest) && !c.after).length, 1, 'one assistant turn for the note');
      assert.equal(await page.getByText(/Composer Plus → Status panel/).count(), 0, 'the note is not a chat bubble');
      await page.mouse.move(10, 10); await shot(`${version}-3-summary-done`);
      await card.getByRole('button', { name: 'Özeti gizle' }).click();
      assert.equal(await card.count(), 0, 'closed');
      assert.equal(await page.evaluate(() => document.activeElement?.id.endsWith('-summarize')), true, 'the focus goes to Özet getir');
      await send('Morning summary please'); await card.getByText('acme-api').waitFor({ timeout: 30000 });
      assert.equal(summaryPosts.length, 1, 'a summary asked for in the chat opens the card without Özet getir');
      note('3: Özet getir: "Özet hazırlanıyor…" only in the card, one hidden note, the new summary with "Özet · HH:MM"; close; a chat request opens it again');

      // 3b. The card closed while it waits: the header's Özet getir says it instead (one place); the answer comes unseen.
      model.delay = 3000;
      await ask.click(); await card.getByText('Özet hazırlanıyor…').waitFor({ timeout: 3000 });
      await card.getByRole('button', { name: 'Özeti gizle' }).click();
      assert.equal(await ask.getAttribute('aria-label'), 'Özet hazırlanıyor…');
      assert.deepEqual({ marks: await pendingMarks(panel), faults: [...await layoutFaults(panel), ...await layoutFaults(panel, 280)] },
        { marks: { texts: [], spinners: 1 }, faults: [] }, 'card closed: only the header\'s icon button says it (its name and one spinner); no icon covers another (also 280 px wide)');
      assert.equal(await ask.getAttribute('aria-label'), 'Özet hazırlanıyor…', 'card closed: the button\'s name says it');
      await shot(`${version}-2b-summary-waiting-closed`);
      await until(async () => (await ask.getAttribute('aria-label')) === 'Özet getir', 'the summary ends the wait', 30000);
      assert.deepEqual(await pendingMarks(panel), { texts: [], spinners: 0 }); assert.equal(await card.count(), 0, 'the answer does not open the closed card');
      note('3b: the card closed while it waits: only the header says "Özet hazırlanıyor…", until the summary comes');

      // 4. A turn that ends without a summary.
      model.summary = 'skip'; model.delay = 500;
      await ask.click();
      await card.getByText('Yeni özet gelmedi.').waitFor({ timeout: 30000 });
      assert.equal(await card.getByRole('button', { name: 'Tekrar dene: Özet getir' }).count(), 1);
      assert.deepEqual(await pendingMarks(panel), { texts: [], spinners: 0 }, 'late: the wait shows nowhere');
      await page.mouse.move(10, 10); await shot(`${version}-4-summary-late`);
      note('4: a turn without a summary: "Yeni özet gelmedi." and Try again');

      // 5. Errors from the Host: a reason and Try again.
      await page.route('**/api/composer-plus.assistant-todos**', (route) => {
        const req = route.request();
        if (req.method() === 'POST' && /"action":"summary"/.test(req.postData() ?? '')) return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"asistan sohbeti yok"}' });
        if (req.method() === 'GET' && req.url().includes('refresh=1')) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"disk dolu"}' });
        return route.continue();
      });
      const alert = panel.locator('[role="alert"]');
      await refresh.click(); await alert.getByText(/Yenilenemedi: disk dolu/).waitFor({ timeout: 5000 });
      await card.getByRole('button', { name: 'Tekrar dene: Özet getir' }).click();
      await card.getByText(/Yeni özet istenemedi: asistan sohbeti yok/).waitFor({ timeout: 5000 });
      assert.deepEqual(await pendingMarks(panel), { texts: [], spinners: 0 }, 'failed: the wait shows nowhere');
      await page.mouse.move(10, 10); await shot(`${version}-5-errors`);
      await page.unroute('**/api/composer-plus.assistant-todos**');
      model.summary = 'write'; model.delay = 300;
      await alert.getByRole('button', { name: 'Tekrar dene: Yenile' }).click();
      await until(async () => (await alert.count()) === 0, 'Try again read again', 5000);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Yenile', 'Try again gives the focus to Refresh');
      await card.getByRole('button', { name: 'Tekrar dene: Özet getir' }).click();
      await card.getByText('acme-web').waitFor({ timeout: 30000 }); await closeWin();
      note('5: a failed read and a failed request each show the reason and Try again; Try again works');

      // 6. Keyboard, reduced motion, dark theme.
      await refresh.focus(); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Yenile', 'Enter keeps the focus on Refresh');
      await until(async () => (await refresh.getAttribute('aria-disabled')) === 'false', 'idle again', 5000);
      await page.emulateMedia({ reducedMotion: 'reduce' }); model.delay = 1500;
      await ask.focus(); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.id.endsWith('-summarize')), true, 'Enter keeps the focus on Özet getir');
      // At once, while it waits (the summary comes in about 1.5 s).
      assert.equal(await card.locator('.cp-st-spin').evaluate((el) => getComputedStyle(el).display, undefined, { timeout: 1000 }), 'none', 'reduced motion: no spinner');
      await refresh.click();
      assert.equal(await refresh.locator(':scope > *').evaluate((el) => getComputedStyle(el).animationName), 'none', 'reduced motion: the icon does not turn');
      assert.match(await panel.locator('h2').innerText(), /Yenileniyor…/, 'reduced motion: the text stays');
      await card.getByText('Özet hazırlanıyor…').waitFor({ state: 'detached', timeout: 30000 }); await closeWin();
      await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
      await until(() => page.evaluate(() => document.body.hasAttribute('data-ds-dark-theme')), 'dsh dark theme', 10000); await pause(300);
      model.delay = 2500;
      await ask.click(); await refresh.click(); await panel.locator('.cp-st-time[data-refreshing="true"]').waitFor();
      const contrast = await panel.locator('.cp-st-time[data-refreshing="true"]').evaluate((el) => {
        const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        const lum = (c) => { const [r, g, b] = rgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const bg = getComputedStyle(el.closest('[data-composer-plus-todos]')).backgroundColor;
        const s = getComputedStyle(el); const [a, b] = [lum(s.color), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05);
      });
      assert.ok(contrast >= 4.5, `dark: "Yenileniyor…" reads (contrast ${contrast.toFixed(2)})`);
      await shot(`${version}-6-dark`);
      await card.getByText('Özet hazırlanıyor…').waitFor({ state: 'detached', timeout: 30000 }); await closeWin();
      note(`6: Enter keeps the focus; reduced motion shows only the text; dark theme text contrast ${contrast.toFixed(2)}`);

      // 7. The morning summary: a scheduled turn's summary opens the closed card without a click.
      await page.emulateMedia({ colorScheme: 'light' });
      await card.getByRole('button', { name: 'Özeti gizle' }).click(); assert.equal(await card.count(), 0, 'closed before the morning');
      const posts7 = summaryPosts.length;
      await send('Plan the morning summary');
      const allowEnd = Date.now() + 60000; // Assistant always free allows schedule_create; an approval card (if any) is allowed
      while (!calls.some((c) => /Plan the morning summary/.test(c.newest) && c.after)) {
        if (Date.now() > allowEnd) throw Error('timed out: schedule_create');
        const allow = page.getByRole('button', { name: /^(Allow once|Bir kez izin ver|İzin ver|Allow|Onayla)$/ }).first();
        if (await allow.isVisible().catch(() => false)) await allow.click().catch(() => {}); else await pause(200);
      }
      await card.getByText('acme-docs').waitFor({ timeout: 90000 });
      assert.equal(summaryPosts.length, posts7, 'no Get summary click');
      assert.ok(calls.some((c) => /Morning summary time/.test(c.newest)), 'dsh delivered the scheduled task');
      await page.mouse.move(10, 10); await shot(`${version}-7-morning`);
      note('7: the morning summary of a scheduled task opens the card without a click');

      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
      console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${home}\n${log.split('\n').filter((l) => /error|warn/i.test(l)).slice(-30).join('\n')}`);
      await context?.close().catch(() => {});
      child.kill('SIGTERM'); await new Promise((r) => { if (child.exitCode !== null) r(); else child.once('exit', r); });
      if (passed) await rm(home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); fake.close(); }
