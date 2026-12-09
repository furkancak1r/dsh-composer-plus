// The PDOS store: one writer per dsh home, an event log as the truth, a snapshot as the cache.
import { makeId } from '../domain/ids.mjs';
import { COMMANDS, CommandError, resultOfEvent } from '../engine/commands.mjs';
import { validateExecution } from '../domain/records.mjs';
import fs from 'node:fs';
import { EventLog } from './event-log.mjs';
import { applyEvent, reduceEvents, SnapshotStore, SCHEMA_VERSION } from './snapshot.mjs';
import { migrate } from './migrate.mjs';
import { backupStore } from './paths.mjs';

export const MAX_OPERATIONS = 500;

export class PdosStore {
  constructor(dir, { now = Date.now, ids = makeId, pid, host, maxOperations = MAX_OPERATIONS } = {}) {
    this.dir = dir;
    this.now = now;
    this.ids = ids;
    this.maxOperations = maxOperations;
    this.log = new EventLog(dir, { now, pid, host });
    this.snapshots = new SnapshotStore(dir, { now });
    this.state = null;
    // The authority for operation-id dedupe, rebuilt from the whole event log at open and never
    // pruned (the snapshot's operation map is only a bounded view).
    this.applied = new Map();
    this.mode = 'closed';
    this.warning = null;
  }

  /**
   * Take the writer lock and load the state. A corrupt snapshot is rebuilt from the log;
   * a snapshot that is ahead of the log is kept (never silently lose state) with a warning.
   */
  open() {
    const events = this.log.open();
    try {
      const loaded = this.snapshots.load();
      let state;
      if (loaded.state && loaded.state.lastSeq > this.log.seq) {
        state = loaded.state;
        this.warning = 'the event log is behind the snapshot; the snapshot was kept';
      } else if (loaded.state) {
        const rest = events.filter((e) => e.seq > loaded.state.lastSeq);
        state = rest.length ? reduceEvents(rest, loaded.state) : loaded.state;
      } else if (events.length) {
        state = reduceEvents(events);
      } else {
        state = reduceEvents([]); // a fresh store: empty, never null
      }
      if (loaded.reason && loaded.reason !== 'missing') {
        // Keep a corrupt snapshot aside instead of silently overwriting it later.
        try { fs.renameSync(this.snapshots.file, `${this.snapshots.file}.broken-${this.now()}`); } catch { /* already gone */ }
        this.warning = `the snapshot was unreadable (${loaded.reason}); the state came from the event log`;
      }
      if (state.schemaVersion < SCHEMA_VERSION) backupStore(this.dir, { now: this.now });
      this.state = migrate(state, SCHEMA_VERSION); // throws if the store comes from a newer version
      // New events must continue above the snapshot's sequence, also when the log was behind it.
      this.log.seq = Math.max(this.log.seq, this.state.lastSeq ?? 0);
      // Operations recorded only in the snapshot (the log is behind it) stay deduped too.
      for (const [op, record] of Object.entries(this.state.operations ?? {})) {
        if (!this.applied.has(op)) this.applied.set(op, record?.result);
      }
      this.#recordOperations(events);
    } catch (error) {
      this.log.close(); // never leave the lock behind on a failed open
      this.mode = 'closed';
      throw error;
    }
    this.mode = 'ready';
    return this;
  }

  // A command's result lives only in the snapshot today, so after a crash the operation ids
  // are rebuilt from the events (correlationId = operation id).
  #recordOperations(events) {
    for (const event of events) {
      const op = event.correlationId;
      if (!op) continue;
      if (!this.applied.has(op)) {
        const result = resultOfEvent(event);
        this.applied.set(op, result);
        this.state.operations[op] = { at: event.ts, result };
      }
    }
    this.#prune();
  }

  #prune() {
    const keys = Object.keys(this.state.operations);
    if (keys.length <= this.maxOperations) return;
    keys
      .sort((a, b) => this.state.operations[a].at - this.state.operations[b].at)
      .slice(0, keys.length - this.maxOperations)
      .forEach((key) => { delete this.state.operations[key]; });
  }

  /** True when a command with this operation id already ran. */
  hasOperation(operationId) {
    return this.applied.has(operationId);
  }

  /**
   * Run one typed command. Returns its recorded result; a repeated operation id returns the
   * first result and appends nothing. A stale revision is refused, not merged.
   */
  execute({ operationId, type, payload = {}, actor = 'user', expectedRevision } = {}) {
    if (this.mode !== 'ready') throw new CommandError(`the store is not writable: ${this.mode}`, 'NOT_WRITABLE');
    if (typeof operationId !== 'string' || !operationId || operationId.length > 200 || ['__proto__', 'constructor', 'prototype'].includes(operationId)) {
      throw new CommandError('operationId is required (max 200, not a reserved name)', 'INVALID');
    }
    if (this.applied.has(operationId)) return this.applied.get(operationId);
    if (expectedRevision !== undefined && expectedRevision !== this.state.rev) {
      throw new CommandError(`stale revision: expected ${expectedRevision}, the store has ${this.state.rev}`, 'CONFLICT');
    }
    const builder = COMMANDS[type];
    if (!builder) throw new CommandError(`unknown command: ${type}`, 'UNKNOWN_COMMAND');

    const at = this.now();
    const { events, result } = builder(this.state, payload, { ids: this.ids, now: at, actor });
    const stored = events.map((event) => this.log.append({
      id: this.ids('event'),
      ts: at,
      actor,
      correlationId: operationId,
      ...event,
    }));
    for (const event of stored) applyEvent(this.state, event);
    this.state.operations[operationId] = { at, result };
    this.applied.set(operationId, result);
    this.#prune();
    this.snapshots.save(this.state);
    return result;
  }

  /**
   * Append one event the typed commands do not build (host adapters own these: execution
   * records, checkpoints). Same durability path as execute: log append, apply, snapshot.
   * The caller validates the payload shape; the reducer applies it like any other event.
   */
  appendEvent({ type, payload = {}, correlationId = null, actor = 'user' } = {}) {
    if (this.mode !== 'ready') throw new CommandError(`the store is not writable: ${this.mode}`, 'NOT_WRITABLE');
    if (typeof type !== 'string' || !type) throw new CommandError('appendEvent needs an event type', 'INVALID');
    if (type === 'execution.started') {
      const check = validateExecution(payload?.execution);
      if (!check.ok) throw new CommandError(`execution.started is invalid: ${check.errors.join('; ')}`, 'INVALID');
      if (!Object.hasOwn(this.state.tasks, payload.execution.taskId)) {
        throw new CommandError(`execution.started names no task ${payload.execution.taskId}`, 'INVALID');
      }
    }
    // Nothing durable is written before the reducer accepts the event on a copy: a malformed
    // event must never reach the log, where every later replay would fail on it again.
    const ts = this.now();
    const probe = { id: 'evt_probe', seq: this.log.seq + 1, ts, actor, correlationId, type, payload };
    try {
      applyEvent(JSON.parse(JSON.stringify(this.state)), probe);
    } catch (error) {
      throw new CommandError(`event would not apply: ${error?.message ?? error}`, 'INVALID');
    }
    const event = this.log.append({ id: this.ids('event'), ts, actor, correlationId, type, payload });
    applyEvent(this.state, event);
    this.snapshots.save(this.state);
    return event;
  }

  close() {
    this.log.close();
    this.mode = 'closed';
  }
}
