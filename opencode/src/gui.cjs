// GUI part of Composer Plus / PDOS for OpenCode Desktop: a read-only side panel listing the
// PDOS tasks, plus the + menu entry that opens it. Prebuilt CommonJS by design: the host
// evaluates this one file in every window (setup) and in the main process (main), and
// `@opencode/plugin/gui` is provided by the host at runtime, so no bundler or GUI framework
// dependency is needed in this repo. Render returns a plain DOM element; the host mounts
// JSX.Element values the same way. Tasks come from the server part over RPC (PDOS_RPC below,
// a structurally identical copy of the token in src/index.mjs; the test fails on drift).
// ponytail: read-only panel first; writes stay on the chat tools until the window ctx and
// contribution APIs are exercised live beyond listing.

const PDOS_RPC = {
  id: 'composer-plus.pdos',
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

function renderPanel(ctx) {
  const el = document.createElement('div');
  el.style.padding = '12px';
  const heading = document.createElement('div');
  heading.textContent = 'PDOS tasks';
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  el.appendChild(heading);
  const body = document.createElement('div');
  body.textContent = 'Loading…';
  el.appendChild(body);
  Promise.resolve()
    .then(() => ctx.client.rpc(PDOS_RPC).list({ limit: 50 }))
    .then((result) => {
      const tasks = result?.tasks ?? [];
      body.textContent = '';
      if (tasks.length === 0) {
        body.textContent = 'No tasks yet.';
        return;
      }
      const list = document.createElement('ul');
      list.style.margin = '0';
      list.style.paddingLeft = '18px';
      for (const task of tasks) {
        const item = document.createElement('li');
        item.textContent = `${task.title} — ${task.status}`;
        list.appendChild(item);
      }
      body.appendChild(list);
    })
    .catch((error) => {
      body.textContent = `Unavailable: ${error?.message ?? error}`;
    });
  return el;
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
    try {
      if (gui?.Panel) {
        const tab = { id: 'main', get title() { return title(); }, closable: 'compact', fallback: true };
        ctx.add(gui.Panel, {
          id: 'main',
          region: 'side',
          list: (input) => (input?.open?.includes('main') ? [tab] : []),
          render: () => renderPanel(ctx),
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
  },

  // Main-process setup: the panel talks to the server part directly, so main only logs.
  main(ctx) {
    try {
      ctx.log?.write?.('info', 'composer-plus.pdos GUI lists tasks via server RPC');
    } catch { /* logging is best-effort */ }
  },
};

exports.PDOS_RPC = PDOS_RPC;
