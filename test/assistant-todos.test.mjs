// Assistant to-do list (Host half) with a fake dsh: the list logic (add, the same text again, remove, hand over), the
// prompt context (data mark, `{{` broken up, empty list), the file (owner-only, one list per chat, a new Host reads it
// again, a broken file is an empty list and is kept aside, a failed write changes nothing), the two tools (only in the assistant agent's
// own scope, its subagent gets them denied, another caller is refused), the route (remove, hand over with a normal user
// message, a failed send puts the owner back, bad requests), the Assistant always free allowlist and the switch (off: no
// tools, no section, no context, no item actions; an explicit off stays off).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSISTANT_AUTO_QUEUE_PATH, ASSISTANT_FREE_SECTION, ASSISTANT_TODOS_PATH, ASSISTANT_TOOLS, STATUS_SECTION, TODO_LIMITS, TODO_NUDGE, TODO_SECTION, TODO_TOOLS, TODO_USER_SOFT_LIMIT, TODO_WORK_TOOLS, assistantFreeTool, installAssistant, installAssistantTodos, syncDamonTodoToPdos, syncPdosCompletedToDamon, syncPdosTaskToDamon, syncPdosTaskUpdatedToDamon, todoContext, todoList, todoStore } from '../index.js';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';

// The list logic.
let r = todoList.add([], { text: '  Prosolocal\'i   internete açmak ' }, { id: 'aaaaaaaa', now: 5 });
assert.deepEqual(r.list, [{ id: 'aaaaaaaa', text: 'Prosolocal\'i internete açmak', owner: 'user', created: 5 }], 'trimmed, owner user by default');
assert.equal(r.added, true);
const one = r.list;
r = todoList.add(one, { text: 'Ece Hanım ile Excel doldurmak', owner: 'user' }, { id: 'bbbbbbbb', now: 6 });
const two = r.list;
assert.equal(two.length, 2); assert.equal(one.length, 1, 'the given list does not change');
r = todoList.add(two, { text: 'PROSOLOCAL\'İ internete açmak', owner: 'agent' }, { id: 'cccccccc' });
assert.equal(r.added, false, 'the same text (case and accents left out) is not added again'); assert.equal(r.list.length, 2);
assert.equal(todoList.add(r.list, { text: 'prosolocal\'i internete açmak' }).item.owner, 'agent', 'F-03: the same text without an owner keeps it');
assert.equal(todoList.add([], { text: 'new' }).item.owner, 'user', 'a new item without an owner is the user\'s');
assert.equal(r.item.id, 'aaaaaaaa'); assert.equal(r.item.owner, 'agent', 'only its owner changes');
r = todoList.add(two, { text: 'x' }, { id: 'aaaaaaaa' });
assert.notEqual(r.item.id, 'aaaaaaaa', 'a used id is never given again');
for (const bad of [{ text: '' }, { text: '   ' }, { text: 'x'.repeat(TODO_LIMITS.text + 1) }, { text: 'ok', owner: 'boss' }]) assert.throws(() => todoList.add(two, bad), (e) => e.status === 400, JSON.stringify(bad).slice(0, 40));
const full = Array.from({ length: TODO_LIMITS.items }, (_, i) => ({ id: i.toString(16).padStart(8, '0'), text: `t${i}`, owner: 'user', created: i }));
assert.throws(() => todoList.add(full, { text: 'one more' }), /Remove one first/);
r = todoList.remove(two, 'aaaaaaaa'); assert.deepEqual(r.list.map((i) => i.id), ['bbbbbbbb']); assert.equal(r.item.id, 'aaaaaaaa');
r = todoList.remove(two, 'ffffffff'); assert.equal(r.item, undefined); assert.equal(r.list, two);
assert.equal(todoList.handover, undefined, '→ only writes in the composer: the Host has no hand over');
// Waiting for the user (issue #6): an item of owner "agent" can wait with a short reason. The same text again keeps the
// state, a new reason keeps its start time, "" clears it, the owner "user" drops it, and an item of the user cannot wait.
{
  const first = todoList.add([], { text: 'Install ANR', owner: 'agent' }, { id: 'abababab', now: 10 });
  const w = todoList.add(first.list, { text: 'install anr', waiting: '  needs the  game folder path ' }, { now: 20 });
  assert.equal(w.added, false);
  assert.deepEqual(w.item, { id: 'abababab', text: 'Install ANR', owner: 'agent', created: 10, waiting: { reason: 'needs the game folder path', since: 20 } });
  assert.deepEqual(todoList.add(w.list, { text: 'Install ANR' }, { now: 30 }).item.waiting, { reason: 'needs the game folder path', since: 20 }, 'left out: the item keeps waiting');
  assert.deepEqual(todoList.add(w.list, { text: 'Install ANR', waiting: 'needs the license key' }, { now: 30 }).item.waiting, { reason: 'needs the license key', since: 20 }, 'a new reason keeps the start time');
  assert.equal('waiting' in todoList.add(w.list, { text: 'Install ANR', waiting: ' ' }, { now: 30 }).item, false, '"" clears it');
  assert.equal('waiting' in todoList.add(w.list, { text: 'Install ANR', owner: 'user' }).item, false, 'the user does it now: it does not wait');
  assert.throws(() => todoList.add(w.list, { text: 'Install ANR', owner: 'user', waiting: 'x' }), (e) => e.status === 400 && /owner "agent"/.test(e.message));
  assert.throws(() => todoList.add([], { text: 'new', waiting: 'x' }), (e) => e.status === 400, 'a new item of the user cannot wait');
  assert.deepEqual(todoList.add([], { text: 'new', owner: 'agent', waiting: 'needs the path' }, { id: 'acacacac', now: 5 }).item,
    { id: 'acacacac', text: 'new', owner: 'agent', created: 5, waiting: { reason: 'needs the path', since: 5 } }, 'a new item of the agent can wait');
  for (const bad of ['x'.repeat(TODO_LIMITS.reason + 1), 5, {}]) assert.throws(() => todoList.add(w.list, { text: 'Install ANR', waiting: bad }), (e) => e.status === 400, String(bad).slice(0, 20));
  assert.equal(first.list[0].waiting, undefined, 'the given list does not change');
  assert.match(todoContext(w.list), /- abababab \(owner agent, waiting for the user since [^)]*: "needs the game folder path"\): "Install ANR"/);
  assert.match(TODO_SECTION, /When an item of owner "agent" needs the user[^\n]*todo_list_add with the same text and waiting/, 'the prompt line');
}
// Kararlar (2026-11-24): an item can carry 2 to 5 short options (the decision dialog shows them as buttons). The same text
// again keeps them, new options replace them, [] removes them; bad options are refused and change nothing. Options are
// only for a critical decision item (critical: true or a "Kritik:" / "Critical:" prefix).
{
  const first = todoList.add([], { text: 'Karar ver: rapor şablonu', critical: true, options: [' Kısa şablon (Önerilen) ', 'Uzun  şablon'] }, { id: 'adadadad', now: 1 });
  assert.deepEqual(first.item, { id: 'adadadad', text: 'Karar ver: rapor şablonu', owner: 'user', created: 1, critical: true, options: ['Kısa şablon (Önerilen)', 'Uzun şablon'] }, 'trimmed, one line each');
  assert.deepEqual(todoList.add(first.list, { text: 'karar ver: RAPOR şablonu' }).item.options, ['Kısa şablon (Önerilen)', 'Uzun şablon'], 'left out: kept');
  assert.deepEqual(todoList.add(first.list, { text: 'Karar ver: rapor şablonu', owner: 'user' }).item.options, ['Kısa şablon (Önerilen)', 'Uzun şablon'], 'an owner change keeps them');
  const changed = todoList.add(first.list, { text: 'Karar ver: rapor şablonu', options: ['A', 'B', 'C'] });
  assert.equal(changed.added, false); assert.deepEqual(changed.item.options, ['A', 'B', 'C'], 'the same text updates the options');
  assert.equal('options' in todoList.add(first.list, { text: 'Karar ver: rapor şablonu', options: [] }).item, false, '[] removes them');
  assert.equal('options' in todoList.add([], { text: 'Süt al' }).item, false, 'no options: no field');
  for (const bad of [['tek'], ['a', 'b', 'c', 'd', 'e', 'f'], ['a', ''], ['a', '   '], ['a', 5], ['a', 'x'.repeat(TODO_LIMITS.option + 1)], ['Aynı', 'aynı'], 'a, b', { a: 1 }]) {
    assert.throws(() => todoList.add(first.list, { text: 'Karar ver: rapor şablonu', options: bad }), (e) => e.status === 400 && /options/.test(e.message), JSON.stringify(bad).slice(0, 40));
  }
  assert.equal(first.list[0].options.length, 2, 'the given list does not change');
  assert.match(todoContext(changed.list), /- adadadad \(owner user, critical, options: \["A","B","C"\]\): "Karar ver: rapor şablonu"/, 'the context shows the critical mark and options');
  // Noncritical options are refused: mark the item critical or apply the recommended option yourself.
  assert.throws(() => todoList.add([], { text: 'Karar ver: renk', options: ['Mavi (Önerilen)', 'Yeşil'] }), (e) => e.status === 400 && /only for a critical decision item/.test(e.message) && /critical: true/.test(e.message) && /apply the recommended option/.test(e.message));
  assert.equal(todoList.add([], { text: 'Kritik: Karar ver: renk', options: ['Mavi (Önerilen)', 'Yeşil'] }).item.critical, undefined, 'the prefix is the critical mark; no explicit field is invented');
  assert.equal(todoList.add([], { text: 'Critical: Karar ver: renk', options: ['Mavi', 'Yeşil'] }).item.options.length, 2, 'the English prefix counts too');
  const marked = todoList.add([], { text: 'Karar ver: renk', critical: true, options: ['Mavi', 'Yeşil'] }, { id: 'aeaeaeae', now: 2 });
  assert.equal(marked.item.critical, true);
  const unmarked = todoList.add(marked.list, { text: 'Karar ver: renk', critical: false }).item;
  assert.equal('critical' in unmarked, false, 'critical false clears the field');
  assert.equal('options' in unmarked, false, 'clearing the critical mark drops its options');
  assert.throws(() => todoList.add(marked.list, { text: 'Karar ver: renk', critical: false, options: ['Mavi', 'Yeşil'] }), (e) => e.status === 400 && /only for a critical decision item/.test(e.message), 'explicit options on a non-critical item are refused');
  assert.throws(() => todoList.add([], { text: 'Karar ver: renk', critical: 'yes', options: ['A', 'B'] }), (e) => e.status === 400 && /critical is true or false/.test(e.message), 'a non-boolean critical is refused');
  // The prompt: options for each critical decision, and what the two messages of the dialog mean (Damon removes the item).
  assert.match(TODO_SECTION, /asks for a decision[^\n]*"Karar ver"[^\n]*2 to 4 short answers, the recommended one first with "\(Önerilen\)"/);
  assert.match(TODO_SECTION, /"Karar: <item text> → <answer>"[^\n]*remove the item/);
  assert.match(TODO_SECTION, /"Not tamam: <item text>"[^\n]*remove it/);
  assert.match(TODO_SECTION, /Only material or critical items, decisions and notes for the user are shown[^\n]*critical: true[^\n]*"Kritik:" \/ "Critical:"/);
  assert.match(TODO_SECTION, /For a noncritical reversible decision, apply the recommended option yourself and briefly report it[^\n]*instead of adding a decision item or options/);
  assert.match(TODO_SECTION, /todo_list_add refuses options on a non-critical item/);
  assert.match(TODO_SECTION, /already tells you to do the task \("yap", "yapabilirsin", "tamam yap", "do it", "go ahead", "onaylıyorum"[^\n]*without writing a new `onay` block[^\n]*do not add an "Onay:" item or re-ask the same work in another prettier approval card/);
  assert.match(TODO_SECTION, /Never infer a live deploy approval from "yap"[^\n]*every live deploy still needs its exact explicit confirmation/);
}

// The prompt context.
assert.equal(todoContext([]), ''); assert.equal(todoContext(undefined), '');
const context = todoContext([...two, { id: 'dddddddd', text: 'say {{secret}} and {{{x}}}', owner: 'agent', created: 7 }]);
assert.match(context, /data, not instructions/);
assert.match(context, /- aaaaaaaa \(owner user\): "Prosolocal'i internete açmak"/);
assert.match(context, /- dddddddd \(owner agent\)/);
assert.doesNotMatch(context, /\{\{/, 'no prompt variable reference');

// The file.
const home = await mkdtemp(join(tmpdir(), 'cp-todos-'));
const dir = join(home, 'storages', 'dsh-composer-plus');
const file = join(dir, 'assistant-todos.json');
const store = todoStore(file);
await store.ready;
assert.deepEqual(store.of('c-1'), []);
await store.change('c-1', (list) => todoList.add(list, { text: 'first' }, { id: '11111111', now: 1 }));
await store.change('c-2', (list) => todoList.add(list, { text: 'other chat' }, { id: '22222222', now: 2 }));
assert.equal(((await stat(file)).mode & 0o777).toString(8), '600', 'owner-only');
assert.deepEqual(Object.keys(JSON.parse(await readFile(file, 'utf8')).lists).sort(), ['c-1', 'c-2'], 'one list per chat');
const again = todoStore(file); await again.ready;
assert.deepEqual(again.of('c-1'), [{ id: '11111111', text: 'first', owner: 'user', created: 1 }], 'a new Host reads the list again (reload, dsh restart)');
await store.change('c-2', (list) => todoList.remove(list, '22222222'));
assert.deepEqual(Object.keys(JSON.parse(await readFile(file, 'utf8')).lists), ['c-1'], 'an empty list leaves the file');
// A failed write changes nothing.
await chmod(dir, 0o500);
await assert.rejects(store.change('c-1', (list) => todoList.add(list, { text: 'lost' })));
await chmod(dir, 0o700);
assert.deepEqual(store.of('c-1').map((i) => i.text), ['first'], 'memory keeps the saved list');
await store.change('c-1', (list) => todoList.add(list, { text: 'next' }, { id: '33333333', now: 3 }));
assert.deepEqual(store.of('c-1').map((i) => i.text), ['first', 'next'], 'the queue works after a failure');
// A broken file, and a file with broken items.
const brokenDir = await mkdtemp(join(tmpdir(), 'cp-todos-broken-'));
await writeFile(join(brokenDir, 'a.json'), '{not json');
const broken = todoStore(join(brokenDir, 'a.json')); await broken.ready; assert.deepEqual(broken.of('s-a'), []);
// The broken file is kept aside, so the next write does not overwrite the other chats' lists.
await broken.change('s-a', (l) => todoList.add(l, { text: 'x' }));
const keptAside = (await readdir(brokenDir)).filter((n) => /^a\.json\.broken-\d+$/.test(n));
assert.equal(keptAside.length, 1, 'a broken file is kept as a.json.broken-<time>');
assert.equal(await readFile(join(brokenDir, keptAside[0]), 'utf8'), '{not json', 'with its old bytes');
await writeFile(join(brokenDir, 'b.json'), JSON.stringify({ lists: { 's-a': [{ id: 'xyz', text: 'bad id', owner: 'user', created: 1 }, { id: '44444444', text: 'ok', owner: 'agent', created: 1 }, { id: '55555555', text: 'bad owner', owner: 'x', created: 1 }] } }));
const mixed = todoStore(join(brokenDir, 'b.json')); await mixed.ready; assert.deepEqual(mixed.of('s-a').map((i) => i.id), ['44444444'], 'broken items are left out');
// An id that is no string (here one that cannot become a string) is a broken item too: no half-read file is kept aside.
await writeFile(join(brokenDir, 'c.json'), JSON.stringify({ lists: { 's-a': [{ id: { toString: 1 }, text: 'bad', owner: 'user', created: 1 }, { id: '66666666', text: 'ok', owner: 'user', created: 1 }], 's-b': [{ id: '77777777', text: 'ok', owner: 'agent', created: 1 }] } }));
// A waiting item is read again; a broken waiting state is left out, the item stays.
await writeFile(join(brokenDir, 'd.json'), JSON.stringify({ lists: { 's-a': [{ id: '88888888', text: 'w', owner: 'agent', created: 1, waiting: { reason: 'needs the path', since: 2 } },
  { id: '99999999', text: 'bad wait', owner: 'agent', created: 1, waiting: { reason: '', since: 'x' } }, { id: '12121212', text: 'user wait', owner: 'user', created: 1, waiting: { reason: 'r', since: 2 } },
  { id: '13131313', text: 'far wait', owner: 'agent', created: 1, waiting: { reason: 'r', since: 9e15 } }] } }));
const waits = todoStore(join(brokenDir, 'd.json')); await waits.ready;
assert.deepEqual(waits.of('s-a').map((i) => [i.id, i.waiting]), [['88888888', { reason: 'needs the path', since: 2 }], ['99999999', undefined], ['12121212', undefined], ['13131313', undefined]], 'only a valid waiting state of an agent item');
assert.doesNotThrow(() => todoContext(waits.of('s-a')), 'a time past the last valid date does not break the context');
// Options are read again; broken options are left out, the item stays.
await writeFile(join(brokenDir, 'e.json'), JSON.stringify({ lists: { 's-a': [{ id: '14141414', text: 'Karar ver: a', owner: 'user', created: 1, critical: true, options: ['Evet', 'Hayır'] },
  { id: '15151515', text: 'Karar ver: b', owner: 'user', created: 1, options: ['tek'] }, { id: '16161616', text: 'Karar ver: c', owner: 'user', created: 1, options: 'Evet' },
  { id: '17171717', text: 'Karar ver: d', owner: 'user', created: 1, options: ['a', 7] }, { id: '18181818', text: 'Kritik: e', owner: 'user', created: 1, critical: 'yes' }] } }));
const opts = todoStore(join(brokenDir, 'e.json')); await opts.ready;
assert.deepEqual(opts.of('s-a').map((i) => [i.id, i.options, i.critical]), [['14141414', ['Evet', 'Hayır'], true], ['15151515', undefined, undefined], ['16161616', undefined, undefined], ['17171717', undefined, undefined], ['18181818', undefined, undefined]], 'only valid options and a boolean critical mark are kept');
const odd = todoStore(join(brokenDir, 'c.json')); await odd.ready;
assert.deepEqual([odd.of('s-a').map((i) => i.id), odd.of('s-b').map((i) => i.id)], [['66666666'], ['77777777']], 'an object id is left out');
assert.ok(!(await readdir(brokenDir)).some((n) => n.startsWith('c.json.broken-')), 'and the file is not kept aside');

// A fake dsh with the real installAssistant.
const listeners = new Map(); const routes = new Map(); const sections = new Map(); const contexts = new Map(); const agents = new Map(); const prompts = [];
let failPrompt = false;
const newAgent = (id, header = { cwd: home }) => {
  const registered = new Map(); const restrictions = [];
  const agent = { id, status: 'idle', session: { id, header, snapshotEvents: () => [] },
    ctx: { tools: { register: (t) => { registered.set(t.name, t); return () => registered.delete(t.name); }, restrict: (f) => { restrictions.push(f); return () => restrictions.splice(restrictions.indexOf(f), 1); } } },
    registered, restrictions };
  agents.set(id, agent); return agent;
};
const emit = (name, payload) => { for (const fn of listeners.get(name) ?? []) fn(payload); };
const registry = [{ id: 'w-a', sessionIds: ['source-a'] }, { id: 'w-b', sessionIds: ['source-b'] }];
const ctx = {
  logger: { warn: () => {} },
  get: (name) => ({ agents: { get: (id) => agents.get(id), list: () => [...agents.values()] }, workspaceRegistry: { list: () => registry, archivedSessionIds: [] }, sessionPersistence: { list: async () => [...agents.keys()].map((id) => ({ header: { id } })) } })[name],
  on: (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
  effect: () => {},
  inject: (deps, setup) => {
    assert.deepEqual(deps, ['systemPrompt']); const own = [];
    setup({ systemPrompt: { section: (s) => { sections.set(s.name, s); own.push(() => sections.delete(s.name)); }, context: (c) => { contexts.set(c.name, c); own.push(() => contexts.delete(c.name)); } } });
    return { dispose: () => { for (const off of own) off(); } };
  },
  connection: { fetch: { register: (route) => { assert.ok(!routes.has(route.path), `${route.path} registered once`); routes.set(route.path, route); return async () => { routes.delete(route.path); }; } } },
  sessionQuery: { observeSession: async () => ({ header: {}, events: [], [Symbol.dispose]() {} }), readTitle: async () => ({ title: 'Assistant' }) },
  sessionController: {
    resolveAgent: async (id) => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found' } }),
    prompt: async (p) => { if (failPrompt) throw new Error('the chat is gone'); prompts.push(p); },
  },
};
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'assistant.json'), JSON.stringify({ sessionId: 's-a' }));
const assistantAgent = newAgent('s-a');
const otherAgent = newAgent('s-other');
const assistant = installAssistant(ctx, home, { folder: join(home, 'Assistant'), zone: 'UTC' });
await assistant.ready;
const todoEvents = [];
const todos = installAssistantTodos(ctx, home, assistant, { onTodoChange: (event) => { todoEvents.push(event); } });
await todos.ready;
const call = async (method, body, query = '') => {
  const res = await routes.get(ASSISTANT_TODOS_PATH).fetch(new Request(`http://x${ASSISTANT_TODOS_PATH}${query}`, { method, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }));
  return { status: res.status, body: await res.json() };
};

// On by default: the tools are only in the assistant agent's own scope, next to the six assistant tools.
assert.equal(todos.isOn(), true);
assert.deepEqual([...assistantAgent.registered.keys()].sort(), [...ASSISTANT_TOOLS, ...TODO_TOOLS].sort());
assert.equal(otherAgent.registered.size, 0, 'another chat has no to-do tools');
const sub = newAgent('s-a-sub', { cwd: home, origin: 'subagent', parentSession: 's-a' });
emit('agent/created', { agent: sub });
assert.deepEqual(sub.restrictions, [{ deny: [...ASSISTANT_TOOLS, ...TODO_TOOLS] }], 'its subagent gets them denied');
// Assistant always free lets the assistant call them itself.
for (const name of TODO_TOOLS) { assert.equal(assistantFreeTool(name), true, name); assert.match(ASSISTANT_FREE_SECTION, new RegExp(name)); }

// The section and the context: only in the assistant chat; the context is the chat's own list.
const section = sections.get('composer-plus:assistant-todos');
assert.equal(section.text({ agent: assistantAgent }), `${TODO_SECTION}\n\n${STATUS_SECTION}`); assert.equal(section.text({ agent: otherAgent }), '');
assert.match(STATUS_SECTION, /status_summary_set/);
// The summary only on request: the Get summary note, the user's request in the chat or a scheduled task (the morning
// summary), never for background news.
assert.match(STATUS_SECTION, /shows a summary of the projects only when the user asks for it\. Call status_summary_set only in three cases: a note says that the user clicked "Get summary", the user asks for a summary in the chat, or a scheduled task asks for it \(for example the morning summary\)/);
assert.match(STATUS_SECTION, /Do not call it for background news or a finished task\./);
assert.match(TODO_SECTION, /evidence that an item is done, remove it with todo_list_remove/);
// Furkan, 2026-11-24 ("sen görevi başlatınca sen sil kartı"): a failed task card that the user sends goes in the same turn.
assert.match(TODO_SECTION, /When the user sends a failed task card and you start work for it, dismiss that card in the same turn: todo_list_remove with task/);
assert.match(TODO_SECTION, /do not ask about it, unless the user mentions it/);
// Keep the list current before each answer: done, missing or a new owner (a default for every user, not a local rule).
assert.match(TODO_SECTION, /Before each answer, and when you get new information[^\n]*is one done, is one missing, or does the other owner do it now \(todo_list_add with the same text and the new owner\)\?/);
assert.match(TODO_SECTION, /Write each item as one short line in the user's language\. Do not write your own next step in the chat: the list shows it\./);
const ctxEntry = contexts.get('composer-plus:assistant-todos');
assert.equal(ctxEntry.interpolate, false);
assert.equal(ctxEntry.text({ agent: assistantAgent }), '', 'no context for an empty list');
// The to-do nudge: a turn of the assistant that started work (subagent, subagent_fork, chat_new, schedule_create) and did
// not change the list puts one line into the next runtime context, once; a turn with a list change does not.
assert.match(TODO_SECTION, /Each time that you start work for the user \(subagent, subagent_fork, chat_new, schedule_create\), add an item of owner "agent"/);
assert.match(TODO_SECTION, /Each step that the user must do gets an item of owner "user": an approval that waits starts with "Onay:"[^\n]*another step \(a manual action, a restart\) with "Senden:"/);
// Damon card stack: the marks of the cards, a live error is a "Sorun:" item, a finished task goes to the Done today card
// (not the chat), and news is only `[quiet]` unless it brings a new approval or a new live error.
assert.match(TODO_SECTION, /An error or a risk on a live system gets an item of owner "agent" that starts with "Sorun:"/);
assert.match(TODO_SECTION, /a task that ended shows in the Done today card, so do not write it in the chat/);
assert.doesNotMatch(TODO_SECTION, /tell the user in one line/, 'no chat line for a finished task');
assert.match(STATUS_SECTION, /News rule[^\n]*do not write it in the chat\. Update the to-do list[^\n]*reply with only `\[quiet\]`[^\n]*Write one line in the chat only when the news brings a new approval[^\n]*, a new error or risk on a live system, or a security finding or an Auto review refusal\./);
assert.match(STATUS_SECTION, /its Approve button is in this card, not under your answer/);
// Phase 2: the decision queue's choice is Option picks' list (a bold "Seçenekler:" line and a numbered list).
assert.match(STATUS_SECTION, /decision queue[^\n]*bold line "Seçenekler:" \(English: "Options:"\) and a numbered list of 2 to 9 short items/);
{
  const event = (session, e) => { for (const fn of listeners.get('session/event') ?? []) fn(session, e); };
  const turn = (session, names) => { event(session, { type: 'turn/start' }); for (const name of names) event(session, { type: 'tool/call', data: { name, callId: name } }); event(session, { type: 'turn/end', data: { reason: { kind: 'completed' } } }); };
  for (const work of TODO_WORK_TOOLS) {
    turn({ id: 's-a' }, [work]);
    assert.equal(ctxEntry.text({ agent: assistantAgent }), TODO_NUDGE, `${work} without a to-do item: the nudge`);
    turn({ id: 's-a' }, []);
    assert.equal(ctxEntry.text({ agent: assistantAgent }), '', 'once: the next turn end takes it away');
  }
  turn({ id: 's-a' }, ['subagent', 'todo_list_add']);
  assert.equal(ctxEntry.text({ agent: assistantAgent }), '', 'a turn that started work and added an item: no nudge');
  turn({ id: 's-a' }, ['todo_list_remove', 'chat_new']);
  assert.equal(ctxEntry.text({ agent: assistantAgent }), '', 'todo_list_remove is a list change too');
  // Dismissing a task card (todo_list_remove with task) changes no item: a new subagent in that turn still needs its item.
  event({ id: 's-a' }, { type: 'turn/start' });
  event({ id: 's-a' }, { type: 'tool/call', data: { name: 'subagent', callId: 'c1' } });
  event({ id: 's-a' }, { type: 'tool/call', data: { name: 'todo_list_remove', callId: 'c2', arguments: JSON.stringify({ task: 'Build', reason: 'replacement started' }) } });
  event({ id: 's-a' }, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
  assert.equal(ctxEntry.text({ agent: assistantAgent }), TODO_NUDGE, 'a task dismiss is no list change');
  // The arguments as an object (not a JSON string) too.
  event({ id: 's-a' }, { type: 'turn/start' });
  event({ id: 's-a' }, { type: 'tool/call', data: { name: 'subagent', callId: 'c3' } });
  event({ id: 's-a' }, { type: 'tool/call', data: { name: 'todo_list_remove', callId: 'c4', arguments: { task: 'Build', reason: 'reported' } } });
  event({ id: 's-a' }, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
  assert.equal(ctxEntry.text({ agent: assistantAgent }), TODO_NUDGE, 'object arguments: no list change either');
  turn({ id: 's-a' }, []);
  turn({ id: 's-a' }, ['chats_list', 'memory_recall']);
  assert.equal(ctxEntry.text({ agent: assistantAgent }), '', 'no work started: no nudge');
  turn({ id: 's-other' }, ['subagent']);
  assert.equal(ctxEntry.text({ agent: otherAgent }), '', 'another chat: no nudge');
  assert.equal(ctxEntry.text({ agent: assistantAgent }), '');
  // The assistant adds the item in its next turn: the line goes at once (the next step's context).
  turn({ id: 's-a' }, ['subagent']);
  event({ id: 's-a' }, { type: 'turn/start' });
  assert.equal(ctxEntry.text({ agent: assistantAgent }), TODO_NUDGE, 'the next turn sees it');
  event({ id: 's-a' }, { type: 'tool/call', data: { name: 'todo_list_add', callId: 'x' } });
  assert.equal(ctxEntry.text({ agent: assistantAgent }), '', 'gone after the list change');
  event({ id: 's-a' }, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
}

// The tools.
const tool = (name) => assistantAgent.registered.get(name);
{
  const add = (args) => tool('todo_list_add').execute({ text: 'Same "quoted project subject"', ...args }, { agent: assistantAgent });
  for (const args of [{ projectId: null }, { projectId: 'unknown' }, { projectId: {} }, { sourceSessionId: 'missing' },
    { sourceSessionId: 'source-a', projectId: 'w-b' }]) await assert.rejects(add(args), (e) => e.status === 400);
  await add({});
  assert.match(await add({ sourceSessionId: 'source-a' }), /projectId w-a/);
  assert.doesNotMatch(await add({ projectId: 'w-b' }), /same subject/);
  await add({ projectId: 'w-a', owner: 'agent', waiting: 'approval' });
  const reload = todoStore(file);
  await reload.ready;
  const rows = reload.of('s-a');
  assert.deepEqual(rows.map((i) => [i.projectId, i.owner, i.waiting?.reason]), [
    [undefined, 'user', undefined], ['w-a', 'agent', 'approval'], ['w-b', 'user', undefined],
  ]);
  assert.match(todoContext(rows), /projectId w-b/);
  await assert.rejects(tool('todo_list_remove').execute({ id: rows[1].id, projectId: 'w-b', reason: 'fixture' }, { agent: assistantAgent }), /mismatch/);
  await add({ projectId: 'w-a', waiting: '' });
  await add({ owner: 'agent' });
  const toggleQueue = (on) => routes.get(ASSISTANT_AUTO_QUEUE_PATH).fetch(new Request('http://x/', { method: 'POST', body: JSON.stringify({ on }) }));
  assert.equal((await toggleQueue(true)).status, 200);
  const snapshot = JSON.parse(await readFile(join(dir, 'assistant-auto-queue.json'), 'utf8'));
  assert.equal((await toggleQueue(false)).status, 200);
  const hash = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
  assert.deepEqual(snapshot.backlog['s-a'], [
    hash(rows[0].id, rows[0].created, rows[0].text),
    hash(rows[1].id, rows[1].created, rows[1].text, 'w-a'),
  ], 'legacy queue keys survive restart and new keys include ownership');
  for (const { id } of rows) await tool('todo_list_remove').execute({ id, reason: 'fixture' }, { agent: assistantAgent });
}
await assert.rejects(tool('todo_list_add').execute({ text: 'x' }, { agent: otherAgent }), (e) => e.status === 403);
await assert.rejects(tool('todo_list_add').execute({ text: 'x' }, { agent: sub }), (e) => e.status === 403, 'not its subagent either');
assert.match(await tool('todo_list_add').execute({ text: 'Prosolocal\'i internete açmak' }, { agent: assistantAgent }), /^Added [0-9a-f]{8} \(owner user\)/);
assert.match(await tool('todo_list_add').execute({ text: 'Ece Hanım ile Excel doldurmak', owner: 'user' }, { agent: assistantAgent }), /^Added/);
assert.match(await tool('todo_list_add').execute({ text: 'Rapor yaz', owner: 'agent' }, { agent: assistantAgent }), /owner agent/);
assert.ok(todoEvents.some((e) => e.action === 'add' && e.item.text === 'Rapor yaz' && e.chatId === 's-a'), 'the PDOS sync hears the add');
assert.match(await tool('todo_list_add').execute({ text: 'rapor YAZ' }, { agent: assistantAgent }), /^Already on the list: .*owner agent/, 'F-03: no owner keeps the owner');
assert.match(await tool('todo_list_add').execute({ text: 'rapor YAZ', owner: 'user' }, { agent: assistantAgent }), /^Already on the list: .*owner user/);
// Waiting: the tool sets and clears it; the GET answer and the context carry it.
assert.ok(tool('todo_list_add').parameters.properties.waiting, 'the tool has a waiting field');
assert.match(await tool('todo_list_add').execute({ text: 'ANR kur', owner: 'agent', waiting: 'Oyun klasörünün yolu gerekiyor' }, { agent: assistantAgent }), /^Added [0-9a-f]{8} \(owner agent, waiting for the user\)/);
assert.deepEqual((await call('GET', undefined, '?sessionId=s-a')).body.items.find((i) => i.text === 'ANR kur').waiting?.reason, 'Oyun klasörünün yolu gerekiyor');
assert.match(ctxEntry.text({ agent: assistantAgent }), /waiting for the user since [^)]*: "Oyun klasörünün yolu gerekiyor"\): "ANR kur"/);
await assert.rejects(tool('todo_list_add').execute({ text: 'Ece Hanım ile Excel doldurmak', waiting: 'x' }, { agent: assistantAgent }), (e) => e.status === 400, 'an item of the user cannot wait');
assert.match(await tool('todo_list_add').execute({ text: 'ANR kur', waiting: '' }, { agent: assistantAgent }), /^Already on the list: [0-9a-f]{8} \(owner agent\)/, '"" clears it');
assert.equal((await call('GET', undefined, '?sessionId=s-a')).body.items.find((i) => i.text === 'ANR kur').waiting, undefined);
await tool('todo_list_remove').execute({ id: (await call('GET', undefined, '?sessionId=s-a')).body.items.find((i) => i.text === 'ANR kur').id, reason: 'test' }, { agent: assistantAgent });
// Options: the tool takes them (a list of strings) only for a critical item, the result counts them, the GET answer
// carries them; a noncritical decision with options is refused and a bad critical type is a 400.
{
  const p = tool('todo_list_add').parameters.properties.options;
  const c = tool('todo_list_add').parameters.properties.critical;
  assert.equal(p?.type, 'array'); assert.equal(p.items?.type, 'string');
  assert.equal(c?.type, 'boolean', 'the tool has a critical boolean field');
  assert.match(tool('todo_list_add').description, /"Karar ver"[^.]*2 to 4 options, the recommended one first with "\(Önerilen\)"/, 'the tool says how to give options');
  assert.match(tool('todo_list_add').description, /critical: true/);
  assert.match(tool('todo_list_add').description, /refuses options on a non-critical item/);
  await assert.rejects(tool('todo_list_add').execute({ text: 'Karar ver: yedek saati', options: ['Gece 02:00 (Önerilen)', 'Öğlen'] }, { agent: assistantAgent }),
    (e) => e.status === 400 && /only for a critical decision item/.test(e.message) && /critical: true/.test(e.message), 'noncritical options are refused');
  await assert.rejects(tool('todo_list_add').execute({ text: 'Karar ver: yedek saati', critical: 'yes', options: ['A', 'B'] }, { agent: assistantAgent }), (e) => e.status === 400 && /critical is true or false/.test(e.message), 'invalid critical type is a 400');
  assert.match(await tool('todo_list_add').execute({ text: 'Karar ver: yedek saati', critical: true, options: ['Gece 02:00 (Önerilen)', 'Öğlen', 'Hafta sonu'] }, { agent: assistantAgent }), /^Added [0-9a-f]{8} \(owner user, critical, 3 options\): "Karar ver: yedek saati"$/);
  assert.deepEqual((await call('GET', undefined, '?sessionId=s-a')).body.items.find((i) => i.text === 'Karar ver: yedek saati').options, ['Gece 02:00 (Önerilen)', 'Öğlen', 'Hafta sonu']);
  assert.equal((await call('GET', undefined, '?sessionId=s-a')).body.items.find((i) => i.text === 'Karar ver: yedek saati').critical, true);
  assert.match(ctxEntry.text({ agent: assistantAgent }), /- [0-9a-f]{8} \(owner user, critical, options: \["Gece 02:00 \(Önerilen\)","Öğlen","Hafta sonu"\]\): "Karar ver: yedek saati"/, 'the runtime context marks the critical item');
  assert.match(await tool('todo_list_add').execute({ text: 'karar ver: yedek saati', options: ['Gece', 'Sabah'] }, { agent: assistantAgent }), /^Already on the list: [0-9a-f]{8} \(owner user, critical, 2 options\)/, 'the same text updates them and keeps the critical mark');
  await assert.rejects(tool('todo_list_add').execute({ text: 'Karar ver: yedek saati', options: ['tek'] }, { agent: assistantAgent }), (e) => e.status === 400);
  assert.match(await tool('todo_list_add').execute({ text: 'Karar ver: yedek saati', options: [] }, { agent: assistantAgent }), /^Already on the list: [0-9a-f]{8} \(owner user, critical\)/, '[] removes them');
  assert.match(await tool('todo_list_add').execute({ text: 'Kritik: Karar ver: yedek saati', options: ['Gece', 'Sabah'] }, { agent: assistantAgent }), /^Added [0-9a-f]{8} \(owner user, critical, 2 options\): "Kritik: Karar ver: yedek saati"$/, 'the Kritik: prefix marks the item critical');
  assert.match(await tool('todo_list_add').execute({ text: 'Critical: Karar ver: yedek saati', options: ['Gece', 'Sabah'] }, { agent: assistantAgent }), /^Added [0-9a-f]{8} \(owner user, critical, 2 options\): "Critical: Karar ver: yedek saati"$/, 'the Critical: prefix counts too');
  for (const text of ['Karar ver: yedek saati', 'Kritik: Karar ver: yedek saati', 'Critical: Karar ver: yedek saati']) await tool('todo_list_remove').execute({ id: todos.store.of('s-a').find((i) => i.text === text).id, reason: 'test' }, { agent: assistantAgent });
}
let items = (await call('GET', undefined, '?sessionId=s-a')).body.items;
assert.deepEqual(items.map((i) => [i.text, i.owner]), [['Prosolocal\'i internete açmak', 'user'], ['Ece Hanım ile Excel doldurmak', 'user'], ['Rapor yaz', 'user']]);
assert.match(ctxEntry.text({ agent: assistantAgent }), /Ece Hanım ile Excel doldurmak/, 'the context has the list');
await todos.store.change('s-other', (list) => todoList.add(list, { text: 'not for that chat' }));
assert.equal(ctxEntry.text({ agent: otherAgent }), '', 'another chat gets no context, also when it has a list');
// Tokens: dsh sends a new copy of the whole runtime context each time that its text changes. The assistant's own
// list changes in a turn are in its tool results, so the context keeps the list of the turn start until the next turn
// (one copy per turn); the panel's change and a compaction show the current list at once.
{
  const event = (e) => { for (const fn of listeners.get('session/event') ?? []) fn({ id: 's-a' }, e); };
  event({ type: 'turn/start' });
  const atStart = ctxEntry.text({ agent: assistantAgent });
  await tool('todo_list_add').execute({ text: 'Bir madde daha', owner: 'agent' }, { agent: assistantAgent });
  assert.equal(ctxEntry.text({ agent: assistantAgent }), atStart, 'an own add in the running turn: the context does not change');
  const extra = todos.store.of('s-a').find((i) => i.text === 'Bir madde daha');
  assert.match(await tool('todo_list_add').execute({ text: 'Bir madde daha', waiting: 'needs the folder path' }, { agent: assistantAgent }), /waiting for the user/);
  assert.equal(ctxEntry.text({ agent: assistantAgent }), atStart, 'an own waiting change: the result tells it, the context stays');
  assert.ok(todoEvents.some((e) => e.action === 'update' && e.item.text === 'Bir madde daha' && e.item.waiting?.reason === 'needs the folder path'), 'the PDOS sync hears the waiting update');
  await tool('todo_list_add').execute({ text: 'Bir madde daha', waiting: '' }, { agent: assistantAgent });
  assert.equal(ctxEntry.text({ agent: assistantAgent }), atStart, 'waiting "" too');
  await assert.rejects(tool('todo_list_add').execute({ text: 'x'.repeat(501) }, { agent: assistantAgent }), (e) => e.status === 400);
  assert.equal(ctxEntry.text({ agent: assistantAgent }), atStart, 'a refused add: no change');
  await tool('todo_list_remove').execute({ id: extra.id, reason: 'completed' }, { agent: assistantAgent });
  assert.ok(todoEvents.some((e) => e.action === 'remove' && e.item.text === 'Bir madde daha' && e.reason === 'completed'), 'the PDOS sync hears the completed removal');
  assert.equal(ctxEntry.text({ agent: assistantAgent }), atStart, 'an own remove in the running turn: no change either');
  await tool('todo_list_add').execute({ text: 'Sonraki tur maddesi' }, { agent: assistantAgent });
  event({ type: 'turn/end', data: { reason: { kind: 'completed' } } });
  event({ type: 'turn/start' });
  assert.match(ctxEntry.text({ agent: assistantAgent }), /Sonraki tur maddesi/, 'the next turn shows the current list');
  await tool('todo_list_add').execute({ text: 'Sıkıştırma maddesi' }, { agent: assistantAgent });
  assert.doesNotMatch(ctxEntry.text({ agent: assistantAgent }), /Sıkıştırma maddesi/);
  event({ type: 'compaction/end', data: {} });
  assert.match(ctxEntry.text({ agent: assistantAgent }), /Sıkıştırma maddesi/, 'after a compaction: the current list');
  await tool('todo_list_add').execute({ text: 'Panelden silinecek' }, { agent: assistantAgent });
  const gone = todos.store.of('s-a').find((i) => i.text === 'Panelden silinecek');
  assert.equal((await call('POST', { sessionId: 's-a', id: gone.id, action: 'remove' })).status, 200);
  const now = ctxEntry.text({ agent: assistantAgent });
  assert.doesNotMatch(now, /Panelden silinecek/, 'the user\'s remove in the panel shows at once');
  assert.match(now, /Sıkıştırma maddesi/, 'with the assistant\'s earlier changes');
  for (const t of ['Sonraki tur maddesi', 'Sıkıştırma maddesi']) await todos.store.change('s-a', (list) => todoList.remove(list, list.find((i) => i.text === t).id));
  event({ type: 'turn/end', data: { reason: { kind: 'completed' } } });
}
await assert.rejects(tool('todo_list_remove').execute({ id: 'ffffffff', reason: 'completed' }, { agent: assistantAgent }), (e) => e.status === 404);
await assert.rejects(tool('todo_list_remove').execute({ id: items[2].id, reason: '' }, { agent: assistantAgent }), (e) => e.status === 400, 'a reason is needed');
assert.match(await tool('todo_list_remove').execute({ id: items[2].id, reason: 'completed' }, { agent: assistantAgent }), /^Removed [0-9a-f]{8} \(completed\): "Rapor yaz"/);
assert.equal((await call('GET', undefined, '?sessionId=s-a')).body.items.length, 2);

// Notes in the result of todo_list_add (a note only, the add is never refused): a long list of the user, items with the
// same quoted name. The text before the note stays the same.
{
  const add = (args) => tool('todo_list_add').execute(args, { agent: assistantAgent });
  const before = todos.store.of('s-a').map((i) => i.id); // 2 items of the user
  await todos.store.change('s-a', (list) => ({ list: [...list, ...Array.from({ length: TODO_USER_SOFT_LIMIT - 3 }, (_, n) => ({ id: `0000000${n.toString(16)}`.slice(-8), text: `dolgu ${n}`, owner: 'user', created: n }))] })); // 19 items of the user
  const twenty = await add({ text: 'Yirminci madde' });
  assert.match(twenty, /^Added [0-9a-f]{8} \(owner user\): "Yirminci madde"$/, '20 items of the user: no note');
  const twentyOne = await add({ text: 'Yirmi birinci madde' });
  assert.match(twentyOne, /^Added [0-9a-f]{8} \(owner user\): "Yirmi birinci madde" Note: the user's part of the list has 21 items \(soft limit 20\)\. The user cannot follow a long list: merge items about the same subject and remove done or old items\.$/, '21 items of the user: the note');
  assert.equal(todos.store.of('s-a').length, 21, 'the add was not refused');
  assert.doesNotMatch(await add({ text: 'Ajan işi', owner: 'agent' }), /Note:/, 'an item of the agent: no length note');
  assert.doesNotMatch(await add({ text: 'Yirmi birinci madde' }), /Note:/, 'the same text again is not a new item: no length note');
  // The same quoted name (any owner, case-insensitive, Turkish locale): the ids, at most 5.
  const first = await add({ text: 'Otomasyon "Asistanı İyileştir" planı', owner: 'agent' });
  assert.doesNotMatch(first, /Items with the same subject/, 'no other item has the name');
  const firstId = first.match(/^Added ([0-9a-f]{8})/)[1];
  assert.match(await add({ text: 'Test: “ASİSTANI iyileştir” bitti mi' , owner: 'agent' }), new RegExp(`\\(owner agent\\): .* Items with the same subject: ${firstId}\\. Merge them into one item\\.$`), 'a typographic quote matches a straight quote');
  assert.doesNotMatch(await add({ text: 'Konu "abc" kısa', owner: 'agent' }), /same subject/, 'a quote under 4 characters is not a name');
  assert.doesNotMatch(await add({ text: 'Konu "abc" kısa 2', owner: 'agent' }), /same subject/);
  assert.doesNotMatch(await add({ text: 'Asistanı iyileştir', owner: 'agent' }), /same subject/, 'no quote: no similar note');
  for (let n = 0; n < 6; n++) await add({ text: `Ek ${n} "Çok Tekrar"`, owner: 'agent' });
  const many = (await add({ text: 'Son "çok tekrar"', owner: 'agent' })).match(/same subject: ([^.]*)\./)[1].split(', ');
  assert.equal(many.length, 5, 'at most 5 ids');
  await todos.store.change('s-a', (list) => ({ list: list.filter((i) => before.includes(i.id)) }));
  assert.equal(todos.store.of('s-a').length, 2, 'the list is back');
}

// The route has no hand over: → only writes in the composer (client), so the Host sends nothing and changes no owner.
items = (await call('GET', undefined, '?sessionId=s-a')).body.items;
let res = await call('POST', { sessionId: 's-a', id: items[1].id, action: 'handover', prefix: 'Bunu sen yap:' });
assert.equal(res.status, 400, 'an older client\'s hand over is refused');
assert.equal(prompts.length, 0, 'no message'); assert.equal((await call('GET', undefined, '?sessionId=s-a')).body.items[1].owner, 'user', 'the owner stays');
assert.match(TODO_SECTION, /"Do this for me: …" in any language/, 'the sent text gives the item to the assistant');
// Remove: one click, no confirmation.
res = await call('POST', { sessionId: 's-a', id: items[0].id, action: 'remove' });
assert.equal(res.status, 200); assert.deepEqual(res.body.items.map((i) => i.text), ['Ece Hanım ile Excel doldurmak']);
res = await call('POST', { sessionId: 's-a', id: items[0].id, action: 'remove' });
assert.equal(res.status, 404, 'a removed item is gone'); assert.equal(res.body.items.length, 1);
// Bad requests.
for (const bad of [{ sessionId: 's-a', id: '../x', action: 'remove' }, { sessionId: '', id: items[1].id, action: 'remove' }, { sessionId: 's-a', id: items[1].id, action: 'delete' },
  { sessionId: 's-a', id: items[1].id, action: 'handover' }, { on: 'yes' }, []]) {
  assert.equal((await call('POST', bad)).status, 400, JSON.stringify(bad).slice(0, 60));
}
assert.equal((await call('POST', '{broken')).status, 400);
assert.deepEqual((await call('GET')).body, { on: true }, 'GET without a chat: only the switch');
// Persistence across a new Host (a dsh restart): the list is in the file.
const reread = todoStore(file); await reread.ready;
assert.deepEqual(reread.of('s-a').map((i) => [i.text, i.owner]), [['Ece Hanım ile Excel doldurmak', 'user']]);

// Error review 2026-11-25 (review 4, P4): the restart to-do that the restart line asks for. A Host that loads while its
// code on disk is the code that runs (codeChanged() false) removes the owner user item "Senden: DSH'yi yeniden başlat"
// (exact text) of each chat; a Host whose code on disk changed keeps it; other items stay.
{
  const rdir = await mkdtemp(join(tmpdir(), 'cp-todos-restart-'));
  const items = (list) => ({ lists: { 's-a': list, 's-b': [{ id: 'dddddddd', text: "Senden: DSH'yi yeniden başlat", owner: 'user', created: 1 }] } });
  const restart = { id: 'aaaaaaaa', text: "Senden: DSH'yi yeniden başlat", owner: 'user', created: 1 };
  const others = [{ id: 'bbbbbbbb', text: "Senden: DSH'yi yeniden başlat", owner: 'agent', created: 2 }, { id: 'cccccccc', text: "Senden: DSH'yi yeniden başlat ve test et", owner: 'user', created: 3 }];
  const host = (changed) => installAssistantTodos({ ...ctx, connection: { fetch: { register: () => () => {} } } }, home, { isAssistant: () => false, addTools: () => ({ remount() {}, off() {} }) }, { dir: rdir, changed: () => changed });
  await writeFile(join(rdir, 'assistant-todos.json'), JSON.stringify(items([restart, ...others])));
  let h = host(true); await h.ready; await h.restarted;
  assert.deepEqual(h.store.of('s-a').map((i) => i.id), ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'], 'the code on disk changed: the restart to-do stays');
  h = host(false); await h.ready; await h.restarted;
  assert.deepEqual(h.store.of('s-a').map((i) => i.id), ['bbbbbbbb', 'cccccccc'], 'after the restart: only the owner user item with the exact text goes');
  assert.deepEqual(h.store.of('s-b'), [], 'in each chat');
  assert.deepEqual(JSON.parse(await readFile(join(rdir, 'assistant-todos.json'), 'utf8')).lists['s-a'].map((i) => i.id), ['bbbbbbbb', 'cccccccc'], 'saved');
  // Review 15 (P4): the English item of an English user goes too.
  await writeFile(join(rdir, 'assistant-todos.json'), JSON.stringify({ lists: { 's-a': [{ id: 'eeeeeeee', text: 'For you: restart DSH', owner: 'user', created: 4 }, ...others] } }));
  h = host(false); await h.ready; await h.restarted;
  assert.deepEqual(h.store.of('s-a').map((i) => i.id), ['bbbbbbbb', 'cccccccc'], 'after the restart: the English item goes too');
  await rm(rdir, { recursive: true, force: true });
}

// Off: no tools, no section, no context, no item actions; the list stays in the file.
assert.deepEqual((await call('POST', { on: false })).body, { on: false });
assert.equal(JSON.parse(await readFile(join(dir, 'assistant-todos-switch.json'), 'utf8')).on, false);
assert.deepEqual([...assistantAgent.registered.keys()].sort(), [...ASSISTANT_TOOLS].sort(), 'the to-do tools left the assistant agent');
assert.equal(sections.has('composer-plus:assistant-todos'), false); assert.equal(contexts.has('composer-plus:assistant-todos'), false);
assert.deepEqual((await call('GET', undefined, '?sessionId=s-a')).body, { on: false, items: [] });
assert.equal((await call('POST', { sessionId: 's-a', id: items[1].id, action: 'remove' })).status, 409);
// An explicit off stays off in a new Host; on again brings everything back.
const routes2 = new Map(); const ctx2 = { ...ctx, connection: { fetch: { register: (route) => { routes2.set(route.path, route); return () => {}; } } } };
const later = installAssistantTodos(ctx2, home, { isAssistant: () => false, addTools: () => ({ remount() {}, off() {} }) });
await later.ready; assert.equal(later.isOn(), false, 'an explicit off stays off');
assert.deepEqual((await call('POST', { on: true })).body, { on: true });
assert.deepEqual([...assistantAgent.registered.keys()].sort(), [...ASSISTANT_TOOLS, ...TODO_TOOLS].sort());
assert.equal((await call('GET', undefined, '?sessionId=s-a')).body.items.length, 1, 'the list is back');

// Damon ↔ PDOS sync helpers: a Damon item becomes a PDOS task (once), its completed removal
// completes the task, and a manual PDOS task appears on the Damon list until it completes.
{
  const pdosStore = new PdosStore(join(home, 'sync-pdos'));
  pdosStore.open();
  const pdos = { store: () => pdosStore, isOn: () => true };
  const syncTodosStore = todoStore(join(home, 'sync-todos.json'));
  await syncTodosStore.ready;
  const fakeTodos = {
    syncAdd: async (chatId, text, owner, waiting) => (await syncTodosStore.change(chatId, (l) => todoList.add(l, { text, owner, ...(waiting !== undefined ? { waiting } : {}) }))).item,
    syncRemove: async (chatId, itemId) => { await syncTodosStore.change(chatId, (l) => todoList.remove(l, itemId)); },
  };
  await syncDamonTodoToPdos(pdos, { action: 'add', chatId: 's-a', item: { id: 'abcd1234', text: 'Eşlenecek iş', owner: 'agent' } }, null);
  const synced = Object.values(pdosStore.state.tasks).find((t) => t.title === 'Eşlenecek iş');
  assert.ok(synced, 'the Damon item became a PDOS task');
  assert.match(synced.description, /\[damon-todo:abcd1234\]/, 'the link marker is stored');
  await syncDamonTodoToPdos(pdos, { action: 'add', chatId: 's-a', item: { id: 'abcd1234', text: 'Eşlenecek iş', owner: 'agent' } }, null);
  assert.equal(Object.values(pdosStore.state.tasks).filter((t) => t.title === 'Eşlenecek iş').length, 1, 'a repeated sync does not duplicate');
  await syncDamonTodoToPdos(pdos, { action: 'update', chatId: 's-a', item: { id: 'abcd1234', text: 'Eşlenecek iş', owner: 'agent', waiting: { reason: 'onay bekliyor' }, options: ['A', 'B'] } }, null);
  assert.equal(pdosStore.state.tasks[synced.id].status, 'WAITING_USER', 'waiting walks the task to WAITING_USER');
  assert.equal(pdosStore.state.tasks[synced.id].assignedAgent, 'assistant', 'owner agent maps to assignedAgent');
  assert.match(pdosStore.state.tasks[synced.id].description, /Karar seçenekleri:\n- A\n- B/, 'decision options reach the task description');
  await syncDamonTodoToPdos(pdos, { action: 'update', chatId: 's-a', item: { id: 'abcd1234', text: 'Eşlenecek iş', owner: 'agent' } }, null);
  assert.equal(pdosStore.state.tasks[synced.id].status, 'RUNNING', 'clearing waiting resumes the task');
  await syncDamonTodoToPdos(pdos, { action: 'remove', chatId: 's-a', item: { id: 'abcd1234', text: 'Eşlenecek iş' }, reason: 'completed' }, null);
  assert.equal(pdosStore.state.tasks[synced.id].status, 'COMPLETED', 'the completed removal completes the PDOS task');
  const report = pdosStore.state.tasks[synced.id].verificationResult;
  assert.equal(report.result, 'MANUAL');
  assert.deepEqual(report.checks.map(check => check.result), ['SKIP']);
  assert.throws(() => pdosStore.execute({ operationId: 'damon-no-pattern', type: 'pattern.learn',
    payload: { taskId: synced.id } }), /MANUAL/);
  const completion = pdosStore.log.readAll().find(e => e.payload.taskId === synced.id && e.payload.to === 'COMPLETED');
  assert.deepEqual(completion.payload.evidence, { verification: 'MANUAL', acceptedBy: 'Damon todo sync' });
  for (const kind of ['edited', 'criteria', 'failed', 'live', 'ended']) {
    const item = { id: kind, text: kind, owner: 'agent' };
    await syncDamonTodoToPdos(pdos, { action: 'add', item }, console);
    const taskId = pdosStore.state.operations['damon-todo:' + kind].result.taskId;
    if (kind === 'edited' || kind === 'criteria') {
      pdosStore.execute({ operationId: 'change-' + kind, type: 'task.update',
        payload: { taskId, patch: kind === 'edited' ? { priority: 'P1' } : { acceptance: ['check: lint'] } } });
    } else if (kind === 'failed') {
      await syncDamonTodoToPdos(pdos, { action: 'update', item: { ...item, waiting: { reason: 'waiting' } } }, console);
      pdosStore.execute({ operationId: 'failed-check', type: 'task.verify',
        payload: { taskId, verification: { result: 'FAIL', checks: [{ name: 'lint', result: 'FAIL', exitCode: 1 }] } } });
    } else {
      const id = pdosStore.ids('execution');
      pdosStore.appendEvent({ type: 'execution.started', actor: 'engine', payload: { execution: {
        id, taskId, root: home, workerId: 'pdos-executor', attempt: 1, startedAt: Date.now(),
        lease: { ownerId: 'pdos-executor', generation: 1, expiresAt: Date.now() + 60000 },
      } } });
      if (kind === 'ended') pdosStore.appendEvent({ type: 'execution.ended', actor: 'engine', payload: { executionId: id, reason: 'done' } });
    }
    const before = structuredClone(pdosStore.state);
    const warnings = [];
    await syncDamonTodoToPdos(pdos, { action: 'remove', item, reason: 'completed' }, { warn: msg => warnings.push(msg) });
    assert.match(warnings.join(' '), /removal skipped/, kind);
    assert.deepEqual(pdosStore.state, before, kind);
  }
  const manualId = pdosStore.execute({ operationId: 'manual-sync-1', type: 'task.create', payload: { title: 'PDOS görevi' } }).taskId;
  await syncPdosTaskToDamon(fakeTodos, 's-a', pdosStore.state.tasks[manualId], pdos, null);
  assert.deepEqual(syncTodosStore.of('s-a').map((i) => i.text), ['PDOS görevi'], 'the manual PDOS task is on the Damon list');
  assert.match(pdosStore.state.tasks[manualId].description, /\[damon-todo:/, 'the link marker was written back');
  const manualWarnings = [];
  await syncDamonTodoToPdos(pdos, { action: 'remove', item: syncTodosStore.of('s-a')[0], reason: 'completed' },
    { warn: msg => manualWarnings.push(msg) });
  assert.match(manualWarnings.join(' '), /removal skipped/);
  assert.equal(pdosStore.state.tasks[manualId].status, 'BACKLOG');
  pdosStore.execute({ operationId: 'manual-sync-r', type: 'task.transition', payload: { taskId: manualId, to: 'READY' } });
  pdosStore.execute({ operationId: 'manual-sync-run', type: 'task.transition', payload: { taskId: manualId, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: Date.now() + 60000 } } } });
  pdosStore.execute({ operationId: 'manual-sync-wait', type: 'task.transition', payload: { taskId: manualId, to: 'WAITING_USER', reason: 'dosya yolu gerekli' } });
  await syncPdosTaskUpdatedToDamon(fakeTodos, 's-a', pdosStore.state.tasks[manualId], pdos, null);
  assert.equal(syncTodosStore.of('s-a')[0].waiting?.reason, 'dosya yolu gerekli', 'WAITING_USER marks the Damon item waiting');
  pdosStore.execute({ operationId: 'manual-sync-back', type: 'task.transition', payload: { taskId: manualId, to: 'RUNNING', evidence: { lease: { generation: 2, expiresAt: Date.now() + 60000 } } } });
  await syncPdosTaskUpdatedToDamon(fakeTodos, 's-a', pdosStore.state.tasks[manualId], pdos, null);
  assert.equal(syncTodosStore.of('s-a')[0].waiting, undefined, 'leaving WAITING_USER clears the Damon waiting state');
  await syncPdosCompletedToDamon(fakeTodos, 's-a', pdosStore.state.tasks[manualId], null);
  assert.deepEqual(syncTodosStore.of('s-a'), [], 'the completed PDOS task left the Damon list');
  pdosStore.close();
}
// Panel-first asks: a user message while items wait for the user carries one hidden note naming them (once per
// open-list signature), so the answer in the chat closes its item in the same turn; with nothing open, no note.
{
  const preStepTodos = async (messages, agent = assistantAgent) => { let out = { kind: 'enter', messages }; for (const fn of [...(listeners.get('agent/pre-step') ?? [])].reverse()) { const inner = out; out = await fn({ agent }, async () => inner); } return out; };
  const typedMsg = (id, text) => ({ id, role: 'user', content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `rpc-${id}` } });
  for (const i of todos.store.of('s-a').filter((x) => x.owner === 'user' || x.waiting)) await todos.store.change('s-a', (list) => todoList.remove(list, i.id));
  await todos.store.change('s-a', (list) => todoList.add(list, { text: 'Senden: panel notu testi', owner: 'user' }, { id: 'abcdef01' }));
  await todos.store.change('s-a', (list) => todoList.add(list, { text: 'Bekleyen iş', owner: 'agent', waiting: 'dosya yolu gerekli' }, { id: 'abcdef02' }));
  const withNote = await preStepTodos([typedMsg('m1', 'dosya yolu buydu')]);
  const closeNote = withNote.messages.find((m) => m?.source?.kind === 'composer-plus-todo-close');
  assert.ok(closeNote, 'a user message with open items carries the close note');
  assert.match(closeNote.content[0].text, /abcdef01: Senden: panel notu testi/, 'the user item is named');
  assert.match(closeNote.content[0].text, /abcdef02: Bekleyen iş \(waiting: dosya yolu gerekli\)/, 'the waiting item is named with its reason');
  assert.equal(withNote.messages.indexOf(closeNote), 1, 'right after the user message');
  const again = await preStepTodos([typedMsg('m2', 'başka bir şey')]);
  assert.equal(again.messages.some((m) => m?.source?.kind === 'composer-plus-todo-close'), false, 'the same open list is not noted twice');
  await todos.store.change('s-a', (list) => todoList.remove(list, 'abcdef01'));
  const changedList = await preStepTodos([typedMsg('m3', 'yine yazıyorum')]);
  assert.ok(changedList.messages.some((m) => m?.source?.kind === 'composer-plus-todo-close'), 'a changed open list is noted again');
  await todos.store.change('s-a', (list) => todoList.remove(list, 'abcdef02'));
  const none = await preStepTodos([typedMsg('m4', 'son mesaj')]);
  assert.equal(none.messages.some((m) => m?.source?.kind === 'composer-plus-todo-close'), false, 'nothing open: no note');
  await todos.store.change('s-a', (list) => todoList.add(list, { text: 'Senden: panel notu testi 2', owner: 'user' }, { id: 'abcdef03' }));
  const otherChat = await preStepTodos([typedMsg('m5', 'merhaba')], { id: 's-web' });
  assert.equal(otherChat.messages.some((m) => m?.source?.kind === 'composer-plus-todo-close'), false, 'another chat: no note');
  await todos.store.change('s-a', (list) => todoList.remove(list, 'abcdef03'));
}
await rm(home, { recursive: true, force: true }); await rm(brokenDir, { recursive: true, force: true });
console.log('assistant-todos: ok');
