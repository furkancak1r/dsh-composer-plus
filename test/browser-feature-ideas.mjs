// Real-app check of "Feature ideas" on each dsh given: a fake model, a throwaway DSH_HOME and a made-up project. Never the
// normal DSH_HOME and no real model.
// 1. Start a chat in the demo project, open the Ideas page from the right sidebar: no model call before the click.
// 2. "Suggest features": one model call that sees the project brief (README) and no secret file; the answer becomes cards.
// 3. Drag the top card to the left: it is skipped. Undo brings it back.
// 4. ✓ on the top card: a new chat starts in the same project, in plan mode, with the idea as the request; dsh opens it.
// 5. ↓ on the top card: it flies down and goes to the project's Later list (an owner-only file under DSH_HOME).
// 6. ▶ (Build now) on the last card: it flies up; a new chat builds the idea at once, without plan mode. After a page
//    reload, another chat of the same project shows "Later (1)"; Plan there starts a plan-mode chat and empties the list.
// 7. The next suggestion is told the earlier ideas and drops a repeat; two cards saved for later: "Plan all (2)" starts one
//    plan-mode chat with both ideas and empties the list.
// 8. History lists the project's earlier ideas, the started ones marked (an owner-only file under DSH_HOME).
// 9. Focus topic: the "Tests" chip fills the field; Suggest sends the topic to the model as one quoted line; More ideas
//    keeps the topic; the chip again empties it.
// 10. Later → Copy as checklist: the clipboard holds one `- [ ] Title — Summary` line per saved idea, and no request goes
//    to the Host or the model meanwhile.
// 11. "Get suggestions" (2026-12-23): a second page in the right sidebar of a project chat. No model call before the
//    click; one call with the outside-view prompt and the brief; its cards are its own deck; ✓ starts a chat.
// PLAYWRIGHT=/path/to/playwright node test/browser-feature-ideas.mjs /path/to/dsh/lib/bin.js [...]
// SHOT=1 also writes assets/features/featureIdeas.webp (English UI, demo project only).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, stat, symlink, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT || process.argv.length < 3) throw Error('Set PLAYWRIGHT and pass one or more dsh CLI entry paths');
const { chromium } = require(process.env.PLAYWRIGHT);
const repo = fileURLToPath(new URL('..', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const IDEAS = [
  { title: 'Recipe sharing links', summary: 'Share a recipe with a public link that opens without an account.', why: 'Friends can cook from a recipe at once.', effort: 'small' },
  { title: 'Weekly meal planner', summary: 'Drag recipes into a 7-day plan and get one shopping list for the week.', why: 'Saves time on planning and shopping.', effort: 'medium' },
  { title: 'Pantry tracker', summary: 'Keep a list of what is at home and mark recipes you can cook now.', why: 'Less food goes to waste.', effort: 'medium' },
  { title: 'Cooking timer steps', summary: 'Start a timer from any step that has a time in it.', why: 'No need to switch apps while cooking.', effort: 'small' },
];
// The second suggestion (after a reload): the model is told the earlier ideas, so the fake answers new ones plus one repeat.
const MORE_IDEAS = [
  { title: 'Weekly meal planner', summary: 'Repeat of an earlier idea.', why: 'x', effort: 'small' },
  { title: 'Grocery price notes', summary: 'Note what an ingredient cost at each shop.', why: 'Cheaper shopping.', effort: 'small' },
  { title: 'Recipe scaling', summary: 'Scale a recipe to more or fewer people.', why: 'Cook for any group size.', effort: 'medium' },
];
const FIRST_CHAT = 'Review the recipe search page';
const ADVICE = [
  { title: 'Index the recipe search', summary: 'Build a small search index at save time.', why: 'The README names search as the main task.', effort: 'medium' },
  { title: 'Run the tests on each push', summary: 'Add a CI job for the test script.', why: 'The manifest has a test script only.', effort: 'small' },
];
// Fake OpenAI-compatible model. Ideas request (system prompt asks for a JSON array) → the list; titles → a title; every
// other request → a short answer. Every request is recorded.
const seen = [];
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"data":[{"id":"demo"}]}'); return; }
    const request = JSON.parse(body); const msgs = request.messages ?? [];
    const all = JSON.stringify(msgs);
    const kind = /suggest new features for a software project/i.test(all) ? 'ideas' : /looks at a software project from the outside/i.test(all) ? 'advice'
      : /session title/i.test(JSON.stringify(msgs.at(-1)?.content ?? '')) ? 'title' : 'chat';
    seen.push({ kind, all });
    const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'demo', choices: [{ index: 0, delta, finish_reason: finish ?? null }], ...(finish ? { usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 } } : {}) })}\n\n`;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const answer = (text) => res.end(chunk({ role: 'assistant', content: text }) + chunk({}, 'stop') + 'data: [DONE]\n\n');
    if (kind === 'ideas') answer('```json\n' + JSON.stringify(/Do not suggest any of them again/.test(all) ? MORE_IDEAS : IDEAS) + '\n```');
    else if (kind === 'advice') answer(JSON.stringify(ADVICE));
    else if (kind === 'title') answer(/Weekly meal planner/.test(all) ? 'Weekly meal planner' : /Pantry tracker/.test(all) ? 'Pantry tracker' : /Cooking timer steps/.test(all) ? 'Cooking timer steps' : 'Recipe search review');
    else answer('I will read the related code first and then present a plan.');
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => fake.once('listening', r));
const fakePort = fake.address().port;

const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
try {
  for (const [index, bin] of process.argv.slice(2).entries()) {
    seen.length = 0;
    const home = await realpath(await mkdtemp(join(tmpdir(), 'dsh-ideas-')));
    const profile = join(home, 'profiles/web');
    await mkdir(join(profile, 'node_modules'), { recursive: true });
    await symlink(repo, join(profile, 'node_modules/dsh-composer-plus'));
    await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'ideas-test', private: true, dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'dsh-composer-plus'] } } }));
    await writeFile(join(profile, 'cordis.yml'), '[]\n');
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
          - { id: demo, name: Demo model, contextWindow: 100000, maxTokens: 1000, input: [ text ], reasoningEfforts: false }
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config: { provider: demo, model: demo }
`);
    // A made-up project: a README the brief must use, and a secret file it must never send.
    const project = join(home, 'projects', 'recipe-box'); await mkdir(join(project, 'src'), { recursive: true });
    await writeFile(join(project, 'README.md'), '# Recipe Box\nA small web app to save and search family recipes.\n');
    await writeFile(join(project, 'package.json'), JSON.stringify({ name: 'recipe-box', description: 'Save and search family recipes', scripts: { test: 'node --test' } }, null, 2));
    await writeFile(join(project, '.env'), 'DEMO_SECRET=never-send-this\n');
    // The demo project is dsh's only workspace (otherwise dsh makes a default workspace outside the temp home).
    const workspaceId = randomUUID(); const now = new Date().toISOString();
    await mkdir(join(home, 'storages'), { recursive: true });
    await writeFile(join(home, 'storages/workspace.json'), JSON.stringify({
      unit: { name: 'workspace', version: 2 },
      global: { initialized: true, workspaceIds: [workspaceId], archivedSessionIds: [], pinnedSessionIds: [], defaultWorkspaceId: workspaceId },
      tables: { workspaces: { [workspaceId]: { path: project, title: 'recipe-box', sessionIds: [], createdAt: now, updatedAt: now } } },
    }));
    const child = spawn(process.execPath, [bin, '--profile', 'web', '--port', '3197', '--no-open'], { cwd: project, env: { ...process.env, DSH_HOME: home, DEMO_KEY: 'demo', npm_config_cache: join(tmpdir(), 'npm-cache') }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const errors = []; let context; let passed = false;
    try {
      for (let i = 0; i < 200 && !log.match(/http:\/\/[^\s]*token=[^\s]*/); i++) { if (child.exitCode !== null) throw Error(`test dsh exited (${child.exitCode})`); await pause(250); }
      const url = log.match(/http:\/\/[^\s]*token=[^\s]*/)?.[0]; assert.ok(url, 'test server URL available');
      context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
      await context.addInitScript(() => { localStorage.setItem('dsh-composer-plus.features', '{"autoUpdate":false}'); });
      const page = await context.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      for (const name of [/^Continue$/, /^Configure later$/]) {
        const b = page.getByRole('button', { name });
        if (await b.waitFor({ timeout: 2000 }).then(() => true, () => false)) { await b.click(); await b.waitFor({ state: 'hidden' }); }
      }
      await page.locator('[data-composer-input]').waitFor();
      // 1. A chat in the demo project, then the Ideas page from the right sidebar's guide.
      await page.locator('[data-composer-input]').click(); await page.keyboard.type(FIRST_CHAT); await page.keyboard.press('Enter');
      await page.getByText('I will read the related code first', { exact: false }).first().waitFor({ timeout: 20000 });
      const requestsBefore = seen.length;
      await page.getByRole('button', { name: /sidebar/i }).last().waitFor({ timeout: 5000 }).catch(() => {});
      const ideasPage = page.locator('[data-composer-plus-ideas]');
      // The Ideas page of the open chat: already open, or through the guide entry (the right sidebar may be closed; dsh's
      // toggle label differs between versions).
      const openIdeas = async () => {
        if (await ideasPage.waitFor({ timeout: 3000 }).then(() => true, () => false)) return;
        const guide = page.getByText('Feature ideas', { exact: true });
        if (!(await guide.first().isVisible().catch(() => false))) await page.locator('button[aria-label*="ight sidebar" i], button[aria-label*="ight panel" i]').first().click();
        await guide.first().click();
        await ideasPage.waitFor({ timeout: 10000 });
      };
      await openIdeas();
      await pause(500);
      assert.equal(seen.slice(requestsBefore).filter((s) => s.kind === 'ideas').length, 0, 'opening the page calls no model');
      // 2. Suggest: one model call with the brief; cards appear.
      await ideasPage.getByRole('button', { name: 'Suggest features' }).click();
      const top = () => ideasPage.locator('[data-composer-plus-idea]');
      await top().waitFor({ timeout: 20000 });
      const ideaCalls = seen.filter((s) => s.kind === 'ideas');
      assert.equal(ideaCalls.length, 1, 'one model call for the ideas');
      assert.match(ideaCalls[0].all, /Recipe Box/, 'the model sees the project README');
      assert.ok(!ideaCalls[0].all.includes('never-send-this'), 'the secret file is not sent');
      assert.match(ideaCalls[0].all, /in English \(en\), also when/, 'the cards come in the UI language');
      assert.equal(await top().getAttribute('aria-label'), IDEAS[0].title);
      await ideasPage.getByText('4 idea(s) left').waitFor();
      // 3. Drag the top card left past the line: skipped. Undo brings it back.
      const box = await top().boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
      for (let i = 1; i <= 12; i++) { await page.mouse.move(box.x + box.width / 2 - i * 20, box.y + box.height / 2 + i); await pause(16); }
      await page.mouse.up();
      await page.waitForFunction((title) => document.querySelector('[data-composer-plus-idea]')?.getAttribute('aria-label') !== title, IDEAS[0].title, { timeout: 5000 });
      assert.equal(await top().getAttribute('aria-label'), IDEAS[1].title, 'the dragged card is skipped');
      // A short drag springs back.
      const box2 = await top().boundingBox();
      await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2); await page.mouse.down();
      await page.mouse.move(box2.x + box2.width / 2 + 20, box2.y + box2.height / 2, { steps: 4 }); await pause(300); await page.mouse.up(); await pause(400);
      assert.equal(await top().getAttribute('aria-label'), IDEAS[1].title, 'a short drag keeps the card');
      await ideasPage.getByRole('button', { name: 'Undo' }).click();
      assert.equal(await top().getAttribute('aria-label'), IDEAS[0].title, 'Undo brings the skipped card back');
      await top().focus(); await page.keyboard.press('ArrowLeft');
      await page.waitForFunction((title) => document.querySelector('[data-composer-plus-idea]')?.getAttribute('aria-label') === title, IDEAS[1].title, { timeout: 5000 });
      // ✕ flies the card off to the left (like a drag) before it is skipped; Undo brings it back.
      await ideasPage.getByRole('button', { name: 'Skip this idea' }).click();
      const flewLeft = await page.waitForFunction(() => /translate\(-[1-9]/.test(document.querySelector('[data-composer-plus-idea]')?.style.transform ?? ''), null, { timeout: 2000 }).then(() => true, () => false);
      assert.ok(flewLeft, '✕ moves the card to the left first');
      await page.waitForFunction((title) => document.querySelector('[data-composer-plus-idea]')?.getAttribute('aria-label') === title, IDEAS[2].title, { timeout: 5000 });
      await ideasPage.getByRole('button', { name: 'Undo' }).click();
      assert.equal(await top().getAttribute('aria-label'), IDEAS[1].title, '← and ✕ skip too');
      if (index === 0 && process.env.SHOT) {
        // The Ideas page with the card stack, mid-drag to the right (the "Build" stamp shows), next to the chat.
        const b = await top().boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
        await page.mouse.move(b.x + b.width / 2 + 50, b.y + b.height / 2 + 6, { steps: 6 }); await pause(300);
        const area = await ideasPage.boundingBox();
        const clip = { x: Math.max(0, area.x - 8), y: Math.max(0, area.y - 40), width: Math.min(1280 - Math.max(0, area.x - 8), area.width + 16), height: Math.min(800 - Math.max(0, area.y - 40), 560) };
        const png = join(home, 'featureIdeas.png'); await page.screenshot({ path: png, clip });
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await page.mouse.up(); await pause(400);
        execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(Math.round(clip.width * 1.4)), '0', png, '-o', join(repo, 'assets/features/featureIdeas.webp')]);
      }
      // 4. ✓: a new chat in the same project, in plan mode, with the idea as the request; dsh opens it.
      const chatRequests = seen.length;
      await ideasPage.getByRole('button', { name: 'Build this feature' }).click();
      for (let i = 0; i < 80 && !seen.slice(chatRequests).some((s) => s.kind === 'chat' && s.all.includes(IDEAS[1].title)); i++) await pause(250);
      const planned = seen.slice(chatRequests).find((s) => s.kind === 'chat' && s.all.includes(IDEAS[1].title));
      assert.ok(planned, 'the new chat sends the idea to the model');
      assert.match(planned.all, /Implement this idea in this project: Weekly meal planner/);
      assert.ok(!planned.all.includes(FIRST_CHAT), 'it is a new chat, not the first one');
      // dsh opens the new chat; the result of its /plan command shows in the chat, and dsh's plan chip is on.
      await page.getByText('Plan mode on', { exact: false }).first().waitFor({ timeout: 20000 });
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Weekly meal planner' }).first().waitFor({ timeout: 20000 });
      const planChip = page.getByRole('button', { name: /^Plan mode on, press to turn off$/ });
      await planChip.first().waitFor({ timeout: 20000 }); // positive control for the Build now check in step 6
      // Back in the first chat, its Ideas page lists the started idea and shows the next card.
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Recipe search review' }).first().click();
      if (!(await ideasPage.waitFor({ timeout: 3000 }).then(() => true, () => false))) await page.getByText('Feature ideas', { exact: true }).first().click();
      await ideasPage.getByText('Started', { exact: true }).waitFor({ timeout: 10000 });
      assert.equal(await top().getAttribute('aria-label'), IDEAS[2].title, 'the next card is on top');
      // 5. ↓ flies the card down and saves it in the project's Later list.
      const laterFile = join(home, 'storages/dsh-composer-plus/later.json');
      await ideasPage.getByRole('button', { name: 'Save for later' }).click();
      const flewDown = await page.waitForFunction(() => /translate\(0px, [1-9]/.test(document.querySelector('[data-composer-plus-idea]')?.style.transform ?? ''), null, { timeout: 2000 }).then(() => true, () => false);
      assert.ok(flewDown, '↓ moves the card down first');
      await ideasPage.getByRole('button', { name: 'Later (1)' }).waitFor({ timeout: 10000 });
      assert.equal(await top().getAttribute('aria-label'), IDEAS[3].title, 'the saved card leaves the stack');
      const stored = JSON.parse(await readFile(laterFile, 'utf8'));
      assert.deepEqual(Object.keys(stored), [project], 'the list belongs to the project folder');
      assert.deepEqual(stored[project].map((i) => i.title), [IDEAS[2].title]);
      assert.equal((await stat(laterFile)).mode & 0o777, 0o600, 'owner-only file');
      // 6. ▶ Build now: the card flies up; a new chat in the same project builds the idea at once, without plan mode.
      const nowRequests = seen.length;
      await ideasPage.getByRole('button', { name: 'Build now' }).click();
      const flewUp = await page.waitForFunction(() => /translate\(0px, -[1-9]/.test(document.querySelector('[data-composer-plus-idea]')?.style.transform ?? ''), null, { timeout: 2000 }).then(() => true, () => false);
      assert.ok(flewUp, '▶ moves the card up first');
      for (let i = 0; i < 80 && !seen.slice(nowRequests).some((s) => s.kind === 'chat' && s.all.includes(IDEAS[3].title)); i++) await pause(250);
      const built = seen.slice(nowRequests).find((s) => s.kind === 'chat' && s.all.includes(IDEAS[3].title));
      assert.ok(built, 'Build now sends the idea to the model');
      assert.match(built.all, /Implement this idea in this project: Cooking timer steps[\s\S]*make the smallest change/);
      assert.ok(!built.all.includes('plan the smallest change') && !built.all.includes(FIRST_CHAT), 'a new chat that asks for the change, not a plan');
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Cooking timer steps' }).first().waitFor({ timeout: 20000 });
      // The open chat is the Build now chat (its own first message shows), then dsh's plan chip is off there.
      await page.locator('[data-chat-flow]').getByText('Implement this idea in this project: Cooking timer steps', { exact: false }).first().waitFor({ timeout: 20000 });
      await pause(500);
      assert.equal(await planChip.count(), 0, 'the Build now chat is not in plan mode');
      assert.equal(await page.getByText('Plan mode on', { exact: false }).count(), 0, 'and no /plan result in it');
      // A reload clears the cards (memory only) but not the list; another chat of the same project shows it.
      await page.reload(); await page.locator('[data-composer-input]').waitFor({ timeout: 20000 });
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Weekly meal planner' }).first().click();
      await openIdeas();
      const laterButton = ideasPage.getByRole('button', { name: 'Later (1)' });
      await laterButton.waitFor({ timeout: 10000 });
      assert.equal(await top().count(), 0, 'the cards do not survive a reload');
      await laterButton.click();
      const saved = ideasPage.locator('[data-composer-plus-later]');
      await saved.first().waitFor(); assert.equal(await saved.count(), 1); assert.match(await saved.first().innerText(), /Pantry tracker[\s\S]*what is at home/);
      // Plan: a new plan-mode chat in the same project with the saved idea; the list is empty afterwards.
      const laterRequests = seen.length;
      await saved.first().getByRole('button', { name: 'Plan', exact: true }).click();
      for (let i = 0; i < 80 && !seen.slice(laterRequests).some((s) => s.kind === 'chat' && s.all.includes(IDEAS[2].title)); i++) await pause(250);
      const plannedLater = seen.slice(laterRequests).find((s) => s.kind === 'chat' && s.all.includes(IDEAS[2].title));
      assert.ok(plannedLater, 'the saved idea goes to a new chat'); assert.match(plannedLater.all, /Implement this idea in this project: Pantry tracker/);
      assert.ok(!plannedLater.all.includes('Weekly meal planner') && !plannedLater.all.includes(FIRST_CHAT), 'it is a new chat');
      await page.getByText('Plan mode on', { exact: false }).first().waitFor({ timeout: 20000 });
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Pantry tracker' }).first().waitFor({ timeout: 20000 });
      assert.deepEqual(JSON.parse(await readFile(laterFile, 'utf8')), {}, 'a started idea leaves the list');
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Recipe search review' }).first().click();
      await openIdeas(); await ideasPage.getByRole('button', { name: 'Suggest features' }).waitFor({ timeout: 10000 });
      assert.equal(await ideasPage.locator('[data-composer-plus-ideas-later]').count(), 0, 'no Later button with an empty list');
      // 7. Plan all: save two new cards, then one plan-mode chat gets both ideas and the list is empty. The model is told
      //    the 4 earlier ideas, and the repeated one never shows as a card.
      await ideasPage.getByRole('button', { name: 'Suggest features' }).click(); await top().waitFor({ timeout: 20000 });
      const secondCall = seen.filter((s) => s.kind === 'ideas').at(-1).all;
      assert.ok(IDEAS.every((i) => secondCall.includes(`- ${i.title}`)), 'the model sees every earlier idea');
      assert.equal(await top().getAttribute('aria-label'), MORE_IDEAS[1].title, 'the repeated idea is not a card');
      await ideasPage.getByText('2 idea(s) left').waitFor();
      for (const n of [1, 2]) {
        await ideasPage.getByRole('button', { name: 'Save for later' }).click();
        await ideasPage.getByRole('button', { name: `Later (${n})` }).waitFor({ timeout: 10000 });
      }
      await ideasPage.getByRole('button', { name: 'Later (2)' }).click();
      const allRequests = seen.length;
      await ideasPage.getByRole('button', { name: 'Plan all (2)' }).click();
      const both = (s) => s.kind === 'chat' && s.all.includes('Implement these 2 ideas');
      for (let i = 0; i < 80 && !seen.slice(allRequests).some(both); i++) await pause(250);
      const planAll = seen.slice(allRequests).find(both);
      assert.ok(planAll, 'one new chat gets all the saved ideas');
      assert.ok(planAll.all.includes(MORE_IDEAS[1].title) && planAll.all.includes(MORE_IDEAS[2].title) && !planAll.all.includes(FIRST_CHAT), 'both ideas, in a new chat');
      assert.equal(seen.slice(allRequests).filter((s) => s.kind === 'chat' && s.all.includes(MORE_IDEAS[1].title) && !both(s)).length, 0, 'no chat per idea');
      await page.locator('[data-chat-flow]').getByText('Implement these 2 ideas', { exact: false }).first().waitFor({ timeout: 20000 });
      await planChip.first().waitFor({ timeout: 20000 });
      assert.deepEqual(JSON.parse(await readFile(laterFile, 'utf8')), {}, 'Plan all empties the list');
      // 8. History: every earlier idea of the project, the started ones marked; the file is owner-only.
      const historyFile = join(home, 'storages/dsh-composer-plus/idea-history.json');
      assert.equal((await stat(historyFile)).mode & 0o777, 0o600, 'owner-only history file');
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Recipe search review' }).first().click();
      await openIdeas(); await ideasPage.getByRole('button', { name: 'History' }).click();
      const pastRows = ideasPage.locator('[data-composer-plus-past]');
      await pastRows.first().waitFor({ timeout: 10000 });
      assert.equal(await pastRows.count(), 6, '4 first ideas + 2 new ones (the repeat is not kept twice)');
      const started = await pastRows.filter({ hasText: 'Started' }).allInnerTexts();
      for (const title of [IDEAS[1].title, IDEAS[2].title, IDEAS[3].title, MORE_IDEAS[1].title, MORE_IDEAS[2].title]) assert.ok(started.some((t) => t.includes(title)), `${title} is marked started`);
      assert.ok((await pastRows.filter({ hasText: IDEAS[0].title }).innerText()).includes('Suggested'), 'the skipped idea is only suggested');
      await ideasPage.getByRole('button', { name: 'Forget all' }).click();
      await ideasPage.getByText('No earlier ideas yet.').waitFor({ timeout: 10000 });
      assert.deepEqual(JSON.parse(await readFile(historyFile, 'utf8')), {}, 'Forget all empties the history file');
      // 9. Focus topic: a chip fills the field (pressed), Suggest sends it as one quoted line at the end of the prompt.
      await ideasPage.locator('[data-composer-plus-ideas-back]').click();
      const focusField = ideasPage.getByRole('textbox', { name: 'Focus topic' });
      await focusField.waitFor({ timeout: 10000 }); assert.equal(await focusField.inputValue(), '');
      const chips = ideasPage.locator('[data-composer-plus-ideas-focus-preset]');
      assert.deepEqual(await chips.allInnerTexts(), ['Performance', 'Accessibility', 'Tests', 'Security', 'Usability', 'Documentation'], 'six fixed topics');
      const testsChip = ideasPage.getByRole('button', { name: 'Tests', exact: true });
      await testsChip.click(); assert.equal(await focusField.inputValue(), 'Tests'); assert.equal(await testsChip.getAttribute('aria-pressed'), 'true');
      const focusRequests = seen.length;
      await ideasPage.getByRole('button', { name: 'Suggest features' }).click(); await top().waitFor({ timeout: 20000 });
      const focused = seen.slice(focusRequests).filter((s) => s.kind === 'ideas');
      assert.equal(focused.length, 1, 'one model call'); assert.match(focused[0].all, /Focus topic chosen by the user: \\"Tests\\"\. Suggest only features about this topic\./, 'the model gets the topic');
      assert.ok(!seen.slice(0, focusRequests).some((s) => /Focus topic/.test(s.all)), 'earlier calls without a topic have no focus line');
      if (index === 0 && process.env.SHOT) {
        const area = await ideasPage.boundingBox();
        const clip = { x: Math.max(0, area.x - 8), y: Math.max(0, area.y - 40), width: Math.min(1280 - Math.max(0, area.x - 8), area.width + 16), height: Math.min(800 - Math.max(0, area.y - 40), 600) };
        const png = join(home, 'featureIdeas.png'); await page.mouse.move(5, 795); await pause(300); await page.screenshot({ path: png, clip });
        execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', String(Math.round(clip.width * 1.4)), '0', png, '-o', join(repo, 'assets/features/featureIdeas.webp')]);
      }
      // Enter in the field asks for more with the typed topic; the chip again empties the field.
      await focusField.fill('offline mode'); assert.equal(await testsChip.getAttribute('aria-pressed'), 'false');
      const typedRequests = seen.length; await focusField.press('Enter');
      for (let i = 0; i < 80 && !seen.slice(typedRequests).some((s) => s.kind === 'ideas'); i++) await pause(250);
      assert.match(seen.slice(typedRequests).find((s) => s.kind === 'ideas')?.all ?? '', /Focus topic chosen by the user: \\"offline mode\\"/, 'Enter suggests with the typed topic');
      await pause(500); await testsChip.click(); await testsChip.click(); assert.equal(await focusField.inputValue(), '', 'the chip again empties the field');
      // 10. Copy as checklist: save two cards, open Later, copy; no request while copying.
      for (const n of [1, 2]) {
        await ideasPage.getByRole('button', { name: 'Save for later' }).click();
        await ideasPage.getByRole('button', { name: `Later (${n})` }).waitFor({ timeout: 10000 });
      }
      const savedNow = JSON.parse(await readFile(laterFile, 'utf8'))[project];
      await ideasPage.getByRole('button', { name: 'Later (2)' }).click();
      await page.evaluate(() => navigator.clipboard.writeText('-'));
      const hostRequests = []; const onRequest = (r) => { if (r.url().includes('/api/')) hostRequests.push(r.url()); }; page.on('request', onRequest);
      const modelBefore = seen.length;
      await ideasPage.getByRole('button', { name: 'Copy as checklist' }).click();
      await ideasPage.getByRole('button', { name: 'Copied' }).waitFor({ timeout: 5000 });
      await pause(500); page.off('request', onRequest);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), savedNow.map((i) => `- [ ] ${i.title} — ${i.summary}`).join('\n') + '\n', 'the clipboard holds the checklist');
      assert.deepEqual(hostRequests, [], 'no request to the Host'); assert.equal(seen.length, modelBefore, 'no model call');
      await ideasPage.getByRole('button', { name: 'Copy as checklist' }).waitFor({ timeout: 5000 });
      // 11. Get suggestions: another chat of the project, whose right sidebar still shows its guide.
      await page.locator('[data-row-key^="session:"]').filter({ hasText: 'Pantry tracker' }).first().click();
      await page.locator('[data-chat-flow]').getByText('Implement this idea in this project: Pantry tracker', { exact: false }).first().waitFor({ timeout: 20000 });
      const adviceGuide = page.getByText('Get suggestions', { exact: true });
      if (!(await adviceGuide.first().waitFor({ timeout: 3000 }).then(() => true, () => false))) await page.locator('button[aria-label*="ight sidebar" i], button[aria-label*="ight panel" i]').first().click();
      await adviceGuide.first().click();
      await ideasPage.getByText('Suggestions for this project', { exact: true }).waitFor({ timeout: 10000 });
      await pause(500); assert.equal(seen.filter((s) => s.kind === 'advice').length, 0, 'opening the page calls no model');
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `advice-empty-${index}.png`) });
      const adviceRequests = seen.length;
      await ideasPage.getByRole('button', { name: 'Get suggestions', exact: true }).click(); await top().waitFor({ timeout: 20000 });
      const advised = seen.slice(adviceRequests);
      assert.deepEqual(advised.map((s) => s.kind), ['advice'], 'one model call, with the outside-view prompt');
      assert.match(advised[0].all, /Recipe Box/, 'the model sees the project README'); assert.ok(!advised[0].all.includes('never-send-this'), 'the secret file is not sent');
      assert.equal(await top().getAttribute('aria-label'), ADVICE[0].title, 'its own deck');
      await ideasPage.getByText('2 idea(s) left').waitFor(); await ideasPage.getByRole('button', { name: 'Get new suggestions' }).waitFor();
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `advice-cards-${index}.png`) });
      const adviceChat = seen.length; await ideasPage.getByRole('button', { name: 'Implement this suggestion' }).click();
      const fromAdvice = (s) => s.kind === 'chat' && s.all.includes(`Implement this idea in this project: ${ADVICE[0].title}`);
      for (let i = 0; i < 80 && !seen.slice(adviceChat).some(fromAdvice); i++) await pause(250);
      assert.ok(seen.slice(adviceChat).some(fromAdvice), '✓ starts a chat for the suggestion');
      assert.deepEqual(errors, [], 'no browser exceptions');
      passed = true;
      console.log(`PASS ${bin}: Ideas page → no model call before the click → one call with the project brief (no secret) → drag left skips, a short drag springs back, Undo, ← → ✓ starts a new chat in plan mode with the idea → ↓ saves for later (0600 file, per project) → ▶ Build now starts a chat without plan mode → reload, other chat shows Later (1) → Plan starts a plan-mode chat and empties the list → the next suggestion skips earlier ideas → Plan all (2) starts one plan-mode chat with both ideas → History lists all 6, started ones marked → Forget all empties it → the Tests chip sends a focus line, Enter sends a typed topic → Copy as checklist fills the clipboard without a request`);
    } catch (error) {
      const page = context?.pages().at(-1);
      if (page) await page.screenshot({ path: join(home, 'failed.png') }).catch(() => {});
      console.error(`kept for inspection: ${home}; page errors: ${JSON.stringify(errors)}; model requests: ${JSON.stringify(seen.map((s) => s.kind))}`);
      throw error;
    } finally {
      await context?.close().catch(() => {});
      await writeFile(join(home, 'server.log'), log); // tokens stay in the temp home
      if (child.exitCode === null) { child.kill('SIGTERM'); await new Promise((resolve) => { child.once('exit', resolve); setTimeout(resolve, 5000); }); }
      if (passed && !process.env.KEEP) await rm(home, { recursive: true, force: true });
    }
  }
} finally { await browser.close(); fake.close(); }
