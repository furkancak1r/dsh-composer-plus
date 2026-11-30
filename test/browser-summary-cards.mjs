// Real-app check of the summary window of the Damon status panel (Furkan, 2026-11-27: "özet de kartlar gibi olsun ortada
// açılsın her proje için ayrı bir kart şeklinde görünsün"). A throwaway dsh (scripts/demo-card-stack.mjs: its own DSH_HOME
// and HOME under TMPDIR, a fake model on 127.0.0.1, made-up data), headless Chromium with its sandbox, never the user's dsh home.
// 1. Get summary: the summary of 8 projects comes; the panel shows one short summary row (the time, the project names, an
//    open icon and ×), not the texts, and the answer opens the window by itself (Damon, 2026-11-27), once: the focus is in
//    it, Esc closes it and the focus goes back to the row's open icon.
// 2. A click on the row opens the window: a modal <dialog> (the Kararlar dialog's element) in the middle of the window
//    with a blurred backdrop, one card per project (the name as its title, the text as its body).
// 3. Esc closes it (the focus goes back to the open icon); Enter on the open icon opens it; × closes it; a click outside
//    the window (on the backdrop) closes it; a drag that selects text and ends outside does not.
// 4. Get summary, then you type in the message box while its answer comes: the summary row shows, the window does not,
//    the focus and the typed text stay in the message box.
// 5. A summary that you ask for in the chat opens only the row. Keyboard only, 1 and 8 projects with the longest name and
//    text: the cards fit, Tab stays in the window, a new summary while it is open changes its cards.
// 6. Get summary, then you leave the Damon chat before its answer comes (Composer Plus's Task board panel, then another
//    chat): the answer opens no window over the view that shows then, and none when you come back: only the row.
// 7. Get summary, then dsh's right panel covers the Damon chat in full screen before the answer comes (the `covered`
//    guard): no window while it covers the chat, none after it leaves full screen: only the row.
// SHOTS=<folder> writes <SHOT_PREFIX or the dsh version>-panel.png (the panel before a click, 34 px around it) and
// <prefix>-window.png (the open window), for the first dsh given only.
// TMPDIR=$PWD/build/t PLAYWRIGHT=/path/to/playwright node test/browser-summary-cards.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fakeModel, demoHome, startDemo, seed, rpcOf, SUMMARY } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const { SHOTS, SHOT_PREFIX } = process.env;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const calls = [];
    const model = await fakeModel(calls);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let passed = false; const errors = [];
    const note = (line) => console.log(`  ${line}`);
    const shot = SHOTS && index === 0 ? (name, opts) => page.screenshot({ path: join(SHOTS, `${SHOT_PREFIX ?? version}-${name}.png`), ...opts }) : async () => {};
    try {
      demo = await startDemo(bin, where, 3470 + index);
      const { sessionId } = await seed(demo.url, { model });
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      const stack = page.locator('[data-composer-plus-todos]');
      await page.locator('button[aria-label="Damon"]').click(); await stack.waitFor({ timeout: 30000 });
      for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: 'Gizle', exact: true }).first(); if (!(await hide.waitFor({ timeout: 2000 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
      await stack.locator('[data-composer-plus-approve="card"]').waitFor({ timeout: 20000 });
      const row = stack.locator('.cp-st-summary'); const openIcon = stack.locator('[data-composer-plus-summary-open]');
      const win = page.locator('dialog[data-composer-plus-summary]');
      const names = SUMMARY.map((p) => p.project).join(' · ');
      // 1. Get summary: the short row with the names, and its answer opens the window by itself, once.
      const getSummary = stack.getByRole('button', { name: 'Özet getir', exact: true });
      await getSummary.click();
      await until(async () => (await row.innerText().catch(() => '')).includes(names), 'the summary row with the 8 names', 60000);
      assert.ok(calls.some((c) => c.newest === 'Örnek verileri yükle'), 'the demo model answered');
      await win.waitFor({ timeout: 5000 });
      assert.equal(await page.evaluate(() => document.activeElement?.closest('dialog[data-composer-plus-summary]') != null), true, 'the answer opens the window, the focus is in it');
      assert.equal(await win.locator('.cp-sm-card').count(), 8, 'with the 8 cards');
      await page.keyboard.press('Escape'); await win.waitFor({ state: 'detached', timeout: 3000 });
      await until(() => page.evaluate(() => document.activeElement?.hasAttribute('data-composer-plus-summary-open')), 'Esc: the focus goes back to the summary row', 3000);
      await page.mouse.move(5, 5); await pause(1500);
      assert.equal(await win.count(), 0, 'once: the same answer does not open it again');
      await page.evaluate(() => document.activeElement?.blur());
      const rowText = await row.innerText();
      assert.doesNotMatch(rowText, /Ürün filtresi/, 'the row has the names, not the texts');
      const rowBox = await row.boundingBox(); assert.ok(rowBox.height < 110, `one short row (${rowBox.height} px)`);
      assert.equal(await openIcon.getAttribute('aria-label'), 'Özeti kartlar olarak aç'); assert.equal((await openIcon.innerText()).trim(), '', 'an icon button, no text');
      assert.equal(await stack.locator('[role="separator"]').count(), 0, 'no height separator');
      { const b = await stack.boundingBox(); await shot('panel', { clip: { x: b.x - 34, y: Math.max(0, b.y - 12), width: b.width + 68, height: b.height + 24 } }); }
      note(`1: the summary row (${Math.round(rowBox.height)} px): "${rowText.replace(/\s+/g, ' ').slice(0, 90)}…"; Get summary's answer opened the window once, Esc gave the focus back to the row`);
      // 2. A click on the row: the window in the middle, a blurred backdrop, 8 cards.
      await row.locator('.cp-st-old').click();
      await win.waitFor({ timeout: 5000 });
      const geo = await win.evaluate((d) => { const r = d.getBoundingClientRect(); return { modal: d.matches(':modal'), cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: innerWidth, h: innerHeight, blur: getComputedStyle(d, '::backdrop').backdropFilter, kararlar: d.hasAttribute('data-composer-plus-decide') }; });
      assert.equal(geo.modal, true, 'a modal dialog'); assert.equal(geo.kararlar, true, 'the Kararlar dialog\'s element');
      assert.ok(Math.abs(geo.cx - geo.w / 2) <= 2 && Math.abs(geo.cy - geo.h / 2) <= 2, `in the middle of the window (${JSON.stringify(geo)})`);
      assert.match(geo.blur, /blur\(10px\)/, 'the backdrop is blurred');
      const cards = await win.locator('.cp-sm-card').evaluateAll((els) => els.map((el) => [el.querySelector('h3').innerText.trim(), el.querySelector('p').innerText.trim()]));
      assert.deepEqual(cards, SUMMARY.map((p) => [p.project, p.text]), 'one card per project: the name, then the text');
      assert.match(await win.locator('h2').innerText(), /^Özet · \d{2}[.:]\d{2}$/, 'the title with the time');
      assert.equal(await page.evaluate(() => document.activeElement?.closest('dialog[data-composer-plus-summary]') != null), true, 'the focus is in the window');
      await page.mouse.move(5, 5); await pause(300); await shot('window');
      note(`2: a click on the row opens the window in the middle (${Math.round(geo.cx)}, ${Math.round(geo.cy)} of ${geo.w}x${geo.h}), blurred backdrop, 8 cards`);
      // 3. Esc, the open icon with Enter, ×, a click outside, a text selection that ends outside.
      await page.keyboard.press('Escape'); await win.waitFor({ state: 'detached', timeout: 3000 });
      await until(() => page.evaluate(() => document.activeElement?.hasAttribute('data-composer-plus-summary-open')), 'the focus goes back to the open icon', 3000);
      await page.keyboard.press('Enter'); await win.waitFor({ timeout: 3000 });
      await win.getByRole('button', { name: 'Kapat' }).click(); await win.waitFor({ state: 'detached', timeout: 3000 });
      await openIcon.click(); await win.waitFor({ timeout: 3000 });
      const card = await win.locator('.cp-sm-card p').first().boundingBox();
      await page.mouse.move(card.x + 4, card.y + card.height / 2); await page.mouse.down(); await page.mouse.move(8, 8, { steps: 6 }); await page.mouse.up(); await pause(300);
      assert.equal(await win.count(), 1, 'a text selection that ends outside does not close it');
      await page.mouse.click(8, 8); await win.waitFor({ state: 'detached', timeout: 3000 });
      note('3: Esc, × and a click outside close it; Enter on the open icon opens it; the focus goes back to the open icon');
      // 4. Get summary, then you type in the message box while its answer comes (the model waits 4 s): the row, no window.
      const summaryAt = () => page.evaluate(async (id) => (await (await fetch(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(id)}`)).json()).summary?.at, sessionId);
      await row.getByRole('button', { name: 'Özeti gizle' }).click(); await until(async () => (await row.count()) === 0, 'the row is hidden');
      const before = await summaryAt();
      model.state.summaryDelay = 4000;
      await getSummary.click(); await row.locator('.cp-st-wait').waitFor({ timeout: 3000 });
      const input = page.locator('[data-composer-input]'); await input.click();
      await page.keyboard.type('Yarın için not: ', { delay: 20 });
      for (let i = 0; i < 60 && (await row.locator('.cp-st-wait').count()) > 0; i++) await page.keyboard.type('a', { delay: 150 });
      assert.equal(await row.locator('.cp-st-wait').count(), 0, 'the answer came while you typed');
      model.state.summaryDelay = 0;
      assert.ok((await summaryAt()) > before, 'a new summary came');
      await page.keyboard.type('bitti', { delay: 20 }); await pause(1500);
      assert.equal(await win.count(), 0, 'no window while you type');
      assert.ok((await row.innerText()).includes(names), 'only the summary row shows it');
      assert.equal(await page.evaluate(() => document.activeElement?.closest('[data-composer-input]') != null || document.activeElement?.matches?.('[data-composer-input]')), true, 'the focus stays in the message box');
      assert.match(await input.innerText(), /Yarın için not: a*bitti/, 'the typed text stays');
      note('4: Get summary\'s answer while you type: the summary row shows, no window, the focus and the text stay in the message box');
      // 5. A summary that you ask for in the chat (the longest name and text, 1 project): only the row, no window.
      const { rpc } = await rpcOf(demo.url);
      const ask = (text) => rpc('session/prompt', { request: { requestId: `summary-${randomUUID()}`, sessionId, mode: 'queue', content: [{ type: 'text', text }] } });
      await page.evaluate(() => document.activeElement?.blur());
      await ask('DEMO-SUMMARY-LONG 1');
      await until(async () => /1-uzun-proje-adi-x/.test(await row.innerText().catch(() => '')), 'the chat request\'s summary in the row', 60000);
      await pause(1500);
      assert.equal(await win.count(), 0, 'a summary asked for in the chat opens only the row');
      // Keyboard only: Enter on the open icon, Tab stays in the window, Esc closes it and the focus goes back to the icon.
      await openIcon.focus(); await page.keyboard.press('Enter'); await win.waitFor({ timeout: 3000 });
      const inWin = () => page.evaluate(() => document.activeElement?.closest('dialog[data-composer-plus-summary]') != null);
      // A modal <dialog> makes the page behind it inert: Tab reaches only the window's controls (after its last one, the
      // browser's own UI: no element of the page, document.body).
      const behind = () => page.evaluate(() => { const a = document.activeElement; return a != null && a !== document.body && a.closest('dialog[data-composer-plus-summary]') == null ? a.outerHTML.slice(0, 80) : ''; });
      assert.equal(await inWin(), true, 'Enter: the focus goes into the window');
      for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); assert.equal(await behind(), '', `Tab ${i + 1}: no control of the page behind gets the focus`); }
      await win.locator('h2').focus();
      // The longest texts fit: no card is wider than the window, the window is in the viewport.
      const fits = () => win.evaluate((d) => {
        const r = d.getBoundingClientRect(); const cards = [...d.querySelectorAll('.cp-sm-card')];
        return { cards: cards.length, inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
          wide: cards.filter((c) => c.scrollWidth > c.clientWidth + 1 || c.getBoundingClientRect().right > r.right).length };
      });
      assert.deepEqual(await fits(), { cards: 1, inView: true, wide: 0 }, '1 project with the longest name and text fits');
      // A new summary while the window is open (8 projects, the longest texts) changes its cards.
      await ask('DEMO-SUMMARY-LONG 8');
      await until(async () => (await win.locator('.cp-sm-card').count()) === 8, 'the open window shows the new summary', 60000);
      assert.deepEqual(await fits(), { cards: 8, inView: true, wide: 0 }, '8 projects with the longest texts fit (the window scrolls)');
      assert.ok(await win.locator('.cp-dc-in').evaluate((el) => el.scrollHeight > el.clientHeight), 'the cards scroll in the window');
      assert.equal(await inWin(), true, 'the focus is still in the window');
      await page.keyboard.press('Escape'); await win.waitFor({ state: 'detached', timeout: 3000 });
      await until(() => page.evaluate(() => document.activeElement?.hasAttribute('data-composer-plus-summary-open')), 'Esc: the focus goes back to the open icon', 3000);
      note('5: a chat request opens only the row; keyboard only (Enter, Tab, Esc), 1 and 8 projects with the longest texts fit; a new summary changes the open window\'s cards');
      // 6. Get summary, then you leave the Damon chat before the answer comes: no window over the view that shows then.
      const damonShown = () => page.evaluate((id) => [...document.querySelectorAll(`[data-conversation-session="${id}"]`)].some((e) => e.checkVisibility()), sessionId);
      const away = async (label, go) => {
        const asked = await summaryAt();
        model.state.summaryDelay = 8000;
        await getSummary.click(); await row.locator('.cp-st-wait').waitFor({ timeout: 3000 });
        await go();
        assert.equal(await damonShown(), false, `${label}: the Damon chat is not on screen`);
        assert.equal(await summaryAt(), asked, `${label}: you left before the answer came (else raise summaryDelay)`);
        const mounted = await stack.count();
        await until(async () => (await summaryAt()) > asked, `${label}: the answer came`, 30000);
        model.state.summaryDelay = 0;
        await pause(2500);
        assert.equal(await win.count(), 0, `${label}: no summary window over the view that shows now`);
        await page.locator('button[aria-label="Damon"]').click(); await stack.waitFor({ timeout: 30000 });
        await until(async () => (await row.innerText().catch(() => '')).includes(names), `${label}: back in Damon, the row with the names`, 30000);
        await pause(1500);
        assert.equal(await win.count(), 0, `${label}: an answer that came while you were away opens only the row`);
        note(`6 ${label}: Damon panel nodes while away: ${mounted}; no window away or back in Damon, only the row`);
      };
      await away('Task board', async () => { await page.getByRole('button', { name: 'Görev panosu', exact: true }).click(); await page.locator('[data-composer-plus-board]').waitFor({ timeout: 10000 }); });
      await away('another chat', async () => {
        const proj = page.locator('[data-row-key^="workspace:"]').filter({ hasText: 'acme-web' }).first();
        await proj.hover(); await page.getByRole('button', { name: /^(New session in acme-web|acme-web içinde yeni oturum)$/ }).click();
        await until(async () => !(await damonShown()), 'another chat is on screen', 10000);
      });
      // 7. Get summary, then dsh's right panel covers the Damon chat in full screen before the answer comes: no window
      //    while it covers the chat, none after it leaves full screen: only the row.
      {
        const hit = () => page.evaluate(() => {
          const r = document.querySelector('[data-composer-plus-todos]')?.closest('[data-conversation-content]')?.getBoundingClientRect();
          if (r == null) return 'no chat body';
          const el = document.elementFromPoint((Math.max(r.left, 0) + Math.min(r.right, innerWidth)) / 2, (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2);
          return el?.closest('[data-sidebar-right-panel="fullscreen"]') != null ? 'panel' : el?.closest('[data-conversation-content]') != null ? 'chat' : String(el?.outerHTML).slice(0, 80);
        });
        const asked = await summaryAt();
        model.state.summaryDelay = 8000;
        await getSummary.click(); await row.locator('.cp-st-wait').waitFor({ timeout: 3000 });
        await page.locator('[data-sidebar-right-expand]:visible').first().click();
        await page.locator('[data-sidebar-right-mode="fullscreen"]:visible').first().click();
        await until(async () => (await hit()) === 'panel', 'the full-screen right panel covers the chat', 10000);
        assert.equal(await summaryAt(), asked, 'full screen: it covered the chat before the answer came (else raise summaryDelay)');
        const mounted = await stack.count();
        await until(async () => (await summaryAt()) > asked, 'full screen: the answer came', 30000);
        model.state.summaryDelay = 0;
        await pause(2500);
        assert.equal(await win.count(), 0, 'full screen: no summary window while the panel covers the chat');
        await page.locator('[data-sidebar-right-mode="push"]:visible').first().click();
        await until(async () => (await hit()) === 'chat', 'the chat shows again', 10000);
        await until(async () => (await row.innerText().catch(() => '')).includes(names), 'full screen: the row with the names', 30000);
        await pause(1500);
        assert.equal(await win.count(), 0, 'full screen: the answer that came while the panel covered the chat opens only the row');
        note(`7: full-screen right panel over the Damon chat (Damon panel nodes under it: ${mounted}): no window while covered or after, only the row`);
      }
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}\n${(demo?.log ?? '').split('\n').filter((l) => /error|warn/i.test(l)).slice(-20).join('\n')}`);
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      model.close();
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); }
