// Review lock, part 2: did a file change after a review that reported a P0-P2 finding? The Host keeps the state of the
// repository at the end of that review. Later, a commit that goes to main must bring a new file change. It runs only git
// commands that read. It uses commits, not the folder of the reviewer: a reviewer often runs in the main folder and reads a
// branch of another working tree.
// shortcut: it does not check that the change corrects the finding, and a new commit of another branch that was merged into
// this one counts too. A conflict of a rebase or a squash that someone solved counts as a change, and with git before 2.43
// each rebase or squash over a change of main in the same file. A correction that is only in a merge commit, that another
// branch had before the review ended, or that only takes a commit out (amend, reset) does not count: one more commit does.
import { lstat, realpath } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

/** The findings of a review are committed to this file before the corrections, so a change of only this file is none. */
const PLAN = 'IMPLEMENTATION_PLAN.md';
const TIME = { timeoutMs: 60000 };
const PATHS_MAX = 200; // more paths can be too long for one command: git then reads all files
const MERGES_MAX = 50; // merges to try for one file
const UNREADABLE_MAX = 20; // open files that git cannot read, before the rest counts as not readable too
const ANY = '*'; // a file whose content could not be read: no later change of it counts
const RAW = /^\s*:(\d+) (\d+) ([0-9a-f]+) ([0-9a-f]+) [A-Z]\d*$/;
const RAW_LOG = ['log', '--no-merges', '--topo-order', '--ignore-missing', '--no-show-signature', '--format=', '--raw', '-r', '-z', '--root', '--no-renames', '--no-relative', '--no-abbrev', '--stdin'];
const content = (id) => (/^0+$/.test(id) ? '' : id); // git writes only zeros for a file that is not there
const key = (path, id) => `${path}\0${id}`;
const failed = (name, r) => new Error(`git ${name} failed: ${String(r.stderr ?? '').trim().split('\n')[0] || `exit ${r.code}`}`);

/** The output of a git command that must work. */
const read = async (runGit, cwd, args, signal, options = {}) => {
  const r = await runGit(cwd, args, signal, { ...TIME, ...options });
  if (r.code !== 0) throw failed(args[0], r);
  return r;
};
/** The git folder of a repository: the same for each of its working trees. */
export const repoAt = async (runGit, cwd, signal) => {
  const real = await realpath(cwd);
  const path = resolve(real, (await read(runGit, real, ['rev-parse', '--git-common-dir'], signal)).stdout.trim());
  return realpath(path).catch(() => path);
};
/** The project of a git folder, as Test gate names it in its settings. */
export const projectOf = (repo) => (basename(repo) === '.git' ? dirname(repo) : repo);

/** What each commit of a `git log` did with a file, newest first: its content id before (`old`) and after it (`id`), '' for no
 * file. `mode`: the commit changed the mode. */
async function fileChanges(runGit, cwd, options, revisions, signal) {
  const log = await read(runGit, cwd, [...RAW_LOG, ...options], signal, { stdin: `${revisions.join('\n')}\n` });
  if (log.truncated) throw new Error('the change is too large to read');
  const parts = log.stdout.split('\0'); const changes = [];
  for (let i = 0; i + 1 < parts.length; i++) {
    const raw = RAW.exec(parts[i]);
    if (raw !== null) changes.push({ path: parts[i += 1], old: content(raw[3]), id: content(raw[4]), mode: raw[1] !== raw[2] });
  }
  return changes;
}

/** The files of one working tree that no commit has, in the same form. */
async function openFiles(runGit, top, signal) {
  const status = await read(runGit, top, ['status', '--porcelain=v2', '-z', '--no-renames', '--untracked-files=all'], signal);
  if (status.truncated) throw new Error(`too many changed files in ${top}`);
  const out = []; const files = [];
  for (const line of status.stdout.split('\0')) {
    const changed = /^1 (?:\S+ ){6}(\S+) ([\s\S]+)$/.exec(line);
    if (changed) out.push(key(changed[2], content(changed[1]))); // the staged content can be committed alone
    const path = changed?.[2] ?? /^\? ([\s\S]+)$/.exec(line)?.[1] ?? /^u (?:\S+ ){9}([\s\S]+)$/.exec(line)?.[1];
    if (path === undefined) continue;
    const kind = await lstat(join(top, path)).catch((error) => error.code);
    if (kind === 'ENOENT' || kind === 'ENOTDIR') out.push(key(path, ''));
    else if (typeof kind === 'string' || !kind.isFile() || path.includes('\n')) out.push(key(path, ANY));
    else files.push(path);
  }
  // git stops at the first file that it cannot read (it can be gone now): only that file is unknown, and git reads the rest.
  const ids = [];
  for (let unreadable = 0; ids.length < files.length && unreadable < UNREADABLE_MAX; unreadable++) {
    const hashed = await runGit(top, ['hash-object', '--stdin-paths'], signal, { ...TIME, stdin: `${files.slice(ids.length).join('\n')}\n` });
    ids.push(...hashed.stdout.split('\n').slice(0, -1));
    if (ids.length < files.length) ids.push(ANY);
  }
  return [...out, ...files.map((path, i) => key(path, ids[i] ?? ANY))];
}

/** The repository at the end of a review: the commit and the tree of each branch, tag and working tree, and the files that
 * no commit had. `worktrees(dir, signal)` lists the working trees. */
export async function reviewedState({ runGit, worktrees, cwd, signal }) {
  const [repo, log, trees] = await Promise.all([repoAt(runGit, cwd, signal),
    read(runGit, cwd, ['log', '--no-walk=unsorted', '--all', '--no-show-signature', '--format=%H %T'], signal), worktrees(cwd, signal)]);
  if (log.truncated) throw new Error('the repository has too many branches');
  const tips = log.stdout.split('\n').filter(Boolean).map((line) => line.split(' '));
  const gone = (path) => lstat(join(path, '.git')).then(() => false, () => true); // another chat removed it meanwhile
  const open = await Promise.all(trees.map((e) => openFiles(runGit, e.path, signal).catch(async (error) => { if (await gone(e.path)) return []; throw error; })));
  return { repo, tips: [...new Set(tips.map(([commit]) => commit))], trees: new Set(tips.map(([, t]) => t)), open: new Set(open.flat()) };
}

/** The commits of main that are old: main of each remote, and the local main. After a merge, the local main has the change
 * itself: for the push, only main as the remote has it is old. */
async function oldMains(runGit, change, signal) {
  const remote = (await read(runGit, change.dir, ['rev-parse', '--remotes=*/main', '--remotes=*/master'], signal)).stdout.split('\n').filter(Boolean);
  const local = await runGit(change.dir, ['rev-parse', '--verify', '--quiet', `refs/heads/${change.main}^{commit}`], signal, TIME);
  if (local.code === 1) return remote; // no local main
  if (local.code !== 0) throw failed('rev-parse', local);
  const has = await runGit(change.dir, ['merge-base', '--is-ancestor', change.commit, local.stdout.trim()], signal, TIME);
  if (has.code !== 0 && has.code !== 1) throw failed('merge-base', has);
  return has.code === 0 ? remote : [local.stdout.trim(), ...remote];
}
/** True when git makes this new content itself from a reviewed change and a newer main, as a rebase or a squash does. */
async function onlyMerged(runGit, dir, file, reviewed, signal) {
  const ids = (name) => [...new Set(reviewed.map((r) => r[name]))].filter((id) => id !== '');
  const pairs = ids('id').flatMap((id) => ids('old').filter((old) => old !== id && old !== file.old).map((old) => [old, id]));
  if (file.old === '' || file.id === '' || pairs.length === 0) return false;
  const now = await runGit(dir, ['cat-file', 'blob', file.id], signal, TIME);
  if (now.code !== 0 || now.truncated) return false;
  for (const [old, id] of pairs.slice(0, MERGES_MAX)) {
    const merged = await runGit(dir, ['merge-file', '-p', '--object-id', file.old, old, id], signal, TIME); // it writes no file
    if (merged.code === 0 && !merged.truncated && merged.stdout === now.stdout) return true;
  }
  return false;
}

/** True when `change` (one new state of main in the repository of `state`, from mainChanges) brings a file change from after
 * the review. These are none: the files of a reviewed state, a merge commit, a commit that main has, the reviewed files in
 * other commits (a rebase, an amend, a squash, a commit of open files), a change that a later commit takes back, and the
 * plan file. */
export async function changedAfter({ runGit, state, change, signal }) {
  if (state.trees.has(change.tree)) return false;
  const mains = (await oldMains(runGit, change, signal)).map((commit) => `^${commit}`);
  // `tip...commit` keeps the commits that no tip has, and --cherry-pick also drops the patches that a tip has.
  const commits = await fileChanges(runGit, change.dir, ['--right-only', '--cherry-pick'], [change.commit, ...state.tips.map((tip) => `${tip}...${change.commit}`), ...mains], signal);
  const files = new Map(); // what these commits together did with each file: from before the oldest one to the newest one
  for (const c of commits) { const file = files.get(c.path); if (file === undefined) files.set(c.path, { ...c }); else { file.old = c.old; file.mode ||= c.mode; } }
  const fresh = [...files.values()].filter((file) => (file.id !== file.old || file.mode) && basename(file.path) !== PLAN
    && !state.open.has(key(file.path, file.id)) && !state.open.has(key(file.path, ANY)));
  if (fresh.length === 0) return false;
  // The reviewed commits that the change does not have: it can hold the same files in other commits.
  const paths = fresh.length > PATHS_MAX ? [] : fresh.map((file) => `:(top,literal)${file.path}`);
  const before = await fileChanges(runGit, change.dir, ['--full-history', '--', ...paths], [...state.tips, `^${change.commit}`, ...mains], signal);
  for (const file of fresh) {
    const reviewed = before.filter((r) => r.path === file.path);
    if (!reviewed.some((r) => r.id === file.id) && !await onlyMerged(runGit, change.dir, file, reviewed, signal)) return true;
  }
  return false;
}
