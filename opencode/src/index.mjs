// OpenCode server part of Composer Plus / PDOS.
// The OpenCode runtime calls the default export's setup(ctx) and runs the returned cleanup on
// unload. Only capabilities that ctx actually provides are used: nothing is assumed and
// nothing is simulated. The shared PDOS core owns the state. ./pdos is a vendored copy of the
// repo's src/pdos (npm pack neither follows a symlink to it nor includes files outside this
// package); test/opencode-pdos.test.mjs fails when the copy drifts from src/pdos.
// ponytail: a real copy instead of a build step; if the core grows large, generate it at pack time.
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { PdosStore } from './pdos/store/pdos-store.mjs';
import { CommandError } from './pdos/engine/commands.mjs';

export const PLUGIN_ID = 'composer-plus.pdos';
const TASK_PAGE = 50;

/** Where this installation keeps its PDOS data: options.dataDir (a user or a test), else the
 * platform data dir. Local-first: no daemon and no cloud. */
export function dataDirOf(ctx = {}) {
  const option = ctx?.options?.dataDir;
  if (typeof option === 'string' && option.startsWith('/')) return option;
  const base = process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');
  return join(base, 'opencode', 'composer-plus');
}

/** A stable id of this installation: the same directory gives the same instance id. */
export function instanceIdOf(dir) {
  return createHash('sha256').update(dir).digest('hex').slice(0, 16);
}

// One store per data dir in this process: OpenCode sets the plugin up more than once
// (windows, locations) and loads a fresh module copy for each setup, so a module-local Map
// would not be shared and every setup after the first would fail on the writer lock (seen live:
// one process, three "loading plugin" entries, tools answering "locked by pid <own pid>").
// The registry therefore lives on globalThis under a Symbol.for key, which every copy in this
// realm shares. If a host ever isolates realms, the extra setups simply report the store as
// unavailable instead of double-opening it.
const stores = (globalThis[Symbol.for('composer-plus.pdos.stores')] ??= new Map()); // dir -> { store, refs }

function acquireStore(dir) {
  const existing = stores.get(dir);
  if (existing) {
    existing.refs += 1;
    return { store: existing.store, release: () => releaseStore(dir) };
  }
  const store = new PdosStore(join(dir, 'pdos'));
  store.open();
  stores.set(dir, { store, refs: 1 });
  return { store, release: () => releaseStore(dir) };
}

function releaseStore(dir) {
  const entry = stores.get(dir);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs > 0) return;
  stores.delete(dir);
  entry.store.close();
}

const INPUT = {
  create: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Short task title' },
      acceptance: { type: 'array', items: { type: 'string' }, description: 'Verifiable acceptance criteria' },
    },
    required: ['title'],
    additionalProperties: false,
  },
  transition: {
    type: 'object',
    properties: {
      taskId: { type: 'string' },
      to: { type: 'string', description: 'A PDOS task state, for example READY, RUNNING, VERIFYING, COMPLETED' },
      reason: { type: 'string' },
    },
    required: ['taskId', 'to'],
    additionalProperties: false,
  },
  list: {
    type: 'object',
    properties: {
      status: { type: 'string' },
      limit: { type: 'number' },
    },
    additionalProperties: false,
  },
};

// The RPC contract between the server part and the GUI part (opencode/src/gui.cjs carries a
// structurally identical copy; test/opencode-pdos.test.mjs fails when they drift). A plain
// object token works: the host registers and calls by its id and method schemas, as verified
// live against OpenCode 2.4.6 (`ctx.rpc.register` + `ctx.client.rpc(...).list(...)`).
export const PDOS_RPC = {
  id: PLUGIN_ID,
  methods: {
    list: {
      input: { type: 'object', properties: { status: { type: 'string' }, limit: { type: 'number' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                status: { type: 'string' },
                sessions: { type: 'array', items: { type: 'string' } },
              },
              required: ['id', 'title', 'status', 'sessions'],
              additionalProperties: false,
            },
          },
        },
        required: ['rev', 'tasks'],
        additionalProperties: false,
      },
    },
  },
  events: {},
};

export default {
  id: PLUGIN_ID,

  async setup(ctx) {
    const cleanups = [];
    const dir = dataDirOf(ctx);
    const instanceId = instanceIdOf(dir);
    let store = null;
    let release = null;
    let problem = null;
    try {
      ({ store, release } = acquireStore(dir));
      cleanups.push(() => release());
    } catch (error) {
      // A locked or corrupt store must not crash OpenCode: the tools report the reason instead.
      problem = String(error?.message ?? error).slice(0, 300);
      store = null; // a half-open store would throw a TypeError in the tools
    }

    const assertPermission = ctx?.permission?.assert?.bind(ctx.permission);
    const ask = async (context, action, resources) => {
      if (assertPermission === undefined) return; // an older OpenCode: its own tool gate still applies
      await assertPermission({
        sessionID: context?.sessionID,
        agent: context?.agent,
        ...(context?.id ? { source: { type: 'tool', messageID: context?.messageID, id: context.id } } : {}),
        action,
        resources,
      });
    };
    const operationId = (context, name) => `oc:${name}:${context?.id ?? randomUUID()}`;
    const answer = (value) => ({ content: JSON.stringify(value) });
    const refusal = (error) => ({ content: `Refused: ${error instanceof CommandError ? `${error.code}: ${error.message}` : String(error?.message ?? error)}` });
    const unavailable = () => answer({ error: 'the PDOS store is unavailable', reason: problem });
    const listTasks = (input) => {
      const limit = Math.min(Number.isSafeInteger(input?.limit) ? input.limit : 20, TASK_PAGE);
      const tasks = Object.values(store.state.tasks)
        .filter((task) => input?.status === undefined || task.status === input.status)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, limit)
        .map((task) => ({ id: task.id, title: task.title, status: task.status, sessions: (task.sessionRefs ?? []).map((ref) => `${ref.platform}:${ref.instanceId}:${ref.sessionId}`) }));
      return { rev: store.state.rev, tasks };
    };

    if (ctx?.tool?.transform !== undefined) {
      const registration = await ctx.tool.transform((editor) => {
        editor.namespace({ name: 'pdos', description: 'Persistent Composer Plus PDOS tasks of this machine' });
        editor.add({
          name: 'task_create',
          description: 'Create a PDOS task and link it to this session. Tasks outlive chats.',
          input: INPUT.create,
          execute: async (input, context) => {
            if (store === null) return unavailable();
            try {
              await ask(context, 'pdos.task.create', [String(input?.title ?? '')]);
              const created = store.execute({ operationId: operationId(context, 'create'), type: 'task.create', payload: { title: input?.title, acceptance: input?.acceptance } });
              if (typeof context?.sessionID === 'string' && context.sessionID !== '') {
                try {
                  store.execute({ operationId: `${operationId(context, 'create')}:link`, type: 'task.linkSessionRef', payload: { taskId: created.taskId, platform: 'opencode', instanceId, sessionId: context.sessionID } });
                } catch (error) {
                  if (!(error instanceof CommandError) || !/already linked/.test(error.message)) throw error;
                }
              }
              return answer({ ...created, platform: 'opencode', instanceId });
            } catch (error) {
              return refusal(error);
            }
          },
        });
        editor.add({
          name: 'task_list',
          description: 'List the PDOS tasks, newest first, optionally by state.',
          input: INPUT.list,
          execute: async (input, context) => {
            if (store === null) return unavailable();
            try {
              await ask(context, 'pdos.task.list', []);
              return answer(listTasks(input));
            } catch (error) {
              return refusal(error);
            }
          },
        });
        editor.add({
          name: 'task_transition',
          description: 'Move a PDOS task through its state machine. A completion needs a stored verification.',
          input: INPUT.transition,
          execute: async (input, context) => {
            if (store === null) return unavailable();
            try {
              await ask(context, 'pdos.task.transition', [String(input?.taskId ?? ''), String(input?.to ?? '')]);
              const result = store.execute({ operationId: operationId(context, 'transition'), type: 'task.transition', payload: { taskId: input?.taskId, to: input?.to, reason: input?.reason } });
              return answer(result);
            } catch (error) {
              return refusal(error);
            }
          },
        });
      });
      cleanups.push(() => registration?.dispose?.());
    }

    // The GUI panel reads tasks through this RPC. Older hosts without ctx.rpc keep the tools;
    // a failed registration must not take the tools down with it.
    if (ctx?.rpc?.register !== undefined) {
      try {
        const registration = await ctx.rpc.register(PDOS_RPC, {
          list: async (input) => {
            if (store === null) throw new Error(problem ?? 'the PDOS store is unavailable');
            return listTasks(input);
          },
        });
        cleanups.push(() => registration?.dispose?.());
      } catch { /* no GUI on this host; the tools still work */ }
    }

    return () => {
      for (const off of cleanups.reverse()) {
        try { off?.(); } catch { /* one failed cleanup must not stop the rest */ }
      }
    };
  },
};
