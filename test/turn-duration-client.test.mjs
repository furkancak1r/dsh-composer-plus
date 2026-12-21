// Turn duration: the hover info row under a finished AI reply shows how long the turn took
// (hours, minutes, seconds), in the chat language; aborted/error turns and unknown messages show nothing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
eval(src);
const React = { createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F', useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useRef: (v) => ({ current: v }), useEffect: () => {}, useMemo: (f) => f(), useSyncExternalStore: (_s, get) => get() };
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch' } : {}));
const live = []; let next = 0;
plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k, getSnapshot: () => ({ active: 'en' }) },
  slots: { inject: (_n, f) => f(), register: (o, C) => { live.push([o, C]); return () => {}; } } });
const entry = live.find(([o]) => o.name === 'conversation.chat.assistant-actions' && o.id === 'turn-duration');
assert.ok(entry, 'the turn-duration slot is registered in dsh assistant-actions');
const [options, TurnDuration] = entry;
assert.equal(options.order, 5); assert.equal(options.locale, 'dsh-composer-plus');
const t = (k, v) => k === 'turnDuration.took' ? `Completed in ${v.duration}` : k === 'turnDuration.hours' ? 'h' : k === 'turnDuration.minutes' ? 'm' : k === 'turnDuration.seconds' ? 's' : k;
const chat = (messageId, start, end, reason = 'completed') => ({ nodes: new Map([['tail', { kind: 'turn-tail', location: { kind: 'turn', turn: { start: { time: start }, end: { time: end, data: { reason: { kind: reason } } } } },
  data: { closing: { finalNode: { messageId } } } }]]) });
const render = (messageId, snap, tf = t) => { const out = TurnDuration({ messageId, useChat: (pick) => pick(snap), t: tf }); return out; };
// A chat with two replies builds one turn index and resolves each message.
const two = chat('m1', 0, 5000); two.nodes.set('tail2', { kind: 'turn-tail', location: { kind: 'turn', turn: { start: { time: 10000 }, end: { time: 12000, data: { reason: { kind: 'completed' } } } } }, data: { closing: { finalNode: { messageId: 'm2' } } } });
assert.equal(render('m1', two).p['data-turn-duration'], '5000');
assert.equal(render('m2', two).p['data-turn-duration'], '2000');
let out = render('m1', chat('m1', 1000, 66000));
assert.equal(out.p['data-turn-duration'], '65000');
assert.equal(out.p.className, 'cp-tdur');
assert.equal(out.c[0], 'Completed in 1 m 5 s', 'minutes and seconds');
out = render('m1', chat('m1', 0, 3661000));
assert.equal(out.c[0], 'Completed in 1 h 1 m 1 s', 'hours, minutes and seconds');
out = render('m1', chat('m1', 0, 5000));
assert.equal(out.c[0], 'Completed in 5 s', 'seconds only');
out = render('m1', chat('m1', 0, 100));
assert.equal(out.p['data-turn-duration'], '1000', 'at least one second, as dsh');
for (const reason of ['aborted', 'error', 'blocked', 'cancelled', 'stopped', '']) assert.equal(render('m1', chat('m1', 0, 5000, reason)), null, `${reason || 'missing'} reason: no duration`);
assert.equal(render('m1', chat('other', 0, 5000)), null, 'another message: nothing');
assert.equal(render('', chat('', 0, 5000)), null, 'no message id: nothing');
assert.equal(render('m1', { nodes: new Map() }), null, 'no turn tail: nothing');
assert.equal(render('m1', { nodes: new Map([['x', { kind: 'turn-tail', location: { kind: 'turn', turn: { start: {}, end: {} } }, data: { closing: { finalNode: { messageId: 'm1' } } } }]]) }), null, 'missing times: nothing');
// Localized units come from the language pack.
out = render('m1', chat('m1', 0, 125000), (k, v) => k === 'turnDuration.took' ? `${v.duration} oldu` : k === 'turnDuration.minutes' ? 'dk' : k === 'turnDuration.seconds' ? 'sn' : k);
assert.equal(out.c[0], '2 dk 5 sn oldu');
// The feature has its own switch and screenshot mapping in the client source.
assert.match(src, /const FEATURES = \[[^\]]*'turnDuration'/);
assert.match(src, /const SHOT_OF = \{[^}]*turnDuration: 'turnDuration'/);
assert.match(src, /feature\('turnDuration'/);
console.log('turn-duration client checks passed');
