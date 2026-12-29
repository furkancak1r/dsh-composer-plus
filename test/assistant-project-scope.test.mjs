import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
const src = read('client.js');
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__sc = { assistantProjectScope, statusCards, createTodos, criticalItem, conversationProjects, sessionWorkspaceId };\n    ${ANCHOR}`));
mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
const { assistantProjectScope, statusCards, createTodos, criticalItem, conversationProjects, sessionWorkspaceId } = globalThis.__sc;

const ids = Array.from({ length: 9 }, (_, i) => String(i));
const native = { items: [{ workspaceId: 'a', title: 'API', sessionIds: [...ids, 'blank', 'agent', 'gone'] },
  { workspaceId: 'b', title: 'API', sessionIds: ['8'] }], archivedSessionIds: ['7'] };
const list = { byId: { ...Object.fromEntries(ids.map((id) => [id, { displayTitle: 'Topic ' + id, updatedAt: Number(id), body: 'secret' }])),
  blank: { blank: true }, agent: { origin: 'subagent' } }, projectionsBySession: { 0: { values: { title: 'Oldest topic' } } } };
delete list.byId[0].displayTitle;
const catalog = conversationProjects(native, list);
assert.deepEqual(catalog[0].chats.map((c) => c.id), ['6', '5', '4', '3', '2', '1', '0']);
assert.equal(catalog[0].chats.at(-1).title, 'Oldest topic');
assert.equal(catalog[1].count, 0);
assert.doesNotMatch(JSON.stringify(catalog), /secret/);
native.items[0].sessionIds.shift();
assert.equal(conversationProjects(native, list)[0].chats.some((c) => c.id === '0'), false);

const now = Date.now();
const data = {
  projects: [{ id: 'a', title: 'API', chats: [{ id: 'one' }] }, { id: 'b', title: 'API-web', chats: [{ id: 'two' }] }],
  tasks: [{ id: 'one', title: 'Deploy', state: 'failed', chat: true, started: now },
    { id: 'two', title: 'API check', state: 'running', chat: true, started: now },
    { id: 'job', projectId: 'a', title: 'Build', result: 'api · main', state: 'done', ended: now }],
  items: ['Problem: Deploy', 'Problem: API-web', 'Approval: API', 'For you: API', 'API note', 'rapid'].map((text, id) => ({ text, id, created: now, projectId: [0, 2, 3, 4].includes(id) ? 'a' : undefined })),
  summary: { projects: [{ project: 'API' }, { project: 'API-web' }] },
  suggest: { items: [{ project: 'API-web', text: 'API' }, { project: 'API' }] },
  outage: { chats: [{ id: 'one' }, { id: 'two' }] },
};
const { state, matches } = assistantProjectScope(data, 'a');
const cards = statusCards(state, now, { approvals: 1 });
assert.deepEqual(cards.groups.sorun.map((c) => [c.item.text, c.task.id]), [['Problem: Deploy', 'one']]);
assert.deepEqual(cards.counts, { onay: 1, sorun: 1, senden: 1, suruyor: 0, bitti: 1, fresh: 1 });
assert.deepEqual(cards.notes.map((i) => i.text), ['API note']);
assert.deepEqual(state.summary.projects, [{ project: 'API' }]);
assert.deepEqual(state.suggest.items, [{ project: 'API' }]);
assert.deepEqual(state.outage.chats, [{ id: 'one' }]);
assert.ok(!matches({ label: 'Approve API?' }));
assert.ok(!matches({ text: 'API-web' }));
assert.equal(assistantProjectScope(data, '').state, data);
assert.equal(matches({ result: 'api · main' }), false);
assert.equal(matches({ projectId: 'b', title: 'API', result: 'API' }), false);
assert.equal(matches({ workspaceId: 'b', title: 'API' }), false);
const stale = assistantProjectScope(data, 'gone');
assert.deepEqual(stale.state.tasks, []);
assert.deepEqual(stale.state.items, []);
assert.equal(stale.matches({ text: 'API' }), false);

// Issue #13: under the assistant chat's own workspace filter, its subagent tasks and unscoped items belong to it.
{
  const assistantId = 'assistant';
  const assistantData = {
    projects: [{ id: 'd', title: 'Damon', chats: [] }, { id: 'a', title: 'API', chats: [{ id: 'one' }] }],
    tasks: [
      { id: 'sub1', title: 'Android build', state: 'running', started: now },
      { id: 'sub2', title: 'Content pack', state: 'running', started: now },
      { id: 't-one', title: 'API task', state: 'running', started: now, projectId: 'a' },
      { id: 'conflict', title: 'Conflict', state: 'running', started: now, projectId: 'a', workspaceId: 'd' },
    ],
    items: [
      { id: 'u1', text: 'Estetik Poz MVP', owner: 'agent', created: now },
      { id: 'u2', text: 'API note', owner: 'agent', created: now, projectId: 'a' },
      { id: 'u3', text: 'From this assistant chat', owner: 'user', created: now, sourceSessionId: assistantId },
    ],
    summary: { projects: [] }, suggest: { items: [] }, outage: { chats: [] },
  };
  const context = { sessionId: assistantId, workspaceId: 'd' };
  const own = assistantProjectScope(assistantData, 'd', context);
  assert.deepEqual(own.state.tasks.map((t) => t.id), ['sub1', 'sub2']);
  assert.deepEqual(own.state.items.map((i) => i.id), ['u1', 'u3']);
  const ownCards = statusCards(own.state, now);
  assert.deepEqual(ownCards.groups.suruyor.map((c) => c.key).sort(), ['sub1', 'sub2', 'u1']);
  assert.equal(ownCards.counts.suruyor, 3, 'two running subagents and the owner-agent to-do show under Damon');
  assert.equal(own.matches({ text: 'unscoped' }), true, 'unscoped rows belong to the assistant chat workspace');
  // The suggestion cards are the assistant's own: its folder's filter shows each of them, with their positions.
  const suggested = { ...assistantData, suggest: { at: now, items: [{ project: 'API', title: '1' }, { title: '2' }] } };
  const ownSuggest = assistantProjectScope(suggested, 'd', context).state.suggest;
  assert.deepEqual([ownSuggest.items.map((i) => i.title), ownSuggest.indices], [['1', '2'], [0, 1]]);
  assert.deepEqual(assistantProjectScope(suggested, 'a', context).state.suggest.items.map((i) => i.title), ['1'], 'another project: only its cards');
  assert.equal(own.matches({ projectId: 'a', workspaceId: 'd', text: 'conflict' }), false, 'conflicting ownership stays hidden');
  const other = assistantProjectScope(assistantData, 'a', context);
  assert.deepEqual(other.state.tasks.map((t) => t.id), ['t-one']);
  assert.deepEqual(other.state.items.map((i) => i.id), ['u2']);
  const plain = assistantProjectScope(assistantData, 'd');
  assert.deepEqual(plain.state.tasks, [], 'without the assistant context unscoped rows stay hidden under a filter');
  assert.deepEqual(plain.state.items, []);
  const wrong = assistantProjectScope(assistantData, 'd', { sessionId: assistantId, workspaceId: 'a' });
  assert.deepEqual(wrong.state.tasks, []);
  assert.deepEqual(wrong.state.items, []);
  // The assistant chat's workspace: native membership first (unique), then the native project chats.
  const workspaces = { items: [{ workspaceId: 'd', title: 'Damon', sessionIds: [assistantId] }, { workspaceId: 'a', title: 'API', sessionIds: ['one'] }] };
  assert.equal(sessionWorkspaceId(workspaces, [], assistantId), 'd');
  assert.equal(sessionWorkspaceId({ items: [...workspaces.items, { workspaceId: 'x', title: 'Other', sessionIds: [assistantId] }] }, [], assistantId), undefined, 'ambiguous membership: no workspace');
  assert.equal(sessionWorkspaceId(undefined, [{ id: 'd', chats: [{ id: assistantId }] }], assistantId), 'd');
  assert.equal(sessionWorkspaceId(undefined, [{ id: 'd', chats: [{ id: assistantId }] }, { id: 'x', chats: [{ id: assistantId }] }], assistantId), undefined);
}

const duplicate = {
  ...data,
  projects: [data.projects[0], { ...data.projects[1], title: 'api' }],
  tasks: [data.tasks[0], { ...data.tasks[1], title: 'Deploy' }],
  items: [{ text: 'Problem: Deploy' }, { projectId: 'b', text: 'Problem: API' }, { sessionId: 'one', text: 'API note' }],
};
for (const [id, chat] of [['a', 'one'], ['b', 'two']]) {
  const scope = assistantProjectScope(duplicate, id);
  assert.deepEqual(scope.state.tasks.map((task) => task.id), [chat]);
  assert.deepEqual(scope.state.items.map((item) => item.text), [id === 'a' ? 'API note' : 'Problem: API']);
  assert.equal(scope.state.summary, null);
  assert.deepEqual(scope.state.suggest.items, []);
  assert.equal(scope.matches({ text: 'Approve API?' }), false);
  assert.equal(scope.matches({ sessionId: chat, project: 'API' }), true);
  // A card of a chosen project has its id, so it shows also when two projects have the same title.
  const byId = assistantProjectScope({ ...duplicate, suggest: { items: [{ project: 'API', projectId: 'a', title: 'a' }, { project: 'API', projectId: 'b', title: 'b' }] } }, id).state.suggest;
  assert.deepEqual([byId.items.map((i) => i.title), byId.indices], [[id], [id === 'a' ? 0 : 1]]);
}
for (const row of [{ id: 'one' }, { project: 'API' }, { text: 'Deploy' }, { projectId: 'a', sessionId: 'two' },
  { projectId: 'a', sourceSessionId: 'missing' }, { workspaceId: 'b', projectId: 'a' }]) assert.equal(matches(row), false);
assert.equal(matches({ sourceSessionId: 'one' }), true);
const paired = statusCards({ ...duplicate, items: [
  { id: 'legacy', text: 'Problem: Deploy' }, { id: 'B', projectId: 'b', text: 'Problem: Deploy' },
  { id: 'A', sourceSessionId: 'one', text: 'Problem: Deploy' }] }, now);
assert.deepEqual(Object.fromEntries(paired.groups.sorun.map((c) => [c.item.id, c.task?.id])), { legacy: undefined, B: 'two', A: 'one' });
assert.deepEqual(assistantProjectScope({ ...data, suggest: { items: [{ project: 'API', sessionId: 'missing' }] } }, 'a').state.suggest.items, []);
assert.doesNotMatch(src, /data-place-button|dsh-composer-plus\.status-place/);
assert.equal(src.match(/'data-place': 'side'/g)?.length, 2);
assert.match(src, /\.cp-st-tabs\{[^}]*margin-bottom:8px/);

// A filtered view [B] retains B's position in [A, B, C]. Two sends may be queued before either dismissal.
{
  const original = globalThis.fetch;
  const [a, b, c] = ['API-web', 'API', 'API'].map((project, i) => ({ project, title: String(i), text: 'Build' }));
  const posts = [];
  let suggest = { at: now, items: [a, b, c] };
  globalThis.fetch = async (_, init) => {
    if (init?.body) {
      const body = JSON.parse(init.body); posts.push(body);
      assert.deepEqual(body.item, suggest.items[body.index]);
      suggest = { ...suggest, items: suggest.items.filter((_, i) => i !== body.index) };
    }
    return Response.json({ ...data, suggest });
  };
  try {
    const store = createTodos();
    await store.load('chat');
    const batch = assistantProjectScope(store.of('chat'), 'a').state.suggest;
    assert.deepEqual(batch.indices, [1, 2]);
    for (const [i, item] of batch.items.entries()) {
      assert.equal(await store.dismissSuggest('chat', batch.indices[i], batch.at, item), true);
    }
    assert.deepEqual(posts, [b, c].map((item) => ({ action: 'suggestDismiss', sessionId: 'chat', index: 1, at: now, item })));
    assert.deepEqual(store.of('chat').suggest.items, [a]);
    assert.equal(await store.dismissSuggest('chat', 0, now - 1, a), false);
    assert.equal(await store.dismissSuggest('chat', 0, now, b), false);
    assert.equal(posts.length, 2);
  } finally { globalThis.fetch = original; }
}

// The projects that the user excluded (the Host's `excluded`): the same object while nothing changed, and null without a
// usable list, so the panel filters nothing that it cannot read.
{
  const original = globalThis.fetch;
  let excluded = { names: [['garden ios', true], ['garden', false]], projects: ['a'] };
  globalThis.fetch = async () => Response.json({ ...data, excluded });
  try {
    const store = createTodos(); const load = async () => { await store.load('chat'); return store.of('chat').excluded; };
    const first = await load();
    assert.deepEqual(first, excluded);
    assert.equal(await load(), first, 'nothing changed: the same object');
    excluded = { names: [['garden ios', false], ['garden', false]], projects: [] };
    assert.deepEqual(await load(), excluded, 'included again');
    for (const bad of [undefined, null, 'garden', { names: 'garden', projects: ['a'] }, { names: [['garden', true]] }]) { excluded = bad; assert.equal(await load(), null, JSON.stringify(bad)); }
  } finally { globalThis.fetch = original; }
}

for (const prefix of ['', 'Senden: ', 'For you: ']) {
  for (const marker of ['Critical:', 'Kritik:', 'KRİTİK:', 'CRITICAL:']) assert.ok(criticalItem({ text: prefix + marker + ' action' }));
  assert.equal(criticalItem({ text: prefix + 'routine Critical: action' }), false);
  assert.equal(criticalItem({ text: prefix + 'Critical: ' }), false);
  assert.ok(criticalItem({ text: prefix + 'action', critical: true }));
  assert.equal(criticalItem({ text: prefix + 'action', critical: 'false' }), false);
}
