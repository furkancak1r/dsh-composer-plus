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
export const TEXT_STEPS = 100_000;
const TOP = 10;
const TEXT_TOP = 5; // fewer than TOP: longer lines keep fewer days in the file
const WIDE = /[\u0100-\uffff]/; // V8 keeps a string with one such letter (ş, ğ, ı, an emoji) in 2 bytes for each character
// Append, but do not follow a symlink and do not wait for the reader of a FIFO (Windows has neither flag).
const APPEND = constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

/** The first 8 hex digits of the UUID or SHA-256 at the end of a chat id. Nothing here proves that another id has no free
 * text, so it becomes the start of its hash. */
export const shortId = (id) => /([0-9a-f]{8})(?:(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{56})$/i.exec(id)?.[1].toLowerCase()
  ?? createHash('sha256').update(String(id)).digest('hex').slice(0, 8);

/** Adds the bytes of each string value in the next events of one chat to `size`, and returns the steps that are left (0 or less:
 * none). One step is one value or the end of one list, and each 64 characters of a string are one step more, because WIDE reads
 * them. `size.open` is the place in the event that is read now, so a very large event also continues in the next sample.
 * ponytail: the values of one object are one step, and one string is read in one piece (about 5 ms for 10 million characters).
 * An event with a very large object or string needs a limit here too. */
function readText(session, size, events, steps) {
  try {
    for (; steps > 0 && size.read < events; steps--) {
      if (!size.open.length) {
        const event = session.eventAt(size.read);
        if (event === undefined) break;
        size.open.push({ list: [event], at: 0 });
      }
      const part = size.open.at(-1);
      if (part.at === part.list.length) {
        size.open.pop();
        if (!size.open.length) size.read++;
        continue;
      }
      const value = part.list[part.at++];
      if (typeof value === 'string') {
        size.bytes += WIDE.test(value) ? 2 * value.length : value.length;
        steps -= Math.floor(value.length / 64);
      } else if (value !== null && typeof value === 'object') size.open.push({ list: Array.isArray(value) ? value : Object.values(value), at: 0 });
    }
  } catch { /* a later dsh without eventAt: the events of this chat stay unread, and the other numbers stay */ }
  return steps;
}

/** `counts(sessions)`: the number of open chats, the event counts of the largest ones, and the text size. `list()` and `seq` are
 * dsh's public view of the chats that are already in memory: `seq` is the length of the event array. `eventAt` gives one event
 * of that array. dsh deprecates it and wants no new calls, but only this call is synchronous and copies nothing: readEvents
 * gives a promise, and snapshotEvents is deprecated too and copies the events. Do not use observeSession here: it loads a chat
 * log. dsh's cache of closed chats has no public count, so it is not here.
 * `text.bytes` is the size of the string values by their content. It is an indication of the heap, not a measurement of it:
 * - Keys, numbers and the objects around the strings need more heap.
 * - A string that more than one place shares counts each time. A forked chat shares the strings of its parent.
 * - A part of a string with 2 bytes for each character can keep 2 bytes, also without such a letter.
 * Invented chats held 0.9 to 2.2 times this size. The size is complete only when `unreadEvents` is 0. An event never changes
 * and a log only grows, so each event is read one time. */
function chatCounter() {
  const sizes = new WeakMap(); // does not hold a closed chat
  return (sessions) => {
    try {
      let steps = TEXT_STEPS;
      const open = sessions().list();
      const chats = open.map((s) => ({ s, id: shortId(s.id), events: s.seq })).filter((c) => Number.isSafeInteger(c.events)).map(({ s, id, events }) => {
        if (!sizes.has(s)) sizes.set(s, { read: 0, bytes: 0, open: [] });
        const size = sizes.get(s);
        steps = readText(s, size, events, steps);
        return { id, events, bytes: size.bytes, unreadEvents: events - size.read };
      });
      const sum = (key) => chats.reduce((total, c) => total + c[key], 0);
      const largest = (key, count) => chats.toSorted((a, b) => b[key] - a[key]).slice(0, count);
      return { chats: open.length, top: largest('events', TOP).map(({ id, events }) => ({ id, events })),
        text: { bytes: sum('bytes'), unreadEvents: sum('unreadEvents'), top: largest('bytes', TEXT_TOP).map(({ id, bytes, unreadEvents }) => ({ id, bytes, unreadEvents })) } };
    } catch { return {}; } // this dsh or this profile has no such service: the memory numbers stay
  };
}

/** `sample()`: reads the memory. It appends a line at the first call, then after 5 minutes or 250 MB more heap. The growth
 * counts from the lowest heap since the last line: after a garbage collection the heap can fill again and stay below the
 * heap of the last line. The write is synchronous, because the line must be on the disk when dsh aborts. No error leaves
 * this function, and a failed line is not tried again.
 * Each call also reads the text of new events, at most TEXT_STEPS values. Thus the size is ready when a line is due, and a
 * line does not stop dsh for the time that a large chat needs.
 * ponytail: two dsh processes with one home share the file (each line has its pid). When both reach the size limit at the
 * same moment, the older file can be lost. One file per pid would prevent this. */
export function memoryLog({ file, sessions = () => undefined, now = Date.now, uptime = process.uptime, memory = process.memoryUsage }) {
  const counts = chatCounter();
  let last;
  return () => {
    try {
      const { heapUsed, external, rss } = memory();
      const up = uptime(); // not the clock: a clock change must not stop the 5-minute line
      const chats = counts(sessions);
      if (last !== undefined) {
        last.low = Math.min(last.low, heapUsed);
        if (up - last.up < LINE_EVERY_S && heapUsed - last.low < GROWTH_BYTES) return;
      }
      last = { up, low: heapUsed };
      const mb = (bytes) => Math.round(bytes / MB);
      const line = `${JSON.stringify({ time: new Date(now()).toISOString(), pid: process.pid, uptimeS: Math.round(up),
        heapUsedMB: mb(heapUsed), externalMB: mb(external), rssMB: mb(rss), ...chats })}\n`;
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
