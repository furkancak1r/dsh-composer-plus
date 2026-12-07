// Damon's Durum (status) panel in Tether, the same as the Mac (CI has no Swift: this checks the shared table and the
// contract in the Swift source; the behavior has XCTests in tether/ios/Tests, testStatusPanelMatchesTheMac).
// - test/fixtures/status-panel.json is client.js statusParts: one table for the web panel and Tether's statusView.
// - The phone reads the web panel's own route (GET /plus/assistant-todos, read only: PLUS has no POST for it), only
//   behind plus.contains("assistant-todos"), with the Mac's Composer Plus language (lang) for the tasks' result lines.
// - The to-do texts, reasons, results and summary lines are data: the phone shows them with Text(verbatim:) only.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { PLUS } from '../tether/gateway/server.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const src = read('client.js'), core = read('tether/ios/Sources/Core.swift'), ui = read('tether/ios/Sources/UI.swift');
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
eval(src.replace(ANCHOR, `globalThis.__ts = { statusParts, TODO_OVERDUE_MS };\n    ${ANCHOR}`));
mod.factory((n) => (n === 'react' ? { createElement: () => null } : {}));
const { statusParts, TODO_OVERDUE_MS } = globalThis.__ts;

// One table for both apps: the web panel's grouping.
const { cases } = JSON.parse(read('test/fixtures/status-panel.json'));
for (const c of cases) {
  const p = statusParts(c.data, c.now);
  const got = {
    groups: p.groups.map((g) => ({ owner: g.owner, ids: g.items.map((i) => i.id), waiting: g.waiting })),
    overdue: [...p.overdue].sort(), live: p.live.map((t) => t.id), ended: p.ended.map((t) => t.id),
    outage: p.outage === null ? null : { at: p.outage.at, resumed: [...p.outage.resumed].sort(), others: p.outage.others },
    summaryAt: p.summary?.at ?? null, lines: p.lines,
  };
  assert.deepEqual(got, c.want, c.name);
}
assert.ok(cases.length >= 8, 'the table covers groups, overdue, tasks, outage and summary');

// The same limit in Tether.
assert.ok(core.includes(`let todoOverdue: TimeInterval = ${TODO_OVERDUE_MS / 1000}\n`), 'the same overdue limit as TODO_OVERDUE_MS');

// The route: read only, on the allowlist, behind its gate, with the Mac's language.
assert.deepEqual(PLUS.get('assistant-todos'), ['GET'], 'the phone only reads the panel');
assert.match(core, /plusCall\("assistant-todos", query: q\)/, 'the phone reads the web panel\'s route');
assert.match(core, /guard plus\.contains\("assistant-todos"\)/, 'only when the Mac\'s gateway has the route');
assert.match(core, /if let l = macLang \{ q\["lang"\] = l \}/, 'the tasks\' result lines in the Mac\'s language');
assert.match(ui, /private var damon: Bool \{ c\.current != nil && c\.current == c\.assistantId \}/);
// Furkan (2026-11-24): the cards covered the Damon chat. The chat screen shows no card deck; the Approve button is under
// the reply as in every chat (ApproveButtons, test/tether-approve.test.mjs). Since feat/tether-minimal-ui (2026-12-07) the
// Status sheet opens from the Chat menu (the top bar's … button), which took the place of the title menu.
const conv = ui.slice(ui.indexOf('struct ConversationView: View'), ui.indexOf('struct ApproveButtons: View'));
assert.doesNotMatch(conv, /CardDeck\(/, 'no card deck on the chat screen');
// The old `damonChat` gate took the approval from the Damon chat's rows (a whole word: Show the chat's stored key, now
// `showDamonChat`, must not trip this check).
assert.doesNotMatch(conv, /\bdamonChat\b/, 'the Damon chat keeps the Approve button under the reply');
assert.doesNotMatch(conv, /approval: [^,)\n]*\? nil : approval\b|let approval = [^\n]*\bdamon\b/, 'no chat drops the approval of its rows');
// The one `approval` depends only on the composer and the chat's offer, never on which chat is open.
assert.equal(conv.split('let approval =').length - 1, 1, 'one approval for the rows');
assert.match(conv, /let approval = !\(text\.isEmpty && images\.isEmpty && files\.isEmpty\) \? nil : c\.approvalOffer\.flatMap \{/, 'the approval: only the empty composer hides it');
assert.match(conv, /default: lineRow\(row, findIndex, hits\.count, approval: approval, read: read\)/, 'every chat passes the approval to its rows');
// lineRow gives the approval to each way of drawing a line: the reply cards and the failed-turn card (card mode), and
// the plain row (every other chat, and the Damon chat with Show the chat on); lineContent draws ApproveButtons.
const lineRow = conv.slice(conv.indexOf('@ViewBuilder private func lineRow('), conv.indexOf('case .turn(let l, let foldable):'));
const contents = [...lineRow.matchAll(/lineContent\(l, approval: ([^,)]+)/g)].map((m) => m[1]);
assert.deepEqual(contents, ['approval', 'approval', 'approval'], 'the reply cards, the error card and the plain row keep the approval');
assert.match(lineRow, /\n\s*else \{ lineContent\(l, approval: approval\) \}\n/, 'Show the chat: the plain row keeps the approval');
// Show the chat (`chatShown`) gives the Damon chat its whole chat; card mode shows the cards only (damonShownLines).
assert.match(conv, /private var damonLines: \[Line\] \{ linesCache\.lines\(c\.transcript, version: c\.transcriptVersion, messagesOnly: messagesOnly, chatShown: !damon \|\| chatShown\) \}/, 'Show the chat passes the toggle to the Damon lines');
// Damon chat → Chat menu (…) → Status. The … button is a direct item of the top bar, not inside the `if damon { … } else
// { … }` branch, so the Damon chat has it too; no modifier hides the top bar.
const bar = conv.slice(conv.indexOf('.toolbar {'), conv.indexOf('.sheet(isPresented: $chatMenu)'));
const button = bar.search(/Button \{ chatMenu = true \} label: \{[^\n]*\.accessibilityLabel\(Text\("Chat menu"\)\)/);
// Brace depth before a place (comments and strings left out): `.toolbar { ToolbarItem(…) {` is 2; inside an `if` it is more.
const depth = (s) => [...s.replace(/\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"/g, '')].reduce((d, ch) => d + (ch === '{') - (ch === '}'), 0);
assert.ok(button > 0 && depth(bar.slice(0, button)) === 2, 'the Chat menu button: in every chat, VoiceOver label "Chat menu"');
const body = conv.slice(conv.indexOf('var body: some View {'), conv.indexOf('private func endEdit()'));
// `.toolbar(.hidden)` with no `for:` hides the top bar too: only the tab bar may be hidden (or a bar made visible).
const bars = [...body.matchAll(/\.(?:toolbar|toolbarVisibility)\(([^)\n]*)\)/g)].map((m) => m[1]);
assert.deepEqual(bars.filter((a) => !/^[^,]*, for: \.tabBar$|^\.visible\b/.test(a)), [], 'no modifier hides the top bar and its … button');
assert.doesNotMatch(body, /\.navigationBarHidden\(/, 'no modifier hides the top bar and its … button');
assert.match(conv, /\.sheet\(isPresented: \$chatMenu\) \{ chatMenuSheet \}/, 'the button opens the Chat menu');
const menu = conv.slice(conv.indexOf('private var chatMenuSheet: some View'), conv.indexOf('private func row('));
const rows = menu.search(/NavigationStack \{\s*List \{\s*if let id = c\.current \{/);
const status = menu.search(/if damon, c\.plus\.contains\("assistant-todos"\) \{ row\(LocalizedStringKey\(String\(localized: "status\.title", defaultValue: "[^"]+", bundle: uiStrings\)\), "[^"]+"\) \{ showStatus = true \} \}/);
assert.ok(rows > 0 && status > rows, 'the Status sheet: Damon chat Chat menu (a row of the open chat), in the Mac\'s language');
// A menu row closes the Chat menu first, then runs its action after a delay (a sheet over a sheet would not open);
// VoiceOver reads the row's title (Status).
const rowFn = conv.slice(conv.indexOf('private func row('), conv.indexOf('private func findBar('));
const tap = rowFn.slice(rowFn.indexOf('Button(role: role) {'), rowFn.indexOf('} label:'));
const close = tap.search(/\n\s*chatMenu = false\n/), later = tap.match(/DispatchQueue\.main\.asyncAfter\(deadline: \.now\(\) \+ ([\d.]+)\) \{ action\(\) \}/);
assert.ok(close > 0 && later && later.index > close && Number(later[1]) > 0, 'a Chat menu row closes the menu, then opens its sheet');
assert.match(rowFn, /\} label: \{ Label\(title, systemImage: icon\)/, 'the row\'s title is its label (VoiceOver)');
assert.equal(conv.split('showStatus = true').length - 1, 1, 'Status opens only from the Chat menu');
assert.doesNotMatch(conv, /ToolbarTitleMenu/, 'the old title menu (and its Status button) is gone');
assert.match(conv, /\.sheet\(isPresented: \$showStatus\) \{ if let id = c\.current \{ StatusSheet\(sessionId: id\) \} \}/);

// Data stays data: the sheet shows the Mac's texts verbatim (no Markdown, no localization lookup).
const sheet = ui.slice(ui.indexOf('struct StatusSheet: View'), ui.indexOf('// END StatusSheet'));
assert.ok(sheet.length > 500, 'StatusSheet is in UI.swift');
for (const field of ['i.text', 'w.reason', 't.title', 'r', 'p.title', 'line', 'ch.title', 'cm.subject']) {
  assert.ok(sheet.includes(`Text(verbatim: ${field})`), `${field} is shown verbatim`);
}
assert.doesNotMatch(sheet, /Markdown\(|LocalizedStringKey\((i|t|p|w)\./, 'no Markdown or localization of the Mac\'s texts');
console.log(`tether status: ${cases.length} shared cases, read-only route, data shown verbatim`);
