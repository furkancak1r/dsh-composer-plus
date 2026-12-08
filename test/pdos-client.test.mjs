// PDOS (client half, the real client.js with fake dsh services and a fake fetch): the Today strip shows the tasks that
// need you, that are ready and that run; a row opens the task sheet with its acceptance and events; closing the sheet
// drops it; the switch is off by default and switching it off removes the strip. The Host owns the records: this half
// only reads (no POST of a task state here).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
globalThis.document = { visibilityState: 'visible', querySelector: () => null, addEventListener() {}, removeEventListener() {}, activeElement: null };
const tick = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

// --- fake Host: the PDOS switch and three tasks, one per Today group ---
let pdosOn = true;
const tasks = [
  { id: 'tsk_1_aaaaaaaa', title: 'Review the pricing page', status: 'WAITING_APPROVAL', sessionIds: ['ses_1'], acceptance: ['The new plan shows', 'A test covers the old link'], updatedAt: 5 },
  { id: 'tsk_2_aaaaaaaa', title: 'Write the release notes', status: 'READY', sessionIds: [], acceptance: [], updatedAt: 4 },
  { id: 'tsk_3_aaaaaaaa', title: 'Fix the login redirect', status: 'RUNNING', sessionIds: [], acceptance: [], updatedAt: 3 },
];
const posts = [];
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.startsWith('/api/composer-plus.pdos-tasks')) return Response.json({ on: true, rev: 2, tasks, projects: [], counts: {} });
  if (u.startsWith('/api/composer-plus.pdos-task?')) {
    const id = new URLSearchParams(u.split('?')[1]).get('id');
    return Response.json({ task: tasks.find((t) => t.id === id), events: [{ id: 'evt_1_aaaaaaaa', type: 'task.created', ts: 1, payload: { taskId: id } }], executions: [] });
  }
  if (u.startsWith('/api/composer-plus.pdos')) {
    if (init?.method === 'POST') { const body = JSON.parse(init.body); posts.push(body); pdosOn = body.on; }
    return Response.json({ on: pdosOn });
  }
  return new Response('{}', { status: 404 });
};

// --- the real client.js in a fake dsh ---
let mod;
globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
const React = {
  createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  Fragment: 'F',
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
  useRef: (v) => ({ current: v }),
  useEffect: () => {},
  useMemo: (f) => f(),
  useCallback: (f) => f,
  useLayoutEffect: () => {},
  useSyncExternalStore: (_s, get) => get(),
};
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? {} : {}));
const live = new Map();
let next = 0;
plugin.apply({
  effect: (fn) => fn(),
  configForms: { get: () => ({}) },
  locale: { register: () => () => {}, bind: () => (key) => key, resolveText: (x) => x },
  inject: () => ({ dispose() {} }),
  slots: { inject: (n, f) => { const off = f(); return () => off?.(); }, register: (o, C) => { const key = next++; live.set(key, [o, C]); return () => live.delete(key); } },
});
await tick();

const find = (node, name) => {
  if (!node || typeof node !== 'object') return null;
  if (typeof node.t === 'function' && node.t.name === name) return node;
  for (const child of node.c ?? []) { const found = find(child, name); if (found) return found; }
  return null;
};
const all = (node, pred, out = []) => {
  if (Array.isArray(node)) { for (const item of node) all(item, pred, out); return out; }
  if (!node || typeof node !== 'object') return out;
  if (node.t !== undefined && pred(node)) out.push(node);
  for (const child of node.c ?? []) all(child, pred, out);
  return out;
};
const text = (node, out = []) => {
  if (Array.isArray(node)) { for (const item of node) text(item, out); return out; }
  if (typeof node === 'string') out.push(node);
  for (const c of node?.c ?? []) text(c, out);
  return out;
};

const page = [...live.values()].find(([o]) => o.name === 'main');
assert.ok(page, 'the board page is registered');
const boardTree = page[1]({ ...page[0].inject(), t: (key) => key });
const todayEl = find(boardTree, 'PdosToday');
assert.ok(todayEl, 'the Today strip is part of the board page');
const renderToday = () => todayEl.t(todayEl.p);

// The three groups come from the Host's tasks.
let tree = renderToday();
assert.ok(tree, 'the switch is on: Today renders');
for (const [group, title] of [['needs', 'Review the pricing page'], ['ready', 'Write the release notes'], ['running', 'Fix the login redirect']]) {
  const section = all(tree, (n) => n.p?.['data-cpd-group'] === group)[0];
  assert.ok(section, `group ${group}`);
  const row = all(section, (n) => n.p?.['data-cpd-row'] !== undefined)[0];
  assert.ok(row && text(row).includes(title), `${group}: ${title}`);
}

// A row opens the sheet; its acceptance and events are shown.
const row = all(tree, (n) => n.p?.['data-cpd-row'] === 'tsk_1_aaaaaaaa')[0];
row.p.onClick();
await tick();
tree = renderToday();
const sheetEl = find(tree, 'PdosTaskSheet');
assert.ok(sheetEl, 'the task sheet opened');
const sheet = sheetEl.t(sheetEl.p);
const sheetText = text(sheet).join('\n');
assert.match(sheetText, /The new plan shows/);
assert.match(sheetText, /task\.created/);
// Closing drops it (the backdrop and the close button call closeTask).
const close = all(sheet, (n) => n.p?.className === 'cpd-close')[0];
close.p.onClick();
await tick();
assert.equal(find(renderToday(), 'PdosTaskSheet'), null, 'the sheet is closed');

// Switching the feature off removes the strip, and the client only wrote the switch.
const settings = [...live.values()].find(([o]) => o.id === 'composer-plus');
await settings[0].inject().setFeature('pdos', false);
await tick();
assert.deepEqual(posts, [{ on: false }], 'the only write is the switch');
assert.equal(renderToday(), null, 'the strip is gone when the feature is off');

console.log('pdos-client: ok');
