import { execFile, spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync,
  readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, sep } from 'node:path';
import { open, realpath, readdir, lstat } from 'node:fs/promises';
import { promisify } from 'node:util';
import { EventLog } from './pdos/store/event-log.mjs';
import { desktopRequest } from './desktop-request.mjs';
import { foldersOf, soleFolder, workspacesWithPath } from './host/services.mjs';

const exec = promisify(execFile);
const sha = /^[a-f0-9]{40}$/;
const hash = data => createHash('sha256').update(data).digest('hex');
const inside = (p, base) => p === base || p.startsWith(base + sep);
const exists = path => lstatSync(path, { throwIfNoEntry: false }) !== undefined;
function requireSafe(ok) { if (!ok) throw new Error('Worktree retirement deferred'); }
function identity(path) {
  const s = lstatSync(path, { bigint: true });
  requireSafe(s.isDirectory() && realpathSync(path) === path);
  return [s.dev, s.ino, s.birthtimeNs].join(':');
}
function read(path, max = 1024 * 1024, mode) {
  requireSafe(realpathSync(path) === path && lstatSync(path).isFile());
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  try {
    const s = fstatSync(fd);
    requireSafe(s.isFile() && s.nlink === 1 && s.size <= max && realpathSync(path) === path &&
      (!mode || (s.mode & 0o777) === parseInt(mode.slice(-3), 8)));
    const data = readFileSync(fd);
    requireSafe(data.length === s.size && fstatSync(fd).ctimeMs === s.ctimeMs);
    return data;
  } finally { closeSync(fd); }
}
const text = path => read(path).toString('utf8');
function syncDir(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); } finally { closeSync(fd); }
}
function move(from, to, stamp) {
  requireSafe(identity(from) === stamp && !exists(to));
  renameSync(from, to);
  syncDir(dirname(from));
  syncDir(dirname(to));
  requireSafe(identity(to) === stamp);
}

// Use only system Git, no inherited GIT_*, global config, pagers, hooks, network or lazy fetching.
const env = { PATH: '/usr/bin:/bin', LC_ALL: 'C', HOME: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: '',
  GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1' };
const flags = ['--no-replace-objects', '-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false',
  '-c', 'core.useReplaceRefs=false', '-c', 'core.commitGraph=false', '-c', 'gc.auto=0'];
async function git(cwd, args, signal) {
  const { stdout, stderr } = await exec('/usr/bin/git', [...flags, ...args], {
    cwd, signal, env, timeout: 5000, maxBuffer: 1024 * 1024, encoding: 'buffer',
  });
  const darwinWarning = "git: warning: confstr() failed with code 5: couldn't get path of DARWIN_USER_TEMP_DIR; using /tmp instead\n";
  requireSafe((!stderr.length || stderr.toString() === darwinWarning) && Buffer.from(stdout.toString()).equals(stdout));
  return stdout.toString();
}

function config(common, locked = false) {
  // Reject includes, custom worktrees, extensions, filters, external helpers and ambiguous syntax.
  let section;
  for (const raw of text(join(common, 'config')).split('\n')) {
    const line = raw.trim();
    if (!line || /^[#;]/.test(line)) continue;
    requireSafe(!line.includes('\\'));
    if (line.startsWith('[')) {
      requireSafe(/^\[(core|remote "[\w.-]+"|branch "[\w./-]+"|user)\]$/i.test(line));
      section = line.slice(1).split(/[ "\]]/)[0].toLowerCase();
    } else if (section === 'core') {
      requireSafe(/^(?:repositoryformatversion\s*=\s*0|bare\s*=\s*false|(?:filemode|logallrefupdates|ignorecase|precomposeunicode)\s*=\s*(?:true|false))$/i.test(line));
    } else if (section === 'branch') requireSafe(/^(?:remote|merge)\s*=\s*[\w./-]+$/i.test(line));
    else requireSafe(section && /^(?:name|email|url|fetch)\s*=/i.test(line));
  }
  for (const name of ['shallow', 'info/grafts', 'info/attributes', 'objects/info/alternates', 'objects/info/http-alternates',
    'refs/replace', 'config.worktree', 'config.lock', 'index.lock', ...(locked ? [] : ['HEAD.lock']), 'MERGE_HEAD', 'rebase-merge', 'rebase-apply',
    'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_START', ...(locked ? [] : ['packed-refs.lock'])]) requireSafe(!exists(join(common, name)));
  for (const name of ['objects', 'refs', 'refs/heads', 'logs', 'logs/refs', 'logs/refs/heads', 'worktrees']) identity(join(common, name));
  if (exists(join(common, 'hooks'))) {
    identity(join(common, 'hooks'));
    requireSafe(readdirSync(join(common, 'hooks')).every(n => n.endsWith('.sample')));
  }
  if (exists(join(common, 'packed-refs'))) requireSafe(!text(join(common, 'packed-refs')).includes('refs/replace/'));
}

function paths(r) {
  requireSafe(isAbsolute(r.root) && r.root !== '/' && /^[\w-][\w./-]{0,159}$/.test(r.branch) &&
    !r.branch.includes('..') && !r.branch.split('/').some(x => !x || x.startsWith('.') || x.endsWith('.lock')) &&
    !['main', 'master', 'HEAD'].includes(r.branch));
  const common = join(r.root, '.git'), parent = join(r.root, '.worktrees');
  const tree = join(parent, r.branch.replaceAll('/', '-'));
  const ref = 'refs/heads/' + r.branch;
  return { common, parent, tree, ref, log: join(common, 'logs', ref), admin: join(common, 'worktrees', basename(tree)) };
}
function inspect(r, locked = false) {
  const { common, parent, tree, ref, admin, log } = paths(r);
  const ids = [r.root, common, parent, tree, admin].map(identity);
  if (r.ids) requireSafe(ids.every((v, i) => v === r.ids[i]));
  config(common, locked);
  requireSafe(text(join(common, 'HEAD')) === 'ref: refs/heads/main\n' &&
    text(join(tree, '.git')) === 'gitdir: ' + admin + '\n' &&
    text(join(admin, 'gitdir')) === join(tree, '.git') + '\n' && text(join(admin, 'commondir')) === '../..\n' &&
    text(join(admin, 'HEAD')) === 'ref: ' + ref + '\n');
  if (exists(join(admin,'refs'))) { identity(join(admin,'refs')); requireSafe(!readdirSync(join(admin,'refs')).length); }
  requireSafe(readdirSync(admin).every(name => ['refs','HEAD','index','gitdir','commondir','logs','ORIG_HEAD','COMMIT_EDITMSG', ...(locked ? ['HEAD.lock'] : [])].includes(name)));
  identity(join(admin, 'logs'));
  requireSafe(readdirSync(join(admin, 'logs')).every(name => name === 'HEAD'));
  for (const name of readdirSync(join(common, 'worktrees'))) {
    const other = join(common, 'worktrees', name);
    if (other === admin) continue;
    identity(other);
    requireSafe(text(join(other, 'HEAD')).trim() !== 'ref: ' + ref && !inside(dirname(text(join(other, 'gitdir')).trim()), tree));
  }
  const tip = text(join(common, ref)).trim(), main = text(join(common, 'refs/heads/main')).trim();
  requireSafe(sha.test(tip) && sha.test(main));
  const logStat = lstatSync(log, { bigint: true });
  const logId = [logStat.dev, logStat.ino, logStat.birthtimeNs].join(':');
  const history = text(log);
  const lines = history.trimEnd().split('\n');
  requireSafe(lines.length <= 2048 && history.endsWith('\n') && lines.every(line =>
    /^[0-9a-f]{40} [0-9a-f]{40} [^<>\r\n\t]+ <[^<>\r\n\t]*> \d+ [+-]\d{4}\t[^\r\n]+$/.test(line)));
  const initial = lines[0] + '\n';
  requireSafe(initial.startsWith('0'.repeat(40) + ' ' + (r.base ?? tip) + ' ') &&
    /\tbranch: Created from (?:HEAD|main|refs\/heads\/main)\n$/.test(initial));
  if (!r.ids) {
    requireSafe(lines.length === 1 && main === tip);
    return { ids, base: tip, birth: hash(initial), logId };
  }
  requireSafe(logId === r.logId && hash(initial) === r.birth && tip !== r.base);
  let last = r.base;
  for (const line of lines.slice(1)) {
    requireSafe(line.startsWith(last + ' ') && /\tcommit(?: \([^)]+\))?: /.test(line));
    last = line.slice(41, 81);
    requireSafe(sha.test(last));
  }
  requireSafe(last === tip && text(join(admin, 'logs/HEAD')).trimEnd().split('\n').at(-1).slice(41, 81) === tip);
  return { tip, main, history };
}

// Git status can hide private bytes. Compare every name, type, mode and raw blob against the commit.
async function verifyFiles(tree, listing, signal) {
  const files = new Map(), dirs = new Set();
  for (const line of listing.split('\0').slice(0, -1)) {
    const [, mode, oid, name] = /^(100644|100755) blob ([0-9a-f]{40})\t([^\r\n\t]+)$/.exec(line) ?? [];
    requireSafe(name && !/(^|\/)\.(?:git|gitattributes|gitmodules)(\/|$)/i.test(name));
    files.set(name, { mode, oid });
    for (let d = dirname(name); d !== '.'; d = dirname(d)) dirs.add(d);
  }
  requireSafe(files.size + dirs.size <= 3000);
  let left = 32 * 1024 * 1024;
  async function walk(dir) {
    const path = join(tree, dir);
    signal.throwIfAborted();
    requireSafe(await realpath(path) === path);
    for (const entry of await readdir(path)) {
      signal.throwIfAborted();
      if (!dir && entry === '.git') continue;
      const name = join(dir, entry);
      if (dirs.delete(name)) await walk(name);
      else {
        const file = files.get(name);
        requireSafe(file);
        const full = join(tree, name);
        requireSafe(await realpath(full) === full && (await lstat(full)).isFile());
        const fd = await open(full, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
        let data;
        try {
          const stat = await fd.stat();
          requireSafe(stat.isFile() && stat.nlink === 1 && stat.size <= Math.min(left, 4194304) &&
            (stat.mode & 0o777) === parseInt(file.mode.slice(-3), 8) && await realpath(full) === full);
          data = Buffer.alloc(stat.size);
          requireSafe((await fd.read(data)).bytesRead === stat.size && (await fd.stat()).ctimeMs === stat.ctimeMs);
        } finally { await fd.close(); }
        left -= data.length;
        requireSafe(createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex') === file.oid);
        files.delete(name);
      }
    }
  }
  await walk('');
  requireSafe(!files.size && !dirs.size);
}

async function clean(r, signal) {
  const { tree, admin } = paths(r);
  const snap = inspect(r);
  for (const pair of [[r.base, snap.tip], [snap.tip, snap.main]])
    await git(r.root, ['merge-base', '--is-ancestor', ...pair], signal);
  const listing = await git(r.root, ['ls-tree', '-rz', snap.tip], signal);
  const expected = listing.replace(/^(\d+?) blob ([a-f0-9]{40})\t/gm, 'H $1 $2 0\t')
    .replace(/\0(\d+) blob ([a-f0-9]{40})\t/g, '\0H $1 $2 0\t');
  const index = hash(read(join(admin, 'index'), 4194304));
  for (const option of ['-v', '-f']) requireSafe(await git(tree, ['ls-files', '--stage', option, '-z'], signal) === expected);
  await verifyFiles(tree, listing, signal);
  return { ...snap, listing, index };
}

// Acquire Git's ref locks before moving either directory. EOF before commit aborts the transaction.
function transaction(r, snap, signal, stage) {
  signal.throwIfAborted();
  const { ref } = paths(r);
  return new Promise((resolve, reject) => {
    const child = spawn('/usr/bin/git', [...flags, 'update-ref', '--no-deref', '--stdin'], {
      cwd: r.root, env, stdio: ['pipe', 'pipe', 'ignore'], timeout: 15000,
    });
    const lifetime = new AbortController();
    let sent = false, output = '';
    const abort = () => { if (!sent) child.stdin.destroy(); };
    signal.addEventListener('abort', abort, { once: true });
    child.on('error', reject);
    child.stdin.on('error', abort);
    child.once('close', code => {
      lifetime.abort();
      signal.removeEventListener('abort', abort);
      if (code === 0 && sent && output.endsWith('commit: ok\n')) resolve();
      else reject(new Error('Ref transaction aborted'));
    });
    child.stdout.on('data', chunk => {
      output += chunk;
      if (sent || !output.endsWith('prepare: ok\n')) return;
      const live = AbortSignal.any([signal, lifetime.signal]);
      Promise.resolve().then(() => stage(live)).then(final => {
        live.throwIfAborted();
        final();
        sent = true;
        child.stdin.end('commit\n');
      }).catch(abort);
    });
    child.stdin.write('start\nverify refs/heads/main ' + snap.main +
      '\ncreate refs/composer-plus/retired/' + r.id + ' ' + snap.tip + '\ndelete ' +
      ref + ' ' + snap.tip + '\nprepare\n');
  });
}

function quietAgent(a) {
  requireSafe(a.status === 'idle' && a.phase?.kind === 'idle' &&
    a.inbox.nextStep.length === 0 && a.inbox.nextTurn.length === 0);
  const events = a.session.snapshotEvents().slice(a.session.inheritedEventCount ?? 0);
  const edge = events.findLast(e => e.type === 'turn/end' || e.type === 'turn/start');
  requireSafe(edge?.type === 'turn/end' && edge.data.reason.kind === 'completed');
  const pending = new Set();
  for (const e of events) {
    if (e.type === 'approval/asked') pending.add(e.data.id);
    if (e.type === 'approval/decided') pending.delete(e.data.id);
  }
  requireSafe(!pending.size);
}

// One unresolved terminal/job can use a different cwd from its owner. Neither RC's
// public terminal list includes pending browser allocations. Unknown layouts veto.
async function inactive(ctx, r, signal, checkExtra, scheduleFence) {
  const get = name => ctx.get(name);
  const { tree } = paths(r);
  const agents = get('agents'), sessions = get('sessions'), registry = workspacesWithPath(get('workspaceRegistry'));
  const jobs = get('jobs'), browser = get('terminalController'), pty = get('terminals');
  const children = get('subagents');
  const schedule = get('schedule');
  scheduleFence(schedule);
  requireSafe(typeof jobs.events?.subscribe === 'function' && get('approval') && browser.owners instanceof Map && children?.listDescendants);
  const catalog = await ctx.sessionQuery.listSessions(signal);
  requireSafe(Array.isArray(catalog) && catalog.length <= 2000);
  const records = new Map(catalog.map(x => [x.header.id, x.header]));
  const relevant = (path, historical = false) => {
    requireSafe(isAbsolute(path));
    if (inside(path, tree)) return true;
    let existing = path;
    while (true) {
      try { return inside(realpathSync(existing), tree); }
      catch (error) {
        if (!historical || error.code !== 'ENOENT' || exists(existing) || dirname(existing) === existing) throw error;
        existing = dirname(existing);
      }
    }
  };
  const ids = new Set([r.sessionId]);
  for (const w of registry.list()) {
    if (w.id === r.workspaceId || foldersOf(w).some(path => relevant(path, true))) {
      requireSafe(w.id === r.workspaceId && w.path === tree && soleFolder(w) && w.sessionIds.includes(r.sessionId));
      for (const id of w.sessionIds) ids.add(id);
    }
  }
  requireSafe(registry.list().filter(w => w.id === r.workspaceId).length === 1);
  for (const s of sessions.list()) requireSafe(records.has(s.id));
  for (const [id, h] of records) if (relevant(h.cwd, true)) ids.add(id);
  for (const a of agents.list()) {
    requireSafe(records.has(a.id) && a.status === 'idle' && a.phase?.kind === 'idle');
    if (pty) requireSafe(pty.hasOwnerActivity(a) === false);
    const current = get('workingDirectory')?.get(a.session) ?? a.session.header.cwd;
    if (relevant(current)) ids.add(a.id);
  }
  for (const id of [...ids]) {
    for (const child of await children.listDescendants(id, signal)) {
      requireSafe(child.kind === 'child' && records.has(child.id));
      ids.add(child.id);
    }
  }
  // dsh 0.2.2 and later: list() gives one page of all tasks and does not take a chat. catalog() gives every task in each
  // dsh; before 0.2.2 a task has only its chat, without a target. An ended task does not run again; a status that this
  // module does not know counts as planned.
  const tasks = schedule ? await schedule.catalog() : [];
  requireSafe(Array.isArray(tasks));
  const planned = tasks.filter(task => task.status !== 'ended' && task.status !== 'inactive');
  for (const { create } of planned.map(task => task.target ?? {})) {
    requireSafe(create?.workspaceId !== r.workspaceId && !(create?.cwd && relevant(create.cwd, true)));
  }
  for (const id of ids) {
    const a = agents.get(id);
    requireSafe(records.has(id) && a && (id !== r.sessionId || a.session.header.cwd === tree));
    quietAgent(a);
    if (!schedule) requireSafe(!a.session.snapshotEvents().some(e => e.type === 'schedule/change'));
    else requireSafe(!planned.some(task => (task.target?.sessionId ?? task.sessionId) === id));
    await bounded(AbortSignal.any([signal, AbortSignal.timeout(1500)]), a.whenIdle());
    signal.throwIfAborted();
    const activity = await ctx.waterfall('workspace/session-activity', { sessionId: id }, () => Promise.resolve([]));
    requireSafe(Array.isArray(activity) && activity.length === 0);
  }
  function verify() {
    signal.throwIfAborted();
    scheduleFence(schedule);
    for (const owner of browser.owners.values()) requireSafe(owner.pending?.size === 0);
    for (const id of new Set([undefined, ...records.keys(), ...browser.owners.keys()])) {
      if (id !== undefined) requireSafe(browser.list(id).every(t => t.state === 'exited'));
      requireSafe(jobs.list(id).every(j => ['completed','failed','cancelled','succeeded','killed'].includes(j.status)));
    }
    for (const a of agents.list()) {
      requireSafe(records.has(a.id) && a.status === 'idle' && a.phase?.kind === 'idle');
      if (pty) requireSafe(pty.hasOwnerActivity(a) === false);
    }
    for (const id of ids) quietAgent(agents.get(id));
    requireSafe(checkExtra(r));
  }
  verify();
  return verify;
}

export const CLEANUP_PATH = '/api/composer-plus.merged-worktree-cleanup';

function bounded(signal, operation) {
  signal.throwIfAborted();
  let abort;
  const cancelled = new Promise((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
  });
  return Promise.race([operation, cancelled]).finally(() => signal.removeEventListener('abort', abort));
}

export function installMergedWorktreeCleanup(ctx, home, { checkExtra = () => true, version, platform = process.platform } = {}) {
  if (typeof ctx.effect !== 'function' || typeof ctx.on !== 'function') return;
  // The journal relies on POSIX only: /usr/bin/git, /dev/null, directory fsync and uid checks on private folders.
  // win32 gets no storage, listener or timer. The route stays so Settings shows a clear platform note.
  if (platform === 'win32') {
    ctx.connection.fetch.register({
      path: CLEANUP_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
      async fetch(request) {
        const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
        if (!desktopRequest(ctx, request)) return reply({ error: 'Desktop authentication required' }, 403);
        if (request.method === 'POST') {
          const body = await request.json().catch(() => null);
          if (!body || Object.keys(body).join() !== 'on' || typeof body.on !== 'boolean') return reply({ error: 'Invalid switch' }, 400);
        }
        return reply({ on: false, supported: false });
      },
    });
    return { begin: () => undefined, tick: () => undefined, moving: () => false };
  }
  try { if (exists(home)) home = realpathSync(home); } catch { return; }
  const dir = join(home, 'storages', 'dsh-composer-plus', 'merged-worktree-cleanup');
  const log = new EventLog(dir);
  function scheduleFence(expected) {
    // Cordis returns fresh tracing proxies. The instance's domain-ready promise
    // remains stable across lookups, even if the proxy wrapper changes.
    const current = ctx.get('schedule');
    if (expected) {
      requireSafe(current === expected || (expected.ready instanceof Promise && current?.ready === expected.ready));
      return;
    }
    requireSafe(!current && !ctx.get('schedule', false));
    // Only RC0's stock Web bundle omits the experimental scheduler. Check both
    // storage layouts and in-flight opens before accepting that absence.
    requireSafe(version === '0.2.0-rc.2');
    const facility = ctx.get('storageDomain');
    const backend = ctx.get('storage').backend.get('json');
    const root = join(home, 'storages');
    requireSafe((facility.config.routes?.schedule ?? facility.config.backend) === 'json' &&
      !facility.reserved.has('schedule') && !facility.domains.has('schedule') &&
      backend.closed === false && !backend.open.has('schedule') && !backend.opening.has('schedule') &&
      realpathSync(backend.root) === root && !exists(join(root, 'schedule')) && !exists(join(root, 'schedule.json')));
  }
  const records = new Map();
  let on = false, closed = false, epoch = 0, timer, wake, scan, controller, cursor = 0;
  const listeners = [];
  const warn = (error) => ctx.logger?.warn?.('dsh-composer-plus: merged worktree cleanup unavailable: ' + String(error?.message ?? error).slice(0, 300));
  const cache = join(home, 'cache', 'dsh-composer-plus');
  const keyPath = dir + '.key', headPath = join(cache, 'merged-worktree-cleanup.head');
  let revoked = false;
  function privateCache() {
    identity(cache);
    const info = lstatSync(cache);
    requireSafe(info.uid === process.getuid() && !(info.mode & 0o077));
    return identity(cache);
  }
  // Keep the authorization checkpoint outside the replaceable journal. An acknowledged
  // switch must survive rollback of the entire journal directory, including a valid prefix.
  function commitment() {
    return createHmac('sha256', key).update(JSON.stringify(['head', sequence, chain, on])).digest('hex');
  }
  function checkpoint() {
    privateCache();
    const tmp = headPath + '.' + randomUUID();
    writeFileSync(tmp, commitment(), { flag: 'wx', mode: 0o600, flush: true });
    renameSync(tmp, headPath);
    syncDir(dirname(headPath));
  }
  // Watcher dispatch can outlive its chat. A missing journal means no durable jobs yet.
  const jobFile = join(dirname(dir), 'jobs', 'events.jsonl');
  function jobFence(r) {
    if (!exists(jobFile)) return () => requireSafe(!exists(jobFile));
    const before = stamp(jobFile), jobs = new Map();
    let seq = 0;
    for (const line of text(jobFile).trimEnd().split('\n')) {
      const event = JSON.parse(line);
      requireSafe(event.type === 'job' && event.seq === ++seq && hash(JSON.stringify(event.job)) === event.hash);
      jobs.set(event.job.id, event.job);
    }
    for (const j of jobs.values()) requireSafe(['done','failed','cancelled'].includes(j.state) ||
      (j.workspaceId !== r.workspaceId && j.sessionId !== r.sessionId && j.state !== 'running'));
    return () => requireSafe(stamp(jobFile) === before);
  }
  let key, pinned, chain = '', sequence = 0;
  function stamp(path) {
    const st = lstatSync(path, { bigint: true });
    requireSafe(st.isFile() && st.nlink === 1n && !(st.mode & 0o077n) && realpathSync(path) === path);
    return [st.dev, st.ino, st.birthtimeNs, st.size, st.ctimeNs].join(':');
  }
  function snapshot() {
    const file = stamp(log.file);
    return {
      owner: [identity(dir), privateCache(), stamp(keyPath), stamp(log.lockFile), file.split(':').slice(0,3)].join('|'),
      head: exists(headPath) ? stamp(headPath) : null, file,
    };
  }
  function trusted() {
    const current = snapshot();
    requireSafe(log.owned && current.owner === pinned.owner && current.file === pinned.file &&
      current.head === pinned.head && lstatSync(log.file).size < 8388608);
  }
  const sign = event => createHmac('sha256', key).update(chain).update(JSON.stringify(event)).digest('hex');
  function apply({ mac, ...event }) {
    requireSafe(event.seq === sequence + 1 && sign(event) === mac);
    sequence++;
    chain = mac;
    if (event.type === 'revoke') {
      requireSafe(event.on === false);
      records.clear();
      on = false;
      epoch++;
      return;
    }
    if (event.type === 'switch') {
      requireSafe(typeof event.on === 'boolean' && event.on !== on);
      on = event.on;
      epoch++;
      return;
    }
    const r = event.receipt;
    requireSafe(event.type === 'receipt' && /^[a-f0-9-]{36}$/.test(r.id));
    const prev = records.get(r.id);
    if (r.state === 'managed') requireSafe(on && !prev);
    else {
      requireSafe(prev && Object.keys(prev).every(k => k === 'state' || JSON.stringify(prev[k]) === JSON.stringify(r[k])));
      requireSafe(r.state === 'moving' ? on && prev.state === 'managed' :
        ['restored','retired'].includes(r.state) && prev.state === 'moving');
    }
    if (['retired','restored'].includes(r.state)) records.delete(r.id);
    else records.set(r.id, r);
  }
  function append(data) {
    trusted();
    const event = { ...data, seq: sequence + 1, ts: Date.now() };
    const stored = log.append({ ...event, mac: sign(event) });
    const next = snapshot();
    requireSafe(next.owner === pinned.owner && next.head === pinned.head);
    apply(stored);
    checkpoint();
    pinned = snapshot();
    requireSafe(pinned.owner === next.owner && pinned.file === next.file && read(headPath, 64).toString() === commitment());
  }
  const save = receipt => append({ type: 'receipt', receipt });
  function openLog() {
    if (log.owned) return trusted();
    for (const folder of [join(home,'storages'), dirname(dir), dir, dirname(cache), cache]) {
      if (!exists(folder)) {
        if (!exists(home)) mkdirSync(home, { recursive: true, mode: 0o700 });
        mkdirSync(folder, { mode: 0o700 });
        syncDir(dirname(folder));
      }
      identity(folder);
    }
    privateCache();
    identity(dir);
    requireSafe(!(lstatSync(dir).mode & 0o077));
    const fresh = !exists(keyPath);
    if (fresh) {
      requireSafe(!exists(log.file) && !exists(headPath));
      writeFileSync(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600, flush: true });
      syncDir(dirname(dir));
      writeFileSync(log.file, '', { flag: 'wx', mode: 0o600, flush: true });
      syncDir(dir);
    }
    stamp(keyPath);
    key = read(keyPath, 32);
    requireSafe(key.length === 32);
    const bytes = read(log.file, 8388608);
    if (exists(log.lockFile)) read(log.lockFile, 4096);
    // Reject malformed tails before EventLog can truncate a damaged switch.
    requireSafe(!bytes.length || bytes.at(-1) === 10);
    for (const line of bytes.toString().split('\n').slice(0,-1)) apply(JSON.parse(line));
    if (fresh) checkpoint();
    requireSafe(log.open().length === sequence);
    pinned = snapshot();
    if (!pinned.head || read(headPath, 64).toString() !== commitment()) {
      // Cache purge or restored backup. Only a new, authenticated OFF action
      // may re-enroll. Preserve quarantine and the original journal as evidence.
      revoked = true;
      records.clear();
      on = false;
    }
  }
  // Capture only a fresh worktree observed while enabled. Nothing is inferred from a scan.
  function begin(root) {
    if (!on || closed || records.size >= 128) return;
    const version = epoch;
    try {
      root = realpathSync(root);
      const common = join(root, '.git');
      const origin = identity(common);
      requireSafe(text(join(common, 'HEAD')) === 'ref: refs/heads/main\n');
      const base = text(join(common, 'refs/heads/main')).trim();
      requireSafe(sha.test(base));
      return (branch, path) => {
        try {
          const r = { id: randomUUID(), root, branch, state: 'managed' };
          requireSafe(on && !closed && epoch === version && paths(r).tree === path && identity(common) === origin);
          Object.assign(r, inspect(r));
          requireSafe(r.base === base && !inside(realpathSync(dir), root));
          return (workspaceId, sessionId) => {
            if (on && !closed && epoch === version && workspaceId && sessionId && records.size < 128)
              try { save({ ...r, workspaceId, sessionId }); } catch { closed = true; stop(); if (!scan) log.close(); }
          };
        } catch { /* unsupported repositories remain unmanaged */ }
      };
    } catch { /* not on a supported main */ }
  }

  async function recover(r) {
    trusted();
    const { tree, admin, common, parent, ref } = paths(r);
    const dest = join(dir, r.id);
    const backup = 'refs/composer-plus/retired/' + r.id;
    function validate() {
      trusted();
      requireSafe(identity(dest) === r.dest && identity(r.root) === r.ids[0] && identity(common) === r.ids[1] &&
        identity(parent) === r.ids[2] && identity(dirname(admin)) === r.adminParent);
      config(common);
      recoveryPath(common, r.id);
      for (const name of [backup, ref]) {
        const path = join(common, name);
        if (exists(path)) requireSafe(text(path) === r.tip + '\n');
      }
    }
    validate();
    const refs = await git(r.root, ['for-each-ref', '--format=%(refname) %(objectname)', backup, ref]);
    validate();
    if (refs === backup + ' ' + r.tip + '\n') {
      requireSafe(!exists(join(common, ref)) && !exists(tree) && !exists(admin) &&
        identity(join(dest, 'tree')) === r.ids[3] && identity(join(dest, 'admin')) === r.ids[4]);
      save({ ...r, state: 'retired' });
      return;
    }
    requireSafe(refs === ref + ' ' + r.tip + '\n' && !exists(join(common, backup)));
    for (const [name, target, stamp] of [['admin', admin, r.ids[4]], ['tree', tree, r.ids[3]]]) {
      const source = join(dest, name);
      if (exists(source)) move(source, target, stamp);
      else requireSafe(identity(target) === stamp);
    }
    // Do not automatically retry a partially completed retirement.
    save({ ...r, state: 'restored' });
  }

  function recoveryPath(common, id, vacant = false) {
    for (const prefix of ['refs','logs/refs']) {
      for (const suffix of ['composer-plus','composer-plus/retired']) {
        const path = join(common, prefix, suffix);
        if (exists(path)) identity(path);
      }
      if (vacant) requireSafe(!exists(join(common, prefix, 'composer-plus/retired', id)));
    }
  }
  async function retire(r, signal) {
    trusted();
    if (r.state === 'moving') return recover(r);
    const { tree, admin, common, parent, ref } = paths(r);
    const scheduler = ctx.get('schedule');
    scheduleFence(scheduler);
    const noJobs = jobFence(r);
    const snap = await clean(r, signal);
    const verify = await bounded(signal, inactive(ctx, r, signal, checkExtra, scheduleFence));
    const dest = join(realpathSync(dir), r.id);
    requireSafe(lstatSync(tree).dev === lstatSync(dir).dev && !exists(dest));
    recoveryPath(common, r.id, true);
    requireSafe(!await git(r.root, ['for-each-ref', 'refs/composer-plus/retired/' + r.id], signal));
    trusted();
    verify();
    config(common);
    recoveryPath(common, r.id, true);
    const recheck = () => {
      noJobs();
      verify();
      requireSafe(hash(read(join(admin, 'index'), 4194304)) === snap.index);
    };
    const moving = { ...r, state: 'moving', tip: snap.tip, main: snap.main, adminParent: identity(dirname(admin)) };
    try {
      await transaction(r, snap, signal, async live => {
        live.throwIfAborted();
        trusted();
        recoveryPath(common, r.id, true);
        const locks = ['HEAD', 'packed-refs', 'refs/heads/main', ref, 'refs/composer-plus/retired/' + r.id]
          .map(name => join(common, name + '.lock'));
        const held = () => locks.map(path => {
          const st = lstatSync(path);
          requireSafe(st.isFile() && realpathSync(path) === path);
          return st.ino;
        }).join(':');
        const prepared = held();
        const fresh = inspect(r, true);
        requireSafe(fresh.tip === snap.tip && fresh.main === snap.main && fresh.history === snap.history);
        recheck();
        mkdirSync(dest, { mode: 0o700 });
        moving.dest = identity(dest);
        writeFileSync(join(dest, 'branch.log'), snap.history, { flag: 'wx', mode: 0o600, flush: true });
        syncDir(dest);
        syncDir(dirname(dest));
        save(moving);
        live.throwIfAborted();
        trusted();
        recheck();
        move(tree, join(dest, 'tree'), r.ids[3]);
        move(admin, join(dest, 'admin'), r.ids[4]);
        await verifyFiles(join(dest, 'tree'), snap.listing, live);
        const final = await bounded(live, inactive(ctx, r, live, checkExtra, scheduleFence));
        live.throwIfAborted();
        trusted();
        config(common, true);
        recoveryPath(common, r.id, true);
        requireSafe(held() === prepared && identity(join(dest, 'tree')) === r.ids[3] &&
          identity(join(dest, 'admin')) === r.ids[4] && text(join(dest, 'admin/HEAD')) === 'ref: ' + ref + '\n');
        requireSafe(!exists(tree) && !exists(admin) && identity(parent) === r.ids[2] &&
          identity(common) === r.ids[1] && identity(dest) === moving.dest &&
          text(join(common, ref)).trim() === snap.tip && text(join(common, 'HEAD')) === 'ref: refs/heads/main\n' &&
          text(join(common, 'refs/heads/main')).trim() === snap.main &&
          hash(read(join(dest, 'admin/index'), 4194304)) === snap.index);
        return () => {
          trusted();
          noJobs();
          scheduleFence(scheduler);
          final();
        };
      });
    } finally {
      if (records.get(r.id)?.state === 'moving') await recover(moving);
    }
  }

  function tick() {
    if (closed || scan) return scan;
    const queue = [...records.values()].filter(r => (on && r.state === 'managed') || r.state === 'moving');
    if (!queue.length) return;
    controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    const r = queue[cursor++ % queue.length];
    scan = retire(r, signal).catch(() => {
      if (records.get(r.id)?.state === 'moving') ctx.logger?.warn?.('Composer Plus: worktree recovery requires review: ' + r.id);
    }).finally(() => {
      scan = controller = undefined;
      if (closed) log.close();
    });
    return scan;
  }
  function schedule() {
    if (on && !closed && !wake && records.size) {
      wake = setTimeout(() => { wake = undefined; tick(); }, 750);
      wake.unref?.();
    }
  }
  function stop() {
    controller?.abort();
    clearInterval(timer);
    clearTimeout(wake);
    wake = timer = undefined;
    for (const off of listeners.splice(0)) off?.();
  }
  function start() {
    const invalidate = () => { controller?.abort(); schedule(); };
    for (const event of ['agent/status','agent/created','agent/disposed','agent/inbox/inserted','tools/result','session/event','schedule/changed'])
      listeners.push(ctx.on(event, invalidate));
    const unsubscribe = ctx.get('jobs')?.events?.subscribe?.({ owners: 'all' }, invalidate);
    if (typeof unsubscribe === 'function') listeners.push(unsubscribe);
    timer = setInterval(tick, 60000);
    timer.unref?.();
    schedule();
  }
  try {
    if (exists(log.file) || exists(headPath) || exists(keyPath)) openLog();
    if (on) start();
    else if (records.size) tick();
  } catch (error) { warn(error); closed = true; stop(); log.close(); }
  ctx.effect(() => () => {
    closed = true;
    stop();
    if (!scan) log.close();
  }, 'dsh-composer-plus: merged worktree cleanup');
  ctx.connection.fetch.register({
    path: CLEANUP_PATH, methods: ['GET','POST'], requestBody: 'buffered',
    async fetch(request) {
      const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
      if (!desktopRequest(ctx, request)) return reply({ error: 'Desktop authentication required' }, 403);
      if (closed) return reply({ error: 'Cleanup unavailable' }, 503);
      if (request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body || Object.keys(body).join() !== 'on' || typeof body.on !== 'boolean') return reply({ error: 'Invalid switch' }, 400);
        if (revoked && body.on) return reply({ error: 'Confirm off before enabling cleanup again' }, 503);
        if (revoked || body.on !== on) {
          try {
            requireSafe(!closed);
            openLog();
            append({ type: revoked ? 'revoke' : 'switch', on: body.on });
            revoked = false;
            if (on) start();
            else { stop(); await scan; }
          } catch (error) { warn(error); closed = true; stop(); if (!scan) log.close(); return reply({ error: 'Cleanup unavailable' }, 503); }
        }
      }
      return reply({ on });
    },
  });
  return { begin, tick, moving: cwd => [...records.values()].some(r => r.state === 'moving' && paths(r).tree === cwd) };
}
