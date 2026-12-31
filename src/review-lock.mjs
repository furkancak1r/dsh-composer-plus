// Review lock: an after_review chat passes the merge gate only when its reviewer subagent changed no file and gave a
// clear verdict. The Host records tree ids before and after the reviewer run (through the Turn rollback snapshot store),
// classifies the final message, and denies a merge/push into main with the reason when the review does not count, so
// the model reads the reason and ends the turn. It never starts a review round. Another agent's write-capable tool call
// in the same folder marks the run as cannot-verify, so a changed tree is not attributed to the reviewer. Desktop-only
// switch, off by default.
// Each reviewer run is followed by its own run id: the merge is denied until every started run has a recorded result, and
// every one of them must pass, in whatever order they start and end.
// One round (owner, 2026-12-31): a review with an open P0-P2 finding needs no second review. The merge is free when a commit
// changed a file after the review (review-fix.mjs) and Test gate is on for the project, so the final files are tested. A
// later clean review does not clear the finding. The other failures of a review stay final.
// shortcut: the results stay in memory, so a restart of dsh loses them and the merge is denied. The reason says it.
import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { changedAfter, projectOf, reviewedState } from './review-fix.mjs';

export const REVIEW_LOCK_PATH = '/api/composer-plus.review-lock';
export const REVIEW_CLEAN = 'İncelenen kapsamda doğrulanmış bulgu yok.';
const REVIEW_CLEAN_EN = 'No verified findings in the reviewed scope.';
const INCOMPLETE = /İnceleme tamamlanamadı\s*:|İnceleme tamamlanamadı\b/;
// review-guard: one finding per line: [P-Level] File:Line - `Snippet` - explanation.
const FINDING_LINE = /^\[P[0-4]\]\s+\S.*?\s+-\s+`[^`]+`\s+-\s+\S/;
// Loose blocking detector: a line that starts with [P0], [P1] or [P2] after any marks of a list, a number, a heading, a quote,
// a table or bold text, so a blocking finding never slips through because of its format.
const BLOCKING_FINDING_LOOSE = /^(?:[-*•>#|_`\s]|\d{1,3}[.)])*\[P[0-2]\]/i;
const REVIEWER_ROLE_RE = /\breview|inceleme|denetim/i;
const NON_REVIEWER_ROLE_RE = /\b(?:worker|coder|builder|research|explorer|planner|browser|fixer|implementer)\b/i;
const REVIEWER_TASK_RE = /\breview-guard\b|\bcode review\b|\breview (?:the )?(?:final )?diff\b|\bdiff(?:'i|'ini)?\s+incele|\binceleme(?:ci|yi)?\s+(?:yap|çalıştır)\b/i;
// A sentence can also only speak about a review. Before the name of the review: a correction ("Fix the review-guard …"),
// its findings, the line of a chat that starts its own reviewer, a "do not", or another agent that will do it.
const ABOUT_BEFORE = [/^\W*(?:\d+\W+)?(?:(?:please|now|then|first|next|you must|you should)\s+)*(?:fix|correct|repair|resolve|address|implement)\b/i,
  /\bfindings?\s+(?:of|from|by|in)\s+(?:the\s+)?$/i, /\bbefore any merge\b/i, /\b(?:do not|don't|never|no|without)\s+(?:[\w-]+\s+){0,3}$/i, /(?<!\byou )\bwill\s+(?:[\w-]+\s+){0,4}$/i];
// After it: what the review gives or gave ("review-guard reported …").
const ABOUT_AFTER = /^\W{0,3}\s*(?:findings?|bulgu\S*|comments?|results?|reports?|reported|gives?|gave|finds?|found|says?|said|runs|ran|passe[sd]|is|was|has|had)\b/i;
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

const texts = (...values) => values.filter((v) => typeof v === 'string' && v.trim() !== '');
/** True when a task text asks for a review. "Auto review" is another gate. A sentence that only speaks about one does not count. */
export const reviewTask = (text) => text.replace(/\bauto[\s-]+review\b/gi, ' ').split(/(?<=[.!?;])\s+|\n+/).some((sentence) => {
  const name = REVIEWER_TASK_RE.exec(sentence);
  if (name === null) return false;
  const before = sentence.slice(0, name.index);
  return !ABOUT_BEFORE.some((re) => re.test(before)) && !ABOUT_AFTER.test(sentence.slice(name.index + name[0].length));
});
/** The task text in an event of a subagent's log, or undefined. dsh 0.2.3 and later send it as a message of the parent agent. */
export function taskOf(event) {
  if (event?.type !== 'user/message') return undefined;
  const kind = event.data?.source?.kind;
  if (kind !== undefined && kind !== 'user' && kind !== 'agent-message') return undefined;
  const text = blocksText(event.data?.content).trim();
  return text === '' || HARNESS_USER_PREFIX.test(text) ? undefined : text;
}
/** Is this run of a direct subagent a review? Its role decides, then its task. Undefined: nothing tells it now. dsh sends the
 * task after `subagent/start`. `calls`: the subagent calls of the parent, so that parallel subagents never swap their texts. */
export function isReviewerRun({ info, header, calls = [], task }) {
  const call = task === undefined ? (calls.length === 1 ? calls[0] : undefined) : calls.find((a) => texts(a.prompt, a.task).some((t) => task.includes(t.trim())));
  for (const roles of [texts(info?.preset, info?.agentPreset, info?.agent_preset, info?.role, info?.name, header?.preset, header?.agentPreset, header?.role, header?.title),
    texts(call?.agent_preset, call?.preset, call?.role, call?.name)]) {
    if (roles.some((r) => REVIEWER_ROLE_RE.test(r) && !/\bfix|\bcorrect|düzelt/i.test(r))) return true; // "review-fixes" is no role: the task decides
    if (roles.some((r) => NON_REVIEWER_ROLE_RE.test(r))) return false;
  }
  const tasks = texts(info?.description, info?.prompt, info?.task, header?.description, call?.description, call?.prompt, call?.task, task);
  return tasks.length === 0 ? undefined : tasks.some(reviewTask);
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
/** `git push origin :main` deletes main. Test gate's reader takes it for a push of the current branch. */
const DELETES_MAIN = /(?:^|\s)['"]?\+?:(?:(?:refs\/)?heads\/)?(?:main|master)(?![\w./-])/;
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
 * `quietTools`: read-only tool names; `cwdOf(session)`: working folder; `runGit(cwd, args, signal, options)`: read-only git;
 * `worktrees(cwd, signal)`: the working trees; `mainChanges({text, pwsh, cwd, signal})`: what a shell text puts on main, as
 * Test gate reads it; `testGate(project)`: 'on', 'off' or 'skipped', and it throws when the settings cannot be read.
 */
export function installReviewLock(ctx, home, { snapshots, get, mergeKept, quietTools, cwdOf, runGit, worktrees, mainChanges, testGate, on: initial, dir = join(home, 'storages', 'dsh-composer-plus') } = {}) {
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
  /** Waits for the results of the runs that ended (of one chat, or of all chats). A run that did not end is not awaited. */
  const settle = async (rootId) => { await Promise.allSettled([...runs.values()].filter((run) => rootId === undefined || run.rootId === rootId).map((run) => run.finish)); };

  const parentOf = (id) => { let p = parents.get(id); if (p === undefined) { try { p = agents()?.get?.(id)?.session?.header?.parentSession; } catch { p = undefined; } } return typeof p === 'string' && p !== '' ? p : undefined; };
  const rootOf = (id) => { let at = id; const seen = new Set(); while (typeof at === 'string' && at !== '' && !seen.has(at)) { seen.add(at); let a; try { a = agents()?.get?.(at); } catch { a = undefined; } if (a?.session?.header?.origin !== 'subagent') return at; at = parentOf(at); } return undefined; };
  const within = (id, ancestor) => { let at = id; const seen = new Set(); while (typeof at === 'string' && at !== '' && !seen.has(at)) { if (at === ancestor) return true; seen.add(at); at = parentOf(at); } return false; };
  const folderOf = (session) => { try { const cwd = cwdOf?.(session); if (typeof cwd === 'string' && cwd !== '') return cwd; } catch { /* fall through */ } const cwd = session?.header?.cwd; return typeof cwd === 'string' && cwd !== '' ? cwd : undefined; };
  const lockOf = (rootId) => { try { const a = agents()?.get?.(rootId); return mergeKept(a?.session?.snapshotEvents?.() ?? []); } catch { return false; } };
  const inherited = (session) => (Number.isSafeInteger(session?.inheritedEventCount) && session.inheritedEventCount > 0 ? session.inheritedEventCount : 0);
  /** The subagent calls that this chat made, newest first (a fork starts with a copy of the calls of its parent). */
  const callsOf = (rootId) => {
    let events = [];
    try { const session = agents()?.get?.(rootId)?.session; events = (session?.snapshotEvents?.() ?? []).slice(inherited(session)); } catch { /* the task text is enough */ }
    return events.filter((e) => e?.type === 'tool/call' && (e.data?.name === 'subagent' || e.data?.name === 'subagent_fork'))
      .map((e) => { try { return host.argsOf(e.data.arguments); } catch { return undefined; } }).filter((a) => a && typeof a === 'object').reverse();
  };
  /** Decides if a run is a review, and stops to follow another one. A run that nothing describes counts as a review. */
  const decide = (run, task) => {
    run.review = isReviewerRun({ info: run.info, header: run.header, calls: callsOf(run.rootId), task });
    if (run.review === false) { run.skip = true; runs.delete(run.runId); }
  };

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
    // Only a review counts: a coding or research subagent must not lock the chat. dsh sends the task after this event, so a
    // run without a role is followed until its task is there.
    const header = child?.session?.header;
    const review = isReviewerRun({ info, header });
    if (review === false) return;
    const cwd = folderOf(child?.session) ?? folderOf(parent?.session);
    const run = { runId: info.runId, childId: info.id, rootId, cwd, info, header, review, realFolder: undefined, before: undefined, startError: undefined, contaminated: false, skip: false, finish: undefined };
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
  ctx.on?.('session/event', (session, event) => {
    if (runs.size === 0 || event?.type !== 'user/message' || event.seq < inherited(session)) return;
    for (const run of runs.values()) {
      if (run.childId !== session?.id || run.review !== undefined || run.finish) continue;
      const task = taskOf(event);
      if (task !== undefined) decide(run, task);
    }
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
    if (run.review === undefined) decide(run);
    if (run.review === false) return;
    run.finish = (async () => {
      try {
        await run.ready;
        if (run.skip) return;
        let outcome;
        try {
          if (run.startError !== undefined) throw new Error(run.startError);
          if (typeof run.before !== 'string') throw new Error('the before snapshot is missing');
          const failed = info.stopReason !== 'completed' && blocksText(info.lastAssistantMessage).trim() !== '';
          const verdict = classifyVerdict(info.lastAssistantMessage);
          // Read together with the snapshot: the chat starts its corrections when it gets the findings.
          const state = failed || verdict.kind !== 'blocking-findings' ? undefined : reviewedState({ runGit, worktrees, cwd: run.cwd });
          state?.catch(() => {});
          const after = await snapshots.snapshot(run.childId, run.cwd, 1);
          if (typeof after !== 'string' || after === '') throw new Error('the after snapshot failed');
          if (failed) {
            outcome = { pass: false, status: 'reviewer-failed', reason: 'the reviewer run did not complete' };
          } else {
            outcome = reviewOutcome({ before: run.before, after, verdict, contaminated: run.contaminated });
            if (outcome.status === 'blocking-findings') outcome.state = await state;
          }
        } catch (error) {
          outcome = { pass: false, status: 'snapshot-error', reason: `the folder snapshot failed: ${String(error?.message ?? error)}` };
        }
        let result = { ...outcome, runId: run.runId, childId: run.childId };
        // Read at the end, not at the start: a parallel run that failed meanwhile must block too.
        // A failure stays, and a clean run does not clear an open P0-P2 finding: only a file change after it does (check).
        // A new failure or a new finding takes the place of an open finding, so the newest finding needs a change after it.
        const earlier = reviews.get(run.rootId);
        if (earlier?.pass === false && (earlier.state === undefined || result.pass)) result = { ...earlier, blockedBy: 'an earlier review run of this chat' };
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
  const errorText = (error) => String(error?.message ?? error).slice(0, 200);
  const END = 'Tell the user this reason and end the turn.';

  /** Why a command must not run while a P0-P2 finding of the review `rec` is open, or undefined. `targets` and `changes` are
   * the two readings of the command: each new state of main must have a file change from after the review. */
  const openFinding = async (rec, text, targets, changes, signal) => {
    const pushes = (list, name) => list.filter((t) => t[name] === 'push').length;
    const unread = changes.find((c) => c.refuse !== undefined)?.refuse ?? (targets.some((t) => t.sub === 'unreadable') ? 'It cannot read this command. Write one plain merge or push in each call.' : undefined);
    if (unread !== undefined) return `${rec.reason}. ${unread}`;
    // A merge that brings nothing new for main (an update from origin/main) is free. A push without a new commit can delete main.
    if (DELETES_MAIN.test(text) || pushes(targets, 'sub') > pushes(changes, 'what')) return `${rec.reason}. This push has no new commit for main. ${END}`;
    for (const change of changes) {
      let changed;
      try { changed = await changedAfter({ runGit, state: rec.state, change, signal }); } catch (error) { return `${rec.reason}. The lock could not read what changed after that review (${errorText(error)}). ${END}`; }
      if (changed === undefined) return `${rec.reason}. That review was in another repository, so it does not count for this one. ${END}`;
      if (!changed) return `${rec.reason}, and no commit in this command changes a file after that review. Correct the findings, commit the corrections, then run this command again. A merge of main into the branch, a rebase, a commit of the reviewed files and a change of only IMPLEMENTATION_PLAN.md do not count. A second review is not necessary.`;
      let gate;
      try { gate = await testGate(projectOf(rec.state.repo)); } catch (error) { gate = `not readable (${errorText(error)})`; }
      if (gate !== 'on') return `${rec.reason}. Files changed after that review, but Test gate is ${gate === 'skipped' ? 'set to "Merge without a test" for this project' : gate}, so no test runs on the final files. A second review does not help. The user switches the test on in Settings → Composer Plus → Test gate. Only the user can change this setting. ${END}`;
    }
    return undefined;
  };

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
    const args = host.argsOf(exec.arguments); const text = args?.command;
    if (typeof text !== 'string' || !/\bgit\b|\bgh\b/.test(text)) return undefined;
    let kept = false;
    try { kept = mergeKept(rootSession.snapshotEvents?.() ?? []); } catch { kept = false; }
    if (!kept) return undefined;
    let cwd = folderOf(session) ?? folderOf(rootSession);
    if (!cwd) return undefined;
    if (typeof args.workdir === 'string' && args.workdir !== '') cwd = resolve(cwd, args.workdir.replace(/^~(?=\/|$)/, homedir()));
    await settle(rootId);
    const running = [...runs.values()].some((run) => run.rootId === rootId && !run.skip);
    const rec = reviews.get(rootId);
    if (!running && rec?.pass === true) return undefined;
    const pwsh = exec.name === 'pwsh';
    const targets = await mergeTargetsMain(text, pwsh, cwd, exec.signal);
    // Test gate's reader also sees a command behind `perl -e 'alarm 9; exec @ARGV'`, `timeout` or `env`. A command of an
    // unknown repository that it cannot read (`lost`) counts only while a finding is open.
    const changes = (await mainChanges({ text, pwsh, cwd, signal: exec.signal }).catch((error) => [{ refuse: `The lock could not read this command (${errorText(error)}).`, lost: true }]))
      .filter((c) => !c.lost || rec?.state !== undefined);
    const first = targets[0]?.sub ?? (changes[0]?.refuse === undefined ? changes[0]?.what : 'unreadable');
    if (first === undefined) return undefined;
    const what = first === 'unreadable' ? 'unreadable git/gh merge or push command' : first === 'push' ? 'push into main' : 'merge into main';
    const head = `Composer Plus review lock: the ${what} was stopped before it ran. `;
    const tail = ` The lock does not start a second review round. ${END}`;
    if (running) return stop(`${head}The reviewer subagent is still running or its result is not recorded yet.${tail}`);
    if (rec?.state !== undefined) {
      const reason = await openFinding(rec, text, targets, changes, exec.signal);
      return reason === undefined ? undefined : stop(head + reason[0].toUpperCase() + reason.slice(1));
    }
    if (!rec && targets.length === 0 && changes.every((c) => c.refuse !== undefined)) return stop(head + changes[0].refuse);
    if (!rec) return stop(`${head}No reviewer subagent run is recorded for this chat. The lock keeps the results in memory only: a restart of dsh loses them, and a review before the lock was on has none.${tail}`);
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
