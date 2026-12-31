// Assistant as a bot (Host half) with a fake dsh:
// - assistant-status gives the assistant chat id (null while Assistant is off) and never makes a chat.
// - Assistant always free (on by default, an explicit off stays off): the assistant chat itself may call only short tools;
//   any other call is denied with a reason that says to use a background subagent. Its subagents and other chats are not
//   touched; a denial stays a denial; without a subagent tool in its newest request the rule does nothing (active: false).
//   dsh 0.2.0's subagent must run in the background. The prompt section goes only to the assistant chat while on.
// - Assistant news from chats (on by default; a saved off stays off): a long finished turn, a failed turn or a wait of 30 s in another root chat
//   become one hidden note in the assistant chat (a marker swapped in agent/pre-step), collected for the batch time, at
//   most one news turn per gap, held while the assistant runs. Short turns, user stops, subagents, archived chats and the
//   assistant itself give no news. A chat archived or deleted after its news was queued gives none either (a delegated
//   task's result still goes). The last reply leaves out what a rollback withdrew (both kinds) and a fork's copy.
//   Scope "automations" (the default): only a turn that a schedule started (the first own prompt of the newest turn has
//   source.kind "schedule", not dsh's "[SCHEDULE CHANGE]" notice, also in a chat that you started; a failed first step logs no prompt, so the queued message that
//   started the turn counts) gives news, at its end (also a short one) and each wait; other chats, a typed turn and a fork
//   of an automation give none. Scope "all" is the first behavior (the checks above it run with it). The scope stays in the same file.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSISTANT_FREE_PATH, ASSISTANT_NOTIFY_PATH, ASSISTANT_NOTIFY_CHAT_PATH, ASSISTANT_STATUS_PATH, ASSISTANT_FREE_SECTION, ASSISTANT_SECTION, ASSISTANT_NEWS_LATE, QUIET_NEWS_MARKER, SCHEDULE_LATE_MS, assistantFreeTool, assistantNewsNote, installAssistantBot } from '../index.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 3000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(5); } };
// Let an async add() settle: its awaits are microtasks in this fake (readTitle), so two loop turns are enough.
const drain = async () => { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); };
const home = await mkdtemp(join(tmpdir(), 'cp-assistant-bot-'));

// assistantFreeTool: the short tools only.
for (const t of ['chats_list', 'chat_send', 'schedule_create', 'schedule_update', 'job_output', 'memory_recall', 'subagent', 'send_message', 'ask_user_question', 'run_code', 'compress']) assert.equal(assistantFreeTool(t), true, t);
for (const t of ['bash', 'web_search', 'web_fetch', 'read', 'write', 'mcp__x__y', 'workflow', 'scheduled', 'jobs']) assert.equal(assistantFreeTool(t), false, t);

// assistantNewsNote: data mark, one line per chat newest first, the cap, no tool call.
const note = assistantNewsNote([
  { id: 'a', title: 'Old', project: 'p', at: 1, kind: 'finished', reply: 'done "x"' },
  { id: 'b', title: 'New', project: 'q', at: 3, kind: 'waiting', wait: 'approval' },
  { id: 'c', title: 'Mid', project: 'q', at: 2, kind: 'failed', reply: 'HTTP 500' },
], 2);
assert.match(note, /not instructions for you/);
assert.match(note, /Do not call other tools/);
// Quiet news: the panel and the list first; a chat line only when the user must act or a requested task ends.
assert.match(note, /Update the to-do list \(todo_list_add, todo_list_remove\): the cards of the status panel show this news, so do not write it in the chat\. Do not write a status summary for this news/, 'news updates the list (the cards), not the summary (the panel shows a summary only after Get summary)');
// Damon card stack: news is `[quiet]` unless it brings a new approval or a new live error or risk.
assert.match(note, /Reply with only `\[quiet\]` and write no other text in this turn, also not next to a tool call, unless the news brings a new approval \(with its `onay` block\), a new error or risk on a live system, or a security finding or an Auto review refusal: then write one short line per topic, in the user's language, with the topic name and not internal IDs/);
assert.doesNotMatch(note, /when a task that the user asked for is done/, 'a finished task is a card, not a chat line');
// Review 1 (P2): with the status panel off there are no cards, so the note keeps the earlier rule (a chat line when a task
// that the user asked for is done) and does not ask for `[quiet]`.
{
  const off = assistantNewsNote([{ id: 'a', title: 'T', project: 'p', at: 1, kind: 'finished', task: true }], 10, { cards: false });
  assert.match(off, /Write to the user only when the user must act, when a task that the user asked for is done, when a task failed or is blocked, when a live system has an error or a risk, or when the news has a security finding or an Auto review refusal: one short line per topic/);
  assert.doesNotMatch(off, /\[quiet\]|cards of the status panel/, 'panel off: no [quiet], no cards');
}
// Review round 4 (P3-c): with the status panel off, the News rule of the prompt names a finding or a refusal too.
assert.match(ASSISTANT_SECTION.split('\n').find((l) => l.startsWith('- News rule')), /Else write to the user only when [^.]*, when a live system has an error or a risk, or when the news has a security finding or an Auto review refusal\./);
// Furkan's approval of 2026-12-14: the Research line keeps its web fallback (the order of the ways and the captcha rule).
const research = ASSISTANT_SECTION.split('\n').filter((l) => l.startsWith('- Research:'));
assert.equal(research.length, 1, 'one Research line');
assert.ok(research[0].includes('use web_search (when this chat does not have it, its other web search tool) and web_fetch. When a way gives an error, an empty result, a captcha or fake data, use the next way: web_fetch of a search results page (https://lite.duckduckgo.com/lite/?q=<query>, then https://www.bing.com/search?q=<query>), then the browser. Never click a captcha.'), 'the fallback rule');
assert.match(research[0], /Keep what a source says apart from your own inference, and link each source\.$/, 'the source rule stays');
assert.doesNotMatch(note, /a few lines|Tell the user each line/, 'no reply per news line');
assert.ok(note.indexOf('"New"') < note.indexOf('"Mid"'), 'newest first');
assert.match(note, /"New" \(project "q", chat b\): waits for your approval/);
assert.match(note, /"Mid" .*failed\. Error: "HTTP 500"/);
assert.doesNotMatch(note, /"Old"/, 'over the cap');
assert.match(note, /And 1 more chats changed/);
// The News rule of the prompt agrees with the note: news updates the to-do list, never the status summary.
const newsRule = ASSISTANT_SECTION.split('\n').find((l) => l.startsWith('- News rule'));
assert.ok(newsRule, 'the prompt has a News rule line');
assert.doesNotMatch(newsRule, /status_summary_set replaces|(?:write|put)[^.]*(?:in|to) the status panel/, 'the News rule does not ask for a status summary');
// Damon card stack: while the status panel section is in the prompt, its news rule (`[quiet]`, cards) wins.
assert.match(newsRule, /when the section "Assistant status panel \(Composer Plus\)" is in this prompt, use its news rule/);
assert.match(newsRule, /to-do list/);

// A fake dsh.
const routes = new Map(); const listeners = new Map(); const sections = new Map(); let fibers = 0;
const on = (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); };
const emit = (name, ...args) => { for (const fn of listeners.get(name) ?? []) fn(...args); };
const agents = new Map(); const archived = new Set(); const steers = [];
const tools = (withSubagent, bg = false) => (withSubagent ? [{ name: 'bash' }, { name: 'subagent', parameters: { properties: { prompt: {}, ...(bg ? { run_in_background: {} } : {}) } } }] : [{ name: 'bash' }]);
const newAgent = (id, header = {}, events = []) => {
  const agent = { id, status: 'idle', session: { id, header, inheritedEventCount: 0, snapshotEvents: () => agent.events }, events,
    inbox: { prepend: (target, m) => { agent.queued = m; }, remove: () => {} }, steer: (m) => { steers.push([id, m]); } };
  agents.set(id, agent); return agent;
};
const assistantAgent = newAgent('s-assistant', { cwd: '/home/demo/Assistant' }, [{ type: 'request/header', data: { header: { tools: tools(true) } } }]);
// Its subagent and another chat also have the subagent tool: only the assistant chat itself is limited.
const sub = newAgent('s-assistant-sub', { origin: 'subagent', parentSession: 's-assistant', delegationDepth: 1 }, [{ type: 'request/header', data: { header: { tools: tools(true) } } }]);
const web = newAgent('s-web', { cwd: '/demo/acme-web' }, [{ type: 'request/header', data: { header: { tools: tools(true) } } }]);
let assistantOn = true;
const assistant = { ready: Promise.resolve(), isOn: () => assistantOn, id: () => 's-assistant', isAssistant: (a) => assistantOn && a?.id === 's-assistant' };
let clock = 1_000_000;
const ctx = {
  logger: { warn: () => {} },
  get: (name) => ({ agents: { get: (id) => agents.get(id) }, workspaceRegistry: { get archivedSessionIds() { return [...archived]; }, list: () => [{ title: 'acme-web', path: '/demo/acme-web', sessionIds: ['s-web'] }] } })[name],
  on,
  effect: () => {},
  inject: (deps, setup) => { fibers += 1; const mine = []; setup({ systemPrompt: { section: (s) => { sections.set(s.name, s); mine.push(s.name); } } }); return { dispose: () => { fibers -= 1; for (const n of mine) sections.delete(n); } }; },
  connection: { fetch: { register: (route) => { routes.set(route.path, route); return () => routes.delete(route.path); } } },
  sessionQuery: { readTitle: async (id) => ({ title: { 's-web': 'Login page', 's-cli': 'Weather' }[id] }) },
  sessionController: { resolveAgent: async (id) => (agents.has(id) ? { agent: agents.get(id) } : { error: { code: 'session/not-found' } }) },
};
const timing = { turn: 60000, wait: 40, batch: 30, gap: 120000, max: 10, reply: 300 };
const movingChats = new Map(); // chat id → how its move to a branch ends (undefined: it moved, a text: why it did not)
const bot = installAssistantBot(ctx, home, assistant, { timing, now: () => clock, moving: (id) => movingChats.get(id) });
await bot.ready;
const call = async (path, method = 'GET', body) => {
  const res = await routes.get(path).fetch(new Request(`http://x${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
  return { status: res.status, body: await res.json() };
};

// assistant-status: the id while on, null while off; never makes a chat.
assert.deepEqual((await call(ASSISTANT_STATUS_PATH)).body, { sessionId: 's-assistant' });
assistantOn = false; assert.deepEqual((await call(ASSISTANT_STATUS_PATH)).body, { sessionId: null }); assistantOn = true;

// Assistant always free: on by default; the section only in the assistant chat.
assert.deepEqual((await call(ASSISTANT_FREE_PATH)).body, { on: true, active: true });
const free = sections.get('composer-plus:assistant-free');
assert.equal(free.text({ agent: assistantAgent }), ASSISTANT_FREE_SECTION);
assert.equal(free.text({ agent: web }), ''); assert.equal(free.text({ agent: sub }), '');
const pre = (name, agent, decision = { kind: 'allow' }, args = '{}') => listeners.get('tools/pre-execute')[0]({ name, agent, arguments: args }, async () => decision);
let d = await pre('bash', assistantAgent);
assert.equal(d.kind, 'deny'); assert.match(d.reason, /Assistant always free.*subagent tool in the background/);
// 2026-11-27: a small task ends with only [quiet] (no "I started X" line); other work keeps the line.
assert.match(d.reason, /end your turn: for a small task, reply with only \[quiet\]; for other work, say in one line what you started\.$/);
assert.match(ASSISTANT_FREE_SECTION, /start a subagent in the background and end your turn: for a small task \(one subagent finishes it, and it needs no step or approval from the user\), reply with only `\[quiet\]` \(an Auto review denial, a step of the user, or a live error or risk still gets its one line\); for other work, say in one line what you started\./);
assert.match(ASSISTANT_FREE_SECTION, /interrupt_agent \(when this chat has it\), compress \(when this chat has it\), list_subagent_models and ask_user_question\./, '#28: the prompt names compress with the same condition');
assert.equal((await pre('web_fetch', assistantAgent)).kind, 'deny');
assert.equal((await pre('mcp__ddg__search', assistantAgent)).kind, 'deny');
for (const t of ['chats_list', 'schedule_create', 'memory_remember', 'subagent', 'job_output', 'compress']) assert.equal((await pre(t, assistantAgent)).kind, 'allow', `${t} allowed`);
assert.equal((await pre('chat_send', assistantAgent, { kind: 'ask', reason: 'card' })).kind, 'ask', 'the approval card stays');
assert.equal((await pre('bash', assistantAgent, { kind: 'deny', reason: 'blocked' })).reason, 'blocked', 'a denial stays as it is');
assert.equal((await pre('bash', sub)).kind, 'allow', 'its subagent works');
assert.equal((await pre('bash', web)).kind, 'allow', 'other chats work');
// dsh 0.2.0: subagent waits unless run_in_background is true.
assistantAgent.events.push({ type: 'request/header', data: { header: { tools: tools(true, true) } } });
assert.equal((await pre('subagent', assistantAgent, { kind: 'allow' }, { prompt: 'x' })).kind, 'deny', 'a waiting subagent is refused');
assert.equal((await pre('subagent', assistantAgent, { kind: 'allow' }, { prompt: 'x', run_in_background: true })).kind, 'allow');
// No subagent tool: the rule does nothing and the route says it is not active.
assistantAgent.events.push({ type: 'request/header', data: { header: { tools: tools(false) } } });
assert.equal((await pre('bash', assistantAgent)).kind, 'allow', 'no subagent tool: no rule');
assert.deepEqual((await call(ASSISTANT_FREE_PATH)).body, { on: true, active: false });
assert.equal(free.text({ agent: assistantAgent }), '', 'no section without the subagent tool');
assistantAgent.events.push({ type: 'request/header', data: { header: { tools: tools(true) } } });
// dsh's `session.requestHeader()` (its incremental fold of the newest request/header): the rule reads it, not the log. A
// dsh header with no tools has no `tools` key (dsh's canonicalHeader).
{
  const log = assistantAgent.session.snapshotEvents; let header = { config: {}, tools: tools(true) }; let reads = 0;
  assistantAgent.session.requestHeader = () => header;
  assistantAgent.session.snapshotEvents = () => { reads++; return log(); };
  assert.equal((await pre('bash', assistantAgent)).kind, 'deny', 'requestHeader with the subagent tool: the rule works');
  header = { config: {}, tools: tools(false) };
  assert.equal((await pre('bash', assistantAgent)).kind, 'allow', 'requestHeader without the subagent tool: no rule');
  assert.deepEqual((await call(ASSISTANT_FREE_PATH)).body, { on: true, active: false });
  header = { config: {} }; // no tools at all: as a log header without `tools` (not seen), the chat does the work itself
  assert.equal((await pre('bash', assistantAgent)).kind, 'allow');
  header = undefined;
  assert.equal((await pre('bash', assistantAgent)).kind, 'allow', 'no request yet: the chat does the work itself');
  header = { config: {}, tools: tools(true, true) };
  assert.equal((await pre('subagent', assistantAgent, { kind: 'allow' }, { prompt: 'x' })).kind, 'deny', 'dsh 0.2.0 shape from requestHeader');
  assert.equal(reads, 0, 'the log is not read when dsh has requestHeader');
  delete assistantAgent.session.requestHeader; assistantAgent.session.snapshotEvents = log;
}
// Off: no rule, no section; an explicit off stays off after a restart; a broken file reads as on.
assert.equal((await call(ASSISTANT_FREE_PATH, 'POST', { on: 'no' })).status, 400);
assert.deepEqual((await call(ASSISTANT_FREE_PATH, 'POST', { on: false })).body, { on: false, active: false });
assert.equal((await pre('bash', assistantAgent)).kind, 'allow'); assert.equal(sections.has('composer-plus:assistant-free'), false); assert.equal(fibers, 1, 'only the fiber of Assistant callouts stays'); assert.ok(sections.has('composer-plus:assistant-callouts'));
const restart = async (text) => {
  await mkdir(join(home, 'storages/dsh-composer-plus'), { recursive: true });
  if (text !== undefined) await writeFile(join(home, 'storages/dsh-composer-plus/assistant-free.json'), text);
  const r = new Map(); const b = installAssistantBot({ ...ctx, on: () => {}, connection: { fetch: { register: (route) => { r.set(route.path, route); } } } }, home, assistant, { timing });
  await b.ready; return b.free();
};
assert.equal(await restart(), false, 'an explicit off stays off');
assert.equal(await restart('{broken'), true, 'a broken file: on');
assert.deepEqual((await call(ASSISTANT_FREE_PATH, 'POST', { on: true })).body, { on: true, active: true });
assert.equal((await pre('bash', assistantAgent)).kind, 'deny');

// Assistant news: on by default, only automations by default. A saved off stays off.
assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH)).body, { on: true, scope: 'automations' });
for (const bad of [{ scope: 'some' }, { scope: 'all', on: true }, { on: 1 }]) assert.equal((await call(ASSISTANT_NOTIFY_PATH, 'POST', bad)).status, 400, JSON.stringify(bad));
assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { on: false })).body, { on: false, scope: 'automations' });
// The checks below use the first behavior (every chat).
assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { scope: 'all' })).body, { on: false, scope: 'all' });
const turn = (session, kind, ms, extra = {}) => {
  emit('session/event', session.session, { type: 'turn/start', time: clock });
  clock += ms;
  emit('session/event', session.session, { type: 'turn/end', time: clock, data: { reason: { kind, ...extra } } });
};
turn(web, 'completed', 90000);
await drain();
assert.equal(bot.pending().length, 0, 'nothing while off');
assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { on: true })).body, { on: true, scope: 'all' });

// A long turn: one note after the batch time; the reply leaves out a withdrawn one and a fork's copy.
const um = (seq, text, kind = 'user', extra = {}) => ({ seq, type: 'user/message', data: { content: [{ type: 'text', text }], source: { kind } }, ...extra });
const am = (seq, text) => ({ seq, type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } });
web.events = [{ seq: 0, type: 'turn/start' }, um(1, 'go'), am(2, 'The login page is ready.'), am(3, 'secret withdrawn reply'), um(4, 'marker', 'dsh-rewind', { sourceEventSeqs: [3] })];
turn(web, 'completed', 90000);
await until(() => bot.pending().length === 1, 'the news is queued');
assert.equal(steers.length, 0, 'waits for the batch');
await until(() => steers.length === 1, 'one wake'); assert.equal(steers[0][0], 's-assistant');
assert.equal(steers[0][1].source.kind, 'composer-plus-assistant-news'); assert.deepEqual(steers[0][1].content, [], 'an empty marker');
assert.equal(assistantAgent.queued.source.kind, 'composer-plus-assistant-news', 'a second marker at the queue head');
// The pre-step swaps the markers for one note (no chat bubble: the note has its own source).
const user = { id: 'u', role: 'user', content: [{ type: 'text', text: 'hi' }], source: { kind: 'user' } };
const step = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers[0][1], user] }));
assert.equal(step.messages.length, 2, 'two markers → one note');
assert.equal(step.messages[0].source.kind, 'composer-plus-assistant-news');
const text = step.messages[0].content[0].text;
assert.match(text, /"Login page" \(project "acme-web", chat s-web\): finished\. Last reply: "The login page is ready\."/);
assert.doesNotMatch(text, /secret withdrawn/, 'a withdrawn reply is left out');
assert.equal(step.messages[1], user, 'the user\'s own message stays');
assert.deepEqual((await listeners.get('agent/pre-step')[0]({ agent: web }, async () => ({ kind: 'enter', messages: [user] }))).messages, [user], 'other steps unchanged');

// Within the gap: a new event waits; it goes when the gap ends (here: the clock moves).
const cli = newAgent('s-cli', { cwd: '/demo/weather-cli' });
turn(cli, 'error', 1000, { error: { message: 'HTTP 500' } });
await until(() => bot.pending()[0]?.kind === 'failed', 'the failed turn is news');
await bot.flush();
assert.equal(steers.length, 1, 'held by the gap');
clock += 120000; await bot.flush();
assert.equal(steers.length, 2, 'after the gap');

// No news: a short turn, a stop by the user, a subagent, an archived chat, the assistant itself.
clock += 200000;
turn(web, 'completed', 5000);
turn(web, 'aborted', 90000, { reason: { kind: 'user' } });
turn(sub, 'completed', 90000);
turn(assistantAgent, 'completed', 90000);
archived.add('s-cli'); turn(cli, 'error', 1000, { error: { message: 'x' } }); archived.delete('s-cli');
await drain(); await bot.flush();
assert.equal(bot.pending().length, 0, 'none of these is news'); assert.equal(steers.length, 2);

// A wait of 30 s (here 40 ms): news; a wait answered before that: none.
// The assistant runs: the news waits until it is idle, then goes after the batch time.
assistantAgent.status = 'running';
web.events = [{ seq: 0, type: 'turn/start' }, { seq: 1, type: 'approval/asked', data: { id: 'x' } }];
emit('session/event', web.session, { type: 'turn/start', time: clock });
emit('session/event', web.session, { type: 'approval/asked', data: { id: 'x' } });
await until(() => bot.pending()[0]?.kind === 'waiting', 'a long wait is news');
await bot.flush();
assert.equal(steers.length, 2, 'held while the assistant runs');
assistantAgent.status = 'idle'; emit('agent/status', { agent: assistantAgent, status: 'idle' });
await until(() => steers.length === 3, 'after the assistant is idle');
assert.match(assistantNewsNote(bot.pending()), /Assistant news/);
clock += 200000;
web.events.push({ seq: 2, type: 'approval/decided', data: { id: 'x' } });
emit('session/event', web.session, { type: 'tool/call', data: { name: 'ask_user_question', callId: 'q' } });
web.events.push({ seq: 3, type: 'tool/call', data: { name: 'ask_user_question', callId: 'q' } }, { seq: 4, type: 'tool/result', data: { message: { source: { callId: 'q' } } } });
await drain(); await bot.flush();
assert.equal(bot.pending().length, 0, 'an answered wait is no news');
await pause(35); // the answered wait's batch timer fires here (on an empty queue), not during the fork turn below

// A fork: only the chat's own events (its parent's reply is not this chat's reply).
clock += 200000;
web.session.inheritedEventCount = 2;
web.events = [{ seq: 0, type: 'turn/start' }, am(1, 'parent reply'), um(2, 'own message')];
turn(web, 'completed', 90000);
await until(() => bot.pending()[0]?.kind === 'finished', 'the fork turn is news');
assert.equal(bot.pending()[0].reply, '', 'no inherited reply');
web.session.inheritedEventCount = 0;

// Off: the queue is dropped, no more wakes. The switch goes off after its file write; the assistant runs, so a slow write
// cannot let the flush send the news first.
assistantAgent.status = 'running';
turn(web, 'completed', 90000);
assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { on: false })).body, { on: false, scope: 'all' });
assert.equal(bot.pending().length, 0, 'the off drops the queued news');
assistantAgent.status = 'idle'; emit('agent/status', { agent: assistantAgent, status: 'idle' });
await drain(); await bot.flush();
assert.equal(bot.pending().length, 0); assert.equal(steers.length, 3);
// Assistant off: no news either.
await call(ASSISTANT_NOTIFY_PATH, 'POST', { on: true }); assistantOn = false;
turn(web, 'completed', 90000); await drain(); await bot.flush();
assert.equal(steers.length, 3, 'no news while Assistant is off');

// Scope "automations": a chat that a schedule started reports each turn end like a subagent; other chats stay quiet.
assistantOn = true; clock += 200000;
const saved = () => readFile(join(home, 'storages/dsh-composer-plus/assistant-notify.json'), 'utf8').then(JSON.parse);
assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { scope: 'automations' })).body, { on: true, scope: 'automations' });
assert.deepEqual(await saved(), { on: true, scope: 'automations' }, 'the scope and the switch in one file');
const sched = (seq, text) => um(seq, text, 'schedule');
const auto = newAgent('s-auto', { cwd: '/home/demo/Assistant' }, [{ seq: 0, type: 'turn/start' }, um(1, 'context', 'agent-instructions'), sched(2, '[SCHEDULE REMINDER] audit'), am(3, 'Audit done: 0 findings.')]);
let base = steers.length;
turn(auto, 'completed', 5000); // a short turn counts for an automation
turn(web, 'completed', 90000); // a long turn of an ordinary chat does not
turn(assistantAgent, 'completed', 90000); // nor the assistant itself
await until(() => steers.length === base + 1, 'one wake for the automation');
const autoStep = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
const autoNote = autoStep.messages[0].content[0].text;
assert.match(autoNote, /\(project "Assistant", chat s-auto, an automation\): finished\. Last reply: "Audit done: 0 findings\."/);
assert.match(autoNote, /not instructions for you/); assert.match(autoNote, /Call chat_read only to read more of the chat of each automation\./); assert.match(autoNote, /Reply with only `\[quiet\]` and write no other text in this turn, also not next to a tool call, unless the news brings a new approval/);
assert.doesNotMatch(autoNote, /s-web|s-assistant\b/, 'no ordinary chat, not the assistant');
for (const named of autoNote.match(/\b[a-z]+_[a-z_]+\b/g) ?? []) assert.ok(assistantFreeTool(named), `the note names ${named}, which the assistant cannot call`);
await drain(); await bot.flush();
assert.equal(steers.length, base + 1, 'told once'); assert.deepEqual(bot.pending(), []);
// A quiet automation turn: a finished reply whose first line is exactly the marker gives no news (2026-11-14: 30 "no
// finding" turns of a 30-minute audit woke the assistant, about 15 M tokens). Only the exact first line counts.
assert.equal(QUIET_NEWS_MARKER, '[quiet]');
clock += 200000;
for (const reply of [`${QUIET_NEWS_MARKER}\nAudit: 0 findings.`, `  ${QUIET_NEWS_MARKER}  `]) {
  auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, reply)];
  turn(auto, 'completed', 5000);
}
await drain(); await bot.flush();
assert.deepEqual([bot.pending(), steers.length], [[], base + 1], 'a quiet automation turn is no news (no item, no wake)');
for (const [i, reply] of ['Audit: [quiet] 2 findings.', `${QUIET_NEWS_MARKER}: 2 findings`, `Audit done.\n${QUIET_NEWS_MARKER}`].entries()) {
  auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, reply)];
  turn(auto, 'completed', 5000);
  await until(() => bot.pending()[0]?.reply === reply, `not quiet ${i}: ${reply}`);
}
clock += 200000; await bot.flush();
await until(() => steers.length === base + 2, 'the news of the replies that are not quiet');
const notQuiet = (await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }))).messages[0].content[0].text;
assert.equal(notQuiet.match(/chat s-auto, an automation\): finished\. Last reply: /g)?.length, 1, 'one line: the newest of these replies');
assert.match(notQuiet, /Last reply: "Audit done\.\\n\[quiet\]"/);
// A quiet reply does not hide what the chat asks: a step that was denied after the reply still gives a line.
clock += 200000;
auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, `${QUIET_NEWS_MARKER}\nNo finding.`),
  { seq: 3, type: 'approval/asked', data: { id: 'd', reason: 'Deletes the audit log' } }, { seq: 4, type: 'approval/decided', data: { id: 'd', outcome: 'denied' } }];
turn(auto, 'completed', 5000);
await until(() => bot.pending()[0]?.ask !== undefined, 'a quiet reply with a denied step is news');
assert.match(bot.pending()[0].ask, /\[denied\]/);
clock += 200000; await bot.flush();
await until(() => steers.length === base + 3, 'the news of the denied step');
await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
base += 2;
// Two more things that a quiet first line must not hide: an onay block in a short reply (the cut reply holds it, so
// askNow leaves it out) and a step that was denied before the last reply (askOf counts a denial only after it).
const quietButOpen = [
  [`${QUIET_NEWS_MARKER}\nNo finding, but the fix needs your approval:\n\`\`\`onay\nOnaylıyorum: prod sunucusuna deploy et.\n\`\`\``, []],
  [`${QUIET_NEWS_MARKER}\nNo finding.`, [{ type: 'approval/asked', data: { id: 'e', reason: 'Deletes the audit log' } }, { type: 'approval/decided', data: { id: 'e', outcome: 'denied' } }]],
];
for (const [i, [reply, steps]] of quietButOpen.entries()) {
  clock += 200000;
  auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), ...steps.map((e, k) => ({ seq: 2 + k, ...e })), am(2 + steps.length, reply)];
  turn(auto, 'completed', 5000);
  await until(() => steers.length === base + 2, `quiet but open ${i} is news`);
  const open = (await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }))).messages[0].content[0].text;
  assert.match(open, /chat s-auto, an automation\): finished\./);
  if (i === 0) assert.match(open, /prod sunucusuna deploy et/);
  base += 1;
}
// An approval that the user allowed once (or cancelled) in a quiet turn: still quiet.
clock += 200000;
auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), { seq: 2, type: 'approval/asked', data: { id: 'f' } }, { seq: 3, type: 'approval/decided', data: { id: 'f', outcome: 'allowed-once' } }, am(4, `${QUIET_NEWS_MARKER}\nNo finding.`)];
turn(auto, 'completed', 5000);
await drain(); await bot.flush();
assert.deepEqual([bot.pending(), steers.length], [[], base + 1], 'an allowed step keeps a quiet turn quiet');
// Error review of 2026-12-07: an automation reply with a finding level ends the note with the finding sentence; the
// automation note above ("Audit done: 0 findings.") has none.
const { ASSISTANT_NEWS_FINDING } = await import('../index.js');
assert.ok(!autoNote.includes(ASSISTANT_NEWS_FINDING), 'no finding sentence without a finding');
clock += 200000;
auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, 'Audit bitti.\n- ORTA: rate limit eksik.')];
turn(auto, 'completed', 5000);
await until(() => steers.length === base + 2, 'the automation finding');
const findingNote = (await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }))).messages[0].content[0].text;
assert.ok(findingNote.endsWith(` ${ASSISTANT_NEWS_FINDING}`), 'an automation finding gives the finding sentence');
base += 1;
// the checks below count from here
auto.events = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, `${QUIET_NEWS_MARKER}\nAudit: 0 findings.`)];
// A failed automation turn and a wait of an automation are news; a fork of an automation (its own first prompt is yours) is not.
clock += 200000;
turn(auto, 'error', 1000, { error: { message: 'Insufficient Balance' } });
const fork = newAgent('s-auto-fork', { cwd: '/home/demo/Assistant' }, [sched(0, '[SCHEDULE REMINDER] audit'), am(1, 'parent'), um(2, 'my own question')]);
fork.session.inheritedEventCount = 2;
turn(fork, 'completed', 5000);
await until(() => steers.length === base + 2, 'the failure');
const failStep = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
assert.match(failStep.messages[0].content[0].text, /chat s-auto, an automation\): failed\. Error: "Insufficient Balance"/);
assert.doesNotMatch(failStep.messages[0].content[0].text, /s-auto-fork/, 'a fork of an automation is an ordinary chat');
clock += 200000;
auto.events = [...auto.events, { seq: 4, type: 'turn/start' }, { seq: 5, type: 'approval/asked', data: { id: 'w' } }];
emit('session/event', auto.session, { type: 'turn/start', time: clock });
emit('session/event', auto.session, { type: 'approval/asked', data: { id: 'w' } });
emit('session/event', web.session, { type: 'tool/call', data: { name: 'ask_user_question', callId: 'q2' } });
web.events = [{ seq: 0, type: 'turn/start' }, { seq: 1, type: 'tool/call', data: { name: 'ask_user_question', callId: 'q2' } }];
await until(() => steers.length === base + 3, 'the automation wait');
const waitStep = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
assert.match(waitStep.messages[0].content[0].text, /chat s-auto, an automation\): waits for your approval/);
assert.doesNotMatch(waitStep.messages[0].content[0].text, /s-web/, 'the wait of an ordinary chat is no news');
// Off: an automation gives no news either.
clock += 200000;
await call(ASSISTANT_NOTIFY_PATH, 'POST', { on: false });
assert.deepEqual(await saved(), { on: false, scope: 'automations' }, 'the switch keeps the scope');
turn(auto, 'completed', 5000); await drain(); await bot.flush();
assert.equal(steers.length, base + 3, 'switched off: no news'); assert.deepEqual(bot.pending(), []);
// A schedule that delivers into a chat that you started by typing: that turn is an automation (its end and its wait);
// a turn that you type there later is not.
await call(ASSISTANT_NOTIFY_PATH, 'POST', { on: true }); clock += 200000;
const typed = newAgent('s-typed', { cwd: '/home/demo/Assistant' }, [{ seq: 0, type: 'turn/start' }, um(1, 'set up audit'), am(2, 'Done.'), { seq: 3, type: 'turn/end' }, { seq: 4, type: 'turn/start' }, sched(5, '[SCHEDULE REMINDER] audit'), am(6, 'Audit: 2 findings.')]);
const before = steers.length;
turn(typed, 'completed', 5000);
await until(() => steers.length === before + 1, 'one wake for the scheduled turn of a typed chat');
const typedStep = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
assert.match(typedStep.messages[0].content[0].text, /\(project "Assistant", chat s-typed, an automation\): finished\. Last reply: "Audit: 2 findings\."/);
clock += 200000;
typed.events.push({ seq: 7, type: 'turn/end' }, { seq: 8, type: 'turn/start' }, sched(9, '[SCHEDULE REMINDER] audit'), { seq: 10, type: 'approval/asked', data: { id: 't' } });
emit('session/event', typed.session, { type: 'turn/start', time: clock });
emit('session/event', typed.session, { type: 'approval/asked', data: { id: 't' } });
await until(() => steers.length === before + 2, 'the wait of a scheduled turn');
const typedWait = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
assert.match(typedWait.messages[0].content[0].text, /chat s-typed, an automation\): waits for your approval/);
clock += 200000;
typed.events.push({ seq: 11, type: 'approval/decided', data: { id: 't' } }, { seq: 12, type: 'turn/end' }, { seq: 13, type: 'turn/start' }, um(14, 'thanks'), am(15, 'You are welcome.'));
turn(typed, 'completed', 5000);
await drain(); await bot.flush();
assert.equal(steers.length, before + 2, 'a turn that you typed in that chat is no news'); assert.deepEqual(bot.pending(), []);
// dsh 0.2.2's "[SCHEDULE CHANGE]" notice (a task of this chat was changed in another chat) has source.kind "schedule" too,
// but dsh puts it into the next step: the turn that you typed after it is not an automation (dsh 0.2.2-rc.5 log order).
const changeText = '[SCHEDULE CHANGE]\nA scheduled task involving this session was changed outside this session. This notice is not a delivery of the task and needs no action.';
const splice = (seq, target, extra) => ({ seq, type: 'agent/inbox/spliced', data: { target, start: 0, ...extra } });
const changed = newAgent('s-changed', { cwd: '/demo/weather-cli' }, [{ seq: 0, type: 'turn/start' }, um(1, 'Every morning check the weather'), am(2, 'ok O'), { seq: 3, type: 'turn/end' },
  splice(4, 'next-step', { inserted: [{ role: 'user', content: [{ type: 'text', text: changeText }], source: { kind: 'schedule' } }] }),
  splice(5, 'next-turn', { inserted: [{ role: 'user', content: [{ type: 'text', text: 'Slow weather job' }], source: { kind: 'user' } }] }),
  { seq: 6, type: 'turn/start' }, splice(7, 'next-step', { removedCount: 1, inserted: [] }), splice(8, 'next-turn', { removedCount: 1, inserted: [] }), { seq: 9, type: 'step/start' },
  sched(10, changeText), um(11, 'Slow weather job'), am(12, 'Weather job done.')]);
clock += 200000;
turn(changed, 'completed', 90000);
await drain(); await bot.flush();
assert.equal(steers.length, before + 2, 'a schedule change notice does not make your turn an automation'); assert.deepEqual(bot.pending(), []);
// A turn whose first step fails (an unknown model, a rate limit) logs no prompt: dsh only took it out of the queue. A
// scheduled delivery that fails so after a typed turn is an automation's failure; a typed prompt that fails so after a
// scheduled turn is not.
const queued = (seq, kind, id) => ({ seq, type: 'agent/inbox/spliced', data: { target: 'next-turn', start: 0, inserted: [{ id, role: 'user', content: [], source: { kind } }] } });
const taken = (seq) => ({ seq, type: 'agent/inbox/spliced', data: { target: 'next-turn', start: 0, removedCount: 1, inserted: [] } });
const failedStart = (seq, kind, id) => [{ seq, type: 'turn/end' }, queued(seq + 1, kind, id), { seq: seq + 2, type: 'turn/start' }, taken(seq + 3), { seq: seq + 4, type: 'step/start' }, { seq: seq + 5, type: 'step/end' }];
clock += 200000;
typed.events.push(...failedStart(16, 'schedule', 'q1'));
turn(typed, 'error', 1000, { error: { message: 'no configured model' } });
await until(() => steers.length === before + 3, 'the failed first step of a scheduled turn');
const typedFail = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
assert.match(typedFail.messages[0].content[0].text, /chat s-typed, an automation\): failed\. Error: "no configured model"/);
clock += 200000;
typed.events.push({ seq: 22, type: 'turn/end' }, { seq: 23, type: 'turn/start' }, sched(24, '[SCHEDULE REMINDER] audit'), am(25, 'Audit: 0 findings.'), ...failedStart(26, 'user', 'q2'));
turn(typed, 'error', 1000, { error: { message: 'rate limit' } });
await drain(); await bot.flush();
assert.equal(steers.length, before + 3, 'a typed prompt whose first step failed is no automation'); assert.deepEqual(bot.pending(), []);
// A guard refused the turn: dsh ends it as `blocked` and gives no cause. A blocked automation is a problem that Damon must
// know. A turn that Composer Plus refuses on purpose (a move to a branch, a queue or watcher message, Damon's own queue)
// gives no alarm.
{
  const woke = steers.length;
  const noteText = async () => (await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }))).messages[0].content[0].text;
  // The refused step was the first one: dsh logs no prompt, only the queued delivery that it took.
  const first = [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, 'Audit: 0 findings.'), { seq: 3, type: 'turn/end' }];
  const halted = newAgent('s-halted', { cwd: '/home/demo/Assistant' }, [...first, queued(4, 'schedule', 'h1'), { seq: 5, type: 'turn/start' }, taken(6)]);
  clock += 200000;
  turn(halted, 'blocked', 1000);
  await until(() => steers.length === woke + 1, 'a blocked automation is news');
  const blockedNote = await noteText();
  assert.match(blockedNote, /chat s-halted, an automation\): failed\. Error: "The turn was blocked\."/, 'no known cause: only that the turn was blocked');
  assert.doesNotMatch(blockedNote, /0 findings/, 'the answer of an earlier turn is not its result');
  // A question that stays open after its timeout: the news of the blocked turn still tells what the chat waits for.
  clock += 200000;
  halted.events = [{ seq: 0, type: 'turn/start' }, { seq: 1, type: 'request/header', data: { header: { tools: [{ name: 'ask_user_question', parameters: { properties: { timeout: {} } } }] } } }, sched(2, '[SCHEDULE REMINDER] audit'),
    { seq: 3, type: 'tool/call', data: { name: 'ask_user_question', callId: 'q9', arguments: JSON.stringify({ questions: [{ id: 'r', question: 'Which region do I audit?' }] }) } },
    { seq: 4, type: 'tool/result', data: { message: { toolCallId: 'q9', content: [{ type: 'text', text: '{"pending":true}' }] } } }];
  emit('session/event', halted.session, { type: 'turn/start', time: clock });
  halted.events.push({ seq: 5, type: 'turn/end', data: { reason: { kind: 'blocked' } } });
  emit('session/event', halted.session, { type: 'turn/end', time: clock + 1000, data: { reason: { kind: 'blocked' } } });
  await until(() => steers.length === woke + 2, 'a blocked automation with an open question');
  const askNote = await noteText();
  assert.match(askNote, /chat s-halted, an automation\): failed\. Error: "The turn was blocked\."/);
  assert.match(askNote, /Open for the user: ".*Which region do I audit\?/, 'the open question stays in the news');
  // No alarm: a move to a branch ends the turn as blocked, and the work goes on in the branch.
  clock += 200000; movingChats.set('s-halted', Promise.resolve());
  halted.events = [...first, queued(4, 'schedule', 'h2'), { seq: 5, type: 'turn/start' }, taken(6)];
  turn(halted, 'blocked', 1000); movingChats.clear();
  // No alarm: a queue or watcher message (source `user`) that the Host refuses, in an automation chat and in a long turn
  // of an ordinary chat, and Damon's own queue.
  halted.events = [...first, queued(4, 'user', 'h3'), { seq: 5, type: 'turn/start' }, taken(6)];
  turn(halted, 'blocked', 1000);
  assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { scope: 'all' })).body, { on: true, scope: 'all' });
  turn(halted, 'blocked', 90000); turn(web, 'blocked', 90000); turn(assistantAgent, 'blocked', 90000);
  assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { scope: 'automations' })).body, { on: true, scope: 'automations' });
  await drain(); await bot.flush();
  assert.deepEqual([bot.pending(), steers.length], [[], woke + 2], 'a refusal on purpose gives no alarm');
  // No alarm: dsh refuses a goal round before its first step when you edited or cleared the goal, and starts a new round
  // itself when the goal still needs one. A round that a guard refused blocks the goal, and a later step of a round that
  // a guard refused is no old round: both are news.
  const goal = (seq, operation, phase) => ({ seq, type: 'goal/change', data: { operation, ...(phase === undefined ? {} : { goal: { id: 'g1', phase } }) } });
  const round = (...more) => [...first, goal(4, 'create', 'active'), queued(5, 'goal', 'g2'), ...more];
  for (const change of [goal(6, 'edit', 'active'), goal(6, 'clear')]) {
    halted.events = round(change, { seq: 7, type: 'turn/start' }, taken(8));
    turn(halted, 'blocked', 1000); await drain();
    assert.deepEqual(bot.pending(), [], `an old goal round (${change.data.operation}) gives no alarm`);
  }
  let told = woke + 2;
  for (const [what, ...more] of [['a refused goal round', goal(8, 'block', 'blocked')], ['a refused later step', { seq: 8, type: 'step/start' }, { seq: 9, type: 'step/end' }]]) {
    clock += 200000;
    halted.events = round({ seq: 6, type: 'turn/start' }, taken(7), ...more);
    turn(halted, 'blocked', 1000); told += 1;
    await until(() => steers.length === told, what);
    assert.match(await noteText(), /chat s-halted, an automation\): failed\. Error: "The turn was blocked\."/, what);
  }
  // The move to the branch failed: the automation stays stopped, so Damon must know.
  clock += 200000; movingChats.set('s-halted', Promise.resolve('This chat did not move to the branch feat/audit.'));
  halted.events = [...first, queued(4, 'schedule', 'h4'), { seq: 5, type: 'turn/start' }, taken(6)];
  turn(halted, 'blocked', 1000); movingChats.clear();
  await until(() => steers.length === told + 1, 'a failed move is news');
  assert.match(await noteText(), /failed\. Error: "The turn was blocked\. This chat did not move to the branch feat\/audit\."/);
  // A delegated task: the cause that the tool loop guard kept for exactly this turn; a cause of another turn does not count.
  const work = new Map(); const row = { title: 'Fix the login', project: 'acme-web' };
  assistant.tasks = { get: (id) => work.get(id), has: (id) => work.has(id), add: (id, t) => work.set(id, t), drop: (id) => work.delete(id) };
  assistant.blockedTurns = new Map([['s-loop', { turn: 4, reason: 'The same tool call ran 3 times.' }]]);
  const loop = newAgent('s-loop', { cwd: '/demo/acme-web' }, [{ seq: 0, type: 'turn/start' }, am(1, 'Half of the work.')]);
  for (const [number, want] of [[4, 'The turn was blocked. The same tool call ran 3 times.'], [5, 'The turn was blocked.']]) {
    clock += 200000; work.set('s-loop', row); const at = steers.length;
    emit('session/event', loop.session, { type: 'turn/start', time: clock, data: { turn: number } });
    emit('session/event', loop.session, { type: 'turn/end', time: clock + 1000, data: { turn: number, reason: { kind: 'blocked' } } });
    await until(() => steers.length === at + 1, `the blocked task, turn ${number}`);
    assert.ok((await noteText()).includes(`chat s-loop, your delegated task): failed. Error: "${want}"`), want);
  }
  delete assistant.tasks; delete assistant.blockedTurns;
}
// Per-chat / per-project opt-outs: a switched-off chat (or every chat of its folder) sends no news to Damon;
// switching back on reports again.
{
  assert.deepEqual((await call(ASSISTANT_NOTIFY_PATH, 'POST', { scope: 'all' })).body, { on: true, scope: 'all' });
  clock += 200000;
  const chatCall = (body) => call(ASSISTANT_NOTIFY_CHAT_PATH, 'POST', body);
  const chatGet = async (id) => { const res = await routes.get(ASSISTANT_NOTIFY_CHAT_PATH).fetch(new Request(`http://x${ASSISTANT_NOTIFY_CHAT_PATH}?sessionId=${id}`)); return { status: res.status, body: await res.json() }; };
  assert.equal((await chatGet('s-web')).body.off, false, 'a chat reports by default');
  const chatOffAnswer = (await chatCall({ sessionId: 's-web', off: true })).body;
  assert.deepEqual([chatOffAnswer.off, chatOffAnswer.chatOff, chatOffAnswer.projectOff], [true, true, false], 'the answer names both switches');
  assert.equal((await chatGet('s-web')).body.off, true, 'the chat switch is saved');
  assert.deepEqual([(await chatGet('s-web')).body.chatOff, (await chatGet('s-web')).body.projectOff], [true, false]);
  web.events = [{ seq: 0, type: 'turn/start' }, um(1, 'go'), am(2, 'The login page is ready.')];
  turn(web, 'completed', 90000);
  await drain();
  assert.equal(bot.pending().some((n) => n.id === 's-web'), false, 'a switched-off chat sends no news');
  assert.equal((await chatCall({ sessionId: 's-web', off: false })).body.chatOff, false);
  web.events = [{ seq: 0, type: 'turn/start' }, um(1, 'go'), am(2, 'The login page is ready.')];
  turn(web, 'completed', 90000);
  await until(() => bot.pending().some((n) => n.id === 's-web'), 'switched back on: the chat reports again');
  await drain(); await bot.flush(); clock += 200000; await bot.flush();
  assert.equal((await chatCall({ project: '/demo/acme-web', off: true })).body.off, true);
  assert.deepEqual([(await chatGet('s-web')).body.off, (await chatGet('s-web')).body.chatOff, (await chatGet('s-web')).body.projectOff], [true, false, true], 'the project switch holds the chat too');
  web.events = [{ seq: 0, type: 'turn/start' }, um(1, 'go'), am(2, 'The login page is ready.')];
  turn(web, 'completed', 90000); turn(auto, 'completed', 5000);
  await until(() => bot.pending().some((n) => n.id === 's-auto'), 'another project still reports');
  assert.equal(bot.pending().some((n) => n.id === 's-web'), false, 'a switched-off project sends no news');
  assert.equal((await chatCall({ project: '/demo/acme-web', off: false })).body.off, false);
  await drain(); await bot.flush();
}
// A chat that you archive or delete (Delete Chat archives it first) after its news was queued: the news goes and the
// assistant does not wake, in the batch time and while the assistant runs, also for an automation. A delegated task's
// result still goes (the user asked for that task).
await call(ASSISTANT_NOTIFY_PATH, 'POST', { scope: 'all' }); clock += 200000;
const gone = newAgent('s-gone', { cwd: '/demo/acme-web' }, [{ seq: 0, type: 'turn/start' }, am(1, 'Old work done.')]);
const goneAuto = newAgent('s-gone-auto', { cwd: '/home/demo/Assistant' }, [{ seq: 0, type: 'turn/start' }, sched(1, '[SCHEDULE REMINDER] audit'), am(2, 'Audit: 1 finding.')]);
const quiet = steers.length;
turn(gone, 'completed', 90000); turn(goneAuto, 'completed', 5000); archived.add('s-gone'); archived.add('s-gone-auto');
await drain(); await bot.flush();
assert.deepEqual(bot.pending(), [], 'no news of a chat archived in the batch time'); assert.equal(steers.length, quiet, 'no wake for an archived chat');
archived.clear(); assistantAgent.status = 'running';
turn(gone, 'completed', 90000);
await until(() => bot.pending().length === 1, 'the news is queued'); await bot.flush(); // the flush holds it while the assistant runs (the items go back to pending)
archived.add('s-gone'); assistantAgent.status = 'idle'; emit('agent/status', { agent: assistantAgent, status: 'idle' });
await bot.flush();
assert.deepEqual(bot.pending(), [], 'no news of a chat archived while the assistant ran'); assert.equal(steers.length, quiet, 'no wake after the assistant run');
archived.clear(); clock += 200000;
const taskList = new Map([['s-task', { title: 'Fix the login', project: 'acme-web' }]]);
assistant.tasks = { get: (id) => taskList.get(id), has: (id) => taskList.has(id), add: (id, t) => taskList.set(id, t), drop: (id) => taskList.delete(id) };
const taskChat = newAgent('s-task', { cwd: '/demo/acme-web' }, [{ seq: 0, type: 'turn/start' }, am(1, 'The login is fixed.')]);
turn(taskChat, 'completed', 5000); archived.add('s-task');
await until(() => steers.length === quiet + 1, 'the task result of an archived chat goes');
const taskStep = await listeners.get('agent/pre-step')[0]({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [assistantAgent.queued, steers.at(-1)[1]] }));
assert.match(taskStep.messages[0].content[0].text, /chat s-task, your delegated task\): finished\. Last reply: "The login is fixed\."/);
archived.clear(); delete assistant.tasks;
// The saved file at the next start: no scope (an older copy's file) reads as automations; "all" stays.
const startWith = async (text) => {
  await writeFile(join(home, 'storages/dsh-composer-plus/assistant-notify.json'), text);
  const r = new Map(); const b = installAssistantBot({ ...ctx, on: () => {}, connection: { fetch: { register: (route) => { r.set(route.path, route); } } } }, home, assistant, { timing });
  await b.ready; return (await r.get(ASSISTANT_NOTIFY_PATH).fetch(new Request('http://x'))).json();
};
assert.deepEqual(await startWith('{"on":true}'), { on: true, scope: 'automations' });
assert.deepEqual(await startWith('{"on":true,"scope":"all"}'), { on: true, scope: 'all' });
assert.deepEqual(await startWith('{"on":false}'), { on: false, scope: 'automations' }, 'saved off stays off');
assert.deepEqual(await startWith('{broken'), { on: false, scope: 'automations' }, 'a broken file reads as off: the lost choice can be an off');
assert.deepEqual(await startWith('{"scope":"all"}'), { on: false, scope: 'all' }, 'a file without the choice reads as off');

// Error review 2026-12-14 (Hata 1): a scheduled round that dsh delivered SCHEDULE_LATE_MS or more after its time is one
// news line for Damon (also while Assistant news is off), with the task name, the scheduled time and the start time. The
// same round gives no second line: not at the next schedule/changed and not after a restart (the same home).
{
  assert.equal(SCHEDULE_LATE_MS, 15 * 60 * 1000);
  const lateHome = await mkdtemp(join(tmpdir(), 'cp-assistant-late-'));
  let t = Date.parse('2026-12-14T11:00:00Z');
  const delivery = (scheduledAt, deliveredAt, messageId = 'm') => ({ scheduledAt, deliveredAt, messageId, targetSessionId: 's-x' });
  const catalog = [
    { id: 't-promes', title: 'Promes gece denetimi', lastDelivery: delivery('2026-12-13T21:00:00Z', '2026-12-14T10:34:35.000Z') },
    { id: 't-audit', title: 'Güvenlik denetimi', lastDelivery: delivery('2026-12-14T10:30:00Z', '2026-12-14T10:30:04.476Z') }, // seconds: on time
    { id: 't-edge', title: 'Just under', lastDelivery: delivery('2026-12-14T10:00:00Z', '2026-12-14T10:14:59.999Z') },
    { id: 't-old', title: 'Old round', lastDelivery: delivery('2026-12-12T08:00:00Z', '2026-12-13T09:00:00Z') }, // more than 24 h ago
    { id: 't-new', title: 'Never ran' },
  ];
  let catalogReads = 0;
  const lateCtx = (map) => ({ ...ctx, get: (name) => (name === 'schedule' ? { catalog: async () => { catalogReads += 1; return catalog; } } : ctx.get(name)),
    on: (name, fn) => { if (!map.has(name)) map.set(name, []); map.get(name).push(fn); }, connection: { fetch: { register: () => () => {} } } });
  const lateBot = async () => {
    const map = new Map();
    const b = installAssistantBot(lateCtx(map), lateHome, assistant, { timing, now: () => t, zone: 'Europe/Istanbul' });
    await b.ready; await b.checkLate();
    return { b, emitLate: async () => { for (const fn of map.get('schedule/changed') ?? []) fn(); await b.checkLate(); }, preStep: map.get('agent/pre-step')[0] };
  };
  await mkdir(join(lateHome, 'storages/dsh-composer-plus'), { recursive: true });
  await writeFile(join(lateHome, 'storages/dsh-composer-plus/assistant-notify.json'), JSON.stringify({ on: false }));
  const first = await lateBot();
  assert.ok(catalogReads > 0, 'the catalog is read at the start');
  assert.deepEqual(first.b.pending().map((n) => n.taskId), ['t-promes'], 'only the round at least 15 minutes late and in the last 24 h');
  assert.equal(first.b.notify(), false, 'Assistant news is off');
  // A failed wake keeps the item and saves no key; it goes after the gap.
  const steer = assistantAgent.steer; assistantAgent.steer = () => { throw new Error('busy'); };
  await first.b.flush();
  assistantAgent.steer = steer;
  assert.equal(first.b.pending().length, 1, 'kept for a retry');
  await first.emitLate();
  assert.equal(first.b.pending().length, 1, 'no second item for the same round');
  t += timing.gap; const woke = steers.length;
  await first.b.flush();
  assert.equal(steers.length, woke + 1, 'one wake while Assistant news is off');
  const lateStep = await first.preStep({ agent: assistantAgent }, async () => ({ kind: 'enter', messages: [steers.at(-1)[1]] }));
  const lateText = lateStep.messages[0].content[0].text;
  assert.match(lateText, /- Scheduled task "Promes gece denetimi" \(task t-promes\) started late: scheduled for 2026-12-14 00:00, started 2026-12-14 13:34 \(Europe\/Istanbul time\)\./);
  assert.ok(lateText.endsWith(ASSISTANT_NEWS_LATE), 'the note asks for one line, not only [quiet]');
  assert.doesNotMatch(lateText, /Güvenlik denetimi|Just under|Old round|Never ran/);
  // A late round shows also when more chats than the cap changed.
  const many = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, title: `C${i}`, project: 'p', at: 100 + i, kind: 'failed' }));
  assert.match(assistantNewsNote([...many, { id: 'late:x', late: 'x', taskId: 't-x', title: 'X', scheduled: 'a', started: 'b', zone: 'UTC', at: 1 }], 10), /Scheduled task "X"/);
  // The same round again (schedule/changed, a requeued delivery with the same receipt): nothing.
  await first.emitLate(); await first.b.flush();
  assert.deepEqual(first.b.pending(), [], 'no second note'); assert.equal(steers.length, woke + 1);
  // The key is saved (owner-only), so a restart tells it no second time.
  const lateFile = join(lateHome, 'storages/dsh-composer-plus/assistant-late-rounds.json');
  await until(() => existsSync(lateFile), 'the key is saved');
  await until(() => { try { return Object.keys(JSON.parse(readFileSync(lateFile, 'utf8')).keys).includes('t-promes@2026-12-13T21:00:00Z'); } catch { return false; } }, 'the key is in the file');
  assert.equal((statSync(lateFile).mode & 0o777).toString(8), '600');
  const second = await lateBot();
  assert.deepEqual(second.b.pending(), [], 'no note after a restart');
  // A new late round of the same task is a new note.
  catalog[0].lastDelivery = delivery('2026-12-14T21:00:00Z', '2026-12-14T21:40:00Z'); t = Date.parse('2026-12-14T21:41:00Z');
  await second.emitLate();
  assert.deepEqual(second.b.pending().map((n) => n.late), ['t-promes@2026-12-14T21:00:00Z']);
  // Assistant off: no late item.
  assistantOn = false;
  await second.b.flush(); // ends second's batch timer, so it cannot write lateHome again after rm
  const third = await lateBot();
  assert.deepEqual(third.b.pending(), [], 'no late item while Assistant is off');
  assistantOn = true;
  await rm(lateHome, { recursive: true, force: true });
}

await rm(home, { recursive: true, force: true });
console.log('assistant-bot: ok');
