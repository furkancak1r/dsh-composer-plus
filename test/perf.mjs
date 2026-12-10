// Relative wall-clock budgets for the perf guards in test/assistant-guards.test.mjs and
// test/removal-guard.test.mjs. An absolute millisecond limit flakes between machines (the same code measured
// 236-320 ms where a 200 ms limit stood), so each budget is a coefficient times a calibration unit measured on
// the machine that runs the test: the median time of a fixed arithmetic loop (13 000 000 Math.imul iterations,
// about ten milliseconds on an unloaded Apple-silicon Mac, measured once as the median of 7 after a warmup).
// The unit is measured lazily, at the first assertFast call, not at import: importing a test file must not fix
// the budgets to whatever load happened while the file was being loaded. A coefficient is the former
// millisecond limit divided by ten, so the budgets keep their old strictness on the reference machine and scale
// with the machine under test. They still catch an order-of-magnitude regression: the quadratic cases these
// guards were written for took seconds (thousands of calibration units), not tens.
import assert from 'node:assert/strict';

// Math.imul keeps the multiply in exact 32-bit arithmetic; a plain `i * 2654435761` exceeds 2^53 from
// i = 3 400 000 on, so the shifted value would come from a rounded double, not from the product.
const calibration = () => { let sink = 0; for (let i = 0; i < 13000000; i++) sink += (Math.imul(i, 2654435761) >>> 0) % 97; return sink; };
const medianOf = (times) => { const sorted = [...times].sort((a, b) => a - b); const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; };

let unitMs = null;

/** The calibration unit of this machine, in milliseconds, measured on first use and then kept. */
export function calibrationUnitMs() {
  if (unitMs === null) {
    calibration(); // warmup: the loop above is JIT-compiled before it is timed
    const times = [];
    for (let i = 0; i < 7; i++) { const started = performance.now(); calibration(); times.push(performance.now() - started); }
    unitMs = medianOf(times);
  }
  return unitMs;
}

/** Runs `fn` once untimed (the warmup), then `runs` times, and asserts that the median run stays under
 * `coeff` calibration units. Returns `{ value, ms }`: the last run's result and the median time. `fn` must be
 * repeatable: a pure check, or one that undoes its own side effect in the same call (a chat answer withdraws
 * itself, as the marks in test/assistant-guards.test.mjs do), because the warmup and every timed run call it. */
export function assertFast(label, coeff, fn, runs = 5) {
  fn();
  const unit = calibrationUnitMs();
  const times = []; let value;
  for (let i = 0; i < runs; i++) { const started = performance.now(); value = fn(); times.push(performance.now() - started); }
  const ms = medianOf(times);
  assert.ok(ms < coeff * unit, `${label}: median ${ms.toFixed(1)} ms over ${runs} runs is over ${coeff} x calibration (${unit.toFixed(1)} ms)`);
  return { value, ms };
}
