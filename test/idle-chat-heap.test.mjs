// Checks the measurement test/idle-chat-heap.mjs with a fake dsh, in seconds: the numbers of its table, its cleanup after a
// signal or an error, the control of --retainers, and the reader of heap snapshots. The fake dsh runs the real probe, but
// its chats are arrays of a known size. No real dsh starts.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeHeapSnapshot } from 'node:v8';
import { holdersOf, readSnapshot } from './idle-chat-heap-retainers.mjs';

const root = realpathSync(mkdtempSync(join(tmpdir(), 'idle-chat-heap-')));
const script = fileURLToPath(new URL('idle-chat-heap.mjs', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A dsh for the probe. Each chat holds 2 MB. A turn adds 10 events, and it holds 4 MB more for 6 s. The turn of the last
 *  chat starts a timer that never ends, in the async context of its agent. All waits are 50 times shorter. */
function fakeDsh(kind) {
  const bin = join(root, kind, 'lib/bin.js');
  mkdirSync(join(root, kind, 'lib'), { recursive: true });
  writeFileSync(join(root, kind, 'package.json'), JSON.stringify({ version: kind, type: 'module' }));
  writeFileSync(bin, `import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync, writeFileSync } from 'node:fs';
const kind = ${JSON.stringify(kind)};
writeFileSync(new URL('../pid', import.meta.url), String(process.pid));
setInterval(() => {}, 1000);
if (kind !== 'hangs') {
  const realTimeout = setTimeout;
  globalThis.setTimeout = (run, ms, ...rest) => realTimeout(run, ms / 50, ...rest);
  const patch = readFileSync(process.env.DSH_HOME + '/profiles/web/cordis.patch.yml', 'utf8');
  const config = JSON.parse(/config: (\\{"warm".*)/.exec(patch)[1]);
  const megabytes = (n) => Array.from({ length: n * 131072 }, (_, i) => i + 0.5);
  // Functions of their own: a function made in prompt() would keep all variables of prompt(), so the endless timer would keep the 4 MB.
  const nothing = () => {};
  const holdForSixSeconds = () => { const more = megabytes(4); setTimeout(() => more.length, 6000); };
  const live = new Map(); const listeners = new Set(); const leaked = [];
  const event = { data: 'x'.repeat(10486) }; // 100 events have 1 MB of text. One object for all, so it does not change the heap.
  class ReactLoopAgent { status = 'idle'; constructor(id) { this.session = { id, seq: 100, eventAt: () => event, log: megabytes(2) }; } async whenIdle() {} }
  const agents = {
    initiators: new AsyncLocalStorage(),
    async resume({ resumeSessionId: id }) { const agent = new ReactLoopAgent(id); live.set(id, agent); return { agent, async dispose() { live.delete(id); } }; },
  };
  const { apply } = await import(JSON.parse(/name: (".*probe.mjs")/.exec(patch)[1]));
  apply({
    agents, on: (_name, listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    sessions: { list: () => [...live.values()].map(({ session }) => session) },
    get() { return this.sessions; },
    sessionQuery: { observeSession: async () => ({ [Symbol.dispose]() {} }) },
    sessionController: {
      resolveAgent: async (id) => ({ agent: live.get(id) ?? (await agents.resume({ resumeSessionId: id })).agent }),
      async prompt({ sessionId: id }) {
        const agent = live.get(id); agent.session.seq += 10;
        agents.initiators.run(agent, () => { if (id === config.chats.at(-1)) setInterval(nothing, 1000); });
        holdForSixSeconds();
        if (kind === 'leaks') leaked.push(agent);
        for (const listener of listeners) listener(agent.session, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
      },
    },
  }, config);
}
`);
  return bin;
}

function start(kind, args, env = {}) {
  const work = join(root, 'work', kind); mkdirSync(work, { recursive: true });
  const child = spawn(process.execPath, [script, '--dsh', fakeDsh(kind), '--work', work, ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const timer = setTimeout(() => child.kill('SIGTERM'), 180000);
  let output = ''; for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => { output += data; });
  return { child, work, ended: once(child, 'close').then(([code]) => { clearTimeout(timer); return { code, output, left: readdirSync(work) }; }) };
}
const run = (...args) => start(...args).ended;
const gone = async (pid) => {
  for (let i = 0; i < 100; i++) { try { process.kill(pid, 0); } catch { return true; } await pause(50); }
  return false;
};
const near = (got, wanted, slack, what) => assert.ok(Math.abs(got - wanted) <= slack, `${what}: ${got}, not ${wanted}`);

try {
  // --- The table: the numbers of chats with a known size.
  {
    const { code, output, left } = await run('table', ['--counts', '1,2', '--turns', '1,2', '--big-lines', '0', '--more-turns', '2']);
    assert.equal(code, 0, output); assert.deepEqual(left, []);
    const { rows, fits } = JSON.parse(/^RESULT (.*)$/m.exec(output)[1]);
    for (const [turns, plugin] of [[1, false], [2, false], [1, true], [2, true]]) {
      const row = (state) => rows.find((r) => r.turns === turns && r.plugin === plugin && r.state === state);
      near(row('open 1').heldMB, 2, 0.8, 'one open chat'); near(row('open 2').heldMB, 4, 0.8, 'two open chats');
      // The 4 MB that a turn holds for 6 s are not in a value that is compared with the released state.
      near(row('after a turn').heldMB, 4, 0.8, 'two chats after a turn'); near(row('after more turns').heldMB, 4, 0.8, 'two chats after more turns');
      near(row('released').heldMB, 2, 0.8, 'released: the timer still holds the last chat');
      // The events count at the time of the value, and not only the events that the script wrote.
      assert.deepEqual(['open 2', 'after a turn', 'after more turns', 'released'].map((state) => row(state).events), [100, 110, 130, null]);
      assert.deepEqual(['open 1', 'open 2', 'after a turn', 'after more turns', 'released'].map((state) => row(state).textMB), [1, 2, 2.2, 2.6, 0], 'the memory log has the text of the open chats');
      near(row('open 2').perTextMB, row('open 2').heldMB / 2, 0.1, 'the heap for each MB of text'); assert.equal(row('released').perTextMB, null);
      const { heldMB, per1000EventsMB } = row('after more turns'); near(per1000EventsMB, heldMB / 260 * 1000, 0.3, 'MB for each 1,000 events');
      assert.equal(row('after a turn').perJsonMB, null, 'the size of the JSON after a turn is not known'); assert.ok(row('open 2').perJsonMB > 0);
    }
    for (const { freedPercent } of fits.filter((fit) => fit.freedPercent !== undefined)) near(freedPercent, 50, 15, 'one of two chats is free');
    console.log('the table gives the known sizes and events: ok');
  }

  // --- --retainers names the timer, and a control that still has a holder fails.
  {
    const { code, output, left } = await run('retainers', ['--retainers', '--counts', '3', '--turns', '1']);
    assert.equal(code, 0, output); assert.deepEqual(left, []);
    const parts = output.split('\nretainers, '); assert.equal(parts.length, 5);
    for (const part of parts.slice(1, 3)) assert.match(part, /later: 1 holders\n {2}1 × Timeout /);
    for (const part of parts.slice(3)) { assert.match(part, /^control .*Composer Plus/); assert.match(part, /later: 0 holders/); }
    const leaky = await run('leaks', ['--retainers', '--counts', '3', '--turns', '1']);
    assert.notEqual(leaky.code, 0); assert.match(leaky.output, /the control has no holder/); assert.deepEqual(leaky.left, []);
    console.log('--retainers names the holder, and its control can fail: ok');
  }

  // --- A signal stops the test dsh and deletes its home.
  for (const signal of ['SIGTERM', 'SIGALRM']) {
    const pidFile = join(root, 'hangs/pid'); rmSync(pidFile, { force: true });
    const { child, work, ended } = start('hangs', []);
    for (let i = 0; i < 400 && !(existsSync(pidFile) && readFileSync(pidFile, 'utf8')); i++) await pause(50);
    const pid = Number(readFileSync(pidFile, 'utf8')); assert.equal(readdirSync(work).length, 1);
    child.kill(signal);
    const { code, left } = await ended;
    assert.equal(code, 1, signal); assert.deepEqual(left, [], signal); assert.ok(await gone(pid), `${signal}: the test dsh ended`);
  }
  console.log('a signal stops the test dsh and deletes its home: ok');

  // --- A wrong binary leaves no home. A wrong work folder or one length is refused.
  {
    const wrong = await run('table', ['--node', join(root, 'no-such-binary')]);
    assert.notEqual(wrong.code, 0); assert.match(wrong.output, /ENOENT/); assert.deepEqual(wrong.left, []);
    const dshHome = await run('table', [], { DSH_HOME: join(root, 'work') });
    assert.notEqual(dshHome.code, 0); assert.match(dshHome.output, /in the real dsh home/);
    const short = await run('table', ['--turns', '3']);
    assert.notEqual(short.code, 0); assert.match(short.output, /two different lengths/);
    mkdirSync(join(root, 'work/.git'));
    const git = await run('table', []); rmSync(join(root, 'work/.git'), { recursive: true });
    assert.notEqual(git.code, 0); assert.match(git.output, /in the git repository/);
    console.log('a wrong binary, folder or length ends with an error and no home: ok');
  }

  // --- The reader, on a snapshot of this process: a value of a WeakMap lives only as long as its key.
  {
    class HeldValue {} class HeldTwice {}
    globalThis.weakMap = new WeakMap();
    const timers = (() => {
      const key = {}; globalThis.weakMap.set(key, new HeldValue()); const twice = new HeldTwice();
      return [setInterval(() => key, 1e6), setInterval(() => [twice], 1e6), setInterval(() => [[twice]], 1e6)];
    })();
    const file = join(root, 'reader.heapsnapshot'); writeHeapSnapshot(file);
    const snapshot = await readSnapshot(file); for (const timer of timers) clearInterval(timer);
    const found = holdersOf(snapshot, 'HeldValue');
    assert.equal(found.reduce((sum, { count }) => sum + count, 0), 1, 'without the key, the map does not hold the value');
    assert.match(found[0].path, /\(WeakMap value\) → HeldValue$/);
    assert.deepEqual(holdersOf(snapshot, 'NoSuchClass'), []);
    assert.throws(() => holdersOf(snapshot, 'HeldTwice', 0), /more than 0 holders/);
  }
  // --- The reader, on a snapshot by hand: (Global handles) has two frames, and it is a list of V8, not a holder.
  {
    const strings = ['', '(GC roots)', '(Global handles)', 'AsyncContextFrame', 'TCP', 'Agent', 'x'];
    // Each node: type, name, id, self_size, edge_count. Each edge: type, name, the index of its target in `nodes`.
    const nodes = [[0, 1, 1, 0, 1], [0, 2, 3, 0, 2], [1, 3, 5, 0, 1], [1, 4, 7, 0, 1], [1, 3, 9, 0, 1], [1, 5, 11, 0, 0], [1, 5, 13, 0, 0]];
    const edges = [[0, 6, 1], [0, 6, 2], [0, 6, 3], [0, 6, 5], [0, 6, 4], [0, 6, 6]].map(([type, name, to]) => [type, name, to * 5]);
    const file = join(root, 'hand.heapsnapshot');
    writeFileSync(file, JSON.stringify({ snapshot: { meta: { node_fields: ['type', 'name', 'id', 'self_size', 'edge_count'], node_types: [['synthetic', 'object']],
      edge_fields: ['type', 'name_or_index', 'to_node'], edge_types: [['property', 'weak']], location_fields: ['object_index', 'script_id', 'line', 'column'] } },
    nodes: nodes.flat(), edges: edges.flat(), strings, locations: [] }));
    assert.deepEqual(holdersOf(await readSnapshot(file), 'Agent').map(({ kind, count }) => [kind, count]), [['AsyncContextFrame', 1], ['TCP', 1]]);
    console.log('the reader follows only strong edges and finds each holder: ok');
  }
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
