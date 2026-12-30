// Several approvals at once (owner, 2026-12-29): a click on one approval ends only that one. The others keep their
// buttons after a reply without a block, another message, a new turn and a reload, under the reply, in the Onay card and
// on the reply cards. test/fixtures/pending-approvals.json is the table that Tether's XCTest reads too.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const { cases } = JSON.parse(readFileSync(new URL('./fixtures/pending-approvals.json', import.meta.url), 'utf8'));
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__pa = { parseApprovals, approvalJoin, ApproveButtons, OnayCodeBlocks, ReplyCard, StatusPanel, createOptionPicks, createCardOffers, createRollbackCheck, createTodos, chatOffer };\n    ${ANCHOR}`));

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
  return () => { cur = inst; inst.si = 0; inst.ri = 0; inst.ei = 0; return C(props); }; };
mod.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (el, host) => ({ portal: el, host }) } : {}));
const { parseApprovals, approvalJoin, ApproveButtons, OnayCodeBlocks, ReplyCard, StatusPanel, createOptionPicks, createCardOffers, createRollbackCheck, createTodos, chatOffer } = globalThis.__pa;

const walk = (n, pred, out = []) => { if (Array.isArray(n)) { for (const x of n) walk(x, pred, out); return out; } if (n === null || typeof n !== 'object') return out; if (pred(n)) out.push(n); for (const x of n.c ?? []) walk(x, pred, out); return out; };
const texts = (n) => (Array.isArray(n) ? n.flatMap(texts) : n === null || n === undefined || n === false ? [] : typeof n !== 'object' ? [String(n)] : (n.c ?? []).flatMap(texts));
const t = (k, p) => (p === undefined ? k : `${k}:${JSON.stringify(p)}`);
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const HOLD = 700; // more than the pause after a send, when a second click of a double click does nothing
const HOUR = 3_600_000;

/** dsh's chat snapshot of a fixture `log`, with the withdrawn spans and the fork offset. */
const build = ({ log, fork, moved }) => {
  let seq = 0; let turn = 0; const nodes = []; const spans = []; const first = [];
  for (const entry of log) {
    first.push(seq + 1);
    if (entry.user !== undefined) { seq += 1; nodes.push({ kind: 'user', anchorSeq: seq, data: { seq, content: [{ type: 'text', text: entry.user }, ...(entry.image ? [{ type: 'image' }] : [])] } }); continue; }
    if (entry.answer === undefined) { seq += 1; spans.push([first[entry.rollback], seq]); continue; }
    turn += 1; seq += 1;
    const blocks = [{ kind: 'text', text: entry.answer }]; const finalNode = { seq, time: Date.now() - (entry.age ?? 1) * HOUR };
    nodes.push({ key: `a${seq}`, kind: 'assistant-step', anchorSeq: seq, data: { status: entry.end === 'running' ? 'running' : 'settled', turn, step: 1, blocks, finalNode: entry.end === 'running' ? undefined : finalNode } });
    seq += 1;
    nodes.push({ kind: 'turn-tail', anchorSeq: seq, data: { turn, seq, closing: { status: { running: 'running', stopped: 'interrupted' }[entry.end] ?? 'settled', turn, blocks, finalNode } } });
  }
  return { chat: { nodes: new Map(nodes.map((n, i) => [`k${i}`, n])) }, spans, from: fork === undefined ? 0 : first[fork], moved: moved === undefined ? 0 : Date.now() - moved * HOUR };
};

const failures = [];
const check = async (name, fn) => { try { await fn(); } catch (error) { failures.push(`${name}\n    ${String(error?.message ?? error).split('\n').join('\n    ')}`); } };

for (const c of cases) {
  await check(`table: ${c.name}`, () => {
    const { chat, spans, from, moved } = build(c); const offer = chatOffer(chat, spans, from, parseApprovals, false, moved);
    assert.deepEqual((offer?.options ?? []).map((o) => o.message), c.pending);
    assert.deepEqual((offer?.options ?? []).map((o) => o.n), c.pending.map((_, i) => i + 1), 'each approval has its own number');
    for (const o of offer?.options ?? []) assert.doesNotMatch(o.message, /^[ \t]*(?:`{3,}|~{3,})/mu, 'no button sends a fence line');
  });
}

/** One chat on screen: its log can grow, and each surface draws again from the same store. */
const screen = (id, log, send = async () => {}, movedAt) => {
  const sent = []; const offers = createCardOffers(); let view = build({ log }); let running = false; let picks; let surfaces;
  let rb = { spans: [], withdrawn: [], rewind: false, busy: false, error: null, redo: null, inherited: 0, moved: 0 };
  const load = () => { // a page load: a new store and new components, the same localStorage
    picks = createOptionPicks(async (sessionId, text) => { sent.push(text); await send(sessionId, text); }, undefined, movedAt);
    const props = { sessionId: id, picks, check: createRollbackCheck(async () => true), rollback: { of: () => rb, subscribe: () => () => {} }, t,
      useSession: (sel) => sel({ blank: false, running, subagent: null, removed: false }), useInput: (sel) => sel({ phase: 'plain', draft: '', attachmentIds: [] }), useChat: (sel) => sel(view.chat) };
    const cells = new Map();
    const board = { of: () => Object.freeze({ items: [], tasks: [], projects: [], summary: null, outage: null, at: Date.now(), busy: false, error: null, errorKind: null, refreshing: false, ask: null, shown: false }), subscribe: () => () => {}, load() {}, schedule() {}, away() {} };
    surfaces = {
      reply: () => { // the buttons under every finished answer of the chat
        const out = [];
        for (const node of view.chat.nodes.values()) {
          if (node.kind !== 'turn-tail' || node.data.closing.status !== 'settled') continue;
          const seq = node.data.closing.finalNode.seq; if (!cells.has(seq)) cells.set(seq, mount(ApproveButtons, { ...props, turn: {}, seq }));
          out.push(cells.get(seq)());
        }
        return out;
      },
      dock: mount(OnayCodeBlocks, { ...props, offers }),
      panel: mount(StatusPanel, { projectsNative: [], knownNative: new Set(), projectId: '', sessionId: id, host: {}, store: board, openSession: () => {}, locale: () => 'en', t, composer: () => true, notify: () => {}, offers, picks, todos: createTodos(() => ({ ok: true })) }),
    };
  };
  load();
  const draw = async () => { surfaces.dock(); surfaces.reply(); await wait(); surfaces.dock(); };
  return {
    sent, draw, picks: () => picks,
    say: async (entry) => { log.push(entry); view = build({ log }); running = entry.end === 'running'; await draw(); },
    move: async (hours) => { rb = { ...rb, moved: Date.now() - hours * HOUR }; await draw(); }, // the Host's `moved` in the rollback store
    replace: async (entry) => { log[log.length - 1] = entry; view = build({ log }); running = false; await draw(); },
    reload: async () => { load(); await draw(); },
    reply: () => surfaces.reply(),
    card: () => { surfaces.dock(); const real = globalThis.setTimeout; globalThis.setTimeout = () => 0; try { return walk(surfaces.panel(), (n) => n.p?.['data-card'] === 'onay' && n.p.role === 'region')[0] ?? null; } finally { globalThis.setTimeout = real; } },
    replyCard: (seq, text) => { surfaces.dock(); return ReplyCard({ card: { kind: 'reply', seq, turn: 1, time: Date.now(), text }, sessionId: id, offerNow: offers.of(id), picks, t, lang: 'tr' }); },
  };
};
/** The approvals with an own button, and the tick boxes, of a drawn surface. */
const buttons = (tree) => walk(tree, (n) => n.t === 'button' && typeof n.p.title === 'string' && (n.p.className === 'cp-op-btn' || n.p['data-composer-plus-approve'] !== undefined));
const boxes = (tree) => walk(tree, (n) => n.t === 'label' && n.p.className === 'cp-ap-row').map((row) => ({ text: texts(row).join(''), box: walk(row, (n) => n.t === 'input')[0] }));
const sendTicked = (tree) => walk(tree, (n) => typeof n.p?.onSubmit === 'function')[0].p.onSubmit({ preventDefault() {} });

const fence = (...bodies) => bodies.map((body) => `\`\`\`onay\n${body}\n\`\`\``).join('\n\n');
const LIVE = 'Onaylıyorum: canlı sunucuya deploy et.'; const PUBLISH = 'Onaylıyorum: npm publish çalıştır.'; const MESSAGE = 'Onaylıyorum: ekibe mesaj gönder.';
const A = 'Onaylıyorum: demo-app dalını main ile birleştir.'; const B = 'Onaylıyorum: testleri çalıştır.'; const C = 'Onaylıyorum: README dosyasını güncelle.'; const D = 'Onaylıyorum: raporu klasöre kaydet.';

for (const [kind, all] of [['without tokens', [LIVE, PUBLISH, MESSAGE]], ['with tokens', [LIVE, PUBLISH, MESSAGE].map((s, i) => `${s}\nonay-jetonu: 2026-12-29-x-${i + 1}`)]]) {
  for (const place of ['reply', 'card']) {
    await check(`three own buttons ${kind}, a click in the ${place === 'card' ? 'Onay card' : 'reply'}`, async () => {
      const [one, two, three] = all; const s = screen(`own-${kind}-${place}`, [{ user: 'Ne var?' }, { answer: `Hazır.\n\n${fence(...all)}` }]); await s.draw();
      const left = (where = 'both') => ({ reply: buttons(s.reply()).map((b) => b.p.title), card: buttons(s.card()).map((b) => b.p.title) })[where];
      assert.deepEqual(left('reply'), all, 'all three under the reply'); assert.deepEqual(left('card'), all, 'all three in the card');
      const second = buttons(place === 'card' ? s.card() : s.reply())[1];
      second.p.onClick(); second.p.onClick(); await wait();
      assert.deepEqual(s.sent, [two], 'a double click sends one message');
      assert.deepEqual(left('reply'), [one, three], 'under the reply: the other two stay'); assert.deepEqual(left('card'), [one, three], 'in the card: the other two stay');
      buttons(s.reply())[1].p.onClick(); await wait();
      assert.deepEqual(s.sent, [two], 'the button that moves under the pointer does not take the second click');
      await wait(HOLD);
      assert.deepEqual(buttons(s.reply()).map((b) => b.p.disabled), [false, false], 'then the other two can be clicked');
      await s.reload();
      assert.deepEqual(left('reply'), [one, three], 'a reload before dsh shows the message: the sent one stays sent');
      await s.say({ user: two }); assert.deepEqual(left('reply'), [one, three], 'the message is in the chat');
      await s.say({ answer: 'Bakıyorum.', end: 'running' }); assert.deepEqual(left('reply'), [one, three], 'the next turn runs'); assert.deepEqual(left('card'), [one, three]);
      await s.replace({ answer: 'Bitti.' }); assert.deepEqual(left('reply'), [one, three], 'a reply without a block'); assert.deepEqual(left('card'), [one, three]);
      await s.say({ user: 'Rapor nerede?' }); await s.say({ answer: 'Rapor klasörde.' });
      await s.reload(); assert.deepEqual(left('reply'), [one, three], 'another message and a reload'); assert.deepEqual(left('card'), [one, three]);
      buttons(s.card())[0].p.onClick(); await wait(HOLD); assert.deepEqual(s.sent, [two, one]);
      buttons(s.reply())[0].p.onClick(); await wait(); assert.deepEqual(s.sent, [two, one, three], 'each approval goes alone, once');
      assert.deepEqual(left('reply'), []); assert.equal(s.card(), null, 'nothing waits: no Onay card');
    });
  }
}

await check('tick boxes: only the ticked sentences go, the unticked ones stay, unticked', async () => {
  const s = screen('ticks', [{ answer: fence(A, B, LIVE, C, D) }]); await s.draw();
  assert.deepEqual(boxes(s.reply()).map((b) => b.text), [A, B, C, D]); assert.deepEqual(buttons(s.reply()).map((b) => b.p.title), [LIVE], 'a live deploy keeps its own button');
  for (const at of [1, 3]) boxes(s.reply())[at].box.p.onChange({ target: { checked: false } });
  const tree = s.reply(); sendTicked(tree); sendTicked(tree); await wait();
  assert.equal(s.sent.length, 1, 'one message'); for (const [text, there] of [[A, true], [C, true], [B, false], [D, false], [LIVE, false]]) assert.equal(s.sent[0].includes(text), there, text);
  const rest = () => boxes(s.reply()).map((b) => [b.text, b.box.p.checked]);
  assert.deepEqual(rest(), [[B, false], [D, false]], 'the unticked ones stay and stay unticked'); assert.deepEqual(buttons(s.reply()).map((b) => b.p.title), [LIVE]);
  await wait(HOLD); await s.say({ user: s.sent[0] }); await s.say({ answer: 'Bitti.' });
  assert.deepEqual(rest(), [[B, false], [D, false]], 'also under the next reply'); assert.deepEqual(boxes(s.card()).map((b) => b.text), [B, D], 'and in the card');
  boxes(s.reply())[0].box.p.onChange({ target: { checked: true } }); sendTicked(s.reply()); await wait(HOLD);
  assert.equal(s.sent.length, 2); assert.equal(s.sent[1].includes(D), false);
  assert.deepEqual(rest(), []); assert.deepEqual(buttons(s.reply()).map((b) => b.p.title), [LIVE, D], 'one safe sentence left: a button');
});

await check('answers with their own blocks: a group and a button for each answer', async () => {
  const first = fence(A, B); const s = screen('two', [{ answer: first }, { user: 'Başka?' }, { answer: fence(C, D, LIVE) }]); await s.draw();
  for (const tree of [s.reply(), s.card()]) {
    assert.deepEqual(walk(tree, (n) => n.t === 'form').map((f) => boxes(f).map((b) => b.text)), [[C, D], [A, B]], 'sentences of two answers are never joined');
    assert.deepEqual(buttons(tree).map((b) => b.p.title), [LIVE]);
  }
  const old = s.replyCard(1, first); assert.deepEqual(boxes(old).map((b) => b.text), [A, B], 'the older reply card has its own group'); assert.equal(buttons(old).length, 0);
  sendTicked(walk(s.reply(), (n) => n.t === 'form')[1]); await wait();
  assert.equal(s.sent.length, 1); assert.equal(s.sent[0].includes(C) || s.sent[0].includes(D), false, 'only that answer');
  assert.deepEqual(boxes(s.reply()).map((b) => b.text), [C, D]);
});

await check('expired: the button goes, and a click on an old draw sends nothing', async () => {
  const s = screen('late', [{ answer: fence(LIVE), age: 23 }]); await s.draw();
  const button = buttons(s.reply())[0]; assert.equal(button.p.title, LIVE);
  const now = Date.now; Date.now = () => now() + 2 * HOUR;
  try { button.p.onClick(); await wait(); assert.deepEqual(s.sent, [], 'nothing sent after 24 hours'); assert.deepEqual(buttons(s.reply()), [], 'the button is gone'); } finally { Date.now = now; }
});

// H15 (error review of 2026-12-30): a chat got an approval hours after another chat had finished its work.
await check('the work moved to another chat: the older approvals leave every surface, a newer answer gives its own', async () => {
  const old = fence(A, B, LIVE); const s = screen('moved', [{ answer: old, age: 5 }]); await s.draw();
  assert.equal(boxes(s.reply()).length + buttons(s.reply()).length, 3); assert.notEqual(s.card(), null);
  await s.move(3);
  assert.deepEqual([...boxes(s.reply()), ...buttons(s.reply())], [], 'under the reply'); assert.equal(s.card(), null, 'no Onay card');
  const card = s.replyCard(1, old); assert.deepEqual([...boxes(card), ...buttons(card)], [], 'on the reply card');
  await s.say({ user: 'Bu sohbette başka iş var.' }); await s.say({ answer: fence(PUBLISH) });
  assert.deepEqual(buttons(s.reply()).map((b) => b.p.title), [PUBLISH], 'a newer answer of this chat'); assert.deepEqual(buttons(s.card()).map((b) => b.p.title), [PUBLISH]);
  buttons(s.reply())[0].p.onClick(); await wait(); assert.deepEqual(s.sent, [PUBLISH]);
});

await check('a move that this window did not see: the click asks the Host first and sends nothing', async () => {
  let host = async () => 0; const asked = [];
  const s = screen('late-move', [{ answer: fence(A, B, LIVE, PUBLISH), age: 5 }], undefined, async (id) => { asked.push(id); return host(); }); await s.draw();
  host = async () => { await s.move(3); return Date.now() - 3 * HOUR; }; // as rollback.load: the store has the time too
  const live = buttons(s.reply())[0]; const form = s.reply(); live.p.onClick(); await wait(20);
  assert.deepEqual(asked, ['late-move']); assert.deepEqual(s.sent, [], 'its own button'); assert.deepEqual(s.picks().of('late-move'), { busy: false, picked: null, error: null }, 'no error, and nothing waits');
  sendTicked(form); await wait(20); assert.deepEqual(s.sent, [], 'tick boxes'); assert.equal(asked.length, 2);
  assert.deepEqual([...boxes(s.reply()), ...buttons(s.reply())], [], 'the buttons are gone');
});

await check('the Host does not move the chat, fails or does not answer: the approval goes', async () => {
  for (const [name, host] of [['no move', async () => 0], ['an older move', async () => Date.now() - 9 * HOUR], ['a move that is still to come', async () => Date.now() + HOUR], ['fails', async () => { throw new Error('offline'); }], ['no number', async () => undefined]]) {
    const s = screen(`host-${name}`, [{ answer: fence(LIVE), age: 5 }], undefined, host); await s.draw();
    const button = buttons(s.reply())[0]; button.p.onClick(); button.p.onClick(); await wait(); assert.deepEqual(s.sent, [LIVE], `${name}: once`);
  }
  const s = screen('host-silent', [{ answer: fence(LIVE), age: 5 }], undefined, () => new Promise(() => {})); await s.draw();
  const real = globalThis.setTimeout; const waits = []; globalThis.setTimeout = (fn, ms) => { waits.push(ms); return real(fn, 0); };
  try { buttons(s.reply())[0].p.onClick(); await new Promise((resolve) => real(resolve, 20)); } finally { globalThis.setTimeout = real; }
  assert.deepEqual(s.sent, [LIVE], 'a Host that does not answer never locks the button'); assert.ok(waits[0] >= 1000 && waits[0] <= 10000, `it waits some seconds: ${waits[0]}`);
});

/** The offer of a `log`, and a new window: its own store on the same localStorage. */
const offerOf = (log) => { const { chat, spans, from } = build({ log }); return chatOffer(chat, spans, from, parseApprovals); };
const openWindow = (sent) => createOptionPicks(async (id, text) => { sent.push(text); }, 0);
const DEMO = 'CANLI DEPLOY DEMO 15c101d7 ŞİMDİ'; const DEMO_2 = 'CANLI DEPLOY DEMO 54e0a07e ŞİMDİ'; const SHOP = 'CANLI DEPLOY SHOP 15c101d7 ŞİMDİ';

await check('another window sends the approval while the Host answers: it does not go twice', async () => {
  const sent = []; let go; const offer = offerOf([{ answer: fence(LIVE) }]);
  const one = createOptionPicks(async (id, text) => { sent.push(text); }, 0, () => new Promise((resolve) => { go = resolve; })); const two = openWindow(sent);
  const first = one.pick('race', offer, 1); await wait(); assert.equal(await two.pick('race', offer, 1), true); go(0);
  assert.equal(await first, false); assert.deepEqual(sent, [LIVE]); assert.equal(one.of('race').busy, false);
});

await check('two windows: an approval that the other window sent is not sent again', async () => {
  const sent = []; const one = openWindow(sent); const two = openWindow(sent); const offer = offerOf([{ answer: fence(LIVE, A, B, PUBLISH) }]);
  assert.equal(await one.pick('windows', offer, 1), true); assert.equal(await two.pick('windows', offer, 1), false, 'its own button');
  assert.equal(await one.approve('windows', offer, [2, 3]), true); assert.equal(await two.approve('windows', offer, [2, 3]), false, 'tick boxes');
  assert.equal(await two.pick('windows', offer, 4), true, 'an approval that still waits goes');
  assert.equal(sent.length, 3); assert.equal(sent.filter((text) => text === LIVE).length, 1);
  assert.equal(await two.approve('windows', offer, [2, 3]), false, 'nothing waits: no send and no error');
  assert.equal(openWindow(sent).waiting('windows', offer), undefined, 'the sends of the two windows are saved');
});

await check('a sent live deploy line takes the other line for its product with it, before dsh shows the message', async () => {
  const sent = []; const picks = openWindow(sent); const offer = offerOf([{ answer: fence(DEMO, DEMO_2, SHOP) }]);
  assert.equal(await picks.pick('deploys', offer, 1), true);
  assert.deepEqual(picks.waiting('deploys', offer).options.map((o) => o.message), [SHOP], 'another product stays');
  assert.equal(await picks.pick('deploys', offer, 2), false); assert.deepEqual(sent, [DEMO]);
});

await check('unticked boxes stay unticked after a reload and beside another window', async () => {
  const s = screen('unticked', [{ answer: fence(A, B, C) }]); await s.draw(); const rest = () => boxes(s.reply()).map((b) => [b.text, b.box.p.checked]);
  const offer = offerOf([{ answer: fence(A, B, C) }]); const other = openWindow([]);
  boxes(s.reply())[1].box.p.onChange({ target: { checked: false } });
  await s.reload(); assert.deepEqual(rest(), [[A, true], [B, false], [C, true]], 'after a reload');
  other.tick('unticked', offer, offer.options[2], false);
  await s.reload(); assert.deepEqual(rest(), [[A, true], [B, false], [C, false]], 'the ticks of the two windows');
  boxes(s.reply())[1].box.p.onChange({ target: { checked: true } }); await s.reload(); assert.deepEqual(rest(), [[A, true], [B, true], [C, false]], 'ticked again');
  sendTicked(s.reply()); await wait(); assert.equal(s.sent.length, 1); assert.equal(s.sent[0].includes(C), false, 'the unticked sentence is not sent');
});

await check('a send of another approval does not change the token line of the rest', async () => {
  const log = [{ answer: fence(A, B, C) }]; const before = offerOf(log).options; const after = offerOf([...log, { user: A }]).options;
  assert.deepEqual(after.map((o) => [o.message, o.n, o.at]), [[B, 1, 2], [C, 2, 3]]);
  assert.deepEqual(approvalJoin(after, [1, 2], '2026-12-29'), approvalJoin(before, [2, 3], '2026-12-29'));
});

await check('a failed send keeps the approval, and a store without localStorage works', async () => {
  let fail = true; const real = globalThis.localStorage; globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  try {
    const s = screen('fail', [{ answer: fence(LIVE, PUBLISH) }], async () => { if (fail) throw new Error('offline'); }); await s.draw();
    buttons(s.reply())[0].p.onClick(); await wait(); assert.deepEqual(buttons(s.reply()).map((b) => [b.p.title, b.p.disabled]), [[LIVE, false], [PUBLISH, false]], 'both stay and can be clicked again');
    fail = false; buttons(s.reply())[0].p.onClick(); await wait(); assert.deepEqual(buttons(s.reply()).map((b) => b.p.title), [PUBLISH]);
  } finally { globalThis.localStorage = real; }
});

if (failures.length > 0) console.error(`pending approvals: ${failures.length} failed\n- ${failures.join('\n- ')}`); else console.log(`pending approvals: ${cases.length} table cases, three surfaces, tick boxes, reload and expiry ok`);
process.exit(failures.length > 0 ? 1 : 0); // the status panel's timers would keep the process open
