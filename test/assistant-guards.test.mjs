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
// 6. The Composer Plus files on disk (index.js, client.js: size and mtime) changed after DSH loaded them: one note per new
//    state, none when they did not change or a stat fails.
// 7. relayRefusal: a relayed approval plus a request to delete a branch or a worktree that no relayed approval names (12:58).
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
  assert.match(note, /Auto review denied a call of this turn \(send_message\)\. Write one short line for the user with the denied action and the reason\. Do not reply only \[quiet\]\./);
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

await check('item 6: the Composer Plus files on disk changed after DSH loaded them', async () => {
  assert.equal(typeof host.codeState, 'function', 'index.js exports codeState');
  assert.equal(typeof host.codeState(), 'string', 'this index.js and client.js can be read');
  const files = new Map([['index.js', { size: 100, mtimeMs: 1, body: 'index 1' }], ['client.js', { size: 200, mtimeMs: 1, body: 'client 1' }]]);
  let broken = false; let unreadable = false; const names = new Set(); let reads = 0;
  const nameOf = (file) => String(file).split(/[\\/]/).pop();
  const stat = (file) => {
    names.add(nameOf(file));
    if (broken) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
    const { size, mtimeMs } = files.get(nameOf(file)); return { size, mtimeMs };
  };
  const read = (file) => { reads++; if (unreadable) throw new Error('EACCES'); return Buffer.from(files.get(nameOf(file)).body); };
  const set = (name, change) => files.set(name, { ...files.get(name), ...change });
  const own = new Map();
  const ctx2 = { on: (name, fn) => own.set(name, [...(own.get(name) ?? []), fn]), effect: () => {}, logger: { warn: () => {} } };
  assert.equal(typeof host.codeHash, 'function', 'index.js exports codeHash');
  host.installAssistantGuards(ctx2, assistant, { stat, read, loaded: host.codeState(stat), loadedHash: host.codeHash(read) });
  assert.deepEqual([...names].sort(), ['client.js', 'index.js'], 'the stat reads index.js and client.js');
  const stepOf = async (id = 'damon', messages = [typedMsg]) => notesOf(await own.get('agent/pre-step')[0]({ agent: { id, session: sessionOf(id) }, messages }, async () => ({ kind: 'enter', messages })));
  reads = 0;
  assert.deepEqual(await stepOf(), [], 'no change: no note');
  assert.equal(reads, 0, 'no change: no hash');
  // Review 1 (P4): the same content copied again (only the mtime changed) is the code that runs.
  set('client.js', { mtimeMs: 2 });
  assert.deepEqual(await stepOf(), [], 'an mtime-only change: no note');
  set('index.js', { size: 120, mtimeMs: 2, body: 'index 2' });
  const [note, more] = await stepOf();
  assert.equal(more, undefined, 'one note');
  assert.equal(note, 'Composer Plus → Assistant: the Composer Plus files on disk changed after DSH loaded them. The new code is not active until DSH restarts. Tell the user once, when no task needs DSH running, and add one owner user to-do: "DSH\'yi yeniden başlat".');
  reads = 0;
  assert.deepEqual(await stepOf(), [], 'the same change: no second note');
  assert.equal(reads, 0, 'the same state: no hash');
  assert.deepEqual(await stepOf('s-web'), [], 'another chat: no note');
  set('index.js', { mtimeMs: 3 });
  assert.deepEqual(await stepOf(), [], 'the changed content touched again: no second note');
  set('client.js', { size: 210, mtimeMs: 4, body: 'client 2' });
  broken = true;
  assert.deepEqual(await stepOf(), [], 'a stat error: no note, no throw');
  broken = false; unreadable = true;
  assert.deepEqual(await stepOf(), [], 'a read error: no note, no throw');
  unreadable = false;
  assert.deepEqual(await stepOf('damon', []), [], 'a step without a message: the note waits');
  assert.equal((await stepOf()).length, 1, 'a second change: one more note');
  assert.deepEqual(await stepOf(), [], 'the second change: once');
  set('index.js', { size: 100, mtimeMs: 5, body: 'index 1' }); set('client.js', { size: 200, mtimeMs: 5, body: 'client 1' });
  assert.deepEqual(await stepOf(), [], 'back to the loaded content: no note');
  set('index.js', { size: 120, mtimeMs: 6, body: 'index 2' });
  assert.equal((await stepOf()).length, 1, 'changed again after that: a note');
});

await check('item 7: a relay that adds a branch or worktree deletion that the approval does not name', async () => {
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
  };
  const log = [promes, proso, other, ...Object.values(names)].map((text, i) => ({ seq: i, type: 'user/message', time: now - 60000, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `r${i}` } } }));
  const relay = (approval, rest) => host.relayRefusal(`Furkan's approval (exact text, typed by Furkan in the Assistant chat on 2026-11-25): "${approval}"\n${rest}`, log, 0, now);
  const refusalOf = (what) => `Composer Plus → Assistant: this text asks to delete ${what}, but no relayed approval names that deletion. Remove the deletion step, or replace it with "Keep the branch and its worktree.", or ask the user for an approval that names the deletion.`;
  const refusal = refusalOf('a branch and a worktree');
  assert.equal(relay(promes, '4. ... Delete the branch locally and on the remote (if pushed) and remove its worktree as the last step.'), refusal, '12:58: refused');
  // Review 1 (P2): a negation that does not stand directly before the verb, and other forms of the request.
  for (const [rest, what] of [['Merge and push (not live) and then delete the branch and remove its worktree.', 'a branch and a worktree'],
    ['Merge with --no-ff and delete the branch and its worktree.', 'a branch and a worktree'], ['Don\'t forget to delete the branch.', 'a branch'],
    ['Do not deploy and delete the branch.', 'a branch'], ['Finish by deleting the branch and removing the worktree.', 'a branch and a worktree'],
    ['Clean up the branch and its worktree.', 'a branch and a worktree'], ['Drop the branch.', 'a branch'], ['rm -rf .worktrees/fix-x', 'a worktree'],
    ['git push origin :fix/x', 'a branch'], ['Run $merge-main', 'a branch and a worktree'], ['Dalı ve geçici klasörü sil.', 'a branch and a worktree']])
    assert.equal(relay(promes, rest), refusalOf(what), `refused: ${rest}`);
  // Review 1 (P3): normal task texts are no deletion request.
  for (const rest of ['Remove the branch tree badge.', 'Remove the Worktree chats switch from Settings.', 'Delete the screenshots of the branch.',
    'Remove temp files under the worktree.', 'Remove branch-specific config.', 'Remove the stale branch protection rule.', 'Did you delete the branch?',
    'The log shows `git branch -d fix/x` ran earlier.', 'Name the step "delete the branch and its worktree" in the list.', 'Keep the branch and its worktree.',
    'Never run $merge-main here.', 'Dalı silme.', 'Run the worktree check silently.', 'Read ~/.dsh/skills/merge-main/SKILL.md first.'])
    assert.equal(relay(promes, rest), undefined, `no request: ${rest}`);
  assert.equal(host.relayRefusal('Keep the branch and its worktree.', log, 0, now), undefined, 'the keep line alone');
  // Review 1 (P3): the approval names the deletion; each kind counts on its own.
  for (const [approval, rest] of [[names.passkey, 'Delete the branch and remove its worktree.'], [names.may, 'Delete the branch.'],
    [names.noun, 'Delete the branch and its worktree.'], [names.future, 'Delete the branch and remove its worktree.'], [names.kaldir, 'Remove the branch and its worktree.'],
    [names.keepBranch, 'Remove the worktree.'], [names.notBranch, 'git worktree remove .worktrees/x']])
    assert.equal(relay(approval, rest), undefined, `named: ${approval} + ${rest}`);
  for (const [approval, what] of [[names.keepBranch, 'a branch'], [names.notBranch, 'a branch'], [names.may, 'a worktree'], [names.neither, 'a branch and a worktree'], [names.neitherK, 'a branch and a worktree']])
    assert.equal(relay(approval, 'Delete the branch and remove its worktree.'), refusalOf(what), `not named (${what}): ${approval}`);
  assert.equal(relay(promes, '6. Keep the branch and its worktree. Their removal is not in this approval.'), undefined, 'keep the branch');
  assert.equal(relay(promes, '5. Do not delete the branch or the worktree (the approval does not name it).'), undefined, 'do not delete');
  assert.equal(relay(promes, 'Merge it. Don\'t remove the worktree.'), undefined, 'don\'t remove');
  assert.equal(relay(promes, 'Remove the test file from the branch.'), undefined, 'a file in the branch');
  assert.equal(relay(other, 'Then delete the branch.'), refusalOf('a branch'), '"silinsin" for other things in another clause');
  assert.equal(relay(promes, 'Do not delete the branch or remove its worktree.'), undefined, 'one negation for two verbs joined by "or"');
  assert.equal(relay(proso, 'Delete the 7 merged branches and their worktrees.'), undefined, 'the approval names the deletion');
  for (const [rest, what] of [['Then run git branch -d fix/x.', 'a branch'], ['Then run git branch -D fix/x.', 'a branch'], ['Run git worktree remove .worktrees/x at the end.', 'a worktree'],
    ['Run git push origin --delete fix/x.', 'a branch'], ['Remove the worktree folder.', 'a worktree']])
    assert.equal(relay(promes, rest), refusalOf(what), `refused: ${rest}`);
  assert.equal(host.relayRefusal('Merge the fix into main, then delete the branch.', log, 0, now), undefined, 'no relayed quote');
  assert.match(relay('Onaylıyorum: başka bir iş yapılsın (canlı değil).', 'Delete the branch.') ?? '', /is not in a message that the user typed in this chat/, 'the typed-quote check runs first');
  for (const rest of [`${'delete '.repeat(20000)}\n${' \t'.repeat(20000)}remove\n${'push '.repeat(20000)}`, 'a'.repeat(50000), `delete ${'a'.repeat(50000)}`,
    `${'Delete the branch'.repeat(3000)} ${' '.repeat(30000)}and`, `${'“'.repeat(20000)}x`, `rm -rf ${'.'.repeat(50000)}`, `git push ${'x '.repeat(20000)}`]) {
    const started = performance.now(); relay(promes, rest);
    assert.ok(performance.now() - started < 1000, `the check stays fast (${rest.slice(0, 12)}…)`);
  }
  // Review 1 (P4): a long run of letters after a relay header.
  { const started = performance.now(); host.relayRefusal(`Furkan's approval (exact text): "${promes}"\n${'a'.repeat(50000)}`, log, 0, now);
    assert.ok(performance.now() - started < 1000, 'a long run of letters stays fast'); }
});

for (const [name, state] of checks) console.log(`${name}: ${state}`);
assert.ok(checks.every(([, state]) => state === 'ok'), 'every item passes');
console.log('assistant-guards checks passed');
