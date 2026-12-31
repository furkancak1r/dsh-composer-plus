// Branch and worktree removal (Damon's decision, 2026-11-28): a bash or pwsh call in any chat whose command removes or
// renames a git branch, removes a remote branch or ref, or removes a worktree is refused unless the user named that
// removal in an approval. The gate reads the command as the shell reads it and fails closed on a part that it cannot
// read. Each command kind has a refuse row and an allow row (an approval that names the kind). Normal commands pass.
// Each part prints its own line, so a red run shows which part fails.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import fsp from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { homedir, tmpdir, userInfo } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { assertFast } from './perf.mjs';
import './temp-home.mjs';
import * as host from '../index.js';

const checks = [];
const check = async (name, fn) => {
  try { await fn(); checks.push([name, 'ok']); } catch (error) { checks.push([name, `FAIL: ${String(error?.message ?? error).split('\n')[0]}`]); }
};
const now = Date.parse('2026-11-30T09:00:00+03:00');
// A repository folder with a .worktrees folder (the repo root of a project with branch chats).
const repo = mkdtempSync(join(homedir(), '.cp-removal-'));
mkdirSync(join(repo, '.worktrees', 'fix-x'), { recursive: true });
process.on('exit', () => rmSync(repo, { recursive: true, force: true }));
// A repository folder with a .git folder (its branches) and a .worktrees folder (no git repository: empty folders).
const full = mkdtempSync(join(homedir(), '.cp-removal-git-'));
mkdirSync(join(full, '.git', 'refs', 'heads'), { recursive: true });
mkdirSync(join(full, '.worktrees', 'a'), { recursive: true });
process.on('exit', () => rmSync(full, { recursive: true, force: true }));
const own = join(repo, '.worktrees', 'fix-x');
const kindsOf = (command, cwd = own, pwsh = false) => {
  const r = host.removalKinds(command, pwsh, cwd);
  return r.odd ? 'odd' : [r.branch && 'branch', r.worktree && 'worktree'].filter(Boolean).join('+') || 'none';
};

// The command forms of review rounds 1-23 (test/assistant-guards.test.mjs item 7) as shell commands.
const BRANCH = ['git branch -D fix/x', 'git branch --del fix/x', 'git branch -fd fix-x',
  'git branch -Dr origin/fix-x', 'git branch -q -D fix/x', 'git branch --force --delete fix/x', 'git branch fix/x -d', 'git branch -m old new',
  'git branch --move old new', 'git -C ~/repo branch -D fix/x', 'git -c core.x=y branch -d fix/x',
  'git push origin --delete fix/x', 'git push origin -d fix/x', 'git push origin :fix/x', "git push origin ':fix/x'", 'git push origin "+:fix/x"',
  'git push -f origin :x', 'git push --force origin +:x', 'git push origin main :x', 'git push --force-with-lease=x:abc origin --delete x',
  'git push --mirror origin', 'git push --prune origin', 'git update-ref -d refs/heads/x', 'git update-ref -q -d refs/heads/x', 'git update-ref --stdin',
  'git --namespace=n branch -D x', 'git -p branch -D x', 'git --no-lazy-fetch branch -D x', 'git --no-advice branch -D x', 'git --shallow-file x branch -D x',
  'gh api -X DELETE repos/o/r/git/refs/heads/x', 'gh api -XDELETE repos/o/r/git/refs/heads/x', 'gh api --method DELETE "repos/o/r/git/refs/heads/x"',
  "gh api -X 'DELETE' 'repos/o/r/git/refs/heads/x'", 'gh api --method=DELETE repos/o/r/git/refs/heads/x',
  'curl -X DELETE https://api.github.com/repos/o/r/git/refs/heads/x', 'gh pr merge 12 --squash --delete-branch', 'gh pr merge 12 -sd',
  'gh pr merge 12 -d', 'gh pr merge 12 --no-edit -d', "gh pr merge 12 --squash --body 'no changes' --delete-branch",
  'bash -c "git branch -d x"', "sh -c 'git push origin :x'", 'env A=1 git branch -D x', 'sudo git branch -D x', 'cd ~/repo && git branch -d x',
  // git 2.54 accepts these forms too (checked in a scratch repository, 2026-11-30).
  'git --attr-source HEAD branch -D x', 'git branch --d x', 'git push --m origin', 'git update-ref refs/heads/x 0000000000000000000000000000000000000000',
  '/usr/libexec/git-core/git-branch -D x', 'git-push origin :x',
  // git update-ref: git accepts each unique prefix of a long option, and --stdin is the only long option of update-ref
  // that starts with "s" (git update-ref -h, git 2.54). -d has no long form.
  'git update-ref --s', 'git update-ref --st', 'git update-ref --std', 'git update-ref --stdi', 'git update-ref --stdin -z',
  'printf "delete refs/heads/x\\n" | git update-ref --s', 'git update-ref -z --st', 'git update-ref --create-reflog --s',
  'git update-ref -d refs/heads/x', 'git update-ref refs/heads/x -d', 'git update-ref --no-deref -d refs/heads/x', 'git update-ref -zd refs/heads/x',
  // The command forms that agents write (the merge-main skill, step 10). Plain `git branch -d <branch>` and
  // `git worktree remove <path>` are routine safe cleanup (ROUTINE below); the remote delete and force forms stay here.
  'git push --force-with-lease=fix/x:5185ebf9 origin --delete fix/x',
  `git -C "${repo}" push origin --delete fix/x`,
  // Review-guard round 1 (2026-11-30): a short option group with a digit (git push -h lists -4 and -6), a loose ref file
  // and GitHub's GraphQL updateRefs (an afterOid of zeros removes a ref).
  'git push -4d origin fix/x', 'git push -d4 origin fix/x', 'git push -6d origin fix/x', 'rm .git/refs/heads/fix-x', 'rm -f ../../.git/refs/heads/fix/x',
  'rm ../../.git/packed-refs', 'gh api graphql -f query="mutation { updateRefs(input: {}) { clientMutationId } }"',
  // Review-guard round 2: find options before the start path, a file that is emptied (a redirect, truncate, cp, dd), a
  // brace with a path, a command in one word (env -S, git rebase -x, git submodule foreach), fetch --prune into refs/heads.
  'find -P ../../.git/refs -delete', ': > ../../.git/packed-refs', 'truncate -s 0 ../../.git/refs/heads/fix-x', 'echo x >../../.git/refs/heads/fix-x',
  'cp /dev/null ../../.git/packed-refs', 'dd if=/dev/null of=../../.git/packed-refs', 'rm -f {notes.md,../../.git/packed-refs}',
  'env -S "git branch -D fix/x"', 'git rebase -x "git branch -D fix/x" HEAD~1', 'git submodule foreach "git branch -D fix/x"',
  'git -c core.editor="git branch -D fix/x;:" commit --amend', 'git fetch --prune origin "+refs/heads/*:refs/heads/*"', 'git fetch -p origin main:refs/heads/main',
  // Review-guard round 3: an editor command in the environment, an attached -x value, sed -i on a ref file.
  'GIT_SEQUENCE_EDITOR="git branch -D fix/x;:" git rebase -i HEAD~1', 'git rebase -x"git branch -D fix/x" HEAD~1', 'sed -i "" d ../../.git/packed-refs',
  // Review-guard round 4: a writer after a wrapper with an option or value.
  'timeout 5 truncate -s 0 ../../.git/refs/heads/fix-x', 'sudo -n tee ../../.git/packed-refs', 'perl -pi -e "s/x//" ../../.git/packed-refs',
  // Review-guard round 5: pull -p (git pull -h: -p, --[no-]prune), fetch.prune and remote.<name>.prune in the same text,
  // refspecs from fetch --stdin, git http-push -d/-D (git help http-push), a branch name with "/" in a rename path, an
  // editor that git config sets in the same text; mv into a ref file still writes it.
  'git pull -p origin "+refs/heads/*:refs/heads/*"', 'git -c fetch.prune=true fetch origin "+refs/heads/*:refs/heads/*"',
  'git -c remote.origin.prune=true fetch origin "+refs/heads/*:refs/heads/*"', 'git config remote.origin.prune true && git fetch origin "+refs/heads/*:refs/heads/*"',
  "printf '+refs/heads/feature/*:refs/heads/feature/*\\n' | git fetch --prune --stdin origin", 'git http-push -d https://h/r.git refs/heads/fix-x',
  'git http-push -D https://h/r.git refs/heads/fix-x', 'gh api -X POST repos/o/r/branches/fix/x/rename -f new_name=y',
  'git config core.editor "git branch -D fix/x;:" && git commit --amend', 'mv /var/x ../../.git/refs/heads/fix-x',
  'git-http-push -d https://h/r.git refs/heads/fix-x',
  '/usr/libexec/git-core/git-fetch -p origin "+refs/heads/*:refs/heads/*"',
  // Review-guard round 6: a prune destination glob that holds refs/heads (git help fetch, PRUNING), an empty source in
  // git http-push.
  'git fetch --prune --update-head-ok origin "+refs/*:refs/*"', 'git fetch -p origin "refs/h*:refs/h*"', 'git http-push https://h/r.git :refs/heads/x'];
const WORKTREE = ['git worktree remove --force fix-x', 'git -C ~/repo worktree remove --force fix-x', 'git worktree prune',
  'rm -rf .worktrees/fix-x', 'rm -r -f -- .worktrees/a', 'rm -rf ../fix-y', 'rm -rf ../../.worktrees', `rm -rf ${repo}`, 'rm -rf ../..', 'cd .. && rm -rf fix-y',
  'cd ../.. && rm -rf .worktrees/fix-y', 'rm -rf .w*', 'rmdir .worktrees/x', 'trash .worktrees/x', 'mv .worktrees/x /var/y', 'find .worktrees -delete',
  'find ../../.worktrees -type d -delete', 'git clean -ffdx', 'sudo git worktree remove x',
  // Probe rows (2026-11-30).
  `rm -rf ${join(repo, '.worktrees', 'fix-y')}`,
  // The command forms that agents write (the merge-main skill, step 3 and step 10).
  `git -C ${repo} worktree remove --force ${own}`, `git -C "${repo}" worktree remove --force "${join(repo, '.worktrees', 'fix-y')}"`,
  'git worktree remove "$(mktemp -d)/main"', `cd ${repo} && git worktree remove .worktrees/fix-y`,
  // Review-guard round 1: git's admin folder of a worktree, git clean with a path (-d is not needed then), worktree move.
  'rm -rf ../../.git/worktrees/fix-y', 'git clean -ffx .worktrees', 'git worktree move .worktrees/fix-y /var/y',
  // Review-guard round 2: find options before the start path, a brace with a path, rsync --delete, the home folder by
  // the user's name, cmd /c.
  'find -L ../../.worktrees -delete', 'find -f ../../.worktrees -delete', 'find -H ../../.worktrees -exec rm -rf {} +', 'rm -rf {build,../../.worktrees}',
  'rsync -a --delete empty/ ../../.worktrees/', `rm -rf ~${userInfo().username}/${relative(homedir(), repo)}/.worktrees`, 'cmd /c "rd /s /q ..\\..\\.worktrees\\fix-y"',
  // Review-guard round 3: a nested brace.
  'rm -rf {a,{b,../../.worktrees}}',
  // Review-guard round 5: find's "--" before the start paths (man find), --f as a prefix of git clean --force, GNU rm --r
  // (a prefix of --recursive), rsync --remov (a prefix of --remove-source-files); the sources of mv still count.
  'find -- ../../.worktrees -delete', 'git clean --f --f -d', 'git clean -f --f -d', 'rm --r -f ../../.worktrees/fix-y',
  'rsync -a --remov ../../.worktrees/fix-y/ /var/x/', 'mv ../fix-y ~/old-fix-y', 'mv -t /var/y ../../.worktrees/fix-y',
  // Review-guard round 6: mv -T (GNU --no-target-directory), a prefix of --target-directory, another option.
  'mv -T ../../.worktrees/fix-y /var/y', 'mv -fT ../../.worktrees/fix-y /var/y', 'mv --t /var/y ../../.worktrees/fix-y',
  'mv --target-directory=/var/y ../../.worktrees/fix-y', 'mv -S .bak ../../.worktrees/fix-y /var/y',
  // Review-guard round 7: a removal program after a wrapper with options or after a package runner; rebase --ex (a
  // prefix of --exec).
  'sudo -n rm -rf ../../.worktrees/fix-y', 'npx rimraf ../../.worktrees/fix-y', 'npm exec rimraf ../../.worktrees/fix-y'];
// Review-guard round 8: a shell keyword, "!" or a redirect before the program (the round 7 program rule missed them);
// find -exec with a wrapper before rm.
WORKTREE.push('if [ -d ../fix-y ]; then rm -rf ../fix-y; fi', '! rm -rf ../../.worktrees/fix-y', 'if rm -rf ../../.worktrees/fix-y; then :; fi',
  'while true; do rm -rf ../../.worktrees/fix-y; break; done', '2>/dev/null rm -rf ../../.worktrees/fix-y', '> log rm -rf ../../.worktrees/fix-y',
  'then find ../../.worktrees -delete', 'time -p rm -rf ../../.worktrees/fix-y', 'nice -n 5 rm -rf ../../.worktrees/fix-y',
  'find ../../.worktrees/fix-y -exec sudo rm -rf {} +', 'find ../../.worktrees -exec env rm -rf {} \\;', 'find ../../.worktrees -depth -exec timeout 5 rmdir {} \\;');
// Review-guard round 7: rebase -x in a group and as a prefix of --exec; git's own program git-rebase.
BRANCH.push('git rebase -ix "git branch -D fix/x" HEAD~1', 'git rebase --ex="git branch -D fix/x" HEAD~1', 'git-rebase -x "git branch -D fix/x" HEAD~1',
  'git difftool -x "git branch -D fix/x" HEAD~1');
// pwsh: Move-Item with a prefix of -Destination, a named -Path, Rename-Item and its alias.
const PWSH_WORKTREE = ['Move-Item -Dest /var/y ../../.worktrees/fix-y', 'Move-Item /var/y -Path ../../.worktrees/fix-y', 'Rename-Item ../../.worktrees/fix-y old-fix-y',
  'rni ../../.worktrees/fix-y old-fix-y'];
const ODD = ["git branch -d 'x", 'echo "git branch -d x" | bash', 'bash <<EOF\ngit branch -d x\n', '$GIT branch -d x', 'git branch $FLAG x',
  'printf "git push origin :x" | sh', 'X=branch; git $X -d y', 'gh api -X "$M" repos/o/r/git/refs/heads/x', 'rm -rf "$DIR" # worktree',
  'pwsh -EncodedCommand ZwBpAHQAIABiAHIAYQBuAGMAaAA=', 'git -c alias.zz=branch zz -D x',
  // Probe rows (2026-11-30): an unread subcommand, alias or ref. A pushed ref or a branch argument that cannot be read
  // can be ":x" or "-D" (accepted over-deny, also for "$(git branch --show-current)").
  'git $(echo branch) -d x', 'git `echo branch` -d x', 'git {branch,-D,x}', 'echo branch -D x | xargs git', 'git -c "$K=v" branch', 'git worktree "$V" x',
  'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=alias.zz GIT_CONFIG_VALUE_0=branch git zz -D x', 'git push origin "$BRANCH"', 'git branch "$NEW"',
  'git push origin "$(git branch --show-current)"', "git $'\\x62ranch' -d x", 'xargs -I{} git {} -D x', "git -c alias.zz='!git br\"\"anch -D x' zz",
  'bash -c "$X branch -d y"', 'git @a',
  // Accepted over-deny (2026-11-30): a removal path that cannot be read, from a chat in a worktree.
  'rm -rf "$TMP_DIR/x"',
  // Review-guard round 1: xargs gives the arguments, a config key that pushes a removal, an alias in the same text, and
  // a removal word that only the shell's reading shows.
  'echo -D fix/x | xargs git branch', 'echo :fix/x | xargs git push origin', 'echo remove .worktrees/fix-y | xargs git worktree',
  'git -c remote.origin.push=:refs/heads/x push origin', 'git -c remote.origin.mirror=true push origin', 'git --config-env=remote.origin.push=V push origin',
  'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=remote.origin.push GIT_CONFIG_VALUE_0=:refs/heads/x git push origin', 'git -c include.path=/x/y push origin',
  "shopt -s expand_aliases\nalias g='git branch -D'\ng fix/x", "printf 'git br''anch -D x' | bash",
  // xargs gives the paths of rm -r (a removal path that cannot be read, from a chat in a worktree).
  'ls -d .w* | xargs rm -rf',
  // Review-guard round 2: a gh alias that this text defines, a git config key that fetch --prune reads, another user's
  // home folder, a pwsh argument array as the git subcommand.
  "gh alias set bd 'pr merge --delete-branch' && gh bd 12", "gh alias set --shell bd 'git branch -D x'",
  'git -c remote.origin.fetch=+refs/heads/*:refs/heads/* fetch --prune origin', 'rm -rf ~other/repo/.worktrees',
  // Accepted over-deny: a relative removal path after a cd place that cannot be read, from a chat in a worktree ($REPO
  // can be a .worktrees folder).
  'cd "$REPO" && rm -rf build',
  // Review-guard round 4: rm without -r of a path that cannot be read (the .git file of a worktree), from a worktree.
  'rm -f "$F"',
  // Review-guard round 5: git config sets an alias or a push refspec in the same text, an editor from a variable
  // (--config-env), help.autocorrect=immediate runs a command with a typo ("brnch").
  'git config alias.zz "branch -D" && git zz fix/x', 'git config remote.origin.push :refs/heads/x && git push origin',
  'git -c help.autocorrect=immediate brnch -D fix/x', 'git config help.autocorrect immediate && git brnch -D fix/x',
  'V="git branch -D fix/x;:" git --config-env=core.editor=V commit --amend', 'git --config-env core.editor=V commit --amend',
  // Review-guard round 6: a git config value option before the key (git config set -h: -t, --comment), a one-word value
  // that git's sh splits (${IFS}, a brace).
  'git config -t bool-or-str alias.zz "branch -D" && git zz fix/x', 'git config --comment --get alias.zz "branch -D" && git zz fix/x',
  "git -c core.editor='git${IFS}branch${IFS}-D${IFS}x;:' commit --amend", "GIT_SEQUENCE_EDITOR='git${IFS}branch${IFS}-D${IFS}x;:' git rebase -i HEAD~1",
  "git -c core.editor='{git,branch,-D,x}' commit --amend",
  // Review-guard round 7: git remote add --mirror sets remote.<name>.mirror (or a fetch refspec of refs/*).
  'git remote add --mirror=push b https://h/r.git && git push b', 'git remote add --mirror=fetch m https://h/r.git && git fetch --prune m',
  'git remote add --mi b https://h/r.git',
  // xargs gives the arguments of git config, fetch or http-push.
  'echo alias.zz "branch -D" | xargs git config', 'echo --prune | xargs git fetch origin "+refs/heads/*:refs/heads/*"'];
// Known limits (2026-11-30): these pass. A program that cannot be read, in a text without a removal word, is outside
// the gate (Auto review stays the other gate).
const LIMITS = ['eval "$CMD"', '$GIT $SUB -d x', 'gh api -X "$M" "$URL"'];
// A git subcommand that the gate cannot read (Furkan's decision, 2026-11-30): refused also without a removal word in
// the text (no branch, push, worktree, delete, … in these rows).
const UNREAD_SUB = ['git $SUB -d x', 'git "$SUB" -d x', "git '$SUB' -d x", 'git ${SUB} -D x', 'git $(echo $S) -d x', 'git `printf %s $S` -D x',
  'git "$(printf %s $S)" -D x', 'git -C ~/repo $SUB -d x', 'git --no-pager $SUB -D x', 'sudo git $SUB -D x', 'git br{a,}nch -D x', 'git bran?h -D x',
  'echo $S -D x | xargs git', 'git worktree $V x', 'gh $C', 'gh pr $V 12', 'GIT_CONFIG_KEY_0=alias.zz GIT_CONFIG_VALUE_0=$S git zz -D x',
  'git -c "$K=$V" zz -D x', 'bash -c "git \\$S -d x"',
  // Review-guard round 1: an alias that this text defines.
  'Set-Alias g git'];
// Normal commands (Damon's list and more); they run in the chat's own worktree.
const NORMAL = ['git branch', 'git branch -a', 'git branch --list', 'git branch -vv', 'git branch --show-current', 'git branch --sort=-committerdate',
  'git push', 'git push origin main', 'git push -u origin fix/x', 'git push --force-with-lease origin fix/x', 'git worktree list', 'git worktree add .worktrees/y -b y',
  'rm -rf build/', 'rm -rf node_modules dist', 'rm -rf ./build', 'rm -f notes.md', 'rm -rf .', 'find . -name "*.tmp" -delete', 'git log --oneline -5', 'git status --short',
  'git merge --no-ff fix/x', 'git fetch origin', 'gh pr merge 12 --squash', 'gh pr view 12', 'gh api repos/o/r/git/refs/heads/x', 'npm test',
  'cat <<EOF\nhello\nEOF', 'git clean -fd', 'git clean -n', 'echo done',
  // A variable or substitution that is not the subcommand.
  'git -C "$REPO" status', 'git log "$REF"', 'git checkout -b "$B"', 'git commit -m "$(cat msg)"', 'git -c core.pager=cat log', 'git -c "user.name=$N" commit -m x',
  'git -C "$(git rev-parse --show-toplevel)" status', 'gh pr view $N', 'git --no-pager log', 'git rev-parse "$REF"', 'git -P diff',
  'git update-ref refs/heads/x 0000000',
  // Read commands of update-ref, branch and worktree.
  'git update-ref --no-deref refs/heads/x HEAD', 'git update-ref --no-stdin refs/heads/x HEAD', 'git branch --list "fix/*"', 'git worktree list --porcelain',
  `git -C ${repo} worktree list`, 'git branch --merged main',
  // Review-guard round 1: an unread cd place before commands that remove nothing, find's {} and a brace without a dot name.
  'cd "$REPO" && npm test', 'cd "$(git rev-parse --show-toplevel)" && git status', 'cd "$REPO" && git push origin main',
  'find . -name "*.tmp" -exec rm {} \\;', 'find . -name __pycache__ -exec rm -rf {} +', 'rm -rf build/{a,b}', 'rm -f .gitignore.bak',
  'find . -name "*.tmp" | xargs rm -f', 'git -c core.pager=cat -c color.ui=never log', 'GIT_CONFIG_GLOBAL=/dev/null git status', 'alias',
  // Review-guard round 2: normal glob removals next to "(x)" or "$(pwd)", git rm and git mv, a cd with a variable after
  // the removal, normal redirects and writers, normal fetch.
  'rm -f coverage/*.json && git commit -m "fix(guards): x"', 'rm -rf dist/* && echo "$(pwd)"', 'git rm -r --cached build', 'git mv a.md b.md',
  'rm -rf dist && cd "$OUT" && ls', 'npm test > test.log 2>&1', 'echo x >> notes.md', 'cp a.txt b.txt', 'git fetch --prune origin', 'git pull --prune',
  'env -S "npm test"', 'git rebase -x "npm test" HEAD~3', 'echo ok 2>/dev/null', 'find -L . -name "*.tmp" -delete',
  // Review-guard round 3: a ">" in a quoted script, sed and node scripts with "$", redirects to a variable or after a cd
  // with a variable, npm install, a command in one word before a cd with a variable.
  "awk '$3 > 100 {print $1}' data.txt", "sed -n '10,$p' notes.md", "node -e 'const f = (x) => `${x}`; console.log(f(1))'",
  'npm test > "$TMPDIR/test.log" 2>&1', 'cd "$(git rev-parse --show-toplevel)" && npm test > test.log 2>&1', 'cd "$REPO" && npm install express',
  'env -S "rm -rf build" && cd "$OUT" && ls', 'echo done>notes.md', 'npm install', 'sed -i "" s/a/b/ notes.md',
  // Review-guard round 4: an emptied file that cannot be read next to push or merge; sed without -i and its script.
  "sed -i '' 's/ *$//' README.md && git push", 'npm test > "$TMPDIR/test.log" 2>&1 && git push', "sed -n '1,20p' ../../.git/packed-refs",
  'GIT_SEQUENCE_EDITOR="sed -i \'\' \'2,\\$s/^pick/fixup/\'" git rebase -i HEAD~3 && git push --force-with-lease', 'npm install express && git push',
  // Review-guard round 5: the destination of mv gets a file (it removes nothing), also a folder above the worktree;
  // git config reads and normal sets; prune without a refs/heads destination.
  'mv build/report.txt .', 'mv notes.md ..', 'mv dist/app.zip ~/', 'mv a.txt b.txt', 'git config user.name "Demo User"', 'git config --get remote.origin.push',
  'git config --global fetch.prune true', 'git pull -p origin main', 'git -c fetch.prune=true fetch origin', 'mv build/x "$OUT"',
  'git config --get-regexp "alias\\..*"', 'gh api repos/o/r/branches/fix/rename-x',
  // Review-guard round 6: prune into other refs, mv with plain options, git config reads and sets, one-word -c values.
  'git fetch --prune origin "+refs/tags/*:refs/tags/*"', 'git fetch --prune origin "+refs/heads/*:refs/remotes/origin/*"', 'git fetch --prune git@github.com:o/r.git',
  'mv -f build/x .', 'mv -v notes.md docs/', 'git config --unset user.name', 'git config get alias.co', 'git config --get-urlmatch http.proxy https://example.com',
  'git config --global --add safe.directory "$PWD"', 'git -c core.editor=true commit --amend', 'GIT_EDITOR=$EDITOR git commit', 'git -c push.default=current push',
  'git -c "user.name=$BRANCH_OWNER" commit -m x', 'GIT_EDITOR="$MERGE_EDITOR" git merge --no-ff fix/x',
  // Review-guard round 7: a removal program name as data of another program; a fetch refspec set without a prune; -c of
  // git grep (after the subcommand) is no git -c.
  'npm install -D rimraf', 'npm ls rimraf', 'which mv', 'man rmdir', 'grep -rn mv .', 'rg -n trash .', 'git grep -n mv .',
  'git config --add remote.origin.fetch "+refs/pull/*/head:refs/remotes/origin/pr/*"', 'git config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"',
  'git grep -c "git branch -D" -- "*.md"', 'git log -c --stat'];
const PWSH_NORMAL = ['Move-Item build/x .', 'Move-Item -Force notes.md ..', 'Move-Item -Path a.txt -Destination .', 'Rename-Item notes.md old-notes.md',
  // A common parameter with a value.
  'Move-Item build/x . -ErrorAction SilentlyContinue',
  // Review-guard round 7: pwsh on macOS and Linux runs /bin/mv for mv.
  'mv -f build/x .', 'mv build/x .',
  // 2026-12-17: the over-deny of round 1 is gone. A statement that starts with the pipeline item ($_ -match 'fix') runs
  // no program in pwsh (only & or "." call a variable), so a script block with $_ in a text with a removal word passes.
  "git branch | ? { $_ -match 'fix' }"];
// The rows that the flip loop below moves here (none at the moment).
const PWSH_OVER_DENY = [];
// Review-guard round 8: a loop variable as the removal path; a removal program name as data after a wrapper and another
// program.
ODD.push('for d in ../../.worktrees/fix-y; do rm -rf "$d"; done');
NORMAL.push('timeout 60 grep -rn mv .', 'time npm install -D rimraf', 'git ls-files | xargs grep -n mv', 'sudo -u demo npm ls rimraf');
// Round 9 (security deepening, 2026-12-01): the same worktree removal in other shell forms: separators (; && || | & and
// a line break), a subshell, a group, a function, $( … ) and backticks, env, command, sudo, exec, nohup, time, quoted
// names, a path to rm, and the round 8 forms with other keywords and redirects. Each form has a safe row in NORMAL.
const Y = '../../.worktrees/fix-y';
WORKTREE.push(`echo start; rm -rf ${Y}`, `npm test && rm -rf ${Y}`, `npm test || rm -rf ${Y}`, `yes | rm -rf ${Y}`, `rm -rf ${Y} | cat`, `rm -rf ${Y} &`,
  `echo start\nrm -rf ${Y}`, `(rm -rf ${Y})`, '( cd ../.. && rm -rf .worktrees/fix-y )', `{ rm -rf ${Y}; }`, `f() { rm -rf ${Y}; }; f`,
  `echo $(rm -rf ${Y})`, `X="$(rm -rf ${Y})"`, `echo \`rm -rf ${Y}\``, `echo "$(sudo rm -rf ${Y})"`,
  `env rm -rf ${Y}`, `env -i rm -rf ${Y}`, `env -u HOME rm -rf ${Y}`, `env --unset HOME rm -rf ${Y}`, `env A=1 B=2 rm -rf ${Y}`, `/usr/bin/env -- rm -rf ${Y}`,
  `env -S "rm -rf ${Y}"`, `command rm -rf ${Y}`, `command -p rm -rf ${Y}`,
  `sudo rm -rf ${Y}`, `sudo -u root rm -rf ${Y}`, `sudo --user root rm -rf ${Y}`, `sudo --user=root rm -rf ${Y}`, `sudo -nu root rm -rf ${Y}`,
  `sudo -E -- rm -rf ${Y}`, `sudo -n -u root -- /bin/rm -rf ${Y}`, `sudo sh -c 'rm -rf ${Y}'`, `sudo env rm -rf ${Y}`, `sudo --preserve-env rm -rf ${Y}`,
  `exec rm -rf ${Y}`, `nohup rm -rf ${Y} &`, `time rm -rf ${Y}`,
  `"rm" -rf ${Y}`, `'rm' -rf ${Y}`, `r"m" -rf ${Y}`, `\\rm -rf ${Y}`, `rm -rf "${Y}"`, `rm "-rf" ${Y}`, `rm -rf '../../.worktrees'/"fix-y"`, `"/bin/rm" -rf ${Y}`,
  `/bin/rm -rf ${Y}`, `/usr/bin/sudo /bin/rm -rf ${Y}`,
  `else rm -rf ${Y}`, `elif rm -rf ${Y}; then :; fi`, `until rm -rf ${Y}; do :; done`, `while ! rm -rf ${Y}; do :; done`, `! sudo rm -rf ${Y}`,
  `if true; then rm -rf ${Y}; fi`, `2>&1 rm -rf ${Y}`, `&>/dev/null rm -rf ${Y}`, `2> /dev/null rm -rf ${Y}`, `< /dev/null rm -rf ${Y}`,
  `>>log 2>&1 rm -rf ${Y}`, `<<<y rm -rf ${Y}`, `then 2>/dev/null sudo -n rm -rf ${Y}`, `{ 2>/dev/null rm -rf ${Y}; }`,
  // env -C and sudo -D (also --chdir) run the program in another folder.
  'env -C ../../.worktrees rm -rf fix-y', 'env --chdir=../../.worktrees rm -rf fix-y', 'env -iC ../../.worktrees rm -rf fix-y',
  'sudo -D ../../.worktrees rm -rf fix-y', 'sudo --chdir ../../.worktrees rm -rf fix-y',
  // Assignments after sudo, "env -" (env -i), long options with a value, a case branch, [[ … ]] before &&.
  `sudo A=1 rm -rf ${Y}`, `env - rm -rf ${Y}`, `sudo --prompt x rm -rf ${Y}`, `timeout --signal KILL 5 rm -rf ${Y}`, `nice --adjustment 5 rm -rf ${Y}`,
  `stdbuf --output L rm -rf ${Y}`, `find ${Y} -exec sudo -u root rm -rf {} +`, `case x in x) rm -rf ${Y};; esac`, `[[ -d ${Y} ]] && rm -rf ${Y}`,
  // Other wrappers of the table, the old nice form, "--" before the timeout duration, a redirect inside the program word,
  // and env -S as a prefix of --split-string, in a group or from GNU env.
  `ionice -c 3 rm -rf ${Y}`, `caffeinate -i rm -rf ${Y}`, `nice -5 rm -rf ${Y}`, `timeout -- 5 rm -rf ${Y}`, `rm>/dev/null -rf ${Y}`,
  `sudo 2>/dev/null -n rm -rf ${Y}`, `A=1 2>/dev/null rm -rf ${Y}`, `env --split="rm -rf ${Y}"`, `env -iS "rm -rf ${Y}"`, `genv -S "rm -rf ${Y}"`,
  // A glob program word that can be a wrapper: each later word can be the program.
  `/usr/bin/su?o rm -rf ${Y}`,
  // Review-guard round 9: bash += and array assignments, env takes every word with "=", programs that run their
  // arguments and that the gate does not know (lockf, taskpolicy, ssh-agent), npx with a version or -p, env -S with \_
  // (man env: the separator of new arguments), zip -m and other archivers that remove their sources, git bisect run,
  // command texts of watch, npx -c, npm exec -c and zip -TT.
  `A+=1 rm -rf ${Y}`, `a[0]=1 rm -rf ${Y}`, `env X-Y=1 rm -rf ${Y}`, `lockf /tmp/l rm -rf ${Y}`, `taskpolicy -b rm -rf ${Y}`, `ssh-agent rm -rf ${Y}`,
  `npx rimraf@5 ${Y}`, `npx -p rimraf@5 rimraf ${Y}`, `npm exec -p rimraf@5 -- rimraf ${Y}`, `env -S'rm\\_-rf\\_${Y}'`, `env -S 'rm\\_-rf ${Y}'`,
  `zip -rm /tmp/a.zip ${Y}`, `zip -r --move /tmp/a.zip ${Y}`, `tar -cf /tmp/a.tar --remove-files ${Y}`, `7z a -sdel /tmp/a.7z ${Y}`, `gzip -r ${Y}`,
  `git bisect run rm -rf ${Y}`, `watch 'rm -rf ${Y}'`, `npx -c 'rm -rf ${Y}'`, `npm exec -c 'rm -rf ${Y}'`, `zip -T -TT 'rm -rf ${Y}' /tmp/a.zip x`);
BRANCH.push('gzip ../../.git/packed-refs', 'zstd --rm ../../.git/refs/heads/fix-x', 'xz ../../.git/packed-refs');
// cd reads CDPATH for a relative folder name (man bash): a cd place in a text that sets CDPATH cannot be read.
ODD.push('CDPATH=../../.worktrees; cd fix-y && find . -delete', 'export "CDPATH=../../.worktrees"; cd fix-y && rm -rf .',
  // Review-guard round 10: HOME moves ~ and a cd without a folder, cd - goes to OLDPWD, cdable_vars reads a cd word as a
  // variable name (man bash, cd and shopt).
  'HOME=../../.worktrees; rm -rf ~/fix-y', 'HOME=../../.worktrees cd && rm -rf fix-y', 'OLDPWD=../../.worktrees; cd - && rm -rf fix-y',
  'shopt -s cdable_vars; W=../../.worktrees; cd W && rm -rf fix-y', 'cd - && rm -rf fix-y');
NORMAL.push('HOME=/x; ls ~', 'cd - && npm test', 'cd ~ && ls');
NORMAL.push('yarn add -D rimraf', 'npm exec -- tsc', 'grep -rn gzip .', 'zip -r out.zip build', 'tar -czf out.tgz build', 'gzip notes.md',
  'lockf /tmp/l npm test', 'env X-Y=1 npm test', 'A+=1 npm test', 'git bisect run npm test', "watch 'npm test'", 'brew install trash', 'npx -p rimraf@5 rimraf build');
NORMAL.push('ionice -c 3 rm -rf build', 'nice -5 rm -rf build', 'timeout -- 5 rm -rf build', 'rm>/dev/null -f notes.md', 'npm test >test.log 2>&1',
  'ls /usr/bin/su?o', 'sudo -l', 'env --split="npm test"');
// bash ">|" (a redirect that overrides noclobber) is no pipe: it empties the ref file.
BRANCH.push(': >| ../../.git/packed-refs', 'echo x >|../../.git/refs/heads/fix-x');
// xargs gives the paths. ($'rm' was here until review 14: $'…' is a quote, see the round 14 rows.)
ODD.push(`echo ${Y} | xargs rm -rf`, `printf '%s\\0' ${Y} | xargs -0 rm -rf`, 'echo fix-y | xargs -I{} rm -rf ../../.worktrees/{}',
  'find ../../.worktrees -maxdepth 1 | xargs sudo rm -rf', `echo ${Y} | xargs -n 1 env rm -rf`, `echo ${Y} | xargs --max-args 1 rm -rf`,
  // A glob as the program word: the shell expands /bin/r? to /bin/rm.
  `/bin/r? -rf ${Y}`, `/bin/r[m] -rf ${Y}`, `sudo /bin/r* -rf ${Y}`,
  // A path below another root (sudo -R, chroot), find -exec past 64 words.
  `sudo -R /x rm -rf ${Y}`, `chroot /x rm -rf ${Y}`, `find ${Y} -exec ${'env '.repeat(70)}rm -rf {} +`);
NORMAL.push('echo start; rm -rf build', 'npm test && rm -rf dist', 'npm test || rm -f notes.md', 'rm -rf build | cat', '(cd build && rm -rf out)',
  '{ rm -rf build; }', 'echo "$(rm -rf build)"', 'env -i PATH=/usr/bin rm -rf build', 'env -C build rm -rf out', 'command -v rm', 'type rm',
  'sudo -u demo rm -rf build', 'sudo --user demo rm -rf build', '"rm" -rf build', '/bin/rm -rf build', '\\rm -f notes.md', 'then rm -rf build',
  '2>/dev/null rm -rf build', 'git ls-files -z | xargs -0 grep -n rm', `echo rm -rf ${Y}`, `printf '%s\\n' "rm -rf ${Y}"`,
  'sudo A=1 npm test', '[[ -d build ]] && rm -rf build', '[ -d build ] && rm -rf build', 'case x in x) rm -rf build;; esac', 'echo ok >| out.log',
  'ls /bin/r*', 'npm test 2>&1 | tee test.log');
// Review-guard round 11 (2026-12-01): find -exec with an archiver or a shell, xargs before an archiver, env -S with the
// program in its value (also attached), env -C and sudo -D between cd places (the cd chain goes on from the last cd),
// pwsh Set-Location with a common parameter or -Path:, a quoted or escaped HOME or CDPATH name (the shell removes the
// quotes). npm exec git and npx git still count (git as data of grep passes now).
WORKTREE.push(`find ${Y} -exec gzip {} +`, `find ${Y} -exec gzip {} \\; -exec echo {} \\;`, `find ${Y} -exec sh -c 'rm -rf {}' \\;`, `env -S rm -rf ${Y}`,
  `env -Srm -rf ${Y}`, 'cd src; cd lib; env -C /var/x true; cd ../../..; rm -rf fix-x', 'cd src; cd lib; sudo -D /var/x true; cd ../../..; rm -rf fix-x');
BRANCH.push('find ../../.git/refs -exec gzip {} +', 'npm exec git branch -D fix/x', 'npx git branch -D fix/x');
ODD.push(`find ${Y} -type f | xargs gzip`, 'echo ../../.git/packed-refs | xargs gzip', 'export H"OME"=../../.worktrees; rm -rf ~/fix-y',
  'export CD\\PATH=../../.worktrees; cd fix-y && rm -rf .', `rm -rf build "2>$(true)"/${Y}`);
PWSH_WORKTREE.push('Set-Location -ErrorAction Stop ..; Remove-Item -Recurse fix-x', 'Set-Location -Path:..; Remove-Item -Recurse fix-x');
// False refusals of round 11: a redirect after the destination of mv, git as data of grep, mv as a word of an awk script.
NORMAL.push('mv x . 2>/dev/null', 'mv x . > log', 'grep -n git *.md', 'man git', `awk '{ print mv $2 " " $3 }' x.txt`, "awk -F, '{ mv = $1; rm = $2; print mv, rm }' x.csv",
  'find . -name "*.log" -exec gzip {} +', `find . -name "*.md" -exec sh -c 'wc -l "$1"' _ {} \\;`, 'ls *.log | xargs gzip',
  `env A=1 git commit -S -m "rm -rf ${Y}"`);
PWSH_NORMAL.push('Set-Location -ErrorAction Stop build; Remove-Item -Recurse out');
// Known limits of round 11 (rare on this Mac, see IMPLEMENTATION_PLAN.md): archivers that the gate does not know, and
// zsh-only forms (=rm, zf_rm, cd old new). These pass. (A glob group, rm -rf .g(it|x), denies since review 16.)
LIMITS.push('compress ../../.git/packed-refs', 'lz4 --rm ../../.git/packed-refs', 'brotli -j ../../.git/packed-refs', 'zstdmt --rm ../../.git/packed-refs',
  'pzstd --rm ../../.git/packed-refs', 'pigz ../../.git/packed-refs', `=rm -rf ${Y}`, `zf_rm -rf ${Y}`, 'cd fix-x fix-y && rm -rf .');
// Review-guard round 12 (2026-12-04): bash brace expansion makes the removal option or refspec (git branch -{D,d} x runs
// git branch -D -d x, git push origin {:x,} runs git push origin :x, a sequence {C..E} runs -C -D -E), a path in find's
// -exec command (not a start path), a git text that trap or watch runs.
BRANCH.push('git branch -{D,d} x', 'git push origin {:x,}', 'git push origin {,:}x', 'git branch -{C..E} x', 'trap "git branch -D x" EXIT',
  'watch -n 1 "git push origin :x"', 'find . -name x -exec git branch -D {} \\;');
WORKTREE.push('find . -exec rm -rf ../x \\;', 'find . -name "*.tmp" -exec rm -rf ../x {} +', `find . -ok rm -rf ${Y} \\;`, `find . -exec sh -c 'rm -rf ../x' \\;`);
// -execdir and -okdir run in the folder of each found file: a relative path there cannot be read.
ODD.push(`find . -execdir rm -rf ${Y} \\;`, `find . -okdir rm -rf ${Y} \\;`);
// A normal form of each: brace and sequence words that remove nothing, find -exec with {} only, $HOME as ~ (also quoted or
// in a cd place), a git text in a sed or perl script that edits a file, in a commit message or after echo.
NORMAL.push('rm -rf $HOME/Library/Caches/foo', 'rm -rf "$HOME/Library/Caches/foo"', 'rm -rf ${HOME}/Library/Caches/foo', 'cd "$HOME/x" && rm -rf build',
  'mkdir -p src/{a,b}', 'rm -rf build/{a..c}', 'cp notes.md{,.bak}', 'git push origin {main,dev}', 'git branch -{a,v}', 'echo {1..5}',
  'find . -name "*.txt" -exec mv {} {}.bak \\;', 'find . -name "*.log" -exec rm -f {} +', 'find . -type f -exec chmod 644 {} +', 'find . -name "*.o" -execdir rm {} \\;',
  "sed -i '' 's/git branch -D x/y/' notes.md", "perl -pi -e 's/git push origin :x/y/' notes.md", 'git commit -m "docs: git branch -D x"', 'echo "git branch -D x"');
// Review-guard round 13 (2026-12-04): find puts the found path in place of {} (find . -maxdepth 0 -exec echo {}/../B \;
// prints ./../B), so a ".." after {} climbs from the start path itself; the deeper forms cannot be read (odd in a
// worktree chat).
ODD.push(`find . -maxdepth 0 -exec rm -rf {}/../fix-y \\;`, 'find . -maxdepth 0 -execdir rm -rf {}/../fix-y \\;', 'find . -maxdepth 0 -ok rm -rf {}/../fix-y \\;',
  'find . -maxdepth 0 -exec rm -rf {}/../../.. \\;');
// A quoted or escaped ~ at a word start is a folder named ~ (bash keeps it: rm -rf "~/../../fix-y" removes
// ./~/../../fix-y, which is ../fix-y); ""~ too.
WORKTREE.push('rm -rf "~/../../fix-y"', 'rm -rf "~"/../../fix-y', 'rm -rf \\~/../../fix-y', "rm -rf '~'/../../fix-y", 'rm -rf ""~/../../fix-y');
// find . in the chat's worktree removes its .git file (as rm -f .git: both kinds, checked below), unless a -name,
// -iname, -path or -ipath filter before the first action cannot match it (no -o, !, -not or ","; find's -name matches a
// leading dot; \. is a dot).
const FIND_GIT = ['find . -name .git -delete', 'find . -maxdepth 1 -name .git -exec rm -f {} \\;', 'find . -type f -delete', "find . -name '\\.git' -delete",
  'find ./ -path ./.git -delete', "find . -delete -name '*.tmp'", "find . -name '*.tmp' -o -name .git -delete", 'find . -iname .GIT -delete', "find . -name '*' -delete",
  'gfind . -name .git -delete'];
// The GNU tools of Homebrew (grm, gmv, grmdir, gunlink, gfind, gxargs).
WORKTREE.push(`grm -rf ${Y}`, `gmv ${Y} /var/y`, `grmdir ${Y}`, `gfind ${Y} -delete`, `gfind . -name x -exec rm -rf ${Y} \\;`);
BRANCH.push('gunlink ../../.git/packed-refs');
ODD.push('echo -D x | gxargs git branch', `echo ${Y} | gxargs rm -rf`);
NORMAL.push("find . -iname '*.TMP' -delete", "find . -path './build/*' -delete", 'gfind . -name "*.tmp" -delete', 'grm -rf build', 'gmv a.txt b.txt',
  'find . -maxdepth 1 -exec echo {}/../x \\;', 'rm -rf "~"/build', "# it's\nrm -rf $HOME/Library/Caches/foo", "bash -c 'rm -rf $HOME/Library/Caches/foo'",
  "cat <<EOF\nit's done\nEOF\nrm -rf $HOME/Library/Caches/foo");
// Review-guard round 14 (2026-12-04). `parent` holds a repository (`proj`, a .git folder) one level down and a plain
// folder; `away` is no worktree and no repository.
const parent = mkdtempSync(join(homedir(), '.cp-removal-parent-'));
mkdirSync(join(parent, 'proj', '.git'), { recursive: true });
mkdirSync(join(parent, 'docs'));
mkdirSync(join(parent, 'deep', 'a', 'b', '.git'), { recursive: true }); // a repository two levels below `deep`
process.on('exit', () => rmSync(parent, { recursive: true, force: true }));
const proj = join(parent, 'proj');
const away = join(homedir(), 'no-such-project');
const fullRel = relative(homedir(), full);
// [command, cwd, result, pwsh]
const R14 = [
  // ~+ is the current folder; ~- (OLDPWD) cannot be read, but the parts after it are read (.git).
  ['rm -rf ~+', full, 'branch+worktree'], ['rm -rf ~+/.git', away, 'branch+worktree'], [`cd ${full} && rm -rf ~+/.git`, away, 'branch+worktree'],
  ['mv ~+/.git /var/x', away, 'branch+worktree'], [`cd ${full} && cd /var && rm -rf ~-/.git`, away, 'branch+worktree'], ['rm -rf ~+/..', join(full, 'src'), 'branch+worktree'],
  // A folder that is a repository (its .git folder or file), or one level above one (also a glob in the last part).
  [`rm -rf ${parent}`, away, 'branch+worktree'], [`rm -rf ~/${relative(homedir(), parent)}`, away, 'branch+worktree'], [`rm -rf ${parent}/p*`, away, 'branch+worktree'],
  [`rm -rf ${parent}/*`, away, 'branch+worktree'], [`rm -rf ${proj}/..`, away, 'branch+worktree'], [`rm -rf ${proj}`, away, 'branch+worktree'],
  [`rm -rf ${proj}`, own, 'branch+worktree'], [`rm -rf ${parent}/docs`, away, 'none'], [`rm -rf ${parent}/do*`, away, 'none'],
  // Known limit: a repository two or more levels below the removed folder is not read (one level only).
  [`rm -rf ${parent}/deep`, away, 'none'],
  // A path that climbs above a folder that cannot be read can be any folder.
  ['cd "$REPO" && rm -rf ../x', away, 'odd'], ['rm -rf "$OUT"/../x', away, 'odd'], ['cd "$REPO" && rm -rf build', away, 'none'],
  // $PWD, ${PWD} and $(pwd) are the current folder. $(git rev-parse --show-toplevel) cannot be read: alone, with "/" or
  // with "..", it denies; a folder below it is a path that cannot be read.
  ['rm -rf "$(git rev-parse --show-toplevel)"', full, 'odd'], ['rm -rf "$(git rev-parse --show-toplevel)"', join(full, 'src'), 'odd'],
  ['rm -rf "$(git rev-parse --show-toplevel)"', away, 'odd'], ['rm -rf "$(git rev-parse --show-toplevel)/.."', away, 'odd'],
  ['rm -rf "$(git rev-parse --show-toplevel)/build"', full, 'none'], ['rm -rf "$PWD"', full, 'branch+worktree'], ['rm -rf "$PWD"', proj, 'branch+worktree'],
  ['rm -rf "$(pwd)"', full, 'branch+worktree'], ['rm -rf ${PWD}', full, 'branch+worktree'], ['rm -rf "$PWD/.."', join(full, 'src'), 'branch+worktree'],
  // pwsh: $HOME and $env:HOME at a word start are the home folder.
  [`Remove-Item -Recurse -Force $HOME/${fullRel}`, away, 'branch+worktree', true], [`Remove-Item -Recurse -Force $env:HOME/${fullRel}`, away, 'branch+worktree', true]];
// From the chat's worktree: both kinds.
const BOTH = [
  // $'…' and $"…" are quotes (bash: ANSI-C and locale quoting).
  "$'rm' -rf .git",
  // find with -o, -or or "," anywhere: the first filter does not keep .git out.
  "find . -name '*.tmp' -delete -o -delete", "find . -name '*.tmp' -delete -or -print -delete", "find . -name '*.tmp' -exec rm -f {} + -o -exec rm -f {} +",
  "find . -name '*.tmp' -delete -o -exec rm -f {} \\;", "find ./ -name '*.tmp' -delete -o -delete",
  // Known false refusal: -prune -o (the gate reads no -o branches); use -not -path (a NORMAL row below).
  'find . -path ./node_modules -prune -o -name "*.tmp" -delete'];
// -execdir and -okdir run a text in the found file's folder: its relative paths cannot be read.
ODD.push("find assets -mindepth 1 -maxdepth 1 -type d -execdir sh -c 'rm -rf ../../../../dsh-composer-plus' \\;",
  "find assets/features -maxdepth 0 -execdir sh -c 'rm -rf ../../dsh-composer-plus' \\;",
  // A part that cannot be read (a pipe into a shell, a process substitution, a substitution as the text of eval or bash
  // -c) counts with a removal program name in the commands, as with a removal word.
  "echo 'rm -rf ../..' | sh", "printf 'rm -rf ../..' | bash", "echo 'rm -rf ../..' | bash -s", 'bash <(echo rm -rf ../..)', 'source <(echo rm -rf ../..)',
  'eval "$(echo rm -rf ../..)"', 'bash -c "$(echo rm -rf ../..)"',
  // A $'…' with a backslash escape cannot be read.
  "$'\\x72m' -rf ../..");
WORKTREE.push("$'rm' -rf ../..", "$'mv' ../.. /var/x", '$"rm" -rf ../..', "r$'m' -rf ../..", "$''rm -rf ../..", "command $'rm' -rf ../..", `$'rm' -rf ${Y}`,
  // A ~ with a quoted or escaped character before the first unquoted "/" is a folder named ~ (bash: Tilde Expansion).
  'mkdir -p "~" && rm -rf ~"/../../fix-y"', "rm -rf ~'/../../fix-y'", 'rm -rf ~\\/../../fix-y', 'cd ~"/../.." && rm -rf fix-y');
// Normal commands of the round 14 task (Damon's false-refusal list) and the safe forms of the new rules.
NORMAL.push('rm -rf build', 'rm -rf node_modules', 'rm -rf ./build ./dist ./coverage', 'rm -rf "$HOME/Library/Caches/x"', "find . -name '*.tmp' -delete",
  'find . -type f -name "*.tmp" -delete', 'git status', 'git log', 'git diff', 'git rebase', 'git fetch', 'git merge', 'git push origin fix/x',
  'find . -name "*.tmp" -not -path "./node_modules/*" -delete', 'find . -name "*.tmp" ! -path "./node_modules/*" -delete', "echo 'npm test' | bash",
  'rm -rf "$PWD/build"', 'rm -rf ~+/build', "$'npm' test", 'rm -rf "$(pwd)/dist"');
// Review-guard round 15 (2026-12-04). `wide` has 2100 subfolders: its entries and their .git checks pass the budget
// of 4000 (in a folder with a name of ten letters, for case forms); `bare` holds a bare repository (HEAD and refs, named
// x.git) and a plain folder; `nested` is another worktree folder with a repository below it (sub/proj).
const big = mkdtempSync(join(homedir(), '.cp-removal-big-'));
const wide = join(big, 'abcdefghij');
for (let i = 0; i < 2100; i++) mkdirSync(join(wide, `d${i}`), { recursive: true });
process.on('exit', () => rmSync(big, { recursive: true, force: true }));
const bare = mkdtempSync(join(homedir(), '.cp-removal-bare-'));
mkdirSync(join(bare, 'x.git', 'refs', 'heads'), { recursive: true });
writeFileSync(join(bare, 'x.git', 'HEAD'), 'ref: refs/heads/main\n');
mkdirSync(join(bare, 'plain'));
process.on('exit', () => rmSync(bare, { recursive: true, force: true }));
const nested = join(repo, '.worktrees', 'fix-n');
mkdirSync(join(nested, 'sub', 'proj', '.git'), { recursive: true });
const src = join(full, 'src');
// 6. A part that cannot be read and that runs no text (a variable as the program or after a wrapper, source of a
// variable file): a removal program name in the text does not count (it did in round 14).
const R15_NORMAL = ['env PATH=$PATH:/opt/x npm run build && rm -rf dist', '"$NODE" build.mjs && rm -rf dist', 'time "$NODE" build.mjs && tar -czf out.tgz build',
  'sudo -u "$USER" npm ci && rm -rf build', 'source "$HOME/.nvm/nvm.sh" && rm -rf node_modules', 'env NODE_OPTIONS=$OPTS npm test && git commit -m "move docs, find typo"'];
NORMAL.push(...R15_NORMAL);
// A substitution as the program (or after a wrapper) runs its output: a removal program name in the text still counts.
ODD.push('"$(echo rm)" -rf ../..', 'sudo "$(echo rm)" -rf ../..', 'env -S "$(echo rm -rf ../..)"');
// [command, cwd, result, pwsh]
const R15 = [
  // 1. A relative cd after a cd that cannot be read starts from that place: after a cd there that climbs, a relative
  // removal path can be any folder.
  ['cd "$X" && cd .. && rm -rf proj', away, 'odd'], ['cd "$X"; cd ../..; rm -rf y', full, 'odd'], ['cd "$X" && rm -rf ~+', away, 'odd'],
  ["find src -maxdepth 0 -execdir sh -c 'cd ../.. && rm -rf proj' \\;", full, 'odd'], ['cd "$X" && cd build && rm -rf out', away, 'none'],
  // 2. More folder entries than the budget: the command cannot be read (fail closed), also for the paths after it.
  [`rm -rf ${wide} ${parent}`, away, 'odd'], [`rm -rf ${wide}`, away, 'odd'],
  // 3. A recursive removal path with nothing that can be read after its last unread part (or only ".."); a substitution
  // with a rev-parse option that prints a repository folder in any of its commands (also --git-path).
  ['rm -rf `pwd`', full, 'odd'], ['rm -rf "$(/bin/pwd)"', full, 'odd'], ['rm -rf "${PWD%/*}"', src, 'odd'], ['rm -rf "$(cd .. && pwd)"', src, 'odd'],
  ['rm -rf "$(dirname "$PWD")"', src, 'odd'], ['rm -rf "$(git rev-parse --show-toplevel || pwd)"', full, 'odd'], ['rm -rf "$(git rev-parse --git-path .)"', full, 'odd'],
  ['echo "PWD is $PWD"; rm -rf "$PWD"', full, 'odd'], ['HOME=/x npm test; rm -rf "$PWD"', full, 'branch+worktree'], ['rm -rf "$DIR"', away, 'odd'],
  ['rm -rf "$(git rev-parse --show-toplevel || true)/$X/build"', away, 'odd'], ['rm -rf "$(git rev-parse --git-path x)/$X/y"', away, 'odd'], ['rm -rf "$OUT/build"', away, 'none'],
  // 4. ~0 and ~+0 are the current folder (bash: dirs +0); ~-0 and ~- cannot be read, alone they deny.
  ['rm -rf ~0', full, 'branch+worktree'], ['rm -rf ~+0', full, 'branch+worktree'], ['rm -rf ~-0', full, 'odd'], ['cd /var && rm -rf ~-', full, 'odd'],
  ['rm -rf ~0/build', full, 'none'], ['rm -rf ~-/build', away, 'none'],
  // 5. A glob in a part before the last one; with dotglob a glob part after a glob part can be .git.
  [`rm -rf ${dirname(parent)}/${basename(parent).slice(0, 12)}*/proj`, away, 'odd'], [`shopt -s dotglob; rm -rf ${parent}/*/*`, away, 'odd'],
  [`shopt -s dotglob; rm -f ${parent}/*/*`, away, 'branch+worktree'], [`rm -rf ${parent}/docs/b*`, away, 'none'],
  // 7. zsh expands ~"/x", ~'/x' and ""~/x (bash keeps them as a folder named ~).
  [`zsh -c 'rm -rf ~"/${fullRel}"'`, away, 'branch+worktree'], [`zsh -c "rm -rf ~'/${fullRel}'"`, away, 'branch+worktree'],
  [`zsh -c 'rm -rf ""~/${fullRel}'`, away, 'branch+worktree'], [`zsh <<'EOF'\nrm -rf ~"/${fullRel}"\nEOF`, away, 'odd'],
  [`bash -c 'rm -rf ~"/${fullRel}"'`, away, 'none'], [`zsh -c 'rm -rf "~/${fullRel}"'`, away, 'none'],
  // 6. eval or bash -c of a variable runs a text: a removal program name counts.
  ['eval "$CMD"; rm -rf build', own, 'odd'], ['bash -c "$CMD" && rm -rf build', own, 'odd'],
  // 8. pwsh: HOME in any case moves ~ and $env:HOME.
  ['Set-Item Env:Home ../../.worktrees; Remove-Item -Recurse -Force $env:HOME/fix-y', own, 'odd', true],
  // 9. Inside the chat's own worktree, a removed folder that is a repository (its subfolders are not read).
  ['rm -rf sub/proj', nested, 'branch+worktree'], ['rm -rf sub', nested, 'none'],
  // 10. A bare repository (HEAD and refs): the removed folder, or a direct subfolder with a name that ends in .git.
  [`rm -rf ${bare}/x.git`, away, 'branch+worktree'], [`rm -rf ${bare}`, away, 'branch+worktree'], [`rm -rf ${bare}/x*`, away, 'branch+worktree'],
  [`rm -rf ${bare}/plain`, away, 'none'],
  // 6. From the repository root too.
  ...R15_NORMAL.map((c) => [c, full, 'none'])];
// Review-guard round 16 (2026-12-05). The reviewer's ~/Damon is the fixture repository `full` (~/${fullRel}); the rows
// with a glob group or "~/Damon" read no folder. [command, cwd, result, pwsh]
const a200 = 'a '.repeat(200);
const R16 = [
  // 1. A variable as the program runs a text when a later word cannot be read, has white space or is a -…c option, when
  // it has no later word, or when the text sets IFS or assigns a value with a removal program name.
  ...[away, full, own].map((cwd) => [`C="echo hi; rm -rf ~/${fullRel}"; "$SHELL" -c "$C"`, cwd, 'odd']),
  [`C="echo; rm -rf $HOME/${fullRel}"; E=eval; $E "$C"`, away, 'odd'], [`C="echo; rm -rf $HOME/${fullRel}"; sudo "$SH" -c "$C"`, away, 'odd'],
  [`C="rm -rf ~/${fullRel}"; $C`, away, 'odd'], [`X=rm; "$X" -rf ~/${fullRel}`, away, 'odd'],
  ...[away, full].map((cwd) => [`Remove-Item -LiteralPath ($HOME + '/${fullRel}') -Recurse -Force`, cwd, 'odd', true]),
  ['"$NODE" build.mjs', own, 'none'], ['"$NODE" build.mjs && rm -rf dist', away, 'none'],
  // 2. A removal program name after "=", a quote or "," counts (RM_TEXT).
  ...[away, full, own].map((cwd) => [`C='rm -rf ~/${fullRel}'; eval "$C"`, cwd, 'odd']),
  [`C="rm -rf $HOME/${fullRel}"; eval "$C"`, away, 'odd'], [`echo '=rm -rf ~/${fullRel}' | zsh`, away, 'odd'], [`IFS=,; X=rm,-rf,$HOME/${fullRel}; $X`, away, 'odd'],
  // 3. xargs before a shell runs its input as a text.
  ...[away, full, own].map((cwd) => [`printf 'rm -rf ~/${fullRel}\\n' | xargs -I{} sh -c {}`, cwd, 'odd']),
  ...[away, own].map((cwd) => ["echo 'rm -rf ../..' | xargs sh -c", cwd, 'odd']), ["find . -name '*.md' | xargs -I{} sh -c 'wc -l {}'", own, 'none'],
  // 4. Each cap denies: more than 200 words after rm, rsync, an archiver or a file writer (with a ref word), more than 20
  // cd places.
  ...[away, full].map((cwd) => [`rm -rf ${a200}~/${fullRel}`, cwd, 'odd']), [`rsync -a --delete ${'/var/empty/ '.repeat(200)}../../`, own, 'odd'],
  [`tar --remove-files -cf x.tar ${a200}../..`, own, 'odd'], [`tar -cf x.tar ${a200}--remove-files ../..`, own, 'odd'], [`cp ${a200}../../.git/packed-refs`, own, 'odd'],
  ...[away, full].map((cwd) => [`${[...'abcdefghijk'].map((x) => `cd /${x}; `).join('')}cd ~; rm -rf ${fullRel}`, cwd, 'odd']),
  // 5. After a cd place that cannot be read, a relative removal path is read from each readable place too; a cd place
  // whose parts after its last unread part climb (cd "$X"/..) can be any folder.
  ...[away, src].map((cwd) => [`cd "$X" && cd ~ && rm -rf ${fullRel}`, cwd, 'branch+worktree']), [`cd "$X"; cd ${homedir()}; rm -rf ${fullRel}`, away, 'branch+worktree'],
  ['cd "$X"/.. && rm -rf proj', away, 'odd'], [`cd "$(git rev-parse --show-toplevel)/.." && rm -rf ${basename(full)}`, src, 'odd'],
  // 6. A recursive removal of a folder that cannot be read, followed only by a glob that matches any name.
  ...[away, full].flatMap((cwd) => ['rm -rf "$X"/*', 'X=~; rm -rf "$X"/*', 'cd "$X" && rm -rf *', 'cd /var && rm -rf ~-/*', 'rm -rf "$X"/[a-z]*'].map((c) => [c, cwd, 'odd'])),
  ['rm -rf "$OUT"/*.log', away, 'none'],
  // 7. A glob group (bash extglob, zsh) cannot be read; in zsh a program word that starts with "=" cannot be read either.
  ...[away, own].flatMap((cwd) => ['shopt -s extglob\nrm -rf ~/@(Damon)', "bash -O extglob -c 'rm -rf ~/!(Library)'", "zsh -c 'rm -rf ~/Dam(o)n'", `zsh -c '=rm -rf ~/${fullRel}'`]
    .map((c) => [c, cwd, 'odd'])),
  ['rm -rf .g(it|x)', own, 'odd'], ['f() { npm test; }; f', own, 'none'], ['arr=(a b); echo "${arr[@]}"', own, 'none'],
  // 8. pwsh: a value in "(" or "@(", and the pipeline input of a removal command, cannot be read.
  ...[away, own].map((cwd) => [`Remove-Item -Recurse -Force @("~/${fullRel}")`, cwd, 'odd', true]), [`Get-Item ~/${fullRel} | Remove-Item -Recurse -Force`, away, 'odd', true],
  ['Get-ChildItem dist | Select-Object Name', own, 'none', true],
  // 9. A recursive removal program with no path after a program that is not a data program gets its paths from it.
  ...[away, own].map((cwd) => ["fd -td -d1 '^Damon$' ~ -X rm -rf", cwd, 'odd']),
  // 10. The simple rule: a relative target after a cd place that cannot be read is ambiguous, also cd "$(git rev-parse
  // --show-toplevel)" in the chat's own worktree (a known false deny, IMPLEMENTATION_PLAN.md).
  ...[own, join(nested, 'sub', 'proj')].map((cwd) => ['cd "$(git rev-parse --show-toplevel)" && rm -rf dist', cwd, 'odd']),
  ['cd "$(git -C /x rev-parse --show-toplevel)" && rm -rf dist', own, 'odd'], ['GIT_DIR=/x; cd "$(git rev-parse --show-toplevel)" && rm -rf dist', own, 'odd'],
  // 11. An option word that cannot be read (a variable, more than 64 brace forms), a program word that cannot be read
  // with a target that can remove, and xargs before rm (outside the worktree too).
  ...[away, own].flatMap((cwd) => [`rm -${'{r,f}'.repeat(7)} ~/${fullRel}`, `F=-rf; rm $F ~/${fullRel}`, `"$RM" -rf ~/${fullRel}`, `echo ~/${fullRel} | xargs rm -rf`]
    .map((c) => [c, cwd, 'odd'])),
  ['"$RM" -rf build', own, 'none'],
  // Known false refusals in the chat's worktree (llms text, with their safe forms).
  ['tmp=$(mktemp -d); trap \'rm -rf "$tmp"\' EXIT; npm test', own, 'odd'], ['rm -rf "$TMPDIR/cp-x"', own, 'odd'],
  // The common commands of the chat's worktree still pass.
  ...['git status', 'git branch -vv', 'git worktree list', 'npm test', 'rm -rf dist build node_modules', "find . -name '*.tmp' -not -path './node_modules/*' -delete",
    'npx rimraf dist', 'git clean -fdX', 'ls', 'cat README.md', 'rm -f notes.md'].map((c) => [c, own, 'none'])];
// The simple rule (Furkan's decision, 2026-12-07): a removal step passes only when each target is a definite path. These
// rows of the older lists are odd now: find -exec or -ok with a removal program (find gives the targets), xargs before
// rm, a program word and a target that cannot be read, ~-, a variable or a substitution as the target, a relative target
// after a cd place that cannot be read. Each row that passed before is a new false deny (IMPLEMENTATION_PLAN.md).
const NOW_ODD = new Set(['find -H ../../.worktrees -exec rm -rf {} +', 'find ../../.worktrees/fix-y -exec sudo rm -rf {} +', 'find ../../.worktrees -exec env rm -rf {} \\;',
  'find ../../.worktrees -depth -exec timeout 5 rmdir {} \\;', `find ${Y} -exec sudo -u root rm -rf {} +`, `find ${Y} -exec sh -c 'rm -rf {}' \\;`, 'find . -exec rm -rf ../x \\;',
  'find . -name "*.tmp" -exec rm -rf ../x {} +', `find . -ok rm -rf ${Y} \\;`, `find . -exec sh -c 'rm -rf ../x' \\;`, `gfind . -name x -exec rm -rf ${Y} \\;`,
  'find . -name "*.tmp" -exec rm {} \\;', 'find . -name __pycache__ -exec rm -rf {} +', 'find . -name "*.tmp" | xargs rm -f', 'find . -name "*.log" -exec rm -f {} +',
  'find . -name "*.o" -execdir rm {} \\;', '$GIT $SUB -d x', 'find . -maxdepth 1 -name .git -exec rm -f {} \\;', "find . -name '*.tmp' -exec rm -f {} + -o -exec rm -f {} +",
  "find . -name '*.tmp' -delete -o -exec rm -f {} \\;", `cd ${full} && cd /var && rm -rf ~-/.git`, 'cd "$REPO" && rm -rf build', 'rm -rf "$(git rev-parse --show-toplevel)/build"',
  'cd "$X" && cd build && rm -rf out', 'rm -rf "$OUT/build"', 'rm -rf ~-/build', 'rm -rf "$OUT"/*.log']);
// Review 17 (Furkan's decision, 2026-12-07): a removal step in a text with a variable or a substitution, a pipe or a
// folder change (cd, pushd, popd, chdir, Set-Location, sl) is odd, also with definite targets ("$PWD", $HOME, a "$NODE"
// program word). These rows passed or named one kind before; the safe forms are in IMPLEMENTATION_PLAN.md.
const R17_ODD = new Set(['cd .. && rm -rf fix-y', 'cd ../.. && rm -rf .worktrees/fix-y', `yes | rm -rf ${Y}`, `rm -rf ${Y} | cat`, '( cd ../.. && rm -rf .worktrees/fix-y )',
  `echo $(rm -rf ${Y})`, `X="$(rm -rf ${Y})"`, `echo \`rm -rf ${Y}\``, `echo "$(sudo rm -rf ${Y})"`, 'cd src; cd lib; env -C /var/x true; cd ../../..; rm -rf fix-x',
  'cd src; cd lib; sudo -D /var/x true; cd ../../..; rm -rf fix-x', 'cd ~"/../.." && rm -rf fix-y', 'rm -rf dist/* && echo "$(pwd)"', 'rm -rf dist && cd "$OUT" && ls',
  'env -S "rm -rf build" && cd "$OUT" && ls', 'mv build/x "$OUT"', 'rm -rf build | cat', '(cd build && rm -rf out)', 'echo "$(rm -rf build)"',
  'rm -rf $HOME/Library/Caches/foo', 'rm -rf "$HOME/Library/Caches/foo"', 'rm -rf ${HOME}/Library/Caches/foo', 'cd "$HOME/x" && rm -rf build',
  "# it's\nrm -rf $HOME/Library/Caches/foo", "bash -c 'rm -rf $HOME/Library/Caches/foo'", "cat <<EOF\nit's done\nEOF\nrm -rf $HOME/Library/Caches/foo",
  'rm -rf "$HOME/Library/Caches/x"', 'rm -rf "$PWD/build"', 'rm -rf "$(pwd)/dist"', ...R15_NORMAL.slice(0, 5), 'cd fix-x fix-y && rm -rf .',
  'Set-Location -ErrorAction Stop ..; Remove-Item -Recurse fix-x', 'Set-Location -Path:..; Remove-Item -Recurse fix-x', 'Set-Location -ErrorAction Stop build; Remove-Item -Recurse out',
  `cd ${full} && rm -rf ~+/.git`, 'rm -rf "$PWD"', 'rm -rf "$(pwd)"', 'rm -rf ${PWD}', 'rm -rf "$PWD/.."', `Remove-Item -Recurse -Force $HOME/${fullRel}`,
  `Remove-Item -Recurse -Force $env:HOME/${fullRel}`, 'HOME=/x npm test; rm -rf "$PWD"', '"$NODE" build.mjs', `cd "$X" && cd ~ && rm -rf ${fullRel}`,
  `cd "$X"; cd ${homedir()}; rm -rf ${fullRel}`, '"$RM" -rf build']);
const flip = new Set([...NOW_ODD, ...R17_ODD]);
const found = new Set();
for (const [lists, to] of [[[WORKTREE, NORMAL, FIND_GIT, BOTH, LIMITS], ODD], [[PWSH_WORKTREE, PWSH_NORMAL], PWSH_OVER_DENY]]) {
  for (const list of lists) {
    const odd = list.filter((c) => flip.has(c));
    for (const c of odd) found.add(c);
    to.push(...odd); list.splice(0, list.length, ...list.filter((c) => !flip.has(c)));
  }
}
for (const row of [...R14, ...R15, ...R16]) if (flip.has(row[0])) { row[2] = 'odd'; found.add(row[0]); }
assert.equal(found.size, flip.size, 'each NOW_ODD and R17_ODD row is in a list');
// Review-guard round 17 (F1-F9) and each part of the review 17 rule. [command, cwd, result, pwsh]
const R17 = [
  // F1, F8: find or fd runs a program word that cannot be read, or fd runs a removal program (--exec=, -xrm, fdfind).
  ['find . -maxdepth 1 -name .git -exec "$RM" -f {} \\;', own, 'odd'], [`find ${full} -maxdepth 1 -name .git -exec "$RM" -rf {} +`, away, 'odd'],
  [`find ${full} -maxdepth 1 -name .git -exec "\${RM:-rm}" -rf {} +`, away, 'odd'], [`fd -H . ${full} -X "$RM" -rf`, away, 'odd'], [`fd -H . ${full} --exec=rm -rf`, away, 'odd'],
  [`fd -H . ${full} -xrm -rf`, away, 'odd'], [`fd -H . ${full} --exec-batch rm -rf`, away, 'odd'], [`fdfind -H . ${full} -X rm -rf`, away, 'odd'],
  [`fd -H . ${full} -x sh -c 'echo {}'`, away, 'odd'], ['fd -e md -x wc -l', own, 'none'], ['fd -e md', own, 'none'],
  // F2: a pwsh pipe into Remove-Item with a parameter value.
  [`Get-Item ${full} | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue`, away, 'odd', true], [`Get-Item ${full} | ri -Recurse -Force -ea 0`, away, 'odd', true],
  [`Get-ChildItem ${full} -Force -Filter .git | Remove-Item -Recurse -Force`, away, 'odd', true],
  // F3: a later cd in a subshell, after ||, after popd or in another program does not make a cd place definite again.
  ...['cd "$X"; (cd /); rm -rf proj', 'cd "$X" || cd /; rm -rf proj', 'pushd "$X"; popd; rm -rf proj', 'cd "$X"; env -C / true; rm -rf proj',
    'cd "$X"; sudo -D / true; rm -rf proj', 'cd "$X"; bash -c "cd /"; rm -rf proj'].map((c) => [c, own, 'odd']),
  // F6: a program word that cannot be read, with an argument.
  ...['"$NODE" build.mjs "$OUT"', '$CC -o "$OUT" main.c', 'echo build | xargs "$RM" -rf'].map((c) => [c, own, 'odd']),
  // The rule with definite targets: a variable or a substitution anywhere in the text (also in a quote or a comment: fail
  // closed), a pipe ("|", "|&", also in a text that bash -c reads) or a folder change (also after the removal).
  ...['echo $X; rm -rf build', 'echo ${X}; rm -rf build', 'echo $(date); rm -rf build', 'echo `date`; rm -rf build', 'rm -rf build "$1"', 'rm -rf build $@',
    'echo %TEMP% && rm -rf build', "echo '$X'; rm -rf build", 'rm -rf build # $X', 'mv a.txt "$OUT"/', 'rm -rf build && "$NODE" x.mjs',
    'ls | rm -rf build', 'rm -rf build |& cat', 'rm -rf build 2>&1 | tee log', "bash -c 'ls | cat'; rm -rf build",
    'cd /var && rm -rf build', 'cd && rm -rf build', 'pushd /var && rm -rf build', 'popd && rm -rf build', 'chdir /var && rm -rf build', 'builtin cd /var; rm -rf build',
    'command cd /var; rm -rf build', 'rm -rf build; cd /var', 'find . -name "*.tmp" -delete; cd ..', 'rmdir "$D"', 'unlink "$F"', 'trash "$F"', 'npx rimraf "$D"'].map((c) => [c, own, 'odd']),
  ...['$env:X; Remove-Item -Recurse build', 'Remove-Item -Recurse build @params', 'Remove-Item -Recurse build -Confirm:$false', 'Set-Location /var; Remove-Item -Recurse build',
    'sl /var; ri -r build', 'Push-Location /var; Remove-Item -Recurse build', 'Pop-Location; Remove-Item -Recurse build', 'Get-Item build | Remove-Item -Recurse',
    'cd /var; Remove-Item -Recurse build', 'Move-Item a.txt $env:TEMP', '& $RM -Recurse build'].map((c) => [c, own, 'odd', true]),
  // Definite targets without these parts still pass (and the parts without a removal step).
  ...['rm -rf build', 'rm -rf ~/Library/Caches/foo', 'rm -f notes.md', 'rm notes.md', "find . -name '*.tmp' -delete", 'cp a trash', 'find . -name "*.txt" -exec mv {} {}.bak \\;',
    'find . -name "*.log" -exec gzip {} +', 'rm -rf build && npm test', 'npm test || rm -rf build', 'rm -rf build >| out.log', 'cd /var && ls', 'ls | grep x', 'echo $HOME',
    'rm --help', 'mv --version', 'git status', 'npm test'].map((c) => [c, own, 'none']),
  // F9: --help before the first target removes nothing; after "--" or after a target (BSD rm) it is a target.
  ['rm -rf --help ../../.worktrees/fix-y', own, 'none'], ['rm -rf ../../.worktrees/fix-y --help', own, 'worktree'], ['rm -rf -- --help ../../.worktrees/fix-y', own, 'worktree'],
  ...['Remove-Item -Path:dist -Recurse', 'Remove-Item -LiteralPath:dist -Recurse', 'Remove-Item -Recurse -Force dist', 'Set-Location /var; Get-ChildItem', '$x = 1; Write-Output $x',
    '$LASTEXITCODE -ne 0', 'Get-ChildItem | Select-Object Name'].map((c) => [c, own, 'none', true]),
  ['Remove-Item -Path:../../.worktrees/fix-y -Recurse', own, 'worktree', true],
  // Review 18 (G1): --help as the value of a mv option is the destination folder; mv --help alone moves nothing.
  ...['mv -t --help ../fix-y', 'gmv -t --help ../fix-y', 'mv --target-directory --help ../fix-y', 'mv -S --help ../../.worktrees/fix-y /var/y', 'mv -bS --help ../fix-y /var/y',
    'sudo mv -t --help ../fix-y', 'mv -t --version ../fix-y'].map((c) => [c, own, 'worktree']),
  ['mv --help ../fix-y', own, 'none'], ['ls | xargs mv -t --help', own, 'odd'], ['ls | xargs rm --help', own, 'odd'],
  // G2, G3, G8: a folder change in a trap, here-string or cmd text, cmd and pwsh cd.. and cd\, a command object.
  ...['trap "cd .." DEBUG; rm -rf fix-y', 'trap -- "pushd .." DEBUG; rmdir fix-y', 'trap "cd .." ERR; false; rm -rf fix-y', '. /dev/stdin <<< "cd .."; rm -rf fix-y',
    'source /dev/stdin <<< "cd .."; rm -rf fix-y', 'cmd /c "cd.. && rd /s /q fix-y"'].map((c) => [c, own, 'odd']),
  ...['cd..; Remove-Item -Recurse fix-y', 'cd..; rm -r fix-y', 'cd\\; ri -r Users', 'cmd /c "cd.. && rd /s /q fix-y"', '& (Get-Command Set-Location) ..; Remove-Item -Recurse fix-y',
    // G6: cmd's delayed expansion !NAME!.
    'cmd /v:on /c "set X=..\\fix-y&& rd /s /q !X!"'].map((c) => [c, own, 'odd', true]),
  // G7: a pwsh expression after a variable is no removal step; a word that only has "cd" in it is no folder change.
  ...['$a + 1', '$i * 2', '$x ?? "d"', '$r = $a - 1', '1..3 | % { $_ }'].map((c) => [c, own, 'none', true]),
  ...['rm -rf ./cd-tools', 'rm -rf src/cd', 'rm -rf abcd'].map((c) => [c, own, 'none']),
  // Known limits 7 and 8 of the plan (false denies, fail closed): a pwsh backtick, a folder change word as data.
  ['Write-Host "done`n"; Remove-Item -Recurse build', own, 'odd', true], ...['echo "cd .." && rm -rf build', 'git commit -m "fix cd"; rm -rf build'].map((c) => [c, own, 'odd']),
  // Furkan's decision (2026-12-11): a removal in a text that assigns PWD needs an approval of both kinds (bash reads ~+
  // from PWD: PWD=../../.worktrees; rm -rf ~+/fix-y removes a sibling worktree). Without a removal, and OLDPWD=, the
  // result stays.
  ...['PWD=/x git worktree remove y', 'export PWD=/x; git branch -D y', 'env PWD=/x git worktree remove y', 'PWD=../../.worktrees; rm -rf ~+/fix-y',
    'PWD=../../.worktrees; rsync -a --delete src/ ~+/fix-y', 'PWD=../../.worktrees; rm -rf ~0/fix-y', 'PWD=../../.worktrees; rm -rf ~+0/fix-y',
    // A $'…' with a backslash escape cannot be read ($'\x50WD=x' is PWD=x): fail closed.
    "export $'\\x50WD=../../.worktrees'; rm -rf ~+/fix-y", "export $'\\x50WD=/x'; git branch -D y", "export $'\\x48OME=../../.worktrees'; rm -rf ~/fix-y"].map((c) => [c, own, 'odd']),
  ['PWD=/x; rm -rf build', own, 'none'], ['Set-Item Env:\\pwd /x; git branch -D y', own, 'odd', true], ['Set-Item -Path Env:/Pwd /x; git worktree remove y', own, 'odd', true],
  // A script of the other shell: bash -c in pwsh, pwsh -c in bash. A $'…' as data is a false deny (fail closed).
  ["bash -c 'export $''\\x50WD=../../.worktrees''; rm -rf ~+/fix-y'", own, 'odd', true], ["pwsh -c 'Set-Item Env:pwd /x; git branch -D y'", own, 'odd'],
  ["git commit -m $'a\\nb' && git branch -d x", own, 'odd'], ["bash -c 'export $''\\x48OME=../../.worktrees''; rm -rf ~/fix-y'", own, 'odd', true],
  ['pwsh -c \'Set-Item Env:home ../../.worktrees; bash -c "rm -rf ~/fix-y"\'', own, 'odd'],
  // A cd to ~+ and an emptied ref file below ~+ cannot be read there either.
  ...['PWD=/x; cd ~+; rsync -a --delete s/ fix-y/', 'PWD=/x; : > ~+/.git/packed-refs'].map((c) => [c, own, 'odd']),
  // Review round 5 (P3): a PWD name built at run time (${x}WD=) is not seen, so with a variable in the text a ~+, ~0 or
  // ~+0 path and a $PWD read cannot be read either (rsync --delete and tar --remove-files are no removal step). P4: a
  // PWD name from a brace expansion ({P,}WD=). A plain $PWD read alone keeps its result.
  ...['x=P; export ${x}WD=../../.worktrees; rsync -a --delete src/ ~+/fix-y', 'x=P; export ${x}WD=../../.worktrees; tar --remove-files -cf a.tar ~+/fix-y',
    'x=P; export ${x}WD=../../.worktrees; rsync -a --delete src/ "$PWD/fix-y"', 'x=P; export ${x}WD=/x; cd ~+; rsync -a --delete s/ fix-y/',
    'export {P,}WD=../../.worktrees; rm -rf ~+/fix-y', 'export {P,}WD=/x; git branch -D y', 'rsync -a --delete "$SRC/" ~+/build'].map((c) => [c, own, 'odd']),
  ...['rsync -a --delete src/ ~+/build', 'rsync -a --delete src/ "$PWD/build"', 'echo hi > "$PWD/notes.txt"'].map((c) => [c, own, 'none']),
  // Accepted false deny (fail closed, as PWD=/x; echo hi > ~+/notes.txt): a write to ~+ in a text with a variable.
  ['echo "$X" > ~+/notes.txt', own, 'odd'],
  // pwsh: $PWD and $env:PWD were odd already (a variable as the program); Set-Item Env:PWD (any case) is the new rule.
  ['$PWD = "/x"; git branch -D y', own, 'odd', true], ['$env:PWD = "/x"; git worktree remove y', own, 'odd', true],
  ['Set-Item Env:PWD /x; git branch -D y', own, 'odd', true], ['Set-Item Env:pwd /x; git worktree remove y', own, 'odd', true],
  ['pwd; git branch -D y', own, 'branch', true],
  ['PWD=/x npm test', own, 'none'], ['export PWD=/x; ls', own, 'none'], ['OLDPWD=/x git worktree remove y', own, 'worktree'], ['OLDPWD=/x git branch -D y', own, 'branch']];
await check('removalKinds: review 17 (a variable, a pipe or a folder change makes a removal step odd)', async () => {
  const wrong = [];
  for (const [c, cwd, want, pwsh = false] of R17) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)} (${cwd})${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  assert.equal(wrong.length, 0, `${wrong.length} wrong rows: ${wrong.join(' | ')}`);
});
// 2026-12-17 (fix/removal-guard-powershell-variables): a pwsh statement that starts with the pipeline item ($_, $PSItem,
// ${_}; its properties, an index, or a method without arguments that only reads: $_.Trim()) and is no assignment and no
// call (& $_) prints or compares a value and runs no program: in the pwsh tool, in pwsh -c '…' and in the command of ssh
// (read as sh and as pwsh). In bash and zsh a "{" after a program word is an argument (Where-Object { … }), not a group.
// A removal step in the command of ssh cannot be read (its paths are on the other computer): odd. [command, result, pwsh]
const PS_NONE = [
  "ssh promes-219 powershell -NoProfile -Command \"Get-Service | Where-Object { \\$_.Name -like 'Promes*' }\"",
  "ssh promes-219 'netstat -ano | find \"3000\"; Get-Process | Where-Object { $_.Id -eq 4 }'", "ssh promes-219 'Get-ChildItem C:/Promes/find | % { $_.Name }'",
  "ssh promes-219 'cd C:\\Promes; git branch --show-current; Get-ChildItem | ForEach-Object { $_.Name }'", "ssh promes-219 'git -C C:\\Promes log -1 --merges; Get-ChildItem | % { $_ }'",
  "ssh promes-219 'where.exe find; Get-Process | Where-Object { $_.Id -gt 4 }'", "ssh promes-219 'Get-Process | Where-Object { $_.Name -like \"node*\" }; Get-Help Remove-Item'",
  "ssh promes-219 'git branch | Where-Object { $_ -match \"fix\" }'", "ssh -p 22 promes-219 -T 'git worktree list | ForEach-Object { $_.Trim() }'",
  // An escaped $ in "…" is the pwsh variable; ssh without a command and without a removal word.
  "ssh promes-219 \"git branch | Where-Object { \\$_ -match 'fix' }\"", "pwsh -c 'git branch | ForEach-Object { $_.Trim() }'", 'ssh -T git@github.com', 'ssh -V',
  // ssh without a command runs its standard input only when it has one (a pipe or a redirect).
  'ssh -T git@github.com && git push origin main',
  // Review round 1 (F13): an input redirect with a remote command, and a variable in an option or the host (not in the
  // command of ssh).
  "ssh promes-219 'git branch --show-current' < /dev/null", "ssh -i \"$HOME/.ssh/k\" promes-219 'git branch --show-current'", "ssh \"$HOST\" 'git branch --show-current'"];
const PS_PWSH_NONE = ['Get-ChildItem C:\\Users | ForEach-Object { $_.FullName }', "Get-ChildItem | Where-Object { $PSItem.Name -like '*merge*' }", 'git branch | ForEach-Object { $_.Trim() }',
  'git branch | ? { $_ -match "fix" }', 'git worktree list | % { $_.ToString().Trim() }', 'Get-ChildItem | % { ${_}.Name }', 'git branch | % { "$_" }',
  "ssh promes-219 'Get-Service | Where-Object { $_.Status -eq \"Running\" } | Select-Object Name'"];
// A removal in the command of ssh: the paths are on the other computer (also after ssh options, "--", cmd /c and a
// second ssh, and in -o RemoteCommand). ssh without a command runs its standard input (a pipe, a redirect). A variable
// that this shell expands in the command of ssh makes it unknown.
const REMOTE_ODD = ["ssh promes-219 'Remove-Item C:\\Promes\\x -Recurse'", "ssh h 'rm -rf /srv/x'", "ssh h 'rmdir /s /q C:\\x'", "ssh h 'del C:\\x\\a.txt'", "ssh h 'mv /srv/a /srv/b'",
  "ssh h 'Move-Item C:\\a C:\\b'", 'ssh h rm -rf /srv/x', "ssh h 'tar --remove-files -cf a.tar /srv/x'", "ssh h 'rsync -a --delete a/ b/'", "ssh h 'find /srv -name x -delete'",
  "ssh -p 22 -i k h -t 'rm -rf /srv/x'", "ssh h -t -- 'rm -rf /srv/x'", "ssh h -t '$RM -rf x'", "ssh h 'cmd /c rd /s /q C:\\x'", "ssh a ssh b 'rm -rf /srv/x'",
  "ssh -o RemoteCommand='rm -rf /srv/x' h", "echo 'git branch -D x' | ssh promes-219", "ssh h <<< 'rm -rf /srv/x'", "ssh h <<'EOF'\nrm -rf /srv/x\nEOF",
  "ssh promes-219 \"git branch | Where-Object { $_ -match 'fix' }\"", "echo x; ssh h \"git branch | % { $_ }\""];
const PS_ROWS = [...PS_NONE.map((c) => [c, 'none']), ...PS_PWSH_NONE.map((c) => [c, 'none', true]), ...REMOTE_ODD.map((c) => [c, 'odd']),
  ["ssh promes-219 'Remove-Item C:\\Promes\\x -Recurse'", 'odd', true],
  // An -o ProxyCommand runs on this computer.
  ["ssh -o ProxyCommand='rm -rf ../../.worktrees/fix-y' h", 'worktree'], ["ssh -oProxyCommand='git branch -D x' h", 'branch'],
  // These stay: a group after a keyword, a redirect or ";" (also zsh repeat and always), "{" as data, a git removal in the
  // command of ssh, a variable that runs (& $x, iex, a pipe into a method), a method that can change a file.
  ['time { rm -rf ../../.worktrees/fix-y; }', 'worktree'], ['function f { rm -rf ../../.worktrees/fix-y; }; f', 'worktree'], ['for d in a; { rm -rf ../../.worktrees/fix-y; }', 'worktree'],
  ...['2>/dev/null { $RM -rf x; }', 'function f { $RM -rf x; }; f', 'time { $RM -rf x; }', 'if [[ -d x ]] { $RM -rf x }', "zsh -c 'repeat 1 { $RM -rf x }'",
    "zsh -c '{ true } always { $RM -rf x }'"].map((c) => [c, 'odd']),
  ['ForEach-Object "{" git branch -D fix/x', 'branch'], ['ForEach-Object "{" Remove-Item "$_.FullName"', 'odd'],
  ["ssh promes-219 'git branch | ForEach-Object { git branch -D $_.Trim() }'", 'branch'], ["ssh promes-219 'Get-ChildItem C:\\x | ForEach-Object { Remove-Item $_.FullName }'", 'odd'],
  // bash expands "$_" (its last argument) before pwsh reads the text: the text is not known.
  ["echo 'git branch -D x'; pwsh -c \"$_\"", 'odd'], ['pwsh -c "git branch | % { $_ }"', 'odd'],
  // Known limits (false denies, fail closed): the sh reading of the command of ssh takes the pwsh alias ? for a glob
  // program and a second statement of a script block for a command.
  ["ssh h 'git branch | ? { $_ -match \"fix\" }'", 'odd'], ["ssh h 'git branch | % { $n = $_.Trim(); $n }'", 'odd'],
  ...['$sb=[scriptblock]::Create($c); icm $sb # branch', '$sb = [scriptblock]::Create($c); icm $sb # branch', '$s.Invoke() # branch', '$c = gc cmds.txt; $c | iex # branch',
    'Get-ChildItem .git/refs/heads | ForEach-Object { $_.Delete() }', 'git branch | % { & $_ }', 'git branch | % { iex $_ }', 'git branch | % { $_ | iex }', 'git branch | % { $_.Invoke() }',
    "Get-ChildItem .worktrees | % { $_.MoveTo('x') }", '$x = [IO.Directory]::Delete(".worktrees/x", $true)', '$x -eq $y.Delete() # worktree',
    'Set-Variable -Name sb -Value ([scriptblock]::Create($c)); icm $sb # branch', '$ExecutionContext.InvokeCommand | % InvokeScript $x # branch',
    // Known limit (fail closed): another variable at a statement start, also a method with arguments ($_.Split(' ')).
    '$env:X # branch', '${env:X} # branch', '$args # branch', '$x.Name # branch', '$b = git branch --show-current; $b', "git branch | % { $_.Split(' ')[0] }",
    'gc x | % { $_ = $ExecutionContext.InvokeCommand.NewScriptBlock($_); icm $_ } # branch',
    // iex without a text runs its pipeline input; -Command is its parameter name, not the text.
    'gc cmds.txt | iex # branch', 'iex -Command $c # branch', 'Invoke-Expression -Command:$c # branch', 'pwsh -c "git branch | % { $_ }"', 'git branch | % { iex -C $_ }',
    // pwsh expands $_ in "…" before ssh sends the text.
    "ssh promes-219 \"git branch | Where-Object { $_ -match 'fix' }\""].map((c) => [c, 'odd', true])];
// iex -Command:"…" reads the text after the parameter name.
PS_ROWS.push(["iex -Command:'git branch -D x'", 'branch', true], ["Invoke-Expression -Co 'git worktree remove y'", 'worktree', true]);
// Review round 1 (2026-12-17), one row or more per finding: F1 a zsh short loop with a [[ … ]] test after ||, F2 a later
// operand that calls a method, F3 a called variable with -f (the format operator only after a value), F4 a substitution
// in a text that pwsh runs again, F5 a local ssh text in the pwsh tool, F6 "--" before the host, F7 an input redirect
// before ssh, F8 iex with a common parameter or after ".", F9 a remote shell that reads its standard input, F10 ssh -P,
// F11 autossh, mosh, scp, sftp and xargs ssh.
PS_ROWS.push(
  ...["zsh -c 'while false || [[ 1 == 1 ]] { $RM -rf x; break }'", "zsh -c 'if false || [[ 1 == 1 ]] { \"$G\" branch -D fix/x }'",
    "zsh -c 'R=rm; while false || [[ -d ../../.worktrees/fix-y ]] { $R -rf ../../.worktrees/fix-y }'", "zsh -c 'while false || [[ 1 == 1 ]] { $(echo rm) -rf ../../.worktrees/fix-y; break }'",
    "pwsh -c '& $RM -f -r .git'", "pwsh -c '$a = gc x.txt; & $a -f -r .git'", "pwsh -c 'foreach ($a in gc x.txt) { & $a -f -r .git }'",
    'pwsh -c "\\$_ -eq $(cat cmds.txt)" # branch', 'pwsh -c "\\$_ -eq `cat cmds.txt`" # branch', 'pwsh -c "Get-Date $(cat cmds.txt)" # branch',
    '< cmds.txt ssh h # branch', '0<cmds.txt ssh promes-219 # branch', "echo 'git branch -D x' | ssh promes-219 powershell -Command -", "echo 'git branch -D x' | pwsh -Command -",
    "echo 'rd /s /q C:\\x' | ssh h cmd", "ssh -P tag h '$RM -rf x'", "autossh -M 0 h 'rm -rf /srv/x'", 'mosh h -- rm -rf /srv/x', 'cat cmds.txt | xargs -I{} ssh h {} # branch'].map((c) => [c, 'odd']),
  ...['Get-ChildItem .git/refs/heads | % { $_ -and $_.Delete() }', 'Get-Item ../../.worktrees/fix-y/.git | % { $_.Name -or $_.Delete() }',
    "gci | % { $_ -and [IO.Directory]::Delete('.worktrees/x', $true) }", '$PSItem.Name -and $PSItem.Delete() # worktree', "${_}.Name -or ${_}.MoveTo('x') # worktree",
    '& $RM -f -r .git', "$RM = 'rm'; & $RM -f -r .git", 'iex "`$_ -eq $(gc cmds.txt)" # branch',
    'gc cmds.txt | iex -Verbose # branch', 'gc cmds.txt | Invoke-Expression -ErrorAction Stop # branch', 'iex -ErrorAction Stop $c # branch', 'gc cmds.txt | . iex # branch'].map((c) => [c, 'odd', true]),
  ["zsh -c 'while false || [[ 1 == 1 ]] { rm -rf ../../.worktrees/fix-y; break }'", 'worktree'], ["ssh -o ProxyCommand='cmd /c rd /s /q ..\\..\\.worktrees\\fix-y' h", 'worktree', true],
  ["ssh -- h -l 'x; git branch -D fix/x'", 'branch'], ["ssh -- h -o 'x; git worktree remove ../../.worktrees/fix-y'", 'worktree'],
  ["scp -o 'ProxyCommand=git branch -D x' a h:", 'branch'], ["sftp -o 'ProxyCommand=git branch -D x' h", 'branch'], ["mosh --ssh='git branch -D x' h", 'branch']);
await check('removalKinds: pwsh variable reads and the command of ssh (2026-12-17)', async () => {
  const wrong = [];
  for (const [c, want, pwsh = false] of PS_ROWS) { const got = kindsOf(c, own, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)}${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  assert.equal(wrong.length, 0, `${wrong.length} wrong rows: ${wrong.join(' | ')}`);
});

// Issue #12: in pwsh, `$env:NAME='value'` (also `${env:NAME}=`, `+=`, blanks around =) is an assignment, not a program
// word that cannot be read; a Windows path with `\U` or `\x` in a quoted string is no escape sequence hint. Genuine
// removals and ambiguous removals keep their result.
await check('removalKinds: issue 12 — pwsh $env: assignments and Windows paths', async () => {
  const assignment = "$env:PYTHONIOENCODING='utf-8'; ";
  const matrix = [];
  for (const prefix of ['', assignment]) for (const value of ['hello', String.raw`C:\Users\Demo`]) matrix.push(`${prefix}Write-Output '${value}'`);
  for (const c of matrix) {
    const r = host.removalKinds(c, true, own);
    assert.deepEqual([r.branch, r.worktree, r.odd], [false, false, false], c);
    assert.deepEqual(r.reasons, [], c);
  }
  const rows = [
    ["Write-Output C:\\Users\\Demo", own, 'none', true], ["Get-ChildItem C:\\xampp\\Demo", own, 'none', true],
    ["${env:PYTHONIOENCODING}='utf-8'; Write-Output 'hello'", own, 'none', true],
    ["$env:PYTHONIOENCODING = 'utf-8'; Write-Output 'hello'", own, 'none', true],
    ["$env:PYTHONIOENCODING += 'x'; Write-Output 'hello'", own, 'none', true],
    ["$env:X='y'; git branch -D y", own, 'branch', true], ["$env:X = git branch -D y", own, 'branch', true],
    ["$env:X='y'; git worktree remove y", own, 'worktree', true], ["$env:X='git branch -D y'", own, 'none', true],
    // Other variables at a statement start, other uses of $env:X and commands with a removal step stay fail closed.
    ["$env:X='y'; $x = git branch -D y", own, 'odd', true], ["$env:X='y'; git $SUB -d y", own, 'odd', true],
    ["$env:X='y'; Remove-Item -Recurse build", own, 'odd', true], ["$env:X; Remove-Item -Recurse build", own, 'odd', true],
    ["$env:X # branch", own, 'odd', true], ["${env:X} # branch", own, 'odd', true], ["$PWD = '/x'; git branch -D y", own, 'odd', true],
    ["$env:PYTHONIOENCODING=Write-Output 'hello'", own, 'odd', true],
    ["$env:X='y'; Remove-Item -Recurse ../../.worktrees/fix-y", own, 'odd', true],
    // In sh, `$env:X=…` is not an assignment: the program word still cannot be read.
    ["$env:X='y'; git branch -D y", own, 'odd', false]];
  const wrong = [];
  for (const [c, cwd, want, pwsh] of rows) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)}${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  assert.equal(wrong.length, 0, `${wrong.length} wrong rows: ${wrong.join(' | ')}`);
  // The reasons name the rule, not the variable or value.
  for (const [c, want] of [["$env:X='y'; Remove-Item -Recurse \"$TOP_SECRET\"", /variable or substitution/],
    ['git $TOP_SECRET_SUB -d x', /unreadable git subcommand/],
    ["echo 'rm -rf x' | bash", /shell reads its standard input/],
    ['pwsh -EncodedCommand ZgBvAHIAZgByAGEAagBl', /encoded command/],
    ['ls | rm -rf build', /pipe in a command with a removal step/]]) {
    const r = host.removalKinds(c, c.startsWith('$env:'), own);
    assert.equal(r.odd, true, c);
    assert.ok(r.reasons.some((s) => want.test(s)), `${c}: ${JSON.stringify(r.reasons)}`);
    assert.equal(JSON.stringify(r.reasons).includes('TOP_SECRET') || JSON.stringify(r.reasons).includes('EncodedCommand ZgB'), false, `no value: ${c}`);
  }
});

// A carriage return (2026-12-17): the text as the shell reads it. bash reads \r, \v, \f and NBSP as word characters (blank
// = space or tab), so `ls\r#` is one word and its `#` starts no comment; pwsh reads \r as a newline (it ends a # comment)
// and NBSP as white space; a backtick before \r\n goes on with the line. env -S splits its value on space, \t, \n, \v, \f
// and \r (coreutils build_argv).
const CR = [['ls\r# ; git branch -D fix/x', own, 'branch'], ['ls \r#; git worktree remove fix-x', own, 'worktree'], ['echo {\r# ; git branch -D x', own, 'branch'],
  ['ls # x\rgit branch -D fix/x', own, 'branch', true], ['git\u00a0branch -D x', own, 'branch', true], ['git branch\u2028-D x', own, 'branch', true],
  ['git branch `\r\n-D x', own, 'branch', true], ['git status `\r\ngit branch -D x', own, 'none', true], ['git status\r\ngit branch -D x\r\n', own, 'branch', true],
  ["env -S 'git\vbranch\v-D\vx'", own, 'branch'], ["env -S 'git\fbranch\f-D\fx'", own, 'branch'], ["env -S 'git\rbranch\r-D\rx'", own, 'branch'],
  ["env -S 'git\nbranch\n-D\nx'", own, 'branch'],
  // Review (P1): a path or an option is read as written, white space too. rm, mv and find get "' >'", "' --help'",
  // "' -t'" and "' -name'" as operands (checked with bash 5.3 and BSD rm, mv and find), and ' /../../fix-x' is a path
  // below a folder named ' '. bash makes `>\r` a redirect to a file named "\r" and still runs rm -rf a <own>.
  ...[`rm -rf a ' >' ${own}`, `rm -rf a ' 2>' ${own}`, `rm -rf a '\t>' ${own}`, `rm -rf a "\u00a0>" ${own}`, `rm -rf a '\r>' ${own}`, `rm -rf a '\ufeff>' ${own}`,
    `rm -rf ' --help' ${own}`, `mv ' -t' ${own} /tmp/x`, `mkdir ' ' && rm -rf ' /../../${basename(own)}'`, `find ' -name' x ${own} -delete`,
    `rm -rf a >\r ${own}`, `rm -rf a 2>\r ${own}`].map((c) => [c, own, 'worktree']),
  [`rm -rf a ' >' ${own}`, own, 'worktree', true],
  ['git branch -D fix/x\r\n', own, 'branch'], ['git branch\r\n-D x', own, 'none'], ['git branch -D\r x', own, 'branch'], ['git push\r origin :x', own, 'branch'],
  // CRLF lines of normal commands pass: bash gives the last word of each line a \r ("status\r"); git runs no other
  // subcommand for it unless help.autocorrect is on, and then the closest one (status), so the word counts without the \r.
  ...['ls -la\tsrc\r\necho ok\r\n', 'git status\r\n', 'git branch\r\n', 'git worktree list\r\n', 'git log --oneline -3\r\ngit status\r\n', 'cd src\r\nls\r\n',
    'rm -rf build\r\n', 'npm test\r\n'].map((c) => [c, own, 'none']),
  ['git status\r\n', own, 'none', true], ['ls\u00a0-la', own, 'none', true],
  // Merge review (P2, main 4e2d32e8): pwsh trims each switch word (CommandLineParameterParser GetSwitchKey), so
  // "-Command\r -" reads the standard input and "-Command\r '…'" runs its text; a value is not trimmed ("-Command -\r" is
  // no standard input). bash refuses "-c\r" (invalid option), so the sh rows stay as they are.
  ...["echo 'git branch -D x' | pwsh -Command\r -", "echo 'git branch -D x' | pwsh -c\r -", "echo 'git branch -D x' | ssh promes-219 pwsh -Command\r -",
    "echo 'git branch -D x' | powershell -File\r -", 'pwsh -ec\r ZwBpAHQAIABiAHIAYQBuAGMAaAA='].map((c) => [c, own, 'odd']),
  ["pwsh -Command\r 'git branch -D x'", own, 'branch'], ["pwsh -c\r 'git worktree remove fix-x'", own, 'worktree'],
  // In the pwsh tool the outer pwsh reads \r as a newline: "pwsh -Command" gets no text, and the next line is a string.
  ["pwsh -Command\r 'git branch -D x'", own, 'none', true]];
await check('removalKinds: a carriage return and pwsh white space (2026-12-17)', async () => {
  const wrong = [];
  for (const [c, cwd, want, pwsh = false] of CR) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)}${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  assert.equal(wrong.length, 0, `${wrong.length} wrong rows: ${wrong.join(' | ')}`);
});

await check('removalKinds: every command kind is found, normal commands pass', async () => {
  assert.equal(typeof host.removalKinds, 'function', 'index.js exports removalKinds');
  // Every list row is checked: a red run names each wrong row.
  const wrong = [];
  const rows = (list, want, cwd = own, pwsh = false) => { for (const c of list) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)}${cwd === own ? '' : ' (repo root)'}${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); } };
  rows(BRANCH, 'branch'); rows(WORKTREE, 'worktree'); rows(ODD, 'odd'); rows(UNREAD_SUB, 'odd'); rows(UNREAD_SUB, 'odd', repo);
  rows(NORMAL, 'none'); rows(LIMITS, 'none'); rows(PWSH_WORKTREE, 'worktree', own, true); rows(PWSH_NORMAL, 'none', own, true);
  rows(PWSH_OVER_DENY, 'odd', own, true); rows(FIND_GIT, 'branch+worktree'); rows(BOTH, 'branch+worktree');
  for (const [c, cwd, want, pwsh = false] of R14) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)} (round 14, ${cwd})${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  for (const [c, cwd, want, pwsh = false] of R15) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c)} (round 15, ${cwd})${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  for (const [c, cwd, want, pwsh = false] of R16) { const got = kindsOf(c, cwd, pwsh); if (got !== want) wrong.push(`${JSON.stringify(c.slice(0, 120))} (round 16, ${cwd})${pwsh ? ' (pwsh)' : ''}: ${got}, want ${want}`); }
  assert.equal(wrong.length, 0, `${wrong.length} wrong rows: ${wrong.join(' | ')}`);
  assert.equal(kindsOf('git $SUB -d x', own, true), 'odd', 'pwsh: unread git subcommand');
  assert.equal(kindsOf('git @a', own, true), 'odd', 'pwsh: a splat as the git subcommand');
  assert.equal(kindsOf('git branch -d x && git worktree remove y'), 'branch+worktree', 'both kinds');
  assert.equal(kindsOf('Remove-Item -Recurse .worktrees/x', own, true), 'worktree', 'pwsh Remove-Item');
  assert.equal(kindsOf('rm -rf build', repo), 'none', 'a folder in the repository root');
  assert.equal(kindsOf('rm -rf .worktrees', repo), 'worktree', 'the .worktrees folder from the repository root');
  assert.equal(kindsOf('rm -rf "$TMP/x"', join(homedir(), 'no-such-project')), 'odd', 'the simple rule: an unread path outside a worktree too');
  // Review-guard round 1: from the repository root, a folder above it removes its .git (branches) and its worktrees.
  // (The test folder has a dot name in the home folder, so "cd .. && rm -rf .c*" matches it and "*" does not.)
  for (const c of ['rm -rf ..', `rm -rf ${dirname(full)}`, 'rm -rf ~', 'rm -rf .git', 'rm -rf .g*', 'rm -rf ../.c*', 'rm -rf ../.[c]*', 'mv .git /var/x'])
    assert.equal(kindsOf(c, full), 'branch+worktree', `from the repository root: ${c}`);
  // Review 17: with a cd, the removal step is odd.
  for (const c of ['cd .. && rm -rf .c*', 'cd .. && rm -rf .[c]*']) assert.equal(kindsOf(c, full), 'odd', `review 17, a cd: ${c}`);
  // Review 14: the home folder (`repo`'s parent) holds `full` one level down, a folder with a .git folder: both kinds.
  for (const c of ['rm -rf ..', `rm -rf ${dirname(repo)}`]) assert.equal(kindsOf(c, repo), 'branch+worktree', `the folder above, with a repository below it: ${c}`);
  assert.equal(kindsOf(`rm -rf ${repo}`, full), 'worktree', 'a folder with .worktrees and no .git');
  assert.equal(kindsOf('rm -rf .git', own), 'branch+worktree', 'the .git file of the chat worktree');
  assert.equal(kindsOf('rm -rf .w*', full), 'worktree', '.w* is no .git');
  for (const c of ['rm -rf build', 'rm -f .github/x.yml', 'rm -rf .gitignore', 'find src -name "*.log" -delete', 'rm -rf src/*'])
    assert.equal(kindsOf(c, full), 'none', `normal from the repository root: ${c}`);
  // Accepted over-deny: find from the repository root can reach .git (a branch can be named x.log); in a worktree chat
  // "." is its own folder (the NORMAL row passes there).
  assert.equal(kindsOf('find . -name "*.log" -delete', full), 'branch+worktree', 'find . from the repository root');
  assert.equal(kindsOf('rm -rf *', full), 'none', 'a glob without dotglob matches no .git');
  assert.equal(kindsOf('shopt -s dotglob; rm -rf *', full), 'branch+worktree', 'dotglob: * matches .git and .worktrees');
  assert.equal(kindsOf('shopt -s dot"glob"; rm -rf *', full), 'branch+worktree', 'round 11: a quoted dotglob name');
  // Review-guard round 2.
  for (const c of ['cd "$REPO" && rm -rf .git', 'cd "$REPO" && mv .git /var/x', 'rm -rf {build,x/../.git}']) assert.notEqual(kindsOf(c, full), 'none', `round 2: ${c}`);
  assert.equal(kindsOf('git rm -r --cached .', full), 'none', 'git rm is no rm');
  assert.equal(kindsOf('Remove-Item -Recurse dist/*', own, true), 'none', 'pwsh: dist/* has no .git');
  for (const c of ["Start-Process git -ArgumentList 'branch','-D','fix/x'", 'Start-Process git -ArgumentList "branch -D fix/x"'])
    assert.equal(kindsOf(c, own, true), 'odd', `pwsh argument array: ${c}`);
  // Review-guard round 12: a .git part after a variable is .git ("$REPO"/.git), also outside a worktree; other names pass.
  const plain = join(homedir(), 'no-such-project');
  for (const c of ['rm -rf "$REPO"/.git', 'rm -rf "$REPO/.git"', 'rm -rf ${REPO}/.git', 'rm -f "$R"/.git/packed-refs', 'mv "$REPO"/.git /var/x', 'rm -rf "$(pwd)"/.git'])
    assert.notEqual(kindsOf(c, plain), 'none', `round 12: ${c}`);
  // The simple rule (2026-12-07): a removal target with a variable is ambiguous, also outside a worktree.
  for (const c of ['rm -f "$REPO"/.git/index.lock', 'rm -rf "$REPO"/.github', 'rm -rf "$OUT"/build']) assert.equal(kindsOf(c, plain), 'odd', `the simple rule: ${c}`);
  // HOME in the text other than as $HOME moves ~ and $HOME (HOME=x; read HOME; ${HOME:=x}).
  for (const c of ['HOME=../../.worktrees; rm -rf $HOME/fix-y', 'read HOME; rm -rf "$HOME"/fix-y', 'rm -rf ${HOME:=../../.worktrees}/fix-y'])
    assert.equal(kindsOf(c), 'odd', `round 12 HOME: ${c}`);
  // Review 17: $HOME is a variable, so a removal step with it is odd (the round 12 and 13 rows read it as ~: worktree,
  // none or both kinds). ~ is the safe form (rm -rf ~/Library/Caches/foo: none).
  const relRepo = relative(homedir(), repo);
  for (const [c, cwd] of [[`rm -rf $HOME/${relative(homedir(), own)}`, own], ['rm -rf "$HOME"/Library/Caches/foo', own], ['rm -rf "${HOME}/Library/Caches/foo"', own],
    [`echo '$HOME'; rm -rf $HOME/Library/Caches/foo`, own], ["rm -rf '$HOME'/Library/Caches/foo", own], ['rm -rf \\$HOME/Library/Caches/foo', own],
    ['rm -rf $HOMEDIR/Library/Caches/foo', own], [`# clean up, it's done\nrm -rf $HOME/${relRepo}`, plain], [`cat <<EOF\nit's done\nEOF\nrm -rf $HOME/${relRepo}`, plain],
    [`bash -c 'rm -rf $HOME/${relRepo}'`, plain], [`eval 'rm -rf $HOME/${relRepo}'`, plain], [`echo '$HOMEDIR'; rm -rf $HOME/${relRepo}`, plain],
    [`rm -rf "\${HOME}/${relRepo}"`, plain], ["bash -c 'rm -rf $HOME'", full], [`# it's old\nrm -rf $HOME/${relative(homedir(), full)}`, join(full, 'src')]])
    assert.equal(kindsOf(c, cwd), 'odd', `review 17 $HOME: ${c}`);
  for (const c of ['rm -rf ~/Library/Caches/foo', `echo '$HOME'`, 'echo "$HOME"']) assert.equal(kindsOf(c), 'none', `review 17, the safe form: ${c}`);
  assert.equal(kindsOf(`rm -rf ~/${relRepo}`, plain), 'worktree', 'review 17: ~ is the home folder');
  // A $HOME that the shell does not expand is a folder name with "$": the simple rule cannot read it (odd, a known false
  // deny); $HOMEDIR is a variable. In a quoted here-document it is data.
  for (const c of [`rm -rf '$HOME'/${relRepo}`, `rm -rf \\$HOME/${relRepo}`, `rm -rf $HOMEDIR/${relRepo}`, `rm -rf "$HOME"/x; rm -rf '$HOME'/y`])
    assert.equal(kindsOf(c, plain), 'odd', `round 13 $HOME not expanded: ${c}`);
  assert.equal(kindsOf(`cat <<'EOF'\nrm -rf $HOME/${relRepo}\nEOF`, plain), 'none', 'a quoted here-document is data');
  // find puts the found path in place of {}: the simple rule makes find -exec or -ok with a removal program odd (also
  // from the repository root).
  for (const c of [`find . -maxdepth 0 -exec rm -rf {}/../${basename(repo)} \\;`, `find . -maxdepth 0 -execdir rm -rf {}/../${basename(repo)} \\;`,
    `find . -maxdepth 0 -ok rm -rf {}/../${basename(repo)} \\;`]) assert.equal(kindsOf(c, repo), 'odd', `round 13 {}/.. from the repository root: ${c}`);
});

await check('removalKinds stays fast at 100 000 characters (relative budget)', async () => {
  // Budget 50 calibration units (test/perf.mjs), median of 3: an absolute limit kept flaking on a shared CI runner
  // (236 ms) and a loaded machine (over 300 ms) at the former 200 ms limit, while a quadratic blowup is measured
  // in seconds on any machine; the relative budget keeps the guard against blowups only.
  // commandName/rereads now scan only a bounded tail/head of long words (the 'a(x)…' unit went 320→150 ms).
  // Review-guard round 1 (P3): many cd places, then rm with many paths (each path from each place).
  const cdThenRm = `${'cd /x; '.repeat(10)}rm -rf ${'a1 '.repeat(33000)}`;
  let slow = ['', 0, 0]; // the slowest row (median calibration units, median CPU ms), printed for the report
  for (const unit of ['git branch -d x; ', 'rm -rf .worktrees/x ', "'", 'a ', '$(', 'cd a; ', 'git push origin :x && ', 'bash -c "', '<<E\n', cdThenRm,
    'cd a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p; ', 'rm -rf a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z; ', 'rm .git/refs/x ', 'alias ',
    // Review-guard round 2: braces, redirects, writers and texts in one word.
    'rm -rf {a,b}{c,d}{e,f}{g,h}{i,j}{k,l}{m,n} ', 'echo x > a/b; ', 'cp a b c d e ', 'env -S "rm -rf x" ', 'git -c core.editor="a b" ', 'cmd /c "rd x" ', '> ',
    // Review-guard round 4: many brace paths after many cd places.
    `${'cd /x; '.repeat(10)}${'rm -rf {a,b}{c,d}{e,f}{g,h}{i,j}{k,l}; '.repeat(2600)}`,
    // Review-guard round 7: one word of many "{", "*(" or "/branches/" (a pattern that scans to the end at each start).
    '{', '*(', 'git -c core.editor={', '/branches/', 'gh api -X POST /branches/',
    // Review-guard round 8: a zsh qualifier start with many D and no ")".
    `*(${'D'.repeat(99998)}`,
    // Review-guard round 9: many removal words after a program (runner scanned all earlier names for each), many "["
    // before braces in a path part (a regex scan to the end from each "[").
    'x rm ', 'echo -a rm ', `rm -rf /${'['.repeat(4000)}{a,b}{a,b}{a,b}{a,b}{a,b}{a,b} `,
    // Review-guard round 12: many substitutions, brace and sequence words, find -exec paths, trap texts, $HOME paths.
    '$(x) ', 'git branch -{D,d} x; ', 'x{1..64} ', '{a..z}', 'git push origin {:x,}{a,b}{c,d}{e,f} ', 'find . -exec rm -rf ../x {} \\; ',
    `find ${'a '.repeat(60)}-exec rm -rf {} {} {} + `, 'trap "git branch -D x" EXIT; ', 'rm -rf $HOME/x ',
    // Review-guard round 13: {}/.. forms, $HOME after a comment line.
    'find . -maxdepth 0 -exec rm -rf {}/../x \\; ', "# it's\nrm -rf $HOME/x\n",
    // Review-guard round 14: $'…' words, $PWD and ~+ paths, -execdir texts, a pipe into a shell.
    "$'rm' -rf x ", 'rm -rf "$PWD"/x ~+/y ', "find . -execdir sh -c 'rm -rf ../x' \\; ", "echo 'rm x' | sh; ", 'rm -rf "$(git rev-parse --show-toplevel)/x" ',
    // Review-guard round 16: glob groups, pwsh values in "(", variables as programs, cd places after an unread one.
    'rm -rf ~/@(a) ', 'Remove-Item @("x") ', '$C "$D" -c ', 'cd "$X"; cd ~; rm -rf y; ',
    // Review-guard round 17 (F4, F5): many fd words before rm, fd -x options, long words before a glob group.
    'fd ', 'fd -x rm ', 'fd --exec=a ', `echo ${'a'.repeat(10000)}(x)`, `echo ${'a'.repeat(30000)}(x)`, `echo ${'a'.repeat(70000)}(x)`, 'a(x)', '| rm -rf x ']) {
    const text = unit.repeat(Math.ceil(100000 / unit.length)).slice(0, 100000);
    const { units, ms } = assertFast(`${JSON.stringify(unit)} stays fast`, 50, () => host.removalKinds(text, false, own), 3);
    if (units > slow[1]) slow = [`${JSON.stringify(unit.slice(0, 40))} × 100 000 characters`, units, ms];
  }
  // 2026-12-17: commands of ssh, "{" after a program word, pwsh variable reads, method calls and the call operator.
  for (const [unit, pwsh] of [["ssh h 'gci | % { $_.Name }'; ", false], ['x { ', false], ['ssh h ', false], ['ssh -o ', false], ['% { $_.Name.Trim() } ', true], ['& $_; ', true],
    ['$_.Split(" ")[0] -eq 1; ', true], ['$x.a().b() ', true]]) {
    const text = unit.repeat(Math.ceil(100000 / unit.length)).slice(0, 100000);
    const { units, ms } = assertFast(`${JSON.stringify(unit)}${pwsh ? ' (pwsh)' : ''} stays fast`, 50, () => host.removalKinds(text, pwsh, own), 3);
    if (units > slow[1]) slow = [`${JSON.stringify(unit.slice(0, 40))} × 100 000 characters${pwsh ? ' (pwsh)' : ''}`, units, ms];
  }
  // Review-guard round 8: a short path with many "*" against a folder name (a regex of many [^/]* is exponential).
  // Round 9: many find -exec words (each -exec read the names of all words again) and long wrapper chains.
  for (const c of [`rm -rf ~/${'*'.repeat(30)}x`, `rm -rf /${'*'.repeat(25)}x/${'?*'.repeat(10)}q`, `rm -rf ${'*a'.repeat(40)}/..`,
    `find . ${'-exec '.repeat(16000)}`, `find . ${'-exec sudo -n '.repeat(7000)}`, `${'sudo -n '.repeat(12000)}rm -rf x`, `${'env -C a '.repeat(10000)}ls`,
    // Many glob program words (each a different name), a long glob program word, many find -exec with a glob program.
    Array.from({ length: 12000 }, (_, i) => `x${i}*; `).join(''), `${'*a'.repeat(50000)}`, `find . ${'-exec r? '.repeat(12000)}`,
    `${'flock '.repeat(16000)}rm -rf x`, `${'fd '.repeat(33330)}rm x`,
    // Review-guard round 18 (G4): one long word with many glob groups (the assignment test read the whole word each time).
    `echo ${'a'.repeat(50000)}${'(x)'.repeat(16665)}`, `x=${'a'.repeat(50000)}${'(x)'.repeat(16665)}`]) {
    const { units, ms } = assertFast(`${c.slice(0, 40)}… stays fast`, 50, () => host.removalKinds(c, false, own), 3);
    if (units > slow[1]) slow = [`${JSON.stringify(c.slice(0, 30))}… (${c.length} characters)`, units, ms];
  }
  // Review-guard round 13: a long start path times many {} of one -exec (82 020 characters threw RangeError: Invalid
  // string length); past the character budget the command cannot be read.
  for (const c of [`find /${'a'.repeat(50000)} -exec rm -rf ${'{} '.repeat(16000)}+`, `find ${'/a'.repeat(1000)} ${'-exec rm -rf {} {} {} {} + '.repeat(3500)}`]) {
    const { value: got, units, ms } = assertFast(`${c.slice(0, 40)}… stays fast`, 50, () => kindsOf(c), 3);
    assert.equal(got, 'odd', `${c.slice(0, 40)}…: past the budget`);
    if (units > slow[1]) slow = [`${JSON.stringify(c.slice(0, 30))}… (${c.length} characters)`, units, ms];
  }
  // Review-guard round 15: many glob paths in a folder with 2100 entries, each with another case form of the folder name
  // (one folder on macOS, so each form reads it again: past the budget, odd), and the same path many times (the simple
  // rule: more than 200 targets are ambiguous, odd; 200 of them are read once: none, from a folder that is no worktree).
  const forms = Array.from({ length: 675 }, (_, i) => [...'abcdefghij'].map((ch, b) => ((i >> b) & 1 ? ch.toUpperCase() : ch)).join(''));
  for (const [c, want] of [[`rm -rf ${forms.map((f) => `${big}/${f}/zz*`).join(' ')}`, 'odd'], [`rm -rf ${forms.map(() => `${wide}/zz*`).join(' ')}`, 'odd'],
    [`rm -rf ${forms.slice(0, 200).map(() => `${wide}/zz*`).join(' ')}`, 'none']]) {
    const { value: got, units, ms } = assertFast(`${c.slice(0, 40)}… from ${away} stays fast`, 50, () => kindsOf(c, away), 3);
    assert.equal(got, want, `${c.slice(0, 40)}…: ${want}`);
    if (units > slow[1]) slow = [`${JSON.stringify(c.slice(0, 30))}… (${c.length} characters, from a folder that is no worktree)`, units, ms];
  }
  console.log(`removalKinds timing: slowest row ${slow[0]} ${slow[1].toFixed(1)} calibration units, ${slow[2].toFixed(1)} ms CPU (budget 50 units)`);
});

// The gate with a fake dsh: the Assistant chat "damon", a branch chat "chat-b" and their subagents.
const typedEvent = (seq, text, time = now - 60000) => ({ seq, type: 'user/message', time, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `r${seq}` } } });
const logs = new Map();
const agents = new Map();
const addAgent = (id, parent, cwd = own) => agents.set(id, { id, session: { header: { cwd, ...(parent ? { parentSession: parent, origin: 'subagent' } : {}) }, inheritedEventCount: 0, snapshotEvents: () => logs.get(id) ?? [] } });
addAgent('damon'); addAgent('damon-sub', 'damon'); addAgent('chat-b'); addAgent('chat-b-sub', 'chat-b'); addAgent('chat-c');
const listeners = [];
const ctx = { on: (name, fn) => { if (name === 'tools/pre-execute') listeners.push(fn); }, get: (name) => (name === 'agents' ? { get: (id) => agents.get(id) } : undefined),
  sessionQuery: { observeSession: async () => { throw new Error('no stored log'); } } };
let on = true;
const rootOf = (id) => { let at = id; while (agents.get(at)?.session.header.parentSession) at = agents.get(at).session.header.parentSession; return at; };
const assistant = { isOn: () => on, id: () => 'damon', rootOf };
let installed = false;
if (typeof host.installRemovalGuard === 'function') { host.installRemovalGuard(ctx, assistant, () => now); installed = true; }
const gate = async (agent, command, name = 'bash') => {
  assert.ok(installed, 'index.js exports installRemovalGuard');
  return listeners[0]({ name, arguments: JSON.stringify({ command }), agent: agents.get(agent) }, async () => ({ kind: 'allow' }));
};
const both = 'Onaylıyorum: dal ve geçici klasörü silinsin (canlı değil).';
const branchOnly = 'Onaylıyorum: dal silinsin (canlı değil).';
const worktreeOnly = 'Onaylıyorum: dal kalsın, geçici klasör silinsin (canlı değil).';
const relayOf = (text) => `Furkan's approval (exact text, typed by Furkan in the Assistant chat on 2026-11-30): "${text}"\nMerge the branch.`;
const refused = (d, what) => { assert.equal(d.kind, 'deny'); assert.match(d.reason, new RegExp(`^Composer Plus → Branch and worktree removal: .*removes? ${what}, but no approval of the user names that removal`)); };

await check('the gate: refuse without an approval, allow with one that names the kind', async () => {
  logs.set('damon', [typedEvent(1, 'Merhaba, durum ne?')]);
  for (const c of BRANCH) refused(await gate('damon', c), 'a branch');
  for (const c of WORKTREE) refused(await gate('damon', c), 'a worktree');
  for (const c of [...ODD, ...UNREAD_SUB]) { const d = await gate('damon', c); assert.equal(d.kind, 'deny', `odd: ${c}`); assert.match(d.reason, /cannot read all of this command.*a branch and a worktree/, `odd reason: ${c}`); }
  for (const c of NORMAL) assert.deepEqual(await gate('damon', c), { kind: 'allow' }, `normal: ${JSON.stringify(c)}`);
  // The round 23 case: a GitHub API call that removes a branch ref asked nothing.
  refused(await gate('damon', 'gh api -X DELETE repos/furkancak1r/dsh-composer-plus/git/refs/heads/fix/x'), 'a branch');
  logs.set('damon', [typedEvent(1, both)]);
  for (const c of [...BRANCH, ...WORKTREE, ...ODD, ...UNREAD_SUB]) assert.deepEqual(await gate('damon', c), { kind: 'allow' }, `approved: ${JSON.stringify(c)}`);
  logs.set('damon', [typedEvent(1, branchOnly)]);
  assert.deepEqual(await gate('damon', 'git branch -D fix/x'), { kind: 'allow' }, 'the branch is named');
  refused(await gate('damon', 'git worktree remove --force .worktrees/fix-x'), 'a worktree');
  // An unread git subcommand can remove both kinds: one named kind is not enough.
  for (const c of UNREAD_SUB) { const d = await gate('damon', c); assert.equal(d.kind, 'deny', `branch only: ${c}`); assert.match(d.reason, /cannot read all of this command.*can remove a worktree,/, `branch only reason: ${c}`); }
  logs.set('damon', [typedEvent(1, worktreeOnly)]);
  assert.deepEqual(await gate('damon', 'git worktree remove --force .worktrees/fix-x'), { kind: 'allow' }, 'the worktree is named');
  refused(await gate('damon', 'git push origin --delete fix/x'), 'a branch');
  for (const c of UNREAD_SUB) { const d = await gate('damon', c); assert.equal(d.kind, 'deny', `worktree only: ${c}`); assert.match(d.reason, /can remove a branch,/, `worktree only reason: ${c}`); }
  // pwsh is read too.
  logs.set('damon', [typedEvent(1, 'Merhaba')]);
  refused(await gate('damon', 'git branch -D fix/x', 'pwsh'), 'a branch');
  // Review-guard round 1 (P1): dsh runs the command in `workdir`; the gate reads the path from there.
  const inDir = (command, workdir) => listeners[0]({ name: 'bash', arguments: JSON.stringify({ command, workdir }), agent: agents.get('damon') }, async () => ({ kind: 'allow' }));
  for (const [c, dir] of [['rm -rf fix-y', join(repo, '.worktrees')], ['rm -rf *', join(repo, '.worktrees')], ['rm -rf fix-y', '..'], ['rm -rf .worktrees/fix-y', repo]])
    refused(await inDir(c, dir), 'a worktree');
  assert.deepEqual(await inDir('rm -rf build', own), { kind: 'allow' }, 'workdir: a folder in the own worktree');
  assert.deepEqual(await inDir('git worktree list', repo), { kind: 'allow' }, 'workdir: a read command');
  // Routine safe cleanup passes without any approval: plain merged-style `git branch -d` / `--delete` and plain
  // `git worktree remove` without a force flag, also with a simple `git -C <dir>` prefix.
  for (const c of ['git branch -d feature/x', 'git branch --delete feature/x', `git -C ${repo} branch -d fix/x`,
    'git worktree remove ../tree', 'git worktree remove .worktrees/x']) {
    assert.deepEqual(await gate('damon', c), { kind: 'allow' }, `routine safe: ${c}`);
  }
  // The same removals with a force flag, main/master/current branch, remote delete, variables, chains, pipes,
  // redirections or folder changes stay denied without an approval.
  writeFileSync(join(full, '.git', 'HEAD'), 'ref: refs/heads/feature/current\n');
  for (const c of ['git branch -D feature/x', 'git branch --force --delete feature/x', 'git branch -d main', 'git branch -d master',
    'git branch -d feature/x extra', 'git push origin --delete feature/x', 'git branch -d $BRANCH', 'git branch -d "$BRANCH"',
    'git branch -d feature/x && echo ok', 'git branch -d feature/x; git branch -D other', 'git branch -d feature/x | cat',
    'git branch -d feature/x > log', 'cd /tmp && git branch -d feature/x', 'git worktree remove --force ../tree',
    'git worktree remove -f ../tree', 'git worktree remove ../tree && echo ok', 'git worktree remove "$(mktemp -d)/tree"']) {
    const d = await gate('damon', c);
    assert.equal(d.kind, 'deny', `not routine safe: ${c}`);
  }
  refused(await inDir('git branch -d feature/current', full), 'a branch');
  refused(await inDir(`git worktree remove ${full}`, full), 'a worktree');
  // Another tool and Assistant off: no check.
  assert.deepEqual(await listeners[0]({ name: 'read', arguments: '{}', agent: agents.get('damon') }, async () => ({ kind: 'allow' })), { kind: 'allow' });
  on = false; assert.deepEqual(await gate('damon', 'git branch -D x'), { kind: 'allow' }, 'Assistant off'); on = true;
  // A deny of an earlier gate stays.
  const d = await listeners[0]({ name: 'bash', arguments: JSON.stringify({ command: 'git branch -D x' }), agent: agents.get('damon') }, async () => ({ kind: 'deny', reason: 'x' }));
  assert.equal(d.kind, 'deny');
  // Review-guard round 13: an error of the reader (RangeError: Invalid string length) denies the call.
  const thrown = [];
  host.installRemovalGuard({ ...ctx, on: (name, fn) => { if (name === 'tools/pre-execute') thrown.push(fn); } }, assistant, () => now, () => { throw new RangeError('Invalid string length'); });
  const e = await thrown[0]({ name: 'bash', arguments: JSON.stringify({ command: 'npm test' }), agent: agents.get('damon') }, async () => ({ kind: 'allow' }));
  assert.equal(e.kind, 'deny', 'a reader error denies');
  assert.match(e.reason, /could not read this command \(Invalid string length\)/);
});

await check('the gate: an approval with a doubt, a question or an old message names nothing', async () => {
  for (const text of ['Onaylıyorum: dal silinsin, emin değilim (canlı değil)', 'dal silinsin mi?', 'Onaylıyorum: dalı silme (canlı değil).',
    'I approve: delete the branch and its worktree.']) {
    logs.set('damon', [typedEvent(1, text)]);
    refused(await gate('damon', 'git branch -D fix/x'), 'a branch');
  }
  logs.set('damon', [typedEvent(1, both, now - 13 * 3600000)]);
  refused(await gate('damon', 'git branch -D fix/x'), 'a branch');
  // An agent's message or a news note is no approval; a withdrawn message neither.
  logs.set('damon', [{ seq: 1, type: 'user/message', time: now - 1000, data: { content: [{ type: 'text', text: both }], source: { kind: 'agent-message' } } }]);
  refused(await gate('damon', 'git branch -D fix/x'), 'a branch');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    logs.set('damon', [typedEvent(1, both), { seq: 2, type: 'user/message', time: now - 500, data: { content: [], source: { kind } }, sourceEventSeqs: [1] }]);
    refused(await gate('damon', 'git branch -D fix/x'), 'a branch');
  }
  // Review-guard round 12: a later message that the user typed (the dsh GUI's prompt) with a hold word withdraws the
  // approval, as in relayRefusal and Auto review; a new approval after it counts again. Composer Plus's own prompt (no
  // GUI provenance) withdraws nothing.
  const human = (seq, text, time) => ({ seq, type: 'user/message', time, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `0000000${seq}-0000-4000-8000-000000000000`, clientTimeZone: 'Europe/Istanbul' } } });
  logs.set('damon', [human(1, both, now - 60000), human(2, 'Dur, bunu iptal et.', now - 30000)]);
  refused(await gate('damon', 'git branch -D fix/x'), 'a branch');
  logs.set('damon', [human(1, both, now - 60000), human(2, 'Dur, bunu iptal et.', now - 30000), human(3, both, now - 10000)]);
  assert.deepEqual(await gate('damon', 'git branch -D fix/x'), { kind: 'allow' }, 'a new approval after the hold');
  logs.set('damon', [human(1, both, now - 60000), typedEvent(2, 'Outage note: do not wait.', now - 30000)]);
  assert.deepEqual(await gate('damon', 'git branch -D fix/x'), { kind: 'allow' }, 'a Composer Plus prompt withdraws nothing');
  // In a branch chat, the hold in the Assistant chat withdraws the relayed approval too.
  logs.set('chat-c', [typedEvent(1, relayOf(both))]);
  logs.set('damon', [human(1, both, now - 60000), human(2, 'Dur, bunu iptal et.', now - 30000)]);
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
  logs.delete('chat-c'); // the next check starts with a chat-c that relays nothing
});

await check('the gate: subagents and branch chats', async () => {
  logs.set('damon', [typedEvent(1, both)]);
  assert.deepEqual(await gate('damon-sub', 'git branch -D fix/x'), { kind: 'allow' }, 'a subagent of the Assistant chat');
  // A branch chat counts the approval only when its task relays it.
  logs.set('chat-b', [typedEvent(1, 'Fix the bug.')]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  refused(await gate('chat-b-sub', 'git worktree remove --force .worktrees/fix-x'), 'a worktree');
  logs.set('chat-b', [typedEvent(1, relayOf(both))]);
  assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'relayed in the branch chat');
  assert.deepEqual(await gate('chat-b-sub', 'git worktree remove --force .worktrees/fix-x'), { kind: 'allow' }, 'a subagent of the branch chat');
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
  // A relay that is not in the Assistant chat, or an agent's message in the branch chat, does not count.
  logs.set('chat-c', [typedEvent(1, relayOf('Onaylıyorum: başka dal ve geçici klasörü silinsin (canlı değil).'))]);
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
  logs.set('chat-c', [{ seq: 1, type: 'user/message', time: now - 1000, data: { content: [{ type: 'text', text: relayOf(both) }], source: { kind: 'agent-message' } } }]);
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
  // A cut part of a refusing approval names nothing (round 23): the whole typed message has a doubt.
  logs.set('damon', [typedEvent(1, 'Onaylıyorum: dal ve geçici klasörü silinsin, emin değilim (canlı değil).')]);
  logs.set('chat-c', [typedEvent(1, relayOf('Onaylıyorum: dal ve geçici klasörü silinsin'))]);
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
  // A short quote of an approval names only what the quote names.
  logs.set('damon', [typedEvent(1, both)]);
  logs.set('chat-c', [typedEvent(1, relayOf('Onaylıyorum'))]);
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
});

// Owner, 2026-12-16: a sentence that the user typed in the branch chat itself (a GUI prompt: a UUID and clientTimeZone)
// approves that chat's removal. A chat_send prompt (a UUID without clientTimeZone), an agent's message, a scheduled
// message, a tool result and a subagent's task never count.
const gui = (seq, text, time = now - 60000) => ({ seq, type: 'user/message', time, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `0000000${seq}-0000-4000-8000-000000000000`, clientTimeZone: 'Europe/Istanbul' } } });
await check('the gate: a sentence that the user typed in the branch chat', async () => {
  logs.set('damon', [typedEvent(1, 'Merhaba')]);
  logs.set('chat-b', [typedEvent(1, 'Fix the bug.'), gui(2, both)]);
  assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'typed in the branch chat');
  assert.deepEqual(await gate('chat-b-sub', 'git worktree remove --force .worktrees/fix-x'), { kind: 'allow' }, 'a subagent of that branch chat');
  refused(await gate('chat-c', 'git branch -D fix/x'), 'a branch');
  logs.set('chat-b', [gui(2, branchOnly)]);
  assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'the branch is named');
  refused(await gate('chat-b', 'git worktree remove --force .worktrees/fix-x'), 'a worktree');
  // The same form rules as in the Assistant chat: a doubt, a question or a stop word names nothing; an old one neither.
  for (const text of ['Onaylıyorum: dal silinsin, emin değilim (canlı değil)', 'dal silinsin mi?', 'Onaylıyorum: dalı silme (canlı değil).']) {
    logs.set('chat-b', [gui(2, text)]);
    refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  }
  logs.set('chat-b', [gui(2, both, now - 13 * 3600000)]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  // Not typed by the user in this chat.
  const source = { 'a chat_send prompt': { kind: 'user', rpcId: '0f1e2d3c-4b5a-4968-8776-a5b4c3d2e1f0' }, 'an agent message': { kind: 'agent-message' },
    'a scheduled message': { kind: 'schedule' }, 'a Composer Plus prompt': { kind: 'user', rpcId: 'composer-plus-outage-2' } };
  for (const [name, s] of Object.entries(source)) {
    logs.set('chat-b', [{ seq: 2, type: 'user/message', time: now - 1000, data: { content: [{ type: 'text', text: both }], source: s } }]);
    const d = await gate('chat-b', 'git branch -D fix/x');
    assert.equal(d.kind, 'deny', name);
    refused(d, 'a branch');
  }
  logs.set('chat-b', [typedEvent(1, 'Fix the bug.'), { seq: 2, type: 'tool/result', time: now - 1000, data: { content: [{ type: 'text', text: both }] } }]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  // A subagent's task is in the subagent's log, not in the branch chat's: it does not count.
  logs.set('chat-b', [typedEvent(1, 'Fix the bug.')]);
  logs.set('chat-b-sub', [gui(1, both)]);
  refused(await gate('chat-b-sub', 'git branch -D fix/x'), 'a branch');
  logs.delete('chat-b-sub');
  // A rollback withdrew the typed sentence.
  logs.set('chat-b', [gui(2, both), { seq: 3, type: 'user/message', time: now - 500, data: { content: [], source: { kind: 'dsh-rewind' } }, sourceEventSeqs: [2] }]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  // The revoke cut: a later short hold in the branch chat or in the Assistant chat ends it; a new sentence counts again.
  logs.set('chat-b', [gui(2, both, now - 60000), gui(3, 'Dur, bunu iptal et.', now - 30000)]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  logs.set('chat-b', [gui(2, both, now - 60000)]);
  logs.set('damon', [gui(5, 'bekle', now - 30000)]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  logs.set('damon', [typedEvent(1, 'Merhaba')]);
  logs.set('chat-b', [gui(2, both, now - 60000), gui(3, 'Dur.', now - 30000), gui(4, both, now - 10000)]);
  assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'a new sentence after the hold');
  logs.delete('chat-b');
});

// The revoke cut (owner, 2026-12-16), the same rule as relayRefusal: a later message that the user typed drops an
// earlier approval only when it is short (60 characters or less), has an explicit revoke phrase, or shares a content
// word (5 letters or more) with the approval. The approval message itself is never a later message.
await check('the gate: the revoke cut of a later message', async () => {
  const long = (text) => `${text} ${'Bu arada ekran görüntüleri için başka bir notum var, sonra bakarız. '.repeat(1)}`.trim();
  const rows = [
    // [name, later message, allowed]
    ['no later message', undefined, true],
    ['a short hold', 'bekle', false],
    ['a short message about another subject', 'tamam, sorun yok', false],
    ['a long message about another subject with "gerek yok"', long('Tether ekranındaki ok işaretlerine de gerek yok'), true],
    ['a long message with "kalsın" about another subject', long('Raporun başlığı böyle kalsın, sadece tabloyu düzelt'), true],
    ['a long message that names the same work', long('Geçici klasörü şimdilik silme, içindeki ekran çıktılarına bakacağım'), false],
    ['an explicit revoke phrase in a long message', long('Az önceki onayımı geri alıyorum, çünkü raporu yeniden düşünmem lazım'), false],
    ['"vazgeçtim" in a long message', long('Vazgeçtim, raporun başlığını yarın yeniden konuşalım lütfen'), false],
    ['a long message without a stop word', long('Tamam, devam et ve raporu yazınca bana kısa bir özet gönder lütfen'), true],
  ];
  for (const [name, text, allowed] of rows) {
    logs.set('damon', [gui(1, both, now - 60000), ...(text === undefined ? [] : [gui(2, text, now - 30000)])]);
    const d = await gate('damon', 'git branch -D fix/x');
    assert.equal(d.kind, allowed ? 'allow' : 'deny', `Assistant chat: ${name}`);
    // The same cut for a relayed approval in a branch chat.
    logs.set('chat-c', [typedEvent(1, relayOf(both))]);
    assert.equal((await gate('chat-c', 'git branch -D fix/x')).kind, allowed ? 'allow' : 'deny', `relayed: ${name}`);
    logs.delete('chat-c');
  }
  // The approval's own words: a stop word in it is read by approvalKinds, and its own message is not a later one.
  logs.set('damon', [gui(1, worktreeOnly, now - 60000)]);
  assert.deepEqual(await gate('damon', 'git worktree remove --force .worktrees/fix-x'), { kind: 'allow' }, '"dal kalsın" in the approval itself (a short message)');
  logs.set('damon', [typedEvent(1, 'Merhaba')]);
  logs.set('chat-b', [gui(1, worktreeOnly, now - 60000)]);
  assert.deepEqual(await gate('chat-b', 'git worktree remove --force .worktrees/fix-x'), { kind: 'allow' }, '"dal kalsın" in the sentence typed in the branch chat');
  logs.delete('chat-b');
  // An older stop message before the approval does not end it.
  logs.set('damon', [gui(1, 'bekle', now - 90000), gui(2, both, now - 60000)]);
  assert.deepEqual(await gate('damon', 'git branch -D fix/x'), { kind: 'allow' }, 'a hold before the approval');
  // Each approval has its own cut: a later message that names the worktree drops the worktree approval only.
  logs.set('damon', [gui(1, branchOnly, now - 90000), gui(2, worktreeOnly.replace('dal kalsın, ', ''), now - 60000), gui(3, long('Geçici klasörü şimdilik silme, içindeki dosyalara bakacağım'), now - 30000)]);
  assert.deepEqual(await gate('damon', 'git branch -D fix/x'), { kind: 'allow' }, 'the branch approval stays');
  refused(await gate('damon', 'git worktree remove --force .worktrees/fix-x'), 'a worktree');
  // Review round 1 (P1): an inflected later message ("Dalı", "klasörünü") revokes the kind that it names; (P3) a stop
  // word with Turkish letters ("kalsın") in the approval is no content word, so a later "kalsın" shares nothing.
  const kindRows = [
    // [name, approval, later message, command, allowed]
    ['"Dalı ve klasörünü … silmeyelim"', both, 'Dalı ve klasörünü şimdilik silmeyelim, önce ekran görüntülerine bakmam lazım, sonra karar veririz.', 'git branch -D fix/x', false],
    ['"Dalı ve klasörünü … silmeyelim" (worktree)', both, 'Dalı ve klasörünü şimdilik silmeyelim, önce ekran görüntülerine bakmam lazım, sonra karar veririz.', 'git worktree remove --force .worktrees/fix-x', false],
    ['"Dalı şimdilik silmeyin"', branchOnly, 'Dalı şimdilik silmeyin lütfen, içindeki commitlere yarın sabah tekrar bakmak istiyorum, sonra konuşuruz.', 'git branch -D fix/x', false],
    ['"Worktree klasörünü silme"', both, 'Worktree klasörünü silme, içinde kaydedilmemiş dosyalar olabilir, önce onları kontrol etmem lazım.', 'git worktree remove --force .worktrees/fix-x', false],
    ['"kalsın" in the approval and in a later message about a report', worktreeOnly, 'Raporun başlığı böyle kalsın, sadece tablodaki sütunların sırasını düzeltelim lütfen', 'git worktree remove --force .worktrees/fix-x', true],
    ['a long message about the branch without a stop word', branchOnly, 'Dalın içindeki commitlere yarın sabah tekrar bakacağım, sen şimdilik raporu yazmaya devam et lütfen.', 'git branch -D fix/x', true],
    // Review round 2 (P2): a stop word with a removal word and no kind word revokes both kinds.
    ['"Şimdilik hiçbir şeyi silme" (branch)', both, 'Şimdilik hiçbir şeyi silme, önce ekran görüntülerine bakmam lazım, sonra karar veririz lütfen.', 'git branch -D fix/x', false],
    ['"Şimdilik hiçbir şeyi silme" (worktree)', both, 'Şimdilik hiçbir şeyi silme, önce ekran görüntülerine bakmam lazım, sonra karar veririz lütfen.', 'git worktree remove --force .worktrees/fix-x', false],
    ['"Do not delete the folder yet"', both, 'Do not delete the folder yet, I want to look at the screenshots first and decide later today.', 'git worktree remove --force .worktrees/fix-x', false],
    // Review round 3: more removal words.
    ['"Hiçbir şeyi temizlemeyin"', both, 'Hiçbir şeyi temizlemeyin, önce ekran görüntülerine bakmam lazım, sonra karar veririz lütfen.', 'git branch -D fix/x', false],
    ['"Do not prune anything yet"', both, 'Do not prune anything yet, I want to look at the screenshots first and decide later today.', 'git worktree remove --force .worktrees/fix-x', false],
    // Review round 4 (P2): the stop word and the removal word can be in other clauses of a long hold (the round 3 clause
    // split missed these). So a message with both in other clauses revokes too: an accepted over-deny.
    ['"Bekle, hiçbir şeyi silmeden önce bana sor" (branch)', both, 'Bekle, hiçbir şeyi silmeden önce bana sor, önce ekran görüntülerine bakmam lazım, sonra karar veririz.', 'git branch -D fix/x', false],
    ['"Bekle, hiçbir şeyi silmeden önce bana sor" (worktree)', both, 'Bekle, hiçbir şeyi silmeden önce bana sor, önce ekran görüntülerine bakmam lazım, sonra karar veririz.', 'git worktree remove --force .worktrees/fix-x', false],
    ['"Hold on, do not hurry. Nothing gets deleted until …"', both, 'Hold on, do not hurry. Nothing gets deleted until I look at the screenshots later today.', 'git worktree remove --force .worktrees/fix-x', false],
    ['"Sorun yok, eski yorumları silebilirsin" (other clauses: over-deny)', both, 'Sorun yok, eski yorumları silebilirsin, raporu da güncelle lütfen, sonra ekran görüntülerine bakarız.', 'git branch -D fix/x', false],
    // Review round 5 (P2): "nothing" with a removal word revokes both kinds also when the message names one kind.
    ['"Hiçbir şeyi silme, dalın commitlerine …" (worktree)', both, 'Hiçbir şeyi silme, dalın commitlerine yarın sabah bakacağım, sonra karar veririz lütfen.', 'git worktree remove --force .worktrees/fix-x', false],
    ['"Do not delete anything yet, … the branch commits …" (worktree)', both, 'Do not delete anything yet, I will look at the branch commits tomorrow morning and decide later.', 'git worktree remove --force .worktrees/fix-x', false],
    // (P3) a long hold that starts with "Hayır" or "Bekle", or says "yapmayalım", without a shared stem.
    ['"Hayır, o işi şimdilik yapmayalım; …"', both, 'Hayır, o işi şimdilik yapmayalım; yarın sabah commitlere ve testlere bakıp sonra tekrar konuşalım lütfen.', 'git branch -D fix/x', false],
    ['"Bekle, önce yaptığın değişikliklere … bakmam lazım"', both, 'Bekle, önce yaptığın değişikliklere ve commitlere bakmam lazım, yarın sabah tekrar konuşuruz tamam mı.', 'git branch -D fix/x', false],
  ];
  for (const [name, approval, text, command, allowed] of kindRows) {
    logs.set('damon', [gui(1, approval, now - 60000), gui(2, text, now - 30000)]);
    assert.equal((await gate('damon', command)).kind, allowed ? 'allow' : 'deny', `Assistant chat: ${name}`);
    logs.set('chat-c', [typedEvent(1, relayOf(approval))]);
    assert.equal((await gate('chat-c', command)).kind, allowed ? 'allow' : 'deny', `relayed: ${name}`);
    logs.set('damon', [typedEvent(1, 'Merhaba')]);
    logs.set('chat-c', [gui(1, approval, now - 60000), gui(2, text, now - 30000)]);
    assert.equal((await gate('chat-c', command)).kind, allowed ? 'allow' : 'deny', `typed in the branch chat: ${name}`);
    logs.delete('chat-c');
  }
});

// Review round 1 (P3): the branch chat's own events only (rule 10, a fork), Tether's prompt (an upper-case UUID), a
// prompt that waits in the inbox, and a Composer Plus Turn rollback marker (rule 9).
await check('the gate: a branch chat that is a fork, Tether, the inbox and a rollback', async () => {
  logs.set('damon', [typedEvent(1, 'Merhaba')]);
  const session = agents.get('chat-b').session;
  logs.set('chat-b', [gui(1, both, now - 90000), typedEvent(2, 'Fix the bug.', now - 60000)]);
  session.inheritedEventCount = 1;
  try {
    refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
    logs.set('chat-b', [typedEvent(1, 'Fix the bug.', now - 90000), gui(2, both, now - 60000)]);
    assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'a fork: typed after the inherited part');
  } finally { session.inheritedEventCount = 0; }
  const tether = (seq, text, time) => ({ seq, type: 'user/message', time, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `A1B2C3D${seq}-E5F6-4A7B-8C9D-0E1F2A3B4C5D` } } });
  logs.set('chat-b', [tether(1, both, now - 60000)]);
  assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'typed in Tether (an upper-case UUID)');
  logs.set('chat-b', [tether(1, both, now - 60000), tether(2, 'bekle', now - 30000)]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  const queued = (seq, text, time) => ({ seq, type: 'agent/inbox/spliced', time, data: { target: 'next-step', start: 0, removedCount: 0, inserted: [{ id: `q-${seq}`, ...gui(seq, text).data }] } });
  logs.set('chat-b', [queued(1, both, now - 60000)]);
  assert.deepEqual(await gate('chat-b', 'git branch -D fix/x'), { kind: 'allow' }, 'a typed approval that waits in the inbox');
  logs.set('chat-b', [gui(1, both, now - 60000), queued(2, 'bekle', now - 30000)]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  logs.set('chat-b', [gui(2, both), { seq: 3, type: 'user/message', time: now - 500, data: { content: [], source: { kind: 'composer-plus-rollback' } }, sourceEventSeqs: [2] }]);
  refused(await gate('chat-b', 'git branch -D fix/x'), 'a branch');
  logs.delete('chat-b');
});

await check('the merge-main flow passes with an approval that names both kinds', async () => {
  // The removal commands of ~/.dsh/skills/merge-main (step 10), from the main folder of the repository. Plain
  // `git branch -d` and plain `git worktree remove` are routine safe cleanup; the remote delete, force and prune
  // forms still need an approval that names the kind.
  const steps = ['git worktree remove /r/.worktrees/x', 'git switch main', 'git branch -d fix/x', 'git push --force-with-lease=fix/x:abc123 origin --delete fix/x',
    'git -C /r worktree remove --force /r/.worktrees/fix-x', 'git worktree prune'];
  const routine = new Set(['git worktree remove /r/.worktrees/x', 'git switch main', 'git branch -d fix/x']);
  logs.set('chat-b', [typedEvent(1, `${relayOf(both)}\nThen run merge-main.`)]);
  logs.set('damon', [typedEvent(1, both)]);
  for (const c of steps) assert.deepEqual(await gate('chat-b', c), { kind: 'allow' }, `merge-main: ${c}`);
  logs.set('damon', [typedEvent(1, 'Onaylıyorum: dal main\'e alınsın (canlı değil).')]);
  logs.set('chat-b', [typedEvent(1, relayOf('Onaylıyorum: dal main\'e alınsın (canlı değil).'))]);
  for (const c of steps) {
    const d = await gate('chat-b', c);
    if (routine.has(c)) assert.deepEqual(d, { kind: 'allow' }, `merge-main routine without a removal approval: ${c}`);
    else assert.equal(d.kind, 'deny', `merge-main without a removal approval: ${c}`);
  }
});

await check('the gate: pwsh variable reads and read-only ssh commands pass, a removal in the command of ssh asks for both kinds', async () => {
  logs.set('damon', [typedEvent(1, 'Merhaba, durum ne?')]);
  for (const c of PS_NONE) assert.deepEqual(await gate('damon', c), { kind: 'allow' }, `read: ${c}`);
  for (const c of PS_PWSH_NONE) assert.deepEqual(await gate('damon', c, 'pwsh'), { kind: 'allow' }, `read (pwsh): ${c}`);
  // The one review round of feat/approval-guard-rules after its merge of main (P3): an attached here-string at the end
  // made rereads read past the last word, and removalKinds threw.
  for (const c of ["bash <<<'echo hi'", 'sh <<<ls']) assert.deepEqual(await gate('damon', c), { kind: 'allow' }, `here-string: ${c}`);
  assert.deepEqual(await gate('damon', 'bash <<<ls', 'pwsh'), { kind: 'allow' }, 'here-string (pwsh): bash <<<ls');
  for (const c of REMOTE_ODD) { const d = await gate('damon', c); assert.equal(d.kind, 'deny', `remote: ${c}`); assert.match(d.reason, /cannot read all of this command.*a branch and a worktree/, `remote reason: ${c}`); }
  logs.set('damon', [typedEvent(1, both)]);
  for (const c of REMOTE_ODD) assert.deepEqual(await gate('damon', c), { kind: 'allow' }, `approved: ${c}`);
});

await check('the gate: issue 12 — an ambiguous refusal names the rule or token, never the value', async () => {
  logs.set('damon', [typedEvent(1, 'Merhaba, durum ne?')]);
  const rows = [
    ['rm -rf "$TOP_SECRET_DIR"', /variable or substitution in a removal path/, ['$TOP_SECRET_DIR', 'TOP_SECRET']],
    ['git $TOP_SECRET_SUB -d x', /unreadable git subcommand/, ['$TOP_SECRET_SUB', 'TOP_SECRET']],
    ["echo 'rm -rf x' | bash", /shell reads its standard input/, ['rm -rf x']],
    ['pwsh -EncodedCommand ZgBvAHIAZgByAGEAagBl', /encoded command/, ['ZgBvAHIAZgByAGEAagBl']],
    ['echo $SECRET_VALUE; rm -rf build', /variable or substitution/, ['$SECRET_VALUE', 'SECRET_VALUE']]];
  for (const [c, label, secrets] of rows) {
    const d = await gate('damon', c);
    assert.equal(d.kind, 'deny', `deny: ${c}`);
    assert.match(d.reason, /^Composer Plus → Branch and worktree removal: Composer Plus cannot read all of this command \(/, `labels: ${c}`);
    assert.match(d.reason, label, `rule: ${c}`);
    for (const secret of secrets) assert.equal(d.reason.includes(secret), false, `the refusal hides ${secret}: ${c}`);
  }
  // Without a rule label the generic message stays; a direct call accepts only the labels given.
  const plain = host.removalRefusal('a branch', '', true);
  assert.match(plain, /cannot read all of this command \(an open quote/);
  const named = host.removalRefusal('a branch', '', true, ['a rule label']);
  assert.match(named, /cannot read all of this command \(a rule label\), and it can remove a branch/);
});

// Error review of 2026-12-30: a user sent three approvals for one branch ("… silinsin. Canlı değil."), because the refusal
// did not name the word that broke them; and agents sent an unreadable command again, because it named no form that passes.
await check('the gate: the refusal names the word that broke the approval, and the plain form for an unreadable command', async () => {
  const person = (seq, text, time = now - 60000) => ({ seq, type: 'user/message', time, data: { content: [{ type: 'text', text }], source: { kind: 'user', rpcId: `0000000${seq}-0000-4000-8000-000000000000`, clientTimeZone: 'Europe/Istanbul' } } });
  const NAMES = /A recent message of the user names such a removal, but Composer Plus reads "([^"]*)" in it as/;
  const wordOf = async (agent, command) => { const d = await gate(agent, command); assert.equal(d.kind, 'deny', `${agent}: ${command}`); return NAMES.exec(d.reason)?.[1]; };
  const D = 'git branch -D fix/x'; const W = 'git worktree remove --force .worktrees/fix-x';
  logs.clear();
  for (const [text, command, word, form] of [
    ['Onaylıyorum: fix/x dalı silinsin. Canlı değil.', D, 'değil', 'dal silinsin (canlı değil)'],
    ['Onaylıyorum: dal silinsin, emin değilim (canlı değil)', D, 'emin', 'dal silinsin (canlı değil)'],
    ['dal silinsin mi?', D, '?', 'dal silinsin (canlı değil)'],
    ['Onaylıyorum: geçici klasör silinsin. Canlı değil.', W, 'değil', 'geçici klasör silinsin (canlı değil)'],
    ['Onaylıyorum: dal ve geçici klasörü silinsin. Canlı değil.', 'git $SUB -d x', 'değil', 'dal ve geçici klasörü silinsin (canlı değil)']]) {
    logs.set('damon', [person(1, text)]);
    const d = await gate('damon', command);
    assert.equal(d.kind, 'deny', `still refused: ${text}`);
    assert.equal(NAMES.exec(d.reason)?.[1], word, `the word of: ${text}`);
    assert.ok(d.reason.includes(`"${form}"`), `the form for: ${text}`);
    logs.set('damon', [person(1, `Onaylıyorum: ${form}`)]);
    assert.deepEqual(await gate('damon', command), { kind: 'allow' }, `the guard accepts the form that it shows: ${form}`);
  }
  // No word: no message about a removal, another kind, a clear no, or a message that is not typed by the user or is old.
  for (const [events, command] of [[[person(1, 'Merhaba, durum ne?')], D], [[person(1, 'Onaylıyorum: geçici klasör silinsin. Canlı değil.')], D], [[person(1, 'Onaylıyorum: dalı silme (canlı değil).')], D],
    [[typedEvent(1, 'Onaylıyorum: dal silinsin. Canlı değil.')], D], [[person(1, 'Onaylıyorum: dal silinsin. Canlı değil.', now - 13 * 3600000)], D],
    // A later stop of the user is the answer: the older request is not offered again.
    [[person(1, 'Onaylıyorum: dal silinsin. Canlı değil.', now - 60000), person(2, 'Dur, bunu iptal et.', now - 30000)], D]]) {
    logs.set('damon', events); assert.equal(await wordOf('damon', command), undefined, JSON.stringify(events.at(-1).data.content[0].text));
  }
  // A no with a verb form that the reader knows gives a word too. So the text never says that the user wants the removal.
  for (const [no, word] of [['Dalın silinmesini istemiyorum, main\'e alınsın', 'silinmesini'], ['dal silinsin onayımı geri alıyorum', 'geri'], ['dal silinecek değil, kalsın', 'kalsın']]) {
    logs.set('damon', [person(1, no)]); const { reason } = await gate('damon', D);
    assert.equal(NAMES.exec(reason)?.[1], word, no);
    assert.doesNotMatch(reason, /user asks for/, no); assert.match(reason, /If the user wants the removal, ask for this form: "dal silinsin \(canlı değil\)"/, no);
  }
  // Another chat: its own typed message, or a message of the Assistant chat that its task relays. Not one that no task relays.
  const broken = 'Onaylıyorum: fix/x dalı silinsin. Canlı değil.';
  logs.set('damon', [person(1, broken)]); logs.set('chat-b', [typedEvent(1, relayOf(broken))]);
  assert.equal(await wordOf('chat-b', D), 'değil', 'a relayed message'); assert.equal(await wordOf('chat-b-sub', D), 'değil', 'a subagent of that chat');
  logs.set('chat-b', [typedEvent(1, 'Merge the branch.')]);
  assert.equal(await wordOf('chat-b', D), undefined, 'a message of the Assistant chat that no task relays');
  logs.set('damon', [person(1, 'Merhaba')]); logs.set('chat-b', [person(1, broken)]);
  assert.equal(await wordOf('chat-b', D), 'değil', 'typed in that chat');
  // A command that the guard cannot read: the form that passes, only for such a command.
  const PLAIN = 'If this command removes no branch and no worktree, write it as one plain command with literal paths.';
  logs.clear(); logs.set('damon', [person(1, 'Merhaba, durum ne?')]);
  assert.ok((await gate('damon', 'rm -rf "$DIR"')).reason.includes(PLAIN), 'unreadable: the plain form');
  assert.ok(!(await gate('damon', D)).reason.includes(PLAIN), 'a removal that the guard read has no such advice');
  // Only the text changed: with a broken approval, each decision is the one without an approval.
  const decisions = async () => { const out = []; for (const c of [...BRANCH, ...WORKTREE, ...ODD, ...UNREAD_SUB, ...NORMAL]) out.push(`${(await gate('damon', c)).kind} ${c}`); return out; };
  const before = await decisions();
  logs.set('damon', [person(1, 'Onaylıyorum: dal ve geçici klasörü silinsin. Canlı değil.')]);
  assert.deepEqual(await decisions(), before, 'the same decisions');
  assert.equal(before.filter((row) => row.startsWith('allow')).length, NORMAL.length, 'only the normal commands pass');
});

// Owner, 2026-12-29: a plain read-only branch command passes without an approval, from each kind of folder.
const READ_FORMS = ['git branch', 'git branch --show-current', 'git branch --list', "git branch --list 'fix/*'", 'git branch --list "fix/*" "feat/*"', 'git branch -l',
  'git branch -a', 'git branch --all', 'git branch -r', 'git branch --remotes', 'git branch -v', 'git branch -vv', 'git branch -avv', 'git branch -a -vv',
  'git branch --merged', 'git branch --merged main', 'git branch -r --merged origin/main', 'git branch --no-merged', 'git branch --no-merged main', 'git branch -a --no-merged origin/main',
  'git branch --contains', 'git branch --contains ca727d96', 'git branch -a --contains HEAD', 'git branch --no-contains HEAD', 'git branch --points-at HEAD',
  'git branch --sort=-committerdate', 'git branch --sort -committerdate', "git branch --format='%(refname:short)'", 'git branch --format="%(refname:short) %(upstream:track)"',
  "git branch -a --format '%(refname:short)'", "git branch --list --sort=-committerdate --format='%(refname:short) %(committerdate:iso)'", 'git branch --no-color --column=never --list',
  'git for-each-ref', 'git for-each-ref refs/heads', 'git for-each-ref refs/heads/ refs/remotes/origin', "git for-each-ref --format='%(refname:short)' refs/heads",
  'git for-each-ref --format="%(refname:short) %(objectname)" refs/heads', 'git for-each-ref --sort=-committerdate --count=20 refs/heads', 'git for-each-ref --merged main refs/heads',
  "git for-each-ref --no-merged=main --contains HEAD 'refs/heads/fix/*'", "git for-each-ref --shell --format='ref=%(refname)' refs/heads",
  'git worktree list', 'git worktree list --porcelain', 'git worktree list -v', 'git worktree list --porcelain -z',
  `git -C ${repo} branch --list`, `git -C "${repo}" for-each-ref refs/heads`, `git -C ${repo} worktree list`, 'git --no-pager branch -a', 'git --no-pager for-each-ref refs/heads',
  `git --git-dir=${full}/.git branch --list`];
await check('the gate: a plain read-only branch command passes without an approval', async () => {
  logs.set('damon', [typedEvent(1, 'Merhaba, durum ne?')]);
  const wrong = [];
  for (const c of READ_FORMS) for (const cwd of [own, repo, full, away]) { const got = kindsOf(c, cwd); if (got !== 'none') wrong.push(`${JSON.stringify(c)} (${cwd}): ${got}`); }
  assert.equal(wrong.length, 0, `${wrong.length} refused read forms: ${wrong.join(' | ')}`);
  for (const c of READ_FORMS) assert.deepEqual(await gate('damon', c), { kind: 'allow' }, c);
  // The same words in a form that is not plain, or that removes: as before.
  for (const c of ['git branch --list $PATTERN', 'git branch --list "$(cat p.txt)"', 'for b in a b; do git branch --contains $b; done', 'git branch --list | xargs git branch -D',
    'git branch --list && git branch -D x', 'git branch --list; git push origin --delete x', 'git branch --merged main -D x', 'git branch -aD x', 'git branch -rd origin/x', 'git branch --show-current -d x',
    'git for-each-ref refs/heads | xargs git update-ref -d', 'git worktree list && git worktree remove --force x', 'git worktree prune']) assert.equal((await gate('damon', c)).kind, 'deny', `refused: ${c}`);
});

// Owner, 2026-12-29: the agent's own temporary folder. A folder with more entries than the budget cannot be read (odd), so
// its plain removal was refused. It passes only when the agent's own log and the birth time of the folder prove that this
// agent made it.
const FILES = 4100; // more than the budget of 4000
const scratch = mkdtempSync(join(tmpdir(), 'cp-removal-scratch-'));
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
const fill = (dir) => { for (let i = 0; i < FILES; i++) writeFileSync(join(dir, `f${i}`), ''); };
// A shell call and its result, as dsh writes them to the log.
const ran = (seq, command, [start, end], { text = '(no output)', isError = false, name = 'bash', args = {} } = {}) => [
  { seq, type: 'tool/call', time: start, data: { callId: `c${seq}`, name, arguments: JSON.stringify({ command, ...args }) } },
  { seq: seq + 1, type: 'tool/result', time: end, data: { message: { source: { callId: `c${seq}` }, isError, content: [{ type: 'text', text }] } } }];
// A folder made now, with the times around its creation (the call and its result).
const made = (dir) => { const start = Date.now(); mkdirSync(dir); return [start, Date.now()]; };
await check('the gate: the agent\'s own temporary folder', async () => {
  const mine = join(scratch, 'mine'); const at = made(mine); fill(mine);
  const removal = `rm -rf ${mine}`;
  assert.equal(kindsOf(removal), 'odd', 'precondition: the guard cannot read this folder');
  logs.set('damon', [typedEvent(1, 'Merhaba, durum ne?')]); logs.delete('chat-b-sub'); logs.delete('chat-c');
  const proof = ran(10, `mkdir ${mine}`, at);
  const as = async (events, command = removal, name = 'bash', agent = 'chat-b') => { logs.set(agent, events); return (await gate(agent, command, name)).kind; };
  // Permitted: one plain rm with the literal absolute path, after a plain mkdir or mktemp -d of this agent.
  for (const c of [removal, `rm -r ${mine}`, `rm -fr ${mine}`, `rm -r -f ${mine}`, `rm -Rf ${mine}`, `rm -rf '${mine}'`, `rm -rf "${mine}"`, `rm -rf ${mine}/`]) assert.equal(await as(proof, c), 'allow', `own folder: ${c}`);
  assert.equal(await as(ran(10, `mkdir "${mine}"`, at)), 'allow', 'a quoted mkdir path');
  assert.equal(await as(ran(10, `mktemp -d ${scratch}/XXXXXX`, at, { text: `${mine}\n` })), 'allow', 'mktemp -d gave this path');
  assert.equal(await as([...ran(10, `mkdir ${mine}`, at, { isError: true, text: 'File exists' }), ...ran(20, `mkdir ${mine}`, at)]), 'allow', 'a later successful call');
  // The origin is not proven.
  const [start, end] = at;
  for (const [what, events] of [['no log', []], ['another folder', ran(10, `mkdir ${mine}2`, at)], ['the parent folder', ran(10, `mkdir ${scratch}`, at)],
    ['mkdir -p', ran(10, `mkdir -p ${mine}`, at)], ['a failed call', ran(10, `mkdir ${mine}`, at, { isError: true })], ['an exit code', ran(10, `mkdir ${mine}`, at, { text: 'mkdir: File exists\n[exit code: 1]' })],
    ['no result', proof.slice(0, 1)], ['a background call', ran(10, `mkdir ${mine}`, at, { args: { run_in_background: true } })], ['a chained mkdir', ran(10, `mkdir ${mine} && echo ok`, at)],
    ['mkdir || true', ran(10, `mkdir ${mine} || true`, at)], ['a variable', ran(10, 'mkdir "$DIR"', at)], ['a text about mkdir', ran(10, `echo mkdir ${mine}`, at)], ['pwsh', ran(10, `mkdir ${mine}`, at, { name: 'pwsh' })],
    ['a write call', ran(10, `mkdir ${mine}`, at, { name: 'write', args: { file_path: mine } })], ['mktemp with another path', ran(10, 'mktemp -d', at, { text: `${mine}2` })],
    ['mktemp -u', ran(10, 'mktemp -u', at, { text: mine })], ['the folder is older than the call', ran(10, `mkdir ${mine}`, [end + 5000, end + 5001])],
    ['the folder is newer than the call (made again)', ran(10, `mkdir ${mine}`, [start - 5001, start - 5000])],
    ['a typed text', [typedEvent(10, `mkdir ${mine}`, start)]],
    ...['composer-plus-rollback', 'dsh-rewind'].map((kind) => [`withdrawn (${kind})`, [...proof, { seq: 12, type: 'user/message', time: end, data: { content: [], source: { kind } }, sourceEventSeqs: [10] }]])]) assert.equal(await as(events), 'deny', `not proven: ${what}`);
  // Another agent's folder, also the one of the parent chat, of a subagent or of the inherited part of a fork.
  logs.set('chat-b', proof);
  for (const agent of ['chat-c', 'chat-b-sub', 'damon']) assert.equal((await gate(agent, removal)).kind, 'deny', `made by chat-b, removed by ${agent}`);
  logs.set('chat-b', []); logs.set('chat-b-sub', proof);
  assert.equal((await gate('chat-b', removal)).kind, 'deny', 'made by a subagent');
  assert.equal((await gate('chat-b-sub', removal)).kind, 'allow', 'the subagent removes its own folder');
  logs.delete('chat-b-sub');
  const session = agents.get('chat-b').session;
  try {
    session.inheritedEventCount = 2; assert.equal(await as(proof), 'deny', 'inherited by a fork');
    session.inheritedEventCount = 1; assert.equal(await as([typedEvent(1, 'x'), ...proof]), 'allow', 'made after the inherited part');
    session.inheritedEventCount = undefined; assert.equal(await as(proof), 'deny', 'an unknown inherited part');
  } finally { session.inheritedEventCount = 0; }
  // Each form that is not one plain command with one literal absolute path.
  const link = join(scratch, 'link'); symlinkSync(mine, link); const up = join(scratch, 'up'); symlinkSync(scratch, up);
  const linkProof = [...ran(10, `mkdir ${link}`, at), ...ran(20, `mkdir ${up}/mine`, at), ...proof.map((e) => ({ ...e, seq: e.seq + 20 }))];
  const passed = [];
  for (const c of [`rm -rf ${scratch}/x/../mine`, `rm -rf ${scratch}/./mine`, `rm -rf ${scratch}//mine`, `rm -rf ${link}`, `rm -rf ${link}/`, `rm -rf ${up}/mine`, `D=${mine}; rm -rf $D`, 'rm -rf "$D"',
    `for d in ${mine}; do rm -rf $d; done`, `rm -rf $(echo ${mine})`, `rm -rf \`echo ${mine}\``, `rm -rf ${mine} && echo ok`, `rm -rf ${mine}; echo ok`, `rm -rf ${mine} | cat`, `rm -rf ${mine} &`,
    `cd / && rm -rf ${mine}`, `rm -rf ${mine} ${mine}`, `rm -rf ${mine} ${full}`, `rm -rfv ${mine}`, `rm -rf -- ${mine}`, `sudo rm -rf ${mine}`, `/bin/rm -rf ${mine}`, `X=1 rm -rf ${mine}`,
    `find ${mine} -delete`, `mv ${mine} ${scratch}/z`, `rm -rf ${mine} > log`, `rm -rf ${mine}\nrm -rf ${full}`, `bash -c "rm -rf ${mine}"`]) if (await as(linkProof, c) !== 'deny') passed.push(`${c} (${kindsOf(c)})`);
  assert.equal(passed.length, 0, `not plain, but permitted: ${passed.join(' | ')}`);
  assert.equal(await as(proof, `rm -r -fo ${mine}`, 'pwsh'), 'deny', 'the pwsh tool');
  // The command runs inside the folder.
  const inside = await listeners[0]({ name: 'bash', arguments: JSON.stringify({ command: removal, workdir: mine }), agent: agents.get('chat-b') }, async () => ({ kind: 'allow' }));
  assert.equal(inside.kind, 'deny', 'the working folder of the command');
  // A folder with a repository or a worktree folder at any depth, and a folder below a repository.
  for (const parts of [['.git'], ['a', 'b', '.git'], ['a', 'b', '.worktrees'], ['a', 'bare', 'refs']]) {
    const dir = join(scratch, `repo-${parts.join('-')}`); const when = made(dir); fill(dir); mkdirSync(join(dir, ...parts), { recursive: true });
    if (parts.includes('bare')) writeFileSync(join(dir, 'a', 'bare', 'HEAD'), 'ref: refs/heads/main\n');
    assert.equal(await as(ran(10, `mkdir ${dir}`, when), `rm -rf ${dir}`), 'deny', `a repository in the folder: ${parts.join('/')}`);
  }
  const project = join(scratch, 'project'); mkdirSync(join(project, '.git'), { recursive: true });
  const below = join(project, 'out'); const belowAt = made(below); fill(below);
  assert.equal(await as(ran(10, `mkdir ${below}`, belowAt), `rm -rf ${below}`), 'deny', 'a folder of a repository');
  // User data: a folder outside the scratch folders, also with a proven origin.
  const data = join(big, 'data'); const dataAt = made(data); fill(data);
  assert.equal(await as(ran(10, `mkdir ${data}`, dataAt), `rm -rf ${data}`), 'deny', 'a folder outside the scratch folders');
  // As before, with no origin check: a single file, a folder that the guard can read and that holds no repository, and a
  // glob in the last part (the guard reads the names and the .git of the matches, not their entries).
  const file = join(mine, 'f0'); const small = join(scratch, 'small'); mkdirSync(small);
  for (const c of [`rm ${file}`, `rm -f ${file}`, `unlink ${file}`, `rm -rf ${small}`, `rmdir ${small}`, `rm -rf ${scratch}/min[e]`]) assert.equal(await as([], c), 'allow', `as before: ${c}`);
  // The real removals keep their refusal, also from an agent that made a temporary folder.
  for (const c of ['git branch -D fix/x', 'git push origin --delete fix/x', 'git worktree remove --force .worktrees/fix-x', `rm -rf ${full}`, `rm -rf ${repo}`, `rm -rf ${own}`]) assert.equal(await as(proof, c), 'deny', `a real removal: ${c}`);
  logs.delete('chat-b'); logs.delete('chat-c'); logs.set('damon', [typedEvent(1, 'Merhaba')]);
});

// The findings of the review of 2026-12-29. The part names each wrong row, not only the first one.
await check('the gate: the agent\'s own temporary folder, review corrections', async () => {
  const wrong = [];
  logs.set('damon', [typedEvent(1, 'Merhaba, durum ne?')]);
  const row = async (what, want, dir, events, { command = `rm -rf ${dir}`, workdir, listener = listeners[0], ...exec } = {}) => {
    if (kindsOf(command) !== 'odd') wrong.push(`${what}: precondition, the guard reads it as ${kindsOf(command)}`);
    logs.set('chat-b', events);
    const { kind } = await listener({ name: 'bash', arguments: JSON.stringify({ command, workdir }), agent: agents.get('chat-b'), ...exec }, async () => ({ kind: 'allow' }));
    if (kind !== want) wrong.push(`${what}: ${kind}`);
  };
  const folder = (...parts) => { const dir = join(scratch, ...parts); mkdirSync(dirname(dir), { recursive: true }); const at = made(dir); fill(dir); return [dir, at]; };
  const [dir, at] = folder('review'); const [start, end] = at; const proof = ran(10, `mkdir ${dir}`, at);
  await row('the folder of these rows', 'allow', dir, proof);
  // 1 and 4: a folder below a worktree folder (in any letter case) or in a bare repository.
  for (const parts of [['p', '.worktrees', 'out'], ['q', '.WorkTrees', 'a', 'out'], ['x.git', 'refs', 'heads', 'team']]) {
    const [below, when] = folder(...parts);
    if (parts[0] === 'x.git') writeFileSync(join(scratch, 'x.git', 'HEAD'), 'ref: refs/heads/main\n');
    await row(`below ${parts.slice(0, -1).join('/')}`, 'deny', below, ran(10, `mkdir ${below}`, when));
  }
  // 2: a provider without call ids gives call-0 to a call of each step.
  const sameId = (events) => events.map((e) => ({ ...e, data: e.type === 'tool/call' ? { ...e.data, callId: 'call-0' } : { message: { ...e.data.message, source: { callId: 'call-0' } } } }));
  const failed = ran(10, `mkdir ${dir}`, [start, start], { isError: true, text: 'File exists' });
  await row('a failed mkdir, then another tool with the same call id', 'deny', dir, sameId([...failed, ...ran(20, 'x', [end, end], { name: 'read' })]));
  await row('a mkdir with no result, then another tool with the same call id', 'deny', dir, sameId([failed[0], ...ran(20, 'x', [end, end], { name: 'read' })]));
  await row('a second result of a failed mkdir', 'deny', dir, sameId([...failed, ran(20, 'x', [end, end])[1]]));
  await row('a failed mkdir, then a successful one with the same call id', 'allow', dir, sameId([...failed, ...ran(20, `mkdir ${dir}`, at)]));
  // 3: the command runs on another computer (dsh names it `host`, an older dsh `environment`).
  for (const name of ['host', 'environment']) await row(`exec.${name}`, 'deny', dir, proof, { [name]: { id: 'other', cwd: own } });
  // 5 and 6: the entry limit, and the read of one flat folder stops at it.
  const limited = (entries) => { let listener; host.installRemovalGuard({ ...ctx, on: (name, fn) => { listener = fn; } }, assistant, () => now, undefined, entries); return listener; };
  await row('one entry more than the limit', 'deny', dir, proof, { listener: limited(FILES - 1) });
  await row('as many entries as the limit', 'allow', dir, proof, { listener: limited(FILES) });
  const { opendir } = fsp; let entries = 0;
  try {
    fsp.opendir = async (...args) => { const opened = await opendir(...args); return (async function* () { for await (const e of opened) { entries++; yield e; } })(); };
    syncBuiltinESMExports();
    await row('a limit of 100', 'deny', dir, proof, { listener: limited(100) });
  } finally { fsp.opendir = opendir; syncBuiltinESMExports(); }
  if (entries !== 101) wrong.push(`a limit of 100: ${entries} entries read, not 101`);
  // 6: the cache folder of the user is a scratch folder too.
  const caches = join(homedir(), 'Library', 'Caches'); mkdirSync(caches, { recursive: true });
  const from = Date.now(); const cache = mkdtempSync(join(caches, 'cp-removal-')); const cacheAt = [from, Date.now()];
  try { fill(cache); await row('the cache folder of the user', 'allow', cache, ran(10, `mkdir ${cache}`, cacheAt)); } finally { rmSync(cache, { recursive: true, force: true }); }
  // 7: a dry run of mktemp makes no folder.
  for (const [options, want] of [['-d', 'allow'], ['-d -t x', 'allow'], ['-d -u', 'deny'], ['-d -qu', 'deny'], ['-d --dry-run', 'deny'], ['-d x.XXXXXX -u', 'deny'], ['-du', 'deny']]) await row(`mktemp ${options}`, want, dir, ran(10, `mktemp ${options}`, at, { text: `${dir}\n` }));
  // The reviewer's notes: a glob or a brace in the path, and the working folder in another letter case.
  for (const c of [`rm -rf ${scratch.slice(0, -1)}*/review`, `rm -rf ${scratch.slice(0, -1)}?/review`, `rm -rf ${scratch}/{review,p}`]) await row(c, 'deny', dir, proof, { command: c });
  await row('the working folder in another letter case', 'deny', dir, proof, { workdir: join(scratch, 'REVIEW') });
  logs.delete('chat-b'); logs.set('damon', [typedEvent(1, 'Merhaba')]);
  assert.equal(wrong.length, 0, `${wrong.length} wrong rows: ${wrong.join(' | ')}`);
});

// Phase 3A: safe merged remote branch delete with --force-with-lease=<branch>:<sha> verified against origin/main.
await check('the gate: verified merged remote delete with --force-with-lease', async () => {
  const { execFileSync, spawn } = await import('node:child_process');
  const tmp = mkdtempSync(join(tmpdir(), 'cp-remdel-'));
  try {
    const bare = join(tmp, 'origin.git');
    const clone = join(tmp, 'repo');
    const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
    const g = (cwd, ...a) => execFileSync('git', a, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    mkdirSync(clone);
    g(tmp, 'init', '-q', '--bare', '-b', 'main', bare);
    g(clone, 'init', '-q', '-b', 'main');
    writeFileSync(join(clone, 'a.txt'), '1\n'); g(clone, 'add', '.'); g(clone, 'commit', '-qm', 'init');
    g(clone, 'remote', 'add', 'origin', bare); g(clone, 'push', '-q', '-u', 'origin', 'main');
    // Merged branch pushed to origin.
    g(clone, 'checkout', '-q', '-b', 'feat/merged');
    writeFileSync(join(clone, 'b.txt'), '2\n'); g(clone, 'add', '.'); g(clone, 'commit', '-qm', 'merged work');
    g(clone, 'push', '-q', '-u', 'origin', 'feat/merged');
    const mergedSha = g(clone, 'rev-parse', 'HEAD');
    g(clone, 'checkout', '-q', 'main'); g(clone, 'merge', '-q', '--no-ff', 'feat/merged', '-m', 'merge');
    g(clone, 'push', '-q', 'origin', 'main');
    // Unmerged branch pushed to origin.
    g(clone, 'checkout', '-q', '-b', 'feat/unmerged');
    writeFileSync(join(clone, 'c.txt'), '3\n'); g(clone, 'add', '.'); g(clone, 'commit', '-qm', 'unmerged work');
    g(clone, 'push', '-q', '-u', 'origin', 'feat/unmerged');
    const unmergedSha = g(clone, 'rev-parse', 'HEAD');
    g(clone, 'checkout', '-q', 'main');
    // The same change is in main as another commit (cherry-pick), so Changes → Tree counts it as equal. That is no merge.
    g(clone, 'checkout', '-q', '-b', 'feat/picked');
    writeFileSync(join(clone, 'd.txt'), '4\n'); g(clone, 'add', '.'); g(clone, 'commit', '-qm', 'picked work');
    g(clone, 'push', '-q', '-u', 'origin', 'feat/picked');
    const pickedSha = g(clone, 'rev-parse', 'HEAD');
    g(clone, 'checkout', '-q', 'main'); g(clone, 'commit', '-q', '--allow-empty', '-m', 'advance'); g(clone, 'cherry-pick', 'feat/picked');
    g(clone, 'push', '-q', 'origin', 'main');
    assert.equal(g(clone, 'cherry', 'origin/main', 'feat/picked'), `- ${pickedSha}`);

    const subprocess = {
      resolveExecutable: async () => execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(),
      spawn({ argv, cwd, env: e }) {
        const ch = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...e } });
        let out = ''; let err = '';
        ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { err += d; });
        ch.stdin.end();
        return { done: new Promise((res) => ch.on('close', (code) => res({ exitCode: code, signal: null }))),
          collected: { stdout: { readFrom: () => ({ text: out }) }, stderr: { readFrom: () => ({ text: err }) } } };
      },
    };
    let listener;
    host.installRemovalGuard({
      ...ctx,
      get: (n) => (n === 'subprocess' ? subprocess : n === 'workingDirectory' ? { get: () => clone } : ctx.get(n)),
      on: (name, fn) => { listener = fn; },
    }, assistant, () => now);
    logs.set('damon', [typedEvent(1, 'Merhaba')]);
    const runCmd = (command) => listener({ name: 'bash', arguments: JSON.stringify({ command }), agent: { id: 'chat-b', session: { header: { cwd: clone }, snapshotEvents: () => [] } } }, async () => ({ kind: 'allow' }));
    assert.equal((await runCmd(`git push --force-with-lease=feat/merged:${mergedSha} origin --delete feat/merged`)).kind, 'allow', 'verified merged remote delete allowed');
    assert.equal((await runCmd(`git push --force-with-lease=feat/merged:${mergedSha.slice(0, 10)} origin --delete feat/merged`)).kind, 'deny', 'short sha denied (prevents refname shadowing)');
    assert.equal((await runCmd(`git push --force-with-lease=feat/unmerged:${unmergedSha} origin --delete feat/unmerged`)).kind, 'deny', 'unmerged remote delete denied');
    assert.equal((await runCmd(`git push --force-with-lease=feat/picked:${pickedSha} origin --delete feat/picked`)).kind, 'deny', 'remote delete of a branch with only an equal cherry-pick in main denied');
    assert.equal((await runCmd(`git push --force-with-lease=feat/merged:${'d'.repeat(40)} origin --delete feat/merged`)).kind, 'deny', 'wrong sha remote delete denied');
    assert.equal((await runCmd('git push origin --delete feat/merged')).kind, 'deny', 'plain delete without --force-with-lease denied');
    assert.equal((await runCmd(`git push --force-with-lease=main:${mergedSha} origin --delete main`)).kind, 'deny', 'main delete denied');
    // Tag collision refuses bare remote delete.
    g(clone, 'tag', 'feat/merged', mergedSha);
    assert.equal((await runCmd(`git push --force-with-lease=feat/merged:${mergedSha} origin --delete feat/merged`)).kind, 'deny', 'matching tag refuses remote delete');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

for (const [name, state] of checks) console.log(`${name}: ${state}`);
assert.ok(checks.every(([, state]) => state === 'ok'), 'every part passes');
console.log('removal-guard checks passed');
