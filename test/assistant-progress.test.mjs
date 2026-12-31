// Real tool waterfall shapes, synthetic agents only. No model, user files, or network.
import assert from 'node:assert/strict';
import './temp-home.mjs';
import { ASSISTANT_SECTION, assistantReadObservation, installAssistantProgressGuard } from '../index.js';

const hooks = new Map(); const agents = new Map(); const tasks = new Map(); const warnings = [];
let on = true; let serial = 0;
const assistant = { isOn: () => on, id: () => 'damon', tasks, blockedTurns: new Map() };
const ctx = { on(name, fn) { if (!hooks.has(name)) hooks.set(name, []); hooks.get(name).push(fn); },
  get: (key) => key === 'agents' ? agents : undefined, logger: { warn: (text) => warnings.push(text) } };
installAssistantProgressGuard(ctx, assistant);
const make = (id, header = {}) => {
  const agent = { id, session: { id, header, snapshotEvents: () => [] } }; agents.set(id, agent); return agent;
};
const root = make('damon'); const child = make('worker', { origin: 'subagent', parentSession: root.id });
const nested = make('nested', { origin: 'subagent', parentSession: child.id });
const fork = make('fork', { origin: 'branch', parentSession: root.id });
const other = make('other');
const step = (agent, messages = [], kind = 'enter', turn = 0) => hooks.get('agent/pre-step')[0]({ agent, turn }, async () => ({ kind, messages }));
const exec = (agent, name = 'read', args = { path: 'README.md' }) => ({ agent, name, arguments: args, callId: `call-${++serial}` });
const pre = (call, decision = { kind: 'allow' }) => hooks.get('tools/pre-execute')[0](call, async () => decision);
const post = (call, text = 'unchanged', isError = false, decision = { kind: 'accept' }) =>
  hooks.get('tools/post-execute')[0](call, { content: [{ type: 'text', text }], isError }, async () => decision);
const call = async (agent, text = 'unchanged', name, args, error = false) => {
  const e = exec(agent, name, args); const d = await pre(e);
  if (d.kind === 'allow') await post(e, text, error);
  else if (d.kind === 'deny') await post(e, d.reason, true);
  return d;
};
const reset = (agent) => step(agent, [{ source: { kind: 'user', rpcId: 'human' } }]);

for (const agent of [root, child, nested]) {
  const first = await step(agent);
  assert.match(first.messages.at(-1).content[0].text, /completion criteria/);
  assert.match(first.messages.at(-1).content[0].text, /no new access/);
  assert.equal((await step(agent)).messages.length, 0, 'no prompt growth per tool call');
  for (let i = 0; i < 3; i++) assert.equal((await call(agent)).kind, 'allow');
  const denied = await call(agent); assert.equal(denied.kind, 'deny');
  assert.match(denied.reason, /same result three times/);
  assert.match(denied.reason, /approved scope/);
  assert.equal((await step(agent)).kind, 'enter', 'the model can change approach or report');
  await call(agent); await call(agent);
  assert.equal(assistant.blockedTurns.has(agent.id), false, 'no cause before the refusal');
  assert.equal((await step(agent, [], 'enter', 7)).kind, 'reject', 'ignored refusals cannot make an infinite denial loop');
  // dsh keeps no cause for a blocked turn: the guard keeps it with the number of that turn, for the status and the news.
  assert.equal(assistant.blockedTurns.get(agent.id)?.turn, 7);
  assert.match(assistant.blockedTurns.get(agent.id).reason, /same tool call/i);
  assert.equal((await reset(agent)).kind, 'enter');
  assert.equal((await call(agent)).kind, 'allow', 'human steering allows another attempt');
}
for (const agent of [fork, other]) {
  assert.deepEqual((await step(agent)).messages, []);
  for (let i = 0; i < 20; i++) assert.equal((await call(agent)).kind, 'allow', 'unrelated chat untouched');
}

await reset(child);
for (let i = 0; i < 100; i++) assert.equal((await call(child, `progress=${i}`)).kind, 'allow', 'no total step cap');
for (let i = 0; i < 3; i++) {
  await call(child, 'A', 'bash', { command: 'check A' });
  await call(child, 'B', 'bash', { command: 'check B' });
}
assert.equal((await call(child, 'A', 'bash', { command: 'check A' })).kind, 'deny', 'alternating calls also count');
await reset(child);
for (let i = 0; i < 3; i++) await call(child, 'same', 'grep', { pattern: 'a', path: 'b' });
assert.equal((await pre(exec(child, 'grep', { path: 'b', pattern: 'a' }))).kind, 'deny', 'JSON key order does not evade');

// The live failure: cosmetic descriptions and overlapping reads must not buy endless research.
await reset(child);
for (let i = 0; i < 3; i++) await call(child, 'same', 'bash', { command: 'check A', description: `check ${i}` });
assert.equal((await pre(exec(child, 'bash', { command: 'check A', description: 'another description' }))).kind, 'deny');
assert.equal((await pre(exec(child, 'bash', { command: 'check A', timeout: 60000 }))).kind, 'allow', 'a real argument change remains meaningful');
const prose = ['The source model has already been printed by the owner; do not start another print.',
  'The archive folder and memory file are known. The remaining action is copy, update and verify.',
  'Keep all existing settings and safety restrictions; report only the observed outcome.'];
child.session.header.cwd = '/fixture/vault';
const readText = (lines, first = 1) => `<path>/fixture/vault/memory.md</path>\n<type>file</type>\n<content>\n${lines.map((l, i) => `${first + i}: ${l}`).join('\n')}\n</content>`;
const resourceCall = (name, args) => exec(child, name, args);
const whole = assistantReadObservation(resourceCall('read', { file_path: 'memory.md' }), [{ type: 'text', text: readText(prose) }]);
const shell = assistantReadObservation(resourceCall('bash', { command: "sed -n '1,3p' /fixture/vault/memory.md" }), prose.join('\n'));
assert.deepEqual(whole, shell, 'native and shell observations of the same file agree');
for (const command of ['sed -i s/a/b/ memory.md', "sed -i.bak 's/old/new/' memory.md", "sed 'w changed.md' memory.md", "sed '1e echo mutated' memory.md", 'cat memory.md; cp source destination', 'rg --pre=script pattern memory.md', 'python3 helper.py']) {
  assert.equal(assistantReadObservation(resourceCall('bash', { command }), prose.join('\n')), undefined, command);
}
await reset(child);
await post(resourceCall('read', { file_path: 'memory.md' }), readText(prose));
for (let i = 0; i < 3; i++) {
  const r = await post(resourceCall('read', { file_path: 'memory.md', offset: i + 1, limit: 1 }), readText([prose[i]], i + 1));
  if (i === 2) assert.match(r.additionalContexts.at(-1).content[0].text, /added no new lines/);
}
assert.equal((await step(child)).kind, 'enter', 'a corrective note leaves room to finish the task');
await call(child, 'saved', 'edit', { file_path: 'memory.md', old_string: 'old', new_string: 'new' });
assert.equal((await step(child)).kind, 'enter', 'an authorized edit clears stalled inspection');
await reset(child);
await post(resourceCall('read', { file_path: 'memory.md' }), readText(prose));
for (let i = 0; i < 6; i++) await post(resourceCall('bash', { command: `sed -n '${i % 3 + 1}p' /fixture/vault/memory.md` }), prose[i % 3]);
assert.equal((await step(child)).kind, 'enter', 'overlap advice never rejects a potentially required read');
await reset(child);
for (let i = 0; i < 100; i++) {
  await post(resourceCall('read', { file_path: 'memory.md', offset: i + 1, limit: 1 }), readText([`${prose[0]} Finding ${i}.`], i + 1));
  assert.equal((await step(child)).kind, 'enter', '100 novel observations have no task step cap');
}
await reset(child);
for (let i = 0; i < 12; i++) {
  await post(resourceCall('read', { file_path: 'memory.md', offset: i + 1, limit: 1 }), readText([prose[0]], i + 1));
  assert.equal((await step(child)).kind, 'enter', 'identical records at different positions are new evidence');
}
await reset(child);
for (let i = 0; i < 12; i++) {
  await post(resourceCall('read', { file_path: `different-${i}.md` }), readText(prose));
  assert.equal((await step(child)).kind, 'enter', 'identical files at different paths are new evidence');
}
await reset(child);
const truncated = await post(resourceCall('read', { file_path: 'memory.md' }), `${readText(prose)}\n[... tool result middle pruned ...]`);
assert.match(truncated.additionalContexts.at(-1).content[0].text, /one to five lines/);
assert.match((await reset(child)).messages.at(-1).content[0].text, /\/fixture\/vault/);
assert.match(ASSISTANT_SECTION, /exact source and destination paths/);

await reset(child);
for (let i = 0; i < 3; i++) await call(child);
await call(child, 'updated', 'edit', { path: 'README.md', old_string: 'old', new_string: 'new' });
assert.equal((await call(child)).kind, 'allow', 'successful file edit invalidates earlier reads');
await reset(child);
for (let i = 0; i < 20; i++) {
  assert.equal((await call(child, 'still running')).kind, 'allow');
  assert.equal((await call(child, 'waited', 'wait_agent', { id: 'job' })).kind, 'allow', 'explicit polling wait');
}
await reset(child);
for (let i = 0; i < 3; i++) { await call(child, 'offline', 'read', {}, true); await call(child, 'waited', 'sleep', {}, false); }
assert.equal((await call(child, 'offline', 'read', {}, true)).kind, 'deny', 'waiting does not erase failed attempts');

// Permission decisions are never upgraded, including after the loop threshold.
const denied = { kind: 'deny', reason: 'protected file' }; const cancelled = { kind: 'cancel' };
for (const d of [denied, cancelled]) assert.equal(await pre(exec(child), d), d);
await reset(child);
const ask = { kind: 'ask', reason: 'approval required' };
assert.equal(await pre(exec(child), ask), ask);
for (let i = 0; i < 3; i++) await call(child);
assert.equal((await pre(exec(child), ask)).kind, 'deny', 'an ask may be tightened, never made allow');
const blocked = { kind: 'block', feedback: [{ type: 'text', text: 'security gate' }] };
await reset(child);
for (let i = 0; i < 3; i++) assert.equal(await post(exec(child), 'raw hidden result', false, blocked), blocked);
assert.equal((await pre(exec(child))).kind, 'allow', 'hidden raw results are not counted');
await reset(child);
for (let i = 0; i < 3; i++) await post(exec(child), 'different raw output', false,
  { kind: 'accept', content: [{ type: 'text', text: 'effective output' }] });
assert.equal((await pre(exec(child))).kind, 'deny', 'counts the effective replaced result');
assert.equal((await step(child, [], 'reject')).kind, 'reject');

// A visible delegated task and its nested worker count; its later user turn does not.
const project = make('project'); const projectChild = make('project-child', { origin: 'subagent', parentSession: project.id });
tasks.set(project.id, { rpc: ['task-request'] });
project.session.snapshotEvents = () => [
  { seq: 0, type: 'turn/start', data: {} },
  { seq: 1, type: 'user/message', data: { source: { kind: 'user', rpcId: 'task-request' }, content: [{ type: 'text', text: 'task' }] } },
];
for (const agent of [project, projectChild]) {
  assert.equal((await step(agent)).messages.length, 1);
  for (let i = 0; i < 3; i++) await call(agent);
  assert.equal((await call(agent)).kind, 'deny');
}
tasks.clear();
assert.equal((await call(project)).kind, 'allow');
assert.equal((await call(projectChild)).kind, 'allow');
on = false;
assert.equal((await call(child)).kind, 'allow');
assert.deepEqual((await step(child)).messages, []);
on = true;
assert.equal((await call(child)).kind, 'allow');
for (const fn of hooks.get('agent/status')) fn({ agent: child, status: 'idle' });
assert.equal((await call(child)).kind, 'allow');
assert.ok(warnings.length >= 3);
console.log('assistant-progress: all checks passed (scope, repetitions, progress, polling, permissions, bounded denial)');
