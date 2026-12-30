// The Host half of test/idle-chat-heap.mjs: a plugin of the throwaway test dsh only. It opens invented chats with the call
// that Composer Plus uses, releases them, and prints the JS heap after a forced garbage collection as `PROBE {...}` lines.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeHeapSnapshot } from 'node:v8';
import { LINE_EVERY_S, memoryLog } from '../src/memory-log.mjs';

export const name = 'test-idle-chat-heap-probe';
export const inject = ['sessionController', 'sessionQuery', 'sessions', 'agents'];

const MB = 1024 * 1024;
// A turn holds more for some seconds: timers of 3 s, and the connection to the model. Memory that the time alone frees must not
// count as memory that a release frees, so each value that is compared comes after this wait.
const AFTER_TURN_MS = 10000;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const say = (line) => process.stdout.write(`PROBE ${JSON.stringify(line)}\n`);

/** Collects until the heap no longer falls. The pauses let finalizers and pending work run between two collections. */
async function heapAfterGc() {
  let last = Infinity;
  for (let i = 0; i < 20; i++) {
    globalThis.gc();
    const { heapUsed } = process.memoryUsage();
    if (Math.abs(last - heapUsed) < 0.1 * MB) return heapUsed;
    last = heapUsed;
    await pause(150);
  }
  return last;
}

export function apply(ctx, { warm, tiny, chats, counts, snapshots, noInitiator, moreTurns }) {
  // resolveAgent drops the handle that can release the chat. Keep it here, on the registry itself and not on a caller's view.
  const handles = new Map();
  const registry = ctx.agents[Symbol.for('cordis.original')] ?? ctx.agents;
  const resume = registry.resume;
  // The control for the cause: dsh runs each turn, but its async context does not carry the agent.
  if (noInitiator) registry.initiators.run = (_agent, operation) => operation();
  registry.resume = async function (options) {
    const handle = await resume.call(this, options);
    handles.set(String(options.resumeSessionId), handle);
    return handle;
  };
  const turnEnds = new Map();
  const stopListening = ctx.on('session/event', (session, event) => { if (event.type === 'turn/end') turnEnds.set(String(session.id), event.data.reason.kind); });

  const open = async (id) => {
    const found = await ctx.sessionController.resolveAgent(id);
    if ('error' in found) throw found.error;
    await found.agent.whenIdle();
  };
  const release = async (id) => { const handle = handles.get(id); handles.delete(id); turnEnds.delete(id); await handle.dispose(); };
  const turn = async (id) => {
    turnEnds.delete(id);
    // A signal without a timer: nothing of the probe waits on it after the turn.
    await ctx.sessionController.prompt({ requestId: randomUUID(), sessionId: id, mode: 'queue', content: [{ type: 'text', text: 'heap probe please' }] }, new AbortController().signal);
    for (let i = 0; i < 600 && !turnEnds.has(id); i++) await pause(50);
    if (turnEnds.get(id) !== 'completed') throw Error(`the turn of ${id} ended as ${turnEnds.get(id)}`);
    await handles.get(id).agent.whenIdle();
  };
  // dsh keeps the last closed chats that it read. Reading the tiny chats moves the measured chats out of that cache.
  const emptyCache = async () => { for (const id of tiny) (await ctx.sessionQuery.observeSession(id))[Symbol.dispose](); };
  // The text size of the open chats, as the memory log of Composer Plus writes it. One sample has a work limit, so this takes samples
  // until each event is read. It fails when a sample reads nothing more, for example when this dsh does not give an event.
  const logFile = join(process.env.HOME, 'memory-log.jsonl'); let up = 0;
  const sample = memoryLog({ file: logFile, sessions: () => ctx.get('sessions'), uptime: () => (up += LINE_EVERY_S) });
  const textSize = () => {
    for (let i = 1, before; ; i++) {
      sample();
      const { text } = JSON.parse(readFileSync(logFile, 'utf8').trimEnd().split('\n').at(-1));
      if (!text.unreadEvents) return { textBytes: text.bytes, textSamples: i };
      if (text.unreadEvents === before?.unreadEvents && text.bytes === before.bytes) throw Error(`the memory log did not read ${text.unreadEvents} events`);
      before = text;
    }
  };
  const measure = async (state) => {
    const heapUsed = await heapAfterGc();
    const live = ctx.sessions.list();
    const mine = live.filter((s) => chats.includes(String(s.id)));
    say({ state, heapMB: heapUsed / MB, open: mine.length, others: live.length - mine.length, events: mine.reduce((sum, s) => sum + s.seq, 0),
      idle: mine.every((s) => handles.get(String(s.id))?.agent.status === 'idle'), peakRssMB: process.resourceUsage().maxRSS / 1024, ...textSize() });
  };

  const weakOf = (id) => { const { agent } = handles.get(id); return { agent: new WeakRef(agent), session: new WeakRef(agent.session) }; };
  /** The code paths load one time, and the start of dsh ends: the closed state must hold no start garbage. */
  const settle = async () => {
    await pause(5000);
    await open(warm); await turn(warm); const weak = weakOf(warm); await release(warm); await emptyCache();
    await pause(AFTER_TURN_MS);
    for (let i = 0, last = 0; ; i++) {
      const now = await heapAfterGc();
      if (Math.abs(now - last) < 0.5 * MB) return weak;
      if (i === 30) throw Error('the heap of the test dsh does not come to rest');
      last = now;
      await pause(2000);
    }
  };

  /**
   * What holds a released chat. The first weak reference is the warm-up chat: it ran the first turn of this dsh, and its release
   * was before the others opened. The second chat only opens, each other chat runs one turn. The last two chats have a project
   * folder of their own, all others share one folder. The references show which chats are collected: after the release, after
   * the probe dropped all that it has (the control for the probe), and during a wait.
   */
  const retainers = async () => {
    const first = await settle();
    for (const id of chats) await open(id);
    for (const id of chats.slice(1)) await turn(id);
    const weak = [first, ...chats.map(weakOf)];
    const className = handles.get(chats[0]).agent.constructor.name;
    const alive = async (state) => {
      await emptyCache(); await heapAfterGc(); await pause(50);
      say({ state, className, agents: weak.map(({ agent }) => agent.deref() !== undefined), sessions: weak.map(({ session }) => session.deref() !== undefined),
        peakRssMB: process.resourceUsage().maxRSS / 1024 });
      await pause(50); // deref keeps its target until the end of the job
    };
    await alive('after a turn');
    for (const id of chats) await release(id);
    const from = performance.now();
    await alive('released');
    registry.resume = resume; stopListening(); handles.clear(); turnEnds.clear();
    await alive('released, the probe holds nothing');
    writeHeapSnapshot(join(snapshots, 'released.heapsnapshot'));
    for (let i = 0; i < 12; i++) { await alive(`${Math.round((performance.now() - from) / 1000)} s after the release`); await pause(5000); }
    writeHeapSnapshot(join(snapshots, 'later.heapsnapshot'));
    say({ done: true });
  };

  const run = async () => {
    await settle();
    await measure('closed');
    let from = 0;
    for (const count of counts) {
      for (const id of chats.slice(from, count)) await open(id);
      from = count;
      await measure(`open ${count}, with cache`);
      await emptyCache();
      await measure(`open ${count}`);
    }
    for (const id of chats) await turn(id);
    await emptyCache();
    await measure('after a turn, at once');
    await pause(AFTER_TURN_MS);
    await measure('after a turn');
    if (moreTurns) {
      for (let i = 0; i < moreTurns; i++) for (const id of chats) await turn(id);
      await emptyCache();
      await pause(AFTER_TURN_MS);
      await measure('after more turns');
    }
    for (const id of chats) await release(id);
    await measure('released, at once');
    await pause(AFTER_TURN_MS);
    await measure('released');
    // The same again, but released at once: the cache of dsh still has its copies of the last chats.
    for (const id of chats) await open(id);
    for (const id of chats) await release(id);
    await measure('released again, with cache');
    await emptyCache();
    await measure('released again');
    say({ done: true });
  };
  (snapshots ? retainers : run)().catch((error) => say({ error: String(error?.stack ?? error) }));
}
