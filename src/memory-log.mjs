// Memory log: a measurement, not a correction. dsh stops when its JS heap is full, and no other log shows what grows.
// One JSON line holds only numbers, the time and short chat ids: no chat text, title, path, tool name or key.
// Known limit: a blocked event loop delays the timer. A heap that fills in one long task can end dsh with no new line, so
// the last line can be older than the growth.
import { createHash } from 'node:crypto';
import { appendFileSync, constants, mkdirSync, renameSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { serviceGetter } from './host/services.mjs';

const MB = 1024 * 1024;
export const SAMPLE_MS = 1000;
export const LINE_EVERY_S = 300;
export const GROWTH_BYTES = 250 * MB;
export const MAX_BYTES = MB;
const TOP = 10;
// Append, but do not follow a symlink and do not wait for the reader of a FIFO (Windows has neither flag).
const APPEND = constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

/** The first 8 hex digits of the UUID or SHA-256 at the end of a chat id. Nothing here proves that another id has no free
 * text, so it becomes the start of its hash. */
export const shortId = (id) => /([0-9a-f]{8})(?:(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{56})$/i.exec(id)?.[1].toLowerCase()
  ?? createHash('sha256').update(String(id)).digest('hex').slice(0, 8);

/** The number of open chats and the event counts of the largest ones. `list()` and `seq` are dsh's public view of the chats
 * that are already in memory: `seq` is the length of the event array. Do not use snapshotEvents, readEvents or
 * observeSession here: they copy or load a chat log. dsh's cache of closed chats has no public count, so it is not here. */
function chatCounts(sessions) {
  try {
    const chats = sessions.list().map((s) => ({ id: shortId(s.id), events: s.seq }));
    return { chats: chats.length, top: chats.filter((c) => Number.isSafeInteger(c.events)).sort((a, b) => b.events - a.events).slice(0, TOP) };
  } catch { return {}; } // this dsh or this profile has no such service: the memory numbers stay
}

/** `sample()`: reads the memory. It appends a line at the first call, then after 5 minutes or 250 MB more heap. The growth
 * counts from the lowest heap since the last line: after a garbage collection the heap can fill again and stay below the
 * heap of the last line. The write is synchronous, because the line must be on the disk when dsh aborts. No error leaves
 * this function, and a failed line is not tried again.
 * ponytail: two dsh processes with one home share the file (each line has its pid). When both reach the size limit at the
 * same moment, the older file can be lost. One file per pid would prevent this. */
export function memoryLog({ file, sessions = () => undefined, now = Date.now, uptime = process.uptime, memory = process.memoryUsage }) {
  let last;
  return () => {
    try {
      const { heapUsed, external, rss } = memory();
      const up = uptime(); // not the clock: a clock change must not stop the 5-minute line
      if (last !== undefined) {
        last.low = Math.min(last.low, heapUsed);
        if (up - last.up < LINE_EVERY_S && heapUsed - last.low < GROWTH_BYTES) return;
      }
      last = { up, low: heapUsed };
      const mb = (bytes) => Math.round(bytes / MB);
      const line = `${JSON.stringify({ time: new Date(now()).toISOString(), pid: process.pid, uptimeS: Math.round(up),
        heapUsedMB: mb(heapUsed), externalMB: mb(external), rssMB: mb(rss), ...chatCounts(sessions()) })}\n`;
      mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
      if ((statSync(file, { throwIfNoEntry: false })?.size ?? 0) + line.length > MAX_BYTES) renameSync(file, `${file}.1`);
      appendFileSync(file, line, { mode: 0o600, flag: APPEND });
    } catch { /* a measurement never stops dsh */ }
  };
}

export function installMemoryLog(ctx, home, options) {
  const get = serviceGetter(ctx);
  const sample = memoryLog({ file: join(home, 'storages', 'dsh-composer-plus', 'memory-log.jsonl'), sessions: () => get('sessions'), ...options });
  ctx.effect?.(() => {
    sample();
    const timer = setInterval(sample, SAMPLE_MS);
    timer.unref?.();
    return () => clearInterval(timer);
  }, 'dsh-composer-plus: memory log');
}
