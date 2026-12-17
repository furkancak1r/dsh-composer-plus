// Relative CPU-time budgets for the perf guards in test/assistant-guards.test.mjs and test/removal-guard.test.mjs.
// An absolute millisecond limit flakes between machines (the same code measured 236-320 ms where a 200 ms limit
// stood), so each budget is a coefficient times a calibration unit: the time of a fixed arithmetic loop (13 000 000
// Math.imul iterations, about ten milliseconds on an unloaded Apple-silicon Mac). A coefficient is the former
// millisecond limit divided by ten, so the budgets keep their old strictness on the reference machine and scale with
// the machine under test. They still catch an order-of-magnitude regression: the quadratic cases these guards were
// written for took seconds (thousands of calibration units), not tens.
//
// Under load (the full `npm test` with 8 or 16 jobs, load average up to 40) three things made the check flake. Each
// has its fix here:
// 1. Wall time also counts the time that the thread waits for a core (1268 ms of wall time for 289 ms of CPU time).
//    Both times are the CPU time of this thread (user + system).
// 2. The speed of a core changes over time, so a unit measured once does not fit a later run. Each run gets its own
//    calibration, right before and right after it, and the check uses the median of the per-run ratios.
// 3. V8 optimizes hot code on background threads. When these threads get no core, the same code runs 40 to 60 times
//    slower in a lower tier (the calibration loop: 11 ms optimized, 540 to 620 ms before), from a moment that changes
//    in each run. With FLAGS (below), V8 compiles optimized code on this thread, at the same point in each run, and
//    that time counts too. On Node 26 on a Mac (load average 7.4 on 10 cores), the slowest row of
//    test/removal-guard.test.mjs took 126 to 138 units without FLAGS and 15.9 with them, of a budget of 50.
//    `npm test` starts these files with FLAGS. A file started without them runs again with them (see below).
// FLAGS leave the work of V8's garbage collector on its own threads. The earlier choice, V8's single-thread mode, also
// moved that work to this thread: on Node 24 (CI run 50028289007) the row "a(x)" then took 42 to 55 units of its
// budget of 50. Which part of the moved work made that difference is not measured.
// ponytail: time off the CPU of this thread does not count: a wait for a core, a disk or a lock, and also the work
// of a child process or a synchronous wait for one. These guards catch work that grows too fast in this thread, and
// the guarded code (index.js) starts no child process today. Upgrade path, when a guarded path gets one: also assert
// that the wall time of a run stays under about ten times the budget.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

/** The V8 flags of each file that imports this one. test/perf.test.mjs checks that `test:all` gives them. */
export const FLAGS = ['--no-concurrent-recompilation', '--no-concurrent-osr'];
if (!FLAGS.every((flag) => process.execArgv.includes(flag))) {
  // A file started without FLAGS (for example `node test/removal-guard.test.mjs`) runs again one time with them, and
  // this process only waits for that child: the child gets FLAGS in its execArgv, so it does not come here. ESM loads
  // and links the whole import graph (also ../index.js) before this line runs, but no code of the Host runs: the test
  // files import this file before ../index.js. The modules before this file (test/temp-home.mjs) run in both
  // processes. The 600 s limit of scripts/test.mjs stops only this process, so `npm test` starts these files with
  // FLAGS and never comes here.
  const child = spawnSync(process.execPath, [...FLAGS, ...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit' });
  if (child.error) throw child.error;
  if (child.signal) console.error(`${process.argv[1]}: the run with ${FLAGS.join(' ')} stopped on ${child.signal}`);
  process.exit(child.status ?? 1);
}

// Math.imul keeps the multiply in exact 32-bit arithmetic; a plain `i * 2654435761` exceeds 2^53 from
// i = 3 400 000 on, so the shifted value would come from a rounded double, not from the product.
export const calibration = () => { let sink = 0; for (let i = 0; i < 13000000; i++) sink += (Math.imul(i, 2654435761) >>> 0) % 97; return sink; };
const medianOf = (times) => { const sorted = [...times].sort((a, b) => a - b); const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; };
// process.threadCpuUsage needs Node 22.19 or 23.9. Before that, process.cpuUsage also counts the other threads of the
// process (the garbage collector's helper threads), so a run and a unit can both get longer, and the ratio less exact.
const usage = process.threadCpuUsage ?? process.cpuUsage;
const cpuMs = () => { const { user, system } = usage(); return (user + system) / 1000; };
const cpuOf = (f) => { const started = cpuMs(); const value = f(); return { ms: cpuMs() - started, value }; };
let warm = false;
// The calibration loop gets faster in steps while V8 optimizes it (Node 26 with synchronous compiles: 518-600 ms at
// the first two calls, 11-16 ms from the third; Node 22: about 10 ms from the first). A unit measured before the last
// step would make every budget up to 50 times looser, so call it until the last two calls are each at most twice the
// fastest call: at least 3 calls, at most 20. test/perf.test.mjs checks that the unit is stable after this.
const warmUp = () => {
  const times = [];
  for (let i = 0; i < 20; i++) {
    times.push(cpuOf(calibration).ms);
    const fastest = Math.min(...times);
    if (times.length >= 3 && times.slice(-2).every((ms) => ms <= 2 * fastest)) break;
  }
  warm = true;
};

/** Runs `fn` twice untimed (the warmup), then `runs` times between calibrations, and asserts that the median of the
 * per-run ratios (CPU time of `fn` / mean CPU time of the calibration before and after it) stays under `coeff`.
 * Returns `{ value, ms, units }`: the last run's result, the median CPU time of `fn` and the median ratio. `fn` must be
 * repeatable: a pure check, or one that undoes its own side effect in the same call (a chat answer withdraws itself,
 * as the marks in test/assistant-guards.test.mjs do), because the warmup and every timed run call it. */
export function assertFast(label, coeff, fn, runs = 5) {
  if (!warm) warmUp();
  fn(); fn();
  const times = [], ratios = []; let value; let before = cpuOf(calibration).ms;
  for (let i = 0; i < runs; i++) {
    const run = cpuOf(fn); const after = cpuOf(calibration).ms;
    value = run.value; times.push(run.ms); ratios.push(run.ms / ((before + after) / 2)); before = after;
  }
  const units = medianOf(ratios), ms = medianOf(times);
  assert.ok(units < coeff, `${label}: median ${units.toFixed(1)} calibration units over ${runs} runs is over ${coeff} (median CPU time ${ms.toFixed(1)} ms)`);
  return { value, ms, units };
}
