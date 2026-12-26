// Real-app check of the reply card look (assistantReplyCards + uiMotion) on each dsh given. A throwaway dsh
// (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a fake model on 127.0.0.1, made-up stock figures) and
// the rich DEMO-REPLY-LOOK answer. Headless Chrome with its sandbox; never the user's dsh home.
// 1. Callouts and text are separate, ordered blocks with a visible localized label and no raw alert marker.
// 2. Recommended options carry the existing Recommended tag; older cards keep an ordered list.
// 3. Details is a bordered, padded box; native click, Enter and Space toggle it; the focus ring is visible; hover changes it.
// 4. The title is stronger than the 15/22 headings at the default font size and at a 22px app font size.
// 5. Tables are compact with tabular numbers; an empty header reads as label/value rows; the wide table scrolls inside
//    the card; the feed has no horizontal overflow at 1360, 900 and 600px.
// 6. Task items have a checkbox and no bullet; a normal list keeps bullets.
// 7. A new card enters once with cp-motion-reply-in (0.2s) with uiMotion on; no entrance with it off or reduced motion.
// 8. Callout labels reach 4.5:1 in light, dark and Codex dark, measured from the real computed colors and backgrounds.
// 9. A copied callout leaves out its UI label and alert marker; its body and the Quote in reply path stay intact.
// 10. The rich card on the canvas Updates island uses the compact rules for every new part.
// SHOTS=<folder> writes after-rich-<theme>.png, after-feed-light.png, after-details-open-light.png and after-canvas-light.png.
// PLAYWRIGHT=/path/to/playwright node test/browser-reply-look.mjs /path/to/dsh/lib/bin.js [...]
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
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(150); }
};
const RECORD_MOTION_AND_COPY = () => {
  window.__replyMotion = [];
  document.addEventListener('animationstart', (e) => {
    const t = e.target;
    if (!(t instanceof Element) || !t.matches('[data-composer-plus-reply-feed] article.cp-rc')) return;
    const s = getComputedStyle(t);
    window.__replyMotion.push({ name: String(e.animationName), key: t.getAttribute('data-reply-key'), duration: s.animationDuration, iteration: s.animationIterationCount, elapsed: e.elapsedTime });
  }, true);
  window.__copied = [];
  const real = document.execCommand.bind(document);
  document.execCommand = (cmd, ...rest) => {
    if (cmd !== 'copy') return real(cmd, ...rest);
    window.__copied.push(String(getSelection()));
    return true;
  };
};
/** Computed text/background contrast of the reply callout labels, and the computed colors for the log. */
const contrastOfCard = (card) => card.evaluate((el) => {
  const canvas = document.createElement('canvas'); canvas.width = 1; canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pixels = (css) => {
    ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, bottom) => bottom.map((v, i) => i < 3 ? top[i] * top[3] + v * (1 - top[3]) : 1);
  const background = (node) => {
    const layers = [];
    for (let n = node; n instanceof Element; n = n.parentElement) {
      const c = pixels(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) layers.push(c);
    }
    let bg = [255, 255, 255];
    for (const layer of layers.reverse()) bg = over(layer, bg);
    return bg;
  };
  const lum = (rgb) => rgb.map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const measure = (label) => {
    const bg = background(label); const fg = pixels(getComputedStyle(label).color);
    const text = over(fg, bg); const [hi, lo] = [lum(text), lum(bg)].sort((a, b) => b - a);
    return { ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100, color: getComputedStyle(label).color, background: `rgb(${bg.map((v) => Math.round(v)).join(', ')})` };
  };
  const out = {};
  for (const box of el.querySelectorAll('.cp-rc-co')) out[box.dataset.kind] = measure(box.querySelector('.cp-rc-co-label'));
  // Kinds that the rich answer does not hold use the same classes and CSS, in one temporary box of the real card.
  for (const kind of ['tip', 'approval', 'questions', 'running']) {
    const box = document.createElement('div'); box.className = 'cp-rc-co'; box.dataset.kind = kind;
    const label = document.createElement('div'); label.className = 'cp-rc-co-label'; label.textContent = 'x'; box.append(label); el.append(box);
    try { out[kind] = measure(label); } finally { box.remove(); }
  }
  return out;
});
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: process.env.CP_CHROMIUM_SANDBOX !== '0' /* CI runners cannot sandbox Chromium */ });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const calls = []; const model = await fakeModel(calls, 'tr');
    const where = await demoHome(model.address().port);
    let demo; let passed = false;
    const contexts = [];
    try {
      demo = await startDemo(bin, where, 3571 + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc } = await rpcOf(demo.url);
      const openDemo = async (theme, { motion = true, reduce = false } = {}) => {
        const ctx = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 900 }, colorScheme: theme === 'light' ? 'light' : 'dark', reducedMotion: reduce ? 'reduce' : 'no-preference' });
        contexts.push(ctx);
        await ctx.addInitScript(({ motion, codex }) => {
          localStorage.setItem('dsh-composer-plus.features', JSON.stringify({ autoUpdate: false, worktreeChats: false, nextPrediction: false, uiMotion: motion, codexTheme: codex }));
        }, { motion, codex: theme === 'codex' });
        await ctx.addInitScript(RECORD_MOTION_AND_COPY);
        const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(demo.url);
        for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
          const b = page.getByRole('button', { name });
          if (await b.waitFor({ timeout: 1800 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
        }
        await page.keyboard.press('Escape');
        await page.locator('button[aria-label="Damon"]').click();
        const stack = page.locator('[data-composer-plus-todos]'); await stack.waitFor({ timeout: 30000 });
        await until(async () => (await stack.locator('.cp-st-time:not([data-refreshing])').count()) >= 1, 'the status panel list time');
        for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1200 }).then(() => true, () => false))) break; await hide.click(); await pause(350); }
        const feed = page.locator('[data-composer-plus-reply-feed]'); await feed.waitFor({ timeout: 20000 });
        await pause(400);
        return { ctx, page, errors, feed, stack };
      };
      const askRich = async (page, feed) => {
        const cards = feed.locator('article.cp-rc'); const before = await cards.count();
        await rpc('session/prompt', { request: { requestId: `look-${Date.now()}-${before}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-REPLY-LOOK' }] } });
        await until(async () => (await cards.count()) > before, 'the rich reply card');
        const card = cards.last();
        await until(async () => (await card.locator('.cp-rc-co').count()) === 4 && (await card.locator('[class*="tableScroll"] table').count()) === 2, 'the rich card parts');
        await pause(360);
        return card;
      };
      const shot = async (page, name, locator) => {
        if (!process.env.SHOTS) return;
        if (locator === undefined) await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) });
        else await locator.screenshot({ path: join(process.env.SHOTS, `${name}.png`) });
      };

      // Light theme: full behavior and appearance.
      console.log('  theme light');
      const light = await openDemo('light');
      const { page, feed, stack, errors } = light;
      assert.equal(await page.locator('style[data-composer-plus-motion]').count(), 1, 'uiMotion is on: one motion style');
      assert.equal(await page.evaluate(() => window.__replyMotion.filter((e) => e.name === 'cp-motion-reply-in').length), 0, 'opening the feed does not animate the seeded cards');
      const card = await askRich(page, feed);
      assert.deepEqual(await page.evaluate(() => window.__replyMotion.filter((e) => e.name === 'cp-motion-reply-in').length), 1, 'one entrance animation for the new card');
      const motion = await page.evaluate(() => window.__replyMotion.find((e) => e.name === 'cp-motion-reply-in'));
      assert.deepEqual([motion.name, motion.key, motion.duration, motion.iteration], ['cp-motion-reply-in', await card.getAttribute('data-reply-key'), '0.2s', '1'], `soft one-shot entrance: ${JSON.stringify(motion)}`);
      assert.ok(parseFloat(motion.duration) <= 0.25, `entrance at most 0.25s: ${motion.duration}`);

      // 1. Ordered parts and visible localized callout labels; no raw marker.
      const parts = await card.evaluate((el) => ({
        order: [...el.children].map((c) => c.classList.contains('cp-rc-co') ? `co:${c.dataset.kind}` : c.classList.contains('cp-rc-body') ? 'body' : c.classList.contains('cp-rc-details') ? 'details' : c.classList.contains('cp-rc-opts') ? 'opts' : c.className),
        boxes: [...el.querySelectorAll('.cp-rc-co')].map((b) => ({ kind: b.dataset.kind, label: b.querySelector('.cp-rc-co-label')?.textContent, text: b.innerText, labelExcluded: b.querySelector('.cp-rc-co-label')?.hasAttribute('data-text-interaction-exclude') === true })),
        visible: el.innerText,
        title: el.querySelector('h3.cp-rc-q')?.textContent,
        forYou: el.querySelector('[data-reply-for]')?.textContent,
      }));
      assert.equal(parts.title, 'Haftalık stok raporu hazır.', 'the bold first line is the title');
      assert.match(parts.forYou, /rapordaki iki farkı onayla/, 'the Senden line stays its own action row');
      assert.deepEqual(parts.boxes.map((b) => [b.kind, b.label]), [['result', 'Sonuç'], ['note', 'Not'], ['problem', 'Sorun'], ['important', 'Önemli']], 'each callout has its localized label');
      assert.deepEqual(parts.boxes.map((b) => b.text.split('\n').slice(1).join(' ').trim()), ['412 kalem tarandı; 8 kalem kritik seviyenin altında.', "Fiyatlar dün 18:00'deki kurdan alındı.", 'Ege deposunda 4 kalem kritik seviyede.', 'Ege siparişi için son kontrol günü bugün.'], 'callout bodies show as Markdown, without the marker line');
      assert.ok(parts.boxes.every((b) => b.labelExcluded), 'a callout label is chrome for quote/copy');
      assert.ok(!parts.visible.includes('[!'), 'no raw alert marker shows anywhere in the card');
      assert.equal(parts.order.filter((x) => x.startsWith('co:')).length, 4, 'four callout boxes in the card');
      assert.equal(parts.order.indexOf('co:result') < parts.order.indexOf('co:note') && parts.order.indexOf('co:note') < parts.order.indexOf('co:problem') && parts.order.indexOf('co:problem') < parts.order.indexOf('co:important'), true, 'the boxes keep reply order');
      assert.ok(parts.order.indexOf('body') < parts.order.indexOf('co:result'), 'the opening text is before the first box');
      assert.ok(parts.order.indexOf('co:important') < parts.order.lastIndexOf('body'), 'the text after the boxes follows them');
      assert.ok(parts.order.includes('details') && parts.order.lastIndexOf('details') < parts.order.indexOf('opts'), 'details stays a native section before the option list');

      // 2. Recommended tag in text options.
      const options = await card.evaluate((el) => [...el.querySelectorAll('ol.cp-rc-opts>li')].map((li) => ({ text: li.innerText, recommended: li.hasAttribute('data-recommended'), tag: li.querySelector('.cp-rc-tag')?.textContent ?? null, tagExcluded: li.querySelector('.cp-rc-tag')?.hasAttribute('data-text-interaction-exclude') === true })));
      assert.deepEqual(options.map((o) => [o.recommended, o.tag]), [[true, 'Önerilen'], [false, null]], 'only the recommended option carries the existing Recommended tag');
      assert.equal(options[0].text.split('\n').join(' '), '1. Farkları şimdi incele Önerilen', 'the tag is visible in the ordered text option');
      assert.equal(options[1].text, '2. Akşam kontrol et', 'the other option is plain');
      assert.deepEqual(options.map((o) => o.tagExcluded), [true, false], 'the recommended tag is excluded from copied text');

      // 3. Details box, hover, native toggle keys and focus ring.
      const details = card.locator('details.cp-rc-details'); const summary = details.locator('summary');
      assert.equal(await details.evaluate((d) => d.open), false, '[!DETAILS] starts closed');
      assert.equal(await summary.innerText(), 'Denetim çıktısı', 'the details summary keeps its text');
      const box = await details.evaluate((d) => {
        const s = getComputedStyle(d); const sum = getComputedStyle(d.querySelector('summary')); const body = getComputedStyle(d.querySelector(':scope>div'));
        return { border: s.borderTopStyle, width: s.borderTopWidth, radius: s.borderRadius, summaryPad: [sum.paddingTop, sum.paddingLeft], bodyPad: [body.paddingTop, body.paddingLeft], bg: sum.backgroundColor };
      });
      assert.ok(['solid'].includes(box.border) && parseFloat(box.width) > 0, `details has a border: ${JSON.stringify(box)}`);
      assert.ok(parseFloat(box.radius) > 0 && box.summaryPad.every((v) => parseFloat(v) > 0) && box.bodyPad.every((v) => parseFloat(v) > 0), `details has a radius and padded summary/body: ${JSON.stringify(box)}`);
      await summary.hover(); await pause(120);
      const hoverBg = await summary.evaluate((el) => getComputedStyle(el).backgroundColor);
      assert.notEqual(hoverBg, box.bg, 'hovering the summary changes its background');
      await summary.click(); await pause(100);
      assert.equal(await details.evaluate((d) => d.open), true, 'a native click opens the details section');
      assert.match(await details.innerText(), /412 kalem tarandı\./, 'opened details shows its Markdown body');
      await summary.click(); await pause(100); assert.equal(await details.evaluate((d) => d.open), false, 'a second click closes it');
      await summary.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
      const ring = await summary.evaluate((el) => { const s = getComputedStyle(el); return { focus: document.activeElement === el, visible: el.matches(':focus-visible'), style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor }; });
      assert.equal(ring.focus, true, 'the summary takes keyboard focus');
      assert.equal(ring.visible, true, 'the summary matches :focus-visible after keyboard navigation');
      assert.ok(ring.style !== 'none' && parseFloat(ring.width) >= 2 && !/rgba\(0,\s*0,\s*0,\s*0\)|transparent/.test(ring.color), `visible focus ring: ${JSON.stringify(ring)}`);
      await page.keyboard.press('Enter'); await pause(100); assert.equal(await details.evaluate((d) => d.open), true, 'Enter opens the focused summary natively');
      await page.keyboard.press('Space'); await pause(100); assert.equal(await details.evaluate((d) => d.open), false, 'Space closes it natively');
      await summary.click(); await pause(150); await shot(page, 'after-details-open-light', details); await summary.click(); await pause(100);

      // 4. Title and heading hierarchy, also with the app's 22px content font size.
      const type = () => card.evaluate((el) => {
        const pick = (n) => { const s = getComputedStyle(n); return { size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, color: s.color }; };
        const body = el.querySelector('.cp-rc-body'); const heads = [...el.querySelectorAll('.cp-rc-body :is(h1,h2,h3)')].map((h) => ({ tag: h.tagName, text: h.textContent, ...pick(h) }));
        return { title: pick(el.querySelector('h3.cp-rc-q')), heads, inlineText: [...el.querySelectorAll('.cp-rc-body p')].slice(0, 3).map(pick) };
      });
      const normalType = await type();
      assert.deepEqual([normalType.title.size, normalType.title.line, normalType.title.weight], ['18px', '26px', '600'], 'the title is 18/26, weight 600');
      assert.deepEqual(normalType.heads.map((h) => [h.tag, h.size, h.line, h.weight]), [['H1', '15px', '22px', '600'], ['H2', '15px', '22px', '600'], ['H3', '15px', '22px', '600']], 'the body headings are 15/22, weight 600');
      assert.ok(parseFloat(normalType.title.size) > Math.max(...normalType.heads.map((h) => parseFloat(h.size))), 'the title is stronger than every body heading');
      await page.evaluate(() => document.body.style.setProperty('--dsh-content-font-size', '22px'));
      await pause(100);
      const bigType = await type();
      assert.deepEqual([bigType.title.size, bigType.title.line], ['18px', '26px'], 'with the app at 22px the title stays 18/26');
      assert.ok(bigType.heads.length === 3 && bigType.heads.every((h) => h.size === '15px' && h.line === '22px' && h.weight === '600'), `with the app at 22px the headings stay 15/22 weight 600: ${JSON.stringify(bigType.heads)}`);
      const rootPx = await card.evaluate((el) => getComputedStyle(el.querySelector('.cp-rc-body>*')).fontSize);
      assert.equal(rootPx, '14px', 'with the app at 22px the reply body stays 14px, below its 15px headings');
      assert.ok(bigType.inlineText.length > 0 && bigType.inlineText.every((t) => t.size === '14px' && t.line === '20px'), `body text stays 14/20 at the larger app font: ${JSON.stringify(bigType.inlineText)}`);
      await page.evaluate(() => document.body.style.removeProperty('--dsh-content-font-size'));
      await pause(80);
      await page.mouse.move(2, 2);
      await card.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await pause(250);
      await shot(page, 'after-rich-light', card);
      await shot(page, 'after-feed-light', page);

      // 5. Compact tables, label/value rows, tabular numbers, card-internal scroll and no feed overflow.
      const tables = await card.evaluate((el) => [...el.querySelectorAll('.cp-rc-body [class*="tableScroll"]')].map((wrap) => {
        const table = wrap.querySelector('table'); const s = getComputedStyle(table); const th = wrap.querySelector('thead th'); const td = wrap.querySelector('tbody td');
        return { rows: wrap.querySelectorAll('tbody tr').length, head: [...wrap.querySelectorAll('thead th')].map((c) => c.textContent), firstHeaderDisplay: th ? getComputedStyle(th.parentElement.parentElement).display : null, headDisplay: getComputedStyle(wrap.querySelector('thead')).display, firstCellWeight: td ? getComputedStyle(td).fontWeight : null, cells: [...wrap.querySelectorAll('tbody tr:first-child td')].map((c) => ({ text: c.textContent, align: getComputedStyle(c).textAlign, pad: getComputedStyle(c).paddingTop + ' ' + getComputedStyle(c).paddingLeft, font: getComputedStyle(c).fontSize + '/' + getComputedStyle(c).lineHeight })), numeric: s.fontVariantNumeric, overflowX: getComputedStyle(wrap).overflowX, wide: wrap.classList.contains('md-table-wide') };
      }));
      assert.equal(tables.length, 2, 'one label/value table and one comparison table');
      assert.deepEqual([tables[0].rows, tables[0].headDisplay, tables[0].firstCellWeight], [3, 'none', '600'], 'the empty-header table reads as label/value rows');
      assert.deepEqual(tables[0].cells.map((c) => [c.text, c.align, c.font]), [['Taranan kalem', 'left', '13px/18px'], ['412', 'right', '13px/18px']], 'facts are left labels with right-aligned tabular numbers');
      assert.equal(tables[1].cells.length, 5, 'the comparison table has five columns');
      assert.deepEqual(tables[1].cells.map((c) => c.align), ['left', 'right', 'right', 'right', 'left'], 'number columns align right');
      assert.ok(tables.every((t) => t.numeric.includes('tabular-nums')), 'both tables use tabular numbers');
      assert.ok(tables.every((t) => t.cells.every((c) => c.pad === '6px 10px' || c.pad.startsWith('6px '))), `compact table cells: ${JSON.stringify(tables[1].cells)}`);
      assert.equal(tables[1].wide, true, 'the five-column wrapper is the wide table');
      assert.ok(tables.every((t) => t.overflowX === 'auto'), 'tables scroll inside their wrapper');
      const widths = {};
      for (const width of [1360, 900, 600]) {
        await page.setViewportSize({ width, height: 900 }); await pause(500);
        await card.evaluate((el) => el.scrollIntoView({ block: 'start' })); await pause(180);
        widths[width] = await page.evaluate(() => {
          const feed = document.querySelector('[data-composer-plus-reply-feed]'); const card = [...feed.querySelectorAll('article.cp-rc')].at(-1);
          const wide = card.querySelector('.md-table-wide'); const fr = feed.getBoundingClientRect(); const cr = card.getBoundingClientRect();
          const w = wide.getBoundingClientRect(); const t = wide.querySelector('table').getBoundingClientRect();
          return { inner: innerWidth, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, feedClient: feed.clientWidth, feedScroll: feed.scrollWidth, feedOverflow: getComputedStyle(feed).overflowX, feedLeft: fr.left, feedRight: fr.right, cardLeft: cr.left, cardRight: cr.right, wrapLeft: w.left, wrapRight: w.right, wrapClient: wide.clientWidth, wrapScroll: wide.scrollWidth, tableWidth: t.width, tableLeft: t.left, tableRight: t.right };
        });
        const w = widths[width];
        assert.ok(w.doc <= w.inner && w.body <= w.inner, `${width}px: the page has no horizontal overflow (${JSON.stringify(w)})`);
        assert.ok(w.feedScroll <= w.feedClient + 1, `${width}px: the feed does not scroll sideways (${JSON.stringify(w)})`);
        assert.ok(w.cardLeft >= w.feedLeft - 1 && w.cardRight <= w.feedRight + 1, `${width}px: the card stays within the feed (${JSON.stringify(w)})`);
        assert.ok(w.wrapLeft >= w.cardLeft - 1 && w.wrapRight <= w.cardRight + 1, `${width}px: the table wrapper stays inside the card (${JSON.stringify(w)})`);
      }
      assert.ok(widths[600].wrapScroll > widths[600].wrapClient + 20, `600px: the five-column table scrolls inside the card (${JSON.stringify(widths[600])})`);
      assert.ok(widths[600].tableWidth > widths[600].wrapClient, 'the wide table is wider than its wrapper at 600px');
      assert.ok(widths[1360].wrapClient > widths[600].wrapClient, 'the card grows with the wider feed');
      await page.setViewportSize({ width: 1360, height: 900 }); await pause(400);

      // 6. Task list items: checkbox without bullet; a normal list keeps bullets.
      const lists = await card.evaluate((el) => ({
        taskItems: [...el.querySelectorAll('li.task-list-item')].map((li) => ({ text: li.innerText.trim(), list: getComputedStyle(li).listStyleType, disabled: li.querySelector('input[type="checkbox"]')?.disabled, checkW: li.querySelector('input')?.getBoundingClientRect().width ?? 0, checkH: li.querySelector('input')?.getBoundingClientRect().height ?? 0, checked: li.querySelector('input')?.checked })),
        normal: [...el.querySelectorAll('ul>li:not(.task-list-item)')].filter((li) => li.innerText.trim() !== '').map((li) => ({ text: li.innerText.trim(), list: getComputedStyle(li).listStyleType, marker: getComputedStyle(li, '::marker').content })),
        all: [...el.querySelectorAll('li')].map((li) => ({ text: li.innerText.trim().slice(0, 35), parent: li.parentElement.tagName + '.' + li.parentElement.className, cls: li.className })),
        uls: [...el.querySelectorAll('ul')].map((u) => ({ cls: u.className, list: getComputedStyle(u).listStyleType, pad: getComputedStyle(u).paddingLeft })),
      }));
      assert.deepEqual(lists.taskItems.map((i) => [i.checked, i.list]), [[true, 'none'], [false, 'none'], [false, 'none']], 'three task items are checkboxes without bullets');
      assert.ok(lists.taskItems.every((i) => i.checkW > 0 && i.checkH > 0 && i.disabled === true), `each task item has a visible native checkbox: ${JSON.stringify(lists.taskItems)}`);
      assert.deepEqual(lists.normal.map((i) => [i.text, i.list]), [['Merkez deposu normal aralıkta.', 'disc'], ['Ege ve Ankara izlemeye alındı.', 'disc']], `normal list items keep their bullets: ${JSON.stringify(lists.all)}`);
      assert.ok(lists.normal.every((i) => i.marker !== 'none'), `normal items have a marker: ${JSON.stringify(lists.normal)}`);
      assert.ok(lists.uls.some((u) => u.cls.includes('contains-task-list') && u.list === 'none'), 'the task list itself has no bullets');

      // 8 (light). Contrast of each callout label from the rendered colors.
      const lightContrast = await contrastOfCard(card);
      for (const [kind, m] of Object.entries(lightContrast)) assert.ok(m.ratio >= 4.5, `light ${kind} label ${m.ratio}:1 ${m.color} on ${m.background} is under 4.5:1`);
      console.log(`  light callout label contrast: ${Object.entries(lightContrast).map(([k, v]) => `${k} ${v.ratio}`).join(', ')}`);

      // 9. Quote in reply / copy a whole callout: its label and marker stay out; its body stays.
      const callout = card.locator('.cp-rc-co[data-kind="result"]');
      const pointOnCallout = () => callout.evaluate((el) => { const p = el.querySelector('p'); const r = p.getBoundingClientRect(); return { x: r.left + 8, y: r.top + r.height / 2 }; });
      await callout.evaluate((el) => { el.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
      await pause(200);
      let at = await pointOnCallout();
      await page.mouse.click(at.x, at.y, { button: 'right' });
      await page.getByRole('menuitem', { name: 'Kopyala', exact: true }).waitFor({ timeout: 5000 });
      await page.getByRole('menuitem', { name: 'Kopyala', exact: true }).click();
      await until(async () => (await page.evaluate(() => window.__copied.length)) === 1, 'the copy command');
      const copied = (await page.evaluate(() => window.__copied[0])).trim();
      assert.equal(copied, '412 kalem tarandı; 8 kalem kritik seviyenin altında.', 'a copied callout holds its body, not its UI label or [!RESULT] marker');
      assert.ok(!/Sonuç|\[!/.test(copied), 'the label and marker do not leak into copied text');
      await callout.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
      await pause(200);
      at = await pointOnCallout(); // dsh 0.3 can scroll the card between the two clicks; use its current box.
      await page.mouse.click(at.x, at.y, { button: 'right' });
      await page.getByRole('menuitem', { name: 'Alıntıla', exact: true }).waitFor({ timeout: 5000 });
      await page.getByRole('menuitem', { name: 'Alıntıla', exact: true }).click();
      await until(async () => (await page.locator('[data-composer-input]').evaluate((el) => el === document.activeElement || el.contains(document.activeElement))), 'the composer takes the quote', 5000);
      const beforeSend = calls.length;
      await page.keyboard.type('Devam et.', { delay: 5 }); await page.keyboard.press('Enter');
      const sent = await until(() => calls.slice(beforeSend).find((c) => c.newest.includes('Devam et.'))?.newest, 'the quote reaches the model');
      assert.match(sent, /> 412 kalem tarandı; 8 kalem kritik seviyenin altında\./, `Quote in reply keeps the callout body: ${JSON.stringify(sent)}`);
      assert.ok(!/Sonuç|\[!RESULT\]/.test(sent), `Quote in reply does not send the callout label or marker: ${JSON.stringify(sent)}`);
      await pause(500);

      // 10. Canvas Updates island: the rich card's new parts use compact rules.
      await page.evaluate(() => getSelection().removeAllRanges());
      const menuBtn = page.locator(`#cp-td-${sessionId}-menu`);
      await menuBtn.click(); const open = page.locator('[role="menuitem"][data-composer-plus-canvas-open]'); await open.waitFor({ timeout: 5000 }); await open.click();
      const canvas = page.locator('[data-composer-plus-todos][data-canvas]'); await canvas.waitFor({ timeout: 10000 }); await pause(700);
      const richCanvas = canvas.locator('[data-cv-island="updates"] article.cp-rc').filter({ hasText: 'Haftalık stok raporu hazır.' }).first();
      assert.ok(await richCanvas.count() === 1, 'the rich card is in the canvas Updates island');
      const compact = await richCanvas.evaluate((el) => {
        const px = (n) => { const s = getComputedStyle(n); return `${s.fontSize}/${s.lineHeight}`; };
        const island = el.closest('[data-cv-island="updates"]'); const wide = el.querySelector('.md-table-wide'); const sum = el.querySelector('summary'); const tag = el.querySelector('.cp-rc-tag');
        const co = el.querySelector('.cp-rc-co'); const coLabel = co.querySelector('.cp-rc-co-label'); const coMd = co.querySelector('.cp-rc-co-label + *');
        const tw = getComputedStyle(wide.querySelector('table')); const root = getComputedStyle(el);
        return { islandOverflow: island.scrollWidth - island.clientWidth, islandOverflowY: getComputedStyle(island).overflowY, boxGap: getComputedStyle(co).rowGap, boxPad: getComputedStyle(co).paddingTop + ' ' + getComputedStyle(co).paddingLeft, boxLeft: getComputedStyle(co).borderLeftWidth, label: px(coLabel), coMd: px(coMd), coBody: px(co.querySelector('p')), summary: px(sum), summaryPad: getComputedStyle(sum).paddingTop + ' ' + getComputedStyle(sum).paddingLeft, detailsBodyPad: getComputedStyle(el.querySelector('.cp-rc-details>div')).paddingTop + ' ' + getComputedStyle(el.querySelector('.cp-rc-details>div')).paddingLeft, cell: px(wide.querySelector('td')), cellPad: getComputedStyle(wide.querySelector('td')).paddingTop + ' ' + getComputedStyle(wide.querySelector('td')).paddingBottom + ' ' + getComputedStyle(wide.querySelector('td')).paddingLeft, wideDisplay: getComputedStyle(wide).display, wideOverflowX: getComputedStyle(wide).overflowX, wideClient: wide.clientWidth, wideScroll: wide.scrollWidth, tableWidth: tw.width, tableMax: tw.maxWidth, tableMin: tw.minWidth, worldTransform: getComputedStyle(el.closest('.cp-cv-world')).transform, rootDisplay: root.display, rootOverflowWrap: root.overflowWrap, task: px(el.querySelector('li.task-list-item')), taskList: getComputedStyle(el.querySelector('li.task-list-item')).listStyleType, checkMargin: getComputedStyle(el.querySelector('li.task-list-item input')).marginRight, tag: tag ? px(tag) : null, opt: el.querySelector('.cp-rc-opt-text') ? getComputedStyle(el.querySelector('.cp-rc-opt-text')).minHeight : null };
      });
      assert.deepEqual([compact.label, compact.coMd, compact.coBody], ['11px/14px', '12px/16px', '12px/16px'], `canvas callout label and body are compact: ${JSON.stringify(compact)}`);
      assert.deepEqual([compact.boxGap, compact.boxPad, compact.boxLeft], ['2px', '4px 8px', '2px'], 'canvas callout box has compact spacing and edge');
      assert.deepEqual([compact.summary, compact.summaryPad, compact.detailsBodyPad], ['12px/16px', '5px 8px', '5px 8px'], 'canvas details box and summary are compact');
      assert.deepEqual([compact.cell, compact.wideOverflowX], ['12px/16px', 'auto'], `canvas table cells and internal scroll: ${JSON.stringify(compact)}`);
      assert.ok(compact.wideClient > 0, `the wide table has a measured wrapper on the canvas: ${JSON.stringify(compact)}`);
      assert.ok(compact.wideScroll <= compact.wideClient + 1, `the compact canvas table fits without a sideways scroll: ${JSON.stringify(compact)}`);
      assert.deepEqual([compact.task, compact.taskList, compact.checkMargin], ['12px/16px', 'none', '5px'], 'canvas task items keep compact type and checkbox spacing');
      assert.deepEqual([compact.tag, compact.opt], ['10px/14px', '20px'], 'canvas recommended tag and option text are compact');
      assert.ok(compact.islandOverflow <= 1, `the canvas island has no sideways overflow: ${JSON.stringify(compact)}`);
      assert.equal(compact.islandOverflowY, 'auto', 'the island still scrolls vertically');
      await shot(page, 'after-canvas-light', page);
      // P2 from the one review round: at near zoom (about 51%) the callout bodies hide like the body and details text;
      // each callout keeps its colored box and visible localized label.
      await canvas.locator('[data-cv-zoom="out"]').click(); await canvas.locator('[data-cv-zoom="out"]').click(); await canvas.locator('[data-cv-zoom="out"]').click(); await pause(350);
      assert.equal(await canvas.evaluate((el) => el.querySelector('.cp-cv-world').dataset.zoom), 'near', 'three zoom-out steps reach the near level');
      const near = await richCanvas.evaluate((el) => {
        const shown = (n) => getComputedStyle(n).display !== 'none' && n.getClientRects().length > 0;
        return { body: shown(el.querySelector('.cp-rc-body')), details: shown(el.querySelector('.cp-rc-details')), boxes: [...el.querySelectorAll('.cp-rc-co')].map((b) => ({ shown: shown(b), label: b.querySelector('.cp-rc-co-label')?.innerText, labelShown: shown(b.querySelector('.cp-rc-co-label')), bodyShown: [...b.children].filter((n) => !n.classList.contains('cp-rc-co-label')).some(shown) })), titleShown: shown(el.querySelector('h3.cp-rc-q')) };
      });
      assert.equal(near.body, false, 'near zoom hides the reply body text');
      assert.equal(near.details, false, 'near zoom hides the details section');
      assert.equal(near.titleShown, true, 'near zoom keeps the title');
      assert.equal(near.boxes.length, 4, 'the four callouts are still on the near view');
      assert.ok(near.boxes.every((b) => b.shown && b.labelShown && !b.bodyShown && ['Sonuç', 'Not', 'Sorun', 'Önemli'].includes(b.label)), `near zoom shows each callout label only: ${JSON.stringify(near.boxes)}`);
      await canvas.locator('[data-cv-home]').click(); await pause(250);
      await canvas.locator('[data-composer-plus-canvas-close]').click(); await pause(300);
      assert.deepEqual(errors, [], 'no page errors in the light run');
      await light.ctx.close();

      // 7. Motion off and reduced motion: no reply entrance.
      console.log('  motion off');
      const off = await openDemo('light', { motion: false });
      assert.equal(await off.page.locator('style[data-composer-plus-motion]').count(), 0, 'uiMotion off: no motion style');
      const offCard = await askRich(off.page, off.feed);
      assert.equal(await off.page.evaluate(() => window.__replyMotion.length), 0, 'uiMotion off: no card animation started');
      const offLook = await offCard.evaluate((el) => ({ name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration }));
      assert.deepEqual(offLook, { name: 'none', duration: '0s' }, 'uiMotion off: the new card runs no animation');
      assert.deepEqual(off.errors, [], 'no page errors with uiMotion off');
      await off.ctx.close();

      console.log('  reduced motion');
      const reduce = await openDemo('light', { reduce: true });
      assert.equal(await reduce.page.locator('style[data-composer-plus-motion]').count(), 1, 'reduced motion with uiMotion on: the style is loaded');
      assert.equal(await reduce.page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true, 'the browser asks for reduced motion');
      const reduceCard = await askRich(reduce.page, reduce.feed);
      assert.equal(await reduce.page.evaluate(() => window.__replyMotion.length), 0, 'reduced motion: no card animation started');
      assert.equal(await reduceCard.evaluate((el) => getComputedStyle(el).animationName), 'none', 'reduced motion: the new card has no animation rule');
      assert.deepEqual(reduce.errors, [], 'no page errors with reduced motion');
      await reduce.ctx.close();

      // 8 (dark and Codex dark). Detailed contrast in both themes.
      for (const theme of ['dark', 'codex']) {
        console.log(`  theme ${theme}`);
        const run = await openDemo(theme);
        if (theme === 'codex') assert.equal(await run.page.locator('style[data-composer-plus-codex-theme]').count(), 1, 'Codex dark theme is on');
        const themeCard = await askRich(run.page, run.feed);
        await shot(run.page, `after-rich-${theme}`, themeCard);
        const contrast = await contrastOfCard(themeCard);
        for (const [kind, m] of Object.entries(contrast)) assert.ok(m.ratio >= 4.5, `${theme} ${kind} label ${m.ratio}:1 ${m.color} on ${m.background} is under 4.5:1`);
        console.log(`  ${theme} callout label contrast: ${Object.entries(contrast).map(([k, v]) => `${k} ${v.ratio}`).join(', ')}`);
        assert.deepEqual(run.errors, [], `no page errors in the ${theme} run`);
        await run.ctx.close();
      }
      passed = true;
      console.log(`PASS dsh ${version}`);
    } finally {
      for (const ctx of contexts) await ctx.close().catch(() => {});
      if (demo !== undefined) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      model.close();
      if (passed) await rm(where.home, { recursive: true, force: true }); else console.log(`  home kept: ${where.home}`);
    }
  }
} finally { await browser.close(); }
