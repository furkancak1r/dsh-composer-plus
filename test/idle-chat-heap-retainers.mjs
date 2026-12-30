// Reads a V8 heap snapshot and tells what holds the objects of one class. Used by `test/idle-chat-heap.mjs --retainers`.
// It gives class names, field names (60 characters at most), patterns of regular expressions and code positions, but not the
// text of a string value. A field name can be text of a chat, so use it only on the snapshot of a test dsh.
import { readFile } from 'node:fs/promises';

export async function readSnapshot(file) {
  const { snapshot: { meta }, nodes, edges, strings, locations } = JSON.parse(await readFile(file, 'utf8'));
  const N = meta.node_fields.length; const E = meta.edge_fields.length; const L = meta.location_fields.length;
  const [TYPE, NAME, ID, EDGES] = ['type', 'name', 'id', 'edge_count'].map((field) => meta.node_fields.indexOf(field));
  const nodeTypes = meta.node_types[0]; const edgeTypes = meta.edge_types[0];
  const count = nodes.length / N;
  const first = new Uint32Array(count + 1);
  for (let n = 0; n < count; n++) first[n + 1] = first[n] + nodes[n * N + EDGES];
  const typeOf = (n) => nodeTypes[nodes[n * N + TYPE]];
  const nameOf = (n) => strings[nodes[n * N + NAME]];
  const edgeOf = (e) => {
    const type = edgeTypes[edges[e * E]]; const name = edges[e * E + 1];
    return { type, name: type === 'element' || type === 'hidden' ? `[${name}]` : strings[name], to: edges[e * E + 2] / N };
  };
  /** False for an edge that does not keep its target: a weak edge, and the edge of a WeakMap table to a value (the key keeps it). */
  const holds = (from, e) => {
    const type = edgeTypes[edges[e * E]];
    if (type === 'weak') return false;
    if (type !== 'internal') return true;
    const key = /part of key .*?@(\d+)\) -> value /.exec(strings[edges[e * E + 1]])?.[1];
    return key === undefined || Number(key) === nodes[from * N + ID];
  };
  const target = (n, name) => { for (let e = first[n]; e < first[n + 1]; e++) { const edge = edgeOf(e); if (edge.name === name) return edge.to; } };
  const places = new Map();
  const [OBJECT, LINE] = ['object_index', 'line'].map((field) => meta.location_fields.indexOf(field));
  for (let i = 0; i < locations.length; i += L) places.set(locations[i + OBJECT] / N, locations[i + LINE] + 1);
  /** The file and line of a function, when the snapshot has them. */
  const place = (n) => {
    const shared = target(n, 'shared'); const script = shared === undefined ? undefined : target(shared, 'script');
    const name = script === undefined ? undefined : target(script, 'name');
    const file = name === undefined ? undefined : nameOf(name).replace(/^.*\/node_modules\//, '').replace(/^.*\/test\//, 'test/');
    return file ? `${file}:${places.get(n) ?? '?'}` : undefined;
  };
  const label = (n) => {
    const type = typeOf(n);
    if (/string/.test(type)) return '(string)';
    if (type === 'closure') return `${nameOf(n) || '(anonymous)'}() at ${place(n) ?? '?'}`;
    return nameOf(n).slice(0, 80) || `(${type})`;
  };
  const instances = (name) => { const found = []; for (let n = 0; n < count; n++) if (typeOf(n) === 'object' && nameOf(n) === name) found.push(n); return found; };
  /** The shortest strong path from the root to each node. `cut(from, edge)` leaves an edge out. */
  const reach = (cut = () => false) => {
    const via = new Int32Array(count).fill(-1); const parent = new Int32Array(count).fill(-1);
    const queue = new Uint32Array(count); let head = 0; let tail = 1; parent[0] = 0;
    while (head < tail) {
      const n = queue[head++];
      for (let e = first[n]; e < first[n + 1]; e++) {
        const to = edges[e * E + 2] / N;
        if (parent[to] !== -1 || !holds(n, e) || cut(n, edgeOf(e))) continue;
        parent[to] = n; via[to] = e; queue[tail++] = to;
      }
    }
    return {
      reached: (n) => parent[n] !== -1,
      path(n) { const steps = []; for (; n !== 0; n = parent[n]) steps.unshift({ from: parent[n], edge: edgeOf(via[n]).name, to: n }); return steps; },
    };
  };
  const out = (n) => { const found = []; for (let e = first[n]; e < first[n + 1]; e++) if (holds(n, e)) found.push(edgeOf(e)); return found; };
  return { instances, label, out, reach };
}

/** One line for each step of a path, without the numbers of the objects. */
const pathText = (snapshot, steps) => steps.map(({ edge, to }) => `.${/part of key/.test(edge) ? '(WeakMap value)' : edge.slice(0, 60)} → ${snapshot.label(to)}`).join('\n    ');

/**
 * Each holder of the objects of one class: the shortest path, then the next one with that holder left out, until none is
 * left. The holder is the object that has the async context of the chat (a timer, a socket, a file watcher), else the last
 * object with a name before the held one. It is never a list of V8 such as (Global handles): without that list, all its other
 * holders would be lost too. `functions` are the functions that the holder reaches first: they show whose code made it.
 */
export function holdersOf(snapshot, className, limit = 200) {
  const left = new Set(); const groups = new Map();
  const named = (step) => step && !/^\(.*\)$/.test(snapshot.label(step.to));
  for (let i = 0; ; i++) {
    const { reached, path } = snapshot.reach((from, { to }) => left.has(to) || left.has(from));
    const held = snapshot.instances(className).filter(reached);
    if (!held.length) return [...groups.values()];
    if (i === limit) throw Error(`${className} has more than ${limit} holders`);
    const steps = held.map(path).sort((a, b) => a.length - b.length)[0];
    const frame = steps.findIndex(({ to }) => snapshot.label(to) === 'AsyncContextFrame');
    const holder = (frame < 0 ? steps.slice(0, -1).findLast(named) ?? steps.at(-1) : named(steps[frame - 1]) ? steps[frame - 1] : steps[frame]).to;
    left.add(holder);
    const functions = new Set(); const seen = new Set([holder]); let row = [holder];
    for (let depth = 0; depth < 5 && functions.size < 6; depth++) {
      const next = [];
      for (const n of row) for (const { name, to } of snapshot.out(n)) {
        if (seen.has(to) || seen.size > 3000 || /^_idle(Next|Prev)$|^__proto__$|^map$/.test(name) || /AsyncContextFrame|\(object shape\)/.test(snapshot.label(to))) continue;
        seen.add(to); next.push(to);
        const text = snapshot.label(to); if (/\(\) at (?!\?|node:|wasm:)/.test(text)) functions.add(text);
      }
      row = next;
    }
    const kind = snapshot.label(holder); const names = [...functions].slice(0, 6);
    const key = `${kind} ${names}`; const group = groups.get(key) ?? { kind, count: 0, held: held.length, path: pathText(snapshot, steps), functions: names };
    group.count++; groups.set(key, group);
  }
}
