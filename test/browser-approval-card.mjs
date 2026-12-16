// Real-app check of the Onay card without a button (Furkan, 2026-11-25: "onay butonu gelince görüyorum zaten"). A
// throwaway dsh (scripts/demo-card-stack.mjs: its own DSH_HOME and HOME, a fake model on 127.0.0.1, made-up data),
// headless Chromium with its sandbox, never the user's dsh home.
// 1. The seed: two "Onay:" items and an `onay` block in Damon's last answer: the Onay card with one Onayla above the tabs
//    (no "onay" tab: 2026-12-15, the tabs replaced the count bar).
// 2. A new message of yours: the block has no button now. The two "Onay:" items stay in the Host's list, but the panel
//    shows no Onay card, no note ("… Onayla gelir"), no "onay" tab and no Onay item in the queue.
// PLAYWRIGHT=/path/to/playwright [SHOTS=<folder> PREFIX=<file name start>] [SCHEME=light|dark] [OLD=1] node test/browser-approval-card.mjs <dsh/lib/bin.js>
// SHOTS writes <folder>/<PREFIX>-blok-var.png and <folder>/<PREFIX>-blok-yok.png (the panel). OLD=1: the code before the
// fix (only the picture without the block, no check of step 2).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed, rpcOf } from '../scripts/demo-card-stack.mjs';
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
  // 2. A new message of yours: the block has no button now.
  const { rpc, get } = await rpcOf(demo.url);
  await rpc('session/prompt', { request: { requestId: `thanks-${Date.now()}`, sessionId, mode: 'queue', content: [{ type: 'text', text: 'Teşekkürler' }] } });
  await until(() => calls.some((c) => c.newest === 'Teşekkürler'), 'the model got the message');
  await until(async () => (await page.locator('[data-chat-node-key]').filter({ hasText: 'Bu bir demo modelidir' }).count()) > 0, 'the reply');
  await until(async () => (OLD ? /Onayla gelir/.test(await panel.innerText()) : (await onay.count()) === 0), 'the panel after the reply');
  const items = ((await get(`/api/composer-plus.assistant-todos?sessionId=${encodeURIComponent(sessionId)}`)).items ?? []).filter((i) => /^Onay:/.test(i.text));
  assert.equal(items.length, 2, 'the "Onay:" items stay in the Host\'s list');
  await shot('blok-yok');
  if (!OLD) {
    await pause(1500);
    assert.equal(await onay.count(), 0, 'no block: no Onay card');
    assert.doesNotMatch(await panel.innerText(), /Onayla gelir/, 'no note');
    assert.ok(!(await tabNames()).includes('onay'), 'no "onay" tab');
    assert.doesNotMatch(await panel.locator('[role="tablist"]').innerText(), /onay/i, 'no "onay" in the tabs');
    assert.doesNotMatch(await panel.locator('[data-composer-plus-active]').evaluate((e) => e.textContent), /Onay/, 'no Onay item in the queue');
    console.log('  2: no block: the "Onay:" items stay in the list; no Onay card, no note, no onay tab, no queue item');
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
