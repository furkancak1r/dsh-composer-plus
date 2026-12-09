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
import { takeLease } from './pdos/engine/leases.mjs';
import { planTick } from './pdos/engine/reconciler.mjs';
import { decideRecovery } from './pdos/engine/recovery.mjs';
import { evaluateGuards, parseBlockedOptions, parseProtectOptions, PROTECT_DEFAULTS } from './guards.mjs';
import { PrivacyVault, safeSessionKey } from './privacy.mjs';
import { backupStore } from './pdos/store/paths.mjs';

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
  verify: {
    type: 'object',
    properties: {
      taskId: { type: 'string' },
      result: { type: 'string', description: 'PASS, FAIL or MANUAL' },
      checks: {
        type: 'array',
        description: 'Stored checks, each {name, result: PASS|FAIL|SKIP|REFUSED}',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            result: { type: 'string' },
            command: { type: 'string' },
            exitCode: { type: 'number' },
          },
          required: ['name', 'result'],
          additionalProperties: false,
        },
      },
    },
    required: ['taskId', 'result', 'checks'],
    additionalProperties: false,
  },
  idea: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The idea, in one or two sentences' },
      source: { type: 'string', description: 'Where it came from, for example chat, panel or review' },
    },
    required: ['text'],
    additionalProperties: false,
  },
  memory: {
    type: 'object',
    properties: {
      scope: { type: 'string', description: 'global, project or chat' },
      text: { type: 'string', description: 'The memory note text' },
      projectId: { type: 'string' },
      sessionId: { type: 'string', description: 'Required for chat scope: a ses_ session id' },
      source: { type: 'string', description: 'manual, suggested, import or other' },
    },
    required: ['scope', 'text'],
    additionalProperties: false,
  },
};

const TASK_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'string' },
    sessions: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'title', 'status', 'sessions'],
  additionalProperties: false,
};
const TASK_DETAIL = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    description: { type: ['string', 'null'] },
    status: { type: 'string' },
    priority: { type: 'string' },
    projectId: { type: ['string', 'null'] },
    acceptance: { type: 'array', items: { type: 'string' } },
    sessions: { type: 'array', items: { type: 'string' } },
    verificationResult: { type: ['string', 'null'] },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'title', 'description', 'status', 'priority', 'projectId', 'acceptance', 'sessions', 'verificationResult', 'createdAt', 'updatedAt'],
  additionalProperties: false,
};
const IDEA_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    text: { type: 'string' },
    source: { type: 'string' },
    triage: { type: 'string' },
    createdAt: { type: 'number' },
  },
  required: ['id', 'text', 'source', 'triage', 'createdAt'],
  additionalProperties: false,
};
const MEMORY_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    scope: { type: 'string' },
    text: { type: 'string' },
    source: { type: 'string' },
    projectId: { type: ['string', 'null'] },
    sessionId: { type: ['string', 'null'] },
    staleAt: { type: ['number', 'null'] },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'scope', 'text', 'source', 'projectId', 'sessionId', 'staleAt', 'createdAt', 'updatedAt'],
  additionalProperties: false,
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
          tasks: { type: 'array', items: TASK_ITEM },
        },
        required: ['rev', 'tasks'],
        additionalProperties: false,
      },
    },
    get: {
      input: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'], additionalProperties: false },
      output: { type: 'object', properties: { task: TASK_DETAIL }, required: ['task'], additionalProperties: false },
    },
    create: {
      input: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          acceptance: { type: 'array', items: { type: 'string' } },
        },
        required: ['title'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'], additionalProperties: false },
    },
    transition: {
      input: {
        type: 'object',
        properties: {
          taskId: { type: 'string' },
          to: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['taskId', 'to'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: { taskId: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } },
        required: ['taskId', 'from', 'to'],
        additionalProperties: false,
      },
    },
    verify: {
      input: {
        type: 'object',
        properties: {
          taskId: { type: 'string' },
          result: { type: 'string' },
          checks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                result: { type: 'string' },
                command: { type: 'string' },
                exitCode: { type: 'number' },
              },
              required: ['name', 'result'],
              additionalProperties: false,
            },
          },
        },
        required: ['taskId', 'result', 'checks'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { taskId: { type: 'string' }, result: { type: 'string' } }, required: ['taskId', 'result'], additionalProperties: false },
    },
    ideas: {
      input: { type: 'object', properties: { triage: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          ideas: { type: 'array', items: IDEA_ITEM },
        },
        required: ['rev', 'ideas'],
        additionalProperties: false,
      },
    },
    ideaCapture: {
      input: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          source: { type: 'string' },
        },
        required: ['text'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { ideaId: { type: 'string' } }, required: ['ideaId'], additionalProperties: false },
    },
    ideaTriage: {
      input: {
        type: 'object',
        properties: {
          ideaId: { type: 'string' },
          triage: { type: 'string' },
        },
        required: ['ideaId', 'triage'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: { ideaId: { type: 'string' }, triage: { type: 'string' } },
        required: ['ideaId', 'triage'],
        additionalProperties: false,
      },
    },
    memoryList: {
      input: { type: 'object', properties: { scope: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          memories: { type: 'array', items: MEMORY_ITEM },
        },
        required: ['rev', 'memories'],
        additionalProperties: false,
      },
    },
    memoryPut: {
      input: {
        type: 'object',
        properties: {
          scope: { type: 'string' },
          text: { type: 'string' },
          projectId: { type: 'string' },
          sessionId: { type: 'string' },
          source: { type: 'string' },
          staleAt: { type: 'number' },
        },
        required: ['scope', 'text'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
    },
    memoryRemove: {
      input: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
      output: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
    },
    backup: {
      input: { type: 'object', additionalProperties: false },
      output: { type: 'object', properties: { path: { type: ['string', 'null'] } }, required: ['path'], additionalProperties: false },
    },
    status: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          tasks: { type: 'number' },
          ideas: { type: 'number' },
          memories: { type: 'number' },
          instanceId: { type: 'string' },
          platform: { type: 'string' },
        },
        required: ['rev', 'tasks', 'ideas', 'memories', 'instanceId', 'platform'],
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
    const sessionsOf = (task) => (task.sessionRefs ?? []).map((ref) => `${ref.platform}:${ref.instanceId}:${ref.sessionId}`);
    const taskView = (task) => ({ id: task.id, title: task.title, status: task.status, sessions: sessionsOf(task) });
    const taskDetail = (task) => ({
      id: task.id,
      title: task.title,
      description: task.description ?? null,
      status: task.status,
      priority: task.priority ?? 'P2',
      projectId: task.projectId ?? null,
      acceptance: task.acceptance ?? [],
      sessions: sessionsOf(task),
      verificationResult: task.verificationResult?.result ?? null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    });
    const ideaView = (idea) => ({ id: idea.id, text: idea.text, source: idea.source, triage: idea.triage, createdAt: idea.createdAt });
    const requireStore = () => {
      if (store === null) throw new Error(problem ?? 'the PDOS store is unavailable');
      return store;
    };
    const writeCommand = async (context, action, resources, type, payload) => {
      await ask(context, action, resources);
      return requireStore().execute({ operationId: operationId(context, action), type, payload });
    };
    // RUNNING needs a lease (core state machine). Acquire one here, fenced by a generation
    // that grows from the last lease this task ever held (transition evidence in the log, or
    // its latest execution record), so an older writer loses its writes.
    const leaseFor = (taskId) => {
      const ownerId = `opencode:${instanceId}`;
      if (store === null) return takeLease(undefined, ownerId, Date.now());
      let previous = null;
      try {
        const events = store.log.readAll();
        for (let i = events.length - 1; i >= 0; i--) {
          const event = events[i];
          if (event.type === 'task.transitioned' && event.payload?.taskId === taskId && event.payload?.evidence?.lease) {
            previous = event.payload.evidence.lease;
            break;
          }
        }
      } catch { /* fall through to executions / generation 1 */ }
      const executions = Object.values(store.state.executions ?? {}).filter((entry) => entry.taskId === taskId);
      executions.sort((a, b) => (b.attempt ?? 0) - (a.attempt ?? 0));
      if (executions[0]?.lease && (!previous || executions[0].lease.generation > previous.generation)) previous = executions[0].lease;
      return takeLease(previous, ownerId, Date.now());
    };
    const transitionPayload = (input) => ({
      taskId: input?.taskId,
      to: input?.to,
      reason: input?.reason,
      ...(input?.to === 'RUNNING' ? { evidence: { lease: leaseFor(input.taskId) } } : {}),
    });
    // A transition plus its execution record: entering RUNNING opens an execution (attempt
    // grows per task, lease from the transition evidence), leaving RUNNING closes the open
    // one. Records are observability for the reconciler; a failed record append never
    // rolls back the transition that already succeeded.
    const transitionWithExecution = async (context, action, resources, input, options = {}) => {
      if (!options.skipAsk) await ask(context, action, resources);
      const st = requireStore();
      const from = st.state.tasks[input?.taskId]?.status;
      const payload = transitionPayload(input);
      const result = st.execute({ operationId: operationId(context, action), type: 'task.transition', payload });
      try {
        if (input?.to === 'RUNNING') {
          const attempt = Object.values(st.state.executions ?? {}).filter((entry) => entry.taskId === input.taskId).length + 1;
          st.appendEvent({
            type: 'execution.started',
            correlationId: operationId(context, action),
            payload: {
              execution: {
                id: st.ids('execution'),
                taskId: input.taskId,
                root: locationDir ?? '/',
                workerId: `opencode:${instanceId}`,
                attempt,
                lease: payload.evidence.lease,
                startedAt: Date.now(),
                ...(options.sessionId ? { sessionId: options.sessionId } : {}),
              },
            },
          });
        } else if (from === 'RUNNING') {
          const open = Object.values(st.state.executions ?? {})
            .filter((entry) => entry.taskId === input.taskId && !entry.endedAt)
            .sort((a, b) => (b.attempt ?? 0) - (a.attempt ?? 0))[0];
          if (open) {
            st.appendEvent({
              type: 'execution.ended',
              correlationId: operationId(context, action),
              payload: { executionId: open.id, reason: input?.to ?? null },
            });
          }
        }
      } catch { /* the transition stands; the record is best-effort */ }
      return result;
    };
    const listTasks = (input) => {
      const limit = Math.min(Number.isSafeInteger(input?.limit) ? input.limit : 20, TASK_PAGE);
      const tasks = Object.values(store.state.tasks)
        .filter((task) => input?.status === undefined || task.status === input.status)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, limit)
        .map(taskView);
      return { rev: store.state.rev, tasks };
    };
    const listIdeas = (input) => {
      const ideas = Object.values(store.state.ideas ?? {})
        .filter((idea) => input?.triage === undefined || idea.triage === input.triage)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, TASK_PAGE)
        .map(ideaView);
      return { rev: store.state.rev, ideas };
    };
    const memoryView = (memory) => ({
      id: memory.id,
      scope: memory.scope,
      text: memory.text,
      source: memory.source,
      projectId: memory.projectId ?? null,
      sessionId: memory.sessionId ?? null,
      staleAt: memory.staleAt ?? null,
      createdAt: memory.createdAt,
      updatedAt: memory.updatedAt,
    });
    const listMemories = (input) => {
      const memories = Object.values(store.state.memories ?? {})
        .filter((memory) => input?.scope === undefined || memory.scope === input.scope)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, TASK_PAGE)
        .map(memoryView);
      return { rev: store.state.rev, memories };
    };
    // Context packet: global memories, this session's chat memories, and memories of the
    // project this plugin instance's location belongs to (matched by project roots against
    // the location directory), newest first, budget-capped.
    const MEMORY_ENTRY_KEY = 'pdos-memory';
    const locationDir = ctx.location?.project?.canonical ?? ctx.location?.directory ?? null;
    const memoryPacket = (sessionID) => {
      if (store === null) return null;
      const projectId = locationDir
        ? Object.values(store.state.projects ?? {}).find((project) => (project.roots ?? []).some((root) => root === locationDir || locationDir.startsWith(`${root}/`)))?.id
        : undefined;
      const relevant = Object.values(store.state.memories ?? {})
        .filter((memory) => memory.scope === 'global'
          || (memory.scope === 'chat' && memory.sessionId === sessionID)
          || (memory.scope === 'project' && projectId !== undefined && memory.projectId === projectId))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      if (relevant.length === 0) return null;
      const lines = [];
      let total = 0;
      for (const memory of relevant) {
        const line = `- [${memory.scope}] ${String(memory.text).slice(0, 500)}`;
        if (total + line.length > 4000) break;
        lines.push(line);
        total += line.length;
      }
      return lines.length ? `PDOS memory (context packet):\n${lines.join('\n')}` : null;
    };
    const syncMemoryEntry = async (sessionID) => {
      if (!sessionID || store === null || typeof ctx.session?.instructions?.entry?.put !== 'function') return;
      try {
        const packet = memoryPacket(sessionID);
        if (packet) await ctx.session.instructions.entry.put({ sessionID, key: MEMORY_ENTRY_KEY, value: packet });
        else await ctx.session.instructions.entry.remove({ sessionID, key: MEMORY_ENTRY_KEY });
      } catch { /* context entries are best-effort, never a reason to fail a prompt or tool */ }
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
              const result = await transitionWithExecution(context, 'pdos.task.transition', [String(input?.taskId ?? ''), String(input?.to ?? '')], input);
              return answer(result);
            } catch (error) {
              return refusal(error);
            }
          },
        });
        editor.add({
          name: 'task_verify',
          description: 'Store a verification result with named checks on a running, verifying or waiting task. A PASS allows completion.',
          input: INPUT.verify,
          execute: async (input, context) => {
            if (store === null) return unavailable();
            try {
              const result = await writeCommand(context, 'pdos.task.verify', [String(input?.taskId ?? ''), String(input?.result ?? '')], 'task.verify', {
                taskId: input?.taskId,
                verification: { result: input?.result, checks: input?.checks },
              });
              return answer(result);
            } catch (error) {
              return refusal(error);
            }
          },
        });
        editor.add({
          name: 'idea_capture',
          description: 'Capture an idea into the PDOS inbox. Ideas are triaged later, never executed directly.',
          input: INPUT.idea,
          execute: async (input, context) => {
            if (store === null) return unavailable();
            try {
              const result = await writeCommand(context, 'pdos.idea.capture', [String(input?.text ?? '').slice(0, 80)], 'idea.capture', {
                text: input?.text,
                source: input?.source ?? 'other',
              });
              return answer(result);
            } catch (error) {
              return refusal(error);
            }
          },
        });
        editor.add({
          name: 'backup_create',
          description: 'Back up the PDOS store (event log and snapshot) into a timestamped folder beside it.',
          input: { type: 'object', properties: {}, additionalProperties: false },
          execute: async (_input, context) => {
            if (store === null) return unavailable();
            try {
              await ask(context, 'pdos.backup.create', []);
              return answer({ path: backupStore(join(dir, 'pdos')) ?? null });
            } catch (error) {
              return refusal(error);
            }
          },
        });
        editor.add({
          name: 'memory_put',
          description: 'Save a PDOS memory note (global, project or chat scope). Chat scope needs a session id.',
          input: INPUT.memory,
          execute: async (input, context) => {
            if (store === null) return unavailable();
            try {
              const result = await writeCommand(context, 'pdos.memory.put', [String(input?.scope ?? ''), String(input?.text ?? '').slice(0, 80)], 'memory.put', {
                memory: {
                  scope: input?.scope,
                  text: input?.text,
                  projectId: input?.projectId,
                  sessionId: input?.sessionId,
                  source: input?.source,
                },
              });
              await syncMemoryEntry(context?.sessionID);
              return answer(result);
            } catch (error) {
              return refusal(error);
            }
          },
        });
      });
      cleanups.push(() => registration?.dispose?.());
    }

    // The GUI panel reads and writes tasks and ideas through this RPC. Older hosts without
    // ctx.rpc keep the tools; a failed registration must not take the tools down with it.
    if (ctx?.rpc?.register !== undefined) {
      try {
        const rpcWrite = (context, action, resources, type, payload) => writeCommand(context, action, resources, type, payload);
        const registration = await ctx.rpc.register(PDOS_RPC, {
          list: async (input) => { requireStore(); return listTasks(input); },
          get: async (input) => {
            const task = requireStore().state.tasks[input?.taskId];
            if (!task) throw new Error(`no task ${input?.taskId}`);
            return { task: taskDetail(task) };
          },
          create: async (input, context) => rpcWrite(context, 'pdos.task.create', [String(input?.title ?? '')], 'task.create', { title: input?.title, acceptance: input?.acceptance }),
          transition: async (input, context) => transitionWithExecution(context, 'pdos.task.transition', [String(input?.taskId ?? ''), String(input?.to ?? '')], input),
          verify: async (input, context) => rpcWrite(context, 'pdos.task.verify', [String(input?.taskId ?? ''), String(input?.result ?? '')], 'task.verify', { taskId: input?.taskId, verification: { result: input?.result, checks: input?.checks } }),
          ideas: async (input) => { requireStore(); return listIdeas(input); },
          ideaCapture: async (input, context) => rpcWrite(context, 'pdos.idea.capture', [String(input?.text ?? '').slice(0, 80)], 'idea.capture', { text: input?.text, source: input?.source ?? 'other' }),
          ideaTriage: async (input, context) => rpcWrite(context, 'pdos.idea.triage', [String(input?.ideaId ?? ''), String(input?.triage ?? '')], 'idea.triage', { ideaId: input?.ideaId, triage: input?.triage }),
          memoryList: async (input) => { requireStore(); return listMemories(input); },
          memoryPut: async (input, context) => {
            const result = await rpcWrite(context, 'pdos.memory.put', [String(input?.scope ?? ''), String(input?.text ?? '').slice(0, 80)], 'memory.put', {
              memory: {
                scope: input?.scope,
                text: input?.text,
                projectId: input?.projectId,
                sessionId: input?.sessionId,
                source: input?.source,
                staleAt: input?.staleAt,
              },
            });
            await syncMemoryEntry(context?.sessionID);
            return result;
          },
          memoryRemove: async (input, context) => {
            const result = await rpcWrite(context, 'pdos.memory.remove', [String(input?.memoryId ?? '')], 'memory.remove', { memoryId: input?.memoryId });
            await syncMemoryEntry(context?.sessionID);
            return result;
          },
          backup: async (_input, context) => {
            await ask(context, 'pdos.backup.create', []);
            requireStore();
            return { path: backupStore(join(dir, 'pdos')) ?? null };
          },
          status: async () => {
            const state = requireStore().state;
            return { rev: state.rev, tasks: Object.keys(state.tasks).length, ideas: Object.keys(state.ideas ?? {}).length, memories: Object.keys(state.memories ?? {}).length, instanceId, platform: 'opencode' };
          },
        });
        cleanups.push(() => registration?.dispose?.());
      } catch { /* no GUI on this host; the tools still work */ }
    }

    // Keep each session's pdos-memory instructions entry current at prompt admission, and
    // mask personal data in the prompt text with that session's privacy vault (file-backed
    // under the data dir, so masks are consistent across plugin copies and restarts). The
    // masked text becomes the persisted user input - originals live only in the vault file.
    // Attachments are not masked yet; responses are not unmasked yet (documented limits).
    // Opt out with plugin option privacy:false. The entry is announced at the next step
    // boundary without a prompt turn, and putting the same key again is idempotent.
    const vaults = new Map();
    const vaultFor = (sessionID) => {
      let vault = vaults.get(sessionID);
      if (!vault) {
        vault = new PrivacyVault(join(dir, 'privacy', `${safeSessionKey(sessionID)}.json`), sessionID);
        vaults.set(sessionID, vault);
        if (vaults.size > 100) vaults.delete(vaults.keys().next().value);
      }
      return vault;
    };
    if (typeof ctx.session?.hook === 'function') {
      try {
        const registration = await ctx.session.hook('prompt', async (event) => {
          try {
            const sessionID = event?.sessionID ?? event?.session?.id;
            await syncMemoryEntry(sessionID);
            const text = event?.prompt?.text;
            if (ctx.options?.privacy !== false && sessionID && typeof text === 'string' && text) {
              const { maskedText } = vaultFor(sessionID).mask(text);
              if (maskedText !== text) event.prompt.text = maskedText;
            }
          } catch { /* a hook must never break prompt admission */ }
        });
        cleanups.push(() => registration?.dispose?.());
      } catch { /* no prompt hook on this host; memory tools still work */ }
    }

    // Permission guards (protected files + blocked commands), evaluated after the host's own
    // rules and before the action runs. Options: protectedPatterns (strings or
    // {pattern,mode}; absent -> dsh defaults .env*/*.pem/*.key, [] disables) and blockedRules
    // (strings are block rules, or {rule,mode}). Native rules stay authoritative: this hook
    // only escalates allow->ask or allow/ask->deny, never the reverse.
    if (typeof ctx.permission?.hook === 'function') {
      const guardPatterns = parseProtectOptions(ctx.options?.protectedPatterns) ?? PROTECT_DEFAULTS.map((p) => ({ ...p }));
      const guardRules = parseBlockedOptions(ctx.options?.blockedRules);
      try {
        const registration = await ctx.permission.hook('evaluate', async (event) => {
          try {
            const verdict = evaluateGuards(event, { patterns: guardPatterns, rules: guardRules, cwd: locationDir });
            if (verdict?.effect === 'deny') {
              event.effect = 'deny';
              event.message = verdict.message;
            } else if (verdict?.effect === 'ask' && event.effect !== 'deny') {
              event.effect = 'ask';
              event.message = verdict.message;
            }
          } catch { /* guard code is defensive by design; a bug must not brick permissions */ }
        });
        cleanups.push(() => registration?.dispose?.());
      } catch { /* no permission hook on this host; native rules still apply */ }
    }

    // Executor tick: the reconciler decides, this adapter acts. Recovery settles expired
    // leases through the recovery table; starts create a native session only at autonomy >= 3
    // (planTick's gate - below it the engine only proposes, the user starts by hand). The tick
    // runs once at setup (crash recovery) and then every 30s; failures are per-action, so one
    // bad action never stops the tick or the plugin. ponytail: recovery facts are liveness
    // only (no turn/external/workspace probes yet) - decisions stay conservative.
    let ticking = false;
    const sessionBusy = async (sessionID) => {
      try {
        const session = await ctx.session.get({ sessionID });
        const status = session?.status?.type ?? session?.status;
        return status === 'busy';
      } catch {
        return false;
      }
    };
    const applyTickAction = async (action) => {
      if (store === null) return;
      if (action.action === 'recover') {
        const execution = store.state.executions?.[action.executionId];
        if (!execution) return;
        const sessionLive = execution.sessionId ? await sessionBusy(execution.sessionId) : false;
        const decision = decideRecovery({ leaseExpired: true, facts: { sessionLive } });
        if (decision.action === 'reattach') {
          const lease = takeLease(execution.lease, `opencode:${instanceId}`, Date.now());
          store.appendEvent({ type: 'execution.ended', payload: { executionId: execution.id, reason: 'lease renewed' } });
          store.appendEvent({
            type: 'execution.started',
            payload: {
              execution: {
                id: store.ids('execution'),
                taskId: execution.taskId,
                root: execution.root,
                workerId: `opencode:${instanceId}`,
                attempt: (execution.attempt ?? 0) + 1,
                lease,
                startedAt: Date.now(),
                sessionId: execution.sessionId,
              },
            },
          });
        } else if (decision.action === 'verify') {
          await transitionWithExecution({}, '', [], { taskId: action.taskId, to: 'VERIFYING', reason: decision.reason }, { skipAsk: true });
        } else if (decision.action === 'unknown') {
          await transitionWithExecution({}, '', [], { taskId: action.taskId, to: 'WAITING_USER', reason: decision.reason }, { skipAsk: true });
        } else if (decision.action === 'retry') {
          await transitionWithExecution({}, '', [], { taskId: action.taskId, to: 'NEEDS_REVISION', reason: decision.reason }, { skipAsk: true });
        }
        return;
      }
      if (action.action === 'start') {
        if (typeof ctx.session?.create !== 'function' || typeof ctx.session?.prompt !== 'function') return;
        const task = store.state.tasks[action.taskId];
        if (!task || task.status !== 'READY') return;
        const created = await ctx.session.create({ title: `PDOS: ${task.title}` });
        const sessionID = created?.id ?? created?.sessionID;
        if (!sessionID) return;
        try {
          store.execute({
            operationId: `oc:tick:link:${task.id}:${sessionID}`,
            type: 'task.linkSessionRef',
            payload: { taskId: task.id, platform: 'opencode', instanceId, sessionId: sessionID },
          });
        } catch { /* already linked on a retry tick */ }
        await transitionWithExecution({}, '', [], { taskId: task.id, to: 'RUNNING' }, { skipAsk: true, sessionId: sessionID });
        try {
          const acceptance = (task.acceptance ?? []).join('; ') || '(none given)';
          await ctx.session.prompt({
            sessionID,
            text: `Work on PDOS task ${task.id}: ${task.title}\nAcceptance: ${acceptance}\nWhen done, store your checks with task_verify, move the task with task_transition, and report what you verified.`,
          });
        } catch {
          try {
            await transitionWithExecution({}, '', [], { taskId: task.id, to: 'PAUSED', reason: 'executor prompt failed' }, { skipAsk: true });
          } catch { /* the next tick recovers the expired lease */ }
        }
      }
      // 'verify' and 'wait' actions need the agent/human: the tools and panel already do them.
    };
    const tick = async () => {
      if (store === null || ticking) return;
      ticking = true;
      try {
        const actions = planTick(store.state, {
          now: Date.now(),
          ownerId: `opencode:${instanceId}`,
          autonomyOf: (task) => task.autonomy ?? store.state.projects?.[task.projectId]?.autonomy ?? 2,
        });
        for (const action of actions) {
          try {
            await applyTickAction(action);
          } catch { /* one failed action never stops the tick */ }
        }
      } catch { /* a failed tick retries on the next interval */ } finally {
        ticking = false;
      }
    };
    void tick();
    const tickTimer = setInterval(() => { void tick(); }, 30_000);
    tickTimer.unref?.();
    cleanups.push(() => clearInterval(tickTimer));

    return () => {
      for (const off of cleanups.reverse()) {
        try { off?.(); } catch { /* one failed cleanup must not stop the rest */ }
      }
    };
  },
};
