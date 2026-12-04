// Real-app check that Privacy shield (privacyShield) switched off, its default, leaves the Damon chat as it is on main.
// Each dsh given runs twice with the same steps: once with the files of REF (default origin/main, a git archive in the
// temp folder) and once with this checkout. Then the two runs are compared:
// - the look: the same Composer Plus attributes on the page, the same header buttons, the same composer box and tabs,
//   and no Privacy shield element or style;
// - a typed message reaches the model as typed (no mask) and the composer empties; a reply card comes;
// - the model gets the same tools, and dsh's read, grep and glob give the same results: no Privacy shield refusal, also
//   for a grep of the throwaway HOME, the folder that holds the vault folder;
// - the page asks the privacy route nothing about a chat (only the switch state).
// A throwaway dsh (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a fake model on 127.0.0.1, made-up data),
// headless Chrome with its sandbox. SHOTS=<folder> writes privacy-off-<ref|branch>-<dsh version>.png.
// PLAYWRIGHT=/path/to/playwright [REF=origin/main] node test/browser-privacy-off.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const REF = process.env.REF ?? 'origin/main';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');
// Made-up personal data: with the switch off, the model gets it as typed (as on main).
const TYPED = 'Merhaba, Ahmet Yılmaz için ahmet.yilmaz@example.com adresine kısa bir not yaz.';
const NOTE = 'Toplantı notu: Ahmet Yılmaz, ahmet.yilmaz@example.com, TR330006100519786457841326.\n';

/** What the open Damon chat shows: Composer Plus attributes, header buttons, boxes, Privacy shield elements and styles. */
const look = (page) => page.evaluate(() => {
  const names = new Set();
  for (const el of document.querySelectorAll('*')) for (const a of el.getAttributeNames()) if (a.startsWith('data-composer-plus')) names.add(a);
  const box = (sel) => { const el = document.querySelector(sel); if (el === null) return null; const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const header = [...document.querySelectorAll('[class*="_headerUtilities"] button, [class*="_headerActions"] button')].map((b) => b.getAttribute('aria-label') ?? b.textContent.trim());
  return { attributes: [...names].sort(), header, input: box('[data-composer-input]'), tabs: box('[data-conversation-tabs]'),
    privacyElements: document.querySelectorAll('[data-composer-plus-privacy-chat],[data-composer-plus-privacy-bar],[data-composer-plus-privacy-block],[data-composer-plus-privacy-toggle],[data-composer-plus-privacy-raw]').length,
    privacyStyles: [...document.querySelectorAll('style')].filter((s) => s.textContent.includes('.cp-priv-')).length };
});

/** The tool results of the newest Damon request after `marker`: [{name, text}]. */
const toolResults = (requests, marker) => {
  const at = (b) => (b.messages ?? []).findLastIndex((m) => m.role === 'user' && textOf(m.content).trim() === marker);
  const req = requests.findLast((b) => at(b) >= 0 && b.messages.slice(at(b)).some((m) => m.role === 'tool'));
  if (req === undefined) return null;
  const msgs = req.messages; const from = at(req);
  const names = new Map();
  for (const m of msgs.slice(from)) for (const c of m.tool_calls ?? []) names.set(c.id, c.function?.name);
  return msgs.slice(from).filter((m) => m.role === 'tool').map((m) => ({ name: names.get(m.tool_call_id) ?? '?', text: textOf(m.content) }));
};

const calls = []; const requests = [];
const model = await fakeModel(calls, 'tr', { onRequest: (body) => requests.push(body) });
const refDir = await mkdtemp(join(tmpdir(), 'cp-privacy-off-ref-'));
execFileSync('git', ['archive', '--format=tar', `--output=${join(refDir, 'ref.tar')}`, REF], { cwd: repo });
execFileSync('tar', ['-xf', join(refDir, 'ref.tar'), '-C', refDir]);
await rm(join(refDir, 'ref.tar'));
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
let failed = false;
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const runs = {};
    for (const [which, plugin] of [['ref', refDir], ['branch', repo]]) {
      const where = await demoHome(model.address().port, { plugin });
      let demo; let context; let page; let passed = false; const errors = [];
      try {
        await writeFile(join(where.home, 'Assistant', 'notes-demo.md'), NOTE);
        demo = await startDemo(bin, where, 3900 + index * 2 + (which === 'ref' ? 0 : 1));
        const { sessionId } = await seed(demo.url, { model });
        const { rpc } = await rpcOf(demo.url);
        context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 860 }, colorScheme: 'light' });
        await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
        page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
        const privacyAsks = [];
        page.on('request', (r) => { const u = new URL(r.url()); if (u.pathname === '/api/composer-plus.privacy') privacyAsks.push(`${r.method()} ${u.search}`); });
        await page.goto(demo.url);
        for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
          const b = page.getByRole('button', { name });
          if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
        }
        await page.keyboard.press('Escape');
        await page.locator('button[aria-label="Damon"]').click();
        await page.locator('[data-composer-plus-todos]').waitFor({ timeout: 30000 });
        for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1500 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
        const feed = page.locator('[data-composer-plus-reply-feed]');
        await feed.waitFor({ timeout: 20000 });
        // 1. A typed message: the model gets it as typed, the composer empties, a reply card comes.
        const cards = await feed.locator('article.cp-rc').count();
        const input = page.locator('[data-composer-input]');
        await input.click(); await page.keyboard.type(TYPED, { delay: 2 }); await page.keyboard.press('Enter');
        await until(() => calls.some((c) => c.newest === TYPED), `${which}: the model got the typed message`);
        const draft = await until(async () => { const t = await input.evaluate((el) => el.innerText.replace(/\u200b/g, '').trim()); return t === '' ? 'empty' : null; }, `${which}: the composer empties`, 10000).catch(() => 'not empty');
        await until(async () => (await feed.locator('article.cp-rc').count()) > cards, `${which}: a reply card for the message`, 30000);
        const asTyped = requests.some((b) => (b.messages ?? []).some((m) => m.role === 'user' && textOf(m.content).trim() === TYPED));
        // 2. dsh's read, grep and glob in the Damon chat (grep of the throwaway HOME, which holds the vault folder). Assistant
        // always free (on by default) refuses tools in the Damon chat itself: it goes off in both runs for this step.
        const free = await page.evaluate(async () => (await fetch('/api/composer-plus.assistant-free', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"on":false}' })).status);
        assert.equal(free, 200, `${which}: Assistant always free off`);
        const marker = `DEMO-TOOLS ${join(where.home, 'Assistant')} ${where.home}`;
        await rpc('session/prompt', { request: { requestId: `tools-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: marker }] } });
        const results = await until(() => toolResults(requests, marker), `${which}: the tool results reached the model`);
        await until(() => calls.some((c) => c.newest === marker && c.step >= 1), `${which}: the turn after the tools`);
        await pause(1500);
        const tools = [...new Set(requests.filter((b) => (b.tools ?? []).some((t) => t.function?.name === 'todo_list_add')).at(-1).tools.map((t) => t.function?.name))].sort();
        const seen = await look(page);
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `privacy-off-${which}-${version}.png`) });
        runs[which] = { draft, asTyped, results: results.map((r) => ({ name: r.name, refused: /Privacy Shield/i.test(r.text), hasNote: r.text.includes('Ahmet Yılmaz') })), tools, look: seen, privacyAsks, errors };
        console.log(`  MEASURE ${which} ${JSON.stringify(runs[which])}`);
        console.log(`  RESULTS ${which} ${JSON.stringify(results.map((r) => [r.name, r.text.slice(0, 160)]))}`);
        passed = true;
      } finally {
        if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
        if (!passed) { failed = true; console.log(`  ${which}: home kept: ${where.home}\n${(demo?.log ?? '').split('\n').filter((line) => /error|warn/i.test(line)).slice(-20).join('\n')}`); }
        await context?.close().catch(() => {});
        if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
        if (passed) await rm(where.home, { recursive: true, force: true });
      }
    }
    const { ref, branch } = runs;
    for (const [which, run] of Object.entries(runs)) {
      assert.equal(run.asTyped, true, `${which}: the model got the typed message as typed`);
      assert.equal(run.draft, 'empty', `${which}: the composer empties after the send`);
      assert.ok(run.results.length > 0 && run.results.every((r) => !r.refused), `${which}: no tool call refused ${JSON.stringify(run.results)}`);
      assert.equal(run.results.find((r) => r.name === 'read')?.hasNote, true, `${which}: read gives the file as it is ${JSON.stringify(run.results)}`);
      assert.deepEqual(run.errors, [], `${which}: no page errors`);
    }
    assert.deepEqual(branch.results, ref.results, 'the same tool results as main');
    assert.deepEqual(branch.tools, ref.tools, 'the same tools as main');
    assert.deepEqual(branch.look.attributes, ref.look.attributes, 'the same Composer Plus elements as main');
    assert.deepEqual(branch.look.header, ref.look.header, 'the same header buttons as main');
    assert.deepEqual([branch.look.input, branch.look.tabs], [ref.look.input, ref.look.tabs], 'the same composer box and tabs as main');
    assert.deepEqual([branch.look.privacyElements, branch.look.privacyStyles], [0, 0], 'no Privacy shield element or style while it is off');
    assert.ok(branch.privacyAsks.every((a) => a === 'GET '), `the page asks only the switch state: ${JSON.stringify(branch.privacyAsks)}`);
    console.log(`PASS dsh ${version}`);
  }
} finally {
  await browser.close(); model.close();
  if (!failed) await rm(refDir, { recursive: true, force: true });
}
