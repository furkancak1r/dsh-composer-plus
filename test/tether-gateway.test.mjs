// Gateway tests: run with  npm test  (node --test). Uses a mock DSH host on loopback and a real TLS gateway.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createServer } from 'node:http'
import { request } from 'node:https'
import { connect } from 'node:tls'
import { mkdtempSync, writeFileSync, readFileSync, statSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { createGateway, acceptWs, wsConnect, inSubnet, isTailnet, allowed, normFp, macName, tailscaleInfo, RPC, STREAMS, PLUS, LOG_MAX, PUSH_LOG_MAX } from '../tether/gateway/server.mjs'

const sleep = ms => new Promise(r => setTimeout(r, ms))
async function waitFor(fn, ms = 3000) {
  const end = Date.now() + ms
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('timed out'); await sleep(10) }
}

// ---- Mock DSH host: cookie login, unary RPC, remote.mux with $events and an echo stream ----
async function mockDsh() {
  const m = { results: [], rpcs: [], plus: [], muxes: new Set(), events: null }
  const authed = req => (req.headers.cookie ?? '').includes('dsh-auth-test=1')
  const http = createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/?token=x') { res.writeHead(303, { location: '/', 'set-cookie': 'dsh-auth-test=1; HttpOnly' }); return res.end() }
    if (!authed(req)) { res.writeHead(401); return res.end() }
    let b = ''
    req.on('data', d => b += d).on('end', () => {
      if (req.url.startsWith('/api/composer-plus.')) {
        m.plus.push({ method: req.method, url: req.url, body: b, type: req.headers['content-type'] ?? null })
        // A slow route (`m.hang` = its name): no answer yet; `m.hung` resolves when the gateway closes this request, and
        // `m.hungRes` answers it later.
        if (m.hang && req.url.startsWith('/api/composer-plus.' + m.hang)) { m.hungRes = res; m.hung = new Promise((r) => res.on('close', r)); return }
        // `m.imageHold` (an array): each reply-image request waits there until the test answers it.
        if (m.imageHold && req.url.startsWith('/api/composer-plus.reply-image?')) return m.imageHold.push(res)
        if (m.image && req.url.startsWith('/api/composer-plus.reply-image?')) { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(m.image) }
        if (m.diff && req.url.startsWith('/api/composer-plus.diff?')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(m.diff) }
        const known = req.url.startsWith('/api/composer-plus.later') ? { ideas: [] } : req.url.startsWith('/api/composer-plus.grants') && m.grants ? m.grants : undefined
        res.writeHead(known ? 200 : 404, { 'content-type': 'application/json' })
        return res.end(JSON.stringify(known ?? { error: 'not found' }))
      }
      const body = JSON.parse(b)
      if (body.method === '$events/result') m.results.push(body.payload.args); else m.rpcs.push(body.method)
      // `m.unknown` (a set): endpoints that this dsh does not have. dsh answers 404 with plain text.
      if (m.unknown?.has(req.url.slice(5))) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found') }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ type: 'server-response', rpcId: body.rpcId, result: { ok: true, value: { echo: body.method, ...(body.payload.args?.limit === undefined ? {} : { args: body.payload.args, url: req.url }) } } }))
    })
  })
  http.on('upgrade', (req, sock, head) => {
    if (!authed(req)) return sock.end('HTTP/1.1 401 Unauthorized\r\n\r\n')
    if (m.refuseMux) return sock.end('HTTP/1.1 503 Service Unavailable\r\n\r\n')
    const ws = acceptWs(req, sock, head)
    m.muxes.add(ws); ws.onClose = () => m.muxes.delete(ws)
    ws.onText = t => {
      const f = JSON.parse(t)
      if (f.type === 'open' && f.endpoint === '$events') {
        m.events = { ws, streamId: f.streamId }
        ws.send(JSON.stringify({ type: 'item', streamId: f.streamId, value: { type: 'ready', clientId: 'up-1', host: { home: '/Users/secret' } } }))
      } else if (f.type === 'open') ws.send(JSON.stringify({ type: 'item', streamId: f.streamId, value: { echo: f.endpoint } }))
    }
  })
  await new Promise(r => http.listen(0, '127.0.0.1', r))
  m.url = 'http://127.0.0.1:' + http.address().port + '/?token=x'
  m.push = value => m.events.ws.send(JSON.stringify({ type: 'item', streamId: m.events.streamId, value }))
  m.close = () => { for (const w of m.muxes) w.socket.destroy(); http.close() }
  return m
}

// The test gateway listens on 127.0.0.1, where its clients connect. Without `bind` it listens on [::]:0, and macOS can then
// give it a port that another server (the mock dsh, any local app) already holds on 127.0.0.1: the more specific socket wins,
// so a TLS client gets a plain HTTP answer (ERR_SSL_WRONG_VERSION_NUMBER). A network change test sets its own `bind`.
const loopback = netInfo => () => { const n = netInfo(); return n && { bind: '127.0.0.1', ...n } }
async function setup(extra = {}) {
  const dsh = await mockDsh()
  const dir = extra.dir ?? mkdtempSync(join(tmpdir(), 'dshm-'))
  const gw = createGateway({ dir, upstreamUrl: () => dsh.url, port: 0, qr: false, bonjour: false, notify: false, tailscale: { installed: false, online: false, ip: null, name: null }, ...extra, netInfo: loopback(extra.netInfo ?? (() => ({ address: '127.0.0.1', netmask: '255.0.0.0' }))) })
  await gw.start()
  return { gw, dsh, dir, done: async () => { await gw.close(); dsh.close() } }
}

// HTTPS client that, like the iOS app, accepts the self-signed cert only if its SHA-256 matches the pinned fingerprint.
function call(gw, method, path, body, headers = {}, pin = gw.fingerprint, signal) {
  return new Promise((ok, bad) => {
    const req = request({ host: '127.0.0.1', port: gw.port, method, path, rejectUnauthorized: false, agent: false, signal, headers: { 'content-type': 'application/json', ...headers } }, res => {
      let b = ''
      res.on('data', d => b += d).on('end', () => { try { ok({ status: res.statusCode, json: JSON.parse(b) }) } catch { ok({ status: res.statusCode, json: null }) } })
    })
    req.on('socket', s => s.on('secureConnect', () => {
      if (normFp(s.getPeerCertificate().fingerprint256) !== normFp(pin)) req.destroy(new Error('certificate pin mismatch'))
      else req.end(body === undefined ? undefined : JSON.stringify(body))
    }))
    req.on('error', bad)
  })
}
/** The phone's view of the QR text: tether://pair?… query fields. */
const invite = s => { const u = new URL(s); assert.equal(u.protocol + u.host, 'tether:pair'); return Object.fromEntries(u.searchParams) }
const rpc = (gw, token, method, args = {}) => call(gw, 'POST', '/api/' + method, { type: 'client-request', rpcId: 'r' + Math.random(), method, payload: { args } }, { authorization: 'Bearer ' + token })

async function pairDevice(gw, name = 'Test iPhone') {
  const code = gw.newCode().value
  const p = call(gw, 'POST', '/pair', { code, name })
  const pend = await waitFor(() => gw.state().pending[0])
  assert.equal(pend.name, name)
  gw.settle(pend.id, true)
  const r = await p
  assert.equal(r.status, 200)
  return r.json
}
async function phoneWs(gw, token) {
  const ws = await wsConnect('wss://127.0.0.1:' + gw.port + '/api/remote.mux', { authorization: 'Bearer ' + token }, { rejectUnauthorized: false })
  ws.frames = []; ws.closed = false
  ws.onText = t => ws.frames.push(JSON.parse(t)); ws.onClose = () => { ws.closed = true }
  ws.json = f => ws.send(JSON.stringify(f))
  return ws
}

test('subnet check', () => {
  assert.ok(inSubnet('192.168.1.20', '192.168.1.44', '255.255.255.0'))
  assert.ok(inSubnet('::ffff:192.168.1.20', '192.168.1.44', '255.255.255.0'))
  assert.ok(!inSubnet('192.168.2.20', '192.168.1.44', '255.255.255.0'))
  assert.ok(!inSubnet('10.0.0.5', '192.168.1.44', '255.255.255.0'))
  assert.ok(!inSubnet('fe80::1', '192.168.1.44', '255.255.255.0'))
  assert.equal(normFp('AB:cd:01'), 'abcd01')
})

test('tailnet range and connection filter', () => {
  assert.ok(!isTailnet('100.63.255.255')); assert.ok(isTailnet('100.64.0.1')); assert.ok(isTailnet('100.127.255.254')); assert.ok(!isTailnet('100.128.0.1'))
  assert.ok(isTailnet('::ffff:100.100.1.2')); assert.ok(isTailnet('fd7a:115c:a1e0::1')); assert.ok(!isTailnet('fd7a:115c:a1e1::1')); assert.ok(!isTailnet('8.8.8.8'))
  const net = { address: '192.168.1.44', netmask: '255.255.255.0' }
  assert.ok(allowed('192.168.1.20', '::ffff:192.168.1.44', net)) // LAN -> LAN
  assert.ok(allowed('100.101.1.2', '100.90.0.7', net)) // tailnet -> tailnet
  assert.ok(allowed('fd7a:115c:a1e0::2', 'fd7a:115c:a1e0::7', net))
  assert.ok(!allowed('100.101.1.2', '192.168.1.44', net)) // tailnet peer on the LAN address
  assert.ok(!allowed('192.168.1.20', '100.90.0.7', net)) // LAN peer arriving on a non-LAN local address
  assert.ok(!allowed('8.8.8.8', '192.168.1.44', net)); assert.ok(!allowed('8.8.8.8', '100.90.0.7', net)) // public
})

test('tailscaleInfo reads the Mac app binary also without TERM (dsh opened from the Dock)', async () => {
  // Like Tailscale.app/Contents/MacOS/Tailscale: without TERM or TAILSCALE_BE_CLI it prints a GUI error and exits 0.
  // printenv, not $TERM: macOS /bin/sh sets its own TERM=dumb when the environment has none.
  const bin = join(mkdtempSync(join(tmpdir(), 'ts-bin-')), 'Tailscale')
  writeFileSync(bin, `#!/bin/sh
if [ -z "$(printenv TERM)" ] && [ -z "$(printenv TAILSCALE_BE_CLI)" ]; then echo 'The Tailscale GUI failed to start'; exit 0; fi
echo '{"BackendState":"Running","Self":{"DNSName":"mac.tail1.ts.net.","TailscaleIPs":["100.90.0.7","fd7a:115c:a1e0::7"]}}'
`, { mode: 0o755 })
  const term = process.env.TERM
  delete process.env.TERM
  try {
    assert.deepEqual(await tailscaleInfo([join(tmpdir(), 'no-such-tailscale'), bin]), { installed: true, online: true, ip: '100.90.0.7', name: 'mac.tail1.ts.net' })
  } finally { if (term !== undefined) process.env.TERM = term }
})

test('tailscale address goes into the QR and /me', async () => {
  const t = await setup({ tailscale: { installed: true, online: true, ip: '100.90.0.7', name: 'mac.tail1.ts.net' } })
  try {
    assert.equal(invite(t.gw.newCode().payload).ts, '100.90.0.7')
    assert.equal(t.gw.state().tailscale.name, 'mac.tail1.ts.net')
    const { token } = await pairDevice(t.gw)
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + token })).json.tailscale, '100.90.0.7')
  } finally { await t.done() }
  const off = await setup()
  try { assert.equal(invite(off.gw.newCode().payload).ts, undefined) } finally { await off.done() }
})

test('the Mac name goes into the QR, /pair and /me, so the phone can tell Macs apart', async () => {
  assert.equal(macName(() => 'Studio\n'), 'Studio')
  assert.equal(macName(() => 'A\u0007B'.padEnd(80, 'x')).length, 64, 'control characters out, bounded')
  assert.ok(macName(() => { throw new Error('no scutil') }).length > 0, 'falls back to the host name')
  const t = await setup({ macName: 'Office Mac' })
  try {
    assert.equal(invite(t.gw.newCode().payload).mac, 'Office Mac')
    const d = await pairDevice(t.gw)
    assert.equal(d.mac, 'Office Mac')
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })).json.mac, 'Office Mac')
    assert.equal(t.gw.state().mac, 'Office Mac')
  } finally { await t.done() }
})

test('/me gives the Composer Plus language that the Host knows, only as a locale id', async () => {
  for (const [lang, want] of [[() => 'tr', 'tr'], [() => 'pt-BR', 'pt-BR'], [() => undefined, undefined], [() => 'x; rm -rf', undefined], [() => { throw new Error('x') }, undefined], [undefined, undefined]]) {
    const t = await setup({ lang })
    try {
      const d = await pairDevice(t.gw)
      assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })).json.lang, want)
    } finally { await t.done() }
  }
})

test('pairing gives a token; only its hash is stored; auth works', async () => {
  const t = await setup()
  try {
    const d = await pairDevice(t.gw)
    assert.match(d.token, /^[A-Za-z0-9_-]{43}$/) // 256-bit
    const stored = readFileSync(join(t.dir, 'devices.json'), 'utf8')
    assert.ok(!stored.includes(d.token))
    const me = await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })
    assert.equal(me.status, 200); assert.equal(me.json.deviceId, d.deviceId)
    await waitFor(() => t.gw.state().upstream === 'connected')
    const r = await rpc(t.gw, d.token, 'session/list')
    assert.equal(r.status, 200); assert.deepEqual(r.json.result, { ok: true, value: { echo: 'session/list' } })
  } finally { await t.done() }
})

test('a method with a new name in a later dsh: older messages (0.4) and the model list (0.3)', async () => {
  const t = await setup()
  try {
    const { token } = await pairDevice(t.gw)
    await waitFor(() => t.gw.state().upstream === 'connected')
    const args = { sessionId: 's1', beforeSeq: 40, limit: 20 }
    t.dsh.rpcs.length = 0
    let r = await rpc(t.gw, token, 'session/page', args)
    assert.deepEqual(r.json.result.value, { echo: 'session/page', args, url: '/api/session/page' }); assert.deepEqual(t.dsh.rpcs, ['session/page'], 'a dsh that has it gets one call')
    t.dsh.unknown = new Set(['session/page', 'session/list']); t.dsh.rpcs.length = 0
    r = await rpc(t.gw, token, 'session/page', args)
    assert.equal(r.status, 200); assert.deepEqual(r.json.result.value, { echo: 'session/events', args, url: '/api/session/events' }, 'the same request, and its page reaches the phone')
    assert.deepEqual(t.dsh.rpcs, ['session/page', 'session/events'])
    t.dsh.rpcs.length = 0
    assert.equal((await rpc(t.gw, token, 'session/list')).status, 404); assert.deepEqual(t.dsh.rpcs, ['session/list'], 'another endpoint is not tried again')
    assert.equal((await rpc(t.gw, token, 'session/events', args)).status, 403, 'the phone cannot call it by that name')
    // The model list: `session/modelCatalog` before dsh 0.3, then `models/catalog` with the same answer.
    t.dsh.rpcs.length = 0
    assert.deepEqual((await rpc(t.gw, token, 'session/modelCatalog')).json.result.value, { echo: 'session/modelCatalog' }); assert.deepEqual(t.dsh.rpcs, ['session/modelCatalog'])
    t.dsh.unknown.add('session/modelCatalog'); t.dsh.rpcs.length = 0
    r = await rpc(t.gw, token, 'session/modelCatalog')
    assert.equal(r.status, 200); assert.deepEqual(r.json.result.value, { echo: 'models/catalog' }); assert.deepEqual(t.dsh.rpcs, ['session/modelCatalog', 'models/catalog'])
    assert.equal((await rpc(t.gw, token, 'models/catalog')).status, 403)
    t.dsh.unknown.add('models/catalog')
    assert.equal((await rpc(t.gw, token, 'session/modelCatalog')).status, 404, 'a dsh that has neither')
  } finally { await t.done() }
})

test('unauthorized: no token, wrong token, malformed token, WS without token', async () => {
  const t = await setup()
  try {
    assert.equal((await rpc(t.gw, '', 'session/list')).status, 401)
    assert.equal((await rpc(t.gw, 'A'.repeat(43), 'session/list')).status, 401)
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Basic x' })).status, 401)
    await assert.rejects(wsConnect('wss://127.0.0.1:' + t.gw.port + '/api/remote.mux', {}, { rejectUnauthorized: false }), e => e.status === 401)
    assert.equal(t.dsh.rpcs.length, 0)
  } finally { await t.done() }
})

test('pairing code: wrong, replayed, expired, denied', async () => {
  const t = await setup()
  try {
    const code = t.gw.newCode().value
    assert.equal((await call(t.gw, 'POST', '/pair', { code: 'nope', name: 'x' })).status, 403)
    const first = call(t.gw, 'POST', '/pair', { code, name: 'a' })
    const p = await waitFor(() => t.gw.state().pending[0])
    assert.equal((await call(t.gw, 'POST', '/pair', { code, name: 'replay' })).status, 403) // one-time
    t.gw.settle(p.id, false)
    assert.equal((await first).status, 403) // denied on the Mac
    assert.equal(t.gw.state().devices.length, 0)
  } finally { await t.done() }
  const e = await setup({ codeTtlMs: 1 })
  try {
    const code = e.gw.newCode().value
    await sleep(5)
    assert.equal((await call(e.gw, 'POST', '/pair', { code, name: 'late' })).status, 403)
  } finally { await e.done() }
})

test('the QR is a tether://pair link with every field the phone needs (the Camera app offers "Open in Tether")', async () => {
  const t = await setup({ macName: 'Ofis Mac’i & co', tailscale: { installed: true, online: true, ip: '100.90.0.7', name: null } })
  try {
    const c = t.gw.newCode(), q = invite(c.payload)
    assert.match(c.payload, /^tether:\/\/pair\?/)
    assert.ok(!c.payload.includes('+') && c.payload.includes('mac=Ofis%20Mac'), 'a space is %20, not + (iOS reads + as +)')
    assert.deepEqual(q, { v: '1', host: '127.0.0.1', port: String(t.gw.port), fp: t.gw.fingerprint, code: c.value, mac: 'Ofis Mac’i & co', ts: '100.90.0.7' })
  } finally { await t.done() }
})

test('the Mac page learns what happened: approved, denied, phone stopped waiting, timed out; a gone request is 409', async () => {
  const t = await setup({ approveTtlMs: 300 })
  const admin = (path, body) => fetch('http://127.0.0.1:' + t.port + path, body === undefined ? {} : { method: 'POST', headers: { 'x-dsh-admin': '1' }, body: JSON.stringify(body) })
  try {
    t.port = await t.gw.listenAdmin(0)
    assert.equal(t.gw.state().last, null)
    await pairDevice(t.gw, 'Ayşe iPhone')
    assert.equal(t.gw.state().last.result, 'approved'); assert.equal(t.gw.state().last.name, 'Ayşe iPhone')

    // The phone gives up (Cancel / app closed): the card goes away and the page says why.
    const code = t.gw.newCode().value
    const ac = new AbortController()
    const req = request({ host: '127.0.0.1', port: t.gw.port, method: 'POST', path: '/pair', rejectUnauthorized: false, agent: false, signal: ac.signal, headers: { 'content-type': 'application/json' } })
    req.on('error', () => {}); req.end(JSON.stringify({ code, name: 'Quitter' }))
    const p = await waitFor(() => t.gw.state().pending[0])
    assert.ok(Date.parse(p.expiresAt) > Date.now(), 'the card shows a countdown')
    ac.abort()
    await waitFor(() => t.gw.state().pending.length === 0)
    assert.deepEqual([t.gw.state().last.name, t.gw.state().last.result], ['Quitter', 'cancelled'])
    const late = await admin('/approve', { id: p.id })
    assert.equal(late.status, 409, 'Approve on a request that is gone says so')
    assert.match((await late.json()).error, /no longer waiting/)
    assert.equal(t.gw.state().devices.length, 1, 'nothing was paired')

    // Nobody clicks: the request times out and the phone hears "expired", not "denied".
    const slow = call(t.gw, 'POST', '/pair', { code: t.gw.newCode().value, name: 'Slow' })
    await waitFor(() => t.gw.state().pending[0])
    const r = await slow
    assert.equal(r.status, 403); assert.equal(r.json.error, 'pairing expired')
    assert.equal(t.gw.state().last.result, 'expired')

    // Deny on the Mac.
    const d = call(t.gw, 'POST', '/pair', { code: t.gw.newCode().value, name: 'No' })
    const q = await waitFor(() => t.gw.state().pending[0])
    assert.equal((await admin('/deny', { id: q.id })).status, 200)
    assert.equal((await d).json.error, 'pairing denied')
    assert.equal(t.gw.state().last.result, 'denied')
  } finally { await t.done() }
})

test('MITM: a different certificate fails the pin check before any request is sent', async () => {
  const a = await setup(), b = await setup()
  try {
    assert.notEqual(a.gw.fingerprint, b.gw.fingerprint)
    await assert.rejects(call(b.gw, 'POST', '/pair', { code: 'x', name: 'x' }, {}, a.gw.fingerprint), /pin mismatch/)
    assert.equal(b.gw.state().pending.length, 0)
    // Same check for the raw TLS handshake the iOS pinning delegate performs.
    const fp = await new Promise((ok, bad) => { const s = connect({ host: '127.0.0.1', port: b.gw.port, rejectUnauthorized: false }, () => { ok(normFp(s.getPeerCertificate().fingerprint256)); s.destroy() }).on('error', bad) })
    assert.equal(fp, b.gw.fingerprint)
  } finally { await a.done(); await b.done() }
})

test('allowlist: disallowed RPC and stream are refused, bad frames close the socket', async () => {
  const t = await setup()
  try {
    const { token } = await pairDevice(t.gw)
    for (const m of ['settings/set', 'credentials/get', 'host/shutdown']) {
      assert.ok(!RPC.has(m)); assert.equal((await rpc(t.gw, token, m)).status, 403)
    }
    const r = await call(t.gw, 'POST', '/api/session/list', { type: 'client-request', rpcId: '1', method: 'settings/set', payload: {} }, { authorization: 'Bearer ' + token })
    assert.equal(r.status, 400) // method must match the path
    assert.equal(t.dsh.rpcs.length, 0)
    const ws = await phoneWs(t.gw, token)
    ws.json({ type: 'open', streamId: 's1', endpoint: 'terminal/attach', payload: {} })
    await waitFor(() => ws.frames.length)
    assert.equal(ws.frames[0].type, 'error'); assert.equal(ws.frames[0].error.code, 'mobile/forbidden')
    assert.ok(STREAMS.has('session/follow'))
    ws.json({ type: 'open', streamId: 's2', endpoint: 'session/follow', payload: {} })
    await waitFor(() => ws.frames.length === 2)
    assert.deepEqual(ws.frames[1], { type: 'item', streamId: 's2', value: { echo: 'session/follow' } })
    ws.json({ type: 'open', streamId: 's3', endpoint: 'session/follow', payload: {}, extra: 1 })
    await waitFor(() => ws.closed)
  } finally { await t.done() }
})

test('composer-plus routes: allowlisted methods pass with the query or body; switches and other routes are refused', async () => {
  const t = await setup()
  try {
    const { token } = await pairDevice(t.gw)
    const auth = { authorization: 'Bearer ' + token }
    assert.deepEqual((await call(t.gw, 'GET', '/me', undefined, auth)).json.plus, [...PLUS.keys()])
    let r = await call(t.gw, 'GET', '/plus/later?sessionId=s%201', undefined, auth)
    assert.equal(r.status, 200); assert.deepEqual(r.json, { ideas: [] })
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.later?sessionId=s%201', body: '', type: null })
    r = await call(t.gw, 'POST', '/plus/later', { sessionId: 's', remove: 'i1' }, auth)
    assert.equal(r.status, 200); assert.deepEqual(JSON.parse(t.dsh.plus.at(-1).body), { sessionId: 's', remove: 'i1' })
    // Open GitHub issue (Later list) and Chats that changed this file: the phone may ask; the query passes as it is.
    r = await call(t.gw, 'POST', '/plus/later', { sessionId: 's', issue: 'i2' }, auth)
    assert.equal(r.status, 200); assert.deepEqual(JSON.parse(t.dsh.plus.at(-1).body), { sessionId: 's', issue: 'i2' })
    r = await call(t.gw, 'GET', '/plus/file-chats?sessionId=s&path=src%2Fapp.js', undefined, auth)
    assert.equal(t.dsh.plus.at(-1).method, 'GET'); assert.equal(t.dsh.plus.at(-1).url, '/api/composer-plus.file-chats?sessionId=s&path=src%2Fapp.js')
    assert.equal((await call(t.gw, 'POST', '/plus/file-chats', { sessionId: 's' }, auth)).status, 403, 'file-chats is GET only')
    // Branch badges: the phone may read them; the switch stays on the Mac (POST is not allowed at all).
    r = await call(t.gw, 'GET', '/plus/branches', undefined, auth)
    assert.equal(t.dsh.plus.at(-1).url, '/api/composer-plus.branches')
    const n = t.dsh.plus.length
    assert.equal((await call(t.gw, 'POST', '/plus/branches', { on: false }, auth)).status, 403, 'the branch switch is the Mac\'s')
    assert.equal(t.dsh.plus.length, n, 'refused before it reaches dsh')
    // Task board switch: the phone reads it (the chat menu hides the board when it is off on the Mac); POST stays there.
    r = await call(t.gw, 'GET', '/plus/board', undefined, auth)
    assert.equal(t.dsh.plus.at(-1).url, '/api/composer-plus.board')
    const bn = t.dsh.plus.length
    assert.equal((await call(t.gw, 'POST', '/plus/board', { on: false }, auth)).status, 403, 'the board switch is the Mac\'s')
    assert.equal(t.dsh.plus.length, bn, 'refused before it reaches dsh')
    // Next message prediction: the phone may ask for a prediction; the switch, the model choice and the catalog stay on the Mac.
    r = await call(t.gw, 'POST', '/plus/predict', { sessionId: 's', afterSeq: 9 }, auth)
    assert.deepEqual(JSON.parse(t.dsh.plus.at(-1).body), { sessionId: 's', afterSeq: 9 })
    // Complete while typing: the phone may ask for a completion; the switch stays on the Mac.
    r = await call(t.gw, 'POST', '/plus/complete', { sessionId: 's', text: 'Run the' }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.complete', body: JSON.stringify({ sessionId: 's', text: 'Run the' }), type: 'application/json' })
    // Improve prompt: the phone may ask to improve a draft; the model choice and the catalog stay on the Mac.
    r = await call(t.gw, 'POST', '/plus/improve', { sessionId: 's', text: 'fix login' }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.improve', body: JSON.stringify({ sessionId: 's', text: 'fix login' }), type: 'application/json' })
    // The phone gives up (time-out, Cancel): the gateway closes dsh's request, so the model call on the Mac stops and frees
    // its chat (else the next try gets 409 "still running").
    t.dsh.hang = 'improve'
    const phoneLeaves = new AbortController()
    const leaving = call(t.gw, 'POST', '/plus/improve', { sessionId: 's', text: 'slow' }, auth, undefined, phoneLeaves.signal).catch(() => 'gone')
    await waitFor(() => t.dsh.hung !== undefined) // not the promise itself: waitFor would wait for it to settle
    phoneLeaves.abort()
    assert.equal(await leaving, 'gone')
    assert.equal(await Promise.race([t.dsh.hung.then(() => 'closed'), sleep(2000).then(() => 'still open')]), 'closed', 'dsh\'s request closes with the phone\'s')
    // The branch tree only reads: the git processes of a commit match stop when the phone leaves the branch.
    t.dsh.hang = 'graph'; t.dsh.hung = undefined
    const reader = new AbortController()
    const reading = call(t.gw, 'GET', '/plus/graph?sessionId=s&ref=refs%2Fheads%2Fx&match=1', undefined, auth, undefined, reader.signal).catch(() => 'gone')
    await waitFor(() => t.dsh.hung !== undefined)
    reader.abort()
    assert.equal(await reading, 'gone')
    const match = await Promise.race([t.dsh.hung.then(() => 'closed'), sleep(2000).then(() => 'still open')])
    t.dsh.hungRes.end() // an answer that stays open would keep a red test from its end
    assert.equal(match, 'closed', 'a commit match stops with the phone\'s request')
    // A route that changes the chat runs to its end on the Mac: the phone's first address gives up after 5 s, and a
    // rollback stopped there would stop the turn but never write its marker or the files.
    t.dsh.hang = 'rollback'; t.dsh.hung = undefined
    const writer = new AbortController()
    const writing = call(t.gw, 'POST', '/plus/rollback', { sessionId: 's', seq: 3, files: true }, auth, undefined, writer.signal).catch(() => 'gone')
    await waitFor(() => t.dsh.hung !== undefined)
    writer.abort()
    assert.equal(await writing, 'gone')
    assert.equal(await Promise.race([t.dsh.hung.then(() => 'closed'), sleep(500).then(() => 'still open')]), 'still open', 'a write route is not stopped with the phone\'s request')
    t.dsh.hungRes.writeHead(200, { 'content-type': 'application/json' }); t.dsh.hungRes.end('{}') // its late answer finds no phone
    await t.dsh.hung
    t.dsh.hang = false
    assert.equal((await call(t.gw, 'GET', '/plus/later?sessionId=s', undefined, auth)).status, 200, 'the gateway still answers')
    // Green dots: the phone reads the Mac's unread list and marks a chat read; the switch stays on the Mac.
    await call(t.gw, 'GET', '/plus/unread', undefined, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.unread', body: '', type: null })
    await call(t.gw, 'POST', '/plus/unread', { sessionIds: ['s'] }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.unread', body: JSON.stringify({ sessionIds: ['s'] }), type: 'application/json' })
    await call(t.gw, 'POST', '/plus/unread', { add: ['s'] }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.unread', body: JSON.stringify({ add: ['s'] }), type: 'application/json' }, 'the body goes as it is')
    // Changes panel branch tree: the phone reads the tree and one commit's files (the query goes to dsh as it is).
    await call(t.gw, 'GET', '/plus/graph?sessionId=s', undefined, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.graph?sessionId=s', body: '', type: null })
    await call(t.gw, 'GET', `/plus/changes?commit=${'a'.repeat(40)}&mode=commit&sessionId=s`, undefined, auth)
    assert.equal(t.dsh.plus.at(-1).url, `/api/composer-plus.changes?commit=${'a'.repeat(40)}&mode=commit&sessionId=s`)
    // Branch per chat: the phone reads the chat's branch and starts a chat on a new branch (the Mac names it).
    await call(t.gw, 'GET', '/plus/worktrees?sessionId=s', undefined, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.worktrees?sessionId=s', body: '', type: null })
    await call(t.gw, 'POST', '/plus/worktrees', { action: 'start', sessionId: 's', text: 'Add login' }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.worktrees', body: JSON.stringify({ action: 'start', sessionId: 's', text: 'Add login' }), type: 'application/json' })
    // Default workspace: Quick chat asks the Mac where the global New session opens (the Mac's setting, read-only here).
    await call(t.gw, 'POST', '/plus/new-session-workspace', {}, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.new-session-workspace', body: '{}', type: 'application/json' })
    // Secret input: the phone reads the chat's open request and sends the value (or Decline) once; the body goes to dsh as
    // it is, and the switch stays on the Mac.
    await call(t.gw, 'GET', '/plus/secret-answer?sessionId=s', undefined, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.secret-answer?sessionId=s', body: '', type: null })
    await call(t.gw, 'POST', '/plus/secret-answer', { sessionId: 's', askId: 'a1', value: 'tok' }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.secret-answer', body: JSON.stringify({ sessionId: 's', askId: 'a1', value: 'tok' }), type: 'application/json' })
    // Side chat: the phone starts one (a question) and reads a side chat for Bring back.
    await call(t.gw, 'POST', '/plus/side-chat', { sessionId: 's', text: 'Why?' }, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'POST', url: '/api/composer-plus.side-chat', body: JSON.stringify({ sessionId: 's', text: 'Why?' }), type: 'application/json' })
    await call(t.gw, 'GET', '/plus/side-chat?sessionId=side1', undefined, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.side-chat?sessionId=side1', body: '', type: null })
    // Damon's status panel: the phone reads the same answer as the web panel (the query, with lang, goes as it is). It is
    // read only: no remove, no Get summary and no switch from the phone.
    await call(t.gw, 'GET', '/plus/assistant-todos?sessionId=s&lang=tr', undefined, auth)
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.assistant-todos?sessionId=s&lang=tr', body: '', type: null })
    await call(t.gw, 'GET', '/plus/assistant-todos?sessionId=s&project=w1', undefined, auth)
    assert.equal(t.dsh.plus.at(-1).url, '/api/composer-plus.assistant-todos?sessionId=s&project=w1', 'one project\'s git details')
    const todoSeen = t.dsh.plus.length
    for (const b of [{ sessionId: 's', id: 'abcd1234', action: 'remove' }, { sessionId: 's', action: 'summary' }, { on: false }]) {
      assert.equal((await call(t.gw, 'POST', '/plus/assistant-todos', b, auth)).status, 403, JSON.stringify(b))
    }
    assert.equal(t.dsh.plus.length, todoSeen, 'a POST never reaches dsh')
    // An older plugin without the route: its 404 reaches the phone, which hides the feature.
    assert.equal((await call(t.gw, 'GET', '/plus/changes?sessionId=s', undefined, auth)).status, 404)
    const seen = t.dsh.plus.length
    for (const [m, p, b] of [['POST', '/plus/rollback', { on: false }], ['POST', '/plus/mobile', { on: false }], ['GET', '/plus/update'],
      ['POST', '/plus/grants', { ttlMs: null }], // the grant time limit is the Mac's setting
      ['POST', '/plus/grants', { action: 'grant', sessionId: 's', tool: 't', ttlMs: 1 }],
      ['POST', '/plus/predict', { on: true }], ['POST', '/plus/predict', { model: null }], ['GET', '/plus/predict?catalog=1'],
      ['POST', '/plus/complete', { on: true }], ['GET', '/plus/complete'],
      ['POST', '/plus/improve', { model: { provider: 'x', model: 'y' } }], ['GET', '/plus/improve?catalog=1'], ['POST', '/plus/unread', { on: false }],
      ['GET', '/plus/default-workspace'], ['POST', '/plus/default-workspace', { workspaceId: 'w' }], ['POST', '/plus/new-session-workspace', { on: false }], ['GET', '/plus/new-session-workspace'],
      ['GET', '/plus/secrets'], ['POST', '/plus/secrets', { on: false }], ['POST', '/plus/secret-answer', { on: false }], ['POST', '/plus/side-chat', { on: true }],
      ['GET', '/plus/shot?id=x'], ['POST', '/plus/changes', {}], ['POST', '/plus/graph', {}], ['GET', '/plus/../mobile'], ['POST', '/plus/continue', 'not json']]) {
      assert.equal((await call(t.gw, m, p, b, auth)).status, p.endsWith('continue') ? 400 : p.includes('..') ? 404 : 403, p)
    }
    assert.equal(t.dsh.plus.length, seen, 'nothing refused reaches dsh')
    assert.equal((await call(t.gw, 'GET', '/plus/later?sessionId=s')).status, 401, 'a token is required')
  } finally { await t.done() }
})

// Reply images (Furkan, 2026-11-27: "yalnız resim dosyaları için güvenlik review'ıyla"): the phone names an image of a
// Damon reply (chat, reply seq, index); the gateway passes only that query to the Host route, behind the same pairing token
// as every PLUS route. No token, a wrong token and a revoked phone get 401 and never reach dsh; a POST is refused.
test('reply-image: only a paired phone, GET only, the image bytes and type as the Host gives them', async () => {
  const t = await setup()
  try {
    const d = await pairDevice(t.gw)
    const other = await pairDevice(t.gw, 'Other iPhone')
    const auth = { authorization: 'Bearer ' + d.token }
    const raw = (path, headers = {}) => new Promise((ok, bad) => {
      const req = request({ host: '127.0.0.1', port: t.gw.port, method: 'GET', path, rejectUnauthorized: false, agent: false, headers }, res => {
        const parts = []; res.on('data', b => parts.push(b)).on('end', () => ok({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }))
      })
      req.on('error', bad); req.end()
    })
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
    t.dsh.image = png
    const q = '/plus/reply-image?sessionId=damon&seq=12&i=0'
    const n = t.dsh.plus.length
    assert.equal((await raw(q)).status, 401, 'no token')
    assert.equal((await raw(q, { authorization: 'Bearer ' + 'A'.repeat(43) })).status, 401, 'a token of no paired phone')
    assert.equal((await raw(q, { authorization: 'Basic ' + d.token })).status, 401, 'not a Bearer token')
    assert.equal(t.dsh.plus.length, n, 'refused before it reaches dsh')
    const ok = await raw(q, auth)
    assert.deepEqual([ok.status, ok.headers['content-type'], ok.headers['x-content-type-options']], [200, 'image/png', 'nosniff'])
    assert.ok(ok.body.equals(png), 'the bytes as the Host gave them')
    assert.deepEqual(t.dsh.plus.at(-1), { method: 'GET', url: '/api/composer-plus.reply-image?sessionId=damon&seq=12&i=0', body: '', type: null })
    assert.equal((await call(t.gw, 'POST', '/plus/reply-image', { sessionId: 'damon', seq: 12, i: 0 }, auth)).status, 403, 'GET only')
    // A wrong device: a revoked phone's token stops at once; the other phone still works.
    assert.ok(t.gw.revoke(d.deviceId))
    const m = t.dsh.plus.length
    assert.equal((await raw(q, auth)).status, 401, 'a revoked phone')
    assert.equal(t.dsh.plus.length, m, 'a revoked phone never reaches dsh')
    assert.equal((await raw(q, { authorization: 'Bearer ' + other.token })).status, 200, 'the other paired phone')
    t.dsh.image = undefined
  } finally { await t.done() }
})

// Security review 5: `new URL('//', base)` throws. Before the token check that throw stopped the dsh Host process (an
// unhandled rejection in onRequest, an uncaught exception in onUpgrade); now it is a 400 and the gateway keeps running.
test('a request target that is no URL (//) gets 400 without a token, also as an upgrade', async () => {
  const t = await setup()
  try {
    const d = await pairDevice(t.gw)
    const rawHttp = (text) => new Promise((ok, bad) => {
      const s = connect({ host: '127.0.0.1', port: t.gw.port, rejectUnauthorized: false }, () => s.write(text))
      let got = ''; s.on('data', b => { got += b; if (got.includes('\r\n\r\n')) { s.destroy(); ok(got.split('\r\n')[0]) } }).on('error', bad).on('close', () => ok(got.split('\r\n')[0]))
    })
    assert.equal(await rawHttp('GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), 'HTTP/1.1 400 Bad Request')
    assert.equal(await rawHttp('GET /// HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), 'HTTP/1.1 400 Bad Request')
    assert.equal(await rawHttp('GET // HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n'), 'HTTP/1.1 404 Not Found')
    await sleep(50)
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })).status, 200, 'the gateway still answers')
  } finally { await t.done() }
})

// Security review 4: each image answer holds up to 20 MiB in the Host's process, so the gateway relays at most two at a
// time; the next one waits (no 503: every image still comes), and a phone that gives up while it waits frees its place.
test('reply-image: at most two relays at a time, the third waits', async () => {
  const t = await setup()
  try {
    const d = await pairDevice(t.gw)
    const get = (i, signal) => new Promise((ok, bad) => {
      const req = request({ host: '127.0.0.1', port: t.gw.port, method: 'GET', path: '/plus/reply-image?sessionId=damon&seq=12&i=' + i, rejectUnauthorized: false, agent: false, signal, headers: { authorization: 'Bearer ' + d.token } }, res => {
        const parts = []; res.on('data', b => parts.push(b)).on('end', () => ok({ status: res.statusCode, body: Buffer.concat(parts) }))
      })
      req.on('error', bad); req.end()
    })
    const answer = (res, i) => { res.writeHead(200, { 'content-type': 'image/png' }); res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47, i])) }
    const held = t.dsh.imageHold = []
    const three = [0, 1, 2].map(i => get(i))
    await waitFor(() => held.length === 2)
    await sleep(150)
    assert.equal(held.length, 2, 'only two image requests reach dsh')
    answer(held[0], 0)
    await waitFor(() => held.length === 3)
    answer(held[1], 1); answer(held[2], 2)
    assert.deepEqual((await Promise.all(three)).map(r => r.status), [200, 200, 200], 'every image comes')
    // A phone that gives up while it waits: its place is not lost.
    held.length = 0
    const two = [3, 4].map(i => get(i))
    await waitFor(() => held.length === 2)
    const stop = new AbortController()
    const late = get(5, stop.signal).catch(e => e.name)
    await sleep(100); stop.abort()
    assert.equal(await late, 'AbortError')
    await sleep(200) // the gateway sees the closed request before a place frees
    answer(held[0], 3); answer(held[1], 4)
    assert.deepEqual((await Promise.all(two)).map(r => r.status), [200, 200])
    await sleep(50)
    assert.equal(held.length, 2, 'the request that gave up never reaches dsh')
    held.length = 0
    const next = [6, 7].map(i => get(i))
    await waitFor(() => held.length === 2)
    answer(held[0], 6); answer(held[1], 7)
    assert.deepEqual((await Promise.all(next)).map(r => r.status), [200, 200], 'both places are free again')
    t.dsh.imageHold = undefined
  } finally { await t.done() }
})

// Review 7: a phone that gives up while dsh still reads its image frees its place at once: the gateway stops dsh's request
// too (the route changes nothing). Before, the place stayed taken until dsh answered. A late answer of dsh, after the phone
// went or in the same moment, frees no second place and does not stop the gateway.
test('reply-image: a phone that gives up before the Mac answers stops dsh\'s request and frees its place', async () => {
  const t = await setup()
  const held = t.dsh.imageHold = []
  try {
    const d = await pairDevice(t.gw)
    const get = (i, signal) => new Promise((ok, bad) => {
      const req = request({ host: '127.0.0.1', port: t.gw.port, method: 'GET', path: '/plus/reply-image?sessionId=damon&seq=12&i=' + i, rejectUnauthorized: false, agent: false, signal, headers: { authorization: 'Bearer ' + d.token } }, res => {
        const parts = []; res.on('data', b => parts.push(b)).on('end', () => ok({ status: res.statusCode, body: Buffer.concat(parts) }))
      })
      req.on('error', bad); req.end()
    })
    const answer = (res, i) => { res.writeHead(200, { 'content-type': 'image/png' }); res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47, i])) }
    // Two places, not more: of three new images two reach dsh, the third when one is answered, and all come.
    const twoPlaces = async (ids) => {
      const from = held.length, all = ids.map(i => get(i))
      await waitFor(() => held.length === from + 2)
      await sleep(150)
      assert.equal(held.length, from + 2, 'only two image requests reach dsh')
      answer(held[from], ids[0])
      await waitFor(() => held.length === from + 3)
      answer(held[from + 1], ids[1]); answer(held[from + 2], ids[2])
      assert.deepEqual((await Promise.all(all)).map(r => r.status), [200, 200, 200], 'every image comes')
    }
    // Both places are taken, dsh has not answered, and both phones give up.
    const phones = [0, 1].map(() => new AbortController())
    const leaving = phones.map((p, i) => get(i, p.signal).catch(e => e.name))
    await waitFor(() => held.length === 2)
    for (const p of phones) p.abort()
    assert.deepEqual(await Promise.all(leaving), ['AbortError', 'AbortError'])
    assert.equal(await waitFor(() => held.every(r => r.closed), 2000).then(() => 'closed', () => 'still open'), 'closed', 'dsh\'s requests close with the phones\'')
    const next = get(2)
    assert.equal(await waitFor(() => held.length === 3, 2000).then(() => 'reached', () => 'waits'), 'reached', 'the next image gets a place before dsh answers')
    // dsh answers the two requests late: nobody reads the answers, and the gateway keeps its two places.
    answer(held[0], 0); answer(held[1], 1)
    answer(held[2], 2)
    assert.equal((await next).status, 200)
    await twoPlaces([3, 4, 5])
    // dsh answers in the same moment as the phone gives up.
    const phone = new AbortController()
    const racing = get(6, phone.signal).then(r => r.status, e => e.name)
    await waitFor(() => held.length === 7)
    answer(held[6], 6); phone.abort()
    assert.ok([200, 'AbortError'].includes(await racing))
    await twoPlaces([7, 8, 9])
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })).status, 200, 'the gateway still answers')
  } finally { for (const r of held) r.destroy(); t.dsh.imageHold = undefined; await t.done() }
})

// Security review 5: a phone that stays connected and stops reading lost its image place for good. Now it loses the image
// after `imageStallMs` without progress, and the next image comes. A slow phone that keeps reading still gets a whole
// 20 MiB image (the Host's limit), also when that takes many times as long.
// The two mutant rows prove that the check fails on a gateway that keeps the place of a phone that stopped (no idle
// timer) or that cuts a slow phone that keeps reading (a total deadline of 300 + 667 ms for 20 MiB: the slow phone needs
// 2.5 s; at the cut it has read less than 8 MiB, and the socket buffers hold less than the rest). The second mutant has
// only the slow phone: on a loaded Mac the fast reader also needs more than 967 ms, and the row failed there (2026-12-29).
const stallRows = { gateway: [], 'mutant: no idle timer': [{ imageStallMs: 0 }, /the next image comes/], 'mutant: fixed deadline': [{ imageRate: 30 << 20 }, /a slow phone that keeps reading/] }
for (const [row, [opts, fails]] of Object.entries(stallRows)) test('reply-image: a phone that stops reading frees its place; a slow, steady one gets the whole image: ' + row, async () => {
  const t = await setup({ imageStallMs: 300, ...opts })
  const reqs = []
  try {
    const d = await pairDevice(t.gw)
    const big = Buffer.alloc(20 << 20, 7)
    t.dsh.image = big
    // `rate`: the bytes per second that the phone reads; 0: it reads one part, then stops and stays connected. The phone
    // paces itself by its total bytes, not with one wait per part: Node truncates a wait to whole milliseconds, so the
    // 1.95 ms wait of a 16 KiB part was 1 ms, and CI run 46434811505 read the 20 MiB in 1.7 s, not in 2.5 s.
    const get = (i, rate) => new Promise((ok) => {
      const req = request({ host: '127.0.0.1', port: t.gw.port, method: 'GET', path: '/plus/reply-image?sessionId=damon&seq=12&i=' + i, rejectUnauthorized: false, agent: false, headers: { authorization: 'Bearer ' + d.token } }, res => {
        let n = 0, start
        res.on('data', b => {
          n += b.length; if (rate === undefined) return
          res.pause(); start ??= performance.now()
          if (rate) setTimeout(() => res.resume(), Math.max(0, start + n / rate * 1000 - performance.now()))
        })
        res.on('close', () => ok({ status: res.statusCode, n }))
      })
      reqs.push(req); req.on('error', e => ok({ error: e.code })); req.end()
    })
    const within = (p, ms) => Promise.race([p, sleep(ms).then(() => 'no answer in ' + ms + ' ms')])
    const check = async () => {
      if (row !== 'mutant: fixed deadline') {
        get(0, 0); get(1, 0)
        assert.deepEqual(await within(get(2), 8000), { status: 200, n: big.length }, 'the next image comes')
      }
      const at = Date.now()
      assert.deepEqual(await within(get(3, 8 << 20), 20000), { status: 200, n: big.length }, 'a slow phone that keeps reading')
      assert.ok(Date.now() - at > 6 * 300, 'it took many times the stall limit')
    }
    await (fails ? assert.rejects(check, fails) : check())
    t.dsh.image = undefined
  } finally { for (const r of reqs) r.destroy(); await t.done() }
})

// Security review 6: two more ways to keep an image place without reading. (1) Image requests pipelined behind another
// unread answer on one connection have no socket yet, so no timer reaches them: the gateway closes such a connection
// (Tether does not pipeline). (2) Bytes that come in also reset the idle timer: a minimum average rate (`imageRate`) cuts
// a reader that only sends bytes.
for (const part of ['pipelined', 'sends bytes']) test('reply-image: a pipelined request gets no place; a reader that only sends bytes loses its image: ' + part, async () => {
  // The default rate floor would end a pipelined request only after 21 min: that part runs with it.
  const t = await setup({ imageStallMs: 300, ...(part === 'sends bytes' ? { imageRate: 8 << 20 } : {}) })
  const socks = []
  try {
    const d = await pairDevice(t.gw)
    const size = 20 << 20
    t.dsh.image = Buffer.alloc(size, 7); t.dsh.diff = Buffer.alloc(8 << 20, 32)
    const head = (path) => `GET ${path} HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${d.token}\r\n\r\n`
    const img = (i) => '/plus/reply-image?sessionId=damon&seq=12&i=' + i
    // A raw connection that writes `text`, takes the first bytes of the answer and then reads nothing more.
    const stuck = (text) => new Promise((ok) => {
      const s = connect({ host: '127.0.0.1', port: t.gw.port, rejectUnauthorized: false }, () => s.write(text))
      socks.push(s); s.on('error', () => {}).once('close', () => ok(s)).once('data', () => { s.pause(); ok(s) })
    })
    const get = (i) => new Promise((ok) => {
      const req = request({ host: '127.0.0.1', port: t.gw.port, method: 'GET', path: img(i), rejectUnauthorized: false, agent: false, headers: { authorization: 'Bearer ' + d.token } }, res => {
        let n = 0; res.on('data', b => { n += b.length }).on('close', () => ok({ status: res.statusCode, n }))
      })
      req.on('error', e => ok({ error: e.code })); req.end()
    })
    const within = (p, ms) => Promise.race([p, sleep(ms).then(() => 'no answer in ' + ms + ' ms')])
    if (part === 'pipelined') {
      await stuck(head('/plus/diff?x=1') + head(img(0)) + head(img(1)))
      await sleep(300)
      assert.deepEqual(await within(get(2), 6000), { status: 200, n: size }, 'pipelined image requests hold no place')
    } else {
      for (const s of await Promise.all([stuck(head(img(3))), stuck(head(img(4)))])) {
        s.write('GET /me HTTP/1.1\r\nX-Pad: ')
        const tick = setInterval(() => s.write('a'), 100); s.once('close', () => clearInterval(tick))
      }
      assert.deepEqual(await within(get(5), 8000), { status: 200, n: size }, 'a reader that only sends bytes loses its image')
    }
  } finally { for (const s of socks) s.destroy(); t.dsh.image = t.dsh.diff = undefined; await t.done() }
})

test('a failed upstream connect is retried on the next stream open', async () => {
  const t = await setup()
  try {
    const { token } = await pairDevice(t.gw)
    await waitFor(() => t.gw.state().upstream === 'connected')
    const ws = await phoneWs(t.gw, token)
    t.dsh.refuseMux = true
    ws.json({ type: 'open', streamId: 'a', endpoint: 'session/follow', payload: {} })
    await waitFor(() => ws.frames.length)
    assert.equal(ws.frames[0].error.message, 'DSH host unavailable')
    t.dsh.refuseMux = false
    ws.json({ type: 'open', streamId: 'b', endpoint: 'session/follow', payload: {} })
    await waitFor(() => ws.frames.length === 2)
    assert.deepEqual(ws.frames[1], { type: 'item', streamId: 'b', value: { echo: 'session/follow' } })
    ws.close()
  } finally { await t.done() }
})

test('revocation closes live sockets and the token stops working (replay)', async () => {
  const t = await setup()
  try {
    const d = await pairDevice(t.gw)
    const ws = await phoneWs(t.gw, d.token)
    await waitFor(() => t.gw.state().devices[0].connections > 0)
    assert.ok(t.gw.revoke(d.deviceId))
    await waitFor(() => ws.closed)
    assert.equal((await rpc(t.gw, d.token, 'session/list')).status, 401)
    await assert.rejects(phoneWs(t.gw, d.token), e => e.status === 401)
  } finally { await t.done() }
})

const adminCall = (port, path, body) => fetch('http://127.0.0.1:' + port + path, body === undefined ? {} : { method: 'POST', headers: { 'x-dsh-admin': '1' }, body: JSON.stringify(body) })
const quietGateway = dir => createGateway({ dir, upstreamUrl: () => 'http://127.0.0.1:1/', port: 0, qr: false, bonjour: false, notify: false, tailscale: {}, netInfo: () => null })

test('paired iPhones: name, paired and last connection; Remove on the Mac page revokes at once, pairing again works', async () => {
  const t = await setup()
  try {
    const port = await t.gw.listenAdmin(0)
    const d = await pairDevice(t.gw, 'Lost iPhone')
    let dev = t.gw.state().devices[0]
    assert.equal(dev.name, 'Lost iPhone'); assert.ok(Date.parse(dev.createdAt)); assert.equal(dev.lastSeenAt, undefined, 'never connected yet')
    assert.equal(dev.tokenHash, undefined, 'the token hash never leaves the gateway')
    const before = Date.now()
    const ws = await phoneWs(t.gw, d.token)
    dev = t.gw.state().devices[0]
    assert.ok(Date.parse(dev.lastSeenAt) >= before - 5, 'a connection sets the last connection time'); assert.equal(dev.connections, 1)
    const r = await adminCall(port, '/revoke', { id: d.deviceId })
    assert.equal(r.status, 200); assert.deepEqual((await r.json()).devices, [])
    await waitFor(() => ws.closed)
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })).status, 401, 'the old key no longer works')
    assert.ok(!readFileSync(join(t.dir, 'devices.json'), 'utf8').includes(d.deviceId), 'gone from the file too')
    const again = await pairDevice(t.gw, 'Lost iPhone')
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + again.token })).status, 200, 'it connects again only after a new pairing')
  } finally { await t.done() }
})

test('last connection time reaches devices.json (not at each request) and survives a new gateway', async () => {
  const slow = await setup({ watchMs: 20 }) // default: at most once a minute
  try {
    const d = await pairDevice(slow.gw)
    await call(slow.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })
    await sleep(150)
    assert.ok(slow.gw.state().devices[0].lastSeenAt, 'in memory at once')
    assert.equal(JSON.parse(readFileSync(join(slow.dir, 'devices.json'), 'utf8'))[0].lastSeenAt, undefined, 'not written at each connection')
  } finally { await slow.done() }
  assert.ok(JSON.parse(readFileSync(join(slow.dir, 'devices.json'), 'utf8'))[0].lastSeenAt, 'close() writes it')
  const t = await setup({ watchMs: 20, seenSaveMs: 0 })
  try {
    const d = await pairDevice(t.gw)
    await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })
    const seen = await waitFor(() => JSON.parse(readFileSync(join(t.dir, 'devices.json'), 'utf8'))[0].lastSeenAt)
    assert.equal(seen, t.gw.state().devices[0].lastSeenAt)
    assert.equal(statSync(join(t.dir, 'devices.json')).mode & 0o777, 0o600)
  } finally { await t.done() }
  const g2 = quietGateway(t.dir)
  try { assert.ok(g2.state().devices[0].lastSeenAt) } finally { await g2.close() }
  // A failed write (here: devices.json is a folder for a moment) is tried again at the next tick.
  const r = await setup({ watchMs: 20, seenSaveMs: 0 })
  try {
    const d = await pairDevice(r.gw)
    const file = join(r.dir, 'devices.json'), saved = readFileSync(file, 'utf8')
    rmSync(file); mkdirSync(file)
    await call(r.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })
    await sleep(100) // some ticks fail
    rmSync(file, { recursive: true }); writeFileSync(file, saved)
    await waitFor(() => JSON.parse(readFileSync(file, 'utf8'))[0].lastSeenAt, 2000)
  } finally { await r.done() }
})

test('access log: allowed and refused attempts with time, IP, device and reason; repeats merge; owner-only file', async () => {
  const t = await setup()
  try {
    const port = await t.gw.listenAdmin(0)
    const d = await pairDevice(t.gw, 'Ayşe iPhone')
    let log = t.gw.state().log
    assert.deepEqual([log[0].result, log[0].reason, log[0].device, log[0].ip], ['allowed', 'paired', 'Ayşe iPhone', '127.0.0.1'])
    await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token })
    log = t.gw.state().log
    assert.deepEqual([log[0].result, log[0].reason, log[0].device], ['allowed', 'lan', 'Ayşe iPhone'], 'a new connection, newest first')
    for (let i = 0; i < 3; i++) await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + 'A'.repeat(43) })
    log = t.gw.state().log
    assert.deepEqual([log[0].result, log[0].reason, log[0].device, log[0].n], ['refused', 'token', null, 3], 'three bad keys: one entry, counted')
    await call(t.gw, 'POST', '/pair', { code: 'wrong', name: 'x' })
    assert.deepEqual([t.gw.state().log[0].result, t.gw.state().log[0].reason], ['refused', 'code'])
    assert.ok(t.gw.state().log.every(e => Date.parse(e.at) > 0))
    // The Mac page gets the same list.
    assert.deepEqual((await (await adminCall(port, '/state')).json()).log, t.gw.state().log)
  } finally { await t.done() }
  const file = join(t.dir, 'access.json')
  assert.equal(statSync(file).mode & 0o777, 0o600, 'written on close, owner-only')
  const saved = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(saved.at(-1).reason, 'code'); assert.ok(!JSON.stringify(saved).includes('A'.repeat(43)), 'never a token')
  // A new gateway reads it back; at most LOG_MAX entries are kept.
  writeFileSync(file, JSON.stringify(Array.from({ length: LOG_MAX + 50 }, (_, i) => ({ at: new Date(Date.now() - 1e9 + i).toISOString(), ip: '10.0.0.' + (i % 250), device: null, result: 'refused', reason: 'network', n: 1 }))))
  const g2 = quietGateway(t.dir)
  try { assert.equal(g2.state().log.length, 50, 'the page gets the newest 50'); assert.equal(g2.state().log[0].ip, '10.0.0.' + ((LOG_MAX + 49) % 250)) } finally { await g2.close() }
  writeFileSync(file, '{broken')
  const g3 = quietGateway(t.dir)
  try { assert.deepEqual(g3.state().log, [], 'a broken file is an empty log') } finally { await g3.close() }
})

test('access log keeps at most LOG_MAX entries', async () => {
  const t = await setup()
  try {
    for (let i = 0; i < 3; i++) await call(t.gw, 'POST', '/pair', { code: 'wrong', name: 'x' })
    assert.equal(t.gw.state().log.filter(e => e.reason === 'code').length, 1)
    assert.equal(t.gw.state().log[0].n, 3)
  } finally { await t.done() }
  const file = join(t.dir, 'access.json')
  writeFileSync(file, JSON.stringify(Array.from({ length: LOG_MAX }, (_, i) => ({ at: new Date(Date.now() - 1e9 + i).toISOString(), ip: '10.0.1.' + (i % 250), device: null, result: 'refused', reason: 'network', n: 1 }))))
  const t2 = await setup({ dir: t.dir })
  try { await call(t2.gw, 'POST', '/pair', { code: 'wrong', name: 'x' }) } finally { await t2.done() }
  const saved = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(saved.length, LOG_MAX, 'the oldest goes when a new one comes')
  assert.equal(saved.at(-1).reason, 'code'); assert.equal(saved[0].ip, '10.0.1.1')
})

test('Tailscale only: the Mac page setting refuses LAN peers (also an open connection), is logged and is kept', async () => {
  const net = { address: '127.0.0.1', netmask: '255.0.0.0' }
  assert.ok(allowed('127.0.0.5', '127.0.0.1', net) && !allowed('127.0.0.5', '127.0.0.1', net, true), 'LAN refused when on')
  assert.ok(allowed('100.101.1.2', '100.90.0.7', net, true), 'tailnet still allowed')
  assert.ok(!allowed('8.8.8.8', '100.90.0.7', net, true))
  const t = await setup()
  try {
    const port = await t.gw.listenAdmin(0)
    const d = await pairDevice(t.gw)
    const ws = await phoneWs(t.gw, d.token)
    assert.equal(t.gw.state().tailnetOnly, false, 'off by default')
    assert.equal((await adminCall(port, '/settings', { tailnetOnly: 'yes' })).status, 400)
    assert.equal((await adminCall(port, '/settings', {})).status, 400)
    const r = await adminCall(port, '/settings', { tailnetOnly: true })
    assert.equal(r.status, 200); assert.equal((await r.json()).tailnetOnly, true)
    await waitFor(() => ws.closed) // the open LAN socket closes at once
    await assert.rejects(call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + d.token }), 'a new LAN connection is refused')
    const e = t.gw.state().log[0]
    assert.deepEqual([e.result, e.reason, e.device], ['refused', 'tailnet-only', null])
    assert.equal(statSync(join(t.dir, 'settings.json')).mode & 0o777, 0o600)
    // Without the header (another web page) nothing changes.
    assert.equal((await fetch('http://127.0.0.1:' + port + '/settings', { method: 'POST', body: '{"tailnetOnly":false}' })).status, 404)
    assert.equal(t.gw.state().tailnetOnly, true)
  } finally { await t.done() }
  // A new gateway (dsh restart) keeps it; switching it off lets the LAN phone in again.
  const t2 = await setup({ dir: t.dir })
  try {
    assert.equal(t2.gw.state().tailnetOnly, true)
    await assert.rejects(call(t2.gw, 'GET', '/me', undefined, {}), 'still refused after a restart')
    const port = await t2.gw.listenAdmin(0)
    await adminCall(port, '/settings', { tailnetOnly: false })
    assert.equal((await call(t2.gw, 'GET', '/me', undefined, {})).status, 401, 'LAN reaches the gateway again')
  } finally { await t2.done() }
})

test('Tailscale only also stops the Bonjour advertisement (Mac name, port, fingerprint) on the local network', async () => {
  const ads = [] // each fake dns-sd process: its arguments and whether it was killed
  const spawn = (cmd, args) => { const p = Object.assign(new EventEmitter(), { cmd, args, killed: false, kill() { p.killed = true } }); ads.push(p); return p }
  const live = () => ads.filter(p => !p.killed)
  let net = { address: '127.0.0.1', netmask: '255.0.0.0' }
  const t = await setup({ bonjour: true, spawn, macName: 'Test Mac', netInfo: () => net, watchMs: 20 })
  try {
    assert.equal(live().length, 1, 'advertised while the option is off')
    assert.deepEqual([ads[0].cmd, ...ads[0].args], ['dns-sd', '-R', 'Test Mac', '_dshmobile._tcp', 'local', String(t.gw.port), 'fp=' + t.gw.fingerprint])
    const port = await t.gw.listenAdmin(0)
    assert.equal((await adminCall(port, '/settings', { tailnetOnly: true })).status, 200)
    assert.equal(live().length, 0, 'switching it on stops the advertisement at once')
    await adminCall(port, '/settings', { tailnetOnly: true })
    assert.equal(ads.length, 1, 'the same value again starts nothing')
    assert.equal((await adminCall(port, '/settings', { tailnetOnly: 'yes' })).status, 400)
    assert.equal(ads.length, 1, 'a bad body changes nothing')
    await adminCall(port, '/settings', { tailnetOnly: false })
    assert.equal(ads.length, 2); assert.equal(live().length, 1, 'switching it off advertises again')
    // A network change rebinds: the old advertisement goes, one for the new port comes.
    net = { address: '127.0.0.3', netmask: '255.0.0.0', bind: '127.0.0.1' }
    await waitFor(() => t.gw.state().running && t.gw.state().address === '127.0.0.3' && ads.length === 3)
    assert.equal(live().length, 1); assert.equal(live()[0].args[4], String(t.gw.port))
    await t.gw.stop()
    assert.equal(live().length, 0, 'stop ends it')
  } finally { await t.done() }
  // A new gateway (dsh restart) with the option on never advertises.
  writeFileSync(join(t.dir, 'settings.json'), JSON.stringify({ tailnetOnly: true }))
  const before = ads.length
  const t2 = await setup({ dir: t.dir, bonjour: true, spawn })
  try {
    assert.equal(t2.gw.state().running, true)
    assert.equal(ads.length, before, 'no advertisement at start while Tailscale only is on')
  } finally { await t2.done() }
})

test('LAN-only: clients outside the subnet are dropped at connect', async () => {
  const t = await setup({ netInfo: () => ({ address: '127.0.0.2', netmask: '255.255.255.255', bind: '127.0.0.1' }) })
  try {
    await assert.rejects(call(t.gw, 'POST', '/pair', { code: 'x', name: 'x' }, {}, 'any'))
  } finally { await t.done() }
})

test('network change rebinds and drops existing connections', async () => {
  let net = { address: '127.0.0.1', netmask: '255.0.0.0' }
  const t = await setup({ netInfo: () => net, watchMs: 20 })
  try {
    const { token } = await pairDevice(t.gw)
    const ws = await phoneWs(t.gw, token)
    net = { address: '127.0.0.3', netmask: '255.0.0.0', bind: '127.0.0.1' }
    await waitFor(() => ws.closed)
    await waitFor(() => t.gw.state().running && t.gw.state().address === '127.0.0.3')
  } finally { await t.done() }
})

test('events: no phone -> next; phone answers approval; first answer wins; host path hidden', async () => {
  const t = await setup()
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'e0', agentId: 'a', request: { toolName: 'bash' } })
    await waitFor(() => t.dsh.results.length === 1)
    assert.deepEqual(t.dsh.results[0], { clientId: 'up-1', eventId: 'e0', outcome: { kind: 'next' } })

    const { token } = await pairDevice(t.gw)
    const [p1, p2] = [await phoneWs(t.gw, token), await phoneWs(t.gw, token)]
    for (const p of [p1, p2]) { p.json({ type: 'open', streamId: 'ev', endpoint: '$events', payload: { args: {} } }); await waitFor(() => p.frames.length) }
    assert.deepEqual(p1.frames[0].value, { type: 'ready', clientId: 'mobile' })
    t.dsh.push({ type: 'emit', event: 'settings/secret', args: [1] }) // not allowlisted -> dropped
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'e1', agentId: 'a', request: { toolName: 'bash', reason: 'rm' } })
    await waitFor(() => p1.frames.length === 2 && p2.frames.length === 2)
    assert.equal(p1.frames[1].value.eventId, 'e1')

    const answer = value => rpc(t.gw, token, '$events/result', { clientId: 'mobile', eventId: 'e1', outcome: { kind: 'result', value } })
    const [a, b] = await Promise.all([answer('allowed-once'), answer('rejected')]) // concurrent answers
    assert.deepEqual([a.json.result.ok, b.json.result.ok].sort(), [false, true])
    await waitFor(() => t.dsh.results.length === 2)
    assert.equal(t.dsh.results[1].clientId, 'up-1')
    assert.equal(t.dsh.results[1].eventId, 'e1')
    await waitFor(() => p2.frames.some(f => f.value?.type === 'cancel'))
    // dsh-composer-plus's own event (green dots) goes to every phone on $events, like a forwarded dsh event.
    t.gw.emit('composer-plus/unread', [['s1']])
    for (const p of [p1, p2]) await waitFor(() => p.frames.some(f => f.value?.event === 'composer-plus/unread'))
    assert.deepEqual(p1.frames.find(f => f.value?.event === 'composer-plus/unread').value, { type: 'emit', event: 'composer-plus/unread', args: [['s1']] })
  } finally { await t.done() }
})

test('a question waits for a paired phone while Tether is closed; an approval does not', async () => {
  const t = await setup({ waterfallTimeoutMs: 100 })
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    const ask = id => t.dsh.push({ type: 'waterfall', event: 'user-questions/request', eventId: id, agentId: 'a', request: { questions: [{ id: 'x', question: 'Which branch?' }] } })
    ask('q0')
    await waitFor(() => t.dsh.results.length === 1)
    assert.deepEqual(t.dsh.results[0], { clientId: 'up-1', eventId: 'q0', outcome: { kind: 'next' } }, 'no paired phone: the desktop answers')

    const { token } = await pairDevice(t.gw)
    ask('q1') // Tether is closed and gets no pushes
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'a1', agentId: 'a', request: { toolName: 'bash' } })
    await waitFor(() => t.dsh.results.length === 2)
    assert.deepEqual(t.dsh.results[1].eventId, 'a1', 'the approval goes back to the desktop at once')
    await sleep(300) // longer than the approvals' time-out
    assert.equal(t.dsh.results.length, 2, 'the question has no time-out')

    // Tether opens: it gets the question; it closes again: the question still waits.
    let p = await phoneWs(t.gw, token)
    p.json({ type: 'open', streamId: 'ev', endpoint: '$events', payload: { args: {} } })
    await waitFor(() => p.frames.some(f => f.value?.eventId === 'q1'))
    p.close?.(); await waitFor(() => p.closed)
    await sleep(100)
    assert.equal(t.dsh.results.length, 2, 'the last phone left: the question stays for the phone')
    p = await phoneWs(t.gw, token)
    p.json({ type: 'open', streamId: 'ev', endpoint: '$events', payload: { args: {} } })
    await waitFor(() => p.frames.some(f => f.value?.eventId === 'q1'))
    const r = await rpc(t.gw, token, '$events/result', { clientId: 'mobile', eventId: 'q1', outcome: { kind: 'result', value: { answers: [] } } })
    assert.equal(r.json.result.ok, true)
    await waitFor(() => t.dsh.results.length === 3)
    assert.equal(t.dsh.results[2].eventId, 'q1')

    // The desktop answered first: dsh cancels it, and the phone drops its card.
    ask('q2')
    await waitFor(() => p.frames.some(f => f.value?.eventId === 'q2'))
    t.dsh.push({ type: 'cancel', eventId: 'q2' })
    await waitFor(() => p.frames.some(f => f.value?.type === 'cancel' && f.value.eventId === 'q2'))

    // The last paired phone is removed: no phone can answer, so the question goes back to the desktop.
    ask('q3')
    await waitFor(() => p.frames.some(f => f.value?.eventId === 'q3'))
    t.gw.revoke(t.gw.state().devices[0].id)
    await waitFor(() => t.dsh.results.length === 4)
    assert.deepEqual(t.dsh.results[3], { clientId: 'up-1', eventId: 'q3', outcome: { kind: 'next' } })
  } finally { await t.done() }
})

test('allow for this chat: the gateway allows a granted Auto Review ask itself; other approvals go to the phones', async () => {
  const t = await setup()
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    t.dsh.grants = { a: ['bash'] }
    const ask = (eventId, agentId, toolName, reason = 'Auto review denied tool "' + toolName + '": risky') =>
      t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId, agentId, request: { toolName, reason } })
    ask('g1', 'a', 'bash') // granted, no phone: allowed by the gateway
    await waitFor(() => t.dsh.results.length === 1)
    assert.deepEqual(t.dsh.results[0], { clientId: 'up-1', eventId: 'g1', outcome: { kind: 'result', value: 'allowed-once' } })
    const { token } = await pairDevice(t.gw)
    const p = await phoneWs(t.gw, token)
    p.json({ type: 'open', streamId: 'ev', endpoint: '$events', payload: { args: {} } }); await waitFor(() => p.frames.length)
    ask('g2', 'b', 'bash') // another chat: not granted there
    ask('g3', 'a', 'write') // another tool
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'g4', agentId: 'a', request: { toolName: 'bash', reason: 'The permission preset asks' } }) // not an Auto Review ask
    await waitFor(() => p.frames.length === 4)
    assert.deepEqual(p.frames.slice(1).map(f => f.value.eventId).sort(), ['g2', 'g3', 'g4'])
    assert.equal(t.dsh.results.length, 1, 'the phone decides those')
    ask('g5', 'a', 'bash') // granted, with a phone: still no prompt on the phone
    await waitFor(() => t.dsh.results.length === 2)
    assert.equal(t.dsh.results[1].eventId, 'g5'); assert.equal(p.frames.length, 4)
    t.dsh.grants = undefined // an older plugin without grants: every approval goes to the phone
    ask('g6', 'a', 'bash')
    await waitFor(() => p.frames.length === 5)
  } finally { await t.done() }
})

test('concurrency: many parallel RPCs and sockets from one device', async () => {
  const t = await setup()
  try {
    const { token } = await pairDevice(t.gw)
    const rs = await Promise.all(Array.from({ length: 60 }, () => rpc(t.gw, token, 'session/list')))
    assert.ok(rs.every(r => r.status === 200 && r.json.result.ok))
    const socks = await Promise.all(Array.from({ length: 8 }, () => phoneWs(t.gw, token)))
    socks.forEach((s, i) => s.json({ type: 'open', streamId: 'f' + i, endpoint: 'workspace/follow', payload: { args: {} } }))
    await waitFor(() => socks.every(s => s.frames.length === 1))
    assert.equal(t.dsh.rpcs.length, 60)
  } finally { await t.done() }
})

test('brute force: repeated bad auth blocks the IP', async () => {
  const t = await setup()
  try {
    const { token } = await pairDevice(t.gw)
    for (let i = 0; i < 10; i++) await rpc(t.gw, 'B'.repeat(43), 'session/list')
    assert.equal((await rpc(t.gw, token, 'session/list')).status, 429)
  } finally { await t.done() }
})

test('token: renews when half-expired, rejects when expired', async () => {
  const t = await setup()
  const opts = { dir: t.dir, upstreamUrl: () => t.dsh.url, port: 0, qr: false, bonjour: false, notify: false, tailscale: { installed: false, online: false, ip: null, name: null }, netInfo: loopback(() => ({ address: '127.0.0.1', netmask: '255.0.0.0' })) }
  const { token, deviceId } = await pairDevice(t.gw)
  await t.gw.close()
  const file = join(t.dir, 'devices.json')
  const restart = async days => {
    const devs = JSON.parse(readFileSync(file, 'utf8'))
    devs.find(d => d.id === deviceId).expiresAt = new Date(Date.now() + days * 864e5).toISOString()
    writeFileSync(file, JSON.stringify(devs))
    const gw = createGateway(opts); await gw.start(); return gw
  }
  let gw = await restart(1)
  try {
    const me = await call(gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + token })
    assert.equal(me.status, 200)
    assert.ok(Date.parse(me.json.expiresAt) - Date.now() > 20 * 864e5)
    assert.ok(Date.parse(JSON.parse(readFileSync(file, 'utf8')).find(d => d.id === deviceId).expiresAt) - Date.now() > 20 * 864e5)
    await gw.close()
    gw = await restart(-1)
    assert.equal((await call(gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + token })).status, 401)
  } finally { await gw.close(); t.dsh.close() }
})

// ---- Push (APNs): notifications while Tether is closed ----
test('push: hours rule as in Tether (past midnight, same time = all day, time zone)', async () => {
  const { inHours } = await import('../tether/gateway/server.mjs')
  const at = (iso) => new Date(iso)
  assert.equal(inHours(null, at('2026-11-05T03:00:00Z')), true, 'no hours: every hour')
  const day = { from: 9 * 60, to: 18 * 60, tz: 'UTC' }
  assert.equal(inHours(day, at('2026-11-05T08:59:00Z')), false); assert.equal(inHours(day, at('2026-11-05T09:00:00Z')), true)
  assert.equal(inHours(day, at('2026-11-05T17:59:00Z')), true); assert.equal(inHours(day, at('2026-11-05T18:00:00Z')), false, 'To is not inside')
  const night = { from: 22 * 60, to: 7 * 60, tz: 'UTC' }
  assert.equal(inHours(night, at('2026-11-05T23:30:00Z')), true); assert.equal(inHours(night, at('2026-11-05T06:59:00Z')), true, 'past midnight')
  assert.equal(inHours(night, at('2026-11-05T12:00:00Z')), false)
  assert.equal(inHours({ from: 600, to: 600, tz: 'UTC' }, at('2026-11-05T03:00:00Z')), true, 'the same time for both: all day')
  // The phone's time zone, not the Mac's: 09:00 in Istanbul (UTC+3) is 06:00 UTC.
  assert.equal(inHours({ from: 9 * 60, to: 10 * 60, tz: 'Europe/Istanbul' }, at('2026-11-05T06:30:00Z')), true)
  assert.equal(inHours({ from: 9 * 60, to: 10 * 60, tz: 'Bad/Zone' }, at('2026-11-05T12:00:00Z')), true, 'unknown zone: every hour')
})

test('push: a closed Tether gets approval, question, error and turn alerts through APNs; off and outside hours it gets none', async () => {
  const { createSecureServer } = await import('node:http2')
  const { generateKeyPairSync, verify } = await import('node:crypto')
  const { execFileSync } = await import('node:child_process')
  // A fake APNs: an HTTP/2 TLS server that records each request and answers 200 (or 410 for a token that left the iPhone).
  const tlsDir = mkdtempSync(join(tmpdir(), 'apns-'))
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(tlsDir, 'k.pem'), '-out', join(tlsDir, 'c.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' })
  const got = []
  const apnsServer = createSecureServer({ key: readFileSync(join(tlsDir, 'k.pem')), cert: readFileSync(join(tlsDir, 'c.pem')) }, (req, res) => {
    let b = ''
    req.on('data', d => b += d).on('end', () => {
      got.push({ path: req.headers[':path'], auth: req.headers.authorization, topic: req.headers['apns-topic'], type: req.headers['apns-push-type'], body: JSON.parse(b) })
      const gone = req.headers[':path'].endsWith('dead'.repeat(16))
      res.writeHead(gone ? 410 : 200, { 'content-type': 'application/json' }); res.end(gone ? JSON.stringify({ reason: 'Unregistered' }) : '')
    })
  })
  await new Promise(r => apnsServer.listen(0, '127.0.0.1', r))
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const prevTls = process.env.NODE_TLS_REJECT_UNAUTHORIZED
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0' // the fake APNs only; Apple's real server has a public certificate
  // The Host half names each chat (about): its title and project go into the alert under this Mac's name.
  const about = id => id === 'a' ? { chat: 'Login page', project: 'recipe-box' } : id === 's1' ? { chat: 'Search', project: undefined } : id === 'boom' ? (() => { throw new Error('x') })() : {}
  const t = await setup({ macName: 'Studio Mac', about, apns: { key: privateKey, keyId: 'KEY1234567', teamId: '9LYL5R6LS4', topic: 'com.furkancakir.dshmobile', origin: 'https://127.0.0.1:' + apnsServer.address().port } })
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    const { token } = await pairDevice(t.gw)
    const me = await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + token })
    assert.equal(me.json.push, true, '/me tells the phone that this Mac can push')
    const dev = 'ab'.repeat(32)
    const setPush = body => call(t.gw, 'POST', '/push', body, { authorization: 'Bearer ' + token })
    assert.equal((await setPush({ on: true, token: 'xyz', sandbox: true, hours: null })).status, 400, 'a token must be hex')
    assert.equal((await setPush({ on: true, token: dev, sandbox: true, hours: { from: 1, to: 2 } })).status, 400, 'hours need a time zone')
    assert.equal((await setPush({ on: true, token: dev, sandbox: true, hours: null })).status, 200)
    assert.equal(t.gw.state().devices[0].push, true); assert.equal(JSON.stringify(t.gw.state()).includes(dev), false, 'the device token stays off the Mac page')

    // No phone is connected (Tether is closed): the approval waits for the phone and goes out as a push.
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'p1', agentId: 'a', request: { toolName: 'bash' } })
    await waitFor(() => got.length === 1)
    assert.equal(got[0].path, '/3/device/' + dev); assert.equal(got[0].topic, 'com.furkancakir.dshmobile'); assert.equal(got[0].type, 'alert')
    assert.deepEqual(got[0].body.aps.alert, { title: 'bash' })
    assert.equal(t.dsh.results.length, 0, 'not answered "next" at once: the phone can still answer it')
    // The provider token: ES256, signed with the .p8 key, with the key id and the team id.
    const [h, c, s] = got[0].auth.replace(/^bearer /, '').split('.')
    assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url')), { alg: 'ES256', kid: 'KEY1234567' })
    assert.equal(JSON.parse(Buffer.from(c, 'base64url')).iss, '9LYL5R6LS4')
    assert.ok(verify('sha256', Buffer.from(h + '.' + c), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')))
    // The phone opens Tether from the push: it gets the waiting approval.
    const p = await phoneWs(t.gw, token)
    p.json({ type: 'open', streamId: 'ev', endpoint: '$events', payload: { args: {} } })
    await waitFor(() => p.frames.some(f => f.value?.eventId === 'p1'))
    p.close?.()

    t.dsh.push({ type: 'waterfall', event: 'user-questions/request', eventId: 'q1', agentId: 'a', request: { questions: [{ id: 'x', question: 'Which branch?' }] } })
    t.dsh.push({ type: 'emit', event: 'api-session/error', args: ['s1', 'Provider failed'] })
    t.gw.push('Turn finished', 'Fixed the login.\nTests pass.', 'a')
    await waitFor(() => got.length === 4)
    // dsh's events come over a socket, Turn finished from the Host at once: compare without the order (APNs keeps none).
    const byTitle = (a, b) => a.title.localeCompare(b.title)
    assert.deepEqual(got.slice(1).map(g => g.body.aps.alert).sort(byTitle), [
      { title: 'Fixed the login.' }, // the first line (pushText)
      { title: 'Provider failed' },
      { title: 'Which branch?' }])
    // An unknown chat and a long reply: no Mac name any more, the title is cut, the push still goes out.
    t.gw.push('Turn finished', '界'.repeat(5000), 'boom') // 3 bytes per character in UTF-8
    t.gw.push('Turn finished', 'done', 'gone-chat')
    await waitFor(() => got.length === 6)
    const last = got.slice(4).map(g => g.body.aps.alert).sort((a, b) => a.title.length - b.title.length)
    assert.deepEqual(last[0], { title: 'done' })
    assert.equal(last[1].title, '界'.repeat(160), 'a long reply is cut')
    assert.ok(got.every(g => Buffer.byteLength(JSON.stringify(g.body)) < 4096), 'under the APNs payload limit')

    // Outside the hours (an empty window of one minute that is never now): nothing.
    const now = new Date(), m = now.getUTCHours() * 60 + now.getUTCMinutes(), off = (m + 720) % 1440
    await setPush({ on: true, token: dev, sandbox: true, hours: { from: off, to: (off + 1) % 1440, tz: 'UTC' } })
    t.gw.push('Turn finished', 'quiet')
    // Switched off: nothing, and the token leaves the Mac.
    await setPush({ on: false })
    assert.equal(t.gw.state().devices[0].push, false); assert.equal(t.gw.state().devices[0].pushReason, undefined)
    // On in Tether, but iOS gave no token: the phone says why, the Mac page shows it (bounded).
    await setPush({ on: false, reason: 'no valid aps-environment entitlement ' + 'x'.repeat(300) })
    assert.match(t.gw.state().devices[0].pushReason, /^no valid aps-environment/); assert.equal(t.gw.state().devices[0].pushReason.length, 200)
    await setPush({ on: false })
    t.gw.push('Turn finished', 'off')
    await sleep(200)
    assert.equal(got.length, 6, 'no push outside the hours or while switched off')
    // A token that left the iPhone (410): the Mac forgets it.
    await setPush({ on: true, token: 'dead'.repeat(16), sandbox: true, hours: null })
    t.gw.push('Turn finished', 'gone')
    await waitFor(() => t.gw.state().devices[0].push === false)
    assert.equal(JSON.parse(readFileSync(join(t.dir, 'devices.json'), 'utf8'))[0].push.token, undefined, 'saved without the dead token')
    // The Mac page says why the last push failed (APNs' reason, no token), and that this Mac has a key.
    assert.equal(t.gw.state().pushKey, true)
    assert.equal(t.gw.state().devices[0].pushFail?.reason, 'Unregistered', 'the Mac page shows the failure')
    assert.equal(JSON.stringify(t.gw.state()).includes('dead'.repeat(16)), false, 'still no device token on the Mac page')
    // A push that APNs takes clears it.
    await setPush({ on: true, token: dev, sandbox: true, hours: null })
    t.gw.push('Turn finished', 'back')
    await waitFor(() => t.gw.state().devices[0].pushFail === undefined)
    await waitFor(() => t.gw.state().devices[0].pushes[0].result === 'accepted')
    assert.deepEqual(t.gw.state().devices[0].pushes.slice(0, 2).map(e => e.reason), [undefined, 'Unregistered'], 'the history keeps the failure')
  } finally {
    await t.done(); apnsServer.close()
    if (prevTls === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED; else process.env.NODE_TLS_REJECT_UNAUTHORIZED = prevTls
  }
})

test('push: Notifications only from Damon, plain text and the title is what happened (2026-11-24, 2026-12-07)', async () => {
  const { createSecureServer } = await import('node:http2')
  const { generateKeyPairSync } = await import('node:crypto')
  const { execFileSync } = await import('node:child_process')
  const tlsDir = mkdtempSync(join(tmpdir(), 'apns-'))
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(tlsDir, 'k.pem'), '-out', join(tlsDir, 'c.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' })
  const got = []
  const apnsServer = createSecureServer({ key: readFileSync(join(tlsDir, 'k.pem')), cert: readFileSync(join(tlsDir, 'c.pem')) }, (req, res) => {
    let b = ''
    req.on('data', d => b += d).on('end', () => { got.push({ path: req.headers[':path'], body: JSON.parse(b) }); res.writeHead(200); res.end() })
  })
  await new Promise(r => apnsServer.listen(0, '127.0.0.1', r))
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const prevTls = process.env.NODE_TLS_REJECT_UNAUTHORIZED
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0' // the fake APNs only
  // The Host half: `damon` says whether the chat is Damon's (undefined: this Mac has no Damon chat).
  const about = id => ({ d1: { chat: 'Damon', project: 'Damon', damon: true }, k1: { chat: 'Audit', project: 'Damon', damon: true, subagent: true }, w1: { chat: 'Fix login', project: 'acme-web', damon: false }, x1: { chat: 'Old chat', project: 'acme-web' } })[id] ?? {}
  let lang = 'tr'
  const t = await setup({ macName: 'Furkan MacBook Pro', about, lang: () => lang, apns: { key: privateKey, keyId: 'KEY1234567', teamId: '9LYL5R6LS4', topic: 'com.furkancakir.dshmobile', origin: 'https://127.0.0.1:' + apnsServer.address().port } })
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    const a = await pairDevice(t.gw, 'iPhone A'), b = await pairDevice(t.gw, 'iPhone B')
    const set = (who, body) => call(t.gw, 'POST', '/push', body, { authorization: 'Bearer ' + who.token })
    const tokA = 'aa'.repeat(32), tokB = 'bb'.repeat(32)
    assert.equal((await set(a, { on: true, token: tokA, sandbox: true, hours: null, damonOnly: 'yes' })).status, 400, 'damonOnly is a boolean')
    assert.equal((await set(a, { on: true, token: tokA, sandbox: true, hours: null, mac: 7 })).status, 400, 'mac is a string')
    assert.equal((await set(a, { on: true, token: tokA, sandbox: true, hours: null, mac: 'x'.repeat(201) })).status, 400, 'mac is bounded')
    // A: Damon only (the phone's default), its own name for this Mac. B: an older Tether (sends neither): Damon only too.
    assert.equal((await set(a, { on: true, token: tokA, sandbox: true, hours: null, damonOnly: true, mac: ' ev\u0007 ' })).status, 200)
    assert.equal((await set(b, { on: true, token: tokB, sandbox: true, hours: null })).status, 200)
    const to = tok => got.filter(g => g.path.endsWith(tok)).map(g => g.body.aps.alert)
    t.gw.push('Turn finished', 'Branch chat done.', 'w1')
    // A subagent of Damon: its failure is Damon's news (no second push); its approval needs you.
    t.gw.push('DSH error', 'Provider failed', 'k1')
    t.gw.push('Turn finished', '**Bitti:** [PR #12](https://x/pr/12) main\'e alındı.\n\n> [!DETAILS] Ayrıntılar\n> 14 test', 'd1')
    t.gw.push('Approval needed', 'mcp__aiproxy__bash', 'k1')
    await waitFor(() => got.length === 4)
    await sleep(100)
    const byTitle0 = (x, y) => x.title.localeCompare(y.title)
    assert.deepEqual(to(tokA).sort(byTitle0), [{ title: 'Bitti: PR #12 main\'e alındı.' }, { title: 'mcp__aiproxy__bash' }], 'Damon only: the branch chat and the subagent\'s error give no push; plain text; the title is what happened')
    assert.deepEqual(to(tokB).sort(byTitle0), [{ title: 'Bitti: PR #12 main\'e alındı.' }, { title: 'mcp__aiproxy__bash' }], 'an older Tether: Damon only too, no Mac name')
    // Switched off on A: every chat; a chat on a Mac without a Damon chat (damon undefined) always pushes.
    await set(a, { on: true, token: tokA, sandbox: true, hours: null, damonOnly: false, mac: 'ev' })
    got.length = 0
    t.gw.push('Approval needed', 'bash', 'w1')
    t.gw.push('DSH error', 'Provider failed', 'x1')
    t.gw.push('DSH error', 'Subagent failed', 'k1')
    await waitFor(() => got.length === 4)
    await sleep(100)
    const byTitle = (x, y) => x.title.localeCompare(y.title)
    assert.deepEqual(to(tokA).sort(byTitle), [{ title: 'bash' }, { title: 'Provider failed' }, { title: 'Subagent failed' }].sort(byTitle))
    assert.deepEqual(to(tokB), [{ title: 'Provider failed' }])
    // An approval block in Damon's reply; English when the Mac's language is not Turkish.
    lang = 'en'; got.length = 0
    t.gw.push('Turn finished', '```onay\nOnaylıyorum: acme-web main\'e alınsın, canlı değil.\n```', 'd1')
    await waitFor(() => got.length === 2)
    assert.deepEqual(to(tokA), [{ title: 'Approval waits' }])
    // The name and the switch stay with the pairing (devices.json), and the Mac page shows no token.
    const saved = JSON.parse(readFileSync(join(t.dir, 'devices.json'), 'utf8'))
    assert.deepEqual(saved.map(d => [d.push.mac, d.push.damonOnly]), [['ev', false], [undefined, undefined]])
    // A reminder (2026-12-15): the word Reminder above the reply, Tether's own sound, the reminder category and group.
    // A phone with Reminders off gets the usual alert.
    lang = 'tr'; got.length = 0
    assert.equal((await set(b, { on: true, token: tokB, sandbox: true, hours: null, reminders: 'no' })).status, 400, 'reminders is a boolean')
    await set(b, { on: true, token: tokB, sandbox: true, hours: null, reminders: false })
    t.gw.push('Reminder', '**Su iç** 💧', 'd1')
    await waitFor(() => got.length === 2)
    const body = tok => got.find(g => g.path.endsWith(tok)).body
    assert.deepEqual(body(tokA), { aps: { alert: { title: 'Hatırlatma', body: 'Su iç 💧' }, sound: 'reminder.caf', category: 'reminder', 'thread-id': 'reminder', 'relevance-score': 1 } })
    assert.deepEqual(body(tokB), { aps: { alert: { title: 'Su iç 💧' }, sound: 'default' } }, 'Reminders off: the usual alert')
    assert.equal(JSON.parse(readFileSync(join(t.dir, 'devices.json'), 'utf8'))[1].push.reminders, false, 'the switch stays with the pairing')
    // A reply with no plain text (only a code block): the reminder keeps its word, the usual alert says Turn finished.
    got.length = 0
    t.gw.push('Reminder', '```\nx\n```', 'd1')
    await waitFor(() => got.length === 2)
    assert.deepEqual(body(tokA).aps.alert, { title: 'Hatırlatma' })
    assert.deepEqual(body(tokB).aps.alert, { title: 'Tur tamamlandı' }, 'Reminders off, no text: the Turn finished word')
    // An English Mac; the Damon-only filter still applies (B gets no alert for another chat).
    lang = 'en'; got.length = 0
    t.gw.push('Reminder', 'Call the bank', 'w1')
    await waitFor(() => got.length === 1)
    await sleep(100)
    assert.deepEqual(got.map(g => g.body.aps.alert), [{ title: 'Reminder', body: 'Call the bank' }])
  } finally {
    await t.done(); apnsServer.close()
    if (prevTls === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED; else process.env.NODE_TLS_REJECT_UNAUTHORIZED = prevTls
  }
})

test('push: no APNs key means no push and asks go back to dsh at once, as before', async () => {
  const t = await setup()
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    const { token } = await pairDevice(t.gw)
    assert.equal((await call(t.gw, 'GET', '/me', undefined, { authorization: 'Bearer ' + token })).json.push, false)
    await call(t.gw, 'POST', '/push', { on: true, token: 'ab'.repeat(32), sandbox: true, hours: null }, { authorization: 'Bearer ' + token })
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'n1', agentId: 'a', request: { toolName: 'bash' } })
    await waitFor(() => t.dsh.results.length === 1)
    assert.deepEqual(t.dsh.results[0].outcome, { kind: 'next' }, 'without a key nothing waits for a phone')
    assert.equal(t.gw.state().pushKey, false, 'the Mac page knows that this Mac has no key')
  } finally { await t.done() }
})

/** A fake APNs (HTTP/2 with TLS). `answer(res)` answers each request, or keeps it. `opts`: the gateway's `apns` option. */
async function fakeApns(answer) {
  const { createSecureServer } = await import('node:http2')
  const { generateKeyPairSync } = await import('node:crypto')
  const { execFileSync } = await import('node:child_process')
  const tlsDir = mkdtempSync(join(tmpdir(), 'apns-')), sessions = new Set()
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(tlsDir, 'k.pem'), '-out', join(tlsDir, 'c.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' })
  const server = createSecureServer({ key: readFileSync(join(tlsDir, 'k.pem')), cert: readFileSync(join(tlsDir, 'c.pem')) }, (req, res) => { req.on('end', () => answer(res)).resume() })
  server.on('session', s => { sessions.add(s); s.on('error', () => {}).on('close', () => sessions.delete(s)) })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const prevTls = process.env.NODE_TLS_REJECT_UNAUTHORIZED
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0' // the fake APNs only
  return {
    opts: { key: generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, keyId: 'KEY1234567', teamId: '9LYL5R6LS4', topic: 'com.furkancakir.dshmobile', origin: 'https://127.0.0.1:' + server.address().port },
    close() {
      for (const s of sessions) s.destroy()
      server.close(); rmSync(tlsDir, { recursive: true })
      if (prevTls === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED; else process.env.NODE_TLS_REJECT_UNAUTHORIZED = prevTls
    },
  }
}
const respond = (res, status, reason) => { res.writeHead(status); res.end(reason ? JSON.stringify({ reason }) : '') }
const pushOn = (gw, phone, token) => call(gw, 'POST', '/push', { on: true, token, sandbox: true, hours: null }, { authorization: 'Bearer ' + phone.token })
const noTime = list => list.map(({ at, ...e }) => { assert.ok(Date.parse(at) > 0); return e })

test('push history: accepted, failed and unknown attempts stay after a later success and a restart, without any text or token', async () => {
  let mode = [200]
  const held = []
  const apple = await fakeApns(res => mode === 'hold' ? held.push(res) : respond(res, ...mode))
  const token = 'ab'.repeat(32), secret = 'Gizli yanit 4711'
  let t = await setup({ apns: apple.opts })
  const file = join(t.dir, 'pushes.json'), saved = () => JSON.parse(readFileSync(file, 'utf8'))
  const phone = () => t.gw.state().devices[0], newest = () => phone().pushes[0]
  try {
    const a = await pairDevice(t.gw, 'iPhone A')
    await pushOn(t.gw, a, token)
    assert.deepEqual(phone().pushes, [], 'no attempt yet')
    t.gw.push('Turn finished', secret, 'chat-4711')
    await waitFor(() => newest()?.result === 'accepted')
    mode = [410, 'Unregistered']
    t.gw.push('Approval needed', secret)
    await waitFor(() => newest().result === 'failed')
    assert.deepEqual(phone().pushFail, { reason: 'Unregistered', at: newest().at })
    // A later success clears the "last push failed" line, not the history.
    await pushOn(t.gw, a, token); mode = [200]
    t.gw.push('Reminder', secret)
    await waitFor(() => newest().kind === 'Reminder' && newest().result === 'accepted')
    assert.equal(phone().pushFail, undefined)
    assert.deepEqual(noTime(phone().pushes), [{ kind: 'Reminder', result: 'accepted' }, { kind: 'Approval needed', result: 'failed', status: 410, reason: 'Unregistered' }, { kind: 'Turn finished', result: 'accepted' }], 'newest first')
    // A title that is not in the list and an answer that repeats the device token: neither gets in.
    mode = [400, token]
    t.gw.push('Title ' + secret, secret)
    await waitFor(() => newest().result === 'failed')
    assert.deepEqual(noTime([newest()]), [{ kind: 'Other', result: 'failed', status: 400 }])
    assert.equal(phone().pushFail.reason, 'HTTP 400')
    // On disk as unknown before the answer comes. A lost connection leaves it unknown.
    mode = 'hold'
    t.gw.push('DSH error', secret)
    await waitFor(() => held.length === 1)
    assert.deepEqual(noTime(saved()[phone().id].slice(-1)), [{ kind: 'DSH error', result: 'unknown' }])
    assert.equal(phone().pushFail.reason, 'HTTP 400', 'an attempt that still waits is not the last result')
    held.pop().stream.session.destroy()
    await waitFor(() => phone().pushFail?.reason === 'no answer')
    assert.deepEqual(noTime([newest()]), [{ kind: 'DSH error', result: 'unknown' }])

    assert.equal(statSync(file).mode & 0o777, 0o600, 'owner-only')
    for (const s of [token, a.token, secret, 'chat-4711', 'KEY1234567', 'PRIVATE KEY'])
      for (const [where, text] of [['file', readFileSync(file, 'utf8')], ['page', JSON.stringify(t.gw.state())]]) assert.equal(text.includes(s), false, where + ': ' + s)

    // The gateway closes during a send. The next one reads the history, with this attempt as unknown.
    const before = phone().pushes
    t.gw.push('Watcher', secret)
    await waitFor(() => held.length === 1)
    await t.done()
    t = await setup({ dir: t.dir, apns: apple.opts })
    assert.deepEqual(noTime([newest()]), [{ kind: 'Watcher', result: 'unknown' }])
    assert.deepEqual(phone().pushes.slice(1), before)
    assert.equal(phone().pushFail.reason, 'no answer', 'the reason line survives the restart too')
    // The late answer reaches only the closed gateway: it must not bring back the phone that the new gateway removed.
    t.gw.revoke(phone().id)
    assert.deepEqual(saved(), {}, 'the history goes with the pairing')
    respond(held.pop(), 410, 'Unregistered')
    await sleep(200)
    assert.deepEqual(saved(), {})
    assert.deepEqual(JSON.parse(readFileSync(join(t.dir, 'devices.json'), 'utf8')), [])
  } finally { await t.done(); apple.close() }
})

test('push history: a removed phone stays removed, the list has a limit, and a bad file or a failed write stops nothing', async () => {
  let hold = true
  const held = []
  const apple = await fakeApns(res => hold ? held.push(res) : respond(res, 200))
  let t = await setup({ apns: apple.opts })
  const file = join(t.dir, 'pushes.json'), saved = () => JSON.parse(readFileSync(file, 'utf8'))
  const phone = () => t.gw.state().devices[0]
  try {
    const a = await pairDevice(t.gw, 'iPhone A'), b = await pairDevice(t.gw, 'iPhone B')
    await pushOn(t.gw, a, 'aa'.repeat(32)); await pushOn(t.gw, b, 'bb'.repeat(32))
    t.gw.push('Turn finished', 'x')
    await waitFor(() => held.length === 2)
    assert.deepEqual(Object.keys(saved()), [a.deviceId, b.deviceId], 'each phone has its own list')
    t.gw.revoke(a.deviceId)
    for (const res of held.splice(0)) respond(res, 200)
    await waitFor(() => phone().pushes[0].result === 'accepted')
    await sleep(100)
    assert.deepEqual(Object.keys(saved()), [b.deviceId], 'the late answer brings nothing back')
    assert.equal(saved()[b.deviceId][0].result, 'accepted')
    await t.done()

    // A longer list, an extra field and a phone that is not paired: cut, dropped, dropped.
    const old = Array.from({ length: PUSH_LOG_MAX + 10 }, (_, i) => ({ at: new Date(Date.now() - 1e9 + i * 1000).toISOString(), kind: 'Watcher', result: 'accepted', title: 'chat text' }))
    writeFileSync(file, JSON.stringify({ [b.deviceId]: old, gone: old }))
    hold = false
    t = await setup({ dir: t.dir, apns: apple.opts })
    assert.equal(phone().pushes.length, PUSH_LOG_MAX)
    assert.deepEqual(phone().pushes[0], { at: old.at(-1).at, kind: 'Watcher', result: 'accepted' })
    t.gw.push('Turn finished', 'x')
    await waitFor(() => phone().pushes[0].kind === 'Turn finished' && phone().pushes[0].result === 'accepted')
    assert.equal(phone().pushes.length, PUSH_LOG_MAX, 'the oldest goes when a new one comes')
    assert.deepEqual(Object.keys(saved()), [b.deviceId]); assert.equal(saved()[b.deviceId].length, PUSH_LOG_MAX)
    assert.equal(readFileSync(file, 'utf8').includes('chat text'), false)
    await t.done()

    const at = new Date().toISOString()
    for (const bad of ['{broken', '', '5', '[]', 'null', JSON.stringify({ [b.deviceId]: 'x' }), JSON.stringify({ [b.deviceId]: [null, 7, { at: 'x', result: 'accepted' }, { at, result: 'maybe' }, { at, result: 'failed', status: '410' }] })]) {
      writeFileSync(file, bad)
      const g = quietGateway(t.dir)
      try { assert.deepEqual(g.state().devices[0].pushes, [], bad) } finally { await g.close() }
    }
    // A folder in the place of the file: each write fails, and the push still goes out.
    rmSync(file); mkdirSync(file)
    t = await setup({ dir: t.dir, apns: apple.opts })
    t.gw.push('Turn finished', 'x')
    await waitFor(() => phone().pushes[0]?.result === 'accepted')
    assert.ok(statSync(file).isDirectory())
  } finally { await t.done(); apple.close() }
})

test('push history on the Mac page: time, kind and result; an open list stays open; an older gateway shows none', () => {
  // (The two tests after this one are the findings of the review of 2026-12-30.)
  // The page's own script with a small DOM. `innerHTML` reads back with <tbody>, as a browser gives it for a table.
  const els = new Map(), writes = {}
  let details = []
  const el = id => {
    let html = ''
    return { dataset: {}, get innerHTML() { return '<tbody>' + html + '</tbody>' }, set innerHTML(v) {
      html = v; writes[id] = (writes[id] ?? 0) + 1
      if (id === 'devices') details = [...v.matchAll(/<details data-push="([^"]*)"/g)].map(m => ({ dataset: { push: m[1] }, open: false, lastElementChild: { scrollTop: 0 } }))
    } }
  }
  const page = { location: { search: '' }, navigator: {}, setInterval() {}, setTimeout() {}, fetch: () => new Promise(() => {}), document: {
    documentElement: { classList: { contains: () => false } }, visibilityState: 'hidden', addEventListener() {},
    getElementById: id => els.get(id) ?? els.set(id, el(id)).get(id), querySelectorAll: q => q.endsWith('[open]') ? details.filter(d => d.open) : details } }
  runInNewContext(/<script>\n([\s\S]*)<\/script>/.exec(readFileSync(new URL('../tether/gateway/admin.html', import.meta.url), 'utf8'))[1], page)
  const at = new Date().toISOString()
  const show = (device, pushKey = true) => {
    page.render({ mac: 'Studio Mac', running: true, address: '192.168.1.2', port: 1, upstream: 'connected', tailscale: {}, tailnetOnly: false, log: [], code: null, pending: [], last: null, pushKey, devices: [{ id: 'p1', name: 'iPhone', push: true, connections: 0, ...device }] })
    return els.get('devices').innerHTML.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
  }
  const pushes = [{ at, kind: 'DSH error', result: 'unknown' }, { at, kind: 'Approval needed', result: 'failed', status: 410, reason: 'Unregistered' }, { at, kind: 'Turn finished', result: 'accepted' }]
  const text = show({ pushes, pushFail: { reason: 'no answer', at } })
  for (const part of ['Last push: no answer from Apple', 'Push history', 'does not prove that the iPhone showed', 'DSH error · Unknown: no answer from Apple', 'Approval needed · Failed: 410 Unregistered', 'Turn finished · Accepted by Apple']) assert.ok(text.includes(part), part + ' in ' + text)
  assert.equal(details[0].open, false, 'closed at first')
  // The same state each second writes nothing; a new attempt writes the table and keeps the open list at its place.
  show({ pushes, pushFail: { reason: 'no answer', at } })
  assert.equal(writes.devices, 1)
  details[0].open = true; details[0].lastElementChild.scrollTop = 40
  show({ pushes: [{ at, kind: 'Watcher', result: 'accepted' }, ...pushes] })
  assert.equal(writes.devices, 2); assert.equal(details[0].open, true); assert.equal(details[0].lastElementChild.scrollTop, 40)
  assert.match(show({ pushes: [] }), /Push history No push attempts yet\./)
  assert.doesNotMatch(show({ pushes: [] }, false), /Push history/, 'no key and no attempts: nothing to show')
  assert.match(show({ pushFail: { reason: 'Unregistered', at } }), /Last push failed: Unregistered/)
  assert.doesNotMatch(show({ pushFail: { reason: 'Unregistered', at } }), /Push history/, 'a gateway from before a dsh restart')
  show({ name: '<img src=x>', pushes: [{ at, kind: '<img src=y>', result: 'failed', status: '<img src=z>' }] })
  assert.equal(els.get('devices').innerHTML.includes('<img'), false, 'every value is escaped')
})

test('push history: a connection that stops during its TLS start ends as no answer after the time limit', async () => {
  const { createServer: createTcp } = await import('node:net')
  const sockets = []
  const silent = createTcp(s => { sockets.push(s.on('error', () => {})) }) // accepts, then never answers the TLS hello
  await new Promise(r => silent.listen(0, '127.0.0.1', r))
  const apple = await fakeApns(res => respond(res, 200))
  const t = await setup({ apns: { ...apple.opts, origin: 'https://127.0.0.1:' + silent.address().port, timeoutMs: 200 } })
  try {
    await pushOn(t.gw, await pairDevice(t.gw), 'ab'.repeat(32))
    t.gw.push('Turn finished', 'x')
    await waitFor(() => t.gw.state().devices[0].pushFail?.reason === 'no answer')
    assert.equal(sockets.length, 1, 'the connection was open')
    assert.deepEqual(noTime(t.gw.state().devices[0].pushes), [{ kind: 'Turn finished', result: 'unknown' }])
  } finally { await t.done(); for (const s of sockets) s.destroy(); silent.close(); apple.close() }
})

test('push history: a gateway that closes while it reads the grants of an approval sends no push', async () => {
  let sent = 0
  const apple = await fakeApns(res => { sent++; respond(res, 200) })
  const t = await setup({ apns: apple.opts, waterfallTimeoutMs: 100 })
  try {
    await waitFor(() => t.gw.state().upstream === 'connected')
    await pushOn(t.gw, await pairDevice(t.gw), 'ab'.repeat(32))
    t.gw.push('Turn finished', 'x')
    await waitFor(() => t.gw.state().devices[0].pushes[0].result === 'accepted')
    t.dsh.hang = 'grants'
    t.dsh.push({ type: 'waterfall', event: 'approval/request', eventId: 'late', agentId: 'a', request: { toolName: 'bash' } })
    await waitFor(() => t.dsh.hungRes)
    await t.gw.close()
    respond(t.dsh.hungRes, 200)
    // No event marks "no push": the closed gateway drops the approval without an answer. A push needs a few ms here.
    await sleep(300)
    assert.equal(sent, 1, 'only the push from before the close')
    assert.equal(JSON.parse(readFileSync(join(t.dir, 'pushes.json'), 'utf8'))[t.gw.state().devices[0].id].length, 1)
  } finally { await t.done(); apple.close() }
})
