// Review lock: an after_review chat passes the merge gate only when its reviewer subagent changed no file and gave a
// clear verdict. The Host records tree ids before and after the reviewer run (through the Turn rollback snapshot store),
// classifies the final message, and denies a merge/push into main with the reason when the review does not count, so
// the model reads the reason and ends the turn. It never starts a review round. Another agent's write-capable tool call
// in the same folder marks the run as cannot-verify, so a changed tree is not attributed to the reviewer. Desktop-only
// switch, off by default.
// Each reviewer run is followed by its own run id: the merge is denied until every started run has a recorded result, and
// every one of them must pass, in whatever order they start and end.
import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

export const REVIEW_LOCK_PATH = '/api/composer-plus.review-lock';
export const REVIEW_CLEAN = 'İncelenen kapsamda doğrulanmış bulgu yok.';
const REVIEW_CLEAN_EN = 'No verified findings in the reviewed scope.';
const INCOMPLETE = /İnceleme tamamlanamadı\s*:|İnceleme tamamlanamadı\b/;
// review-guard: one finding per line: [P-Level] File:Line - `Snippet` - explanation.
const FINDING_LINE = /^\[P[0-4]\]\s+\S.*?\s+-\s+`[^`]+`\s+-\s+\S/;
// Loose blocking detector: catches [P0]/[P1]/[P2] even with minor list/bold formatting drift so blocking findings never slip through.
const BLOCKING_FINDING_LOOSE = /^(?:[-*•]\s+|\*\*\s*)?\[P[0-2]\](?:\*\*)?(?:\s|$)/i;
const REVIEWER_ROLE_RE = /\breview|inceleme|denetim/i;
const NON_REVIEWER_ROLE_RE = /\b(?:worker|coder|builder|research|explorer|planner|browser|fixer|implementer)\b/i;
const REVIEWER_TASK_RE = /\breview-guard\b|\bcode review\b|\breview (?:the )?(?:final )?diff\b|\bdiff(?:'i|'ini)?\s+incele|\binceleme(?:ci|yi)?\s+(?:yap|çalıştır)\b/i;
const HARNESS_USER_PREFIX = /^(?:<|Current runtime context|Time sampled|Task discipline:|Composer Plus:|\[Composer Plus)/;
// Tools that dispatch or talk to other agents; their own calls are observed on the child agents instead.
const ORCHESTRATION = new Set(['subagent', 'subagent_fork', 'workflow', 'send_message', 'list_agents', 'interrupt_agent', 'chat_send', 'chat_new', 'chat_stop', 'chat_archive', 'list_subagent_models', 'wait_agent', 'wait_agents', 'wait_threads']);

/** Text of a subagent result's content blocks (or a plain string). */
export function blocksText(blocks) {
  if (typeof blocks === 'string') return blocks;
  if (!Array.isArray(blocks)) return '';
  return blocks.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
}

/** 'clean' (review-guard no-findings sentence), 'findings' (minor P3/P4 findings), 'blocking-findings' (open P0-P2
 * findings that block merge into main), 'no-verdict' or 'ambiguous'. */
export function classifyVerdict(value) {
  const text = blocksText(value).replace(/\r\n/g, '\n').trim();
  if (text === '') return { kind: 'no-verdict', reason: 'empty' };
  if (INCOMPLETE.test(text)) return { kind: 'no-verdict', reason: 'incomplete' };
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const clean = lines.filter((l) => l === REVIEW_CLEAN || l === REVIEW_CLEAN.replace(/\.$/, '') || l === REVIEW_CLEAN_EN || l === REVIEW_CLEAN_EN.replace(/\.$/, '') || /^Verdict:\s*ready\.?$/i.test(l)).length;
  const findings = lines.filter((l) => FINDING_LINE.test(l)).length;
  const blocking = lines.filter((l) => BLOCKING_FINDING_LOOSE.test(l)).length;
  if (clean > 0 && (findings > 0 || blocking > 0)) return { kind: 'ambiguous', reason: 'conflicting' };
  if (clean === 1) return { kind: 'clean' };
  if (clean > 1) return { kind: 'ambiguous', reason: 'repeated' };
  if (blocking > 0) return { kind: 'blocking-findings', count: blocking };
  if (findings > 0) return { kind: 'findings' };
  return { kind: 'ambiguous', reason: 'unrecognized' };
}

/** The outcome of one reviewer run. `before`/`after` are tree ids; `contaminated`: another agent ran a write-capable tool. */
export function reviewOutcome({ before, after, verdict, contaminated = false } = {}) {
  if (typeof before !== 'string' || before === '' || typeof after !== 'string' || after === '') {
    return { pass: false, status: 'snapshot-error', reason: 'the folder snapshot is missing' };
  }
  if (contaminated) {
    return { pass: false, status: 'cannot-verify', reason: 'another agent ran a write-capable tool in the same folder during the review; the file changes cannot be attributed to the reviewer' };
  }
  if (before !== after) {
    return { pass: false, status: 'changed-files', reason: 'the reviewer changed files in the project folder' };
  }
  const v = verdict ?? { kind: 'no-verdict', reason: 'empty' };
  if (v.kind === 'blocking-findings') return { pass: false, status: 'blocking-findings', reason: 'the reviewer reported open P0/P1/P2 findings that must be resolved before merging into main' };
  if (v.kind === 'clean' || v.kind === 'findings') return { pass: true, status: 'pass', verdict: v.kind };
  if (v.kind === 'no-verdict') return { pass: false, status: 'no-verdict', reason: 'the reviewer gave no clear verdict' };
  return { pass: false, status: 'ambiguous', reason: 'the reviewer gave an ambiguous verdict' };
}

/** True when a direct subagent represents a review-guard / reviewer run. Explicit non-reviewer worker/research subagents
 * (e.g. damon-worker) return false immediately so they never lock the chat. Strips "auto review" phrases before matching
 * task intent so parent instructions like "If Auto review denies a step, stop and report." never turn a coding worker
 * into a reviewer. When no metadata or task text is available at all, defaults to true (fail-closed). */
export function isReviewerRun(info, child, parent) {
  const directRoles = [info?.preset, info?.agentPreset, info?.agent_preset, info?.role, info?.name, child?.session?.header?.preset, child?.session?.header?.agentPreset, child?.session?.header?.role, child?.session?.header?.title].filter((v) => typeof v === 'string' && v.trim() !== '');
  if (directRoles.some((r) => REVIEWER_ROLE_RE.test(r))) return true;
  if (directRoles.some((r) => NON_REVIEWER_ROLE_RE.test(r))) return false;
  const tasks = [info?.description, info?.prompt, info?.task, child?.session?.header?.description].filter((v) => typeof v === 'string' && v.trim() !== '');
  let childPrompt;
  try {
    const childEvents = child?.session?.snapshotEvents?.() ?? [];
    for (const e of childEvents) {
      if (e?.type !== 'user/message') continue;
      const sk = e.data?.source?.kind;
      if (sk === 'compact-checkpoint' || sk === 'task-checkpoint' || sk === 'system') continue;
      const t = blocksText(e.data?.content).trim();
      if (t === '' || HARNESS_USER_PREFIX.test(t)) continue;
      childPrompt = t;
      tasks.push(t);
      break;
    }
  } catch { /* ignore */ }
  const roles = [...directRoles];
  try {
    const parentEvents = parent?.session?.snapshotEvents?.() ?? [];
    const subCalls = [];
    for (let i = parentEvents.length - 1; i >= 0 && subCalls.length < 10; i--) {
      const e = parentEvents[i];
      if (e?.type !== 'tool/call' || (e.data?.name !== 'subagent' && e.data?.name !== 'subagent_fork')) continue;
      let a;
      try { a = host.argsOf(e.data?.arguments); } catch { a = undefined; }
      if (a && typeof a === 'object') subCalls.push(a);
    }
    // Correlate with this child's prompt when available so parallel subagents never swap metadata.
    let matched = childPrompt
      ? subCalls.find((a) => [a.prompt, a.task, a.description].some((s) => typeof s === 'string' && s.trim() !== '' && (childPrompt.includes(s.trim().slice(0, 80)) || s.trim().includes(childPrompt.slice(0, 80)))))
      : (subCalls.length === 1 ? subCalls[0] : undefined);
    if (matched) {
      for (const k of ['agent_preset', 'preset', 'role', 'name']) if (typeof matched[k] === 'string' && matched[k].trim() !== '') roles.push(matched[k]);
      for (const k of ['description', 'prompt', 'task']) if (typeof matched[k] === 'string' && matched[k].trim() !== '') tasks.push(matched[k]);
    }
  } catch { /* ignore */ }
  if (roles.some((r) => REVIEWER_ROLE_RE.test(r))) return true;
  if (roles.some((r) => NON_REVIEWER_ROLE_RE.test(r))) return false;
  if (tasks.some((t) => REVIEWER_TASK_RE.test(t.replace(/\bauto[\s-]+review\b/gi, ' ')))) return true;
  if (roles.length === 0 && tasks.length === 0) return true; // no metadata available: fail-closed
  return false;
}

/** A tool call that another agent can use to change project files. Read-only and orchestration tools do not count. */
export function writeCapableTool(name, quietTools) {
  if (typeof name !== 'string' || name === '') return false;
  if (ORCHESTRATION.has(name)) return false;
  return !quietTools.has(name);
}

const baseName = (w) => String(w).split('/').at(-1).replace(/\.exe$/i, '').toLowerCase();
const GIT_VALUE = new Set(['-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env']);

/** The git subcommand of a simple command (`git -C dir -c k=v merge main`), with its folder option and arguments. */
export function gitSubcommand(words) {
  if (!Array.isArray(words) || words.length === 0 || baseName(words[0]) !== 'git') return undefined;
  let i = 1; let dir;
  while (i < words.length) {
    const w = words[i];
    if (w === '-C') { dir = words[i + 1]; i += 2; continue; }
    if (GIT_VALUE.has(w)) { i += 2; continue; }
    if (w.startsWith('-')) { i += 1; continue; }
    break;
  }
  return i < words.length ? { sub: words[i], dir, args: words.slice(i + 1) } : undefined;
}

const isMain = (name) => name === 'main' || name === 'master';
const PUSH_VALUE = new Set(['--repo', '-o', '--push-option', '--receive-pack', '--exec']);
const MERGE_COMMANDS = new Set(['--abort', '--continue', '--quit', '--edit', '-e', '--no-edit', '--no-stat', '-n', '--stat', '--squash', '--no-squash', '--commit', '--no-commit', '--signoff', '--no-signoff', '--no-verify', '--verify', '--verbose', '-v', '--quiet', '-q', '--progress', '--no-progress', '--allow-unrelated-histories', '--autostash', '--no-autostash', '--cleanup', '--strategy', '-s', '-X', '--strategy-option', '-m', '--message', '-F', '--file', '--log', '--into-name']);

/** Positional arguments of git push after its options: remote, then refspecs. */
export function pushArgs(args) {
  const pos = [];
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (w === '--') { pos.push(...args.slice(i + 1)); break; }
    if (PUSH_VALUE.has(w)) { i += 1; continue; }
    if ([...PUSH_VALUE].some((v) => v.startsWith('--') && w.startsWith(v + '='))) continue;
    if (w.startsWith('-')) continue;
    pos.push(w);
  }
  return pos;
}

/** True when a merge call would actually merge (not --abort/--continue/--quit/list-only). */
export function mergeCall(call) {
  if (!call || call.sub !== 'merge') return false;
  const args = Array.isArray(call.args) ? call.args : [];
  return !args.some((w) => w === '--abort' || w === '--continue' || w === '--quit');
}

/** Ref destination of one push argument: main/master, HEAD (current branch) or another name. */
export function pushDestination(word, branch) {
  let w = String(word).replace(/^\+/, '');
  if (w.startsWith('refs/heads/')) w = w.slice('refs/heads/'.length);
  if (w.includes(':')) w = w.slice(w.lastIndexOf(':') + 1).replace(/^refs\/heads\//, '');
  if (w === 'HEAD') return branch;
  return w;
}

/** True when a parsed git subcommand targets main/master. `branch` is the current branch of its folder (or undefined). */
export function targetsMain(call, branch) {
  if (call.sub === 'merge') return mergeCall(call) && isMain(branch);
  if (call.sub !== 'push' && call.sub !== 'send-pack') return false;
  // --all, --branches and --mirror push every branch, main included, whatever the current branch is.
  if (call.args.some((w) => w === '--all' || w === '--branches' || w === '--mirror')) return true;
  const pos = pushArgs(call.args);
  const refs = pos.length >= 2 ? pos.slice(1) : [];
  if (refs.some((r) => isMain(pushDestination(r, branch)))) return true;
  // A bare push (or only the current branch) pushes the current branch; on main that is a push into main.
  return isMain(branch) && refs.every((r) => { const d = pushDestination(r, branch); return d === branch || d === 'HEAD'; });
}

async function readSwitch(file) {
  try { return JSON.parse(await readFile(file, 'utf8'))?.on === true; } catch { return false; }
}
async function writeSwitch(file, value) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify({ on: value }), { mode: 0o600 });
  await rename(tmp, file);
}

// Shared Host helpers wired by index.js (no import cycle: src/** never imports index.js).
let host = {
  shellCommands: () => [],
  argsOf: (raw) => (typeof raw === 'string' ? JSON.parse(raw) : raw),
  desktopRequest: () => false,
  json: (v, s = 200) => Response.json(v, { status: s }),
};
/** Wire the shared Host helpers (shell reader, argument decoder, desktop auth check, JSON reply). */
export function provideReviewLockHost(helpers) {
  host = { ...host, ...helpers };
}

/**
 * Host half. `snapshots`: Turn rollback store (`snapshot(id, cwd, seq)` -> tree id or undefined);
 * `get(name)`: dsh services (`agents`, ...); `mergeKept(events)`: the chat asks for the merge after review;
 * `quietTools`: read-only tool names; `cwdOf(session)`: working folder; `runGit(cwd, args, signal)`: read-only branch lookup.
 */
export function installReviewLock(ctx, home, { snapshots, get, mergeKept, quietTools, cwdOf, runGit, on: initial, dir = join(home, 'storages', 'dsh-composer-plus') } = {}) {
  const storeFile = join(dir, 'review-lock.json');
  let on = initial === true;
  const saved = readSwitch(storeFile).then((v) => { on = v; });
  let writeQueue = Promise.resolve();
  const setOn = (value) => { const done = writeQueue.then(async () => { await writeSwitch(storeFile, value); on = value; }); writeQueue = done.catch(() => {}); return done; };
  const log = (text) => ctx.logger?.warn?.(`dsh-composer-plus: ${text}`);

  const agents = () => { try { return get?.('agents'); } catch { return undefined; } };
  const parents = new Map(); // child id -> direct parent id (from subagent/start; covers a child whose header lacks it)
  const runs = new Map(); // runId -> run of a reviewer subagent, from its start until its result is recorded
  const reviews = new Map(); // root chat id -> result of its ended runs: a failure stays, else the newest pass
  let runSeq = 0;
  /** Waits for the results of the runs that ended (of one chat, or of all chats). A run that did not end is not awaited. */
  const settle = async (rootId) => { await Promise.allSettled([...runs.values()].filter((run) => rootId === undefined || run.rootId === rootId).map((run) => run.finish)); };

  const parentOf = (id) => { let p = parents.get(id); if (p === undefined) { try { p = agents()?.get?.(id)?.session?.header?.parentSession; } catch { p = undefined; } } return typeof p === 'string' && p !== '' ? p : undefined; };
  const rootOf = (id) => { let at = id; const seen = new Set(); while (typeof at === 'string' && at !== '' && !seen.has(at)) { seen.add(at); let a; try { a = agents()?.get?.(at); } catch { a = undefined; } if (a?.session?.header?.origin !== 'subagent') return at; at = parentOf(at); } return undefined; };
  const within = (id, ancestor) => { let at = id; const seen = new Set(); while (typeof at === 'string' && at !== '' && !seen.has(at)) { if (at === ancestor) return true; seen.add(at); at = parentOf(at); } return false; };
  const folderOf = (session) => { try { const cwd = cwdOf?.(session); if (typeof cwd === 'string' && cwd !== '') return cwd; } catch { /* fall through */ } const cwd = session?.header?.cwd; return typeof cwd === 'string' && cwd !== '' ? cwd : undefined; };
  const lockOf = (rootId) => { try { const a = agents()?.get?.(rootId); return mergeKept(a?.session?.snapshotEvents?.() ?? []); } catch { return false; } };

  ctx.on?.('subagent/start', (info) => {
    if (!info || typeof info.id !== 'string' || typeof info.runId !== 'string') return;
    // dsh 0.2.1-rc.2 sends no parentSessionId: the header of the child has it. A run with an unknown parent belongs to no
    // chat that we can name, so it gives no pass and stops no merge. The log names it.
    const parentId = typeof info.parentSessionId === 'string' ? info.parentSessionId : parentOf(info.id);
    if (parentId === undefined) { log(`review lock: the parent chat of subagent ${info.id} is unknown, so its run is not recorded`); return; }
    parents.set(info.id, parentId);
    const rootId = rootOf(parentId);
    // Only a direct subagent of the after_review chat is a reviewer run; nested workers belong to it.
    if (rootId === undefined || parentId !== rootId) return;
    let child; let parent;
    try { child = agents()?.get?.(info.id); } catch { child = undefined; }
    try { parent = agents()?.get?.(parentId); } catch { parent = undefined; }
    // Track only reviewer/review-guard runs; normal coding or research subagents must not lock the chat.
    if (!isReviewerRun(info, child, parent)) return;
    const cwd = folderOf(child?.session) ?? folderOf(parent?.session);
    const run = { runId: info.runId, childId: info.id, rootId, cwd, startedSeq: ++runSeq, realFolder: undefined, before: undefined, startError: undefined, contaminated: false, skip: false, finish: undefined };
    runs.set(info.runId, run);
    run.ready = saved.then(async () => {
      if (!on || !lockOf(rootId)) { run.skip = true; return; }
      try {
        if (!cwd) throw new Error('the reviewer folder is unknown');
        run.realFolder = await realpath(cwd).catch(() => undefined);
        const before = await snapshots.snapshot(run.childId, cwd, 0);
        if (typeof before !== 'string' || before === '') throw new Error('the folder is not a git repository');
        run.before = before;
      } catch (error) { run.startError = String(error?.message ?? error); }
    });
  });

  // Any write-capable tool call of another agent (not the reviewer nor its workers) in the reviewer's real folder while
  // the review runs makes the tree comparison unattributable. Marked after the inner gates decided and before the tool
  // runs, so a sibling's late settle cannot hide. A denied or cancelled call never runs and changes no file: without this
  // exception, the merge that the lock itself denied during a review kept the chat locked after a clean result.
  ctx.on?.('tools/pre-execute', async (exec, next) => {
    const decision = await next();
    if (decision?.kind === 'deny' || decision?.kind === 'cancel') return decision;
    if (runs.size > 0 && writeCapableTool(exec?.name, quietTools)) {
      const id = exec?.agent?.id;
      const cwd = folderOf(exec?.agent?.session);
      if (id && cwd) {
        const real = await realpath(cwd).catch(() => undefined);
        if (real) for (const run of runs.values()) {
          if (run.skip || within(id, run.childId)) continue;
          if (run.realFolder === undefined && run.cwd) run.realFolder = await realpath(run.cwd).catch(() => undefined);
          if (real === run.realFolder) run.contaminated = true;
        }
      }
    }
    return decision;
  }, { prepend: true });

  ctx.on?.('subagent/end', (info) => {
    if (!info || typeof info.runId !== 'string') return;
    const run = runs.get(info.runId);
    if (!run || run.finish) return; // the first end of a run is its result: a second one must not count for another run
    run.finish = (async () => {
      try {
        await run.ready;
        if (run.skip) return;
        let outcome;
        try {
          if (run.startError !== undefined) throw new Error(run.startError);
          if (typeof run.before !== 'string') throw new Error('the before snapshot is missing');
          const after = await snapshots.snapshot(run.childId, run.cwd, 1);
          if (typeof after !== 'string' || after === '') throw new Error('the after snapshot failed');
          if (info.stopReason !== 'completed' && blocksText(info.lastAssistantMessage).trim() !== '') {
            outcome = { pass: false, status: 'reviewer-failed', reason: 'the reviewer run did not complete' };
          } else {
            const verdict = classifyVerdict(info.lastAssistantMessage);
            outcome = reviewOutcome({ before: run.before, after, verdict, contaminated: run.contaminated });
          }
        } catch (error) {
          outcome = { pass: false, status: 'snapshot-error', reason: `the folder snapshot failed: ${String(error?.message ?? error)}` };
        }
        const result = { ...outcome, runId: run.runId, childId: run.childId, startedSeq: run.startedSeq, endedSeq: ++runSeq };
        // Read at the end, not at the start: a parallel run that failed meanwhile must block too.
        // Only a brand-new clean review started AFTER an earlier blocking-findings run ended may supersede it;
        // integrity failures (changed-files, cannot-verify, reviewer-failed) and overlapping failures stay sticky.
        const earlier = reviews.get(run.rootId);
        const supersedesBlocking = earlier?.status === 'blocking-findings' && result.pass === true && run.startedSeq > (earlier.endedSeq ?? Infinity);
        if (earlier?.pass === false && !supersedesBlocking) {
          result.pass = false; result.status = earlier.status; result.reason = earlier.reason; result.blockedBy = 'an earlier review run of this chat';
        }
        reviews.set(run.rootId, result);
        log(`review lock ${run.rootId}: ${result.status}`);
      } finally { runs.delete(info.runId); }
    })();
  });

  const branchAt = async (folder, signal, cache) => {
    if (cache.has(folder)) return cache.get(folder);
    let branch;
    try { const r = await runGit(folder, ['rev-parse', '--abbrev-ref', 'HEAD'], signal); if (r && r.code === 0) branch = String(r.stdout).trim() || undefined; } catch { branch = undefined; }
    if (branch === 'HEAD') branch = undefined;
    cache.set(folder, branch); return branch;
  };

  /** The git/gh commands of this text that merge or push into main. Fail-closed when a git/gh merge/push text cannot
   * be parsed cleanly. */
  const mergeTargetsMain = async (text, pwsh, cwd, signal) => {
    const cache = new Map(); const found = [];
    let dir = cwd; let overridden; let commands;
    const seen = {};
    try { commands = host.shellCommands(text, pwsh, 0, false, seen); } catch { return [{ sub: 'unreadable', dir }]; }
    for (const words of commands) {
      const prog = baseName(words[0] ?? '');
      if (['cd', 'pushd', 'chdir', 'set-location', 'sl'].includes(prog)) {
        const target = words.slice(1).find((w) => !w.startsWith('-') && w !== '--');
        if (typeof target === 'string' && target !== '') { dir = resolve(dir, target); overridden = undefined; }
        continue;
      }
      if (prog === 'gh' && words[1] === 'pr' && words[2] === 'merge') { found.push({ sub: 'gh-pr-merge', dir }); continue; }
      const call = gitSubcommand(words);
      if (!call) continue;
      const at = call.dir ? resolve(dir, call.dir) : dir;
      if (call.sub === 'checkout' || call.sub === 'switch') {
        const bi = call.args.findIndex((w) => ['-b', '-B', '-c', '-C', '--create', '--force-create'].includes(w));
        if (bi >= 0 && call.args[bi + 1]) overridden = call.args[bi + 1];
        else if (call.args.some((w) => isMain(w))) overridden = 'main';
        dir = at;
        continue;
      }
      if ((call.sub === 'merge' && mergeCall(call)) || call.sub === 'push' || call.sub === 'send-pack') {
        const branch = overridden ?? await branchAt(at, signal, cache);
        const intoMain = call.sub !== 'merge' && call.args.some((w) => isMain(pushDestination(w, branch)));
        if (targetsMain(call, branch) || intoMain) found.push({ sub: call.sub === 'merge' ? 'merge' : 'push', dir: at });
      }
    }
    if (found.length === 0 && (seen.odd === true || seen.over === true)) {
      const dynamicGit = seen.text === true || commands.some((ws) => ws.some((w) => baseName(w) === 'git' || baseName(w) === 'gh') && ws.some((w) => /\$|\u0000/.test(w)));
      if (dynamicGit) return [{ sub: 'unreadable', dir }];
    }
    return found;
  };

  // The deny reason must reach the model. Cancelling the agent here aborts the turn before dsh sends the tool result,
  // so the model never reads the reason. The model receives the deny, tells the user the reason and ends its turn.
  const stop = (reason) => ({ kind: 'deny', reason });

  /** The denial of one call as the lock sees it now, or undefined. Test gate asks again after a test of many minutes. */
  const check = async (exec) => {
    await saved;
    if (!on || (exec?.name !== 'bash' && exec?.name !== 'pwsh')) return undefined;
    const agent = exec.agent; const session = agent?.session;
    if (!session || typeof agent?.id !== 'string') return undefined;
    const rootId = rootOf(agent.id);
    if (rootId === undefined) return undefined;
    const rootAgent = agents()?.get?.(rootId);
    const rootSession = rootAgent?.session ?? (rootId === agent.id ? session : undefined);
    if (!rootSession) return undefined;
    const text = host.argsOf(exec.arguments)?.command;
    if (typeof text !== 'string' || !/\bgit\b|\bgh\b/.test(text)) return undefined;
    let kept = false;
    try { kept = mergeKept(rootSession.snapshotEvents?.() ?? []); } catch { kept = false; }
    if (!kept) return undefined;
    const cwd = folderOf(session) ?? folderOf(rootSession);
    if (!cwd) return undefined;
    await settle(rootId);
    const targets = await mergeTargetsMain(text, exec.name === 'pwsh', cwd, exec.signal);
    if (targets.length === 0) return undefined;
    const what = targets[0].sub === 'unreadable' ? 'unreadable git/gh merge or push command' : targets[0].sub === 'push' ? 'push into main' : 'merge into main';
    const head = `Composer Plus review lock: the ${what} was stopped before it ran. `;
    const tail = ' The lock does not start a second review round. Tell the user this reason and end the turn.';
    if ([...runs.values()].some((run) => run.rootId === rootId && !run.skip)) return stop(`${head}The reviewer subagent is still running or its result is not recorded yet.${tail}`);
    const rec = reviews.get(rootId);
    if (rec && rec.pass === true) return undefined;
    if (!rec) return stop(`${head}No reviewer subagent run is recorded for this chat.${tail}`);
    const earlier = rec.blockedBy ? ` (${rec.blockedBy})` : '';
    return stop(`${head}${rec.reason ?? rec.status}${earlier}.${tail}`);
  };
  ctx.on?.('tools/pre-execute', async (exec, next) => {
    const decision = await next();
    return decision?.kind === 'allow' || decision?.kind === 'ask' ? await check(exec) ?? decision : decision;
  });

  ctx.connection?.fetch?.register({
    path: REVIEW_LOCK_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: async (request) => {
      await saved;
      if (!host.desktopRequest(ctx, request)) return host.json({ error: 'Desktop authentication required' }, 403);
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return host.json({ error: 'Invalid request' }, 400); }
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.on !== 'boolean') return host.json({ error: 'Invalid request' }, 400);
        try { await setOn(body.on); } catch { return host.json({ error: 'Could not save the setting' }, 503); }
      }
      return host.json({ on });
    },
  });
  return { ready: saved, isOn: () => on, reviews, runs, settle, check };
}
