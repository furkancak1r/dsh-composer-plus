// Damon canvas view (tuval; like the "Sonsuz tuval" HTML mockup since 2026-11-25): the pure parts of client.js StatusCanvas.
// - canvasLayout: the islands around the Damon hub at (0, 0): your groups at the left, the work at the right, the reply
//   cards above the hub, the summary below it; no two islands overlap and none covers the hub, for many random heights.
// - canvasEdge: the line from the hub meets the island's near side (top island: its bottom, bottom island: its top).
// - canvasZoom: the point under the pointer stays; the zoom stays in 25%–160% (the mockup's range).
// - canvasHome / canvasCenter: "Damon'a dön" puts the hub in the middle at 100% at every width.
// - canvasMode: far (<50%: counts only), near, close (>=95%: every line of a card).
// - readCanvas / writeCanvas: localStorage `dsh-composer-plus.status-canvas`, only the view and the version of the island
//   design; junk, an old `pos` and a view of another design read as nothing.
// - The cards in an island are smaller than in the side panel: an island is only 280 × 180 px.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
const src = read('client.js');
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__cv = { focusCanvasCard, TODOS_CSS, canvasLayout, canvasEdge, canvasBounds, canvasZoom, canvasCenter, canvasHome, canvasMode, readCanvas, writeCanvas, CANVAS_KEY };\n    ${ANCHOR}`));
mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
const { TODOS_CSS, canvasLayout, canvasEdge, canvasBounds, canvasZoom, canvasCenter, canvasHome, canvasMode, readCanvas, writeCanvas, CANVAS_KEY } = globalThis.__cv;
const islandCss = TODOS_CSS.match(/\.cp-cv-isl\{([^}]+)\}/)[1];
for (const rule of ['max-height:180px', 'overflow-y:auto', 'overscroll-behavior:contain', 'box-sizing:border-box']) assert.ok(islandCss.includes(rule), rule);
assert.equal(CANVAS_KEY, 'dsh-composer-plus.status-canvas');
// Text sizes (Furkan, 2026-12-23: one card title filled an island): the island's rules come after the rules that it shares
// with the side panel, and the side panel and the chat keep their size.
{
  const size = (sel) => { const all = [...TODOS_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].endsWith(sel) && !m[1].includes('data-zoom')); return Number(/font-size:(\d+)px/.exec(all.at(-1)?.[2] ?? '')?.[1]); };
  assert.deepEqual(['.cp-cv-ih b', '.cp-cv-isl .cp-cs-title', '.cp-cv-isl .cp-cs-card', '.cp-cv-isl .cp-rc', '.cp-cv-isl .cp-rc-q', '.cp-cv-isl :is(.cp-rc-body,.cp-rc-details>div)>*', '.cp-cv-hub b'].map(size), [14, 13, 12, 12, 13, 12, 18], 'compact text in the islands and the hub');
  assert.equal(size(':is(.cp-cv-isl,.cp-cv-side) .cp-cs-title'), 15, 'the side panel keeps its size');
  assert.ok(TODOS_CSS.indexOf('.cp-cv-isl .cp-cs-title{') > TODOS_CSS.indexOf(':is(.cp-cv-isl,.cp-cv-side) .cp-cs-title{'), 'the island rule wins over the shared rule');
  assert.doesNotMatch(TODOS_CSS, /\.cp-cv-side[^{}]*\.cp-rc[^{}]*\{[^}]*font-size/, 'a reply card in the side panel keeps its size');
}

{
  const calls = [];
  globalThis.__cv.focusCanvasCard({ focus: (opts) => calls.push(opts), scrollIntoView: (opts) => calls.push(opts) });
  assert.deepEqual(calls, [{ preventScroll: true }, { block: 'nearest', inline: 'nearest', container: 'nearest' }], 'restore focus and reveal the card inside its island');
}

// canvasLayout: the mockup's places.
{
  const p = canvasLayout({ onay: 100, senden: 200, sorun: 80, suruyor: 150, bitti: 120, kararlar: 60, updates: 300, ozet: 90 });
  for (const k of ['onay', 'senden', 'sorun']) assert.equal(p[k].x, -420, `${k}: the left column`);
  for (const k of ['suruyor', 'bitti', 'kararlar']) assert.equal(p[k].x, 140, `${k}: the right column`);
  assert.ok(p.onay.y < p.senden.y && p.senden.y < p.sorun.y, 'left: Onay, Senden, Sorun from the top');
  assert.ok(p.suruyor.y < p.bitti.y && p.bitti.y < p.kararlar.y, 'right: Sürüyor, Bugün bitti, Kararlar from the top');
  assert.deepEqual(p.updates, { x: -140, y: -374, w: 280, h: 300, side: 't' }, 'the reply cards above the hub, growing up');
  assert.deepEqual(p.ozet, { x: -140, y: 74, w: 280, h: 90, side: 'b' }, 'the summary below the hub');
  const mid = (k1, k2) => (p[k1].y + p[k2].y + p[k2].h) / 2;
  assert.equal(mid('onay', 'sorun'), 0, 'the left column is centered at the hub');
  assert.equal(mid('suruyor', 'kararlar'), 0, 'the right column is centered at the hub');
  assert.deepEqual(Object.keys(canvasLayout({ onay: 100 })), ['onay'], 'an island without a height has no place');
  assert.deepEqual(canvasLayout({ onay: 100, sorun: 50 }).sorun.y, -(100 + 10 + 50) / 2 + 100 + 10, 'a missing island leaves no gap');
}
// Random heights: no overlap, the hub (a 128 px circle) stays free.
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
for (let run = 0; run < 300; run++) {
  const heights = {};
  for (const k of ['onay', 'senden', 'sorun', 'suruyor', 'bitti', 'kararlar', 'updates', 'ozet']) if (rnd() < 0.8) heights[k] = 60 + Math.floor(rnd() * 1400);
  const p = canvasLayout(heights); const list = Object.entries(p);
  assert.deepEqual(Object.keys(p).sort(), Object.keys(heights).sort(), 'every island with a height has a place');
  for (const [i, [ka, a]] of list.entries()) {
    assert.ok(a.x + a.w <= -64 || a.x >= 64 || a.y + a.h <= -64 || a.y >= 64, `run ${run}: ${ka} covers the hub`);
    for (const [kb, b] of list.slice(i + 1)) {
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      assert.ok(apart, `run ${run}: ${ka} ${JSON.stringify(a)} overlaps ${kb} ${JSON.stringify(b)}`);
    }
  }
  const b = canvasBounds(p);
  for (const o of [...Object.values(p), { x: -64, y: -64, w: 128, h: 128 }]) assert.ok(o.x >= b.x && o.y >= b.y && o.x + o.w <= b.x + b.w && o.y + o.h <= b.y + b.h, 'the bounds hold every island and the hub');
}
// The compact layout fits a typical chat body at 100%: 280 px islands, 180 px tall (the CSS cap), all islands and the hub.
{
  const h = { onay: 180, senden: 180, sorun: 180, suruyor: 180, bitti: 180, kararlar: 180, updates: 180, ozet: 180 };
  const b = canvasBounds(canvasLayout(h));
  assert.ok(b.w <= 900, `width ${b.w} fits a chat body`);
  assert.ok(b.h <= 600, `height ${b.h} fits a chat body without growing upward`);
}
// canvasEdge: the near side, at the asked height inside the island (28 px from its corners).
{
  const left = { x: -420, y: -100, w: 280, h: 200, side: 'l' }; const right = { x: 140, y: 0, w: 280, h: 100, side: 'r' };
  assert.deepEqual(canvasEdge(left), [-140, 0], 'left: its right side, its middle');
  assert.deepEqual(canvasEdge(right, 1000), [140, 72], 'right: its left side, at most 28 px from the bottom');
  assert.deepEqual(canvasEdge({ x: -140, y: -500, w: 280, h: 340, side: 't' }), [0, -160], 'top: its bottom');
  assert.deepEqual(canvasEdge({ x: -140, y: 74, w: 280, h: 90, side: 'b' }), [0, 74], 'bottom: its top');
}
// canvasZoom: the point under the pointer stays where it was; 25%–160%.
{
  const v = { x: 120, y: -40, k: 1 };
  const z = canvasZoom(v, 1.5, 300, 200);
  const world = (view, px, py) => [(px - view.x) / view.k, (py - view.y) / view.k];
  assert.deepEqual(world(z, 300, 200).map((n) => Math.round(n * 1e6)), world(v, 300, 200).map((n) => Math.round(n * 1e6)), 'the point stays');
  assert.equal(z.k, 1.5);
  assert.equal(canvasZoom(v, 100, 0, 0).k, 1.6, 'at most 160%'); assert.equal(canvasZoom(v, 0.001, 0, 0).k, 0.25, 'at least 25%');
}
// canvasHome / canvasCenter: the hub in the middle.
{
  for (const w of [500, 700, 1000, 1200, 1920]) {
    assert.deepEqual(canvasHome(w, 800), { x: w / 2, y: 400, k: 1 }, `${w}px: center the hub at 100%`);
  }
  const c = canvasCenter(320, 100, 1, 1000, 600); assert.deepEqual([(500 - c.x) / c.k, (300 - c.y) / c.k], [320, 100], 'the asked point in the middle');
  assert.equal(canvasCenter(0, 0, 9, 1000, 600).k, 1.6, 'center keeps the zoom range');
}
// canvasMode: the mockup's three levels.
assert.deepEqual([0.25, 0.49, 0.5, 0.94, 0.95, 1.6].map(canvasMode), ['far', 'far', 'near', 'near', 'close', 'close']);
// readCanvas / writeCanvas: only the view.
{
  assert.deepEqual(readCanvas(), { view: null }, 'nothing saved');
  for (const junk of ['{', '42', 'null', '[]', '{"v":2,"view":null}', '{"v":2,"view":{"x":1,"y":2,"k":9}}', '{"v":2,"view":{"x":1,"y":null,"k":1}}', '{"v":2,"view":{"x":1,"y":2,"k":0.1}}']) {
    mem.set(CANVAS_KEY, junk);
    assert.deepEqual(readCanvas(), { view: null }, `junk reads as empty: ${junk}`);
  }
  for (const old of ['{"view":{"x":1,"y":2,"k":1.19}}', '{"v":1,"view":{"x":1,"y":2,"k":1.19}}', '{"v":"2","view":{"x":1,"y":2,"k":1.19}}']) {
    mem.set(CANVAS_KEY, old);
    assert.deepEqual(readCanvas(), { view: null }, `a zoom of an older island design is not used again: ${old}`);
  }
  mem.set(CANVAS_KEY, '{"v":2,"view":{"x":1,"y":2,"k":0.5},"pos":{"a":{"x":3,"y":4}}}');
  assert.deepEqual(readCanvas(), { view: { x: 1, y: 2, k: 0.5 } }, 'the saved view stays; card places are left out');
  writeCanvas({ x: 5, y: 6, k: 1.2 });
  assert.deepEqual(JSON.parse(mem.get(CANVAS_KEY)), { v: 2, view: { x: 5, y: 6, k: 1.2 } }, 'only the view is written');
  assert.deepEqual(readCanvas(), { view: { x: 5, y: 6, k: 1.2 } }, 'and read again');
  const blocked = globalThis.localStorage.setItem; globalThis.localStorage.setItem = () => { throw Error('quota'); };
  writeCanvas({ x: 1, y: 1, k: 1 }); globalThis.localStorage.setItem = blocked; // no throw
}
console.log('status-canvas: ok');
