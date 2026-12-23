// Live copy check (read only): does the live copy of the plugin match ONE commit of main?
// Usage: node scripts/live-copy-check.mjs [--live <folder>] [--commits <n>] [--repo <folder>]
// It compares client.js, index.js, backup.mjs, package.json (its runtime fields), release-notes.json, memory-candidates.py, corvid-bridge.py,
// tether/gateway/{server.mjs,admin.html,qr.swift} and every file under src/ (Host modules and client fragments)
// with `git show <commit>:<file>` for the newest n first-parent commits of the local main, and when none matches, with the
// commits of the newest 20 tags merged into main (`MATCH <short sha> <tag> (…)`). A file missing on one side
// only (the live folder or the commit) is `none`, so the result is MIXED; missing on both sides is equal. The live client.js keeps
// its own line 12 (LIVE_ID): line 12 of the commit becomes LIVE_ID before the compare, so another line 12 matches nothing.
// Output: `MATCH <short sha> <subject> (newest main commit | n commits behind main)`, exit 0; else one line per file
// (newest matching commit, or `none` with the reason in brackets: missing in the live folder, not a regular file or not readable there, or missing in the newest commit), `MIXED`, exit 1. Exit 2: bad argument, no live folder or git error. No writes.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const LIVE_ID = "  id: '@local/dsh-composer-history',";
let liveId = LIVE_ID;
const USAGE = 'Usage: node scripts/live-copy-check.mjs [--live <folder>] [--commits <n>] [--repo <folder>]';
const fail = (text) => { console.error(text); process.exit(2); };
// ponytail: line 12 is swapped as latin1 text so that the other bytes stay as they are; a file with fewer than 12 lines is not changed.
const asLive = (buf) => { const l = buf.toString('latin1').split('\n'); if (l.length >= 12) l[11] = liveId; return Buffer.from(l.join('\n'), 'latin1'); };

const opts = { live: join(homedir(), 'Documents/testdeepseekharness/dsh-composer-history'), commits: 60, repo: resolve(dirname(fileURLToPath(import.meta.url)), '..') };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const key = args[i]; const value = args[i + 1];
  if (!['--live', '--commits', '--repo'].includes(key) || value === undefined || value.startsWith('--')) fail(USAGE);
  if (key !== '--commits') opts[key.slice(2)] = resolve(value);
  else if (/^[1-9]\d*$/.test(value)) opts.commits = Number(value);
  else fail('--commits must be a positive integer');
}
if (!statSync(opts.live, { throwIfNoEntry: false })?.isDirectory()) fail(`live-copy-check: no live folder ${opts.live}`);
// A live file is read only when it is a regular file: a folder, a FIFO or an unreadable file is a reason (MIXED), not a crash
// or a hang (review of 2026-12-20, P2). A missing file has buf null and no problem.
const readLive = (file) => {
  const path = join(opts.live, file);
  if (!existsSync(path)) return { buf: null, problem: null };
  try {
    return lstatSync(path).isFile() ? { buf: readFileSync(path), problem: null } : { buf: null, problem: 'not a regular file in the live folder' };
  } catch (error) { return { buf: null, problem: `not readable in the live folder: ${error.code ?? error.message}` }; }
};
// A normal npm installation keeps the published client id; the old linked development copy uses LIVE_ID.
try {
  const pkg = readLive('package.json');
  if (pkg.buf && JSON.parse(pkg.buf.toString('utf8')).name === 'dsh-composer-plus') liveId = "  id: 'dsh-composer-plus',";
} catch { /* an old linked copy or a fixture with no package.json keeps LIVE_ID */ }

const git = (...a) => execFileSync('git', ['-C', opts.repo, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const show = (commit, file) => { try { return git('show', `${commit}:${file}`); } catch { return null; } };
// src/** is a tree, not a fixed list: every file under src/ at each checked commit (path -> git blob sha1).
const srcCache = new Map();
const srcOf = (commit) => {
  if (srcCache.has(commit)) return srcCache.get(commit);
  const hashes = new Map();
  try {
    for (const entry of git('ls-tree', '-r', '-z', commit, '--', 'src').toString('utf8').split('\0').filter(Boolean)) {
      const tab = entry.indexOf('\t');
      const [mode, type, sha] = entry.slice(0, tab).split(' ');
      const path = entry.slice(tab + 1);
      if (type === 'blob' && (mode === '100644' || mode === '100755' || mode === '120000')) hashes.set(path, sha);
    }
  } catch { /* no src tree at this commit */ }
  srcCache.set(commit, hashes);
  return hashes;
};
const blobHash = (buf) => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
// Every file in the live folder's src/ tree (relative path with / separators). A folder is walked; other entries are files.
const liveSrcFiles = () => {
  const root = join(opts.live, 'src');
  const out = [];
  const walk = (dir, prefix) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      const rel = `${prefix}${entry.name}`;
      if (entry.isDirectory()) walk(path, `${rel}/`);
      else out.push(rel);
    }
  };
  try { if (statSync(root).isDirectory()) walk(root, 'src/'); } catch { /* no live src folder */ }
  return out;
};
let log = [];
try {
  log = git('log', '--first-parent', '-n', String(opts.commits), '--format=%H%x09%h%x09%s', 'main').toString('utf8').split('\n').filter(Boolean)
    .map((l) => { const [full, short, ...s] = l.split('\t'); return { full, short, subject: s.join('\t') }; });
} catch (error) { fail(`live-copy-check: ${error.message.trim()}`); }
if (!log.length) fail('live-copy-check: no commits on main');

const files = ['client.js', 'index.js', 'backup.mjs', 'package.json', 'release-notes.json', 'memory-candidates.py', 'corvid-bridge.py', 'tether/gateway/server.mjs', 'tether/gateway/admin.html', 'tether/gateway/qr.swift'];
// package.json: the linked live copy keeps its own name and private flag and lacks main's publish-only fields
// (scripts, files, engines, ...). Compare the runtime fields in both directions: a changed or missing field, or an
// unexpected extra field in the live copy, is not a match. An npm installation copies the published file as it is.
const PUBLISH_ONLY = ['bugs', 'engines', 'files', 'homepage', 'keywords', 'license', 'publishConfig', 'repository', 'scripts'];
const samePackage = (liveBuf, repoBuf) => {
  let live, repo;
  try { live = JSON.parse(liveBuf.toString('utf8')); repo = JSON.parse(repoBuf.toString('utf8')); } catch { return false; }
  if (!live || typeof live !== 'object' || Array.isArray(live) || !repo || typeof repo !== 'object' || Array.isArray(repo)) return false;
  if (live.name !== repo.name && !(live.name === '@local/dsh-composer-history' && repo.name === 'dsh-composer-plus')) return false;
  if (live.private !== undefined && live.private !== true) return false;
  if (repo.private === true && live.private !== true) return false;
  for (const [key, value] of Object.entries(live)) {
    if (key === 'name' || key === 'private') continue;
    if (!(key in repo) || !isDeepStrictEqual(value, repo[key])) return false;
  }
  for (const key of Object.keys(repo)) {
    if (key === 'name' || key === 'private' || PUBLISH_ONLY.includes(key)) continue;
    if (!(key in live)) return false;
  }
  return true;
};
// The live file `buf` is equal to `file` in `commit`. A file missing on both sides is equal (it only exists
// since a later commit); missing on one side only is not, so a copy that forgot a new file does not MATCH.
const same = (commit, file, buf) => {
  const repoBuf = show(commit, file);
  if (buf === null || repoBuf === null) return buf === null && repoBuf === null;
  if (file === 'package.json') return samePackage(buf, repoBuf);
  return buf.equals(file === 'client.js' ? asLive(repoBuf) : repoBuf);
};
const rows = files.map((file) => {
  const { buf, problem } = readLive(file);
  // equal[i]: the live file is equal to the file in commit log[i]; a file with a problem is equal to no commit.
  // inNewest: the newest commit has the file.
  return { file, buf, problem, missing: !buf && !problem, equal: log.map((c) => !problem && same(c.full, file, buf)), inNewest: show(log[0].full, file) !== null };
});
const srcPaths = new Set(liveSrcFiles());
for (const c of log) for (const path of srcOf(c.full).keys()) srcPaths.add(path);
for (const file of [...srcPaths].sort()) {
  const { buf, problem } = readLive(file);
  const hash = !problem && buf ? blobHash(buf) : undefined;
  rows.push({ file, buf, problem, missing: !buf && !problem, src: true,
    equal: log.map((c) => {
      const commitHash = srcOf(c.full).get(file);
      if (problem) return false;
      return commitHash === undefined ? buf === null : hash === commitHash;
    }),
    inNewest: srcOf(log[0].full).has(file) });
}
const liveSrc = new Set(liveSrcFiles());
const sameSrcTree = (commit) => {
  const hashes = srcOf(commit);
  if (hashes.size !== liveSrc.size) return false;
  for (const path of liveSrc) {
    const { buf, problem } = readLive(path);
    if (problem || buf === null || hashes.get(path) !== blobHash(buf)) return false;
  }
  return true;
};
// One commit for all files: the newest commit where each file is equal.
const at = log.findIndex((_, i) => rows.every((r) => r.equal[i]));
// Error review of 2026-12-05: the live copy was the release v1.36.0, a commit of main that is not on its first-parent
// line, and the script said `none`. No first-parent match: the commits of the newest 20 tags merged into main.
const tagged = () => {
  let tags = [];
  try { tags = git('tag', '--merged', 'main', '--sort=-creatordate', '--format=%(refname:short)').toString('utf8').split('\n').filter(Boolean).slice(0, 20); } catch { return undefined; }
  for (const tag of tags) {
    let full; try { full = git('rev-parse', `${tag}^{commit}`).toString('utf8').trim(); } catch { continue; }
    if (!sameSrcTree(full) || !rows.every((r) => !r.problem && (r.src || same(full, r.file, r.buf)))) continue;
    // First-parent commits, as the first-parent MATCH line counts them (review round 1, P4). A git error is exit 2, not
    // MIXED (review of the merge, P4-5).
    try {
      const n = Number(git('rev-list', '--count', '--first-parent', `${full}..main`).toString('utf8').trim());
      return `MATCH ${git('rev-parse', '--short', full).toString('utf8').trim()} ${tag} (${n ? `${n} commit${n > 1 ? 's' : ''} behind main` : 'newest main commit'})`;
    } catch (error) { fail(`live-copy-check: ${error.message.trim()}`); }
  }
  return undefined;
};
const tagMatch = at >= 0 ? undefined : tagged();
if (at >= 0) console.log(`MATCH ${log[at].short} ${log[at].subject} (${at ? `${at} commit${at > 1 ? 's' : ''} behind main` : 'newest main commit'})`);
else if (tagMatch !== undefined) console.log(tagMatch);
else {
  for (const r of rows) {
    if (r.missing && !r.equal.includes(false)) continue; // no checked commit has this file either
    const i = r.missing || r.problem ? -1 : r.equal.indexOf(true);
    // The reason names every side that the file is missing on (review of 2026-12-20, P3).
    let why = '';
    if (r.problem) why = ` (${r.problem})`;
    else if (r.missing) why = ` (missing in the live folder${r.inNewest ? '' : ' and in the newest main commit'})`;
    else if (!r.inNewest) why = ' (missing in the newest main commit)';
    console.log(i >= 0 ? `${r.file} ${log[i].short} ${log[i].subject}` : `${r.file} none${why}`);
  }
  console.log('MIXED');
  process.exitCode = 1;
}
