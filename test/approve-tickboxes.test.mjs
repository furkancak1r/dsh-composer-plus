// Approval tick boxes: safe sentences of one answer are ticked first and sent together as one message, each with its
// own token line. Sensitive work keeps its own block and its own button. The store checks every selection again.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__at = { parseApprovals, parseOptions, approvalTokenOf, approvalTokenFor, approvalNeverJoined, approvalChoices, approvalJoin, ApproveButtons, ApprovalGroup, ReplyCard, StatusPanel, createOptionPicks, createCardOffers, createRollbackCheck, createTodos, chatOffer, APPROVAL_MAX, approvable };\n    ${ANCHOR}`));

let cur;
const React = { Fragment: 'F', createElement: (t, p, ...c) => (typeof t === 'function' ? t(p ?? {}) : { t, p: p ?? {}, c }),
  useState: (v) => { const i = cur.si++; const s = cur.state; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v;
    return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }]; },
  useMemo: (factory) => factory(), useRef: (v) => { const i = cur.ri++; return cur.refs[i] ??= { current: v }; },
  useSyncExternalStore: (sub, get) => get(), useLayoutEffect: () => {},
  useEffect: (f, deps) => { const i = cur.ei++; const old = cur.deps[i];
    if (old !== undefined && deps !== undefined && deps.length === old.length && deps.every((d, k) => Object.is(d, old[k]))) return;
    const off = cur.cleanups[i]; cur.cleanups[i] = undefined; off?.(); cur.deps[i] = deps ?? []; const next = f(); cur.cleanups[i] = typeof next === 'function' ? next : undefined; } };
const mount = (C, props) => { const inst = { state: [], refs: [], deps: [], cleanups: [] };
  return { render: () => { cur = inst; inst.si = 0; inst.ri = 0; inst.ei = 0; return C(props); }, unmount: () => { for (const off of inst.cleanups) off?.(); inst.cleanups = []; } }; };
const plugin = mod.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (el, host) => ({ portal: el, host }) } : {}));
void plugin;
const { parseApprovals, approvalTokenOf, approvalTokenFor, approvalNeverJoined, approvalChoices, approvalJoin, ApproveButtons, ApprovalGroup, ReplyCard, StatusPanel, createOptionPicks, createCardOffers, createRollbackCheck, createTodos, chatOffer, APPROVAL_MAX, approvable } = globalThis.__at;

const walk = (n, pred, out = []) => { if (Array.isArray(n)) { for (const x of n) walk(x, pred, out); return out; } if (n === null || typeof n !== 'object') return out; if (pred(n)) out.push(n); for (const x of n.c ?? []) walk(x, pred, out); return out; };
const texts = (n) => (Array.isArray(n) ? n.flatMap(texts) : n === null || n === undefined || n === false ? [] : typeof n !== 'object' ? [String(n)] : (n.c ?? []).flatMap(texts));
const t = (k, p) => (p === undefined ? k : `${k}:${JSON.stringify(p)}`);
const block = (body) => `Ready.\n\n\`\`\`onay\n${body}\n\`\`\`\n`;
const A = 'Onaylıyorum: demo-app dalını main ile birleştir.';
const B = 'Onaylıyorum: testleri çalıştır.';
const C = 'Onaylıyorum: README dosyasını güncelle.';
const LIVE = 'Onaylıyorum: canlı sunucuya deploy et.';
const DELETE = 'Onaylıyorum: eski dalı sil.';
const DB = 'Onaylıyorum: test veritabanında kaydı güncelle.';
const PUBLISH = 'Onaylıyorum: npm publish çalıştır.';
const MESSAGE = 'Onaylıyorum: ekibe mesaj gönder.';
const parsed = (...bodies) => parseApprovals(bodies.map(block).join('\n'));

// --- Token line, parser shape and the five-block limit ---
assert.deepEqual(approvalTokenOf(A), { sentence: A, tokenLine: null });
const TOKEN_A = 'onay-jetonu: 2026-12-27-cp-abc-1';
assert.deepEqual(approvalTokenOf(`${A}\n${TOKEN_A}`), { sentence: A, tokenLine: TOKEN_A });
assert.equal(approvalTokenOf(`${A}\nonay-jetonu: iki kelime`), null, 'a malformed token line is never joined');
assert.equal(approvalTokenOf('onay-jetonu: 2026-12-27-cp-abc-1'), null, 'a token alone is no sentence');
const tokenized = parsed(A, `${C}\n${TOKEN_A}`);
assert.equal(tokenized.length, 2);
assert.deepEqual(tokenized[0], { n: 1, label: A, text: A, message: A }, 'an untokenized block keeps the old shape');
assert.deepEqual(tokenized[1], { n: 2, label: C, text: `${C}\n${TOKEN_A}`, message: `${C}\n${TOKEN_A}`, sentence: C }, 'the label and visible sentence hide the token line');
assert.deepEqual(parseApprovals(`${block(A)}${block(`${C}\nonay-jetonu: iki kelime`)}`).map((o) => o.sentence), [undefined, undefined], 'malformed token text stays a single approval, never a group member');
assert.equal(parsed(A, B, C, LIVE, DELETE).length, 5, 'five blocks are offered');
assert.deepEqual(parsed(A, B, C, LIVE, DELETE, PUBLISH), [], 'six blocks offer no card at all');

// --- Who can be joined: never live, database, release, removal or a message to a person ---
for (const text of [LIVE, 'Onaylıyorum: production ayarını değiştir.', 'Onaylıyorum: SAP kaydını güncelle.', DB, 'Onaylıyorum: SQL INSERT çalıştır.', 'Onaylıyorum: tabloyu temizle.', PUBLISH, 'Onaylıyorum: yeni sürümü yayınla.', DELETE, 'Onaylıyorum: klasörü kaldır.', 'Onaylıyorum: dosyayı arşivle.', MESSAGE, 'Onaylıyorum: müşteriye e-posta at.', 'Onaylıyorum: ekibe bildirim gönder.']) {
  assert.equal(approvalNeverJoined(text), true, `never joined: ${text}`);
}
for (const text of [A, B, C, 'Onaylıyorum: testleri çalıştır ve raporu güncelle.']) assert.equal(approvalNeverJoined(text), false, `safe: ${text}`);
const three = parsed(A, B, C);
assert.deepEqual(approvalChoices(three).group.map((o) => o.n), [1, 2, 3], 'three safe blocks: one group of three');
assert.deepEqual(approvalChoices(parsed(A)).group, [], 'one safe block keeps its single button');
assert.deepEqual(approvalChoices(parsed(A)).singles.map((o) => o.message), [A]);
const mixed = parsed(A, LIVE, B, DELETE);
const mixedChoices = approvalChoices(mixed);
assert.deepEqual(mixedChoices.group.map((o) => o.n), [1, 3], 'only safe blocks enter the group');
assert.deepEqual(mixedChoices.singles.map((o) => o.n), [2, 4], 'sensitive blocks keep their own buttons');
assert.deepEqual(approvalChoices(parsed(A, PUBLISH, DB, MESSAGE)).group, [], 'one safe block never forms a group around sensitive blocks');
assert.deepEqual(approvalChoices(parsed(LIVE, DELETE)).singles.map((o) => o.n), [1, 2], 'all sensitive: all own buttons');
const tokenMalformed = parsed(A, `${C}\nonay-jetonu: iki kelime`);
assert.deepEqual(approvalChoices(tokenMalformed).group.map((o) => o.n), [], 'a malformed token block cannot join a group');
assert.deepEqual(approvalChoices(tokenMalformed).singles.map((o) => o.n), [1, 2], 'with only one joinable block, both keep own buttons');

// --- The joined message: only ticked sentences, each followed by its own token line, at most 500 characters ---
const DAY = '2026-12-27';
const joined = approvalJoin(three, [1, 3], DAY);
assert.equal(joined.ok, true);
assert.equal(joined.message, `${A}\n${approvalTokenFor(A, 1, DAY)}\n${C}\n${approvalTokenFor(C, 3, DAY)}`);
assert.equal(joined.message.includes(B), false, 'the unticked sentence is not sent');
assert.equal(joined.message.split('\n').filter((line) => line.startsWith('onay-jetonu:')).length, 2, 'each ticked sentence has its own token line');
assert.equal(approvable(joined.message), true, 'the whole message passes the existing approval check');
assert.equal(approvalJoin(three, [1, 3], DAY).message, joined.message, 'a redraw gives the same message and tokens');
assert.notEqual(approvalJoin(three, [1, 3], '2026-12-28').message, joined.message, 'a new day gives a new dated token');
assert.match(approvalTokenFor(A, 1, DAY), /^onay-jetonu: \d{4}-\d{2}-\d{2}-cp-[a-f0-9]{16}-\d+$/, 'the stable token has the dated token shape');
const existing = approvalTokenOf(approvalJoin(tokenized, [1, 2], DAY).message);
assert.equal(approvalJoin(tokenized, [1, 2], DAY).message, `${A}\n${approvalTokenFor(A, 1, DAY)}\n${C}\n${TOKEN_A}`, 'an existing token line is kept exactly');
assert.equal(existing.sentence, `${A}\n${approvalTokenFor(A, 1, DAY)}\n${C}`, 'the last token line is read last');
for (const [ns, reason] of [[[], 'none'], [[1, 1], 'invalid'], [[9], 'invalid'], [[1.5], 'invalid'], [[1, 2], 'invalid'], [['1'], 'invalid']]) {
  assert.deepEqual(approvalJoin(mixed, ns, DAY), { ok: false, reason }, `refused selection: ${JSON.stringify(ns)}`);
}
assert.equal(approvalJoin(three, [1, 2, 3], DAY).message.includes(LIVE), false);
const LONG_A = `Onaylıyorum: ${'a'.repeat(225)}`;
const LONG_B = `Onaylıyorum: ${'b'.repeat(225)}`;
const longOptions = parsed(LONG_A, LONG_B);
assert.equal(approvalJoin(longOptions, [1], DAY).ok, true, 'one long sentence fits');
const longJoin = approvalJoin(longOptions, [1, 2], DAY);
assert.equal(longJoin.ok, false); assert.equal(longJoin.reason, 'long'); assert.ok(longJoin.length > APPROVAL_MAX);
assert.equal(approvable(joined.message.slice(0, APPROVAL_MAX - 1) + 'x'), true, 'control: a message under the limit passes');
const OVER = `Onaylıyorum: ${'o'.repeat(444)}`;
const over = `${OVER}\n${approvalTokenFor(OVER, 1, DAY)}`;
assert.ok(over.length > APPROVAL_MAX && OVER.length <= APPROVAL_MAX && parsed(over).length === 0 && approvalJoin(parsed(over), [1], DAY).ok === false, 'a block over the limit stays refused, also with a token line');
const near = `Onaylıyorum: ${'n'.repeat(442)}`;
const nearShort = 'Onaylıyorum: kısa iş.';
const nearGroup = parsed(near, nearShort);
assert.equal(approvalJoin(nearGroup, [1, 2], DAY).reason, 'long', 'a block under 500 characters can still be too long with its token and a second sentence');
assert.equal(approvalJoin(nearGroup, [1], DAY).reason, 'long', 'even one sentence with its generated token is refused over the limit');
assert.equal(approvalJoin(nearGroup, [2], DAY).ok, true, 'the short sentence alone fits');

// --- Store: one send, busy guard, failure retry, direct pick of a grouped block refused ---
const offerOf = (options, seq = 10, latest = 1) => ({ seq, latest, options: options.map((o) => ({ ...o, from: seq })) });
const sent = []; let gate = null; let failNext = false;
// No pause after a send (0): these checks send again at once. test/pending-approvals.test.mjs checks the pause.
const picks = createOptionPicks(async (id, text) => { sent.push([id, text]); if (gate) await gate; if (failNext) { failNext = false; throw new Error('send failed'); } }, 0);
const multiOffer = offerOf(three);
(async () => {
  assert.equal(await picks.approve('s', multiOffer, []), false, 'empty: nothing sent');
  assert.equal(await picks.approve('s', multiOffer, [1, 4]), false, 'a number that is not in the group: nothing sent');
  assert.equal(await picks.approve('s', multiOffer, [1, 1]), false, 'a repeated number: nothing sent');
  assert.equal(sent.length, 0);
  const mixedOffer = offerOf(mixed);
  assert.equal(await picks.approve('s', mixedOffer, [1, 2]), false, 'a sensitive block in the selection: nothing sent');
  assert.equal(await picks.approve('s', mixedOffer, [1, 2, 3]), false, 'the sensitive block is not in the accept set for this mixed offer');
  assert.equal(picks.of('s').error, null, 'a refused selection does not touch the error or busy state');
  assert.equal(sent.length, 0);
  assert.equal(await picks.pick('s', mixedOffer, 1), false, 'a safe block inside the tick-box group cannot be sent alone through pick');
  assert.equal(sent.length, 0);
  let openGate;
  gate = new Promise((resolve) => { openGate = resolve; });
  const first = picks.approve('s', mixedOffer, [1, 3]);
  const second = picks.approve('s', mixedOffer, [1]);
  assert.equal(picks.of('s').busy, true);
  openGate(); gate = null;
  assert.equal(await first, true);
  assert.equal(await second, false, 'a second send while the first runs is refused');
  assert.deepEqual(sent, [['s', approvalJoin(mixed, [1, 3], undefined).message]], 'one message with only the ticked safe sentences');
  assert.equal(await picks.approve('s', mixedOffer, [1]), false, 'the same answer cannot be sent again');
  assert.equal(sent.length, 1);
  const next = offerOf(parsed(A, B), 20, 2);
  failNext = true;
  assert.equal(await picks.approve('s', next, [1, 2]), false, 'a failed send returns false');
  assert.equal(picks.of('s').busy, false); assert.match(picks.of('s').error, /send failed/);
  assert.equal(await picks.approve('s', next, [1, 2]), true, 'retry works and clears the error');
  assert.equal(picks.of('s').error, null);
  assert.equal(sent.length, 3, 'two mixed sends and one retried send');
  const single = offerOf(parsed(LIVE));
  assert.equal(await picks.pick('t', single, 1), true, 'a sensitive single block keeps the exact old send path');
  assert.deepEqual(sent.at(-1), ['t', LIVE]);
  assert.equal(await picks.approve('t', single, [1]), false, 'a single sensitive block cannot be sent through approve');

  // --- ApproveButtons under an answer: all safe blocks ticked first; one button; unticked text is never sent ---
  const user = (seq) => ({ kind: 'user', anchorSeq: seq, data: { seq } });
  const tail = (turn, seq, text) => ({ kind: 'turn-tail', anchorSeq: seq, data: { turn, seq: seq + 1, closing: { status: 'settled', turn, blocks: [{ kind: 'text', text }], finalNode: { seq } } } });
  const chat = (...nodes) => ({ nodes: new Map(nodes.map((n, i) => [`k${i}`, n])) });
  let view = chat(user(100), tail(1, 110, block(A) + block(B) + block(C)));
  const session = { blank: false, running: false, subagent: null, removed: false };
  const input = { phase: 'plain', draft: '', attachmentIds: [] };
  const rb = { spans: [], withdrawn: [], rewind: false, busy: false, error: null, redo: null, inherited: 0 };
  const rollback = { of: () => rb, subscribe: () => () => {} };
  const props = { sessionId: 'A', seq: 110, turn: {}, picks, check: createRollbackCheck(async () => true), rollback, t,
    useSession: (sel) => sel(session), useInput: (sel) => sel(input), useChat: (sel) => sel(view) };
  const cell = mount(ApproveButtons, props);
  assert.equal(cell.render(), null, 'nothing before the Host answers the rollback question');
  await new Promise((resolve) => setTimeout(resolve, 0));
  let tree = cell.render();
  let boxes = walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox');
  assert.ok(boxes.length > 0, `one tick box per safe sentence; tree=${JSON.stringify(tree, (k, v) => (k === 'p' ? { ...v, onSubmit: undefined } : v)).slice(0, 500)} offer=${JSON.stringify(chatOffer(view, [], 0, parseApprovals))} picks=${JSON.stringify(picks.of('A'))}`);
  assert.equal(boxes.length, 3, 'one tick box per safe sentence');
  assert.deepEqual(boxes.map((b) => b.p.checked), [true, true, true], 'all ticked first');
  assert.deepEqual(boxes.map((b) => texts(b)), [[], [], []]);
  assert.deepEqual(texts(tree).filter((x) => x === A || x === B || x === C), [A, B, C], 'the whole sentence is visible beside each tick box');
  let buttons = walk(tree, (n) => n.t === 'button');
  assert.equal(buttons.length, 1, 'one send button for the group');
  assert.equal(buttons[0].p.disabled, false);
  boxes[1].p.onChange({ target: { checked: false } });
  tree = cell.render();
  boxes = walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox');
  assert.deepEqual(boxes.map((b) => b.p.checked), [true, false, true], 'an unticked sentence stays local');
  assert.equal(sent.length, 4, 'ticking alone sends nothing');
  const beforeSend = sent.length;
  walk(tree, (n) => typeof n.p?.onSubmit === 'function')[0].p.onSubmit({ preventDefault() {} });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(sent.length, beforeSend + 1);
  assert.equal(sent.at(-1)[1], approvalJoin(three, [1, 3], undefined).message, 'one message: only ticked sentences with their own tokens');
  assert.equal(sent.at(-1)[1].includes(B), false);
  // Until 2026-12-29 all controls of the answer went with the send. Now the unticked sentence still waits (Furkan: "sadece
  // birine tıklayabiliyorum"), and one safe sentence has its own button.
  tree = cell.render();
  assert.equal(walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox').length, 0, 'sent: the tick boxes go');
  assert.deepEqual(walk(tree, (n) => n.t === 'button').map((b) => [b.p.title, b.p.disabled]), [[B, false]], 'the unticked sentence stays, as a single button');

  // Empty selection: disabled and explained; no submit.
  view = chat(user(200), tail(2, 210, block(A) + block(B)));
  const cell2 = mount(ApproveButtons, { ...props, seq: 210 });
  cell2.render(); await new Promise((resolve) => setTimeout(resolve, 0));
  tree = cell2.render(); boxes = walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox');
  for (const box of boxes) box.p.onChange({ target: { checked: false } });
  tree = cell2.render();
  buttons = walk(tree, (n) => n.t === 'button' && n.p['data-composer-plus-approve'] === '210');
  assert.equal(buttons[0].p.disabled, true, 'no tick: send is off');
  assert.equal(texts(walk(tree, (n) => n.p?.className === 'cp-ap-why')[0])[0], 'approve.empty');
  const nEmpty = sent.length; walk(tree, (n) => typeof n.p?.onSubmit === 'function')[0].p.onSubmit({ preventDefault() {} }); await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(sent.length, nEmpty, 'an empty selection sends nothing even when submit is called');

  // Too long together: disabled with the length; untick one and it becomes sendable.
  view = chat(user(300), tail(3, 310, block(LONG_A) + block(LONG_B)));
  const cell3 = mount(ApproveButtons, { ...props, seq: 310 });
  cell3.render(); await new Promise((resolve) => setTimeout(resolve, 0));
  tree = cell3.render();
  const longJoinNow = approvalJoin(parsed(LONG_A, LONG_B), [1, 2], undefined);
  buttons = walk(tree, (n) => n.t === 'button');
  assert.equal(buttons[0].p.disabled, true, 'the joined selection over 500 characters is off');
  assert.equal(texts(walk(tree, (n) => n.p?.className === 'cp-ap-why')[0])[0], `approve.long:${JSON.stringify({ length: longJoinNow.length, max: APPROVAL_MAX })}`);
  boxes = walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox');
  boxes[1].p.onChange({ target: { checked: false } });
  tree = cell3.render();
  assert.equal(walk(tree, (n) => n.t === 'button')[0].p.disabled, false, 'one long sentence fits');
  assert.equal(walk(tree, (n) => n.p?.className === 'cp-ap-why').length, 0, 'no warning when the selection fits');
  walk(tree, (n) => typeof n.p?.onSubmit === 'function')[0].p.onSubmit({ preventDefault() {} }); await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(sent.at(-1)[1], `${LONG_A}\n${approvalTokenFor(LONG_A, 1, undefined)}`, 'only the remaining sentence and its token go');

  // Mixed answer: safe group plus a separate button for each sensitive block. No grouping around one safe block.
  view = chat(user(400), tail(4, 410, block(A) + block(LIVE) + block(B) + block(DELETE)));
  const cell4 = mount(ApproveButtons, { ...props, seq: 410 });
  cell4.render(); await new Promise((resolve) => setTimeout(resolve, 0));
  tree = cell4.render();
  assert.equal(walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox').length, 2);
  const own = walk(tree, (n) => n.t === 'button').filter((b) => b.p.className === 'cp-op-btn');
  assert.deepEqual(own.map((b) => b.p.title), [LIVE, DELETE], 'each sensitive block has its own old button');
  assert.equal(walk(tree, (n) => n.p?.className === 'cp-ap-go').length, 1, 'the group has one send button');
  view = chat(user(500), tail(5, 510, block(A) + block(LIVE)));
  const cell5 = mount(ApproveButtons, { ...props, seq: 510 });
  cell5.render(); await new Promise((resolve) => setTimeout(resolve, 0));
  tree = cell5.render();
  assert.equal(walk(tree, (n) => n.t === 'input' && n.p.type === 'checkbox').length, 0, 'one safe block does not form a group');
  assert.deepEqual(walk(tree, (n) => n.t === 'button').map((b) => b.p.title), [A, LIVE], 'both keep single buttons');

  // --- ReplyCard: one tick-box group, not a separate button per safe sentence; old and stacked views unchanged ---
  const body = block(A) + block(B);
  const cardOffer = { seq: 42, latest: 4, options: parsed(A, B).map((o) => ({ ...o, from: 42 })) };
  const replyText = `**Hazır.**\n\n${body}`;
  const card = { kind: 'reply', seq: 42, turn: 4, time: Date.now(), text: replyText };
  const offerNow = { offer: cardOffer, state: { busy: false, error: null }, empty: true };
  const reply = ReplyCard({ card, sessionId: 'R', offerNow, picks, t, lang: 'tr' });
  assert.equal(walk(reply, (n) => n.t === 'input' && n.p.type === 'checkbox').length, 2, 'reply card: two tick boxes');
  assert.equal(walk(reply, (n) => n.p?.['data-composer-plus-approve'] === 'reply').length, 1, 'reply card: one send button, not one per sentence');
  assert.deepEqual(walk(reply, (n) => n.p?.className === 'cp-rc-ok').map((n) => texts(n).filter((x) => x === A || x === B)), [], 'safe sentences are not repeated as separate rows');
  const old = ReplyCard({ card: { ...card, seq: 30 }, sessionId: 'R', offerNow, picks, t, lang: 'tr' });
  assert.equal(walk(old, (n) => n.t === 'input').length, 0, 'an old card has no controls');
  assert.ok(texts(old).includes(A) && texts(old).includes(B), 'an old card shows its sentences as text');
  const stackedReply = ReplyCard({ card, sessionId: 'R', stacked: true, offerNow, picks, t, lang: 'tr' });
  assert.equal(walk(stackedReply, (n) => n.t === 'input' || n.t === 'button').length, 0, 'stacked reply leaves the controls to the Onay card');

  // --- StatusPanel Onay card: the same group with one send button ---
  const offers = createCardOffers();
  offers.set('R', { offer: cardOffer, state: { busy: false, error: null }, empty: true });
  const panelStore = { of: () => Object.freeze({ items: [], tasks: [], projects: [], summary: null, outage: null, at: Date.now(), busy: false, error: null, errorKind: null, refreshing: false, ask: null, shown: false }), subscribe: () => () => {}, load() {}, schedule() {}, away() {} };
  const realSetTimeout = globalThis.setTimeout; globalThis.setTimeout = () => 0;
  let panelCell;
  try {
  panelCell = mount(StatusPanel, { projectsNative: [], knownNative: new Set(), projectId: '', sessionId: 'R', host: {}, store: panelStore, openSession: () => {}, locale: () => 'en', t,
    composer: () => true, notify: () => {}, offers, picks, todos: createTodos(() => ({ ok: true })) });
  const panel = panelCell.render();
  const cardTree = walk(panel, (n) => n.p?.['data-card'] === 'onay' && n.p.role === 'region')[0];
  assert.ok(cardTree, 'the Onay card shows');
  assert.equal(walk(cardTree, (n) => n.t === 'input' && n.p.type === 'checkbox').length, 2);
  assert.equal(walk(cardTree, (n) => n.p?.['data-composer-plus-approve'] === 'card').length, 1, 'one send button in the card');
  assert.equal(walk(cardTree, (n) => n.t === 'button' && n.p.className === 'cp-cs-act' && n.p['data-composer-plus-approve'] === 'card').length, 0, 'no old per-sentence Approve button');
  } finally { globalThis.setTimeout = realSetTimeout; }
  cell.unmount(); cell2.unmount(); cell3.unmount(); cell4.unmount(); cell5.unmount(); panelCell?.unmount();
  console.log('approve tickboxes: parser, join limits, sensitive isolation, store guards, reply and card controls ok');
})().catch((error) => { console.error(error); process.exitCode = 1; });
