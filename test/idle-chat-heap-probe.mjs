// The Host half of test/idle-chat-heap.mjs: a plugin of the throwaway test dsh only. It opens invented chats with the call
// that Composer Plus uses, releases them, and prints the JS heap after a forced garbage collection as `PROBE {...}` lines.
import { randomUUID } from 'node:crypto';

export const name = 'test-idle-chat-heap-probe';
export const inject = ['sessionController', 'sessionQuery', 'sessions', 'agents'];

const MB = 1024 * 1024;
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

export function apply(ctx, { warm, tiny, chats, counts }) {
  // resolveAgent drops the handle that can release the chat. Keep it here, on the registry itself and not on a caller's view.
  const handles = new Map();
  const registry = ctx.agents[Symbol.for('cordis.original')] ?? ctx.agents;
  const resume = registry.resume;
  registry.resume = async function (options) {
    const handle = await resume.call(this, options);
    handles.set(String(options.resumeSessionId), handle);
    return handle;
  };
  const turnEnds = new Map();
  ctx.on('session/event', (session, event) => { if (event.type === 'turn/end') turnEnds.set(String(session.id), event.data.reason.kind); });

  const open = async (id) => {
    const found = await ctx.sessionController.resolveAgent(id);
    if ('error' in found) throw found.error;
    await found.agent.whenIdle();
  };
  const release = async (id) => { const handle = handles.get(id); handles.delete(id); turnEnds.delete(id); await handle.dispose(); };
  const turn = async (id) => {
    // A signal without a timer: nothing of the probe waits on it after the turn.
    await ctx.sessionController.prompt({ requestId: randomUUID(), sessionId: id, mode: 'queue', content: [{ type: 'text', text: 'heap probe please' }] }, new AbortController().signal);
    for (let i = 0; i < 600 && !turnEnds.has(id); i++) await pause(50);
    if (turnEnds.get(id) !== 'completed') throw Error(`the turn of ${id} ended as ${turnEnds.get(id)}`);
    await handles.get(id).agent.whenIdle();
  };
  // dsh keeps the last closed chats that it read. Reading the tiny chats moves the measured chats out of that cache.
  const emptyCache = async () => { for (const id of tiny) (await ctx.sessionQuery.observeSession(id))[Symbol.dispose](); };
  const measure = async (state) => {
    const heapUsed = await heapAfterGc();
    const live = ctx.sessions.list();
    const mine = live.filter((s) => chats.includes(String(s.id)));
    say({ state, heapMB: heapUsed / MB, open: mine.length, others: live.length - mine.length, events: mine.reduce((sum, s) => sum + s.seq, 0),
      idle: mine.every((s) => handles.get(String(s.id))?.agent.status === 'idle'), peakRssMB: process.resourceUsage().maxRSS / 1024 });
  };

  const run = async () => {
    // Load each code path one time, then wait until the start of dsh is over: the closed state must hold no start garbage.
    await pause(5000);
    await open(warm); await turn(warm); await release(warm); await emptyCache();
    for (let i = 0, last = 0; i < 30; i++) {
      const now = await heapAfterGc();
      if (Math.abs(now - last) < 0.5 * MB) break;
      last = now;
      await pause(2000);
    }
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
    await measure('after a turn');
    for (const id of chats) await release(id);
    await measure('released');
    // The same again, but released at once: the cache of dsh still has its copies of the last chats.
    for (const id of chats) await open(id);
    for (const id of chats) await release(id);
    await measure('released again, with cache');
    await emptyCache();
    await measure('released again');
    say({ done: true });
  };
  run().catch((error) => say({ error: String(error?.stack ?? error) }));
}
