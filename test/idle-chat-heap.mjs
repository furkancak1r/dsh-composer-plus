// How much JS heap an idle open chat holds, and what is left after its release. A measurement for local runs: it takes
// minutes, so it is not in CI and not in `npm test`. No browser: test/idle-chat-heap-probe.mjs runs in the test dsh and opens the chats
// with the call that Composer Plus uses. A fake model, a throwaway home, invented chats. Never the real ~/.dsh.
// node test/idle-chat-heap.mjs --dsh /path/to/dsh/lib/bin.js --work <folder>
//   [--node <binary>]    runs dsh with it. The DeepSeek Harness app (its Electron as Node) uses 4 bytes for a pointer and
//                        plain Node uses 8, so only the app binary gives the heap of the desktop app.
//   [--counts 5,15]      open chats   [--turns 15,75] two lengths: the turns of a chat (28 events for each turn)
//   [--big-lines 500]    one more case: the shortest length with tool results of this many lines (500 lines: about 35 kB; dsh keeps
//                        a result in the chat up to 12,500 tokens). 0 leaves the case out.
//   [--more-turns 30]    one more state: each chat runs this many turns more. It shows if the heap grows with each turn.
//   [--own-folders]      each chat has a project folder of its own, as a chat with its own worktree has.
//   [--retainers]        no table: it tells which released chats stay in the heap, and what holds them (two heap snapshots of the
//                        test dsh, in its throwaway home). Uses the largest count and the shortest length.
// It prints one table and one `RESULT {...}` line. It fails when a chat is not open, not idle or not released as planned, when
// a test dsh used more than 1,500 MB, or when a control of --retainers still has a holder. It stops the test dsh and deletes
// its home in each case, also after Ctrl-C, SIGTERM, SIGHUP and SIGALRM. test/idle-chat-heap.test.mjs checks it with a fake dsh.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { zstdCompressSync } from 'node:zlib';
import { holdersOf, readSnapshot } from './idle-chat-heap-retainers.mjs';

const { values: options } = parseArgs({ options: { dsh: { type: 'string' }, work: { type: 'string' }, node: { type: 'string' },
  counts: { type: 'string', default: '5,15' }, turns: { type: 'string', default: '15,75' }, 'big-lines': { type: 'string', default: '500' },
  'more-turns': { type: 'string', default: '0' }, 'own-folders': { type: 'boolean', default: false }, retainers: { type: 'boolean', default: false } } });
if (!options.dsh || !options.work) throw Error('Set --dsh <dsh/lib/bin.js> and --work <folder>');
const work = realpathSync(options.work);
for (const home of [process.env.DSH_HOME, join(homedir(), '.dsh')]) {
  if (home && existsSync(home) && `${work}${sep}`.startsWith(`${realpathSync(home)}${sep}`)) throw Error('--work is in the real dsh home');
}
for (let folder = work; ; folder = dirname(folder)) {
  // dsh takes the folder with .git as the project folder, so all chats would share one.
  if (existsSync(join(folder, '.git'))) throw Error(`--work is in the git repository ${folder}`);
  if (dirname(folder) === folder) break;
}
const numbers = (text) => text.split(',').map(Number).sort((a, b) => a - b);
const counts = numbers(options.counts); const lengths = numbers(options.turns);
if (!options.retainers && (lengths.length !== 2 || lengths[0] === lengths[1])) throw Error('Set two different lengths with --turns');
const LINES = 40; const bigLines = Number(options['big-lines']); const moreTurns = Number(options['more-turns']);
const repo = fileURLToPath(new URL('..', import.meta.url));
const MAX_RSS_MB = 1500;
const HOST_TIMEOUT_MS = 10 * 60000;
const MB = 1024 * 1024;

// --- A signal ends Node without `finally`, so the test dsh and its home need this.
const current = {};
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGALRM']) process.once(signal, () => {
  current.child?.kill('SIGKILL');
  if (current.home) rmSync(current.home, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  process.exit(1);
});

// --- Invented text. measure() starts the numbers again, so each test dsh reads the same chats.
let seed = 1;
const random = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const SYLLABLES = 'ba de ki lo mu ra se ti vo zu an er in on ul par ten mil cor das'.split(' ');
// 4,000 words: V8 shares one copy of a short string, so the words must repeat as the words of a real chat do.
const WORDS = Array.from({ length: 4000 }, () => Array.from({ length: 1 + random(3) }, () => SYLLABLES[random(SYLLABLES.length)]).join(''));
const words = (n) => Array.from({ length: n }, () => ` ${WORDS[random(WORDS.length)]}`);

/** One model answer as dsh keeps it: each streamed piece, the complete block, and the message (AssistantStreamAccumulator). */
function answer(time, blocks, usage) {
  const stream = []; const content = [];
  blocks.forEach(({ type, pieces, id, name }, index) => {
    const text = pieces.join('');
    const block = type === 'tool-call' ? { type, id, name, arguments: text } : { type, text };
    const dt = pieces.slice(1).map(() => random(40));
    stream.push({ type: 'chunk', time, chunk: { type: 'block-start', index, blockType: type } },
      type === 'tool-call' ? { type: 'tool-call-chunks', time0: time, index, dt, id, name, args: pieces }
        : { type: type === 'text' ? 'text-chunks' : 'reasoning-chunks', time0: time, index, dt, texts: pieces },
      { type: 'chunk', time, chunk: { type: 'block-end', index, block } });
    content.push(block);
  });
  const kind = blocks.at(-1).type === 'tool-call' ? 'tool-calls' : 'stop';
  stream.push({ type: 'chunk', time, chunk: { type: 'usage', usage } }, { type: 'chunk', time, chunk: { type: 'finish', reason: { kind } } });
  return { message: { role: 'assistant', content, source: { kind: 'model', provider: 'demo', model: 'demo' }, id: randomUUID() }, usage, stream };
}

/** An invented chat of `turns` turns, each with four tool steps and one text step, in the event shapes of dsh. */
function chatLog(id, cwd, turns, resultLines) {
  const t0 = Date.now() - 86400000 - turns * 60000; let seq = 0;
  const lines = [];
  const add = (type, data, extra) => { lines.push(JSON.stringify({ type, seq: seq++, time: t0 + seq * 1000, data, ...extra })); return seq - 1; };
  const append = { surfaceOp: 'append' };
  add('session/title', { title: `Demo ${id.slice(-4)}`, messageSeqs: [], source: { kind: 'user' } });
  for (let turn = 1; turn <= turns; turn++) {
    const ask = { content: [{ type: 'text', text: words(40).join('') }], source: { kind: 'user', rpcId: randomUUID() }, role: 'user', id: randomUUID() };
    add('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [ask] });
    add('turn/start', { turn });
    add('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [] });
    for (let step = 1; step <= 5; step++) {
      add('step/start', { turn, step });
      if (step === 1) {
        if (turn === 1) {
          const tools = Array.from({ length: 40 }, (_, i) => ({ name: `demo_tool_${i}`, description: words(80).join(''), parameters: { type: 'object', properties: { path: { type: 'string', description: words(12).join('') } }, required: ['path'] } }));
          add('system/message', { turn, step, message: { role: 'system', content: [{ type: 'text', text: words(3000).join('') }], source: { kind: 'system-prompt' }, id: randomUUID() } }, append);
          add('user/message', ask, append);
          add('request/header', { header: { config: { provider: 'demo', model: 'demo' }, tools }, reason: 'initial' });
        } else add('user/message', ask, append);
      }
      const usage = { inputTokens: 1000 * turn, outputTokens: 200, totalTokens: 1000 * turn + 200 };
      const thought = { type: 'reasoning', pieces: words(120) };
      const time = t0 + seq * 1000;
      if (step === 5) add('assistant/message', { turn, step, ...answer(time, [thought, { type: 'text', pieces: [...words(120), ' ş', ' ı'] }], usage) }, append);
      else {
        const callId = `call_${turn}_${step}`; const args = ['{"path":"', ...words(30), '"}'];
        add('assistant/message', { turn, step, ...answer(time, [thought, { type: 'tool-call', pieces: args, id: callId, name: 'demo_tool_1' }], usage) }, append);
        const call = add('tool/call', { turn, step, callId, name: 'demo_tool_1', arguments: args.join('') });
        // One letter outside Latin-1 doubles the size of a string in the heap: one of four results has such a letter.
        const text = Array.from({ length: resultLines }, (_, line) => `${line + 1}:${words(12).join('')}`).join('\n') + (step === 4 ? ' →' : '');
        add('tool/result', { turn, step, message: { role: 'tool', source: { kind: 'tool', callId }, toolCallId: callId, content: [{ type: 'text', text }], isError: false, id: randomUUID() } }, { sourceEventSeqs: [call], ...append });
      }
      add('step/end', { turn, step });
    }
    add('turn/end', { turn, reason: { kind: 'completed' } });
  }
  const header = JSON.stringify({ type: 'session', version: 4, id, createdAt: t0, cwd, isSeeded: false, delegationDepth: 0, agentPreset: 'standard' });
  const body = `${lines.join('\n')}\n`;
  return { events: seq, jsonMB: Buffer.byteLength(body) / MB, file: Buffer.concat([zstdCompressSync(`${header}\n`), zstdCompressSync(body)]) };
}

// --- The fake model answers each request with one short line.
const model = createServer((request, response) => {
  request.resume().once('end', () => {
    if (!request.url.includes('chat/completions')) { response.writeHead(200, { 'content-type': 'application/json' }); response.end('{"data":[{"id":"demo"}]}'); return; }
    const chunk = (delta, finish = null) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish }], ...(finish ? { usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } } : {}) })}\n\n`;
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    response.end(`${chunk({ role: 'assistant', content: 'The demo build is green.' })}${chunk({}, 'stop')}data: [DONE]\n\n`);
  });
}).listen(0, '127.0.0.1');
await once(model, 'listening');

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1'); await once(server, 'listening');
  const { port } = server.address(); server.close(); await once(server, 'close');
  return port;
}

/** Starts one test dsh with its own home and returns the states that the probe printed. */
async function measure({ plugin, turns, resultLines = LINES, noInitiator = false }) {
  const home = current.home = mkdtempSync(join(work, 'home-'));
  const dshHome = join(home, '.dsh'); const profile = join(dshHome, 'profiles/web'); const project = join(home, 'demo');
  let child; let timer; seed = 2;
  try {
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    await mkdir(project);
    if (plugin) await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    const written = { events: 0, jsonMB: 0 };
    const addChat = async (length, cwd = project) => {
      const id = `session-${randomUUID()}`; const log = chatLog(id, cwd, length, resultLines);
      const folder = join(dshHome, 'sessions', `-${cwd.replace(/[^A-Za-z0-9_]/g, '-')}--`, id);
      await mkdir(folder, { recursive: true }); await writeFile(join(folder, 'session.v4.jsonl.zstd'), log.file);
      return { id, ...log };
    };
    const warm = (await addChat(2)).id;
    const tiny = []; for (let i = 0; i < 6; i++) tiny.push((await addChat(1)).id); // one more than the cache of dsh holds
    const chats = [];
    for (let i = 0; i < counts.at(-1); i++) {
      const cwd = options['own-folders'] || (options.retainers && i >= counts.at(-1) - 2) ? join(home, `demo-${i}`) : project;
      await mkdir(cwd, { recursive: true });
      const chat = await addChat(turns, cwd); chats.push(chat.id); written.events = chat.events; written.jsonMB += chat.jsonMB / counts.at(-1);
    }
    const bundles = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', ...(plugin ? ['dsh-composer-plus'] : [])];
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'idle-chat-heap', private: true, dsh: { profile: { bundles } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    await writeFile(join(profile, 'cordis.patch.yml'), `- insert:
    - id: test-idle-chat-heap-probe
      name: ${JSON.stringify(join(repo, 'test/idle-chat-heap-probe.mjs'))}
      config: ${JSON.stringify({ warm, tiny, chats, counts, noInitiator, moreTurns, ...(options.retainers ? { snapshots: home } : {}) })}
- id: llm-pi-ai
  config:
    providers:
      demo:
        displayName: Demo
        api: openai-completions
        baseURL: http://127.0.0.1:${model.address().port}/v1
        apiKeyEnv: DEMO_KEY
        retryPolicy: { mode: normal, maxRetries: 0 }
        models:
          - { id: demo, name: Demo model, contextWindow: 10000000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
    const workspace = randomUUID(); const now = new Date().toISOString();
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [workspace], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspace },
      tables: { workspaces: { [workspace]: { path: project, title: 'demo', sessionIds: [warm, ...tiny, ...chats], createdAt: now, updatedAt: now } } } }));

    // Only these variables: the shell of dsh exports DSH_HOME and other values of the real dsh.
    child = current.child = spawn(options.node ?? process.execPath, ['--expose-gc', '--expose-internals', '--max-old-space-size=1300', options.dsh, '--profile', 'web', '--port', String(await freePort()), '--no-open'], { cwd: project,
      env: { PATH: process.env.PATH, HOME: home, DSH_HOME: dshHome, TMPDIR: home, DEMO_KEY: 'demo', npm_config_cache: join(home, 'npm-cache'), npm_config_update_notifier: 'false', ...(options.node ? { ELECTRON_RUN_AS_NODE: '1' } : {}) },
      stdio: ['ignore', 'pipe', 'pipe'] });
    const exited = once(child, 'exit');
    exited.catch(() => {}); // a wrong --node: the error comes out at `await exited` below
    let errors = ''; child.stderr.on('data', (data) => { errors = (errors + data).slice(-3000); });
    const states = {};
    timer = setTimeout(() => child.kill('SIGKILL'), HOST_TIMEOUT_MS);
    let done = false;
    for await (const line of createInterface({ input: child.stdout })) {
      if (!line.startsWith('PROBE ')) continue;
      const { state, ...rest } = JSON.parse(line.slice(6));
      if (rest.error) throw Error(rest.error);
      if (rest.done) { done = true; break; }
      states[state] = rest;
    }
    if (!done) { await exited; throw Error(`the test dsh stopped before the end (${child.exitCode ?? child.signalCode})\n${errors.replace(/token=\S+/g, 'token=…')}`); }
    for (const [state, got] of Object.entries(states)) assert.ok(got.peakRssMB < MAX_RSS_MB, `${state}: ${Math.round(got.peakRssMB)} MB is above ${MAX_RSS_MB} MB`);
    if (options.retainers) {
      const holders = {};
      assert.ok(states['after a turn'].agents.slice(1).every(Boolean), 'each open chat is in the heap');
      for (const [file, state] of [['released', 'released, the probe holds nothing'], ['later', Object.keys(states).at(-1)]]) {
        const { agents, className } = states[state];
        holders[file] = holdersOf(await readSnapshot(join(home, `${file}.heapsnapshot`)), className);
        assert.equal(holders[file].length > 0, agents.some(Boolean), `${file}: the snapshot and the weak references agree`);
        if (noInitiator) assert.deepEqual(holders[file], [], `${file}: the control has no holder`);
      }
      return { states, holders };
    }
    const all = counts.at(-1);
    for (const [state, got] of Object.entries(states)) {
      const open = /^open (\d+)/.exec(state)?.[1] ?? (state.startsWith('after ') ? all : 0);
      assert.equal(got.open, Number(open), `${state}: open chats`);
      assert.equal(got.others, 0, `${state}: no other open chat`);
      assert.ok(got.idle, `${state}: each open chat is idle`);
    }
    return { eventsPerChat: written.events, jsonMBPerChat: written.jsonMB, states };
  } finally {
    clearTimeout(timer);
    if (child?.pid !== undefined && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      const force = setTimeout(() => child.kill('SIGKILL'), 10000);
      child.kill('SIGTERM'); await exited; clearTimeout(force);
    }
    await rm(home, { recursive: true, force: true });
  }
}

const round = (value, digits = 1) => Number(value.toFixed(digits));
const version = JSON.parse(await readFile(join(options.dsh, '../../package.json'), 'utf8')).version;

async function printRetainers() {
  for (const noInitiator of [false, true]) for (const plugin of [false, true]) {
    const { states, holders } = await measure({ plugin, noInitiator, turns: lengths[0] });
    console.log(`\n${version}, ${noInitiator ? 'control (the async context does not carry the agent), ' : ''}${plugin ? 'with' : 'without'} Composer Plus`);
    for (const [state, { agents, sessions }] of Object.entries(states)) console.log(`${state}: agents ${agents.map(Number).join('')}, sessions ${sessions.map(Number).join('')} (1 = in the heap)`);
    for (const [file, found] of Object.entries(holders)) {
      console.log(`\n${file}: ${found.reduce((sum, { count }) => sum + count, 0)} holders`);
      for (const { kind, count, held, path, functions } of found) console.log(`  ${count} × ${kind} (${held} agents held before it is left out)\n    functions: ${functions.join(', ') || 'only of Node'}\n    ${path}`);
    }
  }
}

async function printTable() {
  const rows = []; const fits = [];
  const cases = [...lengths.map((turns) => ({ turns, resultLines: LINES })), ...(bigLines ? [{ turns: lengths[0], resultLines: bigLines }] : [])];
  for (const plugin of [false, true]) {
    const open = [];
    for (const { turns, resultLines } of cases) {
      const { eventsPerChat, jsonMBPerChat, states } = await measure({ plugin, turns, resultLines });
      const closed = states.closed.heapMB; const all = counts.at(-1); const full = (states['after more turns'] ?? states['after a turn']).heapMB;
      for (const [state, got] of Object.entries(states)) {
        const count = got.open || all; const held = got.heapMB - closed;
        // The events of the open chats now. The size of the JSON is known only for the written chats, before their turns.
        rows.push({ plugin, turns, resultLines, state, events: got.open ? Math.round(got.events / got.open) : null, heapMB: round(got.heapMB), heldMB: round(held), perChatMB: round(held / count, 2),
          per1000EventsMB: got.open ? round(held / got.events * 1000, 2) : null, perJsonMB: state.startsWith('open ') ? round(held / count / jsonMBPerChat, 2) : null, peakRssMB: Math.round(got.peakRssMB),
          // The text size of the memory log (see textSize in the probe), and the heap for each byte of it.
          textMB: round(got.textBytes / MB, 2), perTextMB: got.open ? round(held / (got.textBytes / MB), 2) : null, textSamples: got.textSamples });
      }
      const held = states[`open ${all}`].heapMB - closed;
      if (resultLines === LINES) open.push({ events: eventsPerChat, perChat: held / all });
      fits.push({ plugin, events: eventsPerChat, resultLines, jsonMBPerChat: round(jsonMBPerChat, 2),
        freedPercent: round(100 * (full - states.released.heapMB) / (full - closed)),
        ...(moreTurns ? { perTurnMB: round((full - states['after a turn'].heapMB) / all / moreTurns, 3) } : {}),
        freedAgainPercent: round(100 * (held - (states['released again'].heapMB - states.released.heapMB)) / held) });
    }
    // Two lengths give a line: a fixed part for each chat and a part for each event.
    const [short, long] = [open[0], open.at(-1)];
    const slope = (long.perChat - short.perChat) / (long.events - short.events);
    fits.push({ plugin, fixedMBPerChat: round(short.perChat - slope * short.events, 2), MBPer1000Events: round(slope * 1000, 2) });
  }
  console.table(rows);
  console.table(fits);
  console.log(`RESULT ${JSON.stringify({ dsh: version, node: options.node ? 'app' : process.version, counts, turns: lengths, rows, fits })}`);
}

try {
  await (options.retainers ? printRetainers : printTable)();
} finally {
  model.closeAllConnections(); model.close();
}
