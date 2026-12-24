// scripts/live-copy-check.mjs: MATCH when the live copy equals one commit of main (live client.js line 12 is the live id;
// package.json is compared by its runtime fields, with the linked copy's own name/private and missing publish-only fields
// allowed). MIXED when the files come from different commits, and the live folder is never
// written. Temporary repo and live folder.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/live-copy-check.mjs', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'cp-live-check-'));
try {
  const repo = join(root, 'repo');
  const live = join(root, 'live');
  mkdirSync(repo); mkdirSync(live);
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  const client = (n) => ['// c', ...Array.from({ length: 10 }, (_, i) => `// line ${i + 2}`), "  id: 'dsh-composer-plus',", `const n = ${n};`, ''].join('\n');
  const FILES = ['client.js', 'index.js', 'backup.mjs', 'package.json', 'release-notes.json', 'memory-candidates.py', 'corvid-bridge.py', 'tether/gateway/server.mjs', 'tether/gateway/admin.html', 'tether/gateway/qr.swift'];
  mkdirSync(join(repo, 'tether/gateway'), { recursive: true }); mkdirSync(join(live, 'tether/gateway'), { recursive: true });
  mkdirSync(join(repo, 'src/host'), { recursive: true }); mkdirSync(join(live, 'src/host'), { recursive: true });
  const pkg = (v, name = '@local/dsh-composer-history') => `${JSON.stringify({ name, version: `1.0.${v}`, dsh: { client: { inject: ['@deepseek-ai/dsh-client-locale'] } } }, null, 2)}\n`;
  const commit = (n, subject) => {
    writeFileSync(join(repo, 'client.js'), client(n));
    writeFileSync(join(repo, 'index.js'), `export const n = ${n};\n`);
    writeFileSync(join(repo, 'backup.mjs'), `export const b = ${n};\n`);
    writeFileSync(join(repo, 'package.json'), pkg(n));
    for (const f of FILES.slice(4)) writeFileSync(join(repo, f), `${f} 1\n`);
    writeFileSync(join(repo, 'src/host/tools.mjs'), `export const t = ${n};\n`);
    writeFileSync(join(repo, 'src/mod.mjs'), `export const m = ${n};\n`);
    git('add', '.'); git('commit', '-m', subject);
  };
  git('init', '-b', 'main');
  commit(1, 'first'); commit(2, 'second'); commit(3, 'third');
  const short = (rev) => git('rev-parse', '--short', rev);
  const run = (...extra) => spawnSync(process.execPath, [script, '--repo', repo, '--live', live, ...extra], { encoding: 'utf8' });
  const LIVE_ID = "id: '@local/dsh-composer-history'";
  const SRC = ['src/host/tools.mjs', 'src/mod.mjs'];
  const copyFrom = (rev, file) => {
    const text = execFileSync('git', ['-C', repo, 'show', `${rev}:${file}`]).toString('utf8');
    writeFileSync(join(live, file), file === 'client.js' ? text.replace("id: 'dsh-composer-plus'", LIVE_ID) : text);
  };
  const copyAll = (rev) => { for (const f of [...FILES, ...SRC]) copyFrom(rev, f); };
  const snapshot = () => readdirSync(live, { recursive: true }).sort().map((f) => { const s = statSync(join(live, f)); return `${f}:${s.mtimeMs}:${s.size}`; }).join('|');

  // 1. Match: the live copy is the whole of one older commit; the newest commit is not it.
  copyAll('HEAD~1');
  let before = snapshot();
  let r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout.trim(), `MATCH ${short('HEAD~1')} second (1 commit behind main)`);
  assert.equal(snapshot(), before, 'the live folder is not written');
  // The script runs through a symlinked path too (no silent exit 0).
  const link = join(root, 'scripts-link');
  symlinkSync(dirname(script), link);
  r = spawnSync(process.execPath, [join(link, 'live-copy-check.mjs'), '--repo', repo, '--live', live], { encoding: 'utf8' });
  assert.equal(r.stdout.trim(), `MATCH ${short('HEAD~1')} second (1 commit behind main)`, r.stderr);

  // 2. Line 12 must be the live id: the repo id or another id is not a match. Another change in client.js is not either.
  const liveClient = readFileSync(join(live, 'client.js'), 'utf8');
  for (const id of ["id: 'dsh-composer-plus'", "id: 'WRONG'"]) {
    writeFileSync(join(live, 'client.js'), liveClient.replace(LIVE_ID, id));
    r = run();
    assert.equal(r.status, 1, `line 12 ${id} is MIXED`);
    assert.match(r.stdout, /^client\.js none$/m);
  }
  writeFileSync(join(live, 'client.js'), liveClient);
  assert.equal(run().status, 0);
  // 2b. package.json is compared as a whole file (its version, the dsh inject list and every other field): a difference is
  // MIXED and names package.json. A missing package.json on one side is MIXED with its reason, not a crash.
  for (const [what, edit] of [
    ['version', (p) => { p.version = '9.9.9'; }],
    ['the dsh inject list', (p) => { p.dsh.client.inject.push('@x/y'); }],
    ['another field', (p) => { p.description = 'changed'; }],
  ]) {
    copyFrom('HEAD~1', 'package.json');
    const p = JSON.parse(readFileSync(join(live, 'package.json'), 'utf8'));
    edit(p);
    writeFileSync(join(live, 'package.json'), `${JSON.stringify(p, null, 2)}\n`);
    r = run();
    assert.equal(r.status, 1, `${what} differs: MIXED`);
    assert.match(r.stdout, /^package\.json none$/m, `${what}: the output names package.json`);
    assert.equal(r.stderr, '', `${what}: nothing on stderr`);
  }
  copyFrom('HEAD~1', 'package.json');
  assert.equal(run().status, 0, 'the copied package.json is equal again');
  unlinkSync(join(live, 'package.json'));
  r = run();
  assert.equal(r.status, 1, 'a missing live package.json: MIXED');
  assert.match(r.stdout, /^package\.json none \(missing in the live folder\)$/m);
  assert.equal(r.stderr, '', 'a missing package.json is not a crash');
  // A live package.json that is a folder, a FIFO, unreadable or not JSON: MIXED with its reason, or a plain difference, never
  // a crash or a hang (review of 2026-12-20, P2). A FIFO is not opened (only stat), so the timeout ends only a hung run.
  const pkgPath = join(live, 'package.json');
  for (const [what, make] of [['a folder', () => mkdirSync(pkgPath)], ['a FIFO', () => execFileSync('mkfifo', [pkgPath])]]) {
    make();
    r = spawnSync(process.execPath, [script, '--repo', repo, '--live', live], { encoding: 'utf8', timeout: 20000 });
    assert.equal(r.signal, null, `${what}: the script does not hang`);
    assert.equal(r.status, 1, `${what}: MIXED`);
    assert.match(r.stdout, /^package\.json none \(not a regular file in the live folder\)$/m, what);
    assert.equal(r.stderr, '', `${what}: no stack trace`);
    rmSync(pkgPath, { recursive: true, force: true });
  }
  // Mode 000: a user without read access gets the reason. A root user reads the file anyway, so there the case does not apply.
  if (process.getuid?.() !== 0) {
    writeFileSync(pkgPath, '{}\n'); chmodSync(pkgPath, 0o000);
    r = run();
    assert.equal(r.status, 1, 'an unreadable package.json: MIXED');
    assert.match(r.stdout, /^package\.json none \(not readable in the live folder: EACCES\)$/m);
    assert.equal(r.stderr, '', 'an unreadable package.json: no stack trace');
    rmSync(pkgPath, { force: true });
  }
  // Not JSON: a plain difference (MIXED, package.json named), no crash.
  writeFileSync(pkgPath, '{ not json\n');
  r = run();
  assert.equal(r.status, 1, 'a package.json that is not JSON: MIXED');
  assert.match(r.stdout, /^package\.json none$/m);
  assert.equal(r.stderr, '', 'a package.json that is not JSON: no stack trace');
  copyFrom('HEAD~1', 'package.json');
  writeFileSync(join(live, 'client.js'), liveClient);
  writeFileSync(join(live, 'client.js'), readFileSync(join(live, 'client.js'), 'utf8').replace('const n = 2;', 'const n = 22;'));
  r = run();
  assert.equal(r.status, 1, 'a change outside line 12 is MIXED');
  assert.match(r.stdout, /^client\.js none$/m);
  assert.match(r.stdout, new RegExp(`^index\\.js ${short('HEAD~1')} second$`, 'm'));

  // 3. Mixed: client.js from the newest commit, index.js and backup.mjs from the first.
  copyFrom('HEAD', 'client.js'); copyFrom('HEAD~2', 'index.js'); copyFrom('HEAD~2', 'backup.mjs'); copyFrom('HEAD', 'package.json');
  before = snapshot();
  r = run();
  assert.equal(r.status, 1, r.stdout);
  assert.deepEqual(r.stdout.trim().split('\n'), [`client.js ${short('HEAD')} third`, `index.js ${short('HEAD~2')} first`, `backup.mjs ${short('HEAD~2')} first`, ...FILES.slice(3).map((f) => `${f} ${short('HEAD')} third`), `src/host/tools.mjs ${short('HEAD~1')} second`, `src/mod.mjs ${short('HEAD~1')} second`, 'MIXED']);
  assert.equal(snapshot(), before, 'the live folder is not written');
  // --commits 1 sees only the newest commit.
  r = run('--commits', '1');
  assert.match(r.stdout, /^index\.js none$/m);

  // 4. All 10 files count: package.json, release-notes.json, memory-candidates.py, corvid-bridge.py and tether/gateway/* too.
  copyAll('HEAD');
  assert.equal(run().stdout.trim(), `MATCH ${short('HEAD')} third (newest main commit)`);
  writeFileSync(join(repo, 'release-notes.json'), '{"a":1}\n'); git('add', '.'); git('commit', '-m', 'notes');
  assert.equal(run().stdout.trim(), `MATCH ${short('HEAD~1')} third (1 commit behind main)`, 'an older release-notes.json is found');
  writeFileSync(join(live, 'release-notes.json'), '{"b":2}');
  r = run();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^release-notes\.json none$/m);
  // A file that the copy forgot is none (missing), also when the other files match and with more commits.
  for (const f of ['release-notes.json', 'corvid-bridge.py', 'tether/gateway/server.mjs']) {
    copyAll('HEAD');
    unlinkSync(join(live, f));
    r = run('--commits', '10');
    assert.equal(r.status, 1, `no live ${f}: MIXED`);
    assert.match(r.stdout, new RegExp(`^${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} none \\(missing in the live folder\\)$`, 'm'));
  }

  // 5. A file missing only in the live folder (present in the commits): none (missing).
  unlinkSync(join(live, 'backup.mjs'));
  r = run();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^backup\.mjs none \(missing in the live folder\)$/m);

  // 7. (Error review of 2026-12-05.) The live copy is a release tag that main has, but not on its first-parent line (as
  // v1.36.0 = 311aa7f0): MATCH with the tag name and the count of main's first-parent commits after it (review round 1,
  // P4: the side branch's own commits do not count, as in the first-parent MATCH line). A tag that main lacks: MIXED.
  git('checkout', '-q', '-b', 'release');
  writeFileSync(join(repo, 'backup.mjs'), 'export const b = 8;\n'); git('add', '.'); git('commit', '-m', 'release prep');
  writeFileSync(join(repo, 'index.js'), 'export const n = 9;\n'); git('add', '.'); git('commit', '-m', 'release work');
  git('tag', '-a', 'v9.9.9', '-m', 'v9.9.9');
  writeFileSync(join(repo, 'index.js'), 'export const n = 99;\n'); git('add', '.'); git('commit', '-m', 'after the tag');
  git('checkout', '-q', 'main');
  writeFileSync(join(repo, 'release-notes.json'), '{"c":3}\n'); git('add', '.'); git('commit', '-m', 'main notes');
  git('merge', '--no-ff', '-m', 'merge release', 'release');
  copyAll('v9.9.9');
  before = snapshot();
  r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(git('rev-list', '--count', 'v9.9.9..main'), '3', 'all commits after the tag: 3 (the fixture)');
  assert.equal(r.stdout.trim(), `MATCH ${short('v9.9.9^{commit}')} v9.9.9 (2 commits behind main)`, 'first-parent commits: main notes and the merge');
  assert.equal(snapshot(), before, 'the live folder is not written');
  git('checkout', '-q', '-b', 'loose');
  writeFileSync(join(repo, 'index.js'), 'export const n = 10;\n'); git('add', '.'); git('commit', '-m', 'loose work'); git('tag', 'v0.0.1-loose');
  git('checkout', '-q', 'main');
  copyAll('v0.0.1-loose');
  r = run();
  assert.equal(r.status, 1, 'a tag that main does not have');
  assert.match(r.stdout, /^index\.js none$/m);
  assert.match(r.stdout, /^MIXED$/m);

  // 5b. Both-absent: a checked file missing in the newest commit AND in the live folder still MATCHes that
  // commit (it only exists since a later commit); present only in the live folder it does not MATCH.
  git('rm', '-q', 'memory-candidates.py'); git('commit', '-m', 'drop memory-candidates.py');
  for (const f of FILES) { if (f === 'memory-candidates.py') continue; copyFrom('HEAD', f); }
  unlinkSync(join(live, 'memory-candidates.py'));
  r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout.trim(), `MATCH ${short('HEAD')} drop memory-candidates.py (newest main commit)`, 'absent on both sides: equal');
  writeFileSync(join(live, 'memory-candidates.py'), 'memory-candidates.py live-only\n');
  r = run();
  assert.equal(r.status, 1, 'present only in the live folder: MIXED');
  assert.match(r.stdout, /^memory-candidates\.py none \(missing in the newest main commit\)$/m);
  unlinkSync(join(live, 'memory-candidates.py'));
  // 5c. (Review of 2026-12-20, P3.) Missing in the live folder AND in the newest commit (present in an older one): the reason names both.
  writeFileSync(join(live, 'index.js'), 'export const n = 0;\n');
  r = run();
  assert.equal(r.status, 1, 'a changed index.js: MIXED');
  assert.match(r.stdout, /^memory-candidates\.py none \(missing in the live folder and in the newest main commit\)$/m);
  copyFrom('HEAD', 'index.js');

  // 6. Bad argument, no live folder or no git repo: exit 2.
  assert.equal(spawnSync(process.execPath, [script, '--commits', 'x'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--nope', '1'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--commits', '0x10'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--live', '--commits', '5'], { encoding: 'utf8' }).status, 2);
  assert.equal(run('--live', join(root, 'nope')).status, 2, 'no live folder');
  r = spawnSync(process.execPath, [script, '--repo', live, '--live', live], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  assert.equal(r.status, 2, 'not a git repo');
  assert.match(r.stderr, /^live-copy-check: [^]*not a git repository/i);
  // 8. npm installation: its package.json name is dsh-composer-plus and line 12 of client.js keeps the published id. The
  // newest commit has that name, and a copy of its files equals it (package.json compared whole, as in step 2b).
  writeFileSync(join(repo, 'package.json'), pkg('npm', 'dsh-composer-plus')); git('add', '.'); git('commit', '-m', 'npm package');
  for (const f of FILES) if (f !== 'memory-candidates.py') writeFileSync(join(live, f), execFileSync('git', ['-C', repo, 'show', `HEAD:${f}`]));
  r = run();
  assert.equal(r.stdout.trim(), `MATCH ${short('HEAD')} npm package (newest main commit)`, r.stdout + r.stderr);
  writeFileSync(join(live, 'client.js'), readFileSync(join(live, 'client.js'), 'utf8').replace("id: 'dsh-composer-plus'", "id: 'WRONG'"));
  r = run();
  assert.equal(r.status, 1, 'npm mode still refuses another client id');
  assert.match(r.stdout, /^client\.js none$/m);
  // 8c. The linked live copy (the real shape): its own name and private flag, and no publish-only fields of main's
  // package.json. Runtime fields still compare in both directions; a changed, missing or unexpected field is MIXED.
  const publishOnly = { license: 'MIT', keywords: ['demo'], files: ['index.js'], scripts: { test: 'node test.mjs' },
    repository: { type: 'git', url: 'https://example.invalid/repo.git' }, homepage: 'https://example.invalid',
    bugs: { url: 'https://example.invalid/issues' }, engines: { node: '>=20' }, publishConfig: { access: 'public' } };
  const basePkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  const repoPkg = { ...basePkg, ...publishOnly };
  writeFileSync(join(repo, 'package.json'), `${JSON.stringify(repoPkg, null, 2)}\n`); git('add', '.'); git('commit', '-m', 'publish fields');
  for (const f of FILES) if (f !== 'package.json' && f !== 'memory-candidates.py') copyFrom('HEAD', f);
  const livePkg = { name: '@local/dsh-composer-history', version: repoPkg.version, private: true, type: repoPkg.type,
    exports: repoPkg.exports, dsh: repoPkg.dsh, description: repoPkg.description, icon: repoPkg.icon };
  const writeLivePkg = (p) => writeFileSync(join(live, 'package.json'), `${JSON.stringify(p, null, 2)}\n`);
  writeLivePkg(livePkg);
  r = run();
  assert.equal(r.stdout.trim(), `MATCH ${short('HEAD')} publish fields (newest main commit)`, r.stdout + r.stderr);
  for (const [what, edit] of [
    ['version', (p) => { p.version = '9.9.9'; }],
    ['dsh inject list', (p) => { p.dsh.client.inject.push('@x/y'); }],
    ['exports', (p) => { p.exports = './other.js'; }],
    ['description', (p) => { p.description = 'changed'; }],
    ['missing runtime field', (p) => { delete p.dsh; }],
    ['unexpected extra field', (p) => { p.extra = true; }],
    ['private false', (p) => { p.private = false; }],
  ]) {
    const p = structuredClone(livePkg); edit(p); writeLivePkg(p);
    r = run();
    assert.equal(r.status, 1, `${what} differs: MIXED`);
    assert.match(r.stdout, /^package\.json none$/m, `${what}: the output names package.json`);
    assert.equal(r.stderr, '', `${what}: nothing on stderr`);
  }
  writeLivePkg(livePkg);
  assert.equal(run().status, 0, 'the linked live package.json matches again');
  // An npm installation uses the published name, the published file and the published client id as they are.
  writeFileSync(join(live, 'package.json'), `${JSON.stringify(repoPkg, null, 2)}\n`);
  writeFileSync(join(live, 'client.js'), execFileSync('git', ['-C', repo, 'show', 'HEAD:client.js']));
  r = run();
  assert.equal(r.stdout.trim(), `MATCH ${short('HEAD')} publish fields (newest main commit)`, r.stdout + r.stderr);
  // 9. src/** is part of the copy: a changed, missing or extra module is MIXED, and a tag needs the same src tree.
  for (const f of SRC) copyFrom('HEAD', f);
  assert.equal(run().status, 0, 'the copied src tree matches');
  writeFileSync(join(live, 'src/mod.mjs'), 'export const m = 99;\n');
  r = run();
  assert.equal(r.status, 1, 'a changed src module: MIXED');
  assert.match(r.stdout, /^src\/mod\.mjs none$/m);
  copyFrom('HEAD', 'src/mod.mjs');
  unlinkSync(join(live, 'src/host/tools.mjs'));
  r = run();
  assert.equal(r.status, 1, 'a missing src module: MIXED');
  assert.match(r.stdout, /^src\/host\/tools\.mjs none \(missing in the live folder\)$/m);
  writeFileSync(join(live, 'src/extra.mjs'), 'export const e = 1;\n');
  r = run();
  assert.equal(r.status, 1, 'an extra src module: MIXED');
  assert.match(r.stdout, /^src\/extra\.mjs none \(missing in the newest main commit\)$/m);
  rmSync(join(live, 'src/extra.mjs'));
  copyFrom('HEAD', 'src/host/tools.mjs');
  assert.equal(run().status, 0, 'the src tree matches again');
  // 8b. package.json is missing in the newest main commit and present in the live folder: MIXED with its reason, not a crash.
  git('rm', '-q', 'package.json'); git('commit', '-m', 'drop package.json');
  writeFileSync(join(live, 'package.json'), pkg('x'));
  for (const f of FILES) if (f !== 'package.json' && f !== 'memory-candidates.py') copyFrom('HEAD', f);
  r = run();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^package\.json none \(missing in the newest main commit\)$/m);
  assert.equal(r.stderr, '', 'a missing package.json is not a crash');
  console.log('live-copy-check.test.mjs: ok');
} finally { rmSync(root, { recursive: true, force: true }); }
