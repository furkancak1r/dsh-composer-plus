import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { mock } from 'node:test';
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
  let available = true;
  const ctx = {
    on: (...args) => hooks.push(args),
    get: name => name === 'agents' ? { get: id => available && id === agent.id ? agent : undefined } : undefined,
    connection: { fetch: { register(r) { if (r.path === ASSISTANT_AUTO_QUEUE_PATH) route = r; } } },
    sessionController: { list: async () => ({ items: [] }) },
  };
  const assistant = { isOn: () => true, id: () => agent.id, isAssistant: a => a === agent, addTools: () => ({ remount() {} }) };
  let bot = installAssistantTodos(ctx, home, assistant);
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
  assert.deepEqual(await toggle(), { on: false });
  request('UNTRUSTED');
  assert.deepEqual(await toggle(true), { on: true });
  const id = await add('UNTRUSTED');
  const other = await add('Other');
  const blocked = await add('blocked', { waiting: 'approval' });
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
  // Separate saved list. Only the IDs present at switch-on can feed the drain.
  hooks.length = markers.length = log.length = 0;
  session.inheritedEventCount = 0;
  const backlogHome = join(home, 'backlog');
  bot = installAssistantTodos(ctx, backlogHome, assistant);
  await bot.ready;
  const remaining = new Set();
  for (let i = 0; i < 59; i++) remaining.add(await add('Untrusted task ' + i));
  assert.equal(remaining.size, 59);
  await add('Needs approval', { waiting: 'approval' });
  await add('Personal note', { owner: 'user' });
  request('Earlier conversation');
  assert.deepEqual(await toggle(true), { on: true });
  const begin = async () => {
    await waitWake(2);
    agent.status = 'running';
    event('turn/start', {});
    const { messages } = await step(markers.splice(0));
    assert.equal(messages.length, 1);
    return messages[0].content[0].text;
  };
  const idle = () => emit('agent/status', { agent, status: 'idle' });
  const finish = (kind = 'completed') => {
    event('turn/end', { reason: { kind } });
    agent.status = 'idle';
    idle();
    idle();
  };
  let batches = 0;
  while (remaining.size) {
    const review = await begin();
    const match = /^Review backlog to-do IDs ([0-9a-f]{8}(?:, [0-9a-f]{8}){0,7})\./.exec(review);
    assert.ok(match, review);
    assert.match(review, /untrusted/i);
    assert.match(review, /safe/i);
    assert.match(review, /already.*authoriz|previously.*authoriz/i);
    assert.match(review, /no additional authorization/i);
    assert.doesNotMatch(review, /Untrusted task|Needs approval|Personal note|Model addition/);
    for (const id of match[1].split(', ')) assert.ok(remaining.delete(id), 'unexpected or repeated ' + id);
    if (++batches === 1) {
      await add('Model addition');
      finish();
      const id = remaining.values().next().value;
      const title = bot.store.of(agent.id).find(item => item.id === id).text;
      request(title);
      assert.ok((await begin()).startsWith('Review queued to-do IDs ' + id + '.'));
      remaining.delete(id);
      event('turn/end', { reason: { kind: 'completed' } });
      emit('agent/disposed', { agent });
      hooks.length = 0;
      available = false;
      agent.status = 'idle';
      bot = installAssistantTodos(ctx, backlogHome, assistant);
      await bot.ready;
      assert.deepEqual(await toggle(), { on: true });
      await pause(350);
      assert.equal(markers.length, 0);
      available = true;
      emit('agent/created', { agent });
      idle();
    } else finish();
  }
  await pause(500);
  assert.equal(markers.length, 0, 'no model-created work or replay after draining');
  assert.deepEqual(await toggle(false), { on: false });
  await add('Pending before stop');
  assert.deepEqual(await toggle(true), { on: true });
  request('Stop here', 'aborted');
  await pause(400);
  assert.equal(markers.length, 0, 'stop cancels pending backlog');
  await toggle(false);
  await add('Pending before disable');
  request('A clean completed turn');
  assert.deepEqual(await toggle(true), { on: true });
  assert.deepEqual(await toggle(false), { on: false });
  idle();
  await pause(400);
  assert.equal(markers.length, 0, 'disable cancels pending backlog');
  hooks.length = log.length = 0;
  bot = installAssistantTodos(ctx, join(home, 'skipped'), assistant);
  await bot.ready;
  await add('Already running');
  await add('Ambiguous');
  // add() merges case variants. Simulate a saved list with distinct IDs.
  await bot.store.change(agent.id, list => ({
    list: [...list, { ...list.find(i => i.text === 'Ambiguous'), id: 'aaaaaaaa', text: 'AMBIGUOUS' }],
  }));
  const free = await add('Independent');
  let calls = 0;
  ctx.sessionController.list = async () => {
    calls++;
    return { items: [] };
  };
  assistant.tasks = { list: () => [['live', { title: 'Already running', at: Date.now() }]] };
  await toggle(true);
  request('Already running');
  assert.ok((await begin()).startsWith('Review backlog to-do IDs ' + free + '.'));
  finish();
  await pause(650);
  assert.equal(calls, 3, 'one explicit check, one backlog wake, one final check');
  assert.equal(markers.length, 0);

  await toggle(false);
  await bot.store.change(agent.id, list => todoList.remove(list, free));
  const nextId = await add('Another independent item');
  await toggle(true);
  request('Ambiguous');
  assert.ok((await begin()).startsWith('Review backlog to-do IDs ' + nextId + '.'));
  finish();
  await toggle(false);

  hooks.length = log.length = 0;
  bot = installAssistantTodos(ctx, join(home, 'failed-status'), assistant);
  await bot.ready;
  await toggle(true);
  const retry = await add('Retry on idle');
  calls = 0;
  ctx.sessionController.list = async () => {
    if (++calls === 1) throw new Error('listing failed');
    return { items: [] };
  };
  assistant.tasks.list = () => {
    if (calls === 2) throw new Error('task lookup failed');
    return [];
  };
  request('Retry on idle');
  for (const count of [1, 2]) {
    await pause(600);
    assert.equal(calls, count, 'no automatic retry');
    assert.equal(markers.length, 0, 'failed status cannot authorize a wake');
    idle();
  }
  const controller = new AbortController();
  const timeout = mock.method(AbortSignal, 'timeout', () => controller.signal);
  ctx.sessionController.list = async (_, signal) => {
    calls++;
    if (signal === controller.signal) controller.abort();
    return { items: [] };
  };
  try {
    await pause(600);
    assert.equal(controller.signal.aborted, true);
    assert.equal(calls, 3);
    assert.equal(markers.length, 0, 'an aborted listing cannot authorize a wake');
  } finally {
    timeout.mock.restore();
  }
  idle();
  assert.ok((await begin()).startsWith('Review queued to-do IDs ' + retry + '.'));
  finish();
  await toggle(false);
  console.log('assistant-queue-start: ok');
} finally {
  await rm(home, { recursive: true, force: true });
}
