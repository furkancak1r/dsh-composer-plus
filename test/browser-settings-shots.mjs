// Isolated real-app check: every feature row in Settings → Composer Plus shows its screenshot thumbnail, and every
// thumbnail image loads from the Host route. No model, never the normal DSH_HOME.
// It also checks the On/off filter (All / On / Off next to Search features) and the Category menu, with the keyboard. SHOT=1
// writes assets/features/featureFilter.webp and categoryFilter.webp (English UI, no projects).
// PLAYWRIGHT=/path/to/playwright node test/browser-settings-shots.mjs /path/to/dsh/lib/bin.js [...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Since 0.2.1-alpha.3 the web app has dsh's account menu (Settings is its first item) in place of the Settings button.
const openSettings = async (page) => {
  const direct = page.getByRole('button', { name: 'Settings', exact: true });
  if (await direct.isVisible()) return direct.click();
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('menuitem', { name: /^Settings/ }).click();
};
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
try {
  for (const bin of process.argv.slice(2)) {
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-shots-check-')));
    const profile = join(home, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'shots-check', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    await writeFile(join(profile, 'cordis.patch.yml'), '- id: ui-settings-general\n  name: "@deepseek-ai/dsh-client-ui-settings-general"\n  config:\n    welcomeNoticeVersion: 2026-09-28.1\n');
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3199', '--no-open'], { cwd: home, env: { ...process.env, DSH_HOME: home, npm_config_cache: join(tmpdir(), 'npm-cache') }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; let context; let passed = false;
    try {
      for (let i = 0; i < 160 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 } });
      await context.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"planToggle":false}'); });
      const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      for (const name of ['Continue', 'Configure later']) { const b = page.getByRole('button', { name, exact: true }); if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) await b.click(); }
      // 0.2.1-alpha.3+ opens a "Get started" sign-in dialog instead (no model here): close it.
      const close = page.getByRole('dialog', { name: 'Get started' }).getByRole('button', { name: 'Close', exact: true });
      if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
      await openSettings(page);
      await page.getByText('Composer Plus', { exact: true }).click();
      const settings = page.locator('[data-composer-plus-settings]'); await settings.waitFor();
      // Every row with a switch (one per feature) also holds a thumbnail; every thumbnail image decodes.
      const report = await settings.evaluate(async (root) => {
        // Only the row's own switch: a row can hold a sub-setting switch (Morning summary under the status panel).
        const rows = [...root.querySelectorAll(':scope > * > [role="switch"]')].map((s) => s.parentElement);
        const shots = [...root.querySelectorAll('[data-composer-plus-shot] img')];
        // The thumbnails load lazily: rows below the fold never start. Ask each one to load now, then wait.
        for (const img of shots) img.loading = 'eager';
        await Promise.all(shots.map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
        return {
          rows: rows.length,
          missing: rows.filter((row) => row.querySelector('[data-composer-plus-shot]') === null).map((row) => row.innerText.split('\n')[0]),
          broken: shots.filter((img) => img.naturalWidth === 0).map((img) => img.closest('[data-composer-plus-shot]').getAttribute('data-composer-plus-shot')),
          update: root.querySelector('[data-composer-plus-update] [data-composer-plus-shot]') !== null,
          language: root.querySelector('[data-composer-plus-language] [data-composer-plus-shot]') !== null,
          // "How to use it": each feature row links its feature page row (English UI → docs/features/en.md).
          help: rows.map((row) => row.querySelector('[data-composer-plus-help]')).map((a) => a && { id: a.dataset.composerPlusHelp, href: a.href, target: a.target, rel: a.rel, label: a.getAttribute('aria-label') }),
          languageHelp: root.querySelector('[data-composer-plus-language] [data-composer-plus-help="language"]')?.href ?? null,
        };
      });
      assert.equal(report.languageHelp, 'https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-language', 'the Application language row has a ? link too');
      assert.ok(report.rows >= 20, `all feature rows rendered (${report.rows})`);
      assert.deepEqual(report.missing, [], 'every feature row has a screenshot');
      assert.deepEqual(report.broken, [], 'every screenshot loads');
      assert.ok(report.update && report.language, 'the update and language rows have one too');
      assert.ok(report.help.every(Boolean), 'every feature row has a ? link');
      for (const h of report.help) {
        assert.equal(h.href, `https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-${h.id.toLowerCase()}`, `${h.id}: the link opens its feature page row`);
        assert.equal(h.target, '_blank'); assert.equal(h.rel, 'noopener noreferrer'); assert.match(h.label, /^How to use it: .+ \(opens on GitHub\)$/);
      }
      // On/off filter: Off shows only rows whose switch is off, On only rows whose switch is on, All every row again.
      const states = () => settings.evaluate((root) => [...root.querySelectorAll(':scope > * > [role="switch"]')].map((s) => s.getAttribute('aria-checked')));
      const group = settings.locator('[data-composer-plus-filter-group]');
      assert.equal(await group.getAttribute('role'), 'group'); assert.equal(await group.getAttribute('aria-label'), 'Filter by switch state');
      const all = await states(); const offCount = all.filter((x) => x === 'false').length;
      assert.equal(all.length, report.rows); assert.ok(offCount >= 2, `some rows are off (${offCount})`);
      await group.getByRole('button', { name: 'Off', exact: true }).click();
      let now = await states();
      assert.equal(now.length, offCount, 'Off: only the switched-off rows'); assert.ok(now.every((x) => x === 'false'));
      assert.equal(await settings.locator('[data-composer-plus-language]').count(), 0, 'Off hides the language row');
      assert.equal(await group.getByRole('button', { name: 'Off', exact: true }).getAttribute('aria-pressed'), 'true');
      // Switching a row on under Off: the row stays and its switch keeps the focus; Off again hides it.
      const plan = settings.getByRole('switch', { name: 'Shift+Tab plan mode', exact: true });
      await plan.click();
      assert.equal(await plan.getAttribute('aria-checked'), 'true'); assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Shift+Tab plan mode', 'the focus stays on the switched row');
      await group.getByRole('button', { name: 'Off', exact: true }).click();
      assert.equal(await plan.count(), 0, 'Off again hides the row that is now on'); assert.equal((await states()).length, offCount - 1);
      await group.getByRole('button', { name: 'On', exact: true }).click();
      now = await states(); assert.equal(now.length, all.length - offCount + 1, 'On: only the switched-on rows'); assert.ok(now.every((x) => x === 'true'));
      // Keyboard: Tab from the search box reaches All, and the focused button shows a focus ring.
      await settings.locator('input[type="search"]').focus(); await page.keyboard.press('Tab');
      const ring = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); return { filter: el?.dataset.composerPlusFilter, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadow: cs.boxShadow }; });
      assert.equal(ring.filter, 'all', 'Tab from the search box goes to All'); assert.ok(ring.outline, `the focused filter button shows a focus ring (${JSON.stringify(ring)})`);
      await group.getByRole('button', { name: 'Off', exact: true }).click();
      if (process.env.SHOT && bin === process.argv[2]) {
        await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement?.blur());
        const top = await settings.boundingBox(); const png = join(tmpdir(), `featureFilter-${process.pid}.png`);
        await page.screenshot({ path: png, clip: { x: top.x - 8, y: top.y - 4, width: Math.min(900, top.width + 16), height: 420 } });
        const out = join(repo, 'assets/features/featureFilter.webp');
        execFileSync('cwebp', ['-quiet', '-q', '78', png, '-o', out]); await rm(png, { force: true });
        console.log(`shot: assets/features/featureFilter.webp ${(await stat(out)).size} bytes`);
      }
      await group.getByRole('button', { name: 'All', exact: true }).click();
      assert.equal((await states()).length, all.length, 'All shows every row again');
      // Category filter, with the keyboard only: Tab from Off reaches the Category button, Enter opens dsh's menu, the
      // arrows and Enter pick Composer and queue. Only its rows show and no switch changes; All shows every row again.
      const before = await states();
      const category = settings.locator('[data-composer-plus-category]');
      assert.equal(await category.getAttribute('aria-haspopup'), 'menu');
      assert.equal(await settings.getByRole('button', { name: 'Category All', exact: true }).count(), 1, 'its accessible name is the label and the picked category');
      await group.getByRole('button', { name: 'Off', exact: true }).focus(); await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.composerPlusCategory), 'all', 'Tab reaches the Category button');
      await page.keyboard.press('Enter');
      const item = page.getByRole('menuitem', { name: 'Composer and queue' }).or(page.getByRole('menuitemradio', { name: 'Composer and queue' })).first();
      await item.waitFor();
      for (let i = 0; i < 12 && !(await item.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))); i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('[data-composer-plus-category]')?.dataset.composerPlusCategory === 'composer');
      const names = await settings.evaluate((root) => [...root.querySelectorAll(':scope > * > [role="switch"]')].map((s) => s.getAttribute('aria-label')));
      assert.deepEqual(names, ['Project name in the composer', 'One-click Continue', 'Resume after restart', 'Resume after an AIProxy outage', 'Input history', 'Shift+Tab plan mode', 'Keep composer focus', 'Long paste as file', 'Queue drag-and-drop', 'Edit queued message in place', 'Send after Stop goes first', 'Project search in a new chat', 'Default workspace for New session', 'Next message prediction', 'Complete while typing', 'Improve prompt', 'Branch per chat', 'Clean up merged worktrees'], 'Composer and queue: only its rows');
      assert.equal(await settings.locator('[data-composer-plus-language]').count(), 0, 'the language row is in App, devices and backup');
      assert.equal(await settings.getByRole('button', { name: 'Category Composer and queue', exact: true }).count(), 1, 'the name follows the pick');
      if (process.env.SHOT && bin === process.argv[2]) {
        await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement?.blur());
        const top = await settings.boundingBox(); const png = join(tmpdir(), `categoryFilter-${process.pid}.png`);
        await page.screenshot({ path: png, clip: { x: top.x - 8, y: top.y - 4, width: Math.min(900, top.width + 16), height: 420 } });
        const out = join(repo, 'assets/features/categoryFilter.webp');
        execFileSync('cwebp', ['-quiet', '-q', '78', png, '-o', out]); await rm(png, { force: true });
        console.log(`shot: assets/features/categoryFilter.webp ${(await stat(out)).size} bytes`);
      }
      await category.click(); await page.getByRole('menuitem', { name: 'All', exact: true }).or(page.getByRole('menuitemradio', { name: 'All', exact: true })).first().click();
      assert.deepEqual(await states(), before, 'All: every row again, and every switch has its value');
      // Switch the UI to Türkçe: the links follow it to docs/features/tr.md.
      await page.locator('[data-composer-plus-language] button[aria-haspopup="menu"]').click();
      await page.getByRole('menuitem', { name: 'Türkçe' }).or(page.getByRole('menuitemradio', { name: 'Türkçe' })).or(page.getByRole('option', { name: 'Türkçe' })).first().click();
      await page.waitForFunction(() => document.querySelector('[data-composer-plus-help="changesPanel"]')?.href.includes('/docs/features/tr.md#feature-changespanel'), null, { timeout: 10000 });
      const trLabel = await page.locator('[data-composer-plus-help="changesPanel"]').getAttribute('aria-label');
      assert.match(trLabel, /^Nasıl kullanılır: .+ \(GitHub’da açılır\)$/, 'the label follows the language too');
      assert.equal(await page.locator('[data-composer-plus-language] [data-composer-plus-help="language"]').getAttribute('href'),
        'https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-language', 'the language row follows the language too');
      // Keyboard: the language row's ? link can take the focus (it is a real link with a name).
      await page.locator('[data-composer-plus-language] [data-composer-plus-help="language"]').focus();
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.composerPlusHelp), 'language', 'the ? link takes the keyboard focus');
      assert.deepEqual(errors, [], 'no browser exceptions');
      passed = true;
      console.log(`PASS ${bin}: ${report.rows} feature rows, each with a loading screenshot and a ? link to its feature page row (docs/features/en.md, then docs/features/tr.md in Türkçe); the language row has its ? link too; update and language rows have a screenshot; the On/off filter shows ${offCount} off rows, keeps a switched row and its focus, and reaches All with Tab; the Category menu (keyboard) shows only Composer and queue and keeps every switch`);
    } finally {
      await context?.close();
      await writeFile(join(home, 'server.log'), log); // the token stays inside the temporary home, never stdout
      child.kill('SIGTERM'); await new Promise((resolve) => { child.once('exit', resolve); setTimeout(resolve, 3000); });
      if (passed && !process.env.KEEP) await rm(home, { recursive: true, force: true }); else console.error(`kept for inspection: ${home}`);
    }
  }
} finally { await browser.close(); }
