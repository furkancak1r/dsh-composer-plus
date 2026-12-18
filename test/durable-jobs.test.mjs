import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, appendFileSync, writeFileSync, renameSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir, hostname } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDurableJobs, JobFailure } from '../src/durable-jobs.mjs';
import { LockedError, CorruptLogError } from '../src/pdos/store/event-log.mjs';

const budget = { maxAttempts: 5, maxElapsedMs: 300000, maxTokens: 100 };
const input = { workspaceId: 'ws', kind: 'notify', idempotencyKey: 'fingerprint', budget };
const notify = async (job, { step }) => step('notify', () => true);
const never = () => new Promise(() => {});
function fixture(t, options = {}) {
  const home = mkdtempSync(join(tmpdir(), 'cp-jobs-'));
  const dir = join(home, 'storages', 'dsh-composer-plus', 'jobs');
  const file = join(dir, 'events.jsonl');
  let clock = 1000, store;
  const open = extra => openDurableJobs(home, { now: () => clock, random: () => 0, execute: notify, ...options, ...extra });
  function restart(extra) {
    store?.close();
    store = open(extra);
    return store;
  }
  t.after(() => { store?.close(); rmSync(home, { recursive: true, force: true }); });
  restart();
  return { home, dir, file, open, restart, get store() { return store; }, advance(ms) { clock += ms; },
    records: () => readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line).job) };
}

test('single writer, durable key, independent snapshots and bounded inputs', t => {
  const f = fixture(t);
  const j = f.store.enqueue(input);
  assert.throws(() => f.open(), LockedError);
  assert.equal(f.store.enqueue(input).id, j.id);
  j.history.length = 0;
  j.budget.maxTokens = 1;
  assert.equal(f.store.get(j.id).history.length, 1);
  assert.equal(f.store.get(j.id).budget.maxTokens, 100);
  assert.equal(f.restart().enqueue(input).requestId, j.requestId);
  for (const patch of [{ workspaceId: '../w' }, { workspaceId: 'other' }, { kind: 'constructor' },
    { budget: { ...budget, maxAttempts: 0 } }, { budget: { ...budget, maxTokens: Infinity } },
    { checkpoint: { text: 'secret' } }, { checkpoint: { steps: ['notify'] } }, { command: 'no' },
    { approvalState: 'approved' }, { destructive: true }]) {
    assert.throws(() => f.store.enqueue({ ...input, ...patch }), TypeError);
  }
  assert.throws(() => f.store.list(101));
  assert.equal(f.records().length, 1);
});

test('plan reserves before prompt, persists IDs and skips confirmed steps after a transient rejection', async t => {
  const calls = [];
  const f = fixture(t, { execute: async (j, { step }) => {
    const id = await step('session', () => { calls.push('session'); return 'session-1'; });
    assert.equal(id, 'session-1');
    await step('plan', () => { calls.push('plan'); return true; });
    await step('prompt', () => {
      const pending = f.records().at(-1);
      assert.equal(pending.requestId, j.requestId);
      assert.equal(pending.tokensReserved, 40 * j.attempts);
      assert.equal(pending.checkpoint.pending, 'prompt');
      calls.push(j.requestId);
      if (j.attempts === 1) throw new JobFailure(429, { notDispatched: true });
      return true;
    }, 40);
    await step('notify', () => { calls.push('notify'); return true; });
  } });
  const j = f.store.enqueue({ ...input, kind: 'plan' });
  assert.equal((await f.store.tick()).state, 'retrying');
  f.restart();
  assert.equal(await f.store.tick(), null);
  f.advance(1000);
  const done = await f.store.run(j.id);
  assert.equal(done.state, 'done');
  assert.equal(done.tokensReserved, 80);
  assert.deepEqual(calls, ['session', 'plan', j.requestId, j.requestId, 'notify']);
  assert.equal(await f.restart().tick(), null);
  assert.equal(f.store.enqueue({ ...input, kind: 'plan' }).state, 'done');
});

test('never call over budget, never skip plan or finish before notification', async t => {
  let calls = 0;
  const f = fixture(t, { execute: async (j, { step }) => {
    if (j.kind === 'task') return step('task', () => 'task-1');
    if (j.kind === 'plan' && j.idempotencyKey !== 'skip') {
      await step('session', () => 'session-1');
      await step('plan', () => true);
      await step('prompt', () => { calls++; return true; }, j.idempotencyKey === 'over' ? 101 : 40);
    } else if (j.kind === 'plan') await step('prompt', () => { calls++; return true; }, 40);
  } });
  for (const [kind, key] of [['notify', 'omit'], ['task', 'task'], ['plan', 'skip'], ['plan', 'over'], ['plan', 'plan']]) {
    f.store.enqueue({ ...input, kind, idempotencyKey: key });
    const result = await f.store.tick();
    assert.equal(result.state, 'failed');
    if (key === 'over') assert.equal(result.lastError, 'tokens');
  }
  assert.equal(calls, 1);
});

test('persist denial, pause, resume and stop without reviving a cancelled job', async t => {
  const f = fixture(t);
  const a = f.store.enqueue({ ...input, approvalState: 'pending' });
  assert.throws(() => f.store.resume(a.id));
  assert.equal(await f.store.tick(), null);
  f.store.deny(a.id);
  assert.equal(f.restart().approve(a.id).approvalState, 'denied');
  assert.equal(f.store.enqueue(input).state, 'cancelled');
  const b = f.store.enqueue({ ...input, idempotencyKey: 'b' });
  f.store.pause(b.id);
  assert.equal(await f.restart().tick(), null);
  f.store.resume(b.id);
  assert.equal((await f.store.tick()).state, 'done');
  const c = f.store.enqueue({ ...input, idempotencyKey: 'c' });
  f.store.cancel(c.id);
  assert.equal(f.restart().resume(c.id).state, 'cancelled');
  assert.equal(await f.store.tick(), null);
});

test('typed transient errors only, jitter, circuit across jobs, durable cooldown and hard attempt ceiling', async t => {
  const errors = ['network', 503, 'aiproxy-outage', 429];
  const f = fixture(t, { execute: async () => { throw new JobFailure(errors.shift()); } });
  const first = f.store.enqueue({ ...input, budget: { ...budget, maxAttempts: 4 } });
  for (const [ms, code] of [[1000, 'network'], [2000, 'server'], [60000, 'aiproxy-outage']]) {
    const result = await f.store.tick();
    assert.equal(result.state, 'retrying');
    assert.equal(result.lastError, code);
    assert.equal(result.nextRun, result.history.at(-1).at + ms);
    if (ms === 60000) {
      assert.equal(result.reason, 'circuit open');
      f.restart();
      const other = f.store.enqueue({ ...input, idempotencyKey: 'second' });
      assert.equal((await f.store.tick()).reason, 'circuit open');
      assert.equal(f.store.get(other.id).attempts, 0);
      f.store.cancel(other.id);
    }
    f.advance(ms);
  }
  assert.equal((await f.store.run(first.id)).state, 'failed');
  assert.equal(await f.restart().tick(), null);
  assert.equal(errors.length, 0);
});

test('raw provider text, destructive commands, denied approval and explicit stop never trigger retry', async t => {
  const f = fixture(t, { execute: async j => {
    if (j.destructive) throw new JobFailure(500);
    if (j.idempotencyKey === 'deny') throw new JobFailure('denied');
    if (j.idempotencyKey === 'stop') throw new JobFailure('stopped');
    throw new Error('HTTP 429 Bearer SECRET_TOKEN' + 'x'.repeat(100000));
  } });
  for (const key of ['destroy', 'deny', 'stop', 'raw']) {
    const j = f.store.enqueue({ ...input, idempotencyKey: key, ...(key === 'destroy' && { destructive: true, approvalState: 'pending' }) });
    if (j.destructive) f.store.approve(j.id);
    const out = await f.store.run(j.id);
    assert.equal(out.state, ['stop', 'deny'].includes(key) ? 'cancelled' : 'failed');
    assert.equal(out.attempts, 1);
  }
  assert.doesNotMatch(readFileSync(f.file, 'utf8'), /SECRET_TOKEN|Bearer/);
  assert.equal(await f.restart().tick(), null);
});

test('abandoned writer, torn journal, concurrent recovery and PDOS receipt never duplicate task', async t => {
  const calls = [], gate = Promise.withResolvers();
  const f = fixture(t, { execute: async (j, { step }) => {
    const task = await step('task', () => { calls.push('task'); return never(); });
    assert.equal(task, 'task-1');
    await step('notify', () => { calls.push('notify'); return true; });
  } });
  const j = f.store.enqueue({ ...input, kind: 'task' });
  const initial = f.store.run(j.id);
  assert.equal(f.records().at(-1).checkpoint.pending, 'task');
  f.store.close();
  await initial;
  // Simulate the bytes left by a killed writer, including a partial last append.
  writeFileSync(join(f.dir, 'pdos.lock'), JSON.stringify({ pid: 2147483647, host: hostname(), token: 'dead' }));
  appendFileSync(f.file, '{"type":"job","seq":');
  let reads = 0;
  const jobs = f.restart({ reconcile: async () => { reads++; return gate.promise; } });
  assert.throws(() => f.open(), LockedError);
  const a = jobs.tick(), b = jobs.tick();
  gate.resolve({ status: 'applied', value: 'task-1' });
  await Promise.all([a, b]);
  assert.equal(reads, 1);
  assert.deepEqual(calls, ['task', 'notify']);
  assert.equal(f.restart().get(j.id).state, 'done');
  assert.equal(f.store.get(j.id).checkpoint.taskId, 'task-1');
});

test('unknown effect is quarantined until explicit evidence, never polled in a loop', async t => {
  let calls = 0, reads = 0;
  const f = fixture(t, { execute: async (j, { step }) => step('notify', () => {
    calls++;
    throw new JobFailure(503);
  }), reconcile: () => { reads++; } });
  const j = f.store.enqueue(input);
  assert.equal((await f.store.tick()).state, 'blocked');
  assert.equal(await f.restart().tick(), null);
  assert.equal((await f.store.run(j.id)).state, 'blocked');
  assert.equal(await f.store.tick(), null);
  assert.equal(reads, 1);
  const verified = f.restart({ reconcile: () => ({ status: 'applied' }) });
  assert.equal((await verified.run(j.id)).state, 'done');
  assert.equal(calls, 1);
});

test('cancel during recovery settles without adapter cooperation, ignores late absence', async t => {
  const gate = Promise.withResolvers();
  let recoverySignal;
  const f = fixture(t, { execute: (j, { step }) => step('notify', never) });
  const j = f.store.enqueue(input);
  const initial = f.store.tick();
  f.store.close();
  await initial;
  const jobs = f.restart({ reconcile: (_, signal) => { recoverySignal = signal; return gate.promise; } });
  const pending = jobs.tick();
  jobs.cancel(j.id);
  assert.equal(recoverySignal.aborted, true);
  assert.equal((await pending).state, 'cancelled');
  gate.resolve({ status: 'absent' });
  assert.equal(await f.restart().tick(), null);
  assert.equal(f.store.get(j.id).attempts, 1);
});

test('deadline also bounds stuck reconciliation and unknown effects stay blocked', async t => {
  const f = fixture(t, { now: Date.now, execute: (j, { step }) => step('notify', never) });
  const j = f.store.enqueue({ ...input, budget: { ...budget, maxElapsedMs: 250 } });
  const interrupted = f.store.tick();
  f.store.close();
  await interrupted;
  let signal;
  const jobs = f.restart({ reconcile: (_, s) => { signal = s; return never(); } });
  const result = await Promise.race([jobs.tick(), new Promise(resolve => {
    const timeout = setTimeout(() => resolve(null), 1500);
    t.after(() => clearTimeout(timeout));
  })]);
  assert.equal(signal.aborted, true);
  assert.equal(result.state, 'blocked');
  assert.equal(result.lastError, 'deadline');
  assert.equal(await jobs.tick(), null);
  assert.equal(jobs.get(j.id).attempts, 1);
});

test('deadline write failure rejects the run and closes the writer without a timer exception', async t => {
  const f = fixture(t, { now: Date.now, execute: never });
  f.store.enqueue({ ...input, budget: { ...budget, maxElapsedMs: 150 } });
  const pending = f.store.tick();
  renameSync(f.file, f.file + '.original');
  mkdirSync(f.file);
  await assert.rejects(pending, { code: 'EISDIR' });
  assert.throws(() => f.store.list());
});

test('bounded history on disk replay, fail closed on corrupted durable records', t => {
  const f = fixture(t);
  const j = f.store.enqueue(input);
  for (let i = 0; i < 30; i++) { f.store.pause(j.id); f.store.resume(j.id); }
  assert.equal(f.restart().get(j.id).history.length, 50);
  f.store.close();
  writeFileSync(f.file, readFileSync(f.file, 'utf8').replace('"queued"', '"done"'));
  assert.throws(() => f.open(), CorruptLogError);
});

test('an unconfirmed notify is never success, verified absence resumes after the confirmed task', async t => {
  let tasks = 0, notifications = 0;
  const f = fixture(t, { execute: async (j, { step }) => {
    const task = await step('task', () => { tasks++; return 'only-task'; });
    assert.equal(task, 'only-task');
    await step('notify', () => ++notifications === 2);
  } });
  const j = f.store.enqueue({ ...input, kind: 'task' });
  assert.equal((await f.store.run(j.id)).state, 'blocked');
  const recovered = f.restart({ reconcile: () => ({ status: 'absent' }) });
  assert.equal((await recovered.run(j.id)).state, 'done');
  assert.equal(tasks, 1);
  assert.equal(notifications, 2);
});

test('pause fences late completions, shutdown releases a stuck adapter and a new writer can recover', async t => {
  const gate = Promise.withResolvers();
  let signal, late;
  const f = fixture(t, { execute: async (j, ctx) => {
    signal = ctx.signal;
    await ctx.step('task', () => gate.promise);
    await ctx.step('notify', () => { late = true; return true; });
  } });
  const j = f.store.enqueue({ ...input, kind: 'task' });
  const run = f.store.tick();
  f.store.pause(j.id);
  assert.equal((await run).state, 'waiting');
  assert.ok(signal.aborted);
  gate.resolve('task-1');
  assert.equal(f.store.resume(j.id).state, 'blocked');
  const jobs = f.restart({ reconcile: never });
  const stuck = jobs.run(j.id);
  jobs.close();
  assert.equal((await stuck).state, 'blocked');
  assert.equal(await f.restart().tick(), null);
  assert.equal(late, undefined);
});

test('a reserved prompt interrupted by shutdown cannot spend the same budget on recovery', async t => {
  const reached = Promise.withResolvers();
  let calls = 0;
  const f = fixture(t, { execute: async (j, { step }) => {
    await step('session', () => 'chat');
    await step('plan', () => true);
    await step('prompt', () => { calls++; reached.resolve(); return never(); }, 60);
    await step('notify', () => true);
  } });
  const j = f.store.enqueue({ ...input, kind: 'plan' });
  const run = f.store.tick();
  await reached.promise;
  f.store.close();
  await run;
  const jobs = f.restart({ reconcile: () => ({ status: 'absent' }) });
  const result = await jobs.tick();
  assert.equal(result.lastError, 'tokens');
  assert.equal(jobs.get(j.id).tokensReserved, 60);
  assert.equal(calls, 1);
});

test('elapsed budget includes paused and offline time, and cannot schedule a retry beyond deadline', async t => {
  let calls = 0;
  const f = fixture(t, { execute: () => { calls++; throw new JobFailure('network'); } });
  const short = { ...input, budget: { ...budget, maxElapsedMs: 1000 } };
  const j = f.store.enqueue(short);
  f.store.pause(j.id);
  f.advance(1000);
  f.restart().resume(j.id);
  assert.equal((await f.store.tick()).reason, 'deadline');
  assert.equal(calls, 0);
  f.store.enqueue({ ...short, idempotencyKey: 'another' });
  assert.equal((await f.store.tick()).reason, 'deadline');
  assert.equal(await f.restart().tick(), null);
  assert.equal(calls, 1);
});

test('overdue independent roots fill two slots, cancellation and suspend fence each adapter', async t => {
  const started = [], signals = new Map();
  const f = fixture(t, {
    rootOf: id => join(tmpdir(), id === 'alias' ? 'a' : id === 'nested' ? 'a/sub' : id),
    execute: async (j, { signal, step }) => step('notify', () => {
      started.push(j.workspaceId);
      signals.set(j.workspaceId, signal);
      return never();
    }),
  });
  const ids = {};
  for (const workspaceId of ['a', 'alias', 'nested', 'ab', 'c']) {
    ids[workspaceId] = f.store.enqueue({ ...input, workspaceId, idempotencyKey: workspaceId }).id;
    f.advance(10);
  }
  const a = f.store.tick(), b = f.store.tick();
  assert.deepEqual(started, ['a', 'ab']);
  assert.equal(await f.store.tick(), null);
  assert.equal((await f.store.run(ids.c)).state, 'queued');
  assert.throws(() => f.open(), LockedError);
  f.store.cancel(ids.ab);
  assert.equal((await b).state, 'cancelled');
  assert.equal(signals.get('a').aborted, false);
  const c = f.store.tick();
  assert.deepEqual(started, ['a', 'ab', 'c']);
  f.store.suspend('Watchers off');
  assert.ok([...signals.values()].every(s => s.aborted));
  assert.equal((await a).state, 'waiting');
  assert.equal((await c).state, 'waiting');
  f.restart({ execute: notify });
  assert.equal(f.store.get(ids.ab).state, 'cancelled');
  assert.equal((await f.store.tick()).state, 'blocked');
  assert.equal((await f.store.tick()).workspaceId, 'c');
  assert.equal((await f.store.tick()).workspaceId, 'alias');
  assert.equal((await f.store.tick()).workspaceId, 'nested');
  assert.equal(await f.store.tick(), null);
});

test('restart reconciles two interrupted effects once without replay or spinning', async t => {
  const f = fixture(t, { rootOf: id => join(tmpdir(), id),
    execute: (_, { step }) => step('notify', never) });
  for (const workspaceId of ['a', 'b']) f.store.enqueue({ ...input, workspaceId, idempotencyKey: workspaceId });
  const pending = [f.store.tick(), f.store.tick()];
  let probes = 0;
  f.restart({ reconcile: async j => { probes++; return j.workspaceId === 'b' ? { status: 'applied' } : null; } });
  await Promise.all(pending);
  const results = await Promise.all([f.store.tick(), f.store.tick()]);
  assert.deepEqual(results.map(j => j.state), ['blocked', 'done']);
  assert.equal(await f.store.tick(), null);
  assert.equal(await f.restart().tick(), null);
  assert.equal(probes, 2);
});
