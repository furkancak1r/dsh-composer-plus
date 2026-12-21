// Send after Stop goes first (Host half): a new own message goes to the head of a
// standing-still chat's queue. Switch in send-first.json (on by default). No imports from index.js.
import { join } from 'node:path';
import { switchStore } from './pdos/store/switch-store.mjs';
import { json, isRootChat } from './host/tools.mjs';

export const SEND_FIRST_PATH = '/api/composer-plus.send-first';

/** Send after Stop goes first (Host half). dsh keeps the queue when you stop a chat, but a message that you send then goes to
 * the END of the queue, and the turn that it starts takes the queue's FIRST message (dsh-agent-loop `send` and `claim`, the
 * same in dsh 0.2.0-rc.2 to 0.2.2-alpha.2). So the new message waits behind the whole queue and an older one runs instead.
 * While a chat stands still with a queue (stopped, failed or opened again) or its stopped turn still ends, your own new
 * message goes to the head of the queue before dsh opens the turn: it runs alone, and the queue keeps its order and runs
 * after it, one message per turn. A message sent while a turn runs stays at the end (the normal queue). The switch is kept
 * here (`send-first.json`, on by default); off = dsh's own order. Only top-level chats, and only past your own messages.
 * The move is synchronous inside dsh's `send`, so no queue move, edit or Continue can run between; a queue move that the
 * user started before it sees another order and gets 409 (its `before` check).
 * ponytail: "its stopped turn still ends" reads dsh's private `agent.phase` (`running` with an aborted signal; 0.2.0-rc.2
 * to 0.2.1-rc.3). Without it, only an idle chat moves. Upgrade when dsh starts the turn with the new message itself. */
export function installSendFirst(ctx, home) {
  const saved = switchStore(join(home, 'storages', 'dsh-composer-plus', 'send-first.json'), true);
  let on = false; // dsh's own order until the saved switch is read
  const read = saved.read().then((value) => { on = value; });
  let switchQueue = Promise.resolve();
  const lastSplice = new WeakMap(); // session → data of its newest inbox splice
  const moving = new Set(); // agents whose queue this feature splices now: those inserts are not new messages
  ctx.on('session/event', (session, event) => { if (event.type === 'agent/inbox/spliced') lastSplice.set(session, event.data); });
  // dsh emits this inside its `send`, after the message is in the queue and before it opens the turn (all synchronous).
  ctx.on('agent/inbox/inserted', ({ agent, message }) => {
    if (!on || moving.has(agent) || message?.source?.kind !== 'user' || !isRootChat(agent.session)) return;
    const queue = agent.inbox?.nextTurn;
    if (!Array.isArray(queue) || queue.length < 2 || queue.at(-1)?.id !== message.id) return;
    // Only dsh's own send: one message added at the end of the queue (an edit or a move also removes rows).
    const splice = lastSplice.get(agent.session);
    if (splice?.target !== 'next-turn' || splice.removedCount !== undefined || splice.start !== queue.length - 1 || splice.inserted?.length !== 1 || splice.inserted[0]?.id !== message.id) return;
    // Stands still: idle, or its turn is stopped and still ends. A turn that runs keeps the normal queue.
    const phase = agent.phase;
    if (!(agent.status === 'idle' || (phase?.kind === 'running' && phase.abort?.signal?.aborted === true))) return;
    const waiting = queue.slice(0, -1);
    // Only past your own messages: a goal round or a question reply has its own listeners on a removal.
    if (!waiting.every((m) => m.source?.kind === 'user')) return;
    moving.add(agent);
    try {
      // Two splices: the waiting messages out, then back after the new one (same ids, images and files). The new message
      // itself is never removed: dsh's composer takes a removed message as a failed send and puts the text back.
      agent.inbox.splice('next-turn', 0, waiting.length, []);
      agent.inbox.splice('next-turn', 1, 0, waiting);
    } catch (error) {
      ctx.logger?.warn?.(`dsh-composer-plus: send first: ${error?.message ?? error}`);
      // Never lose a queued message: put back the ones that the failed step took out.
      const left = new Set((agent.inbox?.nextTurn ?? []).map((m) => m.id));
      const lost = waiting.filter((m) => !left.has(m.id));
      if (lost.length > 0) try { agent.inbox.splice('next-turn', Infinity, 0, lost); } catch { /* the chat closed meanwhile */ }
    } finally { moving.delete(agent); }
  });
  ctx.connection.fetch.register({
    path: SEND_FIRST_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: async (request) => {
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
        if (typeof body?.on !== 'boolean') return json({ error: 'bad request' }, 400);
        const change = async () => { await read; await saved.write(body.on); on = body.on; };
        const done = switchQueue.then(change);
        switchQueue = done.catch(() => {});
        try { await done; } catch (error) { return json({ error: String(error?.message ?? error) }, 500); }
      }
      await read;
      return json({ on });
    },
  });
  return { ready: read };
}


