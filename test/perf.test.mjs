// The perf guards (test/perf.mjs) still catch slow work, and only work on the CPU counts. Each case keeps a margin
// of five times or more to its budget, so that a run on a slower or a faster core cannot change the result.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { assertFast, calibration, FLAGS } from './perf.mjs';

const times = (n) => () => { let sink = 0; for (let i = 0; i < n; i++) sink += calibration(); return sink; };

// 0. A file that imports test/perf.mjs runs with FLAGS (V8 compiles optimized code on this thread, see there), also
// when started without them: perf.mjs then runs the file again with them.
assert.deepEqual(FLAGS, ['--no-concurrent-recompilation', '--no-concurrent-osr']);
for (const flag of FLAGS) assert.ok(process.execArgv.includes(flag), `perf.mjs runs the file with ${flag} (${process.execArgv})`);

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
// 4. After the warmup of the first assertFast, the calibration unit is stable: a unit that V8 had not optimized yet
// would be 40 to 60 times longer than a later one and make every budget that much looser.
const usage = process.threadCpuUsage ?? process.cpuUsage;
const cpuMs = () => { const { user, system } = usage(); return (user + system) / 1000; };
const units = Array.from({ length: 10 }, () => { const started = cpuMs(); calibration(); return cpuMs() - started; });
assert.ok(Math.max(...units) < 5 * Math.min(...units), `the calibration unit is stable after the warmup: ${units.map((ms) => ms.toFixed(1)).join(', ')} ms`);
// 5. `npm test` starts each test file that imports test/perf.mjs once, with FLAGS and no other flag, so the file never
// runs again in a child process that the 600 s limit of scripts/test.mjs cannot stop. Another flag, such as V8's
// single-thread mode, could also move the garbage collector's work onto the measured thread (see test/perf.mjs).
const all = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts['test:all'];
const guarded = readdirSync(new URL('./', import.meta.url)).filter((f) => f.endsWith('.test.mjs') && /from '\.\/perf\.mjs'/.test(readFileSync(new URL(f, import.meta.url), 'utf8')));
for (const f of ['assistant-guards.test.mjs', 'perf.test.mjs', 'removal-guard.test.mjs']) assert.ok(guarded.includes(f), `${f} imports test/perf.mjs`);
for (const f of guarded) {
  const starts = all.split(' && ').filter((step) => step.includes(`test/${f}`));
  assert.deepEqual(starts, [`node ${FLAGS.join(' ')} test/${f}`], `test:all starts test/${f} once, with ${FLAGS.join(' ')}`);
}
console.log(`perf guard checks passed (one unit: ${one.units.toFixed(2)} units, ${one.ms.toFixed(1)} ms CPU)`);
