// Tether's Approve button and assistant name, the same as the Mac (CI has no Swift: this checks the shared table and the
// contract in the source; the behavior has XCTests in tether/ios/Tests, testApprovalBlocksMatchTheMac,
// testPendingApprovalsMatchTheMac and testApproveClient).
// - test/fixtures/approval-blocks.json is client.js parseApprovals: one table for both apps.
// - test/fixtures/pending-approvals.json is client.js chatOffer: which approvals still wait, one table for both apps.
// - Tether's expressions are client.js APPROVAL_CHARS, APPROVAL_HOLD, APPROVAL_STOP, APPROVAL_SCOPE_OFF,
//   APPROVAL_LIVE_WORD, DEPLOY_ASK and DEPLOY_LINE (JS `[^]` written as `[\s\S]`), and approvalMax is APPROVAL_MAX.
//   The narrower lists of 2026-11-16/19 are gone from both (APPROVAL_STOP has their words). passesGate reads
//   APPROVAL_STOP on the same flat text (NFC, trimmed, white space as one space).
// - A tap asks once and sends the exact sentence through the composer's send (session/prompt, your message). It ends only
//   that approval; the others keep their buttons (owner, 2026-12-29).
// - The assistant is Damon on the phone too (one name: index.js and client.js ASSISTANT_NAME).
// - The gateway's /me gives the Composer Plus language that the Host knows (`lang`), so the phone's words follow it.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { ASSISTANT_NAME, reportedLanguage, mobileGateway } from '../index.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const src = read('client.js'), core = read('tether/ios/Sources/Core.swift'), ui = read('tether/ios/Sources/UI.swift');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
eval(src.replace(ANCHOR, `globalThis.__ta = { parseApprovals, APPROVAL_MAX, APPROVAL_CHARS, APPROVAL_HOLD, APPROVAL_STOP, APPROVAL_SCOPE_OFF, APPROVAL_LIVE_WORD, DEPLOY_ASK, DEPLOY_LINE, FENCE_LINE, FENCE_ONLY, APPROVAL_TTL_MS };\n    ${ANCHOR}`));
mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
const js = globalThis.__ta;

// One table for both apps. `mac`: the Mac's own result, where the phone still shows a button that the Mac does not
// (a branch or worktree removal that the removal guard refuses; tether/FEATURES.md names the gap).
const { cases } = JSON.parse(read('test/fixtures/approval-blocks.json'));
for (const { text, sentences, mac } of cases) assert.deepEqual(js.parseApprovals(text).map((a) => a.message), mac ?? sentences, `fixture: ${JSON.stringify(text).slice(0, 70)}`);
assert.equal(cases.filter((c) => c.mac !== undefined).length, 2, 'only the two removal rows differ');
assert.ok(cases.length >= 100 && cases.some((c) => c.sentences.length === 0) && cases.some((c) => c.sentences.length === 2), 'the table has button, no-button and two-block cases');

// The same expressions and limit in Tether.
const swiftRe = (name) => { const m = core.match(new RegExp(`let ${name} = try! NSRegularExpression\\(pattern: #"(.*)"#\\)`)); assert.ok(m, `Core.swift has ${name}`); return m[1]; };
for (const [name, sw] of [['APPROVAL_CHARS', 'approvalChars'], ['APPROVAL_HOLD', 'approvalHold'], ['APPROVAL_STOP', 'approvalStop'], ['APPROVAL_SCOPE_OFF', 'approvalScopeOff'],
  ['APPROVAL_LIVE_WORD', 'approvalLiveWord'], ['DEPLOY_ASK', 'deployAsk'], ['DEPLOY_LINE', 'deployLine']]) {
  assert.equal(swiftRe(sw), js[name].source.replaceAll('[^]', '[\\s\\S]'), `Tether's ${sw} = client.js ${name}`);
}
const host = read('index.js');
// Several approvals at once: the same fence rule, the same end after one day and the same rule for a message that takes
// an approval back (src/approval-kinds.mjs).
assert.equal(swiftRe('approvalFence'), `(?m)${js.FENCE_LINE.source}`, "Tether's approvalFence = client.js FENCE_LINE"); assert.equal(js.FENCE_LINE.flags, 'mu');
assert.equal(swiftRe('approvalFenceOnly'), `(?i)${js.FENCE_ONLY.source}`, "Tether's approvalFenceOnly = client.js FENCE_ONLY"); assert.equal(js.FENCE_ONLY.flags, 'iu');
assert.equal(js.APPROVAL_TTL_MS, 24 * 3_600_000); assert.ok(core.includes('let approvalTTL: TimeInterval = 24 * 3600 '), 'an approval waits for the same time');
const revokeSrc = read('src/approval-kinds.mjs');
const fromSrc = (re, name) => { const m = revokeSrc.match(re); assert.ok(m, `approval-kinds.mjs has ${name}`); return m[1]; };
assert.equal(swiftRe('revokePhrase'), fromSrc(/^const REVOKE_PHRASE = \/(.*)\/u;/m, 'REVOKE_PHRASE'), "Tether's revokePhrase = REVOKE_PHRASE");
assert.equal(swiftRe('deployName'), fromSrc(/^const DEPLOY_NAME = \/(.*)\/gu;/m, 'DEPLOY_NAME'), "Tether's deployName = DEPLOY_NAME");
assert.ok(core.includes(`let revokeShortMax = ${fromSrc(/REVOKE_SHORT_MAX = (\d+);/, 'REVOKE_SHORT_MAX')}, revokeWordMin = ${fromSrc(/REVOKE_WORD_MIN = (\d+);/, 'REVOKE_WORD_MIN')}\n`), 'the same limits of a withdraw message');
assert.deepEqual(JSON.parse(core.match(/let revokeFrame: Set<String> = (\[[^\]]*\])/)[1]), JSON.parse(fromSrc(/REVOKE_FRAME = new Set\((\[[^\]]*\])\)/, 'REVOKE_FRAME').replaceAll("'", '"')), 'the same frame words');
const xctests = read('tether/ios/Tests/Tests.swift');
for (const [name, file] of [['testApprovalBlocksMatchTheMac', 'approval-blocks.json'], ['testPendingApprovalsMatchTheMac', 'pending-approvals.json']]) {
  const at = xctests.indexOf(`func ${name}()`); assert.ok(at > 0 && xctests.slice(at, at + 400).includes(`test/fixtures/${file}`), `${name} reads ${file}`);
}
for (const gone of ['approvalDur', 'approvalRevoke', 'approvalRevokeLive', 'APPROVAL_DUR', 'APPROVAL_REVOKE']) assert.ok(!core.includes(gone) && !src.includes(gone) && !host.includes(gone), `no ${gone} left`);
// passesGate: the STOP list, then the HOLD list only in a live block, then the deploy line (the same order as the Mac).
assert.ok(core.includes('if hits(approvalLiveWord, scope) && held(approvalHold) { return false }\n    return !hits(deployAsk, scope) || wholeMatch(deployLine, folded) != nil'), 'Tether: the live HOLD check and the deploy line');
assert.ok(src.includes('if (APPROVAL_LIVE_WORD.test(scope) && held(APPROVAL_HOLD)) return false;\n      return !DEPLOY_ASK.test(scope) || isDeployLine(folded);'), 'client.js: the live HOLD check and the deploy line');
// The STOP list counts first, on the flat text, in Turkish and plain lower case (client.js passesGate).
assert.ok(src.includes("const flat = text.normalize('NFC').trim().replace(/\\s+/g, ' ');\n      if (APPROVAL_STOP.test(flat.toLocaleLowerCase('tr')) || APPROVAL_STOP.test(flat.toLowerCase())) return false;"), 'client.js: the STOP list first');
assert.ok(core.includes('let flat = text.precomposedStringWithCanonicalMapping.trimmingCharacters(in: jsTrim).replacingOccurrences(of: #"\\s+"#, with: " ", options: .regularExpression)\n    if hits(approvalStop, flat.lowercased(with: tr)) || hits(approvalStop, flat.lowercased()) { return false }'), 'Tether: the same STOP check first');
assert.ok(core.includes(`let approvalMax = ${js.APPROVAL_MAX}\n`), 'the same length limit');

// The send payload: the exact sentence, as your message (the composer's prompt), behind the option guard; a tap asks first.
const approve = core.slice(core.indexOf('func approve(_ sid: String, _ approval: Approval)'), core.indexOf('/// The Composer Plus language of the Mac'));
assert.match(approve, /guard current == sid, !optionBusy\.contains\(sid\), approvalOffer\?\.items\.contains\(approval\) == true else \{ return \}/, 'only an approval that waits in this chat now, one send at a time');
assert.match(approve, /try await prompt\(approval\.sentence, images: \[\]\)\n\s*noteApproved\(sid, approval\)/, 'the exact sentence, nothing added; only a send that worked ends that approval');
// The work of the chat moved to another chat: the phone asks the Mac for the time first, as the Mac's button does, and
// checks the offer again directly before the send.
assert.match(approve, /plusCall\("rollback", query: \["sessionId": sid\], wait: 3\), current == sid \{ noteMoved\(o\["moved"\] as\? Double\) \}\n\s*guard current == sid, approvalOffer\?\.items\.contains\(approval\) == true else \{ return \}\n\s*try await prompt\(/, 'the move first, then the offer again, then the send');
assert.ok(src.includes('const MOVED_WAIT_MS = 3000;'), 'the phone and the Mac wait for the same time');
assert.ok(core.includes('chatApprovals(events, from: from, moved: movedAt)') && core.includes('optionsFrom = nil; movedAt = nil;'), 'the offer reads the move, and another chat starts without one');
assert.match(core.slice(core.indexOf('private func deliver(')), /rpc\("session\/prompt", \["request": \["requestId": rid, "sessionId": sid, "mode": steer \? "steer" : "queue", "content": content\]\]\)/, 'sent as a user prompt');
const buttons = ui.slice(ui.indexOf('struct ApproveButtons: View'), ui.indexOf('struct LineView: View'));
// The look (Furkan, 2026-11-18: "Bu ne kadar çirkin bir onay butonu"): the Mac's outlined card, the sentence as plain gray
// text (not a tinted link inside the button), and its own Onayla button on one line.
assert.match(buttons, /Text\(verbatim: s\.replacingOccurrences[^\n]*\n\s*\.font\(\.subheadline\)\.foregroundStyle\(Color\.secondary\)/, 'the sentence is plain text');
assert.match(buttons, /Text\(verbatim: w\.button\)\.font\(\.subheadline\.weight\(\.semibold\)\)\.lineLimit\(1\)\.fixedSize\(\)/, 'Onayla never wraps');
assert.match(buttons, /\.buttonStyle\(\.borderedProminent\)/);
assert.doesNotMatch(buttons, /\.buttonStyle\(\.bordered\)\.tint/, 'not the old pill with the sentence inside');
assert.match(buttons, /\.strokeBorder\(Color\.accentColor/, 'the Mac\'s accent border');
assert.match(buttons, /\.confirmationDialog\(Text\(verbatim: w\.confirm\)[\s\S]*c\.approve\(a\.sid, a\.approval\)[\s\S]*message: \{ a in Text\(verbatim: a\.approval\.sentence\) \}/, 'one confirmation with the full sentence, then the send');
assert.match(ui, /let approval = !\(text\.isEmpty && images\.isEmpty && files\.isEmpty\) \? nil : c\.approvalOffer/, 'only with an empty composer');
// A Damon reply split into topic cards (replySections): the buttons go under the topic that holds the `onay` block.
// Each approval has its own place: under its answer, else (that answer is not on screen) under the next one.
assert.match(ui, /return Dictionary\(grouping: o\.items\) \{ a in seqs\.first \{ \$0 >= a\.from \} \?\? -1 \}/, 'each approval under its own answer');
assert.match(ui, /let here = part\.map \{ p in let own = Set\(onayBlocks\(p\)\); return waiting\.filter \{ \$0\.from == l\.seq \? own\.contains\(\$0\.sentence\) : last \} \} \?\? waiting\n\s*if !here\.isEmpty \{ ApproveButtons\(items: here\) \}/, 'under the answer, in its topic');
// The words: Turkish when the Mac's Composer Plus language is Turkish, else English; the Mac's own words.
const tr = JSON.parse(read('locales/tr.json'))['dsh-composer-plus'];
for (const [key, word] of [['approve.button', 'Onayla'], ['approve.group', 'Bu yanıtın onay cümleleri']]) assert.equal(tr[key], word, `tr ${key}`);
assert.ok(src.includes("'approve.button': 'Approve'") && src.includes("'approve.group': 'Approval sentences of this answer'"), 'the English words of client.js');
// Tether reads them from its one string table (Localizable.xcstrings) in the Mac's language: the same words.
const table = JSON.parse(read('tether/ios/Resources/Localizable.xcstrings')).strings;
const trOf = (key) => table[key]?.localizations?.tr?.stringUnit?.value;
assert.ok(core.includes('ApproveWords(button: String(localized: "Approve", bundle: b), group: String(localized: "Approval sentences of this answer", bundle: b)'), 'Tether reads the words from the table');
assert.equal(trOf('Approve'), 'Onayla'); assert.equal(trOf('Approval sentences of this answer'), 'Bu yanıtın onay cümleleri');

// Damon: one name for the Mac and the phone; no "Assistant" label left in the phone's UI.
assert.equal(ASSISTANT_NAME, 'Damon'); assert.ok(src.includes("const ASSISTANT_NAME = 'Damon';"));
assert.ok(core.includes(`let assistantName = "${ASSISTANT_NAME}"\n`), 'Tether names the assistant as the Host does');
assert.doesNotMatch(ui, /Label\("Assistant"|navigationTitle\("Assistant"\)|Text\("Assistant"\)|"Opening the assistant…"/, 'no "Assistant" label in Tether');

// Assistant callouts: the same markers and labels (English and Turkish) as the Mac.
const kinds = JSON.parse(src.match(/const CALLOUT_KINDS = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
assert.deepEqual(JSON.parse(core.match(/let calloutKinds = (\[[^\]]*\])/)[1]), kinds, 'the same markers');
for (const kind of kinds) {
  const en = src.match(new RegExp(`'callouts\\.${kind}': '([^']*)'`))[1];
  assert.ok(core.includes(`return String(localized: "${en}", bundle: b)`), `Tether reads the ${kind} label (${en}) from the table`);
  assert.equal(trOf(en), tr[`callouts.${kind}`], `label of ${kind}: ${tr[`callouts.${kind}`]} / ${en}`);
}

// The Host gives the gateway the reported UI language; /me carries it (bounded locale id only).
const home = mkdtempSync(join(tmpdir(), 'cp-tether-lang-'));
try {
  assert.equal(reportedLanguage(home), undefined, 'nothing reported yet');
  mkdirSync(join(home, 'storages', 'dsh-composer-plus'), { recursive: true });
  writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'turkish-skill.json'), JSON.stringify({ on: true, lang: 'tr' }));
  assert.equal(reportedLanguage(home), 'tr');
  writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'memory-language.json'), JSON.stringify({ lang: 'en-US' }));
  assert.equal(reportedLanguage(home), 'en-US', 'Project memory\'s report first');
  writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'memory-language.json'), JSON.stringify({ lang: 'x; rm' }));
  assert.equal(reportedLanguage(home), 'tr', 'a bad value is skipped');
} finally { rmSync(home, { recursive: true, force: true }); }
let made; const m = mobileGateway({ dir: '/x', upstreamUrl: () => '', lang: () => 'tr', make: (o) => (made = o, { listenAdmin: async () => 1, start: async () => {}, close: async () => {}, state: () => ({ running: true }) }) });
await m.start(); assert.equal(made.lang(), 'tr', 'the gateway gets the language'); await m.close();
console.log(`tether approve: ${cases.length} shared cases, the same rule and words as the Mac, exact sentence sent as your message, Damon`);
