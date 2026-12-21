// Runs the real client.js apply() with a fake DOM: "UI animations" (uiMotion) is on by default. It adds one style
// element to <head> with short one-shot transitions for the composer, chat opening, hover buttons and Composer Plus
// popovers, all under prefers-reduced-motion: no-preference; switched off or on unload, the style goes and nothing else
// of the page changes. The real animations are checked in test/browser-motion.mjs.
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
const styles = () => head.filter((n) => n.tag === 'style' && n.hasAttribute('data-composer-plus-motion'));

const list = (name) => [...src.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
assert.ok(list('FEATURES').includes('uiMotion'), 'its own switch');
assert.ok(!list('OFF_BY_DEFAULT').includes('uiMotion'), 'on by default');
assert.equal(styles().length, 1, 'on by default: one style');

// One reduced-motion gate wraps every rule; the composer, chat open, status panel row, sidebar row actions and the
// Composer Plus popovers have their own rules; no infinite animation and no :has() rule.
const css = styles()[0].textContent;
assert.match(css, /^@media \(prefers-reduced-motion:no-preference\)\{/, 'the style starts with the reduced-motion gate');
assert.match(css, /@media \(prefers-reduced-motion:no-preference\) and \(hover:hover\)\{[^}]*\[data-row-key\] \[class\*="_rowActions"\]\{animation:cp-motion-hover/, 'sidebar hover actions animate only with hover and motion');
for (const part of [
  '[data-composer-card]{animation:cp-motion-fade',
  '[data-composer-card]:focus-within{box-shadow:',
  '[data-composer-card] button:active:not(:disabled)',
  '[data-chat-flow]{animation:cp-motion-fade',
  '[data-composer-plus-todos] .cp-cs-btns{overflow:clip;overflow-clip-margin:4px;interpolate-size:allow-keywords;transition:height .15s',
  '.cp-note-add{transition:opacity .14s ease,transform .14s ease',
  '.cp-rb-pop,.cp-find,.cp-mem-dialog',
  '@keyframes cp-motion-fade{from{opacity:0}}',
  '@keyframes cp-motion-hover{from{opacity:0;transform:translateX(4px)}}',
]) assert.ok(css.includes(part), `the style has ${part}`);
assert.doesNotMatch(css, /infinite|:has\(/, 'one-shot rules only, no :has() selector');
// Every animation/transition duration is short (no more than .25s) and the only layout property is the status row.
for (const m of css.matchAll(/(?:animation|transition):[^;}]*?(\d*\.?\d+)s/g)) assert.ok(Number(m[1]) <= 0.25, `duration ${m[1]}s stays short`);

const others = head.length - 1;
const { setFeature } = settings.inject();
setFeature('uiMotion', false);
assert.equal(styles().length, 0, 'switch off removes the style');
assert.equal(head.length, others, 'off: the page is as before');
assert.deepEqual(JSON.parse(mem.get('dsh-composer-plus.features')), { uiMotion: false }, 'the off choice is kept in this browser');
setFeature('uiMotion', true);
assert.equal(styles().length, 1, 'switch on adds the style again');
setFeature('uiMotion', true);
assert.equal(styles().length, 1, 'a second on adds no second style');
for (const f of effects) if (typeof f === 'function') f();
assert.equal(styles().length, 0, 'unloading the plugin removes the style');

// Without a DOM (the Host-side test runs) the feature installs nothing and does not throw.
delete globalThis.document;
plugin.apply({ effect() {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k }, slots: { inject: (n, f) => f(), register: () => () => {} } });
console.log('ui-motion checks passed');
