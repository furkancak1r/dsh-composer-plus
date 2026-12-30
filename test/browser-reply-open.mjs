// Real-app check of the first pictures of the Damon chat with the reply cards on (Furkan, 2026-12-23: "damona geçince önce
// sohbet geliyor sonra kartlar yapısı geliyor direkt kartlar olarak gelsin"): the chat under the cards never shows before
// them, and the cards do not move when the status panel comes. A throwaway dsh (scripts/demo-card-stack.mjs: its own
// DSH_HOME and HOME, a fake model on 127.0.0.1, made-up data), headless Chrome with its sandbox, a 1440×900 window. A
// recorder in the page reads each frame just before its paint: whether a row of the chat is visible, whether the card feed
// is there, its cards and their left edge, the "no updates" note and the status panel.
// 1. first: the first click on Damon after the page loads. 2. again: another chat, then Damon.
// 3. reload: a reload with Damon open. slowStatus: the same, and the Host's answer with the Damon chat's id takes 1.5 s (the
//    page knows the id from the last page). newBrowser: the same without that saved id: the cards come (the chat may show first).
// 4. running: Damon works when the chat opens for the first time on the page: the cards come before the turn ends.
// 5. slow: Turn rollback's GET (the cards wait for its withdrawn spans) takes 1.5 s: an empty card area, not the chat.
// 6. failed: the GET fails: the chat shows (no blank area). afterFailed: another chat, then Damon with a GET that works:
//    the cards. 7. silent: the GET never answers: the chat shows after some seconds. In each of the cases 1 to 5 (not
//    newBrowser) and in afterFailed, no frame has a visible chat row, "no updates" never shows, and the cards keep their
//    left edge (20 px free: dsh docks its Session panel one frame later, 14 px).
// 8. tab: İşlem akışı, then Sohbet: no chat row either.
// 9. chatShown: with "Sohbeti göster" the chat shows and no frame has the feed. 10. off: with the feature switched off,
//    the chat shows, and no feed and no hidden scroll body is there.
// 11. cold: dsh starts again, and the first click on Damon comes on a new page while Turn rollback's full GET gives no
//    answer: the cards come from the light GET (`withdrawn=1`).
// The measurements print first (OPEN lines), then the checks run. SHOTS=<folder> [TAG=<text>] writes
// damon-acilis-bekleme<TAG>.png (case 5 while the GET runs) and damon-acilis-kartlar<TAG>.png (the cards after it).
// PLAYWRIGHT=/path/to/playwright node test/browser-reply-open.mjs /path/to/dsh/lib/bin.js [...]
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
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(100); }
};
/** In the page: one entry per frame, read in a ResizeObserver callback (after the frame's requestAnimationFrame callbacks
 * and layout, before its paint), so an entry is what the frame paints. Entries equal to the one before only count. */
const recorder = () => {
  const rec = { runs: [] }; globalThis.__frames = rec;
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
  const read = () => {
    const feed = document.querySelector('[data-composer-plus-reply-feed]');
    const head = feed?.querySelector('.cp-rf-head')?.getBoundingClientRect();
    const s = { rows: [...document.querySelectorAll('[data-chat-flow-kind]')].filter(visible).length > 0, feed: feed !== null, cards: (feed?.querySelectorAll('article.cp-rc').length ?? 0) > 0,
      none: feed !== null && feed.querySelector('.cp-rf-note') !== null, hidden: document.querySelector('[data-composer-plus-replies]') !== null,
      left: head === undefined ? null : Math.round(head.left), panel: document.querySelector('[data-composer-plus-todos]') !== null };
    const last = rec.runs.at(-1); const now = performance.now(); const key = JSON.stringify(s);
    if (last?.key === key) { last.frames++; last.end = now; } else rec.runs.push({ key, ...s, frames: 1, start: now, end: now });
  };
  const start = () => {
    const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:-9px;top:0;width:1px;height:1px;visibility:hidden'; document.documentElement.append(probe);
    new ResizeObserver(read).observe(probe); let n = 0;
    const tick = () => { probe.style.height = `${1 + (n++ % 2)}px`; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  };
  if (document.documentElement !== null) start(); else document.addEventListener('readystatechange', start, { once: true });
};
const brief = (runs) => runs.map((r) => `${r.rows ? 'CHAT' : r.cards ? 'cards' : r.none ? 'none' : r.feed ? 'feed' : 'empty'}${r.rows && r.feed ? '+feed' : ''}×${r.frames}(${Math.round(r.end - r.start)}ms${r.left === null ? '' : `, left ${r.left}`}${r.panel ? ', panel' : ''})`).join(' → ');
const calls = [];
const model = await fakeModel(calls, 'tr'); model.state.wait = 9000;
const stop = (child) => new Promise((done) => { if (child.exitCode !== null || child.signalCode !== null) { done(); return; } child.once('exit', done); child.kill('SIGTERM'); });
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let page; let damon; let feed; let stack; let passed = false; const errors = [];
    const shot = async (name) => { if (process.env.SHOTS && index === 0) await page.screenshot({ path: join(process.env.SHOTS, `${name}${TAG}.png`) }); };
    /** A new browser context on the page of the dsh that runs now. */
    const openPage = async () => {
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
      await context.addInitScript(recorder);
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      damon = page.locator('button[aria-label="Damon"]'); feed = page.locator('[data-composer-plus-reply-feed]'); stack = page.locator('[data-composer-plus-todos]');
    };
    try {
      demo = await startDemo(bin, where, 3900 + index);
      const { sessionId } = await seed(demo.url, { model });
      const { rpc } = await rpcOf(demo.url);
      const ask = (text) => rpc('session/prompt', { request: { requestId: `open-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text }] } });
      const answered = async (n) => until(() => calls.some((c) => c.newest.trim() === `DEMO-NOTE ${n}`), `the answer of note ${n}`);
      for (let n = 1; n <= 3; n++) { await ask(`DEMO-NOTE ${n}`); await answered(n); await pause(700); }
      await openPage();
      const newChat = async () => {
        await page.getByRole('button', { name: /^(Yeni oturum|New session)$/ }).first().click();
        await until(async () => (await feed.count()) === 0 && (await page.locator('[data-chat-flow-kind]').count()) === 0, 'a blank chat'); await pause(400);
      };
      const clear = () => page.evaluate(() => { globalThis.__frames.runs = []; });
      const frames = () => page.evaluate(() => globalThis.__frames.runs);
      const cardsShown = () => until(async () => (await feed.locator('article.cp-rc').count()) > 0, 'the reply cards');
      const m = {};
      /** The frames of `act` (default: a click on Damon) until `done` holds, and 700 ms more. */
      const record = async (name, act = () => damon.click(), done = cardsShown) => {
        await clear(); await act(); const end = await done().then(() => true, (e) => String(e)); await pause(700);
        m[name] = { end, runs: await frames() }; console.log(`  OPEN ${name}: ${brief(m[name].runs)}${end === true ? '' : ` (${end})`}`);
      };
      // A page that has not opened the Damon chat yet (the Host answered no GET of it): a blank chat, then a reload.
      const freshPage = async () => { await newChat(); await page.reload(); await damon.waitFor({ timeout: 20000 }); await pause(1500); await page.keyboard.press('Escape'); if ((await feed.count()) > 0 || (await page.locator('[data-chat-flow-kind]').count()) > 0) await newChat(); };
      const rollbackGet = (url) => url.pathname === '/api/composer-plus.rollback' && url.searchParams.get('sessionId') === sessionId;

      await record('first');
      for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1000 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
      await newChat(); await record('again');
      const reload = async (name) => { await page.reload(); m[name] = { end: await cardsShown().then(() => true, (e) => String(e)) }; await pause(700); m[name].runs = await frames(); console.log(`  OPEN ${name}: ${brief(m[name].runs)}`); };
      await reload('reload');
      const statusGet = (url) => url.pathname === '/api/composer-plus.assistant-status';
      await page.route(statusGet, async (route) => { await pause(1500); await route.continue().catch(() => {}); });
      await reload('slowStatus');
      await page.evaluate(() => localStorage.removeItem('dsh-composer-plus.assistant-chat-id')); await reload('newBrowser');
      await page.unroute(statusGet);
      await freshPage(); const waits = () => calls.filter((c) => c.newest.trim() === 'DEMO-WAIT').length; const before = waits();
      const asked = Date.now(); await ask('DEMO-WAIT'); await until(() => waits() > before, 'the running turn'); await pause(700);
      await record('running'); m.running.at = Date.now() - asked;
      await pause(Math.max(0, model.state.wait + 1500 - (Date.now() - asked)));
      await freshPage(); await page.route(rollbackGet, async (route) => { await pause(1500); await route.continue().catch(() => {}); });
      await record('slow', async () => { await damon.click(); await stack.waitFor({ timeout: 20000 }); await pause(400); await shot('damon-acilis-bekleme'); }); await shot('damon-acilis-kartlar');
      await page.unroute(rollbackGet);
      const chatShows = (ms) => () => until(() => page.evaluate(() => globalThis.__frames.runs.at(-1)?.rows === true), 'the chat', ms);
      await freshPage(); await page.route(rollbackGet, (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"demo"}' }));
      await record('failed', undefined, chatShows(4000)); await page.unroute(rollbackGet);
      await newChat(); await record('afterFailed');
      await freshPage(); const held = []; await page.route(rollbackGet, (route) => { held.push(route); });
      await record('silent', undefined, chatShows(12000)); await page.unroute(rollbackGet); for (const route of held) await route.abort().catch(() => {});
      await freshPage(); await damon.click(); await cardsShown();
      const tabs = page.locator('[data-conversation-tabs]').first();
      await tabs.getByRole('tab', { name: /^(İşlem akışı|Trajectory)$/ }).click(); await page.locator('[data-trajectory-scroll]').waitFor({ timeout: 10000 }); await pause(500);
      await record('tab', () => tabs.getByRole('tab', { name: /^(Sohbet|Chat)$/ }).click());
      const toggle = async () => { await stack.locator('[data-composer-plus-status-menu]').click(); await page.locator('[role="menuitem"][data-composer-plus-chat-toggle]').click(); };
      await toggle(); await until(async () => (await feed.count()) === 0, 'Sohbeti göster'); await newChat();
      await record('chatShown', undefined, chatShows(10000)); await toggle(); await cardsShown();
      await page.evaluate(() => { const k = 'dsh-composer-plus.features'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), assistantReplyCards: false })); });
      await page.reload(); await chatShows(20000)().catch(() => {}); await pause(700); m.off = { runs: await frames() }; console.log(`  OPEN off: ${brief(m.off.runs)}`);
      await context.close(); await stop(demo.child); demo = await startDemo(bin, where, 3900 + index);
      await openPage(); await damon.waitFor({ timeout: 20000 }); await pause(1500);
      const fullGet = (url) => rollbackGet(url) && url.searchParams.get('withdrawn') !== '1'; const full = [];
      await page.route(fullGet, (route) => { full.push(route); });
      await record('cold'); await page.unroute(fullGet); for (const route of full) await route.continue().catch(() => {});
      // The checks.
      for (const name of ['first', 'again', 'reload', 'slowStatus', 'running', 'slow', 'afterFailed', 'tab', 'cold']) {
        const { end, runs } = m[name]; assert.equal(end, true, `${name}: the cards come`);
        assert.ok(runs.at(-1).cards && !runs.at(-1).rows, `${name}: the cards show at the end`);
        assert.deepEqual(runs.filter((r) => r.rows).map((r) => [r.frames, Math.round(r.end - r.start)]), [], `${name}: the chat shows before the cards ([frames, ms]): ${brief(runs)}`);
        assert.ok(!runs.some((r) => r.none), `${name}: "no updates" before the cards: ${brief(runs)}`);
        const left = runs.filter((r) => r.cards).map((r) => r.left); assert.ok(Math.max(...left) - Math.min(...left) <= 20, `${name}: the cards move: ${brief(runs)}`);
      }
      assert.equal(m.newBrowser.end, true, 'without a saved id: the cards come'); assert.ok(m.newBrowser.runs.at(-1).cards && !m.newBrowser.runs.at(-1).rows, 'without a saved id: the cards at the end');
      assert.ok(m.running.at < model.state.wait, `the cards come while Damon works (${m.running.at} ms)`);
      for (const name of ['failed', 'silent']) { assert.equal(m[name].end, true, `${name}: the chat shows`); assert.ok(!m[name].runs.at(-1).hidden && !m[name].runs.at(-1).feed, `${name}: no cards over the chat`); }
      assert.equal(m.chatShown.end, true, 'Sohbeti göster: the chat shows'); assert.ok(!m.chatShown.runs.some((r) => r.feed || r.hidden), `Sohbeti göster: never the feed: ${brief(m.chatShown.runs)}`);
      assert.ok(m.off.runs.at(-1).rows && !m.off.runs.some((r) => r.feed || r.hidden), `the feature off: the chat, never the feed: ${brief(m.off.runs)}`);
      assert.ok(full.length > 0, 'cold: the page asked for the full state too, and had no answer');
      assert.deepEqual(errors, [], 'no page errors');
      passed = true; console.log(`PASS dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}\n${(demo?.log ?? '').split('\n').filter((line) => /error|warn/i.test(line)).slice(-20).join('\n')}`);
      await context?.close().catch(() => {});
      if (demo) await stop(demo.child);
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
