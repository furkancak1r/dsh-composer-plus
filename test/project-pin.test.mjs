// Runs the real client.js "Pin project" feature with fake React and a mini DOM: the item in dsh's project menu pins and
// unpins (newest pin first, like dsh's chat pins), the pinned sections get an inline CSS `order` inside their own parent
// (the project list or a parent project's group in "Workspace tree"), the parent becomes a flex column, dsh's gap between
// sections follows the shown order, each pinned row gets a pin mark, a rename or a redraw keeps the pin, a removed
// project's id goes only when the loaded list lacks it, another window's change (storage event) shows, bad storage
// gives no pins, and unmount and the switch off leave no style, mark, listener or menu item.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const KEY = 'dsh-composer-plus.projectPins';
const mem = new Map();
const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
globalThis.localStorage = storage;
const winListeners = new Map(); // type → Set
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } },
  addEventListener: (type, fn) => { if (!winListeners.has(type)) winListeners.set(type, new Set()); winListeners.get(type).add(fn); },
  removeEventListener: (type, fn) => { winListeners.get(type)?.delete(fn); } };
eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));

// Mini DOM: tag names, [a], [a="v"], [a^="v"], [a*="v"] and ':scope > A' (the selectors the feature uses).
const matcher = (compound) => {
  const tag = /^[a-z]+/.exec(compound)?.[0];
  const attrs = [...compound.matchAll(/\[([\w-]+)(?:([*^]?=)"([^"]*)")?\]/g)].map(([, name, op, value]) => ({ name, op, value }));
  return (e) => (tag === undefined || e.tagName === tag.toUpperCase()) && attrs.every(({ name, op, value }) => {
    const v = e.getAttribute(name);
    return v !== null && (op === undefined || (op === '=' ? v === value : op === '^=' ? v.startsWith(value) : v.includes(value)));
  });
};
const descendants = (e) => e.children.flatMap((c) => [c, ...descendants(c)]);
const PROPS = ['order', 'display', 'flexDirection', 'marginTop'];
class El {
  constructor(tag, attrs = {}, children = []) {
    this.tagName = tag.toUpperCase(); this.attrs = { ...attrs }; this.children = []; this.parentElement = null;
    this.style = { cssText: '', ...Object.fromEntries(PROPS.map((p) => [p, ''])) };
    for (const c of children) this.append(c);
  }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  append(c) { c.remove(); c.parentElement = this; this.children.push(c); }
  insertBefore(c, ref) { c.remove(); c.parentElement = this; const i = ref === null ? -1 : this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); }
  replaceWith(c) { const s = this.parentElement.children; c.remove(); c.parentElement = this.parentElement; s[s.indexOf(this)] = c; this.parentElement = null; }
  remove() { if (this.parentElement !== null) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  get isConnected() { for (let e = this; e !== null; e = e.parentElement) if (e === body) return true; return false; }
  matches(sel) { return matcher(sel)(this); }
  querySelectorAll(sel) {
    if (!sel.startsWith(':scope > ')) return descendants(this).filter(matcher(sel));
    const m = matcher(sel.slice(':scope > '.length)); return this.children.filter(m);
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
}
const body = new El('body');
globalThis.document = { body, createElement: (tag) => new El(tag), querySelector: (s) => body.querySelector(s), querySelectorAll: (s) => body.querySelectorAll(s) };
let observer = null;
globalThis.MutationObserver = class { constructor(fn) { this.fn = fn; } observe(target) { assert.equal(target, body); observer = this; } disconnect() { observer = null; } };
const redraw = () => observer.fn([]); // dsh changed the sidebar (no requestAnimationFrame here: the watchers run at once)

// Fake React with per-component hook state; effects rerun when their dependencies change.
let cur;
const React = { Fragment: 'F', createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  useState: (v) => { const i = cur.si++; const s = cur.state; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v; return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }]; },
  useRef: (v) => { const i = cur.si++; const s = cur.state; if (!(i in s)) s[i] = { current: v }; return s[i]; },
  useSyncExternalStore: (subscribe, get) => { const i = cur.si++; if (!(i in cur.state)) { cur.state[i] = true; cur.unsubs.push(subscribe(() => {})); } return get(); },
  useEffect: (f, deps) => { cur.effects.push([f, deps]); }, useLayoutEffect: (f, deps) => { cur.effects.push([f, deps]); } };
const mount = (C, props) => {
  const inst = { state: [], deps: [], cleanups: [], unsubs: [] };
  const render = () => {
    cur = inst; inst.si = 0; inst.effects = [];
    const out = C(props);
    inst.effects.forEach(([f, deps], i) => {
      if (inst.deps[i] !== undefined && deps.every((d, j) => Object.is(d, inst.deps[i][j]))) return;
      inst.cleanups[i]?.(); inst.cleanups[i] = f(); inst.deps[i] = deps;
    });
    return out;
  };
  return { settle: () => { render(); return render(); }, unmount: () => { for (const c of inst.cleanups) c?.(); for (const u of inst.unsubs) u(); } };
};

// The plugin with dsh 0.2.2+'s project menu (contextMenus) and the workspaces list service.
const load = (scope) => {
  const plugin = mod.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (el, host) => ({ portal: el, host }) }
    : n === '@deepseek-ai/dsh-client-ui-primitives' ? { IconPinFillRegular: 'PinIcon' } : {}));
  const regs = []; const effects = [];
  plugin.apply({ effect: (f) => { const off = f(); if (typeof off === 'function') effects.push(off); }, configForms: { get: () => ({}) },
    slots: { inject: (n, f) => f(), register: (o, C) => { regs.push([o, C]); return () => { o.gone = true; }; } },
    locale: { register: () => () => {}, bind: () => (k) => `T:${k}` },
    inject: (deps, setup) => {
      if (deps.join() !== 'contextMenus,workspaces') return { dispose: () => {} };
      const offs = []; setup({ ...scope, effect: (f) => { offs.push(f()); } });
      return { dispose: () => { for (const off of offs.splice(0)) off?.(); } };
    } });
  return { regs, off: () => { for (const off of effects.splice(0).reverse()) off(); } };
};
const contributions = [];
let wsList = { phase: 'pending', items: [] };
const scope = { contextMenus: { register: (c) => { contributions.push(c); return () => contributions.splice(contributions.indexOf(c), 1); } },
  workspaces: { list: { getSnapshot: () => wsList } } };
const { regs, off } = load(scope);
const [opt, ProjectPins] = regs.find(([o]) => o.id === 'project-pins');
assert.equal(opt.name, 'shell.overlay'); assert.equal(opt.locale, 'dsh-composer-plus');
const pins = opt.inject().pins;
const mine = contributions.find((c) => c.id === 'composer-plus.project-pin');
assert.ok(mine, 'Pin project joins dsh\'s project menu'); assert.equal(mine.target, 'workspace'); assert.equal(mine.order, 240, 'before Copy path (250)');
const menu = (id) => mine.resolve({ workspaceId: id, path: `/demo/${id}`, displayTitle: id });
const pick = (id) => { const [action] = menu(id); action.run(); return action; };
const stored = () => JSON.parse(mem.get(KEY) ?? '[]');

// dsh's sidebar ("Workspace tree"): list > sections; a section = [row (or hover card > row), group of child sections, chats].
const section = (id, depth, children = [], card = false) => {
  const row = new El('div', { 'data-row-key': `workspace:${id}`, role: 'treeitem' }, [new El('span', { class: 'title' }), new El('span', { class: 'rowActions' }, [new El('button')])]);
  return new El('div', { style: `--dsh-workspace-indent: ${depth * 12}px`, class: 'x_groupSection' },
    [card ? new El('div', { class: 'hoverCard' }, [row]) : row, ...(children.length > 0 ? [new El('div', { role: 'group' }, children)] : []), new El('div', { 'data-row-key': `session:s-${id}` })]);
};
const list = new El('div', { role: 'tree', class: 'x_list' }, [section('a', 0), section('b', 0, [], true), section('c', 0, [section('c1', 1), section('c2', 1), section('c3', 1)]), section('', 0)]);
body.append(list);
const group = list.children[2].children[1];
const keyOf = (s) => (s.children[0].getAttribute('data-row-key') ?? s.children[0].children[0].getAttribute('data-row-key')).slice('workspace:'.length);
const sectionOf = (id) => [...body.querySelectorAll('[style*="--dsh-workspace-indent"]')].find((s) => keyOf(s) === id);
/** The order on screen: CSS `order`, then the DOM order (a flex column). */
const shown = (parent) => parent.children.map((el, i) => [el, i]).sort(([x, i], [y, j]) => Number(x.style.order || 0) - Number(y.style.order || 0) || i - j).map(([el]) => keyOf(el));
const styled = () => descendants(body).filter((e) => PROPS.some((p) => e.style[p] !== ''));

const view = mount(ProjectPins, { pins, t: (k) => k });
let out = view.settle();
assert.equal(styled().length, 0, 'no pins: dsh\'s order and layout');
assert.ok(out.c[0].c[0].includes('[data-composer-plus-project-pin]:empty { display: none !important; }'), 'an empty mark host takes no room');
assert.equal(out.c.length, 1, 'no pins: no mark');
assert.equal(body.querySelectorAll('[data-composer-plus-project-pin]').length, 7, 'a mark host in each project row (Ungrouped too)');

// Menu: Pin project, then Unpin project, with dsh's own icons; no item for Ungrouped (no workspaceId).
assert.deepEqual(menu('c2').map((a) => [a.id, a.label, a.icon.key]), [['project-pin', 'T:projectPin.pin', 'workspace.pin']]);
assert.deepEqual(mine.resolve({ workspaceId: '', path: '', displayTitle: 'Ungrouped' }), [], 'no project: no item');
assert.deepEqual(mine.resolve({ path: '/x', displayTitle: 'x' }), [], 'no id: no item');
wsList = { phase: 'ready', items: ['a', 'b', 'c', 'c1', 'c2', 'c3'].map((workspaceId) => ({ workspaceId, title: workspaceId, path: `/demo/${workspaceId}` })) };

// A branch project (Workspace tree) goes first inside its parent project, not in the whole list.
pick('c2'); out = view.settle();
assert.deepEqual(stored(), ['c2']);
assert.deepEqual(menu('c2').map((a) => [a.label, a.icon.key]), [['T:projectPin.unpin', 'workspace.unpin']], 'a pinned project offers Unpin');
assert.deepEqual(shown(group), ['c2', 'c1', 'c3'], 'first inside its parent');
assert.deepEqual(shown(list), ['a', 'b', 'c', ''], 'the root list keeps dsh\'s order');
assert.equal(group.style.display, 'flex'); assert.equal(group.style.flexDirection, 'column');
assert.equal(list.style.display, '', 'no pin in the root list: no flex there');
assert.deepEqual([sectionOf('c2').style.marginTop, sectionOf('c1').style.marginTop], ['0px', '4px'], 'dsh\'s gap between sections follows the shown order');
const marks = out.c.slice(1);
assert.equal(marks.length, 1, 'one mark');
assert.equal(marks[0].host, sectionOf('c2').children[0].querySelector(':scope > [data-composer-plus-project-pin]'), 'the mark is in the pinned row');
assert.deepEqual([marks[0].portal.p.role, marks[0].portal.p['aria-label'], marks[0].portal.p.title, marks[0].portal.c[0].t], ['img', 'projectPin.pinned', 'projectPin.pinned', 'PinIcon']);

// A root project in dsh's hover card; the newest pin goes first.
pick('b'); out = view.settle();
assert.deepEqual(stored(), ['b', 'c2']);
assert.deepEqual(shown(list), ['b', 'a', 'c', '']);
assert.deepEqual([list.style.display, list.style.flexDirection], ['flex', 'column']);
assert.deepEqual([sectionOf('b').style.marginTop, sectionOf('a').style.marginTop], ['0px', '4px']);
assert.equal(out.c.length - 1, 2, 'two marks');

// Many pins: newest first in each parent; the others keep dsh's order.
for (const id of ['a', 'c3', 'c1']) pick(id);
view.settle();
assert.deepEqual(stored(), ['c1', 'c3', 'a', 'b', 'c2']);
assert.deepEqual(shown(list), ['a', 'b', 'c', '']);
assert.deepEqual(shown(group), ['c1', 'c3', 'c2']);
assert.deepEqual(['a', 'b', 'c1', 'c2'].map((id) => sectionOf(id).style.marginTop), ['', '', '', ''], 'the first shown section is the first in the DOM: dsh\'s own gaps');
pick('a'); view.settle();
assert.deepEqual(shown(list), ['b', 'a', 'c', ''], 'unpin: back to dsh\'s place after the pinned ones');

// A rename keeps the pin (the id stays); dsh draws a row again: the new section gets the order at once.
wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'b' ? { ...item, title: 'b renamed' } : item)) };
const old = sectionOf('b'); const fresh = section('b', 0, [], true); old.replaceWith(fresh); redraw(); out = view.settle();
assert.deepEqual(shown(list), ['b', 'a', 'c', ''], 'redrawn row keeps its place');
assert.equal(fresh.style.order !== '', true); assert.ok(out.c.slice(1).some((m) => m.host.parentElement === fresh.children[0].children[0]), 'the redrawn row gets the mark');

// A removed project: no row, no error; its id goes at the next change, only when the loaded list lacks it.
wsList = { phase: 'pending', items: [] };
pick('gone'); view.settle();
assert.ok(stored().includes('gone'), 'while the list loads, no pin is dropped');
assert.ok(stored().includes('c1'));
wsList = { phase: 'ready', items: [] };
pick('gone'); pick('gone'); view.settle();
assert.ok(stored().includes('c1'), 'an empty list drops nothing');
wsList = { phase: 'ready', items: ['a', 'b', 'c', 'c1', 'c2', 'c3'].map((workspaceId) => ({ workspaceId })) };
pick('gone'); pick('a'); view.settle();
assert.deepEqual(stored(), ['a', 'c1', 'c3', 'b', 'c2'], 'unknown ids go when the loaded list lacks them');

// Another window: a storage event shows its pins; bad data gives no pins.
const fire = (key) => { for (const fn of winListeners.get('storage') ?? []) fn({ key }); };
assert.equal(winListeners.get('storage')?.size, 1, 'one storage listener while mounted');
mem.set(KEY, JSON.stringify(['c3'])); fire('other'); view.settle();
assert.deepEqual(shown(group), ['c1', 'c3', 'c2'], 'another key changes nothing');
fire(KEY); out = view.settle();
assert.deepEqual(shown(group), ['c3', 'c1', 'c2']); assert.deepEqual(shown(list), ['a', 'b', 'c', '']);
assert.equal(list.style.display, '', 'the root list is a block again');
assert.equal(out.c.length - 1, 1);
mem.set(KEY, '{bad'); fire(KEY); view.settle();
assert.equal(styled().length, 0, 'bad stored data: no pins');
mem.set(KEY, JSON.stringify([7, 'c2', 'c2', null, ''])); fire(null); view.settle();
assert.deepEqual(pins.getSnapshot(), ['c2'], 'only project ids, each once');
// Blocked storage: the pin works on this page.
globalThis.localStorage = { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } };
pick('a'); view.settle();
assert.deepEqual(shown(list), ['a', 'b', 'c', '']);
globalThis.localStorage = storage;

// Unmount: no style, mark host or listener left.
view.unmount();
assert.equal(styled().length, 0, 'unmount removes every inline style');
assert.equal(body.querySelectorAll('[data-composer-plus-project-pin]').length, 0, 'unmount removes the mark hosts');
assert.equal(winListeners.get('storage')?.size, 0, 'unmount removes the storage listener');
assert.equal(observer, null, 'unmount stops watching the sidebar');
// Switch off: the menu item and the overlay go.
off();
assert.equal(contributions.find((c) => c.id === 'composer-plus.project-pin'), undefined, 'switch off: no menu item');
assert.equal(opt.gone, true, 'switch off: the overlay goes');
// dsh before 0.2.2 (no contextMenus): no item, no error.
{ contributions.length = 0; load({ workspaces: scope.workspaces }); assert.equal(contributions.length, 0); }
console.log('project-pin checks passed');
