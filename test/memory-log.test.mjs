// Memory log: one line at the start, after 5 minutes and after 250 MB more heap. The file has a size limit and is
// owner-only, a write error does not leave the function, a line has no text of a chat, and no chat log is copied or loaded.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate as nextTask } from 'node:timers/promises';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { GROWTH_BYTES, installMemoryLog, LINE_EVERY_S, MAX_BYTES, memoryLog, SAMPLE_MS, shortId, TEXT_STEPS } from '../src/memory-log.mjs';

const root = mkdtempSync(join(tmpdir(), 'cp-memory-log-'));
const MB = 1024 * 1024;
const linesOf = (file) => readFileSync(file, 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line));
const UUID = '0c7b3a26-a5e4-4dc1-9694-4af55e31a971';

// A memory reader and a clock that the test moves.
const world = () => {
  const w = { heap: 100 * MB, up: 5 };
  w.options = { now: () => Date.parse('2026-12-29T10:00:00Z') + w.up * 1000, uptime: () => w.up,
    memory: () => ({ heapUsed: w.heap, external: 7 * MB, rss: w.heap + 50 * MB, heapTotal: 1, arrayBuffers: 1 }) };
  return w;
};
// A chat as dsh keeps it in memory. Each other member throws: the ways to copy or load a log, and the fields with text.
// `events` is the event list, or only a count: then dsh has no event to give.
const loads = [];
const forbidden = (name) => { loads.push(name); throw new Error(`${name} must not be used`); };
const chat = (id, events, eventAt = (seq) => events[seq]) => new Proxy({ id, eventAt, get seq() { return Array.isArray(events) ? events.length : events; } }, {
  get: (target, key) => (key === 'id' || key === 'seq' || key === 'eventAt' ? target[key] : forbidden(`session.${String(key)}`)),
});
const service = (chats) => new Proxy({ list: () => [...chats] }, {
  get: (target, key) => (key === 'list' ? target.list : forbidden(`sessions.${String(key)}`)),
});

try {
  // 1. The start line, then no line until 5 minutes or 250 MB.
  {
    const w = world(); const file = join(root, 'a', 'b', 'memory-log.jsonl');
    const sample = memoryLog({ file, ...w.options });
    sample();
    assert.deepEqual(linesOf(file), [{ time: '2026-12-29T10:00:05.000Z', pid: process.pid, uptimeS: 5, heapUsedMB: 100, externalMB: 7, rssMB: 150 }], 'the start line; no counts without the service');
    if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600, 'owner-only');
    w.up += LINE_EVERY_S - 1; w.heap += GROWTH_BYTES - 1; sample();
    assert.equal(linesOf(file).length, 1, 'below both limits: no line');
    w.up += 1; sample();
    assert.equal(linesOf(file).length, 2, 'the 5-minute line');
    w.up += 1; w.heap += GROWTH_BYTES - 1; sample();
    assert.equal(linesOf(file).length, 2, 'the growth counts from the last line, not from the start');
    w.heap += 1; sample();
    assert.equal(linesOf(file).length, 3, 'the growth line');
    assert.deepEqual(linesOf(file).map((l) => l.uptimeS), [5, 305, 306]);
    w.heap -= 400 * MB; w.up += 1; sample();
    assert.equal(linesOf(file).length, 3, 'a smaller heap writes no line');
    // Review P2: the heap can fill again after a garbage collection and stay below the heap of the last line.
    w.heap += GROWTH_BYTES - 1; w.up += 1; sample();
    assert.equal(linesOf(file).length, 3, 'below the limit after a garbage collection: no line');
    w.heap += 1; w.up += 1; sample();
    assert.equal(linesOf(file).length, 4, 'the growth counts from the lowest heap since the last line');
  }

  // 2. The counts: all open chats, the 10 largest with a short id. Only `list`, `id`, `seq` and `eventAt` are read.
  {
    const w = world(); const file = join(root, 'counts.jsonl');
    const chats = Array.from({ length: 12 }, (_, i) => chat(`session-${String(i).padStart(8, '0')}${UUID.slice(8)}`, i * 10));
    memoryLog({ file, sessions: () => service(chats), ...w.options })();
    const [line] = linesOf(file);
    assert.equal(line.chats, 12);
    assert.deepEqual(line.top, Array.from({ length: 10 }, (_, i) => ({ id: String(11 - i).padStart(8, '0'), events: (11 - i) * 10 })));
    assert.deepEqual(loads, [], 'no chat log is copied or loaded, no other field is read');
  }

  // 3. No text in a line: numbers, the time and 8 hex digits. An id with free text becomes a hash.
  {
    assert.equal(shortId(`session-${UUID}`), '0c7b3a26');
    assert.equal(shortId(UUID.toUpperCase()), '0c7b3a26');
    assert.equal(shortId(`cua-mcp-${UUID}`), '0c7b3a26');
    assert.equal(shortId(`session-schedule-${'ab12cd34'.repeat(8)}`), 'ab12cd34');
    const names = ['secret customer name', 'deadbeef-cafe-notes', `${UUID} salary list`, undefined];
    for (const id of names) assert.match(shortId(id), /^[0-9a-f]{8}$/);
    assert.notEqual(shortId(names[1]), 'deadbeef');
    const w = world(); const file = join(root, 'text.jsonl');
    const log = [{ type: 'session/title', data: { title: 'secret title' } }, { type: 'user/message', data: { content: [{ type: 'text', text: 'secret text' }] } },
      { type: 'tool/call', data: { name: 'secret_tool', arguments: '{"path":"/Users/secret/customer.txt"}' } }];
    memoryLog({ file, sessions: () => service([...names.map((id) => chat(id, log)), chat('text count', 'secret')]), ...w.options })();
    const [{ time, top, text, ...numbers }] = linesOf(file);
    assert.match(time, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.deepEqual(Object.keys(numbers), ['pid', 'uptimeS', 'heapUsedMB', 'externalMB', 'rssMB', 'chats']);
    for (const [key, value] of Object.entries(numbers)) assert.ok(Number.isSafeInteger(value), `${key} is a number`);
    assert.equal(top.length, names.length, 'a count that is not a number is left out');
    for (const entry of top) { assert.deepEqual(Object.keys(entry), ['id', 'events']); assert.match(entry.id, /^[0-9a-f]{8}$/); assert.equal(entry.events, 3); }
    assert.deepEqual(Object.keys(text), ['bytes', 'unreadEvents', 'top']);
    assert.equal(text.top.length, names.length);
    for (const entry of text.top) { assert.deepEqual(Object.keys(entry), ['id', 'bytes', 'unreadEvents']); assert.match(entry.id, /^[0-9a-f]{8}$/); }
    for (const { bytes, unreadEvents } of [text, ...text.top]) { assert.ok(Number.isSafeInteger(bytes) && bytes > 0, 'a size is a number'); assert.equal(unreadEvents, 0); }
    assert.doesNotMatch(readFileSync(file, 'utf8'), /secret|customer|notes|salary|deadbeef|title|Users|message/);
  }

  // 4. A service that throws or that has another shape: the memory numbers stay.
  for (const [i, sessions] of [() => ({ list() { throw new Error('gone'); } }), () => ({}), () => null, () => { throw new Error('no service'); }].entries()) {
    const w = world(); const file = join(root, `service-${i}.jsonl`);
    memoryLog({ file, sessions, ...w.options })();
    assert.equal(linesOf(file)[0].heapUsedMB, 100);
    assert.equal('chats' in linesOf(file)[0], false);
  }

  // 5. The size limit: the full file becomes the one older file, and an older one is replaced.
  {
    const w = world(); const file = join(root, 'size.jsonl');
    writeFileSync(`${file}.1`, 'oldest\n');
    writeFileSync(file, `${'x'.repeat(MAX_BYTES - 20)}\n`, { mode: 0o600 });
    const sample = memoryLog({ file, ...w.options });
    sample();
    assert.equal(statSync(`${file}.1`).size, MAX_BYTES - 19, 'the full file moved');
    assert.equal(linesOf(file).length, 1);
    if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600, 'the new file is owner-only too');
    w.up += LINE_EVERY_S; sample();
    assert.equal(linesOf(file).length, 2, 'a file below the limit grows');
    assert.equal(existsSync(`${file}.2`), false, 'one older file only');
  }

  // 6. An error of the disk or of the memory reader does not leave sample(). The next due line is written again.
  {
    const w = world(); const folder = join(root, 'blocked');
    writeFileSync(folder, 'a file where the folder must be');
    const sample = memoryLog({ file: join(folder, 'memory-log.jsonl'), ...w.options });
    assert.doesNotThrow(sample);
    rmSync(folder); w.up += LINE_EVERY_S;
    assert.doesNotThrow(sample);
    assert.equal(linesOf(join(folder, 'memory-log.jsonl')).length, 1);
    mkdirSync(join(root, 'folder.jsonl'));
    assert.doesNotThrow(memoryLog({ file: join(root, 'folder.jsonl'), ...w.options }), 'the file name is a folder');
    assert.doesNotThrow(memoryLog({ file: join(root, 'x.jsonl'), memory: () => { throw new Error('no memory reader'); } }));
  }

  // 6b. Review P3: the real readers. Without this case a wrong default gives no line and no error.
  {
    const file = join(root, 'defaults.jsonl'); const before = Date.now();
    memoryLog({ file })();
    const [line] = linesOf(file);
    assert.ok(line.heapUsedMB > 0 && line.rssMB > 0 && Number.isSafeInteger(line.externalMB), 'the memory of this process');
    assert.ok(Number.isSafeInteger(line.uptimeS) && line.uptimeS >= 0 && line.uptimeS < 3600, 'the uptime of this process');
    assert.ok(Date.parse(line.time) >= before && Date.parse(line.time) <= Date.now(), 'the clock');
  }

  // 6c. Review P4: a symlink is not followed, and a FIFO without a reader does not block the start of dsh. The FIFO case
  // runs in a child with a time limit, because a blocked open stops the whole process.
  if (process.platform !== 'win32') {
    const target = join(root, 'other-file'); const link = join(root, 'link.jsonl');
    writeFileSync(target, 'keep\n'); symlinkSync(target, link);
    assert.doesNotThrow(memoryLog({ file: link, ...world().options }));
    assert.equal(readFileSync(target, 'utf8'), 'keep\n', 'nothing goes through the symlink');
    const fifo = join(root, 'fifo.jsonl'); execFileSync('mkfifo', [fifo]);
    const code = `import { memoryLog } from ${JSON.stringify(new URL('../src/memory-log.mjs', import.meta.url).href)}; memoryLog({ file: process.argv[1] })();`;
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', code, fifo], { timeout: 20000, killSignal: 'SIGKILL', encoding: 'utf8' });
    assert.equal(child.status, 0, `a FIFO does not block: ${child.signal ?? child.stderr}`);
  }

  // 7. The hook: the start line at once in Composer Plus's own folder, a sample each second, and no timer after dispose.
  {
    const real = { setInterval, clearInterval }; const timers = new Map(); let unref = 0;
    globalThis.setInterval = (run, ms) => { const timer = { unref: () => { unref += 1; } }; timers.set(timer, { run, ms }); return timer; };
    globalThis.clearInterval = (timer) => timers.delete(timer);
    try {
      const w = world(); const home = join(root, 'home'); let dispose;
      const ctx = { get: (name) => (name === 'sessions' ? service([chat(`session-${UUID}`, 178759)]) : forbidden(`service ${name}`)), effect: (setup) => { dispose = setup(); } };
      installMemoryLog(ctx, home, w.options);
      const file = join(home, 'storages', 'dsh-composer-plus', 'memory-log.jsonl');
      assert.deepEqual(linesOf(file).map(({ chats, top }) => ({ chats, top })), [{ chats: 1, top: [{ id: '0c7b3a26', events: 178759 }] }]);
      assert.deepEqual([...timers.values()].map((t) => t.ms), [SAMPLE_MS]);
      assert.equal(unref, 1, 'the timer does not keep dsh open');
      w.up += 1; w.heap += GROWTH_BYTES; [...timers.values()][0].run();
      assert.equal(linesOf(file).length, 2, 'the timer takes the sample');
      dispose();
      assert.equal(timers.size, 0, 'dispose stops the timer');
      assert.deepEqual(loads, [], 'no other service and no chat log is used');
    } finally { Object.assign(globalThis, real); }
  }

  // 8. The text size of the open chats. `line()` gives the `text` part of the next 5-minute line.
  const text = (name, chats) => {
    const w = world(); const file = join(root, `${name}.jsonl`);
    const sample = memoryLog({ file, sessions: () => service(chats), ...w.options });
    return { file, sample, second() { w.up += 1; sample(); }, line() { w.up += LINE_EVERY_S; sample(); return linesOf(file).at(-1); } };
  };
  const id = (n) => `session-${String(n).padStart(8, '0')}${UUID.slice(8)}`;
  const say = (...parts) => ({ seq: 1, time: 2, data: { ok: true, none: null, list: [[], {}, ...parts.map((part) => ({ part }))] } });
  {
    // 8a. Each string value counts, at each depth: 'çü' in 1 byte for each character, 'çığ' in 2, because ı and ğ are not in
    // Latin-1. The largest text comes first, also when another chat has more events.
    const reads = []; const log = [say('ab', 'çığ'), 'x', say()];
    const chats = [chat(id(1), log, (seq) => { reads.push(seq); return log[seq]; }), chat(id(2), [say('y'.repeat(48), 'çü')]), ...[3, 4, 5, 6].map((n) => chat(id(n), [say('z'.repeat(n))]))];
    const t = text('text-size', chats);
    assert.deepEqual(t.line().text, { bytes: 9 + 50 + 18, unreadEvents: 0, top: [{ id: '00000002', bytes: 50, unreadEvents: 0 },
      ...[['00000001', 9], ['00000006', 6], ['00000005', 5], ['00000004', 4]].map(([short, bytes]) => ({ id: short, bytes, unreadEvents: 0 }))] });
    // 8b. A new event adds only its own text: no event is read two times. A closed chat is not in the next line.
    log.push(say('12345678')); chats.splice(1);
    assert.deepEqual(t.line().text, { bytes: 17, unreadEvents: 0, top: [{ id: '00000001', bytes: 17, unreadEvents: 0 }] });
    assert.deepEqual(reads, [0, 1, 2, 3]);
  }
  {
    // 8c. The work of one sample has a limit, also in one very large event. The line tells that the size is not complete.
    // The next samples continue at the same place, without a line.
    const chats = [chat(id(1), ['before', { pieces: Array(2 * TEXT_STEPS).fill('p') }, 'after']), chat(id(2), ['second'])];
    const t = text('text-limit', chats);
    const { text: first } = t.line();
    assert.ok(first.bytes > TEXT_STEPS / 2 && first.bytes <= TEXT_STEPS + 'before'.length, `one sample read ${first.bytes} pieces`);
    assert.equal(first.unreadEvents, 3, 'an event that is not read to its end is unread');
    t.second(); t.second();
    assert.equal(linesOf(t.file).length, 1);
    assert.deepEqual(t.line().text, { bytes: 2 * TEXT_STEPS + 17, unreadEvents: 0,
      top: [{ id: '00000001', bytes: 2 * TEXT_STEPS + 11, unreadEvents: 0 }, { id: '00000002', bytes: 6, unreadEvents: 0 }] });
  }
  {
    // 8c2. Review P3: the length of a string is also work. Without this limit, one sample read 4,000 tool results of 35,000
    // characters in 55 ms. Here each string costs 1,001 steps, so one sample reads 100 of 250 strings.
    const large = 'b'.repeat(64_000); const t = text('text-length', [chat(id(1), [{ results: Array(250).fill(large) }]), chat(id(2), ['second'])]);
    const read = () => { const { bytes, unreadEvents } = t.line().text; return [bytes / large.length, unreadEvents]; };
    assert.deepEqual([read(), read()], [[100, 2], [200, 2]]);
    assert.deepEqual(read(), [250 + 6 / large.length, 0], 'the last sample also reads the next chat');
  }
  {
    // 8d. A chat that cannot be read (a later dsh without eventAt, an error, an event that is not in memory): the other chats
    // and the other fields stay, and its events are unread.
    const chats = [chat(id(1), 4, null), chat(id(2), 3, () => { throw new Error('gone'); }), chat(id(3), 2, () => undefined), chat(id(4), ['good'])];
    const line = text('text-errors', chats).line();
    assert.deepEqual([line.heapUsedMB, line.chats, line.top.map((c) => c.events)], [100, 4, [4, 3, 2, 1]]);
    assert.deepEqual([line.text.bytes, line.text.unreadEvents, line.text.top[0]], [4, 9, { id: '00000004', bytes: 4, unreadEvents: 0 }]);
  }
  {
    // 8e. An old line without the new field stays, and the new line comes after it.
    const t = text('text-old', [chat(id(1), ['new'])]);
    const old = { time: '2026-12-29T09:00:00.000Z', pid: 1, uptimeS: 5, heapUsedMB: 90, externalMB: 1, rssMB: 120, chats: 1, top: [{ id: '00000001', events: 7 }] };
    writeFileSync(t.file, `${JSON.stringify(old)}\n`);
    assert.equal(t.line().text.bytes, 3);
    assert.deepEqual(linesOf(t.file)[0], old);
  }
  {
    // 8f. The measurement does not hold a closed chat: it must not add to the heap that it measures.
    setFlagsFromString('--expose-gc'); const gc = runInNewContext('gc');
    const chats = [chat(id(1), [{ pieces: Array(2 * TEXT_STEPS).fill('p') }])]; const closed = new WeakRef(chats[0]);
    const t = text('text-closed', chats); t.line();
    chats.pop(); await nextTask(); gc(); await nextTask();
    assert.equal(closed.deref(), undefined);
    assert.deepEqual(t.line().text, { bytes: 0, unreadEvents: 0, top: [] });
  }
  {
    // 8g. The cost, with a large invented chat: 28 events for each turn, five of them are answers with 240 streamed pieces.
    // Only a print: a time limit fails on a busy computer. 8c and 8c2 check the limit of the work.
    const answer = (n) => ({ type: 'assistant/message', seq: n, time: n, data: { message: { role: 'assistant', content: [{ type: 'text', text: `answer ${n}`.repeat(100) }] },
      stream: [{ dt: Array.from({ length: 240 }, (_, i) => i % 40), texts: Array.from({ length: 240 }, (_, i) => ` w${(n + i) % 4000}`) }] } });
    const log = Array.from({ length: 20000 }, (_, n) => (n % 28 < 5 ? answer(n) : { type: 'step/start', seq: n, time: n, data: { turn: n, step: 1 } }));
    const t = text('text-cost', [chat(id(1), log)]); const ms = []; let last;
    do { const from = performance.now(); last = t.line().text; ms.push(performance.now() - from); } while (last.unreadEvents);
    const idle = performance.now(); t.second();
    console.log(`text size of ${log.length} events (${(last.bytes / MB).toFixed(1)} MB): ${ms.length} samples, at most ${Math.max(...ms).toFixed(1)} ms for each with its line, ${(performance.now() - idle).toFixed(2)} ms when each event is read`);
  }
  assert.deepEqual(loads, [], 'no chat log is copied or loaded, no other field is read');

  // 9. The Host half installs it once.
  assert.equal(readFileSync(new URL('../index.js', import.meta.url), 'utf8').match(/^ {2}installMemoryLog\(ctx, home\);\r?$/gm)?.length, 1);
  console.log('memory log: ok');
} finally { rmSync(root, { recursive: true, force: true }); }
