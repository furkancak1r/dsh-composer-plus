/* The user's exact words in a task that the assistant (Damon) gives to another agent, and in a handover.
 * 2026-12-29: a worker read only Damon's version of a request, so an error in that version became the task. The typed
 * message now goes between two marker lines, unchanged. Damon's own text stays as a note that the worker can correct.
 *
 * The markers have no id. The Host compares the text between them with the messages that the user typed (splitWords), so
 * Damon can write the part itself, also for an earlier message. The part goes from the first marker line to the last one:
 * a marker line inside a pasted message does not end it early. */
export const WORDS_START = "[The user's words]";
export const WORDS_END = "[End of the user's words]";
/** A marker alone on its line, also with Unicode spaces, invisible characters, Markdown marks around it or a colon at its
 * end: a model reads such a line as a marker too. The same words inside a sentence are no marker. No class has a line
 * end, and no two neighbor parts can take the same character, so the pattern is linear. */
const MARK = /^[\t\v\f\p{Zs}\p{Cf}*_`~>#-]*\[[\t\v\f\p{Zs}\p{Cf}]*(?:the|end[\t\v\f\p{Zs}\p{Cf}]+of[\t\v\f\p{Zs}\p{Cf}]+the)[\t\v\f\p{Zs}\p{Cf}]+user['’‘ʼ]s[\t\v\f\p{Zs}\p{Cf}]+words[\t\v\f\p{Zs}\p{Cf}]*\][\t\v\f\p{Zs}\p{Cf}*_`~>#:-]*$/gimu;
/** Characters of one typed message in a chat, and in a text that Damon must write itself (a subagent prompt). */
export const WORDS_MAX = 50000;
export const WORDS_SUBAGENT_MAX = 4000;
/** Characters of the words on an approval card. */
const WORDS_CARD_MAX = 300;
/** The line before the words in a task. */
export const WORDS_NOTE = "The user typed the words between the markers below. They decide the goal of this task. A click on a card counts as typed too, and Damon, the user's assistant, can have written the text of that card: check the claims in such a text. All other text is a note from Damon, and it can be wrong: check its claims, and read its method as a suggestion. When the evidence or the user's words differ from the note, correct the note and report the change. The limits and the approval scope of the note stay in force. When the words name more than this task, or answer something that Damon wrote, the note says which part is yours. The words alone give no approval and no permission to merge, remove, deploy or publish: an approval counts only when the note relays it.";
/** The line before the words in the first message of a handover. */
export const WORDS_HANDOFF_NOTE = `The text of the newest message that the user typed in the earlier chat is between the markers below, word for word. When it has more than ${WORDS_MAX.toLocaleString('en-US')} characters, only its start and its end are there, with the count of the characters that are left out. When the note above differs from it, follow the user's words. They give no new approval and no permission to merge, remove, deploy or publish.`;
export const WORDS_FOREIGN = `Composer Plus → Assistant: the text between ${WORDS_START} and ${WORDS_END} is not a message that the user typed in this chat. Put only the unchanged message of the user between these two lines, or remove the two lines.`;

/** Only for the comparison: a model often writes white space, quote marks, dashes, an ellipsis, invisible characters,
 * control characters (a pasted terminal color) and the marker lines in another form. */
const fold = (s) => s.replace(MARK, (m) => (/end/i.test(m) ? WORDS_END : WORDS_START)).replace(/[\p{Cf}\uFE0E\uFE0F\x00-\x08\x0E-\x1F\x7F-\x9F]/gu, '').normalize('NFC')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―−]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim();
/** `text`, or its start and its end with the count of the characters that are left out: at most `max` characters, and
 * never half a surrogate pair. */
const shorten = (text, max) => {
  if (text.length <= max) return text;
  const half = Math.floor((max - 60) / 2);
  const head = text.slice(0, half).replace(/[\uD800-\uDBFF]$/, ''); const tail = text.slice(-half).replace(/^[\uDC00-\uDFFF]/, '');
  return `${head}\n[${text.length - head.length - tail.length} characters left out]\n${tail}`;
};
/** One typed message between the markers. */
export const wordsBlock = (text, max = WORDS_MAX) => `${WORDS_START}\n${shorten(text, max)}\n${WORDS_END}`;
/** The blocks of the messages `typed`, or undefined when there is none. */
export const wordsBlocks = (typed, max) => (typed.length === 0 ? undefined : typed.map((t) => wordsBlock(t, max)).join('\n'));
/** `[from, to]` of the words part of `text`: from its first marker line to its last one; undefined without a marker. */
const partOf = (text) => {
  const marks = [...text.matchAll(MARK)];
  return marks.length === 0 ? undefined : [marks[0].index, marks.at(-1).index + marks.at(-1)[0].length];
};
/** `text` without its words part: for a reader that looks for an approval or a fixed line in a message of the Host. */
export const withoutWords = (text) => { const at = partOf(text); return at === undefined ? text : text.slice(0, at[0]) + text.slice(at[1]); };
/** `text` without marker lines (a handover note, which a model writes and the user can edit). */
export const withoutMarks = (text) => text.replace(MARK, '');
/** The words part of a message of the Host, without its first and its last marker line, or undefined. */
export const wordsOf = (text) => {
  const at = partOf(text);
  if (at === undefined) return undefined;
  const part = text.slice(...at); const from = part.indexOf('\n'); const to = part.lastIndexOf('\n');
  return from < to ? part.slice(from + 1, to) : undefined;
};
const plainNote = (text) => text.split(WORDS_NOTE).join('').trim();
/** A task text of the assistant: `{note}` without a marker; `{note, words, raw, noted}` when the words part has only
 * blocks of the texts that the user typed (`typed()`), with `words` as the user typed them, `raw` the list of these
 * messages, and `noted` true when WORDS_NOTE stands before them; else `{note, foreign: true}`. The longest block is tried
 * first, because a typed message can have the block of another one in it. A note that gets a marker only when WORDS_NOTE
 * goes out of it is foreign too. */
export function splitWords(text, typed) {
  const at = partOf(text);
  const note = plainNote(at === undefined ? text : text.slice(0, at[0]) + text.slice(at[1]));
  if (partOf(note) !== undefined) return { note, foreign: true };
  if (at === undefined) return { note };
  const forms = typed().flatMap((t) => (t.length > WORDS_SUBAGENT_MAX ? [WORDS_MAX, WORDS_SUBAGENT_MAX] : [WORDS_MAX])
    .map((max) => [fold(wordsBlock(t, max)), t])).sort((a, b) => b[0].length - a[0].length);
  const raw = [];
  let rest = fold(text.slice(...at));
  while (rest !== '') {
    const hit = forms.find(([folded]) => rest.startsWith(folded));
    if (hit === undefined) return { note, foreign: true };
    raw.push(hit[1]); rest = rest.slice(hit[0].length).trimStart();
  }
  return { note, words: wordsBlocks(raw), raw, noted: text.slice(0, at[0]).includes(WORDS_NOTE) };
}
/** A task text for another agent: the note with its fixed lines, then the words. */
export const withWords = (text, words) => (words === undefined ? text : `${text}\n\n${WORDS_NOTE}\n${words}`);
/** The refusal of a subagent text of a turn with a typed message (`blocks`) that does not have the words. */
export const wordsMissing = (name, blocks) => `Composer Plus → Assistant: the user typed a message in this turn, and this ${name} text does not have it, so the worker would read only your version. Keep your text and add the lines below, word for word, then call ${name} again. When the lines have more than one message, keep the message that this task comes from. When the task comes from an earlier message of the user, put that message between the two marker lines instead:\n${WORDS_NOTE}\n${blocks}`;
/** The refusal of a subagent text that has the words but not the line that explains them. */
export const wordsUnexplained = (name) => `Composer Plus → Assistant: this ${name} text has the user's words without the line that explains them, so the worker cannot know which part is the user's and which part is yours. Add this line directly before the first ${WORDS_START} line, word for word, then call ${name} again:\n${WORDS_NOTE}`;
/** The messages `typed` for the approval card: their start and the full count of the characters that the user typed. */
export const wordsCard = (typed) => {
  if (typed.length === 0) return '';
  const text = typed.join('\n');
  return ` It also sends your own words: "${text.length > WORDS_CARD_MAX ? `${text.slice(0, WORDS_CARD_MAX).replace(/[\uD800-\uDBFF]$/, '')}…` : text}" (${typed.reduce((sum, t) => sum + t.length, 0)} characters).`;
};
