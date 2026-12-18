// Assistant → Model of new chats (client half), real client.js with fake React and a fake Host: the Assistant row of
// Settings shows the Model menu ("dsh default" first) and, for a model with efforts, the Reasoning menu. Both go to the
// switch route. Rule 7: the model store, the effort menu and the Settings switch never save at the same time (each entry
// point waits), and a model change makes the switch store read the settings again (the Host dropped the effort).
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
globalThis.document = { visibilityState: 'visible', querySelector: () => null, addEventListener() {}, removeEventListener() {} };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
const ROUTE = '/api/composer-plus.assistant-switch';
const fetches = [];
let host = { on: true }; const holds = {};
globalThis.fetch = async (url, init) => {
  fetches.push({ url: String(url), init });
  if (!String(url).startsWith(ROUTE)) return { ok: true, status: 200, json: async () => ({}) };
  if (init?.method === 'POST') {
    const body = JSON.parse(init.body); const key = Object.keys(body)[0];
    if (holds[key]) await holds[key];
    if (key === 'model') { host = { on: host.on, ...(body.model === null ? {} : { model: body.model }) }; } // a new model drops the effort
    else if (key === 'effort') { host = { ...host }; if (body.effort === null) delete host.effort; else host.effort = body.effort; } else host = { ...host, ...body };
  }
  const body = String(url).includes('efforts=1') ? { efforts: host.model?.model === 'pro' ? [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }] : [] }
    : String(url).includes('catalog=1') ? { ...host, catalog: { default: { provider: 'ds', model: 'flash' }, groups: [{ id: 'ds', name: 'DeepSeek', models: [{ id: 'flash', name: 'Flash' }, { id: 'pro', name: 'Pro' }] }] } } : host;
  const copy = structuredClone(body);
  return { ok: true, status: 200, json: async () => copy };
};
eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
let cur;
const React = { Fragment: 'F', createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  useState: (v) => { const i = cur.si++; const s = cur.state; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v; return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }]; },
  useRef: (v) => { const i = cur.ri++; return cur.refs[i] ??= { current: v }; }, useEffect: (f, deps) => { cur.effects.push([f, deps]); }, useLayoutEffect: () => {}, useSyncExternalStore: (sub, get) => get(),
  useMemo: (f) => f(), useCallback: (f) => f };
const render = (C, props, inst = { state: [], deps: [] }) => { cur = inst; inst.si = 0; inst.ri = 0; inst.refs ??= []; inst.effects = []; const out = C(props); inst.effects.forEach(([f, deps], i) => { if (inst.deps[i] !== undefined && deps !== undefined && deps.every((d, j) => Object.is(d, inst.deps[i][j]))) return; f(); inst.deps[i] = deps ?? []; }); return out; };
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Menu: 'Menu', Switch: 'Switch', MarkdownText: 'MarkdownText' } : {}));
const regs = [];
plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, get: () => undefined, locale: { register: () => () => {}, bind: () => (k) => k, getSnapshot: () => ({ active: 'en' }) },
  sessions: { binding: () => ({}), scope: () => undefined, list: { getSnapshot: () => ({ byId: {} }) } },
  slots: { inject: (n, f) => f(), register: (o, C) => { regs.push([o, C]); return () => {}; } } });
const tick = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
await tick();
const settings = regs.find(([o]) => o.id === 'composer-plus');
const sp = settings[0].inject();
const t = (k, p) => (p ? `${k}:${JSON.stringify(p)}` : k);
const all = (node, out = []) => { if (node === null || typeof node !== 'object') return out; out.push(node); for (const c of [...(node.c ?? []), node.p?.anchor]) all(c, out); return out; };
const posts = (key) => fetches.filter((f) => f.url === ROUTE && f.init?.method === 'POST' && (key === undefined || key in JSON.parse(f.init.body)));

// The Assistant row: the Model menu (assistant flag, its own store) and the Reasoning menu that reads that store.
// (Settings itself is called without its effects: only its tree is read.)
const bare = () => { cur = { state: [], refs: [], effects: [], si: 0, ri: 0 }; };
bare();
const tree = settings[1]({ ...sp, useComposerPlusToggles: (f) => f({ assistant: true }), t: (k) => k });
bare();
const srow = tree.c.slice(5).find((r) => r.p.key === 'assistant');
const modelEl = srow.c[1].c.find((c) => c?.t?.name === 'PredictionModel' && c.p.assistant === true);
const effortEl = srow.c[1].c.find((c) => c?.t?.name === 'AssistantEffort');
assert.ok(modelEl && modelEl.p.store === sp.assistantModel, 'the Model menu with its own store');
assert.ok(effortEl && effortEl.p.store === sp.assistantSwitch && effortEl.p.models === sp.assistantModel, 'the Reasoning menu reads the model store');
const off = settings[1]({ ...sp, useComposerPlusToggles: (f) => f({ assistant: false }), t: (k) => k }).c.slice(5).find((r) => r.p.key === 'assistant');
assert.ok(!off.c[1].c.some((c) => c?.t?.name === 'PredictionModel' || c?.t?.name === 'AssistantEffort'), 'Assistant off: no menus');

// The Model menu: "dsh default (Flash)" first, then dsh's models; its own label and a choice saves {model}.
await sp.assistantModel.load();
const mInst = { state: [], deps: [] };
let out = render(modelEl.t, { ...modelEl.p, t }, mInst);
const menu = all(out).find((n) => n.t === 'Menu');
assert.deepEqual(menu.p.items.map((i) => i.label ?? i.text), ['prediction.modelDefaultNamed:{"model":"Flash"}', 'DeepSeek', 'Flash', 'Pro']);
assert.ok(all(out).some((n) => n.t === 'span' && n.c?.[0] === 'assistant.model'), 'its own label');
assert.equal(menu.p.anchor.p['aria-label'], 'feature.assistant: assistant.model');
menu.p.onSelect(JSON.stringify(['ds', 'pro'])); await tick();
assert.deepEqual(JSON.parse(posts('model').at(-1).init.body), { model: { provider: 'ds', model: 'pro' } });
assert.deepEqual(sp.assistantModel.getSnapshot().model, { provider: 'ds', model: 'pro' });

// The Reasoning menu: the efforts of the chosen model ("Model default" first); a choice saves {effort}.
const eInst = { state: [], deps: [] };
for (let i = 0; i < 3; i++) { render(effortEl.t, { ...effortEl.p, t }, eInst); await tick(); }
out = render(effortEl.t, { ...effortEl.p, t }, eInst);
const eMenu = all(out).find((n) => n.t === 'Menu');
assert.deepEqual(eMenu.p.items.map((i) => i.label), ['advisor.effortDefault', 'Low', 'High']);
eMenu.p.onSelect('high'); await tick();
assert.deepEqual(JSON.parse(posts('effort').at(-1).init.body), { effort: 'high' });
assert.equal(sp.assistantSwitch.getSnapshot().effort, 'high');

// Rule 7, each entry point: while the effort saves, a model change and the Settings switch do nothing.
{
  let go; holds.effort = new Promise((r) => { go = r; });
  const saving = sp.assistantSwitch.post({ effort: 'low' }, { effort: 'low', busy: true });
  const m0 = posts('model').length; const o0 = posts('on').length;
  await sp.assistantModel.setModel(null);
  await sp.setFeature('assistant', false);
  assert.equal(posts('model').length, m0, 'no model save while the effort saves');
  assert.equal(posts('on').length, o0, 'no switch save while the effort saves');
  out = render(effortEl.t, { ...effortEl.p, t }, eInst);
  assert.equal(all(out).find((n) => n.t === 'button').p.disabled, true, 'the Reasoning menu is disabled while it saves');
  go(); delete holds.effort; await saving;
  assert.equal(sp.assistantSwitch.getSnapshot().effort, 'low');
}
// While the model saves, the effort menu and the switch do nothing; after it, the switch store reads the settings again
// (the Host dropped the effort with the old model).
{
  let go; holds.model = new Promise((r) => { go = r; });
  const changing = sp.assistantModel.setModel({ provider: 'ds', model: 'flash' });
  const e0 = posts('effort').length; const o0 = posts('on').length;
  out = render(effortEl.t, { ...effortEl.p, t }, eInst);
  all(out).find((n) => n.t === 'Menu')?.p.onSelect('high');
  await sp.setFeature('assistant', false);
  assert.equal(posts('effort').length, e0, 'no effort save while the model saves');
  assert.equal(posts('on').length, o0, 'no switch save while the model saves');
  go(); delete holds.model; await changing;
  for (let i = 0; i < 3; i++) { render(effortEl.t, { ...effortEl.p, t }, eInst); await tick(); }
  assert.equal(sp.assistantSwitch.getSnapshot().effort, undefined, 'the dropped effort is not shown');
  assert.equal(render(effortEl.t, { ...effortEl.p, t }, eInst), null, 'Flash has no efforts: no Reasoning menu');
}
// While the switch saves, a model change does nothing.
{
  let go; holds.on = new Promise((r) => { go = r; });
  const turning = sp.setFeature('assistant', true);
  const m0 = posts('model').length;
  await sp.assistantModel.setModel({ provider: 'ds', model: 'pro' });
  assert.equal(posts('model').length, m0, 'no model save while the switch saves');
  go(); delete holds.on; await turning;
  assert.equal(sp.assistantSwitch.getSnapshot().on, true);
}
// A model that dsh does not list any more: the menu says so.
host = { on: true, model: { provider: 'ds', model: 'gone' } }; await sp.assistantModel.load();
out = render(modelEl.t, { ...modelEl.p, t }, { state: [], deps: [] });
assert.ok(all(out).some((n) => n.p?.role === 'status' && n.c?.[0] === 'assistant.modelGone:{"model":"gone"}'), 'the gone model');
console.log('assistant-model-client: ok');
