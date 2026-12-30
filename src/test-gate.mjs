// Test gate (owner, 2026-12-30): files reach main only when the project's test passed on exactly these files. The gate
// reads each bash and pwsh call of each chat (main-changes.mjs). For a merge or a push into main it finds a clean working
// tree that has the same files, runs the project's test there, and denies the call with the reason when the test does not
// pass. A pass counts for the project, the git tree and the command; it stays in memory, and a failure is not kept.
// Off by default: a call can wait for a whole test run.
// shortcut: it reads the shell calls on this computer only. A merge on another host (ssh, a remote execution host) or on
// github.com, and an agent that writes the settings file itself, are outside the gate.
import { realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { desktopRequest } from './desktop-request.mjs';
import { serviceGetter } from './host/services.mjs';
import { argsOf, isText, json, plainObject } from './host/tools.mjs';
import { mainChanges } from './main-changes.mjs';

export const TEST_GATE_PATH = '/api/composer-plus.test-gate';
export const TEST_GATE_MINUTES = 30;
export const TEST_GATE_MINUTES_MAX = 240;
const COMMAND_MAX = 2000;
const PASSES_MAX = 500;
const PLACE = 'Settings → Composer Plus → Test gate';
const NAME = 'Composer Plus → Test gate: ';
const NO_WAY_ROUND = ' Do not merge or push in another way (a script, another shell, an API call).';

/** The rule of one project: `{command?, minutes?, skip?}`, or undefined when it is not valid. */
export function projectRule(v) {
  if (!plainObject(v)) return undefined;
  const out = {};
  if (v.command !== undefined && v.command !== null) {
    if (typeof v.command !== 'string' || v.command.length > COMMAND_MAX || v.command.includes('\0')) return undefined;
    if (v.command.trim() !== '') out.command = v.command.trim();
  }
  if (v.minutes !== undefined && v.minutes !== null) {
    if (!Number.isSafeInteger(v.minutes) || v.minutes < 1 || v.minutes > TEST_GATE_MINUTES_MAX) return undefined;
    out.minutes = v.minutes;
  }
  if (v.skip !== undefined && typeof v.skip !== 'boolean') return undefined;
  if (v.skip === true) out.skip = true;
  return out;
}
/** The saved settings: `{on, projects: {[folder]: rule}}`. No file and a damaged file read as off. */
export function testGateSettings(v) {
  const rules = plainObject(v?.projects) ? Object.entries(v.projects).map(([path, rule]) => [path, projectRule(rule)]) : [];
  return { on: v?.on === true, projects: Object.fromEntries(rules.filter(([path, rule]) => isText(path, 4096) && rule !== undefined)) };
}

const lasted = (ms) => (ms < 90000 ? `${Math.max(1, Math.round(ms / 1000))} s` : `${Math.round(ms / 60000)} min`);
const some = (list, max = 5) => list.slice(0, max).join(', ') + (list.length > max ? ` and ${list.length - max} more` : '');

/** Host half. `settingsStore(file, parse)`, `shellCommands`, `dataPrograms`, `detect(dir)`, `worktrees(dir, signal)`,
 * `runGit(dir, args, signal)`, `cwdOf(session)` and `runTest(session, dir, command, signal, ms)` come from index.js
 * (src/** never imports it). */
export function installTestGate(ctx, home, { settingsStore, shellCommands, dataPrograms, detect, worktrees, runGit, runTest, cwdOf, dir = join(home, 'storages', 'dsh-composer-plus') }) {
  const store = settingsStore(join(dir, 'test-gate.json'), testGateSettings);
  const passed = new Map(); // project, tree and command → the pass
  const running = new Map(); // the same key → the test that runs now: two chats share it
  const seen = new Map(); // the projects that the gate met, so that Settings can list them
  const notes = new Map(); // call id → the text for the result of the call
  const stop = new AbortController();
  ctx.effect?.(() => () => stop.abort(), 'dsh-composer-plus: test gate');
  const git = async (cwd, args, signal) => { const r = await runGit(cwd, args, signal); return r.code === 0 ? r.stdout.trim() : undefined; };
  const keep = (map, key, value) => { map.delete(key); map.set(key, value); if (map.size > PASSES_MAX) map.delete(map.keys().next().value); };

  /** The project of a folder: the folder of its repository, the same for each worktree. Undefined outside a repository. */
  const projectAt = async (cwd, signal) => {
    const real = await realpath(cwd).catch(() => undefined);
    const common = real === undefined ? undefined : await git(real, ['rev-parse', '--git-common-dir'], signal);
    if (common === undefined) return undefined;
    const path = await realpath(resolve(real, common)).catch(() => resolve(real, common));
    return basename(path) === '.git' ? dirname(path) : path;
  };
  /** The files that a working tree has: its tree id, and the changed and new files that no commit has. */
  const filesAt = async (cwd, signal, untracked = 'normal') => {
    const tree = await git(cwd, ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'], signal);
    const status = await git(cwd, ['status', '--porcelain', `--untracked-files=${untracked}`], signal);
    return { tree, open: status === undefined ? undefined : status.split('\n').filter(Boolean).map((l) => l.trim().replace(/^\S+\s+/, '')) };
  };
  /** A clean working tree with the files of `change`: its branch's worktree first, then a detached one, then the main one. */
  const folderOf = async (change, signal) => {
    const rank = (e) => (e.branch !== undefined && e.branch === change.name.replace(/^(?:refs\/)?heads\//, '') ? 0 : e.main ? 3 : e.branch === undefined ? 2 : 1);
    let open;
    for (const e of (await worktrees(change.dir, signal)).sort((a, b) => rank(a) - rank(b))) {
      const files = await filesAt(e.path, signal);
      if (files.tree !== change.tree || files.open === undefined) continue;
      if (files.open.length === 0) return { path: e.path };
      open ??= { path: e.path, open: files.open };
    }
    return open;
  };
  /** Runs the test, or waits for the same test of another chat. */
  const test = async (key, job, signal) => {
    for (;;) {
      const busy = running.get(key);
      if (busy === undefined) break;
      const r = await busy.catch((error) => { signal.throwIfAborted(); return error; });
      if (!(r instanceof Error)) return r; // else the other chat stopped it: this chat runs its own
    }
    const run = job();
    running.set(key, run);
    try { return await run; } finally { running.delete(key); }
  };

  /** One new state of main: `{pass, note, ran?}` or `{pass: false, reason}`. */
  const check = async (change, session, settings, signal) => {
    const what = change.what === 'merge' ? `merge of ${change.name} into ${change.main}` : `push into ${change.main}`;
    const stopped = `${NAME}the ${what} was stopped before it ran. `;
    const project = await projectAt(change.dir, signal) ?? change.dir;
    keep(seen, project, true);
    const rule = settings.projects[project] ?? {};
    if (rule.skip) return { pass: true, note: `${NAME}no test ran, because the user chose "Merge without a test" for ${project}.` };
    const folder = await folderOf(change, signal);
    const command = rule.command ?? await detect(folder?.path ?? project);
    if (command === undefined) {
      return { pass: false, reason: `${stopped}The project ${basename(project)} (${project}) has no test command, and its files name none. Tell the user this reason and end the turn. The user writes the command of this project in ${PLACE}, or chooses "Merge without a test" there. Only the user can change this setting.${NO_WAY_ROUND}` };
    }
    const key = JSON.stringify([project, change.tree, command]);
    const earlier = passed.get(key);
    if (earlier !== undefined) return { pass: true, note: `${NAME}\`${command}\` passed on the same files before (exit code 0, in ${earlier.path}).` };
    const make = `git worktree add --detach .worktrees/test-gate-${change.commit.slice(0, 8)} ${change.commit}`;
    if (folder === undefined) return { pass: false, reason: `${stopped}No working tree has the files of commit ${change.commit.slice(0, 8)}, so \`${command}\` cannot run on them. Make one with \`${make}\`, install its packages, then run this command again.${NO_WAY_ROUND}` };
    if (folder.open !== undefined) return { pass: false, reason: `${stopped}\`${command}\` must run on the same files that go to main, but ${folder.path} has changes that no commit has: ${some(folder.open)}. Commit or ignore them, or make a clean working tree with \`${make}\` and install its packages. Then run this command again.${NO_WAY_ROUND}` };
    const minutes = rule.minutes ?? TEST_GATE_MINUTES;
    return test(key, async () => {
      const start = Date.now();
      const r = await runTest(session, folder.path, command, signal, minutes * 60000);
      signal.throwIfAborted();
      const time = lasted(Date.now() - start);
      if (r.timedOut) return { pass: false, reason: `${stopped}\`${command}\` did not end in ${minutes} min in ${folder.path}, so it was stopped. The user can change the time limit of this project in ${PLACE}.${NO_WAY_ROUND} The end of the output:\n${r.tail}` };
      if (r.code === null) return { pass: false, reason: `${stopped}\`${command}\` gave no exit code in ${folder.path}: ${r.tail}.${NO_WAY_ROUND}` };
      if (!r.ok) return { pass: false, reason: `${stopped}\`${command}\` failed (exit code ${r.code}, ${time}) in ${folder.path}. Correct the cause and commit it, then run this command again.${NO_WAY_ROUND} The end of the output:\n${r.tail}` };
      const after = await filesAt(folder.path, signal, 'no');
      if (after.tree !== change.tree || after.open === undefined || after.open.length > 0) return { pass: false, reason: `${stopped}\`${command}\` passed, but the files in ${folder.path} changed while it ran${after.open?.length > 0 ? `: ${some(after.open)}` : ''}. The result does not count for the files that go to main. Run this command again when no other work changes this folder.${NO_WAY_ROUND}` };
      keep(passed, key, { path: folder.path });
      return { pass: true, ran: true, note: `${NAME}\`${command}\` passed (exit code 0, ${time}) in ${folder.path} on the files that go to main.` };
    }, signal);
  };

  // `prepend`: after the gates of this plugin and of dsh allowed the call, so a call that they refuse starts no test.
  ctx.on('tools/pre-execute', async (exec, next) => {
    const decision = await next();
    if ((decision?.kind !== 'allow' && decision?.kind !== 'ask') || (exec?.name !== 'bash' && exec?.name !== 'pwsh')) return decision;
    const args = argsOf(exec.arguments);
    const text = args?.command;
    if (typeof text !== 'string' || !/\b(?:git|gh)\b/i.test(text)) return decision;
    if (!(await store.read()).on) return decision;
    const session = exec.agent?.session;
    let cwd = cwdOf(session);
    if (isText(args.workdir, 4096)) cwd = resolve(cwd ?? '/', args.workdir.replace(/^~(?=\/|$)/, homedir()));
    if (!isText(cwd, 4096) || !isAbsolute(cwd)) return decision;
    const signal = exec.signal === undefined ? stop.signal : AbortSignal.any([exec.signal, stop.signal]);
    const lines = new Map(); // project folder and tree → the first note
    try {
      // The names are read again after a test: a branch can move while its test runs.
      for (let round = 0; round < 3; round++) {
        const changes = await mainChanges({ text, commands: shellCommands(text, exec.name === 'pwsh', 0, false, {}), cwd, dataPrograms, runGit, signal });
        let ran = false;
        for (const change of changes) {
          const settings = await store.read();
          if (change.refuse !== undefined) {
            const project = await projectAt(change.dir, signal);
            if (project !== undefined && settings.projects[project]?.skip) continue;
            return { kind: 'deny', reason: `${NAME}this command was stopped before it ran. ${change.refuse}${NO_WAY_ROUND}` };
          }
          const result = await check(change, session, settings, signal);
          if (!result.pass) return { kind: 'deny', reason: result.reason };
          ran ||= result.ran === true;
          const key = `${change.dir}\0${change.tree}`;
          if (!lines.has(key)) lines.set(key, result.note);
        }
        if (ran) continue;
        if (lines.size > 0 && isText(exec.callId)) keep(notes, exec.callId, [...new Set(lines.values())].join('\n'));
        return decision;
      }
      return { kind: 'deny', reason: `${NAME}this command was stopped before it ran. The commits that it names changed while the test ran. Run it again when no other work changes these branches.${NO_WAY_ROUND}` };
    } catch (error) {
      if (signal.aborted) return { kind: 'cancel' };
      return { kind: 'deny', reason: `${NAME}this command was stopped before it ran, because the gate could not read it or the repository (${String(error?.message ?? error).slice(0, 200)}). Make the command shorter, with one merge or push in each call.${NO_WAY_ROUND}` };
    }
  }, { prepend: true });
  // The chat shows the test also after a pass: the note stands before the output of the call.
  ctx.on('tools/post-execute', async (exec, result, next) => {
    const decision = await next();
    const note = notes.get(exec?.callId);
    if (note === undefined) return decision;
    notes.delete(exec.callId);
    if (decision?.kind !== 'accept' || decision.value !== undefined) return decision;
    const content = decision.content ?? result?.content;
    return Array.isArray(content) ? { ...decision, content: [{ type: 'text', text: `${note}\n\n` }, ...content] } : decision;
  });

  /** The projects for Settings: dsh's projects, each project with a rule, and each project that the gate met. */
  const view = async (signal) => {
    const settings = await store.read();
    if (!settings.on) return { on: false };
    let listed = [];
    try { listed = (serviceGetter(ctx)('workspaceRegistry')?.list?.() ?? []).filter((w) => isText(w?.path, 4096)); } catch { /* the saved rules are enough */ }
    const titles = new Map();
    for (const w of listed) {
      const path = await projectAt(w.path, signal).catch(() => undefined);
      if (path !== undefined && !titles.has(path)) titles.set(path, isText(w.title, 200) ? w.title : basename(path));
    }
    for (const path of [...Object.keys(settings.projects), ...seen.keys()]) if (!titles.has(path)) titles.set(path, basename(path));
    return { on: true, minutes: TEST_GATE_MINUTES, projects: await Promise.all([...titles].map(async ([path, title]) => ({ path, title, detected: (await detect(path)) ?? null, ...settings.projects[path] }))) };
  };
  ctx.connection.fetch.register({
    path: TEST_GATE_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: async (request) => {
      if (!desktopRequest(ctx, request)) return json({ error: 'Desktop authentication required' }, 403);
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
        const keys = plainObject(body) ? Object.keys(body).sort().join(',') : '';
        let change;
        if (keys === 'on' && typeof body.on === 'boolean') change = (s) => ({ ...s, on: body.on });
        else if (keys === 'project,rule' && isText(body.project, 4096) && isAbsolute(body.project) && (body.rule === null || projectRule(body.rule) !== undefined)) {
          const rule = body.rule === null ? {} : projectRule(body.rule);
          change = (s) => { const projects = { ...s.projects }; if (Object.keys(rule).length === 0) delete projects[body.project]; else projects[body.project] = rule; return { ...s, projects }; };
        } else return json({ error: 'Invalid request' }, 400);
        try { await store.change(change); } catch { return json({ error: 'Could not save the setting' }, 503); }
      }
      return json(await view(request.signal));
    },
  });
  return { isOn: async () => (await store.read()).on, passed, running };
}
