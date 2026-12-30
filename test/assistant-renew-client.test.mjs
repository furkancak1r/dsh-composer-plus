// New Damon chat, client half (real client.js, fake React): the store asks the Host once per click (a second confirm,
// Enter or a double click while one runs does nothing; the dialog cannot close then), keeps the Host's reason, asks for a
// restart when the route is missing, and gives the new chat's id to `done`. The dialog shows only for its own chat.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map(); globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { visibilityState: 'visible', hasFocus: () => true, addEventListener() {}, removeEventListener() {} };
const ANCHOR = 'const RENEW_ROUTE = ';
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__rn = () => ({ createRenew, RenewDialog });\n    ${ANCHOR}`));
const React = { createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }), Fragment: 'F', useState: (v) => [v, () => {}], useRef: (v) => ({ current: v }), useEffect() {}, useSyncExternalStore: (s, g) => g() };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ on: true }) });
mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Modal: 'Modal', Button: 'Button' } : {}));
const { createRenew, RenewDialog } = globalThis.__rn();
const reply = (status, body) => ({ status, ok: status < 400, json: async () => body });
const t = (key, vars) => (vars?.error === undefined ? key : `${key}: ${vars.error}`);
const find = (node, test, out = []) => { if (node && typeof node === 'object') { if (test(node)) out.push(node); for (const c of node.c ?? []) [c].flat().forEach((x) => find(x, test, out)); for (const v of Object.values(node.p ?? {})) if (v && typeof v === 'object' && 't' in v) find(v, test, out); } return out; };

// One request per click; the dialog stays while it runs; the new id goes to `done`.
let go; const posted = []; const done = [];
const renew = createRenew((id, old) => done.push([id, old]), (body) => { posted.push(body); return new Promise((r) => { go = r; }); });
assert.equal(await renew.confirm(), false, 'nothing asked: no request');
renew.ask('s-damon');
assert.equal(RenewDialog({ renew, sessionId: 's-other', t }), null, 'another chat\'s panel shows no dialog');
let dialog = RenewDialog({ renew, sessionId: 's-damon', t });
assert.equal(dialog.t, 'Modal'); assert.equal(dialog.p.title, 'renew.title'); assert.equal(dialog.p.description, 'renew.description');
const first = renew.confirm();
assert.equal(await renew.confirm(), false, 'a second confirm while one runs');
renew.close(); renew.ask('s-x');
assert.equal(renew.getSnapshot().sessionId, 's-damon', 'no close and no other chat while it runs');
dialog = RenewDialog({ renew, sessionId: 's-damon', t });
const buttons = find(dialog, (n) => n.t === 'Button');
assert.equal(buttons.length, 2); assert.ok(buttons.every((b) => b.p.disabled === true), 'both buttons are disabled while it runs');
assert.equal(find(dialog, (n) => n.p?.role === 'status').length, 1, 'the pending line');
go(reply(200, { sessionId: 's-new', schedules: [] }));
assert.equal(await first, true);
assert.deepEqual(posted, [{ sessionId: 's-damon' }], 'one request');
assert.deepEqual(done, [['s-new', 's-damon']], 'the new chat, and the chat whose work moved (its approvals are read again)');
assert.equal(renew.getSnapshot().sessionId, null, 'the dialog closes');

// The Host's reason stays in the dialog; a missing route asks for a restart; a new try clears the reason.
const answers = [reply(409, { error: 'Damon is working.' }), reply(404, {}), reply(200, { error: 'no id' })];
const failing = createRenew((id) => done.push(id), async () => answers.shift());
failing.ask('s-damon');
assert.equal(await failing.confirm(), false);
assert.equal(failing.getSnapshot().error, 'Damon is working.');
assert.equal(find(RenewDialog({ renew: failing, sessionId: 's-damon', t }), (n) => n.p?.role === 'alert').length, 1, 'the reason shows');
assert.equal(await failing.confirm(), false); assert.match(failing.getSnapshot().error, /restart dsh/);
assert.equal(await failing.confirm(), false); assert.equal(failing.getSnapshot().error, 'no id', 'an answer without a chat id is no success');
assert.equal(done.length, 1);
failing.close(); assert.equal(failing.getSnapshot().sessionId, null);
console.log('assistant renew client checks passed');
