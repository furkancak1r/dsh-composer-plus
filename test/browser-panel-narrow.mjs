// Real-app check of the Damon status panel at two viewport widths (Furkan, 2026-12-16): in the 300 px panel at the
// right of the chat, the English header cut its list time ("List 08:…") and the "Notes" tab left the tab row, and each card
// had about 32 px of empty room under its title. One throwaway dsh per language (scripts/demo-card-stack.mjs: its own
// DSH_HOME and HOME, a fake model on 127.0.0.1, made-up data), headless Chromium with its sandbox; never the user's dsh home.
// In English (en-US) and Turkish (tr-TR), the panel stays on the right at 1280x800 and 900x800.
// 1. No element of the header, the Approval card, the tab row or the cards of a tab is wider inside than its box
//    (scrollWidth > clientWidth): no text is cut, also not with an ellipsis (the list time shows whole).
// 2. In each tab, a card without hover and focus has at most 2 px more room under its last visible line than above its
//    first line (its padding).
// 3. In each tab with two or more cards, only the card under the pointer shows its button row and grows; the other
//    cards keep it collapsed (Furkan, 2026-12-21: "sadece üstüne gelinen büyüsün"). Keyboard focus (Tab) opens the
//    focused card's row too. A Senden card is an entry of the waiting list and draws its buttons only while active: a
//    click makes it active, hover alone opens no inactive Senden card, and Tab reaches the active card's shown buttons.
//    In each viewport, the hover/focus check runs in at least one other tab.
// 4. The visible line of the header's list time is the clock: when the time is split (data-split), the clock's box is
//    inside the time's box (±0.5 px). In each viewport, at least one tab has the split time.
// 5. With the focus in the first card, a real mouse down and up on a button of the second card: the cards do not move
//    during the press and the click goes to the button under the mouse down. The test stops the click before the page
//    gets it (no Seen, no write, no chat opens). In each viewport, at least one tab runs this check.
// 6. A card's "…" menu (dsh portals it out of the tab body): with the pointer on the menu, the cards do not move; Escape
//    closes it. In each viewport, at least one tab runs this check.
// It prints the measurements for a before/after comparison. SHOTS=<folder> writes the panel in each viewport.
// PLAYWRIGHT=/path/to/playwright node test/browser-panel-narrow.mjs /path/to/dsh/lib/bin.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one dsh CLI entry path');
const { chromium } = require(process.env.PLAYWRIGHT);
const bin = process.argv[2];
const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 20000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
/** The cut elements of the panel's rows and the room above and under each card's visible lines. */
const measure = (stack) => stack.evaluate((root) => {
  const name = (el) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className !== '' ? `.${el.className.split(' ')[0]}` : ''}${el.dataset.tab ? `[${el.dataset.tab}]` : ''}`;
  const cut = [];
  for (const el of root.querySelectorAll('.cp-cs-fixed *, .cp-st-body .cp-cs-card, .cp-st-body .cp-cs-card *')) {
    if (!(el instanceof HTMLElement) || el.clientWidth === 0 || el.closest('.cp-st-sr')) continue;
    if (el.scrollWidth > el.clientWidth + 1) cut.push(`${name(el)} "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth} > ${el.clientWidth}`);
  }
  const cards = [...root.querySelectorAll('.cp-cs-fixed > .cp-cs-card, .cp-st-body .cp-cs-card')].flatMap((card) => {
    const c = card.getBoundingClientRect();
    const shown = [...card.children].filter((k) => k.getBoundingClientRect().height > 0 && Number(getComputedStyle(k).opacity) > 0).map((k) => k.getBoundingClientRect());
    if (shown.length === 0) return [];
    const round = (n) => Math.round(n * 10) / 10;
    return [{ card: card.dataset.card, title: (card.querySelector('.cp-cs-title')?.textContent ?? '').slice(0, 24), top: round(Math.min(...shown.map((r) => r.top)) - c.top), under: round(c.bottom - Math.max(...shown.map((r) => r.bottom))), height: round(c.height) }];
  });
  const box = (el) => (el === null ? null : `${el.scrollWidth}/${el.clientWidth}`);
  const w = (el) => Math.round(el.getBoundingClientRect().width * 10) / 10;
  const top = root.querySelector('.cp-st-top'); const head = root.querySelector('.cp-td-head');
  // The clock's room inside the split list time: [left, right, top, bottom] (a negative number: the clock is cut).
  const split = root.querySelector('.cp-st-time[data-split]'); const clockEl = split?.querySelector('.cp-st-tx > span:last-child');
  const clock = split == null || clockEl == null ? null : (() => { const a = split.getBoundingClientRect(); const b = clockEl.getBoundingClientRect();
    return { text: clockEl.textContent, room: [b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom].map((n) => Math.round(n * 10) / 10) }; })();
  return { width: Math.round(root.getBoundingClientRect().width), lang: document.documentElement.lang,
    header: `${[...top.children].map((c) => `${name(c)} ${w(c)}`).join(', ')} | ${[...head.children].map((c) => `${name(c)} ${w(c)}`).join(', ')}`, time: `${root.querySelector('.cp-st-time')?.textContent} ${box(root.querySelector('.cp-st-time'))}`,
    clock, summary: box(root.querySelector('.cp-st-sumbtn')), tabs: `${box(root.querySelector('[role="tablist"]'))} ${[...root.querySelectorAll('[role="tab"]')].map((t) => `${t.textContent} ${box(t)}`).join(', ')}`, cut, cards };
});
/** The boxes of the cards in the tab body, in the body's content (Playwright's hover can scroll the body). */
const cardBoxes = (stack) => stack.locator('.cp-st-body li.cp-cs-card').evaluateAll((els) => els.map((e) => {
  const body = e.closest('.cp-st-body'); const r = e.getBoundingClientRect();
  return [r.top - body.getBoundingClientRect().top + body.scrollTop, r.height].map((n) => Math.round(n * 10) / 10).join('/');
}));
/** Whether each card's button row is shown (height and opacity). */
const shownRows = (stack) => stack.locator('.cp-st-body li.cp-cs-card').evaluateAll((els) => els.map((e) => {
  const b = e.querySelector(':scope > .cp-cs-btns'); const r = b?.getBoundingClientRect();
  return r !== undefined && r.height > 0 && Number(getComputedStyle(b).opacity) > 0;
}));
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
const faults = [];
try {
  console.log(`dsh ${version}`);
  for (const [index, lang] of ['en', 'tr'].entries()) {
    const model = await fakeModel([], lang);
    const where = await demoHome(model.address().port);
    let demo; let context; let passed = false;
    try {
      demo = await startDemo(bin, where, 3390 + index);
      await seed(demo.url, { model });
      context = await browser.newContext({ locale: lang === 'en' ? 'en-US' : 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); localStorage.setItem('dsh-composer-plus.assistant-chat-shown', '1'); });
      const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      await page.locator('button[aria-label="Damon"]').click();
      const stack = page.locator('[data-composer-plus-todos]');
      await stack.locator('[data-composer-plus-approve="card"]').waitFor({ timeout: 30000 });
      await until(async () => (await stack.locator('.cp-st-time:not([data-refreshing])').count()) === 1, 'the list time');
      for (const width of [1280, 900]) {
        const place = 'side';
        await page.setViewportSize({ width, height: 800 });
        await until(() => stack.evaluate((el) => {
          const host = el.offsetParent;
          if (!host || getComputedStyle(el).position !== 'absolute') return false;
          const panel = el.getBoundingClientRect();
          // Allow 1 px rounding around the 20 px desktop and 8 px narrow insets.
          const gap = host.getBoundingClientRect().left + host.clientLeft + host.clientWidth - panel.right;
          return panel.width > 0 && panel.height > 0 && panel.width <= host.clientWidth / 2 + 1
            && gap >= -1 && gap <= 21 && panel.right <= innerWidth + 1;
        }), `the panel on the right at ${width} px (${lang})`);
        const tabs = await stack.locator('[role="tab"]').evaluateAll((els) => els.map((e) => e.dataset.tab));
        const ran = { clock: 0, move: 0, click: 0, menu: 0 }; // the tabs where each check ran (checks 3 to 6)
        for (const [n, tab] of tabs.entries()) {
          // The first pass keeps the tab that the panel opens on (the picture); then each tab.
          if (n > 0 || (await stack.locator('[role="tab"][aria-selected="true"]').getAttribute('data-tab')) !== tabs[0]) await stack.locator(`[role="tab"][data-tab="${tab}"]`).click();
          await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement?.blur?.()); await pause(500);
          if (n === 0 && process.env.SHOTS) { const path = join(process.env.SHOTS, `${lang}-${place}-${width}.png`); await stack.screenshot({ path }); console.log(`  SHOTS: ${path}`); }
          const m = await measure(stack);
          console.log(`  ${lang} ${place} ${width} ${tab}: ${JSON.stringify(m)}`);
          for (const c of m.cut) faults.push(`${lang} ${place} ${tab}: ${c} (cut)`);
          for (const c of m.cards) if (c.under > c.top + 2) faults.push(`${lang} ${place} ${tab}: "${c.title}" (${c.card}) has ${c.under} px under its text, ${c.top} px above`);
          if (m.clock !== null) {
            ran.clock += 1;
            if (m.clock.room.some((r) => r < -0.5)) faults.push(`${lang} ${place} ${tab}: the clock "${m.clock.text}" is not the visible line of the list time (room ${JSON.stringify(m.clock.room)})`);
          }
          const list = stack.locator('.cp-st-body li.cp-cs-card');
          // Keyboard focus (Tab from the panel's summary button) reaches a card's buttons without the pointer.
          const keyboardRow = () => page.evaluate(() => {
            const a = document.activeElement; const card = a?.closest?.('.cp-st-body li.cp-cs-card');
            if (!card) return null;
            const b = card.querySelector(':scope > .cp-cs-btns'); const r = b?.getBoundingClientRect();
            return { focusVisible: a.matches(':focus-visible'), shown: r !== undefined && r.height > 0 && Number(getComputedStyle(b).opacity) > 0 };
          });
          const focusedRow = async () => {
            await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement?.blur?.());
            await stack.locator('button[id$="-summarize"]').focus();
            let card = null;
            for (let i = 0; i < 30 && card === null; i++) { await page.keyboard.press('Tab'); card = await keyboardRow(); }
            // uiMotion eases the row open (150 ms); wait for it before reading the height and opacity.
            if (card !== null && !card.shown) card = await until(async () => { const v = await keyboardRow(); return v?.shown ? v : false; }, 'the focused card row opens', 1500).catch(() => card);
            await page.evaluate(() => document.activeElement?.blur?.());
            return card;
          };
          if (await list.count() >= 2) {
            const cardsNow = () => until(async () => (await list.count()) >= 2, `${lang} ${place} ${width} ${tab}: the cards stay in the tab body`, 5000);
            let first; let firstRows;
            if (tab === 'senden') {
              // A Senden card is an entry of the waiting list: only the active card draws its button row. A click makes
              // it active; the pointer alone opens no inactive Senden card. Tab reaches the active card's buttons (inactive
              // cards have none).
              await list.nth(0).locator('.cp-cs-title').click();
              await until(async () => (await list.nth(0).getAttribute('aria-current')) === 'true', `${lang} ${place} ${width} ${tab}: the first Senden card is active`, 5000);
              await page.mouse.move(5, 5); await pause(200); await cardsNow();
              const active0 = await cardBoxes(stack); const rows0 = await shownRows(stack);
              console.log(`  ${lang} ${place} ${width} ${tab} Senden card boxes (top/height): ${JSON.stringify(active0)}`);
              if (!rows0[0] || rows0.slice(1).some(Boolean)) faults.push(`${lang} ${place} ${width} ${tab}: only the active Senden card should show its row (${JSON.stringify(rows0)})`);
              await list.nth(1).hover(); await pause(200); await cardsNow();
              const hoverInactive = await cardBoxes(stack); const hoverInactiveRows = await shownRows(stack);
              if (JSON.stringify(hoverInactive) !== JSON.stringify(active0) || JSON.stringify(hoverInactiveRows) !== JSON.stringify(rows0)) faults.push(`${lang} ${place} ${width} ${tab}: hovering an inactive Senden card changed the cards (${JSON.stringify(active0)} ${JSON.stringify(rows0)} -> ${JSON.stringify(hoverInactive)} ${JSON.stringify(hoverInactiveRows)})`);
              await list.nth(1).locator('.cp-cs-title').click();
              await until(async () => (await list.nth(1).getAttribute('aria-current')) === 'true', `${lang} ${place} ${width} ${tab}: the clicked Senden card is active`, 5000);
              await page.mouse.move(5, 5); await pause(200); await cardsNow();
              first = await cardBoxes(stack); firstRows = await shownRows(stack);
              if (firstRows[0] || !firstRows[1] || firstRows.slice(2).some(Boolean)) faults.push(`${lang} ${place} ${width} ${tab}: only the clicked Senden card should show its row (${JSON.stringify(firstRows)})`);
              if (!(first[0].split('/')[1] < active0[0].split('/')[1] && first[1].split('/')[1] > active0[1].split('/')[1])) faults.push(`${lang} ${place} ${width} ${tab}: the clicked Senden card should grow and the other should collapse (${JSON.stringify(active0)} -> ${JSON.stringify(first)})`);
              const keyboardCard = await focusedRow();
              if (!keyboardCard || !keyboardCard.focusVisible || !keyboardCard.shown) faults.push(`${lang} ${place} ${width} ${tab}: keyboard focus did not reach the active Senden card's shown row (${JSON.stringify(keyboardCard)})`);
            } else {
              ran.move += 1;
              await list.nth(0).hover(); await pause(200); await cardsNow(); first = await cardBoxes(stack); firstRows = await shownRows(stack);
              await list.nth(1).hover(); await pause(200); await cardsNow(); const second = await cardBoxes(stack); const secondRows = await shownRows(stack);
              console.log(`  ${lang} ${place} ${width} ${tab} card boxes (top/height): ${JSON.stringify(first)}`);
              if (!firstRows[0] || firstRows.slice(1).some(Boolean)) faults.push(`${lang} ${place} ${width} ${tab}: hovering the first card showed rows ${JSON.stringify(firstRows)}`);
              if (!secondRows[1] || secondRows.filter((on, i) => i !== 1 && on).length > 0) faults.push(`${lang} ${place} ${width} ${tab}: hovering the second card showed rows ${JSON.stringify(secondRows)}`);
              if (!(first[0].split('/')[1] > second[0].split('/')[1] && second[1].split('/')[1] > first[1].split('/')[1])) faults.push(`${lang} ${place} ${width} ${tab}: only the hovered card should grow (${JSON.stringify(first)} -> ${JSON.stringify(second)})`);
              const keyboardCard = await focusedRow();
              if (!keyboardCard || !keyboardCard.focusVisible || !keyboardCard.shown) faults.push(`${lang} ${place} ${width} ${tab}: keyboard focus did not open its card's row (${JSON.stringify(keyboardCard)})`);
            }
            // Check 5: the focus is in the first card; a real mouse down and up on the second card's first button.
            const button = list.nth(0).locator('button').first();
            if (await button.count() === 1) await button.focus();
            await list.nth(1).hover(); await pause(200); const focused = await cardBoxes(stack);
            const target = list.nth(1).locator('.cp-cs-btns button').first();
            if (await button.count() === 1 && await target.count() === 1) {
              ran.click += 1;
              // Record the targets; stop the click at the window (capture), before dsh's root listener gets it.
              await page.evaluate(() => {
                const hit = { down: null, up: null, click: null };
                const on = { mousedown: (e) => { hit.down = e.target; }, mouseup: (e) => { hit.up = e.target; }, click: (e) => { hit.click = e.target; e.stopPropagation(); e.preventDefault(); } };
                for (const [type, fn] of Object.entries(on)) window.addEventListener(type, fn, true);
                window.__cpHit = { hit, off: () => { for (const [type, fn] of Object.entries(on)) window.removeEventListener(type, fn, true); } };
              });
              const b = await target.boundingBox();
              await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pause(200);
              await page.mouse.down(); await pause(200); const down = await cardBoxes(stack);
              await page.mouse.up(); await pause(200);
              const hit = await target.evaluate((el) => { const { hit: h, off } = window.__cpHit; off(); delete window.__cpHit;
                return { down: h.down?.closest('button') === el, up: h.up?.closest('button') === el, click: h.click?.closest('button') === el }; });
              if (JSON.stringify(down) !== JSON.stringify(focused)) faults.push(`${lang} ${place} ${width} ${tab}: the cards move at a mouse down after the focus in the first card (${JSON.stringify(focused)} -> ${JSON.stringify(down)})`);
              if (!hit.down || !hit.up || !hit.click) faults.push(`${lang} ${place} ${width} ${tab}: the mouse down, up and click did not all hit the second card's button (${JSON.stringify(hit)})`);
            }
            // Check 6: the pointer on a card's open "…" menu (portaled out of the tab body).
            const more = stack.locator('.cp-st-body li.cp-cs-card button[data-more]').first();
            if (await more.count() === 1) {
              ran.menu += 1;
              await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement?.blur?.());
              await more.locator('xpath=ancestor::li[1]').hover(); await more.click();
              const row = page.getByRole('menuitem').first(); await row.waitFor({ timeout: 5000 });
              await row.hover(); await pause(300); const onMenu = await cardBoxes(stack); const menuRows = await shownRows(stack);
              if (JSON.stringify(onMenu) !== JSON.stringify(first) || JSON.stringify(menuRows) !== JSON.stringify(firstRows)) faults.push(`${lang} ${place} ${width} ${tab}: the cards move with the pointer on a card's open menu (${JSON.stringify(first)} -> ${JSON.stringify(onMenu)})`);
              await page.keyboard.press('Escape'); await until(async () => (await page.getByRole('menuitem').count()) === 0, 'Escape closes the card menu', 5000);
            }
            await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement?.blur?.());
          }
        }
        for (const [check, count] of Object.entries(ran)) if (count === 0) faults.push(`${lang} ${place}: the ${check} check ran in no tab`);
        console.log(`  ${lang} ${place} ${width} checks ran in tabs: ${JSON.stringify(ran)}`);
      }
      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
    } finally {
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      model.close();
      if (passed) await rm(where.home, { recursive: true, force: true }); else console.log(`  home kept: ${where.home}`);
    }
  }
  assert.deepEqual([...new Set(faults)], [], 'no cut text in the panel and no empty room under a card');
  console.log(`PASS dsh ${version}`);
} finally { await browser.close(); }
