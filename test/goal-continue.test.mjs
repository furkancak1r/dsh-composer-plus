// Goal continue (Host half). At each idle edge of a top-level chat whose goal is active but not armed, the
// goal is re-armed (dsh's goal driver starts the next round). On by default, a saved off stays off; an armed goal, a
// paused/cleared goal and a subagent chat are left alone; resumes that produce no new events stop after the stuck limit.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os, { tmpdir } from 'node:os';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { GOAL_CONTINUE_PATH, GOAL_CONTINUE_STUCK_MAX, installGoalContinue, goalContinueStore } from '../index.js';
// goalContinue's busy() guard reads loadavg: on a loaded machine (the parallel test runner) it delays a resume
// by 30 s and the waits below time out for no product reason. The env seam tells busy() the machine is idle.
process.env.DSH_COMPOSER_PLUS_TEST_NOT_BUSY = '1';

const root = await mkdtemp(join(tmpdir(), 'cp-goal-continue-'));
try {
  const home = join(root, 'home');
  const file = join(home, 'storages/dsh-composer-plus/goal-continue.json');
  await mkdir(join(home, 'storages/dsh-composer-plus'), { recursive: true });

  const listeners = {};
  const routes = new Map();
  let effectStop;
  const resumes = [];
  let goalView = { id: 'goal-1', revision: 2, phase: 'active', activation: 'disarmed' };
  const services = {
    goals: {
      get: () => goalView,
      resume: (agent, ref) => { resumes.push({ id: agent.id, ref }); goalView = { ...goalView, activation: 'armed' }; },
    },
  };
  const installed = {
    on: (name, fn) => { listeners[name] = fn; },
    effect: (fn) => { effectStop = fn(); },
    get: (name) => services[name],
    logger: { warn() {} },
    connection: { fetch: { register: (route) => routes.set(route.path, route) } },
  };
  let seq = 100;
  const agent = { id: 's1', status: 'idle', session: { id: 's1', header: { cwd: root }, snapshotEvents: () => [{ seq }] } };
  const subAgent = { id: 'sub', status: 'idle', session: { id: 'sub', header: { cwd: root, origin: 'subagent' }, snapshotEvents: () => [{ seq }] } };
  const idle = (a = agent, status = 'idle') => listeners['agent/status']({ agent: a, status });

  installGoalContinue(installed, home, file);
  assert.equal(typeof listeners['agent/status'], 'function', 'idle listener registered');
  assert.ok(routes.has(GOAL_CONTINUE_PATH), 'route registered');

  // A saved off stays off.
  await writeFile(file, '{"on":false}');
  await idle();
  assert.equal(resumes.length, 0, 'saved off: no resume');

  // A broken file is off (the lost choice can be an off) and stays as it is.
  for (const broken of ['{broken', '', '{"sessions":{}}']) {
    await writeFile(file, broken);
    await idle();
    assert.equal(resumes.length, 0, `broken file: no resume (${broken})`);
    assert.equal(await readFile(file, 'utf8'), broken, 'broken file: not replaced');
  }

  // On by default: no file -> the first idle edge resumes.
  await rm(file);
  assert.equal((await goalContinueStore(file).read()).on, true, 'no file: on');
  await idle();
  assert.equal(resumes.length, 1, 'first idle edge resumes once');
  assert.deepEqual(resumes[0].ref, { id: 'goal-1', revision: 2 });

  // Armed now: dsh's driver continues by itself; our edge does nothing.
  await idle();
  assert.equal(resumes.length, 1, 'armed goal is left to the driver');

  agent.session.snapshotEvents = () => [{ seq }, { seq: seq + resumes.length, type: 'goal/change', data: { operation: 'resume' } }];
  // Disarmed again with no new events: stuck counts up and stops at the limit.
  goalView = { ...goalView, activation: 'disarmed' };
  await idle();
  assert.equal(resumes.length, 2, 'second resume with the same seq');
  goalView = { ...goalView, activation: 'disarmed' };
  await idle();
  assert.equal(resumes.length, 3, 'third resume with the same seq');
  goalView = { ...goalView, activation: 'disarmed' };
  await idle();
  assert.equal(resumes.length, 3, `stops after ${GOAL_CONTINUE_STUCK_MAX} stuck resumes`);

  // Progress (a new event) resets the guard.
  seq += 1;
  await idle();
  assert.equal(resumes.length, 4, 'new events resume again');

  // Paused, cleared and subagent chats are left alone.
  goalView = { ...goalView, phase: 'paused', activation: 'disarmed' };
  seq += 1;
  await idle();
  assert.equal(resumes.length, 4, 'paused goal untouched');
  goalView = { ...goalView, phase: 'active' };
  await idle(subAgent);
  assert.equal(resumes.length, 4, 'subagent chat untouched');
  await idle(agent, 'running');
  assert.equal(resumes.length, 4, 'non-idle edge ignored');

  // The route toggles the switch.
  const route = routes.get(GOAL_CONTINUE_PATH);
  const off = await route.fetch({ method: 'POST', url: 'http://x/api/composer-plus.goal-continue', json: async () => ({ on: false }) });
  assert.equal(off.status ?? 200, 200);
  goalView = { ...goalView, activation: 'disarmed' };
  seq += 1;
  await idle();
  assert.equal(resumes.length, 4, 'route off stops resumes');

  // Counters persist in the store file across a reinstall.
  const saved = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.on, false);
  assert.equal(saved.sessions.s1.rounds, 4);
  assert.equal(saved.sessions.s1.lastSeq, 101);
  const toggle = (on) => route.fetch({ method: 'POST', json: async () => ({ on }) });
  await toggle(true);
  const started = Promise.withResolvers();
  const delayed = Promise.withResolvers();
  let attempts = 0;
  services.goals.resume = async () => { attempts++; started.resolve(); await delayed.promise; };
  const first = idle();
  const concurrent = idle();
  await started.promise;
  await Promise.all([concurrent, idle()]);
  assert.equal(attempts, 1, 'one claim across the settings read and pending resume');
  assert.equal((await goalContinueStore(file).read()).sessions.s1.rounds, 4);
  delayed.resolve();
  await first;
  assert.equal((await goalContinueStore(file).read()).sessions.s1.rounds, 5);

  goalView.id = 'goal-2';
  services.goals.resume = async () => { attempts++; throw Error('resume rejected'); };
  for (let i = 0; i < GOAL_CONTINUE_STUCK_MAX + 2; i++) await idle();
  assert.equal(attempts, 1 + GOAL_CONTINUE_STUCK_MAX, 'bounded rejections for a new goal at the same seq');
  assert.equal((await goalContinueStore(file).read()).sessions.s1.rounds, 5);
  seq++;
  const before = attempts;
  const pending = idle();
  agent.status = 'running';
  await pending;
  agent.status = 'idle';
  const changed = idle();
  goalView.revision++;
  await changed;
  assert.equal(attempts, before, 'recheck idle and goal revision after reading settings');

  const { loadavg } = os;
  const { setTimeout, clearTimeout } = globalThis;
  const timers = new Set();
  try {
    os.loadavg = () => [Infinity];
    syncBuiltinESMExports();
    globalThis.setTimeout = (fn, ms) => { assert.equal(ms, 30000); timers.add(fn); return fn; };
    globalThis.clearTimeout = (fn) => timers.delete(fn);
    const schedule = async () => {
      delete process.env.DSH_COMPOSER_PLUS_TEST_NOT_BUSY;
      await idle();
      await idle();
      assert.equal(timers.size, 1);
      process.env.DSH_COMPOSER_PLUS_TEST_NOT_BUSY = '1';
      return [...timers][0];
    };
    const retry = await schedule();
    timers.delete(retry);
    goalView.id = 'goal-3';
    await retry();
    assert.equal(attempts, before, 'a retry cannot resume a replacement goal');
    await schedule();
    await toggle(false);
    assert.equal(timers.size, 0, 'disable cancels retry');
    await toggle(true);
    await schedule();
    effectStop();
    assert.equal(timers.size, 0, 'dispose cancels retry');
    await idle();
    assert.equal(attempts, before);
  } finally {
    Object.assign(globalThis, { setTimeout, clearTimeout });
    os.loadavg = loadavg;
    syncBuiltinESMExports();
  }
  console.log('ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
