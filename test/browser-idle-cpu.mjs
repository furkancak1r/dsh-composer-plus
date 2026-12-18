// Idle CPU of the Composer Plus client on each dsh given (scripts/demo-card-stack.mjs: a throwaway DSH_HOME and HOME, a
// fake model on 127.0.0.1, made-up projects and items). Headless, with Chromium's sandbox. Never the user's dsh home.
// The Damon chat with the sample data (the status panel with its cards; on dsh 0.2.2+ two tasks keep running) and nothing
// to do. Views (VIEWS=damon,running,canvas): the chat as it opens, Sürüyor unfolded, the canvas. For IDLE_S seconds
// (default 30) in each view it reads:
// - browserCpuMs: the CPU time of all browser processes (CDP SystemInfo.getProcessInfo; compositor and GPU work too);
// - the renderer's CPU time and work (CDP Performance.getMetrics: ProcessTime, TaskDuration, ScriptDuration,
//   RecalcStyleDuration, LayoutDuration, RecalcStyleCount, LayoutCount);
// - the requestAnimationFrame calls of the page, grouped by the caller's source line;
// - the DOM changes (MutationObserver), grouped by host and change;
// - the animations that run (document.getAnimations()).
// Then the same with prefers-reduced-motion: reduce. It prints one `RESULT {...}` line per view. The CPU numbers are a
// diagnostic (headless Chrome, not the desktop app; they change much from run to run). Besides any error (for example a
// timeout), the test fails:
// - on page errors, and when the canvas draws its lines again while nothing changes (`linesRedrawn`);
// - with motion, when dsh's running spinner is not shown, still changes its arc's length, its arc spans still breathe, or
//   it makes 20 or more style passes per second (Light running spinners); with reduced motion, when a running spinner
//   moves;
// - on the last dsh given (English Settings, the Damon chat open behind it), when the Light running spinners switch is not
//   on by default, or when off and on again do not remove and add its style and dsh's own arc animation.
// dsh 0.2.3-alpha.4 and later draw the spinner with spans and compositor transforms (no SVG arc; the turn is
// `state-dot-rotate`, the two arcs breathe with `state-dot-breathe-left/right`): there the switch stops the two arc
// breathing animations and the rotor still turns; off, the breathing animations run again. Measured on dsh 0.3.0-rc.2:
// on, no arc span has an animation and the rotor turns; off, every arc span has its breathing animation again and a
// visible one runs (6 arc spans, 2 breathing animations running in the measured run).
// LIGHT_SPINNERS=0 starts with the switch off (a red check: the spinner checks then fail). SHOT=1 writes the switch's
// Settings row to assets/features/lightSpinners.webp (needs cwebp).
// PAUSE=<css selector> pauses the CSS animations in the matching elements, ONLY=<css selector> all others.
// SHOTS=<folder> [TAG=<text>] writes idle-<view>-<dsh>[-TAG].png (the window) at the start of each idle window, and with
// SHOT=1 the PNG of the Settings row.
// PLAYWRIGHT=/path/to/playwright node test/browser-idle-cpu.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fakeModel, demoHome, startDemo, seed } from '../scripts/demo-card-stack.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const IDLE_S = Number(process.env.IDLE_S || 30);
const TAG = process.env.TAG ? `-${process.env.TAG}` : '';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};

/** Counts each requestAnimationFrame call of the page by its caller (the first stack line outside this wrapper). */
const countFrames = () => {
  const raf = window.requestAnimationFrame.bind(window);
  const s = { on: false, n: 0, by: {}, dom: 0, domBy: {}, lines: null, sameLines: 0 };
  window.__cpIdle = s;
  // DOM changes while idle, by the nearest Composer Plus or dsh host (a redraw that writes the same content again counts).
  new MutationObserver((records) => {
    if (!s.on) return;
    // The canvas lines drawn again with the same content: work that changes nothing (it makes the SVG and its style again).
    const lines = records.find((r) => r.type === 'childList' && r.target.classList?.contains('cp-cv-lines'))?.target;
    if (lines !== undefined) { if (lines.innerHTML === s.lines) s.sameLines += 1; s.lines = lines.innerHTML; }
    for (const r of records) {
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      const host = el?.closest?.('[data-composer-plus-todos], [data-composer-plus-reply-feed], [data-chat-flow], [data-row-key], nav, header') ?? null;
      const key = host === null ? el?.tagName?.toLowerCase() ?? '?' : `${host.tagName.toLowerCase()}${host.hasAttribute('data-composer-plus-todos') ? '[todos]' : host.hasAttribute('data-composer-plus-reply-feed') ? '[reply-feed]' : host.hasAttribute('data-chat-flow') ? '[chat-flow]' : ''}${el?.closest?.('.cp-cv-lines') ? ' svg.cp-cv-lines' : ''}`;
      const what = `${r.type}${r.attributeName ? `:${r.attributeName}` : ''} ${el?.tagName?.toLowerCase() ?? '?'}.${String(el?.className?.baseVal ?? el?.className ?? '').split(' ')[0]}`;
      s.dom += 1; s.domBy[`${key} ${what}`] = (s.domBy[`${key} ${what}`] ?? 0) + 1;
    }
  }).observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
  window.requestAnimationFrame = (cb) => {
    if (s.on) {
      s.n += 1;
      const line = (new Error().stack ?? '').split('\n').slice(2).find((l) => !/requestAnimationFrame/.test(l)) ?? '?';
      const at = line.trim().replace(/\?[^:)]*/, '').replace(/^at /, '').replace(/https?:\/\/[^/]+/, '');
      s.by[at] = (s.by[at] ?? 0) + 1;
    }
    return raf(cb);
  };
};
/** The animations that run now: animation name, the target's tag and first class, its iterations. */
const runningAnimations = (page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => {
  const el = a.effect?.target; const cls = typeof el?.className === 'string' ? el.className : el?.className?.baseVal ?? '';
  // The nearest ancestor that names the place: a sidebar row, a Composer Plus host, a labelled element.
  const place = el?.closest?.('[data-row-key], [data-composer-plus-todos], [data-chat-node-key], [id^="dsh-session-panel"], [aria-label], [data-tool]');
  const where = place == null ? '' : ` in ${place.tagName.toLowerCase()}${[...place.attributes].filter((x) => /^(data-row-key|data-composer-plus-todos|data-chat-node-key|id|aria-label|data-tool)$/.test(x.name)).map((x) => `[${x.name}="${x.value.slice(0, 60)}"]`).join('')}`;
  // Can the user see it? Hidden (visibility, display, opacity 0), out of the window, or under another element.
  const r = el?.getBoundingClientRect?.(); const host = el?.closest?.(':not(svg *)') ?? el;
  const seen = el?.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) === false ? 'hidden'
    : r === undefined || r.width === 0 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth ? 'out of view'
      : host?.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) === false ? 'covered' : 'shown';
  return `${a.animationName ?? a.constructor.name} on ${el?.tagName?.toLowerCase() ?? '?'}.${cls.split(' ')[0]}${where} ×${a.effect?.getTiming?.().iterations} (${seen})`;
}));
// dsh 0.2.2-rc.5 and later start each subagent as a managed run that returns at once (no run_in_background field), so
// the fake model ends its DEMO-RUN children at once. Here they keep running, as in a real Damon chat: the panel's
// Sürüyor cards and dsh's own rows of running chats. (dsh before 0.2.2 waits for each child: the seed times out there.)
const model = await fakeModel();
Object.defineProperty(model.state, 'background', { get: () => undefined, set: () => {} });
const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
const browserCdp = await browser.newBrowserCDPSession();
/** CPU time (ms) of every process of the browser (the page's renderer, GPU, browser, utility): compositor and GPU work
 * of an animation is not in the renderer's ProcessTime. */
const browserCpu = async () => Math.round((await browserCdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((a, p) => a + p.cpuTime, 0) * 1000);
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const where = await demoHome(model.address().port);
    let demo; let context; let passed = false; const errors = [];
    try {
      demo = await startDemo(bin, where, 3960 + index);
      await seed(demo.url, { model });
      context = await browser.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 1360, height: 820 }, colorScheme: 'light' });
      // LIGHT_SPINNERS=0 switches Light running spinners off: dsh's own spinner (the spinner checks then fail).
      const features = JSON.stringify({ autoUpdate: false, worktreeChats: false, nextPrediction: false, ...(process.env.LIGHT_SPINNERS === '0' ? { lightSpinners: false } : {}) });
      await context.addInitScript((f) => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', f); }, features);
      await context.addInitScript(countFrames);
      const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(demo.url);
      for (const name of [/^(Continue|Devam)$/, /^(Configure later|Daha sonra yapılandır)$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }).catch(() => {}); }
      }
      await page.keyboard.press('Escape');
      await page.locator('button[aria-label="Damon"]').click();
      const stack = page.locator('[data-composer-plus-todos]');
      await stack.locator('[data-composer-plus-approve="card"]').waitFor({ timeout: 30000 });
      // Move the pointer away from every button: no hover style changes in the idle window.
      await page.mouse.move(2, 2);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Performance.enable');
      const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
      // The views: the Damon chat as it opens; the same with Sürüyor unfolded (the running task cards); the canvas.
      // Sürüyor is a tab since 2026-12-15; the canvas is a row of the header's "…" menu (dsh's Menu, portaled).
      const views = { damon: async () => {}, running: async () => { const head = stack.locator('[role="tab"][data-tab="suruyor"]'); if ((await head.getAttribute('aria-selected')) !== 'true') await head.click(); await until(async () => (await head.getAttribute('aria-selected')) === 'true', 'the Sürüyor tab shows', 5000); },
        canvas: async () => { await stack.locator('[data-composer-plus-status-menu]').click(); await page.locator('[role="menuitem"][data-composer-plus-canvas-open]').click(); await page.locator('[data-composer-plus-todos][data-canvas] .cp-cv-view').waitFor({ timeout: 5000 }); } };
      for (const [name, open] of Object.entries(views).filter(([n]) => (process.env.VIEWS ?? 'damon,running,canvas').split(',').includes(n))) for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion });
        if (motion === 'no-preference') { await open(); await page.mouse.move(2, 2); }
        await pause(3000); // the panel's first reads and the page's own start work end
        // Which animation costs what: PAUSE=<css selector> pauses the CSS animations in the matching elements, ONLY=<css
        // selector> pauses every other one (a style rule: it also holds for elements drawn again later).
        for (const [key, rule] of [['PAUSE', (s) => `:is(${s}), :is(${s}) *`], ['ONLY', (s) => `*:not(:is(${s}), :is(${s}) *)`]]) {
          if (process.env[key]) await page.addStyleTag({ content: `${rule(process.env[key])}{animation-play-state:paused!important}` });
        }
        const view = `${name}-${motion === 'reduce' ? 'reduced-motion' : 'motion'}`;
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `idle-${view}-${version}${TAG}.png`) });
        const animations = await runningAnimations(page);
        await page.evaluate(() => { const s = window.__cpIdle; s.on = true; s.n = 0; s.by = {}; s.dom = 0; s.domBy = {}; s.lines = document.querySelector('.cp-cv-lines')?.innerHTML ?? null; s.sameLines = 0; });
        const before = await metrics(); const cpu0 = await browserCpu();
        await pause(IDLE_S * 1000);
        const after = await metrics(); const cpu1 = await browserCpu();
        const frames = await page.evaluate(() => { const s = window.__cpIdle; s.on = false; return { n: s.n, by: Object.entries(s.by).sort((a, b) => b[1] - a[1]).slice(0, 6), dom: s.dom, domBy: Object.entries(s.domBy).sort((a, b) => b[1] - a[1]).slice(0, 6), sameLines: s.sameLines }; });
        const ms = (key) => Math.round((after[key] - before[key]) * 1000);
        const result = { dsh: version, view, idleS: IDLE_S, browserCpuMs: cpu1 - cpu0, rendererCpuMs: ms('ProcessTime'), taskMs: ms('TaskDuration'), scriptMs: ms('ScriptDuration'),
          styleMs: ms('RecalcStyleDuration'), layoutMs: ms('LayoutDuration'), styleCount: after.RecalcStyleCount - before.RecalcStyleCount, layoutCount: after.LayoutCount - before.LayoutCount,
          rafCalls: frames.n, rafBy: frames.by, domChanges: frames.dom, domBy: frames.domBy, linesRedrawn: frames.sameLines, animations };
        console.log(`RESULT ${JSON.stringify(result)}`);
        assert.equal(frames.sameLines, 0, `${view}: the canvas lines are drawn again with the same content while idle`);
        // Light running spinners: dsh's running spinner still turns and is shown, but its arc does not change length.
        // On dsh before 0.2.3-alpha.4 the arc is an SVG stroke animation (about 60 style passes per second); since then it
        // is a span whose breathing animation is stopped too, and only the rotor turns.
        if (motion === 'no-preference') {
          assert.ok(animations.some((a) => /state-dot-(spin|rotate)\S* .*\(shown\)$/.test(a)), `${view}: a running spinner turns and is shown`);
          assert.deepEqual(animations.filter((a) => /state-dot-dash/.test(a)), [], `${view}: the spinner's arc does not change length`);
          assert.deepEqual(animations.filter((a) => /state-dot-breathe/.test(a)), [], `${view}: the spinner's arc spans do not breathe`);
          assert.ok(result.styleCount < IDLE_S * 20, `${view}: ${result.styleCount} style passes in ${IDLE_S} s (less than 20 per second)`);
        } else assert.deepEqual(animations.filter((a) => /state-dot/.test(a)), [], `${view}: with reduced motion, no running spinner moves`);
      }
      // The last dsh given: the Settings switch of Light running spinners in an English window, with the Damon chat open
      // behind it. Off: no Composer Plus style is left and dsh's own arc animation runs again; on again: the arc is still.
      // On span spinners (see the header): on, the rotor turns and no arc span has an animation; off, every arc span
      // breathes again; on again, as on.
      // SHOT=1: the row's picture; the clip shows only the row, not the demo data → assets/features/lightSpinners.webp
      // (needs cwebp). With SHOTS, its PNG stays there too.
      if (index === process.argv.length - 3) {
        const en = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 820 }, deviceScaleFactor: 2 });
        try {
          await en.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"nextPrediction":false}'); });
          const p = await en.newPage(); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(demo.url);
          for (const name of [/^Continue$/, /^Configure later$/]) { const b = p.getByRole('button', { name }); if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) await b.click(); }
          await p.keyboard.press('Escape');
          await p.locator('button[aria-label="Damon"]').click(); await p.locator('[data-composer-plus-todos]').waitFor({ timeout: 30000 });
          const direct = p.getByRole('button', { name: 'Settings', exact: true });
          if (await direct.isVisible()) await direct.click(); else { await p.getByRole('button', { name: 'Account menu', exact: true }).click(); await p.getByRole('menuitem', { name: /^Settings/ }).click(); }
          await p.getByText('Composer Plus', { exact: true }).click();
          const sw = p.locator('[data-composer-plus-settings]').getByRole('switch', { name: 'Light running spinners', exact: true }); await sw.waitFor();
          assert.equal(await sw.getAttribute('aria-checked'), 'true', 'Light running spinners is on by default');
          const row = sw.locator('xpath=..');
          if (process.env.SHOT) {
            // The row's thumbnail is this picture itself: hide it in the picture.
            await row.locator('[data-composer-plus-shot]').evaluate((el) => { el.style.visibility = 'hidden'; });
            await row.scrollIntoViewIfNeeded(); await p.mouse.move(5, 815); await pause(400);
            const box = await row.boundingBox(); const clip = { x: box.x - 12, y: box.y - 4, width: box.width + 24, height: box.height + 8 };
            const png = join(process.env.SHOTS ?? where.home, `settings-lightSpinners-${version}${TAG}.png`); await p.screenshot({ path: png, clip });
            execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(Math.round(clip.width * 1.25)), '0', png, '-o', fileURLToPath(new URL('../assets/features/lightSpinners.webp', import.meta.url))]);
          }
          // The arcs of dsh's running spinners: the animation that their style gives, the count of arc animations that run
          // (a spinner in a hidden part runs none) and the Composer Plus style elements. Span spinners (no SVG arcs): their
          // count, whether one of their animations runs, the breathing arc spans (the two clipped spans of a spinner), their
          // computed animation name and how many of their animations run.
          const arcs = () => p.evaluate(() => { const all = [...document.querySelectorAll('svg[data-state="ongoing"] > g > circle:last-child')];
            const spans = [...document.querySelectorAll('span[data-state="ongoing"]')];
            const breathing = spans.flatMap((s) => [...s.querySelectorAll('span[data-side] > span')]);
            return { styles: document.querySelectorAll('style[data-composer-plus-light-spinners]').length, arcs: all.map((c) => getComputedStyle(c).animationName),
              running: all.flatMap((c) => c.getAnimations()).filter((a) => a.playState === 'running').length, spans: spans.length,
              spansTurn: spans.flatMap((s) => s.getAnimations({ subtree: true })).some((a) => a.playState === 'running'),
              arcSpans: breathing.length, arcNames: breathing.map((c) => getComputedStyle(c).animationName),
              breathing: breathing.flatMap((c) => c.getAnimations()).filter((a) => a.playState === 'running').length }; });
          const on = await arcs();
          const svg = on.arcs.length > 0; // else dsh's span spinner (see the header)
          assert.ok(svg ? on.styles === 1 && on.arcs.every((a) => a === 'none') && on.running === 0
            : on.spans > 0 && on.styles === 1 && on.spansTurn && on.arcSpans > 0 && on.breathing === 0 && on.arcNames.every((a) => a === 'none'),
            `on: one style, ${svg ? 'the arcs are still' : 'the span spinners turn, their arc spans do not breathe'} ${JSON.stringify(on)}`);
          await sw.click(); await pause(300);
          const off = await arcs();
          assert.equal(await sw.getAttribute('aria-checked'), 'false');
          assert.ok(svg ? off.styles === 0 && off.arcs.length === on.arcs.length && off.arcs.every((a) => /state-dot-dash/.test(a)) && off.running > 0
            : off.styles === 0 && off.spans === on.spans && off.spansTurn && off.arcSpans === on.arcSpans && off.breathing > 0 && off.arcNames.every((a) => /state-dot-breathe/.test(a)),
            `off: no style left, ${svg ? "dsh's own arc animation runs" : 'the span spinners turn and their arc spans breathe'} ${JSON.stringify(off)}`);
          await sw.click(); await pause(300);
          assert.deepEqual(await arcs(), on, 'on again: as before');
        } finally { await en.close(); }
      }
      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
      console.log(`PASS ${bin}`);
    } catch (error) {
      console.error(`kept for inspection: ${where.home}; page errors: ${JSON.stringify(errors)}`);
      throw error;
    } finally {
      await context?.close();
      demo?.child.kill('SIGTERM'); await new Promise((resolve) => { if (!demo || demo.child.exitCode !== null) resolve(); else { demo.child.once('exit', resolve); setTimeout(resolve, 5000); } });
      if (passed) await rm(where.home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); model.close(); }
