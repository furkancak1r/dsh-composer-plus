// Goal continue (Host half). At each idle edge of a top-level chat whose goal is active but not armed, the
// goal is re-armed (dsh's goal driver starts the next round). Off by default; an armed goal, a paused/cleared
// goal and a subagent chat are left alone; resumes that produce no new events stop after the stuck limit.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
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
  const savedRounds = async () => { try { return JSON.parse(await readFile(file, 'utf8')).sessions?.s1?.rounds ?? 0; } catch { return 0; } };
  const idle = async (a = agent, status = 'idle') => {
    const before = resumes.length;
    listeners['agent/status']({ agent: a, status });
    // The handler reads/writes the store file; wait until any resume lands (or 2 s pass).
    for (let i = 0; i < 200 && resumes.length === before; i++) await new Promise((r) => setTimeout(r, 10));
    // The Host saves a resume after it lands and skips each idle edge of the chat until that save ends (a slow CI disk
    // took longer than the short wait below). Wait until the file has the new round count.
    for (let i = 0; i < 200 && resumes.length !== before && await savedRounds() !== resumes.length; i++) await new Promise((r) => setTimeout(r, 10));
    if (resumes.length !== before) assert.equal(await savedRounds(), resumes.length, 'the resume is saved');
    for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  };

  installGoalContinue(installed, home, file);
  assert.equal(typeof listeners['agent/status'], 'function', 'idle listener registered');
  assert.ok(routes.has(GOAL_CONTINUE_PATH), 'route registered');

  // Off by default: no file -> no resume.
  await idle();
  assert.equal(resumes.length, 0, 'off by default: no resume');

  // Turn it on through the store (same change the route makes).
  await goalContinueStore(file).change((s) => ({ ...s, on: true }));
  await idle();
  assert.equal(resumes.length, 1, 'first idle edge resumes once');
  assert.deepEqual(resumes[0].ref, { id: 'goal-1', revision: 2 });

  // Armed now: dsh's driver continues by itself; our edge does nothing.
  await idle();
  assert.equal(resumes.length, 1, 'armed goal is left to the driver');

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
  effectStop?.();
  console.log('ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
