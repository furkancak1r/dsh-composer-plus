// The real plugin and Settings with an in-memory Host. No OS services or real login changes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tick = () => new Promise((resolve) => setImmediate(resolve));
const memory = new Map([['dsh-composer-plus.features', JSON.stringify({ durableJobs: true, loginRunner: true })]]);
globalThis.localStorage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
const visibility = new Set();
const removedListeners = [];
globalThis.document = {
  visibilityState: 'visible', querySelector: () => null,
  addEventListener(name, fn) { if (name === 'visibilitychange') visibility.add(fn); },
  removeEventListener(name, fn) { removedListeners.push(name); if (name === 'visibilitychange') visibility.delete(fn); },
};
const base = '/api/composer-plus.';
const calls = [];
let login = { supported: false, on: false, reason: 'macos-only', profile: 'web' };
let enabled = false;
let cleanup = null;
let delay;
const row = (workspaceId, state = 'queued', reason = state) => ({
  id: workspaceId + '-' + state, workspaceId, sessionId: null, kind: 'plan', state, attempts: 1,
  nextRun: 20000, createdAt: 1000, reason, lastError: '', text: workspaceId + ' notice',
  budget: { maxAttempts: 3, maxElapsedMs: 60000, maxTokens: null }, tokensReserved: 0, approvalState: 'none',
  history: [{ at: 1000, state, attempt: 1, reason, error: '' }],
});
const page = (jobs, more = false) => Response.json({ jobs, more });
globalThis.fetch = async (url, init) => {
  const path = String(url).split('?')[0].slice(base.length);
  if (!['durable-jobs', 'login-runner', 'jobs', 'merged-worktree-cleanup'].includes(path)) return Response.json({});
  if (path === 'merged-worktree-cleanup' && cleanup === null) return Response.json({});
  const body = init?.body && JSON.parse(init.body);
  calls.push({ path, body, url, init });
  if (delay?.path === path) return delay.promise;
  if (path === 'login-runner') return Response.json(login);
  if (path === 'merged-worktree-cleanup') return Response.json(cleanup);
  if (path === 'durable-jobs') {
    if (body) enabled = body.on;
    return Response.json({ on: enabled });
  }
  const q = new URL(url, 'http://fixture').searchParams;
  if (body) {
    const status = { pause: 'waiting', resume: 'queued', cancel: 'cancelled' }[body.action];
    return page([{ ...row(body.workspaceId, status, status === 'waiting' ? 'paused' : status), id: body.id }]);
  }
  const id = q.get('workspaceId');
  if (q.get('offset') === '50') return page([row(id, 'done')]);
  return page([row(id), row(id, 'blocked', 'unknown effect'), { ...row(id, 'waiting', 'approval'), approvalState: 'pending' },
    row(id, 'done'), row('outside')], true);
};
const hold = (path) => { delay = { path, ...Promise.withResolvers() }; return delay; };
const jobCalls = () => calls.filter((c) => c.path === 'jobs');
const writes = () => jobCalls().filter((c) => c.body);
let mod;
globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
eval(readFileSync(new URL('../client.js', import.meta.url), 'utf8'));
const React = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Fragment: 'F', useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
  useRef: (current) => ({ current }), useEffect() {}, useLayoutEffect() {},
  useMemo: (fn) => fn(), useCallback: (fn) => fn, useSyncExternalStore: (_, get) => get(),
};
const plugin = mod.factory((name) => name === 'react' ? React : { Switch: 'Switch' });
const slots = new Set();
let tab;
plugin.apply({
  effect: (fn) => fn(), configForms: { get: () => ({}) },
  locale: { register: () => () => {}, bind: () => (key) => key, resolveText: (x) => x },
  inject(names, setup) {
    const cleanup = [];
    if (names.includes('sidebarRightTabs')) setup({
      effect(fn) { cleanup.push(fn()); },
      sidebarRightTabs: { register(spec) {
        if (spec.kind !== 'composer-plus-activity') return () => {};
        tab = spec;
        return () => { tab = undefined; };
      } },
    });
    return { dispose() { for (const off of cleanup) off?.(); } };
  },
  slots: { inject: (_, fn) => fn(), register(spec, render) {
    const slot = { spec, render };
    slots.add(slot);
    return () => slots.delete(slot);
  } },
});
const slot = (name) => [...slots].find(({ spec }) => spec.name === name && (name !== 'sidebar.right.pane.tab' || spec.key === 'dsh-composer-plus/activity'));
const find = (root, test) => {
  if (Array.isArray(root)) return root.flatMap((n) => find(n, test));
  if (!root?.props) return [];
  return [...(test(root) ? [root] : []), ...find(root.children, test)];
};
const attr = (root, key) => find(root, (n) => Object.hasOwn(n.props, key));
const settings = slot('settings.section').spec.inject();
const toggles = settings.hooks.composerPlusToggles;
const t = (key) => key;
const renderSettings = () => slot('settings.section').render({
  ...settings, useComposerPlusToggles: (fn) => fn(toggles.getSnapshot()), t,
});
const sw = (id) => find(renderSettings(), (n) => n.type === 'Switch' && n.props.label === 'feature.' + id)[0].props;
const hint = (login) => {
  const node = find(renderSettings(), (n) => n.type?.name === 'JobSwitchHint' && !!n.props.login === login)[0];
  return node.type(node.props).children[0];
};
const toggle = (on) => settings.setFeature('durableJobs', on);
const setLogin = (on) => settings.setFeature('loginRunner', on);
assert.ok(tab, 'before the Host answers, the default installs the tab');
assert.equal(visibility.size, 0, 'start() with no mounted panel adds no listener');
assert.deepEqual(removedListeners, [], 'start() with no mounted panel removes no listener');
await tick();
assert.equal(tab, undefined, 'the Host answering on:false removes the tab');
assert.deepEqual(removedListeners, [], 'cleanup with no mounted panel does not call removeEventListener');
assert.deepEqual(calls.map((r) => r.path).sort(), ['durable-jobs', 'login-runner']);
assert.equal(sw('durableJobs').checked, false);
assert.equal(sw('loginRunner').disabled, true);
assert.equal(hint(true), 'loginRunner.unsupported');
await setLogin(true);
assert.equal(calls.length, 2, 'unsupported login never posts');
login = { supported: true, on: false, profile: 'desktop' };
await settings.loginRunner.refresh();
assert.equal(hint(true), 'loginRunner.next');
const confirmation = hold('login-runner');
const changing = setLogin(true);
assert.equal(sw('loginRunner').disabled, true);
assert.equal(sw('loginRunner').checked, false);
assert.equal(hint(true), 'loginRunner.confirm');
await setLogin(true);
await settings.loginRunner.refresh();
assert.equal(calls.length, 4);
assert.equal(calls.at(-1).init.headers['content-type'], 'application/json');
assert.deepEqual(calls.at(-1).body, { on: true });
confirmation.resolve(Response.json({ error: 'Login change cancelled' }, { status: 403 }));
delay = null;
await changing;
assert.equal(sw('loginRunner').checked, false);
assert.equal(hint(true), 'jobs.error');
login.on = true;
await setLogin(true);
assert.equal(sw('loginRunner').checked, true);
assert.equal(tab, undefined);
login.on = false;
await setLogin(false);

const enabling = hold('durable-jobs');
const installing = toggle(true);
await toggle(true);
assert.equal(tab, undefined);
assert.equal(calls.filter((r) => r.path === 'durable-jobs' && r.body).length, 1);
enabled = true;
enabling.resolve(Response.json({ on: true }));
delay = null;
await installing;
assert.equal(tab.guide[0].title(), 'jobs.activity');
const activity = slot('sidebar.right.pane.tab');
const { jobs } = activity.spec.inject();
const main = slot('main');
const props = main.spec.inject();
const workspaces = { items: [{ workspaceId: 'a', title: 'Demo' }, { workspaceId: 'b', title: 'Demo' }] };
const useWorkspaces = (fn) => fn(workspaces);
const view = () => activity.render({ jobs, useWorkspaces, t });
const board = () => find(main.render({ ...props, useWorkspaces, t }), (n) => n.type?.name === 'JobActivity')[0];
const element = { getClientRects: () => [{}] };
const project = (id) => attr(view(), 'data-jobs-project')[0].props.onChange({ target: { value: id } });
const mount = () => jobs.mount(element);
const pageClick = (name) => attr(view(), 'data-jobs-page').find((n) => n.props['data-jobs-page'] === name).props.onClick();
const cards = (tree) => attr(tree, 'data-job-id');
const actions = (card) => attr(card, 'data-job-action').map((b) => b.props['data-job-action']);
const click = (card, name) => attr(card, 'data-job-action').find((b) => b.props['data-job-action'] === name).props.onClick();
const liveView = () => { const root = view(); root.props.ref.current = element; return root; };
assert.equal(props.jobs, jobs);
assert.equal(mount(), undefined);
assert.equal(jobCalls().length, 0, 'All projects cannot issue an unscoped GET');
const initialListeners = visibility.size;
project('a');
assert.equal(props.board.getSnapshot().project, 'a');
mount();
await tick();
assert.equal(jobCalls()[0].url, base + 'jobs?workspaceId=a&offset=0&limit=50');
assert.equal(visibility.size, initialListeners + 1);
const boardSection = board();
const boardView = boardSection.type(boardSection.props);
assert.equal(boardView.props['data-jobs'], 'board');
assert.equal(cards(boardView).length, 4);
assert.equal(attr(boardView, 'data-job-history').length, 4);
assert.ok(!JSON.stringify(boardView).includes('outside notice'));
const [queued, blocked, approval, done] = cards(liveView());
assert.deepEqual(actions(queued), ['pause', 'cancel']);
assert.deepEqual(actions(blocked), ['cancel']);
assert.deepEqual(actions(approval), ['cancel']);
assert.deepEqual(actions(done), []);
await jobs.act(jobs.getSnapshot(), jobs.getSnapshot().jobs[2], 'resume');
assert.equal(writes().length, 0);
const pending = hold('jobs');
click(queued, 'pause');
click(queued, 'cancel');
assert.equal(writes().length, 1);
assert.deepEqual(writes()[0].body, { action: 'pause', workspaceId: 'a', id: 'a-queued' });
pending.resolve(page([row('a', 'waiting', 'paused')]));
delay = null;
await tick();
const paused = cards(liveView())[0];
assert.deepEqual(actions(paused), ['resume', 'cancel']);
click(paused, 'resume');
await tick();
assert.equal(writes().at(-1).body.action, 'resume');
click(cards(liveView())[0], 'cancel'); // no second confirmation dialog
await tick();
assert.equal(writes().at(-1).body.action, 'cancel');
assert.equal(cards(view())[0].props['data-job-state'], 'cancelled');
await pageClick('refresh');
await pageClick('more');
assert.equal(jobCalls().at(-1).url, base + 'jobs?workspaceId=a&offset=50&limit=50');
assert.equal(cards(view())[0].props['data-job-state'], 'done');
await pageClick('previous');
const stale = cards(liveView())[0];
const slow = hold('jobs');
const lateRead = pageClick('refresh');
const signal = jobCalls().at(-1).init.signal;
props.board.setProject('b');
assert.ok(signal.aborted);
assert.equal(cards(view()).length, 0);
delay = null;
mount();
await tick();
slow.resolve(page([row('a')]));
await lateRead;
click(stale, 'pause');
assert.equal(writes().length, 3);
assert.equal(cards(view())[0].props['data-job-id'], 'b-queued');
const post = hold('jobs');
click(cards(liveView())[0], 'pause');
project('a');
mount();
assert.equal(cards(view()).length, 0);
post.resolve(page([row('b', 'waiting', 'paused')]));
delay = null;
await tick();
assert.equal(cards(view())[0].props['data-job-id'], 'a-queued');
props.board.setProject('missing');
assert.equal(cards(view()).length, 0);
assert.equal(board(), undefined);
project('a');
mount();
await tick();
const offRead = hold('jobs');
const refresh = pageClick('refresh');
const last = jobCalls().at(-1);
await toggle(false);
assert.equal(tab, undefined);
assert.equal(slot('sidebar.right.pane.tab'), undefined);
assert.equal(board(), undefined);
assert.equal(view(), null);
assert.equal(visibility.size, initialListeners);
assert.ok(last.init.signal.aborted);
offRead.resolve(page([row('a')]));
await refresh;
assert.deepEqual(jobs.getSnapshot().jobs, []);
assert.equal(jobCalls().at(-1), last);

// Windows Host: the cleanup switch is disabled with a platform note; it never sends a change.
cleanup = { on: false, supported: false };
await settings.mergedWorktreeCleanup.refresh();
assert.equal(sw('mergedWorktreeCleanup').checked, false);
assert.equal(sw('mergedWorktreeCleanup').disabled, true, 'unsupported platform disables the cleanup switch');
const cleanupStatus = find(renderSettings(), (n) => n.type?.name === 'MobileStatus' && n.props.prefix === 'jobs')[0];
assert.equal(cleanupStatus.type(cleanupStatus.props).children[0], 'jobs.unsupported');
const cleanupPosts = calls.filter((c) => c.path === 'merged-worktree-cleanup' && c.body).length;
await settings.setFeature('mergedWorktreeCleanup', true);
assert.equal(calls.filter((c) => c.path === 'merged-worktree-cleanup' && c.body).length, cleanupPosts, 'no POST on Windows');
cleanup = { on: false, supported: true };
await settings.mergedWorktreeCleanup.refresh();
assert.equal(sw('mergedWorktreeCleanup').disabled, false, 'a supported Host enables the switch again');
await settings.setFeature('mergedWorktreeCleanup', true);
assert.deepEqual(calls.at(-1).body, { on: true });
await settings.setFeature('mergedWorktreeCleanup', false);
console.log('jobs-client: ok');
