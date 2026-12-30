// Real-app check of the Damon canvas view (tuval, like the "Sonsuz tuval" HTML mockup) and the Damon reply cards
// (assistantReplyCards) on each dsh given (scripts/demo-card-stack.mjs: a throwaway DSH_HOME and HOME, a fake model on
// 127.0.0.1, made-up projects and items). Headless, with Chromium's sandbox. Never the user's dsh home.
// 1. Reply cards: the chat is hidden behind the cards by default (the message box stays where it was, usable); the
//    newest reply is a card with its title, its Senden line, a closed details section, options as text and controls in the decision center; the
//    card is New until a click; the Sohbeti göster row of the header's "…" menu shows the chat, the choice stays after a
//    reload, Sohbeti gizle hides it.
// 2. The canvas row of that menu opens the canvas: it covers the whole chat body; the chat, the message box and the panel are hidden;
//    the Damon hub in the middle, the panel's groups as islands around it (no two overlap, none covers the hub), a line to
//    each island, a still dashed line for each running task (no animation: an open canvas makes no style pass per frame);
//    the same cards as the panel; a minimap.
// 3. Pan (drag, Shift+wheel), zoom at the pointer (the wheel, + and −), the zoom levels (far: counts only; near: cards),
//    "Damon'a dön"; the view stays after a reload.
// 4. "Yalnız bana bekleyenler" hides the cards that do not wait for you.
// 5. A click on a card opens the side panel with its buttons; Esc closes the side panel first, then the canvas.
// 5b. The Kararlar button on the canvas opens the decision dialog; Esc closes only the dialog.
// 6. Keyboard: Tab reaches the Onay card; Enter opens its side panel; Onayla there sends the exact sentence once.
// 7. Esc and Back to the chat close the canvas: the scroll position and the draft are the same; the focus goes back to
//    the header's "…" button. No page errors.
// CANVAS_PORT=<first dsh port> defaults to 3500, one port per version.
// SHOTS=<folder> [TAG=<text>] [SCHEME=light|dark] writes (with -<TAG> before .png): composer-plus-<scheme> (the canvas at
// 100%, for test/browser-canvas-mockup.mjs PAIR=1), tuval-yan-panel-<scheme>, kartlar-sohbet-gizli-<scheme>,
// sohbet-acik-<scheme>, yanit-karti-<scheme>. SHOT=1 (with the English model, LANG=en) writes
// assets/features/assistantReplyCards.webp.
// PLUGIN=<folder>: another Composer Plus git checkout (for example `git worktree add --detach <dir> <commit>` or the main
// folder), to show a check red before a fix. demoHome refuses a copy without `.git` (it would send the usage count).
// PLAYWRIGHT=/path/to/playwright node test/browser-status-canvas.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APPROVAL, fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const plugin = process.env.PLUGIN ? resolve(process.env.PLUGIN) : repo;
statSync(join(plugin, 'client.js')); // a wrong PLUGIN fails here with its path
const SCHEME = process.env.SCHEME === 'dark' ? 'dark' : 'light'; const TAG = process.env.TAG ? `-${process.env.TAG}` : '';
const EN = process.env.LANG_UI === 'en';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const rect = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
/** The canvas: the view, the hub, the islands and the cards as rectangles on screen, the zoom text and level. */
const layout = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
  const view = document.querySelector('[data-composer-plus-todos][data-canvas] .cp-cv-view');
  const shown = (el) => getComputedStyle(el).display !== 'none' && el.offsetParent !== null;
  return { view: r(view), hub: r(view.querySelector('[data-cv-hub]')), islands: [...view.querySelectorAll('[data-cv-island]')].map((el) => ({ key: el.dataset.cvIsland, ...r(el) })),
    cards: [...view.querySelectorAll('.cp-cv-world [data-cv-key]')].filter(shown).map((el) => ({ key: el.dataset.cvKey, ...r(el) })), pct: document.querySelector('[data-cv-pct]').textContent,
    zoom: view.querySelector('.cp-cv-world').dataset.zoom, paths: view.querySelectorAll('.cp-cv-lines path').length, runs: view.querySelectorAll('.cp-cv-lines path.run').length };
});
const overlaps = (boxes) => {
  const out = [];
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) if (a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5) out.push(`${a.key} × ${b.key}`);
  return out;
};
const calls = [];
const model = await fakeModel(calls, EN ? 'en' : 'tr');
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port, { plugin });
    let demo; let context; let page; let passed = false; const errors = [];
    const note = (line) => console.log(`  ${line}`);
    const shot = async (name, opts = {}) => { if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `${name}-${SCHEME}${TAG}.png`), ...opts }); };
    try {
      demo = await startDemo(bin, where, Number(process.env.CANVAS_PORT || 3500) + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc } = await rpcOf(demo.url);
      context = await browser.newContext({ locale: EN ? 'en-US' : 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 820 }, colorScheme: SCHEME, ...(process.env.SHOT ? { deviceScaleFactor: 2 } : {}) });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      const openDamon = async () => { await page.locator('button[aria-label="Damon"]').click(); await page.locator('[data-composer-plus-todos]').waitFor({ timeout: 30000 }); };
      await openDamon();
      const stack = page.locator('[data-composer-plus-todos]');
      // The header's "…" menu (dsh's Menu, portaled out of the panel): its rows are found in the whole page.
      const menuBtn = page.locator(`#cp-td-${sessionId}-menu`);
      const menuRow = async (sel) => {
        await menuBtn.click(); const row = page.locator(`[role="menuitem"]${sel}`);
        await row.waitFor({ timeout: 5000 }); return row;
      };
      await stack.locator('[data-composer-plus-approve="card"]').waitFor({ timeout: 20000 });
      // The optional setup and memory import cards are not part of this check: hide them for the pictures.
      for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1500 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
      const feed = page.locator('[data-composer-plus-reply-feed]');
      const input = page.locator('[data-composer-input]');
      const scroller = page.locator(`[data-conversation-session="${sessionId}"] [data-conversation-scroll]`);
      // 1. Reply cards: the seed's answer is older than the first view (read); a new reply comes as a New card at the bottom.
      await feed.waitFor({ timeout: 20000 });
      const covered = await page.evaluate((id) => {
        const body = document.querySelector(`[data-conversation-session="${id}"][data-conversation-content]`);
        const scroll = body.querySelector('[data-conversation-scroll]'); const f = document.querySelector('[data-composer-plus-reply-feed]'); const box = document.querySelector('[data-composer-input]');
        const s = scroll.getBoundingClientRect(); const r = f.getBoundingClientRect(); const i = box.getBoundingClientRect(); const flow = body.querySelector('[data-chat-flow]');
        const seat = scroll.querySelector('[data-composer-seat]').getBoundingClientRect(); const hit = document.elementFromPoint(i.left + 20, i.top + i.height / 2);
        return { same: Math.abs(s.left - r.left) < 1 && Math.abs(s.top - r.top) < 1 && Math.abs(s.width - r.width) < 1 && Math.abs(seat.top - (r.top + r.height)) < 1,
          chatHidden: getComputedStyle(flow).visibility === 'hidden', inputShown: getComputedStyle(box).visibility === 'visible' && i.height > 0, inputBelow: i.top >= r.top + r.height - 1, inputHit: box.contains(hit) };
      }, sessionId);
      assert.deepEqual(covered, { same: true, chatHidden: true, inputShown: true, inputBelow: true, inputHit: true }, 'the cards cover the chat; the message box stays below them, usable');
      assert.equal(await feed.locator('[data-unread]').count(), 0, 'the replies before the first view are read');
      await rpc('session/prompt', { request: { requestId: `card-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-REPLY-CARD' }] } });
      const newCard = feed.locator('article.cp-rc').last();
      await until(async () => (await newCard.getAttribute('data-unread')) === '', 'the new unread reply', 30000);
      assert.equal(await newCard.locator('[data-composer-plus-approve], button[data-option]').count(), 0, 'no duplicate actions in the reply');
      assert.equal(await newCard.getAttribute('data-newest'), '', 'the newest unread card is last (time order)');
      const title = EN ? 'The login-fix branch is ready.' : 'Montaj testi dalı hazır.';
      assert.equal(await newCard.locator('h3').innerText(), title, 'the bold first line is the title');
      assert.match(await newCard.locator('[data-reply-for]').innerText(), EN ? /turn on the due-date field/ : /Gerekli Tarih alanını aç/, 'the Senden line');
      assert.equal(await newCard.locator('details').evaluate((d) => d.open), false, '[!DETAILS] stays closed');
      assert.equal(await newCard.locator('ol.cp-rc-opts li').count(), 2, 'both options stay readable');
      assert.equal(await newCard.locator('.cp-rc-new').count(), 1, 'the New label');
      assert.match(await feed.locator('[data-reply-unread]').innerText(), /1/, 'one unread');
      const shownPicks = await page.locator('[data-conversation-session] [data-composer-plus-option-picks] button').evaluateAll((els) => els.filter((e) => e.checkVisibility({ visibilityProperty: true })).length);
      assert.equal(shownPicks, 0, 'the chat is hidden: no duplicate option buttons');
      // The colors of the card's text read on its background (WCAG AA 4.5:1 for normal text).
      const contrast = await newCard.evaluate((el) => {
        const rgb = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); return m ? m[1].split(',').map(Number) : [0, 0, 0, 1]; };
        const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        let bg = el; while (bg && rgb(getComputedStyle(bg).backgroundColor)[3] === 0) bg = bg.parentElement;
        const back = lum(rgb(getComputedStyle(bg ?? document.body).backgroundColor));
        const ratio = (node) => { const l = lum(rgb(getComputedStyle(node).color)); return (Math.max(l, back) + 0.05) / (Math.min(l, back) + 0.05); };
        return Object.fromEntries([['title', 'h3'], ['for', '[data-reply-for]'], ['new', '.cp-rc-new'], ['time', '.cp-rc-top span:last-child'], ['option', '.cp-rc-opts li']].map(([k, q]) => [k, Math.round(ratio(el.querySelector(q)) * 10) / 10]));
      });
      for (const [k, v] of Object.entries(contrast)) assert.ok(v >= 4.5, `contrast ${k} ${v} ≥ 4.5 (${SCHEME})`);
      // No header button covers the list time (the chat toggle covered "Liste 12:32" in the two-row side header).
      const timeCovered = () => stack.evaluate((root) => {
        const t = root.querySelector('.cp-st-time'); if (t === null) return ['no list time']; const a = t.getBoundingClientRect();
        return [...root.querySelectorAll('.cp-st-top > button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; })
          .map((b) => b.getAttribute('aria-label') ?? b.textContent);
      });
      assert.deepEqual(await timeCovered(), [], 'no button covers the list time (chat hidden)');
      await shot('kartlar-sohbet-gizli');
      await newCard.screenshot({ path: process.env.SHOTS ? join(process.env.SHOTS, `yanit-karti-${SCHEME}${TAG}.png`) : join(where.home, 'card.png') });
      if (process.env.SHOT && EN && index === 0) {
        const png = join(where.home, 'reply.png'); await page.screenshot({ path: png, clip: await feed.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, width: Math.min(b.width, 900), height: Math.min(b.height, 620) }; }) });
        execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '1100', '0', png, '-o', join(repo, 'assets/features/assistantReplyCards.webp')]);
        note(`SHOT: assets/features/assistantReplyCards.webp ${statSync(join(repo, 'assets/features/assistantReplyCards.webp')).size} bytes`);
      }
      await newCard.locator('h3').click();
      await until(async () => (await newCard.getAttribute('data-unread')) === null, 'a click marks it read', 5000);
      assert.equal(await feed.locator('[data-reply-unread]').count(), 0, 'no unread');
      note(`1: the cards cover the chat (message box below); a new reply is a New card at the bottom with 2 options; contrast ${JSON.stringify(contrast)}; a click reads it`);
      // The toggle (a row of the header's "…" menu): show the chat (remembered after a reload), then hide it again.
      const toggle = page.locator('[role="menuitem"][data-composer-plus-chat-toggle]');
      await menuRow('[data-composer-plus-chat-toggle]');
      assert.equal(await toggle.getAttribute('data-composer-plus-chat-toggle'), 'show');
      await toggle.click();
      await until(async () => (await feed.count()) === 0, 'Sohbeti göster shows the chat', 5000);
      assert.equal(await scroller.evaluate((el) => getComputedStyle(el).visibility), 'visible', 'the chat shows');
      await menuRow('[data-composer-plus-chat-toggle]');
      assert.equal(await toggle.getAttribute('aria-label'), EN ? 'Hide the chat' : 'Sohbeti gizle', 'the row names the next action');
      await page.keyboard.press('Escape'); await until(async () => (await page.getByRole('menuitem').count()) === 0, 'Esc closes the menu', 5000);
      assert.deepEqual(await timeCovered(), [], 'no button covers the list time (chat shown)');
      await shot('sohbet-acik');
      await page.reload();
      if (!(await stack.waitFor({ timeout: 10000 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); await openDamon(); }
      await pause(1500);
      assert.equal(await feed.count(), 0, 'the chat stays shown after a reload');
      await (await menuRow('[data-composer-plus-chat-toggle="hide"]')).click();
      await feed.waitFor({ timeout: 10000 });
      note('1b: Sohbeti göster shows the chat, the choice stays after a reload; Sohbeti gizle hides it');
      // 2. Open the canvas.
      await (await menuRow('[data-composer-plus-canvas-open]')).click();
      const canvas = page.locator('[data-composer-plus-todos][data-canvas]');
      await canvas.waitFor({ timeout: 5000 });
      await page.waitForFunction(() => document.activeElement?.classList.contains('cp-cv-view'), null, { timeout: 3000 });
      const cover = await page.evaluate((id) => {
        const body = document.querySelector(`[data-conversation-session="${id}"][data-conversation-content]`); const cv = document.querySelector('[data-composer-plus-todos][data-canvas]');
        const b = body.getBoundingClientRect(); const c = cv.getBoundingClientRect();
        const input = body.querySelector('[data-composer-input]'); const hit = document.elementFromPoint(b.left + b.width / 2, b.bottom - 40);
        return { same: Math.abs(b.left - c.left) < 1 && Math.abs(b.top - c.top) < 1 && Math.abs(b.width - c.width) < 1 && Math.abs(b.height - c.height) < 1,
          inputHidden: getComputedStyle(input).visibility === 'hidden', hitInCanvas: cv.contains(hit), mark: body.getAttribute('data-composer-plus-canvas') };
      }, sessionId);
      assert.deepEqual(cover, { same: true, inputHidden: true, hitInCanvas: true, mark: 'open' }, 'the canvas covers the chat body; the chat and the message box are hidden');
      await pause(400);
      let l = await layout(page);
      assert.equal(l.pct, '100%', 'first open at readable zoom');
      const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
      assert.ok(Math.abs(mid(l.hub)[0] - mid(l.view)[0]) < 2 && Math.abs(mid(l.hub)[1] - mid(l.view)[1]) < 2, 'the hub in the middle');
      assert.deepEqual(l.islands.map((i) => i.key).sort(), ['bitti', 'kararlar', 'onay', 'senden', 'sorun', 'suruyor', 'updates'].sort(), 'the islands');
      assert.deepEqual(overlaps([...l.islands, { key: 'hub', ...l.hub }]), [], 'no two islands overlap, none covers the hub');
      // The demo's long tasks can end before this step (dsh's subagent life): the dashed lines match the running cards.
      const runCards = await canvas.locator('.cp-cv-world [data-cv-key][data-run]').count();
      assert.ok(l.paths >= l.islands.length, `a line to each island (${l.paths})`); assert.equal(l.runs, runCards, `a dashed line for each running task (${l.runs})`);
      // Each running-task line is dashed and still (Furkan, 2026-12-17: no cp-cv-flow; test/browser-idle-cpu.mjs canvas
      // budget): the real lines and one test line put into the canvas for a moment (the demo's tasks can end first). Still
      // = no animation of its own and the same dash offset 1 s later (an animation of a parent, SMIL or a script also
      // moves the dashes). A redraw of the lines in that second (a status read) removes them: then read again.
      const runLines = await canvas.locator('.cp-cv-lines').evaluate(async (svg) => {
        const read = (p) => { const s = getComputedStyle(p); return { dash: s.strokeDasharray, offset: s.strokeDashoffset, animation: s.animationName, running: p.getAnimations().length }; };
        for (let tries = 0; tries < 3; tries++) {
          const real = svg.querySelectorAll('path.run').length;
          const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); probe.setAttribute('class', 'run'); probe.setAttribute('d', 'M0 0L40 40'); svg.append(probe);
          try {
            const paths = [...svg.querySelectorAll('path.run')]; const first = paths.map(read);
            await new Promise((done) => setTimeout(done, 1000));
            if (paths.every((p) => p.isConnected)) return { real, lines: paths.map((p, i) => ({ ...first[i], later: read(p).offset })) };
          } finally { probe.remove(); }
        }
        return { real: -1, lines: [] };
      });
      assert.ok(runLines.real >= 0 && runLines.lines.length === runLines.real + 1 && runLines.lines.every((r) => r.dash !== 'none' && r.animation === 'none' && r.running === 0 && r.later === r.offset),
        `each running-task line is dashed, has no animation and its dashes do not move: ${JSON.stringify(runLines)}`);
      const left = l.islands.filter((i) => ['onay', 'senden', 'sorun'].includes(i.key)); const right = l.islands.filter((i) => ['suruyor', 'bitti', 'kararlar'].includes(i.key));
      assert.ok(left.every((i) => i.x + i.w < l.hub.x) && right.every((i) => i.x > l.hub.x + l.hub.w), 'your groups at the left, the work at the right');
      assert.ok(l.islands.find((i) => i.key === 'updates').y + l.islands.find((i) => i.key === 'updates').h < l.hub.y, 'the updates above the hub');
      assert.equal(await canvas.locator('[data-cv-minimap]').count(), 1, 'the minimap');
      assert.equal(await canvas.locator('[data-cv-key]').evaluateAll((els) => els.every((e) => e.tabIndex === 0 && e.getAttribute('aria-label'))), true, 'cards are focusable and named');
      assert.equal(await canvas.locator('[data-cv-key="onay"] [data-composer-plus-approve="card"]').count(), 1, 'the Onay card with Onayla');
      // A reply card on the canvas keeps its own title (primary color), not the panel's small gray h3 (review 4), in the
      // compact size of the islands (Furkan, 2026-12-23: one title filled an island); dsh's Markdown in its
      // body has the compact size too.
      const rcTitle = await canvas.locator('[data-cv-island="updates"] .cp-rc h3').first().evaluate((el) => ({ size: getComputedStyle(el).fontSize, color: getComputedStyle(el).color, primary: getComputedStyle(el.closest('.cp-rc')).color }));
      assert.deepEqual([rcTitle.size, rcTitle.color], ['13px', rcTitle.primary], `the reply card title on the canvas: ${JSON.stringify(rcTitle)}`);
      const compact = await canvas.locator('[data-cv-island]').evaluateAll((els) => {
        const px = (el) => parseFloat(getComputedStyle(el).fontSize); const all = (q) => els.flatMap((el) => [...el.querySelectorAll(q)]).map(px);
        return { head: all('.cp-cv-ih b'), card: all('.cp-cs-title'), body: all('.cp-rc-body p, .cp-rc-body li'), details: all('.cp-rc-details > div p, .cp-rc-details > div li') };
      });
      for (const [part, size] of [['head', 14], ['card', 13], ['body', 12], ['details', 12]]) assert.ok(compact[part].length > 0 && compact[part].every((n) => n === size), `compact text in the islands (${part}): ${JSON.stringify(compact)}`);
      // A line and a fenced code block in a reply body have the compact space too (dsh's own: 32px and 16px).
      const gaps = await canvas.locator('[data-cv-island="updates"] .cp-rc-body > *').first().evaluate((root) => {
        const parts = ['<hr>', '<div class="X_fenceSeat"><div class="md-code-block"><pre><code>kod</code></pre></div></div>', '<p>son</p>'].map((html) => { const box = document.createElement('template'); box.innerHTML = html; return box.content.firstChild; });
        root.append(...parts);
        const out = parts.slice(0, 2).map((el) => [getComputedStyle(el).marginTop, getComputedStyle(el).marginBottom]);
        for (const el of parts) el.remove(); return out;
      });
      assert.deepEqual(gaps, [['4px', '4px'], ['4px', '4px']], 'a line and a code block in a reply card on the canvas');
      // The panel's element rules (li, ul, h3, code) leave the Markdown of a reply card alone (review 5): a list, a heading
      // and a code block put into a card on the canvas for a moment keep dsh's look.
      const md = await canvas.locator('[data-cv-island="updates"] .cp-rc').first().evaluate((card) => {
        const box = document.createElement('div'); box.innerHTML = '<ol><li>Bir <b>iki</b></li></ol><ul><li>üç</li></ul><h3>Başlık</h3><pre><code>kod</code></pre>'; card.append(box);
        const cs = (q) => getComputedStyle(box.querySelector(q));
        const out = { ol: cs('ol li').display, ul: cs('ul').listStyleType, h3: cs('h3').fontSize, code: cs('code').fontSize, border: cs('ul li').borderTopStyle };
        box.remove(); return out;
      });
      assert.deepEqual([md.ol, md.ul, md.border], ['list-item', 'disc', 'none'], `a list in a reply card on the canvas: ${JSON.stringify(md)}`);
      assert.ok(parseFloat(md.h3) > 12 && parseFloat(md.code) > 11, `a heading and code in a reply card on the canvas: ${JSON.stringify(md)}`);
      await shot('composer-plus');
      note(`2: the canvas covers the chat body; hub in the middle at ${l.pct}; ${l.islands.length} islands, no overlap; ${l.paths} lines (${runLines.real} dashed, still: ${runLines.lines[0].dash}, offset ${runLines.lines[0].offset} after 1 s); minimap`);
      // 2b. Home keeps the hub centered at 100% at each width (test/browser-canvas-fit.mjs: every island is in view there).
      for (const width of [1280, 1440, 1920, 1360]) {
        await page.setViewportSize({ width, height: 820 }); await pause(300);
        await canvas.locator('[data-cv-home]').click(); await pause(300);
        l = await layout(page);
        assert.equal(l.pct, '100%', `${width}px: readable home zoom`);
        assert.ok(mid(l.hub).every((v, i) => Math.abs(v - mid(l.view)[i]) < 2), 'home centers the hub');
      }
      // 2c. A Details section that opens in Updates makes the island higher at once (not only at the next draw of the panel),
      // when there is free height above the hub.
      await page.setViewportSize({ width: 1360, height: 1700 }); await pause(500);
      const upd = canvas.locator('[data-cv-island="updates"]'); const high = () => upd.evaluate((el) => ({ h: el.offsetHeight, hidden: el.scrollHeight - el.clientHeight }));
      const shut = await high(); const fold = upd.locator('.cp-rc-details > summary').last();
      await fold.click(); await pause(300); const opened = await high();
      assert.ok(shut.hidden <= 1 && opened.h > shut.h + 10 && opened.hidden <= 1, `Updates grows with its Details: ${JSON.stringify({ shut, opened })}`);
      await fold.click(); await pause(300); assert.ok(Math.abs((await high()).h - shut.h) <= 1, 'and gets low again');
      await page.setViewportSize({ width: 1360, height: 820 }); await pause(300); await canvas.locator('[data-cv-home]').click(); await pause(300);
      l = await layout(page);
      note(`2c: a Details section opens in Updates: ${shut.h} → ${opened.h} px at once`);
      // 3. Pan, zoom, levels, home.
      const free = await page.evaluate(() => { const view = document.querySelector('.cp-cv-view').getBoundingClientRect();
        for (let y = view.top + 20; y < view.bottom - 150; y += 15) for (let x = view.left + 60; x < view.right - 200; x += 15) { const el = document.elementFromPoint(x, y); if (el?.classList.contains('cp-cv-view') || el?.classList.contains('cp-cv-world')) return { x, y }; }
        return null; });
      assert.ok(free, 'an empty point of the canvas');
      await page.mouse.move(free.x, free.y); await page.mouse.down(); await page.mouse.move(free.x - 120, free.y - 60, { steps: 6 }); await page.mouse.up();
      let l2 = await layout(page);
      assert.ok(Math.abs(l2.hub.x - (l.hub.x - 120)) < 2 && Math.abs(l2.hub.y - (l.hub.y - 60)) < 2, 'the drag moved the canvas');
      await page.mouse.move(l2.view.x + l2.view.w / 2, l2.view.y + l2.view.h / 2);
      await page.mouse.wheel(100, 0); await pause(200);
      const l2b = await layout(page); assert.ok(Math.abs(l2b.hub.x - (l2.hub.x - 100)) < 2 && l2b.pct === l2.pct, `a sideways wheel moves the canvas (${l2.hub.x} → ${l2b.hub.x}, ${l2b.pct})`);
      await page.keyboard.down('Shift'); await page.mouse.wheel(0, 100); await page.keyboard.up('Shift'); await pause(200);
      const l3 = await layout(page); assert.ok(Math.abs(l3.hub.x - l2b.hub.x) > 20 && Math.abs(l3.hub.y - l2b.hub.y) < 2 && l3.pct === l2b.pct, `Shift+wheel moves the canvas sideways (${l2b.hub.x} → ${l3.hub.x}, ${l3.pct})`);
      await page.mouse.move(...mid(l3.hub));
      await page.mouse.wheel(0, 300); await pause(200);
      const l4 = await layout(page); assert.ok(parseInt(l4.pct, 10) < parseInt(l3.pct, 10), `the wheel zooms out (${l3.pct} → ${l4.pct})`);
      assert.equal(l4.zoom, 'near');
      for (let n = 0; n < 4; n++) await canvas.locator('[data-cv-zoom="out"]').click();
      l = await layout(page); assert.equal(l.zoom, 'far', `far at ${l.pct}`); assert.equal(l.cards.length, 0, 'far: no cards, only the counts');
      assert.ok(await canvas.locator('[data-cv-island="onay"] [data-cv-count]').isVisible(), 'far: the island count');
      await canvas.locator('[data-cv-home]').click(); await pause(200);
      l = await layout(page); assert.equal(l.pct, '100%'); assert.equal(l.zoom, 'close'); assert.ok(l.cards.length > 0, 'home shows full cards');
      assert.ok(Math.abs(mid(l.hub)[0] - mid(l.view)[0]) < 2, "Damon'a dön: the hub in the middle");
      await canvas.locator('[data-cv-zoom="in"]').click(); await canvas.locator('[data-cv-zoom="in"]').click(); await pause(300);
      const closePct = (await layout(page)).pct;
      assert.equal((await layout(page)).zoom, 'close', `close at ${closePct}`);
      await page.reload();
      if (!(await stack.waitFor({ timeout: 10000 }).then(() => true, () => false))) { await page.keyboard.press('Escape'); await openDamon(); }
      assert.equal(await canvas.count(), 0, 'a reload shows the chat');
      await (await menuRow('[data-composer-plus-canvas-open]')).click(); await canvas.waitFor({ timeout: 5000 }); await pause(400);
      assert.equal((await layout(page)).pct, closePct, 'the view stays after a reload');
      await canvas.locator('[data-cv-home]').click(); await pause(200);
      note('3: drag and Shift+wheel move; the wheel and −/+ zoom at the pointer; far shows counts only; home; the view stays after a reload');
      // 4. Only what waits for you.
      await canvas.locator('[data-cv-only]').click(); await pause(200);
      l = await layout(page);
      assert.ok(l.cards.length > 0 && l.cards.every((c) => /^(onay|karar|senden\|)/.test(c.key)), `only the waiting cards: ${l.cards.map((c) => c.key).join(', ')}`);
      // An island without one is dimmed by a dashed border and the secondary text color, not by opacity (AA, review 3).
      const dim = await canvas.locator('[data-cv-island="bitti"]').evaluate((el) => ({ border: getComputedStyle(el).borderTopStyle, opacity: getComputedStyle(el).opacity,
        title: getComputedStyle(el.querySelector('.cp-cv-ih')).color, secondary: getComputedStyle(document.querySelector('[data-cv-island="onay"] .cp-cv-ih span')).color }));
      assert.deepEqual([dim.border, dim.opacity, dim.title], ['dashed', '1', dim.secondary], `an island without one is dimmed: ${JSON.stringify(dim)}`);
      // At far zoom (counts only) its count is dimmed too.
      for (let n = 0; n < 4; n++) await canvas.locator('[data-cv-zoom="out"]').click();
      const far = await canvas.locator('[data-cv-island="bitti"] [data-cv-count]').evaluate((el) => getComputedStyle(el).color);
      assert.equal(far, dim.secondary, 'far: the count of a dimmed island is dimmed');
      await canvas.locator('[data-cv-home]').click(); await pause(200);
      await canvas.locator('[data-cv-only]').click(); await pause(200);
      note(`4: Yalnız bana bekleyenler: ${l.cards.length} cards`);
      // 5. The side panel: a click on a For you card; Esc closes it first, the focus goes back to the card.
      const senden = canvas.locator('[data-cv-key^="senden|"]').first(); const sendenKey = await senden.getAttribute('data-cv-key');
      await senden.focus();
      await senden.locator('.cp-cs-title').first().click();
      const side = canvas.locator('[data-cv-side]');
      await side.waitFor({ timeout: 3000 });
      assert.equal(await side.getAttribute('data-cv-side'), sendenKey, 'the side panel shows the card');
      assert.equal(await side.locator('[data-act="main"]').count(), 1, 'with its own buttons');
      assert.ok(await page.evaluate(() => document.activeElement?.closest('[data-cv-side]') !== null), 'the focus in the side panel');
      const sideHead = await side.locator('h3').first().innerText(); const group = await canvas.locator('[data-cv-island="senden"] .cp-cv-ih b').innerText();
      assert.equal(sideHead.split(group).length - 1, 1, `the side panel heading names the group once: ${sideHead}`);
      await shot('tuval-yan-panel');
      await page.keyboard.press('Escape');
      await until(async () => (await side.count()) === 0, 'Esc closes the side panel', 3000);
      assert.equal(await canvas.count(), 1, 'the canvas stays open');
      await until(() => page.evaluate((k) => document.activeElement?.getAttribute('data-cv-key') === k, sendenKey), 'the focus back on the card', 3000);
      note('5: a card click opens the side panel with its buttons; Esc closes only the side panel; the focus is back on the card');
      // 5b. The Kararlar button on the canvas: the decision dialog; Esc closes only the dialog.
      const decideBtn = canvas.locator('[data-cv-island="kararlar"] button.cp-dc-open');
      // The island's title by keyboard (as a keyboard user does it): the focus pans it into view, Enter
      // zooms to the island.
      await canvas.locator('[data-cv-key="onay"]').focus(); await page.keyboard.press('Shift+Tab'); await pause(100);
      await canvas.locator('[data-cv-island="kararlar"] .cp-cv-ih').evaluate((b) => b.focus()); await page.keyboard.press('Enter'); await pause(300);
      const k = await layout(page); const isl = k.islands.find((i) => i.key === 'kararlar');
      assert.ok(Math.abs(isl.x + isl.w / 2 - (k.view.x + k.view.w / 2)) < 2, `the title zooms to the island (${k.pct})`);
      await decideBtn.click();
      const dialog = page.locator('dialog[data-composer-plus-decide][open]');
      await dialog.waitFor({ timeout: 5000 });
      assert.equal(await dialog.evaluate((d) => d.matches(':modal')), true, 'a modal dialog over the canvas');
      await dialog.locator('button[data-option]').first().waitFor({ timeout: 5000 });
      assert.equal(await dialog.locator('button[data-option]').count(), 2, 'both options in the decision center');
      assert.equal(await dialog.locator('button[data-option][data-recommended]').count(), 1);
      await page.keyboard.press('Escape');
      await until(async () => (await dialog.count()) === 0, 'Esc closes the dialog', 5000);
      await pause(300);
      assert.equal(await canvas.count(), 1, 'the canvas stays open');
      note('5b: Kararlar on the canvas opens the modal decision dialog; Esc closes only the dialog');
      // 6. Keyboard: Tab reaches the Onay card; Enter opens it; Onayla in the side panel sends the sentence once.
      await canvas.locator('.cp-cv-view').focus();
      let reached = false;
      for (let n = 0; n < 60 && !reached; n++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => document.activeElement?.getAttribute('data-cv-key') === 'onay'); }
      assert.ok(reached, 'Tab reaches the Onay card');
      await page.keyboard.press('Enter');
      await side.waitFor({ timeout: 3000 });
      const sideApprove = side.locator('[data-composer-plus-approve="card"]');
      assert.equal(await sideApprove.count(), 1, 'Onayla in the side panel');
      const sent = calls.length;
      await sideApprove.focus(); await page.keyboard.press('Enter');
      await until(() => calls.slice(sent).some((c) => c.newest === (EN ? 'Approve: merge the login-fix branch of acme-web into main and run the build script on the test server.' : APPROVAL)), 'the model got the sentence');
      await pause(1500);
      assert.equal(calls.slice(sent).filter((c) => c.newest === (EN ? 'Approve: merge the login-fix branch of acme-web into main and run the build script on the test server.' : APPROVAL) && c.step === 0).length, 1, 'one message');
      // The sentence is sent: the Onay card shows only with its button (main 0c6e3ae5), so it leaves; its side panel closes
      // and the focus goes to the canvas.
      await until(async () => (await side.count()) === 0, 'the side panel of the sent approval closes', 5000);
      await until(() => page.evaluate(() => document.activeElement?.classList.contains('cp-cv-view') === true), 'the focus on the canvas', 3000);
      note('6: Tab reaches the Onay card, Enter opens it in the side panel, Onayla there sent the exact sentence once; the card left, its side panel closed, the focus on the canvas');
      // 6b. Fill Updates with real unread cards, then reach the last one inside the island.
      const updates = canvas.locator('[data-cv-island="updates"]');
      for (let n = 1; n <= 7; n++) {
        await rpc('session/prompt', { request: { requestId: `tall-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: `DEMO-REPLY ${n}` }] } });
        await updates.getByText(new RegExp(`^(Update|Güncelleme) ${n}:`)).first().waitFor({ timeout: 30000 });
      }
      await updates.locator('.cp-cv-ih').press('Enter'); await pause(300);
      assert.ok(await canvas.locator('[data-cv-island]').evaluateAll((els) => els.every((el) => el.offsetHeight <= el.closest('.cp-cv-view').clientHeight - 24)), 'no island is higher than the canvas');
      const cards = updates.locator('[data-cv-key]');
      assert.ok(await cards.count() >= 7, 'no unread cards dropped');
      assert.ok(await updates.evaluate((el) => el.tabIndex === 0 && el.matches('[role="region"][aria-label]') && el.scrollHeight > el.clientHeight), 'named, focusable scroll region');
      await updates.focus();
      await page.keyboard.press('PageDown');
      await until(() => updates.evaluate((el) => el.scrollTop > 0), 'keyboard scrolls Updates', 3000);
      await pause(300);
      await updates.evaluate((el) => { el.scrollTop = 0; });
      assert.equal(await updates.evaluate((el) => el.scrollTop), 0);
      const beforeScroll = await layout(page);
      await updates.hover(); await page.mouse.wheel(0, 180);
      await until(() => updates.evaluate((el) => el.scrollTop > 0), 'wheel scrolls inside Updates', 3000);
      const afterScroll = await layout(page);
      assert.deepEqual([afterScroll.hub, afterScroll.pct], [beforeScroll.hub, beforeScroll.pct], 'internal scroll leaves pan and zoom alone');
      await cards.first().focus();
      const last = cards.last();
      for (let n = 0; n < 60 && !(await last.evaluate((el) => el === document.activeElement)); n++) await page.keyboard.press('Tab');
      assert.ok(await last.evaluate((el) => {
        const r = el.getBoundingClientRect(); const box = el.closest('[data-cv-island]').getBoundingClientRect();
        return el === document.activeElement && r.top < box.bottom && r.bottom > box.top;
      }), 'Tab reveals the last card');
      const lastKey = await last.getAttribute('data-cv-key');
      await page.keyboard.press('Enter'); await side.waitFor({ timeout: 3000 });
      assert.equal(await side.getAttribute('data-cv-side'), lastKey);
      await page.keyboard.press('Escape'); await side.waitFor({ state: 'hidden' });
      // 7. Esc and Back to the chat; the chat comes back as it was.
      await page.keyboard.press('Escape');
      await until(async () => (await canvas.count()) === 0, 'Esc closes the canvas');
      await until(() => page.evaluate((id) => document.activeElement?.id === `cp-td-${id}-menu`, sessionId), 'the focus goes back to the header\'s "…" button', 3000);
      // The scroll position and the draft: shown chat, a low window, a draft.
      await (await menuRow('[data-composer-plus-chat-toggle="show"]')).click(); await until(async () => (await feed.count()) === 0, 'the chat shows', 5000);
      await page.setViewportSize({ width: 1360, height: 560 }); await pause(300);
      await input.click(); await page.keyboard.type('taslak kalsın', { delay: 5 });
      await until(async () => (await input.innerText()).includes('taslak kalsın'), 'the draft');
      await scroller.evaluate((el) => { el.scrollTop = Math.floor((el.scrollHeight - el.clientHeight) / 3); }); await pause(300);
      const scroll2 = await scroller.evaluate((el) => el.scrollTop);
      assert.ok(scroll2 > 0, `the chat scrolls (${scroll2})`);
      await (await menuRow('[data-composer-plus-canvas-open]')).click(); await canvas.waitFor({ timeout: 5000 }); await pause(300);
      await canvas.locator('[data-composer-plus-canvas-close]').click();
      await until(async () => (await canvas.count()) === 0, 'Back to the chat closes it');
      await pause(300);
      assert.equal(await scroller.evaluate((el) => el.scrollTop), scroll2, 'the scroll position is the same');
      assert.match(await input.innerText(), /taslak kalsın/, 'the draft is the same');
      await page.setViewportSize({ width: 1360, height: 820 }); await pause(300);
      assert.equal(await stack.getAttribute('data-place'), 'side', 'the panel is back');
      note(`7: Esc and Back to the chat close it; scroll ${scroll2} and the draft stay; the focus goes back to the button`);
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
