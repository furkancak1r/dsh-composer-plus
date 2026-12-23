// Project memory default (owner, 2026-12-23): on when memory.json is missing, for a new or an existing user, and the
// default alone writes nothing to disk. A saved {"on": false} stays off, even when the feature was on before. A broken
// memory.json is off, because the lost choice can be an off.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MEMORY_PATH, MEMORY_SUGGEST_AUTO_PATH, installMemory } from '../index.js';

const root = await mkdtemp(join(tmpdir(), 'cp-memdefault-'));
try {
  const routes = new Map();
  const sections = new Map();
  const registered = [];
  let injects = 0;
  const ctx = { on: () => {}, effect: () => {}, get: () => undefined, logger: { warn: () => {} }, connection: { fetch: { register: (r) => routes.set(r.path, r) } },
    sessionQuery: { observeSession: async () => ({ events: [] }) },
    inject: (deps, setup) => { injects++; const offs = []; setup({ tools: { register: (t) => { registered.push(t.name); offs.push(() => registered.splice(registered.indexOf(t.name), 1)); } }, systemPrompt: { section: (s) => { sections.set(s.name, s); offs.push(() => sections.delete(s.name)); } } }); return { dispose: () => { injects--; offs.forEach((f) => f()); } }; } };
  const call = async (body) => (await routes.get(MEMORY_PATH).fetch(new Request(`http://h${MEMORY_PATH}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) }))).json();
  const storage = (home) => join(home, 'storages/dsh-composer-plus');
  const saved = (home) => readFile(join(storage(home), 'memory.json'), 'utf8').then((t) => JSON.parse(t), () => undefined);
  const filesOf = async (dir) => (await readdir(dir, { recursive: true }).catch(() => [])).sort();

  // 1. A new home, no file: on; the default alone writes nothing (no memory.json, no memory folder).
  const fresh = join(root, 'fresh');
  const m1 = installMemory(ctx, fresh); await m1.ready;
  assert.equal((await call()).on, true, 'no file: the memory is on');
  assert.equal(sections.has('composer-plus:memory'), true, 'no file: the prompt section starts');
  assert.deepEqual([...registered].sort(), ['memory_forget', 'memory_recall', 'memory_remember'], 'no file: the three tools start');
  assert.equal(await saved(fresh), undefined, 'the default alone writes no memory.json');
  assert.equal(await readFile(join(storage(fresh), 'memory.json'), 'utf8').catch(() => undefined), undefined, 'no settings folder created by the default');
  assert.deepEqual(await filesOf(join(storage(fresh), 'memory')), [], 'nothing written under the memory folder');
  // 2. The user switches it off: the file says so, and the next start keeps it off with nothing started.
  await call({ on: false });
  assert.deepEqual(await saved(fresh), { on: false });
  assert.equal(sections.size, 0, 'off: the section goes'); assert.equal(registered.length, 0, 'off: the tools go');
  const m2 = installMemory(ctx, fresh); await m2.ready;
  assert.equal((await call()).on, false, 'a saved off stays off');
  assert.equal(injects, 0, 'saved off: nothing is injected');
  assert.equal(sections.size, 0, 'saved off: no section'); assert.equal(registered.length, 0, 'saved off: no tools');
  assert.deepEqual(await filesOf(join(storage(fresh), 'memory')), [], 'saved off: the memory folder stays empty');
  // 3. A user who had Composer Plus before (its storage folder is there, no memory.json): also on, and nothing written.
  const old = join(root, 'old'); await mkdir(storage(old), { recursive: true });
  const m3 = installMemory(ctx, old); await m3.ready;
  assert.equal((await call()).on, true, 'an earlier user with no memory.json is on');
  assert.equal(await saved(old), undefined, 'nothing written for an earlier user');
  assert.equal(sections.size, 1, 'section started for an earlier user');
  // 4. A saved on stays on.
  const owner = join(root, 'owner'); await mkdir(storage(owner), { recursive: true });
  await writeFile(join(storage(owner), 'memory.json'), JSON.stringify({ on: true }));
  const m4 = installMemory(ctx, owner); await m4.ready;
  assert.equal((await call()).on, true, 'the owner keeps on');
  // 5. A saved off for an earlier user stays off, with nothing started.
  const optedOut = join(root, 'opted-out'); await mkdir(storage(optedOut), { recursive: true });
  await writeFile(join(storage(optedOut), 'memory.json'), JSON.stringify({ on: false }));
  const injectsBefore = injects; const toolsBefore = registered.length; const sectionsBefore = sections.size;
  const m5 = installMemory(ctx, optedOut); await m5.ready;
  assert.equal((await call()).on, false, 'saved off stays off');
  assert.equal(injects, injectsBefore, 'saved off: nothing injected');
  assert.equal(registered.length, toolsBefore, 'saved off: no tools'); assert.equal(sections.size, sectionsBefore, 'saved off: no section');
  // 6. A broken memory.json: off, with nothing started, and the file stays as it is.
  const damaged = join(root, 'damaged'); await mkdir(storage(damaged), { recursive: true });
  await writeFile(join(storage(damaged), 'memory.json'), '{broken');
  await writeFile(join(storage(damaged), 'memory-suggest-auto.json'), '{broken');
  const m6 = installMemory(ctx, damaged); await m6.ready;
  assert.equal((await call()).on, false, 'a broken memory.json is off');
  const suggest = await (await routes.get(MEMORY_SUGGEST_AUTO_PATH).fetch(new Request(`http://h${MEMORY_SUGGEST_AUTO_PATH}`))).json();
  assert.equal(suggest.on, false, 'a broken memory-suggest-auto.json is off');
  assert.equal(injects, injectsBefore, 'broken file: nothing injected');
  assert.equal(await readFile(join(storage(damaged), 'memory.json'), 'utf8'), '{broken', 'the broken file is not replaced');
  // 7. installMemory has no first-start option any more.
  const src = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.equal(src.includes('firstStart'), false, 'the first-start path is gone');
  console.log('memory default checks passed');
} finally { await rm(root, { recursive: true, force: true }); }
