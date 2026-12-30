// Test gate, part 1: which files does a shell command put on main? It reads the merges and pushes of a bash or pwsh text,
// follows `cd`, `git -C` and `git checkout`, and answers the git tree of each new state of main. It runs only git commands
// that read. What it cannot read (a variable as the branch, a commit and a push in one text) is refused with the form that
// works, because a guess could let files through that no test saw.
// shortcut: only main and master count. A git alias, push.default=matching, a script that merges, and a push after a
// `git checkout` that failed (`git checkout x; git push`) are not seen. The push of main is the last check: it also finds
// a commit, a reset or a rebase that an earlier command made on main.
import { realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, resolve } from 'node:path';
import { gitSubcommand } from './review-lock.mjs';

export const isMain = (name) => name === 'main' || name === 'master';
const baseName = (w) => String(w).split(/[\\/]/).at(-1).replace(/\.exe$/i, '').toLowerCase();
const UNREAD = /[$`\0\x02*?[]/; // a variable, a substitution or a wildcard: the shell makes the text later
/** A name that cannot be read and that can be main: its text before the variable starts like main (`$B`, not `feat/$B`). */
const maybeMain = (name) => UNREAD.test(name) && ['main', 'master'].some((m) => m.startsWith(name.slice(0, name.search(UNREAD))));
const KEYWORDS = new Set(['!', 'if', 'then', 'else', 'elif', 'do', 'while', 'until', 'time', 'coproc', '{']);
const ASSIGN = /^[A-Za-z_]\w*\+?=/;
const REDIRECT = /^(?:\d*|&|\*)[<>]+[|&]?(.*)$/s;
const CD = new Set(['cd', 'chdir', 'pushd', 'set-location', 'sl']);
const SHELL = /^(?:(?:ba|z|da|k)?sh|pwsh|powershell)$/;
const SUBSHELL_CD = /[(`][^()`]*\b(?:cd|chdir|pushd|sl|set-location)\b/i;
const SHA = /^[0-9a-f]{7,64}$/;
const REMOTE_MAIN = /^(?:refs\/remotes\/)?[^/]+\/(?:main|master)$/;
/** Commands that move no commit and no branch, so a merge or a push may follow them in the same text. */
const QUIET = new Set(['echo', 'printf', 'true', 'false', ':', 'set', 'export', 'pwd', 'date', 'uptime', 'sleep', 'test', '[', '[[', 'ls', 'cat', 'head', 'tail', 'grep', 'rg', 'wc', 'sort',
  'cut', 'tr', 'uniq', 'jq', 'sed', 'awk', 'tee', 'mkdir', 'touch', 'cp', 'find', 'diff', 'stat', 'which', 'for', 'case', 'fi', 'done', 'esac', '}', 'eval', 'exit', 'write-output', 'write-host']);
const QUIET_GIT = new Set(['status', 'log', 'diff', 'show', 'rev-parse', 'rev-list', 'merge-base', 'merge-tree', 'ls-files', 'ls-remote', 'ls-tree', 'cat-file', 'describe',
  'for-each-ref', 'show-ref', 'shortlog', 'blame', 'grep', 'help', 'version', 'check-ignore', 'diff-tree', 'show-branch', 'whatchanged', 'add', 'restore', 'clean', 'rm', 'mv', 'apply',
  'tag', 'remote', 'config']);
/** The commands that move no commit with these first arguments (`npm test && git merge x`). */
const QUIET_FORM = { branch: /^(?:--show-current|--list|-l|-a|--all|-r|--remotes|-v+|--verbose|--contains|--merged|--no-merged)?$/, stash: /^(?!branch$)/ };
const PACKAGE = /^(?:npm|pnpm|yarn|bun)$/;
const QUIET_PACKAGE = /^(?:t|test|ci|i|install|ls|view)$/;
const MERGE_VALUE = { short: 'mFsX', long: ['--message', '--file', '--strategy', '--strategy-option', '--into-name', '--cleanup'] };
const PUSH_VALUE = { short: 'o', long: ['--repo', '--push-option', '--receive-pack', '--exec'] };
const FETCH_VALUE = { short: 'josX', long: ['--depth', '--deepen', '--jobs', '--upload-pack', '--server-option', '--refmap', '--strategy', '--strategy-option'] };
const NEW_BRANCH = /^(?:-[bBcC]|--create|--force-create|--orphan)$/;
const NO_VALUE = { short: '', long: [] };
const HUB_VALUE = { short: 'R', long: ['--repo', '--hostname'] };
const isFolder = (dir) => stat(dir).then((s) => s.isDirectory(), () => false);

/** The plain words of git arguments: no options, no option values and no redirects. `options` gets each option word. */
function positionals(args, { short, long }, options = []) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (w === '--') { out.push(...args.slice(i + 1)); break; }
    if (w.startsWith('--')) { options.push(w); if (long.includes(w)) i += 1; continue; }
    if (/^-./.test(w)) {
      options.push(w);
      const at = [...w].findIndex((c, k) => k > 0 && short.includes(c));
      if (at === w.length - 1) i += 1; // the value is the next word (-m text), else the rest of this one (-mtext)
      continue;
    }
    const redirect = REDIRECT.exec(w);
    if (redirect !== null) { if (redirect[1] === '') i += 1; continue; }
    out.push(w);
  }
  return out;
}

/** The git or gh command of a simple command, also behind a wrapper (`timeout 9 git …`, `perl -e '…' git …`, `if git …`).
 * A program that takes the word only as data (`echo git merge x`, `ssh host git …`) has none. */
function gitWords(words, dataPrograms) {
  for (let k = 0; k < words.length; k++) {
    const name = baseName(words[k]);
    if (name === 'git' || name === 'gh') {
      // xargs adds words that the text does not show.
      return words.slice(0, k).some((w) => baseName(w) === 'xargs') ? [...words.slice(k), '$'] : words.slice(k);
    }
    if (!KEYWORDS.has(words[k]) && !ASSIGN.test(words[k]) && (name === 'ssh' || dataPrograms.has(name))) return undefined;
  }
  return undefined;
}

class Unread extends Error {}
const FOLDER = 'It cannot read the folder or the branch of this command. Write the full path and the branch name, without a variable, and make a new folder or change the branch in its own call first.';
const COMMAND = 'It cannot read this git command. Write its subcommand without a variable.';
const NAME = 'It cannot read the branch name. Write the name in the command, without a variable.';
const OWN = 'An earlier command of the same call can change the commit that goes to main. Run the merge or the push in its own call.';
const FETCH = 'Run git fetch in its own call first. Then run the merge or the push.';
const PULL = 'Run git fetch in its own call first. Then use git merge with the name of the fetched branch.';
const ONE = 'Merge one branch at a time.';
const GITHUB = 'It cannot test a merge that GitHub makes. Fetch the branch, merge it into main on this computer with git merge, then push main.';
const behind = (name) => `main has commits that ${name} does not have, so a test of ${name} does not show the merged files. Merge main into ${name} first and correct the conflicts there. Then merge ${name} into main.`;

/** The folders, branches and commits that a shell text sees while its commands run one after the other. */
function repoState(runGit, signal) {
  const folders = new Map(); // path → {dir, repo, branch, at}: `branch` is undefined on a detached HEAD, `at` its new commit
  const trees = new Map(); // the git folder of a working tree → the same state, also for a folder below it
  const tips = new Map(); // a branch that this text moved → {commit, tree}: its files after the command
  const ask = async (dir, args) => {
    const r = await runGit(dir, args, signal);
    if (r.code === 0) return r.stdout.trim();
    signal?.throwIfAborted();
    if (r.code === 1 || r.code === 128) return undefined;
    throw new Unread('git gave no answer. Run the command again.');
  };
  const keyOf = (f, branch) => `${f.repo}\0${branch ?? `\0${f.dir}`}`;
  const revision = async (dir, name) => {
    const commit = name.startsWith('-') ? undefined : await ask(dir, ['rev-parse', '--verify', '--quiet', `${name}^{commit}`]);
    return commit === undefined ? undefined : { commit, tree: await ask(dir, ['rev-parse', '--verify', '--quiet', `${commit}^{tree}`]) };
  };
  return {
    ask, revision,
    /** The state of a folder, or undefined for a missing folder and outside a repository. */
    async folder(dir) {
      if (!folders.has(dir)) {
        const paths = await isFolder(dir) ? await ask(dir, ['rev-parse', '--git-common-dir', '--git-dir']) : undefined;
        const [repo, own] = await Promise.all((paths ?? '').split('\n').map((p) => realpath(resolve(dir, p)).catch(() => resolve(dir, p))));
        if (paths !== undefined && !trees.has(own)) trees.set(own, { dir, repo, branch: await ask(dir, ['symbolic-ref', '--short', '-q', 'HEAD']) });
        folders.set(dir, paths === undefined ? undefined : trees.get(own));
      }
      return folders.get(dir);
    },
    known: (f, branch) => tips.has(keyOf(f, branch)),
    move(f, branch, tip) { tips.set(keyOf(f, branch), tip); },
    /** The commit and the tree of a name as this text left them, or undefined when git does not know the name. */
    async state(f, name) {
      if (name === '-' || UNREAD.test(name)) throw new Unread(NAME);
      const head = name === 'HEAD' || name === '@';
      const branch = head ? f.branch : name.replace(/^(?:refs\/)?heads\//, '');
      const tip = tips.get(keyOf(f, branch));
      if (tip !== undefined) return tip;
      if (tips.size > 0 && !head && /[~^@:]/.test(name)) throw new Unread(OWN); // main~1 after a merge: git reads it later
      return revision(f.dir, !head ? name : f.branch !== undefined ? `refs/heads/${f.branch}` : f.at ?? 'HEAD');
    },
    ancestor: async (f, a, b) => (await ask(f.dir, ['merge-base', '--is-ancestor', a, b])) !== undefined,
    /** The short name of a branch's upstream or push target (`origin/main`), or undefined. */
    follows: (f, what) => (f.branch === undefined ? undefined : ask(f.dir, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', `${f.branch}@{${what}}`])),
  };
}

/** What a bash or pwsh text puts on main, in the order of its commands: `{what: 'merge' | 'push', dir, main, name, commit,
 * tree}` for each new state of main, and `{refuse, dir?}` for a command that cannot be read. `commands` are the simple
 * commands of the text (shellCommands), `runGit(dir, args, signal)` runs a git command that only reads. */
export async function mainChanges({ text, commands, cwd, dataPrograms, runGit, signal }) {
  const git = repoState(runGit, signal);
  const found = [];
  // The reader does not show where a subshell ends, so its `cd` can hold or not: then each folder of the text counts.
  const leak = SUBSHELL_CD.test(text) || commands.some((words) => words.some((w) => SHELL.test(baseName(w))) && words.some((w) => /^[-/]\w*c/i.test(w)));
  const dirs = [cwd];
  let moved = false; // a command that is not known ran: it can have moved a commit
  let fetched = false; // the names of a remote can point to other commits now
  let added = false; // a folder can exist later that does not exist now

  const folder = async (dir) => {
    if (dir === undefined) throw new Unread(FOLDER);
    const f = await git.folder(dir);
    if (f?.unknown || (f === undefined && added && !(await isFolder(dir)))) throw new Unread(FOLDER);
    return f;
  };
  /** The state of a name: undefined when git does not know it, null when this text can have changed it. */
  const tipOf = async (f, name) => {
    const tip = await git.state(f, name);
    const own = name === 'HEAD' || name === '@' || SHA.test(name) || git.known(f, name);
    return fetched && !own && (await git.revision(f.dir, `refs/heads/${name}`)) === undefined ? null : tip;
  };
  /** The same without a refusal: a name that cannot be read counts as a changed one. */
  const maybe = (f, name) => tipOf(f, name).catch((error) => { if (error instanceof Unread) return null; throw error; });
  const published = async (f, commit, remote = '*') => {
    const at = /^[\w.-]+$/.test(remote) ? remote : '*';
    const refs = await git.ask(f.dir, ['for-each-ref', '--format=%(refname)', `refs/remotes/${at}/main`, `refs/remotes/${at}/master`]);
    for (const ref of (refs ?? '').split('\n')) if (ref !== '' && await git.ancestor(f, commit, ref)) return true;
    return false;
  };
  /** The state after a merge of `from` into `base`: one of the two when it has the commits of the other, else null. */
  const joined = async (f, base, from) => {
    if (base === null || from === null || from === undefined) return null;
    if (base !== undefined && await git.ancestor(f, from.commit, base.commit)) return base;
    return base === undefined || await git.ancestor(f, base.commit, from.commit) ? from : null;
  };

  const merge = async (f, args) => {
    const options = [];
    const names = positionals(args, MERGE_VALUE, options);
    if (options.includes('--abort') || options.includes('--quit')) return;
    if (options.includes('--continue')) { moved = true; return; }
    const name = names[0] ?? await git.follows(f, 'upstream');
    if (name === undefined) return; // git has nothing to merge
    if (!isMain(f.branch)) {
      git.move(f, f.branch, names.length > 1 ? null : await joined(f, await tipOf(f, 'HEAD'), await maybe(f, name)));
      return;
    }
    if (names.length > 1) throw new Unread(ONE);
    const update = REMOTE_MAIN.test(name); // main as the remote has it: nothing new for main
    if (moved && !update) throw new Unread(OWN);
    const from = await tipOf(f, name);
    if (from === undefined) return; // git does not know the name, so it merges nothing
    const base = await tipOf(f, 'HEAD');
    const next = await joined(f, base, from);
    if (update) { git.move(f, f.branch, next); return; }
    if (from === null) throw new Unread(FETCH);
    if (base === null) throw new Unread(OWN);
    if (next === null) throw new Unread(behind(name));
    git.move(f, f.branch, next);
    if (next === base || await published(f, next.commit)) return;
    found.push({ what: 'merge', dir: f.dir, main: f.branch, name, ...next });
  };

  const push = async (dir, args) => {
    const options = [];
    const [remote, ...refs] = positionals(args, PUSH_VALUE, options);
    if (options.some((o) => o === '--dry-run' || o === '--delete' || /^-[a-np-z]*[nd]/.test(o))) return;
    const all = options.some((o) => o === '--all' || o === '--branches' || o === '--mirror');
    if (refs.length === 0 && !all && options.includes('--tags')) return;
    const targets = []; // [the name of the pushed commit, the branch on the remote]; an undefined branch: the current one
    for (let i = 0; i < refs.length; i++) {
      if (refs[i] === 'tag') { i += 1; continue; }
      const w = refs[i].replace(/^\+/, '');
      const colon = w.indexOf(':');
      if (w === ':') { targets.push(['main', 'main'], ['master', 'master']); continue; }
      if (colon === 0) continue; // `:name` deletes
      const to = (colon < 0 ? w : w.slice(colon + 1)).replace(/^(?:refs\/)?heads\//, '');
      targets.push([colon < 0 ? w : w.slice(0, colon), to === 'HEAD' || to === '@' ? undefined : to]);
    }
    if (all) targets.push(['refs/heads/main', 'main'], ['refs/heads/master', 'master']);
    if (targets.length > 0 && targets.every(([, to]) => to !== undefined && !isMain(to) && !maybeMain(to))) return;
    const f = await folder(dir);
    if (f === undefined) return;
    const target = f.branch === undefined ? undefined : await git.follows(f, 'push');
    if (targets.length === 0) targets.push(['HEAD', target !== undefined && REMOTE_MAIN.test(target) ? target.split('/').at(-1) : undefined]);
    for (const [name, named] of targets) {
      const to = named ?? f.branch;
      if (to !== undefined && maybeMain(to)) throw new Unread(NAME);
      if (!isMain(to)) continue;
      if (moved && !SHA.test(name)) throw new Unread(OWN);
      const tip = await tipOf(f, name);
      if (tip === undefined) continue; // git does not know the name, so it pushes nothing
      if (tip === null) throw new Unread(OWN);
      if (await published(f, tip.commit, remote ?? target?.split('/')[0])) continue;
      found.push({ what: 'push', dir: f.dir, main: to, name, ...tip });
    }
  };

  /** `git fetch . x:main` moves main without a merge. */
  const fetchRefs = (refs) => {
    for (const w of refs) {
      const [from, to] = w.replace(/^\+/, '').split(':').map((x) => x.replace(/^(?:refs\/)?heads\//, ''));
      if (to === undefined) continue;
      if (isMain(to) && !isMain(from)) throw new Unread(PULL);
      if (UNREAD.test(to) && !to.startsWith('refs/remotes/')) moved = true;
    }
  };
  const pull = async (f, args) => {
    const [, ...refs] = positionals(args, FETCH_VALUE);
    fetchRefs(refs);
    if (isMain(f.branch)) {
      const up = refs.length > 0 ? undefined : await git.follows(f, 'upstream');
      const update = refs.length > 0 ? refs.every((w) => isMain(w.replace(/^\+/, '').split(':')[0].replace(/^(?:refs\/)?heads\//, ''))) : up === undefined || REMOTE_MAIN.test(up);
      if (!update) throw new Unread(PULL);
    }
    git.move(f, f.branch, null);
  };

  const checkout = async (f, args) => {
    const at = args.findIndex((w) => NEW_BRANCH.test(w));
    const [name, ...files] = positionals(at < 0 ? args : [...args.slice(0, at), ...args.slice(at + 2)], NO_VALUE);
    if (at >= 0) {
      const tip = args[at] === '--orphan' ? null : await maybe(f, name ?? 'HEAD');
      f.branch = args[at + 1];
      f.unknown = f.branch === undefined || maybeMain(f.branch);
      if (!f.unknown) git.move(f, f.branch, tip ?? null);
      return;
    }
    const dash = args.indexOf('--');
    if (files.length > 0 || (dash >= 0 && dash < args.length - 1)) return; // it restores files
    const detach = args.includes('--detach') || args.includes('-d');
    if (name === undefined && !detach) return;
    if (name === '-' || maybeMain(name ?? '')) { f.unknown = true; return; }
    if (!detach && (git.known(f, name) || await git.revision(f.dir, `refs/heads/${name}`) !== undefined)) { f.branch = name; return; }
    const remote = detach ? undefined : await git.revision(f.dir, `refs/remotes/origin/${name}`);
    const tip = remote ?? await maybe(f, name ?? 'HEAD');
    if (tip === undefined && !fetched) return; // a file, or git does not know the name
    const track = args.some((w) => w === '-t' || w.startsWith('--track'));
    f.branch = track ? name.split('/').slice(1).join('/') : remote !== undefined || !tip ? name : undefined;
    f.at = tip?.commit;
    git.move(f, f.branch, fetched ? null : tip);
  };
  const reset = async (f, args) => {
    const names = positionals(args, NO_VALUE);
    if (names.length !== 1) return;
    const tip = await maybe(f, names[0]);
    if (tip !== undefined) git.move(f, f.branch, tip);
  };

  const github = (words) => {
    const [group, action] = positionals(words.slice(1), HUB_VALUE);
    if (group === 'pr' && action === 'merge' ? !words.includes('--disable-auto') : group === 'api' && words.some((w) => /\/merges?(?:$|\?)|mergePullRequest|PullRequestAutoMerge/.test(w))) throw new Unread(GITHUB);
    if (group === 'pr' && (action === 'checkout' || action === 'co')) moved = true;
    if (group === 'repo' && action === 'clone') added = true;
  };
  const run = async (dir, { sub, args }) => {
    if (sub === 'push' || sub === 'send-pack') { await push(dir, args); return; }
    if (sub === 'merge') { const f = await folder(dir); if (f !== undefined) await merge(f, args); return; }
    if (sub === 'fetch') { fetchRefs(positionals(args, FETCH_VALUE).slice(1)); fetched = true; return; }
    if (sub === 'worktree' || sub === 'clone') { added = true; return; }
    if (sub === 'pull') fetched = true;
    if (sub === 'pull' || sub === 'checkout' || sub === 'switch' || sub === 'reset') {
      const f = dir === undefined ? undefined : await git.folder(dir);
      if (f !== undefined && dirs.length > 1 && leak) f.unknown = true; // only one of the folders changes
      if (f !== undefined && !f.unknown) await (sub === 'pull' ? pull : sub === 'reset' ? reset : checkout)(f, args);
      return;
    }
    if (!QUIET_GIT.has(sub) && !QUIET_FORM[sub]?.test(args[0] ?? '')) moved = true;
  };
  /** A path word below `dir`, as the shell reads it, or undefined. */
  const pathOf = (dir, word) => {
    const w = word.replaceAll('$\x01', homedir()).replaceAll('$\x03', dir ?? '$').replace(/^~(?=\/|$)/, homedir());
    if (UNREAD.test(w) || w === '-' || w.startsWith('~')) return undefined;
    return isAbsolute(w) ? resolve(w) : dir === undefined ? undefined : resolve(dir, w);
  };
  const cd = async (words) => {
    const word = words.find((w) => (w === '-' || !w.startsWith('-')) && !REDIRECT.test(w)) ?? '~';
    const next = [];
    for (const d of leak ? dirs : [dirs.at(-1)]) {
      const to = pathOf(d, word);
      // A `cd` to a missing folder fails, and the commands after a `;` stay in the old folder.
      next.push(to === undefined || await isFolder(to) ? to : added ? undefined : d);
    }
    for (const d of next) if (!leak) dirs.push(d); else if (!dirs.includes(d)) dirs.push(d);
    if (leak && dirs.length > 20) throw new Unread(FOLDER);
  };

  let here = cwd;
  try {
    for (const words of commands) {
      const at = words.findIndex((w) => !KEYWORDS.has(w) && !ASSIGN.test(w));
      if (at < 0) continue;
      const name = baseName(words[at]);
      if (CD.has(name)) { await cd(words.slice(at + 1)); continue; }
      if (name === 'popd') { dirs.push(undefined); continue; }
      const line = gitWords(words, dataPrograms);
      if (line === undefined) {
        const quiet = PACKAGE.test(name) ? QUIET_PACKAGE.test(words[at + 1] ?? '') : QUIET.has(name) || dataPrograms.has(name) || (SHELL.test(name) && words.some((w) => /^[-/]\w*c/i.test(w)));
        if (!quiet) moved = true;
        if (name === 'mkdir') added = true;
        continue;
      }
      if (baseName(line[0]) === 'gh') { github(line); continue; }
      const call = gitSubcommand(line);
      if (call === undefined) continue;
      if (UNREAD.test(call.sub)) throw new Unread(COMMAND);
      const elsewhere = words.some((w) => /^(?:--git-dir|--work-tree|GIT_DIR=|GIT_WORK_TREE=)/.test(w));
      for (const d of leak ? [...dirs] : [dirs.at(-1)]) {
        here = elsewhere ? undefined : call.dir === undefined ? d : pathOf(d, call.dir);
        await run(here, call);
      }
    }
  } catch (error) {
    if (!(error instanceof Unread)) throw error;
    return [{ refuse: error.message, dir: here ?? cwd }];
  }
  return found;
}
