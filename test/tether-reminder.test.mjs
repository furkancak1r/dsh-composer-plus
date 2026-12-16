// Tether's reminder notification (Furkan, 2026-12-15): a run of Damon's chat that delivers a reminder (a dsh scheduled
// delivery whose prompt starts with "Hatırlatma") pushes as a reminder; every other run keeps Turn finished. One table
// with Tether (test/fixtures/reminder-deliveries.json; the iOS ReminderTests read it too). The gateway's payload has
// its own test (test/tether-gateway.test.mjs, "push: Notifications only from Damon ...").
import './temp-home.mjs';
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { reminderDelivery, reminderRun } from '../index.js';
import { PUSH_WORDS } from '../tether/gateway/server.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const table = JSON.parse(read('test/fixtures/reminder-deliveries.json'));
assert.ok(table.cases.length >= 10);
for (const { text, reminder } of table.cases) assert.equal(reminderDelivery(text), reminder, JSON.stringify(text));
assert.equal(reminderDelivery(undefined), false);

// The run: only a scheduled prompt counts (a typed "Hatırlatma" text is yours, a [SCHEDULE CHANGE] notice is no delivery),
// and only the events of this run (from `from`).
const msg = (seq, kind, text) => ({ seq, type: 'user/message', data: { source: { kind }, content: [{ type: 'text', text }] } });
const yes = table.cases.find((c) => c.reminder).text, no = table.cases.find((c) => !c.reminder && c.text.startsWith('[SCHEDULE REMINDER]')).text;
const say = (seq) => ({ seq, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'Su iç.' }] } } });
const log = [msg(1, 'schedule', yes), { seq: 2, type: 'turn/start' }, say(3), { seq: 4, type: 'turn/end', data: { reason: { kind: 'completed' } } },
  { seq: 5, type: 'turn/start' }, msg(6, 'schedule', no), say(7), { seq: 8, type: 'turn/end', data: { reason: { kind: 'completed' } } }];
assert.equal(reminderRun(log, 0), true, 'a run with a reminder delivery');
assert.equal(reminderRun(log, 4), false, 'an automation run (an older run had the reminder)');
assert.equal(reminderRun([msg(1, 'user', yes)]), false, 'a typed text is not a delivery');
assert.equal(reminderRun([msg(1, 'schedule', yes.replace('[SCHEDULE REMINDER]', '[SCHEDULE CHANGE]'))]), false);
assert.equal(reminderRun([{ seq: 1, type: 'user/message', data: { source: { kind: 'schedule' }, content: 'x' } }]), false, 'content that is not a list');

// The Host pushes a reminder only for Damon's run (`run` is set only for the assistant chat), with the same words.
const host = read('index.js');
assert.match(host, /const title = run !== undefined && reminderRun\(events, run\.from\) \? 'Reminder' : 'Turn finished';\n\s*if \(words\) mobile\?\.push\(title, words, agent\.id\);/, 'Damon\'s reminder run pushes as Reminder');
assert.match(host, /- Reminders \("remind me"\): use schedule_create [^\n]*Start the task's prompt with "Hatırlatma"[^\n]*start no other scheduled task with that word\./, 'the Assistant prompt marks reminders');

// The gateway's word is Tether's (Localizable.xcstrings: test/tether-push-text.test.mjs checks every PUSH_WORDS.tr).
assert.equal(PUSH_WORDS.tr.Reminder, 'Hatırlatma');

// Tether: the category, the sound, the per-Mac Reminders switch and the local alert use the same names as the gateway.
const core = read('tether/ios/Sources/Core.swift'), ui = read('tether/ios/Sources/UI.swift');
assert.match(ui, /UNNotificationCategory\(identifier: "reminder", actions: \[\], intentIdentifiers: \[\], options: \[\.hiddenPreviewsShowTitle\]\)/, 'the reminder category is registered');
assert.match(core, /UNNotificationSound\(named: UNNotificationSoundName\("reminder\.caf"\)\)/, 'the local alert has the same sound');
assert.ok(readFileSync(new URL('../tether/ios/Resources/reminder.caf', import.meta.url)).subarray(0, 4).toString('latin1') === 'caff', 'reminder.caf is a Core Audio file');
assert.match(core, /static let remindersKey = "notifyReminders"/);
assert.match(core, /static let notifyKeys = \[notifyKey, hoursKey, fromKey, toKey, damonOnlyKey, remindersKey\]/, 'Reminders is a per-Mac setting');
assert.match(ui, /Toggle\("Reminders", isOn: \$c\.notifyReminders\)/, 'Settings has the Reminders switch');
assert.match(core, /reminders: notifyReminders/, 'syncPush sends it to the Mac');
const strings = JSON.parse(read('tether/ios/Resources/Localizable.xcstrings')).strings;
assert.equal(strings.Reminder?.localizations?.tr?.stringUnit?.value, 'Hatırlatma');
assert.equal(strings.Reminders?.localizations?.tr?.stringUnit?.value, 'Hatırlatmalar');
console.log('tether reminder: Hatırlatma deliveries push as Reminder (one table with Tether), its own sound, category and switch');
