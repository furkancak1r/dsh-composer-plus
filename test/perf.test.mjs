// The perf guards (test/perf.mjs) still catch slow work, and only work on the CPU counts. Each case keeps a margin
// of five times or more to its budget, so that a run on a slower or a faster core cannot change the result.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { assertFast, calibration, FLAGS, v8Flags } from './perf.mjs';

const times = (n) => () => { let sink = 0; for (let i = 0; i < n; i++) sink += calibration(); return sink; };

// 0. The V8 flags come from the Node major version (see test/perf.mjs): V8's default mode on Node 22, where the two
// flags made test/removal-guard.test.mjs fail (59.7 to 66.1 units of 50), and the two flags on later versions. A file
// that imports test/perf.mjs runs with exactly the flags of its Node version: perf.mjs runs it again with them.
const two = ['--no-concurrent-recompilation', '--no-concurrent-osr'];
assert.deepEqual(v8Flags(22), [], 'Node 22: V8 default mode');
for (const major of [23, 24, 26]) assert.deepEqual(v8Flags(major), two, `Node ${major}: the two flags`);
assert.deepEqual(FLAGS, v8Flags(Number.parseInt(process.versions.node, 10)));
for (const flag of two) assert.equal(process.execArgv.includes(flag), FLAGS.includes(flag), `Node ${process.versions.node} runs this file with ${FLAGS.join(' ') || 'no flag'} (execArgv: ${process.execArgv})`);

// 0b. The first assertFast of a process warms the calibration up before it measures. This must stay the first assertFast of
// this file, and no line before it calls `calibration`. `same` is the same loop in a function of its own, which V8 has
// optimized before, so a stable unit gives about 1 unit. Without the warmup, both units of this one run come from a loop that
// V8 has not optimized yet (Node 26: about 500 ms in place of 11), so the result is about 0.02 units.
const same = () => { let sink = 0; for (let i = 0; i < 13000000; i++) sink += (Math.imul(i, 2654435761) >>> 0) % 97; return sink; };
for (let i = 0; i < 6; i++) same();
const first = assertFast('the same loop as the unit', 100, same, 1); // only the lower limit below is the subject of this case
assert.ok(first.units > 0.2, `the first assertFast measures with a warm unit: ${first.units.toFixed(3)} units, ${first.ms.toFixed(1)} ms`);

// 1. Work of 30 calibration units fails a budget of 5 units, and the message names the label and the budget.
assert.throws(() => assertFast('thirty units', 5, times(30), 3), /^AssertionError.*thirty units: median \d+\.\d calibration units over 3 runs is over 5 \(median CPU time/);
// 2. Work of one unit passes the same budget, and the result has the value, the CPU time and the units.
const one = assertFast('one unit', 5, times(1), 3);
assert.equal(one.value, calibration());
assert.ok(one.units > 0.2 && one.units < 5 && one.ms > 0, `one unit: ${one.units} units, ${one.ms} ms`);
// 3. Time off the CPU does not count: a 300 ms wait (30 units of wall time on the reference machine) passes the budget
// of 5 units. A wait for a core under load is such a time too.
const wait = new Int32Array(new SharedArrayBuffer(4));
const waited = assertFast('a wait and one unit', 5, () => { Atomics.wait(wait, 0, 0, 300); return calibration(); }, 3);
assert.ok(waited.units < 5, `a wait does not count: ${waited.units} units`);
// 4. The calibration unit stays stable: a unit that V8 had not optimized yet would be 40 to 60 times longer than a later one
// and make every budget that much looser. The cases above also call the loop, so only case 0b proves the warmup.
const usage = process.threadCpuUsage ?? process.cpuUsage;
const cpuMs = () => { const { user, system } = usage(); return (user + system) / 1000; };
const units = Array.from({ length: 10 }, () => { const started = cpuMs(); calibration(); return cpuMs() - started; });
assert.ok(Math.max(...units) < 5 * Math.min(...units), `the calibration unit is stable: ${units.map((ms) => ms.toFixed(1)).join(', ')} ms`);
// 5. `npm test` starts each test file that imports test/perf.mjs once, with no flag: test/perf.mjs alone chooses the
// flags. A flag in `test:all`, such as V8's single-thread mode, would hold on each Node version, and that mode also
// moves the garbage collector's work onto the measured thread (see test/perf.mjs). Each importer imports
// test/perf.mjs before its other files, so the run again with the flags (process.execve) loses no exit handler or
// temporary folder of an earlier module (test/temp-home.mjs).
const all = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts['test:all'];
const source = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const guarded = readdirSync(new URL('./', import.meta.url)).filter((f) => f.endsWith('.test.mjs') && /from '\.\/perf\.mjs'/.test(source(f)));
for (const f of ['assistant-guards.test.mjs', 'perf.test.mjs', 'removal-guard.test.mjs']) assert.ok(guarded.includes(f), `${f} imports test/perf.mjs`);
for (const f of guarded) {
  const starts = all.split(' && ').filter((step) => step.includes(`test/${f}`));
  assert.deepEqual(starts, [`node test/${f}`], `test:all starts test/${f} once, with no flag`);
  const local = [...source(f).matchAll(/^import (?:.* from )?'(\.{1,2}\/[^']+)';/gm)].map((m) => m[1]);
  assert.equal(local[0], './perf.mjs', `${f} imports test/perf.mjs before its other files (${local.join(', ')})`);
}
console.log(`perf guard checks passed (one unit: ${one.units.toFixed(2)} units, ${one.ms.toFixed(1)} ms CPU)`);
