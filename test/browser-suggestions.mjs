// Real-app check of Get suggestions (a button of the Assistant status panel) on each dsh given: a fake model, a
// throwaway DSH_HOME and HOME, a made-up project (acme-web). Never the normal DSH_HOME, no real model. Headless,
// with Chromium's sandbox.
// 1. The panel's Get suggestions row asks Damon (POST suggest; the line under the button shows the wait).
// 2. The fake Damon starts the notes subagent, then calls status_suggestions_set: the cards' own window opens by
//    itself (no click), with the cards and no cut text.
// 3. The card's × deletes it; one click on a card sends "Öneri: <title> — <text>" once; Escape closes the window.
// 4. Every row click asks for new suggestions: shown and deleted ones never come again (the Host keeps a seen list).
// 5. After a dsh restart the cards and the seen list are still there (assistant-suggestions.json).
// PLAYWRIGHT=/path/to/playwright node test/browser-suggestions.mjs /path/to/dsh/lib/bin.js [...]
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
// Round 2 repeats round 1 (the shown and the deleted one) plus two new ones; round 3 (after the restart) repeats
// one of round 2 plus one new one. The Host must show only the new ones each time.
const CARDS2 = [...CARDS,
  { title: 'Weekly backup check', text: 'Verify one backup every week by hand.', why: 'A silent failure is found late.', source: 'memory' },
  { title: 'One-page deploy status', text: 'Show every deploy on one page.', why: 'Three dashboards get missed.', source: 'chat' }];
const CARDS3 = [CARDS2[2],
  { title: 'Nightly slow-query report', text: 'List the slowest queries every night.', why: 'They creep in unnoticed.', source: 'chat' }];
const ROUNDS = [CARDS, CARDS2, CARDS3]; // the round is how many "Get suggestions" notes the chat history already holds

// Fake model: the suggestions note starts the notes subagent; its answer comes back to Damon, who then calls
// status_suggestions_set. Subagent prompts of Damon must carry the fixed lines (the Host refuses them without).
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
    if (/^You keep the long-term memory/.test(system)) return say('ok');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return say('Demo chat');
    if (/You predict the next message|You complete the message that the user is typing|label a coding task|Translate each line/.test(msgs.map((m) => textOf(m.content)).join('\n'))) return say('');
    // Composer Plus's guard notes ("Task discipline: …", "Composer Plus: …") are not the user's.
    const isOwn = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus → Assistant\] These to-do items wait/.test(textOf(m.content).trim());
    const newest = textOf(msgs.findLast(isOwn)?.content ?? '');
    const suggestNotes = msgs.filter((m) => m.role === 'user' && /clicked "Get suggestions"/.test(textOf(m.content))).length;
    const lastTool = textOf(msgs.findLast((m) => m.role === 'tool')?.content ?? '');
    if (/CHILD: find bottlenecks/.test(newest)) return say('Bottleneck: the tests run by hand in three projects');
    if (/clicked "Get suggestions"/.test(newest)) {
      // 0.2.0's tool waits unless run_in_background is true; 0.2.1+ always returns at once (no such parameter).
      const bg = (parsed.tools ?? []).find((t) => t.function?.name === 'subagent')?.function?.parameters?.properties?.run_in_background !== undefined;
      return tool('subagent', { description: 'Project notes', prompt: `CHILD: find bottlenecks in the project notes\n\n${SUBAGENT_LINES.join('\n')}`, ...(bg ? { run_in_background: true } : {}) });
    }
    const after = msgs.slice(msgs.findLastIndex(isOwn) + 1).some((m) => m.role === 'tool');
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
const settle = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));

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
      await sgBtn.waitFor({ timeout: 20000 });
      assert.match(await sgBtn.innerText(), /Get suggestions/, 'the row asks for suggestions');

      // 1+2. One click asks; the cards' window opens by itself when they arrive.
      const [askResponse] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/composer-plus.assistant-todos') && r.request().method() === 'POST', { timeout: 30000 }),
        sgBtn.click(),
      ]);
      assert.equal(askResponse.status(), 200, 'the ask POST is accepted');
      assert.equal(await sgBtn.getAttribute('aria-disabled'), 'true', 'the row waits');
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

      // 3. The card's × deletes it; one click sends once; Escape closes (no badge after opening).
      const delBtn = sgDialog.locator('[data-suggestion-delete]').first();
      assert.match(await delBtn.getAttribute('aria-label') ?? '', /Delete suggestion: Tests in CI/, 'the × names its card');
      await delBtn.click();
      await until(async () => (await sgDialog.locator('[data-suggestion]').count()) === 1, 'the deleted card is gone', 20000);
      assert.doesNotMatch(await sgDialog.locator('[data-suggestion]').first().innerText(), /Tests in CI/, 'the deleted card left');
      note('3a: × deletes the card');
      await pause(500); // the dialog's 400 ms click guard between the delete and the send
      const firstCard = sgDialog.locator('[data-suggestion]').first();
      await firstCard.click();
      await until(async () => (await sgDialog.locator('[data-dc-sent]').innerText()).trim() !== '', 'the sent line', 20000);
      assert.equal(await firstCard.getAttribute('aria-disabled'), 'true', 'a sent card does not send again');
      assert.match(await sgDialog.locator('[data-dc-sent]').innerText(), /Shared log view/, 'the send is confirmed');
      await page.keyboard.press('Escape');
      await sgDialog.waitFor({ state: 'hidden', timeout: 5000 });
      assert.equal(await panel.locator('[data-suggest-count]').count(), 0, 'opened: no badge');

      // 4. Every row click asks for new suggestions: the shown and the deleted ones never come again (round 2
      // repeats both old titles; only its two new cards may show).
      await sgBtn.click();
      await sgDialog.waitFor({ timeout: 120000 });
      const texts2 = await sgDialog.locator('[data-suggestion]').allInnerTexts();
      assert.equal(texts2.length, 2, 'only the new cards show');
      assert.match(texts2[0], /Weekly backup check/); assert.match(texts2[1], /One-page deploy status/);
      assert.doesNotMatch(texts2.join('\n'), /Tests in CI|Shared log view/, 'the old and deleted cards do not come again');
      await page.keyboard.press('Escape');
      await sgDialog.waitFor({ state: 'hidden', timeout: 5000 });
      note('4: a new click proposes new cards only');

      // 5. A dsh restart keeps the cards and the seen list (assistant-suggestions.json): the next click proposes
      // only what was never shown (round 3 repeats a round-2 card; only its new card may show).
      child.kill('SIGTERM');
      await new Promise((r) => { if (child.exitCode !== null) r(); else child.once('exit', r); });
      await page.close().catch(() => {});
      ({ child, log } = spawnDsh());
      const page2 = await openPage(context);
      const panel2 = page2.locator('[data-composer-plus-todos]');
      const sgBtn2 = panel2.locator('button[data-composer-plus-suggest]');
      await sgBtn2.waitFor({ timeout: 20000 });
      await sgBtn2.click();
      const sgDialog2 = page2.locator('dialog[data-composer-plus-suggestions]');
      await sgDialog2.waitFor({ timeout: 120000 });
      const texts3 = await sgDialog2.locator('[data-suggestion]').allInnerTexts();
      assert.equal(texts3.length, 1, 'only the never-shown card shows after the restart');
      assert.match(texts3[0], /Nightly slow-query report/);
      note('5: after a restart only never-shown cards come');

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
