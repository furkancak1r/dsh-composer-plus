import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
globalThis.document = { visibilityState: 'visible', querySelector: () => null, addEventListener() {}, removeEventListener() {}, activeElement: null };
const tick = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

const calls = [];
let delayed, signal;
const snapshot = {
  rules: ['a', 'b'].map((workspaceId) => ({ workspaceId, id: workspaceId, source: 'test', condition: 'npm test', action: 'notify', lastCheck: 1, nextCheck: 2, used: 0, budget: 1 })),
  notices: [{ id: 'one', workspaceId: 'a', taskId: 'task', text: 'Done', at: 1 }, { id: 'two', workspaceId: 'b', text: 'Private', at: 2 }],
};
globalThis.fetch = async (url, init) => {
  const body = init?.body && JSON.parse(init.body);
  if (url === '/api/composer-plus.watchers') return Response.json(body ?? { on: false });
  if (url !== '/api/composer-plus.watcher-rules') return Response.json({});
  signal = init.signal;
  calls.push(body);
  if (delayed) return delayed.promise;
  return Response.json(snapshot);
};
let tab;
const values = [];
let mod;
globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
const React = {
  createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  Fragment: 'F',
  useState: (v) => [values.shift() ?? (typeof v === 'function' ? v() : v), () => {}],
  useRef: (v) => ({ current: v }),
  useEffect: () => {},
  useMemo: (f) => f(),
  useCallback: (f) => f,
  useLayoutEffect: (fn) => fn(),
  useSyncExternalStore: (_s, get) => get(),
};
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? {} : {}));
const live = new Map();
let next = 0;
plugin.apply({
  effect: (fn) => fn(),
  configForms: { get: () => ({}) },
  locale: { register: () => () => {}, bind: () => (key) => key, resolveText: (x) => x },
  inject(names, setup) {
    const cleanup = [];
    if (names.includes('sidebarRightTabs')) setup({
      effect(fn) { cleanup.push(fn()); },
      sidebarRightTabs: { register(spec) {
        if (spec.kind !== 'composer-plus-watchers') return () => {};
        tab = spec;
        return () => { tab = undefined; };
      } },
    });
    return { dispose() { for (const off of cleanup) off?.(); } };
  },
  slots: { inject: (n, f) => { const off = f(); return () => off?.(); }, register: (o, C) => { const key = next++; live.set(key, [o, C]); return () => live.delete(key); } },
});
await tick();
const all = (node, pred, out = []) => {
  if (Array.isArray(node)) { for (const item of node) all(item, pred, out); return out; }
  if (!node || typeof node !== 'object') return out;
  if (node.t !== undefined && pred(node)) out.push(node);
  for (const child of node.c ?? []) all(child, pred, out);
  return out;
};
const settings = [...live.values()].find(([o]) => o.id === 'composer-plus')[0].inject();
const toggle = (on) => settings.setFeature('watchers', on);
assert.equal(tab, undefined);
assert.deepEqual(calls, []);
await toggle(true);
await tick();
assert.equal(tab.id, 'dsh-composer-plus/watchers');
const [slot, render] = [...live.values()].find(([o]) => o.key === tab.id && o.name === 'sidebar.right.pane.tab');
const { watchers } = slot.inject();
const items = [{ workspaceId: 'a' }, { workspaceId: 'b' }];
const t = (key) => key;
const [page, board] = [...live.values()].find(([o]) => o.name === 'main');
const tree = board({ ...page.inject(), useWorkspaces: (f) => f({ items }), t });
const today = all(tree, (n) => n.t?.name === 'PdosToday')[0];
const badges = (workspaceId) => {
  const state = { on: true, detailId: null, tasks: [{ id: 'task', workspaceId, status: 'READY' }] };
  const view = today.t({ ...today.p, projectId: 'all', pdos: { getSnapshot: () => state } });
  return all(view, (n) => n.p['data-watcher-task']).length;
};
assert.equal(badges('a'), 1);
assert.equal(badges('b'), 0);
let mount;
React.useEffect = (fn) => { mount = fn; };
values.push('a', 'test');
const panel = render({ watchers, useWorkspaces: (f) => f({ items }), t });
assert.deepEqual(all(panel, (n) => n.p['data-watcher-rule']).map((n) => n.p['data-watcher-rule']), ['a']);
assert.deepEqual(all(panel, (n) => n.p['data-watcher-notice']).map((n) => n.p['data-watcher-notice']), ['one']);
const form = all(panel, (n) => n.t === 'form')[0];
const fields = new Map(Object.entries({ source: 'test', condition: 'other', action: 'notify', intervalMinutes: '5', budget: '1', quiet: '', window: '', dedupeKey: '' }));
globalThis.FormData = Map;
const submit = () => form.p.onSubmit({ preventDefault() {}, currentTarget: fields });
submit();
assert.equal(calls.length, 1);
fields.set('optIn', 'on');
submit();
submit();
await tick();
assert.deepEqual(calls[1], { action: 'add', rule: { workspaceId: 'a', source: 'test', condition: 'npm test', action: 'notify', intervalMinutes: 5, budget: 1, quiet: '', window: '', dedupeKey: '' } });
await watchers.run('a', { action: 'remove', id: 'b' });
assert.equal(calls.length, 2);
const click = (action) => all(panel, (n) => n.p['data-watcher-action'] === action)[0].p.onClick();
click('check');
await tick();
click('remove');
await tick();
assert.deepEqual(calls.slice(2), [{ action: 'check', id: 'a' }, { action: 'remove', id: 'a' }]);
all(panel, (n) => n.p.name === 'workspaceId')[0].p.onChange({ target: { value: 'b' } });
click('check');
assert.equal(calls.length, 4);
// Only a visible mounted panel polls. A click preempts a GET, and a poll cannot preempt a POST.
const timers = new Map();
const original = { setInterval, clearInterval };
globalThis.setInterval = (fn, ms) => { timers.set(fn, ms); return fn; };
globalThis.clearInterval = (fn) => timers.delete(fn);
let visible;
document.addEventListener = (name, fn) => { if (name === 'visibilitychange') visible = fn; };
document.removeEventListener = (name, fn) => { if (name === 'visibilitychange' && visible === fn) visible = null; };
panel.p.ref.current = { getClientRects: () => [] };
const unmount = mount();
const [poll] = timers.keys();
assert.equal(timers.get(poll), 10000);
poll();
panel.p.ref.current.getClientRects = () => [{}];
document.visibilityState = 'hidden';
poll();
assert.equal(calls.length, 4);
document.visibilityState = 'visible';
delayed = Promise.withResolvers();
visible();
const read = delayed;
const reading = signal;
assert.equal(calls.length, 5);
assert.ok(!watchers.rules().busy);
delayed = Promise.withResolvers();
const action = watchers.run('a', { action: 'check', id: 'a' });
assert.ok(reading.aborted);
assert.ok(watchers.rules().busy);
poll();
assert.equal(calls.length, 6);
delayed.resolve(Response.json(snapshot));
await action;
read.resolve(Response.json({ rules: [], notices: [] }));
await tick();
assert.deepEqual(watchers.rules().rules, snapshot.rules);
delayed = Promise.withResolvers();
poll();
assert.equal(calls.length, 7);
unmount();
assert.equal(timers.size, 0);
assert.equal(visible, null);
assert.ok(signal.aborted);
Object.assign(globalThis, original);
delayed.resolve(Response.json({ rules: [], notices: [] }));
await tick();
assert.deepEqual(watchers.rules().notices, snapshot.notices);
delayed = Promise.withResolvers();
const pending = watchers.run();
await toggle(false);
assert.equal(tab, undefined);
assert.deepEqual(watchers.rules().notices, []);
await watchers.run();
assert.equal(calls.length, 8);
const old = delayed;
delayed = null;
await toggle(true);
await tick();
old.resolve(Response.json({ rules: [], notices: [] }));
await pending;
assert.deepEqual(watchers.rules().notices, snapshot.notices);
await toggle(false);
console.log('watchers-client: ok');
