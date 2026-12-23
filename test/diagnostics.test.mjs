// Unified diagnostics (Phase 11): on by default, desktop-only, metadata-only storage health,
// Host switch states, audit integrity and watcher/job status, redacted JSON export.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile, symlink, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DIAGNOSTICS_PATH, installDiagnostics } from '../src/diagnostics.mjs';

const root = await mkdtemp(join(tmpdir(), 'cp-diagnostics-'));
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
try {
  const home = join(root, 'home'); await mkdir(home, { recursive: true });
  const dir = join(home, 'storages', 'dsh-composer-plus'); await mkdir(dir, { recursive: true });
  const peer = { id: 'desktop-peer' };
  const routes = new Map(); const effects = [];
  const ctx = {
    effect(fn) { const off = fn(); if (typeof off === 'function') effects.push(off); return () => {}; },
    get() { return undefined; },
    connection: { browserPeer: peer, admit: () => ({ peer }), fetch: { register(r) { routes.set(r.path, r); } } },
    logger: { warn() {} },
    get webServer() { return undefined; },
  };
  const request = (method = 'GET', body, headers = {}, query = '') => routes.get(DIAGNOSTICS_PATH).fetch(new Request('http://localhost' + DIAGNOSTICS_PATH + query, {
    method,
    headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
  const call = async (body, headers = {}) => { const r = await request(body === undefined ? 'GET' : 'POST', body, headers); return { status: r.status, body: await r.json() }; };
  const handles = {
    profiles: { isOn: () => true },
    audit: { isOn: () => true, status: () => ({ on: true, integrity: false, full: true, archives: 2, rules: 3, builtIn: ['protectedFiles'] }) },
    watchers: { isOn: () => true, status: () => ({ on: true, durableJobs: true, rules: 2, running: 1, notices: 4, errors: 1, storage: 'ok', unavailable: false,
      jobs: { available: true, total: 5, byState: { done: 3, failed: 2 }, lastError: { transient: 2 }, truncated: false } }) },
    pdos: { isOn: () => false }, memory: { isOn: () => false }, assistant: { isOn: () => true },
    profileSchedules: { status: () => ({ tasks: 1, errors: 0 }) },
  };
  const start = async () => { for (const off of effects.splice(0)) off(); routes.clear(); return installDiagnostics(ctx, home, { version: '1.2.3', handles, dir }); };
  let diag = await start();
  await diag.ready;
  // On by default without a write; desktop-only; strict body.
  const stateFile = join(dir, 'diagnostics.json');
  assert.equal((await call()).body.on, true, 'no settings file means on');
  assert.equal(diag.isOn(), true);
  await assert.rejects(readFile(stateFile), { code: 'ENOENT' }, 'the default writes no file');
  assert.equal((await call({ on: true }, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await call({ on: true }, { 'x-composer-plus-via': 'computer' })).status, 403);
  assert.equal((await call({ on: 'yes' })).status, 400);
  assert.equal((await call({ on: true, extra: 1 })).status, 400);
  // A saved off stays off after a restart, and nothing is exported then.
  assert.deepEqual((await call({ on: false })).body, { on: false });
  diag = await start(); await diag.ready;
  assert.deepEqual((await call()).body, { on: false }, 'a saved off stays off');
  assert.equal(diag.isOn(), false);
  assert.equal((await request('GET', undefined, {}, '?action=export')).status, 409, 'export while off');
  // A settings file that others can read fails closed: its off must not turn into the default on.
  await chmod(stateFile, 0o644);
  diag = await start(); await diag.ready;
  assert.equal((await call()).status, 503, 'a non-private settings file');
  assert.equal(diag.isOn(), false);
  await chmod(stateFile, 0o600);
  diag = await start(); await diag.ready;
  assert.equal((await call({ on: true })).body.on, true);
  assert.equal(diag.isOn(), true);

  // Plant storage: valid private profile state, a non-private file, a symlink, a secret string and a broken checksum.
  const profiles = { on: true, profiles: [{ id: 'p1', name: 'x' }] };
  await writeFile(join(dir, 'agent-profiles.json'), JSON.stringify({ ...profiles, checksum: hash(profiles) }), { mode: 0o600 });
  const bindings = { s1: 'p1' };
  await writeFile(join(dir, 'agent-profile-bindings.json'), JSON.stringify({ bindings, checksum: 'x', checksum: hash(bindings) }), { mode: 0o600 });
  await writeFile(join(dir, 'secrets.json'), JSON.stringify({ on: true, secret: 'TOP-SECRET-VALUE-123' }), { mode: 0o600 });
  await chmod(join(dir, 'secrets.json'), 0o644);
  await writeFile(join(dir, 'audit.json'), JSON.stringify({ on: true, rules: [], checksum: 'bad' }), { mode: 0o600 });
  await symlink(join(dir, 'agent-profiles.json'), join(dir, 'watchers.json'));
  await mkdir(join(dir, 'audit'), { mode: 0o700 });
  const view = (await call()).body;
  assert.equal(view.schema, 1); assert.equal(view.version, '1.2.3'); assert.equal(view.redacted, true); assert.equal(typeof view.generatedAt, 'string');
  assert.deepEqual(view.switches, { agentProfiles: true, auditLog: true, watchers: true, durableJobs: true, pdos: false, memory: false, assistant: true, profileSchedules: 1 });
  assert.deepEqual(view.audit, { on: true, integrity: false, full: true, archives: 2, rules: 3, builtIn: ['protectedFiles'] });
  assert.equal(view.watchers.jobs.total, 5); assert.equal(view.watchers.jobs.byState.failed, 2);
  const storage = Object.fromEntries(view.storage.map((e) => [e.name, e]));
  const base = 'storages/dsh-composer-plus/';
  assert.equal(storage[base + 'agent-profiles.json'].kind, 'file'); assert.equal(storage[base + 'agent-profiles.json'].private, true); assert.equal(storage[base + 'agent-profiles.json'].checksumOk, true);
  assert.equal(storage[base + 'agent-profile-bindings.json'].checksumOk, true);
  assert.equal(storage[base + 'secrets.json'].private, false); assert.equal(storage[base + 'secrets.json'].problem, 'not private regular file');
  assert.equal(storage[base + 'watchers.json'].kind, 'symlink');
  assert.equal(storage[base + 'audit.json'].checksumOk, false);
  assert.equal(storage[base + 'audit'].kind, 'dir'); assert.equal(storage[base + 'audit'].private, true);
  assert.equal(storage[base + 'board-chats.json'].kind, 'missing');
  const serialized = JSON.stringify(view);
  for (const needle of ['TOP-SECRET-VALUE-123', 'p1', home]) {
    assert.equal(serialized.includes(needle), false, `must not expose ${needle}`);
  }
  assert.equal(serialized.includes('"secret"'), false, 'no file contents or secret value');
  // A healthy audit state (its checksum is a raw SHA-256 of the JSON text) is reported valid, not double-stringified.
  const auditState = { on: true, rules: [] };
  await writeFile(join(dir, 'audit.json'), JSON.stringify({ ...auditState, checksum: createHash('sha256').update(JSON.stringify(auditState)).digest('hex') }), { mode: 0o600 });
  const healthy = (await call()).body;
  assert.equal(Object.fromEntries(healthy.storage.map((e) => [e.name, e]))['storages/dsh-composer-plus/audit.json'].checksumOk, true);
  // Export JSON is the same redacted view as an attachment.
  const exp = await request('GET', undefined, {}, '?action=export');
  assert.equal(exp.status, 200); assert.match(exp.headers.get('content-type'), /application\/json/); assert.match(exp.headers.get('content-disposition'), /composer-plus-diagnostics\.json/);
  const exported = JSON.parse(await exp.text());
  assert.equal(exported.redacted, true); assert.equal(JSON.stringify(exported).includes('TOP-SECRET-VALUE-123'), false);
  assert.equal(exported.switches.auditLog, true);

  // A tampered diagnostics state fails closed (503) and does not write: the lost choice can be an off.
  const goodState = await readFile(stateFile, 'utf8');
  await writeFile(stateFile, goodState.replace('"on":true', '"on":false'));
  diag = await start(); await diag.ready;
  assert.equal((await call()).status, 503);
  assert.equal(diag.isOn(), false);
  await writeFile(stateFile, goodState);
  diag = await start(); await diag.ready;
  assert.equal((await call()).body.on, true);
  // Turning off hides the view; on returns it.
  assert.deepEqual((await call({ on: false })).body, { on: false });
  assert.equal((await call()).status, 200);
  assert.equal((await call({ on: true })).body.on, true);
  for (const off of effects.splice(0)) off();
  console.log('diagnostics checks passed');
} finally { await rm(root, { recursive: true, force: true }); }
