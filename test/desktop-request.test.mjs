// The desktop-only routes: which caller gets in on dsh 0.2.2 (one browser Peer) and on dsh 0.2.3 and
// later (a Peer for each sign-in; the desktop shell sends only its own cookie). The fake Connection
// answers as dsh does: providers in order, the first valid cookie wins, each Peer is an owner.
import assert from 'node:assert/strict';
import { desktopRequest, installDesktopRequest } from '../src/desktop-request.mjs';

const secret = 'S'.repeat(43), other = 'x'.repeat(43), name = 'dsh-auth-' + 'a'.repeat(43);
const DESKTOP = 'dsh-desktop-session=' + secret;
const BROWSER = name + '=v1.body.signature', API = name + '=v2.body.signature';
const REMOTE = 'dsh-remote-' + 'a'.repeat(43) + '=v3.body.signature';
const owner = (id) => ({ id, principal: { kind: 'owner' } });
const pairs = (request) => (request.headers.get('cookie') ?? '').split(';').map((c) => c.trim());
const providers = [
  (r) => { const own = pairs(r).filter((c) => c.startsWith('dsh-desktop-session=')); return own.length === 1 && own[0] === DESKTOP && owner('desktop'); },
  // Token reads the first cookie of its name only.
  (r) => { const own = pairs(r).find((c) => c.startsWith(name + '=')); return own === BROWSER ? owner('browser') : own === API && owner('api'); },
  (r) => pairs(r).includes(REMOTE) && owner('phone'),
];
const effects = [];
// dsh 0.2.3 to 0.3 name the service with a dot. dsh 0.4 names it with a colon and takes the old name too, for now.
let names = ['connection.authentication'];
const modern = (list = providers) => {
  const connection = { browserPeer: owner('in-process'),
    admit(r) { for (const p of list) { const peer = p(r); if (peer) return { peer }; } return { rejection: 401 }; } };
  const ctx = { get: () => undefined,
    // Cordis checks the caller's inject list, also inside `admit`.
    connection: { ...connection, admit() { throw new Error('cannot get property "connection.authentication" without inject'); } },
    inject([first, authentication, ...rest], fn) {
      assert.deepEqual([first, rest], ['connection', []]);
      if (names.includes(authentication)) fn({ connection, effect: (start) => effects.push(start()) }); // else Cordis waits
    } };
  installDesktopRequest(ctx);
  return ctx;
};
const host = '127.0.0.1:52497', own = 'http://' + host;
const page = { host, origin: own, 'sec-fetch-site': 'same-origin' };
const get = (headers) => new Request('http://dsh.internal/api/x', { headers });
const post = (headers) => new Request('http://dsh.internal/api/x', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', ...headers } });
const both = (ctx, headers, want, why) => {
  assert.equal(desktopRequest(ctx, get(headers)), want, 'GET: ' + why);
  assert.equal(desktopRequest(ctx, post(headers)), want, 'POST: ' + why);
};

// The report: the desktop window got "Desktop authentication required" on each of these switches.
both(modern(), { host, cookie: DESKTOP }, true, 'the desktop window');
both(modern([...providers].reverse()), { host, cookie: DESKTOP }, true, 'provider order does not matter');
both(modern(), { ...page, cookie: DESKTOP }, true, 'a shell that keeps the page headers');
both(modern(), { ...page, cookie: 'theme=dark; ' + BROWSER }, true, 'a browser that signed in');
both(modern(), { ...page, cookie: 'dsh-auth-' + 'b'.repeat(43) + '=v1.old.port; ' + BROWSER }, true, 'a sign-in at another port next to it');
assert.equal(desktopRequest(modern(), get({ host, 'sec-fetch-site': 'same-origin', cookie: BROWSER })), true, 'a browser GET has no origin');

// Not this Mac's window or browser.
for (const [why, cookie] of [['an API client', API], ['a paired phone', REMOTE], ['no cookie', ''], ['a false desktop cookie', 'dsh-desktop-session=' + other]]) {
  both(modern(), { host, cookie }, false, why);
  both(modern(), { ...page, cookie }, false, why + ' with page headers');
}
both(modern(), { host, cookie: BROWSER }, false, 'a browser cookie without the browser headers (the Tether gateway)');
// A false cookie of an allowed kind does not carry a valid cookie of another kind.
for (const valid of [API, REMOTE]) for (const fake of ['dsh-desktop-session=' + other, 'dsh-auth-' + 'a'.repeat(43) + '=v1.false.x']) {
  both(modern(), { ...page, cookie: valid + '; ' + fake }, false, 'false cookie after a valid one');
  both(modern(), { ...page, cookie: fake + '; ' + valid }, false, 'false cookie before a valid one');
}
both(modern(), { host, cookie: DESKTOP + '; dsh-desktop-session=' + other }, false, 'two desktop cookies');

for (const cookie of [DESKTOP, BROWSER]) {
  both(modern(), { ...page, cookie, 'x-composer-plus-via': 'computer' }, false, 'another computer');
  both(modern(), { ...page, cookie, 'sec-fetch-site': 'cross-site' }, false, 'another site');
  both(modern(), { ...page, cookie, 'sec-fetch-site': 'same-site' }, false, 'another port');
  both(modern(), { ...page, cookie, origin: 'https://other.invalid' }, false, 'another origin');
  both(modern(), { cookie }, false, 'no host');
  assert.equal(desktopRequest(modern(), post({ ...page, cookie, 'content-type': 'text/plain' })), false, 'a form post');
}
assert.equal(desktopRequest(modern(), post({ host, 'sec-fetch-site': 'same-origin', cookie: BROWSER })), false, 'a browser POST without its origin');
assert.equal(desktopRequest(modern([() => ({ id: 'guest', principal: { kind: 'guest' } })]), get({ host, cookie: DESKTOP })), false, 'not the owner');
assert.equal(desktopRequest(modern([() => { throw new Error('store unavailable'); }]), get({ host, cookie: DESKTOP })), false, 'an error is a no');

// HTTPS: the origin has the protocol of dsh's own listener.
const tls = Object.assign(modern(), { get: (service) => service === 'webServer' ? { protocol: 'https:' } : undefined });
both(tls, { ...page, origin: 'https://' + host, cookie: BROWSER }, true, 'HTTPS');
both(tls, { ...page, cookie: BROWSER }, false, 'an HTTP page on an HTTPS dsh');

// dsh 0.2.2 and earlier.
const peer = {};
for (const key of ['browserPeer', 'operator']) {
  const old = { connection: { [key]: peer, admit: (r) => ({ peer: r.headers.has('x-api') ? {} : peer }) } };
  both(old, page, true, key);
  both(old, { ...page, 'x-api': '1' }, false, key + ': an API client');
  both(old, { host }, false, key + ': no browser headers');
}
both({ connection: { admit: () => ({}) } }, page, false, 'no Peer at all');
// dsh 0.2.2 never starts the scope: the service does not exist there. A test context has no inject.
const waiting = { connection: { browserPeer: peer, admit: () => ({ peer }) }, inject() {} };
installDesktopRequest(waiting);
both(waiting, page, true, 'dsh 0.2.2 with the waiting scope');
installDesktopRequest({});

// When dsh stops the sign-in service, the answer is no until it is back.
const stopped = modern();
both(stopped, { host, cookie: DESKTOP }, true, 'before the stop');
effects.at(-1)();
both(stopped, { host, cookie: DESKTOP }, false, 'after the stop');
for (names of [['connection.authentication', 'connection:authentication'], ['connection:authentication']]) {
  const from = effects.length; const ctx = modern();
  assert.equal(effects.length - from, names.length, 'one scope for each name that this dsh has');
  both(ctx, { host, cookie: DESKTOP }, true, 'dsh 0.4: ' + names.join());
  for (const stop of effects.slice(from)) stop();
  both(ctx, { host, cookie: DESKTOP }, false, 'dsh 0.4 after the stop: ' + names.join());
}
console.log('desktop-request checks passed');
