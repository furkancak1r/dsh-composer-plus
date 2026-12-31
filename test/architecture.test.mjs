// Architecture gate (modular split, Phase 1): client fragments build client.js byte for byte; one client loader and
// line 12 id; only allowed browser requires and no ESM statements in the client; Host modules have no relative import
// cycle and never import index.js or client.js; package exports/cordis patch; API routes use the plugin prefix; the
// audit installer stays the outermost (last tool gate, before the read-only diagnostics installer).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');
const manifest = JSON.parse(read('src/client/manifest.json'));
assert.ok(Array.isArray(manifest) && manifest.length >= 6, 'src/client/manifest.json lists the client fragments');
for (const file of manifest) {
  assert.match(file, /^src\/client\/[^/]+\.js$/, `fragment path ${file}`);
  assert.ok(existsSync(join(root, file)), `fragment exists: ${file}`);
}
assert.ok(manifest.includes('src/client/20-languages.js'), 'language block fragment');
assert.ok(manifest.includes('src/client/35-settings-tools.js'), 'settings tools fragment');
const built = Buffer.concat(manifest.map((file) => readFileSync(join(root, file))));
assert.ok(built.equals(readFileSync(join(root, 'client.js'))), 'client.js is the manifest fragments concatenated byte for byte');
const client = read('client.js');
assert.equal((client.match(/window\.__ModuleLoader__\.load\(\{/g) ?? []).length, 1, 'one client loader');
assert.equal(client.split('\n')[11], "  id: 'dsh-composer-plus',", 'line 12 keeps the published client id');
assert.match(client, /\/\/ BEGIN GENERATED LANGUAGES/, 'language block start');
assert.match(client, /\/\/ END GENERATED LANGUAGES/, 'language block end');
assert.match(client, /const FEATURES = \[/, 'feature registry');
assert.match(client, /function FeatureSettings\(/, 'settings UI');
assert.match(client, /\n      apply\(ctx\) \{/, 'apply');
assert.ok(client.endsWith('});\n'), 'client ends with the loader close');
for (const file of manifest) {
  const text = read(file);
  assert.equal(/^\s*(?:import|export)\s/m.test(text), false, `no ESM import/export statement in ${file}`);
}
const requires = [...client.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
const allowedRequires = new Set(['react', 'react-dom', '@deepseek-ai/dsh-client-ui-primitives']);
for (const name of requires) assert.ok(allowedRequires.has(name), `allowed client require: ${name}`);
assert.equal((client.match(/\brequire\(/g) ?? []).length, requires.length, 'no dynamic or non-literal require in client.js');

// Host module graph: relative imports resolve; no cycles; src/** never imports index.js or client.js.
const mjs = [];
const walk = (dir) => {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(rel);
    else if (entry.name.endsWith('.mjs')) mjs.push(rel);
  }
};
walk('src');
const hostFiles = ['index.js', ...mjs];
const imports = new Map();
const importRe = /(?:^|\n)\s*(?:import|export)\s+(?:[^;]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
for (const file of hostFiles) {
  const text = read(file);
  const list = [];
  for (const match of text.matchAll(importRe)) {
    const spec = match[1];
    if (!spec.startsWith('.')) continue;
    const target = relative(root, resolve(dirname(join(root, file)), spec)).split('\\').join('/');
    assert.ok(existsSync(join(root, target)), `${file}: import target exists: ${spec}`);
    assert.ok(target.endsWith('.mjs') || target.endsWith('.js') || target.endsWith('.json'), `${file}: import target is a file: ${spec}`);
    if (file.startsWith('src/')) assert.ok(target !== 'index.js' && target !== 'client.js', `${file} must not import ${target}`);
    list.push(target);
  }
  imports.set(file, list);
}
const visiting = new Set(); const done = new Set();
const visit = (file, trail) => {
  if (done.has(file)) return;
  assert.equal(visiting.has(file), false, `import cycle: ${[...trail, file].join(' -> ')}`);
  visiting.add(file);
  for (const next of imports.get(file) ?? []) if (imports.has(next)) visit(next, [...trail, file]);
  visiting.delete(file); done.add(file);
};
for (const file of hostFiles) visit(file, []);

// Package exports and cordis patch.
const pkg = JSON.parse(read('package.json'));
assert.equal(pkg.exports['.'], './index.js');
assert.equal(pkg.exports['./client'], './client.js');
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
assert.ok(existsSync(join(root, pkg.dsh.bundle.patch)), 'cordis patch exists');
assert.match(read(pkg.dsh.bundle.patch), /dsh-composer-plus/, 'cordis patch names the plugin');
for (const entry of ['index.js', 'client.js', 'src/', 'release-notes.json']) assert.ok(pkg.files.includes(entry), `package files include ${entry}`);

// Routes: every /api/ string literal in the client or any Host module uses the plugin prefix.
for (const file of [...hostFiles, 'client.js']) {
  for (const match of read(file).matchAll(/['"`](\/api\/[^'"`]*)['"`]/g)) {
    assert.ok(match[1].startsWith('/api/composer-plus.'), `${file}: API route ${match[1]} uses /api/composer-plus.`);
  }
}

// Audit installer is the last tool gate in apply(); only the read-only diagnostics installer comes after it,
// and its tools/pre-execute listener is prepended so it wraps every other gate.
const indexText = read('index.js');
const applyStart = indexText.indexOf('export function apply(ctx, config) {');
const applyEnd = indexText.indexOf('\n}\n', applyStart);
assert.ok(applyStart > 0 && applyEnd > applyStart, 'apply() found');
const applyBody = indexText.slice(applyStart, applyEnd);
const calls = [...applyBody.matchAll(/\b(install[A-Z]\w*)\(/g)].map((m) => [m[1], m.index]);
const lastOf = (name) => Math.max(...calls.filter(([n]) => n === name).map(([, i]) => i));
for (const gate of ['installProtectedFiles', 'installBlockedCommands', 'installSecrets']) {
  assert.ok(lastOf(gate) < lastOf('installAuditPolicy'), `${gate} is installed before the audit gate`);
}
const othersAfterAudit = [...new Set(calls.filter(([n, i]) => i > lastOf('installAuditPolicy') && n !== 'installDiagnostics').map(([n]) => n))];
assert.deepEqual(othersAfterAudit, [], 'only installDiagnostics comes after installAuditPolicy');
// Without this link, the news has a default that knows no move, and each move to a branch gives a false alarm.
assert.match(applyBody, /const branchTree = installBranchTree\([\s\S]*installAssistantBot\([^\n]*moving: branchTree\.moving/, 'the news knows the moves of Branch tree');
assert.match(read('src/audit-policy.mjs'), /ctx\.on\?\.\('tools\/pre-execute'[\s\S]*?\}\s*,\s*\{\s*prepend:\s*true\s*\}\s*\);/, 'audit tools/pre-execute listener is prepended (outermost)');
console.log('architecture checks passed');
