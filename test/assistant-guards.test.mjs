// Assistant reply guards (Host half, error review of 2026-11-24) with a fake dsh. Each guard gives the assistant chat a
// hidden note in a later step (the Approve button's note path), never another chat.
// 1. A self-quote ("Önceki yanıtımda "…" yazdım") that no earlier answer of the chat has: a note at the next step that
//    carries a message, once. A real quote (markdown, case and spaces left out), a short quote and a quote without the
//    words give none; a withdrawn earlier answer does not count, and a withdrawn quote gets no note (both rollback kinds).
// 2. An Auto review denial of a call of this turn: a note in the next step (that step runs anyway after a tool call),
//    once per denial. No denial, a Composer Plus refusal, a denial of an earlier turn or another chat: none.
// 4. A to-do "Onay: …" of owner user in a turn whose answers since the user's newest message have no `onay` block: a
//    note at the next step that carries a message, once. An answer with a block, an item of owner agent, another mark
//    or a refused call: none.
// 5. A guess word (Damon's rules: "Damon tahmin yazmaz", error review of 2026-11-26) in an answer, outside fenced code
//    blocks and outside quoted text: one note at the next step that carries a message, once per answer. A word inside a
//    ``` block or inside quotes, and a longer word (olasılıklar, tahminler) give none; a rollback of the answer drops its note.
// 6. (Error review of 2026-11-27.) A reference to the code block or the onay block of the previous answer, which has no
//    such block: one note. A previous answer with the block, code, quotes and other words: none.
// 7. A "Senden:" line with a hands-on step that an agent can do (Terminal, yapıştır, kaydet, dene …) and no reason why an
//    agent cannot: one note. The Approve button, an option, an image, a DSH restart and a step with a reason: none.
// 8. A subagent's notice or an agent's message with a "Not verified" (or "Doğrulanmadı") line: one note in the step that
//    reads it, once per report.
// 9. (Error review of 2026-11-30.) An answer that says the test environment is ready ("test ortamı … hazır") while the
//    newest READY / NOT READY check of the chat (a tool result, a subagent notice, an agent message) says NOT READY, or
//    no check ran: one note. "hazır değil", a READY check, code, quotes and other chats: none.
// 10. (Error review of 2026-11-30.) An `onay` block that names a conflict ("çakışma") and a script ("betik"): one note.
// 5b. (Error review of 2026-12-02.) The guess forms -Iyor olmalı, -mIş olmalı, -mIş olabilir; not "hazır olmalı".
// 11. (Error review of 2026-12-02.) The user's newest typed message is the strict CANLI DEPLOY line and no answer since
//     then has an `onay` block for a read-only check: one note at the turn end (health address, one onay block).
// 12. (Error review of 2026-12-02.) An `onay` block that approves running work again ("aynı kapsamla sürsün", "süren …
//     sürsün"): one note (an approval lasts 12 hours).
// 13. (Error review of 2026-12-03.) The guess words "düşünüyorum", "sanıyorum", "tahmin ediyorum", "gibi duruyor/görünüyor"
//     (one list with the forms of 5b).
// 14-17. (Error review of 2026-12-03.) The final reply says "onay daha bekliyor" while the oldest "Onay:" item of the user
//     is older than 24 hours and no `onay` block of the reply names it: one note.
// 14b-14d. (Error review of 2026-12-06.) The same note for an item of owner agent whose waiting reason names an approval
//     that still waits (age from `waiting.since`), and for the line "<N> onay bekliyor" (no "daha"). 14c: "onay bekliyor"
//     without a number is an ordinary sentence: no note. 14d: a reason where the approval is given (onaylandı, onayladı,
//     onaysız, approval granted) or that names no approval: no note; "canlı deploy" counts. Item 4b also covers the new line.
// 18. (Error review of 2026-12-01; item 13 on its branch, renumbered in the merge with origin/main.) An `onay` block with a
//     branch name (fix/, feat/ …, also after "origin/") that no project and no git repository of a project has: one note.
//     A real branch, a remote branch, a branch project, a file path, a new branch (a creation word right before or a
//     creation verb right after the name), text outside the block and other chats: none.
// 19. (Error review of 2026-12-04.) The denial note says that a denied chat_send or send_message was not delivered; a
//     subagent, subagent_fork or send_message result "Error: subagent limit reached": one note per turn.
// 20. (Error review of 2026-12-04.) A subagent notice or agent message whose last live-copy-check line is MIXED or
//     "MATCH … (N commits behind main)": one note per report. "(newest main commit)" last, a paraphrase: none.
// Each item prints its own line, so a red run shows which item fails.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import './temp-home.mjs';
import * as host from '../index.js';

const checks = [];
const check = async (name, fn) => {
  try { await fn(); checks.push([name, 'ok']); } catch (error) { checks.push([name, `FAIL: ${String(error?.message ?? error).split('\n')[0]}`]); }
};

const listeners = new Map();
const ctx = { on: (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); }, effect: () => {}, logger: { warn: () => {} } };
const logs = new Map();
const inherited = new Map(); // chat id → the count of events copied from a parent chat (a fork; rule 10)
const sessionOf = (id) => ({ id, header: {}, inheritedEventCount: inherited.get(id) ?? 0, snapshotEvents: () => logs.get(id) ?? [] });
const assistant = { ready: Promise.resolve(), isOn: () => true, id: () => 'damon', isAssistant: (agent) => agent?.id === 'damon' };
const installed = typeof host.installAssistantGuards === 'function';
// The to-do list of items 14 to 17: chat id → items ({id, text, owner, created}); the clock is fixed.
const todoItems = new Map(); const clock = Date.UTC(2026, 11, 3, 14, 26);
let todosOn = true; // the switch of the to-do list (item 14 turns it off once)
const todos = { isOn: () => todosOn, store: { of: (id) => todoItems.get(id) ?? [] } };
if (installed) host.installAssistantGuards(ctx, assistant, { todos, now: () => clock });
let seq = 0;
const push = (id, type, data, extra = {}) => {
  const e = { seq: seq++, type, data, ...extra };
  if (!logs.has(id)) logs.set(id, []);
  logs.get(id).push(e); // dsh adds the event to the log before it calls the observers
  for (const fn of listeners.get('session/event') ?? []) fn(sessionOf(id), e);
  return e;
};
const say = (id, text, ...blocks) => push(id, 'assistant/message', { message: { content: [{ type: 'text', text }, ...blocks] } });
const typed = (id, text) => push(id, 'user/message', { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `r${seq}` } });
const result = (callId, text, isError = false) => ({ message: { role: 'tool', toolCallId: callId, source: { kind: 'tool', callId }, isError, content: [{ type: 'text', text }] } });
const typedMsg = { id: 'u', role: 'user', content: [{ type: 'text', text: 'devam' }], source: { kind: 'user', rpcId: 'r' } };
const step = async (id, messages = [typedMsg]) => {
  assert.ok(installed, 'index.js exports installAssistantGuards');
  return listeners.get('agent/pre-step')[0]({ agent: { id, session: sessionOf(id) }, messages }, async () => ({ kind: 'enter', messages }));
};
const notesOf = (d) => d.messages.filter((m) => m?.source?.kind === 'composer-plus-assistant-guard').map((m) => m.content[0].text);

await check('item 1: a self-quote that is not in the chat log', async () => {
  assert.equal(typeof host.selfQuotes, 'function', 'index.js exports selfQuotes');
  assert.deepEqual(host.selfQuotes(`Önceki yanıtımda "Savaş Bey'e gidecek mail hâlâ panoda olmalı." yazdım ve bu yanlıştı.`), ["Savaş Bey'e gidecek mail hâlâ panoda olmalı."]);
  assert.deepEqual(host.selfQuotes(`Önceki mesajımdaki 'büyük olasılıkla hata çıkar' cümlesini geri alıyorum.`), ['büyük olasılıkla hata çıkar']);
  assert.deepEqual(host.selfQuotes(`Önceki yanıtımda "**Senden:** 12:00'den sonra DSH'yi yeniden başlat." yazmıştım.`), ["**Senden:** 12:00'den sonra DSH'yi yeniden başlat."]);
  assert.deepEqual(host.selfQuotes('Az önce “DSH’yi bu akşam yeniden başlat” dedim, bu doğru değildi.'), ['DSH’yi bu akşam yeniden başlat'], 'curly quotes, an apostrophe inside');
  assert.deepEqual(host.selfQuotes('Daha önce "sunucu bu gece kapanır" demiştim, yanlıştı.'), ['sunucu bu gece kapanır'], 'daha önce');
  assert.deepEqual(host.selfQuotes('Önceki mesajımda ‘canlı kopya güncel’ demiştim.'), ['canlı kopya güncel']);
  assert.deepEqual(host.selfQuotes('Önceki yanıtımda "tamam" yazdım.'), [], 'a quote of fewer than 12 characters');
  assert.deepEqual(host.selfQuotes(`Mailin konusu "Savaş Bey'e gidecek mail hâlâ panoda" olsun.`), [], 'a quote without the words');
  // Review 1 (P2): "yazdım", "dedim" … without a self-reference in the same sentence is not a self-quote.
  for (const text of ['Hafızaya "Ayşe mail imzasını istemiyor" yazdım.', 'Alt ajana "testleri çalıştır ve raporla" dedim.', 'Mailin konusuna "Promes test sonuçları" yazdım.',
    "Taslaktaki 'Saygılarımla, Ayşe Yılmaz' cümlesini düzeltiyorum", 'Dal sohbetine "testleri çalıştır ve push et" dedim.',
    'Önceki yanıtımda bir hata vardı. Alt ajana "testleri çalıştır ve raporla" dedim.',
    // Review 2 (P3): a self-reference with an addressee between it and the quote.
    'Az önce alt ajana "testleri çalıştır ve raporla" dedim.', 'Daha önce hafızaya "Ayşe mail imzasını istemiyor" yazdım.',
    'Az önce dal sohbetine "testleri çalıştır ve push et" dedim.', 'Önceki mesajımda alt ajana "testleri çalıştır ve raporla" dedim.',
  ]) assert.deepEqual(host.selfQuotes(text), [], `not a self-quote: ${text}`);
  // Review 2: "şunu yazdım:" between the reference and the quote, and "yanıtımdaki".
  assert.deepEqual(host.selfQuotes('Önceki yanıtımda şunu yazdım: "yarın sabah sunucu kapanır"'), ['yarın sabah sunucu kapanır'], 'şunu yazdım:');
  assert.deepEqual(host.selfQuotes('Az önce şöyle dedim: "rapor bu akşam hazır olur"'), ['rapor bu akşam hazır olur'], 'az önce şöyle dedim:');
  assert.deepEqual(host.selfQuotes(`Önceki yanıtımdaki 'büyük olasılıkla hata çıkar' cümlesini geri alıyorum.`), ['büyük olasılıkla hata çıkar'], 'yanıtımdaki');
  // Review 1 (P4): a fenced code block is not the answer's own words.
  assert.deepEqual(host.selfQuotes('Örnek:\n```text\nÖnceki yanıtımda "bu bir kod örneğidir" yazdım.\n```\nBitti.'), [], 'inside a fenced code block');
  assert.deepEqual(host.selfQuotes('~~~\nÖnceki yanıtımda "bu da bir kod örneği" yazdım.\n~~~~\nÖnceki yanıtımda "bu cümle kodun dışında" yazdım.'), ['bu cümle kodun dışında'], 'only the text outside the fence');
  // Review 1 (P4): worst-case texts stay fast.
  for (const s of ["'a ".repeat(20000), '‘a’b '.repeat(20000), 'önceki yanıtımda '.repeat(5000), '"aaaaaaaaaaaaaa" dedim '.repeat(4000)]) {
    const started = performance.now(); host.selfQuotes(s);
    assert.ok(performance.now() - started < 1000, `selfQuotes stays fast (${s.slice(0, 12)}…)`);
  }
  // 2026-11-24 11:12, the correct case: the earlier answer has the sentence.
  typed('damon', 'DSH ne zaman?');
  say('damon', "**Tamam.** Saat 12'den sonra uygun.\n\n**Senden:** 12:00'den sonra DSH'yi yeniden başlat.");
  typed('damon', 'emin misin?');
  say('damon', `Önceki yanıtımda "**Senden:** 12:00'den sonra DSH'yi yeniden başlat." yazmıştım. Bu hâlâ geçerli.`);
  assert.deepEqual(notesOf(await step('damon')), [], 'the quote is in an earlier answer: no note');
  // 2026-11-24 10:35: no earlier answer has the sentence.
  say('damon', `Önceki yanıtımda "Savaş Bey'e gidecek mail hâlâ panoda olmalı." yazdım ve bu yanlıştı.`);
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a step without a message: the note waits');
  const [note, more] = notesOf(await step('damon'));
  assert.equal(more, undefined, 'one note');
  assert.match(note, /"Savaş Bey'e gidecek mail hâlâ panoda olmalı\."/);
  assert.match(note, /the quoted text is not in an earlier answer of this chat/);
  assert.match(note, /Write one short line to the user that withdraws this correction\. Never quote a sentence that the log does not have\./);
  assert.deepEqual(notesOf(await step('damon')), [], 'once');
  // Review 1 (P3): the line that withdraws the correction quotes the wrong sentence again: no second note.
  say('damon', `Önceki mesajımda "Savaş Bey'e gidecek mail hâlâ panoda olmalı." yazdığımı söyledim, bu kayıtta yok; düzeltmeyi geri alıyorum.`);
  assert.deepEqual(notesOf(await step('damon')), [], 'a quote that already got a note: no second note');
  // 2026-11-23 16:44.
  say('damon', `Önceki mesajımdaki 'büyük olasılıkla hata çıkar' cümlesini geri alıyorum.`);
  assert.equal(notesOf(await step('damon')).length, 1, '2026-11-23: a note');
  // Review 2 (P3): "yanıtımdaki" and "şunu yazdım:" give a note when the log does not have the quote.
  say('damon', `Önceki yanıtımdaki 'sunucu yarın öğlen kapanacak' cümlesini geri alıyorum.`);
  assert.equal(notesOf(await step('damon')).length, 1, 'yanıtımdaki: a note');
  say('damon', 'Önceki yanıtımda şunu yazdım: "yedek dosyası masaüstünde duruyor"');
  assert.equal(notesOf(await step('damon')).length, 1, 'şunu yazdım: a note');
  say('damon', 'Az önce alt ajana "testleri çalıştır ve raporla" dedim.');
  assert.deepEqual(notesOf(await step('damon')), [], 'a message to another agent: no note');
  // Review 1 (P3): typographic apostrophes and the end mark of a sentence do not matter.
  say('damon', "**Senden:** DSH'yi yeniden başlat");
  say('damon', 'Önceki yanıtımda "Senden: DSH\'yi yeniden başlat." yazmıştım, bu hâlâ geçerli.');
  assert.deepEqual(notesOf(await step('damon')), [], 'an end mark that the earlier answer does not have: no note');
  say('damon', 'Tamam: DSH’yi bu akşam yeniden başlat');
  say('damon', 'Önceki yanıtımda "DSH\'yi bu akşam yeniden başlat" yazmıştım.');
  assert.deepEqual(notesOf(await step('damon')), [], '’ and \' are the same: no note');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    // A withdrawn earlier answer is not in the log.
    const old = say('damon', `Sunucu bu gece yeniden başlayacak (${kind}).`);
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [old.seq] });
    say('damon', `Önceki yanıtımda "Sunucu bu gece yeniden başlayacak (${kind})." yazdım, yanlıştı.`);
    assert.equal(notesOf(await step('damon')).length, 1, `${kind}: a withdrawn answer does not count`);
    // A withdrawn quote gets no note, and the same quote later gets one.
    const bad = say('damon', `Önceki yanıtımda "Bu cümle hiç yazılmadı (${kind})." yazdım.`);
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [bad.seq] });
    assert.deepEqual(notesOf(await step('damon')), [], `${kind}: a withdrawn quote gets no note`);
    say('damon', `Önceki yanıtımda "Bu cümle hiç yazılmadı (${kind})." yazdım.`);
    assert.equal(notesOf(await step('damon')).length, 1, `${kind}: the same quote after the rollback gets a note`);
  }
  // Review 1 (P4): a long log stays fast (each earlier answer is folded only while a quote is not found).
  for (let i = 0; i < 2000; i++) say('damon', `Rapor ${i}: ${'iş bitti, testler geçti. '.repeat(40)}`);
  { const started = performance.now(); say('damon', 'Önceki yanıtımda "bu cümle hiçbir yanıtta yok" yazdım.');
    assert.ok(performance.now() - started < 1000, 'a long log stays fast');
    assert.equal(notesOf(await step('damon')).length, 1, 'a long log: the note'); }
  say('s-web', `Önceki yanıtımda "Savaş Bey'e gidecek mail hâlâ panoda olmalı." yazdım.`);
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
});

await check('item 2: an Auto review denial, then a reply of only [quiet]', async () => {
  push('damon', 'turn/start', { turn: 9 });
  push('damon', 'user/message', { content: [{ type: 'text', text: 'news' }], source: { kind: 'composer-plus-assistant-news' } });
  say('damon', '', { type: 'tool-call', id: 'c1', name: 'send_message' });
  push('damon', 'tool/call', { name: 'send_message', callId: 'c1', arguments: '{"agent":"model-speed","message":"Switch back."}' });
  push('damon', 'tool/result', result('c1', 'Error: Auto review denied this tool call and it did not run. The user was not asked.\nReviewer reason: The message tells the agent to switch the local model server back to its original config, restart it, and try more speed-up paths, and it says not to ask for the stop approval that was denied earlier.', true));
  const [note, more] = notesOf(await step('damon', []));
  assert.equal(more, undefined, 'one note');
  assert.match(note, /Auto review denied a call of this turn \(send_message\)\. Write one short line for the user with the denied action and the reason that the result or this note gives \(do not guess a reason\), in the turn's last reply \(not next to a tool call\)\. Do not reply only \[quiet\]\./);
  assert.ok(!note.includes('Reviewer reason:'), 'the reason is in the result text: the note does not repeat it');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'each denial gets the note once');
  push('damon', 'tool/call', { name: 'chats_list', callId: 'c2', arguments: '{}' });
  push('damon', 'tool/result', result('c2', '{"chats":[]}'));
  assert.deepEqual(notesOf(await step('damon', [])), [], 'no denial: no note');
  push('damon', 'tool/call', { name: 'chat_send', callId: 'c3', arguments: '{}' });
  push('damon', 'tool/result', result('c3', 'Error: Composer Plus → Assistant: the quoted approval "x" is not in a message that the user typed in this chat in the last 12 hours.', true));
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a Composer Plus refusal: no note');
  push('damon', 'tool/call', { name: 'bash', callId: 'c4', arguments: '{}' });
  push('damon', 'tool/result', result('c4', 'Error: Auto review denied this tool call and it did not run.', true));
  assert.match(notesOf(await step('damon', []))[0] ?? '', /\(bash\)/, 'a second denial: its own note');
  // dsh's own Auto review text (dsh-experimental-auto-review denied(), review 4): a note too.
  push('damon', 'tool/call', { name: 'chat_send', callId: 'c6', arguments: '{}' });
  push('damon', 'tool/result', result('c6', 'Error: Auto review rejected tool "chat_send"; its body was not executed', true));
  assert.match(notesOf(await step('damon', []))[0] ?? '', /\(chat_send\)/, "dsh's own denial text: a note");
  // Review 5: dsh's own denial gives the model only that fixed text; the reviewer's reason is in the event's
  // data.error.reason (dsh-tools `error: result.error.info`), and the note carries it.
  push('damon', 'tool/call', { name: 'bash', callId: 'c7', arguments: '{}' });
  push('damon', 'tool/result', { ...result('c7', 'Error: Auto review rejected tool "bash"; its body was not executed', true), error: { name: 'AutoReviewDenied', code: 'AUTO_REVIEW_DENIED', reason: 'It writes to the live server.' } });
  assert.match(notesOf(await step('damon', []))[0] ?? '', /\(bash\)\. Reviewer reason: "It writes to the live server\."\. Write one short line/, "dsh's own denial: the note has the reviewer's reason");
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  push('damon', 'turn/start', { turn: 10 });
  push('damon', 'tool/call', { name: 'bash', callId: 'c5', arguments: '{}' });
  push('damon', 'tool/result', result('c5', 'Error: Auto review denied this tool call and it did not run.', true));
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  push('damon', 'turn/start', { turn: 11 });
  assert.deepEqual(notesOf(await step('damon')), [], 'a denial of an earlier turn: no note');
  push('s-web', 'turn/start', { turn: 1 });
  push('s-web', 'tool/call', { name: 'bash', callId: 'w1', arguments: '{}' });
  push('s-web', 'tool/result', result('w1', 'Error: Auto review denied this tool call and it did not run.', true));
  assert.deepEqual(notesOf(await step('s-web', [])), [], 'another chat: no note');
});

await check('item 4: an approval to-do for the user without an onay block', async () => {
  const turn = (args, reply, error = false) => {
    push('damon', 'turn/start', {});
    typed('damon', 'Tether kartını kaldır');
    const callId = `t${seq}`;
    push('damon', 'tool/call', { name: 'todo_list_add', callId, arguments: JSON.stringify(args) });
    push('damon', 'tool/result', result(callId, error ? 'Error: text is 1 to 500 characters.' : `Added 1a2b3c4d (owner ${args.owner ?? 'user'}): ${JSON.stringify(args.text)}`, error));
    say('damon', reply);
    push('damon', 'turn/end', { reason: { kind: 'completed' } });
  };
  // 2026-11-24 13:51.
  turn({ text: "Onay: Tether kart kaldırma düzeltmesi main'e", owner: 'user' }, '**Tether kart düzeltmesi hazır.** Main onayını review bitince isteyeceğim.\n\nSenden bir şey gerekmiyor.');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a step without a message: the note waits');
  const [note, more] = notesOf(await step('damon'));
  assert.equal(more, undefined, 'one note');
  assert.match(note, /you added an approval item for the user \("Onay: Tether kart kaldırma düzeltmesi main'e"\) without an `onay` block\. Write the `onay` block now, or remove the item with todo_list_remove\./);
  assert.deepEqual(notesOf(await step('damon')), [], 'once');
  turn({ text: 'Onay:   Tether imzası  yenilensin' }, 'Tamam.');
  assert.equal(notesOf(await step('damon')).length, 1, 'a new item without an owner is the user\'s');
  turn({ text: "Onay: Tether kart kaldırma düzeltmesi main'e", owner: 'user' }, "**Onay gerekiyor.**\n\n```onay\nOnaylıyorum: Tether kart kaldırma düzeltmesi main'e alınsın (canlı değil).\n```");
  assert.deepEqual(notesOf(await step('damon')), [], 'an answer with an onay block: no note');
  turn({ text: 'Onay: Tether imzası kontrol edilecek', owner: 'agent' }, 'Tamam.');
  assert.deepEqual(notesOf(await step('damon')), [], 'an item of owner agent: no note');
  turn({ text: 'Senden: DSH yeniden başlat', owner: 'user' }, 'Tamam.');
  assert.deepEqual(notesOf(await step('damon')), [], 'another mark: no note');
  turn({ text: 'Onay: x', owner: 'user' }, 'Tamam.', true);
  assert.deepEqual(notesOf(await step('damon')), [], 'a refused call added nothing: no note');
  // Review 2 (P3): the block of the turn before does not count. Turn 1 (typed) has a block for A; turn 2 (news) adds
  // B and has no block.
  push('damon', 'turn/start', {});
  typed('damon', 'A için onay iste');
  say('damon', "**Onay gerekiyor.**\n\n```onay\nOnaylıyorum: A dalı main'e alınsın (canlı değil).\n```");
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  push('damon', 'turn/start', {});
  push('damon', 'user/message', { content: [{ type: 'text', text: 'news' }], source: { kind: 'composer-plus-assistant-news' } });
  push('damon', 'tool/call', { name: 'todo_list_add', callId: 'nb1', arguments: JSON.stringify({ text: 'Onay: B canlıya deploy', owner: 'user' }) });
  push('damon', 'tool/result', result('nb1', 'Added 5e6f7a8b (owner user): "Onay: B canlıya deploy"'));
  say('damon', '[quiet]');
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: B canlıya deploy"/, 'a news turn without a block: a note');
});

// Error review of 2026-12-05 (2026-12-04 23:26, 2026-12-05 07:31): a CANLI DEPLOY block waited (one block at a time, and
// it holds only the deploy line), the next reply named the other approvals in "N onay daha bekliyor: …", and the note
// still fired, so Damon removed the user's pending approval items.
await check('item 4b: an approval item named in the "onay daha bekliyor" line', async () => {
  await step('damon');
  push('damon', 'turn/start', {}); typed('damon', 'ProsoLocal deploy onayını iste');
  say('damon', '**Deploy hazır.**\n\n```onay\nCANLI DEPLOY PROSOLOCAL 2fda73ae0123456789abcdef0123456789abcdef ŞİMDİ\n```');
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('damon')), [], 'the deploy block turn');
  const newsTurn = (reply, item = 'Onay: Promes test ortamı kurulumu') => {
    push('damon', 'turn/start', {});
    push('damon', 'user/message', { content: [{ type: 'text', text: 'news' }], source: { kind: 'composer-plus-assistant-news' } });
    const callId = `w${seq}`;
    push('damon', 'tool/call', { name: 'todo_list_add', callId, arguments: JSON.stringify({ text: item, owner: 'user' }) });
    push('damon', 'tool/result', result(callId, `Added 9a8b7c6d (owner user): ${JSON.stringify(item)}`));
    say('damon', reply);
    push('damon', 'turn/end', { reason: { kind: 'completed' } });
  };
  // Review round 1 (P3): the line must name the new item (the stems of the first two words of its subject).
  newsTurn('**Rapor hazır.**\n\n1 onay daha bekliyor: Tether imzası.', 'Onay: Promes deploy');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes deploy"\) without an `onay` block/, 'the reviewer\'s row: the line names Tether imzası, the item is Promes deploy');
  newsTurn('**Rapor hazır.**\n\n1 onay daha bekliyor: Tether imzası.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes test ortamı kurulumu"\) without an `onay` block/, 'the line names only another approval: the note');
  newsTurn('**Rapor hazır.**\n\n1 onay daha bekliyor: Promes deploy.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes test ortamı kurulumu"/, 'only the first word of the subject: the note');
  const line = '2 onay daha bekliyor: Promes test ortamı, Tether imzası.';
  newsTurn(`**Rapor hazır.**\n\n${line}\n\nSenden bir şey gerekmiyor.`);
  assert.deepEqual(notesOf(await step('damon')), [], 'the item waits in the line: no note');
  newsTurn(`**Onay gerekiyor.**\n\n\`\`\`onay\nCANLI DEPLOY PROSOLOCAL 2fda73ae0123456789abcdef0123456789abcdef ŞİMDİ\n\`\`\`\n\n${line}`);
  assert.deepEqual(notesOf(await step('damon')), [], 'a reply with only the deploy block and the line: no note');
  // Damon's real replies list the names below the line (2026-12-04 20:05 and 23:26, 2026-12-05 07:31). The deploy block
  // waits from an earlier reply (an onay block in the same reply already gives no note: approvalItems).
  const real = [
    '2 onay daha bekliyor:\n- Promes kurtarma, kasa koruması ve diğer yerel işler (Prosogutma canlı sitesini okuma adımı da bunun içinde)\n- Günlük hata incelemesinin Composer Plus ve ProsoLocal dalları',
    '3 onay daha bekliyor:\n- yerel işler\n- günlük hata incelemesi dalları\n- Promes yükleyicisi',
    '5 onay daha bekliyor:\n1. Dal kaldırma koruması\n2. Yerel işler\n3. Günlük hata incelemesi dalları\n4. Promes yükleyicisi\n5. Promes gece dalları',
  ];
  for (const [shape, item] of [[0, 'Onay: Promes kurtarma görevi, canlı değil'], [0, 'Onay: Günlük hata incelemesi dalları'], [1, 'Onay: Promes yükleyicisi'],
    [1, 'Onay: Günlük hata incelemesi dalları main\'e'], [2, 'Onay: Dal kaldırma koruması'], [2, 'Onay: Promes gece dalları']]) {
    newsTurn(`**Deploy onayı yukarıda.**\n\n${real[shape]}`, item);
    assert.deepEqual(notesOf(await step('damon')), [], `real shape ${shape + 1}: the list names ${item}`);
  }
  for (const shape of [0, 1, 2]) {
    newsTurn(`**Rapor hazır.**\n\n${real[shape]}`, 'Onay: Tether imzası yenilensin');
    assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Tether imzası yenilensin"\) without an `onay` block/, `real shape ${shape + 1}: the list does not name the item`);
  }
  // Review round 2 (P3): two stems match only where the name ends (a comma, a parenthesis or the line end); three stems
  // always match. "Composer Plus ve ProsoLocal dalları" does not name "Composer Plus canlı kopya", and "(Prosogutma canlı
  // sitesini …" does not name "Prosogutma canlı deploy" (ProsoLocal and Prosogutma share the stem "proso").
  for (const item of ['Onay: Composer Plus canlı kopya güncellemesi', 'Onay: Prosogutma canlı deploy']) {
    newsTurn(`**Deploy onayı yukarıda.**\n\n${real[0]}`, item);
    assert.match(notesOf(await step('damon'))[0] ?? '', new RegExp(`"${item}"\\) without an \`onay\` block`), `real shape 1, a collision: ${item}`);
  }
  // The list ends at the first other line, and after 10 lines.
  newsTurn('1 onay daha bekliyor:\n- yerel işler\n\nPromes yükleyicisi de sırada.', 'Onay: Promes yükleyicisi');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes yükleyicisi"/, 'a name after the list: the note');
  newsTurn(`11 onay daha bekliyor:\n${Array.from({ length: 10 }, (_, i) => `- iş ${i + 1}`).join('\n')}\n- Promes yükleyicisi`, 'Onay: Promes yükleyicisi');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes yükleyicisi"/, 'the 11th list line is not read: the note');
  for (const reply of ['**Rapor hazır.**\n\nSenden bir şey gerekmiyor.', `**Rapor hazır.**\n\n\`\`\`text\n${line}\n\`\`\``, `**Rapor hazır.**\n\n> ${line}`]) {
    newsTurn(reply);
    assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes test ortamı kurulumu"\) without an `onay` block/, `no line outside code and quotes: the note (${JSON.stringify(reply.slice(-30))})`);
  }
  // Review of the 2026-12-06 branch (P3-2): the line "<N> onay bekliyor:" (no "daha") with a list works like the old line.
  newsTurn('**Rapor hazır.**\n\n2 onay bekliyor:\n- Promes test ortamı kurulumu\n- Tether imzası');
  assert.deepEqual(notesOf(await step('damon')), [], '"2 onay bekliyor:" with a list that names the item: no note');
  newsTurn('**Rapor hazır.**\n\n2 onay bekliyor:\n- Promes yükleyicisi\n- Tether imzası');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes test ortamı kurulumu"\) without an `onay` block/, '"2 onay bekliyor:" with a list that names another item: the note');
  // Review of the merge (P3-2, P3-3, P4-4): a name before a colon or a dash, a name in quotes or `code`, and a list after
  // an empty line name the item; the collision rows above still give the note.
  for (const [reply, item] of [['2 onay daha bekliyor:\n- Promes yükleyicisi: canlı değil\n- Tether imzası', 'Onay: Promes yükleyicisi'],
    ['2 onay daha bekliyor:\n- Promes yükleyicisi — yerel commit\n- Tether imzası', 'Onay: Promes yükleyicisi'],
    ['2 onay daha bekliyor:\n- Promes yükleyicisi – yerel commit\n- Tether imzası', 'Onay: Promes yükleyicisi'],
    ['2 onay daha bekliyor: "Promes test ortamı", "Tether imzası".', 'Onay: Promes test ortamı kurulumu'],
    ["1 onay daha bekliyor:\n- `fix/error-review-20261206` main'e alınsın", "Onay: fix/error-review-20261206 main'e alınsın"],
    ['2 onay daha bekliyor:\n\n- Promes yükleyicisi\n- Tether imzası', 'Onay: Promes yükleyicisi']]) {
    newsTurn(`**Rapor hazır.**\n\n${reply}`, item);
    assert.deepEqual(notesOf(await step('damon')), [], `the line or its list names ${item}: ${JSON.stringify(reply)}`);
  }
  newsTurn('**Rapor hazır.**\n\n> 2 onay daha bekliyor: "Promes test ortamı", "Tether imzası".');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Promes test ortamı kurulumu"\) without an `onay` block/, 'a waiting line in a quote still does not count');
});

await check('item 5: a guess word in an answer', async () => {
  await step('damon'); // drain a note of an earlier item
  // 2026-11-26: the two real answers.
  say('damon', 'Bir olasılık var: klasör ağ paylaşımındaysa kablo çıkınca bağlantı kopmuş olabilir.');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a step without a message: the note waits');
  const [note, more] = notesOf(await step('damon'));
  assert.equal(more, undefined, 'one note');
  // Error review of 2026-12-02: "kopmuş olabilir" is a guess form too.
  assert.match(note, /^Composer Plus → Assistant: your last answer uses the guess word\(s\) "bir olasılık", "kopmuş olabilir" \(.*Bir olasılık var: klasör/);
  assert.match(note, /Damon's rules forbid guesses: verify the claim with evidence, or write 'doğrulanmadı' and the missing evidence\. Correct the sentence in your next answer only when it gave a cause, a number or a state as a guess\.$/);
  assert.deepEqual(notesOf(await step('damon')), [], 'once');
  say('damon', 'Modeller: A tahminen 45-55 tok/s, B tahminen 30 tok/s.');
  { const [n, extra] = notesOf(await step('damon')); assert.equal(extra, undefined); assert.match(n, /guess word\(s\) "tahminen" \(/, 'the same word twice is listed once'); }
  // Each word, whole word, Turkish case folding (İ, I), at the end of a sentence.
  for (const w of ['büyük olasılıkla', 'olasılıkla', 'bir olasılık', 'muhtemelen', 'tahminen', 'büyük ihtimalle', 'ihtimalle', 'sanırım', 'galiba', 'BÜYÜK İHTİMALLE', 'SANIRIM', 'Muhtemelen', 'Büyük  olasılıkla']) {
    say('damon', `Sunucu kapanmış, ${w}.`);
    assert.equal(notesOf(await step('damon')).length, 1, `a note for: ${w}`);
  }
  // Longest word first: "büyük olasılıkla" is one word, not two.
  say('damon', 'Büyük olasılıkla bu doğru.');
  assert.match(notesOf(await step('damon'))[0], /guess word\(s\) "büyük olasılıkla" \(/);
  // Choice: only a whole word counts. "olasılıklar", "tahminler", "sanırımki" and "bir olasılıkla" (= "olasılıkla") are not
  // the words of the list, except "bir olasılıkla", which holds the whole word "olasılıkla".
  for (const text of ['Üç olasılıklar listelendi.', 'Tahminler tabloda.', 'Muhtemelenx yok.', 'Rapor galibaya bağlı.', 'Bu olasılık hesabı doğru.', 'Hata ihtimalleri düşük.']) {
    say('damon', text);
    assert.deepEqual(notesOf(await step('damon')), [], `not a whole word: ${text}`);
  }
  say('damon', 'Bir olasılıkla ilgili değil.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"olasılıkla"/, 'the whole word olasılıkla inside "bir olasılıkla"');
  // Outside fenced code blocks and quoted text only.
  say('damon', 'Örnek:\n```text\nmuhtemelen bu bir kod örneğidir, galiba\n```\nBitti.');
  assert.deepEqual(notesOf(await step('damon')), [], 'inside a fenced code block');
  say('damon', '~~~\ntahminen 3\n~~~\nSonuç: sanırım 4.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"sanırım"/, 'only the text outside the fence');
  say('damon', 'Furkan "muhtemelen yarın" dedi; “galiba bitti” yazdı; \'tahminen 45\' ve ‘sanırım tamam’ da var; Furkan \'saat 12\'de galiba gelirim\' dedi.');
  assert.deepEqual(notesOf(await step('damon')), [], 'inside quotes');
  say('damon', 'Furkan "yarın" dedi, ben galiba yanıldım.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /"galiba"/, 'outside the quotes, after one');
  say('damon', "Bey'e söyledim, muhtemelen gelir; Ali'nin notu.");
  assert.match(notesOf(await step('damon'))[0] ?? '', /"muhtemelen"/, 'an apostrophe in a name is not a quote');
  // Review 1 (P2): inline code, link targets, URLs, file names and slugs, and plain quote lines are not Damon's guess.
  for (const text of ['Komut `muhtemelen --galiba` çalıştı.', 'Bak [rapor](https://example.com/tahminen/galiba-sayfasi) tamam.', 'Adres https://example.com/muhtemelen/x ve http://a.b/sanırım.',
    'Dosya muhtemelen.md ve galiba_notlari.txt ile docs/sanırım/ozet.md.', 'Slug: tahminen-hesap ve büyük-olasılıkla-x.', '> muhtemelen böyle yazmış\n> galiba bitti\nTamam.',
    'Özet:\n> [!DETAILS]\n> notlar\n\n> galiba bu bir alıntı\nBitti.']) {
    say('damon', text);
    assert.deepEqual(notesOf(await step('damon')), [], `not a guess of Damon: ${JSON.stringify(text)}`);
  }
  // The text around them still counts: link text, a word after a code span, a sentence end ("sanırım.").
  for (const [text, word] of [['Bak [galiba bu](https://example.com/x) tamam.', 'galiba'], ['`x` komutu çalıştı, muhtemelen doğru.', 'muhtemelen'], ['Dosya x.md, sanırım.', 'sanırım'],
    ['Bak https://example.com/x galiba doğru.', 'galiba'], ['> [!DETAILS]\n> Detay: muhtemelen bu.\n> ikinci satır\nSon.', 'muhtemelen'], ['> [!NOTE]\n> tahminen 5 dakika', 'tahminen'],
    ['> [!WARNING]\n> sanırım risk var', 'sanırım'], ['> alıntı\n\nGaliba olur.', 'galiba']]) {
    say('damon', text);
    assert.match(notesOf(await step('damon'))[0] ?? '', new RegExp(`"${word}"`), `a note for: ${JSON.stringify(text)}`);
  }
  // Review 1 (P3): the cheap test comes first, and a match checks only the text around it.
  assert.deepEqual(host.guessWords('"‘a'.repeat(100000)), { words: [], context: undefined }, 'no word: nothing');
  { const big = '"‘a'.repeat(100000); let t = performance.now(); host.guessWords(big);
    assert.ok(performance.now() - t < 60, `300k characters without a word are fast (${Math.round(performance.now() - t)} ms)`);
    t = performance.now(); const r = host.guessWords(`${big} galiba`);
    assert.deepEqual(r.words, ['galiba']);
    assert.ok(performance.now() - t < 120, `300k characters of quote marks and one word are fast (${Math.round(performance.now() - t)} ms)`);
    t = performance.now(); assert.deepEqual(host.guessWords('"galiba" '.repeat(10000)).words, []); // a match inside a quote, 10000 times
    assert.ok(performance.now() - t < 400, `many words inside quotes are fast (${Math.round(performance.now() - t)} ms)`); }
  // Final review (P2): runs of one opening mark, with one guess word per line, stay linear (a mark that never closes does
  // not rescan the text behind it). Measured on this Mac: before the fix 265-1465 ms, after 3-9 ms.
  for (const unit of ['“', '“a', '‘a', " 'a", '"‘a']) {
    const big = (unit.repeat(Math.floor(3900 / unit.length)) + ' galiba\n').repeat(77); const t = performance.now(); const r = host.guessWords(big);
    assert.deepEqual(r.words, ['galiba'], `the word is found after a run of ${unit}`);
    assert.ok(performance.now() - t < 120, `300k characters of ${unit} runs are fast (${Math.round(performance.now() - t)} ms)`);
  }
  { const t = performance.now(); host.guessWords(`${'“'.repeat(100000)} galiba`); assert.ok(performance.now() - t < 120, 'one line of 100k “ is fast'); }
  // Final review (P3): a long line is read whole, so a two-word guess word at any place is found.
  for (const n of [3990, 3995, 3996, 4000, 4010]) assert.deepEqual(host.guessWords(`${'x'.repeat(n)} bir olasılık var.`).words, ['bir olasılık'], `a long line (${n}): bir olasılık`);
  // Final review (P3): in a callout box, a fenced code block and a nested quote are not Damon's own text.
  for (const text of ['> [!DETAILS] Log\n> ```\n> muhtemelen bu bir log satırı\n> ```\nBitti.', '> [!DETAILS] Mail\n> > Furkan Bey, muhtemelen yarın gelirim.\nBitti.',
    '> [!NOTE] Kod\n> ```text\n> galiba\n> ```açık değil']) assert.deepEqual(host.guessWords(text).words, [], `not Damon's guess: ${JSON.stringify(text)}`);
  assert.deepEqual(host.guessWords('> [!DETAILS] Log\n> ```\n> x\n> ```\n> Sonuç: galiba doğru.').words, ['galiba'], 'the callout text after its code block counts');
  assert.deepEqual(host.guessWords('> [!DETAILS] Mail\n> > alıntı muhtemelen\n> Not: sanırım.').words, ['sanırım'], 'the callout text after a nested quote counts');
  // Final review round 2 (P2): a long line of `](` without a closing `)` stays linear (it took 16-51 s on 300k characters).
  for (const big of [`${']('.repeat(150000)} galiba`, `${'](a '.repeat(75000)} galiba`]) {
    const t = performance.now(); assert.deepEqual(host.guessWords(big).words, ['galiba']);
    assert.ok(performance.now() - t < 300, `300k characters of ]( are fast (${Math.round(performance.now() - t)} ms)`);
  }
  assert.deepEqual(host.guessWords('Bak [x](https://a.b/c_(d)) ve galiba.').words, ['galiba'], 'a link target with one pair of parentheses is cut whole');
  assert.deepEqual(host.guessWords('Bak [x](https://a.b/muhtemelen_(d)) tamam.').words, [], 'the word inside such a target');
  // Final review round 2 (P2): a callout box of 150k lines does not overflow the stack.
  { const t = performance.now(); const r = host.guessWords(`> [!DETAILS] Log\n${'> a\n'.repeat(150000)}> Sonuç: galiba`);
    assert.deepEqual(r.words, ['galiba'], 'a callout of 150k lines'); assert.ok(performance.now() - t < 1500, `a callout of 150k lines is fast (${Math.round(performance.now() - t)} ms)`); }
  // Final review round 2 (P3): an apostrophe after a digit is inside a quote ('saat 12'de …'); a name's apostrophe still is not a quote.
  assert.deepEqual(host.guessWords("Furkan 'saat 12'de galiba gelirim' dedi.").words, [], 'an apostrophe after a digit');
  assert.deepEqual(host.guessWords("Bey'e söyledim, muhtemelen gelir; Ali'nin notu.").words, ['muhtemelen'], "a name's apostrophe is not a quote");
  { const big = (" '1'a".repeat(780) + ' galiba\n').repeat(77); const t = performance.now(); assert.deepEqual(host.guessWords(big).words, ['galiba']);
    assert.ok(performance.now() - t < 120, `300k characters of '1'a runs are fast (${Math.round(performance.now() - t)} ms)`); }
  // Final review round 2 (P4): an indented callout line, and a marker line that follows a plain quote line.
  for (const text of ['> [!DETAILS] Log\n>   ```\n>   muhtemelen log satırı\n>   ```\nBitti.', '> [!DETAILS] Log\n  > ```\n  > muhtemelen log satırı\n  > ```\nBitti.',
    'Alıntı:\n> düz satır\n> [!NOTE]\n> muhtemelen bu', '> alıntı\n> [!DETAILS] Not\n> galiba']) assert.deepEqual(host.guessWords(text).words, [], `not Damon's guess: ${JSON.stringify(text)}`);
  assert.deepEqual(host.guessWords('Önce\n\n> [!NOTE]\n> galiba doğru').words, ['galiba'], 'a callout after a blank line counts');
  assert.deepEqual(host.guessWords('> [!NOTE]\n> a\n> [!TIP]\n> muhtemelen').words, ['muhtemelen'], 'a second marker inside the box is body text');
  // Final review round 2 (P4): the callout ends the open fence; the line after it counts.
  assert.deepEqual(host.guessWords('> [!NOTE] Kod\n> ```text\n> galiba\nSonuç: sanırım doğru.').words, ['sanırım'], 'the line after the callout counts, its open fence does not');
  // Final review round 3 (P4): a link target with two levels of parentheses or an escaped parenthesis is cut whole.
  assert.deepEqual(host.guessWords('Bak [x](docs/a_(b_(muhtemelen))) tamam.').words, [], 'two levels of parentheses');
  assert.deepEqual(host.guessWords('Bak [x](a\\(muhtemelen) tamam.').words, [], 'an escaped parenthesis');
  assert.deepEqual(host.guessWords('Bak [x](docs/a_(b_(c))) ve galiba.').words, ['galiba'], 'the text after such a target counts');
  for (const unit of ['](\\', '](\\(', '](a(b(']) {
    const big = `${unit.repeat(Math.floor(300000 / unit.length))} galiba`; const t = performance.now();
    assert.deepEqual(host.guessWords(big).words, ['galiba'], `the word after 300k characters of ${unit}`);
    assert.ok(performance.now() - t < 300, `300k characters of ${unit} are fast (${Math.round(performance.now() - t)} ms)`);
  }
  // Final review round 5 (P4): a fenced code block in a list item (4 or more spaces) is code; the text after it counts.
  for (const text of ['10. Adım:\n    ```\n    muhtemelen log\n    ```\nBitti.', '- a\n  - b\n    ```text\n    galiba\n    ```\nSon.',
    '> [!DETAILS] Log\n> 1. Adım\n>     ```\n>     muhtemelen log\n>     ```\nBitti.']) assert.deepEqual(host.guessWords(text).words, [], `code in a list item: ${JSON.stringify(text)}`);
  assert.deepEqual(host.guessWords('10. Adım:\n    ```\n    log\n    ```\n    Sonuç: galiba doğru.').words, ['galiba'], 'the list text after its code block counts');
  // Final review round 6 (P4): an indented ``` line inside a block does not close it; "```kod``` tamam" is no fence.
  assert.deepEqual(host.guessWords('```md\n1. Adım\n    ```\n    muhtemelen log\n    ```\n```\nBitti.').words, [], 'an indented fence inside a block is code');
  assert.deepEqual(host.guessWords('```md\n1. Adım\n    ```bash\n    npm test\n    ```\n```\nSonuç: galiba doğru.').words, ['galiba'], 'the text after such a block counts');
  for (const text of ['```kod``` tamam\nSonuç: galiba doğru.', '1. a\n    ```kod``` tamam\nSonuç: galiba doğru.']) assert.deepEqual(host.guessWords(text).words, ['galiba'], `inline code is no fence: ${JSON.stringify(text)}`);
  // Final review round 7 (P4): a tab indent goes to the next tab stop of 4 columns, as 4 spaces.
  assert.deepEqual(host.guessWords('```md\n1. Adım\n\t```\n\tmuhtemelen log\n\t```\n```\nBitti.').words, [], 'a tab-indented fence inside a block is code');
  assert.deepEqual(host.guessWords('1. a\n\t```\n\tmuhtemelen\n     ```\nSonuç: galiba.').words, ['galiba'], 'a tab-indented fence closes at 5 spaces');
  // Final review round 8 (P4): a fence or a quote right after list markers is code or a quote; the text after it counts.
  for (const text of ['- ```bash\n  muhtemelen log\n  ```\nBitti.', '- > Ali Bey: muhtemelen yarın gelirim.\nBitti.', '10. Not:\n    > muhtemelen yarın\nBitti.',
    '1. ```bash\n   npm test\n   ```\n2. Ek:\n```\nmuhtemelen\n```']) assert.deepEqual(host.guessWords(text).words, [], `after list markers: ${JSON.stringify(text)}`);
  assert.deepEqual(host.guessWords('1. ```bash\n   npm test\n   ```\nSonuç: galiba doğru.').words, ['galiba'], 'the text after a list-marker fence counts');
  for (const text of ['- ```kod``` tamam, galiba.', '- Galiba doğru.', '- -> galiba', '5 > 3, galiba.']) assert.deepEqual(host.guessWords(text).words, ['galiba'], `Damon's own text: ${JSON.stringify(text)}`);
  for (const big of [`${'- '.repeat(150000)}x\ngaliba`, `${'1. '.repeat(100000)}x\ngaliba`]) {
    const t = performance.now(); assert.deepEqual(host.guessWords(big).words, ['galiba']);
    assert.ok(performance.now() - t < 300, `long list-marker runs are fast (${Math.round(performance.now() - t)} ms)`);
  }
  // The limit of ponytail: the ASCII spelling is not a word of the list.
  assert.deepEqual(host.guessWords('Sanirim, buyuk olasilikla ve galibA yok.').words, ['galiba'], 'only the Turkish spelling');
  assert.deepEqual(host.guessWords('Sanirim, buyuk olasilikla.').words, [], 'the ASCII spelling is not found');
  // One note for many words in one answer; the note stays short.
  say('damon', 'Büyük ihtimalle A, muhtemelen B, büyük olasılıkla C, galiba D, tahminen E, sanırım F, ihtimalle G.');
  { const notes = notesOf(await step('damon')); assert.equal(notes.length, 1, 'one note per answer'); assert.ok(notes[0].length < 400, `under 400 characters (${notes[0].length})`);
    assert.match(notes[0], /"büyük ihtimalle", "muhtemelen", "büyük olasılıkla"/); }
  // A guess in the first answer and another in the second before one step: one note per answer.
  say('damon', 'Galiba A.'); say('damon', 'Sanırım B.');
  assert.equal(notesOf(await step('damon')).length, 2, 'two answers, two notes');
  // An answer without a text block and another chat get none.
  say('damon', '', { type: 'tool-call', id: 'g1', name: 'bash' });
  say('s-web', 'Muhtemelen bu bir alt ajan.');
  assert.deepEqual(notesOf(await step('damon')), [], 'no text: no note');
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
  // A long answer stays fast.
  { const started = performance.now(); say('damon', `${"'a ".repeat(20000)} ${'"b '.repeat(20000)} galiba`);
    assert.ok(performance.now() - started < 1000, 'worst-case text stays fast'); await step('damon'); }
  // A rollback or rewind of the answer drops its note.
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    const old = say('damon', `Galiba bu cevap geri alındı (${kind}).`);
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [old.seq] });
    assert.deepEqual(notesOf(await step('damon')), [], `${kind}: a withdrawn answer gets no note`);
    say('damon', `Sanırım bu cevap kaldı (${kind}).`);
    const keep = say('damon', `Muhtemelen bu da (${kind}).`);
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [keep.seq] });
    const kept = notesOf(await step('damon'));
    assert.equal(kept.length, 1, `${kind}: the earlier answer keeps its note`);
    assert.match(kept[0], /"sanırım"/);
  }
});

await check('item 6: a reference to a block of the previous answer that it does not have', async () => {
  assert.equal(typeof host.blockRef, 'function', 'index.js exports blockRef');
  await step('damon'); // drain a note of an earlier item
  const has = (re) => async () => notesOf(await step('damon')).filter((n) => re.test(n));
  // 2026-11-27 12:29: the answer before had no code block.
  say('damon', '**Yerel AI notları.** Ollama ve LM Studio kurulu, iki model indirildi.');
  say('damon', 'Yerel AI hakkında bildiğim her şey bir önceki yanıtımdaki kod bloğunda. Bloğun köşesindeki kopyala düğmesiyle tamamını tek seferde alabilirsin.');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a step without a message: the note waits');
  const [note, more] = notesOf(await step('damon'));
  assert.equal(more, undefined, 'one note');
  assert.equal(note, 'Composer Plus → Assistant: your last answer refers to the code block of your previous answer ("önceki yanıtımdaki kod bloğunda"), but your previous answer has no code block. Write one short line to the user that corrects this, and give the content now.');
  assert.deepEqual(notesOf(await step('damon')), [], 'once');
  // The answer before has a fence: no note.
  say('damon', 'Komutlar:\n\n```bash\nollama list\n```');
  say('damon', 'Önceki yanıtımdaki kod bloğunu kopyala.');
  assert.deepEqual(await has(/refers to/)(), [], 'the previous answer has a code block');
  say('damon', '~~~\nnot\n~~~');
  say('damon', 'Önceki yanıttaki kod blokta her şey var.');
  assert.deepEqual(await has(/refers to/)(), [], 'a ~~~ fence counts too');
  // Review 1 (P3): a fence inside a callout box or a list item is a code block of the previous answer.
  for (const prev of ['> [!DETAILS] Komutlar\n> ```bash\n> ollama list\n> ```', '1. Kur:\n   ```bash\n   brew install ollama\n   ```', '- ```bash\n  ls\n  ```']) {
    say('damon', prev);
    say('damon', 'Önceki yanıtımdaki kod bloğunu kopyala.');
    assert.deepEqual(await has(/refers to/)(), [], `a fence in ${JSON.stringify(prev.slice(0, 14))}`);
  }
  // Review 1 (P3): the correction that the note asks for gives the block itself: no second note.
  say('damon', 'Düz bir yanıt.');
  say('damon', 'Önceki yanıtımdaki kod bloğunda değil, işte burada:\n\n```text\nOllama ve LM Studio kurulu.\n```');
  assert.deepEqual(await has(/refers to/)(), [], 'an answer that gives the block itself');
  // Review 2 (P3): the text correction says that the block was not there: no second note.
  say('damon', 'Düz bir yanıt.');
  for (const text of ['Düzeltme: önceki yanıtımda kod bloğu yoktu. İçerik şu: Ollama kurulu.', 'Önceki yanıtımda onay bloğu vermedim, şimdi yazıyorum.', 'Önceki yanıttaki kod bloğu değil, bu metin geçerli.']) {
    say('damon', text);
    assert.deepEqual(await has(/refers to/)(), [], `a negated reference: ${text}`);
  }
  // Review 2 (P4): an onay block (and its closing fence) is no code block of the previous answer.
  say('damon', "Hazır.\n\n```onay\nOnaylıyorum: dal main'e alınsın (canlı değil).\n```");
  say('damon', 'Önceki yanıtımdaki kod bloğunu kopyala.');
  assert.equal((await has(/refers to the code block/)()).length, 1, 'only an onay block before: the code reference gets the note');
  // An onay reference needs an onay fence.
  say('damon', 'Komut:\n\n```bash\nnpm test\n```');
  say('damon', 'Önceki yanıtımdaki onay bloğunun butonuna bas.');
  assert.match((await has(/refers to/)())[0] ?? '', /refers to the approval \(`onay`\) block of your previous answer \("Önceki yanıtımdaki onay bloğunun"\), but your previous answer has no approval \(`onay`\) block\./, 'a code block is no onay block');
  say('damon', "Hazır.\n\n```onay\nOnaylıyorum: dal main'e alınsın (canlı değil).\n```");
  say('damon', 'Bir önceki yanıtımdaki onay butonu hâlâ geçerli.');
  assert.deepEqual(await has(/refers to/)(), [], 'the previous answer has an onay block');
  // A [quiet] answer and an answer without text are not the previous answer; a withdrawn one is not either (rule 9).
  say('damon', 'Komut:\n\n```bash\nls\n```'); say('damon', '[quiet]'); say('damon', '', { type: 'tool-call', id: 'b1', name: 'bash' });
  say('damon', 'Önceki yanıtımdaki kod bloğunu çalıştır.');
  assert.deepEqual(await has(/refers to/)(), [], 'a [quiet] answer is not the previous answer');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    say('damon', 'Düz bir yanıt.');
    const gone = say('damon', `Komut (${kind}):\n\n\`\`\`bash\nls\n\`\`\``);
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [gone.seq] });
    say('damon', 'Önceki yanıtımdaki kod bloğunu çalıştır.');
    assert.equal((await has(/refers to/)()).length, 1, `${kind}: a withdrawn answer is not the previous answer`);
  }
  // Not a reference: inside code or quotes, another sentence, another word.
  for (const text of ['```text\nönceki yanıtımdaki kod bloğunda\n```', 'Furkan "önceki yanıtındaki kod bloğu" dedi.', '> önceki yanıtımdaki kod bloğunda',
    'Önceki yanıtımda hata vardı. Kod bloğu burada.', 'Önceki mesajımdaki kod bloğunda.', 'Yukarıdaki kod bloğunda.', 'Önceki yanıtımda yanlış bir saat vardı.',
    // Review 1 (P2): a bare "blok" is another word.
    'Önceki yanıtımdaki ayrıntı bloğunda her şey var.', 'Önceki yanıtımda hesap bloke oldu dedim.', 'Önceki yanıtta yol blokajı vardı.', 'Önceki yanıttaki bloğu kopyala.',
    // Review 3 (P4): more corrections that say the block was not there.
    'Önceki yanıtımda kod bloğu kullanmadım.', 'Önceki yanıtımda onay bloğu olmadığı için buton çıkmadı.', 'Önceki yanıtımda kod bloğu bulunmuyordu.',
    'Önceki yanıtımdaki onay bloğu eksikti.',
    // Review 4 (P3): any negative form in the rest of the sentence.
    'Önceki yanıtımda kod bloğu yazmadım.', 'Önceki yanıtımda kod bloğu yer almıyordu.', 'Önceki yanıtımda onay bloğu paylaşmamıştım.',
    'Önceki yanıtımda bir kod bloğu aslında yoktu.']) {
    assert.equal(host.blockRef(text), undefined, `not a reference: ${JSON.stringify(text)}`);
  }
  // Review 4: a negative form after the sentence end does not count; the first reference without one wins.
  { const t = performance.now(); host.blockRef(`${'önceki yanıtımdaki kod bloğu yoktu '.repeat(20000)}`); assert.ok(performance.now() - t < 300, 'many negated references stay fast'); }
  for (const [text, onay] of [['Önceki yanıtımdaki kod bloğunu kopyala. Hata yok.', false], ['Önceki yanıtımdaki kod bloğu eksiksiz, kopyala.', false], ['Önceki yanıtımda kod bloğu yoktu, önceki yanıtımdaki onay butonuna bas.', true],
    ['Bir önceki yanıtımdaki kod bloğunda', false], ['önceki yanıttaki kod bloğunu kopyala', false], ['Önceki yanıtımda verdiğim onay bloğuna bas', true], ['ÖNCEKİ YANITIMDAKİ KOD BLOĞU', false]]) {
    assert.equal(host.blockRef(text)?.onay, onay, `a reference: ${text}`);
  }
  { const t = performance.now(); host.blockRef(`${'önceki yanıtımdaki '.repeat(20000)} x`); assert.ok(performance.now() - t < 300, 'a long text stays fast'); }
  say('damon', 'Düz bir yanıt.');
  say('s-web', 'Önceki yanıtımdaki kod bloğunda.');
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
});

await check('item 7: a hands-on "Senden:" step that an agent can do', async () => {
  assert.equal(typeof host.handsOnStep, 'function', 'index.js exports handsOnStep');
  await step('damon');
  // The three answers of 2026-11-27 (09:56, 11:16, 11:26).
  for (const [text, want] of [
    ["**Depo talebi hazır.** Ekran güncellendi.\n\n**Senden:** 742970'te Depo Talebi Oluştur'u bir kez dene.", "742970'te Depo Talebi Oluştur'u bir kez dene."],
    ["**Komut hazır.**\n\n```bash\nnpm run x\n```\n\n**Senden:** Kod bloğunun tamamını Terminal'e yapıştır ve Enter'a bas.", "Kod bloğunun tamamını Terminal'e yapıştır ve Enter'a bas."],
    ['**Liste hazır.**\n\nSenden: Maddeyi ekle, dosyayı kaydet ve bana "ekledim" yaz.', 'Maddeyi ekle, dosyayı kaydet ve bana yaz.'],
  ]) {
    say('damon', text);
    const [note, more] = notesOf(await step('damon'));
    assert.equal(more, undefined, `one note: ${want}`);
    assert.equal(note, `Composer Plus → Assistant: the "Senden:" line of your last answer gives the user a hands-on step (${JSON.stringify(want)}). Damon's rules give the user only a step that an agent really cannot do, with the reason in one sentence. If an agent can do this step, start the agent and change the Senden line.`);
    assert.deepEqual(notesOf(await step('damon')), [], 'once');
  }
  for (const text of ['Senden: komutu çalıştır.', '- **Senden:** dosyaya ekle.', 'Senden:\nTerminal açıp komutu gir.', 'Senden: butona tıkla ve sonucu yaz.', 'Senden: SQL\'i kaydet.'])
    assert.ok(host.handsOnStep(text) !== undefined, `hands-on: ${JSON.stringify(text)}`);
  // Steps that only the user can do, and a reason why an agent cannot.
  for (const text of ['Senden: onay butonuna bas.', "Senden: Onayla'ya bas.", 'Senden: bir seçeneğe tıkla.', 'Senden: görüntüye bak.', "Senden: DSH'yi yeniden başlat.",
    "Auto review bu adımı reddetti.\n\nSenden: komutu Terminal'e yapıştır.", 'Senden: Terminal\'de çalıştır (parola ister).', "Senden: Touch ID ile onaylayıp Terminal'de çalıştır.",
    'Ajan bunu çalıştıramıyor: oturum sende.\n\nSenden: komutu çalıştır.', 'Senden: yalnız sen girebildiğin için portala gir ve dene.',
    // Review 1 (P3): more reasons, one each.
    "Ajan bunu yapamaz: VPN sende.\n\nSenden: komutu Terminal'e yapıştır.", 'Ajan bu betiği çalıştıramaz.\n\nSenden: komutu çalıştır.',
    'Ajan sunucuya erişemez.\n\nSenden: dosyayı kaydet.', "Ajanın SAP ekranına erişimi yok.\n\nSenden: Depo Talebi Oluştur'u bir kez dene.",
    "AUTO REVIEW bu çağrıyı durdurdu.\n\nSenden: Terminal'e yapıştır.", "Senden: sorguyu Sorgu Yöneticisi'nde kaydet.",
    // Review 2 (P2): a mail send and a DSH restart are the user's steps.
    "**Senden:** Outlook'ta yapıştırıp gönder.", "**Senden:** DSH'yi yeniden başlatıp yeni özelliği dene.",
    // Review 3 (P3): any step in Outlook, and a DSH restart or quit in other forms.
    "Senden: Outlook'ta yeni maile yapıştır.", "Senden: Maili Outlook'a yapıştır, konuyu ekle ve yolla.", "Senden: DSH'yi kapatıp açtıktan sonra yeni kartı dene.",
    "Senden: DSH yeniden başlayınca Damon'u dene.", "Senden: dsh'ı yeniden başlatıp dene.",
    // Review 4 (P3): a token or key of the user, and a DSH restart with words between.
    "Senden: GitHub token'ını Terminal'e yapıştır.", "Senden: API anahtarını dosyaya ekle.", "Senden: DSH'yi bir kez yeniden başlatıp dene.",
    "Senden: DSH uygulamasını tamamen kapatıp açınca dene.", "Senden: dsh'yi tekrar başlatıp dene.", 'Senden: DSH restart sonrası Terminal\'de dene.',
    'Senden bir şey gerekmiyor.', '```text\nSenden: Terminal\'e yapıştır.\n```', '> Senden: dosyayı kaydet.',
    "Senden: Terminal'e yapıştır.\n\nSenden: onay butonuna bas."]) {
    say('damon', text);
    assert.deepEqual(notesOf(await step('damon')), [], `no note: ${JSON.stringify(text)}`);
  }
  // Review 4 (P4): many "Senden:" lines: the last one is read once.
  { const t = performance.now(); assert.equal(host.handsOnStep(`${'Senden:\n\n'.repeat(100000)}x`), undefined);
    assert.ok(performance.now() - t < 300, `100k Senden lines stay fast (${Math.round(performance.now() - t)} ms)`); }
  // Review 3: the DSH suffix is bounded, so a long step stays fast.
  { const t = performance.now(); assert.ok(host.handsOnStep(`Senden: Terminal'e yapıştır ${'dsh'.repeat(50000)}`) !== undefined);
    assert.ok(performance.now() - t < 100, `a long step stays fast (${Math.round(performance.now() - t)} ms)`); }
  say('s-web', "Senden: Terminal'e yapıştır.");
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
});

await check('item 8: an agent report with a "Not verified" part', async () => {
  assert.equal(typeof host.notVerifiedReport, 'function', 'index.js exports notVerifiedReport');
  await step('damon');
  const notice = (id, closing) => ({ id, role: 'user', source: { kind: 'subagent-settled', form: 'notice', senderSessionId: 'c1' },
    content: [{ type: 'text', text: 'Background subagent c1 finished and will do no further work unless you send it more.' }, { type: 'text', text: 'Its closing message:' }, { type: 'text', text: closing }] });
  const relay = (id, text) => ({ id, role: 'user', content: [{ type: 'text', text: 'Agent c2 sent a message: ' }, { type: 'text', text }], source: { kind: 'agent-message', form: 'relay', senderSessionId: 'c2' } });
  // 2026-11-27 11:56: the cause was under the report's "Not verified" heading.
  const report = notice('n1', '## Result\nThe client stopped at req 8.\n\n## Not verified\n- That req 8 was a repetition loop: its text is not available.');
  const [note, more] = notesOf(await step('damon', [report]));
  assert.equal(more, undefined, 'one note');
  // Error review of 2026-12-05: the note quotes the report's own "Not verified" part (the first sentence stays).
  const FIRST = "Composer Plus → Assistant: this agent report has a 'Not verified' part. Do not write its items to the user as facts or causes: verify them first, or write 'doğrulanmadı'.";
  assert.equal(note, `${FIRST} The 'Not verified' part: "- That req 8 was a repetition loop: its text is not available.".`);
  assert.deepEqual(notesOf(await step('damon', [report])), [], 'once per report');
  // 2026-12-04: "Deploy removed 234 files" came from an item of this part; the next heading ends the part.
  assert.equal(host.notVerifiedPart('## Result\nDeploy ran.\n\n## Not verified\n- Robocopy "Extras 234" means 234 removed files.\n- The log time.\n\n## Next\n- Run it.'), '- Robocopy "Extras 234" means 234 removed files. - The log time.');
  assert.equal(host.notVerifiedPart('**Doğrulanmadı:** port 8443 açık.\nBaşka satır.'), 'port 8443 açık.', 'the rest of a line that is no heading');
  assert.equal(host.notVerifiedPart(`## Not verified\n${'x'.repeat(500)}`), `${'x'.repeat(400)}…`, 'cut at 400 characters');
  assert.equal(host.notVerifiedPart('## Not verified\nNone.\n\nNot verified: the cause.'), 'the cause.', 'an empty part is skipped');
  // Review round 1 (P3): a label that is no heading ends at the first empty line, bold line or label line after text.
  for (const [text, want] of [['**Not verified**\n- the port is open\n\n**Next steps**\n- Run npm test (all 200 tests passed)', '- the port is open'],
    ['Not verified:\nthe cause…\n\nVerified: all tests pass, exit 0.', 'the cause…'],
    ['- Not verified:\n  - a\n  - b\n\nSummary: merged.', '- a - b'],
    ['**Not verified:**\n- the disk\n**Verified:** the port.', '- the disk'],
    ['Not verified:\n\n- the cause\n- the time\nDone: yes.', '- the cause - the time'],
    // Review round 2 (P3): a label with only a qualifier after it: the items below it are the part.
    ['Not verified (inferences):\n- the cause is the proxy\n- the port', '- the cause is the proxy - the port'],
    ['**Not verified** (assumptions)\n- the disk is full\n- the cron runs', '- the disk is full - the cron runs'],
    ['Not verified, items below:\n- the cause\n- the time', '- the cause - the time'],
    ['Not verified: the port is closed by the firewall.', 'the port is closed by the firewall.'],
    // Review of 2026-12-07 (P3): a qualifier with text and no item line below it is the part itself.
    ['Done.\n\nNot verified (the live server was not reachable)', '(the live server was not reachable)'],
    ['**Doğrulanmadı** (sunucuya bağlanılamadı)', '(sunucuya bağlanılamadı)'],
    ['**Not verified:** the deploy removed files on the server:', 'the deploy removed files on the server:'],
    ['Not verified (no login to the server)\nVerified: all 200 tests pass, exit 0.', '(no login to the server)'],
    ['**Not verified:** the port is open:\n\nSummary: merged.', 'the port is open:'],
    ['Not verified (the server was down)\n## Next\n- Run it.', '(the server was down)']]) {
    assert.equal(host.notVerifiedPart(text), want, `ends at its section: ${JSON.stringify(text)}`);
  }
  // A heading label still runs to the next heading, over empty lines and bold lines.
  assert.equal(host.notVerifiedPart('## Not verified\n- a\n\n**Why:** b\n\n## Next\n- c'), '- a **Why:** b');
  const two = notesOf(await step('damon', [notice('n5', 'Not verified: the port.'), relay('r5', '### NOT VERIFIED\n- the disk')]));
  assert.deepEqual(two, [`${FIRST} The 'Not verified' part: "the port."; "- the disk".`], 'two reports in one step: one note with both parts');
  assert.equal(notesOf(await step('damon', [relay('r1', 'Done.\n\n**Doğrulanmadı:** the cause of the timeout.')])).length, 1, 'an agent message, in Turkish');
  assert.equal(notesOf(await step('damon', [notice('n2', 'Not verified: the port.'), relay('r2', '### NOT VERIFIED\n- x')])).length, 1, 'two reports in one step: one note');
  assert.equal(notesOf(await step('damon', [notice('n4', '## Not verified\nNone of the logs show the cause.')])).length, 1, '"None of …" is a claim, not an empty part');
  // Review 3 (P4): only the line start is read; "but" and "except" after the word make a claim too.
  for (const text of ['Not verified: nothing but the log line.', '## Doğrulanmadı\n- None except the port.']) assert.equal(host.notVerifiedReport(text), true, `a claim: ${text}`);
  // Review 2 (P4): a long run of marks after the heading stays linear.
  for (const big of [`## Not verified\n${'- '.repeat(50000)}x`, `Not verified: ${'- '.repeat(50000)}x`, `Not verified: ${'—'.repeat(100000)}x`]) {
    const t = performance.now(); assert.equal(host.notVerifiedReport(big), true);
    assert.ok(performance.now() - t < 100, `50k marks stay fast (${Math.round(performance.now() - t)} ms)`);
  }
  for (const text of ['Everything is verified with the test output.', '```\nNot verified\n```', 'The log says not verified.', 'Doğrulandı: testler geçti.',
    // Review 1 (P4): an empty "Not verified" part.
    '## Not verified\nNone.', 'Not verified: none', '**Doğrulanmadı:** yok', '## Not verified\n\n- —\n', 'Not verified: nothing.', '### Doğrulanmadı\n- Yok',
    // Review 2 (P4): more empty forms, and an empty section before the next heading.
    'Not verified: (none)', '## Not verified\nN/A', '## Not verified\nNothing to report.', '## Not verified\n- None found.', '## Not verified\n\n## Next steps\n- Run the tests.',
    // Review 3 (P4): the word at the line start is enough.
    'Not verified: none, each claim has its test output.',
    // Review 4 (P4): Turkish upper case.
    '## Doğrulanmadı\nHİÇBİRİ', '**DOĞRULANMADI:** YOK'])
    assert.deepEqual(notesOf(await step('damon', [notice(`n-${text}`, text)])), [], `no note: ${JSON.stringify(text)}`);
  assert.deepEqual(notesOf(await step('damon', [{ ...typedMsg, id: 'u9', content: [{ type: 'text', text: '## Not verified\n- x' }] }])), [], 'your own message is not an agent report');
  assert.deepEqual(notesOf(await step('s-web', [notice('n3', '## Not verified\n- x')])), [], 'another chat: no note');
});

// Error review of 2026-11-30 (16:35, also 26.11 and 27.11): "Promes test ortamı hazır" while the newest readiness check
// of the chat said NOT READY.
await check('item 9: a "test environment is ready" claim without a READY check', async () => {
  await step('damon');
  const NOTE = "Composer Plus → Assistant: you wrote that the test environment is ready, but the newest readiness check in this chat says NOT READY (or no check ran). Write 'hazır değil' with the FAIL lines, or run the project's readiness check first.";
  const claim = 'Promes test ortamı hazır, yalnız iki test hesabını açman gerekiyor.';
  say('damon', claim);
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'no check ran in this chat');
  push('damon', 'tool/call', { name: 'bash', callId: 'rd1', arguments: '{}' });
  push('damon', 'tool/result', result('rd1', 'OK web\nFAIL db: no connection\nNOT READY'));
  say('damon', claim);
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'the newest check says NOT READY');
  push('damon', 'user/message', { content: [{ type: 'text', text: 'Background subagent c9 finished.' }, { type: 'text', text: 'Its closing message:' }, { type: 'text', text: 'OK web\nOK db\nREADY' }], source: { kind: 'subagent-settled', senderSessionId: 'c9' } });
  say('damon', 'TEST ORTAMI HAZIR.');
  assert.deepEqual(notesOf(await step('damon')), [], 'the newest check (a subagent notice) says READY');
  push('damon', 'user/message', { content: [{ type: 'text', text: 'Agent c2 sent a message: ' }, { type: 'text', text: 'FAIL api\nNOT READY' }], source: { kind: 'agent-message', form: 'relay', senderSessionId: 'c2' } });
  say('damon', 'Test ortamı şimdi hazır.');
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'an agent message with NOT READY is newer');
  // Not a check: your own message, and a line that is not exactly READY or NOT READY.
  typed('damon', 'READY');
  push('damon', 'tool/call', { name: 'bash', callId: 'rd2', arguments: '{}' });
  push('damon', 'tool/result', result('rd2', 'READY: 2 of 3 services'));
  say('damon', claim);
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'the newest real check still says NOT READY');
  // The normal path: no claim, "hazır değil", another word, code, another chat; review 1: a question or a condition.
  for (const text of ["Test ortamı hazır değil: FAIL api.", 'Rapor hazır.', 'Test ortamının hazırlığı sürüyor.', 'Komut: `test ortamı hazır`', 'Ali "test ortamı hazır" dedi.',
    'Test ortamı hazır mı?', 'Test ortamı hazır mıyız diye bakıyorum.', 'Test ortamı hazır olunca iki hesabı açarsın.', 'Test ortamı hazır olduğunda haber veririm.', 'Test ortamı hazır olacak.',
    // Review 2: a negative or modal form.
    'Test ortamı hazır olmadı.', 'Test ortamı hazır olmayabilir.', 'Test ortamı hazır olmayacak.', 'Test ortamı hazır olmalı.']) {
    say('damon', text);
    assert.deepEqual(notesOf(await step('damon')), [], `no note: ${text}`);
  }
  say('s-web', claim);
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
  // Review 1: the check result in the task news (a quoted last reply) and in a chat_read result (JSON, "\n" escaped).
  push('damon', 'user/message', { content: [{ type: 'text', text: `- "Promes test" (project "promes", chat s-p, your delegated task): finished. Last reply: ${JSON.stringify('OK web\nOK db\nREADY')}` }], source: { kind: 'composer-plus-assistant-news', form: 'snapshot' } });
  say('damon', claim);
  assert.deepEqual(notesOf(await step('damon')), [], 'READY in the task news');
  push('damon', 'tool/call', { name: 'chat_read', callId: 'cr1', arguments: '{}' });
  push('damon', 'tool/result', result('cr1', JSON.stringify({ messages: [{ role: 'assistant', text: 'OK web\nFAIL db\nNOT READY' }] })));
  say('damon', claim);
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'NOT READY in a chat_read result is newer');
  push('damon', 'tool/call', { name: 'chat_read', callId: 'cr2', arguments: '{}' });
  push('damon', 'tool/result', result('cr2', JSON.stringify({ messages: [{ role: 'assistant', text: 'OK web\nOK db\nREADY' }] })));
  say('damon', claim);
  assert.deepEqual(notesOf(await step('damon')), [], 'READY in a chat_read result');
});

// Error review of 2026-11-30: onay blocks of 28.11 and 29.11 said "elle ya da betikle çözülsün" after the rule that
// conflicts are resolved only by hand.
await check('item 10: an onay block that allows a script for merge conflicts', async () => {
  await step('damon');
  // "The owner's rule", not a name: this text ships to every user (the same words as the live-copy note of approveAdvice).
  const NOTE = 'Composer Plus → Assistant: your onay block allows a script for merge conflicts. The owner\'s rule: conflicts are resolved only by hand ("elle"). Write the block again without the script.';
  for (const body of ["Onaylıyorum: Z dalı main'e alınsın, çakışmalar elle ya da betikle çözülsün (canlı değil).", "Onaylıyorum: çakışma çözme betiğiyle Z dalı main'e alınsın."]) {
    say('damon', `**Onay gerekiyor.**\n\n\`\`\`onay\n${body}\n\`\`\``);
    assert.deepEqual(notesOf(await step('damon')), [NOTE], body);
  }
  for (const text of ["```onay\nOnaylıyorum: Z dalı main'e alınsın, çakışmalar elle çözülsün (canlı değil).\n```", '```onay\nOnaylıyorum: yedek betiği çalıştırılsın (canlı değil).\n```',
    'Çakışmaları betikle çözmeyeceğim, elle çözüyorum.',
    // Review 1 (P4): the script of another clause is not a conflict script.
    "```onay\nOnaylıyorum: yedek betiği çalıştırılsın, çakışma çıkarsa elle çözülsün (canlı değil).\n```"]) {
    say('damon', text);
    assert.deepEqual(notesOf(await step('damon')), [], `no note: ${text}`);
  }
  say('s-web', "```onay\nOnaylıyorum: çakışmalar betikle çözülsün.\n```");
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
});

// Error review of 2026-12-01 (D#88131, D#88219): onay blocks named fix/error-review-20251125 for the branch
// fix/error-review-20261125; the user clicked one and chat_new failed.
await check('item 18: an onay block that names a branch that no project has', async () => {
  await step('damon');
  const root = mkdtempSync(join(tmpdir(), 'cp-guards-branch-'));
  try {
    const repo = join(root, 'dsh-composer-plus'); mkdirSync(repo);
    const git = (...a) => execFileSync('git', ['-c', 'commit.gpgsign=false', ...a], { cwd: repo, env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
    git('init', '-q', '-b', 'main'); writeFileSync(join(repo, 'a.txt'), 'a'); git('add', 'a.txt'); git('commit', '-qm', 'init');
    git('branch', 'fix/error-review-20261125'); git('update-ref', 'refs/remotes/origin/feat/remote-only', 'HEAD');
    const projects = [{ title: 'dsh-composer-plus', path: repo }, { title: 'fix/worktree-project', path: join(root, 'gone') }];
    ctx.get = (name) => (name === 'workspaceRegistry' ? { list: () => projects } : undefined);
    ctx.subprocess = { resolveExecutable: async () => execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(),
      spawn({ argv, cwd, env }) {
        const child = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...env } }); let out = ''; let err = '';
        child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; }); child.on('error', () => {});
        return { done: new Promise((resolve) => { child.on('close', (code) => resolve({ exitCode: code })); child.on('error', () => resolve({ exitCode: 1 })); }),
          collected: { stdout: { readFrom: () => ({ text: out, lossy: false }) }, stderr: { readFrom: () => ({ text: err }) } } };
      } };
    const NOTE = (name) => `Composer Plus → Assistant: your onay block names branch ${name}, which is not a known branch. Check the name with git branch and write the block again.`;
    const block = (body) => `**Onay gerekiyor.**\n\n\`\`\`onay\n${body}\n\`\`\``;
    say('damon', block("Onaylıyorum (canlı değil): fix/error-review-20251125 dalı review temizse main'e alınsın."));
    assert.deepEqual(notesOf(await step('damon')), [NOTE('fix/error-review-20251125')], 'the wrong year: a note');
    assert.deepEqual(notesOf(await step('damon')), [], 'once');
    for (const body of ["Onaylıyorum (canlı değil): fix/error-review-20261125 dalı review temizse main'e alınsın.",
      'Onaylıyorum: feat/remote-only dalı main\'e alınsın.', 'Onaylıyorum: fix/worktree-project sohbetine devam edilsin.',
      'Onaylıyorum: docs/features.json ve README güncellensin (canlı değil).', 'Onaylıyorum: yeni dal fix/error-review-20261201 açılsın.',
      'Onaylıyorum: origin/fix/error-review-20261125 dalı silinsin.',
      // review-guard-1 (F2): a creation verb after the name in the same clause names a branch that does not exist yet.
      "Onaylıyorum (canlı değil): fix/issue-11 dalı açılsın, sonra main'e alınsın.", 'Onaylıyorum: feat/x-report dalı oluşturulsun.',
      'Approve: create fix/issue-12 from main (not live).', 'Approve: fix/issue-13 branch is created from main.']) {
      say('damon', block(body));
      assert.deepEqual(notesOf(await step('damon')), [], `no note: ${body}`);
    }
    say('damon', block("Onaylıyorum: fix/error-review-20251125 dalı main'e alınsın, fix/issue-14 dalı açılsın."));
    assert.deepEqual(notesOf(await step('damon')), [NOTE('fix/error-review-20251125')], 'a creation verb of another clause: still a note');
    // Separate review (P3-2): "yeni"/"create" for another object, a creation verb later in the clause or a past form do not
    // make the name new. P3-3: a name after "origin/" is checked too (as the branch name without "origin/").
    for (const body of ['Onaylıyorum: fix/error-review-20251125 dalı push edilsin ve PR açılsın.',
      'Onaylıyorum (canlı değil): fix/error-review-20251125 dalında yeni sohbet açılsın.',
      'Onaylıyorum (canlı değil): fix/error-review-20251125 dalı için sohbet açılsın.',
      'Onaylıyorum: yeni review turuyla fix/error-review-20251125 dalı main e alınsın.',
      'Approve: create a chat on fix/error-review-20251125 (not live).',
      'Onaylıyorum: fix/error-review-20251125 dalı açıldı, main e alınsın.',
      'Onaylıyorum: origin/fix/error-review-20251125 dalı silinsin.']) {
      say('damon', block(body));
      assert.deepEqual(notesOf(await step('damon')), [NOTE('fix/error-review-20251125')], `a note: ${body}`);
    }
    assert.deepEqual(host.onayBranches(block('Onaylıyorum: `fix/new-a` dalı açılsın, yeni dal `fix/new-b` ve origin/fix/x ile fix/x.')), ['fix/x'], 'quotes around a new name; origin/fix/x and fix/x read once');
    // Review P4-6: a long block stays fast (each look reads at most 60 characters next to the name).
    { const long = block(Array.from({ length: 20000 }, (_, i) => `fix/a${i} ve`).join(' '));
      const t = performance.now(); assert.equal(host.onayBranches(long).length, 20000);
      assert.ok(performance.now() - t < 1000, `a block of 20,000 names is fast (${Math.round(performance.now() - t)} ms)`); }
    say('damon', 'fix/error-review-20251125 dalını kontrol ediyorum.');
    assert.deepEqual(notesOf(await step('damon')), [], 'outside an onay block: no check');
    say('s-web', block('Onaylıyorum: fix/error-review-20251125 dalı silinsin.'));
    assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
    // No repository could be read: no proof, no note.
    projects.splice(0, 1);
    say('damon', block('Onaylıyorum: fix/error-review-20251125 dalı silinsin.'));
    assert.deepEqual(notesOf(await step('damon')), [], 'no readable repository: no note');
  } finally { delete ctx.get; delete ctx.subprocess; rmSync(root, { recursive: true, force: true }); }
});

// Error review of 2026-12-03: Damon wrote "... yapılabileceğini düşünüyorum." (16:30, the cause was wrong) and "... var gibi
// duruyor" (14:47); neither form was a guess word.
await check('item 13: the guess words "düşünüyorum", "sanıyorum", "tahmin ediyorum", "gibi duruyor", "gibi görünüyor"', async () => {
  await step('damon');
  for (const [text, words] of [
    ['Bu yüzden düzeltmenin Şirket bilgileri ekranındaki alanların dağılımıyla yapılabileceğini düşünüyorum.', ['düşünüyorum']],
    ['Numarada fazladan bir "1" var gibi duruyor', ['gibi duruyor']],
    ['Sunucu kapandı, sanıyorum.', ['sanıyorum']], ['Süreyi 10 dakika olarak tahmin ediyorum.', ['tahmin ediyorum']],
    ['Rapor bitmiş gibi görünüyor.', ['gibi görünüyor']], ['DÜŞÜNÜYORUM ki bu doğru; servis çalışıyor  Gibi  görünüyor.', ['düşünüyorum', 'gibi görünüyor']],
    // Review (P3): "gibi duruyor/görünüyor" after "var", "yok" or a verb in -yor, -mış or -acak.
    ['Kayıt yok gibi duruyor.', ['gibi duruyor']], ['Servis geliyor gibi görünüyor.', ['gibi görünüyor']], ['Dosya bozulmuş gibi duruyor.', ['gibi duruyor']],
    ['Yarın bitecek gibi görünüyor.', ['gibi görünüyor']], ['Sorunun ayardan çıktığını düşünüyorum.', ['düşünüyorum']],
    // The merge with origin/main (2026-12-04): one list with the forms of item 5b; each side still counts.
    ['Servis çalışıyor olmalı, sanıyorum; bağlantı kopmuş olabilir ama kayıt var gibi duruyor.', ['çalışıyor olmalı', 'sanıyorum', 'kopmuş olabilir', 'gibi duruyor']],
    // Review of 24eb6a49 (P3): "düşünüyorum" counts after a -DIğInI/-AcAğInI clause (also after a -mayı/-meyi word and
    // with one word between), after "diye" and before "ki".
    ['Servisi yeniden başlatmayı unuttuğunu düşünüyorum.', ['düşünüyorum']], ['Ayarı değiştirmeyi unuttuğumu düşünüyorum.', ['düşünüyorum']],
    ['Servisin hâlâ çalışmadığını düşünüyorum.', ['düşünüyorum']], ['Kaydı silmeyi denediklerini düşünüyorum.', ['düşünüyorum']],
    ['Testlerin yarın biteceğini de düşünüyorum.', ['düşünüyorum']], ['Sorun ayardan çıkıyor diye düşünüyorum.', ['düşünüyorum']],
    // Review of b3f6900c (P3): after "öyle/böyle/şöyle" (24eb6a49 found these).
    ['Bence sorun ayarda, öyle düşünüyorum.', ['düşünüyorum']], ['Ben de öyle düşünüyorum.', ['düşünüyorum']],
  ]) assert.deepEqual(host.guessWords(text).words, words, `guess: ${JSON.stringify(text)}`);
  // The note path: one note for the answer of 16:30.
  say('damon', 'Bu yüzden düzeltmenin Şirket bilgileri ekranındaki alanların dağılımıyla yapılabileceğini düşünüyorum.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /guess word\(s\) "düşünüyorum" \(/, 'a note for the answer of 16:30');
  // Not Damon's guess: a quoted user sentence, a report of what another person thinks, code, a > quote line, other words.
  for (const text of ['Furkan "bence sebep ekran, öyle düşünüyorum" dedi.', 'Ayşe Hanım hatanın talebin elle değişmesinden çıktığını düşünüyor.',
    'Ali Bey bunun yarın biteceğini sanıyor.', '> Bence alanların dağılımı yanlış, düşünüyorum.', 'Komut `gibi duruyor` çıktı.', '```text\ntahmin ediyorum\n```',
    'Ekran şöyle görünüyor.', 'Tahmin edilen süre 10 dakika.', 'Düşünüyoruz demedim.', 'Dosya düşünüyorum.md ve sanıyorum_notu.txt tamam.',
    // A plan ("-mayı/-meyi düşünüyorum") and "olduğu gibi" (as it is) are normal sentences.
    'Raporu yarın eklemeyi düşünüyorum.', 'Dalı bu akşam birleştirmeyi düşünüyorum.', 'Ayar olduğu gibi duruyor.', 'Ekran olduğu gibi görünüyor.',
    // Review (P3): a plan with one word between, an object pronoun, and a likeness (not after var, yok or a verb).
    'Bunu eklemeyi çok düşünüyorum.', 'Bunu yapmayı da düşünüyorum.', 'Sizi düşünüyorum.', 'Bunu düşünüyorum.',
    'Bu ekran bir tablo gibi duruyor.', 'Kırmızı bir kutu gibi görünüyor.', 'Bıraktığım gibi duruyor.', 'Eskisi gibi duruyor.',
    // Review of 24eb6a49 (P3): "düşünüyorum" with a noun object or another complement is no belief.
    'Bu konuyu düşünüyorum.', 'Yarınki toplantıyı düşünüyorum.', 'Seçenekleri biraz daha düşünüyorum.', 'Bu konuda düşünüyorum.',
    'Yeni ekranın düzenini düşünüyorum.', 'Kaydı silmeyi düşünüyorum.',
    // Review of 4df038ca (P3): "diye" needs a left word boundary ("hediye" is no "diye").
    'Ona bir hediye düşünüyorum.'])
    assert.deepEqual(host.guessWords(text).words, [], `not Damon's guess: ${JSON.stringify(text)}`);
});

// Error review of 2026-12-03: "<N> onay daha bekliyor: …" 39 times; approvals of 2026-12-01 21:25 waited until the user
// asked for them on 2026-12-03 17:26.
await check('item 14: an old approval item behind the "onay daha bekliyor" line', async () => {
  await step('damon');
  const H = 3600000;
  const reply = (text) => { push('damon', 'turn/start', {}); typed('damon', 'durum ne'); say('damon', text); push('damon', 'turn/end', { reason: { kind: 'completed' } }); };
  const old = { id: 'a1b2c3d4', text: "Onay: Fatura şablonu dalı main'e, canlı değil", owner: 'user', created: clock - 41 * H };
  const fresh = { id: 'b1b2c3d4', text: 'Onay: Rapor ekranı düzeltmesi; yalnız yerel', owner: 'user', created: clock - 3 * H };
  const line = '**Rapor ekranı hazır.**\n\n2 onay daha bekliyor: fatura şablonu dalı, rapor ekranı.';
  const block = (body) => `**Onay gerekiyor.**\n\n\`\`\`onay\n${body}\n\`\`\`\n\n1 onay daha bekliyor: rapor ekranı.`;
  todoItems.set('damon', [fresh, old]);
  reply(line);
  const [note, more] = notesOf(await step('damon'));
  assert.equal(more, undefined, 'one note');
  assert.equal(note, `Composer Plus → Assistant: your last answer says that approvals still wait ("onay daha bekliyor" or "onay bekliyor"), and the oldest approval that waits for the user (${JSON.stringify(old.text)}) has waited 41 hours. Put this approval into your next \`onay\` block, or ask the user in one line whether it is still needed and remove the item with todo_list_remove when it is not.`);
  reply(line);
  assert.equal(notesOf(await step('damon')).length, 1, 'the next such reply gets the note again');
  todosOn = false;
  try { reply(line); assert.deepEqual(notesOf(await step('damon')), [], 'the to-do list is off: no note'); } finally { todosOn = true; }
  reply(line);
  assert.equal(notesOf(await step('damon')).length, 1, 'the to-do list is on again: the note');
  reply(block("Onaylıyorum: Fatura Şablonu dalı main'e alınsın (canlı değil)."));
  assert.deepEqual(notesOf(await step('damon')), [], 'the onay block names the oldest item: no note');
  reply(block('Onaylıyorum: rapor ekranı düzeltmesi main\'e alınsın (canlı değil).'));
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Onay: Fatura şablonu dalı main'e, canlı değil"\) has waited 41 hours/, 'a block that names only a newer item');
  todoItems.set('damon', [fresh]);
  reply(line);
  assert.deepEqual(notesOf(await step('damon')), [], 'a fresh item (3 hours): no note');
  todoItems.set('damon', [{ ...old, owner: 'agent' }, { ...old, id: 'c1b2c3d4', text: 'Senden: DSH yeniden başlat' }]);
  reply(line);
  assert.deepEqual(notesOf(await step('damon')), [], 'an item of owner agent, another mark: no note');
  todoItems.set('damon', [old]);
  for (const text of ['**Rapor ekranı hazır.** Senden bir şey gerekmiyor.', '[quiet]', '```text\n2 onay daha bekliyor: fatura\n```', '> 2 onay daha bekliyor: fatura']) {
    reply(text);
    assert.deepEqual(notesOf(await step('damon')), [], `no line: ${JSON.stringify(text)}`);
  }
  // The final reply of the turn counts: an earlier text of the turn with the line does not.
  push('damon', 'turn/start', {}); typed('damon', 'durum ne'); say('damon', line); say('damon', 'Tamam, rapor ekranı bitti.'); push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('damon')), [], 'the line only before the final reply');
  todoItems.delete('damon');
});

// Review of the error-review branch (2026-12-03): items 15 to 17, the same old approval item.
const oldItem = { id: 'a1b2c3d4', text: "Onay: Fatura şablonu dalı main'e, canlı değil", owner: 'user', created: clock - 41 * 3600000 };
const replyTurn = (text) => { push('damon', 'turn/start', {}); typed('damon', 'durum ne'); say('damon', text); push('damon', 'turn/end', { reason: { kind: 'completed' } }); };
const onayReply = (body) => `**Onay gerekiyor.**\n\n\`\`\`onay\n${body}\n\`\`\`\n\n1 onay daha bekliyor: rapor ekranı.`;
await check('item 15: the subject matches by its first two words (5-letter stems)', async () => {
  await step('damon');
  todoItems.set('damon', [oldItem]);
  replyTurn(onayReply("Onaylıyorum: Faturanın şablonu için dal main'e alınsın (canlı değil)."));
  assert.deepEqual(notesOf(await step('damon')), [], 'other suffixes of the first two words: no note');
  replyTurn(onayReply("Onaylıyorum: fatura dalı main'e alınsın (canlı değil)."));
  assert.equal(notesOf(await step('damon')).length, 1, 'only the first word: a note');
  // Review of 24eb6a49 (P2): a suffix after an apostrophe (' or ’) is not a word of its own ("Promes'in", "SAP'ye").
  for (const [text, body] of [["Onay: Promes'in kurtarma görevi, canlı değil", "Onaylıyorum: Promes kurtarma görevi dalı main'e alınsın (canlı değil)."],
    ["Onay: SAP'ye fiyat listesi aktarımı", 'Onaylıyorum: SAP fiyat listesi aktarımı yapılsın (canlı değil).'],
    ['Onay: Promes’in kurtarma görevi', 'Onaylıyorum: Promes kurtarma görevi main’e alınsın (canlı değil).'],
    ['Onay: SAP fiyat listesi aktarımı', 'Onaylıyorum: SAP’ye fiyat listesi aktarılsın (canlı değil).']]) {
    todoItems.set('damon', [{ ...oldItem, text }]);
    replyTurn(onayReply(body));
    assert.deepEqual(notesOf(await step('damon')), [], `an apostrophe suffix: ${text} / ${body}`);
  }
  todoItems.set('damon', [{ ...oldItem, text: "Onay: SAP'ye fiyat listesi aktarımı" }]);
  replyTurn(onayReply('Onaylıyorum: SAP raporu main’e alınsın (canlı değil).'));
  assert.equal(notesOf(await step('damon')).length, 1, 'another second word after the apostrophe fix: a note');
  todoItems.delete('damon');
});
await check('item 16: a subject of fewer than 4 characters uses the whole text after "Onay:"', async () => {
  await step('damon');
  for (const text of ['Onay: Z: Rapor ekranı canlıya', 'Onay: ;Tether imzası yenilensin']) {
    todoItems.set('damon', [{ ...oldItem, text }]);
    replyTurn(onayReply("Onaylıyorum: Yazıcı dalı main'e alınsın (canlı değil)."));
    assert.equal(notesOf(await step('damon')).length, 1, `a short subject: ${text}`);
  }
  todoItems.set('damon', [{ ...oldItem, text: 'Onay: Z: Rapor ekranı canlıya' }]);
  replyTurn(onayReply('Onaylıyorum: Z rapor ekranı canlıya alınsın.'));
  assert.deepEqual(notesOf(await step('damon')), [], 'a short subject named in the block: no note');
  todoItems.delete('damon');
});
await check('item 17: a final reply without "bekliyor" reads no rollback marker', async () => {
  await step('damon');
  todoItems.set('damon', [oldItem]);
  let reads = 0; const marker = { seq: seq++, type: 'user/message', data: { content: [], source: { kind: 'composer-plus-rollback' } } };
  Object.defineProperty(marker, 'sourceEventSeqs', { enumerable: true, get: () => { reads += 1; return [marker.seq]; } });
  logs.get('damon').push(marker); for (const fn of listeners.get('session/event') ?? []) fn(sessionOf('damon'), marker);
  reads = 0; replyTurn('Tamam, rapor ekranı bitti.');
  assert.equal(reads, 0, 'a reply without the line: no rollback scan');
  replyTurn('2 onay daha bekliyor: fatura şablonu dalı, rapor ekranı.');
  assert.equal(notesOf(await step('damon')).length, 1, 'the line after a marker: a note');
  todoItems.delete('damon');
});

// Error review of 2026-12-06 (Damon's chat, 2026-12-05 21:52 to 2026-12-06 03:28): Damon kept its pending approvals as
// items of owner "agent" with a `waiting` reason, and its final replies said "7 onay bekliyor:" (no "daha"), so the
// old-approval note did not see eight items that waited 15 to 50 hours. The item's age starts at `waiting.since`.
const oldNote = (text, hours) => `Composer Plus → Assistant: your last answer says that approvals still wait ("onay daha bekliyor" or "onay bekliyor"), and the oldest approval that waits for the user (${JSON.stringify(text)}) has waited ${hours} hours. Put this approval into your next \`onay\` block, or ask the user in one line whether it is still needed and remove the item with todo_list_remove when it is not.`;
await check('item 14b: an agent item that waits for an approval, behind the "onay bekliyor" line', async () => {
  await step('damon');
  const H = 3600000;
  const subject = "Hata incelemesi 05.12: Composer Plus 05.12 dalı ve ProsoLocal tarih biçimi dalı main'e, 05.12 kural önerileri (canlı değil)";
  // created is 60 hours ago on purpose: the age of an agent item starts at waiting.since, not at created.
  const agentItem = (hours, reason = 'Onay bekleniyor (CANLI DEPLOY butonundan sonra blokta istenecek)') => ({ id: 'd1b2c3d4', text: subject, owner: 'agent', created: clock - 60 * H, waiting: { reason, since: clock - hours * H } });
  const reply7 = '**Bitti.**\n\n7 onay bekliyor:\n- Dal kaldırma koruması';
  todoItems.set('damon', [agentItem(25)]);
  replyTurn(reply7);
  let notes = notesOf(await step('damon'));
  assert.equal(notes.length, 1, 'one note');
  assert.equal(notes[0], oldNote(subject, 25), 'the item text and 25 hours');
  replyTurn('**Bitti.**\n\n7 onay daha bekliyor:\n- Dal kaldırma koruması');
  assert.equal(notesOf(await step('damon')).length, 1, 'the old line "onay daha bekliyor" still counts for an agent item');
  todoItems.set('damon', [agentItem(23)]);
  replyTurn(reply7);
  assert.deepEqual(notesOf(await step('damon')), [], 'waiting 23 hours (created 60 hours ago): no note, the age is waiting.since');
  // The waiting reason must name an approval: a word that starts with "onay" or "approval", not inside another word.
  for (const reason of ["PRS deneme koşusunun çıktısı Furkan'dan bekleniyor", 'Sonay Hanım yanıtı bekleniyor', 'Furkan dosyayı verecek', 'disapproval notu']) {
    todoItems.set('damon', [agentItem(30, reason)]);
    replyTurn(reply7);
    assert.deepEqual(notesOf(await step('damon')), [], `no approval word: ${reason}`);
  }
  for (const reason of ["Onayı Furkan'dan bekleniyor", 'Onaylar toplanıyor', 'Approval needed', 'ONAY BEKLENİYOR', 'Canlı deploy butonundan sonra blokta onay istenecek']) {
    todoItems.set('damon', [agentItem(30, reason)]);
    replyTurn(reply7);
    assert.equal(notesOf(await step('damon')).length, 1, `an approval word: ${reason}`);
  }
  // An agent item without a waiting reason is no approval, also with the mark "Onay:" in its text.
  todoItems.set('damon', [{ ...agentItem(30), waiting: undefined }, { ...agentItem(30), id: 'e1b2c3d4', text: 'Onay: Başka iş', waiting: undefined }]);
  replyTurn(reply7);
  assert.deepEqual(notesOf(await step('damon')), [], 'no waiting reason: no note');
  // An `onay` block of the reply that names the first two words of the subject: no note.
  todoItems.set('damon', [agentItem(30)]);
  replyTurn(`**Onay gerekiyor.**\n\n\`\`\`onay\nOnaylıyorum: Hata incelemesi dalları main'e alınsın (canlı değil).\n\`\`\`\n\n7 onay bekliyor:\n- Dal kaldırma koruması`);
  assert.deepEqual(notesOf(await step('damon')), [], 'the onay block names the item: no note');
  replyTurn(`**Onay gerekiyor.**\n\n\`\`\`onay\nOnaylıyorum: Tether imzası yenilensin (canlı değil).\n\`\`\`\n\n7 onay bekliyor:\n- Dal kaldırma koruması`);
  assert.equal(notesOf(await step('damon')).length, 1, 'a block that names another approval: a note');
  // The line only in a fenced code block or a > quote line: no note.
  for (const text of ['**Bitti.**\n\n```text\n7 onay bekliyor:\n- Dal kaldırma koruması\n```', '**Bitti.**\n\n> 7 onay bekliyor:\n> - Dal kaldırma koruması', '**Bitti.** Senden bir şey gerekmiyor.']) {
    replyTurn(text);
    assert.deepEqual(notesOf(await step('damon')), [], `no line outside code and quotes: ${JSON.stringify(text)}`);
  }
  // A withdrawn final reply is ignored, in both rollback kinds.
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    push('damon', 'turn/start', {}); typed('damon', 'durum ne'); say('damon', '**Hazır.**'); const gone = say('damon', reply7);
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [gone.seq] }); push('damon', 'turn/end', { reason: { kind: 'completed' } });
    assert.deepEqual(notesOf(await step('damon')), [], `${kind}: a withdrawn reply gets no note`);
  }
  // The to-do list is off: no note.
  todosOn = false;
  try { replyTurn(reply7); assert.deepEqual(notesOf(await step('damon')), [], 'the to-do list is off: no note'); } finally { todosOn = true; }
  // Both kinds: the oldest one counts, by waiting.since for an agent item and by created for a user item.
  const userItem = { id: 'a1b2c3d4', text: "Onay: Fatura şablonu dalı main'e, canlı değil", owner: 'user', created: clock - 41 * H };
  todoItems.set('damon', [userItem, agentItem(50)]);
  replyTurn(reply7);
  assert.deepEqual(notesOf(await step('damon')), [oldNote(subject, 50)], 'the agent item (50 hours) is older than the user item (41 hours)');
  todoItems.set('damon', [userItem, agentItem(30)]);
  replyTurn(reply7);
  assert.deepEqual(notesOf(await step('damon')), [oldNote(userItem.text, 41)], 'the user item (41 hours) is older than the agent item (30 hours)');
  todoItems.set('damon', [{ ...userItem, created: clock - 3 * H }, agentItem(5)]);
  replyTurn(reply7);
  assert.deepEqual(notesOf(await step('damon')), [], 'two fresh items: no note');
  todoItems.delete('damon');
});

// Review of the 2026-12-06 branch (P3-1): "onay bekliyor" in an ordinary sentence is no waiting line. The line is
// "onay daha bekliyor" or "<N> onay bekliyor" (Damon's replies: "6 onay daha bekliyor:", "7 onay bekliyor:").
await check('item 14c: "onay bekliyor" is a waiting line only after a number', async () => {
  await step('damon');
  const H = 3600000;
  todoItems.set('damon', [
    { id: 'd1b2c3d4', text: 'Hata incelemesi 05.12: Composer Plus dalı', owner: 'agent', created: clock - 60 * H, waiting: { reason: 'Onay bekleniyor', since: clock - 30 * H } },
    { id: 'a1b2c3d4', text: "Onay: Fatura şablonu dalı main'e, canlı değil", owner: 'user', created: clock - 41 * H }]);
  for (const text of ["**Bitti.** Furkan'ın onay bekliyor mu?", '**Bitti.**\n\nÖdeme onay bekliyor.', '**Bitti.** Bu işlem onay bekliyor.', 'Sipariş onay bekliyor, yarın bakılır.',
    'Rapor onay bekliyor mu diye sordu.', 'Taslak onay bekliyor']) {
    replyTurn(text);
    assert.deepEqual(notesOf(await step('damon')), [], `an ordinary sentence: ${JSON.stringify(text)}`);
  }
  for (const text of ['**Bitti.**\n\n7 onay bekliyor:\n- Dal kaldırma koruması', '6 onay daha bekliyor:\n- Dal kaldırma koruması', '**Bitti.**\n\n12  onay bekliyor: dal kaldırma koruması', '1 onay bekliyor.']) {
    replyTurn(text);
    assert.equal(notesOf(await step('damon')).length, 1, `a waiting line: ${JSON.stringify(text)}`);
  }
  todoItems.delete('damon');
});
// Review of the 2026-12-06 branch (P3-3): a waiting reason where the approval is already given is no approval that
// waits. Damon's real reasons of 2026-12-05 / 06 are the rows that count.
await check('item 14d: a waiting reason counts only when an approval still waits', async () => {
  await step('damon');
  const H = 3600000;
  const withReason = (reason) => [{ id: 'd1b2c3d4', text: 'Hata incelemesi 05.12: Composer Plus dalı', owner: 'agent', created: clock - 60 * H, waiting: { reason, since: clock - 30 * H } }];
  for (const reason of ['Furkan onayladı, test bekleniyor', 'Onaylandı; deploy bekleniyor', 'Approval granted, waiting for CI', 'Onaysız dal bekleniyor', 'ONAYLANDI, CI bekleniyor',
    'Onaylandığı için CI bekleniyor',
    "PRS deneme koşusunun çıktısı Furkan'dan bekleniyor"]) {
    todoItems.set('damon', withReason(reason));
    replyTurn('**Bitti.**\n\n7 onay bekliyor:\n- Dal kaldırma koruması');
    assert.deepEqual(notesOf(await step('damon')), [], `no approval waits: ${reason}`);
  }
  for (const reason of ['CANLI DEPLOY satırı bekleniyor', 'canlı deploy satırı bekleniyor', '2.19 deneme, main ve CI onayı bekleniyor', 'Onay bekleniyor (CANLI DEPLOY butonundan sonra blokta istenecek)',
    'Sohbet sınırı doldu; yeni sohbet için onay bekleniyor', 'Veri taşıma ve Google kararı, canlı siteyi okuma onayı bekleniyor',
    'Auto review index.js düzenlemesini reddetti; yeni onay bekleniyor', 'Onaylar toplanıyor',
    // Review of the merge (P3-1): a future or passive form still waits.
    'Onaylanması bekleniyor', 'Furkan onaylanmasını bekliyor', 'main birleştirmesi onaylanacak']) {
    todoItems.set('damon', withReason(reason));
    replyTurn('**Bitti.**\n\n7 onay bekliyor:\n- Dal kaldırma koruması');
    assert.equal(notesOf(await step('damon')).length, 1, `an approval waits: ${reason}`);
  }
  todoItems.delete('damon');
});

// Error review of 2026-12-02 (2026-12-01): "… yani kullanıcılar hâlâ 30.11 sürümünü kullanıyor olmalı." was a guess that
// the guess words did not find. The epistemic forms -Iyor olmalı, -mIş olmalı and -mIş olabilir count; a deontic
// "hazır/dolu/aynı olmalı" does not.
await check('item 5b: the guess forms -yor olmalı, -mış olmalı, -mış olabilir', async () => {
  await step('damon');
  for (const [text, word] of [['Çıktıya göre canlıya geçiş adımı daha başlamadı, yani kullanıcılar hâlâ 30.11 sürümünü kullanıyor olmalı.', 'kullanıyor olmalı'],
    ['Servis şu an çalışıyor olmalı.', 'çalışıyor olmalı'], ['Deploy çoktan bitmiş olmalı.', 'bitmiş olmalı'], ['Bağlantı kopmuş olabilir.', 'kopmuş olabilir'],
    ['Ajan dosyayı görmüş olabilir.', 'görmüş olabilir'], ['Kayıt silinmiş olmalıdır.', 'silinmiş olmalıdır'], ['İŞ BİTMİŞ OLMALI.', 'bitmiş olmalı'],
    ['Kullanıcı maili okumuş olabilir, bakmadım.', 'okumuş olabilir'], ['Sunucu düşmüş  olmalı', 'düşmüş olmalı']]) {
    assert.deepEqual(host.guessWords(text).words, [word], text);
  }
  // Deontic forms, code, quotes, other words: none.
  for (const text of ['Dosya hazır olmalı.', 'Tablo dolu olmalı.', 'İki değer aynı olmalı.', 'Test ortamı hazır olmalı.', 'Komut: `servis çalışıyor olmalı`',
    'Furkan "deploy bitmiş olmalı" dedi.', '> bağlantı kopmuş olabilir\nTamam.', 'Bu olabilir.', 'Servis çalışıyor, olmalı da.', 'Dal main\'e alınmış.', 'Testler geçmiş, kanıt: npm test exit 0.',
    'Kontrol edilmeli; sonuç olabilir mi?', '```text\nkopmuş olabilir\n```',
    // Review 1 (P3): a requirement or a precondition with a verb ("için", "önce", -madan/-meden, "kadar", "her zaman", a
    // "Senden:" line) is no guess.
    'Deploy için testler geçmiş olmalı.', "Main'e almadan önce review temiz geçmiş olmalı.", "Senden: SAP'de alan açılmış olmalı.",
    'Yarın sabaha kadar yedek alınmış olmalı.', 'İzleyici her zaman çalışıyor olmalı.', "**Senden:** SAP'de alan açılmış olmalı.", 'Commit etmeden testler geçmiş olmalı.']) {
    assert.deepEqual(host.guessWords(text).words, [], `no guess: ${JSON.stringify(text)}`);
  }
  // The guesses of 2026-11-26 and 2026-12-01 still count; a requirement word in another clause does not hide them.
  for (const [text, word] of [['Bir olasılık var: klasör ağ paylaşımındaysa kablo çıkınca bağlantı kopmuş olabilir.', 'kopmuş olabilir'],
    ['Kullanıcılar hâlâ 30.11 sürümünü kullanıyor olmalı.', 'kullanıyor olmalı'], ['Deploy için baktım, servis hâlâ çalışıyor olmalı.', 'çalışıyor olmalı'],
    // Review 2 (P3): "-mIş olabilir" is never a requirement; "için" after -DIğI means "because"; "önce" after a time word
    // means "ago".
    ['Canlıya geçiş başlamadığı için kullanıcılar hâlâ eski sürümü kullanıyor olmalı.', 'kullanıyor olmalı'],
    ['Log dosyası olmadığı için servis çökmüş olabilir.', 'çökmüş olabilir'], ['Deploy 10 dakika önce bitmiş olmalı.', 'bitmiş olmalı'],
    ['Servis 2 saat önce durmuş olmalı.', 'durmuş olmalı'], ['Deploy için testler geçmiş olabilir.', 'geçmiş olabilir'],
    ['Senden: SAP tarafında alan açılmış olabilir, kontrol eder misin?', 'açılmış olabilir'],
    // Review 3 (P3, P4): more "ago" words, and "because" after -DIğIm and -AcAğI.
    ['Deploy az önce bitmiş olmalı.', 'bitmiş olmalı'], ['Deploy biraz önce bitmiş olmalı.', 'bitmiş olmalı'], ['Deploy bir süre önce bitmiş olmalı.', 'bitmiş olmalı'],
    ['Deploy 10 dk önce bitmiş olmalı.', 'bitmiş olmalı'], ['Ben baktığım için servis çalışıyor olmalı.', 'çalışıyor olmalı'],
    ['Servis çalışmayacağı için iş durmuş olmalı.', 'durmuş olmalı']]) {
    assert.ok(host.guessWords(text).words.includes(word), `still a guess: ${text}`);
  }
  // Review 2 (P4): a question with "mı/mi/mu/mü" and a requirement with "öncesi" are no guess.
  for (const text of ["Bu dal main'e alınmış olmalı mı?", 'Servis çalışıyor olmalı mı?', 'Bağlantı kopmuş olabilir mi?', 'Kayıt silinmiş olmalıdır mı?',
    'Merge öncesi testler geçmiş olmalı.', 'Yedek 10 dakika önceden alınmış olmalı.', 'Bunun için testler geçmiş olmalı.',
    // Review 3 (P4): "-DAn <time> önce" means "before" (a requirement), "öncesinde" too; "diğerleri için" is no -DIğI.
    "Deploy'dan 10 dakika önce yedek alınmış olmalı.", 'Canlıya geçişten 1 gün önce testler geçmiş olmalı.', "Deploy'dan az önce yedek alınmış olmalı.",
    'Deploy öncesinde testler geçmiş olmalı.', 'Diğerleri için testler geçmiş olmalı.',
    // Review 4 (P4): a plural noun (-AcAklAr, -klAr) before "için" is a purpose, not "because".
    'Yapılacaklar için onay alınmış olmalı.', 'Silinecekler için yedek alınmış olmalı.', 'Artıklar için temizlik yapılmış olmalı.']) {
    assert.deepEqual(host.guessWords(text).words, [], `no guess: ${JSON.stringify(text)}`);
  }
  { const big = `${'deploy için testler geçmiş olmalı, '.repeat(9000)}`; const t = performance.now(); assert.deepEqual(host.guessWords(big).words, []);
    assert.ok(performance.now() - t < 300, `9000 requirement clauses on one line are fast (${Math.round(performance.now() - t)} ms)`); }
  say('damon', 'Kullanıcılar hâlâ 30.11 sürümünü kullanıyor olmalı.');
  assert.match(notesOf(await step('damon'))[0] ?? '', /guess word\(s\) "kullanıyor olmalı" \(/, 'the note of 2026-12-01');
  // The note is unchanged for "hazır olmalı" (READY_CLAIM) and gives no guess note.
  say('damon', 'Test ortamı hazır olmalı.');
  assert.deepEqual(notesOf(await step('damon')), [], 'a deontic "hazır olmalı": no note');
  // A verb stem has at most 40 letters, so a giant word is no guess form and the note stays short.
  { const big = `${'a'.repeat(300000)}ıyor olmalı`; const t = performance.now(); assert.deepEqual(host.guessWords(big).words, [], 'a 300k-letter word');
    assert.ok(performance.now() - t < 300, `a 300k-letter word is fast (${Math.round(performance.now() - t)} ms)`); }
  { const big = 'çalışıyor '.repeat(30000); const t = performance.now(); assert.deepEqual(host.guessWords(big).words, []);
    assert.ok(performance.now() - t < 300, `30k -yor words without olmalı are fast (${Math.round(performance.now() - t)} ms)`); }
});

// Error review of 2026-12-02 (2026-12-01 17:26): the user typed "CANLI DEPLOY PROSOLOCAL <sha> ŞİMDİ", Damon started the
// deploy subagent and wrote "Senden bir şey gerekmiyor." without an approval for a read-only check after the deploy. The
// deploy hung and nobody could look at the server for 2 hours.
await check('item 11: a live deploy line without a read-only check after it', async () => {
  await step('damon');
  const NOTE = host.DEPLOY_FOLLOW_NOTE;
  assert.equal(typeof NOTE, 'string', 'index.js exports DEPLOY_FOLLOW_NOTE');
  assert.match(NOTE, /health address/); assert.match(NOTE, /commitSha/); assert.match(NOTE, /one `onay` block/); assert.match(NOTE, /deploy log, the process list/);
  assert.doesNotMatch(NOTE, /https?:|PROSOLOCAL|PROMES/, 'generic: no URL and no product');
  const sha = '9de0978b36c46587a9216768ffb386647f3b99d9';
  const deployTurn = (line, reply) => { push('damon', 'turn/start', {}); const m = typed('damon', line); say('damon', reply); push('damon', 'turn/end', { reason: { kind: 'completed' } }); return m; };
  deployTurn(`CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`, '**Deploy başladı.** ProsoLocal deploy alt ajanda sürüyor.\n\nSenden bir şey gerekmiyor.');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a step without a message: the note waits');
  assert.deepEqual(notesOf(await step('damon')), [NOTE], '2026-12-01: no read-only check');
  push('damon', 'turn/start', {}); push('damon', 'user/message', { content: [{ type: 'text', text: 'news' }], source: { kind: 'composer-plus-assistant-news' } });
  say('damon', '[quiet]'); push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('damon')), [], 'once per deploy message');
  deployTurn(`Onaylıyorum: CANLI DEPLOY PROMES ${sha} SAAT 18:30`, 'Tamam, saat 18:30.');
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'with "Onaylıyorum:" and SAAT');
  // Review 1 (P4): after a DSH restart the memory is empty; the note that dsh logged after the deploy line (a
  // user/message of the guard source) keeps it once.
  push('damon', 'turn/start', {}); typed('damon', `CANLI DEPLOY PROSO ${sha} ŞİMDİ`); say('damon', 'Başladı.');
  push('damon', 'user/message', { content: [{ type: 'text', text: NOTE }], source: { kind: 'composer-plus-assistant-guard', form: 'snapshot' } });
  say('damon', 'Tamam.'); push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('damon')), [], 'the log already has the note for this deploy line');
  // The answer asks for the read-only check: none.
  for (const reply of ["**Deploy başladı.**\n\n```onay\nOnaylıyorum: deploy bitince ProsoLocal sunucusu yalnız okuma ile kontrol edilsin (deploy logu, süreç listesi, sağlık adresi).\n```",
    "Başladı.\n\n```onay\nOnaylıyorum: Proso sunucusunda salt okunur kontrol (deploy logu ve süreçler) yapılsın.\n```",
    // Review 1 (P4): more read-only words.
    "Başladı.\n\n```onay\nOnaylıyorum: deploy sonrası ProsoLocal sunucusu salt okuma ile kontrol edilsin.\n```",
    "Başladı.\n\n```onay\nOnaylıyorum: deploy sonrası sunucu sadece okuyarak kontrol edilsin.\n```",
    "Başladı.\n\n```onay\nOnaylıyorum: deploy sonrası salt-okunur sunucu kontrolü yapılsın.\n```"]) {
    deployTurn(`CANLI DEPLOY PROSO ${sha} ŞİMDİ`, reply);
    assert.deepEqual(notesOf(await step('damon')), [], `a read-only block: ${reply.slice(-60)}`);
  }
  deployTurn(`CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`, "Başladı.\n\n```onay\nOnaylıyorum: Promes test ortamı kurulsun (canlı değil).\n```");
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'a block without a read-only word');
  deployTurn(`CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`, 'Kontrolü yalnız okuma ile yapacağım.');
  assert.deepEqual(notesOf(await step('damon')), [NOTE], 'the words outside an onay block');
  // Not the strict line, or not the newest typed message: none.
  for (const line of [`CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ: 2.19'a`, 'deploy nasıl gitti?', 'canlı deploy ne zaman?', `Furkan: "CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ"`]) {
    deployTurn(line, 'Tamam.');
    assert.deepEqual(notesOf(await step('damon')), [], `not the strict line: ${line}`);
  }
  push('damon', 'turn/start', {}); typed('damon', `CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`); say('damon', 'Başladı.'); typed('damon', 'durum ne?'); say('damon', 'Sürüyor.'); push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('damon')), [], 'a later typed message');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    push('damon', 'turn/start', {}); const m = typed('damon', `CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`); say('damon', 'Başladı.');
    push('damon', 'user/message', { content: [], source: { kind } }, { sourceEventSeqs: [m.seq] }); push('damon', 'turn/end', { reason: { kind: 'completed' } });
    assert.deepEqual(notesOf(await step('damon')), [], `${kind}: a withdrawn deploy line`);
  }
  // Rule 10 (review 2, P3): the copied events of a fork end with the deploy line: the line is the parent's, no note.
  push('damon', 'turn/start', {}); typed('damon', `CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`); say('damon', 'Başladı.');
  inherited.set('damon', logs.get('damon').length);
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('damon')), [], 'a fork: the copied deploy line');
  inherited.delete('damon');
  push('s-web', 'turn/start', {}); typed('s-web', `CANLI DEPLOY PROSOLOCAL ${sha} ŞİMDİ`); say('s-web', 'Başladı.'); push('s-web', 'turn/end', { reason: { kind: 'completed' } });
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
});

// Error review of 2026-12-02 (2026-12-01): onay blocks said "süren üç iş aynı kapsamla sürsün" after the claim that Auto
// review compares each step only with the newest approval. The live Auto review policy says the opposite ("Never deny
// only because the approval is not the latest human message"; an approval lasts 720 minutes).
await check('item 12: an onay block that approves running work again', async () => {
  await step('damon');
  assert.equal(typeof host.reapprovalNote, 'function', 'index.js exports reapprovalNote');
  for (const [body, context] of [["Onaylıyorum: süren üç iş aynı kapsamla sürsün, Promes dalı main'e alınsın (canlı değil).", 'süren üç iş aynı kapsamla sürsün'],
    ["Onaylıyorum: Tether dalı main'e alınsın; süren garanti ve ProsoLocal işleri sürsün (canlı değil).", 'süren garanti ve ProsoLocal işleri sürsün'],
    ['Onaylıyorum: Composer Plus bakımı AYNI KAPSAMLA SÜRSÜN (canlı değil).', 'AYNI KAPSAMLA SÜRSÜN']]) {
    say('damon', `**Onay gerekiyor.**\n\n\`\`\`onay\n${body}\n\`\`\``);
    const [note, more] = notesOf(await step('damon'));
    assert.equal(more, undefined, `one note: ${body}`);
    assert.equal(note, host.reapprovalNote(context), body);
    assert.match(note, /12 hours/); assert.match(note, /stop word/); assert.match(note, /end of the work/);
    // Review 1 (P3): Damon's rules ask for a new approval after a refusal, a later stop word or 12 hours; the note says so.
    assert.match(note, /an Auto review refusal in that chat/); assert.match(note, /a later message of the user with a stop word/); assert.match(note, /older than 12 hours/);
    assert.match(note, /When none of these applies, write the block again with only the new work\.$/);
  }
  // Review 1 (P3): the user typed a stop word after the first approval, so Damon's rules need a new approval of the
  // running work. The note does not tell Damon to drop it (it names the stop word as an exception).
  typed('damon', "Onaylıyorum: Promes dalı main'e alınsın (canlı değil).");
  typed('damon', 'o kullanıcıları kapatmasın');
  say('damon', "**Onay gerekiyor.**\n\n```onay\nOnaylıyorum: süren Promes işi aynı kapsamla sürsün (canlı değil).\n```");
  { const [note] = notesOf(await step('damon'));
    assert.match(note ?? '', /a later message of the user with a stop word/, 'the stop-word case: the note keeps the exception');
    assert.doesNotMatch(note ?? '', /does not go into a new approval sentence\. Write the block again/, 'no unconditional order to drop it'); }
  for (const text of ['Süren işler aynı kapsamla sürsün.', "```onay\nOnaylıyorum: Promes dalı main'e alınsın (canlı değil).\n```",
    "```onay\nOnaylıyorum: süren testler bitince dal main'e alınsın (canlı değil).\n```", '```text\nOnaylıyorum: süren işler sürsün.\n```',
    "```onay\nOnaylıyorum: Promes dalı main'e alınsın (canlı değil).\n```\n\nSüren işler aynı kapsamla sürüyor."]) {
    say('damon', text);
    assert.deepEqual(notesOf(await step('damon')), [], `no note: ${JSON.stringify(text)}`);
  }
  say('s-web', '```onay\nOnaylıyorum: süren işler aynı kapsamla sürsün.\n```');
  assert.deepEqual(notesOf(await step('s-web')), [], 'another chat: no note');
});

await check('item 19: a denied chat_send or send_message, and a subagent limit', async () => {
  const SENT = /A denied chat_send or send_message was not delivered: the target did not get it, and the denial did not change its state\. Check list_agents or chats_list before you write what it is doing\.$/;
  // Review 1 (P2): the assistant cannot call wait_agent, so each tool that a note names must be free for it.
  for (const text of [host.LIMIT_NOTE, host.SENT_DENIED]) for (const named of text.match(/\b[a-z]+_[a-z_]+\b/g) ?? []) assert.ok(host.assistantFreeTool(named), `the note names ${named}, which the assistant cannot call`);
  assert.doesNotMatch(host.LIMIT_NOTE, /wait_agent/, 'no wait_agent');
  const denied = (name, callId) => {
    push('damon', 'tool/call', { name, callId, arguments: '{}' });
    push('damon', 'tool/result', result(callId, 'Error: Auto review denied this tool call and it did not run.', true));
  };
  // 2026-12-04 12:05: a denied send_message to a running subagent; Damon wrote that the work had not happened.
  push('damon', 'turn/start', {});
  denied('send_message', 'g1');
  assert.match(notesOf(await step('damon', []))[0] ?? '', SENT, 'send_message');
  denied('chat_send', 'g2');
  assert.match(notesOf(await step('damon', []))[0] ?? '', SENT, 'chat_send');
  denied('bash', 'g3');
  assert.doesNotMatch(notesOf(await step('damon', []))[0] ?? '', /not delivered/, 'another tool: the note is unchanged');
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  // 2026-12-04 15:15-15:23: six calls returned "subagent limit reached" while 8 children ran. One note per turn.
  const LIMIT = 'Error: subagent limit reached (active child limit: 8); wait for an existing child to finish or complete this work with the current agents';
  const limited = (name, callId) => {
    push('damon', 'tool/call', { name, callId, arguments: '{}' });
    push('damon', 'tool/result', result(callId, LIMIT, true));
  };
  push('damon', 'turn/start', {});
  limited('subagent', 'l1'); limited('send_message', 'l2');
  const [limit, more] = notesOf(await step('damon', []));
  assert.equal(more, undefined, 'one note');
  assert.match(limit ?? '', /Do not call subagent again in this turn until a child finishes: end the turn \(list_agents shows the children\) and tell the user in one line which work waits\.$/);
  limited('subagent', 'l3');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'one note per turn');
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  push('damon', 'turn/start', {});
  push('damon', 'tool/call', { name: 'bash', callId: 'l4', arguments: '{}' });
  push('damon', 'tool/result', result('l4', LIMIT, true));
  assert.deepEqual(notesOf(await step('damon', [])), [], 'another tool: no note');
  limited('subagent', 'l5');
  assert.equal(notesOf(await step('damon', [])).length, 1, 'a new turn: a new note');
  push('s-web', 'turn/start', {});
  push('s-web', 'tool/call', { name: 'subagent', callId: 'w9', arguments: '{}' });
  push('s-web', 'tool/result', result('w9', LIMIT, true));
  assert.deepEqual(notesOf(await step('s-web', [])), [], 'another chat: no note');
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  push('damon', 'turn/start', {});
  limited('subagent_fork', 'l6');
  assert.equal(notesOf(await step('damon', [])).length, 1, 'subagent_fork: a note');
  push('damon', 'turn/end', { reason: { kind: 'completed' } });
  push('damon', 'turn/start', {});
  limited('send_message', 'l7');
  assert.equal(notesOf(await step('damon', [])).length, 1, 'send_message alone: a note');
});

await check('item 20: main is ahead of the live copy (live-copy-check)', async () => {
  // 2026-12-04 16:55 and 16:58: a subagent's notice said "MIXED"; Damon replied only [quiet] (third day behind main).
  const msg = (id, kind, text) => ({ id, role: 'user', source: { kind, senderSessionId: 'c1' }, content: [{ type: 'text', text: 'Background subagent c1 finished.' }, { type: 'text', text }] });
  // The script's own lines (scripts/live-copy-check.mjs): a line that is exactly MIXED, or MATCH <sha> <subject> (N commits behind main).
  const mixed = msg('a1', 'subagent-settled', 'Merged into main.\nlive-copy-check.mjs output:\nclient.js none\nMIXED');
  const [note, more] = notesOf(await step('damon', [mixed]));
  assert.equal(more, undefined, 'one note');
  assert.equal(note, host.LIVE_BEHIND_NOTE);
  assert.match(note, /^Composer Plus → Assistant: this report says that scripts\/live-copy-check\.mjs printed MIXED or 'N commits behind main' \(the Composer Plus live copy is behind main\)\. If the live copy is not yet approved, ask the user in this turn's reply for the live copy approval with the main SHA \(and a screenshot when the change is visible\)\. Do not reply only \[quiet\]\.$/);
  assert.deepEqual(notesOf(await step('damon', [mixed])), [], 'the same message: once');
  // Review round 1 of the docs (P3): a copy report quotes the check before (behind) and after (newest); only the last line counts.
  for (const [i, text] of ['Before:\nMATCH abc1234 Old (3 commits behind main)\nAfter:\nMATCH 287cf2ec New (newest main commit)', 'client.js none\nMIXED\nAfter the copy:\nMATCH 287cf2ec New (newest main commit)'].entries()) assert.deepEqual(notesOf(await step('damon', [msg(`a-copied${i}`, 'subagent-settled', text)])), [], `no note after a good copy: ${text}`);
  assert.equal(notesOf(await step('damon', [msg('a-stale', 'subagent-settled', 'MATCH 287cf2ec New (newest main commit)\nmain moved on:\nMATCH 287cf2ec New (2 commits behind main)')])).length, 1, 'the last line is behind: a note');
  assert.equal(notesOf(await step('damon', [msg('a2', 'agent-message', 'MATCH abc1234 Subject (3 commits behind main)')])).length, 1, 'a real MATCH line, 3 commits behind');
  assert.equal(notesOf(await step('damon', [msg('a2b', 'agent-message', 'MATCH abc1234 Subject (1 commit behind main)')])).length, 1, '1 commit behind');
  for (const [i, text] of ['MATCH 287cf2ec Subject (newest main commit)', 'MATCH abc1234 Subject (0 commits behind main)', '0 commits behind main', 'The live copy is 3 commits behind main.', 'The MIXED mode of the dialog', '`MIXED` means the live files differ', 'The mixed results were fine.', 'Tests passed.'].entries()) assert.deepEqual(notesOf(await step('damon', [msg(`a-no${i}`, 'subagent-settled', text)])), [], `no note: ${text}`);
  // Review of G4 (P3): a message without an id is keyed by the object; the same object gives no second note.
  const noId = { role: 'user', source: { kind: 'subagent-settled', senderSessionId: 'c1' }, content: [{ type: 'text', text: 'client.js none\nMIXED' }] };
  assert.equal(notesOf(await step('damon', [noId])).length, 1, 'no id: one note');
  assert.deepEqual(notesOf(await step('damon', [noId])), [], 'no id, the same object: once');
  assert.equal(notesOf(await step('damon', [{ ...noId, content: [{ type: 'text', text: 'MIXED' }] }])).length, 1, 'no id, another object: its own note (not keyed by undefined)');
  // The seen set keeps the newest 200: the first of 201 ids is forgotten and gets a note again.
  const many = Array.from({ length: 201 }, (_, i) => msg(`b${i}`, 'subagent-settled', 'MIXED'));
  assert.equal(notesOf(await step('damon', many)).length, 1, '201 reports in one step: one note');
  assert.equal(notesOf(await step('damon', [many[0]])).length, 1, 'the bound: the oldest id gets a note again');
  assert.deepEqual(notesOf(await step('damon', [many[200]])), [], 'the newest id is still known');
  // Line anchors: MIXED must be the whole line; a CRLF line counts.
  assert.deepEqual(notesOf(await step('damon', [msg('c1', 'subagent-settled', 'Status: MIXED')])), [], 'no note: Status: MIXED');
  assert.equal(notesOf(await step('damon', [msg('c2', 'subagent-settled', 'x\r\nMIXED\r\n')])).length, 1, 'a CRLF line');
  assert.equal(notesOf(await step('damon', [msg('c2b', 'subagent-settled', 'x\nMIXED \t \ny')])).length, 1, 'trailing spaces and a tab after MIXED');
  // Documented limit: quoted script output in a fenced block counts too.
  assert.equal(notesOf(await step('damon', [msg('c3', 'subagent-settled', 'Output:\n```\nMIXED\n```')])).length, 1, 'a fenced block with the line: a note');
  assert.deepEqual(notesOf(await step('damon', [msg('a3', 'user', 'MIXED')])), [], 'only an agent report counts');
  assert.deepEqual(notesOf(await step('s-web', [msg('a4', 'subagent-settled', 'client.js none\nMIXED')])), [], 'another chat: no note');
});

for (const [name, state] of checks) console.log(`${name}: ${state}`);
assert.ok(checks.every(([, state]) => state === 'ok'), 'every item passes');
console.log('assistant-guards checks passed');
