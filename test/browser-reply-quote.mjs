// Real-app check of Quote in reply on the Damon reply cards (Furkan, 2026-12-23: "damonda kart yapısı var ya onda metin
// seçince alıntıla filan seçenekleri çıkmıyor"). A throwaway dsh (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a
// fake model on 127.0.0.1, made-up data), headless Chrome with its sandbox, Turkish UI.
// 1. A mouse drag over the text of a card shows one Alıntıla button; the card stays unread.
// 2. A right-click on the selected text opens [Kopyala, Alıntıla] at the pointer; Kopyala runs the copy command on the same text.
// 3. Alıntıla puts the text into the message box, and the model gets it as a `> ` quote. A selection of the whole card
//    leaves out the New label and the time.
// 4. A triple click on the last paragraph of a card (the browser ends the selection in the next card) shows Alıntıla too.
// 5. A selection over two cards, or of the time only, shows no Alıntıla.
// 6. The newest card at the bottom of a feed that scrolls: a drag, a selection of the whole card and a triple click on its
//    last paragraph show Alıntıla, and the feed stays where it is.
// 7. Quote in reply off: no button and no menu of ours on a card. No page errors.
// PLAYWRIGHT=/path/to/playwright node test/browser-reply-quote.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(200); }
};
const BODY = 'Bu kart sırayı göstermek için var; gerçek bir iş yapılmadı.'; // the last paragraph of a DEMO-NOTE card
// The copy command is recorded with the text that is selected at that moment, and it does not run.
const RECORD_COPY = () => { const real = document.execCommand.bind(document); document.execCommand = (cmd, ...rest) => { if (cmd !== 'copy') return real(cmd, ...rest); (window.__copied ??= []).push(String(getSelection())); return true; }; };
const calls = [];
const model = await fakeModel(calls, 'tr');
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let passed = false; const errors = [];
    const note = (line) => console.log(`  ${line}`);
    try {
      demo = await startDemo(bin, where, 3640 + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc } = await rpcOf(demo.url);
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1440, height: 900 } });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      await context.addInitScript(RECORD_COPY);
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      const feed = page.locator('[data-composer-plus-reply-feed]'); const stack = page.locator('[data-composer-plus-todos]');
      const openDamon = async () => { await page.locator('button[aria-label="Damon"]').click(); await stack.waitFor({ timeout: 30000 }); };
      await openDamon();
      for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1500 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
      await feed.waitFor({ timeout: 20000 });
      const cards = feed.locator('article.cp-rc');
      for (const text of ['DEMO-NOTE 1', 'DEMO-NOTE 2']) {
        const before = await cards.count();
        await rpc('session/prompt', { request: { requestId: `quote-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text }] } });
        await until(async () => (await cards.count()) > before, `the card of ${text}`);
      }
      await pause(1500);
      const one = cards.filter({ hasText: 'Örnek güncelleme 1' }).last(); const two = cards.filter({ hasText: 'Örnek güncelleme 2' }).last();
      const buttons = () => page.locator('[data-composer-plus-quote]').evaluateAll((els) => els.filter((el) => el.getClientRects().length > 0).map((el) => el.textContent.replace(/\.cp-quote[\s\S]*\}/, '').trim()));
      const menu = () => page.evaluate(() => { const m = [...document.querySelectorAll('[role="menu"]')].find((x) => x.getClientRects().length > 0); return m === undefined ? null : [...m.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent.trim()); });
      const clear = async () => { await page.evaluate(() => getSelection().removeAllRanges()); await until(async () => (await buttons()).length === 0, 'the button goes with the selection', 5000); };
      const selected = () => page.evaluate(() => String(getSelection()));
      const composer = page.locator('[data-composer-input]');
      /** The box of `part` in `card`. */
      const boxOf = (card, part) => card.evaluate((el, part) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) { const i = n.data.indexOf(part); if (i < 0) continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + part.length); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, width: b.width }; }
        return null;
      }, part);
      const drag = async (from, to) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 10 }); await page.mouse.up(); };

      // 1. A mouse drag over a part of a card.
      const PART = 'sırayı göstermek';
      const at = await boxOf(two, PART); assert.ok(at, 'the card holds the text');
      assert.equal(await two.getAttribute('data-unread'), '', 'the card is unread');
      await drag({ x: at.x + 1, y: at.y }, { x: at.x + at.width - 1, y: at.y });
      assert.equal(await selected(), PART, 'the drag selects the text');
      await until(async () => (await buttons()).length === 1, 'the Alıntıla button on a card', 5000);
      assert.deepEqual(await buttons(), ['Alıntıla']);
      assert.equal(await page.locator('[data-text-interaction-surface] button').count(), 0, "no second quote control of dsh's");
      assert.equal(await two.getAttribute('data-unread'), '', 'a selection does not mark the card read');
      note('1: a drag in a card → Alıntıla; the card stays unread');

      // 2. The right-click menu.
      await page.mouse.click(at.x + at.width / 2, at.y, { button: 'right' });
      await until(menu, 'the menu opens on a card', 5000);
      assert.deepEqual(await menu(), ['Kopyala', 'Alıntıla']);
      const place = await page.evaluate(() => { const r = [...document.querySelectorAll('[role="menu"]')].find((x) => x.getClientRects().length > 0).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
      const px = at.x + at.width / 2;
      // Near the end of the page the menu opens above the pointer, or to its left.
      assert.ok(Math.min(Math.abs(place.left - px), Math.abs(place.right - px)) < 40 && Math.min(Math.abs(place.top - at.y), Math.abs(place.bottom - at.y)) < 60, `the menu is at the pointer (${JSON.stringify([place, px, at.y])})`);
      await page.getByRole('menuitem', { name: 'Kopyala', exact: true }).click();
      await until(async () => (await menu()) === null, 'the menu closes', 5000);
      assert.deepEqual(await page.evaluate(() => window.__copied), [PART], 'Kopyala copies the selected text');
      note('2: right-click → [Kopyala, Alıntıla]; Kopyala copies the selected text');

      // 3. Alıntıla: the message box, then the model. First the floating button, then the menu on the whole card.
      const send = async (what) => {
        await until(async () => (await composer.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))), 'the message box has the focus', 5000);
        const before = calls.length;
        await page.keyboard.type('Devam et.', { delay: 5 }); await page.keyboard.press('Enter');
        return until(() => calls.slice(before).find((c) => c.newest.includes('Devam et.'))?.newest, what);
      };
      await clear(); await drag({ x: at.x + 1, y: at.y }, { x: at.x + at.width - 1, y: at.y });
      await until(async () => (await buttons()).length === 1, 'the button again', 5000);
      await page.locator('[data-composer-plus-quote]').click();
      assert.equal((await send('the quote reaches the model')).trim(), `> ${PART}\n\nDevam et.`, 'the model gets the quote of a card');
      await pause(1500);
      await two.evaluate((el) => { el.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
      const body = await until(() => boxOf(two, PART), 'the text of the card');
      await page.mouse.click(body.x + 4, body.y, { button: 'right' });
      await until(menu, 'the menu on a whole card', 5000);
      await page.getByRole('menuitem', { name: 'Alıntıla', exact: true }).click();
      const whole = (await send('the quote of the whole card')).trim();
      assert.deepEqual(whole.split('\n').filter((l) => !/^>?\s*$/.test(l)), ['> Örnek güncelleme 2.', `> ${BODY}`, 'Devam et.'], `the whole card without the New label and the time: ${JSON.stringify(whole)}`);
      note(`3: the model gets ${JSON.stringify(whole)}`);
      await pause(1500);

      // 4. A triple click on the last paragraph: the browser's selection ends outside the card.
      await one.evaluate((el) => el.scrollIntoView({ block: 'center' })); await pause(300);
      const last = await boxOf(one, PART);
      await page.mouse.click(last.x + 10, last.y, { clickCount: 3 });
      assert.equal((await selected()).trim(), BODY, 'a triple click selects the paragraph');
      const outside = await one.evaluate((el) => { const r = getSelection().getRangeAt(0); return !el.contains(r.endContainer); });
      assert.equal(outside, true, 'the browser ends this selection outside the card: the case of quoteCardOf');
      await until(async () => (await buttons()).length === 1, `Alıntıla after a triple click (the selection ends outside the card: ${outside})`, 5000);
      note(`4: a triple click on the last paragraph → Alıntıla (the selection ends outside the card: ${outside})`);

      // 5. Two cards; the time only.
      await clear();
      await page.evaluate(([a, b]) => { const r = document.createRange(); r.setStart(a.querySelector('h3').firstChild, 0); r.setEnd(b.querySelector('h3').firstChild, 5); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, [await one.elementHandle(), await two.elementHandle()]);
      await pause(500); assert.deepEqual(await buttons(), [], 'two cards: no button');
      await page.evaluate((a) => { const r = document.createRange(); r.selectNodeContents(a.querySelector('.cp-rc-top')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, await one.elementHandle());
      await pause(500); assert.notEqual((await selected()).trim(), '', 'the time is selected'); assert.deepEqual(await buttons(), [], 'the time only: no button');
      note('5: two cards or the time only → no Alıntıla');

      // 6. The newest card, with the feed at its bottom.
      await clear(); await page.setViewportSize({ width: 1440, height: 560 });
      { const before = await cards.count();
        await rpc('session/prompt', { request: { requestId: `quote-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-NOTE 3' }] } });
        await until(async () => (await cards.count()) > before, 'the newest card'); await pause(1500); }
      const newest = cards.last(); assert.match(await newest.innerText(), /Örnek güncelleme 3/);
      const feedAt = () => feed.evaluate((f) => ({ top: f.scrollTop, rest: f.scrollHeight - f.clientHeight - f.scrollTop }));
      await feed.evaluate((f) => { f.scrollTop = f.scrollHeight; }); await pause(300);
      let start = await feedAt(); assert.ok(start.top > 50 && start.rest < 2, `the feed scrolls and is at its bottom (${JSON.stringify(start)})`);
      const stays = async (what) => { await until(async () => (await buttons()).length === 1, `${what}: Alıntıla`, 5000); await pause(200); assert.deepEqual(await feedAt(), start, `${what}: the feed stays where it is`); };
      const end = await boxOf(newest, PART);
      await drag({ x: end.x + 1, y: end.y }, { x: end.x + end.width - 1, y: end.y });
      assert.equal(await selected(), PART, 'the text does not move under the pointer'); await stays('a drag in the newest card');
      await clear();
      await newest.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
      await stays('the whole newest card');
      await clear();
      // A plain click marks the card read (as before): the New label goes and the card gets 2 px shorter. Measure after it.
      await page.mouse.click(end.x + 10, end.y); await until(async () => (await newest.getAttribute('data-unread')) === null, 'a click marks the card read', 5000); await pause(600);
      start = await feedAt(); const now = await boxOf(newest, PART);
      await page.mouse.click(now.x + 10, now.y, { clickCount: 3 });
      assert.equal((await selected()).trim(), BODY); await stays('a triple click in the newest card');
      // The browser ends this selection far below (in the status panel, or in a layer of dsh): the button stays at the text.
      const near = await page.locator('[data-composer-plus-quote]').boundingBox(); const par = await boxOf(newest, BODY);
      assert.ok(Math.abs(near.y + near.height - par.y) < 40 && Math.abs(near.x - par.x - par.width) < 120, `the button is at the selected text (${JSON.stringify([near, par])})`);
      const after = await newest.evaluate((el) => { const r = getSelection().getRangeAt(0); return el.contains(r.endContainer) ? 'the card' : `${r.endContainer.nodeName} ${r.endContainer.className ?? ''}`; });
      await clear(); await page.setViewportSize({ width: 1440, height: 900 }); await pause(300);
      note(`6: the newest card at the bottom → Alıntıla, the feed stays (the triple click ends in: ${after})`);

      // 7. Quote in reply off.
      await page.evaluate(() => { const k = 'dsh-composer-plus.features'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), quoteReply: false })); });
      await page.reload();
      if (!(await stack.waitFor({ timeout: 10000 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); await openDamon(); }
      await feed.waitFor({ timeout: 20000 }); await until(async () => (await two.count()) === 1, 'the cards after the reload'); await pause(1000);
      await two.evaluate((el) => el.scrollIntoView({ block: 'center' })); await pause(300);
      const off = await boxOf(two, PART);
      await drag({ x: off.x + 1, y: off.y }, { x: off.x + off.width - 1, y: off.y });
      assert.equal(await selected(), PART); await pause(700); assert.deepEqual(await buttons(), [], 'off: no button');
      await page.mouse.click(off.x + off.width / 2, off.y, { button: 'right' }); await pause(500);
      assert.equal(await menu(), null, 'off: no menu of ours');
      note('7: Quote in reply off → no button, no menu of ours');
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}; page errors: ${JSON.stringify(errors)}; calls: ${JSON.stringify(calls.slice(-3))}\n${(demo?.log ?? '').split('\n').filter((line) => /error|warn/i.test(line)).slice(-20).join('\n')}`);
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
