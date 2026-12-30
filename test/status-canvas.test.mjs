// Damon canvas view (tuval; like the "Sonsuz tuval" HTML mockup since 2026-11-25): the pure parts of client.js StatusCanvas.
// - canvasCols, canvasFit, canvasLayout: the islands around the Damon hub at (0, 0) get their sizes from the view: your
//   groups at the left, the work at the right, the reply cards above the hub, the summary below it; for many random contents
//   and views every island is in the view at 100%, at least 12 px from the others and from the hub.
// - canvasEdge: the line from the hub meets the island's near side (top island: its bottom, bottom island: its top).
// - canvasLine: the line to a side island goes through the lane beside the center column, under no island.
// - canvasZoom: the point under the pointer stays; the zoom stays in 25%–160% (the mockup's range).
// - canvasHome / canvasCenter: "Damon'a dön" puts the hub in the middle at 100% at every width.
// - canvasMode: far (<50%: counts only), near, close (>=95%: every line of a card).
// - readCanvas / writeCanvas: localStorage `dsh-composer-plus.status-canvas`, only the view and the version of the island
//   design; junk, an old `pos` and a view of another design read as nothing.
// - The cards in an island are smaller than in the side panel: 12 px text, 13 px titles, no label under 11 px.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
const src = read('client.js');
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__cv = { focusCanvasCard, TODOS_CSS, canvasCols, canvasFit, canvasLayout, canvasLine, canvasEdge, canvasBounds, canvasZoom, canvasCenter, canvasHome, canvasMode, readCanvas, writeCanvas, CANVAS_KEY };\n    ${ANCHOR}`));
mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
const { TODOS_CSS, canvasCols, canvasFit, canvasLayout, canvasLine, canvasEdge, canvasBounds, canvasZoom, canvasCenter, canvasHome, canvasMode, readCanvas, writeCanvas, CANVAS_KEY } = globalThis.__cv;
const islandCss = TODOS_CSS.match(/\.cp-cv-isl\{([^}]+)\}/)[1];
for (const rule of ['overflow-y:auto', 'overscroll-behavior:contain', 'box-sizing:border-box']) assert.ok(islandCss.includes(rule), rule);
assert.equal(CANVAS_KEY, 'dsh-composer-plus.status-canvas');
// Text sizes (Furkan, 2026-12-23: one card title filled an island): the island's rules come after the rules that it shares
// with the side panel, and the side panel and the chat keep their size.
{
  const size = (sel) => { const all = [...TODOS_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].endsWith(sel) && !m[1].includes('data-zoom')); return Number(/font-size:(\d+)px/.exec(all.at(-1)?.[2] ?? '')?.[1]); };
  assert.deepEqual(['.cp-cv-ih b', '.cp-cv-isl .cp-cs-title', '.cp-cv-isl .cp-cs-card', '.cp-cv-isl .cp-rc', '.cp-cv-isl .cp-rc-q', '.cp-cv-isl :is(.cp-rc-body,.cp-rc-details>div)>*', '.cp-cv-hub b'].map(size), [14, 13, 12, 12, 13, 12, 18], 'compact text in the islands and the hub');
  assert.equal(size(':is(.cp-cv-isl,.cp-cv-side) .cp-cs-title'), 15, 'the side panel keeps its size');
  assert.deepEqual(['.cp-cv-isl .cp-st-sub', '.cp-cv-isl :is(.cp-cs-label,.cp-cs-tag)', '.cp-cv-isl .cp-rc-new', '.cp-cv-isl .cp-rc-tag'].map(size), [12, 11, 11, 11], 'a sub line is body text; no label is under 11 px');
  for (const m of TODOS_CSS.matchAll(/\.cp-cv-isl[^{}]*\{[^{}]*font-size:(\d+)px/g)) assert.ok(Number(m[1]) >= 11, `no text under 11 px in an island: ${m[0]}`);
  assert.ok(TODOS_CSS.indexOf('.cp-cv-isl .cp-cs-title{') > TODOS_CSS.indexOf(':is(.cp-cv-isl,.cp-cv-side) .cp-cs-title{'), 'the island rule wins over the shared rule');
  assert.doesNotMatch(TODOS_CSS, /\.cp-cv-side[^{}]*\.cp-rc[^{}]*\{[^}]*font-size/, 'a reply card in the side panel keeps its size');
}

{
  const calls = [];
  globalThis.__cv.focusCanvasCard({ focus: (opts) => calls.push(opts), scrollIntoView: (opts) => calls.push(opts) });
  assert.deepEqual(calls, [{ preventScroll: true }, { block: 'nearest', inline: 'nearest', container: 'nearest' }], 'restore focus and reveal the card inside its island');
}

// canvasCols: the side columns take what the center column and the two lanes (28 px each) leave, 12 px from the edges.
for (const w of [720, 820, 1012, 1236, 1448, 1672]) {
  const c = canvasCols(w);
  assert.ok(c.center >= 200 && c.center <= 380 && c.side >= 200 && c.side <= 520, `${w}px: ${JSON.stringify(c)}`);
  assert.ok(2 * (c.side + 28 + 12) + c.center <= w, `${w}px: the columns are inside the view`);
}
assert.deepEqual(canvasCols(0), canvasCols(720), 'a view smaller than 720 px keeps the layout of 720 px');
// canvasFit: a low island keeps its height, the higher ones share the rest; the end of a part comes from `snap`.
{
  assert.deepEqual(canvasFit({ onay: 100, senden: 90, sorun: 80 }, 700), { sorun: 80, senden: 90, onay: 100 }, 'all content shows');
  const room = 700 - 24 - 24;
  assert.deepEqual(canvasFit({ onay: 100, senden: 3000, sorun: 3000 }, 700), { onay: 100, senden: (room - 100) / 2, sorun: (room - 100) / 2 }, 'equal parts of the rest');
  assert.deepEqual(canvasFit({ senden: 3000, sorun: 3000 }, 700, (key, cap) => (key === 'senden' ? cap - 30 : cap)), { senden: 302, sorun: 362 }, 'the next island gets the height that the snap left');
  assert.deepEqual(canvasFit({ updates: 3000, ozet: 3000 }, 700), { updates: 262, ozet: 164 }, 'above the hub; below it, over the zoom buttons and the minimap');
}
// canvasLayout: the places around the hub.
{
  const p = canvasLayout({ onay: 100, senden: 200, sorun: 80, suruyor: 150, bitti: 120, kararlar: 60, updates: 200, ozet: 90 }, 1012, 700);
  const { center, side } = canvasCols(1012); const edge = center / 2 + 28;
  for (const k of ['onay', 'senden', 'sorun']) assert.deepEqual([p[k].x, p[k].w], [-edge - side, side], `${k}: the left column`);
  for (const k of ['suruyor', 'bitti', 'kararlar']) assert.deepEqual([p[k].x, p[k].w], [edge, side], `${k}: the right column`);
  assert.ok(p.onay.y < p.senden.y && p.senden.y < p.sorun.y, 'left: Onay, Senden, Sorun from the top');
  assert.ok(p.suruyor.y < p.bitti.y && p.bitti.y < p.kararlar.y, 'right: Sürüyor, Bugün bitti, Kararlar from the top');
  assert.deepEqual(p.updates, { x: -center / 2, y: -276, w: center, h: 200, grow: 0, side: 't' }, 'the reply cards above the hub, growing up');
  assert.deepEqual(p.ozet, { x: -center / 2, y: 76, w: center, h: 90, grow: 74, side: 'b' }, 'the summary below the hub');
  const mid = (k1, k2) => (p[k1].y + p[k2].y + p[k2].h) / 2;
  assert.equal(mid('onay', 'sorun'), 0, 'the left column is centered at the hub');
  assert.equal(mid('suruyor', 'kararlar'), 0, 'the right column is centered at the hub');
  assert.deepEqual(Object.keys(canvasLayout({ onay: 100 }, 1012, 700)), ['onay'], 'an island without a height has no place');
  const two = canvasLayout({ onay: 100, sorun: 50 }, 1012, 700); assert.equal(two.sorun.y - (two.onay.y + 100), 12 + two.onay.grow, 'a missing island leaves no gap');
}
// Random contents and views: every island is in the view, at least 12 px from the others and from the hub (a 128 px circle),
// also when an island grows by the button row of a card (`grow`).
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
for (let run = 0; run < 400; run++) {
  const w = 720 + Math.floor(rnd() * 1300); const h = 500 + Math.floor(rnd() * 700); const natural = {};
  for (const k of ['onay', 'senden', 'sorun', 'suruyor', 'bitti', 'kararlar', 'updates', 'ozet']) if (rnd() < 0.8) natural[k] = 60 + Math.floor(rnd() * (rnd() < 0.5 ? 100 : 3000));
  for (const [k, v] of Object.entries(canvasFit(natural, h))) assert.ok(v >= Math.min(60, natural[k]), `run ${run}: ${k} gets only ${v} px in ${w}x${h}`);
  // The end of a part can take up to one line or button row (30 px) off the height that the island gets.
  const p = canvasLayout(canvasFit(natural, h, (_, cap) => cap - Math.floor(rnd() * 30)), w, h); const list = Object.entries(p);
  assert.deepEqual(Object.keys(p).sort(), Object.keys(natural).sort(), 'every island with a height has a place');
  for (const [i, [ka, a]] of list.entries()) {
    assert.ok(a.x >= -w / 2 + 12 && a.x + a.w <= w / 2 - 12 && a.y >= -h / 2 + 12 && a.y + a.h + a.grow <= h / 2 - 12, `run ${run}: ${ka} ${JSON.stringify(a)} is not in the ${w}x${h} view`);
    assert.ok(a.h > Math.min(60, natural[ka]) - 30, `run ${run}: ${ka} is only ${a.h} px high`);
    assert.ok(a.x + a.w <= -76 || a.x >= 76 || a.y + a.h <= -76 || a.y >= 76, `run ${run}: ${ka} is too near to the hub`);
    if (ka === 'ozet') assert.ok(a.y + a.h + a.grow <= h / 2 - 12 - 86 - 12, `run ${run}: the summary is over the zoom buttons`);
    for (const [kb, b] of list.slice(i + 1)) {
      const apart = a.x + a.w + 12 <= b.x || b.x + b.w + 12 <= a.x || a.y + a.h + a.grow + 12 <= b.y || b.y + b.h + b.grow + 12 <= a.y;
      assert.ok(apart, `run ${run}: ${ka} ${JSON.stringify(a)} is too near to ${kb} ${JSON.stringify(b)}`);
    }
  }
  const b = canvasBounds(p);
  for (const o of [...Object.values(p), { x: -64, y: -64, w: 128, h: 128 }]) assert.ok(o.x >= b.x && o.y >= b.y && o.x + o.w <= b.x + b.w && o.y + o.h <= b.y + b.h, 'the bounds hold every island and the hub');
}
// canvasLine: straight up and down; to a side island along the hub's height, then in the lane beside the center column.
{
  assert.equal(canvasLine([0, -76]), 'M0 0L0 -76'); assert.equal(canvasLine([-150, 0]), 'M0 0L-150 0');
  assert.equal(canvasLine([150, 200]), 'M0 0H126Q136 0 136 10V190Q136 200 146 200H150');
  assert.equal(canvasLine([-150, -200]), 'M0 0H-126Q-136 0 -136 -10V-190Q-136 -200 -146 -200H-150');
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
  for (const junk of ['{', '42', 'null', '[]', '{"v":3,"view":null}', '{"v":3,"view":{"x":1,"y":2,"k":9}}', '{"v":3,"view":{"x":1,"y":null,"k":1}}', '{"v":3,"view":{"x":1,"y":2,"k":0.1}}']) {
    mem.set(CANVAS_KEY, junk);
    assert.deepEqual(readCanvas(), { view: null }, `junk reads as empty: ${junk}`);
  }
  for (const old of ['{"view":{"x":1,"y":2,"k":1.19}}', '{"v":1,"view":{"x":1,"y":2,"k":1.19}}', '{"v":"3","view":{"x":1,"y":2,"k":1.19}}', '{"v":2,"view":{"x":420,"y":330,"k":1.13}}']) {
    mem.set(CANVAS_KEY, old);
    assert.deepEqual(readCanvas(), { view: null }, `a zoom of an older island design is not used again: ${old}`);
  }
  mem.set(CANVAS_KEY, '{"v":3,"view":{"x":1,"y":2,"k":0.5},"pos":{"a":{"x":3,"y":4}}}');
  assert.deepEqual(readCanvas(), { view: { x: 1, y: 2, k: 0.5 } }, 'the saved view stays; card places are left out');
  writeCanvas({ x: 5, y: 6, k: 1.2 });
  assert.deepEqual(JSON.parse(mem.get(CANVAS_KEY)), { v: 3, view: { x: 5, y: 6, k: 1.2 } }, 'only the view is written');
  assert.deepEqual(readCanvas(), { view: { x: 5, y: 6, k: 1.2 } }, 'and read again');
  const blocked = globalThis.localStorage.setItem; globalThis.localStorage.setItem = () => { throw Error('quota'); };
  writeCanvas({ x: 1, y: 1, k: 1 }); globalThis.localStorage.setItem = blocked; // no throw
}
console.log('status-canvas: ok');
