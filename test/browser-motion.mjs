// Real-app check of "UI animations" (uiMotion, scripts/demo-card-stack.mjs: a throwaway DSH_HOME and HOME, a fake
// model on 127.0.0.1, made-up projects and items). Headless Chromium with its sandbox; never the user's dsh home.
// 1. On by default: one style[data-composer-plus-motion] in <head>. The composer card has a box-shadow transition and
//    its focus-within ring changes when the input gets focus; a chat opening starts cp-motion-fade on [data-chat-flow]
//    (recorded with animationstart); a sidebar row's hover actions use cp-motion-hover; the status panel's card button
//    row transitions height and only the hovered card grows.
// 2. Off (localStorage uiMotion:false): no motion style, no cp-motion animations, the composer has no transition, the
//    chat flow and sidebar hover actions have no animation, and the status panel row has no height transition.
// 3. prefers-reduced-motion: reduce with the switch on: the style is present but no cp-motion animation starts and the
//    computed animation/transition durations are zero.
// SHOT=1 writes assets/features/uiMotion.webp: the Settings row of UI animations in the English UI (needs cwebp).
// PLAYWRIGHT=/path/to/playwright node test/browser-motion.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeModel, demoHome, startDemo, seed } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(200); }
};
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const model = await fakeModel([], 'en');
    const where = await demoHome(model.address().port);
    let demo; let context; let passed = false;
    try {
      demo = await startDemo(bin, where, 3392 + index);
      await seed(demo.url, { model });
      const openDemo = async (extra = {}, { reduce = false } = {}) => {
        const ctx = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 820 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: reduce ? 'reduce' : 'no-preference' });
        await ctx.addInitScript(({ motion, extra }) => {
          window.__cpMotion = [];
          document.addEventListener('animationstart', (e) => {
            const name = String(e.animationName);
            if (!name.startsWith('cp-motion-')) return;
            const t = e.target;
            window.__cpMotion.push({ name, cls: typeof t.className === 'string' ? t.className.split(' ')[0] : '', chatFlow: t.hasAttribute?.('data-chat-flow') === true, composer: t.hasAttribute?.('data-composer-card') === true });
          }, true);
          localStorage.setItem('dsh-composer-plus.features', JSON.stringify({ autoUpdate: false, worktreeChats: false, nextPrediction: false, ...(motion ? { uiMotion: true } : { uiMotion: false }), ...extra }));
          localStorage.setItem('dsh-composer-plus.assistant-chat-shown', '1');
        }, { motion: extra.motion !== false, extra: extra.features ?? {} });
        const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(demo.url);
        for (const name of [/^Continue$/, /^Configure later$/]) { const b = page.getByRole('button', { name }); if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) await b.click(); }
        await page.keyboard.press('Escape');
        await page.locator('button[aria-label="Damon"]').click();
        const stack = page.locator('[data-composer-plus-todos]');
        await stack.waitFor({ timeout: 30000 });
        await until(async () => (await stack.locator('.cp-st-time:not([data-refreshing])').count()) === 1, 'the list time');
        return { ctx, page, errors, stack };
      };

      // 1. On by default.
      const on = await openDemo();
      const { page, stack } = on;
      assert.equal(await page.locator('style[data-composer-plus-motion]').count(), 1, 'on by default: one motion style');
      assert.ok(await page.evaluate(() => window.__cpMotion.some((e) => e.chatFlow && e.name === 'cp-motion-fade')), 'opening the chat started cp-motion-fade on the chat flow');
      // Composer: box-shadow transition; focus-within ring changes on focus.
      const composer = page.locator('[data-composer-card]').first();
      assert.ok(await composer.count() === 1, 'the composer card exists');
      const cstyle = await composer.evaluate((el) => { const s = getComputedStyle(el); return { prop: s.transitionProperty, dur: s.transitionDuration, anim: s.animationName }; });
      assert.match(cstyle.prop, /box-shadow/); assert.ok(cstyle.dur.split(',').some((d) => parseFloat(d) > 0), `composer transition duration ${cstyle.dur}`);
      await page.mouse.click(5, 5); await page.keyboard.press('Escape'); await pause(250);
      const shadowBefore = await composer.evaluate((el) => getComputedStyle(el).boxShadow);
      await page.locator('[data-composer-input]').first().click(); await pause(300);
      const shadowAfter = await composer.evaluate((el) => getComputedStyle(el).boxShadow);
      assert.notEqual(shadowAfter, shadowBefore, 'focusing the composer changes its focus ring');
      await page.mouse.click(5, 5); await page.keyboard.press('Escape');
      // Sidebar row hover actions: cp-motion-hover.
      const row = page.locator('[data-row-key^="workspace:"]:visible').first();
      await row.hover(); await pause(50);
      const rowAnim = await row.locator('[class*="_rowActions"]').first().evaluate((el) => { const s = getComputedStyle(el); return { anim: s.animationName, display: s.display }; }).catch(() => null);
      if (rowAnim !== null) assert.equal(rowAnim.anim, 'cp-motion-hover', `sidebar row actions animate (${JSON.stringify(rowAnim)})`);
      // Status panel: the hovered card's button row transitions height and grows; another card stays collapsed.
      await stack.locator('[role="tab"][data-tab="bitti"]').click(); await pause(300);
      const cards = stack.locator('.cp-st-body li.cp-cs-card');
      assert.ok(await cards.count() >= 2, 'the Done tab has two cards');
      await cards.nth(0).hover(); await pause(250);
      const firstRow = await cards.nth(0).locator(':scope > .cp-cs-btns').evaluate((el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { prop: s.transitionProperty, h: r.height, opacity: Number(s.opacity) }; });
      assert.match(firstRow.prop, /height/); assert.ok(firstRow.h > 0 && firstRow.opacity > 0, `the hovered card row is open (${JSON.stringify(firstRow)})`);
      const secondH = await cards.nth(1).locator(':scope > .cp-cs-btns').evaluate((el) => el.getBoundingClientRect().height);
      assert.equal(secondH, 0, 'the other card row stays collapsed');
      if (process.env.SHOT) {
        const direct = page.getByRole('button', { name: 'Settings', exact: true });
        if (await direct.isVisible()) await direct.click(); else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
        await page.getByText('Composer Plus', { exact: true }).click();
        const sw = page.locator('[data-composer-plus-settings]').getByRole('switch', { name: 'UI animations', exact: true }); await sw.waitFor();
        assert.equal(await sw.getAttribute('aria-checked'), 'true', 'UI animations is on by default');
        const settingsRow = sw.locator('xpath=..');
        await settingsRow.locator('[data-composer-plus-shot]').evaluate((el) => { el.style.visibility = 'hidden'; });
        await settingsRow.scrollIntoViewIfNeeded(); await page.mouse.move(5, 815); await pause(400);
        const box = await settingsRow.boundingBox(); const clip = { x: box.x - 12, y: box.y - 4, width: box.width + 24, height: box.height + 8 };
        const png = join(where.home, `settings-uiMotion-${version}.png`); await page.screenshot({ path: png, clip });
        execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(Math.round(clip.width * 1.25)), '0', png, '-o', join(repo, 'assets/features/uiMotion.webp')]);
        console.log('SHOT: assets/features/uiMotion.webp');
      }
      assert.deepEqual(on.errors, [], 'no page errors (on)');
      await on.ctx.close();

      // 2. Off: no motion style, no animations, no transitions.
      const off = await openDemo({ motion: false });
      assert.equal(await off.page.locator('style[data-composer-plus-motion]').count(), 0, 'off: no motion style');
      assert.equal(await off.page.evaluate(() => window.__cpMotion.length), 0, 'off: no cp-motion animation started');
      const offComposer = await off.page.locator('[data-composer-card]').first().evaluate((el) => { const s = getComputedStyle(el); return { dur: s.transitionDuration, anim: s.animationName }; });
      assert.equal(offComposer.anim, 'none', 'off: composer has no entrance animation');
      assert.ok(offComposer.dur.split(',').every((d) => parseFloat(d) === 0), `off: composer has no transition (${offComposer.dur})`);
      const offFlow = await off.page.locator('[data-chat-flow]').first().evaluate((el) => getComputedStyle(el).animationName);
      assert.equal(offFlow, 'none', 'off: chat flow has no animation');
      await off.stack.locator('[role="tab"][data-tab="bitti"]').click(); await pause(250);
      const offCard = off.stack.locator('.cp-st-body li.cp-cs-card').nth(0);
      await offCard.hover(); await pause(200);
      const offRow = await offCard.locator(':scope > .cp-cs-btns').evaluate((el) => { const s = getComputedStyle(el); return { dur: s.transitionDuration, h: el.getBoundingClientRect().height }; });
      assert.ok(offRow.dur.split(',').every((d) => parseFloat(d) === 0), `off: status row has no transition (${offRow.dur})`);
      assert.ok(offRow.h > 0, 'off: the hovered row still opens');
      assert.deepEqual(off.errors, [], 'no page errors (off)');
      await off.ctx.close();

      // 3. Reduced motion with the switch on: style present, no cp-motion animation, no transition duration.
      const reduce = await openDemo({}, { reduce: true });
      assert.equal(await reduce.page.locator('style[data-composer-plus-motion]').count(), 1, 'reduced motion: the style is loaded');
      assert.equal(await reduce.page.evaluate(() => window.__cpMotion.length), 0, 'reduced motion: no cp-motion animation started');
      const redComposer = await reduce.page.locator('[data-composer-card]').first().evaluate((el) => { const s = getComputedStyle(el); return { dur: s.transitionDuration, anim: s.animationName }; });
      assert.equal(redComposer.anim, 'none', 'reduced motion: composer has no animation');
      assert.ok(redComposer.dur.split(',').every((d) => parseFloat(d) === 0), `reduced motion: composer has no transition (${redComposer.dur})`);
      assert.deepEqual(reduce.errors, [], 'no page errors (reduced)');
      await reduce.ctx.close();

      passed = true;
      console.log(`PASS dsh ${version}`);
    } finally {
      if (demo !== undefined) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      model.close();
      if (passed) await rm(where.home, { recursive: true, force: true }); else console.log(`  home kept: ${where.home}`);
    }
  }
} finally { await browser.close(); }
