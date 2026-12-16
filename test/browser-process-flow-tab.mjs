// Real-app check of dsh's view tabs in the Damon chat (Furkan, 2026-12-01: "işlem akışına geçemiyorum düzelt"). dsh's
// chat header has the tabs "Sohbet" (the chat) and "İşlem akışı" (the trajectory); dsh draws the selected view in its
// scroll body. Damon's reply cards cover that scroll body and hide it, so before the fix a click on İşlem akışı selected
// the tab but the cards stayed on screen and the trajectory under them was hidden. A throwaway dsh
// (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a fake model on 127.0.0.1, made-up data), headless Chrome
// with its sandbox.
// 1. Damon, Sohbet: the reply cards show.
// 2. A click on İşlem akışı: the tab is selected, the trajectory is visible and on top (no card feed over it, the
//    scroll body is not hidden); a click on Sohbet brings the cards back. With the status panel's canvas open (it
//    covers the chat body too), İşlem akışı closes the canvas, and the canvas button hides until Sohbet shows again.
//    The choice card's → while İşlem akışı shows (checked first) goes back to Sohbet and focuses the first option
//    button of the reply card.
// 3. The keyboard: the tabs are dsh's buttons with role="tab" and aria-selected; Enter and Space switch the view.
// 4. A reload with İşlem akışı open (dsh keeps the tab per chat): the trajectory shows, no cards over it.
// 5. Another chat with the same tabs: İşlem akışı and Sohbet switch its view; each chat keeps its own tab.
// 6. 768 px wide: the same switch.
// The measurements print first (MEASURE {...}), then the checks run. SHOTS=<folder> [TAG=<text>] writes
// damon-sohbet-1440<TAG>.png, damon-islem-akisi-1440<TAG>.png, damon-sohbet-768<TAG>.png and damon-islem-akisi-768<TAG>.png
// (first dsh only).
// PLAYWRIGHT=/path/to/playwright node test/browser-process-flow-tab.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const TAG = process.env.TAG ? `-${process.env.TAG}` : '';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
/** What the open chat shows: the selected tab, the card feed, the chat column, the trajectory and what is on top of it. */
const viewState = (page) => page.evaluate(() => {
  const tabs = [...document.querySelectorAll('[data-conversation-tabs] [role="tab"]')].map((b) => ({ label: b.textContent.trim(), selected: b.getAttribute('aria-selected') }));
  const visible = (el) => el != null && (el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? el.getClientRects().length > 0);
  const feed = document.querySelector('[data-composer-plus-reply-feed]');
  const traj = document.querySelector('[data-trajectory-scroll]');
  const flow = document.querySelector('[data-chat-flow]');
  // The element at the middle of the trajectory: inside it (or its view), not in the card feed that covers it.
  let top = null;
  if (traj !== null) {
    const r = traj.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 200));
    top = hit === null ? 'none' : hit.closest('[data-composer-plus-reply-feed]') ? 'feed' : traj.contains(hit) || hit.contains(traj) || hit.closest('[data-conversation-scroll]')?.contains(traj) ? 'trajectory' : hit.tagName;
  }
  return { tabs, selected: tabs.find((t) => t.selected === 'true')?.label ?? null, feed: feed !== null, cards: feed?.querySelectorAll('article.cp-rc').length ?? 0,
    hiddenBody: document.querySelector('[data-composer-plus-replies]') !== null, trajectory: traj !== null, trajectoryVisible: visible(traj), trajectoryTop: top,
    chatFlowVisible: visible(flow), trajectoryVisibility: traj === null ? null : getComputedStyle(traj).visibility };
});
const calls = [];
const model = await fakeModel(calls, 'tr');
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let passed = false; const errors = []; const consoleErrors = [];
    const shot = async (name) => { if (process.env.SHOTS && index === 0) await page.screenshot({ path: join(process.env.SHOTS, `${name}${TAG}.png`) }); };
    try {
      demo = await startDemo(bin, where, 3800 + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc } = await rpcOf(demo.url);
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
      // The requests that failed (the console says only "Failed to load resource"): printed with MEASURE, not checked.
      const failed = []; page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      const stack = page.locator('[data-composer-plus-todos]');
      const openDamon = async () => { await page.locator('button[aria-label="Damon"]').click(); await stack.waitFor({ timeout: 30000 }); };
      // The canvas is a row of the panel header's "…" menu (dsh's Menu, portaled; 2026-12-15). canvasRows() opens the
      // menu, counts the canvas row and closes the menu with Esc; the menu is never empty.
      const menuBtn = stack.locator('[data-composer-plus-status-menu]');
      const canvasRows = async () => {
        await menuBtn.click(); await page.getByRole('menuitem').first().waitFor({ timeout: 5000 });
        assert.ok(await page.getByRole('menuitem').count() > 0, 'the "…" menu has rows');
        const n = await page.locator('[role="menuitem"][data-composer-plus-canvas-open]').count();
        await page.keyboard.press('Escape'); await until(async () => (await page.getByRole('menuitem').count()) === 0, 'Esc closes the menu', 5000);
        return n;
      };
      await openDamon();
      for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1500 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
      const feed = page.locator('[data-composer-plus-reply-feed]');
      await feed.waitFor({ timeout: 20000 }); await until(async () => (await feed.locator('article.cp-rc').count()) > 0, 'the reply cards');
      const tabs = page.locator('[data-conversation-tabs]').first();
      const chatTab = tabs.getByRole('tab', { name: /^(Sohbet|Chat)$/ });
      const flowTab = tabs.getByRole('tab', { name: /^(İşlem akışı|Trajectory)$/ });
      await flowTab.waitFor({ timeout: 10000 });
      const onFlow = (what) => until(async () => { const s = await viewState(page); return s.trajectoryVisible && s.trajectoryTop === 'trajectory' && !s.feed ? s : null; }, what, 10000).catch(() => viewState(page));
      const onChat = (what) => until(async () => { const s = await viewState(page); return s.feed && s.cards > 0 ? s : null; }, what, 10000).catch(() => viewState(page));
      const m = {};
      // 1. Sohbet: the cards.
      m.chat = await viewState(page); await pause(500); await shot('damon-sohbet-1440');
      // 2. A click on İşlem akışı, then on Sohbet.
      await flowTab.click(); m.flowClick = await onFlow('İşlem akışı after a click'); await pause(800); await shot('damon-islem-akisi-1440');
      await chatTab.click(); m.chatClick = await onChat('Sohbet after a click');
      // 2b. The status panel's canvas covers the chat body too: İşlem akışı closes it (review 1, P3); Sohbet then shows the cards.
      await menuBtn.click(); await page.locator('[role="menuitem"][data-composer-plus-canvas-open]').click(); await page.locator('[data-composer-plus-canvas="open"]').waitFor({ timeout: 5000 });
      await flowTab.click(); m.canvasFlow = await onFlow('İşlem akışı with the canvas open');
      m.canvasFlow.canvas = await page.locator('[data-composer-plus-canvas="open"]').count();
      m.canvasFlow.canvasButton = await canvasRows(); // review 2: no canvas over İşlem akışı
      await chatTab.click(); m.canvasChat = await onChat('Sohbet after the canvas'); m.canvasChat.canvas = await page.locator('[data-composer-plus-canvas="open"]').count();
      m.canvasChat.canvasButton = await canvasRows();
      // 2c. The choice card's → while İşlem akışı shows (review 1, P4): it goes back to Sohbet and focuses the first option.
      const before = await feed.locator('article.cp-rc').count();
      await rpc('session/prompt', { request: { requestId: `flow-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-REPLY-CARD' }] } });
      await until(async () => (await feed.locator('article.cp-rc').count()) > before && (await feed.locator('.cp-rc-opt').count()) > 0, 'the choice card');
      // The choice card is in the Senden tab (2026-12-15).
      const sendenTab = stack.locator('[role="tab"][data-tab="senden"]');
      if ((await sendenTab.getAttribute('aria-selected')) !== 'true') await sendenTab.click();
      await until(async () => (await sendenTab.getAttribute('aria-selected')) === 'true', 'the Senden tab shows', 5000);
      await flowTab.click(); m.beforeArrow = await onFlow('İşlem akışı before →');
      await stack.locator('[data-card="karar"] [data-act="main"]').click();
      m.toChoice = await until(async () => { const s = await viewState(page); s.focus = await page.evaluate(() => document.activeElement?.className ?? ''); return s.selected === 'Sohbet' && s.focus === 'cp-rc-opt' ? s : null; }, '→ goes to Sohbet', 5000)
        .catch(async () => ({ ...(await viewState(page)), focus: await page.evaluate(() => document.activeElement?.className ?? '') }));
      // 3. The keyboard: Enter on İşlem akışı, Space on Sohbet.
      m.roles = await tabs.evaluate((list) => ({ list: list.getAttribute('role'), tabs: [...list.querySelectorAll('button')].map((b) => [b.getAttribute('role'), b.getAttribute('aria-selected')]) }));
      await flowTab.focus(); await page.keyboard.press('Enter'); m.flowEnter = await onFlow('İşlem akışı after Enter');
      await chatTab.focus(); await page.keyboard.press('Space'); m.chatSpace = await onChat('Sohbet after Space');
      await flowTab.focus(); await page.keyboard.press('Space'); m.flowSpace = await onFlow('İşlem akışı after Space');
      // 4. A reload with İşlem akışı open.
      await page.reload();
      if (!(await stack.waitFor({ timeout: 10000 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); await openDamon(); }
      await page.locator('[data-trajectory-scroll]').waitFor({ timeout: 20000 }).catch(() => {}); await pause(2500);
      m.reload = await viewState(page);
      await chatTab.click(); m.reloadChat = await onChat('Sohbet after the reload');
      // 5. Another chat with the same tabs.
      await page.locator('[data-row-key^="workspace:"]').filter({ hasText: 'acme-web' }).first().hover();
      await page.getByRole('button', { name: /^(acme-web içinde yeni oturum|New session in acme-web)$/ }).click(); await pause(800);
      const input = page.locator('[data-composer-input]').first(); await input.click(); await page.keyboard.type('Merhaba', { delay: 5 });
      await page.keyboard.press('Escape'); await page.keyboard.press('Enter');
      await flowTab.waitFor({ timeout: 20000 }); await page.locator('[data-chat-flow]').first().waitFor({ timeout: 20000 }); await pause(1500);
      const otherRow = await page.locator('[data-row-key^="session:"][aria-selected="true"]').getAttribute('data-row-key');
      await flowTab.click(); m.otherFlow = await until(async () => { const s = await viewState(page); return s.trajectoryVisible && s.trajectoryTop === 'trajectory' ? s : null; }, 'İşlem akışı in another chat', 10000).catch(() => viewState(page));
      await chatTab.click(); m.otherChat = await until(async () => { const s = await viewState(page); return s.chatFlowVisible && !s.trajectory ? s : null; }, 'Sohbet in another chat', 10000).catch(() => viewState(page));
      await flowTab.click(); await pause(500); // the other chat stays on İşlem akışı
      await openDamon(); m.backToDamon = await onChat('Damon keeps Sohbet');
      await page.locator(`[data-row-key="${otherRow}"]`).click(); await pause(1500);
      m.otherKept = await viewState(page);
      // 6. 768 px wide.
      await page.setViewportSize({ width: 768, height: 900 }); await openDamon(); await pause(800);
      m.narrowChat = await onChat('Sohbet at 768 px'); await pause(500); await shot('damon-sohbet-768');
      await flowTab.click(); m.narrowFlow = await onFlow('İşlem akışı at 768 px'); await pause(800); await shot('damon-islem-akisi-768');
      await chatTab.click(); m.narrowBack = await onChat('Sohbet again at 768 px');
      m.consoleErrors = consoleErrors; m.failed = [...new Set(failed)];
      console.log(`  MEASURE ${JSON.stringify(m)}`);
      // The checks.
      const isChat = (s, what) => { assert.equal(s.selected, 'Sohbet', `${what}: Sohbet is selected`); assert.ok(s.feed && s.cards > 0 && s.hiddenBody, `${what}: the reply cards over the hidden chat ${JSON.stringify(s)}`); assert.equal(s.trajectory, false, `${what}: no trajectory`); };
      const isFlow = (s, what) => {
        assert.equal(s.selected, 'İşlem akışı', `${what}: İşlem akışı is selected`);
        assert.deepEqual([s.feed, s.hiddenBody], [false, false], `${what}: no card feed over the view and the scroll body is not hidden ${JSON.stringify(s)}`);
        assert.deepEqual([s.trajectoryVisible, s.trajectoryVisibility, s.trajectoryTop], [true, 'visible', 'trajectory'], `${what}: the trajectory is visible and on top ${JSON.stringify(s)}`);
      };
      assert.deepEqual(m.chat.tabs.map((t) => t.label), ['Sohbet', 'İşlem akışı'], 'the two tabs');
      isChat(m.chat, 'start'); isFlow(m.flowClick, 'click'); isChat(m.chatClick, 'click back');
      isFlow(m.canvasFlow, 'canvas'); assert.equal(m.canvasFlow.canvas, 0, 'İşlem akışı closes the canvas'); isChat(m.canvasChat, 'Sohbet after the canvas'); assert.equal(m.canvasChat.canvas, 0, 'the canvas stays closed');
      assert.deepEqual([m.canvasFlow.canvasButton, m.canvasChat.canvasButton], [0, 1], 'the canvas button hides while İşlem akışı shows and comes back with Sohbet');
      isFlow(m.beforeArrow, 'before →'); isChat(m.toChoice, '→ of the choice card'); assert.equal(m.toChoice.focus, 'cp-rc-opt', '→ focuses the first option button');
      assert.equal(m.roles.list, 'tablist'); assert.deepEqual(m.roles.tabs, [['tab', 'true'], ['tab', 'false']], 'role="tab" and aria-selected');
      isFlow(m.flowEnter, 'Enter'); isChat(m.chatSpace, 'Space'); isFlow(m.flowSpace, 'Space');
      isFlow(m.reload, 'reload'); isChat(m.reloadChat, 'Sohbet after the reload');
      assert.deepEqual([m.otherFlow.selected, m.otherFlow.trajectoryVisible, m.otherFlow.trajectoryTop, m.otherFlow.feed], ['İşlem akışı', true, 'trajectory', false], `another chat: İşlem akışı ${JSON.stringify(m.otherFlow)}`);
      assert.deepEqual([m.otherChat.selected, m.otherChat.chatFlowVisible, m.otherChat.trajectory, m.otherChat.feed], ['Sohbet', true, false, false], `another chat: Sohbet ${JSON.stringify(m.otherChat)}`);
      isChat(m.backToDamon, 'Damon keeps its own tab');
      assert.deepEqual([m.otherKept.selected, m.otherKept.trajectoryVisible, m.otherKept.feed], ['İşlem akışı', true, false], `the other chat keeps İşlem akışı ${JSON.stringify(m.otherKept)}`);
      isChat(m.narrowChat, '768 px'); isFlow(m.narrowFlow, '768 px'); isChat(m.narrowBack, '768 px back');
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}\n${(demo?.log ?? '').split('\n').filter((line) => /error|warn/i.test(line)).slice(-20).join('\n')}`);
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
