// Host-only checks for the auto queue's dispatch path: exact project backlog args (branch true), no Composer Plus
// approval card for exact queue-authorized chat_new calls (native ask/deny stays), live deploy gating, and the
// existing explicit Queue no-branch form.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { ASSISTANT_AUTO_QUEUE_PATH, SUBAGENT_LINES, installAssistant, installAssistantTodos, todoList } from '../index.js';

const home = await mkdtemp(join(tmpdir(), 'cp-qdispatch-'));
try {
  const dir = join(home, 'storages', 'dsh-composer-plus');
  await mkdir(dir, { recursive: true });
  const projectPath = join(home, 'project');
  await mkdir(projectPath, { recursive: true });
  const listeners = [];
  const markers = [];
  const log = [];
  const agents = new Map();
  const routes = new Map();
  let guard;
  const agent = {
    id: 's-a', status: 'idle', phase: {},
    session: { id: 's-a', header: { cwd: projectPath }, inheritedEventCount: 0, snapshotEvents: () => log },
    inbox: { prepend: (_, m) => markers.push(m), nextStep: [], nextTurn: [] },
    ctx: { tools: { register: () => () => {}, restrict: () => () => {}, guard(fn) { guard = fn; } } },
  };
  agent.steer = m => markers.push(m);
  agents.set(agent.id, agent);
  const registry = [{ id: 'w-a', path: projectPath, title: 'A', sessionIds: [agent.id] }];
  const ctx = {
    logger: { warn: () => {} },
    get: (name) => ({
      agents: { get: id => agents.get(id), list: () => [...agents.values()] },
      workspaceRegistry: { list: () => registry, archivedSessionIds: [] },
      permissionPresets: { current: () => 'workspace-write', resolve: () => ({ sandbox: 'workspace-write', approval: 'ask' }) },
      sessionPersistence: { list: async () => [...agents.keys()].map(id => ({ header: { id } })) },
    })[name],
    on: (name, fn) => { listeners.push([name, fn]); return () => {}; },
    effect: () => {},
    inject: (deps, setup) => {
      const offs = [];
      setup({ systemPrompt: { section: () => () => {}, context: () => () => {} } });
      return { dispose: () => offs.forEach(f => f()) };
    },
    connection: { fetch: { register: (route) => { routes.set(route.path, route); return async () => {}; } } },
    sessionQuery: { observeSession: async () => ({ header: {}, events: [], [Symbol.dispose]() {} }), readTitle: async () => ({ title: 'Assistant' }) },
    sessionController: {
      list: async () => ({ items: [] }),
      resolveAgent: async id => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found' } }),
      prompt: async () => {},
    },
  };
  await writeFile(join(dir, 'assistant.json'), JSON.stringify({ sessionId: agent.id }));
  const assistant = installAssistant(ctx, home, { folder: join(home, 'Assistant'), zone: 'UTC' });
  await assistant.ready;
  const bot = installAssistantTodos(ctx, home, assistant);
  await bot.ready;
  const emit = (name, ...args) => listeners.filter(([n]) => n === name).forEach(([, fn]) => fn(...args));
  const event = (type, data) => {
    const e = { seq: log.length, type, data, time: Date.now() };
    log.push(e);
    emit('session/event', agent.session, e);
    return e;
  };
  const status = value => emit('agent/status', { agent, status: value });
  const toggle = async on => (await routes.get(ASSISTANT_AUTO_QUEUE_PATH).fetch(new Request('http://x/', { method: 'POST', body: JSON.stringify({ on }) }))).json();
  const add = async (text) => (await bot.store.change(agent.id, list => todoList.add(list, { text, owner: 'agent', projectId: 'w-a' }))).item.id;
  const waitMarkers = async () => {
    for (let i = 0; i < 150 && markers.length < 2; i++) await pause(20);
    assert.equal(markers.length, 2);
  };
  const step = () => listeners.filter(([n]) => n === 'agent/pre-step').reduceRight((next, [, fn]) =>
    () => fn({ agent }, next), async () => ({ kind: 'enter', messages: markers }))();
  const begin = async () => {
    await waitMarkers();
    agent.status = 'running';
    event('turn/start', {});
    const { messages } = await step();
    markers.length = 0;
    assert.equal(messages.length, 1);
    event('user/message', messages[0]);
    return messages[0].content[0].text;
  };
  const finish = () => {
    event('turn/end', { reason: { kind: 'completed' } });
    agent.status = 'idle';
    status('idle');
    status('idle');
  };
  const request = (text) => {
    agent.status = 'running';
    event('turn/start', {});
    event('user/message', { source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'UTC' }, content: [{ type: 'text', text }] });
    event('turn/end', { reason: { kind: 'completed' } });
    agent.status = 'idle';
    status('idle');
    status('idle');
  };
  let lastExec;
  const preExecute = async (name, args, inner = async () => ({ kind: 'allow' })) => {
    const callId = randomUUID();
    event('tool/call', { name, arguments: JSON.stringify(args), callId });
    const exec = { agent, name, arguments: args, callId };
    lastExec = exec;
    const fns = listeners.filter(([n]) => n === 'tools/pre-execute').map(([, fn]) => fn);
    return fns.reduceRight((next, fn) => () => fn(exec, next), inner)();
  };
  const chatNew = (item, title, text, extra = {}) => ({ project: projectPath, title: item, text, ...extra });
  const subagentArgs = (id, text) => ({ description: id, prompt: text + '\n\n' + SUBAGENT_LINES.join('\n') });

  // An ordinary model chat_new call still gets Composer Plus's approval card (preset is workspace-write, not auto).
  const arbitrary = await preExecute('chat_new', { project: projectPath, text: 'hello' });
  assert.equal(arbitrary.kind, 'ask');
  assert.match(arbitrary.reason, /^Composer Plus → Assistant wants to start a new chat/);

  assert.deepEqual(await toggle(true), { on: true });
  const first = await add('Do project work');
  const deploy = await add('CANLI DEPLOY PROSOLOCAL abc1234 ŞİMDİ');
  status('idle');
  const prompt1 = await begin();
  assert.ok(prompt1.startsWith('Review backlog to-do IDs ' + first + '.'));
  assert.ok(!prompt1.includes(deploy), 'live deploy item is not auto-dispatched');
  assert.ok(prompt1.includes(JSON.stringify({ tool: 'chat_new', projectId: 'w-a', arguments: { project: projectPath, title: first, text: 'Do project work', branch: true } })), 'backlog project prompt lists exact branch:true args');
  // Exact branch:true args pass the queue gate, but a native inner ask stays an ask (never wrapped or bypassed).
  const nativeAsk = await preExecute('chat_new', chatNew(first, 'Do project work', 'Do project work', { branch: true }), async () => ({ kind: 'ask', reason: 'native permission ask' }));
  assert.equal(nativeAsk.kind, 'ask');
  assert.equal(nativeAsk.reason, 'native permission ask');
  finish();
  await pause(350);
  assert.equal(markers.length, 0, 'an attempted item never repeats');

  const second = await add('Second project work');
  status('idle');
  const prompt2 = await begin();
  assert.ok(prompt2.startsWith('Review backlog to-do IDs ' + second + '.'));
  assert.ok(!prompt2.includes(deploy), 'live deploy item stays out of later backlog batches');
  // The exact backlog entry requires branch:true; the old no-branch form is refused for an auto backlog item.
  const noBranch = await preExecute('chat_new', chatNew(second, 'Second project work', 'Second project work'));
  assert.equal(noBranch.kind, 'deny');
  // Exact branch:true chat_new from the active backlog job bypasses only Composer Plus's ask card: inner allow stays allow.
  const exact = await preExecute('chat_new', chatNew(second, 'Second project work', 'Second project work', { branch: true }));
  assert.equal(exact.kind, 'allow');
  assert.equal(guard(lastExec), undefined);
  finish();
  // Native deny is never turned into an allow or an ask.
  const third = await add('Third project work');
  status('idle');
  await begin();
  const nativeDeny = await preExecute('chat_new', chatNew(third, 'Third project work', 'Third project work', { branch: true }), async () => ({ kind: 'deny', reason: 'native deny' }));
  assert.equal(nativeDeny.kind, 'deny');
  assert.equal(nativeDeny.reason, 'native deny');
  finish();
  await pause(350);

  // An explicit Queue of a live deploy item still requires approval: it is not auto-dispatched and its exact chat_new
  // call keeps Composer Plus's approval card.
  assert.equal(markers.length, 0);
  request('Queue: [w-a] CANLI DEPLOY PROSOLOCAL abc1234 ŞİMDİ');
  const prompt3 = await begin();
  assert.ok(prompt3.startsWith('Review queued to-do IDs ' + deploy + '.'));
  assert.ok(prompt3.includes(JSON.stringify({ tool: 'chat_new', projectId: 'w-a', arguments: { project: projectPath, title: deploy, text: 'CANLI DEPLOY PROSOLOCAL abc1234 ŞİMDİ' } })), 'explicit Queue keeps the existing no-branch args');
  const deployAsk = await preExecute('chat_new', chatNew(deploy, 'CANLI DEPLOY PROSOLOCAL abc1234 ŞİMDİ', 'CANLI DEPLOY PROSOLOCAL abc1234 ŞİMDİ'));
  assert.equal(deployAsk.kind, 'ask', 'live deploy explicit Queue still asks for approval');
  assert.match(deployAsk.reason, /^Composer Plus → Assistant wants to start a new chat/);
  finish();
  await pause(350);

  // An explicit Queue for a project item keeps the existing no-branch form and also skips Composer Plus's ask card.
  const explicit = await add('Explicit project work');
  request('Queue: [w-a] Explicit project work');
  const prompt5 = await begin();
  assert.ok(prompt5.startsWith('Review queued to-do IDs ' + explicit + '.'));
  assert.ok(prompt5.includes(JSON.stringify({ tool: 'chat_new', projectId: 'w-a', arguments: { project: projectPath, title: explicit, text: 'Explicit project work' } })));
  const explicitAllow = await preExecute('chat_new', chatNew(explicit, 'Explicit project work', 'Explicit project work'));
  assert.equal(explicitAllow.kind, 'allow');
  finish();
  await pause(350);

  // subagent dispatch is not in ASSISTANT_ASK and works as before for a non-project backlog item.
  const unassigned = (await bot.store.change(agent.id, list => todoList.add(list, { text: 'Unassigned task', owner: 'agent' }))).item.id;
  status('idle');
  const prompt4 = await begin();
  assert.ok(prompt4.startsWith('Review backlog to-do IDs ' + unassigned + '.'));
  assert.ok(prompt4.includes(JSON.stringify({ tool: 'subagent', arguments: subagentArgs(unassigned, 'Unassigned task') })));
  const sub = await preExecute('subagent', subagentArgs(unassigned, 'Unassigned task'));
  assert.equal(sub.kind, 'allow');
  finish();
  console.log('assistant-queue-dispatch: ok');
} finally {
  await rm(home, { recursive: true, force: true });
}
