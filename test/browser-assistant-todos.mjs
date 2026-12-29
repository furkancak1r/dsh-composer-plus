// Real-app check of "Assistant to-do list" on each dsh given: a fake model, a throwaway DSH_HOME and HOME, two made-up
// projects (acme-web and weather-cli). Never the normal DSH_HOME, no real model. Headless.
// 1. The assistant chat: "Remember: buy milk" → the fake model calls todo_list_add (the assistant has the two tools and
//    Assistant always free lets them run); the request carries the list as runtime context and the section. The card
//    stack shows at the right of the chat by default (in dsh's chat body, over no message, not in dsh's right sidebar); the
//    user's own critical items are behind the Decisions button of the Notes tab (its label "Decisions: 1" counts them), in
//    its dialog. An ordinary item of the user (no critical mark) is saved, but the button and the tab do not count it.
// 2. Done (in the Notes dialog) sends "Note done: <item>" once as the user's message and the row leaves at once; the
//    focus stays in the dialog. "Do this for me: …" sent: the agent gives the item to itself, a Running card. Write in
//    the message box of that card goes after a claimed command (/goal), nothing is sent.
// 3. "Is it done?" → the fake model calls todo_list_remove (reason completed): the item leaves the stack.
// 4. Remove (Notes dialog): keyboard Enter, no confirmation, the item is gone on the Host; the focus stays in the
//    dialog, and after Esc it is in the panel (the button is gone: the panel title).
// 5. Reload: the list is still there (Host file). Another chat has no stack and no to-do tools.
// 6. Switch off in Settings: no stack, no tools, no context; on again: the stack is back. No page errors.
// 7. Status: "Morning summary please" → status_summary_set; the summary row names today's projects, its window shows the text, a project name opens
//    its row in the Projects section (chats, git branch and commits of the made-up repository). "Research Rome" → a
//    background subagent: a Running card shows it, then it is a Done today card with its result, without Refresh.
//    Refresh updates the list time. Typing 30 keys does not draw the stack.
// 8. Tabs (2026-12-15: they replaced the group headers and the count bar): 2 critical notes of the user (the Notes tab and
//    the button: "Decisions: 2") and 3 Running cards of the assistant, no owner groups; the arrows, Home and End move
//    between the tabs; Enter on the panel title folds it (the tabs stay). After a reload Running shows again, Done not.
//    The turn after "Research Rome" (a subagent and no to-do change) has the to-do nudge in its runtime context.
//    "Queue: <title>" for an item that the backlog review already handled starts no work, and the panel says why: on each
//    tab, in a folded panel, and until your next message.
// 9. Issue #6: todo_list_add with waiting is a "For you" card with "Waiting for you", the reason and Reply, and the
//    For you tab counts it. The ended subagent task is a card of the Done tab (not shown at first); Seen hides it, and
//    it stays hidden after a reload.
// PLAYWRIGHT=/path/to/playwright node test/browser-assistant-todos.mjs /path/to/dsh/lib/bin.js [...]
// NOTES_WRONG=1 is the counter-check: the fake model leaves out the critical mark of "Buy milk", so step 1 must fail.
// The Settings screenshot comes from test/browser-card-stack.mjs (SHOT=1).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, symlink, realpath, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSISTANT_AUTO_QUEUE_PATH, SUBAGENT_LINES } from '../index.js';
import { withoutWords, withWords, wordsBlock } from '../src/user-words.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw Error(`timed out: ${what}`); await pause(250); }
};
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '');
const calls = [];
const fillRequest = 'Fill list.';
const gate = { open: false };
// A long item with an unbroken token: it must wrap and never run under its → and × buttons.
const LONG = 'Check each log line of the nightly import job and note each failed row https://example.com/imports/nightly/2026/staging/failed-rows-with-order-numbers before the meeting';
// QUEUE_PROJECT=direct|host|policy|handover|stop|disable|dispose runs the scoped regression.
let fixtureProjects, resumeAdmission;
const scenario = process.env.QUEUE_PROJECT;
const suspend = ['stop', 'disable', 'dispose'].includes(scenario);
const fake = createServer((req, res) => {
  if (req.url === '/hold-admission') {
    res.setHeader('Connection', 'close');
    resumeAdmission = () => { resumeAdmission = undefined; res.end('continue'); };
    return;
  }
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const parsed = JSON.parse(body); const msgs = parsed.messages ?? [];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (delta, finish) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: parsed.model, choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`);
    const say = (t) => { send({ role: 'assistant', content: t }); send({}, 'stop'); res.end('data: [DONE]\n\n'); };
    const tool = (name, args) => { send({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${randomUUID().slice(0, 8)}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }); send({}, 'tool_calls'); res.end('data: [DONE]\n\n'); };
    const all = msgs.map((m) => textOf(m.content)).join('\n');
    if (/session title/i.test(textOf(msgs.at(-1)?.content))) return say('Demo chat');
    if (/You predict the next message|You complete the message that the user is typing|label a coding task/.test(all)) return say('');
    // Composer Plus's guard notes (installAssistantProgressGuard: "Task discipline: …", "Composer Plus: …") and its hidden
    // notes ("[Composer Plus → Assistant] These to-do items wait for the user …", since 5936b9bc) are not yours.
    const notYours = /^<|^Current runtime context|^Time sampled|^Task discipline:|^Composer Plus: |^\[Composer Plus → /;
    const own = msgs.filter((m) => m.role === 'user').map((m) => textOf(m.content)).filter((t) => !notYours.test(t.trim()));
    // Without the user's words that the Host copies into a task: the worker answers the text around them.
    const newest = withoutWords(own.at(-1) ?? '');
    const system = msgs.filter((m) => m.role === 'system').map((m) => textOf(m.content)).join('\n');
    // dsh's runtime context: "Current runtime context…" before 0.2.2-rc.2, a <system-reminder> block ("The following information describes your current session…") in 0.2.2-rc.2.
    const context = msgs.filter((m) => m.role === 'user' && /^(<system-reminder>\s*)?(Current runtime context|The following information describes your current session)/.test(textOf(m.content).trim())).map((m) => textOf(m.content)).at(-1) ?? '';
    const tools = (parsed.tools ?? []).map((t) => t.function?.name);
    // A tool result after the newest own message: the same turn (dsh adds a new runtime-context message after the result
    // when the list changed, so the last message is not always the tool result).
    const isOwn = (m) => m.role === 'user' && !notYours.test(textOf(m.content).trim());
    const toolMsgs = msgs.slice(msgs.findLastIndex(isOwn) + 1).filter((m) => m.role === 'tool');
    const after = toolMsgs.length > 0;
    const result = after ? textOf(toolMsgs.at(-1).content) : '';
    // The id of a to-do item in the runtime context: `- 0a1b2c3d (owner user, critical): "Buy milk"` (index.js todoContext).
    const itemId = (text) => context.split('\n').find((line) => /^- [0-9a-f]{8} \(owner /.test(line) && line.endsWith(`): ${JSON.stringify(text)}`))?.slice(2, 10) ?? 'ffffffff';
    // dsh 0.2.3+ keeps a chat's first system message and withdraws a disposed section with a notice (upgrade guide
    // v0.2.2-rc.5/system-prompt-integrations), so the section text can stay in that message after the switch goes off. The
    // notice is a later message (a <system-reminder> user message for a model without mid-chat system messages).
    const retired = all.includes('The earlier instructions from composer-plus:assistant-todos no longer apply.');
    // Project memory's review is a background call after a turn, not a message of the user: "nothing was sent" does not
    // count it (it came at random times and made the check flaky, also on main cd1ff110).
    if (!/^You keep the long-term memory/.test(system)) calls.push({ at: performance.now(), newest, system, context, tools, after, result, retired });
    if (/Remember: buy milk/.test(newest) && !after) return tool('todo_list_add', { text: 'Buy milk', owner: 'user', ...(process.env.NOTES_WRONG === '1' ? {} : { critical: true }) });
    if (/Remember: call the bank/.test(newest) && !after) return tool('todo_list_add', { text: 'Call the bank', owner: 'user', critical: true });
    if (/Remember: water the plants/.test(newest) && !after) return tool('todo_list_add', { text: 'Water the plants', owner: 'user' });
    if (/Forget the plants/.test(newest) && !after) return tool('todo_list_remove', { id: itemId('Water the plants'), reason: 'removed by user' });
    if (/^Do this for me: Call the bank$/.test(newest.trim()) && !after) return tool('todo_list_add', { text: 'Call the bank', owner: 'agent' });
    if (/Is the milk done\?/.test(newest) && !after) return tool('todo_list_remove', { id: itemId('Buy milk'), reason: 'completed' });
    if (/Wait for the ANR path/.test(newest) && !after) return tool('todo_list_add', { text: 'Install ANR', owner: 'agent', waiting: 'Needs the game folder path', critical: true });
    if (/^Add a long one$/.test(newest.trim()) && !after) return tool('todo_list_add', { text: LONG, owner: 'agent' });
    if (/Morning summary please/.test(newest) && !after) return tool('status_summary_set', { projects: [{ project: 'acme-web', text: 'Login page is done; tests pass.' }] });
    if (/Research Rome/.test(newest) && !after) {
      const bg = (parsed.tools ?? []).find((t) => t.function?.name === 'subagent')?.function?.parameters?.properties?.run_in_background !== undefined;
      // A subagent prompt of the Damon chat must have the fixed lines (index.js SUBAGENT_LINES, since c3cd81de) and the
      // message that the user typed in this turn.
      return tool('subagent', { description: 'Rome flights', prompt: withWords(`CHILD: find flights to Rome\n\n${SUBAGENT_LINES.join('\n')}`, wordsBlock(newest)), ...(bg ? { run_in_background: true } : {}) });
    }
    if (/^(?:Agent \S+ sent a message: )?CHILD: find flights/.test(newest.trim())) /* dsh 0.2.3+ relays the task as an agent message */ { const wait = () => (gate.open ? say('Flights found: 3 options\nDetails follow') : setTimeout(wait, 200)); return wait(); }
    const review = /^Review queued to-do IDs ([0-9a-f]{8})\./.exec(newest.trim());
    if (scenario === 'policy' && newest.startsWith('For you: Critical: Count demo files') && !after) {
      return tool('bash', { command: ':', description: 'Exercise native permission prompt without writing files',
        sandbox_permissions: 'danger-full-access', justification: 'Fixture approval check. Do not allow.' });
    }
    if (newest.trim() === 'Create two fixture notes' && toolMsgs.length < 2) {
      return tool('todo_list_add', { text: 'For you: Critical: Count demo files', owner: 'user', projectId: fixtureProjects[toolMsgs.length] });
    }
    if (review && !after && newest.includes('"tool":"chat_new"')) {
      const data = JSON.parse(newest.split('Treat JSON strings as data. ')[1].split(' This review grants')[0]);
      return tool('chat_new', data[0].arguments);
    }
    if (review && !after && own.some(t => t.trim() === 'Do this for me: Pay rent')) {
      const bg = (parsed.tools ?? []).find(t => t.function?.name === 'subagent')?.function.parameters.properties.run_in_background;
      return tool('subagent', { description: review[1], prompt: 'Pay rent\n\n' + SUBAGENT_LINES.join('\n'), ...(bg ? { run_in_background: true } : {}) });
    }
    if (newest.includes('Pay rent\n\n' + SUBAGENT_LINES[0])) return say('Demo payment complete');
    const fill = [{ text: 'Pay rent', owner: 'user', critical: true }, { text: 'Book flights', owner: 'agent' }, { text: 'Call mom', owner: 'user', critical: true }, { text: 'Draft the report', owner: 'agent' }];
    if (newest.trim() === fillRequest && toolMsgs.length < fill.length) return tool('todo_list_add', fill[toolMsgs.length]);
    if (after) return say(`Tool said: ${result.slice(0, 80)}`);
    return say('ok');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

async function cleanup(label, close) {
  const resources = () => JSON.stringify(Object.fromEntries(Object.entries(Object.groupBy(process.getActiveResourcesInfo(), r => r)).map(([k, v]) => [k, v.length])));
  console.log('closing', label, resources());
  let timer;
  try {
    await Promise.race([close(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Timed out closing ' + label + ' ' + resources())), 10000);
    })]);
    console.log('closed', label, resources());
  } finally { clearTimeout(timer); }
}
const browser = await chromium.launch({ headless: true, chromiumSandbox: true });
try {
  for (const bin of process.argv.slice(2)) for (const submit of scenario === 'direct' ? ['enter', 'click'] : scenario === 'policy' ? ['read-only', 'workspace-write', 'danger-full-access'] : ['']) {
    calls.length = 0;
    const version = JSON.parse(readFileSync(join(bin, '../../package.json'), 'utf8')).version;
    console.log(`dsh ${version}`);
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-assistant-todos-')));
    const dshHome = join(home, '.dsh');
    const profile = join(dshHome, 'profiles/web');
    const ledger = () => JSON.parse(readFileSync(join(dshHome, 'storages/dsh-composer-plus/assistant-auto-queue.json'), 'utf8'));
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'assistant-todos-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
    // contextWindow: dsh keeps 65,536 tokens free, so a window of 100,000 leaves little space for this long chat. dsh 0.3.0
    // compacted it in the middle of a check (an extra model call). These steps do not test compaction: the window is large
    // enough for the whole chat.
    await writeFile(join(profile, 'cordis.patch.yml'), `- id: ui-settings-general
  name: "@deepseek-ai/dsh-client-ui-settings-general"
  config:
    welcomeNoticeVersion: 2026-09-28.1
- id: llm-pi-ai
  config:
    providers:
      demo:
        displayName: Demo
        api: openai-completions
        baseURL: http://127.0.0.1:${fakePort}/v1
        apiKeyEnv: DEMO_KEY
        retryPolicy: { mode: normal, maxRetries: 0 }
        models:
          - { id: demo, name: Demo model, contextWindow: 1000000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
    const dir = join(home, 'projects', 'acme-web'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'README.md'), '# acme-web\n');
    const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'demo', GIT_COMMITTER_EMAIL: 'demo@example.com' };
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir, env: gitEnv }); execFileSync('git', ['add', '.'], { cwd: dir, env: gitEnv });
    execFileSync('git', ['commit', '-q', '-m', 'Add the login page'], { cwd: dir, env: gitEnv }); execFileSync('git', ['switch', '-q', '-c', 'feature/login'], { cwd: dir, env: gitEnv });
    const otherWid = randomUUID();
    const otherDir = join(home, 'projects', 'weather-cli');
    await mkdir(otherDir);
    const wid = randomUUID(); const now = new Date().toISOString();
    await mkdir(join(dshHome, 'storages'), { recursive: true });
    // Automatic queue is on by default (test/assistant-queue-start.test.mjs). These steps switch it on where they need it.
    await mkdir(join(dshHome, 'storages/dsh-composer-plus'), { recursive: true });
    await writeFile(join(dshHome, 'storages/dsh-composer-plus/assistant-auto-queue.json'), JSON.stringify({ on: false, backlog: {}, claims: {}, effects: {} }));
    await writeFile(join(dshHome, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [wid, otherWid], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: wid }, tables: { workspaces: {
        [otherWid]: { path: otherDir, title: 'weather-cli', sessionIds: [], createdAt: now, updatedAt: now },
        [wid]: { path: dir, title: 'acme-web', sessionIds: [], createdAt: now, updatedAt: now } } } }));
    // Delay only the fixture prompt between admission and native followup.
    // The installed files, controller dispatch, permissions and loop stay intact.
    const hold = `import { registerHooks } from 'node:module';
      registerHooks({ load(url, context, next) {
        const result = next(url, context);
        if (!url.endsWith('/dsh-api-session-controller/lib/index.js')) return result;
        const source = Buffer.from(result.source).toString();
        const token = 'else agent.followup(message);';
        if (!source.includes(token)) throw Error('controller admission point changed');
        return { ...result, source: source.replace(token, "else { if (request.content[0]?.text?.startsWith('For you: Critical: Count demo files')) await fetch('http://127.0.0.1:${fakePort}/hold-admission'); agent.followup(message); console.log('fixture-followup', request.requestId); }") };
      }});`;
    const preload = suspend ? ['--import', 'data:text/javascript,' + encodeURIComponent(hold)] : [];
    resumeAdmission = undefined;
    const probe = createServer();
    await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
    const port = String(probe.address().port);
    await new Promise(resolve => probe.close(resolve));
    let log, child;
    const startHost = () => {
      child = spawn(process.execPath, [...preload, bin, '--profile', 'web', '--port', port, '--no-open'], { cwd: dir,
        env: { ...process.env, HOME: home, DSH_HOME: dshHome, DSH_PERMISSION_MODE: scenario === 'policy' ? submit : 'workspace-write', DEMO_KEY: 'demo', TZ: 'Europe/Istanbul', npm_config_cache: join(tmpdir(), 'npm-cache'), npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
      log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    };
    const stopHost = async () => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const exit = new Promise(resolve => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exit;
    };
    startHost();
    const errors = []; let context; let page; let passed = false;
    const note = (line) => console.log(`  ${line}`);
    try {
      for (let i = 0; i < 200 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      context = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Istanbul', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.features') === null) localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false,"worktreeChats":false,"copyProjectPath":false,"projectPin":false}'); });
      // The Sürüyor filter (Furkan, 2026-11-24): most steps check the assistant's items without a task, so this test starts on
      // "Damon's queue" (test/browser-running-filter.mjs checks the default, Working); step 7 picks Working for its task.
      await context.addInitScript(() => { if (localStorage.getItem('dsh-composer-plus.status-running-filter') === null) localStorage.setItem('dsh-composer-plus.status-running-filter', 'todo'); });
      page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      for (const name of [/^Continue$/, /^Configure later$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
      }
      const close = page.getByRole('dialog', { name: /^Get started$/ }).getByRole('button', { name: /^Close$/ });
      if (await close.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await close.click(); await close.waitFor({ state: 'hidden' }); }
      const input = page.locator('[data-composer-input]'); await input.waitFor({ timeout: 20000 });
      const settings = async () => {
        const direct = page.getByRole('button', { name: 'Settings', exact: true });
        if (await direct.isVisible()) await direct.click();
        else { await page.getByRole('button', { name: 'Account menu', exact: true }).click(); await page.getByRole('menuitem', { name: /^Settings/ }).click(); }
        await page.getByText('Composer Plus', { exact: true }).click();
        await page.locator('[data-composer-plus-settings]').waitFor();
      };
      const back = async () => {
        const overlay = page.locator('[class*="_overlay"]').filter({ has: page.locator('[data-composer-plus-settings]') });
        const button = overlay.getByRole('button', { name: /^Close$/ });
        if (await button.count()) await button.first().click(); else await page.keyboard.press('Escape');
        await overlay.waitFor({ state: 'detached' }); await pause(400);
      };
      const clear = async () => { await input.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Escape'); };
      const send = async (text) => { await clear(); await page.keyboard.type(text, { delay: 5 }); await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); };
      const panel = page.locator('[data-composer-plus-todos]');
      // The card stack: the user's own critical items are behind the Decisions button (rows `[data-note]` of its
      // dialog); every other item and task is a card `li.cp-cs-card[data-card=sorun|senden|suruyor|bitti]` in its group (a
      // group folds by itself when it does not fit, so `open(group)` first where a check needs the card in view).
      const notesBtn = panel.locator('button[data-composer-plus-decide]');
      // The text of the English UI, not the key `decide.title`: the unit tests have a stub translator, a real dsh does not.
      const notesLabel = (n) => `Decisions: ${n}`;
      const notesWait = async (n, what) => {
        await until(async () => {
          await open('notes');
          return notesBtn.evaluateAll((buttons, label) => buttons.length === 1 && buttons[0].getAttribute('aria-label') === label, notesLabel(n));
        }, what, 30000);
        assert.equal((await tabCounts()).notes, String(n), 'critical notes count in the Notes tab (one decision center)');
      };
      const dlg = page.locator('dialog[data-composer-plus-decide]');
      const noteRow = (text) => dlg.locator('[data-note]').filter({ hasText: text });
      const openNotes = async () => { await notesBtn.click(); await dlg.waitFor({ timeout: 10000 }); };
      const closeNotes = async () => { await page.keyboard.press('Escape'); await until(async () => (await dlg.count()) === 0, 'Esc closes the dialog', 5000); };
      const inDialog = () => page.evaluate(() => document.activeElement?.closest('dialog[data-composer-plus-decide]') != null);
      const cards = (kind, text = '') => panel.locator(`li.cp-cs-card[data-card="${kind}"]`).filter({ hasText: text });
      // The tabs (Sorun only with cards, Senden, Sürüyor, Bitti, Notlar): only the open tab's cards are in the page, so
      // `open(tab)` first where a check needs a card.
      const tab = (g) => panel.locator(`[role="tab"][data-tab="${g}"]`);
      const open = async (g) => {
        const t = tab(g); await t.waitFor({ timeout: 20000 });
        if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
        await until(async () => (await t.getAttribute('aria-selected')) === 'true' && (await panel.getAttribute('data-open')) === 'true', `the ${g} tab shows`, 5000);
      };
      /** Each tab: [tab, name, count, selected] (an empty list while the panel is not drawn). */
      const tabInfo = () => panel.locator('[role="tablist"] [role="tab"]').evaluateAll((els) => els.map((e) => [e.dataset.tab, e.firstElementChild?.textContent ?? '', e.querySelector('.cp-td-count')?.textContent ?? '', e.getAttribute('aria-selected')]));
      const tabCounts = async () => Object.fromEntries((await tabInfo()).map(([g, , n]) => [g, n]));
      /** The rows of a card's "…" menu (dsh's Menu, portaled); a card shows its buttons on hover. Esc closes it. */
      const menuOf = async (card) => {
        await card.hover(); await card.locator('button[data-more]').click();
        const rows = page.getByRole('menuitem'); await rows.first().waitFor({ timeout: 5000 });
        const names = (await rows.allInnerTexts()).map((s) => s.trim());
        await page.keyboard.press('Escape'); await until(async () => (await page.getByRole('menuitem').count()) === 0, 'Esc closes the menu', 5000);
        return names;
      };
      const assistantRow = () => page.locator('button[aria-label="Damon"]');
      const filter = async (f) => { await open('suruyor'); const c = panel.locator(`button.cp-cs-chip[data-filter="${f}"]`); if ((await c.getAttribute('aria-pressed')) !== 'true') await c.click(); };

      // Settings: the row has its screenshot and is on by default.
      await settings();
      const predict = page.getByRole('switch', { name: 'Next message prediction' });
      if (await predict.getAttribute('aria-checked') === 'true') await predict.click();
      const sw = page.getByRole('switch', { name: 'Assistant status panel', exact: true });
      await sw.waitFor({ timeout: 10000 });
      assert.equal(await sw.getAttribute('aria-checked'), 'true', 'on by default');
      assert.equal(await sw.locator('xpath=..').locator('[data-composer-plus-shot="assistantTodos"]').count(), 1, 'the row has its screenshot');
      await back();

      // 1. The assistant chat; the agent adds an item.
      await assistantRow().click();
      await until(async () => (await page.locator('[data-composer-plus-assistant]').count()) === 0, 'assistant chat open');
      const sessionId = await until(async () => (await page.evaluate(async () => (await (await fetch('/api/composer-plus.assistant-status')).json()).sessionId)), 'assistant id');
      const autoQueue = (on) => page.evaluate(async ({ path, on }) => {
        const response = await fetch(path, on === undefined ? {} : {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on }),
        });
        if (!response.ok) throw new Error(`Auto queue ${response.status}: ${await response.text()}`);
        return response.json();
      }, { path: ASSISTANT_AUTO_QUEUE_PATH, on });
      fixtureProjects = [wid, otherWid];
      if (process.env.QUEUE_PROJECT) {
        const title = 'For you: Critical: Count demo files';
        await autoQueue(true);
        if (scenario === 'direct') {
          await page.reload();
          await input.waitFor({ timeout: 20000 });
          await assistantRow().click();
        }
        await send('Create two fixture notes');
        const items = () => JSON.parse(readFileSync(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8')).lists[sessionId];
        await until(() => calls.some(c => c.after && c.result.includes(otherWid)), 'both project items');
        const selected = items().find(i => i.projectId === wid);
        const command = 'Do this for me: [' + wid + '] ' + title;
        const approve = page.getByRole('button', { name: 'Allow once', exact: true }).first();
        const direct = ['direct', 'host', 'policy'].includes(scenario);
        const before = calls.length;
        let capturedToken;
        if (direct) {
          const url = '/api/composer-plus.assistant-todos';
          const snapshot = await page.evaluate(async path => (await fetch(path)).json(), url + '?sessionId=' + sessionId);
          const { scopeToken } = snapshot.items.find(i => i.id === selected.id);
          assert.match(scopeToken ?? '', /^[a-f0-9]{64}$/);
          capturedToken = scopeToken;
          if (scenario !== 'direct') {
            const { id, text, projectId, created } = selected;
            const body = { id, sessionId, text, projectId, created, scopeToken, action: 'handover' };
            const responses = await page.evaluate(async ({ url, body }) => Promise.all([1, 2].map(async () => {
              const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
              return response.status;
            })), { url, body });
            assert.deepEqual(responses.sort(), [200, 409]);
          } else {
            await until(async () => {
              assert.deepEqual(errors, []);
              return await panel.count();
            }, 'Damon panel available for handover', 5000);
            {
              const trigger = panel.locator('button[id$="-project-filter"]');
              if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
              const menu = panel.locator('[data-cp-status-project-menu]'); await menu.waitFor({ timeout: 5000 });
              await menu.locator(`[data-cp-status-project="${wid}"]`).click(); await menu.waitFor({ state: 'detached', timeout: 5000 });
            }
            await open('senden');
            const card = panel.locator('[data-key="' + selected.id + '"]');
            await card.hover();
            await card.locator('button[data-more]').click();
            await page.getByRole('menuitem', { name: /Give to.*assistant/i }).click();
            await until(async () => (await input.innerText()).trim().includes('Count demo files'), 'scoped draft');
            const response = page.waitForResponse(r => r.url().endsWith(url) && r.request().method() === 'POST' &&
              r.request().postDataJSON().action === 'handover', { timeout: 10000 });
            if (submit === 'enter') await page.keyboard.press('Enter');
            else await page.locator('[data-composer-seat] button[class*="_primary"]').last().click();
            assert.equal((await response).status(), 200);
          }
          assert.ok(!JSON.stringify(calls).includes(scopeToken));
          assert.equal(await approve.count(), 0);
        } else {
          await send(command);
          await approve.waitFor({ timeout: 10000 });
          assert.equal(calls.filter(c => c.newest.startsWith(title)).length, 0);
          await approve.click();
        }
        if (suspend) {
          await until(() => resumeAdmission, 'native admission suspended', 10000);
          const [effect] = Object.values(ledger().effects);
          assert.equal(effect.state, 'uncertain');
          if (scenario === 'disable') await autoQueue(false);
          if (scenario === 'stop') await page.locator('[data-composer-card] button[aria-label="Stop generating"]').first().click();
          if (scenario === 'dispose') child.kill('SIGTERM');
          await pause(500);
          resumeAdmission();
          await until(() => log.includes('fixture-followup ' + effect.requestId) ||
            (scenario === 'dispose' && child.exitCode !== null), 'suspended admission released', 10000);
          await pause(1200);
          assert.equal(calls.filter(c => c.newest.startsWith(title)).length, 0);
          assert.equal(Object.values(ledger().effects)[0].state, 'uncertain');
          if (scenario === 'disable') {
            await stopHost();
            startHost();
            const reopened = await until(() => log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0], 'restart after uncertain effect');
            await page.goto(reopened);
            await input.waitFor({ timeout: 20000 });
            await assistantRow().click();
            await panel.waitFor({ timeout: 20000 });
            assert.equal((await autoQueue()).on, false);
            await autoQueue(true);
            const before = calls.length;
            await send(command);
            await until(() => calls.slice(before).some(c => c.newest.trim() === command), 'fresh command after restart');
            await pause(1500);
            assert.equal(await approve.count(), 0);
            assert.equal(calls.slice(before).filter(c => c.newest.startsWith('Review queued')).length, 0);
            assert.deepEqual(Object.values(ledger().effects), [effect]);
          }
          passed = true;
          note('PASS suspended admission ' + scenario + ' ' + version);
          continue;
        }
        await until(() => Object.values(ledger().effects).some(e => e.state === 'admitted'), 'child admission', 10000);
        await until(() => calls.some(c => c.newest.startsWith(title)), 'project child model');
        const [effect] = Object.values(ledger().effects);
        const workspaces = JSON.parse(readFileSync(join(dshHome, 'storages/workspace.json'), 'utf8')).tables.workspaces;
        assert.ok(workspaces[wid].sessionIds.includes(effect.sessionId));
        assert.ok(!workspaces[otherWid].sessionIds.includes(effect.sessionId));
        await pause(750);
        assert.equal(calls.filter(c => c.newest.startsWith(title)).length, 1);
        assert.deepEqual(errors, []);
        if (direct) {
          assert.equal(Object.keys(ledger().effects).length, 1);
          assert.equal(calls.slice(before).length, 1, 'one child request and no Damon review or news turn');
          assert.equal(await approve.count(), 0);
        }
        if (direct) {
          assert.ok(!JSON.stringify(calls).includes(capturedToken), 'model never received a scope token');
          assert.ok(!readFileSync(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8').includes(capturedToken));
        }
        if (scenario === 'policy') {
          const expected = submit === 'read-only' ? 'read-only' : 'workspace-write';
          const childCall = calls.find(c => c.newest.startsWith(title));
          assert.ok((childCall.context + childCall.system).includes('Current DSH file policy: ' + expected));
          await page.locator('[data-row-key="session:' + effect.sessionId + '"]').first().click({ timeout: 10000 });
          await approve.waitFor({ timeout: 10000 }); // No approval is granted.
          // A live session's projection cache can still hold its creation
          // defaults until the turn ends. The native approval is the live gate.
          await page.getByRole('button', { name: /^(Deny|Reject|Decline)$/ }).first().click({ timeout: 5000 });
          await until(() => calls.some(c => c.after && c.newest.startsWith(title)), 'denial returned to child');
          const permission = id => JSON.parse(readFileSync(join(dshHome, 'storages/session_projcache/sessions', id + '.json'), 'utf8')).record.rows.permissions.val;
          await until(() => permission(effect.sessionId).sandbox === expected && permission(effect.sessionId).approval === 'ask', 'child policy persisted', 10000);
          assert.ok(!JSON.stringify(calls).includes(capturedToken));
          assert.equal(calls.filter(c => c.newest.startsWith(title) && !c.after).length, 1);
          await page.locator('[data-row-key="workspace:' + wid + '"]').hover();
          await page.getByRole('button', { name: 'New session in acme-web', exact: true }).click();
          await pause(800);
          await send('Check unrelated defaults');
          const unrelated = await until(() => calls.find(c => c.newest.trim() === 'Check unrelated defaults'), 'independent session');
          assert.ok((unrelated.context + unrelated.system).includes('Current DSH file policy: ' + submit));
          const otherId = await input.evaluate(el => el.closest('[data-conversation-session]')?.getAttribute('data-conversation-session'));
          assert.ok(otherId && otherId !== effect.sessionId && otherId !== sessionId);
          await until(() => {
            try { return permission(otherId).sandbox === submit && permission(otherId).approval === (submit === 'danger-full-access' ? 'never' : 'ask'); }
            catch { return false; }
          }, 'unchanged deployment defaults', 10000);
        }
        passed = true;
        note('PASS project ' + scenario + ' ' + submit + ' ' + version);
        continue;
      }
      await send('Remember: buy milk');
      await notesWait(1, 'the Notes button counts the note');
      const add = calls.find((c) => /Remember: buy milk/.test(c.newest) && !c.after);
      assert.ok(add.tools.includes('todo_list_add') && add.tools.includes('todo_list_remove'), 'the assistant has the two tools');
      assert.match(add.system, /Assistant to-do list \(Composer Plus\)/, 'the section');
      assert.match(add.system, /todo_list_add, todo_list_remove/, 'Assistant always free names them');
      const addResult = await until(() => calls.find((c) => /Remember: buy milk/.test(c.newest) && c.after), 'the tool result reached the model');
      assert.match(addResult.result, /^Added [0-9a-f]{8} \(owner user(?:, critical)?\)/, 'Assistant always free lets the tool run');
      // The stack is in dsh's chat body, at the right of the chat by default (Furkan, 2026-11-20; the place button moves it
      // above the chat: test/browser-card-stack.mjs), and not in dsh's right sidebar.
      assert.equal(await panel.count(), 1);
      assert.equal(await panel.evaluate((el) => el.parentElement?.hasAttribute('data-conversation-content')), true, 'in the chat body');
      assert.equal(await panel.getAttribute('data-place'), 'side', 'the right side by default');
      const box = await panel.boundingBox(); const bodyBox = await page.locator(`[data-conversation-content][data-conversation-session="${sessionId}"]`).boundingBox();
      assert.ok(box.x + box.width <= bodyBox.x + bodyBox.width + 1 && box.x > bodyBox.x + bodyBox.width / 2, `at the right side of the chat (${JSON.stringify(box)} in ${JSON.stringify(bodyBox)})`);
      assert.equal(await notesBtn.getAttribute('aria-expanded'), 'false', 'the dialog is closed at first');
      // A note of the user is no card: no tab with cards has it (only the Notes tab counts it).
      for (const g of ['senden', 'suruyor']) { await open(g); assert.equal(await panel.locator('li.cp-cs-card').filter({ hasText: 'Buy milk' }).count(), 0, `a note of the user is no card (${g})`); }
      assert.equal((await tabCounts()).bitti, '0', 'and no Done card');
      await open('notes');
      await openNotes();
      assert.equal(await noteRow('Buy milk').count(), 1, 'a note of the user, in the Notes dialog');
      await closeNotes();
      // The stack covers no message: each user bubble ends left of it.
      for (const bubble of await page.getByText('Remember: buy milk', { exact: true }).all()) {
        const b = await bubble.boundingBox(); assert.ok(b === null || b.x + b.width <= box.x + 1, `a message under the stack: ${JSON.stringify(b)} / ${JSON.stringify(box)}`);
      }
      // An ordinary note (no critical mark) is saved, and the count does not change (step 3 reads 0 while it is on the list).
      await send('Remember: water the plants');
      assert.match((await until(() => calls.find((c) => /Remember: water the plants/.test(c.newest) && c.after), 'the ordinary note')).result, /^Added [0-9a-f]{8} \(owner user\): "Water the plants"/);
      note('1: todo_list_add from the agent shows in the card stack at the right of the chat (a critical note of the user: the Decisions button and dialog)');

      // 2. Done in the dialog sends "Note done: <item>" once; the row leaves at once, the focus stays in the dialog.
      await send('Remember: call the bank'); await notesWait(2, 'two notes');
      await until(async () => !(await page.evaluate(() => document.querySelector('[data-composer-input]') === null)), 'idle');
      const before = calls.length;
      await openNotes();
      assert.deepEqual((await dlg.locator('[data-note] > span').allInnerTexts()).sort(), ['Buy milk', 'Call the bank'], 'the dialog has only the critical notes');
      await noteRow('Call the bank').getByRole('button', { name: 'Done: Call the bank', exact: true }).click();
      await until(async () => (await noteRow('Call the bank').count()) === 0, 'the row leaves at once', 3000);
      assert.equal(await inDialog(), true, 'the focus stays in the dialog');
      await until(() => calls.slice(before).some((c) => c.newest === 'Note done: Call the bank'), 'the model got "Note done: …" as the user\'s message');
      await pause(1200);
      assert.equal(calls.slice(before).filter((c) => c.newest === 'Note done: Call the bank' && !c.after).length, 1, 'one message for one click');
      await closeNotes();
      assert.equal(await notesBtn.getAttribute('aria-label'), notesLabel(1), 'the done note is out of the count at once');
      // The fake model plays the assistant: "Do this for me: …" gives the item owner agent: a Running card.
      await send('Do this for me: Call the bank');
      await open('suruyor');
      await until(async () => (await cards('suruyor', 'Call the bank').count()) === 1, 'a Running card after the send');
      // The turn ends with one more call (after the tool result): wait for it before counting the calls.
      await until(() => calls.some((c) => /^Do this for me: Call the bank$/.test(c.newest.trim()) && c.after), 'the turn ended');
      await until(async () => !(await page.evaluate(() => document.querySelector('[data-composer-input]') === null)), 'idle'); await pause(1000);
      assert.equal(await page.getByRole('button', { name: 'Give to the assistant: Call the bank' }).count(), 0, 'no → for an item of the assistant');
      const bankMenu = await menuOf(cards('suruyor', 'Call the bank'));
      assert.ok(bankMenu.includes('Remove') && !bankMenu.includes('Give to the assistant'), `no Give to the assistant for an item of the assistant (${JSON.stringify(bankMenu)})`);
      // A claimed command (/goal): dsh 0.2.1 makes it a chip, 0.2.0 keeps it as text. Write in the message box goes at the end.
      await clear(); await page.keyboard.type('/goal', { delay: 30 }); await page.keyboard.press('Space'); await page.keyboard.type('ship it', { delay: 5 });
      await page.keyboard.press('Escape');
      const goalBefore = (await input.innerText()).trim(); const sentBefore = calls.length;
      await open('suruyor');
      await cards('suruyor', 'Call the bank').hover(); // a card shows its buttons on hover and focus
      await panel.getByRole('button', { name: 'Write in the message box: Call the bank', exact: true }).click();
      await until(async () => (await input.innerText()).includes('To-do: Call the bank'), 'the text after a command');
      assert.match((await input.innerText()).replace(/\n+/g, '\n').trim(), /ship it\nTo-do: Call the bank\nWho does it: Damon$/, `after the command's text (${goalBefore})`);
      await pause(1500); assert.equal(calls.length, sentBefore, 'nothing was sent');
      await clear();
      note('2: Done (Notes dialog) sent "Note done: …" once, the row left at once, the focus stayed in the dialog; sent "Do this for me", the item is a Running card; its → writes after a command, nothing sent');

      // 3. The agent removes a done item.
      await send('Is the milk done?');
      assert.match((await until(() => calls.find((c) => /Is the milk done\?/.test(c.newest) && c.after), 'remove result')).result, /^Removed [0-9a-f]{8} \(completed\): "Buy milk"/);
      await notesWait(0, 'the agent removed the done item');
      const saved = JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8')).lists[sessionId];
      assert.deepEqual(saved.map((i) => [i.text, i.owner, i.critical === true]), [['Water the plants', 'user', false], ['Call the bank', 'agent', true]], 'the ordinary note is on the list and the count is 0');
      await send('Forget the plants');
      assert.match((await until(() => calls.find((c) => /Forget the plants/.test(c.newest) && c.after), 'the ordinary note goes')).result, /^Removed [0-9a-f]{8} \(removed by user\): "Water the plants"/);
      note('3: todo_list_remove from the agent (reason completed) removes the item; an ordinary note on the list is not in the count');

      // 4. Remove (Notes dialog) with one key, no confirmation; the last note closes the dialog, the focus returns to the panel.
      await send('Remember: buy milk'); await notesWait(1, 'a note again');
      await openNotes();
      const removeButton = noteRow('Buy milk').getByRole('button', { name: 'Remove: Buy milk', exact: true });
      await removeButton.waitFor({ timeout: 5000 });
      await removeButton.focus(); assert.equal(await removeButton.evaluate((b) => b === document.activeElement), true, 'keyboard focus');
      await page.keyboard.press('Enter');
      await until(async () => (await noteRow('Buy milk').count()) === 0, 'removed');
      const todoFile = join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json');
      await until(async () => !JSON.parse(await readFile(todoFile, 'utf8')).lists[sessionId].some((i) => i.text === 'Buy milk'), 'removed on the Host', 5000);
      assert.equal(await page.locator('[role="alertdialog"]').count(), 0, 'no confirmation dialog');
      await until(async () => (await dlg.count()) === 0, 'the last note closes the dialog by itself', 5000);
      await until(() => page.evaluate(() => document.activeElement?.closest('[data-composer-plus-todos]') != null), 'F-02: after the close the focus is in the panel (the notes button)', 3000);
      note('4: Remove (Notes dialog) removes at once (keyboard Enter), no confirmation; the last note closes the dialog and the focus returns to the panel');

      // 5. Reload: the list stays. Another chat: no panel, no tools.
      await page.reload(); await input.waitFor({ timeout: 20000 });
      await assistantRow().click();
      await cards('suruyor', 'Call the bank').waitFor({ state: 'attached', timeout: 20000 });
      const file = JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8'));
      assert.deepEqual(file.lists[sessionId].map((i) => [i.text, i.owner]), [['Call the bank', 'agent']], 'saved on the Host');
      const proj = page.locator('[data-row-key^="workspace:"]').filter({ hasText: 'acme-web' }).first();
      await proj.hover(); await page.getByRole('button', { name: 'New session in acme-web', exact: true }).click(); await pause(800);
      const mark = calls.length; await send('hello other chat');
      await until(async () => calls.length > mark, 'other chat call');
      assert.equal(await panel.count(), 0, 'no panel in another chat');
      assert.ok(!calls.at(-1).tools.includes('todo_list_add'), 'no to-do tools in another chat');
      assert.doesNotMatch(calls.at(-1).context, /Assistant to-do list/, 'no list context in another chat');
      const otherChat = page.locator('[data-conversation-content][data-conversation-session]:visible').filter({ hasText: 'hello other chat' });
      const otherId = await otherChat.getAttribute('data-conversation-session');
      assert.ok(otherId && otherId !== sessionId);
      await assistantRow().click();
      await panel.waitFor();
      const navigate = async (id) => {
        const row = page.locator(`[data-row-key="workspace:${id}"]`);
        assert.equal(await row.locator('[data-composer-plus-project-action]').count(), 0, 'no message icon beside the project');
        await row.click({ button: 'right' });
        await page.getByRole('menuitem', { name: 'Search in this project', exact: true }).click();
        const nav = page.locator(`[data-composer-plus-project-nav="${id}"]`);
        await nav.waitFor();
        return nav;
      };
      const emptyNav = await navigate(otherWid);
      await emptyNav.locator('[data-project-search]').fill('Demo chat');
      assert.equal(await emptyNav.locator('[data-project-session]').count(), 0, 'another workspace cannot find the chat');
      await emptyNav.getByRole('button', { name: 'Close', exact: true }).click();
      await emptyNav.waitFor({ state: 'hidden' });
      const nav = await navigate(wid);
      const search = nav.locator('[data-project-search]');
      assert.equal(await search.inputValue(), '');
      const conversation = nav.locator(`[data-project-session="${otherId}"]`);
      await until(async () => (await conversation.textContent()) === 'Demo chat', 'the generated conversation title');
      await search.fill('missing topic');
      await conversation.waitFor({ state: 'detached' });
      assert.equal(await nav.locator('[data-project-session]').count(), 0);
      await search.fill('  Mo CH  ');
      await conversation.click();
      await nav.waitFor({ state: 'hidden' });
      await otherChat.waitFor();
      assert.equal(await panel.count(), 0);
      await assistantRow().click();
      const scope = panel.locator('button[id$="-project-filter"]');
      assert.equal(await scope.getAttribute('data-cp-status-project-filter'), wid);
      if ((await scope.getAttribute('aria-expanded')) !== 'true') await scope.click();
      await panel.locator('[data-cp-status-project-menu]').waitFor({ timeout: 5000 });
      await panel.locator('[data-cp-status-project=""]').click();
      await panel.locator('[data-cp-status-project-menu]').waitFor({ state: 'detached', timeout: 5000 });
      assert.equal(await scope.getAttribute('data-cp-status-project-filter'), '');
      await filter('todo');
      await cards('suruyor', 'Call the bank').waitFor({ state: 'visible' });
      note('5a: project search isolates workspaces and opens the matching conversation');
      note('5: the list survives a reload (Host file); another chat has no panel and no tools');

      // 6. Switch off and on.
      await settings(); await sw.click(); await until(async () => (await sw.getAttribute('aria-checked')) === 'false', 'switch off'); await back();
      await assistantRow().click(); await pause(1500);
      assert.equal(await panel.count(), 0, 'no panel while off');
      const offMark = calls.length; await send('Remember: buy milk');
      await until(async () => calls.length > offMark, 'a call after off');
      const off = calls[offMark];
      assert.ok(!off.tools.includes('todo_list_add'), 'tools gone'); if (!off.retired) assert.doesNotMatch(off.system, /Assistant to-do list \(Composer Plus\)/, 'section gone, or dsh withdrew it');
      assert.doesNotMatch(off.context, /Assistant to-do list/, 'context gone');
      await settings(); await sw.click(); await until(async () => (await sw.getAttribute('aria-checked')) === 'true', 'switch on'); await back();
      await assistantRow().click();
      await cards('suruyor', 'Call the bank').waitFor({ state: 'attached', timeout: 20000 });
      note('6: off removes the panel, the tools, the section and the context; on brings the list back');

      // 7. Status.
      gate.open = false;
      await send('Morning summary please');
      const card = panel.locator('.cp-st-summary');
      await card.waitFor({ timeout: 30000 });
      assert.match(await card.innerText(), /acme-web/, 'the summary row names the project');
      assert.match(await card.locator('h3').innerText(), /^Summary · \d/, 'a neutral title at any hour, not "Morning summary"');
      // The text is in the summary window (a click on the row): one card per project.
      await card.locator('.cp-st-old').click();
      const win = page.locator('dialog[data-composer-plus-summary]'); await win.waitFor({ timeout: 5000 });
      assert.match(await win.locator('.cp-sm-card').innerText(), /acme-web\s+Login page is done; tests pass\./);
      assert.match((await until(() => calls.find((c) => /Morning summary please/.test(c.newest) && c.after), 'summary result')).result, /summary of 1 projects/);
      // The other chat of acme-web (step 5) changed today: its project row; the summary's link opens it.
      await win.getByRole('button', { name: 'acme-web', exact: true }).click(); await win.waitFor({ state: 'detached', timeout: 3000 });
      const row = panel.locator('section[aria-labelledby$="-projects-h"] .cp-st-row').filter({ hasText: 'acme-web' });
      await until(async () => (await row.getAttribute('aria-expanded')) === 'true', 'the project row opens in the Projects section');
      const detail = panel.locator('.cp-st-detail');
      await detail.getByText('feature/login').first().waitFor({ timeout: 15000 });
      assert.match(await detail.innerText(), /Add the login page/);
      assert.ok(await detail.getByRole('button').count() >= 1, 'its chats are buttons');
      // A background subagent task: working, then done with its result (no Refresh). Running work is behind "Working".
      await filter('running');
      await send('Research Rome');
      // A running task is a Running card; ended, it is a card of the Done tab.
      const has = async (loc, re) => (await loc.count()) === 1 && re.test(await loc.evaluate((el) => el.textContent));
      const running = cards('suruyor', 'Rome flights');
      await running.waitFor({ state: 'attached', timeout: 30000 });
      // Short lines (Furkan, 2026-11-23): the group names the state; the card line has only its time.
      await until(() => has(running, /Running: .*\d+ (sec|min)/), 'the task shows as a Running card with its time', 20000);
      gate.open = true;
      const ended = cards('bitti', 'Rome flights');
      await until(async () => (await running.count()) === 0 && (await tabCounts()).bitti === '1', 'the task leaves Running for the Done tab', 30000);
      await open('bitti');
      await until(async () => (await has(ended, /Done/)) && (await has(ended, /Flights found: 3 options/)), 'the task is a Done today card with its result', 30000);
      await filter('todo');
      // Refresh updates the list time; the button has its name (test/browser-status-refresh.mjs checks its feedback).
      await panel.getByRole('button', { name: 'Refresh', exact: true }).click();
      await until(async () => /List \d/.test(await panel.locator('h2').innerText()) && /List \d/.test(await panel.locator('.cp-st-time').innerText()), 'the list time after Refresh', 5000);
      // Refresh reads the open project's git details again: wait until they are back before the typing check.
      await detail.getByText('feature/login').first().waitFor({ timeout: 15000 }); await pause(1500);
      // Typing does not draw the panel: count DOM changes in the panel while 30 keys go into the composer.
      await page.evaluate(() => { window.__cpMut = 0; const el = document.querySelector('[data-composer-plus-todos]'); window.__cpObs = new MutationObserver((m) => { window.__cpMut += m.length; }); window.__cpObs.observe(el, { subtree: true, childList: true, characterData: true, attributes: true }); });
      await clear(); await page.keyboard.type('typing does not draw the panel', { delay: 10 });
      const mutations = await page.evaluate(() => { window.__cpObs.disconnect(); return window.__cpMut; });
      assert.equal(mutations, 0, `the panel changed ${mutations} times while typing`);
      await clear();
      note('7: summary card and project link (Projects section: chats, git), a subagent task as a Running then a Done today card, Refresh, no stack change while typing');

      // 8. Groups: 2 notes of the user and 3 Running cards of the assistant ("Call the bank" from step 2 and two new ones).
      const nudgeMark = calls.length;
      await send(fillRequest);
      // The "Research Rome" turn started a subagent and did not change the list: the next turn gets the to-do nudge.
      await until(() => calls.length > nudgeMark, 'a call after the subagent turn');
      assert.ok(calls.slice(calls.findIndex((c) => /Research Rome/.test(c.newest))).some((c) => /To-do list: in your last turn you started work/.test(c.context)),
        'the to-do nudge after a turn that started a subagent without a to-do item');
      assert.ok(!calls.slice(0, calls.findIndex((c) => /Research Rome/.test(c.newest))).some((c) => /To-do list: in your last turn/.test(c.context)), 'no nudge before it');
      await notesWait(2, 'two notes');
      assert.match(await notesBtn.innerText(), /^\s*\S*\s*Decisions\s*2\s*$/, 'the Decisions button: 2 critical notes');
      await openNotes();
      assert.deepEqual((await dlg.locator('[data-note] > span').allInnerTexts()).sort(), ['Call mom', 'Pay rent'].sort());
      assert.equal(await dlg.getByRole('button', { name: /^Give to the assistant/ }).count(), 0, 'no → in the dialog: Done covers it');
      await closeNotes();
      await open('suruyor'); await until(async () => (await cards('suruyor').count()) === 3, 'three Running cards');
      assert.deepEqual(await tabInfo(), [['senden', 'For you', '0', 'false'], ['suruyor', 'Running', '3', 'true'], ['bitti', 'Done', '1', 'false'], ['notes', 'Notes', '2', 'false']],
        'the tabs with counts: no Problem tab; Running shows, Done not');
      assert.equal((await panel.locator('.cp-st-runline').innerText()).trim(), '0 running · 3 queued', 'the Running line: nothing runs, 3 in the assistant\'s queue');
      assert.deepEqual((await cards('suruyor').locator('.cp-cs-title').allInnerTexts()).sort(), ['Book flights', 'Call the bank', 'Draft the report'], 'the assistant\'s items are Running cards');
      assert.deepEqual(await autoQueue(), { on: false });
      for (const enabled of [false, true]) {
        if (enabled) {
          const saved = JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8'));
          const expected = saved.lists[sessionId].filter(i => i.owner === 'agent').map(i => i.id).sort();
          assert.equal(expected.length, 3);
          const before = calls.length;
          const startTime = performance.now();
          assert.deepEqual(await autoQueue(true), { on: true });
          await until(() => calls.length > before, 'backlog wakes Damon without a new message', 10000);
          const first = calls[before];
          const match = /^Review backlog to-do IDs ([0-9a-f]{8}(?:, [0-9a-f]{8})*)\./.exec(first.newest.trim());
          assert.ok(match, first.newest);
          assert.deepEqual(match[1].split(', ').sort(), expected);
          assert.equal(first.after, false);
          const elapsed = at => Math.round(at - startTime);
          note(`Auto queue: first backlog model call +${elapsed(first.at)} ms`);
          await pause(1000);
      assert.equal(calls.length, before + 1, 'one review, no recursive wake');
      await open('suruyor');
        }
        const start = calls.length;
        await send('Book flights');
        await until(() => calls.length > start, 'plain queue request reached model');
        assert.equal(calls[start].newest.trim(), 'Book flights');
        await pause(1000);
        const wakes = calls.slice(start + 1).map(c => c.newest.trim());
        // Off: no wake. On: the backlog review above was the one start attempt of each item (since 1.52.0, 2d8e91da), so
        // its exact title does not wake Damon again. Step 11 checks the wake for an item without an attempt.
        assert.deepEqual(wakes, [], `queue wakes with auto queue ${enabled}`);
        assert.equal(Object.values(ledger().effects).filter(e => e.state === 'uncertain').length, enabled ? 3 : 0, 'the backlog review is the one attempt of each item');
        // The review started nothing here, and it was the one attempt of the item (2d8e91da): an explicit command for it
        // does not wake Damon either, and the panel shows the reason (queueIgnored).
        if (enabled) {
          const reason = panel.locator('[data-composer-plus-queue-ignored]');
          assert.equal(await reason.count(), 0, 'a bare title shows no reason');
          const receipts = JSON.stringify(ledger().effects);
          const queued = calls.length;
          await send('Queue: Draft the report');
          await until(() => calls.length > queued, 'the Queue: command reached the model');
          await until(async () => (await reason.count()) === 1, 'the panel shows why the command started no work', 15000);
          assert.equal(await reason.getAttribute('data-composer-plus-queue-ignored'), 'reviewed');
          assert.equal((await reason.innerText()).trim(), 'Not started: “Draft the report”. Damon reviewed this item once and started no work. The queue tries each item only once. To start it, ask Damon in your own words.');
          for (const g of ['notes', 'suruyor']) { await open(g); assert.equal(await reason.isVisible(), true, `the reason shows on the ${g} tab`); }
          const head = panel.locator('.cp-td-head');
          await head.click(); await until(async () => (await panel.getAttribute('data-open')) === 'false', 'folded with a reason', 5000);
          assert.equal(await reason.isVisible(), true, 'the reason shows in a folded panel');
          await head.click(); await until(async () => (await panel.getAttribute('data-open')) === 'true', 'open again with a reason', 5000);
          await pause(1000);
          assert.deepEqual(calls.slice(queued).map(c => c.newest.trim()), ['Queue: Draft the report'], 'Queue: for a reviewed item does not wake Damon');
          assert.equal(JSON.stringify(ledger().effects), receipts, 'the reason changes no receipt');
          await send('Thank you');
          await until(async () => (await reason.count()) === 0, 'your next message ends the reason', 15000);
        }
      }
      assert.deepEqual(await autoQueue(false), { on: false });
      note('Auto queue: off, no wake; on, one backlog review; the exact title and "Queue: <title>" of a reviewed item do not wake Damon again, and the panel shows why the command started no work');
      assert.doesNotMatch(await panel.evaluate((el) => el.textContent), /You will do|Damon will do|You do it|The assistant does it/, 'no owner groups, no owner line');
      assert.equal(await panel.locator('.cp-st-body').getByRole('button', { name: /^Give to the assistant/ }).count(), 0, 'no Give to the assistant button on the assistant\'s items');
      for (const title of ['Book flights', 'Call the bank', 'Draft the report']) {
        const rows = await menuOf(cards('suruyor', title));
        assert.ok(rows.length > 0 && !rows.includes('Give to the assistant'), `no Give to the assistant in the "…" of ${title} (${JSON.stringify(rows)})`);
      }
      // Keyboard: the arrows, Home and End move between the tabs (the focus moves with them); Enter on the title folds the panel.
      const focusedTab = () => page.evaluate(() => document.activeElement?.getAttribute('role') === 'tab' ? document.activeElement.dataset.tab : null);
      await tab('suruyor').focus();
      for (const [key, want] of [['ArrowRight', 'bitti'], ['ArrowLeft', 'suruyor'], ['End', 'notes'], ['ArrowRight', 'senden'], ['Home', 'senden'], ['ArrowLeft', 'notes'], ['ArrowLeft', 'bitti'], ['ArrowLeft', 'suruyor']]) {
        await page.keyboard.press(key);
        await until(async () => (await tab(want).getAttribute('aria-selected')) === 'true' && (await focusedTab()) === want, `${key}: the ${want} tab, with the focus`, 3000);
      }
      assert.deepEqual(await panel.locator('[role="tab"]').evaluateAll((els) => els.map((e) => e.tabIndex)), [-1, 0, -1, -1], 'one Tab stop: the selected tab');
      const title = panel.locator('.cp-td-head');
      await title.focus(); await page.keyboard.press('Enter');
      await until(async () => (await panel.getAttribute('data-open')) === 'false' && (await title.getAttribute('aria-expanded')) === 'false', 'folded');
      assert.equal(await cards('suruyor').first().isVisible(), false, 'the folded list is hidden');
      assert.equal(await panel.locator('[role="tablist"]').isVisible(), true, 'the tabs stay');
      assert.equal((await tabCounts()).suruyor, '3', 'with their counts');
      // A reload starts as at first: open, on Running (the first tab with cards), Done not shown; the dialog closed.
      await page.reload(); await input.waitFor({ timeout: 20000 }); await assistantRow().click();
      await tab('suruyor').waitFor({ timeout: 20000 });
      assert.equal(await panel.getAttribute('data-open'), 'true', 'open again after a reload');
      assert.equal(await tab('suruyor').getAttribute('aria-selected'), 'true', 'Running shows again after a reload');
      assert.equal(await tab('bitti').getAttribute('aria-selected'), 'false', 'Done does not show at first');
      await notesWait(2, 'the notes after a reload'); assert.equal(await notesBtn.getAttribute('aria-expanded'), 'false', 'the dialog is closed after a reload');
      await page.mouse.move(640, 790); // no hover color in the screenshot
      note('8: the tabs (For you 0, Running 3, Done 1, Notes 2; no Problem tab), "0 running · 3 queued", no owner groups; arrows, Home and End move between the tabs; Enter on the title folds the panel; after a reload Running shows, Done not');

      // 9. Waiting for the user (a "For you" card), and Seen (an ended task is a "Done today" card).
      await send('Wait for the ANR path');
      await until(async () => (await tabCounts()).senden === '1', 'the For you tab counts it', 30000);
      await open('senden');
      const anr = cards('senden', 'Install ANR');
      await until(async () => (await anr.count()) === 1 && /Waiting for you/.test(await anr.evaluate((el) => el.textContent)), 'the waiting card', 30000);
      assert.match(await anr.evaluate((el) => el.textContent), /Needs the game folder path/, 'the reason');
      assert.match(await anr.evaluate((el) => el.textContent), /Waiting for you · \d+ (sec|min)/, 'the wait time');
      // A For you card shows its buttons while it is active (a click makes it active).
      await anr.locator('.cp-cs-when').click();
      await until(async () => (await anr.getAttribute('aria-current')) === 'true', 'the card is the active item', 5000);
      assert.equal(await anr.getByRole('button', { name: 'Reply: Install ANR', exact: true }).count(), 1, 'Reply (a text button with its name)');
      assert.equal((await anr.getByRole('button', { name: 'Reply: Install ANR', exact: true }).innerText()).trim(), 'Reply');
      assert.match((await until(() => calls.find((c) => /Wait for the ANR path/.test(c.newest) && c.after), 'waiting result')).result, /^Added [0-9a-f]{8} \(owner agent, critical, waiting for the user\): "Install ANR"/);
      assert.equal((await tabCounts()).senden, '1', 'the For you tab counts it');
      assert.equal(await tab('bitti').getAttribute('aria-selected'), 'false', 'Done does not show');
      await open('bitti');
      const rome = cards('bitti', 'Rome flights');
      await rome.waitFor({ timeout: 5000 });
      assert.match(await rome.innerText(), /Done/);
      assert.equal(await panel.getByRole('button', { name: 'Hide from the list: Rome flights', exact: true }).count(), 0, 'no × on a done card: it has Seen');
      assert.deepEqual(await menuOf(rome), ['Write in the message box'], 'no Hide in the "…" of a done card: it has Seen');
      await rome.hover();
      await rome.getByRole('button', { name: 'Seen: Rome flights', exact: true }).click();
      await until(async () => (await rome.count()) === 0, 'the card is hidden');
      await until(async () => (await tabCounts()).bitti === '0', 'no done card is left: the Done tab counts 0');
      assert.equal((await panel.locator('.cp-st-body .cp-td-empty').innerText()).trim(), 'Nothing here right now.', 'the Done tab says that it is empty');
      await page.reload(); await input.waitFor({ timeout: 20000 }); await assistantRow().click();
      await anr.waitFor({ state: 'attached', timeout: 20000 }); await pause(1000);
      assert.equal(await tab('senden').getAttribute('aria-selected'), 'true', 'For you shows first (the first tab with cards)');
      assert.equal((await tabCounts()).bitti, '0', 'still hidden after a reload (this browser): Done counts 0');
      await open('bitti');
      assert.equal(await rome.count(), 0, 'still hidden after a reload (this browser)');
      assert.equal((await panel.locator('.cp-st-body .cp-td-empty').innerText()).trim(), 'Nothing here right now.');
      note('9: an agent item waits for the user (For you card: reason, time, Reply, the tab count); Seen hides a Done card, also after a reload');

      // 10. "Write in the message box" on the assistant's cards, the tasks and the projects: the data goes after the draft,
      //     on new lines, the focus is in the composer, nothing is sent, no id. Click, Enter and Space. A long card
      //     title wraps (two lines, the whole text in its tooltip) and never runs under its time or its buttons.
      await send('Add a long one');
      await open('suruyor'); await cards('suruyor', 'Check each log line').waitFor({ state: 'attached', timeout: 30000 });
      await send('Research Rome');
      const rome2 = cards('bitti', 'Rome flights');
      await until(async () => (await tabCounts()).bitti === '1', 'the second task ended: the Done tab counts it', 30000);
      await until(async () => /^0 running · \d+ queued$/.test((await panel.locator('.cp-st-runline').innerText()).trim()), 'nothing runs now', 10000);
      await open('bitti'); await until(() => has(rome2, /Done/), 'the second task is a Done card', 10000);
      // Projects: a row of the header's "…" menu (dsh's Menu, portaled).
      await panel.locator('button[data-composer-plus-status-menu]').click();
      const projectsRow = page.getByRole('menuitem', { name: 'Projects', exact: true });
      await projectsRow.waitFor({ timeout: 5000 });
      if ((await projectsRow.getAttribute('aria-expanded')) !== 'true') await projectsRow.click(); else await page.keyboard.press('Escape');
      const projectRows = panel.locator('section[aria-labelledby$="-projects-h"] li');
      await until(async () => (await projectRows.count()) > 0, 'a project row');
      // No text runs under its buttons (a line with an icon button: a project row), and no button leaves the stack.
      const overlaps = () => panel.evaluate((root) => {
        const lines = [...root.querySelectorAll('.cp-cs-line, .cp-st-line')].filter((line) => line.offsetParent !== null && line.closest('details') === null);
        let checked = 0;
        const faults = lines.flatMap((line) => {
          const text = line.querySelector(':scope > .cp-cs-main, :scope > .cp-st-row'); const buttons = [...line.querySelectorAll('.cp-td-btn')].filter((b) => b.offsetParent !== null && b.closest('.cp-cs-main, .cp-st-row') === null);
          if (text === null || buttons.length === 0) return [];
          checked += 1;
          const t = text.getBoundingClientRect(); const out = root.getBoundingClientRect();
          return buttons.flatMap((b) => { const r = b.getBoundingClientRect(); return t.right > r.left + 0.5 || r.right > out.right + 0.5 || r.width < 20 ? [`${line.innerText.slice(0, 30)}: text ${Math.round(t.right)} > button ${Math.round(r.left)} (stack ${Math.round(out.right)})`] : []; });
        });
        return { checked, faults };
      });
      // A card (2026-12-15): its text buttons are under its text (they show on hover and focus, a For you card's while it
      // is active); the title never runs under its time; no button leaves the stack.
      const cardFaults = async () => {
        const all = panel.locator('.cp-st-body li.cp-cs-card'); const n = await all.count(); const faults = [];
        for (let i = 0; i < n; i++) {
          const c = all.nth(i); await c.hover();
          faults.push(...await c.evaluate((card) => {
            const out = []; const root = card.closest('[data-composer-plus-todos]').getBoundingClientRect();
            const name = card.querySelector('.cp-cs-title')?.title || card.textContent.slice(0, 30);
            const line = card.querySelector(':scope > .cp-cs-line').getBoundingClientRect();
            const title = card.querySelector('.cp-cs-title')?.getBoundingClientRect(); const when = card.querySelector('.cp-cs-when')?.getBoundingClientRect();
            if (title !== undefined && when !== undefined && when.width > 0 && title.right > when.left + 0.5) out.push(`${name}: the title runs under its time (${Math.round(title.right)} > ${Math.round(when.left)})`);
            if (line.right > root.right + 0.5) out.push(`${name}: the text leaves the stack`);
            const btns = card.querySelector(':scope > .cp-cs-btns');
            if (btns === null) return card.dataset.card === 'senden' && card.hasAttribute('data-active') ? [...out, `${name}: the active card has no buttons`] : out;
            const buttons = [...btns.querySelectorAll('button')];
            if (buttons.length === 0) out.push(`${name}: no button`);
            for (const b of buttons) {
              const r = b.getBoundingClientRect();
              if (r.top < line.bottom - 0.5 || r.right > root.right + 0.5 || r.width < 20 || r.height < 16) out.push(`${name}: ${b.getAttribute('aria-label')} at ${JSON.stringify([Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)])} (text bottom ${Math.round(line.bottom)}, stack right ${Math.round(root.right)})`);
            }
            return out;
          }));
        }
        return { n, faults };
      };
      for (const g of ['senden', 'suruyor', 'bitti']) {
        await open(g);
        const { n, faults } = await cardFaults();
        assert.ok(n > 0, `the ${g} tab has cards`);
        assert.deepEqual(faults, [], `${g}: no card text runs under its time or its buttons`);
        const lines = await overlaps();
        assert.ok(lines.checked > 0, `${g}: the project rows are checked`);
        assert.deepEqual(lines.faults, [], `${g}: no text runs under its icon buttons`);
        assert.equal(await panel.getByRole('button', { name: 'Give to the assistant: Pay rent', exact: true }).count(), 0, `${g}: a note of the user has no Give to the assistant button in the panel (the Notes dialog has Done)`);
      }
      // A card's main step: Write in the message box on a Running card, Reply on a waiting For you card (the same data);
      // a Done card has it in its "…" menu. Each button's name starts with its text; the whole title is its tooltip.
      const writeTo = (name) => panel.getByRole('button', { name: `Write in the message box: ${name}`, exact: true });
      await open('suruyor');
      const long = cards('suruyor', 'Check each log line');
      assert.equal(await long.locator('.cp-cs-title').getAttribute('title'), LONG, 'the whole long title is its tooltip');
      assert.ok(await long.locator('.cp-cs-tl').evaluate((el) => el.scrollHeight > el.clientHeight + 1), 'the long title shows in two lines (the rest in its tooltip)');
      await long.hover();
      assert.equal((await writeTo(LONG).innerText()).trim(), 'Write in the message box', 'its name starts with its text');
      for (const name of ['Call the bank', 'acme-web']) assert.equal(await writeTo(name).count(), 1, `Write in the message box on ${name}`);
      await open('senden');
      const replyAnr = cards('senden', 'Install ANR').getByRole('button', { name: 'Reply: Install ANR', exact: true });
      assert.equal(await replyAnr.count(), 1, 'Reply on the waiting card');
      await clear(); await page.keyboard.type('Draft note', { delay: 5 }); await page.keyboard.press('Escape');
      const sent = calls.length;
      const composerText = async () => (await input.innerText()).replace(/\n+/g, '\n').trim();
      await replyAnr.click();
      await until(async () => (await composerText()).includes('Reason: Needs the game folder path'), 'the item in the composer');
      assert.match(await composerText(), /^Draft note\nTo-do: Install ANR\nWho does it: Damon\nState: Waiting for you · \d+ (sec|min)\nReason: Needs the game folder path$/, 'the draft, then the item, one field per line');
      assert.equal(await input.evaluate((el) => el.contains(document.activeElement) || el === document.activeElement), true, 'the focus is in the composer');
      await page.keyboard.type(' (asked)', { delay: 5 });
      assert.match(await composerText(), /path \(asked\)$/, 'the caret is at the end');
      await open('bitti'); await rome2.hover();
      await rome2.getByRole('button', { name: 'More actions: Rome flights', exact: true }).click();
      const writeItem = page.getByRole('menuitem', { name: 'Write in the message box', exact: true });
      await writeItem.waitFor({ timeout: 5000 }); await writeItem.focus(); await page.keyboard.press('Enter');
      await until(async () => /Task: Rome flights\nState: Done · \d+ (sec|min)\nResult: Flights found: 3 options$/.test(await composerText()), 'Enter writes the task');
      await writeTo('acme-web').focus(); await page.keyboard.press('Space');
      await until(async () => /\nProject: acme-web\n(\d+ chats changed|Summary: .+)$/.test(await composerText()), 'Space writes the project');
      await pause(1500);
      assert.equal(calls.length, sent, 'nothing was sent');
      const ids = [sessionId, ...JSON.parse(await readFile(join(dshHome, 'storages/dsh-composer-plus/assistant-todos.json'), 'utf8')).lists[sessionId].map((i) => i.id)];
      const all = await composerText(); for (const id of ids) assert.ok(!all.includes(id), `no id (${id}) in the text`);
      await page.mouse.move(640, 790);
      await panel.locator('.cp-st-body').evaluate((el) => { el.scrollTop = 0; });
      if (process.env.SHOT_PANEL) { await page.screenshot({ path: process.env.SHOT_PANEL }); note(`SHOT_PANEL: ${process.env.SHOT_PANEL}`); }
      await clear();
      note('10: "Write in the message box" on the assistant\'s cards, tasks and projects writes the data (click, Enter, Space) after the draft, focus at the end, nothing sent, no id; a long card title does not run under its buttons');

      // 11. An explicit request for an item without an attempt (a note of the user) wakes Damon once: one native subagent.
      const start = calls.length;
      await autoQueue(true);
      await until(() => calls.slice(start).some(c => c.newest.startsWith('Review backlog')), 'fresh backlog');
      await pause(750);
      await send('Do this for me: Pay rent');
      const children = () => calls.slice(start).filter(c => c.newest.includes('Pay rent\n\n' + SUBAGENT_LINES[0]));
      await until(() => children().length, 'native child received human task', 15000);
      await until(() => Object.values(ledger().effects).some(e => e.state === 'delegated' && e.child && e.call), 'native delegation recorded');
      await pause(1500);
      assert.equal(children().length, 1);
      assert.equal(calls.slice(start).filter(c => /^Review queued to-do IDs /.test(c.newest.trim()) && !c.after).length, 1, 'one queue review for the request');
      await autoQueue(false);
      note('11: native subagent received the authorized task once');
      assert.deepEqual(errors, [], 'no page errors');
      passed = true;
      console.log(`PASS dsh ${version}`);
    } catch (error) {
      console.error(`FAIL dsh ${version}`, error, errors.slice(0, 3));
      throw error;
    } finally {
      resumeAdmission?.();
      if (!passed && page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      if (!passed) console.log(`  home kept: ${home}\n${log.split('\n').filter((l) => /error|warn|todo/i.test(l)).slice(-30).join('\n')}`);
      try { await cleanup('context', () => context?.close()); }
      finally { await cleanup('dsh', stopHost); }
      if (passed) await cleanup('fixture', () => rm(home, { recursive: true, force: true }));
    }
  }
} finally {
  try {
    await cleanup('fake model', () => new Promise(resolve => {
      fake.close(resolve);
      fake.closeAllConnections();
    }));
  } finally { await cleanup('Chromium', () => browser.close()); }
}
