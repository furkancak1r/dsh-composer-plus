// scripts/live-copy-check.mjs: MATCH when the live copy equals one commit of main (live client.js line 12 is the live id),
// MIXED when the files come from different commits, and the live folder is never written. Temporary repo and live folder.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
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
  const FILES = ['client.js', 'index.js', 'backup.mjs', 'release-notes.json', 'memory-candidates.py', 'tether/gateway/server.mjs', 'tether/gateway/admin.html', 'tether/gateway/qr.swift'];
  mkdirSync(join(repo, 'tether/gateway'), { recursive: true }); mkdirSync(join(live, 'tether/gateway'), { recursive: true });
  const commit = (n, subject) => {
    writeFileSync(join(repo, 'client.js'), client(n));
    writeFileSync(join(repo, 'index.js'), `export const n = ${n};\n`);
    writeFileSync(join(repo, 'backup.mjs'), `export const b = ${n};\n`);
    for (const f of FILES.slice(3)) writeFileSync(join(repo, f), `${f} 1\n`);
    git('add', '.'); git('commit', '-m', subject);
  };
  git('init', '-b', 'main');
  commit(1, 'first'); commit(2, 'second'); commit(3, 'third');
  const short = (rev) => git('rev-parse', '--short', rev);
  const run = (...extra) => spawnSync(process.execPath, [script, '--repo', repo, '--live', live, ...extra], { encoding: 'utf8' });
  const LIVE_ID = "id: '@local/dsh-composer-history'";
  const copyFrom = (rev, file) => {
    const text = execFileSync('git', ['-C', repo, 'show', `${rev}:${file}`]).toString('utf8');
    writeFileSync(join(live, file), file === 'client.js' ? text.replace("id: 'dsh-composer-plus'", LIVE_ID) : text);
  };
  const copyAll = (rev) => { for (const f of FILES) copyFrom(rev, f); };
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
  writeFileSync(join(live, 'package.json'), JSON.stringify({ name: 'dsh-composer-plus' }));
  writeFileSync(join(live, 'client.js'), liveClient.replace(LIVE_ID, "id: 'dsh-composer-plus'"));
  assert.equal(run().status, 0, 'a normal npm installation keeps the published id');
  writeFileSync(join(live, 'client.js'), liveClient.replace(LIVE_ID, "id: 'WRONG'"));
  assert.equal(run().status, 1, 'npm mode still refuses another client id');
  unlinkSync(join(live, 'package.json'));
  writeFileSync(join(live, 'client.js'), liveClient);
  writeFileSync(join(live, 'client.js'), readFileSync(join(live, 'client.js'), 'utf8').replace('const n = 2;', 'const n = 22;'));
  r = run();
  assert.equal(r.status, 1, 'a change outside line 12 is MIXED');
  assert.match(r.stdout, /^client\.js none$/m);
  assert.match(r.stdout, new RegExp(`^index\\.js ${short('HEAD~1')} second$`, 'm'));

  // 3. Mixed: client.js from the newest commit, index.js and backup.mjs from the first.
  copyFrom('HEAD', 'client.js'); copyFrom('HEAD~2', 'index.js'); copyFrom('HEAD~2', 'backup.mjs');
  before = snapshot();
  r = run();
  assert.equal(r.status, 1, r.stdout);
  assert.deepEqual(r.stdout.trim().split('\n'), [`client.js ${short('HEAD')} third`, `index.js ${short('HEAD~2')} first`, `backup.mjs ${short('HEAD~2')} first`, ...FILES.slice(3).map((f) => `${f} ${short('HEAD')} third`), 'MIXED']);
  assert.equal(snapshot(), before, 'the live folder is not written');
  // --commits 1 sees only the newest commit.
  r = run('--commits', '1');
  assert.match(r.stdout, /^index\.js none$/m);

  // 4. All 8 files count: release-notes.json, memory-candidates.py and tether/gateway/* too.
  copyAll('HEAD');
  assert.equal(run().stdout.trim(), `MATCH ${short('HEAD')} third (newest main commit)`);
  writeFileSync(join(repo, 'release-notes.json'), '{"a":1}\n'); git('add', '.'); git('commit', '-m', 'notes');
  assert.equal(run().stdout.trim(), `MATCH ${short('HEAD~1')} third (1 commit behind main)`, 'an older release-notes.json is found');
  writeFileSync(join(live, 'release-notes.json'), '{"b":2}');
  r = run();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^release-notes\.json none$/m);
  // A file that the copy forgot is none (missing), also when the other files match and with more commits.
  for (const f of ['release-notes.json', 'tether/gateway/server.mjs']) {
    copyAll('HEAD');
    unlinkSync(join(live, f));
    r = run('--commits', '10');
    assert.equal(r.status, 1, `no live ${f}: MIXED`);
    assert.match(r.stdout, new RegExp(`^${f.replace(/[./]/g, '\\$&')} none \\(missing in the live folder\\)$`, 'm'));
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
  assert.match(r.stdout, /^memory-candidates\.py none$/m);
  unlinkSync(join(live, 'memory-candidates.py'));

  // 6. Bad argument, no live folder or no git repo: exit 2.
  assert.equal(spawnSync(process.execPath, [script, '--commits', 'x'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--nope', '1'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--commits', '0x10'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--live', '--commits', '5'], { encoding: 'utf8' }).status, 2);
  assert.equal(run('--live', join(root, 'nope')).status, 2, 'no live folder');
  r = spawnSync(process.execPath, [script, '--repo', live, '--live', live], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  assert.equal(r.status, 2, 'not a git repo');
  assert.match(r.stderr, /^live-copy-check: [^]*not a git repository/i);
  console.log('live-copy-check.test.mjs: ok');
} finally { rmSync(root, { recursive: true, force: true }); }
