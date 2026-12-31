// Test gate, part 1: which files does a shell command put on main? It reads the merges and pushes of a bash or pwsh text,
// follows `cd`, `git -C` and `git checkout`, and answers the git tree of each new state of main. It runs only git commands
// that read. What it cannot read (a variable as the branch, a commit and a push in one text) is refused with the form that
// works, because a guess could let files through that no test saw.
// shortcut: only main and master count. A git alias, push.default=matching, a script or another interpreter that merges,
// and a push after a `git checkout` that failed (`git checkout x; git push`) are not seen. The push of main is the last
// check: it also finds a commit, a reset or a rebase that an earlier command made on main.
import { realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, resolve } from 'node:path';
import { gitSubcommand } from './review-lock.mjs';

export const isMain = (name) => name === 'main' || name === 'master';
const baseName = (w) => String(w).split(/[\\/]/).at(-1).replace(/\.exe$/i, '').toLowerCase();
const UNREAD = /[$`\0\x02*?[]|\{[^{}]*(?:,|\.\.)|\{\}/; // a variable, a substitution, a wildcard, {a,b} or the {} of xargs: the text comes later
const MAIN_NAMES = ['main', 'master'].flatMap((m) => [m, `heads/${m}`, `refs/heads/${m}`]);
/** A name that cannot be read and that can be main: its text before the variable starts like main (`$B`, not `feat/$B`). */
const maybeMain = (name) => UNREAD.test(name) && MAIN_NAMES.some((m) => m.startsWith(name.slice(0, name.search(/[$`\0\x02*?[{]/))));
const KEYWORDS = new Set(['!', 'if', 'then', 'else', 'elif', 'do', 'while', 'until', 'time', 'coproc', '{']);
const ASSIGN = /^[A-Za-z_]\w*\+?=/;
const REDIRECT = /^(?:\d*|&|\*)[<>]+[|&]?(.*)$/s;
const CD = new Set(['cd', 'chdir', 'pushd', 'set-location', 'sl', 'push-location']);
const POP = new Set(['popd', 'pop-location']);
const SHELL = /^(?:(?:ba|z|da|k)?sh|pwsh|powershell)$/;
/** Programs that only run the program after them (also `perl -e 'alarm 9; exec @ARGV'`), and the words between them. */
const WRAPPER = new Set(['env', 'timeout', 'gtimeout', 'nice', 'nohup', 'time', 'sudo', 'command', 'builtin', 'exec', 'caffeinate', 'stdbuf', 'setsid', 'xargs']);
const WRAPPED = /^-|^\d+(?:\.\d+)?[smhd]?$/;
const PERL_EXEC = /^\s*(?:alarm[\s(]*\d+\s*\)?\s*;)?\s*exec[\s(]*@ARGV[\s);]*$/;
const CDS = `(?:${[...CD].join('|')})\\b`;
/** A `cd` that can hold or not for the later commands: in a subshell, after `|`, `||`, `then`, `else`, `do` or `x)`, and in
 * a pipe or in the background. */
const MAYBE_CD = new RegExp([String.raw`[(\x60][^()\x60]*\b${CDS}`, String.raw`[|)]\s*(?:\{\s*)?${CDS}`, String.raw`\b(?:then|else|do)\s+${CDS}`,
  String.raw`\b${CDS}[^&|;\n]{0,2000}(?:\|(?!\|)|(?<![<>])&(?![&>]))`].join('|'), 'i');
const FUNCTION = /(?<![\w.:-])([\w.:-]+)\s*\(\s*\)\s*[{(]/g; // from the start of a word only, so a long text stays linear
/** A variable that gives git another repository. */
const ELSEWHERE = /^GIT_(?:DIR|WORK_TREE|COMMON_DIR)\+?=|^\$?\{?env:GIT_(?:DIR|WORK_TREE|COMMON_DIR)\b/i;
const MOVES = /\b(?:merge|push|pull|send-pack)\b/;
const PIPED_SHELL = /\|&?[^|;&\n]*\b(?:(?:ba|z|da|k)?sh|pwsh|powershell|iex|invoke-expression)\b(?![^|;&\n]{0,500}<<)/i;
const PS_TEST = /^-(?:[ci]?(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch)|and|or|is)$/i; // pwsh: $LASTEXITCODE -eq 0
const SHA = /^[0-9a-f]{7,64}$/;
const REMOTE_MAIN = /^refs\/remotes\/([^/]+)\/(main|master)$/;
const TRACKED_MAIN = /^refs\/remotes\/.+\/(?:main|master)$/;
const REMOTE_NAME = /^\w[\w.-]*$/; // not a URL and not a path
const shortName = (name) => name.replace(/^(?:refs\/)?heads\//, '').replace(/^remotes\//, 'refs/remotes/');
/** Commands that move no commit and no branch, so a merge or a push may follow them in the same text. */
const QUIET = new Set(['echo', 'printf', 'true', 'false', ':', 'set', 'export', 'pwd', 'date', 'uptime', 'sleep', 'test', '[', '[[', 'ls', 'cat', 'head', 'tail', 'grep', 'rg', 'wc', 'sort',
  'cut', 'tr', 'uniq', 'jq', 'sed', 'awk', 'tee', 'mkdir', 'touch', 'cp', 'find', 'diff', 'stat', 'which', 'for', 'case', 'fi', 'done', 'esac', '}', 'eval', 'exit', 'write-output', 'write-host']);
const QUIET_GIT = new Set(['status', 'log', 'diff', 'show', 'rev-parse', 'rev-list', 'merge-base', 'merge-tree', 'ls-files', 'ls-remote', 'ls-tree', 'cat-file', 'describe',
  'for-each-ref', 'show-ref', 'shortlog', 'blame', 'grep', 'help', 'version', 'check-ignore', 'diff-tree', 'show-branch', 'whatchanged', 'add', 'restore', 'clean', 'rm', 'mv', 'apply', 'config']);
/** `git branch` moves no branch when it only lists or deletes. Each option counts: `-v -f main x` moves main. */
const LIST_BRANCH = /^(?:-[alrvqi]+|--(?:show-current|list|all|remotes|verbose|quiet|(?:no-)?contains|(?:no-)?merged|points-at|sort|format|(?:no-)?column|(?:no-)?color|(?:no-)?abbrev|ignore-case)(?:=.*)?)$/s;
const LIST_MODE = /^(?:-[arvqi]*l[arvqi]*|--(?:show-current|list|(?:no-)?contains|(?:no-)?merged|points-at)(?:=.*)?)$/s;
const quietBranch = (args) => {
  const options = []; const names = positionals(args, BRANCH_VALUE, options);
  return options.some((w) => w === '--delete' || /^-[rqf]*d[rqf]*$/i.test(w))
    || (options.every((w) => LIST_BRANCH.test(w)) && (names.length === 0 || options.some((w) => LIST_MODE.test(w))));
};
const PACKAGE = /^(?:npm|pnpm|yarn|bun)$/;
const QUIET_PACKAGE = /^(?:t|test|ci|i|install|ls|view)$/;
const MERGE_VALUE = { short: 'mFsX', long: ['--message', '--file', '--strategy', '--strategy-option', '--into-name', '--cleanup'] };
const PUSH_VALUE = { short: 'o', long: ['--repo', '--push-option', '--receive-pack', '--exec'] };
const FETCH_VALUE = { short: 'josX', long: ['--depth', '--deepen', '--jobs', '--upload-pack', '--server-option', '--refmap', '--strategy', '--strategy-option'] };
const BRANCH_VALUE = { short: '', long: ['--sort', '--format', '--points-at'] };
const TAG_VALUE = { short: 'mFu', long: ['--message', '--file', '--local-user', '--cleanup'] };
const NO_VALUE = { short: '', long: [] };
const CHECKOUT_VALUE = { short: '', long: ['--conflict', '--pathspec-from-file'] };
const SHELL_VALUE = { short: 'oO', long: ['--rcfile', '--init-file'] };
const HUB_VALUE = { short: 'R', long: ['--repo', '--hostname'] };
const API_VALUE = { short: 'XfFHqtp', long: ['--method', '--raw-field', '--field', '--header', '--jq', '--template', '--preview', '--input', '--cache', '--hostname'] };
// A merge that GitHub makes: the merge of a pull request, of two branches, or a new commit for main.
const API_MERGE = /\/merges?(?:$|\?)|\/git\/refs\/heads\/(?:main|master)(?:$|\?)/;
const GRAPHQL_MERGE = /\b(?:mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest|mergeBranch)\b/;
const isFolder = (dir) => stat(dir).then((s) => s.isDirectory(), () => false);
/** The values of an option in each of its forms (`-X PUT`, `-XPUT`, `--method PUT`, `--method=PUT`); the last one counts. */
const optionValue = (args, short, long) => args.map((w, i) => (w === short || w === long ? args[i + 1] : w.startsWith(`${long}=`) ? w.slice(long.length + 1) : w.startsWith(short) ? w.slice(2) : undefined)).filter(Boolean).at(-1);
/** True when `gh api` changes something: its method, else a field makes it a POST. */
const apiWrites = (args) => { const method = optionValue(args, '-X', '--method'); return method === undefined ? args.some((w) => /^-[fF]|^--(?:raw-field|field|input)\b/.test(w)) : !/^get$/i.test(method); };
/** True when git reads `w` as the long option `name`. Git takes each clear prefix (`--force-c`): `min` is its length. */
const isLong = (w, name, min) => { const key = w.split('=')[0]; return key.length >= min && name.startsWith(key); };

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

/** The new branch of `git checkout -qBmain x` or `git switch --force-c main x`: `{name, orphan, rest}`, or undefined. */
function newBranch(sub, args) {
  for (let i = 0; i < args.length && args[i] !== '--'; i++) {
    const w = args[i];
    const orphan = isLong(w, '--orphan', 4);
    const long = orphan || (sub === 'switch' && (isLong(w, '--create', 4) || isLong(w, '--force-create', 8)));
    const at = long ? w.indexOf('=') : /^-[A-Za-z]/.test(w) ? w.search(sub === 'switch' ? /[cC]/ : /[bB]/) : -1;
    if (!long && at < 0) continue;
    const own = at >= 0 && at < w.length - 1; // the name is the rest of this word, else the next word
    return { name: own ? w.slice(at + 1) : args[i + 1], orphan, rest: [...args.slice(0, i), ...args.slice(i + (own ? 1 : 2))] };
  }
  return undefined;
}

/** The index of the program of a simple command: after keywords, assignments, redirects and wrappers. -1: no program. */
function programAt(words) {
  for (let k = 0; k < words.length; k++) {
    const redirect = REDIRECT.exec(words[k]);
    if (redirect !== null) { if (redirect[1] === '') k += 1; continue; }
    if (KEYWORDS.has(words[k]) || ASSIGN.test(words[k])) continue;
    if (/^\$(?:env:)?\w+=/i.test(words[k])) continue; // pwsh: $env:CI='1'
    if (words[k].startsWith('$') && /^[-+*/%]?=$/.test(words[k + 1] ?? '')) { k += 1; continue; } // pwsh: $x = git …
    const name = baseName(words[k]);
    if (name === 'perl' && words[k + 1] === '-e' && PERL_EXEC.test(words[k + 2] ?? '')) { k += 2; continue; }
    if (!WRAPPER.has(name) || k === words.length - 1) return k;
    while (WRAPPED.test(words[k + 1] ?? '')) k += 1;
  }
  return -1;
}

/** The git or gh command of a simple command, also behind another program (`timeout 9 git …`, `flock x git …`). A program
 * that takes the word only as data (`echo git merge x`, `ssh host git …`) has none. */
function gitWords(words, dataPrograms) {
  for (let k = Math.max(programAt(words), 0); k < words.length; k++) {
    if (KEYWORDS.has(words[k]) || ASSIGN.test(words[k]) || REDIRECT.test(words[k])) continue;
    const name = baseName(words[k]);
    if (name === 'git' || name === 'gh') {
      if (baseName(words[k + 1] ?? '') === 'git') continue; // sudo -u git git push
      // xargs adds words that the text does not show.
      return words.slice(0, k).some((w) => baseName(w) === 'xargs') ? [...words.slice(k), '$'] : words.slice(k);
    }
    if (name === 'ssh' || dataPrograms.has(name)) return undefined;
  }
  return undefined;
}

/** True when a shell takes its commands from its standard input (`… | bash`, `bash -s`, `pwsh -Command -`, `… | iex`). */
function readsInput(name, rest) {
  if (name === 'iex' || name === 'invoke-expression') return rest.length === 0;
  if (name === 'source' || name === '.') return /^(?:<|\/dev\/)/.test(rest[0] ?? '');
  if (!SHELL.test(name)) return false;
  if (name === 'pwsh' || name === 'powershell') return rest.includes('-') || rest.every((w) => w.startsWith('-'));
  if (rest.some((w) => /^-[A-Za-z]*c/.test(w))) return false;
  const [file] = positionals(rest, SHELL_VALUE);
  return file === undefined || file === '-' || file.startsWith('/dev/') || rest.some((w) => /^-[A-Za-z]*s/.test(w));
}
/** True when a shell runs a text that the reader shows as commands of their own (`bash -c '…'`, `pwsh -Command …`). */
const runsText = (name, rest) => {
  if (name === 'pwsh' || name === 'powershell') return rest.some((w) => /^(?:--?|\/)c[a-z]*$/i.test(w));
  const at = SHELL.test(name) ? rest.findIndex((w) => /^-[A-Za-z]*c/.test(w)) : -1;
  return at >= 0 && positionals(rest.slice(0, at), SHELL_VALUE).length === 0; // `bash x.sh -c` runs the file
};
/** True when a program moves no commit, no branch and no folder of a later command. */
const isQuiet = (name, rest, dataPrograms) => (PACKAGE.test(name) ? QUIET_PACKAGE.test(rest[0] ?? '') : QUIET.has(name) || dataPrograms.has(name) || runsText(name, rest));

/** A command that cannot be read. `lost`: it can work on another repository than the one of its folder. */
class Unread extends Error { constructor(message, lost = false) { super(message); this.lost = lost; } }
const FOLDER = 'It cannot read the folder or the branch of this command. Write the full path and the branch name, without a variable, GIT_DIR or --git-dir, and make a new folder or change the branch in its own call first.';
const COMMAND = 'It cannot read this git command. Write git and its subcommand without a variable or an alias, and not in nested shells.';
const INPUT = 'It cannot read the commands that a shell takes from its standard input. Write the merge or the push in the command itself.';
const BODY = 'It cannot read in which folder a function of this command runs. Write the merge or the push without the function.';
const TRACKED = 'This command changes the main that git knows from the remote. Use git fetch with only the name of the remote.';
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
    /** The full name of the ref that a name means (`refs/remotes/origin/main` for `origin/main`), or undefined. */
    refOf: async (f, name) => (name.startsWith('-') || UNREAD.test(name) ? undefined : (await ask(f.dir, ['rev-parse', '--symbolic-full-name', name])) || undefined),
    /** The full name of a branch's upstream or push target, or undefined. */
    follows: async (f, what) => (f.branch === undefined ? undefined : (await ask(f.dir, ['rev-parse', '--symbolic-full-name', `${f.branch}@{${what}}`])) || undefined),
  };
}

/** What a bash or pwsh text puts on main, in the order of its commands: `{what: 'merge' | 'push', dir, main, name, commit,
 * tree}` for each new state of main, and `{refuse, dir, lost}` for a command that cannot be read (`lost`: its repository is
 * not known, so no rule of a project counts for it). `commands` are the simple commands of the text (shellCommands), `over`
 * is true when a part was nested too deeply to read, `runGit(dir, args, signal)` runs a git command that only reads. */
export async function mainChanges({ text, commands, over = false, cwd, dataPrograms, runGit, signal }) {
  const git = repoState(runGit, signal);
  const found = [];
  // The reader does not show where a subshell ends or which `cd` ran: then each folder of the text counts.
  const leak = MAYBE_CD.test(text) || commands.some((words) => words.some((w) => SHELL.test(baseName(w))) && words.some((w) => /^[-/]\w*c/i.test(w)));
  // A function can run later, in another folder and on another branch. `f() {` gives a command that ends with the word f.
  const ends = new Set(commands.map((words) => words.at(-1)));
  const bodies = commands.some((words) => words[programAt(words)] === 'function') || [...text.matchAll(FUNCTION)].some(([, name]) => ends.has(name));
  // A merge or a push as data of a command (`C="git merge x"`, `for c in "git push"`): then a variable can run it.
  const stored = commands.some((words) => {
    const p = programAt(words); const name = baseName(words[p] ?? '');
    return words.some((w) => MOVES.test(w)) && !dataPrograms.has(name) && !runsText(name, words.slice(p + 1)) && gitWords(words, dataPrograms) === undefined;
  });
  const dirs = [cwd];
  let moved = false; // a command that is not known ran: it can have moved a commit
  let fetched = false; // the names of a remote can point to other commits now
  let added = false; // a folder can exist later that does not exist now
  let elsewhere = false; // GIT_DIR or GIT_WORK_TREE is set for the later commands
  let blind = false; // the branch or the commit of a folder that cannot be read changed: it can be each folder
  const tagged = new Set(); // the tags that this text makes

  const folder = async (dir) => {
    if (dir === undefined || blind) throw new Unread(FOLDER);
    const f = await git.folder(dir);
    if (f?.unknown || (f === undefined && added)) throw new Unread(FOLDER);
    return f;
  };
  /** The state of a name: undefined when git does not know it, null when this text can have changed it. */
  const tipOf = async (f, name) => {
    if (tagged.has(name.replace(/^(?:refs\/)?tags\//, ''))) return null;
    const tip = await git.state(f, name);
    const own = name === 'HEAD' || name === '@' || SHA.test(name) || git.known(f, name);
    return fetched && !own && (await git.revision(f.dir, `refs/heads/${name}`)) === undefined ? null : tip;
  };
  /** The same without a refusal: a name that cannot be read counts as a changed one. */
  const maybe = (f, name) => tipOf(f, name).catch((error) => { if (error instanceof Unread) return null; throw error; });
  /** main as its own remote has it: the upstream of main, else the branch of `origin`. */
  const remoteMain = async (f, branch) => {
    const up = await git.follows({ ...f, branch }, 'upstream');
    return REMOTE_MAIN.exec(up ?? '')?.[1] === undefined ? `refs/remotes/origin/${branch}` : up;
  };
  /** True when main on this remote has the commit. A URL or a path is no remote that git keeps refs for. */
  const published = async (f, commit, remote) => {
    if (!REMOTE_NAME.test(remote)) return false;
    for (const name of ['main', 'master']) if (await git.ancestor(f, commit, `refs/remotes/${remote}/${name}`)) return true;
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
    if (options.some((o) => isLong(o, '--continue', 5))) { moved = true; return; }
    const name = names[0] ?? await git.follows(f, 'upstream');
    if (name === undefined) return; // git has nothing to merge
    if (!isMain(f.branch)) {
      git.move(f, f.branch, names.length > 1 ? null : await joined(f, await tipOf(f, 'HEAD'), await maybe(f, name)));
      return;
    }
    if (names.length > 1) throw new Unread(ONE);
    const own = await remoteMain(f, f.branch);
    const update = await git.refOf(f, name) === own; // main as its remote has it: nothing new for main
    if (moved && !update) throw new Unread(OWN);
    const from = await tipOf(f, name);
    if (from === undefined) return; // git does not know the name, so it merges nothing
    const base = await tipOf(f, 'HEAD');
    const next = await joined(f, base, from);
    if (update) { git.move(f, f.branch, next); return; }
    if (from === null) throw new Unread(fetched ? FETCH : OWN);
    if (base === null) throw new Unread(OWN);
    if (next === null) throw new Unread(behind(name));
    git.move(f, f.branch, next);
    if (next === base || await git.ancestor(f, next.commit, own)) return;
    const mergeRemote = REMOTE_MAIN.exec(own ?? '')?.[1];
    found.push({ what: 'merge', dir: f.dir, main: f.branch, name, ...(mergeRemote ? { remote: mergeRemote } : {}), ...next });
  };

  const push = async (dir, args) => {
    const options = [];
    const [remote, ...refs] = positionals(args, PUSH_VALUE, options);
    const has = (name, min) => options.some((o) => isLong(o, name, min));
    if ((has('--dry-run', 4) || has('--delete', 4) || options.some((o) => /^-[a-np-z]*[nd]/.test(o))) && !has('--no-dry-run', 6) && !has('--no-delete', 6)) return;
    const all = has('--all', 4) || has('--branches', 3) || has('--mirror', 3);
    if (refs.length === 0 && !all && options.includes('--tags')) return;
    const targets = []; // [the name of the pushed commit, the branch on the remote]; an undefined branch: the current one
    for (let i = 0; i < refs.length; i++) {
      if (refs[i] === 'tag') { i += 1; continue; }
      const w = refs[i].replace(/^\+/, '');
      const colon = w.indexOf(':');
      if (colon >= 0 && /\{[^{}]*(?:,|\.\.)/.test(w)) throw new Unread(NAME); // {a:main,b}
      if (w === ':') { targets.push(['main', 'main'], ['master', 'master']); continue; }
      if (colon === 0) continue; // `:name` deletes
      const to = shortName(colon < 0 ? w : w.slice(colon + 1));
      targets.push([colon < 0 ? w : w.slice(0, colon), to === 'HEAD' || to === '@' ? undefined : to]);
    }
    if (all) targets.push(['refs/heads/main', 'main'], ['refs/heads/master', 'master']);
    if (targets.length > 0 && targets.every(([, to]) => to !== undefined && !isMain(to) && !maybeMain(to))) return;
    const f = await folder(dir);
    if (f === undefined) return;
    const target = f.branch === undefined ? undefined : await git.follows(f, 'push');
    if (targets.length === 0) targets.push(['HEAD', REMOTE_MAIN.exec(target ?? '')?.[2]]);
    const at = remote ?? (has('--repo', 5) ? '' : target?.split('/')[2] ?? '');
    for (const [name, named] of targets) {
      const to = named ?? f.branch;
      if (to !== undefined && maybeMain(to)) throw new Unread(NAME);
      if (!isMain(to)) continue;
      if (moved && !SHA.test(name)) throw new Unread(OWN);
      const tip = await tipOf(f, name);
      if (tip === undefined) continue; // git does not know the name, so it pushes nothing
      if (tip === null) throw new Unread(OWN);
      if (await published(f, tip.commit, at)) continue;
      found.push({ what: 'push', dir: f.dir, main: to, name, ...(at ? { remote: at } : {}), ...tip });
    }
  };

  /** `git fetch . x:main` moves main without a merge, and `git fetch . x:refs/remotes/origin/main` hides that x is new. */
  const fetchRefs = ([remote, ...refs]) => {
    for (const w of refs) {
      const [from, to] = w.replace(/^\+/, '').split(':').map(shortName);
      if (to === undefined || to === '') continue;
      if (!to.startsWith('refs/remotes/')) {
        if (isMain(to) && !isMain(from)) throw new Unread(PULL);
        moved = true;
      } else if ((/\/(?:main|master)$/.test(to) || UNREAD.test(to)) && (!REMOTE_NAME.test(remote) || !(isMain(from) || UNREAD.test(from)))) throw new Unread(PULL);
    }
  };
  const pull = async (f, args) => {
    const [remote, ...refs] = positionals(args, FETCH_VALUE);
    fetchRefs([remote, ...refs]);
    if (isMain(f.branch)) {
      const [, own, branch] = REMOTE_MAIN.exec(await remoteMain(f, f.branch));
      const up = await git.follows(f, 'upstream');
      const update = refs.length > 0 ? refs.every((w) => shortName(w.replace(/^\+/, '').split(':')[0]) === branch) : up === undefined || REMOTE_MAIN.test(up);
      if (!update || (remote !== undefined && remote !== own)) throw new Unread(PULL);
    }
    git.move(f, f.branch, null);
  };

  const checkout = async (f, args, sub) => {
    const made = newBranch(sub, args);
    const [name, ...files] = positionals(made?.rest ?? args, CHECKOUT_VALUE);
    if (made !== undefined) {
      const tip = made.orphan ? null : await maybe(f, name ?? 'HEAD');
      f.branch = made.name;
      f.unknown = f.branch === undefined || maybeMain(f.branch);
      if (!f.unknown) git.move(f, f.branch, tip ?? null);
      return;
    }
    const dash = args.indexOf('--');
    if (files.length > 0 || (dash >= 0 && dash < args.length - 1)) return; // it restores files
    const detach = args.some((w) => w === '-d' || isLong(w, '--detach', 4));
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

  const github = (args, far) => {
    const [group, action] = positionals(args, HUB_VALUE);
    if (group === 'pr' && action === 'merge' && !args.includes('--disable-auto')) throw new Unread(GITHUB, far);
    if (group === 'api') {
      const endpoint = positionals(args, API_VALUE)[1] ?? '';
      const writes = endpoint === 'graphql' ? args.some((w) => GRAPHQL_MERGE.test(w)) : API_MERGE.test(endpoint) && apiWrites(args);
      if (writes) throw new Unread(GITHUB, far || !/^\/?repos\/\{owner\}\/\{repo\}\//.test(endpoint));
    }
    if (group === 'pr' && (action === 'checkout' || action === 'co')) moved = true;
    if (group === 'repo' && action === 'clone') added = true;
  };
  const run = async (dir, { sub, args }) => {
    if (sub === 'push' || sub === 'send-pack') { await push(dir, args); return; }
    if (sub === 'merge') { const f = await folder(dir); if (f !== undefined) await merge(f, args); return; }
    if (sub === 'fetch') { fetched = true; fetchRefs(positionals(args, FETCH_VALUE)); return; }
    if (sub === 'remote') { if (!/^(?:-v|--verbose|show|get-url)?$/.test(args[0] ?? '')) fetched = true; return; }
    if (sub === 'tag') { for (const name of positionals(args, TAG_VALUE)) tagged.add(name); return; }
    if (sub === 'worktree' || sub === 'clone') { added = true; moved ||= sub === 'worktree' && args.some((w) => /^-[a-zA-Z]*[bB]/.test(w)); return; }
    if (sub === 'update-ref' && TRACKED_MAIN.test(positionals(args, { short: 'm', long: [] })[0] ?? '')) throw new Unread(TRACKED);
    if (sub === 'pull') fetched = true;
    if (sub === 'pull' || sub === 'checkout' || sub === 'switch' || sub === 'reset') {
      if (dir === undefined) { blind = true; return; }
      const f = await git.folder(dir);
      if (f !== undefined && dirs.length > 1 && leak) f.unknown = true; // only one of the folders changes
      if (f !== undefined && !f.unknown) await (sub === 'pull' ? pull : sub === 'reset' ? reset : checkout)(f, args, sub);
      return;
    }
    if (!QUIET_GIT.has(sub) && !(sub === 'branch' && quietBranch(args)) && !(sub === 'stash' && args[0] !== 'branch')) moved = added = true;
  };
  /** A path word below `dir`, as the shell reads it, or undefined. */
  const pathOf = async (dir, word) => {
    const w = word.replaceAll('$\x01', homedir()).replaceAll('$\x03', dir ?? '$').replace(/^~(?=\/|$)/, homedir());
    if (/[$`\0\x02]/.test(w) || w === '-' || w.startsWith('~')) return undefined;
    const path = isAbsolute(w) ? resolve(w) : dir === undefined ? undefined : resolve(dir, w);
    return path !== undefined && UNREAD.test(w) && !(await isFolder(path)) ? undefined : path; // "app/[id]" can be a name
  };
  const cd = async (words, push) => {
    const word = words.find((w) => (w === '-' || !w.startsWith('-')) && !REDIRECT.test(w)) ?? (push ? '-' : '~');
    const next = [];
    for (const d of leak ? dirs : [dirs.at(-1)]) {
      const to = push && /^\+\d/.test(word) ? undefined : await pathOf(d, word);
      // A `cd` to a missing folder fails, and the commands after a `;` stay in the old folder.
      next.push(to === undefined || await isFolder(to) ? to : added ? undefined : d);
    }
    for (const d of next) if (!leak) dirs.push(d); else if (!dirs.includes(d)) dirs.push(d);
    if (leak && dirs.length > 20) throw new Unread(FOLDER);
  };

  /** Runs one step. A command that cannot be read is noted, and the commands after it are read too: they can be in another
   * project, with another rule. */
  const step = async (dir, act) => {
    try { await act(); } catch (error) {
      if (!(error instanceof Unread)) throw error;
      found.push({ refuse: error.message, dir: dir ?? cwd, lost: error.lost || dir === undefined });
    }
  };
  /** A command that is not git and not gh. */
  const piped = PIPED_SHELL.test(text);
  const other = (program, name, rest, words) => {
    elsewhere ||= words.some((w) => ELSEWHERE.test(w));
    const input = readsInput(name, rest);
    const hidden = input && (piped || rest.some((w) => /^\d*<(?!<)/.test(w))); // the reader shows a here-document
    if (PS_TEST.test(rest[0] ?? '')) return;
    if (!isQuiet(name, rest, dataPrograms) && (!input || hidden)) moved = added = true;
    if (name === 'mkdir' || name === 'cp') added = true;
    if (UNREAD.test(program) && !QUIET.has(name) && (stored || rest.some((w) => /^(?:merge|push|pull|send-pack)$/.test(w)))) throw new Unread(COMMAND, true);
    if (hidden && MOVES.test(text)) throw new Unread(INPUT, true);
  };
  const gitCall = async (line, before) => {
    const call = gitSubcommand(['git', ...line.slice(1)]);
    if (call === undefined) return;
    if (UNREAD.test(call.sub)) { await step(dirs.at(-1), () => { throw new Unread(COMMAND, true); }); return; }
    const options = line.slice(1, line.length - call.args.length - 1);
    const away = elsewhere || before.some((w) => ELSEWHERE.test(w) || /^(?:-C|--chdir)/.test(w)) || options.some((w) => /^--(?:git-dir|work-tree)/.test(w));
    for (const d of leak ? [...dirs] : [dirs.at(-1)]) {
      let here = away ? undefined : d;
      for (const [i, w] of options.entries()) if (options[i - 1] === '-C' && !away) here = await pathOf(here, w);
      await step(here, () => {
        if (bodies && /^(?:merge|push|pull|send-pack)$/.test(call.sub)) throw new Unread(BODY, true);
        return run(here, call);
      });
    }
  };

  if (over && MOVES.test(text)) await step(cwd, () => { throw new Unread(COMMAND, true); });
  for (const words of commands) {
    const p = programAt(words);
    if (p < 0) { elsewhere ||= words.some((w) => ELSEWHERE.test(w)); continue; }
    const program = words[p].replaceAll('$\x01', '').replaceAll('$\x03', '');
    const name = baseName(program);
    const rest = words.slice(p + 1);
    if (CD.has(name)) { await step(cwd, () => cd(rest, name.startsWith('push'))); continue; }
    if (POP.has(name)) { dirs.push(undefined); continue; }
    const line = gitWords(words, dataPrograms);
    if (line === undefined) await step(dirs.at(-1), () => other(program, name, rest, words));
    else if (baseName(line[0]) === 'gh') await step(dirs.at(-1), () => github(line.slice(1), line.some((w) => /^(?:-R|--repo)/.test(w))));
    else await gitCall(line, words.slice(0, Math.max(words.length - line.length, 0)));
  }
  return found;
}
