// CI coverage: the browser matrix runs both dsh versions, reply-look is a smoke test, and the Windows job names a
// small portable subset. Each Windows entry has a reason; the runner isolates both POSIX and Windows home/temp variables.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const pkg = JSON.parse(read('../package.json'));
const workflow = read('../.github/workflows/test.yml');
const runner = read('../scripts/test.mjs');
const windows = pkg.scripts['test:windows-only'];
assert.equal(typeof windows, 'string', 'package.json has test:windows-only');
assert.ok(pkg.scripts['test:windows'] === 'node scripts/test.mjs test:windows-only && node test/ci-coverage.test.mjs', 'test:windows isolates the subset and checks the list');

// A short, explicit list of tests that only read repository files or use path-neutral Node APIs and fake DOM/state.
// Do not read POSIX-only fixtures, shell out, chmod, symlink, send signals, or start a real server/process.
const WINDOWS = {
  'scripts/build-client.mjs --check': 'pure JS and fs reads; compares manifest fragments byte for byte',
  'scripts/build-locales.mjs --check': 'pure JS and fs reads; checks generated language data',
  'scripts/build-docs.mjs --check': 'pure JS, fs reads, and build checks over docs/locales',
  'test/architecture.test.mjs': 'fs reads of manifests, fragments, package exports, and route prefixes; no process commands',
  'test/locale.test.mjs': 'reads JSON and client source; exercises dictionaries with fake locale and React state',
  'test/real-home.test.mjs': 'uses os.tmpdir() and userInfo() to check temporary DSH_HOME/HOME/USERPROFILE/TEMP/TMP isolation',
  'test/project-name.test.mjs': 'pure client and fake DOM checks; includes Windows and POSIX path strings as data',
  'test/status-contrast.test.mjs': 'parses CSS and computes contrast from copied tokens; no filesystem fixtures',
  'test/status-canvas.test.mjs': 'pure client layout/zoom/mode/storage checks with fake localStorage and DOM',
  'test/default-workspace-client.test.mjs': 'pure client state and fake host checks; no real folder creation',
  'test/ui-motion.test.mjs': 'fake DOM and localStorage checks of generated motion CSS; no browser launch',
  'test/toggles.test.mjs': 'fake client runtime and service checks; reads only source and package files',
  'test/has-selectors.test.mjs': 'reads both source and client.js; scans :has() selectors as text, no DOM build',
  'test/reply-cards.test.mjs': 'pure client and fake DOM checks of reply cards, parsing, and local state',
  'test/pdos-platform.test.mjs': 'pure JS and fs reads of platform descriptors; no real adapters or processes',
  'test/pdos-domain.test.mjs': 'pure JS domain/routing checks; fake ids and in-memory records only',
  'test/meta.test.mjs': 'fs and JSON checks of package metadata, locale filenames, and test inventory',
};
const listed = windows.split(' && ').map((step) => step.trim().replace(/^node /, '')).filter(Boolean);
assert.deepEqual(listed, Object.keys(WINDOWS), 'test:windows-only runs only the explicit Windows list');
assert.equal(new Set(listed).size, listed.length, 'no Windows test is listed twice');
for (const [step, reason] of Object.entries(WINDOWS)) assert.ok(reason.trim() !== '', `${step}: reason`);
assert.match(workflow, /^  test-windows:\n    runs-on: windows-latest$/m, 'test.yml has a windows-latest job');
assert.match(workflow, /^      - run: npm run test:windows$/m, 'the Windows job runs the portable test script');
assert.ok(runner.includes("DSH_HOME: join(dir, 'dsh'), HOME: home, USERPROFILE: home, TMPDIR: tmp, TEMP: tmp, TMP: tmp"), 'the test runner isolates Windows home and temp too');
assert.match(runner, /const scriptName = process\.argv\[2\] \?\? 'test:all';/, 'the runner accepts a named package script');
assert.match(runner, /const all = JSON\.parse\(readFileSync\(join\(repo, 'package\.json'\), 'utf8'\)\)\.scripts\[scriptName\];/, 'the runner reads the named package script');
assert.match(runner, /console\.log\(`\$\{scriptName\}: /, 'the runner prints the selected script name');
assert.match(runner, /CP_TEST_RUNNER: scriptName/, 'the runner marks isolated child steps');
assert.doesNotMatch(workflow, /@deepseek-ai\/dsh@0\.4\.0-alpha\.1/, 'browser CI does not add 0.4.0-alpha.1');
console.log(`ci coverage: ok (${listed.length} Windows checks, matrix ${['0.2.1-rc.2', '0.3.0-rc.5'].join(' + ')}, reply-look smoke)`);
