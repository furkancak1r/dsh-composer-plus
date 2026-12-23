// Assistant setup (Obsidian is optional): the Host checks Obsidian, its vault, Project memory in that vault and the vault's
// AGENTS.md; Set up does the parts that Composer Plus may do (never installs Obsidian, never writes over an AGENTS.md).
// Without Obsidian, the assistant chat and its subagents save their notes in the normal project memory folder; with a
// ready vault, in the vault. The client shows the setup card in the assistant chat until ready or hidden, with Set up,
// Check again, Hide and the download link.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink, realpath, rename, lstat, chmod, open } from 'node:fs/promises';
import { constants, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSISTANT_SETUP_PATH, OBSIDIAN_DOWNLOAD, assistantSetup, installAssistantSetup, installMemory, memoryNamesOf, obsidianApps, obsidianConfigs, vaultRules } from '../index.js';
// The main memory file of a memory folder: `<name> memory.md` (MEMORY.md before 2026-11-12, still read until the migration).
const mainOf = (dir) => join(dir, (() => { try { return readdirSync(dir).find((f) => / memory\.md$/.test(f)); } catch { return undefined; } })() ?? 'MEMORY.md');

const root = await realpath(await mkdtemp(join(tmpdir(), 'cp-setup-')));
try {
  // The default places of Obsidian (app and settings file) on each system.
  assert.deepEqual(obsidianApps('darwin', '/Users/u'), ['/Applications/Obsidian.app', '/Users/u/Applications/Obsidian.app']);
  assert.deepEqual(obsidianConfigs('darwin', '/Users/u'), ['/Users/u/Library/Application Support/obsidian/obsidian.json']);
  assert.deepEqual(obsidianApps('win32', 'C:\\Users\\u', { LOCALAPPDATA: 'L', ProgramFiles: 'P' }).length, 3, 'Programs\\Obsidian, the older Obsidian folder and Program Files');
  assert.equal(obsidianConfigs('win32', 'C:\\Users\\u', {}).length, 0, 'no APPDATA: no file');
  assert.ok(obsidianConfigs('linux', '/home/u', { XDG_CONFIG_HOME: '/x' })[0] === '/x/obsidian/obsidian.json');
  assert.ok(obsidianApps('linux', '/home/u').includes('/var/lib/flatpak/exports/bin/md.obsidian.Obsidian'));

  const home = join(root, 'home'); const folder = join(home, 'Assistant');
  const app = join(root, 'Applications', 'Obsidian.app'); const config = join(root, 'obsidian.json');
  const vaults = (paths) => writeFile(config, JSON.stringify({ vaults: Object.fromEntries(paths.map((p, i) => [`v${i}`, { path: p, ts: 1, open: true }])) }));
  const memoryState = { on: false, folder: '', folderActive: '' };
  const memory = { state: () => ({ ...memoryState }) };
  const check = () => assistantSetup({ folder, memory, home, apps: [app], configs: [config] });

  // 1. Not installed: no app, no settings file.
  let s = await check();
  assert.equal(s.ready, false); assert.equal(s.steps.obsidian, false); assert.equal(s.steps.vault, false);
  assert.equal(s.download, OBSIDIAN_DOWNLOAD); assert.equal(s.folder, '~/Assistant', 'the folder as the user sees it');
  // 2. Installed (the app is there), the vault folder is missing.
  await mkdir(app, { recursive: true });
  s = await check();
  assert.equal(s.steps.obsidian, true); assert.equal(s.steps.vault, false); assert.equal(s.ready, false);
  // 3. The folder is there, but not in obsidian.json (another vault is).
  await mkdir(folder, { recursive: true }); await mkdir(join(root, 'other'));
  await vaults([join(root, 'other')]);
  s = await check();
  assert.equal(s.steps.vault, false, 'a folder that Obsidian does not know is no vault');
  await writeFile(config, '{broken'); s = await check(); assert.equal(s.steps.vault, false, 'a broken obsidian.json: no vault, no crash');
  // 4. Obsidian knows it: vault done; the memory and the rules are still missing.
  await vaults([join(root, 'other'), folder]);
  s = await check();
  assert.deepEqual(s.steps, { obsidian: true, vault: true, memory: 'missing', rules: false }); assert.equal(s.ready, false);
  // obsidian.json alone counts as installed on Windows (any install folder) and Linux (an AppImage can be anywhere); on
  // macOS it stays after an uninstall, so only the app counts (review 2026-11-12).
  for (const platform of ['linux', 'win32']) assert.equal((await assistantSetup({ folder, memory, home, apps: [], configs: [config], platform })).steps.obsidian, true, platform);
  assert.equal((await assistantSetup({ folder, memory, home, apps: [], configs: [config], platform: 'darwin' })).steps.obsidian, false, 'darwin');
  // A vault above the folder counts too.
  await vaults([home]); assert.equal((await check()).steps.vault, true, 'a vault that holds the folder');
  await vaults([folder]);
  // 5. Memory saved into the vault but not active yet: restart; active: done. A memory folder outside the vault: missing.
  Object.assign(memoryState, { on: true, folder: join(folder, 'Hafıza'), folderActive: '' });
  assert.equal((await check()).steps.memory, 'restart');
  Object.assign(memoryState, { folderActive: join(folder, 'Hafıza') });
  assert.equal((await check()).steps.memory, 'done');
  Object.assign(memoryState, { folder: join(root, 'elsewhere'), folderActive: join(root, 'elsewhere') });
  assert.equal((await check()).steps.memory, 'missing', 'a memory folder outside the vault');
  Object.assign(memoryState, { on: false, folder: join(folder, 'Hafıza'), folderActive: join(folder, 'Hafıza') });
  assert.equal((await check()).steps.memory, 'missing', 'memory off');
  Object.assign(memoryState, { on: true, folderProblem: 'x is a symbolic link' });
  assert.equal((await check()).steps.memory, 'missing', 'a memory folder with a problem');
  delete memoryState.folderProblem;
  // 6. Ready: AGENTS.md is there.
  await writeFile(join(folder, 'AGENTS.md'), '# My rules\n');
  s = await check();
  assert.deepEqual(s.steps, { obsidian: true, vault: true, memory: 'done', rules: true }); assert.equal(s.ready, true);
  // 7. The owner's later rename: the folder moves to ~/Damon, ~/Assistant links to it, Obsidian knows ~/Damon. Still ready,
  //    and no folder name is fixed.
  const damon = join(home, 'Damon');
  await rename(folder, damon); await symlink(damon, folder);
  Object.assign(memoryState, { folder: join(damon, 'Hafıza'), folderActive: join(damon, 'Hafıza') });
  await vaults([damon]);
  assert.equal((await check()).ready, true, 'after the rename to ~/Damon');
  await rm(folder); await rename(damon, folder); await vaults([folder]);
  Object.assign(memoryState, { folder: join(folder, 'Hafıza'), folderActive: join(folder, 'Hafıza') });

  // installAssistantSetup with the real installMemory: the memory without Obsidian, the route, Set up.
  const dshHome = join(root, 'dsh');
  const routes = new Map(); const tools = new Map(); const on = {};
  // The memory review's model: it adds one note (the fake answers every call the same way).
  const llm = { prepareCall: async (route, signal, configure) => ({ config: { ...route, ...configure({}, { defaultMaxTokens: 4000 }) }, async *stream() { yield { type: 'text-delta', text: '{"changes":[{"op":"add","text":"The user swims on Sundays"}]}' }; yield { type: 'finish', reason: { kind: 'stop' } }; } }) };
  // The assistant chat's own log, for the memory review: the user's message after a model request.
  let chatEvents = [];
  const ctx = {
    on: (name, fn) => { (on[name] ??= []).push(fn); }, effect: () => {}, logger: { warn: () => {} },
    get: (name) => (name === 'llm' ? llm : undefined),
    connection: { fetch: { register: (r) => routes.set(r.path, r) } },
    sessionQuery: { observeSession: async (id) => ({ events: id === 'chat-a' ? chatEvents : [], header: { cwd: id === 'chat-a' ? fresh : folder } }) },
    inject: (deps, setup) => { setup({ tools: { register: (t) => tools.set(t.name, t) }, systemPrompt: { section: () => {} } }); return { dispose: () => tools.clear() }; },
  };
  const mem = installMemory(ctx, dshHome); await mem.ready;
  const assistantIsOn = { on: true };
  const assistant = { ready: Promise.resolve(), isOn: () => assistantIsOn.on, id: () => 'chat-a', folder };
  const fresh = join(root, 'fresh'); await mkdir(fresh);
  const freshConfig = join(root, 'fresh.json');
  installAssistantSetup(ctx, { ...assistant, folder: fresh }, mem, { home, dir: join(root, 'setup-dsh'), apps: [join(root, 'none.app')], configs: [freshConfig] });
  const call = async (body) => { const r = await routes.get(ASSISTANT_SETUP_PATH).fetch(new Request(`http://h${ASSISTANT_SETUP_PATH}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  let r = await call();
  assert.equal(r.status, 200); assert.equal(r.body.ready, false); assert.equal(r.body.steps.obsidian, false, 'a new user without Obsidian');
  // Obsidian is missing (17 Nov 2026: the owner does not want it): the assistant chat and its subagents save, change and
  // remove notes in the normal project memory folder (under the dsh home), and nothing goes into the assistant folder.
  await routes.get('/api/composer-plus.memory').fetch(new Request('http://h/api/composer-plus.memory', { method: 'POST', body: JSON.stringify({ on: true }) }));
  const exec = (id, cwd, parent) => ({ agent: { id, session: { header: { cwd, ...(parent ? { origin: 'subagent', parentSession: parent } : {}) } } } });
  const projectMain = () => readFile(mainOf(mem.store.project(fresh).dir), 'utf8');
  assert.match(await tools.get('memory_remember').execute({ text: 'The user likes tea' }, exec('chat-a', fresh)), /^Saved/, 'no Obsidian: the assistant chat saves');
  assert.ok(mem.store.project(fresh).dir.startsWith(join(dshHome, 'storages/dsh-composer-plus/memory/')), 'the normal project memory folder');
  assert.match(await projectMain(), /- The user likes tea \[source: chat-a/);
  assert.match(await tools.get('memory_remember').execute({ text: 'The user likes green tea', replace: 'likes tea' }, exec('chat-a', fresh)), /^(Saved|Updated|Replaced)/i);
  assert.match(await tools.get('memory_remember').execute({ text: 'The user walks at 7' }, exec('s-sub0', fresh, 'chat-a')), /^Saved/, 'a subagent of the assistant chat too');
  assert.match(await tools.get('memory_remember').execute({ text: 'The user reads at night' }, exec('chat-a', fresh)), /^Saved/);
  assert.doesNotMatch(await tools.get('memory_forget').execute({ entry: 'walks at 7' }, exec('chat-a', fresh)), /not|no entry/i, 'forget works');
  const notes = await projectMain();
  assert.match(notes, /The user likes green tea/); assert.match(notes, /The user reads at night/); assert.doesNotMatch(notes, /walks at 7|likes tea \[/);
  assert.match(await tools.get('memory_recall').execute({}, exec('chat-a', fresh)), /2 entries/, 'recall reads them');
  // The memory review of the assistant chat reads its new messages and saves too (it skipped the chat before).
  chatEvents = [{ seq: 1, time: 1, type: 'request/header', data: { header: { config: { provider: 'demo', model: 'm1' } } } },
    { seq: 2, time: 2, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'I swim on Sundays' }] } },
    { seq: 3, time: 3, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'Noted.' }] } } }];
  await mem.review('chat-a');
  assert.match(await projectMain(), /The user swims on Sundays \[source: chat-a #2/, 'the review saved the note without Obsidian');
  assert.equal(JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/memory/reviewed.json'), 'utf8'))['chat-a'], 3, 'its cursor moved');
  const other = join(root, 'proj'); await mkdir(other);
  assert.match(await tools.get('memory_remember').execute({ text: 'The user deploys on Fridays' }, exec('chat-b', other)), /^Saved/, 'another chat keeps its memory');
  assert.deepEqual(await readdir(fresh), [], 'nothing written into the assistant folder');
  // The memory import card ends for good (Furkan, 2026-11-24: it came back at each switch to the other Mac, whose page in
  // this Mac's window has its own browser storage): the Host keeps Start and Hide, and an import that finished files.
  { const host = (dir) => { const own = new Map(); installAssistantSetup({ ...ctx, connection: { fetch: { register: (x) => own.set(x.path, x) } } }, { ...assistant, folder: fresh }, mem, { home, apps: [], configs: [], dir });
      return async (body) => { const x = await own.get(ASSISTANT_SETUP_PATH).fetch(new Request(`http://h${ASSISTANT_SETUP_PATH}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })); return { status: x.status, body: await x.json() }; }; };
    const cardDir = join(root, 'card-dsh');
    let req = host(cardDir);
    assert.equal((await req()).body.importEnded, false, 'a new Host: the card may show');
    for (const bad of [{ importEnded: false }, { importEnded: 'yes' }, { importEnded: true, fix: { name: 'M' } }]) assert.equal((await req(bad)).status, 400, JSON.stringify(bad));
    assert.equal((await req()).body.importEnded, false, 'a refused body changes nothing');
    assert.equal((await req({ importEnded: true })).status, 200);
    req = host(cardDir); // a dsh restart
    assert.equal((await req()).body.importEnded, true, 'Start or Hide is kept after a restart');
    assert.equal((await lstat(join(cardDir, 'memory-import-card.json'))).mode & 0o777, 0o600, 'owner-only');
    for (const broken of ['{"ended":"yes"}', '[]', '{broken']) {
      await writeFile(join(cardDir, 'memory-import-card.json'), broken);
      assert.equal((await host(cardDir)()).body.importEnded, false, `a broken file reads as not ended: ${broken}`);
    }
    assert.throws(() => installAssistantSetup(ctx, assistant, mem, { home }), /dir is required/, 'no default dsh home');
    const oldDir = join(root, 'card-old'); await mkdir(oldDir);
    await writeFile(join(oldDir, 'memory-import.json'), JSON.stringify({ done: {} }));
    assert.equal((await host(oldDir)()).body.importEnded, false, 'no finished file: the card may show');
    await writeFile(join(oldDir, 'memory-import.json'), JSON.stringify({ done: { '/p/AGENTS.md': '2026-11-13' } }));
    assert.equal((await host(oldDir)()).body.importEnded, true, 'an import that finished files ends the card'); }
  // Assistant off: the route says off.
  assistantIsOn.on = false;
  assert.equal((await call()).status, 409);
  assistantIsOn.on = true;
  // Bad bodies.
  for (const bad of [{}, { fix: {} }, { fix: { name: '../x' } }, { fix: { name: '.hidden' } }, { fix: { name: 'a/b' } }, { fix: { name: 'M' }, x: 1 },
    { fix: { name: 'M', dirs: { global: 'a/b', projects: 'P' } } }, { fix: { name: 'M', dirs: { global: 'Same', projects: 'same' } } }, { fix: { name: 'M', dirs: { global: 'G' } } }, { fix: { name: 'M', other: 1 } }]) assert.equal((await call(bad)).status, 400, JSON.stringify(bad));
  // Set up: memory folder inside the assistant folder (restart) with the UI language's subfolder names, AGENTS.md from the
  // template; it installs nothing.
  r = await call({ fix: { name: 'Memory', dirs: { global: 'General', projects: 'Projects' } } });
  assert.equal(r.status, 200);
  assert.equal(r.body.steps.memory, 'restart'); assert.equal(r.body.steps.rules, true); assert.equal(r.body.steps.obsidian, false, 'Obsidian is not installed for the user');
  assert.deepEqual(JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/memory-folder.json'), 'utf8')), { folder: join(fresh, 'Memory'), names: { global: 'General', projects: 'Projects' } });
  assert.equal(await readFile(join(fresh, 'AGENTS.md'), 'utf8'), vaultRules('Memory', { global: 'General', projects: 'Projects' }));
  assert.match(vaultRules('Memory', { global: 'General', projects: 'Projects' }), /Memory\/: General\/ for every project, Projects\/<project>\//);
  // A second Set up never writes over a file that is there (the user's own AGENTS.md).
  await writeFile(join(fresh, 'AGENTS.md'), '# Mine\n');
  await call({ fix: { name: 'Memory' } });
  assert.equal(await readFile(join(fresh, 'AGENTS.md'), 'utf8'), '# Mine\n', 'the user\'s AGENTS.md stays');
  // An empty AGENTS.md (a write that failed half way) is written again.
  await writeFile(join(fresh, 'AGENTS.md'), '');
  r = await call({ fix: { name: 'Memory' } });
  assert.equal(r.body.steps.rules, true); assert.equal(await readFile(join(fresh, 'AGENTS.md'), 'utf8'), vaultRules('Memory', { global: 'General', projects: 'Projects' }), 'an empty file is repaired');
  // All or none: when writing AGENTS.md fails, the folder setting and the switch go back and no AGENTS.md stays.
  { const home4 = join(root, 'dsh4'); const mem4 = installMemory({ ...ctx, inject: undefined, connection: { fetch: { register: () => {} } } }, home4); await mem4.ready;
    const f4 = join(root, 'f4'); await mkdir(f4);
    const s4 = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, { ...assistant, folder: f4 }, mem4, { home, dir: join(root, 'setup-dsh'), apps: [], configs: [] });
    assert.equal(mem4.state().on, true, 'no memory file: on by default');
    const before4 = mem4.state();
    // AGENTS.md is the user's link to a missing file: Set up says why, changes nothing and keeps the link.
    await symlink(join(root, 'missing-dir', 'x'), join(f4, 'AGENTS.md'));
    await assert.rejects(s4.fix('Memory'), /AGENTS\.md is a link to a missing or empty file/);
    assert.deepEqual(mem4.state(), before4, 'nothing saved'); assert.ok((await lstat(join(f4, 'AGENTS.md'))).isSymbolicLink(), 'the link stays');
    await rm(join(f4, 'AGENTS.md'));
    // A link to an empty file is the user's too: it is not removed.
    await writeFile(join(root, 'empty.md'), ''); await symlink(join(root, 'empty.md'), join(f4, 'AGENTS.md'));
    await assert.rejects(s4.fix('Memory'), /link to a missing or empty file/);
    assert.ok((await lstat(join(f4, 'AGENTS.md'))).isSymbolicLink(), 'a link to an empty file stays');
    await rm(join(f4, 'AGENTS.md'));
    await s4.fix('Memory'); assert.equal(mem4.state().on, true, 'without the link, Set up saves');
    const f5 = join(root, 'f5'); await mkdir(f5);
    const home5 = join(root, 'dsh5'); const mem5 = installMemory({ ...ctx, inject: undefined, connection: { fetch: { register: () => {} } } }, home5); await mem5.ready;
    const failing = { ...mem5, setup: (plan) => mem5.setup(async (m) => ({ ...(await plan(m)), rules: { path: join(root, 'no-such-dir', 'AGENTS.md'), text: 'x' } })) };
    const s5 = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, { ...assistant, folder: f5 }, failing, { home, dir: join(root, 'setup-dsh'), apps: [], configs: [] });
    await assert.rejects(s5.fix('Memory'));
    assert.deepEqual(mem5.state(), { on: true, folder: '', folderActive: '' }, 'the folder setting and the switch went back');
    assert.equal(await readFile(join(home5, 'storages/dsh-composer-plus/memory.json'), 'utf8').then((t) => JSON.parse(t).on, () => undefined), undefined, 'no switch file was needed');
    assert.equal(await readFile(join(home5, 'storages/dsh-composer-plus/memory-folder.json'), 'utf8').then((t) => JSON.parse(t).folder, () => undefined), undefined);
    // An empty AGENTS.md and a Set up that the memory refuses (review 2026-11-12): the empty file stays, nothing is lost.
    const f6 = join(root, 'f6'); await mkdir(f6); await writeFile(join(f6, 'AGENTS.md'), '');
    const refusing = { ...mem5, setup: async () => { throw Error('the notes are not in the folder yet'); } };
    const s6 = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, { ...assistant, folder: f6 }, refusing, { home, dir: join(root, 'setup-dsh'), apps: [], configs: [] });
    await assert.rejects(s6.fix('Memory'), /not in the folder yet/);
    assert.equal(await readFile(join(f6, 'AGENTS.md'), 'utf8'), '', 'the empty AGENTS.md is still there');
    // An empty AGENTS.md and a failure after its write: it goes back to empty (not removed).
    const failAfter = { ...mem5, setup: (plan) => mem5.setup(async (m) => { const step = await plan(m); return { ...step, rules: { ...step.rules, text: (async function* () { yield 'half a file'; throw Error('disk full'); })() } }; }) };
    const s6b = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, { ...assistant, folder: f6 }, failAfter, { home, dir: join(root, 'setup-dsh'), apps: [], configs: [] });
    await assert.rejects(s6b.fix('Memory'));
    assert.equal(await readFile(join(f6, 'AGENTS.md'), 'utf8'), '', 'a failed Set up leaves the empty file as it was');
    // AGENTS.md is a FIFO, or a link swapped in after Set up's own check (AGENTS.md rule 6): the rules step neither blocks
    // nor writes through the link. A red run ends: after 5 s a writer opens the FIFO.
    const f7 = join(root, 'f7'); await mkdir(f7);
    const { execFileSync } = await import('node:child_process'); execFileSync('mkfifo', [join(f7, 'AGENTS.md')]);
    const s7 = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, { ...assistant, folder: f7 }, mem5, { home, dir: join(root, 'setup-dsh'), apps: [], configs: [] });
    let unblock; const guard = new Promise((r) => { unblock = setTimeout(async () => { const w = await open(join(f7, 'AGENTS.md'), constants.O_RDONLY | constants.O_NONBLOCK).catch(() => undefined); await w?.close(); r('blocked'); }, 5000); });
    const fifoRun = await Promise.race([s7.fix('Memory').then(() => 'done', () => 'done'), guard]);
    clearTimeout(unblock);
    assert.equal(fifoRun, 'done', 'a FIFO AGENTS.md does not block Set up');
    assert.ok((await lstat(join(f7, 'AGENTS.md'))).isFIFO(), 'the FIFO stays');
    const outside = join(root, 'outside.md'); await writeFile(outside, '');
    const f8 = join(root, 'f8'); await mkdir(f8); await writeFile(join(f8, 'AGENTS.md'), '');
    const swapping = { ...mem5, setup: (plan) => mem5.setup(async (m) => { const step = await plan(m); await rm(join(f8, 'AGENTS.md')); await symlink(outside, join(f8, 'AGENTS.md')); return step; }) };
    const s8 = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, { ...assistant, folder: f8 }, swapping, { home, dir: join(root, 'setup-dsh'), apps: [], configs: [] });
    await s8.fix('Memory').catch(() => {});
    assert.equal(await readFile(outside, 'utf8'), '', 'nothing is written through a swapped-in link'); }
  // A saved memory folder that is already in the vault is kept (the owner's Hafıza): Set up changes nothing.
  const ownerPlan = []; const owner = { state: () => ({ on: true, folder: join(folder, 'Hafıza'), folderActive: join(folder, 'Hafıza') }), setup: async (plan) => { ownerPlan.push(await plan({ ...owner.state(), names: (at, w) => memoryNamesOf(at, w) })); } };
  const keep = installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, assistant, owner, { home, dir: join(root, 'setup-dsh'), apps: [app], configs: [config] });
  assert.equal((await keep.fix('Memory')).ready, true, 'the owner\'s setup passes without a change');
  assert.equal(ownerPlan[0].folder, undefined, 'the owner\'s memory folder stays');
  assert.equal(await readFile(join(folder, 'AGENTS.md'), 'utf8'), '# My rules\n');
  // A saved folder in the vault that cannot hold the notes (a symlink) is replaced by <vault>/<name>.
  { const linkPlan = []; await symlink(join(root, 'other'), join(folder, 'Linked'));
    const bad = { state: () => ({ on: true, folder: join(folder, 'Linked'), folderActive: '', folderProblem: 'is a symbolic link' }), setup: async (plan) => { linkPlan.push(await plan({ ...bad.state(), names: (at, w) => memoryNamesOf(at, w) })); } };
    await installAssistantSetup({ ...ctx, connection: { fetch: { register: () => {} } } }, assistant, bad, { home, dir: join(root, 'setup-dsh'), apps: [app], configs: [config] }).fix('Memory');
    assert.equal(linkPlan[0].folder, join(await realpath(folder), 'Memory'), 'a symlinked memory folder is not kept');
    await rm(join(folder, 'Linked')); }
  // Folder names (owner, 2026-11-12): a new memory folder uses the saved (UI language) names; a folder that has its
  // subfolders keeps them, under either name pair; the owner's Genel/Projeler is never renamed.
  { const dshN = join(root, 'dshN'); const sN = join(dshN, 'storages/dsh-composer-plus'); await mkdir(sN, { recursive: true });
    const vN = join(root, 'vN', 'Memory');
    await writeFile(join(sN, 'memory.json'), JSON.stringify({ on: true }));
    await writeFile(join(sN, 'memory-folder.json'), JSON.stringify({ folder: vN, names: { global: 'General', projects: 'Projects' } }));
    const mN = installMemory({ ...ctx, inject: undefined, connection: { fetch: { register: () => {} } } }, dshN); await mN.ready;
    await mN.store.add({ scope: mN.store.GLOBAL, text: 'A note in English folders', actor: 'agent' });
    assert.equal(mN.store.GLOBAL.dir, join(vN, 'General'), 'a new folder: the UI language names');
    assert.deepEqual(JSON.parse(await readFile(join(sN, 'memory-folder.json'), 'utf8')), { folder: vN, imported: vN, names: { global: 'General', projects: 'Projects' }, importedNames: { global: 'General', projects: 'Projects' } }, 'the names stay in the setting');
    // An existing folder with Genel/Projeler keeps them, also when the saved names are others.
    const vO = join(root, 'vO'); await mkdir(join(vO, 'Genel'), { recursive: true }); await writeFile(join(vO, 'Genel', 'MEMORY.md'), '# Memory\n\n- Owner note\n\n## Index\n');
    assert.deepEqual(memoryNamesOf(vO, { global: 'General', projects: 'Projects' }), { global: 'Genel', projects: 'Projeler' });
    assert.deepEqual(memoryNamesOf(vN), { global: 'Genel', projects: 'Projeler' }, 'without the saved names, the first names (no folder of them there)');
    assert.deepEqual(memoryNamesOf(vN, { global: 'General', projects: 'Projects' }), { global: 'General', projects: 'Projects' });
    assert.deepEqual(memoryNamesOf(join(root, 'nothing'), { global: 'Allgemein', projects: 'Projekte' }), { global: 'Allgemein', projects: 'Projekte' });
    // The notes move with their own names: English Set up, a move to another folder by hand, then a German Set up. Each
    // restart copies every note (review 2026-11-12: the copy read the old folder with the new names and lost them).
    const mCtx = { ...ctx, inject: undefined, connection: { fetch: { register: () => {} } } };
    const restart = async () => { const m = installMemory(mCtx, dshN); await m.ready; return m; };
    const notes = join(root, 'vN-notes');
    const raw = JSON.parse(await readFile(join(sN, 'memory-folder.json'), 'utf8'));
    await writeFile(join(sN, 'memory-folder.json'), JSON.stringify({ ...raw, folder: notes })); // Settings → Memory folder
    let mm = await restart();
    assert.match(await readFile(mainOf(join(notes, 'General')), 'utf8'), /A note in English folders/, 'the move copies the notes (English names)');
    assert.deepEqual(JSON.parse(await readFile(join(sN, 'memory-folder.json'), 'utf8')).importedNames, { global: 'General', projects: 'Projects' });
    const vG = join(root, 'vG', 'Gedächtnis');
    await mm.setup(async (st) => ({ folder: vG, names: { global: 'Allgemein', projects: 'Projekte' } }));
    mm = await restart();
    assert.match(await readFile(mainOf(join(vG, 'Allgemein')), 'utf8'), /A note in English folders/, 'a German Set up still copies the notes from the English folders');
    assert.equal(mm.store.GLOBAL.dir, join(vG, 'Allgemein'));
    // The copy works but the setting file is not saved: the names of the notes stay with their folder (review 2026-11-12).
    const vF = join(root, 'vF', 'Mémoire');
    await writeFile(join(sN, 'memory-folder.json'), JSON.stringify({ ...JSON.parse(await readFile(join(sN, 'memory-folder.json'), 'utf8')), folder: vF, names: { global: 'Général', projects: 'Projets' } }));
    await chmod(sN, 0o500);
    try { mm = await restart(); } finally { await chmod(sN, 0o700); }
    assert.match(await readFile(mainOf(join(vF, 'Général')), 'utf8'), /A note in English folders/);
    await mm.setup(async () => ({ folder: join(root, 'vF2') })); // a later save writes the names that it holds
    const saved = JSON.parse(await readFile(join(sN, 'memory-folder.json'), 'utf8'));
    assert.deepEqual([saved.imported, saved.importedNames], [vG, { global: 'Allgemein', projects: 'Projekte' }], 'a failed save keeps the old folder with its own names');
    // A Set up whose folder write fails keeps the old names in memory too (review 2026-11-12): a later save does not
    // write names that the user never saved.
    const namesBefore = saved.names;
    await chmod(sN, 0o500);
    try { await assert.rejects(mm.setup(async () => ({ folder: join(root, 'vH'), names: { global: 'Generale', projects: 'Progetti' } }))); } finally { await chmod(sN, 0o700); }
    await mm.setup(async () => ({ folder: join(root, 'vH2') }));
    assert.deepEqual(JSON.parse(await readFile(join(sN, 'memory-folder.json'), 'utf8')).names, namesBefore, 'the failed names are not saved later');
    // Settings → Memory folder checks a new folder with the saved names, as the next start does.
    const mRoutes = new Map();
    const mR = installMemory({ ...mCtx, connection: { fetch: { register: (r) => mRoutes.set(r.path, r) } } }, dshN); await mR.ready;
    const vS = join(root, 'vS'); await mkdir(vS, { recursive: true }); await symlink(join(root, 'other'), join(vS, namesBefore.global));
    const res = await mRoutes.get('/api/composer-plus.memory').fetch(new Request('http://h/api/composer-plus.memory', { method: 'POST', body: JSON.stringify({ folder: vS }) }));
    assert.equal(res.status, 409, 'a symlinked subfolder under the saved name is refused at once'); }
  // The vault is ready (Obsidian knows the folder, the memory folder is in it and active since this start): the notes of
  // the assistant chat go into the vault, as before.
  { const vault = join(root, 'vault-ready'); await mkdir(vault); await writeFile(join(vault, 'AGENTS.md'), '# Rules\n');
    const vHome = join(root, 'dshV'); const vStore = join(vHome, 'storages/dsh-composer-plus'); await mkdir(vStore, { recursive: true });
    await writeFile(join(vStore, 'memory.json'), JSON.stringify({ on: true }));
    await writeFile(join(vStore, 'memory-folder.json'), JSON.stringify({ folder: join(vault, 'Memory'), names: { global: 'General', projects: 'Projects' } }));
    const vTools = new Map();
    const vCtx = { ...ctx, connection: { fetch: { register: () => {} } }, inject: (deps, setup) => { setup({ tools: { register: (t) => vTools.set(t.name, t) }, systemPrompt: { section: () => {} } }); return { dispose: () => vTools.clear() }; } };
    const vMem = installMemory(vCtx, vHome); await vMem.ready;
    await vaults([vault]);
    const vSetup = installAssistantSetup(vCtx, { ...assistant, folder: vault }, vMem, { home, dir: join(root, 'setup-dsh'), apps: [app], configs: [config] });
    assert.equal((await vSetup.check()).ready, true, 'the vault is ready');
    assert.match(await vTools.get('memory_remember').execute({ text: 'The user likes tea' }, exec('chat-a', vault)), /^Saved/, 'ready: the assistant chat saves');
    assert.match(await vTools.get('memory_remember').execute({ text: 'The user walks at 7' }, exec('s-sub', vault, 'chat-a')), /^Saved/, 'ready: its subagent saves');
    const inVault = await readFile(mainOf(join(vault, 'Memory', 'Projects', 'vault-ready')), 'utf8');
    assert.match(inVault, /The user likes tea/); assert.match(inVault, /The user walks at 7/);
    await vaults([folder]); }

  // Client: the card shows in the assistant chat until ready (also after the first message), with the steps, the
  // download link, Set up and Check again; ready → the welcome card on a blank chat, nothing later.
  const mem2 = new Map();
  globalThis.localStorage = { getItem: (k) => (mem2.has(k) ? mem2.get(k) : null), setItem: (k, v) => mem2.set(k, String(v)) };
  globalThis.document = { visibilityState: 'visible', querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  let hostState = { ready: false, folder: '~/Assistant', download: OBSIDIAN_DOWNLOAD, steps: { obsidian: false, vault: false, memory: 'missing', rules: false } };
  const posts = [];
  globalThis.fetch = async (url, init) => {
    if (String(url) === '/api/composer-plus.assistant-switch') return Response.json({ on: true });
    if (String(url) === '/api/composer-plus.assistant') return Response.json({ sessionId: 's-assistant' });
    if (String(url) === ASSISTANT_SETUP_PATH) { if (init?.method === 'POST') posts.push(JSON.parse(init.body)); return Response.json(hostState); }
    return new Response('{}', { status: 404 });
  };
  let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
  eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
  const effects = [];
  const React = { createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F', useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useRef: (v) => ({ current: v }),
    useEffect: (f) => { effects.push(f); }, useSyncExternalStore: (_s, get) => get(), useMemo: (f) => f(), useCallback: (f) => f, useLayoutEffect: () => {} };
  const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Menu: 'Menu', Input: 'Input', Button: 'Button' } : {}));
  const live = new Map(); let next = 0;
  plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, get: () => ({ openSession: () => {} }), locale: { register: () => () => {}, bind: (ns) => (k) => `${ns}:${k}`, resolveText: (x) => x },
    slots: { inject: (n, f) => { const off = f(); return () => off(); }, register: (o, C) => { const key = next++; live.set(key, [o, C]); return () => live.delete(key); } } });
  const tick = async () => { for (let i = 0; i < 10; i++) await new Promise((res) => setImmediate(res)); };
  await tick();
  const [entry, Welcome] = [...live.values()].find(([o]) => o.name === 'conversation.input.dock' && o.id === 'assistant-welcome');
  const { assistant: store, setup: setupStore } = entry.inject('x');
  await store.open(() => {});
  const t = (k, v) => (v ? `${k}:${JSON.stringify(v)}` : k);
  const text = (n) => (n == null || n === false ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(text).join('') : `${text(n.c)}`);
  const find = (n, pred, out = []) => { if (n && typeof n === 'object' && !Array.isArray(n)) { if (pred(n)) out.push(n); (n.c ?? []).forEach((c) => find(c, pred, out)); } else if (Array.isArray(n)) n.forEach((c) => find(c, pred, out)); return out; };
  const draw = (blank) => { effects.length = 0; const out = Welcome({ sessionId: 's-assistant', useSession: (sel) => sel({ blank, promptAttempted: !blank, running: false }), assistant: store, setup: setupStore, t }); return out?.t === 'function' || typeof out?.t === 'function' ? out.t(out.p) : out; };
  // Not read yet: nothing shows (no card flashes on a Mac that is ready); the card asks the Host once (its effect).
  let card = draw(true); assert.equal(card, null, 'nothing before the first answer'); for (const f of effects) f(); await tick();
  card = draw(false);
  assert.equal(card.p['data-composer-plus-assistant-setup'], '', 'the setup card, also after the first message');
  const steps = find(card, (n) => n.p?.['data-step'] !== undefined);
  assert.deepEqual(steps.map((n) => [n.p['data-step'], n.p['data-state']]), [['obsidian', 'missing'], ['vault', 'missing'], ['memory', 'missing'], ['rules', 'missing']]);
  const link = find(card, (n) => n.t === 'a')[0];
  assert.equal(link.p.href, OBSIDIAN_DOWNLOAD); assert.equal(link.p.rel, 'noopener noreferrer'); assert.equal(text(link), 'assistant.setup.download');
  assert.match(text(card), /assistant\.setup\.vault:\{"folder":"~\/Assistant"\}/);
  const buttons = find(card, (n) => n.t === 'Button');
  assert.deepEqual(buttons.map(text), ['assistant.setup.fix', 'assistant.setup.check', 'assistant.import.hide']);
  buttons[0].p.onClick(); await tick();
  assert.deepEqual(posts, [{ fix: { name: 'assistant.setup.memoryDir', dirs: { global: 'assistant.setup.globalDir', projects: 'assistant.setup.projectsDir' } } }], 'Set up sends the memory folder name and its subfolder names in the UI language');
  // Check again reads the Host; ready → the welcome card on a blank chat, nothing after the first message.
  hostState = { ...hostState, ready: true, steps: { obsidian: true, vault: true, memory: 'done', rules: true } };
  find(draw(false), (n) => n.t === 'Button' && text(n) === 'assistant.setup.check')[0].p.onClick(); await tick();
  assert.equal(draw(true).p['aria-label'], 'assistant.welcome.title', 'ready: the welcome card');
  assert.equal(draw(false), null, 'ready and not blank: no card');
  // Only Obsidian and the vault missing: no Set up button (the user does those).
  hostState = { ready: false, folder: '~/Assistant', download: OBSIDIAN_DOWNLOAD, steps: { obsidian: false, vault: false, memory: 'done', rules: true } };
  setupStore.reset(); await setupStore.check();
  assert.deepEqual(find(draw(false), (n) => n.t === 'Button').map(text), ['assistant.setup.check', 'assistant.import.hide']);
  // A failed read shows the reason, and the card stays.
  globalThis.fetch = async () => Response.json({ error: 'disk' }, { status: 500 });
  await setupStore.check();
  assert.match(text(draw(false)), /assistant\.setup\.failed:\{"error":"disk"\}/);
  // Switched off and on while a read runs: reset drops that read, and the next check reads again (no lost card).
  { let release; globalThis.fetch = () => new Promise((res) => { release = () => res(Response.json(hostState)); });
    const pending = setupStore.check(); setupStore.reset();
    globalThis.fetch = async () => Response.json({ ...hostState, ready: false });
    await setupStore.check(); release(); await pending;
    assert.equal(setupStore.getSnapshot()?.ready, false, 'the new read wins; the old one is dropped'); }
  // An older Host without the route (dsh not restarted after an update): no card, the chat works as before.
  globalThis.fetch = async () => new Response('not found', { status: 404 });
  await setupStore.check();
  assert.equal(draw(false), null, 'no setup card with an older Host');
  // The setup is optional: Hide ends the card on this device; the welcome card comes on a blank chat, and nothing later.
  globalThis.fetch = async () => Response.json({ ...hostState, ready: false });
  setupStore.reset(); await setupStore.check();
  assert.equal(draw(false).p['data-composer-plus-assistant-setup'], '', 'not ready: the card');
  find(draw(false), (n) => n.t === 'Button' && text(n) === 'assistant.import.hide')[0].p.onClick();
  assert.equal(mem2.get('dsh-composer-plus.assistant.setup-hidden'), '1', 'kept on this device');
  assert.equal(draw(true).p['aria-label'], 'assistant.welcome.title', 'hidden: the welcome card');
  assert.equal(draw(false), null, 'hidden and not blank: no card');
  console.log('assistant setup checks passed');
} finally { await rm(root, { recursive: true, force: true }); }
