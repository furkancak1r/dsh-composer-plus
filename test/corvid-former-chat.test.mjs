// New Damon chat and the log of the chat before it (issue #39). The first check of a new Damon chat looks for messages
// that a rollback withdrew in the former chat. It must not read or hold that whole log: the cost of a start must not grow
// with the size of the old log. All logs here are invented. The bridge is a JavaScript stand-in for corvid-bridge.py, and
// `Chat` has the reads of a live dsh Session: `seq` is the log length, and `snapshotEvents(from, to)` gives a range.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { goalTranscript, handoffMessage, installCorvidMemory } from '../index.js';

const PART = 2000; // the largest part of an older log that one read may give
const root = mkdtempSync(join(tmpdir(), 'corvid-former-chat-test-'));
after(() => rmSync(root, { recursive: true, force: true }));

const user = (text) => ({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } });
const marker = (from, kind = 'composer-plus-rollback') => ({ type: 'user/message', data: { source: { kind }, content: [{ type: 'text', text: '(empty message)' }] }, sourceEventSeqs: [from] });
const page = (text) => `Kullanıcı: ${text}`;
const filler = (n) => Array.from({ length: n }, (_, i) => user(`soru ${i}`));
const handoff = (id) => user(handoffMessage('Özet: iş sürüyor.', `@${id}`));

class Chat {
  constructor(id, events = [], { live = true, inheritedEventCount = 0 } = {}) {
    Object.assign(this, { id, live, inheritedEventCount, log: [], reads: [], decodes: 0 });
    for (const e of events) this.add(e);
  }
  get seq() { return this.log.length; }
  add(e) { this.log.push(Object.freeze({ ...e, seq: this.log.length })); return this.log.length - 1; }
  snapshotEvents(from = 0, to = this.seq) {
    const part = this.log.slice(from, to);
    this.reads.push(part.length);
    this.onRead?.();
    return part;
  }
  /** What the reads since the last call cost: all events, and the most events that one read gave. */
  cost() { const c = { read: this.reads.reduce((a, b) => a + b, 0), largest: Math.max(0, ...this.reads) }; this.reads = []; return c; }
}

/** Damon virtual memory on invented chats. `current` is the Damon chat of the moment. */
function start(name, chats, current, { state, pages = [], persistenceId = 'store' } = {}) {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  if (state) writeFileSync(join(dir, 'corvid-state.json'), JSON.stringify(state));
  const w = { current, pages: [...pages], forgets: [], failForget: false, failStat: false };
  const byId = (id) => chats.find((c) => c.id === id);
  const bridge = ({ op, texts, query }) => {
    if (op === 'ingest') { const from = w.pages.length; w.pages.push(...texts); return { ok: true, from, to: w.pages.length }; }
    if (op === 'stats') return { ok: true, stats: { l2_pages: w.pages.length } };
    if (op === 'route') { const q = query.split(' '); return { ok: true, pages: w.pages.map((text, page_num) => ({ page_num, text })).filter((p) => q.some((x) => p.text.includes(x))).slice(0, 20) }; }
    if (w.failForget) return { error: 'forget failed' };
    w.forgets.push(texts.length);
    const gone = new Set(texts); const before = w.pages.length;
    w.pages = w.pages.filter((t) => !gone.has(t));
    return { ok: true, removed: before - w.pages.length };
  };
  const services = {
    agents: { get: (id) => (byId(id)?.live ? { id, session: byId(id) } : undefined) },
    sessionPersistence: { persistenceId, stat: async (id) => {
      if (w.failStat) throw new Error('stat failed');
      return byId(id) === undefined ? undefined : { revision: `r${byId(id).seq}` };
    } },
  };
  const ctx = {
    get: (key) => services[key],
    subprocess: { spawn: ({ stdio }) => { const out = JSON.stringify(bridge(JSON.parse(stdio.stdin.data))); return { done: Promise.resolve({ exitCode: 0 }), collected: { stdout: { readFrom: () => ({ text: out }) } } }; } },
    sessionQuery: { observeSession: async (id) => {
      const c = byId(id);
      if (c === undefined) throw Object.assign(new Error('no log'), { code: 'SESSION_QUERY_SESSION_NOT_FOUND' });
      if (c.error) throw c.error;
      const events = await w.decode?.(c) ?? c.log;
      c.decodes++; c.reads.push(c.seq);
      return { events, inheritedEventCount: c.inheritedEventCount };
    } },
    effect: (fn) => { w.end = fn(); },
    on: (event, fn) => { if (event === 'agent/pre-step') w.hook = fn; },
    connection: { fetch: { register: () => {} } },
  };
  const h = installCorvidMemory(ctx, dir, { id: () => w.current, isAssistant: (a) => a?.id === w.current }, { dir, command: 'fake', bridgePath: 'fake' });
  /** One run of the 60-second tick. */
  w.tick = async () => {
    for (let i = 0; i < 2000; i++) {
      const r = await h.ingestNow();
      if (r.started || r.error) return r;
      await new Promise((ok) => setTimeout(ok, 5)); // the first run still works
    }
    throw new Error(`${name}: no tick`);
  };
  w.saved = () => JSON.parse(readFileSync(join(dir, 'corvid-state.json'), 'utf8'));
  /** The hidden note of a question, or undefined. */
  w.ask = async (text) => {
    const out = await w.hook({ agent: { id: w.current, session: byId(w.current) } }, async () => ({ kind: 'enter', messages: [{ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] }] }));
    return out.messages.find((m) => m.source.kind === 'composer-plus-corvid-memory')?.content[0].text;
  };
  return w;
}
/** The state file of a Damon chat that is copied and checked up to its last event. */
const caughtUp = (chat, extra = {}) => ({ chat: chat.id, lastSeq: chat.seq - 1, cleanedSeq: -1, pages: 0, lastIngestAt: 1, ...extra });

/** A live old chat of `size` messages, a tick, `late(old)` (what happens after the last tick), then New Damon chat. */
async function renew(name, size, late = () => {}, pages = []) {
  const old = new Chat('old', filler(size));
  const fresh = new Chat('new', [handoff('old'), user('yeni sohbetin mesajı')]);
  const w = start(name, [old, fresh], 'old', { state: caughtUp(old), pages });
  await w.tick();
  late(old);
  old.cost();
  w.current = 'new';
  assert.equal((await w.tick()).error, undefined, `${name}: the first run of the new chat works`);
  w.end();
  return { w, old, cost: old.cost(), saved: w.saved() };
}

test('a start reads a fixed number of events of the old chat, for a small and for a large log', async (t) => {
  const small = await renew('small', 5000);
  const large = await renew('large', 100000);
  t.diagnostic(`old log 5000: ${JSON.stringify(small.cost)}, old log 100000: ${JSON.stringify(large.cost)}`);
  assert.deepEqual(large.cost, small.cost, 'the cost does not grow with the old log');
  assert.ok(large.cost.read <= PART, `at most ${PART} events: ${large.cost.read}`);
  assert.equal(large.old.decodes, 0, 'a live old chat is not read from its saved log');
  assert.deepEqual([large.saved.chat, large.saved.cleanedSeq], ['new', -1], 'the check of the new chat is complete');
  assert.deepEqual(large.w.pages, [page(fresh0()), page('yeni sohbetin mesajı')], 'the new chat is copied once');
});
const fresh0 = () => handoffMessage('Özet: iş sürüyor.', '@old');

test('a rollback after the last tick of a live old chat: its page leaves, and no read gives the whole log', async (t) => {
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) for (const size of [5000, 30000]) {
    // The withdrawn message is more than one part before its marker. Its text is not a message of the chat elsewhere;
    // "soru 3" is withdrawn too, but the oldest part has a kept message with this text.
    const { w, old, cost } = await renew(`late-${kind}-${size}`, size, (chat) => {
      const from = chat.add(user('kasa şifresi mavi balina'));
      chat.add(user('soru 3'));
      for (const e of filler(PART + 500)) chat.add({ ...e, type: 'tool/call' });
      chat.add(marker(from, kind));
      chat.add(user('rollback sonrası mesaj'));
    }, [page('kasa şifresi mavi balina'), page('soru 3'), page('soru 7')]);
    assert.deepEqual(w.pages.slice(0, 2), [page('soru 3'), page('soru 7')], `${kind} ${size}: only the withdrawn page is gone`);
    t.diagnostic(`${kind}, old log ${size}: ${JSON.stringify(cost)}`);
    assert.equal(w.pages.length, 4, `${kind} ${size}: the new chat is copied once`);
    assert.ok(cost.largest <= PART, `${kind} ${size}: at most ${PART} events at one time: ${cost.largest}`);
    assert.equal(old.decodes, 0, `${kind} ${size}: the saved log is not read`);
  }
});

test('a state file of 1.56.0 (no checked position) also reads a live old chat in parts', async () => {
  const old = new Chat('old', [...filler(4500), user('eski sır')]);
  old.add(marker(4500));
  const w = start('state-1560', [old, new Chat('new', [handoff('old')])], 'new', { state: caughtUp(old), pages: [page('eski sır'), page('soru 1')] });
  await w.tick();
  w.end();
  assert.deepEqual(w.pages.slice(0, 1), [page('soru 1')], 'the withdrawn page is gone');
  assert.equal(w.pages.length, 2);
  assert.ok(old.cost().largest <= PART, 'in parts');
  assert.equal(old.decodes, 0, 'not from the saved log');
});

test('an old chat that is not live: an unchanged log is not read, a changed log is read', async () => {
  // dsh before 0.4 has no persistenceId: its token can be another one after a restart, so an equal token proves nothing.
  for (const [name, changed, persistenceId] of [['same', false, 'store'], ['changed', true, 'store'], ['old-dsh', false, null]]) {
    const old = new Chat('old', filler(3000));
    const chats = [old, new Chat('new', [handoff('old')])];
    const first = start(`cold-${name}`, chats, 'old', { state: caughtUp(old), persistenceId });
    await first.tick();
    first.end();
    if (changed) { old.add(user('kasa şifresi mavi balina')); old.add(marker(3000)); }
    old.live = false; // a restart of dsh
    old.cost();
    const w = start(`cold-${name}`, chats, 'new', { pages: [page('kasa şifresi mavi balina'), page('soru 1')], persistenceId });
    await w.tick();
    w.end();
    assert.equal(old.decodes, name === 'same' ? 0 : 1, `${name}: reads of the saved log`);
    assert.equal(w.pages.includes(page('kasa şifresi mavi balina')), !changed, `${name}: the withdrawn page`);
    assert.ok(w.pages.includes(page('soru 1')), `${name}: a kept page stays`);
    assert.equal(w.saved().cleanedSeq, -1, `${name}: the check is complete`);
  }
});

test('a read error of the old chat: no note, the position stays, and the next tick checks again', async () => {
  const old = new Chat('old', [user('kasa dairesi üçüncü katta'), user('kasa şifresi mavi balina')], { live: false });
  const state = caughtUp(old);
  old.add(marker(1));
  old.error = Object.assign(new Error('disk busy'), { code: 'SESSION_QUERY_PERSISTENCE_FAILED' });
  const w = start('read-error', [old, new Chat('new', [handoff('old')])], 'new', { state, pages: [page('kasa dairesi üçüncü katta'), page('kasa şifresi mavi balina')] });
  assert.match((await w.tick()).error, /disk busy/);
  assert.equal(await w.ask('kasa nerede acaba?'), undefined, 'no note before the check');
  assert.deepEqual([w.saved().chat, w.saved().cleanedSeq, w.saved().older], ['new', null, [{ chat: 'old', seq: -1 }]], 'the position of the old chat stays');
  old.error = undefined;
  await w.tick();
  assert.deepEqual(w.pages, [page('kasa dairesi üçüncü katta'), page(fresh0())], 'the withdrawn page is gone, and nothing is copied twice');
  assert.match(await w.ask('kasa nerede acaba?'), /üçüncü katta/, 'then the notes work');
  assert.deepEqual(w.saved().older, [{ chat: 'old', seq: 2, revision: 'store r3' }], 'the check moves the position');
  w.end();
});

test('a stop in the middle of the read, then a new start', async () => {
  const old = new Chat('old', filler(9000));
  const chats = [old, new Chat('new', [handoff('old'), user('yeni sohbetin mesajı')])];
  const w = start('stopped', chats, 'old', { state: caughtUp(old), pages: [page('kasa şifresi mavi balina'), page('soru 1')] });
  await w.tick();
  old.add(user('kasa şifresi mavi balina')); old.add(marker(9000));
  w.current = 'new';
  let left = 3;
  old.onRead = () => { if (--left === 0) throw new Error('stopped'); };
  assert.match((await w.tick()).error, /stopped/);
  w.end();
  old.onRead = undefined;
  const next = start('stopped', chats, 'new', { pages: w.pages });
  await next.tick();
  next.end();
  assert.deepEqual(next.pages, [page('soru 1'), page(fresh0()), page('yeni sohbetin mesajı')], 'nothing is lost, and nothing is there twice');
  assert.equal(next.saved().cleanedSeq, -1);
});

test('the old log grows during the read: the read ends', async () => {
  const { w, old } = await renew('grows', 5000, (chat) => {
    chat.add(user('kasa şifresi mavi balina')); chat.add(marker(5000));
    chat.onRead = () => { for (let i = 0; i < PART; i++) chat.add(user('geç mesaj')); };
  }, [page('kasa şifresi mavi balina')]);
  assert.equal(w.pages.length, 2, 'the withdrawn page is gone, and the new chat is there');
  assert.ok(old.seq < 40000, 'a fixed number of parts');
});

test('a forked old chat: the copy of its parent keeps no page', async () => {
  const old = new Chat('old', [user('ortak metin'), user('ebeveyn mesajı'), user('ortak metin')], { inheritedEventCount: 2 });
  const state = caughtUp(old);
  old.add(marker(2));
  const w = start('fork', [old, new Chat('new', [handoff('old')])], 'new', { state, pages: [page('ortak metin')] });
  await w.tick();
  w.end();
  assert.deepEqual(w.pages, [page(fresh0())]);
  assert.ok(old.cost().largest <= 2, 'only its own events are read');
});

test('three chats: the chats before a checked chat are read only for a message that can be in them', async () => {
  const make = () => [
    new Chat('oldest', [...filler(3000), user('devam et')], { live: false }),
    new Chat('old', [handoff('oldest'), user('ortadaki mesaj')]),
    new Chat('new', [handoff('old')]),
  ];
  const quiet = make();
  const w = start('chain', quiet, 'old', { state: caughtUp(quiet[1]), pages: [page('devam et')] });
  await w.tick();
  w.current = 'new';
  await w.tick();
  w.end();
  assert.equal(quiet[0].decodes, 0, 'no new rollback: the oldest chat is not read');
  assert.deepEqual(w.pages.slice(0, 1), [page('devam et')]);

  // A late rollback in the middle chat, with a text that the oldest chat keeps: the page stays, as before.
  const late = make();
  const x = start('chain-late', late, 'old', { state: caughtUp(late[1]), pages: [page('devam et'), page('silinecek mesaj')] });
  await x.tick();
  late[1].add(user('devam et')); late[1].add(user('silinecek mesaj')); late[1].add(marker(2));
  x.current = 'new';
  await x.tick();
  x.end();
  assert.deepEqual(x.pages, [page('devam et'), page(fresh0())], 'a kept message of the oldest chat keeps its page');
  assert.equal(late[0].decodes, 1, 'the oldest chat is read once');

  // The feature was off for the whole middle chat: the state is of the oldest chat, and its log did not change.
  for (const rollback of [false, true]) {
    const skipped = make();
    if (rollback) skipped[1].add(marker(1));
    const y = start(`chain-skipped-${rollback}`, skipped, 'new', { state: caughtUp(skipped[0], { checkedSeq: 3000, revision: 'store r3001' }), pages: [page('devam et'), page('ortadaki mesaj')] });
    await y.tick();
    y.end();
    assert.deepEqual(y.pages, [page('devam et'), ...(rollback ? [] : [page('ortadaki mesaj')]), page(fresh0())], `rollback ${rollback}`);
    assert.ok(skipped[1].cost().read > 0, 'the middle chat is checked');
    assert.equal(skipped[0].decodes, rollback ? 1 : 0, `rollback ${rollback}: the oldest chat did not change, so only a withdrawn text needs it`);
  }
});

test('a rollback in an older chat after a newer Damon chat started: the next new chat removes the page', async () => {
  // dsh before 0.4 gives no token to see the change: only the newest older chat is read there (a known limit).
  for (const [persistenceId, live, found] of [['store', false, true], ['store', true, true], [null, true, true], [null, false, false]]) {
    const name = `late-oldest-${persistenceId}-${live}`;
    const a = new Chat('a', [...filler(3000), user('kasa şifresi mavi balina')]);
    const b = new Chat('b', [handoff('a'), user('ikinci sohbet')]);
    const c = new Chat('c', [handoff('b')]);
    const w = start(name, [a, b, c], 'a', { state: caughtUp(a), pages: [page('kasa şifresi mavi balina'), page('soru 1')], persistenceId });
    await w.tick();
    w.current = 'b';
    await w.tick();
    a.add(marker(3000));
    a.live = live;
    w.current = 'c';
    await w.tick();
    w.end();
    assert.equal(w.pages.includes(page('kasa şifresi mavi balina')), !found, name);
    assert.ok(w.pages.includes(page('soru 1')), `${name}: a kept page stays`);
    assert.deepEqual(w.saved().older.map((o) => o.chat), ['b', 'a'], `${name}: both chats stay in the list`);
  }
});

test('saved logs of older chats: the one before is no longer in memory when the next one is read', async () => {
  // Only what the plugin holds: dsh's own cache of saved logs is not in this test.
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc');
  const chats = ['a', 'b', 'c', 'd'].map((id, i, ids) => new Chat(id, [...(i > 0 ? [handoff(ids[i - 1])] : []), ...filler(20), user(`sır ${id}`), marker(i > 0 ? 21 : 20)], { live: false }));
  const w = start('one-log', [...chats, new Chat('new', [handoff('d')])], 'new', { pages: [page('sır a'), page('sır d'), page('soru 1')] });
  const logs = [];
  const held = [];
  w.decode = async (c) => {
    await new Promise((ok) => setImmediate(ok));
    gc();
    held.push(logs.filter((r) => r.deref() !== undefined).length);
    const events = c.log.map((e) => ({ ...e }));
    logs.push(new WeakRef(events[0]));
    return events;
  };
  await w.tick();
  w.end();
  assert.ok(held.length >= 4, 'every older chat is read');
  assert.deepEqual([...new Set(held)], [0], `logs in memory before each read: ${held}`);
  assert.deepEqual(w.pages, [page('soru 1'), page(handoffMessage('Özet: iş sürüyor.', '@d'))]);
});

test('an empty, a deleted and a damaged old chat', async () => {
  for (const [name, chats] of [['empty', [new Chat('old')]], ['deleted', []],
    ['damaged', [Object.assign(new Chat('old', [], { live: false }), { error: Object.assign(new Error('bad'), { code: 'SESSION_QUERY_CORRUPT_SESSION' }) })]]]) {
    const w = start(name, [...chats, new Chat('new', [handoff('old')])], 'new', { state: { chat: 'old', lastSeq: 5, cleanedSeq: -1, pages: 1, lastIngestAt: 1 }, pages: [page('soru 1')] });
    assert.equal((await w.tick()).error, undefined, name);
    w.end();
    assert.deepEqual(w.pages, [page('soru 1'), page(fresh0())], name);
    assert.equal(w.saved().cleanedSeq, -1, name);
  }
});

test('a failed removal: no note, the position stays, and the next tick removes the page', async () => {
  const old = new Chat('old', [user('kasa dairesi üçüncü katta'), user('kasa şifresi mavi balina')]);
  const w = start('forget-error', [old, new Chat('new', [handoff('old')])], 'old', { state: caughtUp(old), pages: [page('kasa dairesi üçüncü katta'), page('kasa şifresi mavi balina')] });
  await w.tick();
  old.add(marker(1));
  w.current = 'new';
  w.failForget = true;
  assert.match((await w.tick()).error, /forget failed/);
  assert.equal(await w.ask('kasa nerede acaba?'), undefined, 'no note before the check');
  assert.deepEqual([w.saved().chat, w.saved().cleanedSeq, w.saved().older], ['new', null, [{ chat: 'old', seq: 1, revision: 'store r2' }]], 'the position of the old chat stays');
  w.failForget = false;
  await w.tick();
  assert.deepEqual(w.pages, [page('kasa dairesi üçüncü katta'), page(fresh0())], 'the withdrawn page is gone, and nothing is copied twice');
  assert.match(await w.ask('kasa nerede acaba?'), /üçüncü katta/, 'then the notes work');
  assert.deepEqual(w.saved().older, [{ chat: 'old', seq: 2, revision: 'store r3' }], 'the check moves the position');
  w.end();
});

test('an older chat without a token gets one only after a read: its late rollback is not lost', async () => {
  for (const way of ['dsh-update', 'stat-error']) {
    const a = new Chat('a', [...filler(50), user('kasa şifresi mavi balina')]);
    const chats = [a, new Chat('b', [handoff('a')]), new Chat('c', [handoff('b')]), new Chat('d', [handoff('c')]), new Chat('e', [handoff('d')])];
    let w = start(`token-${way}`, chats, 'a', { state: caughtUp(a), pages: [page('kasa şifresi mavi balina'), page('soru 1')], persistenceId: way === 'dsh-update' ? null : 'store' });
    await w.tick();
    w.current = 'b';
    await w.tick();
    a.live = false;
    w.failStat = way === 'stat-error';
    w.current = 'c';
    await w.tick();
    w.end();
    assert.deepEqual(w.saved().older.find((o) => o.chat === 'a'), { chat: 'a', seq: 50 }, `${way}: checked, without a token`);
    a.add(marker(50));
    w = start(`token-${way}`, chats, 'd', { pages: w.pages }); // a restart, now with a token
    await w.tick();
    assert.ok(!w.pages.includes(page('kasa şifresi mavi balina')), `${way}: the withdrawn page is gone`);
    assert.ok(w.pages.includes(page('soru 1')), `${way}: a kept page stays`);
    assert.deepEqual(w.saved().older.find((o) => o.chat === 'a'), { chat: 'a', seq: 51, revision: 'store r52' }, `${way}: the token of the log that was read`);
    const { decodes } = a;
    w.current = 'e';
    await w.tick();
    w.end();
    assert.equal(a.decodes, decodes, `${way}: then the unchanged log is not read`);
  }
});

test('a damaged old chat that dsh can read later: its rollback is not lost', async () => {
  // The state has no list: the chat before the damaged one is known only from the damaged log.
  const oldest = new Chat('oldest', [user('ilk sır'), marker(0)], { live: false });
  const old = new Chat('old', [handoff('oldest'), user('kasa şifresi mavi balina'), marker(1)], { live: false });
  old.error = Object.assign(new Error('bad'), { code: 'SESSION_QUERY_CORRUPT_SESSION' });
  const w = start('repaired', [oldest, old, new Chat('new', [handoff('old')]), new Chat('next', [handoff('new')])], 'new', { pages: [page('kasa şifresi mavi balina'), page('ilk sır'), page('soru 1')] });
  assert.equal((await w.tick()).error, undefined);
  assert.equal(w.pages.length, 4, 'nothing to read yet');
  old.error = undefined;
  w.current = 'next';
  await w.tick();
  w.end();
  assert.deepEqual(w.pages.slice(0, 1), [page('soru 1')], 'the withdrawn pages of both chats are gone');
  assert.deepEqual(w.saved().older.map((o) => o.chat), ['new', 'old', 'oldest']);
});

test('a very long line with a cut inside an emoji, and a rollback of more messages than one bridge call takes', async () => {
  const long = `${'a'.repeat(1199)}😀${'b'.repeat(4000000)}`;
  const cut = page(`${'a'.repeat(1199)}\ufffd…`);
  const { w, cost } = await renew('long', 3000, (chat) => {
    const from = chat.add(user(long));
    for (let i = 0; i < 5000; i++) chat.add(user(`geri alınan ${i}`));
    chat.add(marker(from));
  }, [cut, ...Array.from({ length: 5000 }, (_, i) => page(`geri alınan ${i}`)), page('soru 1')]);
  assert.deepEqual(w.pages, [page('soru 1'), page(fresh0()), page('yeni sohbetin mesajı')], 'every withdrawn page is gone');
  assert.ok(Math.max(...w.forgets) <= 2 * PART, `one call takes a fixed number of texts: ${w.forgets}`);
  assert.ok(cost.largest <= PART);
});

// The handoff note of New Damon chat reads the old chat with goalTranscript: the same text as before, but it no longer
// makes the text of the whole log to keep the newest 60,000 characters.
test('goalTranscript: the same text as the former code, without the text of the whole log', () => {
  const cutEnd = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);
  const tailOf = (text, max) => (text.length > max ? `…${text.slice(-max)}` : text);
  const blocks = (content) => (Array.isArray(content) ? content.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('') : '');
  const former = (events, from, max) => { // a copy of the code of 1.56.0
    const spans = events.filter((e) => e.type === 'user/message' && ['composer-plus-rollback', 'dsh-rewind'].includes(e.data?.source?.kind) && Array.isArray(e.sourceEventSeqs) && e.sourceEventSeqs.length > 0).map((e) => [Math.min(...e.sourceEventSeqs), e.seq]);
    const parts = [];
    for (const [i, e] of events.entries()) {
      if (i < from || spans.some(([a, b]) => e.seq >= a && e.seq <= b)) continue;
      if (e.type === 'user/message') {
        const kind = e.data?.source?.kind;
        if (kind === 'user') parts.push(`User: ${blocks(e.data.content).trim()}`);
        else if (kind === 'goal') parts.push(`[automatic goal round ${e.data.source.round ?? '?'}]`);
      } else if (e.type === 'assistant/message') {
        const text = blocks(e.data?.message?.content).trim();
        if (text !== '') parts.push(`Agent: ${text}`);
      } else if (e.type === 'tool/call') {
        const args = typeof e.data?.arguments === 'string' ? e.data.arguments : JSON.stringify(e.data?.arguments ?? null);
        parts.push(`Tool call ${e.data?.name}: ${cutEnd(args, 1000)}`);
      } else if (e.type === 'tool/result') {
        parts.push(`Tool result${e.data?.message?.isError === true ? ' (error)' : ''}: ${tailOf(blocks(e.data?.message?.content).trim(), 2000)}`);
      }
    }
    const out = [];
    let size = 0;
    for (let k = parts.length - 1; k >= 0; k--) {
      if (size + parts[k].length + 2 > max) { out.unshift('[the earlier part of the chat is left out]'); break; }
      out.unshift(parts[k]);
      size += parts[k].length + 2;
    }
    return out.join('\n\n');
  };
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  const text = () => [{ type: 'text', text: 'x'.repeat(rnd(3) === 0 ? 0 : rnd(2600)) }];
  for (let round = 0; round < 300; round++) {
    const events = [];
    for (let seq = 0; seq < rnd(60); seq++) {
      const e = [() => ({ type: 'user/message', data: { source: { kind: 'user' }, content: text() } }),
        () => ({ type: 'user/message', data: { source: { kind: 'goal', round: rnd(9) } } }),
        () => ({ type: 'assistant/message', data: { message: { content: text() } } }),
        () => ({ type: 'tool/call', data: { name: 'bash', arguments: rnd(2) ? { command: 'y'.repeat(rnd(1500)) } : 'z' } }),
        () => ({ type: 'tool/result', data: { message: { isError: rnd(2) === 1, content: text() } } }),
        () => ({ type: 'turn/start' }),
        () => marker(rnd(seq + 1), rnd(2) ? 'dsh-rewind' : 'composer-plus-rollback')][rnd(7)]();
      events.push({ ...e, seq });
    }
    const from = rnd(events.length + 1); const max = 1 + rnd(20000);
    assert.equal(goalTranscript(events, from, max), former(events, from, max), `round ${round}`);
    for (const odd of [-1, -100, NaN, null, 1.5, events.length + 5]) assert.equal(goalTranscript(events, odd, max), former(events, odd, max), `round ${round}, from ${odd}`);
  }
  const texts = (size) => {
    let made = 0;
    goalTranscript(Array.from({ length: size }, (_, seq) => ({ seq, type: 'assistant/message', data: { get message() { made++; return { content: [{ type: 'text', text: 'a'.repeat(1000) }] }; } } })));
    return made;
  };
  assert.equal(texts(50000), texts(500), 'the texts that it makes do not grow with the log');
});
