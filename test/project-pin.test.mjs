// Runs the real client.js "Pin project" feature with fake React and a mini DOM: the item in dsh's project menu pins and
// unpins (newest pin first, like dsh's chat pins), every pinned project stands above every unpinned project and group
// (a nested pinned project keeps its place inside its group and gets a top copy with the group label and the pin mark,
// without buttons or Tab stops, made again only when the row changes, gone in the WorkSpace view, with dsh's project
// menu on a right-click), the parent becomes a flex column, dsh's gap between sections follows the shown order, each
// pinned row gets a pin mark, a rename or a redraw keeps the pin, a removed project's id goes only when the loaded list
// lacks it, another window's change (storage event) shows, bad storage gives no pins, a project in a collapsed group
// (also after a reload, also below a collapsed grandparent) keeps a top copy made from the group row, a project that dsh
// does not draw in an expanded group (the archived-only filter) gets none, and unmount and the switch off leave no
// style, mark, copy, listener or menu item.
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
  constructor(tag, attrs = {}, children = [], text = '') {
    this.tagName = tag.toUpperCase(); this.attrs = { ...attrs }; this.children = []; this.parentElement = null; this.ownText = text;
    this.style = { cssText: '', ...Object.fromEntries(PROPS.map((p) => [p, ''])) };
    for (const c of children) this.append(c);
  }
  get textContent() { return this.ownText + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get outerHTML() { return `<${this.tagName}${Object.entries(this.attrs).map(([k, v]) => ` ${k}="${v}"`).join('')}>${this.ownText}${this.children.map((c) => c.outerHTML).join('')}</${this.tagName}>`; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  hasAttribute(k) { return k in this.attrs; }
  append(c) { c.remove(); c.parentElement = this; this.children.push(c); }
  insertBefore(c, ref) { c.remove(); c.parentElement = this; const i = ref === null ? -1 : this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); }
  replaceWith(c) { const s = this.parentElement.children; c.remove(); c.parentElement = this.parentElement; s[s.indexOf(this)] = c; this.parentElement = null; }
  remove() { if (this.parentElement !== null) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  cloneNode() {
    const copy = new El(this.tagName.toLowerCase(), { ...this.attrs }, [], this.ownText);
    copy.style = { ...this.style };
    for (const c of this.children) copy.append(c.cloneNode(true));
    return copy;
  }
  contains(other) { for (let e = other; e !== null; e = e.parentElement) if (e === this) return true; return false; }
  closest(sel) { for (let e = this; e !== null; e = e.parentElement) if (e.matches(sel)) return e; return null; }
  dispatchEvent(event) { this.lastEvent = event; return true; }
  click() { this.lastEvent = { type: 'click' }; }
  get isConnected() { for (let e = this; e !== null; e = e.parentElement) if (e === body) return true; return false; }
  matches(sel) { return matcher(sel)(this); }
  querySelectorAll(sel) {
    if (sel.startsWith(':scope > ')) {
      // Child combinators, comma-separated branches (':scope > A, :scope > B > C').
      const parts = sel.slice(':scope > '.length).split(',').map((p) => p.trim());
      const hits = [];
      for (const part of parts) {
        const chain = part.split(' > ');
        let level = [this];
        for (const step of chain) level = level.flatMap((el) => el.children.filter(matcher(step)));
        hits.push(...level);
      }
      return hits;
    }
    return descendants(this).filter(matcher(sel));
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
}
const body = new El('body');
const docListeners = new Map();
globalThis.document = { body, createElement: (tag) => new El(tag), querySelector: (s) => body.querySelector(s), querySelectorAll: (s) => body.querySelectorAll(s),
  addEventListener: (type, fn, capture) => { if (!docListeners.has(type)) docListeners.set(type, new Set()); docListeners.get(type).add(fn); },
  removeEventListener: (type, fn) => { docListeners.get(type)?.delete(fn); } };
globalThis.MouseEvent = class { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } };
globalThis.Element = El;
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
      if (deps.join() !== 'contextMenus,workspaces' && deps.join() !== 'workspaces') return { dispose: () => {} };
      const offs = []; setup({ ...scope, effect: (f) => { offs.push(f()); } });
      return { dispose: () => { for (const off of offs.splice(0)) off?.(); } };
    } });
  return { regs, off: () => { for (const off of effects.splice(0).reverse()) off(); } };
};
const contributions = [];
const opened = []; // dsh's project menu opened by a right-click on a top copy: [target, point]
let wsList = { phase: 'pending', items: [] };
const listSubs = new Set(); // watchers of dsh's workspaces list
const scope = { contextMenus: { register: (c) => { contributions.push(c); return () => contributions.splice(contributions.indexOf(c), 1); }, open: (target, point) => { opened.push([target, point]); } },
  workspaces: { list: { getSnapshot: () => wsList, subscribe: (fn) => { listSubs.add(fn); return () => { listSubs.delete(fn); }; } } } };
const { regs, off } = load(scope);
const [opt, ProjectPins] = regs.find(([o]) => o.id === 'project-pins');
assert.equal(opt.name, 'shell.overlay'); assert.equal(opt.locale, 'dsh-composer-plus');
const { pins, scopeOf } = opt.inject();
const mine = contributions.find((c) => c.id === 'composer-plus.project-pin');
assert.ok(mine, 'Pin project joins dsh\'s project menu'); assert.equal(mine.target, 'workspace'); assert.equal(mine.order, 240, 'before Copy path (250)');
const menu = (id) => mine.resolve({ workspaceId: id, path: `/demo/${id}`, displayTitle: id });
const pick = (id) => { const [action] = menu(id); action.run(); return action; };
const stored = () => JSON.parse(mem.get(KEY) ?? '[]');

// dsh's sidebar ("Workspace tree"): list > sections; a section = [row (or hover card > row), group of child sections, chats].
// A project row is a Tab stop (dsh's menu trigger gives it tabIndex 0) and has a button in its actions.
const section = (id, depth, children = [], card = false) => {
  const row = new El('div', { 'data-row-key': `workspace:${id}`, role: 'treeitem', tabindex: '0', draggable: 'true', 'aria-expanded': 'true' }, [new El('span', { class: 'x_title' }, [], id || 'Ungrouped'), new El('span', { class: 'x_rowActions' }, [new El('button')])]);
  return new El('div', { style: `--dsh-workspace-indent: ${depth * 12}px`, class: 'x_groupSection' },
    [card ? new El('div', { class: 'hoverCard' }, [row]) : row, ...(children.length > 0 ? [new El('div', { role: 'group' }, children)] : []), new El('div', { 'data-row-key': `session:s-${id}` })]);
};
const list = new El('div', { role: 'tree', class: 'x_list' }, [section('a', 0), section('b', 0, [], true), section('c', 0, [section('c1', 1), section('c2', 1), section('c3', 1)]), section('', 0)]);
body.append(list);
const group = list.children[2].children[1];
// Other features write into the group row too (a hidden status label, a marker): the group label must not read them.
list.children[2].children[0].append(new El('span', { 'data-other-feature': '' }, [], 'Running ●'));
const keyOf = (s) => s.getAttribute('data-composer-plus-pinned-copy')
  ?? (s.children[0].getAttribute('data-row-key') ?? s.children[0].children[0].getAttribute('data-row-key')).slice('workspace:'.length);
const sectionOf = (id) => [...body.querySelectorAll('[style*="--dsh-workspace-indent"]')].find((s) => keyOf(s) === id);
/** The order on screen: CSS `order`, then the DOM order (a flex column). */
const shown = (parent) => parent.children.map((el, i) => [el, i]).sort(([x, i], [y, j]) => Number(x.style.order || 0) - Number(y.style.order || 0) || i - j).map(([el]) => keyOf(el));
const styled = () => descendants(body).filter((e) => PROPS.some((p) => e.style[p] !== ''));
const copyEl = (id) => list.children.find((el) => el.getAttribute('data-composer-plus-pinned-copy') === id);
/** The group label of a top copy (the small text that the copy adds). */
const noteOf = (copy) => copy.querySelectorAll('span').find((s) => s.style.cssText.includes('font-size:11px'))?.textContent;
/** The pin marks that the overlay draws into rows (not the hidden template mark). */
const marksOf = (out) => out.c.slice(1).filter((m) => m.host !== undefined);

const view = mount(ProjectPins, { pins, scopeOf, t: (k) => (k === 'projectPin.inGroup' ? 'in {name}' : k) });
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

// A branch project (Workspace tree): first inside its parent project AND at the top of the whole list, with the
// group name as a small label on the top copy. The copy is visual only: aria-hidden, no row key, no Tab stop, no button.
pick('c2'); out = view.settle();
assert.deepEqual(stored(), ['c2']);
assert.deepEqual(menu('c2').map((a) => [a.label, a.icon.key]), [['T:projectPin.unpin', 'workspace.unpin']], 'a pinned project offers Unpin');
assert.deepEqual(shown(group), ['c2', 'c1', 'c3'], 'first inside its parent');
assert.deepEqual(shown(list), ['c2', 'a', 'b', 'c', ''], 'the pinned branch project stands at the top of the whole list');
assert.equal(group.style.display, 'flex'); assert.equal(group.style.flexDirection, 'column');
assert.deepEqual([list.style.display, list.style.flexDirection], ['flex', 'column']);
const copyC2 = list.children.find((el) => el.hasAttribute('data-composer-plus-pinned-copy'));
assert.ok(copyC2, 'the top copy of the nested pin');
assert.equal(copyC2.getAttribute('aria-hidden'), 'true'); assert.equal(copyC2.getAttribute('data-composer-plus-pinned-copy'), 'c2');
assert.equal(copyC2.querySelectorAll('[data-row-key]').length, 0, 'no row key in the copy');
assert.equal(copyC2.querySelector('[data-composer-plus-pinned-copy-row]')?.getAttribute('data-composer-plus-pinned-copy-row'), 'c2');
assert.equal(copyC2.querySelectorAll('[tabindex]').length, 0, 'no Tab stop in the copy (not even tabindex -1, a mouse focus target)');
assert.equal(copyC2.querySelectorAll('button').length, 0, 'no button in the copy: a hover shows none and a click cannot toggle the project');
assert.equal(copyC2.querySelectorAll('[draggable]').length, 0, 'no drag from the copy');
assert.equal(noteOf(copyC2), 'in c', 'the group label is the group title from dsh\'s list, not the row text of other features');
assert.equal(copyC2.children.length, 1, 'the copy holds only the project row');
assert.deepEqual([sectionOf('c2').style.marginTop, sectionOf('c1').style.marginTop], ['0px', '4px'], 'dsh\'s gap between sections follows the shown order');
const marks = marksOf(out);
assert.equal(marks.length, 1, 'one mark');
assert.ok(out.c.some((m) => m.p?.['data-composer-plus-pin-template'] === '' && m.p.hidden === true), 'a hidden template mark for copies of rows that dsh does not draw');
assert.equal(marks[0].host, sectionOf('c2').children[0].querySelector(':scope > [data-composer-plus-project-pin]'), 'the mark is in the pinned row');
assert.deepEqual([marks[0].portal.p.role, marks[0].portal.p['aria-label'], marks[0].portal.p.title, marks[0].portal.c[0].t], ['img', 'projectPin.pinned', 'projectPin.pinned', 'PinIcon']);
// React draws the mark into the host: the row changes, so the copy is made again and shows the mark (its host stays the
// original row's). A redraw that changes nothing keeps the same copy node (no rebuild at each body change).
marks[0].host.append(new El('span', { 'data-composer-plus-pinned': '', role: 'img' }));
redraw(); view.settle();
assert.notEqual(copyEl('c2'), copyC2, 'a changed row gives a new copy');
assert.ok(copyEl('c2').querySelector('[data-composer-plus-pinned]'), 'the copy shows the pin mark');
assert.equal(copyEl('c2').querySelectorAll('[data-composer-plus-project-pin]').length, 0, 'the mark host stays the original row\'s');
assert.equal(noteOf(copyEl('c2')), 'in c', 'the label stands before the mark');
{
  const before = copyEl('c2');
  redraw(); view.settle(); redraw(); view.settle();
  assert.equal(copyEl('c2'), before, 'no change: the same copy node');
}

// A root project in dsh's hover card; the newest pin goes first, above the older nested pin's copy.
pick('b'); out = view.settle();
assert.deepEqual(stored(), ['b', 'c2']);
assert.deepEqual(shown(list), ['b', 'c2', 'a', 'c', '']);
assert.deepEqual([list.style.display, list.style.flexDirection], ['flex', 'column']);
assert.deepEqual([sectionOf('b').style.marginTop, sectionOf('a').style.marginTop], ['0px', '4px']);
assert.equal(marksOf(out).length, 2, 'two marks');

// A click on the top copy clicks the original row inside its group.
{
  const rows = [...body.querySelectorAll('[data-composer-plus-pinned-copy-row]')];
  assert.equal(rows.length, 1, 'one top copy row');
  const original = sectionOf('c2').children[0];
  const event = { target: rows[0], clientX: 10, clientY: 20 };
  for (const fn of docListeners.get('click') ?? []) fn(event);
  assert.equal(original.lastEvent?.type, 'click', 'the copy click reaches the original row');
  assert.deepEqual([original.lastEvent.clientX, original.lastEvent.clientY], [10, 20]);
}

// A right-click on the top copy opens dsh's project menu for the project at the pointer; elsewhere it stays dsh's.
{
  const menuAt = (target) => { let prevented = false; for (const fn of docListeners.get('contextmenu') ?? []) fn({ target, clientX: 7, clientY: 8, preventDefault: () => { prevented = true; } }); return prevented; };
  assert.ok(menuAt(body.querySelector('[data-composer-plus-pinned-copy-row]')), 'no browser menu on the copy');
  assert.deepEqual(opened, [[{ kind: 'workspace', value: { workspaceId: 'c2', path: '/demo/c2', displayTitle: 'c2' } }, { x: 7, y: 8 }]]);
  assert.equal(menuAt(sectionOf('a').children[0]), false, 'a right-click on a real row is dsh\'s own');
  assert.equal(opened.length, 1);
}

// WorkSpace view (dsh draws the same list with every project at the top level): the top copy goes; Workspace Tree
// again: it comes back.
{
  const original = sectionOf('c2'); const place = group.children.indexOf(original);
  list.insertBefore(original, list.children[0]); redraw(); view.settle();
  assert.equal(copyEl('c2'), undefined, 'WorkSpace view: no top copy');
  group.insertBefore(original, group.children[place] ?? null); redraw(); view.settle();
  assert.ok(copyEl('c2'), 'Workspace Tree again: the top copy is back');
  assert.deepEqual(shown(list), ['b', 'c2', 'a', 'c', '']);
}

// A title change on the same row node (no redraw) reaches the top copy at the next apply.
{
  const title = sectionOf('c2').children[0].children[0];
  title.textContent = 'c2 renamed';
  redraw(); view.settle();
  const copy = list.children.find((el) => el.getAttribute('data-composer-plus-pinned-copy') === 'c2');
  assert.ok(copy.textContent.includes('c2 renamed'), 'the copy follows an in-place title change');
  assert.equal(noteOf(copy), 'in c', 'the copy keeps the group label');
}

// Workspace Tree with the group collapsed (dsh draws no child row, also right after a reload): the top copy is made from
// the collapsed group row with the project's title, the group label and a clone of the hidden pin mark, without the
// parts that other features add to the group row; a click on it clicks the group row (dsh expands the group).
{
  const flat = wsList;
  const pathOf = { c1: '/demo/c/c1', c2: '/demo/c/c2', c3: '/demo/c/c2/c3' }; // c3 sits inside c2 inside c
  wsList = { ...flat, items: flat.items.map((item) => ({ ...item, path: pathOf[item.workspaceId] ?? item.path })) };
  const viewAs = (v) => mem.set('dsh.workspace.view.v5', JSON.stringify(v));
  viewAs({ groupBy: 'workspace-tree' });
  const template = new El('span', { 'data-composer-plus-pin-template': '', hidden: '' }, [new El('span', { 'data-composer-plus-pinned': '', role: 'img' })]);
  body.append(template); // what the overlay draws (the fake React draws nothing into the page)
  const parentSection = sectionOf('c'); const parentRow = parentSection.children[0]; const groupEl = parentSection.children[1];
  // dsh's own state of the group row: the blue folder (it holds the open chat) and the open-menu background.
  parentRow.setAttribute('class', 'x_projectRow x_menuOpen');
  const folder = new El('span', { class: 'x_slot x_folder x_folderActive' }); parentRow.insertBefore(folder, parentRow.children[0]);
  const collapse = () => { groupEl.remove(); parentRow.setAttribute('aria-expanded', 'false'); redraw(); view.settle(); };
  const expand = () => { parentSection.insertBefore(groupEl, parentSection.children[1]); parentRow.setAttribute('aria-expanded', 'true'); redraw(); view.settle(); };
  collapse();
  const copy = copyEl('c2');
  assert.ok(copy, 'collapsed group: the top copy stays');
  assert.equal(copy.querySelector('[class*="_title"]').textContent, 'c2', 'the project title from dsh\'s list, not the group title');
  assert.equal(noteOf(copy), 'in c');
  assert.equal(copy.querySelectorAll('[data-composer-plus-pinned]').length, 1, 'the pin mark from the template');
  assert.ok(!copy.textContent.includes('Running'), 'no part that another feature added to the group row');
  assert.deepEqual([copy.getAttribute('aria-hidden'), copy.querySelectorAll('[data-row-key], button, [tabindex], [data-composer-plus-project-pin]').length], ['true', 0]);
  assert.deepEqual(shown(list), ['b', 'c2', 'a', 'c', ''], 'the copy stands in pin order');
  {
    const row = copy.querySelector('[data-composer-plus-pinned-copy-row]');
    assert.deepEqual([row.getAttribute('class'), row.querySelector('[class*="_folder"]').getAttribute('class')], ['x_projectRow', 'x_slot x_folder'], 'the group row\'s own state does not reach the copy');
    assert.deepEqual([parentRow.getAttribute('class'), folder.getAttribute('class')], ['x_projectRow x_menuOpen', 'x_slot x_folder x_folderActive'], 'the group row keeps its state');
  }
  // A rename in dsh's list changes no sidebar node while the group is collapsed: the list watcher updates the copy.
  assert.equal(listSubs.size, 1, 'one watcher of dsh\'s workspaces list');
  wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'c2' ? { ...item, title: 'c2 elsewhere' } : item)) };
  for (const fn of [...listSubs]) fn();
  assert.equal(copyEl('c2').querySelector('[class*="_title"]').textContent, 'c2 elsewhere', 'a rename from another window reaches the collapsed copy');
  wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'c2' ? { ...item, title: 'c2' } : item)) };
  for (const fn of [...listSubs]) fn();
  {
    const before = copyEl('c2'); redraw(); view.settle();
    assert.equal(copyEl('c2'), before, 'collapsed, no change: the same copy node');
  }
  for (const fn of docListeners.get('click') ?? []) fn({ target: copy.querySelector('[data-composer-plus-pinned-copy-row]'), clientX: 5, clientY: 6 });
  assert.equal(parentRow.lastEvent?.type, 'click', 'the collapsed copy click reaches the group row');
  // A `$&` in a group name stays text in the label.
  wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'c' ? { ...item, title: 'R$&D' } : item)) };
  redraw(); view.settle();
  assert.equal(noteOf(copyEl('c2')), 'in R$&D', 'a replacement pattern in a group name is text');
  wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'c' ? { ...item, title: 'c' } : item)) };
  // Below a collapsed grandparent: the copy carries the direct parent's name and a click expands the drawn group.
  pick('c3'); view.settle();
  assert.equal(noteOf(copyEl('c3')), 'in c2', 'the label names the direct parent');
  for (const fn of docListeners.get('click') ?? []) fn({ target: copyEl('c3').querySelector('[data-composer-plus-pinned-copy-row]'), clientX: 1, clientY: 2 });
  assert.equal(parentRow.lastEvent.clientX, 1, 'the click goes to the nearest drawn group row');
  pick('c3'); view.settle();
  assert.deepEqual(stored(), ['b', 'c2']);
  assert.equal(copyEl('c3'), undefined, 'unpin: the copy goes');
  // Archived-only filter: dsh draws a project only with an archived chat, so without one there is no copy.
  viewAs({ groupBy: 'workspace-tree', archivedFilter: 'only' }); redraw(); view.settle();
  assert.equal(copyEl('c2'), undefined, 'archived-only, no archived chat: no copy');
  // dsh skips the undrawn parent c2 and draws c3 in c: the label names c, as the copy of the drawn row would.
  wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'c3' ? { ...item, sessionIds: ['s-old3'] } : item)), archivedSessionIds: ['s-old3'] };
  pick('c3'); view.settle();
  assert.equal(noteOf(copyEl('c3')), 'in c', 'archived-only: the label names the group that dsh draws the project in');
  pick('c3'); view.settle();
  wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'c2' ? { ...item, sessionIds: ['s-old'] } : item)), archivedSessionIds: ['s-old'] };
  redraw(); view.settle();
  assert.ok(copyEl('c2'), 'archived-only, an archived chat: the copy');
  // The group row is expanded, but dsh does not draw the project (the archived-only filter): no copy, no click target.
  parentRow.setAttribute('aria-expanded', 'true'); redraw(); view.settle();
  assert.equal(copyEl('c2'), undefined, 'expanded group without the row: no copy');
  parentRow.setAttribute('aria-expanded', 'false'); viewAs({ groupBy: 'workspace' }); redraw(); view.settle();
  assert.equal(copyEl('c2'), undefined, 'WorkSpace view: no copy for a missing row');
  viewAs({ groupBy: 'workspace-tree' }); redraw(); view.settle();
  assert.ok(copyEl('c2'), 'collapsed again in the tree: the copy is back');
  // The group expands: the copy is made again from the project's own row.
  expand();
  assert.ok(copyEl('c2').textContent.includes('c2 renamed'), 'expanded: the copy follows the drawn row again');
  assert.equal(noteOf(copyEl('c2')), 'in c');
  template.remove(); folder.remove(); parentRow.removeAttribute('class'); mem.delete('dsh.workspace.view.v5'); wsList = flat; redraw(); view.settle();
}

// Many pins: newest first at the top (copies included) and inside each parent; the others keep dsh's order.
for (const id of ['a', 'c3', 'c1']) pick(id);
view.settle();
assert.deepEqual(stored(), ['c1', 'c3', 'a', 'b', 'c2']);
assert.deepEqual(shown(list), ['c1', 'c3', 'a', 'b', 'c2', 'c', ''], 'every pinned project above every unpinned one, newest pin first');
assert.deepEqual(shown(group), ['c1', 'c3', 'c2']);
assert.deepEqual(['b', 'c1', 'c2'].map((id) => sectionOf(id).style.marginTop), ['', '', ''], 'in-group gaps: the first shown section is the first in the DOM');
assert.equal(sectionOf('a').style.marginTop, '4px', 'the DOM-first root section takes the gap when a newer pin stands above it');
assert.equal(copyEl('c1').style.marginTop, '0px', 'the first shown section (the newest pin copy) takes no gap');
assert.equal(copyEl('c3').style.marginTop, '', 'the other top copies keep dsh\'s 4px gap from the stylesheet');
assert.equal(copyEl('c2').style.marginTop, '', 'the oldest pin copy keeps dsh\'s 4px gap from the stylesheet');
pick('a'); view.settle();
assert.deepEqual(shown(list), ['c1', 'c3', 'b', 'c2', 'a', 'c', ''], 'unpin: back to dsh\'s place after the pinned ones');
pick('c1'); view.settle();
assert.deepEqual(shown(list), ['c3', 'b', 'c2', 'a', 'c', ''], 'unpin of a nested pin: its top copy goes too');
assert.equal(body.querySelectorAll('[data-composer-plus-pinned-copy="c1"]').length, 0, 'no top copy left for the unpinned project');

// A rename keeps the pin (the id stays); dsh draws a row again: the new section gets the order at once.
wsList = { ...wsList, items: wsList.items.map((item) => (item.workspaceId === 'b' ? { ...item, title: 'b renamed' } : item)) };
const old = sectionOf('b'); const fresh = section('b', 0, [], true); old.replaceWith(fresh); redraw(); out = view.settle();
assert.deepEqual(shown(list), ['c3', 'b', 'c2', 'a', 'c', ''], 'redrawn row keeps its place');
assert.equal(fresh.style.order !== '', true); assert.ok(marksOf(out).some((m) => m.host.parentElement === fresh.children[0].children[0]), 'the redrawn row gets the mark');

// dsh draws the nested pinned row again: the top copy is rebuilt from the new subtree (title, label, mark host).
const oldC2 = sectionOf('c2'); const freshC2 = section('c2', 1); oldC2.replaceWith(freshC2); redraw(); view.settle();
const copyC2b = list.children.find((el) => el.getAttribute('data-composer-plus-pinned-copy') === 'c2');
assert.ok(copyC2b, 'the top copy after the redraw');
assert.equal(copyC2b.querySelectorAll('[data-composer-plus-pinned-copy]').length, 0, 'the copy has no nested copy');
assert.equal(body.querySelectorAll('[data-composer-plus-project-pin]').length, 7, 'each real row keeps its mark host; the copy carries none');
assert.equal(copyC2b.querySelectorAll('[data-composer-plus-project-pin]').length, 0, 'no mark host inside the copy');
assert.equal(noteOf(copyC2b), 'in c', 'the rebuilt copy keeps the group label');

// A removed project: no row, no error; its id goes at the next change, only when the loaded list lacks it.
wsList = { phase: 'pending', items: [] };
pick('gone'); view.settle();
assert.ok(stored().includes('gone'), 'while the list loads, no pin is dropped');
assert.ok(stored().includes('c3'));
wsList = { phase: 'ready', items: [] };
pick('gone'); pick('gone'); view.settle();
assert.ok(stored().includes('c3'), 'an empty list drops nothing');
wsList = { phase: 'ready', items: ['a', 'b', 'c', 'c1', 'c2', 'c3'].map((workspaceId) => ({ workspaceId })) };
pick('gone'); pick('a'); view.settle();
assert.deepEqual(stored(), ['a', 'c3', 'b', 'c2'], 'unknown ids go when the loaded list lacks them');

// Another window: a storage event shows its pins; bad data gives no pins.
const fire = (key) => { for (const fn of winListeners.get('storage') ?? []) fn({ key }); };
assert.equal(winListeners.get('storage')?.size, 1, 'one storage listener while mounted');
mem.set(KEY, JSON.stringify(['c3'])); fire('other'); view.settle();
assert.deepEqual(shown(group), ['c3', 'c2', 'c1'], 'another key changes nothing');
fire(KEY); out = view.settle();
assert.deepEqual(shown(group), ['c3', 'c1', 'c2']); assert.deepEqual(shown(list), ['c3', 'a', 'b', 'c', '']);
assert.equal(body.querySelectorAll('[data-composer-plus-pinned-copy]').length, 1, 'the other window\'s nested pin gets its top copy');
mem.set(KEY, '[]'); fire(KEY); view.settle();
assert.equal(list.style.display, '', 'the root list is a block again');
assert.equal(body.querySelectorAll('[data-composer-plus-pinned-copy]').length, 0, 'no pins: no top copies');
mem.set(KEY, '{bad'); fire(KEY); view.settle();
assert.equal(styled().length, 0, 'bad stored data: no pins');
mem.set(KEY, JSON.stringify([7, 'c2', 'c2', null, ''])); fire(null); view.settle();
assert.deepEqual(pins.getSnapshot(), ['c2'], 'only project ids, each once');
// Blocked storage: the pin works on this page.
globalThis.localStorage = { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } };
pick('a'); view.settle();
assert.deepEqual(shown(list), ['a', 'c2', 'b', 'c', ''], 'the nested pin copy stands under the newest pin');
globalThis.localStorage = storage;

// Unmount: no style, mark host, top copy or listener left.
view.unmount();
assert.equal(styled().length, 0, 'unmount removes every inline style');
assert.equal(body.querySelectorAll('[data-composer-plus-project-pin]').length, 0, 'unmount removes the mark hosts');
assert.equal(body.querySelectorAll('[data-composer-plus-pinned-copy]').length, 0, 'unmount removes the top copies');
assert.equal(winListeners.get('storage')?.size, 0, 'unmount removes the storage listener');
assert.equal(docListeners.get('click')?.size ?? 0, 0, 'unmount removes the copy click listener');
assert.equal(docListeners.get('contextmenu')?.size ?? 0, 0, 'unmount removes the copy menu listener');
assert.equal(listSubs.size, 0, 'unmount stops watching dsh\'s workspaces list');
assert.equal(observer, null, 'unmount stops watching the sidebar');
// Switch off: the menu item and the overlay go.
off();
assert.equal(contributions.find((c) => c.id === 'composer-plus.project-pin'), undefined, 'switch off: no menu item');
assert.equal(opt.gone, true, 'switch off: the overlay goes');
// dsh before 0.2.2 (no contextMenus): no item, no error.
{ contributions.length = 0; load({ workspaces: scope.workspaces }); assert.equal(contributions.length, 0); }
console.log('project-pin checks passed');
