// Real-app check of scrolling in the Damon reply cards (Güncellemeler; Furkan, 2026-12-15: "bazen böyle kalıyor kaymıyor
// aşağı yukarı donuyor araştır düzelt": one card, no Load earlier, the list does not move). A throwaway dsh (its own
// DSH_HOME and HOME, a fake model on 127.0.0.1, a made-up Damon chat), never the user's dsh home. Headless, with
// Chromium's sandbox.
// The Damon chat: OLD turns with a reply, then QUIET news turns that end with [quiet] (no card), one reply near the end.
// dsh opens a chat with its newest page only (50 messages, two turns or more): here, that page holds one reply.
// 1. First view: the feed shows a page of cards (or Load earlier leads to them); the mouse wheel moves the feed up and
//    down. Measured: cards, the feed's scroll range, scrollTop before and after each wheel, dsh's history edge.
// 2. Load earlier: the older cards come above, the cards on screen keep their place.
// 3. A turn that streams for some seconds and news while it runs: the wheel still moves the feed and the feed stays where
//    you scrolled; long tasks (PerformanceObserver) and the time of a click in the message box.
// 4. Sohbet → İşlem akışı → Sohbet, and a window resize: the cards stay and the wheel still moves the feed.
// SHOTS=<folder> [TAG=<text>] writes sohbet-kaydirma-<step><TAG>.png (never replaces a file).
// PLAYWRIGHT=/path/to/playwright node test/browser-reply-scroll.mjs /path/to/dsh/lib/bin.js [...]
// PORT=<first port> (default 3700); OLD=<n> (30), QUIET=<n> (150) turns; PLUGIN=<folder>: another Composer Plus copy
// (for example main's, to see the check red before a fix). With QUIET 200 or less the feed loads dsh's
// older pages by itself (the first view has a page of cards); with more, Load earlier asks dsh for them.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import * as zlib from 'node:zlib';
import { join } from 'node:path';
import { demoHome, startDemo, rpcOf } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const TAG = process.env.TAG ? `-${process.env.TAG}` : '';
const OLD = Number(process.env.OLD || 30); const QUIET = Number(process.env.QUIET || 150);
const NEWS = '[Composer Plus → Assistant news]';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 30000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(200); } };

// Fake model: "DEMO-REPLY n" gets one card; "DEMO-SLOW n" streams its reply for SLOW ms; a news note gets [quiet].
const SLOW = 6000;
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');
const own = (m) => m.role === 'user' && !/^<|^Current runtime context|^Time sampled|^\[Composer Plus → Assistant news\]|^Task discipline:|^Composer Plus: /.test(textOf(m.content).trim());
const model = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    const send = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const end = () => { send({}, 'stop'); res.end('data: [DONE]\n\n'); };
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const all = msgs.map((m) => textOf(m.content)).join('\n');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) { send({ role: 'assistant', content: 'Damon' }); return end(); }
    if (/You predict the next message|You complete the message|label a coding task|next message that the user will type|long-term memory/i.test(all)) return end();
    const last = msgs.at(-1); const newest = textOf(msgs.findLast(own)?.content ?? '').trim();
    if (last?.role === 'user' && textOf(last.content).trim().startsWith(NEWS)) { send({ role: 'assistant', content: '[quiet]' }); return end(); }
    const slow = /^DEMO-SLOW (\d+)$/.exec(newest);
    if (slow !== null) { // streams for SLOW ms: dsh draws each chunk
      let i = 0; send({ role: 'assistant', content: `**Uzun iş ${slow[1]} bitti.** ` });
      const t = setInterval(() => { if (++i * 150 >= SLOW) { clearInterval(t); end(); } else send({ content: `adım ${i}; ` }); }, 150);
      res.on('close', () => clearInterval(t)); return undefined;
    }
    const reply = /^DEMO-REPLY (\d+)$/.exec(newest);
    send({ role: 'assistant', content: reply !== null ? `**Yeni güncelleme ${reply[1]}.** Örnek iş bitti; gerçek bir iş yapılmadı.` : 'Tamam.' }); return end();
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => model.once('listening', r));

/** The made-up Damon chat in dsh's v4 event shapes: OLD reply turns, QUIET news turns ([quiet]), one reply 3 turns before the end. */
function chatLog(sid, cwd) {
  const t0 = Date.now() - 6 * 3600000; let seq = 0;
  const ev = (type, data, extra = {}) => JSON.stringify({ type, seq: seq++, time: t0 + seq * 1000, data, ...extra });
  const msg = (text, source) => ({ content: [{ type: 'text', text }], source, role: 'user', id: randomUUID() });
  const lines = [JSON.stringify({ type: 'session', version: 4, id: sid, createdAt: t0, cwd, isSeeded: false, delegationDepth: 0, agentPreset: 'standard' }),
    ev('session/title', { title: 'Damon', messageSeqs: [], source: { kind: 'user' } })];
  const turn = (n, ask, answer) => lines.push(ev('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [ask] }), ev('turn/start', { turn: n }),
    ev('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [] }), ev('step/start', { turn: n, step: 1 }), ev('user/message', ask, { surfaceOp: 'append' }),
    ev('assistant/message', { turn: n, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: answer }], source: { kind: 'model', provider: 'demo', model: 'demo' }, id: randomUUID() }, stream: [] }, { surfaceOp: 'append' }),
    ev('step/end', { turn: n, step: 1 }), ev('turn/end', { turn: n, reason: { kind: 'completed' } }));
  const total = OLD + QUIET;
  for (let n = 1; n <= total; n++) {
    if (n <= OLD) turn(n, msg(`Durum ${n}?`, { kind: 'user' }), `**Eski güncelleme ${n}.** acme-web örneğinin ${n}. adımı bitti; gerçek bir iş yapılmadı.`);
    else if (n === total - 3) turn(n, msg('Son durum?', { kind: 'user' }), '**Son güncelleme.** Tek görünen kart; gerçek bir iş yapılmadı.');
    else turn(n, msg(`${NEWS} Haber ${n}: örnek bir iş bitti.`, { kind: 'composer-plus-assistant-news', form: 'snapshot' }), '[quiet]');
  }
  return Buffer.concat([zlib.zstdCompressSync(Buffer.from(`${lines[0]}\n`)), zlib.zstdCompressSync(Buffer.from(`${lines.slice(1).join('\n')}\n`))]);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
const failures = [];
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version} (${OLD} reply turns, ${QUIET} news turns)`);
    const where = await demoHome(model.address().port, process.env.PLUGIN ? { plugin: process.env.PLUGIN } : {});
    // The Damon chat from the log above (written into this throwaway home only).
    const cwd = join(where.home, 'Assistant'); const sid = `session-${randomUUID()}`; const now = new Date().toISOString();
    const dir = join(where.dshHome, 'sessions', `-${cwd.replace(/[^A-Za-z0-9_]/g, '-')}--`, sid); await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'session.v4.jsonl.zstd'), chatLog(sid, cwd));
    await writeFile(join(where.dshHome, 'storages/dsh-composer-plus/assistant.json'), JSON.stringify({ sessionId: sid }));
    const wid = randomUUID(); const aid = randomUUID(); const acme = join(where.home, 'projects', 'acme-web');
    await writeFile(join(where.dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 }, global: { initialized: true, workspaceIds: [aid, wid], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: aid },
      tables: { workspaces: { [aid]: { path: acme, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now }, [wid]: { path: cwd, title: 'Damon', sessionIds: [sid], createdAt: now, updatedAt: now } } } }));
    let demo; let context; let page; let passed = false; const errors = [];
    const fail = (line) => { failures.push(`${version}: ${line}`); console.log(`  FAIL ${line}`); };
    const note = (line) => console.log(`  ${line}`);
    const shot = async (name) => { if (!process.env.SHOTS) return; const path = join(process.env.SHOTS, `sohbet-kaydirma-${name}${TAG}.png`); if (existsSync(path)) throw Error(`${path} exists: use another TAG`); await page.screenshot({ path }); note(`SHOT ${path}`); };
    try {
      demo = await startDemo(bin, where, Number(process.env.PORT || 3700) + index);
      const { rpc } = await rpcOf(demo.url);
      const prompt = (text) => rpc('session/prompt', { request: { requestId: `scroll-${randomUUID()}`, sessionId: sid, mode: 'queue', content: [{ type: 'text', text }] } });
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 820 } });
      await context.addInitScript(() => {
        if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}');
        window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); } catch {}
      });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      await page.locator('button[aria-label="Damon"]').click();
      for (let n = 0; n < 3; n++) { const hide = page.getByRole('button', { name: /^(Hide|Gizle)$/ }).first(); if (!(await hide.waitFor({ timeout: 1500 }).then(() => true, () => false))) break; await hide.click(); await pause(400); }
      const feed = page.locator('[data-composer-plus-reply-feed]');
      await feed.waitFor({ timeout: 30000 });
      await until(async () => (await feed.locator('article.cp-rc').count()) > 0, 'a card', 30000);
      await until(async () => (await feed.locator('article.cp-rc').count()) >= 8, 'a page of cards', 20000).catch(() => null); await pause(1500);
      // The feed, dsh's hidden chat under it, and the long tasks since the last read.
      const state = () => page.evaluate((sid) => {
        const f = document.querySelector('[data-composer-plus-reply-feed]'); const s = document.querySelector(`[data-conversation-session="${sid}"] [data-conversation-scroll]`);
        const edge = document.querySelector(`[data-conversation-session="${sid}"] [data-chat-history]`); const lt = window.__lt.splice(0);
        const titles = [...(f?.querySelectorAll('article.cp-rc h3') ?? [])].map((h) => h.textContent);
        return { cards: titles.length, first: titles[0], last: titles.at(-1), older: f?.querySelector('[data-reply-older]') != null, top: Math.round(f?.scrollTop ?? -1), range: Math.round((f?.scrollHeight ?? 0) - (f?.clientHeight ?? 0)),
          dsh: { rows: document.querySelectorAll(`[data-conversation-session="${sid}"] [data-chat-anchor-key]`).length, top: Math.round(s?.scrollTop ?? -1), range: Math.round((s?.scrollHeight ?? 0) - (s?.clientHeight ?? 0)), edge: edge?.getAttribute('data-chat-history') ?? null, edgeButton: edge?.querySelector('button')?.disabled === false },
          longTasks: { count: lt.length, max: Math.max(0, ...lt), sum: lt.reduce((a, b) => a + b, 0) } };
      }, sid);
      // Wheel over the feed: scrollTop before and after `n` wheel steps of `dy` px (dy 0: away from the end that it is at).
      const wheel = async (dy, n = 3) => {
        if (dy === 0) { const s = await state(); dy = s.top > s.range / 2 ? -400 : 400; }
        const b = await feed.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        const before = (await state()).top; for (let i = 0; i < n; i++) { await page.mouse.wheel(0, dy); await pause(150); } await pause(400);
        return { before, after: (await state()).top, moved: (await state()).top !== before };
      };
      const older = feed.locator('[data-reply-older]');
      // 1. First view.
      const first = await state(); note(`1 first view: ${JSON.stringify(first)}`); await shot('1-ilk');
      if (first.cards < 8 && !first.older) fail(`first view: ${first.cards} card(s) and no Load earlier (OLD=${OLD} replies in the chat)`);
      if (QUIET <= 200 && first.cards < 8) fail(`first view: ${first.cards} card(s); the feed did not load dsh's older pages`);
      // Nothing to scroll yet (the newest dsh pages hold few replies): Load earlier brings the older replies (at most 5 clicks).
      for (let n = 0; n < 5 && (await state()).range <= 0 && (await older.count()) > 0; n++) {
        const c = (await state()).cards; await older.click(); await until(async () => (await state()).cards > c, 'cards after Load earlier', 20000).catch(() => null); await pause(500);
        note(`1 Load earlier click ${n + 1}: ${JSON.stringify(await state())}`);
      }
      if ((await state()).range <= 0) fail(`the feed has nothing to scroll after Load earlier (${JSON.stringify(await state())})`);
      const up = await wheel(-400); const down = await wheel(400);
      note(`1 wheel: up ${up.before} → ${up.after}, down ${down.before} → ${down.after}`);
      if (!(up.after < up.before) || !(down.after > down.before)) fail(`the wheel does not move the feed (up ${up.before} → ${up.after}, down ${down.before} → ${down.after}, range ${first.range})`);
      // 2. Load earlier: the older cards above, the cards on screen keep their place.
      if (await older.count()) {
        await feed.evaluate((f) => { f.scrollTop = 0; }); await pause(300);
        const place = () => feed.evaluate((f) => { const b = f.getBoundingClientRect(); return Object.fromEntries([...f.querySelectorAll('article.cp-rc')].filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > b.top && r.top < b.bottom; }).map((el) => [el.dataset.reply, Math.round(el.getBoundingClientRect().top)])); });
        const before = await place(); const n = (await state()).cards;
        await older.click(); await until(async () => (await state()).cards > n, 'older cards after Load earlier', 15000).catch(() => null); await pause(800);
        const after = await feed.evaluate((f, seqs) => Object.fromEntries(seqs.map((seq) => [seq, Math.round(f.querySelector(`article.cp-rc[data-reply="${seq}"]`)?.getBoundingClientRect().top ?? NaN)])), Object.keys(before));
        const moved = Math.max(0, ...Object.keys(before).map((k) => Math.abs(after[k] - before[k])));
        const s = await state(); note(`2 Load earlier: ${n} → ${s.cards} cards, cards on screen moved ${moved}px; ${JSON.stringify(s)}`); await shot('2-onceki');
        if (!(s.cards > n)) fail(`Load earlier added no card (${n} → ${s.cards})`);
        if (!(moved <= 1)) fail(`Load earlier moved the cards on screen by ${moved}px`);
      } else note('2 Load earlier: no button');
      // 3. A streaming turn and news while it runs.
      await feed.evaluate((f) => { f.scrollTop = f.scrollHeight; }); await pause(500); await state();
      await prompt('DEMO-SLOW 1'); await pause(1200);
      for (let i = 1; i <= 6; i++) { await prompt(`${NEWS} Canlı haber ${i}: örnek bir iş bitti.`); await pause(200); }
      const t0 = Date.now(); await page.locator('[data-composer-input]').first().click({ timeout: 5000 }).catch(() => {}); const clickMs = Date.now() - t0;
      const runUp = await wheel(-300, 2); await pause(1500); const held = (await state()).top;
      const run = await state(); note(`3 while a turn streams: wheel up ${runUp.before} → ${runUp.after}, 1.5 s later ${held}; click in the message box ${clickMs} ms; ${JSON.stringify(run)}`); await shot('3-tur-surerken');
      if (run.range > 0 && !(runUp.after < runUp.before)) fail(`while a turn runs the wheel does not move the feed (${runUp.before} → ${runUp.after})`);
      if (runUp.after < runUp.before && held > runUp.after + 4) fail(`while a turn runs the feed went back down after the wheel (${runUp.after} → ${held})`);
      if (run.longTasks.max > 500) fail(`a long task of ${run.longTasks.max} ms while a turn runs`);
      await until(async () => (await state()).last?.startsWith('Uzun iş 1 bitti.'), 'the streamed reply as a card', 30000).catch(() => null);
      await prompt('DEMO-REPLY 1'); await until(async () => (await state()).last === 'Yeni güncelleme 1.', 'the new reply as a card', 30000).catch(() => null);
      const fresh = await state(); note(`3 after the turn and a new reply: ${JSON.stringify(fresh)}`);
      if (fresh.last !== 'Yeni güncelleme 1.') fail(`the new reply is not the last card (${fresh.last})`);
      // 4. Sohbet → İşlem akışı → Sohbet, then a window resize.
      const tabs = page.locator('[data-conversation-tabs]').first();
      const flowTab = tabs.getByRole('tab', { name: /^(İşlem akışı|Trajectory)$/ }); const chatTab = tabs.getByRole('tab', { name: /^(Sohbet|Chat)$/ });
      if (await flowTab.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
        await flowTab.click(); await pause(1500); await chatTab.click(); await feed.waitFor({ timeout: 10000 }); await pause(2500);
        const back = await state(); const w = await wheel(0);
        note(`4 after İşlem akışı → Sohbet: ${JSON.stringify(back)}; wheel up ${w.before} → ${w.after}`); await shot('4-sekme');
        if (back.cards < 8 && !back.older) fail(`after the tab switch: ${back.cards} card(s) and no Load earlier`);
        if (back.range > 0 && !w.moved) fail(`after the tab switch the wheel does not move the feed (${w.before} → ${w.after})`);
      } else note('4 no İşlem akışı tab in this dsh');
      await page.setViewportSize({ width: 1000, height: 640 }); await pause(800); await page.setViewportSize({ width: 1360, height: 820 }); await pause(1200);
      const sized = await state(); const w2 = await wheel(0);
      note(`4 after a resize: ${JSON.stringify(sized)}; wheel ${w2.before} → ${w2.after}`); await shot('5-boyut');
      if (sized.range > 0 && !w2.moved) fail(`after a resize the wheel does not move the feed (${w2.before} → ${w2.after})`);
      if (sized.cards < 8 && !sized.older) fail(`after a resize: ${sized.cards} card(s) and no Load earlier`);
      assert.deepEqual(errors, [], 'no page errors');
      passed = !failures.some((f) => f.startsWith(`${version}:`)); console.log(`${passed ? 'PASS' : 'FAIL'} dsh ${version}`);
    } finally {
      if (!passed && page) await page.screenshot({ path: join(where.home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${where.home}`);
      await context?.close().catch(() => {});
      if (demo) { demo.child.kill('SIGTERM'); await new Promise((r) => { if (demo.child.exitCode !== null) r(); else demo.child.once('exit', r); }); }
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
if (failures.length > 0) { console.error(`FAIL\n${failures.join('\n')}`); process.exit(1); }
