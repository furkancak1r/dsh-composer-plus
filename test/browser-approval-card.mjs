// Real-app check of the Onay card without a button (Furkan, 2026-11-25: "onay butonu gelince görüyorum zaten"). A
// throwaway dsh (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a fake model on 127.0.0.1, made-up data),
// headless Chromium with its sandbox, never the user's dsh home.
// 1. The seed: two "Onay:" items and an `onay` block in Damon's last answer: the Onay card with one Onayla above the tabs
//    (no "onay" tab: 2026-12-15, the tabs replaced the count bar).
// 2. A new message of yours: the Onay card and its Onayla stay (Furkan, 2026-12-29: an approval waits until you send it).
//    A click on Onayla sends the sentence, so no block has a button. The two "Onay:" items stay in the Host's list, but
//    the panel shows no Onay card, no note ("… Onayla gelir"), no "onay" tab and no Onay item in the queue.
// 3. A sentence of almost 500 characters: the card shows its whole text (no line clamp, no Tam metin link) with Onayla in
//    the panel, and the list of the "Onay:" items is open (Furkan, 2026-12-23). In windows of 1100 to 600px, Onayla and
//    the tabs take a click and the open tab keeps room for its cards.
// PLAYWRIGHT=/path/to/playwright [SHOTS=<folder> PREFIX=<file name start>] [SCHEME=light|dark] [OLD=1] node test/browser-approval-card.mjs <dsh/lib/bin.js>
// SHOTS writes <folder>/<PREFIX>-blok-var.png, -blok-yok.png and -uzun.png (the panel). OLD=1: the code before the fix
// (only the picture without the block, no check of steps 2 and 3).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed, rpcOf, APPROVAL, LONG_APPROVAL } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
const { PLAYWRIGHT, SHOTS, PREFIX = 'onay-karti', SCHEME = 'dark', OLD, KEEP } = process.env;
if (!PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one dsh CLI entry path');
const { chromium } = require(PLAYWRIGHT);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const calls = [];
const model = await fakeModel(calls);
const where = await demoHome(model.address().port);
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
let demo; let passed = false;
try {
  demo = await startDemo(process.argv[2], where, 3471);
  const { sessionId } = await seed(demo.url, { model });
  const context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 2, colorScheme: SCHEME === 'light' ? 'light' : 'dark' });
  await context.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(demo.url);
  for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
    const b = page.getByRole('button', { name });
    if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
  }
  await page.keyboard.press('Escape');
  await page.locator('button[aria-label="Damon"]').click();
  const panel = page.locator('[data-composer-plus-todos]');
  await panel.waitFor({ timeout: 30000 });
  for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: 'Gizle', exact: true }).first(); if (!(await hide.waitFor({ timeout: 2000 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
  const onay = panel.locator('[data-card="onay"][role="region"]');
  // The tabs (Sorun, Senden, Sürüyor, Bitti, Notlar): never empty, and no tab for the approval.
  const tabNames = async () => {
    const names = await panel.locator('[role="tablist"] [role="tab"]').evaluateAll((els) => els.map((e) => e.dataset.tab));
    assert.ok(names.length > 0, 'the tabs show');
    return names;
  };
  const shot = async (name) => {
    if (!SHOTS) return;
    await page.mouse.move(5, 5); await pause(1000);
    const b = await panel.boundingBox(); const path = join(SHOTS, `${PREFIX}-${name}.png`);
    await page.screenshot({ path, clip: { x: b.x - 34, y: Math.max(0, b.y - 12), width: b.width + 68, height: b.height + 24 } });
    console.log(`  ${path}`);
  };
  // 1. The block: the Onay card with its button.
  await onay.locator('[data-composer-plus-approve="card"]').waitFor({ timeout: 20000 });
  assert.equal(await onay.locator('[data-composer-plus-approve="card"]').count(), 1, 'a block: the Onay card with one Onayla');
  assert.equal(await panel.locator('[data-card="onay"][role="region"]').count(), 1, 'one Onay card counts the approval');
  assert.equal(await panel.locator('.cp-cs-fixed > [data-card="onay"][role="region"] + [role="tablist"]').count(), 1, 'the Onay card is right above the tabs');
  assert.ok(!(await tabNames()).includes('onay'), 'no "onay" tab: the Onay card counts it');
  if (!OLD) await shot('blok-var');
  console.log('  1: a block: the Onay card with one Onayla, above the tabs');
  // 1b. Damon's chat works again without a message of yours (Get summary's hidden note; the model waits, then calls a
  // tool): the Onay card and its Onayla stay the whole time (2026-12-15: the card was not there while the chat had the
  // block). A MutationObserver sees each removal, also a short one.
  await page.evaluate(() => {
    const has = () => document.querySelector('[data-composer-plus-todos] [data-card="onay"][role="region"] [data-composer-plus-approve="card"]') !== null;
    const log = []; let last = has(); log.push([Math.round(performance.now()), last]);
    new MutationObserver(() => { const now = has(); if (now !== last) { last = now; log.push([Math.round(performance.now()), now]); } }).observe(document.body, { subtree: true, childList: true, attributes: true });
    globalThis.__onayLog = log;
  });
  model.state.summaryDelay = 6000;
  await panel.getByRole('button', { name: 'Özet getir', exact: true }).click();
  await until(async () => (await panel.locator('.cp-st-summary').count()) > 0 && (await panel.locator('.cp-st-wait').count()) === 0, 'the summary came', 60000);
  await pause(2000);
  model.state.summaryDelay = 0;
  const log = await page.evaluate(() => globalThis.__onayLog);
  console.log(`  1b: Onay card presence while the chat ran: ${JSON.stringify(log)}`);
  assert.ok(log.every(([, on]) => on), 'the Onay card stays while the chat works without a message of yours');
  // 2. A new message of yours: the button stays; a click on it sends the sentence, and no block has a button then.
  const { rpc, get } = await rpcOf(demo.url);
  await rpc('session/prompt', { request: { requestId: `thanks-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'Teşekkürler' }] } });
  await until(() => calls.some((c) => c.newest === 'Teşekkürler'), 'the model got the message');
  await until(async () => (await page.locator('[data-chat-node-key]').filter({ hasText: 'Bu bir demo modelidir' }).count()) > 0, 'the reply');
  if (!OLD) {
    await pause(1500);
    const approve = onay.locator('[data-composer-plus-approve="card"]');
    assert.equal(await approve.count(), 1, 'your message does not end the approval');
    // The summary window of 1b is open over the page (a modal): Esc closes it.
    assert.equal(await page.locator('dialog[data-composer-plus-summary][open]').count(), 1, 'the summary window is open');
    await page.keyboard.press('Escape'); await until(async () => (await page.locator('dialog[open]').count()) === 0, 'Esc closes the summary window');
    await approve.click();
    await until(() => calls.some((c) => c.newest === APPROVAL), 'the model got the approved sentence');
  }
  await until(async () => (OLD ? /Onayla gelir/.test(await panel.innerText()) : (await onay.count()) === 0), 'the panel after the reply');
  const items = ((await get(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(sessionId)}`)).items ?? []).filter((i) => /^Onay:/.test(i.text));
  assert.equal(items.length, 2, 'the "Onay:" items stay in the Host\'s list');
  await shot('blok-yok');
  if (!OLD) {
    await pause(1500);
    assert.equal(await onay.count(), 0, 'no approval waits: no Onay card');
    assert.doesNotMatch(await panel.innerText(), /Onayla gelir/, 'no note');
    assert.ok(!(await tabNames()).includes('onay'), 'no "onay" tab');
    assert.doesNotMatch(await panel.locator('[role="tablist"]').innerText(), /onay/i, 'no "onay" in the tabs');
    assert.doesNotMatch(await panel.locator('[data-composer-plus-active]').evaluate((e) => e.textContent), /Onay/, 'no Onay item in the queue');
    console.log('  2: your message keeps Onayla; after its click the "Onay:" items stay in the list; no Onay card, no note, no onay tab, no queue item');
    // 3. A long sentence.
    await rpc('session/prompt', { request: { requestId: `long-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'DEMO-LONG-APPROVAL' }] } });
    await onay.locator('[data-composer-plus-approve="card"]').waitFor({ timeout: 30000 });
    const seen = await onay.locator('.cp-cs-sentence').evaluate((e) => {
      const c = getComputedStyle(e); const lines = e.getBoundingClientRect().height / parseFloat(c.lineHeight);
      return { text: e.textContent, cut: e.scrollHeight - e.clientHeight, lines, clamp: c.webkitLineClamp };
    });
    assert.equal(seen.text, LONG_APPROVAL, 'the whole sentence');
    assert.ok(seen.cut <= 1 && seen.clamp === 'none' && !(seen.lines <= 3.5), `no line is cut: ${JSON.stringify(seen)}`);
    assert.equal(await onay.locator('.cp-cs-fold').count(), 0, 'no Tam metin link');
    assert.equal(await onay.locator('details').evaluate((e) => e.open), true, 'the list of the "Onay:" items is open');
    assert.equal(await onay.locator('details li').count(), 2, 'both "Onay:" items');
    for (const li of await onay.locator('details li').all()) assert.ok(await li.isVisible(), 'an "Onay:" item shows without a click');
    // The end of the sentence and the button can come into view, and nothing covers the button.
    const button = onay.locator('[data-composer-plus-approve="card"]');
    await button.scrollIntoViewIfNeeded();
    assert.equal(await button.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), true, 'Onayla is on the screen');
    await shot('uzun');
    // A low window: Onayla and the tabs take a click, and the open tab keeps room for its cards (before: 14px at 800px).
    for (const height of [1100, 900, 800, 700, 600]) {
      await page.setViewportSize({ width: 1280, height }); await pause(600);
      const low = await panel.evaluate((p) => {
        const hit = (e) => { const r = e.getBoundingClientRect(); const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return at !== null && e.contains(at); };
        const body = p.querySelector('.cp-st-body'); const last = p.querySelector('.cp-cs-fixed'); last.scrollTop = last.scrollHeight;
        const list = [...p.querySelectorAll('[data-card="onay"] details li')].every((li) => { const r = li.getBoundingClientRect(); return r.bottom <= p.querySelector('[role="tablist"]').getBoundingClientRect().top + 1; });
        last.scrollTop = 0;
        return { approve: hit(p.querySelector('[data-composer-plus-approve="card"]')), tab: hit(p.querySelector('[role="tab"][aria-selected="true"]')), body: Math.round(body.getBoundingClientRect().height), content: body.scrollHeight, list };
      });
      assert.ok(low.approve && low.tab && low.list && low.body >= 60, `a window of ${height}px: ${JSON.stringify(low)}`);
      console.log(`  3: ${height}px: ${JSON.stringify(low)}`);
    }
    console.log(`  3: a sentence of ${LONG_APPROVAL.length} characters: whole (${seen.lines.toFixed(1)} lines), with Onayla and an open list`);
  }
  assert.deepEqual(errors, [], 'no page errors');
  await context.close();
  passed = true; console.log('PASS');
} finally {
  if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
  await browser.close(); model.close();
  // KEEP=1 keeps the throwaway home after a pass too (evidence for a report).
  if (passed && !KEEP) await rm(where.home, { recursive: true, force: true }); else console.log(`  home kept: ${where.home}\n${(demo?.log ?? '').split('\n').filter((l) => /error|warn/i.test(l)).slice(-15).join('\n')}`);
}
