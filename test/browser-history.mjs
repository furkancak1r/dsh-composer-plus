// Real-app check of input history (↑/↓ in the composer).
// PLAYWRIGHT=/path/to/playwright node test/browser-history.mjs /path/to/dsh/lib/bin.js [...]
//   Isolated: own DSH_HOME, a fake model, a made-up project; never the normal profile. On each dsh:
//   1. Default switches. dsh 0.2.3 and later recall the sent prompts themselves (keymap.ts `recallHistory`), so Composer
//      Plus Input history is off there: in an empty composer each ↑/↓ press steps one prompt and only dsh's handler takes
//      the key. On an older dsh, Composer Plus takes it. A filled or an edited draft keeps the normal caret keys, and the
//      stored switches do not change.
//   2. Input history switched on (stored true): Composer Plus takes each recall key alone, also on dsh 0.2.3 and later.
// node test/browser-history.mjs '<dsh web URL with ?token=...>'
//   Step 2 only, against a running throwaway dsh web (DSH_HOME=...): it replaces the stored switches and sends test
//   messages to the current chat.
// HISTORY_SHOTS=/some/folder writes one screenshot per step there (never into assets/), and (with dsh lib/bin.js paths
// only) one of the Input history row in Settings → Composer Plus before the steps. PLUGIN=<another checkout> runs that
// checkout's code (a before picture; dsh lib/bin.js paths only). Use one shots folder per checkout: the names have only
// the dsh version.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, symlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? `${process.env.HOME}/.dsh/local/playwright-mcp/node_modules/playwright`);
const args = process.argv.slice(2);
if (args.length === 0) throw Error('usage: node test/browser-history.mjs <dsh lib/bin.js> [...] | <dsh web URL with ?token=...>');
const repo = resolve(process.env.PLUGIN || fileURLToPath(new URL('..', import.meta.url)));
if (process.env.PLUGIN) await stat(join(repo, 'client.js')); // a wrong PLUGIN fails here with its path
const shots = process.env.HISTORY_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const KEY = 'dsh-composer-plus.features';

/** Init script: the stored switches, and which handler took each ↑/↓. Composer Plus stops the key in the capture phase on
 * the composer seat, so the document's bubble listener never sees it; dsh's editor only marks it (defaultPrevented);
 * with neither, it is a normal caret key. */
function setup([key, features]) {
  if (window !== window.top) return;
  // Once per tab: a reload keeps what the page stored since.
  if (sessionStorage.getItem('history-test-setup') === null) { localStorage.setItem(key, features); sessionStorage.setItem('history-test-setup', '1'); }
  window.__arrows = [];
  const arrow = (e) => e.key === 'ArrowUp' || e.key === 'ArrowDown';
  document.addEventListener('keydown', (e) => { if (arrow(e)) window.__arrows.push('composer-plus'); }, true);
  document.addEventListener('keydown', (e) => { if (arrow(e)) window.__arrows[window.__arrows.length - 1] = e.defaultPrevented ? 'dsh' : 'none'; });
}

function composer(page) {
  const input = page.locator('[data-composer-input]');
  const draft = async () => (await input.innerText()).replace(/\n$/, '');
  /** Presses a key; gives the draft after it and the handler that took the key (the key must reach the document). */
  const press = async (key) => {
    const before = await page.evaluate(() => window.__arrows.length);
    await page.keyboard.press(key); await pause(150);
    const arrows = await page.evaluate(() => window.__arrows);
    assert.equal(arrows.length, before + 1, `${key}: one key event on the document`);
    return [await draft(), arrows.at(-1)];
  };
  const clear = async () => { await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); };
  /** Sends the lines as one message; waits for the answer number `done` (fake model) or for the sent text. */
  const send = async (lines, done) => {
    await input.click();
    for (const [i, line] of lines.entries()) {
      if (i > 0) await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(line);
    }
    await page.keyboard.press('Enter');
    if (done === undefined) await page.waitForFunction((t) => document.querySelector('[data-conversation-content]')?.innerText.includes(t), lines.at(-1));
    else await page.waitForFunction((n) => (document.body.innerText.match(/Done\./g) ?? []).length >= n, done, { timeout: 20000 });
    await pause(500);
  };
  const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
  return { input, press, clear, send, shot };
}

/** Input history switched on: Composer Plus takes each recall key alone (dsh's own recall has no caret walk in a
 * multi-line prompt, so a second handler on the same key shows as a skipped step). */
async function ownRecall(page, c, done, name) {
  await c.send(['h1'], done?.[0]);
  await c.send(['h2'], done?.[1]);
  await c.send(['l1', 'l2'], done?.[2]);
  await c.input.click();
  const ours = async (key, want, message) => assert.deepEqual(await c.press(key), [want, 'composer-plus'], message);
  await ours('ArrowUp', 'l1\n\nl2', 'newest entry first');
  await c.shot(`${name}-switch-on`);
  assert.equal((await c.press('ArrowUp'))[0], 'l1\n\nl2', 'multi-line: caret walks to line 1 first');
  await ours('ArrowUp', 'h2');
  await ours('ArrowUp', 'h1');
  await ours('ArrowUp', 'h1', 'stays on the oldest entry');
  await ours('ArrowDown', 'h2');
  await ours('ArrowDown', 'l1\n\nl2');
  await ours('ArrowDown', '', 'past the newest entry: empty prompt');
  await c.press('ArrowUp');
  await c.press('ArrowUp');
  await ours('ArrowUp', 'h2');
  await page.keyboard.type('!');
  assert.equal((await c.press('ArrowUp'))[0], 'h2!', 'an edited draft keeps normal caret keys');
  await c.clear();
  await page.keyboard.type('/');
  await page.locator('[data-trigger-menu]').waitFor();
  assert.equal((await c.press('ArrowUp'))[0], '/', 'an open slash menu owns the arrows');
}

const dismiss = async (page) => {
  for (const name of ['Continue', 'Configure later']) {
    const b = page.getByRole('button', { name, exact: true });
    if (await b.waitFor({ timeout: 3000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'detached' }).catch(() => {}); }
  }
};

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
let fake;
try {
  if (/^https?:\/\//.test(args[0])) {
    const page = await browser.newPage({ locale: 'en-US' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(setup, [KEY, JSON.stringify({ autoUpdate: false, inputHistory: true })]);
    await page.goto(args[0]);
    await dismiss(page);
    await ownRecall(page, composer(page), undefined, 'url');
    assert.deepEqual(errors, []);
    console.log('composer history: OK');
  } else {
    // Fake OpenAI-compatible model: every answer is "Done."; title requests get a short title.
    fake = createServer((req, res) => {
      let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
        if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
        const last = (JSON.parse(body).messages ?? []).at(-1);
        const text = /session title/i.test(JSON.stringify(last?.content)) ? 'History check' : 'Done.';
        const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`;
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.end(chunk({ role: 'assistant', content: text }) + chunk({}, 'stop') + 'data: [DONE]\n\n');
      });
    }).listen(0, '127.0.0.1');
    await new Promise((r) => fake.once('listening', r));
    const fakePort = fake.address().port;
    for (const bin of args) {
      const version = JSON.parse(await readFile(join(dirname(bin), '..', 'package.json'), 'utf8')).version;
      const [major, minor, patch] = version.split(/[-+]/)[0].split('.').map(Number);
      const native = major > 0 || minor > 2 || (minor === 2 && patch >= 3); // dsh 0.2.3 and later recall prompts themselves
      const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-history-')));
      const profile = join(home, 'profiles/web');
      await mkdir(join(profile, 'node_modules'), { recursive: true });
      await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
      await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'history-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
      await writeFile(join(profile, 'cordis.yml'), '[]\n');
      await writeFile(join(profile, 'cordis.patch.yml'), `- id: ui-settings-general
  name: "@deepseek-ai/dsh-client-ui-settings-general"
  config:
    welcomeNoticeVersion: 2026-09-28.1
- id: llm-pi-ai
  config:
    providers:
      demo:
        displayName: Demo
        api: openai-completions
        baseURL: http://127.0.0.1:${fakePort}/v1
        apiKeyEnv: DEMO_KEY
        retryPolicy: { mode: normal, maxRetries: 0 }
        models:
          - { id: demo, name: Demo model, contextWindow: 100000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
      const project = join(home, 'projects', 'acme-web'); await mkdir(project, { recursive: true });
      const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3191', '--no-open'], { cwd: project, env: { ...process.env, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache') }, stdio: ['ignore', 'pipe', 'pipe'] });
      let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
      const errors = []; let context; let page; let passed = false;
      try {
        for (let i = 0; i < 200 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
        const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
        /** A new browser profile with these stored switches, in a new chat. */
        const open = async (features) => {
          context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 } });
          await context.addInitScript(setup, [KEY, features]);
          page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
          await page.goto(url);
          await dismiss(page);
          await page.locator('[data-composer-input]').waitFor();
          await page.locator('button:visible', { hasText: 'New Session' }).first().click(); await pause(600);
          return composer(page);
        };

        // 1. Default switches: one handler, one prompt per press.
        const plain = '{"autoUpdate":false}';
        if (shots) { // the Input history row of Settings → Composer Plus (switch and note), in its own browser profile
          await open(plain);
          const direct = page.getByRole('button', { name: 'Settings', exact: true });
          if (await direct.isVisible()) await direct.click();
          else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
          await page.getByText('Composer Plus', { exact: true }).click();
          const sw = page.locator('[data-composer-plus-settings]').getByRole('switch', { name: 'Input history', exact: true });
          await sw.waitFor({ timeout: 10000 }); await sw.evaluate((el) => el.scrollIntoView({ block: 'center' })); await pause(300);
          const box = await sw.evaluate((el) => { let p = el.parentElement; while (p.parentElement !== null && p.parentElement.querySelectorAll('[role="switch"]').length === 1) p = p.parentElement; const r = p.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
          await page.screenshot({ path: join(shots, `${version}-settings-row.png`), clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 8), width: box.width + 16, height: box.height + 16 } });
          await context.close(); context = undefined;
        }
        let c = await open(plain);
        const boot = await page.evaluate(() => globalThis.__DSH_BOOT__?.release?.version ?? null);
        if (native) assert.equal(boot, version, 'the page has the dsh version (Input history finds dsh\'s own recall by it)');
        for (const [i, text] of ['h1', 'h2', 'h3'].entries()) await c.send([text], i + 1);
        await c.input.click();
        const by = native ? 'dsh' : 'composer-plus';
        const step = async (key, want, message) => assert.deepEqual(await c.press(key), [want, by], message);
        await step('ArrowUp', 'h3', 'empty composer: ↑ shows the newest prompt');
        await c.shot(`${version}-default-empty`);
        await step('ArrowUp', 'h2', 'one prompt per press');
        await step('ArrowUp', 'h1');
        await step('ArrowDown', 'h2');
        await step('ArrowDown', 'h3');
        await step('ArrowDown', '', 'past the newest prompt: empty composer');
        await page.keyboard.type('draft');
        assert.deepEqual(await c.press('ArrowUp'), ['draft', 'none'], 'a filled composer keeps the normal caret keys');
        await c.shot(`${version}-default-filled`);
        await c.clear();
        await step('ArrowUp', 'h3');
        await page.keyboard.type('!');
        assert.deepEqual(await c.press('ArrowUp'), ['h3!', 'none'], 'an edited prompt keeps the normal caret keys');
        assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), plain, 'the default writes no stored switch');
        await context.close(); context = undefined;

        // 2. Input history switched on.
        const on = '{"autoUpdate":false,"inputHistory":true}';
        c = await open(on);
        await ownRecall(page, c, [1, 2, 3], version);
        assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), on, 'the stored choice stays');
        assert.deepEqual(errors, [], 'no browser exceptions');
        passed = true;
        console.log(`PASS ${bin} (dsh ${version}, page version ${boot}): default ↑/↓ by ${by}, switch on by composer-plus`);
      } catch (error) {
        if (page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
        console.error(`kept for inspection: ${home}; page errors: ${JSON.stringify(errors)}`);
        throw error;
      } finally {
        await context?.close().catch(() => {});
        await writeFile(join(home, 'server.log'), log); // the token stays inside the temporary home, never stdout
        child.kill('SIGTERM'); await new Promise((resolve) => { child.once('exit', resolve); setTimeout(resolve, 3000); });
        if (passed && !process.env.KEEP) await rm(home, { recursive: true, force: true });
      }
    }
  }
} finally { await browser.close(); fake?.close(); }
