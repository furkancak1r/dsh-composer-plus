// Real-app check of the size of the Damon canvas (Furkan, 2026-12-30: "tuvaldeki yazılar çok büyük composer plus sığsın
// adam akıllı"). At 1100x700, 1292x811 and 1728x1000, with dsh's sidebar open and closed, with no items, with the demo's
// items and with 60 items in a card, light and dark, Turkish and English:
// 1. All islands, the Damon circle, the zoom buttons and the minimap are inside the canvas at the opening, after a change
//    of the window or of the sidebar, and after "Damon'a dön". A zoom that an older version saved is not used.
// 2. The free space between two of them is at least 12 px on the screen.
// 3. The text of the cards is 12–13 px on the screen, no text is smaller than 11 px, no title is larger than 15 px.
// 4. The lower edge of an island cuts no line of text, and the scroll in the island reaches its last card.
// 5. Islands with many cards use the height of the canvas; an island without a card stays low.
// 6. The pointer on a card moves no island out of its place.
// 7. The project list under the circle (the summary island) fits too. A zoom that the user chooses comes back when the canvas
//    opens again; after "Damon'a dön" the canvas opens at 100% again, also in a window of another size.
// 8. A Problem title has its "Full text" link only while it is cut, also right after a change of the window.
// 9. The keyboard focus moves the circle only when its target is not in view (behind the side panel), and that move is not
//    a view that the user chose. Another active "For you" card (its button row opens) leaves no cut line.
// The check lists every fault, then it fails. PLUGIN=<another git checkout> runs it on that copy, to show it red.
// SHOTS=<folder> [TAG=<text>] writes the canvas at 1292x811: <folder>/tuval-<data>-<light|dark>[-<TAG>].png.
// CANVAS_PORT=<first dsh port> defaults to 3560, one port per version.
// A throwaway demo (scripts/demo-card-stack.mjs), headless, with Chromium's sandbox. Never the user's dsh home.
// PLAYWRIGHT=/path/to/playwright node test/browser-canvas-fit.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeModel, demoHome, startDemo, seed } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const plugin = process.env.PLUGIN ? resolve(process.env.PLUGIN) : fileURLToPath(new URL('..', import.meta.url));
statSync(join(plugin, 'client.js')); // a wrong PLUGIN fails here with its path
const TAG = process.env.TAG ? `-${process.env.TAG}` : '';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = [[1100, 700], [1292, 811], [1728, 1000]];
const CASES = [{ data: 'demo', lang: 'tr', scheme: 'light' }, { data: 'demo', lang: 'en', scheme: 'dark' }, { data: 'none', lang: 'en', scheme: 'light' },
  { data: 'many', lang: 'tr', scheme: 'dark' }, { data: 'many', lang: 'en', scheme: 'light' }];
/** The Host's answer with no items, or with 60 cards in Senden and in Bugün bitti, some of them with long titles. */
function change(json, data) {
  if (data === 'demo' || !Array.isArray(json.items)) return json;
  if (data === 'none') return { ...json, items: [], tasks: [] };
  const now = Date.now(); const day = new Date(now).setHours(0, 0, 0, 0);
  const title = (n) => `${n + 1}. ${n % 3 === 0 ? 'Test sunucusunda Gerekli Tarih alanını aç, raporu yeniden al ve sonucu depo ekibiyle birlikte kontrol et' : 'Haftalık stok raporu'}`;
  const items = Array.from({ length: 60 }, (_, n) => ({ id: `fit-item-${n}`, text: `Senden: ${title(n)}`, owner: 'user', critical: true, created: now - n * 60000 }));
  const tasks = Array.from({ length: 78 }, (_, n) => ({ id: `fit-task-${n}`, title: `Görev ${title(n)}`, state: n < 60 ? 'done' : n < 72 ? 'running' : 'failed', started: Math.max(day, now - 7200000), ...(n < 60 || n >= 72 ? { ended: Math.max(day, now - n * 1000) } : {}) }));
  return { ...json, items, tasks };
}
/** The canvas on the screen: the boxes of the view, the islands, the circle and the tools, and the text in the islands. */
const measure = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
  const view = document.querySelector('[data-composer-plus-todos][data-canvas] .cp-cv-view'); const k = parseInt(document.querySelector('[data-cv-pct]').textContent, 10) / 100;
  const islands = [...view.querySelectorAll('[data-cv-island]')].map((el) => {
    const box = r(el); const end = box.y + box.h; const range = document.createRange(); const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const texts = []; const cut = [];
    for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
      const p = n.parentElement; if (n.data.trim() === '' || !p.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const clip = p.closest('.cp-cs-tl')?.getBoundingClientRect().bottom ?? Infinity; range.selectNodeContents(n);
      const lines = [...range.getClientRects()].filter((l) => l.width > 1 && l.height > 1 && l.top < clip - 1); if (lines.length === 0) continue;
      const kind = p.closest('.cp-cs-title, .cp-cv-ih b, .cp-rc-q, .cp-rc h3') ? 'title' : p.closest('.cp-cs-main > .cp-st-sub, .cp-rc-body, .cp-cs-sentence') && !p.closest('button, .cp-cs-label, .cp-cs-tag, .cp-rc-tag, code') ? 'body' : 'label';
      texts.push({ kind, size: Math.round(parseFloat(getComputedStyle(p).fontSize) * k * 10) / 10, text: n.data.trim().slice(0, 30) });
      if (lines.some((l) => l.top < end - 2 && l.bottom > end + 1)) cut.push(n.data.trim().slice(0, 40));
    }
    return { key: el.dataset.cvIsland, ...box, cards: el.querySelectorAll('[data-cv-key]').length, scrolls: el.scrollHeight > el.clientHeight + 2, texts, cut };
  });
  const tools = [...view.querySelectorAll('.cp-cv-zm, .cp-cv-mm')].map((el) => ({ key: el.matches('.cp-cv-mm') ? 'minimap' : 'zoom', ...r(el) }));
  const links = [...view.querySelectorAll('[data-cv-island="sorun"] [data-cv-key]')].filter((c) => { const t = c.querySelector('.cp-cs-tl'); return t !== null && (t.scrollHeight > t.clientHeight + 1) !== (c.querySelector('.cp-cs-fold') !== null); }).length;
  return { k, view: r(view), islands, hub: { key: 'hub', ...r(view.querySelector('[data-cv-hub]')) }, tools, links };
});
/** The free space between two boxes (0: they touch or overlap). The circle counts as a circle, not as its square. */
const gap = (a, b) => {
  if (a.key === 'hub') return gap(b, a);
  const cx = b.x + b.w / 2; const cy = b.y + b.h / 2;
  if (b.key === 'hub') return Math.max(0, Math.hypot(Math.max(a.x - cx, 0, cx - a.x - a.w), Math.max(a.y - cy, 0, cy - a.y - a.h)) - b.w / 2);
  return Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));
};
function faults(m) {
  const out = []; const boxes = [...m.islands, m.hub, ...m.tools]; const px = (n) => Math.round(n * 10) / 10;
  if (m.k !== 1) out.push(`the zoom is ${Math.round(m.k * 100)}%`);
  if (m.links > 0) out.push(`${m.links} Problem titles have a wrong "Full text" link`);
  for (const b of boxes) if (b.x < m.view.x - 0.5 || b.y < m.view.y - 0.5 || b.x + b.w > m.view.x + m.view.w + 0.5 || b.y + b.h > m.view.y + m.view.h + 0.5) out.push(`${b.key} is not inside the canvas`);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) if (!(m.tools.includes(a) && m.tools.includes(b)) && gap(a, b) < 11.5) out.push(`${a.key} and ${b.key}: ${px(gap(a, b))} px between them`);
  for (const i of m.islands) {
    const limits = { title: [12, 15], body: [12, 13], label: [11, 15] };
    const wrong = [...new Set(i.texts.filter((x) => x.size < limits[x.kind][0] || x.size > limits[x.kind][1]).map((x) => `${x.kind} ${x.size} px (${x.text})`))];
    if (wrong.length > 0) out.push(`${i.key}: ${wrong.slice(0, 3).join(', ')}`);
    if (i.cut.length > 0) out.push(`${i.key} cuts the line "${i.cut[0]}"`);
    if (i.cards === 0 && i.key !== 'kararlar' && i.key !== 'ozet' && i.h > 130) out.push(`${i.key} has no card and is ${px(i.h)} px high`);
  }
  return out;
}
const model = await fakeModel([]);
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version; console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port, { plugin }); let demo; let passed = false; const found = []; const errors = [];
    try {
      demo = await startDemo(bin, where, Number(process.env.CANVAS_PORT || 3560) + index);
      const { sessionId } = await seed(demo.url, { model });
      for (const { data, lang, scheme } of CASES) {
        const name = `${data}, ${lang}, ${scheme}`;
        const context = await browser.newContext({ locale: lang === 'en' ? 'en-US' : 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1292, height: 811 }, colorScheme: scheme, serviceWorkers: 'block' });
        try {
          // The view that the old design saved (113%), as in the user's report.
          await context.addInitScript(() => {
            localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}');
            if (localStorage.getItem('dsh-composer-plus.status-canvas') === null) localStorage.setItem('dsh-composer-plus.status-canvas', '{"v":2,"view":{"x":420,"y":330,"k":1.13}}');
          });
          await context.route((u) => u.pathname === '/api/composer-plus.assistant-todos' && !u.searchParams.has('project'), async (route) => {
            if (route.request().method() !== 'GET') { await route.fallback(); return; }
            const response = await route.fetch(); await route.fulfill({ response, json: change(await response.json(), data) });
          });
          const page = await context.newPage(); page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
          await page.goto(demo.url);
          for (const label of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
            const b = page.getByRole('button', { name: label });
            if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
          }
          await page.keyboard.press('Escape'); await page.locator('button[aria-label="Damon"]').click();
          await page.locator('[data-composer-plus-todos]').waitFor({ timeout: 30000 }); await pause(1000);
          await page.locator(`#cp-td-${sessionId}-menu`).click(); await page.locator('[role="menuitem"][data-composer-plus-canvas-open]').click();
          const canvas = page.locator('[data-composer-plus-todos][data-canvas]'); await canvas.waitFor({ timeout: 5000 });
          await page.mouse.move(2, 2); await pause(700);
          const check = async (place) => {
            const m = await measure(page); const list = faults(m); found.push(...list.map((f) => `${name}, ${place}: ${f}`));
            const sizes = (kind) => { const all = m.islands.flatMap((i) => i.texts.filter((x) => x.kind === kind).map((x) => x.size)); return all.length === 0 ? '-' : `${Math.min(...all)}–${Math.max(...all)}`; };
            const all = [...m.islands, m.hub]; const least = Math.min(...all.flatMap((a, i) => all.slice(i + 1).map((b) => gap(a, b))));
            console.log(`  ${name}, ${place}: canvas ${Math.round(m.view.w)}x${Math.round(m.view.h)}, ${Math.round(m.k * 100)}%, title ${sizes('title')} px, body ${sizes('body')} px, label ${sizes('label')} px, least gap ${least.toFixed(1)} px, ${list.length} faults`);
            return m;
          };
          await check('opening 1292x811');
          if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `tuval-${data}-${lang}-${scheme}${TAG}.png`) });
          // dsh 0.2.1 has no mark on this button, only its label.
          const toggle = page.locator(['[data-sidebar-toggle]', '[data-sidebar-opener]', ...['Open sidebar', 'Collapse sidebar', 'Kenar çubuğunu aç', 'Kenar çubuğunu daralt'].map((s) => `[aria-label="${s}"]`)].map((s) => `button${s}:visible`).join(', ')).first();
          for (const [width, height] of SIZES) {
            await page.setViewportSize({ width, height }); await pause(500);
            for (const side of ['sidebar', 'sidebar changed']) {
              if (side !== 'sidebar') { await toggle.click(); await page.mouse.move(2, 2); await pause(700); }
              await check(`${width}x${height}, ${side}, before home`);
              await canvas.locator('[data-cv-home]').click(); await page.mouse.move(2, 2); await pause(300);
              const m = await check(`${width}x${height}, ${side}, home`);
              if (data === 'demo') {
                const projects = page.locator(`#cp-td-${sessionId}-projects`); await projects.click(); await page.mouse.move(2, 2); await pause(500);
                const p = await check(`${width}x${height}, ${side}, projects`); if (!p.islands.some((i) => i.key === 'ozet')) found.push(`${name}, ${width}x${height}: no summary island`);
                await projects.click(); await pause(300);
              }
              if (data === 'many') {
                for (const key of ['senden', 'bitti']) {
                  const i = m.islands.find((x) => x.key === key); if (i.h < m.view.h * 0.25) found.push(`${name}, ${width}x${height}: ${key} uses only ${Math.round(i.h)} px of ${Math.round(m.view.h)} px`);
                }
                const last = await canvas.locator('[data-cv-island="senden"]').evaluate((el) => { el.scrollTop = el.scrollHeight; const card = [...el.querySelectorAll('[data-cv-key]')].at(-1).getBoundingClientRect(); const box = el.getBoundingClientRect(); el.scrollTop = 0; return card.top >= box.top && card.bottom <= box.bottom; });
                if (!last) found.push(`${name}, ${width}x${height}: the scroll does not reach the last card`);
              }
            }
            await toggle.click(); await pause(500);
          }
          // The pointer on each card opens its button row: no island moves or overlaps another one.
          await page.setViewportSize({ width: 1292, height: 811 }); await pause(500); await canvas.locator('[data-cv-home]').click(); await page.mouse.move(2, 2); await pause(300);
          const before = (await measure(page)).islands;
          for (const key of ['senden', 'sorun', 'suruyor', 'bitti']) {
            const card = canvas.locator(`[data-cv-island="${key}"] [data-cv-key]`).first(); if (await card.count() === 0) continue;
            await card.hover(); await pause(300); const m = await measure(page); await page.mouse.move(2, 2); await pause(200);
            for (const i of m.islands) { const b = before.find((x) => x.key === i.key); if (Math.abs(i.x - b.x) > 1 || Math.abs(i.y - b.y) > 1) found.push(`${name}: ${i.key} moves by ${Math.round(i.y - b.y)} px when the pointer is on a card of ${key}`); }
            found.push(...faults(m).filter((f) => /between them|not inside/.test(f)).map((f) => `${name}, pointer on ${key}: ${f}`));
          }
          if (data === 'demo') {
            const reopen = async () => {
              await canvas.locator('[data-composer-plus-canvas-close]').click(); await canvas.waitFor({ state: 'detached', timeout: 5000 });
              await page.locator(`#cp-td-${sessionId}-menu`).click(); await page.locator('[role="menuitem"][data-composer-plus-canvas-open]').click(); await canvas.waitFor({ timeout: 5000 }); await page.mouse.move(2, 2); await pause(700);
            };
            // The focus goes to the Decisions island, which is behind the side panel.
            const middle = async () => { const m = await measure(page); return Math.round(Math.hypot(m.hub.x + m.hub.w / 2 - m.view.x - m.view.w / 2, m.hub.y + m.hub.h / 2 - m.view.y - m.view.h / 2)); };
            await canvas.locator('[data-cv-island="senden"] .cp-cs-title').first().click(); await canvas.locator('[data-cv-side]').waitFor({ timeout: 3000 }); await pause(300);
            await canvas.locator('[data-cv-island="kararlar"]').evaluate((el) => el.focus()); await pause(400);
            if (await middle() < 40) found.push(`${name}: the focus behind the side panel does not come into view`);
            await page.keyboard.press('Escape'); await canvas.locator('[data-cv-side]').waitFor({ state: 'detached', timeout: 3000 }); await pause(400);
            if (await middle() > 2) found.push(`${name}: the circle is ${await middle()} px from the middle after the side panel closed`);
            const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-composer-plus.status-canvas')).view); if (kept !== null) found.push(`${name}: the move for the focus is saved as the view of the user`);
            await canvas.locator('[data-cv-home]').click(); await page.mouse.move(2, 2); await pause(300);
            await canvas.locator('[data-cv-zoom="in"]').click(); await reopen(); const own = (await measure(page)).k;
            if (own !== 1.25) found.push(`${name}: the zoom that the user chose does not come back (${own})`);
            await canvas.locator('[data-cv-home]').click(); await page.setViewportSize({ width: 1100, height: 700 }); await pause(500); await reopen(); await check('opened again at 1100x700 after home');
          }
          if (data === 'many') {
            // Tab through the Problem cards, the lowest island at the left: the island scrolls, the canvas does not move.
            const cards = canvas.locator('[data-cv-island="sorun"] [data-cv-key]'); const count = await cards.count(); await cards.first().focus();
            for (let n = 0; n < 60 && !(await cards.nth(count - 1).evaluate((el) => el === document.activeElement)); n++) await page.keyboard.press('Tab');
            await pause(400); const m = await measure(page); const off = Math.round(m.hub.y + m.hub.h / 2 - m.view.y - m.view.h / 2);
            if (Math.abs(off) > 2) found.push(`${name}: Tab to the last Problem card moves the circle by ${off} px`);
            const seen = await cards.nth(count - 1).evaluate((el) => { const c = el.getBoundingClientRect(); const b = el.closest('[data-cv-island]').getBoundingClientRect(); return el === document.activeElement && c.top >= b.top - 1 && c.bottom <= b.bottom + 1; });
            if (!seen) found.push(`${name}: Tab does not show the last Problem card`);
            await canvas.locator('[data-cv-home]').click(); await pause(300);
            // Each of the first six "For you" cards becomes the active one.
            for (let n = 0; n < 6; n++) {
              await canvas.locator('[data-cv-island="senden"] [data-cv-key]').nth(n).locator('.cp-cs-title').first().click(); await canvas.locator('[data-cv-side]').waitFor({ timeout: 3000 });
              await page.keyboard.press('Escape'); await canvas.locator('[data-cv-side]').waitFor({ state: 'detached', timeout: 3000 });
              await canvas.locator('[data-cv-island="senden"]').evaluate((el) => { el.scrollTop = 0; }); await canvas.locator('.cp-cv-view').focus(); await page.mouse.move(2, 2); await pause(300);
              found.push(...faults(await measure(page)).map((f) => `${name}, For you card ${n + 1} is active: ${f}`));
            }
          }
        } finally { await context.close().catch(() => {}); }
      }
      assert.deepEqual(errors, [], 'no page errors');
      const kinds = [...new Set(found)]; for (const f of kinds.slice(0, 60)) console.log(`  FAULT ${f}`);
      assert.equal(kinds.length, 0, `${kinds.length} faults`);
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      if (passed) await rm(where.home, { recursive: true, force: true }); else console.log(`  home kept: ${where.home}`);
    }
  }
} finally { await browser.close(); model.close(); }
