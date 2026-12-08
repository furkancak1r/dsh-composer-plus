// Append-only event log with a single-writer lock.
// One JSON event per line. A torn last line (a crash in the middle of a write) is dropped on
// read; a broken line in the middle is corruption and stops the store instead of guessing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export class LockedError extends Error {}
export class CorruptLogError extends Error {}

function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

export class EventLog {
  constructor(dir, { now = Date.now, pid = process.pid, host = os.hostname() } = {}) {
    this.dir = dir;
    this.file = path.join(dir, 'events.jsonl');
    this.lockFile = path.join(dir, 'pdos.lock');
    this.now = now;
    this.pid = pid;
    this.host = host;
    this.owned = false;
    this.token = randomBytes(8).toString('hex');
    this.seq = 0;
    this.torn = 0;
  }

  /** Take the lock (or fail with LockedError) and read the existing log. */
  open() {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    this.#acquire();
    try {
      const events = this.readAll();
      // A torn last line must not stay in the file: a later append would glue itself to it and
      // the whole line (with the new events) would be unreadable. Cut it off while holding the lock.
      if (this.torn > 0) this.#truncateTorn();
      this.seq = events.length ? events[events.length - 1].seq : 0;
      return events;
    } catch (error) {
      this.close(); // a failed open must not leave the lock behind
      throw error;
    }
  }

  #truncateTorn() {
    const raw = fs.readFileSync(this.file);
    const lastNewline = raw.lastIndexOf(0x0a); // '\n'
    fs.truncateSync(this.file, lastNewline + 1);
    this.torn = 0;
  }

  #acquire() {
    try {
      const fd = fs.openSync(this.lockFile, 'wx', 0o600);
      fs.writeSync(fd, JSON.stringify({ pid: this.pid, host: this.host, startedAt: this.now(), token: this.token }));
      fs.closeSync(fd);
      this.owned = true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let holder = null;
      try {
        holder = JSON.parse(fs.readFileSync(this.lockFile, 'utf8'));
      } catch {
        holder = null; // a half-written lock is stale
      }
      if (holder && holder.host === this.host && processAlive(holder.pid)) {
        throw new LockedError(`the PDOS store is locked by pid ${holder.pid}`);
      }
      // Stale lock: keep it for the record, then take over.
      fs.renameSync(this.lockFile, `${this.lockFile}.stale-${this.now()}`);
      return this.#acquire();
    }
  }

  /** Read every event. Throws CorruptLogError on a bad line that is not a torn tail. */
  readAll() {
    if (!fs.existsSync(this.file)) return [];
    const raw = fs.readFileSync(this.file, 'utf8');
    const lines = raw.split('\n');
    const events = [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.trim() === '') continue;
      try {
        const event = JSON.parse(line);
        if (!event || typeof event !== 'object' || typeof event.type !== 'string') throw new Error('not an event');
        events.push(event);
      } catch {
        const isTail = lines.slice(i + 1).every((rest) => rest.trim() === '');
        if (isTail) {
          this.torn += 1;
          break; // a torn write at the end is expected after a crash
        }
        throw new CorruptLogError(`broken event at line ${i + 1} of ${this.file}`);
      }
    }
    return events;
  }

  /** Append one event durably; assigns seq and ts when missing. Returns the stored event. */
  append(event) {
    if (!this.owned) throw new Error('append on a log that is not open for writing');
    const stored = { ...event, seq: event.seq ?? this.seq + 1, ts: event.ts ?? this.now() };
    const fd = fs.openSync(this.file, 'a', 0o600);
    try {
      fs.writeSync(fd, `${JSON.stringify(stored)}\n`);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    this.seq = stored.seq;
    return stored;
  }

  close() {
    if (this.owned) {
      try {
        // Only release a lock that is still ours: after a stale takeover the file belongs to another writer.
        const holder = JSON.parse(fs.readFileSync(this.lockFile, 'utf8'));
        if (holder?.token === this.token) fs.unlinkSync(this.lockFile);
      } catch {
        // Already gone or unreadable: nothing to release.
      }
      this.owned = false;
    }
  }
}
