import { PDOS_RPC } from "./index.mjs";

// TUI part of Composer Plus / PDOS: palette/slash commands for the terminal UI. No JSX and
// no build step - commands render through host dialogs/toasts, and all data comes from the
// server part over RPC (the same PDOS_RPC token as the GUI part, imported, not copied).
// The host resolves the TUI runtime itself; this file intentionally imports no SDK package,
// so the plain { id, setup } definition is what the loader validates.

const ATTENTION = ["WAITING_USER", "WAITING_APPROVAL", "BLOCKED", "VERIFYING", "NEEDS_REVISION"];

export default {
  id: "composer-plus.pdos.tui",

  setup(ctx: any) {
    if (typeof ctx?.keymap?.layer !== "function") return;
    const rpc = () => ctx.client.rpc(PDOS_RPC);
    const fail = (error: unknown) => {
      try {
        ctx.ui?.toast?.show({ message: `PDOS unavailable: ${(error as any)?.message ?? error}`, variant: "error" });
      } catch { /* toast is best-effort */ }
    };

    const unregister = ctx.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "pdos.tasks",
          title: "PDOS: list tasks",
          group: "PDOS",
          palette: true,
          slash: { name: "pdos-tasks" },
          run: async () => {
            try {
              const result = await rpc().list({ limit: 50 });
              const tasks = result?.tasks ?? [];
              if (tasks.length === 0) {
                ctx.ui.toast.show({ message: "No PDOS tasks yet.", variant: "info" });
                return;
              }
              await ctx.ui.dialog.select({
                title: "PDOS tasks",
                options: tasks.map((task: any) => ({ title: task.title, value: task.id, description: task.status })),
              });
            } catch (error) {
              fail(error);
            }
          },
        },
        {
          id: "pdos.create",
          title: "PDOS: create task",
          group: "PDOS",
          palette: true,
          slash: { name: "pdos-create", arguments: true },
          run: async (input: unknown) => {
            try {
              let title = typeof input === "string" ? input.trim() : "";
              if (!title) title = String((await ctx.ui.dialog.prompt({ title: "New PDOS task", placeholder: "Task title" })) ?? "").trim();
              if (!title) return;
              await rpc().create({ title });
              ctx.ui.toast.show({ message: `Created task: ${title}`, variant: "success" });
            } catch (error) {
              fail(error);
            }
          },
        },
        {
          id: "pdos.today",
          title: "PDOS: today summary",
          group: "PDOS",
          palette: true,
          slash: { name: "pdos-today" },
          run: async () => {
            try {
              const result = await rpc().list({ limit: 50 });
              const tasks = result?.tasks ?? [];
              const attention = tasks.filter((task: any) => ATTENTION.includes(task.status));
              const ready = tasks.filter((task: any) => task.status === "READY");
              const lines = [...attention, ...ready].slice(0, 8).map((task: any) => `${task.title} — ${task.status}`);
              ctx.ui.toast.show({
                message: lines.length ? `Today:\n${lines.join("\n")}` : "Today: nothing needs attention.",
                variant: "info",
                duration: 6000,
              });
            } catch (error) {
              fail(error);
            }
          },
        },
      ],
      bindings: ["pdos.tasks", "pdos.create", "pdos.today"],
    }));

    return () => {
      try {
        unregister?.();
      } catch { /* already gone */ }
    };
  },
};
