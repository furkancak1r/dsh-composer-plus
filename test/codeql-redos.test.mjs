// CodeQL ReDoS and HTML sanitization regressions (issues #16, #18, #20).
// Each quadratic or exponential expression that was replaced by a linear pass keeps its result on normal text and
// answers a long adversarial input fast. HTML tag removal removes nested and unclosed tags and keeps a literal `<`.
import { assertFast, assertFastAsync } from './perf.mjs';
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  askAdvisor, boardSummaryFor, boardTags, branchName, cleanCompletion, cleanImproved, cleanPrediction, damonTodoItemId, dshVersion, handoffNote, includeMatcher, outageError,
  parseMemory, parseMemoryEdit, parseMemoryReview, parseStatusLines, parseVerdict, projectBrief, quoteFold, staleCandidates,
  stripImageExtensions, withExportSection,
} from '../index.js';
import { featureList, headingAnchor } from '../scripts/build-docs.mjs';
import { stripHtmlTags } from '../src/markup.mjs';
import { withoutMarks, WORDS_END, WORDS_START } from '../src/user-words.mjs';

const error = (message) => ({ kind: 'error', error: { message } });

// #16 / #20: `<think>` blocks are removed as before, in one pass rather than a lazy regular expression.
assert.equal(cleanPrediction('a<think>b<think>c</think>d'), 'ad', 'nested open tag: the first close ends the block');
assert.equal(cleanPrediction('x <think>still thinking'), 'x <think>still thinking', 'an unclosed block stays as text');
assert.equal(cleanPrediction('<think>plan</think>Answer'), 'Answer');
assert.equal(cleanCompletion('Add a', '<think>plan</think>a test'), ' test');
assert.equal(cleanImproved('<think>plan</think>\nFix it.'), 'Fix it.');
assert.deepEqual(parseVerdict('<think>plan</think>{"pass":true}'), { pass: true, missing: [], reason: '' });
assert.deepEqual(parseMemoryReview('<think>plan</think>{"changes":[{"op":"add","text":"a"}]}'), [{ op: 'add', text: 'a' }]);
assert.deepEqual(parseMemoryEdit('<think>plan</think>{"changes":[],"note":"ok"}'), { changes: [], note: 'ok' });
assert.deepEqual(boardTags('x["A","b"]y'), ['a', 'b']);
assert.deepEqual(parseStatusLines('<think>plan</think>["a"]', 1), ['a']);
assert.equal(cleanPrediction('<think>'.repeat(40000)).length, 300, 'the unclosed block stays, cut to 300 characters');
assert.deepEqual(parseStatusLines('<think>'.repeat(20000), 1), undefined, 'no JSON array');

for (const [label, fn] of [
  ['stripThink: cleanPrediction', () => cleanPrediction('<think>'.repeat(40000))],
  ['stripThink: parseStatusLines', () => parseStatusLines('<think>'.repeat(20000) + '["a"]', 1)],
]) assertFast(label, 5, fn);

// #20: the outage status parser reads a line once; `.*` used to backtrack across a long refusal message.
assert.equal(outageError(error('aiproxy API error (499): {"code":"request_cancelled"}')), 'cancelled');
assert.equal(outageError(error('aiproxy API error (499): {"code"\n:\n"request_cancelled"}')), 'cancelled', 'white space can cross lines');
assert.equal(outageError(error('line1\n(429): {"code" : "upstream_rejected"}')), 'rejected');
assert.equal(outageError(error('(500: {"x":1}\n(429: {"code":"upstream_rejected"}')), 'rejected', 'the status may start on a later line');
assert.equal(outageError(error('x 499: {"code":"request_cancelled"}')), undefined, 'a bare status names a line start or "("');
assert.equal(outageError(error('(429): { "code": "session_busy" }')), undefined, 'the prefix is exactly ": {"');
assert.equal(outageError(error('(429): {"code":"request_cancelled"}')), undefined, 'a status and code must be a pair');
assert.equal(outageError(error('(499: {'.repeat(20000))), undefined);
assert.equal(outageError(error('(429: {'.repeat(20000))), undefined);

for (const [label, fn] of [
  ['outage 499 long prefix', () => outageError(error('(499: {'.repeat(20000)))],
  ['outage 429 long prefix', () => outageError(error('(429: {'.repeat(20000)))],
]) assertFast(label, 10, fn);

// The marker lines of the user's words (src/user-words.mjs): spaces, invisible characters and Markdown marks around a
// marker, in long runs that end without one, take one pass.
const gap = ' \u00a0\u200b\t'.repeat(10000);
assert.equal(withoutMarks(`${gap}**[The${gap}user's${gap}words]**${gap}:${gap}`), '');
for (const [label, text] of [
  ['spaces only', gap], ['Markdown marks only', '*_`~>#- '.repeat(5000)], ['spaces after the bracket', `[${gap}`], ['spaces in the marker', `[End${gap}of${gap}the${gap}user's${gap}wordsx]`],
  ['spaces after the marker', `${WORDS_START}${gap}x`], ['many starts', '[The '.repeat(10000)], ['many lines', `${gap}\n`.repeat(3)], ['many short lines', ' \n'.repeat(20000)], ['many markers in one line', `${WORDS_END} `.repeat(3000) + 'x'],
]) { assert.equal(withoutMarks(text), text, label); assertFast(`marker line: ${label}`, 10, () => withoutMarks(text)); }

// #16: the memory metadata regex parsed each `key: value` pair again after a failed tail. The scan is linear.
assert.deepEqual(parseMemory('- note [a: b; c: d]').entries, [{ line: 0, text: 'note', meta: { a: 'b', c: 'd' } }]);
assert.deepEqual(parseMemory('- x [a: b;]').entries, [{ line: 0, text: 'x', meta: { a: 'b' } }]);
assert.deepEqual(parseMemory('- x [k: v; broken').entries, [{ line: 0, text: 'x [k: v; broken', meta: {} }]);
assert.deepEqual(parseMemory('- x [a: b] [c: d]').entries, [{ line: 0, text: 'x [a: b]', meta: { c: 'd' } }]);
assert.deepEqual(parseMemory('- [a: b]').entries, [], 'a line that is only metadata is stray, as before');
assert.deepEqual(parseMemory('- önek [A: X; b-c: D]').entries, [{ line: 0, text: 'önek', meta: { a: 'X', 'b-c': 'D' } }]);
assert.equal(parseMemory('- ' + '[a: '.repeat(20000)).entries.length, 1);
assertFast('memory metadata long open bracket', 5, () => parseMemory('- ' + '[a: '.repeat(20000)));

// #16: trailing characters of include patterns are cut with a backward scan, not a backtracking `/\/+$/`.
assert.equal(includeMatcher('docs/')( 'docs//', true), true);
assert.equal(includeMatcher('docs/')('docs/', false), false, 'a folder-only rule does not match the folder as a file');
assert.equal(includeMatcher('!docs/').excluded('docs//', true), true);
assert.equal(includeMatcher('!docs/').excluded('docs//', false), false);
assert.equal(includeMatcher('!x').excluded('a' + '/'.repeat(30000) + 'x', false), true, 'x at any depth is excluded');
assert.equal(includeMatcher('!x').excluded('a' + '/'.repeat(30000) + 'y', false), false, 'no rule names y');
assertFast('trailing slashes in an excluded path', 10, () => includeMatcher('!x').excluded('a' + '/'.repeat(30000) + 'y', false));

// #16: `\n*$` cut trailing newlines; the export section still removes only them.
assert.equal(withExportSection('# R\n\n\n', 'S'), '# R\n\nS\n');
assert.equal(withExportSection('\n\n', 'S'), '\n\nS\n');
assert.equal(withExportSection('# R\n \n\n', 'S'), '# R\n \n\nS\n', 'spaces stay');
assert.equal(withExportSection('\n'.repeat(30000) + 'x', 'S'), '\n'.repeat(30000) + 'x\n\nS\n');
assertFast('trailing newlines before export text', 5, () => withExportSection('\n'.repeat(30000) + 'x', 'S'));

// #16: the dsh version check rejects white space after the first number without `\S*$` backtracking.
const version = (s) => dshVersion({ DSH_CLIENT_VERSION: s }, '/nonexistent-entry-file');
assert.equal(version('1.2.3-rc.1'), '1.2.3-rc.1');
assert.equal(version('1.2.3beta'), '1.2.3beta');
for (const bad of ['1.2', '1.2.3 ', '1.2.3\n', '1.2.3a b', '1.2.3.4 ', 'v1.2.3']) assert.equal(version(bad), undefined, JSON.stringify(bad));
assert.equal(version('0.0.0' + '0'.repeat(30000) + ' '), undefined);
assertFast('dsh version with a long number and a space', 5, () => version('0.0.0' + '0'.repeat(30000) + ' '));

// #16: boardTags reads the first `[...]` with two indexes; an unclosed `[` no longer backtracks.
assert.deepEqual(boardTags('[1, null, {"a":1}]'), []);
assert.deepEqual(boardTags('[' + 'x'.repeat(50000)), []);
assertFast('board tags with an unclosed bracket', 5, () => boardTags('[' + 'x'.repeat(50000)));

// #16: image extensions come off in a backward pass. `secretImage` uses the same function.
assert.equal(stripImageExtensions('id_rsa.png.png'), 'id_rsa');
assert.equal(stripImageExtensions('photo.PNG'), 'photo');
assert.equal(stripImageExtensions('x.JpEg'), 'x');
assert.equal(stripImageExtensions('a.GIF'), 'a');
assert.equal(stripImageExtensions('a.jpg.webp.GIF'), 'a');
assert.equal(stripImageExtensions('a.png.txt'), 'a.png.txt');
assert.equal(stripImageExtensions('.gif.gif'), '');
assert.equal(stripImageExtensions('.gif'.repeat(20000) + 'x'), '.gif'.repeat(20000) + 'x');
assertFast('image extensions without a trailing extension', 5, () => stripImageExtensions('.gif'.repeat(20000) + 'x'));
assertFast('image extension chain', 10, () => stripImageExtensions('.gif'.repeat(20000)));

// #16: quote comparison cuts trailing punctuation with a backward scan.
assert.equal(quoteFold('  Tamam...!?  '), 'tamam');
assert.equal(quoteFold('Bir cümle,,,'), 'bir cümle');
assert.equal(quoteFold('.' .repeat(30000) + 'x'), '.'.repeat(30000) + 'x');
assertFast('quote with a long punctuation run', 5, () => quoteFold('.'.repeat(30000) + 'x'));

// #16: a to-do marker id starts with the first marker that has a character before its `]`.
assert.equal(damonTodoItemId({ description: 'Task [damon-todo:abc] done' }), 'abc');
assert.equal(damonTodoItemId({ description: '[damon-todo:] then [damon-todo:z]' }), 'z');
assert.equal(damonTodoItemId({ description: '[damon-todo:]' }), undefined);
assert.equal(damonTodoItemId({ description: '[damon-todo:a] [damon-todo:b]' }), 'a');
assert.equal(damonTodoItemId({ description: 'no marker' }), undefined);
assert.equal(damonTodoItemId({ description: '[damon-todo:'.repeat(10000) }), undefined);
assertFast('to-do description with many marker starts', 5, () => damonTodoItemId({ description: '[damon-todo:'.repeat(10000) }));

// #16: stale paths cut trailing punctuation and slashes with a backward scan.
assert.deepEqual(staleCandidates('`src/old.ts...;` ve `docs//`'), { paths: ['src/old.ts', 'docs'], scripts: [], branches: [] });
assert.deepEqual(staleCandidates('`./src/old.ts...;`'), { paths: ['src/old.ts'], scripts: [], branches: [] });

// #16: the last typed word is found with a backward scan.
assert.equal(cleanCompletion('Run   the   ', 'the tests'), 'tests');
assert.equal(cleanCompletion('Run the\u00a0', 'the tests'), 'tests');

// #18: HTML tag removal uses one scan. Nested, unclosed and plain tags leave no tag; `a < b` stays.
for (const [input, expected] of [
  ['<b>hi</b>', 'hi'], ['<script>alert(1)</script>', 'alert(1)'], ['<img src=x onerror=alert(1)>', ''],
  ['a < b', 'a < b'], ['a < b > c', 'a < b > c'], ['<b', ''], ['<script unclosed', ''],
  ['<script>unclosed', 'unclosed'], ['<<script>script>', 'script>'], ['<scr<script>ipt>', 'ipt>'], ['<script>alert(1)</script>', 'alert(1)'],
]) assert.equal(stripHtmlTags(input), expected, input);
for (const input of ['<script>', '<scr<script>ipt>', '<<script>script>', '<b <i>x</i>', '<img src=x onerror=alert(1)>']) {
  assert.ok(!/<\s*[a-z!/?]/i.test(stripHtmlTags(input)), `no tag after stripping ${JSON.stringify(input)}: ${JSON.stringify(stripHtmlTags(input))}`);
}
assert.equal(headingAnchor('<b>Hello</b>'), 'hello');
assert.equal(headingAnchor('a < b'), 'a--b');
assert.equal(headingAnchor('<scr<script>ipt>alert(1)</script>'), 'iptalert1');
assert.equal(headingAnchor('<script>unclosed'), 'unclosed', 'a closed opening tag removes only the tag');
assert.equal(headingAnchor('<script unclosed'), '', 'a tag that never closes removes the rest');
// featureList escapes a backslash and both brackets in a feature name.
const data = { features: [{ id: 'x', name: 'title', how: { en: 'Use it.' } }] };
assert.equal(featureList(data, { en: { title: 'A [B] \\ C' } }, 'en'),
  '- <a id="feature-x"></a>[A \\[B\\] \\\\ C](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-x)');
assert.match(featureList(data, { en: { title: 'Plain' } }, 'en'), /\]\(https:\/\/github\.com\/furkancak1r\/dsh-composer-plus\/blob\/main\/docs\/features\/en\.md#feature-x\)$/);

// #18: the project brief outline drops nested and unclosed tags too, and keeps `a < b`.
{
  const dir = await mkdtemp(join(tmpdir(), 'cp-markup-outline-'));
  try {
    await writeFile(join(dir, 'README.md'), ['# Top', '', 'filler '.repeat(1200), '', '## <scr<script>ipt>Heading', '',
      '- <scr<script>ipt>Task', '- <script>unclosed', '- a < b', '- <img src=x onerror=alert(1)>', '- <script>alert(1)</script>', ''].join('\n'));
    const brief = await projectBrief(dir);
    const outline = brief.slice(brief.indexOf('outline of the rest'));
    for (const line of ['# ipt>Heading', '- ipt>Task', '- a < b', '- alert(1)']) assert.ok(outline.split('\n').includes(line), `outline has "${line}": ${outline}`);
    for (const gone of ['<scr', '<script', '<img']) assert.ok(!outline.includes(gone), `outline has no ${gone}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
console.log('CodeQL ReDoS and markup checks passed');

// #31: the four model-answer cleaners share stripThink. A closed block is still removed; a long unclosed tag stays
// text, and the check pays for the awaited work, not only the Promise.
const route = { provider: 'demo', model: 'demo' };
const saying = (text) => ({
  prepareCall: async (config, _signal, configure) => ({
    config: { ...config, ...(configure?.({}, { reasoning: { efforts: [{ id: 'low' }] }, defaultMaxTokens: 1000 }) ?? {}) },
    async *stream() { yield { type: 'text-delta', text }; yield { type: 'finish', reason: { kind: 'stop' } }; },
  }),
});
const unclosed = '<think>'.repeat(8000);
const sessionQuery = { observeSession: async () => ({
  header: { origin: 'user' }, inheritedEventCount: 0,
  events: [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Explain the fix' }] } }],
  [Symbol.dispose]() {},
}) };
assert.equal((await handoffNote({ llm: saying('<think>hidden</think>## Task\nShip the fix'), sessionQuery, pickRoute: async () => route }, 's1')).note, '## Task\nShip the fix');
assert.ok((await handoffNote({ llm: saying(unclosed + 'end'), sessionQuery, pickRoute: async () => route }, 's1')).note.startsWith('<think>'.repeat(10)), 'handoff keeps the unclosed tag as text, cut at the note cap');
assert.deepEqual(await branchName({ llm: saying('<think>hidden</think>\n"fix/login-loop"'), route }, 'Fix login'), { name: 'fix/login-loop', fromModel: true });
assert.equal((await branchName({ llm: saying(unclosed + '\nfix/login-loop'), route }, 'Add dark mode')).fromModel, false, 'branch name over 60 characters falls back');
assert.equal(await boardSummaryFor({ llm: saying('<think>hidden</think>\nSummary here.'), route }, 'progress'), 'Summary here.');
assert.ok((await boardSummaryFor({ llm: saying(unclosed + 'end'), route }, 'progress')).startsWith('<think>'.repeat(10)), 'summary keeps the unclosed tag as text, cut at the summary cap');
assert.equal((await askAdvisor({ llm: saying('<think>hidden</think>Try the token refresh first.'), route, maxTokens: 1000 }, 'advice')).text, 'Try the token refresh first.');
assert.ok((await askAdvisor({ llm: saying(unclosed + 'Try this.'), route, maxTokens: 1000 }, 'advice')).text.startsWith(unclosed), 'advice keeps the unclosed tag as text');
for (const [label, fn] of [
  ['handoffNote: unclosed think', () => handoffNote({ llm: saying(unclosed + 'end'), sessionQuery, pickRoute: async () => route }, 's1')],
  ['branchName: unclosed think', () => branchName({ llm: saying(unclosed + '\nfix/login-loop'), route }, 'Add dark mode')],
  ['boardSummaryFor: unclosed think', () => boardSummaryFor({ llm: saying(unclosed + 'end'), route }, 'progress')],
  ['askAdvisor: unclosed think', () => askAdvisor({ llm: saying(unclosed + 'Try this.'), route, maxTokens: 1000 }, 'advice')],
]) await assertFastAsync(label, 5, fn);
console.log('Issue #31 think-block cleanup checks passed');
