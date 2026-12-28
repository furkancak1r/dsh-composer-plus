// Project instruction checks: reads AGENTS.md / CLAUDE.md of a project and reports what is stale or ignored.
// Read-only static text analysis: it never runs a command the file names. Paths and commands it cannot decide are skipped.
// Lost rules: compares instruction files and .claude permission rules of the last commit with the files now.
import { constants } from 'node:fs';
import { lstat, open, realpath, stat } from 'node:fs/promises';
import { basename, join, sep } from 'node:path';
import { desktopRequest } from './desktop-request.mjs';
import { serviceGetter } from './host/services.mjs';
import { json, isText } from './host/tools.mjs';
import { switchStore } from './pdos/store/switch-store.mjs';

export const INSTRUCTION_CHECK_PATH = '/api/composer-plus.instruction-check';
export const LOST_RULE_PATH = '/api/composer-plus.lost-rule-warning';
export const INSTRUCTION_BYTES = 65536; // dsh-base sets maxBytes: 65536 for each instruction chain (dsh-agent-instructions README)
export const INSTRUCTION_LINE_MAX = 200;
export const INSTRUCTION_FILES = ['AGENTS.md', 'CLAUDE.md', 'AGENTS.local.md', 'CLAUDE.local.md'];
export const MAX_INSTRUCTION_FINDINGS = 200;
const MAX_READ = 2 * 1024 * 1024;
const PMS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const PATH_EXT = new Set(['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'vue', 'svelte', 'css', 'scss', 'less', 'html', 'htm', 'md', 'mdx', 'py', 'mts', 'cts', 'yml', 'yaml', 'toml', 'txt', 'sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd', 'lock', 'xml', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'pdf', 'csv', 'tsv', 'sql', 'graphql', 'gql', 'rs', 'go', 'java', 'kt', 'kts', 'rb', 'php', 'c', 'h', 'cc', 'cpp', 'hpp', 'cs', 'swift', 'dart', 'lua', 'r', 'scala', 'ex', 'exs', 'erl', 'hs', 'clj', 'proto', 'ini', 'cfg', 'conf']);
const SHORTCUT_SCRIPTS = new Set(['test', 'start', 'stop', 'restart']);
const EXTS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.vue', '.svelte', '.css', '.html', '.md', '.py', '.mts', '.cts'];
const STRICT = { allow: 0, ask: 1, deny: 2 };

const stripEnd = (s, chars) => { let out = s; while (out.length > 0 && chars.includes(out.at(-1))) out = out.slice(0, -1); return out; };

/** Relative paths named in code spans of an instruction text (no URL, absolute path, "..", glob or variable). */
export function instructionPaths(text) {
  const out = [];
  let fenced = false;
  for (const raw of String(text).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; continue; }
    if (fenced) continue;
    for (const m of raw.matchAll(/`([^`\n]+)`/g)) {
      const p = m[1].trim();
      if (!p || p.length > 200) continue;
      if (/^[a-z]+:\/\//i.test(p) || p.startsWith('/') || p.startsWith('~') || p.includes('..') || /[\s*?{}<>$|"'\\=]/.test(p)) continue;
      if (/^(?:\.{1,2}\/)?[\w.-]+(?:\/[\w.-]+)*$/.test(p) === false) continue;
      const clean = stripEnd(p.startsWith('./') ? p.slice(2) : p, '.,:;)');
      const name = stripEnd(clean, '/');
      const base = name.split('/').at(-1);
      const dot = base.lastIndexOf('.');
      if (dot <= 0 || !PATH_EXT.has(base.slice(dot + 1).toLowerCase())) continue;
      if (name && !out.includes(name)) out.push(name);
    }
  }
  return out;
}

/** Script names that npm/pnpm/yarn/bun would run, found in code spans and fenced blocks. Built-ins are skipped. */
export function instructionCommands(text) {
  const out = [];
  let fenced = false;
  const add = (s) => {
    for (const m of s.matchAll(/\b(npm|pnpm|yarn|bun)\s+run(?:-script)?\s+([A-Za-z0-9][\w:.-]*)/g)) {
      if (PMS.has(m[1]) && !out.includes(m[2])) out.push(m[2]);
    }
    for (const m of s.matchAll(/\b(npm|pnpm|yarn|bun)\s+([A-Za-z0-9][\w:.-]*)/g)) {
      if (PMS.has(m[1]) && SHORTCUT_SCRIPTS.has(m[2]) && !out.includes(m[2])) out.push(m[2]);
    }
  };
  for (const raw of String(text).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; continue; }
    if (fenced) add(raw);
    else for (const m of raw.matchAll(/`([^`\n]+)`/g)) add(m[1]);
  }
  return out;
}

/** Relative import specifiers (from/import/require) in code spans and fenced blocks. */
export function instructionImports(text) {
  const out = [];
  const re = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"](\.\.?\/[^'"\n]+)['"]/g;
  let fenced = false;
  const add = (s) => { for (const m of s.matchAll(re)) if (!out.includes(m[1]) && !/[*?{}<>$|\s]/.test(m[1])) out.push(m[1]); };
  for (const raw of String(text).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; continue; }
    if (fenced) add(raw);
    else for (const m of raw.matchAll(/`([^`\n]+)`/g)) add(m[1]);
  }
  return out;
}

/** `@path` lines that DSH does not interpret as imports (dsh-agent-instructions README: `@path` imports are not interpreted). */
export function instructionAtLines(text) {
  const out = [];
  let fenced = false;
  String(text).split(/\r?\n/).forEach((raw, i) => {
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; return; }
    if (fenced) return;
    const m = /^\s*@([^\s`]+)\s*$/.exec(raw);
    if (m && !m[1].startsWith('@')) out.push({ line: i + 1, name: m[1] });
  });
  return out;
}

/** Full text scan: commands, imports, `@` lines and length. Path checks need the project folder and are done by auditProject. */
export function scanInstructionText(text, { file = 'AGENTS.md', scripts } = {}) {
  const findings = [];
  const rows = String(text).split(/\r?\n/);
  const lines = rows.length - (rows.at(-1) === '' ? 1 : 0); // a final newline ends the last line, it does not start one
  const lineOf = (needle) => { const i = rows.findIndex((l) => l.includes(needle)); return i < 0 ? undefined : i + 1; };
  if (lines > INSTRUCTION_LINE_MAX) findings.push({ file, kind: 'longFile', lines, max: INSTRUCTION_LINE_MAX });
  for (const name of instructionCommands(text)) if (scripts !== undefined && !scripts.has(name)) findings.push({ file, kind: 'missingScript', name, line: lineOf(name) });
  for (const name of instructionImports(text)) findings.push({ file, kind: 'deadImport', name, line: lineOf(name), _import: true });
  for (const at of instructionAtLines(text)) findings.push({ file, kind: 'ignoredAt', name: at.name, line: at.line });
  return { findings, lines, paths: instructionPaths(text) };
}

/** The bytes of one regular file inside the project (realpath inside root, no symlink out, no FIFO or device). */
async function readInside(root, rel, max = MAX_READ) {
  const base = await realpath(root).catch(() => undefined);
  if (base === undefined) return undefined;
  const prefix = base.endsWith(sep) ? base : base + sep;
  let real;
  try { real = await realpath(join(base, ...rel.split('/'))); } catch { return undefined; }
  if (!real.startsWith(prefix)) return undefined;
  try {
    const st = await stat(real);
    if (!st.isFile() || st.size > max) return undefined;
    const fh = await open(real, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    try { const s = await fh.stat(); if (!s.isFile() || s.size > max) return undefined; return await fh.readFile('utf8'); } finally { await fh.close(); }
  } catch { return undefined; }
}

/** 'ok' | 'missing' | 'outside' for a path in the project, using realpath + lstat only (never opens the path). */
async function pathState(prefix, rel) {
  if (rel.startsWith('/') || rel.split('/').includes('..')) return 'outside';
  try {
    const real = await realpath(join(prefix, ...rel.split('/')));
    if (!(real + sep).startsWith(prefix)) return 'outside';
    await lstat(real);
    return 'ok';
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR' || error?.code === 'ELOOP') return 'missing';
    return 'outside';
  }
}

/** Reads a project's root instruction files and returns the findings. `scripts` is a Set for an npm project, or undefined. */
export async function auditProject(dir) {
  const base = await realpath(dir).catch(() => undefined);
  if (base === undefined) throw Object.assign(new Error('the project folder is gone'), { status: 404 });
  const prefix = base.endsWith(sep) ? base : base + sep;
  let scripts;
  const pkg = await readInside(base, 'package.json');
  if (pkg !== undefined) { try { const v = JSON.parse(pkg); if (v && typeof v === 'object' && v.scripts && typeof v.scripts === 'object' && !Array.isArray(v.scripts)) scripts = new Set(Object.keys(v.scripts)); } catch { /* no scripts: commands are not judged */ } }
  const files = [];
  let totalBytes = 0;
  let count = 0;
  for (const file of INSTRUCTION_FILES) {
    const text = await readInside(base, file);
    if (text === undefined) continue;
    const bytes = Buffer.byteLength(text, 'utf8');
    totalBytes += bytes;
    const scan = scanInstructionText(text, { file, scripts });
    const findings = [];
    for (const f of scan.findings) {
      if (f._import) {
        const { _import, ...rest } = f;
        let resolved = (await pathState(prefix, f.name)) === 'ok';
        for (const ext of EXTS) {
          if (resolved) break;
          if ((await pathState(prefix, f.name + ext)) === 'ok' || (await pathState(prefix, f.name + '/index' + ext)) === 'ok') { resolved = true; break; }
        }
        if (!resolved && (await pathState(prefix, f.name)) === 'outside') continue; // undecidable: outside the project
        if (resolved) continue;
        findings.push({ ...rest, kind: 'deadImport' });
        continue;
      }
      if (f.kind === 'ignoredAt' || f.kind === 'longFile') { findings.push(f); continue; }
      findings.push(f);
    }
    for (const p of scan.paths) if ((await pathState(prefix, p)) === 'missing') findings.push({ file, kind: 'missingPath', name: p, line: undefined });
    files.push({ file, bytes, lines: scan.lines, findings: findings.slice(0, MAX_INSTRUCTION_FINDINGS) });
    count += findings.length;
  }
  const overLimit = totalBytes > INSTRUCTION_BYTES;
  return { files, totalBytes, limit: INSTRUCTION_BYTES, overLimit, findings: count, npm: scripts !== undefined };
}

/** Permission rules in a Claude settings JSON text: rule -> strictness (0 allow, 1 ask, 2 deny). */
export function rulesOfSettings(text) {
  const out = new Map();
  let data;
  try { data = JSON.parse(text); } catch { return out; }
  const perm = data && typeof data === 'object' ? data.permissions : undefined;
  if (!perm || typeof perm !== 'object' || Array.isArray(perm)) return out;
  for (const [how, rank] of Object.entries(STRICT)) {
    const list = perm[how];
    if (!Array.isArray(list)) continue;
    for (const rule of list) if (typeof rule === 'string' && rule.length > 0 && rule.length <= 300) out.set(rule, Math.max(out.get(rule) ?? -1, rank));
  }
  return out;
}

/** Lost instruction files and permission rules: in the last commit (HEAD) and missing or weaker now.
 * `git(args)` returns `{code, stdout}`; read-only commands only. */
export async function lostRules(dir, git) {
  const base = await realpath(dir).catch(() => undefined);
  if (base === undefined) throw Object.assign(new Error('the project folder is gone'), { status: 404 });
  const lost = [];
  if (typeof git !== 'function') return { lost, git: false };
  let tree;
  try { tree = await git(['ls-tree', '-r', '-z', '--name-only', '--full-tree', 'HEAD']); } catch { return { lost, git: false }; }
  if (!tree || tree.code !== 0) return { lost, git: false };
  let prefix = '';
  try { const p = await git(['rev-parse', '--show-prefix']); if (p && p.code === 0) prefix = String(p.stdout).trim(); } catch { /* root */ }
  // Work inside the chat's folder only: keep paths that start with this folder's repo prefix, then drop the prefix.
  const committed = String(tree.stdout).split('\0').filter((f) => f.startsWith(prefix)).map((f) => f.slice(prefix.length)).filter(Boolean);
  const instructionOf = (f) => /^(.*\/)?(AGENTS|CLAUDE)(\.local)?\.md$/.test(f);
  for (const f of committed) if (instructionOf(f)) {
    const rootPrefix = base.endsWith(sep) ? base : base + sep;
    if ((await pathState(rootPrefix, f)) === 'missing') lost.push({ kind: 'lostInstruction', file: f });
  }
  const ruleFiles = committed.filter((f) => /^(.*\/)?\.claude\/settings(\.local)?\.json$/.test(f));
  for (const f of ruleFiles) {
    const before = await git(['show', `HEAD:${prefix}${f}`]);
    if (!before || before.code !== 0) continue;
    const was = rulesOfSettings(before.stdout);
    if (was.size === 0) continue;
    const nowText = await readInside(base, f);
    const now = nowText === undefined ? new Map() : rulesOfSettings(nowText);
    for (const [rule, rank] of was) {
      const after = now.get(rule) ?? -1;
      if (after < rank) lost.push({ kind: 'lostRule', file: f, rule, was: rank === 2 ? 'deny' : rank === 1 ? 'ask' : 'allow', now: after === 2 ? 'deny' : after === 1 ? 'ask' : after === 0 ? 'allow' : undefined });
    }
  }
  return { lost, git: true };
}

function workspaceList(ctx) {
  try {
    const registry = serviceGetter(ctx)('workspaceRegistry');
    const list = registry?.list?.() ?? [];
    return list.filter((w) => w && isText(w.id, 200) && isText(w.path, 4096)).map((w) => ({ id: w.id, title: isText(w.title, 200) ? w.title : basename(w.path) }));
  } catch { return []; }
}
function workspaceDir(ctx, id) {
  try {
    const registry = serviceGetter(ctx)('workspaceRegistry');
    const w = registry?.list?.().find((x) => x && x.id === id);
    return w && isText(w.path, 4096) ? w.path : undefined;
  } catch { return undefined; }
}

/** Host half: desktop-only GET/POST switches and read-only project checks. Two features share the scan code. */
export function installInstructionCheck(ctx, home, { runGit, dir = join(home, 'storages', 'dsh-composer-plus') } = {}) {
  const on = switchStore(join(dir, 'instruction-check.json'), false, false);
  const lostOn = switchStore(join(dir, 'lost-rule-warning.json'), true, false);
  let enabled = false; let lostEnabled = true;
  const ready = Promise.all([on.read(), lostOn.read()]).then(([a, b]) => { enabled = a; lostEnabled = b; });
  let queue = Promise.resolve();
  const change = (store, body) => { const done = queue.then(async () => { await store.write(body); if (store === on) enabled = body; else lostEnabled = body; }); queue = done.catch(() => {}); return done; };
  const register = (path, store, isOn, inspect) => ctx.connection.fetch.register({
    path, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: async (request) => {
      await ready;
      if (!desktopRequest(ctx, request)) return json({ error: 'Desktop authentication required' }, 403);
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.on !== 'boolean') return json({ error: 'Invalid request' }, 400);
        try { await change(store, body.on); } catch { return json({ error: 'Could not save the setting' }, 503); }
        return json(isOn() ? { on: true, projects: workspaceList(ctx) } : { on: false });
      }
      if (!isOn()) return json({ on: false });
      const url = new URL(request.url, 'http://localhost');
      const projectId = url.searchParams.get('project');
      if (projectId === null) return json({ on: true, projects: workspaceList(ctx) });
      const cwd = workspaceDir(ctx, projectId);
      if (cwd === undefined) return json({ error: 'Unknown project' }, 404);
      try { return json({ on: true, projects: workspaceList(ctx), project: projectId, report: await inspect(cwd, request.signal) }); }
      catch (error) { return json({ error: String(error?.message ?? error) }, Number.isInteger(error?.status) ? error.status : 500); }
    },
  });
  register(INSTRUCTION_CHECK_PATH, on, () => enabled, (cwd) => auditProject(cwd));
  register(LOST_RULE_PATH, lostOn, () => lostEnabled, (cwd, signal) => lostRules(cwd, runGit ? (args) => runGit(cwd, args, signal) : undefined));
  return { ready, isOn: () => enabled, lostOn: () => lostEnabled };
}
