// Profile schedules (8B.3): a profile with a weekly schedule gets one dsh automation task
// that delivers its prompt to a dedicated chat bound to that profile. Off with Agent profiles.
// The Host owns only the task ids it creates; removing the schedule, the profile or turning
// profiles off removes those tasks. Storage: profile-schedules.json (owner-only, atomic).
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';

const FILE = 'profile-schedules.json';
const MAX_STATE = 256 * 1024;
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v, max = 256) => typeof v === 'string' && v.length > 0 && v.length <= max;
const refused = (message, status = 409) => Object.assign(new Error(message), { status });

function readPrivate(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return undefined;
  if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0) throw refused('Profile schedule storage is not private', 503);
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const s = fstatSync(fd);
    if (!s.isFile() || s.size > MAX_STATE || s.ino !== stat.ino || s.dev !== stat.dev) throw refused('Profile schedule storage changed', 503);
    return readFileSync(fd, 'utf8');
  } finally { closeSync(fd); }
}
function writePrivate(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = path + '.' + randomUUID();
  writeFileSync(tmp, JSON.stringify(value), { flag: 'wx', mode: 0o600, flush: true });
  renameSync(tmp, path);
}

/** dsh's schedule service in its two shapes (same adapter as morningSchedule), with the profile's weekly timing. */
export function profileScheduleApi(service, zone) {
  if (typeof service?.create !== 'function') return undefined;
  const weekly = (schedule) => ({ time: `${schedule.time}:00`, time_zone: zone, weekdays: [...schedule.weekdays] });
  const request = (profile, schedule) => ({ title: `Profile @${profile.name}`, prompt: schedule.prompt });
  if (typeof service.edit === 'function') return {
    create: async (sessionId, profile, schedule) => (await service.create({ ...request(profile, schedule), timing: { kind: 'weekly', weekly: weekly(schedule) }, target: { kind: 'session', sessionId } }, sessionId)).id,
    remove: (sessionId, id) => service.edit({ id, action: 'delete' }, sessionId),
  };
  if (typeof service.delete !== 'function') return undefined;
  return {
    create: async (sessionId, profile, schedule) => (await service.create(sessionId, { ...request(profile, schedule), weekly: weekly(schedule) })).id,
    remove: (sessionId, id) => service.delete({ sessionId, id }),
  };
}

export function installProfileSchedules(ctx, home, profiles, { zone, dir = join(home, 'storages', 'dsh-composer-plus'), applyModel } = {}) {
  const file = join(dir, FILE);
  const get = (name) => { try { return ctx.get?.(name); } catch { return undefined; } };
  const log = (message) => ctx.logger?.warn?.(`dsh-composer-plus: profile schedules: ${message}`);
  let state = { tasks: {}, errors: {} };
  let closed = false;
  try {
    const raw = readPrivate(file);
    if (raw !== undefined) {
      const saved = JSON.parse(raw);
      if (!plain(saved) || !plain(saved.tasks) || !plain(saved.errors ?? {})) throw new Error('damaged');
      const tasks = {};
      for (const [id, t] of Object.entries(saved.tasks)) {
        if (!isText(id, 128) || !plain(t) || !isText(t.taskId, 200) || !isText(t.sessionId, 128) || !isText(t.signature, 4096) || !isText(t.workspaceId, 128)) throw new Error('damaged');
        tasks[id] = { taskId: t.taskId, sessionId: t.sessionId, workspaceId: t.workspaceId, signature: t.signature };
      }
      const errors = {};
      for (const [id, e] of Object.entries(saved.errors ?? {})) if (isText(id, 128) && isText(e, 300)) errors[id] = e;
      state = { tasks, errors };
    }
  } catch (error) {
    if (error.code !== 'ENOENT') { closed = true; log(`not read: ${error?.message ?? error}`); }
  }
  const save = () => {
    if (closed) throw refused('Profile schedule storage unavailable', 503);
    writePrivate(file, state);
  };
  let queue = Promise.resolve();
  const workspaceOf = (profile) => {
    let list;
    try { list = get('workspaceRegistry')?.list?.(); } catch { list = undefined; }
    if (!Array.isArray(list) || list.length === 0) return undefined;
    const want = profile.defaultProjectId;
    const hit = isText(want, 128) ? list.find((w) => w?.id === want) : undefined;
    const chosen = hit ?? list[0];
    return isText(chosen?.id, 128) ? chosen.id : undefined;
  };
  const signatureOf = (profile) => JSON.stringify({ time: profile.schedule.time, weekdays: profile.schedule.weekdays, prompt: profile.schedule.prompt, defaultProjectId: profile.defaultProjectId ?? null });
  /** Remove one dsh automation task. Returns true only when the service confirms (or there was nothing to remove). */
  const removeTask = async (api, entry) => {
    if (entry?.taskId === undefined || entry?.sessionId === undefined) return true;
    if (!api) return false;
    try { await api.remove(entry.sessionId, entry.taskId); return true; }
    catch (error) { log(`task ${entry.taskId} not removed: ${error?.code ?? error?.message ?? error}`); return false; }
  };
  const applyModelFor = async (sessionId, profile) => {
    if (!profile.model || typeof applyModel !== 'function') return;
    try { await applyModel(sessionId, profile.model); }
    catch (error) { log(`model for @${profile.name} not applied: ${error?.message ?? error}`); }
  };
  const syncOne = async (profile, api) => {
    const before = state.tasks[profile.id];
    const signature = signatureOf(profile);
    if (before && before.signature === signature && before.taskId) {
      if (Object.hasOwn(state.errors, profile.id)) {
        const prev = state;
        const { [profile.id]: _old, ...errors } = state.errors;
        state = { ...state, errors };
        try { save(); } catch (error) { state = prev; throw error; }
      }
      await applyModelFor(before.sessionId, profile);
      return;
    }
    const workspaceId = workspaceOf(profile);
    if (workspaceId === undefined) throw refused('No dsh project is available for the profile schedule');
    if (api === undefined) throw refused('This dsh has no schedule service: turn on Automation tasks in Plugins.');
    // Reuse the dedicated chat while it is in the same project; otherwise make one there.
    let sessionId = before && before.workspaceId === workspaceId ? before.sessionId : undefined;
    if (sessionId !== undefined) {
      const agents = get('agents');
      if (typeof agents?.get === 'function' && agents.get(sessionId) === undefined) {
        try { const found = await ctx.sessionController?.resolveAgent?.(sessionId); if (!found || found.error) sessionId = undefined; }
        catch { sessionId = undefined; }
      }
    }
    if (sessionId === undefined) {
      if (typeof ctx.sessionController?.create !== 'function') throw refused('This dsh cannot create a chat for the profile schedule');
      const created = await ctx.sessionController.create({ workspaceId });
      sessionId = created?.sessionId;
      if (!isText(sessionId, 128)) throw refused('The profile schedule chat was not created');
    }
    const bindWasNew = !before || before.sessionId !== sessionId;
    let taskId;
    let bound = false;
    let saved = false;
    try {
      taskId = await api.create(sessionId, profile, profile.schedule);
      if (!isText(taskId, 200)) throw refused('The profile schedule task was not created');
      if (!profiles.bind(sessionId, profile, 'schedule')) throw refused('Profile schedule binding was not saved', 503);
      bound = bindWasNew;
      const prev = state;
      const next = { ...state, tasks: { ...state.tasks, [profile.id]: { taskId, sessionId, workspaceId, signature } }, errors: { ...state.errors } };
      delete next.errors[profile.id];
      state = next;
      try { save(); } catch (error) { state = prev; throw error; }
      saved = true;
      if (before && (before.taskId !== taskId || before.sessionId !== sessionId)) {
        if (!(await removeTask(api, before))) {
          state = prev;
          try { save(); } catch (error) { log(`rollback not saved: ${error?.message ?? error}`); }
          await removeTask(api, { sessionId, taskId });
          if (bound) profiles.unbind(sessionId, 'schedule');
          throw refused('The previous profile schedule task could not be removed');
        }
        if (before.sessionId !== sessionId) profiles.unbind(before.sessionId, 'schedule');
      }
      await applyModelFor(sessionId, profile);
    } catch (error) {
      if (!saved) {
        if (taskId !== undefined) await removeTask(api, { sessionId, taskId });
        if (bound) profiles.unbind(sessionId, 'schedule');
      }
      throw error;
    }
  };
  const sync = async () => {
    if (closed) return;
    const view = profiles.isOn() ? profiles.view() : { on: false, profiles: [] };
    const desired = new Map((view.profiles ?? []).filter((p) => p.schedule !== null && p.schedule !== undefined).map((p) => [p.id, p]));
    const api = profileScheduleApi(get('schedule'), zone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'));
    // Removed profiles, removed schedules and off: remove our task (and its binding for a removed schedule).
    for (const [profileId, entry] of Object.entries({ ...state.tasks })) {
      if (desired.has(profileId)) continue;
      if (!(await removeTask(api, entry))) {
        const reason = api === undefined ? 'This dsh has no schedule service: the profile schedule task could not be removed' : 'The profile schedule task could not be removed';
        state = { ...state, errors: { ...state.errors, [profileId]: reason } };
        try { save(); } catch (error) { log(`cleanup error not saved: ${error?.message ?? error}`); }
        continue;
      }
      const { [profileId]: _gone, ...rest } = state.tasks;
      const { [profileId]: _err, ...errors } = state.errors;
      state = { ...state, tasks: rest, errors };
      if (view.on) profiles.unbind(entry.sessionId, 'schedule');
      try { save(); } catch (error) { log(`cleanup not saved: ${error?.message ?? error}`); }
    }
    if (!view.on) return;
    for (const profile of desired.values()) {
      try { await syncOne(profile, api); }
      catch (error) {
        const reason = String(error?.message ?? error).slice(0, 300);
        state = { ...state, errors: { ...state.errors, [profile.id]: reason } };
        try { save(); } catch { /* keep the error in memory */ }
        log(`@${profile.name}: ${reason}`);
      }
    }
    // Forget errors for profiles and orphaned task entries that are gone.
    const ids = new Set((view.profiles ?? []).map((p) => p.id));
    const kept = Object.fromEntries(Object.entries(state.errors).filter(([id]) => ids.has(id) || Object.hasOwn(state.tasks, id)));
    if (JSON.stringify(kept) !== JSON.stringify(state.errors)) { state = { ...state, errors: kept }; try { save(); } catch { /* best effort */ } }
  };
  const scheduleSync = () => { const done = queue.then(sync); queue = done.catch(() => {}); return done; };
  const ready = profiles.ready?.then(() => scheduleSync(), () => scheduleSync()) ?? scheduleSync();
  const offChange = profiles.onChange?.(() => { scheduleSync(); });
  ctx.effect?.(() => () => { closed = true; offChange?.(); }, 'dsh-composer-plus: profile schedules');
  return {
    ready,
    syncNow: scheduleSync,
    view: () => ({ tasks: Object.keys(state.tasks).length, errors: { ...state.errors } }),
    status: () => ({ tasks: Object.keys(state.tasks).length, errors: Object.keys(state.errors).length, closed }),
  };
}
