// The summary window (Furkan, 2026-11-27: "özet de kartlar gibi olsun ortada açılsın her proje için ayrı bir kart şeklinde
// görünsün"): client.js SummaryDialog, with a small hook runtime and a fake native <dialog>.
// - It is the Kararlar dialog's native modal <dialog> (showModal, DECIDE_ATTR and DECIDE_CSS: centered, blurred backdrop)
//   with SUMMARY_ATTR for its card grid: no second dialog system.
// - One card per project (1 to 8): the project name as the card title, its text as the card body; a listed project's name
//   is a link (`link`), another name is plain text.
// - Esc (the dialog's cancel event), the × button and a click on the backdrop close it (the pointer down and up on the
//   backdrop, not a text selection that ends outside); Chrome's close without cancel ends it too; its keys stay in it.
// - The focus goes to the title; the cleanup removes every listener and closes the dialog.
// - It has no timer and no page listener: StatusPanel decides when it opens (a click, or the answer to Get summary while
//   you do not type: test/assistant-todos-client.test.mjs).
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
const src = read('client.js');
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__sm = { SummaryDialog, DECIDE_CSS };\n    ${ANCHOR}`));

let hooks = []; let hi = 0; let pending = [];
const React = {
  createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F',
  useState: (v) => { const i = hi++; if (!(i in hooks)) hooks[i] = typeof v === 'function' ? v() : v; return [hooks[i], (x) => { hooks[i] = typeof x === 'function' ? x(hooks[i]) : x; }]; },
  useRef: (v) => { const i = hi++; return hooks[i] ??= { current: v }; },
  useSyncExternalStore: (_s, get) => get(),
  useLayoutEffect: (f, deps) => { const i = hi++; const old = hooks[i]; if (old === undefined || deps === undefined || deps.length !== old.deps.length) pending.push(() => { old?.off?.(); hooks[i] = { deps, off: f() }; }); },
  useEffect: () => {},
};
mod.factory((n) => (n === 'react' ? React : {}));
const { SummaryDialog, DECIDE_CSS } = globalThis.__sm;
const tr = JSON.parse(read('locales/tr.json'))['dsh-composer-plus'];
const t = (k) => { assert.equal(typeof tr[k], 'string', `tr has ${k}`); return tr[k]; };
const find = (n, pred) => { if (n === null || typeof n !== 'object') return []; if (Array.isArray(n)) return n.flatMap((c) => find(c, pred)); return [...(pred(n) ? [n] : []), ...(n.c ?? []).flat(Infinity).flatMap((c) => find(c, pred))]; };
const text = (n) => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(text).join(' ') : n?.c ? text(n.c) : '');

// The page: a timer or a page listener would let the window open by itself.
const timers = []; const realSetTimeout = globalThis.setTimeout; globalThis.setTimeout = (...a) => { timers.push(a); return realSetTimeout(...a); };
const docListeners = []; globalThis.document = { addEventListener: (...a) => docListeners.push(a), removeEventListener() {} };

const projects = Array.from({ length: 8 }, (_, i) => ({ project: `proje-${i + 1}`, text: `Proje ${i + 1}: iş bitti, sıradaki adım test.` }));
const summary = { at: new Date(2026, 10, 27, 9, 30).getTime(), projects };
let closed = 0; const linked = [];
const focused = []; const listeners = new Map();
const dialog = { open: false, modal: 0, closes: 0, showModal() { this.open = true; this.modal += 1; }, close() { this.open = false; this.closes += 1; },
  addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
  querySelector: (sel) => (sel === '[data-dc-focus]' ? { focus: () => focused.push('title') } : null) };
let tree;
const render = (props = {}) => {
  hi = 0; pending = [];
  tree = SummaryDialog({ sessionId: 's-a', summary, t, lang: 'tr', onClose: () => { closed += 1; }, link: (name) => (name === 'proje-2' ? () => linked.push(name) : undefined), ...props });
  tree.p.ref.current = dialog; const run = pending; pending = []; for (const f of run) f();
  return tree;
};

render();
assert.equal(tree.t, 'dialog');
assert.equal(dialog.open, true); assert.equal(dialog.modal, 1, 'a modal dialog (showModal): over the whole page, the rest inert');
assert.equal(tree.p['data-composer-plus-decide'], '', 'the Kararlar dialog\'s element and look');
assert.equal(tree.p['data-composer-plus-summary'], '', 'its own mark for the card grid');
assert.equal(text(find(tree, (n) => n.t === 'style')[0]), DECIDE_CSS, 'the Kararlar CSS: no second dialog style');
assert.match(DECIDE_CSS, /dialog\[data-composer-plus-decide\]::backdrop\{[^}]*backdrop-filter:blur\(\d+px\)/, 'the backdrop is blurred');
assert.match(DECIDE_CSS, /dialog\[data-composer-plus-summary\]\{width:min\(880px,calc\(100vw - 32px\)\)\}/, 'wider than a decision card');
assert.match(DECIDE_CSS, /\[data-composer-plus-summary\] \.cp-sm-cards\{display:grid;/, 'the cards in a grid');
assert.doesNotMatch(DECIDE_CSS, /dialog\[data-composer-plus-summary\][^{]*\{[^}]*position:fixed/, 'centered by the top layer (no fixed place)');
assert.equal(tree.p['aria-modal'], 'true');
const title = find(tree, (n) => n.p?.id === tree.p['aria-labelledby'])[0];
assert.equal(text(title), 'Özet · 09:30', 'aria-labelledby names the title, with the time');
assert.deepEqual(focused, ['title'], 'the focus goes to the title');

// One card per project: the name as its title, the text as its body.
const cards = find(tree, (n) => n.p?.className === 'cp-sm-card');
assert.equal(cards.length, 8, '8 projects, 8 cards');
assert.deepEqual(cards.map((c) => [text(find(c, (n) => n.t === 'h3')[0]).trim(), text(find(c, (n) => n.t === 'p')[0])]), projects.map((p) => [p.project, p.text]));
assert.equal(find(tree, (n) => n.t === 'ul')[0].p.role, 'list');
// A listed project is a link; the others are plain text.
const links = find(tree, (n) => n.t === 'button' && n.p.className === 'cp-sm-link');
assert.deepEqual(links.map(text), ['proje-2'], 'only a listed project is a link'); links[0].p.onClick(); assert.deepEqual(linked, ['proje-2']);
// Waiting for a newer summary: one line says it.
assert.equal(find(render({ waiting: true }), (n) => text(n) === t('status.summaryWaiting') && n.t === 'p').length, 1, 'the wait line');
render();

// Close: ×, Esc (cancel), Chrome's close without cancel, the backdrop.
const x = find(tree, (n) => n.t === 'button' && n.p.className === 'cp-dc-x')[0];
assert.equal(x.p['aria-label'], 'Kapat'); x.p.onClick(); assert.equal(closed, 1, '× closes it');
let prevented = false; listeners.get('cancel')({ preventDefault: () => { prevented = true; } }); assert.equal(closed, 2, 'Esc closes it'); assert.ok(prevented, 'the panel closes it (not the browser alone)');
dialog.open = false; listeners.get('close')(); assert.equal(closed, 3, 'a close without cancel ends it'); dialog.open = true;
listeners.get('close')(); assert.equal(closed, 3, 'a close event while it is still open does nothing');
const key = { stopped: false, stopPropagation() { this.stopped = true; } }; listeners.get('keydown')(key); assert.ok(key.stopped, 'its keys stay in it');
tree.p.onPointerDown({ target: dialog }); tree.p.onClick({ target: dialog }); assert.equal(closed, 4, 'a click on the backdrop closes it');
tree.p.onPointerDown({ target: {} }); tree.p.onClick({ target: dialog }); assert.equal(closed, 4, 'a text selection that ends on the backdrop does not');
tree.p.onPointerDown({ target: dialog }); tree.p.onClick({ target: {} }); assert.equal(closed, 4, 'a click in a card does not');

// The cleanup (the panel closes it, the feature goes off): no listener stays, the dialog closes.
const off = hooks.find((h) => typeof h?.off === 'function').off; off();
assert.equal(listeners.size, 0, 'no listener stays'); assert.equal(dialog.open, false, 'the dialog closes');
assert.deepEqual([timers.length, docListeners.length], [0, 0], 'no timer and no page listener: nothing opens it by itself');
globalThis.setTimeout = realSetTimeout;
console.log('summary-dialog: ok');
