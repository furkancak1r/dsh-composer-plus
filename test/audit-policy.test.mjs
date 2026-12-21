// Action audit log and policy editor (8B.5): off by default, desktop-only,
// append-only hash-chained JSONL, redaction, rotation, filters/export,
// tamper detection, and policy rules that can never loosen built-in gates.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chmodSync } from 'node:fs';
import { AUDIT_MAX_ACTIVE, AUDIT_PATH, argKeys, installAuditPolicy, redactReason, repairAuditLog, verifyAuditLog } from '../src/audit-policy.mjs';

const root = await mkdtemp(join(tmpdir(), 'cp-audit-'));
try {
  const home = join(root, 'home'); await mkdir(home, { recursive: true });
  const peer = { id: 'desktop-peer' };
  const hooks = new Map();
  const routes = new Map();
  const effects = [];
  const services = {};
  const ctx = {
    on(name, fn, opts) { if (!hooks.has(name)) hooks.set(name, []); const list = hooks.get(name); if (opts === true || opts?.prepend) list.unshift(fn); else list.push(fn); return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }; },
    effect(fn) { const off = fn(); if (typeof off === 'function') effects.push(off); return () => {}; },
    get(name) { return services[name]; },
    connection: { browserPeer: peer, admit: () => ({ peer }), fetch: { register(r) { routes.set(r.path, r); } } },
    logger: { warn() {} },
    get webServer() { return undefined; },
  };
  const request = (path, method = 'GET', body, headers = {}) => routes.get(AUDIT_PATH).fetch(new Request('http://localhost' + AUDIT_PATH + path, {
    method,
    headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
  const call = async (path, body, headers) => { const r = await request(path, body === undefined ? 'GET' : 'POST', body, headers); return { status: r.status, body: await r.json() }; };
  const restart = (opts = {}, homeDir = home) => {
    for (const off of effects.splice(0)) off();
    hooks.clear(); routes.clear();
    return installAuditPolicy(ctx, homeDir, opts);
  };
  let audit = restart();
  await audit.ready;
  // dsh/Cordis waterfall order: the first listener (or prepend) is outermost.
  const pre = async (exec, downstream = { kind: 'allow' }) => {
    let called = 0;
    const fns = [...(hooks.get('tools/pre-execute') ?? [])];
    const run = async (i) => (i < fns.length ? fns[i](exec, async () => { called += 1; return run(i + 1); }) : downstream);
    return { decision: await run(0), downstreamCalls: called };
  };
  const agent = (id = 's-1', extra = {}) => ({ id, session: { id, header: { id, cwd: join(root, 'acme-web'), ...extra } } });

  // Off by default and desktop-only.
  assert.equal((await call('')).body.on, false);
  assert.equal((await call('', { on: true }, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await call('', { on: true }, { 'x-composer-plus-via': 'computer' })).status, 403);
  assert.equal((await call('', { on: 'yes' })).status, 400);
  assert.equal((await call('', { action: 'clear-events' })).status, 400);
  // Off: tool decisions are not recorded and not changed.
  let r = await pre({ name: 'bash', arguments: { command: 'echo hi' }, agent: agent() }, { kind: 'ask', reason: 'native ask' });
  assert.deepEqual(r.decision, { kind: 'ask', reason: 'native ask' });
  assert.equal((await call('')).body.events.length, 0);

  // Switch on, rules validation.
  assert.equal((await call('', { on: true })).body.on, true);
  for (const bad of [{ pattern: '', action: 'block' }, { pattern: 'bad pattern', action: 'block' }, { pattern: 'bash', action: 'deny' }, { pattern: 'bash', action: 'block', extra: 1 }, null]) {
    assert.equal((await call('', { action: 'add-rule', rule: bad })).status, 400, JSON.stringify(bad));
  }
  let saved = await call('', { action: 'add-rule', rule: { pattern: 'write*', action: 'block' } });
  assert.equal(saved.status, 200); const blockRule = saved.body.rules[0];
  assert.match(blockRule.id, /^rule_[0-9a-f-]{36}$/);
  assert.equal((await call('', { action: 'add-rule', rule: { pattern: 'write*', action: 'ask' } })).status, 409);
  saved = await call('', { action: 'add-rule', rule: { pattern: 'bash', action: 'ask' } }); const askRule = saved.body.rules.find((x) => x.pattern === 'bash');
  saved = await call('', { action: 'add-rule', rule: { id: 'evil', pattern: 'read', action: 'allow' } }); const allowRule = saved.body.rules.find((x) => x.pattern === 'read');
  assert.match(allowRule.id, /^rule_/); assert.notEqual(allowRule.id, 'evil');
  assert.equal((await call('', { action: 'remove-rule', id: 'missing' })).status, 404);
  assert.ok((await call('?tool=policy:add')).body.events.some((e) => e.type === 'policy' && /Added policy rule/.test(e.reason)), 'policy changes are audited');
  // Explicit rule order: move up/down changes the first-match order; edges are no-ops; the move is audited.
  saved = await call('', { action: 'move-rule', id: allowRule.id, direction: 'up' });
  assert.deepEqual(saved.body.rules.map((r) => r.pattern), ['write*', 'read', 'bash']);
  assert.ok((await call('?tool=policy:move')).body.events.some((e) => /Moved policy rule read/.test(e.reason)));
  saved = await call('', { action: 'move-rule', id: allowRule.id, direction: 'down' });
  assert.deepEqual(saved.body.rules.map((r) => r.pattern), ['write*', 'bash', 'read']);
  assert.deepEqual((await call('', { action: 'move-rule', id: blockRule.id, direction: 'up' })).body.rules.map((r) => r.pattern), ['write*', 'bash', 'read'], 'top edge is a no-op');
  assert.equal((await call('', { action: 'move-rule', id: 'missing', direction: 'up' })).status, 404);
  assert.equal((await call('', { action: 'move-rule', id: allowRule.id, direction: 'sideways' })).status, 400);

  // Built-in denials and asks stay as they are; policy can only add ask/block to allowed tools.
  r = await pre({ name: 'write', arguments: { path: 'a.txt', content: 'secret text' }, agent: agent('s-1') });
  assert.equal(r.decision.kind, 'deny'); assert.match(r.decision.reason, /blocks the tool write/);
  r = await pre({ name: 'write', arguments: {}, agent: agent('s-1') }, { kind: 'deny', reason: 'Protected file: .env' });
  assert.equal(r.decision.kind, 'deny'); assert.equal(r.decision.reason, 'Protected file: .env', 'policy never overrides a built-in deny');
  r = await pre({ name: 'bash', arguments: { command: 'rm -rf /' }, agent: agent('s-1') }, { kind: 'deny', reason: 'Blocked command: rm -rf' });
  assert.equal(r.decision.kind, 'deny'); assert.equal(r.decision.reason, 'Blocked command: rm -rf');
  r = await pre({ name: 'read', arguments: { path: 'README.md' }, agent: agent('s-1') }, { kind: 'ask', reason: 'native ask' });
  assert.equal(r.decision.kind, 'ask'); assert.equal(r.decision.reason, 'native ask', 'policy allow never downgrades a native ask');
  r = await pre({ name: 'read', arguments: { path: 'README.md' }, agent: agent('s-1') });
  assert.equal(r.decision.kind, 'allow');
  r = await pre({ name: 'bash', arguments: { command: 'echo ok', token: 'supersecret', password: 'hunter2', api_key: 'sk-live-1234567890' }, agent: agent('s-1') });
  assert.equal(r.decision.kind, 'ask'); assert.match(r.decision.reason, /requires approval for the tool bash/);
  // Subagent and profile metadata are logged.
  services.agents = { get: (id) => (id === 'sub' ? { session: { header: { id: 'sub', cwd: join(root, 'acme-web'), parentSession: 's-1', origin: 'subagent' } } } : undefined) };
  r = await pre({ name: 'read', arguments: { path: 'x' }, agent: { id: 'sub', session: { id: 'sub', header: { id: 'sub', cwd: join(root, 'acme-web'), origin: 'subagent' } } } });
  assert.equal(r.decision.kind, 'allow');

  // Recorded events: filters, redaction and no secret/message content.
  const view = (await call('')).body;
  assert.equal(view.integrity, true); assert.equal(view.archives, 0);
  assert.ok(view.events.length >= 5);
  const rawLog = await readFile(join(home, 'storages', 'dsh-composer-plus', 'audit', 'events.jsonl'), 'utf8');
  for (const needle of ['supersecret', 'hunter2', 'sk-live-1234567890', 'secret text', 'rm -rf /', 'README.md', 'echo ok']) {
    assert.equal(rawLog.includes(needle), false, `log must not contain ${needle}`);
  }
  assert.equal(rawLog.includes('token'), false, 'sensitive argument key names are omitted');
  const bashEvent = view.events.find((e) => e.tool === 'bash' && e.decision === 'ask' && e.approver === 'policy');
  assert.ok(bashEvent); assert.deepEqual(bashEvent.argsKeys.sort(), ['command']);
  assert.match(bashEvent.argsHash, /^[0-9a-f]{64}$/);
  assert.equal(bashEvent.project, 'acme-web'); assert.equal(bashEvent.chat, 's-1');
  const subEvent = view.events.find((e) => e.chat === 's-1' && e.source === 'subagent');
  assert.ok(subEvent, 'subagent chat id maps to its root chat');
  const blocked = view.events.find((e) => e.tool === 'write' && e.decision === 'block' && e.approver === 'policy');
  assert.ok(blocked); assert.match(blocked.reason, /blocks the tool write/);
  const nativeDeny = view.events.find((e) => e.tool === 'write' && e.decision === 'block' && e.approver === 'native');
  assert.ok(nativeDeny); assert.equal(nativeDeny.reason, 'Protected file: .env');
  // Filters.
  assert.equal((await call('?decision=block')).body.events.every((e) => e.decision === 'block'), true);
  assert.equal((await call('?tool=read')).body.events.every((e) => e.tool === 'read'), true);
  assert.equal((await call('?chat=s-1')).body.events.every((e) => e.chat === 's-1'), true);
  assert.equal((await call('?project=nope')).body.events.length, 0);
  assert.equal((await call('?limit=2')).body.events.length, 2);
  // Redaction helper.
  const redacted = redactReason('token=abc123 password: hunter2 Bearer abcdefghijklmnop sk-abcdef123456');
  assert.equal(redacted.includes('abc123'), false); assert.equal(redacted.includes('hunter2'), false);
  assert.equal(redacted.includes('abcdefghijklmnop'), false); assert.equal(redacted.includes('sk-abcdef123456'), false);
  assert.deepEqual(argKeys({ path: 'x', token: 'y', password: 'z', apiKey: 'k', authorization: 'a' }), ['path']);

  // Export JSONL, no delete/clear.
  const exp = await request('?action=export');
  assert.equal(exp.status, 200); assert.match(exp.headers.get('content-type'), /application\/x-ndjson/);
  assert.match(exp.headers.get('content-disposition'), /composer-plus-audit\.jsonl/);
  const lines = (await exp.text()).trim().split('\n');
  assert.equal(lines.length, view.events.length);
  assert.equal(lines.every((l) => JSON.parse(l).hash), true);
  assert.equal((await call('', { action: 'delete' })).status, 400);
  assert.equal((await call('', { action: 'remove-rule', id: blockRule.id })).status, 200);
  assert.equal((await call('', { action: 'remove-rule', id: askRule.id })).status, 200);
  assert.equal((await call('', { action: 'remove-rule', id: allowRule.id })).status, 200);

  // A denied command reason with embedded credentials is redacted before it reaches the log.
  r = await pre({ name: 'bash', arguments: { command: 'curl -H "Authorization: Basic dXNlcjpwYXNz" --password hunter2 postgres://user:pass@host/db' }, agent: agent('s-secret') },
    { kind: 'deny', reason: 'Blocked command: curl -H "Authorization: Basic dXNlcjpwYXNz" --password hunter2 postgres://user:pass@host/db AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI MYSQL_PWD=rootpass' });
  assert.equal(r.decision.kind, 'deny');
  const secretRaw = await readFile(join(home, 'storages', 'dsh-composer-plus', 'audit', 'events.jsonl'), 'utf8');
  for (const needle of ['dXNlcjpwYXNz', 'hunter2', 'user:pass@host', 'wJalrXUtnFEMI', 'rootpass']) {
    assert.equal(secretRaw.includes(needle), false, `redacted secret must not appear: ${needle}`);
  }
  const secretView = (await call('?chat=s-secret')).body.events[0];
  assert.equal(secretView.approver, 'native'); assert.match(secretView.reason, /Blocked command/);
  assert.equal(secretView.reason.includes('[redacted]'), true);
  // Redaction helper handles auth schemes, *_KEY/*_PWD and URL credentials.
  for (const [input, needles] of [
    ['Authorization: Basic dXNlcjpwYXNz', ['dXNlcjpwYXNz']],
    ['AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI MYSQL_PWD=rootpass', ['wJalrXUtnFEMI', 'rootpass']],
    ['DATABASE_URL=postgres://user:pass@host/db', ['user:pass']],
    ['curl -H "Authorization: Bearer abcdefghijklmnop"', ['abcdefghijklmnop']],
  ]) {
    const out = redactReason(input);
    for (const needle of needles) assert.equal(out.includes(needle), false, `${input} -> ${out}`);
  }

  // Profile events pass through record().
  audit.record({ type: 'profile', tool: 'profile:bind', decision: 'allow', approver: 'profile', profile: 'ci-doctor', chat: 's-9', reason: 'Bound @ci-doctor', source: 'profile' });
  assert.ok((await call('?tool=profile:bind')).body.events.some((e) => e.profile === 'ci-doctor' && e.chat === 's-9'));

  // Approval resolution: an ask's later outcome is appended as its own approval event (user or Auto review).
  assert.equal((await call('', { action: 'add-rule', rule: { pattern: 'bash', action: 'ask' } })).status, 200);
  r = await pre({ name: 'bash', arguments: { command: 'echo approved' }, agent: agent('s-approval'), callId: 'call-a1' });
  assert.equal(r.decision.kind, 'ask');
  const emit = (event) => { for (const fn of hooks.get('session/event') ?? []) fn({ id: 's-approval', header: { id: 's-approval', cwd: join(root, 'acme-web') } }, event); };
  emit({ type: 'approval/asked', data: { id: 'appr-1', toolName: 'bash', callId: 'call-a1', reason: 'Audit policy rule bash requires approval' } });
  emit({ type: 'approval/decided', data: { id: 'appr-1', outcome: 'allowed-once' } });
  let resolved = (await call('?chat=s-approval')).body.events.find((e) => e.type === 'approval' && e.approval === 'appr-1');
  assert.ok(resolved); assert.equal(resolved.tool, 'bash'); assert.equal(resolved.decision, 'allow'); assert.equal(resolved.approver, 'user');
  assert.equal(resolved.source, 'main', 'the ask keeps its source');
  assert.equal(resolved.reason, 'Approval allowed-once');
  r = await pre({ name: 'bash', arguments: { command: 'echo auto' }, agent: agent('s-approval'), callId: 'call-a2' });
  emit({ type: 'approval/asked', data: { id: 'appr-2', toolName: 'bash', callId: 'call-a2', reason: 'Auto review denied tool "bash": live host.' } });
  emit({ type: 'approval/decided', data: { id: 'appr-2', outcome: 'rejected' } });
  resolved = (await call('?chat=s-approval')).body.events.find((e) => e.type === 'approval' && e.approval === 'appr-2');
  assert.ok(resolved); assert.equal(resolved.decision, 'block'); assert.equal(resolved.approver, 'auto'); assert.equal(resolved.reason, 'Approval rejected');

  // Explicit call ids must match; stale asks clear on tool/result and turn/end; cancelled is distinct.
  const emitOn = (chat, event) => { for (const fn of hooks.get('session/event') ?? []) fn({ id: chat, header: { id: chat, cwd: join(root, 'acme-web') } }, event); };
  await pre({ name: 'bash', arguments: { alpha: 1 }, agent: agent('s-approval2'), callId: 'call-b1' });
  r = await pre({ name: 'bash', arguments: { beta: 2 }, agent: agent('s-approval2'), callId: 'call-b2' });
  assert.equal(r.decision.kind, 'ask');
  emitOn('s-approval2', { type: 'approval/asked', data: { id: 'appr-mismatch', toolName: 'bash', callId: 'call-other', reason: 'Audit policy rule bash requires approval' } });
  emitOn('s-approval2', { type: 'approval/decided', data: { id: 'appr-mismatch', outcome: 'allowed-once' } });
  assert.equal((await call('?chat=s-approval2')).body.events.some((e) => e.type === 'approval' && e.approval === 'appr-mismatch'), false, 'mismatched call id consumes nothing');
  emitOn('s-approval2', { type: 'approval/asked', data: { id: 'appr-b1', toolName: 'bash', callId: 'call-b1', reason: 'Audit policy rule bash requires approval' } });
  emitOn('s-approval2', { type: 'approval/decided', data: { id: 'appr-b1', outcome: 'allowed-once' } });
  const b1 = (await call('?chat=s-approval2')).body.events.find((e) => e.type === 'approval' && e.approval === 'appr-b1');
  assert.deepEqual(b1.argsKeys, ['alpha'], 'the matching call id resolves the right ask');
  emitOn('s-approval2', { type: 'approval/asked', data: { id: 'appr-cancel', toolName: 'bash', callId: 'call-b2', reason: 'Audit policy rule bash requires approval' } });
  emitOn('s-approval2', { type: 'approval/decided', data: { id: 'appr-cancel', outcome: 'cancelled' } });
  const cancelled = (await call('?chat=s-approval2')).body.events.find((e) => e.type === 'approval' && e.approval === 'appr-cancel');
  assert.equal(cancelled.decision, 'block'); assert.equal(cancelled.approver, 'system'); assert.equal(cancelled.reason, 'Approval cancelled');
  await pre({ name: 'bash', arguments: { gamma: 3 }, agent: agent('s-approval2'), callId: 'call-tr' });
  emitOn('s-approval2', { type: 'tool/result', data: { message: { source: { callId: 'call-tr' } } } });
  emitOn('s-approval2', { type: 'approval/asked', data: { id: 'appr-tr', toolName: 'bash', callId: 'call-tr', reason: 'x' } });
  emitOn('s-approval2', { type: 'approval/decided', data: { id: 'appr-tr', outcome: 'allowed-once' } });
  await pre({ name: 'bash', arguments: { delta: 4 }, agent: agent('s-approval2'), callId: 'call-turn' });
  emitOn('s-approval2', { type: 'turn/end', data: { reason: { kind: 'completed' } } });
  emitOn('s-approval2', { type: 'approval/asked', data: { id: 'appr-turn', toolName: 'bash', callId: 'call-turn', reason: 'x' } });
  emitOn('s-approval2', { type: 'approval/decided', data: { id: 'appr-turn', outcome: 'allowed-once' } });
  const approvals2 = (await call('?chat=s-approval2')).body.events.filter((e) => e.type === 'approval').map((e) => e.approval);
  assert.equal(approvals2.includes('appr-tr') || approvals2.includes('appr-turn'), false, 'stale asks are cleared');

  // Watcher/job source ids come from the Host resolver when available.
  const homeSrc = join(root, 'home-src'); await mkdir(homeSrc, { recursive: true });
  audit = restart({ sourceOf: (a) => (a?.id === 's-watch' ? { source: 'job', sourceId: 'job-7' } : undefined) }, homeSrc); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  r = await pre({ name: 'read', arguments: { path: 'x' }, agent: agent('s-watch') });
  assert.equal(r.decision.kind, 'allow');
  const sourced = (await call('?chat=s-watch')).body.events[0];
  assert.equal(sourced.source, 'job'); assert.equal(sourced.sourceId, 'job-7');

  // verify/repair: verify is read-only and prints no event content; repair moves a broken log to an owner-only backup folder.
  const homeRepair = join(root, 'home-repair'); await mkdir(homeRepair, { recursive: true });
  audit = restart({}, homeRepair); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  audit.recordTool({ tool: 'read', args: { path: 'secret-path' }, agent: agent('s-repair'), decision: 'allow', reason: 'safe reason', approver: 'native' });
  assert.deepEqual(verifyAuditLog(homeRepair), { ok: true, files: 1, events: 2, problems: [] });
  const cli = (cmd, homeDir) => { try { return { code: 0, out: execFileSync(process.execPath, ['scripts/audit-log.mjs', cmd, '--home', homeDir], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }) }; } catch (e) { return { code: e.status, out: e.stdout }; } };
  const okCli = cli('verify', homeRepair);
  assert.equal(okCli.code, 0); assert.equal(okCli.out.includes('safe reason'), false); assert.equal(okCli.out.includes('secret-path'), false);
  const repairLog = join(homeRepair, 'storages', 'dsh-composer-plus', 'audit', 'events.jsonl');
  const originalLog = await readFile(repairLog, 'utf8');
  await writeFile(repairLog, originalLog.replace('"decision":"allow"', '"decision":"block"'));
  assert.equal(verifyAuditLog(homeRepair).ok, false);
  const badCli = cli('verify', homeRepair);
  assert.equal(badCli.code, 1); assert.equal(badCli.out.includes('secret-path'), false);
  const repaired = repairAuditLog(homeRepair);
  assert.equal(repaired.ok, true); assert.equal(repaired.moved, 1); assert.match(repaired.backup, /^broken-\d+$/);
  assert.equal(await readFile(join(homeRepair, 'storages', 'dsh-composer-plus', 'audit', repaired.backup, 'events.jsonl'), 'utf8'), originalLog.replace('"decision":"allow"', '"decision":"block"'));
  assert.deepEqual(verifyAuditLog(homeRepair), { ok: true, files: 0, events: 0, problems: [] });
  const repairCli = cli('repair', homeRepair);
  assert.equal(repairCli.code, 0); assert.equal(JSON.parse(repairCli.out).moved, 0, 'healthy log: no-op');
  // A failed move is reported as not repaired (not ok:true).
  const homeRepairFail = join(root, 'home-repair-fail'); await mkdir(homeRepairFail, { recursive: true });
  audit = restart({}, homeRepairFail); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  audit.recordTool({ tool: 'read', args: {}, agent: agent('s-repair-fail'), decision: 'allow', reason: '', approver: 'native' });
  const failDir = join(homeRepairFail, 'storages', 'dsh-composer-plus', 'audit');
  const failLog = join(failDir, 'events.jsonl');
  await writeFile(failLog, (await readFile(failLog, 'utf8')).replace('"decision":"allow"', '"decision":"block"'));
  if (process.getuid?.() !== 0) {
    chmodSync(failDir, 0o500);
    try {
      const failed = repairAuditLog(homeRepairFail);
      assert.equal(failed.ok, false, 'a failed rename is not ok'); assert.equal(failed.moved, 0);
      assert.equal(verifyAuditLog(homeRepairFail).ok, false);
    } finally { chmodSync(failDir, 0o700); }
  }
  const retried = repairAuditLog(homeRepairFail);
  assert.equal(retried.ok, true); assert.equal(retried.moved, 1);
  audit = restart(); await audit.ready;

  // Persistence across restart; tampered state fails closed.
  const stateFile = join(home, 'storages', 'dsh-composer-plus', 'audit.json');
  audit = restart(); await audit.ready;
  assert.equal((await call('')).body.on, true);
  const goodState = await readFile(stateFile, 'utf8');
  await writeFile(stateFile, goodState.replace('"on":true', '"on":false'));
  audit = restart(); await audit.ready;
  assert.equal((await call('')).status, 503);
  await writeFile(stateFile, goodState);
  audit = restart(); await audit.ready;
  assert.equal((await call('')).body.on, true);

  // Append-only hash chain: editing a line fails integrity and blocks new appends; restoring heals.
  const logFile = join(home, 'storages', 'dsh-composer-plus', 'audit', 'events.jsonl');
  const goodLog = await readFile(logFile, 'utf8');
  await writeFile(logFile, goodLog.replace('"decision":"allow"', '"decision":"block"'));
  const broken = await call('');
  assert.equal(broken.body.integrity, false);
  const before = broken.body.events.length;
  audit.recordTool({ tool: 'read', args: {}, agent: agent('s-2'), decision: 'allow', reason: '', approver: 'native' });
  assert.equal((await call('')).body.events.length, before, 'tampered log is not appended to');
  assert.equal((await request('?action=export')).headers.get('x-audit-integrity'), 'false');
  await writeFile(logFile, goodLog);
  audit = restart(); await audit.ready;
  assert.equal((await call('')).body.integrity, true);
  audit.recordTool({ tool: 'read', args: {}, agent: agent('s-2'), decision: 'allow', reason: '', approver: 'native' });
  assert.equal((await call('?chat=s-2')).body.events.length, 1);

  // Rotation: active file stays under the limit, archives keep the full chain and export.
  const home2 = join(root, 'home2'); await mkdir(home2, { recursive: true });
  audit = restart({ maxActive: 700, maxArchives: 10 }, home2); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  for (let i = 0; i < 5; i++) audit.recordTool({ tool: 'read', args: { path: `file-${i}` }, agent: agent('s-rot'), decision: 'allow', reason: 'r'.repeat(200), approver: 'native' });
  let rotated = (await call('')).body;
  assert.equal(rotated.integrity, true); assert.ok(rotated.archives >= 1); assert.equal(rotated.events.length, 6); assert.equal(rotated.full, false);
  const activeSize = (await readFile(join(home2, 'storages', 'dsh-composer-plus', 'audit', 'events.jsonl'))).length;
  assert.ok(activeSize <= 700 + 800, 'active file bounded near maxActive');
  const exp2 = await (await request('?action=export')).text();
  assert.equal(exp2.trim().split('\n').length, 6);

  // Archive cap: once full, appends stop instead of deleting old records.
  const home3 = join(root, 'home3'); await mkdir(home3, { recursive: true });
  audit = restart({ maxActive: 700, maxArchives: 1 }, home3); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  for (let i = 0; i < 4; i++) audit.recordTool({ tool: 'read', args: { path: `more-${i}` }, agent: agent('s-full'), decision: 'allow', reason: 'r'.repeat(200), approver: 'native' });
  const fullView = (await call('')).body;
  assert.equal(fullView.full, true); assert.equal(fullView.archives, 1); assert.equal(fullView.integrity, true);
  const countAfterFull = fullView.events.length;
  audit.recordTool({ tool: 'read', args: {}, agent: agent('s-full'), decision: 'allow', reason: '', approver: 'native' });
  assert.equal((await call('')).body.events.length, countAfterFull, 'no append after archive cap');
  assert.equal((await call('')).body.integrity, true);

  // Ordering: the audit wrapper is outermost (prepend), so it sees short-circuiting and wrapping built-in gates.
  const home4 = join(root, 'home4'); await mkdir(home4, { recursive: true });
  audit = restart({}, home4); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  ctx.on('tools/pre-execute', async (exec, next) => {
    const decision = await next();
    return decision?.kind === 'allow' ? { kind: 'deny', reason: 'Protected file: .env' } : decision;
  });
  ctx.on('tools/pre-execute', async (exec) => (exec.name === 'bash' ? { kind: 'deny', reason: 'Blocked command: rm -rf' } : { kind: 'allow' }));
  r = await pre({ name: 'read', arguments: {}, agent: agent('s-order') });
  assert.equal(r.decision.kind, 'deny'); assert.equal(r.decision.reason, 'Protected file: .env');
  r = await pre({ name: 'bash', arguments: {}, agent: agent('s-order') });
  assert.equal(r.decision.kind, 'deny'); assert.equal(r.decision.reason, 'Blocked command: rm -rf');
  const ordered = (await call('?chat=s-order')).body.events;
  assert.equal(ordered.length, 2);
  assert.ok(ordered.some((e) => e.tool === 'read' && e.decision === 'block' && e.approver === 'native' && e.reason === 'Protected file: .env'), 'audit sees a wrapping built-in deny');
  assert.ok(ordered.some((e) => e.tool === 'bash' && e.decision === 'block' && e.approver === 'native' && e.reason === 'Blocked command: rm -rf'), 'audit sees a short-circuiting built-in deny');
  // A failed switch-off state write rolls back the switch.
  const home5 = join(root, 'home5'); await mkdir(home5, { recursive: true });
  audit = restart({}, home5); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  const state5 = join(home5, 'storages', 'dsh-composer-plus', 'audit.json');
  const goodState5 = await readFile(state5, 'utf8');
  await rm(state5); await mkdir(state5);
  const failedOff = await call('', { on: false });
  assert.equal(failedOff.status, 503);
  assert.equal((await call('')).body.on, true, 'audit switch rolled back after a failed save');
  await rm(state5, { recursive: true, force: true }); await writeFile(state5, goodState5);

  audit = restart(); await audit.ready;
  assert.equal((await call('')).body.on, true);

  // A non-regular active log (directory at events.jsonl) is refused without blocking.
  const home6 = join(root, 'home6'); await mkdir(home6, { recursive: true });
  audit = restart({}, home6); await audit.ready;
  assert.equal((await call('', { on: true })).body.on, true);
  const log6 = join(home6, 'storages', 'dsh-composer-plus', 'audit', 'events.jsonl');
  await rm(log6, { force: true }); await mkdir(log6);
  audit.recordTool({ tool: 'read', args: {}, agent: agent('s-dir'), decision: 'allow', reason: '', approver: 'native' });
  assert.equal((await call('')).body.integrity, false);
  assert.equal((await call('?chat=s-dir')).body.events.length, 0);

  // Switch off stops recording and stops changing decisions, keeps records.
  assert.equal((await call('', { on: false })).body.on, false);
  const kept = (await call('')).body.events.length;
  r = await pre({ name: 'read', arguments: {}, agent: agent('s-3') });
  assert.equal(r.decision.kind, 'allow');
  assert.equal((await call('')).body.events.length, kept);
  console.log(`audit-policy checks passed (max active ${AUDIT_MAX_ACTIVE} bytes default)`);
} finally {
  await rm(root, { recursive: true, force: true });
}
