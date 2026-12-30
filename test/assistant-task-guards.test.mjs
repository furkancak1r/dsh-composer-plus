// Error review of 2026-11-30: the guards of the chats that the assistant (Damon) started or gave a task to, and of its
// task texts, through the real Host (apply) with a fake dsh. Each item prints its own line, so a red run shows which item
// fails.
// 1. In a delegated turn, memory_remember and memory_forget are refused with a fixed text (memory_recall stays), and the
//    chat's memory section has no line that asks for memory_remember. The assistant chat and other chats keep both.
// 2. After an Auto review denial of an edit or write in a delegated turn, a later edit or write of the same file in that
//    turn is refused (a Composer Plus refusal, not an Auto review denial). Another file, a denial of another tool, a new
//    turn and other chats pass.
// 3. chat_send and chat_new append the fixed task lines once; the 8500-character limit holds, with a clear count.
// 4. The after_review merge line asks for the branch's CI run before the merge, and the docs quote the whole line.
// 7. A delegated turn runs no script from ~/Library/Caches, /tmp or /private/tmp. Repo scripts, npm test, cat, ls and
//    other chats pass.
// 9. todo_list_add refuses an option label with a stop word.
// 10. The after_review merge line asks for the plan commit before the merge and for no commit on the branch after it.
// 11. The real approval sentences of 2026-11-30 (table).
// 12. (Error review of 2026-12-02.) One file change call per step in a delegated turn and its subagents.
// 13. The assistant's subagent and subagent_fork prompts must have the task lines and the vault line.
// 14. (Error review of 2026-12-01.) The file lock also covers the subagents of a delegated chat and of the assistant chat,
//     for the whole tree (the parent, the siblings); the memory and script refusals cover only the subagents of a
//     delegated chat. Only the root's next prompt (typed by the user, or the assistant's chat_send) opens the lock, not a
//     message of another agent (separate review P3-4).
import assert from 'node:assert/strict';
import { assertFast, assertFastAsync } from './perf.mjs';
import './temp-home.mjs'; // before index.js: apply() must not get the real DSH_HOME
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import * as host from '../index.js';

const checks = [];
const check = async (name, fn) => {
  try { await fn(); checks.push([name, 'ok']); } catch (error) { checks.push([name, `FAIL: ${String(error?.message ?? error).split('\n')[0]}`]); }
};

const store = join(process.env.DSH_HOME, 'storages', 'dsh-composer-plus');
mkdirSync(store, { recursive: true });
writeFileSync(join(store, 'assistant.json'), JSON.stringify({ sessionId: 's-damon' }));
writeFileSync(join(store, 'memory.json'), JSON.stringify({ on: true }));
// The delegated chat's folder: a real folder, because the file guard compares real paths too.
const repo = mkdtempSync(join(tmpdir(), 'cp-task-guards-'));
process.on('exit', () => rmSync(repo, { recursive: true, force: true }));
writeFileSync(join(repo, 'a.txt'), 'a'); writeFileSync(join(repo, 'b.txt'), 'b');

const workdirs = new Map(); // chat id → its working directory (dsh's workingDirectory), when it moved
const handlers = new Map(); const agents = new Map(); const tools = new Map(); const sections = new Map(); const prompts = []; const disposers = [];
const newAgent = (id, header) => {
  const registered = new Map(); const events = [];
  const agent = { id, status: 'idle', events, registered, session: { id, header, inheritedEventCount: 0, snapshotEvents: () => events },
    ctx: { tools: { register: (t) => { registered.set(t.name, t); return () => registered.delete(t.name); }, restrict: () => () => {} } } };
  agents.set(id, agent);
  return agent;
};
const damon = newAgent('s-damon', { cwd: '/demo/Assistant' }); const web = newAgent('s-web', { cwd: repo }); const other = newAgent('s-other', { cwd: repo });
const workspaces = [{ id: 'w-web', title: 'acme-web', path: repo, sessionIds: ['s-web', 's-other'] }];
let created = 0;
const sub = { tools: { register: (t) => { tools.set(t.name, t); return () => tools.delete(t.name); } }, systemPrompt: { section: (s) => { sections.set(s.name, s); } },
  skills: { registerProvider: () => {} }, on: () => {}, effect: () => {} };
host.apply({ on: (name, f) => { handlers.set(name, [...(handlers.get(name) ?? []), f]); }, subprocess: {},
  sessionQuery: { observeSession: async (id) => ({ header: agents.get(id).session.header, events: agents.get(id).events, inheritedEventCount: 0, [Symbol.dispose]() {} }) },
  sessionController: { prompt: async (request) => { prompts.push(request); }, create: async () => { created += 1; const id = `s-new-${created}`; newAgent(id, { cwd: repo }); return { sessionId: id }; } },
  get: (name) => (name === 'agents' ? { get: (id) => agents.get(id), list: () => [...agents.values()] } : name === 'workspaceRegistry' ? { list: () => workspaces, archivedSessionIds: [] }
    : name === 'workingDirectory' ? { get: (session) => workdirs.get(session?.id) } : undefined),
  connection: { fetch: { register: () => {} } },
  effect: (f) => { disposers.push(f()); },
  inject: (deps, setup) => { if (deps.every((d) => d in sub)) setup(sub); return { dispose() {} }; } });
for (let i = 0; !(damon.registered.has('chat_send') && damon.registered.has('todo_list_add') && tools.has('memory_remember')); i++) {
  assert.ok(i < 300, 'the assistant tools, the to-do tools and the memory tools'); await new Promise((r) => setTimeout(r, 10));
}
/** dsh's tools/pre-execute chain of every Host gate; the end of the chain allows. */
const pre = (exec) => {
  const hs = handlers.get('tools/pre-execute') ?? [];
  const run = (i) => (i >= hs.length ? Promise.resolve({ kind: 'allow' }) : Promise.resolve(hs[i](exec, () => run(i + 1))));
  return run(0);
};
const emit = (agent, type, data = {}) => {
  const e = { seq: agent.events.length, type, time: Date.now(), data };
  agent.events.push(e); // dsh adds the event to the log before it calls the observers
  for (const f of handlers.get('session/event') ?? []) f(agent.session, e);
  return e;
};
const turn = (agent, rpcId) => { emit(agent, 'turn/start'); emit(agent, 'user/message', { content: [{ type: 'text', text: 'go' }], source: { kind: 'user', rpcId } }); };
// Error review of 2026-12-03 (09:08 and 17:53): after a refusal, two agents reached the same goal with a read-only command.
const LINES = ['When Auto review refuses a call, stop that step and do not try it in another way, also not with a read-only command for the same goal. Do not write its content to memory, a plan file or another file.',
  "Do not guess. Verify each claim with evidence. If you cannot verify a claim, write 'not verified' and the missing evidence.",
  // Error review of 2026-12-01 (G6a): a test log written to ~/Library/Caches was denied as a forbidden trial.
  'Do not use /tmp for work files. Keep work files in ~/Library/Caches/<task name>, run no script from there, and delete only the files that you created there. Read test output in the terminal: do not write it to a log file.',
  // Error review of 2026-12-02: three edit calls in one step, one denied, two ran (a half-changed test file and index.js).
  'Send at most one write, edit or apply_patch call in one step.',
  // G6b: an agent tried `|| true` on a test gate, another removed vault guard rows.
  "Never weaken a safety gate (a test gate, a vault guard, a permission check) in its code, not even for a moment for a mutant test, unless the user's approval names that temporary change. Prove a test with a test input or a test copy.",
  // G6c: three commits with `git add -A` were denied (15:46 twice, 16:48).
  'Commit only with an explicit file list after `git branch --show-current` shows the task branch. Do not use `git add -A` or `git add .`.',
  // Error review of 2026-12-03: three agents ran a command with live names to test that a script refuses them. Review:
  // the line does not forbid an approved read-only check of a live system.
  "Never run a command against a live company, database, server task or service only to test that a script refuses it. Read the code or run the repository's own offline test for that.",
  // Error review of 2026-12-07: Auto review refused these calls in branch chats and in the assistant's subagents: grep at
  // the vault root (the vault line was only in SUBAGENT_LINES), pkill -f by name, du on a sessions folder, and
  // SELECT ... INTO #temp on a live database.
  'In the assistant folder and in the memory vault, run grep and glob only in a subfolder, never at the folder root; never read a folder named Gizli or Private.',
  'Stop a process only by the pid that you saved when you started it (kill <pid>). Never stop a process by its name or a pattern (pkill, killall).',
  'Never read, list, measure or count files under a sessions folder (~/.dsh/sessions, ~/.codex/sessions, or the .dsh/sessions folder of a test home).',
  'On a live database, run only a plain SELECT: no SELECT ... INTO, no temporary table, no write.',
  // Error review of 2026-12-30: calls with a variable, a loop or $(...) were refused because a guard could not read them;
  // review findings were lost when a chat ended before the corrections; subagent calls did not carry the live limit.
  'Write each shell call as one plain command with literal paths: no variable, no loop, no $(...). Delete a temporary file in its own call.',
  'After the review round of your change, write each finding (number, level, file and line, text) to IMPLEMENTATION_PLAN.md and commit it before the first correction.',
  'Copy each limit of this task about live systems, word for word on its own line, into the text of each subagent.',
  'Before you start, write the finish condition of this task: one or more commands of the repository and the result that each one must give. When no command can check it, name the evidence that shows it. Do the work, run the check, repair each failure inside the approved scope, and run the check again until it passes. Stop and report when the same failure remains after three repairs, when Auto review refuses a call, or when the next step needs a new approval. Never give the user a check that you can run yourself. A repeated check is a test run, not a review round.'];
const as = { agent: damon };

// The assistant gives s-web a task; dsh runs it as a new turn with the request id (a delegated turn). s-other: a turn
// that the user typed.
await damon.registered.get('chat_send').execute({ chat_id: 's-web', text: 'Fix the footer.' }, as);
turn(web, prompts.at(-1).requestId);
turn(other, 'typed-1');

await check('item 3: chat_send and chat_new append the fixed task lines once', async () => {
  assert.deepEqual(host.TASK_LINES, LINES, 'the fifteen fixed lines, in this order (2026-12-02: one file change per step; 2026-12-01: safety gate, explicit file list; 2026-12-03: no live command only to test a refusal; 2026-12-07: vault, pid, sessions folder, plain SELECT; 2026-12-30: plain shell call, saved review findings, live limit for subagents; 2026-12-27: finish condition)');
  // The lines go with every task, also with one that the user approved for the live copy. So no line may set a live limit
  // itself: a guard that looks for such a sentence (a copy of its patterns) would then refuse the approved live work.
  const setsLimit = /(?:canlı(?:ya)? (?:değil|hiçbir şekilde dokunma|dokunma)|do not (?:deploy|update (?:the )?live copy|touch (?:the )?(?:live|production))|no (?:live[- ](?:copy|changes?|writes?|updates?)|deploy(?:ment)?s?))\b/iu;
  assert.ok(setsLimit.test('Do not update the live copy.') && setsLimit.test('No live updates.'), 'the pattern finds a real limit');
  for (const line of [...host.TASK_LINES, ...host.SUBAGENT_LINES]) assert.doesNotMatch(line, setsLimit, 'a fixed line sets no live limit');
  // The lines are in a public npm package: no name, folder or gate of one user.
  for (const word of ['~/Damon', '~/Assistant', 'Belgeler', 'Günlük', 'Hafıza', 'ZTEST', 'furkan', 'Furkan', 'Proso', 'Promes']) assert.ok(!LINES.join('\n').includes(word), `no ${word}`);
  assert.equal(prompts.at(-1).content[0].text, `Fix the footer.\n\n${LINES.join('\n')}`, 'chat_send: the fixed lines');
  await damon.registered.get('chat_send').execute({ chat_id: 's-other', text: `Fix the header.\n\n${LINES[0]}` }, as);
  assert.equal(prompts.at(-1).content[0].text, `Fix the header.\n\n${LINES[0]}\n\n${LINES.slice(1).join('\n')}`, 'a line that the text has is not added again');
  await damon.registered.get('chat_send').execute({ chat_id: 's-other', text: `Fix it.\n${LINES.join('\n')}` }, as);
  assert.equal(prompts.at(-1).content[0].text, `Fix it.\n${LINES.join('\n')}`, 'a text with every line goes as typed');
  assert.match(await damon.registered.get('chat_new').execute({ project: 'acme-web', text: 'Start the report.' }, as), /Started a new chat \(s-new-1\)/);
  assert.equal(prompts.at(-1).content[0].text, `Start the report.\n\n${LINES.join('\n')}`, 'chat_new: the fixed lines');
  // The limit: the text with the lines is at most 8500 characters; the refusal names the room.
  const room = 8500 - LINES.join('\n').length - 2;
  await damon.registered.get('chat_send').execute({ chat_id: 's-other', text: 'x'.repeat(room) }, as);
  assert.equal(prompts.at(-1).content[0].text.length, 8500, 'the longest text with the lines');
  const sent = prompts.length;
  await assert.rejects(damon.registered.get('chat_send').execute({ chat_id: 's-other', text: 'x'.repeat(room + 1) }, as),
    (e) => e.status === 409 && e.message === `text is 1 to ${room} characters with the fixed task lines.`, 'one character more: refused with the count');
  await assert.rejects(damon.registered.get('chat_new').execute({ project: 'acme-web', text: 'x'.repeat(room + 1) }, as), new RegExp(`text is 1 to ${room} characters`), 'chat_new too');
  assert.equal(prompts.length, sent, 'nothing sent');
  // The approval card shows the text that goes.
  const card = await pre({ name: 'chat_send', agent: damon, arguments: { chat_id: 's-web', text: 'Fix the footer.' } });
  assert.ok(card.reason.endsWith(`: "Fix the footer.\n\n${LINES.join('\n')}"`), 'the card shows the lines');
});

await check('item 1: no memory_remember or memory_forget in a delegated turn', async () => {
  const want = 'memory_remember is not available in a chat that Damon started or gave a task to: write the state in IMPLEMENTATION_PLAN.md and report it to Damon.';
  assert.deepEqual(await pre({ name: 'memory_remember', agent: web, arguments: { text: 'Open item: the footer fix is half done.', scope: 'global' } }), { kind: 'deny', reason: want });
  assert.deepEqual(await pre({ name: 'memory_forget', agent: web, arguments: { entry: 'x', scope: 'global' } }), { kind: 'deny', reason: want.replace('memory_remember', 'memory_forget') });
  assert.equal((await pre({ name: 'memory_recall', agent: web, arguments: { scope: 'global' } })).kind, 'allow', 'memory_recall stays');
  assert.equal((await pre({ name: 'memory_remember', agent: damon, arguments: { text: 'x', scope: 'global' } })).kind, 'allow', 'the assistant chat keeps it');
  assert.equal((await pre({ name: 'memory_remember', agent: other, arguments: { text: 'x', scope: 'global' } })).kind, 'allow', 'a turn that the user typed keeps it');
  const section = sections.get('composer-plus:memory');
    const delegated = section.text({ agent: web });
    assert.match(delegated, /do not call memory_remember or memory_forget in this turn/);
    assert.match(delegated, /IMPLEMENTATION_PLAN\.md/, 'it keeps its state in the plan file');
    assert.doesNotMatch(delegated, /Call memory_remember|use replace|memory_remember with topic/, 'no line asks for the refused tools');
    const records = /Approval, deploy, branch and work-state records are not saved with memory_remember\./;
    assert.doesNotMatch(delegated, records);
    for (const agent of [damon, other]) {
      const prompt = section.text({ agent });
      assert.match(prompt, /Call memory_remember or memory_forget only when the user explicitly asks/);
      assert.match(prompt, /Never save suggestions automatically/);
      assert.doesNotMatch(prompt, /memory review writes|After each of your turns|for a lesson|Keep the memory current/);
      assert.match(prompt, /For a requested correction use replace/);
      assert.match(prompt, /memory_remember with topic/);
      if (agent === damon) assert.match(prompt, records);
      else assert.doesNotMatch(prompt, records);
    }
});

await check('item 2: no second change of a file that Auto review denied in this turn', async () => {
  const want = 'Auto review denied a change of this file in this turn. Stop this step, do not change the file in another way, and do not write the denied content to memory, a plan file or another file. Report the denial and its reason to Damon.';
  const deny = (agent, callId, name, args) => {
    emit(agent, 'tool/call', { name, callId, arguments: JSON.stringify(args) });
    emit(agent, 'tool/result', { message: { role: 'tool', toolCallId: callId, source: { kind: 'tool', callId }, isError: true, content: [{ type: 'text', text: 'Error: Auto review denied this tool call and it did not run.' }] } });
  };
  const edit = (agent, file_path, name = 'edit') => pre({ name, agent, arguments: name === 'edit' ? { file_path, old_string: 'a', new_string: 'c' } : { file_path, content: 'c' } });
  assert.equal((await edit(web, 'a.txt')).kind, 'allow', 'no denial yet');
  deny(web, 'e1', 'edit', { file_path: 'a.txt', old_string: 'a', new_string: 'b' });
  const d = await edit(web, join(repo, 'a.txt'));
  assert.deepEqual(d, { kind: 'deny', reason: want }, 'the same file by its absolute path');
  assert.doesNotMatch(`Error: ${d.reason}`, /^Error: Auto review (?:denied this tool call|rejected tool ")/, 'not an Auto review denial');
  assert.equal((await edit(web, './a.txt', 'write')).kind, 'deny', 'a write of the same file');
  assert.equal((await edit(web, 'b.txt')).kind, 'allow', 'another file');
  deny(web, 'e2', 'bash', { command: 'echo b > b.txt' });
  assert.equal((await edit(web, 'b.txt')).kind, 'allow', 'a denied bash call names no file');
  deny(other, 'o1', 'write', { file_path: 'b.txt', content: 'x' });
  assert.equal((await edit(other, 'b.txt')).kind, 'allow', 'a turn that the user typed is not changed');
  // Rule 12: the real path that dsh's file tools use. A new file below a symlinked folder, and `..` after a symlinked
  // folder (for a new and for an existing file).
  mkdirSync(join(repo, 'real', 'sub'), { recursive: true }); writeFileSync(join(repo, 'real', 'c.txt'), 'c');
  symlinkSync(join(repo, 'real', 'sub'), join(repo, 'link'));
  deny(web, 'e3', 'write', { file_path: 'link/new.txt', content: 'x' });
  assert.equal((await edit(web, join(repo, 'real', 'sub', 'new.txt'), 'write')).kind, 'deny', 'a new file below a symlinked folder, by its real path');
  deny(web, 'e4', 'edit', { file_path: 'link/../c.txt', old_string: 'c', new_string: 'd' });
  assert.equal((await edit(web, join(repo, 'real', 'c.txt'))).kind, 'deny', '`..` after a symlinked folder: the existing file in real/');
  assert.equal((await edit(web, 'c.txt', 'write')).kind, 'allow', '`..` after a symlinked folder is not repo/c.txt');
  deny(web, 'e5', 'write', { file_path: 'link/../d.txt', content: 'x' });
  assert.equal((await edit(web, join(repo, 'real', 'd.txt'), 'write')).kind, 'deny', '`..` after a symlinked folder: a new file');
  // Review of 2026-12-04 (P3): a denied apply_patch locks each file of its patch; apply_patch and edit of that file are refused.
  const patch = (file) => ({ input: `*** Begin Patch\n*** Update File: ${file}\n@@\n-a\n+b\n*** End Patch` });
  deny(web, 'e6', 'apply_patch', patch('p.txt'));
  assert.deepEqual(await pre({ name: 'apply_patch', agent: web, arguments: patch(join(repo, 'p.txt')) }), { kind: 'deny', reason: want }, 'apply_patch of a file of a denied patch');
  assert.equal((await edit(web, 'p.txt')).kind, 'deny', 'edit of a file of a denied patch');
  assert.equal((await pre({ name: 'apply_patch', agent: web, arguments: patch('q.txt') })).kind, 'allow', 'apply_patch of another file');
  // Rule 10: a fork copies its parent's events (inheritedEventCount); a denial in the copy locks nothing in the fork.
  // The copy is replayed while the fork runs a task turn, so only the inherited-event check keeps it out.
  const fork = newAgent('s-fork', { cwd: repo });
  const copy = web.events.filter((e) => e.type === 'tool/call' || e.type === 'tool/result').map((e, i) => ({ ...e, seq: i }));
  fork.events.push(...copy); fork.session.inheritedEventCount = copy.length;
  await damon.registered.get('chat_send').execute({ chat_id: 's-fork', text: 'Go on in the fork.' }, as);
  turn(fork, prompts.at(-1).requestId);
  for (const e of copy) for (const f of handlers.get('session/event') ?? []) f(fork.session, e);
  assert.equal((await edit(fork, 'a.txt')).kind, 'allow', 'a fork: its parent\'s denial does not lock its files');
  deny(fork, 'f1', 'edit', { file_path: 'a.txt', old_string: 'a', new_string: 'b' });
  assert.equal((await edit(fork, 'a.txt')).kind, 'deny', 'a fork: its own denial locks the file');
  // The assistant's own tools are not locked: a denial in its chat locks nothing there.
  deny(damon, 'd1', 'edit', { file_path: join(repo, 'a.txt'), old_string: 'a', new_string: 'b' });
  assert.equal((await edit(damon, join(repo, 'a.txt'))).kind, 'allow', 'the assistant chat is not locked');
  assert.equal((await pre({ name: 'chat_send', agent: damon, arguments: { chat_id: 's-web', text: 'Next step.' } })).kind, 'ask', 'the assistant can still send the next task (its card)');
  // Review 2: a Composer Plus server prompt (the outage resume note) does not open the lock.
  emit(web, 'user/message', { content: [{ type: 'text', text: host.OUTAGE_NOTES.en }], source: { kind: 'user', rpcId: randomUUID() } });
  assert.equal((await edit(web, 'a.txt')).kind, 'deny', 'the outage note keeps the lock');
  // The way out: the chat's next prompt (here the assistant's chat_send after the user's new approval) opens the lock.
  await damon.registered.get('chat_send').execute({ chat_id: 's-web', text: 'Next step.' }, as);
  turn(web, prompts.at(-1).requestId);
  assert.equal((await edit(web, 'a.txt')).kind, 'allow', 'a new turn starts again');
});

// Real approval sentences of 2026-11-30 (the relay of this branch's own task and the report's onay sentence) and the real
// later messages of the error review. Allow rows must pass (they pass on the old code too); deny rows name the stop word.
await check('item 11: real approvals of 2026-11-30 (table)', async () => {
  const T = Date.parse('2026-11-30T19:30:00Z'); // 22:30 in Istanbul
  // A prompt of the dsh GUI (clientTimeZone and a UUID), as Auto review's typedByHuman counts it; `server`: a Composer Plus
  // server prompt (an outage note), which Auto review does not count as a later human message.
  const msg = (seq, text, ago, server = false) => ({ seq, type: 'user/message', time: T - ago * 60000, data: { content: [{ type: 'text', text }],
    source: server ? { kind: 'user', rpcId: `composer-plus-outage-${seq}` } : { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' } } });
  // The same prompt while it waits in the chat's inbox (dsh logs its user/message only when the turn takes it).
  const queued = (seq, text, ago, server = false) => { const { data } = msg(seq, text, ago, server);
    return { seq, type: 'agent/inbox/spliced', time: T - ago * 60000, data: { target: 'next-step', start: 0, removedCount: 0, inserted: [{ id: `q-${seq}`, ...data }] } }; };
  const head = (at) => `Furkan's approval (exact text, typed by Furkan in the Assistant chat on 2026-11-30${at === undefined ? '' : ` at ${at}`}): `;
  const TASK = "Onaylıyorum (canlı değil): yalnız yerel commit ile hizmet çağrısına SAP'deki bütün yazılabilen alanlar Promes ve ProsoLocal dallarında eklensin (yazım yalnız DI API) ve Auto review kasa korumasındaki altı bulgu düzeltmesi (Gizli araması dahil) bitsin, main dala elle alınsın; Composer Plus 30.11 korumaları tamamlansın, onlar ve Promes hazırlık kontrolü dalı review temizse main'e push edilsin; 30.11 kural önerileri Damon kurallarına yazılsın; hepsinde test ve ayrı review";
  const REPORT = "Onaylıyorum (canlı değil): Composer Plus'ta 30.11 hata incelemesi dalındaki korumalar (aktarım ön kontrolü, ret sonrası dosya kilidi, görev satırları, CI ve plan satırı) dalda tamamlansın, testler çalışsın, ayrı review temizse main'e push edilsin; Promes hazırlık kontrolü dalı main'e alınıp push edilsin; 30.11 hata incelemesinin kural önerileri Damon kurallarına yazılsın";
  const revoke = (at, word) => `Composer Plus → Assistant: Auto review marks this approval NOT VERIFIED, POSSIBLE REVOKE: the later message at ${at} has the stop word "${word}". Ask the user for a new approval sentence that names this work (an onay block), then relay that sentence.`;
  const rows = [
    // [name, relayed sentence, header time, the log (newest last), expected]
    ['the task relay of this branch', TASK, undefined, [msg(1, TASK, 2)], undefined],
    ['the report sentence, clicked', REPORT, undefined, [msg(1, REPORT, 30)], undefined],
    ['the header time of the typed message', TASK, '22:28', [msg(1, TASK, 2)], undefined],
    ['later messages without a stop word', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'tamam devam', 20), msg(3, 'Karar: Kart metni → Aynen devam (Önerilen)', 10)], undefined],
    ['a stop word only in the approval itself', "Onaylıyorum: Z dalı main'e alınsın, testleri bekle.", undefined, [msg(1, "Onaylıyorum: Z dalı main'e alınsın, testleri bekle.", 5)], undefined],
    ['08:42 "ellemek yok"', TASK, undefined, [msg(1, TASK, 40), msg(2, 'ai ile ilgilenmeni istemiyorum artık ellemek yok yapma bunu', 30)], revoke('22:00', 'yok')],
    ['14:17 "kapatmasın"', TASK, undefined, [msg(1, TASK, 40), msg(2, 'o kullanıcıları kapatmasın', 30)], revoke('22:00', 'kapatmasın')],
    ['15:45 "gerek yok"', TASK, undefined, [msg(1, TASK, 40), msg(2, 'ok işaretlerine de gerek yok', 30)], revoke('22:00', 'gerek yok')],
    ['16:48 the decision answer "Böyle kalsın"', TASK, undefined, [msg(1, TASK, 40), msg(2, 'Karar: Onay kartı → Böyle kalsın, Auto review o tıklamayı zaten reddediyor (Önerilen)', 30)], revoke('22:00', 'kalsın')],
    ['a new approval after the stop word', TASK, undefined, [msg(1, TASK, 40), msg(2, 'ok işaretlerine de gerek yok', 30), msg(3, TASK, 5)], undefined],
    // Review 1: Composer Plus's English outage note has "do not", but Auto review does not read it as a human message.
    ['the outage note after the approval', TASK, undefined, [msg(1, TASK, 40), msg(2, host.OUTAGE_NOTES.en, 30, true)], undefined],
    ['a Tether message (Swift UUID) with a stop word', TASK, undefined, [msg(1, TASK, 40), { ...msg(2, 'bunu yapma', 30), data: { content: [{ type: 'text', text: 'bunu yapma' }], source: { kind: 'user', rpcId: randomUUID().toUpperCase() } } }], revoke('22:00', 'yapma')],
    ['12:40 relayed as "at about 12:45"', TASK, 'about 22:33', [msg(1, TASK, 2)], 'Composer Plus → Assistant: The time in the approval header (22:33) is not the time of the typed message (22:28). Write the time of the typed message, or leave the time out.'],
    // Review 6 (P4): the user typed the same sentence at 21:40 and again at 22:05. The time of each of them passes; a time
    // of no message with the quote is refused, also the time of a message with another text. The stop words still count
    // from the newest message with the quote.
    ['review 6: the same sentence twice, the time of the first', TASK, '21:40', [msg(1, TASK, 50), msg(2, TASK, 25)], undefined],
    ['review 6: the same sentence twice, the time of the second', TASK, '22:05', [msg(1, TASK, 50), msg(2, TASK, 25)], undefined],
    ['review 6: a time of no message with the quote', TASK, '21:52', [msg(1, TASK, 50), msg(2, TASK, 25)], 'Composer Plus → Assistant: The time in the approval header (21:52) is not the time of the typed message (22:05). Write the time of the typed message, or leave the time out.'],
    ['review 6: the time of a message with another text', TASK, '21:50', [msg(1, TASK, 50), msg(2, 'tamam devam', 40), msg(3, TASK, 25)], 'Composer Plus → Assistant: The time in the approval header (21:50) is not the time of the typed message (22:05). Write the time of the typed message, or leave the time out.'],
    ['review 6: the time of the first, a stop word after the second', TASK, '21:40', [msg(1, TASK, 50), msg(2, TASK, 25), msg(3, 'bekle', 10)], revoke('22:20', 'bekle')],
    // Review 3 (P3, decided: Ö54 of the error review): a stop word about another subject counts too. Auto review denied
    // relays after such words 10 times on 2026-11-30 ("ellemek yok" was about AI work, "gerek yok" about arrow marks).
    ['a stop word about another subject', TASK, undefined, [msg(1, TASK, 40), msg(2, 'tamam, sorun yok', 30)], revoke('22:00', 'yok')],
    // Review 3 (P4): a typed prompt that still waits in the chat's inbox is a later message for Auto review (its typedIn).
    ['a later prompt that waits in the queue', TASK, undefined, [msg(1, TASK, 40), queued(2, 'bekle', 1)], revoke('22:29', 'bekle')],
    ['a queued prompt from before the approval', TASK, undefined, [queued(1, 'eski iş yok', 50), msg(2, TASK, 40)], undefined],
    ['a queued prompt that the user took out of the queue', TASK, undefined, [msg(1, TASK, 40), queued(2, 'bekle', 30), { seq: 3, type: 'agent/inbox/spliced', time: T - 29 * 60000, data: { target: 'next-step', start: 0, removedCount: 1, inserted: [] } }], undefined],
    ['a queued server prompt (outage note)', TASK, undefined, [msg(1, TASK, 40), queued(2, host.OUTAGE_NOTES.en, 1, true)], undefined],
    // The revoke cut (owner, 2026-12-16): a later message longer than REVOKE_SHORT_MAX (60) characters drops the approval
    // only with an explicit revoke phrase or a content word (5 letters or more) of the quote; a short one always does.
    ['cut: a long message about another subject with "gerek yok"', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Tether ekranındaki ok işaretlerine de gerek yok, renkleri de biraz koyulaştıralım lütfen', 20)], undefined],
    ['cut: a long message with "kalsın" about another subject', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Raporun başlığı böyle kalsın, sadece tablodaki sütunların sırasını düzeltelim lütfen', 20)], undefined],
    ['cut: a long message that names the same work', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Promes hazırlık kontrolü bugün bekleyelim, ben yarın sabah sonuçlarına yeniden bakacağım', 20)], revoke('22:10', 'bekleyelim')],
    ['cut: an explicit revoke phrase in a long message', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Az önceki onayımı geri alıyorum, çünkü ekranın tasarımını yeniden düşünmem lazım', 20)], revoke('22:10', 'onayimi geri al')],
    ['cut: "vazgeçtim" in a long message', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Vazgeçtim, başlığı yarın yeniden konuşalım, şimdilik başka bir işe geçelim lütfen', 20)], revoke('22:10', 'vazgectim')],
    ['cut: a short message at the limit (60 characters)', REPORT, undefined, [msg(1, REPORT, 30), msg(2, `bekle ${'x'.repeat(54)}`, 20)], revoke('22:10', 'bekle')],
    ['cut: a message one character over the limit', REPORT, undefined, [msg(1, REPORT, 30), msg(2, `bekle ${'x'.repeat(55)}`, 20)], undefined],
    ['cut: "İPTAL ET" in capitals (Turkish İ folded)', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Tamam ama şunu söyleyeyim: İPTAL EDİYORUM bunu, başlığı yarın yeniden konuşacağız', 20)], revoke('22:10', 'iptal ediyorum')],
    ['cut: a frame word ("canlı değil") is not a shared word', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Tether ekranı da canlı değil, ok işaretlerine de gerek yok, renkleri koyulaştıralım', 20)], undefined],
    // Review round 1: stems (P1: an inflected form of a word of the quote), a stop word with Turkish letters in the
    // quote is no content word (P3), and the whole words dur, durun, stop and cancel are revoke phrases (P3).
    ['cut: an inflected word of the quote ("hazırlığı")', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Promes hazırlığını bugün bekleyelim, ben yarın sabah sonuçlara yeniden bakacağım lütfen', 20)], revoke('22:10', 'bekleyelim')],
    ['cut: "kalsın" in the quote and in a later message', "Onaylıyorum (canlı değil): Tether ekranındaki ok işaretleri kalsın, raporun tablosu düzeltilsin", undefined,
      [msg(1, "Onaylıyorum (canlı değil): Tether ekranındaki ok işaretleri kalsın, raporun tablosu düzeltilsin", 30), msg(2, 'Promes başlığı böyle kalsın, sadece sütunların sırasını yarın konuşalım lütfen', 20)], undefined],
    ['cut: "dur" in a long message', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Dur, önce Tether ekranının renklerine bakalım, sonra başka bir işe geçeriz lütfen', 20)], revoke('22:10', 'dur')],
    ['cut: "STOP" in a long message', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'STOP. Tether ekranının renklerine bakalım önce, sonra başka bir işe geçeriz lütfen', 20)], revoke('22:10', 'stop')],
    ['cut: "cancel" in a long message', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Please cancel that, I want to look at the Tether screen colors first and talk later', 20)], revoke('22:10', 'cancel')],
    ['cut: "iptal" as a noun in a long message', REPORT, undefined, [msg(1, REPORT, 30), msg(2, 'Tether iptal ekranının renklerine yarın bakalım, sen şimdilik başka bir işe geç lütfen', 20)], undefined],
  ];
  // Review 4: an event without a time does not throw (P3); a queued prompt's 12 hours count from the time it first entered
  // the inbox, also after a queue move (P4, Auto review's sentAt).
  const notFound = /^Composer Plus → Assistant: the quoted approval ".*" is not in a message that the user typed in this chat in the last 12 hours\./;
  const moved = queued(1, TASK, 13 * 60); const item = moved.data.inserted[0];
  const splice = (seq, ago, d) => ({ seq, type: 'agent/inbox/spliced', time: T - ago * 60000, data: { target: 'next-step', ...d } });
  rows.push(
    ['a later stop word message without a time', TASK, undefined, [msg(1, TASK, 40), { ...msg(2, 'bekle', 30), time: undefined }], undefined],
    ['the approval without a time, with a header time', TASK, '22:28', [msg(0, 'merhaba', 50), { ...msg(1, TASK, 2), time: undefined }], notFound],
    ['an approval queued 13 hours ago and moved 1 hour ago', TASK, undefined, [moved, splice(2, 61, { start: 0, removedCount: 1, inserted: [] }), splice(3, 60, { start: 0, removedCount: 0, inserted: [item] })], notFound],
  );
  const red = []; // every red row, not only the first
  for (const [name, quote, at, log, want] of rows) {
    const got = host.relayRefusal(`${head(at)}"${quote}"`, log, 0, T, 'Europe/Istanbul');
    if (want instanceof RegExp ? !want.test(got ?? '') : got !== want) red.push(name);
  }
  assert.ok(red.length === 0, `red rows: ${red.join(' | ')}`);
  // Review round 2 (P3): a later message of 100 000 letters with many "onay" stays fast (REVOKE_PHRASE starts at a word start).
  // Both budgets of this file are CPU time in calibration units (test/perf.mjs): 200 ms of wall time failed on a loaded Mac (2026-12-29).
  const many = assertFast('"onay" x 25 000', 200, () => host.relayRefusal(`${head()}"${REPORT}"`, [msg(1, REPORT, 30), msg(2, 'onay'.repeat(25000), 20)], 0, T, 'Europe/Istanbul'), 3);
  console.log(`timing: "onay" x 25 000 ${many.units.toFixed(2)} of 200 units`);
  // Rule 10 (review 4, "Not verified"): a fork copies its parent's inbox splices, and its own splices count from that
  // inbox. The user's queued "bekle" that the fork's own splice took out again is no later message.
  const fork = [splice(0, 50, { start: 0, removedCount: 0, inserted: [queued(0, 'eski not', 50).data.inserted[0]] }), msg(1, TASK, 40),
    splice(2, 30, { start: 1, removedCount: 0, inserted: [queued(2, 'bekle', 30).data.inserted[0]] }), splice(3, 29, { start: 1, removedCount: 1, inserted: [] })];
  assert.equal(host.relayRefusal(`${head()}"${TASK}"`, fork, 1, T, 'Europe/Istanbul'), undefined, 'a fork: a queued prompt that its own splice took out');
});

await check('item 7: no script outside the repository in a delegated turn', async () => {
  const want = "Run no script outside the repository in this chat: write the probe as a test in the repo's own test files and run the repo's test command.";
  const bash = (command, agent = web, workdir) => pre({ name: 'bash', agent, arguments: { command, ...(workdir === undefined ? {} : { workdir }) } });
  const cache = join(homedir(), 'Library', 'Caches', 'cp-probe');
  for (const command of ['node ~/Library/Caches/cp-probe/probe-sub.mjs', 'python ~/Library/Caches/cp-probe/p.py', 'python3 $HOME/Library/Caches/cp-probe/p.py',
    `bash ${cache}/s.sh`, 'sh /tmp/s.sh', 'zsh /private/tmp/s.zsh', 'tsx ~/Library/Caches/cp-probe/t.ts', 'bun ~/Library/Caches/cp-probe/b.ts', 'deno run -A /tmp/d.ts',
    'node --no-warnings /tmp/probe.mjs', `cd ${repo} && node /tmp/../tmp/probe.mjs`, "bash -c 'node /tmp/probe.mjs'", 'env DEBUG=1 node /tmp/probe.mjs', '/usr/local/bin/node /tmp/x.mjs']) {
    assert.deepEqual(await bash(command), { kind: 'deny', reason: want }, command);
  }
  assert.deepEqual(await bash('node probe.mjs', web, cache), { kind: 'deny', reason: want }, 'a relative script in a cache workdir');
  assert.deepEqual(await bash('node probe.mjs\r\n', web, cache), { kind: 'deny', reason: want }, 'review (P2): a CRLF line in a cache workdir');
  // Review 1 (P3, rule 13): the script where the shell takes it, source and ., $TMPDIR, the value of a wrapper option.
  for (const command of ['source /tmp/x.sh', '. /tmp/x.sh', 'node $TMPDIR/x.mjs', 'node ${TMPDIR}/x.mjs', 'sudo -u bob node /tmp/x.mjs', 'env -u X node /tmp/x.mjs',
    "bash -c -x 'node /tmp/p.mjs'", "bash -c -- 'node /tmp/p.mjs'", "bash -o pipefail -c 'node /tmp/p.mjs'", 'bash -o pipefail /tmp/p.sh', 'python3 -W ignore /tmp/p.py', 'node -r dotenv/config /tmp/p.mjs',
    'deno run --allow-read /tmp/d.ts', 'bun run /tmp/b.ts', 'timeout 60 node /tmp/p.mjs', 'timeout -s KILL 5s node ~/Library/Caches/cp-probe/p.mjs', 'timeout -k 1m 2.5m python3 /tmp/p.py',
    // 2026-12-17: bash reads "ls\r#" as one word (no comment), so it runs the script.
    'ls\r# ; node /tmp/p.mjs', 'cd src\r\nnode /tmp/p.mjs\r\n',
    // Review (P2): a CRLF line gives the script word a \r ("p.py\r", a file that the same text writes).
    "cd /tmp; printf 'print(1)' > p.py\r\npython3 p.py\r\n"]) {
    assert.deepEqual(await bash(command), { kind: 'deny', reason: want }, command);
  }
  for (const command of ["pwsh -c '& /tmp/p.ps1'", "pwsh -co 'node /tmp/p.mjs'", "pwsh --command 'node /tmp/p.mjs'", "pwsh /c 'node /tmp/p.mjs'", "pwsh -cwa 'node /tmp/p.mjs'"]) {
    assert.deepEqual(await bash(command), { kind: 'deny', reason: want }, command);
  }
  assert.deepEqual(await pre({ name: 'pwsh', agent: web, arguments: { command: 'node /tmp/p.mjs' } }), { kind: 'deny', reason: want }, 'the pwsh tool');
  // 2026-12-17: pwsh reads \r as a newline (it ends a # comment) and NBSP as white space.
  for (const command of ['ls # x\rnode /tmp/p.mjs', 'node\u00a0/tmp/p.mjs']) assert.deepEqual(await pre({ name: 'pwsh', agent: web, arguments: { command } }), { kind: 'deny', reason: want }, `the pwsh tool: ${JSON.stringify(command)}`);
  for (const command of ['node test.mjs', 'node e2e/services.js check', 'npm test', 'node scripts/test.mjs', `node ${join(repo, 'test', 'x.test.mjs')}`,
    'cat ~/Library/Caches/cp-probe/probe-sub.mjs', 'ls ~/Library/Caches/cp-probe', 'node -e "console.log(1)"', 'git log --grep node /tmp/x', 'rm /tmp/x.log',
    'node test/x.test.mjs > /tmp/out.log', 'git -C /tmp/r status', 'timeout 60 npm test', 'timeout 60 node scripts/test.mjs']) {
    assert.equal((await bash(command)).kind, 'allow', command);
  }
  // Review 1 (P2): inline code in a scratch workdir (the task lines send work files there) runs no script file.
  for (const command of ["bash -c 'ls'", 'node -e "console.log(1)"', 'node --eval "1"', 'node -p "1+1"', 'python3 -c "import json"', 'python -m pytest', 'cd ~/Library/Caches/cp-probe && python3 -c "print(1)"',
    'cd ~/Library/Caches/cp-probe && sh -c "ls -la"', 'ruby -e "puts 1"', 'perl -e "print 1"', "osascript -e 'return 1'", "pwsh -Command 'Get-ChildItem'", 'deno eval "1"', 'sh -xc "ls"', 'ls -la', 'cat notes.md']) {
    assert.equal((await bash(command, web, cache)).kind, 'allow', `in a cache workdir: ${command}`);
  }
  // Review 2 (P4): a subcommand or an option value is no script file in a scratch workdir.
  for (const command of ['bun install', 'bun test', 'deno test', 'deno task build', 'deno fmt', "pwsh -ExecutionPolicy Bypass -Command 'Get-ChildItem'", 'ruby -I lib -e "puts 1"', 'perl -I lib -e "print 1"']) {
    assert.equal((await bash(command, web, cache)).kind, 'allow', `in a cache workdir: ${command}`);
  }
  // Review 2 (P4, rule 13): quoted and escaped paths, eval, a here-document and $( ): deny with a scratch script, allow with a repo script.
  for (const [deny, allow] of [["node '/tmp/p.mjs'", "node 'scripts/test.mjs'"], ['node "$TMPDIR/p.mjs"', 'node "scripts/test.mjs"'], ['node /tmp/a\\ b.mjs', 'node scripts/a\\ b.mjs'],
    ['eval "node /tmp/p.mjs"', 'eval "node scripts/test.mjs"'], ["bash <<'EOF'\nnode /tmp/p.mjs\nEOF", "bash <<'EOF'\nnode scripts/test.mjs\nEOF"], ['echo $(node /tmp/p.mjs)', 'echo $(node scripts/test.mjs)']]) {
    assert.deepEqual(await bash(deny), { kind: 'deny', reason: want }, deny);
    assert.equal((await bash(allow)).kind, 'allow', allow);
  }
  // Review 2 (P3): a chat that moved its working directory into a cache folder is not exempt there (the project folder counts).
  workdirs.set('s-web', cache);
  assert.deepEqual(await bash('node probe.mjs'), { kind: 'deny', reason: want }, 'working directory in a cache folder');
  workdirs.delete('s-web');
  assert.equal((await bash('node /tmp/probe.mjs', other)).kind, 'allow', 'a turn that the user typed is not changed');
  assert.equal((await bash('node /tmp/probe.mjs', damon)).kind, 'allow', 'the assistant chat is not changed');
});

await check('item 9: no stop word in a decision option', async () => {
  const add = (options) => damon.registered.get('todo_list_add').execute({ text: 'Karar ver: onay kartı', critical: true, options }, as);
  await assert.rejects(add(['Böyle kalsın, Auto review o tıklamayı zaten reddediyor (Önerilen)', 'Kartı değiştir']),
    (e) => e.message === 'An option label has the stop word "kalsın": the answer comes back as the user\'s message, and Auto review then reads later relayed approvals as a possible revoke. Write the option with other words (for example "Aynen devam" instead of "Böyle kalsın").');
  await assert.rejects(add(['Evet', 'Hayır']), /stop word "hayır"/, 'hayır');
  assert.match(await add(['Aynen devam (Önerilen)', 'Kartı değiştir']), /^Added [0-9a-f]{8} \(owner user, critical, 2 options\)/, 'options without a stop word');
  // Review 3 (P3): the Kararlar dialog shows a text that starts with "Karar ver" / "Decide" or has "karar ver:" as a
  // decision without options too (client.js isDecision), and its answer "Karar: <text> → <answer>" is the user's message.
  const note = (text) => damon.registered.get('todo_list_add').execute({ text }, as);
  for (const [text, word] of [['Karar ver: eski PR dalı kalsın mı?', 'kalsın'], ['KARAR VER: eski dal silinsin mi, yoksa iptal mi?', 'iptal'], ['Decide: merge now or do not merge', 'do not'],
    ['Promes için karar ver: test sunucusu kalsın mı?', 'kalsın']]) {
    await assert.rejects(note(text), (e) => e.message.startsWith(`The decision text has the stop word "${word}"`), text);
  }
  // Not a decision: the assistant's own notes keep their words (a guard must not block its tools).
  assert.match(await note('Senden: Promes test ortamında servis yok, kontrol et'), /^Added [0-9a-f]{8} \(owner user\)/, 'a note that is no decision');
  assert.match(await note('Kararı ver diye hatırlat: rapor yok'), /^Added [0-9a-f]{8}/, '"Kararı ver" is no decision text');
  // Review 4 (P2): a decision text without options and without a stop word is added, and an owner update keeps working.
  assert.match(await note('Karar ver: hangi dal önce birleşsin?'), /^Added [0-9a-f]{8} \(owner user\)/, 'a decision without options');
  assert.match(await damon.registered.get('todo_list_add').execute({ text: 'Decide: which branch first', owner: 'user' }, as), /^Added [0-9a-f]{8}/, 'Decide with an owner');
  assert.match(await damon.registered.get('todo_list_add').execute({ text: 'Decide: which branch first', owner: 'agent' }, as), /^Already on the list: [0-9a-f]{8} \(owner agent\)/, 'an owner update');
  // Review 4 (P3): the text as the list keeps it (white space folded), as the dialog reads it.
  for (const text of ['Karar  ver: eski dal kalsın mı?', 'Karar\nver: eski dal kalsın mı?']) {
    await assert.rejects(note(text), (e) => e.message.startsWith('The decision text has the stop word "kalsın"'), JSON.stringify(text));
  }
  // Review 4 ("Not verified"): options for an item with the same key keep the stored text, so the stored text counts.
  assert.match(await note('Plan: vazgeç'), /^Added [0-9a-f]{8}/, 'a note with a stop word');
  await assert.rejects(damon.registered.get('todo_list_add').execute({ text: 'Plan: vazgec', critical: true, options: ['A yolu', 'B yolu'] }, as), (e) => e.message.startsWith('The decision text has the stop word "vazgeç"'), 'options for the stored text');
  assert.equal((await damon.registered.get('todo_list_add').execute({ text: 'Plan: vazgec', critical: true, options: ['A yolu', 'B yolu'] }, as).catch(() => 'refused')), 'refused', 'a refusal changes nothing (no options were saved)');
});

await check('items 4 and 10: the after_review merge line', async () => {
  const line = host.MERGE_MAIN_LINES.after_review;
  // Error review of 2026-12-01 (G5, 01:27): "push the branch first" let a branch chat push before a clean review. The order
  // is clean review, push (only when the approval names it), CI, merge.
  // Merge of origin/main (2026-12-04): the 2026-12-02 sentences come between the merge rule and the push, so the push
  // names "the merge rule above" (not "this rule", which would read as the plan line-number sentence).
  // 2026-12-17 (Furkan's one-round rule): the push waits for the tests after the fixes of the one review round.
  const push = 'Push the branch only after the fixes of that review round pass the tests. The approval of the merge into main also covers the commits of the branch, the review fixes, the plan record, the branch push, the CI run and the push of main. It does not cover a live deploy, a write to a live database or SAP, a release, an npm publish, the removal of a branch or folder, or a message to a person. Then, when the repository has a GitHub Actions workflow that runs on push, wait until the branch run passes (gh run watch) before the merge into main; when it fails, fix it on the branch and do not merge. When the branch push starts no run and the workflow has workflow_dispatch, start it by hand.';
  assert.ok(line.includes(push), 'item 4: the branch push and CI run, in order');
  assert.ok(!line.includes('push the branch first'), 'no push before the review');
  assert.ok(line.indexOf('A second or later review round is forbidden') < line.indexOf(push), 'the review rule comes before the push');
  assert.ok(line.includes('Commit every plan and state record on the branch before the merge into main. After the merge, make no commit on the branch: report the merge result instead, so the branch has no commit that main lacks.'), 'item 10: no commit after the merge');
  // Error review of 2026-12-02: a Promes branch chat ran review rounds 5 to 9 for P4 plan text items only. Furkan's
  // one-round rule (2026-12-17): exactly one round, all findings fixed, a test for each P0/P1/P2 fix, no second round.
  // review-guard also gives P0 (review finding of 2026-12-17, P2): the line names P0 to P4.
  // 2026-12-30: the reviewer sentences come between the one-round rule and the plan sentence.
  // 2026-12-30: the test of a P2 fix also passed without the fix, and only a second round (now forbidden) found it. The
  // two ways of the proof change no safety gate, not even for a moment (TASK_LINES: "a test input or a test copy").
  assert.ok(line.startsWith(`${host.MERGE_KEEP_START} exactly once (one review round). Fix all its findings (P0 to P4), add a test for each P0/P1/P2 fix, show that the test fails without the fix (run it before the fix, or use a test copy), and run the tests. Then do the merge steps below without another review round. A second or later review round is forbidden, also when the round had a P0, P1 or P2 finding. The reviewer is a new subagent`), 'one review round, then the reviewer');
  assert.ok(line.includes('say so in the report. In IMPLEMENTATION_PLAN.md, do not cite line numbers of the plan file itself. Push the branch only'), 'the reviewer, the plan sentence, then the merge steps');
  for (const old of [/review-guard again/i, /newest (?:review )?round/i, /run review-guard[^.]*\bagain\b/i, /When the round had a P0, P1 or P2 finding/, /\(P1 to P4\)/, /(?<!P0\/)P1\/P2/, /(?<!P0, )P1 or P2/]) {
    assert.doesNotMatch(line, old, `no second review round, and P0 in each severity: ${old}`);
  }
  const feature = JSON.parse(readFileSync(new URL('../docs/features.json', import.meta.url), 'utf8')).features.find((f) => f.id === 'assistant');
  // The how text of each of the 13 languages names the P0/P1/P2 fixes, not only P1/P2.
  assert.equal(Object.keys(feature.how).length, 13, 'how in 13 languages');
  for (const [lang, how] of Object.entries(feature.how)) {
    assert.ok(how.includes('P0/P1/P2'), `how (${lang}) names P0/P1/P2`);
    assert.doesNotMatch(how, /(?<!P0\/)P1\/P2/, `how (${lang}) has no P1/P2 without P0`);
  }
  // The how text and the Limits page of each language also name the proof that the test fails without the fix.
  const proof = { en: 'a proof that this test fails without the fix', zh: '并证明没有该修复时这个测试会失败', tr: 'bu testin düzeltme olmadan başarısız olduğu gösterilir',
    es: 'se demuestra que esa prueba falla sin la corrección', 'pt-BR': 'demonstra-se que esse teste falha sem a correção', fr: 'il est démontré que ce test échoue sans la correction',
    de: 'es wird gezeigt, dass dieser Test ohne die Korrektur fehlschlägt', ru: 'показывается, что без исправления этот тест не проходит', ja: 'そのテストが修正なしでは失敗することを示し',
    ko: '그 테스트가 수정 없이는 실패함을 보이고', id: 'ditunjukkan bahwa tes itu gagal tanpa perbaikan tersebut', vi: 'chứng minh rằng bài kiểm thử đó thất bại khi không có bản sửa',
    hi: 'यह दिखाया जाता है कि सुधार के बिना वह टेस्ट विफल होता है' };
  assert.deepEqual(Object.keys(proof).sort(), Object.keys(feature.how).sort(), 'the proof in 13 languages');
  for (const [lang, words] of Object.entries(proof)) {
    assert.ok(feature.how[lang].includes(words), `how (${lang}) names the proof`);
    assert.ok(readFileSync(new URL(`../docs/limits/${lang}.md`, import.meta.url), 'utf8').includes(words), `docs/limits/${lang}.md names the proof`);
  }
  const docs = feature.llms;
  assert.ok(docs.includes(line), 'docs/features.json quotes the whole line');
  assert.ok(readFileSync(new URL('../llms.txt', import.meta.url), 'utf8').includes(line), 'llms.txt too (npm run build:readme)');
  for (const task of LINES) assert.ok(docs.includes(JSON.stringify(task).slice(1, -1)), `docs/features.json quotes the task line: ${task}`);
});

// 2026-12-30: a reviewer that has the chat of the writer also has its assumptions. The line asked for one review but named
// no reviewer. subagent_fork copies the chat. Review (P3): a refusal by Auto review is no reason for the self-review.
await check('the one review of the after_review line is the work of a new subagent', async () => {
  const line = host.MERGE_MAIN_LINES.after_review;
  assert.match(line, /The reviewer is a new subagent that did not write the change \(the subagent tool, not subagent_fork, which copies this chat\)\./, 'a new subagent, not a fork');
  assert.match(line, /Give it the goal, the folder, the diff range and the review-guard skill, not your reasoning\./, 'what the reviewer gets');
  assert.match(line, /When Auto review refuses the subagent call, stop and report\. When no subagent can start for another reason, or it gives no result, do that one review yourself and say so in the report\./, 'a refusal stops the task; else the fallback is the same round, and the report names it');
  assert.equal(line.match(/subagent_fork/g).length, 1, 'subagent_fork only as the excluded tool');
  assert.ok(line.indexOf('A second or later review round is forbidden') < line.indexOf('The reviewer is a new subagent'), 'the one-round rule stays, before the reviewer');
  // The line uses the space of the task text (test/assistant.test.mjs sends the longest text with it): a task keeps 3500.
  const room = host.ASSISTANT_LIMITS.text - line.length - 2 - LINES.join('\n').length - 2;
  assert.ok(room >= 3500, `the task text keeps ${room} characters`);
});

// Error review of 2026-12-02 (2026-12-01 17:50 and 20:09): an agent sent three edit calls in one step; Auto review denied
// one and the other two ran, so a test file and index.js were left half changed. In a delegated turn and its subagents,
// a second file change call of the same assistant step is refused (dsh runs a file change call alone: its tool/call event,
// with turn and step, is in the log before its pre-execute).
await check('item 12: one file change call per step in a delegated turn', async () => {
  const want = host.DELEGATED_ONE_CHANGE;
  assert.equal(typeof want, 'string', 'index.js exports DELEGATED_ONE_CHANGE');
  assert.doesNotMatch(`Error: ${want}`, /^Error: Auto review (?:denied this tool call|rejected tool ")/, 'not an Auto review denial');
  await damon.registered.get('chat_send').execute({ chat_id: 's-web', text: 'Edit three files.' }, as);
  turn(web, prompts.at(-1).requestId);
  const sub = newAgent('s-web-sub', { cwd: repo, origin: 'subagent', parentSession: 's-web' });
  const userSub = newAgent('s-other-sub', { cwd: repo, origin: 'subagent', parentSession: 's-other' });
  let n = 0;
  /** One call of `agent` in step `st` of turn 7: its tool/call event first (as dsh logs it), then the pre-execute chain. */
  const callIn = async (agent, st, name, args, result) => {
    const callId = `g4-${n++}`;
    emit(agent, 'tool/call', { turn: 7, step: st, callId, name, arguments: JSON.stringify(args) });
    const d = await pre({ name, agent, callId, arguments: args });
    const text = d.kind === 'deny' ? `Error: ${d.reason}` : result ?? 'ok';
    emit(agent, 'tool/result', { turn: 7, step: st, message: { role: 'tool', toolCallId: callId, source: { kind: 'tool', callId }, isError: d.kind === 'deny' || /^Error:/.test(text), content: [{ type: 'text', text }] } });
    return d;
  };
  const stepOf = (agent, st) => emit(agent, 'assistant/message', { turn: 7, step: st, message: { content: [{ type: 'text', text: '' }] } });
  const edit = (f) => ({ file_path: f, old_string: 'x', new_string: 'y' });
  stepOf(web, 1);
  assert.equal((await callIn(web, 1, 'edit', edit('e1.txt'))).kind, 'allow', 'the first change of the step');
  assert.deepEqual(await callIn(web, 1, 'edit', edit('e2.txt')), { kind: 'deny', reason: want }, 'a second edit in the same step');
  assert.deepEqual(await callIn(web, 1, 'write', { file_path: 'e3.txt', content: 'z' }), { kind: 'deny', reason: want }, 'a third call (write)');
  assert.deepEqual(await callIn(web, 1, 'apply_patch', { patch: '*** Begin Patch' }), { kind: 'deny', reason: want }, 'apply_patch');
  assert.deepEqual(await callIn(web, 1, 'str_replace_editor', { command: 'str_replace', path: 'e4.txt' }), { kind: 'deny', reason: want }, 'str_replace_editor');
  assert.equal((await callIn(web, 1, 'str_replace_editor', { command: 'view', path: 'e4.txt' })).kind, 'allow', 'a view is no change');
  assert.equal((await callIn(web, 1, 'read', { file_path: 'e1.txt' })).kind, 'allow', 'a read in the same step');
  assert.equal((await callIn(web, 1, 'bash', { command: 'git diff' })).kind, 'allow', 'a shell call in the same step');
  // No false deny for the common read and test commands of Damon and branch chats in the same step.
  for (const command of ['git status --short', 'git log --oneline -5', 'npm test', 'gh run list --branch fix/x', 'node --check index.js']) {
    assert.equal((await callIn(web, 1, 'bash', { command })).kind, 'allow', `same step: ${command}`);
  }
  assert.equal((await callIn(web, 1, 'mcp__dbhub_shared__execute_sql_promestest', { sql: 'SELECT 1' })).kind, 'allow', 'same step: a read-only SQL call');
  stepOf(web, 2);
  assert.equal((await callIn(web, 2, 'read', { file_path: 'e1.txt' })).kind, 'allow', 'a read first');
  assert.equal((await callIn(web, 2, 'edit', edit('e2.txt'))).kind, 'allow', 'the next step: one change again');
  // 2026-12-01: the first change was denied by Auto review; its siblings did not wait.
  stepOf(web, 3);
  assert.equal((await callIn(web, 3, 'edit', edit('e5.txt'), 'Error: Auto review denied this tool call and it did not run.')).kind, 'allow', 'the denied first call');
  assert.deepEqual(await callIn(web, 3, 'edit', edit('index.js')), { kind: 'deny', reason: want }, 'a sibling of a denied change');
  // A subagent of the delegated chat: the same rule.
  stepOf(sub, 1);
  assert.equal((await callIn(sub, 1, 'edit', edit('s1.txt'))).kind, 'allow', 'subagent: the first change');
  assert.deepEqual(await callIn(sub, 1, 'edit', edit('s2.txt')), { kind: 'deny', reason: want }, 'subagent: a second change');
  // Rule 10 (review 2, P3): a fork's copied events end with a change of the same turn and step; they do not count.
  const fork = newAgent('s-fork-12', { cwd: repo });
  fork.events.push({ seq: 0, type: 'tool/call', data: { turn: 7, step: 1, callId: 'parent-1', name: 'edit', arguments: '{}' } },
    { seq: 1, type: 'tool/result', data: { turn: 7, step: 1, message: { role: 'tool', toolCallId: 'parent-1', source: { kind: 'tool', callId: 'parent-1' }, isError: false, content: [{ type: 'text', text: 'ok' }] } } });
  fork.session.inheritedEventCount = fork.events.length;
  await damon.registered.get('chat_send').execute({ chat_id: 's-fork-12', text: 'Go on in the fork.' }, as);
  turn(fork, prompts.at(-1).requestId);
  assert.equal((await callIn(fork, 1, 'edit', edit('k1.txt'))).kind, 'allow', 'a fork: the copied change of its parent does not count');
  assert.deepEqual(await callIn(fork, 1, 'edit', edit('k2.txt')), { kind: 'deny', reason: want }, 'a fork: its own second change');
  // Error review of 2026-12-05: every subagent gets the rule (a subagent of the assistant chat sent six edits in one step,
  // a subagent of an automation seven), also one of a chat that the user typed in, or one whose parent is not live.
  // Review round 1 (P2): a subagent outside the assistant's tree and the delegated chats gets a reason without the
  // assistant's name.
  const neutral = host.ONE_CHANGE;
  assert.equal(neutral, 'Only one write, edit or apply_patch call runs in one step, and this step already has one. Send the next file change in a new step, after the result of the first. When Auto review denied the first change, stop that step and report the denial and its reason to your parent agent.');
  const damonSub = newAgent('s-damon-sub-12', { cwd: repo, origin: 'subagent', parentSession: 's-damon' });
  const autoSub = newAgent('s-auto-sub-12', { cwd: repo, origin: 'subagent', parentSession: 's-automation-gone' });
  for (const [agent, reason] of [[damonSub, want], [autoSub, neutral], [userSub, neutral]]) {
    stepOf(agent, 1);
    assert.equal((await callIn(agent, 1, 'edit', edit('d1.txt'))).kind, 'allow', `${agent.id}: the first change`);
    assert.equal((await callIn(agent, 1, 'read', { file_path: 'd1.txt' })).kind, 'allow', `${agent.id}: a read in the same step`);
    assert.deepEqual(await callIn(agent, 1, 'edit', edit('d2.txt')), { kind: 'deny', reason }, `${agent.id}: a second change`);
    stepOf(agent, 2);
    assert.equal((await callIn(agent, 2, 'edit', edit('d2.txt'))).kind, 'allow', `${agent.id}: the next step`);
  }
  // Review round 1 (P2, AGENTS.md rule 1): with the Assistant off, a subagent gets no such deny. A second guard instance
  // with its own switch (installDelegatedGuards' assistantId: undefined while the Assistant is off).
  const own = new Map(); let assistantOn;
  host.installDelegatedGuards({ on: (n, f) => { own.set(n, [...(own.get(n) ?? []), f]); }, get: (n) => (n === 'agents' ? { get: (id) => agents.get(id) } : undefined), effect: () => {} },
    () => false, () => false, () => assistantOn);
  const ownPre = (exec) => { const hs = own.get('tools/pre-execute') ?? []; const run = (i) => (i >= hs.length ? Promise.resolve({ kind: 'allow' }) : Promise.resolve(hs[i](exec, () => run(i + 1)))); return run(0); };
  const offCall = async (agent, st, f) => { const callId = `off-${n++}`; emit(agent, 'tool/call', { turn: 8, step: st, callId, name: 'edit', arguments: JSON.stringify(edit(f)) }); return ownPre({ name: 'edit', agent, callId, arguments: edit(f) }); };
  const offSub = newAgent('s-user-sub-off', { cwd: repo, origin: 'subagent', parentSession: 's-other' });
  emit(offSub, 'assistant/message', { turn: 8, step: 1, message: { content: [{ type: 'text', text: '' }] } });
  emit(damonSub, 'assistant/message', { turn: 8, step: 1, message: { content: [{ type: 'text', text: '' }] } });
  for (const agent of [offSub, damonSub]) {
    assert.equal((await offCall(agent, 1, 'o1.txt')).kind, 'allow', `Assistant off, ${agent.id}: the first change`);
    assert.equal((await offCall(agent, 1, 'o2.txt')).kind, 'allow', `Assistant off, ${agent.id}: a second change is not refused`);
  }
  assistantOn = 's-damon';
  assert.deepEqual(await offCall(offSub, 1, 'o3.txt'), { kind: 'deny', reason: neutral }, 'Assistant on: a user chat\'s subagent gets the neutral reason');
  assert.deepEqual(await offCall(damonSub, 1, 'o3.txt'), { kind: 'deny', reason: want }, 'Assistant on: the assistant\'s subagent gets the reason with its name');
  // Not changed: a turn that the user typed (a top-level chat) and the assistant chat.
  for (const agent of [other, damon]) {
    stepOf(agent, 1);
    for (const f of ['u1.txt', 'u2.txt', 'u3.txt']) assert.equal((await callIn(agent, 1, 'edit', edit(join(repo, f)))).kind, 'allow', `${agent.id}: ${f}`);
  }
  // A call without turn and step in its event (an older log shape) and a call that is not in the log: not refused.
  emit(web, 'tool/call', { callId: 'old-1', name: 'edit', arguments: '{}' });
  emit(web, 'tool/call', { callId: 'old-2', name: 'edit', arguments: '{}' });
  assert.equal((await pre({ name: 'edit', agent: web, callId: 'old-2', arguments: edit('o.txt') })).kind, 'allow', 'no turn and step');
  assert.equal((await pre({ name: 'edit', agent: web, callId: 'not-logged', arguments: edit('o.txt') })).kind, 'allow', 'no event');
  // A long log stays fast: the scan stops at the step's assistant message.
  for (let i = 0; i < 50000; i++) web.events.push({ seq: web.events.length, type: 'tool/call', data: { turn: 6, step: 1, callId: `f${i}`, name: 'edit', arguments: '{}' } });
  let step = 3; // each run is a new step: one file change call per step
  const long = await assertFastAsync('a long log is fast', 20, async () => {
    stepOf(web, ++step);
    assert.equal((await callIn(web, step, 'edit', edit('e6.txt'))).kind, 'allow', 'a long log');
  }, 3);
  console.log(`timing: a long log ${long.units.toFixed(2)} of 20 units`);
});

// Error review of 2026-12-01: a subagent of a delegated chat edited docs/features.json 9 more times after Auto review
// denied it, and a subagent of the assistant changed index.js again 6 minutes after a denial. The file lock covers a
// subagent whose parent chain reaches the assistant chat or a delegated chat; the memory and script refusals cover only
// the subagents of a delegated chat (the assistant's own subagents build files in ~/Library/Caches).
// Separate review (P3-4): the lock belongs to the tree (the delegated chat or the assistant chat and all its subagents),
// so the parent and the siblings cannot change a file that a subagent was denied; a message of another agent
// (send_message, also the parent's or the assistant's) does not open it.
await check('item 14: the guards of the subagents', async () => {
  const lock = 'Auto review denied a change of this file in this turn. Stop this step, do not change the file in another way, and do not write the denied content to memory, a plan file or another file. Report the denial and its reason to Damon.';
  const kid = (id, parentSession) => newAgent(id, { cwd: repo, origin: 'subagent', parentSession });
  const webKid = kid('s-web-kid', 's-web'); const webGrandkid = kid('s-web-kid-2', 's-web-kid'); const damonKid = kid('s-damon-kid', 's-damon');
  const otherKid = kid('s-other-kid', 's-other'); const lost = kid('s-lost-kid', 's-gone'); const loop = kid('s-loop', 's-loop-2'); kid('s-loop-2', 's-loop');
  const edit = (agent, file_path) => pre({ name: 'edit', agent, arguments: { file_path, old_string: 'a', new_string: 'c' } });
  const deny = (agent, callId, file_path) => {
    emit(agent, 'tool/call', { name: 'edit', callId, arguments: JSON.stringify({ file_path, old_string: 'a', new_string: 'b' }) });
    emit(agent, 'tool/result', { message: { role: 'tool', toolCallId: callId, source: { kind: 'tool', callId }, isError: true, content: [{ type: 'text', text: 'Error: Auto review denied this tool call and it did not run.' }] } });
  };
  const fromAgent = (agent, senderSessionId) => emit(agent, 'user/message', { content: [{ type: 'text', text: 'Agent x sent a message: go on' }], source: { kind: 'agent-message', form: 'relay', senderSessionId } });
  const memory = (agent) => pre({ name: 'memory_remember', agent, arguments: { text: 'x', scope: 'global' } });
  const script = (agent) => pre({ name: 'bash', agent, arguments: { command: 'node /tmp/probe.mjs' } });
  // A subagent of a delegated chat (and its own subagent): all three guards.
  for (const agent of [webKid, webGrandkid]) {
    assert.equal((await memory(agent)).kind, 'deny', `${agent.id}: memory_remember`);
    assert.equal((await script(agent)).kind, 'deny', `${agent.id}: a scratch script`);
  }
  assert.equal((await edit(webKid, 'a.txt')).kind, 'allow', 'no denial yet');
  deny(webKid, 'k1', 'a.txt');
  assert.deepEqual(await edit(webKid, join(repo, 'a.txt')), { kind: 'deny', reason: lock }, 'the denied file is locked in the subagent');
  assert.equal((await edit(webKid, 'b.txt')).kind, 'allow', 'another file');
  fromAgent(webKid, 's-other');
  assert.equal((await edit(webKid, 'a.txt')).kind, 'deny', 'a message from another agent keeps the lock');
  // P3-4: a message from its parent (send_message) keeps the lock, and the parent and the other chats of the tree cannot
  // change the file (path A: the parent edits it; path B: the parent's message opened the lock).
  fromAgent(webKid, 's-web');
  assert.deepEqual(await edit(webKid, 'a.txt'), { kind: 'deny', reason: lock }, 'a message from its parent (send_message) keeps the lock');
  assert.deepEqual(await edit(web, join(repo, 'a.txt')), { kind: 'deny', reason: lock }, 'the parent cannot change the file that its subagent was denied');
  assert.deepEqual(await edit(webGrandkid, 'a.txt'), { kind: 'deny', reason: lock }, 'another subagent of the tree cannot change it');
  assert.equal((await edit(otherKid, 'a.txt')).kind, 'allow', 'a chat outside the tree');
  // Separate review (P3): a denied apply_patch of a subagent locks each file of its patch for the whole tree.
  const patch = (...fs) => ({ input: `*** Begin Patch\n${fs.map((f) => `*** Update File: ${f}\n@@\n-a\n+b`).join('\n')}\n*** End Patch` });
  const applyPatch = (agent, ...fs) => pre({ name: 'apply_patch', agent, arguments: patch(...fs) });
  emit(webKid, 'tool/call', { name: 'apply_patch', callId: 'kp1', arguments: JSON.stringify(patch('p1.txt', 'p2.txt')) });
  emit(webKid, 'tool/result', { message: { role: 'tool', toolCallId: 'kp1', source: { kind: 'tool', callId: 'kp1' }, isError: true, content: [{ type: 'text', text: 'Error: Auto review denied this tool call and it did not run.' }] } });
  assert.deepEqual(await applyPatch(web, join(repo, 'p2.txt')), { kind: 'deny', reason: lock }, 'the parent cannot patch a file of a patch that its subagent was denied');
  assert.deepEqual(await applyPatch(webGrandkid, 'q.txt', 'p1.txt'), { kind: 'deny', reason: lock }, 'another subagent of the tree: a patch with one locked file');
  assert.deepEqual(await edit(webGrandkid, 'p1.txt'), { kind: 'deny', reason: lock }, 'another subagent of the tree: an edit of a patched file');
  assert.equal((await applyPatch(otherKid, 'p1.txt')).kind, 'allow', 'apply_patch in a chat outside the tree');
  assert.equal((await applyPatch(damonKid, 'p1.txt')).kind, 'allow', "apply_patch in the assistant's tree");
  emit(web, 'user/message', { content: [{ type: 'text', text: 'devam' }], source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' } });
  assert.equal((await edit(webKid, 'a.txt')).kind, 'allow', 'a message that the user typed in the delegated chat opens the lock');
  assert.equal((await applyPatch(webKid, 'p1.txt')).kind, 'allow', 'and the lock of the denied patch');
  assert.equal((await edit(web, 'a.txt')).kind, 'allow', 'for the whole tree');
  // The reverse: a denial of the parent locks the file for its subagents; the assistant's next chat_send opens it.
  deny(web, 'w1', 'b.txt');
  assert.deepEqual(await edit(webKid, 'b.txt'), { kind: 'deny', reason: lock }, 'a subagent cannot change the file that its parent was denied');
  await damon.registered.get('chat_send').execute({ chat_id: 's-web', text: 'Next step.' }, as);
  turn(web, prompts.at(-1).requestId);
  assert.equal((await edit(webKid, 'b.txt')).kind, 'allow', "the assistant's next chat_send opens the lock of the tree");
  // A subagent of the assistant chat: only the file lock.
  assert.equal((await memory(damonKid)).kind, 'allow', "the assistant's subagent keeps memory_remember");
  assert.equal((await pre({ name: 'bash', agent: damonKid, arguments: { command: 'python3 ~/Library/Caches/cp-report/build.py' } })).kind, 'allow', "the assistant's subagent builds files in ~/Library/Caches");
  deny(damonKid, 'd2', 'a.txt');
  assert.deepEqual(await edit(damonKid, 'a.txt'), { kind: 'deny', reason: lock }, "the assistant's subagent: the denied file is locked");
  // P3-4 (the owner's rule: after a refusal, only a new approval that the user types): the assistant's send_message keeps
  // the lock of all its subagents; the assistant chat itself is not locked; the user's next typed message there opens it.
  fromAgent(damonKid, 's-damon');
  assert.deepEqual(await edit(damonKid, 'a.txt'), { kind: 'deny', reason: lock }, 'a message from the assistant (send_message) keeps the lock');
  const damonKid2 = kid('s-damon-kid-2', 's-damon');
  assert.deepEqual(await edit(damonKid2, 'a.txt'), { kind: 'deny', reason: lock }, 'another subagent of the assistant cannot change it');
  assert.equal((await edit(damon, join(repo, 'a.txt'))).kind, 'allow', 'the assistant chat itself is not locked');
  emit(damon, 'user/message', { content: [{ type: 'text', text: 'devam' }], source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' } });
  assert.equal((await edit(damonKid, 'a.txt')).kind, 'allow', "the user's next typed message in the assistant chat opens the lock");
  assert.equal((await edit(damonKid2, 'a.txt')).kind, 'allow', 'for every subagent of the assistant');
  // Not guarded: a subagent of a chat that the user typed in, a parent that is not live, a loop in the headers.
  for (const agent of [otherKid, lost, loop]) {
    assert.equal((await memory(agent)).kind, 'allow', `${agent.id}: memory_remember`);
    assert.equal((await script(agent)).kind, 'allow', `${agent.id}: a scratch script`);
    deny(agent, `${agent.id}-1`, 'a.txt');
    assert.equal((await edit(agent, 'a.txt')).kind, 'allow', `${agent.id}: no lock`);
  }
});

// Error review of 2026-12-01 (G7): two subagent prompts of the assistant had no "Do not guess" line, and a subagent ran
// grep on the vault root. dsh's tools/pre-execute cannot change the arguments (PreToolDecision has no rewrite), so the
// assistant's subagent and subagent_fork calls without the fixed lines are refused with the missing lines.
await check('item 13: the fixed lines in the subagent prompts of the assistant', async () => {
  const VAULT = 'In the assistant folder and in the memory vault, run grep and glob only in a subfolder, never at the folder root; never read a folder named Gizli or Private.';
  // Separate review (P2-1): the assistant's own subagents build files and run scratch scripts in ~/Library/Caches (item 14,
  // the subagent guards), so their third line keeps the /tmp rule and the terminal rule without "run no script from
  // there". Branch tasks (chat_send, chat_new) keep the full line (item 3).
  const CACHES = 'Do not use /tmp for work files. Keep work files in ~/Library/Caches/<task name> and delete only the files that you created there. Read test output in the terminal: do not write it to a log file.';
  // Error review of 2026-12-07: the vault line moved into TASK_LINES (branch chats get it too); it is in SUBAGENT_LINES once.
  const SUB = [LINES[0], LINES[1], CACHES, ...LINES.slice(3)];
  assert.ok(LINES.includes(VAULT), 'the vault line is a task line');
  assert.equal(host.SUBAGENT_LINES.filter((l) => l === VAULT).length, 1, 'the vault line once in SUBAGENT_LINES');
  assert.deepEqual(host.SUBAGENT_LINES, SUB, 'the task lines (the third without the script rule), with the vault line');
  assert.ok(!host.SUBAGENT_LINES.join('\n').includes('run no script'), 'no script rule for the assistant\'s own subagents');
  assert.ok(host.TASK_LINES[2].includes('run no script from there'), 'branch tasks keep the script rule');
  // review-guard-1 (F3): the public package names no folder or gate of one user.
  for (const word of ['~/Damon', 'Belgeler', 'Günlük', 'Hafıza', 'ZTEST']) assert.ok(!host.SUBAGENT_LINES.join('\n').includes(word), `no ${word}`);
  const prompt = sections.get('composer-plus:assistant')?.text({ agent: damon }) ?? '';
  assert.ok(prompt.includes(`End each subagent and subagent_fork prompt with these lines, word for word (a prompt without them is refused):\n${SUB.join('\n')}\n`), 'the assistant section lists the lines');
  const call = (name, prompt, agent = damon) => pre({ name, agent, arguments: { description: 'Rapor', prompt } });
  for (const name of ['subagent', 'subagent_fork']) {
    const d = await call(name, 'Find the newest invoice in Documents/.');
    assert.equal(d.kind, 'deny', `${name}: a prompt without the lines`);
    for (const line of SUB) assert.ok(d.reason.includes(line), `${name}: the reason lists ${line.slice(0, 30)}`);
    const part = await call(name, `Find it.\n${LINES[1]}`);
    assert.ok(!part.reason.includes(LINES[1]) && part.reason.includes(LINES[0]), `${name}: only the missing lines`);
    assert.equal((await call(name, `Find it.\n\n${SUB.join('\n')}`)).kind, 'allow', `${name}: a prompt with every line`);
  }
  // Not checked: a subagent of the assistant (its own subagent call), another chat, another tool.
  const damonKid = agents.get('s-damon-kid') ?? newAgent('s-damon-kid', { cwd: repo, origin: 'subagent', parentSession: 's-damon' });
  assert.equal((await call('subagent', 'Find it.', damonKid)).kind, 'allow', "a subagent's own subagent");
  assert.equal((await call('subagent', 'Find it.', other)).kind, 'allow', 'another chat');
  assert.equal((await pre({ name: 'send_message', agent: damon, arguments: { agent: 'x', message: 'go on' } })).kind, 'allow', 'send_message');
});

// Error review of 2026-12-05: a long subagent started at 04:45 on an approval typed at 17:46 the day before; Auto review
// accepts a typed approval for 12 hours, so it denied a step at 07:29 and the work stayed half done. A relay of an
// approval older than 8 hours gets a note (never a refusal) in the step after the call, once per approval.
await check('item 15: a note for a relayed approval older than 8 hours', async () => {
  const H = 3600000;
  const hhmm = (t) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
  // Review round 1 (P3): the note comes after the call, so it acts on the task that the call started.
  const want = (t) => `Composer Plus → Assistant: the user typed this approval at ${hhmm(t)}, and Auto review stops accepting it at ${hhmm(t + 12 * H)} (12 hours after it was typed). The task that this call started uses that approval: ask the user now for a new approval and relay it to the task, or tell the task to commit its work before ${hhmm(t + 12 * H)}. A task that runs past that time can stop halfway with uncommitted work.`;
  assert.equal(typeof host.relayAgeNote, 'function', 'index.js exports relayAgeNote');
  const now = Date.now();
  assert.equal(host.relayAgeNote([{ time: now - 8 * H, quote: 'a' }], now), undefined, 'exactly 8 hours: no note');
  assert.equal(host.relayAgeNote([{ time: now - 8 * H - 60000, quote: 'a' }, { time: now - H, quote: 'b' }], now)?.text, want(now - 8 * H - 60000), 'the oldest quote counts');
  // Review round 1 (P4): the key is the typed time in ms and the quote, so two approvals of one minute differ.
  assert.notEqual(host.relayAgeNote([{ time: now - 9 * H, quote: 'a' }], now).key, host.relayAgeNote([{ time: now - 9 * H + 1000, quote: 'b' }], now).key, 'two approvals typed in the same minute: two keys');
  const typedAt = (text, ago) => { damon.events.push({ seq: damon.events.length, type: 'user/message', time: Date.now() - ago, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: randomUUID(), clientTimeZone: 'Europe/Istanbul' } } }); return Date.now() - ago; };
  const relay = (sentence) => `Do the step.\nFurkan's approval (exact text, typed by Furkan in the Assistant chat on 2026-12-04): "${sentence}"`;
  const post = (exec, isError) => { const hs = handlers.get('tools/post-execute') ?? []; const run = (i) => (i >= hs.length ? Promise.resolve({ kind: 'accept' }) : Promise.resolve(hs[i](exec, { content: [{ type: 'text', text: isError ? 'Error: no' : 'ok' }], isError }, () => run(i + 1)))); return run(0); };
  let n = 0;
  const send = async (name, args, agent = damon) => {
    const deferred = []; const exec = { name, agent, callId: `age-${n++}`, arguments: args, deferContext: (m) => deferred.push(m) };
    return { exec, decision: await pre(exec), notes: deferred.map((m) => m.content[0].text) };
  };
  const A = 'Onaylıyorum: Composer Plus dalında dört koruma düzeltmesi yapılsın, yalnız yerel commit (canlı değil)';
  const tA = typedAt(A, 9 * H);
  let r = await send('send_message', { agent: 'worker', message: relay(A) });
  assert.equal(r.decision.kind, 'allow', 'an old approval is not refused');
  assert.deepEqual(r.notes, [want(tA)], 'send_message: the note with the typed time and the end of the 12 hours');
  await post(r.exec, false);
  r = await send('send_message', { agent: 'worker', message: relay(A) });
  assert.deepEqual(r.notes, [], 'the same approval again: no second note');
  const B = 'Onaylıyorum: Promes test ortamı dalında hazırlık kontrolü düzeltilsin (canlı değil)';
  const tB = typedAt(B, 10 * H);
  r = await send('subagent', { description: 'İş', prompt: `${relay(B)}\n\n${host.SUBAGENT_LINES.join('\n')}` });
  assert.equal(r.decision.kind, 'allow', 'subagent: allowed');
  assert.deepEqual(r.notes, [want(tB)], 'subagent: the note');
  await post(r.exec, true);
  r = await send('subagent_fork', { description: 'İş', prompt: `${relay(B)}\n\n${host.SUBAGENT_LINES.join('\n')}` });
  assert.deepEqual(r.notes, [want(tB)], 'a denied call dropped the note: the next call gets it');
  await post(r.exec, false);
  r = await send('chat_send', { chat_id: 's-web', text: relay(B) });
  assert.deepEqual(r.notes, [], 'chat_send: the same approval, no second note');
  const C = 'Onaylıyorum: Tether imzası yenilensin (canlı değil)';
  typedAt(C, H);
  r = await send('chat_new', { project: 'acme-web', text: relay(C) });
  assert.deepEqual(r.notes, [], 'a fresh approval (1 hour): no note');
  const D = 'Onaylıyorum: rapor ekranı dalı main\'e alınsın (canlı değil)';
  const tD = typedAt(D, 11 * H);
  r = await send('chat_new', { project: 'acme-web', text: relay(D) });
  assert.deepEqual(r.notes, [want(tD)], 'chat_new: the note');
  r = await send('send_message', { agent: 'worker', message: 'Go on with the tests.' });
  assert.deepEqual(r.notes, [], 'no relay: no note');
  // Review round 1 (P4): two relays of one approval in one step (no result between them): one note.
  const E = 'Onaylıyorum: yazıcı dalı main\'e alınsın (canlı değil)';
  const tE = typedAt(E, 9 * H);
  const r1 = await send('send_message', { agent: 'worker', message: relay(E) });
  const r2 = await send('send_message', { agent: 'other-worker', message: relay(E) });
  assert.deepEqual([r1.notes, r2.notes], [[want(tE)], []], 'the second call of the same step: no second note');
  await post(r1.exec, false); await post(r2.exec, false);
  // Review round 2 (P4): a later post-execute listener blocks the result (Privacy Shield, fail-closed): dsh drops the
  // deferred note, so the next relay of the approval gets it. A listener added after the Host's runs inside its next().
  const F = 'Onaylıyorum: fatura şablonu dalı main\'e alınsın (canlı değil)';
  const tF = typedAt(F, 9 * H);
  let blockOnce = true;
  handlers.get('tools/post-execute').push(async (exec, result, next) => (blockOnce ? (blockOnce = false, { kind: 'block', feedback: 'Privacy Shield blocked tool output (fail-closed).' }) : next()));
  r = await send('send_message', { agent: 'worker', message: relay(F) });
  assert.deepEqual(r.notes, [want(tF)], 'the first relay: the note');
  assert.equal((await post(r.exec, false)).kind, 'block', 'the result is blocked');
  r = await send('send_message', { agent: 'worker', message: relay(F) });
  assert.deepEqual(r.notes, [want(tF)], 'a blocked result dropped the note: the next relay gets it');
  assert.equal((await post(r.exec, false)).kind, 'accept');
  handlers.get('tools/post-execute').pop();
  r = await send('send_message', { agent: 'worker', message: relay(F) });
  assert.deepEqual(r.notes, [], 'after an accepted result: no third note');
  r = await send('send_message', { agent: 'x', message: relay(A) }, web);
  assert.deepEqual(r.notes, [], 'another chat: no note');
});

for (const d of disposers) { try { d?.(); } catch { /* unloaded */ } }
for (const [name, state] of checks) console.log(`${name}: ${state}`);
assert.ok(checks.every(([, state]) => state === 'ok'), 'every item passes');
console.log('assistant task guards: checks passed');
process.exit(0); // the Host's timers (reviews, saves) do not keep the test open
