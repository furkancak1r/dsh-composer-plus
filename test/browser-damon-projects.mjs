// Real-app check of the Damon project exclusion on each dsh given: a throwaway DSH_HOME and HOME, made-up projects
// (acme-web, weather-cli), English UI, headless. No model call: the test only reads and clicks the project switches.
// 1. The sidebar project rows carry a Damon marker: acme-web reports, weather-cli is off (the saved project list).
// 2. A click on the marker switches the whole project: the Host file changes and the marker says so.
// 3. Settings → Composer Plus → Assistant news lists every project; its switch changes the same state as the row.
// 4. Switching Assistant news off removes the markers and the project list.
// PLAYWRIGHT=/path/to/playwright node test/browser-damon-projects.mjs /path/to/dsh/lib/bin.js [...]
// PORT=<port> uses another port than 3215.
// SHOT=1 also writes assets/features/assistantNotify.webp (English UI, made-up projects).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, realpath, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};

const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
let shotDone = false;
try {
  for (const bin of process.argv.slice(2)) {
    console.log(`dsh ${JSON.parse(await readFile(join(bin, '../../package.json'), 'utf8')).version}`);
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-damon-')));
    const dshHome = join(home, '.dsh');
    const profile = join(dshHome, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'damon-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    await writeFile(join(profile, 'cordis.patch.yml'), '[]\n');
    // Two made-up projects.
    const projects = {}; const table = {};
    for (const name of ['acme-web', 'weather-cli']) {
      const dir = join(home, 'projects', name); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'README.md'), `# ${name}\n`);
      projects[name] = randomUUID(); const now = new Date().toISOString();
      table[projects[name]] = { path: dir, title: name, sessionIds: [], createdAt: now, updatedAt: now };
    }
    const weather = table[projects['weather-cli']].path;
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: Object.values(projects), archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: projects['acme-web'] }, tables: { workspaces: table } }));
    const storage = join(dshHome, 'storages/dsh-composer-plus'); await mkdir(storage, { recursive: true });
    await writeFile(join(storage, 'assistant-notify.json'), JSON.stringify({ on: true, scope: 'all' }));
    const excluded = () => JSON.parse(readFileSyncSafe(join(storage, 'assistant-notify-chats.json')))?.projects?.[weather] !== undefined;
    await writeFile(join(storage, 'assistant-notify-chats.json'), JSON.stringify({ off: {}, projects: { [weather]: Date.now() } }));
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', process.env.PORT || '3215', '--no-open'], { cwd: join(home, 'projects', 'acme-web'),
      env: { ...process.env, HOME: home, DSH_HOME: dshHome, TZ: 'Europe/Istanbul', COMPOSER_PLUS_TRASH: 'folder', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; let context; let page;
    const note = (line) => console.log(`  ${line}`);
    try {
      for (let i = 0; i < 200 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, `test server URL available (${log.slice(-400)})`);
      context = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false}'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      for (const name of [/^Continue$/, /^Configure later$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
      }
      const close = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
      if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
      await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
      const settings = async () => {
        const direct = page.getByRole('button', { name: 'Settings', exact: true });
        if (await direct.isVisible()) await direct.click();
        else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
        await page.getByText('Composer Plus', { exact: true }).click();
        await page.locator('[data-composer-plus-settings]').waitFor();
      };
      const back = async () => {
        const overlay = page.locator('[class*="_overlay"]').filter({ has: page.locator('[data-composer-plus-settings]') });
        const button = overlay.getByRole('button', { name: /^Close$/ });
        if (await button.count()) await button.first().click(); else await page.keyboard.press('Escape');
        await overlay.waitFor({ state: 'detached' }); await pause(400);
      };
      const rowOf = (name) => page.locator('[data-row-key^="workspace:"]').filter({ hasText: name }).first();
      const markerOf = (name) => rowOf(name).locator('[data-composer-plus-damon-project-row]');
      const stateOf = async (name) => markerOf(name).getAttribute('data-composer-plus-damon-project-row');

      // 1. The saved project list reaches the sidebar rows.
      await until(async () => (await markerOf('weather-cli').count()) === 1 && (await markerOf('acme-web').count()) === 1, 'both project markers');
      assert.equal(await stateOf('weather-cli'), 'off', 'the saved project is off');
      assert.equal(await stateOf('acme-web'), 'on', 'the other project reports');
      note('1: sidebar markers show acme-web on, weather-cli off');

      // 2. A marker click switches the whole project, and the Host file follows.
      await markerOf('weather-cli').click();
      await until(async () => (await stateOf('weather-cli')) === 'on', 'the row switches the project on');
      await until(async () => !excluded(), 'the Host file drops the project');
      await markerOf('weather-cli').click();
      await until(async () => (await stateOf('weather-cli')) === 'off', 'the row switches it off again');
      await until(async () => excluded(), 'the Host file holds it again');
      note('2: a row click writes the same project list');

      // 3. The Settings list shows the same state and changes it through the same route.
      await settings();
      const list = page.locator('[data-composer-plus-notify-projects]');
      await list.waitFor({ timeout: 10000 });
      const itemOf = (name) => list.locator(':scope > div').filter({ hasText: name }).first();
      const buttonOf = (name) => itemOf(name).getByRole('button');
      assert.equal(await buttonOf('weather-cli').getAttribute('aria-pressed'), 'true', 'Settings shows weather-cli off');
      assert.equal(await buttonOf('acme-web').getAttribute('aria-pressed'), 'false', 'Settings shows acme-web on');
      if (process.env.SHOT && !shotDone) {
        await list.scrollIntoViewIfNeeded();
        const png = join(home, 'assistantNotify.png');
        await list.screenshot({ path: png });
        execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '960', '0', png, '-o', join(repo, 'assets/features/assistantNotify.webp')]);
        shotDone = true; note('SHOT: assets/features/assistantNotify.webp');
      }
      await buttonOf('weather-cli').click();
      await until(async () => !excluded(), 'Settings switches the project on');
      await back();
      await until(async () => (await stateOf('weather-cli')) === 'on', 'the sidebar follows the Settings switch');
      note('3: the Settings project list and the row share one state');

      // 4. The feature switch takes the markers and the list away.
      await settings();
      const news = page.getByRole('switch', { name: 'Assistant news from chats', exact: true });
      await news.click();
      await until(async () => (await news.getAttribute('aria-checked')) === 'false', 'Assistant news off');
      assert.equal(await page.locator('[data-composer-plus-notify-projects]').count(), 0, 'the project list goes');
      await back();
      await until(async () => (await page.locator('[data-composer-plus-damon-project-row]').count()) === 0, 'the markers go');
      note('4: switching Assistant news off removes the markers and the list');
      assert.deepEqual(errors, [], 'no page errors');
    } finally {
      await context?.close().catch(() => {});
      child.kill('SIGTERM');
      await Promise.race([new Promise((r) => child.once('exit', r)), pause(5000)]);
      if (child.exitCode === null) child.kill('SIGKILL');
    }
  }
} finally {
  await browser.close();
}
console.log('browser-damon-projects: ok');
function readFileSyncSafe(path) { try { return readFileSync(path, 'utf8'); } catch { return ''; } }
