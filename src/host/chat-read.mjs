// One read of a stored chat for the routes that the page asks at the same moment. No imports from index.js (the
// architecture test forbids cycles).
//
// The first click on a chat after a dsh start asks for its side chat, its withdrawn turns and its agent together. dsh
// decodes the whole log for each of these reads, because it keeps only the result of a read that ended. In a long chat,
// each decode takes time from the others and from dsh's own picture of the chat. So the routes share one read, and the
// start of the agent comes after it: dsh then has the decoded log.
import { serviceGetter } from './services.mjs';

const readsOf = new WeakMap(); // the plugin's context → its reads

/** `read(id)`: `{ header, events, inheritedEventCount }` of a chat, with dsh's own errors. It starts no agent.
 *  `start(id)`: dsh's `resolveAgent`, after the shared read. One object for each context. */
export function chatReads(ctx) {
  let reads = readsOf.get(ctx);
  if (reads === undefined) { reads = create(ctx); readsOf.set(ctx, reads); }
  return reads;
}

function create(ctx) {
  const get = serviceGetter(ctx);
  const shared = new Map(); // chat id → { chat: a promise, stop, users }, only while a read or a start uses it
  const live = (id) => get('sessions')?.get?.(id) !== undefined || get('agents')?.get?.(id) !== undefined;
  const observe = async (id, signal) => {
    const observation = await ctx.sessionQuery.observeSession(id, { ...(signal === undefined ? {} : { signal }), projectionMode: 'none' });
    try {
      return { header: observation.header, events: observation.events ?? [], inheritedEventCount: observation.inheritedEventCount };
    } finally { observation[Symbol.dispose]?.(); }
  };
  /** The read of a chat that is not in memory. `stop` ends it when the chat comes into memory: from then on, the live chat
   * has the newest events, and dsh reads it without a decode. */
  const begin = (id) => {
    const stop = new AbortController();
    const chat = new Promise((resolve, reject) => {
      const readLive = () => resolve(observe(id));
      stop.signal.addEventListener('abort', readLive, { once: true });
      observe(id, stop.signal).finally(() => stop.signal.removeEventListener('abort', readLive)).then(resolve, reject);
    });
    return { chat, stop, users: 0 };
  };
  // While dsh starts an agent, it writes to the log before the chat is in memory. A read that begins in that moment would
  // decode the whole log again.
  ctx.on?.('session/created', (session) => { shared.get(session?.id)?.stop.abort(); });
  const use = async (id, work) => {
    const entry = shared.get(id) ?? begin(id);
    shared.set(id, entry); entry.users++;
    try { return await work(entry.chat); } finally { if (--entry.users === 0) shared.delete(id); }
  };
  return {
    read: (id) => (live(id) ? observe(id) : use(id, (chat) => chat)),
    // A failed read does not stop the start: the answer of `resolveAgent` counts.
    start: (id) => (live(id) ? ctx.sessionController.resolveAgent(id) : use(id, async (chat) => { await chat.catch(() => {}); return ctx.sessionController.resolveAgent(id); })),
  };
}
