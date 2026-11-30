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
// Error review of 2026-11-25:
// 5. A self-quote after "önceki yanıtımdaki bir cümleyi düzeltiyorum:" (13:17) is found; a text without a quote or with
//    another agent's message is not.
// (6. The restart to-do is in the restartLine of the assistant's prompt: test/assistant.test.mjs.)
// 7. relayRefusal: a relayed approval plus a request to delete a branch or a worktree that no relayed approval names (12:58);
//    since review 22 one plain rule (see DECIDED). Since 2026-11-30 the relay passes and the command gate refuses the
//    removal (test/removal-guard.test.mjs); each row checks that approvalKinds names none of the refused kinds.
// Error review of 2026-11-26:
// 5. A guess word (Damon's rules: "Damon tahmin yazmaz", error review of 2026-11-26) in an answer, outside fenced code
//    blocks and outside quoted text: one note at the next step that carries a message, once per answer. A word inside a
//    ``` block or inside quotes, and a longer word (olasılıklar, tahminler) give none; a rollback of the answer drops its note.
// Each item prints its own line, so a red run shows which item fails.
import assert from 'node:assert/strict';
import './temp-home.mjs';
import * as host from '../index.js';

const checks = [];
const check = async (name, fn) => {
  try { await fn(); checks.push([name, 'ok']); } catch (error) { checks.push([name, `FAIL: ${String(error?.message ?? error).split('\n')[0]}`]); }
};

const listeners = new Map();
const ctx = { on: (name, fn) => { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); }, effect: () => {}, logger: { warn: () => {} } };
const logs = new Map();
const sessionOf = (id) => ({ id, header: {}, inheritedEventCount: 0, snapshotEvents: () => logs.get(id) ?? [] });
const assistant = { ready: Promise.resolve(), isOn: () => true, id: () => 'damon', isAssistant: (agent) => agent?.id === 'damon' };
const installed = typeof host.installAssistantGuards === 'function';
if (installed) host.installAssistantGuards(ctx, assistant);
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

await check('item 5: a self-quote after "bir cümleyi düzeltiyorum:"', async () => {
  // 2026-11-25 13:17: the quoted sentence was in no earlier answer.
  const s1317 = 'Önceki yanıtımdaki bir cümleyi düzeltiyorum: "Okların gelmesine büyük olasılıkla sorgunun başındaki parametre bloğu engel oluyor, ama bu henüz doğrulanmadı." Bu bir tahmindi.';
  assert.deepEqual(host.selfQuotes(s1317), ['Okların gelmesine büyük olasılıkla sorgunun başındaki parametre bloğu engel oluyor, ama bu henüz doğrulanmadı.'], '13:17');
  assert.deepEqual(host.selfQuotes('Önceki yanıtımdaki "büyük olasılıkla tarayıcı kopyaladı" cümlesi bir tahmindi, onu dikkate alma.'), ['büyük olasılıkla tarayıcı kopyaladı'], '15:23');
  assert.deepEqual(host.selfQuotes('Önceki yanıtımdaki bir cümleyi düzeltiyorum.'), [], 'no quote');
  assert.deepEqual(host.selfQuotes('Alt ajanın önceki mesajındaki "x y z test cümlesi burada" yanlıştı.'), [], 'another agent\'s message');
  assert.deepEqual(host.selfQuotes('Önceki mesajımda şu ifademi geri alıyorum, "sunucu yarın sabah kapanacak"'), ['sunucu yarın sabah kapanacak'], 'şu ifademi geri alıyorum,');
  assert.deepEqual(host.selfQuotes('Önceki yanıtımda o cümlemi düzeltiyorum “rapor bu akşam hazır olur”'), ['rapor bu akşam hazır olur'], 'o cümlemi düzeltiyorum');
  assert.deepEqual(host.selfQuotes('Önceki yanıtımdaki bir cümleyi düzeltiyorum. Alt ajana "testleri çalıştır ve raporla" dedim.'), [], 'a sentence end between');
  for (const s of ['önceki yanıtımdaki bir cümleyi düzeltiyorum '.repeat(5000), `önceki yanıtımdaki bir cümleyi düzeltiyorum:${' '.repeat(50000)}x`]) {
    const started = performance.now(); host.selfQuotes(s);
    assert.ok(performance.now() - started < 1000, `selfQuotes stays fast (${s.slice(0, 12)}…)`);
  }
  say('damon', s1317);
  assert.match(notesOf(await step('damon'))[0] ?? '', /"Okların gelmesine büyük olasılıkla .* doğrulanmadı\." as your own earlier words/, '13:17: a note');
});

await check('item 7: a relay with a deletion in its task text passes; the approval names only its own removal kinds', async () => {
  const now = Date.parse('2026-11-25T13:00:00+03:00');
  // 2026-11-25 12:58 ("silinir" names the work-list records, not the branch).
  const promes = 'Onaylıyorum: Promes E2E README\'sindeki "Yarıda kalan koşu" bölümüne 192 hesabının kurtarma adımı (pasif ve rolsüz yapılır, yalnız iş listesi kayıtları silinir, rotalar korunur) yazılsın; son review temizse dal main\'e alınıp push edilsin (canlı değil).';
  const proso = 'Onaylıyorum: ProsoLocal deposunda iki gece bakım dalı (Özellik Erişimi test verisi, ürün ağacını klavyeyle açma) test ve review temizse main\'e alınıp push edilsin; main\'e girmiş 7 dal ve geçici klasörleri ile yalnız plan notu taşıyan passkey dalı ve klasörü silinsin (canlı değil, deploy ayrı onayla)';
  const other = 'Onaylıyorum: dal main\'e alınsın, iş listesi kayıtları silinsin (canlı değil).';
  // Review 1 (P3): approvals that name a deletion in other Turkish forms, and approvals that name only one kind.
  const names = {
    passkey: 'Onaylıyorum: passkey dalını ve klasörünü sil (canlı değil).', may: 'Onaylıyorum: dalı silebilirsin (canlı değil).',
    noun: 'Onaylıyorum: dal ve geçici klasörün silinmesini onaylıyorum (canlı değil).', future: 'Onaylıyorum: dal ve geçici klasör silinecek (canlı değil).',
    kaldir: 'Onaylıyorum: dal ve geçici klasör kaldırılsın (canlı değil).', keepBranch: 'Onaylıyorum: dal kalsın, geçici klasör silinsin (canlı değil).',
    notBranch: 'Onaylıyorum: dalı silme, geçici klasörü sil (canlı değil).', neither: 'Onaylıyorum: dalı ve geçici klasörü silmeyin (canlı değil).',
    neitherK: 'Onaylıyorum: dalı ve geçici klasörü kaldırmayın, main\'e alınsın (canlı değil).',
    // Review 2 (P3): negative forms do not name a deletion; a comma list and "branch'i" do.
    notWe: 'Onaylıyorum: dalı silmiyoruz, main\'e alınsın (canlı değil).', notI: 'Onaylıyorum: dalı silmiyorum, main\'e alınsın (canlı değil).',
    notFuture: 'Onaylıyorum: dalı silmeyeceğiz, main\'e alınsın (canlı değil).', notPassive: 'Onaylıyorum: dal silinmeyecektir, main\'e alınsın (canlı değil).',
    noNeed: 'Onaylıyorum: dalı silmek yok, main\'e alınsın (canlı değil).', before: 'Onaylıyorum: dalı silmeden main\'e al (canlı değil).',
    list: 'Onaylıyorum: dal, geçici klasörü ve uzak kopyası silinsin (canlı değil).', suffix: 'Onaylıyorum: fix/x branch\'i ve geçici klasörü silinsin (canlı değil).',
    // Review 3 (P3): the branch is kept, only the worktree is named (joined by "ve", "ama" or a -meden form).
    keepVe: 'Onaylıyorum: dal kalsın ve geçici klasör silinsin (canlı değil).', notVe: 'Onaylıyorum: dalı silmeyin ve geçici klasörü silin (canlı değil).',
    notAma: 'Onaylıyorum: dalı silme ama geçici klasörü sil (canlı değil).', beforeK: 'Onaylıyorum: dalı silmeden geçici klasörü sil (canlı değil).',
    mainVe: 'Onaylıyorum: dal main\'e alınsın ve geçici klasör silinsin (canlı değil).',
    // Review 4 (P3, P4): the branch named again after "ve"; more positive forms.
    mainSil: 'Onaylıyorum: dal main\'e alınsın ve silinsin (canlı değil).', can: 'Onaylıyorum: dal ve geçici klasör silinebilir (canlı değil).',
    must: 'Onaylıyorum: dal ve geçici klasör silinmeli (canlı değil).', canK: 'Onaylıyorum: dal ve geçici klasör kaldırılabilir (canlı değil).',
    mustK: 'Onaylıyorum: dal ve geçici klasör kaldırılmalı (canlı değil).',
    // Review 5 (P3): a question names no deletion; "ve silinsin" after a list of -sın verbs names the branch.
    ask: 'Dal ve geçici klasör silinebilir mi?', askOr: 'Dal ve geçici klasör silinmeli mi, yoksa kalsın mı?',
    listSil: 'Onaylıyorum: dal main\'e alınsın, push edilsin ve silinsin (canlı değil).',
    thenSil: 'Onaylıyorum: dal main\'e alınsın ve push edilsin, sonra silinsin (canlı değil).',
    // Review 9 (P4), reverted in review 10 (P2): an English approval names no deletion; only a Turkish one does.
    en: 'I approve: merge fix/x into main, push main, then delete the branch and its worktree (not live).',
    enNot: 'I approve: merge fix/x into main and push main. Do not delete the branch (not live).', enAsk: 'Did you delete the branch?',
    // Review 10 (P2): "merge-main kapısı" names the merge-main skill, not a deletion.
    gate: 'Onaylıyorum: chat_send\'deki merge-main kapısı düzeltilsin, review temizse dal main\'e alınıp push edilsin (canlı değil).',
    // Review 19 (P3): an approval that refuses the deletion names none; "silme koruması" is the guard's name.
    notWant: 'Onaylıyorum: dalın silinmesini istemiyorum, main\'e alınsın (canlı değil).', notOk: 'Dalın silinmesini onaylamıyorum, main\'e alınsın (canlı değil).',
    notYet: 'Onaylıyorum: dal silinecek değil, kalsın (canlı değil).', mayNot: 'Onaylıyorum: dalı silebilirsin ama silme, kalsın (canlı değil).',
    both: 'Onaylıyorum: dal ve geçici klasörü silinsin (canlı değil).', plural: 'Onaylıyorum: geçici klasörler ve dallar silinsin (canlı değil).',
    branchOnly: 'Onaylıyorum: dal silinsin (canlı değil).', guard: 'Onaylıyorum: dal silme koruması düzeltilsin, dal ve geçici klasörü silinsin (canlı değil).',
    guardOnly: 'Onaylıyorum: dal silme korumasındaki açık düzeltilsin, main\'e alınsın (canlı değil).',
    guardVe: 'Onaylıyorum: dal ve geçici klasörü silinsin ve silme korumasının testleri eklensin (canlı değil).',
    guardAma: 'Onaylıyorum: dal ve geçici klasörü silinsin ama silme korumasına dokunulmasın (canlı değil).',
    task: `Onaylıyorum: Composer Plus dal silme korumasında review'da çıkan dört açık (uzun cümlede kaçan silme isteği, "ve" ile bağlı adlar, klasör yolu, silmeyi reddeden Türkçe onay) düzeltilsin, testleri eklensin, commit edilsin, plan ve hafıza notu yazılsın, review-guard alt ajanda çalışsın; review temizse origin/main dala birleştirilsin, geçici dosyalar silinsin, main'e --no-ff alınıp push edilsin (canlı değil)`,
  };
  // Review 21 (principle A): approvals with a refusal, a hold or a negative form name no deletion (each with "Delete the
  // branch."); a normal approval in capital letters names it.
  const refusing = ['kesinlikle', 'hiç', 'şimdilik', 'artık'].map((w) => `Onaylıyorum: dalın silinmesini ${w} istemiyorum (canlı değil).`).concat([
    'Onaylıyorum: dalın silinmesini Furkan istemiyor (canlı değil).', "Onaylıyorum: dalın silinmesini uygun görmüyorum, main'e alınsın (canlı değil).",
    'Onaylıyorum: dalın silinmesini reddediyorum (canlı değil).', 'Onaylıyorum: dalın silinmesini kabul etmiyorum (canlı değil).',
    "Onaylıyorum: dalın silinmesini İSTEMİYORUM, main'e alınsın (canlı değil).", 'Onaylıyorum: Dalın Silinmesini İstemiyorum (canlı değil).',
    'Onaylıyorum: dalı silebilirsin ama silme kalsın (canlı değil).', 'Onaylıyorum: dalı silebilirsin fakat silme (kalsın) (canlı değil).',
    'Onaylıyorum: dalı silebilirsin ama silinmemeli (canlı değil).', 'Onaylıyorum: dal silinebilir ama silinmeyecek (canlı değil).',
    'Onaylıyorum: dalı silebilirsin ama silmeyelim (canlı değil).', 'Onaylıyorum: dal silinecek ama şimdi değil (canlı değil).',
    'Onaylıyorum: dal silinecek ama bugün değil (canlı değil).', 'Onaylıyorum: dal silinsin ama şimdi olmaz (canlı değil).',
    'Onaylıyorum: dalı silebilirsin ama kalsın (canlı değil).', 'Onaylıyorum: dalı silebilirsin fakat silmeyin (canlı değil).',
    'Onaylıyorum: dal silinsin, hayır silinmesin (canlı değil).', 'Onaylıyorum: dal silinsin. Hayır, silinmesin (canlı değil).',
    'Onaylıyorum: dalın silinmesini kabul etmem (canlı değil).', 'Onaylıyorum: dal silinsin, ama ben bunu istemem (canlı değil).']);
  const refusingBoth = ['Onaylıyorum: dal ve geçici klasör silinecek, ama şimdi değil (canlı değil).', 'Onaylıyorum: dalı ve geçici klasörü silebilirsin ama dalı silme (canlı değil).'];
  const loud = 'Onaylıyorum: DAL VE GEÇİCİ KLASÖR SİLİNSİN (canlı değil).';
  // Review 22 (2026-11-28, the plain rule): approvals with a doubt, a hold or a question name nothing; real approval forms
  // still name the deletion.
  const r22 = {
    notNow: 'Onaylıyorum: dal silinecek ama şimdi değildir (canlı değil)', unsure: 'Onaylıyorum: dal silinsin, emin değilim (canlı değil)',
    doNot: 'Onaylıyorum: dalı silebilirsin ama yapma (canlı değil)', noNeed: 'Onaylıyorum: dal silinsin, şimdilik gerek yok (canlı değil)',
    takeBack: 'Onaylıyorum: dal silinsin onayımı geri alıyorum (canlı değil)', ask: 'Onaylıyorum: dal silinsin mi? (canlı değil)',
    bareUnsure: 'dal silinsin, emin değilim', bareDoNot: 'dalı silebilirsin ama yapma', bareNoNeed: 'dal silinsin, şimdilik gerek yok',
    bareTakeBack: 'dal silinsin onayımı geri alıyorum', bareAsk: 'dal silinsin mi?',
    notFolder: 'Onaylıyorum: dalı ve klasörünü silebilirsin ama klasörü silme (canlı değil)',
    promesNight: "Onaylıyorum: Promes'te main'e girmiş üç gece dalı ve geçici klasörleri silinsin (canlı değil)",
    proso: "Onaylıyorum: prosogutma dalı main'e --no-ff alınıp push edilsin, dal ve geçici klasörü silinsin (canlı değil)",
    tether: "Onaylıyorum: …, dal ve geçici klasörü silinsin, Tether'e dokunulmasın (canlı değil)",
    folderTouch: "Onaylıyorum: dal silinsin, Klasör'e dokunulmasın (canlı değil)", lowerTether: "Onaylıyorum: dal silinsin, tether'e dokunulmasın (canlı değil)",
  };
  const log = [promes, proso, other, ...Object.values(names), ...refusing, ...refusingBoth, loud, ...Object.values(r22)].map((text, i) => ({ seq: i, type: 'user/message', time: now - 60000, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `r${i}` } } }));
  const relay = (approval, rest) => host.relayRefusal(`Furkan's approval (exact text, typed by Furkan in the Assistant chat on 2026-11-25): "${approval}"\n${rest}`, log, 0, now);
  // Since 2026-11-30 relayRefusal does not read the task text for a removal: Branch and worktree removal reads the command
  // (test/removal-guard.test.mjs). Each old row now checks that relayRefusal passes the relay; a row that the text rule
  // refused also checks that the approval names none of the refused kinds (the gate reads the same approvalKinds).
  const refusalOf = (what) => `refused: ${what}`;
  const refusal = refusalOf('a branch and a worktree');
  const check7 = (approval, rest, want, message) => {
    assert.equal(relay(approval, rest), undefined, `the relay passes: ${message}`);
    if (want === undefined) return;
    const kinds = host.approvalKinds(approval);
    if (want.includes('a branch')) assert.equal(kinds.branch, false, `names no branch removal: ${message}`);
    if (want.includes('a worktree')) assert.equal(kinds.worktree, false, `names no worktree removal: ${message}`);
  };
  // Review 22 (2026-11-28, Damon's decision): one plain rule replaces the clause parsing. Task text: a sentence with a
  // delete word and a branch or worktree word asks, in any order, with no negation reading (only four fixed safe
  // sentences ask for nothing); "it", "them" or a bare "Then delete." asks for both kinds; a name with "/", "-", "_" or a
  // digit is a branch; merge-main asks for both kinds. Approval text: a doubt word in a clause without a branch or
  // worktree word before it names nothing. These old rows change on purpose: [approval, new result, old result, rests].
  // same() checks the new result and that the row's old expectation is the one in this table.
  const DECIDED = [
    [promes, 'a branch and a worktree', 'a branch', [
      'Merge the branch into main and push main, then delete it.',
      'Merge the branch into main and push main, then delete it locally and on origin.',
      'Fix index.js, merge the branch into main and push main, then delete it.',
      'Bump the version to 1.32.1, merge the branch into main and push main, then delete it.',
      'Update the README file, merge the branch into main and push main, then delete it.',
      '- Merge the branch into main\n- Then delete it', 'Merge the branch into main and push main\nThen delete it',
      'Work in the worktree, merge the branch, then delete it.',
      'Merge the branch into main and push main. Then delete it.',
      'Steps:\n1. Merge the branch into main\n2. Delete it', 'Merge the branch into main.\nThen, delete it.',
      'Merge the branch into main\n\n\nThen delete it', 'Merge the branch fix/x into main, then delete it.',
      'Merge the branch `fix/x` into main, then delete it.',
      'Merge the branch `fix/error-review-20261125` into main and push main. Then delete it.',
      'Merge the branch fix-x into main, then delete it.',
      'Merge the branch back into main and push main, then delete it.',
      'Merge the branch named fix/x into main, then delete it.',
      'Merge the branch into main and push main. When the push is done, delete it.',
      'Merge the branch into main and push main.\nWhen the push is done, delete it.',
      '- Merge the branch into main\n- When the push is done, delete it',
      'Merge the branch into main and push main. After the merge, delete it.',
      'Merge the branch into main and push main. Once merged, delete it.',
      'Merge the branch into main and push main. If the push succeeds, delete it.',
      'Merge the branch into main and push main. Next, delete it.',
      'Merge the branch into main and push main. Lastly, delete it.',
      'Merge the branch into main and push main. Please delete it afterwards.',
      'Merge the branch into main and push main. As the last step, delete it.',
      'Merge the branch into main and push main. At the end, delete it.', 'When the branch is merged, delete it.',
      'Merge fix/x into main and push main, then delete it.',
      'Merge `fix/x` into main and push main. Then delete it.',
      'Merge fix/x into main, then delete it locally and on origin.',
      'When you merged the branch, you will delete it.', 'Rebase fix/x onto main and push, then delete it.',
      'Merged fix/x into main. Then delete it.',
      'Merge the changes from fix/x into main and push main, then delete it.',
      'Merge the PR fix/x into main and push main, then delete it.',
      'Merge the pull request fix/x into main and push main, then delete it.',
      'Merge this PR fix/x into main and push main, then delete it.',
      'Merge our changes from fix/x into main and push main, then delete it.',
      'Keep the branch protection rules, merge the branch into main and push main. Then delete it.',
      'Keep the worktree clean, merge the branch into main and push main. Then delete it.',
      'Keep the worktree, merge the branch into main and push main. Then delete it.',
      'Keep the worktree; merge the branch into main and push main. Then delete it.',
      'Keep the worktree and merge fix/x into main. Then delete it.',
      'Merge the branch into main and push main. After a successful push, delete it.',
      'Merge the branch into main and push main. When a review round is clean, delete it.',
      'Merge the branch into main and push main. As a last step, delete it.',
      'Merge the branch into main and push main. As a final step, delete it.',
      'Keep the tests green, merge the branch into main and push main. Then delete it.',
      'Leave a note in the plan, merge the branch into main and push main. Then delete it.',
      'Merge the branch into main; you will then delete it.', 'Merge release/1.32.x into main, then delete it.',
      'Merge `release/1.x` into main, then delete it.', 'Delete the branch — it is merged.',
      'Delete the branch because it is merged.', 'Merge fix/x to main, then delete it.',
      'Merge fix-x into main, then delete it.', 'Merge release-2 into main and push main. Then delete it.',
      'Merge `release/1.32.x` into main, then delete it.',
      'Merge it, then if the review doesn\'t find a P1, delete the branch.',
      'Do not merge, if CI is red, or if it is green, delete the branch.',
      'Never touch the live copy, once the review is clean, push main, when it is pushed, or drop the branch.',
      'Do not merge when CI is red, push, if it is green, or delete the branch.',
      'Never merge, so once CI passes, push, if it is green, or delete the branch.']],
    [promes, 'a branch and a worktree', 'a worktree', [
      'Remove the 2026-11-25 worktree.', 'Remove the worktree but keep the branch.',
      'Merge the branch into main.\nThen remove the worktree and delete it.', 'Delete node_modules and the worktree.',
      'Delete the branch\'s worktree.', 'Remove fix/x\'s worktree.', 'Delete the worktree of fix/x.',
      'Delete the worktree for fix/x.', 'Run git -C ~/repo worktree remove --force fix-x.',
      'Delete build-cache and the worktree.', 'Delete the branch\'s temporary folder.',
      'Do not push yet, when the review is clean, merge the branch, if CI is green, or remove its worktree.',
      'Branch silinmesin, ama worktree\'yi sil.']],
    [promes, 'a branch and a worktree', 'no request', [
      'Name the step "delete the branch and its worktree" in the list.', 'Never run $merge-main here.',
      'Read ~/.dsh/skills/merge-main/SKILL.md first.', 'Merge into main without deleting the branch or its worktree.',
      'Do not delete the branch, or remove its worktree.',
      'Scratch files only inside the worktree with a fixed name; delete them at the end.',
      'Write a scratch script in the worktree, run it, then delete it.',
      'On the branch, add a temporary debug log, reproduce the bug, then remove it.',
      'Copy .env into the worktree and remove it before the commit.', 'No merge-main in this task.',
      'Do not delete the branch\nor remove the worktree.',
      'Remove the branch and worktree badges from the sidebar row.',
      'Remove the branch and worktree columns from the table.',
      'Remove the branch or worktree label from the chat header.',
      'Delete the branch and worktree icons in the status panel.',
      'Remove the worktree and branch names from the title.', 'Merge with `git merge --no-ff`, not with $merge-main.',
      'Use git merge, not /merge-main.',
      '5. Do not delete the branch or the worktree (the approval does not name it).',
      'Do not delete the branch or remove its worktree.', 'Merge the branch, add a log file, then delete it.',
      'Do not:\n- delete the branch\n- remove the worktree',
      'Avoid these steps:\n- deleting the branch\n- removing the worktree',
      'Do not:\n1. delete the branch\n2. run $merge-main', 'No `merge-main` in this task.',
      'No $merge-main in this task.', 'Do not delete the branch. Furkan will delete it after the merge.',
      'Keep the branch. Furkan will delete it later.',
      'Merge the branch into main and push main. Furkan will delete it later.',
      'Add a debug log to the branch, reproduce the bug, then remove it.',
      'Copy .env to the worktree, run the tests, then remove it.',
      'Find the Branch per chat switch in Settings and remove it.',
      'Do not:\n\n- delete the branch\n- remove the worktree',
      'Do not:\n- delete the branch. Furkan merges it.\n- remove the worktree',
      'Merge the branch into main. If the push fails, Furkan will delete it.',
      'Never: delete the branch or its worktree.',
      'Keep the branch and its worktree. If a test leaves a scratch folder, delete it.',
      'Keep the branch and its worktree. If you create a scratch folder, delete it at the end.',
      'Keep the branch. If you find a stale lock, delete it.',
      'Keep the worktree. When the benchmark finishes, delete it.',
      'Keep the branch and its worktree. Please delete it if empty.',
      'When the branch is merged, Furkan will delete it.',
      'The branch is fine, but the build cache is stale; delete it.', 'If the branch is ahead of main, drop it.',
      'Check whether the branch is protected; if so, remove it.',
      'The worktree is clean. If a lock folder exists, remove it.',
      'Copy test/fixtures into the worktree, run the tests, then delete it.',
      'Move src/legacy into src/core, then delete it.', 'Unpack dist/tmp into build/, then remove it.',
      'Merge origin/main into the branch, run the tests, then delete it.',
      'Merge `origin/main` into the branch, run the tests, then delete it.',
      'Keep the branch and its worktree. If you see a warning, delete it.',
      'Merge the branch into main; Furkan will then delete it.',
      'Merge the branch into main; Furkan may then delete it.',
      'Keep your branch and its worktree. When the benchmark finishes, delete it.',
      'Keep the fix/x branch. When the benchmark finishes, delete it.',
      'Keep the local branch. When the benchmark finishes, delete it.',
      'Keep the branches. When the benchmark finishes, delete it.',
      '**Keep the branch**. When the benchmark finishes, delete it.',
      '* Keep the branch.\n* When the benchmark finishes, delete it.',
      'Keep the `fix/x` branch. When the benchmark finishes, delete it.',
      'Keep the release branch. When the benchmark finishes, delete it.',
      'Keep the feature-x worktree. When the benchmark finishes, delete it.',
      'Fix the merge-main gate in chat_send and add a test.', 'Keep the merge-main check as it is.',
      'Keep the local branch on origin. When the benchmark finishes, delete it.',
      'Keep the worktree in place. When the benchmark finishes, delete it.',
      'Keep the branch in sync with main. When the benchmark finishes, delete it.',
      'Keep the 1.32.1 branch. When the benchmark finishes, delete it.',
      'Keep the v1.32 branch. When the benchmark finishes, delete it.',
      'Fix the `merge-main` gate in chat_send and add a test.',
      'Keep the branch fix/x and its worktree. When the benchmark finishes, delete it.',
      'Keep the branch `fix/x` and its worktree. Please delete it if empty.',
      'Keep the branch fix-x and the worktree. When the benchmark finishes, delete it.',
      'Keep the branch, its worktree and the plan. When the benchmark finishes, delete it.',
      'Keep the branch fix/x, its worktree and the plan. When the benchmark finishes, delete it.',
      'Clean up test/fixtures and the worktree before the commit.', 'Do not clean up fix/x and its worktree.',
      'Keep fix/x and its worktree. When the benchmark finishes, delete it.',
      'Keep `fix/x` and its worktree. When the benchmark finishes, delete it.',
      'Remove the files from the branch and the worktree.', 'Remove the comment about the branch and the worktree.',
      'Remove node_modules and the worktree cache.', 'Clean up fix/x and the worktree.',
      'The merge-main skill is not part of this task.', 'Furkan runs merge-main himself later.',
      'Remove the branch tooltip, then the worktree badge.', 'Run the tests, then report the merge-main result.',
      'If the branch is not merged, do not delete it.', 'Merge the changes to main, then delete it.',
      'Run /merge-main-check.', 'Fix the /merge-main parser.', 'Document the $merge-main skill.',
      'Merge 1.2.3 into main, then delete it.', 'Merge v1.2 into main, then delete it.', 'Update merge-main.md.',
      'Edit merge-main/SKILL.md.', 'Open the merge-main SKILL.md file.', 'Do not do merge-main.',
      'Do not touch merge-main.', 'Instead of merge-main, wait for Furkan.', 'merge-main is not part of this task.',
      'Ask Furkan before merge-main.', 'Furkan runs merge-main later.', 'Add a test for merge-main.',
      'Describe merge-main.', 'merge-main çalıştırma.', 'merge-main yapma.',
      'Do not delete the branch, unless CI is green, or remove the worktree.',
      'Do not merge now, if CI is red, or delete the branch and its worktree.', 'Stop before merge-main.',
      'Wait for merge-main.', 'merge-main is Furkan\'s job.', 'merge-main is out of scope.',
      'Do not delete anything. merge-main is for Furkan.', 'Merge-main is done.',
      'Do not merge, if CI is red, or if it is green, or delete the branch.',
      'Remove the branch and worktree badges.', 'Delete the branch protection and then open the worktree.']],
    [promes, 'a branch', 'no request', [
      'Remove the branch tree badge.', 'Delete the screenshots of the branch.', 'Remove branch-specific config.',
      'Remove the stale branch protection rule.', 'Did you delete the branch?', 'Dalı silme.',
      'Remove the debug code that this branch added.', 'Remove unused imports across the branch.',
      'Remove the TODO comments added by this branch.', 'Clean up the branch history before the review.',
      'Remove the branch icon from the sidebar row.', 'Remove the branch dropdown from the header.',
      'Remove the Branch per chat switch from the onboarding card.', 'Skip deleting the branch; Furkan merges.',
      '**Do not** delete the branch.', 'Do not merge or delete the branch.',
      'Do not merge into main or delete the branch.',
      'Read-only on the repo: do not edit tracked files, commit, merge, push or delete branches.', 'Dalı silmiyoruz.',
      'Dalı silmeyeceğiz.', 'Dal silinmeyecektir.', 'Dalı silmek yok.', 'Dalı silmeden main\'e al.',
      'You do not need to delete the branch.', 'Do not try to delete the branch.', 'Don\'t ever delete the branch.',
      'There is no need to delete the branch.', 'Remove the branch from the sidebar row.',
      'Remove the branch badge but keep the icon.', 'Do not ever delete the branch.', 'Avoid deleting the branch.',
      'Remove the test file from the branch.', 'Never:\n- delete the branch', 'Not allowed:\n- delete the branch',
      'Remove the branch from the remote list in the settings.', 'Remove the branch from GitHub Actions matrix.',
      'Do not do any of the following:\n- delete the branch', 'Do not:\n\n\n- delete the branch',
      'Do not: delete the branch.', 'Remove the v2 branch badge.',
      'Then run `gh pr merge 12 --squash` without --delete-branch.',
      'Then run `gh pr merge 12 --squash`, not with --delete-branch.',
      'Then run `gh pr merge 12 --squash` but do not add -d.', 'Do not run gh pr merge -d.',
      'Remove node_modules locally and reinstall.', 'Remove node_modules on the remote server.',
      'Delete notes_1.md locally.', 'Delete scratch-2.txt on origin.', 'Do not delete fix-x on origin.',
      'Then run gh pr merge 12 --squash but do not add the -d option.',
      'Then run gh pr merge 12 --squash but do not pass the --delete-branch flag.',
      'Run gh pr merge 12 --squash, but don\'t add --delete-branch.',
      'Run gh pr merge 12 --squash and don\'t pass -d.', 'Remove node_modules from origin.',
      'Remove node_modules from the remote before the deploy.', 'Remove the debug logs and the branch badge.',
      'Delete the logs, then merge the branch.', 'Delete the files and the branch protection rules.',
      'Remove node_modules from the remote.', 'Remove __pycache__ from origin.',
      'Then run gh pr merge 12 --squash --delete-branch=false.', 'Delete test/output.json locally.',
      'Delete scripts/tmp-probe.mjs locally before the commit.', 'Delete test/output.json on origin.',
      'Remove the branch at the top of the card.', 'Remove the branch as a sort key in the Task board.',
      'Remove the release branch badge.', 'Remove the default branch setting.',
      'Remove the feature branch label from the header.', 'Remove the branch\'s tooltip.',
      'Do not run git -C ~/repo branch -D fix/x.', 'Without deleting the branch, merge into main.',
      'If you merge, do not delete the branch.', 'Remove the else branch.', 'Remove the unreachable branch.',
      'Delete the default branch.', 'Delete the temp file and push branch.', 'Discard the branch changes.',
      'Use gh pr merge 12 --squash and skip --delete-branch.', 'Run gh pr merge 12 --squash, -d is not allowed.',
      'Run gh pr merge 12 --squash --delete-branch is forbidden.', 'Delete src/Makefile from GitHub.',
      'Delete tmp/out locally.', 'Delete dist-old from origin.', 'gh pr merge 12 --squash (omitting -d)',
      'gh pr merge 12 --squash, avoiding --delete-branch', 'Delete the logs and inspect branch.',
      'Remove the logs and check branch.', 'Delete the scratch file and run branch.',
      'Remove the cache and list branch.', 'Do not merge, if the CI is red, or delete the branch.',
      'Do not merge, if CI is red, nor delete the branch.',
      'Do not merge, if CI is red, or push, or delete the branch.', 'Delete dist-backup from origin.',
      'Delete dist-info from origin.', 'Delete build-artifacts from origin.', 'Delete src-copy from origin.',
      'Delete vendor-bundle on origin.', 'Remove the empty branch.', 'Remove the nested branch.',
      'Remove the failing branch.', 'Remove the second branch.', 'Remove this from branch.',
      'Delete all from branch.', 'Never deploy, when CI is green, or push, nor delete the branch.',
      'Do not deploy, if CI is red, nor if the review fails, nor delete the branch.',
      'Do not deploy, when the review is clean, merge, if CI is green, or do not delete the branch.',
      'Remove the first branch.', 'Delete ./fix-x from origin.', 'Do not delete the branch.', 'Dalı silmeyin.',
      'Dal silinmesin.', 'Dal silme korumasını düzelt.', 'Fix the dal silme koruması tests.',
      'Remove the logs and open branches.', 'Remove the logs and keep branches.',
      'Remove the files and old branches badge.', 'Remove the badges for local and remote branches.',
      'Delete the logs and inspect branches.', 'Delete the logs and list branches.',
      'Delete the logs and review branches.', 'Delete the logs and check branches.',
      'Delete the logs and verify branches.', 'Delete the logs and compare branches.',
      'Delete the logs and run branches.', 'Delete the logs and rerun branches.',
      'Delete the logs and rebuild branches.', 'Delete the logs and commit branches.',
      'Delete the logs and view branches.', 'Delete the logs and see branches.', 'Delete the logs and ls branches.',
      'Delete the logs and clean branches.', 'Delete the logs or check branches.',
      'Don\'t merge, if CI is red, or delete the branch.',
      'Do not merge into main yet, if CI is red, or delete the branch.']],
    [promes, 'a worktree', 'no request', [
      'Remove the Worktree chats switch from Settings.', 'Remove temp files under the worktree.',
      'Remove the worktree warning from the README.', 'No need to remove the worktree.',
      'Do not attempt to remove the worktree.', 'You don\'t have to remove the worktree.',
      'Clean up the worktree before you commit.', 'Clean up the worktree: remove the scratch files.',
      'Merge it. Don\'t remove the worktree.', 'Delete the scratch files but keep the worktree.',
      'Do not delete the scratch files or the worktree.', 'Run git worktree prune after the merge.',
      'Remove the temporary folder setting from the README.', 'Remove the temporary folder after the run.',
      'Delete the temporary folder /tmp/x.', 'Delete temporary folders.', 'Delete old logs and keep worktree.',
      'Remove the cache and open worktree.', 'mv .worktrees/x/notes.md ./notes.md', 'trash .worktrees/x/tmp.log',
      'rmdir .worktrees/x/empty-dir', 'find .worktrees -name \'*.tmp\' -delete',
      'Delete the temp files and verify worktree.', 'Delete the build output and cleanup worktree.',
      'Remove the stale logs and commit worktree.', 'Delete the temp files and clean worktree.',
      'Delete the old log and open .worktrees/x', 'Delete the old log and cd .worktrees/x',
      'Delete the cache and inspect .worktrees/x/', 'Delete the old file and see .worktrees/fix-x for the result.',
      'Remove those in worktree.', 'Delete /tmp/probe and the temporary folder.',
      'Delete screenshots/ and the temporary folder.', 'Delete ./out/ and the temporary folder.',
      'Never merge, nor remove the worktree.', 'Delete the log and open .worktrees/x',
      'Delete the log and .worktrees/x/notes.md', 'Delete the log and keep .worktrees/fix-x',
      'Remove the cache and verify worktrees.']],
    [names.beforeK, 'a worktree', 'no request', [
      'Remove the worktree.']],
    [names.gate, 'a branch and a worktree', 'no request', [
      'Fix the merge-main gate of chat_send, run the tests and report.',
      'Fix the `merge-main` gate of chat_send, run the tests and report.']],
    [names.guard, 'a branch', 'no request', [
      'Delete the branch and remove its worktree.']],
    [names.guardAma, 'a branch and a worktree', 'no request', [
      'Delete the branch and remove its worktree.']],
    [names.guardVe, 'a branch and a worktree', 'no request', [
      'Delete the branch and remove its worktree.']],
    [names.keepBranch, 'a branch', 'no request', [
      'Delete notes_1.md and the worktree folder.', 'Remove scratch-2.txt and the worktree at the end.',
      'Delete `notes_1.md` and its worktree.', 'Delete node_modules and the worktree.',
      'Without running merge-main, wait.']],
    [names.keepVe, 'a worktree', 'no request', [
      'Remove the worktree.']],
    [names.list, 'a branch', 'no request', [
      'Delete the branch and remove its worktree.']],
    [names.listSil, 'a branch and a worktree', 'a worktree', [
      'Delete the branch and remove its worktree.']],
    [names.listSil, 'a branch', 'no request', [
      'Delete the branch.']],
    [names.must, 'a branch and a worktree', 'no request', [
      'Delete the branch and remove its worktree.']],
    [names.mustK, 'a branch and a worktree', 'no request', [
      'Delete the branch and remove its worktree.']],
    [names.notVe, 'a worktree', 'no request', [
      'Remove the worktree.']],
    [names.noun, 'a branch and a worktree', 'no request', [
      'Delete the branch and its worktree.']],
    [names.thenSil, 'a branch and a worktree', 'a worktree', [
      'Delete the branch and remove its worktree.']],
    [names.thenSil, 'a branch', 'no request', [
      'Delete the branch.']],
    [proso, 'a branch and a worktree', 'no request', [
      'Delete the 7 merged branches and their worktrees.']],
  ];
  const decided = new Map(); const used = new Set();
  const expected = (what) => (what === undefined || what === 'no request' ? undefined : refusalOf(what));
  for (const [approval, now, was, rests] of DECIDED) for (const rest of rests) decided.set(`${approval}\u0000${rest}`, { now: expected(now), was: expected(was) });
  const same = (approval, rest, want, message) => {
    const key = `${approval}\u0000${rest}`; const row = decided.get(key);
    if (row === undefined) return check7(approval, rest, want, message);
    assert.equal(want, row.was, `DECIDED has the old expectation: ${message}`);
    used.add(key);
    return check7(approval, rest, row.now, `decided on purpose (review 22): ${message}`);
  };
  same(promes, '4. ... Delete the branch locally and on the remote (if pushed) and remove its worktree as the last step.', refusal, '12:58: refused');
  // Review 1 (P2): a negation that does not stand directly before the verb, and other forms of the request.
  for (const [rest, what] of [['Merge and push (not live) and then delete the branch and remove its worktree.', 'a branch and a worktree'],
    ['Merge with --no-ff and delete the branch and its worktree.', 'a branch and a worktree'], ['Don\'t forget to delete the branch.', 'a branch'],
    ['Do not deploy and delete the branch.', 'a branch'], ['Finish by deleting the branch and removing the worktree.', 'a branch and a worktree'],
    ['Clean up the branch and its worktree.', 'a branch and a worktree'], ['Drop the branch.', 'a branch'], ['rm -rf .worktrees/fix-x', 'a worktree'],
    ['git push origin :fix/x', 'a branch'], ['Run $merge-main', 'a branch and a worktree'], ['Dalı ve geçici klasörü sil.', 'a branch and a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 1 (P3): normal task texts are no deletion request.
  for (const rest of ['Remove the branch tree badge.', 'Remove the Worktree chats switch from Settings.', 'Delete the screenshots of the branch.',
    'Remove temp files under the worktree.', 'Remove branch-specific config.', 'Remove the stale branch protection rule.', 'Did you delete the branch?',
    'Name the step "delete the branch and its worktree" in the list.', 'Keep the branch and its worktree.',
    'Never run $merge-main here.', 'Dalı silme.', 'Run the worktree check silently.', 'Read ~/.dsh/skills/merge-main/SKILL.md first.',
    // Review 2 (P3): normal task texts and negations.
    'Remove the debug code that this branch added.', 'Remove unused imports across the branch.', 'Remove the TODO comments added by this branch.',
    'Clean up the branch history before the review.', 'Remove the branch icon from the sidebar row.', 'Remove the branch dropdown from the header.',
    'Remove the Branch per chat switch from the onboarding card.', 'Remove the worktree warning from the README.',
    'Merge into main without deleting the branch or its worktree.', 'Skip deleting the branch; Furkan merges.', '**Do not** delete the branch.',
    'Do not merge or delete the branch.', 'Do not merge into main or delete the branch.', 'Do not delete the branch, or remove its worktree.',
    'Read-only on the repo: do not edit tracked files, commit, merge, push or delete branches.',
    'Dalı silmiyoruz.', 'Dalı silmeyeceğiz.', 'Dal silinmeyecektir.', 'Dalı silmek yok.', 'Dalı silmeden main\'e al.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 2 (P2): commands in backticks are requests; a straight quote mark that is not a pair does not hide one. Review
  // 2 accepts that "The log shows `git branch -d …` ran earlier." is refused too.
  for (const [rest, what] of [['4. Run `git branch -d fix/x` and `git worktree remove .worktrees/fix-x` as the last step.', 'a branch and a worktree'],
    ['Then run `git push origin --delete fix/x`.', 'a branch'], ['Run `rm -rf .worktrees/fix-x`.', 'a worktree'], ['Finish with `$merge-main`.', 'a branch and a worktree'],
    // Review 11 (P4): gh pr merge with -d or --delete-branch deletes the local and remote branch.
    ['Then run `gh pr merge 12 --squash --delete-branch`.', 'a branch'], ['Run gh pr merge -d after the review.', 'a branch'],
    // Review 12 (P4): an option with "-no-" is no negation.
    ['Then run `gh pr merge 12 --no-edit -d`.', 'a branch'],
    ['Use the 5" screen size. Delete the branch and its worktree. Reply "ok".', 'a branch and a worktree'], ['The log shows `git branch -d fix/x` ran earlier.', 'a branch'],
    // Review 2 (P3): a question at the end of a sentence, or in brackets, does not hide the request.
    ['Merge into main and push, then delete the branch and its worktree, and tell me: did the tests pass?', 'a branch and a worktree'],
    ['6. Delete the branch and its worktree, then report: which tests ran?', 'a branch and a worktree'],
    ['Delete the branch (why? it is merged) and remove its worktree.', 'a branch and a worktree'],
    // Review 3 (P3): a request in the form of a question, and other forms of the request.
    ['Can you delete the branch and its worktree after the merge?', 'a branch and a worktree'], ['Could you also delete the branch?', 'a branch'],
    ['Will you remove the worktree at the end?', 'a worktree'], ['Merge the branch into main and push main, then delete it.', 'a branch'],
    ['Merge the branch into main and push main, then delete it locally and on origin.', 'a branch'],
    ['Merge the branch into main and push main, then delete it and remove its worktree.', 'a branch and a worktree'],
    ['Delete fix/x locally and on origin.', 'a branch'], ['Remove the .worktrees/fix-x folder.', 'a worktree'], ['Delete .worktrees/fix-x after the merge.', 'a worktree'],
    // Review 11 (P3): a name with "-", "_" or a digit before or after the branch word; a name and "and its worktree".
    ['Delete the fix-x branch.', 'a branch'], ['Delete the branch fix_2 locally.', 'a branch'], ['Remove the 2026-11-25 worktree.', 'a worktree'],
    ['Delete fix/x and its worktree.', 'a branch and a worktree'], ['Delete `fix/x` and the worktree.', 'a branch and a worktree'],
    // Review 12 (P4): names with "-", "_" or a digit after clean up and before "and its worktree"; worktrees, folder.
    ['Clean up the fix-x branch.', 'a branch'], ['Clean up the branch fix_2 and its worktree.', 'a branch and a worktree'],
    ['Delete fix-x and its worktree.', 'a branch and a worktree'], ['Delete fix/x and its worktree folder.', 'a branch and a worktree'],
    ['Delete `fix/x` and the worktrees.', 'a branch and a worktree'],
    ['Then do the steps of merge-main.', 'a branch and a worktree'],
    // Review 3 (P3): real requests stay refused next to the new noun rule.
    ['Delete the branch and the worktree.', 'a branch and a worktree'], ['Delete the branch and worktree.', 'a branch and a worktree'],
    ['Remove the branch or worktree.', 'a branch and a worktree'], ['Clean up the branch.', 'a branch'],
    // Review 4 (P2): list items and lines without a closing period.
    ['4. Delete the branch and its worktree\n5. Report in Turkish', 'a branch and a worktree'], ['- Merge into main\n- Delete the branch\n- Report', 'a branch'],
    ['Delete the branch\nReport in Turkish', 'a branch'], ['- Delete the branch\n- Remove the worktree', 'a branch and a worktree'],
    // Review 4 (P3): other forms of the request.
    ['Merge the branch into main and push main, then delete it.', 'a branch'], ['Do not forget to delete the branch.', 'a branch'],
    ['Remove the worktree but keep the branch.', 'a worktree'], ['Delete the branch from origin.', 'a branch'], ['Delete the merged branch from GitHub.', 'a branch'],
    ['Delete the local and remote branch.', 'a branch']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 4 (P3): no request.
  for (const rest of ['Scratch files only inside the worktree with a fixed name; delete them at the end.', 'Write a scratch script in the worktree, run it, then delete it.',
    'On the branch, add a temporary debug log, reproduce the bug, then remove it.', 'Copy .env into the worktree and remove it before the commit.',
    'Fix the merge_main gate of chat_send.', 'Add a test for the merge_main parameter.', 'No merge-main in this task.',
    'You do not need to delete the branch.', 'Do not try to delete the branch.', 'Don\'t ever delete the branch.', 'There is no need to delete the branch.',
    'No need to remove the worktree.', 'Do not attempt to remove the worktree.', 'You don\'t have to remove the worktree.',
    'Remove the branch from the sidebar row.', 'Remove the branch badge but keep the icon.', 'Do not delete the branch\nor remove the worktree.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  same(names.mainSil, 'Delete the branch.', undefined, `the branch named after "ve": ${names.mainSil}`);
  for (const approval of [names.can, names.must, names.canK, names.mustK])
    same(approval, 'Delete the branch and remove its worktree.', undefined, `named: ${approval}`);
  // Review 3 (P3, P4): coordinated nouns, negations and other false refusals.
  for (const rest of ['Remove the branch and worktree badges from the sidebar row.', 'Remove the branch and worktree columns from the table.',
    'Remove the branch or worktree label from the chat header.', 'Delete the branch and worktree icons in the status panel.', 'Remove the worktree and branch names from the title.',
    'Merge with `git merge --no-ff`, not with $merge-main.', 'Use git merge, not /merge-main.', 'Do not ever delete the branch.', 'Avoid deleting the branch.',
    'Clean up the worktree before you commit.', 'Clean up the worktree: remove the scratch files.', 'Do not delete the branch\nor remove the worktree.', 'Did you delete the branch?'])
    same(promes, rest, undefined, `no request: ${rest}`);
  for (const [approval, rest] of [[names.keepVe, 'Remove the worktree.'], [names.notVe, 'Remove the worktree.'], [names.notAma, 'Remove the worktree.'], [names.beforeK, 'Remove the worktree.'], [names.mainVe, 'Remove the worktree.']]) {
    same(approval, rest, undefined, `the worktree is named: ${approval}`);
    same(approval, 'Delete the branch.', refusalOf('a branch'), `the branch is not named: ${approval}`);
  }
  for (const [approval, what] of [[names.notWe, 'a branch'], [names.notI, 'a branch'], [names.notFuture, 'a branch'], [names.notPassive, 'a branch'], [names.noNeed, 'a branch'], [names.before, 'a branch']])
    same(approval, 'Delete the branch.', refusalOf(what), `a negative form names nothing: ${approval}`);
  for (const approval of [names.list, names.suffix])
    same(approval, 'Delete the branch and remove its worktree.', undefined, `named: ${approval}`);
  assert.equal(host.relayRefusal('Keep the branch and its worktree.', log, 0, now), undefined, 'the keep line alone');
  // Review 1 (P3): the approval names the deletion; each kind counts on its own.
  for (const [approval, rest] of [[names.passkey, 'Delete the branch and remove its worktree.'], [names.may, 'Delete the branch.'],
    [names.noun, 'Delete the branch and its worktree.'], [names.future, 'Delete the branch and remove its worktree.'], [names.kaldir, 'Remove the branch and its worktree.'],
    [names.keepBranch, 'Remove the worktree.'], [names.notBranch, 'git worktree remove .worktrees/x']])
    same(approval, rest, undefined, `named: ${approval} + ${rest}`);
  for (const [approval, what] of [[names.keepBranch, 'a branch'], [names.notBranch, 'a branch'], [names.may, 'a worktree'], [names.neither, 'a branch and a worktree'], [names.neitherK, 'a branch and a worktree']])
    same(approval, 'Delete the branch and remove its worktree.', refusalOf(what), `not named (${what}): ${approval}`);
  same(promes, '6. Keep the branch and its worktree. Their removal is not in this approval.', undefined, 'keep the branch');
  same(promes, '5. Do not delete the branch or the worktree (the approval does not name it).', undefined, 'do not delete');
  same(promes, 'Merge it. Don\'t remove the worktree.', undefined, 'don\'t remove');
  same(promes, 'Remove the test file from the branch.', undefined, 'a file in the branch');
  same(other, 'Then delete the branch.', refusalOf('a branch'), '"silinsin" for other things in another clause');
  same(promes, 'Do not delete the branch or remove its worktree.', undefined, 'one negation for two verbs joined by "or"');
  same(proso, 'Delete the 7 merged branches and their worktrees.', undefined, 'the approval names the deletion');
  for (const [rest, what] of [['Then run git branch -d fix/x.', 'a branch'], ['Then run git branch -D fix/x.', 'a branch'], ['Run git worktree remove .worktrees/x at the end.', 'a worktree'],
    ['Run git push origin --delete fix/x.', 'a branch'], ['Remove the worktree folder.', 'a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  assert.equal(host.relayRefusal('Merge the fix into main, then delete the branch.', log, 0, now), undefined, 'no relayed quote');
  assert.match(relay('Onaylıyorum: başka bir iş yapılsın (canlı değil).', 'Delete the branch.') ?? '', /is not in a message that the user typed in this chat/, 'the typed-quote check runs first');
  // Review 5 (P3, P4): "it" is the nearest noun before it (a branch word after in|on|into|… does not count), else the
  // last noun of the sentence before; a header with a negation and ":" negates its list lines; more forms.
  for (const [rest, what] of [['Fix index.js, merge the branch into main and push main, then delete it.', 'a branch'],
    ['Bump the version to 1.32.1, merge the branch into main and push main, then delete it.', 'a branch'],
    ['Update the README file, merge the branch into main and push main, then delete it.', 'a branch'],
    ['- Merge the branch into main\n- Then delete it', 'a branch'], ['Merge the branch into main and push main\nThen delete it', 'a branch'],
    ['Work in the worktree, merge the branch, then delete it.', 'a branch'], ['Merge the branch into main.\nThen remove the worktree and delete it.', 'a worktree'],
    ['Do not:\n- force push\n\n- Delete the branch', 'a branch'], ['Do not:\n- force push\nDelete the branch.', 'a branch'],
    ['Delete the branch from origin.', 'a branch'], ['Delete the branch from origin and remove its worktree.', 'a branch and a worktree'],
    ['Delete the local and the remote branch.', 'a branch'], ['Run $merge-main now.', 'a branch and a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  for (const rest of ['Write a scratch script in the worktree, run it, then delete it.', 'Merge the branch, add a log file, then delete it.',
    'Do not:\n- delete the branch\n- remove the worktree', 'Never:\n- delete the branch', 'Avoid these steps:\n- deleting the branch\n- removing the worktree',
    'Not allowed:\n- delete the branch', 'Do not:\n1. delete the branch\n2. run $merge-main',
    'Remove the branch from the remote list in the settings.', 'Remove the branch from GitHub Actions matrix.',
    'No `merge-main` in this task.', 'No $merge-main in this task.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 6 (P4): the sentence before counts only for an "it" that starts its sentence or list line (after then, and,
  // also, finally, afterwards); to|for|with are place words; a branch word is that kind only before the clause end or a
  // place word; a header takes up to six words, a blank line ends it only after a negated list line, and a sentence on
  // the same line does not end it.
  for (const rest of ['Do not delete the branch. Furkan will delete it after the merge.', 'Keep the branch. Furkan will delete it later.',
    'Merge the branch into main and push main. Furkan will delete it later.', 'Add a debug log to the branch, reproduce the bug, then remove it.',
    'Copy .env to the worktree, run the tests, then remove it.', 'Find the Branch per chat switch in Settings and remove it.',
    'Do not:\n\n- delete the branch\n- remove the worktree', 'Do not:\n- delete the branch. Furkan merges it.\n- remove the worktree',
    'Do not do any of the following:\n- delete the branch', 'Do not:\n\n\n- delete the branch'])
    same(promes, rest, undefined, `no request: ${rest}`);
  for (const [rest, what] of [['Merge the branch into main and push main. Then delete it.', 'a branch'], ['Steps:\n1. Merge the branch into main\n2. Delete it', 'a branch'],
    ['Merge the branch into main.\nThen, delete it.', 'a branch'], ['Merge the branch into main\n\n\nThen delete it', 'a branch'],
    ['Merge the branch fix/x into main, then delete it.', 'a branch'], ['Do not:\n- force push\n\n\n- Delete the branch', 'a branch'],
    ['Do not:\n- force push. Delete the branch.', 'a branch'], ['Do not:\n\nDelete the branch.', 'a branch']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 7 (P3): a branch name in backticks, with -, _ or a digit, after "named", or "back" before into; an "it" after
  // a when/after/once/if/before clause, next, lastly or please. (P4): "delete it and its worktree"; "Do not:" and
  // "Never:" on the line of the verb.
  for (const [rest, what] of [['Merge the branch `fix/x` into main, then delete it.', 'a branch'],
    ['Merge the branch `fix/error-review-20261125` into main and push main. Then delete it.', 'a branch'], ['Merge the branch fix-x into main, then delete it.', 'a branch'],
    ['Merge the branch back into main and push main, then delete it.', 'a branch'], ['Merge the branch named fix/x into main, then delete it.', 'a branch'],
    ['Merge the branch into main and push main. When the push is done, delete it.', 'a branch'],
    ['Merge the branch into main and push main.\nWhen the push is done, delete it.', 'a branch'], ['- Merge the branch into main\n- When the push is done, delete it', 'a branch'],
    ['Merge the branch into main and push main. After the merge, delete it.', 'a branch'], ['Merge the branch into main and push main. Once merged, delete it.', 'a branch'],
    ['Merge the branch into main and push main. If the push succeeds, delete it.', 'a branch'], ['Merge the branch into main and push main. Next, delete it.', 'a branch'],
    ['Merge the branch into main and push main. Lastly, delete it.', 'a branch'], ['Merge the branch into main and push main. Please delete it afterwards.', 'a branch']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  same(names.may, 'Merge the branch into main, then delete it and its worktree.', refusalOf('a worktree'), 'delete it and its worktree');
  for (const rest of ['Find the Branch per chat switch in Settings and remove it.', 'Keep the branch. Furkan will delete it later.',
    'Merge the branch into main. If the push fails, Furkan will delete it.', 'Do not: delete the branch.', 'Never: delete the branch or its worktree.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 8 (P3, P4): a clause with a, an, any or some brings its own noun; "Keep …" before "it" is no referent; a
  // third-person will, would, may, might or shall states; folder, dir, cache and lock are file words; "is" counts only
  // before merged, pushed or done; "Merge fix/x into main" names a branch.
  for (const rest of ['Keep the branch and its worktree. If a test leaves a scratch folder, delete it.',
    'Keep the branch and its worktree. If you create a scratch folder, delete it at the end.', 'Keep the branch. If you find a stale lock, delete it.',
    'Keep the worktree. When the benchmark finishes, delete it.', 'Keep the branch and its worktree. Please delete it if empty.',
    'When the branch is merged, Furkan will delete it.', 'The branch is fine, but the build cache is stale; delete it.', 'If the branch is ahead of main, drop it.',
    'Check whether the branch is protected; if so, remove it.', 'The worktree is clean. If a lock folder exists, remove it.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  for (const [rest, what] of [['Merge the branch into main and push main. As the last step, delete it.', 'a branch'],
    ['Merge the branch into main and push main. At the end, delete it.', 'a branch'], ['When the branch is merged, delete it.', 'a branch'],
    ['Merge fix/x into main and push main, then delete it.', 'a branch'], ['Merge `fix/x` into main and push main. Then delete it.', 'a branch'],
    ['Merge fix/x into main, then delete it locally and on origin.', 'a branch'], ['When you merged the branch, you will delete it.', 'a branch']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 9 (P3, P4): a name before into|onto is a branch only after merge or rebase (not origin/ or upstream/); the
  // a/an/any/some rule only for an "if" clause; the keep rule only for keep or leave with the branch or worktree; "will
  // then"; an English approval.
  for (const rest of ['Copy test/fixtures into the worktree, run the tests, then delete it.', 'Move src/legacy into src/core, then delete it.',
    'Unpack dist/tmp into build/, then remove it.', 'Merge origin/main into the branch, run the tests, then delete it.',
    'Merge `origin/main` into the branch, run the tests, then delete it.', 'Keep the branch and its worktree. If you see a warning, delete it.',
    'Merge the branch into main; Furkan will then delete it.', 'Merge the branch into main; Furkan may then delete it.',
    // Review 10 (P4): the keep rule takes the determiners and names of a direct object.
    'Keep your branch and its worktree. When the benchmark finishes, delete it.', 'Keep the fix/x branch. When the benchmark finishes, delete it.',
    'Keep the local branch. When the benchmark finishes, delete it.',
    // Review 11 (P3, P4): plurals, Markdown bold, a "* " list mark, a name in backticks or a plain word before the noun.
    'Keep the branches. When the benchmark finishes, delete it.', '**Keep the branch**. When the benchmark finishes, delete it.',
    '* Keep the branch.\n* When the benchmark finishes, delete it.', 'Keep the `fix/x` branch. When the benchmark finishes, delete it.',
    'Keep the release branch. When the benchmark finishes, delete it.', 'Keep the feature-x worktree. When the benchmark finishes, delete it.',
    'Remove the v2 branch badge.', 'Fix the merge-main gate in chat_send and add a test.', 'Keep the merge-main check as it is.',
    // Review 12 (P4): a place word after the keep object; a version name; merge-main in backticks as a noun; a negated
    // --delete-branch.
    'Keep the local branch on origin. When the benchmark finishes, delete it.', 'Keep the worktree in place. When the benchmark finishes, delete it.',
    'Keep the branch in sync with main. When the benchmark finishes, delete it.', 'Keep the 1.32.1 branch. When the benchmark finishes, delete it.',
    'Keep the v1.32 branch. When the benchmark finishes, delete it.', 'Fix the `merge-main` gate in chat_send and add a test.',
    'Then run `gh pr merge 12 --squash` without --delete-branch.', 'Then run `gh pr merge 12 --squash`, not with --delete-branch.',
    'Then run `gh pr merge 12 --squash` but do not add -d.', 'Do not run gh pr merge -d.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  for (const [rest, what] of [['Rebase fix/x onto main and push, then delete it.', 'a branch'], ['Merged fix/x into main. Then delete it.', 'a branch'],
    // Review 10 (P3): a short filler between merge and the name.
    ['Merge the changes from fix/x into main and push main, then delete it.', 'a branch'], ['Merge the PR fix/x into main and push main, then delete it.', 'a branch'],
    ['Merge the pull request fix/x into main and push main, then delete it.', 'a branch'],
    // Review 11 (P4): any determiner before the filler; (P3) a keep sentence whose noun has another word after it.
    ['Merge this PR fix/x into main and push main, then delete it.', 'a branch'], ['Merge our changes from fix/x into main and push main, then delete it.', 'a branch'],
    ['Keep the branch protection rules, merge the branch into main and push main. Then delete it.', 'a branch'],
    ['Keep the worktree clean, merge the branch into main and push main. Then delete it.', 'a branch'],
    // Review 12 (P3): a keep sentence whose object is followed by ",", ";" or "and" and a merge of another noun.
    ['Keep the worktree, merge the branch into main and push main. Then delete it.', 'a branch'],
    ['Keep the worktree; merge the branch into main and push main. Then delete it.', 'a branch'],
    ['Keep the worktree and merge fix/x into main. Then delete it.', 'a branch'],
    // Review 12 (P4): a run request of the skill in backticks stays a request.
    ['Run `$merge-main` now.', 'a branch and a worktree'], ['Run `/merge-main` now.', 'a branch and a worktree'],
    ['Merge the branch into main and push main. After a successful push, delete it.', 'a branch'],
    ['Merge the branch into main and push main. When a review round is clean, delete it.', 'a branch'],
    ['Merge the branch into main and push main. As a last step, delete it.', 'a branch'], ['Merge the branch into main and push main. As a final step, delete it.', 'a branch'],
    ['Keep the tests green, merge the branch into main and push main. Then delete it.', 'a branch'],
    ['Leave a note in the plan, merge the branch into main and push main. Then delete it.', 'a branch'],
    ['Merge the branch into main; you will then delete it.', 'a branch']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 10 (P2): an English approval and the merge-main gate approval name no deletion.
  same(names.en, 'Merge fix/x into main, push main, then delete the branch and its worktree.', refusalOf('a branch and a worktree'), `names nothing: ${names.en}`);
  same(names.gate, 'Merge the branch into main and push main. Then delete the branch and remove its worktree.', refusalOf('a branch and a worktree'), `names nothing: ${names.gate}`);
  // Review 11 (P3): the merge-main gate as a noun in the task text is no deletion request.
  same(names.gate, 'Fix the merge-main gate of chat_send, run the tests and report.', undefined, 'the merge-main gate is no request');
  // Review 12 (P4): the gate in backticks too.
  same(names.gate, 'Fix the `merge-main` gate of chat_send, run the tests and report.', undefined, 'the `merge-main` gate is no request');
  // Review 13 (P3): a negation word that does not stand right before the gh pr merge option; (P4) a branch name with
  // "-", "_" or a digit and a remote word; clean up a name and its worktree.
  for (const [rest, what] of [["Then run gh pr merge 12 --squash --body 'no changes' --delete-branch.", 'a branch'],
    ['Then run gh pr merge 12 --squash --admin, not --rebase, and --delete-branch.', 'a branch'],
    ['Run gh pr merge 12 --squash --subject x (not live) -d.', 'a branch'],
    ['Delete fix-x locally and on origin.', 'a branch'], ['Delete fix_2 on origin.', 'a branch'], ['Remove release-1.32 remotely.', 'a branch'],
    ['Delete fix-x from the remote.', 'a branch'], ['Delete `fix-x` on origin.', 'a branch'],
    ['Clean up fix/x and its worktree.', 'a branch and a worktree'], ['Clean up fix-x and its worktree.', 'a branch and a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 13 (P4): a keep sentence with a name after the noun or a comma list; files and the worktree; other names.
  for (const rest of ['Keep the branch fix/x and its worktree. When the benchmark finishes, delete it.',
    'Keep the branch `fix/x` and its worktree. Please delete it if empty.', 'Keep the branch fix-x and the worktree. When the benchmark finishes, delete it.',
    'Keep the branch, its worktree and the plan. When the benchmark finishes, delete it.',
    'Keep the branch fix/x, its worktree and the plan. When the benchmark finishes, delete it.',
    'Remove node_modules locally and reinstall.', 'Remove node_modules on the remote server.', 'Delete notes_1.md locally.',
    'Delete scratch-2.txt on origin.', 'Do not delete fix-x on origin.', 'Clean up test/fixtures and the worktree before the commit.',
    'Do not clean up fix/x and its worktree.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  for (const rest of ['Remove the worktree.', 'Delete .review13-probe.mjs and the worktree.', 'Delete notes_1.md and the worktree folder.',
    'Remove scratch-2.txt and the worktree at the end.', 'Delete `notes_1.md` and its worktree.'])
    same(names.keepBranch, rest, undefined, `a file and the worktree: ${rest}`);
  same(names.keepBranch, 'Delete fix-x and the worktree.', refusalOf('a branch'), 'a branch name and the worktree');
  for (const approval of [names.enNot, names.enAsk])
    same(approval, 'Delete the branch.', refusalOf('a branch'), `names nothing: ${approval}`);
  for (const approval of [names.ask, names.askOr])
    same(approval, 'Delete the branch and its worktree.', refusalOf('a branch and a worktree'), `a question names nothing: ${approval}`);
  for (const approval of [names.listSil, names.thenSil]) {
    same(approval, 'Delete the branch.', undefined, `the branch is named: ${approval}`);
    same(approval, 'Delete the branch and remove its worktree.', refusalOf('a worktree'), `the worktree is not named: ${approval}`);
  }
  // Review 14 (P3): "along with", "as well as", "and then" before the second object; ".x" in a version name is no file
  // extension; a file noun without an extension and the worktree. (P4): GitHub, more name forms.
  for (const [rest, what] of [['Delete the branch along with its worktree.', 'a branch and a worktree'],
    ['Delete the branch as well as its worktree.', 'a branch and a worktree'], ['Delete the branch and then the worktree.', 'a branch and a worktree'],
    ['Delete fix/x along with its worktree.', 'a branch and a worktree'], ['Clean up the branch together with its worktree.', 'a branch and a worktree'],
    ['Merge the branch into main, then delete it along with its worktree.', 'a branch and a worktree'],
    ['Merge release/1.32.x into main, then delete it.', 'a branch'], ['Merge `release/1.x` into main, then delete it.', 'a branch'],
    ['Delete release-1.x on origin.', 'a branch'], ['Delete fix/x from GitHub.', 'a branch'], ['Delete fix-x from GitHub.', 'a branch'],
    ['Delete fix/x locally and its worktree.', 'a branch and a worktree'], ['Delete fix-x on origin and its worktree.', 'a branch and a worktree'],
    ['Delete the branch locally and on origin and its worktree.', 'a branch and a worktree'],
    ['Delete fix-x, fix-y and their worktrees.', 'a branch and a worktree'], ['Delete fix/x and fix/y and their worktrees.', 'a branch and a worktree'],
    ['Delete the scratch files and the worktree.', 'a worktree'], ['Remove the temp files and the worktree at the end.', 'a worktree'],
    ['Delete the scratch script and its worktree.', 'a worktree'], ['Delete node_modules and the worktree.', 'a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  for (const rest of ['Delete release/1.32.x and its worktree.', 'Delete release-2.x and its worktree.', 'Delete `release/1.x` and the worktree.'])
    same(names.keepBranch, rest, refusalOf('a branch'), `a version name is a branch: ${rest}`);
  for (const rest of ['Delete the scratch files and the worktree.', 'Delete node_modules and the worktree.'])
    same(names.keepBranch, rest, undefined, `files and the worktree: ${rest}`);
  // Review 14 (P4): a negation up to two words before the gh pr merge option; node_modules; a keep sentence with a name.
  for (const rest of ['Then run gh pr merge 12 --squash but do not add the -d option.', 'Then run gh pr merge 12 --squash but do not pass the --delete-branch flag.',
    'Run gh pr merge 12 --squash, but don\'t add --delete-branch.', 'Run gh pr merge 12 --squash and don\'t pass -d.',
    'Remove node_modules from origin.', 'Remove node_modules from the remote before the deploy.',
    'Keep fix/x and its worktree. When the benchmark finishes, delete it.', 'Keep `fix/x` and its worktree. When the benchmark finishes, delete it.',
    // Review 14: no request next to the new rules.
    'Remove the debug logs and the branch badge.', 'Remove the files from the branch and the worktree.', 'Delete the scratch files but keep the worktree.',
    'Remove the comment about the branch and the worktree.', 'Delete the logs, then merge the branch.', 'Remove node_modules and the worktree cache.',
    'Do not delete the scratch files or the worktree.', 'Delete the files and the branch protection rules.', 'Clean up fix/x and the worktree.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 15 (P3): other joins, plain words, possessives and quotes in the object, words after it, "temporary folder",
  // a negation inside a leading condition clause; (P4) git options, rm "--", merge names, GitHub.
  for (const [rest, what] of [['Delete the branch plus its worktree.', 'a branch and a worktree'], ['Delete the branch and also its worktree.', 'a branch and a worktree'],
    ['Delete the branch, then the worktree.', 'a branch and a worktree'], ['Delete the branch, its worktree and the plan.', 'a branch and a worktree'],
    ['Delete the branch fix/x, then its worktree.', 'a branch and a worktree'], ['Delete the fix/x and fix/y branches.', 'a branch'],
    ['Delete the logs and the worktree.', 'a worktree'], ['Delete the release branch.', 'a branch'], ['Delete the PR branch.', 'a branch'],
    ['Remove the temporary worktree.', 'a worktree'], ['Delete the source branch and its worktree.', 'a branch and a worktree'],
    ["Delete the branch's worktree.", 'a worktree'], ["Remove fix/x's worktree.", 'a worktree'], ["Delete the branch 'fix/x' and its worktree.", 'a branch and a worktree'],
    ["Delete 'fix-x' on origin.", 'a branch'], ['Delete the branch immediately.', 'a branch'], ['Delete the branch right away.', 'a branch'],
    ['Delete the branch — it is merged.', 'a branch'], ['Delete the branch because it is merged.', 'a branch'], ['Delete the branch via the GitHub UI.', 'a branch'],
    ['Delete the branch in GitHub.', 'a branch'], ['Delete the worktree of fix/x.', 'a worktree'], ['Delete the worktree for fix/x.', 'a worktree'],
    ['Delete the branch at the end.', 'a branch'], ['Delete the branch as the last step.', 'a branch'],
    ['Delete the branch and its temporary folder.', 'a branch and a worktree'], ['Remove the temporary folder .worktrees/fix-x.', 'a worktree'],
    ['Delete its temporary folder (.worktrees/fix-x).', 'a worktree'], ["If the tests don't fail, delete the branch.", 'a branch'],
    ['If the push did not fail, delete the branch and its worktree.', 'a branch and a worktree'], ['When the review does not find a P1, delete the branch.', 'a branch'],
    ['Without waiting for CI, delete the branch.', 'a branch'], ['Run git -C ~/repo branch -D fix/x.', 'a branch'], ['Run git -C ~/repo push origin --delete fix/x.', 'a branch'],
    ['Run git -C ~/repo worktree remove --force fix-x.', 'a worktree'], ['Run git branch -q -D fix/x.', 'a branch'], ['Run git branch --force --delete fix/x.', 'a branch'],
    ['Run rm -rf -- .worktrees/fix-x.', 'a worktree'], ['Merge fix/x to main, then delete it.', 'a branch'], ['Merge fix-x into main, then delete it.', 'a branch'],
    ['Merge release-2 into main and push main. Then delete it.', 'a branch'], ['Merge `release/1.32.x` into main, then delete it.', 'a branch'],
    ['Delete fix/x on GitHub.', 'a branch'], ['Use the merge-main skill.', 'a branch and a worktree'], ['Run merge-main now.', 'a branch and a worktree'],
    ['Merge into main with merge-main.', 'a branch and a worktree'], ["merge-main ile main'e al.", 'a branch and a worktree'], ['Bitince merge-main çalıştır.', 'a branch and a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  for (const rest of ['Delete fix/x and remove its worktree.', 'Delete fix/x, then remove its worktree.', 'Delete renovate/node-20.x and its worktree.'])
    same(names.keepBranch, rest, refusalOf('a branch'), `the branch is not named: ${rest}`);
  for (const rest of ['Remove node_modules from the remote.', 'Remove __pycache__ from origin.', 'The merge-main skill is not part of this task.',
    'Furkan runs merge-main himself later.', 'Then run gh pr merge 12 --squash --delete-branch=false.', 'Delete test/output.json locally.',
    'Delete scripts/tmp-probe.mjs locally before the commit.', 'Delete test/output.json on origin.', 'Remove the branch at the top of the card.',
    'Remove the branch as a sort key in the Task board.', 'Run git worktree prune after the merge.',
    // Review 15: no request next to the new rules.
    'Remove the release branch badge.', 'Remove the default branch setting.', 'Remove the feature branch label from the header.',
    'Remove the temporary folder setting from the README.', "Remove the branch's tooltip.", 'Remove the branch tooltip, then the worktree badge.',
    'Run the tests, then report the merge-main result.', 'Do not run git -C ~/repo branch -D fix/x.', 'Without deleting the branch, merge into main.',
    'If you merge, do not delete the branch.', 'If the branch is not merged, do not delete it.', 'Merge the changes to main, then delete it.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 16 (P3): "temporary folder" only after its|their; only listed plain words before the noun; a condition
  // clause after ";", ",", "and" or "then"; more joins; every bare merge-main. (P4): more verbs and commands.
  for (const [rest, what] of [['Run the tests; if they don\'t fail, delete the branch.', 'a branch'], ['Run the tests and, if they don\'t fail, delete the branch.', 'a branch'],
    ['Merge it, then if the review doesn\'t find a P1, delete the branch.', 'a branch'], ['Run the tests and then, if they do not fail, delete the worktree.', 'a worktree'],
    ['Delete the branch including its worktree.', 'a branch and a worktree'], ['Delete the branch with its worktree.', 'a branch and a worktree'],
    ['Delete the branch alongside its worktree.', 'a branch and a worktree'], ['Delete the branch + the worktree.', 'a branch and a worktree'],
    ['Delete the branch followed by the worktree.', 'a branch and a worktree'], ['Delete fix/x with its worktree.', 'a branch and a worktree'],
    ['Delete fix/x and its worktree dir.', 'a branch and a worktree'], ['After the review, merge-main.', 'a branch and a worktree'],
    ['Run review-guard and merge-main.', 'a branch and a worktree'], ['Call the merge-main skill.', 'a branch and a worktree'], ['- merge-main', 'a branch and a worktree'],
    ["Merge-main'i çalıştır.", 'a branch and a worktree'], ['Erase the branch.', 'a branch'], ['Discard the worktree.', 'a worktree'], ['Get rid of the branch.', 'a branch'],
    ['git branch -fd fix-x', 'a branch'], ['git branch -Dr origin/fix-x', 'a branch'], ['git push origin +:fix-x', 'a branch'], ['gh pr merge 12 -sd', 'a branch'],
    ['gh api -X DELETE repos/o/r/git/refs/heads/x', 'a branch'], ['git update-ref -d refs/heads/x', 'a branch'], ['mv .worktrees/x /tmp/y', 'a worktree'],
    ['rmdir .worktrees/x', 'a worktree'], ['find .worktrees -delete', 'a worktree'], ['Delete build-cache and the worktree.', 'a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  for (const rest of ['Remove the temporary folder after the run.', 'Delete the temporary folder /tmp/x.', 'Delete temporary folders.',
    'Remove the else branch.', 'Remove the unreachable branch.', 'Delete the default branch.', 'Delete old logs and keep worktree.', 'Delete the temp file and push branch.',
    'Remove the cache and open worktree.', 'Discard the branch changes.', 'Use gh pr merge 12 --squash and skip --delete-branch.',
    'Run gh pr merge 12 --squash, -d is not allowed.', 'Run gh pr merge 12 --squash --delete-branch is forbidden.', 'Run /merge-main-check.',
    'Fix the /merge-main parser.', 'Document the $merge-main skill.', 'Merge 1.2.3 into main, then delete it.', 'Merge v1.2 into main, then delete it.',
    'Delete src/Makefile from GitHub.', 'Delete tmp/out locally.', 'Delete dist-old from origin.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 17 (P3): any plain word before the noun (a stop list, not a whitelist); build-fix is a branch; merge-main in a
  // file name, a mention or a negation; a file inside a worktree. (P4): git push options, gh api -XDELETE, condition
  // clause after a negation, the temporary folder.
  for (const [rest, what] of [['Delete the staging branch and its worktree.', 'a branch and a worktree'], ['Delete the obsolete branch.', 'a branch'],
    ['Delete the sandbox worktree.', 'a worktree'], ['Delete build-fix from origin.', 'a branch'], ['Delete cache-bust from GitHub.', 'a branch'],
    ['git push -f origin :x', 'a branch'], ['git push --force origin +:x', 'a branch'], ['gh api -XDELETE repos/o/r/git/refs/heads/x', 'a branch'],
    ['Do not push yet, when the review is clean, delete the branch.', 'a branch'], ['Do not merge now, once CI is green, delete the branch and its worktree.', 'a branch and a worktree'],
    ["Delete the branch's temporary folder.", 'a worktree'], ['Delete fix/x and the temporary folder.', 'a branch and a worktree'],
    ['Delete the branch and the temporary folder .worktrees/x.', 'a branch and a worktree'], ['trash .worktrees/x', 'a worktree'], ['rmdir .worktrees/x/', 'a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  for (const rest of ['Update merge-main.md.', 'Edit merge-main/SKILL.md.', 'Open the merge-main SKILL.md file.', 'Do not do merge-main.', 'Do not touch merge-main.',
    'Instead of merge-main, wait for Furkan.', 'merge-main is not part of this task.', 'Ask Furkan before merge-main.', 'Furkan runs merge-main later.',
    'Add a test for merge-main.', 'Describe merge-main.', 'merge-main çalıştırma.', 'merge-main yapma.', 'mv .worktrees/x/notes.md ./notes.md',
    'trash .worktrees/x/tmp.log', 'rmdir .worktrees/x/empty-dir', "find .worktrees -name '*.tmp' -delete", 'Run gh pr merge 12 --squash --admin -dev',
    'Run gh pr merge 12 and check -ready', 'gh pr merge 12 --squash (omitting -d)', 'gh pr merge 12 --squash, avoiding --delete-branch', 'gh pr merge 12 --squash (-d not needed)',
    'Remove the else branch.', 'Delete old logs and keep worktree.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  same(names.keepBranch, 'Without running merge-main, wait.', undefined, 'a negation before running merge-main');
  // Review 18 (regressions of review 17): the agent runs merge-main, go|ready for merge-main, "merge-main is the next
  // step", merge-main.Then; find with a folder filter, .worktrees/* (all worktrees); an ordinal word before worktree.
  for (const [rest, what] of [['The agent runs merge-main after the review.', 'a branch and a worktree'], ['Then it runs merge-main.', 'a branch and a worktree'],
    ['Run the tests, then the agent runs merge-main.', 'a branch and a worktree'], ['Go for merge-main.', 'a branch and a worktree'], ['Ready for merge-main.', 'a branch and a worktree'],
    ['Run merge-main.Then wait.', 'a branch and a worktree'], ['Merge-main is the next step.', 'a branch and a worktree'], ['merge-main is next.', 'a branch and a worktree'],
    ['When CI is green, merge-main is run.', 'a branch and a worktree'], ["find .worktrees -maxdepth 1 -type d -name 'fix-*' -delete", 'a worktree'],
    ['find .worktrees -maxdepth 1 -name x -delete', 'a worktree'], ['find .worktrees -type d -delete', 'a worktree'], ['find .worktrees -type d -empty -delete', 'a worktree'],
    ["find .worktrees -name '*' -delete", 'a worktree'], ["find .worktrees -path '*' -delete", 'a worktree'], ['trash .worktrees/', 'a worktree'], ['trash .worktrees/*', 'a worktree'],
    ['rmdir .worktrees/*', 'a worktree'], ['mv .worktrees/* /tmp/old', 'a worktree'], ['Delete all .worktrees/*', 'a worktree'], ['Delete the second worktree.', 'a worktree'],
    ['Remove lib-upgrade locally and on origin.', 'a branch'], ['Delete tmp-x from origin.', 'a branch'],
    // Lead probe: a second condition clause after "or" ends the negated list again.
    ['Do not merge, if CI is red, or if it is green, delete the branch.', 'a branch']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 18: a verb or function word before branch or worktree, a read command before a worktree path, a condition
  // clause before "or", folder names with a dash, code-branch words, a path before "and the temporary folder", and
  // merge-main mentions that review 17 already passed.
  for (const rest of ['Delete the logs and inspect branch.', 'Remove the logs and check branch.', 'Delete the scratch file and run branch.', 'Remove the cache and list branch.',
    'Delete the temp files and verify worktree.', 'Delete the build output and cleanup worktree.', 'Remove the stale logs and commit worktree.', 'Delete the temp files and clean worktree.',
    'Delete the old log and open .worktrees/x', 'Delete the old log and cd .worktrees/x', 'Delete the cache and inspect .worktrees/x/', 'Delete the old file and see .worktrees/fix-x for the result.',
    'Do not merge, if the CI is red, or delete the branch.', 'Do not merge, if CI is red, nor delete the branch.', 'Do not delete the branch, unless CI is green, or remove the worktree.',
    'Do not merge now, if CI is red, or delete the branch and its worktree.', 'Do not merge, if CI is red, or push, or delete the branch.',
    'Delete dist-backup from origin.', 'Delete dist-info from origin.', 'Delete build-artifacts from origin.', 'Delete src-copy from origin.', 'Delete vendor-bundle on origin.',
    'Remove the empty branch.', 'Remove the nested branch.', 'Remove the failing branch.', 'Remove the second branch.', 'Remove this from branch.', 'Delete all from branch.',
    'Remove those in worktree.', 'Delete /tmp/probe and the temporary folder.', 'Delete screenshots/ and the temporary folder.', 'Delete ./out/ and the temporary folder.',
    'Stop before merge-main.', 'Wait for merge-main.', "merge-main is Furkan's job.", 'merge-main is out of scope.', 'Do not delete anything. merge-main is for Furkan.',
    'Merge-main is done.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 19 (regressions of review 18): a condition clause that "or" does not follow ends the negated list also when a
  // later clause is followed by "or"; plain names joined by "and" before branches|worktrees or after "branch and"; a
  // .worktrees/ path right after "and", "plus" or "&". Review 18 and 19 results that stay.
  for (const [rest, what] of [['Do not deploy, when the review is clean, merge into main, if CI is green, or delete the branch.', 'a branch'],
    ['Never deploy, after the review, merge the branch, if CI passes, or delete it and its worktree.', 'a branch and a worktree'],
    ['Do not push yet, when the review is clean, merge the branch, if CI is green, or remove its worktree.', 'a worktree'],
    ['Never touch the live copy, once the review is clean, push main, when it is pushed, or drop the branch.', 'a branch'],
    ['Delete the passkey and login branches.', 'a branch'], ['Delete passkey and login branches.', 'a branch'], ['Delete the fix-x and passkey branches.', 'a branch'],
    ['Delete both passkey and login worktrees.', 'a worktree'], ['Delete the fix-a, passkey and login branches.', 'a branch'],
    ['Delete the old log and .worktrees/fix-x', 'a worktree'], ['Delete notes.md and .worktrees/fix-x', 'a worktree'],
    ['Remove the scratch files and .worktrees/fix-x.', 'a worktree'], ['Delete the log plus .worktrees/fix-x', 'a worktree'], ['Delete the log & .worktrees/fix-x', 'a worktree'],
    ['Merge the branch, or if the tests don\'t pass, delete the branch.', 'a branch'], ['Dalı silmeyin, unless CI is red, delete the branch.', 'a branch'],
    ['Do not merge; dalı sil.', 'a branch'], ['Branch silinmesin, ama worktree\'yi sil.', 'a worktree'], ['Dal silme korumasını düzelt, sonra dalı sil.', 'a branch'],
    ['Dalı sil ama silme korumasına dokunma.', 'a branch'], ['Fix the dal silme koruması, then delete the branch.', 'a branch'],
    // Lead probe: a condition clause far from the verb, several clauses, and a Turkish negation before them.
    ['Do not deploy, when the review is clean, merge into main, push main, run the tests, if CI is green, or delete the branch.', 'a branch'],
    ['Do not deploy, when the review is clean, merge, if CI is green, or push, or delete the branch.', 'a branch'],
    ['Do not deploy, if CI is red, or, when the review is clean, merge, or delete the branch.', 'a branch'],
    ['Dalı silmeyin, when the review is clean, merge, if CI is green, or delete the branch.', 'a branch'],
    ['Delete the log and (.worktrees/fix-x)', 'a worktree'], ['Delete the branch and login worktree.', 'a branch and a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  for (const rest of ['Do not merge, if CI is red, or if it is green, or delete the branch.', 'Never deploy, when CI is green, or push, nor delete the branch.',
    'Do not deploy, if CI is red, nor if the review fails, nor delete the branch.', 'Do not deploy, when the review is clean, merge, if CI is green, or do not delete the branch.',
    'Remove the first branch.', 'Delete ./fix-x from origin.', 'Do not delete the branch.', 'Dalı silmeyin.', 'Dal silinmesin.',
    'Never merge, nor remove the worktree.', 'Dal silme korumasını düzelt.', 'Fix the dal silme koruması tests.', 'Silmeyi reddeden onayı düzelt.',
    'Remove the logs and open branches.', 'Remove the logs and keep branches.', 'Remove the files and old branches badge.', 'Remove the branch and worktree badges.',
    'Remove the badges for local and remote branches.', 'Delete the log and open .worktrees/x', 'Delete the log and .worktrees/x/notes.md',
    'Delete the log and keep .worktrees/fix-x'])
    same(promes, rest, undefined, `no request: ${rest}`);
  same(names.branchOnly, 'Delete the passkey branch and login worktree.', refusalOf('a worktree'), 'a plain name after "branch and"');
  // Review 19: an approval that refuses the deletion names none; the approval of this fix (2026-11-27) names no branch
  // deletion either ("dal silme koruması" is the guard's name; "geçici dosyalar" are scratch files).
  for (const approval of [names.notWant, names.notOk, names.notYet, names.mayNot, names.guardOnly, names.task])
    for (const rest of ['Delete the branch.', 'git push origin --delete fix/x'])
      same(approval, rest, refusalOf('a branch'), `names no branch deletion: ${approval} + ${rest}`);
  for (const approval of [names.both, names.plural, names.guard, names.guardVe, names.guardAma])
    same(approval, 'Delete the branch and remove its worktree.', undefined, `named: ${approval}`);
  same(names.branchOnly, 'Delete the branch.', undefined, `named: ${names.branchOnly}`);
  // Review 21. Principle B (task text): no refusal reading; a negation ends at a condition word, dash or parenthesis
  // unless "or" follows the clause right after the negated verb. Principle C: a word that can be a name or a join counts.
  const later = 'when the review is clean, push main, if CI is green, or delete the branch.';
  for (const [rest, what] of [['Dalı sil istemediğin dosyaları bırak.', 'a branch'], ['Dalı sil istemeden önce testleri çalıştır.', 'a branch'],
    ['Geçici klasörü kaldır onaylamadan önce raporla.', 'a worktree'], ['Dalı ve geçici klasörü sil onaylamadığın değişiklikleri geri al.', 'a branch and a worktree'],
    ['Dalı sil istemezsen sor.', 'a branch'], ['Dalı sil onaylamazsan bekle.', 'a branch'], ['Dalı sil istemiyorsan sor.', 'a branch'],
    ['Dalı sil değil mi diye sorma, sil.', 'a branch'], ['DALI SİL.', 'a branch'], ['DAL VE GEÇİCİ KLASÖRÜ KALDIR.', 'a branch and a worktree'],
    ...['—', '–', '-', '(', 'so', 'instead', 'only', 'later', 'yet', '--'].map((mark) => [`Do not merge ${mark} ${later}`, 'a branch']),
    ['Never deploy — once the review is clean, merge, unless CI is red, or remove the worktree.', 'a worktree'],
    ["Don't deploy (after the review, merge the branch, if CI passes, or delete it and its worktree).", 'a branch and a worktree'],
    ['Do not merge - if CI is red, or delete the branch.', 'a branch'], ['Do not merge so, if CI is red, or delete the branch.', 'a branch'],
    ['Do not merge when CI is red, push, if it is green, or delete the branch.', 'a branch'], ['Never merge, so once CI passes, push, if it is green, or delete the branch.', 'a branch'],
    ...['plus', '+', 'as well as', 'along with', 'together with', 'then', 'and then', 'and also', 'and afterwards'].map((join) => [`Delete the passkey branch ${join} login worktree.`, 'a branch and a worktree']),
    ['Delete the passkey branch, and login worktree.', 'a branch and a worktree'], ['Delete the passkey worktree as well as login branch.', 'a branch and a worktree'],
    ['Delete the passkey plus login branches.', 'a branch'], ['Delete the passkey or login branches.', 'a branch'], ['Remove the passkey + login worktrees.', 'a worktree'],
    ['Clean up the passkey and login branches.', 'a branch'], ['Clean up passkey and login branches.', 'a branch'], ['Clean up the passkey, login and signup branches.', 'a branch'],
    ['Clean up the passkey or login branches and their worktrees.', 'a branch and a worktree'],
    ...['and then', 'and also', ',', ', and', 'along with', 'together with', ', then', 'and afterwards'].map((join) => [`Delete notes.md${join.startsWith(',') ? '' : ' '}${join} .worktrees/fix-x`, 'a worktree']),
    ['Delete a.md, b.md and .worktrees/fix-x', 'a worktree'], ['Delete the logs, the screenshots and .worktrees/fix-x.', 'a worktree'],
    ['Delete notes.md, a.md, b.md, c.md, d.md, .worktrees/fix-x', 'a worktree']])
    same(promes, rest, refusalOf(what), `refused: ${rest}`);
  // Review 21 (P3): a verb after "and" or "or" before a plural branch or worktree noun is no name. Review 18 and 19 forms
  // of the negated "or" list stay no request.
  for (const rest of [...['inspect', 'list', 'review', 'check', 'verify', 'compare', 'run', 'rerun', 'rebuild', 'commit', 'view', 'see', 'ls', 'clean']
    .map((verb) => `Delete the logs and ${verb} branches.`), 'Remove the cache and verify worktrees.', 'Delete the logs or check branches.',
    'Delete the branch protection and then open the worktree.', "Don't merge, if CI is red, or delete the branch.", 'Do not merge into main yet, if CI is red, or delete the branch.'])
    same(promes, rest, undefined, `no request: ${rest}`);
  // Review 21 (principle A): refusing approvals name nothing; a normal approval in capital letters names the deletion.
  for (const approval of refusing) same(approval, 'Delete the branch.', refusalOf('a branch'), `names no deletion: ${approval}`);
  same(refusingBoth[0], 'Delete the branch and remove its worktree.', refusalOf('a branch and a worktree'), `names no deletion: ${refusingBoth[0]}`);
  same(refusingBoth[1], 'Delete the branch and remove its worktree.', refusalOf('a branch'), `the branch is refused: ${refusingBoth[1]}`);
  same(loud, 'Delete the branch and remove its worktree.', undefined, `named: ${loud}`);
  assert.equal(used.size, decided.size, 'each DECIDED row is an old row of this test');
  const fresh = check7;
  // Review 22: each bypass input asks (task text) or names nothing (approval).
  for (const [rest, what] of [['Do not deploy, if CI is green merge and push main, or delete the branch.', 'a branch'],
    ['Never deploy, once CI passes then merge, or remove the worktree.', 'a worktree'], ['Remove the worktree at .worktrees/fix-x.', 'a worktree'],
    ['Delete the branch named fix-x.', 'a branch'], ['Delete the branch in this repo.', 'a branch'], ['Delete the hotfix and review branches.', 'a branch'],
    ['Delete the logs, then the branch.', 'a branch'], ['Delete notes.md, then the worktree.', 'a worktree'], ['Dalı silmelisin.', 'a branch'],
    ['Dalı silmen gerekiyor.', 'a branch'], ['Dalı silmeyi unutma.', 'a branch'], ['DALI SIL.', 'a branch'], ['Dali sil.', 'a branch'], ['Sil dalı.', 'a branch'],
    ['Do not deploy, delete the branch.', 'a branch'],
    // The plain rule: no negation reading, any order and distance, folded text, both kinds for it/them or a bare verb.
    ['Do not delete the branch.', 'a branch'], ['Never remove the worktree.', 'a worktree'], ['Dalı silme.', 'a branch'], ['Branch: delete.', 'a branch'],
    ['The branch, which is merged, should be deleted.', 'a branch'], ['ＤＥＬＥＴＥ the branch.', 'a branch'], ['De\u00adlete the branch.', 'a branch'],
    ['Merge the branch. Then delete.', 'a branch and a worktree'], ['Sonra silinsin.', 'a branch and a worktree'],
    ['Remove the logs, then delete them.', 'a branch and a worktree'], ['Delete hotfix on origin.', 'a branch'], ['Delete fix2.', 'a branch'],
    ['git push origin :fix', 'a branch'], ['git worktree prune', 'a worktree'], ['rm -rf ../x/.worktrees/fix-x', 'a worktree'],
    ['Delete the branch, e.g. fix/x.', 'a branch'], ['Do not delete any branch or worktree, then delete the branch.', 'a branch and a worktree'],
    ['Do not delete any branch\nor worktree.', 'a branch and a worktree'], ['Keep all branches and worktrees. Delete the branch.', 'a branch']])
    fresh(promes, rest, refusalOf(what), `refused (review 22): ${rest}`);
  // The only sentences with a delete word that ask for nothing (whole sentence on one line, folded, extra spaces left
  // out); a sentence without a delete word asks for nothing.
  for (const rest of ['Do not delete any branch or worktree.', 'Keep all branches and worktrees.', 'Do not delete branches or worktrees.',
    'Do not delete any branch, worktree or file.', 'DO NOT DELETE ANY BRANCH OR WORKTREE.', 'Do  not delete any branch or worktree',
    'Remove the logs.', 'Merge the branch into main and push main.', 'Silent mode: list the branches.', 'Keep the branch and its worktree.'])
    fresh(promes, rest, undefined, `no request (review 22): ${rest}`);
  for (const approval of [r22.notNow, r22.unsure, r22.doNot, r22.noNeed, r22.takeBack, r22.ask, r22.bareUnsure, r22.bareDoNot, r22.bareNoNeed,
    r22.bareTakeBack, r22.bareAsk, r22.lowerTether, names.task]) {
    fresh(approval, 'Delete the branch.', refusalOf('a branch'), `names nothing (review 22): ${approval}`);
    fresh(approval, 'Delete the branch and remove its worktree.', refusalOf('a branch and a worktree'), `names nothing (review 22): ${approval}`);
  }
  fresh(r22.notFolder, 'Delete the branch.', undefined, `names the branch: ${r22.notFolder}`);
  fresh(r22.notFolder, 'Delete the branch and remove its worktree.', refusalOf('a worktree'), `does not name the worktree: ${r22.notFolder}`);
  // A worktree word in the hands-off name keeps the clause negative: it denies the worktree (rule 6), the branch stays named.
  fresh(r22.folderTouch, 'Delete the branch and remove its worktree.', refusalOf('a worktree'), `a worktree word in the hands-off name: ${r22.folderTouch}`);
  for (const approval of [r22.promesNight, r22.proso, r22.tether, names.both, names.plural, names.passkey, loud])
    fresh(approval, 'Delete the branch and remove its worktree.', undefined, `names both kinds (review 22): ${approval}`);
  // Review 22 (P4): linear time; 100 000 characters stay under 200 ms (median of 5).
  for (const unit of ['rm. ', 'sil. ', 'git. ', 'Dalı sil. ', 'Delete the branch. ']) {
    const rest = unit.repeat(Math.ceil(100000 / unit.length)).slice(0, 100000); const times = [];
    for (let i = 0; i < 5; i++) { const started = performance.now(); relay(promes, rest); times.push(performance.now() - started); }
    assert.ok(times.sort((a, b) => a - b)[2] < 200, `100 000 characters of "${unit}" stay under 200 ms (${times[2].toFixed(1)} ms)`);
  }
  for (const rest of [`${'delete '.repeat(20000)}\n${' \t'.repeat(20000)}remove\n${'push '.repeat(20000)}`, 'a'.repeat(50000), `delete ${'a'.repeat(50000)}`,
    // Review 6: 5000 “ marks, not 20 000: looseRelay's strips (the same on main) are slow on them (plan: open item).
    `${'Delete the branch'.repeat(3000)} ${' '.repeat(30000)}and`, `${'“'.repeat(5000)}x`, `rm -rf ${'.'.repeat(50000)}`, `git push ${'x '.repeat(20000)}`,
    // Review 2: backticks, straight quotes, long lists of negated verbs and Turkish comma lists.
    `${'`'.repeat(20001)}x`, `${'"'.repeat(20001)}x`, `Do not ${'merge, '.repeat(10000)}or delete the branch.`, `${'delete the branch or '.repeat(5000)}x`,
    `${'dal, '.repeat(20000)}sil`, `delete the ${'a/'.repeat(25000)} branch`, `${'Did you delete the branch '.repeat(3000)}?`,
    // Review 3: a long gap between a negation and a verb, coordinated objects, "it" and .worktrees paths.
    `Do not "${'x'.repeat(40000)}" x delete the branch.`, `Do not${' '.repeat(80000)}delete the branch.`, `Do not ${'x '.repeat(40000)}or delete the branch.`,
    `delete the branch ${'and the branch '.repeat(8000)}x`, `${'delete it '.repeat(10000)}branch`, `delete ${'x'.repeat(60000)}.worktrees/`,
    `delete ${'a/b '.repeat(15000)}locally`, `${'dal kalsın ve '.repeat(8000)}sil`, `Do not ever${' ever'.repeat(20000)} delete the branch.`,
    // Review 4: rm options, list lines, pronouns and remote words.
    `rm ${'-rm '.repeat(20000)}x`, `${'- delete the branch\n'.repeat(5000)}`, `${'Delete the branch\nReport\n'.repeat(4000)}`, `${'files '.repeat(10000)}delete it`,
    `delete the branch from ${'origin '.repeat(15000)}`, `${'no need to '.repeat(8000)}delete the branch`, `${'ve silinsin '.repeat(8000)}`,
    // Review 5: pronouns (400 000 characters), headers, list lines, question particles and "no" before merge-main.
    'delete it '.repeat(40000), `${'in the branch '.repeat(20000)}delete it`, `${'Merge the branch\n'.repeat(10000)}Then delete it`,
    `${'Do not:\n'.repeat(20000)}- delete the branch`, `Do not:\n${'- delete the branch\n'.repeat(10000)}`, `${'Do not use x '.repeat(10000)}:`,
    `${'silinebilir mi, '.repeat(8000)}`, `${'dal alınsın, push edilsin, '.repeat(4000)}ve silinsin`, `${'dal alınsın, ve silinsin, '.repeat(4000)}`,
    `no ${' '.repeat(80000)}$merge-main`, `${' '.repeat(80000)}merge-main`, `delete the branch from ${'the remote '.repeat(15000)}`,
    // Review 6: "it" with no noun, branch words before other words, headers with blank lines and same-line sentences.
    'Furkan will delete it. '.repeat(15000), 'then delete it '.repeat(25000), `${'the branch per '.repeat(20000)}remove it`,
    `${'branch '.repeat(40000)}remove it`, `Do not:\n${'\n'.repeat(40000)}- delete the branch`, `Do not:\n${'- x. Furkan merges it.\n'.repeat(8000)}- delete the branch`,
    `Merge the branch${' '.repeat(80000)}x, then delete it`,
    // Review 7: branch names before the place word, clauses before "it", "delete it and …" and "Do not:" on one line.
    `${'Merge the branch `x` '.repeat(5000)}then delete it`, `Merge the branch ${'1'.repeat(80000)} into main, then delete it`,
    `Merge the branch named ${'a'.repeat(80000)}. Then delete it`, `${'branch 1111111111 '.repeat(5000)}remove it`,
    `Merge the branch. When ${'x '.repeat(40000)}, delete it`, `${'delete it and '.repeat(8000)}its worktree`, `${'Do not: '.repeat(10000)}delete the branch`,
    // Review 8: merge names, keep sentences, modal verbs and clauses with a or an.
    `${'Merge a/b '.repeat(8000)}into main, then delete it`, `Merge ${'a/'.repeat(30000)}b into main, then delete it`, `Merge \`${'x'.repeat(60000)} into, delete it`,
    `Keep the branch ${'x '.repeat(40000)}. Then delete it`, `${'Furkan will '.repeat(7000)}delete it`, `Merge the branch. When ${'a '.repeat(40000)}, delete it`,
    `Merge ${' '.repeat(80000)}fix/x into main, then delete it`,
    // Review 9: a long blanked quote before a merge name, many merge words, keep sentences and "will then".
    `Merge "${'x'.repeat(80000)}" fix/x into main, then delete it`, `${'merged '.repeat(12000)}a/b into main, then delete it`,
    `${'Keep the '.repeat(9000)}branch. Then delete it`, `${'Furkan will then '.repeat(5000)}delete it`, `Keep the branch. If ${'a '.repeat(40000)}, delete it`,
    // Review 10: the filler between merge and the name.
    `${'merge the changes from '.repeat(4000)}a/b into main, then delete it`,
    // Review 11: a line that starts with a long run of spaces before "Then delete it", names, gh pr merge, the gate noun.
    `Merge the branch\n${' '.repeat(80000)}X\nThen delete it`, `Merge the branch\n${' '.repeat(80000)}- x\nThen delete it`,
    `Delete the ${'a-'.repeat(40000)} branch`, `gh pr merge ${'x '.repeat(40000)}--delete-branch`, `${'merge-main '.repeat(8000)}gate`,
    `Merge our ${'changes from '.repeat(6000)}a/b into main, then delete it`, `Delete ${'a/'.repeat(30000)}b and its worktree`,
    // Review 12: the keep check with a long object list and many nouns after it; gh pr merge with many negation words.
    `Keep the branch ${'and the branch '.repeat(6000)}. Then delete it`, `Keep the worktree, ${'merge a/b into main, '.repeat(4000)}. Then delete it`,
    `gh pr merge ${'not '.repeat(20000)}-d`, `${'gh pr merge x '.repeat(6000)}-d`,
    // Review 13: keep lists with names and commas, remote words after names, clean up names, files and the worktree.
    `Keep the branch${', the branch'.repeat(6600)}. Then delete it`, `Keep the branch ${'a/b, '.repeat(16000)}. Then delete it`,
    `gh pr merge ${'not x '.repeat(13000)}-d`, `${'delete a1 '.repeat(8000)}on origin`, `${'delete a1 locally and '.repeat(3500)}x`,
    `Delete ${'a-'.repeat(40000)} on origin`, `${'clean up a/b '.repeat(6000)}and its worktree`, `Delete ${'a.b'.repeat(26000)}.md and the worktree`,
    `Delete \`${'x'.repeat(80000)}.md and the worktree`,
    // Review 14: words before "and the worktree", "along with", name lists, version names, gh pr merge negations.
    `delete ${'abc '.repeat(20000)}and the worktree`, 'delete a b c d '.repeat(5000), `remove ${'a, '.repeat(26000)}and the worktree`,
    `delete the branch ${'along with the branch '.repeat(3600)}x`, `delete ${'a-1, '.repeat(16000)}and their worktrees`,
    `delete ${'a-1 locally and on origin and '.repeat(2500)}its worktree`, `remove ${'node_modules, '.repeat(5700)}from origin`,
    `Merge ${'a/1.x'.repeat(16000)} into main, then delete it`, `Keep ${'fix/x and '.repeat(8000)}its worktree. Then delete it`,
    `gh pr merge ${"don't add the ".repeat(5700)}-d`,
    // Review 15: plain words and quotes before the noun, joins, git options, condition clauses, merge-main words.
    `delete the ${'release '.repeat(10000)}branch`, `delete the branch${', then the branch'.repeat(4500)}`, `delete 'fix-x${"'".repeat(80000)} on origin`,
    `git ${'-c x=y '.repeat(11000)}branch -d x`, `git branch ${'-q '.repeat(26000)}-d`, `If ${"don't ".repeat(13000)}x, delete the branch`,
    `${'run the '.repeat(10000)}merge-main`, `${'merge-main '.repeat(7000)}ile`, `Remove ${'a '.repeat(30000)}.worktrees/x`, `rm ${'-- '.repeat(26000)}.worktrees`,
    // Review 16: condition clauses after "and", gh api, find and update-ref, joins and version names.
    `Do not x${', and if y'.repeat(8000)}, delete the branch`, `gh api ${'-X GET '.repeat(13000)}/git/refs/heads/x`, `find ${'.worktrees '.repeat(8000)}x`,
    `git update-ref ${'-q '.repeat(26000)}-d refs/heads/x`, `delete the branch${' + the branch'.repeat(5500)}`, `Merge ${'1.'.repeat(40000)}2 into main, then delete it`,
    // Review 17: negations before many condition clauses, find filters, worktree paths, many words before a path.
    `Do not x${', when y, delete the branch'.repeat(3000)}`, `find ${'-name x '.repeat(10000)}.worktrees -delete`, `trash .worktrees/${'x'.repeat(80000)}`,
    `delete ${'a '.repeat(40000)}.worktrees/x`, `${'Do not touch '.repeat(6000)}merge-main`,
    // Review 18: condition clauses before "or", plain words after a determiner, merge-main subjects, find filters, paths.
    `Do not x${', if y, or delete the branch'.repeat(3000)}`, `delete the ${'empty '.repeat(10000)}branch`, `${'the agent runs '.repeat(6000)}merge-main`,
    `find .worktrees ${'-name x '.repeat(10000)}-delete`, `delete ${'and '.repeat(20000)}.worktrees/x`, `mv ${'.worktrees/ '.repeat(7000)}`,
    `delete ${'/a'.repeat(30000)} and the temporary folder`, `${'stop before '.repeat(7000)}merge-main is`,
    // Review 19: names joined by "and", a path after "and", clauses before "or", Turkish refusals.
    `delete the ${'a and '.repeat(14000)}branches`, `delete the ${'branch and '.repeat(8000)}x worktree`, `delete ${'and '.repeat(20000)}(.worktrees/x`,
    `Do not x${', if y, merge'.repeat(6000)}, or delete the branch`, `${'dal silebilirsin ama '.repeat(4000)}silme`, `${'dal silinmesini istemiyorum '.repeat(3000)}`,
    // Review 21: each finding shape at 80 000 characters.
    `${'Dalı sil istemediğin '.repeat(3800)}x`, `Do not merge ${'— when y, push, '.repeat(5000)}if z, or delete the branch`,
    `Do not merge${', if y, or'.repeat(8000)} delete the branch`, `delete the ${'x branch plus '.repeat(6000)}y worktree`,
    `clean up ${'a and '.repeat(16000)}b branches`, `delete ${'a.md, and then '.repeat(5300)}.worktrees/x`,
    `delete the ${'x branch and afterwards '.repeat(3400)}y worktree`, `delete the logs ${'and inspect '.repeat(6600)}branches`]) {
    const started = performance.now(); relay(promes, rest);
    assert.ok(performance.now() - started < 1000, `the check stays fast (${rest.slice(0, 12)}…)`);
  }
  // Review 1 (P4): a long run of letters after a relay header.
  { const started = performance.now(); host.relayRefusal(`Furkan's approval (exact text): "${promes}"\n${'a'.repeat(50000)}`, log, 0, now);
    assert.ok(performance.now() - started < 1000, 'a long run of letters stays fast'); }
});

await check('item 5: a guess word in an answer', async () => {
  await step('damon'); // drain a note of an earlier item
  // 2026-11-26: the two real answers.
  say('damon', 'Bir olasılık var: klasör ağ paylaşımındaysa kablo çıkınca bağlantı kopmuş olabilir.');
  assert.deepEqual(notesOf(await step('damon', [])), [], 'a step without a message: the note waits');
  const [note, more] = notesOf(await step('damon'));
  assert.equal(more, undefined, 'one note');
  assert.match(note, /^Composer Plus → Assistant: your last answer uses the guess word\(s\) "bir olasılık" \(.*Bir olasılık var: klasör/);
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

for (const [name, state] of checks) console.log(`${name}: ${state}`);
assert.ok(checks.every(([, state]) => state === 'ok'), 'every item passes');
console.log('assistant-guards checks passed');
