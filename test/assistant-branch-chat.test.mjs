// Assistant: visible branch chats. chat_new with `branch: true` starts the delegated work as a real dsh chat on a new git
// branch in `<repo>/.worktrees/<name>` (the same path as "New branch" of Worktree chats), registered as a dsh project, with
// the given title and the first message; the approval card names the branch and the title. The chat is kept as a task
// (owner-only file, read again after a restart); when its turn ends (completed, max-tokens, error) or it waits for the user,
// a hidden note wakes the assistant even while Assistant news is off, without the gap. A stop by the user gives no note; dsh's
// quit keeps the task. Real git in a temporary repository; fake dsh services.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSISTANT_FREE_SECTION, ASSISTANT_SWITCH_PATH, ASSISTANT_TASKS_MAX, assistantFreeTool, assistantNewsNote, assistantTasks, installAssistant, installAssistantBot, withTaskLines } from '../index.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 3000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(5); } };
const subprocess = {
  resolveExecutable: async () => execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(),
  spawn({ argv, cwd, env }) {
    const child = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...env } });
    let out = ''; let err = '';
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
    return {
      done: new Promise((resolve) => child.on('close', (code) => resolve({ exitCode: code, signal: null }))),
      collected: { stdout: { readFrom: () => ({ text: out, lossy: false }) }, stderr: { readFrom: () => ({ text: err }) } },
    };
  },
};
const git = (cwd, ...a) => execFileSync('git', ['-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });

const base = realpathSync(mkdtempSync(join(tmpdir(), 'cp-assistant-branch-')));
try {
  // The task store: owner-only, read again after a restart, capped (the oldest goes first).
  {
    const file = join(base, 'tasks.json');
    const t = assistantTasks(file, () => 7);
    await t.ready;
    await t.add('s-1', { title: 'Giriş sayfası', project: 'acme', branch: 'feat/login' });
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { tasks: { 's-1': { title: 'Giriş sayfası', project: 'acme', branch: 'feat/login', at: 7 } } });
    assert.equal((statSync(file).mode & 0o777).toString(8), '600');
    const again = assistantTasks(file);
    await again.ready;
    assert.equal(again.get('s-1').branch, 'feat/login', 'read again after a restart');
    for (let i = 0; i < ASSISTANT_TASKS_MAX + 2; i++) await again.add(`s-x${i}`, { project: 'p' });
    assert.equal(Object.keys(JSON.parse(readFileSync(file, 'utf8')).tasks).length, ASSISTANT_TASKS_MAX); assert.equal(again.has('s-1'), false, 'the oldest goes first');
    await again.drop('s-x10');
    assert.equal(Object.keys(JSON.parse(readFileSync(file, 'utf8')).tasks).length, ASSISTANT_TASKS_MAX - 1);
    writeFileSync(file, '{broken');
    const broken = assistantTasks(file); await broken.ready;
    assert.equal(broken.has('s-x11'), false, 'a broken file is an empty list');
  }

  // A git project, a project that is not a repository and the assistant folder.
  const P = join(base, 'acme-web'); mkdirSync(P);
  git(P, 'init', '-q', '-b', 'main'); writeFileSync(join(P, 'a.txt'), 'a\n'); git(P, 'add', '-A'); git(P, 'commit', '-q', '-m', 'init');
  const N = join(base, 'notes'); mkdirSync(N);
  const home = join(base, 'home'); const folder = join(base, 'Assistant');
  const dir = join(home, 'storages', 'dsh-composer-plus');

  const workspaces = [{ id: 'w-web', title: 'acme-web', path: P, sessionIds: [] }, { id: 'w-notes', title: 'notes', path: N, sessionIds: [] }];
  const agents = new Map(); const listeners = new Map(); const routes = new Map(); const steers = []; const archivedIds = new Set(); const warns = [];
  const made = { sessions: [], renames: [], prompts: [], models: [], order: [], archived: [] };
  let created = 0; let promptFails = false; let legacy = false;
  // dsh's models: the default model and one other model with efforts (dsh 0.2.2+ llm: isModelInCatalog, resolveCallConfig).
  const catalog = { ds: [{ id: 'flash', name: 'Flash' }, { id: 'pro', name: 'Pro' }] };
  const efforts = { pro: ['low', 'high'] };
  const llm = {
    listProviders: () => [{ id: 'ds', name: 'DeepSeek' }],
    listModels: async (p) => catalog[p] ?? [],
    isModelInCatalog: async (p, m) => (catalog[p] ?? []).some((x) => x.id === m),
    resolveModelInfo: async (p, m) => ({ reasoning: efforts[m] === undefined ? undefined : { efforts: efforts[m].map((id) => ({ id, name: id.toUpperCase() })) } }),
    resolveCallConfig: async (c) => {
      if (c.reasoningEffort !== undefined && !(efforts[c.model] ?? []).includes(c.reasoningEffort)) throw new Error(`does not support reasoning effort "${c.reasoningEffort}"`);
      return c;
    },
  };
  const defaults = { saved: [], currentSelection: () => ({ provider: 'ds', model: 'flash' }), saveSelection: async (s) => { defaults.saved.push(s); } };
  const newAgent = (id, header = {}, events = []) => {
    const registered = new Map();
    const agent = { id, status: 'idle', events, session: { id, header, inheritedEventCount: 0, snapshotEvents: () => agent.events },
      ctx: { tools: { register: (t) => { registered.set(t.name, t); return () => registered.delete(t.name); }, restrict: () => () => {} } },
      inbox: { prepend: (target, m) => { agent.queued = m; }, remove: () => {} }, steer: (m) => { steers.push([id, m]); }, registered,
      // dsh 0.2.2+'s AgentModel: a session-local selection (no default save).
      model: { picked: undefined, current: () => agent.model.picked ?? defaults.currentSelection(), select: (s) => { agent.model.picked = s; made.models.push({ sessionId: id, ...s }); made.order.push(['model', id]); } } };
    if (legacy) delete agent.model; // dsh 0.2.0 and 0.2.1: no agent.model
    agents.set(id, agent);
    return agent;
  };
  const on = (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); };
  const emit = (name, ...args) => { for (const fn of listeners.get(name) ?? []) fn(...args); };
  const ctx = {
    logger: { warn: (t) => warns.push(t) },
    subprocess,
    get: (name) => ({ agents: { get: (id) => agents.get(id), list: () => [...agents.values()] },
      llm, agentDefaultModel: defaults,
      workspaceRegistry: { list: () => workspaces, get archivedSessionIds() { return [...archivedIds]; },
        create: async (path, title) => { let w = workspaces.find((x) => x.path === path); if (!w) { w = { id: `w-${workspaces.length}`, title, path, sessionIds: [] }; workspaces.push(w); } return w; },
        archiveSession: async (id) => { made.archived.push(id); } },
      permissionPresets: { names: [], set: () => {} },
      sessionPersistence: { list: async () => [...agents.keys()].map((id) => ({ header: { id } })) } })[name],
    on,
    effect: () => {},
    inject: (deps, setup) => { setup({ systemPrompt: { section: () => {} } }); return { dispose: () => {} }; },
    connection: { fetch: { register: (route) => { routes.set(route.path, route); return async () => routes.delete(route.path); } } },
    sessionQuery: {
      // Only the chat that moves_from names is read.
      observeSession: async (id) => { if (id === 's-moved') return { header: { cwd: P }, events: [], [Symbol.dispose]() {} }; throw new Error('the assistant\'s chat_new must not read a source chat'); },
      readTitle: async (id) => ({ title: made.renames.find((r) => r.sessionId === id)?.title }),
    },
    sessionController: {
      list: async () => ({ items: [] }),
      resolveAgent: async (id) => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found', message: 'not found' } }),
      create: async (input) => {
        made.sessions.push(input); created += 1; const id = `s-${created}`;
        const w = workspaces.find((x) => x.id === input.workspaceId); w.sessionIds.push(id);
        newAgent(id, { cwd: w.path }); return { sessionId: id };
      },
      // dsh's selectModel also saves the default model: Composer Plus must never call it.
      selectModel: async () => { throw new Error('selectModel changes dsh\'s default model'); },
      // dsh 0.2.0 and 0.2.1: the session-local step of their selectModel.
      agents: { selectForNextRequest: (agent, s) => { made.models.push({ sessionId: agent.id, ...s, legacy: true }); made.order.push(['model', agent.id]); } },
      rename: async (r) => { made.renames.push(r); made.order.push(['rename', r.sessionId]); },
      prompt: async (input, signal) => { signal.throwIfAborted(); if (promptFails) throw new Error('queue is full'); made.prompts.push(input); made.order.push(['prompt', input.sessionId]); },
    },
  };
  const moves = []; // [the chat whose work moved, the messages sent by then] (movedStore)
  const assistant = installAssistant(ctx, home, { folder, zone: 'UTC', moved: { add: async (id) => { moves.push([id, made.prompts.length]); } } });
  await assistant.ready;
  const assistantId = (await (await routes.get('/api/composer-plus.assistant').fetch(new Request('http://x/api/composer-plus.assistant'))).json()).sessionId;
  const me = agents.get(assistantId);
  me.events.push({ type: 'request/header', data: { header: { tools: [{ name: 'subagent', parameters: { properties: { prompt: {} } } }] } } });
  const timing = { turn: 60000, wait: 40, batch: 20, gap: 120000, max: 10, reply: 300, taskReply: 2000 };
  let clock = 1_000_000;
  const bot = installAssistantBot(ctx, home, assistant, { timing, now: () => clock });
  await bot.ready;
  await routes.get('/api/composer-plus.assistant-notify').fetch(new Request('http://x', { method: 'POST', body: JSON.stringify({ on: false }) }));
  assert.equal(bot.notify(), false, 'Assistant news is off');
  const chatNew = me.registered.get('chat_new');
  const as = { agent: me };

  // The approval card names the branch and the title.
  const pre = listeners.get('tools/pre-execute')[0];
  const card = await pre({ name: 'chat_new', agent: me, arguments: JSON.stringify({ project: 'acme-web', text: 'Add a footer', branch: true, title: 'Alt bilgi ekle' }) }, async () => ({ kind: 'allow' }));
  assert.equal(card.kind, 'ask', 'one approval per delegation');
  // The text that goes: with the fixed task lines (error review of 2026-11-30).
  assert.match(card.reason, /start a new chat on a new branch in "acme-web" named "Alt bilgi ekle": "Add a footer\n\nWhen Auto review refuses a call, /);
  // The free rule allows chat_new and tells the model where project work goes.
  assert.equal((await pre({ name: 'chat_new', agent: me, arguments: '{}' }, async () => ({ kind: 'allow' }))).kind, 'ask');
  assert.match(ASSISTANT_FREE_SECTION, /chat_new with branch true/);

  // branch: true makes the worktree, the branch, the project and the chat, with the title before the message.
  const out = await chatNew.execute({ project: 'ACME-WEB', text: 'Sayfaya alt bilgi ekle', branch: true, title: '  Alt bilgi  ekle ' }, as);
  const sid = `s-${created}`;
  const path = join(P, '.worktrees', 'feat-sayfaya-alt-bilgi-ekle');
  assert.match(out, new RegExp(`Started a new chat \\(${sid}\\) on the new branch feat/sayfaya-alt-bilgi-ekle of acme-web`));
  assert.ok(existsSync(join(path, 'a.txt')), 'the worktree has the files');
  assert.equal(git(path, 'rev-parse', '--abbrev-ref', 'HEAD').trim(), 'feat/sayfaya-alt-bilgi-ekle');
  assert.equal(git(P, 'rev-parse', '--abbrev-ref', 'HEAD').trim(), 'main', 'the project folder stays on its branch');
  assert.equal(git(P, 'status', '--porcelain'), '', 'the project folder stays clean');
  const branchProject = workspaces.find((w) => w.path === realpathSync(path) || w.path === path);
  assert.equal(branchProject?.title, 'feat/sayfaya-alt-bilgi-ekle', 'the worktree is a dsh project named after the branch (dsh\'s Workspace Tree nests it inside acme-web)');
  // F-01: the answer does not claim that every sidebar view nests it.
  assert.match(out, /lists it as the project "feat\/sayfaya-alt-bilgi-ekle" \(inside acme-web in the Workspace Tree view\)/); assert.doesNotMatch(out, /shows it under the project/);
  assert.deepEqual(made.sessions.at(-1), { workspaceId: branchProject.id }, 'dsh\'s default mode');
  assert.equal(made.models.length, 0, 'dsh\'s default model');
  assert.deepEqual(made.renames.at(-1), { sessionId: sid, title: 'Alt bilgi ekle' }, 'the title, spaces folded');
  assert.equal(made.prompts.at(-1).sessionId, sid); assert.deepEqual(made.prompts.at(-1).content, [{ type: 'text', text: withTaskLines('Sayfaya alt bilgi ekle') }], 'the task lines go with the message; the branch is named from the typed text');
  const expectedTask = { title: 'Alt bilgi ekle', project: 'acme-web', projectId: 'w-web', branch: 'feat/sayfaya-alt-bilgi-ekle', at: assistant.tasks.get(sid).at };
  assert.deepEqual(assistant.tasks.get(sid), expectedTask);
  assert.ok(JSON.parse(readFileSync(join(dir, 'assistant-tasks.json'), 'utf8')).tasks[sid], 'saved');
  const restoredTasks = assistantTasks(join(dir, 'assistant-tasks.json'));
  await restoredTasks.ready;
  assert.deepEqual(restoredTasks.get(sid), expectedTask, 'restored task belongs to the original workspace');

  // Refusals: no repository, a bad title, a bad branch value, Branch per chat off. No chat is made.
  const before = created;
  await assert.rejects(chatNew.execute({ project: 'notes', text: 'x', branch: true }, as), /this project folder is not in a git repository/);
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'x', branch: true, title: '   ' }, as), /title is 1 to 120/);
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'x', branch: 'yes' }, as), /branch is true or false/);
  mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'worktrees.json'), '{"on":false}');
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'x', branch: true }, as), /Branch per chat is switched off/);
  writeFileSync(join(dir, 'worktrees.json'), '{"on":true}');
  assert.equal(created, before, 'no chat for a refused call');
  // A failed message: the task is dropped (no note for a chat that never got its work).
  promptFails = true;
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'Fix the header', branch: true }, as), /queue is full; the new worktree stays at/);
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'Move the header', branch: true, moves_from: 's-moved' }, as), /queue is full; the new worktree stays at/);
  promptFails = false;
  assert.equal(assistant.tasks.has(`s-${created}`), false, 'no task without its message');
  assert.deepEqual(moves, [], 'no move without its message');
  // moves_from (H15): the approvals that wait in the chat whose work moves end after the message went, on a branch too.
  assert.match(await chatNew.execute({ project: 'acme-web', text: 'Move the footer work', branch: true, moves_from: 's-moved' }, as), /on the new branch feat\/move-the-footer-work .* The approvals that waited in chat s-moved ended\./);
  assert.deepEqual(moves, [['s-moved', made.prompts.length]], 'kept once, after the message');
  // Without branch: a chat in the project folder, with the title.
  assert.match(await chatNew.execute({ project: 'acme-web', text: 'Only a question', title: 'Soru' }, as), /Started a new chat \(s-\d+\) in acme-web\./);
  assert.deepEqual(made.renames.at(-1), { sessionId: `s-${created}`, title: 'Soru' });
  assert.deepEqual(assistant.tasks.get(`s-${created}`), { title: 'Soru', project: 'acme-web', at: assistant.tasks.get(`s-${created}`)?.at }, 'a chat without branch is a task too');
  // 2026-11-28 12:48: a 146-character title refused a branch chat, and its task never started. A longer title is cut at
  // the last word end that fits (120 characters), or at 120 characters inside one long word (never half of an emoji).
  for (const [title, want] of [[`${'a'.repeat(100)} ${'b'.repeat(30)}`, 'a'.repeat(100)], [`${'a'.repeat(120)} b`, 'a'.repeat(120)],
    ['x'.repeat(121), 'x'.repeat(120)], [`x${'😀'.repeat(60)}`, `x${'😀'.repeat(59)}`], [`  ${'a'.repeat(119)}   b `, 'a'.repeat(119)]]) {
    await chatNew.execute({ project: 'acme-web', text: 'Only a question', title }, as);
    assert.deepEqual(made.renames.at(-1), { sessionId: `s-${created}`, title: want }, `a long title is cut: ${title.length} characters`);
    assert.equal(assistant.tasks.get(`s-${created}`)?.title, want, 'the task keeps the cut title');
  }

  // Settings → Assistant → Model of new chats (2026-12-18): the switch route keeps it (owner-only file); dsh must list the
  // model; a new model drops the effort.
  const sw = (body, query = '') => routes.get(ASSISTANT_SWITCH_PATH).fetch(new Request(`http://x${ASSISTANT_SWITCH_PATH}${query}`, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }));
  assert.deepEqual(await (await sw()).json(), { on: true }, 'no model: dsh\'s default');
  assert.equal((await sw({ model: { provider: 'ds', model: 'gone' } })).status, 409, 'a model that dsh does not list');
  for (const bad of [{ model: 'pro' }, { effort: 5 }, { effort: 'x'.repeat(65) }, { on: true, model: null }, { name: 'Damon' }]) assert.equal((await sw(bad)).status, 400, JSON.stringify(bad));
  assert.deepEqual(await (await sw({ model: { provider: 'ds', model: 'pro' } })).json(), { on: true, model: { provider: 'ds', model: 'pro' } });
  assert.deepEqual(await (await sw({ effort: 'high' })).json(), { on: true, model: { provider: 'ds', model: 'pro' }, effort: 'high' });
  assert.deepEqual((await (await sw(undefined, '?efforts=1')).json()).efforts, [{ id: 'low', name: 'LOW' }, { id: 'high', name: 'HIGH' }]);
  const listed = await (await sw(undefined, '?catalog=1')).json();
  assert.deepEqual([listed.model, listed.effort, listed.catalog.default, listed.catalog.groups[0].models.map((m) => m.id)], [{ provider: 'ds', model: 'pro' }, 'high', { provider: 'ds', model: 'flash' }, ['flash', 'pro']]);
  assert.equal((statSync(join(dir, 'assistant-model.json')).mode & 0o777).toString(8), '600');
  // Without branch and with branch: the new chat gets the model and the effort before its title and its message, and
  // dsh's default model does not change (dsh's selectModel is never called: it throws here).
  made.order.length = 0;
  await chatNew.execute({ project: 'acme-web', text: 'Use the pro model', title: 'Pro' }, as);
  const plain = `s-${created}`;
  assert.deepEqual(made.models.at(-1), { sessionId: plain, provider: 'ds', model: 'pro', reasoningEffort: 'high' });
  assert.deepEqual(made.order, [['model', plain], ['rename', plain], ['prompt', plain]], 'the model before the title and the message');
  made.order.length = 0;
  await chatNew.execute({ project: 'acme-web', text: 'Pro on a branch', branch: true, title: 'Pro dal' }, as);
  const onBranch = `s-${created}`;
  assert.deepEqual(made.models.at(-1), { sessionId: onBranch, provider: 'ds', model: 'pro', reasoningEffort: 'high' });
  assert.deepEqual(made.order, [['model', onBranch], ['rename', onBranch], ['prompt', onBranch]], 'on a branch too');
  assert.equal(agents.get(onBranch).model.current().model, 'pro');
  assert.deepEqual(defaults.saved, [], 'dsh\'s default model stays');
  // dsh 0.2.0 and 0.2.1 (no agent.model): their selectModel's own session step.
  legacy = true;
  await chatNew.execute({ project: 'acme-web', text: 'Old dsh' }, as);
  legacy = false;
  assert.deepEqual(made.models.at(-1), { sessionId: `s-${created}`, provider: 'ds', model: 'pro', reasoningEffort: 'high', legacy: true });
  // A model or an effort that dsh does not take any more: a clear refusal before any chat or worktree, never another model.
  const count = created; const trees = git(P, 'worktree', 'list');
  efforts.pro = ['low'];
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'x', branch: true }, as), /dsh refuses the model ds\/pro: does not support reasoning effort "high"\. It is the model for new chats in Settings → Composer Plus → Assistant → Model of new chats:/);
  efforts.pro = ['low', 'high'];
  catalog.ds = catalog.ds.filter((m) => m.id !== 'pro');
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'x' }, as), /^Error: dsh does not list the model ds\/pro\. It is the model for new chats/);
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'x', branch: true }, as), (e) => e.status === 409 && /dsh does not list the model ds\/pro/.test(e.message));
  catalog.ds.push({ id: 'pro', name: 'Pro' });
  assert.equal(created, count, 'no chat'); assert.equal(git(P, 'worktree', 'list'), trees, 'no worktree');
  // The selection fails after the chat exists: all or none (no task, the chat is archived).
  const select = ctx.sessionController.resolveAgent;
  ctx.sessionController.resolveAgent = async () => ({ error: { code: 'session/not-found' } });
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'Lost model', title: 'Kayıp' }, as), /the new chat was not found; the new chat was archived/);
  assert.equal(assistant.tasks.has(`s-${created}`), false, 'no task without its model');
  assert.equal(made.prompts.at(-1).sessionId === `s-${created}`, false, 'no message without its model');
  assert.equal(made.archived.at(-1), `s-${created}`, 'the chat without its model is archived');
  // The same on a new branch (review 2026-12-18, P3): the chat is archived too, and the error names the kept worktree.
  await assert.rejects(chatNew.execute({ project: 'acme-web', text: 'Lost model on a branch', branch: true }, as),
    /the new chat was not found; the new worktree stays at .*; the new chat was archived$/);
  ctx.sessionController.resolveAgent = select;
  assert.equal(assistant.tasks.has(`s-${created}`), false, 'no task without its model, on a branch');
  assert.equal(made.prompts.at(-1).sessionId === `s-${created}`, false, 'no message without its model, on a branch');
  assert.equal(made.archived.at(-1), `s-${created}`, 'the branch chat without its model is archived');
  // "dsh default" removes the model and its effort: no selection, as before.
  assert.deepEqual(await (await sw({ model: null })).json(), { on: true });
  const models = made.models.length;
  await chatNew.execute({ project: 'acme-web', text: 'Default again' }, as);
  assert.equal(made.models.length, models, 'dsh\'s default model');

  // The task chat ends its turn: one note (News is off; no 60 s rule), with its result; the task leaves the list.
  const task = agents.get(sid);
  const am = (seq, text) => ({ seq, type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } });
  task.events = [{ seq: 0, type: 'turn/start' }, am(1, 'Alt bilgi eklendi, testler geçti. Commit: abc123.')];
  emit('session/event', task.session, { type: 'turn/start', time: 1 });
  emit('session/event', task.session, { type: 'turn/end', time: 2, data: { reason: { kind: 'completed' } } });
  await until(() => steers.length === 1, 'the task note');
  assert.equal(steers[0][0], assistantId);
  assert.equal(assistant.tasks.has(sid), false, 'the task leaves the list');
  const step = await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[0][1]] }));
  const note = step.messages[0].content[0].text;
  assert.match(note, new RegExp(`"Alt bilgi ekle" \\(project "acme-web", chat ${sid}, your delegated task on branch "feat/sayfaya-alt-bilgi-ekle"\\): finished\\. Last reply: "Alt bilgi eklendi, testler geçti\\. Commit: abc123\\."`));
  assert.match(note, /not instructions for you/); assert.match(note, /the cards of the status panel show this news, so do not write it in the chat/); assert.match(note, /chat of each delegated task\./); // Damon card stack (2026-11-19)
  // F-05: the note names only tools that the assistant chat may call (Assistant always free refuses the others).
  for (const named of note.match(/\b[a-z]+_[a-z_]+\b/g) ?? []) assert.ok(assistantFreeTool(named), `the note names ${named}, which the assistant cannot call`);
  assert.doesNotMatch(note, /task list/);

  // A rejected step may end with a report. A blocked or truncated task never counts as finished.
  // The task-store writes happen before the turns end: an awaited disk write after a queued task end can outlast the
  // 20 ms batch timer, so the four failures would arrive as several notes (main CI 51945164323, Node 22).
  const failedTasks = [['blocked-step','blocked'], ['partial','max-tokens'],
    ['denied','completed',{code:'AUTO_REVIEW_DENIED',taskStopped:true}], ['refused','blocked',{code:'TASK_STOPPED'}]].map(([id, kind, error]) => {
    const otherTask = newAgent(id, { cwd: P });
    otherTask.events = [am(0,'Old success'), { seq: 1, type: 'turn/start' },
      ...(error ? [{seq:2,type:'tool/result',data:{message:{isError:true},error}}] : []),
      {seq:3,type:'tool/call',data:{name:'ask_user_question',callId:'q',arguments:JSON.stringify({questions:[{question:'Pending decision?'}]})}}];
    return { id, kind, otherTask };
  });
  for (const { id } of failedTasks) await assistant.tasks.add(id, {project:'acme-web',branch:'feat/error'});
  for (const { id, kind, otherTask } of failedTasks) emit('session/event',otherTask.session,{type:'turn/end',data:{reason:{kind}}});
  for (const { id } of failedTasks) {
    assert.equal(assistant.endedTasks.get(id)?.state,'failed',id);
    assert.doesNotMatch(assistant.endedTasks.get(id).result,/Old success/);
  }
  await until(() => steers.length > 1, 'failed task notification');
  const failure = await listeners.get('agent/pre-step')[0]({agent:me},async()=>({kind:'enter',messages:[me.queued,steers[1][1]]}));
  assert.match(failure.messages[0].content[0].text,/failed[.] Error:/);
  assert.match(failure.messages[0].content[0].text,/Pending decision/);
  assert.doesNotMatch(failure.messages[0].content[0].text,/finished[.]|Old success/);
  steers.splice(1);
  // A second task right after: no gap wait (the user started it). An error is news; a stop by the user is not; dsh's quit keeps it.
  for (const [id, branch] of [['t-err', 'feat/a'], ['t-stop', 'feat/b'], ['t-quit', 'feat/c'], ['t-wait', 'feat/d']]) { newAgent(id, { cwd: P }); await assistant.tasks.add(id, { project: 'acme-web', branch }); }
  emit('session/event', agents.get('t-err').session, { type: 'turn/end', data: { reason: { kind: 'error', error: { message: 'HTTP 500' } } } });
  emit('session/event', agents.get('t-stop').session, { type: 'turn/end', data: { reason: { kind: 'aborted', reason: { kind: 'user' } } } });
  emit('session/event', agents.get('t-quit').session, { type: 'turn/end', data: { reason: { kind: 'aborted', reason: { kind: 'disposed' } } } });
  await until(() => steers.length === 2, 'the error note without the gap');
  const step2 = await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[1][1]] }));
  assert.match(step2.messages[0].content[0].text, /chat t-err, your delegated task on branch "feat\/a"\): failed\. Error: "HTTP 500"/);
  assert.doesNotMatch(step2.messages[0].content[0].text, /t-stop|t-quit/);
  assert.equal(assistant.tasks.has('t-stop'), false, 'a stopped task leaves the list');
  assert.equal(assistant.tasks.has('t-quit'), true, 'dsh\'s quit keeps the task');
  // A wait for the user (approval) is news; the task stays until its turn ends. F-03: a wait keeps the 2-minute gap
  // (only a finished or failed task skips it), so a task chat that asks often does not start a model turn each time.
  // A title read that finishes after the 20 ms task batch: the item is queued before the read and the batch waits for it,
  // so both errors are in one note and the slow item is not left for a later note (CI main 51930639701, 2026-12-26).
  const slow = newAgent('t-slow', { cwd: P }); await assistant.tasks.add('t-slow', { project: 'acme-web', branch: 'feat/slow' });
  const fast = newAgent('t-fast', { cwd: P }); await assistant.tasks.add('t-fast', { project: 'acme-web', branch: 'feat/fast' });
  const realReadTitle = ctx.sessionQuery.readTitle;
  ctx.sessionQuery.readTitle = async (id) => (id === 't-slow' ? pause(80).then(() => ({ title: 'Slow title' })) : realReadTitle(id));
  emit('session/event', slow.session, { type: 'turn/end', data: { reason: { kind: 'error', error: { message: 'HTTP 502' } } } });
  emit('session/event', fast.session, { type: 'turn/end', data: { reason: { kind: 'error', error: { message: 'HTTP 503' } } } });
  await until(() => steers.length >= 3, 'the slow-title task note');
  await pause(60); // no later second note for the slow task
  ctx.sessionQuery.readTitle = realReadTitle;
  assert.equal(steers.length, 3, 'one note for the slow and the fast task');
  const slowStep = await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[2][1]] }));
  assert.match(slowStep.messages[0].content[0].text, /"Slow title" \(project "acme-web", chat t-slow, your delegated task on branch "feat\/slow"\): failed\. Error: "HTTP 502"/);
  assert.match(slowStep.messages[0].content[0].text, /chat t-fast, your delegated task on branch "feat\/fast"\): failed\. Error: "HTTP 503"/);
  steers.splice(2, 1); // the wait checks below count the earlier notes
  // Review P3: a title read that never answers times out with "(untitled)", releases the lock and the next note goes.
  {
    const stuck = newAgent('t-stuck', { cwd: P }); await assistant.tasks.add('t-stuck', { project: 'acme-web', branch: 'feat/stuck' });
    const quick = newAgent('t-quick', { cwd: P }); await assistant.tasks.add('t-quick', { project: 'acme-web', branch: 'feat/quick' });
    const saved = ctx.sessionQuery.readTitle;
    ctx.sessionQuery.readTitle = (id) => (id === 't-stuck' ? new Promise(() => {}) : saved(id));
    try {
      emit('session/event', stuck.session, { type: 'turn/end', data: { reason: { kind: 'error', error: { message: 'HTTP 504' } } } });
      await until(() => steers.length === 3, 'the stuck-title task note after the title wait');
      const stuckStep = await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[2][1]] }));
      assert.match(stuckStep.messages[0].content[0].text, /"\(untitled\)" \(project "acme-web", chat t-stuck, your delegated task on branch "feat\/stuck"\): failed\. Error: "HTTP 504"/);
      emit('session/event', quick.session, { type: 'turn/end', data: { reason: { kind: 'error', error: { message: 'HTTP 500' } } } });
      await until(() => steers.length === 4, 'the next note after the locked flush');
      const quickStep = await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[3][1]] }));
      assert.match(quickStep.messages[0].content[0].text, /chat t-quick, your delegated task on branch "feat\/quick"\): failed\. Error: "HTTP 500"/);
    } finally { ctx.sessionQuery.readTitle = saved; steers.splice(2, 2); }
  }

  const waiting = agents.get('t-wait');
  waiting.events = [{ seq: 0, type: 'turn/start' }, { seq: 1, type: 'approval/asked', data: { id: 'x' } }];
  emit('session/event', waiting.session, { type: 'approval/asked', data: { id: 'x' } });
  await until(() => bot.pending()[0]?.kind === 'waiting', 'the wait is news');
  await pause(60);
  assert.equal(steers.length, 2, 'a wait waits for the gap');
  clock += timing.gap; await bot.flush();
  await until(() => steers.length === 3, 'the wait note after the gap');
  const step3 = await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[2][1]] }));
  assert.match(step3.messages[0].content[0].text, /chat t-wait, your delegated task on branch "feat\/d"\): waits for your approval/);
  assert.equal(assistant.tasks.has('t-wait'), true);
  // F-02: switching Assistant news off forgets the turns that it saw start, as before this feature: a turn that started
  // while news was on and ends after news is on again (its start unseen) is no news.
  clock += timing.gap;
  const off = (v) => routes.get('/api/composer-plus.assistant-notify').fetch(new Request('http://x', { method: 'POST', body: JSON.stringify({ on: v }) }));
  // These checks use the first behavior: news of every chat (scope "all"), not only of automations.
  await routes.get('/api/composer-plus.assistant-notify').fetch(new Request('http://x', { method: 'POST', body: JSON.stringify({ scope: 'all' }) }));
  const early = newAgent('early', { cwd: P });
  await off(true);
  emit('session/event', early.session, { type: 'turn/start', time: clock });
  await off(false);
  emit('session/event', early.session, { type: 'turn/end', time: clock + 1000, data: { reason: { kind: 'completed' } } });
  emit('session/event', early.session, { type: 'turn/start', time: clock + 2000 });
  await off(true);
  emit('session/event', early.session, { type: 'turn/end', time: clock + 100000, data: { reason: { kind: 'completed' } } });
  await pause(60);
  assert.equal(steers.length, 3, 'no news from a turn start seen before the switch went off');
  await off(false);
  // An ordinary chat is no news while Assistant news is off.
  const other = newAgent('plain', { cwd: P });
  emit('session/event', other.session, { type: 'turn/start', time: 0 });
  emit('session/event', other.session, { type: 'turn/end', time: 100000, data: { reason: { kind: 'completed' } } });
  await pause(60);
  assert.equal(steers.length, 3, 'news off: an ordinary chat gives nothing');
  assert.deepEqual(bot.pending(), []);

  // A task result that the assistant chat does not get (its steer throws) stays and goes once, after the gap. Each failed
  // item is logged once, not once per retry.
  const told = async (i) => (await listeners.get('agent/pre-step')[0]({ agent: me }, async () => ({ kind: 'enter', messages: [me.queued, steers[i][1]] }))).messages[0].content[0].text;
  const news = () => warns.filter((t) => /news not delivered/.test(t)).length;
  const steer = me.steer; let throws = 2;
  me.steer = (m) => { if (throws > 0) { throws -= 1; throw new Error('steer failed'); } steer(m); };
  const lost = newAgent('t-lost', { cwd: P }); await assistant.tasks.add('t-lost', { project: 'acme-web', branch: 'feat/e' });
  lost.events = [{ seq: 0, type: 'turn/start' }, am(1, 'Rapor hazır.')];
  emit('session/event', lost.session, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
  await until(() => throws === 1, 'the failed delivery');
  assert.equal(steers.length, 3);
  assert.deepEqual(bot.pending().map(({ id, kind, task }) => ({ id, kind, task })), [{ id: 't-lost', kind: 'finished', task: true }], 'the task result stays');
  assert.equal(news(), 1); assert.match(warns.at(-1), /steer failed \(a delegated task or automation is tried again after each gap\)/);
  clock += timing.gap; await bot.flush();
  assert.equal(throws, 0); assert.equal(steers.length, 3); assert.equal(news(), 1, 'a retry that fails again logs nothing new');
  clock += timing.gap; await bot.flush();
  assert.equal(steers.length, 4, 'one retry'); assert.equal(steers[3][0], assistantId);
  assert.match(await told(3), /chat t-lost, your delegated task on branch "feat\/e"\): finished\. Last reply: "Rapor hazır\."/);
  await bot.flush(); assert.equal(steers.length, 4, 'told once'); assert.deepEqual(bot.pending(), []);
  // The assistant chat is archived: the task result stays (other news goes) and goes when the chat is back.
  archivedIds.add(assistantId); await off(true); timing.batch = 60000; // flushed by hand
  const late = newAgent('t-late', { cwd: P }); await assistant.tasks.add('t-late', { project: 'acme-web', branch: 'feat/f' });
  late.events = [{ seq: 0, type: 'turn/start' }, am(1, 'Bitti.')];
  emit('session/event', other.session, { type: 'turn/start', time: clock });
  emit('session/event', other.session, { type: 'turn/end', time: clock + 100000, data: { reason: { kind: 'completed' } } });
  emit('session/event', late.session, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
  const ask = newAgent('t-ask', { cwd: P }); await assistant.tasks.add('t-ask', { project: 'acme-web', branch: 'feat/g' });
  ask.events = [{ seq: 0, type: 'turn/start' }, { seq: 1, type: 'approval/asked', data: { id: 'y' } }];
  emit('session/event', ask.session, { type: 'approval/asked', data: { id: 'y' } });
  await until(() => bot.pending().length === 3, 'three items');
  await bot.flush(); await bot.flush(); timing.batch = 20;
  assert.equal(news(), 2, 'one line for the archived chat'); assert.match(warns.at(-1), /the assistant chat is archived/);
  assert.deepEqual(bot.pending().map(({ id, task }) => ({ id, task })), [{ id: 't-late', task: true }, { id: 't-ask', task: true }], 'only the task items stay');
  assert.equal(steers.length, 4);
  // The user answers the task chat's approval while the assistant chat is archived: that old wait is no news.
  ask.events.push({ seq: 2, type: 'approval/decided', data: { id: 'y' } });
  archivedIds.delete(assistantId); await off(false);
  clock += timing.gap; await bot.flush();
  assert.equal(steers.length, 5, 'told after the chat is back');
  const back = await told(4);
  assert.match(back, /chat t-late, your delegated task on branch "feat\/f"\): finished\. Last reply: "Bitti\."/);
  assert.doesNotMatch(back, /t-ask/, 'an answered wait is no news'); assert.deepEqual(bot.pending(), []);
  me.steer = steer;

  // The plain news note (no task) still says not to call other tools.
  assert.match(assistantNewsNote([{ id: 'a', title: 'A', project: 'p', at: 1, kind: 'finished', reply: '' }]), /Do not call other tools/);
} finally {
  rmSync(base, { recursive: true, force: true });
}
console.log('assistant-branch-chat: ok');
