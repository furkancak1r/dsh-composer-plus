// Tether gateway: LAN-only HTTPS/WSS front door for the DeepSeek Harness host running on this Mac.
// It runs in dsh-composer-plus's Host half while Mobile connect is on (see index.js). Phones talk to it; it talks to
// DSH on 127.0.0.1 with the host's own auth cookie.
import { createServer as createHttps, request as httpsRequest } from 'node:https'
import { Agent as HttpAgent, createServer as createHttp, request as httpRequest } from 'node:http'
import { connect as tlsConnect } from 'node:tls'
import { connect as h2Connect } from 'node:http2'
import { pipeline, Readable } from 'node:stream'
import { createHash, createPrivateKey, randomBytes, randomUUID, sign as cryptoSign, timingSafeEqual, X509Certificate } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { homedir, hostname, networkInterfaces } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const TOKEN_TTL = 30 * 864e5
const MAX_BODY = 96 << 20
/** Access log: at most this many entries on disk; the same attempt again within LOG_MERGE_MS counts up one entry. */
export const LOG_MAX = 200
const LOG_MERGE_MS = 60e3
/** Push history: at most this many attempts for each iPhone, on disk and on the Mac page. */
export const PUSH_LOG_MAX = 50
/** A JSON file written owner-only and replaced atomically (a crash never leaves half a file). */
const saveJson = (file, data) => { const tmp = file + '.' + process.pid + '.tmp'; writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 }); renameSync(tmp, file) }
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')) ?? fallback } catch { return fallback } }

/** The name the phone shows for this Mac in its Mac picker: the Mac's own "Computer Name", else the host name. */
export function macName(read = () => execFileSync('scutil', ['--get', 'ComputerName'], { encoding: 'utf8', timeout: 2000 })) {
  let n = ''
  try { n = String(read()).trim() } catch {}
  if (!n) n = hostname().replace(/\.local$/i, '')
  return n.replace(/[\u0000-\u001f]/g, '').slice(0, 64) || 'Mac'
}

// Allowlisted DSH remote methods. Everything else is 403.
export const RPC = new Set([
  'session/list', 'session/page', 'session/create', 'session/rename', 'session/prompt', 'session/cancel',
  'session/fork', 'session/search', 'session/selectModel', 'session/updateQueue', 'session/attachment',
  'session/projections', 'session/modelCatalog',
  'workspace/archiveSession', 'workspace/unarchiveSession', 'workspace/pinSession', 'workspace/unpinSession',
  'goals/get', 'goals/create', 'goals/edit', 'goals/pause', 'goals/resume', 'goals/complete', 'goals/clear',
  'userQuestions/answer',
  'agentPresets/list', 'agentPresets/select', 'permissionPresets/catalog', 'fileUploads/upload',
  'commands/list', 'commands/execute',
])
/** Methods with a new name in a later dsh. The phone and `RPC` keep the old name, the only one that older dsh has. The new
 * one takes the same request and gives the same answer; the phone cannot call it by that name. `models/catalog`: dsh 0.3;
 * `session/events`: dsh 0.4 has only this one. */
const RENAMED = new Map([['session/modelCatalog', 'models/catalog'], ['session/page', 'session/events']])
export const STREAMS = new Set(['session/follow', 'session/control', 'workspace/follow', 'userQuestions/attachWait'])
/** dsh-composer-plus routes the phone may call, with their methods: `/plus/<name>` → dsh `/api/composer-plus.<name>`.
 * Only the chat-level features; never the switches (`{on}`), the updater, the screenshots or the Mobile connect route,
 * so a phone cannot turn features off, install code or open ports. */
export const PLUS = new Map([
  ['changes', ['GET']], ['diff', ['GET']], ['file-chats', ['GET']], ['graph', ['GET']], ['continue', ['POST']], ['grants', ['GET', 'POST']],
  ['rollback', ['GET', 'POST']], ['delete-chat', ['POST']], ['ideas', ['POST']], ['later', ['GET', 'POST']], ['idea-history', ['GET', 'POST']],
  ['queue-move', ['POST']], ['queue-edit', ['POST']], ['branches', ['GET']], ['predict', ['POST']], ['complete', ['POST']], ['improve', ['POST']], ['unread', ['GET', 'POST']],
  ['worktrees', ['GET', 'POST']], ['new-session-workspace', ['POST']], ['memory-edit', ['GET', 'POST']], ['memory-history', ['GET', 'POST']], ['memory-export', ['POST']], ['memory-copy', ['GET', 'POST']], ['memory-stale', ['GET']], ['memory-chat', ['GET', 'POST']], ['memory-suggest', ['POST']], ['handoff', ['POST']], ['context', ['GET']],
  ['board', ['GET']], ['board-chats', ['GET', 'POST']], ['board-progress', ['GET']], ['secret-answer', ['GET', 'POST']], ['side-chat', ['GET', 'POST']],
  ['issue-report', ['POST']], ['assistant', ['GET']], ['assistant-status', ['GET']], ['assistant-todos', ['GET']],
  // An image of a Damon reply by its reference (chat, reply seq, index), never by a path: the Host reads the reply.
  ['reply-image', ['GET']],
])
/** Allow for this chat: an Auto Review ask (`approval/request` with this reason) for a tool that the chat granted. */
export const AUTO_REVIEW_ASK = 'Auto review denied tool '
export const isGrantedAsk = (v, grants) => v.event === 'approval/request' && typeof v.request?.reason === 'string'
  && v.request.reason.startsWith(AUTO_REVIEW_ASK) && typeof v.request.toolName === 'string' && typeof v.agentId === 'string'
  && Array.isArray(grants?.[v.agentId]) && grants[v.agentId].includes(v.request.toolName)
/** A switch body (`{on: true|false}`) or a setting (`{model}`, the grant time `{ttlMs}`) changes the Mac for every device:
 * the phone never sends one. */
const isSwitch = b => Object.hasOwn(b, 'on') || Object.hasOwn(b, 'model') || Object.hasOwn(b, 'ttlMs')
export const EVENTS = new Set([
  'agent-preset/selected', 'approval/request', 'api-session/activity', 'api-session/added', 'api-session/error',
  'api-session/removed', 'api-session/status', 'commands/change', 'goal/activation-changed',
  'permission-presets/catalog-changed', 'user-questions/request',
])

/** The QR / paste text: a tether:// link, so the iPhone Camera app offers "Open in Tether" (raw JSON only offered a web
 * search). Tether still accepts the old JSON text. Opening the link never pairs by itself: the app asks first. */
export function pairLink({ host, port, fp, code, mac, ts }) {
  const q = new URLSearchParams({ v: '1', host: String(host ?? ''), port: String(port), fp, code })
  if (mac) q.set('mac', mac)
  if (ts) q.set('ts', ts)
  return 'tether://pair?' + String(q).replace(/\+/g, '%20') // URLSearchParams writes a space as '+'; iOS URL parsing reads '+' as '+'
}

const sha = s => createHash('sha256').update(s).digest('hex')
const safeEq = (a, b) => timingSafeEqual(Buffer.from(sha(a), 'hex'), Buffer.from(sha(b), 'hex'))
const ip4 = s => s.split('.').reduce((n, o) => (n << 8) + Number(o), 0) >>> 0
export const inSubnet = (ip, address, netmask) => {
  ip = String(ip).replace(/^::ffff:/, '')
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return false
  const m = ip4(netmask)
  return ((ip4(ip) & m) >>> 0) === ((ip4(address) & m) >>> 0)
}
export const normFp = s => String(s).replace(/[^0-9a-f]/gi, '').toLowerCase()
// Tailscale's address space: 100.64.0.0/10 (CGNAT) and fd7a:115c:a1e0::/48.
export const isTailnet = ip => {
  ip = String(ip).replace(/^::ffff:/i, '').toLowerCase()
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return inSubnet(ip, '100.64.0.0', '255.192.0.0')
  return /^fd7a:115c:a1e0:/.test(ip)
}
// Accept LAN peers that reached us on the LAN address, or tailnet peers that reached us on our tailnet address.
// `tailnetOnly` (the Mac page's "Tailscale only"): tailnet peers only, so nobody on a shared Wi-Fi reaches the gateway.
export const allowed = (remote, local, net, tailnetOnly = false) =>
  (!tailnetOnly && inSubnet(remote, net.address, net.netmask) && String(local).replace(/^::ffff:/i, '') === net.address) ||
  (isTailnet(remote) && isTailnet(local))
const TS_BINS = ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']
export function tailscaleInfo(bins = TS_BINS) {
  return new Promise(ok => {
    const next = i => {
      if (i >= bins.length) return ok({ installed: false, online: false, ip: null, name: null })
      // The Mac app's binary acts as the CLI only with TERM or TAILSCALE_BE_CLI set. dsh opened from the Dock has no TERM:
      // the binary then prints "The Tailscale GUI failed to start", the status reads as offline and the QR gets no tailnet address.
      execFile(bins[i], ['status', '--json'], { timeout: 3000, maxBuffer: 8 << 20, env: { ...process.env, TAILSCALE_BE_CLI: '1' } }, (err, out) => {
        if (err?.code === 'ENOENT') return next(i + 1)
        let j = null
        try { j = JSON.parse(out) } catch {}
        const self = j?.Self ?? {}
        ok({
          installed: true, online: j?.BackendState === 'Running',
          ip: (self.TailscaleIPs ?? []).find(a => /^\d+\.\d+\.\d+\.\d+$/.test(a) && isTailnet(a)) ?? null,
          name: self.DNSName ? String(self.DNSName).replace(/\.$/, '') : null,
        })
      })
    }
    next(0)
  })
}

/** The request target as a URL, or undefined: `new URL('//', base)` throws, and a throw before the token check would stop
 * the dsh Host process (dsh's fail-loud handler exits on an unhandled rejection; security review 5). */
const urlOf = (req) => { try { return new URL(req.url, 'https://x') } catch { return undefined } }
function reply(res, status, obj) {
  if (res.headersSent || res.destroyed) return
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(obj))
}
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** A message of the relay as a page: in the middle of the window, in dsh's light or dark colors, with no script.
 * `retry`: the label of a link that loads the same address again (for a computer that was asleep). */
function messagePage(title, hint, retry) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)}</title><style>
:root{color-scheme:light dark;--bg:#fff;--fg:#0f1115;--sub:#61666b;--line:rgba(0,0,0,.12)}
@media (prefers-color-scheme:dark){:root{--bg:#151517;--fg:#f9fafb;--sub:#cfd3d6;--line:rgba(255,255,255,.16)}}
html,body{height:100%;margin:0}
body{display:grid;place-items:center;padding:24px;box-sizing:border-box;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
main{max-width:420px;text-align:center}
svg{color:var(--sub)}
h1{font-size:17px;font-weight:600;line-height:1.35;margin:12px 0 6px}
p{margin:0;color:var(--sub)}
a{display:inline-block;margin-top:20px;padding:6px 16px;border:.5px solid var(--line);border-radius:8px;background:rgba(127,127,127,.12);color:var(--fg);font-size:13px;font-weight:500;text-decoration:none}
a:hover{background:rgba(127,127,127,.2)}
</style></head><body><main>
<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/></svg>
<h1>${escHtml(title)}</h1>${hint ? `<p>${escHtml(hint)}</p>` : ''}${retry ? `<a href="">${escHtml(retry)}</a>` : ''}
</main></body></html>`
}
function readBody(req, max) {
  return new Promise((ok, bad) => {
    const parts = []; let n = 0
    req.on('data', d => { n += d.length; if (n > max) { bad(new Error('body too large')); req.destroy() } else parts.push(d) })
    req.on('end', () => ok(Buffer.concat(parts).toString()))
    req.on('error', bad)
  })
}

// ---- Minimal RFC 6455 framing: text, ping/pong, close. Binary frames close with 1003. Clients mask. ----
export function wsWrap(socket, client, head = Buffer.alloc(0), maxBytes = MAX_BODY) {
  let buf = head, frags = [], fragBytes = 0, closed = false
  const w = { socket, onText() {}, onClose() {}, lastSeen: Date.now() }
  const frame = (op, data = Buffer.alloc(0)) => {
    if (socket.destroyed) return
    const len = data.length, m = client ? 0x80 : 0, parts = []
    if (len < 126) parts.push(Buffer.from([0x80 | op, m | len]))
    else if (len < 65536) parts.push(Buffer.from([0x80 | op, m | 126, len >> 8, len & 255]))
    else { const h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = m | 127; h.writeBigUInt64BE(BigInt(len), 2); parts.push(h) }
    if (client) {
      const key = randomBytes(4); data = Buffer.from(data)
      for (let i = 0; i < len; i++) data[i] ^= key[i & 3]
      parts.push(key)
    }
    parts.push(data)
    socket.write(Buffer.concat(parts))
  }
  w.send = text => { if (!closed) frame(1, Buffer.from(text)) }
  w.ping = () => { if (!closed) frame(9) }
  w.close = (code = 1000) => {
    if (closed) return
    closed = true
    const b = Buffer.alloc(2); b.writeUInt16BE(code); frame(8, b)
    socket.end()
    setTimeout(() => socket.destroy(), 1000).unref()
  }
  const parse = () => {
    while (buf.length >= 2 && !closed) {
      const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80
      let len = buf[1] & 127, off = 2
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4 }
      else if (len === 127) {
        if (buf.length < 10) return
        const big = buf.readBigUInt64BE(2)
        if (big > BigInt(maxBytes)) return w.close(1009)
        len = Number(big); off = 10
      }
      if (len > maxBytes) return w.close(1009)
      if (!masked === !client) return w.close(1002) // server frames unmasked, client frames masked
      const keyOff = off
      if (masked) off += 4
      if (buf.length < off + len) return
      let data = buf.subarray(off, off + len)
      if (masked) { data = Buffer.from(data); for (let i = 0; i < len; i++) data[i] ^= buf[keyOff + (i & 3)] }
      buf = buf.subarray(off + len)
      if (op === 8) return w.close()
      if (op === 9) { frame(10, data); continue }
      if (op === 10) continue
      if (op !== 1 && op !== 0) return w.close(1003)
      if (op === 0 && !frags.length) return w.close(1002)
      frags.push(data); fragBytes += len
      if (fragBytes > maxBytes) return w.close(1009)
      if (fin) { const text = Buffer.concat(frags).toString(); frags = []; fragBytes = 0; w.onText(text) }
    }
  }
  socket.on('data', d => { w.lastSeen = Date.now(); buf = buf.length ? Buffer.concat([buf, d]) : d; parse() })
  socket.on('close', () => { closed = true; w.onClose() })
  socket.on('error', () => {})
  if (buf.length) queueMicrotask(parse)
  return w
}
export function acceptWs(req, socket, head) {
  const key = req.headers['sec-websocket-key']
  if (String(req.headers.upgrade).toLowerCase() !== 'websocket' || !key) { socket.destroy(); return }
  const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n')
  return wsWrap(socket, false, head)
}
export function wsConnect(url, headers = {}, tls = {}) {
  return new Promise((ok, bad) => {
    const u = new URL(url), secure = u.protocol === 'wss:'
    u.protocol = secure ? 'https:' : 'http:'
    const req = (secure ? httpsRequest : httpRequest)(u, {
      ...tls, agent: false,
      headers: { ...headers, Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': randomBytes(16).toString('base64') },
    })
    req.on('upgrade', (res, socket, head) => ok(wsWrap(socket, true, head)))
    req.on('response', res => { res.resume(); bad(Object.assign(new Error('websocket upgrade failed: ' + res.statusCode), { status: res.statusCode })) })
    req.on('error', bad)
    req.end()
  })
}

// ---- Remote computers: one HTTP hop that streams a request (and a WebSocket upgrade) to the next hop. ----
/** Request headers that a hop sets itself: the next hop never sees the caller's. */
const HOP_DROP = new Set(['host', 'origin', 'cookie', 'authorization', 'sec-fetch-site', 'x-composer-plus-via', 'connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'te', 'trailer', 'upgrade'])
/** The caller's headers without `HOP_DROP`, plus `set`. A header the caller sent twice keeps its values. */
export function hopHeaders(headers, set = {}) {
  const out = {}
  for (const [k, v] of Object.entries(headers)) if (!HOP_DROP.has(k.toLowerCase()) && v !== undefined) out[k] = v
  return { ...out, ...set }
}
/** An absolute `location` of the next hop becomes a path, so a redirect stays on the hop that the browser uses. */
export const relativeLocation = (loc) => {
  if (typeof loc !== 'string' || !/^[a-z][a-z0-9+.-]*:\/\//i.test(loc)) return loc
  try { const u = new URL(loc); return u.pathname + u.search + u.hash } catch { return '/' }
}
/** Streams `req` to the next hop and its answer back. `opts`: node http request options of the next hop (with its
 * headers). The answer loses `set-cookie` unless `keepCookies`, and an absolute `location` becomes a path. */
function pipeHttp(req, res, opts, { keepCookies = false, bodiless = false, onStatus, onError = (r) => reply(r, 502, { error: 'computer unavailable' }) } = {}) {
  return new Promise((done) => {
    const up = httpRequest({ ...opts, method: req.method, path: req.url }, (u) => {
      // `onStatus` returns 'skip': this answer is dropped and the caller tries again (nothing is written yet).
      if (onStatus?.(u.statusCode) === 'skip') { u.resume(); u.on('end', done); u.on('error', done); return }
      const h = { ...u.headers }
      if (!keepCookies) delete h['set-cookie']
      if (h.location) h.location = relativeLocation(h.location)
      delete h.connection; delete h['keep-alive']; delete h['transfer-encoding']
      if (!res.headersSent && !res.destroyed) res.writeHead(u.statusCode, h)
      u.pipe(res)
      u.on('end', done); u.on('error', () => { res.destroy(); done() })
    })
    up.on('error', () => { if (!res.headersSent) onError(res); else res.destroy(); done() })
    // The caller went away: stop the next hop too (a stopped download, a closed tab).
    res.on('close', () => { if (!res.writableFinished) up.destroy() })
    // `bodiless`: a GET or HEAD tried again after a failed first hop; its request stream has ended already.
    if (bodiless) up.end(); else req.pipe(up)
  })
}
/** The pairing link of Remote computers (pasted on the other Mac): `dsh-computer://pair?v=1&host&port&fp&code&mac`. */
export function computerLink({ host, port, fp, code, mac }) {
  const q = new URLSearchParams({ v: '1', host: String(host ?? ''), port: String(port), fp, code })
  if (mac) q.set('mac', mac)
  return 'dsh-computer://pair?' + String(q).replace(/\+/g, '%20')
}
const isLoopback4 = (h) => /^127\.\d+\.\d+\.\d+$/.test(h)
/** A pasted pairing link, checked: a Tailscale IPv4 address (or loopback, for one Mac), a port, a SHA-256 fingerprint and
 * a code. Anything else is null, so a link never points the relay at the internet or at the local network. */
export function parseComputerLink(text) {
  let u
  try { u = new URL(String(text ?? '').trim()) } catch { return null }
  if (u.protocol !== 'dsh-computer:' || u.hostname !== 'pair') return null
  const q = u.searchParams, host = q.get('host') ?? '', port = Number(q.get('port')), fp = normFp(q.get('fp') ?? ''), code = q.get('code') ?? ''
  if (q.get('v') !== '1' || !/^\d+\.\d+\.\d+\.\d+$/.test(host) || !(isTailnet(host) || isLoopback4(host))) return null
  if (!Number.isInteger(port) || port < 1 || port > 65535 || fp.length !== 64 || code.length < 1 || code.length > 128) return null
  const mac = String(q.get('mac') ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 64)
  return { host, port, fp, code, ...(mac ? { mac } : {}) }
}
/** A WebSocket upgrade through one hop: the raw handshake goes to the next hop, then the two sockets are joined. */
function pipeUpgrade(req, socket, head, opts) {
  const up = httpRequest({ ...opts, method: req.method, path: req.url, headers: { ...opts.headers, connection: 'Upgrade', upgrade: req.headers.upgrade ?? 'websocket' } })
  up.on('upgrade', (u, upSock, upHead) => {
    const lines = [`HTTP/1.1 101 ${u.statusMessage || 'Switching Protocols'}`]
    for (let i = 0; i < u.rawHeaders.length; i += 2) if (u.rawHeaders[i].toLowerCase() !== 'set-cookie') lines.push(`${u.rawHeaders[i]}: ${u.rawHeaders[i + 1]}`)
    socket.write(lines.join('\r\n') + '\r\n\r\n')
    if (upHead?.length) socket.write(upHead)
    if (head?.length) upSock.write(head)
    upSock.pipe(socket); socket.pipe(upSock)
    const end = () => { upSock.destroy(); socket.destroy() }
    upSock.on('error', end); socket.on('error', end); upSock.on('close', end); socket.on('close', end)
  })
  up.on('response', (u) => { u.resume(); socket.end(`HTTP/1.1 ${u.statusCode} ${u.statusMessage}\r\nConnection: close\r\n\r\n`) })
  up.on('error', () => socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n'))
  socket.on('error', () => up.destroy())
  up.end()
}

/** The paths that the relay answers itself (never sent to the computer): the other Mac's page asks which computers this
 * Mac has (`opener`) and switches this Mac's window to one of them (`switch`). */
export const RELAY_OWN = '/__composer-plus/'
/** Remote computers, the Mac that opens: one loopback port per paired computer. dsh's window (a `<webview>` on desktop, an
 * iframe on dsh web) gets a one-time ticket URL; the ticket becomes this port's own cookie. Each request then goes to the
 * computer over TLS that must show the pinned certificate (checked before one byte goes out), with the computer's token.
 * `peer`: `{ opener(), signal(event) }` of this Mac, for the paths under `RELAY_OWN`. */
export function createRelay({ host, port, fp, token, ticketTtlMs = 60e3, onUnauthorized, connectTimeoutMs = 5000, frameAncestors = [], peer }) {
  const pin = normFp(fp)
  const tickets = new Map() // one-time ticket → expiry
  const cookieValue = randomBytes(32).toString('base64url')
  let server, own
  let fail = null // the last reason that the computer did not answer (shown on the page)
  // The "does not answer" page in dsh's UI language (`setTexts`, from the client at each open); English until then.
  const UNREACHABLE = { unreachable: 'This computer does not answer over Tailscale.', unreachableHint: 'Make sure that it is awake and that Tailscale is on.', retry: 'Try again' }
  let texts = UNREACHABLE
  // A pinned TLS socket to the computer. Kept alive between requests, one pool per relay.
  const connectPinned = (_o, callback) => {
    let called = false // one answer per socket: a time-out, a pin check or an error, whichever comes first
    const cb = (e, s) => { if (!called) { called = true; callback(e, s) } }
    // Self-signed certificate: no CA can vouch for it, so the pin below (the fingerprint from the pairing link) is the check,
    // and nothing goes out before it (test/computers.test.mjs "gets no byte").
    const s = tlsConnect({ host, port, rejectUnauthorized: false, ALPNProtocols: ['http/1.1'] }) // nosemgrep: problem-based-packs.insecure-transport.js-node.bypass-tls-verification.bypass-tls-verification
    const timer = setTimeout(() => { fail = 'unreachable'; s.destroy(); cb(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })) }, connectTimeoutMs)
    s.once('secureConnect', () => {
      clearTimeout(timer)
      if (normFp(s.getPeerCertificate().fingerprint256 ?? '') !== pin) { fail = 'pin'; s.destroy(); return cb(Object.assign(new Error('certificate pin mismatch'), { code: 'EPIN' })) }
      fail = null; cb(null, s)
    })
    s.on('error', (e) => { clearTimeout(timer); if (fail !== 'pin') fail = 'unreachable'; cb(e) })
  }
  class PinnedAgent extends HttpAgent { createConnection(o, cb) { connectPinned(o, cb) } }
  const agent = new PinnedAgent({ keepAlive: true, maxSockets: 32 })
  const cookieName = () => 'cp-computer-' + own
  const hasCookie = (req) => String(req.headers.cookie ?? '').split(';').some((c) => c.trim() === `${cookieName()}=${cookieValue}`)
  // Only the page of this port: its own Host, an Origin of this port (when the browser sends one), no cross-site request.
  // One exception: dsh's own page (another loopback port, so "same-site") opens this port in its Browser tab, which is a
  // navigation to `/` (the ticket, then its redirect). A navigation cannot read the answer, and the page may be framed
  // only by dsh (`frame-ancestors` below), so another local page gets nothing from it.
  const trusted = (req) => {
    if (req.headers.host !== `127.0.0.1:${own}`) return false
    const origin = req.headers.origin
    if (origin !== undefined && origin !== `http://127.0.0.1:${own}`) return false
    const site = req.headers['sec-fetch-site']
    if (site === 'same-site') return req.method === 'GET' && req.headers['sec-fetch-mode'] === 'navigate' && urlOf(req)?.pathname === '/'
    return site === undefined || site === 'same-origin' || site === 'none'
  }
  const ancestors = ["'self'", ...frameAncestors].join(' ')
  // The relay's own message: a page for a browser that asks for HTML (the window, dsh's Browser tab), else plain text.
  const text = (res, status, title, hint = '', retry = false) => {
    const html = /text\/html/.test(res.req?.headers?.accept ?? '')
    if (!res.headersSent) res.writeHead(status, html ? { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; frame-ancestors ${ancestors}` } : { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
    res.end(html ? messagePage(title, hint, retry) : hint ? `${title} ${hint}` : title)
  }
  const next = (req) => ({ agent, headers: hopHeaders(req.headers, { host: `${host}:${port}`, authorization: `Bearer ${token}`, ...(req.headers.origin !== undefined ? { origin: `https://${host}:${port}` } : {}) }) })
  // The computer no longer knows this Mac (it removed it, or the token is too old): say so, and drop the computer's answer.
  const status = (code) => { if (code === 401) { onUnauthorized?.(); return 'skip' } }
  const UNPAIRED = ['That Mac removed this one, or the pairing is too old.', 'Remove it in Settings → Composer Plus → Remote computers and pair again.']
  async function onRequest(req, res) {
    if (!trusted(req)) return text(res, 403, 'Forbidden')
    const url = urlOf(req)
    if (url === undefined) return text(res, 400, 'Bad request')
    const ticket = url.searchParams.get('cp-ticket')
    if (ticket !== null) {
      const exp = tickets.get(ticket)
      tickets.delete(ticket) // one use, also when it is too old
      if (req.method !== 'GET' || url.pathname !== '/' || exp === undefined || exp < Date.now()) return text(res, 403, 'This link was already used or is too old.', 'Pick the computer again.')
      res.writeHead(303, { location: './', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': `frame-ancestors ${ancestors}`, 'set-cookie': `${cookieName()}=${cookieValue}; Path=/; HttpOnly; SameSite=Strict` })
      return res.end()
    }
    if (!hasCookie(req)) return text(res, 401, 'Pick the computer again in dsh.')
    // Each answer may show only in this port's own frames and in dsh's page (its window).
    const writeHead = res.writeHead.bind(res)
    res.writeHead = (code, headers = {}) => writeHead(code, { ...headers, 'content-security-policy': [headers['content-security-policy'] ?? [], `frame-ancestors ${ancestors}`].flat() })
    if (url.pathname.startsWith(RELAY_OWN)) return ownPath(req, res, url.pathname.slice(RELAY_OWN.length))
    let unpaired = false
    await pipeHttp(req, res, next(req), { onStatus: (code) => { const r = status(code); if (r === 'skip') unpaired = true; return r },
      onError: (r) => {
        // A page (not a fetch) got the relay's own page in place of dsh: this Mac loads the computer again at the next pick.
        if (/text\/html/.test(req.headers.accept ?? '')) peer?.signal({ failed: fail ?? 'unreachable' })
        return fail === 'pin' ? text(r, 502, 'This computer shows another certificate.', 'Pair it again in dsh.')
          : text(r, 502, texts.unreachable, texts.unreachableHint, texts.retry)
      } })
    if (unpaired) text(res, 401, ...UNPAIRED)
  }
  /** The other Mac's page (in this Mac's window) reads this Mac's computers and switches the window: nothing else. */
  async function ownPath(req, res, name) {
    if (peer === undefined) return reply(res, 404, { error: 'not found' })
    if (name === 'opener' && req.method === 'GET') { peer.signal({ hello: true }); return reply(res, 200, peer.opener()) }
    if (name === 'switch' && req.method === 'POST') {
      let to
      try { to = JSON.parse(await readBody(req, 1024))?.to } catch { return reply(res, 400, { error: 'bad request' }) }
      if (to !== 'self' && to !== 'add' && !(typeof to === 'string' && /^[0-9a-f]{64}$/.test(to))) return reply(res, 400, { error: 'bad request' })
      peer.signal({ switch: to })
      return reply(res, 200, { ok: true })
    }
    return reply(res, 404, { error: 'not found' })
  }
  function onUpgrade(req, socket, head) {
    if (!trusted(req) || !hasCookie(req)) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    pipeUpgrade(req, socket, head, next(req))
  }
  return {
    async start() {
      if (server) return own
      const s = createHttp(onRequest)
      s.on('upgrade', onUpgrade)
      await new Promise((ok, bad) => { s.once('error', bad); s.listen(0, '127.0.0.1', ok) })
      server = s; own = s.address().port
      return own
    },
    /** A one-time URL that opens the computer in a browser (valid `ticketTtlMs`). */
    ticketUrl() {
      const now = Date.now()
      for (const [k, exp] of tickets) if (exp < now) tickets.delete(k)
      const t = randomBytes(24).toString('base64url')
      tickets.set(t, now + ticketTtlMs)
      return `http://127.0.0.1:${own}/?cp-ticket=${t}`
    },
    get port() { return own },
    get fail() { return fail },
    /** The texts of the "does not answer" page (`{unreachable, unreachableHint, retry}`); a missing one stays English. */
    setTexts(next) { texts = { ...UNREACHABLE, ...next } },
    async close() {
      agent.destroy()
      if (!server) return
      const s = server; server = undefined
      s.closeAllConnections?.()
      await new Promise((ok) => s.close(ok))
    },
  }
}

// ---- Push (APNs): Tether's notifications also while it is closed. ----
/** An APNs provider token: a JWT (ES256) of the `.p8` key `key`, its `keyId` and the `teamId`, issued at `iat` (seconds). */
export function apnsJwt({ key, keyId, teamId }, iat = Math.floor(Date.now() / 1000)) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const data = b64({ alg: 'ES256', kid: keyId }) + '.' + b64({ iss: teamId, iat })
  return data + '.' + cryptoSign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')
}
/** Inside Tether's "Only between these hours" (`{from, to, tz}`, minutes after midnight in the phone's time zone) at `now`,
 * with Tether's rule: To before From goes past midnight, the same time for both is all day. No hours: every hour. */
export function inHours(hours, now = new Date()) {
  if (!hours || hours.from === hours.to) return true
  let t
  try {
    const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: hours.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':').map(Number)
    t = h * 60 + m
  } catch { return true } // an unknown time zone: every hour, as with no hours
  return hours.from < hours.to ? t >= hours.from && t < hours.to : t >= hours.from || t < hours.to
}
/** The plain text of a notification: the first line that says something, without Markdown (bold, italic, code, links,
 * images, HTML tags, headings, list, quote and callout marks, a `[!DETAILS]` summary line, a `[quiet]` mark, code
 * blocks), spaces collapsed. A code span keeps its text as it is (a tool name such as `mcp__aiproxy__bash`, `Promise<void>`),
 * `__` is bold only at word edges, and only known HTML tags go (`List<String>` stays). A reply that has only an `onay`
 * block is `approval`. The same rule as Tether's pushText (one table: test/fixtures/push-text.json). Damon writes its
 * result on the first line. ponytail: each line is cut to PUSH_LINE code points first, so a long line cannot keep the
 * Host busy (the push shows 600 at most). */
export const PUSH_LINE = 2000
const HTML_TAG = /<\/?(?:a|b|i|u|s|em|strong|br|p|div|span|code|pre|sub|sup|small|kbd|mark|del|ins|img|hr|details|summary|h[1-6]|ul|ol|li|blockquote)\b(?:\s[^<>]*)?\/?>/gi
export function pushText(text, approval = 'Approval waits') {
  let fence = '', onay = false
  // VT, FF, NEL and BOM are spaces first: JS and Swift (ICU) read them differently.
  for (const raw of String(text ?? '').replace(/[\u000b\u000c\u0085\ufeff]/g, ' ').split(/\r\n?|\n/)) {
    const t = [...raw.trim().slice(0, 2 * PUSH_LINE)].slice(0, PUSH_LINE).join('').replace(/[\uE000\uE001]/g, ''), f = /^(`{3,}|~{3,})\s*([^\s`]*)/.exec(t)
    if (fence) { if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !f[2]) fence = ''; continue }
    if (f) { fence = f[1]; if (f[2].toLowerCase() === 'onay') onay = true; continue }
    let s = t.replace(/^(?:>\s*)+/, '').replace(/^\[quiet\]/i, '').trim()
    if (/^\[!details\]/i.test(s)) continue // the summary line of a closed section
    s = s.replace(/^\[![a-z]+\]/i, '').trim()
    if (/^(?:[-*_]\s*){3,}$/.test(s)) continue // a thematic break (`---`, `* * *`), before a list mark can take its first `*`
    s = s.replace(/^#{1,6}\s+/, '').replace(/^(?:[-*+]|\d{1,3}[.)])\s+/, '').replace(/^\[[ xX]\]\s+/, '')
    const code = [] // code spans wait in placeholders, so no other rule changes their text
    s = s.replace(/(`+)(.+?)\1/g, (_, m, c) => `\uE000${code.push(c) - 1}\uE001`)
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<((?:https?|mailto):[^>\s]+)>/gi, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(HTML_TAG, '').replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '$1').replace(/(^|[^\w])__(?=\S)(.+?)(?<=\S)__(?!\w)/g, '$1$2')
      .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '$1')
      .replace(/(^|[^\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?![\w*])/g, '$1$2').replace(/(^|[^\w_])_(?=\S)([^_]+?)(?<=\S)_(?![\w_])/g, '$1$2')
      .replace(/\uE000(\d+)\uE001/g, (_, i) => code[i]).replace(/\s+/g, ' ').trim()
    if (s) return s
  }
  return onay ? approval : ''
}
/** The gateway's notification words in Tether's language (the Mac's Composer Plus language): the same Turkish words as
 * Tether's own alerts (ios/Resources/Localizable.xcstrings; test/tether-push-text.test.mjs compares them). */
export const PUSH_WORDS = {
  tr: { 'Turn finished': 'Tur tamamlandı', 'Approval needed': 'Onay gerekli', 'DSH has a question': 'DSH’nin bir sorusu var', 'DSH error': 'DSH hatası', 'Approval waits': 'Onay bekliyor', Reminder: 'Hatırlatma' },
}
const PUSH_KINDS = ['Turn finished', 'Approval needed', 'DSH has a question', 'DSH error', 'Reminder', 'Watcher']
/** One record of the push history (pushes.json and the Mac page), made only from checked values: no chat text, device
 * token or key can enter. `result`: accepted (APNs answered 200; no proof that the iPhone showed it), failed (another
 * status) or unknown (no answer). `reason` is one word of APNs' own table; 40 letters are fewer than a device token has.
 * undefined: not a record. */
export function pushRecord(v) {
  const at = typeof v?.at === 'string' ? Date.parse(v.at) : NaN
  if (Number.isNaN(at) || !['accepted', 'failed', 'unknown'].includes(v.result)) return undefined
  const e = { at: new Date(at).toISOString(), kind: PUSH_KINDS.includes(v.kind) ? v.kind : 'Other', result: v.result }
  if (v.result !== 'failed') return e
  if (!Number.isInteger(v.status) || v.status < 100 || v.status > 599) return undefined
  return { ...e, status: v.status, ...(typeof v.reason === 'string' && /^[A-Za-z]{1,40}$/.test(v.reason) ? { reason: v.reason } : {}) }
}
/** Sends alerts to APNs over HTTP/2 with a provider token. `cfg`: `{ key, keyId, teamId, topic }` (`key` a private key
 * object). `send(token, sandbox, payload)` answers `{ status, reason }` (200: APNs took it). `origin` replaces Apple's
 * server, `timeoutMs` the time limit for an answer (tests). */
export function apnsSender(cfg, { origin, timeoutMs = 10e3 } = {}) {
  const sessions = new Map()
  let jwt, jwtAt = 0
  const session = (sandbox) => {
    const o = origin ?? (sandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com')
    let s = sessions.get(o)
    if (!s || s.closed || s.destroyed) {
      s = h2Connect(o)
      s.unref()
      s.on('error', () => {}).on('goaway', () => s.close()).on('close', () => { if (sessions.get(o) === s) sessions.delete(o) })
      sessions.set(o, s)
    }
    return s
  }
  const send = (token, sandbox, payload) => new Promise((done) => {
    const now = Date.now()
    // APNs refuses a token older than an hour, and one that changes more often than every 20 minutes.
    if (!jwt || now - jwtAt > 50 * 60e3) { jwt = apnsJwt(cfg); jwtAt = now }
    let req
    try {
      req = session(sandbox).request({ ':method': 'POST', ':path': '/3/device/' + token, authorization: 'bearer ' + jwt,
        'apns-topic': cfg.topic, 'apns-push-type': 'alert', 'apns-priority': '10',
        // APNs keeps it for an hour while the iPhone is off or has no network.
        'apns-expiration': String(Math.floor(now / 1000) + 3600), 'content-type': 'application/json' })
    } catch (e) { return done({ status: 0, reason: e.message }) }
    let status = 0, body = ''
    // destroy, not close: while the connection still starts (TLS), close() gives no `close` event and no answer comes.
    const timer = setTimeout(() => req.destroy(), timeoutMs)
    timer.unref()
    req.setEncoding('utf8')
    req.on('response', (h) => { status = h[':status'] }).on('data', (d) => { if (body.length < 4096) body += d }).on('error', () => {})
    req.on('close', () => {
      clearTimeout(timer)
      let reason
      try { reason = JSON.parse(body).reason } catch {}
      if (reason === 'ExpiredProviderToken') jwt = undefined
      done({ status, reason })
    })
    req.end(JSON.stringify(payload))
  })
  return { send, close: () => { for (const s of sessions.values()) s.close(); sessions.clear() } }
}
/** The APNs settings of this Mac: `apns.json` in the gateway folder, `{ keyFile, keyId, teamId, topic }` (the `.p8` key
 * that Apple gives). No file: no push. A wrong file: no push, and `error` says why. */
function loadApns(file) {
  if (!existsSync(file)) return {}
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'))
    if (typeof c?.keyFile !== 'string' || !/^[A-Z0-9]{10}$/.test(c.keyId) || !/^[A-Z0-9]{10}$/.test(c.teamId) || !/^[\w.-]{1,200}$/.test(c.topic)) throw new Error('needs keyFile, keyId, teamId and topic')
    return { push: apnsSender({ key: createPrivateKey(readFileSync(c.keyFile)), keyId: c.keyId, teamId: c.teamId, topic: c.topic }) }
  } catch (e) { return { error: 'apns.json: ' + e.message } }
}

// ---- Upstream: the DSH host on loopback, authenticated with the URL that dsh-composer-plus (Mobile connect) gives. ----
function send(method, url, body, headers = {}, signal) {
  return new Promise((ok, bad) => {
    // `signal`: the phone's request closed, so dsh's request goes too (a model call on the Mac stops).
    const r = httpRequest(url, { method, headers, agent: false, signal }, res => {
      const parts = []
      res.on('data', d => parts.push(d))
      res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }))
      res.on('error', bad)
    })
    r.on('error', bad)
    r.end(body)
  })
}
function makeUpstream(upstreamUrl) {
  let base, cookie
  async function login() {
    const raw = String(await upstreamUrl()).trim()
    const u = new URL(raw)
    if (u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname)) throw new Error('upstream must be loopback http')
    const res = await send('GET', raw) // 303 + cookie; never follow the redirect
    const c = [res.headers['set-cookie'] ?? []].flat().map(s => s.split(';')[0]).filter(s => s.startsWith('dsh-auth'))
    if (!c.length) throw new Error('DSH login failed (' + res.status + ')')
    base = u.origin; cookie = c.join('; ')
  }
  async function retry(fn) {
    if (!cookie) await login()
    try { return await fn() } catch (e) {
      if (e.status !== 401 && e.status !== 403) throw e
      await login(); return fn()
    }
  }
  return {
    rpc: (path, body, method = 'POST', signal) => retry(async () => {
      const r = await send(method, base + path, body, method === 'GET' ? { cookie } : { 'content-type': 'application/json', cookie }, signal)
      if (r.status === 401 || r.status === 403) throw Object.assign(new Error('upstream auth'), { status: r.status })
      return r
    }),
    mux: () => retry(() => wsConnect(base.replace(/^http/, 'ws') + '/api/remote.mux', { cookie })),
    /** Remote computers: dsh's origin and cookie for a streamed hop. `fresh` logs in again (dsh answered 401). */
    hop: async (fresh = false) => { if (!cookie || fresh) await login(); return { base, cookie } },
  }
}

// ---- Gateway ----
export function createGateway(opts = {}) {
  // `mode: 'computer'` (Remote computers): the front door that lets another Mac open this Mac's dsh. It listens on the
  // Tailscale address only, does not announce itself, pairs only a Composer Plus (`kind: 'computer'`) and, after the token
  // check, streams each request and WebSocket to this Mac's dsh. Its devices are other Macs, never phones.
  const computer = opts.mode === 'computer'
  const dir = opts.dir ?? process.env.DSH_MOBILE_DIR ?? join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'storages', 'dsh-composer-plus', 'mobile')
  const iface = opts.iface ?? process.env.DSH_MOBILE_IFACE ?? 'en0'
  const netInfo = opts.netInfo ?? (computer
    // The tailnet as the network (100.64.0.0/10), bound to this Mac's own Tailscale address.
    ? () => ts.online && ts.ip ? { address: ts.ip, netmask: '255.192.0.0', bind: ts.ip } : undefined
    : () => {
      const a = (networkInterfaces()[iface] ?? []).find(i => i.family === 'IPv4' && !i.internal)
      return a && { address: a.address, netmask: a.netmask }
    })
  const mac = opts.macName ?? macName()
  /** `{lang}` for /me: the Composer Plus UI language that the Host knows (`opts.lang()`), so the phone shows the Composer
   * Plus words in it; nothing without one. */
  const meLang = () => { let v; try { v = opts.lang?.() } catch {} return typeof v === 'string' && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(v) && v.length <= 35 ? { lang: v } : {} }
  const codeTtl = opts.codeTtlMs ?? 5 * 60e3
  const approveTtl = opts.approveTtlMs ?? 120e3
  const waterfallTtl = opts.waterfallTimeoutMs ?? 10 * 60e3
  const seenSaveMs = opts.seenSaveMs ?? 60e3 // the last connection times reach devices.json at most this often
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const upstream = makeUpstream(opts.upstreamUrl)
  const devFile = join(dir, 'devices.json')
  let devices = existsSync(devFile) ? JSON.parse(readFileSync(devFile, 'utf8')) : []
  let seenDirty = false, seenSavedAt = 0 // a `lastSeenAt` that is only in memory yet; when devices.json was written
  // The flags change only after a good write: a failed one is tried again at the next watch tick (and at close).
  const saveDevices = () => { saveJson(devFile, devices); seenDirty = false; seenSavedAt = Date.now() }
  // "Tailscale only" (the Mac page): kept in its own file, so it survives a restart of the gateway and of dsh.
  const settingsFile = join(dir, 'settings.json')
  let tailnetOnly = computer ? opts.tailnetOnly !== false : readJson(settingsFile, {})?.tailnetOnly === true
  // ---- Access log: each connection attempt with its outcome, oldest first (memory and access.json). ----
  const logFile = join(dir, 'access.json')
  let log = [readJson(logFile, [])].flat().filter(e => typeof e?.at === 'string' && typeof e.ip === 'string' && Number.isSafeInteger(e.n)).slice(-LOG_MAX), logTimer
  // ponytail: a failed write is dropped; the list in memory stays right and the next attempt writes it again.
  const flushLog = () => { clearTimeout(logTimer); logTimer = undefined; try { saveJson(logFile, log) } catch {} }
  /** `result`: allowed | refused. `reason`: lan, tailnet, paired (allowed); network, tailnet-only, tls, rate, token, code,
   * denied, expired, cancelled (refused). The same attempt again within a minute counts up one entry (`n`), so a phone
   * that retries or a scanner cannot push the other entries out at once. */
  function logAttempt(ip, device, result, reason) {
    ip = String(ip ?? '').replace(/^::ffff:/i, '')
    const now = Date.now()
    const i = log.findLastIndex(e => now - Date.parse(e.at) < LOG_MERGE_MS && e.ip === ip && e.device === device && e.result === result && e.reason === reason)
    const e = i < 0 ? { ip, device, result, reason, n: 0 } : log.splice(i, 1)[0]
    e.at = new Date(now).toISOString(); e.n++
    log.push(e)
    if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX)
    logTimer ??= setTimeout(flushLog, 2000)
    logTimer.unref?.()
  }
  // Tailscale status: cached 30 s, refreshed on start and on new pairing codes. Tests inject opts.tailscale.
  let ts = { installed: false, online: false, ip: null, name: null }, tsAt = 0
  const refreshTs = async () => {
    tsAt = Date.now()
    const t = opts.tailscale
    try { ts = t === undefined ? await tailscaleInfo() : typeof t === 'function' ? await t() : t } catch {}
    return ts
  }

  let server, bound, port = opts.port ?? Number(process.env.DSH_MOBILE_PORT ?? 19390), running = false, wanted = false, lastTlsError = null
  let key, cert, fp, code = null, qrReady = false, bonjour, upState = 'disconnected', evTimer
  const conns = new Set(), devSockets = new Map(), pending = new Map()
  const reqHits = new Map(), fails = new Map()
  const evSubs = new Set(), pendingEv = new Map(), ev = { ws: null, clientId: null }
  // Push (APNs): Tether's notifications also while it is closed. Each phone sends its device token and the notification
  // settings of this Mac (`POST /push`); they stay in devices.json with the phone's pairing, so unpairing ends them.
  // A Remote computers front door has no phones.
  const apns = computer ? {} : opts.apns ? { push: apnsSender(opts.apns, { origin: opts.apns.origin, timeoutMs: opts.apns.timeoutMs }) } : loadApns(join(dir, 'apns.json'))
  const pushTo = () => apns.push ? devices.filter(d => d.push?.on === true && typeof d.push.token === 'string') : []
  // ---- Push history: the newest attempts to each phone with APNs' answer, oldest first (memory and pushes.json). ----
  const pushFile = join(dir, 'pushes.json')
  const pushes = new Map(), sending = new Set() // device id → its records; the records that still wait for the answer
  let closed = false
  const oldPushes = readJson(pushFile, {})
  for (const d of devices) {
    const list = [oldPushes[d.id] ?? []].flat().map(pushRecord).filter(Boolean).slice(-PUSH_LOG_MAX)
    if (list.length > 0) pushes.set(d.id, list)
  }
  // ponytail: a failed write is dropped; the list in memory stays right and the next attempt writes it again. After
  // close() nothing is written: a late answer must not replace the file of the next gateway in this folder.
  const savePushes = () => { if (!closed) try { saveJson(pushFile, Object.fromEntries(pushes)) } catch {} }
  /** For the Mac page: the attempts to this phone, newest first, and why the last answered one failed (`pushFail`; a phone
   * that switched notifications off has none). An attempt that still waits for its answer does not count as the last. */
  const pushInfo = d => {
    const list = pushes.get(d.id) ?? [], last = d.push?.on === true ? list.findLast(e => !sending.has(e)) : undefined
    return { pushes: list.toReversed(), ...(last && last.result !== 'accepted'
      ? { pushFail: { reason: last.result === 'unknown' ? 'no answer' : last.reason ?? 'HTTP ' + last.status, at: last.at } } : {}) }
  }
  /** One alert to each phone that wants this Mac's notifications now (switched on, inside its hours). The title is what
   * happened (the reply, tool, question or error as plain text, `pushText`); the event's own word is only the fallback
   * when the detail is empty. No Mac or project line: iOS shows the app's name itself (Furkan, 2026-12-07).
   * `opts.about(sessionId)` gives `{ chat, project, damon }` (the Host half).
   * `damon`: the chat is Damon's (or one of its subagents: `subagent`), false for another chat, undefined while this Mac
   * has no Damon chat. A phone with Notifications only from Damon (on unless it sent false) gets nothing for another chat,
   * and no DSH error of Damon's subagent: Damon reports those (2026-11-24: a task's push, then Damon's push about it).
   * `Reminder` (the Host half: a run of Damon's chat that delivers a reminder, reminderRun; 2026-12-15): the title is the
   * word "Reminder" and the reply is the body, with Tether's own sound (ios/Resources/reminder.caf), the `reminder`
   * category (its title stays on a Lock Screen that hides previews) and its own group. A phone with Reminders off gets the
   * usual alert. */
  function pushAll(title, detail, sessionId) {
    if (closed) return // an approval whose grants were still being read at close(): it could not get a record any more
    let to = pushTo().filter(d => inHours(d.push.hours))
    if (to.length === 0) return
    let about = {}
    try { if (typeof sessionId === 'string') about = opts.about?.(sessionId) ?? {} } catch {}
    if (about.damon === false || (about.subagent === true && title === 'DSH error')) to = to.filter(d => d.push.damonOnly === false)
    if (to.length === 0) return
    // ponytail: 160 characters keep the payload under APNs' 4 KB also for 3-byte (CJK) text.
    const cut = (s, n) => [...s].slice(0, n).join('') // by code point: an emoji is not split in half
    let lang; try { lang = opts.lang?.() } catch {}
    const words = /^tr(?:-|$)/i.test(lang ?? '') ? PUSH_WORDS.tr : {}
    const text = pushText(detail, words['Approval waits'])
    // A reminder with Reminders off is the usual Turn finished alert, also its fallback word.
    const word = title === 'Reminder' ? 'Turn finished' : title
    const alertTitle = cut(text || (words[word] ?? word), 160)
    const plain = { aps: { alert: { title: alertTitle }, sound: 'default' } }
    const reminder = title === 'Reminder' && { aps: { alert: { title: words.Reminder ?? 'Reminder', ...(text ? { body: alertTitle } : {}) },
      sound: 'reminder.caf', category: 'reminder', 'thread-id': 'reminder', 'relevance-score': 1 } }
    // Each attempt is on disk as `unknown` before it goes out, so a crash during the send leaves it in the history too.
    const at = new Date().toISOString()
    const attempts = to.map(d => {
      const e = pushRecord({ at, kind: title, result: 'unknown' })
      pushes.set(d.id, [...pushes.get(d.id) ?? [], e].slice(-PUSH_LOG_MAX))
      sending.add(e)
      return [d, e]
    })
    savePushes()
    for (const [d, e] of attempts) {
      const token = d.push.token
      apns.push.send(token, d.push.sandbox === true, reminder && d.push.reminders !== false ? reminder : plain).catch(() => ({ status: 0 })).then(r => {
        sending.delete(e)
        if (closed) return
        // Status 0: no answer came (timeout, lost connection), so the result stays unknown. The record of a phone that was
        // removed meanwhile is not in `pushes` any more: its answer changes nothing on disk.
        if (r.status !== 0) { Object.assign(e, pushRecord({ ...e, result: r.status === 200 ? 'accepted' : 'failed', status: r.status, reason: r.reason })); savePushes() }
        // The app left the iPhone (or the token is not for this app): forget the token; the phone sends a new one.
        if ((r.status === 410 || r.reason === 'BadDeviceToken') && d.push?.token === token) { delete d.push.token; saveDevices() }
      }).catch(() => {})
    }
  }
  /** `POST /push` from a paired phone: `{ token, sandbox, on, hours: {from, to, tz} | null, damonOnly?, reminders?, mac? }`. `damonOnly`:
   * Notifications only from Damon (a phone that does not send it gets them only from Damon). `mac`: the name that the
   * phone gave this Mac (Rename Mac), for the subtitle. `reminders`: Reminders (on unless the phone sends false). */
  async function setPush(req, res, dev) {
    let b
    try { b = JSON.parse(await readBody(req, 4096)) } catch { return reply(res, 400, { error: 'bad request' }) }
    const mins = v => Number.isInteger(v) && v >= 0 && v < 1440
    const hours = b?.hours === null ? null : mins(b?.hours?.from) && mins(b.hours.to) && typeof b.hours.tz === 'string' && b.hours.tz.length <= 64 ? { from: b.hours.from, to: b.hours.to, tz: b.hours.tz } : undefined
    if (typeof b?.on !== 'boolean' || (b.on && (!/^[0-9a-f]{64,200}$/i.test(b.token ?? '') || typeof b.sandbox !== 'boolean' || hours === undefined))) return reply(res, 400, { error: 'bad request' })
    if ((b.damonOnly !== undefined && typeof b.damonOnly !== 'boolean') || (b.reminders !== undefined && typeof b.reminders !== 'boolean') || (b.mac !== undefined && (typeof b.mac !== 'string' || b.mac.length > 200))) return reply(res, 400, { error: 'bad request' })
    // Switched on but no device token: the phone says why (iOS's error), and the Mac page shows it.
    const reason = !b.on && typeof b.reason === 'string' && b.reason.trim() !== '' ? b.reason.trim().slice(0, 200) : undefined
    const name = typeof b.mac === 'string' ? [...b.mac.replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 64).join('') : ''
    dev.push = b.on ? { on: true, token: b.token.toLowerCase(), sandbox: b.sandbox, hours, ...(b.damonOnly === false ? { damonOnly: false } : {}), ...(b.reminders === false ? { reminders: false } : {}), ...(name ? { mac: name } : {}) }
      : { on: false, ...(reason ? { reason } : {}) }
    saveDevices()
    reply(res, 200, { push: b.on })
  }

  // Rate limits. shortcut: fixed in-memory windows per IP, fine for one household LAN; persist/upgrade if exposed wider.
  const bump = (map, k, ms) => { const now = Date.now(), b = map.get(k); if (!b || now - b.t > ms) { map.set(k, { t: now, n: 1 }); return 1 } return ++b.n }
  const blocked = ip => { const b = fails.get(ip); return b && Date.now() - b.t < 60e3 && b.n >= 10 }
  const fail = ip => bump(fails, ip, 60e3)
  // A computer loads dsh's whole web app (hundreds of files at the first open): only failed tries limit it.
  const allowReq = ip => !blocked(ip) && (computer || bump(reqHits, ip, 10e3) <= 300)

  function ensureCert() {
    const k = join(dir, 'key.pem'), c = join(dir, 'cert.pem')
    if (!existsSync(k) || !existsSync(c)) {
      execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-sha256', '-nodes', '-keyout', k, '-out', c, '-days', '825', '-subj', '/CN=DSH Mobile Gateway'], { stdio: 'ignore' })
      chmodSync(k, 0o600)
    }
    key = readFileSync(k); cert = readFileSync(c)
    fp = normFp(new X509Certificate(cert).fingerprint256)
  }

  function auth(req) {
    const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? '')
    const d = m && devices.find(d => d.tokenHash === sha(m[1]))
    if (!d || Date.parse(d.expiresAt) <= Date.now()) return undefined
    // Sliding renewal: an actively used phone never gets force-unpaired; one idle for TOKEN_TTL still expires.
    if (Date.parse(d.expiresAt) - Date.now() < TOKEN_TTL / 2) { d.expiresAt = new Date(Date.now() + TOKEN_TTL).toISOString(); saveDevices() }
    return d
  }
  /** A paired phone's request on a socket: a new socket is one connection (logged, and the device's last connection). */
  function track(d, socket) {
    let s = devSockets.get(d.id)
    if (!s) devSockets.set(d.id, s = new Set())
    if (s.has(socket)) return
    s.add(socket); socket.once('close', () => s.delete(socket))
    logAttempt(socket.remoteAddress, d.name, 'allowed', isTailnet(socket.remoteAddress) ? 'tailnet' : 'lan')
    // In memory at once; the network watch writes it at most once a minute (and close() at the end).
    d.lastSeenAt = new Date().toISOString(); seenDirty = true
  }
  function revoke(id) {
    const before = devices.length
    devices = devices.filter(d => d.id !== id)
    if (pushes.delete(id)) savePushes() // its push history goes with the pairing
    if (devices.length !== before) saveDevices()
    for (const s of devSockets.get(id) ?? []) s.destroy()
    devSockets.delete(id)
    // No paired phone is left to answer the questions that wait for one: they go back to dsh's desktop.
    if (devices.length === 0) for (const e of [...pendingEv.keys()]) dropPending(e, { kind: 'next' })
    return devices.length !== before
  }
  function notify(msg) {
    if (opts.notify === false) return
    const safe = msg.replace(/[^\w .:'-]/g, '')
    spawn('osascript', ['-e', 'display notification "' + safe + '" with title "' + (computer ? 'Composer Plus' : 'Tether') + '"'], { stdio: 'ignore' }).on('error', () => {})
  }

  // ---- Pairing: one-time code (5 min) shown as QR, then explicit approval on the Mac. ----
  // The latest outcome, kept 60 s so the Mac page can say what happened after the request card goes away.
  let last = null
  const record = (p, result) => {
    last = { name: p.name, result, at: Date.now() }
    logAttempt(p.ip, p.name, result === 'approved' ? 'allowed' : 'refused', result === 'approved' ? 'paired' : result)
  }
  function newCode() {
    const net = bound ?? netInfo()
    code = { value: randomBytes(16).toString('base64url'), expires: Date.now() + codeTtl }
    code.payload = computer ? computerLink({ host: net?.address, port, fp, code: code.value, mac })
      : pairLink({ host: net?.address, port, fp, code: code.value, mac, ts: ts.online ? ts.ip : null })
    qrReady = false
    if (opts.qr !== false && !computer) {
      const c = code
      const { SDKROOT, ...env } = process.env // a stale SDKROOT (e.g. Command Line Tools) breaks the swift script; let xcrun pick the SDK
      spawn('swift', [join(HERE, 'qr.swift'), c.payload, join(dir, 'qr.png')], { stdio: 'ignore', env })
        .on('exit', s => { if (s === 0 && code === c) qrReady = true }).on('error', () => {})
    }
    return code
  }
  async function pair(req, res, ip) {
    let b
    try { b = JSON.parse(await readBody(req, 4096)) } catch { return reply(res, 400, { error: 'bad request' }) }
    // A front door of Remote computers pairs only another Composer Plus, and Tether's gateway never pairs one: a phone
    // must not get dsh's whole web app, and a computer token must not open the phone routes.
    const kindOk = computer ? b?.kind === 'computer' : b?.kind === undefined
    const ok = kindOk && code && typeof b?.code === 'string' && Date.now() < code.expires && safeEq(b.code, code.value)
    if (!ok) { fail(ip); logAttempt(ip, null, 'refused', 'code'); return reply(res, 403, { error: 'invalid or expired pairing code' }) }
    code = null // one-time: a replayed code is rejected
    const fallback = computer ? 'Mac' : 'iPhone'
    const p = { id: randomUUID(), name: String(b.name ?? fallback).replace(/[\u0000-\u001f]/g, '').slice(0, 64) || fallback, ip, at: Date.now(), res }
    pending.set(p.id, p)
    notify('Pairing request from ' + p.name)
    const t = setTimeout(() => { if (pending.has(p.id)) { record(p, 'expired'); settle(p.id, false, false) } }, approveTtl)
    // The phone gave up (Cancel, app closed, network gone): say so instead of letting the card just vanish.
    res.on('close', () => { clearTimeout(t); if (pending.delete(p.id)) record(p, 'cancelled') })
  }
  function settle(id, approve, log = true) {
    const p = pending.get(id)
    if (!p) return false
    pending.delete(id)
    if (p.res.destroyed || p.res.socket?.destroyed) { record(p, 'cancelled'); return false }
    if (log) record(p, approve ? 'approved' : 'denied')
    if (!approve) { reply(p.res, 403, { error: log ? 'pairing denied' : 'pairing expired' }); return true }
    const token = randomBytes(32).toString('base64url') // 256-bit; only its hash is stored
    const d = { id: randomUUID(), name: p.name, tokenHash: sha(token), createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + TOKEN_TTL).toISOString() }
    devices.push(d); saveDevices()
    reply(p.res, 200, { token, deviceId: d.id, name: d.name, expiresAt: d.expiresAt, mac })
    return true
  }

  // ---- Forwarded events: one upstream $events stream shared by all phones. ----
  const toPhones = frame => { for (const s of evSubs) s.ws.send(JSON.stringify({ type: 'item', streamId: s.streamId, value: frame })) }
  const answer = (eventId, outcome) => upstream.rpc('/api/$events/result', JSON.stringify({
    type: 'client-request', rpcId: randomUUID(), method: '$events/result',
    payload: { args: { clientId: ev.clientId, eventId, outcome } },
  }))
  const dropPending = (id, outcome) => {
    const p = pendingEv.get(id)
    if (!p) return false
    clearTimeout(p.timer); pendingEv.delete(id)
    if (outcome) answer(id, outcome).catch(() => {})
    return true
  }
  const looking = new Set() // approvals whose grants are being read
  function onEventFrame(text) {
    let f
    try { f = JSON.parse(text) } catch { return }
    if (f.streamId !== 'events') return
    if (f.type !== 'item') { ev.ws?.close(); return }
    const v = f.value ?? {}
    if (v.type === 'ready') { ev.clientId = v.clientId; upState = 'connected'; return } // host.home is dropped here
    if (v.type === 'emit' && v.event === 'api-session/error' && typeof v.args?.[1] === 'string' && v.args[1]) pushAll('DSH error', v.args[1], v.args[0])
    if (v.type === 'emit' && EVENTS.has(v.event)) return toPhones({ type: 'emit', event: v.event, args: v.args })
    if (v.type === 'cancel') looking.delete(v.eventId)
    if (v.type === 'cancel' && dropPending(v.eventId)) return toPhones({ type: 'cancel', eventId: v.eventId })
    if (v.type !== 'waterfall') return
    if (v.event === 'approval/request') return grantedOrAsk(v)
    if (!EVENTS.has(v.event) || devices.length === 0) return answer(v.eventId, { kind: 'next' }).catch(() => {})
    askPhones(v)
  }
  /** The gateway keeps an approval for the phones while one is connected, or while a phone gets pushes: the push opens
   * Tether, and Tether gets the ask when it connects. dsh's desktop can answer it at the same time. A question
   * (`ask_user_question`) waits for a paired phone also while Tether is closed: dsh's "next" would leave it on the desktop
   * only, and the phone that opens later could not answer it. The question still shows on the desktop meanwhile. */
  const holds = () => evSubs.size > 0 || pushTo().length > 0
  /** Allow for this chat, also with no dsh window open: the gateway allows a granted tool itself (the grants that the
   * desktop and the phone save in dsh-composer-plus). Any other approval goes to the phones. */
  async function grantedOrAsk(v) {
    let grants
    looking.add(v.eventId)
    try { const r = await upstream.rpc('/api/composer-plus.grants', undefined, 'GET'); if (r.status === 200) grants = JSON.parse(r.body) } catch {}
    if (!looking.delete(v.eventId)) return // answered elsewhere (the desktop) while the grants were read
    if (isGrantedAsk(v, grants)) return answer(v.eventId, { kind: 'result', value: 'allowed-once' }).catch(() => {})
    if (!holds()) return answer(v.eventId, { kind: 'next' }).catch(() => {})
    askPhones(v)
  }
  function askPhones(v) {
    const frame = { type: 'waterfall', event: v.event, eventId: v.eventId, agentId: v.agentId, request: v.request }
    if (v.event === 'approval/request') pushAll('Approval needed', v.request?.toolName, v.agentId)
    else pushAll('DSH has a question', v.request?.questions?.[0]?.question, v.agentId)
    // shortcut: an unanswered approval falls back to 'next' (DSH desktop still decides) after a fixed timeout; make it configurable if users want longer.
    // A question has no timeout: dsh waits for its answer, and the phone that opens hours later must still get it.
    const timer = v.event === 'approval/request'
      ? setTimeout(() => { if (dropPending(v.eventId, { kind: 'next' })) toPhones({ type: 'cancel', eventId: v.eventId }) }, waterfallTtl) : undefined
    pendingEv.set(v.eventId, { frame, timer })
    toPhones(frame)
  }
  function connectEvents() {
    if (!running) return
    upstream.mux().then(u => {
      if (!running) return u.close()
      ev.ws = u
      u.onText = onEventFrame
      u.onClose = () => {
        ev.ws = null; ev.clientId = null; upState = 'disconnected'
        for (const id of [...pendingEv.keys()]) { dropPending(id); toPhones({ type: 'cancel', eventId: id }) }
        if (running) evTimer = setTimeout(connectEvents, 3000)
      }
      u.send(JSON.stringify({ type: 'open', streamId: 'events', endpoint: '$events', payload: { args: {} } }))
    }, e => {
      upState = 'unavailable: ' + e.message
      if (running) evTimer = setTimeout(connectEvents, 3000)
    })
  }
  async function eventResult(body, res) {
    const a = body.payload?.args, o = a?.outcome
    const outcome = o?.kind === 'next' ? { kind: 'next' }
      : o?.kind === 'result' ? (Object.hasOwn(o, 'value') ? { kind: 'result', value: o.value } : { kind: 'result' })
      : o?.kind === 'rejected' ? { kind: 'rejected', error: o.error } : null
    if (!outcome || typeof a?.eventId !== 'string' || !dropPending(a.eventId)) {
      return reply(res, 200, { type: 'server-response', rpcId: body.rpcId, result: { ok: false, error: { code: 'mobile/event-not-pending', message: 'event is not pending' } } })
    }
    toPhones({ type: 'cancel', eventId: a.eventId }) // first answer wins; other phones drop the prompt
    try {
      const up = await answer(a.eventId, outcome)
      res.writeHead(up.status, { 'content-type': up.headers['content-type'] ?? 'application/json' }); res.end(up.body)
    } catch { reply(res, 502, { error: 'DSH host unavailable' }) }
  }

  // ---- Phone-facing HTTPS ----
  async function onRequest(req, res) {
    const ip = req.socket.remoteAddress
    if (!allowReq(ip)) { logAttempt(ip, null, 'refused', 'rate'); return reply(res, 429, { error: 'rate limited' }) }
    const path = urlOf(req)?.pathname
    if (path === undefined) { fail(ip); return reply(res, 400, { error: 'bad request' }) }
    if (req.method === 'POST' && path === '/pair') return pair(req, res, ip)
    const dev = auth(req)
    if (!dev) { fail(ip); logAttempt(ip, null, 'refused', 'token'); return reply(res, 401, { error: 'unauthorized' }) }
    track(dev, req.socket)
    if (computer) return toDsh(req, res)
    // `push`: this Mac can send Tether's notifications through APNs (it has an APNs key); an older gateway leaves it out.
    if (req.method === 'GET' && path === '/me') return reply(res, 200, { deviceId: dev.id, name: dev.name, expiresAt: dev.expiresAt, upstream: upState, tailscale: ts.online ? ts.ip : null, mac, plus: [...PLUS.keys()], push: apns.push !== undefined, ...meLang() })
    if (req.method === 'POST' && path === '/push') return setPush(req, res, dev)
    if (path.startsWith('/plus/')) return plus(req, res, path.slice(6))
    if (req.method !== 'POST' || !path.startsWith('/api/')) return reply(res, 404, { error: 'not found' })
    const method = path.slice(5)
    let body
    try { body = JSON.parse(await readBody(req, MAX_BODY)) } catch { return reply(res, 400, { error: 'bad request' }) }
    if (body?.type !== 'client-request' || body.method !== method || typeof body.rpcId !== 'string') return reply(res, 400, { error: 'bad request' })
    if (method === '$events/result') return eventResult(body, res)
    if (!RPC.has(method)) return reply(res, 403, { error: 'endpoint not allowed' })
    try {
      let up = await upstream.rpc('/api/' + method, JSON.stringify(body))
      const renamed = up.status === 404 ? RENAMED.get(method) : undefined // a dsh without the old name
      if (renamed !== undefined) up = await upstream.rpc('/api/' + renamed, JSON.stringify({ ...body, method: renamed }))
      res.writeHead(up.status, { 'content-type': up.headers['content-type'] ?? 'application/json' }); res.end(up.body)
    } catch { reply(res, 502, { error: 'DSH host unavailable' }) }
  }
  // Reply images: at most two relays at a time (security review 4: each answer holds up to 20 MiB in this process until
  // the phone has it). The next one waits; a free slot passes on directly.
  let images = 0; const imageWait = []
  const imageSlot = () => (images < 2 ? void images++ : new Promise(go => imageWait.push(go)))
  const imageFree = () => { const next = imageWait.shift(); if (next) next(); else images-- }
  // A phone that stops reading loses its image after this long without progress (security review 5), as the phone's own
  // 60 s idle wait. A slow phone that keeps reading keeps it: the image goes in parts, so each part that leaves counts.
  // One large write gives the idle timer of a TLS socket no progress (measured: a steady 4 MiB/s reader was cut).
  const imageStall = opts.imageStallMs ?? 60e3
  // A phone that reads slower than this on average (20 MiB in 22 min) loses it too (security review 6: bytes that come in
  // also reset the idle timer, and a trickle reader held a slot for hours).
  const imageRate = opts.imageRate ?? 16 << 10
  const parts = (b, n = 1 << 16) => Readable.from(Array.from({ length: Math.ceil(b.length / n) }, (_, i) => b.subarray(i * n, (i + 1) * n)))
  /** A dsh-composer-plus route (allowlist `PLUS`): the query (GET) or the JSON body (POST) goes to dsh as it is. */
  async function plus(req, res, name) {
    if (!PLUS.get(name)?.includes(req.method)) return reply(res, 403, { error: 'endpoint not allowed' })
    let body
    if (req.method === 'POST') {
      try { body = JSON.parse(await readBody(req, MAX_BODY)) } catch { return reply(res, 400, { error: 'bad request' }) }
      if (body === null || typeof body !== 'object' || Array.isArray(body)) return reply(res, 400, { error: 'bad request' })
      if (isSwitch(body)) return reply(res, 403, { error: 'endpoint not allowed' })
      body = JSON.stringify(body)
    }
    // Improve prompt, reply images and the branch tree only (they change nothing): when the phone gives up (time-out,
    // Cancel, a new tap), stop dsh's request, so the call ends and frees its chat, its image slot (review 7: a Host answer
    // that never came kept the slot after the phone went) or its git processes. Every other route runs to its end on the
    // Mac: the phone's first address gives up after 5 s, and a stopped rollback or delete would leave half a change.
    const gone = name === 'improve' || name === 'reply-image' || name === 'graph' ? new AbortController() : undefined
    if (gone) res.on('close', () => { if (!res.writableFinished) gone.abort() })
    // A reply image's slot is free when its relay ended and the answer left (or the phone went): both hold the bytes.
    let done = () => {}
    if (name === 'reply-image') {
      // Pipelined behind another answer on this connection (Tether does not pipeline): it has no socket yet, so no timer
      // can free its slot while that answer is not read (security review 6).
      if (!res.socket) return req.socket.destroy()
      await imageSlot()
      if (res.closed) return imageFree() // the phone gave up while it waited
      let left = 2; done = () => { if (--left === 0) imageFree() }
      res.once('close', done)
    }
    try {
      const up = await upstream.rpc('/api/composer-plus.' + name + new URL(req.url, 'https://x').search, body, req.method, gone?.signal)
      // An older dsh-composer-plus without this route answers 404: the phone hides the feature. nosniff: an image answer
      // (reply-image) is read only as its own type.
      res.writeHead(up.status, { 'content-type': up.headers['content-type'] ?? 'application/json', 'x-content-type-options': 'nosniff' })
      if (name !== 'reply-image') res.end(up.body)
      else {
        res.setTimeout(imageStall, () => res.destroy())
        const cut = setTimeout(() => res.destroy(), imageStall + up.body.length / imageRate * 1e3).unref()
        res.once('close', () => clearTimeout(cut))
        pipeline(parts(up.body), res, () => {})
      }
    } catch { reply(res, 502, { error: 'DSH host unavailable' }) } finally { done() }
  }
  /** Remote computers: a paired Mac's request goes to this Mac's dsh as dsh's own page would send it: a loopback Host, an
   * Origin of that address (only when the browser sent one), dsh's cookie and `x-composer-plus-via` (the client then hides
   * its own computer picker). The caller's cookies, token and site header never reach dsh, and dsh's cookies stay here. */
  const dshHop = async (req, fresh) => {
    const { base, cookie } = await upstream.hop(fresh)
    const u = new URL(base)
    return { host: u.hostname, port: u.port, headers: hopHeaders(req.headers, { host: u.host, cookie, 'x-composer-plus-via': 'computer', ...(req.headers.origin !== undefined ? { origin: u.origin } : {}) }) }
  }
  async function toDsh(req, res) {
    let opts
    try { opts = await dshHop(req) } catch { return reply(res, 502, { error: 'DSH host unavailable' }) }
    // dsh restarted (its cookie is gone): a request without a body logs in again and goes once more; one with a body
    // cannot, its stream is spent, so it answers 401 and the page sends it again.
    const retry = req.method === 'GET' || req.method === 'HEAD'
    let again = false
    await pipeHttp(req, res, opts, {
      onStatus: (s) => { if (s === 401 && retry) { again = true; return 'skip' } },
      onError: (r) => reply(r, 502, { error: 'DSH host unavailable' }),
    })
    if (again && !res.headersSent) {
      try { opts = await dshHop(req, true) } catch { return reply(res, 502, { error: 'DSH host unavailable' }) }
      await pipeHttp(req, res, opts, { bodiless: true, onError: (r) => reply(r, 502, { error: 'DSH host unavailable' }) })
    }
  }
  function onUpgrade(req, socket, head) {
    const ip = socket.remoteAddress
    if (!allowReq(ip)) { logAttempt(ip, null, 'refused', 'rate'); return socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n') }
    if (!computer && urlOf(req)?.pathname !== '/api/remote.mux') return socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n')
    const dev = auth(req)
    if (!dev) { fail(ip); logAttempt(ip, null, 'refused', 'token'); return socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n') }
    if (computer) {
      track(dev, socket)
      return dshHop(req).then((o) => pipeUpgrade(req, socket, head, o), () => socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n'))
    }
    const ws = acceptWs(req, socket, head)
    if (!ws) return
    track(dev, socket)
    phoneMux(ws)
  }
  const isId = v => typeof v === 'string' && v.length > 0 && v.length <= 128
  const keys = (f, ...k) => { const o = Object.keys(f); return o.length === k.length && k.every(x => Object.hasOwn(f, x)) }
  const validFrame = f => f && typeof f === 'object' && isId(f.streamId) && (
    (f.type === 'open' && keys(f, 'type', 'streamId', 'endpoint', 'payload') && typeof f.endpoint === 'string') ||
    (f.type === 'item' && (keys(f, 'type', 'streamId') || keys(f, 'type', 'streamId', 'value'))) ||
    ((f.type === 'end' || f.type === 'cancel') && keys(f, 'type', 'streamId')))
  function phoneMux(ws) {
    const mine = new Set(), subs = new Map()
    let upP, up
    // A failed connect (DSH restarting) is forgotten so the next stream open retries instead of failing forever.
    const getUp = () => upP ??= upstream.mux().then(u => { up = u; u.onText = t => ws.send(t); u.onClose = () => ws.close(1011); return u }, e => { upP = null; throw e })
    const err = (streamId, message) => ws.send(JSON.stringify({ type: 'error', streamId, error: { code: 'mobile/forbidden', message } }))
    // The last phone left: its approvals go back to dsh's desktop; its questions keep waiting for the phone (askPhones).
    const unsub = id => {
      const s = subs.get(id); if (!s) return; subs.delete(id); evSubs.delete(s)
      if (!holds()) for (const [e, p] of [...pendingEv]) if (p.frame.event === 'approval/request') dropPending(e, { kind: 'next' })
    }
    ws.onText = async text => {
      let f
      try { f = JSON.parse(text) } catch { return ws.close(1007) }
      if (!validFrame(f)) return ws.close(1008)
      if (f.type === 'open') {
        if (mine.has(f.streamId)) return ws.close(1008)
        if (mine.size >= 64) return err(f.streamId, 'too many streams')
        if (f.endpoint === '$events') {
          mine.add(f.streamId)
          const s = { ws, streamId: f.streamId }
          subs.set(f.streamId, s); evSubs.add(s)
          ws.send(JSON.stringify({ type: 'item', streamId: f.streamId, value: { type: 'ready', clientId: 'mobile' } }))
          for (const p of pendingEv.values()) ws.send(JSON.stringify({ type: 'item', streamId: f.streamId, value: p.frame }))
          return
        }
        if (!STREAMS.has(f.endpoint)) return err(f.streamId, 'endpoint not allowed')
        mine.add(f.streamId)
      } else if (!mine.has(f.streamId)) return
      else if (subs.has(f.streamId)) { if (f.type !== 'item') { unsub(f.streamId); mine.delete(f.streamId) } return }
      try { (await getUp()).send(text) } catch { err(f.streamId, 'DSH host unavailable') }
    }
    ws.onClose = () => { for (const id of [...subs.keys()]) unsub(id); up?.close(); if (!up) upP?.then(u => u.close(), () => {}) }
  }

  // One start at a time: the network watch and a click can start together (each awaits before it listens).
  let starting
  function start() {
    wanted = true
    if (running) return Promise.resolve()
    return starting ??= startOnce().finally(() => { starting = undefined })
  }
  async function startOnce() {
    // A front door of Remote computers needs this Mac's Tailscale address: read the status first.
    if (computer) await refreshTs()
    const net = netInfo()
    // shortcut: Mac'te Wi-Fi/LAN IPv4 yoksa gateway başlamaz, sadece-Tailscale Mac'ler gerekirse kaldır
    if (!net) throw new Error(computer ? 'Tailscale is off on this Mac' : 'no IPv4 address on ' + iface + ' (Wi-Fi off?)')
    ensureCert()
    if (!computer) await refreshTs()
    const s = createHttps({ key, cert, minVersion: 'TLSv1.2' }, onRequest)
    s.on('connection', sock => {
      // LAN or tailnet only (or tailnet only), decided by the socket's own addresses
      if (!allowed(sock.remoteAddress, sock.localAddress, net, tailnetOnly)) {
        logAttempt(sock.remoteAddress, null, 'refused', tailnetOnly && allowed(sock.remoteAddress, sock.localAddress, net) ? 'tailnet-only' : 'network')
        return sock.destroy()
      }
      conns.add(sock); sock.once('close', () => conns.delete(sock))
    })
    s.on('upgrade', onUpgrade)
    // Kept for diagnosis only (no secrets): why a phone's TLS handshake died, shown in admin /state.
    s.on('tlsClientError', (e, sock) => {
      lastTlsError = { ip: sock.remoteAddress ?? null, error: String(e?.code ?? e?.message ?? e), at: new Date().toISOString() }
      // A socket refused above also ends here: it is in the log once, with that reason.
      if (allowed(sock.remoteAddress, sock.localAddress, net, tailnetOnly)) logAttempt(sock.remoteAddress, null, 'refused', 'tls')
      sock.destroy()
    })
    await new Promise((ok, bad) => { s.once('error', bad); s.listen(port, net.bind ?? '::', ok) })
    server = s; bound = net; port = s.address().port; running = true
    advertise()
    if (!computer) connectEvents() // a computer gets dsh's own `$events` through its streamed page
  }
  // Bonjour gives each device on the Wi-Fi the Mac name, the port and the certificate fingerprint: not while "Tailscale only"
  // is on (the phone reaches the Mac over the tailnet with the address from pairing; mDNS does not cross Tailscale).
  function advertise() {
    const want = running && !tailnetOnly && !computer && opts.bonjour !== false
    if (want === !!bonjour) return
    if (!want) { bonjour.kill(); bonjour = null; return }
    // The service name is the Mac's name, so the phone's "Macs on this network" list tells two Macs apart.
    bonjour = (opts.spawn ?? spawn)('dns-sd', ['-R', mac, '_dshmobile._tcp', 'local', String(port), 'fp=' + fp], { stdio: 'ignore' })
    bonjour.on('error', () => {})
  }
  async function stop(keepWanted = false) {
    wanted = keepWanted
    if (!running) return
    running = false
    clearTimeout(evTimer)
    advertise()
    ev.ws?.close()
    for (const sock of conns) sock.destroy()
    await new Promise(ok => server.close(ok))
    server = null; bound = null; upState = 'disconnected'
  }
  // Network watch: rebind (and drop every connection) whenever the Wi-Fi address changes; also expire tokens.
  const watch = setInterval(async () => {
    for (const d of devices) if (Date.parse(d.expiresAt) <= Date.now()) revoke(d.id)
    const now = Date.now()
    for (const m of [reqHits, fails]) for (const [k, b] of m) if (now - b.t > 60e3) m.delete(k)
    for (const set of devSockets.values()) for (const s of set) if (s.destroyed) set.delete(s)
    // ponytail: a failed write keeps the times in memory; the next tick tries again.
    if (seenDirty && now - seenSavedAt >= seenSaveMs) try { saveDevices() } catch {}
    if (now - tsAt > 30e3) refreshTs()
    const n = netInfo()
    if (running && (!n || n.address !== bound.address || n.netmask !== bound.netmask)) await stop(true).catch(() => {})
    if (wanted && !running && n) await start().catch(() => {})
  }, opts.watchMs ?? 5000)
  watch.unref()

  const state = () => ({
    mac, running, address: bound?.address ?? netInfo()?.address ?? null, port, tls: running ? 'TLS 1.2+, self-signed' : 'off',
    fingerprint: fp ?? null, upstream: upState, tailscale: ts, lastTlsError, tailnetOnly,
    log: log.slice(-50).reverse(), // newest first
    code: code && Date.now() < code.expires ? { payload: code.payload, expiresAt: new Date(code.expires).toISOString(), qr: qrReady } : null,
    pending: [...pending.values()].map(({ id, name, ip, at }) => ({ id, name, ip, at, expiresAt: new Date(at + approveTtl).toISOString() })),
    last: last && Date.now() - last.at < 60e3 ? { ...last, at: new Date(last.at).toISOString() } : null,
    // The APNs device token stays here: the Mac page shows only whether the phone gets pushes.
    // `pushKey`: this Mac has an APNs key (else no phone gets pushes). `pushes` and `pushFail`: see pushInfo.
    devices: devices.map(({ tokenHash, push, ...d }) => ({ ...d, push: push?.on === true && typeof push.token === 'string', ...pushInfo({ id: d.id, push }), ...(push?.reason ? { pushReason: push.reason } : {}), connections: devSockets.get(d.id)?.size ?? 0 })),
    pushKey: apns.push !== undefined,
    ...(apns.error ? { pushError: apns.error } : {}),
  })

  // ---- Mac admin page: loopback only, plain HTTP. ----
  let adminServer
  async function onAdmin(req, res) {
    const a = adminServer.address().port
    if (req.headers.host !== '127.0.0.1:' + a && req.headers.host !== 'localhost:' + a) return reply(res, 403, { error: 'bad host' }) // DNS-rebinding guard
    const path = urlOf(req)?.pathname
    if (req.method === 'GET' && path === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(readFileSync(join(HERE, 'admin.html'))) }
    if (req.method === 'GET' && path === '/state') return reply(res, 200, state())
    if (req.method === 'GET' && path === '/qr.png' && qrReady) { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' }); return res.end(readFileSync(join(dir, 'qr.png'))) }
    // Custom header forces a CORS preflight we never grant, so other web pages cannot drive these.
    if (req.method !== 'POST' || req.headers['x-dsh-admin'] !== '1') return reply(res, 404, { error: 'not found' })
    let b = {}
    try { b = JSON.parse((await readBody(req, 4096)) || '{}') } catch { return reply(res, 400, { error: 'bad request' }) }
    try {
      if (path === '/pair') { if (!running) await start(); else await refreshTs(); newCode() }
      else if (path === '/approve' || path === '/deny') {
        if (!settle(b.id, path === '/approve')) return reply(res, 409, { error: 'This request is no longer waiting. The iPhone stopped waiting or the request timed out. Scan the code again.' })
      }
      else if (path === '/revoke') revoke(b.id)
      else if (path === '/settings') {
        if (typeof b.tailnetOnly !== 'boolean') return reply(res, 400, { error: 'bad request' })
        saveJson(settingsFile, { tailnetOnly: b.tailnetOnly }) // a failed save changes nothing (500 below)
        tailnetOnly = b.tailnetOnly
        // An open connection that the new rule refuses closes now, not at its next reconnect.
        if (bound) for (const sock of conns) if (!allowed(sock.remoteAddress, sock.localAddress, bound, tailnetOnly)) sock.destroy()
        advertise()
      }
      else if (path === '/start') await start()
      else if (path === '/stop') await stop()
      else return reply(res, 404, { error: 'not found' })
      reply(res, 200, state())
    } catch (e) { reply(res, 500, { error: e.message }) }
  }
  function listenAdmin(p = opts.adminPort ?? Number(process.env.DSH_MOBILE_ADMIN_PORT ?? 19391)) {
    adminServer = createHttp(onAdmin)
    return new Promise((ok, bad) => { adminServer.once('error', bad); adminServer.listen(p, '127.0.0.1', () => ok(adminServer.address().port)) })
  }
  async function close() {
    closed = true
    clearInterval(watch); await stop(); for (const p of pending.values()) p.res.destroy(); adminServer?.close(); adminServer?.closeAllConnections(); apns.push?.close()
    if (logTimer) flushLog()
    if (seenDirty) try { saveDevices() } catch {}
  }

  /** An event from dsh-composer-plus itself (not from dsh's `$events`), for every connected phone. */
  const emit = (event, args) => toPhones({ type: 'emit', event, args })

  return { start, stop, close, state, newCode, settle, revoke, listenAdmin, emit, push: pushAll, get port() { return port }, get fingerprint() { return fp } }
}
