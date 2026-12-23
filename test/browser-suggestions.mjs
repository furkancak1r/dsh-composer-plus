// Real-app check of Get suggestions (a button of the Assistant status panel) on each dsh given: a fake model, a
// throwaway DSH_HOME and HOME, a made-up project (acme-web). Never the normal DSH_HOME, no real model. Headless,
// with Chromium's sandbox.
// 1. The panel's Get suggestions row asks Damon (POST suggest; the line under the button shows the wait).
// 2. The fake Damon starts the notes subagent, then calls status_suggestions_set: the cards' own window opens by
//    itself (no click), with the cards and no cut text.
// 3. The card's × deletes it; one click on a card sends "Öneri: <title> — <text>" once; Escape closes the window.
// 4. 2026-12-15 (Furkan: "yeni öneri getir 8 yazıyor göremiyorum ne gelmiş tıkladım tekrar başladı durduramıyorum
//    da"): with cards the row only opens the window (no POST). The window's own "Get new suggestions" asks; while the
//    notes subagent runs, "Stop" stops it: the window then shows "Stopped" and the last cards, never "No suggestions
//    came".
// 5. Cards that come while you type do not open the window: the row shows the badge N; one click on it shows those
//    N cards and asks nothing. Shown and deleted cards never come again (the Host keeps a seen list).
// 6. After a dsh restart the cards and the seen list are still there (assistant-suggestions.json).
// 7. 2026-12-23 (Furkan: "dropdown şeklinde projeler listelensin default tümü seçili olsun"): the project dropdown in
//    the panel and in the window. Step 1 asks with "All projects" (no `projects` in the POST); step 7 asks for one
//    project: the POST and the note name it, and only its card shows. Escape closes the list, not the window.
// PLAYWRIGHT=/path/to/playwright node test/browser-suggestions.mjs /path/to/dsh/lib/bin.js [...]
// SHOTS=<folder> writes screenshots there (<version>-1-badge, -2-window-cards, -3-running-stop, -4-after-stop, ...).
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
import { SUBAGENT_LINES, SUGGEST_KID_LABEL } from '../index.js';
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
const CARDS = [
  { project: 'acme-web', title: 'Tests in CI', text: 'Run the test suite on every push.', why: 'Manual runs get forgotten.', source: 'chat' },
  { title: 'Shared log view', text: 'Show the server logs on one page.', why: 'Every question needs three servers.', source: 'memory', unverified: true },
];
// Round 2 is stopped. Round 3 repeats round 1 (the shown and the deleted one) plus two new ones; round 4 (after the
// restart) repeats one of round 3 plus one new one. The Host must show only the new ones each time.
const CARDS2 = [...CARDS,
  { title: 'Weekly backup check', text: 'Verify one backup every week by hand.', why: 'A silent failure is found late.', source: 'memory' },
  { title: 'One-page deploy status', text: 'Show every deploy on one page.', why: 'Three dashboards get missed.', source: 'chat' }];
const CARDS3 = [CARDS2[2],
  { title: 'Nightly slow-query report', text: 'List the slowest queries every night.', why: 'They creep in unnoticed.', source: 'chat' }];
// Round 5 asks for acme-web only: its own card shows, the card without a project and the other project's card do not.
const CARDS4 = [{ project: 'acme-web', title: 'Smaller first page', text: 'Load the charts only when they show.', why: 'The first page is slow.', source: 'note' },
  { title: 'Team wiki', text: 'Keep the runbooks in one wiki.', why: 'They are in five places.', source: 'memory' },
  { project: 'acme-api', title: 'Rate limits', text: 'Limit the calls of one client.', why: 'One client can block the others.', source: 'note' }];
const ROUNDS = [CARDS, CARDS2, CARDS2, CARDS3, CARDS4]; // the round is how many "Get suggestions" notes the chat history already holds
const notes = []; // the "Get suggestions" note of each model call that starts a subagent
let childGate = null; // while set, the notes subagent's model call waits (so the request runs and can be stopped)
let childCalls = 0; // the notes subagents' model calls: one per request

// Fake model: the suggestions note starts the notes subagent; its answer comes back to Damon, who then calls
// status_suggestions_set. Subagent prompts of Damon must carry the fixed lines (the Host refuses them without).
const said = []; // the tool results that the chat got (printed when the check fails)
const fake = createServer((req, res) => {
  res.on('error', () => {}); // a stopped subagent closes its request while it waits
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', async () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const say = (t) => { send({ role: 'assistant', content: t }); send({}, 'stop'); res.end('data: [DONE]\n\n'); };
    const tool = (name, args) => { send({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${randomUUID().slice(0, 8)}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }); send({}, 'tool_calls'); res.end('data: [DONE]\n\n'); };
    const system = textOf(msgs.find((m) => m.role === 'system' || m.role === 'developer')?.content);
    if (/^You keep the long-term memory/.test(system)) return say('ok');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return say('Demo chat');
    if (/You predict the next message|You complete the message that the user is typing|label a coding task|Translate each line/.test(msgs.map((m) => textOf(m.content)).join('\n'))) return say('');
    // Composer Plus's guard notes ("Task discipline: …", "Composer Plus: …") are not the user's.
    const isOwn = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus → Assistant\] These to-do items wait/.test(textOf(m.content).trim());
    const newest = textOf(msgs.findLast(isOwn)?.content ?? '');
    const suggestNotes = msgs.filter((m) => m.role === 'user' && /clicked "Get suggestions"/.test(textOf(m.content))).length;
    const lastTool = textOf(msgs.findLast((m) => m.role === 'tool')?.content ?? '');
    // A tool result after the newest own message: the request's subagent already started (one agent per request).
    const after = msgs.slice(msgs.findLastIndex(isOwn) + 1).some((m) => m.role === 'tool');
    if (/CHILD: find bottlenecks/.test(newest)) { childCalls += 1; if (childGate) await childGate; return say('Bottleneck: the tests run by hand in three projects'); }
    if (/clicked "Get suggestions"/.test(newest) && !after) {
      notes.push(newest);
      // 0.2.0's tool waits unless run_in_background is true; 0.2.1+ always returns at once (no such parameter).
      const bg = (parsed.tools ?? []).find((t) => t.function?.name === 'subagent')?.function?.parameters?.properties?.run_in_background !== undefined;
      return tool('subagent', { description: SUGGEST_KID_LABEL, prompt: `CHILD: find bottlenecks in the project notes\n\n${SUBAGENT_LINES.join('\n')}`, ...(bg ? { run_in_background: true } : {}) });
    }
    if (process.env.SG_DEBUG) console.log('[fake]', JSON.stringify(system.slice(0, 40)), '| newest:', JSON.stringify(newest.slice(0, 120)), '| lastTool:', JSON.stringify(lastTool.slice(0, 80)));
    if (/Bottleneck: the tests run by hand/.test(lastTool) || /Bottleneck: the tests run by hand/.test(newest)) return tool('status_suggestions_set', { suggestions: ROUNDS[Math.max(0, Math.min(suggestNotes, ROUNDS.length) - 1)] });
    if (after) { said.push(lastTool.slice(0, 300)); return say('ok'); }
    return say('ok');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

// The dialog: no text and no button is cut, the buttons stay in it and do not cover each other.
const dialogFaults = (dialog) => dialog.evaluate((root) => {
  const r = (el) => el.getBoundingClientRect();
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const shown = (el) => r(el).width > 0 && getComputedStyle(el).display !== 'none';
  const label = (el) => (el.textContent.trim() || el.getAttribute('aria-label') || el.tagName).slice(0, 40);
  const box = r(root); const faults = [];
  const buttons = [...root.querySelectorAll('button')].filter(shown).filter((b) => !b.hasAttribute('data-suggestion-delete')); // a card's × sits on its card on purpose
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
// Only running, finite animations: a paused one never finishes (the run hung here on dsh 0.3.0-rc.2). ponytail: 3 s cap.
const settle = (p) => p.evaluate(() => Promise.race([new Promise((r) => setTimeout(r, 3000)),
  Promise.all(document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))]));

if (SHOTS) await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
try {
  for (const bin of process.argv.slice(2)) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-suggestions-')));
    const dshHome = join(home, '.dsh');
    const profile = join(dshHome, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'suggestions-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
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
          - { id: demo, name: Demo model, contextWindow: 1000000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
    const dir = join(home, 'projects', 'acme-web'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'README.md'), '# acme-web\n');
    const dir2 = join(home, 'projects', 'acme-api'); await mkdir(dir2, { recursive: true });
    const wid = randomUUID(); const wid2 = randomUUID(); const now = new Date().toISOString(); notes.length = 0;
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [wid, wid2], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: wid }, tables: { workspaces: { [wid]: { path: dir, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now }, [wid2]: { path: dir2, title: 'acme-api', sessionIds: [], createdAt: now, updatedAt: now } } } }));
    const spawnDsh = () => {
      const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3277', '--no-open'], { cwd: dir,
        env: { ...process.env, HOME: home, DSH_HOME: dshHome, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
      let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
      return { child, log: () => log };
    };
    let { child, log } = spawnDsh();
    const errors = []; const contexts = []; let page; let passed = false;
    const note = (line) => console.log(`  ${line}`);
    const shot = async (name, target) => { if (SHOTS) await target.screenshot({ path: join(SHOTS, `${version}-${name}.png`) }); };
    try {
      const openPage = async (context) => {
        for (let i = 0; i < 400 && !log().match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
        const url = log().match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
        const p = await context.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
        await p.goto(url);
        for (const name of [/^Continue$/, /^Configure later$/]) {
          const b = p.getByRole('button', { name });
          if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
        }
        const close = p.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
        if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
        await p.locator('[data-composer-input]').first().waitFor({ timeout: 20000 });
        await p.locator('button[aria-label="Damon"]').click();
        return p;
      };
      const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' }); contexts.push(context);
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"idleSwitch":false}'); });
      page = await openPage(context);
      const panel = page.locator('[data-composer-plus-todos]');
      const sgBtn = panel.locator('button[data-composer-plus-suggest]');
      const sgDialog = page.locator('dialog[data-composer-plus-suggestions]');
      // The Get suggestions row is in the Notlar tab (2026-12-15: tabs). Without your pick the panel shows the first tab
      // with cards, so a subagent that starts (Sürüyor) takes the panel away from Notlar: pick Notlar, as a user does.
      const showNotes = async (root) => {
        const tab = root.locator('[role="tab"][data-tab="notes"]'); await tab.waitFor({ timeout: 30000 });
        // Click also when it shows as selected: before the cards load, Notlar is only the default, and the panel leaves it
        // for the first tab with cards. Only a click keeps it.
        await tab.click();
        await until(async () => (await tab.getAttribute('aria-selected')) === 'true', 'the Notlar tab shows', 5000);
      };
      await showNotes(panel);
      await sgBtn.waitFor({ timeout: 20000 });
      assert.match(await sgBtn.innerText(), /Get suggestions/, 'the row asks for suggestions');

      // The project dropdown under the row: All projects by default; a tick on a project leaves it, the last untick
      // brings it back; the search filters; Escape closes the list and gives the focus back to its button.
      const projBtn = panel.locator('[data-suggest-projects]'); const projName = projBtn.locator('.cp-sgp-name');
      const boxIn = (root, key) => root.locator(`input[data-suggest-project="${key}"]`);
      assert.equal(await projName.innerText(), 'All projects', 'all projects by default');
      await projBtn.click();
      assert.deepEqual(await panel.locator('.cp-sgp-row').allInnerTexts(), ['All projects', 'acme-web', 'acme-api'], 'each project of dsh, without the assistant\'s own folder');
      assert.equal(await boxIn(panel, '').isChecked(), true); assert.equal(await boxIn(panel, wid).isChecked(), false);
      await boxIn(panel, wid).click(); await boxIn(panel, wid2).click();
      assert.equal(await projName.innerText(), '2 projects'); assert.equal(await boxIn(panel, '').isChecked(), false);
      await boxIn(panel, wid2).click(); assert.equal(await projName.innerText(), 'acme-web', 'one project shows its name');
      await panel.locator('.cp-sgp-search').fill('api'); assert.deepEqual(await panel.locator('.cp-sgp-row').allInnerTexts(), ['All projects', 'acme-api'], 'the search filters');
      await panel.locator('.cp-sgp-search').fill(''); await boxIn(panel, wid).click();
      assert.equal(await projName.innerText(), 'All projects', 'the last untick is all projects again'); assert.equal(await boxIn(panel, '').isChecked(), true);
      await shot('0-projects', panel);
      await page.keyboard.press('Escape');
      assert.equal(await projBtn.getAttribute('aria-expanded'), 'false', 'Escape closes the list');
      assert.equal(await projBtn.evaluate((el) => el === document.activeElement), true, 'the focus is back on its button');
      note('0: the project dropdown: all by default, one or more, search, Escape');

      // 1+2. One click asks; the cards' window opens by itself when they arrive.
      const [askResponse] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/composer-plus.assistant-todos') && r.request().method() === 'POST', { timeout: 30000 }),
        sgBtn.click(),
      ]);
      assert.equal(askResponse.status(), 200, 'the ask POST is accepted');
      assert.deepEqual(Object.keys(JSON.parse(askResponse.request().postData())).sort(), ['action', 'sessionId'], 'all projects: no `projects` in the request');
      assert.equal(await sgBtn.getAttribute('aria-busy'), 'true', 'the row shows that it runs');
      await sgDialog.waitFor({ timeout: 120000 });
      note('1: the ask goes out; the row waits');
      await settle(page);
      assert.deepEqual(await dialogFaults(sgDialog), [], 'no cut text, no covering buttons');
      const cardTexts = await sgDialog.locator('[data-suggestion]').allInnerTexts();
      assert.equal(cardTexts.length, 2, 'both cards show');
      assert.match(cardTexts[0], /Tests in CI/); assert.match(cardTexts[1], /not verified|unverified/i);
      const scrollBox = sgDialog.locator('.cp-sg-scroll');
      assert.equal(await scrollBox.count(), 1, 'the cards scroll in their own box, under the fixed header');
      const headBefore = await sgDialog.locator('h2').first().boundingBox();
      await scrollBox.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await pause(300);
      const headAfter = await sgDialog.locator('h2').first().boundingBox();
      assert.deepEqual([headAfter.x, headAfter.y], [headBefore.x, headBefore.y], 'the header stays put while the cards scroll');
      await page.mouse.move(10, 10); await shot('1-window', sgDialog);
      note('2: the window opened by itself with the cards');

      // 3. The card's × deletes it; the remaining card stays for step 4; Escape closes (no badge after opening).
      // A successful send consumes its card (tested in step 5, where another card stays so the window stays open).
      const delBtn = sgDialog.locator('[data-suggestion-delete]').first();
      assert.match(await delBtn.getAttribute('aria-label') ?? '', /Delete suggestion: Tests in CI/, 'the × names its card');
      await delBtn.click();
      await until(async () => (await sgDialog.locator('[data-suggestion]').count()) === 1, 'the deleted card is gone', 20000);
      assert.doesNotMatch(await sgDialog.locator('[data-suggestion]').first().innerText(), /Tests in CI/, 'the deleted card left');
      assert.match(await sgDialog.locator('[data-suggestion]').first().innerText(), /Shared log view/, 'the other card stays');
      note('3a: × deletes the card');
      await page.keyboard.press('Escape');
      await sgDialog.waitFor({ state: 'hidden', timeout: 5000 });
      assert.equal(await panel.locator('[data-suggest-count]').count(), 0, 'opened: no badge');

      // 4. With cards the row only opens the window (no POST). The window's own button asks; a page reload while the
      // notes subagent runs shows the request again; Stop stops it: "Stopped", the last cards, no "No suggestions came".
      const posts = []; const track = (p) => p.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/composer-plus.assistant-todos')) posts.push(JSON.parse(r.postData() ?? '{}').action); });
      track(page);
      await showNotes(panel);
      assert.match(await sgBtn.innerText(), /Suggestions/, 'with cards the row says "Suggestions"'); assert.doesNotMatch(await sgBtn.innerText(), /Get /, 'never "Get new suggestions" in the row');
      let p0 = posts.length;
      await sgBtn.click(); await sgDialog.waitFor({ timeout: 5000 }); await pause(500);
      assert.deepEqual(posts.slice(p0), [], 'a click on the row asks nothing');
      const askBtn = sgDialog.locator('[data-dc="suggest"]'); const stopBtn = sgDialog.locator('[data-dc="suggest-stop"]');
      assert.equal(await askBtn.innerText(), 'Get new suggestions', 'the window\'s own ask control');
      let release; childGate = new Promise((r) => { release = r; }); const kids0 = childCalls;
      await askBtn.click();
      await until(() => childCalls === kids0 + 1, 'the notes subagent runs', 60000);
      await stopBtn.waitFor({ timeout: 5000 });
      assert.deepEqual(posts.slice(p0), ['suggest'], 'the window asked once');
      await page.reload();
      await page.locator('[data-composer-input]').first().waitFor({ timeout: 20000 });
      if (!(await panel.waitFor({ timeout: 5000 }).then(() => true, () => false))) await page.locator('button[aria-label="Damon"]').click();
      await showNotes(panel); // a reload forgets the tab pick (page life)
      await until(async () => (await sgBtn.getAttribute('aria-busy')) === 'true', 'after a page reload the row shows the running request', 20000);
      await sgBtn.click(); await stopBtn.waitFor({ timeout: 5000 });
      assert.equal(await stopBtn.innerText(), 'Stop'); assert.equal(await askBtn.count(), 0, 'no ask control while it runs');
      assert.equal(await sgDialog.locator('[data-dc-suggest-state="loading"]').count(), 1, 'the running line');
      assert.equal(await sgDialog.locator('[data-suggestion]').count(), 1, 'the last cards stay while it runs');
      await settle(page); await page.mouse.move(10, 10); await shot('3-running-stop', sgDialog);
      await pause(500); // the window's click guard
      await stopBtn.click();
      await sgDialog.locator('[data-dc-suggest-state="stopped"]').waitFor({ timeout: 10000 });
      assert.deepEqual(posts.slice(p0), ['suggest', 'suggestStop'], 'one stop POST');
      release(); childGate = null;
      await pause(4000); // the stopped subagent settles and Damon's next turn ends; the panel reads again
      assert.equal(await sgDialog.locator('[data-dc-suggest-state="stopped"]').innerText(), 'Stopped', 'still stopped');
      assert.doesNotMatch(await sgDialog.innerText(), /No suggestions came/, 'no "gelmedi" after a stop');
      assert.equal(await sgDialog.locator('[data-suggestion]').count(), 1, 'the last cards stay');
      assert.equal(childCalls, kids0 + 1, 'one notes subagent for the request');
      assert.equal(await askBtn.innerText(), 'Get new suggestions', 'after a stop the window asks again');
      await page.mouse.move(10, 10); await shot('4-after-stop', sgDialog);
      await page.keyboard.press('Escape'); await sgDialog.waitFor({ state: 'hidden', timeout: 5000 });
      note('4: the row opened the window without a POST; the window asked once; a page reload showed the running request; Stop stopped it (Stopped, the last card, no "No suggestions came", one subagent)');

      // 5. Cards that come while you type do not open the window: the row's badge N; one click shows those N cards
      // and asks nothing. Shown and deleted cards never come again (round 3 repeats both old titles).
      await sgBtn.click(); await sgDialog.waitFor({ timeout: 5000 }); await pause(500);
      p0 = posts.length;
      childGate = new Promise((r) => { release = r; }); // the cards come only after you started typing
      await askBtn.click(); await stopBtn.waitFor({ timeout: 5000 });
      await page.keyboard.press('Escape'); await sgDialog.waitFor({ state: 'hidden', timeout: 5000 });
      const composer = page.locator('[data-composer-input]').first();
      await composer.click(); await page.keyboard.type('draft');
      release(); childGate = null;
      const badge = sgBtn.locator('[data-suggest-count]');
      await badge.waitFor({ timeout: 120000 });
      await pause(1000);
      assert.equal(await sgDialog.count(), 0, 'no window while you type');
      assert.equal(await badge.innerText(), '2', 'the badge N in the row');
      await page.mouse.move(10, 10); await shot('1-badge', panel);
      await sgBtn.click(); await sgDialog.waitFor({ timeout: 5000 }); await pause(500);
      assert.deepEqual(posts.slice(p0), ['suggest'], 'the badge click asked nothing');
      const texts2 = await sgDialog.locator('[data-suggestion]').allInnerTexts();
      assert.equal(texts2.length, 2, 'the window shows those N cards');
      assert.match(texts2[0], /Weekly backup check/); assert.match(texts2[1], /One-page deploy status/);
      assert.doesNotMatch(texts2.join('\n'), /Tests in CI|Shared log view/, 'the old and deleted cards do not come again');
      assert.equal(await badge.count(), 0, 'opened: the badge clears');
      await settle(page); await page.mouse.move(10, 10); await shot('2-window-cards', sgDialog);
      // 5b. One click sends once; the Host consumes that card, the sent line confirms it, the other card stays.
      await pause(500); // the dialog's 400 ms click guard
      await sgDialog.locator('[data-suggestion]').first().click();
      await until(async () => (await sgDialog.locator('[data-dc-sent]').innerText()).trim() !== '', 'the sent line', 20000);
      assert.match(await sgDialog.locator('[data-dc-sent]').innerText(), /Weekly backup check/, 'the send is confirmed');
      await until(async () => (await sgDialog.locator('[data-suggestion]').count()) === 1, 'the sent card is consumed', 20000);
      assert.match(await sgDialog.locator('[data-suggestion]').first().innerText(), /One-page deploy status/, 'the other card stays');
      assert.doesNotMatch(await sgDialog.locator('[data-suggestion]').first().innerText(), /Weekly backup check/, 'a sent card does not show again');
      note('5b: one click sends once; the sent card is consumed and the other stays');
      await page.keyboard.press('Escape'); await sgDialog.waitFor({ state: 'hidden', timeout: 5000 });
      await composer.click(); await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A'); await page.keyboard.press('Backspace');
      note('5: cards that came while typing: the badge 2; one click showed those 2 cards and asked nothing; only new cards came');

      // 6. A dsh restart keeps the cards and the seen list (assistant-suggestions.json) and leaves no running request:
      // the next ask proposes only what was never shown (round 4 repeats a round-3 card; only its new card may show).
      child.kill('SIGTERM');
      await new Promise((r) => { if (child.exitCode !== null) r(); else child.once('exit', r); });
      await page.close().catch(() => {});
      ({ child, log } = spawnDsh());
      const page2 = await openPage(context);
      track(page2);
      const panel2 = page2.locator('[data-composer-plus-todos]');
      const sgBtn2 = panel2.locator('button[data-composer-plus-suggest]');
      await showNotes(panel2);
      await sgBtn2.waitFor({ timeout: 20000 });
      await pause(2000);
      assert.equal(await sgBtn2.getAttribute('aria-busy'), 'false', 'after a restart no request runs');
      p0 = posts.length;
      await sgBtn2.click();
      const sgDialog2 = page2.locator('dialog[data-composer-plus-suggestions]');
      await sgDialog2.waitFor({ timeout: 5000 }); await pause(500);
      assert.deepEqual(posts.slice(p0), [], 'the row opened the window without a POST');
      await sgDialog2.locator('[data-dc="suggest"]').click();
      await until(async () => /Nightly slow-query report/.test(await sgDialog2.innerText()), 'the new card in the open window', 120000);
      const texts3 = await sgDialog2.locator('[data-suggestion]').allInnerTexts();
      assert.equal(texts3.length, 1, 'only the never-shown card shows after the restart');
      assert.match(texts3[0], /Nightly slow-query report/);
      note('6: after a restart no request ran; only never-shown cards came');

      // 7. One project, chosen in the window: the POST and the note name it, and only its card shows.
      const proj2 = sgDialog2.locator('[data-suggest-projects]'); const projName2 = proj2.locator('.cp-sgp-name');
      assert.equal(await projName2.innerText(), 'All projects');
      await proj2.click(); await boxIn(sgDialog2, wid).click();
      assert.equal(await projName2.innerText(), 'acme-web');
      await settle(page2); assert.deepEqual(await dialogFaults(sgDialog2), [], 'the open list: no cut text, no covering buttons');
      await shot('5-window-projects', sgDialog2);
      // A low window: the open list does not fit, so the content scrolls and the ask button stays in reach.
      await page2.setViewportSize({ width: 1280, height: 360 }); await settle(page2);
      const content = sgDialog2.locator('.cp-dc-in'); const ask2 = sgDialog2.locator('[data-dc="suggest"]');
      assert.ok(await content.evaluate((el) => el.scrollHeight > el.clientHeight), 'the open list does not fit a low window');
      const contentBox = await content.boundingBox(); await page2.mouse.move(contentBox.x + contentBox.width / 2, contentBox.y + 4);
      await page2.mouse.wheel(0, 2000); await pause(500);
      const reached = await ask2.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return el === top || el.contains(top); });
      assert.ok(reached, 'the wheel brings the ask button into the low window');
      await shot('6-low-window', sgDialog2);
      await page2.setViewportSize({ width: 1280, height: 860 }); await settle(page2);
      await page2.keyboard.press('Escape'); await pause(300);
      assert.equal(await proj2.getAttribute('aria-expanded'), 'false', 'Escape closes the list'); assert.equal(await sgDialog2.count(), 1, 'the window stays open');
      const [scoped] = await Promise.all([
        page2.waitForRequest((r) => r.url().includes('/api/composer-plus.assistant-todos') && r.method() === 'POST', { timeout: 30000 }),
        sgDialog2.locator('[data-dc="suggest"]').click(),
      ]);
      assert.deepEqual(JSON.parse(scoped.postData()).projects, [wid], 'the request names the project');
      await until(async () => /Smaller first page/.test(await sgDialog2.innerText()), 'the project\'s card in the open window', 120000);
      const texts4 = await sgDialog2.locator('[data-suggestion]').allInnerTexts();
      assert.equal(texts4.length, 1, 'only the chosen project\'s card'); assert.match(texts4[0], /acme-web[\s\S]*Smaller first page/);
      assert.match(notes.at(-1), /The user chose only these projects for this click[\s\S]*- "acme-web" \(folder: /); assert.doesNotMatch(notes.at(-1), /acme-api/);
      assert.ok(notes.slice(0, -1).every((n) => !/The user chose only these projects/.test(n)), 'the earlier notes were for all projects');
      assert.equal(await projName2.innerText(), 'acme-web', 'the choice stays');
      note('7: one project: the request and the note name it; only its card shows');

      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
      console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${home}\n  tool results: ${JSON.stringify(said)}\n${log().split('\n').filter((l) => /error|warn|suggest/i.test(l) && !l.includes('token=')).slice(-30).join('\n')}`);
      for (const c of contexts) await c.close().catch(() => {});
      if (child.exitCode === null) { child.kill('SIGTERM'); await new Promise((r) => { if (child.exitCode !== null) r(); else child.once('exit', r); }); }
      if (passed) await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  }
} finally { await browser.close(); fake.close(); }
