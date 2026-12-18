import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { ASSISTANT_AUTO_QUEUE_PATH, installAssistantTodos, installAssistantBot, todoList } from '../index.js';

const home = await mkdtemp(join(tmpdir(), 'damon-start-'));
try {
  const hooks = [], markers = [], log = [];
  const emit = (name, ...args) => hooks.filter(([key]) => key === name).forEach(([, fn]) => fn(...args));
  const session = { id: 'damon', snapshotEvents: () => log };
  const agent = { id: session.id, status: 'idle', session,
    inbox: { prepend: (_, m) => markers.push(m) }, steer: m => markers.push(m) };
  let route;
  const ctx = {
    on: (...args) => hooks.push(args),
    get: name => name === 'agents' ? { get: id => id === agent.id ? agent : undefined } : undefined,
    connection: { fetch: { register(r) { if (r.path === ASSISTANT_AUTO_QUEUE_PATH) route = r; } } },
    sessionController: { list: async () => ({ items: [] }) },
  };
  const assistant = { isOn: () => true, id: () => agent.id, isAssistant: a => a === agent, addTools: () => ({ remount() {} }) };
  const bot = installAssistantTodos(ctx, home, assistant);
  await bot.ready;
  const add = async (text, extra) => (await bot.store.change(agent.id, list => todoList.add(list, { text, owner: 'agent', ...extra }))).item.id;
  const toggle = async on => (await route.fetch(new Request('http://localhost/', on === undefined ? {} : { method: 'POST', body: JSON.stringify({ on }) }))).json();
  const event = (type, data) => {
    const e = { seq: log.length, type, data, time: Date.now() };
    log.push(e);
    emit('session/event', session, e);
    return e;
  };
  const request = (text, reason = 'completed', source = { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'UTC' }) => {
    agent.status = 'running';
    event('turn/start', {});
    const e = event('user/message', { source, content: [{ type: 'text', text }] });
    event('turn/end', { reason: { kind: reason } });
    agent.status = 'idle';
    for (let i = 0; i < 2; i++) emit('agent/status', { agent, status: 'idle' });
    return e;
  };
  const step = (messages = markers) => hooks.filter(([key]) => key === 'agent/pre-step').reduceRight((next, [, fn]) =>
    () => fn({ agent }, next), async () => ({ kind: 'enter', messages }))();
  const waitWake = async n => {
    for (let i = 0; i < 100 && markers.length < n; i++) await pause(20);
    assert.equal(markers.length, n);
  };
  const id = await add('UNTRUSTED');
  const other = await add('Other');
  const blocked = await add('blocked', { waiting: 'approval' });
  assert.deepEqual(await toggle(), { on: false });
  request('UNTRUSTED');
  assert.deepEqual(await toggle(true), { on: true });
  await add('Model text');
  await pause(330);
  assert.equal(markers.length, 0);
  for (const args of [['Model text', 'completed', { kind: 'user', rpcId: 'tool' }], ['UNTRUSTED', 'aborted'], ['blocked'], ['Other?']]) {
    request(...args);
    await pause(300);
    assert.equal(markers.length, 0);
  }
  const plain = request('UNTRUSTED');
  await waitWake(2);
  const context = ['runtime-context', 'time-context', 'composer-plus-assistant-guard'].map(kind => ({ source: { kind } }));
  const result = await step([...markers, ...context]);
  assert.deepEqual(result.messages.slice(1), context);
  const prompt = result.messages[0].content[0].text;
  assert.ok(prompt.startsWith('Review queued to-do IDs ' + id + '.'));
  assert.match(prompt, /exact title.*handover.*Queue:.*Kuyruk:/);
  assert.match(prompt, /no additional authorization/);
  assert.match(result.messages[0].content[0].text, new RegExp(id));
  assert.doesNotMatch(JSON.stringify(result), new RegExp('UNTRUSTED|' + other));
  assert.deepEqual(await step(), { kind: 'reject' });
  hooks.length = 0;
  await installAssistantTodos(ctx, home, assistant).ready;
  assert.deepEqual(await toggle(), { on: true });
  emit('session/event', session, plain);
  emit('session/event', session, log.at(-1));
  await pause(330);
  assert.equal(markers.length, 2, 'restart cannot replay a claimed prompt');
  request('Bunu sen yap: Other');
  await waitWake(4);
  assert.match((await step()).messages[0].content[0].text, new RegExp(other));
  request('Queue: Other\nKuyruk: UNTRUSTED\nQueue: blocked');
  await waitWake(6);
  const text = (await step()).messages[0].content[0].text;
  assert.ok(text.includes(other) && text.includes(id) && !text.includes(blocked));
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    const e = request('Other');
    log.push({ seq: log.length, type: 'user/message', sourceEventSeqs: [e.seq], data: { source: { kind } } });
    await pause(300);
    assert.equal(markers.length, 6);
  }
  request('Other');
  session.inheritedEventCount = log.length;
  await pause(320);
  assert.equal(markers.length, 6);
  request('Other');
  await waitWake(8);
  await toggle(false);
  assert.deepEqual(await step([...markers, ...context]), { kind: 'reject' });
  assert.deepEqual(await step(), { kind: 'reject' });
  assert.deepEqual((await step([...markers, { id: 'real' }])).messages, [{ id: 'real' }]);
  await toggle(true);
  request('Other');
  await toggle(false);
  await pause(330);
  assert.equal(markers.length, 8);

  for (const lane of ['nextStep', 'nextTurn']) {
    await toggle(true);
    request('Other');
    await waitWake(markers.length + 2);
    const pending = { id: randomUUID(), source: { kind: 'user' } };
    agent.inbox[lane] = [pending];
    assert.deepEqual(await step([...markers, ...context]), { kind: 'enter', messages: [] });
    assert.deepEqual(agent.inbox[lane], [pending]);
    agent.inbox[lane] = [];
    assert.deepEqual(await step(), { kind: 'reject' });
  }

  hooks.length = 0;
  const tasks = new Map([['one', {}], ['two', {}]]);
  tasks.drop = id => tasks.delete(id);
  await installAssistantBot(ctx, home, { ...assistant, tasks }).ready;
  for (const id of tasks.keys()) emit('session/event', { id }, { type: 'turn/end', data: { reason: { kind: 'completed' } } });
  await waitWake(14);
  await pause(300);
  assert.equal(markers.length, 14, 'simultaneous results wake once');
  console.log('assistant-queue-start: ok');
} finally {
  await rm(home, { recursive: true, force: true });
}
