// Assistant chat_read (assistantRead) shows the newest reply (2026-11-15): an automation chat had one user message and
// then many replies on later nights. chatTranscript joins that run of replies into one message, and chat_read with count 1
// kept its start (the replies of 11-06 to 11-08), not its end (the reply of 11-15), so the assistant said "nothing new".
// - A too long reply keeps its end, with "…" at the start, in the same limits.
// - A too long user message keeps its start (the task).
// - The Markdown export (chatTranscript) does not change: it keeps the whole run, oldest first.
// - The open question stays the last item.
// - A chat above the 4 MiB export cap gives its newest messages, not the oldest part of the chat (2026-12-20).
import assert from 'node:assert/strict';
import { ASSISTANT_LIMITS, assistantRead, chatTranscript } from '../index.js';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let n = 0;
const ev = (type, data) => ({ seq: n++, type, data });
const um = (text) => ev('user/message', { content: [{ type: 'text', text }], source: { kind: 'user' } });
const am = (text) => ev('assistant/message', { message: { content: [{ type: 'text', text }] } });
const turn = (text) => [ev('turn/start', {}), am(text), ev('turn/end', { reason: { kind: 'completed' } })];
const reply = (night) => `NIGHT-${night} report. ${'Nothing new in the audit. '.repeat(190)}`;
const NEWEST = 'NEWEST-REPLY-2026-11-15-0056';

const events = [ev('turn/start', {}), um('Run the nightly audit and tell me what is new.'), ev('turn/end', {}),
  ...turn(reply('11-06')), ...turn(reply('11-07')), ...turn(`${NEWEST} One new finding. ${'Detail line. '.repeat(380)}END-OF-NEWEST`)];
assert.ok(events.filter((e) => e.type === 'assistant/message').every((e) => e.data.message.content[0].text.length > 4900), 'three replies of about 5,000 characters');

// count 1: the joined replies are one message; the newest reply is in it, whole, and the text ends with it.
const read = assistantRead(events, 0, 1);
assert.equal(read.messages.length, 1);
const text = read.messages[0].text;
assert.ok(text.includes(NEWEST), 'chat_read shows the newest reply');
assert.ok(text.endsWith('END-OF-NEWEST'), 'up to its end');
assert.ok(text.startsWith('…'), 'the cut is marked at the start');
assert.equal(text.length, 2 * ASSISTANT_LIMITS.message + 1, 'the same limit as before');
assert.ok(!text.includes('NIGHT-11-06'), 'the oldest reply goes first');
assert.equal(read.more, true);

// count 2: the user message and the newest replies; an older long reply keeps its end too.
const two = assistantRead(events, 0, 2);
assert.deepEqual(two.messages.map((m) => m.role), ['user', 'assistant']);
assert.equal(two.messages[0].text, 'Run the nightly audit and tell me what is new.');
const small = assistantRead(events, 0, 2, { message: 1000, total: 2500 });
assert.ok(small.messages.at(-1).text.endsWith('END-OF-NEWEST'), 'small limits: still the newest end');
assert.ok(small.messages.reduce((s, m) => s + m.text.length, 0) <= 2500 + 2, 'small limits: the total holds');

// A long user message keeps its start (the task text), as before.
n = 0;
const task = assistantRead([um(`TASK-START ${'x'.repeat(5000)} TASK-END`)], 0, 1).messages[0].text;
assert.ok(task.startsWith('TASK-START') && task.endsWith('…'), 'a long user message keeps its start');
assert.equal(task.length, ASSISTANT_LIMITS.message + 1);

// The Markdown export keeps the whole run, oldest first.
const exported = chatTranscript(events);
assert.equal(exported.messages.length, 2);
assert.ok(exported.messages[1].text.startsWith('NIGHT-11-06') && exported.messages[1].text.endsWith('END-OF-NEWEST'), 'the export is not cut');

// An open question stays the last item, after the newest reply.
const asked = [...events, ev('turn/start', {}), ev('tool/call', { name: 'ask_user_question', callId: 'q1', arguments: JSON.stringify({ questions: [{ id: 'a', question: 'Deploy now?' }] }) })];
const withAsk = assistantRead(asked, 0, 1);
assert.match(withAsk.messages.at(-1).text, /^\[question\] Deploy now\?/);
assert.ok(withAsk.messages[0].text.endsWith('END-OF-NEWEST'));

// A chat above the 4 MiB export cap: the generated chat goes to a temporary folder first, and the folder is removed at the end.
const TURNS = 1000;
const dir = await mkdtemp(join(tmpdir(), 'cp-chat-read-big-'));
try {
  const big = [];
  for (let i = 0; i < TURNS; i++) big.push(ev('turn/start', {}), um(`TASK ${i}: check the nightly audit.`), am(`REPLY ${i} ${'Nothing new in the audit. '.repeat(190)}END-${i}`), ev('turn/end', { reason: { kind: 'completed' } }));
  const file = join(dir, 'chat.json');
  await writeFile(file, JSON.stringify(big));
  assert.ok((await stat(file)).size > 4 * 1024 * 1024, 'the generated chat file is larger than 4 MiB');
  const loaded = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(chatTranscript(loaded).truncated, true, 'the chat is above the export cap');
  const bigRead = assistantRead(loaded, 0, 3);
  assert.deepEqual(bigRead.messages.map((m) => m.role), ['assistant', 'user', 'assistant']);
  assert.equal(bigRead.messages[1].text, `TASK ${TURNS - 1}: check the nightly audit.`, 'the newest user message');
  assert.ok(bigRead.messages[2].text.endsWith(`END-${TURNS - 1}`), 'the newest reply is the last item');
  assert.ok(bigRead.messages[0].text.endsWith(`END-${TURNS - 2}`), 'the reply before it');
  assert.equal(bigRead.more, true, 'older messages are left out');
  // One run of replies with no user message between them, above the cap: its end is the newest reply, cut as before.
  const run = [um('Start the audit.')];
  for (let i = 0; i < TURNS; i++) run.push(ev('turn/start', {}), am(`RUN ${i} ${'Nothing new in the audit. '.repeat(190)}END-${i}`), ev('turn/end', { reason: { kind: 'completed' } }));
  const runFile = join(dir, 'run.json');
  await writeFile(runFile, JSON.stringify(run));
  assert.ok((await stat(runFile)).size > 4 * 1024 * 1024, 'the run is larger than 4 MiB');
  const runRead = assistantRead(JSON.parse(await readFile(runFile, 'utf8')), 0, 1);
  assert.equal(runRead.messages.length, 1);
  assert.ok(runRead.messages[0].text.endsWith(`END-${TURNS - 1}`), 'a run: the newest reply is its end');
  assert.equal(runRead.messages[0].text.length, 2 * ASSISTANT_LIMITS.message + 1, 'a run: the same cut');
  assert.equal(runRead.more, true);
} finally {
  await rm(dir, { recursive: true, force: true });
}

// chat_read (assistantRead) gives the newest messages that chatTranscript gives, for every count: a run of replies joins, an
// empty message is skipped, and a withdrawn span with its marker is left out, for both marker kinds.
const q1 = um('first question'), r1 = am('reply one'), t1 = ev('tool/call', { name: 'x', callId: 'x1', arguments: '{}' }), r2 = am('reply two');
const e1 = um(''), r3 = am('reply three'), w1 = um('withdrawn question'), w2 = am('withdrawn reply');
const marker = { ...ev('user/message', { content: [{ type: 'text', text: 'marker' }], source: { kind: 'composer-plus-rollback' } }), sourceEventSeqs: [w1.seq, w2.seq] };
const w3 = um('rewound question'), w4 = am('rewound reply');
const rewind = { ...ev('user/message', { content: [{ type: 'text', text: 'rewind marker' }], source: { kind: 'dsh-rewind' } }), sourceEventSeqs: [w3.seq, w4.seq] };
const q2 = um('next question'), r4 = am('last reply');
const mixed = [q1, r1, t1, r2, e1, r3, w1, w2, marker, w3, w4, rewind, q2, r4];
const all = chatTranscript(mixed).messages;
assert.deepEqual(all.map((m) => m.text), ['first question', 'reply one\n\nreply two\n\nreply three', 'next question', 'last reply']);
const whole = { message: 1e9, total: 1e9 }; // no cut: the messages as chatTranscript gives them
for (let count = 1; count <= all.length + 1; count++) {
  const read = assistantRead(mixed, 0, count, whole);
  assert.deepEqual(read.messages, all.slice(-count), `chat_read ${count}: the newest messages`);
  assert.equal(read.more, all.length > count, `chat_read ${count}: more`);
}
// A run of replies longer than the cut keeps its end: the same text as the cut of the whole run.
const longRun = [um('start')];
for (let i = 0; i < 60; i++) longRun.push(am(`R${i} ${'x'.repeat(300)}`));
const full = chatTranscript(longRun).messages.at(-1).text;
assert.ok(full.length > 2 * ASSISTANT_LIMITS.message, 'the run is longer than the cut');
assert.equal(assistantRead(longRun, 0, 1).messages[0].text, `…${full.slice(-2 * ASSISTANT_LIMITS.message)}`, 'a run keeps its end, cut as before');
// A chat that ends in a withdrawn span (review 2026-12-20, P2): the newest messages are the last visible ones, and the hidden end is skipped.
const endQ = um('kept question'), endR = am('kept reply');
const endW1 = um('withdrawn at the end'), endW2 = am('withdrawn reply at the end');
const endMarker = { ...ev('user/message', { content: [{ type: 'text', text: 'marker' }], source: { kind: 'composer-plus-rollback' } }), sourceEventSeqs: [endW1.seq, endW2.seq] };
const ending = [endQ, endR, endW1, endW2, endMarker];
const endAll = chatTranscript(ending).messages;
assert.deepEqual(endAll.map((m) => m.text), ['kept question', 'kept reply']);
for (let count = 1; count <= endAll.length + 1; count++) {
  const read = assistantRead(ending, 0, count, whole);
  assert.deepEqual(read.messages, endAll.slice(-count), `chat_read ${count}: a chat that ends withdrawn`);
  assert.equal(read.more, endAll.length > count, `chat_read ${count}: more, a chat that ends withdrawn`);
}
// keep: a run of 1000 replies builds the text of its newest few only (the walk stops joining at `keep`), not of all 1000.
let reads = 0;
const countedReply = (text) => {
  const e = ev('assistant/message', {});
  e.data = { message: { get content() { reads++; return [{ type: 'text', text }]; } } };
  return e;
};
const manyReplies = [um('Start the audit.')];
for (let i = 0; i < 1000; i++) manyReplies.push(ev('turn/start', {}), countedReply(`R${i} ${'x'.repeat(5000)}`), ev('turn/end', { reason: { kind: 'completed' } }));
const manyRead = assistantRead(manyReplies, 0, 1);
assert.ok(manyRead.messages[0].text.includes('R999 '), 'the newest reply of the run is read');
assert.ok(reads < 10, `keep: ${reads} reply texts built for 1000 replies`);
console.log('chat-read-newest: ok');
