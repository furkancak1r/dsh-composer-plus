import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, readFile, writeFile, mkdir, symlink, rename, unlink } from 'node:fs/promises';
import { mock } from 'node:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { ASSISTANT_TODOS_PATH, SUBAGENT_LINES, ASSISTANT_AUTO_QUEUE_PATH, installAssistantTodos, installAssistantBot, todoList } from '../index.js';

const home = await mkdtemp(join(tmpdir(), 'damon-start-'));
try {
  const hooks = [], markers = [], log = [];
  const emit = (name, ...args) => hooks.filter(([key]) => key === name).forEach(([, fn]) => fn(...args));
  const session = { id: 'damon', snapshotEvents: () => log };
  const agent = { id: session.id, status: 'idle', session,
    inbox: { prepend: (_, m) => markers.push(m) }, steer: m => markers.push(m) };
  let route, todos;
  let available = true;
  const ctx = {
    on: (...args) => hooks.push(args),
    get: name => name === 'agents' ? { get: id => available && id === agent.id ? agent : undefined } : undefined,
    connection: { fetch: { register(r) { if (r.path === ASSISTANT_TODOS_PATH) todos = r; if (r.path === ASSISTANT_AUTO_QUEUE_PATH) route = r; } } },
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
    for (let i = 0; i < 150 && markers.length < n; i++) await pause(20);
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
  const deliver = async messages => {
    agent.status = 'running';
    const result = await step(messages);
    event('turn/start', {});
    event('user/message', result.messages[0]);
    event('turn/end', { reason: { kind: 'completed' } });
    agent.status = 'idle';
    return result;
  };
  const result = await deliver([...markers, ...context]);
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
  assert.match((await deliver(markers)).messages[0].content[0].text, new RegExp(other));
  request('Queue: Other\nKuyruk: UNTRUSTED\nQueue: blocked');
  await waitWake(6);
  const text = (await deliver(markers)).messages[0].content[0].text;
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
    event('user/message', messages[0]);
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
    assert.equal(calls, count, 'bounded automatic retry');
    assert.equal(markers.length, 0, 'failed status cannot authorize a wake');
  }
  const controller = new AbortController();
  const timeout = mock.method(AbortSignal, 'timeout', () => controller.signal);
  ctx.sessionController.list = async (_, signal) => {
    calls++;
    controller.abort();
    return { items: [] };
  };
  try {
    await pause(800);
    assert.equal(controller.signal.aborted, true);
    assert.equal(calls, 3);
    assert.equal(markers.length, 0, 'an aborted listing cannot authorize a wake');
  } finally {
    timeout.mock.restore();
  }
  assert.ok((await begin()).startsWith('Review queued to-do IDs ' + retry + '.'));
  finish();
  await toggle(false);
  hooks.length = log.length = markers.length = 0;
  const durable = join(home, 'durable');
  const ledger = join(durable, 'storages/dsh-composer-plus/assistant-auto-queue.json');
  const saved = async () => JSON.parse(await readFile(ledger, 'utf8'));
  let guard;
  agent.ctx = { tools: { guard(fn) { guard = fn; } } };
  const pathA = join(home, 'a'), pathB = join(home, 'b');
  await mkdir(pathA);
  await mkdir(pathB);
  const registry = [{ id: 'a', path: pathA }, { id: 'b', path: pathB }];
  const get = ctx.get;
  ctx.get = name => name === 'workspaceRegistry' ? { list: () => registry } : get(name);
  const restart = async () => {
    emit('agent/disposed', { agent });
    hooks.length = markers.length = 0;
    bot = installAssistantTodos(ctx, durable, assistant);
    await bot.ready;
  };
  await restart();
  await toggle(true);
  const first = await add('Check report');
  const steer = agent.steer;
  agent.inbox.remove = id => {
    for (const list of [markers, agent.inbox.nextTurn, agent.inbox.nextStep]) {
      const at = list.findIndex(m => m.id === id);
      if (at >= 0) list.splice(at, 1);
    }
  };
  agent.steer = () => { throw new Error('transient'); };
  request('Check report');
  await pause(400);
  const prepared = await saved();
  assert.ok(prepared.pending.marker);
  assert.deepEqual(prepared.claims, {});
  agent.steer = steer;
  await waitWake(2);
  assert.equal(markers[0].id, prepared.pending.marker);
  agent.inbox.nextTurn = [markers[0]];
  agent.inbox.nextStep = [markers[1]];
  await restart();
  assert.match(await begin(), new RegExp(first));
  assert.equal(log.at(-1).data.id, prepared.pending.marker);
  assert.equal((await saved()).claims.damon.seq, prepared.pending.seq);
  finish();
  // Simulate a crash between the session append and checkpoint rename.
  await writeFile(ledger, JSON.stringify(prepared));
  await restart();
  await pause(400);
  assert.equal((await saved()).pending, undefined);
  assert.equal(markers.length, 0, 'own log closes a stale reservation without another model call');

  const attempt = async (name, args) => {
    const callId = randomUUID();
    event('tool/call', { name, arguments: JSON.stringify(args), callId });
    const exec = { agent, name, arguments: args, callId };
    const gate = await hooks.filter(([key]) => key === 'tools/pre-execute').reduceRight(
      (next, [, fn]) => () => fn(exec, next), async () => ({ kind: 'allow' }))();
    return { exec, gate: gate.kind };
  };
  const argsFor = (id, title) => ({ description: id, prompt: title + '\n\n' + SUBAGENT_LINES.join('\n') });
  const a = await add('Same', { projectId: 'a' });
  const b = await add('Same', { projectId: 'b' });
  request('Queue: Same');
  await pause(350);
  assert.equal(markers.length, 0);
  request('Queue: [a] Same');
  const projectPrompt = await begin();
  assert.ok(projectPrompt.includes(JSON.stringify({ project: pathA, title: a, text: 'Same' })));
  assert.ok(!projectPrompt.includes(b));
  assert.equal((await attempt('chat_new', { project: pathB, title: a, text: 'Same' })).gate, 'deny');
  assert.equal((await attempt('shell', { command: 'echo no' })).gate, 'deny');
  const project = await attempt('chat_new', { project: pathA, title: a, text: 'Same' });
  assert.equal(project.gate, 'allow');
  await rename(pathA, join(home, 'old'));
  await mkdir(pathA);
  assert.ok(guard(project.exec), 'project changed during approval');
  const link = join(home, 'link');
  await symlink(pathB, link);
  registry[1].path = link;
  finish();
  await restart();
  request('Queue: [a] Same');
  await pause(350);
  assert.equal(markers.length, 0, 'uncertain effect never repeats');
  request('Queue: [b] Same');
  await begin();
  await unlink(link);
  await symlink(pathA, link);
  assert.equal((await attempt('chat_new', { project: link, title: b, text: 'Same' })).gate, 'deny');
  finish();
  await add('[b] Same', { owner: 'user' });
  request('Do this for me: [b] Same');
  await pause(350);
  assert.equal(markers.length, 0, 'a literal title cannot authorize another project');

  const group = [];
  for (let i = 0; i < 8; i++) {
    const text = 'Partial ' + i;
    group.push({ text, id: await add(text) });
  }
  agent.status = 'running';
  event('turn/start', {});
  const human = entries => event('user/message', { source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'UTC' }, content: [
    { type: 'text', text: entries.map(t => 'Queue: ' + t.text).join('\n') },
  ] });
  human(group.slice(0, 7));
  const denied = await attempt('subagent', argsFor(group[0].id, group[0].text));
  assert.equal(denied.gate, 'allow');
  emit('tools/result', denied.exec, { isError: true });
  const sent = await attempt('subagent', argsFor(group[1].id, group[1].text));
  assert.equal(sent.gate, 'allow');
  assert.equal(guard(sent.exec), undefined);
  const childId = randomUUID();
  event('subagent/catalog', { childId, mode: 'activation', label: group[1].id });
  emit('tools/result', sent.exec, { isError: false, value: { kind: 'activation', subagentId: childId } });
  human(group.slice(7));
  finish();
  await restart();
  const partial = await begin();
  for (const [n, task] of group.entries()) assert.equal(partial.includes(task.id), n >= 2);
  finish();
  assert.equal(Object.values((await saved()).effects).find(e => e.call === sent.exec.callId).child, childId);
  assert.equal(Object.values((await saved()).effects).find(e => e.call === denied.exec.callId).state, 'uncertain');

  const tasks60 = [];
  for (let n = 0; n < 60; n++) {
    const text = 'Review fixture ' + n;
    tasks60.push({ id: await add(text), text });
  }
  for (let n = 0; n < tasks60.length; n += 8) {
    const batch = tasks60.slice(n, n + 8);
    request(batch.map(t => 'Queue: ' + t.text).join('\n'));
    const review = await begin();
    for (const { id, text } of batch) {
      const args = argsFor(id, text);
      assert.ok(review.includes(JSON.stringify(args)));
      const { exec, gate } = await attempt('subagent', args);
      assert.equal(gate, 'allow');
      assert.equal(guard(exec), undefined);
      const childId = randomUUID();
      event('subagent/catalog', { childId, mode: 'continuable', label: id });
      emit('tools/result', exec, { isError: false, value: { kind: 'continuable', subagentId: childId } });
      assert.equal((await attempt('subagent', args)).gate, 'deny');
    }
    finish();
    if (n === 48) await restart();
  }
  const effects = Object.values((await saved()).effects);
  assert.equal(new Set(effects.filter(e => e.state === 'delegated').map(e => e.child)).size, 61);
  assert.equal(effects.filter(e => e.state === 'uncertain').length, 2);
  await restart();
  request('Queue: ' + tasks60[0].text);
  await pause(400);
  assert.equal(markers.length, 0, 'no replay beyond panel caps');
  await toggle(false);
  await toggle(true);
  request('Check report');
  await waitWake(2);
  emit('agent/inbox/discarded', { agent, message: markers[0] });
  await restart();
  await pause(400);
  assert.equal(markers.length, 0, 'discard permanently cancels the reservation');
  assert.equal((await saved()).pending, undefined);

  const { key } = prepared.pending.entries[0];
  for (const pending of [
    { id: agent.id, marker: randomUUID(), backlog: true, entries: [{ key, dispatch: true }] },
    { ...prepared.pending, entries: 'not an array' },
    { ...prepared.pending, marker: null },
    { ...prepared.pending, entries: [{ key, dispatch: true }] },
  ]) {
    const bad = JSON.stringify({ ...prepared, backlog: { damon: [key] }, pending });
    await writeFile(ledger, bad);
    await restart();
    assert.equal((await route.fetch(new Request('http://localhost/'))).status, 503);
    assert.equal(await readFile(ledger, 'utf8'), bad, 'preserve unreadable evidence');
    assert.equal(markers.length, 0);
  }
  hooks.length = markers.length = log.length = 0;
  let clock = Date.now();
  const browserPeer = {};
  ctx.connection.browserPeer = browserPeer;
  ctx.connection.admit = req => req.headers.has('x-api') ? { peer: {} } : { peer: browserPeer };
  bot = installAssistantTodos(ctx, join(home, 'desktop'), assistant, { now: () => clock });
  await bot.ready;
  const note = await add('Inspect report', { owner: 'user', projectId: 'a' });
  await add('Inspect report', { owner: 'user', projectId: 'b' });
  await add('Approval: proceed', { owner: 'user', projectId: 'a' });
  await toggle(true);
  const auth = { host: 'localhost:3214', origin: 'http://localhost:3214', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' };
  const api = (body, headers = auth) => todos.fetch(new Request('http://dsh.internal' + ASSISTANT_TODOS_PATH +
    (body ? '' : '?sessionId=damon'), { headers, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) }));
  const rows = async headers => (await (await api(undefined, headers)).json()).items;
  const grant = async () => {
    const { projectId, text, created, scopeToken } = (await rows()).find(i => i.id === note);
    assert.ok(scopeToken);
    return { action: 'handover', sessionId: 'damon', id: note, projectId, text, created, scopeToken };
  };
  const original = await grant();
  assert.ok(!(await rows()).find(i => i.text.startsWith('Approval:')).scopeToken);
  assert.ok(!bot.store.of('damon').some(i => i.scopeToken));
  for (const headers of [
    { host: auth.host, cookie: 'fixture' }, // gateway
    { ...auth, 'x-composer-plus-via': 'remote' }, { ...auth, 'x-api': '1' },
    { ...auth, 'sec-fetch-site': 'cross-site' }, { ...auth, origin: 'https://other.invalid' },
  ]) {
    assert.ok(!(await rows(headers)).some(i => i.scopeToken));
    assert.equal((await api(original, headers)).status, 403);
  }
  for (const change of [{ id: 'ffffffff' }, { sessionId: 'other' }, { text: 'edited' },
    { projectId: 'b' }, { created: 0 }, { scopeToken: '0'.repeat(64) }]) {
    assert.equal((await api({ ...original, ...change })).status, 409);
  }
  await toggle(false);
  await toggle(true);
  assert.equal((await api(original)).status, 409);
  const expiring = await grant();
  clock += 120001;
  assert.equal((await api(expiring)).status, 409);
  const stale = await grant();
  await rename(pathA, join(home, 'replaced'));
  await mkdir(pathA);
  assert.equal((await api(stale)).status, 409);
  const oldGrant = await grant();
  await add('Inspect report', { owner: 'agent', projectId: 'a' });
  assert.equal((await api(oldGrant)).status, 409);
  await add('Inspect report', { owner: 'user', projectId: 'a' });
  assert.equal((await api(oldGrant)).status, 409, 'restoring eligibility cannot restore an old grant');
  const fresh = await grant();
  const child = { id: 'fixture-child', session: { id: 'fixture-child', header: { cwd: pathA } } };
  const modes = new Map([[session, 'read-only'], [child.session, 'danger-full-access']]);
  const services = {
    agents: { get: id => id === child.id ? child : id === session.id ? agent : undefined },
    workspaceRegistry: { list: () => registry },
    sandboxPolicy: { resolve: ({ session }) => ({ mode: modes.get(session), workspaceRoot: pathA }) },
    approval: { effectivePolicy: s => modes.get(s) === 'danger-full-access' ? 'never' : 'ask' },
    permissionPresets: { resolve: sandbox => ({ sandbox, approval: 'ask' }), set: (s, mode) => modes.set(s, mode) },
  };
  ctx.get = name => services[name];
  assistant.newChatModel = async () => undefined;
  assistant.tasks.add = assistant.tasks.drop = async () => {};
  ctx.sessionController.create = async () => ({ sessionId: child.id });
  ctx.sessionController.resolveAgent = async () => ({ agent: child });
  const listeners = new Map();
  child.ctx = { on(name, fn) { listeners.set(name, fn); return () => listeners.delete(name); } };
  let prompts = 0, kept;
  const owner = { source: { kind: 'user', rpcId: randomUUID() } };
  ctx.sessionController.prompt = async ({ requestId }) => {
    prompts++;
    const messages = [{ source: { kind: 'user', rpcId: requestId } }, owner];
    await toggle(false);
    const result = await listeners.get('agent/pre-step')({ agent: child, messages }, async () => ({ kind: 'enter', messages }));
    kept = result.messages;
    throw new Error('cancelled');
  };
  modes.set(session, 'unknown');
  assert.equal((await api(fresh)).status, 409);
  modes.set(session, 'read-only');
  assert.equal((await api(fresh)).status, 409);
  assert.equal(prompts, 1);
  assert.deepEqual(kept, [owner], 'the other claimed message survives cancellation');
  assert.equal(modes.get(child.session), 'read-only');
  assert.equal(listeners.size, 0);
  assert.equal(modes.get(session), 'read-only');
  console.log('assistant-queue-start: ok');
} finally {
  await rm(home, { recursive: true, force: true });
}
