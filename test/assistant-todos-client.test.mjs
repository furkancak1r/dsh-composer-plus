// Assistant status panel with the to-do list (client half, real client.js with fake dsh slots and a fake fetch).
// - A seat in dsh's input dock (only in the assistant chat) gives the chat body; the panel is a shell.overlay entry
//   (typing in the composer does not draw it again) portaled into that chat body, at the right side of the chat, not in
//   dsh's right sidebar.
// - To-do items have real buttons with an aria-label: → (only for an item of the user) writes "<Do this for me:> <item>"
//   in the UI language at the end of the composer (a draft that is there stays, the text goes on its own line), focuses
//   the composer and sends nothing (no POST, the owner stays); Remove removes at once. Keyboard: aria-disabled (not
//   disabled) while an action runs.
// - The status: the morning summary card (only today's; Hide keeps it hidden; a project name opens its row), the tasks
//   (state, time, result; a click opens the task's chat), the projects (closed rows with one line; a click opens the
//   row, reads its git details once, shows its chats, to-do items, branch and commits), Refresh and the update time.
// - The store: one action per chat at a time, an older read never overwrites a newer answer, a failed action keeps the
//   reason, `schedule` merges a burst of calls into one read.
// - Switched off, the dock and overlay entries go.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const focused = []; const scrolled = [];
const elements = new Map();
globalThis.document = { visibilityState: 'visible', body: { tag: 'body' }, activeElement: null, querySelector: () => null, addEventListener() {}, removeEventListener() {},
  getElementById: (id) => elements.get(id) ?? { focus: () => focused.push(id), scrollIntoView: () => scrolled.push(id) } };
const tick = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };

const NOW = Date.now();
let switchOn = true; let autoQueue = false;
let items = [{ id: 'aaaaaaaa', text: 'Prosolocal\'i internete açmak', owner: 'user', created: 1 }, { id: 'bbbbbbbb', text: 'Rapor yaz', owner: 'agent', created: 2 }];
let tasks = [{ id: 'c-run', title: 'Research Rome', state: 'running', started: NOW - 125000 }, { id: 'c-done', title: 'Flights', state: 'done', started: NOW - 600000, ended: NOW - 60000, result: 'Flights found: 3 options' }];
let projects = [{ id: 'w-web', title: 'acme-web', count: 2, updated: NOW, chats: [{ id: 's-web', title: 'Login page', updated: NOW - 1000, running: true }] }, { id: 'w-cli', title: 'weather-cli', count: 1, updated: NOW - 5000, chats: [{ id: 's-cli', title: 'Weather', updated: NOW - 5000, running: false }] }];
let summary = { at: NOW, projects: [{ project: 'acme-web', text: 'Login page done.' }, { project: 'other-proj', text: 'Not in the list.' }] };
const posts = []; const gets = []; let gate = null; let failNext = null; let dismissFail = false;
// Refresh's summary request: the Host's open request time (`asked`), a refused request, a read that fails.
let askedAt = null; let askFail = null; let missed = false; let readFail = null; let askGate = null;
let outage; // the Host's `outage` (Resume after an AIProxy outage): {at, chats: [{id, title}]}
let queueIgnored; // the Host's `queueIgnored` (Queue: for an item with an earlier attempt): [{id, text, reason}]
// Get suggestions (Kararlar): the Host's cards, its open request (`suggestAsked`, `suggestMissed`, `suggestStopped`) and a
// refused request.
let suggestCards; let sgAskedAt = null; let sgMissed = false; let sgFail = null; let sgFailCode = 502; let sgDismissFail = false; let sgStopped = false; let stopGate = null; let stopFail = null; let sgAskGate = null;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u === '/api/composer-plus.assistant-auto-queue') {
    if (init?.method === 'POST') autoQueue = JSON.parse(init.body).on;
    return Response.json({ on: autoQueue });
  }
  if (u === '/api/composer-plus.assistant-status') return Response.json({ sessionId: 's-assistant' });
  if (u.startsWith('/api/composer-plus.assistant-todos')) {
    if (init?.method === 'POST') {
      const body = JSON.parse(init.body); posts.push(body);
      if ('on' in body) { switchOn = body.on; return Response.json({ on: switchOn }); }
      if (body.action === 'suggest') {
        if (sgAskGate) await sgAskGate;
        if (sgFail) return Response.json({ error: sgFail }, { status: sgFailCode });
        if (sgStopped) { sgStopped = false; sgAskedAt = Math.max(Date.now(), sgAskedAt + 1); } // a stopped request ended: a new one
        sgAskedAt ??= Date.now(); return Response.json({ asked: sgAskedAt });
      }
      // Stop of the open Get suggestions request (its notes subagent).
      if (body.action === 'suggestStop') {
        if (stopGate) await stopGate;
        if (stopFail) return Response.json({ error: stopFail }, { status: 502 });
        if (sgAskedAt === null || sgMissed || sgStopped) return Response.json({ stopped: false });
        sgStopped = true; return Response.json({ stopped: true });
      }
      if (body.action === 'summary') {
        if (askGate) await askGate;
        if (askFail) return Response.json({ error: askFail }, { status: 502 });
        askedAt ??= Date.now(); return Response.json({ asked: askedAt });
      }
      // × of a task card (the Host's dismiss list): `dismissFail` answers as an older Host or a failed write.
      if (body.action === 'dismiss') return dismissFail ? Response.json({ error: 'bad request' }, { status: 400 }) : Response.json({ ok: true });
      // × of a suggestion card: drops that card from the newest set (the Host also keeps it out of future sets).
      if (body.action === 'suggestDismiss') {
        if (sgDismissFail) return Response.json({ error: 'bad request' }, { status: 400 });
        suggestCards = { at: suggestCards.at, items: suggestCards.items.filter((_, i) => i !== body.index) };
        return Response.json({ on: true, suggest: suggestCards });
      }
      if (gate) await gate;
      if (failNext) { const error = failNext; failNext = null; return Response.json({ error, on: true, items }, { status: 502 }); }
      if (body.action === 'remove') items = items.filter((i) => i.id !== body.id);
      else items = items.map((i) => (i.id === body.id ? { ...i, owner: 'agent' } : i));
      return Response.json({ on: true, items });
    }
    gets.push(u);
    const q = new URL(u, 'http://x').searchParams;
    if (q.get('project') !== null) return Response.json({ project: q.get('project'), branch: 'feature/x', commits: [{ hash: 'abc1234', at: NOW - 3600000, subject: 'Fix login' }] });
    if (readFail) return Response.json({ error: readFail }, { status: 500 });
    return Response.json(q.get('sessionId') === null ? { on: switchOn } : { on: switchOn, items: switchOn ? items : [], tasks, projects, summary, outage, at: NOW,
      ...(queueIgnored === undefined ? {} : { queueIgnored }),
      ...(excluded === undefined ? {} : { excluded }),
      ...(askedAt === null ? {} : { asked: askedAt, ...(missed ? { missed: true } : {}) }),
      ...(suggestCards === undefined ? {} : { suggest: suggestCards }), ...(sgAskedAt === null ? {} : { suggestAsked: sgAskedAt, ...(sgMissed ? { suggestMissed: true } : {}), ...(sgStopped ? { suggestStopped: true } : {}) }) });
  }
  return new Response('{}', { status: 404 });
};

// The assistant chat's composer (dsh's input shell): insertText at a span of the current revision, as dsh does.
const composer = { draft: '', occurrences: [], rev: 0, inserts: [], focused: 0, submits: 0, refuse: false, stale: false };
let excluded; // the projects that "does not report to Damon" (the Host's `{ names, projects }`)
const shell = {
  get snapshot() { return { draft: composer.draft, attachmentIds: composer.attachmentIds ?? [], occurrences: composer.occurrences, draftRev: composer.stale ? composer.rev - 1 : composer.rev, phase: 'plain' }; },
  actions: {
    captureInsertion: () => ({ start: 0, end: 0, draftRev: composer.rev }),
    insertText: (text, span) => {
      composer.inserts.push({ text, span });
      if (composer.refuse || span.draftRev !== composer.rev) return false;
      composer.draft = composer.draft + text; composer.rev += 1; return true;
    },
    submit: () => { composer.submits += 1; },
  },
  get projection() { return composer.detect === undefined ? undefined : { detectText: composer.detect }; },
  focus: () => { composer.focused += 1; },
  notify: (level, text) => notices.push(['s-assistant', level, text]),
};
const notices = [];
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
// A small hook runtime per component: state and refs by call order; layout effects run at each render (their cleanups
// are kept: React runs them on unmount); effects are kept.
const layoutCleanups = [];
const runtime = () => {
  let hooks = []; let hi = 0; let effects = [];
  const React = { createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F',
    // A setter belongs to its component instance (as in React): after clear() (an unmount), an old setter changes nothing.
    useState: (v) => { const i = hi++; const own = hooks; if (!(i in own)) own[i] = typeof v === 'function' ? v() : v; return [own[i], (x) => { own[i] = typeof x === 'function' ? x(own[i]) : x; }]; },
    useRef: (v) => { const i = hi++; return hooks[i] ??= { current: v }; },
    useEffect: (f) => { effects.push(f); }, useLayoutEffect: (f) => { const off = f(); if (typeof off === 'function') layoutCleanups.push(off); }, useSyncExternalStore: (_s, get) => get(), useMemo: (f) => f(), useCallback: (f) => f };
  return { React, statefulHooks: () => hi, reset: () => { hi = 0; effects = []; }, effects: () => effects, clear: () => { hooks = []; } };
};
// The cleanups of the effects that the test ran (the running-task poll is a timer): React runs them on unmount.
const cleanups = [];
const runEffects = (list) => { for (const f of list) { const off = f(); if (typeof off === 'function') cleanups.push(off); } };
const rt = runtime();
const prims = { Switch: 'Switch', Menu: 'Menu', Input: 'Input', Button: 'Button' }; // dsh's Tooltip is added in one check below
const plugin = mod.factory((n) => (n === 'react' ? rt.React : n === 'react-dom' ? { createPortal: (el, host, key) => ({ portal: el, host, key }) }
  : n === '@deepseek-ai/dsh-client-ui-primitives' ? prims : {}));
const live = new Map(); let next = 0; const opened = [];
plugin.apply({ effect: () => {}, configForms: { get: () => ({}) }, sessions: { scope: (id) => (id === 's-assistant' ? { id } : undefined) },
  get: (n) => (n === 'uiWorkspace' ? { openSession: (id) => opened.push(id) } : n === 'conversation' ? { input: { for: () => shell } } : undefined),
  locale: { register: () => () => {}, bind: (ns) => (k) => `${ns}:${k}`, resolveText: (x) => x, getSnapshot: () => ({ active: 'tr' }) },
  slots: { inject: (n, f) => { const off = f(); return () => off(); }, register: (o, C) => { const key = next++; live.set(key, [o, C]); return () => live.delete(key); } } });
await tick();
const entry = (name, id) => [...live.values()].find(([o]) => o.name === name && o.id === id);
const [seatEntry, Seat] = entry('conversation.input.dock', 'assistant-todos') ?? [];
const [overlayEntry, Panels] = entry('shell.overlay', 'assistant-status') ?? [];
assert.ok(seatEntry && overlayEntry, 'a seat in dsh\'s input dock and the panel in shell.overlay while the feature is on');
const seatProps = seatEntry.inject('s-assistant'); const panelProps = overlayEntry.inject();
assert.equal(seatProps.seats, panelProps.seats, 'one seat store');
const t = (k, v) => (v === undefined ? k : `${k}:${JSON.stringify(v)}`);
const attrs = new Map();
const body = { tag: 'chat-body', setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
const mark = { closest: (sel) => (sel === '[data-conversation-content]' ? body : null) };
// The seat: only in the assistant chat it gives the chat body (its ref is its first hook: the test gives it the mark).
rt.reset(); rt.clear();
const seatOut = (sessionId) => { rt.reset(); const out = Seat({ ...seatProps, sessionId, t }); return out; };
{ rt.reset(); const ref = rt.React.useRef(null); ref.current = mark; } // even with a chat body, another chat gives no seat
seatOut('s-other');
assert.equal(seatProps.seats.getSnapshot().size, 0, 'no seat in another chat');
// Give the ref the chat body mark, render again: the seat is set.
rt.clear(); rt.reset();
{ const React = rt.React; const ref = React.useRef(null); ref.current = mark; }
rt.reset(); seatOut('s-assistant');
assert.equal(seatProps.seats.getSnapshot().get('s-assistant'), body, 'the assistant chat gives its chat body');

// The panels: one portal per seat, into the chat body.
const useSessions = (pick) => pick({ byId: { 's-assistant': { running: false } }, projectionsBySession: { 's-assistant': { values: { subagentCatalog: [{ id: 'c-run', mode: 'one-shot' }, { id: 'c-done', mode: 'one-shot' }] } } } });
const statuses = new Map([['s-assistant', { running: false }], ['c-run', { running: true }]]);
const useSessionStatus = (pick) => pick(statuses);
rt.clear();
let renders = 0;
const panel = (extra = {}) => {
  rt.reset();
  const out = Panels({ ...panelProps, useSessions, useSessionStatus, t, ...extra });
  assert.equal(out.c[0][0].host, body, 'portaled into dsh\'s chat body, not into the right sidebar');
  const inner = out.c[0][0].portal; rt.reset(); renders += 1;
  return inner.t(inner.p);
};
let tree = panel();
assert.equal(tree, null, 'panel waits for its first status read');
const loadingHooks = rt.statefulHooks();
runEffects(rt.effects()); await tick();
const find = (n, pred) => { if (n === null || typeof n !== 'object') return []; if (Array.isArray(n)) return n.flatMap((c) => find(c, pred)); const own = pred(n) ? [n] : []; return [...own, ...(n.c ?? []).flat(Infinity).flatMap((c) => find(c, pred)), ...(n.portal ? find(n.portal, pred) : [])]; };
const text = (n) => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(text).join(' ') : n?.portal ? text(n.portal) : n?.c ? text(n.c) : '');
// Where "Preparing the summary…" and its spinner show (not the screen reader line).
const waitMarks = (tr) => find(tr, (n) => n.p?.className === 'cp-st-spin' || (n.p?.className !== 'cp-st-sr' && (n.c ?? []).flat(Infinity).includes('status.summaryWaiting'))).map((n) => n.p.className);
const summaryWin = (tr) => find(tr, (n) => n.portal?.t?.name === 'SummaryDialog')[0]?.portal;
tree = panel();
assert.equal(rt.statefulHooks(), loadingHooks, 'handover refs must be mounted even before the panel has items');
const root = find(tree, (n) => n.p?.['data-composer-plus-todos'] === '')[0];
assert.ok(root, 'the panel shows'); assert.equal(root.t, 'section');
const style = find(root, (n) => n.t === 'style')[0];
assert.match(style.c[0], /\.cp-st-tabs\{[^}]*margin-bottom:8px/);
assert.doesNotMatch(style.c[0], /:has\(> \[data-composer-plus-todos\]\)/, 'no :has() rule on the chat body');
// Always right, including narrow windows and browsers with the old top preference.
assert.match(style.c[0], /\[data-composer-plus-todos\]\[data-place="side"\]\{position:absolute;top:12px;right:20px;[^}]*width:300px[^}]*\}\[data-composer-plus-status-seat="open"\] \[data-conversation-scroll\]\{padding-right:max\(var\(--dsh-chat-end-inset,0px\),calc\(332px - var\(--dsh-chat-end-inset,0px\) \* 10000000\)\)\}/, 'side: at the right, the chat moves left (332px, or dsh\'s end inset so its Session panel can dock)');
for (const cls of ['cp-cs-card', 'cp-st-summary']) assert.doesNotMatch(style.c[0], new RegExp(`\\.${cls}\\{[^}]*background:(?!none)`), `${cls}: no background (no box in a box)`);
// İşlem akışı (Furkan, 2026-12-23: "kayıyor ui düzelt"): dsh takes the message box out of the flow there, so it gets the
// room of the padding as `right`, also below 1000px. test/browser-process-flow-tab.mjs measures it.
{
  const flowSeat = (right) => `[data-composer-plus-status-seat] [data-conversation-scroll]:has([data-conversation-composer-overlay])>[data-composer-seat]{right:calc(${right} + var(--dsh-scrollbar-width,0px))}`;
  assert.ok(style.c[0].includes(flowSeat('var(--cp-seat-end,332px)')), 'İşlem akışı: the message box keeps its place');
  assert.ok(style.c[0].includes(`@media (width < 1000px){${flowSeat('min(316px,45% + 16px)')}}`), 'İşlem akışı below 1000px');
}
// One list (Furkan, 2026-11-23): the left line only on the active item; no rules of the old Kartlar/Kuyruk/Brifing views.
assert.match(style.c[0], /\.cp-cs-card\{[^}]*border-left:2px solid transparent[^}]*\}[^{]*\.cp-cs-card\[data-active\]\{border-left-color:var\(--cp-co\)\}/, 'the left line only on the active item');
assert.doesNotMatch(style.c[0], /cp-cs-views|cp-q-|cp-b-|data-view|\.cp-st-ask\{/, 'no old view rules, no pill button');
{
  const placeBtn = (tr) => find(tr, (n) => n.t === 'button' && n.p['data-place-button'] !== undefined)[0];
  const rootOf = (tr) => find(tr, (n) => n.p?.['data-composer-plus-todos'] === '')[0];
  assert.equal(mem.get('dsh-composer-plus.status-place'), undefined, 'nothing saved yet');
  assert.equal(rootOf(tree).p['data-place'], 'side', 'the right side by default');
  assert.equal(attrs.get('data-composer-plus-status-seat'), 'open', 'the open side panel moves the chat left');
  assert.equal(placeBtn(tree), undefined);
  mem.set('dsh-composer-plus.status-place', 'top');
  rt.clear(); let tr = panel();
  assert.equal(rootOf(tr).p['data-place'], 'side');
  assert.equal(placeBtn(tr), undefined);
  mem.delete('dsh-composer-plus.status-place');
  // The project picker: a dsh-like dropdown (a trigger, then a search box and rows), not a native select. It lists
  // only projects with something in the panel: a recent project or one with an item/task. Idle workspaces stay out.
  const filterBtn = (view) => find(view, (n) => n.t === 'button' && n.p.id?.endsWith('-project-filter'))[0];
  const openFilter = (view, extra = {}) => { const b = filterBtn(view); assert.ok(b, 'the project trigger'); assert.equal(b.p.type, 'button');
    assert.equal(b.p['aria-haspopup'], 'menu'); if (b.p['aria-expanded'] !== true) b.p.onClick(); return panel(extra); };
  const rowsOf = (view) => find(view, (n) => n.t === 'button' && n.p.role === 'menuitemradio' && n.p['data-cp-status-project'] !== undefined);
  const searchOf = (view) => find(view, (n) => n.t === 'input' && n.p['data-cp-status-project-search'] !== undefined)[0];
  const menuOf = (view) => find(view, (n) => n.p['data-cp-status-project-menu'] !== undefined)[0];
  let tr2 = openFilter(tr);
  assert.equal(filterBtn(tr2).p['aria-expanded'], true, 'the trigger says the menu is open');
  assert.deepEqual(rowsOf(tr2).map((r) => r.p['data-cp-status-project']), ['', 'w-web', 'w-cli'], 'All projects and the active ones');
  assert.equal(rowsOf(tr2)[0].p['aria-checked'], true, 'All projects is chosen');
  assert.match(text(rowsOf(tr2)[1]), /acme-web/); assert.match(text(rowsOf(tr2)[2]), /weather-cli/);
  // Search filters the rows (folded, so case and Turkish ı do not matter); a miss shows the empty line; Esc clears
  // the box first, then closes; Enter picks the first matching project.
  searchOf(tr2).p.onChange({ target: { value: 'WEATHER' } }); tr2 = panel();
  assert.deepEqual(rowsOf(tr2).map((r) => r.p['data-cp-status-project']), ['', 'w-cli'], 'only the matching project stays');
  searchOf(tr2).p.onChange({ target: { value: 'zzz' } }); tr2 = panel();
  assert.deepEqual(rowsOf(tr2).map((r) => r.p['data-cp-status-project']), [''], 'no match: only All projects');
  assert.equal(text(find(tr2, (n) => n.p['data-cp-status-project-empty'] !== undefined)[0]), 'projectPicker.empty');
  let stopped = false;
  menuOf(tr2).p.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() { stopped = true; } }); tr2 = panel();
  assert.ok(stopped, 'Esc stays in the menu'); assert.equal(searchOf(tr2).p.value, '', 'the first Esc clears the search');
  menuOf(tr2).p.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} }); tr2 = panel();
  assert.equal(menuOf(tr2), undefined, 'the second Esc closes the menu');
  tr2 = openFilter(tr2);
  searchOf(tr2).p.onChange({ target: { value: 'weather' } }); tr2 = panel();
  searchOf(tr2).p.onKeyDown({ key: 'Enter', preventDefault() {}, nativeEvent: { isComposing: false } }); tr2 = panel();
  assert.equal(filterBtn(tr2).p['data-cp-status-project-filter'], 'w-cli', 'Enter picks the first match');
  assert.match(text(filterBtn(tr2)), /weather-cli/);
  assert.doesNotMatch(text(tr2), /Research Rome/);
  tr2 = openFilter(tr2);
  rowsOf(tr2)[0].p.onClick(); tr2 = panel();
  assert.equal(filterBtn(tr2).p['data-cp-status-project-filter'], '', 'All projects clears the filter');
  assert.match(text(tr2), /Research Rome/);
  // An idle workspace (corvidkv) has nothing in the panel: it is not in the dropdown. A task of its own shows it.
  const idleWs = (pick) => pick({ items: [{ workspaceId: 'w-idle', title: 'corvidkv', sessionIds: [] }], archivedSessionIds: [] });
  let tr3 = panel({ useWorkspaces: idleWs }); tr3 = openFilter(tr3, { useWorkspaces: idleWs });
  assert.deepEqual(rowsOf(tr3).map((r) => r.p['data-cp-status-project']), ['', 'w-web', 'w-cli'], 'an idle workspace is left out');
  tasks = [...tasks, { id: 't-idle', title: 'Corvid task', state: 'waiting', started: NOW, projectId: 'w-idle' }];
  await panelProps.store.load('s-assistant'); tr3 = panel({ useWorkspaces: idleWs }); tr3 = openFilter(tr3, { useWorkspaces: idleWs });
  assert.deepEqual(rowsOf(tr3).map((r) => r.p['data-cp-status-project']), ['', 'w-web', 'w-cli', 'w-idle'], 'a waiting task shows its project');
  tasks = tasks.filter((t) => t.id !== 't-idle');
  // Issue #13: the assistant chat's own running subagent tasks and unscoped owner-agent items stay visible under its
  // own workspace (Damon) filter; another project's filter hides them.
  {
    const savedIssue = { items, tasks };
    const wsDamon = (pick) => pick({ items: [
      { workspaceId: 'w-damon', title: 'Damon', sessionIds: ['s-assistant'] },
      { workspaceId: 'w-other', title: 'Other', sessionIds: [] },
    ], archivedSessionIds: [] });
    items = [{ id: 'u-agent', text: 'Estetik Poz MVP', owner: 'agent', created: NOW },
      { id: 'u-other', text: 'API note', owner: 'agent', created: NOW, projectId: 'w-other' }];
    tasks = [{ id: 'sub1', title: 'Android build', state: 'running', started: NOW },
      { id: 'sub2', title: 'Content pack', state: 'running', started: NOW },
      { id: 't-other', title: 'Other task', state: 'running', started: NOW, projectId: 'w-other' }];
    await panelProps.store.load('s-assistant');
    const suruyorCount = (view) => text(find(find(view, (n) => n.t === 'button' && n.p.role === 'tab' && n.p['data-tab'] === 'suruyor')[0], (n) => n.p?.className === 'cp-td-count')[0]);
    panelProps.projectScope.set('w-damon');
    let trIssue = panel({ useWorkspaces: wsDamon });
    assert.match(text(filterBtn(trIssue)), /Damon/, 'Damon workspace is selected');
    assert.equal(suruyorCount(trIssue), '3', 'two running subagents and the owner-agent to-do show under Damon');
    const tabText = (view) => text(find(view, (n) => n.p?.role === 'tabpanel')[0]);
    find(trIssue, (n) => n.t === 'button' && n.p.role === 'tab' && n.p['data-tab'] === 'suruyor')[0].p.onClick();
    trIssue = panel({ useWorkspaces: wsDamon });
    assert.match(tabText(trIssue), /Android build/); assert.match(tabText(trIssue), /Content pack/);
    find(trIssue, (n) => n.t === 'button' && n.p['data-filter'] === 'todo')[0].p.onClick(); trIssue = panel({ useWorkspaces: wsDamon });
    assert.match(tabText(trIssue), /Estetik Poz MVP/);
    find(trIssue, (n) => n.t === 'button' && n.p['data-filter'] === 'running')[0].p.onClick(); trIssue = panel({ useWorkspaces: wsDamon });
    panelProps.projectScope.set('w-other'); trIssue = panel({ useWorkspaces: wsDamon });
    assert.equal(suruyorCount(trIssue), '2', 'under another project only its own task and item stay');
    assert.doesNotMatch(tabText(trIssue), /Estetik Poz MVP|Android build/);
    panelProps.projectScope.set('');
    ({ items, tasks } = savedIssue);
    await panelProps.store.load('s-assistant');
  }
  // With nothing active or waiting at all (and no chosen project), the dropdown does not show at all.
  const keep = { items, tasks, projects }; items = []; tasks = []; projects = [];
  await panelProps.store.load('s-assistant');
  const tr4 = panel({ useWorkspaces: idleWs });
  assert.equal(filterBtn(tr4), undefined, 'nothing active: no project dropdown');
  items = keep.items; tasks = keep.tasks; projects = keep.projects;
  await panelProps.store.load('s-assistant'); tr = panel();
  // Folded at the right, the panel still shows its header (and an Onay card): the chat keeps its room (review).
  find(tr, (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0].p.onClick(); tr = panel();
  assert.equal(rootOf(tr).p['data-open'], 'false', 'folded'); assert.equal(attrs.get('data-composer-plus-status-seat'), 'open', 'folded at the right: the chat stays moved left');
  find(tr, (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0].p.onClick();
  // dsh 0.2.3+ docks its Session panel at the top right (Furkan, 2026-11-25: the stack goes under it): the stack takes the
  // panel's width, 8px under it; the chat body gets no padding mark (dsh's end reserve keeps the column free).
  {
    const aside = { getBoundingClientRect: () => ({ left: 400, top: 50 }) };
    const dshPanel = { dataset: { sessionPanel: 'docked' }, offsetParent: aside, offsetTop: 12, offsetLeft: 552, offsetWidth: 340, offsetHeight: 200 };
    Object.assign(body, { ownerDocument: { getElementById: (id) => (id === 'dsh-session-panel-s-assistant' ? dshPanel : null) }, contains: (el) => el === dshPanel, getBoundingClientRect: () => ({ top: 40, right: 1300 }) });
    panel(); tr = panel();
    assert.equal(rootOf(tr).p['data-beside-dsh-panel'], '', 'under dsh\'s docked Session panel');
    assert.deepEqual(rootOf(tr).p.style, { '--cp-dsh-top': '230px', '--cp-dsh-right': '8px', '--cp-dsh-width': '340px' }, '8px under it, its right edge and width');
    assert.equal(attrs.get('data-composer-plus-status-seat'), 'dsh', 'no padding mark (dsh moves the chat), the mark of the cap');
    assert.match(style.c[0], /\[data-composer-plus-todos\]\[data-place="side"\]\[data-beside-dsh-panel\]\{top:var\(--cp-dsh-top\);right:var\(--cp-dsh-right\);width:var\(--cp-dsh-width\);max-height:calc\(100% - 168px - var\(--cp-dsh-top\)\)\}/,
      'the rule reads the three lengths; the stack ends where it ends without dsh\'s panel, above the message box (no 120px floor)');
    // Furkan, 2026-11-26: dsh's panel takes at most half of the room above the stack's end, only in a chat body with the
    // "dsh" mark (the assistant chat, while the stack is under the panel), and never more than dsh's own limit.
    assert.match(style.c[0], /\[data-composer-plus-status-seat="dsh"\] \[data-session-panel="docked"\]\{max-height:min\(calc\(var\(--dsh-conversation-viewport-height,100dvh\) - var\(--dsh-composer-height,152px\) - 24px\),calc\(var\(--dsh-conversation-viewport-height,100dvh\) \/ 2 - 94px\)\)\}/, 'dsh\'s panel: capped only under the mark');
    assert.equal((style.c[0].match(/data-session-panel=/g) ?? []).length, 1, 'no other rule changes dsh\'s panel');
    // The reply cards hide the chat (and dsh's panel in it) with visibility: the stack keeps its old place (review r1).
    dshPanel.checkVisibility = (o) => !o?.visibilityProperty; panel(); tr = panel();
    assert.equal(rootOf(tr).p['data-beside-dsh-panel'], undefined, 'dsh\'s panel hidden with the chat: the stack stays at its old place');
    assert.equal(attrs.get('data-composer-plus-status-seat'), 'open', 'hidden panel: the padding mark, so the reply cards make room');
    delete dshPanel.checkVisibility; panel(); tr = panel();
    assert.equal(attrs.get('data-composer-plus-status-seat'), 'dsh', 'the chat shows again: under dsh\'s panel');
    dshPanel.dataset.sessionPanel = 'overlay'; panel(); tr = panel();
    assert.equal(rootOf(tr).p['data-beside-dsh-panel'], undefined, 'dsh\'s panel over the chat (no room): the stack stays at its old place');
    assert.equal(attrs.get('data-composer-plus-status-seat'), 'open');
    dshPanel.dataset.sessionPanel = 'docked'; panel(); tr = panel();
    assert.equal(rootOf(tr).p['data-beside-dsh-panel'], '');
    assert.equal(placeBtn(tr), undefined);
    // İşlem akışı has no docked panel: `--cp-seat-end` keeps dsh's end inset of Sohbet for the message box, also after another
    // chat; not at another width of the chat body, and not after Sohbet shows without the docked panel.
    {
      const props = new Map(); let flow = true; let inset = ' 285.4px ';
      Object.assign(body, { clientWidth: 1160, querySelector: (s) => (s === '[data-chat-flow]' && flow ? {} : null),
        style: { getPropertyValue: (k) => props.get(k) ?? '', setProperty: (k, v) => { if (v === '') props.delete(k); else props.set(k, v); }, removeProperty: (k) => { props.delete(k); } } });
      body.ownerDocument.defaultView = { getComputedStyle: (el) => ({ getPropertyValue: (k) => (el === body && k === '--dsh-chat-end-inset' ? inset : '') }) };
      const draw = () => { panel(); tr = panel(); return props.get('--cp-seat-end'); };
      const toFlow = () => { flow = false; dshPanel.dataset.sessionPanel = undefined; return draw(); };
      const toChat = (mode) => { flow = true; dshPanel.dataset.sessionPanel = mode; return draw(); };
      assert.equal(draw(), '285.4px', 'docked: dsh\'s end inset');
      assert.equal(toFlow(), '285.4px', 'İşlem akışı: the inset of Sohbet stays'); assert.equal(attrs.get('data-composer-plus-status-seat'), 'open');
      layoutCleanups.length = 0; tr = panel(); for (const off of layoutCleanups.splice(0)) off();
      assert.equal(props.size, 0, 'unmounted: no variable on the chat body'); assert.equal(draw(), '285.4px', 'back from another chat, still İşlem akışı');
      body.clientWidth = 900; assert.equal(draw(), undefined, 'another width: the inset is not the one of Sohbet'); body.clientWidth = 1160;
      assert.equal(toChat('overlay'), undefined, 'Sohbet without a docked panel: 332px again'); assert.equal(toFlow(), undefined, 'and on İşlem akışı after it');
      inset = ''; assert.equal(toChat('docked'), undefined, 'no inset: nothing to keep'); inset = '0px'; assert.equal(draw(), '0px', 'docked with room to spare: no inset');
      // Review: dsh's width handle writes only the style of the chat body, and a panel that closes stays docked for 160 ms.
      inset = '288px'; const seen = []; const Before = globalThis.MutationObserver;
      globalThis.MutationObserver = class { constructor(fn) { this.fn = fn; } observe(target, options) { if (target === body) seen.push([this.fn, options]); } disconnect() {} };
      assert.equal(draw(), '288px'); const [changed, options] = seen.at(-1);
      assert.ok(options.attributes && options.attributeFilter.includes('style'), 'the style of the chat body is watched');
      inset = '186px'; changed(); assert.equal(props.get('--cp-seat-end'), '186px', 'another chat width: the new inset');
      if (Before === undefined) delete globalThis.MutationObserver; else globalThis.MutationObserver = Before;
      inset = '0px'; dshPanel.dataset.sessionPanelMotion = 'exit'; assert.equal(draw(), undefined, 'the panel closes: 332px, not its lost inset'); delete dshPanel.dataset.sessionPanelMotion;
      toChat('overlay'); toChat('docked'); inset = ''; draw(); for (const k of ['clientWidth', 'querySelector', 'style']) delete body[k];
    }
    for (const k of ['ownerDocument', 'contains', 'getBoundingClientRect']) delete body[k]; panel(); tr = panel();
    panel(); tr = panel(); assert.equal(rootOf(tr).p['data-beside-dsh-panel'], undefined, 'older dsh (no panel): the old place'); assert.equal(attrs.get('data-composer-plus-status-seat'), 'open');
  }
  // Unmount (the feature goes off, the chat closes): the cleanup of the newest draw takes the mark off dsh's chat body
  // (AGENTS.md rule 1). Only the panel's cleanups: the seat's own cleanup would take the seat away.
  layoutCleanups.length = 0; tr = panel();
  for (const off of layoutCleanups.splice(0)) off();
  assert.equal(attrs.has('data-composer-plus-status-seat'), false, 'unmounted: no mark on the chat body');
  tree = panel();
}
// Heading: h2 > button[aria-expanded]; no aria-label on a span.
const h2 = find(root, (n) => n.t === 'h2')[0]; assert.equal(find(h2, (n) => n.t === 'button' && n.p['aria-expanded'] === true).length, 1, 'h2 > button[aria-expanded]');
assert.equal(find(root, (n) => n.t === 'span' && n.p['aria-label'] !== undefined).length, 0, 'no aria-label on a span');
assert.match(text(h2), /status\.title/); assert.match(text(h2), /status\.updated/, 'the last update time');
// The list time in the narrow English panel (2026-12-17): the word and the clock are two spans in `.cp-st-tx` (CSS hides
// the word and keeps the clock: data-split); a text without the clock (a language pack without {time}) stays plain text.
{
  const timeOf = (tf) => { rt.reset(); const out = Panels({ ...panelProps, useSessions, useSessionStatus, t: tf }); const inner = out.c[0][0].portal; rt.reset();
    return find(inner.t(inner.p), (n) => n.p?.className === 'cp-st-time')[0]; };
  const split = timeOf((k, v) => (k === 'status.updated' ? `List ${v.time}` : t(k, v)));
  assert.equal(split.p['data-split'], '', 'the text has the clock: split');
  assert.equal(split.p.title, 'status.updatedHint', 'the hint stays on the time');
  const tx = split.c.flat(); assert.equal(tx.length, 1); assert.equal(tx[0].p.className, 'cp-st-tx');
  const [word, gap, clock] = tx[0].c.flat();
  assert.deepEqual([word.t, text(word), gap, clock.t], ['span', 'List', ' ', 'span'], 'the word, the space, the clock');
  assert.match(text(clock), /\d{2}\D\d{2}/, 'the last span is the clock'); assert.equal(`${text(word)}${gap}${text(clock)}`, `List ${text(clock)}`, 'the whole text stays');
  const plain = timeOf((k, v) => (k === 'status.updated' ? 'Updated' : t(k, v)));
  assert.equal(plain.p['data-split'], undefined, 'no clock in the text: not split');
  assert.deepEqual(plain.c.flat(), ['Updated'], 'the plain text'); assert.equal(find(plain, (n) => n.p?.className === 'cp-st-tx').length, 0);
}
// The tabs (the count bar went): each tab shows its count; the Sorun tab shows only with a Sorun card. The panel opens on
// the first tab with cards (not Notlar). Sürüyor counts what runs and Damon's queue; its line says each count.
const tabsOf = (tr) => find(tr, (n) => n.t === 'button' && n.p.role === 'tab');
const tabBtn = (tr, g) => tabsOf(tr).find((n) => n.p['data-tab'] === g);
const tabCount = (b) => text(find(b, (n) => n.p?.className === 'cp-td-count')[0]);
const tabPanel = (tr) => find(tr, (n) => n.p?.role === 'tabpanel')[0];
// A click on a tab (the pick stays for the chat, also after rt.clear()): the next draw shows that tab's body.
const showTab = (g) => { const b = tabBtn(panel(), g); assert.ok(b, `the ${g} tab`); b.p.onClick(); const tr = panel(); assert.equal(tabPanel(tr)?.p['data-tab'], g, `the ${g} tab is open`); return tr; };
{
  const list = find(root, (n) => n.p?.role === 'tablist'); assert.equal(list.length, 1, 'one tab list'); assert.equal(list[0].p.className, 'cp-st-tabs');
  const tabs = tabsOf(root);
  assert.deepEqual(tabs.map((b) => b.p['data-tab']), ['senden', 'suruyor', 'bitti', 'notes'], 'no Sorun tab without a Sorun card');
  assert.deepEqual(tabs.map((b) => text(find(b, (n) => n.t === 'span')[0])), ['cards.senden', 'cards.suruyor', 'cards.doneTab', 'cards.notesTab'], 'the tab labels');
  assert.deepEqual(tabs.map(tabCount), ['0', '2', '1', '0'], 'the counts: Sürüyor = what runs + Damon\'s queue, Bitti, Notlar');
  assert.deepEqual(tabs.map((b) => b.p['aria-selected']), [false, true, false, false], 'the first tab with cards is open');
  assert.deepEqual(tabs.map((b) => b.p.tabIndex), [-1, 0, -1, -1], 'roving tabindex');
  assert.ok(tabs.every((b) => b.p.className === 'cp-st-tab' && b.p['aria-controls'] === 'cp-td-s-assistant-panel'), 'each tab controls the tab body');
  const tp = tabPanel(root); assert.ok(tp, 'the tab body');
  assert.deepEqual([tp.p.id, tp.p['data-tab'], tp.p['aria-labelledby']], ['cp-td-s-assistant-panel', 'suruyor', 'cp-td-s-assistant-tab-suruyor']);
  assert.equal(text(find(tp, (n) => n.p?.className === 'cp-st-runline')[0]), 'cards.running:{"count":1} · cards.queued:{"count":1}', 'what runs, then Damon\'s queue');
  // Today's date: the tooltip of the title button.
  const head = find(h2, (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0]; assert.ok(head, 'the title button');
  assert.equal(typeof head.p.title, 'string'); assert.notEqual(head.p.title.trim(), '', 'today\'s date');
  assert.match(head.p.title, new RegExp(`(^|\\D)${new Date(NOW).getDate()}(\\D|$)`), 'the date names today\'s day');
}
const refresh = find(root, (n) => n.t === 'button' && n.p['aria-label'] === 'status.refresh')[0]; assert.ok(refresh, 'Refresh button with an aria-label');
// No summary by default: the Host has one (the assistant wrote it without a request), but the panel shows no card and
// no summary line in a project row. Get summary is a text button next to Refresh.
assert.equal(find(root, (n) => n.p?.className === 'cp-st-summary').length, 0, 'no summary card by default');
assert.doesNotMatch(text(root), /Login page done/, 'no summary text anywhere by default');
const summarize = find(root, (n) => n.t === 'button' && /-summarize$/.test(n.p.id ?? ''))[0];
assert.ok(summarize, 'Get summary button'); assert.equal(summarize.p['aria-label'], 'status.summarize', 'its name'); assert.equal(summarize.p.title, 'status.summarize', 'and its tooltip');
assert.equal(summarize.p.className, 'cp-st-ask cp-st-sumbtn', 'the written button of the header');
assert.equal(summarize.p['aria-disabled'], false); assert.equal(text(summarize).trim(), 'status.summarize', 'a written button: its text is the label');
assert.equal(find(summarize, (n) => n.p?.className === 'cp-st-spin').length, 0, 'no spinner while nothing waits');
// To-do items (Damon's item is behind the Sürüyor filter's "Damon'ın sırası" chip: see below); your own note (an item of
// yours without a mark) is behind the Kararlar button at the bottom (Furkan, 2026-11-24): the panel shows no note text
// and no → or × of a note.
assert.doesNotMatch(text(root), /Prosolocal'i internete açmak/, 'the note is in the Kararlar dialog');
assert.equal(find(root, (n) => n.t === 'button' && /todos\.handover:/.test(n.p['aria-label'] ?? '')).length, 0, 'no → of a note in the panel');
const decideBtn = (tr) => find(tr, (n) => n.t === 'button' && /-decide$/.test(n.p.id ?? ''))[0];
{
  // One decision center, inside the Notlar tab (Furkan, 2026-12-22): the panel has no Kararlar button above the tabs.
  assert.equal(decideBtn(root), undefined, 'no decision center above the tabs');
  const b = decideBtn(tabPanel(showTab('notes')));
  assert.ok(b); assert.equal(b.p['aria-haspopup'], 'dialog'); assert.equal(b.p['aria-expanded'], false);
  assert.equal(b.p['aria-label'], 'decide.title: 0');
  assert.equal(find(b, (n) => n.p?.['data-decide-count'] !== undefined).length, 0);
  showTab('suruyor');
}
const cardKeys = (tr, g) => find(tr, (n) => n.t === 'li' && n.p.className === 'cp-cs-card' && n.p['data-card'] === g).map((n) => n.p['data-key']);
// The Sürüyor filter's chips (one kind shows at a time; the choice stays in this browser).
const pickFilter = (f) => find(panel(), (n) => n.t === 'button' && n.p['data-filter'] === f)[0].p.onClick();
assert.deepEqual(cardKeys(root, 'suruyor'), ['c-run'], 'Sürüyor, Çalışıyor (the default): the running task');
pickFilter('todo'); assert.deepEqual(cardKeys(panel(), 'suruyor'), ['bbbbbbbb'], 'Damon\'ın sırası: Damon\'s item');
pickFilter('running');
assert.deepEqual(cardKeys(root, 'bitti'), [], 'the Sürüyor tab shows no Bitti card');
const doneTree = showTab('bitti');
assert.deepEqual(cardKeys(doneTree, 'bitti'), ['c-done'], 'Bugün bitti: the ended task');
assert.deepEqual(cardKeys(doneTree, 'suruyor'), [], 'the Bitti tab shows no Sürüyor card');
// Tasks: state, time, result; a click opens its chat.
const taskCard = (tr, key) => find(tr, (n) => n.t === 'li' && n.p['data-key'] === key)[0];
assert.match(text(taskCard(root, 'c-run')), /cards\.suruyor: .*Research Rome/, 'the group names the state (short lines: only the time)'); assert.doesNotMatch(text(taskCard(root, 'c-run')), /status\.task\.running/); assert.match(text(taskCard(doneTree, 'c-done')), /Flights found: 3 options/);
{ const when = find(taskCard(root, 'c-run'), (n) => n.p?.className === 'cp-cs-when')[0]; assert.ok(when, 'the time line'); assert.match(text(when), /dk|min/, 'the time it runs'); }
find(taskCard(root, 'c-run'), (n) => n.t === 'button' && n.p.className === 'cp-cs-title')[0].p.onClick(); assert.deepEqual(opened, ['c-run'], 'the title opens the task\'s chat');
showTab('suruyor');
// A card's open "…" menu (dsh portals it out of the tab body) keeps its own card's button row open through the anchor's
// aria-expanded (CSS above); closing it clears the mark.
{
  showTab('bitti');
  const doneAnchor = () => find(panel(), (n) => n.t === 'Menu' && n.p.anchor?.p?.['data-more'] === 'c-done')[0].p.anchor;
  assert.equal(doneAnchor().p['aria-expanded'], false, 'no open card menu');
  doneAnchor().p.onClick();
  assert.equal(doneAnchor().p['aria-expanded'], true, 'the open card menu marks its button');
  doneAnchor().p.onClick();
  assert.equal(doneAnchor().p['aria-expanded'], false, 'the closed card menu clears the mark');
  const headMenu = () => find(panel(), (n) => n.t === 'Menu' && n.p.anchor?.p?.['data-composer-plus-status-menu'] === '')[0];
  headMenu().p.anchor.p.onClick(); assert.equal(headMenu().p.open, true, 'the header\'s menu is open');
  headMenu().p.anchor.p.onClick(); assert.equal(headMenu().p.open, false);
}
// Projects (a row in the header's "…" menu): closed rows with one line (the summary's sentence, else the chat count).
const projectsBtn = () => find(panel(), (n) => n.t === 'button' && /-projects$/.test(n.p.id ?? ''))[0];
// A menu row closes the menu: it says the state with data-open, not aria-expanded (review 1, 2026-12-16).
assert.equal(projectsBtn().p['data-open'], 'false', 'the projects are behind their button'); assert.equal(projectsBtn().p['aria-expanded'], undefined, 'no aria-expanded on a menu row'); assert.equal(find(root, (n) => n.p?.className === 'cp-st-row').length, 0);
projectsBtn().p.onClick(); tree = panel();
let rows = find(tree, (n) => n.t === 'button' && n.p.className === 'cp-st-row' && n.p['aria-expanded'] !== undefined);
assert.deepEqual(rows.map((r) => r.p['aria-expanded']), [false, false], 'closed by default');
assert.match(text(rows[0]), /status\.projectChats:\{"count":2\}/); assert.match(text(rows[1]), /status\.projectChats:\{"count":1\}/);
const nameOf = (b) => text(find(b, (n) => n.p?.className === 'cp-st-name')[0]);
assert.doesNotMatch(nameOf(rows[0]).replace(/\s/g, ''), /[▸▾]/, 'F-10: the arrow is not in the name text');
assert.ok(find(rows[0], (n) => n.p?.['aria-hidden'] === true && /[▸▾]/.test(text(n))).length === 1, 'F-10: the arrow is aria-hidden');
const before = gets.length;
rows[0].p.onClick(); tree = panel();
rows = find(tree, (n) => n.t === 'button' && n.p.className === 'cp-st-row' && n.p['aria-expanded'] !== undefined);
assert.equal(rows[0].p['aria-expanded'], true);
// The detail reads the project's git details once.
const detail = find(tree, (n) => n.t?.name === 'ProjectDetail')[0];
assert.ok(detail, 'the open row shows its detail');
const D = detail.t; let dTree;
const drawDetail = () => { rt.reset(); return D(detail.p); };
dTree = drawDetail(); runEffects(rt.effects()); await tick();
assert.ok(gets.slice(before).some((u) => /project=w-web/.test(u)), 'git details on open');
const once = gets.length; dTree = drawDetail(); runEffects(rt.effects()); await tick();
assert.equal(gets.length, once, 'the git details are read once, not at each draw');
dTree = D(detail.p);
assert.match(text(dTree), /Login page/); assert.match(text(dTree), /status\.branch:\{"branch":"feature\/x"\}/); assert.match(text(dTree), /abc1234/); assert.match(text(dTree), /Fix login/);
find(dTree, (n) => n.t === 'button' && n.p.className === 'cp-st-link')[0].p.onClick(); assert.deepEqual(opened, ['c-run', 's-web'], 'a chat link opens the chat');
// Get summary: one click asks the assistant (a POST), opens the card with "Preparing the summary…" (only there: the button
// is aria-disabled and keeps its label). The new summary replaces the placeholder; a project name in it opens and focuses the project row.
{
  mem.clear(); summary = { at: NOW - 60000, projects: [{ project: 'acme-web', text: 'Old summary.' }] }; await panelProps.store.load('s-assistant');
  const p0 = posts.length;
  find(panel(), (n) => n.t === 'button' && /-summarize$/.test(n.p.id ?? ''))[0].p.onClick();
  tree = panel();
  let c = find(tree, (n) => n.p?.className === 'cp-st-summary')[0];
  assert.ok(c, 'the card opens at once'); assert.match(text(c), /status\.summaryWaiting/);
  assert.equal(find(tree, (n) => /-summarize$/.test(n.p?.id ?? ''))[0].p['aria-disabled'], true);
  // One place says it: the card. The button keeps its label and has no second spinner.
  assert.deepEqual(waitMarks(tree), ['cp-st-wait', 'cp-st-spin'], 'one "Preparing the summary…" with one spinner, in the card');
  assert.equal(find(tree, (n) => /-summarize$/.test(n.p?.id ?? ''))[0].p['aria-label'], 'status.summarize');
  await tick();
  // The panel folded while the card waits: the button says it (the card does not show); unfolded, the card again.
  const head = () => find(panel(), (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0];
  head().p.onClick(); assert.deepEqual(waitMarks(panel()), ['cp-st-spin'], 'folded: one spinner, in the button');
  assert.equal(find(panel(), (n) => /-summarize$/.test(n.p?.id ?? ''))[0].p['aria-label'], 'status.summaryWaiting', 'folded: the button\'s name says it');
  head().p.onClick(); assert.deepEqual(waitMarks(panel()), ['cp-st-wait', 'cp-st-spin'], 'unfolded: the card again');
  assert.deepEqual(posts.slice(p0), [{ sessionId: 's-assistant', action: 'summary' }], 'one summary request');
  assert.equal(panelProps.store.of('s-assistant').ask.state, 'waiting');
  // A second click while it waits does nothing.
  assert.equal(await panelProps.store.askSummary('s-assistant'), false); assert.equal(posts.length - p0, 1, 'one request at a time');
  // The summary that the request asked for (not older than the request) comes: the card shows it with its time.
  const at = new Date(NOW); at.setHours(9, 56, 0, 0);
  summary = { at: Math.max(askedAt, at.getTime()), projects: [{ project: 'acme-web', text: 'Login page done.' }, { project: 'other-proj', text: 'Not in the list.' }] };
  await panelProps.store.load('s-assistant'); askedAt = null; tree = panel(); c = find(tree, (n) => n.p?.className === 'cp-st-summary')[0];
  assert.equal(panelProps.store.of('s-assistant').ask.state, 'done');
  // The card is one short row (Furkan, 2026-11-27): the time and the project names; the texts are in the summary window.
  assert.match(text(c), /acme-web · other-proj/); assert.doesNotMatch(text(c), /Login page done|summaryWaiting|Old summary/);
  assert.match(text(find(c, (n) => n.t === 'h3')[0]).trim(), /^status\.summary · \d{2}[.:]\d{2}/, 'a neutral title with the time');
  // The answer to Get summary opens the window by itself (Damon, 2026-11-27), once per request: after its close, the next
  // draws do not open it again.
  runEffects(rt.effects()); tree = panel();
  assert.ok(summaryWin(tree), 'the answer to Get summary opens the summary window by itself');
  summaryWin(tree).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tree = panel(); runEffects(rt.effects()); tree = panel();
  assert.equal(summaryWin(tree), undefined, 'closed: the same answer does not open it again');
  c = find(tree, (n) => n.p?.className === 'cp-st-summary')[0];
  // One click on the row opens the window (a portal into the page body): one card per project, the name and the text.
  c.p.onClick({ target: { closest: () => null } }); tree = panel();
  const win = summaryWin(tree); assert.ok(win, 'a click on the row opens the summary window');
  assert.equal(find(tree, (n) => n.portal?.t?.name === 'SummaryDialog')[0].host, globalThis.document.body, 'over the whole page');
  const winTree = win.t(win.p);
  assert.deepEqual(find(winTree, (n) => n.p?.className === 'cp-sm-card').map((n) => text(n).replace(/\s+/g, ' ').trim()), ['acme-web Login page done.', 'other-proj Not in the list.'], 'one card per project');
  const link = find(winTree, (n) => n.t === 'button' && n.p.className === 'cp-sm-link'); assert.equal(link.length, 1, 'only a listed project is a link');
  link[0].p.onClick(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(summaryWin(panel()), undefined, 'the link closes the window');
  assert.deepEqual(focused.at(-1), 'cp-st-s-assistant-w-web'); assert.deepEqual(scrolled.at(-1), 'cp-st-s-assistant-w-web');
  // Close: the card goes and stays hidden, also when a new summary comes without a request (a morning automation).
  find(panel(), (n) => n.t === 'button' && n.p['aria-label'] === 'status.hideSummary')[0].p.onClick();
  assert.equal(find(panel(), (n) => n.p?.className === 'cp-st-summary').length, 0, 'closed');
  assert.equal(focused.at(-1), 'cp-td-s-assistant-summarize', 'the focus goes to Get summary');
  summary = { at: NOW + 1, projects: [{ project: 'acme-web', text: 'Unasked summary.' }] }; await panelProps.store.load('s-assistant');
  tree = panel(); assert.equal(find(tree, (n) => n.p?.className === 'cp-st-summary').length, 0, 'an unrequested summary does not open the card');
  assert.doesNotMatch(text(tree), /Unasked summary/);
  // The next click always asks for a fresh summary (the stored one is not shown as new).
  const p1 = posts.length; await panelProps.store.askSummary('s-assistant');
  assert.equal(posts.length - p1, 1, 'a new request'); assert.equal(panelProps.store.of('s-assistant').ask.state, 'waiting', 'waits for a summary not older than the request');
  // You type while it waits (the focus is in the message box): its answer opens only the row, not the window.
  document.activeElement = { closest: (sel) => (sel.includes('[contenteditable]') ? {} : null) };
  summary = { at: askedAt, projects: [{ project: 'acme-web', text: 'Fresh.' }] }; await panelProps.store.load('s-assistant'); askedAt = null;
  panel(); runEffects(rt.effects()); tree = panel(); document.activeElement = null;
  assert.match(text(find(tree, (n) => n.p?.className === 'cp-st-summary')[0]), /acme-web/);
  assert.equal(summaryWin(tree), undefined, 'while you type, the answer opens only the row');
  // dsh asks something (its question card) when the answer comes: only the row (review 4).
  askedAt = NOW + 5001; await panelProps.store.askSummary('s-assistant');
  statuses.set('s-assistant', { running: false, pendingInteraction: { kind: 'question', key: 'q-sum' } });
  summary = { at: askedAt, projects: [{ project: 'acme-web', text: 'Asked.' }] }; await panelProps.store.load('s-assistant'); askedAt = null;
  panel(); runEffects(rt.effects()); tree = panel(); statuses.set('s-assistant', { running: false });
  assert.equal(summaryWin(tree), undefined, 'while dsh asks, the answer opens only the row');
  // A new decision opens the Kararlar peek in the same draw (DecidePeek's effect runs before the panel's): only the row.
  askedAt = NOW + 5002; await panelProps.store.askSummary('s-assistant');
  summary = { at: askedAt, projects: [{ project: 'acme-web', text: 'Peek.' }] }; await panelProps.store.load('s-assistant'); askedAt = null;
  tree = panel(); find(tree, (n) => n.t?.name === 'DecidePeek')[0].p.onPeek(); runEffects(rt.effects()); tree = panel();
  assert.ok(find(tree, (n) => n.portal?.t?.name === 'DecisionDialog')[0], 'the Kararlar peek is open');
  assert.equal(summaryWin(tree), undefined, 'with the Kararlar peek of the same draw, the answer opens only the row');
  find(tree, (n) => n.portal?.t?.name === 'DecisionDialog')[0].portal.p.onClose(); await new Promise((r) => setTimeout(r, 5)); tree = panel();
  // Another dialog or menu is on screen (dsh's own, a "…" menu) when the answer comes: only the row (review 5).
  askedAt = NOW + 5003; await panelProps.store.askSummary('s-assistant');
  document.querySelectorAll = () => [{ isConnected: true, checkVisibility: () => true }];
  summary = { at: askedAt, projects: [{ project: 'acme-web', text: 'Menu.' }] }; await panelProps.store.load('s-assistant'); askedAt = null;
  panel(); runEffects(rt.effects()); tree = panel(); delete document.querySelectorAll;
  assert.equal(summaryWin(tree), undefined, 'with another dialog or menu on screen, the answer opens only the row');
  // Review 6. You leave the Damon chat while it waits (dsh unmounts the panel), come back, then the answer comes: only the row.
  askedAt = NOW + 5004; await panelProps.store.askSummary('s-assistant');
  { const n = cleanups.length; panel(); runEffects(rt.effects()); for (const off of cleanups.splice(n)) off(); }
  assert.equal(panelProps.store.of('s-assistant').ask.away, true, 'the unmount marks the request that waits');
  rt.clear(); panel(); runEffects(rt.effects());
  summary = { at: askedAt, projects: [{ project: 'acme-web', text: 'Away.' }] }; await panelProps.store.load('s-assistant'); askedAt = null;
  panel(); runEffects(rt.effects()); tree = panel();
  assert.equal(summaryWin(tree), undefined, 'after you left the chat while it waited, the answer opens only the row');
  // dsh's fullscreen right panel covers the chat (it stays mounted under it), or the page is hidden: only the row.
  const hit = { tag: 'in-chat' };
  Object.assign(body, { getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 600 }), contains: (n) => n === hit });
  for (const [what, setup] of [['inside', () => { document.elementFromPoint = () => hit; }], ['covered', () => { document.elementFromPoint = () => ({ tag: 'fullscreen-panel' }); }],
    ['hidden page', () => { document.elementFromPoint = () => hit; document.visibilityState = 'hidden'; }],
    // The chat body is wider than the viewport (its middle is off screen): the point is the middle of its part in the
    // viewport, which is the chat (review 7: the clamp). dsh's elementFromPoint gives null outside the viewport.
    ['partly off screen', () => { globalThis.innerWidth = 1000; globalThis.innerHeight = 700; body.getBoundingClientRect = () => ({ left: 0, top: 0, right: 2500, bottom: 600 });
      document.elementFromPoint = (x, y) => (x >= 0 && x < innerWidth && y >= 0 && y < innerHeight ? hit : null); }]]) {
    askedAt = NOW + 5005 + what.length; await panelProps.store.askSummary('s-assistant'); setup();
    summary = { at: askedAt, projects: [{ project: 'acme-web', text: what }] }; await panelProps.store.load('s-assistant'); askedAt = null;
    panel(); runEffects(rt.effects()); tree = panel(); document.visibilityState = 'visible';
    if (what === 'inside' || what === 'partly off screen') { assert.ok(summaryWin(tree), `${what}: the chat on screen, the answer opens the window`); summaryWin(tree).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tree = panel(); }
    else assert.equal(summaryWin(tree), undefined, `${what}: the answer opens only the row`);
  }
  delete document.elementFromPoint; delete body.getBoundingClientRect; delete body.contains; delete globalThis.innerWidth; delete globalThis.innerHeight;
  // A summary from another day does not show (the card says only Summary, no names, no window).
  summary = { at: NOW - 86400000 * 2, projects: [{ project: 'old-proj', text: 'Old.' }] }; await panelProps.store.load('s-assistant');
  assert.doesNotMatch(text(find(panel(), (n) => n.p?.className === 'cp-st-summary')[0]), /old-proj/, 'only today\'s summary');
  assert.equal(find(panel(), (n) => n.p?.['data-composer-plus-summary-open'] !== undefined).length, 0, 'no open icon without a summary');
  find(panel(), (n) => n.t === 'button' && n.p['aria-label'] === 'status.hideSummary')[0].p.onClick();
  summary = { at: NOW, projects: [{ project: 'acme-web', text: 'Login page done.' }] }; await panelProps.store.load('s-assistant'); rt.clear();
}
// The morning summary: a summary that the Host marks `show` (written in a scheduled turn, or the answer to Get summary)
// opens the card without a click. After its close button the same summary stays closed (this browser keeps its time);
// the next one opens it again. The answer to a request whose card you closed while it waited does not open it.
{
  const store = panelProps.store; const cardOf = () => find(panel(), (n) => n.p?.className === 'cp-st-summary')[0];
  const close = () => find(panel(), (n) => n.t === 'button' && n.p['aria-label'] === 'status.hideSummary')[0].p.onClick();
  const p0 = posts.length;
  summary = { at: NOW - 3000, show: true, projects: [{ project: 'acme-web', text: 'Morning summary.' }] }; await store.load('s-assistant');
  assert.match(text(cardOf()), /acme-web/, 'the morning summary opens the card'); assert.equal(posts.length, p0, 'no request');
  assert.equal(summaryWin(panel()), undefined, 'but not the window: only a click or the answer to Get summary opens it');
  close(); await store.load('s-assistant');
  assert.equal(cardOf(), undefined, 'closed: the same summary does not open it again');
  assert.equal(mem.get('dsh-composer-plus.status-summary-closed'), String(NOW - 3000), 'kept for a reload');
  summary = { at: NOW - 2000, show: true, projects: [{ project: 'acme-web', text: 'Next morning.' }] }; await store.load('s-assistant');
  assert.ok(cardOf(), 'the next morning summary opens it again');
  close();
  await store.askSummary('s-assistant'); close();
  summary = { at: askedAt, show: true, projects: [{ project: 'acme-web', text: 'Answer.' }] }; askedAt = null; await store.load('s-assistant');
  assert.equal(store.of('s-assistant').ask.state, 'done'); assert.equal(cardOf(), undefined, 'closed while it waited: its answer opens nothing');
  // A reload on a later day: yesterday's morning summary opens no (empty) card.
  summary = { at: NOW - 86400000 * 2, show: true, projects: [{ project: 'acme-web', text: 'Two days ago.' }] }; await store.load('s-assistant');
  assert.equal(cardOf(), undefined, 'an older day\'s summary opens nothing');
  summary = { at: NOW, projects: [{ project: 'acme-web', text: 'Login page done.' }] }; await store.load('s-assistant'); rt.clear();
}
// The summary window (Furkan, 2026-11-27: "özet de kartlar gibi olsun ortada açılsın her proje için ayrı bir kart şeklinde
// görünsün"): the open icon of the row and a click on the row open it; a click on the row's buttons or the end of a text
// selection does not; a summary that Get summary did not ask for never opens it; its close gives the focus back to the open
// icon. The old height separator is gone.
{
  const store = panelProps.store;
  summary = { at: NOW + 10, show: true, projects: Array.from({ length: 8 }, (_, i) => ({ project: `proj-${i + 1}`, text: `Text ${i + 1}.` })) }; await store.load('s-assistant');
  let tr = panel(); const card = find(tr, (n) => n.p?.className === 'cp-st-summary')[0];
  assert.equal(find(tr, (n) => n.p?.role === 'separator').length, 0, 'no height separator');
  assert.equal(card.p.style, undefined, 'no max-height');
  const openBtn = find(card, (n) => n.p?.['data-composer-plus-summary-open'] !== undefined)[0];
  assert.deepEqual([openBtn.t, openBtn.p.className, openBtn.p['aria-label'], openBtn.p.title, openBtn.p['aria-haspopup'], openBtn.p['aria-expanded']],
    ['button', 'cp-td-btn', 'status.openSummary', 'status.openSummary', 'dialog', false], 'an icon button with its name and tooltip');
  assert.equal(find(openBtn, (n) => typeof n === 'string' && n.trim() !== '').length + find(openBtn.c, (n) => typeof n?.c?.[0] === 'string' && n.t !== 'path').length, 0, 'no text in it');
  // A click on the hide button, or a click that ends a text selection, opens nothing.
  card.p.onClick({ target: { closest: (sel) => (sel === 'button, a' ? {} : null) } }); assert.equal(summaryWin(panel()), undefined, 'a click on a button of the row');
  const realSel = globalThis.getSelection; globalThis.getSelection = () => ({ isCollapsed: false });
  card.p.onClick({ target: { closest: () => null }, currentTarget: { contains: () => true } }); assert.equal(summaryWin(panel()), undefined, 'the end of a text selection in the row');
  // An older selection elsewhere (on the canvas, in the chat) does not block the click.
  card.p.onClick({ target: { closest: () => null }, currentTarget: { contains: () => false } }); globalThis.getSelection = realSel;
  assert.ok(summaryWin(panel()), 'a selection outside the row does not block the click'); summaryWin(panel()).p.onClose(); await new Promise((r) => setTimeout(r, 5));
  openBtn.p.onClick(); tr = panel();
  const win = summaryWin(tr); assert.ok(win, 'the open icon opens the window');
  assert.equal(find(tr, (n) => n.p?.['data-composer-plus-summary-open'] !== undefined)[0].p['aria-expanded'], true);
  assert.equal(find(win.t(win.p), (n) => n.p?.className === 'cp-sm-card').length, 8, '8 projects, 8 cards');
  // The focus goes back in the draw that removes the window, once, and not in a timer: on a slow page, a timer ran after you
  // (or a test) had moved the focus to Refresh, and took it away (browser-status-refresh in CI, 2026-12-29).
  const back = focused.length; win.p.onClose();
  assert.equal(focused.length, back, 'not before the draw: the page behind the open window takes no focus'); tr = panel();
  assert.equal(summaryWin(tr), undefined, 'closed'); assert.deepEqual(focused.slice(back), ['cp-td-s-assistant-summary-open'], 'the focus goes back to the open icon in the same draw');
  await new Promise((r) => setTimeout(r, 5)); tr = panel();
  assert.equal(focused.length, back + 1, 'no later focus: the control that you go to next keeps it');
  // A newer summary that Get summary did not ask for (a morning summary) comes while the window is closed: still closed.
  summary = { at: NOW + 11, show: true, projects: [{ project: 'acme-web', text: 'Newer.' }] }; await store.load('s-assistant');
  assert.equal(summaryWin(panel()), undefined, 'a new summary opens no window');
  // The window is open when the summary goes (a read on the next day): it closes, and the next summary does not open it.
  find(panel(), (n) => n.p?.['data-composer-plus-summary-open'] !== undefined)[0].p.onClick(); assert.ok(summaryWin(panel()), 'open');
  summary = { at: NOW - 86400000 * 2, show: true, projects: [{ project: 'acme-web', text: 'Two days ago.' }] }; await store.load('s-assistant');
  const fBefore = focused.length; document.activeElement = document.body;
  panel(); assert.equal(summaryWin(panel()), undefined, 'no summary: the window closes');
  await new Promise((r) => setTimeout(r, 5)); document.activeElement = null;
  assert.equal(focused.at(-1), 'cp-td-s-assistant', 'its open icon went: the focus goes to the panel title, not the page'); assert.ok(focused.length > fBefore);
  summary = { at: NOW + 12, show: true, projects: [{ project: 'acme-web', text: 'Today again.' }] }; await store.load('s-assistant');
  assert.ok(find(panel(), (n) => n.p?.className === 'cp-st-summary')[0], 'the row again'); assert.equal(summaryWin(panel()), undefined, 'the next summary opens no window');
  store.hideSummary('s-assistant');
  summary = { at: NOW, projects: [{ project: 'acme-web', text: 'Login page done.' }] }; await store.load('s-assistant'); rt.clear();
}

// Card groups (2026-11-19; tabs since 2026-12-15): the marks and the owners put each item in its card group, one tab per
// group; your own notes are behind the Kararlar button of the Notlar tab; each card has its type for a screen reader; no
// owner line.
const cardsOf = (tr, g) => find(tr, (n) => n.t === 'li' && n.p.className === 'cp-cs-card' && n.p['data-card'] === g);
{
  const saved = items;
  items = [{ id: '11111111', text: 'U1', owner: 'user', created: 1 }, { id: '22222222', text: 'A1', owner: 'agent', created: 2 }, { id: '33333333', critical: true, text: 'Senden: SAP alanını aç', owner: 'user', created: 3 },
    { id: '44444444', text: 'Sorun: Gece denetimi hata verdi', owner: 'agent', created: NOW - 60000 }, { id: '55555555', text: 'U2', owner: 'user', created: 5 }];
  await panelProps.store.load('s-assistant'); rt.clear();
  // The order of the tabs: Sorun (it has a card now), Senden, Sürüyor, Bugün bitti, your notes.
  let tr = panel();
  assert.deepEqual(tabsOf(tr).map((n) => n.p['data-tab']), ['sorun', 'senden', 'suruyor', 'bitti', 'notes']);
  assert.deepEqual(tabsOf(tr).map(tabCount), ['1', '1', '2', '1', '0'], 'the counts: Sorun, Senden, Sürüyor (1 runs, 1 queued), Bitti, Notlar (2 notes)');
  tr = showTab('sorun');
  assert.deepEqual(cardsOf(tr, 'sorun').map((n) => n.p['data-key']), ['44444444'], 'Sorun: the "Sorun:" item');
  assert.match(text(cardsOf(tr, 'sorun')[0]), /cards\.sorun: .*Gece denetimi hata verdi/, 'the card type for a screen reader, the title without the mark');
  assert.ok(find(cardsOf(tr, 'sorun')[0], (n) => n.t === 'span' && n.p['aria-hidden'] === true && text(n) === '▲').length === 1, 'the symbol is hidden from a screen reader');
  tr = showTab('senden');
  assert.deepEqual(cardsOf(tr, 'senden').map((n) => n.p['data-key']), ['33333333'], 'Senden: the "Senden:" item');
  showTab('suruyor'); pickFilter('todo'); assert.ok(cardsOf(panel(), 'suruyor').some((n) => n.p['data-key'] === '22222222'), 'Damon\'s item: Sürüyor (Damon\'ın sırası)'); pickFilter('running');
  for (const g of ['sorun', 'senden', 'suruyor', 'bitti', 'notes']) { const tp = tabPanel(showTab(g)); assert.ok(tp, `the ${g} tab body`); assert.doesNotMatch(text(tp), /todos\.owner/, `no owner line (${g})`); }
  showTab('suruyor'); pickFilter('todo');
  { const tp = tabPanel(panel()); assert.ok(tp && cardsOf(tp, 'suruyor').length > 0, 'Damon\'s queue shows'); assert.doesNotMatch(text(tp), /todos\.owner/, 'no owner line (Damon\'s queue)'); }
  pickFilter('running');
  // Kararlar: the button counts the notes; a click opens the decision dialog (a portal into the page body, not into the
  // panel or the chat) with your notes; closing it gives the focus back to the button. The answered notes of the dialog
  // leave the badge at once (Damon removes them from the list later).
  tr = showTab('notes');
  let b = decideBtn(tr);
  assert.match(text(tabPanel(tr)), /decide\.title decide\.noDecisions/);
  assert.doesNotMatch(text(tabPanel(tr)), /decide\.notesCount/, 'the old Notes row is gone: one decision center');
  const dialogOf = (t2) => find(t2, (n) => n.t?.name === 'DecisionDialog')[0];
  assert.equal(dialogOf(tr), undefined, 'closed at first');
  b.p.onClick(); tr = panel();
  const portal = find(tr, (n) => n.portal?.t?.name === 'DecisionDialog')[0];
  assert.equal(portal.host, globalThis.document.body, 'over the whole page: portaled into the body');
  assert.equal(decideBtn(tr).p['aria-expanded'], true);
  assert.deepEqual(dialogOf(tr).p.notes.map((i) => i.id), [], 'ordinary (non-critical) notes stay off the panel');
  dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
  assert.equal(dialogOf(tr), undefined, 'closed'); assert.equal(focused.at(-1), 'cp-td-s-assistant-decide', 'the focus goes back to the button');
  // Decisions: a critical "Karar ver" note (or a critical note with options) is a decision; the badge counts them.
  items = [...items, { id: '66666666', critical: true, text: 'Karar ver: rapor şablonu', owner: 'user', created: 6, options: ['Kısa (Önerilen)', 'Uzun'] }, { id: '77777777', critical: true, text: 'Karar ver: yedek saati', owner: 'user', created: 7 }];
  await panelProps.store.load('s-assistant'); tr = panel(); b = decideBtn(tr);
  assert.equal(text(find(b, (n) => n.p?.['data-decide-count'] !== undefined)[0]), '2', 'the badge: the open decisions');
  assert.equal(b.p['aria-label'], 'decide.title: 2');
  panelProps.offers.setChoice('s-assistant', { offer: { seq: 40, topic: 'Karar ver: rapor şablonu', options: [{ label: 'Uzun' }, { label: 'Kısa' }] } });
  assert.equal(decideBtn(panel()).p['aria-label'], 'decide.title: 2', 'a live copy counts once');
  panelProps.offers.setChoice('s-assistant', { offer: { seq: 41, options: [{ label: 'X' }, { label: 'Y' }] } });
  assert.equal(decideBtn(panel()).p['aria-label'], 'decide.title: 3', 'a distinct live choice joins the decisions');
  panelProps.offers.setChoice('s-assistant', undefined);
  b.p.onClick(); tr = panel();
  dialogOf(tr).p.setDecide((d) => ({ ...d, answered: new Map([...d.answered, ['66666666', Date.now()]]) })); tr = panel();
  assert.equal(text(find(decideBtn(tr), (n) => n.p?.['data-decide-count'] !== undefined)[0]), '1', 'an answered decision leaves the badge at once');
  assert.ok(panelProps.store.of('s-assistant').items.some((i) => i.id === '66666666'), 'the client removes nothing');
  // Furkan, 2026-11-26 (an answered card came back after 60 s): the answered id and the typed text of a card stay while
  // the item is on the list, also an hour later and in a new panel (the panel draws again, its state starts new).
  dialogOf(tr).p.setDecide((d) => ({ ...d, drafts: new Map([['77777777', 'yarın 05:00']]) })); tr = panel();
  const realNow = Date.now; Date.now = () => realNow() + 3600000;
  rt.clear(); tr = panel(); b = decideBtn(tr); runEffects(rt.effects());
  assert.equal(text(find(b, (n) => n.p?.['data-decide-count'] !== undefined)[0]), '1', 'a new panel an hour later: the answered decision is still out');
  b.p.onClick(); tr = panel();
  assert.ok(dialogOf(tr).p.decide.answered.has('66666666'), 'the answered id is kept for the chat');
  assert.equal(dialogOf(tr).p.decide.drafts.get('77777777'), 'yarın 05:00', 'and the typed text of a card');
  Date.now = realNow;
  // Damon removed the answered item: its id leaves `answered` (and a text of a removed item leaves `drafts`).
  items = items.filter((i) => i.id !== '66666666'); await panelProps.store.load('s-assistant'); tr = panel(); runEffects(rt.effects()); tr = panel();
  assert.equal(dialogOf(tr).p.decide.answered.has('66666666'), false, 'the id goes when the item left the list');
  assert.equal(dialogOf(tr).p.decide.drafts.get('77777777'), 'yarın 05:00', 'a text of an item still on the list stays');
  // Review 2: a send that fails after the panel went away (another chat on screen) still brings back the card, its text
  // and the reason: the per-chat state is written at once, not in a React updater of the gone panel.
  {
    const set = dialogOf(tr).p.setDecide; rt.clear(); // the panel unmounts; its setter stays in the send's closure
    set((d) => ({ ...d, answered: new Map([...d.answered, ['77777777', Date.now()]]), drafts: new Map() })); // the send started
    set((d) => { const answered = new Map(d.answered); answered.delete('77777777'); return { ...d, answered, drafts: new Map([['77777777', 'yarın 05:00']]), error: 'decide.failed' }; }); // it failed
    tr = panel(); b = decideBtn(tr);
    assert.match(b.p['aria-label'], /decide.title: 1/, 'a new panel: the decision is back in the count');
    assert.equal(text(find(tr, (n) => n.p?.['data-decide-error'] !== undefined)[0]), 'decide.failed', 'with the reason');
    b.p.onClick(); tr = panel(); assert.equal(dialogOf(tr).p.decide.drafts.get('77777777'), 'yarın 05:00', 'and its text');
    dialogOf(tr).p.setDecide((d) => ({ ...d, error: null })); dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    // Review 3: the other order: the panel goes, a new panel shows, and only then the send fails. The new panel gets it.
    const set2 = (b.p.onClick(), tr = panel(), dialogOf(tr).p.setDecide); dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5));
    set2((d) => ({ ...d, answered: new Map([...d.answered, ['77777777', Date.now()]]), drafts: new Map() })); // the send started
    rt.clear(); tr = panel(); // the panel went and a new one shows
    assert.match(decideBtn(tr).p['aria-label'], /decide.title: 0/, 'the new panel: the answer is out of the count');
    set2((d) => { const answered = new Map(d.answered); answered.delete('77777777'); return { ...d, answered, drafts: new Map([['77777777', 'yarın 05:00']]), error: 'decide.failed' }; }); // late failure
    tr = panel();
    assert.match(decideBtn(tr).p['aria-label'], /decide.title: 1/, 'the late failure reaches the new panel: the decision is back');
    assert.equal(text(find(tr, (n) => n.p?.['data-decide-error'] !== undefined)[0]), 'decide.failed', 'with the reason');
    b = decideBtn(tr); b.p.onClick(); tr = panel(); assert.equal(dialogOf(tr).p.decide.drafts.get('77777777'), 'yarın 05:00', 'and its text');
    dialogOf(tr).p.setDecide((d) => ({ ...d, error: null })); dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
  }
  // Review 2 (updated 2026-12-10): the auto-open is a centered modal (not a peek): onPeek opens it modal, and
  // closing it — from inside or outside the dialog — gives the focus back to the Kararlar button.
  {
    const peekOn = find(tr, (n) => n.t?.name === 'DecidePeek')[0]; assert.ok(peekOn, 'DecidePeek is drawn with the panel');
    const doc = globalThis.document; const realActive = doc.activeElement;
    const inDialog = { closest: (sel) => (sel === 'dialog[data-composer-plus-decide]' ? {} : null) };
    const f0 = composer.focused;
    peekOn.p.onPeek(); tr = panel(); assert.equal(dialogOf(tr).p.peek, false, 'onPeek opens the dialog as a modal');
    doc.activeElement = inDialog; dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    assert.equal(focused.at(-1), 'cp-td-s-assistant-decide', 'closed from inside: the focus goes back to the Kararlar button'); assert.equal(composer.focused, f0, 'the message box does not focus');
    find(tr, (n) => n.t?.name === 'DecidePeek')[0].p.onPeek(); tr = panel();
    doc.activeElement = { closest: () => null }; dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    assert.equal(focused.at(-1), 'cp-td-s-assistant-decide', 'closed from outside: also the Kararlar button'); assert.equal(composer.focused, f0);
    decideBtn(tr).p.onClick(); tr = panel(); assert.equal(dialogOf(tr).p.peek, false, 'the Kararlar button: a modal dialog');
    doc.activeElement = inDialog; dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    assert.equal(focused.at(-1), 'cp-td-s-assistant-decide', 'a modal close: the focus goes back to the Kararlar button');
    doc.activeElement = realActive;
    decideBtn(tr).p.onClick(); tr = panel(); // open again for the next checks
  }
  // Sil in the dialog: the panel's remove (one POST, action remove), as the old × of a note did.
  const r0 = posts.length;
  assert.equal(await dialogOf(tr).p.remove('77777777'), true);
  assert.deepEqual(posts.slice(r0), [{ sessionId: 's-assistant', id: '77777777', action: 'remove' }], 'Sil removes the item on the Host');
  tr = panel(); assert.equal(dialogOf(tr).p.busy, false);
  // A send that fails after the dialog closed: the panel shows its reason under the button.
  dialogOf(tr).p.setDecide((d) => ({ ...d, error: 'decide.failed' })); dialogOf(tr).p.onClose(); tr = panel();
  assert.equal(text(find(tr, (n) => n.p?.['data-decide-error'] !== undefined)[0]), 'decide.failed', 'the reason shows in the panel');
  rt.clear(); tr = panel();
  assert.equal(text(find(tr, (n) => n.p?.['data-decide-error'] !== undefined)[0]), 'decide.failed', 'a new panel of the chat still shows it (kept per chat)');
  // Nothing waits: the button stays and says so (Furkan, 2026-11-27: its dialog shows the suggestion cards). When the
  // button is not in the page (another place drew the panel), a closed dialog gives the focus to the panel's title.
  decideBtn(tr).p.onClick(); tr = panel(); dialogOf(tr).p.setDecide((d) => ({ ...d, error: null })); tr = panel();
  items = items.filter((i) => i.owner !== 'user' || /^(Senden|Sorun):/.test(i.text)); await panelProps.store.load('s-assistant'); tr = panel();
  {
    const b = decideBtn(tr); assert.ok(b, 'the Kararlar button stays when nothing waits');
  assert.equal(b.p['data-decide-none'], ''); assert.equal(b.p['aria-label'], 'decide.title: 0');
  assert.match(text(b), /decide\.title\s+decide\.noDecisions/); assert.equal(find(b, (n) => n.p?.['data-decide-count'] !== undefined).length, 0);
  }
  const byId = globalThis.document.getElementById;
  globalThis.document.getElementById = (id) => (id === 'cp-td-s-assistant-decide' ? null : byId(id));
  dialogOf(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); globalThis.document.getElementById = byId;
  assert.equal(focused.at(-1), 'cp-td-s-assistant', 'the focus goes to the panel title when the button is gone');
  tr = panel();
  assert.equal(find(tr, (n) => n.t === 'section' && n.p['data-group'] === 'decisions').length, 1, 'the place stays');
  // Get suggestions (Furkan, 2026-12-03: "sağ panelde kararlar yazan kısmın altına taşımak istiyorum pop-up içinde yer
  // almasın"): one button right under the Kararlar button in the panel (the next button of the same section, so the
  // next Tab stop); the line under it shows the state; the Kararlar dialog has no ask button. 2026-12-15 (Furkan: "yeni
  // öneri getir 8 yazıyor göremiyorum ne gelmiş tıkladım tekrar başladı durduramıyorum da"): with no cards and no open
  // request the button says "Öneri getir" and asks; else it says "Öneriler" (the badge N in it) and only opens the
  // window. The window has its own "Yeni öneri getir" and, while a request runs, "Durdur".
  {
    const sgBtn = (t2) => find(t2, (n) => n.t === 'button' && /-suggest$/.test(n.p.id ?? ''))[0];
    const sgDlg = (t2) => find(t2, (n) => n.t?.name === 'SuggestionsDialog')[0];
    const notesOf = (t2) => find(t2, (n) => n.t === 'section' && n.p['data-group'] === 'decisions')[0];
    const buttonsIn = (n) => find(n, (x) => x.t === 'button').map((x) => x.p.id);
    let b = sgBtn(tr);
    assert.ok(b, 'the Get suggestions button is in the panel'); assert.equal(b.p.type, 'button'); assert.equal(b.p.id, 'cp-td-s-assistant-suggest');
    assert.deepEqual(buttonsIn(notesOf(tr)), ['cp-td-s-assistant-decide', 'cp-td-s-assistant-suggest'], 'right under the Kararlar button (the next button: the next Tab stop)');
    assert.match(text(b), /suggest\.row/, 'its text: suggest.row (Öneri getir)'); assert.equal(b.p.title, 'suggest.rowHint:{"name":"Damon"}', 'the tooltip of the old row');
    assert.equal(b.p['aria-disabled'], undefined, 'never disabled: it always asks or opens the window'); assert.equal(b.p['aria-busy'], false);
    assert.doesNotMatch(b.p.className, /cp-dc-open/, 'not the Kararlar button\'s class');
    const doneLine = (t2) => find(t2, (n) => n.p?.['data-suggest-state'] === 'done');
    assert.equal(doneLine(tr).length, 0, 'nothing asked (as after a reload): no "came" line');
    const p0 = posts.length;
    b.p.onClick(); await tick(); tr = panel(); b = sgBtn(tr);
    assert.deepEqual(posts.slice(p0), [{ sessionId: 's-assistant', action: 'suggest' }], 'no cards and nothing runs: "Öneri getir" asks (one POST, action suggest)');
    assert.equal(b.p['aria-busy'], true, 'it runs');
    assert.equal(find(tr, (n) => n.p?.['data-dc'] === 'suggest-stop')[0].p.disabled, false, 'Stop is available on the first request'); assert.equal(b.p['aria-disabled'], undefined, 'the button still opens the window');
    assert.match(text(b), /suggest\.title/, 'while it runs the button says "Öneriler"'); assert.doesNotMatch(text(b), /suggest\.(row|again)/);
    assert.equal(text(find(tr, (n) => n.p?.['data-suggest-state'] === 'loading')[0]), 'suggest.loading:{"name":"Damon"}', 'the waiting line under it');
    b.p.onClick(); await tick(); tr = panel();
    assert.equal(posts.length, p0 + 1, 'a click while it runs asks nothing');
    assert.equal(sgDlg(tr)?.p.sgAsk.state, 'waiting', 'it opens the window, where the request can be stopped');
    assert.equal(typeof sgDlg(tr).p.onStop, 'function'); assert.equal(typeof sgDlg(tr).p.onAsk, 'function');
    sgDlg(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    // The dialog: no ask button, the same cards.
    decideBtn(tr).p.onClick(); tr = panel();
    const dlg = dialogOf(tr); assert.equal(dlg.p.askSuggest, undefined, 'the dialog gets no ask handler');
    assert.equal(dlg.p.sgAsk, undefined, 'the Kararlar dialog no longer gets the suggestion request'); assert.equal(dlg.p.suggest, undefined, 'nor the cards (their own window)');
    dlg.p.onClose(); await new Promise((r) => setTimeout(r, 5));
    // The cards come: the button says "Öneriler" with the badge N in it, never "Yeni öneri getir".
    suggestCards = { at: sgAskedAt + 1, items: [{ title: 'Ortak test verisi', text: 'Testler aynı veriyi kullansın.', why: 'Tekrar var.', source: 'sohbet' },
      { title: 'Gece raporu', text: 'Yavaş sorguları her gece listele.', why: 'Fark edilmiyor.', source: 'hafıza' }] }; sgAskedAt = null;
    await panelProps.store.load('s-assistant'); tr = panel(); b = sgBtn(tr);
    assert.match(text(b), /suggest\.title/, 'with cards: "Öneriler"'); assert.doesNotMatch(text(b), /suggest\.(row|again)/, 'the button never says "Yeni öneri getir"');
    assert.equal(b.p['aria-busy'], false);
    assert.equal(find(tr, (n) => n.p?.['data-suggest-state'] === 'loading').length, 0, 'no waiting line');
    // Review 1: the end of the wait is not silent (the dialog is closed): the live line says when the cards were written.
    assert.match(text(find(tr, (n) => n.p?.['data-suggest-state'] === 'done')[0]), /^suggest\.when:\{"when":"/, 'the cards came: the live line says so');
    assert.equal(find(b, (n) => n.p?.['data-suggest-count'] !== undefined)[0]?.c[0], '2', 'unseen cards: the badge N is in the button');
    // One click on the badge shows those N cards and asks nothing.
    const p1 = posts.length;
    b.p.onClick(); await tick(); tr = panel();
    assert.equal(posts.length, p1, 'a click on the button asks nothing');
    assert.deepEqual(sgDlg(tr)?.p.suggest, suggestCards, 'the window shows those N cards');
    assert.equal(find(tr, (n) => n.p?.['data-suggest-count'] !== undefined).length, 0, 'opened: the badge clears');
    // New cards only from the window's own control, one request at a time; the old cards stay while it runs.
    const shown = suggestCards;
    assert.equal(await sgDlg(tr).p.onAsk(), true); assert.equal(await sgDlg(tr).p.onAsk(), false, 'one request at a time');
    assert.deepEqual(posts.slice(p1), [{ sessionId: 's-assistant', action: 'suggest' }], '"Yeni öneri getir" in the window asks once');
    tr = panel(); assert.equal(sgDlg(tr).p.sgAsk.state, 'waiting'); assert.deepEqual(sgDlg(tr).p.suggest, shown, 'the old cards stay while it runs');
    // Durdur: one POST (a second stop or an ask while it runs does nothing); then the window shows the last cards and
    // "Durduruldu", never "gelmedi" (also after a read).
    let release; stopGate = new Promise((r) => { release = r; });
    const p2 = posts.length;
    const stopping = sgDlg(tr).p.onStop(); await tick(); tr = panel();
    assert.equal(sgDlg(tr).p.sgAsk.state, 'stopping');
    assert.equal(await sgDlg(tr).p.onStop(), false, 'a second stop while one runs does nothing'); assert.equal(await sgDlg(tr).p.onAsk(), false, 'no ask while the stop runs');
    release(); stopGate = null; assert.equal(await stopping, true);
    assert.deepEqual(posts.slice(p2), [{ sessionId: 's-assistant', action: 'suggestStop' }], 'one stop POST');
    await panelProps.store.load('s-assistant'); tr = panel();
    assert.equal(sgDlg(tr).p.sgAsk.state, 'stopped', 'stopped, not late'); assert.deepEqual(sgDlg(tr).p.suggest, shown, 'the last cards stay');
    assert.equal(find(tr, (n) => n.p?.['data-suggest-state'] === 'late').length, 0, 'no "gelmedi" in the panel');
    // A failed stop: the request still runs and the window keeps the reason.
    assert.equal(await sgDlg(tr).p.onAsk(), true, 'after a stop the window asks again');
    stopFail = 'the stop failed'; assert.equal(await sgDlg(tr).p.onStop(), true); stopFail = null; tr = panel();
    assert.equal(sgDlg(tr).p.sgAsk.state, 'waiting', 'a failed stop: it still runs'); assert.equal(sgDlg(tr).p.sgAsk.stopError, 'the stop failed');
    sgDlg(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    // The turn missed it (late), then the cards still come: they end it and open their own window by themselves.
    sgMissed = true; await panelProps.store.load('s-assistant'); sgMissed = false; tr = panel();
    assert.equal(find(tr, (n) => n.p?.['data-suggest-state'] === 'late').length, 1, 'missed: "gelmedi"');
    suggestCards = { at: sgAskedAt + 1, items: [{ title: 'Yeni kart', text: 'Eski kartların yerine.', why: 'Geç geldi.', source: 'sohbet' }] }; sgAskedAt = null;
    await panelProps.store.load('s-assistant'); tr = panel(); runEffects(rt.effects()); tr = panel();
    assert.deepEqual(sgDlg(tr)?.p.suggest, suggestCards, 'the late cards open their own window');
    assert.equal(typeof sgDlg(tr).p.onDismiss, 'function', 'the window gets the card delete (×)');
    assert.equal(find(tr, (n) => n.p?.['data-suggest-state'] === 'late').length, 0, 'no "gelmedi" after the cards came');
    sgDlg(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5)); tr = panel();
    // A refused request: the reason under the button.
    suggestCards = undefined; sgAskedAt = null; await panelProps.store.load('s-assistant'); tr = panel();
    sgFail = 'the assistant chat is not available'; sgBtn(panel()).p.onClick(); await tick(); sgFail = null; tr = panel();
    assert.equal(text(find(tr, (n) => n.p?.['data-suggest-state'] === 'error')[0]), 'suggest.failed:{"error":"the assistant chat is not available"}', 'a refused request says why');
    assert.equal(doneLine(tr).length, 0, 'an error: no "came" line');
    // Folded: the button goes with the list.
    find(tr, (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0].p.onClick(); tr = panel();
    assert.equal(sgBtn(tr), undefined, 'a folded panel: no button'); find(tr, (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0].p.onClick(); tr = panel();
    // End with a finished request and no cards (the later checks count the panel's alert lines).
    await new Promise((r) => setTimeout(r, 5)); await panelProps.store.askSuggest('s-assistant'); tr = panel();
    assert.equal(doneLine(tr).length, 0, 'old cards while a new request waits: no "came" line');
    suggestCards = { at: sgAskedAt + 1, items: [] }; sgAskedAt = null; await panelProps.store.load('s-assistant');
    assert.equal(panelProps.store.of('s-assistant').sgAsk.state, 'done');
    tr = panel(); assert.equal(doneLine(tr).length, 0, 'done without a card that can show: no "came" line');
    suggestCards = undefined; await panelProps.store.load('s-assistant'); tr = panel();
    // Cancel clicked while the ask POST still runs is remembered and sent once the Host has the request; when the Host
    // then has no open request (missed), the next read ends the wait as late (from is set, so it cannot stay waiting).
    let releaseAsk; sgAskGate = new Promise((r) => { releaseAsk = r; });
    const askingCancel = panelProps.store.askSuggest('s-assistant');
    await tick(); tr = panel();
    assert.equal(panelProps.store.of('s-assistant').sgAsk.state, 'asking');
    assert.equal(await panelProps.store.stopSuggest('s-assistant'), true, 'cancel while asking is remembered');
    assert.equal(panelProps.store.of('s-assistant').sgAsk.cancel, true);
    sgMissed = true; releaseAsk(); sgAskGate = null;
    assert.equal(await askingCancel, true);
    await panelProps.store.load('s-assistant'); tr = panel();
    assert.equal(panelProps.store.of('s-assistant').sgAsk.state, 'late', 'missed after cancel: the wait ends as late');
    suggestCards = { at: sgAskedAt + 1, items: [] }; sgMissed = false; sgAskedAt = null;
    await panelProps.store.load('s-assistant');
    assert.equal(panelProps.store.of('s-assistant').sgAsk.state, 'done');
    suggestCards = undefined; await panelProps.store.load('s-assistant'); tr = panel();
    // Furkan, 2026-12-23 ("dropdown şeklinde projeler listelensin default tümü seçili olsun kullanıcı isterse bir veya
    // birden fazla proje seçebilsin"): the project dropdown under the button, all projects by default (the ask above has
    // no `projects`). The window has the same choice; both send it with the ask.
    {
      const chooser = (t2) => find(t2, (n) => n.t?.name === 'SuggestProjects')[0]?.p;
      const wsDamon = (pick) => pick({ items: [{ workspaceId: 'w-damon', title: 'Damon', sessionIds: ['s-assistant'] }, { workspaceId: 'w-other', title: 'Other', sessionIds: [] }], archivedSessionIds: [] });
      assert.deepEqual(chooser(tr).projects, [{ id: 'w-web', label: 'acme-web' }, { id: 'w-cli', label: 'weather-cli' }], 'every project of dsh, by its name');
      assert.deepEqual(chooser(tr).picked, [], 'all projects by default');
      assert.deepEqual(chooser(panel({ useWorkspaces: wsDamon })).projects.map((p) => p.id).sort(), ['w-cli', 'w-other', 'w-web'], 'not Damon\'s own folder');
      const finish = async () => { suggestCards = { at: sgAskedAt + 1, items: [] }; sgAskedAt = null; await panelProps.store.load('s-assistant'); suggestCards = undefined; await panelProps.store.load('s-assistant'); tr = panel(); };
      tr = panel(); chooser(tr).onPick(['w-web', 'w-cli']); tr = panel(); assert.deepEqual(chooser(tr).picked, ['w-web', 'w-cli']);
      let from = posts.length; sgBtn(tr).p.onClick(); await tick(); tr = panel();
      assert.deepEqual(posts.slice(from), [{ sessionId: 's-assistant', action: 'suggest', projects: ['w-web', 'w-cli'] }], 'the ask names the chosen projects');
      assert.equal(chooser(tr), undefined, 'no dropdown in the panel while a request runs (its button opens the window)');
      sgBtn(tr).p.onClick(); tr = panel(); await finish();
      const win = sgDlg(tr).p; assert.deepEqual([win.picked, win.projects.map((p) => p.id)], [['w-web', 'w-cli'], ['w-web', 'w-cli']], 'the window has the same projects and choice');
      win.onPick(['w-cli']); tr = panel(); assert.deepEqual(chooser(tr).picked, ['w-cli'], 'a choice in the window shows in the panel');
      from = posts.length; assert.equal(await sgDlg(tr).p.onAsk(), true); assert.deepEqual(posts.slice(from), [{ sessionId: 's-assistant', action: 'suggest', projects: ['w-cli'] }]); await finish();
      sgDlg(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5));
      // The choice stays when the panel draws anew (another chat and back). A project that dsh no longer has leaves it.
      rt.clear(); tr = panel(); assert.deepEqual(chooser(tr).picked, ['w-cli'], 'the choice stays for this chat');
      const keepProjects = projects; projects = projects.filter((p) => p.id !== 'w-cli'); await panelProps.store.load('s-assistant'); tr = panel();
      assert.deepEqual(chooser(tr).picked, [], 'a removed project is no choice: all projects');
      from = posts.length; sgBtn(tr).p.onClick(); await tick(); assert.deepEqual(posts.slice(from), [{ sessionId: 's-assistant', action: 'suggest' }], 'and the ask says so');
      projects = keepProjects; await finish();
      projects = []; await panelProps.store.load('s-assistant'); tr = panel(); assert.equal(chooser(tr), undefined, 'no projects: no dropdown'); assert.ok(sgBtn(tr), 'the button stays');
      projects = keepProjects; await panelProps.store.load('s-assistant'); tr = panel(); chooser(tr).onPick([]); tr = panel(); assert.deepEqual(chooser(tr).picked, []);
      // The panel's project filter hides the cards of the other projects, so under it the request is for that project
      // only and the dropdown only names it. Your own choice comes back with the filter's end.
      chooser(tr).onPick(['w-cli']); panelProps.projectScope.set('w-web'); tr = panel();
      assert.deepEqual([chooser(tr).projects.map((p) => p.id), chooser(tr).picked, chooser(tr).onPick], [['w-web'], ['w-web'], undefined]);
      from = posts.length; sgBtn(tr).p.onClick(); await tick(); tr = panel();
      assert.deepEqual(posts.slice(from), [{ sessionId: 's-assistant', action: 'suggest', projects: ['w-web'] }], 'the ask names the filter\'s project'); await finish();
      // Damon's own folder shows every card, so its filter leaves the choice as it is.
      // (its other rows can open another tab: the suggestions row is in Notlar)
      const notlar = (extra) => { tabBtn(panel(extra), 'notes').p.onClick(); return panel(extra); };
      panelProps.projectScope.set('w-damon'); tr = notlar({ useWorkspaces: wsDamon });
      assert.deepEqual([chooser(tr).projects.map((p) => p.id).sort(), chooser(tr).picked, typeof chooser(tr).onPick], [['w-cli', 'w-other', 'w-web'], ['w-cli'], 'function']);
      panelProps.projectScope.set(''); tr = notlar(); assert.deepEqual(chooser(tr).picked, ['w-cli']);
      // The filter's project does not report to Damon: no request can be about it, and a request for the other projects
      // would not be what the panel shows. So there is no dropdown and no ask, in the panel and in the window.
      excluded = { names: [['acme web', true], ['weather cli', false]], projects: ['w-web'] }; panelProps.projectScope.set('w-web');
      await panelProps.store.load('s-assistant'); tr = notlar(); from = posts.length;
      assert.deepEqual([chooser(tr), sgBtn(tr).p.disabled, sgBtn(tr).p.title], [undefined, true, 'assistantNotify.project.off'], 'the button says why it is off');
      sgBtn(tr).p.onClick(); await tick(); assert.deepEqual(posts.slice(from), [], 'no request');
      // Cards that came before still open (their window asks for nothing new).
      suggestCards = { at: NOW, items: [{ project: 'acme-web', title: 'Gece raporu', text: 'Her gece listele.', why: 'Fark edilmiyor.', source: 'sohbet' }] }; await panelProps.store.load('s-assistant'); tr = panel();
      assert.notEqual(sgBtn(tr).p.disabled, true, 'the cards still open'); sgBtn(tr).p.onClick(); tr = panel();
      assert.deepEqual([sgDlg(tr).p.projects, sgDlg(tr).p.onAsk, typeof sgDlg(tr).p.onDismiss], [[], undefined, 'function'], 'the window has no ask');
      sgDlg(tr).p.onClose(); await new Promise((r) => setTimeout(r, 5));
      suggestCards = undefined; excluded = undefined; panelProps.projectScope.set(''); await panelProps.store.load('s-assistant'); tr = notlar();
      assert.deepEqual([chooser(tr).picked, sgBtn(tr).p.disabled], [['w-cli'], undefined], 'without the exclusion: as before');
      // A Host that is older than this page refuses `projects` as a bad request: "restart dsh"; any other reason shows as it is.
      sgFailCode = 400; sgFail = 'bad request'; sgBtn(tr).p.onClick(); await tick(); tr = panel();
      assert.equal(text(find(tr, (n) => n.p?.['data-suggest-state'] === 'error')[0]), 'suggest.restart');
      sgFail = 'dsh does not have a chosen project any more'; sgBtn(tr).p.onClick(); await tick(); tr = panel();
      assert.match(text(find(tr, (n) => n.p?.['data-suggest-state'] === 'error')[0]), /suggest\.failed.*does not have a chosen project/);
      chooser(tr).onPick([]); tr = panel(); sgFail = 'bad request'; sgBtn(tr).p.onClick(); await tick(); tr = panel();
      assert.match(text(find(tr, (n) => n.p?.['data-suggest-state'] === 'error')[0]), /suggest\.failed/, 'without projects "bad request" is no version difference');
      sgFail = null; sgFailCode = 502; await panelProps.store.askSuggest('s-assistant'); await finish();
    }
  }
  // Sorun: "Damon'a sor" writes the card's data into the composer (nothing sent).
  const before = posts.length; composer.draft = '';
  const ask = find(cardsOf(showTab('sorun'), 'sorun')[0], (n) => n.t === 'button' && n.p['data-act'] === 'main')[0];
  assert.ok(ask, 'the Sorun card\'s main button');
  assert.equal(ask.p['aria-label'], 'cards.ask:{"name":"Damon"}: Gece denetimi hata verdi', 'its name says the step and the card');
  assert.equal(text(ask), 'cards.ask:{"name":"Damon"}', 'a written button: its text is the step'); assert.equal(ask.p.title, undefined, 'no tooltip (the text says it)');
  ask.p.onClick();
  assert.equal(composer.draft, 'status.insert.item:{"text":"Gece denetimi hata verdi"}\nstatus.insert.owner:{"owner":"Damon"}', 'the card\'s data, no mark, no id');
  // Senden (your step, no wait): Yaptım writes "Done: <step>".
  const sendenAct = find(cardsOf(showTab('senden'), 'senden')[0], (n) => n.t === 'button' && n.p['data-act'] === 'main')[0];
  assert.ok(sendenAct, 'the active Senden card\'s main button');
  assert.equal(sendenAct.p['aria-label'], 'cards.done: SAP alanını aç'); sendenAct.p.onClick();
  assert.match(composer.draft, /\ncards\.doneMessage:\{"item":"SAP alanını aç"\}$/); assert.equal(posts.length, before, 'nothing sent'); assert.equal(composer.submits, 0);
  composer.draft = '';
  items = saved; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// Issue #6: an item of Damon that waits for you is a Senden card: "Waiting for you", how long and the reason; after 24
// hours it is overdue and goes first. Its button is Yanıtla (the card's data into the composer). The panel sends
// nothing by itself.
{
  const saved = items; const p0 = posts.length;
  items = [{ id: '11111111', text: 'U1', owner: 'user', created: 1 }, { id: '22222222', critical: true, text: 'Install ANR', owner: 'agent', created: 2, waiting: { reason: 'Needs the game folder path', since: Date.now() - 3 * 3600000 } },
    { id: '33333333', critical: true, text: 'Old ask', owner: 'agent', created: 3, waiting: { reason: 'Needs the license key', since: Date.now() - 25 * 3600000 } }, { id: '44444444', text: 'A free', owner: 'agent', created: 4 }];
  await panelProps.store.load('s-assistant');
  let tr = showTab('senden');
  assert.deepEqual(cardsOf(tr, 'senden').map((n) => n.p['data-key']), ['33333333', '22222222'], 'overdue first, then the longest wait');
  const [overdue, waiting] = cardsOf(tr, 'senden');
  assert.match(text(waiting), /todos\.waiting\s+·\s+3/); assert.match(text(waiting), /Needs the game folder path/);
  assert.equal(text(find(waiting, (n) => n.p?.className === 'cp-cs-who')[0]), 'cards.senden:', 'who waits: Senden');
  assert.equal(find(waiting, (n) => n.p?.['data-state'] === 'overdue').length, 0, 'not overdue before 24 hours');
  assert.equal(find(overdue, (n) => n.p?.['data-state'] === 'overdue').length, 1, 'overdue after 24 hours'); assert.match(text(overdue), /todos\.overdue/); assert.match(text(overdue), /Needs the license key/);
  // Only the active Senden card (the first: the overdue one) shows its buttons; a click on another card makes it active.
  assert.equal(overdue.p['data-active'], ''); assert.equal(waiting.p['data-active'], undefined);
  assert.equal(find(overdue, (n) => n.t === 'button' && n.p['data-act'] === 'main')[0]?.p['aria-label'], 'cards.reply: Old ask', 'a wait: Yanıtla');
  assert.equal(find(waiting, (n) => n.p?.className === 'cp-cs-btns').length, 0, 'a Senden card that is not active: no buttons');
  waiting.p.onClick({ target: { closest: () => null } }); tr = panel();
  const waitingNow = cardsOf(tr, 'senden').find((n) => n.p['data-key'] === '22222222');
  assert.equal(waitingNow.p['data-active'], '', 'a click makes it active');
  assert.equal(find(waitingNow, (n) => n.t === 'button' && n.p['data-act'] === 'main')[0]?.p['aria-label'], 'cards.reply: Install ANR', 'a wait: Yanıtla');
  showTab('suruyor'); pickFilter('todo'); assert.ok(cardsOf(panel(), 'suruyor').some((n) => n.p['data-key'] === '44444444'), 'an item of Damon without a wait: Sürüyor (Damon\'ın sırası)'); pickFilter('running');
  assert.equal(tabCount(tabBtn(tr, 'senden')), '2', 'the Senden tab counts them');
  assert.equal(posts.length, p0, 'no message and no request by itself');
  // The wait time, Overdue and the day's end change while nothing runs: the stack draws again once a minute (no read,
  // no request); its cleanup stops the timer.
  {
    const realInterval = globalThis.setInterval; const realClear = globalThis.clearInterval; const timers = []; const cleared = [];
    globalThis.setInterval = (fn, ms) => { timers.push({ fn, ms }); return timers.length; }; globalThis.clearInterval = (id) => { cleared.push(id); };
    try {
      rt.clear(); panel(); const own = []; for (const f of rt.effects()) { const off = f(); if (typeof off === 'function') own.push(off); } await tick();
      const minute = timers.find((x) => x.ms === 60000);
      assert.ok(minute, 'a one-minute timer');
      const g = gets.length; minute.fn(); await tick(); assert.equal(gets.length, g, 'it reads nothing'); assert.equal(posts.length, p0, 'and sends nothing');
      for (const off of own) off(); assert.ok(cleared.includes(timers.indexOf(minute) + 1), 'the timer stops with the panel');
    } finally { globalThis.setInterval = realInterval; globalThis.clearInterval = realClear; }
  }
  items = saved; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// Canvas view (tuval, Furkan 2026-11-24; like the HTML mockup since 2026-11-25): a real button in the header opens it; the
// panel then draws only the canvas over the whole chat body (the chat under it is hidden, not removed: a mark on the chat
// body); the canvas shows the panel's groups as islands around the Damon hub with the same card elements and handlers (one
// data path, one code path); a card click opens its side panel (Esc closes it first); Back to the chat and Esc close the
// canvas; an action that writes into the composer shows the chat first; the view is kept in this browser.
{
  const saved = items; const savedTasks = tasks;
  items = [{ id: 'n1', critical: true, text: 'Kırtasiye', owner: 'user', created: 1 }, { id: 's1', critical: true, text: 'Senden: SAP alanını aç', owner: 'user', created: 2 },
    { id: 'p1', text: 'Sorun: Gece denetimi hata verdi', owner: 'agent', created: NOW - 60000 }, { id: 'o1', text: 'Onay: rapor dalı birleştirilsin', owner: 'user', created: NOW - 5000 }];
  tasks = [{ id: 'c-run', title: 'Research Rome', state: 'running', started: NOW - 125000 }, { id: 'c-done', title: 'Flights', state: 'done', started: NOW - 600000, ended: NOW - 60000 }];
  mem.delete('dsh-composer-plus.status-canvas');
  await panelProps.store.load('s-assistant'); rt.clear();
  const offer = { seq: 9, latest: 9, options: [{ n: 1, text: 'Onaylıyorum: rapor dalı birleştirilsin.', label: 'Onaylıyorum: rapor dalı birleştirilsin.', message: 'Onaylıyorum: rapor dalı birleştirilsin.', from: 9 }] };
  panelProps.offers.set('s-assistant', { offer, state: { busy: false, error: null }, empty: true });
  const picked = []; const picks = { pick: (id, o, n) => { picked.push([id, o, n]); return Promise.resolve(true); }, of: () => ({ busy: false }) };
  let keyListener = null; const realAdd = globalThis.document.addEventListener; const realRemove = globalThis.document.removeEventListener;
  globalThis.document.addEventListener = (type, fn) => { if (type === 'keydown') keyListener = fn; };
  globalThis.document.removeEventListener = (type, fn) => { if (type === 'keydown' && keyListener === fn) keyListener = null; };
  // One draw: the panel, then (when it shows) its canvas with the same hook runtime.
  const draw = () => { rt.reset(); const out = Panels({ ...panelProps, picks, useSessions, useSessionStatus, t }); const inner = out.c[0][0].portal; const tr = inner.t(inner.p);
    const cv = find(tr, (n) => n.t?.name === 'StatusCanvas')[0]; return { tr, cv, cvTree: cv === undefined ? null : cv.t(cv.p) }; };
  const effectsNow = () => runEffects(rt.effects()); // their cleanups (the running-task poll) run at the end
  let { tr } = draw();
  const openBtn = find(tr, (n) => n.t === 'button' && n.p['data-composer-plus-canvas-open'] !== undefined)[0];
  assert.ok(openBtn, 'a canvas row in the header\'s "…" menu'); assert.equal(openBtn.p.type, 'button'); assert.equal(openBtn.p.role, 'menuitem');
  assert.equal(openBtn.p.id, 'cp-td-s-assistant-canvas'); assert.equal(text(openBtn).trim(), 'canvas.open', 'its text is its name');
  assert.equal(attrs.has('data-composer-plus-canvas'), false, 'closed: no mark on the chat body');
  // The cards of every tab (each tab shows only its own cards).
  const listKeys = [];
  for (const g of tabsOf(tr).map((n) => n.p['data-tab'])) { tabBtn(draw().tr, g).p.onClick(); listKeys.push(...find(draw().tr, (n) => n.t === 'li' && n.p.className === 'cp-cs-card').map((n) => n.p['data-key'])); }
  assert.deepEqual(listKeys.sort(), ['c-done', 'c-run', 'p1', 's1'], 'the cards of all tabs');
  tabBtn(draw().tr, 'senden').p.onClick();
  openBtn.p.onClick();
  let r = draw(); effectsNow();
  const root = find(r.tr, (n) => n.p?.['data-composer-plus-todos'] === '')[0];
  assert.equal(root.p['data-canvas'], '', 'the panel draws the canvas');
  assert.equal(attrs.get('data-composer-plus-canvas'), 'open', 'the chat body is marked: the chat and the composer are hidden under the canvas');
  assert.match(find(r.tr, (n) => n.t === 'style')[0].c[0], /\[data-composer-plus-canvas="open"\]>:not\(\[data-composer-plus-todos\]\)\{visibility:hidden\}/, 'hidden, not removed (scroll and draft stay)');
  assert.match(find(r.tr, (n) => n.t === 'style')[0].c[0], /\[data-composer-plus-todos\]\[data-canvas\]\{position:absolute;inset:0;/, 'over the whole chat body');
  assert.equal(find(r.tr, (n) => n.p?.className === 'cp-td-head').length, 0, 'no panel header on the canvas');
  assert.ok(r.cv, 'the canvas'); assert.ok(typeof keyListener === 'function', 'Esc listens while the canvas is open');
  // The same data: the groups as islands (the mockup's places around the hub), every card of the list in its island, the
  // Onay card with its Approve, the Kararlar island with the notes' button.
  const selector = find(r.cvTree, (n) => n.t === 'button' && n.p.id?.endsWith('-project-filter'))[0];
  assert.ok(selector, 'canvas includes the project selector'); assert.equal(selector.p['aria-haspopup'], 'menu');
  const islandKeys = r.cv.p.islands.map((i) => i.key);
  // Güncellemeler: the reply cards (assistantReplyCards is on); Özet only with a summary or Projects open.
  assert.deepEqual(islandKeys, ['updates', 'onay', 'senden', 'sorun', 'suruyor', 'bitti', 'kararlar'], 'the islands: the panel\'s groups');
  const keys = r.cv.p.islands.flatMap((i) => i.cards.map((c) => c.key));
  for (const k of listKeys) assert.ok(keys.some((x) => x.endsWith(`|${k}`)), `card ${k} on the canvas`);
  assert.ok(keys.includes('onay'), 'the Onay card'); assert.ok(find(r.cvTree, (n) => n.t === 'button' && /-decide$/.test(n.p.id ?? '')).length === 1, 'your notes: the Kararlar button');
  assert.deepEqual(find(r.cvTree, (n) => n.t === 'button' && /-(decide|suggest)$/.test(n.p.id ?? '')).map((n) => n.p.id), ['cp-td-s-assistant-decide', 'cp-td-s-assistant-suggest'], 'the Kararlar island: Get suggestions under the Kararlar button');
  assert.deepEqual(r.cv.p.hub, { running: 1, waiting: 2 }, 'the hub: what runs, what waits for you (queue and decisions)');
  const cards = find(r.cvTree, (n) => n.p?.['data-cv-key'] !== undefined);
  assert.equal(cards.length, keys.length, 'one canvas card per item');
  for (const c of cards) { assert.equal(c.p.tabIndex, 0, 'a card is focusable'); assert.equal(c.p.role, 'group'); assert.ok(c.p['aria-label'], 'a card has a name'); }
  assert.ok(find(r.cvTree, (n) => n.p?.['data-cv-key'] === 'senden|s1')[0].p['data-mine'] === '', 'a For you card waits for you (Yalnız bana bekleyenler)');
  assert.ok(find(r.cvTree, (n) => n.p?.['data-cv-key'] === 'suruyor|c-run')[0].p['data-run'] === '', 'a running task gets its dashed line');
  const view = find(r.cvTree, (n) => n.p?.className === 'cp-cv-view')[0];
  assert.equal(view.p.tabIndex, 0, 'the canvas is focusable'); assert.equal(view.p['aria-label'], 'canvas.help:{"name":"Damon"}');
  for (const [sel, label] of [['data-cv-only', 'canvas.onlyMine'], ['data-cv-home', 'canvas.home:{"name":"Damon"}']]) assert.equal(text(find(r.cvTree, (n) => n.t === 'button' && n.p[sel] !== undefined)[0]), label, label);
  assert.ok(find(r.cvTree, (n) => n.p?.['data-cv-minimap'] !== undefined && n.p.role === 'button' && n.p.tabIndex === 0).length === 1, 'the minimap');
  assert.ok(find(r.cvTree, (n) => n.t === 'button' && n.p['aria-label'] === 'canvas.zoomIn').length === 1 && find(r.cvTree, (n) => n.t === 'button' && n.p['aria-label'] === 'canvas.zoomOut').length === 1, 'zoom buttons');
  // A click on a card opens its side panel with the card's own buttons; Esc closes the side panel first, then the canvas.
  {
    find(r.cvTree, (n) => n.p?.['data-cv-key'] === 'senden|s1')[0].p.onClick({ type: 'click', target: { closest: () => null } }); r = draw();
    const side = find(r.cvTree, (n) => n.t === 'aside' && n.p['data-cv-side'] === 'senden|s1')[0];
    assert.ok(side, 'the side panel shows the card');
    assert.ok(find(side, (n) => n.t === 'button' && n.p['data-act'] === 'main').length === 1, 'with its own main button');
    assert.ok(find(r.cvTree, (n) => n.p?.['data-cv-key'] === 'senden|s1')[0].p['data-sel'] === '', 'the card is marked');
    let esc = false; keyListener({ key: 'Escape', preventDefault: () => { esc = true; } }); r = draw();
    assert.ok(esc && r.cv, 'Esc closes the side panel, not the canvas'); assert.equal(find(r.cvTree, (n) => n.t === 'aside').length, 0, 'no side panel');
  }
  // Approve on the canvas: the panel's own button (picks.pick, the same guard).
  const approve = find(r.cvTree, (n) => n.t === 'button' && n.p['data-composer-plus-approve'] === 'card')[0];
  assert.ok(approve, 'Onayla on the canvas'); approve.p.onClick();
  assert.deepEqual(picked, [['s-assistant', offer, 1]], 'the same send path as the panel');
  // On the canvas, A acts only while the focus is in the active card (a card out of view is not read; review 1).
  {
    r = draw(); await new Promise((res) => setTimeout(res, 850)); r = draw();
    const rootNow = find(r.tr, (n) => n.p?.['data-composer-plus-todos'] === '')[0]; const n0 = picked.length;
    rootNow.p.onKeyDown({ key: 'a', target: { closest: () => null }, preventDefault: () => {} });
    assert.equal(picked.length, n0, 'A outside the active card does nothing');
    rootNow.p.onKeyDown({ key: 'a', target: { closest: (sel) => (sel === '[data-cv-key]' ? { dataset: { cvKey: 'onay' } } : null) }, preventDefault: () => {} });
    assert.equal(picked.length, n0 + 1, 'A in the active Onay card approves');
  }
  // Your notes on the canvas: the panel's Kararlar button; it opens the same decision dialog (portaled into the body).
  {
    const decideOnCanvas = find(r.cvTree, (n) => n.t === 'button' && /-decide$/.test(n.p.id ?? ''))[0];
    assert.equal(decideOnCanvas.p['aria-label'], 'decide.title: 1');
    decideOnCanvas.p.onClick(); r = draw();
    const dialog = find(r.tr, (n) => n.portal?.t?.name === 'DecisionDialog')[0];
    assert.equal(dialog?.host, globalThis.document.body, 'the decision dialog opens over the canvas'); assert.ok(r.cv, 'the canvas stays open');
    assert.deepEqual(dialog.portal.p.notes.map((i) => i.id), ['n1'], 'the same notes');
    // Kaldır of an item (the card's "…" menu, here in the canvas side panel): the store's remove (one action at a time), as in the panel.
    const p0 = posts.length;
    find(r.cvTree, (n) => n.p?.['data-cv-key'] === 'senden|s1')[0].p.onClick({ type: 'click', target: { closest: () => null } }); r = draw();
    const sideMenu = find(r.cvTree, (n) => n.t === 'Menu' && n.p.anchor?.p?.['data-more'] === 's1-side')[0];
    assert.ok(sideMenu, 'the card\'s "…" menu in the side panel'); assert.equal(sideMenu.p.anchor.p['aria-label'], 'cards.more:{"item":"SAP alanını aç"}', '"…": its name names the card');
    assert.deepEqual(sideMenu.p.items.at(-1), { id: 'remove', label: 'todos.removeShort', danger: true }, 'Kaldır: the last item, marked as danger');
    sideMenu.p.onSelect('remove'); await tick();
    assert.deepEqual(posts.slice(p0), [{ sessionId: 's-assistant', id: 's1', action: 'remove' }], 'the item is removed through the store');
    dialog.portal.p.onClose(); r = draw(); assert.equal(find(r.tr, (n) => n.portal?.t?.name === 'DecisionDialog').length, 0, 'closed');
    await new Promise((res) => setTimeout(res, 5)); assert.equal(focused.at(-1), 'cp-td-s-assistant-decide', 'the focus goes back to the Kararlar button');
    // No button any more (all answered): the focus goes to the canvas, not to the page (review 4).
    const byId = globalThis.document.getElementById;
    globalThis.document.getElementById = (id) => (id === 'cp-td-s-assistant-decide' ? null : byId(id));
    find(r.cvTree, (n) => n.t === 'button' && /-decide$/.test(n.p.id ?? ''))[0].p.onClick(); r = draw();
    find(r.tr, (n) => n.portal?.t?.name === 'DecisionDialog')[0].portal.p.onClose(); await new Promise((res) => setTimeout(res, 5));
    globalThis.document.getElementById = byId; r = draw();
    assert.equal(focused.at(-1), 'cp-td-s-assistant-view', 'the focus goes to the canvas when the button is gone');
  }
  // On the canvas a task card's click opens its side panel; in the side panel it opens the task's chat.
  const o0 = opened.length;
  find(r.cvTree, (n) => n.t === 'li' && n.p['data-key'] === 'c-run')[0].p.onClick({ target: { closest: () => null }, currentTarget: { closest: () => null } });
  assert.deepEqual(opened.slice(o0), [], 'a card on the canvas opens no chat');
  find(r.cvTree, (n) => n.t === 'li' && n.p['data-key'] === 'c-run')[0].p.onClick({ target: { closest: () => null }, currentTarget: { closest: (q) => (q === '.cp-cv-side' ? {} : null) } });
  assert.deepEqual(opened.slice(o0), ['c-run'], 'in the side panel it opens its chat');
  // → of a Sorun card writes into the composer: the chat shows first, then the text goes in (nothing sent).
  composer.draft = ''; const ask = find(r.cvTree, (n) => n.t === 'button' && n.p['data-act'] === 'main' && /cards\.ask/.test(n.p['aria-label']))[0];
  ask.p.onClick(); await new Promise((res) => setTimeout(res, 5));
  assert.match(composer.draft, /Gece denetimi hata verdi/, 'the text is in the composer'); assert.equal(composer.submits, 0, 'nothing sent');
  r = draw(); assert.equal(r.cv, undefined, 'the chat shows again for the composer');
  // Open again; Esc closes; the focus goes back to the header's "…" menu button (the canvas row is in that closed menu).
  find(r.tr, (n) => n.p?.['data-composer-plus-canvas-open'] !== undefined)[0].p.onClick(); r = draw(); effectsNow();
  let prevented = false; keyListener({ key: 'Escape', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true, 'Esc is taken'); r = draw(); assert.equal(r.cv, undefined, 'Esc closes the canvas');
  assert.equal(find(r.tr, (n) => n.t === 'Menu' && n.p.anchor?.p?.id === 'cp-td-s-assistant-menu').length, 1, 'the "…" menu button is in the header');
  await new Promise((res) => setTimeout(res, 5)); assert.equal(focused.at(-1), 'cp-td-s-assistant-menu', 'the focus goes back to the "…" menu button');
  // Esc in an open menu or with a modifier: not ours.
  find(r.tr, (n) => n.p?.['data-composer-plus-canvas-open'] !== undefined)[0].p.onClick(); r = draw(); effectsNow();
  keyListener({ key: 'Escape', shiftKey: true, preventDefault: () => {} }); assert.ok(draw().cv, 'Shift+Esc does not close it');
  const realQuery = globalThis.document.querySelector; globalThis.document.querySelector = (sel) => (/role="menu"/.test(sel) ? {} : null);
  keyListener({ key: 'Escape', preventDefault: () => {} }); assert.ok(draw().cv, 'Esc closes an open menu first'); globalThis.document.querySelector = realQuery;
  // dsh's own question or approval in the chat: the canvas closes, so that you see it (review 1), and the focus goes to
  // the first visible control of the composer place (dsh keeps its hidden normal composer first; review 3).
  {
    const seen = []; const hiddenPlus = { checkVisibility: () => false, focus: () => seen.push('hidden') }; const card = { checkVisibility: () => true, focus: () => seen.push('card') };
    body.querySelectorAll = (sel) => (/data-composer-seat/.test(sel) ? [hiddenPlus, card] : []);
    statuses.set('s-assistant', { running: false, pendingInteraction: { kind: 'question', key: 'q1' } }); draw(); effectsNow();
    const r2 = draw(); effectsNow();
    assert.equal(r2.cv, undefined, 'a question of dsh closes the canvas');
    assert.deepEqual(seen, ['card'], 'the focus goes to the visible question, not the hidden composer button');
    assert.equal(find(r2.tr, (n) => n.p?.['data-composer-plus-canvas-open'] !== undefined).length, 0, 'no canvas button while dsh waits');
    // The same with the Kararlar dialog open on the canvas: it is modal, so the focus goes into dsh's question after the
    // dialog closes, not to the Kararlar button (review 4).
    statuses.set('s-assistant', { running: false }); find(draw().tr, (n) => n.p?.['data-composer-plus-canvas-open'] !== undefined)[0].p.onClick(); draw(); effectsNow();
    find(draw().cvTree, (n) => n.t === 'button' && /-decide$/.test(n.p.id ?? ''))[0].p.onClick(); draw(); effectsNow();
    seen.length = 0; statuses.set('s-assistant', { running: false, pendingInteraction: { kind: 'approval', key: 'q2' } });
    draw(); effectsNow(); const r3 = draw(); effectsNow();
    assert.equal(r3.cv, undefined, 'the question closes the canvas');
    assert.equal(find(r3.tr, (n) => n.portal?.t?.name === 'DecisionDialog').length, 0);
    assert.deepEqual(seen, ['card'], 'native prompt takes precedence over the decision modal');
  }
  statuses.set('s-assistant', { running: false });
  find(draw().tr, (n) => n.p?.['data-composer-plus-canvas-open'] !== undefined)[0].p.onClick(); draw(); effectsNow();
  assert.ok(draw().cv, 'open again');
  // The summary row on the canvas's Summary island: a click opens the same summary window (one card per project).
  {
    // A new summary time: the same time as the stored one opens nothing.
    summary = { at: NOW + 2, show: true, projects: [{ project: 'acme-web', text: 'Login page done.' }] }; await panelProps.store.load('s-assistant');
    const winOf = () => find(draw().tr, (n) => n.portal?.t?.name === 'SummaryDialog')[0];
    const sc = find(draw().cvTree, (n) => n.p?.className === 'cp-st-summary')[0];
    assert.ok(sc, 'the summary row on the canvas'); assert.equal(winOf(), undefined, 'no window by itself on the canvas');
    sc.p.onClick({ target: { closest: () => null } });
    const w = winOf(); assert.ok(w, 'a click on the canvas summary row opens the summary window');
    assert.equal(find(w.portal.t(w.portal.p), (n) => n.p?.className === 'cp-sm-card').length, 1);
    w.portal.p.onClose(); assert.equal(winOf(), undefined, 'closed');
    // No open icon any more: the focus goes to the canvas (it has no title button), not to the page.
    sc.p.onClick({ target: { closest: () => null } }); const w2 = winOf(); assert.ok(w2, 'open again');
    const byId = globalThis.document.getElementById; const f0 = focused.length;
    globalThis.document.getElementById = (id) => (id === 'cp-td-s-assistant-summary-open' ? null : byId(id));
    w2.portal.p.onClose(); assert.equal(winOf(), undefined, 'closed again'); globalThis.document.getElementById = byId;
    assert.deepEqual(focused.slice(f0), ['cp-td-s-assistant-view'], 'the focus goes to the canvas when the open icon is gone');
    panelProps.store.hideSummary('s-assistant'); summary = { at: NOW, projects: [{ project: 'acme-web', text: 'Login page done.' }] };
  }
  // Back to the chat: a real button with its text.
  // React runs the cleanup of the open draw's layout effect when the canvas closes (this hook runtime keeps them).
  layoutCleanups.length = 0; r = draw(); const back = find(r.cvTree, (n) => n.t === 'button' && n.p['data-composer-plus-canvas-close'] !== undefined)[0];
  assert.equal(back.p.type, 'button'); assert.equal(text(back), 'canvas.close'); back.p.onClick();
  r = draw(); assert.equal(r.cv, undefined, 'Back to the chat closes it');
  for (const off of layoutCleanups.splice(0)) off();
  assert.equal(attrs.has('data-composer-plus-canvas'), false, 'closed: the chat body has no mark');
  globalThis.document.addEventListener = realAdd; globalThis.document.removeEventListener = realRemove;
  panelProps.offers.set('s-assistant', undefined); mem.delete('dsh-composer-plus.status-canvas');
  items = saved; tasks = savedTasks; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// Tasks: a running task is a Sürüyor card (a click opens its chat), a waiting one too (Furkan, 2026-12-15: Damon relays its
// approval or question, so it is no Senden card; its line says "Sizi bekliyor"), a failed one a Sorun card (Gizle in its
// "…" menu hides it), an ended one a Bugün bitti card in its own tab (its count and a dot for the new ones); Gördüm (the
// card's main step) hides it in this browser (a new end of the same task shows it again). Leaving the tab marks its cards
// seen (no "new").
{
  const saved = tasks;
  tasks = [{ id: 'c-run', title: 'Research Rome', state: 'running', started: NOW - 125000 }, { id: 'c-ask', title: 'Deploy', state: 'waiting', started: NOW - 5000 },
    { id: 'c-done', title: 'Flights', state: 'done', started: NOW - 600000, ended: NOW - 60000, result: 'Flights found' }, { id: 'c-stop', title: 'Hotels', state: 'stopped', started: NOW - 900000, ended: NOW - 300000 },
    { id: 'c-fail', title: 'Crash', state: 'failed', started: NOW - 900000, ended: NOW - 200000 }];
  mem.delete('dsh-composer-plus.status-done-seen');
  await panelProps.store.load('s-assistant'); rt.clear();
  let tr = showTab('sorun'); let h = tabBtn(tr, 'bitti');
  assert.ok(h, 'a Bugün bitti tab'); assert.equal(h.p['aria-selected'], false, 'not open'); assert.equal(h.p.tabIndex, -1);
  assert.equal(tabCount(h), '2', 'its count'); assert.equal(h.p['data-unread'], '', 'new ones: marked');
  assert.equal(find(h, (n) => n.p?.className === 'cp-st-dot' && n.p['aria-hidden'] === true).length, 1, 'a dot for the new ones');
  assert.equal(text(find(h, (n) => n.p?.className === 'cp-st-sr')[0]), 'cards.fresh:{"count":2}', 'a screen reader hears the new ones');
  assert.deepEqual(cardsOf(tr, 'bitti'), [], 'the ended tasks show only in their tab');
  assert.deepEqual(cardsOf(tr, 'sorun').map((n) => n.p['data-key']), ['c-fail'], 'a failed task: Sorun');
  tr = showTab('senden');
  assert.deepEqual(cardsOf(tr, 'senden').map((n) => n.p['data-key']), [], 'a waiting task: no Senden card'); assert.equal(tabCount(tabBtn(tr, 'senden')), '0', 'not in the Senden count');
  showTab('suruyor'); pickFilter('running'); tr = panel();
  const ask = cardsOf(tr, 'suruyor').find((n) => n.p['data-key'] === 'c-ask');
  assert.ok(ask, 'a waiting task: a Sürüyor card in the Çalışıyor list');
  assert.match(text(ask), /status\.task\.waiting/, 'its line: the wait mark');
  assert.equal(ask.p['data-running'], 'false', 'it does not run: no moving mark');
  assert.equal(text(find(ask, (n) => n.p?.className === 'cp-cs-sym')[0]), '○', 'the neutral mark');
  assert.equal(tabCount(tabBtn(tr, 'suruyor')), '3', 'the Sürüyor tab counts it (2 run or wait, Damon\'s 1 queued item)');
  assert.equal(text(find(tr, (n) => n.p?.className === 'cp-st-runline')[0]), 'cards.running:{"count":2} · cards.queued:{"count":1}', 'with the running ones, not in Damon\'s queue');
  const run = cardsOf(tr, 'suruyor').find((n) => n.p['data-key'] === 'c-run');
  assert.equal(find(run, (n) => /cards\.watch/.test(text(n)) || /cards\.watch/.test(n.p?.['aria-label'] ?? '')).length, 0, 'no İzle button');
  assert.equal(run.p['data-opens'], 'true');
  const o0 = opened.length; run.p.onClick({ target: { closest: () => null } }); assert.deepEqual(opened.slice(o0), ['c-run'], 'a click on the card opens the task\'s chat');
  run.p.onClick({ target: { closest: () => ({}) } }); assert.deepEqual(opened.slice(o0), ['c-run'], 'a click on a button in the card does not open it again');
  assert.deepEqual(cardsOf(tr, 'bitti'), [], 'the ended tasks are not in the Sürüyor tab');
  const doneKeys = (t2) => cardsOf(t2, 'bitti').map((n) => n.p['data-key']);
  const doneCard = (t2, key) => cardsOf(t2, 'bitti').find((n) => n.p['data-key'] === key);
  tr = showTab('bitti');
  assert.equal(mem.get('dsh-composer-plus.status-done-seen'), undefined, 'opening the tab marks nothing seen');
  assert.deepEqual(doneKeys(tr), ['c-done', 'c-stop'], 'a click on the tab shows them, newest end first');
  assert.match(text(doneCard(tr, 'c-done')), /cards\.new/, 'a new end has the "new" mark');
  showTab('suruyor'); assert.ok(Number(mem.get('dsh-composer-plus.status-done-seen')) >= NOW, 'leaving the tab marks them seen');
  h = tabBtn(panel(), 'bitti'); assert.equal(h.p['data-unread'], undefined, 'no new ones now'); assert.doesNotMatch(text(h), /cards\.fresh/);
  assert.equal(find(h, (n) => n.p?.className === 'cp-st-dot').length, 0, 'no dot');
  tr = showTab('bitti'); assert.doesNotMatch(text(doneCard(tr, 'c-done')), /cards\.new/, 'no "new" mark now');
  const seen = find(doneCard(tr, 'c-done'), (n) => n.t === 'button' && n.p['data-act'] === 'main')[0];
  assert.ok(seen, 'the main step of a Bitti card');
  assert.equal(seen.p['aria-label'], 'cards.seen: Flights', 'Gördüm'); assert.equal(text(seen), 'cards.seen', 'its text');
  assert.equal(find(doneCard(tr, 'c-done'), (n) => n.p?.['data-act'] === 'close').length, 0, 'no × any more');
  const p0 = posts.length; seen.p.onClick(); assert.equal(focused.at(-1), 'cp-td-s-assistant', 'the focus goes to the stack title');
  assert.deepEqual(doneKeys(panel()), ['c-stop'], 'Gördüm: the card is gone');
  // Furkan, 2026-11-24: the × goes to the Host's list too (every browser and Tether), and this browser keeps it.
  assert.deepEqual(posts.slice(p0), [{ sessionId: 's-assistant', action: 'dismiss', task: `c-done|${NOW - 60000}` }], 'the Host gets the key');
  assert.equal(mem.get('dsh-composer-plus.status-tasks-dismissed'), JSON.stringify([`c-done|${NOW - 60000}`]), 'kept in this browser');
  rt.clear(); tr = panel(); assert.equal(tabPanel(tr).p['data-tab'], 'bitti', 'the tab pick stays for the chat');
  assert.deepEqual(doneKeys(tr), ['c-stop'], 'still hidden after the panel opens again'); assert.equal(tabCount(tabBtn(tr, 'bitti')), '1');
  // The same task ends again (a new end time): it shows again, and the old key goes.
  tasks = tasks.map((t) => (t.id === 'c-done' ? { ...t, ended: NOW - 1000 } : t)); await panelProps.store.load('s-assistant');
  tr = panel(); assert.equal(tabCount(tabBtn(tr, 'bitti')), '2', 'a new end shows the card again'); assert.deepEqual(doneKeys(tr), ['c-done', 'c-stop']);
  // Gizle in the "…" menu of a failed task's Sorun card hides it the same way.
  tr = showTab('sorun');
  const x = find(cardsOf(tr, 'sorun')[0], (n) => n.t === 'Menu')[0];
  assert.ok(x, 'the Sorun card has a "…" menu'); assert.equal(x.p.anchor.p['aria-label'], 'cards.more:{"item":"Crash"}', '"…": its name names the card');
  assert.deepEqual(x.p.items, [{ id: 'hide', label: 'cards.hide' }], 'Gizle (a task: nothing to remove)');
  // The Host call fails (an older Host, a failed write): this browser's list still hides the card.
  dismissFail = true; const p1 = posts.length;
  x.p.onSelect('hide'); tr = panel(); assert.equal(cardsOf(tr, 'sorun').length, 0, 'the failed card is hidden');
  assert.deepEqual(tabsOf(tr).map((n) => n.p['data-tab']), ['senden', 'suruyor', 'bitti', 'notes'], 'no Sorun tab without its card');
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'the picked tab went: the first tab with cards (not Notlar)');
  assert.deepEqual(posts.slice(p1), [{ sessionId: 's-assistant', action: 'dismiss', task: `c-fail|${NOW - 200000}` }]);
  await tick(); rt.clear(); tr = panel(); assert.equal(cardsOf(tr, 'sorun').length, 0, 'the Host refused it: localStorage keeps it hidden');
  assert.equal(tabBtn(tr, 'sorun'), undefined, 'and no Sorun tab');
  assert.ok(JSON.parse(mem.get('dsh-composer-plus.status-tasks-dismissed')).includes(`c-fail|${NOW - 200000}`));
  dismissFail = false;
  // Tabs never auto-switch, including when a new Sorun card arrives (Furkan, 2026-12-31: "sorun paneline otomatik
  // geçişi kapat"). The Sorun tab appears with its updated count, while the panel stays on the current tab.
  tasks = [...tasks, { id: 'c-fail2', title: 'Crash 2', state: 'failed', started: NOW - 800000, ended: NOW - 100000 }]; await panelProps.store.load('s-assistant');
  tr = panel(); assert.ok(tabBtn(tr, 'sorun'), 'the Sorun tab is back with the new card');
  assert.equal(tabCount(tabBtn(tr, 'sorun')), '1', 'the Sorun tab shows its count');
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'a new Sorun card does not auto-switch the panel away from Sürüyor');
  await panelProps.store.load('s-assistant'); tr = panel();
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'a refresh with the Sorun card keeps your tab');
  const savedItems = items;
  items = [...items, { id: 's-new', text: 'Senden: New for you', owner: 'user', created: NOW, critical: true }]; await panelProps.store.load('s-assistant'); tr = panel();
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'a new Senden card does not move the panel either');
  assert.equal(tabCount(tabBtn(tr, 'senden')), '1', 'the Senden card is there');
  items = savedItems;
  tasks = [...tasks, { id: 'c-fail3', title: 'Crash 3', state: 'failed', started: NOW - 700000, ended: NOW - 90000 }]; await panelProps.store.load('s-assistant'); tr = panel();
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'another new Sorun card still keeps the panel on Sürüyor');
  assert.equal(tabCount(tabBtn(tr, 'sorun')), '2', 'both Sorun cards are counted on the tab');
  tr = showTab('sorun'); assert.equal(tabPanel(tr).p['data-tab'], 'sorun', 'manual click opens Sorun');
  tasks = tasks.filter((t) => t.id !== 'c-fail2' && t.id !== 'c-fail3'); await panelProps.store.load('s-assistant'); tr = panel();
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'when Sorun goes, the panel falls back to the first tab with cards and stays');
  // Error report 2026-12-28 (H1): a task that ended without an answer appears in Sorun and says why (without
  // auto-switching away from the active tab); a long title stays whole in the tooltip, and "Damon'a sor" writes the
  // reason. A failed task without the mark has no such line.
  {
    const longTitle = 'Gece güvenlik denetimi '.repeat(12).trim(); const kept = tasks;
    tasks = [...tasks, { id: 'c-none', title: longTitle, state: 'failed', noReply: true, started: NOW - 700000, ended: NOW - 80000 }, { id: 'c-bad', title: 'Crash 4', state: 'failed', started: NOW - 700000, ended: NOW - 85000 }];
    await panelProps.store.load('s-assistant'); tr = panel();
    assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'the alert does not auto-switch away from Sürüyor');
    tr = showTab('sorun');
    const byKey = (key) => cardsOf(tr, 'sorun').find((n) => n.p['data-key'] === key);
    assert.equal(find(byKey('c-none'), (n) => n.p?.className === 'cp-st-sub' && text(n) === 'status.task.noReply').length, 1, 'the reason on the card');
    assert.equal(find(byKey('c-none'), (n) => n.p?.className === 'cp-cs-title')[0].p.title, longTitle, 'the whole title in the tooltip');
    assert.doesNotMatch(text(byKey('c-bad')), /noReply/, 'another failed task');
    composer.draft = ''; find(byKey('c-none'), (n) => n.t === 'button' && n.p['data-act'] === 'main')[0].p.onClick();
    assert.match(composer.draft, /status\.task\.noReply/, 'the text for Damon names the reason'); assert.doesNotMatch(composer.draft, /status\.task\.failed/);
    composer.draft = '';
    tasks = kept; await panelProps.store.load('s-assistant'); showTab('suruyor');
  }
  // Regression (review P1 + P2, 2026-12-31):
  // P1: a fresh chat that loads empty on Notlar (no manual click) stays on Notlar when a new Sorun card arrives.
  // P2: an unclicked default tab stays local to its projectId scope and never leaks into statusTabs across filters.
  {
    const savedTasks = tasks, savedItems2 = items, savedProjs = projects;
    const drawFor = (sid, extra = {}) => {
      seatProps.seats.set(sid, body);
      rt.reset();
      const out = Panels({ ...panelProps, useSessions, useSessionStatus, t, ...extra });
      const entry = out.c[0].find((p) => p.portal?.p?.sessionId === sid);
      assert.ok(entry, `panel for ${sid}`);
      rt.reset();
      return entry.portal.t(entry.portal.p);
    };
    // P1: fresh session loads empty -> Notlar -> new Sorun card arrives -> stays on Notlar.
    const sid = 's-no-auto-sorun';
    tasks = []; items = []; projects = [{ id: 'w-a', title: 'Alpha', count: 0, chats: [] }, { id: 'w-b', title: 'Beta', count: 0, chats: [] }];
    panelProps.projectScope.set('');
    await panelProps.store.load(sid);
    rt.clear();
    let ftr = drawFor(sid);
    assert.equal(tabPanel(ftr).p['data-tab'], 'notes', 'P1: empty chat opens on Notlar');
    tasks = [{ id: 'f-sorun', title: 'Fresh fail', state: 'failed', started: NOW - 50000, ended: NOW - 10000 }];
    await panelProps.store.load(sid); ftr = drawFor(sid);
    assert.ok(tabBtn(ftr, 'sorun'), 'P1: Sorun tab appears');
    assert.equal(tabPanel(ftr).p['data-tab'], 'notes', 'P1: new Sorun card does not auto-switch away from Notlar');
    seatProps.seats.clear(sid, body);
    // P2: fresh session switches projectId filter without any manual tab click; unclicked default never leaks via statusTabs.
    const sid2 = 's-scope-default';
    tasks = [
      { id: 'ta', title: 'Alpha run', state: 'running', started: NOW - 10000, projectId: 'w-a' },
      { id: 'tb', title: 'Beta done', state: 'done', started: NOW - 20000, ended: NOW - 5000, projectId: 'w-b' },
    ];
    await panelProps.store.load(sid2);
    rt.clear();
    panelProps.projectScope.set('w-a');
    assert.equal(tabPanel(drawFor(sid2)).p['data-tab'], 'suruyor', 'P2: Alpha opens on Sürüyor');
    panelProps.projectScope.set('w-b');
    assert.equal(tabPanel(drawFor(sid2)).p['data-tab'], 'bitti', 'P2: switching project filter to Beta opens on Bitti instead of inheriting Alpha default');
    rt.clear();
    assert.equal(tabPanel(drawFor(sid2)).p['data-tab'], 'bitti', 'P2: remount under Beta sees no leaked statusTabs pick from Alpha');
    seatProps.seats.clear(sid2, body);
    panelProps.projectScope.set('');
    tasks = savedTasks; items = savedItems2; projects = savedProjs;
    await panelProps.store.load('s-assistant'); rt.clear(); showTab('suruyor');
  }
  // Two windows: the other one hid Hotels after this panel read the list; this Gördüm keeps that key (it reads the list again).
  mem.set('dsh-composer-plus.status-tasks-dismissed', '[]'); rt.clear(); tr = showTab('bitti');
  mem.set('dsh-composer-plus.status-tasks-dismissed', JSON.stringify([`c-stop|${NOW - 300000}`]));
  find(doneCard(tr, 'c-done'), (n) => n.t === 'button' && n.p['data-act'] === 'main')[0].p.onClick();
  assert.deepEqual(JSON.parse(mem.get('dsh-composer-plus.status-tasks-dismissed')).sort(), [`c-done|${NOW - 1000}`, `c-stop|${NOW - 300000}`], 'both windows\' cards stay hidden');
  // A Bitti card ends with the day: an end that is not today shows no card.
  tasks = [{ id: 'c-old', title: 'Yesterday', state: 'done', started: NOW - 30 * 3600000, ended: NOW - 27 * 3600000 }]; await panelProps.store.load('s-assistant');
  tr = showTab('bitti'); assert.equal(tabCount(tabBtn(tr, 'bitti')), '0', 'yesterday\'s end: not counted');
  assert.deepEqual(cardsOf(tr, 'bitti'), [], 'yesterday\'s end: no Bugün bitti card'); assert.equal(find(tabPanel(tr), (n) => n.p?.className === 'cp-td-empty').length, 1, 'the empty line');
  mem.delete('dsh-composer-plus.status-tasks-dismissed'); mem.delete('dsh-composer-plus.status-done-seen'); tasks = saved; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}
// The first default tab is not a pick: a chat that opened with only Notlar shows its first card tab when a card arrives.
{
  const savedTasks = tasks; const savedItems = items;
  tasks = []; items = [];
  panelProps.seats.clear('s-assistant', body); panelProps.seats.set('s-fresh', body);
  try {
    await panelProps.store.load('s-fresh'); rt.clear();
    let tr = panel(); assert.equal(tabPanel(tr).p['data-tab'], 'notes', 'nothing to show: Notlar');
    items = [{ id: 's-fresh-1', text: 'Senden: Fresh card', owner: 'user', created: NOW, critical: true }];
    await panelProps.store.load('s-fresh'); tr = panel();
    assert.equal(tabPanel(tr).p['data-tab'], 'senden', 'the default Notlar tab was not saved: the new Senden card shows');
  } finally {
    panelProps.seats.clear('s-fresh', body); panelProps.seats.set('s-assistant', body);
    tasks = savedTasks; items = savedItems; await panelProps.store.load('s-assistant'); rt.clear();
  }
}

// The Sürüyor filter (Furkan, 2026-11-24: "sürüyor kısmında damonın yapacağı ve aktif devam eden işler birleşik
// görünüyor"; then "tümü seçeneğine gerek yok"): two chips, Çalışıyor N (the default) and Damon'ın sırası N, buttons with
// aria-pressed; this browser keeps the choice. A card runs when the Host says that its task runs now (also an item with
// the task's words: one card), never by its text; an item of Damon without a running task is Damon's to-do. The header:
// "Sürüyor 3 · sırada 6" (since the tabs: the Sürüyor tab counts both, its line says each). A waiting item stays in Senden.
{
  const savedItems = items; const savedTasks = tasks; const KEY = 'dsh-composer-plus.status-running-filter';
  mem.delete(KEY);
  items = [{ id: 'a0000001', text: 'Maccy 2.8.0 belleğini birkaç gün sonra yeniden ölç', owner: 'agent', created: NOW - 9000 },
    { id: 'a0000002', text: 'Her cuma 10:00–12:00 rapor hatırlatması', owner: 'agent', created: NOW - 8000 },
    { id: 'a0000003', text: 'Akşam AIProxy boşken yeni main\'i kur', owner: 'agent', created: NOW - 7000 },
    { id: 'a0000004', text: 'Gece testi çalışıyor mu bak (running)', owner: 'agent', created: NOW - 6000 },
    { id: 'a0000005', text: 'Yedek klasörünü kontrol et', owner: 'agent', created: NOW - 5000 },
    { id: 'a0000006', text: 'Stok raporunu güncelle', owner: 'agent', created: NOW - 4000 },
    { id: 'a0000007', text: 'Satınalma sorgularını çalıştır', owner: 'agent', created: NOW - 3000 },
    { id: 'a0000008', text: 'Haftalık stok raporu', owner: 'agent', created: NOW - 2000 },
    { id: 'a0000009', critical: true, text: 'ANR kur', owner: 'agent', created: NOW - 1000, waiting: { reason: 'Klasör yolu', since: NOW - 60000 } }];
  tasks = [{ id: 'c-r1', title: 'Satınalma sorgularını çalıştır', state: 'running', started: NOW - 125000 },
    { id: 'c-r2', title: 'Montaj testi dalı', state: 'running', started: NOW - 65000 },
    { id: 'c-r3', title: 'Hava durumu CLI', state: 'running', started: NOW - 5000, chat: true },
    { id: 'c-d1', title: 'Haftalık stok raporu', state: 'done', started: NOW - 600000, ended: NOW - 60000 }];
  await panelProps.store.load('s-assistant'); rt.clear();
  const chip = (tr, f) => find(tr, (n) => n.t === 'button' && n.p['data-filter'] === f)[0];
  const shown = (tr) => cardsOf(tr, 'suruyor').map((n) => n.p['data-key']);
  const symOf = (n) => text(find(n, (m) => m.p?.className === 'cp-cs-sym')[0]);
  const openRun = () => showTab('suruyor');
  const runLine = (t2) => { const n = find(t2, (m) => m.p?.className === 'cp-st-runline'); assert.equal(n.length, 1, 'one run line'); return text(n[0]); };
  let tr = openRun();
  assert.equal(runLine(tr), 'cards.running:{"count":3} · cards.queued:{"count":6}', 'the line: the running count · the to-do count');
  assert.equal(tabCount(tabBtn(tr, 'suruyor')), '9', 'the Sürüyor tab counts both');
  assert.equal(text(find(tabBtn(tr, 'suruyor'), (n) => n.t === 'span')[0]), 'cards.suruyor');
  assert.equal(chip(tr, 'running').p.type, 'button'); assert.equal(chip(tr, 'todo').p.type, 'button');
  assert.equal(chip(tr, 'running').p['aria-pressed'], true, 'Çalışıyor is the default'); assert.equal(chip(tr, 'todo').p['aria-pressed'], false);
  assert.equal(chip(tr, 'all'), undefined, 'no Tümü chip');
  assert.match(text(chip(tr, 'running')), /^status\.task\.running\s+3$/); assert.match(text(chip(tr, 'todo')), /^cards\.queue:\{"name":"Damon"\}\s+6$/);
  assert.equal(find(tr, (n) => n.p?.role === 'group' && n.p.className === 'cp-cs-chips')[0]?.p['aria-label'], 'cards.suruyor', 'the chips are one named group');
  assert.deepEqual(shown(tr), ['c-r3', 'c-r2', 'a0000007'], 'only what runs now, newest start first; the item with a running task\'s words is that one card');
  for (const n of cardsOf(tr, 'suruyor')) {
    assert.equal(n.p['data-running'], 'true'); assert.equal(symOf(n), '●', 'the running mark');
    const when = find(n, (m) => m.p?.className === 'cp-cs-when')[0]; assert.ok(when, 'the time line');
    assert.match(text(when), /\d/, 'the time it runs');
  }
  assert.deepEqual([tabCount(tabBtn(tr, 'senden')), tabCount(tabBtn(tr, 'bitti'))], ['1', '1'], 'the Senden and Bitti tabs count them');
  assert.deepEqual(cardsOf(showTab('senden'), 'senden').map((n) => n.p['data-key']), ['a0000009'], 'a waiting item of Damon stays in Senden');
  assert.deepEqual(cardsOf(showTab('bitti'), 'bitti').map((n) => n.p['data-key']), ['a0000008'], 'an item with a done task\'s words: Bugün bitti');
  tr = openRun();
  assert.equal(find(tr, (n) => n.p?.['data-composer-plus-run-empty'] === '').length, 0, 'no empty line while cards show');
  chip(tr, 'todo').p.onClick(); tr = panel();
  assert.equal(mem.get(KEY), 'todo', 'kept in this browser');
  assert.equal(chip(tr, 'todo').p['aria-pressed'], true); assert.equal(chip(tr, 'running').p['aria-pressed'], false);
  assert.equal(tabPanel(tr).p['data-tab'], 'suruyor', 'a chip keeps its tab open (6 cards do not fit)'); assert.equal(tabBtn(tr, 'suruyor').p['aria-selected'], true);
  assert.deepEqual(shown(tr), ['a0000006', 'a0000005', 'a0000004', 'a0000003', 'a0000002', 'a0000001'], 'only Damon\'s to-dos, newest first; "çalışıyor" in a text is no running state');
  for (const n of cardsOf(tr, 'suruyor')) { assert.equal(n.p['data-running'], 'false'); assert.equal(symOf(n), '○', 'a neutral mark'); assert.match(text(n), /cards\.withAgent/); }
  assert.equal(runLine(tr), 'cards.running:{"count":3} · cards.queued:{"count":6}', 'the line stays'); assert.equal(tabCount(tabBtn(tr, 'suruyor')), '9', 'the count stays');
  rt.clear(); tr = openRun(); assert.equal(chip(tr, 'todo').p['aria-pressed'], true, 'a reload keeps the choice');
  chip(tr, 'running').p.onClick(); assert.equal(mem.get(KEY), 'running');
  mem.set(KEY, 'all'); rt.clear(); tr = openRun(); assert.equal(chip(tr, 'running').p['aria-pressed'], true, 'an unknown stored value: the default');
  // Nothing runs (0 running; the item with a task's words is a to-do now: 7 queued): the line and the tab say so, the chip
  // shows a line instead of an empty list.
  const runningTasks = tasks; tasks = tasks.filter((x) => x.state !== 'running'); await panelProps.store.load('s-assistant'); rt.clear(); tr = openRun();
  assert.equal(runLine(tr), 'cards.running:{"count":0} · cards.queued:{"count":7}', 'the line: 0 running · 7 queued');
  assert.equal(tabCount(tabBtn(tr, 'suruyor')), '7', 'the tab counts only the queue');
  assert.deepEqual(shown(tr), []); assert.equal(text(find(tr, (n) => n.p?.['data-composer-plus-run-empty'] === '')[0]), 'cards.filterEmpty', 'Çalışıyor 0: a line, not an empty list');
  chip(tr, 'todo').p.onClick(); tr = panel(); assert.equal(shown(tr).length, 7); assert.equal(find(tr, (n) => n.p?.['data-composer-plus-run-empty'] === '').length, 0);
  // Only running work (3 running, 0 queued): Damon'ın sırası 0 says so too.
  tasks = runningTasks; items = items.filter((i) => i.waiting || i.id === 'a0000007' || i.id === 'a0000008'); await panelProps.store.load('s-assistant'); tr = panel();
  assert.match(text(chip(tr, 'todo')), /\s0$/); assert.deepEqual(shown(tr), []); assert.equal(text(find(tr, (n) => n.p?.['data-composer-plus-run-empty'] === '')[0]), 'cards.filterEmpty');
  assert.equal(runLine(tr), 'cards.running:{"count":3} · cards.queued:{"count":0}', 'the line: 3 running · 0 queued');
  assert.equal(tabCount(tabBtn(tr, 'suruyor')), '3', 'the tab counts only what runs');
  chip(tr, 'running').p.onClick(); tr = panel();
  // The running mark pulses, it is still with reduced motion; a pressed chip has its own look; the focus ring is the panel's.
  const css = find(tr, (n) => n.t === 'style')[0].c[0];
  assert.match(css, /\.cp-cs-card\[data-running="true"\] \.cp-cs-sym\{[^}]*animation:cp-cs-run/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[^}]*\.cp-cs-card\[data-running="true"\] \.cp-cs-sym,[^}]*\{animation:none\}/);
  assert.match(css, /\.cp-cs-chip\[aria-pressed="true"\]\{[^}]*background:/); assert.match(css, /\[data-composer-plus-todos\] button:focus-visible\{outline:/);
  // The canvas line of a running task is blue, dashed and still (Furkan, 2026-12-17): no animation, no flow keyframes
  // (an open canvas made about 60 style passes per second; test/browser-idle-cpu.mjs).
  const cvRun = css.match(/\.cp-cv-lines path\.run\{([^}]*)\}/)?.[1] ?? '';
  assert.match(cvRun, /stroke-dasharray:12 10/, 'the running-task line is dashed'); assert.match(cvRun, /stroke:var\(--dsw-alias-state-business-primary/, 'and blue');
  assert.doesNotMatch(cvRun, /animation/, 'the running-task line has no animation'); assert.doesNotMatch(css, /cp-cv-flow/, 'no flow keyframes');
  mem.delete(KEY); items = savedItems; tasks = savedTasks; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// 2026-11-17 ("sağ üstte durum var ama güzel durmuyor görevlerde zaten var"): Resume after an AIProxy outage shows no
// list of chat links. A card whose task the outage continued gets a short line; the other continued chats (an
// automation, this chat) are one count line without names or links.
{
  const saved = tasks;
  tasks = [{ id: 'c-run', title: 'Research Rome', state: 'running', started: NOW - 125000 }, { id: 'c-done', title: 'Flights', state: 'done', started: NOW - 600000, ended: NOW - 60000 },
    { id: 'c-calm', title: 'Hotels', state: 'running', started: NOW - 5000 }];
  outage = { at: NOW - 1000, chats: [{ id: 'c-run', title: 'Research Rome' }, { id: 'c-done', title: 'Flights' }, { id: 's-auto', title: 'Nightly error review' }, { id: 's-assistant', title: 'Damon' }] };
  await panelProps.store.load('s-assistant'); rt.clear();
  // Each tab shows its own cards: the running tasks in Sürüyor, the ended one in Bitti; the count line shows in each tab.
  const run = showTab('suruyor'); const done = showTab('bitti');
  const marked = (t2, v) => find(t2, (n) => n.p?.['data-composer-plus-outage'] === v);
  const cardOf = (t2, key) => find(t2, (n) => n.t === 'li' && n.p['data-key'] === key)[0];
  for (const t2 of [run, done]) assert.equal(marked(t2, '').length, 0, 'no link list above the cards');
  assert.equal(marked(run, 'row').length + marked(done, 'row').length, 2, 'a line in each continued task\'s card');
  for (const [t2, key] of [[run, 'c-run'], [done, 'c-done']]) { const c = cardOf(t2, key); assert.ok(c, `${key}: its card`); assert.match(text(c), /status\.outageRow:\{"time":"\d{2}[.:]\d{2}"\}/, `${key}: the outage line with its time`); }
  assert.ok(cardOf(run, 'c-calm'), 'c-calm: its card'); assert.doesNotMatch(text(cardOf(run, 'c-calm')), /status\.outage/, 'a task that the outage did not continue has no line');
  for (const t2 of [run, done]) {
    const note = marked(t2, 'note'); assert.equal(note.length, 1, 'one line for the other chats');
    assert.match(text(note[0]), /^status\.outageMore:\{"time":"\d{2}[.:]\d{2}","count":2\}$/, 'only a count');
    assert.doesNotMatch(text(t2), /Nightly error review/, 'no names');
  }
  outage = { at: NOW - 1000, chats: [{ id: 'c-run', title: 'Research Rome' }] }; await panelProps.store.load('s-assistant');
  for (const g of ['suruyor', 'bitti']) assert.equal(marked(showTab(g), 'note').length, 0, `all in the cards: no count line (${g})`);
  tasks = saved; outage = { at: NOW - 86400000 * 2, chats: [{ id: 'c-run', title: 'Research Rome' }] }; await panelProps.store.load('s-assistant');
  for (const g of ['suruyor', 'bitti']) { const t2 = showTab(g); assert.ok(cardsOf(t2, g).length > 0, `${g}: its cards show`); assert.equal(find(t2, (n) => n.p?.['data-composer-plus-outage'] !== undefined).length, 0, `an older day's outage shows nothing (${g})`); }
  showTab('suruyor');
  outage = undefined; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// A Queue: command for an item with an earlier attempt starts nothing (one attempt per item): the panel says why, on each
// tab and in a folded panel. A long title is cut in the line and whole in its tooltip. No such command: no line.
{
  const savedItems = items; const longText = 'Haftalık stok raporunu hazırla '.repeat(16).trim();
  const lines = (tr) => find(tr, (n) => n.p?.['data-composer-plus-queue-ignored'] !== undefined);
  items = [{ id: 'b0000001', text: longText, owner: 'agent', created: NOW - 9000 }, { id: 'b0000002', text: 'Tried item', owner: 'agent', created: NOW - 8000 }];
  await panelProps.store.load('s-assistant'); rt.clear();
  assert.equal(lines(showTab('suruyor')).length, 0, 'no command: no line');
  assert.equal(find(panel(), (n) => n.p?.className === 'cp-st-ignored').length, 0, 'and no empty box');
  queueIgnored = [{ id: 'b0000001', text: longText, reason: 'reviewed' }, { id: 'b0000002', text: 'Tried item', reason: 'attempted' }];
  await panelProps.store.load('s-assistant');
  for (const tr of [showTab('suruyor'), showTab('notes')]) {
    const [first, second, ...rest] = lines(tr);
    assert.equal(rest.length, 0); assert.ok(first && second, 'one line for each item');
    assert.match(text(first), /^status\.queueIgnored\.reviewed:/); assert.match(text(second), /^status\.queueIgnored\.attempted:/);
    assert.match(text(first), /Haftalık stok raporunu hazırla.*…/); assert.ok(text(first).length < 200, 'a long title is cut');
    assert.equal(first.p.title, longText, 'the whole title is in the tooltip');
    assert.match(text(first), /"name":"Damon"/); assert.match(text(second), /"item":"Tried item"/);
    const box = find(tr, (n) => n.p?.className === 'cp-st-ignored')[0];
    assert.equal(box.p.role, 'status', 'a screen reader hears it'); assert.equal(box.p.tabIndex, 0, 'the keyboard can scroll it');
    const css = find(tr, (n) => n.t === 'style')[0].c[0];
    assert.match(css, /\.cp-st-ignored\{max-height:\d+px;overflow-y:auto\}/, 'many lines scroll in their own box'); assert.match(css, /\.cp-st-ignored:focus-visible,[^{}]*\{outline:/);
    assert.equal(find(tr, (n) => n.p?.className === 'cp-cs-fixed' && lines(n).length === 2).length, 1, 'above the part that scrolls, so a folded panel shows it too');
  }
  // An item that you removed takes its line away before the next read, and bad data from the Host shows nothing.
  items = items.slice(0, 1); queueIgnored = [{ id: 'b0000002', text: 'Tried item', reason: 'attempted' }]; await panelProps.store.load('s-assistant');
  assert.equal(lines(panel()).length, 0, 'the item is gone');
  for (const bad of ['x', [null, 3, { id: 'b0000001' }, { id: 'b0000001', text: longText, reason: 'other' }]]) {
    queueIgnored = bad; await panelProps.store.load('s-assistant'); assert.equal(lines(panel()).length, 0, JSON.stringify(bad).slice(0, 20));
  }
  showTab('suruyor');
  queueIgnored = undefined; items = savedItems; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// 2026-11-16 ("prosolocal ne durumda görevlerde görünmüyor"): a delegated chat's row. The panel watches the chat's live
// state (its turn starts, ends or waits: a new read), and while the row runs without a turn (a background job) and no
// subagent runs, it reads the Host every 5 s.
{
  const saved = tasks;
  tasks = [{ id: 's-deploy', title: 'Canlı deploy', state: 'running', started: NOW - 5000, chat: true, result: 'prosolocal' }];
  await panelProps.store.load('s-assistant');
  const asked = []; const quiet = new Map();
  const watch = (pick) => pick({ get: (k) => { asked.push(k); return quiet.get(k); } });
  const realInterval = globalThis.setInterval; const realClear = globalThis.clearInterval; const timers = [];
  globalThis.setInterval = (fn, ms) => { timers.push({ fn, ms }); return timers.length; }; globalThis.clearInterval = () => {};
  try {
    rt.clear(); rt.reset();
    const out = Panels({ ...panelProps, useSessions: (pick) => pick({ projectionsBySession: {} }), useSessionStatus: watch, t });
    rt.reset(); const inner = out.c[0][0].portal; inner.t(inner.p);
    assert.ok(asked.includes('s-deploy'), 'the panel watches the delegated chat\'s live state');
    for (const f of rt.effects()) f(); await tick();
    assert.ok(timers.some((x) => x.ms === 5000), 'a running delegated chat (no turn, no subagent): read every 5 s');
  } finally { globalThis.setInterval = realInterval; globalThis.clearInterval = realClear; }
  tasks = saved; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}
// 2026-12-16: an open Get suggestions request is read every 5 s also while nothing runs, so the Host's end of it (its
// time limit, a missed turn) shows without a click.
{
  const saved = tasks;
  tasks = [{ id: 'c-done', title: 'Flights', state: 'done', started: NOW - 600000, ended: NOW - 60000 }];
  const realInterval = globalThis.setInterval; const realClear = globalThis.clearInterval; let timers = [];
  globalThis.setInterval = (fn, ms) => { timers.push({ fn, ms }); return timers.length; }; globalThis.clearInterval = () => {};
  const render = () => {
    rt.clear(); rt.reset();
    const out = Panels({ ...panelProps, useSessions: (pick) => pick({ projectionsBySession: {} }), useSessionStatus: (pick) => pick({ get: () => undefined }), t });
    rt.reset(); const inner = out.c[0][0].portal; inner.t(inner.p); for (const f of rt.effects()) f();
  };
  try {
    sgAskedAt = null; await panelProps.store.load('s-assistant');
    render(); await tick();
    assert.equal(timers.some((x) => x.ms === 5000), false, 'nothing runs and no request: no read every 5 s');
    timers = [];
    assert.equal(await panelProps.store.askSuggest('s-assistant'), true); assert.equal(panelProps.store.of('s-assistant').sgAsk.state, 'waiting');
    render(); await tick();
    assert.ok(timers.some((x) => x.ms === 5000), 'an open suggestions request: read every 5 s');
  } finally { globalThis.setInterval = realInterval; globalThis.clearInterval = realClear; }
  // End it as done without a card (the later checks count the panel's alert lines).
  suggestCards = { at: sgAskedAt + 1, items: [] }; sgAskedAt = null; await panelProps.store.load('s-assistant');
  assert.equal(panelProps.store.of('s-assistant').sgAsk.state, 'done');
  suggestCards = undefined; tasks = saved; await panelProps.store.load('s-assistant'); rt.clear(); tree = panel();
}

// → of a card (here "Mesaj kutusuna yaz" of Damon's running item) writes its data in the composer and sends nothing: no
// POST, the owner and the groups stay. (Since Kararlar, 2026-11-24, a note has no → in the panel.)
pickFilter('todo'); // Damon's item without a task is under the Sürüyor filter's "Damon'ın sırası" chip
const arrow = () => find(panel(), (n) => n.t === 'button' && n.p['aria-label'] === 'status.insertShort: Rapor yaz')[0];
const WRITTEN = 'status.insert.item:{"text":"Rapor yaz"}\nstatus.insert.owner:{"owner":"Damon"}';
const postsBefore = posts.length;
// The card tests above wrote into the composer: start these checks from a fresh composer.
Object.assign(composer, { draft: '', occurrences: [], rev: 0, inserts: [], focused: 0, submits: 0 });
arrow().p.onClick(); await tick();
assert.equal(posts.length, postsBefore, '→ sends nothing to the Host');
assert.equal(composer.draft, WRITTEN, 'the text is in the empty composer');
assert.deepEqual(composer.inserts.at(-1).span, { start: 0, end: 0, draftRev: 0 }, 'at the end of the draft');
assert.equal(composer.focused, 1, 'the focus goes to the composer (caret after the text)');
assert.equal(composer.submits, 0, 'not sent');
tree = panel(); assert.equal(arrow() !== undefined, true, 'the item stays');
assert.deepEqual(tabsOf(tree).map((n) => `${n.p['data-tab']} ${tabCount(n)}`), ['senden 0', 'suruyor 2', 'bitti 1', 'notes 0'], 'no group change: the same tabs and counts');
assert.equal(find(tree, (n) => n.t === 'li' && n.p['data-key'] === 'bbbbbbbb')[0]?.p['data-card'], 'suruyor', 'the item stays in Sürüyor (Damon\'s queue)');
// A draft that is there stays: the text goes on a new line after it.
composer.draft = 'Ask about the invoice';
arrow().p.onClick();
assert.equal(composer.draft, `Ask about the invoice\n${WRITTEN}`, 'appended on its own line, the draft kept');
assert.deepEqual(composer.inserts.at(-1).span, { start: 21, end: 21, draftRev: 1 });
// A chip counts as one character in dsh's span: the end is after the chip, not after its text.
composer.draft = 'see src/app.js'; composer.occurrences = [{ offset: 4, length: 10 }];
arrow().p.onClick();
assert.deepEqual(composer.inserts.at(-1).span, { start: 5, end: 5, draftRev: 2 }, 'the end in dsh\'s span offsets');
composer.occurrences = [];
// The shell's detect text is the exact end: dsh 0.2.0 keeps a claimed command as plain text (detect = draft), 0.2.1 as a
// chip (one character); the claim alone does not tell which.
composer.detect = '/goal do it'; composer.draft = '/goal do it';
arrow().p.onClick();
assert.deepEqual(composer.inserts.at(-1).span, { start: 11, end: 11, draftRev: 3 }, 'dsh 0.2.0: a claimed command is text');
composer.detect = '\uFFFC do it'; composer.draft = '/goal do it';
arrow().p.onClick();
assert.deepEqual(composer.inserts.at(-1).span, { start: 7, end: 7, draftRev: 4 }, 'dsh 0.2.1: a command chip is one character');
composer.detect = undefined;
pickFilter('running'); // back to the default (Çalışıyor) for the next checks
// "Mesaj kutusuna yaz" on every card (Damon's item, each task, in its Ayrıntı for a task) and on each project row (the
// Projects button opens them): the data (the format: test/status-insert.test.mjs), appended after the draft, focus in
// the composer, nothing sent, no id.
{
  if (projectsBtn().p['data-open'] !== 'true') projectsBtn().p.onClick();
  // A project row and a Sürüyor card: → ("status.insert…" in its name); a Bugün bitti card: "Mesaj kutusuna yaz" in its "…" menu.
  const writes = () => find(panel(), (n) => n.t === 'button' && /^status\.insert(Short)?:/.test(n.p['aria-label'] ?? ''));
  const names = writes().map((b) => b.p['aria-label']); pickFilter('todo'); names.push(...writes().map((b) => b.p['aria-label']).filter((n) => !names.includes(n)));
  assert.deepEqual(names, ['status.insert:{"item":"acme-web"}', 'status.insert:{"item":"weather-cli"}', 'status.insertShort: Research Rome', 'status.insertShort: Rapor yaz'],
    'on each project, each running task (Çalışıyor) and Damon\'s item (Damon\'ın sırası)');
  assert.ok(writes().every((b) => b.p.type === 'button'), 'a real button (keyboard)');
  const menuOf = (key) => find(panel(), (n) => n.t === 'Menu' && n.p.anchor?.p?.['data-more'] === key)[0];
  assert.equal(menuOf('c-done'), undefined, 'the Bitti card is not in the Sürüyor tab');
  showTab('bitti');
  const flights = menuOf('c-done');
  assert.ok(flights, 'a Bugün bitti card has a "…" menu'); assert.equal(flights.p.anchor.p['aria-label'], 'cards.more:{"item":"Flights"}', '"…": its name names the card');
  assert.deepEqual(flights.p.items, [{ id: 'write', label: 'status.insertShort' }], 'Write in the message box (Sohbeti aç is its own button)');
  const openFlights = find(panel(), (n) => n.t === 'button' && n.p['data-act'] === 'open' && n.p['aria-label'] === 'cards.open: Flights');
  assert.equal(openFlights.length, 1, 'Open chat: a button on the card'); assert.equal(text(openFlights[0]), 'cards.open');
  const opened0 = opened.length; openFlights[0].p.onClick(); assert.deepEqual(opened.slice(opened0), ['c-done'], 'it opens the task\'s chat');
  showTab('suruyor');
  const by = (name) => (name === 'Flights' ? { p: { onClick: () => { showTab('bitti'); menuOf('c-done').p.onSelect('write'); showTab('suruyor'); } } }
    : writes().find((b) => b.p['aria-label'] === `status.insert:{"item":"${name}"}` || b.p['aria-label'] === `status.insertShort: ${name}`));
  const before = posts.length; composer.draft = 'Note'; const focus0 = composer.focused;
  by('Rapor yaz').p.onClick(); pickFilter('running');
  assert.equal(composer.draft, 'Note\nstatus.insert.item:{"text":"Rapor yaz"}\nstatus.insert.owner:{"owner":"Damon"}', 'the item\'s data after the draft');
  by('Research Rome').p.onClick();
  assert.match(composer.draft, /\nstatus\.insert\.task:\{"title":"Research Rome"\}\nstatus\.insert\.state:\{"state":"status\.task\.running · \d+ (dk|min)\.?"\}$/, 'the task, its state and time');
  by('Flights').p.onClick();
  assert.match(composer.draft, /\nstatus\.insert\.task:\{"title":"Flights"\}\nstatus\.insert\.state:\{"state":"status\.task\.done · 9 (dk|min)\.?"\}\nstatus\.insert\.result:\{"result":"Flights found: 3 options"\}$/, 'an ended task: its time to the end and its result');
  by('acme-web').p.onClick();
  assert.match(composer.draft, /\nstatus\.insert\.project:\{"title":"acme-web"\}\nstatus\.projectChats:\{"count":2\}$/, 'the project and its line');
  assert.equal(composer.focused, focus0 + 4); assert.equal(composer.submits, 0); assert.equal(posts.length, before, 'nothing sent');
  assert.doesNotMatch(composer.draft, /bbbbbbbb|c-run|w-web|s-assistant/, 'no id in the text');
  // A project row keeps its row button (a click opens the row) and puts → next to it.
  const rowOf = (name) => find(panel(), (n) => n.t === 'li' && find(n, (m) => m.p?.['aria-label'] === `status.insert:{"item":"${name}"}`).length === 1)[0];
  const projectLine = rowOf('acme-web').c.flat().filter(Boolean)[0];
  assert.equal(projectLine.p.className, 'cp-st-line'); assert.deepEqual(projectLine.c.flat().map((n) => n.p.className), ['cp-st-row', 'cp-td-btn'], 'a project: the row button, then →');
  composer.draft = '';
}
// The composer refuses (it sends now): a notice, nothing else.
pickFilter('todo');
composer.refuse = true; composer.draft = ''; arrow().p.onClick(); composer.refuse = false;
assert.equal(composer.draft, ''); assert.deepEqual(notices.at(-1), ['s-assistant', 'info', 'quote.changed'], 'the user sees why');
// The end comes from the published draft: when the editor is a revision ahead of it, dsh refuses the insert (no wrong place).
composer.stale = true; const n0 = notices.length; arrow().p.onClick(); composer.stale = false;
assert.equal(composer.draft, ''); assert.equal(notices.length, n0 + 1, 'an older draft: refused, with the notice');
assert.equal(posts.length, postsBefore, 'still nothing sent');
// Remove.
pickFilter('todo'); tree = panel();
// Kaldır is the last item of the card's "…" menu (its anchor names the card).
const raporMenu = find(tree, (n) => n.t === 'Menu' && n.p.anchor?.p?.['data-more'] === 'bbbbbbbb');
assert.equal(raporMenu.length, 1, 'Damon\'s item has a "…" menu'); assert.equal(raporMenu[0].p.anchor.p['aria-label'], 'cards.more:{"item":"Rapor yaz"}');
assert.deepEqual(raporMenu[0].p.items.at(-1), { id: 'remove', label: 'todos.removeShort', danger: true }, 'Kaldır: the last item, marked danger');
raporMenu[0].p.onSelect('remove'); await tick(); pickFilter('running');
assert.deepEqual(posts.at(-1), { sessionId: 's-assistant', id: 'bbbbbbbb', action: 'remove' });
assert.doesNotMatch(text(panel()), /Rapor yaz/);

// One action per chat at a time; while it runs, the card's Kaldır (in its "…" menu) is a disabled menu item, and no
// button is natively disabled (the focus stays).
const store = panelProps.store;
items = [{ id: 'aaaaaaaa', text: 'Damon item', owner: 'agent', created: 1 }]; await store.load('s-assistant');
const removeItem = (id = 'aaaaaaaa') => { const m = find(panel(), (n) => n.t === 'Menu' && n.p.anchor?.p?.['data-more'] === id); assert.equal(m.length, 1, 'the card has a "…" menu'); return m[0].p.items.find((i) => i.id === 'remove'); };
pickFilter('todo');
assert.deepEqual(removeItem(), { id: 'remove', label: 'todos.removeShort', danger: true }, 'no action runs: Kaldır is enabled');
let open; gate = new Promise((r) => { open = r; });
const first = store.act('s-assistant', 'aaaaaaaa', 'remove');
assert.equal(await store.act('s-assistant', 'aaaaaaaa', 'remove'), false, 'a second action waits');
pickFilter('todo'); tree = panel();
assert.deepEqual(removeItem(), { id: 'remove', label: 'todos.removeShort', danger: true, disabled: true }, 'an action runs: Kaldır is disabled');
assert.equal(find(tree, (n) => n.t === 'button' && n.p.disabled === true).length, 0);
open(); gate = null; assert.equal(await first, true); assert.deepEqual(store.of('s-assistant').items, []); pickFilter('running');
// A read that started before or during an action does not overwrite its answer.
items = [{ id: 'ffffffff', text: 'Next Damon item', owner: 'agent', created: 2 }]; await store.load('s-assistant');
pickFilter('todo'); assert.deepEqual(removeItem('ffffffff'), { id: 'remove', label: 'todos.removeShort', danger: true }, 'the action ended: Kaldır is enabled again'); pickFilter('running');
items = [{ id: 'eeeeeeee', text: 'e', owner: 'user', created: 5 }]; await store.load('s-assistant');
let hold; gate = new Promise((r) => { hold = r; });
const running = store.act('s-assistant', 'eeeeeeee', 'remove');
let late; const realFetch = globalThis.fetch; const snapshot = items;
globalThis.fetch = async (url, init) => { if (init === undefined) { await new Promise((r) => { late = r; }); return Response.json({ on: true, items: snapshot, tasks, projects, at: NOW }); } return realFetch(url, init); };
const during = store.load('s-assistant'); await tick();
globalThis.fetch = realFetch; hold(); gate = null; await running; late(); await during; await tick();
assert.deepEqual(store.of('s-assistant').items, [], 'a read from before the action ended does not bring the item back');
// A failed action keeps the reason.
items = [{ id: 'dddddddd', text: 'x', owner: 'user', created: 4 }]; await store.load('s-assistant');
failNext = 'the chat is gone';
assert.equal(await store.act('s-assistant', 'dddddddd', 'remove'), false);
assert.match(text(find(panel(), (n) => n.p?.role === 'alert')[0]), /todos\.failed:.*the chat is gone/);
// schedule: a burst of calls is one read.
const reads = gets.length;
for (let i = 0; i < 5; i++) store.schedule('s-assistant');
await new Promise((r) => setTimeout(r, 3200)); await tick();
assert.equal(gets.length - reads, 1, 'a burst is merged into one read');
// Refresh: feedback at once and only the lists (no summary request, no card). Get summary: the summary from the assistant
// (a model turn) with its own wait, time limit, missed turn and errors.
{
  const refreshBtn = () => find(panel(), (n) => n.t === 'button' && n.p['aria-label'] === 'status.refresh')[0];
  const askBtn = () => find(panel(), (n) => n.t === 'button' && /-summarize$/.test(n.p.id ?? ''))[0];
  const cardOf = (tr) => find(tr, (n) => n.p?.className === 'cp-st-summary')[0];
  const spoken = (tr) => text(find(tr, (n) => n.p?.role === 'status' && n.p['aria-live'] === 'polite' && n.p['data-composer-plus-active'] === undefined)[0]);
  summary = { at: NOW - 60000, projects: [{ project: 'acme-web', text: 'Old summary.' }] }; await store.load('s-assistant');
  tree = panel();
  assert.match(text(find(tree, (n) => n.t === 'h2')[0]), /status\.updated/, 'the list time');
  assert.equal(find(tree, (n) => n.p?.title === 'status.updatedHint').length, 1, 'the list time has the hint (native title without dsh\'s Tooltip)');
  assert.equal(find(tree, (n) => n.p?.title === 'status.summaryHint' || (n.p?.title === 'status.updatedHint' && n.p?.className !== 'cp-st-time')).length, 0, 'only the list time has the list hint');
  // With dsh's Tooltip (2026-11-25, the long title covered the rows under the header): the short hint above the time, no
  // native title, and the title button describes it for a screen reader.
  prims.Tooltip = 'Tooltip';
  const withTip = panel(); delete prims.Tooltip;
  const tip = find(withTip, (n) => n.t === 'Tooltip')[0];
  assert.deepEqual([tip?.p.label, tip?.p.side, tip?.p.portal, find(tip ?? {}, (n) => n.p?.className === 'cp-st-time').length], ['status.updatedHint', 'top', true, 1], 'dsh\'s Tooltip above the list time');
  assert.equal(find(withTip, (n) => n.p?.title === 'status.updatedHint').length, 0, 'no native title with dsh\'s Tooltip');
  assert.equal(find(withTip, (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0].p['aria-description'], 'status.updatedHint', 'the title button describes the list time');
  const r0 = gets.length; const p0 = posts.length;
  items = [{ id: 'ffffffff', text: 'Fresh item', owner: 'agent', created: 9 }]; // Damon's item: "Damon'ın sırası" shows it
  const clicked = Date.now();
  refreshBtn().p.onClick();
  // At once (no await): the button turns and is aria-disabled, the header says Refreshing…, the old content is dimmed in
  // place, and the polite status line says it.
  tree = panel();
  assert.ok(Date.now() - clicked < 100, 'the loading state shows within 100 ms');
  const btn = find(tree, (n) => n.t === 'button' && n.p['aria-label'] === 'status.refresh')[0];
  assert.equal(btn.p['aria-disabled'], true); assert.equal(btn.p['data-refreshing'], 'true'); assert.equal(btn.p.disabled, undefined, 'aria-disabled, not disabled: the focus stays');
  assert.match(text(find(tree, (n) => n.t === 'h2')[0]), /status\.refreshing/, 'the header says Refreshing… instead of the time');
  const bodyNode = find(tree, (n) => n.p?.className === 'cp-st-body')[0];
  assert.equal(bodyNode.p['data-refreshing'], 'true'); assert.equal(bodyNode.p['aria-busy'], true);
  assert.match(text(bodyNode), /Prosolocal|Research Rome|Fresh item/, 'the old content stays (dimmed), so the panel does not jump');
  assert.equal(cardOf(tree), undefined, 'Refresh opens no summary card'); assert.equal(spoken(tree), 'status.refreshing');
  // A second click while it refreshes does nothing (the store refuses it, not only the button).
  assert.equal(await store.refresh('s-assistant'), false, 'one Refresh at a time');
  refreshBtn().p.onClick();
  await tick();
  assert.equal(posts.length, p0, 'Refresh asks for no summary');
  assert.equal(gets.length - r0, 1); assert.match(gets.at(-1), /refresh=1/, 'F-08: Refresh asks the Host to read again');
  assert.equal(store.detailsOf('s-assistant', 'w-web'), undefined, 'git details are read again on the next open');
  assert.deepEqual(store.of('s-assistant').items.map((i) => i.text), ['Fresh item'], 'the lists come at once');
  await new Promise((r) => setTimeout(r, 520)); await tick();
  tree = panel(); assert.equal(store.of('s-assistant').refreshing, false, 'Refreshing… ends after the read (at least 500 ms)');
  assert.equal(find(tree, (n) => n.t === 'button' && n.p['aria-label'] === 'status.refresh')[0].p['aria-disabled'], false);
  pickFilter('todo'); tree = panel(); assert.match(text(tree), /Fresh item/); assert.equal(cardOf(tree), undefined); pickFilter('running'); tree = panel();
  // Get summary: the card waits with the placeholder; Refresh meanwhile reads only the lists and the wait goes on.
  askBtn().p.onClick(); await tick();
  assert.equal(posts.length - p0, 1, 'one summary request');
  {
    const p2 = posts.length; const g2 = gets.length; const waitingAsk = store.of('s-assistant').ask;
    assert.equal(await store.refresh('s-assistant'), true);
    assert.equal(posts.length, p2, 'Refresh asks for no second summary'); assert.equal(gets.length - g2, 1, 'the lists are read again');
    assert.equal(store.of('s-assistant').ask, waitingAsk, 'the same wait');
  }
  tree = panel(); let c = cardOf(tree);
  assert.match(text(c), /status\.summaryWaiting/); assert.equal(c.p['aria-busy'], true); assert.equal(spoken(tree), 'status.summaryWaiting');
  assert.equal(find(c, (n) => n.p?.className === 'cp-st-old')[0].p['data-old'], 'true', 'the previous summary is dimmed');
  assert.equal(find(c, (n) => n.p?.['aria-label'] === 'status.hideSummary').length, 1, 'the card can be closed while it waits');
  // The new summary comes (a read after status_summary_set): it replaces the placeholder.
  summary = { at: askedAt, projects: [{ project: 'new-proj', text: 'New summary.' }] }; askedAt = null;
  await store.load('s-assistant'); tree = panel(); c = cardOf(tree);
  assert.equal(store.of('s-assistant').ask.state, 'done'); assert.doesNotMatch(text(c), /summaryWaiting|acme-web/); assert.match(text(c), /new-proj/);
  assert.match(text(find(c, (n) => n.t === 'h3')[0]), /^\s*status\.summary · \d/, 'the summary time');
  assert.equal(find(find(c, (n) => n.t === 'h3')[0], (n) => n.p?.title === 'status.summaryHint').length, 1, 'the summary time has its own hint');
  {
    // With dsh's Tooltip (review 3): the summary time's hint is above it, not a native title over the summary text.
    prims.Tooltip = 'Tooltip'; const h3 = find(cardOf(panel()), (n) => n.t === 'h3')[0]; delete prims.Tooltip;
    const tip = find(h3, (n) => n.t === 'Tooltip')[0];
    assert.deepEqual([tip?.p.label, tip?.p.side, tip?.p.portal, /status\.summary · \d/.test(text(tip ?? {}))], ['status.summaryHint', 'top', true, true], 'dsh\'s Tooltip above the summary time');
    assert.equal(find(h3, (n) => n.p?.title === 'status.summaryHint').length, 0, 'no native title with dsh\'s Tooltip');
  }
  assert.match(spoken(tree), /^status\.summary · \d/, 'the status line says that the summary is new');
  // The time limit: no new summary in 5 minutes. The previous summary shows again with a short note and Try again.
  {
    const realTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...rest) => realTimeout(fn, ms === 5 * 60000 ? 30 : ms, ...rest);
    try { await store.askSummary('s-assistant'); } finally { globalThis.setTimeout = realTimeout; }
    await new Promise((r) => setTimeout(r, 60)); tree = panel(); c = cardOf(tree);
    assert.equal(store.of('s-assistant').ask.state, 'late');
    assert.match(text(c), /status\.summaryLate/); assert.match(text(c), /new-proj/, 'the previous summary again');
    assert.equal(find(c, (n) => n.p?.className === 'cp-st-old')[0].p['data-old'], 'false', 'not dimmed');
    const again = find(c, (n) => n.t === 'button' && n.p['aria-label'] === 'assistant.retry: status.summarize')[0];
    assert.ok(again, 'Try again'); assert.equal(spoken(tree), 'status.summaryLate');
    // A summary that comes late still replaces it.
    summary = { at: askedAt, projects: [{ project: 'late-proj', text: 'Late summary.' }] };
    await store.load('s-assistant'); assert.equal(store.of('s-assistant').ask.state, 'done'); assert.match(text(cardOf(panel())), /late-proj/);
    // After the wait was late, any later summary (a chat request, the morning summary) ends it: only the row, no window (review 4).
    panel(); runEffects(rt.effects()); assert.equal(summaryWin(panel()), undefined, 'a summary after a late request opens no window');
    askedAt = null;
    // Try again asks again, and the focus goes to Get summary.
    const p1 = posts.length; again.p.onClick(); await tick();
    assert.equal(posts.length - p1, 1); assert.equal(focused.at(-1), 'cp-td-s-assistant-summarize');
  }
  // The turn that got the request ended without a summary (`missed`): the wait ends at once, with the same note.
  missed = true; await store.load('s-assistant'); missed = false;
  assert.equal(store.of('s-assistant').ask.state, 'late', 'a turn without a summary ends the wait'); askedAt = null;
  // The Host forgets the request (its time limit, a dsh restart): a later read without `asked` ends the wait too.
  await store.askSummary('s-assistant'); askedAt = null; await store.load('s-assistant');
  assert.equal(store.of('s-assistant').ask.state, 'late', 'no open request on the Host: late');
  // Errors: a refused summary request and a failed read each say why and offer Try again. No silent failure.
  askFail = 'the assistant chat is not available';
  await store.askSummary('s-assistant'); askFail = null;
  tree = panel(); c = cardOf(tree);
  assert.match(text(c), /status\.summaryFailed:\{"error":"the assistant chat is not available"\}/);
  assert.ok(find(c, (n) => n.t === 'button' && n.p['aria-label'] === 'assistant.retry: status.summarize').length === 1, 'Try again for the summary');
  {
    const running = store.refresh('s-assistant'); tree = panel();
    assert.equal(find(cardOf(tree), (n) => n.p?.['aria-label'] === 'assistant.retry: status.summarize')[0].p['aria-disabled'], false, 'the summary\'s Try again does not wait for Refresh');
    await running;
  }
  readFail = 'disk full';
  await store.refresh('s-assistant'); readFail = null;
  tree = panel();
  const alert = find(tree, (n) => n.p?.role === 'alert')[0];
  assert.match(text(alert), /status\.readFailed:\{"error":"disk full"\}/); assert.equal(store.of('s-assistant').refreshing, false, 'the button works again');
  const retryRead = find(alert, (n) => n.t === 'button' && n.p['aria-label'] === 'assistant.retry: status.refresh')[0];
  assert.ok(retryRead, 'Try again for the read'); retryRead.p.onClick(); await new Promise((r) => setTimeout(r, 520)); await tick();
  assert.equal(find(panel(), (n) => n.p?.role === 'alert').length, 0, 'Try again read the panel again');
  assert.equal(focused.at(-1), 'cp-td-s-assistant-refresh', 'the focus goes to Refresh');
  // A remove while the read error shows: the read error goes at once (no empty "Could not refresh" while it runs).
  {
    readFail = 'disk full'; await store.load('s-assistant'); readFail = null;
    let open; gate = new Promise((r) => { open = r; });
    const acting = store.act('s-assistant', 'ffffffff', 'remove'); await tick();
    assert.equal(store.of('s-assistant').errorKind, null); assert.equal(find(panel(), (n) => n.p?.role === 'alert').length, 0, 'no stale read error');
    open(); gate = null; await acting;
  }
  // A slow summary request: a second Get summary while it is sent does nothing.
  let release; askGate = new Promise((r) => { release = r; });
  const slow = store.askSummary('s-assistant'); await tick();
  assert.equal(store.of('s-assistant').ask.state, 'asking');
  { const p3 = posts.length; assert.equal(await store.askSummary('s-assistant'), false); assert.equal(posts.length, p3, 'no second request while one is sent'); }
  release(); askGate = null; await slow; askedAt = null;
  store.hideSummary('s-assistant'); assert.equal(cardOf(panel()), undefined, 'closed');
  // The card closed while it waits: Get summary says it instead (one place, one spinner).
  assert.equal(store.of('s-assistant').ask.state, 'waiting');
  assert.deepEqual(waitMarks(panel()), ['cp-st-spin'], 'card closed: one spinner, in the button');
  assert.equal(askBtn().p['aria-label'], 'status.summaryWaiting', 'card closed: the button\'s name says it');
  // Reduced motion: no turning and no pulse, only the text. Both themes: dsh's color tokens only.
  const css = find(panel(), (n) => n.t === 'style')[0].c[0];
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[^}]*cp-td-btn\[data-refreshing="true"\] > \*,[^}]*cp-st-skel\{animation:none\}/);
  assert.match(css, /prefers-reduced-motion:reduce[^@]*\.cp-st-spin\{display:none\}/);
  assert.match(css, /\.cp-st-time\[data-refreshing="true"\]\{[^}]*color:var\(--dsw-alias-state-business-primary\)/);
  summary = { at: NOW, projects: [{ project: 'acme-web', text: 'Login page done.' }] }; items = []; await store.load('s-assistant');
}
// Get suggestions (2026-11-27; the button is in the panel since 2026-12-03, the cards in the Kararlar dialog): askSuggest waits like Get summary: one request at a time, the cards
// end it (also after it went late), a missed turn or a forgotten request ends it late, a refused request says why.
{
  const sg = () => store.of('s-assistant').sgAsk;
  const p0 = posts.length;
  assert.equal(await store.askSuggest('s-assistant'), true);
  assert.deepEqual(posts.slice(p0), [{ sessionId: 's-assistant', action: 'suggest' }], 'one POST with action suggest');
  assert.equal(sg().state, 'waiting'); assert.equal(sg().asked, sgAskedAt);
  assert.equal(await store.askSuggest('s-assistant'), false, 'a second ask while it waits does nothing'); assert.equal(posts.length, p0 + 1);
  await store.load('s-assistant'); assert.equal(sg().state, 'waiting', 'the Host still has the request: it waits');
  // The cards come: done, and the store keeps them.
  suggestCards = { at: sgAskedAt + 1, items: [{ title: 'A', text: 'B', why: 'C', source: 'D' }] }; sgAskedAt = null;
  await store.load('s-assistant'); assert.equal(sg().state, 'done'); assert.deepEqual(store.of('s-assistant').suggest, suggestCards);
  // A missed turn: late at once; cards that come later end it (done), as Get summary's late summary does.
  await new Promise((r) => setTimeout(r, 5)); await store.askSuggest('s-assistant'); sgMissed = true; await store.load('s-assistant'); sgMissed = false;
  assert.equal(sg().state, 'late', 'a turn without the cards ends the wait');
  suggestCards = { at: sgAskedAt + 1, items: [{ title: 'A2', text: 'B', why: 'C', source: 'D' }] }; sgAskedAt = null;
  await store.load('s-assistant'); assert.equal(sg().state, 'done', 'late cards still end it');
  // × of a suggestion card: one POST drops the card; a failed delete keeps the cards and keeps the reason.
  suggestCards = { at: store.of('s-assistant').suggest.at + 1, items: [{ title: 'Silinecek', text: 'B', why: 'C', source: 'D' }, { title: 'Kalacak', text: 'B', why: 'C', source: 'D' }] };
  await store.load('s-assistant');
  const pd = posts.length;
  const { at, items: [first, second] } = suggestCards;
  assert.equal(await store.dismissSuggest('s-assistant', 0, at, first), true);
  assert.deepEqual(posts.slice(pd), [{ sessionId: 's-assistant', action: 'suggestDismiss', index: 0, at, item: first }], 'the delete POST');
  assert.deepEqual(store.of('s-assistant').suggest.items.map((i) => i.title), ['Kalacak']);
  sgDismissFail = true;
  assert.equal(await store.dismissSuggest('s-assistant', 0, at, second), false, 'a failed delete');
  sgDismissFail = false;
  assert.deepEqual(store.of('s-assistant').suggest.items.map((i) => i.title), ['Kalacak'], 'a failed delete keeps the cards');
  assert.equal(store.of('s-assistant').errorKind, 'act', 'the delete failure keeps its reason');
  await store.load('s-assistant');
  // The Host forgets the request (its time limit, a dsh restart): late.
  await new Promise((r) => setTimeout(r, 5)); await store.askSuggest('s-assistant'); sgAskedAt = null; await store.load('s-assistant');
  assert.equal(sg().state, 'late', 'no open request on the Host: late');
  // A read that started before the request does not end it (its answer has no request yet).
  {
    await new Promise((r) => setTimeout(r, 5)); let hold; const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => { if (init === undefined) await new Promise((r) => { hold = r; }); return realFetch(url, init); };
    const early = store.load('s-assistant'); await tick(); globalThis.fetch = realFetch;
    await store.askSuggest('s-assistant'); const keep = sgAskedAt; sgAskedAt = null; hold(); await early;
    assert.equal(sg().state, 'waiting', 'an older read does not end the wait'); sgAskedAt = keep;
  }
  // 2026-12-15: no browser time limit (the Host keeps the request while its notes subagent runs): no long timer, and the
  // request waits while the Host has it.
  {
    sgAskedAt = null; const realTimeout = globalThis.setTimeout; const delays = [];
    await new Promise((r) => setTimeout(r, 5)); await store.load('s-assistant'); // the open request above ends (no request on the Host now)
    globalThis.setTimeout = (fn, ms, ...rest) => { delays.push(ms); return realTimeout(fn, ms, ...rest); };
    try { await store.askSuggest('s-assistant'); } finally { globalThis.setTimeout = realTimeout; }
    assert.equal(delays.filter((ms) => ms >= 60000).length, 0, 'no browser timer ends the request');
    await store.load('s-assistant'); assert.equal(sg().state, 'waiting', 'the Host still has it: no "gelmedi"');
    // A stop that comes after the Host ended the request ({stopped: false}): the next read says what happened.
    // Review 5: the user leaves the chat while the stop POST runs: the request that still waits keeps the away mark.
    let hold; const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => { if (/suggestStop/.test(init?.body ?? '')) await new Promise((r) => { hold = r; }); return realFetch(url, init); };
    sgMissed = true; const stopped = store.stopSuggest('s-assistant'); await tick(); globalThis.fetch = realFetch;
    assert.equal(sg().state, 'stopping'); store.away('s-assistant'); hold();
    assert.equal(await stopped, true); assert.equal(sg().state, 'waiting', 'nothing was stopped: it still waits for the read');
    assert.equal(sg().away, true, 'a chat left during the stop keeps the away mark');
    await store.load('s-assistant'); sgMissed = false; assert.equal(sg().state, 'late');
    sgAskedAt = null;
  }
  // A reload (or a second window): a browser without a request takes the Host's open request, also its stop; a missed
  // or stopped request after the reload shows nothing ("gelmedi" only for a request that this page saw).
  {
    const reload = async () => { await store.askSuggest('s-assistant'); store.stop(); assert.equal(sg(), null, 'this page has no request'); sgAskedAt = null; };
    await reload();
    sgAskedAt = Date.now() + 50; await store.load('s-assistant');
    assert.equal(sg().state, 'waiting', 'the open request shows again after a reload'); assert.equal(sg().asked, sgAskedAt);
    assert.equal(await store.askSuggest('s-assistant'), false, 'no second request from this page while it runs');
    sgStopped = true; await store.load('s-assistant'); assert.equal(sg().state, 'stopped', 'another window stopped it');
    sgStopped = false; sgAskedAt = null; await reload();
    sgAskedAt = Date.now() + 60; sgMissed = true; await store.load('s-assistant'); assert.equal(sg(), null, 'a missed request after a reload: nothing');
    sgMissed = false; sgStopped = true; await store.load('s-assistant'); assert.equal(sg(), null, 'a stopped request after a reload: nothing');
    sgStopped = false; sgAskedAt = null; await store.load('s-assistant');
  }
  // Cancel while the ask POST is still in flight: the stop goes to the Host as soon as the request exists.
  {
    sgAskedAt = null; await store.load('s-assistant');
    let releaseAsk; const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (JSON.parse(init?.body ?? '{}').action === 'suggest') await new Promise((r) => { releaseAsk = r; });
      return realFetch(url, init);
    };
    const asking = store.askSuggest('s-assistant'); await tick();
    assert.equal(sg().state, 'asking');
    assert.equal(await store.stopSuggest('s-assistant'), true, 'a cancel while asking is accepted');
    const pd2 = posts.length;
    releaseAsk(); globalThis.fetch = realFetch;
    assert.equal(await asking, true);
    assert.deepEqual(posts.slice(pd2).map((p) => p.action), ['suggest', 'suggestStop'], 'the stop follows the ask');
    assert.equal(sg().state, 'stopped', 'the request is stopped');
    sgAskedAt = null; sgStopped = false; await store.load('s-assistant');
  }
  // A refused request: error with the reason.
  sgFail = 'the assistant chat is not available'; await store.askSuggest('s-assistant'); sgFail = null;
  assert.deepEqual({ ...sg() }, { state: 'error', error: 'the assistant chat is not available' });
  // stop() ends an open request (switched on again, the dialog does not wait).
  await store.askSuggest('s-assistant'); assert.equal(sg().state, 'waiting'); store.stop(); assert.equal(sg(), null, 'stop ends it'); sgAskedAt = null;
  suggestCards = undefined; await store.load('s-assistant'); assert.equal(store.of('s-assistant').suggest, null);
}
// Collapse: the chat gives its room back.
tree = panel(); find(tree, (n) => n.t === 'button' && n.p['aria-expanded'] === true && n.p.className === 'cp-td-head')[0].p.onClick();
tree = panel(); assert.equal(find(tree, (n) => n.p?.className === 'cp-st-body').length, 0, 'a closed stack: only the header, the Onay card and the tabs');
assert.equal(find(tree, (n) => n.p?.role === 'tablist' && n.p.className === 'cp-st-tabs').length, 1, 'the tabs stay in a closed stack');
assert.equal(find(tree, (n) => n.p?.role === 'tabpanel').length, 0, 'no tab content in a closed stack');
assert.ok(tabsOf(tree).every((b) => b.p['aria-controls'] === undefined), 'a closed stack\'s tabs control no missing tab body');
assert.equal(find(tree, (n) => n.p?.['data-open'] === 'false' && n.p.role === undefined && n.p.id === undefined).length, 1);

// Typing: dsh draws the dock seat again at each key; the seat draws nothing and the panel is not drawn.
const r1 = renders; for (let i = 0; i < 20; i++) seatOut('s-assistant');
assert.equal(renders, r1, 'the panel is not drawn while you type');
assert.equal(seatOut('s-assistant').t, 'span'); assert.equal(seatOut('s-assistant').p.hidden, true);

// Switched off: the seat and the overlay entries go. An open summary request ends (on again, the card does not wait), and
// the answer to a request that was sent while it went off sets no timer and no state.
const settings = [...live.values()].find(([o]) => o.name === 'settings.section')[0];
for (const on of [false, true, false]) {
  if (autoQueue !== on) await settings.inject().setFeature('assistantAutoQueue', on);
  assert.equal(autoQueue, on);
  assert.equal(settings.inject().hooks.composerPlusToggles.getSnapshot().assistantAutoQueue, on);
}
// Exercise the real status menu and the per-session shell used by both RCs.
// Native events are simulated only in this fake DOM. No command text alone grants a handover.
{
  const sid = 's-assistant';
  const item = { id: 'aaaabbbb', owner: 'user', created: 42, text: 'For you: Critical: Count demo files',
    projectId: 'w-web', scopeToken: 'a'.repeat(64) };
  const displayed = 'todos.handoverMessage [w-web] ' + item.text;
  const { projectScope, seats, queue, status } = panelProps.handover;
  const initial = posts.length;
  const previousFetch = globalThis.fetch;
  let failure;
  globalThis.fetch = async (url, init) => {
    if (init?.body && JSON.parse(init.body).action === 'handover') {
      assert.equal(url, '/api/composer-plus.assistant-todos');
      assert.equal(init.headers['content-type'], 'application/json');
      posts.push(JSON.parse(init.body));
      if (failure) return Response.json({ error: failure }, { status: 409 });
      return Response.json({ sessionId: 'child' });
    }
    return previousFetch(url, init);
  };
  const events = new Map(), listeners = new Set();
  const send = { className: 'demo_primary', contains: node => node === send };
  const seat = {
    querySelectorAll: () => [send],
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: (name, fn) => { if (events.get(name) === fn) events.delete(name); },
  };
  const input = { isConnected: true, contains: node => node === input, getClientRects: () => [{}],
    closest: selector => selector === '[data-composer-seat]' ? seat : body };
  body.getAttribute = () => sid;
  const ordinary = () => { composer.submits++; };
  shell.submit = ordinary;
  shell.state = { subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
  shell.editor = { getRootElement: () => input };
  shell.actions.setDraft = value => { composer.draft = value; composer.rev++; };
  const originalClick = document.addEventListener;
  let capture;
  document.addEventListener = (name, fn) => { if (name === 'click') capture = fn; };
  const give = (trusted = true) => {
    const menu = () => find(panel(), n => n.t === 'Menu' && n.p.anchor?.p?.['data-more'] === item.id)[0];
    menu().p.anchor.p.onClick();
    const m = menu();
    const button = { textContent: 'todos.handoverShort', matches: () => true };
    capture({ isTrusted: trusted, eventPhase: 3, type: 'click', target: { closest: () => button } });
    m.p.onSelect('handover');
    input.innerText = composer.draft;
  };
  const submit = (source, trusted = true, phase = 2) => {
    const type = source === 'enter' ? 'keydown' : 'click';
    events.get(type)?.({ isTrusted: trusted, eventPhase: phase, type, key: 'Enter', target: source === 'enter' ? input : send });
    shell.submit('queue', source);
  };
  const reset = () => { composer.draft = ''; composer.attachmentIds = []; composer.occurrences = []; };
  const clean = () => { assert.equal(shell.submit, ordinary); assert.equal(listeners.size, 0); assert.equal(events.size, 0); };
  const load = async (row = item) => { items = [row]; await store.load(sid); };
  projectScope.set(item.projectId);
  seats.set(sid, body);
  await load();
  rt.clear();
  tabBtn(panel(), 'senden').p.onClick();
  reset(); give(); clean(); assert.equal(composer.draft, displayed, 'queue off keeps draft');
  await queue.setOn(true);
  reset(); give(false); clean();
  reset(); composer.draft = 'existing'; give(); clean(); assert.equal(composer.draft, 'existing\n' + displayed);
  reset(); composer.attachmentIds = ['file']; give(); clean();
  await load({ ...item, scopeToken: undefined });
  reset(); give(); clean(); assert.equal(composer.draft, displayed);
  await load();
  for (const invalidate of [
    () => submit('enter', false), () => submit('click', false), () => submit('enter', true, 0),
    () => shell.submit('queue'),
    () => { input.innerText = 'other'; submit('enter'); },
    () => { composer.rev++; submit('enter'); }, // edit and undo
    () => { composer.draft += '!'; for (const fn of listeners) fn(); },
    () => { composer.attachmentIds = ['new']; for (const fn of listeners) fn(); },
    () => { projectScope.set('w-cli'); projectScope.set(item.projectId); },
    () => { seats.clear(sid, body); seats.set(sid, body); },
    () => { status.set('elsewhere'); status.set(sid); },
    async () => { await queue.setOn(false); await queue.setOn(true); },
    async () => { await load({ ...item, scopeToken: 'b'.repeat(64) }); await load(); },
    async () => { await load({ ...item, created: 43 }); await load(); },
    () => { const now = Date.now; try { Date.now = () => now() + 121000; submit('click'); } finally { Date.now = now; } },
    () => { for (const off of layoutCleanups.splice(0)) off(); },
  ]) {
    reset(); give();
    assert.notEqual(shell.submit, ordinary, String(invalidate));
    await invalidate(); clean();
  }
  assert.equal(posts.length, initial);
  const normalCount = composer.submits;
  for (const source of ['enter', 'click']) {
    reset(); give();
    assert.equal(composer.draft, displayed);
    const repeat = shell.submit;
    failure = source === 'click' ? 'Unavailable or already attempted' : null;
    submit(source);
    repeat.call(shell, 'queue', source);
    await tick(); clean();
    assert.equal(composer.draft, '');
    assert.equal(composer.submits, normalCount, 'never sends the command to Damon, including after errors');
    const { owner, ...compare } = item;
    assert.deepEqual(posts.at(-1), { ...compare, sessionId: sid, action: 'handover' });
    if (failure) assert.deepEqual(notices.at(-1), [sid, 'error', failure]);
  }
  assert.equal(posts.length, initial + 2);
  document.addEventListener = originalClick;
  globalThis.fetch = previousFetch;
  await queue.setOn(false);
  projectScope.set('');
}
await store.askSummary('s-assistant'); assert.equal(store.of('s-assistant').ask.state, 'waiting');
await settings.inject().setFeature('assistantTodos', false); await tick();
assert.equal(entry('conversation.input.dock', 'assistant-todos'), undefined); assert.equal(entry('shell.overlay', 'assistant-status'), undefined);
assert.equal(store.of('s-assistant').ask, null, 'off ends the open summary request'); askedAt = null;
{
  let release; askGate = new Promise((r) => { release = r; });
  const pending = store.askSummary('s-assistant'); await tick();
  store.stop(); release(); askGate = null;
  assert.equal(await pending, false, 'an answer after stop does nothing'); assert.equal(store.of('s-assistant').ask, null); askedAt = null;
}
await settings.inject().setFeature('assistantTodos', true); await tick();
assert.ok(entry('shell.overlay', 'assistant-status'), 'on again');
// 2026-12-22: Senden, Kararlar and notes show critical items only; one decision center in the Notlar tab; a selected
// project shows its own conversations in the panel.
{
  const savedItems = items; const savedTasks = tasks; const savedProjects = projects;
  items = [
    { id: 'c1', critical: true, text: 'Senden: Kritik adım', owner: 'user', created: NOW },
    { id: 'c2', text: 'Senden: Rutin adım', owner: 'user', created: NOW },
    { id: 'c3', text: 'Kritik: önemli not', owner: 'user', created: NOW },
    { id: 'c4', text: 'Rutin not', owner: 'user', created: NOW },
    { id: 'c5', critical: true, text: 'Karar ver: kritik seçim', owner: 'user', created: NOW, options: ['A (Önerilen)', 'B'] },
    { id: 'c6', text: 'Karar ver: rutin seçim', owner: 'user', created: NOW, options: ['A (Önerilen)', 'B'] },
  ];
  tasks = [];
  projects = [{ id: 'w-web', title: 'acme-web', count: 2, updated: NOW, chats: [{ id: 's-web', title: 'Login page', updated: NOW - 1000 }, { id: 's-web2', title: 'Billing', updated: NOW - 2000 }] }];
  await panelProps.store.load('s-assistant'); rt.clear();
  let tr = showTab('senden');
  assert.deepEqual(cardsOf(tr, 'senden').map((n) => n.p['data-key']), ['c1'], 'Senden holds only the critical item');
  assert.equal(tabCount(tabBtn(tr, 'senden')), '1');
  tr = showTab('notes');
  const b = find(tr, (n) => n.t === 'button' && /-decide$/.test(n.p.id ?? ''))[0];
  assert.equal(b.p['aria-label'], 'decide.title: 2', 'the Kararlar button counts critical decisions and critical notes');
  assert.equal(text(find(b, (n) => n.p?.['data-decide-count'] !== undefined)[0]), '2');
  assert.equal(find(tr, (n) => n.t === 'button' && n.p.id === 'cp-td-s-assistant-notes').length, 0, 'no second decision center');
  b.p.onClick(); tr = panel();
  const dlg = find(tr, (n) => n.portal?.t?.name === 'DecisionDialog')[0].portal;
  assert.deepEqual(dlg.p.notes.map((i) => i.id).sort(), ['c3', 'c5'], 'only critical notes and decisions reach the dialog');
  dlg.p.onClose();
  // A project filter shows that project's conversations in the panel and a link to the searchable drawer.
  tr = panel();
  const filter = find(tr, (n) => n.t === 'button' && n.p.id?.endsWith('-project-filter'))[0];
  filter.p.onClick(); tr = panel();
  find(tr, (n) => n.t === 'button' && n.p['data-cp-status-project'] === 'w-web')[0].p.onClick(); tr = panel();
  const panelSec = find(tr, (n) => n.p?.['data-project-panel'] === 'w-web')[0];
  assert.ok(panelSec, 'the project panel shows for the selected project');
  assert.deepEqual(find(panelSec, (n) => n.t === 'button' && n.p['data-project-session'] !== undefined).map((n) => n.p['data-project-session']), ['s-web', 's-web2']);
  assert.equal(find(panelSec, (n) => n.t === 'button' && n.p['data-composer-plus-project-search'] === 'w-web').length, 1);
  // Clear the filter.
  const filter2 = find(tr, (n) => n.t === 'button' && n.p.id?.endsWith('-project-filter'))[0];
  filter2.p.onClick(); tr = panel();
  find(tr, (n) => n.t === 'button' && n.p['data-cp-status-project'] === '')[0].p.onClick(); tr = panel();
  assert.equal(find(tr, (n) => n.p?.['data-project-panel'] !== undefined).length, 0, 'All projects: no project panel');
  items = savedItems; tasks = savedTasks; projects = savedProjects;
  await panelProps.store.load('s-assistant'); rt.clear(); tr = panel();
  assert.equal(tabPanel(tr).p['data-tab'], 'notes', 'restored on the picked tab');
}
store.stop(); for (const off of cleanups) off();
// Search in this project: no message icon beside a project; the project context menu carries the search item.
const clientSrc = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
assert.doesNotMatch(clientSrc, /data-composer-plus-project-action/, 'the sidebar project message icon is removed');
assert.match(clientSrc, /projectSearchRequest\.open\(/);
const menus = [];
const plugin2 = mod.factory((n) => (n === 'react' ? rt.React : n === 'react-dom' ? { createPortal: (el, host, key) => ({ portal: el, host, key }) }
  : n === '@deepseek-ai/dsh-client-ui-primitives' ? prims : {}));
plugin2.apply({ effect: () => {}, configForms: { get: () => ({}) }, sessions: { scope: () => undefined },
  get: () => undefined,
  locale: { register: () => () => {}, bind: (ns) => (k) => `${ns}:${k}`, resolveText: (x) => x, getSnapshot: () => ({ active: 'en' }) },
  inject: (names, run) => { if (names.includes('contextMenus')) run({ contextMenus: { register: (entry) => { menus.push(entry); return () => {}; } }, effect: (f) => f() }); return { dispose() {} }; },
  slots: { inject: (_n, f) => { const off = f(); return () => off(); }, register: () => () => {} } });
await tick();
const projectSearchMenu = menus.find((m) => m.id === 'composer-plus.project-search');
assert.ok(projectSearchMenu, 'the assistantTodos feature registers the project search menu item');
assert.equal(projectSearchMenu.target, 'workspace');
const actions = projectSearchMenu.resolve({ workspaceId: 'w-web' });
assert.equal(actions[0].id, 'project-search');
assert.equal(actions[0].label, 'dsh-composer-plus:status.projectSearchMenu');
assert.equal(typeof actions[0].run, 'function');
assert.deepEqual(projectSearchMenu.resolve({ workspaceId: '' }), []);
console.log('assistant-todos-client: ok');
