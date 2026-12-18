// Runs the real client.js apply() with a fake DOM: "Light running spinners" (lightSpinners) is on by default. It adds one
// style element to <head> that keeps the arc of dsh's running spinner still; switched off or on unload, the style goes and
// nothing else of the page changes. The CPU effect is measured in a real dsh by test/browser-idle-cpu.mjs.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
const head = [];
const el = (tag) => {
  const attrs = new Map();
  return { tag, textContent: '', setAttribute: (k, v) => attrs.set(k, v), hasAttribute: (k) => attrs.has(k), remove() { const i = head.indexOf(this); if (i >= 0) head.splice(i, 1); } };
};
globalThis.document = { createElement: el, head: { append: (node) => head.push(node) } };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
eval(src);
const plugin = mod.factory((n) => (n === 'react' ? { createElement: (t, p, ...c) => ({ t, p, c }) } : {}));
const effects = []; let settings;
plugin.apply({ effect: (f) => { effects.push(f()); }, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject: (n, f) => f(), register: (o) => { if (o.id === 'composer-plus') settings = o; return () => {}; } } });
const styles = () => head.filter((n) => n.tag === 'style' && n.hasAttribute('data-composer-plus-light-spinners'));

const list = (name) => [...src.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
assert.ok(list('FEATURES').includes('lightSpinners'), 'its own switch');
assert.ok(!list('OFF_BY_DEFAULT').includes('lightSpinners'), 'on by default');
assert.equal(styles().length, 1, 'on by default: one style');

// The rules find dsh's StateDot spinner by its markup (no hashed class name) and touch only the arcs: the SVG arc (the
// last circle) stops in the shape of dsh's own reduced-motion rule, and on span spinners (dsh 0.2.3-alpha.4 and later) the
// two clipped arc spans stop breathing while the rotor still turns (the rotation is not changed).
const css = styles()[0].textContent;
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), decl: Object.fromEntries(m[2].split(';').map((d) => d.split(':').map((s) => s.trim())).filter(([k]) => k)) }));
assert.deepEqual(rules, [
  { sel: 'svg[data-state="ongoing"][viewBox="0 0 24 24"] > g > circle:last-child', decl: { animation: 'none', 'stroke-dasharray': '18 150', 'stroke-dashoffset': '-3' } },
  { sel: 'span[data-state="ongoing"] span[data-side] > span[class]', decl: { animation: 'none' } },
], 'the SVG arc is still, in dsh\'s reduced-motion shape; the span arcs stop breathing');
assert.doesNotMatch(css, /_spinner|transform|rotate/, 'no hashed class name, and the rotation is not changed');

const others = head.length - 1;
const { setFeature } = settings.inject();
setFeature('lightSpinners', false);
assert.equal(styles().length, 0, 'switch off removes the style');
assert.equal(head.length, others, 'off: the page is as before');
assert.deepEqual(JSON.parse(mem.get('dsh-composer-plus.features')), { lightSpinners: false }, 'the off choice is kept in this browser');
setFeature('lightSpinners', true);
assert.equal(styles().length, 1, 'switch on adds the style again');
setFeature('lightSpinners', true);
assert.equal(styles().length, 1, 'a second on adds no second style');
for (const f of effects) if (typeof f === 'function') f();
assert.equal(styles().length, 0, 'unloading the plugin removes the style');

// Without a DOM (the Host-side test runs) the feature installs nothing and does not throw.
delete globalThis.document;
plugin.apply({ effect() {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k }, slots: { inject: (n, f) => f(), register: () => () => {} } });
console.log('light-spinners checks passed');
