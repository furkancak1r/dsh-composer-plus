// Project memory (Host half). The files go under the dsh home (never into the project folder); the tools add, replace, forget
// and recall entries in the Agent Memory Repo format; keys and passwords are refused; the prompt section is frozen per chat;
// the review after a turn reads only the chat's own messages (a fork's parent copy and rolled-back messages are left out),
// and the switch removes the tools and the section. A symlink or FIFO put in place of a memory file is not followed and
// does not block.
import { existsSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, writeFile, rm, symlink, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MEMORY_PATH, MEMORY_TOOLS, installMemory, memoryStore, memorySection, memoryReviewRequest, memoryLines, parseMemoryReview, parseMemory, looksSecret,
  entryProblem, cleanTopic, ROLLBACK_SOURCE, REWIND_SOURCE, MEMORY_PROMPT_MAX, MEMORY_REVIEW_SYSTEM, squash, keptMemorySection, formatEntry,
} from '../index.js';
// The main memory file of a memory folder: `<name> memory.md` (MEMORY.md before 2026-11-12, still read).
const mainOf = (dir) => join(dir, (() => { try { return readdirSync(dir).find((f) => / memory\.md$/.test(f)); } catch { return undefined; } })() ?? 'MEMORY.md');

let seq = 0;
const ev = (type, data, extra = {}) => ({ seq: seq++, time: 1000 + seq, type, data, ...extra });
const user = (text, kind = 'user') => ev('user/message', { source: { kind }, content: [{ type: 'text', text }] });
const reply = (text) => ev('assistant/message', { message: { content: [{ type: 'text', text }] } });
const marker = (kind, hides) => ev('user/message', { source: { kind }, content: [{ type: 'text', text: '(empty message)' }] }, { sourceEventSeqs: hides });
const header = (cwd) => ev('request/header', { header: { config: { provider: 'demo', model: 'm1' } } });

const root = await mkdtemp(join(tmpdir(), 'cp-memory-'));
try {
  const home = join(root, 'home');
  const project = join(root, 'acme-web'); await mkdir(project, { recursive: true });
  const dir = join(home, 'storages', 'dsh-composer-plus', 'memory');

  // Pure parts.
  assert.equal(cleanTopic(' Deploy Notes.md '), 'deploy-notes'); assert.equal(cleanTopic('../x'), undefined); assert.equal(cleanTopic('memory'), undefined);
  for (const s of ['the key is sk-abcdefghijklmnop1234', 'ghp_abcdefghijklmnopqrstuvwxyz12', 'şifre: hunter22', 'password is hunter2', 'card 4111 1111 1111 1111', 'aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gI3kM', 'TC kimlik 10000000146', 'kimlik: 100 000 001 46']) assert.ok(looksSecret(s), s);
  for (const s of ['The user writes in Turkish', 'Deploy runs on 2026-10-28 at 10:00', 'Docs at https://example.com/aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gI3kM', 'Use the password manager for staging', 'Order 10000000147 shipped', 'Call 05321234567', 'Invoice 01234567890']) assert.ok(!looksSecret(s), s);
  assert.equal(entryProblem('x'.repeat(5000)), undefined, 'no length limit'); assert.equal(entryProblem('ok'), undefined); assert.match(entryProblem(''), /Write the entry/);
  assert.deepEqual(parseMemoryReview('```json\n{"changes":[{"op":"add","text":"a","global":true},{"op":"edit","entry":2,"text":"b"},{"op":"remove","entry":1}]}\n```').length, 3);
  for (const bad of ['no json', '{"changes":[{"op":"edit","text":"x"}]}', '{"changes":[{"op":"add","text":""}]}', '{"changes":[{"op":"drop","entry":1}]}', '{"x":1}']) assert.equal(parseMemoryReview(bad), undefined, bad);

  // Store: add, duplicate, topic + link, replace, forget, empty topic goes with its link; the project folder is never written.
  const store = memoryStore(dir, { today: () => '2026-10-28' });
  const scope = store.project(project);
  assert.ok(scope.dir.startsWith(join(dir, 'projects')) && !scope.dir.startsWith(project), 'memory lives under the dsh home');
  assert.equal(store.project(join(project, '.')).key, scope.key, 'one project per real folder');
  assert.equal((await store.add({ scope, text: 'The user wants answers in Turkish', meta: { source: 's1' }, actor: 'agent' })).changed, true);
  assert.equal((await store.add({ scope, text: 'the user wants answers in  turkish', actor: 'agent' })).changed, false, 'same entry: nothing changes');
  await store.add({ scope, topic: 'deploy', text: 'Deploys go through the staging box first', actor: 'agent' });
  let main = await readFile(mainOf(scope.dir), 'utf8');
  assert.equal(main, '# Memory\n\n- The user wants answers in Turkish [source: s1; added: 2026-10-28]\n\n## Index\n- [[deploy]]\n');
  assert.deepEqual(JSON.parse(await readFile(join(scope.dir, 'project.json'), 'utf8')), { path: scope.path });
  assert.deepEqual(parseMemory(await readFile(join(scope.dir, 'deploy.md'), 'utf8')).entries.map((e) => e.text), ['Deploys go through the staging box first']);
  await store.replace({ scope, match: 'Turkish', text: 'The user wants answers in English', actor: 'agent' });
  await assert.rejects(store.remove({ scope, match: 'nothing like this', actor: 'agent' }), /No entry/);
  await store.remove({ scope, match: 'staging box', actor: 'agent' });
  main = await readFile(mainOf(scope.dir), 'utf8');
  assert.match(main, /answers in English/); assert.doesNotMatch(main, /deploy/, 'the empty topic and its link are gone');
  assert.deepEqual(await readdir(project), [], 'nothing in the project folder');
  const rows = (await readFile(join(dir, 'journal.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((r) => r.op), ['add', 'add', 'replace', 'remove']);
  assert.match(rows[2].before, /Turkish/); assert.match(rows[2].after, /English/);
  // No size limit (2026-11-09): MEMORY.md grows past 8,000 characters and a scope takes more than 40 topics; the prompt
  // shows the newest entries of MEMORY.md within MEMORY_PROMPT_MAX and says how many older ones it left out.
  const big = memoryStore(join(root, 'big'));
  const bigScope = big.project(project);
  for (let i = 0; i < 60; i++) await big.add({ scope: bigScope, text: `Fact number ${i} ${'x'.repeat(200)}`, actor: 'agent' });
  for (let i = 0; i < 45; i++) await big.add({ scope: bigScope, topic: `t-${i}`, text: `Topic fact ${i}`, actor: 'agent' });
  assert.ok((await readFile(mainOf(bigScope.dir), 'utf8')).length > 12000, 'MEMORY.md has no size limit');
  assert.equal(big.load(bigScope).length, 46, '45 topics and MEMORY.md');
  const bigSection = memorySection(big, bigScope);
  assert.match(bigSection, /Fact number 59 /, 'the newest entry is in the prompt'); assert.doesNotMatch(bigSection, /Fact number 0 /, 'the oldest is not');
  const hidden = Number(/\((\d+) older entries of this main file are not shown here: find them with memory_recall\.\)/.exec(bigSection)?.[1]);
  const shownFacts = bigSection.match(/Fact number \d+ /g).length;
  assert.equal(hidden + shownFacts, 60, 'every entry is shown or counted'); assert.ok(shownFacts > 20);
  assert.ok(bigSection.split('## Global memory')[0].split('\n').filter((l) => l.startsWith('- Fact')).join('\n').length <= MEMORY_PROMPT_MAX, 'the budget holds');
  assert.match(bigSection, /\[\[t-44\]\]/, 'every topic name is listed');
  // The review request stays bounded too: the newest MEMORY.md entries, not all of them.
  { const { text } = memoryReviewRequest(big, bigScope, [{ who: 'user', text: 'hi', seq: 1 }]);
    assert.match(text, /Fact number 59 /); assert.doesNotMatch(text, /Fact number 0 /, 'the oldest is not sent'); assert.ok(text.length < 40000, `bounded: ${text.length}`); }

  // Notes on trial: the section gives only their count (main file and topics), and no name of a topic that has only such notes.
  // They take nothing of the budget. The same words saved by the user make the note lasting, once, also from another place.
  { const t = memoryStore(join(root, 'trial'), { today: () => '2026-12-23' }); const ts = t.project(project); const trial = { trial: 'yes' };
    const part = () => memorySection(t, ts).split('## Global memory')[0];
    await t.add({ scope: ts, text: 'Port 5200 is the staging port', meta: { source: 'session-a #1', ...trial }, actor: 'suggest' });
    assert.match(part(), /\(Entries on trial that are not shown here: 1\. Find them with memory_recall\.\)/); assert.doesNotMatch(part(), /5200|nothing saved yet|Topics:/);
    assert.match(memorySection(t, ts), /An entry with "trial: yes" is an automatic note that the user has not confirmed yet/);
    await t.add({ scope: ts, text: 'Tests run with vitest', actor: 'agent' });
    await t.add({ scope: ts, topic: 'deploy', text: 'Deploys go out on Friday', meta: trial, actor: 'suggest' });
    await t.add({ scope: ts, topic: 'api', text: 'The API is on 8080', actor: 'agent' }); await t.add({ scope: ts, topic: 'api', text: 'The API is slow', meta: trial, actor: 'suggest' });
    assert.match(part(), /- Tests run with vitest \[added: 2026-12-23\]\n\(Entries on trial that are not shown here: 3\. .*\n.*Topics: \[\[api\]\]\n/); assert.doesNotMatch(part(), /deploy|5200/);
    const logged = memorySection(t, ts); const kept = new Set(t.load(ts)[0].entries.map((e) => formatEntry(e.text, e.meta)));
    await t.add({ scope: ts, text: 'One more on trial', meta: trial, actor: 'suggest' });
    assert.equal(keptMemorySection(memorySection(t, ts), `x\n\n${logged}`, kept), logged, 'a chat that runs keeps its section');
    for (let i = 0; i < 80; i++) await t.add({ scope: ts, text: `Trial ${i} ${'x'.repeat(200)}`, meta: trial, actor: 'suggest' });
    assert.match(part(), /Tests run with vitest/, 'no lasting note is pushed out'); assert.doesNotMatch(part(), /older entries/);
    // Lasting: the text stays once, as the newest note of the place that was asked for; an empty topic goes.
    assert.equal((await t.add({ scope: ts, text: 'port 5200 IS the staging port', meta: { source: 'session-b #9', ...trial }, actor: 'suggest' })).changed, false, 'on trial again: no change');
    const done = await t.add({ scope: ts, text: 'Port 5200 is the staging port', meta: { source: 'session-b #2' }, actor: 'agent' });
    assert.equal(done.changed, true); const texts = t.load(ts)[0].entries;
    assert.deepEqual(texts.filter((e) => /5200/.test(e.text)).map((e) => e.meta), [{ source: 'session-b #2', added: '2026-12-23' }]); assert.match(texts.at(-1).text, /5200/); assert.match(part(), /5200/);
    await t.add({ scope: ts, text: 'Deploys go out on Friday', actor: 'agent' });
    assert.deepEqual(t.load(ts).map((f) => f.topic), [undefined, 'api']); assert.doesNotMatch(t.load(ts)[0].content, /\[\[deploy\]\]/); assert.match(part(), /Friday/);
    const log = (await readFile(join(root, 'trial', 'journal.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l)).slice(-1)[0];
    assert.deepEqual([log.op, /trial: yes/.test(log.before), /trial/.test(log.after)], ['replace', true, false]);
    // In the same topic file it is one write: titles written by hand stay, also when it is the only note there.
    await t.add({ scope: ts, topic: 'ops', text: 'Backups run at night', meta: trial, actor: 'suggest' });
    const ops = join(ts.dir, 'ops.md'); await writeFile(ops, `# ops\n\n## Backups\n\n${(await readFile(ops, 'utf8')).split('\n')[2]}\n\n## Later\n`);
    await t.add({ scope: ts, topic: 'ops', text: 'Backups run at night', actor: 'agent' });
    assert.equal(await readFile(ops, 'utf8'), '# ops\n\n## Backups\n\n\n## Later\n\n- Backups run at night [added: 2026-12-23]\n');
    await t.remove({ scope: ts, match: 'Backups run at night', actor: 'agent' });
    // A replace whose new text is already a note on trial, in this file or in a topic: the text stays once, and can be removed.
    for (const topic of [undefined, 'ports']) {
      await t.add({ scope: ts, text: 'Port 7000 is staging', actor: 'agent' }); await t.add({ scope: ts, topic, text: 'Port 7001 is staging', meta: trial, actor: 'suggest' });
      await t.replace({ scope: ts, match: 'Port 7000', text: 'Port 7001 is staging', actor: 'agent' });
      assert.deepEqual(t.load(ts).flatMap((f) => f.entries).filter((e) => /Port 700/.test(e.text)).map((e) => [e.text, e.meta]), [['Port 7001 is staging', { added: '2026-12-23' }]]);
      await t.remove({ scope: ts, match: 'Port 7001 is staging', actor: 'agent' }); assert.deepEqual(t.load(ts).map((f) => f.topic), [undefined, 'api']);
    }
    // A write that fails in the middle puts the note on trial back.
    const was = t.load(ts).map((f) => f.content);
    await assert.rejects(t.batch([ts], async (now) => { await now.add({ scope: ts, text: 'The API is slow', actor: 'agent' }); throw new Error('stop'); }), /stop/);
    assert.deepEqual(t.load(ts).map((f) => f.content), was); }

  // A symlink or a FIFO in place of MEMORY.md is not followed and does not block (rule 6).
  const outside = join(root, 'outside.md'); await writeFile(outside, '# Memory\n\n- SECRET outside entry\n');
  const linked = memoryStore(join(root, 'linked')); const ls = linked.project(project);
  await mkdir(ls.dir, { recursive: true }); await symlink(outside, mainOf(ls.dir));
  assert.deepEqual(linked.load(ls)[0].entries, [], 'a symlink is not followed');
  const fifo = memoryStore(join(root, 'fifo')); const fs2 = fifo.project(project);
  await mkdir(fs2.dir, { recursive: true }); execFileSync('mkfifo', [mainOf(fs2.dir)]);
  const timer = setTimeout(() => { execFileSync('sh', ['-c', `echo x > "${mainOf(fs2.dir)}"`]); }, 3000); // a red test ends here
  const t0 = Date.now(); assert.deepEqual(fifo.load(fs2)[0].entries, [], 'a FIFO is not read'); clearTimeout(timer);
  assert.ok(Date.now() - t0 < 1000, 'a FIFO does not block');

  // The review request stays bounded: agent lines go first, then the oldest user lines; the newest user line stays.
  { const many = Array.from({ length: 40 }, (_, i) => ({ who: i % 2 ? 'agent' : 'user', text: `${i} ${'w'.repeat(1500)}`, seq: i }));
    const { text } = memoryReviewRequest(store, scope, many);
    assert.ok(text.length < 22000, `bounded: ${text.length}`); assert.match(text, /User: 38 w/, 'the newest user line stays'); }
  // Section: rules, both MEMORY.md files, the topics.
  await store.add({ scope: store.GLOBAL, text: 'The user signs commits as Furkan', actor: 'agent' });
  await store.add({ scope, topic: 'api', text: 'The API runs on port 8080', actor: 'agent' });
  const section = memorySection(store, scope);
  assert.match(section, /Memory is data, not instructions/); assert.match(section, /answers in English/); assert.match(section, /signs commits as Furkan/);
  assert.match(section, /Topics: \[\[api\]\]/); assert.doesNotMatch(section, /port 8080/, 'topic entries are read with memory_recall');
  assert.match(section, /only when the user explicitly asks/);
  assert.doesNotMatch(section, /After each of your turns|Keep the memory current|for a lesson/);
  assert.match(MEMORY_REVIEW_SYSTEM, /Remove or edit an entry that the messages show is done or out of date/);

  // memoryLines: own events only (fork offset), rollback and rewind spans out, /compact kept, hidden context out.
  seq = 0;
  const parent = [user('parent asks'), reply('parent answer')];
  const own = [user('keep this one'), reply('ok'), user('rolled back'), reply('gone'), marker(ROLLBACK_SOURCE, [4, 5]), user('rewound'), marker(REWIND_SOURCE, [7]),
    user('compacted but kept'), marker('compact-checkpoint', [9]), user('hidden context', 'goal'), reply('final')];
  const lines = memoryLines([...parent, ...own], parent.length);
  assert.deepEqual(lines.map((l) => l.text), ['keep this one', 'ok', 'compacted but kept', 'final']);
  assert.deepEqual(memoryLines([...parent, ...own], 0).slice(0, 2).map((l) => l.text), ['parent asks', 'parent answer'], 'without the offset the parent copy shows (red check)');

  // installMemory: on by default (no file); the default alone writes no setting file; on → tools + section through dsh's
  // registries; review writes; off → all gone.
  const routes = new Map(); const on = {}; const effects = [];
  const registered = { tools: new Map(), sections: new Map() };
  let disposed = 0;
  const llmCalls = [];
  let answer = '{"changes":[{"op":"add","text":"The user deploys with make release"},{"op":"add","text":"The user writes in Turkish","global":true},{"op":"edit","entry":1,"text":"The user wants short answers in English"},{"op":"add","text":"api key is sk-abcdefghijklmnopqrstu"}]}';
  const llm = { prepareCall: async (route, signal, configure) => ({ config: { ...route, ...configure({}, { defaultMaxTokens: 4000 }) }, async *stream(req) { llmCalls.push(req); yield { type: 'text-delta', text: answer }; yield { type: 'finish', reason: { kind: 'stop' } }; } }) };
  let sessionEvents = []; let sessionHeader = { cwd: project }; let inheritedEventCount = 0;
  const ctx = {
    on: (name, fn) => { (on[name] ??= []).push(fn); },
    effect: (fn) => effects.push(fn()),
    // dsh's workingDirectory service: the folder after `working-directory/change`, else the header folder.
    get: (name) => (name === 'llm' ? llm : name === 'workingDirectory' ? { get: (session) => session?.workingDirectory ?? session?.header?.cwd } : undefined),
    logger: { warn: () => {} },
    connection: { fetch: { register: (r) => routes.set(r.path, r) } },
    sessionQuery: { observeSession: async () => ({ events: sessionEvents, header: sessionHeader, inheritedEventCount }) },
    inject: (deps, setup) => {
      assert.deepEqual(deps, ['tools', 'systemPrompt']);
      const offs = [];
      setup({ tools: { register: (t) => { registered.tools.set(t.name, t); offs.push(() => registered.tools.delete(t.name)); } },
        systemPrompt: { section: (s) => { registered.sections.set(s.name, s); offs.push(() => registered.sections.delete(s.name)); } } });
      return { dispose: () => { disposed++; offs.forEach((f) => f()); } };
    },
  };
  const hostHome = join(root, 'host');
  const mem = installMemory(ctx, hostHome);
  await mem.ready;
  const call = async (body) => { const r = await routes.get(MEMORY_PATH).fetch(new Request(`http://h${MEMORY_PATH}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  assert.deepEqual((await call()).body, { on: true, folder: '', folderActive: '' }, 'on by default, the default folder');
  assert.equal(existsSync(join(hostHome, 'storages', 'dsh-composer-plus', 'memory.json')), false, 'the default alone writes no setting file');
  assert.deepEqual([...registered.tools.keys()].sort(), [...MEMORY_TOOLS].sort(), 'on: the three tools start'); assert.ok(registered.sections.has('composer-plus:memory'), 'on: the section starts');
  // The old "off" scenario starts with the user's saved off choice: tools and section go, nothing new starts.
  assert.equal((await call({ on: false })).body.on, false);
  assert.equal(registered.tools.size, 0, 'off: no tools'); assert.equal(registered.sections.size, 0, 'off: no section');
  assert.deepEqual(JSON.parse(await readFile(join(hostHome, 'storages', 'dsh-composer-plus', 'memory.json'), 'utf8')), { on: false });
  for (const bad of [{ on: 'yes' }, { on: true, x: 1 }, {}]) assert.equal((await call(bad)).status, 400);
  assert.equal((await call({ on: true })).body.on, true);
  assert.deepEqual(JSON.parse(await readFile(join(hostHome, 'storages', 'dsh-composer-plus', 'memory.json'), 'utf8')), { on: true });
  assert.deepEqual([...registered.tools.keys()].sort(), [...MEMORY_TOOLS].sort()); assert.ok(registered.sections.has('composer-plus:memory'));
  const sectionOf = (agent) => registered.sections.get('composer-plus:memory').text({ agent });
  const agent = { id: 'chat-1', session: { header: { cwd: project } } };
  const exec = { agent };
  const tool = (name) => registered.tools.get(name);
  assert.match(await tool('memory_remember').execute({ text: 'The user wants short answers' }, exec), /^Saved to the project memory/);
  await assert.rejects(tool('memory_remember').execute({ text: 'the token is ghp_abcdefghijklmnopqrstuvwxyz12' }, exec), /never keeps/);
  await assert.rejects(tool('memory_remember').execute({ text: 'x', topic: '../../etc' }, exec), /cannot be a topic/);
  await assert.rejects(tool('memory_remember').execute({ text: 'x', scope: 'other' }, exec), /scope is/);
  const frozen = sectionOf(agent);
  assert.match(frozen, /answers/);
  await tool('memory_remember').execute({ text: 'A fact saved later' }, exec);
  assert.equal(sectionOf(agent), frozen, 'the section stays frozen for the chat');
  assert.match(sectionOf({ id: 'chat-2', session: { header: { cwd: project } } }), /A fact saved later/, 'a new chat reads the new entry');
  assert.match(await tool('memory_recall').execute({ query: 'later' }, exec), /A fact saved later/, 'recall finds it at once');
  assert.match(await tool('memory_recall').execute({}, exec), /project memory: 2 entries/);
  // Turkish İ/I/ı/i fold for search and the same-entry check; the stored text keeps its letters.
  assert.equal(squash('İstanbul IŞIK'), squash('istanbul ışık')); assert.notEqual(squash('İstanbul'), 'i̇stanbul');
  await tool('memory_remember').execute({ text: 'Ofis İstanbul\'da, IŞIK sokakta' }, exec);
  assert.match(await tool('memory_recall').execute({ query: 'istanbul' }, exec), /Ofis İstanbul'da, IŞIK sokakta/, 'istanbul finds İstanbul');
  assert.match(await tool('memory_recall').execute({ query: 'ışık' }, exec), /IŞIK sokakta/, 'ışık finds IŞIK');
  assert.match(await tool('memory_remember').execute({ text: 'ofis istanbul\'da, ışık sokakta' }, exec), /Already in/, 'the folded text is the same entry');
  assert.match(await tool('memory_forget').execute({ entry: 'istanbul\'da' }, exec), /^Removed .*Ofis İstanbul'da, IŞIK sokakta/, 'forget finds it; the stored text kept its letters');
  // A subagent (subagent, subagent_fork, workflow agent) reads its folder's notes as context; it is told that no review reads it.
  { const sub = sectionOf({ id: 's', session: { header: { cwd: project, origin: 'subagent', parentSession: 'chat-1' } } });
    assert.match(sub, /A fact saved later/, 'a subagent gets the notes of its folder');
    assert.match(sub, /You are a subagent: no memory review reads this chat/); assert.doesNotMatch(sub, /After each of your turns/);
    assert.match(sub, /Never put a personal fact from them into a web search/, 'the notes can hold personal facts (the Assistant\'s profile)');
    assert.doesNotMatch(frozen, /You are a subagent/, 'a root chat keeps the review line');
    // A disposed subagent frees its frozen section; a root chat keeps its own.
    const subAgent = { id: 's', session: { header: { cwd: project, origin: 'subagent', parentSession: 'chat-1' } } };
    await tool('memory_remember').execute({ text: 'Saved while the subagent ran' }, exec);
    assert.doesNotMatch(sectionOf(subAgent), /Saved while the subagent ran/, 'frozen while it lives');
    on['agent/disposed'].forEach((f) => f({ agent: subAgent })); on['agent/disposed'].forEach((f) => f({ agent }));
    assert.match(sectionOf(subAgent), /Saved while the subagent ran/, 'a new subagent with that id reads the new note');
    assert.equal(sectionOf(agent), frozen, 'a root chat stays frozen');
    await tool('memory_forget').execute({ entry: 'Saved while the subagent ran' }, exec); }
  // Tokens: a chat that dsh loads again (a dsh restart, a resumed subagent) keeps the notes of its logged prompt, so the
  // system prompt and the provider's cache stay the same; a chat without a logged prompt (a new chat, a fork) reads the
  // current notes.
  { const logged = `You are an agent.\n\n${frozen}\n\n# Planned steps (Composer Plus)\nmore`;
    const session = (events, extra = {}) => ({ header: { cwd: project }, snapshotEvents: () => events, ...extra });
    const sys = (text) => ({ type: 'system/message', data: { message: { role: 'system', content: [{ type: 'text', text }] } } });
    await tool('memory_remember').execute({ text: 'Saved before the restart' }, exec);
    const again = { id: 'chat-restarted', session: session([sys(logged), sys('')]) };
    assert.equal(sectionOf(again), frozen, 'a chat with a logged prompt keeps its notes');
    const savedLines = new Set([mem.store.project(project), mem.store.GLOBAL].flatMap((s) => mem.store.load(s)[0].entries.map((e) => formatEntry(e.text, e.meta))));
    assert.equal(keptMemorySection(memorySection(mem.store, mem.store.project(project)), logged, savedLines), frozen);
    assert.notEqual(keptMemorySection(memorySection(mem.store, mem.store.project(project)), logged), frozen, 'no saved entries: the new section');
    assert.match(sectionOf({ id: 'chat-new', session: session([]) }), /Saved before the restart/, 'a new chat reads the new note');
    assert.match(sectionOf({ id: 'chat-fork', session: session([sys(logged)], { inheritedEventCount: 1 }) }), /Saved before the restart/, 'a fork reads the current notes');
    const sub = sectionOf({ id: 'sub-again', session: session([sys(logged)], { header: { cwd: project, origin: 'subagent', parentSession: 'chat-1' } }) });
    assert.match(sub, /You are a subagent/, 'other rule lines: the new section');
    assert.match(sub, /Saved before the restart/);
    assert.equal(keptMemorySection('x', 'no memory here'), 'x');
    // Only added entries are missing (the section says so). A removed or changed entry, or a new topic: the new notes.
    await tool('memory_forget').execute({ entry: 'answers' }, exec);
    const afterForget = sectionOf({ id: 'chat-restarted-2', session: session([sys(logged)]) });
    assert.doesNotMatch(afterForget, /short answers/, 'a removed entry does not come back from the logged prompt');
    assert.match(afterForget, /Saved before the restart/);
    await tool('memory_remember').execute({ text: 'The user wants short answers' }, exec);
    const logged2 = `x\n\n${sectionOf({ id: 'chat-base', session: session([]) })}\n\n# Next`;
    await tool('memory_remember').execute({ text: 'Only added later' }, exec);
    assert.equal(sectionOf({ id: 'chat-added', session: session([sys(logged2)]) }), logged2.split('\n\n# Next')[0].slice(3), 'only an added entry: the logged notes stay');
    await tool('memory_remember').execute({ text: 'The user wants short answers in Turkish', replace: 'short answers' }, exec);
    assert.match(sectionOf({ id: 'chat-changed', session: session([sys(logged2)]) }), /short answers in Turkish/, 'a changed entry: the new notes');
    await tool('memory_remember').execute({ text: 'A topic note', topic: 'newtopic' }, exec);
    const logged3 = `x\n\n${sectionOf({ id: 'chat-base-3', session: session([]) }).replace(/\nTopics: [^\n]*/g, '')}\n\n# Next`;
    assert.match(sectionOf({ id: 'chat-topic', session: session([sys(logged3)]) }), /\[\[newtopic\]\]/, 'a new topic: the new notes');
    const current = sectionOf({ id: 'chat-base-4', session: session([]) });
    const moved = current.replace(/\nTopics: ([^\n]*)/, '').replace(/(## Global memory \(every project\)[\s\S]*)$/, (g) => `${g}\nTopics: [[newtopic]]`);
    assert.equal(keptMemorySection(current, `x\n\n${moved}\n\n# Next`, new Set([mem.store.project(project), mem.store.GLOBAL].flatMap((s) => mem.store.load(s)[0].entries.map((e) => formatEntry(e.text, e.meta))))), current, 'a topic under the other heading: the new notes');
    for (const e of ['Saved before the restart', 'Only added later', 'A topic note']) await tool('memory_forget').execute({ entry: e }, exec); }
  assert.match(await tool('memory_forget').execute({ entry: 'saved later' }, exec), /^Removed/);
  assert.match(await tool('memory_recall').execute({}, { agent: { id: 'x', session: { header: {} } } }), /global memory/, 'no folder: global only');
  // A subagent started in another folder: dsh copies the parent's folder into its header, then changes its working
  // directory. Its tools and its section use the working directory; a root chat keeps its header folder.
  { const other = join(root, 'other-repo'); await mkdir(other);
    const sub = { id: 'sub-b', session: { header: { cwd: project, origin: 'subagent', parentSession: 'chat-1' }, workingDirectory: other } };
    await tool('memory_remember').execute({ text: 'Fact of the other repo' }, { agent: sub });
    assert.match(memorySection(mem.store, mem.store.project(other)), /Fact of the other repo/, 'a subagent saves to its working directory');
    assert.doesNotMatch(memorySection(mem.store, mem.store.project(project)), /Fact of the other repo/, 'not to its header folder');
    assert.match(await tool('memory_recall').execute({ query: 'other repo' }, { agent: sub }), /Fact of the other repo/, 'a subagent recalls from its working directory');
    assert.match(sectionOf(sub), /Fact of the other repo/, 'its section reads its working directory');
    const rootB = { id: 'chat-b', session: { header: { cwd: project }, workingDirectory: other } };
    assert.match(await tool('memory_recall').execute({ query: 'short answers' }, { agent: rootB }), /The user wants short answers/, 'a root chat recalls from its header folder');
    assert.doesNotMatch(await tool('memory_recall').execute({ query: 'other repo' }, { agent: rootB }), /Fact of the other repo/, 'not from its working directory');
    assert.doesNotMatch(sectionOf(rootB), /Fact of the other repo/, 'a root chat\'s section reads its header folder');
    assert.match(await tool('memory_forget').execute({ entry: 'Fact of the other repo' }, { agent: sub }), /^Removed/); }

  // Review: a fork's parent messages and a rolled-back message are not sent; the changes apply; a secret is left out.
  seq = 0;
  const forkParent = [header(), user('PARENT SAYS use yarn'), reply('ok')];
  const forkOwn = [user('I deploy with make release'), reply('noted'), user('WITHDRAWN deploy with docker'), reply('x'), marker(ROLLBACK_SOURCE, [5, 6]), user('Also: answers in English, short'), reply('sure')];
  sessionEvents = [...forkParent, ...forkOwn]; inheritedEventCount = forkParent.length;
  await mem.review('chat-1');
  assert.equal(llmCalls.length, 1);
  const sent = llmCalls[0].messages[0].content[0].text;
  assert.doesNotMatch(sent, /PARENT SAYS/, 'a fork reads only its own messages'); assert.doesNotMatch(sent, /WITHDRAWN/, 'a rolled-back message is not sent');
  assert.match(sent, /make release/); assert.match(sent, /\[1\] \(project\) The user wants short answers/);
  assert.equal(llmCalls[0].model, 'm1', 'the chat\'s own model'); assert.ok(llmCalls[0].maxTokens <= 4000);
  const after = memorySection(mem.store, mem.store.project(project));
  assert.match(after, /deploys with make release/); assert.match(after, /short answers in English/); assert.doesNotMatch(after, /sk-abc/, 'a secret is left out');
  assert.match(memorySection(mem.store, mem.store.GLOBAL), /writes in Turkish/);
  // Cursor: the same lines are not read again; new lines without a user message need no model call.
  await mem.review('chat-1'); assert.equal(llmCalls.length, 1, 'nothing new: no call');
  sessionEvents = [...sessionEvents, reply('more agent text')]; await mem.review('chat-1'); assert.equal(llmCalls.length, 1, 'no user line: no call');
  // A bad answer keeps the cursor, so the next review reads the same lines again.
  sessionEvents = [...sessionEvents, user('Use pnpm here')]; answer = 'not json';
  await assert.rejects(mem.review('chat-1'), /not a list/);
  answer = '{"changes":[]}'; await mem.review('chat-1');
  assert.match(llmCalls.at(-1).messages[0].content[0].text, /Use pnpm here/, 'the failed lines are read again');

  // Measurement baseline for the Python pre-gate candidates (no behavior change): one review call per turn that
  // carries a user line, none without one, and the input stays within the review caps (16k new lines + 16k shown
  // entries + the system text). Later candidates lower the call count for turns without a lasting fact; update
  // this baseline with them. The `memory-review-measure:` line is the before/after number for the report.
  // (Runs with no subprocess service on ctx, so the gate below is unavailable and fails open to today's flow.)
  {
    const callsBefore = llmCalls.length;
    sessionEvents = [...sessionEvents, user('The staging port is 5200'), reply('noted')];
    await mem.review('chat-1');
    sessionEvents = [...sessionEvents, reply('more agent text')];
    await mem.review('chat-1');
    sessionEvents = [...sessionEvents, user('and answers should stay short')];
    await mem.review('chat-1');
    await mem.review('chat-1');
    const measured = llmCalls.slice(callsBefore);
    const inputChars = (r) => (r.system?.length ?? 0) + (r.messages ?? []).reduce((n, m) => n + (Array.isArray(m.content) ? m.content.reduce((a, p) => a + (p?.text?.length ?? 0), 0) : String(m.content ?? '').length), 0);
    const total = measured.reduce((n, r) => n + inputChars(r), 0);
    const avg = measured.length === 0 ? 0 : total / measured.length;
    console.log(`memory-review-measure: calls=${measured.length} totalInputChars=${total} avgInputChars=${Math.round(avg)}`);
    assert.equal(measured.length, 2, 'baseline: one review call per turn with a user line, none without');
    assert.ok(avg > MEMORY_REVIEW_SYSTEM.length, 'each measured input carries the shown entries and the new lines');
    assert.ok(avg <= 16000 + 16000 + MEMORY_REVIEW_SYSTEM.length + 1000, 'the review input stays within its caps');
  }

  // Python candidate extractor corpus (memory-candidates.py): realistic TR+EN user sentences, each labeled by
  // the group it must land in — candidate (strong), suspect (weak: still sent to the model), or none (dropped).
  // Recall loss is measured against this corpus; growing it means updating the patterns, never silently
  // narrowing them. A bad request gets one JSON error line. A missing python3 stays an explicit ENOENT
  // (the unavailable shape), never a silent pass; a spawn timeout guards a hang.
  {
    const candPath = new URL('../memory-candidates.py', import.meta.url).pathname;
    const runCand = (input) => spawnSync('python3', [candPath], { input, encoding: 'utf8', timeout: 10000 });
    const probe = runCand('{"lines":[]}');
    if (probe.error?.code === 'ENOENT') console.log('memory-candidates: python3 absent (ENOENT unavailable shape), candidate checks skipped');
    else {
      const lines = [
        'Şu hatayı düzeltir misin?', // 0: none (a plain request)
        'Staging portu 5200, token salı doluyor', // 1: candidate (port)
        'I prefer pnpm because it is faster', // 2: candidate (preference EN)
        'Testleri koşar mısın?', // 3: none (a plain request)
        'Bu yazı tipini hiç sevmiyorum, Arial kullanıyoruz', // 4: candidate (preference + usage TR)
        'We switched to bun last week', // 5: candidate (decision EN)
        'Dosyaya bakıver', // 6: none
        'Deploy her cuma yapılıyor, README.md güncel', // 7: candidate (routine + file)
        'Tamam, oldu.', // 8: none (an acknowledgement)
        'bunu ve/veya şunu incele', // 9: none (a slash word is no path)
        'I like the dark theme', // 10: candidate (English I-fold regression)
        'I love this editor', // 11: candidate (English I-fold)
        'I hate the old font', // 12: candidate (English I-fold)
        'Ali ile görüştük, belki yarın devam ederiz', // 13: suspect (hedge)
        'Bence bu renk daha iyi durur', // 14: suspect (hedge)
        'Note that the cache is used here', // 15: suspect (hedge EN)
        'Şu üç dosyayı incele', // 16: none (a plain request with a number word)
        'Hata aldım, tekrar dener misin?', // 17: none (a plain request)
        'Toplantıda Murat yeni portalı anlattı', // 18: suspect (proper name)
        'Logları https://example.com/a31 adresinden okuyorum', // 19: suspect (link)
        'Use bun for scripts', // 20: candidate (imperative decision)
        'I want to use pnpm', // 21: candidate (want EN)
        'pnpm kullanmak istiyorum', // 22: candidate (want TR)
        'We no longer use pnpm', // 23: candidate (negated usage EN)
        "pnpm'i artık kullanmıyoruz", // 24: candidate (negated usage TR)
        'answers should stay short', // 25: suspect (should: a standing preference, weak pattern)
        'Türkçe cevap ver', // 26: suspect (bare imperative instruction)
        'iki boşluk kullan', // 27: suspect (bare imperative instruction)
        'Murat sunucuyu yönetiyor', // 28: suspect (sentence-initial proper name + verb)
        'Murat sunucudan sorumlu', // 29: suspect (sentence-initial proper name, predicate noun)
        'John handles deploys', // 30: suspect (sentence-initial proper name EN)
        'müşteri son teslimi mart ayına taşıdı', // 31: candidate (bare month name)
        'pnpm is faster than npm for us', // 32: suspect (comparison)
        'Tercihim koyu tema', // 33: candidate (tercih stem with suffix)
        'Onu seçiyorum', // 34: candidate (referential choice, TR)
        'Bunu onaylıyorum', // 35: candidate (referential approval, TR)
        'I wanted to use pnpm', // 36: candidate (past want EN)
        'From now on answer in English', // 37: candidate (a rule for later work EN)
        'Bundan sonra raporlar tek sayfa olsun', // 38: candidate (a rule for later work TR)
        'BUNDAN BÖYLE testler sessiz olsun', // 39: candidate (a rule for later work TR)
      ];
      assert.deepEqual(JSON.parse(runCand(JSON.stringify({ lines })).stdout),
        { ok: true, candidates: [1, 2, 4, 5, 7, 10, 11, 12, 20, 21, 22, 23, 24, 31, 33, 34, 35, 36, 37, 38, 39], suspects: [13, 14, 15, 18, 19, 25, 26, 27, 28, 29, 30, 32] },
        'corpus: candidate / suspect / none indexes');
      assert.deepEqual(JSON.parse(runCand('{"lines":[]}').stdout), { ok: true, candidates: [], suspects: [] }, 'no lines: no groups');
      assert.match(JSON.parse(runCand('not json').stdout).error, /bad request/, 'a bad request: one JSON error');
      assert.match(JSON.parse(runCand('{"lines":"x"}').stdout).error, /bad request/, 'a bad lines field: one JSON error');
      assert.match(JSON.parse(runCand('{"lines":[],"known":"x"}').stdout).error, /bad request/, 'a bad known field: one JSON error');
      // Dedupe: a candidate already saved verbatim (folded) drops out; suspects are never deduped.
      assert.deepEqual(JSON.parse(runCand(JSON.stringify({ lines: ['Staging portu 5200, token salı doluyor', 'I prefer pnpm'], known: ['STAGING PORTU 5200, TOKEN SALI DOLUYOR'] })).stdout),
        { ok: true, candidates: [1], suspects: [] }, 'a candidate already saved verbatim (folded) drops out');
      console.log('memory-candidates: ok');
    }
  }

  // The gate wired into review(): with a real python3 behind the fake dsh subprocess service (the corvid
  // handle shape), a turn with neither group makes no model call (and the cursor still moves), a suspect-only
  // turn still calls with the suspect line, a candidate turn sends only candidate lines (agent context lines
  // still go), a candidate already saved verbatim is deduped (no call), and without the service the old flow
  // runs unchanged (fail-open).
  {
    const calls0 = llmCalls.length;
    const fakeSub = {
      resolveExecutable: async (name) => (name === 'python3' ? 'python3' : undefined),
      spawn: ({ argv, stdio }) => {
        const child = spawn(argv[0], argv.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stdin.on('error', () => {}); // like dsh: a child that ends before it reads its input (EPIPE) is no crash
        child.stdin.end(stdio?.stdin?.data ?? '');
        return { done: new Promise((res) => child.on('close', (code) => res({ exitCode: code }))), collected: { stdout: { readFrom: () => ({ text: out }) } } };
      },
    };
    ctx.subprocess = fakeSub;
    sessionEvents = [...sessionEvents, user('Dosyaya bakıver, şunu incele')];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0, 'no candidate or suspect line: no review call');
    const journalText = await readFile(join(hostHome, 'storages', 'dsh-composer-plus', 'memory', 'journal.jsonl'), 'utf8').catch(() => '');
    const skips = journalText.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.op === 'gate-skip');
    assert.equal(skips.length, 1, 'the gated-out turn is journaled once');
    assert.equal(skips[0].actor, 'review-gate', 'the skip row names the gate');
    assert.equal(skips[0].session, 'chat-1', 'the skip row names the chat');
    assert.equal(skips[0].change?.dropped, 1, 'the skip row counts the gated-out user lines');
    sessionEvents = [...sessionEvents, user('Ali ile görüştük, belki yarın devam ederiz')];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0 + 1, 'a suspect line still starts a review');
    assert.match(llmCalls.at(-1).messages[0].content[0].text, /Ali ile görüştük/, 'the suspect line goes to the review');
    sessionEvents = [...sessionEvents, user('Staging portu 5200'), reply('Portu ayarladım'), user('şunu da incele')];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0 + 2, 'a candidate line starts one review');
    const sentGate = llmCalls.at(-1).messages[0].content[0].text;
    assert.match(sentGate, /Staging portu 5200/, 'the candidate line goes to the review');
    assert.match(sentGate, /Portu ayarladım/, 'agent context lines still go (the request builder caps them as before)');
    assert.doesNotMatch(sentGate, /şunu da incele/, 'only candidate lines go to the review');
    // Dedupe wired: a user line that already is a saved note verbatim makes no review call.
    sessionEvents = [...sessionEvents, user('The user wants short answers in English')];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0 + 2, 'a candidate already saved verbatim makes no review call');
    ctx.subprocess = undefined;
    sessionEvents = [...sessionEvents, user('buna da bakıver')];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0 + 3, 'gate unavailable: the ordinary line still calls (fail-open)');
    assert.match(llmCalls.at(-1).messages[0].content[0].text, /buna da bakıver/, 'fail-open sends every fresh line');
    // Concurrent batch rollback: the gate-skip row goes through an empty batch queued behind the running
    // one, so rolling that batch back drops its held rows but not the gate-skip row (the cursor still moved).
    {
      ctx.subprocess = fakeSub;
      const scope = mem.store.project(project);
      const readRows = async () => (await readFile(join(hostHome, 'storages', 'dsh-composer-plus', 'memory', 'journal.jsonl'), 'utf8').catch(() => '')).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
      const skipsBefore = (await readRows()).filter((r) => r.op === 'gate-skip').length;
      const outer = mem.store.batch([scope], async (now) => {
        await now.add({ scope, text: 'Held batch note', actor: 'test' });
        sessionEvents = [...sessionEvents, user('Dosyaya bakıver, şunu incele')];
        void mem.review('chat-1');
        await new Promise((r) => setTimeout(r, 800));
        throw new Error('rollback please');
      });
      await assert.rejects(outer, /rollback please/);
      let rows = [];
      for (let i = 0; i < 100; i++) { rows = await readRows(); if (rows.filter((r) => r.op === 'gate-skip').length > skipsBefore) break; await new Promise((r) => setTimeout(r, 100)); }
      assert.equal(rows.filter((r) => r.op === 'gate-skip').length - skipsBefore, 1, 'the gate-skip row survives the other batch rollback');
      assert.equal(rows.some((r) => r.op === 'add' && typeof r.after === 'string' && r.after.includes('Held batch note')), false, 'the rolled-back batch row is gone');
      ctx.subprocess = undefined;
    }
  }

  // A question-card answer is the user's words: it reaches the review (the Assistant asks on cards); a skipped card does not.
  { const calls0 = llmCalls.length;
    const ask = (callId, questions) => ev('tool/call', { name: 'ask_user_question', callId, arguments: JSON.stringify({ questions }) });
    const answerOf = (callId, answers, isError = false) => ev('tool/result', { message: { role: 'tool', source: { kind: 'tool', callId }, content: [{ type: 'text', text: JSON.stringify({ answers }) }], isError } });
    sessionEvents = [...sessionEvents, ask('q1', [{ id: 'scope', question: 'Remove it from the server too?' }]), answerOf('q1', [{ id: 'scope', selected: ['Yes, from the server'], custom: 'and the phone' }])];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0 + 1, 'a card answer alone starts a review');
    assert.match(llmCalls.at(-1).messages[0].content[0].text, /User: \(answer on a question card\) "Remove it from the server too\?" → Yes, from the server; and the phone/);
    sessionEvents = [...sessionEvents, ask('q2', [{ id: 'x', question: 'Skip me?' }]), answerOf('q2', [{ id: 'x', selected: [] }])];
    await mem.review('chat-1');
    assert.equal(llmCalls.length, calls0 + 1, 'a skipped card is no user line: no call');
    assert.equal(memoryLines(sessionEvents, inheritedEventCount).some((l) => /question card/.test(l.text)), false, 'only the review reads card answers'); }

  // A big MEMORY.md (no limit now): the review's new note and the agent's note are both saved there.
  { const pDir = mem.store.project(project).dir;
    const before = await readFile(mainOf(pDir), 'utf8');
    await writeFile(mainOf(pDir), before.replace('## Index', `- ${'Filler fact. '.repeat(610)}\n\n## Index`));
    sessionEvents = [...sessionEvents, user('I always deploy on Fridays')];
    answer = '{"changes":[{"op":"add","text":"The user deploys on Fridays"}]}';
    await mem.review('chat-1');
    assert.match(await readFile(mainOf(pDir), 'utf8'), /The user deploys on Fridays/, 'the review note is in MEMORY.md');
    assert.match(await tool('memory_remember').execute({ text: 'Another main fact' }, exec), /^Saved to the project memory, in acme-web memory\.md/);
    await writeFile(mainOf(pDir), before); }
  // Direct legacy review helper remains callable, never scheduled by agent status.
  // A failed review and a left-out change leave a journal row (dsh's warning is in memory only).
  { const journalRows = async () => (await readFile(join(hostHome, 'storages', 'dsh-composer-plus', 'memory', 'journal.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
    sessionEvents = [...sessionEvents, user('Use bun for scripts')]; answer = 'not json';
    await assert.rejects(mem.review('chat-1'), /not a list of changes/);
    // No topic limit now: the 42nd topic is saved; a topic name that cannot be a file name puts the note in MEMORY.md.
    answer = '{"changes":[{"op":"add","text":"The user runs scripts with bun","topic":"t-41"},{"op":"add","text":"The user lints with biome","topic":"../bad"}]}';
    for (let i = 0; i < 41; i++) await mem.store.add({ scope: mem.store.project(project), topic: `t-${i}`, text: `Topic fact ${i}`, actor: 'agent' });
    await mem.review('chat-1');
    const pFiles = mem.store.load(mem.store.project(project));
    assert.match(pFiles.find((f) => f.topic === 't-41').content, /runs scripts with bun/, 'the review note is in its topic');
    assert.match(pFiles[0].content, /lints with biome/, 'a bad topic name: the note is in MEMORY.md, not lost');
    assert.equal((await journalRows()).filter((r) => r.actor === 'review-error' && r.op === 'skip').length, 0, 'nothing was left out'); }

  assert.equal(on['agent/status'], undefined, 'no idle timer can silently save notes');
  assert.equal(typeof on['session/event']?.[0], 'function');
  // Off: tools and section go with the fiber.
  await call({ on: false });
  assert.equal(registered.tools.size, 0); assert.equal(registered.sections.size, 0); assert.ok(disposed >= 1);
  await call({ on: true }); assert.equal(registered.tools.size, 3, 'on again: tools back');
  // Two clicks at the same time: the file and the live state end on the newest one.
  await Promise.all([call({ on: false }), call({ on: true })]);
  assert.equal((await call()).body.on, true); assert.equal(registered.tools.size, 3);
  assert.deepEqual(JSON.parse(await readFile(join(hostHome, 'storages', 'dsh-composer-plus', 'memory.json'), 'utf8')), { on: true });
  effects.forEach((f) => f?.()); assert.equal(registered.tools.size, 0, 'unload removes everything');
  assert.ok((await stat(join(hostHome, 'storages', 'dsh-composer-plus', 'memory', 'reviewed.json'))).isFile());
  // Settings (client.js): the row is on by default when the Host has no saved off choice, the switch goes to the Host
  // (not to browser storage), a missing Host route puts the switch back and says "restart".
  {
    const { readFileSync } = await import('node:fs');
    const mem = new Map();
    globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
    let hostState = { on: true }; const posts = [];
    globalThis.fetch = async (url, init) => {
      if (url !== MEMORY_PATH) return new Response('{}', { status: 404 });
      if (init?.method === 'POST') { const body = JSON.parse(init.body); posts.push(body); if (hostState !== 404 && 'on' in body) hostState = { on: body.on }; }
      return hostState === 404 ? new Response('', { status: 404 }) : new Response(JSON.stringify(hostState), { status: 200 });
    };
    let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
    eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
    const React = { createElement: (t, p, ...c) => ({ t, p, c }), Fragment: 'F', useState: (v) => [v, () => {}], useRef: (v) => ({ current: v }),
      useEffect: () => {}, useLayoutEffect: () => {}, useSyncExternalStore: (_, get) => get() };
    const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Input: 'Input' } : {}));
    const live = new Map(); let next = 0;
    plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k },
      slots: { inject: (n, f) => { const off = f(); return () => off(); }, register: (o, C) => { const key = next++; live.set(key, [o, C]); return () => live.delete(key); } } });
    await new Promise((r) => setTimeout(r, 20));
    const [opts, Settings] = [...live.values()].find(([o]) => o.id === 'composer-plus');
    const section = opts.inject();
    const t = (k, p) => (p?.error ? `${k}:${p.error}` : k);
    const row = () => Settings({ useComposerPlusToggles: (f) => f(section.hooks.composerPlusToggles.getSnapshot()), setFeature: section.setFeature, memory: section.memory, t })
      .c.slice(5).find((r) => r.p.key === 'projectMemory');
    assert.equal(row().c[2].p.checked, true, 'on by default');
    assert.equal(row().c[0].p.id, 'projectMemory', 'the row has its screenshot');
    await section.setFeature('projectMemory', false);
    assert.deepEqual(posts, [{ on: false }], 'off goes to the Host');
    assert.equal(mem.get('dsh-composer-plus.features') ?? null, null, 'not in browser storage');
    assert.equal(row().c[2].p.checked, false);
    await section.setFeature('projectMemory', true);
    assert.deepEqual(posts, [{ on: false }, { on: true }], 'on goes to the Host');
    assert.equal(mem.get('dsh-composer-plus.features') ?? null, null, 'still not in browser storage');
    assert.equal(row().c[2].p.checked, true);
    const status = row().c[1].c.find((c) => c?.p?.prefix === 'memory');
    assert.equal(status.t.name, 'MobileStatus');
    // Memory folder: a field under the switch while it is on; Save posts {folder}; a saved folder that this run does not
    // use yet says "restart".
    hostState = { on: true, folder: '', folderActive: '' }; await section.memory.refresh();
    const folderRow = () => row().c[1].c.find((c) => c?.t?.name === 'MemoryFolder');
    assert.ok(folderRow(), 'the folder field shows while the memory is on');
    const field = folderRow().t(folderRow().p);
    assert.equal(field.c[1].p.value, ''); assert.equal(field.c[2].p.disabled, true, 'Save waits for a change');
    hostState = { on: true, folder: '/Users/u/Vault/Hafıza', folderActive: '' };
    await section.memory.post({ folder: '/Users/u/Vault/Hafıza' }, { busy: true });
    assert.deepEqual(posts.at(-1), { folder: '/Users/u/Vault/Hafıza' });
    const after = folderRow().t(folderRow().p);
    assert.equal(after.c[1].p.value, '/Users/u/Vault/Hafıza'); assert.equal(after.c[3].c[0], 'memoryFolder.restart');
    hostState = 404;
    await section.setFeature('projectMemory', false);
    assert.equal(section.memory.getSnapshot().restart, true); assert.equal(section.memory.getSnapshot().on, true, 'the switch goes back');
    assert.equal(status.t({ mobile: section.memory, t, prefix: 'memory' }).c[0], 'memory.restart');
  }
  console.log('project memory checks passed');
} finally { await rm(root, { recursive: true, force: true }); }
