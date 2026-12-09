// GUI part of Composer Plus / PDOS for OpenCode Desktop: a side panel with the PDOS tasks
// (create, detail, transitions, verification) and the idea inbox, plus the + menu entry that
// opens it. Prebuilt CommonJS by design: the host evaluates this one file in every window
// (setup) and in the main process (main), and `@opencode/plugin/gui` is provided by the host
// at runtime, so no bundler or GUI framework dependency is needed in this repo. Render
// returns plain DOM elements; the host mounts JSX.Element values the same way. Everything
// goes through the server part RPC (PDOS_RPC below, a structurally identical copy of the
// token in src/index.mjs; the test fails on drift).
// ponytail: DOM rendering instead of Solid components (no build step); execution records
// (execution.started) are not written yet - the lease lives in transition evidence until the
// executor adapter increment owns execution records.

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

const PDOS_RPC = {
  id: 'composer-plus.pdos',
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

// Curated panel actions: every target is a valid edge in the core state machine. RUNNING is
// offered where the edge exists; the server part attaches a fresh lease as transition
// evidence (see leaseFor in src/index.mjs), so panels and tools share one fencing rule.
// COMPLETED is added only for a VERIFYING task with a stored PASS.
const ACTIONS = {
  IDEA: ['BACKLOG', 'ARCHIVED'],
  BACKLOG: ['READY', 'IDEA'],
  READY: ['RUNNING', 'BACKLOG', 'BLOCKED', 'CANCELLED'],
  PLANNING: ['READY', 'BLOCKED', 'CANCELLED'],
  WAITING_DEPENDENCY: ['READY', 'BLOCKED', 'CANCELLED'],
  WAITING_RESOURCE: ['READY', 'BLOCKED', 'CANCELLED'],
  RUNNING: ['VERIFYING', 'PAUSED', 'WAITING_USER'],
  PAUSED: ['RUNNING', 'BLOCKED', 'CANCELLED'],
  WAITING_USER: ['RUNNING', 'PAUSED', 'CANCELLED'],
  WAITING_APPROVAL: ['RUNNING', 'PAUSED', 'BLOCKED', 'CANCELLED'],
  BLOCKED: ['READY', 'CANCELLED'],
  VERIFYING: ['NEEDS_REVISION'],
  NEEDS_REVISION: ['READY'],
  COMPLETED: ['ARCHIVED'],
  FAILED: ['READY', 'ARCHIVED'],
  CANCELLED: ['ARCHIVED'],
  ARCHIVED: [],
};
const VERIFIABLE = ['RUNNING', 'VERIFYING', 'WAITING_USER'];

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function clear(node) {
  if (typeof node.replaceChildren === 'function') node.replaceChildren();
  else node.textContent = '';
}

function renderPanel(ctx) {
  const rpc = () => ctx.client.rpc(PDOS_RPC);
  const root = el('div');
  root.style.padding = '12px';

  const heading = el('div', 'PDOS tasks');
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  root.appendChild(heading);

  const errorLine = el('div', '');
  errorLine.style.color = 'red';
  root.appendChild(errorLine);

  const todayHeading = el('div', 'Today');
  todayHeading.style.fontWeight = '600';
  todayHeading.style.marginTop = '12px';
  root.appendChild(todayHeading);
  const todayBox = el('div');
  root.appendChild(todayBox);

  const newTaskRow = el('div');
  const taskInput = el('input');
  taskInput.placeholder = 'New task title';
  newTaskRow.appendChild(taskInput);
  const taskButton = el('button', 'Add task');
  newTaskRow.appendChild(taskButton);
  root.appendChild(newTaskRow);

  const tasksBox = el('div');
  root.appendChild(tasksBox);

  const ideasHeading = el('div', 'Ideas');
  ideasHeading.style.fontWeight = '600';
  ideasHeading.style.marginTop = '16px';
  root.appendChild(ideasHeading);

  const newIdeaRow = el('div');
  const ideaInput = el('input');
  ideaInput.placeholder = 'New idea';
  newIdeaRow.appendChild(ideaInput);
  const ideaButton = el('button', 'Add idea');
  newIdeaRow.appendChild(ideaButton);
  root.appendChild(newIdeaRow);

  const ideasBox = el('div');
  root.appendChild(ideasBox);

  const memoryHeading = el('div', 'Memory');
  memoryHeading.style.fontWeight = '600';
  memoryHeading.style.marginTop = '16px';
  root.appendChild(memoryHeading);

  const newMemoryRow = el('div');
  const memoryInput = el('input');
  memoryInput.placeholder = 'New memory (global)';
  newMemoryRow.appendChild(memoryInput);
  const memoryButton = el('button', 'Add memory');
  newMemoryRow.appendChild(memoryButton);
  root.appendChild(newMemoryRow);

  const memoriesBox = el('div');
  root.appendChild(memoriesBox);

  const note = el('div', 'RUNNING acquires a fresh lease from the server part (generation-fenced).');
  note.style.marginTop = '12px';
  note.style.opacity = '0.7';
  root.appendChild(note);

  const showError = (error) => {
    errorLine.textContent = error ? `Unavailable: ${error?.message ?? error}` : '';
  };

  const refresh = async () => {
    try {
      const [taskResult, ideaResult, memoryResult] = await Promise.all([rpc().list({ limit: 50 }), rpc().ideas({}), rpc().memoryList({})]);
      showError(null);
      renderToday(taskResult?.tasks ?? []);
      renderTasks(taskResult?.tasks ?? []);
      renderIdeas(ideaResult?.ideas ?? []);
      renderMemories(memoryResult?.memories ?? []);
    } catch (error) {
      showError(error);
    }
  };

  const act = async (run) => {
    try {
      showError(null);
      await run();
      await refresh();
    } catch (error) {
      showError(error);
    }
  };

  const ATTENTION = ['WAITING_USER', 'WAITING_APPROVAL', 'BLOCKED', 'VERIFYING', 'NEEDS_REVISION'];

  function renderToday(tasks) {
    clear(todayBox);
    const attention = tasks.filter((task) => ATTENTION.includes(task.status));
    const ready = tasks.filter((task) => task.status === 'READY');
    const lines = [...attention, ...ready].slice(0, 5);
    if (lines.length === 0) {
      todayBox.appendChild(el('div', 'Nothing needs attention.'));
      return;
    }
    for (const task of lines) todayBox.appendChild(el('div', `${task.title} — ${task.status}`));
  }

  function renderTasks(tasks) {
    clear(tasksBox);
    if (tasks.length === 0) {
      tasksBox.appendChild(el('div', 'No tasks yet.'));
      return;
    }
    for (const task of tasks) {
      const row = el('div');
      row.style.marginTop = '10px';
      const titleButton = el('button', task.title);
      titleButton.style.fontWeight = '600';
      row.appendChild(titleButton);
      row.appendChild(el('span', ` — ${task.status}`));
      const detail = el('div', '');
      titleButton.onclick = async () => {
        if (detail.textContent) {
          detail.textContent = '';
          return;
        }
        try {
          showError(null);
          const { task: full } = await rpc().get({ taskId: task.id });
          const lines = [
            full.description || '(no description)',
            `Priority ${full.priority} · Verification ${full.verificationResult ?? 'none'}`,
            full.acceptance?.length ? `Acceptance: ${full.acceptance.join('; ')}` : 'Acceptance: none',
            full.sessions?.length ? `Sessions: ${full.sessions.join(', ')}` : 'Sessions: none',
            full.id,
          ];
          detail.textContent = lines.join('\n');
          detail.style.whiteSpace = 'pre-line';
        } catch (error) {
          showError(error);
        }
      };
      row.appendChild(detail);
      const actions = [...(ACTIONS[task.status] ?? [])];
      if (task.status === 'VERIFYING' && task.verificationResult === 'PASS') actions.push('COMPLETED');
      for (const to of actions) {
        const button = el('button', to);
        button.onclick = () => act(() => rpc().transition({ taskId: task.id, to }));
        row.appendChild(button);
      }
      if (VERIFIABLE.includes(task.status)) {
        const verifyButton = el('button', 'Verify PASS');
        verifyButton.onclick = () => act(() => rpc().verify({
          taskId: task.id,
          result: 'PASS',
          checks: [{ name: 'panel check', result: 'PASS' }],
        }));
        row.appendChild(verifyButton);
      }
      tasksBox.appendChild(row);
    }
  }

  function renderIdeas(ideas) {
    clear(ideasBox);
    if (ideas.length === 0) {
      ideasBox.appendChild(el('div', 'No ideas yet.'));
      return;
    }
    for (const idea of ideas) {
      const row = el('div');
      row.style.marginTop = '8px';
      row.appendChild(el('span', `${idea.text} — ${idea.triage}`));
      if (idea.triage === 'NEW') {
        for (const triage of ['ACCEPTED', 'DEFERRED', 'ARCHIVED']) {
          const button = el('button', triage);
          button.onclick = () => act(() => rpc().ideaTriage({ ideaId: idea.id, triage }));
          row.appendChild(button);
        }
      }
      ideasBox.appendChild(row);
    }
  }

  function renderMemories(memories) {
    clear(memoriesBox);
    if (memories.length === 0) {
      memoriesBox.appendChild(el('div', 'No memories yet.'));
      return;
    }
    for (const memory of memories) {
      const row = el('div');
      row.style.marginTop = '8px';
      row.appendChild(el('span', `${memory.text} — ${memory.scope}`));
      const button = el('button', 'Delete');
      button.onclick = () => act(() => rpc().memoryRemove({ memoryId: memory.id }));
      row.appendChild(button);
      memoriesBox.appendChild(row);
    }
  }

  taskButton.onclick = () => {
    const title = String(taskInput.value ?? '').trim();
    if (!title) return;
    act(async () => {
      await rpc().create({ title });
      taskInput.value = '';
    });
  };
  ideaButton.onclick = () => {
    const text = String(ideaInput.value ?? '').trim();
    if (!text) return;
    act(async () => {
      await rpc().ideaCapture({ text, source: 'other' });
      ideaInput.value = '';
    });
  };
  memoryButton.onclick = () => {
    const text = String(memoryInput.value ?? '').trim();
    if (!text) return;
    act(async () => {
      await rpc().memoryPut({ scope: 'global', text });
      memoryInput.value = '';
    });
  };

  void refresh();
  return root;
}

// Damon-like assistant: a logical assistant over native sessions. The panel sends the user's
// text to a dedicated assistant session (created lazily, reused afterwards); that session has
// the same PDOS tools and receives the pdos-memory packet through the prompt hook, like any
// other session in this location. Replies land in the assistant session itself - the panel is
// the composer, not a second chat runtime. ponytail: one reused assistant session per window
// module copy; a named/described Damon session registry is future work.
let assistantSessionID = null;

function renderAssistant(ctx) {
  const root = el('div');
  root.style.padding = '12px';
  const heading = el('div', 'Assistant (Damon)');
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  root.appendChild(heading);
  const intro = el('div', 'Ask about your tasks, ideas and memory. The assistant runs in its own native session with the PDOS tools; open that session to read its replies.');
  intro.style.opacity = '0.8';
  root.appendChild(intro);
  const errorLine = el('div', '');
  errorLine.style.color = 'red';
  root.appendChild(errorLine);
  const row = el('div');
  const input = el('input');
  input.placeholder = 'Ask the assistant…';
  row.appendChild(input);
  const button = el('button', 'Send');
  row.appendChild(button);
  root.appendChild(row);
  const status = el('div', '');
  root.appendChild(status);
  button.onclick = async () => {
    const text = String(input.value ?? '').trim();
    if (!text) return;
    try {
      errorLine.textContent = '';
      if (!assistantSessionID) {
        const created = await ctx.client.session.create({ title: 'PDOS Assistant (Damon)' });
        assistantSessionID = created?.id ?? created?.sessionID ?? null;
      }
      if (!assistantSessionID) throw new Error('the assistant session could not be created');
      await ctx.client.session.prompt({ sessionID: assistantSessionID, text });
      input.value = '';
      status.textContent = 'Sent to the assistant session.';
    } catch (error) {
      errorLine.textContent = `Unavailable: ${error?.message ?? error}`;
    }
  };
  return root;
}

function renderSettings(ctx) {
  const root = el('div');
  root.style.padding = '16px';
  const heading = el('div', 'Composer Plus PDOS');
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  root.appendChild(heading);
  const body = el('div', 'Loading…');
  root.appendChild(body);
  const limits = el('div');
  limits.style.marginTop = '12px';
  limits.style.opacity = '0.8';
  limits.textContent = 'Limits: prompt text is masked for privacy (attachments are not, replies are not unmasked yet); execution records are not written yet (leases fence transitions in the meantime); tasks are stored locally per machine; Tether (iPhone) stays DeepSeek-only; this GUI is experimental.';
  root.appendChild(limits);
  Promise.resolve()
    .then(() => ctx.client.rpc(PDOS_RPC).status({}))
    .then((status) => {
      body.textContent = `Tasks: ${status.tasks} · Ideas: ${status.ideas} · Memories: ${status.memories ?? 0} · Revision ${status.rev} · ${status.platform} instance ${status.instanceId}`;
    })
    .catch((error) => {
      body.textContent = `Unavailable: ${error?.message ?? error}`;
    });
  return root;
}

exports.default = {
  i18n: { en: { 'panel.title': 'PDOS tasks' } },

  // Window setup: runs in every desktop window. Everything is guarded so a host without the
  // GUI contribution APIs (or without this module) simply contributes nothing.
  setup(ctx) {
    if (typeof ctx?.add !== 'function') return;
    let gui;
    try {
      gui = require('@opencode/plugin/gui');
    } catch {
      return;
    }
    const title = () => {
      try {
        return ctx.t?.('panel.title') ?? 'PDOS tasks';
      } catch {
        return 'PDOS tasks';
      }
    };
    const openPanel = () => {
      const session = ctx.sessions?.current?.();
      if (session) ctx.layout?.open?.(`${ctx.id}:main`, session);
    };
    const openAssistant = () => {
      const session = ctx.sessions?.current?.();
      if (session) ctx.layout?.open?.(`${ctx.id}:assistant`, session);
    };
    try {
      if (gui?.Panel) {
        const mainTab = { id: 'main', get title() { return title(); }, closable: 'compact', fallback: true };
        const assistantTab = { id: 'assistant', get title() { return 'Assistant'; }, closable: 'compact' };
        ctx.add(gui.Panel, {
          id: 'main',
          region: 'side',
          list: (input) => {
            const tabs = [];
            if (input?.open?.includes('main')) tabs.push(mainTab);
            if (input?.open?.includes('assistant')) tabs.push(assistantTab);
            return tabs;
          },
          render: (props) => (props?.tab?.id === 'assistant' ? renderAssistant(ctx) : renderPanel(ctx)),
        });
      }
    } catch { /* panel is best-effort */ }
    try {
      if (gui?.MenuItem) {
        ctx.add(gui.MenuItem, () => {
          const session = ctx.sessions?.current?.();
          return {
            menu: 'session.panel',
            id: 'open',
            title: title(),
            icon: 'folder',
            opened: !!session && ctx.layout?.state?.(`${ctx.id}:main`, session) !== 'closed',
            run: openPanel,
          };
        });
      }
    } catch { /* menu entry is best-effort */ }
    try {
      if (gui?.MenuItem) {
        ctx.add(gui.MenuItem, () => {
          const session = ctx.sessions?.current?.();
          return {
            menu: 'session.panel',
            id: 'assistant',
            title: 'PDOS Assistant',
            icon: 'folder',
            opened: !!session && ctx.layout?.state?.(`${ctx.id}:assistant`, session) !== 'closed',
            run: openAssistant,
          };
        });
      }
    } catch { /* assistant menu entry is best-effort */ }
    try {
      if (gui?.SettingsPage) {
        ctx.add(gui.SettingsPage, {
          id: 'pdos',
          icon: 'server',
          get title() { return 'PDOS'; },
          render: () => renderSettings(ctx),
        });
      }
    } catch { /* settings page is best-effort */ }
  },

  // Main-process setup: the panel talks to the server part directly, so main only logs.
  main(ctx) {
    try {
      ctx.log?.write?.('info', 'composer-plus.pdos GUI lists tasks via server RPC');
    } catch { /* logging is best-effort */ }
  },
};

exports.PDOS_RPC = PDOS_RPC;
