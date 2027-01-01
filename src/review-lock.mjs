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
// Each repository has its own result: that of the folder in which the reviewer ran. While a finding is open, a merge that
// GitHub makes (`gh pr merge`) stays refused, and a push is free when it brings main no commit and takes none out of it.
// shortcut: a chat whose reviews all passed is free in each repository, because a reviewer can read another one than its own.
// The results are also on disk (review-results.mjs), so a restart of dsh keeps them. While a review of a chat runs, the file
// has no pass of this chat: when dsh stops in the middle of a review, no older pass opens the merge.
// A quit of dsh stops the reviewer first, so the run ends as "aborted". A run that did not complete, or whose folder the lock
// could not compare, is a failure only in this dsh. The file gets no pass of the chat and keeps its older finding or failure:
// after a restart, the merge needs a new review, as before the results were on disk.
import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { changedAfter, projectOf, repoAt, reviewedState } from './review-fix.mjs';
import { reviewResults } from './review-results.mjs';

export const REVIEW_LOCK_PATH = '/api/composer-plus.review-lock';
export const REVIEW_CLEAN = 'İncelenen kapsamda doğrulanmış bulgu yok.';
const REVIEW_CLEAN_EN = 'No verified findings in the reviewed scope.';
const INCOMPLETE = /İnceleme tamamlanamadı\s*:|İnceleme tamamlanamadı\b/;
const SAME = String.raw`(?:(?![.!?](?:\s|$)).)*`; // the rest of a sentence ("a.js" does not end one)
/** Other words for an incomplete review. They count only next to a count line, and only when the sentence is about the review
 * or about what the reviewer could not read: "The earlier fix was incomplete." is about the code. */
const INCOMPLETE_TALLY = new RegExp([
  String.raw`\breview\b${SAME}\b(?:incomplete|unfinished|partial(?:ly)?|unable to)\b`, String.raw`\b(?:incomplete|unfinished|partial)\s+(?:code\s+)?review\b`,
  String.raw`\breview\b${SAME}(?:not|n['’]t)\s+(?:be\s+)?(?:fully\s+)?(?:complete|finish|done)`,
  String.raw`\bI\b${SAME}(?:\bnot|n['’]t|\bunable to)\s+(?:able to\s+)?(?:fully\s+)?(?:complete|finish|review|read|open|access|see)\b`,
  String.raw`[İi]ncele${SAME}(?:tamamla(?:nama|nma|yama)|bit(?:me|ireme)|(?:eksik|yarım)\s+kal)[dm]`, String.raw`(?:okuyama|açama|göreme|inceleyeme|erişeme)[dm]`].join('|'), 'iu');
// review-guard: one finding per line: [P-Level] File:Line - `Snippet` - explanation.
const FINDING_LINE = /^\[P[0-4]\]\s+\S.*?\s+-\s+`[^`]+`\s+-\s+\S/;
/** A role is a reviewer when it ends with the word (`review-lock-reviewer`, `reviewer-2`), not when it only has it (`review-lock-docs`). */
const REVIEWER_ROLE_RE = /(?<!\p{L})(?:review(?:er|[-_ ]?guard)?|inceleme(?:ci)?|denetim(?:ci|i)?|denetçi)(?:[\s_-]+(?:sub)?agent)?(?:[\s_#-]*\d+|[\s_-]+[a-z])?\s*$/iu;
const NON_REVIEWER_ROLE_RE = /\b(?:worker|coder|builder|research|explorer|planner|browser|fixer|implementer)\b/i;
/** The names of a review in a task. A file (`test/review-guard.test.mjs`) and a longer name (`review-guard-docs`) are none. */
const REVIEW_NAME = /(?<![\w-])(?:review-guard(?!\.\w|-\w)|code review(?!\p{L})|review (?:the )?(?:final )?diff(?!\p{L}))|(?<!\p{L})(?:diff(?:['’](?:i|ini))?\s+incele(?!me(?!si))|inceleme(?:ci|yi)?\s+(?:yap|çalıştır)(?!\p{L}))/giu;
// A sentence can also only speak about a review. Only the clause of the name counts: "Edit no file and review the diff." asks
// for one. A comma does not end the clause of a list with "or" ("Do not commit, push or run a code review.").
const CLAUSE = /^.*(?:\b(?:and|while|then|but|when|so|because|before|after|until|unless)\b|[:;(]|,(?!.*\bor\b))/is;
const NAME_SPAN = 300; // characters before and after the name that can belong to its clause
const ARTICLES = '(?:(?:the|this|that|an?|your|each|its|one|first|last|final|previous|earlier|rounds?|of)\\s+)*$';
/** Before the name: the time after or before a review, something that it gave, or the merge line of a chat that starts its own
 * reviewer ("Before any merge …: run review-guard", "Give it the goal, … and the review-guard skill"). */
const ABOUT_BEFORE = new RegExp(String.raw`\bbefore any merge\b|\b(?:give|tell|ask)\s+(?:it|him|her|them|the\s+(?:reviewer|(?:sub)?agent))\b|\b(?:(?:after|until|before|since|during)|(?:findings?|bugs?|results?|reports?|comments?|output|came|comes?|found|reported|given|gave|raised)\s+(?:of|from|by|in))\s+${ARTICLES}`, 'i');
/** In the clause before the name: a correction, a "do not", or another agent that does it. */
const ABOUT_CLAUSE = [/^\W*(?:\d+\W+)?(?:(?:please|now|first|next|also|you must|you should)\s+)*(?:fix|correct|repair|resolve|address|implement|update|rename|document)\b/i,
  /\b(?:not|never|don['’]t|cannot|can['’]t)\s+(?!forget\b)(?:[\w,'’/-]+\s+){0,8}$/i, /\bno need to\s+(?:[\w-]+\s+){0,4}$/i,
  /\b(?:no|without)\s+(?:(?:an?|any|the|another|second|third|new|further|more|extra|other|later|separate)\s+)*$/i,
  /(?<!\b(?:you|this|it|task|goal|job)\s)\b(?:will|must|should|shall|can|may|runs|ran|did|does|started|has|had)\s+(?!you\b)(?:[\w-]+\s+){0,4}$/i];
/** After the name: what the review gives or gave ("review-guard reported …", "The review-guard round is closed"). */
const ABOUT_AFTER = /^["'`*)]{0,4}(?:['’]\p{L}+)?\s*(?:(?:round|run|reviewer|tur\p{L}*|pass|skill|(?:sub)?agent)\s+(?:#?\d+\s+)?)?(?:P[0-4]\s+)?(?:findings?|bulgu\S*|comments?|results?|reports?|reported|gives?|gave|finds?|found|says?|said|runs|ran|passe[sd]|ends?|ended|is|was|has|had|came)(?!\p{L})/iu;
/** Turkish has the "do not", the past and the "after" behind the name (çalıştırma, çalıştırıldı, turundan sonra). */
const ABOUT_AFTER_TR = /(?<!\p{L})(?:çalıştır|yap|başlat|uygula|kullan)(?:m[ae](?!l)|[ıi]l(?!s|m[ae]l)|[dt][ıi]|m[ıi]ş|[ae]cak)|^['’\p{L}]*\s*(?:tur\p{L}*\s+)?(?:bittikten\s+)?(?:sonra|bitti|bitince|kapandı|tamamlandı)/iu;
const HARNESS_USER_PREFIX = /^(?:<|Current runtime context|Time sampled|Task discipline:|Composer Plus:|\[Composer Plus)/;
const FINDING = 'blocking-findings'; // the status of a review with an open P0-P2 finding
const errorText = (error) => String(error?.message ?? error).slice(0, 200);
// Tools that dispatch or talk to other agents; their own calls are observed on the child agents instead.
const ORCHESTRATION = new Set(['subagent', 'subagent_fork', 'workflow', 'send_message', 'list_agents', 'interrupt_agent', 'chat_send', 'chat_new', 'chat_stop', 'chat_archive', 'list_subagent_models', 'wait_agent', 'wait_agents', 'wait_threads']);

/** Text of a subagent result's content blocks (or a plain string). */
export function blocksText(blocks) {
  if (typeof blocks === 'string') return blocks;
  if (!Array.isArray(blocks)) return '';
  return blocks.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
}

const LEVEL = String.raw`[\[(]?P[0-4][\])]?`;
const LEVELS = new RegExp(String.raw`${LEVEL}(?:\s*(?:[-–/,&+]|and|or|to|ve|veya|ile)\s*${LEVEL})*(?![\p{L}\d])`, 'iuy');
/** What can stand before the level in a line: marks, a number, a name (F1, Finding 1, Severity) or the file. */
const BEFORE_LEVEL = /[-•+>#~()[\]\s:–—.,]+|\d{1,3}(?=[\s.):-])|(?:finding|bulgu|issue|item|severity|level|priority|seviye|öncelik)(?!\p{L})|[a-z]{1,2}-?\d{1,3}(?=[\s.):\]-])|[\w@./\\~-]+\.\w{1,8}(?::\d+(?:[-:]\d+)?)?(?=[\s:])/iuy;
const COUNT = /P([0-4])[\])]?\s{0,9}[:=×x]?\s{0,9}(\d{1,3})(?![\w.:/])|(?<![\w.:/])(\d{1,3})\s{0,9}[×x]?\s{0,9}[[(]?P([0-4])(?!\w)[\])]?/gi;
const NOTHING = /^[^\p{L}\p{N}]*(?:none|no|yok|nil|zero|sıfır|hiç|temiz|clean|n\/?a|0+|(?:no|0|zero)\s+(?:(?:open|new|blocking|verified|confirmed|other|P[0-4](?:[-/]P[0-4])*)\s+)*(?:findings?|issues?|bugs?|problems?)(?:\s+(?:found|reported))?(?:\s+in\s+(?:the|this)\s+(?:reviewed\s+)?(?:scope|range|diff|branch|change))?|(?:hiç\s+)?bulgu\s+(?:yok|bulunmadı))[^\p{L}\p{N}]*$/iu;
const FINDINGS_WORD = /^[^\p{L}\p{N}]*(?:(?:findings?|issues?|bulgu(?:lar|su)?)(?!\p{L}))?[^\p{L}\p{N}]*/iu;
/** A sentence about a level without brackets ("P2 fixes need a test.") is no finding, unless it names a line of a file. */
const ABOUT_LEVEL = /^\s+(?:(?:fix(?:es)?|corrections?|tests?|levels?|rules?|düzeltme\p{L}*|is|are|means?|blocks?|needs?|must)(?!\p{L})|(?:findings?|issues?|bulgu\p{L}*)\s+\p{L})(?!.*\.\w+:\d)/iu;
const levelsOf = (text) => [...text.matchAll(/P([0-4])/gi)].map((m) => Number(m[1]));
const blocks = (levels) => levels.some((level) => level <= 2);
const isClean = (line) => line === REVIEW_CLEAN || line === REVIEW_CLEAN.replace(/\.$/, '') || line === REVIEW_CLEAN_EN || line === REVIEW_CLEAN_EN.replace(/\.$/, '') || /^Verdict:\s*ready\.?$/i.test(line);
const TALLY_WORD = String.raw`(?:results?|summary|counts?|findings?|verdict|final|review|open|total|by|severity|[İi]nceleme|sonu[çc]\p{L}*|özet\p{L}*|açık|toplam|bulgu\p{L}*|say[ıi]\p{L}*)`;
const TALLIES = [String.raw`P[0-4]\s*[:=]?\s*\d{1,3}`, String.raw`\d{1,3}\s*[×x]?\s*P[0-4]`].map((item) => new RegExp(
  String.raw`^(?:[-•+]\s*)?(?:(?:${TALLY_WORD}\s+)*${TALLY_WORD}\s*:\s*)?${item}(?:(?:\s*[,;/·]\s*|\s+)(?:(?:and|ve)\s+)?${item}){4}(?:\s+(?:findings?|bulgu))?\s*\.?$`, 'iu'));
/** The [level, number] pairs of a line that has the number of findings of each level P0 to P4 one time and nothing else, or
 * undefined. A doubtful number ("0?", "0-2"), a quote and an unknown name in front ("Expected form:") make it unclear. */
function tallyOf(raw) {
  const line = raw.replace(/[*_`|()[\]]/g, ' ').trim();
  if (!TALLIES.some((re) => re.test(line))) return undefined;
  const levels = levelsOf(line); const numbers = line.replace(/P[0-4]/gi, ' ').match(/\d+/g);
  return new Set(levels).size === 5 ? levels.map((level, i) => [level, Number(numbers[i])]) : undefined;
}

/** The level at the start of a line and the text after it, or undefined. */
function levelAt(line) {
  for (let at = 0; ;) {
    LEVELS.lastIndex = at;
    const level = LEVELS.exec(line);
    if (level !== null) return { levels: levelsOf(level[0]), marked: /[\[(]/.test(level[0]), rest: line.slice(LEVELS.lastIndex) };
    BEFORE_LEVEL.lastIndex = at;
    if (BEFORE_LEVEL.exec(line) === null) return undefined;
    at = BEFORE_LEVEL.lastIndex;
  }
}
/** The counts of a line that has only levels and counts (`P0: 0, P1: 2`, `Summary: 0 P0, 2 P1`), or undefined. */
function countsOf(text) {
  const line = text.replace(/\s*\.$/, ''); // "P2: 0." is a count too
  const counts = [...line.matchAll(COUNT)].map((m) => [Number(m[1] ?? m[4]), Number(m[2] ?? m[3])]);
  return counts.length === 0 || /\p{L}/u.test(line.replace(COUNT, '').replace(/^[^\p{L}]*[\p{L}\s]{1,30}:/u, '').replace(/(?<!\p{L})(?:and|ve|open|findings?|issues?|bulgu(?:lar|su)?)(?!\p{L})/giu, '')) ? undefined : counts;
}
/** How many lines report an open P0-P2 finding, in each form that a reviewer uses. An empty heading (`### [P1]`), "None" and a
 * zero report none. A heading counts when a text without a level of its own follows it. */
function blockingLines(lines) {
  let count = 0; let heading = false; let columns;
  for (const raw of lines) {
    const line = raw.replace(/[*_`]/g, '');
    if (!/[\p{L}\p{N}]/u.test(line)) continue; // the line below a table head
    if (line.startsWith('|')) {
      const cells = line.replace(/^\||\|\s*$/g, '').split('|').map((cell) => cell.trim());
      const at = cells.flatMap((cell, i) => (new RegExp(`^${LEVEL}$`, 'i').test(cell) ? [i] : []));
      if (at.length > 1) { columns = cells.map((cell, i) => at.includes(i) && blocks(levelsOf(cell))); heading = false; continue; }
      if (at.length === 0 && columns !== undefined) { if (cells.some((cell, i) => columns[i] && cell !== '' && !NOTHING.test(cell))) count += 1; continue; }
      if (at.length === 1) {
        const after = cells.slice(at[0] + 1).filter(Boolean); const text = after.length > 0 ? after : cells.slice(0, at[0]).filter(Boolean);
        if (blocks(levelsOf(cells[at[0]])) && text.some((cell) => /[\p{L}\p{N}]/u.test(cell) && !NOTHING.test(cell))) count += 1;
        heading = false; continue;
      }
    } else columns = undefined;
    const counts = countsOf(line);
    if (counts !== undefined) { if (counts.some(([level, n]) => level <= 2 && n > 0)) count += 1; heading = false; continue; }
    const found = levelAt(line);
    if (found === undefined) { if (heading && !line.startsWith('#') && !NOTHING.test(line) && !isClean(raw)) count += 1; heading = false; continue; }
    const text = found.rest.replace(FINDINGS_WORD, '');
    heading = text === '' && blocks(found.levels);
    if (text !== '' && blocks(found.levels) && !NOTHING.test(text) && (found.marked || !ABOUT_LEVEL.test(found.rest))) count += 1;
  }
  return count;
}

/** 'clean' (review-guard no-findings sentence), 'findings' (minor P3/P4 findings), 'blocking-findings' (open P0-P2
 * findings that block merge into main), 'no-verdict' or 'ambiguous'. A line with the count of each level decides only when no
 * finding line and no clean sentence does. */
export function classifyVerdict(value) {
  const text = blocksText(value).replace(/\r\n/g, '\n').trim();
  if (text === '') return { kind: 'no-verdict', reason: 'empty' };
  if (INCOMPLETE.test(text)) return { kind: 'no-verdict', reason: 'incomplete' };
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const clean = lines.filter(isClean).length;
  const findings = lines.filter((l) => FINDING_LINE.test(l)).length;
  const blocking = blockingLines(lines);
  if (clean > 0 && (findings > 0 || blocking > 0)) return { kind: 'ambiguous', reason: 'conflicting' };
  if (clean === 1) return { kind: 'clean' };
  if (clean > 1) return { kind: 'ambiguous', reason: 'repeated' };
  if (blocking > 0) return { kind: 'blocking-findings', count: blocking };
  if (findings > 0) return { kind: 'findings' };
  const tallies = lines.map(tallyOf).filter(Boolean);
  if (tallies.length > 0 && INCOMPLETE_TALLY.test(text)) return { kind: 'no-verdict', reason: 'incomplete' };
  if (tallies.length > 0 && tallies.flat().every(([level, n]) => level > 2 || n === 0)) return { kind: tallies.flat().some(([, n]) => n > 0) ? 'findings' : 'clean' };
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
  return { pass: false, status: 'ambiguous', reason: 'the reviewer gave an ambiguous verdict: the lock accepts finding lines, one clean sentence, or a line with the count of each level P0 to P4' };
}

const texts = (...values) => values.filter((v) => typeof v === 'string' && v.trim() !== '');
/** True when a task text asks for a review. "Auto review" is another gate. A sentence that only speaks about one does not count. */
export const reviewTask = (text) => text.replace(/\bauto[\s-]+review\b/gi, ' ').replaceAll('İ', 'i').split(/(?<=[.!?;])\s+|\n+/).some((sentence) => [...sentence.matchAll(REVIEW_NAME)].some((name) => {
  const end = name.index + name[0].length;
  const before = sentence.slice(Math.max(0, name.index - NAME_SPAN), name.index);
  const after = sentence.slice(end, end + NAME_SPAN);
  const clause = before.replace(CLAUSE, '');
  return !ABOUT_BEFORE.test(before) && !ABOUT_CLAUSE.some((re) => re.test(clause)) && !ABOUT_AFTER.test(after)
    && !ABOUT_AFTER_TR.test(after.split(/[,;:]|\sve\s/)[0]); // "review-guard turu yap, dosya değiştirme" is a review
}));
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
    if (roles.some((r) => REVIEWER_ROLE_RE.test(r) && !/\bfix|\bcorrect|düzelt/i.test(r))) return true; // "fix-review" is no role: the task decides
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
  if (w.includes(':')) w = w.slice(w.lastIndexOf(':') + 1);
  w = w.replace(/^(?:refs\/)?heads\//, '');
  if (w === 'HEAD' || w === '@') return branch;
  return w;
}

/** Programs that take the words after them as data: `echo git push origin :main` pushes nothing. */
const DATA = new Set(['echo', 'printf', 'grep', 'rg', 'ssh', 'gh']);
/** The git command of a simple command, also behind another program (`timeout 9 git push`, `A=1 git push`). */
const wrappedGit = (words) => { const k = words.findIndex((w) => baseName(w) === 'git'); return k < 0 || DATA.has(baseName(words[0])) ? undefined : gitSubcommand(words.slice(k)); };
/** What a push does to main besides new commits: true when it deletes main (`:main`, `--delete main`, `--mirror`), else the
 * forced pushes to main as [commit, main on the remote]. Such a push can take commits out. git itself refuses it without force. */
export function pushLoss(call, branch) {
  const has = (long, short) => call.args.some((w) => w === long || w.startsWith(`${long}=`) || (short !== undefined && new RegExp(`^-[a-np-z]*${short}`).test(w)));
  if ((call.sub !== 'push' && call.sub !== 'send-pack') || (has('--dry-run', 'n') && !has('--no-dry-run'))) return [];
  if (has('--mirror')) return true;
  const [remote = 'origin', ...refs] = pushArgs(call.args);
  const drops = has('--delete', 'd');
  const toMain = refs.filter((w) => isMain(pushDestination(w, branch)));
  if (toMain.some((w) => drops || /^\+?:./.test(w))) return true;
  const forced = has('--force', 'f') || has('--force-with-lease');
  const out = toMain.filter((w) => forced || w.startsWith('+')).map((w) => [w.replace(/^\+/, '').split(':')[0], `refs/remotes/${remote}/${pushDestination(w, branch)}`]);
  if (forced && (has('--all') || has('--branches') || refs.includes(':'))) out.push(['refs/heads/main', `refs/remotes/${remote}/main`]);
  if (forced && refs.length === 0 && isMain(branch) && !has('--tags')) out.push(['HEAD', `refs/remotes/${remote}/${branch}`]);
  return out;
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
  const log = (text) => ctx.logger?.warn?.(`dsh-composer-plus: ${text}`);
  const disk = reviewResults(join(dir, 'review-lock-results.json'), (text) => log(`review lock: ${text}`));
  const saved = Promise.all([readSwitch(storeFile), disk.load()]).then(([v, chats]) => {
    on = v;
    for (const [id, list] of chats) reviews.set(id, new Map(list.map((result) => [result.repo, result])));
  });
  let writeQueue = Promise.resolve();
  const setOn = (value) => { const done = writeQueue.then(async () => { await writeSwitch(storeFile, value); on = value; }); writeQueue = done.catch(() => {}); return done; };

  const agents = () => { try { return get?.('agents'); } catch { return undefined; } };
  const parents = new Map(); // child id -> direct parent id (from subagent/start; covers a child whose header lacks it)
  const runs = new Map(); // runId -> run of a reviewer subagent, from its start until its result is recorded
  // root chat id -> git folder of the repository -> result of its ended runs there: a failure stays, else the newest pass.
  // The key '' is a run whose repository is not known: its failure counts for each repository.
  const reviews = new Map();
  let saving = Promise.resolve();
  const passed = (rootId) => [...reviews.get(rootId)?.values() ?? []].some((r) => r.pass);
  /** The result of a repository after one more run: a failure stays, and a pass does not clear an open finding. */
  const joined = (earlier, result) => (earlier?.pass === false && (earlier.status !== FINDING || result.pass) ? { ...earlier, blockedBy: 'an earlier review run of this chat' } : result);
  /** What the file keeps of a result. `cut`: a run without a result is part of it, and `kept` is what the other runs gave. */
  const lasting = (result) => (result?.cut ? result.kept : result);
  /** Writes the results of one chat as they are when its turn comes, without the passes while a review of the chat runs. */
  const save = (rootId) => {
    saving = saving.then(() => {
      const results = [...reviews.get(rootId)?.values() ?? []];
      const open = results.some((r) => r.cut) || [...runs.values()].some((run) => run.rootId === rootId && run.open);
      return disk.put(rootId, results.map(lasting).filter((r) => r !== undefined && !(open && r.pass)));
    }).catch((error) => log(`review lock: could not save the results: ${errorText(error)}`));
    return saving;
  };
  /** Waits for the results of the runs that ended (of one chat, or of all chats). A run that did not end is not awaited. */
  const settle = async (rootId) => { await Promise.allSettled([...runs.values()].filter((run) => rootId === undefined || run.rootId === rootId).map((run) => run.finish)); await saving; };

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
    if (run.review === false) { run.skip = true; runs.delete(run.runId); if (run.open && passed(run.rootId)) void save(run.rootId); }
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
    // `open`: the run counts, and its result is not recorded yet.
    const run = { runId: info.runId, childId: info.id, rootId, cwd, info, header, review, repo: '', realFolder: undefined, before: undefined, startError: undefined, contaminated: false, skip: false, open: false, finish: undefined };
    runs.set(info.runId, run);
    run.ready = saved.then(async () => {
      if (!on || !lockOf(rootId)) { run.skip = true; return; }
      run.open = true;
      const marked = passed(rootId) ? save(rootId) : undefined;
      try {
        if (!cwd) throw new Error('the reviewer folder is unknown');
        run.realFolder = await realpath(cwd).catch(() => undefined);
        run.repo = await repoAt(runGit, cwd).catch(() => '');
        const before = await snapshots.snapshot(run.childId, cwd, 0);
        if (typeof before !== 'string' || before === '') throw new Error('the folder is not a git repository');
        run.before = before;
      } catch (error) { run.startError = String(error?.message ?? error); }
      await marked;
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
        let outcome; let compared = false; // the lock has both tree ids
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
          compared = true;
          if (failed) {
            outcome = { pass: false, status: 'reviewer-failed', reason: 'the reviewer run did not complete' };
          } else {
            outcome = reviewOutcome({ before: run.before, after, verdict, contaminated: run.contaminated });
            // Without the state, the finding stays open: openFinding reads the state again.
            if (outcome.status === FINDING) await state.then((value) => { outcome.state = value; }, (error) => { outcome.unread = errorText(error); });
          }
        } catch (error) {
          outcome = { pass: false, status: 'snapshot-error', reason: `the folder snapshot failed: ${String(error?.message ?? error)}` };
        }
        const result = { ...outcome, runId: run.runId, childId: run.childId, repo: run.repo, cwd: run.cwd };
        const cut = !compared || (info.stopReason !== 'completed' && ['reviewer-failed', 'no-verdict'].includes(outcome.status));
        // Read at the end, not at the start: a parallel run that failed meanwhile must block too.
        // A failure stays, and a clean run does not clear an open P0-P2 finding: only a file change after it does (check).
        // A new failure or a new finding takes the place of an open finding, so the newest finding needs a change after it.
        const results = reviews.get(run.rootId) ?? new Map();
        const earlier = results.get(run.repo);
        const now = joined(earlier, result);
        if (cut || earlier?.cut) Object.assign(now, { cut: true, kept: cut ? lasting(earlier) : joined(lasting(earlier), result) });
        reviews.set(run.rootId, results.set(run.repo, now));
        log(`review lock ${run.rootId}: ${now.status}`);
        run.open = false;
        await save(run.rootId);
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
    let dir = cwd; let overridden; let commands; let moved = false; // an earlier command took main to another commit
    const seen = {};
    try { commands = host.shellCommands(text, pwsh, 0, false, seen); } catch { return [{ sub: 'unreadable', lost: true }]; }
    for (const words of commands) {
      const prog = baseName(words[0] ?? '');
      if (['cd', 'pushd', 'chdir', 'set-location', 'sl'].includes(prog)) {
        const target = words.slice(1).find((w) => !w.startsWith('-') && w !== '--');
        if (typeof target === 'string' && target !== '') { dir = resolve(dir, target); overridden = undefined; }
        continue;
      }
      if (prog === 'gh' && words[1] === 'pr' && words[2] === 'merge') { found.push({ sub: 'gh-pr-merge', dir }); continue; }
      const own = gitSubcommand(words); const call = own ?? wrappedGit(words);
      if (!call) continue;
      const at = call.dir ? resolve(dir, call.dir) : dir;
      if (call.sub === 'reset') { moved = true; continue; }
      if (call.sub === 'checkout' || call.sub === 'switch') {
        const bi = call.args.findIndex((w) => ['-b', '-B', '-c', '-C', '--create', '--force-create'].includes(w));
        if (bi >= 0 && call.args[bi + 1]) { overridden = call.args[bi + 1]; moved ||= isMain(overridden); }
        else if (call.args.some((w) => isMain(w))) overridden = 'main';
        dir = at;
        continue;
      }
      if ((call.sub === 'merge' && mergeCall(call)) || call.sub === 'push' || call.sub === 'send-pack') {
        const branch = overridden ?? await branchAt(at, signal, cache);
        const intoMain = call.sub !== 'merge' && call.args.some((w) => isMain(pushDestination(w, branch)));
        const loss = pushLoss(call, branch); const loses = loss === true || loss.length > 0;
        if (loses || (own !== undefined && (targetsMain(call, branch) || intoMain))) found.push({ sub: call.sub === 'merge' ? 'merge' : 'push', dir: at, loss: loses && moved ? true : loss });
      }
    }
    if (found.length === 0 && (seen.odd === true || seen.over === true)) {
      const dynamicGit = seen.text === true || commands.some((ws) => ws.some((w) => baseName(w) === 'git' || baseName(w) === 'gh') && ws.some((w) => /\$|\u0000/.test(w)));
      if (dynamicGit) return [{ sub: 'unreadable', lost: true }];
    }
    return found;
  };

  // The deny reason must reach the model. Cancelling the agent here aborts the turn before dsh sends the tool result,
  // so the model never reads the reason. The model receives the deny, tells the user the reason and ends its turn.
  const stop = (reason) => ({ kind: 'deny', reason });
  const END = 'Tell the user this reason and end the turn.';

  /** True when a push deletes main or can take commits out of it. A main on the remote that git does not know counts too. */
  const losesMain = async ({ loss = [], dir }, signal) => {
    if (loss === true) return true;
    for (const [commit, remote] of loss) if ((await runGit(dir, ['merge-base', '--is-ancestor', remote, commit], signal)).code !== 0) return true;
    return false;
  };
  /** Why a command must not run in the repository `repo` while a P0-P2 finding of the review `rec` is open, or undefined.
   * `targets` and `changes` are the two readings of the command there: each new state of main must have a file change from
   * after the review. `rec` undefined: this repository has no review, and `other` is the open one of another repository. */
  const openFinding = async (rootId, rec, other, repo, { targets, changes }, signal) => {
    const { reason } = rec ?? other;
    const unread = changes.find((c) => c.refuse !== undefined)?.refuse ?? (targets.some((t) => t.sub === 'unreadable' || t.sub === 'gh-pr-merge') ? 'It cannot read what this command puts on main. Write one plain git merge or git push in each call.' : undefined);
    if (unread !== undefined) return `${reason}. ${unread}`;
    for (const target of targets) if (await losesMain(target, signal)) return `${reason}. This push deletes main or takes commits out of it. ${END}`;
    if (changes.length === 0) return undefined; // nothing new for main: an update from origin/main, tags, a push that is up to date
    if (rec !== undefined && rec.state === undefined) {
      try {
        const state = await reviewedState({ runGit, worktrees, cwd: rec.repo === '' ? rec.cwd : changes[0].dir, signal }); // the folder of the reviewer can be gone
        rec.state ??= state;
        await save(rootId);
      } catch { return `${reason}. The lock could not read the repository at the end of that review (${rec.unread}). Run this command again. ${END}`; }
    }
    if (rec?.state.repo !== repo) return `${reason}. That review was in another repository, so it does not count for this one. ${END}`;
    for (const change of changes) {
      let changed;
      try { changed = await changedAfter({ runGit, state: rec.state, change, signal }); } catch (error) { return `${reason}. The lock could not read what changed after that review (${errorText(error)}). ${END}`; }
      if (!changed) {
        const late = rec.unread === undefined ? '' : ' The lock could read the repository only now, so only a commit from after the first of these refusals counts.';
        return `${reason}, and no commit in this command changes a file after that review.${late} Correct the findings, commit the corrections, then run this command again. A merge of main into the branch, a rebase, a commit of the reviewed files and a change of only IMPLEMENTATION_PLAN.md do not count. A correction that only takes a commit out (amend, reset) needs one more commit that changes a file. A second review is not necessary.`;
      }
      let gate;
      try { gate = await testGate(projectOf(repo), change); } catch (error) { gate = `not readable (${errorText(error)})`; }
      if (gate === 'no-tests') return `${reason}. Files changed after that review, but this project has no local test command or GitHub Actions workflow, so no automated test runs on the final files. ${END}`;
      if (gate !== 'on') return `${reason}. Files changed after that review, but Test gate is ${gate === 'skipped' ? 'set to "Merge without a test" for this project' : gate}, so no test runs on the final files. A second review does not help. The user switches the test on in Settings → Composer Plus → Test gate. Only the user can change this setting. ${END}`;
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
    const results = reviews.get(rootId);
    const open = [...results?.values() ?? []].filter((r) => !r.pass);
    if (!running && results !== undefined && open.length === 0) return undefined;
    const pwsh = exec.name === 'pwsh';
    const targets = await mergeTargetsMain(text, pwsh, cwd, exec.signal);
    // Test gate's reader also sees a command behind `perl -e 'alarm 9; exec @ARGV'`, `timeout` or `env`. A command of an
    // unknown repository that it cannot read (`lost`) counts only while a finding is open.
    const changes = (await mainChanges({ text, pwsh, cwd, signal: exec.signal }).catch((error) => [{ refuse: `The lock could not read this command (${errorText(error)}).`, lost: true }]))
      .filter((c) => !c.lost || open.some((r) => r.status === FINDING));
    const first = targets[0]?.sub ?? (changes[0]?.refuse === undefined ? changes[0]?.what : 'unreadable');
    if (first === undefined) return undefined;
    const what = first === 'unreadable' ? 'unreadable git/gh merge or push command' : first === 'push' ? 'push into main' : 'merge into main';
    const head = `Composer Plus review lock: the ${what} was stopped before it ran. `;
    const tail = ` The lock does not start a second review round. ${END}`;
    if (running) return stop(`${head}The reviewer subagent is still running or its result is not recorded yet.${tail}`);
    if (!results && targets.length === 0 && changes.every((c) => c.refuse !== undefined)) return stop(head + changes[0].refuse);
    if (!results) return stop(`${head}No reviewer subagent run is recorded for this chat. A review has no result when it ran before the lock was on, when dsh stopped during it, or when the saved results are damaged, changed or gone.${tail}`);
    // Each repository of the command needs its own result. A command whose repository is not known meets each open result.
    const groups = new Map(); // git folder, or '' → what the command does there
    const add = async (name, item) => {
      const repo = item.lost ? '' : await repoAt(runGit, item.dir, exec.signal).catch(() => '');
      if (!groups.has(repo)) groups.set(repo, { targets: [], changes: [] });
      groups.get(repo)[name].push(item);
    };
    for (const target of targets) await add('targets', target);
    for (const change of changes) await add('changes', change);
    for (const [repo, group] of groups) {
      const own = repo === '' ? open : [...results].filter(([key, r]) => key === repo || (key === '' && !r.pass)).map(([, r]) => r);
      for (const rec of own.length > 0 ? own : [undefined]) {
        if (rec?.pass) continue;
        if (rec !== undefined && rec.status !== FINDING) return stop(`${head}${rec.reason ?? rec.status}${rec.blockedBy ? ` (${rec.blockedBy})` : ''}.${tail}`);
        const reason = await openFinding(rootId, rec, open[0], repo, group, exec.signal);
        if (reason !== undefined) return stop(head + reason[0].toUpperCase() + reason.slice(1));
      }
    }
    return undefined;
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
