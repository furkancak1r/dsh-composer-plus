// Real-app check of the summary window of the Damon status panel (Furkan, 2026-11-27: "özet de kartlar gibi olsun ortada
// açılsın her proje için ayrı bir kart şeklinde görünsün"). A throwaway dsh (scripts/demo-card-stack.mjs: its own DSH_HOME
// and HOME under TMPDIR, a fake model on 127.0.0.1, made-up data), headless Chromium with its sandbox, never the user's dsh home.
// 1. Get summary: the summary of 8 projects comes; the panel shows one short summary row (the time, the project names, an
//    open icon and ×), not the texts; no window opens by itself.
// 2. A click on the row opens the window: a modal <dialog> (the Kararlar dialog's element) in the middle of the window
//    with a blurred backdrop, one card per project (the name as its title, the text as its body).
// 3. Esc closes it (the focus goes back to the open icon); Enter on the open icon opens it; × closes it; a click outside
//    the window (on the backdrop) closes it; a drag that selects text and ends outside does not.
// 4. While you type in the message box, a new summary comes (Get summary asked without the panel's button): the summary row
//    opens, the window does not, the focus and the typed text stay in the message box.
// SHOTS=<folder> writes <SHOT_PREFIX or the dsh version>-panel.png (the panel before a click, 34 px around it) and
// <prefix>-window.png (the open window), for the first dsh given only.
// TMPDIR=$PWD/build/t PLAYWRIGHT=/path/to/playwright node test/browser-summary-cards.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed, SUMMARY } from '../scripts/demo-card-stack.mjs';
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
      // 1. Get summary: the short row with the names; no window by itself.
      await stack.getByRole('button', { name: 'Özet getir', exact: true }).click();
      await until(async () => (await row.innerText().catch(() => '')).includes(names), 'the summary row with the 8 names', 60000);
      assert.ok(calls.some((c) => c.newest === 'Örnek verileri yükle'), 'the demo model answered');
      await page.mouse.move(5, 5); await pause(800);
      assert.equal(await win.count(), 0, 'the new summary opens no window by itself');
      const rowText = await row.innerText();
      assert.doesNotMatch(rowText, /Ürün filtresi/, 'the row has the names, not the texts');
      const rowBox = await row.boundingBox(); assert.ok(rowBox.height < 110, `one short row (${rowBox.height} px)`);
      assert.equal(await openIcon.getAttribute('aria-label'), 'Özeti kartlar olarak aç'); assert.equal((await openIcon.innerText()).trim(), '', 'an icon button, no text');
      assert.equal(await stack.locator('[role="separator"]').count(), 0, 'no height separator');
      { const b = await stack.boundingBox(); await shot('panel', { clip: { x: b.x - 34, y: Math.max(0, b.y - 12), width: b.width + 68, height: b.height + 24 } }); }
      note(`1: the summary row (${Math.round(rowBox.height)} px): "${rowText.replace(/\s+/g, ' ').slice(0, 90)}…"; no window by itself`);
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
      // 4. Typing in the message box while a new summary comes: the row opens, the window does not.
      await row.getByRole('button', { name: 'Özeti gizle' }).click(); await until(async () => (await row.count()) === 0, 'the row is hidden');
      const input = page.locator('[data-composer-input]'); await input.click();
      await page.keyboard.type('Yarın için not: ', { delay: 20 });
      const before = (await (await page.evaluate(async (id) => (await fetch(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(id)}`)).json(), sessionId))).summary?.at;
      const asked = await page.evaluate(async (id) => (await fetch('/api/composer-plus.assistant-todos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id, action: 'summary' }) })).status, sessionId);
      assert.equal(asked, 200, 'a summary request without the panel\'s button');
      for (let i = 0; i < 20 && (await row.count()) === 0; i++) await page.keyboard.type('a', { delay: 150 });
      await row.waitFor({ timeout: 60000 });
      const after = (await page.evaluate(async (id) => (await fetch(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(id)}`)).json(), sessionId)).summary?.at;
      assert.ok(after > before, 'a new summary came');
      await page.keyboard.type('bitti', { delay: 20 }); await pause(1500);
      assert.equal(await win.count(), 0, 'no window while you type');
      assert.equal(await page.evaluate(() => document.activeElement?.closest('[data-composer-input]') != null || document.activeElement?.matches?.('[data-composer-input]')), true, 'the focus stays in the message box');
      assert.match(await input.innerText(), /Yarın için not: a*bitti/, 'the typed text stays');
      note('4: a new summary while you type: the summary row shows, no window, the focus and the text stay in the message box');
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
