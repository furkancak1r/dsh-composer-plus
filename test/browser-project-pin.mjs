// Isolated real-app check of Pin project: dsh's project menu pins a project (mouse and keyboard), every pinned project
// stands above every unpinned project and group in the WorkSpace view and in the Workspace Tree view (a branch project
// keeps its place inside its parent project and gets a top copy with the group label), with a pin mark and dsh's own
// gaps; the top copy is stable (no rebuild loop), has only the conversation action, opens dsh's project menu on a right-click and goes in
// the WorkSpace view; the pins stay after a reload, a restart of this throwaway dsh and a rename; a deleted project
// gives no error and its id goes at the next change; unpin and the switch off give dsh's order back. No model, never
// the normal DSH_HOME. English UI and demo projects only.
// PLAYWRIGHT=/path/to/playwright node test/browser-project-pin.mjs /path/to/dsh/lib/bin.js [...]
// SHOT=1 also writes assets/features/projectPin.webp. SHOTS_DIR=<dir> keeps the two view pictures there.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
try {
  for (const bin of process.argv.slice(2)) {
    const version = basename(dirname(dirname(dirname(dirname(dirname(bin)))))); // …/<version>/node_modules/@deepseek-ai/dsh/lib/bin.js
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-pin-')));
    const profile = join(home, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'pin-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    await writeFile(join(profile, 'cordis.patch.yml'), '- id: ui-settings-general\n  name: "@deepseek-ai/dsh-client-ui-settings-general"\n  config:\n    welcomeNoticeVersion: 2026-09-28.1\n');
    // mono-repo holds three branch projects: in the Workspace Tree view they show inside it.
    const names = ['acme-web', 'weather-cli', 'docs-site', 'mono-repo', 'mono-repo/api', 'mono-repo/web', 'mono-repo/docs'];
    const ids = Object.fromEntries(names.map((name) => [name, randomUUID()]));
    const nameOf = Object.fromEntries(names.map((name) => [ids[name], name]));
    const at = new Date().toISOString();
    for (const name of names) await mkdir(join(home, 'projects', name), { recursive: true });
    await mkdir(join(home, 'storages'), { recursive: true });
    await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({
      unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: names.map((name) => ids[name]), archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: ids['acme-web'] },
      tables: { workspaces: Object.fromEntries(names.map((name) => [ids[name], { path: join(home, 'projects', name), title: basename(name), sessionIds: [], createdAt: at, updatedAt: at }])) },
    }));
    let child; let log = '';
    const start = async () => {
      log = '';
      child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3197', '--no-open'], { cwd: join(home, 'projects/acme-web'), env: { ...process.env, DSH_HOME: home, npm_config_cache: join(tmpdir(), 'npm-cache') }, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
      for (let i = 0; i < 160 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      return url;
    };
    const stop = async () => { const c = child; c.kill('SIGTERM'); await new Promise((resolve) => { if (c.exitCode !== null) resolve(); else { c.once('exit', resolve); setTimeout(resolve, 5000); } }); };
    const errors = []; let context; let passed = false; let logs = '';
    try {
      let url = await start();
      // dsh shows its setup dialogs again after every page load (no model is configured here).
      const ready = async (page) => {
        for (const name of [/^Continue$/, /^Configure later$/]) {
          const button = page.getByRole('button', { name });
          if (await button.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await button.click(); await button.waitFor({ state: 'hidden' }); }
        }
        const close = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
        if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
        await page.locator('[data-row-key^="workspace:"]').first().waitFor();
        await pause(500);
      };
      context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false}'); });
      const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url); await ready(page);
      const row = (name) => page.locator(`[data-row-key="workspace:${ids[name]}"]`);
      /** The projects of one parent (null: the top list) in the order on screen, and the gaps between their sections.
       * A top copy has no row key of its own; its name comes from the copy marker. */
      const shown = (parent) => page.evaluate(({ parentId }) => {
        const SECTION = '[style*="--dsh-workspace-indent"]';
        const keyOf = (el) => el.getAttribute('data-composer-plus-pinned-copy')
          ?? el.querySelector(':scope > [data-row-key^="workspace:"], :scope > * > [data-row-key^="workspace:"]')?.getAttribute('data-row-key').slice(10);
        const first = document.querySelector('[data-row-key^="workspace:"], [data-composer-plus-pinned-copy]') ?? document.querySelector('[data-row-key^="workspace:"]');
        const box = parentId === null ? first?.closest('[role="tree"]')
          : [...document.querySelectorAll(SECTION)].find((s) => keyOf(s) === parentId)?.querySelector(':scope > [role="group"]');
        const rows = [...(box?.children ?? [])].filter((el) => el.matches(SECTION)).map((el) => ({ key: keyOf(el), rect: el.getBoundingClientRect() }))
          .sort((a, b) => a.rect.top - b.rect.top);
        return { keys: rows.map((r) => r.key), gaps: rows.slice(1).map((r, i) => Math.round(r.rect.top - rows[i].rect.bottom)) };
      }, { parentId: parent === null ? null : ids[parent] }).then(({ keys, gaps }) => ({ names: keys.map((key) => nameOf[key] ?? key), gaps }));
      const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('dsh-composer-plus.projectPins') ?? '[]')).then((list) => list.map((id) => nameOf[id] ?? id));
      const sameGaps = (gaps, what) => assert.ok(gaps.every((gap) => gap === gaps[0]), `${what}: dsh's gap between every two projects (${gaps})`);
      const marked = async (name) => row(name).getByRole('img', { name: 'Pinned', exact: true }).isVisible();
      /** The top copies of nested pinned projects in the root list, with their group label. */
      const copies = () => page.evaluate(() => [...document.querySelectorAll('[data-composer-plus-pinned-copy]')].map((el) => ({
        id: el.getAttribute('data-composer-plus-pinned-copy'),
        hidden: el.getAttribute('aria-hidden'),
        rows: el.querySelectorAll('[data-row-key]').length,
        buttons: el.querySelectorAll('button, [role="button"], [tabindex]').length,
        marks: el.querySelectorAll('[data-composer-plus-pinned]').length,
        label: [...el.querySelectorAll('span')].find((s) => s.style.fontSize === '11px')?.textContent ?? null,
        text: el.textContent.trim(),
      })));
      const copyOfName = async (name) => (await copies()).find((c) => c.id === ids[name]);
      const openMenu = async (name) => {
        const box = await row(name).boundingBox();
        await page.mouse.click(box.x + 40, box.y + box.height / 2, { button: 'right' });
        await page.getByRole('menu').first().waitFor();
      };
      const choose = async (name, label) => {
        if (label === 'Rename' || label === 'Delete workspace') {
          await row(name).hover();
          await row(name).getByRole('button', { name: /^Workspace actions for / }).click();
        } else await openMenu(name);
        // dsh 0.4: "Rename" is "Edit workspace…" (its dialog has the folders too).
        const item = page.getByRole('menuitem', { name: label === 'Rename' ? /^(Rename|Edit workspace…)$/ : label, exact: true });
        await item.click(); await item.waitFor({ state: 'detached' }); await pause(300);
      };
      const top = ['acme-web', 'weather-cli', 'docs-site', 'mono-repo', 'mono-repo/api', 'mono-repo/web', 'mono-repo/docs'];
      /** The sidebar from the Workspaces header to the end of the project list (and an open menu), at most 800 px high. */
      const area = async () => {
        const list = await page.locator('[role="tree"]').first().boundingBox();
        const menu = await page.getByRole('menu').first().boundingBox().catch(() => null);
        const y = Math.max(0, Math.floor(list.y - 56)); const end = Math.max(list.y + list.height, menu === null ? 0 : menu.y + menu.height) + 16;
        return { x: 0, y, width: 640, height: Math.min(800 - y, Math.ceil(end - y)) };
      };
      const save = async (file) => { if (process.env.SHOTS_DIR) await page.screenshot({ path: join(process.env.SHOTS_DIR, `${version}-${file}.png`), clip: await area() }); };

      // 1. WorkSpace view (dsh's default): every project at the top level, dsh's order, no pin.
      assert.deepEqual((await shown(null)).names, top, 'dsh order before any pin');
      sameGaps((await shown(null)).gaps, 'before');
      // 2. Mouse: right-click → Pin project. docs-site goes first and gets the mark.
      await choose('docs-site', 'Pin project');
      assert.deepEqual((await shown(null)).names, ['docs-site', 'acme-web', 'weather-cli', 'mono-repo', 'mono-repo/api', 'mono-repo/web', 'mono-repo/docs']);
      assert.ok(await marked('docs-site'), 'pin mark on the pinned row'); assert.ok(!(await marked('acme-web')), 'no mark on the others');
      // The empty host of a row without a pin is not a flex item, so dsh's gap stays as it was.
      assert.equal(await row('acme-web').evaluate((el) => getComputedStyle(el.querySelector(':scope > [data-composer-plus-project-pin]')).display), 'none', 'an empty mark host takes no room');
      // 3. Keyboard: focus the row, Shift+F10 opens the same menu, arrows reach Pin project, Enter pins.
      await row('mono-repo/web').focus();
      assert.ok(await row('mono-repo/web').evaluate((el) => document.activeElement === el), 'project row accepts keyboard focus');
      await page.keyboard.press('Shift+F10');
      await page.getByRole('menuitem', { name: 'Pin project', exact: true }).waitFor({ timeout: 5000 });
      await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitem', undefined, { timeout: 3000 });
      for (let i = 0; i < 10 && (await page.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Pin project'; i++) await page.keyboard.press('ArrowDown');
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'Pin project', 'the keyboard reaches Pin project');
      await page.keyboard.press('Enter'); await page.getByRole('menu').waitFor({ state: 'detached' }); await pause(300);
      let view = await shown(null);
      assert.deepEqual(view.names, ['mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo', 'mono-repo/api', 'mono-repo/docs'], 'newest pin first');
      sameGaps(view.gaps, 'WorkSpace view with pins');
      assert.deepEqual(await stored(), ['mono-repo/web', 'docs-site']);
      // The menu of a pinned project offers Unpin project (Settings picture).
      await openMenu('docs-site');
      await page.getByRole('menuitem', { name: 'Unpin project', exact: true }).waitFor(); await page.mouse.move(1000, 700); await pause(300);
      if (process.env.SHOT) {
        const png = join(home, 'projectPin.png'); await page.screenshot({ path: png, clip: await area() });
        execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(Math.round(640 * 1.25)), '0', png, '-o', join(repo, 'assets/features/projectPin.webp')]);
      }
      await page.keyboard.press('Escape'); await page.getByRole('menu').waitFor({ state: 'detached' }); await pause(200);
      await save('workspace-view');
      // 4. A reload keeps the pins.
      await page.reload(); await ready(page);
      assert.deepEqual((await shown(null)).names, view.names, 'pins stay after a reload');

      // 5. Workspace Tree view: mono-repo holds api, web, docs. Every pinned project stands above every unpinned
      // project and group: docs-site first, then the top copies of web and docs (with the group label), then the rest.
      // web and docs also keep their place inside mono-repo.
      await page.getByRole('button', { name: 'View options', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Workspace Tree', exact: true }).click(); await pause(500);
      if ((await row('mono-repo').getAttribute('aria-expanded')) !== 'true') await row('mono-repo').click();
      await row('mono-repo/api').waitFor(); await pause(300);
      assert.deepEqual((await shown(null)).names, ['mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo'], 'tree: the nested pin stands at the top too');
      view = await shown('mono-repo');
      assert.deepEqual(view.names, ['mono-repo/web', 'mono-repo/api', 'mono-repo/docs'], 'tree: the branch project goes first inside its parent');
      sameGaps(view.gaps, 'tree group');
      await choose('mono-repo/docs', 'Pin project');
      assert.deepEqual((await shown(null)).names, ['mono-repo/docs', 'mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo'], 'tree: every pinned project above every unpinned one');
      assert.deepEqual((await shown('mono-repo')).names, ['mono-repo/docs', 'mono-repo/web', 'mono-repo/api']);
      assert.ok(await marked('mono-repo/docs') && await marked('mono-repo/web'));
      const copyDocs = await copyOfName('mono-repo/docs');
      assert.ok(copyDocs && copyDocs.hidden === 'true' && copyDocs.rows === 0, 'the top copy is visual only, without a row key or a message icon');
      assert.equal(copyDocs.label, 'in mono-repo', 'the top copy carries the group label (the group title only)');
      assert.equal(copyDocs.buttons, 0, 'no message icon button is added to the copy');
      const copyLocator = page.locator(`[data-composer-plus-pinned-copy="${copyDocs.id}"]`);
      await copyLocator.click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Search in this project', exact: true }).click();
      const drawer = page.locator(`[data-composer-plus-project-nav="${copyDocs.id}"]`);
      await drawer.waitFor({ timeout: 5000 });
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'detached' });
      assert.equal(copyDocs.marks, 1, 'the top copy shows the pin mark');
      // The copy node stays the same while nothing changes (no rebuild at each frame).
      await page.evaluate((id) => { document.querySelector(`[data-composer-plus-pinned-copy="${id}"]`).dataset.testTag = '1'; }, ids['mono-repo/docs']);
      await pause(500);
      assert.equal(await page.evaluate((id) => document.querySelector(`[data-composer-plus-pinned-copy="${id}"]`)?.dataset.testTag ?? null, ids['mono-repo/docs']), '1', 'the top copy is the same node after 500 ms');
      await page.mouse.move(1000, 700); await pause(300);
      await save('workspace-tree-view');

      // 5b. A click on a top copy opens the project in its group; with the group closed, the click expands it.
      {
        const copySel = `[data-composer-plus-pinned-copy="${ids['mono-repo/docs']}"] [data-composer-plus-pinned-copy-row]`;
        const copyRow = () => page.locator(copySel);
        assert.equal(await copyRow().count(), 1, 'one top copy row to click');
        await copyRow().click({ force: true }); await pause(400);
        assert.equal(await copyRow().count(), 1, 'the copy click keeps the copy (the project opens in its group)');
        assert.deepEqual((await shown('mono-repo')).names, ['mono-repo/docs', 'mono-repo/web', 'mono-repo/api'], 'the copy click reaches the row in its group');
        // Close the group, then click the copy again: the group expands and the child appears in place.
        await row('mono-repo').click(); await pause(400);
        assert.equal(await row('mono-repo/docs').count(), 0, 'the group is closed');
        assert.ok(await copyOfName('mono-repo/docs'), 'the top copy stays while the group is closed');
        // A reload with the group closed: dsh draws no child row, and the top copies still stand at the top.
        await page.reload(); await ready(page);
        assert.equal(await row('mono-repo').getAttribute('aria-expanded'), 'false', 'the group stays closed after the reload');
        assert.equal(await row('mono-repo/docs').count(), 0, 'no child row after the reload');
        assert.deepEqual((await shown(null)).names, ['mono-repo/docs', 'mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo'], 'closed group after a reload: the pins at the top');
        for (const name of ['mono-repo/docs', 'mono-repo/web']) {
          const copy = await copyOfName(name);
          assert.ok(copy && copy.hidden === 'true' && copy.rows === 0 && copy.buttons === 0, `${name}: visual copy only, no message icon`);
          assert.equal(copy.label, 'in mono-repo', `${name}: the group label`);
          assert.equal(copy.marks, 1, `${name}: the pin mark`);
          assert.ok(copy.text.startsWith(basename(name)), `${name}: the project title, not the group title (${copy.text})`);
        }
        await page.mouse.move(1000, 700); await pause(300);
        await save('collapsed-after-reload');
        await copyRow().click({ force: true }); await pause(500);
        await row('mono-repo/docs').waitFor(); await pause(300);
        assert.equal(await row('mono-repo').getAttribute('aria-expanded'), 'true', 'the copy click expands the closed group');
        assert.deepEqual((await shown('mono-repo')).names, ['mono-repo/docs', 'mono-repo/web', 'mono-repo/api']);
        await page.mouse.move(1000, 700); await pause(300);
        // A right-click on the copy opens dsh's project menu of that project (here: Unpin project).
        const box = await copyRow().boundingBox();
        await page.mouse.click(box.x + 40, box.y + box.height / 2, { button: 'right' });
        await page.getByRole('menuitem', { name: 'Unpin project', exact: true }).waitFor();
        await page.keyboard.press('Escape'); await page.getByRole('menu').waitFor({ state: 'detached' }); await pause(200);
        assert.deepEqual(await stored(), ['mono-repo/docs', 'mono-repo/web', 'docs-site'], 'the menu of the copy changes nothing by itself');
        // WorkSpace view: every project is at the top level, so no top copy; Workspace Tree again: the copies come back.
        await page.getByRole('button', { name: 'View options', exact: true }).click();
        await page.getByRole('menuitem', { name: 'WorkSpace', exact: true }).click(); await pause(500);
        assert.deepEqual(await copies(), [], 'WorkSpace view: no top copies');
        assert.deepEqual((await shown(null)).names.slice(0, 3), ['mono-repo/docs', 'mono-repo/web', 'docs-site'], 'WorkSpace view: the pins at the top');
        await page.getByRole('button', { name: 'View options', exact: true }).click();
        await page.getByRole('menuitem', { name: 'Workspace Tree', exact: true }).click(); await pause(500);
        if ((await row('mono-repo').getAttribute('aria-expanded')) !== 'true') await row('mono-repo').click();
        await row('mono-repo/api').waitFor(); await pause(300);
        assert.deepEqual((await shown(null)).names, ['mono-repo/docs', 'mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo'], 'tree again: the top copies are back');
      }
      await save('workspace-tree-view');

      // 6. A restart of this dsh keeps the pins (the browser keeps its storage).
      await stop(); url = await start();
      await page.goto(url); await ready(page);
      if ((await row('mono-repo').getAttribute('aria-expanded')) !== 'true') await row('mono-repo').click();
      await row('mono-repo/api').waitFor(); await pause(300);
      assert.deepEqual((await shown(null)).names, ['mono-repo/docs', 'mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo'], 'pins stay after a restart');
      assert.deepEqual((await shown('mono-repo')).names, ['mono-repo/docs', 'mono-repo/web', 'mono-repo/api']);

      // 7. Rename keeps the pin (the id stays).
      await choose('docs-site', 'Rename');
      const dialog = page.getByRole('dialog'); await dialog.getByRole('textbox').fill('docs-portal');
      await dialog.getByRole('button', { name: /^(Rename|Save)$/ }).click(); await dialog.waitFor({ state: 'detached' });
      await row('docs-site').getByText('docs-portal', { exact: true }).waitFor(); await pause(300);
      assert.deepEqual((await shown(null)).names, ['mono-repo/docs', 'mono-repo/web', 'docs-site', 'acme-web', 'weather-cli', 'mono-repo'], 'renamed: still pinned at the top');
      assert.ok(await marked('docs-site'), 'renamed: still marked');

      // 8. Delete a pinned project: no error; the others keep their place; its id goes at the next change.
      await choose('mono-repo/docs', 'Delete workspace');
      await page.getByRole('dialog').getByRole('button', { name: /^Delete( workspace)?$/ }).click();
      await row('mono-repo/docs').waitFor({ state: 'detached' }); await pause(500);
      assert.deepEqual((await shown('mono-repo')).names, ['mono-repo/web', 'mono-repo/api']);
      assert.equal(await copyOfName('mono-repo/docs'), undefined, 'the deleted project\'s top copy goes');
      assert.ok((await stored()).includes('mono-repo/docs'), 'the deleted id waits until the next change');
      // 9. Unpin: dsh's order comes back (the top copy goes too), and the deleted id goes.
      await choose('mono-repo/web', 'Unpin project');
      assert.deepEqual((await shown('mono-repo')).names, ['mono-repo/api', 'mono-repo/web'], 'unpin: dsh order in the group');
      assert.equal(await copyOfName('mono-repo/web'), undefined, 'unpin: no top copy left');
      assert.deepEqual(await stored(), ['docs-site'], 'only known projects stay pinned');
      await choose('docs-site', 'Unpin project');
      view = await shown(null);
      assert.deepEqual(view.names, ['acme-web', 'weather-cli', 'docs-site', 'mono-repo'], 'unpin: dsh order at the top');
      sameGaps(view.gaps, 'after unpin');
      assert.equal(await page.locator('[data-composer-plus-pinned]').count(), 0, 'no mark left');
      assert.deepEqual(await copies(), [], 'no top copies left');

      // 10. Switch off: no menu item, no order style; switch on: the pins come back.
      await choose('weather-cli', 'Pin project');
      assert.deepEqual((await shown(null)).names[0], 'weather-cli');
      await page.evaluate(() => localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"projectPin":false}'));
      await page.reload(); await ready(page);
      assert.deepEqual((await shown(null)).names, ['acme-web', 'weather-cli', 'docs-site', 'mono-repo'], 'off: dsh order');
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('[role="tree"], [role="tree"] *')].filter((el) => el.style.order !== '' || el.style.display === 'flex' || el.style.flexDirection !== '' || el.style.marginTop !== '').length), 0, 'off: no inline style');
      assert.deepEqual(await copies(), [], 'off: no top copies');
      await openMenu('weather-cli');
      assert.equal(await page.getByRole('menuitem', { name: /^(Pin|Unpin) project$/ }).count(), 0, 'off: no menu item');
      await page.keyboard.press('Escape');
      await page.evaluate(() => localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false}'));
      await page.reload(); await ready(page);
      assert.deepEqual((await shown(null)).names[0], 'weather-cli', 'on again: the pin is back');
      assert.deepEqual(errors, [], 'no browser exceptions');
      passed = true;
      console.log(`PASS ${version}: pin by mouse and keyboard, every pinned project at the top (nested pins keep their group place and get a labelled top copy), mark, dsh gaps, reload, restart, rename, delete, unpin, switch off/on, no page errors`);
    } catch (error) {
      const page = context?.pages().at(-1);
      if (page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      console.error(`kept for inspection: ${home}; page errors: ${JSON.stringify(errors)}`);
      throw error;
    } finally {
      await context?.close();
      logs += log; await writeFile(join(home, 'server.log'), logs); // the token stays inside the temporary home, never stdout
      if (child?.exitCode === null) await stop();
      if (passed && !process.env.KEEP) await rm(home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); }
