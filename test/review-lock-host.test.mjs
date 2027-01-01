// Review lock through the real Host (apply) with a fake dsh and real git: the state of Test gate (off, skipped, on), the
// reader of the merge command and the list of the working trees come from index.js. test/review-lock.test.mjs has the rules.
import assert from 'node:assert/strict';
import './temp-home.mjs'; // before index.js: apply() must not get the real DSH_HOME
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as host from '../index.js';

const root = realpathSync(mkdtempSync(join(tmpdir(), 'cp-review-lock-host-')));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const who = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (cwd, ...a) => execFileSync('git', ['-c', 'maintenance.auto=false', ...a], { cwd, encoding: 'utf8', env: { ...process.env, ...who } });
const repo = join(root, 'repo'); const tree = join(root, 'tree'); mkdirSync(repo);
const save = (cwd, file, text) => { writeFileSync(join(cwd, file), text); git(cwd, 'add', '--', file); git(cwd, 'commit', '-qm', file); };
git(repo, 'init', '-q', '-b', 'main'); save(repo, 'file.txt', 'one\n');
git(repo, 'worktree', 'add', '-q', '-b', 'feat/x', tree); save(tree, 'file.txt', 'two\n');
writeFileSync(join(tree, 'open.txt'), 'the reviewer reads this\n');

const store = join(process.env.DSH_HOME, 'storages', 'dsh-composer-plus'); mkdirSync(store, { recursive: true });
const settings = (name, value) => writeFileSync(join(store, name), JSON.stringify(value));
settings('review-lock.json', { on: true });

const subprocess = {
  resolveExecutable: async (name) => execFileSync('sh', ['-c', 'command -v "$0"', name], { encoding: 'utf8' }).trim(),
  spawn({ argv, cwd, env, stdio, signal }) {
    const child = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...env } });
    signal?.addEventListener('abort', () => child.kill('SIGKILL'), { once: true });
    let out = ''; let err = '';
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => {}); child.stdin.end(stdio?.stdin?.data ?? '');
    return { done: new Promise((resolve) => child.on('close', (code) => resolve({ exitCode: code, signal: null }))),
      collected: { stdout: { readFrom: () => ({ text: out, lossy: false }) }, stderr: { readFrom: () => ({ text: err }) } } };
  },
};
const handlers = new Map(); const agents = new Map(); const disposers = [];
const agent = (id, header, events = []) => {
  agents.set(id, { id, status: 'running', session: { id, header, inheritedEventCount: 0, snapshotEvents: () => events }, ctx: { tools: { register: () => () => {}, restrict: () => () => {} } } });
  return agents.get(id);
};
const task = { seq: 0, type: 'user/message', time: Date.now(), data: { source: { kind: 'user', rpcId: randomUUID() }, content: [{ type: 'text', text: host.MERGE_MAIN_LINES.after_review }] } };
const chat = agent('s-chat', { cwd: repo, origin: 'user' }, [task]);
const sub = { tools: { register: () => () => {} }, systemPrompt: { section: () => {} }, skills: { registerProvider: () => {} }, on: () => {}, effect: () => {} };
host.apply({ on: (name, f, options) => { const list = handlers.get(name) ?? []; handlers.set(name, options?.prepend ? [f, ...list] : [...list, f]); }, subprocess,
  sessionQuery: { observeSession: async (id) => ({ header: agents.get(id).session.header, events: agents.get(id).session.snapshotEvents(), inheritedEventCount: 0, [Symbol.dispose]() {} }) },
  sessionController: { prompt: async () => {}, create: async () => ({ sessionId: 's-new' }) },
  get: (name) => (name === 'agents' ? { get: (id) => agents.get(id), list: () => [...agents.values()] } : name === 'workspaceRegistry' ? { list: () => [], archivedSessionIds: [] } : undefined),
  connection: { fetch: { register: () => {} } },
  effect: (f) => { disposers.push(f()); },
  inject: (deps, setup) => { if (deps.every((d) => d in sub)) setup(sub); return { dispose() {} }; } });
const emit = (name, ...args) => { for (const f of handlers.get(name) ?? []) f(...args); };
/** One bash call through dsh's tools/pre-execute chain of every Host gate; the end of the chain allows. */
const bash = (command) => {
  const chain = handlers.get('tools/pre-execute'); const exec = { name: 'bash', callId: randomUUID(), agent: chat, arguments: { command } };
  const run = (i) => (i >= chain.length ? Promise.resolve({ kind: 'allow' }) : Promise.resolve(chain[i](exec, () => run(i + 1))));
  return run(0);
};
const merge = "perl -e 'alarm 300; exec @ARGV' git merge feat/x"; // only the reader of index.js sees through perl
const denied = async (reason, message) => { const r = await bash(merge); assert.equal(r.kind, 'deny', message); assert.match(r.reason, reason, message); };

try {
  await denied(/No reviewer subagent run is recorded/, 'no review');
  agent('s-reviewer', { cwd: repo, origin: 'subagent', parentSession: 's-chat', preset: 'reviewer' });
  const run = { runId: 'run-1', id: 's-reviewer', parentSessionId: 's-chat', local: true, provider: 'in-process' };
  emit('subagent/start', run);
  emit('subagent/end', { ...run, stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: '[P2] file.txt:1 - `two` - A finding.' }] });
  await denied(/P0\/P1\/P2 findings.*no commit in this command changes a file/, 'no correction');
  const results = join(store, 'review-lock-results');
  const saved = readdirSync(results).map((name) => JSON.parse(readFileSync(join(results, name), 'utf8')));
  assert.deepEqual(saved.map((chat) => [chat.id, chat.results.map((r) => r.status)]), [['s-chat', ['blocking-findings']]], 'the Host saves the result next to its settings');
  // The open file is in another working tree than the folder of the reviewer: the Host lists each working tree.
  git(tree, 'add', 'open.txt'); git(tree, 'commit', '-qm', 'open file');
  await denied(/no commit in this command changes a file/, 'a commit of a file that the reviewer read');
  save(tree, 'file.txt', 'corrected\n');
  await denied(/no local test command or GitHub Actions workflow/, 'no tests or CI on final files after P0/P1/P2 finding');
  save(tree, 'package.json', JSON.stringify({ scripts: { test: 'test "$(cat file.txt)" = corrected' } }));
  const answer = await bash(merge);
  assert.equal(answer.kind, 'allow', `corrected, and the mandatory built-in test gate passed: ${answer.reason}`);
  save(tree, 'package.json', JSON.stringify({ scripts: { test: 'exit 3' } }));
  await denied(/failed \(exit code 3/, 'the lock is open, and Test gate still stops a failed test');
  console.log('review lock host checks passed');
} finally {
  for (const dispose of disposers) if (typeof dispose === 'function') await dispose();
}
process.exit(0); // the Host keeps timers, as in the other apply() tests
