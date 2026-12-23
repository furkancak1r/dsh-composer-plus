// Quote in reply (client): the real client.js with fake React, a fake DOM selection and fake dsh services.
// - quoteText: `> ` lines (an empty line as `>`); an empty line before and after it, as the text around the caret needs;
//   at the end of the draft one more line break (the real dsh drops one when you type there); CRLF and NBSP; at most QUOTE_MAX characters (cut with …, by code point); blank → ''.
// - quoteTarget: only a selection whose two ends are in one message node of this chat's body counts: an answer (dsh 0.2.0,
//   0.2.1) or dsh's own quote source (0.2.2+: your message too); not two messages, another chat, a tool row, a collapsed
//   or blank selection. A Damon reply card of the feed over the chat counts too (Furkan, 2026-12-23: "kart yapısında
//   çalışmıyor"): one card, also when a triple click ends in the next block; not two cards, not the canvas's side panel.
// - QuoteReply with `menu` (Quote in reply): floating selection button and whole-message actions. A right-click on the selected text opens dsh's Menu at
//   the pointer with Copy and Quote (in this order, from the language packs), also at once where a drag ended (past the
//   last selected letter: its text position is in the selection); a link, a part with its own menu, a click
//   beside the selected text (also in the same message) or no selection keeps the browser's menu. Quote inserts at the caret (dsh's insertQuote
//   when it has one, else `> ` lines through insertText with the captured span), clears the selection, focuses the
//   composer; a refused insert shows the notice. Copy selects the text again and runs the copy command.
//   The closed Menu stays mounted beside the floating button: a Menu that mounts open has no anchor on dsh 0.3.0.
// - The labels in 13 languages: tr Kopyala / Alıntıla, en Copy / Quote, zh 复制 / 引用, the others not empty.
// - The feature through plugin.apply: on by default, `conversation.input.right` slot and the empty entry over dsh's
//   "Quote text" button; switched off, both go.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const listeners = { doc: new Map(), win: new Map() };
const on = (m) => (type, fn) => { if (!m.has(type)) m.set(type, new Set()); m.get(type).add(fn); };
const off = (m) => (type, fn) => { m.get(type)?.delete(fn); };
let selection = null; let removed = 0; const added = [];
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, innerWidth: 1280,
  getSelection: () => (selection === null ? null : { ...selection, removeAllRanges: () => { removed += 1; selection = null; }, addRange: (r) => { added.push(r); } }),
  addEventListener: on(listeners.win), removeEventListener: off(listeners.win) };
globalThis.document = { body: { id: 'body' }, addEventListener: on(listeners.doc), removeEventListener: off(listeners.doc), querySelector: () => null };
const ANCHOR = '/** Feature switches, in Settings order.';
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__q = { createRollback, createRollbackCheck, quoteText, quoteTarget, QuoteReply, QUOTE_MAX, QUOTE_SOURCE, QUOTE_CARD, QUOTE_SKIP, quoteSelectionText, primitives };\n    ${ANCHOR}`));
let cur;
const React = { Fragment: 'F', createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  useState: (v) => { const i = cur.si++; const s = cur.state; if (!(i in s)) s[i] = v; return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }]; },
  useRef: (v) => { const i = cur.ri++; if (!(i in cur.refs)) cur.refs[i] = { current: v }; return cur.refs[i]; },
  useCallback: (f) => { const i = cur.ci++; if (!(i in cur.cbs)) cur.cbs[i] = f; return cur.cbs[i]; },
  useSyncExternalStore: (sub, get) => get(),
  useEffect: (f, deps) => {
    const i = cur.ei++; const old = cur.deps[i];
    if (old !== undefined && deps !== undefined && deps.length === old.length && deps.every((d, k) => Object.is(d, old[k]))) return;
    cur.cleanups[i]?.(); cur.deps[i] = deps ?? []; cur.cleanups[i] = f();
  } };
const plugin = mod.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (el, host) => ({ portal: el, host }) } : { Button: 'Button', Menu: 'Menu' }));
const { quoteText, quoteTarget, QuoteReply, QUOTE_MAX, QUOTE_SOURCE, QUOTE_CARD, QUOTE_SKIP, quoteSelectionText, primitives } = globalThis.__q;

// --- quoteText ---
assert.equal(quoteText('Use pnpm.'), '> Use pnpm.\n\n\n', 'at the end of the draft: three line breaks');
assert.equal(quoteText('  a\r\n\r\nb\u00a0c  ', '', 'z'), '> a\n>\n> b c\n\n', 'CRLF, an empty line, NBSP, trim');
assert.equal(quoteText('x', 'My note', 'z'), '\n\n> x\n\n', 'after text on the same line: an empty line first');
assert.equal(quoteText('x', 'My note\n', 'z'), '\n> x\n\n', 'after a line break: one more');
assert.equal(quoteText('x', 'My note\n\n', 'z'), '> x\n\n', 'after an empty line: nothing first');
assert.equal(quoteText('   \n '), '', 'blank: nothing');
const long = quoteText('😀'.repeat(QUOTE_MAX + 5));
assert.equal([...long.slice(2, -3)].length, QUOTE_MAX, 'cut to QUOTE_MAX code points'); assert.ok(long.endsWith('…\n\n\n'));
assert.equal(quoteText('x', 'a', '\nb'), '\n\n> x\n', 'before a line break: one more');
assert.equal(quoteText('x', 'a', '\n\nb'), '\n\n> x', 'before an empty line: nothing more');
assert.equal(quoteText('a'.repeat(QUOTE_MAX), '', 'z'), `> ${'a'.repeat(QUOTE_MAX)}\n\n`, 'QUOTE_MAX itself is not cut');

// --- quoteSelectionText: dsh's left-out parts are hidden while the browser reads the text, then put back exactly ---
{
  const attr = (style) => { const a = { style }; return { getAttribute: () => a.style, setAttribute: (_k, v) => { a.style = v; }, removeAttribute: () => { a.style = null; }, get value() { return a.style; } }; };
  const label = attr(null); const math = attr('color: red');
  let skipSel; const target = { querySelectorAll: (q) => { skipSel = q; return [label, math]; } };
  const read = { toString: () => [label, math].map((e) => (/display:none!important$/.test(e.value ?? '') ? 'hidden' : 'shown')).join(' ') };
  assert.equal(quoteSelectionText(read, target), 'hidden hidden', 'both parts are hidden while the text is read');
  assert.equal(skipSel, QUOTE_SKIP);
  assert.equal(label.value, null, 'no style attribute before: none after'); assert.equal(math.value, 'color: red', 'its own style back');
  for (const part of ['[data-text-interaction-exclude]', '.katex-mathml', '[hidden]', '.sr-only', ':not(code) > button']) assert.ok(QUOTE_SKIP.includes(part), part);
  const boom = { toString: () => { throw Error('x'); } };
  assert.throws(() => quoteSelectionText(boom, target)); assert.equal(label.value, null, 'put back after a failure too');
}

// --- A fake DOM: messages in chat bodies ---
const node = (attrs, parent = null) => {
  const n = { nodeType: 1, attrs, parentElement: parent, getAttribute: (k) => attrs[k] ?? null };
  n.closest = (sel) => { for (let x = n; x !== null; x = x.parentElement) if (matches(x, sel)) return x; return null; };
  n.contains = (o) => { for (let x = o; x != null; x = x.parentElement) if (x === n) return true; return false; };
  return n;
};
// An answer (`answer`: the answer node of dsh 0.2.0/0.2.1) or dsh 0.2.2's quote source (`source`: your message too).
// A reply card (`card`) is a quote source of its own and no chat row.
const matches = (x, sel) => (sel === '[data-chat-node-key], [data-chat-anchor-key]' ? !!x.dataset && x.attrs.card !== true : sel === QUOTE_CARD ? x.attrs.card === true : sel === QUOTE_SOURCE ? x.attrs.answer === true || x.attrs.source === true || x.attrs.card === true : sel === '[data-conversation-session]' ? x.attrs['data-conversation-session'] !== undefined : false);
const text = (parent) => ({ nodeType: 3, parentElement: parent });
const body = node({ 'data-conversation-session': 'S' });
const answer1 = node({ answer: true }, node({}, body));
const answer2 = node({ answer: true }, node({}, body));
const user = node({ source: true }, body);
const tool = node({}, body);
const other = node({ answer: true }, node({ 'data-conversation-session': 'T' }));
const sel = (a, f, str = 'Use pnpm.', more = {}) => ({ rangeCount: 1, isCollapsed: false, anchorNode: a, focusNode: f, toString: () => str,
  // The selected text has two line boxes: 400..640 × 210..230 and 380..520 × 230..250.
  getRangeAt: () => ({ endContainer: f, getBoundingClientRect: () => ({ left: 500, right: 600, top: 300, bottom: 320 }), getClientRects: () => [{ left: 400, right: 640, top: 210, bottom: 230 }, { left: 380, right: 520, top: 230, bottom: 250 }],
    isPointInRange: (node) => node === 'in', cloneRange() { return this; } }), ...more });

// --- quoteTarget ---
assert.equal(quoteTarget(sel(text(answer1), text(answer1)), 'S'), answer1, 'one answer of this chat');
assert.equal(quoteTarget(sel(answer1, text(answer1)), 'S'), answer1, 'an element end counts too');
assert.equal(quoteTarget(sel(text(answer1), text(answer2)), 'S'), null, 'two answers');
assert.equal(quoteTarget(sel(text(user), text(user)), 'S'), user, 'your message (dsh 0.2.2+ quote source)');
assert.equal(quoteTarget(sel(text(tool), text(tool)), 'S'), null, 'a tool row');
assert.equal(quoteTarget(sel(text(answer1), text(user)), 'S'), null, 'from an answer into a user message');
assert.equal(quoteTarget(sel(text(other), text(other)), 'S'), null, 'another chat');
assert.equal(quoteTarget(sel(text(answer1), text(answer1), '  \n'), 'S'), null, 'blank');
assert.equal(quoteTarget(sel(text(answer1), text(answer1), 'x', { isCollapsed: true }), 'S'), null, 'collapsed');
assert.equal(quoteTarget(sel(text(answer1), text(answer1), 'x', { rangeCount: 0 }), 'S'), null, 'no range');
assert.equal(quoteTarget(null, 'S'), null);
// Damon reply cards.
const cardNode = (reply, parent = body) => Object.assign(node({ card: true }, node({}, parent)), { dataset: { reply }, isConnected: true, childNodes: ['top', 'title', 'body'], lastChild: { lastChild: { data: 'body' } } });
const card1 = cardNode('2'); const card2 = cardNode('5'); const feed = node({}, body);
/** A selection from `a` to `f` whose range starts in `from`. `rest`: the text nodes after card1: [text, how it is hidden,
 * how many of its letters are in the range]. The range ends in the first one with a number; the nodes after it are outside. */
globalThis.getComputedStyle = (el) => ({ userSelect: el.hide === 'select' ? 'none' : 'auto' });
const span = (a, f, from, ...rest) => { const base = sel(a, f);
  const nodes = rest.map(([data, hide]) => ({ data, parentElement: { hide, checkVisibility: (o) => { assert.equal(o.visibilityProperty, true); return hide !== 'css'; } } }));
  const end = rest.findIndex((r) => r[2] !== undefined);
  return { ...base, getRangeAt: () => {
    document.createTreeWalker = (root, what) => { assert.equal(root, document.body); assert.equal(what, 4, 'text nodes'); let i = 0;
      return { set currentNode(n) { assert.equal(n, card1.lastChild.lastChild, 'from the end of the card'); }, nextNode: () => nodes[i++] ?? null }; };
    return { ...base.getRangeAt(0), startContainer: from, ...(end < 0 ? {} : { endContainer: nodes[end], endOffset: rest[end][2] }), comparePoint: (n) => (end >= 0 && nodes.indexOf(n) > end ? 1 : 0) }; } }; };
{
  assert.ok(QUOTE_SOURCE.endsWith(`, ${QUOTE_CARD}`), 'a card is a quote source');
  assert.equal(QUOTE_CARD, `[${/const REPLY_FEED_ATTR = '([^']+)'/.exec(src)[1]}] article.cp-rc`, 'only a card of the feed: the message box is hidden while the canvas is open');
  assert.equal(quoteTarget(sel(text(card1), text(card1)), 'S'), card1, 'one reply card');
  assert.equal(quoteTarget(sel(text(cardNode('2', node({ 'data-conversation-session': 'T' })))), 'S'), null, 'a card of another chat');
  const c1 = text(card1);
  assert.equal(quoteTarget(span(c1, text(card2), c1, ['Next', undefined, 0], ['More']), 'S'), card1, 'a triple click on the last paragraph ends at the start of the next card');
  assert.equal(quoteTarget(span(c1, feed, c1, [' \n']), 'S'), card1, 'and below the newest card');
  assert.equal(quoteTarget(span(c1, feed, c1, ['.cp-st{color:red}', 'css'], ['New tab', 'select'], ['Status', undefined, 0]), 'S'), card1, 'a <style>, a hidden panel and text that nobody can select are no selected text');
  assert.equal(quoteTarget(span(c1, feed, c1, ['.cp-st{color:red}', 'css'], ['Status', undefined, 2]), 'S'), null, 'two letters of the status panel count');
  assert.equal(quoteTarget(span(feed, c1, c1), 'S'), card1, 'a selection that goes backward: the start of its range counts');
  assert.equal(quoteTarget(span(card1, feed, card1), 'S'), card1, 'the card element as the start');
  assert.equal(quoteTarget(span(c1, text(card2), c1, ['Next']), 'S'), null, 'two cards');
  assert.equal(quoteTarget(span(feed, c1, feed), 'S'), null, 'from above the card');
}

// --- QuoteReply (Quote in reply: the right-click menu) ---
const mount = (C, props) => {
  const inst = { state: [], refs: [], cbs: [], cleanups: [], deps: [] };
  const render = (more = {}) => { Object.assign(props, more); cur = inst; inst.si = 0; inst.ri = 0; inst.ci = 0; inst.ei = 0; return C(props); };
  return { render, unmount: () => { for (const c of inst.cleanups) c?.(); } };
};
const fire = (m, type, e = {}) => { for (const fn of [...(m.get(type) ?? [])]) fn(e); };
const t = (k) => k;
/** A right-click on `on` (a node; `closest` for the link rule) at x, y; returns whether the menu took it. */
const rightClick = (on, x = 410, y = 220, more = {}) => { let prevented = false; fire(listeners.doc, 'contextmenu', { target: on, clientX: x, clientY: y, preventDefault: () => { prevented = true; }, ...more }); return prevented; };
{
  let draft = 'First line'; const span = { start: 10, end: 10, draftRev: 3 }; const inserts = []; let accept = true; const notes = []; let focused = 0;
  const inputActions = { captureInsertion: () => span, insertText: (text, s) => { inserts.push([text, s]); return accept; } };
  const props = { sessionId: 'S', menu: true, useInput: (f) => f({ draft }), inputActions, focusComposer: () => { focused += 1; }, notify: (level, text) => notes.push([level, text]), t };
  // The Menu is portaled under <body> (dsh 0.2.2-rc.2 places it at anchorPoint with position: fixed).
  const m = mount(QuoteReply, props);
  const v = { render: (more) => { const r = m.render(more).c[1]; assert.equal(r?.host, document.body, 'the menu is under <body>');
    assert.equal(r.portal.p.style.position, 'fixed', 'in a fixed box: out of the page flow'); return r.portal.c[0]; }, unmount: m.unmount };
  let out = v.render();
  assert.equal(out.t, 'Menu', "dsh's Menu"); assert.equal(out.p.open, false, 'closed until a right-click'); assert.equal(out.p.anchorPoint, undefined);
  assert.equal(listeners.doc.get('selectionchange')?.size ?? 0, 1, 'track selections while the menu is enabled');
  assert.equal(listeners.doc.get('contextmenu').size, 1);
  // The labels: Copy next to Quote, from the language pack (t gives the key here; the packs give the words, below).
  assert.deepEqual(out.p.items.map((i) => [i.id, i.label]), [['copy', 'computers.edit.copy'], ['quote', 'quote.button']]);
  // The selection rule: a right-click on the selected text of one message of this chat opens the menu at the pointer.
  selection = sel(text(answer1), text(answer1), 'Use pnpm, not npm.');
  assert.equal(rightClick(answer1), true, 'a selection in an answer: our menu, not the browser menu');
  out = v.render(); assert.equal(out.p.open, true); assert.deepEqual(out.p.getAnchorRect(), { left: 410, right: 410, top: 220, bottom: 220 });
  assert.deepEqual(out.p.anchorPoint, { x: 410, y: 220 }, 'dsh 0.2.2-rc.2 and later: the pointer as anchorPoint (its Menu has no getAnchorRect)');
  // Quote: the quote at the caret through insertText (older dsh: no insertQuote), the selection goes, the composer gets the focus.
  out.p.onSelect('quote');
  assert.deepEqual(inserts, [['\n\n> Use pnpm, not npm.\n\n\n', span]]);
  assert.equal(removed, 1); assert.equal(focused, 1); assert.equal(v.render().p.open, false, 'the menu closes');
  // A refused insert: the notice.
  accept = false; selection = sel(text(answer1), text(answer1), 'Again'); rightClick(answer1); v.render().p.onSelect('quote');
  assert.deepEqual(notes, [['info', 'quote.changed']]); assert.equal(focused, 1, 'no focus move after a refused insert');
  accept = true;
  // dsh 0.2.2 and later: dsh's own quote (insertQuote), the text trimmed and cut to QUOTE_MAX.
  const quotes = []; inputActions.insertQuote = (q) => { quotes.push(q); return true; };
  selection = sel(text(user), text(user), '  my words \n'); assert.equal(rightClick(user), true, 'your own message (data-text-interaction-source) counts');
  v.render().p.onSelect('quote'); assert.deepEqual(quotes, ['my words']); assert.equal(inserts.length, 2, 'no > text (the refused one above is the second)');
  selection = sel(text(answer1), text(answer1), 'a'.repeat(QUOTE_MAX + 9)); rightClick(answer1); v.render().p.onSelect('quote');
  assert.equal([...quotes.at(-1)].length, QUOTE_MAX); assert.ok(quotes.at(-1).endsWith('…'));
  delete inputActions.insertQuote;
  // Copy: the same text again selected, the browser's copy command; no copy command → dsh's writeClipboard with the text.
  const commands = []; let copyWorks = true; document.execCommand = (c) => { commands.push(c); return copyWorks; };
  const clip = []; primitives.writeClipboard = (x) => { clip.push(x); };
  selection = sel(text(answer1), text(answer1), 'Copy me'); rightClick(answer1);
  v.render().p.onSelect('copy');
  assert.deepEqual(commands, ['copy']); assert.deepEqual(added.length, 1, 'the range again selected before copy'); assert.deepEqual(clip, []);
  assert.equal(v.render().p.open, false); assert.equal(inserts.length, 2, 'Copy quotes nothing');
  copyWorks = false; selection = sel(text(answer1), text(answer1), 'Copy me'); rightClick(answer1); v.render().p.onSelect('copy');
  assert.deepEqual(clip, ['Copy me'], 'writeClipboard when the copy command fails');
  // The browser menu stays: no selection, a selection elsewhere, a click outside the selected message, a link, a part
  // that drew its own menu, another chat, a selection over two messages.
  selection = null; assert.equal(rightClick(answer1), false, 'no selection');
  // Only a left-out part selected (a code block's language label): nothing to quote, the browser's menu.
  { const label = { getAttribute: () => null, setAttribute: (_k, v) => { label.hidden = v.includes('display:none'); }, removeAttribute: () => { label.hidden = false; }, hidden: false };
    answer1.querySelectorAll = () => [label];
    selection = sel(text(answer1), text(answer1), 'js', { toString: () => (label.hidden ? '' : 'js') });
    assert.equal(rightClick(answer1), false, 'only the code label: no menu of ours'); assert.equal(label.hidden, false, 'the label shows again');
    delete answer1.querySelectorAll; }
  selection = sel(text(answer1), text(answer1), 'x'); assert.equal(rightClick(answer2), false, 'a click outside the selected message');
  assert.equal(rightClick(answer1, 700, 220), false, 'a click in the same message, beside the selected text');
  assert.equal(rightClick(answer1, 450, 245), true, 'a click on the second line of the selected text'); v.render().p.onClose();
  // A fast right-click where a drag ended: past the last selected letter, outside its boxes (also below the message). Its
  // text position is in the selection, so the browser keeps the selection and shows its own Copy: our menu shows instead.
  document.caretPositionFromPoint = (x) => ({ offsetNode: x === 660 ? 'in' : 'out', offset: 0 });
  assert.equal(rightClick(answer1, 660, 220), true, 'where a drag ended, past the last selected letter'); v.render().p.onClose();
  assert.equal(rightClick(body, 660, 262), true, 'where a drag ended, below the message'); v.render().p.onClose();
  assert.equal(rightClick(answer1, 700, 220), false, 'beside the selected text, its text position outside the selection');
  document.caretPositionFromPoint = () => ({ offsetNode: 'in', offset: 0 });
  assert.equal(rightClick(body, 0, 0), false, 'the menu key outside the selected message: the browser menu, as before');
  // A text field's caret offset is not a child index: isPointInRange throws (IndexSizeError). The browser menu stays.
  const range = selection.getRangeAt(0);
  selection = sel(text(answer1), text(answer1), 'x', { getRangeAt: () => ({ ...range, isPointInRange: () => { throw Error('IndexSizeError'); } }) });
  assert.equal(rightClick(body, 660, 262), false, 'isPointInRange throws: no menu of ours, no error');
  delete document.caretPositionFromPoint;
  assert.equal(rightClick({ ...answer1, closest: (s) => (s === 'a[href], button' ? {} : null) }), false, 'a link or a button');
  assert.equal(rightClick(answer1, 1, 1, { defaultPrevented: true }), false, 'a part with its own menu');
  selection = sel(text(answer1), text(answer2), 'x'); assert.equal(rightClick(answer1), false, 'two messages');
  selection = sel(text(other), text(other), 'x'); assert.equal(rightClick(other), false, 'another chat');
  selection = sel(text(tool), text(tool), 'x'); assert.equal(rightClick(tool), false, 'a tool row');
  assert.equal(v.render().p.open, false);
  // The menu key (no pointer): the menu at the start of the selection.
  selection = sel(text(answer1), text(answer1), 'x'); rightClick(answer1, 0, 0);
  assert.deepEqual(v.render().p.getAnchorRect(), { left: 500, right: 500, top: 320, bottom: 320 });
  assert.deepEqual(v.render().p.anchorPoint, { x: 500, y: 320 });
  v.render().p.onClose(); assert.equal(v.render().p.open, false, 'Esc or a click outside closes it');
  for (const source of [user, answer1]) {
    selection = sel(text(source), text(source), 'selected words');
    fire(listeners.doc, 'selectionchange');
    const button = m.render().c[2].portal;
    assert.equal(button.p['data-composer-plus-quote'], '');
    assert.equal(button.p.style.position, 'fixed');
    const closed = v.render(); assert.equal(closed.t, 'Menu', 'the menu stays mounted beside the floating button'); assert.equal(closed.p.open, false); assert.equal(closed.p.anchorPoint, undefined);
    rightClick(source); assert.equal(v.render().p.open, true, 'a right-click opens the mounted menu'); assert.equal(m.render().c[2], null, 'no floating button beside the open menu');
    v.render().p.onClose(); m.render(); fire(listeners.doc, 'selectionchange'); m.render();
    button.p.onClick({ type: 'click' });
    assert.deepEqual(inserts.at(-1), ['\n\n> selected words\n\n\n', span]);
    assert.equal(selection, null);
    assert.equal(v.render().p.open, false);
  }
  const wholeQuoted = []; inputActions.insertQuote = (text) => { wholeQuoted.push(text); return true; };
  const tail = '😀'.repeat(2100) + ' last';
  const chat = { nodes: new Map([
    ['u', { kind: 'user', data: { seq: 1, content: [{ type: 'text', text: 'first line\r\n' }, { type: 'image', text: 'skip' }, { type: 'text', text: tail }] } }],
    ['a', { kind: 'turn-tail', data: { closing: { finalNode: { seq: 2 }, blocks: [{ kind: 'thinking', text: 'skip' }, { kind: 'text', text: 'first line\n' + tail }] } } }],
    ['old', { kind: 'user', data: { seq: 3, content: [{ type: 'text', text: 'withdrawn' }] } }],
  ]) };
  globalThis.HTMLElement = class {};
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  const rows = [...chat.nodes.keys(), 'u'].map((chatAnchorKey, i) => ({ ...node({}, i === 3 ? other : body), dataset: { chatAnchorKey },
    querySelectorAll: () => [{ classList: { contains: () => false }, parentElement: new HTMLElement() }] }));
  document.querySelector = () => null;
  document.querySelectorAll = () => rows;
  const withdrawn = [[3, 4]];
  const subscribe = () => () => {};
  let ready = true;
  const whole = mount(QuoteReply, { ...props, chatOf: () => chat, rollback: { subscribe, of: () => ({ withdrawn }) },
    check: { subscribe, ask() {}, ready: () => ready } });
  const actions = whole.render().c[0];
  const links = mount(actions.t, actions.p);
  try {
    links.render();
    const buttons = links.render().c[1].map(({ portal }) => portal.p);
    assert.deepEqual(buttons.map((p) => p['data-composer-plus-quote-message']), ['1', '2'], 'user and AI, excluding withdrawn rows');
    const before = inserts.length;
    buttons[0].onClick({ currentTarget: other, stopPropagation() {} });
    assert.equal(inserts.length, before, 'button moved to another session');
    const selected = () => {
      selection = sel(text(answer1), text(answer1), 'part');
      fire(listeners.doc, 'selectionchange');
      whole.render().c[2].portal.p.onClick({});
    };
    let quoted = 0;
    inputActions.insertQuote = () => { quoted++; return true; };
    Object.assign(answer1.parentElement, { isConnected: true, dataset: { chatNodeKey: 'a' } });
    ready = false;
    selected();
    ready = true;
    withdrawn.push([2, 2]);
    selected();
    withdrawn.pop();
    const final = chat.nodes.get('a').data.closing.finalNode;
    final.seq = -1; selected();
    final.seq = undefined; selected();
    assert.equal(quoted, 0, 'pending, withdrawn or invalid selections stay out of the draft');
    final.seq = 2; selected();
    answer1.parentElement.dataset = { chatAnchorKey: 'step' };
    chat.nodes.set('step', { kind: 'assistant-step', data: { finalNode: { seq: 5 } } });
    selected();
    assert.equal(quoted, 2, 'tail and assistant-step selections use native insertion');
    // A reply card: the seq of its message, through the same checks as a chat row.
    const fromCard = (card) => { selection = sel(text(card), text(card), 'part'); fire(listeners.doc, 'selectionchange'); const b = whole.render().c[2]?.portal; assert.equal(b?.p['data-composer-plus-quote'], '', 'the floating button on a card'); b.p.onClick({}); };
    fromCard(card1); assert.equal(quoted, 3, 'a reply card');
    ready = false; fromCard(card1); ready = true;
    withdrawn.push([2, 2]); fromCard(card1); withdrawn.pop();
    card1.isConnected = false; fromCard(card1); card1.isConnected = true;
    fromCard(cardNode('x'));
    assert.equal(quoted, 3, 'a pending, withdrawn, removed or invalid card stays out of the draft');
    selection = sel(text(card1), text(card1), 'part'); assert.equal(rightClick(card1), true, 'a right-click on a card: our menu');
    const menu = whole.render().c[1].portal.c[0]; assert.equal(menu.t, 'Menu'); assert.equal(menu.p.open, true);
    menu.p.onSelect('quote'); assert.equal(quoted, 4, 'Quote of the menu on a card');
    wholeQuoted.length = 0;
    inputActions.insertQuote = (text) => { wholeQuoted.push(text); return true; };
    for (const button of buttons) {
      button.onClick({ currentTarget: user, stopPropagation() {} });
    }
    assert.deepEqual(wholeQuoted, [`first line\n${tail}`, `first line\n${tail}`], 'whole messages use the native quote chip with the full text');
    withdrawn.push([1, 2]);
    const count = wholeQuoted.length;
    buttons[0].onClick({ currentTarget: user, stopPropagation() {} });
    assert.equal(wholeQuoted.length, count, 'a stale button cannot quote a newly withdrawn message');
  } finally {
    links.unmount(); whole.unmount();
    delete globalThis.HTMLElement; delete globalThis.MutationObserver;
    delete document.querySelector; delete document.querySelectorAll;
  }
  v.unmount();
  const empty = mount(QuoteReply, { ...props, inputActions: undefined });
  assert.equal(empty.render(), null); empty.unmount();
  for (const type of ['selectionchange', 'contextmenu']) assert.equal(listeners.doc.get(type).size, 0, type);
  assert.equal(listeners.win.get('scroll').size, 0);
}
// The labels in each language: Copy and Quote from the same packs as the rest of the app (13 languages).
{
  const want = { tr: ['Kopyala', 'Alıntıla'], en: ['Copy', 'Quote'], zh: ['复制', '引用'] };
  for (const id of ['de', 'es', 'fr', 'hi', 'id', 'ja', 'ko', 'pt-BR', 'ru', 'tr', 'vi']) {
    const pack = JSON.parse(readFileSync(new URL(`../locales/${id}.json`, import.meta.url), 'utf8'))['dsh-composer-plus'];
    for (const key of ['computers.edit.copy', 'quote.button']) assert.ok(typeof pack[key] === 'string' && pack[key].trim() !== '', `${id}: ${key}`);
    if (want[id]) assert.deepEqual([pack['computers.edit.copy'], pack['quote.button']], want[id]);
  }
  for (const [lang, words] of [['en', want.en], ['zh', want.zh]]) {
    const dict = new Function(`return ${src.match(new RegExp(`\\n          ${lang}: (\\{[\\s\\S]*?\\n          \\})`))[1]}`)();
    assert.deepEqual([dict['computers.edit.copy'], dict['quote.button']], words, lang);
  }
}

{
  const malformed = globalThis.__q.createRollback(async () => ({ ok: true, json: async () => ({}) }));
  assert.equal(await malformed.load('S'), false, 'missing spans cannot authorize a quote');
  let ok = true;
  const check = globalThis.__q.createRollbackCheck(async () => ok);
  check.ask('S', 'a'); await Promise.resolve();
  assert.equal(check.ready('S', 'a'), true);
  ok = false;
  check.ask('S', 'b'); await Promise.resolve();
  check.ask('S', 'a'); await Promise.resolve();
  assert.equal(check.ready('S', 'a'), false, 'failed refresh cannot reuse a previously answered key');
}

// --- The feature through plugin.apply ---
{
  const regs = new Set();
  const ctx = {
    effect: (f) => { f(); }, locale: { register: () => () => {}, bind: () => (k) => k }, inject: () => ({ dispose() {} }), configForms: { get: () => ({}) },
    sessions: { scope: () => ({ get: () => ({ input: { for: () => ({ focus() {}, notify() {} }) } }) }), sessionOf: () => undefined, list: { getSnapshot: () => ({ byId: {} }) } },
    slots: { inject: (name, f) => f(), register: (o, C) => { const r = [o, C]; regs.add(r); return () => { regs.delete(r); }; } },
    get: () => undefined,
  };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ on: true }) });
  const row = () => [...regs].find(([o]) => o.id === 'quote-reply');
  // dsh's floating "Quote text" pill (dsh 0.2.2+: key `quote` of conversation.chat.text-interaction) is left visible.
  const hide = () => [...regs].find(([o]) => o.name === 'conversation.chat.text-interaction');
  plugin.apply(ctx);
  assert.ok(row(), 'on by default'); assert.equal(row()[0].name, 'conversation.input.right'); assert.equal(row()[1], QuoteReply);
  const injected = row()[0].inject('S');
  assert.equal(injected.sessionId, 'S'); assert.equal(injected.menu, true); assert.equal(typeof injected.focusComposer, 'function'); injected.focusComposer(); injected.notify('info', 'x');
  assert.equal(hide(), undefined, "dsh's selection pill is not shadowed");
  const toggles = JSON.parse(mem.get('dsh-composer-plus.features') ?? '{}');
  mem.set('dsh-composer-plus.features', JSON.stringify({ ...toggles, quoteReply: false }));
  regs.clear(); plugin.apply(ctx);
  assert.equal(row(), undefined, 'off: no slot'); assert.equal(hide(), undefined, "off: dsh's own button shows again");
}
// The harness selection pill stays visible on dsh 0.2.2+; our own floating button hides while that pill shows (the
// harness look, one Quote control) and uses the same floating tokens on older dsh and in file previews.
{
  const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  assert.ok(src.includes('body:has(${NATIVE_QUOTE_PILL}) .cp-quote{display:none}'), 'our floating button yields to the harness pill');
  assert.match(src, /const NATIVE_QUOTE_PILL = '\[data-text-interaction-surface\] button'/, 'the pill selector is the harness text-interaction surface');
  assert.match(src, /\.cp-quote\{[^}]*var\(--dsw-alias-button-floating-fill/, 'the floating button uses the harness tokens');
  assert.doesNotMatch(src, /❝/, 'no extra glyph in the quote button');
}
console.log('quote-reply: ok');
