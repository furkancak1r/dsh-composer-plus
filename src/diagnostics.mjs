// Unified diagnostics (Phase 11): one desktop-only, off-by-default view and JSON export of
// storage health (metadata only), Host switch states, audit integrity and watcher/job status.
// It never returns file contents, chat/project/profile ids, message text, secrets or paths.
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const DIAGNOSTICS_PATH = '/api/composer-plus.diagnostics';
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const hash = (value) => sha256(JSON.stringify(value));
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { diagnosticsStatus: status });
}
function desktop(ctx, request) {
  try {
    const h = request.headers, peer = ctx.connection.browserPeer ?? ctx.connection.operator;
    const origin = new URL((ctx.get('webServer')?.protocol ?? 'http:') + '//' + h.get('host')).origin;
    return peer && ctx.connection.admit(request)?.peer === peer && h.has('host') &&
      h.get('sec-fetch-site') === 'same-origin' && !h.has('x-composer-plus-via') &&
      (request.method === 'GET' ? !h.has('origin') || h.get('origin') === origin :
        h.get('origin') === origin && /^application\/json(?:;|$)/i.test(h.get('content-type') ?? ''));
  } catch { return false; }
}
function readPrivateJson(path, max = 1024 * 1024) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return { missing: true };
  if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0) return { bad: 'not private regular file' };
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const s = fstatSync(fd);
    if (!s.isFile() || s.size > max || s.ino !== stat.ino || s.dev !== stat.dev) return { bad: 'changed while reading' };
    return { value: JSON.parse(readFileSync(fd, 'utf8')) };
  } catch { return { bad: 'invalid or unreadable' }; }
  finally { closeSync(fd); }
}
function writePrivate(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = path + '.' + randomUUID();
  writeFileSync(tmp, JSON.stringify(value), { flag: 'wx', mode: 0o600, flush: true });
  renameSync(tmp, path);
}

const FILES = [
  ['agent-profiles.json', 'profiles'], ['agent-profile-bindings.json', 'bindings'], ['audit.json', 'audit'],
  ['profile-schedules.json', ''], ['watchers.json', ''], ['board-chats.json', ''], ['assistant-todos.json', ''],
  ['diagnostics.json', ''], ['memory.json', ''], ['protected-files.json', ''], ['blocked-commands.json', ''],
  ['secrets.json', ''],
];
const DIRS = ['audit', 'jobs', 'watcher-plans'];

/** Metadata-only storage health for the known storage allowlist; no file content ever enters the result. */
function storageHealth(dir) {
  const out = [];
  const check = (type, value) => {
    if (type === 'audit') return plain(value) && typeof value.on === 'boolean' && Array.isArray(value.rules)
      && value.checksum === sha256(JSON.stringify({ on: value.on, rules: value.rules }));
    if (type === 'profiles') return plain(value) && typeof value.on === 'boolean' && Array.isArray(value.profiles)
      && value.checksum === hash({ on: value.on, profiles: value.profiles });
    if (type === 'bindings') return plain(value) && plain(value.bindings) && value.checksum === hash(value.bindings);
    return undefined;
  };
  for (const [name, checksum] of FILES) {
    const path = join(dir, name);
    try {
      const stat = lstatSync(path, { throwIfNoEntry: false });
      if (!stat) { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: 'missing' }); continue; }
      if (stat.isSymbolicLink?.() || (stat.mode & 0o170000) === 0o120000) { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: 'symlink', problem: 'symlink' }); continue; }
      if (!stat.isFile()) { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: stat.isDirectory() ? 'dir' : 'other', problem: 'not a regular file' }); continue; }
      const entry = { name: 'storages/dsh-composer-plus/' + name, kind: 'file', size: stat.size, private: (stat.mode & 0o077) === 0 && stat.nlink === 1 };
      if (!entry.private) entry.problem = 'not private regular file';
      if (checksum) {
        const read = readPrivateJson(path);
        if (read.bad) entry.checksumOk = false;
        else if (read.missing) entry.checksumOk = false;
        else { try { entry.checksumOk = check(checksum, read.value) === true; } catch { entry.checksumOk = false; } }
        if (entry.checksumOk === false && !entry.problem) entry.problem = 'checksum or format invalid';
      }
      out.push(entry);
    } catch { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: 'other', problem: 'unreadable' }); }
  }
  for (const name of DIRS) {
    const path = join(dir, name);
    try {
      const stat = lstatSync(path, { throwIfNoEntry: false });
      if (!stat) { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: 'missing' }); continue; }
      if (!stat.isDirectory()) { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: 'other', problem: 'not a directory' }); continue; }
      const entry = { name: 'storages/dsh-composer-plus/' + name, kind: 'dir', private: (stat.mode & 0o077) === 0 };
      if (!entry.private) entry.problem = 'not private';
      out.push(entry);
    } catch { out.push({ name: 'storages/dsh-composer-plus/' + name, kind: 'other', problem: 'unreadable' }); }
  }
  return out;
}

export function installDiagnostics(ctx, home, { version = '', handles = {}, dir = join(home, 'storages', 'dsh-composer-plus') } = {}) {
  const file = join(dir, 'diagnostics.json');
  let state = { on: false };
  let closed = false;
  try {
    const raw = readPrivateJson(file);
    if (raw.value !== undefined) {
      const saved = raw.value;
      if (!plain(saved) || typeof saved.on !== 'boolean' || saved.checksum !== hash({ on: saved.on })) fail('Diagnostics storage is damaged', 503);
      state = { on: saved.on };
    } else if (raw.bad) fail('Diagnostics storage is damaged', 503);
  } catch (error) { if (error.diagnosticsStatus !== 503 && error?.code !== 'ENOENT') closed = true; else if (error.diagnosticsStatus === 503) closed = true; }
  const save = () => {
    if (closed) fail('Diagnostics storage unavailable', 503);
    writePrivate(file, { on: state.on, checksum: hash({ on: state.on }) });
  };
  const safeStatus = (fn, fallback) => { try { const v = fn(); return v === undefined ? fallback : v; } catch { return fallback; } };
  const view = () => {
    if (!state.on) return { on: false };
    const h = handles;
    const switches = {
      agentProfiles: safeStatus(() => h.profiles?.isOn?.(), false),
      auditLog: safeStatus(() => h.audit?.isOn?.(), false),
      watchers: safeStatus(() => h.watchers?.isOn?.(), false),
      durableJobs: safeStatus(() => h.watchers?.status?.().durableJobs, false),
      pdos: safeStatus(() => h.pdos?.isOn?.(), false),
      memory: safeStatus(() => h.memory?.isOn?.(), false),
      assistant: safeStatus(() => h.assistant?.isOn?.(), false),
      profileSchedules: safeStatus(() => h.profileSchedules?.status?.().tasks, 0),
    };
    const audit = safeStatus(() => h.audit?.status?.(), { on: false });
    const watchers = safeStatus(() => h.watchers?.status?.(), { on: false });
    return {
      on: true, schema: 1, generatedAt: new Date().toISOString(), version, redacted: true,
      switches, storage: storageHealth(dir), audit, watchers,
    };
  };
  ctx.connection.fetch.register({
    path: DIAGNOSTICS_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      const reply = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });
      if (!desktop(ctx, request)) return reply({ error: 'Desktop authentication required' }, 403);
      if (closed) return reply({ error: 'Diagnostics storage unavailable' }, 503);
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return reply({ error: 'Invalid request' }, 400); }
        if (!plain(body) || Object.keys(body).length !== 1 || typeof body.on !== 'boolean') return reply({ error: 'Invalid request' }, 400);
        if (body.on !== state.on) {
          const prev = state.on;
          state = { on: body.on };
          try { save(); } catch (error) { state = { on: prev }; return reply({ error: 'Diagnostics storage unavailable' }, 503); }
        }
        return reply(view());
      }
      const url = new URL(request.url, 'http://localhost');
      if (url.searchParams.get('action') === 'export') {
        if (!state.on) return reply({ error: 'Diagnostics are off' }, 409);
        return new Response(JSON.stringify(view(), null, 2) + '\n', { status: 200, headers: {
          'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
          'content-disposition': 'attachment; filename="composer-plus-diagnostics.json"',
        } });
      }
      return reply(view());
    },
  });
  ctx.effect?.(() => () => { closed = true; }, 'dsh-composer-plus: diagnostics');
  return { view, ready: Promise.resolve(), isOn: () => state.on && !closed };
}
