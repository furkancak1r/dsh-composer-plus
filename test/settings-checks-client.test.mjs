// Instruction file check and lost rule warning client stores (real client.js, fake fetch): a Host 404 with no error
// body (older dsh without these routes) shows restart; a deleted/unknown project (404 with an error) shows the reason
// instead of the restart notice. One read at a time; a switch POST sends {on}; the report stays from the Host answer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { visibilityState: 'visible', querySelector: () => null, addEventListener() {}, removeEventListener() {} };
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
eval(src);
const React = { createElement: (t, p, ...c) => ({ t, p: p ?? {}, c: c.flat() }), Fragment: 'F', useId: () => 'id', useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, get) => get(), useMemo: (f) => f(), useCallback: (f) => f, useRef: (v) => ({ current: v }) };
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Menu: 'Menu', Input: 'Input' } : {}));
const calls = [];
let answer = () => Response.json({ on: true, projects: [{ id: 'p1', title: 'acme-web' }] });
globalThis.fetch = async (url, init) => {
  calls.push([String(url), init?.method ?? 'GET', init?.body ? JSON.parse(init.body) : undefined]);
  return answer(String(url), init);
};
const tick = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
let settings; let SettingsComp;
plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject: (_n, f) => f(), register: (o, c) => { if (o.id === 'composer-plus') { settings = o; SettingsComp = c; } return () => {}; } } });
const props = settings.inject();
const t = (k, v) => (v ? `${k}:${JSON.stringify(v)}` : k);
for (const [id, route, failMsg] of [['instructionCheck', '/api/composer-plus.instruction-check', 'Unknown project'], ['lostRuleWarning', '/api/composer-plus.lost-rule-warning', 'Unknown project']]) {
  // start the store on: first GET without a selected project so setOn is allowed.
  answer = (url) => String(url).includes(route) ? Response.json({ on: true, projects: [] }) : Response.json({ on: true });
  calls.length = 0;
  const store = props[id];
  assert.ok(store, `${id} store exists`);
  await store.refresh();
  assert.equal(store.getSnapshot().on, true, `${id}: loaded on`);
  calls.length = 0;
  // Unknown project: the Host answers 404 with an error field; the panel must show it, not the restart notice.
  answer = (url) => String(url).includes(route) ? Response.json({ error: failMsg }, { status: 404 }) : Response.json({ on: true });
  await store.refresh();
  assert.equal(store.getSnapshot().restart, undefined, `${id}: a project 404 is not an older Host`);
  assert.match(store.getSnapshot().error ?? '', new RegExp(failMsg), `${id}: the real error is shown`);
  // Older Host without the route: 404 with no error body => restart notice.
  answer = (url) => String(url).includes(route) ? new Response('Not Found', { status: 404 }) : Response.json({ on: true });
  await store.refresh();
  assert.equal(store.getSnapshot().restart, true, `${id}: a route 404 with no body means an older Host`);
  // The switch POST sends only {on} and keeps the Host answer.
  answer = (url, init) => String(url).includes(route) && init?.method === 'POST' ? Response.json({ on: true, projects: [] }) : Response.json({ on: true, projects: [] });
  await store.setOn(true);
  assert.deepEqual(calls.filter((c) => c[1] === 'POST').at(-1), [route, 'POST', { on: true }], `${id}: switch POST body`);
  assert.equal(store.getSnapshot().on, true, `${id}: switch state from the Host`);
}
// TestGatePanel: refreshes on mount so newly seen projects appear, and filters rows with the search box.
{
  const effects = [];
  let searchValue = '';
  const origUseState = React.useState;
  const origUseEffect = React.useEffect;
  let inPanel = false;
  React.useEffect = (fn) => { effects.push(fn); };
  React.useState = (init) => [inPanel && init === '' ? searchValue : init, (v) => { searchValue = v; }];
  try {
    let refreshes = 0;
    const fakeStore = {
      subscribe: () => () => {},
      available: () => true,
      getSnapshot: () => ({
        on: true,
        minutes: 30,
        projects: [
          { path: '/tmp/alpha', title: 'alpha', detected: 'npm test' },
          { path: '/tmp/promes', title: 'promes', detected: null },
        ],
      }),
      refresh: () => { refreshes += 1; return Promise.resolve(); },
    };
    const walk = (node, out = []) => {
      if (!node || typeof node !== 'object') return out;
      if (Array.isArray(node)) { for (const n of node) walk(n, out); return out; }
      out.push(node);
      if (typeof node.t === 'function' && (node.t.name === 'TestGatePanel' || node.t.name === 'TestGateRow')) {
        const was = inPanel;
        if (node.t.name === 'TestGatePanel') inPanel = true;
        try { walk(node.t(node.p), out); } finally { inPanel = was; }
      }
      if (node.c) walk(node.c, out);
      return out;
    };
    const page = SettingsComp({ ...props, testGate: fakeStore, useComposerPlusToggles: (sel) => sel({ testGate: true }), setFeature: () => {}, t });
    const nodes = walk(page);
    assert.ok(effects.length > 0, 'TestGatePanel registers mount effect');
    for (const fn of effects) fn();
    assert.ok(refreshes >= 1, 'TestGatePanel refreshes store on mount');
    assert.ok(nodes.some((n) => n.p?.['data-test-gate-search'] !== undefined), 'TestGatePanel renders search box');
    assert.deepEqual(nodes.filter((n) => n.p?.['data-test-gate-project']).map((n) => n.p['data-test-gate-project']), ['/tmp/alpha', '/tmp/promes']);
    // Filtering by "promes" keeps only promes.
    searchValue = 'promes';
    const filtered = walk(SettingsComp({ ...props, testGate: fakeStore, useComposerPlusToggles: (sel) => sel({ testGate: true }), setFeature: () => {}, t }));
    assert.deepEqual(filtered.filter((n) => n.p?.['data-test-gate-project']).map((n) => n.p['data-test-gate-project']), ['/tmp/promes']);
  } finally {
    React.useState = origUseState;
    React.useEffect = origUseEffect;
  }
}
console.log('settings checks client checks passed');
