// Diagnostics client store: single-flight switch, refresh, export adds browser feature switches,
// and the Settings feature/store wiring exists in client.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
eval(src);
const React = { createElement: (t, p, ...c) => ({ t, p, c }), useState: (v) => [v, () => {}], useSyncExternalStore: (_s, get) => get(), useEffect: () => {} };
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch' } : {}));
const calls = [];
let release; const gate = () => new Promise((resolve) => { release = resolve; });
let nextAnswer = {};
const view = { on: true, schema: 1, version: '1.2.3', switches: { auditLog: true }, storage: [], audit: { integrity: true }, watchers: {} };
globalThis.fetch = async (url, init) => {
  calls.push([String(url), init?.method ?? 'GET', init?.body ? JSON.parse(init.body) : undefined]);
  if (init?.method === 'POST') await gate();
  if (String(url).endsWith('?action=export')) return { ok: true, status: 200, json: async () => ({ ...view, exported: true }) };
  return { ok: true, status: 200, json: async () => nextAnswer[String(url)] ?? view };
};
let section;
plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject: (_n, f) => f(), register: (o) => { if (o.id === 'composer-plus') section = o; return () => {}; } } });
const props = section.inject();
const diag = props.diagnostics;
assert.ok(diag, 'Settings inject exposes diagnostics');
await diag.refresh();
assert.equal(diag.getSnapshot().on, true);
assert.equal(diag.available(), true);
// Single flight: a second switch while the first POST runs is ignored and a stale answer cannot win.
const p1 = diag.setOn(false);
assert.equal(diag.available(), false);
const p2 = diag.setOn(true);
const p3 = diag.setOn(false);
assert.equal(calls.filter((c) => c[1] === 'POST').length, 1, 'only one POST in flight');
nextAnswer['/api/composer-plus.diagnostics'] = { ...view, on: false };
release();
assert.equal((await p1).on, false);
assert.equal((await p2).on, false, 'ignored switch did not change state');
assert.equal((await p3).on, false, 'ignored switch did not change state');
assert.equal(calls.filter((c) => c[1] === 'POST').length, 1);
assert.equal(diag.available(), true);
// Export merges the browser feature snapshot without changing the Host answer.
const text = await diag.exportJson({ turnDuration: true, auditLog: false });
const exported = JSON.parse(text);
assert.equal(exported.exported, true);
assert.deepEqual(exported.features, { turnDuration: true, auditLog: false });
assert.equal(text.endsWith('\n'), true);
// A 404 (older Host) shows restart; a failed switch keeps the error.
globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
await diag.refresh();
assert.equal(diag.getSnapshot().restart, true);
globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({ error: 'Diagnostics storage unavailable' }) });
await diag.refresh();
assert.match(diag.getSnapshot().error, /unavailable/);
// Source wiring: feature switch, Settings row, Host-only feature and screenshot mapping.
assert.match(src, /const FEATURES = \[[^\]]*'diagnostics'/);
assert.match(src, /const SHOT_OF = \{[^}]*diagnostics: 'diagnostics'/);
assert.match(src, /id === 'diagnostics' && diagnostics !== undefined && isOn\(enabled, id\) \? React\.createElement\(DiagnosticsPanel/);
assert.match(src, /feature\('diagnostics', \(\) => \[\]\)/);
assert.match(src, /function DiagnosticsPanel\(/);
console.log('diagnostics-client checks passed');
