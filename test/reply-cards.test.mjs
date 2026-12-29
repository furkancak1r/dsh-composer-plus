// Damon reply cards (assistantReplyCards; Furkan, 2026-11-25): each reply of the Damon chat shows as a card in the style
// of the Kararlar cards, the chat is hidden behind them (Sohbeti göster / Sohbeti gizle, kept in this browser), the
// message box stays.
// - replyCardsOf: one card per settled reply that dsh shows (a step with text and no tool call, or its turn's closing
//   answer) and per failed turn; not a reply that is only [quiet], not a quiet turn, not a withdrawn reply (rule 9: Turn
//   rollback's and dsh-rewind-plugin's spans) and not a fork's inherited one (rule 10).
// - replyParts: the bold first line is the title, "Senden:" the action line, `onay` blocks the approval sentences, the
//   option list at the end the option buttons, [!DETAILS] stays closed.
// - Read marks: at the first view every older reply is read; a click or a button marks a card read (each part of a split
//   reply on its own); the newest unread card is first; junk in storage reads as empty; another window's marks are merged.
// - ReplyCard: Onayla only on the card that holds the chat's newest approval offer, option buttons only on the card of
//   the choice offer, both through Option picks' store (one send per chat); an older card shows them as text.
// - The feature: its own switch (dock seat + overlay entry, removed when off), the chat toggle in the status panel.
// - Open (Furkan, 2026-12-23): the chat never shows before the cards; it shows when the Host's answer fails or stays out.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { body: { tag: 'body' }, querySelector: () => null, addEventListener() {}, removeEventListener() {}, getElementById: () => null };
const ANCHOR = '/** Feature switches, in Settings order.';
const src = read('client.js');
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__rc = { replyImageUrl, pathImagesOf, mdLabelsOf, failureTextOf, replyCardsOf, replyParts, readReplyMarks, markReplies, replyUnread, replyOrder, createReplyRead, replySig, replyChat, chatStateKey, ReplyCard, ReplyFeed, replySections, sideReadId, replyPage, REPLY_PAGE, REPLY_READ_KEY, REPLY_SHOWN_KEY, REPLY_CSS, TODOS_CSS, REPLY_MAX, HISTORY_PAGES, REPLY_WAIT_MS, createRollbackCheck, createAssistantStatus, ASSISTANT_ID_KEY };\n    ${ANCHOR}`));
const h = (t, p, ...c) => ({ t, p: p ?? {}, c });
// A small hook runtime (by call order) for ReplyFeed: state, refs and effects with deps (run after each draw).
let hooks = []; let hi = 0; let pending = [];
const changed = (a, b) => a === undefined || b === undefined || a.length !== b.length || a.some((x, i) => !Object.is(x, b[i]));
const React = { createElement: h, Fragment: 'F', useState: (v) => { const i = hi++; if (!(i in hooks)) hooks[i] = typeof v === 'function' ? v() : v; return [hooks[i], (x) => { hooks[i] = typeof x === 'function' ? x(hooks[i]) : x; }]; },
  useRef: (v) => { const i = hi++; return hooks[i] ??= { current: v }; }, useSyncExternalStore: (_s, get) => get(), useMemo: (f) => f(), useCallback: (f) => f,
  useLayoutEffect: (f, deps) => { const i = hi++; const old = hooks[i]; if (old === undefined || changed(old.deps, deps)) pending.push(() => { old?.off?.(); hooks[i] = { deps, off: f() }; }); } };
React.useEffect = React.useLayoutEffect;
mod.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (el, host, key) => ({ portal: el, host, key }) } : {}));
const { replyImageUrl, pathImagesOf, mdLabelsOf, failureTextOf, replyCardsOf, replyParts, readReplyMarks, markReplies, replyUnread, replyOrder, createReplyRead, replySig, chatStateKey, ReplyCard, ReplyFeed, replySections, sideReadId, replyPage, REPLY_PAGE, REPLY_READ_KEY, REPLY_SHOWN_KEY, REPLY_CSS, TODOS_CSS, REPLY_MAX, HISTORY_PAGES } = globalThis.__rc;
const find = (n, pred) => { if (n === null || typeof n !== 'object') return []; if (Array.isArray(n)) return n.flatMap((c) => find(c, pred)); return [...(pred(n) ? [n] : []), ...(n.c ?? []).flat(Infinity).flatMap((c) => find(c, pred))]; };
const text = (n) => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(text).join('') : n?.c ? text(n.c) : '');

// dsh's chat nodes (dsh-client-ui-chat 0.2.2: assistant-step { status, turn, step, blocks, finalNode: { seq, time } },
// turn-tail { turn, closing }, turn-error { seq, turn, time, message, code }).
const step = (turn, stepN, seq, blocks, status = 'settled') => ({ key: `s${seq}`, kind: 'assistant-step', data: { status, turn, step: stepN, blocks, time: seq * 1000, ...(status === 'running' ? {} : { finalNode: { seq, time: seq * 1000 } }) } });
const tail = (turn, closingSeq) => ({ key: `t${turn}`, kind: 'turn-tail', data: { turn, seq: closingSeq + 1, closing: { finalNode: { seq: closingSeq } } } });
const txt = (s) => ({ kind: 'text', text: s }); const tool = { kind: 'tool-call', callId: 'c', name: 'bash', argsRaw: '{}' };
const chatOf = (nodes) => ({ nodes: new Map(nodes.map((n) => [n.key, n])) });
{
  const chat = chatOf([
    step(1, 0, 10, [txt('Bakıyorum.'), tool]), // a step with a tool call that is not the closing answer: dsh folds it
    step(1, 1, 12, [txt('**Rapor hazır.** Ayrıntılar aşağıda.')]), tail(1, 12),
    step(2, 0, 20, [txt('[quiet]')]), tail(2, 20), // only [quiet]
    step(3, 0, 30, [txt(' [Quiet] ')]), step(3, 1, 31, [txt('[quiet]'), tool]), tail(3, 31), // a quiet turn
    step(4, 0, 40, [txt('Ara yanıt.')]), step(4, 1, 41, [tool]), step(4, 2, 42, [txt('Son yanıt.'), tool]), tail(4, 42), // a reply mid-turn, and a closing answer with a tool call
    step(5, 0, 50, [txt('Yazıyor…')], 'running'), // still streaming
    { key: 'e6', kind: 'turn-error', data: { seq: 60, time: 60000, turn: 6, step: 0, message: 'Provider rejected the request (HTTP 400)', code: 'X' } },
    step(7, 0, 70, [{ kind: 'reasoning', text: 'düşünce' }, txt('   ')]), tail(7, 70), // no text
  ]);
  const cards = replyCardsOf(chat);
  assert.deepEqual(cards.map((c) => [c.kind, c.seq]), [['reply', 12], ['reply', 40], ['reply', 42], ['error', 60]], 'the replies that dsh shows and the failed turn');
  assert.equal(cards[0].text, '**Rapor hazır.** Ayrıntılar aşağıda.'); assert.equal(cards[3].message, 'Provider rejected the request (HTTP 400)');
  assert.equal(replyCardsOf(chat), cards, 'one parse per snapshot');
  // Rule 9: a reply inside a withdrawn span (Turn rollback or dsh-rewind-plugin: both come in `withdrawn`) is left out.
  assert.deepEqual(replyCardsOf(chat, [[38, 45]]).map((c) => c.seq), [12, 60], 'a rollback withdrew turn 4');
  assert.deepEqual(replyCardsOf(chat, [[60, 61]]).map((c) => c.seq), [12, 40, 42], 'a withdrawn failed turn');
  // Rule 10: a fork's inherited events (below `inherited`) are the parent's.
  assert.deepEqual(replyCardsOf(chat, [], 41).map((c) => c.seq), [42, 60], 'a fork shows only its own replies');
  assert.deepEqual(replyCardsOf({ nodes: new Map() }), [], 'an empty chat'); assert.deepEqual(replyCardsOf(undefined), [], 'no chat');
  // Review 2: text that asks you for something next to a tool call (not the closing answer) is a card: dsh 0.2.2 shows it
  // in the chat (foldedReplies: all), and the chat is hidden. A plain "looking" line next to a tool call is not.
  const ask = chatOf([
    step(1, 0, 10, [txt('Bakıyorum.'), tool]),
    step(1, 1, 11, [txt("Dal hazır.\n\n```onay\nOnaylıyorum (canlı değil): dal main'e alınsın.\n```"), tool]),
    step(1, 2, 12, [txt('**Seçenekler:**\n1. Hemen\n2. Yarın'), tool]),
    step(1, 3, 13, [txt('Senden: portu aç.'), tool]),
    step(1, 4, 14, [txt('Bitti.')]), tail(1, 14),
  ]);
  assert.deepEqual(replyCardsOf(ask).map((c) => c.seq), [11, 12, 13, 14], 'an approval, options or a Senden line next to a tool call is a card');
  // 2026-11-27: in a turn that ends with only [quiet], a text next to a tool call after a result that Auto review denied is
  // a card (the denial line: the closing answer says nothing). The text of the denied call's own step comes before its
  // result (review 4), so it stays out like a "looking at it" or "I gave it to a subagent" line in a turn without a denial
  // (review 3). Spaces and a newline around [quiet] count as [quiet]. dsh's tool-call node: the result as `root` (kind
  // tool-result, seq, content) and the turn in its location. Both denial texts (fixtures/quiet-replies.json `hushed`).
  const result = (turn, seq, text) => ({ key: `r${seq}`, kind: 'tool-call', location: { kind: 'step', turn: { turn } }, data: { root: { kind: 'tool-result', seq, callId: 'c', content: [{ type: 'text', text }], isError: true } } });
  const [DENIED, DSH_DENIED] = JSON.parse(read('test/fixtures/quiet-replies.json')).hushed.denials;
  const hushed = chatOf([
    step(1, 0, 10, [txt('Kopyalıyorum, alt ajana verdim.'), tool]), result(1, 10.5, DENIED), step(1, 1, 11, [txt('Auto review denied bash: the reason is X.'), tool]), step(1, 2, 12, [txt(' [quiet]\n')]), tail(1, 12),
    step(2, 0, 20, [txt('[QUIET]'), tool]), result(2, 20.5, DENIED), step(2, 1, 21, [txt('\n[quiet] ')]), tail(2, 21), // a quiet turn with a tool call
    step(3, 0, 30, [txt('Bakıyorum.'), tool]), step(3, 1, 31, [txt('Bitti.')]), tail(3, 31), // a real closing answer: the looking line stays out
    step(4, 0, 40, [txt('Alt ajana verdim.'), tool]), result(4, 40.5, '{"ok":true}'), step(4, 1, 41, [txt('[quiet]')]), tail(4, 41), // no denial: no card
    step(5, 0, 50, [txt('Bakıyorum.'), tool]), result(5, 50.5, DSH_DENIED), step(5, 1, 51, [txt('Auto review chat_send çağrısını reddetti.'), tool]), step(5, 2, 52, [txt('[quiet]')]), tail(5, 52), // dsh's own text
  ]);
  assert.deepEqual(replyCardsOf(hushed).map((c) => c.seq), [11, 31, 51], 'the denial line after the denied result is a card; the denied call\'s own text, a quiet turn and looking lines are not');
  // A denial in another turn does not open a hushed turn without one.
  assert.deepEqual(replyCardsOf(chatOf([...hushed.nodes.values(), result(3, 30.5, DENIED)])).map((c) => c.seq), [11, 31, 51], 'a denial counts only in its own hushed turn');
  // A running turn (no tail yet) whose newest settled text is [quiet]: its real answer can still come, so no card yet.
  const running = chatOf([step(1, 0, 10, [txt('Checking.'), tool]), result(1, 10.5, DENIED), step(1, 1, 11, [txt('Denied: X.'), tool]), step(1, 2, 12, [txt('[quiet]'), tool])]);
  assert.deepEqual(replyCardsOf(running).map((c) => c.seq), [], 'a running turn: no card for its denial line yet');
  assert.deepEqual(replyCardsOf(chatOf([...running.nodes.values(), tail(1, 12)])).map((c) => c.seq), [11], 'after the turn ends with [quiet]: a card');
  // The shared table (Tether's botLines reads it too): each step is [text, result]; a result makes the text a tool-call step.
  const { hushed: table } = JSON.parse(read('test/fixtures/quiet-replies.json'));
  for (const [ti, t] of table.turns.entries()) {
    const nodes = []; let seq = (ti + 1) * 100;
    t.steps.forEach(([text, res], i) => {
      nodes.push(step(ti + 1, i, seq, [txt(text), ...(res === null ? [] : [tool])]));
      if (res !== null) nodes.push(result(ti + 1, seq + 0.5, typeof res === 'number' ? table.denials[res] : '{"ok":true}'));
      seq += 1;
    });
    nodes.push(tail(ti + 1, seq - 1));
    assert.deepEqual(replyCardsOf(chatOf(nodes)).map((c) => c.text), t.shown, `hushed table: ${JSON.stringify(t.steps)}`);
  }
  // 2026-11-27 (duplicate cards): a text that a stop or a DSH quit cut (dsh's node status `interrupted`) is no card; the
  // resumed turn's whole text is the one card (Tether's isCardLine has the same rule).
  const cut = chatOf([step(1, 0, 10, [txt('**prosogutma bitti.** Rap')], 'interrupted'), step(2, 0, 20, [txt('**prosogutma bitti.** Rapor hazır.')]), tail(2, 20)]);
  assert.deepEqual(replyCardsOf(cut).map((c) => c.seq), [20], 'a cut text is no card: one card for the resumed reply');
  // A result line (bold first line) next to a tool call in a hushed turn is a card; a running turn waits for its end.
  const mailed = chatOf([step(1, 0, 10, [txt('**Mail gönderildi.** Ali\'ye gitti.'), tool]), step(1, 1, 11, [txt('[quiet]'), tool])]);
  assert.deepEqual(replyCardsOf(mailed).map((c) => c.seq), [], 'a running turn: no card for its result line yet');
  assert.deepEqual(replyCardsOf(chatOf([...mailed.nodes.values(), step(1, 2, 12, [txt('[quiet]')]), tail(1, 12)])).map((c) => c.seq), [10], 'after the turn ends with [quiet]: the result line is a card');
  // Review 5: a Senden line with an image (it stays in the body, review 4) still asks you: a card next to a tool call.
  const askImg = chatOf([step(1, 0, 10, [txt('Senden: şu ekrana bak ![Ekran](</a/b.png>)'), tool]), step(1, 1, 12, [txt('Bitti.')]), tail(1, 12)]);
  assert.deepEqual(replyCardsOf(askImg).map((c) => c.seq), [10, 12], 'a Senden line with an image next to a tool call is a card');
}
// Error review of 2026-11-27 (09:51; also 2026-11-16 and 2026-11-23): one message [reasoning, text, text] with the same
// text twice showed the answer twice. The same text block right after itself (after trim) shows once; one with other text,
// or the same text after another text, stays. Tether's dropRepeatedText (Tests.swift testRepeatedTextBlockShowsOnce).
{
  const answer = `**Rapor hazır.** ${'Ayrıntı. '.repeat(200)}`;
  const twice = replyCardsOf(chatOf([step(1, 0, 10, [{ kind: 'reasoning', text: 'düşünce' }, txt(answer), txt(answer)]), tail(1, 10)]));
  assert.deepEqual(twice.map((c) => c.text), [answer.trim()], 'two identical text blocks: one card with the text once');
  // One table for the Mac's answerText, the Host's onceText (test/quiet-replies.test.mjs) and Tether's dropRepeatedText
  // (review 4: tether/AGENTS.md parity rule).
  for (const { blocks, kept } of JSON.parse(read('test/fixtures/repeated-text.json')).cases) {
    const want = kept.join('').trim();
    const cards = replyCardsOf(chatOf([step(1, 0, 10, blocks.map((b) => (b === 'think' ? { kind: 'reasoning', text: 'düşünce' } : txt(b)))), tail(1, 10)]));
    assert.deepEqual(cards.map((c) => c.text), /^\[quiet\]$/i.test(want) ? [] : [want], `repeated-text table: ${JSON.stringify(blocks)}`);
  }
}

// replyParts.
{
  const labels = { problem: 'Sorun', details: 'Ayrıntılar' };
  const p = replyParts([
    '**Deploy paketi hazır.** Testler geçti.',
    '',
    'Senden: test sunucusunda Gerekli Tarih alanını aç.',
    '',
    '> [!PROBLEM]',
    '> Gece denetimi bir kez zaman aşımına uğradı.',
    '',
    '> [!DETAILS] Test çıktısı',
    '> 412 test geçti.',
    '',
    '```onay',
    "Onaylıyorum (canlı değil): deploy paketi test dalı main'e alınsın.",
    '```',
    '',
    '**Seçenekler:**',
    '1. Hemen al (Önerilen)',
    '2. Yarın al',
  ].join('\n'), labels);
  assert.equal(p.title, 'Deploy paketi hazır.', 'the bold first line is the title');
  assert.equal(p.forYou, 'test sunucusunda Gerekli Tarih alanını aç.', 'the Senden line');
  assert.deepEqual(p.approvals, ["Onaylıyorum (canlı değil): deploy paketi test dalı main'e alınsın."], 'the onay block');
  assert.deepEqual(p.options.map((o) => [o.n, o.label, o.recommended]), [[1, 'Hemen al', true], [2, 'Yarın al', false]], 'the option list');
  assert.deepEqual(p.details, [{ summary: 'Test çıktısı', body: '412 test geçti.' }], '[!DETAILS] stays closed');
  assert.match(p.body, /^Testler geçti\./, 'the rest of the first line starts the body');
  assert.match(p.body, /> \*\*Sorun\*\*\n> Gece denetimi/, 'another callout keeps its label');
  for (const gone of ['```onay', 'Seçenekler', 'Hemen al', 'Senden:', '[!DETAILS]', '412 test']) assert.ok(!p.body.includes(gone), `not in the body: ${gone}`);
  assert.equal(replyParts('# Durum\nHer şey yolunda.').title, 'Durum', 'a heading is the title');
  assert.deepEqual([replyParts('Bitti. Rapor gönderildi.').title, replyParts('Bitti. Rapor gönderildi.').body], ['Bitti.', 'Rapor gönderildi.'], 'else the first sentence');
  assert.equal(replyParts('**For you:** open the port.').forYou, 'open the port.', 'the English mark, in bold');
  assert.equal(replyParts('```\nSenden: kod\n```').forYou, '', 'not inside a code block');
  assert.deepEqual(replyParts('Metin\n```onay\nAçık blok').approvals, [], 'an unclosed block is no approval');
  assert.match(replyParts('Metin\n```onay\nAçık blok').body, /Açık blok/, 'it stays text');
  assert.equal(replyParts('a'.repeat(300)).title.length, 160, 'a long line is cut');
  // A reply that starts with a list: no title from a list line, the list stays whole (review 6).
  assert.deepEqual([replyParts('1. Testleri çalıştır.\n2. Dalı birleştir.').title, replyParts('1. Testleri çalıştır.\n2. Dalı birleştir.').body], ['', '1. Testleri çalıştır.\n2. Dalı birleştir.'], 'a numbered list');
  assert.deepEqual([replyParts('- Testler geçti.\n- Derleme yeşil.').title, replyParts('- Testler geçti.\n- Derleme yeşil.').body], ['', '- Testler geçti.\n- Derleme yeşil.'], 'a bullet list');
}

// Read marks.
{
  assert.deepEqual(readReplyMarks(), {}, 'nothing saved');
  for (const junk of ['{', '[]', '42', '{"s":{"floor":"1"}}', '{"s":null}']) { mem.set(REPLY_READ_KEY, junk); assert.deepEqual(readReplyMarks(), {}, `junk: ${junk}`); }
  mem.set(REPLY_READ_KEY, '{"s":{"floor":5,"read":[7,"x",9]}}'); assert.deepEqual(readReplyMarks(), { s: { floor: 5, read: [7, 9] } }, 'only numbers');
  mem.delete(REPLY_READ_KEY);
  const c = (seq) => ({ seq, id: seq }); const cs = (...seqs) => seqs.map(c);
  const m = { floor: 10, read: [] };
  assert.equal(replyUnread(m, c(10)), false); assert.equal(replyUnread(m, c(12)), true); assert.equal(replyUnread(undefined, c(12)), false, 'before the first view: no card is new');
  assert.deepEqual(markReplies(m, [14], cs(12, 14, 16)), { floor: 10, read: [14] }, 'a card in the middle');
  assert.deepEqual(markReplies({ floor: 10, read: [14] }, [12], cs(12, 14, 16)), { floor: 14, read: [] }, 'the floor moves over the cards read in a row');
  const order = replyOrder(cs(8, 12, 14, 16), { floor: 10, read: [14] });
  assert.deepEqual(order.map((x) => x.seq), [16, 12, 14, 8], 'unread first (newest first), then the read ones');
  const store = createReplyRead(); let calls = 0; store.subscribe(() => { calls += 1; });
  store.start('s', 30); assert.deepEqual(store.of('s'), { floor: 30, read: [] }, 'the first view: every older reply is read');
  store.start('s', 99); assert.equal(store.of('s').floor, 30, 'only once');
  store.mark('s', [40], cs(40, 50)); assert.deepEqual(store.of('s'), { floor: 40, read: [] });
  store.mark('s', [40], cs(40, 50)); assert.equal(calls, 2, 'no write without a change');
  // Another window read 50 meanwhile: a write merges it.
  const other = JSON.parse(mem.get(REPLY_READ_KEY)); other.s = { floor: 50, read: [] }; mem.set(REPLY_READ_KEY, JSON.stringify(other));
  store.mark('s', [60], cs(40, 50, 60, 70)); assert.deepEqual(JSON.parse(mem.get(REPLY_READ_KEY)).s, { floor: 50, read: [60] }, 'merged with the other window');
  store.all('s', 70); assert.deepEqual(store.of('s'), { floor: 70, read: [] }, 'Tümünü okundu say');
  const blocked = globalThis.localStorage.setItem; globalThis.localStorage.setItem = () => { throw Error('quota'); };
  store.mark('t', [1], cs(1)); store.start('u', 5); globalThis.localStorage.setItem = blocked; // no throw
  assert.equal(store.of('u').floor, 5, 'storage blocked: this page only');
  // dsh's turn-tail node is the newest node at its turn's end seq + 0.1 (review 1): the floor is a whole seq, so a new
  // reply stays New after a reload (a fraction was dropped at the next load and made every card read).
  const chat = chatOf([step(1, 0, 42, [txt('Eski yanıt.')]), tail(1, 42)]); [...chat.nodes.values()][1].anchorSeq = 43.1;
  store.start('f', Number(chatStateKey(chat).split(':')[1])); assert.deepEqual(store.of('f'), { floor: 43, read: [] }, 'a whole floor');
  const reloaded = createReplyRead(); assert.equal(replyUnread(reloaded.of('f'), c(50)), true, 'a newer reply is still New after a reload');
  store.all('f', 60.1); assert.equal(createReplyRead().of('f').floor, 60, 'Tümünü okundu say: a whole floor too');
  // A streamed chunk is no new state for the cards (no draw at each frame); a settled step is.
  const live = (text, status) => chatOf([step(1, 0, 42, [txt(text)], status)]);
  assert.equal(replySig(live('Yazı', 'running')), replySig(live('Yazıyor, uzun', 'running')), 'a chunk: the same state');
  assert.notEqual(replySig(live('Yazı', 'running')), replySig(live('Yazı', 'settled')), 'it settles: a new state');
  // The store that the cards read: the first read has the chat, a chunk gives the same object (React draws nothing), a
  // settled step a new one. A chat that dsh closes gives null, and no chat store or a dsh error gives no store.
  const { replyChat } = globalThis.__rc; let now = live('Yazı', 'running'); let off = 0;
  const cardChat = replyChat('x', { chatOf: () => ({ getSnapshot: () => now, subscribe: () => () => { off++; } }) });
  const start = cardChat.getSnapshot(); assert.equal(start, now, 'the first read has the chat');
  now = live('Yazıyor, uzun', 'running'); assert.equal(cardChat.getSnapshot(), start, 'a chunk: the same object');
  now = live('Yazıyor, uzun', 'settled'); assert.equal(cardChat.getSnapshot(), now, 'it settles: the new chat'); assert.equal(cardChat.getSnapshot(), now, 'stable between two reads');
  now = undefined; assert.equal(cardChat.getSnapshot(), null, 'dsh closed the chat'); cardChat.subscribe(() => {})(); assert.equal(off, 1, 'the listener goes');
  assert.deepEqual([replyChat('x', undefined), replyChat('x', { chatOf: () => undefined }), replyChat('x', { chatOf: () => { throw Error('inactive session'); } })], [undefined, undefined, undefined], 'no store');
}

// ReplyCard: buttons only on the card of the offer, through picks.pick.
{
  const t = (k, v) => (v === undefined ? k : `${k}:${JSON.stringify(v)}`);
  const sentence = "Onaylıyorum (canlı değil): deploy paketi test dalı main'e alınsın.";
  const textOfReply = `**Hazır.**\n\n\`\`\`onay\n${sentence}\n\`\`\`\n\n**Seçenekler:**\n1. Hemen al (Önerilen)\n2. Yarın al`;
  const card = { kind: 'reply', seq: 42, turn: 4, time: Date.now(), text: textOfReply };
  const offerNow = { offer: { seq: 42, latest: 4, options: [{ n: 1, text: sentence, label: sentence, message: sentence, from: 42 }] }, state: { busy: false, error: null }, empty: true };
  const choiceNow = { offer: { seq: 42, latest: 4, options: [{ n: 1, label: 'Hemen al', text: 'Hemen al', recommended: true }, { n: 2, label: 'Yarın al', text: 'Yarın al', recommended: false }] }, state: { busy: false, error: null }, empty: true };
  const picked = []; const picks = { pick: (id, o, n) => { picked.push([id, o.seq, n]); return Promise.resolve(true); } };
  const reads = [];
  const draw = (props) => ReplyCard({ card, sessionId: 's', unread: true, newest: true, offerNow, choiceNow, picks, t, lang: 'tr', onRead: (seq) => reads.push(seq), ...props });
  const stacked = draw({ stacked: true });
  assert.equal(find(stacked, (n) => n.t === 'button').length, 0);
  assert.ok(!text(stacked).includes(sentence), 'the current approval belongs to the panel');
  // Excluded projects: what the panel leaves out (`replyOffer`, `replyChoice`) keeps its buttons on the reply. The other
  // sentence of the same reply is in the panel, so the reply does not show it.
  {
    const OUT = "Onaylıyorum (canlı değil): garden-ios dalı main'e alınsın.";
    const two = { ...card, text: `**Hazır.**\n\n\`\`\`onay\n${OUT}\n\`\`\`\n\n\`\`\`onay\n${sentence}\n\`\`\`\n\n**Seçenekler:**\n1. Hemen al (Önerilen)\n2. Yarın al` };
    const options = [OUT, sentence].map((s, i) => ({ n: i + 1, text: s, label: s, message: s, from: 42 }));
    const whole = { ...offerNow, offer: { ...offerNow.offer, options } }; const part = { ...whole, offer: { ...whole.offer, options: [options[0]] } };
    const from = picked.length; const mixed = draw({ card: two, stacked: true, offerNow: whole, replyOffer: part, replyChoice: choiceNow });
    const approve = find(mixed, (n) => n.t === 'button' && n.p['data-composer-plus-approve'] === 'reply');
    assert.deepEqual([approve.map((b) => b.p.title), text(mixed).includes(OUT), text(mixed).includes(sentence)], [[OUT], true, false], 'one Onayla: the excluded project');
    approve[0].p.onClick(); assert.deepEqual(picked.slice(from), [['s', 42, 1]], 'it sends the option of the whole offer');
    assert.equal(find(mixed, (n) => n.t === 'button' && n.p.className === 'cp-rc-opt').length, 2, 'the option buttons that the panel leaves out');
    picked.length = from; reads.length = 0;
  }
  let tr = draw();
  assert.equal(tr.t, 'article'); assert.equal(tr.p['data-unread'], ''); assert.equal(tr.p['data-newest'], ''); assert.equal(tr.p.tabIndex, 0, 'a card takes the focus');
  assert.equal(text(find(tr, (n) => n.p.className === 'cp-rc-new')[0]), 'replies.new', 'the New label');
  const top = find(tr, (n) => n.p.className === 'cp-rc-top')[0];
  assert.equal(top.p['data-text-interaction-exclude'], '', 'Quote in reply leaves out the New label and the time');
  const excluded = find(tr, (n) => n.p['data-text-interaction-exclude'] !== undefined);
  assert.deepEqual(excluded.map((n) => n.p.className), ['cp-rc-top', 'cp-rc-tag'], 'and nothing else except the recommended tag on the active option button');
  assert.equal(text(excluded[1]), 'optionPicks.recommended', 'the tag is the existing Recommended label');
  assert.equal(text(find(tr, (n) => n.t === 'h3')[0]), 'Hazır.', 'the title');
  const ok = find(tr, (n) => n.t === 'button' && n.p['data-composer-plus-approve'] === 'reply');
  assert.equal(ok.length, 1, 'Onayla on the card that holds the block'); assert.equal(text(ok[0]), 'approve.button');
  ok[0].p.onClick(); assert.deepEqual(picked, [['s', 42, 1]], 'the same send path as the panel (picks.pick)'); assert.deepEqual(reads, [42], 'a button marks it read');
  const opts = find(tr, (n) => n.t === 'button' && n.p.className === 'cp-rc-opt');
  assert.deepEqual(opts.map((b) => b.p['data-option']), ['1', '2'], 'the option buttons'); assert.equal(opts[0].p['data-recommended'], '', 'the recommended one');
  opts[1].p.onClick(); assert.deepEqual(picked.at(-1), ['s', 42, 2], 'an option goes through picks.pick');
  const self = { contains: (n) => n === 'in-card' };
  globalThis.getSelection = () => ({ isCollapsed: false, anchorNode: 'in-card' });
  const before = reads.length; tr.p.onClick({ currentTarget: self }); assert.equal(reads.length, before, 'a drag that selected text of the card does not read it');
  globalThis.getSelection = () => ({ isCollapsed: false, anchorNode: 'elsewhere' });
  tr.p.onClick({ currentTarget: self }); assert.deepEqual(reads.at(-1), 42, 'a selection outside the card: the click reads it');
  reads.pop(); globalThis.getSelection = () => ({ isCollapsed: true, anchorNode: 'in-card' });
  tr.p.onClick({ currentTarget: self }); assert.deepEqual(reads.at(-1), 42, 'a click on the card marks it read'); delete globalThis.getSelection;
  const n = reads.length; tr.p.onKeyDown({ key: 'Enter', target: 'self', currentTarget: 'self' }); assert.equal(reads.length, n + 1, 'Enter on the card too');
  // An older card (another seq), a draft in the composer, a busy send: no buttons, the sentences and options as text.
  for (const props of [{ card: { ...card, seq: 30 } }, { offerNow: { ...offerNow, empty: false }, choiceNow: { ...choiceNow, empty: false } }]) {
    tr = draw(props);
    assert.equal(find(tr, (n) => n.t === 'button').length, 0, 'no buttons');
    assert.ok(text(tr).includes(sentence) && text(tr).includes('1. Hemen al'), 'the sentence and the options as text');
  }
  tr = draw({ offerNow: { ...offerNow, state: { busy: true, error: null } } });
  assert.equal(find(tr, (n) => n.p['data-composer-plus-approve'] === 'reply')[0].p.disabled, true, 'busy: Onayla is off');
  tr = draw({ offerNow: { ...offerNow, state: { busy: false, error: 'boom' } } });
  assert.equal(text(find(tr, (n) => n.p.role === 'alert')[0]), 'approve.failed:{"error":"boom"}', 'a failed send says why');
  tr = ReplyCard({ card: { kind: 'error', seq: 60, time: 60000, message: 'HTTP 400' }, sessionId: 's', t, lang: 'tr', picks });
  assert.equal(tr.p['data-kind'], 'error'); assert.equal(text(find(tr, (n) => n.t === 'h3')[0]), 'replies.failed', 'a failed turn');
  // Review 8: a known failure code shows dsh's own text in the UI language (its `chat` dictionary), as dsh's chat does;
  // the node's English message or bare code only when this dsh has no text for it.
  const failure = (code) => ({ INTERRUPTED: 'DSH süreci bu tur bitmeden kapandı.' })[code] ?? '';
  const errBody = (c) => text(find(ReplyCard({ card: { kind: 'error', seq: 61, time: 61000, ...c }, sessionId: 's', t, lang: 'tr', picks, failure }), (n) => n.p?.className === 'cp-rc-body')[0]);
  assert.equal(errBody({ code: 'INTERRUPTED', message: 'The DSH process exited before this turn finished.' }), 'DSH süreci bu tur bitmeden kapandı.', 'a known code: dsh\'s text');
  assert.equal(errBody({ code: 'QUOTA', message: '' }), 'QUOTA', 'no text in this dsh: the code');
  assert.equal(errBody({ code: 'X', message: 'HTTP 400' }), 'HTTP 400', 'an unknown code: the message');
  const known = replyCardsOf(chatOf([{ key: 'e', kind: 'turn-error', data: { seq: 5, time: 5000, turn: 1, message: '', code: 'QUOTA' } }]));
  assert.deepEqual([known[0].message, known[0].code], ['', 'QUOTA'], 'the card keeps the code');
  // The real lookup: dsh's `chat` dictionary through bind; a key that comes back (no text in this dsh, as INTERRUPTED on
  // 0.2.0) is no text; an unknown or inherited name is not looked up; a throwing bind is no text.
  const dict = { 'message.failure.interrupted': 'DSH süreci kapandı.' }; const asked = [];
  const locale = { bind: (ns) => (key) => { asked.push(`${ns}/${key}`); return dict[key] ?? key; } };
  assert.equal(failureTextOf(locale, 'INTERRUPTED'), 'DSH süreci kapandı.', 'dsh\'s text'); assert.deepEqual(asked, ['chat/message.failure.interrupted'], 'in the chat namespace');
  assert.equal(failureTextOf(locale, 'ACCOUNT_QUOTA'), '', 'the key came back: no text');
  for (const code of ['X', 'constructor', 'toString', undefined]) assert.equal(failureTextOf(locale, code), '', `not looked up: ${code}`);
  assert.equal(asked.length, 2, 'only the known codes are looked up');
  assert.equal(failureTextOf({ bind: () => { throw Error('boom'); } }, 'AUTH'), '', 'a throwing bind'); assert.equal(failureTextOf(undefined, 'AUTH'), '', 'no locale');
  assert.equal(ReplyCard({ card, sessionId: 's', t, lang: 'tr', picks, focusable: false }).p.tabIndex, undefined, 'on the canvas its frame takes the focus');
}

// One card per topic (Furkan, 2026-11-26: "birbirinden bağımsız konuları ayrı kartlar olarak göster"): a `---` line splits a
// reply; not inside a code block or an `onay` block; a reply without one is one card (test/fixtures/reply-sections.json is
// also Tether's table).
{
  for (const c of JSON.parse(read('test/fixtures/reply-sections.json')).cases) assert.deepEqual(replySections(c.text), c.parts, `sections: ${c.name}`);
  const two = "**Kur kolonu aynı.** Dosyalar hazır.\n\nSenden: 4 raporu güncelle.\n\n---\n\n**Yerel model kapalı kaldı.** Şu an açık.\n\n```onay\nOnaylıyorum (canlı değil): test yeniden başlasın.\n---\n```\n\n**Seçenekler:**\n1. Hemen\n2. Yarın";
  const cards = replyCardsOf(chatOf([step(1, 0, 10, [txt('Tek konu.')]), tail(1, 10), step(2, 0, 20, [txt(two)]), tail(2, 20)]));
  assert.deepEqual(cards.map((c) => [c.key, c.seq, c.last]), [['10:0', 10, true], ['20:0', 20, false], ['20:1', 20, true]], 'two topics: two cards of one reply, in order');
  assert.deepEqual(cards.slice(1).map((c) => [replyParts(c.text).title, replyParts(c.text).forYou]), [['Kur kolonu aynı.', '4 raporu güncelle.'], ['Yerel model kapalı kaldı.', '']], 'each card has its own title and Senden line');
  assert.equal(cards[1].time, cards[2].time, 'the same time');
  assert.deepEqual(replyParts(cards[2].text).approvals, ['Onaylıyorum (canlı değil): test yeniden başlasın.\n---'], 'the onay block stays whole in its part');
  // The option buttons only on the last part; the Approve button on the part that holds the block.
  const t = (k) => k; const picks = { pick: () => Promise.resolve(true) };
  const choiceNow = { offer: { seq: 20, latest: 2, options: [{ n: 1, label: 'Hemen', text: 'Hemen', recommended: false }, { n: 2, label: 'Yarın', text: 'Yarın', recommended: false }] }, state: { busy: false, error: null }, empty: true };
  const sentence = 'Onaylıyorum (canlı değil): test yeniden başlasın.\n---';
  const offerNow = { offer: { seq: 20, latest: 2, options: [{ n: 1, text: sentence, label: sentence, message: sentence, from: 20 }] }, state: { busy: false, error: null }, empty: true };
  const btns = (card) => find(ReplyCard({ card, sessionId: 's', offerNow, choiceNow, picks, t, lang: 'tr' }), (n) => n.t === 'button').map((b) => b.p.className + (b.p['data-composer-plus-approve'] ?? ''));
  assert.deepEqual(btns(cards[1]), [], 'the first topic: no buttons');
  assert.deepEqual(btns(cards[2]), ['cp-rc-btnreply', 'cp-rc-opt', 'cp-rc-opt'], 'the last topic: Onayla and the options');
  const failed = { ...offerNow, state: { busy: false, error: 'boom' } };
  const alerts = (card) => find(ReplyCard({ card, sessionId: 's', offerNow: failed, picks, t, lang: 'tr' }), (n) => n.p?.role === 'alert').length;
  assert.deepEqual([alerts(cards[1]), alerts(cards[2])], [0, 1], 'a failed send: the error only on the part with the button (review 4)');
  const one = replyCardsOf(chatOf([step(1, 0, 30, [txt('**Tek.** Metin.\n\n```\n---\n```')]), tail(1, 30)]));
  assert.deepEqual(one.map((c) => c.key), ['30:0'], '--- in a code block: one card');
  // One read mark per topic (Furkan, 2026-11-26: "ayrı konuları ayrı yazsan da hepsine tek okundu geliyor ama farklı
  // okundular gelmesi lazım"): each part of a split reply has its own read id; a reply without `---` keeps its seq, so the
  // marks saved before stay valid.
  assert.deepEqual(cards.map((c) => c.id), [10, '20:0', '20:1'], 'read ids: the seq for one topic, "seq:i" for each part');
  assert.deepEqual(one.map((c) => c.id), [30], 'a `---` in a code block: still the seq');
  const reads = []; const card1 = ReplyCard({ card: cards[1], sessionId: 's', t, lang: 'tr', picks, onRead: (id) => reads.push(id) });
  card1.p.onClick({ currentTarget: { contains: () => false } }); card1.p.onKeyDown({ key: 'Enter', target: 1, currentTarget: 1 });
  assert.deepEqual(reads, ['20:0', '20:0'], 'a click and Enter read the part, not the reply');
  const mk = { floor: 5, read: [] };
  const first = markReplies(mk, ['20:0'], cards);
  assert.deepEqual(first, { floor: 5, read: ['20:0'] }, 'reply 10 is unread: the floor stays');
  assert.deepEqual(cards.map((c) => replyUnread(first, c)), [true, false, true], 'only the read part: the other part stays New');
  assert.deepEqual(markReplies(first, [10], cards), { floor: 10, read: ['20:0'] }, 'the floor stops before a reply with an unread part');
  assert.deepEqual(markReplies({ floor: 10, read: ['20:0'] }, ['20:1'], cards), { floor: 20, read: [] }, 'all parts read: the floor moves over the reply and drops its ids');
  assert.deepEqual(cards.map((c) => replyUnread({ floor: 5, read: [20] }, c)), [true, false, false], 'an older whole-reply mark (its seq) reads every part');
  assert.deepEqual(markReplies({ floor: 10, read: [] }, [20], cards).floor, 20, 'a whole-reply mark moves the floor too');
  assert.deepEqual(replyOrder(cards, { floor: 5, read: ['20:1'] }).map((c) => c.key), ['20:0', '10:0', '20:1'], 'the canvas: the unread part first');
  // The canvas side panel reads only the card that it opens (review 2).
  assert.deepEqual(['reply|20:1', 'reply|10:0', 'reply|99:0', 'senden|20:1', undefined, null].map((k) => sideReadId(cards, k)), ['20:1', 10, undefined, undefined, undefined, undefined], 'the side panel: the read id of the opened card only');
  assert.match(src, /const onSelCard = \(key\) => \{ setSel\(key\); const id = sideReadId\(replies, key\); if \(id !== undefined\) replyCards\.read\(\[id\]\); \};/, 'the canvas uses it');
  // Saved and read again (a reload): the part mark stays; junk ids are dropped.
  mem.set(REPLY_READ_KEY, JSON.stringify({ s: { floor: 10, read: ['20:0', '20:x', 'x:1', ':1', '20:0:1', 12, '12'] } }));
  assert.deepEqual(readReplyMarks().s.read, ['20:0', 12], 'only seqs and "seq:i" ids');
  mem.delete(REPLY_READ_KEY);
  const ps = createReplyRead(); ps.start('p', 5);
  ps.mark('p', ['20:0'], cards); ps.mark('p', [10], cards);
  assert.deepEqual(JSON.parse(mem.get(REPLY_READ_KEY)).p, { floor: 10, read: ['20:0'] }, 'saved: the floor before the split reply, its read part');
  const back = createReplyRead().of('p');
  assert.deepEqual(cards.map((c) => replyUnread(back, c)), [false, false, true], 'after a reload: only the other part is New');
  // Another window read the other part: the write merges the part ids.
  const win = JSON.parse(mem.get(REPLY_READ_KEY)); win.p.read.push('30:0'); mem.set(REPLY_READ_KEY, JSON.stringify(win));
  ps.mark('p', ['20:1'], cards); assert.deepEqual(JSON.parse(mem.get(REPLY_READ_KEY)).p, { floor: 20, read: ['30:0'] }, 'merged with the other window, sorted by seq');
  mem.delete(REPLY_READ_KEY);
  // The prompt asks for it.
  assert.match(read('index.js'), /- One reply card holds one topic: the reply cards show each part of a reply between lines of only \\`---\\` as its own card\. When a reply must also report an independent topic, put a line \\`---\\` before it and start that part with its own bold line[^\n]*Do not add a side topic that needs nothing from the user\./, 'the reply-form rule in the assistant prompt');
  const prompt = read('index.js').match(/^export const ASSISTANT_SECTION = `[\s\S]*?^`;/m)?.[0] ?? '';
  assert.match(prompt, /^- When a card has three or more facts or a comparison, show them as one small Markdown table instead of sentences: leave the header empty for facts and right-align numbers with \\`---:\\`\. For steps, use a task list \(\\`- \[x\]\\` done, \\`- \[ \]\\` not done\)\. Each card holds at most one table\.$/m, 'one prompt line asks for one small table for facts or comparisons and a task list for steps');
  assert.equal(prompt.match(/Markdown table/g)?.length, 1, 'one table instruction in the assistant prompt');
}

// Reply parts (A2UI idea: structured parts drawn with the app's own components). replyParts gives ordered blocks;
// callouts keep their label for the box, body keeps its earlier text for other readers, and no marker shows in a box.
{
  const labels = { result: 'Sonuç', problem: 'Sorun', important: 'Önemli', note: 'Not', tip: 'Tavsiye' };
  const p = replyParts(['**Başlık.** Giriş.', '', '> [!RESULT]', '> **412 kalem** tarandı.', '', 'Metin.', '', '> [!NOTE]', '> Fiyatlar dünden.', '', '> [!TIP]', '> Kısa kontrol.', '', '> [!WARNING]', '> Son gün.', '', '> [!CAUTION]', '> Dikkatli ol.', '', '> [!PROBLEM]', '> Ege kritik.', '', '> [!DETAILS] Ek', '> 412 kalem.', '', '- [x] Bitti', '- [ ] Kaldı'].join('\n'), labels);
  assert.deepEqual(p.blocks, [
    { type: 'text', text: 'Giriş.' },
    { type: 'callout', kind: 'result', text: '**412 kalem** tarandı.' },
    { type: 'text', text: 'Metin.' },
    { type: 'callout', kind: 'note', text: 'Fiyatlar dünden.' },
    { type: 'callout', kind: 'tip', text: 'Kısa kontrol.' },
    { type: 'callout', kind: 'important', text: 'Son gün.' },
    { type: 'callout', kind: 'important', text: 'Dikkatli ol.' },
    { type: 'callout', kind: 'problem', text: 'Ege kritik.' },
    { type: 'text', text: '- [x] Bitti\n- [ ] Kaldı' },
  ], 'blocks are in reply order: text, each callout, the text between them and the task list');
  assert.match(p.body, /> \*\*Sonuç\*\*\n> \*\*412 kalem\*\* tarandı\./, 'the body keeps the labeled quote form');
  assert.match(p.body, /> \[!NOTE\]\n> Fiyatlar dünden\./, 'the body keeps an alert that another reader can show');
  for (const block of p.blocks.filter((b) => b.type === 'callout')) for (const marker of ['[!RESULT]', '[!NOTE]', '[!TIP]', '[!WARNING]', '[!CAUTION]', '[!PROBLEM]']) assert.ok(!block.text.includes(marker), `no marker in the ${block.kind} box`);
  assert.deepEqual(p.details, [{ summary: 'Ek', body: '412 kalem.' }], 'DETAILS stays a closed section');
  assert.deepEqual(replyParts('- Giriş\n\n> [!NOTEBOOK]\n> Bu alıntı.').blocks, [{ type: 'text', text: '- Giriş\n\n> [!NOTEBOOK]\n> Bu alıntı.' }], 'an unknown alert name is plain text');
  assert.equal(replyParts('- Giriş\n\n> [!NOTE]\n> Not.').blocks[1].kind, 'note', 'an alert after text');
  assert.deepEqual(replyParts('- Giriş\n\n```\n> [!NOTE]\n> kod\n```').blocks.map((b) => b.type), ['text'], 'a marker in a code fence stays code');
  assert.equal(replyParts('- Giriş\n\n> [!NOTE]\n> Not.').body, '- Giriş\n\n> [!NOTE]\n> Not.', 'the body keeps the raw alert text');
  assert.equal(replyParts('Metin.\n\n> [!CAUTION]\n> Dikkat.').blocks.find((b) => b.type === 'callout').kind, 'important', 'Caution uses the Important color and label');
  // ReplyCard draws each block with the app's Markdown component. Text blocks are .cp-rc-body, callouts are a labeled box.
  const t = (k) => ({ 'callouts.result': 'Sonuç', 'callouts.problem': 'Sorun', 'callouts.important': 'Önemli', 'notes.field': 'Not', 'advisor.card.title': 'Tavsiye', 'optionPicks.recommended': 'Önerilen' }[k] ?? k);
  const card = { kind: 'reply', key: '42:0', seq: 42, time: 42000, text: '**Başlık.**\n\n> [!NOTE]\n> Fiyatlar dünden.\n\n> [!WARNING]\n> Son gün.\n\nAra metin.\n\n**Seçenekler:**\n1. Hemen (Önerilen)\n2. Yarın' };
  const tr = ReplyCard({ card, sessionId: 's', t, lang: 'tr' });
  const children = tr.c.flat(Infinity).filter((n) => n && typeof n === 'object');
  const box = children.filter((n) => n.p?.className === 'cp-rc-co');
  assert.deepEqual(box.map((n) => n.p['data-kind']), ['note', 'important'], 'two callout boxes in order');
  assert.deepEqual(box.map((n) => text(n.c.find((c) => c?.p?.className === 'cp-rc-co-label'))), ['Not', 'Önemli'], 'the visible labels come from the language pack');
  assert.ok(box.every((n) => text(n).includes('![') === false && !text(n).includes('[!')), 'no alert marker shows in a box');
  assert.match(text(tr), /Fiyatlar dünden\./, 'the callout text shows');
  assert.match(text(tr), /Ara metin\./, 'the text between boxes shows');
  assert.equal(children.filter((n) => n.p?.className === 'cp-rc-body').length, 1, 'one text block around the boxes');
  const label = box[0].c.find((c) => c?.p?.className === 'cp-rc-co-label');
  assert.equal(label.p['data-text-interaction-exclude'], '', 'a box label is chrome: Quote in reply leaves it out');
  const li = find(tr, (n) => n.t === 'li' && n.p?.className === 'cp-rc-opt-text');
  assert.equal(li.length, 2, 'the older card shows the options as an ordered list');
  assert.equal(text(li[0]), '1. HemenÖnerilen', 'the recommended text option carries the visible tag');
  assert.equal(text(li[1]), '2. Yarın', 'only the recommended one is tagged');
  assert.equal(li[0].p['data-recommended'], '', 'and is marked for styling');
  const tag = li[0].c.find((c) => c?.p?.className === 'cp-rc-tag');
  assert.equal(tag.p['data-text-interaction-exclude'], '', 'the recommended tag in the text list is chrome, not copied text');
  // P2 fix from the one review round: near zoom hides the body of a callout as it hides the body and details text,
  // keeping the box and its label. The option button's recommended tag is chrome too.
  assert.match(TODOS_CSS, /\.cp-cv-world\[data-zoom="near"\] :is\(\.cp-cs-main>\.cp-st-sub~\.cp-st-sub,\.cp-rc-body,\.cp-rc-co>:not\(\.cp-rc-co-label\),\.cp-rc-details\)\{display:none\}/, 'near zoom hides the callout body, not its label');
  assert.match(TODOS_CSS, /\.cp-cv-world\[data-zoom="near"\] \.cp-rc:has\(\.cp-rc-co\)\{gap:4px\}/, 'the box spacing is tighter when only labels show');
  const buttonCard = ReplyCard({ card, sessionId: 's', choiceNow: { offer: { seq: 42, latest: 1, options: [{ n: 1, label: 'Hemen', text: 'Hemen', recommended: true }, { n: 2, label: 'Yarın', text: 'Yarın', recommended: false }] }, state: { busy: false, error: null }, empty: true }, picks: { pick: () => Promise.resolve(true) }, t, lang: 'tr' });
  const buttonTags = find(buttonCard, (n) => n.p?.className === 'cp-rc-tag');
  assert.deepEqual(buttonTags.map((n) => [text(n), n.p['data-text-interaction-exclude']]), [['Önerilen', '']], 'an active option button shows its recommended tag and marks it as chrome');
  const err = ReplyCard({ card: { kind: 'error', seq: 60, time: 60000, message: 'HTTP 400' }, sessionId: 's', t, lang: 'tr' });
  assert.equal(text(find(err, (n) => n.p?.className === 'cp-rc-body')[0]), 'HTTP 400', 'a failed turn still shows its message');
  assert.equal(REPLY_CSS.includes('.cp-rc-co[data-kind="note"]'), true, 'a note box has a rule');
  assert.match(REPLY_CSS, /\.cp-rc \[class\*="tableScroll"\]:has\(>table>thead>tr>th:empty\)/, 'the empty-header table rule is scoped to a card');
  for (const m of REPLY_CSS.matchAll(/([^{}]+)\{/g)) if (m[1].includes(':has(')) assert.ok(m[1].split(',').every((s) => s.trim().includes('.cp-rc')), `a :has() selector is scoped under .cp-rc: ${m[1]}`);
  for (const m of TODOS_CSS.matchAll(/([^{}]+)\{/g)) if (m[1].includes(':has(') && m[1].includes('.cp-rc')) assert.ok(m[1].split(',').every((s) => s.trim().includes('.cp-rc')), `a reply :has() selector on the canvas is scoped under .cp-rc: ${m[1]}`);
  const motion = read('src/client/15-motion.js');
  assert.match(motion, /prefers-reduced-motion:no-preference\)\{[\s\S]*\[data-composer-plus-reply-feed\] article\.cp-rc\[data-reply-enter\]\{animation:cp-motion-reply-in \.2s ease-out\}/, 'the entrance animation is inside the motion gate and uses .2s');
  assert.doesNotMatch(motion, /data-newest/, 'the entrance animation does not select data-newest');
}

// The chat's feed (Furkan, 2026-11-26: "yeni gelen kart en altta gözüksün"): time order, the oldest on top, the newest
// at the bottom; the newest REPLY_MAX cards; the shadow on the newest unread card. The canvas island keeps replyOrder.
{
  const t = (k, v) => (v === undefined ? k : `${k}:${JSON.stringify(v)}`);
  const store = (v) => ({ subscribe: () => () => {}, getSnapshot: () => v });
  const many = Array.from({ length: REPLY_MAX + 3 }, (_, i) => step(i + 1, 0, (i + 1) * 10, [txt(`Yanıt ${i + 1}.`)]));
  const chat = chatOf(many);
  const replies = { chatOf: () => ({ subscribe: () => () => {}, getSnapshot: () => chat }), rollback: { subscribe: () => () => {}, of: () => undefined },
    check: { ask() {}, subscribe: () => () => {}, ready: () => true, failures: () => 0 }, read: { subscribe: () => () => {}, of: () => ({ floor: 395, read: [410, 430] }), start() {}, mark() {}, all() {} } };
  const host = { querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600, bottom: 600 }), setAttribute() {}, removeAttribute() {} };
  // useReplyCards' failed reads before this view, `answered` and `late`, then the feed's box and its Load earlier floor (the
  // order of the useState calls): floor 0 is the feed after every Load earlier click (test the first page in the Load
  // earlier block below).
  hooks = []; hi = 0;
  const states = [0, true, false, { left: 0, top: 0, width: 800, height: 500 }, 0];
  const React0 = React.useState; React.useState = (v) => [states.length > 0 ? states.shift() : typeof v === 'function' ? v() : v, () => {}];
  const tree = ReplyFeed({ sessionId: 's', host, replies, shown: store(false), statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() }, offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t });
  React.useState = React0;
  const arts = find(tree, (n) => n.t === ReplyCard);
  const seqs = arts.map((n) => n.p.card.seq);
  assert.deepEqual(seqs, many.slice(-REPLY_MAX).map((n) => n.data.finalNode.seq), 'the newest REPLY_MAX cards, oldest on top, newest at the bottom');
  assert.deepEqual(arts.filter((n) => n.p.newest).map((n) => n.p.card.seq), [420], 'the shadow on the newest unread card');
  assert.deepEqual(arts.filter((n) => n.p.unread).map((n) => n.p.card.seq), [400, 420], 'unread marks stay');
  // A split reply at the limit shows whole: the limit counts replies (seqs), not cards.
  {
    const split = chatOf([...many.slice(-REPLY_MAX), step(99, 0, 990, [txt('Bir.\n---\nİki.')])]);
    hooks = []; hi = 0; const st = [0, true, false, { left: 0, top: 0, width: 800, height: 500 }, 0]; const R0 = React.useState;
    React.useState = (v) => [st.length > 0 ? st.shift() : typeof v === 'function' ? v() : v, () => {}];
    const r2 = { ...replies, chatOf: () => ({ subscribe: () => () => {}, getSnapshot: () => split }) };
    const t2 = ReplyFeed({ sessionId: 's', host, replies: r2, shown: store(false), statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() }, offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t });
    React.useState = R0;
    const a2 = find(t2, (n) => n.t === ReplyCard).map((n) => n.p.card.key);
    assert.equal(a2.length, REPLY_MAX + 1, 'the newest 40 replies with both parts of the split one'); assert.deepEqual(a2.slice(-2), ['990:0', '990:1']);
    assert.equal(text(find(t2, (n) => n.p?.className === 'cp-rf-note')[0]), `replies.more:${JSON.stringify({ count: 1 })}`, 'the hidden replies (41 replies, the newest 40 show)');
    assert.equal(find(t2, (n) => n.p?.['data-reply-unread'] !== undefined)[0].p['data-reply-unread'], String(find(t2, (n) => n.t === ReplyCard && n.p.unread).length), 'the unread count: the shown cards');
  }
  const note = find(tree, (n) => n.p?.className === 'cp-rf-note');
  assert.equal(text(note[0]), `replies.more:${JSON.stringify({ count: 3 })}`, 'the note of the older replies is above the cards');
  const inner = find(tree, (n) => n.p?.className === 'cp-rf-in')[0];
  assert.ok(inner.c.flat(Infinity).indexOf(note[0]) < inner.c.flat(Infinity).indexOf(arts[0]), 'the note comes first');
  // A structure check only (the mock React runs no effects); test/browser-reply-order.mjs measures the scroll.
  assert.match(src, /follow\.current = true; f\.scrollTop = f\.scrollHeight; \}, \[box === null, newestKey\]\)/, 'structure: the scroll effect runs when the feed opens and when a new card comes');
  hooks = []; hi = 0; pending = []; // the mock runs no effects
}

// The pointer (Furkan, 2026-11-26): text in a card has the text cursor and can be selected; only controls have the hand.
{
  assert.match(REPLY_CSS, /\.cp-rc\{[^}]*cursor:default\}/, 'the card frame: the arrow');
  assert.doesNotMatch(REPLY_CSS.replace(/\.cp-cv-isl \.cp-rc\{cursor:pointer\}/, ''), /\.cp-rc\{[^}]*cursor:pointer/, 'no hand on the whole card (only on a canvas island, where a click opens it)');
  assert.match(REPLY_CSS, /:is\(\[data-composer-plus-reply-feed\],\.cp-cv-side\) \.cp-rc\{-webkit-user-select:text;user-select:text\}/, 'text can be selected in the feed and the side panel');
  assert.match(REPLY_CSS, /:is\(\[data-composer-plus-reply-feed\],\.cp-cv-side\) \.cp-rc :is\(h3,\.cp-rc-top,\.cp-rc-for,\.cp-rc-body,\.cp-rc-ok>p,ol\.cp-rc-opts,\.cp-rc-details>div\)\{cursor:text\}/, 'the text cursor over text');
  assert.match(REPLY_CSS, /\.cp-rc :is\(button,a\[href\],summary\)\{cursor:pointer\}/, 'the hand over buttons, links and the summary');
}

// dsh's Session panel (Furkan, 2026-12-14: "Alt ajanlar" showed nothing with the cards): the cards hide the scroll body but not
// the panel in it, and the feed keeps room under the stack and under dsh's docked panel. Real dsh: browser-card-stack.mjs 1b.
{
  assert.match(REPLY_CSS, /\[data-composer-plus-replies="hidden"\] \[data-conversation-scroll\]>:not\(\[data-composer-seat\]\)\{visibility:hidden\}/, 'the cards hide the chat');
  assert.match(REPLY_CSS, /\[data-composer-plus-replies="hidden"\] \[data-conversation-scroll\] \[data-session-panel\]\{visibility:visible\}/, 'but not dsh\'s Session panel');
  assert.match(REPLY_CSS, /\[data-composer-plus-status-seat="open"\]>\[data-composer-plus-reply-feed\]\{padding-right:348px\}\[data-composer-plus-status-seat="dsh"\]>\[data-composer-plus-reply-feed\]\{padding-right:376px\}/, 'the feed keeps room under the stack and dsh\'s docked panel');
}

// The chat toggle in the status panel header (Furkan, 2026-11-26: "sohbeti göster butonunu da simgeye dönüştür"; since
// 2026-12-16 a row of the header's "…" menu): a menu row with the line icon and its label in the UI language, the same
// click, and the click closes the menu.
{
  const at = src.indexOf('const chatLabel = '); const code = src.slice(at, src.indexOf('\n', src.indexOf('lineIcon(', at)));
  assert.match(code, /role: 'menuitem', className: 'cp-st-mrow'/, 'a row of the header menu'); assert.match(code, /'aria-label': chatLabel, title: chatLabel/, 'named for hover and screen readers');
  assert.match(code, /const chatLabel = t\(chatIsShown \? 'replies\.hideChat' : 'replies\.showChat'\)/, 'the language pack label');
  assert.match(code, /onClick: \(\) => \{ setMenuKey\(null\); chatShown\.set\(!chatIsShown\); \}/, 'the same click, and the menu closes'); assert.match(code, /lineIcon\(/, 'a line icon');
  assert.match(code, /React\.createElement\('span', null, chatLabel\)\);$/, 'the label as the row text');
  const rows = src.slice(src.indexOf('const headRows = ['), src.indexOf('].filter((r) => r !== null);', src.indexOf('const headRows = [')));
  assert.ok(rows.length > 0 && rows.indexOf('chatToggle,') > rows.indexOf('data-composer-plus-canvas-open') && rows.indexOf('chatToggle,') < rows.indexOf('data-composer-plus-renew'), 'in the menu, between canvas and renew');
  assert.doesNotMatch(rows, /data-place-button/);
}

// One title rule for the Mac and Tether (test/fixtures/reply-titles.json; Tether: testReplyTitleMatchesTheMac).
{
  const { cases } = JSON.parse(read('test/fixtures/reply-titles.json'));
  for (const c of cases) { const p = replyParts(c.text); assert.deepEqual([p.title, p.forYou], [c.title, c.forYou], c.name); }
  const core = read('tether/ios/Sources/Core.swift'), ui = read('tether/ios/Sources/UI.swift');
  assert.match(core, /func replyHead\(_ text: String\) -> ReplyHead/, 'the Swift port');
  assert.match(ui, /if damon, !chatShown, l\.kind == \.assistant, !l\.interrupted \{\s*let parts = replySections\(l\.text\)/, 'Tether: the Damon chat draws one card per topic of a reply, not for a text that a stop cut');
  assert.match(ui, /\} else if damon, !chatShown, l\.kind == \.error \{\n\s*replyCard\(/, 'Tether: a failed turn is a card');
  assert.match(core, /func replySections\(_ text: String\) -> \[String\]/, 'Tether: the split port (testReplySectionsMatchTheMac)');
  assert.match(ui, /let options = last && l\.kind == \.assistant && c\.optionOffer/, 'Tether: the options under the last topic');
  assert.match(ui, /if card \{ cardHead\(title: head\.title, forYou: head\.forYou, unread: unread\) \}/, 'Tether: the card shows the title and the For you line');
  // Tether (2026-11-26, parity): the read marks (New, N unread, Mark all as read; this phone keeps them per Mac) and
  // Load earlier (replyPage, 8 replies per tap) use the ports of the shared table above.
  assert.match(core, /func markReplies\(_ m: ReplyMark/, 'Tether: the read port'); assert.match(core, /func replyPage\(_ cards: \[ReplyCardID\]/, 'Tether: the page port');
  assert.match(ui, /replyPage\(cards, floor: replyFloor, unread: \{ replyUnread\(mark, \$0\) \}\)/, 'Tether: the Damon chat pages its cards');
  // Show the chat (b319e934): no cards, no card page (Load earlier then loads the chat's history) and no card marks.
  assert.match(ui, /let page = damon && !chatShown && finding == nil \? replyPage\(cards,/, 'Tether: Show the chat has no card page');
  assert.match(ui, /\.onChange\(of: damon && !c\.loadingChat && !chatShown \? c\.lastSeq : nil, initial: true\) \{[^\n]*c\.startReplyMarks\(sid, top: /, 'Tether: Show the chat starts no card marks');
  assert.equal(ui.split('c.startReplyMarks(').length - 1, 1, 'Tether: card marks start only there');
  assert.match(core, /max cap: Int = \.max\) -> ReplyPage/, 'Tether: no 40 cap by default'); assert.match(ui, /let cards = damon && !chatShown \? cardCache\.cards\(all\)/, 'Tether: the cards of the shown rows (review 3)');
  assert.match(ui, /let more = page\.map \{ p in firstCardSeq\(rows\)\.map \{ replyPage\(cards, floor: \$0\) \} \?\? p \}/, 'Tether: Load earlier counts from the oldest card that shows (review 5)');
  assert.match(ui, /\.simultaneousGesture\(TapGesture\(\)\.onEnded \{ readCard\(id, read\) \}\)/, 'Tether: a tap reads the card');
  // Review 6 (2026-11-27): Mark all as read reads up to the newest card, as the Mac's readAll (a denial card that comes when
  // the running turn ends with [quiet] stays New).
  assert.match(ui, /unreadBar\(sid, count: unread\.count, top: cards\.last\?\.seq \?\? c\.lastSeq \?\? 0\)/, 'Tether: Mark all as read up to the newest card');
  // Review 2: an unread card below the first page holds the cut also on the first draw; VoiceOver's Mark as read only on
  // a New card; Open message scrolls after the page change without a fixed wait.
  assert.match(ui, /\.onChange\(of: page\?\.held == true \? page\?\.cut : nil, initial: true\)/, 'Tether: the held cut from the first draw');
  assert.match(ui, /\.accessibilityActions \{ if unread \{ Button\(String\(localized: "replies\.markRead"/, 'Tether: Mark as read only on a New card');
  assert.equal((ui.match(/"replies\.markRead"/g) || []).length, 1, 'Tether: one Mark as read action for both card kinds');
  const jump = ui.slice(ui.indexOf('private func jump('), ui.indexOf('func secretBar('));
  assert.ok(jump.includes('scrollAfterPage = (target, .center, nil); replyFloor = need') && !/milliseconds\(100\)/.test(jump), 'Tether: the scroll waits for the new page (no fixed wait)');
  assert.match(ui, /\.onChange\(of: scrollAfterPage == nil \? nil : rows\.first\?\.id\) \{\n\s*guard let s = scrollAfterPage/, 'Tether: the pending scroll runs when the new page is in the list');
  assert.match(core, /forKey: key\("replyRead"\)/, 'Tether: the marks are kept per Mac');
  assert.match(ui, /Text\(verbatim: title\)[^\n]*\.textSelection\(\.enabled\)/, 'Tether: the title can be selected');
  assert.match(ui, /private var shown: String \{ line\.kind == \.assistant \? part \?\? line\.text : line\.text \}/, 'Tether: a long press on a topic card uses its topic (review 7)');
  for (const use of ['string = [shown, line.output]', 'ShareLink(item: shown)', 'onQuote(shown)', 'SelectableText(text: shown)']) assert.ok(ui.includes(use), `Tether menu: ${use}`);
}

// Load earlier (Furkan, 2026-11-26: "hepsi birden gözükmesin öncekini yükle"): the feed draws one page of REPLY_PAGE
// replies first (and every unread card); each click adds one older page above them; the time order (the newest at the
// bottom), the read marks and the New marks stay; a new reply shows at once; the first card on screen keeps its place;
// the label is dsh's own.
{
  assert.equal(REPLY_PAGE, 8, 'the same 8 as the first view of the assistant chat'); assert.equal(REPLY_MAX, 40);
  // replyPage, in the feed's time order (the oldest first): before a click the newest 8 replies by seq (the parts of one
  // reply stay together), in the given order; after a click every reply from the floor up (`next`: the floor after one
  // more click).
  const list = Array.from({ length: 20 }, (_, i) => ({ seq: 10 + i * 10 })); list.splice(19, 0, { seq: 190, part: 2 }); // 20 replies, one in 2 parts
  let p = replyPage(list);
  assert.deepEqual(p.shown.map((c) => c.seq), [130, 140, 150, 160, 170, 180, 190, 190, 200], 'the newest 8 replies, both parts of one, oldest first');
  assert.deepEqual([p.older, p.next, p.held, p.more], [true, 50, false, 0], 'the next floor: 8 older replies');
  p = replyPage(list, p.next); assert.equal(p.shown.length, 17); assert.equal(p.next, 10, 'the last page has 4 replies');
  assert.deepEqual(p.shown.slice(-9), replyPage(list).shown, 'the first page stays at the bottom');
  p = replyPage(list, p.next); assert.deepEqual([p.shown.length, p.older], [21, false], 'all shown: no button');
  assert.deepEqual([replyPage([]).shown, replyPage([]).older, replyPage([]).next], [[], false, null], 'no reply');
  assert.deepEqual(replyPage(list.slice(0, 5)).shown.length, 5, 'less than a page: all, no button'); assert.equal(replyPage(list.slice(0, 5)).older, false);
  // A new reply after a click: it shows, no loaded card hides.
  assert.equal(replyPage([...list, { seq: 210 }], 50).shown.length, 18, 'a new reply comes, the loaded ones stay');
  // A rollback took the newest replies after a click: still at least one page.
  assert.deepEqual(replyPage(list.filter((c) => c.seq <= 100), 90).shown.map((c) => c.seq), [30, 40, 50, 60, 70, 80, 90, 100], 'withdrawn after a click: the newest page');
  // By time, not by place: an old read card waits for its page.
  const mixed = [{ seq: 5 }, { seq: 6 }, ...Array.from({ length: 9 }, (_, i) => ({ seq: 92 + i }))];
  assert.deepEqual(replyPage(mixed).shown.map((c) => c.seq), [93, 94, 95, 96, 97, 98, 99, 100], 'the newest 8 replies, in the given order');
  assert.deepEqual(replyPage(mixed, replyPage(mixed).next).shown.map((c) => c.seq), mixed.map((c) => c.seq), 'page 2: all, in the given order');
  // An old unread card never waits behind the button: the cut goes down to it (held: the feed keeps that floor).
  p = replyPage(mixed, null, (c) => c.seq === 6);
  assert.deepEqual([p.shown.map((c) => c.seq), p.cut, p.held, p.older], [[6, 92, 93, 94, 95, 96, 97, 98, 99, 100], 6, true, true], 'down to the old unread card');
  // The 40 cap by seq, in either order (newest at the bottom, or newest first); the rest is only in the chat.
  const many = Array.from({ length: 45 }, (_, i) => ({ seq: 956 + i }));
  for (const order of [many, [...many].reverse()]) {
    let q = replyPage(order); for (let n = 0; q.older && n < 10; n++) q = replyPage(order, q.next);
    assert.deepEqual([q.shown.length, Math.min(...q.shown.map((c) => c.seq)), q.older, q.more], [40, 961, false, 5], 'the newest 40 replies, then the note');
  }
  p = replyPage(many, null, (c) => c.seq === 958);
  assert.deepEqual([p.shown.length, p.held], [8, false], 'an unread card past the 40 cap is only in the chat: it does not open the 40');

  // ReplyFeed with 20 replies (seq 10…200); the first view read up to 150, and 170 was read with a click.
  const nodes = []; for (let n = 1; n <= 20; n++) nodes.push(step(n, 0, n * 10, [txt(`**Yanıt ${n}.** Gövde.`)]), tail(n, n * 10));
  const chat = chatOf(nodes); let snap = chat; const subs = new Set();
  const source = { getSnapshot: () => snap, subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
  const store = createReplyRead(); store.start('feed', 150); store.mark('feed', [170], [160, 170, 180, 190, 200].map((seq) => ({ seq, id: seq })));
  const replies = { chatOf: () => source, rollback: { subscribe: () => () => {}, of: () => ({ withdrawn: [], inherited: 0 }) }, check: { ask() {}, subscribe: () => () => {}, ready: () => true, failures: () => 0 }, read: store };
  const scroll = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, bottom: 600 }), querySelector: () => null };
  const host = { querySelector: (q) => (q === '[data-conversation-scroll]' ? scroll : null), getBoundingClientRect: () => ({ left: 0, top: 0 }), setAttribute() {}, removeAttribute() {} };
  const flag = (v) => ({ subscribe: () => () => {}, getSnapshot: () => v, set() {} });
  const props = { sessionId: 'feed', host, replies, shown: flag(false), statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() }, offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t: (k, v) => (v === undefined ? k : `${k}:${JSON.stringify(v)}`) };
  hooks = []; pending = [];
  const render = () => { for (let n = 0; n < 6; n++) { hi = 0; const out = ReplyFeed(props); const run = pending; pending = []; for (const f of run) f(); if (run.length === 0) return out; } throw Error('no stable draw'); };
  const cardsOf = (out) => find(out, (n) => n.t === ReplyCard).map((n) => ({ seq: n.p.card.seq, unread: n.p.unread, newest: n.p.newest }));
  const olderOf = (out) => find(out, (n) => n.t === 'button' && n.p['data-reply-older'] !== undefined)[0];
  let out = render();
  // Time order (the oldest on top, the newest at the bottom): only the newest 8 replies show.
  assert.deepEqual(cardsOf(out).map((c) => c.seq), [130, 140, 150, 160, 170, 180, 190, 200], 'one page: the newest 8 cards, in time order');
  assert.deepEqual(cardsOf(out).filter((c) => c.unread).map((c) => c.seq), [160, 180, 190, 200], 'the New marks');
  assert.deepEqual(cardsOf(out).filter((c) => c.newest).map((c) => c.seq), [200], 'the shadow on the newest unread card (at the bottom)');
  assert.equal(text(find(out, (n) => n.p?.['data-reply-unread'] !== undefined)[0]), 'replies.unread:{"count":4}', 'the unread count');
  let older = olderOf(out); assert.equal(text(older), 'replies.loadEarlier', 'no dsh text: our copy'); assert.equal(older.p['data-reply-older'], '8');
  // The button is at the older end: under the header, above the cards.
  const inner = find(out, (n) => n.p?.className === 'cp-rf-in')[0].c.flat(Infinity).filter((c) => c !== null);
  assert.deepEqual([inner.findIndex((c) => c.p?.className === 'cp-rf-older'), inner.findIndex((c) => c.t === ReplyCard)], [1, 2], 'above the cards, at the older end');
  // The click keeps the first card on screen at its place (a fake feed: the card moves 200 px down as cards come above).
  const section = find(out, (n) => n.t === 'section')[0]; let cardTop = 100; const focused = []; const shownBy = []; let buttonLeft = true;
  const fakeCard = (seq) => ({ isConnected: true, dataset: { reply: String(seq) }, getBoundingClientRect: () => ({ top: cardTop, bottom: cardTop + 50 }), focus: () => focused.push(seq), scrollIntoView: (o) => shownBy.push([seq, o?.block]) });
  const feedEl = { scrollTop: 40, getBoundingClientRect: () => ({ top: 0 }), querySelector: (q) => (q === '[data-reply-older]' && buttonLeft ? {} : null), querySelectorAll: () => [fakeCard(10), fakeCard(20), fakeCard(40), fakeCard(120), fakeCard(200)] };
  section.p.ref.current = feedEl;
  const before = cardsOf(out);
  // A keyboard click (Enter or Space: event detail 0) while the button stays: the focus stays on the button.
  older.p.onClick({ currentTarget: older, detail: 0 }); cardTop = 300; out = render();
  assert.deepEqual([focused, shownBy], [[], []], 'the button stays: no focus move');
  assert.equal(feedEl.scrollTop, 240, 'the first card on screen keeps its place');
  assert.deepEqual(cardsOf(out).slice(-8), before, 'the first page stays as it was, at the bottom (order, read and New marks)');
  assert.deepEqual(cardsOf(out).map((c) => c.seq).slice(0, 8), [50, 60, 70, 80, 90, 100, 110, 120], 'the next 8, above them');
  older = olderOf(out); assert.equal(older.p['data-reply-older'], '16');
  // The last click with the keyboard: the button goes, the focus goes to the newest card that the click added (just above
  // the cards that showed, below seq 50), and that card comes into view with the smallest move.
  buttonLeft = false; older.p.onClick({ currentTarget: older, detail: 0 }); out = render();
  assert.deepEqual([focused, shownBy], [[40], [[40, 'nearest']]], 'the focus on the newest added card, in view'); section.p.ref.current = null;
  assert.equal(cardsOf(out).length, 20); assert.equal(olderOf(out), undefined, 'all shown: no button');
  assert.equal(find(out, (n) => n.p?.className === 'cp-rf-note').length, 0, 'no note under 40 replies');
  // Read marks still work on a card of a later page; a new reply shows at once.
  find(out, (n) => n.t === ReplyCard && n.p.card.seq === 160)[0].p.onRead(160); out = render();
  assert.equal(cardsOf(out).find((c) => c.seq === 160).unread, false, 'a click reads a card');
  snap = chatOf([...nodes, step(21, 0, 210, [txt('**Yeni yanıt.**')]), tail(21, 210)]); for (const fn of subs) fn(); out = render();
  assert.deepEqual([cardsOf(out).length, cardsOf(out).at(-1)], [21, { seq: 210, unread: true, newest: true }], 'a new reply shows at once, New, at the bottom; the loaded cards stay');
  // The cards of a new chat column start with one page again (a new ReplyFeed).
  hooks = []; out = render(); assert.equal(cardsOf(out).length, 8, 'a new feed: one page');
  // An old unread card shows on the first page (no New card behind the button), and stays after it is read.
  snap = chat; const all = nodes.filter((n) => n.kind === 'assistant-step').map((n) => ({ seq: n.data.finalNode.seq, id: n.data.finalNode.seq }));
  store.all('old', 20); store.mark('old', all.filter((c) => c.seq > 30).map((c) => c.id), all);
  props.sessionId = 'old'; hooks = []; out = render();
  assert.deepEqual(cardsOf(out).map((c) => c.seq), [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200], 'the old unread card and every card after it');
  find(out, (n) => n.t === ReplyCard && n.p.card.seq === 30)[0].p.onRead(30); out = render();
  assert.deepEqual([cardsOf(out).length, cardsOf(out)[0]], [18, { seq: 30, unread: false, newest: false }], 'read, it stays');
  assert.equal(olderOf(out).p['data-reply-older'], '18', 'Load earlier for the 2 older ones');
  // dsh's own label (its chat.loadOlder now, e.g. dsh 0.2.2's German "Früher laden"), else our copy.
  props.loadOlder = () => 'Früher laden'; out = render(); assert.equal(text(olderOf(out)), 'Früher laden', "dsh's own label");
  // The last click with the mouse (event detail 1; Chromium also focuses a clicked button): no focus move, no scroll.
  find(out, (n) => n.t === 'section')[0].p.ref.current = feedEl; olderOf(out).p.onClick({ currentTarget: olderOf(out), detail: 1 }); out = render();
  assert.deepEqual([cardsOf(out).length, olderOf(out), focused, shownBy], [20, undefined, [40], [[40, 'nearest']]], 'a mouse click: all shown, the focus stays');
  props.sessionId = 'feed'; delete props.loadOlder;
  // Mark all as read while a turn runs (review 2): the floor is the newest card, not the chat's newest seq, so the text
  // that becomes a card when the turn ends with [quiet] (an Auto review denial) is still New.
  const at = (n, seq) => { n.anchorSeq = seq; return n; };
  const denial = { key: 'r19', kind: 'tool-call', location: { kind: 'step', turn: { turn: 2 } }, anchorSeq: 19.5, data: { root: { kind: 'tool-result', seq: 19.5, content: [{ type: 'text', text: 'Error: Auto review denied this tool call and it did not run.' }] } } };
  const runningTurn = [at(step(1, 0, 10, [txt('**Eski.**')]), 10), at(tail(1, 10), 10.1), at(step(2, 0, 19, [txt('Bakıyorum.'), tool]), 19), denial, at(step(2, 1, 20, [txt('Auto review denied bash.'), tool]), 20)];
  snap = chatOf([...runningTurn, at(step(2, 2, 21, [txt('[quiet]'), tool], 'running'), 21)]);
  store.start('run', 5); props.sessionId = 'run'; hooks = []; out = render();
  assert.deepEqual(cardsOf(out).map((c) => [c.seq, c.unread]), [[10, true]], 'a running turn: its looking line is no card yet');
  find(out, (n) => n.t === 'button' && n.p['data-reply-read-all'] !== undefined)[0].p.onClick(); out = render();
  assert.equal(store.of('run').floor, 10, 'Mark all as read: up to the newest card');
  snap = chatOf([...runningTurn, at(step(2, 2, 21, [txt('[quiet]'), tool]), 21), at(tail(2, 21), 21.1)]); for (const fn of subs) fn(); out = render();
  assert.deepEqual(cardsOf(out).map((c) => [c.seq, c.unread]), [[10, false], [20, true]], 'the turn ends with [quiet]: the denial card is New');
  props.sessionId = 'feed'; snap = chat;
  // The click stops the follow to the bottom, so the cards that come above do not move the feed (a structure check: the
  // mock runs no ResizeObserver; test/browser-reply-pages.mjs measures it).
  assert.match(src, /follow\.current = false; \/\/ the cards that come above must not move the feed to its bottom\n\s*if \(page\.older\) setFloor\(page\.next\);/, 'structure: Load earlier stops the follow');
}

// dsh loads only the newest history page (Furkan, 2026-12-15: "kaymıyor ... donuyor"): a Damon chat of [quiet] news
// showed one card, nothing to scroll and no Load earlier. The feed asks dsh for older pages (at most HISTORY_PAGES per
// ask: the first view, a Load earlier click, a trim of dsh's window), and Load earlier asks again when every loaded card shows.
{
  const replyNodes = (from, to) => { const out = []; for (let n = from; n <= to; n++) out.push(step(n, 0, n * 10, [txt(`**Yanıt ${n}.** Gövde.`)]), tail(n, n * 10)); return out; };
  let nodes = replyNodes(30, 30); const subs = new Set();
  const source = { getSnapshot: () => chatOf(nodes), subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
  const store = createReplyRead(); store.start('dsh', 1000);
  const replies = { chatOf: () => source, rollback: { subscribe: () => () => {}, of: () => ({ withdrawn: [], inherited: 0 }) }, check: { ask() {}, subscribe: () => () => {}, ready: () => true, failures: () => 0 }, read: store };
  const scroll = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, bottom: 600 }), querySelector: () => null };
  const host = { querySelector: (q) => (q === '[data-conversation-scroll]' ? scroll : null), getBoundingClientRect: () => ({ left: 0, top: 0 }), setAttribute() {}, removeAttribute() {} };
  // dsh's session: its snapshot (hasMore, loadingOlder, historyLoadStatus) and loadOlder, which starts one page.
  let snap = { hasMore: true, loadingOlder: false, historyLoadStatus: 'idle' }; let calls = 0;
  const session = { subscribe: () => () => {}, getSnapshot: () => snap, loadOlder: () => { calls++; snap = { ...snap, loadingOlder: true, historyLoadStatus: 'loading' }; return Promise.resolve(); } };
  const flag = (v) => ({ subscribe: () => () => {}, getSnapshot: () => v, set() {} });
  const props = { sessionId: 'dsh', host, replies, shown: flag(false), statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() }, offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t: (k) => k, historyOf: () => session };
  hooks = []; pending = [];
  const render = () => { for (let n = 0; n < 8; n++) { hi = 0; const out = ReplyFeed(props); const run = pending; pending = []; for (const f of run) f(); if (run.length === 0) return out; } throw Error('no stable draw'); };
  const seqsOf = (out) => find(out, (n) => n.t === ReplyCard).map((n) => n.p.card.seq);
  const olderOf = (out) => find(out, (n) => n.t === 'button' && n.p['data-reply-older'] !== undefined)[0];
  const pageDone = (more = []) => { nodes = [...more, ...nodes]; snap = { ...snap, loadingOlder: false, historyLoadStatus: 'idle' }; for (const fn of subs) fn(); return render(); };
  const fresh = (list) => { nodes = list; snap = { hasMore: true, loadingOlder: false, historyLoadStatus: 'idle' }; hooks = []; pending = []; calls = 0; return render(); }; // a new feed
  // A fake feed element: its first card on screen (seq `seq`) is at `cardTop`; the button stays.
  let cardTop = 100;
  const feedOf = (out, seq) => { const el = { scrollTop: 40, scrollHeight: 1500, getBoundingClientRect: () => ({ top: 0 }), querySelector: (q) => (q === '[data-reply-older]' ? {} : null),
    querySelectorAll: () => [{ isConnected: true, dataset: { reply: String(seq) }, getAttribute: (k) => (k === 'data-reply-key' ? `${seq}:0` : null), setAttribute() {}, removeAttribute() {}, getBoundingClientRect: () => ({ top: cardTop, bottom: cardTop + 50 }) }] };
    find(out, (n) => n.t === 'section')[0].p.ref.current = el; return el; };
  let out = render();
  assert.deepEqual([seqsOf(out), calls], [[300], 1], 'one reply loaded: the feed asks dsh for an older page');
  assert.ok(olderOf(out), 'Load earlier while dsh has more history');
  for (let n = 1; n < HISTORY_PAGES + 3; n++) out = pageDone(); // pages of [quiet] news only: no new reply
  assert.equal(calls, HISTORY_PAGES, `at most ${HISTORY_PAGES} pages without a new reply`);
  assert.deepEqual([seqsOf(out), olderOf(out)?.p['data-reply-older']], [[300], '1'], 'then Load earlier stays');
  // A click asks dsh again; nothing moves until its replies come, then they come above the card that showed, which keeps its place.
  let feed = feedOf(out, 300); cardTop = 100;
  olderOf(out).p.onClick({ currentTarget: olderOf(out), detail: 1 }); out = render();
  assert.equal(calls, HISTORY_PAGES + 1, 'the click asks dsh for the next page');
  assert.equal(feed.scrollTop, 40, 'nothing came yet: the feed does not move');
  cardTop = 300; out = pageDone(replyNodes(10, 29)); // a page with 20 older replies: the card on screen moved 200 px down
  assert.deepEqual(seqsOf(out), [230, 240, 250, 260, 270, 280, 290, 300], 'the click fills the first page (the newest 8 replies), the older ones above');
  assert.equal(feed.scrollTop, 240, 'the older cards came above: the card on screen keeps its place');
  assert.equal(calls, HISTORY_PAGES + 1, 'enough replies loaded: no more pages');
  // A reopened chat (a new feed) with one reply asks again.
  out = fresh(replyNodes(30, 30)); assert.deepEqual([seqsOf(out), calls], [[300], 1], 'a new feed with one reply asks again');
  // One reply every second dsh page: a found reply starts no new ask (review round 1: the limit was per found reply, so a
  // chat with a reply every few pages loaded much more), and a live reply starts none either.
  let k = 0; out = fresh(replyNodes(30, 30));
  for (let n = 0; n < HISTORY_PAGES + 4; n++) out = snap.loadingOlder ? pageDone(++k % 2 === 0 ? replyNodes(30 - k / 2, 30 - k / 2) : []) : render();
  assert.deepEqual([calls, seqsOf(out)], [HISTORY_PAGES, [250, 260, 270, 280, 290, 300]], `at most ${HISTORY_PAGES} pages per ask, also when replies come`);
  nodes = [...nodes, ...replyNodes(31, 31)]; for (const fn of subs) fn(); out = render();
  assert.deepEqual([calls, seqsOf(out).at(-1)], [HISTORY_PAGES, 310], 'a live reply shows and asks dsh for nothing');
  // A click while a whole page shows and no older card is loaded: dsh's older cards come as one more page (16 cards).
  out = fresh(replyNodes(23, 30));
  for (let n = 0; n < HISTORY_PAGES + 2; n++) out = pageDone(); // [quiet] pages only
  assert.deepEqual([seqsOf(out).length, calls, Boolean(olderOf(out))], [8, HISTORY_PAGES, true], 'a page shows and dsh has more: Load earlier');
  olderOf(out).p.onClick({ currentTarget: olderOf(out), detail: 1 }); out = render();
  assert.equal(calls, HISTORY_PAGES + 1, 'the click asks dsh');
  out = pageDone(replyNodes(3, 22));
  assert.deepEqual(seqsOf(out), [150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300], 'one more page shows');
  // A live reply while dsh loads the cards of a click (review round 2): the click keeps the oldest seq shown, not a count,
  // so the live reply does not end it, and the older page shows when it comes (not only the card that the reply moved out).
  out = fresh(replyNodes(23, 30));
  for (let n = 0; n < HISTORY_PAGES + 2; n++) out = pageDone();
  olderOf(out).p.onClick({ currentTarget: olderOf(out), detail: 1 }); out = render();
  nodes = [...nodes, ...replyNodes(31, 31)]; for (const fn of subs) fn(); out = render();
  assert.deepEqual(seqsOf(out), [240, 250, 260, 270, 280, 290, 300, 310], 'a live reply while dsh loads: the newest page');
  out = pageDone(replyNodes(3, 22));
  assert.deepEqual(seqsOf(out), [160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300, 310], 'then the click shows one more page');
  // You scroll while dsh loads the cards of a click (review round 2): the card on screen keeps the place where you
  // scrolled it, not its place at the click.
  out = fresh(replyNodes(29, 30));
  for (let n = 0; n < HISTORY_PAGES + 2; n++) out = pageDone();
  globalThis.ResizeObserver = class { observe() {} disconnect() {} }; // the feed's scroll listener needs it
  feed = feedOf(out, 290); Object.assign(feed, { clientHeight: 500, addEventListener: (type, fn) => { if (type === 'scroll') feed.onscroll = fn; }, removeEventListener() {} });
  props.shown = flag(true); render(); props.shown = flag(false); out = render(); // the feed opens again on this element
  feed.scrollTop = 40; cardTop = 100;
  olderOf(out).p.onClick({ currentTarget: olderOf(out), detail: 1 }); out = render();
  feed.scrollTop = 100; cardTop = 40; feed.onscroll(); // you scroll 60 px down while dsh loads
  cardTop = 240; out = pageDone(replyNodes(21, 28)); // 8 older replies came above: the card on screen moved 200 px down
  assert.deepEqual([seqsOf(out), feed.scrollTop], [[230, 240, 250, 260, 270, 280, 290, 300], 300], 'the card stays where you scrolled it, not at the click place');
  delete globalThis.ResizeObserver;
  // An ask of a click that brings no reply leaves no click place (review round 1): a later load does not move the feed.
  // Here dsh trims its window in the same feed (dsh 0.3 bufferOlder), which starts a new ask.
  out = fresh(replyNodes(29, 30));
  for (let n = 0; n < HISTORY_PAGES + 2; n++) out = pageDone();
  feed = feedOf(out, 290); cardTop = 100;
  olderOf(out).p.onClick({ currentTarget: olderOf(out), detail: 1 }); out = render();
  for (let n = 0; n < HISTORY_PAGES + 2; n++) out = pageDone();
  assert.deepEqual([calls, seqsOf(out)], [2 * HISTORY_PAGES, [290, 300]], `the click: at most ${HISTORY_PAGES} more pages, no reply came`);
  feed.scrollTop = 1500; cardTop = 700; // you scrolled to the bottom
  nodes = replyNodes(30, 30); for (const fn of subs) fn(); out = render();
  assert.equal(calls, 2 * HISTORY_PAGES + 1, 'dsh trimmed its window in the same feed: a new ask');
  out = pageDone(replyNodes(27, 29));
  assert.deepEqual([seqsOf(out), feed.scrollTop], [[270, 280, 290, 300], 1500], 'the older cards come; the feed stays where you scrolled');
  // dsh sets hasMore while its window still opens, and its loadOlder does nothing until openState is 'open' (dsh 0.3
  // session.ts prepareOlder): the feed waits for the open window, else its one request is lost (1 card, seen on rc.2).
  snap = { hasMore: true, loadingOlder: false, historyLoadStatus: 'idle', openState: 'loading' }; nodes = replyNodes(30, 30); hooks = []; pending = []; calls = 0; out = render();
  assert.deepEqual([seqsOf(out), calls, Boolean(olderOf(out))], [[300], 0, true], 'no request while dsh opens the chat; Load earlier shows');
  snap = { ...snap, openState: 'open' }; out = render();
  assert.equal(calls, 1, 'the feed asks when the window is open');
  // No more history, a load error, or a dsh without the session face: no request, no Load earlier (as before).
  for (const s of [{ hasMore: false, loadingOlder: false, historyLoadStatus: 'idle' }, { hasMore: true, loadingOlder: false, historyLoadStatus: 'error' }, undefined]) {
    snap = s; props.historyOf = s === undefined ? undefined : () => session; hooks = []; pending = []; calls = 0; out = render();
    assert.deepEqual([calls, olderOf(out)], [0, undefined], `no request: ${JSON.stringify(s)}`);
  }
}

// The İşlem akışı tab (Furkan, 2026-12-01: "işlem akışına geçemiyorum düzelt"): dsh draws one view of the chat at a time in
// its scroll body (Sohbet: the chat column [data-chat-flow]; İşlem akışı: the trajectory table). The cards replace only the
// Sohbet view: while another view shows, the feed draws nothing and the scroll body is not hidden. Before the fix the
// feed covered the İşlem akışı view and hid it (visibility:hidden), so the tab was selected but the view did not change.
{
  let view = 'chat'; const attrs = new Map(); let shown = false;
  const nodes = [step(1, 0, 10, [txt('**Rapor hazır.** Gövde.')]), tail(1, 10)];
  const source = { getSnapshot: () => chatOf(nodes), subscribe: () => () => {} };
  const store = createReplyRead(); store.start('tab', 5);
  const replies = { chatOf: () => source, rollback: { subscribe: () => () => {}, of: () => ({ withdrawn: [], inherited: 0 }) }, check: { ask() {}, subscribe: () => () => {}, ready: () => true, failures: () => 0 }, read: store };
  const scroll = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, bottom: 600 }), querySelector: () => null };
  // dsh's markup: the selected view in [data-slot="conversation.view"] of the scroll body; only Sohbet has [data-chat-flow].
  const slot = { querySelector: (q) => (q === '[data-chat-flow]' && view === 'chat' ? {} : null) };
  const host = { querySelector: (q) => (q === '[data-conversation-scroll]' ? scroll : q === '[data-conversation-scroll] [data-slot="conversation.view"]' ? slot : null),
    getBoundingClientRect: () => ({ left: 0, top: 0 }), setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
  const props = { sessionId: 'tab', host, replies, shown: { subscribe: () => () => {}, getSnapshot: () => shown, set() {} }, statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() },
    offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t: (k) => k };
  hooks = []; pending = [];
  const render = () => { for (let n = 0; n < 6; n++) { hi = 0; const out = ReplyFeed(props); const run = pending; pending = []; for (const f of run) f(); if (run.length === 0) return out; } throw Error('no stable draw'); };
  const state = (out) => ({ feed: find(out, (n) => n.t === 'section').length, cards: find(out, (n) => n.t === ReplyCard).length, hidden: attrs.get('data-composer-plus-replies') ?? null,
    pill: find(out, (n) => n.p?.['data-composer-plus-chat-toggle'] === 'hide').length });
  assert.deepEqual(state(render()), { feed: 1, cards: 1, hidden: 'hidden', pill: 0 }, 'Sohbet: the cards over the hidden chat');
  view = 'trajectory'; // a click on İşlem akışı: dsh draws the trajectory in place of the chat column (the body watcher draws the feed again)
  assert.deepEqual(state(render()), { feed: 0, cards: 0, hidden: null, pill: 0 }, 'İşlem akışı: no cards over it, the scroll body is not hidden');
  view = 'chat';
  assert.deepEqual(state(render()), { feed: 1, cards: 1, hidden: 'hidden', pill: 0 }, 'Sohbet again: the cards come back');
  view = 'trajectory'; hooks = []; pending = []; attrs.clear(); // a reload (a new page) with İşlem akışı open (dsh keeps the tab per chat)
  assert.deepEqual(state(render()), { feed: 0, cards: 0, hidden: null, pill: 0 }, 'after a reload on İşlem akışı: no cards over it');
  shown = true; // Sohbeti göster, without the status panel: the Sohbeti gizle pill only over the chat, not over the trajectory toolbar
  assert.deepEqual(state(render()), { feed: 0, cards: 0, hidden: null, pill: 0 }, 'İşlem akışı: no Sohbeti gizle pill over it');
  view = 'chat'; assert.equal(state(render()).pill, 1, 'Sohbet: the pill');
  // A blank chat has no view slot: the feed works as before (no other view).
  shown = false; const slotQuery = host.querySelector; host.querySelector = (q) => (q === '[data-conversation-scroll]' ? scroll : null);
  hooks = []; pending = []; assert.deepEqual(state(render()), { feed: 1, cards: 1, hidden: 'hidden', pill: 0 }, 'no view slot: the cards');
  host.querySelector = slotQuery; hooks = []; pending = [];
  // The mock React reads the store without its subscription: the feed and the status panel (its canvas closes) subscribe to
  // the body watcher, which runs at dsh's view switch (test/browser-process-flow-tab.mjs measures it).
  assert.equal(src.match(/React\.useSyncExternalStore\(watchBody, \(\) => otherView\(host\)\)/g)?.length, 2, 'structure: the feed and the status panel watch the view');
  assert.match(src, /React\.useEffect\(\(\) => \{ if \(other\) setCanvas\(false\); \}, \[other\]\);/, 'structure: İşlem akışı closes the canvas');
}

// The Damon chat opens with its cards (Furkan, 2026-12-23: "damona geçince önce sohbet geliyor sonra kartlar yapısı
// geliyor"): the cards wait for the Host's withdrawn spans (rule 9), and the chat showed until then. Now an empty card area
// shows, before the first paint (only layout effects run in `paint`); the chat shows when the answer fails or takes too long.
{
  const { REPLY_WAIT_MS, createRollbackCheck, createAssistantStatus, ASSISTANT_ID_KEY } = globalThis.__rc;
  const nodes = [step(1, 0, 10, [txt('**Rapor hazır.** Gövde.')]), tail(1, 10)]; let snap; const subs = new Set(); const attrs = new Map();
  const source = { getSnapshot: () => snap, subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
  const scroll = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, bottom: 600 }), querySelector: () => null };
  const host = { querySelector: (q) => (q === '[data-conversation-scroll]' ? scroll : null), getBoundingClientRect: () => ({ left: 0, top: 0 }), setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
  let loads = []; let older = 0; let open; let timers = []; let passive = []; let props; let check;
  const flag = (v) => ({ subscribe: () => () => {}, getSnapshot: () => v, set() {} });
  const session = { subscribe: () => () => {}, getSnapshot: () => open, loadOlder: () => { older++; open = { ...open, loadingOlder: true }; return Promise.resolve(); } }; // dsh loads from the call on
  const layout = React.useLayoutEffect; const timer = [globalThis.setTimeout, globalThis.clearTimeout];
  React.useEffect = (f, deps) => { const all = pending; pending = []; layout(f, deps); passive.push(...pending); pending = all; };
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms, on: true }); return timers.length; }; globalThis.clearTimeout = (n) => { if (timers[n - 1]) timers[n - 1].on = false; };
  /** A new feed (the chat opens). `paint`: the draws and layout effects up to the first paint. `settle`: the passive ones too. */
  const mount = () => { hooks = []; pending = []; passive = []; timers = []; attrs.clear(); };
  const paint = () => { for (let n = 0; n < 8; n++) { hi = 0; passive = []; const out = ReplyFeed(props); const run = pending; pending = []; for (const f of run) f(); if (run.length === 0) return out; } throw Error('no stable draw'); };
  const settle = () => { let out = paint(); for (let n = 0; n < 8 && passive.length > 0; n++) { const run = passive; passive = []; for (const f of run) f(); out = paint(); } return out; };
  const fresh = () => { // a page that has no answer of the Host yet
    snap = chatOf(nodes); open = { hasMore: false, loadingOlder: false, openState: 'open' }; loads = []; older = 0;
    check = createRollbackCheck(() => new Promise((resolve) => loads.push(resolve))); const store = createReplyRead(); store.start('open', 5);
    props = { sessionId: 'open', host, replies: { chatOf: () => source, rollback: { subscribe: () => () => {}, of: () => ({ withdrawn: [], inherited: 0 }) }, check, read: store }, shown: flag(false),
      statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() }, offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t: (k) => k, historyOf: () => session };
    mount();
  };
  const state = (out) => { const s = find(out, (n) => n.t === 'section'); return [s.length === 0 ? 'chat' : s[0].p['aria-busy'] ? 'waits' : 'open', find(out, (n) => n.t === ReplyCard).length, find(out, (n) => n.p?.className === 'cp-rf-note').length, attrs.get('data-composer-plus-replies') ?? null]; };
  const olderButtons = (out) => find(out, (n) => n.p?.['data-reply-older'] !== undefined).length;
  const answer = async (ok) => { for (const f of loads.splice(0)) f(ok); for (let n = 0; n < 5; n++) await Promise.resolve(); };
  const more = () => chatOf([...nodes, step(2, 0, 20, [txt('**Yeni.**')]), tail(2, 20)]);
  try {
    // The first view: the area without cards (no "no updates" note) hides the chat before the first paint; then the cards.
    fresh(); open.hasMore = true;
    assert.deepEqual(state(paint()), ['waits', 0, 0, 'hidden'], 'before the first paint: the empty card area, the chat is hidden');
    let out = settle(); assert.deepEqual([state(out), loads.length, older], [['waits', 0, 0, 'hidden'], 1, 0], 'one GET; dsh gets no history request before the answer');
    assert.equal(olderButtons(out), 0, 'no Load earlier while it waits');
    assert.equal(find(out, (n) => n.p?.['data-composer-plus-chat-toggle'] === 'show').length, 1, 'Sohbeti göster is there while it waits');
    await answer(true); out = settle(); assert.deepEqual([state(out), older > 0], [['open', 1, 0, 'hidden'], true], 'the answer: the cards, and the history request');
    // The second view on the same page: the cards are in the first paint, also when the chat changed since that answer.
    snap = more(); mount();
    assert.deepEqual(state(paint()), ['open', 2, 0, 'hidden'], 'the second view: the cards before the first paint');
    settle(); assert.equal(loads.length, 1, 'the new state asks again'); await answer(false);
    assert.deepEqual(state(settle()), ['open', 2, 0, 'hidden'], 'a later GET that fails takes no card away');
    // The GET fails: the chat shows at once. A later good answer gives the cards.
    fresh(); settle(); await answer(false); assert.deepEqual(state(settle()), ['chat', 0, 0, null], 'the GET failed: the chat shows');
    assert.ok(!timers.some((x) => x.on), 'no timer stays');
    snap = more(); assert.deepEqual([state(settle()), loads.length], [['chat', 0, 0, null], 1], 'the next GET runs: the chat stays');
    await answer(true); assert.deepEqual(state(settle()), ['open', 2, 0, 'hidden'], 'then it answers: the cards');
    // Review A: the GET failed and Damon opens again with nothing new in the chat: one new GET, the empty card area, the
    // cards. When it fails too, the chat shows, and the open view sends no more GETs for that state.
    fresh(); settle(); await answer(false); settle(); mount();
    assert.deepEqual([state(paint()), loads.length], [['waits', 0, 0, 'hidden'], 0], 'opened again after a failed GET: the empty card area, not the chat'); settle(); settle();
    assert.equal(loads.length, 1, 'one new GET'); await answer(false); assert.deepEqual([state(settle()), loads.length], [['chat', 0, 0, null], 0], 'it fails again: the chat, no GET loop');
    mount(); settle(); assert.equal(loads.length, 1, 'the next view asks again'); await answer(true); assert.deepEqual(state(settle()), ['open', 1, 0, 'hidden'], 'it answers: the cards');
    snap = more(); settle(); await answer(false); settle(); mount(); assert.deepEqual(state(paint()), ['waits', 0, 0, 'hidden'], 'a later GET failed, then a new view: it waits (the old spans can miss a rollback)');
    settle(); await answer(true); assert.deepEqual(state(settle()), ['open', 2, 0, 'hidden'], 'and the cards come');
    // Only a view that opens reads a failed state again; the callers that ask at each draw do not, and a running read is shared.
    fresh(); check.ask('open', 'k'); await answer(false); check.ask('open', 'k'); assert.equal(loads.length, 0, 'no retry without `retry`');
    check.ask('open', 'k', true); check.ask('open', 'k', true); assert.equal(loads.length, 1, 'one read at a time'); await answer(true); check.ask('open', 'k', true); assert.equal(loads.length, 0, 'an answered state is not read again');
    // The GET never answers: the chat shows after REPLY_WAIT_MS; a late answer still gives the cards.
    fresh(); settle(); const wait = timers.filter((x) => x.on); assert.deepEqual(wait.map((x) => x.ms), [REPLY_WAIT_MS], 'one timer'); assert.ok(REPLY_WAIT_MS >= 3000 && REPLY_WAIT_MS <= 10000);
    wait[0].fn(); assert.deepEqual(state(settle()), ['chat', 0, 0, null], 'no answer: the chat shows'); await answer(true); assert.deepEqual(state(settle()), ['open', 1, 0, 'hidden'], 'a late answer: the cards');
    // Damon works at the first view: one GET at once (not at the end of the turn), none for its next steps.
    fresh(); const works = (n) => { snap = chatOf([...nodes, ...Array.from({ length: n }, (_, i) => step(2, i, 20 + i, [tool])), step(2, n, 20 + n, [txt('Yazıyor…')], 'running')]); };
    works(1); settle(); works(2); settle(); assert.equal(loads.length, 1, 'one GET while Damon works'); await answer(true);
    assert.deepEqual(state(settle()), ['open', 1, 0, 'hidden'], 'the cards come before the turn ends'); works(3); settle(); assert.equal(loads.length, 0, 'no GET for a step');
    // Review B: a second view while Damon works: the cards at once and one GET (another window can have withdrawn a reply).
    works(4); mount(); assert.deepEqual(state(paint()), ['open', 1, 0, 'hidden'], 'the second view while Damon works: the cards'); settle(); works(5); settle();
    assert.equal(loads.length, 1, 'and one GET, not one per step'); await answer(true);
    // dsh still opens the chat: no "no updates" note and no Load earlier; a chat with no reply shows the note when it is open.
    for (const openState of ['cold', 'loading']) {
      fresh(); snap = chatOf([]); open = { hasMore: false, loadingOlder: false, openState }; settle(); await answer(true); out = settle();
      assert.deepEqual([state(out), olderButtons(out)], [['waits', 0, 0, 'hidden'], 0], `dsh opens the chat (${openState}): busy, no note, no Load earlier`);
      open = { ...open, openState: 'open' }; assert.deepEqual(state(settle()), ['open', 0, 1, 'hidden'], 'open and empty: the note');
    }
    // Review C: the newest page holds only [quiet] news: the feed asks dsh for older pages, one after the other. The note does
    // not go on and off between them; it comes when the feed asks no more.
    fresh(); snap = chatOf([step(1, 0, 10, [txt('[quiet]')]), tail(1, 10)]); open.hasMore = true; settle(); await answer(true); const seen = [];
    settle(); // the first page is asked
    while (older < HISTORY_PAGES) { seen.push(state(paint())); open = { ...open, loadingOlder: false }; seen.push(state(paint())); settle(); } // dsh loads, the page has no reply, the next ask
    assert.ok(seen.length === 2 * (HISTORY_PAGES - 1) && seen.every((s) => s[0] === 'waits' && s[2] === 0), `no note while pages come: ${JSON.stringify(seen)}`);
    open = { ...open, loadingOlder: false }; assert.deepEqual([state(settle()), older], [['open', 0, 1, 'hidden'], HISTORY_PAGES], 'no more asks: the note');
    // No chat to read (an older or closed dsh binding): the chat stays, also after a while.
    fresh(); props.replies = { ...props.replies, chatOf: () => { throw Error('unknown session'); } }; assert.deepEqual([state(settle()), timers.length], [['chat', 0, 0, null], 0], 'no chat store: the chat shows, no timer');
  } finally { React.useEffect = layout; [globalThis.setTimeout, globalThis.clearTimeout] = timer; hooks = []; pending = []; }

  // A page reload with Damon open: the seats of the cards and of the status panel use the id of the last page until the Host
  // answers; every other reader waits. Another answer corrects the saved id, and none removes it.
  const oldFetch = globalThis.fetch; let reply = () => Response.json({ sessionId: 'damon' });
  globalThis.fetch = async () => reply();
  try {
    mem.delete(ASSISTANT_ID_KEY); let s = createAssistantStatus(); assert.deepEqual([s.getSnapshot(), s.seat.getSnapshot()], [null, null], 'a new browser: no id');
    await s.refresh(); assert.deepEqual([s.getSnapshot(), s.seat.getSnapshot(), mem.get(ASSISTANT_ID_KEY)], ['damon', 'damon', 'damon'], 'the answer is saved');
    s = createAssistantStatus(); let told = 0; s.seat.subscribe(() => { told++; });
    assert.deepEqual([s.getSnapshot(), s.seat.getSnapshot()], [null, 'damon'], 'the next page: only the seats have the id');
    reply = () => { throw Error('offline'); }; await s.refresh(); assert.deepEqual([s.getSnapshot(), s.seat.getSnapshot(), told], [null, 'damon', 0], 'no answer: as before');
    reply = () => Response.json({ sessionId: 'damon' }); await s.refresh(); assert.deepEqual([s.getSnapshot(), s.seat.getSnapshot(), told], ['damon', 'damon', 1], 'the same id: every reader has it');
    s = createAssistantStatus(); reply = () => Response.json({ sessionId: 'damon-2' }); await s.refresh(); assert.deepEqual([s.seat.getSnapshot(), mem.get(ASSISTANT_ID_KEY)], ['damon-2', 'damon-2'], 'another Damon chat: corrected');
    // An error answer (HTTP 503) turns the features off on this page, as before, and keeps the saved id for the next page.
    s = createAssistantStatus(); reply = () => new Response('', { status: 503 }); await s.refresh(); assert.deepEqual([s.getSnapshot(), s.seat.getSnapshot(), mem.get(ASSISTANT_ID_KEY)], [null, null, 'damon-2'], 'an error answer: the saved id stays');
    reply = () => Response.json({ sessionId: null }); await s.refresh(); assert.equal(mem.has(ASSISTANT_ID_KEY), false, 'then the Host says off: the saved id goes'); mem.set(ASSISTANT_ID_KEY, 'damon-2');
    s = createAssistantStatus(); reply = () => Response.json({ sessionId: null }); await s.refresh(); assert.deepEqual([s.seat.getSnapshot(), mem.has(ASSISTANT_ID_KEY)], [null, false], 'Assistant is off: the saved id goes');
    s.set('damon-3'); assert.equal(mem.get(ASSISTANT_ID_KEY), 'damon-3', 'New Damon chat saves its id');
    const storage = globalThis.localStorage; const blocked = () => { throw Error('blocked'); }; globalThis.localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
    try { s = createAssistantStatus(); s.set('x'); s.set(null); assert.equal(s.seat.getSnapshot(), null, 'blocked storage: no throw'); } finally { globalThis.localStorage = storage; }
  } finally { globalThis.fetch = oldFetch; mem.delete(ASSISTANT_ID_KEY); }
  assert.equal(src.match(/status: assistantStatus\.seat,/g)?.length, 2, 'structure: only the seats of the cards and of the status panel read the saved id');
}

// Opening the feed animates no existing card, even when the Host's answer is ready before dsh 0.3 publishes its first
// chat window (an empty snapshot while the history opens), and a genuinely appended reply still enters once.
{
  const seeded = [step(1, 0, 10, [txt('**Eski birinci.**')]), tail(1, 10), step(2, 0, 20, [txt('**Eski ikinci.**')]), tail(2, 20)];
  let snap = chatOf([]); let open = { hasMore: false, loadingOlder: false, openState: 'loading' };
  const source = { getSnapshot: () => snap, subscribe: () => () => {} };
  const session = { subscribe: () => () => {}, getSnapshot: () => open };
  const flag = (v) => ({ subscribe: () => () => {}, getSnapshot: () => v, set() {} });
  const scroll = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, bottom: 600 }), querySelector: () => null };
  const host = { querySelector: (q) => (q === '[data-conversation-scroll]' ? scroll : null), getBoundingClientRect: () => ({ left: 0, top: 0 }), setAttribute() {}, removeAttribute() {} };
  const props = { sessionId: 'opening', host, shown: flag(false), statusSeats: { subscribe: () => () => {}, getSnapshot: () => new Map() }, offers: { subscribe: () => () => {}, of: () => undefined, choiceOf: () => undefined }, picks: {}, locale: () => 'tr', t: (k) => k, historyOf: () => session,
    replies: { chatOf: () => source, rollback: { subscribe: () => () => {}, of: () => ({ withdrawn: [], inherited: 0 }) }, check: { ask() {}, subscribe: () => () => {}, ready: () => true, failures: () => 0 }, read: { subscribe: () => () => {}, of: () => undefined, start() {}, mark() {}, all() {} } } };
  const timer = [globalThis.setTimeout, globalThis.clearTimeout]; const timers = []; const marks = new Map();
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; }; globalThis.clearTimeout = () => {};
  const article = (key) => { if (!marks.has(key)) { const attrs = new Map(); marks.set(key, { attrs, getAttribute: (k) => (k === 'data-reply-key' ? key : attrs.get(k) ?? null), setAttribute: (k) => attrs.set(k, ''), removeAttribute: (k) => attrs.delete(k) }); } return marks.get(key); };
  const entered = () => [...marks].filter(([, a]) => a.attrs.has('data-reply-enter')).map(([key]) => key);
  let current = [];
  const feedEl = { scrollTop: 0, scrollHeight: 900, querySelectorAll: () => current.map(article) };
  hooks = []; hi = 0; pending = [];
  const render = () => { for (let n = 0; n < 8; n++) { hi = 0; const out = ReplyFeed(props); current = find(out, (x) => x.t === ReplyCard).map((x) => x.p.card.key); const section = find(out, (x) => x.t === 'section')[0]; if (section !== undefined) section.p.ref.current = feedEl; const run = pending; pending = []; for (const f of run) f(); if (run.length === 0) return out; } throw Error('no stable draw'); };
  try {
    render();
    assert.deepEqual(current, [], 'dsh has not opened its window yet');
    snap = chatOf(seeded); render();
    assert.deepEqual([current, entered()], [['10:0', '20:0'], []], 'the first window of existing cards stays still');
    open = { ...open, openState: 'open' }; render();
    assert.deepEqual([current, entered(), timers.length], [['10:0', '20:0'], [], 0], 'history settling does not replay the entrance');
    snap = chatOf([...seeded, step(3, 0, 30, [txt('**Yeni yanıt.**')]), tail(3, 30)]); render();
    assert.deepEqual([current, entered(), timers.map((t) => t.ms)], [['10:0', '20:0', '30:0'], ['30:0'], [260]], 'only the genuinely appended reply enters once');
    timers[0].fn();
    assert.deepEqual(entered(), [], 'the entrance mark is removed after 260 ms');
    render();
    assert.deepEqual([entered(), timers.length], [[], 1], 'another draw starts no entrance');
    // A settled empty chat is a real baseline: its first reply is appended, not an existing card of a window still opening.
    snap = chatOf([]); open = { hasMore: false, loadingOlder: false, openState: 'open' }; marks.clear(); hooks = []; pending = [];
    render();
    snap = chatOf([step(1, 0, 10, [txt('**İlk yanıt.**')]), tail(1, 10)]); render();
    assert.deepEqual([current, entered()], [['10:0'], ['10:0']], 'the first reply of a settled empty chat enters');
  } finally { [globalThis.setTimeout, globalThis.clearTimeout] = timer; hooks = []; pending = []; }
}

// Images in a card (Furkan, 2026-11-26: "kartlara görüntüler gelmiyor düzelt"): dsh's Markdown asks `pathImages` for a
// local destination; the card answers dsh's own file route (api/file?path=), as dsh's chat view does, for an image file only.
{
  const base = 'http://127.0.0.1:52053/';
  const abs = '/Users/demo/Damon/Belgeler/Composer Plus/guncellemeler/ilk görünüm 3.png'; // spaces, written in angle brackets
  const url = new URL(replyImageUrl(abs, '/Users/demo/Assistant', base));
  assert.deepEqual([url.origin + url.pathname, url.searchParams.get('path'), [...url.searchParams.keys()]], ['http://127.0.0.1:52053/api/file', abs, ['path']], 'an absolute path with spaces: dsh\'s file route');
  assert.equal(new URL(replyImageUrl('/a/b%20c.png?x=1#y', undefined, base)).searchParams.get('path'), '/a/b c.png', 'decoded once, without ?query and #fragment (as dsh)');
  assert.equal(new URL(replyImageUrl('resim/a.png', '/Users/demo/Assistant/', base)).searchParams.get('path'), '/Users/demo/Assistant/resim/a.png', 'a relative path: in the chat\'s folder');
  assert.equal(new URL(replyImageUrl('./b.JPG', 'C:\\work\\damon', base)).searchParams.get('path'), 'C:\\work\\damon\\b.JPG', 'a Windows folder keeps its separator');
  assert.equal(replyImageUrl('/a/b.webp', '/x', 'dsh-app://app/'), 'dsh-app://app/api/file?path=%2Fa%2Fb.webp', 'the Desktop app\'s base');
  for (const ext of ['png', 'jpg', 'jpeg', 'webp', 'gif']) assert.ok(replyImageUrl(`/a/b.${ext}`, '/x', base), `.${ext} is an image`);
  for (const [value, cwd, why] of [['/a/rapor.pdf', '/x', 'a .pdf'], ['/Users/demo/.ssh/id_rsa', '/x', 'a key file'], ['/a/notes.md', '/x', 'a .md'], ['/a/x.svg', '/x', 'an .svg'],
    ['resim/a.png', undefined, 'a relative path without a folder'], ['//server/share/a.png', '/x', 'a // network path'], ['/a/b\nc.png', '/x', 'a control character'], ['/a/%E0%A4.png', '/x', 'a broken escape'],
    ['file:///a/b.png', '/x', 'a file: URL (review 10)'], ['smb://h/a.png', '/x', 'an smb: URL'], ['data:image/png;base64,AA.png', '/x', 'a data: URL'], ['x:y.png', '/x', 'another scheme']]) {
    assert.equal(replyImageUrl(value, cwd, base), undefined, `no image: ${why}`);
  }
  assert.equal(replyImageUrl('/a/b.png', '/x', 'file:///index.html'), undefined, 'no file route on another base');
  // The card gives dsh's MarkdownText the resolver of its chat's folder (one object per folder: MarkdownText memoizes by it).
  const own = pathImagesOf('/Users/demo/Assistant');
  assert.equal(own, pathImagesOf('/Users/demo/Assistant'), 'the same object at the next draw');
  globalThis.document.baseURI = base;
  assert.equal(new URL(own.resolve(abs)).searchParams.get('path'), abs, 'the resolver reads the page\'s base');
  assert.equal(new URL(own.resolve('resim/a.png')).searchParams.get('path'), '/Users/demo/Assistant/resim/a.png', 'and the chat\'s folder');
  assert.equal(own.resolve('/a/rapor.pdf'), undefined, 'a .pdf stays its alt text');
  delete globalThis.document.baseURI;
  assert.match(src, /React\.createElement\(primitives\.MarkdownText, \{ text, pathImages: pathImagesOf\(cwd\), labels: mdLabelsOf\(t\) \}\)/, 'structure: the card passes the resolver and the stable labels to dsh\'s Markdown');
  assert.equal(replyParts(`**Resim.** Bak:\n\n![İlk görünüm](<${abs}>)`).body, `Bak:\n\n![İlk görünüm](<${abs}>)`, 'the image line stays in the card body');
  // Review 1: a reply (or a topic) that starts with an image keeps the image; it is no title ("!İlk görünüm" before).
  // Review 2: also an image after text on the first line (a sentence, a heading, a plain line).
  // Review 3: alt text with ". ", "! " or "? " (the first sentence ends inside the image).
  for (const first of [`![İlk görünüm](<${abs}>)`, `![İlk görünüm](<${abs}>) Sonra metin.`, `Ekran görüntüsü: ![a](</a/b.png>)`, `# Durum ![x](</a/b.png>)`, `Görünüm ![x](</a/b.png>) hazır.`,
    '![Adım 1. Giriş ekranı](</a/b.png>)', '![Dikkat! Hata](</a/b.png>)', 'Bak: ![Neden? Bu](</a/b.png>)']) {
    const p = replyParts(`${first}\n\nMetin burada.`);
    assert.deepEqual([p.title, p.body], ['', `${first}\n\nMetin burada.`], `an image in the first line: no title, the image in the body (${first})`);
  }
  const boldFirst = replyParts('**Başlık** ![x](</a/b.png>)\n\nMetin.');
  assert.deepEqual([boldFirst.title, boldFirst.body], ['Başlık', '![x](</a/b.png>)\n\nMetin.'], 'a bold title keeps its title; the image goes to the body');
  // Review 4: an image on the "Senden:" line or in a [!DETAILS] summary is not lost in plain text.
  const youImg = replyParts('**Başlık**\n\nSenden: şu ekrana bak ![Ekran](</a/b.png>)\n\nMetin.');
  assert.deepEqual([youImg.forYou, youImg.body], ['', 'Senden: şu ekrana bak ![Ekran](</a/b.png>)\n\nMetin.'], 'a Senden line with an image stays in the body');
  assert.equal(replyParts('**Başlık**\n\nSenden: rapora bak.').forYou, 'rapora bak.', 'a Senden line without an image is still the action line');
  const boldYou = replyParts('**Senden:** şu ekrana bak ![x](</a/b.png>)\n\nMetin.');
  // (The next line is the title, as for the same reply without the image on origin/main: "**Senden:** bak\n\nMetin." gives "Metin.")
  assert.deepEqual([boldYou.title, boldYou.forYou, boldYou.asks, boldYou.body], ['Metin.', '', true, '**Senden:** şu ekrana bak ![x](</a/b.png>)'], 'a bold Senden line with an image is no title (review 5)');
  // Review 6: a title after a Senden line with an image is still the title, as without the image.
  const youFirst = replyParts('Senden: bak ![x](</a/b.png>)\n\n**Başlık**\n\nMetin.');
  assert.deepEqual([youFirst.title, youFirst.body], ['Başlık', 'Senden: bak ![x](</a/b.png>)\n\nMetin.'], 'the title after a Senden line with an image');
  assert.equal(replyParts('Senden: bak\n\n**Başlık**\n\nMetin.').title, 'Başlık', 'the same reply without the image');
  // Review 7: only the first Senden line counts (a second one stays in the body), and "![" in inline code is no image.
  const twoYou = replyParts('**Rapor hazır.**\n\nSenden: şu ekrana bak ![a](</a/a.png>)\nSenden: sonra raporu onayla.');
  assert.deepEqual([twoYou.forYou, twoYou.body], ['', 'Senden: şu ekrana bak ![a](</a/a.png>)\nSenden: sonra raporu onayla.'], 'a second Senden line is no action line');
  assert.equal(replyParts('**Kartlarda `![alt](<yol>)` görüntüleri görünüyor.** Test geçti.').title, 'Kartlarda !alt görüntüleri görünüyor.', '"![" in inline code keeps the title');
  assert.equal(replyParts('**Başlık**\n\nSenden: `![alt](<yol>)` biçimiyle yaz.').forYou, '!alt biçimiyle yaz.', '"![" in inline code keeps the action line');
  // Review 8: a code span between "!" and "[" makes no "![" (origin/main's title); backtick runs pair by length.
  assert.equal(replyParts('Bitti!`npm test`[log](u)').title, 'Bitti!npm testlog', 'no "![" in the text: the title as before');
  assert.equal(replyParts('Bak `` ![a](</p.png>) `y` tamam').title, '', 'a real image between unequal backtick runs: no title');
  assert.equal(replyParts('``a ` ![x](y)`` tamam').title, 'a  !x tamam', 'one code span with "![" inside: the title stays');
  assert.equal(replyParts('\\`![x](</a/b.png>)\\` sonra').title, '', 'an escaped backtick opens no code span: the image is no title (review 9)');
  assert.deepEqual(replyParts('**Başlık**\n\n> [!DETAILS] ![x](</a/b.png>)\n> gövde').details, [{ summary: '', body: '![x](</a/b.png>)\n\ngövde' }], 'an image in a DETAILS summary goes to its text');
  const l1 = mdLabelsOf((k) => `tr:${k}`); const l2 = mdLabelsOf((k) => `de:${k}`);
  assert.ok(l1 !== l2 && l2.code.copyLabel === 'de:board.copy' && l2.footnotes === 'de:board.footnotes', 'a new language: a new labels object with its texts');
  assert.equal(mdLabelsOf((k) => k), mdLabelsOf((k) => k), 'one labels object per language (MarkdownText memoizes by it)');
  assert.equal(replyImageUrl('/a/b.png', '/x', undefined), undefined, 'no base: no image, no throw (review 1)');
  for (const re of [/ReplyCard, \{ key: card\.key, card, sessionId, cwd,/, /ReplyCard, \{ card: rc, sessionId, cwd,/]) assert.match(src, re, 'structure: the feed and the canvas give the card the chat folder');
}

// The texts: replies.loadEarlier is our language packs' copy of dsh's chat.loadOlder (the label when dsh has no text).
for (const f of ['de', 'es', 'fr', 'hi', 'id', 'ja', 'ko', 'pt-BR', 'ru', 'tr', 'vi']) {
  const pack = JSON.parse(read(`locales/${f}.json`));
  assert.equal(pack['dsh-composer-plus']['replies.loadEarlier'], pack.chat['chat.loadOlder'], `${f}: the copy`);
}
assert.match(src, /'replies\.loadEarlier': 'Load earlier',/, 'en'); assert.match(src, /'replies\.loadEarlier': '加载更早',/, 'zh');
assert.match(src, /loadOlder: \(\) => chatTextOf\(ctx\.locale, 'chat\.loadOlder'\)/, "the feed asks dsh's chat dictionary");

// The feature: its switch, Settings screenshot, category, chat toggle key.
assert.match(src, /const FEATURES = \[[^\]]*'assistantReplyCards'/, 'its own switch'); assert.match(src, /const SHOT_OF = \{[^}]*assistantReplyCards: 'assistantReplyCards'/, 'its screenshot');
assert.match(src, /assistant: \[[^\]]*'assistantReplyCards'\]/, 'in the Assistant category'); assert.ok(!/const OFF_BY_DEFAULT = \[[^\]]*'assistantReplyCards'/.test(src), 'on by default');
assert.equal(REPLY_SHOWN_KEY, 'dsh-composer-plus.assistant-chat-shown');
// One table for the read marks and the pages, the Mac and Tether (test/fixtures/reply-read.json; Tether:
// testReplyReadMatchesTheMac). Tether's port reads the same cases; this side checks that the table is the Mac's rule.
{
  const table = JSON.parse(read('test/fixtures/reply-read.json'));
  for (const c of table.read) assert.deepEqual(markReplies(c.mark, c.ids, c.cards), c.want, `read table: ${c.name}`);
  for (const c of table.unread) assert.equal(replyUnread(c.mark ?? undefined, c.card), c.want, `unread table: ${c.name}`);
  for (const c of table.pages) {
    const p = replyPage(c.seqs.map((seq) => ({ seq })), c.floor, (x) => c.unread.includes(x.seq));
    assert.deepEqual({ ...(Number.isFinite(p.cut) ? { cut: p.cut } : {}), shown: p.shown.length, held: p.held, older: p.older, next: p.next, more: p.more }, c.want, `page table: ${c.name}`);
  }
  assert.ok(table.read.length >= 6 && table.unread.length >= 6 && table.pages.length >= 8, 'the table covers topics, floors, caps and held cards');
}

console.log('reply-cards: ok');
