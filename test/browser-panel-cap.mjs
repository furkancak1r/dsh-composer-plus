// Real-app check (Furkan, 2026-11-26): in the Damon chat, while the status stack is under dsh's docked Session panel (dsh
// 0.2.3+), dsh's panel takes at most half of the room and scrolls in itself, the stack ends above the message box, and
// Onayla takes a click at its center. At 1440x900 and at 1280x720 (the left sidebar closed there, else dsh does not dock
// its panel), with a short panel and with a long one (24 subagent rows, dsh's fold open). The panel of another chat keeps
// dsh's own height. dsh without a Session panel: the stack at its old place, and the same checks of Onayla.
// A throwaway demo (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a fake model, made-up data). Headless, with
// Chromium's sandbox. Never the user's dsh home.
// PLAYWRIGHT=/path/to/playwright node test/browser-panel-cap.mjs /path/to/dsh/lib/bin.js [...]
// SHOTS=<folder> writes the page with the long panel at each size: <folder>/<PREFIX>dsh-<version>-<w>x<h>.png.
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
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
/** The boxes (px from the top of the window) and whether Onayla and dsh's panel take a click at their center. */
const measure = (page, id) => page.evaluate((id) => {
  const box = (el) => { if (el == null) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
  const hit = (el) => { if (el == null) return false; const b = el.getBoundingClientRect(); const h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return h !== null && el.contains(h); };
  const body = document.querySelector(`[data-conversation-content][data-conversation-session="${id}"]`);
  const stack = body?.querySelector('[data-composer-plus-todos]');
  const p = document.getElementById(`dsh-session-panel-${id}`);
  const docked = p?.dataset.sessionPanel === 'docked' && p.offsetParent !== null;
  const approve = stack?.querySelector('[data-composer-plus-approve="card"]');
  return { docked, seat: body?.getAttribute('data-composer-plus-status-seat') ?? null, panel: docked ? box(p) : null, panelHit: docked && hit(p), panelScrolls: docked && p.scrollHeight > p.clientHeight + 1,
    stack: box(stack), approve: box(approve), approveHit: hit(approve), input: box(body?.querySelector('[data-composer-input]')), seatBox: box(body?.querySelector('[data-composer-seat]')), body: box(body), height: innerHeight };
}, id);
/** The faults of one place: the stack ends above the message box, Onayla is in the window and takes a click; under dsh's
 * panel the stack starts 8px under it and the Damon chat body has the "dsh" mark; without it, the old place's mark. */
const faults = (m) => [
  ...(m.stack === null ? ['no stack'] : []), ...(m.input === null ? ['no message box'] : []),
  ...(m.stack && m.input && m.stack.bottom > m.input.top ? [`the stack ends under the message box top (${m.stack.bottom} > ${m.input.top})`] : []),
  // dsh's composer seat (z-index 9, over the stack) fades and takes presses across the chat body.
  ...(m.stack && m.seatBox && m.stack.bottom > m.seatBox.top ? [`the stack goes under dsh's composer seat (${m.stack.bottom} > ${m.seatBox.top})`] : []),
  ...(m.approve === null ? ['no Onayla'] : []),
  ...(m.approve && (m.approve.top < 0 || m.approve.bottom > m.height) ? [`Onayla is out of the window (${m.approve.top}–${m.approve.bottom})`] : []),
  ...(m.approve && !m.approveHit ? ['Onayla takes no click at its center'] : []),
  ...(m.docked && m.seat !== 'dsh' ? [`under dsh's panel the chat body mark is ${m.seat}`] : []),
  ...(m.docked && m.stack && Math.abs(m.stack.top - m.panel.bottom - 8) > 1 ? [`the stack is not 8px under dsh's panel (${m.stack.top} / ${m.panel.bottom})`] : []),
  ...(m.docked && !m.panelHit ? ['dsh\'s panel takes no click'] : []),
  ...(!m.docked && m.seat !== 'open' ? [`without dsh's panel the chat body mark is ${m.seat}`] : []),
];
const line = (m) => (m.docked ? `dsh panel ${m.panel.top}–${m.panel.bottom}, ` : 'no docked dsh panel, ')
  + `stack ${m.stack.top}–${m.stack.bottom}, Onayla ${m.approve.top}–${m.approve.bottom} (${m.approveHit ? 'takes a click' : 'NO click'}), message box ${m.input.top}–${m.input.bottom}, composer seat ${m.seatBox.top}–${m.seatBox.bottom}`;
/** dsh's own max-height of its panel (SessionPanel.module.css): the viewport less the composer and 24px. */
const ownCap = (page, id) => page.evaluate((id) => {
  const p = document.getElementById(`dsh-session-panel-${id}`); const s = getComputedStyle(p);
  const v = (name) => parseFloat(s.getPropertyValue(name));
  return { max: parseFloat(s.maxHeight), own: v('--dsh-conversation-viewport-height') - v('--dsh-composer-height') - 24 };
}, id);
const sidebarButton = (page) => page.locator('button[data-sidebar-toggle]:visible, button[data-sidebar-opener]:visible').first();
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
const calls = []; const model = await fakeModel(calls);
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let passed = false; const errors = [];
    const note = (text) => console.log(`  ${text}`);
    try {
      demo = await startDemo(bin, where, 3340 + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc } = await rpcOf(demo.url); // the long panel: DEMO-MANY
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      // The chat shows (Sohbeti göster), as in browser-card-stack: dsh's panel is in the chat. Step 2b hides it again.
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.assistant-chat-shown') === null) localStorage.setItem('dsh-composer-plus.assistant-chat-shown', '1'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      await page.locator('button[aria-label="Damon"]').click();
      await page.locator('[data-composer-plus-todos] [data-composer-plus-approve="card"]').waitFor({ timeout: 30000 });
      // The optional setup and memory import cards in dsh's input dock are not part of this check (they make the composer
      // seat high): hide each, as for the Settings screenshot.
      for (let n = 0; n < 3; n++) { const hide = page.locator('[data-composer-seat]').getByRole('button', { name: 'Gizle', exact: true }).first(); if (!(await hide.waitFor({ timeout: 3000 }).then(() => true, () => false))) break; await hide.click(); await pause(500); }
      const hasPanel = await page.locator(`#dsh-session-panel-toggle-${sessionId}`).count() === 1;
      // At 1280x720 dsh docks its panel only with the left sidebar closed: close it when the panel is not docked.
      const size = async (width, height) => {
        await page.setViewportSize({ width, height }); await pause(600);
        if (hasPanel && !(await measure(page, sessionId)).docked) {
          await sidebarButton(page).click();
          await until(async () => (await measure(page, sessionId)).docked === true, `dsh docks its panel at ${width}x${height}`, 10000);
        }
        await pause(600);
      };
      // `settle`: only the two checks that follow a known late render read again (for at most 1 s, while a read has a fault):
      // the fold that the panel opens and the chat toggle that covers
      // the chat. useDshPanelBox measures after its ResizeObserver, one React render later. Every other check asserts its
      // first read.
      const check = async (width, height, kind, { settle = false } = {}) => {
        const first = await until(async () => { const v = await measure(page, sessionId); return v.stack && v.approve && v.input ? v : null; }, `the stack and Onayla at ${width}x${height}`);
        let m = first; let reads = 1; const start = Date.now();
        while (settle && (faults(m).length > 0 || (hasPanel && !m.docked)) && Date.now() < start + 1000) { await pause(100); m = await measure(page, sessionId); reads += 1; }
        if (settle && faults(first).length > 0 && faults(m).length === 0) note(`${width}x${height}, ${kind}: right after ${reads} reads (${Date.now() - start} ms); the first read: ${faults(first).join('; ')}`);
        if (hasPanel) assert.equal(m.docked, true, `dsh docks its panel at ${width}x${height}`);
        assert.deepEqual(faults(m), [], `${kind} panel, ${width}x${height}`);
        note(`${width}x${height}, ${kind}: ${line(m)}`);
        return m;
      };
      // 1. The short panel (the seed: 4 subagent rows).
      await size(1440, 900); await check(1440, 900, 'short');
      await size(1280, 720); await check(1280, 720, 'short');
      if (hasPanel) {
        const cap = await ownCap(page, sessionId);
        assert.ok(cap.max <= cap.own + 0.5, `the cap is never higher than dsh's own (${cap.max} > ${cap.own})`);
      }
      // 2. The long panel: 20 more subagents that end at once (24 rows), dsh's fold open; the newest answer brings Onayla again.
      await rpc('session/prompt', { request: { requestId: `many-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-MANY' }] } });
      // The model got the step after the 20 subagent calls (it answers with the `onay` block there).
      await until(() => calls.some((c) => c.newest === 'DEMO-MANY' && c.step >= 20), 'the 20 subagent calls', 90000)
        .catch((error) => { throw Error(`${error.message}; the last model calls:\n${calls.slice(-40).map((c) => `${c.step} ${JSON.stringify(c.newest.slice(0, 120))}`).join('\n')}`); });
      // dsh 0.2.3: "24 tamamlandı" (SubagentCatalog progress.completed); dsh 0.3: the total badge of its Alt ajanlar section
      // (all 24 rows, running and finished: on 0.3 this waits only for the row count).
      const panelSel = `#dsh-session-panel-${sessionId}`;
      const counted = async () => /(^|\D)24 (tamamlandı|completed)/.test(await page.locator(panelSel).innerText())
        || (await page.locator(`${panelSel} [data-session-panel-section="subagents"] [data-activity-badge="total"] [aria-hidden="true"]`).allInnerTexts()).includes('24');
      if (hasPanel) await until(counted, 'dsh\'s panel counts 24 subagents', 30000);
      await page.locator('[data-composer-plus-todos] [data-composer-plus-approve="card"]').waitFor({ timeout: 30000 });
      const shot = async (width, height) => {
        if (process.env.SHOTS) { const path = join(process.env.SHOTS, `${process.env.PREFIX ?? ''}dsh-${version}-${width}x${height}.png`); await page.mouse.move(5, 5); await pause(400); await page.screenshot({ path }); note(path); }
      };
      if (hasPanel) {
        // dsh 0.2.3: the fold row; dsh 0.3: the fold button of the activity section (ActivitySection data-activity-fold).
        const fold = page.locator(`${panelSel} :is([data-session-panel-row="fold"] button, button[data-activity-fold])[aria-expanded="false"]`);
        if (await fold.count() === 1) { await fold.click(); note('dsh\'s fold opened (all subagent rows)'); }
        await until(async () => (await measure(page, sessionId)).panelScrolls, 'dsh\'s long panel scrolls in itself');
      }
      const long720 = await check(1280, 720, 'long', { settle: true });
      if (hasPanel) {
        assert.ok(long720.panelScrolls, 'the long panel scrolls in itself');
        // A wheel over dsh's panel scrolls the panel, not the chat.
        const panel = page.locator(`#dsh-session-panel-${sessionId}`); const b = await panel.boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.wheel(0, 400); await pause(400);
        assert.ok(await panel.evaluate((el) => el.scrollTop > 0), 'a wheel scrolls dsh\'s panel');
        await panel.evaluate((el) => { el.scrollTop = 0; });
      }
      await shot(1280, 720);
      await size(1440, 900); const long900 = await check(1440, 900, 'long');
      if (hasPanel) assert.ok(long900.panelScrolls, 'the long panel scrolls in itself at 1440x900');
      // The cap is the CSS `100% - 168px` of the chat body; main's full stack (before the tabs) ended exactly at it.
      assert.ok(long900.stack.bottom <= long900.body.bottom - 168 + 1, `a long panel does not push the stack's end under its cap (${long900.stack.bottom} > ${long900.body.bottom - 168})`);
      await shot(1440, 900);
      // 2b. The reply cards cover the chat (the default view). Since 6f0a877f (2026-12-14, Furkan: dsh's panel showed
      // nothing after a click) dsh's docked panel stays visible over the cards: the stack stays 8px under it (all checks
      // of `check`), and the cards' text ends left of dsh's panel (the feed keeps room for it).
      if (hasPanel) {
        // The chat toggle is a row of the panel header's "…" menu (dsh's Menu, portaled out of the panel).
        const chatRow = async (state) => { await page.locator(`#cp-td-${sessionId}-menu`).click(); const row = page.locator(`[role="menuitem"][data-composer-plus-chat-toggle="${state}"]`); await row.waitFor({ timeout: 5000 }); await row.click(); };
        await chatRow('hide');
        await until(async () => (await page.locator(`[data-conversation-content][data-conversation-session="${sessionId}"]`).getAttribute('data-composer-plus-replies')) === 'hidden', 'the reply cards cover the chat', 10000);
        const r = await check(1440, 900, 'reply cards, long', { settle: true });
        const beside = await page.locator('[data-composer-plus-todos][data-beside-dsh-panel]').count();
        const room = await page.evaluate((id) => {
          const feed = document.querySelector('[data-composer-plus-reply-feed]'); const f = feed.getBoundingClientRect();
          return { textEnd: Math.round(f.right - parseFloat(getComputedStyle(feed).paddingRight)), panelStart: Math.round(document.getElementById(`dsh-session-panel-${id}`).getBoundingClientRect().left) };
        }, sessionId);
        assert.deepEqual([beside, room.textEnd <= room.panelStart], [1, true], `reply cards: ${line(r)}, feed text ends at ${room.textEnd}, dsh's panel starts at ${room.panelStart}`);
        note(`1440x900, reply cards (chat hidden): ${line(r)}, feed text ends at ${room.textEnd} (dsh's panel at ${room.panelStart})`);
        await chatRow('show');
        await until(async () => (await page.locator(`[data-conversation-content][data-conversation-session="${sessionId}"]`).getAttribute('data-composer-plus-replies')) === null && (await measure(page, sessionId)).seat === 'dsh', 'the chat shows again, under dsh\'s panel', 10000);
      }
      // 3. Another chat: dsh's panel keeps dsh's own height (no mark on that chat body).
      if (hasPanel) {
        // A chat in acme-web with one message (dsh lists no empty chat), opened from its row in dsh's left sidebar.
        const other = (await rpc('session/create', { request: { cwd: join(where.home, 'projects', 'acme-web') } })).sessionId;
        await rpc('session/prompt', { request: { requestId: `other-${Date.now()}`, sessionId: other, mode: 'queue', content: [{ type: 'text', text: 'Merhaba' }] } });
        await rpc('session/rename', { request: { sessionId: other, title: 'Başka sohbet' } });
        const row = page.getByText('Başka sohbet', { exact: true }).first();
        if (!(await row.isVisible())) { await sidebarButton(page).click(); await pause(600); }
        // dsh can list it under its project or under its folder group (folded): open the group that holds it.
        for (const group of ['acme-web', 'Gruplanmamış']) {
          if (await row.isVisible()) break;
          const g = page.getByText(group, { exact: true }).first();
          if (await g.isVisible()) { await g.click(); await pause(600); }
        }
        await row.click({ timeout: 20000 });
        await until(async () => (await measure(page, other)).docked, 'dsh docks its panel in the other chat', 15000);
        const o = await measure(page, other); const cap = await ownCap(page, other);
        assert.equal(o.seat, null, 'the other chat body has no mark');
        assert.ok(Math.abs(cap.max - cap.own) <= 0.5, `the other chat: dsh's own max-height (${cap.max} / ${cap.own})`);
        note(`another chat: dsh's panel max-height ${cap.max}px = dsh's own (viewport − composer − 24px), no mark`);
      }
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}`);
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
