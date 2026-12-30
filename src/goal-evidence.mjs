// Goal check: what changed in the chat's repository since the goal started, as text for the verifier. A passing test
// proves less when the agent deleted the test that failed or marked it as skipped, so these lines come first. This is
// evidence only: it refuses nothing.
import { join } from 'node:path';

const FILES_MAX = 100; // files in the list
const NEW_MAX = 200; // untracked files that it reads
const LINES_MAX = 40; // deleted test files, and new skip and only lines
const PART_MAX = 3000; // characters of one list, so a long list does not hide the next one
const TESTS_MAX = 300; // changed test files whose diff it reads

/** A test file by its path: a test folder, or a test name of the usual runners. */
export const testPath = (path) => /(?:^|\/)(?:tests?|__tests__|specs?|e2e)\//i.test(path) || /(?:^|[._-])(?:test|spec)s?\.\w+$/i.test(path)
  || /(?:^|\/)test_[^/]*\.py$/.test(path) || /[a-z0-9](?:Tests?|Spec)\.(?:java|kt|kts|cs|swift|scala|groovy|php)$/.test(path);
/** A line that leaves a test out, or that runs only some tests (JavaScript, Python, Go, Rust, Java, C#, Ruby). A name of
 * the test runner stands before `.skip`, so `rows.skip(10)` and `model.fit(x)` do not count. */
const RUNNER = '(?:test|it|describe|suite|context|specify|bench|step|scenario|feature|t|this)';
const SKIP = new RegExp([
  String.raw`\b(?:${RUNNER}|Scenario|Feature)(?:\.\w{1,40}){0,3}\.(?:skip|only|todo|fixme|failing|ignore)(?:If|Unless|Each)?\s*(?:\(|\.|\x60)`,
  String.raw`(?<![.\w$])(?:xit|xtest|xdescribe|xcontext|xspecify|fit|fdescribe|fcontext)\s*[(.'"]`,
  String.raw`\b(?:skip|todo)\s*:(?!\s*(?:false\b|\d))`, String.raw`\bonly\s*:\s*(?:true\b|['"\x60])`, String.raw`\b${RUNNER}\([^{]{0,300}\{[^}]{0,200}\b(?:skip|only|todo)\s*[,}]`,
  String.raw`\bpytest\.mark\.(?:skip|skipif|xfail)\b`, String.raw`@(?:unittest\.(?:skip|expectedFailure)|Disabled|Ignore)`, String.raw`\bpytest\.skip\(`,
  String.raw`\bself\.skipTest\(`, String.raw`\braise\s+(?:unittest\.)?SkipTest\b`, String.raw`\bt\.Skip(?:f|Now)?\(`, String.raw`#\[ignore`, String.raw`\[Ignore|\bSkip\s*=\s*"`, String.raw`\bXCTSkip`,
].join('|'));

const CONTROL = /[\0-\x1f\x7f-\x9f\u2028\u2029]/g; // with the two line ends that JSON does not escape
const escaped = (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`;
const shown = (path) => (path.search(CONTROL) >= 0 ? JSON.stringify(path).replace(CONTROL, escaped) : path);
const cut = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);
/** At most `max` lines and PART_MAX characters of a list, then the number of the other ones. */
const list = (items, max, more, none = '- none') => {
  if (items.length === 0) return none;
  const out = [];
  for (let size = 0; out.length < Math.min(items.length, max); out.push(`- ${items[out.length]}`)) if ((size += items[out.length].length + 3) > PART_MAX && out.length > 0) break;
  return [...out, ...(items.length > out.length ? [`- and ${items.length - out.length} more ${more}`] : [])].join('\n');
};

/** The added lines of `git diff -U0`: `{path, line, text}`. */
function* addedLines(diff) {
  let path; let line = 0; let left = 0;
  for (const l of diff.split('\n')) {
    if (left > 0 && l.startsWith('+')) { yield { path, line, text: l.slice(1) }; line += 1; left -= 1; continue; }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(l);
    if (hunk !== null) { line = Number(hunk[1]); left = Number(hunk[2] ?? 1); } else if (left === 0 && l.startsWith('+++ ')) path = l.slice(4).replace(/\t$/, '');
  }
}

/** The text for the verifier. `git(args)` runs git in the top folder of the repository `root` and answers `{code, stdout,
 * stderr, truncated, timedOut}`; `read(path)` answers the bytes of a regular file inside the chat's folder, else undefined;
 * `secret(path)` is true for a file whose text is never read; `exclude` are the pathspecs that git leaves out; `at` is the
 * time (ms) when the goal started. What it could not read is named, so that an empty list is no proof. */
export async function goalEvidence({ git, read, parseNumstat, secret = () => false, exclude = [] }, root, at) {
  let short = false; // git gave only a part of its answer
  const out = async (args) => { const r = await git(args); short ||= r.truncated === true; return r.code === 0 && !r.timedOut ? r.stdout : undefined; };
  const paths = ['--', '.', ...exclude];
  const now = (await out(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']))?.trim();
  // The reflog knows the commit of this working tree at that time. When it starts later (a new worktree), git answers its
  // oldest commit with a warning.
  const past = Number.isFinite(at) && at > 1e11 ? await git(['rev-parse', '--verify', `HEAD@{${Math.floor(at / 1000)} +0000}`]) : undefined;
  const start = past?.code === 0 ? past.stdout.trim() : undefined;
  const base = start ?? now;
  const head = start === undefined ? 'The commit at the start of the goal is not known, so only the changes without a commit are here.'
    : `Compared with commit ${start.slice(0, 8)}, ${/only goes back to/.test(past.stderr) ? 'the oldest known commit of this working tree (the tree is newer than the goal)' : 'the commit at the start of the goal'}. A merge, a pull or another branch can add changes of other work.`;

  const diff = ['-c', 'core.quotePath=false', 'diff', '--no-ext-diff', '--no-textconv', '-M'];
  const [stat, gone, others] = await Promise.all([
    base === undefined ? '' : out([...diff, '--numstat', '-z', base, ...paths]),
    base === undefined ? '' : out([...diff, '--name-only', '-z', '--diff-filter=D', base, ...paths]),
    out(['ls-files', '-z', '--others', '--exclude-standard', ...paths]),
  ]);
  if (stat === undefined || gone === undefined || others === undefined) return `${head}\n(git could not list the changes)`;

  const deleted = new Set(gone.split('\0').filter(Boolean));
  const files = parseNumstat(stat).map((f) => ({ ...f, state: deleted.has(f.path) ? 'deleted' : f.from === undefined ? '' : `from ${shown(f.from)}` }));
  const skips = [];
  let unread = 0; // test files whose lines it did not read
  const see = (path, line, text) => { if (SKIP.test(text)) skips.push(`${shown(path)}:${line}: ${cut(text.trim(), 160).replace(CONTROL, escaped)}`); };
  const tests = files.filter((f) => f.state !== 'deleted' && !f.binary && testPath(f.path));
  const changed = tests.filter((f) => !secret(f.path) && !(f.from !== undefined && secret(f.from))).slice(0, TESTS_MAX);
  unread += tests.length - changed.length;
  const partial = short;
  short = false;
  if (changed.length > 0) {
    const text = await out([...diff, '--no-color', '--no-prefix', '-U0', base, '--', ...changed.flatMap((f) => (f.from === undefined ? [f.path] : [f.from, f.path])).map((p) => `:(literal)${p}`)]);
    if (text === undefined) unread += changed.length;
    for (const l of addedLines(text ?? '')) see(l.path, l.line, l.text);
  }
  const untracked = others.split('\0').filter(Boolean).sort((a, b) => Number(testPath(b)) - Number(testPath(a)));
  for (const [i, path] of untracked.entries()) {
    const text = i < NEW_MAX && !secret(path) ? (await read(join(root, path)))?.toString('utf8') : undefined;
    const lines = text === undefined || text.includes('\0') ? undefined : text.replace(/\n$/, '').split('\n');
    files.push({ path, state: 'new, no commit', added: text === '' ? 0 : lines?.length, deleted: 0 });
    if (lines !== undefined && testPath(path)) lines.forEach((l, k) => see(path, k + 1, l));
    else if (text === undefined && testPath(path)) unread += 1;
  }

  const gaps = [...(unread > 0 ? [`the lines of ${unread} test file(s)`] : []), ...(short ? ['the end of the difference of the test files (it is too long)'] : []), ...(partial ? ['the end of the file list (it is too long)'] : [])];
  const lost = files.filter((f) => (f.state === 'deleted' ? testPath(f.path) : f.from !== undefined && testPath(f.from) && !testPath(f.path)));
  const row = (f) => `${shown(f.path)}${f.binary ? ' (binary)' : f.added === undefined ? '' : ` +${f.added} -${f.deleted}`}${f.state === '' ? '' : ` (${f.state})`}`;
  const ordered = [...files].sort((a, b) => Number(testPath(b.path)) - Number(testPath(a.path)) || (a.path < b.path ? -1 : 1));
  return [head, ...(gaps.length > 0 ? [`Not read: ${gaps.join('; ')}. A deleted test or a skipped test can be there.`] : []),
    `Deleted test files:\n${list(lost.map(row), LINES_MAX, 'files', partial ? '- none in the part of the list that was read' : undefined)}`,
    `New lines in test files that skip a test or run only some tests:\n${list(skips, LINES_MAX, 'lines', gaps.length > 0 ? '- none in the lines that were read' : undefined)}`,
    `Changed files (${files.length}; +added -deleted lines, test files first):\n${list(ordered.map(row), FILES_MAX, 'files')}`].join('\n');
}
