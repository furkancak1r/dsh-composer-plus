// A project that the user excluded from Damon ("does not report to Damon") reaches neither Damon nor his panel. A fake dsh
// with real folders: `garden-ios` is a git repository with a worktree, and it is the excluded project. `garden` (a part of
// its name) and `acme-web` stay included. Each test is one acceptance criterion; the queue has its own tests in
// test/assistant-queue-start.test.mjs, and the approval buttons in test/approve-button.test.mjs.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import * as host from '../index.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what) => { const end = Date.now() + 5000; while (!fn()) { if (Date.now() > end) throw new Error(`timed out: ${what}`); await pause(5); } };
const root = realpathSync(await mkdtemp(join(tmpdir(), 'cp-excluded-')));
after(() => rm(root, { recursive: true, force: true }));
const at = (...p) => join(root, ...p);
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, stdio: 'pipe' });
for (const p of ['garden-ios', 'garden', 'acme-web', 'Assistant']) await mkdir(at(p));
git(at('garden-ios'), 'init', '-q'); git(at('garden-ios'), 'commit', '-q', '--allow-empty', '-m', 'first');
git(at('garden-ios'), 'worktree', 'add', '-q', '-b', 'fix/login', at('garden-ios', '.worktrees', 'fix-login'));
await symlink(at('garden-ios'), at('link'), 'junction');
const TREE = at('garden-ios', '.worktrees', 'fix-login');
const GONE = at('garden-ios', '.worktrees', 'removed'); // a worktree folder that is not there any more

const EXCLUDED = ['s-ios', 's-tree', 's-link', 's-gone', 's-copy'];
const CHATS = { 's-ios': { cwd: at('garden-ios') }, 's-tree': { cwd: TREE }, 's-link': { cwd: at('link') }, 's-gone': { cwd: GONE },
  's-copy': { cwd: root, parentSession: 's-tree' }, 's-garden': { cwd: at('garden') }, 's-acme': { cwd: at('acme-web') } };

let homes = 0;
/** One dsh with Assistant, its bot and its panel. `exclude(off)`: the switch of the project in Settings. `home`: the home
 * of an earlier start (a dsh restart), `extra`: more projects in dsh's list. */
async function start({ home = at(`home-${++homes}`), extra = [] } = {}) {
  const dir = join(home, 'storages', 'dsh-composer-plus');
  await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'assistant.json'), JSON.stringify({ sessionId: 's-a' }));
  const agents = new Map(); const routes = new Map(); const listeners = new Map(); const contexts = new Map(); const prompts = []; const steers = [];
  const workspaces = [
    { id: 'w-ios', title: 'garden-ios', path: at('garden-ios'), sessionIds: ['s-ios'] }, { id: 'w-tree', title: 'fix-login', path: TREE, sessionIds: ['s-tree'] },
    { id: 'w-garden', title: 'garden', path: at('garden'), sessionIds: ['s-garden'] }, { id: 'w-acme', title: 'acme-web', path: at('acme-web'), sessionIds: ['s-acme'] }, ...extra];
  const newAgent = (id, header) => {
    const registered = new Map(); const log = [];
    const agent = { id, status: 'idle', log, registered, session: { id, header, inheritedEventCount: 0, snapshotEvents: () => log },
      ctx: { tools: { register: (t) => { registered.set(t.name, t); return () => registered.delete(t.name); }, restrict: () => () => {}, guard: () => {} } },
      inbox: { prepend: (_, m) => { agent.queued = m; }, remove: () => {}, nextStep: [], nextTurn: [] }, steer: (m) => { steers.push(m); } };
    agents.set(id, agent); return agent;
  };
  const damon = newAgent('s-a', { cwd: at('Assistant') });
  for (const [id, header] of Object.entries(CHATS)) newAgent(id, header);
  const ctx = {
    logger: { warn: () => {} }, subprocess: { spawn: () => { throw new Error('no git here'); } },
    get: (name) => ({ agents: { get: (id) => agents.get(id), list: () => [...agents.values()] }, workspaceRegistry: { list: () => workspaces, archivedSessionIds: [] } })[name],
    on: (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); }, effect: () => {},
    inject: (deps, setup) => { setup({ systemPrompt: { section: () => {}, context: (x) => { contexts.set(x.name, x); } } }); return { dispose: () => {} }; },
    connection: { fetch: { register: (route) => { routes.set(route.path, route); return () => routes.delete(route.path); } } },
    sessionQuery: { observeSession: async (id) => ({ header: agents.get(id).session.header, events: agents.get(id).log, inheritedEventCount: 0 }), readTitle: async (id) => ({ title: `Chat ${id}` }) },
    sessionController: { resolveAgent: async (id) => ({ agent: agents.get(id) }), prompt: async (r) => { prompts.push(r); },
      list: async () => ({ items: Object.entries(CHATS).map(([sessionId, h]) => ({ sessionId, updatedAt: Date.now(), running: false, blank: false, cwd: h.cwd, parentSessionId: h.parentSession, projections: { values: { title: `Chat ${sessionId}` } } })) }) },
  };
  const call = async (path, body, query = '') => {
    const res = await routes.get(path).fetch(new Request(`http://x${path}${query}`, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }));
    return { status: res.status, body: await res.json() };
  };
  const assistant = host.installAssistant(ctx, home, { folder: at('Assistant'), zone: 'UTC' }); await assistant.ready;
  const bot = host.installAssistantBot(ctx, home, assistant, { timing: { turn: 60000, wait: 20, batch: 1e7, gap: 0, max: 20, reply: 300 } }); await bot.ready;
  const todos = host.installAssistantTodos(ctx, home, assistant, {}); await todos.ready;
  await call(host.ASSISTANT_AUTO_QUEUE_PATH, { on: false });
  assert.deepEqual((await call(host.ASSISTANT_NOTIFY_PATH, { scope: 'all' })).body, { on: true, scope: 'all' });
  const emit = (id, type, data = {}, time = Date.now()) => { const e = { seq: agents.get(id).log.length, type, data, time }; agents.get(id).log.push(e); for (const fn of listeners.get('session/event')) fn(agents.get(id).session, e); };
  return {
    home, dir, agents, assistant, bot, todos, contexts, damon, prompts, steers, workspaces, emit, call,
    tool: (name, args) => damon.registered.get(name).execute(args, { agent: damon }),
    panel: async () => (await call(host.ASSISTANT_TODOS_PATH, undefined, '?sessionId=s-a&refresh=1')).body,
    exclude: async (off = true) => assert.equal((await call(host.ASSISTANT_NOTIFY_CHAT_PATH, { project: at('garden-ios'), off })).body.off, off),
    /** A turn of 2 minutes that ends with a reply. */
    turn: (id) => { emit(id, 'turn/start', {}, Date.now() - 120000); emit(id, 'assistant/message', { message: { content: [{ type: 'text', text: `Reply of ${id}` }] } }); emit(id, 'turn/end', { reason: { kind: 'completed' } }); },
    note: async () => (await listeners.get('agent/pre-step')[0]({ agent: damon }, async () => ({ kind: 'enter', messages: [damon.queued, steers.at(-1)] }))).messages.map((m) => m.content?.[0]?.text ?? '').join('\n'),
  };
}

test('1. a chat of an excluded project gives Damon no note, also from a worktree, a symlink, a removed worktree and a copy of a chat', async () => {
  const h = await start(); const waiting = () => h.bot.pending().map((n) => n.id).sort();
  for (const id of Object.keys(CHATS)) h.turn(id);
  assert.deepEqual(waiting(), Object.keys(CHATS).sort(), 'before the switch, each chat reports');
  await h.exclude();
  assert.deepEqual(waiting(), ['s-acme', 's-garden'], 'the switch drops the notes that wait');
  await h.bot.flush();
  const note = await h.note();
  assert.match(note, /Reply of s-acme/); assert.match(note, /Reply of s-garden/); assert.doesNotMatch(note, /garden-ios|s-ios|s-tree|s-link|s-gone|s-copy/);
  // A finished turn, a question, an approval and a delegated task.
  for (const id of Object.keys(CHATS)) h.turn(id);
  assert.deepEqual(waiting(), ['s-acme', 's-garden'], 'a finished turn'); await h.bot.flush();
  for (const [type, data] of [['tool/call', { name: 'ask_user_question', callId: 'q' }], ['approval/asked', { id: 'a' }]]) {
    for (const id of Object.keys(CHATS)) { h.emit(id, 'turn/start'); h.emit(id, type, data); }
    await until(() => waiting().length >= 2, `${type}: the included chats report`); await pause(40);
    assert.deepEqual(waiting(), ['s-acme', 's-garden'], type); await h.bot.flush();
    for (const id of Object.keys(CHATS)) h.emit(id, 'turn/end', { reason: { kind: 'aborted' } });
  }
  for (const id of ['s-tree', 's-acme']) await h.assistant.tasks.add(id, { title: 'Task', project: 'x', at: Date.now() });
  h.turn('s-tree'); h.turn('s-acme');
  assert.deepEqual(waiting(), ['s-acme'], 'the end of a delegated task'); await h.bot.flush();
  await h.exclude(false); h.turn('s-tree');
  assert.deepEqual(waiting(), ['s-tree'], 'included again: the worktree chat reports');
});

test('2. the panel and Damon\'s context show nothing of an excluded project, and everything comes back with the switch', async () => {
  const h = await start(); const now = Date.now();
  for (const args of [{ text: 'Release build', projectId: 'w-ios' }, { text: 'Sorun: Garden iOS testleri kırmızı', critical: true }, { text: 'Check the login', projectId: 'w-tree' },
    { text: 'Onay: garden sürümü', critical: true }, { text: 'Garden notes', projectId: 'w-garden' }, { text: 'Buy a domain' }]) await h.tool('todo_list_add', { owner: 'user', ...args });
  await h.tool('status_summary_set', { projects: [{ project: 'garden-ios', text: 'Tests are red.' }, { project: 'garden', text: 'All is well.' }] });
  const card = (project, title) => ({ project, title, text: 'Do it.', why: 'It helps.', source: 'chat' });
  await h.tool('status_suggestions_set', { suggestions: [card('garden-ios', 'First'), card('garden', 'Second'), card('acme-web', 'Third')] });
  await h.assistant.tasks.add('s-tree', { title: 'Login fix', project: 'garden-ios', projectId: 'w-ios', at: now }); await h.assistant.tasks.add('s-acme', { title: 'Landing page', project: 'acme-web', projectId: 'w-acme', at: now });
  for (const [id, project, projectId] of [['s-ios', 'garden-ios', 'w-ios'], ['s-garden', 'garden', 'w-garden']]) h.assistant.endedTasks.set(id, { title: `Done in ${project}`, project, projectId, started: now, ended: now, state: 'done', result: 'ok' });
  const texts = (p) => ({ items: p.items.map((i) => i.text), tasks: p.tasks.map((t) => [t.id, t.state]), projects: p.projects.map((x) => x.id).sort(), summary: p.summary?.projects.map((x) => x.project), suggest: p.suggest?.items.map((x) => x.title) });
  const context = () => h.contexts.get('composer-plus:assistant-todos').text({ agent: h.damon });
  const before = await h.panel(); const all = texts(before); const contextBefore = context(); const stored = JSON.stringify(h.todos.store.of('s-a'));
  assert.deepEqual([all.items.length, all.tasks.length, all.summary.length, all.suggest.length, before.excluded], [6, 4, 2, 3, undefined]);

  await h.exclude();
  const off = await h.panel();
  assert.deepEqual(texts(off), { items: ['Onay: garden sürümü', 'Garden notes', 'Buy a domain'], tasks: [['s-acme', 'running'], ['s-garden', 'done']],
    projects: ['w-acme', 'w-garden'], summary: ['garden'], suggest: ['Second', 'Third'] }, 'only the included projects');
  const keep = (list, kept, key = (x) => x.id) => list.filter((x) => kept.includes(key(x)));
  assert.deepEqual(off.items, keep(before.items, off.items.map((i) => i.id)), 'the items of the included projects do not change');
  assert.deepEqual(off.projects.map((p) => p.id).sort(), all.projects.filter((id) => !['w-ios', 'w-tree'].includes(id)));
  assert.match(context(), /Garden notes/); assert.doesNotMatch(context(), /Release build|Garden iOS|Check the login/, 'Damon\'s own list');
  assert.equal(JSON.stringify(h.todos.store.of('s-a')), stored, 'nothing is deleted');
  assert.deepEqual(off.excluded.projects, ['w-ios', 'w-tree'], 'the panel gets the excluded projects for its approval buttons');
  const git = (id) => h.call(host.ASSISTANT_TODOS_PATH, undefined, `?sessionId=s-a&project=${id}`);
  assert.deepEqual([(await git('w-ios')).status, (await git('w-garden')).status], [404, 200], 'git details');
  assert.equal((await h.call(host.ASSISTANT_TODOS_PATH, { sessionId: 's-a', action: 'suggest', projects: ['w-ios'] })).status, 409, 'no Get suggestions for it');

  // The panel sends the position of a card that it shows; the file still has the hidden card before it.
  const [second] = off.suggest.items;
  const gone = await h.call(host.ASSISTANT_TODOS_PATH, { sessionId: 's-a', action: 'suggestDismiss', index: 0, at: off.suggest.at, item: second });
  assert.deepEqual([gone.status, gone.body.suggest.items.map((x) => x.title)], [200, ['Third']], 'the card that the user deleted');

  await h.exclude(false);
  const back = await h.panel();
  assert.deepEqual(texts(back), { ...all, suggest: ['First', 'Third'] }, 'everything comes back'); assert.deepEqual(back.items, before.items);
  assert.equal(back.excluded, undefined); assert.equal(context(), contextBefore);
});

test('3. Damon learns of the exclusion from his tools', async () => {
  const h = await start(); await h.exclude();
  const refused = (name, args, what) => assert.rejects(h.tool(name, args), (e) => /The user excluded .* from Damon/.test(e.message), what);
  await refused('todo_list_add', { text: 'Release build', projectId: 'w-ios' }, 'the project id');
  await refused('todo_list_add', { text: 'Release build', projectId: 'w-tree' }, 'the project of a worktree');
  await refused('todo_list_add', { text: 'Release build', sourceSessionId: 's-tree' }, 'the source chat');
  await refused('todo_list_add', { text: 'Sorun: Garden iOS testleri kırmızı' }, 'the name in the text');
  assert.deepEqual(h.todos.store.of('s-a'), [], 'a refusal adds nothing');
  await refused('status_summary_set', { projects: [{ project: 'garden-ios', text: 'Red.' }, { project: 'garden', text: 'Well.' }] }, 'the summary');
  assert.equal(h.todos.summaries.of('s-a'), undefined, 'a refusal changes no summary');
  const card = (project, title) => ({ project, title, text: 'Do it.', why: 'It helps.', source: 'chat' });
  await refused('status_suggestions_set', { suggestions: [card('garden-ios', 'First')] }, 'the suggestions');
  assert.match(await h.tool('status_suggestions_set', { suggestions: [card('garden-ios', 'First'), card('garden', 'Second')] }), /shows 1 suggestion cards \(1 about a project that the user excluded from Damon\)/);
  // Included projects next to it.
  await h.tool('todo_list_add', { text: 'garden sürümü', projectId: 'w-garden' }); await h.tool('todo_list_add', { text: 'garden-ios-next planı' });
  await h.tool('status_summary_set', { projects: [{ project: 'garden', text: 'Well.' }] });
  assert.equal(h.todos.store.of('s-a').length, 2);

  const list = async (args = {}) => JSON.parse(await h.tool('chats_list', args)); const ids = (r) => r.chats.map((c) => c.id);
  const all = await list();
  assert.deepEqual(ids(all), ['s-garden', 's-acme']); assert.equal(all.excluded, EXCLUDED.length); assert.match(all.note, /excluded from Damon are left out/);
  assert.ok(all.chats.every((c) => c.excluded === undefined), 'an included chat has no mark');
  assert.deepEqual(ids(await list({ project: 'garden' })), ['s-garden'], 'a part of the name does not show it');
  for (const project of ['garden-ios', at('garden-ios')]) {
    const named = await list({ project });
    assert.ok(EXCLUDED.every((id) => ids(named).includes(id)), `${project}: the user named it`); assert.ok(named.chats.every((c) => c.excluded === true));
  }
  await h.exclude(false);
  const again = await list(); assert.equal(again.chats.length, 7); assert.equal(again.excluded, undefined); assert.equal(again.note, undefined);
});

test('5. Damon can still read a chat of an excluded project and send it a message, and each result says that no note comes', async () => {
  const h = await start(); h.turn('s-tree'); h.turn('s-acme'); await h.exclude();
  const read = JSON.parse(await h.tool('chat_read', { chat_id: 's-tree' }));
  assert.equal(read.messages.at(-1).text, 'Reply of s-tree'); assert.match(read.excluded, /The user excluded the project "garden-ios" from Damon/);
  assert.equal(JSON.parse(await h.tool('chat_read', { chat_id: 's-acme' })).excluded, undefined);
  const sent = await h.tool('chat_send', { chat_id: 's-tree', text: 'Run the tests' });
  assert.equal(h.prompts.length, 1); assert.equal(h.prompts[0].sessionId, 's-tree');
  assert.match(sent, /The user excluded the project "garden-ios" from Damon, so you get no note/); assert.doesNotMatch(sent, /You get a note with its reply/);
  assert.match(await h.tool('chat_send', { chat_id: 's-acme', text: 'Run the tests' }), /You get a note with its reply/);
});

test('6. the name rule never hides an included project', () => {
  const list = [{ id: 'a', title: 'garden-ios', path: '/p/garden-ios' }, { id: 'b', title: 'garden', path: '/p/garden' }, { id: 'c', title: 'Notes', path: '/p/notes' }, { id: 'd', title: 'Notes', path: '/q/notes' }, { id: 'e', title: 'app', path: '/p/app' }];
  const rule = (...paths) => host.excludedRule({ chats: new Map(), projects: new Map(paths.map((p) => [p, 1])), list });
  const hit = (r, item) => r.item(typeof item === 'string' ? { text: item } : item) !== undefined;
  const one = rule('/p/garden-ios');
  for (const text of ['Sorun: garden-ios testleri', 'Garden iOS hazır', 'garden_ios', "GARDEN-IOS'un sürümü"]) assert.equal(hit(one, text), true, text);
  for (const text of ['garden', 'garden-ios-next', 'my-garden-ios', 'gardenios', 'garden-ios ve garden', '']) assert.equal(hit(one, text), false, text);
  assert.equal(hit(one, { projectId: 'b', text: 'garden-ios' }), false, 'the project id decides'); assert.equal(hit(one, { projectId: 'a', text: 'garden' }), true);
  assert.equal(hit(rule('/p/notes'), 'Notes'), false, 'an included project has the same name'); assert.equal(hit(rule('/p/notes'), { projectId: 'c' }), true);
  assert.equal(hit(rule('/p/app'), 'the app works'), false, 'a short name counts only as a project name'); assert.equal(hit(rule('/p/app'), { project: 'App' }), true);
  // A project name decides before the text: a line of an included project can name an excluded one.
  assert.equal(hit(one, { project: 'garden', text: 'Continues after the garden-ios outage.' }), false, 'an included project');
  assert.equal(hit(one, { project: 'Kitchen', text: 'Continues after the garden-ios outage.' }), false, 'a name that dsh does not know');
  assert.equal(hit(one, { project: 'garden-ios', text: 'garden is ready' }), true); assert.equal(hit(one, { project: 'garden-ios (fix-login)', text: 'Ready' }), true, 'the name in a longer project name');
  assert.equal(rule().any, false);
});

test('6. a project name that is an ordinary word excludes only what means the project', () => {
  const list = [{ id: 'w-test', title: 'test', path: '/p/test' }, { id: 'w-zed', title: 'zed', path: '/p/test/zed' }, { id: 'w-garden', title: 'garden', path: '/p/garden' },
    { id: 'w-proxy', title: 'aiproxy', path: '/p/aiproxy' }, { id: 'w-web', title: 'Web Server', path: '/p/web-server' }];
  const rule = host.excludedRule({ chats: new Map(), projects: new Map(['/p/test', '/p/aiproxy', '/p/web-server'].map((p) => [p, 1])), list });
  const hit = (item) => rule.item(typeof item === 'string' ? { text: item } : item)?.title;
  for (const text of ['Test the login page', 'Run the test again', 'Onay: test sonuçları hazır', 'Login test: passed', 'Read the test report', 'Click "Test"', 'Open /x/p/test/a.md',
    'Next step: test', 'Create a test project', 'Bir test projesi oluştur', 'Click "Test" in the project', 'Read /p/test/zed/a.md', 'test: garden is red', 'Restart the web server']) {
    assert.equal(hit(text), undefined, text); if (!text.includes('garden')) assert.equal(rule.named(text), undefined, `todo_list_add takes it: ${text}`);
  }
  assert.equal(hit({ project: 'Test lab', text: 'Ready' }), undefined, 'a project that dsh does not know');
  // The label, the path, the project id and a name in quotes next to the word "project" mean the project.
  for (const text of ['test', 'test: build is red', 'Sorun: Test: derleme kırmızı', 'test (fix-login): ready', '[test] Release', '[w-test] Release', 'Onay: "test" projesi yayınlansın', 'The project “test” is red', 'Clone the `test` repository', '「test」プロジェクト', 'Read /p/test/a.md']) assert.equal(hit(text), 'test', text);
  assert.equal(hit('[web-server] Release'), 'Web Server'); assert.equal(hit('/p/web-server'), 'Web Server');
  for (const item of [{ project: 'Test', text: 'Ready' }, { project: 'test (fix-login)', text: 'Ready' }, { projectId: 'w-test', text: 'Ready' }]) assert.equal(hit(item), 'test', JSON.stringify(item));
  // Another name counts as before: the word alone means the project.
  for (const text of ['Onay: aiproxy dalı', 'Run the aiproxy test']) assert.equal(hit(text), 'aiproxy', text);
  // An ordinary name of an included project does not bring a line about an excluded project back, but its label does.
  const other = host.excludedRule({ chats: new Map(), projects: new Map([['/p/aiproxy', 1]]), list }); const about = (text) => other.item({ text })?.title;
  assert.equal(about('Onay: aiproxy dalı main\'e alınsın, test geçti'), 'aiproxy'); assert.equal(about('test: continues after the aiproxy outage'), undefined);
});

test('7. a project that left dsh\'s list stays excluded, also after a dsh restart, and its items come back with the switch', async () => {
  // A worktree outside `.worktrees/`: when its folder is gone, only the memory of the Host knows its repository.
  const far = at('far-tree'); git(at('garden-ios'), 'worktree', 'add', '-q', '-b', 'fix/far', far);
  const extra = [{ id: 'w-far', title: 'far-tree', path: far, sessionIds: [] }];
  const h = await start({ extra }); const texts = async (x = h) => (await x.panel()).items.map((i) => i.text);
  await h.tool('todo_list_add', { text: 'Far step', projectId: 'w-far' }); await h.tool('todo_list_add', { text: 'Tree step', projectId: 'w-tree' });
  await h.tool('todo_list_add', { text: 'Main step', projectId: 'w-ios' }); await h.tool('todo_list_add', { text: 'Garden step', projectId: 'w-garden' });
  const file = join(h.dir, 'assistant-projects.json');
  await until(() => { try { return JSON.parse(readFileSync(file, 'utf8'))['w-far']?.main === at('garden-ios'); } catch { return false; } }, 'the project is remembered');
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600, 'an owner-only file');
  const written = statSync(file).mtimeMs; await h.panel(); await pause(30); assert.equal(statSync(file).mtimeMs, written, 'no write without a change');

  await h.exclude(); assert.deepEqual(await texts(), ['Garden step']);
  git(at('garden-ios'), 'worktree', 'remove', far);
  for (const id of ['w-far', 'w-tree', 'w-ios']) h.workspaces.splice(h.workspaces.findIndex((w) => w.id === id), 1);
  assert.deepEqual(await texts(), ['Garden step'], 'the projects left the list');
  assert.equal(h.assistant.excluded.rule().chat('s-old', far)?.title, 'garden-ios', 'a chat of the removed worktree');

  // The restart: this dsh never listed the worktree project, and the project is excluded again after its removal.
  const next = await start({ home: h.home });
  assert.deepEqual(await texts(next), ['Garden step'], 'after a restart');
  await next.exclude(false); assert.deepEqual((await texts(next)).sort(), ['Far step', 'Garden step', 'Main step', 'Tree step'], 'nothing was deleted');
  await next.exclude(); assert.deepEqual(await texts(next), ['Garden step'], 'excluded after it left the list');
});

test('8. a text that names an excluded and an included project needs a projectId', async () => {
  const h = await start(); await h.exclude(); const add = (args) => h.tool('todo_list_add', args);
  await assert.rejects(add({ text: 'Compare garden-ios with garden' }), (e) => /The user excluded the project "garden-ios" from Damon/.test(e.message) && /call todo_list_add again with the projectId/.test(e.message));
  assert.deepEqual(h.todos.store.of('s-a'), []);
  await add({ text: 'Compare garden-ios with garden', projectId: 'w-garden' });
  assert.deepEqual((await h.panel()).items.map((i) => i.text), ['Compare garden-ios with garden'], 'the projectId decides, so the panel shows it');
  // A project name that is an ordinary word: only a text that means the project is refused, and the panel gets the mark.
  const w = h.workspaces.find((x) => x.id === 'w-ios'); w.title = 'login';
  await assert.rejects(add({ text: 'login: new icon' }), /projectId of that project/); await add({ text: 'login: new icon', projectId: 'w-acme' });
  await add({ text: 'Test the login page' });
  const shown = await h.panel(); assert.deepEqual(shown.items.map((i) => i.text).slice(1), ['login: new icon', 'Test the login page']);
  assert.deepEqual(['login', 'garden ios', 'garden'].map((name) => shown.excluded.names.find(([key]) => key === name)), [['login', true, true], ['garden ios', true, false], ['garden', false, false]]);
  // An item that is on the list already can still change its owner.
  await h.exclude(false); await add({ text: 'garden and garden-ios' }); await h.exclude();
  assert.match(await add({ text: 'garden and garden-ios', owner: 'agent' }), /^Already on the list/);
});

test('9. the project list of Settings names the excluded project of a worktree and of a symlink', async () => {
  const h = await start({ extra: [{ id: 'w-link', title: 'link', path: at('link'), sessionIds: [] }] });
  const rows = async () => Object.fromEntries((await h.call(host.ASSISTANT_NOTIFY_CHAT_PATH)).body.projects.map((p) => [p.title, [p.off, p.inherited]]));
  const free = { 'garden-ios': [false, undefined], 'fix-login': [false, undefined], garden: [false, undefined], 'acme-web': [false, undefined], link: [false, undefined] };
  assert.deepEqual(await rows(), free);
  await h.exclude(); assert.deepEqual(await rows(), { ...free, 'garden-ios': [true, undefined], 'fix-login': [false, 'garden-ios'], link: [false, 'garden-ios'] });
  await h.exclude(false); assert.deepEqual(await rows(), free);
});

test('10. hidden items take no place in the to-do list, and a restart keeps them', async () => {
  const h = await start(); const max = host.TODO_LIMITS.items;
  await h.todos.store.change('s-a', () => ({ list: Array.from({ length: max }, (_, i) => ({ id: i.toString(16).padStart(8, '0'), text: `Step ${i}`, owner: 'user', created: i, projectId: 'w-ios' })) }));
  const add = (text, x = h) => x.tool('todo_list_add', { text, projectId: 'w-garden' });
  await assert.rejects(add('Water the plants'), /Remove one first/, 'the list is full');
  await h.exclude(); await add('Water the plants');
  const next = await start({ home: h.home }); await add('Buy seeds', next);
  assert.deepEqual((await next.panel()).items.map((i) => i.text), ['Water the plants', 'Buy seeds']);
  await next.exclude(false); assert.equal((await next.panel()).items.length, max + 2, 'nothing was deleted');
  await assert.rejects(add('One more', next), /Remove one first/);
});

test('the panel\'s copy of the name rule gives the answer of the Host', () => {
  let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
  const ANCHOR = '/** Feature switches, in Settings order.'; const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8'); assert.ok(src.includes(ANCHOR));
  (0, eval)(src.replace(ANCHOR, `globalThis.__ex = { excludedIn };\n    ${ANCHOR}`)); mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
  let seed = 7; const pick = (list) => list[(seed = (seed * 48271) % 2147483647) % list.length];
  const WORDS = ['garden', 'ios', 'İOS', 'ışık', 'Çiçek', 'cicek', 'web', 'c++', 'a.b', '(x)', 'Garden', 'test', 'LOGIN', '[test]', 'project', '"test"', 'проект', '/none/0', 'w1'];
  const SEPS = ['-', '_', ' ', '  ', ' ve ', ', ', "'", '/', ': ', ':'];
  const text = (n) => { let out = pick(WORDS); while (--n > 0) out += pick(SEPS) + pick(WORDS); return out; };
  let hits = 0; let weak = 0;
  for (let i = 0; i < 1000; i++) { // each round compiles new regular expressions, which is slow on a busy computer
    const list = Array.from({ length: 1 + i % 5 }, (_, n) => ({ id: `w${n}`, title: text(1 + n % 3), path: `/none/${n}` }));
    const names = host.excludedRule({ chats: new Map(), projects: new Map(list.filter((_, n) => n % 2 === 0).map((w) => [w.path, 1])), list }).names();
    const line = text(1 + i % 6); const want = host.excludedIn(line, names) !== undefined; hits += want;
    const sent = names.map(([key, hit, word]) => [key, hit !== undefined, word]); // as the panel gets it
    assert.equal(globalThis.__ex.excludedIn(line, sent), want, `${JSON.stringify(line)} with ${JSON.stringify(sent)}`);
    weak += !want && host.excludedIn(line, names.map(([key, hit]) => [key, hit])) !== undefined;
  }
  assert.ok(hits > 50 && hits < 950 && weak > 5, `each answer occurs (${hits}, ${weak} ordinary words)`);
});
