// Host-only checks for the auto queue's dispatch path: exact project backlog args (branch true), no Composer Plus
// approval card for exact queue-authorized chat_new calls (native ask/deny stays), live deploy gating, and the
// existing explicit Queue no-branch form.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { ASSISTANT_AUTO_QUEUE_PATH, SUBAGENT_LINES, installAssistant, installAssistantTodos, installRemovalGuard, todoList } from '../index.js';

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
  const created = [];
  const startedPrompts = [];
  const childHooks = [];
  const busy = { id: 's-busy', status: 'idle', busyLog: [{ seq: 0, type: 'turn/start', data: {} }, { seq: 1, type: 'approval/asked', data: { id: 'wait' } }],
    session: { id: 's-busy', header: { cwd: projectPath }, inheritedEventCount: 0, snapshotEvents: () => busy.busyLog },
    ctx: { tools: { register: () => () => {}, restrict: () => () => {} } } };
  agents.set(busy.id, busy);
  let guard;
  const agent = {
    id: 's-a', status: 'idle', phase: {},
    session: { id: 's-a', header: { cwd: projectPath }, inheritedEventCount: 0, snapshotEvents: () => log },
    inbox: { prepend: (_, m) => markers.push(m), nextStep: [], nextTurn: [] },
    ctx: { tools: { register: (t) => { agent.registered.set(t.name, t); return () => agent.registered.delete(t.name); }, restrict: () => () => {}, guard(fn) { guard = fn; } } },
    registered: new Map(),
  };
  agent.steer = m => markers.push(m);
  agents.set(agent.id, agent);
  const registry = [{ id: 'w-a', path: projectPath, title: 'A', sessionIds: [agent.id, busy.id] }];
  const ctx = {
    logger: { warn: () => {} },
    get: (name) => ({
      agents: { get: id => agents.get(id), list: () => [...agents.values()] },
      workspaceRegistry: { list: () => registry, archivedSessionIds: [] },
      permissionPresets: { current: () => 'workspace-write', resolve: () => ({ sandbox: 'workspace-write', approval: 'ask' }) },
      sessionPersistence: { stat: async id => agents.has(id) ? { header: { id } } : undefined },
    })[name],
    on: (name, fn, options) => { listeners[options?.prepend ? 'unshift' : 'push']([name, fn]); return () => {}; }, // the order of dsh
    effect: () => {},
    inject: (deps, setup) => { setup({ systemPrompt: { section: () => () => {}, context: () => () => {} } }); return { dispose: () => {} }; },
    connection: { fetch: { register: (route) => { routes.set(route.path, route); return async () => {}; } } },
    sessionQuery: { observeSession: async () => ({ header: {}, events: [], [Symbol.dispose]() {} }), readTitle: async (id) => ({ title: { [busy.id]: 'Deploy' }[id] ?? 'Assistant' }) },
    sessionController: {
      list: async () => ({ items: [] }),
      resolveAgent: async id => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found' } }),
      create: async ({ workspaceId }) => {
        const id = 's-created-' + (created.length + 1); created.push({ workspaceId, id });
        const w = registry.find(x => x.id === workspaceId);
        const a = { id, status: 'running', phase: {},
          session: { id, header: { cwd: w.path }, inheritedEventCount: 0, snapshotEvents: () => [] },
          inbox: { prepend: () => {}, nextStep: [], nextTurn: [] }, steer: () => {},
          ctx: { on: (name, fn) => { const hook = [id, name, fn]; childHooks.push(hook); return () => { if (childHooks.includes(hook)) childHooks.splice(childHooks.indexOf(hook), 1); }; }, tools: { register: () => () => {}, restrict: () => () => {} } } };
        agents.set(id, a); w.sessionIds.push(id); return { sessionId: id };
      },
      prompt: async input => { startedPrompts.push(input); },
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
  const finishBusy = () => {
    busy.busyLog.push({ seq: busy.busyLog.length, type: 'turn/end', data: { reason: { kind: 'completed' } } });
    busy.status = 'idle';
    emit('agent/status', { agent: busy, status: 'idle' });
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
    const exec = { agent, name, arguments: args, callId, signal: new AbortController().signal };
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
  const queueLedger = join(dir, 'assistant-auto-queue.json');
  const beforeBusy = JSON.parse(await readFile(queueLedger, 'utf8'));
  const prompt5 = await begin();
  assert.ok(prompt5.startsWith('Review queued to-do IDs ' + explicit + '.'));
  assert.ok(prompt5.includes(JSON.stringify({ tool: 'chat_new', projectId: 'w-a', arguments: { project: projectPath, title: explicit, text: 'Explicit project work' } })));
  const explicitAllow = await preExecute('chat_new', chatNew(explicit, 'Explicit project work', 'Explicit project work'));
  assert.equal(explicitAllow.kind, 'allow');
  // Issue #24: the exact Queue call is refused while another chat waits in the same project folder. No chat is made.
  // The refused call leaves the item and the pending human request intact, with no effect that would lose it.
  busy.status = 'running'; // it started after the review woke Damon: the tool sees it now
  const realChatNew = agent.registered.get('chat_new');
  assert.ok(realChatNew, 'the assistant registers chat_new');
  await assert.rejects(realChatNew.execute(chatNew(explicit, 'Explicit project work', 'Explicit project work'), lastExec),
    (e) => e.status === 409 && /"Deploy" \(s-busy\).*waiting for you in this folder.*chat_send.*branch: true/.test(e.message));
  assert.equal(created.length, 0, 'no chat made in the busy folder');
  const held = JSON.parse(await readFile(queueLedger, 'utf8'));
  assert.deepEqual(held.effects, beforeBusy.effects, 'the refused call did not record an attempt');
  assert.ok(held.pending && held.pending.entries.some(e => e.key === beforeBusy.pending.entries.find(x => x.key)?.key), 'the pending review stays');
  // A retry inside the same turn, before the busy chat ends, is refused by the old attempt guard, without a ledger effect.
  assert.ok(guard(lastExec));
  assert.equal((await preExecute('chat_new', chatNew(explicit, 'Explicit project work', 'Explicit project work'))).kind, 'deny');
  finish();
  await pause(400);
  assert.equal(markers.length, 0, 'a busy folder is not woken in a loop');
  // The chat ends: the next review wakes for the same item, and its call makes the one chat in the now-free folder.
  finishBusy();
  const retried = await begin();
  assert.ok(retried.includes(JSON.stringify({ tool: 'chat_new', projectId: 'w-a', arguments: { project: projectPath, title: explicit, text: 'Explicit project work' } })));
  const resumed = await preExecute('chat_new', chatNew(explicit, 'Explicit project work', 'Explicit project work'));
  assert.equal(resumed.kind, 'allow');
  assert.equal(guard(lastExec), undefined);
  const made = await realChatNew.execute(chatNew(explicit, 'Explicit project work', 'Explicit project work'), lastExec);
  assert.match(made, /Started a new chat \(s-created-1\) in A/);
  assert.deepEqual(created, [{ workspaceId: 'w-a', id: 's-created-1' }]);
  assert.ok(Object.keys(JSON.parse(await readFile(queueLedger, 'utf8')).effects).length >= 1, 'the admitted attempt is kept');
  assert.ok(startedPrompts.some(p => p.sessionId === 's-created-1'), 'its first message was sent');
  finish();
  await pause(350);
  assert.equal(markers.length, 0, 'the admitted item is not repeated');

  // subagent dispatch is not in ASSISTANT_ASK and works as before for a non-project backlog item.
  const unassigned = (await bot.store.change(agent.id, list => todoList.add(list, { text: 'Unassigned task', owner: 'agent' }))).item.id;
  status('idle');
  const prompt4 = await begin();
  assert.ok(prompt4.startsWith('Review backlog to-do IDs ' + unassigned + '.'));
  assert.ok(prompt4.includes(JSON.stringify({ tool: 'subagent', arguments: subagentArgs(unassigned, 'Unassigned task') })));
  const sub = await preExecute('subagent', subagentArgs(unassigned, 'Unassigned task'));
  assert.equal(sub.kind, 'allow');
  finish();
  await pause(350);

  // A message that the user types during a review lifts only the block of the queue. Its own chat calls keep Composer
  // Plus's approval card, dsh's own ask and deny stay, and the removal guard still reads its commands.
  installRemovalGuard(ctx, assistant);
  const typed = (text) => ({ source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'UTC' }, content: [{ type: 'text', text }] });
  const sentBy = (text) => ({ source: { kind: 'user', rpcId: randomUUID() }, content: [{ type: 'text', text }] }); // chat_send: no mark of a typed message
  const fourth = await add('Fourth project work');
  status('idle');
  assert.ok((await begin()).startsWith('Review backlog to-do IDs ' + fourth + '.'));
  event('user/message', typed('Open a chat for the report and remove the old branch.'));
  const ownChat = await preExecute('chat_new', { project: projectPath, text: 'Write the report' });
  assert.equal(ownChat.kind, 'ask', 'a chat of the message still gets the approval card');
  assert.match(ownChat.reason, /^Composer Plus → Assistant wants to start a new chat/);
  assert.equal(guard(lastExec), undefined, 'and runs after the approval');
  for (const kind of ['ask', 'deny']) assert.deepEqual(await preExecute('bash', { command: 'ls' }, async () => ({ kind, reason: 'native' })), { kind, reason: 'native' });
  const removal = await preExecute('bash', { command: 'git branch -D feature/old' });
  assert.equal(removal.kind, 'deny', 'the removal guard still reads the command');
  assert.match(removal.reason, /^Composer Plus → Branch and worktree removal/);
  assert.equal((await preExecute('bash', { command: 'ls' })).kind, 'allow');
  assert.equal((await preExecute('chat_new', chatNew(fourth, 'Fourth project work', 'Fourth project work'))).kind, 'deny', 'the supplied call without its branch is not a call of the message');
  assert.equal((await preExecute('chat_new', chatNew(fourth, 'Fourth project work', 'Fourth project work', { branch: true }))).kind, 'allow', 'the supplied call needs no card');
  assert.equal(guard(lastExec), undefined);
  assert.equal((await preExecute('chat_new', chatNew(fourth, 'Fourth project work', 'Fourth project work', { branch: true }))).kind, 'deny', 'one time');
  finish();
  await pause(350);
  assert.equal(markers.length, 0);

  // The supplied subagent call goes as the queue wrote it, also after a message that the user typed in the review turn.
  // Damon's own subagent call in that turn needs the words of the message.
  const fifth = (await bot.store.change(agent.id, list => todoList.add(list, { text: 'Fifth task', owner: 'agent' }))).item.id;
  status('idle');
  assert.ok((await begin()).startsWith('Review backlog to-do IDs ' + fifth + '.'));
  event('user/message', typed('Also count the open reports.'));
  const ownTask = await preExecute('subagent', subagentArgs('count', 'Count the open reports'));
  assert.equal(ownTask.kind, 'deny', 'a task of the message needs its words');
  assert.ok(ownTask.reason.includes('Also count the open reports.'), 'the refusal gives the words');
  assert.equal((await preExecute('subagent', subagentArgs(fifth, 'Fifth task'))).kind, 'allow', 'the supplied call needs no words');
  assert.equal(guard(lastExec), undefined);
  finish();
  await pause(350);
  assert.equal(markers.length, 0);

  // The chat of a supplied call gets its first message when the user's message waits while the tool runs, and joins the
  // turn before the new chat reads it. A message that another chat sent still stops it.
  const idleChats = () => { for (const { id } of created) agents.get(id).status = 'idle'; };
  const firstMessage = async () => {
    const { requestId, sessionId } = startedPrompts.at(-1);
    const messages = [{ source: { kind: 'user', rpcId: requestId } }];
    const hook = childHooks.find(([id, name]) => id === sessionId && name === 'agent/pre-step');
    assert.ok(hook, 'the queue watches the first message');
    return (await hook[2]({ agent: agents.get(sessionId), messages }, async () => ({ kind: 'enter', messages }))).kind;
  };
  for (const [message, kind] of [[typed('Please list the files.'), 'enter'], [sentBy('Please list the files.'), 'reject']]) {
    const text = `First message ${kind}`;
    const id = await add(text);
    idleChats();
    request('Queue: [w-a] ' + text);
    await begin();
    assert.equal((await preExecute('chat_new', chatNew(id, text, text))).kind, 'allow');
    assert.equal(guard(lastExec), undefined);
    if (kind === 'enter') agent.inbox.nextStep = [message];
    await realChatNew.execute(chatNew(id, text, text), lastExec);
    agent.inbox.nextStep = [];
    event('user/message', message);
    assert.equal(await firstMessage(), kind);
    finish();
    await pause(350);
    assert.equal(markers.length, 0, 'the started item is not repeated');
  }

  // The folder of a supplied call is busy after the message: the same request comes again when the folder is free.
  // A command that the user typed in the same turn is not lost: it comes first.
  for (const newer of [undefined, 'Newer project work']) {
    const text = `Busy project work${newer === undefined ? '' : ' with a newer command'}`;
    const id = await add(text);
    const newerId = newer && await add(newer);
    idleChats();
    request('Queue: [w-a] ' + text);
    await begin();
    event('user/message', typed(newer === undefined ? 'Please list the files.' : 'Queue: [w-a] ' + newer));
    assert.equal((await preExecute('chat_new', chatNew(id, text, text))).kind, 'allow');
    busy.status = 'running';
    await assert.rejects(realChatNew.execute(chatNew(id, text, text), lastExec), { status: 409 });
    assert.equal((await preExecute('chat_new', chatNew(id, text, text))).kind, 'deny', 'not again in this turn');
    finish();
    await pause(400);
    assert.equal(markers.length, 0);
    finishBusy();
    for (const [next, nextId] of newer === undefined ? [[text, id]] : [[newer, newerId], [text, id]]) {
      const prompt = await begin();
      assert.ok(prompt.startsWith(`Review queued to-do IDs ${nextId}.`), prompt);
      assert.equal((await preExecute('chat_new', chatNew(nextId, next, next))).kind, 'allow');
      finish();
    }
    await pause(350);
    assert.equal(markers.length, 0);
  }
  console.log('assistant-queue-dispatch: ok');
} finally {
  await rm(home, { recursive: true, force: true });
}
