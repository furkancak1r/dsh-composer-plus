// Secret input (Host half): the tool `request_secret` waits for the user's answer and returns only a file path; the value
// is in an owner-only file (folder 0700, file 0600) and never in the tool result; later tool results of the same chat get
// `[secret]` in place of the value (other chats keep theirs); the agent's file tools cannot open the secrets folder (the
// real path, rule 12: a symlink to the folder, `..` after a symlinked folder, the real path of a symlinked chat folder);
// one answer per request; a wrong chat or request is 404; files go at the turn end and at start (a FIFO with a value's
// name does not block); the switch is on by default and off removes the tool and the listener and ends waiting asks.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SECRETS_PATH, SECRET_ANSWER_PATH, SECRET_MAX, SECRET_TOOL, installSecrets, maskSecrets, parseSecretAsk } from '../index.js';

// parseSecretAsk
assert.deepEqual(parseSecretAsk({ label: ' GitHub token ', purpose: ' push the tag ' }), { label: 'GitHub token', purpose: 'push the tag' });
assert.deepEqual(parseSecretAsk({ label: 'x' }), { label: 'x', purpose: '' });
for (const bad of [{}, { label: '' }, { label: 'a\nb' }, { label: 'x'.repeat(81) }, { label: 'x', purpose: 'y'.repeat(301) }, { label: 'x', purpose: 'a\0' }]) assert.ok(parseSecretAsk(bad).error, JSON.stringify(bad));

// maskSecrets: exact text in text blocks, longest first; other blocks unchanged; undefined when nothing changed.
assert.deepEqual(maskSecrets([{ type: 'text', text: 'token=abc123 and abc123' }, { type: 'image', data: 'abc123' }], ['abc123']), [{ type: 'text', text: 'token=[secret] and [secret]' }, { type: 'image', data: 'abc123' }]);
assert.deepEqual(maskSecrets([{ type: 'text', text: 'x-abcdef-y' }], ['abc', 'abcdef']), [{ type: 'text', text: 'x-[secret]-y' }], 'longest first');
assert.equal(maskSecrets([{ type: 'text', text: 'nothing' }], ['abc']), undefined);
assert.equal(maskSecrets([{ type: 'text', text: 'abc' }], []), undefined);

const flush = () => new Promise((r) => setTimeout(r, 10));
const root = await realpath(await mkdtemp(join(tmpdir(), 'cp-secrets-')));
try {
  const home = join(root, 'home');
  const dir = join(home, 'storages', 'dsh-composer-plus');
  const folder = join(dir, 'secrets');
  // A leftover file and a FIFO with a value's name from an earlier run: the start sweep removes both without blocking.
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'a'.repeat(32)), 'old value');
  execFileSync('mkfifo', [join(folder, 'b'.repeat(32))]);
  await writeFile(join(folder, 'not-ours.txt'), 'kept');

  const routes = new Map(); const live = { tools: new Map(), on: new Map() }; const hooks = new Map(); const effects = [];
  let disposed = 0;
  const chats = { S: join(root, 'project'), T: join(root, 'other') };
  await mkdir(chats.S, { recursive: true }); await mkdir(chats.T, { recursive: true });
  const desktopHeaders = { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' };
  const ctx = {
    effect: (fn) => effects.push(fn()),
    connection: { browserPeer: 'me', admit: () => ({ peer: 'me' }), fetch: { register: (r) => routes.set(r.path, r) } },
    on: (name, fn) => { hooks.set(name, fn); },
    get: (name) => (name === 'workingDirectory' ? { get: (session) => chats[session.id] } : undefined),
    inject: (deps, setup) => {
      assert.deepEqual(deps, ['tools']);
      const offs = [];
      setup({ tools: { register: (t) => { live.tools.set(t.name, t); offs.push(() => live.tools.delete(t.name)); } },
        on: (name, fn) => { live.on.set(name, fn); offs.push(() => live.on.delete(name)); } });
      return { dispose: () => { disposed++; offs.forEach((f) => f()); } };
    },
  };
  const delegated = new Set(['D']); // the assistant's delegated chats
  const host = installSecrets(ctx, home, undefined, (session) => delegated.has(session.id),
    (agent) => (agent?.id === 'N' ? { name: 'quiet', secretScope: 'none' } : undefined));
  await host.ready;
  assert.deepEqual((await readdir(folder)).sort(), ['not-ours.txt'], 'start sweep: our leftovers go (also a FIFO), another name stays');
  const req = async (path, body, query = '', headers = path === SECRETS_PATH ? desktopHeaders : undefined) => {
    const init = body === undefined ? (headers ? { headers } : undefined) : { method: 'POST', ...(headers ? { headers } : {}), body: JSON.stringify(body) };
    const r = await routes.get(path).fetch(new Request(`http://localhost${path}${query}`, init));
    return { status: r.status, body: await r.json() };
  };
  assert.equal((await req(SECRETS_PATH, undefined, '', {})).status, 403, 'SECRETS_PATH requires desktop authentication');
  assert.equal((await req(SECRETS_PATH, { on: false }, '', { ...desktopHeaders, 'x-composer-plus-via': 'computer' })).status, 403, 'SECRETS_PATH refuses remote relay');
  assert.deepEqual((await req(SECRETS_PATH)).body, { on: true }, 'on by default');
  assert.ok(live.tools.has(SECRET_TOOL) && live.on.has('tools/post-execute'));
  const tool = live.tools.get(SECRET_TOOL);
  assert.match(tool.description, /never see the value/);
  assert.ok(JSON.stringify({ name: tool.name, description: tool.description, parameters: tool.parameters }).length < 1400, 'small schema');

  // The tool waits; GET lists the open ask (no value); a second ask of the same chat is an error.
  const abort = new AbortController();
  const agent = (id, header) => ({ id, session: { id, ...(header === undefined ? {} : { header }) } });
  // Only the root chat that the user looks at asks: a delegated chat and a subagent are refused before an ask opens.
  await assert.rejects(tool.execute({ label: 'Token' }, { agent: agent('D'), callId: 'd1', signal: abort.signal }), /^Error: request_secret is not available in a chat that Damon started or gave a task to\. Do not wait for the user\. Stop this step and report to Damon the exact secret that the step needs \(system, account, and how the step reads it\)\. Damon asks the user\.$/, 'a delegated chat');
  await assert.rejects(tool.execute({ label: 'Token' }, { agent: agent('K', { origin: 'subagent', parentSession: 'S', delegationDepth: 1 }), callId: 'k1', signal: abort.signal }), /^Error: request_secret is not available in a subagent\. Do not wait for the user\. Stop this step and report to your parent agent the exact secret that the step needs \(system, account, and how the step reads it\)\.$/, 'a subagent');
  await assert.rejects(tool.execute({ label: 'Token' }, { agent: agent('N'), callId: 'n1', signal: abort.signal }), /^Error: Agent profile @quiet does not allow secret input\./, 'a profile with secretScope none');
  assert.deepEqual([...host.asks.values()], [], 'no ask opened');
  const running = tool.execute({ label: 'Deploy token', purpose: 'deploy to staging' }, { agent: agent('S'), callId: 'call_1', signal: abort.signal });
  await flush();
  const open = (await req(SECRET_ANSWER_PATH, undefined, '?sessionId=S')).body;
  assert.equal(open.asks.length, 1);
  assert.deepEqual({ ...open.asks[0], askId: 'x' }, { askId: 'x', callId: 'call_1', label: 'Deploy token', purpose: 'deploy to staging' });
  assert.deepEqual((await req(SECRET_ANSWER_PATH, undefined, '?sessionId=T')).body.asks, [], 'another chat sees nothing');
  await assert.rejects(tool.execute({ label: 'Second' }, { agent: agent('S'), callId: 'call_2', signal: new AbortController().signal }), /one secret request at a time/);
  await assert.rejects(tool.execute({ label: '' }, { agent: agent('S'), signal: new AbortController().signal }), /label/);
  const askId = open.asks[0].askId;
  // Bad answers: 400; wrong chat: 404.
  for (const bad of [{ sessionId: 'S', askId }, { sessionId: 'S', askId, value: '' }, { sessionId: 'S', askId, value: 'x'.repeat(SECRET_MAX + 1) }, { sessionId: 'S', askId, value: 'a\0b' }, { sessionId: 'S', askId, value: 'v', extra: 1 }, { sessionId: 'S', askId, decline: false }]) {
    assert.equal((await req(SECRET_ANSWER_PATH, bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await req(SECRET_ANSWER_PATH, { sessionId: 'T', askId, value: 'v' })).status, 404, 'another chat cannot answer');
  assert.equal((await req(SECRET_ANSWER_PATH, { sessionId: 'S', askId: 'nope', value: 'v' })).status, 404);
  // Save: the tool returns the path, not the value; a second answer finds no request.
  const SECRET = 'ghp_Sup3rS3cretValue-42';
  const [first, second] = await Promise.all([req(SECRET_ANSWER_PATH, { sessionId: 'S', askId, value: SECRET }), req(SECRET_ANSWER_PATH, { sessionId: 'S', askId, value: 'other' })]);
  assert.deepEqual([first.status, second.status].sort(), [200, 404], 'one answer per request');
  const out = await running;
  assert.ok(!out.includes(SECRET), 'the tool result never has the value');
  const path = out.match(/ to (\/\S+) \(owner-only\)/)[1];
  assert.equal(await readFile(path, 'utf8'), SECRET);
  assert.equal((await stat(path)).mode & 0o777, 0o600, 'file 0600');
  assert.equal((await stat(folder)).mode & 0o777, 0o700, 'folder 0700');
  assert.ok((await lstat(folder)).isDirectory());

  // post-execute: a later result of the same chat gets [secret]; another chat's result stays; a `value` decision stays.
  const post = live.on.get('tools/post-execute');
  const r1 = await post({ agent: agent('S'), name: 'bash' }, { content: [{ type: 'text', text: `token is ${SECRET}\n` }] }, async () => ({ kind: 'accept' }));
  assert.deepEqual(r1.content, [{ type: 'text', text: 'token is [secret]\n' }]);
  const r2 = await post({ agent: agent('S'), name: 'bash' }, {}, async () => ({ kind: 'accept', content: [{ type: 'text', text: SECRET }] }));
  assert.deepEqual(r2.content, [{ type: 'text', text: '[secret]' }], 'a content that a later listener gave is masked too');
  const r3 = await post({ agent: agent('T'), name: 'bash' }, { content: [{ type: 'text', text: SECRET }] }, async () => ({ kind: 'accept' }));
  assert.equal(r3.content, undefined, 'another chat: unchanged');
  const block = { kind: 'block', feedback: [{ type: 'text', text: 'no' }] };
  assert.equal(await post({ agent: agent('S'), name: 'bash' }, { content: [] }, async () => block), block);
  // Phase 3A: subagents inherit root chat secret masking; structured decision.value, block feedback, and error messages are masked too.
  const subAgent = agent('K-sub', { origin: 'subagent', parentSession: 'S', delegationDepth: 1 });
  const rSub = await post({ agent: subAgent, name: 'bash' }, { content: [{ type: 'text', text: `leaked ${SECRET}` }] }, async () => ({ kind: 'accept' }));
  assert.deepEqual(rSub.content, [{ type: 'text', text: 'leaked [secret]' }], 'subagent output masks parent secret');
  const rVal = await post({ agent: agent('S'), name: 'bash' }, { content: [{ type: 'text', text: SECRET }] }, async () => ({ kind: 'accept', value: { token: SECRET, [SECRET]: 1, when: new Date(0), buf: Buffer.from(`x-${SECRET}`), nested: [`x-${SECRET}`] } }));
  assert.equal(rVal.content, undefined, 'decision.value is not clobbered by result.content');
  assert.equal(rVal.value.token, '[secret]');
  assert.equal(rVal.value['[secret]'], 1, 'object key masked');
  assert.ok(rVal.value.when instanceof Date, 'Date preserved');
  assert.equal(rVal.value.buf.toString('utf8'), 'x-[secret]', 'Buffer masked');
  const rBlock = await post({ agent: agent('S'), name: 'bash' }, { content: [] }, async () => ({ kind: 'block', feedback: [{ type: 'text', text: `err ${SECRET}` }], info: { reason: `bad ${SECRET}` } }));
  assert.deepEqual(rBlock.feedback, [{ type: 'text', text: 'err [secret]' }], 'block feedback masks secret');
  assert.equal(rBlock.info.reason, 'bad [secret]', 'block info.reason masks secret');
  const rErr = await post({ agent: agent('S'), name: 'bash' }, { isError: true, error: { message: `failed with ${SECRET}` } }, async () => ({ kind: 'accept' }));
  assert.equal(rErr.kind, 'block');
  assert.deepEqual(rErr.feedback, [{ type: 'text', text: 'failed with [secret]' }], 'error message masks secret');
  const rDualErr = await post({ agent: agent('S'), name: 'bash' }, { isError: true, content: [{ type: 'text', text: `out ${SECRET}` }], error: { message: `err ${SECRET}` } }, async () => ({ kind: 'accept' }));
  assert.equal(rDualErr.kind, 'block', 'dual content+error leak converts to scrubbed block');
  assert.deepEqual(rDualErr.feedback, [{ type: 'text', text: 'out [secret]' }]);

  // The gate: the agent's file tools cannot open the secrets folder, by any path to it.
  const pre = hooks.get('tools/pre-execute');
  const allow = async () => ({ kind: 'allow' });
  const gate = (name, args, id = 'S') => pre({ name, arguments: args, agent: agent(id) }, allow);
  assert.equal((await gate('read', { file_path: path })).kind, 'deny', 'absolute path');
  assert.equal((await gate('grep', { path: folder })).kind, 'deny', 'the folder');
  assert.equal((await gate('write', { file_path: join(folder, 'new') })).kind, 'deny', 'a new file');
  assert.equal((await gate('str_replace_editor', { command: 'view', path })).kind, 'deny');
  await symlink(folder, join(chats.S, 'vault'));
  assert.equal((await gate('read', { file_path: `vault/${path.split('/').at(-1)}` })).kind, 'deny', 'a symlink to the folder');
  await mkdir(join(dir, 'deep'), { recursive: true });
  await symlink(join(dir, 'deep'), join(chats.S, 'link'));
  assert.equal((await gate('read', { file_path: `link/../secrets/${path.split('/').at(-1)}` })).kind, 'deny', '.. after a symlinked folder');
  assert.equal((await gate('read', { file_path: 'README.md' })).kind, 'allow', 'other files are not touched');
  assert.equal((await gate('bash', { command: `cat ${path}` })).kind, 'allow', 'shell is not a file tool (the docs say so)');
  // dsh 0.2.3-alpha.3 turns apply_patch on by default: each path of its patch counts.
  const patch = (...lines) => ({ input: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') });
  assert.equal((await gate('apply_patch', patch('*** Add File: README.md', '+x', `*** Update File: ${path}`, '@@', '-a', '+b'))).kind, 'deny', 'apply_patch: the secret file');
  assert.equal((await gate('apply_patch', patch('*** Update File: README.md', `*** Move to: ${join(folder, 'copy')}`, '@@', '-a', '+b'))).kind, 'deny', 'apply_patch: Move to into the folder');
  assert.equal((await gate('apply_patch', patch('*** Add File: notes.md', '+x'))).kind, 'allow', 'apply_patch: other files');
  const denied = { kind: 'deny', reason: 'x' };
  assert.equal(await pre({ name: 'read', arguments: { file_path: path }, agent: agent('S') }, async () => denied), denied, 'an earlier deny stays');

  // The turn end of chat T keeps S's file; S's turn end removes it and the values.
  hooks.get('agent/status')({ agent: { id: 'T' }, status: 'idle' });
  await flush(); assert.equal(await readFile(path, 'utf8'), SECRET);
  hooks.get('agent/status')({ agent: { id: 'S' }, status: 'running' });
  await flush(); assert.equal(await readFile(path, 'utf8'), SECRET, 'still running');
  hooks.get('agent/status')({ agent: { id: 'S' }, status: 'idle' });
  await flush();
  await assert.rejects(readFile(path), /ENOENT/, 'deleted at the turn end');
  const after = await post({ agent: agent('S'), name: 'bash' }, { content: [{ type: 'text', text: SECRET }] }, async () => ({ kind: 'accept' }));
  assert.equal(after.content, undefined, 'values are forgotten with the files');

  // Decline and stop.
  const d = tool.execute({ label: 'Password' }, { agent: agent('S'), callId: 'c3', signal: new AbortController().signal });
  await flush();
  const dId = (await req(SECRET_ANSWER_PATH, undefined, '?sessionId=S')).body.asks[0].askId;
  assert.deepEqual((await req(SECRET_ANSWER_PATH, { sessionId: 'S', askId: dId, decline: true })).body, { declined: true });
  assert.match(await d, /did not give this secret/);
  const stop = new AbortController();
  const s = tool.execute({ label: 'Password' }, { agent: agent('S'), callId: 'c4', signal: stop.signal });
  await flush(); stop.abort();
  assert.match(await s, /stopped before the user answered/);
  assert.deepEqual((await req(SECRET_ANSWER_PATH, undefined, '?sessionId=S')).body.asks, []);

  // Off: the tool and the listener go; a waiting ask ends as declined. On again: both come back.
  const w = tool.execute({ label: 'Password' }, { agent: agent('S'), callId: 'c5', signal: new AbortController().signal });
  await flush();
  for (const bad of [{ on: 'yes' }, { on: true, x: 1 }, {}]) assert.equal((await req(SECRETS_PATH, bad)).status, 400);
  assert.deepEqual((await req(SECRETS_PATH, { on: false })).body, { on: false });
  assert.match(await w, /did not give this secret/);
  assert.equal(live.tools.size + live.on.size, 0, 'off: nothing registered'); assert.ok(disposed >= 1);
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'secrets.json'), 'utf8')), { on: false });
  await req(SECRETS_PATH, { on: true });
  assert.ok(live.tools.has(SECRET_TOOL));

  // A folder that is a symlink (someone swapped it in) is refused: no value goes through the link.
  await rm(folder, { recursive: true, force: true });
  await mkdir(join(root, 'elsewhere'));
  await symlink(join(root, 'elsewhere'), folder);
  const x = tool.execute({ label: 'Password' }, { agent: agent('S'), callId: 'c6', signal: new AbortController().signal });
  await flush();
  const xId = (await req(SECRET_ANSWER_PATH, undefined, '?sessionId=S')).body.asks[0].askId;
  const refused = await req(SECRET_ANSWER_PATH, { sessionId: 'S', askId: xId, value: 'v' });
  assert.equal(refused.status, 500);
  assert.deepEqual(await readdir(join(root, 'elsewhere')), [], 'nothing written through the link');
  assert.equal((await req(SECRET_ANSWER_PATH, undefined, '?sessionId=S')).body.asks.length, 1, 'the ask stays open after a failed save');
  await req(SECRET_ANSWER_PATH, { sessionId: 'S', askId: xId, decline: true }); await x;
  // Sweep must not follow a swapped-in symlink: a 32-hex file in the target folder stays.
  const outsideFile = join(root, 'elsewhere', 'f'.repeat(32));
  await writeFile(outsideFile, 'keep me');

  // Unload: the fiber goes and the sweep leaves the linked target alone.
  const before = disposed; effects.forEach((f) => typeof f === 'function' && f()); assert.ok(disposed > before, 'unload disposes');
  await flush();
  assert.equal(await readFile(outsideFile, 'utf8'), 'keep me', 'the unload sweep does not delete through a symlinked folder');

  // A symlinked home/storage path: the gate still resolves the real folder and denies the secret file.
  const home2Real = join(root, 'home2-real'); const home2Link = join(root, 'home2-link');
  await mkdir(join(home2Real, 'storages', 'dsh-composer-plus'), { recursive: true });
  await symlink(home2Real, home2Link);
  const routes2 = new Map(); const hooks2 = new Map(); const live2 = { tools: new Map(), on: new Map() }; const effects2 = [];
  const ctx2 = {
    effect: (fn) => effects2.push(fn()),
    connection: { fetch: { register: (r) => routes2.set(r.path, r) } },
    on: (name, fn) => { hooks2.set(name, fn); },
    get: (name) => (name === 'workingDirectory' ? { get: (session) => chats[session.id] } : undefined),
    inject: (_deps, setup) => { const offs = []; setup({ tools: { register: (t) => { live2.tools.set(t.name, t); offs.push(() => live2.tools.delete(t.name)); } },
      on: (name, fn) => { live2.on.set(name, fn); offs.push(() => live2.on.delete(name)); } }); return { dispose: () => offs.forEach((f) => f()) }; },
  };
  const host2 = installSecrets(ctx2, home2Link);
  await host2.ready;
  const tool2 = live2.tools.get(SECRET_TOOL);
  const running2 = tool2.execute({ label: 'Linked home token' }, { agent: agent('S'), callId: 'h1', signal: new AbortController().signal });
  await flush();
  const ask2 = (await routes2.get(SECRET_ANSWER_PATH).fetch(new Request('http://h' + SECRET_ANSWER_PATH + '?sessionId=S')).then((r) => r.json())).asks[0].askId;
  const saved2 = await routes2.get(SECRET_ANSWER_PATH).fetch(new Request('http://h' + SECRET_ANSWER_PATH, { method: 'POST', body: JSON.stringify({ sessionId: 'S', askId: ask2, value: 'linked-secret' }) }));
  assert.equal(saved2.status, 200);
  const out2 = await running2;
  const path2 = out2.match(/ to (\/\S+) \(owner-only\)/)[1];
  const pre2 = hooks2.get('tools/pre-execute');
  const gate2 = (name, args) => pre2({ name, arguments: args, agent: agent('S') }, async () => ({ kind: 'allow' }));
  assert.equal((await gate2('read', { file_path: path2 })).kind, 'deny', 'alias path through the symlinked home is denied');
  assert.equal((await gate2('read', { file_path: await realpath(path2) })).kind, 'deny', 'real path of the secret is denied');
  assert.equal((await gate2('read', { file_path: 'README.md' })).kind, 'allow', 'other files still pass');
  for (const f of effects2) if (typeof f === 'function') f();
} finally { await rm(root, { recursive: true, force: true }); }
console.log('secret input checks passed');
