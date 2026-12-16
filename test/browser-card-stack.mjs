// Real-app check of the Damon card stack on each dsh given (scripts/demo-card-stack.mjs: a throwaway DSH_HOME and HOME,
// a fake model on 127.0.0.1, made-up projects and items). Headless, with Chromium's sandbox. Never the user's dsh home.
// 1. The Damon chat shows the card stack at the right of the chat by default (inside dsh's chat body, over no message,
//    not in dsh's right sidebar): the Onay card, then the tabs Sorun 1, Senden 2, Sürüyor 3 ("2 çalışıyor · sırada 1"),
//    Bitti 2 (not shown at first) and Notlar 2 (the Kararlar button), in that order (Turkish UI; 2026-12-15 the tabs
//    replaced the count bar and the groups).
// 2. The Onay card shows the whole approval sentence with one Onayla; there is no Approve button under Damon's reply,
//    and the sentence stays in the reply as gray text (no code block).
// 3. One click on Onayla sends the exact sentence as the user's message: the model gets it as the newest user message,
//    the chat shows it as the user's message, and the button goes.
// 4. Typing in the composer hides Onayla; the card stays.
// 5. Özet getir, Projeler and Yaptım of a Senden card still work (nothing sent by Yaptım).
// 6. No page errors.
// 7. One list (Furkan, 2026-11-23): no Kartlar/Kuyruk/Brifing switch; after the send the Onay card and its count go (no
//    Onayla: Furkan, 2026-11-25); the choice (the option list of the newest answer) is the first Senden card and the
//    active item (the only card with a left line), its → focuses the buttons under the answer (one set on screen) and the
//    answer's numbered list is hidden while they show; 2 sends "Option 2: …" once.
// 8. The cards have icon buttons (each with its name as the tooltip) and no İzle.
// 9. The place button (Furkan, 2026-11-20): Enter and Space move the stack above the chat and back, the focus stays on the
//    button, a reload keeps the choice. At 1360x770 and at 900 px, in both places: the page and the stack do not scroll
//    sideways, nothing leaves the stack, no part inside it is a box (background, shadow, border on two sides); above the
//    chat it stays in the chat column and above the messages; at the right it covers no message. Below 1000 px the stack
//    is above the chat and the button hides. SHOTS=<folder> writes the page at each place. dsh 0.2.3+ docks its Session
//    panel at the top right (Furkan, 2026-11-25): the stack is under it at its width and both take clicks; dsh without
//    that panel keeps the stack at its old place. Furkan, 2026-12-14: at 1360 px dsh 0.2.3-alpha.4+ docks it too (the
//    stack's chat padding is dsh's end inset then, so dsh's dock probe finds its room); 1920x1080 too.
// 10. Kararlar (Furkan, 2026-11-24): the notes are one button with the count of decisions (a badge) and of the other
//    notes. The demo's decisions open the dialog by itself first (see 11), with the focus on the question: Esc closes
//    it, the focus goes to the button, and it does not open again for them. SHOTS writes it at 1360 and 1920 px. A click
//    opens a modal dialog over the whole page (the top layer, a blurred backdrop, the chat inert): one
//    decision card with its options; one click sends "Karar: <item> → <option>" once as the user's message and shows the
//    next card at once with "✓ Gönderildi"; Gönder is on with the recommended option preselected; ‹ › and ← → move
//    without an answer; a decision without options says so; Esc closes the dialog and the focus goes back to the button.
//    Furkan, 2026-12-14 ("imleç soruya gelsin"): each open puts the focus on the question (not on ‹), so Enter sends the
//    preselected option once (the footer says "Enter gönder").
//    The notes: Yaptım sends "Not tamam: <item>", Sil (keyboard) removes a note on the Host without a message.
//    11. A new decision opens the dialog by itself (Furkan, 2026-11-26) while the Damon chat shows and the message box is
//    empty: since 2026-12-10 (commit 3c8f14fa, "Peek kaldırıldı") a centered modal with a blurred backdrop and the focus
//    on the question, as a click opens it; Esc closes it, the focus goes to the Kararlar button, and it does not open
//    again for the same decision. DECIDE_SHOTS=<folder> writes the screenshots of the dialog.
// PLAYWRIGHT=/path/to/playwright node test/browser-card-stack.mjs /path/to/dsh/lib/bin.js [...]
// SHOT=1 also writes assets/features/assistantTodos.webp from its own demo with the English UI and English made-up data.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { APPROVAL, DECISIONS, fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const DECIDE_PEEK_WAIT = 3200; // client.js DECIDE_PEEK_QUIET_MS (3 s without a key) and a little more
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
// The layout of the stack (Furkan, 2026-11-20: "box in box in box", too wide): nothing inside it leaves it sideways, the
// page does not scroll sideways, and no part inside it is a box of its own (a background, a shadow, or a border on two or
// more sides; buttons and small tags are not parts). Above the chat (`top`), it also stays inside the chat column.
const flatFaults = (page) => page.locator('[data-composer-plus-todos]').evaluate((root) => {
  const r = (el) => el.getBoundingClientRect(); const box = r(root); const faults = [];
  const name = (el) => `${el.tagName.toLowerCase()}.${typeof el.className === 'string' ? el.className.split(' ')[0] : ''}`;
  if (document.documentElement.scrollWidth > window.innerWidth + 1) faults.push(`the page scrolls sideways (${document.documentElement.scrollWidth} > ${window.innerWidth})`);
  if (root.scrollWidth > root.clientWidth + 1) faults.push(`the stack scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`);
  // The counts are in the tabs now (2026-12-15): each tab and the tab row show whole, and Get summary is not cut.
  const tablist = root.querySelector('[role="tablist"]'); const tabs = [...root.querySelectorAll('[role="tablist"] [role="tab"]')];
  if (tablist === null || tabs.length === 0) faults.push('no tabs');
  else if (tablist.scrollWidth > tablist.clientWidth + 1) faults.push(`the tabs are cut (${tablist.scrollWidth} > ${tablist.clientWidth})`);
  for (const tab of tabs) if (tab.clientWidth === 0 || tab.scrollWidth > tab.clientWidth + 1) faults.push(`a tab is cut (${tab.textContent})`);
  const sum = root.querySelector('.cp-st-sumbtn');
  if (sum === null || sum.clientWidth === 0 || sum.scrollWidth > sum.clientWidth + 1) faults.push(`Get summary is cut (${sum?.textContent})`);
  const time = root.querySelector('.cp-st-time');
  if (time !== null && (time.clientWidth === 0 || time.scrollWidth > time.clientWidth + 1)) faults.push(`the list time is cut (${time.textContent})`);
  for (const el of root.querySelectorAll('*')) {
    const b = r(el); if (b.width === 0 || el.closest('.cp-st-sr, [hidden], details:not([open]) > :not(summary)')) continue;
    if (b.left < box.left - 1 || b.right > box.right + 1) faults.push(`${name(el)} leaves the stack (${Math.round(b.left)}–${Math.round(b.right)} / ${Math.round(box.left)}–${Math.round(box.right)})`);
    // .cp-cs-label: a title's "(…)" as a small tag (2026-12-15).
    if (el.closest('button, summary, .cp-cs-tag, .cp-cs-label, .cp-st-skel, .cp-st-spin')) continue;
    const s = getComputedStyle(el); const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((d) => parseFloat(s[`border${d}Width`]) > 0 && s[`border${d}Style`] !== 'none');
    const bg = s.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    if ((bg.length === 4 ? bg[3] : 1) > 0) faults.push(`${name(el)} has a background (${s.backgroundColor})`);
    if (s.boxShadow !== 'none') faults.push(`${name(el)} has a shadow`);
    if (sides.length >= 2) faults.push(`${name(el)} has a border on ${sides.join(', ')}`);
  }
  if (root.dataset.place !== 'side' || getComputedStyle(root).position !== 'absolute') {
    // The chat column: dsh's --dsh-chat-content-width, measured with a probe in the chat body.
    const probe = document.createElement('div'); probe.style.cssText = 'width:var(--dsh-chat-content-width,720px);height:0;visibility:hidden;position:absolute';
    root.parentElement.append(probe); const col = r(probe).width; probe.remove();
    if (box.width > col + 1) faults.push(`wider than the chat column (${Math.round(box.width)} > ${Math.round(col)})`);
  }
  return faults;
});
/** At the right of the chat: in the right part of the chat body, and no chat row reaches under it. */
const sideFaults = (page, sessionId) => page.evaluate((id) => {
  const root = document.querySelector('[data-composer-plus-todos]'); const body = root.parentElement; const b = root.getBoundingClientRect(); const c = body.getBoundingClientRect();
  const faults = [];
  if (getComputedStyle(root).position !== 'absolute' || b.right > c.right + 1 || b.left < c.left + c.width / 2) faults.push(`not at the right of the chat (${JSON.stringify([b.left, b.right])} in ${JSON.stringify([c.left, c.right])})`);
  // The 300px header (a narrow column once broke it into one word per line): the title, Get summary, Refresh and "…" are
  // on one line, in that order; the title and Get summary are not cut, and no part runs over the next.
  const parts = [root.querySelector('.cp-st-top .cp-td-name'), root.querySelector('.cp-st-top .cp-st-sumbtn'), document.getElementById(`cp-td-${id}-refresh`), document.getElementById(`cp-td-${id}-menu`)];
  if (parts.some((p) => p === null || !root.contains(p))) faults.push(`a header part is missing (${JSON.stringify(parts.map((p) => p !== null))})`);
  else {
    const boxes = parts.map((p) => p.getBoundingClientRect()); const mid = (x) => (x.top + x.bottom) / 2;
    if (boxes.some((x) => x.width === 0 || Math.abs(mid(x) - mid(boxes[0])) > 4)) faults.push(`the header is not one line (${JSON.stringify(boxes.map((x) => [Math.round(x.top), Math.round(x.bottom), Math.round(x.width)]))})`);
    for (const p of parts.slice(0, 2)) if (p.scrollWidth > p.clientWidth + 1) faults.push(`the header part is cut (${p.textContent})`);
    for (let i = 1; i < boxes.length; i++) if (boxes[i].left < boxes[i - 1].right - 1) faults.push(`header parts overlap (${parts[i - 1].className || parts[i - 1].id} / ${parts[i].className || parts[i].id})`);
  }
  for (const row of document.querySelectorAll(`[data-conversation-session="${id}"] [data-chat-node-key]`)) {
    const n = row.getBoundingClientRect(); if (n.width > 0 && n.bottom > b.top && n.top < b.bottom && n.right > b.left + 1) faults.push(`a chat row reaches under the stack (${Math.round(n.right)} > ${Math.round(b.left)})`);
  }
  return faults;
}, sessionId);
/** dsh 0.2.3+ docks its Session panel at the top right of the chat when the chat has room (Furkan, 2026-11-25: the stack
 * goes under it): the stack is 8px under it at its width, and a click at the top middle of each reaches it. Without a
 * docked panel (older dsh, or no room), the stack keeps its place: 12px from the top, 20px from the right of the chat body. */
const panelPlace = (page, sessionId) => page.evaluate((id) => {
  const root = document.querySelector('[data-composer-plus-todos]'); const b = root.getBoundingClientRect(); const c = root.parentElement.getBoundingClientRect();
  const p = document.getElementById(`dsh-session-panel-${id}`); const docked = p?.dataset.sessionPanel === 'docked';
  const takes = (el) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 16)); return hit !== null && el.contains(hit); };
  const faults = [];
  if (!docked && (Math.abs(b.top - c.top - 12) > 1 || Math.abs(c.right - b.right - 20) > 1)) faults.push(`not at the old place (top ${b.top - c.top}, right ${c.right - b.right})`);
  if (docked) {
    const r = p.getBoundingClientRect();
    if (Math.abs(b.top - r.bottom - 8) > 1 || Math.abs(b.right - r.right) > 1 || Math.abs(b.width - r.width) > 1) faults.push(`not under dsh's panel (${JSON.stringify([b.top, b.right, b.width])} / ${JSON.stringify([r.bottom, r.right, r.width])})`);
    if (!takes(p)) faults.push('dsh\'s panel takes no click');
  }
  if (!takes(root.querySelector('.cp-td-head'))) faults.push('the stack header takes no click');
  // The room that dsh's dock probe measures (dsh-client-ui-session-panel SessionPanel.module.css, .dockProbe: 100cqw of
  // the Chat aside layer), for the failure message.
  const sc = document.querySelector(`[data-conversation-session="${id}"] [data-conversation-scroll]`); const pr = sc?.querySelector('[data-session-panel-probe]');
  const room = { seat: root.parentElement.getAttribute('data-composer-plus-status-seat'), client: sc?.clientWidth, pad: sc && getComputedStyle(sc).paddingRight,
    layer: ((el) => { while (el && !/inline-size/.test(getComputedStyle(el).containerType)) el = el.parentElement; return el?.getBoundingClientRect().width; })(pr?.parentElement),
    inset: sc && getComputedStyle(sc).getPropertyValue('--dsh-chat-end-inset').trim(), probe: pr?.getBoundingClientRect().width, content: sc && getComputedStyle(sc).getPropertyValue('--dsh-chat-content-width').trim(), reserve: pr?.hasAttribute('data-session-panel-reserve') };
  return { toggle: document.getElementById(`dsh-session-panel-toggle-${id}`) !== null, docked, faults, room };
}, sessionId);
/** Above the chat: the stack ends above the chat's scroll body, at most 40% of the window high. */
const topFaults = (page, sessionId) => page.evaluate((id) => {
  const root = document.querySelector('[data-composer-plus-todos]'); const b = root.getBoundingClientRect();
  const s = document.querySelector(`[data-conversation-session="${id}"] [data-conversation-scroll]`).getBoundingClientRect();
  return [...(getComputedStyle(root).position === 'absolute' ? ['not in the flow above the chat'] : []), ...(b.bottom > s.top + 1 ? [`over the chat (${b.bottom} > ${s.top})`] : []),
    ...(b.height > window.innerHeight * 0.4 + 2 ? [`higher than 40% (${b.height})`] : [])];
}, sessionId);
const calls = [];
const model = await fakeModel(calls);
/** The tabs of a panel and their counts ({ tab: count }, in the page's order); never empty. */
const tabCountsOf = async (root) => {
  const list = await root.locator('[role="tablist"] [role="tab"]').evaluateAll((els) => els.map((e) => [e.dataset.tab, e.querySelector('.cp-td-count')?.textContent ?? '']));
  assert.ok(list.length > 0, 'the tabs show');
  return Object.fromEntries(list);
};
/** Shows a tab of a panel (a click, when it is not the open one). */
const openTab = async (root, g) => {
  const t = root.locator(`[role="tab"][data-tab="${g}"]`); await t.waitFor({ timeout: 20000 });
  if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
  await until(async () => (await t.getAttribute('aria-selected')) === 'true', `the ${g} tab shows`, 5000);
};
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let passed = false; const errors = [];
    const note = (line) => console.log(`  ${line}`);
    try {
      demo = await startDemo(bin, where, 3300 + index);
      const { sessionId, background } = await seed(demo.url, { model });
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      // The chat shows (Sohbeti göster): this check reads the buttons and the list under Damon's reply. The reply cards
      // that cover the chat by default are checked in test/browser-status-canvas.mjs.
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.assistant-chat-shown') === null) localStorage.setItem('dsh-composer-plus.assistant-chat-shown', '1'); });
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
      // The header's "…" menu (dsh's Menu, portaled out of the panel): its rows are found in the whole page.
      const menuBtn = page.locator(`#cp-td-${sessionId}-menu`);
      const menuRow = async (sel) => {
        await menuBtn.click(); const row = page.locator(`[role="menuitem"]${sel}`);
        await row.waitFor({ timeout: 5000 }); return row;
      };
      const runline = stack.locator('.cp-st-runline');
      // 1. At the right of the chat by default (Furkan, 2026-11-20), in the chat body; the tab counts; the order.
      assert.equal(await stack.evaluate((el) => el.parentElement?.hasAttribute('data-conversation-content')), true, 'in dsh\'s chat body');
      assert.equal(await stack.getAttribute('data-place'), 'side', 'the right side by default');
      assert.deepEqual(await sideFaults(page, sessionId), [], 'at the right of the chat, over no message');
      assert.deepEqual((await panelPlace(page, sessionId)).faults, [], 'the old place, or under dsh\'s docked Session panel');
      // dsh before 0.2.2 has no background subagents: the two long tasks of the seed end at once there.
      // The Sürüyor tab counts what runs and Damon's item without a task ("sırada": the Sürüyor filter, 2026-11-24).
      const want = background ? { sorun: '1', senden: '2', suruyor: '3', bitti: '2', notes: '2' } : { sorun: '1', senden: '2', suruyor: '1', bitti: '4', notes: '2' };
      await until(async () => JSON.stringify(await tabCountsOf(stack)) === JSON.stringify(want), `the tab counts (${JSON.stringify(await tabCountsOf(stack))})`, 20000);
      assert.equal(await stack.locator('[data-card="onay"][role="region"]').count(), 1, 'one Onay card (1 onay)');
      const order = await stack.evaluate((el) => [...el.querySelectorAll('[data-card="onay"][role="region"], [role="tablist"]')].map((n) => (n.dataset.card ?? n.getAttribute('role'))));
      assert.deepEqual(order, ['onay', 'tablist'], 'the Onay card, then the tabs');
      assert.equal(await stack.locator('.cp-cs-fixed > [data-card="onay"][role="region"] + [role="tablist"]').count(), 1, 'the Onay card right above the tabs, in the part that does not scroll');
      assert.equal(await stack.locator('[role="tab"][data-tab="bitti"]').getAttribute('aria-selected'), 'false', 'Bitti does not show at first');
      await openTab(stack, 'suruyor');
      assert.equal((await runline.innerText()).trim(), background ? '2 çalışıyor · sırada 1' : '0 çalışıyor · sırada 1', 'the Sürüyor line: what runs, then the queue');
      await openTab(stack, 'notes');
      const decide = stack.locator('button.cp-dc-open');
      assert.equal(await decide.getAttribute('aria-label'), 'Kararlar: 0 karar ve 2 not bekliyor. Karar kartlarını aç', 'the Kararlar button counts your notes');
      note('1: the stack at the right of the chat (the default), the tab counts, the Sürüyor line, the order (the Onay card above the tabs, Bitti not shown, the Kararlar button in Notlar, the last tab)');
      // 1c. A task that waits for you (Furkan, 2026-12-15: Damon relays its approvals and questions) is no Senden card and
      // is not in "N senden": a Sürüyor card with "Sizi bekliyor". Its own context (no state shared with this page) adds two
      // made-up waiting tasks (a branch chat, a subagent) to the Host's answer. SENDEN_SHOTS=<folder> writes the panel.
      const waitContext = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 1300 }, colorScheme: 'light', serviceWorkers: 'block' });
      try {
        await waitContext.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); localStorage.setItem('dsh-composer-plus.assistant-chat-shown', '1'); });
        const waiting = [{ id: 'wait-a', title: 'Kargo modülü dalı', state: 'waiting', started: Date.now() - 240000, chat: true }, { id: 'wait-b', title: 'Gece yedekleme otomasyonu', state: 'waiting', started: Date.now() - 90000 }];
        await waitContext.route((u) => u.pathname === '/api/composer-plus.assistant-todos' && !u.searchParams.has('project'), async (route) => {
          if (route.request().method() !== 'GET') { await route.fallback(); return; }
          const response = await route.fetch(); const json = await response.json();
          await route.fulfill({ response, json: Array.isArray(json.tasks) ? { ...json, tasks: [...waiting, ...json.tasks] } : json });
        });
        const wp = await waitContext.newPage(); wp.on('pageerror', (e) => errors.push(String(e)));
        await wp.goto(demo.url);
        for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
          const b = wp.getByRole('button', { name });
          if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
        }
        await wp.keyboard.press('Escape'); await wp.locator('button[aria-label="Damon"]').click();
        const ws = wp.locator('[data-composer-plus-todos]');
        await openTab(ws, 'suruyor');
        await ws.locator('[data-key="wait-b"]').waitFor({ state: 'attached', timeout: 30000 });
        await wp.mouse.move(5, 5); await pause(800);
        if (process.env.SENDEN_SHOTS) { const path = join(process.env.SENDEN_SHOTS, `${version}-panel.png`); await ws.screenshot({ path }); note(`SENDEN_SHOTS: ${path}`); }
        assert.deepEqual(await ws.evaluate((el) => ['wait-a', 'wait-b'].map((k) => el.querySelector(`[data-key="${k}"]`)?.dataset.card ?? null)), ['suruyor', 'suruyor'], 'a waiting task: a Sürüyor card, no Senden card');
        for (const k of ['wait-a', 'wait-b']) assert.match(await ws.locator(`[data-key="${k}"]`).innerText(), /Sizi bekliyor/, `${k}: the wait mark`);
        const waitWant = background ? { sorun: '1', senden: '2', suruyor: '5', bitti: '2', notes: '2' } : { sorun: '1', senden: '2', suruyor: '3', bitti: '4', notes: '2' };
        await until(async () => JSON.stringify(await tabCountsOf(ws)) === JSON.stringify(waitWant), `the tab counts with two waiting tasks (${JSON.stringify(await tabCountsOf(ws))})`, 10000);
        assert.equal(await ws.locator('[data-card="onay"][role="region"]').count(), 1, 'one Onay card');
        assert.equal((await ws.locator('.cp-st-runline').innerText()).trim(), background ? '4 çalışıyor · sırada 1' : '2 çalışıyor · sırada 1', 'the waiting tasks count as running');
        note('1c: two waiting tasks (made up): Sürüyor cards with "Sizi bekliyor", not in Senden or its count');
      } finally { await waitContext.close().catch(() => {}); }
      // 1b. dsh 0.2.3+'s Session panel while the reply cards cover the chat (Furkan, 2026-12-14: "düzelt"; its header toggle
      // shows "Alt ajanlar" while subagents run). Before the fix the cards' rule hid the panel with dsh's whole aside layer:
      // a click set aria-expanded but showed nothing. One click opens it (visible, a box, in view, takes clicks) and it stays
      // so for 2 s; a second click closes it and it stays closed; the chat behind the cards stays hidden. Docked (1920 px):
      // no card under dsh's panel or the stack. PANEL_SHOT=<file.png> writes the page with the open panel.
      const dshToggle = page.locator(`#dsh-session-panel-toggle-${sessionId}`);
      if (await dshToggle.count() === 0) note('1b: no dsh Session panel (dsh before 0.2.3): nothing to check');
      else {
        const panelOf = () => page.evaluate((id) => {
          const body = document.querySelector(`[data-conversation-session="${id}"][data-conversation-content]`);
          const p = document.getElementById(`dsh-session-panel-${id}`); const b = p?.getBoundingClientRect();
          const over = (r) => b !== undefined && r.width > 0 && r.height > 0 && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
          const hit = p === null ? null : document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height / 2, 16));
          return { cards: body.getAttribute('data-composer-plus-replies'), chat: ((f) => f === null ? null : getComputedStyle(f).visibility)(body.querySelector('[data-chat-flow]')),
            expanded: document.getElementById(`dsh-session-panel-toggle-${id}`).getAttribute('aria-expanded'),
            panel: p === null ? null : { mode: p.dataset.sessionPanel, visibility: getComputedStyle(p).visibility, shown: b.width > 0 && b.height > 0,
              inView: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, takes: hit !== null && p.contains(hit),
              overCard: [...document.querySelectorAll('[data-composer-plus-reply-feed] article.cp-rc')].some((c) => over(c.getBoundingClientRect())) } };
        }, sessionId);
        const stableFor2s = async (what) => {
          const first = JSON.stringify(await panelOf());
          for (let n = 0; n < 10; n++) { await pause(200); assert.equal(JSON.stringify(await panelOf()), first, `${what}: the same for 2 s`); }
          return JSON.parse(first);
        };
        await (await menuRow('[data-composer-plus-chat-toggle="hide"]')).click();
        await until(async () => (await panelOf()).cards === 'hidden', 'the reply cards cover the chat');
        await pause(500);
        assert.equal((await panelOf()).panel, null, 'at 1280 px dsh has no room to dock its panel: closed');
        await dshToggle.click();
        await until(async () => (await panelOf()).panel?.visibility === 'visible', `one click shows dsh's panel (${JSON.stringify(await panelOf())})`, 5000);
        await pause(400); // dsh's 160 ms entrance
        const opened = await stableFor2s('open');
        assert.deepEqual(opened, { cards: 'hidden', chat: 'hidden', expanded: 'true', panel: { mode: 'overlay', visibility: 'visible', shown: true, inView: true, takes: true, overCard: opened.panel.overCard } },
          'one click: the panel shows over the cards, in view, takes clicks; the chat stays hidden');
        if (process.env.PANEL_SHOT) { await page.mouse.move(5, 5); await page.screenshot({ path: process.env.PANEL_SHOT }); note(`PANEL_SHOT: ${process.env.PANEL_SHOT}`); }
        await dshToggle.click();
        await until(async () => (await panelOf()).panel === null, 'a second click closes it', 5000);
        assert.deepEqual(await stableFor2s('closed'), { cards: 'hidden', chat: 'hidden', expanded: 'false', panel: null }, 'closed, and it stays closed');
        // Room to dock (dsh's own default, no click): visible beside the cards, no card under dsh's panel or the stack.
        await page.setViewportSize({ width: 1920, height: 900 });
        await until(async () => (await panelOf()).panel?.mode === 'docked', 'dsh docks its panel at 1920 px', 5000);
        await pause(400);
        const docked = await stableFor2s('docked');
        assert.deepEqual(docked.panel, { mode: 'docked', visibility: 'visible', shown: true, inView: true, takes: true, overCard: false }, 'docked: visible, over no card');
        assert.deepEqual((await panelPlace(page, sessionId)).faults, [], 'docked: the stack under dsh\'s panel');
        assert.equal(await stack.evaluate((el) => [...document.querySelectorAll('[data-composer-plus-reply-feed] article.cp-rc')].some((c) => {
          const a = el.getBoundingClientRect(); const r = c.getBoundingClientRect(); return r.height > 0 && a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
        })), false, 'docked: no card under the stack');
        await page.setViewportSize({ width: 1280, height: 900 });
        await (await menuRow('[data-composer-plus-chat-toggle="show"]')).click();
        await until(async () => (await panelOf()).cards === null, 'the chat shows again');
        note('1b: with the reply cards, one click shows dsh\'s Session panel (in view, takes clicks, 2 s the same), a second click closes it; docked at 1920 px over no card; the chat stays hidden');
      }
      // 2. The Onay card: the whole sentence and one Onayla; none under the reply; the sentence in the reply as gray text.
      const onay = stack.locator('[data-card="onay"][role="region"]');
      await until(async () => (await onay.innerText()).includes(APPROVAL), 'the whole sentence in the Onay card');
      const approve = onay.locator('[data-composer-plus-approve="card"]');
      await approve.waitFor({ timeout: 20000 });
      assert.equal(await approve.count(), 1, 'one Onayla'); assert.equal((await approve.innerText()).trim(), 'Onayla');
      assert.equal(await page.locator('[data-composer-plus-approve]:not([data-composer-plus-approve="card"])').count(), 0, 'no Approve button under the reply');
      assert.equal(await page.locator('.md-code-block[data-composer-plus-onay="text"]').count(), 1, 'the sentence in the reply: gray text');
      assert.equal(await page.locator('.md-code-block[data-composer-plus-onay="button"]').count(), 0);
      note('2: the Onay card has the whole sentence and one Onayla; the reply has none (gray text)');
      // 4 first: typing hides Onayla, the card stays.
      const input = page.locator('[data-composer-input]');
      await input.click(); await page.keyboard.type('x', { delay: 5 });
      await until(async () => (await approve.count()) === 0, 'Onayla hides while you type');
      assert.ok(await onay.isVisible(), 'the card stays');
      await page.keyboard.press('Backspace'); await approve.waitFor({ timeout: 10000 });
      note('4: typing hides Onayla, the card stays; an empty composer brings it back');
      // 5. Yaptım of a Senden card writes into the composer and sends nothing. A Senden card shows its buttons while it is
      // the active item (a click on it makes it active).
      const before = calls.length;
      await openTab(stack, 'senden');
      const dateCard = stack.locator('[data-card="senden"]').filter({ hasText: 'Gerekli Tarih alanını aç' });
      await dateCard.locator('.cp-cs-when').click();
      await until(async () => (await dateCard.getAttribute('aria-current')) === 'true', 'the card is the active item', 5000);
      await dateCard.getByRole('button', { name: 'Yaptım: Test sunucusunda Gerekli Tarih alanını aç', exact: true }).click();
      await until(async () => (await input.innerText()).includes('Yaptım: Test sunucusunda Gerekli Tarih alanını aç'), 'Yaptım writes the step');
      await pause(1200); assert.equal(calls.length, before, 'nothing sent');
      // The click made that card the active item (an index into the queue). A click on the Onay card makes the first item
      // active again, as before the click: step 7 checks that the choice that comes in its place is the active item.
      await onay.locator('.cp-cs-title').click();
      await until(async () => (await onay.getAttribute('aria-current')) === 'true', 'the Onay card is the active item again', 5000);
      // Projeler (a row of the header's "…" menu): the projects of the last 24 hours (the demo has no other chat: the
      // empty line), in view.
      await menuBtn.click(); await page.getByRole('menuitem', { name: 'Projeler', exact: true }).click();
      const projects = stack.locator('section[aria-labelledby$="-projects-h"]');
      await projects.waitFor({ timeout: 10000 });
      const inView = () => projects.locator('h3').evaluate((el) => { const b = el.getBoundingClientRect(); const s = el.closest('.cp-st-body').getBoundingClientRect(); return { ok: b.top >= s.top - 1 && b.top < s.bottom, b: [b.top, b.bottom], s: [s.top, s.bottom] }; });
      await until(async () => (await inView()).ok, `the projects in view (${JSON.stringify(await inView())})`);
      await input.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Escape');
      await approve.waitFor({ timeout: 10000 });
      note('5: Yaptım writes into the composer, nothing sent; Projeler opens the projects');
      // 3. Onayla sends the exact sentence as the user's message, once.
      const sent = calls.length;
      await approve.click(); await approve.click({ timeout: 1000 }).catch(() => {});
      await until(() => calls.slice(sent).some((c) => c.newest === APPROVAL), 'the model got the sentence as the user\'s message');
      await until(async () => (await page.locator('[data-chat-node-key]').filter({ hasText: APPROVAL }).count()) >= 2, 'the chat shows the user\'s message');
      await pause(1500);
      // dsh 0.2.0 puts its runtime context after the message, so count the first step of the turn (no tool result yet).
      assert.equal(calls.slice(sent).filter((c) => c.newest === APPROVAL && c.step === 0).length, 1, `one user message: ${JSON.stringify(calls.slice(sent).map((c) => [c.newest.slice(0, 40), c.step]))}`);
      await until(async () => (await approve.count()) === 0, 'the button goes after the send');
      note('3: Onayla sent the exact sentence once as the user\'s message; the model got it; the button went');
      // 7. One list: the sentence went, so the Onay card goes with its button (Furkan, 2026-11-25: its "Onay:" items show
      // nothing without a button); the answer to the approval ends with an option list: the choice is the first Senden
      // card and the active item; its buttons are only under the answer, and the answer's list is hidden.
      assert.equal(await stack.locator('[data-view-button], section[data-view]').count(), 0, 'one list: no view switch');
      const activeOf = () => stack.locator('[data-active]').evaluateAll((els) => els.map((e) => e.dataset.card));
      await openTab(stack, 'senden');
      await until(async () => (await stack.locator('[data-card="karar"]').count()) === 1, 'the choice card', 20000);
      await until(async () => (await onay.count()) === 0, 'no Onayla: no Onay card');
      assert.ok(!Object.keys(await tabCountsOf(stack)).includes('onay'), 'no Onay tab');
      assert.doesNotMatch(await stack.locator('[role="tablist"]').innerText(), /onay/i, 'no "onay" in the tabs');
      assert.deepEqual(await activeOf(), ['karar'], 'the choice is the active item');
      const lines = await stack.locator('.cp-cs-card').evaluateAll((els) => els.filter((e) => e.offsetParent !== null).map((e) => [e.dataset.card, getComputedStyle(e).borderLeftColor]));
      const clear = lines.filter(([card]) => card !== 'karar').map(([, c]) => c);
      assert.ok(clear.every((c) => c === 'rgba(0, 0, 0, 0)'), `only the active item has a left line (${JSON.stringify(lines)})`);
      assert.notEqual(lines.find(([card]) => card === 'karar')[1], 'rgba(0, 0, 0, 0)', 'the active item has its line');
      const picks = page.locator('[data-composer-plus-option-picks] button');
      assert.equal(await picks.count(), 2, 'the option buttons under the answer');
      assert.equal(await stack.locator('[data-composer-plus-choice]').count(), 0, 'no second set in the panel');
      const lists = () => page.locator('[data-chat-node-key]').filter({ hasText: 'Servis betiği ne zaman denensin?' }).locator('ol').evaluateAll((els) => els.map((e) => getComputedStyle(e).display));
      assert.deepEqual(await lists(), ['none'], 'the answer\'s numbered list is hidden: the options show once, as buttons');
      assert.equal(await picks.nth(1).getAttribute('title'), 'Yarın sabah denensin', 'the whole item in the tooltip');
      const choose = stack.locator('[data-card="karar"] [data-act="main"]');
      assert.equal((await choose.innerText()).trim(), 'Seç', 'the choice card\'s button');
      await choose.click();
      assert.equal(await page.evaluate(() => document.activeElement?.closest('[data-composer-plus-option-picks]') !== null), true, '→ focuses the buttons under the answer');
      // The choice is active; after 800 ms, 2 sends "Option 2: …" once.
      await stack.locator('.cp-td-head').focus();
      assert.deepEqual(await activeOf(), ['karar'], 'the choice is still active');
      await pause(1000);
      const before7 = calls.length;
      await page.keyboard.press('2'); await page.keyboard.press('2');
      await until(() => calls.slice(before7).some((c) => c.newest === 'Option 2: Yarın sabah denensin'), 'the model got the choice');
      await pause(1500);
      assert.equal(calls.slice(before7).filter((c) => c.newest === 'Option 2: Yarın sabah denensin' && c.step === 0).length, 1, 'one message for the choice');
      await until(async () => (await stack.locator('[data-card="karar"]').count()) === 0, 'the choice left the list');
      note('7: one list: after the send no Onay card and no "onay" count; the choice is the first Senden card and active (the only left line); its buttons only under the answer, whose list is hidden; 2 sent "Option 2" once');
      // 8. In each tab with cards: each icon button ("…") has a name and the same tooltip; each text button's name starts
      // with its text (and names its card); no İzle.
      // Every card: each tab, both Sürüyor chips (one shows at a time), and each Senden card made active (a Senden card
      // draws its buttons only while it is active).
      const buttonsSeen = { cards: 0, icon: 0, text: 0 };
      const views = Object.keys(await tabCountsOf(stack)).filter((x) => x !== 'notes').flatMap((g) => (g === 'suruyor' ? [[g, 'todo'], [g, 'running']] : [[g, null]]));
      for (const [g, f] of views) {
        await openTab(stack, g);
        if (f !== null) { const c = stack.locator(`button.cp-cs-chip[data-filter="${f}"]`); if ((await c.getAttribute('aria-pressed')) !== 'true') await c.click(); await until(async () => (await c.getAttribute('aria-pressed')) === 'true', `the ${f} chip`, 5000); }
        const list = stack.locator('.cp-st-body li.cp-cs-card'); const n = await list.count();
        // The tab's own empty line: a child of the tab body (the open Projeler section has its own empty line).
        assert.ok(n > 0 || (await stack.locator('.cp-st-body > p.cp-td-empty:not([data-composer-plus-outage])').count()) === 1, `${g}${f ? `/${f}` : ''}: its cards or the empty line`);
        for (let i = 0; i < n; i++) {
          const c = list.nth(i);
          if (g === 'senden') { await c.locator('.cp-cs-title').click(); await until(async () => (await c.getAttribute('aria-current')) === 'true', 'the Senden card is active', 5000); }
          const icons = await c.locator('button.cp-td-btn').evaluateAll((els) => els.map((b) => [b.getAttribute('aria-label'), b.title]));
          assert.deepEqual(icons.filter(([name, tip]) => !name || tip !== name), [], `${g} card ${i + 1}: each icon button has its name as its tooltip`);
          const texts = await c.locator('button.cp-cs-act').evaluateAll((els) => els.map((b) => [b.getAttribute('aria-label') ?? '', b.textContent.trim()]));
          assert.ok(texts.length > 0, `${g} card ${i + 1}: a text button`);
          assert.deepEqual(texts.filter(([name, text]) => text === '' || !name.startsWith(`${text}: `)), [], `${g} card ${i + 1}: each text button's name starts with its text`);
          buttonsSeen.cards += 1; buttonsSeen.icon += icons.length; buttonsSeen.text += texts.length;
        }
        assert.equal(await stack.getByRole('button', { name: 'İzle', exact: true }).count(), 0, `${g}: no İzle`);
      }
      assert.ok(buttonsSeen.cards > 0 && buttonsSeen.icon > 0 && buttonsSeen.text > 0, `the tabs have cards with icon and text buttons (${JSON.stringify(buttonsSeen)})`);
      note('8: in each tab, icon buttons with names and tooltips, text buttons named with their text; no İzle');
      // 9. The place row of the header's "…" menu (Furkan, 2026-11-20; a menu row since 2026-12-15): keyboard; the focus
      // goes back to the "…" button; the choice stays after a reload; both places are flat, do not scroll sideways and
      // stay in their room, at 1360x770 (the screenshot's window) and at 900 px.
      const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `${version}-${name}.png`) }); };
      await page.setViewportSize({ width: 1360, height: 770 }); await pause(300);
      const place = page.locator('[role="menuitem"][data-place-button]');
      assert.deepEqual([...await flatFaults(page), ...await sideFaults(page, sessionId)], [], 'right side, 1360x770: flat, at the right, over no message');
      // At 1360 px dsh 0.2.3+ has room to dock its Session panel (its default): the stack is under it; older dsh: no panel.
      const dock = await panelPlace(page, sessionId);
      assert.deepEqual(dock.faults, [], 'right side, 1360x770: the old place, or under dsh\'s panel');
      assert.equal(dock.docked, dock.toggle, `dsh with a Session panel docks it at 1360 px; older dsh has none (${JSON.stringify(dock.room)})`);
      note(`9a: 1360 px: ${dock.docked ? 'under dsh\'s docked Session panel, both take clicks' : 'no dsh Session panel: the old place (12px, 20px)'}`);
      await shot('side-1360');
      await menuRow('[data-place-button]');
      assert.equal((await place.innerText()).trim(), 'Sohbetin üstünde göster', 'its name says where it moves the panel');
      await place.focus(); await page.keyboard.press('Enter');
      await until(async () => (await stack.getAttribute('data-place')) === 'top', 'Enter moves the panel above the chat');
      await until(() => page.evaluate((id) => document.activeElement?.id === id, `cp-td-${sessionId}-menu`), `the focus goes back to the "…" button (${await page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.id}`)})`, 3000);
      // The keyboard opens the menu again; the row names the other place.
      await page.keyboard.press('Enter'); await place.waitFor({ timeout: 5000 });
      assert.equal((await place.innerText()).trim(), 'Sağ panelde göster');
      await place.focus(); await page.keyboard.press(' ');
      await until(async () => (await stack.getAttribute('data-place')) === 'side', 'Space moves it back to the right');
      await until(() => page.evaluate((id) => document.activeElement?.id === id, `cp-td-${sessionId}-menu`), 'the focus goes back to the "…" button again', 3000);
      await page.keyboard.press('Enter'); await place.waitFor({ timeout: 5000 });
      await place.focus(); await page.keyboard.press('Enter'); await until(async () => (await stack.getAttribute('data-place')) === 'top', 'above again');
      await page.reload();
      if (!(await stack.waitFor({ timeout: 10000 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); await page.locator('button[aria-label="Damon"]').click(); await stack.waitFor({ timeout: 30000 }); }
      assert.equal(await stack.getAttribute('data-place'), 'top', 'a reload keeps the place above the chat');
      await pause(500);
      assert.deepEqual([...await flatFaults(page), ...await topFaults(page, sessionId)], [], 'above the chat, 1360x770: flat, in the chat column, above the chat');
      await shot('top-1360');
      await page.setViewportSize({ width: 900, height: 770 }); await pause(300);
      assert.deepEqual([...await flatFaults(page), ...await topFaults(page, sessionId)], [], 'above the chat, 900 px: flat, no sideways scroll');
      await menuBtn.click(); await page.getByRole('menuitem').first().waitFor({ timeout: 5000 });
      assert.equal(await place.count(), 0, 'below 1000 px the menu has no place row');
      await page.keyboard.press('Escape'); await until(async () => (await page.getByRole('menuitem').count()) === 0, 'Esc closes the menu', 5000);
      await shot('top-900');
      await page.setViewportSize({ width: 1360, height: 770 }); await pause(300);
      await (await menuRow('[data-place-button]')).click(); await until(async () => (await stack.getAttribute('data-place')) === 'side', 'a click moves it to the right');
      await page.reload();
      if (!(await stack.waitFor({ timeout: 10000 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); await page.locator('button[aria-label="Damon"]').click(); await stack.waitFor({ timeout: 30000 }); }
      assert.equal(await stack.getAttribute('data-place'), 'side', 'a reload keeps the right side');
      await pause(500);
      assert.deepEqual([...await flatFaults(page), ...await sideFaults(page, sessionId)], [], 'the cards at the right, 1360x770: flat, over no message');
      assert.deepEqual((await panelPlace(page, sessionId)).faults, [], 'after a reload: the old place, or under dsh\'s panel');
      await shot('side-cards-1360');
      await page.setViewportSize({ width: 1440, height: 900 }); await pause(500);
      assert.deepEqual((await panelPlace(page, sessionId)).faults, [], '1440x900: the old place, or under dsh\'s panel');
      await shot('side-1440');
      await page.setViewportSize({ width: 1920, height: 1080 }); await pause(500);
      const dock1920 = await panelPlace(page, sessionId);
      assert.deepEqual(dock1920.faults, [], '1920x1080: the old place, or under dsh\'s panel');
      assert.equal(dock1920.docked, dock1920.toggle, `dsh with a Session panel docks it at 1920 px (${JSON.stringify(dock1920.room)})`);
      await shot('side-1920');
      await page.setViewportSize({ width: 1360, height: 770 }); await pause(300);
      // Folded at the right, the header and the Onay card still show: they cover no message either (review).
      const head = stack.locator('.cp-td-head'); await head.click();
      await until(async () => (await stack.getAttribute('data-open')) === 'false', 'folded');
      assert.deepEqual(await sideFaults(page, sessionId), [], 'folded at the right: over no message');
      await head.click(); await until(async () => (await stack.getAttribute('data-open')) === 'true', 'open again');
      await page.setViewportSize({ width: 900, height: 770 }); await pause(300);
      assert.deepEqual([...await flatFaults(page), ...await topFaults(page, sessionId)], [], 'the right side at 900 px shows above the chat: flat, no sideways scroll');
      await page.setViewportSize({ width: 1280, height: 900 });
      note('9: the place row of the "…" menu: Enter and Space, the focus goes back to "…", a reload keeps it; no row below 1000 px; flat and no sideways scroll at 1360x770 and 900 px (both places)');
      // 10. Kararlar: the decision notes come (the demo's DEMO-DECISIONS); the button's badge counts them.
      // The Kararlar button is in the Notlar tab (a reload opened the first tab with cards).
      await openTab(stack, 'notes');
      const { rpc } = await rpcOf(demo.url);
      await rpc('session/prompt', { request: { requestId: `decide-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-DECISIONS' }] } });
      const badge = decide.locator('[data-decide-count]');
      await until(async () => (await badge.count()) === 1 && (await badge.innerText()).trim() === String(DECISIONS.length), 'the badge counts the decisions', 30000);
      assert.equal(await decide.getAttribute('aria-label'), `Kararlar: ${DECISIONS.length} karar ve 2 not bekliyor. Karar kartlarını aç`);
      const decideShot = async (name) => {
        if (!process.env.DECIDE_SHOTS || index !== 0) return;
        const path = join(process.env.DECIDE_SHOTS, `${name}.png`); await page.screenshot({ path }); console.log(`  ${path}`);
      };
      // The decisions came while the message box is empty and quiet: the dialog opens by itself as a modal (step 11). A
      // user closes it with Esc; the focus goes back to the button, and it does not open again for these decisions.
      const dlg = page.locator('dialog[data-composer-plus-decide]');
      const onQuestion = async (what) => assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute('data-dc-focus')), true,
        `${what}: ${await page.evaluate(() => { const a = document.activeElement; return `${a?.tagName} ${a?.className} ${a?.getAttribute('data-dc-nav') ?? ''}`; })}`);
      await dlg.waitFor({ timeout: 15000 });
      assert.equal(await dlg.evaluate((d) => d.matches(':modal')), true, 'the new decisions open a modal dialog by itself');
      await onQuestion('opened by itself: the focus is on the question (Enter sends)');
      await page.mouse.move(5, 5); await pause(400); await decideShot('0-kendiliginden-acildi');
      for (const [w, h] of [[1360, 770], [1920, 1080]]) { await page.setViewportSize({ width: w, height: h }); await pause(400); await shot(`kararlar-${w}`); }
      await page.setViewportSize({ width: 1280, height: 900 }); await pause(300);
      await page.keyboard.press('Escape');
      await until(async () => (await dlg.count()) === 0, 'Esc closes the dialog that opened by itself');
      await until(() => page.evaluate(() => document.activeElement?.classList.contains('cp-dc-open') === true), 'the focus goes to the Kararlar button');
      await pause(DECIDE_PEEK_WAIT + 500); assert.equal(await dlg.count(), 0, 'not again for the same decisions');
      await page.mouse.move(5, 5); await pause(600);
      await decideShot('1-panel-butonu');
      await decide.click();
      await dlg.waitFor({ timeout: 10000 });
      const modal = await dlg.evaluate((d) => ({ open: d.open, modal: d.matches(':modal'), label: document.getElementById(d.getAttribute('aria-labelledby'))?.textContent,
        filter: getComputedStyle(d, '::backdrop').backdropFilter }));
      assert.equal(modal.open && modal.modal, true, 'a modal dialog (the top layer)'); assert.equal(modal.label, 'Kararlar', 'aria-labelledby');
      assert.match(modal.filter, /blur\(\d+px\)/, `the backdrop is blurred (${modal.filter})`);
      assert.equal(await dlg.getAttribute('aria-modal'), 'true'); assert.equal(await dlg.getAttribute('role'), 'dialog');
      // A click outside the dialog hits the backdrop (the dialog), not the chat behind it.
      assert.equal(await page.evaluate(() => { const d = document.querySelector('dialog[data-composer-plus-decide]'); const r = d.getBoundingClientRect(); const hit = document.elementFromPoint(Math.max(2, r.left - 40), r.top + 10); return hit === d; }), true, 'the page behind the dialog takes no click');
      const card = dlg.locator('[data-decision]');
      await until(async () => (await card.innerText()).includes(DECISIONS[0][0]), 'the first decision card');
      assert.equal((await dlg.locator('[data-dc-progress]').innerText()).trim(), `1 / ${DECISIONS.length}`);
      assert.deepEqual(await dlg.locator('button[data-option]').evaluateAll((els) => els.map((b) => b.innerText.replace(/\s+/g, ' ').trim())), ['1 Kısa şablon Önerilen', '2 Uzun şablon', '3 Gelecek hafta gitsin']);
      await onQuestion('the focus is in the dialog (the question)');
      // Gönder is on, the recommended option is preselected (Furkan, 2026-11-26: "gönder pasif olmasın").
      const sendBtn = dlg.locator('[data-dc="send"]');
      assert.equal(await sendBtn.isDisabled(), false, 'Gönder is on'); assert.equal(await sendBtn.getAttribute('aria-label'), 'Gönder: Kısa şablon');
      assert.equal(await dlg.locator('button[data-option="1"][data-selected]').count(), 1, 'the recommended option is preselected');
      assert.equal((await dlg.locator('.cp-dc-keys').innerText()).trim(), '1–9 seç ve gönder · Enter gönder · ← → önceki/sonraki · Esc kapat');
      // ‹ › in the header: › and back with ‹ (no answer, no message).
      const navCalls = calls.length;
      await dlg.locator('[data-dc-nav="next"]').click();
      await until(async () => (await card.innerText()).includes(DECISIONS[1][0]), '› shows the next decision');
      await dlg.locator('[data-dc-nav="prev"]').click();
      await until(async () => (await card.innerText()).includes(DECISIONS[0][0]), '‹ goes back');
      await pause(500); assert.equal(calls.slice(navCalls).some((c) => /^Karar:/.test(c.newest)), false, 'moving sends nothing');
      await page.mouse.move(5, 5); await pause(400); await decideShot('2-karar-karti');
      // One click: the exact message once; the next card at once.
      const before10 = calls.length;
      const first = dlg.locator('button[data-option="1"]');
      await first.click(); await first.click({ timeout: 300 }).catch(() => {});
      await until(async () => (await card.innerText()).includes(DECISIONS[1][0]), 'the next card at once');
      const want10 = `Karar: ${DECISIONS[0][0]} → Kısa şablon`;
      await until(() => calls.slice(before10).some((c) => c.newest === want10), 'the model got the decision as the user\'s message');
      await pause(1200);
      assert.equal(calls.slice(before10).filter((c) => c.newest === want10 && c.step === 0).length, 1, 'one message for one click');
      assert.equal(calls.slice(before10).filter((c) => c.step === 0 && /^Karar:/.test(c.newest)).length, 1, 'the second click on the old card sent nothing');
      assert.equal((await dlg.locator('[data-dc-progress]').innerText()).trim(), `2 / ${DECISIONS.length}`);
      await until(async () => (await dlg.locator('[data-dc-sent]').innerText()).trim() === '✓ Gönderildi: Kısa şablon', 'the "sent" line');
      await page.mouse.move(5, 5); await pause(400); await decideShot('3-bir-tiklamadan-sonra');
      // → moves (no key guard, no answer); the decision without options says so; Atla skips.
      await page.keyboard.press('ArrowRight');
      await until(async () => (await card.innerText()).includes(DECISIONS[2][0]), '→ moves');
      await page.keyboard.press('ArrowRight');
      await until(async () => (await card.innerText()).includes(DECISIONS[3][0]), 'the decision without options');
      assert.equal(await dlg.locator('button[data-option]').count(), 0); assert.match(await card.innerText(), /Damon seçenek eklemedi/);
      for (let n = 0; n < 3; n++) { await pause(500); await dlg.locator('[data-dc="skip"]').click(); }
      // The notes after the decisions.
      await until(async () => (await dlg.locator('[data-note]').count()) === 2, 'the other notes');
      await pause(300); await decideShot('4-notlar-listesi');
      for (let n = 0; n < 2; n++) { await pause(500); await dlg.locator('[data-note]').first().getByRole('button', { name: /^Atla:/ }).click(); }
      await dlg.locator('[data-dc="back"]').waitFor();
      // Esc closes it, the focus goes back to the button.
      await page.keyboard.press('Escape');
      await until(async () => (await dlg.count()) === 0, 'Esc closes the dialog');
      await until(() => page.evaluate(() => document.activeElement?.classList.contains('cp-dc-open') === true), 'the focus goes back to the Kararlar button');
      assert.equal((await badge.innerText()).trim(), String(DECISIONS.length - 1), 'the answered decision left the badge at once');
      // Open again: answer the rest (Enter, a click, the free text), then the notes with Yaptım: "Hepsi bitti" and Kapat.
      await decide.click(); await dlg.waitFor({ timeout: 10000 });
      await until(async () => (await card.innerText()).includes(DECISIONS[1][0]), 'the skipped decisions come back in a new opening');
      // Enter (Furkan, 2026-12-14): the focus is on the question, so after the 0.8 s key guard Enter sends the
      // preselected (recommended) option once and shows the next card.
      await onQuestion('opened again: the focus is on the question');
      const beforeEnter = calls.length; const wantEnter = `Karar: ${DECISIONS[1][0]} → 02:00`;
      await pause(900); await page.keyboard.press('Enter');
      await until(async () => (await card.innerText()).includes(DECISIONS[2][0]), 'Enter sends and shows the next card');
      await until(() => calls.slice(beforeEnter).some((c) => c.newest === wantEnter), 'the model got the Enter answer');
      await pause(1200);
      assert.equal(calls.slice(beforeEnter).filter((c) => c.step === 0 && /^Karar:/.test(c.newest)).length, 1, 'Enter sent one message');
      // A user reads each card: a click in the first 0.4 s after the last one does nothing (a double click).
      await pause(500); await dlg.locator('button[data-option="2"]').click();
      await until(async () => (await card.innerText()).includes(DECISIONS[3][0]), 'next');
      await pause(500);
      assert.equal(await dlg.locator('[data-dc="send"]').getAttribute('aria-label'), 'Gönder', 'no option and no text: Gönder alone (it focuses the field)');
      await dlg.getByRole('textbox', { name: 'Başka bir cevap' }).fill('Türkçe yazılsın');
      await dlg.getByRole('button', { name: 'Gönder: Türkçe yazılsın', exact: true }).click();
      await until(async () => (await dlg.locator('[data-note]').count()) === 2, 'the notes');
      const before10b = calls.length;
      await pause(500); await dlg.locator('[data-note]').first().getByRole('button', { name: 'Yaptım: Kırtasiye siparişini ver', exact: true }).click();
      // Sil (the old × of a note): keyboard, at once, no message; the item leaves the Host's list.
      const sil = dlg.getByRole('button', { name: 'Sil: Toplantı notlarını oku', exact: true });
      await pause(500); await sil.focus(); await page.mouse.move(5, 5); await pause(300); await decideShot('6-sil-dugmesi');
      await page.keyboard.press('Enter');
      await until(async () => (await dlg.locator('.cp-dc-empty').count()) === 1, '"Hepsi bitti"');
      assert.equal((await dlg.locator('.cp-dc-empty').innerText()).trim(), 'Hepsi bitti');
      assert.equal(await page.evaluate(() => document.activeElement?.closest('dialog[data-composer-plus-decide]') != null), true, 'the focus stays in the dialog');
      await until(() => ['Not tamam: Kırtasiye siparişini ver', `Karar: ${DECISIONS[3][0]} → Türkçe yazılsın`].every((m) => calls.some((c) => c.newest === m)), 'Yaptım and the free text went as messages');
      const todoFile = join(where.home, '.dsh/storages/dsh-composer-plus/assistant-todos.json');
      await until(() => !JSON.parse(readFileSync(todoFile, 'utf8')).lists[sessionId].some((i) => i.text === 'Toplantı notlarını oku'), 'Sil removed the note on the Host', 5000);
      await pause(800); assert.equal(calls.slice(before10b).some((c) => c.newest === 'Not tamam: Toplantı notlarını oku'), false, 'Sil sends no message');
      await page.mouse.move(5, 5); await pause(300); await decideShot('5-hepsi-bitti');
      await dlg.locator('[data-dc="close"]').click();
      await until(async () => (await dlg.count()) === 0, 'Kapat closes it');
      note('10: Kararlar: the new decisions opened it by itself (modal, the focus on the question; Esc closed it, the focus went to the button, not again); a click: a modal dialog over the page (blurred backdrop), the focus on the question; Gönder on with the recommended option preselected; ‹ › move without a message; one click sent "Karar: … → …" once, showed the next card and "✓ Gönderildi"; → moves; no options: the note; Esc closes, the focus goes back; Enter sent the preselected option once; Yaptım sent "Not tamam", Sil removed a note on the Host without a message');
      // 11. A new decision opens the dialog by itself (Furkan, 2026-11-26): the Damon chat shows, the message box is empty;
      // a centered modal with a blurred backdrop since 2026-12-10 (commit 3c8f14fa: the peek without a backdrop is gone).
      // A rpc prompt (not typed here): no key in the last 3 s. Before the change the dialog stayed closed (DECIDE_SHOTS: 7).
      const NEW1 = 'Karar ver: yeni rapor bugün mü gitsin?';
      await input.click(); await pause(DECIDE_PEEK_WAIT);
      await rpc('session/prompt', { request: { requestId: `decide-new-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: `DEMO-DECISION-NEW ${NEW1}` }] } });
      const peek = page.locator('dialog[data-composer-plus-decide][open]');
      const opened = await peek.waitFor({ timeout: 25000 }).then(() => true, () => false);
      await page.mouse.move(5, 5); await pause(500); await decideShot(opened ? '7-yeni-karar-kendiliginden' : '7-yeni-karar-kapali');
      assert.equal(opened, true, 'a new decision opens the dialog by itself');
      assert.match(await peek.locator('[data-decision]').innerText(), /yeni rapor bugün mü gitsin/, 'with the new decision');
      const auto = await peek.evaluate((d) => ({ modal: d.matches(':modal'), filter: getComputedStyle(d, '::backdrop').backdropFilter, focus: d.contains(document.activeElement), question: document.activeElement?.hasAttribute('data-dc-focus') === true, aria: d.getAttribute('aria-modal') }));
      assert.deepEqual({ ...auto, filter: /blur\(\d+px\)/.test(auto.filter) }, { modal: true, filter: true, focus: true, question: true, aria: 'true' }, `by itself: a modal dialog with a blurred backdrop and the focus on the question (${auto.filter})`);
      await page.keyboard.press('Escape');
      await until(async () => (await peek.count()) === 0, 'Esc closes it');
      await until(() => page.evaluate(() => document.activeElement?.classList.contains('cp-dc-open') === true), 'the focus goes to the Kararlar button');
      // The same decision does not open it again.
      await pause(DECIDE_PEEK_WAIT + 2500); assert.equal(await peek.count(), 0, 'not again for the same decision');
      // A draft: a newer decision waits; an empty box opens it.
      await input.click(); await page.keyboard.type('taslak');
      const NEW2 = 'Karar ver: toplantı yarın mı olsun?';
      await rpc('session/prompt', { request: { requestId: `decide-new2-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: `DEMO-DECISION-NEW ${NEW2}` }] } });
      await until(async () => (await badge.innerText()).trim() === '2', 'the second new decision is on the list', 30000);
      await pause(DECIDE_PEEK_WAIT + 1500); assert.equal(await peek.count(), 0, 'not with a draft');
      await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace');
      await peek.waitFor({ timeout: 15000 });
      assert.match(await peek.locator('[data-decision]').innerText(), /yeni rapor bugün mü gitsin|toplantı yarın mı olsun/);
      await page.keyboard.press('Escape'); await until(async () => (await peek.count()) === 0, 'Esc closes it');
      note('11: a new decision opened the dialog by itself (a modal, a blurred backdrop, the focus in it); Esc closed it and the focus went to the Kararlar button; not again for the same decision; not with a draft, then with an empty box');
      // 12. Get suggestions (Furkan, 2026-11-27; moved on 2026-12-03: "sağ panelde kararlar yazan kısmın altına taşımak
      // istiyorum pop-up içinde yer almasın"): the button is in the panel right under the Kararlar button (on screen and
      // the next Tab stop), also in a narrow window; a folded panel hides it; the Kararlar dialog has no such button. A
      // click asks Damon with a hidden note (no chat message), the panel waits with a loading line, Damon's subagent runs,
      // then the cards open their own Öneriler window by themselves (commit 2a39027b, 2026-12-09: "Öneriler: ayrı pencere +
      // otomatik açılma"; the demo's SUGGESTIONS, the approval one left out); one click sends
      // "Öneri: <title> — <text>" once as the user's message; the chat stays quiet (no reply card or chat row for the two
      // turns). SUGGEST_SHOTS=<folder> writes the pictures of this step (the first two at 1440 px: the panel, the dialog).
      const sgShot = async (name) => {
        if (!process.env.SUGGEST_SHOTS || index !== 0) return;
        const path = join(process.env.SUGGEST_SHOTS, `${name}.png`); await page.screenshot({ path }); console.log(`  ${path}`);
      };
      await page.setViewportSize({ width: 1440, height: 900 }); await pause(300);
      const sgBtn = stack.locator('[data-composer-plus-suggest]');
      await sgBtn.waitFor({ timeout: 5000 });
      assert.match(await sgBtn.innerText(), /Öneri getir/, 'the button in the panel');
      const under = () => stack.evaluate((el) => {
        const d = el.querySelector('button.cp-dc-open'); const s = el.querySelector('[data-composer-plus-suggest]'); const buttons = [...el.querySelectorAll('button')];
        const a = d.getBoundingClientRect(); const b = s.getBoundingClientRect();
        return { next: buttons.indexOf(s) === buttons.indexOf(d) + 1, section: d.closest('section') === s.closest('section'), below: b.top >= a.bottom - 1 && b.top - a.bottom < 8, left: Math.abs(a.left - b.left) < 2 };
      });
      assert.deepEqual(await under(), { next: true, section: true, below: true, left: true }, 'right under the Kararlar button');
      assert.ok((await stack.locator('.cp-sg-line').boundingBox()).height <= 1, 'the empty live line takes no room');
      await decide.focus(); await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute('data-composer-plus-suggest') === true), true, 'Tab: the next stop after the Kararlar button');
      await page.evaluate(() => document.activeElement?.blur?.()); // the picture without the focus ring
      await sgBtn.scrollIntoViewIfNeeded(); await page.mouse.move(5, 5); await pause(400); await sgShot('oneri-1-panel-1440');
      await decide.click(); await dlg.waitFor({ timeout: 10000 });
      assert.equal(await dlg.locator('[data-dc="suggest"]').count(), 0, 'no Get suggestions button in the dialog');
      assert.equal(await dlg.getByText('Öneri getir').count(), 0, 'the dialog does not say "Öneri getir"');
      await page.mouse.move(5, 5); await pause(400); await sgShot('oneri-2-pencere-1440');
      await page.keyboard.press('Escape'); await until(async () => (await dlg.count()) === 0, 'Esc closes it');
      // Narrow (above the chat, below 1000 px) and folded.
      await page.setViewportSize({ width: 900, height: 770 }); await pause(300);
      await sgBtn.scrollIntoViewIfNeeded();
      assert.equal(await sgBtn.isVisible(), true, '900 px: the button shows');
      assert.deepEqual([...await flatFaults(page), ...await topFaults(page, sessionId)], [], '900 px with the button: flat, no sideways scroll');
      assert.deepEqual(await under(), { next: true, section: true, below: true, left: true }, '900 px: still right under the Kararlar button');
      const head12 = stack.locator('.cp-td-head'); await head12.click();
      await until(async () => (await stack.getAttribute('data-open')) === 'false', 'folded');
      assert.equal(await sgBtn.count(), 0, 'a folded panel: no button');
      await head12.click(); await until(async () => (await stack.getAttribute('data-open')) === 'true', 'open again');
      await page.setViewportSize({ width: 1440, height: 900 }); await pause(300);
      const before12 = calls.length;
      // The loading line shows while Damon works (the demo's subagent ends at once, so hold the first model call a moment).
      model.hold = 2500;
      await sgBtn.click();
      const sgLoading = stack.locator('[data-suggest-state="loading"]');
      await until(async () => (await sgLoading.count()) === 1 && /Damon öneri hazırlıyor/.test(await sgLoading.innerText()), 'the loading line in the panel', 5000);
      assert.equal(await sgBtn.getAttribute('aria-busy'), 'true', 'the button shows that it runs');
      assert.match(await sgBtn.innerText(), /Öneriler/, 'while it runs the button opens the window (2026-12-15)');
      await sgBtn.scrollIntoViewIfNeeded(); await page.mouse.move(5, 5); await pause(300); await sgShot('oneri-3-yukleniyor');
      model.hold = 0;
      await until(async () => (await sgBtn.getAttribute('aria-busy')) === 'false', 'the cards came', 60000);
      assert.match(await sgBtn.innerText(), /Öneriler/, 'with cards the button opens the window; it never says "Yeni öneri getir"');
      assert.equal(await sgLoading.count(), 0, 'the loading line goes');
      assert.match(await stack.locator('[data-suggest-state="done"]').innerText(), /^Hazırlandı: /, 'the live line says that the cards came');
      const sgDlg = page.locator('dialog[data-composer-plus-suggestions]');
      await sgDlg.waitFor({ timeout: 10000 });
      assert.equal(await sgDlg.evaluate((d) => d.matches(':modal')), true, 'the cards open their own modal window by themselves');
      const sgCards = sgDlg.locator('button[data-suggestion]');
      await until(async () => (await sgCards.count()) === 3, 'the suggestion cards in their window (the approval card left out)', 10000);
      assert.match(await sgDlg.locator('[data-dc="suggest"]').innerText(), /Yeni öneri getir/, 'the window has its own "Yeni öneri getir" (2026-12-15)');
      assert.match(await sgCards.nth(0).innerText(), /acme-web[\s\S]*Deploy öncesi duman testi[\s\S]*Neden: [\s\S]*Kaynak: Hafıza: acme-web deploy notları/);
      assert.match(await sgCards.nth(2).innerText(), /doğrulanmadı/, 'the not verified tag');
      assert.equal(await sgDlg.getByText('Onaylıyorum: acme-web canlıya alınsın').count(), 0, 'an approval never shows as a card');
      // No `c.mine` here (review 3): the guard's "Task discipline:" note follows each user message, so `mine` is false
      // for a real chat message; the fake model's `newest` already leaves out the hidden note ("[Composer Plus →").
      assert.equal(calls.slice(before12).some((c) => /öneri getir|get suggestions/i.test(c.newest)), false, 'the click sent no chat message');
      await sgCards.nth(0).scrollIntoViewIfNeeded(); await page.mouse.move(5, 5); await pause(400); await sgShot('oneri-4-kartlar');
      const before12b = calls.length;
      await pause(500); await sgCards.nth(0).click(); await sgCards.nth(0).click({ timeout: 300 }).catch(() => {});
      const want12 = 'Öneri: Deploy öncesi duman testi — Deploy betiği canlıya geçmeden önce giriş sayfasını ve ödeme adımını açsın. Biri açılmazsa deploy dursun.';
      await until(() => calls.slice(before12b).some((c) => c.newest === want12), 'the model got the suggestion as the user\'s message');
      await pause(1200);
      assert.equal(calls.slice(before12b).filter((c) => c.newest === want12 && c.step === 0).length, 1, 'one message for one card');
      await until(async () => /✓ Gönderildi/.test(await sgCards.nth(0).innerText()), 'the card says sent');
      assert.equal(await sgCards.nth(0).getAttribute('aria-disabled'), 'true');
      await page.keyboard.press('Escape'); await until(async () => (await sgDlg.count()) === 0, 'Esc closes it');
      // The chat: the suggestion is the user's message; the two quiet turns of the request left no row.
      const chat = page.locator(`[data-conversation-session="${sessionId}"]`);
      await until(async () => (await chat.getByText(want12).count()) >= 1, 'the chat shows the suggestion as the user\'s message', 15000);
      await until(async () => (await chat.getByText('Bu öneriyi planlıyorum.').count()) >= 1, 'and the reply', 15000);
      // The request turns (the note, the subagent, the cards, [quiet]) left no visible row: between the message before the
      // click and the suggestion, nothing shows.
      const between = await page.evaluate(([id, before, after]) => {
        const rows = [...document.querySelectorAll(`[data-conversation-session="${id}"] [data-chat-node-key]`)].filter((r) => r.getBoundingClientRect().height > 0);
        const a = rows.findLastIndex((r) => r.textContent.includes(before)); const b = rows.findIndex((r) => r.textContent.includes(after));
        return a < 0 || b < 0 ? `not found (${a}, ${b})` : rows.slice(a + 1, b).map((r) => r.textContent.trim().slice(0, 80));
      }, [sessionId, `DEMO-DECISION-NEW ${NEW2}`, want12]);
      assert.deepEqual(between, [], 'the request turns left no visible chat row');
      await chat.getByText(want12).last().scrollIntoViewIfNeeded(); await page.mouse.move(5, 5); await pause(500); await sgShot('oneri-5-sohbette');
      note('12: Get suggestions: the button right under the Kararlar button (on screen, Tab order, 900 px; folded: gone), none in the dialog; a loading line in the panel while Damon works, the cards in their own window that opens by itself (the approval one left out, "doğrulanmadı" tag); one click sent "Öneri: … — …" once as the user\'s message; the request turns stayed quiet');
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
  // The Settings shot (SHOT=1): its own throwaway demo with the English UI and English made-up data (AGENTS.md rule 2),
  // on the last dsh given.
  if (process.env.SHOT) {
    const enModel = await fakeModel([], 'en');
    const where = await demoHome(enModel.address().port);
    let demo; let shotContext;
    try {
      demo = await startDemo(process.argv.at(-1), where, 3399);
      await seed(demo.url, { model: enModel });
      shotContext = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await shotContext.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); localStorage.setItem('dsh-composer-plus.assistant-chat-shown', '1'); });
      const shot = await shotContext.newPage(); await shot.goto(demo.url);
      for (const name of [/^Continue$/, /^Configure later$/]) { const b = shot.getByRole('button', { name }); if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) await b.click(); }
      await shot.keyboard.press('Escape'); await shot.locator('button[aria-label="Damon"]').click();
      // The optional setup and memory import cards are not part of this feature: hide each for the picture.
      for (let n = 0; n < 3; n++) { const hide = shot.getByRole('button', { name: 'Hide', exact: true }).first(); if (!(await hide.waitFor({ timeout: 3000 }).then(() => true, () => false))) break; await hide.click(); await pause(500); }
      await shot.locator('[data-composer-plus-todos] [data-composer-plus-approve="card"]').waitFor({ timeout: 20000 });
      await pause(1500); await shot.mouse.move(640, 790);
      const png = join(where.home, 'stack.png'); await shot.screenshot({ path: png });
      execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '960', '0', png, '-o', join(repo, 'assets/features/assistantTodos.webp')]);
      console.log('  SHOT: assets/features/assistantTodos.webp');
    } finally {
      await shotContext?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      enModel.close(); await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
