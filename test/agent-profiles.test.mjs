// Agent profiles (Host half, 8B.3): off by default, desktop-only route, strict
// records and persistence, @name mention binding, prompt section, least-privilege
// tool allowlist and approval policy, isolated profile memory, and cleanup on off.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AGENT_PROFILES_PATH, AGENT_PROFILE_SOURCE, installAgentProfiles, profileAllows, profileDenial, profileNote, profileSection,
} from '../src/agent-profiles.mjs';
import { MEMORY_PATH, MEMORY_SUGGEST_PATH, installMemory } from '../index.js';

const root = await mkdtemp(join(tmpdir(), 'cp-agent-profiles-'));
try {
  const home = join(root, 'home'); await mkdir(home, { recursive: true });
  const project = join(root, 'acme-web'); await mkdir(project, { recursive: true });
  const peer = { id: 'desktop-peer' };
  const hooks = new Map();
  const routes = new Map();
  const sections = new Map();
  const tools = new Map();
  const effects = [];
  const services = {};
  const appliedModels = [];
  const auditEvents = [];
  let failModel;
  const ctx = {
    on(name, fn) { if (!hooks.has(name)) hooks.set(name, []); hooks.get(name).push(fn); return () => { const list = hooks.get(name) ?? []; const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }; },
    effect(fn) { const off = fn(); if (typeof off === 'function') effects.push(off); return () => {}; },
    get(name) { return services[name]; },
    inject(_deps, fn) {
      const localSections = [], localTools = [];
      fn({
        systemPrompt: { section(s) { sections.set(s.name, s); localSections.push(s.name); return () => sections.delete(s.name); } },
        tools: { register(t) { tools.set(t.name, t); localTools.push(t.name); return () => tools.delete(t.name); } },
      });
      return { dispose() { for (const n of localSections) sections.delete(n); for (const n of localTools) tools.delete(n); } };
    },
    connection: { browserPeer: peer, admit: () => ({ peer }), fetch: { register(r) { routes.set(r.path, r); } } },
    logger: { warn() {} },
    get webServer() { return undefined; },
    agentProfilesAudit(event) { auditEvents.push(event); },
  };
  const request = (path, method = 'GET', body, headers = {}) => routes.get(path).fetch(new Request('http://localhost' + path, {
    method,
    headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
  const call = async (path, body, headers) => { const r = await request(path, body === undefined ? 'GET' : 'POST', body, headers); return { status: r.status, body: await r.json() }; };
  const restart = () => {
    for (const off of effects.splice(0)) off();
    hooks.clear(); routes.clear(); sections.clear(); tools.clear();
    return installAgentProfiles(ctx, home, { applyModel: async (sessionId, model) => {
      if (failModel) throw new Error(failModel);
      appliedModels.push([sessionId, model]);
    } });
  };
  let profiles = restart();
  await profiles.ready;
  const step = async (agent, messages) => {
    let out = { kind: 'enter', messages };
    for (const fn of [...(hooks.get('agent/pre-step') ?? [])].reverse()) {
      const inner = out;
      out = await fn({ agent, messages }, async () => inner);
    }
    return out;
  };
  const pre = async (exec, downstream = { kind: 'allow' }) => {
    let called = 0;
    let out = downstream;
    for (const fn of [...(hooks.get('tools/pre-execute') ?? [])].reverse()) {
      const inner = out;
      out = await fn(exec, async () => { called += 1; return inner; });
    }
    return { decision: out, downstreamCalls: called };
  };
  const human = () => ({ kind: 'user', rpcId: randomUUID(), clientTimeZone: 'UTC' });
  const msg = (text, source = human()) => ({ id: 'm-' + text.slice(0, 8), role: 'user', source, content: [{ type: 'text', text }] });
  const agentOf = (id, parent, extra = {}) => ({ id, session: { id, header: { id, cwd: project, ...(parent ? { parentSession: parent } : {}), ...extra } } });
  const agentsMap = new Map();
  services.agents = { get: (id) => agentsMap.get(id) };
  const live = (a) => { agentsMap.set(a.id, a); return a; };
  const created = (a) => { live(a); for (const fn of hooks.get('agent/created') ?? []) fn({ agent: a }); return a; };
  const humanText = (text) => msg(text, human());

  // Off by default and desktop-only.
  assert.deepEqual((await call(AGENT_PROFILES_PATH)).body, { on: false, profiles: [], bindings: {} });
  assert.equal((await call(AGENT_PROFILES_PATH, { on: true }, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await call(AGENT_PROFILES_PATH, { on: true }, { 'x-composer-plus-via': 'computer' })).status, 403);
  assert.equal((await call(AGENT_PROFILES_PATH, { on: 'yes' })).status, 400);
  assert.equal((await call(AGENT_PROFILES_PATH, { on: true })).body.on, true);
  assert.equal(auditEvents.at(-1).type, 'profile.switch');

  // Validation, creation and update.
  const base = { name: 'ci-doctor', displayName: 'CI Doctor', avatar: '🩺', instructions: 'Inspect CI failures and propose a minimal fix. Never deploy.',
    model: 'demo/model-a', tools: ['read', 'grep', 'bash', 'memory_remember', 'memory_recall'], memoryScope: 'profile', approvalPolicy: 'ask', defaultProjectId: 'ws-1', watchers: ['w-1'] };
  for (const bad of [
    { ...base, name: 'CI Doctor' }, { ...base, name: '' }, { ...base, displayName: '' }, { ...base, instructions: '' },
    { ...base, model: 'not-a-model' }, { ...base, tools: ['read', 'read'] }, { ...base, tools: ['*', 'read'] },
    { ...base, memoryScope: 'everything' }, { ...base, approvalPolicy: 'allow-all' }, { ...base, defaultProjectId: 'bad id' },
    { ...base, watchers: [''] }, { ...base, extra: true }, { ...base, instructions: 'x'.repeat(4001) },
    { ...base, secretScope: 'all' }, { ...base, secretScope: '' },
    { ...base, schedule: { time: '25:00', weekdays: [1], prompt: 'x' } }, { ...base, schedule: { time: '7:50', weekdays: [1], prompt: 'x' } },
    { ...base, schedule: { time: '07:50', weekdays: [], prompt: 'x' } }, { ...base, schedule: { time: '07:50', weekdays: [1, 1], prompt: 'x' } },
    { ...base, schedule: { time: '07:50', weekdays: [8], prompt: 'x' } }, { ...base, schedule: { time: '07:50', weekdays: [1], prompt: '' } },
    { ...base, schedule: { time: '07:50', weekdays: [1], prompt: 'x', extra: 1 } }, { ...base, schedule: 'weekly' },
  ]) assert.equal((await call(AGENT_PROFILES_PATH, { action: 'save', profile: bad })).status, 400, JSON.stringify(bad).slice(0, 120));
  let saved = await call(AGENT_PROFILES_PATH, { action: 'save', profile: base });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const a = saved.body.profiles.find((p) => p.name === 'ci-doctor');
  assert.match(a.id, /^prof_[0-9a-f-]{36}$/);
  assert.equal((await call(AGENT_PROFILES_PATH, { action: 'save', profile: { ...base, id: a.id, displayName: 'CI Doctor 2' } })).body.profiles[0].displayName, 'CI Doctor 2');
  assert.equal((await call(AGENT_PROFILES_PATH, { action: 'save', profile: { ...base, id: 'prof_00000000-0000-0000-0000-000000000000' } })).status, 404);
  assert.equal((await call(AGENT_PROFILES_PATH, { action: 'remove', id: 'missing' })).status, 404);
  const bProfile = { name: 'reviewer', displayName: 'Reviewer', avatar: '', instructions: 'Review changes only.', model: 'demo/model-b', tools: ['read', 'grep', 'bash'], memoryScope: 'profile', approvalPolicy: 'read-only', defaultProjectId: null, watchers: [] };
  saved = await call(AGENT_PROFILES_PATH, { action: 'save', profile: bProfile });
  const b = saved.body.profiles.find((p) => p.name === 'reviewer');
  const noneProfile = { name: 'quiet', displayName: 'Quiet', avatar: '', instructions: 'No memory.', model: null, tools: ['read'], memoryScope: 'none', approvalPolicy: 'default', defaultProjectId: null, watchers: [] };
  saved = await call(AGENT_PROFILES_PATH, { action: 'save', profile: noneProfile });
  const none = saved.body.profiles.find((p) => p.name === 'quiet');
  assert.equal((await call(AGENT_PROFILES_PATH, { action: 'save', profile: { ...bProfile, name: 'ci-doctor' } })).status, 409);
  const savedFile = JSON.parse(await readFile(join(home, 'storages', 'dsh-composer-plus', 'agent-profiles.json'), 'utf8'));
  assert.equal(savedFile.on, true); assert.equal(savedFile.profiles.length, 3);

  // Persistence across restart; tampering fails closed.
  profiles = restart(); await profiles.ready;
  assert.equal((await call(AGENT_PROFILES_PATH)).body.profiles.length, 3);
  const file = join(home, 'storages', 'dsh-composer-plus', 'agent-profiles.json');
  const good = await readFile(file, 'utf8');
  await writeFile(file, good.replace('CI Doctor 2', 'Tampered'));
  profiles = restart(); await profiles.ready;
  assert.equal((await call(AGENT_PROFILES_PATH)).status, 503, 'a changed profile file is refused');
  await writeFile(file, good);
  profiles = restart(); await profiles.ready;

  // Prompt section and mention binding (root chat; subagents inherit the root binding).
  assert.match(profileSection(a), /@ci-doctor/); assert.match(profileSection(a), /Inspect CI failures/); assert.match(profileSection(a), /approval policy: ask/);
  assert.match(profileNote(a, 'no model'), /could not be applied: no model/);
  const agentA = live(agentOf('s-a')), agentB = live(agentOf('s-b')), agentN = live(agentOf('s-n')), agentU = live(agentOf('s-u'));
  assert.equal(sections.get('composer-plus:agent-profiles').text({ agent: agentA }), '', 'unbound chat has no profile section');
  let result = await step(agentA, [msg('@ci-doctor run the failing test')]);
  assert.equal(result.messages.length, 2);
  assert.equal(result.messages[1].source.kind, AGENT_PROFILE_SOURCE);
  assert.match(result.messages[1].content[0].text, /@ci-doctor/); assert.match(result.messages[1].content[0].text, /Inspect CI failures/);
  assert.deepEqual(appliedModels, [['s-a', 'demo/model-a']]);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-a'], a.id);
  assert.match(sections.get('composer-plus:agent-profiles').text({ agent: agentA }), /Inspect CI failures/);
  const subAgent = created(agentOf('s-sub', 's-a', { origin: 'subagent' }));
  assert.match(sections.get('composer-plus:agent-profiles').text({ agent: subAgent }), /Inspect CI failures/, 'subagent inherits the profile');
  // Unknown mention is ordinary text.
  result = await step(agentU, [msg('@nobody do something')]);
  assert.equal(result.messages.length, 1); assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-u'], undefined);
  // Hidden profile notes, server prompts, scheduled prompts and subagent tasks cannot bind.
  await step(agentU, [msg('@reviewer from a hidden note', { kind: AGENT_PROFILE_SOURCE })]);
  await step(agentU, [msg('@ci-doctor from chat_send', { kind: 'user', rpcId: randomUUID() })]);
  await step(agentU, [msg('@ci-doctor from a schedule', { kind: 'schedule' })]);
  await step(agentU, [msg('@ci-doctor from a subagent task', { kind: 'user' })]);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-u'], undefined);
  const subPrompt = agentOf('s-sub-u', 's-u', { origin: 'subagent' });
  await step(subPrompt, [msg('@ci-doctor from a subagent', human())]);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-u'], undefined, 'a subagent prompt never binds its root chat');
  // A fork (parentSession without origin subagent) is its own root and does not inherit or rebind the parent.
  const fork = live(agentOf('s-fork', 's-a'));
  assert.equal(sections.get('composer-plus:agent-profiles').text({ agent: fork }), '', 'fork does not inherit the parent profile');
  await step(fork, [msg('@reviewer check the fork', human())]);
  const forkState = (await call(AGENT_PROFILES_PATH)).body;
  assert.equal(forkState.bindings['s-fork'], b.id); assert.equal(forkState.bindings['s-a'], a.id, 'fork mention does not rebind parent');
  // A nested subagent whose parent was unloaded still resolves its root via the lineage map.
  const child = created(agentOf('s-nested', 's-sub', { origin: 'subagent' }));
  agentsMap.delete('s-sub');
  assert.match(sections.get('composer-plus:agent-profiles').text({ agent: child }), /Inspect CI failures/, 'nested subagent keeps root profile');
  // A subagent whose root cannot be resolved fails closed (no tools, no prompt section).
  const orphan = agentOf('s-orphan', 's-gone', { origin: 'subagent' });
  assert.equal(profiles.profileOf(orphan)?.id, '__unresolved__');
  assert.equal(sections.get('composer-plus:agent-profiles').text({ agent: orphan }), '');
  const orphanDecision = await pre({ name: 'read', agent: orphan, arguments: {} });
  assert.equal(orphanDecision.decision.kind, 'deny'); assert.match(orphanDecision.decision.reason, /does not allow the tool read/);
  // Model failure still binds, with the reason in the note.
  failModel = 'model offline';
  result = await step(agentB, [msg('@reviewer check this')]);
  assert.match(result.messages[1].content[0].text, /could not be applied: model offline/);
  failModel = undefined;
  await step(agentN, [msg('@quiet answer')]);
  // A later mention switches explicitly.
  await step(agentA, [msg('@quiet no memory now')]);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-a'], none.id);
  await step(agentA, [msg('@ci-doctor back')]);

  // Tool allowlist and approval policy. A denied tool never reaches downstream gates or an approval card.
  assert.equal(profileAllows(a, 'read'), true); assert.equal(profileAllows(a, 'write'), false);
  assert.match(profileDenial(a, 'write'), /does not allow/); assert.equal(profileDenial(a, 'read'), undefined);
  let r = await pre({ name: 'write', agent: agentA, arguments: {} });
  assert.equal(r.decision.kind, 'deny'); assert.equal(r.downstreamCalls, 0);
  r = await pre({ name: 'read', agent: agentA, arguments: {} });
  assert.equal(r.decision.kind, 'allow'); assert.equal(r.downstreamCalls, 1);
  r = await pre({ name: 'bash', agent: agentA, arguments: {} });
  assert.equal(r.decision.kind, 'ask'); assert.match(r.decision.reason, /requires approval/); assert.equal(r.downstreamCalls, 1);
  r = await pre({ name: 'bash', agent: agentA, arguments: {} }, { kind: 'deny', reason: 'native deny' });
  assert.equal(r.decision.kind, 'deny'); assert.equal(r.decision.reason, 'native deny', 'a native deny stays a deny');
  // Read-only policy denies mutating tools even when listed; subagents inherit.
  r = await pre({ name: 'bash', agent: agentB, arguments: {} });
  assert.equal(r.decision.kind, 'deny'); assert.match(r.decision.reason, /read-only/); assert.equal(r.downstreamCalls, 0);
  const subB = created(agentOf('s-b-sub', 's-b', { origin: 'subagent' }));
  r = await pre({ name: 'read', agent: subB, arguments: {} });
  assert.equal(r.decision.kind, 'allow');
  r = await pre({ name: 'bash', agent: subB, arguments: {} });
  assert.equal(r.decision.kind, 'deny');
  // Unbound chats are untouched.
  r = await pre({ name: 'write', agent: agentU, arguments: {} });
  assert.equal(r.decision.kind, 'allow');
  // Switching off removes the section and the enforcement, and clears stale bindings.
  assert.equal((await call(AGENT_PROFILES_PATH, { on: false })).body.on, false);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings && Object.keys((await call(AGENT_PROFILES_PATH)).body.bindings).length, 0);
  assert.equal(sections.has('composer-plus:agent-profiles'), false);
  r = await pre({ name: 'write', agent: agentA, arguments: {} });
  assert.equal(r.decision.kind, 'allow');
  result = await step(agentA, [msg('@ci-doctor again')]);
  assert.equal(result.messages.length, 1, 'off: mention does nothing');
  await call(AGENT_PROFILES_PATH, { on: true });

  // Isolated profile memory: A and B have separate stores, C has none; project memory is not mixed in.
  await call(AGENT_PROFILES_PATH, { on: false });
  profiles = restart(); await profiles.ready;
  await call(AGENT_PROFILES_PATH, { on: true });
  const mem = installMemory(ctx, home, undefined, { profileOf: (agent) => profiles.profileOf(agent) });
  await mem.ready;
  // The memory switch route is registered in the same route map; call it directly.
  const memoryRoute = routes.get(MEMORY_PATH);
  const memCall = async (body) => { const res = await memoryRoute.fetch(new Request('http://h' + MEMORY_PATH, { method: 'POST', body: JSON.stringify(body) })); return { status: res.status, body: await res.json() }; };
  assert.equal((await memCall({ on: true })).status, 200);
  await step(agentA, [msg('@ci-doctor memory check')]);
  await step(agentB, [msg('@reviewer memory check')]);
  await step(agentN, [msg('@quiet memory check')]);
  const remember = tools.get('memory_remember'), recall = tools.get('memory_recall');
  assert.ok(remember && recall, 'memory tools registered');
  await remember.execute({ text: 'Profile A keeps its own note' }, { agent: agentA });
  await remember.execute({ text: 'Profile B keeps its own note' }, { agent: agentB });
  const recallA = await recall.execute({}, { agent: agentA });
  const recallB = await recall.execute({}, { agent: agentB });
  assert.match(recallA, /Profile A keeps its own note/); assert.doesNotMatch(recallA, /Profile B keeps its own note/);
  assert.match(recallB, /Profile B keeps its own note/); assert.doesNotMatch(recallB, /Profile A keeps its own note/);
  await assert.rejects(remember.execute({ text: 'should not save' }, { agent: agentN }), /Memory is off for agent profile @quiet/);
  await assert.rejects(recall.execute({}, { agent: agentN }), /Memory is off for agent profile @quiet/);
  const suggestRoute = routes.get(MEMORY_SUGGEST_PATH);
  const suggestCall = async (id) => { const res = await suggestRoute.fetch(new Request('http://h' + MEMORY_SUGGEST_PATH, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id }) })); return { status: res.status, body: await res.json() }; };
  for (const [id, label] of [['s-a', 'profile'], ['s-b', 'profile'], ['s-n', 'none']]) {
    const sres = await suggestCall(id);
    assert.equal(sres.status, 409, `${label} suggestion refused`);
    assert.match(sres.body.error, /profile memory scope/);
  }
  const sectionA = sections.get('composer-plus:memory').text({ agent: agentA });
  const sectionB = sections.get('composer-plus:memory').text({ agent: agentB });
  assert.match(sectionA, /Profile A keeps its own note/); assert.doesNotMatch(sectionA, /Profile B keeps its own note/);
  assert.match(sectionB, /Profile B keeps its own note/); assert.doesNotMatch(sectionB, /Profile A keeps its own note/);
  assert.equal(sections.get('composer-plus:memory').text({ agent: agentN }), '', 'memory scope none has no section');
  // Project memory is not shown to profile-scoped chats; an unbound chat still sees it.
  await mem.store.add({ scope: mem.store.project(project), text: 'Project note stays in the project memory', actor: 'agent' });
  assert.doesNotMatch(sections.get('composer-plus:memory').text({ agent: agentA }), /Project note stays/);
  assert.match(sections.get('composer-plus:memory').text({ agent: agentU }), /Project note stays/);
  // Removing a profile removes its bindings; off clears memory store sections and tools.
  await call(AGENT_PROFILES_PATH, { action: 'remove', id: b.id });
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-b'], undefined);
  assert.equal((await memCall({ on: false })).status, 200);
  assert.equal(sections.has('composer-plus:memory'), false);
  assert.equal(tools.has('memory_remember'), false);

  // A failed switch-off write rolls back the switch and restores the bindings file.
  const profilesFile = join(home, 'storages', 'dsh-composer-plus', 'agent-profiles.json');
  const bindingsFile = join(home, 'storages', 'dsh-composer-plus', 'agent-profile-bindings.json');
  const savedProfiles = await readFile(profilesFile, 'utf8');
  const savedBindings = await readFile(bindingsFile, 'utf8');
  await rm(profilesFile); await mkdir(profilesFile);
  const failedSwitch = await call(AGENT_PROFILES_PATH, { on: false });
  assert.equal(failedSwitch.status, 503);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.on, true, 'switch rolled back after a failed save');
  assert.equal(await readFile(bindingsFile, 'utf8'), savedBindings, 'old bindings restored on disk');
  await rm(profilesFile, { recursive: true, force: true }); await writeFile(profilesFile, savedProfiles);
  // Unbind removes a chat's binding (used by task board profile assignment); no binding is a no-op.
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-a'], a.id);
  assert.equal(profiles.unbind('s-a', 'board'), true);
  assert.equal((await call(AGENT_PROFILES_PATH)).body.bindings['s-a'], undefined);
  assert.equal(profiles.unbind('s-a', 'board'), true);
  // Automation fields: secret scope and weekly schedule persist; old records default to session/none; onChange fires on save/remove/switch.
  let changes = 0; const offChange = profiles.onChange(() => { changes += 1; });
  const nightly = { ...base, name: 'nightly', displayName: 'Nightly', secretScope: 'none', schedule: { time: '07:50', weekdays: [5, 1, 2, 3, 4], prompt: 'Run the nightly checks.' } };
  const savedNightly = await call(AGENT_PROFILES_PATH, { action: 'save', profile: nightly });
  assert.equal(savedNightly.status, 200, JSON.stringify(savedNightly.body));
  const n = savedNightly.body.profiles.find((p) => p.name === 'nightly');
  assert.equal(n.secretScope, 'none');
  assert.deepEqual(n.schedule, { time: '07:50', weekdays: [1, 2, 3, 4, 5], prompt: 'Run the nightly checks.' });
  assert.match(profileSection(n), /secret scope: none/); assert.match(profileSection(n), /schedule: 07:50 \(days 1,2,3,4,5\)/);
  assert.equal(changes, 1, 'save fires onChange');
  await call(AGENT_PROFILES_PATH, { action: 'remove', id: n.id });
  assert.equal(changes, 2, 'remove fires onChange');
  await call(AGENT_PROFILES_PATH, { on: false }); await call(AGENT_PROFILES_PATH, { on: true });
  assert.equal(changes, 4, 'switch fires onChange');
  offChange();
  assert.equal((await call(AGENT_PROFILES_PATH)).body.profiles.some((p) => p.name === 'ci-doctor' && p.secretScope === 'session' && p.schedule === null), true, 'old records get defaults');
  assert.equal(profiles.forWatcher('w-1')?.name, 'ci-doctor', 'a watcher rule id resolves its profile');
  assert.equal(profiles.forWatcher('missing'), undefined);
  console.log('agent-profiles checks passed');
} finally {
  await rm(root, { recursive: true, force: true });
}
