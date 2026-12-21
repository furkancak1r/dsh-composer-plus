// Action audit log and policy editor (8B.5): an append-only, hash-chained JSONL
// record of tool decisions and policy rules. Off by default. Arguments are
// reduced to a hash and non-sensitive key names; reasons are redacted. Built-in
// security decisions (protected files, blocked commands, native denials/asks)
// can never be loosened by a policy rule: rules only apply after the native
// gates and can only keep, ask or block an allowed tool.
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, constants, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export const AUDIT_PATH = '/api/composer-plus.audit-log';
export const AUDIT_MAX_ACTIVE = 256 * 1024;
export const AUDIT_MAX_ARCHIVES = 32;
export const AUDIT_MAX_RULES = 64;
export const AUDIT_RECENT = 200;
export const AUDIT_BUILTIN = ['protectedFiles', 'blockedCommands', 'nativeSandbox'];
const DECISIONS = ['allow', 'ask', 'block'];
const ACTIONS = ['allow', 'ask', 'block'];
const TYPES = ['tool', 'profile', 'policy', 'approval'];
const SOURCES = ['main', 'subagent', 'profile', 'watcher', 'job', 'schedule', 'system'];
const APPROVERS = ['native', 'policy', 'pending', 'profile', 'system', 'user', 'auto'];
const PATTERN = /^[A-Za-z0-9_.*?:\-]{1,64}$/;
const TOOL = /^[A-Za-z0-9_.:\-]{1,64}$/;
const SENSITIVE = /(token|secret|password|passwd|pwd|api[_-]?key|access[_-]?key|private[_-]?key|authorization|cookie|credential|private|session[_-]?key)/i;
const hash = (value) => createHash('sha256').update(value).digest('hex');
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max && !/[\x00-\x1f\x7f]/.test(v);

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { auditStatus: status });
}
/** Remove credentials, tokens and secret-like assignments from a short reason or note. */
export function redactReason(value, max = 300) {
  if (typeof value !== 'string') return '';
  let out = value
    // URL credentials: scheme://user:pass@host
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\/\s:@]+:[^\/\s@]+@/gi, '$1[redacted]@')
    // Authorization headers (Basic, Bearer, Digest, any scheme or raw value)
    .replace(/\b(proxy-)?authorization\s*[:=]\s*(?:(?:Basic|Bearer|Digest|Token)\s+)?[^\s,;]+/gi, '$1authorization=[redacted]')
    // Standalone auth schemes with a credential value
    .replace(/\b(Bearer|Basic|Digest|Token)\s+[A-Za-z0-9._~+\/=-]{4,}/gi, '$1 [redacted]')
    // Known token prefixes
    .replace(/\b(?:sk|pk|rk|ghp|gho|ghu|ghs|ghr|xox[baprs]|AKIA)[-_A-Za-z0-9]{6,}\b/g, '[redacted]')
    // key=value or key: value where the key names a secret (including *_KEY, *_PWD, *_SECRET)
    .replace(/\b([A-Za-z0-9_.-]*(?:secret|token|password|passwd|pwd|api[_-]?key|access[_-]?key|private[_-]?key|signing[_-]?key|encryption[_-]?key|client[_-]?secret|credential|cookie)[A-Za-z0-9_.-]*)\s*[:=]\s*\S+/gi, '$1=[redacted]')
    .replace(/\b((?:[A-Za-z0-9]+[_-])?key)\s*[:=]\s*\S+/gi, '$1=[redacted]')
    // CLI flags: --password hunter2, --token=..., -p? (only long names and common secret words)
    .replace(/\b(--?)?(password|passwd|pwd|token|secret|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret)\s+(?!-)[^\s,;]+/gi, (m, dash, key) => `${dash ?? ''}${key} [redacted]`)
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (out.length > max) out = out.slice(0, max - 1) + '…';
  return out;
}
/** Non-sensitive argument key names only; values never enter the log. */
export function argKeys(args) {
  if (!plain(args)) return [];
  return Object.keys(args).filter((key) => !SENSITIVE.test(key)).map((key) => key.replace(/[^A-Za-z0-9_.\-]/g, '').slice(0, 40)).filter(Boolean).slice(0, 16);
}
function readPrivate(path, max = 1024 * 1024) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return undefined;
  if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0) fail('Audit storage is not private', 503);
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const s = fstatSync(fd);
    if (!s.isFile() || s.size > max || s.ino !== stat.ino || s.dev !== stat.dev) fail('Audit storage changed', 503);
    return readFileSync(fd, 'utf8');
  } finally { closeSync(fd); }
}
function writePrivate(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = path + '.' + randomUUID();
  writeFileSync(tmp, JSON.stringify(value), { flag: 'wx', mode: 0o600, flush: true });
  renameSync(tmp, path);
}
function desktop(ctx, request) {
  try {
    const h = request.headers, peer = ctx.connection.browserPeer ?? ctx.connection.operator;
    const origin = new URL((ctx.get('webServer')?.protocol ?? 'http:') + '//' + h.get('host')).origin;
    return peer && ctx.connection.admit(request)?.peer === peer && h.has('host') &&
      h.get('sec-fetch-site') === 'same-origin' && !h.has('x-composer-plus-via') &&
      (request.method === 'GET' ? !h.has('origin') || h.get('origin') === origin :
        h.get('origin') === origin && /^application\/json(?:;|$)/i.test(h.get('content-type') ?? ''));
  } catch { return false; }
}
function rulePattern(pattern) {
  if (!PATTERN.test(pattern)) return null;
  const re = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp('^' + re + '$');
}
function validateRule(input) {
  if (!plain(input) || Object.keys(input).some((k) => !['id', 'pattern', 'action'].includes(k))) fail('Invalid policy rule');
  if (!rulePattern(input.pattern)) fail('Invalid policy pattern');
  if (!ACTIONS.includes(input.action)) fail('Invalid policy action');
  return { ...(typeof input.id === 'string' ? { id: input.id } : {}), pattern: input.pattern, action: input.action };
}
function safeRecord(line) {
  let value;
  try { value = JSON.parse(line); } catch { return null; }
  if (!plain(value) || typeof value.seq !== 'number' || !Number.isInteger(value.seq) || value.seq < 1) return null;
  if (typeof value.ts !== 'string' || Number.isNaN(Date.parse(value.ts))) return null;
  if (typeof value.prev !== 'string' || !/^[0-9a-f]{64}$/.test(value.prev) || typeof value.hash !== 'string' || !/^[0-9a-f]{64}$/.test(value.hash)) return null;
  const { prev, hash: h, ...payload } = value;
  if (hash(prev + '\n' + JSON.stringify(payload)) !== h) return null;
  return { ...value, payload };
}


/** Verify the audit log chain without a Host (CLI/tests): metadata and hashes only, never file contents in the result. */
export function verifyAuditLog(home, { maxActive = AUDIT_MAX_ACTIVE } = {}) {
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const logDir = join(dir, 'audit');
  const activeFile = join(logDir, 'events.jsonl');
  const archiveOf = (name) => /^events\.(\d+)\.jsonl$/.exec(name);
  const problems = [];
  let prev = '0'.repeat(64), seq = 1, events = 0, files = 0;
  try {
    const dirStat = lstatSync(logDir, { throwIfNoEntry: false });
    if (dirStat && (!dirStat.isDirectory() || (dirStat.mode & 0o077) !== 0)) {
      problems.push({ file: 'audit', problem: 'not a private real directory' });
      return { ok: false, files: 0, events: 0, problems };
    }
    const names = dirStat ? readdirSync(logDir) : [];
    const ordered = names.filter((n) => archiveOf(n)).sort((a, b) => Number(archiveOf(a)[1]) - Number(archiveOf(b)[1]));
    if (existsSync(activeFile)) ordered.push('events.jsonl');
    for (const name of ordered) {
      const file = join(logDir, name);
      let raw;
      try {
        const stat = lstatSync(file);
        if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0) { problems.push({ file: name, problem: 'not a private regular file' }); continue; }
        const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
        try {
          const s = fstatSync(fd);
          if (!s.isFile() || s.size > maxActive + 65536 || s.ino !== stat.ino || s.dev !== stat.dev) { problems.push({ file: name, problem: 'changed while reading' }); continue; }
          raw = readFileSync(fd, 'utf8');
        } finally { closeSync(fd); }
      } catch (error) { problems.push({ file: name, problem: 'unreadable' }); continue; }
      files += 1;
      for (const line of raw.split('\n')) {
        if (line.trim() === '') continue;
        const rec = safeRecord(line);
        if (!rec || rec.seq !== seq || rec.prev !== prev) { problems.push({ file: name, problem: 'chain broken' }); return { ok: false, files, events, problems }; }
        prev = rec.hash; seq += 1; events += 1;
      }
    }
  } catch (error) {
    problems.push({ file: 'audit', problem: error?.code ?? 'unreadable' });
  }
  return { ok: problems.length === 0, files, events, problems };
}
/** Move a broken log (active and archives) into an owner-only backup folder under audit/; never deletes and never rewrites events.
 * Run it while dsh is stopped: a live Host keeps its own chain position in memory. Returns ok only when a fresh verify passes. */
export function repairAuditLog(home) {
  const before = verifyAuditLog(home);
  if (before.ok) return { ...before, moved: 0, backup: '' };
  const logDir = join(home, 'storages', 'dsh-composer-plus', 'audit');
  const problems = [...before.problems];
  const moved = [];
  let backup = '';
  try {
    const info = lstatSync(logDir, { throwIfNoEntry: false });
    if (!info || !info.isDirectory() || (info.mode & 0o077) !== 0) {
      problems.push({ file: 'audit', problem: 'not a private real directory' });
      return { ...before, ok: false, moved: 0, backup: '', problems };
    }
    const files = readdirSync(logDir).filter((n) => n === 'events.jsonl' || /^events\.\d+\.jsonl$/.test(n));
    if (files.length > 0) {
      let name = `broken-${Date.now()}`;
      for (let n = 1; existsSync(join(logDir, name)); n += 1) name = `broken-${Date.now()}-${n}`;
      const target = join(logDir, name);
      mkdirSync(target, { mode: 0o700 });
      backup = name;
      for (const file of files) {
        try { renameSync(join(logDir, file), join(target, file)); moved.push(file); }
        catch (error) { problems.push({ file, problem: error?.code ?? 'rename failed' }); }
      }
      if (moved.length === 0) { try { rmdirSync(target); } catch { /* leave empty backup */ } backup = ''; }
    }
  } catch (error) {
    problems.push({ file: 'audit', problem: error?.code ?? 'repair failed' });
  }
  const after = verifyAuditLog(home);
  return { ok: after.ok, files: before.files, events: before.events,
    moved: moved.length, backup, problems: [...problems, ...after.problems.filter((p) => !problems.some((q) => q.file === p.file && q.problem === p.problem))] };
}

export function installAuditPolicy(ctx, home, { profileOf = () => undefined, sourceOf = () => undefined, maxActive = AUDIT_MAX_ACTIVE, maxArchives = AUDIT_MAX_ARCHIVES } = {}) {
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const logDir = join(dir, 'audit');
  const stateFile = join(dir, 'audit.json');
  const activeFile = join(logDir, 'events.jsonl');
  let state = { on: false, rules: [] };
  let closed = false;
  let integrity = true;
  let full = false;
  let records = [];
  let lastHash = '0'.repeat(64);
  let nextSeq = 1;
  const listeners = new Set();
  const get = (name) => { try { return ctx.get?.(name); } catch { return undefined; } };
  const log = (message) => ctx.logger?.warn?.(`dsh-composer-plus: audit: ${message}`);
  const archiveOf = (name) => /^events\.(\d+)\.jsonl$/.exec(name);

  // Load the switch/rules.
  try {
    const raw = readPrivate(stateFile);
    if (raw !== undefined) {
      const saved = JSON.parse(raw);
      if (!plain(saved) || typeof saved.on !== 'boolean' || !Array.isArray(saved.rules) || saved.rules.length > AUDIT_MAX_RULES
        || saved.checksum !== hash(JSON.stringify({ on: saved.on, rules: saved.rules }))) fail('Audit storage is damaged', 503);
      const patterns = new Set();
      const rules = saved.rules.map((r) => {
        const v = validateRule(r);
        if (!v.id || !/^rule_[0-9a-f-]{36}$/.test(v.id) || patterns.has(v.pattern)) fail('Audit storage is damaged', 503);
        patterns.add(v.pattern); return { id: v.id, pattern: v.pattern, action: v.action };
      });
      state = { on: saved.on, rules };
    }
  } catch (error) {
    if (error.code !== 'ENOENT') closed = true;
  }

  // Load and verify the whole log chain (archives in order, then active).
  const loadLog = () => {
    const parsed = [];
    let prev = '0'.repeat(64), seq = 1, ok = true;
    const files = [];
    try {
      if (existsSync(logDir)) {
        const names = readdirSync(logDir);
        files.push(...names.filter((n) => archiveOf(n)).sort((a, b) => Number(archiveOf(a)[1]) - Number(archiveOf(b)[1])));
      }
      if (existsSync(activeFile)) files.push('events.jsonl');
      for (const name of files) {
        const file = join(logDir, name);
        const raw = readPrivate(file, maxActive + 65536);
        if (raw === undefined) continue;
        for (const line of raw.split('\n')) {
          if (line.trim() === '') continue;
          const rec = safeRecord(line);
          if (!rec || rec.seq !== seq || rec.prev !== prev) { ok = false; continue; }
          prev = rec.hash; seq += 1; parsed.push(rec);
        }
      }
    } catch (error) {
      if (error.code !== 'ENOENT') { ok = false; log(`not read: ${error?.message ?? error}`); }
    }
    records = parsed;
    lastHash = prev;
    nextSeq = seq;
    integrity = ok;
  };
  loadLog();

  const saveState = () => {
    if (closed) fail('Audit storage unavailable', 503);
    writePrivate(stateFile, { on: state.on, rules: state.rules, checksum: hash(JSON.stringify({ on: state.on, rules: state.rules })) });
  };
  const audit = (event) => {
    try { ctx.auditPolicyAudit?.(event); } catch { /* optional hook */ }
  };
  const archiveCount = () => {
    try { return existsSync(logDir) ? readdirSync(logDir).filter((n) => archiveOf(n)).length : 0; } catch { return 0; }
  };
  const append = (input) => {
    if (!state.on || closed || full) return false;
    if (!integrity) { log('integrity check failed; refusing to append'); return false; }
    const decision = DECISIONS.includes(input.decision) ? input.decision : 'allow';
    const type = TYPES.includes(input.type) ? input.type : 'tool';
    const source = SOURCES.includes(input.source) ? input.source : 'main';
    const approver = APPROVERS.includes(input.approver) ? input.approver : 'system';
    const payload = {
      seq: nextSeq, ts: new Date().toISOString(), type,
      tool: typeof input.tool === 'string' && TOOL.test(input.tool) ? input.tool : 'unknown',
      decision, approver,
      project: text(input.project, 0, 120) ? input.project : '',
      chat: text(input.chat, 0, 128) ? input.chat : '',
      profile: text(input.profile, 0, 48) ? input.profile : '',
      argsHash: typeof input.argsHash === 'string' && /^[0-9a-f]{64}$/.test(input.argsHash) ? input.argsHash : '',
      argsKeys: Array.isArray(input.argsKeys) ? input.argsKeys.filter((k) => typeof k === 'string' && /^[A-Za-z0-9_.\-]{1,40}$/.test(k)).slice(0, 16) : [],
      reason: redactReason(input.reason, 300),
      source,
      sourceId: text(input.sourceId, 0, 128) ? input.sourceId : '',
      approval: text(input.approval, 0, 128) ? input.approval : '',
    };
    const line = JSON.stringify({ ...payload, prev: lastHash, hash: hash(lastHash + '\n' + JSON.stringify(payload)) }) + '\n';
    try {
      mkdirSync(logDir, { recursive: true, mode: 0o700 });
      const activeStat = lstatSync(activeFile, { throwIfNoEntry: false });
      if (activeStat && (!activeStat.isFile() || activeStat.nlink !== 1 || (activeStat.mode & 0o077) !== 0)) {
        integrity = false; log('active log is not a private regular file; refusing to append'); return false;
      }
      const size = activeStat ? activeStat.size : 0;
      if (size > 0 && size + Buffer.byteLength(line) > maxActive) {
        if (archiveCount() >= maxArchives) { full = true; log('log archive limit reached; refusing to append'); return false; }
        let n = 1;
        while (existsSync(join(logDir, `events.${n}.jsonl`))) n += 1;
        renameSync(activeFile, join(logDir, `events.${n}.jsonl`));
      }
      const fd = openSync(activeFile, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | constants.O_NOFOLLOW | constants.O_NONBLOCK, 0o600);
      try {
        const st = fstatSync(fd);
        if (!st.isFile() || st.nlink !== 1) { integrity = false; log('active log is not a regular file; refusing to append'); return false; }
        writeFileSync(fd, line);
      } finally { closeSync(fd); }
      const rec = safeRecord(line);
      if (rec) { records.push(rec); lastHash = rec.hash; nextSeq += 1; }
      return true;
    } catch (error) {
      log(`not written: ${error?.message ?? error}`);
      return false;
    }
  };
  const rootIdOf = (agent) => {
    const start = agent?.id ?? agent?.session?.id ?? agent?.session?.header?.id;
    if (!text(start, 1, 128)) return '';
    let id = start;
    const seen = new Set();
    for (;;) {
      if (seen.has(id)) return id;
      seen.add(id);
      const live = get('agents')?.get?.(id);
      const header = live?.session?.header ?? (id === start ? agent?.session?.header : undefined);
      if (header?.origin !== 'subagent') return id;
      const parent = header?.parentSession;
      if (!text(parent, 1, 128)) return id;
      const parentAgent = get('agents')?.get?.(parent);
      if (!parentAgent) return parent; // best known ancestor when the parent is no longer live
      id = parent;
    }
  };
  const record = (input) => append(input);
  const sourceInfoOf = (agent) => {
    let info;
    try { info = sourceOf?.(agent); } catch { info = undefined; }
    if (!plain(info) || !SOURCES.includes(info.source)) return undefined;
    return { source: info.source, sourceId: text(info.sourceId, 0, 128) ? info.sourceId : '' };
  };
  const recordTool = ({ tool, args, agent, decision, reason, approver }) => {
    const profile = profileOf(agent);
    const header = agent?.session?.header;
    const cwd = typeof header?.cwd === 'string' ? header.cwd : '';
    const from = sourceInfoOf(agent);
    return append({
      type: 'tool', tool, decision, approver, reason,
      project: cwd ? basename(cwd) : '',
      chat: rootIdOf(agent),
      profile: profile?.name ?? '',
      argsHash: hash(JSON.stringify(args ?? null)),
      argsKeys: argKeys(args),
      source: from?.source ?? (header?.origin === 'subagent' ? 'subagent' : profile ? 'profile' : 'main'),
      sourceId: from?.sourceId ?? '',
    });
  };
  const matchRule = (tool) => state.rules.find((rule) => {
    const re = rulePattern(rule.pattern);
    return re ? re.test(tool) : false;
  });
  const recordPolicy = (tool, reason, decision = 'allow') => append({
    type: 'policy', tool, decision, approver: 'system', reason, source: 'system',
  });
  const view = (query = {}) => {
    loadLog();
    const project = String(query.project ?? '').toLowerCase();
    const chat = String(query.chat ?? '').toLowerCase();
    const tool = String(query.tool ?? '').toLowerCase();
    const decision = String(query.decision ?? '');
    const limit = Math.min(AUDIT_RECENT, Math.max(1, Number(query.limit) || AUDIT_RECENT));
    const events = records.filter((r) => {
      const p = r.payload;
      return (!project || p.project.toLowerCase().includes(project)) && (!chat || p.chat.toLowerCase().includes(chat)) &&
        (!tool || p.tool.toLowerCase().includes(tool)) && (!decision || p.decision === decision);
    }).slice(-limit).reverse().map((r) => r.payload);
    return { on: state.on, rules: state.rules, builtIn: AUDIT_BUILTIN, integrity, full, archives: archiveCount(), events };
  };
  const exportLines = () => {
    loadLog();
    const out = [];
    try {
      if (existsSync(logDir)) {
        const names = readdirSync(logDir);
        const files = [...names.filter((n) => archiveOf(n)).sort((a, b) => Number(archiveOf(a)[1]) - Number(archiveOf(b)[1]))];
        if (existsSync(activeFile)) files.push('events.jsonl');
        for (const name of files) {
          const raw = readPrivate(join(logDir, name), maxActive + 65536);
          if (raw !== undefined) out.push(raw.trim());
        }
      }
    } catch { /* return what was verified in memory */ }
    return out.filter(Boolean).join('\n') + (out.filter(Boolean).length ? '\n' : '');
  };

  // An approval card that waits after our ask: remember the tool call and append the later
  // resolution as its own `approval` event (the first event stays append-only and unchanged).
  const pendingAsks = new Map(); // `${chat}\n${callId}` → pending tool info
  const pendingApprovals = new Map(); // approval id → pending tool info
  const rememberPending = (map, key, value) => {
    map.delete(key); map.set(key, value);
    if (map.size > 500) map.delete(map.keys().next().value);
  };
  ctx.on?.('session/event', (session, event) => {
    if (!state.on || closed || !event || typeof event.type !== 'string') return;
    const chatOf = () => rootIdOf({ id: session?.id, session });
    if (event.type === 'turn/end') {
      // An ask that never reached an approval card is stale once its turn ended.
      const chat = chatOf();
      for (const [k, v] of [...pendingAsks]) if (v.chat === chat) pendingAsks.delete(k);
      return;
    }
    if (event.type === 'tool/result') {
      const callId = event.data?.message?.source?.callId;
      if (typeof callId === 'string' && callId !== '') pendingAsks.delete(chatOf() + '\n' + callId);
      return;
    }
    if (event.type === 'approval/asked') {
      const d = event.data;
      if (!plain(d) || !text(d.id, 1, 128)) return;
      const chat = chatOf();
      const callId = typeof d.callId === 'string' && d.callId !== '' ? d.callId : '';
      let info;
      if (callId !== '') {
        // An explicit call id must match exactly; never consume another call's pending ask.
        const key = chat + '\n' + callId;
        info = pendingAsks.get(key);
        if (info !== undefined) pendingAsks.delete(key);
      } else {
        for (const [k, v] of [...pendingAsks].reverse()) if (v.chat === chat && (!d.toolName || v.tool === d.toolName)) { info = v; pendingAsks.delete(k); break; }
      }
      if (info === undefined) return;
      rememberPending(pendingApprovals, d.id, { ...info, auto: typeof d.reason === 'string' && /auto\s*review/i.test(d.reason) });
      return;
    }
    if (event.type === 'approval/decided') {
      const d = event.data;
      if (!plain(d) || !text(d.id, 1, 128)) return;
      const info = pendingApprovals.get(d.id);
      if (info === undefined) return;
      pendingApprovals.delete(d.id);
      const outcome = typeof d.outcome === 'string' ? d.outcome.slice(0, 40) : 'decided';
      const allowed = ['allowed-once', 'allowed-always', 'allowed', 'approved'].includes(outcome);
      const cancelled = ['cancelled', 'canceled'].includes(outcome);
      append({
        type: 'approval', tool: info.tool, decision: allowed ? 'allow' : 'block', approver: cancelled ? 'system' : info.auto ? 'auto' : 'user',
        project: info.project, chat: info.chat, profile: info.profile, argsHash: info.argsHash, argsKeys: info.argsKeys,
        reason: `Approval ${outcome}`, source: info.source, sourceId: info.sourceId, approval: d.id,
      });
    }
  });

  // Enforce rules after the native gates. A deny stays a deny; an ask stays an
  // ask unless the policy blocks it. Only an allowed tool can become ask/block.
  ctx.on?.('tools/pre-execute', async (exec, next) => {
    const downstream = await next();
    if (!state.on || closed) return downstream;
    const tool = typeof exec?.name === 'string' ? exec.name : '';
    let kind = downstream?.kind === 'deny' ? 'deny' : downstream?.kind === 'ask' ? 'ask' : 'allow';
    let decision = downstream;
    let approver = kind === 'deny' ? 'native' : kind === 'ask' ? 'pending' : 'native';
    let reason = downstream?.reason;
    if (kind !== 'deny') {
      const rule = matchRule(tool);
      if (rule) {
        if (rule.action === 'block') {
          kind = 'deny'; approver = 'policy';
          decision = { kind: 'deny', reason: `Audit policy rule ${rule.pattern} blocks the tool ${tool}.` };
          reason = decision.reason;
        } else if (rule.action === 'ask' && kind === 'allow') {
          kind = 'ask'; approver = 'policy';
          decision = { kind: 'ask', reason: `Audit policy rule ${rule.pattern} requires approval for the tool ${tool}.` };
          reason = decision.reason;
        }
      }
    }
    recordTool({ tool, args: exec?.arguments, agent: exec?.agent, decision: kind === 'deny' ? 'block' : kind, reason, approver });
    if (kind === 'ask' && typeof exec?.callId === 'string' && exec.callId !== '') {
      const agent = exec?.agent, header = agent?.session?.header;
      const profile = profileOf(agent); const from = sourceInfoOf(agent);
      const cwd = typeof header?.cwd === 'string' ? header.cwd : '';
      rememberPending(pendingAsks, rootIdOf(agent) + '\n' + exec.callId, {
        chat: rootIdOf(agent), callId: exec.callId, tool, argsHash: hash(JSON.stringify(exec?.arguments ?? null)), argsKeys: argKeys(exec?.arguments),
        project: cwd ? basename(cwd) : '', profile: profile?.name ?? '',
        source: from?.source ?? (header?.origin === 'subagent' ? 'subagent' : profile ? 'profile' : 'main'), sourceId: from?.sourceId ?? '',
      });
    }
    return decision;
  }, { prepend: true });

  ctx.connection.fetch.register({
    path: AUDIT_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      const reply = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });
      if (!desktop(ctx, request)) return reply({ error: 'Desktop authentication required' }, 403);
      if (closed) return reply({ error: 'Audit storage unavailable' }, 503);
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return reply({ error: 'Invalid request' }, 400); }
        try {
          if (plain(body) && Object.keys(body).length === 1 && typeof body.on === 'boolean') {
            if (body.on !== state.on) {
              if (!body.on) {
                recordPolicy('policy:switch', 'Audit log switched off', 'block');
                state.on = false;
                try { saveState(); } catch (error) { state.on = true; throw error; }
              } else {
                state.on = true;
                try { saveState(); } catch (error) { state.on = false; throw error; }
                recordPolicy('policy:switch', 'Audit log switched on', 'allow');
              }
              audit({ type: 'policy.switch', on: state.on });
            }
            return reply(view());
          }
          if (plain(body) && body.action === 'add-rule' && plain(body.rule)) {
            const v = validateRule(body.rule);
            if (state.rules.some((r) => r.pattern === v.pattern)) return reply({ error: `A rule for ${v.pattern} already exists` }, 409);
            if (state.rules.length >= AUDIT_MAX_RULES) return reply({ error: 'Too many policy rules' }, 409);
            const rule = { id: 'rule_' + randomUUID(), pattern: v.pattern, action: v.action };
            const prevRules = state.rules;
            state.rules = [...state.rules, rule];
            try { saveState(); } catch (error) { state.rules = prevRules; throw error; }
            recordPolicy('policy:add', `Added policy rule ${rule.pattern} (${rule.action})`);
            audit({ type: 'policy.add', pattern: rule.pattern, action: rule.action });
            return reply(view());
          }
          if (plain(body) && body.action === 'move-rule' && typeof body.id === 'string' && ['up', 'down'].includes(body.direction) && Object.keys(body).length === 3) {
            const index = state.rules.findIndex((r) => r.id === body.id);
            if (index < 0) return reply({ error: 'Unknown policy rule' }, 404);
            const target = body.direction === 'up' ? index - 1 : index + 1;
            if (target < 0 || target >= state.rules.length) return reply(view());
            const prevRules = state.rules;
            const next = [...state.rules];
            [next[index], next[target]] = [next[target], next[index]];
            state.rules = next;
            try { saveState(); } catch (error) { state.rules = prevRules; throw error; }
            const rule = state.rules[target];
            recordPolicy('policy:move', `Moved policy rule ${rule.pattern} (${rule.action}) to ${target + 1}`);
            audit({ type: 'policy.move', ruleId: rule.id, direction: body.direction });
            return reply(view());
          }
          if (plain(body) && body.action === 'remove-rule' && typeof body.id === 'string' && Object.keys(body).length === 2) {
            const removed = state.rules.find((r) => r.id === body.id);
            if (!removed) return reply({ error: 'Unknown policy rule' }, 404);
            const prevRules = state.rules;
            state.rules = state.rules.filter((r) => r.id !== body.id);
            try { saveState(); } catch (error) { state.rules = prevRules; throw error; }
            recordPolicy('policy:remove', `Removed policy rule ${removed.pattern} (${removed.action})`);
            audit({ type: 'policy.remove', ruleId: body.id });
            return reply(view());
          }
          return reply({ error: 'Invalid request' }, 400);
        } catch (error) {
          const status = error.auditStatus ?? (typeof error?.code === 'string' ? 503 : 400);
          return reply({ error: status === 503 ? 'Audit storage unavailable' : (error.auditStatus ? error.message : 'Audit operation failed') }, status);
        }
      }
      const url = new URL(request.url, 'http://localhost');
      if (url.searchParams.get('action') === 'export') {
        const body = exportLines();
        return new Response(body, { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store',
          'content-disposition': 'attachment; filename="composer-plus-audit.jsonl"', 'x-audit-integrity': String(integrity) } });
      }
      const query = Object.fromEntries(url.searchParams.entries());
      return reply(view(query), 200, { 'x-audit-integrity': String(integrity) });
    },
  });

  ctx.effect?.(() => () => {
    closed = true; listeners.clear(); pendingAsks.clear(); pendingApprovals.clear();
  }, 'dsh-composer-plus: audit policy');
  const status = () => ({ on: state.on && !closed, integrity, full, archives: archiveCount(), rules: state.rules.length, builtIn: AUDIT_BUILTIN });
  return { record, recordTool, view, exportLines, status, ready: Promise.resolve(), isOn: () => state.on && !closed, integrity: () => integrity, onSwitch: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
}
