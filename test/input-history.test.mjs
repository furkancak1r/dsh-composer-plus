// Input history (↑/↓ in an empty composer): sentTexts, the pure list builder behind ComposerHistory. The key
// handling itself is covered by the real-app check test/browser-history.mjs; this pins the list rules in a unit test.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map(); globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { visibilityState: 'visible', hasFocus: () => true, addEventListener() {}, removeEventListener() {} };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ on: true }) });
eval(src.replace('    function ComposerHistory({', '    globalThis.__ih = { sentTexts };\n    function ComposerHistory({'));
const React = { createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F', useState: (v) => [v, () => {}], useRef: (v) => ({ current: v }), useEffect() {}, useSyncExternalStore: (s, g) => g() };
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Input: 'Input' } : {}));
const { sentTexts } = globalThis.__ih;
assert.ok(sentTexts, 'sentTexts is exported for the test');

const text = (t) => [{ type: 'text', text: t }];
const user = (t, extra = {}) => ({ kind: 'user', data: { content: text(t), source: { kind: 'user' }, ...extra } });

// Order, kinds and sources: user and steering in order; other kinds and non-human sources stay out.
{
  const nodes = new Map([
    ['a', user('first')],
    ['b', { kind: 'assistant', data: { content: text('answer'), source: { kind: 'user' } } }],
    ['c', { kind: 'steering', data: { content: text('steered'), source: { kind: 'user' } } }],
    ['d', user('second')],
    ['e', { kind: 'user', data: { content: text('from parent'), source: { kind: 'parent-agent' } } }],
    ['f', { kind: 'user', data: { content: text('scheduled'), source: { kind: 'schedule' } } }],
    ['g', { kind: 'system', data: { content: text('sys'), source: { kind: 'user' } } }],
  ]);
  assert.deepEqual(sentTexts(['a', 'b', 'c', 'd', 'e', 'f', 'g'], nodes), ['first', 'steered', 'second'], 'only human user/steering messages, in order');
  assert.deepEqual(sentTexts(['d', 'a'], nodes), ['second', 'first'], 'the given order, not the map order');
}

// Text assembly: text blocks joined, trimmed; other blocks and empty results dropped.
{
  const nodes = new Map([
    ['a', { kind: 'user', data: { content: [{ type: 'text', text: '  hello ' }, { type: 'image', source: 'x' }, { type: 'text', text: 'world  ' }, { type: 'text', text: 42 }], source: { kind: 'user' } } }],
    ['b', user('   ')],
    ['c', { kind: 'user', data: { content: 'not-an-array', source: { kind: 'user' } } }],
    ['d', { kind: 'user', data: { source: { kind: 'user' } } }],
  ]);
  assert.deepEqual(sentTexts(['a', 'b', 'c', 'd'], nodes), ['hello world'], 'joined and trimmed; empty and unreadable entries dropped');
}

// No source at all still counts (only a present non-user source is skipped); a missing node is skipped.
{
  const nodes = new Map([
    ['a', { kind: 'user', data: { content: text('no source') } }],
    ['b', { kind: 'user', data: { content: text('empty source'), source: {} } }],
  ]);
  assert.deepEqual(sentTexts(['a', 'missing', 'b'], nodes), ['no source'], 'undefined source kept, empty source object skipped, missing node skipped');
}

// Consecutive duplicates collapse; a repeated text after another entry stays.
{
  const nodes = new Map([
    ['a', user('same')], ['b', user('same')], ['c', user('other')], ['d', user('same')],
  ]);
  assert.deepEqual(sentTexts(['a', 'b', 'c', 'd'], nodes), ['same', 'other', 'same'], 'only adjacent duplicates collapse');
  assert.deepEqual(sentTexts([], nodes), [], 'empty order: empty history');
}

console.log('input-history checks passed');
