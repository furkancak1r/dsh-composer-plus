// `npm test` (or `node scripts/test.mjs <script>`): runs every step of package.json `test:all` (default) or the named
// script with a new, empty DSH_HOME and HOME per step, so no test can read or change the user's dsh home, ~/Assistant
// or ~/Desktop/dsh-backups. dsh exports DSH_HOME=~/.dsh to its shells: a test that did not set its own DSH_HOME
// changed the real memory setting. Steps run with limited concurrency (CP_TEST_JOBS, default 4): each step gets its
// own HOME/USERPROFILE/DSH_HOME/TMPDIR/TEMP/TMP under one temp root, results are printed as steps finish, and any
// failure makes the exit code 1. On Windows os.homedir() reads USERPROFILE and os.tmpdir() reads TEMP (then TMP);
// the POSIX variables stay set too. git keeps the global config of the real HOME: CI writes the commit name there,
// and no test changes it. The folder is removed at the end.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const scriptName = process.argv[2] ?? 'test:all';
const all = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).scripts[scriptName];
if (typeof all !== 'string') throw new Error(`Unknown package script: ${scriptName}`);
const steps = all.split(' && ').map((s) => s.trim()).filter(Boolean);
const jobs = Math.max(1, Math.min(16, Number.parseInt(process.env.CP_TEST_JOBS ?? '', 10) || 4));
const root = mkdtempSync(join(tmpdir(), 'cp-npm-test-'));
const gitConfig = process.env.GIT_CONFIG_GLOBAL ?? join(homedir(), '.gitconfig');
const gitEnv = existsSync(gitConfig) ? { GIT_CONFIG_GLOBAL: gitConfig } : {};

const runStep = (step, index) => new Promise((resolve) => {
  const dir = join(root, String(index));
  const home = join(dir, 'home');
  const tmp = join(dir, 'tmp');
  mkdirSync(home, { recursive: true });
  mkdirSync(tmp, { recursive: true });
  const env = { ...process.env, ...gitEnv, DSH_HOME: join(dir, 'dsh'), HOME: home, USERPROFILE: home, TMPDIR: tmp, TEMP: tmp, TMP: tmp, CP_TEST_RUNNER: scriptName };
  const [cmd, ...args] = step.split(/\s+/);
  const child = spawn(cmd, args, { cwd: repo, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  const cap = (d) => { if (out.length < 1024 * 1024) out += d; };
  child.stdout.on('data', cap);
  child.stderr.on('data', cap);
  const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* already gone */ } }, 600000);
  child.on('error', (error) => { clearTimeout(timer); resolve({ step, code: 1, out: `${out}\nspawn error: ${error.message}` }); });
  child.on('close', (code) => { clearTimeout(timer); resolve({ step, code: code ?? 1, out }); });
});

let next = 0;
let failed = 0;
const started = Date.now();
try {
  const workers = Array.from({ length: Math.min(jobs, steps.length) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= steps.length) return;
      const { step, code, out } = await runStep(steps[index], index);
      if (code !== 0) failed += 1;
      const trimmed = out.replace(/\s+$/, '');
      if (trimmed !== '') process.stdout.write(`--- ${step} (exit ${code})\n${trimmed}\n`);
      else process.stdout.write(`--- ${step} (exit ${code})\n`);
    }
  });
  await Promise.all(workers);
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(`${scriptName}: ${steps.length - failed}/${steps.length} passed in ${Math.round((Date.now() - started) / 1000)}s (${jobs} jobs)`);
process.exit(failed === 0 ? 0 : 1);
