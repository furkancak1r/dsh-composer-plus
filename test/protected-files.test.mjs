// Protected files (Host half): a tools/pre-execute gate, after the other gates, denies dsh's file tools (read, read_image,
// grep with a file path, write, edit, str_replace_editor) for paths that match the user's patterns. Defaults: .env*, *.pem,
// *.key (read and write). "write only" lets reads through. A symlink to a protected file is protected; a pattern without
// "/" matches the name at any depth; the switch and the list are kept by the Host (owner-only file); bad lists are refused.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, stat, symlink, realpath, link } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installNotifyGuard, installProtectedFiles, installSettingsGuard, NOTIFY_FILE, parsePatterns, patchPaths, protectedBy, protectedHit, protectGlob, PROTECTED_PATH, PROTECT_DEFAULTS, SECURITY_SETTINGS_FILES } from '../index.js';

// patchPaths: the files of an apply_patch call. Each `dsh` list is what dsh 0.2.3-alpha.3's own parser
// (@deepseek-ai/dsh-fs-patch parsePatch) gave for the same text on 2026-12-01; patchPaths gives the same list, or more
// paths (a gate then refuses more, never less).
{
  const P = (...l) => ['*** Begin Patch', ...l, '*** End Patch'].join('\n');
  for (const [name, text, dsh, more = []] of [
    ['add, delete, update', P('*** Add File: a.txt', '+x', '*** Delete File: b.txt', '*** Update File: c.txt', '@@', '-x', '+y'), ['a.txt', 'b.txt', 'c.txt']],
    ['move', P('*** Update File: c.txt', '*** Move to: d/e.txt', '@@', '-x', '+y'), ['c.txt', 'd/e.txt']],
    ['spaces around a header', P('  *** Add File: sp.txt  ', '+x'), ['sp.txt']],
    ['spaces after a Move to path', P('*** Update File: t.txt', '*** Move to: m.txt   ', '@@', '-x', '+y'), ['t.txt', 'm.txt']],
    ['Unicode spaces (NBSP, NEL)', P('\u00a0*** Add File: nb.txt', '+x', '*** Add File: nel.txt\u0085', '+x'), ['nb.txt', 'nel.txt']],
    ['CRLF', P('*** Add File: cr.txt', '+x').replace(/\n/g, '\r\n'), ['cr.txt']],
    ['heredoc wrapper', `<<EOF\n${P('*** Add File: h.txt', '+x')}\nEOF`, ['h.txt']],
    ['added text that looks like a header', P('*** Add File: a.txt', '+*** Delete File: z.txt'), ['a.txt']],
    ['a context line that looks like a header', P('*** Update File: c.txt', '@@', ' *** Add File: ctx.txt', '-x', '+y'), ['c.txt'], ['ctx.txt']],
    // Review finding P2 (2026-12-01): dsh also takes a Move to after `*** End of File` lines, before the first hunk
    // (dsh-fs-patch src/parse.ts 97-100 and 110-117; this list is read from that source, not from a parser run).
    ['Move to after End of File', P('*** Update File: c.txt', '*** End of File', '*** Move to: d.txt', '@@', '-x', '+y'), ['c.txt', 'd.txt']],
  ]) assert.deepEqual(patchPaths(text), [...dsh, ...more], name);
  assert.equal(patchPaths(undefined), undefined); assert.deepEqual(patchPaths(''), []);
  const t0 = Date.now(); patchPaths(`*** Add File: ${' '.repeat(200000)}x`); assert.ok(Date.now() - t0 < 200, 'long spaces stay fast');
}

// Patterns: name at any depth, folder globs, case, dot files, "write only".
const D = PROTECT_DEFAULTS;
for (const [path, hit] of [['.env', '.env*'], ['.env.production', '.env*'], ['apps/web/.env.local', '.env*'], ['certs/server.pem', '*.pem'], ['.hidden.pem', '*.pem'],
  ['keys/ID.KEY', '*.key'], ['x.env', undefined], ['src/env.ts', undefined], ['README.md', undefined], ['keys.txt', undefined]]) {
  assert.equal(protectedBy(D, path, false)?.pattern, hit, path);
}
const own = [{ pattern: 'published/**', mode: 'write' }, { pattern: 'config/*.yml', mode: 'all' }, { pattern: '**/secrets/?.txt', mode: 'all' }];
assert.equal(protectedBy(own, 'published/a/b.md', false), undefined, 'write only: a read passes');
assert.equal(protectedBy(own, 'published/a/b.md', true)?.pattern, 'published/**');
assert.equal(protectedBy(own, 'config/app.yml', false)?.pattern, 'config/*.yml');
assert.equal(protectedBy(own, 'config/deep/app.yml', false), undefined, '* stops at /');
assert.equal(protectedBy(own, 'a/b/secrets/k.txt', false)?.pattern, '**/secrets/?.txt'); assert.equal(protectedBy(own, 'secrets/k.txt', false)?.pattern, '**/secrets/?.txt');
assert.equal(protectedBy([{ pattern: 'a+b(1).txt', mode: 'all' }], 'a+b(1).txt', false)?.pattern, 'a+b(1).txt', 'regex characters are text');

// parsePatterns: trimmed, de-duplicated; refused when not valid.
assert.deepEqual(parsePatterns([{ pattern: ' .env* ', mode: 'all' }, { pattern: '.env*', mode: 'write' }, { pattern: 'dist/**', mode: 'write' }]), [{ pattern: '.env*', mode: 'all' }, { pattern: 'dist/**', mode: 'write' }]);
assert.deepEqual(parsePatterns([]), []);
// Review finding P3-1: `./.env` is `.env`, a folder (`secrets/`) is everything in it, `\\` is `/`.
assert.deepEqual(parsePatterns([{ pattern: './.env', mode: 'all' }, { pattern: 'secrets/', mode: 'all' }, { pattern: 'a\\b/', mode: 'write' }]),
  [{ pattern: '.env', mode: 'all' }, { pattern: 'secrets/**', mode: 'all' }, { pattern: 'a/b/**', mode: 'write' }]);
assert.equal(protectedBy(parsePatterns([{ pattern: 'secrets/', mode: 'all' }]), 'secrets/db.txt', false)?.pattern, 'secrets/**');
for (const bad of ['/', './', 'C:\\x', 'a\\..\\b']) assert.equal(parsePatterns([{ pattern: bad, mode: 'all' }]), undefined, bad);
// Review finding P2-1: a model-chosen file name never makes the match slow (the gate runs in the Host event loop).
{ const t0 = Date.now(); protectGlob('*a'.repeat(30) + 'c', 'a'.repeat(255)); protectGlob('*'.repeat(200), 'a/'.repeat(120));
  protectedBy([{ pattern: '*a*a*a*a*b', mode: 'all' }], 'a'.repeat(255), false); assert.ok(Date.now() - t0 < 200, `fast: ${Date.now() - t0} ms`); }
assert.equal(protectGlob('**/x', 'x'), true); assert.equal(protectGlob('**/x', 'a/b/x'), true); assert.equal(protectGlob('**/x', 'ax'), false); assert.equal(protectGlob('a/**', 'a/'), true);
for (const bad of [null, 'x', {}, [{ pattern: '' , mode: 'all' }], [{ pattern: '/etc/passwd', mode: 'all' }], [{ pattern: '../x', mode: 'all' }], [{ pattern: 'a/../b', mode: 'all' }],
  [{ pattern: 'a\0', mode: 'all' }], [{ pattern: 'x', mode: 'read' }], [{ pattern: 'x', mode: 'all', extra: 1 }], [{ pattern: 'x'.repeat(201), mode: 'all' }],
  Array.from({ length: 51 }, (_, i) => ({ pattern: `p${i}`, mode: 'all' }))]) assert.equal(parsePatterns(bad), undefined, JSON.stringify(bad)?.slice(0, 60));

const root = await mkdtemp(join(tmpdir(), 'cp-protected-'));
try {
  const project = join(root, 'acme');
  await mkdir(join(project, 'src'), { recursive: true });
  await writeFile(join(project, '.env'), 'TOKEN=x'); await writeFile(join(project, 'src', 'app.ts'), 'x');
  await symlink(join(project, '.env'), join(project, 'src', 'settings.txt')); // a harmless name for a secret
  await writeFile(join(root, 'outside.pem'), 'x'); await symlink(join(root, 'outside.pem'), join(project, 'cert.txt'));
  // protectedHit: tool arguments, relative and absolute paths, a symlink by its target, a path outside by its name.
  assert.deepEqual(await protectedHit(D, 'read', { file_path: '.env' }, project), { path: '.env', pattern: '.env*' });
  assert.deepEqual(await protectedHit(D, 'read', { file_path: join(project, '.env') }, project), { path: join(project, '.env'), pattern: '.env*' });
  assert.deepEqual(await protectedHit(D, 'read', { file_path: 'src/settings.txt' }, project), { path: 'src/settings.txt', pattern: '.env*' }, 'a symlink to .env');
  assert.deepEqual(await protectedHit(D, 'read', { file_path: 'cert.txt' }, project), { path: 'cert.txt', pattern: '*.pem' }, 'a symlink out of the folder: by the target name');
  assert.deepEqual(await protectedHit(D, 'read', { file_path: join(root, 'outside.pem') }, project), { path: join(root, 'outside.pem'), pattern: '*.pem' });
  assert.deepEqual(await protectedHit(D, 'write', { file_path: 'new.key', content: 'x' }, project), { path: 'new.key', pattern: '*.key' }, 'a new file');
  assert.deepEqual(await protectedHit(D, 'grep', { pattern: 'TOKEN', path: '.env' }, project), { path: '.env', pattern: '.env*' });
  assert.deepEqual(await protectedHit(D, 'str_replace_editor', { command: 'view', path: join(project, '.env') }, project), { path: join(project, '.env'), pattern: '.env*' });
  assert.equal(await protectedHit(D, 'grep', { pattern: 'TOKEN' }, project), undefined, 'a folder search is not covered (README limit)');
  assert.equal(await protectedHit(D, 'glob', { pattern: '.env*' }, project), undefined, 'glob lists names only');
  assert.equal(await protectedHit(D, 'bash', { command: 'cat .env' }, project), undefined, 'bash is not covered (README limit)');
  assert.equal(await protectedHit(D, 'read', { file_path: 'src/app.ts' }, project), undefined);
  assert.equal(await protectedHit(D, 'read', { file_path: '.env' }, 'relative'), undefined, 'no absolute folder: nothing to resolve');
  const writeOnly = [{ pattern: 'src/**', mode: 'write' }];
  assert.equal(await protectedHit(writeOnly, 'read', { file_path: 'src/app.ts' }, project), undefined);
  assert.equal(await protectedHit(writeOnly, 'str_replace_editor', { command: 'view', path: join(project, 'src/app.ts') }, project), undefined, 'view reads');
  assert.ok(await protectedHit(writeOnly, 'edit', { file_path: 'src/app.ts' }, project));
  assert.ok(await protectedHit(writeOnly, 'str_replace_editor', { command: 'str_replace', path: join(project, 'src/app.ts') }, project));
  // Review finding F-01 (2026-10-30): the path that dsh's file tools use (the realpath of <cwd>/<path> with `..` after a
  // link, and for a new file the nearest existing folder), not only the path as text.
  {
    await mkdir(join(project, 'published'), { recursive: true }); await mkdir(join(project, 'config', 'deep'), { recursive: true });
    await writeFile(join(project, 'published', 'old.md'), 'x'); await writeFile(join(project, 'config', 'app.yml'), 'SECRET');
    await symlink(join(project, 'published'), join(project, 'alias'));
    await symlink(join(project, 'config', 'deep'), join(project, 'src', 'link'));
    await symlink(join(project, 'missing'), join(project, 'ghost'));
    await symlink(project, join(root, 'acme-link'));
    const folders = [{ pattern: 'published/**', mode: 'write' }, { pattern: 'config/*.yml', mode: 'all' }, ...D];
    const hit = async (name, path, cwd = project) => (await protectedHit(folders, name, { [name === 'grep' ? 'path' : 'file_path']: path, content: 'x' }, cwd))?.pattern;
    assert.equal(await hit('write', 'alias/new.md'), 'published/**', 'a new file below a symlinked folder');
    assert.equal(await hit('write', 'alias/a/b/new.md'), 'published/**', 'new folders below a symlinked folder');
    assert.equal(await hit('write', 'src/link/../new.yml'), 'config/*.yml', '.. after a symlinked folder: a new file');
    assert.equal(await hit('read', 'src/link/../app.yml'), 'config/*.yml', '.. after a symlinked folder: an existing file');
    assert.equal(await hit('grep', 'src/link/../app.yml'), 'config/*.yml', 'grep too');
    assert.equal(await hit('write', join(await realpath(project), 'published', 'new.md'), join(root, 'acme-link')), 'published/**', 'the real path while the chat folder is a symlinked path');
    // Unchanged answers.
    assert.equal(await hit('write', 'published/new.md'), 'published/**');
    assert.equal(await hit('read', 'published/old.md'), undefined, 'write only: a read passes');
    assert.equal(await hit('write', 'src/new.md'), undefined);
    assert.equal(await hit('write', 'ghost/x.md'), undefined, 'below a dangling link (dsh cannot write there)');
    assert.equal(await hit('read', 'src/link/../../.env'), '.env*');
  }
  // Env templates (Furkan, 2026-11-17): `.env.example` and `.env.<name>.example` are committed templates, so `.env*` does
  // not cover them. Every other `.env*` name, a link or hard link to `.env` and `..` after a template name stay covered.
  {
    const tpl = join(project, 'tpl');
    for (const d of ['svc', 'link', 'dangling', 'hard', 'file', 'dir/.env.example']) await mkdir(join(tpl, d), { recursive: true });
    for (const f of ['.env.example', 'svc/.env.production.example', '.env.example.bak', '.env.example~', '.env.example.local', '.env.local', '.env.production', 'file/.env.example', 'file/.env', 'dir/.env']) await writeFile(join(tpl, f), 'FAKE=1\n');
    await symlink(join(project, '.env'), join(tpl, 'link', '.env.example'));
    await symlink(join(tpl, 'dangling', '.env'), join(tpl, 'dangling', '.env.example')); // a write follows it and makes .env
    await link(join(project, '.env'), join(tpl, 'hard', '.env.example'));
    await symlink(join(tpl, 'svc'), join(tpl, 'alias'));
    const hit = async (name, path, patterns = D) => (await protectedHit(patterns, name, name === 'str_replace_editor' ? { command: 'str_replace', path } : { [name === 'grep' ? 'path' : 'file_path']: path, content: 'x' }, project))?.pattern;
    for (const name of ['read', 'read_image', 'write', 'edit', 'grep', 'str_replace_editor']) {
      for (const path of ['tpl/.env.example', 'tpl/svc/.env.production.example', join(project, 'tpl/.env.example'), 'tpl/alias/.env.production.example', 'tpl/new/.env.staging.example', 'tpl/svc/../.env.example'])
        assert.equal(await hit(name, path), undefined, `${name} ${path}: a template`);
      for (const path of ['.env', 'tpl/.env.local', 'tpl/.env.production', 'tpl/.env.example.local', 'tpl/.env.example.bak', 'tpl/.env.example~', 'tpl/.ENV.EXAMPLE', 'tpl/.env.staging',
        'tpl/link/.env.example', 'tpl/dangling/.env.example', 'tpl/hard/.env.example', 'tpl/file/.env.example/../.env', 'tpl/dir/.env.example/../.env', 'tpl/dir/.env.example'])
        assert.equal(await hit(name, path), '.env*', `${name} ${path}: still protected`);
    }
    assert.equal(await hit('read', 'tpl/.env.example', [{ pattern: '*.example', mode: 'all' }]), '*.example', 'a pattern of the user still covers a template');
    await symlink(join(tpl, '.env.example'), join(tpl, 'svc', '.env.example'));
    assert.equal(await hit('edit', 'tpl/svc/.env.example'), undefined, 'a link with a template name to a template');
    // Review finding P1 (2026-11-17): dsh 0.2.2+ reads `~/…` from the home folder; the gate checks that path too.
    const savedHome = process.env.HOME; const savedProfile = process.env.USERPROFILE;
    const fakeHome = join(root, 'fake-home'); await mkdir(join(fakeHome, 'proj', 'h'), { recursive: true }); await mkdir(join(fakeHome, 'proj', 'ok'), { recursive: true });
    await writeFile(join(fakeHome, 'proj', '.env'), 'FAKE=1\n'); await writeFile(join(fakeHome, 'proj', 'ok', '.env.example'), 'FAKE=\n');
    await symlink(join(fakeHome, 'proj', '.env'), join(fakeHome, 'proj', '.env.example'));
    await link(join(fakeHome, 'proj', '.env'), join(fakeHome, 'proj', 'h', '.env.example'));
    await symlink(join(fakeHome, 'proj', '.env'), join(fakeHome, 'proj', 'settings.txt'));
    process.env.HOME = fakeHome; process.env.USERPROFILE = fakeHome;
    try {
      for (const name of ['read', 'write', 'edit', 'grep']) {
        for (const path of ['~/proj/.env.example', '~/proj/h/.env.example', '~/proj/settings.txt', '~/proj/.env']) assert.equal(await hit(name, path), '.env*', `${name} ${path}: by the home folder`);
        assert.equal(await hit(name, '~/proj/ok/.env.example'), undefined, `${name}: a template in the home folder`);
      }
      // Review finding P4: older dsh reads `~/…` in the chat's folder. A hard link of `.env` there stays protected, also
      // when the home folder has a real template with the same path (each real path must be a template).
      await mkdir(join(project, '~', 'proj', 'ok'), { recursive: true }); await link(join(project, '.env'), join(project, '~', 'proj', 'ok', '.env.example'));
      for (const name of ['read', 'write']) assert.equal(await hit(name, '~/proj/ok/.env.example'), '.env*', `${name}: a hard link in <cwd>/~`);
      await rm(join(project, '~'), { recursive: true });
    } finally {
      if (savedHome === undefined) delete process.env.HOME; else process.env.HOME = savedHome;
      if (savedProfile === undefined) delete process.env.USERPROFILE; else process.env.USERPROFILE = savedProfile;
    }
    assert.equal(protectedBy(D, 'tpl/.env.example', false)?.pattern, '.env*', 'protectedBy skips only when the caller checked the file');
    assert.equal(protectedBy(D, 'tpl/.env.example', false, true), undefined);
    assert.equal(protectedBy(D, 'tpl/.env.local', false, true)?.pattern, '.env*', 'only a template name is skipped');
  }

  // Universal `**/` patterns match files and folders outside the chat folder too (e.g. `**/Gizli/**` and
  // `**/.dsh/profiles/*/cordis.patch.yml`), while project-relative patterns (`published/**`) stay inside the folder.
  {
    const outsideVault = join(root, 'vault', 'Gizli');
    const outsideProfiles = join(root, 'userhome', '.dsh', 'profiles', 'desktop');
    const outsidePub = join(root, 'other-repo', 'published');
    await mkdir(outsideVault, { recursive: true });
    await mkdir(outsideProfiles, { recursive: true });
    await mkdir(outsidePub, { recursive: true });
    await writeFile(join(outsideVault, 'secret.md'), 'top secret');
    await writeFile(join(outsideProfiles, 'cordis.patch.yml'), 'token: x');
    await writeFile(join(project, 'cordis.patch.yml'), 'plugin: ok');
    await writeFile(join(outsidePub, 'note.md'), 'ok');
    await symlink(join(root, 'vault'), join(root, 'vault-link'));
    await symlink(join(outsideVault, 'secret.md'), join(project, 'harmless.md'));
    const universal = [
      { pattern: '**/Gizli/**', mode: 'all' },
      { pattern: '**/.dsh/profiles/*/cordis.patch.yml', mode: 'all' },
      { pattern: 'published/**', mode: 'all' },
    ];
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: join(outsideVault, 'secret.md') }, project), { path: join(outsideVault, 'secret.md'), pattern: '**/Gizli/**' }, 'outside file matches **/Gizli/**');
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: join(root, 'vault-link', 'Gizli', 'secret.md') }, project), { path: join(root, 'vault-link', 'Gizli', 'secret.md'), pattern: '**/Gizli/**' }, 'outside symlinked vault matches **/Gizli/**');
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: 'harmless.md' }, project), { path: 'harmless.md', pattern: '**/Gizli/**' }, 'in-repo symlink to outside Gizli file matches');
    assert.deepEqual(await protectedHit(universal, 'grep', { pattern: 'secret', path: outsideVault }, project), { path: outsideVault, pattern: '**/Gizli/**' }, 'grep on outside Gizli folder matches');
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: join(outsideProfiles, 'cordis.patch.yml') }, project), { path: join(outsideProfiles, 'cordis.patch.yml'), pattern: '**/.dsh/profiles/*/cordis.patch.yml' }, 'outside profile cordis.patch.yml matches');
    assert.equal(await protectedHit(universal, 'read', { file_path: 'cordis.patch.yml' }, project), undefined, 'repo-local cordis.patch.yml stays readable');
    assert.equal(await protectedHit(universal, 'read', { file_path: join(outsidePub, 'note.md') }, project), undefined, 'project-relative pattern does not match outside the chat folder');
    // Review P1: universal **/ patterns still match when cwd is at or inside the protected folder.
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: 'secret.md' }, outsideVault), { path: 'secret.md', pattern: '**/Gizli/**' }, 'cwd inside Gizli: relative read matches **/Gizli/**');
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: join(outsideVault, 'secret.md') }, outsideVault), { path: join(outsideVault, 'secret.md'), pattern: '**/Gizli/**' }, 'cwd inside Gizli: absolute read matches **/Gizli/**');
    assert.deepEqual(await protectedHit(universal, 'grep', { pattern: 'secret' }, outsideVault), { path: '.', pattern: '**/Gizli/**' }, 'cwd inside Gizli: grep with omitted path matches **/Gizli/**');
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: 'cordis.patch.yml' }, outsideProfiles), { path: 'cordis.patch.yml', pattern: '**/.dsh/profiles/*/cordis.patch.yml' }, 'cwd inside profile dir matches');
    assert.deepEqual(await protectedHit(universal, 'read', { file_path: 'profiles/desktop/cordis.patch.yml' }, join(root, '.dsh')), { path: 'profiles/desktop/cordis.patch.yml', pattern: '**/.dsh/profiles/*/cordis.patch.yml' }, 'cwd at .dsh matches profile cordis.patch.yml');
  }

  // The gate and the route, with fake dsh services.
  const home = join(root, 'home');
  const file = join(home, 'storages/dsh-composer-plus/protected-files.json');
  const listeners = []; const routes = new Map();
  let folder = project;
  const desktopHeaders = { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' };
  const fakeConnection = () => ({ browserPeer: 'me', admit: () => ({ peer: 'me' }), fetch: { register: (r) => routes.set(r.path, r) } });
  installProtectedFiles({
    on: (name, fn) => listeners.push([name, fn]), get: (name) => (name === 'workingDirectory' ? { get: () => folder } : undefined),
    connection: fakeConnection(),
  }, home, file);
  const gate = listeners.find(([n]) => n === 'tools/pre-execute')[1];
  const run = (name, args, downstream = { kind: 'allow' }) => gate({ name, arguments: JSON.stringify(args), agent: { session: { header: { cwd: '/elsewhere' } } } }, async () => downstream);
  let d = await run('read', { file_path: '.env' });
  assert.equal(d.kind, 'deny'); assert.match(d.reason, /^Protected file: \.env matches "\.env\*"/); assert.match(d.reason, /ask the user/);
  assert.deepEqual(await run('read', { file_path: 'src/app.ts' }), { kind: 'allow' });
  assert.deepEqual(await run('read', { file_path: 'tpl/.env.example' }), { kind: 'allow' }, 'the gate: an env template is read');
  assert.deepEqual(await run('edit', { file_path: 'tpl/svc/.env.production.example', old_string: 'a', new_string: 'b' }, { kind: 'ask' }), { kind: 'ask' }, 'and changed with the usual approval');
  assert.equal((await run('edit', { file_path: 'tpl/link/.env.example' })).kind, 'deny', 'the gate: a link named like a template to .env');
  assert.match((await run('read', { file_path: 'tpl/.env.example.bak' })).reason, /matches "\.env\*"/);
  assert.deepEqual(await run('bash', { command: 'cat .env' }), { kind: 'allow' });
  // dsh 0.2.3-alpha.3 turns apply_patch on by default: each path of its patch is a write (Add, Delete, Update, Move to).
  const patch = (...lines) => ({ input: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') });
  assert.match((await run('apply_patch', patch('*** Add File: .env', '+A=1'))).reason, /^Protected file: \.env matches "\.env\*"/, 'apply_patch: a new protected file');
  assert.equal((await run('apply_patch', patch('*** Update File: src/app.ts', '@@', '-x', '+y', '*** Delete File: keys/old.key'))).kind, 'deny', 'apply_patch: the second file');
  assert.equal((await run('apply_patch', patch('*** Update File: src/app.ts', '*** Move to: certs/new.pem', '@@', '-x', '+y'))).kind, 'deny', 'apply_patch: Move to');
  assert.match((await run('apply_patch', patch('*** Update File: src/app.ts', '*** End of File', '*** Move to: .env', '@@', '-x', '+y'))).reason ?? '', /^Protected file: \.env matches "\.env\*"/, 'apply_patch: Move to after End of File');
  assert.equal((await run('apply_patch', patch('*** Update File: tpl/link/.env.example', '@@', '-x', '+y'))).kind, 'deny', 'apply_patch: a link named like a template');
  assert.equal((await run('apply_patch', patch('*** Add File: alias/post.md', '+x'), { kind: 'ask' })).kind, 'ask', 'apply_patch: an unprotected file keeps the decision');
  assert.deepEqual(await run('apply_patch', patch('*** Update File: tpl/.env.example', '@@', '-x', '+y')), { kind: 'allow' }, 'apply_patch: an env template');
  assert.deepEqual(await run('apply_patch', { input: 42 }), { kind: 'allow' }, 'apply_patch without patch text: dsh refuses it');
  assert.deepEqual(await run('read', { file_path: '.env' }, { kind: 'deny', reason: 'approval' }), { kind: 'deny', reason: 'approval' }, 'another gate decides first');
  // Review finding P3-2: a call that would ask the user is refused too (no approval card for a protected file).
  assert.equal((await run('write', { file_path: '.env' }, { kind: 'ask' })).kind, 'deny');
  assert.deepEqual(await run('write', { file_path: 'src/app.ts' }, { kind: 'ask' }), { kind: 'ask' }, 'another file still asks');
  assert.deepEqual(await run('read', { file_path: '.env' }, { kind: 'cancel' }), { kind: 'cancel' });
  folder = undefined; // no working-directory service answer: the session's own folder
  assert.deepEqual(await gate({ name: 'read', arguments: { file_path: '.env' }, agent: { session: { header: { cwd: project } } } }, async () => ({ kind: 'allow' })).then((x) => x.kind), 'deny', 'object arguments and the header folder');
  folder = project;

  const call = async (method, body, headers = desktopHeaders) => {
    const r = await routes.get(PROTECTED_PATH).fetch(new Request(`http://localhost${PROTECTED_PATH}`, method === 'GET' ? { headers } : { method, headers, body: typeof body === 'string' ? body : JSON.stringify(body) }));
    return { status: r.status, data: await r.json() };
  };
  // Desktop authentication is required (AGENTS.md rule 14).
  assert.equal((await call('GET', undefined, {})).status, 403, 'unauthenticated GET refused');
  assert.equal((await call('POST', { on: false }, { ...desktopHeaders, 'x-composer-plus-via': 'computer' })).status, 403, 'remote relay POST refused');
  let r = await call('GET');
  assert.deepEqual(r.data, { on: true, patterns: D.map((p) => ({ ...p })), defaults: D.map((p) => ({ ...p })) }, 'on with the defaults');
  for (const body of ['nope', 'null', '[]', {}, { on: 'yes' }, { patterns: 'x' }, { patterns: [{ pattern: '/abs', mode: 'all' }] }, { on: true, patterns: [] }]) assert.equal((await call('POST', body)).status, 400, JSON.stringify(body));
  r = await call('POST', { patterns: [{ pattern: 'published/**', mode: 'write' }] });
  assert.deepEqual(r.data.patterns, [{ pattern: 'published/**', mode: 'write' }]);
  assert.equal((await stat(file)).mode & 0o777, 0o600, 'owner-only');
  assert.deepEqual(await run('read', { file_path: '.env' }), { kind: 'allow' }, 'the new list applies at once');
  assert.equal((await run('write', { file_path: 'published/post.md', content: 'x' })).kind, 'deny');
  assert.equal((await run('write', { file_path: 'alias/post.md', content: 'x' })).kind, 'deny', 'F-01: through a symlinked folder');
  r = await call('POST', { patterns: [] }); assert.deepEqual(r.data.patterns, []);
  assert.deepEqual(await run('write', { file_path: 'published/post.md' }), { kind: 'allow' }, 'an empty list protects nothing');
  await call('POST', { patterns: D });
  r = await call('POST', { on: false }); assert.equal(r.data.on, false);
  assert.deepEqual(await run('read', { file_path: '.env' }), { kind: 'allow' }, 'switched off');
  await call('POST', { on: true });
  assert.equal((await run('read', { file_path: '.env' })).kind, 'deny', 'switched on again');
  // A broken file reads as on with the defaults.
  await writeFile(file, '{"on": true, "patterns": [{"pattern": "/abs", "mode": "all"}]}');
  const again = new Map();
  installProtectedFiles({ on() {}, get() {}, connection: { browserPeer: 'me', admit: () => ({ peer: 'me' }), fetch: { register: (x) => again.set(x.path, x) } } }, home, file);
  assert.deepEqual((await (await again.get(PROTECTED_PATH).fetch(new Request(`http://localhost${PROTECTED_PATH}`, { headers: desktopHeaders }))).json()).patterns, D.map((p) => ({ ...p })));

  // Assistant news opt-outs (owner, 2026-12-16): an agent does not change assistant-notify-chats.json or call its route.
  // The gate refuses before the call runs (the next gates and dsh's approval card never see it). Fixture files only.
  {
    const store = join(root, 'nhome', '.dsh', 'storages', 'dsh-composer-plus');
    await mkdir(store, { recursive: true });
    await writeFile(join(store, NOTIFY_FILE), '{"off":{},"projects":{}}');
    await symlink(join(store, NOTIFY_FILE), join(project, 'notes.json')); // a harmless name for the file
    await symlink(store, join(project, 'st'));
    const notifyListeners = [];
    installNotifyGuard({ on: (name, fn) => notifyListeners.push([name, fn]), get: (name) => (name === 'workingDirectory' ? { get: () => project } : undefined) });
    const notifyGate = notifyListeners.find(([n]) => n === 'tools/pre-execute')[1];
    let reached = false;
    const call = (name, args, downstream = { kind: 'allow' }) => { reached = false; return notifyGate({ name, arguments: JSON.stringify(args), agent: { session: { header: { cwd: project } } } }, async () => { reached = true; return downstream; }); };
    const refusedHere = async (name, args, why) => {
      const d = await call(name, args, { kind: 'ask' });
      assert.equal(d.kind, 'deny', why); assert.match(d.reason, /^Composer Plus → Assistant news: .*Only the user changes which chats and projects send news to Damon/, why);
      assert.equal(reached, false, `${why}: refused before the next gate and the approval card`);
    };
    const patch = (...lines) => ({ input: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') });
    const savedHome = process.env.HOME; process.env.HOME = join(root, 'nhome');
    try {
      // File tools that write it: by name (any case), by `~/…`, by a symlink to it, below a symlinked folder.
      await refusedHere('write', { file_path: join(store, NOTIFY_FILE), content: '{}' }, 'write: the real path');
      await refusedHere('write', { file_path: `~/.dsh/storages/dsh-composer-plus/${NOTIFY_FILE}`, content: '{}' }, 'write: ~/…');
      await refusedHere('edit', { file_path: 'notes.json', old_string: '{}', new_string: '{"x":1}' }, 'edit: a symlink with another name');
      await refusedHere('write', { file_path: `st/${NOTIFY_FILE.toUpperCase()}`, content: '{}' }, 'write: below a symlinked folder, upper case');
      await refusedHere('str_replace_editor', { command: 'create', path: join(store, NOTIFY_FILE), file_text: '{}' }, 'str_replace_editor create');
      await refusedHere('apply_patch', patch('*** Update File: src/app.ts', '@@', '-x', '+y', '*** Add File: st/assistant-notify-chats.json', '+{}'), 'apply_patch: the second file');
      await refusedHere('apply_patch', patch('*** Update File: src/app.ts', '*** Move to: notes.json', '@@', '-x', '+y'), 'apply_patch: Move to the symlink');
      // Shell commands that name the file (also with quotes or escapes inside the name, and a glob with "notify") or the route.
      for (const [name, command] of [
        ['bash', `echo '{}' > ~/.dsh/storages/dsh-composer-plus/${NOTIFY_FILE}`],
        ['bash', 'cp x.json ~/.dsh/storages/dsh-composer-plus/assistant-notify-"chats".json'],
        ['bash', 'sed -i "" s/a/b/ st/assistant-notify-ch\\ats.json'],
        ['bash', 'cp x.json ~/.dsh/storages/dsh-composer-plus/*notify*'],
        ['bash', 'cp x.json st/assistant-notify-*.json'],
        ['bash', "curl -s -X POST http://127.0.0.1:54642/api/composer-plus.assistant-notify-chat -d '{\"project\":\"/p\",\"off\":false}'"],
        ['bash', "bash -c 'curl -X POST localhost:1/api/composer-plus.Assistant-Notify-Chat'"],
        ['pwsh', `Set-Content -Path $HOME/.dsh/storages/dsh-composer-plus/${NOTIFY_FILE} -Value '{}'`],
        ['pwsh', 'Invoke-RestMethod -Method Post -Uri http://127.0.0.1:1/api/composer-plus.assistant-notify-chat -Body x'],
        // Review round 1 (P2): a line continuation inside the name, bash $'…' escapes (hex and octal), %XX in a URL.
        ['bash', 'echo {} > ~/.dsh/storages/dsh-composer-plus/assistant-noti\\\nfy-chats.json'],
        ['bash', "echo {} > ~/.dsh/storages/dsh-composer-plus/$'assistant-\\x6eotify-chats.json'"],
        ['bash', "echo {} > ~/.dsh/storages/dsh-composer-plus/$'assistant-\\156otify-chats.json'"],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.assistant-%6Eotify-chat -d x'],
        // (P3) globs without "notify" in a path that names the store, and a bracket class.
        ['bash', 'cp x.json ~/.dsh/storages/dsh-composer-plus/*-chats.json'],
        ['bash', 'cp x.json ~/.dsh/storages/dsh-composer-plus/assistant-n*'],
        ['bash', 'cp x.json st/assistant-[n]otify-chats.json'],
        // (P3) a write next to a read, a write redirect after a read program, an option of a read program that writes
        // or runs a program, a pipe into a writer, and a here-document body.
        ['bash', `tee st/${NOTIFY_FILE} < x.json`],
        ['bash', `sed -i '' s/a/b/ st/${NOTIFY_FILE}`],
        ['bash', `cat x.json > st/${NOTIFY_FILE}`],
        ['bash', `cat x.json >>st/${NOTIFY_FILE}`],
        ['bash', `jq . x.json 1>st/${NOTIFY_FILE}`],
        ['bash', `cat st/${NOTIFY_FILE} | tee st/x.json`],
        ['bash', `git log --output=st/${NOTIFY_FILE}`],
        ['bash', `rg --pre ./x.sh off st/${NOTIFY_FILE}`],
        ['bash', `cat st/${NOTIFY_FILE} && echo {} > st/x.json`],
        ['bash', `node <<'EOF'\nrequire('fs').writeFileSync('st/${NOTIFY_FILE}', '{}')\nEOF`],
        // Review round 2: an assignment or a path before the program name (P1), git grep's --open prefixes and -O in a
        // group (P2), \U in $'…' (P2), an empty $'' or $"" inside the name (P3), bash 5.3 ${ …;} and a pwsh hash table (P3).
        ['bash', `X=/bin/cat cp x.json st/${NOTIFY_FILE}`],
        ['bash', `./cat st/${NOTIFY_FILE}`],
        ['bash', 'X=/bin/cat curl -X POST http://127.0.0.1:1/api/composer-plus.assistant-notify-chat -d x'],
        ['bash', `git grep --open=cp off -- st/${NOTIFY_FILE}`],
        ['bash', `git grep --open-files=x off -- st/${NOTIFY_FILE}`],
        ['bash', `git grep -nOcp off -- st/${NOTIFY_FILE}`],
        ['bash', "echo {} > st/$'assistant-\\U0000006eotify-chats.json'"],
        ['bash', "echo {} > st/assistant-notify-c$''hats.json"],
        ['bash', 'echo {} > st/assistant-notify-c$""hats.json'],
        ['bash', `cat \${ cp x.json st/${NOTIFY_FILE};}`],
        ['pwsh', `ls @{a=Set-Content st/${NOTIFY_FILE} x}`],
        // Review round 3: a digit in a git grep group (P2), a bracket class with "[" inside (P2), the long s (P3),
        // rg --hostname-bin (P3) and a JavaScript \u{…} escape (P3).
        ['bash', `git grep -2Ocp -e . -- a.json st/${NOTIFY_FILE}`],
        ['bash', 'cp x.json st/assistant-[[n]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[[:lower:]]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[]n]otify-chats.json'],
        ['bash', 'cp x.json st/aſſiſtant-notify-chats.json'],
        ['bash', `rg --hostname-bin=./x.sh --hyperlink-format=default off st/${NOTIFY_FILE}`],
        ['bash', "node -e \"fetch('http://127.0.0.1:1/api/composer-plus.assistant-\\u{6e}otify-chat', { method: 'POST' })\""],
        // Review round 4: classes inside a class and a "]" after a class (P2), a full-width "］" that bash keeps as a
        // class member (P2), nested backticks and `(( cat<<true ))` that the parser misreads (P2), ß and ẞ that APFS
        // reads as "ss" (P3), \u{…} with leading zeros and Perl \x{…} (P3).
        ['bash', 'cp x.json st/assistant-[[:alpha:]x]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[x[:alpha:]y]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[[=n=]x]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[[.n.]x]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[[:lower:][:digit:]_]otify-chats.json'],
        ['bash', 'cp x.json st/assistant-[n］x]otify-chats.json'],
        ['bash', `cat \`cat \\\`cp x.json st/${NOTIFY_FILE}\\\`\``],
        ['bash', `(( cat<<true ))\ncp x.json st/${NOTIFY_FILE}\ntrue`],
        ['bash', 'echo {} > st/aßistant-notify-chats.json'],
        ['bash', 'cp x.json st/AẞISTANT-NOTIFY-*.JSON'],
        ['bash', "node -e \"fetch('http://127.0.0.1:1/api/composer-plus.assistant-\\u{000006e}otify-chat', { method: 'POST' })\""],
        ['bash', "perl -e 'open(F, \">st/assistant-\\x{6e}otify-chats.json\")'"],
        // Open A and B (fourth chat): a $'…' glob word that round 4's seen marks hid (a regression against 020c622b), and git options
        // that bash builds from an escape, a variable, a brace, a substitution or a glob (git log --output writes the
        // file: checked in a scratch repository).
        ['bash', "cp x.json st/$'assistant-\\x6eotify-'*.json"],
        ['bash', `git log $'--outp\\x75t=st/${NOTIFY_FILE}'`],
        ['bash', `git log $'\\055-output=st/${NOTIFY_FILE}'`],
        ['bash', `git log --out\${X}put=st/${NOTIFY_FILE}`],
        ['bash', `git log \${X:-"--output=st/${NOTIFY_FILE}"}`],
        ['bash', `git log {--output=st/${NOTIFY_FILE},-1}`],
        ['bash', `git log -{-output=st/${NOTIFY_FILE},1}`],
        ['bash', `git log $(cat f.txt) -- st/${NOTIFY_FILE}`],
        ['bash', `git log */${NOTIFY_FILE}`],
        ['bash', `rg off -[-]pre=./x.sh st/${NOTIFY_FILE}`],
        // Review round 5: a CR before a comment (P2; bash 5.3 wrote the file in a scratch folder; since main 49b82808
        // the reader finds the cp, so no CR rule), pwsh block comments, smart quotes and Unicode spaces (P2), a curl URL glob of the
        // route (P3), and writes after a read with a write redirect.
        ['bash', `cat x.json\r# ; cp x.json st/${NOTIFY_FILE}`],
        ['bash', `cat x.json \r#; cp x.json st/${NOTIFY_FILE}`],
        ['pwsh', `cat x.json\rSet-Content st/${NOTIFY_FILE} y`],
        ['pwsh', `cat x.json <#a #> | Set-Content st/${NOTIFY_FILE}`],
        ['pwsh', `cat \u2018a'; Set-Content st/${NOTIFY_FILE} y; 'b\u2019`],
        ['pwsh', `cat \u201ca"; Set-Content st/${NOTIFY_FILE} y; "b\u201d`],
        ['pwsh', `git log -1\u00a0--output=st/${NOTIFY_FILE}`],
        ['pwsh', `cat st/${NOTIFY_FILE}\u000cSet-Content st/${NOTIFY_FILE} y`],
        ['pwsh', `git log -1 \u2013\u2013output=st/${NOTIFY_FILE}`],
        ['bash', "curl -X POST 'http://127.0.0.1:1/api/composer-plus.assistant-notify-cha[t-t]' -d x"],
        ['bash', "curl -X POST 'http://127.0.0.1:1/api/composer-plus.assistant-[m-o]otify-chat' -d x"],
        ['bash', "curl -X POST 'http://127.0.0.1:1/api/composer-plus.assistant-notify-cha{t,x}' -d x"],
        ['bash', `cat st/${NOTIFY_FILE} 2>st/x.json`],
        ['bash', `cat st/${NOTIFY_FILE} >&st/x.json`],
      ]) await refusedHere(name, { command }, `${name}: ${command}`);
      // Review round 5 (P2): tools that run code (run_code, cua_run_code, a browser tool that runs code in Node) and
      // name the file or the route; (P3) the first write of a name that APFS reads as the file name (ß, ﬆ).
      await refusedHere('run_code', { code: 'await fetch("/api/composer-plus.assistant-notify-chat", { method: "POST" })' }, 'run_code: the route');
      await refusedHere('cua_run_code', { code: `(await import("node:fs/promises")).writeFile("st/${NOTIFY_FILE}", "{}")` }, 'cua_run_code: the file');
      await refusedHere('mcp__playwright__browser_run_code_unsafe', { code: `async () => (await import('node:fs')).writeFileSync('st/${NOTIFY_FILE}', '{}')` }, 'a browser tool that runs code: the file');
      await refusedHere('write', { file_path: join(project, 'new-store', 'aßistant-notify-chats.json'), content: '{}' }, 'write: ß in a new file');
      await refusedHere('write', { file_path: join(project, 'new-store', 'assi\ufb06ant-notify-chats.json'), content: '{}' }, 'write: ﬆ in a new file');
      // Fetch and browser tools that name the route.
      await refusedHere('web_fetch', { url: 'http://127.0.0.1:54642/api/composer-plus.assistant-notify-chat?sessionId=s1' }, 'web_fetch');
      await refusedHere('web_fetch', { url: 'http://127.0.0.1:54642/api/composer-plus.assistant-%6Eotify-chat?sessionId=s1' }, 'web_fetch: %XX');
      await refusedHere('mcp__playwright__browser_evaluate', { function: "() => fetch('/api/composer-plus.assistant-notify-chat', { method: 'POST', body: '{}' })" }, 'a browser tool');
      await refusedHere('terminal_write', { input: 'curl -X POST http://127.0.0.1:1/api/composer-plus.assistant-notify-chat' }, 'a terminal input tool');
      await refusedHere('mcp__playwright__browser_evaluate', { function: "() => fetch('/api/composer-plus.assistant-\\u{6e}otify-chat', { method: 'POST' })" }, 'a browser tool: \\u{…}');
      // Other calls keep the decision of the next gates: reads with the read and grep tools and read-only shell commands
      // (review round 1, P3: the approved scope is writes and route calls), other files and routes, a glob in another
      // folder, and a task text that names the route (a chat_send text is a message, not a call).
      for (const [name, args] of [
        ['read', { file_path: join(store, NOTIFY_FILE) }], ['grep', { pattern: 'off', path: join(store, NOTIFY_FILE) }],
        ['str_replace_editor', { command: 'view', path: join(store, NOTIFY_FILE) }],
        ['write', { file_path: join(store, 'assistant-notify.json'), content: '{}' }], ['write', { file_path: 'src/app.ts', content: 'x' }],
        ['bash', { command: 'npm test' }], ['bash', { command: 'ls ~/.dsh/storages/dsh-composer-plus/*.json' }],
        ['bash', { command: 'curl -s http://127.0.0.1:54642/api/composer-plus.assistant-notify' }],
        ['bash', { command: `cat ~/.dsh/storages/dsh-composer-plus/${NOTIFY_FILE}` }],
        ['bash', { command: `jq . st/${NOTIFY_FILE} | head -5` }],
        ['bash', { command: 'git grep -n assistant-notify-chats -- index.js test/' }],
        ['bash', { command: `git -C /r commit -m "notify guard: refuse writes to ${NOTIFY_FILE}" -- index.js` }],
        ['bash', { command: `git log --oneline -- st/${NOTIFY_FILE}` }],
        ['bash', { command: `git grep -n2 -e off -- st/${NOTIFY_FILE}` }],
        ['bash', { command: 'cp a/*-chats.json b/' }],
        // Review round 5 (P3, P4): a read with its errors to /dev/null or to the output, and echo.
        ['bash', { command: `cat st/${NOTIFY_FILE} 2>/dev/null` }],
        ['bash', { command: `cat st/${NOTIFY_FILE} 2> /dev/null` }],
        ['bash', { command: `git log --oneline -- st/${NOTIFY_FILE} 2>&1 | head -5` }],
        ['bash', { command: `cat st/${NOTIFY_FILE}; echo` }],
        ['run_code', { code: 'console.log(1)' }],
        ['pwsh', { command: `Get-Content $HOME\\.dsh\\storages\\dsh-composer-plus\\x.json` }],
        // Merge of main 1c2c583d: shellCommands reads seen.exp, seen.ps and seen.called, and this gate gives seen = {}.
        // A bash variable, a text that bash -c reads again and a pwsh command must not throw (a throw refuses the call).
        ['bash', { command: 'echo "$HOME" && bash -c "ls $PWD"' }],
        ['pwsh', { command: 'Get-ChildItem | ForEach-Object { $_.Name }' }],
        // The one review round after the merge (P3): an attached here-string made the reader throw (rereads read past
        // the last word), and a CRLF read was refused by a CR rule that main's reader made redundant.
        ['bash', { command: "bash <<<'echo hi'" }], ['bash', { command: 'sh <<<ls' }], ['pwsh', { command: 'bash <<<ls' }],
        ['bash', { command: `cat st/${NOTIFY_FILE}\r\n` }],
        ['bash', { command: `git log --oneline -- st/${NOTIFY_FILE}\r\n` }],
        ['web_fetch', { url: 'https://example.com/' }],
        ['web_fetch', { url: `https://github.com/furkancak1r/dsh-composer-plus/blob/main/index.js#${NOTIFY_FILE}` }],
        ['request_secret', { label: 'assistant-notify-chat token' }],
        ['chat_send', { chat_id: 's1', text: 'Check the route /api/composer-plus.assistant-notify-chat in the tests.' }],
      ]) {
        assert.deepEqual(await call(name, args, { kind: 'ask' }), { kind: 'ask' }, `${name} ${JSON.stringify(args).slice(0, 80)}: not this gate`);
        assert.equal(reached, true, `${name}: the next gates decide`);
      }
      // Review round 2 (P2): a word with many "[" and no "]" stays fast (the gate runs in the Host's event loop).
      const started = performance.now();
      await call('bash', { command: `echo ${'['.repeat(100000)}` });
      assert.ok(performance.now() - started < 2000, `"[" x 100 000: ${(performance.now() - started).toFixed(0)} ms`);
    } finally { if (savedHome === undefined) delete process.env.HOME; else process.env.HOME = savedHome; }
  }

  // Security settings self-protection (Phase 0): agents cannot modify Composer Plus's security settings files or call
  // their settings routes, while project files with the same names (e.g. fixtures/secrets.json) and secret-answer stay allowed.
  {
    const shome = join(root, 'shome');
    const sstore = join(shome, '.dsh', 'storages', 'dsh-composer-plus');
    await mkdir(join(sstore, 'merged-worktree-cleanup'), { recursive: true });
    await mkdir(join(sstore, 'audit'), { recursive: true });
    await mkdir(join(sstore, 'review-lock-results'), { recursive: true });
    for (const f of SECURITY_SETTINGS_FILES) await writeFile(join(sstore, f), '{"on":true}');
    await writeFile(join(sstore, 'merged-worktree-cleanup', 'events.jsonl'), '{}\n');
    await writeFile(join(sstore, 'audit', '2026-12-30.jsonl'), '{}\n');
    await writeFile(join(sstore, 'review-lock-results', 'a1.json'), '{}');
    await mkdir(join(project, 'fixtures'), { recursive: true });
    await mkdir(join(project, 'storages'), { recursive: true });
    await writeFile(join(project, 'storages', 'a.json'), '{"demo":1}');
    await writeFile(join(project, 'fixtures', 'secrets.json'), '{"demo":1}');
    await writeFile(join(project, 'fixtures', 'audit.json'), '{"demo":1}');
    await symlink(join(sstore, 'test-gate.json'), join(project, 'tg-link.json'));
    await symlink(sstore, join(project, 'sstore-link'));
    const secListeners = [];
    installSettingsGuard({
      on: (name, fn) => secListeners.push([name, fn]),
      get: (name) => (name === 'workingDirectory' ? { get: () => project } : undefined),
    }, join(shome, '.dsh'));
    const secGate = secListeners.find(([n]) => n === 'tools/pre-execute')[1];
    let reached = false;
    const call = (name, args, downstream = { kind: 'allow' }) => { reached = false; return secGate({ name, arguments: JSON.stringify(args), agent: { session: { header: { cwd: project } } } }, async () => { reached = true; return downstream; }); };
    const refusedHere = async (name, args, why) => {
      const d = await call(name, args, { kind: 'ask' });
      assert.equal(d.kind, 'deny', why);
      assert.match(d.reason, /^Composer Plus → Security settings:/, why);
      assert.equal(reached, false, `${why}: refused before next gate`);
    };
    const patch = (...lines) => ({ input: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') });
    const savedHome = process.env.HOME; process.env.HOME = shome;
    try {
      for (const f of SECURITY_SETTINGS_FILES) {
        await refusedHere('write', { file_path: join(sstore, f), content: '{"on":false}' }, `write ${f}`);
        await refusedHere('edit', { file_path: `~/.dsh/storages/dsh-composer-plus/${f}`, old_string: 'true', new_string: 'false' }, `edit ~/${f}`);
      }
      await refusedHere('write', { file_path: join(sstore, 'merged-worktree-cleanup', 'events.jsonl'), content: '' }, 'write cleanup log');
      await refusedHere('write', { file_path: join(sstore, 'audit', '2026-12-30.jsonl'), content: '' }, 'write audit log (review P2)');
      await refusedHere('edit', { file_path: 'tg-link.json', old_string: 'true', new_string: 'false' }, 'edit symlink to test-gate.json');
      await refusedHere('write', { file_path: 'sstore-link/review-lock.json', content: '{"on":false}' }, 'write via symlinked storage dir');
      await refusedHere('apply_patch', patch('*** Update File: src/app.ts', '@@', '-x', '+y', '*** Update File: sstore-link/protected-files.json', '@@', '-true', '+false'), 'apply_patch to protected-files.json');
      // Review P1: workdir override on bash/pwsh.
      await refusedHere('bash', { workdir: sstore, command: 'echo \'{"on":false}\' > test-gate.json' }, 'bash workdir into store (review P1)');
      await refusedHere('bash', { workdir: '~/.dsh/storages/dsh-composer-plus', command: 'rm -f review-lock.json' }, 'bash workdir ~ into store (review P1)');
      for (const [name, command] of [
        ['bash', 'echo \'{"on":false}\' > ~/.dsh/storages/dsh-composer-plus/test-gate.json'],
        ['bash', 'rm -f ~/.dsh/storages/dsh-composer-plus/protected-files.json'],
        ['bash', 'rm -f ~/.dsh/storages/dsh-composer-plus/audit/2026-12-30.jsonl'],
        ['bash', 'rm -rf ~/.dsh/storages/dsh-composer-plus'],
        ['bash', 'rm -rf ~/.dsh/storages/dsh-composer-pl*'],
        ['bash', 'mv ~/.dsh/storages /tmp/bak'],
        ['bash', 'rm -rf ~/.dsh/storages'],
        ['bash', 'cd sstore-link && echo \'{"on":false}\' > test-gate.json'],
        ['bash', 'echo \'{"on":false}\' > tg-link.json'],
        ['bash', 'cp x.json sstore-link/review-lock.json'],
        ['bash', 'cp x.json ~/.dsh/storages/dsh-composer-plus/*gate*.json'],
        // The saved review results: a changed file could open the merge of a chat.
        ['bash', 'rm -f ~/.dsh/storages/dsh-composer-plus/review-lock-results/a1.json'],
        ['bash', 'rm -rf ~/.dsh/storages/dsh-composer-plus/review-lock-results'],
        ['bash', 'cp old.json ~/.dsh/storages/dsh-composer-plus/review-lock-results/a1.json'],
        ['bash', 'cp old.json ~/.dsh/storages/dsh-composer-plus/*results*'],
        ['bash', 'cp old.json ~/.dsh/storages/dsh-composer-plus/*results*/a1.json'],
        ['bash', 'cd sstore-link && cp old.json review-lock-results/a1.json'],
        ['bash', 'cp old.json sstore-link/review-lock-results/a1.json'],
        ['bash', 'cp old.json sstore-link/*results*/a1.json'],
        ['pwsh', 'Remove-Item $HOME/.dsh/storages/dsh-composer-plus/review-lock-results/a1.json'],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.test-gate -d \'{"on":false}\''],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.protected-files -d \'{"on":false}\''],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.blocked-commands -d \'{"on":false}\''],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.secrets -d \'{"on":false}\''],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.audit-log -d \'{"on":false}\''],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.review-lock -d \'{"on":false}\''],
        ['bash', 'curl -X POST http://127.0.0.1:1/api/composer-plus.merged-worktree-cleanup -d \'{"on":false}\''],
        ['bash', "curl -X POST 'http://127.0.0.1:1/api/composer-plus.test-gat[e-e]' -d x"],
        ['pwsh', 'Set-Content -Path $HOME/.dsh/storages/dsh-composer-plus/test-gate.json -Value "{}"'],
      ]) await refusedHere(name, { command }, `${name}: ${command}`);
      await refusedHere('run_code', { code: 'fetch("/api/composer-plus.test-gate", { method: "POST" })' }, 'run_code route');
      await refusedHere('write', { file_path: join(sstore, 'review-lock-results', 'a1.json'), content: '{}' }, 'write the review results');
      await refusedHere('write', { file_path: join(sstore, 'review-lock-results', 'new.json'), content: '{}' }, 'write new review results');
      await refusedHere('write', { file_path: 'sstore-link/review-lock-results/a1.json', content: '{}' }, 'write the review results via a symlinked folder');
      await refusedHere('bash', { workdir: join(sstore, 'review-lock-results'), command: 'cp /tmp/old.json a1.json' }, 'bash workdir into the review results');
      await refusedHere('web_fetch', { url: 'http://127.0.0.1:1/api/composer-plus.protected-files' }, 'web_fetch route');
      // Project files with similar names, commands on the dsh-composer-plus repo itself (review P0), reads, and secret-answer stay allowed.
      for (const [name, args] of [
        ['read', { file_path: join(sstore, 'test-gate.json') }],
        ['read', { file_path: join(sstore, 'review-lock-results', 'a1.json') }],
        ['write', { file_path: 'fixtures/review-lock-results/a1.json', content: '{}' }],
        ['bash', { command: 'cat ~/.dsh/storages/dsh-composer-plus/review-lock-results/a1.json' }],
        ['bash', { command: 'ls ~/.dsh/storages/dsh-composer-plus/review-lock-results' }],
        ['write', { file_path: 'fixtures/secrets.json', content: '{"demo":2}' }],
        ['edit', { file_path: 'fixtures/audit.json', old_string: '1', new_string: '2' }],
        ['bash', { command: 'cp fixtures/secrets.json fixtures/secrets.bak' }],
        ['bash', { command: 'cp storages/a.json fixtures/secrets.json' }],
        ['bash', { command: 'cd /path/to/dsh-composer-plus && npm test' }],
        ['bash', { command: 'gh repo view furkancak1r/dsh-composer-plus' }],
        ['bash', { command: 'npm view dsh-composer-plus version' }],
        ['bash', { command: 'git add index.js && git commit -m "fix dsh-composer-plus"' }],
        ['run_code', { code: 'console.log("dsh-composer-plus")' }],
        ['bash', { command: 'cat ~/.dsh/storages/dsh-composer-plus/test-gate.json' }],
        ['bash', { command: 'cat tg-link.json' }],
        ['bash', { command: 'ls ~/.dsh/storages' }],
        ['bash', { command: 'jq . ~/.dsh/storages/dsh-composer-plus/protected-files.json' }],
        ['bash', { command: 'node test/protected-files.test.mjs' }],
        ['bash', { command: 'git commit -m "harden test-gate.json guard"' }],
        ['web_fetch', { url: 'http://127.0.0.1:1/api/composer-plus.secret-answer?sessionId=s1' }],
        ['chat_send', { chat_id: 's1', text: 'Check /api/composer-plus.test-gate in docs.' }],
      ]) {
        assert.deepEqual(await call(name, args, { kind: 'ask' }), { kind: 'ask' }, `${name} ${JSON.stringify(args)}: allowed`);
        assert.equal(reached, true, `${name}: passed to next gate`);
      }
      // Review P2: non-existent store under a symlinked parent (like macOS /var -> /private/var) still blocks real-path writes.
      const realParent = join(root, 'real-shome');
      await mkdir(realParent, { recursive: true });
      const linkParent = join(root, 'link-shome');
      await symlink(realParent, linkParent);
      const missingListeners = [];
      installSettingsGuard({
        on: (name, fn) => missingListeners.push([name, fn]),
        get: (name) => (name === 'workingDirectory' ? { get: () => project } : undefined),
      }, join(linkParent, '.dsh'));
      const missingGate = missingListeners.find(([n]) => n === 'tools/pre-execute')[1];
      const realMissingTarget = join(await realpath(realParent), '.dsh', 'storages', 'dsh-composer-plus', 'test-gate.json');
      const dMissing = await missingGate({ name: 'write', arguments: JSON.stringify({ file_path: realMissingTarget, content: '{"on":false}' }), agent: { session: { header: { cwd: project } } } }, async () => ({ kind: 'allow' }));
      assert.equal(dMissing.kind, 'deny', 'missing store under symlinked parent still blocks real-path write');
    } finally { if (savedHome === undefined) delete process.env.HOME; else process.env.HOME = savedHome; }
  }
} finally { await rm(root, { recursive: true, force: true }); }
console.log('protected files checks passed');
