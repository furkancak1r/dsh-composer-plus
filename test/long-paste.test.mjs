// Runs the real client.js "Long paste as file" (longPaste, issue #10) with a fake React/DOM. A plain-text paste of more
// than 5,000 characters in a chat's composer does not go into the draft: it becomes one .txt file draft through dsh's own
// createDrafts + addAttachments, and the paste event stops before dsh's editor. Short pastes, pastes with files, subagent
// chats, a denied upload, a busy composer or a dsh without file drafts keep the normal paste (with a note for a long one).
// Off by default; switching it off removes its composer slot. The real dsh run is test/browser-long-paste.mjs.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } }; eval(src);
globalThis.Element = class {};
let listener = null;
const seat = { addEventListener: (t, f, c) => { assert.equal(t, 'paste'); assert.equal(c, true, 'capture: before dsh\'s editor'); listener = f; }, removeEventListener: (t, f) => { if (f === listener) listener = null; } };
const input = Object.assign(new Element(), { isContentEditable: true, closest: (q) => (q === '[data-composer-input]' ? input : seat) });
const anchorEl = { closest: () => seat };
let effects = [];
const React = { useRef: (v) => ({ current: v === null ? anchorEl : v }), useEffect: (f) => effects.push(f), createElement: (t, p) => ({ t, p }) };
const plugin = mod.factory((n) => (n === 'react' ? React : {}));

const boot = () => {
  const live = new Map(); let next = 0; let settings;
  plugin.apply({ effect: (f) => { f(); }, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
    sessions: { scope: (id) => ({ id, get: (n) => (n === 'conversation' ? conversation : undefined) }) },
    slots: { inject: (n, f) => f(), register: (o, C) => { const key = next++; live.set(key, [o, C]); if (o.id === 'composer-plus') settings = o; return () => live.delete(key); } } });
  return { find: (id) => [...live.values()].find(([o]) => o.id === id), settings };
};
let created; let added; let released; let notes; let addResult; let createThrows;
const conversation = {
  createDrafts: (sessionId, files, uploadImages) => { if (createThrows) throw new Error('boom'); created.push({ sessionId, files, uploadImages }); return files.map((file, i) => ({ id: `d${i}`, kind: 'file', file })); },
  releaseDraftAttachments: (list) => released.push(list.map((d) => d.id)),
  input: { for: () => ({ notify: (level, text) => notes.push([level, text]) }) },
};

// Off by default: no slot until the switch is on.
assert.equal(boot().find('composer-long-paste'), undefined, 'off by default');
const list = (name) => [...src.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
assert.ok(list('FEATURES').includes('longPaste') && list('OFF_BY_DEFAULT').includes('longPaste'), 'its own switch, off by default');

mem.set('dsh-composer-plus.features', '{"longPaste":true}');
const app = boot();
const reg = app.find('composer-long-paste');
assert.ok(reg, 'switched on: a composer slot');
const [opt, C] = reg;
assert.equal(opt.name, 'conversation.input.right');
const extra = opt.inject('s1');
const mount = (props = {}) => {
  effects = [];
  C({ sessionId: 's1', ...extra, useSession: (f) => f({ subagent: null }), useInput: (f) => f({ draft: props.draft ?? '' }), useAccess: () => true, inputActions: { addAttachments: (ids) => { added.push(ids); return addResult; } }, t: (k) => k, ...props });
  return effects[0]();
};
const clip = (text, files = []) => ({ getData: (type) => (type === 'text/plain' ? text : ''), items: [...files.map(() => ({ kind: 'file' })), { kind: 'string' }] });
const paste = (text, o = {}) => {
  created = []; added = []; released = []; notes = [];
  const e = { target: input, clipboardData: clip(text, o.files), defaultPrevented: false, prevented: 0, stopped: 0, preventDefault() { this.prevented++; }, stopPropagation() { this.stopped++; }, ...o.event };
  listener(e); return e;
};
const LONG = 'x'.repeat(4990) + '\nlast line'; // 5,000 characters
assert.equal(LONG.length, 5000);

addResult = true; createThrows = false;
let off = mount();
// More than 5,000 characters: one .txt file draft, the editor does not get the text.
let e = paste(`${LONG}!`);
assert.equal(e.prevented, 1, 'a long paste does not reach the draft');
assert.equal(e.stopped, 1, 'dsh\'s editor does not paste it too');
assert.equal(created.length, 1); assert.equal(created[0].sessionId, 's1'); assert.equal(created[0].files.length, 1);
const file = created[0].files[0];
assert.match(file.name, /^pasted-text-\d{8}-\d{6}-\d{3}\.txt$/, 'a readable .txt name');
assert.match(file.type, /^text\/plain/);
assert.equal(await file.text(), `${LONG}!`, 'the file holds the pasted text, unchanged');
assert.deepEqual(added, [['d0']], 'the draft gets the file');
assert.deepEqual(notes, [], 'no note when the file is attached');
// Up to 5,000 characters, or a paste with a file (dsh attaches the file itself): the normal paste.
for (const [what, text, o] of [['5,000 characters', LONG], ['short', 'npm test'], ['empty', ''], ['with a file', `${LONG}!`, { files: ['img'] }]]) {
  e = paste(text, o); assert.equal(e.prevented, 0, what); assert.deepEqual(created, [], what); assert.deepEqual(notes, [], what);
}
// Not in this composer, or already handled.
e = paste(`${LONG}!`, { event: { target: Object.assign(new Element(), { closest: () => null }) } }); assert.equal(e.prevented, 0, 'outside the composer');
const otherSeat = {}; const other = Object.assign(new Element(), { isContentEditable: true, closest: (q) => (q === '[data-composer-input]' ? other : otherSeat) });
e = paste(`${LONG}!`, { event: { target: other } }); assert.equal(e.prevented, 0, 'the composer of another seat'); assert.deepEqual(created, []);
// A read-only composer (dsh resolves, sends or locks it): nothing, as with dsh's own paste.
input.isContentEditable = false; e = paste(`${LONG}!`); assert.equal(e.prevented, 0, 'read-only composer'); assert.deepEqual(created, []); assert.deepEqual(notes, []); input.isContentEditable = true;
e = paste(`${LONG}!`, { event: { defaultPrevented: true } }); assert.equal(e.prevented, 0, 'already handled'); assert.deepEqual(created, []);
// The file cannot be attached: the normal paste, with a note, and no draft is left behind.
addResult = false; e = paste(`${LONG}!`);
assert.equal(e.prevented, 0, 'busy composer: left to dsh'); assert.deepEqual(released, [['d0']], 'the refused draft is released'); assert.deepEqual(notes, [], 'no "pasted as text" note: dsh drops a paste while it is busy');
addResult = true; createThrows = true; e = paste(`${LONG}!`);
assert.equal(e.prevented, 0, 'createDrafts fails: normal paste'); assert.deepEqual(notes, [['info', 'longPaste.fallback']]);
createThrows = false; off();
assert.equal(listener, null, 'cleanup removes the listener');
// A draft that starts with `/` (a command or `/plan`): the text stays the command's text.
for (const draft of ['/plan ', '  /plan ', '\n/goal ']) {
  off = mount({ draft });
  e = paste(`${LONG}!`); assert.equal(e.prevented, 0, `command draft ${JSON.stringify(draft)}`); assert.deepEqual(created, []); assert.deepEqual(notes, []); off();
}
// A dsh that gives no draft back: the paste stays with dsh, nothing is swallowed.
off = mount({ conversation: { ...conversation, createDrafts: () => [] } });
e = paste(`${LONG}!`); assert.equal(e.prevented, 0, 'no draft back'); assert.deepEqual(added, []); off();
// A subagent chat (dsh refuses generic files there) and a page without the upload right: the normal paste.
off = mount({ useSession: (f) => f({ subagent: { address: { mode: 'continuable' } } }) });
e = paste(`${LONG}!`); assert.equal(e.prevented, 0, 'subagent chat'); assert.deepEqual(created, []); assert.deepEqual(notes, [['info', 'longPaste.fallback']]); off();
off = mount({ useAccess: (action) => action !== 'fileUploads/upload' });
e = paste(`${LONG}!`); assert.equal(e.prevented, 0, 'no upload right'); assert.deepEqual(created, []); off();
// A dsh without file drafts (no conversation service): the normal paste.
off = mount({ conversation: undefined });
e = paste(`${LONG}!`); assert.equal(e.prevented, 0, 'no createDrafts'); off();

// The switch off removes the slot.
app.settings.inject().setFeature('longPaste', false);
assert.equal(app.find('composer-long-paste'), undefined, 'switched off: the slot goes');
console.log('long-paste ok');
