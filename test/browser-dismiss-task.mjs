// Real-app check of the dismissed task cards (Furkan, 2026-11-24: a failed task "hâlâ listede takılı kaldı"), on each dsh
// given, with the card stack demo (scripts/demo-card-stack.mjs: a throwaway DSH_HOME and HOME, a fake model on 127.0.0.1,
// made-up items). Headless, with Chromium's sandbox. Never the user's dsh home.
// 1. Two subagents of the Damon chat fail (the fake model answers HTTP 400): two Sorun cards.
// 2. Gizle (the card's "…" menu; 2026-12-15 it replaced ×) on the first card hides it, the Host keeps it (a second
//    browser context has no such card), no message is sent.
// 3. "Damon'a sor" of the second card writes its data ("Görev: …") into the composer; it is sent. The fake model, as
//    the prompt rule asks, starts a replacement and calls todo_list_remove with task in the same turn: the card leaves the
//    stack, for this page and the Host (no click on Gizle).
// 4. The tabs stay where you last chose; a new Sorun card takes the panel to Sorun once.
// 5. A subagent that ends its turn without an answer: a Sorun card that says "Yanıt vermeden bitti" (error report
//    2026-12-28, H1). No other card says it. No page errors.
// PLAYWRIGHT=/path/to/playwright node test/browser-dismiss-task.mjs /path/to/dsh/lib/bin.js [...]
// SHOTS=<folder> writes the stack before and after each dismiss.
// The auto queue is off in these steps. With it on, a backlog review of the sample to-dos can run when the test sends its
// message, and the queue then refuses the tools of that message: it has no mark of a message that the user typed.
// QUEUE_RACE=1 checks only that moment, in place of the steps above, with the queue on: the user types the message while
// the model still answers a backlog review. The message gets its tools, and the queue loses none of its own calls.
// CI does not run it: test/assistant-queue-start.test.mjs checks the same rules without a dsh.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const calls = []; const refusals = [];
const model = await fakeModel(calls, 'tr', { onRequest: (body) => { for (const m of body.messages ?? []) if (m.role === 'tool' && JSON.stringify(m.content).includes('Damon queue:')) refusals.push(JSON.stringify(m.content)); } });
const browser = await chromium.launch({ headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
/** The moment of QUEUE_RACE=1: the fake model holds its answer to the review until the message is in the chat. */
async function queueRace(bin, where, port, note) {
  const held = Promise.withResolvers();
  let reviews = 0;
  // Only the first review waits. The model answers each later one at once.
  model.state.onReview = (answer) => { if (++reviews === 1) held.resolve(answer); else answer(); };
  let demo;
  try {
    demo = await startDemo(bin, where, port);
    const { sessionId } = await seed(demo.url, { model });
    const { rpc, get } = await rpcOf(demo.url);
    const answer = await Promise.race([held.promise, pause(30000).then(() => { throw Error('timed out: a backlog review starts'); })]);
    // As the dsh window sends it: a UUID and the time zone.
    await rpc('session/prompt', { request: { requestId: randomUUID(), clientTimeZone: 'Europe/Istanbul', sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-FAILED-TASKS' }] } });
    answer();
    note('race: the message came while the model answered the review');
    await until(() => calls.some((c) => c.newest.trim() === 'DEMO-FAILED-TASKS' && c.step === 2), 'the model got the two tool results');
    const receipts = Object.values(JSON.parse(readFileSync(join(where.dshHome, 'storages/dsh-composer-plus/assistant-auto-queue.json'), 'utf8')).effects).map((e) => `${e.state}${e.call === undefined ? ' without call' : ''}`);
    note(`race: receipts of the queue after the message: ${receipts.join(', ') || 'none'}`);
    assert.deepEqual([...new Set(refusals)], [], 'the queue refuses no tool of the message');
    await until(async () => ((await get(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(sessionId)}`)).tasks ?? []).filter((t) => t.state === 'failed').length === 2, 'two failed tasks');
    await until(() => reviews === 2, 'the next review supplies the calls that the first one did not make');
    note('race: the next review came');
  } finally {
    delete model.state.onReview;
    if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
  }
}
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let passed = false; const errors = [];
    const note = (line) => console.log(`  ${line}`);
    if (process.env.QUEUE_RACE === '1') {
      calls.length = 0; refusals.length = 0;
      try { await queueRace(bin, where, 3320 + index, note); console.log(`PASS dsh ${version}`); } finally { await rm(where.home, { recursive: true, force: true }); }
      continue;
    }
    try {
      await writeFile(join(where.dshHome, 'storages/dsh-composer-plus/assistant-auto-queue.json'), JSON.stringify({ on: false, backlog: {}, claims: {}, effects: {} }));
      demo = await startDemo(bin, where, 3320 + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc, get } = await rpcOf(demo.url);
      const status = () => get(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(sessionId)}`);
      // As the dsh window sends it (a UUID and the time zone): the user typed it, so its subagent prompts have the words.
      await rpc('session/prompt', { request: { requestId: randomUUID(), clientTimeZone: 'Europe/Istanbul', sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-FAILED-TASKS' }] } });
      await until(async () => ((await status()).tasks ?? []).filter((t) => t.state === 'failed').length === 2, 'two failed tasks', 60000);
      const failed = (await status()).tasks.filter((t) => t.state === 'failed');
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 900 }, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      const LONG_SORUN = 'Sorun: Gece içe aktarma işi her satırı kontrol etsin ve başarısız satırları hata kodlarıyla birlikte raporlasın; ayrıca zaman aşımına uğrayan istekler için yeniden deneme sayısını ve son hata mesajını da yazsın';
      const injected = [{ id: 'long-sorun', text: LONG_SORUN, owner: 'agent', created: Date.now() - 1000 }];
      await context.route((u) => u.pathname === '/api/composer-plus.assistant-todos' && u.searchParams.has('sessionId') && !u.searchParams.has('project'), async (route) => {
        if (route.request().method() !== 'GET') { await route.fallback(); return; }
        const response = await route.fetch(); const json = await response.json();
        if (Array.isArray(json.items)) json.items = [...json.items, ...injected];
        await route.fulfill({ response, json });
      });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      await page.locator('button[aria-label="Damon"]').click();
      const stack = page.locator('[data-composer-plus-todos]');
      await stack.waitFor({ timeout: 30000 });
      const sorun = (title) => stack.locator(`[data-card="sorun"][data-key="${failed.find((t) => t.title === title).id}"]`);
      const shot = async (name) => { if (process.env.SHOTS) await stack.screenshot({ path: join(process.env.SHOTS, `${version}-${name}.png`) }); };
      // 1. Two Sorun cards of the failed tasks (with the provider error as their line).
      await until(async () => (await sorun('Derleme kontrolü').count()) === 1 && (await sorun('Rapor dışa aktarma').count()) === 1, 'two failed task cards');
      assert.equal(await stack.locator('[role="tab"][data-tab="sorun"]').getAttribute('aria-selected'), 'true', 'the Sorun tab shows first');
      await pause(500); await shot('1-sorun-iki-hatali-kart');
      note('1: two failed subagents: two Sorun cards');
      // 1b. A long Sorun title is cut at two lines and gets a Tam metin / Kısalt link under it (Furkan, 2026-12-21).
      const longCard = stack.locator('[data-card="sorun"][data-key="long-sorun"]');
      const longTitle = longCard.locator('.cp-cs-tl');
      assert.equal(await longCard.count(), 1, 'the long Sorun card shows');
      assert.ok(await longTitle.evaluate((el) => el.scrollHeight > el.clientHeight + 1), 'the long Sorun title is cut at two lines');
      const fold = longCard.locator('.cp-cs-fold');
      assert.equal(await fold.innerText(), 'Tam metin', 'the cut title has a Tam metin link');
      assert.equal(await fold.getAttribute('aria-expanded'), 'false', 'closed at first');
      await fold.click(); await pause(100);
      assert.equal(await fold.getAttribute('aria-expanded'), 'true', 'the link says expanded');
      assert.equal(await fold.innerText(), 'Kısalt', 'and reads Kısalt');
      assert.equal(await longTitle.getAttribute('data-full'), '', 'the title is shown whole');
      assert.ok(await longTitle.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), 'the whole title fits (not cut)');
      await fold.click(); await pause(100);
      assert.equal(await fold.innerText(), 'Tam metin', 'a second click cuts it again');
      assert.ok(await longTitle.evaluate((el) => el.scrollHeight > el.clientHeight + 1), 'two lines again');
      note('1b: a long Sorun title opens with Tam metin and closes with Kısalt');
      // 2. Gizle of the first card: hidden here, kept by the Host (another browser context does not show it), nothing sent.
      // A card's buttons show on hover and focus (client.js .cp-cs-btns): hover the card first.
      const before = calls.length;
      await sorun('Derleme kontrolü').hover();
      const moreBtn = sorun('Derleme kontrolü').locator('button[data-more]');
      assert.equal(await moreBtn.getAttribute('aria-label'), 'Diğer işlemler: Derleme kontrolü', 'the card\'s "…" has its name');
      await moreBtn.click();
      await page.getByRole('menuitem', { name: 'Gizle', exact: true }).click();
      await until(async () => (await sorun('Derleme kontrolü').count()) === 0, 'Gizle hides the card');
      await until(async () => !(await status()).tasks.some((t) => t.title === 'Derleme kontrolü'), 'the Host leaves the dismissed task out');
      const other = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 900 } });
      try {
        const p2 = await other.newPage(); await p2.goto(demo.url);
        for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) { const b = p2.getByRole('button', { name }); if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) await b.click(); }
        await p2.keyboard.press('Escape'); await p2.locator('button[aria-label="Damon"]').click();
        const s2 = p2.locator('[data-composer-plus-todos]'); await s2.waitFor({ timeout: 30000 });
        await until(async () => (await s2.locator('[data-card="sorun"]').filter({ hasText: 'Rapor dışa aktarma' }).count()) === 1, 'the other browser reads the stack');
        assert.equal(await s2.locator('[data-card="sorun"]').filter({ hasText: 'Derleme kontrolü' }).count(), 0, 'another browser (no localStorage key) does not show the dismissed card');
      } finally { await other.close(); }
      assert.equal(calls.length, before, 'Gizle sends no message');
      await shot('2-x-sonrasi');
      note('2: Gizle ("…" menu) hides the card here and in another browser (the Host list); nothing sent');
      // 3. Damon'a sor of the second card, then send: Damon starts a replacement and dismisses the card itself.
      await sorun('Rapor dışa aktarma').hover();
      const ask = sorun('Rapor dışa aktarma').locator('[data-act="main"]');
      assert.equal(await ask.getAttribute('aria-label'), 'Damon\'a sor: Rapor dışa aktarma', 'the main button: Damon\'a sor');
      await ask.click();
      const input = page.locator('[data-composer-input]');
      await until(async () => (await input.innerText()).includes('Görev: Rapor dışa aktarma'), 'Damon\'a sor writes the card data');
      assert.match(await input.innerText(), /Durum: Hata verdi/);
      await input.click(); await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.press('Escape'); await page.keyboard.press('Enter');
      await until(() => calls.some((c) => /^Görev: Rapor dışa aktarma/m.test(c.newest)), 'the model got the card');
      await until(async () => (await sorun('Rapor dışa aktarma').count()) === 0, 'Damon\'s todo_list_remove takes the card away', 30000);
      await until(async () => (await status()).tasks.some((t) => t.title === 'Rapor dışa aktarma (yeniden)'), 'the replacement task runs or ended');
      assert.equal((await status()).tasks.some((t) => t.title === 'Rapor dışa aktarma'), false, 'the Host leaves it out');
      await pause(800); await shot('3-damon-kaldirdi');
      note('3: the sent card: Damon started a replacement and dismissed the card in the same turn (no Gizle click)');
      // 4. Tabs stay where you last chose; a new Sorun card takes the panel to Sorun once (Furkan, 2026-12-21).
      const tab = (g) => stack.locator(`[role="tab"][data-tab="${g}"]`);
      const refresh = async () => {
        const res = page.waitForResponse((r) => r.url().includes('/api/composer-plus.assistant-todos') && r.request().method() === 'GET');
        await stack.locator('button.cp-td-btn[aria-label="Yenile"]').click(); await res; await pause(150);
      };
      await tab('bitti').click(); await until(async () => (await tab('bitti').getAttribute('aria-selected')) === 'true', 'Bitti is picked');
      await refresh();
      assert.equal(await tab('bitti').getAttribute('aria-selected'), 'true', 'a refresh with no new Sorun card keeps the chosen tab');
      injected.push({ id: 'new-sorun-1', text: 'Sorun: Yeni bir hata geldi', owner: 'agent', created: Date.now() });
      await refresh();
      await until(async () => (await tab('sorun').getAttribute('aria-selected')) === 'true', 'a new Sorun card takes the panel to Sorun');
      await until(async () => (await stack.locator('[data-card="sorun"][data-key="new-sorun-1"]').count()) === 1, 'the new Sorun card shows');
      await tab('bitti').click(); await until(async () => (await tab('bitti').getAttribute('aria-selected')) === 'true', 'Bitti is picked again');
      await refresh();
      assert.equal(await tab('bitti').getAttribute('aria-selected'), 'true', 'the same Sorun card does not take it back to Sorun');
      injected.push({ id: 'new-sorun-2', text: 'Sorun: Bir hata daha', owner: 'agent', created: Date.now() + 1 });
      await refresh();
      await until(async () => (await tab('sorun').getAttribute('aria-selected')) === 'true', 'another new Sorun card takes it to Sorun once more');
      note('4: tabs stay put on refresh; a new Sorun card switches to Sorun once');
      // 5. A task that ends without an answer is a problem, not a finished task.
      await rpc('session/prompt', { request: { requestId: `empty-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-EMPTY-TASK' }] } });
      const empty = await until(async () => (await status()).tasks.find((t) => t.title === 'Günlük özet' && t.state !== 'running'), 'the task without an answer ends');
      assert.deepEqual({ state: empty.state, noReply: empty.noReply }, { state: 'failed', noReply: true }, 'the Host marks the task without an answer');
      const said = stack.locator('[data-card]').filter({ hasText: 'Yanıt vermeden bitti' });
      await until(async () => (await said.count()) === 1, 'one card says Yanıt vermeden bitti');
      assert.deepEqual([await said.getAttribute('data-card'), await said.getAttribute('data-key')], ['sorun', empty.id], 'the card is the Sorun card of that task');
      assert.match(await said.innerText(), /Günlük özet/);
      await shot('5-yanit-vermeden-bitti');
      note('5: a subagent without an answer: a Sorun card with "Yanıt vermeden bitti"');
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}\n${(demo?.log ?? '').split('\n').filter((l) => /error|warn/i.test(l)).slice(-20).join('\n')}`);
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
