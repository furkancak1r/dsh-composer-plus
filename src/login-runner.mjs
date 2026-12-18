// A per-user LaunchAgent for the next GUI login. Never bootstrap, kickstart or
// bootout: enabling must not launch a second Host, and disabling must not kill one.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { basename, dirname, isAbsolute, join } from 'node:path';

const digest = (value) => createHash('sha256').update(value).digest('hex');
// Pin the CLI entries inspected for profile parsing and signal handling. Review
// new releases before allowing them to become a persistent login command.
const entries = new Map([
  ['0.2.0-rc.2', '1a03dee18683483ff6a1b27b2a1e650230da6bcca9a0f55f7d81b3308c3f307f'],
  ['0.2.1-rc.2', '80112efe368efb1a39720c7ada0af00442e5131fb2744edaaff8a3e8bb499e6f'],
]);
function check(ok, reason = 'unsafe-path') {
  if (!ok) throw new Error(reason);
}
function canonical(path) {
  check(typeof path === 'string' && isAbsolute(path) && !/[\x00-\x1f\x7f]/.test(path));
  const real = realpathSync(path);
  check(!/[\x00-\x1f\x7f]/.test(real));
  return real;
}
function trusted(path, file = false, stat = lstatSync) {
  for (let p = path; ; p = dirname(p)) {
    const s = stat(p);
    const regular = file && p === path;
    check((regular ? s.isFile() : s.isDirectory()) && (s.uid === process.getuid() || s.uid === 0));
    // Root-owned sticky temp ancestors cannot replace a user's private directory.
    const sticky = p !== path && s.uid === 0 && (s.mode & 0o1000);
    const admin = (p === '/opt/homebrew/Cellar' || (p === '/Applications' && s.uid === 0))
      && s.gid === 80 && !(s.mode & 0o002);
    check(!(s.mode & 0o022) || sticky || admin);
    if (p === dirname(p)) return;
  }
}
function webCommand(argv, hashes) {
  const node = canonical(process.execPath);
  check(argv[0] === process.execPath && basename(node) === 'node' && !process.versions.electron, 'unsupported-runtime');
  trusted(node, true);
  const cli = canonical(argv[1]);
  check(cli.endsWith('/@deepseek-ai/dsh/lib/bin.js'), 'unsupported-cli');
  trusted(cli, true);
  check(lstatSync(cli).size <= 65536, 'unsupported-cli');
  const manifest = join(dirname(dirname(cli)), 'package.json');
  trusted(manifest, true);
  check(lstatSync(manifest).size <= 65536, 'unsupported-cli');
  let pkg;
  try { pkg = JSON.parse(readFileSync(manifest, 'utf8')); } catch { throw new Error('unsupported-cli'); }
  check(pkg.name === '@deepseek-ai/dsh' && pkg.bin?.dsh === 'lib/bin.js'
    && hashes.get(pkg.version) === digest(readFileSync(cli)), 'unsupported-cli');
  const args = argv.slice(2);
  if (args[0] === '--profile') args.shift();
  check(['web', '--profile=web'].includes(args.shift()), 'unsupported-profile');
  const out = [node, cli, '--profile', 'web', '--no-open', '--host', '127.0.0.1'];
  let port;
  while (args.length) {
    const flag = args.shift();
    if (flag === '--no-open') continue;
    if (flag === '--host' && args.shift() === '127.0.0.1') continue;
    check(flag === '--port' && !port, 'unsupported-options');
    port = args.shift();
    check(/^(0|[1-9]\d{0,4})$/.test(port) && Number(port) <= 65535, 'unsupported-options');
    out.push('--port', port);
  }
  return out;
}

const string = (s) => '<string>' + s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') + '</string>';
function plist(label, home, dsh, args) {
  // SuccessfulExit=false would also restart a deliberate Ctrl-C (exit 130).
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key>${string(label)}
<key>ProgramArguments</key><array>${args.map(string).join('')}</array>
<key>WorkingDirectory</key>${string(home)}
<key>EnvironmentVariables</key><dict><key>HOME</key>${string(home)}<key>DSH_HOME</key>${string(dsh)}</dict>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><dict><key>Crashed</key><true/></dict>
<key>ThrottleInterval</key><integer>60</integer>
</dict></plist>
`;
}

const app = '/Applications/DeepSeek Harness.app';
const executable = app + '/Contents/MacOS/DeepSeek Harness';
const runtime = app + '/Contents/Resources/app.asar/dsh';
const entry = runtime + '/node_modules/@deepseek-ai/dsh-desktop-host/lib/index.js';
const requirement = 'identifier "com.deepseek.dsh" and anchor apple generic and certificate leaf[subject.OU] = "NAN929V4UM"';
const execute = promisify(execFile);
const options = { timeout: 15000, killSignal: 'SIGKILL', maxBuffer: 65536, env: { PATH: '/usr/bin:/bin' } };

function checkDesktop(argv, dsh, test) {
  // The packaged main process spawns its Host with Electron in Node mode and
  // an IPC channel. Neither a desktop-looking profile nor an env flag suffices.
  const child = test ?? process;
  check(child.execPath === executable && argv[0] === executable && argv[1] === entry && argv[2] === runtime
    && child.connected === true && child.env?.ELECTRON_RUN_AS_NODE === '1'
    && child.execArgv?.includes('--expose-internals')
    && canonical(argv[3]) === join(dsh, 'profiles', 'desktop'), 'unsupported-desktop');
  trusted(executable, true, test?.stat);
}

async function verifyDesktop(run) {
  try {
    const { stdout } = await run('/bin/ps', ['-p', String(process.ppid), '-o', 'comm='], options);
    check(stdout.trim() === executable);
    await run('/usr/bin/codesign', ['--verify', '--strict', '-R=' + requirement, app], options);
  } catch { throw new Error('unverified-desktop'); }
}

// Only the exact private file generated for this installation is ours.
function readPrivate(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return null;
  const ours = (s) => s.isFile() && s.uid === process.getuid() && s.nlink === 1
    && (s.mode & 0o7777) === 0o600 && s.size <= 32768;
  check(ours(stat), 'unmanaged-plist');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const s = fstatSync(fd);
    check(ours(s) && s.ino === stat.ino && s.dev === stat.dev, 'unmanaged-plist');
    return readFileSync(fd, 'utf8');
  } finally { closeSync(fd); }
}

function publish(path, contents) {
  const tmp = path + '.' + randomUUID();
  const fd = openSync(tmp, 'wx', 0o600);
  try {
    writeFileSync(fd, contents);
    linkSync(tmp, path); // Atomic publication, never replaces an existing name.
  } finally { closeSync(fd); unlinkSync(tmp); }
}

function directories(root, parts, create) {
  let dir = root;
  for (const part of parts) {
    dir = join(dir, part);
    if (!lstatSync(dir, { throwIfNoEntry: false })) {
      if (!create) return;
      mkdirSync(dir, { mode: 0o700 });
    }
    trusted(dir);
    check(lstatSync(dir).uid === process.getuid());
  }
}

// A private receipt outside LaunchAgents lets an upgraded Host remove its
// previous exact plist without trusting a marker or parsing arbitrary XML.
function managed(path, receipt) {
  const contents = readPrivate(path);
  const proof = readPrivate(receipt);
  if (contents === null && proof === null) return null;
  check(contents !== null && digest(contents) === proof, 'unmanaged-plist');
  return contents;
}

/** Host API: createLoginRunner() takes no user input. The optional fixture
 * requires a disposable HOME and substitutes every external command. */
export function createLoginRunner(test) {
  const home = homedir();
  const dshHome = process.env.DSH_HOME || join(home, '.dsh');
  const argv = [...(test?.argv ?? process.argv)];
  const platform = test ? test.platform : process.platform;
  const desktop = (test ?? process).execPath === executable;
  const profile = desktop ? 'desktop' : 'web';
  const run = test ? test.execFile : execute;
  let pending;

  function inspect(enable) {
    check(platform === 'darwin', 'macos-only');
    const user = canonical(home);
    check(test ? typeof run === 'function' && user.startsWith(canonical(tmpdir()) + '/') && user !== userInfo().homedir
      : process.getuid() !== 0 && user === canonical(userInfo().homedir), 'unsafe-home');
    trusted(user);
    const dsh = canonical(dshHome);
    trusted(dsh);
    const label = 'ai.deepseek.dsh-composer-plus.' + profile + '.' + digest(dsh).slice(0, 24);
    const agents = ['Library', 'LaunchAgents'];
    const support = ['Library', 'Application Support', 'dsh-composer-plus'];
    const path = join(user, ...agents, label + '.plist');
    const receipt = join(user, ...support, label + '.sha256');
    const current = () => {
      directories(user, agents, false);
      directories(user, support, false);
      return managed(path, receipt);
    };
    const existing = current();
    if (desktop) checkDesktop(argv, dsh, test);
    // An upgrade can change the command. Never replace an installed plist:
    // first disable it using its receipt, independent of the new CLI version.
    let contents;
    if (!existing || enable) {
      const args = desktop ? [executable] : webCommand(argv, test?.hashes ?? entries);
      contents = plist(label, user, dsh, args);
      check(!existing || existing === contents, 'disable-before-upgrade');
    }
    return { path, receipt, contents, existing, target: 'gui/' + process.getuid() + '/' + label,
      user, dsh, agents, support, current };
  }
  async function control(action, target) {
    try { await run('/bin/launchctl', [action, target], options); }
    catch { throw new Error('launchctl-failed'); }
  }
  const result = (on) => ({ supported: true, profile, on });
  return {
    // No subprocess at startup. Desktop eligibility is provisional until the
    // explicit enable verifies the parent and the installed bundle signature.
    status() {
      if (pending) return pending;
      try { return result(!!inspect(false).existing); }
      catch (err) { return { supported: false, profile, on: false, reason: err.code ?? err.message }; }
    },
    async setOn(on) {
      check(typeof on === 'boolean', 'invalid-switch');
      check(!pending, 'login-runner-busy');
      const { path, receipt, contents, existing, target, user, dsh, agents, support, current } = inspect(on);
      if (on === !!existing) return result(on);
      pending = { ...result(!on), busy: true };
      try {
        if (on) {
          if (desktop) {
            await verifyDesktop(run);
            checkDesktop(argv, dsh, test);
          }
          directories(user, agents, true);
          directories(user, support, true);
          publish(receipt, digest(contents));
          try { publish(path, contents); }
          catch (error) { unlinkSync(receipt); throw error; }
          try { await control('enable', target); }
          catch (error) {
            if (current() === contents) { unlinkSync(path); unlinkSync(receipt); }
            throw error;
          }
          check(current() === contents, 'unmanaged-plist');
        } else {
          await control('disable', target);
          try {
            check(current() === existing, 'unmanaged-plist');
            unlinkSync(path);
            try { unlinkSync(receipt); }
            catch (error) { publish(path, existing); throw error; }
          } catch (error) {
            if (current() === existing) await control('enable', target);
            throw error;
          }
        }
        return result(on);
      } finally { pending = undefined; }
    },
  };
}
