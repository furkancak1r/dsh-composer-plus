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
// The old `damonChat` gate took the approval from the Damon chat's rows (Show the chat stores `chatShown`; a key such as
// `damonChatShown` must not trip this check).
assert.doesNotMatch(conv, /\bdamonChat\b/, 'the Damon chat keeps the Approve button under the reply');
assert.doesNotMatch(conv, /approval: [^,)\n]*\? nil : approval\b|let approval = [^\n]*\bdamon\b/, 'no chat drops the approval of its rows');
assert.match(conv, /default: lineRow\(row, findIndex, hits\.count, approval: approval, read: read\)/, 'every chat passes the approval to its rows');
// Damon chat → Chat menu (…) → Status. The … button is a direct item of the top bar, not inside the `if damon { … } else
// { … }` branch, so the Damon chat has it too; no modifier hides the top bar.
const bar = conv.slice(conv.indexOf('.toolbar {'), conv.indexOf('.sheet(isPresented: $chatMenu)'));
const button = bar.search(/Button \{ chatMenu = true \} label: \{[^\n]*\.accessibilityLabel\(Text\("Chat menu"\)\)/);
// Brace depth before a place (comments and strings left out): `.toolbar { ToolbarItem(…) {` is 2; inside an `if` it is more.
const depth = (s) => [...s.replace(/\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"/g, '')].reduce((d, ch) => d + (ch === '{') - (ch === '}'), 0);
assert.ok(button > 0 && depth(bar.slice(0, button)) === 2, 'the Chat menu button: in every chat, VoiceOver label "Chat menu"');
const body = conv.slice(conv.indexOf('var body: some View {'), conv.indexOf('private func endEdit()'));
assert.doesNotMatch(body, /\.(?:toolbar|toolbarVisibility)\([^)\n]*for: [^)\n]*\.navigationBar|\.navigationBarHidden\(/, 'no modifier hides the top bar and its … button');
assert.match(conv, /\.sheet\(isPresented: \$chatMenu\) \{ chatMenuSheet \}/, 'the button opens the Chat menu');
const menu = conv.slice(conv.indexOf('private var chatMenuSheet: some View'), conv.indexOf('private func row('));
const rows = menu.search(/NavigationStack \{\s*List \{\s*if let id = c\.current \{/);
const status = menu.search(/if damon, c\.plus\.contains\("assistant-todos"\) \{ row\(LocalizedStringKey\(String\(localized: "status\.title", defaultValue: "[^"]+", bundle: uiStrings\)\), "[^"]+"\) \{ showStatus = true \} \}/);
assert.ok(rows > 0 && status > rows, 'the Status sheet: Damon chat Chat menu (a row of the open chat), in the Mac\'s language');
// A menu row closes the Chat menu first, then runs its action after a delay (a sheet over a sheet would not open);
// VoiceOver reads the row's title (Status).
const delay = conv.match(/private func row\([^\n]*\{\n\s*Button\(role: role\) \{\n\s*chatMenu = false\n\s*DispatchQueue\.main\.asyncAfter\(deadline: \.now\(\) \+ ([\d.]+)\) \{ action\(\) \}\n\s*\} label: \{ Label\(title, systemImage: icon\)/);
assert.ok(delay && Number(delay[1]) > 0, 'a Chat menu row closes the menu, then opens its sheet');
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
