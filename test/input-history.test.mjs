// inputHistory (↑/↓ in an empty composer): sentTexts (the pure list builder) and ComposerHistory's key
// handling against the real client.js — browsing, draft preservation, boundaries, the slash-menu guard and the
// feature teardown. The same scenario in a real dsh is test/browser-history.mjs.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map(); globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { visibilityState: 'visible', hasFocus: () => true, addEventListener() {}, removeEventListener() {} };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ on: true }) });
globalThis.Element = class Element {};
eval(src.replace('    function ComposerHistory({', '    globalThis.__ih = { sentTexts, ComposerHistory };\n    function ComposerHistory({'));
// A hook runtime that runs effects (like test/decision-dialog.test.mjs): refs persist by call order, an effect
// re-runs only when its deps change, and its cleanup is kept for the teardown check.
let hooks = []; let hi = 0; let pending = [];
const changed = (a, b) => a === undefined || b === undefined || a.length !== b.length || a.some((x, i) => !Object.is(x, b[i]));
const React = {
  createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F',
  useState: (v) => { const i = hi++; if (!(i in hooks)) hooks[i] = typeof v === 'function' ? v() : v; return [hooks[i], (x) => { hooks[i] = typeof x === 'function' ? x(hooks[i]) : x; }]; },
  useRef: (v) => { const i = hi++; return hooks[i] ??= { current: v }; },
  useEffect: (f, deps) => { const i = hi++; const old = hooks[i]; if (old === undefined || changed(old.deps, deps)) pending.push(() => { old?.off?.(); hooks[i] = { deps, off: f() }; }); },
  useLayoutEffect: (f, deps) => { const i = hi++; const old = hooks[i]; if (old === undefined || changed(old.deps, deps)) pending.push(() => { old?.off?.(); hooks[i] = { deps, off: f() }; }); },
  useSyncExternalStore: (_s, get) => get(),
};
const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Input: 'Input' } : {}));
const { sentTexts, ComposerHistory } = globalThis.__ih;
assert.ok(sentTexts && ComposerHistory, 'sentTexts and ComposerHistory are exported for the test');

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

// The key handling (the browser-history.mjs scenario against the real component): ↑/↓ browsing in an empty or
// recalled draft, the multi-line caret walk, the oldest/newest boundaries, a hand-typed draft left alone, the
// slash menu owning the arrows, and the teardown removing the listener.
{
  const nodes = new Map([
    ['u1', user('h1')],
    ['u2', user('h2')],
    ['u3', user('l1\n\nl2')],
  ]);
  const chatSnap = { order: ['u1', 'u2', 'u3'], nodes };
  let draft = ''; let caret = 0; let menuOpen = false;
  const setCalls = [];
  const seat = {
    added: null, removed: null,
    addEventListener(type, fn, capture) { this.added = { type, fn, capture }; },
    removeEventListener(type, fn, capture) { this.removed = { type, fn, capture }; },
    querySelector(sel) { return sel === '[data-trigger-menu]' && menuOpen ? {} : null; },
    closest(sel) { return sel === '[data-composer-seat]' ? this : null; },
  };
  class FakeInput extends Element {}
  const inputEl = new FakeInput();
  inputEl.isContentEditable = true;
  inputEl.closest = (sel) => (sel === '[data-composer-input]' ? inputEl : sel === '[data-composer-seat]' ? seat : null);
  const anchorEl = { closest: (sel) => (sel === '[data-composer-seat]' ? seat : null) };
  const inputActions = {
    captureInsertion: () => ({ start: caret, end: caret }),
    setDraft: (t) => { draft = t; setCalls.push(t); },
  };
  const useChat = (sel) => sel(chatSnap);
  const useInput = (sel) => sel({ draft });
  const renderH = () => {
    hi = 0; pending = [];
    const el = ComposerHistory({ useChat, useInput, inputActions });
    el.p.ref.current = anchorEl;
    for (const f of pending) f();
    return el;
  };
  const key = (keyName, extra = {}) => {
    let prevented = false; let stopped = false;
    const ev = { key: keyName, target: inputEl, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, isComposing: false, keyCode: 0,
      preventDefault() { prevented = true; }, stopPropagation() { stopped = true; }, ...extra };
    seat.added.fn(ev);
    return { prevented, stopped };
  };
  const press = (keyName, caretPos, extra) => { caret = caretPos; renderH(); const before = setCalls.length; const r = key(keyName, extra); return { ...r, sent: setCalls.slice(before) }; };

  renderH();
  assert.equal(seat.added?.type, 'keydown', 'the effect registers the keydown listener on the seat');
  assert.equal(seat.added?.capture, true, 'in the capture phase, before the editor');

  // ↑ from empty: the newest entry first; again with the caret at the end: the caret walks the entry (no recall);
  // with the caret on the first line: the previous entry; at the oldest it stays.
  let r = press('ArrowUp', 0);
  assert.deepEqual(r.sent, ['l1\n\nl2'], '↑ recalls the newest entry'); assert.equal(r.prevented, true);
  r = press('ArrowUp', draft.length);
  assert.deepEqual(r.sent, [], '↑ with the caret below the first line: the caret walks, no recall'); assert.equal(r.prevented, false);
  caret = 0; renderH(); r = key('ArrowUp');
  assert.deepEqual(setCalls.at(-1), 'h2', '↑ with the caret on the first line: the previous entry');
  r = press('ArrowUp', 0);
  assert.deepEqual(r.sent, ['h1'], '↑ again: the oldest entry');
  const countAtOldest = setCalls.length;
  r = press('ArrowUp', 0);
  assert.equal(setCalls.length, countAtOldest, '↑ at the oldest entry: stays (no new draft)'); assert.equal(r.prevented, true, 'but the key is still consumed');

  // ↓ walks back down and past the newest entry to the empty prompt.
  r = press('ArrowDown', 0); assert.deepEqual(r.sent, ['h2'], '↓: the next entry');
  r = press('ArrowDown', 0); assert.deepEqual(r.sent, ['l1\n\nl2'], '↓: the newest entry again');
  r = press('ArrowDown', draft.length); assert.deepEqual(r.sent, [''], '↓ past the newest: the empty prompt');
  r = press('ArrowDown', 0);
  assert.deepEqual(r.sent, [], '↓ again: not browsing any more, the key is left alone'); assert.equal(r.prevented, false);

  // A hand-typed draft is never replaced; editing a recalled entry ends the browsing (the draft no longer
  // equals the recalled text, so ↑/↓ are left to the editor again).
  draft = 'my draft'; caret = draft.length; renderH();
  r = key('ArrowUp');
  assert.equal(setCalls.at(-1), '', '↑ in a typed draft: left alone');
  assert.equal(r.prevented, false, 'not consumed');
  // Recall h2 first (from empty: ↑ recalls the multiline entry, then ↑ at its first line recalls h2), then
  // edit it by hand: browsing must end because the draft no longer equals the recalled text.
  draft = ''; caret = 0; renderH(); key('ArrowUp');
  assert.equal(setCalls.at(-1), 'l1\n\nl2', 'setup: the multiline entry recalled first');
  caret = 0; renderH(); key('ArrowUp');
  assert.equal(setCalls.at(-1), 'h2', 'setup: h2 recalled');
  draft = 'h2 edited'; caret = draft.length; renderH();
  const beforeEdit = setCalls.length;
  r = key('ArrowUp');
  assert.equal(setCalls.length, beforeEdit, 'edited recall: ↑ sends nothing new'); assert.equal(r.prevented, false, 'and is not consumed');
  r = key('ArrowDown');
  assert.equal(setCalls.length, beforeEdit, 'edited recall: ↓ sends nothing new'); assert.equal(r.prevented, false);

  // The slash/@ menu owns the arrows; modifiers and other targets are ignored.
  draft = ''; caret = 0; menuOpen = true; renderH();
  const beforeMenu = setCalls.length;
  r = key('ArrowUp');
  assert.equal(setCalls.length, beforeMenu, 'with the trigger menu open, the arrows are not ours');
  menuOpen = false; renderH();
  const beforeShift = setCalls.length;
  r = key('ArrowUp', { shiftKey: true });
  assert.equal(setCalls.length, beforeShift, 'Shift+↑ is not browsing');
  r = key('ArrowUp', { target: { closest: () => null } });
  assert.equal(setCalls.length, beforeShift, 'outside the composer input: ignored');

  // Teardown: the effect cleanup removes the very listener it added (the disposer the feature off-chain runs
  // when the switch turns the feature off); a remount registers it again and browsing works again.
  const entry = hooks.find((h) => h && typeof h === 'object' && 'off' in h);
  assert.ok(entry?.off, 'the effect registered a cleanup');
  entry.off();
  assert.equal(seat.removed?.type, 'keydown', 'teardown removes the keydown listener');
  assert.equal(seat.removed?.fn, seat.added.fn, 'the same handler that was added');
  assert.equal(seat.removed?.capture, true, 'in the capture phase');
  hooks = []; draft = ''; caret = 0; renderH();
  assert.equal(seat.added?.type, 'keydown', 'a remount registers the listener again');
  r = press('ArrowUp', 0);
  assert.deepEqual(r.sent, ['l1\n\nl2'], 'and browsing works again after the remount');
}

console.log('input-history checks passed');
