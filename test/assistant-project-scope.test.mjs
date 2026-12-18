import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
const src = read('client.js');
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__sc = { assistantProjectScope, statusCards };\n    ${ANCHOR}`));
mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
const { assistantProjectScope, statusCards } = globalThis.__sc;

const now = Date.now();
const data = {
  projects: [{ id: 'a', title: 'API', chats: [{ id: 'one' }] }, { id: 'b', title: 'API-web', chats: [{ id: 'two' }] }],
  tasks: [{ id: 'one', title: 'Deploy', state: 'failed', chat: true, started: now },
    { id: 'two', title: 'API check', state: 'running', chat: true, started: now },
    { id: 'job', projectId: 'a', title: 'Build', result: 'api · main', state: 'done', ended: now }],
  items: ['Problem: Deploy', 'Problem: API-web', 'Approval: API', 'For you: API', 'API note', 'rapid'].map((text, id) => ({ text, id, created: now })),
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
assert.ok(matches({ label: 'Approve API?' }));
assert.ok(!matches({ text: 'API-web' }));
assert.equal(assistantProjectScope(data, '').state, data);
assert.equal(matches({ result: 'api · main' }), false);
assert.equal(matches({ projectId: 'b', title: 'API', result: 'API' }), false);
assert.equal(matches({ workspaceId: 'b', title: 'API' }), false);
const stale = assistantProjectScope(data, 'gone');
assert.deepEqual(stale.state.tasks, []);
assert.deepEqual(stale.state.items, []);
assert.equal(stale.matches({ text: 'API' }), false);

const duplicate = {
  ...data,
  projects: [data.projects[0], { ...data.projects[1], title: 'api' }],
  tasks: [data.tasks[0], { ...data.tasks[1], title: 'Deploy' }],
  items: [...data.items, { projectId: 'b', text: 'Problem: API' }, { sessionId: 'one', text: 'API note' }],
};
for (const [id, chat] of [['a', 'one'], ['b', 'two']]) {
  const scope = assistantProjectScope(duplicate, id);
  assert.deepEqual(scope.state.tasks.map((task) => task.id), [chat]);
  assert.deepEqual(scope.state.items.map((item) => item.text), [id === 'a' ? 'API note' : 'Problem: API']);
  assert.equal(scope.state.summary, null);
  assert.deepEqual(scope.state.suggest.items, []);
  assert.equal(scope.matches({ text: 'Approve API?' }), false);
  assert.equal(scope.matches({ sessionId: chat, project: 'API' }), true);
}
assert.doesNotMatch(src, /data-place-button|dsh-composer-plus\.status-place/);
assert.equal(src.match(/'data-place': 'side'/g)?.length, 2);
assert.match(src, /\.cp-st-tabs\{[^}]*margin-bottom:8px/);
