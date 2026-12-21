// Microbenchmark of the Agent profiles + Action audit tool gate (U22/U23): the two `tools/pre-execute`
// listeners are always registered; this measures the async chain when both switches are off, with a bound
// profile, with audit recording allowed tool calls, and with both on. Temporary DSH_HOME only; no network.
// Usage: node scripts/bench-agent-layer.mjs [--iterations 2000]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { installAgentProfiles, AGENT_PROFILES_PATH } from '../src/agent-profiles.mjs';
import { installAuditPolicy, AUDIT_PATH } from '../src/audit-policy.mjs';

const args = process.argv.slice(2);
let iterations = 2000;
for (let i = 0; i < args.length; i += 2) {
  if (args[i] !== '--iterations' || !/^[1-9]\d*$/.test(args[i + 1] ?? '')) throw Error('Usage: node scripts/bench-agent-layer.mjs [--iterations N]');
  iterations = Number(args[i + 1]);
}
const warmup = Math.min(300, iterations);
const root = mkdtempSync(join(tmpdir(), 'cp-bench-agent-'));
const peer = { id: 'desktop-peer' };
const stat = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
  return { median, p95 };
};
const fmt = (ms) => `${(ms * 1000).toFixed(2)} µs`;

async function scenario(name, { profilesOn, auditOn }) {
  const home = join(root, name);
  const hooks = new Map();
  const routes = new Map();
  const services = {};
  const ctx = {
    on(event, fn, opts) { if (!hooks.has(event)) hooks.set(event, []); const list = hooks.get(event); if (opts === true || opts?.prepend) list.unshift(fn); else list.push(fn); },
    effect() { return () => {}; },
    get(key) { return services[key]; },
    connection: { browserPeer: peer, admit: () => ({ peer }), fetch: { register(r) { routes.set(r.path, r); } } },
    logger: { warn() {} },
  };
  let auditSink;
  const profiles = installAgentProfiles(ctx, home, { audit: (event) => { if (auditSink && event.type !== 'profile.tool') auditSink.record({ type: 'profile', tool: 'profile:' + event.type, decision: 'allow', approver: 'profile', profile: event.profile ?? '', reason: event.type }); } });
  auditSink = installAuditPolicy(ctx, home, { profileOf: (agent) => profiles.profileOf(agent) });
  const call = async (path, body) => {
    const res = await routes.get(path).fetch(new Request('http://localhost' + path, {
      method: 'POST', headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }, body: JSON.stringify(body),
    }));
    if (!res.ok) throw Error(`${path} HTTP ${res.status}`);
  };
  if (profilesOn) {
    await call(AGENT_PROFILES_PATH, { on: true });
    await call(AGENT_PROFILES_PATH, { action: 'save', profile: { name: 'bench', displayName: 'Bench', avatar: '', instructions: 'Answer briefly.', tools: ['read', 'grep'], memoryScope: 'none', approvalPolicy: 'default', defaultProjectId: null, watchers: [], secretScope: 'session', schedule: null } });
    profiles.bind('chat-1', profiles.view().profiles[0]);
  }
  if (auditOn) await call(AUDIT_PATH, { on: true });
  const fns = hooks.get('tools/pre-execute') ?? [];
  const exec = { name: 'read', arguments: { file_path: 'README.md', offset: 1 }, callId: 'call-1', agent: { id: 'chat-1', session: { id: 'chat-1', header: { id: 'chat-1', cwd: join(home, 'project') } } } };
  const chain = async () => {
    const run = (i) => (i < fns.length ? fns[i](exec, async () => run(i + 1)) : { kind: 'allow' });
    return run(0);
  };
  for (let i = 0; i < warmup; i++) await chain();
  const samples = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    const decision = await chain();
    samples.push(performance.now() - start);
    if (decision?.kind !== 'allow') throw Error(`unexpected decision ${JSON.stringify(decision)}`);
  }
  const { median, p95 } = stat(samples);
  const status = auditSink.status();
  console.log(`${name.padEnd(12)} ${fmt(median)} median  ${fmt(p95)} p95  (${iterations} calls, audit ${status.on ? `on, ${status.archives} archive(s)` : 'off'})`);
}

try {
  let commit = 'unknown';
  try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* not a repo */ }
  console.log(`agent-layer benchmark: node ${process.version}, ${process.platform}/${process.arch}, base ${commit}, warmup ${warmup}`);
  await scenario('off', { profilesOn: false, auditOn: false });
  await scenario('profiles', { profilesOn: true, auditOn: false });
  await scenario('audit', { profilesOn: false, auditOn: true });
  await scenario('both', { profilesOn: true, auditOn: true });
  console.log('note: microbenchmark of the in-process tool gate only; no model, browser or disk-read latency is included.');
} finally { rmSync(root, { recursive: true, force: true }); }
