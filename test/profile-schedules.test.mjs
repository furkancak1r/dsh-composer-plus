// Profile schedules (8B.3): one dsh automation task per scheduled profile, dedicated chat bound
// to the profile, default project selection, both dsh schedule service shapes, cleanup on edit/off/remove.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { installProfileSchedules, profileScheduleApi } from '../src/profile-schedules.mjs';

const roots = [];
const temp = () => { const r = mkdtempSync(join(tmpdir(), 'cp-profile-schedules-')); roots.push(r); return r; };
try {
  const schedule = { time: '07:50', weekdays: [1, 2, 3, 4, 5], prompt: 'Run the morning checks.' };
  const profile = (patch = {}) => ({ id: 'prof_00000000-0000-0000-0000-000000000001', name: 'ci-doctor', displayName: 'CI Doctor', schedule, defaultProjectId: 'ws-b', ...patch });

  // Adapter shapes: 0.2.2 edit shape and 0.2.0/0.2.1 delete shape.
  {
    const calls = [];
    const service = {
      edit: async (req, actor) => { calls.push(['edit', req, actor]); return { ok: true }; },
      create: async (req, actor) => { calls.push(['create', req, actor]); return { id: 'task-a' }; },
    };
    const api = profileScheduleApi(service, 'Europe/Istanbul');
    assert.ok(api);
    assert.equal(await api.create('s-1', profile(), schedule), 'task-a');
    assert.deepEqual(calls[0], ['create', { title: 'Profile @ci-doctor', prompt: schedule.prompt, timing: { kind: 'weekly', weekly: { time: '07:50:00', time_zone: 'Europe/Istanbul', weekdays: [1, 2, 3, 4, 5] } }, target: { kind: 'session', sessionId: 's-1' } }, 's-1']);
    await api.remove('s-1', 'task-a');
    assert.deepEqual(calls[1], ['edit', { id: 'task-a', action: 'delete' }, 's-1']);
    assert.equal(profileScheduleApi({}, 'UTC'), undefined);
    assert.equal(profileScheduleApi({ create() {} }, 'UTC'), undefined);
  }
  {
    const calls = [];
    const service = {
      delete: async (req) => { calls.push(['delete', req]); return {}; },
      create: async (sessionId, req) => { calls.push(['create', sessionId, req]); return { id: 'task-b' }; },
    };
    const api = profileScheduleApi(service, 'UTC');
    assert.equal(await api.create('s-2', profile(), schedule), 'task-b');
    assert.equal(calls[0][1], 's-2');
    assert.deepEqual(calls[0][2].weekly, { time: '07:50:00', time_zone: 'UTC', weekdays: [1, 2, 3, 4, 5] });
    await api.remove('s-2', 'task-b');
    assert.deepEqual(calls[1], ['delete', { sessionId: 's-2', id: 'task-b' }]);
  }

  const makeCtx = (service, workspaces = [{ id: 'ws-a' }, { id: 'ws-b' }]) => {
    const created = [];
    const ctx = {
      get: (name) => (name === 'schedule' ? (typeof service === 'function' ? service() : service) : name === 'workspaceRegistry' ? { list: () => workspaces } : undefined),
      sessionController: { create: async (opts) => { created.push(opts); return { sessionId: 's-' + created.length }; } },
      logger: { warn() {} },
      effect: (fn) => { ctx.off = fn(); },
    };
    return { ctx, created };
  };
  const makeProfiles = (list, on = true) => {
    const changes = [];
    const bound = [];
    const unbound = [];
    const handle = {
      on,
      isOn: () => handle.on,
      view: () => ({ on: handle.on, profiles: handle.profiles }),
      profiles: list,
      bind: (sessionId, p, source) => { bound.push([sessionId, p.id, source]); return true; },
      unbind: (sessionId, source) => { unbound.push([sessionId, source]); return true; },
      onChange: (fn) => { changes.push(fn); return () => {}; },
      ready: Promise.resolve(),
      emit: () => changes.forEach((fn) => fn()),
      bound, unbound, changes,
    };
    return handle;
  };

  // Create, keep, change schedule, switch default project, remove schedule, turn off, storage persists.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    const service = {
      calls: [],
      edit: async (req, actor) => { service.calls.push(['edit', req.id, req.action, actor]); return {}; },
      create: async (req, actor) => { service.calls.push(['create', req.target.sessionId, req.timing.weekly, actor]); return { id: 'task-' + service.calls.filter((c) => c[0] === 'create').length }; },
    };
    const { ctx, created } = makeCtx(service);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(profiles.changes.length, 1, 'subscribes to profile changes');
    assert.equal(schedules.view().tasks, 1);
    assert.equal(service.calls.length, 1);
    assert.equal(service.calls[0][0], 'create');
    assert.equal(service.calls[0][1], 's-1');
    assert.deepEqual(created, [{ workspaceId: 'ws-b' }], 'the dedicated chat opens in the default project');
    assert.deepEqual(profiles.bound, [['s-1', profile().id, 'schedule']]);
    const saved = JSON.parse(readFileSync(join(dir, 'profile-schedules.json'), 'utf8'));
    assert.equal(saved.tasks[profile().id].taskId, 'task-1');
    // Same signature: nothing new.
    profiles.emit(); await schedules.syncNow();
    assert.equal(service.calls.length, 1);
    // Time change: new task, old task removed, same chat reused.
    profiles.profiles = [profile({ schedule: { ...schedule, time: '08:00' } })];
    profiles.emit(); await schedules.syncNow();
    assert.equal(service.calls.length, 3, 'one create + one delete');
    assert.deepEqual(service.calls.slice(1).map((c) => c[0]).sort(), ['create', 'edit']);
    assert.equal(created.length, 1, 'same project: same chat');
    // Default project change: new chat in ws-a, old chat unbound, old task removed.
    profiles.profiles = [profile({ defaultProjectId: 'ws-a', schedule: { ...schedule, time: '08:00' } })];
    profiles.emit(); await schedules.syncNow();
    assert.deepEqual(created, [{ workspaceId: 'ws-b' }, { workspaceId: 'ws-a' }]);
    assert.ok(profiles.unbound.some(([s, src]) => s === 's-1' && src === 'schedule'), 'old chat unbound');
    assert.equal(schedules.view().tasks, 1);
    // Remove schedule: task removed, binding removed, no new chat.
    profiles.profiles = [profile({ schedule: null })];
    profiles.emit(); await schedules.syncNow();
    assert.equal(schedules.view().tasks, 0);
    assert.equal(service.calls.at(-1)[0], 'edit');
    assert.equal(service.calls.at(-1)[2], 'delete');
    assert.ok(profilesUnbound(profiles, 's-2'));
    // Turn profiles off: a schedule's task is removed and nothing is created.
    profiles.profiles = [profile()];
    profiles.on = true; profiles.emit(); await schedules.syncNow();
    const beforeOff = service.calls.length;
    profiles.on = false; profiles.emit(); await schedules.syncNow();
    assert.equal(schedules.view().tasks, 0);
    assert.equal(service.calls.length, beforeOff + 1);
    assert.equal(service.calls.at(-1)[0], 'edit');
    ctx.off?.();
  }
  function profilesUnbound(p, sessionId) { return p.unbound.some(([s]) => s === sessionId); }

  // Both service shapes end to end; missing schedule service and missing project record an error.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    const calls = [];
    const service = {
      delete: async (req) => { calls.push(['delete', req]); return {}; },
      create: async (sessionId, req) => { calls.push(['create', sessionId, req]); return { id: 'task-b' }; },
    };
    const { ctx, created } = makeCtx(service);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(calls[0][0], 'create');
    assert.equal(created[0].workspaceId, 'ws-b');
    profiles.on = false; profiles.emit(); await schedules.syncNow();
    assert.equal(calls.at(-1)[0], 'delete');
    ctx.off?.();
  }
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    const { ctx } = makeCtx(undefined, [{ id: 'ws-a' }]);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(schedules.view().tasks, 0);
    assert.match(Object.values(schedules.view().errors)[0], /schedule service/);
    ctx.off?.();
  }
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    const service = { edit: async () => ({}), create: async () => ({ id: 't' }) };
    const { ctx } = makeCtx(service, []);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.match(Object.values(schedules.view().errors)[0], /No dsh project/);
    ctx.off?.();
  }
  // A damaged or non-private state file is not read and never overwritten.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'profile-schedules.json'), '{broken', { mode: 0o600 });
    const service = { edit: async () => ({}), create: async () => ({ id: 't' }) };
    const { ctx } = makeCtx(service);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(schedules.view().tasks, 0);
    assert.equal(readFileSync(join(dir, 'profile-schedules.json'), 'utf8'), '{broken');
    ctx.off?.();
  }
  // The onChange subscription triggers a sync after the initial ready pass.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    const calls = [];
    const service = { edit: async (req) => { calls.push(['delete', req.id]); return {}; }, create: async () => { calls.push(['create']); return { id: 'task-r' }; } };
    const { ctx, created } = makeCtx(service);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(schedules.view().tasks, 1);
    assert.equal(created.length, 1);
    assert.equal(calls.length, 1);
    ctx.off?.();
  }
  // Model apply: the profile's model is applied to its schedule chat.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    const service = { edit: async () => ({}), create: async () => ({ id: 'task-m' }) };
    const { ctx } = makeCtx(service);
    const profiles = makeProfiles([profile({ model: 'demo/model' })]);
    const applied = [];
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir, applyModel: async (sessionId, model) => { applied.push([sessionId, model]); } });
    await schedules.ready;
    assert.deepEqual(applied, [['s-1', 'demo/model']]);
    ctx.off?.();
  }

  // Cleanup keeps the task when removal fails or the schedule service is missing, and retries later.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    let service = {
      failFor: null,
      edit: async (req) => { if (req.action === 'delete' && req.id === service.failFor) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return {}; },
      create: async () => ({ id: 'task-1' }),
    };
    const current = service;
    const { ctx } = makeCtx(() => current);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(schedules.view().tasks, 1);
    service.failFor = 'task-1';
    profiles.profiles = [profile({ schedule: null })];
    await schedules.syncNow();
    assert.equal(schedules.view().tasks, 1, 'failed delete keeps the tracked task');
    assert.match(Object.values(schedules.view().errors)[0], /could not be removed/);
    assert.equal(profiles.unbound.length, 0, 'binding stays while the task is still tracked');
    service.failFor = null;
    await schedules.syncNow();
    assert.equal(schedules.view().tasks, 0);
    assert.deepEqual(schedules.view().errors, {});
    assert.ok(profiles.unbound.some(([sid, src]) => sid === 's-1' && src === 'schedule'));
    // Missing service after a task exists: keep it and record the reason; restore and retry.
    const home2 = temp(); const dir2 = join(home2, 'storages', 'dsh-composer-plus'); mkdirSync(dir2, { recursive: true });
    const service3 = { edit: async () => ({}), create: async () => ({ id: 'task-3' }) };
    let available = service3;
    const ctx3 = makeCtx(() => available).ctx;
    const profiles3 = makeProfiles([profile()]);
    const schedules3 = installProfileSchedules(ctx3, home2, profiles3, { zone: 'UTC', dir: dir2 });
    await schedules3.ready;
    assert.equal(schedules3.view().tasks, 1);
    available = undefined;
    profiles3.profiles = [profile({ schedule: null })];
    await schedules3.syncNow();
    assert.equal(schedules3.view().tasks, 1, 'missing service keeps the tracked task');
    assert.match(Object.values(schedules3.view().errors)[0], /no schedule service/);
    available = service3;
    await schedules3.syncNow();
    assert.equal(schedules3.view().tasks, 0);
    assert.deepEqual(schedules3.view().errors, {});
    ctx3.off?.();
  }

  // Create, bind and save failures roll back the task and the new chat binding.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    let createOk = false;
    const calls = [];
    const service = {
      edit: async (req) => { calls.push(['delete', req.id]); return {}; },
      create: async () => { calls.push(['create']); if (!createOk) throw new Error('create failed'); return { id: 'task-rb' }; },
    };
    const { ctx } = makeCtx(service);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(schedules.view().tasks, 0);
    assert.match(Object.values(schedules.view().errors)[0], /create failed/);
    assert.equal(profiles.bound.length, 0, 'no binding when the task could not be created');
    // Binding failure removes the created task.
    createOk = true;
    profiles.bind = () => false;
    await schedules.syncNow();
    assert.equal(schedules.view().tasks, 0);
    assert.match(Object.values(schedules.view().errors)[0], /binding/);
    assert.deepEqual(calls.filter(([kind]) => kind === 'delete'), [['delete', 'task-rb']], 'the created task is removed');
    // Save failure removes the created task and unbinds the new session.
    const profiles2 = makeProfiles([]);
    const home2 = temp(); const dir2 = join(home2, 'storages', 'dsh-composer-plus'); mkdirSync(dir2, { recursive: true });
    const schedules2 = installProfileSchedules(makeCtx(service).ctx, home2, profiles2, { zone: 'UTC', dir: dir2 });
    await schedules2.ready;
    mkdirSync(join(dir2, 'profile-schedules.json'), { recursive: true });
    const callsBefore = calls.length;
    profiles2.profiles = [profile()];
    profiles2.emit(); await schedules2.syncNow();
    assert.equal(schedules2.view().tasks, 0, 'failed save keeps no task');
    assert.ok(profiles2.unbound.some(([sid, src]) => sid === 's-1' && src === 'schedule'), 'new binding rolled back');
    assert.ok(calls.slice(callsBefore).some(([kind, id]) => kind === 'delete' && id === 'task-rb'), 'new task removed after failed save');
    ctx.off?.();
  }

  // Replacing a task: if the old task cannot be removed, the new one is rolled back and the old one stays tracked.
  {
    const home = temp(); const dir = join(home, 'storages', 'dsh-composer-plus'); mkdirSync(dir, { recursive: true });
    let n = 0; let failRemove = null;
    const service = {
      edit: async (req) => { if (req.action === 'delete' && req.id === failRemove) throw new Error('busy'); return {}; },
      create: async () => ({ id: 'task-' + (++n) }),
    };
    const { ctx } = makeCtx(service);
    const profiles = makeProfiles([profile()]);
    const schedules = installProfileSchedules(ctx, home, profiles, { zone: 'UTC', dir });
    await schedules.ready;
    assert.equal(schedules.view().tasks, 1);
    const first = JSON.parse(readFileSync(join(dir, 'profile-schedules.json'), 'utf8')).tasks[profile().id].taskId;
    assert.equal(first, 'task-1');
    failRemove = 'task-1';
    profiles.profiles = [profile({ schedule: { ...schedule, time: '08:00' } })];
    await schedules.syncNow();
    assert.equal(schedules.view().tasks, 1, 'old task remains tracked');
    assert.match(Object.values(schedules.view().errors)[0], /previous profile schedule task/);
    assert.equal(JSON.parse(readFileSync(join(dir, 'profile-schedules.json'), 'utf8')).tasks[profile().id].taskId, 'task-1');
    failRemove = null;
    await schedules.syncNow();
    assert.equal(schedules.view().tasks, 1);
    assert.equal(JSON.parse(readFileSync(join(dir, 'profile-schedules.json'), 'utf8')).tasks[profile().id].taskId, 'task-3');
    ctx.off?.();
  }
} finally { for (const r of roots) rmSync(r, { recursive: true, force: true }); }
console.log('profile schedules checks passed');
