// Tether's tab bar (2026-11-09): the Assistant took the slot of the Agents tab, the Agents screen is gone, and Tether opens
// on the Assistant. CI has no Swift, so this checks the contract in the source; the behavior has XCTests
// (tether/ios/Tests: testTabs, testOpenFromOtherTab, testAdoptKeepsNotify, testAssistantStatusAndMark).
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { RPC, PLUS } from '../tether/gateway/server.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const core = read('tether/ios/Sources/Core.swift'), ui = read('tether/ios/Sources/UI.swift');
const body = (src, head) => { const i = src.indexOf(head); assert.ok(i >= 0, `source has ${head}`); return src.slice(i, src.indexOf('\n    }\n', i)); };

// The tab bar: Sessions, Damon (the assistant, in the slot of the old Agents tab), Settings, in this order. No Agents tab
// or screen. The assistant's tab has its fixed name (`assistantName`, the Host's ASSISTANT_NAME: test/tether-approve.test.mjs).
// Since 2026-12-07 the middle tab is Quick chat when the Mac on screen has no `assistant` route (Assistant off, or an
// older Composer Plus); unknown routes keep Damon (`assistantTabAvailable`, XCTest in testLANOnly).
const root = body(ui, 'TabView(selection: $c.tab)');
assert.deepEqual([...root.matchAll(/\.tag\(Client\.Tab\.(\w+)\)/g)].map((m) => m[1]), ['sessions', 'assistant', 'settings']);
assert.match(root, /SessionsView\(\)\.tabItem \{ Label\("Sessions"[^\n]*\.tag\(Client\.Tab\.sessions\)\n\s*Group \{\s*if damonTab \{ AssistantTab\(\) \} else \{ QuickChatTab\(\) \}\s*\}\s*\.tabItem \{ Label\(damonTab \? assistantName : String\(localized: "Quick chat"\)[^\n]*\n[^\n]*\.tag\(Client\.Tab\.assistant\)\n\s*SettingsView\(\)\.tabItem \{ Label\("Settings"[^\n]*\.tag\(Client\.Tab\.settings\)/);
assert.match(ui, /let damonTab = c\.assistantTab\n/);
assert.match(core, /var assistantTab: Bool \{ Self\.assistantTabAvailable\(plusKnown: plusKnown, plus: plus\) \}/);
assert.match(core, /nonisolated static func assistantTabAvailable\(plusKnown: Bool, plus: Set<String>\) -> Bool \{ !plusKnown \|\| plus\.contains\("assistant"\) \}/);
assert.doesNotMatch(ui, /AgentsView|Label\("Agents"|navigationTitle\("Agents"\)/, 'no Agents tab or screen');
// Tether opens on the Assistant: at each start and after each pairing. The tab is not saved, so no old saved value (the
// Agents tab) can open a removed screen.
assert.ok(core.includes('enum Tab: CaseIterable { case sessions, assistant, settings }'), 'the tab order: Sessions, Assistant, Settings');
assert.ok(core.includes('@Published var tab = Tab.assistant\n'), 'Tether starts on the Assistant');
assert.match(body(core, 'func adopt('), /tab = \.assistant/);
assert.match(body(core, 'func open(_ sid: String)'), /path = \[sid\]; tab = \.sessions/, 'a chat opens on the Sessions stack');
assert.doesNotMatch(core + ui, /forKey: "(tab|lastTab|selectedTab)"|AppStorage\("(tab|lastTab|selectedTab)"\)|SceneStorage/, 'the tab is not saved');
// The Assistant tab opens the Mac's assistant chat with the old path (GET /plus/assistant), only when the Mac's gateway has
// the route (an older gateway answers 403 to each call).
const at = ui.indexOf('struct AssistantTab: View'); assert.ok(at >= 0, 'UI.swift has AssistantTab');
const tab = ui.slice(at, ui.indexOf('\n}\n', at));
assert.match(tab, /\.task\(id: ready && c\.plus\.contains\("assistant"\)\)/);
assert.match(tab, /guard c\.tab == \.assistant, c\.state == \.connected, c\.plus\.contains\("assistant"\) else \{ return \}/);
assert.match(tab, /try await c\.openAssistant\(\)/);
assert.match(tab, /\.task\(id: c\.state == \.connected && !c\.plusKnown\) \{[\s\S]*await c\.refreshMe\(\)/, 'a failed /me is asked again, not an endless spinner');
assert.match(body(core, 'func openAssistant()'), /plusCall\("assistant"\)/);
assert.deepEqual(PLUS.get('assistant'), ['GET']);
// The Sessions toolbar has no Assistant button now: the tab is the way in.
assert.doesNotMatch(body(ui, 'struct SessionsView: View'), /openAssistant/);

// Damon's chat has no Back (2026-11-18): Main menu goes to Sessions, and the Mac switch at the top left opens the
// other Mac's Damon chat (`openDamon`: switchMac, then the Damon tab). The other chats keep Back. XCTest: testOpenDamonOnOtherMac.
// Since 2026-12-07 Main menu is a right swipe from the left edge (`menuSwipe`, XCTest in testScrollFollow) and a VoiceOver
// action, both only in the Damon chat; the ☰ button is gone.
const conv = ui.slice(ui.indexOf('struct ConversationView: View'), ui.indexOf('\n}\n', ui.indexOf('struct ConversationView: View')));
assert.match(conv, /private var damon: Bool \{ c\.current != nil && c\.current == c\.assistantId \}/);
assert.match(conv, /\.navigationBarBackButtonHidden\(damon\)/);
assert.match(conv, /if damon \{\s*ToolbarItemGroup\(placement: \.topBarLeading\) \{\s*(?:\/\/[^\n]*\n\s*)*MacPicker\(damon: true\)\s*\}/);
assert.match(conv, /\.simultaneousGesture\(menuSwipeGesture\)\n\s*\.accessibilityAction\(named: Text\("Main menu"\)\) \{ if damon \{ c\.path = \[\] \} \}/);
assert.match(conv, /DragGesture\(minimumDistance: 20\)\.onEnded \{ v in\s*if damon, menuSwipe\(start: v\.startLocation, translation: v\.translation\) \{ c\.path = \[\] \}/);
assert.match(ui, /func menuSwipe\(start: CGPoint, translation: CGSize\) -> Bool \{\s*start\.x < 24 && translation\.width > 60 && translation\.width > abs\(translation\.height\) \* 1\.5\s*\}/);
assert.match(tab, /MacPicker\(damon: true\)/, 'the Damon tab (Not connected, Assistant off) switches Macs the same way');
assert.match(ui, /private func pick\(_ fp: String\) \{ if damon \{ c\.openDamon\(on: fp\) \} else \{ c\.switchMac\(fp\) \} \}/);
assert.match(body(core, 'func openDamon('), /guard fp != activeFp, pairings\.contains\(where: \{ \$0\.fp == fp \}\) else \{ return \}\s*switchMac\(fp\)\s*tab = \.assistant/);

// Improve prompt shows its text before Send: every async write of the message field (the improvement, its Undo, a sheet's
// text, a send) goes through `put`, which makes a new field (`.id(field)`). A focused field can keep the old text on screen
// (pending autocorrection or input method text), and Send then sends a text that was not shown. XCTest: testPutShowsNewText.
// The focus names the field, so the new field gets it in the same update: a later Bool `focused = true` changed nothing
// while the old field still had the focus, and the old field's removal then closed the keyboard (XCTest testPutShowsNewText).
assert.match(conv, /private func put\(_ t: String, focus: Bool = false\) \{\s*let keep = focused \|\| focus\s*text = t; field \+= 1\s*if keep \{ focusedField = field \}/);
assert.match(conv, /@FocusState private var focusedField: Int\?\n\s*private var focused: Bool \{ focusedField != nil \}/);
assert.match(conv, /TextField\([^\n]*text: \$text, axis: \.vertical\)[^\n]*\.focused\(\$focusedField, equals: field\)[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*\.id\(field\)/);
const wand = conv.slice(conv.indexOf('@ViewBuilder private var improveButton'), conv.indexOf('/// ↶ on your own messages'));
assert.match(wand, /put\(better\); improved = \(draft, better\)/);
assert.match(wand, /put\(u\.before\); improved = nil/);
assert.doesNotMatch(wand, /\btext = /, 'the wand writes the field only through put');
assert.match(conv, /\.onChange\(of: c\.draftPushed\) \{ put\(c\.draft\(c\.current\), focus: true\) \}/);
assert.match(conv, /func send\(\) \{[^]*?put\(""\); images = \[\]/);
// The prediction row (Furkan's screenshot, 2026-11-18: the improved-looking text stayed in the row above an empty field)
// and every other app write go through put too; only the first read of the draft writes `text` itself.
assert.match(conv, /Button \{ put\(p\.text, focus: true\); c\.prediction = nil \}/);
assert.deepEqual([...conv.matchAll(/(?:\{ |; |^\s*)text (?:=|\+=) /gm)].length, 2, 'text is written only in onAppear and in put');
// Damon's words: the empty field says Ask Damon (the assistant is named Damon, not "Assistant").
assert.match(conv, /damon \? "Ask Damon" : "Ask DeepSeek"/);
assert.match(core, /let assistantName = "Damon"\n/, 'the key "Ask Damon" names the fixed assistant name');
assert.match(conv, /if let p = c\.prediction, [^\n]*, improving == nil \{/, 'no guess row while Improve prompt runs');
// The line under the composer is gone (Furkan, 2026-12-07): no folder, model or token text stays there. The composer is
// the last view of the bottom inset, so no line (and no folder name in place of Damon) can come back under it.
assert.doesNotMatch(conv, /statusLine/);
const inset = conv.slice(conv.indexOf('.safeAreaInset(edge: .bottom, spacing: 0) {'));
assert.match(inset, /^\.safeAreaInset\(edge: \.bottom, spacing: 0\) \{\n\s*VStack\(spacing: 0\) \{\n(?:\s*\/\/[^\n]*\n)*\s*firstBar\n\s*if barCount[^\n]*\{ activityLine\(barCount\) \}\n\s*composer\n\s*\}\.background\([^\n]*\)\n\s*\}\n/, 'nothing under the composer: the inset ends after its VStack');
assert.equal(conv.split('.safeAreaInset(edge: .bottom').length - 1, 1, 'one bottom inset: the bars and the composer');
// The line's context warning moved to Model and tools (7e21ce12): the warning and Compact context show there when hot.
assert.match(conv, /if contextIsHot \{\n\s*VStack\(alignment: \.leading, spacing: 6\) \{\n\s*Text\("Context is almost full\.[^\n]*\n\s*if c\.commands\.contains\(where: \{ \$0\.name == "compact" \}\) && !c\.running \{\n\s*Button \{ controls = false; c\.run \{ try await c\.execute\("\/compact"\) \} \}/, 'the context warning and Compact context in Model and tools');
assert.match(conv, /private var contextIsHot: Bool \{ contextHot\(contextShareNow\) \}/, 'the warning shows when the context is almost full');

// The RPCs that only the Agents screen used are not allowed now; the chat's goal, preset, permission and command RPCs
// stay. Each RPC that Tether calls by name is in the allowlist.
for (const m of ['subagents/prompt', 'subagents/interruptByParent', 'skills/list']) {
  assert.ok(!RPC.has(m), `${m} is not allowed (only the Agents screen used it)`);
  assert.ok(!core.includes(`"${m}"`), `Tether does not call ${m}`);
}
for (const m of ['goals/get', 'goals/create', 'goals/edit', 'goals/clear', 'agentPresets/list', 'agentPresets/select', 'permissionPresets/catalog', 'commands/list', 'commands/execute']) assert.ok(RPC.has(m), `${m} stays`);
const called = [...new Set([...core.matchAll(/rpc\("([^"]+)"\s*[,)]/g)].map((m) => m[1]))].filter((m) => !m.startsWith('$'));
assert.ok(called.length >= 20, `found ${called.length} RPC calls`);
for (const m of called) assert.ok(RPC.has(m), `Tether calls ${m}: it is in RPC`);
console.log('tether-assistant-tab: Assistant in the Agents slot, Tether opens on it, Agents removed ok');
