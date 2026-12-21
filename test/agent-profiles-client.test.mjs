// Client single-flight guards for Agent profiles and Audit log stores (AGENTS rule 7):
// one switch/save/rule change at a time; a click while one runs is ignored and a stale
// answer cannot overwrite a newer change. Runs the real client.js apply().
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } }; eval(src);
const React = { createElement: (t, p, ...c) => ({ t, p, c }), useState: (v) => [v, () => {}], useSyncExternalStore: (_, get) => get(), useEffect: () => {} };
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch' } : {}));

const calls = [];
let release;
const gate = () => new Promise((resolve) => { release = resolve; });
let nextAnswer = {};
globalThis.fetch = async (url, init) => {
  calls.push([url, init?.method ?? 'GET', init?.body ? JSON.parse(init.body) : undefined]);
  if (init?.method === 'POST') await gate();
  const data = nextAnswer[url] ?? { on: false, profiles: [], bindings: {} };
  return { ok: true, status: 200, json: async () => data };
};
let section;
plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject: (_name, f) => f(), register: (o) => { if (o.id === 'composer-plus') section = o; return () => {}; } } });
const props = section.inject();
const { agentProfiles, auditLog } = props;
assert.ok(agentProfiles && auditLog, 'Settings inject exposes both stores');
await agentProfiles.refresh();
assert.equal(agentProfiles.getSnapshot().on, false);

// Profile switch: a second switch or save while the first POST runs is ignored (one POST only).
const p1 = agentProfiles.setOn(true);
assert.equal(agentProfiles.available(), false, 'unavailable while switching');
const p2 = agentProfiles.setOn(false);
const p3 = agentProfiles.save({ name: 'ci-doctor' });
assert.equal(calls.filter((c) => c[1] === 'POST').length, 1, 'only one POST in flight');
nextAnswer['/api/composer-plus.agent-profiles'] = { on: true, profiles: [], bindings: {} };
release();
const r1 = await p1;
assert.equal(r1.on, true);
assert.equal((await p2).on, true, 'ignored switch did not change state');
assert.equal((await p3).on, true, 'ignored save did not change state');
assert.equal(calls.filter((c) => c[1] === 'POST').length, 1);
assert.equal(agentProfiles.available(), true, 'available again after the answer');
// A save while running blocks another save/remove/switch.
const save = agentProfiles.save({ name: 'reviewer' });
const save2 = agentProfiles.save({ name: 'other' });
const remove = agentProfiles.remove('prof_x');
assert.equal(calls.filter((c) => c[1] === 'POST').length, 2, 'only one save POST');
release();
await save; await save2; await remove;
assert.equal(calls.filter((c) => c[1] === 'POST').length, 2);

// Audit log: switch/rule changes share the same guard.
await auditLog.refresh();
assert.equal(auditLog.getSnapshot().on, false);
nextAnswer['/api/composer-plus.audit-log'] = { on: true, rules: [], builtIn: [], events: [] };
const a1 = auditLog.setOn(true);
assert.equal(auditLog.available(), false, 'unavailable while switching');
const a2 = auditLog.setOn(false);
const a3 = auditLog.saveRule({ pattern: 'bash', action: 'block' });
assert.equal(calls.filter((c) => c[0] === '/api/composer-plus.audit-log' && c[1] === 'POST').length, 1);
release();
assert.equal((await a1).on, true);
assert.equal((await a2).on, true);
assert.equal((await a3).on, true);
assert.equal(calls.filter((c) => c[0] === '/api/composer-plus.audit-log' && c[1] === 'POST').length, 1);
assert.equal(auditLog.available(), true);
// Rule ordering shares the same guard and posts move-rule.
const mv = auditLog.moveRule('rule_1', 'up');
assert.equal(auditLog.available(), false, 'unavailable while a rule move runs');
release();
await mv;
assert.ok(calls.some((c) => c[0] === '/api/composer-plus.audit-log' && c[1] === 'POST' && c[2]?.action === 'move-rule' && c[2]?.direction === 'up'));
assert.equal(auditLog.available(), true);
// Schedule weekdays field: blank/trailing comma -> Mon-Fri; values are trimmed, deduped, sorted, kept in 1..7.
const src2 = src.replace('    function AgentProfilesPanel(', '    globalThis.__profileScheduleDays = profileScheduleDays;\n    function AgentProfilesPanel(');
let mod2; globalThis.window = { __ModuleLoader__: { load: (m) => { mod2 = m; } } };
eval(src2);
mod2.factory((n) => (n === 'react' ? React : {}));
const days = globalThis.__profileScheduleDays;
assert.ok(days, 'weekday parser exposed');
assert.deepEqual(days(''), [1, 2, 3, 4, 5], 'blank uses weekdays');
assert.deepEqual(days('  '), [1, 2, 3, 4, 5], 'spaces use weekdays');
assert.deepEqual(days('5, 1, 3, 3, '), [1, 3, 5], 'trim, dedupe and sort; trailing comma ignored');
assert.deepEqual(days('0, 8, x, 2'), [2], 'out-of-range and non-numbers are ignored');
assert.deepEqual(days('7'), [7], 'Sunday is 7');
console.log('agent-profiles-client checks passed');
