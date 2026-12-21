// No service registration. All external commands are fakes except plutil -lint
// and JSON conversion on the private fixture plist on macOS.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createLoginRunner } from '../src/login-runner.mjs';

const app = '/Applications/DeepSeek Harness.app';
const exe = app + '/Contents/MacOS/DeepSeek Harness';
const runtime = app + '/Contents/Resources/app.asar/dsh';
const host = runtime + '/node_modules/@deepseek-ai/dsh-desktop-host/lib/index.js';
// LaunchAgents and plutil are macOS-only; Linux CI has no trusted /opt node path for this fixture.
const fixture = (name, fn) => test(name, { skip: process.platform !== 'darwin' }, async (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'cp-login-')));
  const home = join(root, 'Home & Demo');
  const dsh = join(home, 'Harness <test>');
  const profile = join(dsh, 'profiles/desktop');
  const pkg = join(home, 'node_modules/@deepseek-ai/dsh');
  const cli = join(pkg, 'lib/bin.js');
  const agents = join(home, 'Library/LaunchAgents');
  mkdirSync(profile, { recursive: true });
  mkdirSync(join(pkg, 'lib'), { recursive: true });
  const entry = '// dummy CLI, never run';
  writeFileSync(cli, entry);
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh', version: 'fixture', bin: { dsh: 'lib/bin.js' } }));
  const before = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME };
  t.after(() => {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    rmSync(root, { recursive: true, force: true });
  });
  process.env.HOME = home;
  process.env.DSH_HOME = dsh;
  const calls = [];
  const web = {
    platform: 'darwin', argv: [process.execPath, cli, '--profile', 'web', '--port', '3208', '--no-open'],
    hashes: new Map([['fixture', createHash('sha256').update(entry).digest('hex')]]),
    async execFile(file, args, options) {
      calls.push([file, ...args]);
      assert.deepEqual(options.env, { PATH: '/usr/bin:/bin' });
      assert.ok(options.timeout > 0 && options.timeout <= 15000);
      if (file === '/bin/ps') return { stdout: exe + '\n' };
      if (file === '/usr/bin/codesign') return {};
      assert.equal(file, '/bin/launchctl');
      assert.ok(['enable', 'disable'].includes(args[0]));
      assert.match(args[1], new RegExp('^gui/' + process.getuid() + '/ai[.]deepseek[.]dsh-composer-plus[.](web|desktop)[.][0-9a-f]{24}$'));
      return {};
    },
  };
  const desktop = {
    ...web, execPath: exe, argv: [exe, host, runtime, profile, 'private-extra-argument'],
    connected: true, env: { ELECTRON_RUN_AS_NODE: '1', API_KEY: 'secret-value' }, execArgv: ['--expose-internals'],
    stat(path) {
      return { uid: 0, gid: 80, mode: path === '/Applications' ? 0o775 : 0o755,
        isDirectory: () => path !== exe, isFile: () => path === exe };
    },
  };
  const plist = () => {
    const files = readdirSync(agents);
    assert.equal(files.length, 1);
    const path = join(agents, files[0]);
    assert.equal(statSync(path).mode & 0o777, 0o600);
    return path;
  };
  await fn({ home, dsh, web, desktop, calls, cli, agents, plist });
});

function inspect(path, args, home, dsh) {
  const xml = readFileSync(path, 'utf8');
  assert.match(xml, /<key>RunAtLoad<\/key><true\/>/);
  assert.match(xml, /<key>KeepAlive<\/key><dict><key>Crashed<\/key><true\/><\/dict>/);
  assert.doesNotMatch(xml, /SuccessfulExit|ELECTRON_RUN_AS_NODE|API_KEY|secret-value|private-extra|StandardOut|StandardError|NODE_OPTIONS|\/bin\/sh/);
  assert.ok(xml.includes('Home &amp; Demo/Harness &lt;test&gt;'));
  if (process.platform === 'darwin') {
    const plutil = (...flags) => execFileSync('/usr/bin/plutil', [...flags, path], { encoding: 'utf8' });
    plutil('-lint');
    const data = JSON.parse(plutil('-convert', 'json', '-o', '-'));
    assert.deepEqual(data.ProgramArguments, args);
    assert.deepEqual(data.EnvironmentVariables, { HOME: home, DSH_HOME: dsh });
    assert.equal(data.WorkingDirectory, home);
    assert.deepEqual(data.KeepAlive, { Crashed: true });
    assert.equal(data.RunAtLoad, true);
    assert.ok(path.endsWith('/' + data.Label + '.plist'));
  }
}

test('non-macOS reports unsupported and refuses to enable', async () => {
  const runner = createLoginRunner({ platform: 'linux', argv: [process.execPath, '/tmp/not-dsh'] });
  assert.equal(runner.status().supported, false);
  assert.equal(runner.status().reason, 'macos-only');
  await assert.rejects(runner.setOn(true), /macos-only/);
});

fixture('web: opt-in only, no duplicate start or forced quit, validated CLI and private home', async ({ web, home, dsh, calls, agents, plist, cli }) => {
  const runner = createLoginRunner(web);
  assert.deepEqual(runner.status(), { supported: true, on: false, profile: 'web' });
  await runner.setOn(false);
  await assert.rejects(runner.setOn('true'), /invalid-switch/);
  assert.ok(!existsSync(agents));
  assert.deepEqual(calls, []);
  await runner.setOn(true);
  await runner.setOn(true);
  assert.equal(runner.status().on, true);
  inspect(plist(), [realpathSync(process.execPath), cli, '--profile', 'web', '--no-open', '--host', '127.0.0.1', '--port', '3208'], home, dsh);
  assert.equal(calls.length, 1);
  writeFileSync(cli, 'updated CLI');
  const upgraded = createLoginRunner(web);
  assert.equal(upgraded.status().on, true);
  await upgraded.setOn(false);
  assert.deepEqual(readdirSync(agents), []);
  assert.deepEqual(calls.map(([, action]) => action), ['enable', 'disable']);
  await assert.rejects(upgraded.setOn(true), /unsupported-cli/);
});

fixture('desktop: signed app only, no startup subprocess, one in-flight enable, stable disable after app upgrade', async ({ desktop, home, dsh, calls, plist, agents }) => {
  const runner = createLoginRunner(desktop);
  assert.deepEqual(runner.status(), { supported: true, on: false, profile: 'desktop' });
  assert.deepEqual(calls, []);
  const enable = runner.setOn(true);
  await assert.rejects(runner.setOn(true), /busy/);
  await enable;
  assert.deepEqual(calls.map(([file]) => file), ['/bin/ps', '/usr/bin/codesign', '/bin/launchctl']);
  assert.deepEqual(calls[1].slice(1), ['--verify', '--strict',
    '-R=identifier "com.deepseek.dsh" and anchor apple generic and certificate leaf[subject.OU] = "NAN929V4UM"', app]);
  inspect(plist(), [exe], home, dsh);
  const upgraded = createLoginRunner({ ...desktop, argv: [exe, host, runtime, desktop.argv[3], 'new-version'] });
  assert.equal(upgraded.status().on, true);
  await upgraded.setOn(false);
  assert.equal(calls.at(-1)[1], 'disable');
  assert.equal(calls.length, 4);
  assert.deepEqual(readdirSync(agents), []);
});

fixture('desktop rejects the wrong parent, signature, runtime, IPC, profile and writable app tree', async ({ desktop, web, home, calls, agents }) => {
  for (const invalid of [
    { platform: 'linux' }, { connected: false }, { env: {} }, { execArgv: [] },
    { execPath: '/tmp/DeepSeek Harness' }, { argv: [exe, host, runtime, home] }, { argv: web.argv },
    { stat: (p) => ({ ...desktop.stat(p), mode: p === '/Applications' ? 0o777 : 0o755 }) },
    { stat: (p) => ({ ...desktop.stat(p), mode: p === app ? 0o775 : desktop.stat(p).mode }) },
    { execFile: async () => ({ stdout: '/tmp/fake' }) },
    { execFile: async (file) => { if (file === '/bin/ps') return { stdout: exe }; throw Error('invalid signature'); } },
  ]) await assert.rejects(createLoginRunner({ ...desktop, ...invalid }).setOn(true));
  assert.deepEqual(calls, []);
  assert.ok(!existsSync(agents));
});

fixture('no synthetic desktop, arbitrary CLI, injected options, public bind or writable binary', async ({ web, cli, agents, calls }) => {
  for (const args of [['desktop'], ['--profile', 'desktop'], ['tui'], ['web', '--patch', 'x'],
    ['web', '--host', '0.0.0.0'], ['web', '--port', '65536'], ['web', '--port', '1;echo'], ['web', '--token', 'secret']]) {
    const runner = createLoginRunner({ ...web, argv: [process.execPath, cli, ...args] });
    assert.equal(runner.status().supported, false);
    await assert.rejects(runner.setOn(true));
  }
  await assert.rejects(createLoginRunner({ ...web, argv: ['/tmp/node', cli, 'web'] }).setOn(true));
  await assert.rejects(createLoginRunner({ ...web, argv: [process.execPath, process.execPath, 'web'] }).setOn(true));
  chmodSync(cli, 0o666);
  await assert.rejects(createLoginRunner(web).setOn(true), /unsafe-path/);
  assert.equal(calls.length, 0);
  assert.ok(!existsSync(agents));
});

fixture('unmanaged, edited, symlink and hardlink plists are never replaced or removed', async ({ web, calls, home, plist }) => {
  const runner = createLoginRunner(web);
  await runner.setOn(true);
  const path = plist();
  const original = readFileSync(path);
  await runner.setOn(false);
  writeFileSync(path, original, { mode: 0o600 }); // exact copy without our receipt
  for (const on of [true, false]) await assert.rejects(runner.setOn(on), /unmanaged-plist/);
  assert.deepEqual(readFileSync(path), original);
  unlinkSync(path);
  const other = join(home, 'other');
  writeFileSync(other, 'unmanaged', { mode: 0o600 });
  for (const link of [symlinkSync, linkSync]) {
    link(other, path);
    for (const on of [true, false]) await assert.rejects(runner.setOn(on), /unmanaged-plist/);
    unlinkSync(path);
  }
  assert.equal(readFileSync(other, 'utf8'), 'unmanaged');
  await runner.setOn(true);
  writeFileSync(path, 'edited');
  await assert.rejects(runner.setOn(false), /unmanaged-plist/);
  assert.equal(readFileSync(path, 'utf8'), 'edited');
  assert.equal(calls.length, 3);
});

fixture('reject symlinked LaunchAgents before any write', async ({ web, home, agents, calls }) => {
  mkdirSync(join(home, 'Library'));
  symlinkSync(home, agents);
  await assert.rejects(createLoginRunner(web).setOn(true), /unsafe-path/);
  assert.deepEqual(calls, []);
});

fixture('launchctl failures preserve the previous files and do not leak stderr', async ({ web, agents, plist }) => {
  const fail = createLoginRunner({ ...web, execFile: async () => { throw Error('secret-value'); } });
  await assert.rejects(fail.setOn(true), { message: 'launchctl-failed' });
  assert.deepEqual(readdirSync(agents), []);
  const runner = createLoginRunner(web);
  await runner.setOn(true);
  const path = plist();
  const before = readFileSync(path);
  await assert.rejects(fail.setOn(false), { message: 'launchctl-failed' });
  assert.deepEqual(readFileSync(path), before);
  assert.equal(runner.status().on, true);
  await runner.setOn(false);
});

fixture('a desktop Host disconnected during signature verification cannot activate', async ({ desktop, calls, agents }) => {
  const pending = Promise.withResolvers();
  const runner = createLoginRunner(desktop);
  const exec = desktop.execFile;
  const fixture = { ...desktop, async execFile(...args) {
    await exec(...args);
    if (args[0] === '/bin/ps') return { stdout: exe };
    return pending.promise;
  } };
  const waiting = createLoginRunner(fixture);
  const attempt = waiting.setOn(true);
  assert.equal(waiting.status().on, false);
  assert.equal(waiting.status().busy, true);
  fixture.connected = false;
  pending.resolve({});
  await assert.rejects(attempt, /unsupported-desktop/);
  assert.deepEqual(calls.map(([file]) => file), ['/bin/ps', '/usr/bin/codesign']);
  assert.ok(!existsSync(agents));
  assert.equal(runner.status().on, false);
});

fixture('disable rechecks ownership after launchctl returns', async ({ web, plist }) => {
  await createLoginRunner(web).setOn(true);
  const path = plist();
  const runner = createLoginRunner({ ...web, async execFile(file, args) {
    assert.equal(file, '/bin/launchctl');
    assert.equal(args[0], 'disable');
    writeFileSync(path, 'replaced during disable');
  } });
  await assert.rejects(runner.setOn(false), /unmanaged-plist/);
  assert.equal(readFileSync(path, 'utf8'), 'replaced during disable');
});
