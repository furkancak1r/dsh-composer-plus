// The UTF-8 mark (BOM, EF BB BF) of a file stays after dsh's file tools changed the file. The tools below do what dsh's own
// tools do (dsh-tool-fs and dsh-util-file-operations 0.4.0-rc.2): the same events in the same order, a text read that drops
// the mark, and a write that is refused when the file has another version. Real files in a temporary folder.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { installKeepBom } from '../src/keep-bom.mjs';

const root = realpathSync(mkdtempSync(join(tmpdir(), 'cp-keep-bom-')));
after(() => rmSync(root, { recursive: true, force: true }));
const BOM = '\uFEFF';
let count = 0;
const file = (text) => { const path = join(root, `f${++count}.ps1`); if (text !== undefined) writeFileSync(path, text); return path; };
const bytes = (path) => readFileSync(path).toString('hex');
const hex = (text) => Buffer.from(text).toString('hex');
const at = (path) => ({ targetKey: path, displayPath: path });

/** A Host with the module. `policy`: dsh's own observation policy, which answers an intent without `next()`. */
const host = ({ policy = false, missing = [], standing = { mode: 'workspace-write', workspaceRoot: root }, afterTool } = {}) => {
  const events = new Map(); const versions = new Map(); const seen = new Map(); const writes = []; const warnings = [];
  const version = (path) => (existsSync(path) ? `${versions.get(path) ?? 0}:${bytes(path)}` : undefined);
  const publish = (path, text) => { writeFileSync(path, text); versions.set(path, (versions.get(path) ?? 0) + 1); return { version: version(path) }; };
  const guard = (path, expected) => { if (expected !== undefined && expected.version !== version(path)) throw Object.assign(new Error('file changed since it was read'), { code: 'FS_STALE_VERSION' }); };
  const fs = {
    readByteRange: async ({ targetKey }, { offset, length }) => new Uint8Array(readFileSync(targetKey).subarray(offset, offset + length)),
    readText: async ({ targetKey }) => new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(targetKey)),
    writeText: async ({ targetKey }, text, expected, signal, sandbox) => { if (signal?.aborted) throw new Error('write aborted'); guard(targetKey, expected); writes.push({ path: targetKey, sandbox, expected }); return publish(targetKey, text); },
  };
  for (const name of missing) delete fs[name];
  const ctx = {
    on: (name, fn, o) => { const l = events.get(name) ?? []; if (o?.prepend) l.unshift(fn); else l.push(fn); events.set(name, l); },
    emit: (name, ...args) => { for (const fn of events.get(name) ?? []) fn(...args); },
    get: (name) => ({ fs, sandboxPolicy: { resolve: ({ session }) => ({ ...standing, session: session?.id }) } })[name],
    logger: { warn: (text) => warnings.push(text) },
  };
  if (policy) {
    const intent = async (target) => ({ kind: 'replaceIfVersion', version: seen.get(target.targetKey) });
    ctx.on('fs/edit-intent', intent); ctx.on('fs/write-intent', intent);
    ctx.on('fs/observed', (target, o) => { if (o.kind === 'present') seen.set(target.targetKey, o.version); });
  }
  installKeepBom(ctx);
  const waterfall = (name, args, last) => { const l = events.get(name) ?? []; const run = (i) => (i < l.length ? l[i](...args, () => run(i + 1)) : last()); return run(0); };
  const ask = (name, path, exec) => waterfall(name, [at(path), exec], async () => undefined);
  const present = (path, exec, v) => ctx.emit('fs/observed', at(path), { kind: 'present', version: v }, exec);
  const absent = (path, exec) => ctx.emit('fs/observed', at(path), { kind: 'absent' }, exec);
  const text = (path) => new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
  const change = (path, from, to) => { assert.ok(text(path).includes(from), `${from} is in the file`); return text(path).split(from).join(to); };
  const tools = {
    read: async ({ path }, exec) => { present(path, exec, version(path)); return text(path); },
    edit: async ({ path, from, to }, exec) => { const e = await ask('fs/edit-intent', path, exec); guard(path, e); present(path, exec, publish(path, change(path, from, to)).version); },
    write: async ({ path, content }, exec) => { await ask('fs/write-intent', path, exec); present(path, exec, publish(path, content).version); },
    // First every intent once for each file (the check of the whole patch), then the changes one by one, each with its intents.
    apply_patch: async ({ ops }, exec) => {
      const asked = new Set();
      const first = async (name, path) => { if (!asked.has(path)) { asked.add(path); await ask(name, path, exec); } };
      for (const op of ops) {
        await first(op.kind === 'add' ? 'fs/write-intent' : op.kind === 'delete' ? 'fs/delete-intent' : 'fs/edit-intent', op.path);
        if (op.kind === 'move') await first('fs/write-intent', op.to);
      }
      for (const op of ops) {
        if (op.kind === 'fail') throw new Error('the patch stopped');
        if (op.kind === 'add') { await ask('fs/write-intent', op.path, exec); present(op.path, exec, publish(op.path, op.content).version); }
        if (op.kind === 'update') { await ask('fs/edit-intent', op.path, exec); present(op.path, exec, publish(op.path, change(op.path, op.from, op.next)).version); }
        if (op.kind === 'delete') { await ask('fs/delete-intent', op.path, exec); rmSync(op.path); absent(op.path, exec); }
        if (op.kind === 'move') {
          await ask('fs/edit-intent', op.path, exec); await ask('fs/write-intent', op.to, exec);
          const done = publish(op.to, text(op.path)); rmSync(op.path);
          present(op.to, exec, done.version); absent(op.path, exec);
        }
      }
    },
  };
  /** One call as dsh runs it: a tool that throws gives an error result, and the result goes on unchanged. */
  const call = async (name, args, more = {}) => {
    const exec = { name, arguments: args, agent: { session: { id: 'chat' } }, ...more };
    const result = { content: [], isError: false };
    const body = async () => { try { await tools[name](args, exec); afterTool?.(args); return result; } catch (error) { return Object.assign(result, { isError: true, error: { message: error.message } }); } };
    const got = await waterfall('tools/execute', [exec], body);
    assert.equal(got, result, 'the result of the tool is the same object');
    return got;
  };
  return { call, writes, warnings, version, seen };
};

test('edit: a file with the mark keeps it, and a file without it gets none', async () => {
  const h = host();
  const marked = file(`${BOM}$a = "ğ"\r\n$b = 2\r\n`); const plain = file('$a = "ğ"\r\n$b = 2\r\n');
  for (const path of [marked, plain]) assert.equal((await h.call('edit', { path, from: '$b = 2', to: '$b = 3' })).isError, false);
  assert.equal(bytes(marked), `efbbbf${hex('$a = "ğ"\r\n$b = 3\r\n')}`);
  assert.equal(bytes(plain), hex('$a = "ğ"\r\n$b = 3\r\n'));
  assert.deepEqual(h.writes.map((w) => w.path), [marked], 'a file without the mark is not written a second time');
});

test('write: an existing file keeps the mark, a new file gets none, and a mark in the new text is not doubled', async () => {
  const h = host();
  const marked = file(`${BOM}old`); const own = file(`${BOM}old`); const fresh = file();
  await h.call('write', { path: marked, content: 'new' });
  await h.call('write', { path: own, content: `${BOM}new` });
  await h.call('write', { path: fresh, content: 'new' });
  assert.deepEqual([marked, own, fresh].map(bytes), [hex(`${BOM}new`), hex(`${BOM}new`), hex('new')]);
});

test('apply_patch: two changes of one file, a move, and a new file next to a file with the mark', async () => {
  const h = host();
  const twice = file(`${BOM}one two`); const fresh = file(); const last = file(`${BOM}last`);
  await h.call('apply_patch', { ops: [{ kind: 'add', path: fresh, content: 'fresh' }, { kind: 'update', path: twice, from: 'one', next: '1' }, { kind: 'update', path: twice, from: 'two', next: '2' }, { kind: 'update', path: last, from: 'last', next: 'end' }] });
  assert.deepEqual([fresh, twice, last].map(bytes), [hex('fresh'), hex(`${BOM}1 2`), hex(`${BOM}end`)]);
  // A move takes the mark of its source, also when the new name is changed again or had a mark before.
  const from = file(`${BOM}text`); const to = file(); const bare = file('bare'); const over = file(`${BOM}over`);
  await h.call('apply_patch', { ops: [{ kind: 'move', path: from, to }, { kind: 'update', path: to, from: 'text', next: 'moved' }, { kind: 'move', path: bare, to: over }] });
  assert.deepEqual([to, over].map(bytes), [hex(`${BOM}moved`), hex('bare')]);
  assert.deepEqual([from, bare].map(existsSync), [false, false]);
  // A deleted file does not come back.
  const gone = file(`${BOM}gone`);
  await h.call('apply_patch', { ops: [{ kind: 'delete', path: gone }] });
  assert.equal(existsSync(gone), false);
});

test('a patch that stops in the middle keeps the mark of the files that it changed', async () => {
  const h = host();
  const done = file(`${BOM}one`); const later = file(`${BOM}two`);
  const result = await h.call('apply_patch', { ops: [{ kind: 'update', path: done, from: 'one', next: '1' }, { kind: 'fail', path: later }] });
  assert.equal(result.isError, true);
  assert.deepEqual([done, later].map(bytes), [hex(`${BOM}1`), hex(`${BOM}two`)]);
});

test('with the observation policy of dsh, the next edit of the file is not refused', async () => {
  const h = host({ policy: true });
  const path = file(`${BOM}one`);
  await h.call('read', { path });
  assert.equal((await h.call('edit', { path, from: 'one', to: 'two' })).isError, false);
  assert.equal(h.seen.get(path), h.version(path), 'the policy knows the version with the mark');
  assert.equal((await h.call('edit', { path, from: 'two', to: 'three' })).isError, false);
  assert.equal(bytes(path), hex(`${BOM}three`));
});

test('a change that another program made after the tool stays, and the call does not fail', async () => {
  const h = host({ afterTool: ({ path }) => writeFileSync(path, 'other program') });
  const path = file(`${BOM}one`);
  assert.equal((await h.call('edit', { path, from: 'one', to: 'two' })).isError, false);
  assert.equal(bytes(path), hex('other program'));
  assert.equal(h.warnings.length, 1);
});

test('the write has the permission of the call and works after a stop', async () => {
  const stop = new AbortController();
  const h = host({ afterTool: () => stop.abort() });
  const path = file(`${BOM}one`);
  await h.call('edit', { path, from: 'one', to: 'two' }, { signal: stop.signal });
  assert.equal(bytes(path), hex(`${BOM}two`));
  assert.deepEqual(h.writes[0].sandbox, { mode: 'workspace-write', workspaceRoot: root, session: 'chat' });
  // The user allowed a wider access for this one call: the same file, and only the version that the call wrote.
  await h.call('edit', { path, from: 'two', to: 'three', sandbox_permissions: 'danger-full-access' });
  assert.equal(h.writes[1].sandbox.mode, 'danger-full-access');
  assert.deepEqual(h.writes.map((w) => w.expected.kind), ['replaceIfVersion', 'replaceIfVersion']);
});

test('a file on another computer and a dsh without these file functions stay as they are', async () => {
  const remote = host(); const path = file(`${BOM}one`);
  await remote.call('edit', { path, from: 'one', to: 'two' }, { host: { id: 'server' } });
  assert.deepEqual([bytes(path), remote.writes.length], [hex('two'), 0]);
  for (const missing of [['readByteRange'], ['readText'], ['writeText']]) {
    const old = host({ missing }); const target = file(`${BOM}one`);
    assert.equal((await old.call('edit', { path: target, from: 'one', to: 'two' })).isError, false, missing[0]);
    assert.equal(bytes(target), hex('two'));
  }
});
