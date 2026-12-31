// Review lock, part 2: did a file change after a review that reported a P0-P2 finding? The Host keeps the state of the
// repository at the end of that review. Later, a commit that goes to main must bring a new file change. It runs only git
// commands that read. It uses commits, not the folder of the reviewer: a reviewer often runs in the main folder and reads a
// branch of another working tree.
// shortcut: it does not check that the change corrects the finding. A squash of the reviewed commits on a newer main counts
// as a change when both changed the same file. A correction that is only in a merge commit, or that another branch had
// before the review ended, does not count: then one more commit is necessary.
import { lstat, realpath } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

/** The findings of a review are committed to this file before the corrections, so a change of only this file is none. */
const PLAN = 'IMPLEMENTATION_PLAN.md';
const TIME = { timeoutMs: 60000 };
const PATHS_MAX = 200; // more paths can be too long for one command: git then reads all files
const ANY = '*'; // a file whose content could not be read: no later change of it counts
const RAW = /^\s*:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) [A-Z]\d*$/;
const RAW_LOG = ['log', '--no-merges', '--ignore-missing', '--no-show-signature', '--format=', '--raw', '-r', '-z', '--root', '--no-renames', '--no-relative', '--no-abbrev', '--stdin'];
const content = (id) => (/^0+$/.test(id) ? '' : id); // git writes only zeros for a file that is not there
const key = (path, id) => `${path}\0${id}`;
const pathOf = (file) => file.slice(0, file.indexOf('\0'));

/** The output of a git command that must work. */
const read = async (runGit, cwd, args, signal, options = {}) => {
  const r = await runGit(cwd, args, signal, { ...TIME, ...options });
  if (r.code !== 0) throw new Error(`git ${args[0]} failed: ${String(r.stderr ?? '').trim().split('\n')[0] || `exit ${r.code}`}`);
  return r;
};
/** The git folder of a repository: the same for each of its working trees. */
const repoAt = async (runGit, cwd, signal) => {
  const real = await realpath(cwd);
  const path = resolve(real, (await read(runGit, real, ['rev-parse', '--git-common-dir'], signal)).stdout.trim());
  return realpath(path).catch(() => path);
};
/** The project of a git folder, as Test gate names it in its settings. */
export const projectOf = (repo) => (basename(repo) === '.git' ? dirname(repo) : repo);

/** The files that the commits of a `git log` changed, as `path\0content id` ('' for a deleted file). */
async function changedFiles(runGit, cwd, options, revisions, signal) {
  const log = await read(runGit, cwd, [...RAW_LOG, ...options], signal, { stdin: `${revisions.join('\n')}\n` });
  if (log.truncated) throw new Error('the change is too large to read');
  const parts = log.stdout.split('\0'); const files = new Set();
  for (let i = 0; i + 1 < parts.length; i++) {
    const id = RAW.exec(parts[i])?.[1];
    if (id !== undefined) files.add(key(parts[i += 1], content(id)));
  }
  return files;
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
  if (files.length === 0) return out;
  const hashed = await runGit(top, ['hash-object', '--stdin-paths'], signal, { ...TIME, stdin: `${files.join('\n')}\n` });
  const ids = hashed.stdout.trim().split('\n');
  const known = hashed.code === 0 && ids.length === files.length; // a file can go away before git reads it
  return [...out, ...files.map((path, i) => key(path, known ? ids[i] : ANY))];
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

/** True when `change` (one new state of main, from mainChanges) brings a file change from after the review. These are none:
 * the files of a reviewed state, a merge commit, a commit that main has, the reviewed files in other commits (a rebase, an
 * amend, a squash, a commit of open files) and the plan file. Undefined: the change is in another repository. */
export async function changedAfter({ runGit, state, change, signal }) {
  if (await repoAt(runGit, change.dir, signal) !== state.repo) return undefined;
  if (state.trees.has(change.tree)) return false;
  // The push after a merge: the local main has the correction, so only main as the remote has it is old.
  const main = `refs/heads/${change.main}`;
  const local = change.what === 'merge' || (await runGit(change.dir, ['merge-base', '--is-ancestor', change.commit, main], signal, TIME)).code === 1;
  const mains = ['--not', ...(local ? [main] : []), '--remotes=*/main', '--remotes=*/master'];
  // `tip...commit` keeps the commits that no tip has, and --cherry-pick also drops the patches that a tip has.
  const fresh = [...await changedFiles(runGit, change.dir, ['--right-only', '--cherry-pick', ...mains], [change.commit, ...state.tips.map((tip) => `${tip}...${change.commit}`)], signal)]
    .filter((file) => basename(pathOf(file)) !== PLAN && !state.open.has(file) && !state.open.has(key(pathOf(file), ANY)));
  if (fresh.length === 0) return false;
  // The reviewed commits that the change does not have: it can hold the same files in other commits.
  const paths = [...new Set(fresh.map(pathOf))];
  const before = await changedFiles(runGit, change.dir, ['--full-history', ...mains, change.commit, '--', ...(paths.length > PATHS_MAX ? [] : paths.map((path) => `:(top,literal)${path}`))], state.tips, signal);
  return fresh.some((file) => !before.has(file));
}
