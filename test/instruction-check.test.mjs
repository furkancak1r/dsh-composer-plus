// Instruction file check and lost rule warning: a project with AGENTS.md/CLAUDE.md and a git commit.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditProject, instructionAtLines, instructionCommands, instructionImports, instructionPaths, lostRules, rulesOfSettings, INSTRUCTION_BYTES } from '../src/instruction-check.mjs';
const root = await mkdtemp(join(tmpdir(), 'cp-instruction-check-'));
try {
  const web = join(root, 'acme');
  await mkdir(join(web, 'src'), { recursive: true });
  await writeFile(join(web, 'src', 'ok.ts'), 'export const x = 1;\n');
  await writeFile(join(web, 'package.json'), JSON.stringify({ scripts: { test: 'node --test', build: 'vite build' } }));
  const guide = [
    '# Guide',
    'Run `npm run build`, not `npm run deploy`.',
    'Tests: `npm test`.',
    'Files: `src/ok.ts`, `src/missing.ts`, `docs/`.',
    'Import: `import { x } from "./src/ok"` and `import { y } from "./src/gone"`.',
    'See `https://example.com/a.b` and `../outside.ts`.',
    '@docs/rules.md',
    '```bash',
    'python script.py',
    '```',
  ].join('\n');
  await writeFile(join(web, 'AGENTS.md'), guide);
  await writeFile(join(web, 'CLAUDE.md'), 'Plain notes\n');
  assert.deepEqual(instructionAtLines(guide), [{ line: 7, name: 'docs/rules.md' }]);
  assert.deepEqual(instructionCommands(guide), ['build', 'deploy', 'test']);
  assert.deepEqual(instructionImports(guide), ['./src/ok', './src/gone']);
  assert.deepEqual(instructionPaths(guide), ['src/ok.ts', 'src/missing.ts']);
  const report = await auditProject(web);
  const all = report.files.flatMap((f) => f.findings.map((x) => x.kind + ':' + (x.name ?? x.lines ?? '')));
  assert.ok(all.includes('missingScript:deploy'), 'missing script reported');
  assert.ok(!all.includes('missingScript:build'), 'existing script not reported');
  assert.ok(!all.includes('missingScript:test'), 'existing test script not reported');
  assert.ok(all.includes('missingPath:src/missing.ts'), 'missing path reported');
  assert.ok(!all.includes('missingPath:src/ok.ts'), 'existing path not reported');
  assert.ok(all.includes('deadImport:./src/gone'), 'missing relative import reported');
  assert.ok(!all.includes('deadImport:./src/ok'), 'existing relative import not reported');
  assert.ok(all.includes('ignoredAt:docs/rules.md'), '@path line reported');
  assert.ok(!all.some((x) => x.includes('python') || x.includes('https') || x.includes('../outside')), 'undecidable or external things are not findings');
  assert.equal(report.limit, 65536); assert.equal(report.overLimit, false);
  assert.equal(report.totalBytes, Buffer.byteLength(guide) + Buffer.byteLength('Plain notes\n'));
  assert.equal(report.files.find((f) => f.file === 'CLAUDE.md').findings.length, 0);
  // Long file and over the byte limit.
  await writeFile(join(web, 'AGENTS.md'), 'line\n'.repeat(201) + 'x'.repeat(INSTRUCTION_BYTES));
  const big = await auditProject(web);
  assert.equal(big.overLimit, true);
  assert.ok(big.files.find((f) => f.file === 'AGENTS.md').findings.some((x) => x.kind === 'longFile' && x.max === 200));
  // Lost rules: commit an instruction file and permission rules, then remove or weaken them.
  const git = (args) => execFileSync('git', ['-C', web, ...args], { encoding: 'utf8' });
  git(['init', '-q', '-b', 'main']); git(['config', 'user.email', 't@example.com']); git(['config', 'user.name', 't']);
  await mkdir(join(web, '.claude'), { recursive: true });
  await writeFile(join(web, 'AGENTS.md'), 'Keep me\n');
  await writeFile(join(web, 'CLAUDE.md'), 'Other notes\n');
  await writeFile(join(web, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(git status)'], deny: ['Read(.env)'] } }));
  git(['add', 'AGENTS.md', 'CLAUDE.md', '.claude/settings.json']); git(['commit', '-qm', 'init']);
  const run = async (args) => { try { return { code: 0, stdout: git(args) }; } catch (e) { return { code: e.status ?? 1, stdout: e.stdout ?? '' }; } };
  assert.deepEqual((await lostRules(web, run)).lost, [], 'nothing lost right after commit');
  await unlink(join(web, 'CLAUDE.md'));
  await writeFile(join(web, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(git status)'], ask: ['Read(.env)'] } }));
  const found = (await lostRules(web, run)).lost.map((x) => x.kind + ':' + (x.file ?? '') + ':' + (x.rule ?? '')).sort();
  assert.deepEqual(found, ['lostInstruction:CLAUDE.md:', 'lostRule:.claude/settings.json:Read(.env)'], 'missing file and weaker deny rule are found');
  await writeFile(join(web, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(git status)'], deny: ['Read(.env)'] } }));
  assert.deepEqual((await lostRules(web, run)).lost.map((x) => x.kind), ['lostInstruction'], 'a restored rule is not reported');
  await writeFile(join(web, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(git status)'] } }));
  assert.deepEqual((await lostRules(web, run)).lost.map((x) => x.kind + ':' + String(x.now)), ['lostInstruction:undefined', 'lostRule:undefined'], 'a removed rule is reported');
  assert.equal(rulesOfSettings('not json').size, 0);
  assert.deepEqual([...rulesOfSettings(JSON.stringify({ permissions: { allow: ['A'], deny: ['B'] } }))], [['A', 0], ['B', 2]]);
  assert.equal((await lostRules(web, async () => ({ code: 128, stdout: '' }))).git, false, 'no git history: not a finding');
  // Random dotted words and git refs are not paths; real file extensions and nested paths are.
  assert.deepEqual(instructionPaths('Use `state.value`, `console.log`, `fs.resolve`, `v1.2.3` or `process.env`; read `src/ok.ts`.'), ['src/ok.ts']);
  assert.deepEqual(instructionPaths('See `README.md` and `docs/guide/setup.md` and `notes.txt`.'), ['README.md', 'docs/guide/setup.md', 'notes.txt']);
  // Bare package-manager prose is not a script; run and shortcut forms still are.
  assert.deepEqual(instructionCommands('Run `npm run build`, `pnpm run test:unit`, `yarn start`; do not run `npm scripts` or `npm registry`.'), ['build', 'test:unit', 'start']);
  assert.deepEqual(instructionCommands('```sh\nnpm ci\nnpm test\nnpm run lint:fix\n```'), ['test', 'lint:fix']);
  // Lost rules from a subfolder: git ls-tree must list the whole repository.
  const sub = join(web, 'sub'); await mkdir(sub, { recursive: true });
  await writeFile(join(sub, 'CLAUDE.md'), 'Sub notes\n');
  await writeFile(join(web, '.claude', 'settings.json'), JSON.stringify({ permissions: { deny: ['Read(.env)'] } }));
  git(['add', 'sub/CLAUDE.md', '.claude/settings.json']); git(['commit', '-qm', 'sub notes']);
  await unlink(join(sub, 'CLAUDE.md'));
  const fromSub = await lostRules(sub, async (args) => {
    try { return { code: 0, stdout: execFileSync('git', ['-C', sub, ...args], { encoding: 'utf8' }) }; } catch (e) { return { code: e.status ?? 1, stdout: e.stdout ?? '' }; }
  });
  assert.ok(fromSub.lost.some((x) => x.kind === 'lostInstruction' && x.file === 'CLAUDE.md'), 'a missing instruction file under a subfolder is reported: ' + JSON.stringify(fromSub));
  console.log('instruction check checks passed');
} finally { await rm(root, { recursive: true, force: true }); }
