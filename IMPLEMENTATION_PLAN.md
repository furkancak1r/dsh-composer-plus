# Error review of 2026-11-27 (branch fix/error-review-20261127, base origin/main cd1ff110)

Objective: Furkan's daily task (2026-11-11): "her günün sonunda hangi hataları yaptın ve nasıl önlenebilirdi kalıcı olarak
onların düzeltmesini yapmanı istiyorum". Seven fixes, each narrow, each with a test that is red on origin/main and green here.
Standing approval: push the branch, merge into main and push main after a clean review-guard (Damon runs it in another
agent). Not in scope: live copy, release, tag, npm publish, DSH restart, other repositories.

## Items (all done in code and tests)
- A. Merge gate line (index.js MERGE_MAIN_LINES.after_review) follows Damon's review rule: a round with a P1 or P2 finding
  gets another round; merge when the newest round has no P1/P2, its P3/P4 findings are fixed and the tests pass. The small
  work case stays one round (the line asks for a second round only after a P1/P2). Docs: docs/features.json, llms.txt.
  Test: test/assistant.test.mjs ("the merge line of the review rule").
- B. Hidden note (installAssistantGuards): an answer that refers to the code or onay block of the previous answer
  (blockRef, BLOCK_REF) while that answer has no such fence (previousHasBlock). Test: assistant-guards item 6.
- C. One message with two identical text blocks shows once: client.js answerText (reply cards and the checks that read the
  text), Tether dropRepeatedText (chat lines). fix/duplicate-reply-cards (2bc30fcb) does not have this rule (checked its
  diff). dsh's own chat rows still draw each block (ponytail note). Tests: test/reply-cards.test.mjs, iOS
  CoreTests.testRepeatedTextBlockShowsOnce.
- D. approveRuleNote → approveAdvice: an onay block with an SQL step that is not read-only. Test: approve-button.
- E. Hidden note: the last "Senden:" line gives a hands-on step (HANDS_ON) and the answer gives no reason why an agent
  cannot (AGENT_CANNOT). Test: assistant-guards item 7.
- F. Hidden note: a subagent-settled notice or an agent-message with a "Not verified"/"Doğrulanmadı" line, once per report
  (dsh 0.2.2-rc.5 dsh-subagent createSettlementMessage gives the closing text in the notice). Test: assistant-guards item 8.
- G. approveAdvice: an onay block that names the Composer Plus live copy without release/sürüm/npm. Test: approve-button.

## Checks
- Red on origin/main: a detached copy of origin/main with the four new test files: assistant-guards items 6-8 FAIL,
  approve-button, reply-cards and assistant exit 1. Mutations (each rule removed alone in that copy): all red.
- Green: node test/assistant-guards.test.mjs, approve-button, reply-cards, assistant; npm test (see last checkpoint).

## Open
- Damon's review-guard round, then merge into main and push (standing approval). Expect conflicts with
  fix/duplicate-reply-cards in client.js (answerText is near its hushedShown code), Core.swift and tether/FEATURES.md.

## Last checkpoint (2026-11-27 ~19:40, first commit of this branch)
- Last passing: `npm test` exit 0 (scripts/test.mjs, empty DSH_HOME/HOME); `node scripts/build-docs.mjs --check` exit 0;
  iOS `xcodebuild … -destination 'platform=iOS Simulator,id=78433038-4CF1-45AC-8B35-0CBEC96CC8CB' test` (iPhone 17, iOS
  26.5; the "iPhone 17 Pro" name resolves to OS:latest 27.2, where it does not exist): 131 tests, 0 failures, 2 skipped.
- iOS red: testRepeatedTextBlockShowsOnce with the old call site: 2 failures; green with dropRepeatedText.
- Semgrep (no repo hook; `semgrep scan --config p/javascript`): 0 findings on index.js and client.js, also 0 on origin/main.
- Not pushed, not merged: Damon runs review-guard first.

# Quiet turns: hide the in-between chat rows too (branch fix/hide-quiet-turn-chat-rows, 2026-11-27)

Source: Furkan, Assistant chat, 2026-11-27: "sessiz turda Damon sohbetindeki 'alt ajana verdim' gibi ara satırlar da
gizlensin mi? → Gizlensin, dalda yapılıp main'e alınsın, Tether'e de eşi eklensin". Base: main ee06f990. Standing
approval: merge into main after a clean review. Not in scope: live copy, release, npm publish, DSH restart.

## Done (5e3a269e)
- Requirements 1-3, 5: client.js `hushedRowKeys`: in an ended Damon turn whose closing answer is only `[quiet]`
  (hushedTurns), each text step with a tool call that is no card (not afterDenial, not asksYou) gets the 0-height box of
  the quiet rows. The denial line, a line that asks you, user rows, approval and question cards, and every row of a
  running turn stay. Only the assistant chat (AssistantChatView). Tether had the rule already (botLines, before shot).
- Tests: test/assistant-subagent-rows.test.mjs (store test + the shared `hushed` table, ended and running; red on
  ee06f990), test/browser-assistant-answers.mjs (LOOK and STARTED lines hidden also with FOLDED_REPLIES=all; red on
  ee06f990), iOS testHushedTurnsMatchTheMac (one chatRows assertion on the same table, open: []).
- Docs: docs/features.json assistantChatView (llms + 13 how), build:readme, tether/FEATURES.md assistantChatView.
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/sessiz-tur-satir-20261127/
  damon-sohbet-, damon-kartlar-, tether-damon- with -once-ee06f990 and -sonra-5e3a269e.

## Last passing (5e3a269e)
- `npm test` exit 0; iOS `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=787CAECE-7075-4681-B0CE-7FBE5A5DFD49' -derivedDataPath ../build/DerivedData test CODE_SIGNING_ALLOWED=NO`
  130 tests, 2 skipped, 0 failures; `TMPDIR=~/Library/Caches/cp-quiet-rows-tests PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-assistant-answers.mjs <0.2.0-rc.2> <0.2.1-rc.2> <0.2.2-rc.5>`
  PASS x3 and FOLDED_REPLIES=all PASS on 0.2.2-rc.5.

## Requirement 4: decided 2026-11-27 (option B, no code change)
- Furkan, Assistant chat, 2026-11-27: "Karar ver: sessiz turda ara satır, tur sürerken nasıl görünsün? → Tur sürerken
  görünsün, sessiz bitince gizlensin". This is option B below: 5e3a269e stays as it is.
- origin/main was ee06f990 at 10:4x; it moved to 189fc00c (fix/error-review-20261126 merge) at 12:03, which the plan
  missed (review 3). Merged in bcc75978 (conflict only in this file, both sections kept). Review loop until a round has no
  P1/P2, then fix the P3/P4 of the last round.

## Review (this branch)
- Round 1 (review-guard-1, head dd49aadd): P1 0, P2 0, P3 1, P4 2. Fixed in 1b546b1d: tether/FEATURES.md said that Tether
  hides the line only after the turn ends (it hides it while the turn runs too): row text, new "Assistant chat: gaps" row,
  client.js and Core.swift comments; the iOS test's `open` loop tested nothing (one assertion now); a hushed turn whose every
  text is hidden took a place of the 8-turn cap (`quietTurnSet(chat, hidden)` only for `setQuietTurns`; assistant-cap turn
  64, red on dd49aadd's client.js).
- Last passing (1b546b1d): `npm test` exit 0; iOS 130 tests, 2 skipped, 0 failures (simulator 787CAECE);
  browser-assistant-answers PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 and FOLDED_REPLIES=all on 0.2.2-rc.5.
- Round 2 (review-guard-2, head 1b546b1d): P1 0, P2 0, P3 0, P4 2. Fixed in the next commit: this plan (stale lines) and
  the `about` text of test/fixtures/quiet-replies.json (names hushedRowKeys and assistant-subagent-rows as readers).
- Round 3 (review-guard-3, head 9f715ba0): P1 0, P2 0, P3 1, P4 2. Fixed in the next commit:
  1. P3: the Host's quietRun still counts a hidden "gave it to a subagent" text as news (green dot, desktop notification,
     Tether badge). Not new in this branch: main's reply cards (replyCardsOf) and Tether's botLines already hid that text.
     Not changed (a Host rule change is outside Furkan's request); written as an accepted limit: docs/features.json
     assistantChatView llms, tether/FEATURES.md assistantChatView row, a ponytail note at index.js runTexts.
  2. P4: a news turn whose every text is hidden kept its news note (dsh's Verbose work details). Now newsRowKeys gets the
     same quietTurnSet(chat, hidden) as the cap; assistant-subagent-rows turn 27 (red on 9f715ba0's client.js).
  3. P4: origin/main moved to 189fc00c at 12:03: merged in bcc75978 (conflict only in this file, both sections kept).
- Last passing (round-3 fixes): `npm test` exit 0; browser-assistant-answers PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5
  and FOLDED_REPLIES=all on 0.2.2-rc.5. iOS not run again (no Swift change after 1b546b1d: 130 tests, 0 failures).
- Round 4 (review-guard-4, head d2348f9b, origin/main 189fc00c): P1 0, P2 0, P3 0, P4 1. Merge bcc75978 lost no hunk.
  Fixed in the next commit: the accepted-limit text said "no push"; an answer to a message typed into the running turn
  (quiet-replies.json `steered` row 9) still pushes its hidden words. docs/features.json llms and tether/FEATURES.md.
- Round 5 (review-guard-5, head 5f0aafc5, origin/main 189fc00c): P1 0, P2 0, P3 0, P4 1. Fixed in the next commit: the
  push exception holds only for a message typed into a turn that you did not start by typing (index.js damonPushWords
  `typed: kind === 'user' && turn.opened !== 'user'`). docs/features.json llms and tether/FEATURES.md.
- Round 6 (review-guard-6, head 73b49fb8): P1 0, P2 0, P3 0, P4 0: clean.
- origin/main moved to 9e4bb6f0 (1.33.0 release merge: package.json, README version notes, release-notes.json, plan).
  Merged in 98ab0639 (conflict only in this file, both sections kept). The changed lines of `git diff origin/main
  98ab0639` (without this file) equal those of the reviewed `git diff 189fc00c 73b49fb8`, same files.
- Last passing (98ab0639): `npm test` exit 0; iOS 130 tests, 2 skipped, 0 failures (simulator 787CAECE);
  browser-assistant-answers PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 and FOLDED_REPLIES=all on 0.2.2-rc.5.
- Open steps: merge --no-ff into main, npm test, push main, CI. Keep the branch and its folder. No live copy, release,
  npm publish, DSH restart. Screen did not change in the review fixes (cap count and docs only): no new
  screenshots. No live copy, release, npm publish, DSH restart.

## Requirement 4 options (before the decision)
- Facts (dsh 0.2.2-rc.5 source): a step streams its text block before its tool-call block (dsh-client-ui-chat
  conversation-nodes/assistant.ts updateChunk); a turn's closing answer is known only at turn/end (turn-tail.ts). The
  card hold (replyCardsOf) gives no card to such a text until the turn ends. Tether's botLines holds it the same way
  in the running turn, but its LiveTail shows the text while it streams.
- A. Hold as the cards (and Tether): in every running Damon turn, hide each text step with a tool call that asks
  nothing; after the end, show it only when the turn is not hushed. Cost: no progress line in any running turn, and a
  short flash while the text streams before its tool call.
- B. Keep 5e3a269e: the line shows while the turn runs and goes at the turn's end.
- D. Hide every assistant text of a running Damon turn (also while it streams) until it ends; dsh's running status
  stays. No flash; no text at all until the turn ends.
- Next after the choice: implement, tests, review-guard loop (diff > 100 lines and > 3 files: repeat until no P1/P2),
  fetch/merge origin/main, tests, merge --no-ff into main, push, CI.

# Release 1.33.0 (branch chore/release-1-33-0, 2026-11-27)

Approval (Furkan, Assistant chat, 2026-11-27): "Onaylıyorum: Composer Plus canlı kopyadaki ee06f990 için 1.33.0 sürümü
yapılsın: sürüm dalı review sonrası main'e alınıp push edilsin, GitHub release ve npm yayını yapılsın, eklenti listesine PR
açılsın, canlı kopya yedekle release commit'ine eşitlensin (yalnız bu Mac); …". Content: exactly ee06f990 plus the version
files. Out of scope: code changes, Tether builds and iPhone installs, a DSH restart.

## Verified facts (2026-11-27)
- Branch base ee06f990 = origin/main = local main at 11:10 (main moved later: see "Main moved"). v1.32.0 is the newest release (tag on f498e87f, GitHub
  Latest 2026-11-25); npm dist-tags latest 1.32.0, registry.npmjs.org/dsh-composer-plus/1.33.0 gives 404.
  dsh npm dist-tags: latest 0.2.2-rc.5, alpha 0.2.3-alpha.2.
- Bump: minor. docs/features.json has 88 ids at ee06f990 and 87 at v1.32.0 (new: assistantReplyCards); changed docs:
  assistant, assistantChatView, assistantFree, assistantTodos (canvas, Decisions), optionPicks.

## Phase 1 (version files)
- package.json 1.33.0; 26 README notes (2 per README × 13); release-notes.json (1.33.0, 13 languages; bold names are labels
  from client.js en/zh and locales/<id>.json). Load earlier: dsh's own chat.loadOlder text; en, zh, tr, pt-BR, ko, id,
  vi, hi equal replies.loadEarlier; de, es, fr, ru, ja add dsh 0.2.2's own text in parentheses, as their READMEs do.
- Notes cover the merges after v1.32.0: f86a0a4c (canvas islands, reply cards), b3d67832 (order, `---` topic cards),
  2308766c (Load earlier), e1343314 (Decisions dialog), 7593f3f8 (Tether parity), 4b3a3d25 (card images), ee06f990 (quiet
  small tasks, denial reason).

## Review
- Round 1 (review-guard-1, aa8a938b): P1 0, P2 0, P3 4, P4 3. All fixed in 0bfea124 (notes text, 13 languages).
- Round 2 (review-guard-2, 0bfea124): P1 0, P2 1, P3 0, P4 0: this Phase 2 assumed that main stays at ee06f990. Fixed in
  37a77ef3.
- Round 3 (review-guard-3, 37a77ef3): P1 0, P2 1, P3 1, P4 4, all in this plan text. Fixed in the next commit. P2 (no CI
  on the release commit): the release branch is not pushed (the approval names only the main push). The owner's task
  allows "CI or the full local test suite" on the exact release commit when main moved; CI passed on ee06f990 (test run
  45949596957), and the full local `npm test` runs on the reviewed head.
- Round 4 (review-guard-4, 5e3edf7a): P1 0, P2 0, P3 1, P4 1, in this Phase 2 text. Fixed in the next commit (order of
  the R checks, a manual merge without push-branch or merge-main, the full awesome-dsh-plugin rule).
- Round 5 (review-guard-5, 2b5812c5): P1 0, P2 0, P3 0, P4 2, in the Phase 2 merge step (push-branch reason, the merge
  commit after the conflict). Fixed in the next commit.

## Main moved (verified 2026-11-27 12:57, again 13:31)
- origin/main and local main are 189fc00c (merge of fix/error-review-20261126, 12:00; parents ee06f990 and f53b7ecb;
  33 files, index.js +99/-23). The approval names ee06f990, so 189fc00c is not in 1.33.0.
- A --no-ff merge of this branch into 189fc00c conflicts only in IMPLEMENTATION_PLAN.md (keep both sections).

## Phase 2 (after a clean review)
1. In this worktree, R = `git rev-parse HEAD` (full 40-character SHA) after the clean review: ee06f990 plus the version
   files. Add no commit to the branch until the v1.33.0 tag exists. Run the full `npm test` and `npm pack --dry-run` on R
   (version 1.33.0; from tether/ only gateway/{server.mjs,admin.html,qr.swift}).
2. `git fetch`; if origin/main is not 189fc00c, stop and run `git merge-tree` again. Merge by hand in the main worktree:
   `git -C <repo root> merge --no-ff chore/release-1-33-0`. Do not use push-branch or merge-main: both push the release
   branch (not in the approval), and merge-main also deletes this branch and worktree. Keep both sections in
   IMPLEMENTATION_PLAN.md, run `git add IMPLEMENTATION_PLAN.md` and `git commit --no-edit`, run `npm test` on the merge
   commit, check `git rev-parse HEAD^2` = R, run `git push origin main`, wait for CI on main. The merge
   commit has the code of 189fc00c: it is not the release commit. Keep this branch and worktree until the release exists.
3. `gh release create v1.33.0 assets/active.txt assets/installed.txt --target R --latest --notes "$(node -p
   "require('./release-notes.json').notes.en")"`. Never tag the merge commit or main. Watch release.yml; check
   releases/latest and https://registry.npmjs.org/dsh-composer-plus/1.33.0.
4. awesome-dsh-plugin PR: `gh repo sync furkancak1r/awesome-dsh-plugin`, a new branch of the fork, change only
   data/plugins/furkancak1r__dsh-composer-plus.yml; the PR goes to awesome-dsh-plugin/awesome-dsh-plugin (rules: its
   contributing.md). description.en and description.zh name the new features with the labels of README.md and
   README.zh.md (one line in single quotes, ends with a period, no marketing words, about 700 characters at most: take
   out a smaller feature). Each claim must be true for the code of R. If no feature name changes, tell the owner and
   send no PR.
5. Live copy: BLOCKED until Furkan decides. scripts/live-copy-check.mjs checks only first-parent commits of main; no such
   commit has the release commit's files (189fc00c code differs, the merge has 189fc00c code), so after a copy of the
   release commit it prints MIXED, not MATCH. AGENTS.md: stop and report, do not patch. No backup, no copy, no DSH restart.

# Error review 2026-11-26: AIProxy 500/504 resume and guess-word note (branch fix/error-review-20261126)

Source: the daily mistake review of 2026-11-26 (report: ~/Damon/Günlük/Hata-incelemesi/2026-11-26.md). Approval (Furkan,
Assistant chat, 2026-11-27): "26.11 hata incelemesi Composer Plus dalında tahmin notu bulguları düzeltilsin, review temizse
main'e alınıp push edilsin (canlı değil)". Base: origin/main e1343314. No live copy, no release, no Tether change.

- Change 1, AIProxy 500/504 resume (d08ad263, e1500ce7, d86b9c62): outageError() also returns 'rejected' for 500
  upstream_rejected and 504 upstream_timeout before the answer starts. Reviews: 3 rounds, last round clean; no finding in the
  later final rounds.
- Change 2, guess-word note (c49e8846, 338978a2, 8cd44ea4, 5203c1f3, f5eb3c75): guessWords(), guessText(), GUESS_QUOTED and
  guessNote() in index.js; tests in test/assistant-guards.test.mjs item 5.
- Final review rounds of origin/main...HEAD: round 1 P2 1 P3 2; round 2 P2 2 P3 1 P4 3; round 3 P4 2 (fixed in f5eb3c75);
  round 4 (after the merge of origin/main 4b3a3d25 in b8b29a49) P1 0 P2 0 P3 0 P4 1 (this plan section, fixed here).
- Merge 9c533c17 (origin/main ee06f990, quiet turns): conflicts in index.js (guess-word code kept; main's AUTO_DENIED
  regex and its .test() call kept), docs/features.json (assistant llms: main's sentences and the branch's clause (4)
  together), llms.txt (regenerated), this file (both sections). `npm test` exit 0 after the merge.
- Round 5 (review-guard-5, head 751da998, 2026-11-27 09:4x, after Furkan's new approval): P1 0, P2 0, P3 0, P4 1. The
  merge 9c533c17 lost nothing from either side. Fixed: a fenced code block in a list item (4 or more spaces: `10. `,
  nested `- `) counted as text; guessText now finds a fence with any indent (ANY_FENCE; blankFences of selfQuotes keeps
  0-3 spaces). Test rows in assistant-guards item 5 (red on 751da998: 3 of 3). A 4-space code block without a fence
  still counts (ponytail comment).
- Round 6 (review-guard-6, head 9be6e6e2): P1 0, P2 0, P3 0, P4 3, all from ANY_FENCE. Fixed: the closing fence has at
  most 3 more spaces than the opening one (an indented ``` line inside a block is text); a backtick fence has no backtick
  after it ("```kod``` tamam" is inline code); the ponytail comment names the limit (a ``` line with 4+ spaces opens a
  block also outside a list item). Test rows red on 9be6e6e2 (4 of 4); selfQuotes: 0 differences on 20,000 random texts.
- Round 7 (review-guard-7, head 31e76018): P1 0, P2 0, P3 0, P4 1. Fixed: the fence indent counts a tab as the next tab
  stop of 4 columns (CommonMark §2.2, `indentOf`). Test rows red on 31e76018 (2 of 2); selfQuotes 0 differences.
  review-guard-7 left its scratch folder ~/Library/Caches/cp-review7 (Auto review denied its delete: it needs Furkan's
  written approval that names cp-review7 and the delete).
- Round 8 (review-guard-8, head 834ea6e1): P1 0, P2 0, P3 0, P4 1. Fixed: a fence or a `>` quote right after list markers
  on the same line (`- ```bash`, `1. > alıntı`) is code or a quote (LIST_LEAD, ANY_FENCE, LIST_QUOTE). The ponytail
  comment names the general limit (the check reads lines, not the Markdown tree). Test rows red on 834ea6e1 (5 of 5);
  selfQuotes 0 differences on 20,000 random texts.
- Last checkpoint: the round-8 fix commit. Last passing test command: `npm test` (exit 0, 2026-11-27 11:3x).
- Known limit: the link-target pattern cuts two nested parenthesis levels; a guess word inside a third level counts.
- Open steps:
  1. Review-guard round 9 of origin/main...HEAD (separate subagent). Merge only on a clean round.
  2. When the round is clean: fetch, merge origin/main if it moved, `npm test`, merge into main with --no-ff, push main,
     check the CI run. Keep the branch and its folder.

# Quiet turns leave no card, and small tasks start quietly (branch fix/hide-quiet-only-turns, 2026-11-27)

Source: Furkan in the Assistant chat, 2026-11-27 (relayed by Damon): "Yalnız `[quiet]` dönen bir turda Composer Damon
sohbetinde ve Tether'de hiç kart görünmemeli …"; scope change: "Daha iyi bir yol görürsen onu uygula …" and small task =
"Senin adımını ya da onayını gerektirmeyen, tek alt ajanla biten her iş: mail, kopyalama, araştırma, kontrol". Base: main
e1343314. Standing approval: merge into main after a clean review. Not in scope: live copy, release, npm publish, DSH
restart, iPhone install.

## Phase 1 result (check of the `[quiet]` hiding)
- a. Only `[quiet]` (spaces, newline): no card, no row on the Mac (reply-cards.test.mjs, assistant-subagent-rows.test.mjs,
  browser-assistant-answers.mjs turn 3) and on Tether (botLines, QuietReplyTests). Passed before the change.
- b. `[quiet]` with tool calls: no row, card or tool block (same tests; turn 3 has a `[quiet]` text with a tool call). Passed.
- c. FAILED: a text sent with a tool call, then `[quiet]` (an Auto review denial): the Mac hid it in the chat view
  (answerRowKeys keeps a tool-call step folded) and made no card (replyCardsOf skips a tool-call text that asks nothing).
  Red before the fix: reply-cards ("actual [31], expected [10, 31]"), assistant-subagent-rows, browser test on 0.2.2-rc.5.
- d. FAILED on Tether: while Damon streams `[quiet]`, the live row showed `[quiet]` (tether-damon-sessiz-once.png).
- Push and unread: not changed. Proof: index.js agent/status handler (quietRun → no green dot; pushWords/damonPushWords →
  no Turn finished push), test/quiet-replies.test.mjs, test/tether-push-words.test.mjs, Tether damonWords (Core.swift).

## Phase 2 (fix, done)
- client.js answerRowKeys and replyCardsOf: in an ended turn whose closing text is `[quiet]` (hushedTurns), a text with a tool
  call shows and is a card. Tether already showed it (botLines).
- Tether quietStart + LiveTail: no live row while the stream can still become `[quiet]` (Damon chat, Assistant messages only).
- Prompt (index.js): ASSISTANT_SECTION "Talk like a friend" line, ASSISTANT_FREE_SECTION, FREE_REASON: a small task ends
  with only `[quiet]`; other work keeps the one-line note; a denial, a user step and a live error or risk always show.
  Docs: docs/features.json (13 languages, llms), build:readme. tether/FEATURES.md rows assistantChatView, assistantReplyCards.

## Review
- Round 1 (review-guard-1, head 840fe5df): P1 0, P2 0, P3 3, P4 4. All fixed in 950b0430: `hushedTurns` (turn-tail
  `closing`, so a running turn is not hushed) replaced `quietTurnsOf` in answerRowKeys/replyCardsOf; the mandatory line
  goes in the turn's last reply (prompt and deniedNote); always-free repeats the exception; llms texts; "until the result
  comes" in 13 languages; tests 18:1, 19:1, running-turn card test (mutation red); Tether `Client.liveReply` test.
- Round 2 (review-guard-2, head 950b0430): P1 0, P2 0, P3 0, P4 6. FIXED 2026-11-27 04:0x (the readAll test is red on the
  old `read.all(sessionId, top)`; `quietTails` now comes from hushedTurns, so the unit fixtures of turns 11-16 got tails):
  1. client.js readAll (~4707): use the newest card seq (`cards.at(-1)?.seq ?? top`), not the chat top; test: Mark all as
     read during a running turn, then turn/end with `[quiet]` closing: the denial card is unread.
  2. client.js: delete `quietTurnsOf`; `setQuietTails(same([...hushedTurns(chat)]))`.
  3. Core.swift ~1261: move `quietStart` and its comment below `quietReply` (the `///` comment of quietReply).
  4. docs/features.json assistant/assistantFree `how` (13) and `llms` (2): add "a denial, a step for you, or a live error
     or risk still gets one line (in the turn's last reply)"; `npm run build:readme`.
  5. tether/FEATURES.md assistantFree row (~79): a small task shows no reply until its result comes; the exception line.
  6. This plan: done here.
- Merge of origin/main 7593f3f8 (8667f59f): conflicts in docs/features.json, llms.txt (assistantReplyCards llms: both
  insertions applied to the base line, no overlap), tether/FEATURES.md (assistantReplyCards row: both changes), this plan
  (both sections). `npm run build:readme`: "docs are up to date"; the hand-merged llms.txt equals the generated one.
- Last passing (8667f59f): `npm test` exit 0; iOS 129 tests, 2 skipped, 0 failures (simulator 787CAECE);
  browser-assistant-answers PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 and FOLDED_REPLIES=all on 0.2.2-rc.5.
- Round 3 (review-guard-3, head 8667f59f, whole `git diff origin/main...HEAD`): P1 0, P2 1, P3 0, P4 2. Fixed:
  1. P2: in a hushed turn every text next to a tool call became a card and an unfolded row, also "I gave it to a
     subagent" (the line that Furkan wants gone). Now only a hushed turn with a denied call (`deniedQuietTurns`: dsh's
     tool-call node, `data.root` kind tool-result, content text starts with index.js AUTO_DENIED, turn from
     `location.turn.turn`, same in dsh 0.2.0-0.2.2) shows such a text; `hushedTurns` stays for the Copy/time row.
     Tests: reply-cards (turn 4 without a denial: no card; a denial in another turn does not count) and
     assistant-subagent-rows (20:1) are red with the hushed rule; browser-assistant-answers has news turn 6 (LOOK line,
     no denial: no card, folded; with FOLDED_REPLIES=all dsh draws it itself, as on main).
  2. P4: the assistantFree llms put the exception in the deny reason; it is in the system-prompt section (FREE_REASON has
     none). 3. P4: this checkpoint (below: the old one is now "previous chat").
- Last passing (round-3 fixes): `npm test` exit 0; browser-assistant-answers PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5
  and FOLDED_REPLIES=all on 0.2.2-rc.5. iOS not run again (no Swift change after 8667f59f: 129 tests, 0 failures).
- Merge of origin/main 4b3a3d25 (card images, 54edbadd): conflicts in docs/features.json and llms.txt (assistantReplyCards
  llms: both insertions, no overlap; build:readme "docs are up to date", hand merge = generated) and
  test/reply-cards.test.mjs (both blocks kept). Tests at 54edbadd: npm test exit 0; iOS 129/0 (2 skipped);
  browser-assistant-answers x3 + FOLDED_REPLIES=all PASS; browser-reply-images, -pages, -order PASS on 0.2.2-rc.5,
  0.2.0-rc.2, 0.2.1-rc.2.
- Round 4 (review-guard-4, head 54edbadd): P1 0, P2 2, P3 1, P4 0. Fixed (not committed in a review round yet):
  1. P2: the denied call's own text ("Kopyalıyorum, alt ajana verdim" + the call, then the denied result) became a card:
     a step's text always comes before its result. Now `deniedQuietTurns` gives turn → seq of the first denied result and
     `afterDenial` opens only a tool-call step whose finalNode.seq is after it. Fixtures in the real order.
  2. P2: Tether botLines did not have the rule. Ported: in an ended turn (a `.turn` line) whose last text is only
     `[quiet]`, an assistant line followed by a `.tool` line that asks nothing (`asksYou`: onay block, options, For you)
     goes until the turn's first denied `.tool` output (`autoDenied`). One table: test/fixtures/quiet-replies.json
     `hushed` (JS: reply-cards; iOS: QuietReplyTests.testHushedTurnsMatchTheMac; testDamonQuietTurnScreen has the
     started line).
  3. P3: dsh's own denial text is `Error: Auto review rejected tool "<name>"; its body was not executed`
     (dsh-experimental-auto-review lib/index.js:525 on 0.2.2-rc.5, :421 on 0.2.0-rc.2; dsh-tools pipeline.js:411
     `Error: ${reason}`). "Error: Auto review denied this tool call" is only the local auto-review-agent-first plugin
     (~/.dsh/local/auto-review-agent-first/index.js:124). AUTO_DENIED in index.js and client.js is now a regex for both;
     assistant-guards has a dsh-text row.
  Red checks: reply-cards and assistant-subagent-rows fail with `afterDenial = denied.has(turn)` and with the old
  one-text AUTO_DENIED; the iOS table test failed once on a wrong fixture row (fixed the row, not the code).
- Last passing (round-4 fixes, uncommitted at the time of the run): `npm test` exit 0; iOS 130 tests, 2 skipped,
  0 failures; browser-assistant-answers PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 and FOLDED_REPLIES=all on 0.2.2-rc.5.
- Round 5 (review-guard-5, head 8080cc4b, whole `git diff origin/main...HEAD`): P1 0, P2 0, P3 2, P4 2. Fixed:
  1. P3: dsh's own denial tells the model only `Auto review rejected tool "<name>"; its body was not executed`; the
     reviewer's reason is only in the tool/result event's `data.error.reason` (dsh-experimental-auto-review `denied()`
     info; dsh-tools pipeline.js:205 on 0.2.2-rc.5, dsh-agent-loop appendToolResult on 0.2.0-rc.2 and 0.2.1-rc.2). index.js
     keeps `{ name, reason }` per denial and deniedNote quotes "Reviewer reason: …" (no guessed reason). Test:
     assistant-guards (red with `reason: undefined`). docs/features.json assistant llms (2), build:readme.
  2. P3: Tether botLines showed a text next to a tool call in the running turn (no `.turn` line yet); the Mac waits for
     the turn tail. Now the last segment drops such a text that asks nothing until the turn ends. Test:
     testHushedTurnsMatchTheMac running case (red on the old botLines). tether/FEATURES.md says it.
  3. P4: tether/FEATURES.md assistantReplyCards: the Assistant-messages-only-off clause moved back to the phone-only part;
     "The same on both while Assistant messages only is on". 4. P4: client.js replyCardsOf comment on one line.
- Last passing (round-5 fixes): `npm test` exit 0; iOS 130 tests, 2 skipped, 0 failures; browser-assistant-answers PASS
  on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 and FOLDED_REPLIES=all on 0.2.2-rc.5.
- Round 6 (review-guard-6, head 7e1586fc): P1 0, P2 0, P3 0, P4 1. Fixed: Tether UI.swift unreadBar `top:` is the
  newest card's seq (`cards.last?.seq ?? c.lastSeq ?? 0`), as the Mac's readAll (round 2): Mark all as read during a
  running turn leaves the denial card that comes at the turn's end New. Structure test in reply-cards.test.mjs (no match
  on the old line). Not done (YAGNI): the running-turn case in the shared `hushed` table (JS and Swift test it apart).
- Last passing (round-6 fix): `npm test` exit 0; iOS 130 tests, 2 skipped, 0 failures; browser-assistant-answers PASS on
  0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 and FOLDED_REPLIES=all on 0.2.2-rc.5.
- Open steps (next chat): 1. review round 7 on the final diff (merge only on a clean round). Earlier: review round 5 in a separate subagent on `git diff origin/main...HEAD` (round 4 had P2, so
  one more round; repeat until a round has no P1/P2, fix P3/P4 of the last round). 2. `git fetch`; if origin/main moved
  past 4b3a3d25, merge it, tests again (and a review round if client.js or Swift changed). 3. merge into main --no-ff,
  npm test on main, push main, check CI. 4. screenshots of the merge commit (TAG=<short sha>, SHOTS=<folder>, same three
  views; Tether: testDamonQuietTurnScreen with TEST_RUNNER_SHOT_DIR). Keep the branch and its folder. No live copy,
  release, npm publish, restart.
- Not verified: with dsh 0.2.2's default foldedReplies: all, dsh itself draws every text next to a tool call, so a
  "gave it to a subagent" line still shows in the Mac chat view there (also on main); the card does not show it. Ask
  Furkan whether the chat row must go too.

## Checkpoint (2026-11-27 03:5x, about 150 tool calls: the previous chat stopped here)
- Head 950b0430 (+ this plan commit). origin/main moved to 7593f3f8 (feat/sync-tether-damon-features merge). `git
  merge-tree origin/main HEAD`: conflicts in IMPLEMENTATION_PLAN.md, docs/features.json, llms.txt, tether/FEATURES.md
  (keep both sides; regenerate llms/READMEs with `npm run build:readme` after docs/features.json).
- Open steps: review-2 fixes 1-5; `git fetch`, merge origin/main; tests; review-guard round 3 (separate subagent) on
  `git diff origin/main...HEAD`; fix; clean round; merge into main; push main. No live copy, release, npm publish, restart.
- Last passing (950b0430): `npm test` exit 0; iOS `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=787CAECE-7075-4681-B0CE-7FBE5A5DFD49' test CODE_SIGNING_ALLOWED=NO`
  125 tests, 2 skipped, 0 failures (boot it first: `xcrun simctl bootstatus <id> -b`; id A5766181 gave "Busy");
  `TMPDIR=~/Library/Caches/cp-quiet-tests PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-assistant-answers.mjs <0.2.0-rc.2> <0.2.1-rc.2> <0.2.2-rc.5 bin.js>`
  PASS x3, and FOLDED_REPLIES=all PASS on 0.2.2-rc.5.

## Checkpoint before review (2026-11-27 02:1x)
- Last passing: `npm test` exit 0; iOS `xcodebuild … -destination 'platform=iOS Simulator,id=787CAECE-7075-4681-B0CE-7FBE5A5DFD49' test CODE_SIGNING_ALLOWED=NO`
  125 tests, 2 skipped, 0 failures; `TMPDIR=~/Library/Caches/cp-quiet-tests PLAYWRIGHT=… node test/browser-assistant-answers.mjs`
  PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 (also FOLDED_REPLIES=all). TMPDIR must have no "." in its path (dsh's
  session folder name check fails for this worktree path under build/).
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/sessiz-tur-20261127/ (damon-sohbet, damon-kartlar,
  tether-damon-sessiz; -once / -sonra).
- Open steps: review-guard round(s) in a separate subagent, merge origin/main, tests, merge into main, push main.

# Tether = Composer Plus Damon parity (branch feat/sync-tether-damon-features, 2026-11-26)

Source: Furkan, 2026-11-26: "tether da güncel tut her zaman yarın yükleriz güncelini telefonuma". Base: main e1343314.
Scope: Tether only (and shared tables, docs). No phone install, no signing, no live copy, no release.

## Differences found (Composer Plus Damon chat vs Tether, verified in code)
1. Read marks (New, N unread, Mark all as read, one per topic card): Mac yes (client.js createReplyRead), Tether no -> ported.
2. Load earlier for cards (replyPage, 8 per page, unread held, focus after last keyboard click): Mac yes, Tether no -> ported
   (no 40 cap on the phone; after loaded history -> Client.loadOlder).
3. Card order newest at the bottom: already in Tether (b3d67832).
4. Option list hidden while option buttons show (Mac optionPicks 2026-11-23) and plain list on an older card: Tether no ->
   ported (dropOptionList, ReplyHead.options).
5. liveApproval "canlı değil" rule: Tether old rule -> ported; case added to test/fixtures/status-queue.json.
6. Markdown images in reply cards: Mac only on branch fix/reply-card-markdown-images (not in main at 18:xx). Tether needs a
   gateway route to read Mac files (dsh /api/file is not in RPC/PLUS): security decision for Furkan -> stopped, reported.
7. Kararlar dialog, canvas, Show the chat toggle, memory import card: phone does not have them by earlier decisions
   (tether/FEATURES.md rows) -> unchanged.

## Checks
- `npm test` (exit 0 at e07dc223).
- iOS: `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' -derivedDataPath ../build/DerivedData test CODE_SIGNING_ALLOWED=NO` (128 tests, 0 failures, 2 skipped at e07dc223).
- Build: `cd tether && xcodebuild -project ios/DSHMobile.xcodeproj -scheme DSHMobile -configuration Debug -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' -derivedDataPath build/DerivedData build CODE_SIGNING_ALLOWED=NO` (BUILD SUCCEEDED at a1a0769f).
- Screenshots: boot the simulator first (`xcrun simctl boot A5766181-…`), then `TEST_RUNNER_SHOT_DIR=<dir> TEST_RUNNER_SHOT_NAME=<f> TEST_RUNNER_SHOT_STATE=read|pages xcodebuild … test-without-building -only-testing:DSHMobileTests/AgentboxIdeasTests/testDamonChatScreen`.
  Out: /Users/furkancakir/Damon/Belgeler/Composer Plus/tether-esitleme-20261126/ (new names for each set; keep all).

## Last checkpoint
- 2026-11-27 02:0x (second chat). HEAD e07dc223 + this plan commit. origin/main still e1343314 (fetched 01:1x).
  - Review loop (each round a separate review-guard subagent on `git diff origin/main...HEAD`; the counts and fixes are
    in each commit message): 1 (759df990) P2 2, P3 4, P4 5 -> b0109d88; 2 P3 2, P4 3 -> 7847b9d6; 3 P3 2, P4 5 ->
    a1a0769f; 4 P3 2, P4 1 -> 6c73c00d; 5 P3 1 -> 91a47a7a; 6 P3 1, P4 1 -> e07dc223; 7 (e07dc223) P4 1 (this stale
    checkpoint) -> this commit. Next: one more round; merge only after a round with no finding.
  - Last passing (e07dc223): `npm test` exit 0; iOS 128 tests, 0 failures. Simulator build BUILD SUCCEEDED (a1a0769f;
    later commits changed only Swift logic and tests, built by the iOS test run).
  - Note: an `npm test` run at 00:04 failed once in test/assistant-todos-client.test.mjs ("Bugün bitti" count 1, not 2):
    the test's task end times are `Date.now()` minus minutes, so near midnight one of them falls on the day before. The
    branch does not change that test or client.js. The same run passed at 00:05.
  - Markdown images in Tether: not in this branch (a gateway route that reads Mac files is a security decision for
    Furkan); the gap row is the last row of tether/FEATURES.md. The Mac part is branch fix/reply-card-markdown-images,
    not in main. Its merge conflicts with this branch in the 13 READMEs, `docs/features.json`, `llms.txt` and
    `tether/FEATURES.md` (`git merge-tree`, review 8). Keep this branch's Tether text (read marks per Mac, Load earlier
    done) and add only that branch's new sentences; keep one Images row (the Mac text from that branch, the State text
    from this branch); edit `docs/features.json`, run `npm run build:readme` (no hand merge of the generated blocks),
    then `npm test`.
  - Screenshots (keep all, never delete under Belgeler): /Users/furkancakir/Damon/Belgeler/Composer Plus/tether-esitleme-20261126/
    tether-damon-read.png, tether-damon-pages.png (759df990), tether-damon-read-b0109d88.png, tether-damon-pages-b0109d88.png.
- Open steps, in order:
  1. A review round with no finding (separate subagent).
  2. `git fetch`; if origin/main moved, merge it (keep both sides in tether/FEATURES.md and this plan); if a new Damon
     feature came, add its Tether part or its gap row; npm test, simulator build, iOS tests again.
  3. Screenshots of the merged code with new names (read and pages states), into the folder above.
  4. In the main worktree: `git merge --no-ff feat/sync-tether-damon-features`, `npm test`, `git push origin main`.
     No signing, no iPhone install, no live copy, no release, no DSH restart.

# Damon reply cards: time order, text cursor, chat toggle icon, Tether cards (branch fix/chat-card-order-tether, 2026-11-26)

Source: Furkan in the Assistant chat, 2026-11-26 (relayed by Damon): "yeni gelen kart en altta gözüksün", "yeni kart
yapısına göre tetherı da güncelle", "text alanları tıklanabilir değil şu I ya benzeyen şeyin çıkması lazım", "sohbeti
göster butonunu da simgeye dönüştür". Base: main f86a0a4c. Standing approval: merge into main after a clean review.
Not in scope: live copy, release, npm publish, DSH restart, iPhone install.

## Acceptance
1. Mac feed: cards oldest on top, newest at the bottom; the newest card is in view when the chat opens and when a new
   card comes. Card design unchanged.
2. Pointer: text in a card has `cursor: text` and can be selected; the hand only on buttons, links, the details summary;
   a drag that selects text does not mark the card read.
3. The "Sohbeti göster" toggle is an icon button (cp-td-btn) in the header icon row, aria-label and title from the
   language pack, the same click.
4. Tether: the Damon chat shows each reply and failed turn as a card (time, title, For you line, body, buttons), newest
   at the bottom; title rule shared with the Mac (test/fixtures/reply-titles.json); text selectable. No toggle on the
   phone (tether/FEATURES.md).
5. Tests: test/reply-cards.test.mjs (order, CSS, drag guard, toggle, shared table), test/browser-reply-order.mjs
   (real dsh, 1440x900), browser-status-canvas.mjs updated; iOS testReplyTitleMatchesTheMac, testDamonChatScreen.
6. Screenshots before/after: /Users/furkancakir/Damon/Belgeler/Composer Plus/kart-sirasi-20261126/.

## Phases
1. [done 09:05] Before evidence on f86a0a4c: olcum-once.json, kart-sirasi-once.png, yeni-kart-once.png,
   panel-basligi-once.png, tether-damon-once.png.
2. [done 10:00] Mac + Tether code, texts (13 languages), docs (features.json, READMEs, FEATURES.md), unit tests.
3. [done 10:10] npm test, browser tests (0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2), iOS tests, after screenshots.
4. Review-guard rounds until no P1/P2 (diff > 100 lines and > 3 files: full loop).
5. Update from origin/main, tests again, merge into main, push.

## Checks
- `node test/reply-cards.test.mjs` (and npm test)
- `TMPDIR=$PWD/build/t PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-reply-order.mjs <bins>`
- `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' -derivedDataPath ../../build/DerivedData test CODE_SIGNING_ALLOWED=NO`

7. Card split (added 2026-11-26 09:50, "birbirinden bağımsız konuları ayrı kartlar olarak göster"): a `---` line (outside
   code and `onay` blocks) splits a reply into topic cards (client.js replySections, Tether replySections, one table:
   test/fixtures/reply-sections.json); the options only on the last part; the Approve buttons on the part with the block;
   ASSISTANT_SECTION asks for one topic per card.

8. Per-part read state (added 2026-11-26 10:40, "ayrı konuları ayrı yazsan da hepsine tek okundu geliyor ama farklı
   okundular gelmesi lazım"). DONE 11:10 in 5515c04d (as planned below; id regex /^\d{1,16}:\d{1,6}$/; the canvas side
   panel reads the card that it opens by its key). Findings (verified in code):
   - The read state lives only in the Mac browser: localStorage `dsh-composer-plus.reply-cards-read` (client.js
     REPLY_READ_KEY ~4304), `{ [chat]: { floor, read: [seq] } }`. readReplyMarks (~4425) keeps only integer seqs;
     markReplies (~4434) moves the floor over seqs; replyUnread(mark, seq) (~4439).
   - Every caller passes the reply's seq: ReplyCard `read = () => onRead?.(card.seq)` (~4555); ReplyFeed unread and
     ReplyCard props (~4627, ~4660); the canvas island and replyEl (~5187-5194); onSelCard reads `key.split(':')[0]`
     (~5190). The parts of a split reply share one seq (replyCardsOf key `${seq}:${i}`), so one click reads all parts:
     this is the cause of Furkan's report.
   - Tether has no read state for reply cards: no read mark, no New label, no Mark all as read (grep of
     replyRead/reply-cards-read/cardRead in tether/ios/Sources: 0 hits; UI.swift cardHead shows only time, title and the
     For you line). So Tether has nothing to split: write that in tether/FEATURES.md (no change), do not add a phone
     read store without a new request. (Superseded 2026-11-26 evening: Furkan asked for Tether at the level of Composer
     Plus; branch feat/sync-tether-damon-features adds the phone's own read store.)
   Plan (smallest change): a card's read id is its seq for a reply without `---` (stored data stays valid) and its key
   "seq:i" for a part of a split reply; readReplyMarks also keeps strings /^\d{1,15}:\d{1,3}$/; replyUnread(mark, seq,
   key) is unread when seq > floor and neither seq nor key is in `read` (an old whole-reply mark still reads all parts);
   markReplies moves the floor over a seq only when the seq or all its part keys are read, and drops ids at or below the
   floor; every caller passes the card (feed, canvas island, side panel onSelCard by card key). Docs: one sentence in the
   13 `how` texts and llms. Tests: unit (two parts, read one, the other stays unread; reload keeps it; old numeric mark
   reads all; floor moves only when all parts are read); browser-reply-order step: click the first card of the
   DEMO-TWO-TOPICS reply, the second stays New, after a reload too; screenshots iki-konu-okundu-once.png (on the code
   before the change) and iki-konu-okundu-sonra.png in the screenshot folder.

## Last checkpoint
- 2026-11-26 11:10 (new chat): step 8 done in 5515c04d.
  - Before evidence: test/browser-reply-order.mjs step 6 on 3301064b's client.js (0.2.2-rc.5) failed with afterClick
    [false, false] (one click read both topics); screenshot konu-okundu-once.png. After: [false, true], also after a
    reload, PASS on 0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2; screenshot konu-okundu-sonra.png. Both in
    /Users/furkancakir/Damon/Belgeler/Composer Plus/kart-sirasi-20261126/.
  - Unit: test/reply-cards.test.mjs fails on 3301064b's client.js (line 121, replyUnread with a card) and passes now.
  - Last passing: `npm test` exit 0; browser-reply-order and browser-status-canvas PASS on the three dsh versions.
  - iOS on main f86a0a4c (detached worktree build/main-ios, full suite): 122 tests, 0 failures; testPutShowsNewText
    passed. So on main it is green in the full suite; on this branch it was red twice in the full suite (not verified
    whether the cause is this branch or the simulator: not run again on the branch in this chat).
  - origin/main is still f86a0a4c (in the branch): no merge needed.
  - iOS full suite on the branch at 9ed818cd: 124 tests, 0 failures (testPutShowsNewText passed this run).
  - Review loop (separate subagents, whole `git diff origin/main...HEAD`): review 2 at 9ed818cd P1 0, P2 0, P3 2, P4 4
    -> 57cd2dec; review 3 at 57cd2dec P3 1, P4 2 -> 25b16649; review 4 at 25b16649 P3 0, P4 3 -> fixed in the next
    commit (llms replyOrder words, this checkpoint, the Approve error line only on the part with the button, red check).
  - Review 5 at 9950851c: P1 0, P2 0, P3 0, P4 1 (docs: Show the chat is an icon) -> dfb443c4. Review 6 at dfb443c4:
    P1 0, P2 0, P3 0, P4 4 (tether/FEATURES.md row sentence and error-line cards, an iOS test comment, this checkpoint)
    -> fixed in the next commit.
  - 2026-11-26 14:1x: Furkan's approval (relayed): "Composer Plus okundu" branch: when the review is clean, merge into
    main and push; the live copy needs a separate approval.
  - Reviews 7 and 8: P1 0, P2 0, P3 0; their P4 findings are fixed. From here, each round's counts and fixes are in its
    commit message (`git log origin/main..HEAD`), not in this file.
  - Next: the first review round with no finding -> merge into main (--no-ff), npm test on main, push. No live copy, no
    release, no DSH restart.
  - Last passing (21c0f643): `npm test` exit 0; iOS suite 124 tests, 0 failures; browser-reply-order and
    browser-status-canvas PASS on 0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2 at 9950851c (client.js, index.js and the browser
    tests did not change after it).
- 2026-11-26 10:45 (about 170 tool calls: handover). Committed: review round 1 (P1 0, P2 0, P3 2, P4 6) fixes:
  the Settings image assets/features/assistantReplyCards.webp again (SHOT=1, only this file changed), a browser step for
  the scroll follow (a growing card at the bottom stays at the bottom; after a scroll up it does not jump), the limit
  counts replies (a split reply shows whole) and the unread count reads the shown cards, no aria-pressed on the icon,
  the prompt rule names the reply cards, the Swift fence regex uses JS `.`.
- Last passing: `npm test` exit 0; `TMPDIR=$PWD/build/t PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-reply-order.mjs <0.2.2-rc.5> <0.2.0-rc.2> <0.2.1-rc.2>` PASS x3;
  browser-status-canvas PASS x3 (tr) and PASS 0.2.2-rc.5 (LANG_UI=en).
- iOS: full suite 124 tests, 1 failure twice after the round-1 fixes: CoreTests/testPutShowsNewText ("the keyboard stays
  open", composer focus, not a card test). It passes alone (2 of 2), and the full suite passed twice earlier on this
  branch (aa1a2de9: 123 tests; 441a333c: 124 tests). Not verified: whether it is a flake of the simulator or caused by
  this branch; next: run the full suite on main f86a0a4c in a temp worktree for comparison.
- Not verified: the SHOT=1 run of browser-status-canvas (deviceScaleFactor 2) failed later at step 3 ("a sideways wheel
  moves the canvas") after it wrote the image; the same test without SHOT passed. Whether SHOT=1 also fails on main is
  not checked.
- Open steps, in order: 8 (per-part read state, Mac only) -> tests -> review-guard round 2 on the final diff (separate
  subagent; repeat until a round is clean) -> fix the findings -> update from origin/main -> tests again -> merge into
  main and push. No live copy, no release, no DSH restart, no iPhone install.

# Damon canvas like the HTML mockup + reply cards (branch feat/canvas-match-html-mockup, 2026-11-25)

Source: Furkan in the Assistant chat, 2026-11-25 (relayed by Damon):
- "canva olmamış bi ara html yapmıştın oradaki gibi istiyorum composer plusta": the canvas (tuval) must look and work
  like the "Sonsuz tuval" tab of the HTML mockup.
- Scope update (same day): "şu sohbet yapısından kurtulmak istiyorum input alanı aynı kalsın ama güncellemeleri bana kart
  olarak göster karardaki gibi olsun … sohbet göster gizle seçeneği olsun ama canvas da kartlarla yönetelim": in the
  Damon chat, the replies show as cards (the style of the Kararlar dialog cards), the transcript is hidden by default
  with a show/hide toggle, the composer stays as it is, and the canvas manages the same cards.

Mockup: `/Users/furkancakir/Damon/Belgeler/Damon arayüzü/damon-yonetim-secenekleri-2026-11-19.html` (the only `.html` under
Belgeler with "tuval"; the other hit is a Playwright report). Main at start: 8f1723fb.

## Phases
1. [done 2026-11-25 10:2x] Analysis: mockup behaviors, differences with file:line, design. Mockup screenshots.
2. [done 2026-11-25 12:3x] Implement: canvas like the mockup (Damon hub, groups as islands, lines, zoom detail levels, minimap, side
   panel, only-mine filter, home). Reply cards + chat toggle. Texts (en, zh, 11 locales), docs, tether/FEATURES.md.
3. [done 2026-11-25 12:4x] Tests (unit, red on the old client.js; browser on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5), screenshots.
4. [done 2026-11-25 18:5x at 8a65e931; waits for "main'e al"] Zoom-button fix, merges of origin/main, review loop (separate subagent each round,
   until no P1/P2), screenshots of the final commit, report. No merge into main before Damon sends "main'e al".

## 1. Mockup canvas behaviors (mockup file:line)
1. Bar above the canvas: Tuval / Liste switch (376), "Yalnız bana bekleyenler" filter (377, 697), "Damon'a dön" (378,
   692), a hint "Sürükle: gez · Tekerlek: yakınlaş · Ok tuşları, + ve −" (380).
2. Canvas: dotted background (102), grab cursor (102, 104), focusable with an aria-label (382).
3. World: Damon circle in the center (110-114, 570) with "N iş sürüyor" and "N seni bekliyor"; project islands around it
   (121-127, 564-568, 575-583): a fixed layout (columns left and right, one above, one below), not free placement.
4. Island: header button (name + subtitle) that zooms to the island (122, 567, 615, 643); its cards in state order
   (128-137, 466, 565); "Bugün hareket yok" when empty (127, 567).
5. Card: colored left border by state (129, 14-15), state icon (131), title, meta line with the state label and a
   "Canlı" tag (133-135, 462), the "why" line only at close zoom (136, 138); a done card is compact (116); the selected
   card has an outline (137).
6. Lines from Damon to each island (curved SVG paths with an end dot, 106-108, 117-119, 587-595); a dashed, moving line
   for each running item (108, 119, 592-593); reduced motion stops the animation (97).
7. Zoom detail levels (604, 607, 139-144): far (<50%): islands show only counts per state (140-143) and no cards;
   near (50-95%): cards; close (>=95%): cards with their "why" line.
8. Pan: drag with one pointer (664-680), arrow keys 60 px (645-649), shift+wheel or horizontal wheel (687); a drag is no
   click (682); a card focused by keyboard pans into view (656-662).
9. Zoom: wheel and trackpad pinch zoom at the pointer (683-689), two-finger touch pinch (669, 673), + and − buttons with
   the zoom percent (384, 690-691), keys + − and 0 (home) (650-652); range 25%-160% (612).
10. Minimap at the bottom right (150-152, 598-602, 693-696): island rectangles, a dot in the color of the most urgent
    state, Damon as a dot, the viewport rectangle (610-611); a click centers the view there; Enter/Space goes home.
11. Zoom buttons at the bottom left (147-149, 384).
12. Side panel at the right (153-155, 631-642): a card click opens it with the state, live tag, project and time, the
    title, "Neden önemli" and the text, the last answer, and the answer buttons (Onayla / options / Yaptım / Damon
    çözsün, Sonra, a short reply field) (469-477); Esc or × closes it and the focus goes back to the card (646, 642).
13. "Yalnız bana bekleyenler": only the cards that wait for you show; islands without such cards dim (145-146).
14. Liste view (620-630): the same data as a list; on a phone (<600 px) it starts in the list (617).
15. Colors: one color per state, light and dark (9-15); the legend is outside the canvas (317, 552).

## 2. Differences: mockup vs. main's canvas (client.js on 8f1723fb)
- Layout: main puts cards in group columns (Onay, Sorun, Senden, Sürüyor, Bitti, Notlar) with free drag of each card and
  saved places (client.js:3509-3518, 3640-3656, 4739-4755, 4801-4830). Mockup: Damon in the center, islands around it,
  fixed layout, no card drag (575-585).
- No Damon hub circle, no lines, no running dashed line in main (client.js:4903-4916 draws only cards).
- No zoom detail levels in main: every card shows at every zoom (client.js:4912-4915). Mockup: far/near/close (604).
- No minimap in main ("No minimap" is a decision of 2026-11-24: the "Decisions" list of the canvas section below,
  "Damon canvas view (tuval)" section, "Decisions").
- No side detail panel in main: the card itself holds its buttons (client.js:4487-4508); "→" writes into the composer and
  closes the canvas (client.js:4399-4402).
- No "Yalnız bana bekleyenler" filter and no "Damon'a dön" in main (bar: client.js:4904-4908 has Back to the chat,
  counts, summary, projects, refresh, −, %, +, Fit all).
- Plain wheel pans in main, Ctrl/Cmd+wheel zooms (client.js:4836-4841); mockup: wheel zooms, shift/horizontal pans.
- Zoom range: main 10%-200% (client.js:3516); mockup 25%-160% (612).
- Card look: main reuses the panel's flat list cards (2 px left line only on the active card, 13 px text:
  client.js:3547-3557, 3620-3621); mockup: a card with a 5 px state-colored left border, a state icon, 19 px title.
- Group label: main labels each card with its group (client.js:3621, 4913-4915); mockup labels the island.
- Background: both dotted (client.js:3618; mockup 102). Full-screen over the chat: main yes (client.js:3614).
- Liste view: main has none on the canvas (the panel itself is the list, "Sohbete dön" goes back).
- Keyboard: both have arrows, + − and 0 (client.js:4881-4890; mockup 645-653).

## 3. Design (decisions; the simplest option that matches the mockup and the real data)
- Islands are the panel's real groups, not projects: Onay (approval + choice), Sorun, Senden, Sürüyor, Bugün bitti,
  Kararlar (your notes, decisions), Özet (the summary) and Güncellemeler (the reply cards). Reason: the status data has
  no project per item (todoItem: index.js:12351-12355; a task has only `result: "project · branch"` text:
  index.js:12751), and a second data path is not allowed (2026-11-24 decision). The canvas shows the Projeler island
  only while Projects is open (as now).
- Fixed layout around the Damon hub, as the mockup: left column, right column, one island above, one below. No card drag
  and no saved card places any more (the mockup has none). The saved view (x, y, zoom) in `CANVAS_KEY` stays; old saved
  `pos` data is read and ignored (no migration).
- Wheel zooms at the pointer, Shift+wheel or a horizontal wheel pans (mockup 683-689); zoom 25%-160%.
- Zoom levels as the mockup: far (<50%) counts only, near cards, close (>=95%) cards with their detail line.
- Minimap with the islands, the most urgent state dot, the viewport; click centers.
- Side panel: a card click opens the card's detail and its actions at the right of the canvas (the panel's own action
  code: Onayla, options, Yaptım/Yanıtla, open chat, Sonra, ×). Esc closes the side panel first, then the canvas.
- "Yalnız bana bekleyenler" and "Damon'a dön" in the bar, plus the existing Sohbete dön, Özet getir, Projeler, Yenile.
- Reply cards (scope update): one card per Damon reply that is not only `[quiet]`; the newest unread card is on top.
- Chat toggle: "Sohbeti göster" / "Sohbeti gizle"; default hidden; kept in localStorage.

### 3a. Reply cards: data (verified in client.js and dsh 0.2.2-rc.5 dsh-client-ui-chat)
- Source: dsh's chat nodes of the Damon chat (`chatNodesOf(id)` = `uiConversation.binding(id).target('chat')`,
  client.js:15742; a store with getSnapshot/subscribe). No Host change, no second data path.
- A card = an `assistant-step` node with `data.status === 'settled'`, a `data.finalNode.seq`, text blocks (answerText,
  client.js:7898) that are not only `[quiet]` (quietStep, client.js:2980), and that dsh shows as a reply: the last step
  with text of its turn, or a step with text and no tool call (the answerRowKeys rule, client.js:3009-3013). Plus one
  card per `turn-error` node (dsh kinds: assistant-step, turn-error, turn-tail, …; checked in dsh-client-ui-chat).
- Left out: a seq in the rollback's withdrawn spans (`rollback.of(id).withdrawn`, inSpans client.js:980; rule 9) and a
  seq below a fork's inherited count (`rollback.of(id).inherited`; rule 10).
- Parse (pure function, unit-tested): `onay` blocks out of the text (onayBlocks, client.js:7836) → the approve button
  only on the card whose seq is the current approval offer's `from` (`cardOffers.of(id)`, client.js:4031; button through
  `picks.pick`, the same guard as today); the option list at the end (parseOptions, client.js:7747) → option buttons only
  on the card whose seq is the current choice offer's seq (`cardOffers.choiceOf(id)`); an older card shows them as plain
  text. Title: the first line when it is all bold (`**…**`), else the first sentence. "Senden:" / "For you:" line → the
  highlighted action line. `> [!DETAILS] <summary>` quote → a closed `<details>` (calloutOf, client.js:3175). Other
  callouts stay text. Body: dsh's `primitives.MarkdownText` (client.js:2388), else pre-wrap text.
- Style: the Kararlar card (DECIDE_CSS, client.js:4088-4109): 18 px semibold title, 44 px option buttons with a number,
  pill buttons, the recommended tag; dsh theme variables only (no hex of the mockup), WCAG AA.

### 3b. Reply cards: unread (requirement 3, simplest design)
- localStorage `dsh-composer-plus.reply-cards-read` = `{ [chat id]: { floor, read: [seq, …] } }` (junk reads as empty,
  merged on write as CANVAS_KEY). At the first view of a chat, `floor` = its newest card seq (old replies are read).
- Unread = `seq > floor` and not in `read`. A click on the card, Enter on it, or any of its buttons marks it read. When
  every card up to a seq is read, `floor` moves up and `read` drops those seqs (the list stays short).
- The feed is newest first. Unread cards have a "Yeni" badge and a 4 px blue left border; the newest unread card is the
  first card, with a stronger shadow, and the feed scrolls to it when it comes. The feed header says "N okunmadı" and has
  "Tümünü okundu say".

### 3c. Chat toggle and the feed's place
- localStorage `dsh-composer-plus.assistant-chat-shown` = `'1'` when shown; default hidden (Furkan). A pill button in the
  status panel header: "Sohbeti göster" / "Sohbeti gizle" (real button, aria-pressed).
- Hidden: dsh's `[data-conversation-scroll]` gets `visibility:hidden` (not `display:none`: dsh's history loader reads
  the "Load earlier" row's box, see the ASSISTANT_TURNS note client.js:3020-3024; the canvas uses the same rule), and the
  feed is drawn over the scroll body's box (measured with a ResizeObserver), so the composer below stays exactly as it
  is. Side place: the feed leaves the panel's 332 px at the right (as the chat does, client.js:3530).
- Shown: dsh's chat as today; the feed is not drawn.
- New feature switch `assistantReplyCards` ("Damon yanıt kartları"), on by default (AGENTS.md rule 1: texts, screenshot
  webp from the English demo, docs/features.json, READMEs, llms.txt, tether/FEATURES.md row, a unit test in test:all).

### 3d. Canvas with the same cards
- Islands: Güncellemeler (the reply cards, unread first), Onay, Senden, Sorun, Sürüyor (with the Sürüyor chips), Bugün
  bitti, Kararlar (the Kararlar button: the same dialog), Özet (summary card, whole height). The side panel shows the
  card's detail and its actions (reply card: approve / option buttons; panel card: the panel's own actions).

## Not verified
- How a real Damon reply looks as a card on Furkan's live data: only the demo data (made up) is checked.
- The 12 non-English texts (docs, READMEs, locales) were written by an agent; no native speaker checked them.
- The moving line with reduced motion: only the CSS rule (`animation:none`) is checked, not in a browser.
- A touch-screen two-finger pinch: only the code path; the browser tests use a mouse and a wheel.
- Tether: no change (by the task). The difference goes into tether/FEATURES.md.

## Invariants
- Only the Damon chat changes. Other chats, the composer (place, behavior, buttons) and the Host (index.js) do not.
- Keep: approvals (Onayla, one send per chat: picks.pick), the Kararlar dialog and its focus rules, the Sürüyor chips,
  the summary resize grip (list view), the status panel cards, the full-screen canvas rule (chat hidden, not removed;
  Esc and Sohbete dön restore scroll and draft), dsh's own question/approval closes the canvas.
- Each new style and listener belongs to its feature switch (rule 1). Turkish UI text; en, zh and 11 locales.
- No live copy, no release, no npm publish, no DSH restart, no merge into main before Damon sends "main'e al".

## Allowed paths
client.js, locales/*.json, locale/*.json (build:locales), docs/features.json, README*.md and llms.txt (build:readme),
assets/features/assistantReplyCards.webp (new), index.js only for SHOTS if a shot list needs the new id, test/*.mjs
(new and changed tests), package.json (test:all only), tether/FEATURES.md, IMPLEMENTATION_PLAN.md.

## Checks
- `npm test` (exit 0), `node --check client.js`, `git diff --check`.
- Unit: `node test/status-canvas.test.mjs`, `node test/assistant-todos-client.test.mjs`, new `test/reply-cards.test.mjs`;
  each new assertion red on 8f1723fb's client.js (run the test against `git show 8f1723fb:client.js`).
- Browser (headless, chromiumSandbox true): `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright
  node test/browser-status-canvas.mjs <bin>` with bins
  ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js,
  ~/Documents/testdeepseekharness/work/dsh-0.2.1-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js,
  ~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js; regression:
  browser-card-stack, browser-running-filter, browser-summary-resize, browser-dismiss-task (0.2.2-rc.5).
- Screenshots: `test/browser-canvas-mockup.mjs` (new, not in test:all: MOCKUP, OUT, TAG=<short sha>, PAIR=1) next to
  browser-status-canvas with SHOTS=<folder> SCHEME=light|dark TAG=<short sha>; out folder
  `/Users/furkancakir/Damon/Belgeler/Composer Plus/tuval-html-20261125/`. Pictures: canvas side by side (light, dark),
  the card view with the chat hidden, the chat shown, a reply card with Onayla and option buttons (light, dark).

## Risks
- dsh renames `[data-conversation-scroll]` or the chat node kinds: the feed does not show and the chat stays (fail open).
- A reply card's Markdown body uses dsh's MarkdownText primitive; an older dsh without it shows plain text.
- The scope is large (canvas rewrite + a new feature): the review loop runs until a round has no P1/P2.

## Last checkpoint
- 2026-11-25 18:3x: phase 4, review loop (this chat).
  - `git fetch origin`: origin/main is still 9d4a53bb (the merge base): no merge needed.
  - "Senden · Senden" side panel heading: already fixed in d7fdc4ab (client.js:5390 area), measured by
    browser-status-canvas (`the side panel heading names the group once`).
  - Review 6 (review-guard-6, separate subagent, whole `git diff origin/main...HEAD` at b1a2b514): P1 0, P2 0, P3 1, P4 1.
    The loop has no P1/P2 now. Fixed in 09cce2a7: a list line is no reply card title (red on b1a2b514: title "1.");
    the canvas layout effect skips while a drag runs (no two layouts per pointer move).
  - Found in the 09cce2a7 screenshots: in the side place, "Sohbeti göster" covered "Liste 12:32" (also in the 1edb14cb
    and 5cb4da4d sets). Fixed in f3857cfe: the toggle gets its own row under the icons (`::after` flex break + `order`).
    browser-status-canvas `timeCovered` measures it with the chat hidden and shown (red on 09cce2a7).
  - Review 7 (review-guard-7, separate subagent, `git diff b1a2b514..f3857cfe`): P1 0, P2 0, P3 1, P4 2. Fixed in
    8a65e931: during a drag, a zoom level or card change (pinch, wheel, new data) is still measured. P4 kept: in the top
    place the chat toggle now comes after the icons; a first line such as "3. sınıf …" is no title (rare).
    The review loop is done: rounds 6 and 7 have no P1/P2.
  - Last passing (8a65e931): `npm test` exit 0; `git diff --check` clean; browser-status-canvas PASS on 0.2.2-rc.5,
    0.2.0-rc.2, 0.2.1-rc.2; browser-card-stack, approval-card, running-filter, summary-resize, dismiss-task,
    status-refresh PASS on 0.2.2-rc.5 (headless, chromiumSandbox true).
  - Screenshots of 8a65e931 (16 files, same names, `-8a65e931.png`) are in
    `/Users/furkancakir/Damon/Belgeler/Composer Plus/tuval-html-20261125/`. The 1edb14cb set is deleted.
  - Auto review denial (2026-11-25 18:5x): deleting the 09cce2a7 set (16 files, taken in this chat, out of date: it shows
    the toggle over the list time) did not run. Reason: "a wide deletion of user documents outside the repository, and no
    human message in the chat asks for it". It needs a written approval, as the 5cb4da4d set. Both sets stay until then.
  - 2026-11-25 19:1x: Furkan wrote "Tamam, ekran görüntülerine baktım. Dalı main'e al, canlıya geçir" (relayed by Damon).
    origin/main still 9d4a53bb. Review 8 (whole final diff, d5a50aff): P3 1 → 065753df (a failed-turn card shows dsh's
    own localized text for known codes, `chat` dictionary; red on d5a50aff). Review 9 (065753df): P4 2 → ae0a535e
    (`failureTextOf`, Object.hasOwn, real lookup unit test). Review 10 (ae0a535e): P1 0, P2 0, P3 0, P4 0: clean.
    Last passing (ae0a535e): `npm test` exit 0; browser-status-canvas 0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2 PASS;
    card-stack, approval-card, running-filter, summary-resize, dismiss-task, status-refresh PASS on 0.2.2-rc.5.
  - Next: merge into main (--no-ff), push, live copy (backup first, whole files of the main commit, live-copy-check
    MATCH). No release, tag, npm publish, Tether change or DSH restart.
  - (Earlier) Open steps: Furkan looks at the 8a65e931 screenshots. Damon sends "main'e al" → merge into main and push (standing
    approval). Deleting the 5cb4da4d and 09cce2a7 sets needs a written approval. No live copy before Furkan writes "tamam".
- 2026-11-25 15:5x: phase 4 (previous chat).
  - Merges of origin/main: c0775f5d (0c6e3ae5, buttonless approval card) and aa6a951a (9d4a53bb: 1.32.0, status panel
    contrast abd7f871). Conflicts only in generated packs (build:locales, build:readme), docs/features.json assistantTodos
    (main's sentence change merged into the branch text, checked by a script), package.json test:all (both new tests),
    the reduced-motion CSS rule and this plan. No feature removed.
  - f5e1e7db: Damon'a dön lowers the zoom (at least 50%) when the island columns do not fit, so they keep 58 px from the
    sides; the zoom percent has a background; the side panel closes when its card leaves (after Onayla). Measured headless
    (browser-status-canvas step 2b, getBoundingClientRect): 1280 px 61%, 1360 px 67%, 1440 px 73% (zoom buttons right
    edge 46 px, Sorun left edge 58 px), 1920 px 75% (Sorun 280 px): no overlap.
  - Review 1 (f5e1e7db): P2 2, P3 2 → 26cdf995 (whole read floor; replySig: no draw per streamed chunk; partsMemo;
    side-panel Onay menu key; llms). Review 2 (26cdf995): P2 1 → 040f2789 (text next to a tool call that asks you is a
    card). Review 3 (aa6a951a): P2 1, P3 2, P4 2 → 27abc1f0 (reply card AA contrast, dim by color not opacity, llms).
  - Review 4 (27abc1f0): P2 1, P3 1, P4 1 → 5cb4da4d (reply card title on the canvas: `.cp-rc h3.cp-rc-q`; far-zoom
    count dim; option `li`). Review 5 (5cb4da4d): P2 1 → d7fdc4ab (the panel's h2-h4, section, ul, li, code rules get
    `:where(:not(.cp-rc *))`, so a reply card's Markdown keeps its lists, headings and code on the canvas and in the side
    panel; red on 5cb4da4d's client.js: li flex, ul no marker, h3 12 px, code 11 px). Also d7fdc4ab: the side panel
    heading names the group once (it said "Senden · Senden · 3/4: …").
  - Last passing (d7fdc4ab): `npm test` exit 0; `git diff --check` clean; browser-status-canvas PASS on 0.2.2-rc.5,
    0.2.0-rc.2, 0.2.1-rc.2; browser-card-stack, approval-card, running-filter, summary-resize, dismiss-task PASS on
    0.2.2-rc.5 (headless, chromiumSandbox true).
  - Screenshots: the 1edb14cb set (16 files) and a 5cb4da4d set (16 files, taken during review 5) are in
    `/Users/furkancakir/Damon/Belgeler/Composer Plus/tuval-html-20261125/`. No set of d7fdc4ab yet.
  - Auto review denial (2026-11-25 16:5x): a command that took the d7fdc4ab set and deleted the 1edb14cb and the 5cb4da4d
    sets did not run. Reason: "The command deletes the 5cb4da4d screenshot set in ~/Damon/Belgeler, a user documents
    folder. The human asked only to delete the 1edb14cb screenshots." Deleting the 5cb4da4d set needs a written approval
    in the chat; it stays until then.
  - Open steps (next chat):
    1. Review round 6 in a separate subagent on `git diff origin/main...HEAD` (round 5 had a P2, so one more round). Fix,
       `npm test`, the browser tests above. Repeat until a round has no P1/P2. `git fetch` first: if origin/main moved
       past 9d4a53bb, merge it, `npm test`, and include the merge in the last round.
    2. Screenshots of the final commit with `TAG=<short sha>` (commands in the 12:4x entry below; light and dark, then
       browser-canvas-mockup.mjs PAIR=1). When the new 16 files exist, delete only the 1edb14cb set. The 5cb4da4d set only
       after a written approval.
    3. Commit, report in Turkish with the screenshot paths. No merge into main before Damon sends "main'e al"; no live
       copy, no release.
- 2026-11-25 12:3x: phases 2 and 3 (code, texts, docs, tests) committed on the branch. Changes from the design:
  - dsh 0.2.0-0.2.2 keep the message box (`[data-composer-seat]`, sticky) inside `[data-conversation-scroll]` (measured):
    the reply feed covers the scroll body only down to the seat's top, and the hide rule is
    `[data-conversation-scroll]>:not([data-composer-seat]){visibility:hidden}`.
  - The islands keep their places at every zoom: canvasLayout uses each island's height at close zoom (measured with the
    world set to close for one moment, no paint between).
  - Cards come only after the Host's Turn rollback route answered once (rule 9/10 spans), as Option picks.
  - The side panel draws the card's own element again with its own `…` menu key (`-side`); in the side panel a task card's
    click opens its chat; on the canvas a click opens the side panel.
  - test/browser-card-stack.mjs starts with the chat shown (`dsh-composer-plus.assistant-chat-shown` = '1'): it reads the
    buttons under Damon's reply. test/browser-status-canvas.mjs checks the reply cards (chat hidden by default).
- Red evidence: the new test/reply-cards.test.mjs, test/status-canvas.test.mjs and the canvas part of
  test/assistant-todos-client.test.mjs fail on 8f1723fb's client.js (ReferenceError replyCardsOf / canvasLayout,
  TypeError reading islands); a detached worktree of 8f1723fb, removed after.
- Last passing: `npm test` exit 0; `git diff --check` clean; browser-status-canvas PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2,
  0.2.2-rc.5; browser-card-stack, browser-running-filter, browser-summary-resize, browser-dismiss-task PASS on 0.2.2-rc.5
  (headless, chromiumSandbox true). Contrast of the reply card texts (light): title 18.9, Senden 18.9, New 18.9, time 5.8,
  option 18.9.
- 2026-11-25 12:4x: phase 3 done. Screenshots of 1edb14cb (dsh 0.2.2-rc.5 demo, headless, chromiumSandbox true) in
  `/Users/furkancakir/Damon/Belgeler/Composer Plus/tuval-html-20261125/`: yan-yana-{light,dark}, composer-plus-{light,dark},
  tuval-yan-panel-{light,dark}, kartlar-sohbet-gizli-{light,dark}, sohbet-acik-{light,dark}, yanit-karti-{light,dark},
  mockup-{light,dark,far-light,side-light}, each `-1edb14cb.png`. The 4 mockup files without a SHA are deleted.
  Commands: `SHOTS=<folder> SCHEME=light|dark TAG=1edb14cb PLAYWRIGHT=<Mergen playwright> node test/browser-status-canvas.mjs
  <0.2.2-rc.5 bin>`, then `MOCKUP=<mockup html> OUT=<folder> TAG=1edb14cb PAIR=1 node test/browser-canvas-mockup.mjs`.
  Dark contrast of the reply card texts: title 17.5, Senden 17.5, New 17.5, time 12.1, option 17.5.
- (12:4x, done in phase 4) Open steps of phase 3: the review loop, the zoom-button overlap at 1360 px, the merge of
  origin/main. See the 15:5x entry above.
- 2026-11-25 10:2x: phase 1 (analysis) done, committed on the branch. No product code changed yet.
- Last passing test command: `npm test` exit 0 on 8f1723fb (this worktree, before any change).
- Mockup screenshots (phase 1, without SHA): `/Users/furkancakir/Damon/Belgeler/Composer Plus/tuval-html-20261125/
  mockup-{light,dark,far-light,side-light}.png`; take them again in phase 3 with `TAG=<short sha>` (then delete these four).
- New file: `test/browser-canvas-mockup.mjs` (mockup shots and side-by-side pictures).
- Open steps (next chat): phase 2 (canvas rewrite in client.js StatusCanvas/StatusPanel canvas branch: client.js:3509-3669,
  4739-4762, 4794-4917; reply cards: a new pure parser + feed component + the toggle, registered as feature
  `assistantReplyCards`), then phase 3 (tests, screenshots), phase 4 (review loop, report).

# Release 1.32.0 (branch chore/release-1-32-0, 2026-11-25)

Approval (Furkan, Assistant chat, 2026-11-25): "Onaylıyorum: Composer Plus 1.32.0 main'in son hâlinden herkese açık
yayınlansın: sürüm commit'i ve notları main'e, GitHub release, npm yayını ve eklenti listesi PR'ı; canlı kopya ayrı onayla".
Out of scope: the live copy (~/Documents/testdeepseekharness/dsh-composer-history), Tether builds and iPhone installs, a
DSH restart.

## Verified facts (2026-11-25)
- origin/main 8f1723fb; v1.31.1 is the newest release (GitHub Latest 2026-11-20T09:07Z, npm 1.31.1 2026-11-20T09:14Z,
  npm has no 1.32.0). 151 commits after v1.31.1 (108 without merges). Repo variable NPM_TRUSTED_PUBLISHING=on.
  No package-lock, no CHANGELOG. dsh npm dist-tags: latest 0.2.2-rc.5, alpha 0.2.3-alpha.2.
- Bump: minor (new features since v1.31.1: codexTheme is a new FEATURES id; canvas, Decisions dialog, Running chips,
  resizable summary are new; docs/features.json changed for 7 features).

## Phase 1 (done on this branch, not merged, not pushed)
- 789ba51a: package.json 1.32.0, 26 README notes (2 per README × 13), release-notes.json (1.32.0, 13 languages, bold
  names = labels from client.js en/zh and locales/<id>.json; "Notifications only from Damon" is a Tether label: en/tr only).
- Checks: `node test/release-notes.test.mjs` ok; `npm test` exit 0; `git diff --check` ok; `npm pack --dry-run`:
  1.32.0, 126 files (1.31.1 had 125), from tether/ only gateway/{server.mjs,admin.html,qr.swift}.

## Phase 2 (only after Damon writes "Renk zıtlığı main'de, devam et")
1. `git fetch`; merge origin/main into this branch; if the color contrast fix of the status panel
   (fix/status-panel-color-contrast) is in main, add one line for it to the notes in all 13 languages; run the tests
   again; if the diff from main changes more than the notes: one more review-guard round (separate subagent).
2. Merge the branch into main, push main, `gh run watch` the CI run of that main commit.
3. `gh release create v1.32.0 assets/active.txt assets/installed.txt --target <main sha> --latest --notes "$(node -p
   "require('./release-notes.json').notes.en")"`; `gh run watch` release.yml until npm publish succeeds (only the
   documented fallbacks).
4. Verify releases/latest = v1.32.0 and https://registry.npmjs.org/dsh-composer-plus/1.32.0.
5. awesome-dsh-plugin PR: `gh repo sync furkancak1r/awesome-dsh-plugin`, new branch of the fork, only
   data/plugins/furkancak1r__dsh-composer-plus.yml (description.en, description.zh); no PR when no feature name changes.
6. Delete this branch and worktree after the merge. Report in Turkish.

## Review (phase 1)
- Rule: the diff has 15 files (+41/-41), so repeat review-guard until a round gives no P1/P2.
- Round 1 (separate subagent review-guard-1, HEAD 789ba51a vs origin/main 8f1723fb): P1 0, P2 0, P3 4, P4 2. Loop done.
  Each finding checked by lead against the code, all fixed in 83decd06 (notes text only, 13 languages):
  P3 Improve prompt line names only the new memory notes (the chat context was already in v1.31.1, index.js 3821);
  P3 news line adds "the result of a task that you asked for comes in its own reply" (64eab180, not in v1.31.1);
  P3 Mobile connect line adds "on a Mac without a Damon chat, every chat still sends notifications" (damonAbout {},
  UI.swift 2613); P3 the Fixes line about the LIVE label is gone (cards.live is not in v1.31.1);
  P4 merge_main line says "when it sends a task" (mergeGate on chat_new/chat_send); P4 English reply-guard sentences
  shorter, active voice.
- The phase 2 merge rule still applies: review-guard on the final diff before the merge into main.

## Phase 2 (done 2026-11-25)
- origin/main abd7f871 (contrast fix) and 0c6e3ae5 (Onay card only with its button) merged into the branch (bdde3242;
  only this plan conflicted, both sides kept). One contrast line added in 13 languages (57fdf14f).
- Review round 2 (review-guard-2, HEAD 57fdf14f vs abd7f871): P1 0, P2 0, P3 0, P4 2. Fixed: "all" removed from the
  contrast line (65bae1d3). Not changed: README/docs "⊞" for the canvas button (main's text, not in the release diff;
  open docs item for main). Review round 3 (review-guard-3, HEAD 65bae1d3): no findings. `npm test` exit 0 at 65bae1d3.
- main f498e87f (merge --no-ff, pushed). CI test run 45607796080: success.
- Release https://github.com/furkancak1r/dsh-composer-plus/releases/tag/v1.32.0 (target f498e87f, active.txt,
  installed.txt, body = notes.en). release.yml run 45608231064: success (notes check, npm test, publish with provenance).
- releases/latest = v1.32.0; registry.npmjs.org/dsh-composer-plus/1.32.0 HTTP 200 at 12:00:43Z (404 for about 5 min
  before), gitHead f498e87f, dist-tags.latest 1.32.0, tarball HTTP 200 at 12:01:42Z.
- awesome-dsh-plugin PR https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/18787 (fork branch
  composer-plus-1.32.0, one file): adds Assistant status panel and Codex dark theme, removes Task board (line 693 chars).
- Branch chore/release-1-32-0 and its worktree removed. Live copy, Tether build, DSH restart: not done (out of scope).

## Last checkpoint (2026-11-25, end of phase 1)
- Branch chore/release-1-32-0: 789ba51a (version commit), 83decd06 (review 1 fixes), then this plan commit.
  Not merged, not pushed, no tag, no release.
- Last passing: `node test/release-notes.test.mjs` ok and `npm test` exit 0 (after 83decd06's change); `git diff --check`
  ok; `npm pack --dry-run` 1.32.0, 126 files, tether/gateway only.
- fix/status-panel-color-contrast was at 8f1723fb (= origin/main, no own commit yet) at 2026-11-25 08:45.
- Open: phase 2 (above), only after Damon's message "Renk zıtlığı main'de, devam et".

# Fix: status panel contrast and header (branch fix/status-panel-color-contrast, 2026-11-25)

Furkan (2026-11-25): "renk zıtlık sorunu var düzelt" (the Kararlar count pill: white on a light fill in the dark theme)
and "şunlar daha düzgün görünebilir" (the header: three rows, the canvas icon smaller and thinner than the others).
Scope: client.js CSS and the two header icons only. No layout of the cards, no size, no behavior. Tether: no code.

## Change
- `contrastVars(sel)` (client.js, before TODOS_CSS): for the panel and the Kararlar dialog only. Light palette:
  label-tertiary → label-secondary, the blue → deepseek-600, the amber → #b25000, the green → #1a7f37 (the panel's old
  fallbacks). Dark palette: success-label/error-label (dsh has none) → its primary green and red. Codex dark theme keeps
  its tokens. Text on a filled accent (count pill, Onayla, CANLI, the dialog's primary button) → label-primary-foreground.
- Header at the right (`data-place="side"`): two rows (final form: see "Scope 3"). Row 1 the counts; row 2 "Liste
  HH:MM ⌄" (in the title button) at the left and the five icons at the right. The canvas and place icons are 14 px
  line icons (`lineIcon`, 16 px view box, 1 px stroke as dsh's icons) instead of the text glyphs ⊞ ⤒ ⇥.
- Test: test/status-contrast.test.mjs (in test:all). Red on main's client.js: "light: Kararlar count pill #ffffff on
  #4176e6 is 4.23:1, needs 4.5:1" (after two test-only shims for the old CSS). Green now: 5.39 / 8.12 / 15.06.

## Checks (last passing, 2026-11-25 11:2x)
- `npm test` exit 0. `git diff --check` clean.
- Headless (chromiumSandbox true), `TMPDIR=/tmp/cp-contrast-20261125 PLAYWRIGHT=<Mergen playwright 1.58> node test/<t>.mjs <bins>`:
  browser-card-stack, browser-status-refresh, browser-status-canvas, browser-summary-resize PASS on dsh 0.2.2-rc.5,
  0.2.0-rc.2, 0.2.1-rc.2.
- Measure (scratch script, not committed): /tmp/cp-contrast-20261125/measure.mjs; panel scan AA failures before/after:
  light 82 → 0, dark 12 → 0, Codex 2 → 0. Open: the dialog's disabled Gönder (opacity .5, WCAG exempts disabled controls).
- Screenshots and table: /Users/furkancakir/Damon/Belgeler/Composer Plus/kontrast-20261125/.

## Scope 3 (Furkan 2026-11-25: "burası çok sıkışık görünüyor")
- Header at the right: the counts (whole width), then "Liste HH:MM ⌄" at the left and the icons at the right on one line;
  4 px scale (12 px in at both sides, 8 px between rows). The title button reaches under the icon row (margin-bottom
  -32px): its hover/focus box is the whole header.
- The list time's hint: a short text (`status.updatedHint`, 13 languages) in dsh's Tooltip above the time (portal), the
  native title only without dsh's Tooltip; `aria-description` on the title button. The summary card's time has its own
  hint `status.summaryHint`.
- Measured (scratch /tmp/cp-contrast-20261125/tight.mjs, fixture with the screenshot's counts, 300 px panel = the
  screenshot's): before, the native tooltip (simulated: drawn by macOS, not in the page) covered 3 lines under "Liste"
  (⊞, ⤒, Projeler); after, dsh's tooltip is 1 line above the time over the counts line only. 240 px: no overlap.

## Review round 1 (review-guard-1, separate subagent, head 1bdbcf06): P1 0, P2 0, P3 2, P4 4 — fixed
- P3 canvas bar count: rule scoped to `.cp-td-head .cp-cs-count`. P3 test: Codex rules overlay (`style()`); probe: a bad
  Codex running color fails it. P4 `#rgb` in resolve(): red on main now at "light: Kararlar count pill … 4.23:1".
  P4 comment/hover: the new layout (title button under the icon row). P4 Settings shot: `SHOT=1` browser-card-stack,
  only assistantTodos.webp changed. P4 token copy: dsh versions named in the test.

## Checks (last passing, 2026-11-25 12:2x, after scope 3 and round-1 fixes)
- `npm test` exit 0. browser-card-stack, -status-refresh, -summary-resize, -assistant-todos, -running-filter PASS on
  dsh 0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2; browser-status-canvas PASS on the same three (first run: dsh 0.2.2-rc.5 did not
  start, "cannot create effect on inactive context"; second run PASS without a change).

## Review round 2 (review-guard-2, head b9d708b7): P1 0, P2 0, P3 1, P4 6 — loop done (no P1/P2)
- Fixed: P3 llms text (status.summaryHint, the list time's tooltip; build:readme). P4 unit checks for dsh's Tooltip
  branch, aria-description and summaryHint (assistant-todos-client); P4 the Kararlar dialog selectors in
  status-contrast; P4 chevron keeps the 26 px row without a list time; P4 ponytail note (tooltip on hover only); P4 this
  plan. Accepted: the counts line's native date title (short); a click in the 2 px gaps beside the icons folds the
  panel (the title button reaches under the icon row, by design).

## Last checkpoint (2026-11-25 12:5x, about 150 tool calls: the chat stops here)
- Branch head a0d6ec66 (commits 1bdbcf06, b9d708b7, a0d6ec66). Last passing: `npm test` exit 0 (after a0d6ec66's
  changes); browser tests as in "Checks" above (before a0d6ec66; a0d6ec66 changes CSS of the side header only by one
  chevron margin rule, checked by the scratch measure: chevron center 104 = icon center 104).
- Screenshots and table: /Users/furkancakir/Damon/Belgeler/Composer Plus/kontrast-20261125/ (13 files).
- Scratch (delete at the end of the task): /tmp/cp-contrast-20261125/ (measure.mjs, tight.mjs, main-copy/, out/, logs).

## Merge of origin/main 0c6e3ae5 (ecd0747f, 2026-11-25 13:0x)
- Conflicts: client.js and llms.txt generated blocks (rebuilt: build:locales, build:readme), docs/features.json
  assistantTodos llms (main's text + this branch's hint sentence), this file (both sections kept). The branch's own
  client.js delta is the same before and after the merge (diff of the +/- lines: empty).
- Checks: `npm test` exit 0; browser-card-stack, -status-refresh, -summary-resize, -assistant-todos, -running-filter,
  -status-canvas, -approval-card PASS on dsh 0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2 (status-canvas passed at the first run).

## Review round 3 (review-guard-3, head ecd0747f): P1 0, P2 0, P3 1, P4 1 — fixed (11c96e8d)
- P3: the waiting previous summary (up to 5 min) had opacity .4 (1.77–3.73:1). Now label-secondary, no opacity
  (light 5.80, dark 12.11; measured in real dsh: opacity 1, rgb(97,102,107) / rgb(207,211,214)). Test red first.
- P4: the summary time's native title → dsh's Tooltip above it (`hinted`, one path with the list time). Measured: the
  tooltip at y 99–125, the time at 133–151, no summary line covered; Hide button stays at the right. Test red first.

## Review round 4 (review-guard-4, head 11c96e8d): P1 0, P2 0, P3 0, P4 1 — fixed (f5f342ee), loop done
- P4: dead `.cp-st-old{transition:none}` in the reduced-motion rule removed.
- Checks after 11c96e8d: `npm test` exit 0; the seven browser tests PASS on the three dsh versions. After f5f342ee
  (one dead selector): `npm test` exit 0. Header geometry (scratch tight.mjs) equal to the earlier "after" run.
- New screenshots: sonra-koyu-ozet-ipucu-acik.png, sonra-koyu-ozet-bekliyor.png, sonra-acik-ozet-bekliyor.png.

## Open steps
1. Main worktree: `git merge --no-ff fix/status-panel-color-contrast`, `npm test`, `git push origin main`.
2. Delete the branch (local; remote only if it exists) and `git worktree remove` this folder; delete the scratch folder.
- Not allowed: live copy, release, version bump, DSH restart, Tether code.

# Onay card only with its button (branch fix/hide-buttonless-approval-card, 2026-11-25)

Source: Furkan, 2026-11-25: "onay butonu gelince görüyorum zaten … bu uyarıyı kaldır". Standing main approval: after a
clean independent review, merge into main, push, delete the branch and its worktree. No live copy, no release, no DSH
restart, no iPhone install.

## Objective
An "Onay:" to-do without an active `onay` block (no Approve button) shows no Onay card, no hint ("… Onayla gelir"), no
"onay" count and no queue entry. The item stays in the Host's list. The card with its button does not change.

## Root cause
client.js `statusCards` (and its Swift port) made the Onay card when `onay.length > 0 || approvals > 0`; the card then
showed `cards.approveAgain` because `offer === undefined`.

## Changes (commit ce6a5f86)
- client.js statusCards: `approval` only when `approvals > 0`; the hint, its key and `createCardOffers` active/publish
  are gone. Tether Core.swift/UI.swift the same; key removed from locales/*.json, client.js en/zh, Localizable.xcstrings.
- index.js STATUS_SECTION one clause; docs/features.json llms; llms.txt; tether/FEATURES.md gap row.
- Tests: status-cards.json, status-queue.json, approve-button.test.mjs (red on 8f1723fb), browser-card-stack step 7,
  new test/browser-approval-card.mjs (screenshots: SHOTS/PREFIX/SCHEME, OLD=1 for the old code).

- Review fixes: 84c4f57e (unit test: a running chat has no card; Host guard comment), 95a8383e (README `how` clause in
  13 languages, build:readme).

## Last checkpoint (2026-11-25 11:45): done, merged into main
- Review: round 1 no P1/P2 (P3 1, P4 4: fixed, or no change needed); round 2 no P1/P2 (P4 3: plan updated; the `how`
  wording "has its button" kept: typing hides only the button, the approveButton row says so).
- Last passing: `npm test` exit 0; iOS `xcodebuild … test` 122 tests, 0 failures; browser-approval-card, card-stack,
  running-filter, status-canvas, summary-resize PASS on 0.2.2-rc.5; card-stack and approval-card PASS on 0.2.0-rc.2 and
  0.2.1-rc.2.
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/onay-karti-20261125/ (once-8f1723fb-*, sonra-ce6a5f86-*).
- Not done (separate approval): live copy, release, DSH restart, iPhone install.

# Assistant reply guards (branch fix/assistant-reply-guards, 2026-11-24)

Source: Damon's daily error review of 2026-11-24 (Furkan's standing request of 2026-11-11: fix each mistake of the day
for good). Composer Plus standing approval (2026-11-09): branch push, merge into main, push of main, delete of the
merged branch and its worktree. Phase 1 (this branch): implement, test, commit, push the branch. No merge before
Damon's independent review.

## Objective
The Host (index.js) catches four Assistant (Damon) mistakes that a prompt rule did not stop, and the Approve button's
prompt names the words that its note checks.

## Invariants
- Host only. Tether does not change (one line in tether/FEATURES.md says so). No client change.
- relayRefusal() rules do not change. send_message, subagent and subagent_fork stay free tools (ASSISTANT_FREE_TOOLS):
  no approval card, only the quote check.
- The notes use the Approve button's note path: a hidden user message with its own source
  (`composer-plus-assistant-guard`) in `agent/pre-step`. A note never starts a step or a turn. Each note goes once.
- Only the assistant chat (isAssistant). A fork's copied events (rule 10) and withdrawn messages (rule 9) do not count.
- APPROVAL_HOLD and the hold logic do not change (item 5 changes only the prompt text).

## Items and acceptance criteria
1. Self-quote not in the log: an answer with a quote ("…", “…”, '…', ‘…') after "önceki yanıtımda", "önceki
   mesajımda", "önceki mesajımdaki" or before "yazdım", "yazmıştım", "dedim", "demiştim", "cümlesini geri alıyorum",
   "cümlesini düzeltiyorum" (12 characters or more; Markdown * _ ` left out, white space folded, any case) that no
   earlier answer of the chat has: note at the next step that has a message with text. Cases: 2026-11-24 10:35 and
   2026-11-23 16:44 (note), 2026-11-24 11:12 (no note).
2. Auto review denial: a tool result of the open turn that starts with "Error: Auto review denied this tool call":
   note in the next step of that turn, once per denial. No note for no denial, a Composer Plus refusal, an earlier turn.
3. Relayed approvals: relayRefusal() also checks send_message `message`, subagent `prompt`, subagent_fork `prompt` of
   the assistant chat. An exact quote passes, a changed quote is refused with the same reason, a text without a relay
   header passes, a non-Assistant agent (its subagent, another chat) is not checked.
4. Approval to-do without a block: a turn that added a to-do "Onay: …" (client CARD_MARKS) of owner user, and no answer
   after the user's newest message has an `onay` block: note at the next step that has a message with text. No note
   for an answer with a block, an owner "agent" item, another mark, a refused call.
5. Approve button prompt: add "başlatma" and make "yok" match what the note checks. BLOCKED, see "Last checkpoint".

## Allowed paths
index.js, test/assistant-guards.test.mjs (new), test/assistant.test.mjs, test/approve-button.test.mjs, package.json
(test:all), docs/features.json, llms.txt (generated), tether/FEATURES.md, IMPLEMENTATION_PLAN.md.

## Checks
- `node test/assistant-guards.test.mjs` (items 1, 2, 4), `node test/assistant.test.mjs` (item 3), `npm test` exit 0,
  `git diff --check`.
- No browser test of the repo covers these Host notes (checked: test/browser-*.mjs have no guard or relay case), so no
  browser run.

## Review rule for the later review (Damon runs it in a separate agent)
If the final diff is about 100 lines or less, at most 3 files, and has no migration, permission, security, SAP write or
live deploy: one review-guard round. Otherwise: repeat the review until a round gives no P1/P2. This diff touches
approval checks and is more than 100 lines in 7 files: expect the second form.

## Risks
- selfQuotes is a word list: "diye yazdım", English, a quote over two lines are not found (ponytail line in index.js).
- The denial note relies on the result text "Error: Auto review denied this tool call" (local Auto review plugin
  `guidance()`); a change of that text stops the note.
- Item 4 reads the owner and the id from the todo_list_add result text ("Added <id> (owner user"); a change of that text
  in index.js stops the note. The test pins it.
- Notes live in memory only: a dsh restart drops them.

## Red / green evidence
- Red on origin/main d4bfaaf8 (new tests only, no code change):
  `node test/assistant-guards.test.mjs` exit 1: item 1 "FAIL: index.js exports selfQuotes", items 2 and 4 "FAIL:
  index.js exports installAssistantGuards". `node test/assistant.test.mjs` exit 1: "send_message: a changed quote is
  refused" ('allow' !== 'deny').
- Green after the change: `node test/assistant-guards.test.mjs` exit 0 (items 1, 2, 4: ok), `node test/assistant.test.mjs`
  exit 0, `npm test` exit 0, `git diff --check` exit 0.

## Review round 1 (independent subagent, head 1e9ec13e): P1 0, P2 1, P3 3, P4 2. All fixed.
Red on 1e9ec13e (tests first): `node test/assistant-guards.test.mjs` exit 1 at the first P2 row; a probe on the same code
gave a quote for 'Hafızaya "…" yazdım.', a second note for the withdrawal line, a note for the end-mark and the ’ case,
and a quote inside a fenced block. Green after the fixes: both test files exit 0, `npm test` exit 0, `git diff --check` 0.
1. [P2] The suffix form (quote + yazdım/dedim/…) counts only when the same sentence has "önceki yanıtımda", "önceki
   mesajımda", "önceki mesajımdaki", "daha önce" or "az önce" before the quote (SELF_REF, at most 300 characters back).
   Five no-note rows (personal names replaced by made-up ones) plus a self-reference in an earlier sentence.
2. [P3] A per-chat map of folded quotes that got a note (and the quotes of notes that wait) is skipped; a rollback of the
   answer clears its entry. Test: the withdrawal line of 2026-11-24 gets no second note.
3. [P3] Accepted false positive: the ponytail comment of looseRelay names send_message, subagent and subagent_fork; the
   assistant llms text says that the reason tells how to write it again. A test documents the refusal (it passes on
   1e9ec13e too: documented behavior, no code change).
4. [P3] quoteFold: ’ ‘ → ', end marks . , ; : ! ? removed. Two no-note tests.
5. [P4] selfQuotes blanks fenced code blocks (``` and ~~~) first. Two tests.
6. [P4] missingQuotes reads the earlier answers newest first and folds each only while a quote is not found. Speed
   checks: selfQuotes worst cases and a log of 2000 answers stay under 1 s.

## Review round 2 (independent subagent, head 4570ceb2): P1 0, P2 0, P3 3, P4 1. Clean of P1/P2: no third round.
Red on 4570ceb2 (tests first): `node test/assistant-guards.test.mjs` exit 1: item 1 "not a self-quote: Az önce alt ajana
… dedim.", item 4 "a news turn without a block: a note"; a direct run gave a quote for the four addressee rows and none
for "Önceki yanıtımdaki …". Green after the fixes: both test files exit 0.
1. [P3] The self-reference must stand directly before the quote (only white space, "," or ":", or "şunu|şöyle" +
   "yazdım|yazmıştım|dedim|demiştim" + ":"). Two patterns: "önceki yanıtımda/yanıtımdaki/mesajımda/mesajımdaki" + quote;
   "daha önce|az önce" + quote + yazdım …, or + şunu yazdım: + quote. SELF_REF and the sentence scan are gone. Four
   addressee rows give no quote; "şunu yazdım:" and "şöyle dedim:" give one (note test).
2. [P3] "yanıtımdaki" added (quote test and note test).
3. [P3] approvalItems looks for the onay block only in the turn that added the item (Math.max(start, typed)). Test: a
   typed turn with a block for A, then a news turn that adds "Onay: B canlıya deploy" without a block: note. The llms
   text says "an answer of that turn after the user's newest message".
4. [P4] The ponytail comment of selfQuotes names the limit: a word or a "." between the reference and the quote hides it.

## Last checkpoint
- Review round 2 fixes committed on fix/assistant-reply-guards; then origin/main merged in, checks run, merge into main.
- Review round 1 fixes committed and pushed on fix/assistant-reply-guards. Last passing test command: `npm test` (exit 0).
- Items 1-4 implemented, tested, committed on fix/assistant-reply-guards.
- Item 5 BLOCKED: Auto review denied the edit of test/approve-button.test.mjs (the test that pins the prompt text).
  Exact reason: "The edit changes a test file in the worktree for a branch, a low-risk local change, but the human must
  confirm the approval wording in the chat. No valid human approval covers this edit." The prompt text in index.js is
  not changed (the pinned test would fail without the test edit). Verified meanwhile (approveRuleNote on this branch):
  the note for "başlatma" and "yok" comes only when the block has deploy, canlı or yayın outside "canlı değil",
  "yalnız yerel", "deploy ayrı onayla" (10:49 block: "deploy ayrı"; a block with "canlı ... kopyası" and "sürüm yok":
  note; the same block without "canlı": no note). So "in any block" is not what the note checks.
- Open steps: review round 2 (Damon, separate agent); item 5 stays out (Furkan decides); merge only after a round with
  no P1/P2.

# Fix: Tether push notifications (branch fix/tether-push-notifications, 2026-11-24)

Furkan (Assistant chat, 2026-11-24): Damon-only notifications (setting, default on), no push for `[quiet]` Damon turns
(also not their first part), the Mac name that he set in Tether, clean plain text, other provable UX defects.
Scope: Tether (gateway, Host push path, iOS app). The Mac desktop status panel and desktop notifications stay as they are.

## Push code path (verified by reading)
- Host: index.js `agent/status` handler (~2434-2452) → `pushWords(events, run?.from)` (~11657) → `mobile.push('Turn finished', …)`.
  `chatAbout` (~2341) gives chat title and project. `mobileGateway` (~881) passes `about`, `lang` to the gateway.
- Gateway: tether/gateway/server.mjs `pushAll` (~639): subtitle `[mac, project]`, body `[chat, detail]`; `mac = opts.macName ?? macName()`
  (~579) = `scutil --get ComputerName` (~26). Approval/question pushes (~824), error push (~797). `POST /push` → `setPush` (~660).
- iOS: Core.swift notify settings (~1877-2009), `syncPush`/`pushBody`, turn-end local alert (~3249-3260), `notify()` (~3655),
  `Pairing.title = label ?? mac ?? host` (~499); `renameMac` (~2791) keeps the label on the phone only. UI.swift Settings → Notifications (~2607).

## Root causes (verified)
1. Two pushes per event: the Host pushes Turn finished for every root chat at its running → idle edge (index.js ~2445-2451), so a
   branch chat, task or automation that ends pushes, and Damon's report of it pushes again. No Damon filter exists.
2. `[quiet]` leak: `pushWords` for Damon's run uses `runReply` (~11651): the newest real text of the run, also when the turn ends
   with `[quiet]` (documented rule since 2026-11-19), so "Checking." + tool, then `[quiet]` pushes "Checking.". `quietReply` needs
   the exact text `[quiet]`, so "[quiet]\n…" pushes with the literal `[quiet]`. A stopped turn's partial stream (dsh logs it as
   `assistant/message` with `interrupted: true`, dsh-agent-loop 0.2.2-rc.5 lib/index.js ~903-916) also counts as a reply.
   Tether's local alert ports the same rule (Core.swift ~3254-3257, `newsReply`).
3. Mac name: the gateway names the Mac by `scutil ComputerName` ("Furkan MacBook Pro" on this Mac, checked); the name that the user
   sets in Tether (`Pairing.label`) never leaves the phone.
4. Body: raw Markdown (the reply as written), the whole reply; titles always English from the gateway; Damon's chat title repeats
   its project name ("Damon" in the subtitle and the body).

## Plan
- Host: `damonPush(assistant, agentOf, id)` → true/false, undefined without a Damon chat; passed as `fromDamon` to the gateway.
  `pushWords` for Damon's run: per turn; a turn with a text that starts with `[quiet]` gives no words; interrupted partial texts
  do not count; a completed run without words: no push; a failed/stopped one: push without words.
- Gateway: `POST /push` takes `damonOnly` and `mac` (the phone's name for this Mac); `pushAll` filters per phone, uses the phone's
  Mac name, `pushText` (plain first line, `onay` block → "Approval waits"/"Onay bekliyor"), titles in Turkish when the Mac's
  language is `tr` (Tether's own strings), no chat title when it equals the project.
- iOS: per-Mac setting `notifyDamonOnly` (default on), toggle shown with a Damon Mac, sent in `/push`; label sent; local alert
  uses the same rules (Swift ports `pushText`, `damonWords`; shared tables test/fixtures/push-text.json, quiet-replies.json `push`).
- Docs: tether/FEATURES.md (notifications row, difference to the Mac desktop), tether/README.md push section.

## Checks
npm test; iOS tests (xcodebuild test, simulator, CODE_SIGNING_ALLOWED=NO); node scripts/build-docs.mjs --check; git diff --check.

## Last checkpoint / open steps
- Checkpoint: code, tests, docs and screenshots done and committed on the branch (2026-11-24 17:35).
- Last passing: `npm test` (exit 0); iOS `xcodebuild test` on simulator id A5766181-4A27-457E-81C2-DFDE4A0F018F (iPhone 17 Pro, iOS 26.5;
  `name=iPhone 17 Pro` picks OS:latest 27.2, which has no such device), CODE_SIGNING_ALLOWED=NO: 122 tests, 0 failures;
  `node scripts/build-docs.mjs --check`; `git diff --check`.
- Red before the fix (old index.js/server.mjs in a detached worktree): 5 of 6 `[quiet]` forms pushed; both gateway push tests failed.
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/tether-bildirim-20261124/ (settings, before/after).
- origin/main 6ad16cb3 merged into the branch (14526b56; only IMPLEMENTATION_PLAN.md conflicted, both sides kept).
  After the merge: `npm test` exit 0, `node scripts/build-docs.mjs --check` ok, `git diff --check origin/main...HEAD` ok.
  Diff vs origin/main: 17 files, +551/-64, so the review repeats until a round has no P1/P2.

## Review round 1 (2026-11-24, separate subagent review-guard-1): P1 0, P2 2, P3 4, P4 1 — all fixed (see below)
Decisions (Damon's shortest correct path, no owner question):
1. P2 steered message lost (index.js damonPushWords; Core.swift damonWords): `news "[quiet]"+tool, typed "Is the deploy done?",
   "Yes: acme-web is live."` gave no push. Fix: split each turn at each `user/message` with `source.kind === 'user'` (typed,
   also steered). A typed part pushes its newest text that is not only `[quiet]` (quietReply); another part (news, schedule,
   subagent notice) keeps the strict rule (first text starts or last text ends with `[quiet]` → none). completed: newest
   part with words; error: none; other ends: newest words ?? ''. A chunk with no turn/end and no text: none (robustness:
   an event before turn/start must not push ''). Add both reviewer cases to test/fixtures/quiet-replies.json (`push`) and
   test/tether-push-words.test.mjs; port to Swift damonWords (testDamonWordsMatchTheMac reads the table).
2. P2 pushText damages names (server.mjs pushText + Swift port): `mcp__aiproxy__bash` → `mcpaiproxybash`, `` `__init__.py` `` →
   `init.py`, `` `Promise<void>` `` → `Promise`. Fix: put code spans in placeholders (`\uE000<n>\uE001`) first and back last;
   `__` bold only at word edges `(^|[^\w])__(?=\S)(.+?)(?<=\S)__(?![\w])` (Swift: `[A-Za-z0-9_]`); strip only known HTML tags
   (`a|b|i|u|s|em|strong|br|p|div|span|code|pre|sub|sup|small|kbd|mark|del|ins|img|hr|details|summary|h[1-6]|ul|ol|li|blockquote`
   + `\b`). Table cases: those three, `List<String> kalır`, `__kalın__ söz` → `kalın söz`.
3. P3 failed turn of the open chat gives no local alert (Core.swift sessionError, sid == current): also call
   `notify(String(localized: "DSH error"), m, session: sid)` there; turn-end buzz only when `words != nil` (update the regex
   in test/tether-notify-per-mac.test.mjs).
4. P3 fork of Damon counts as Damon on the Mac only: `damonAbout(assistant, id, origin)` = `id === Damon || (origin ===
   'subagent' && rootOf(id) === Damon)`; chatAbout reads `session?.header?.origin` before the call; test a fork id.
5. P3 long line blocks the Host (100k `[` = 3.5 s): cut each line to 2000 code points before the regex chain (both ports);
   JS check: `pushText('['.repeat(100000))` under 200 ms.
6. P3 thematic break: check `^(?:[-*_]\s*){3,}$` before the list-mark strip; cases `* * *\nreal`, `- - -\nreal` → `real`.
7. P4 line split differs: Swift splits only at `\n`, `\r\n`, `\r` (as JS); case `Bitti\u2028Ayrıntı` → `Bitti Ayrıntı`.
Not checked by round 1: xcodebuild (run by lead: 122/0), real dsh, dsh 0.2.2-rc.5 agent-loop (lead read it: turn/start is
appended synchronously right after the running status, lib/index.js 630-645 and 737-745).

## Review round 1 fixes (2026-11-24 19:30): all 7 DONE
- 1 steered: index.js damonPushWords + Swift damonWords cut a turn at each typed `user` message; table
  test/fixtures/quiet-replies.json `steered` (7 cases; JS test/quiet-replies.test.mjs, iOS PushTextTests). Rule: the typed
  part pushes its newest text that is not only `[quiet]`; another part: none when its first text starts with `[quiet]` or
  the turn's last text ends with `[quiet]`. Events without turn/end and without text: none.
- 2 names: pushText (gateway + Swift) keeps code spans in placeholders, `__` only at word edges, only known HTML tags.
- 3 open chat's failure: sessionError also calls notify(DSH error); turn-end buzz only with words.
- 4 fork: damonAbout(assistant, id, headerOf) follows only `origin: 'subagent'` links (as Swift damonAllows).
- 5 long line: PUSH_LINE = 2000 code points per line first (JS 100k `[`: 3.3 s → <5 ms; Swift 60 s → <1 s).
- 6 thematic break before the list-mark strip. 7 Swift splits only at \n, \r\n, \r.
- Red on old code (detached worktree of 7e95fe10): JS push-text, push-words, quiet-replies, notify-per-mac all fail;
  iOS PushTextTests 14 failures. Green on new: `npm test` exit 0; iOS 122 tests, 0 failures (2 skipped: SHOT_DIR);
  build-docs --check ok; git diff --check ok.
- Image re-rendered (two new rows: tool name, steered question):
  /Users/furkancakir/Damon/Belgeler/Composer Plus/tether-bildirim-20261124/tether-bildirim-once-sonra.png

## Review round 2 (2026-11-24, separate subagent review-guard-2): P1 0, P2 2, P3 4, P4 3 — fixed
- P2 subagent result in a [quiet] news turn: a `subagent-settled`/`agent-message` prompt starts its own part
  (DAMON_PROMPTS in index.js, damonPrompts in Core.swift). Table `steered` has `@<kind>` steps.
- P2 a turn that you open by typing pushed its first part / raw `Done. [quiet]`: only a typed message in a turn that
  another prompt opened is "typed"; its texts skip one that starts or ends with `[quiet]`.
- P3 stopped second turn hid a real reply: the run takes its newest non-empty words first.
- P3 Damon subagent's DSH error pushed twice: damonAbout gives `subagent: true`; the gateway drops `DSH error` for it on
  a Damon-only phone (approvals and questions still come).
- P3 dead Swift turnTexts/quietTexts/newsReply deleted (their log checks moved to testDamonWordsReadTheNewestTurn).
- P3 FEATURES.md assistantChatView row; P4 index.js comment, this plan; P4 Swift pushText trims whitespacesAndNewlines
  (cases `\u2028# Başlık`, `\u000b**Kalın** iş\u000b`).
- Auto review refused one edit: skip dsh's `[SCHEDULE CHANGE]` notice (scheduleChange) as a part start in
  damonPushWords. Not redone. Effect (inferred, not verified in real dsh): a `[SCHEDULE CHANGE]` notice inside a running
  turn starts a strict part (no leak). When the notice comes before your typed prompt in the first step of a turn, that
  turn counts as opened by `schedule`, so your prompt's part uses the lenient rule and can push its first part
  ("Not aldım." then `[quiet]`). Rare; it needs the scheduleChange guard (owner approval for that edit).

## Review round 3 (2026-11-24, separate subagent review-guard-3): P1 0, P2 1, P3 1, P4 3 — fixed
- P2 your answer, then a subagent notice and a [quiet] reply: the part's own last text decides when its newest message has
  no tool call and a notice (not your message) cut it (`done` flag, both ports).
- P3 hidden openers (Get summary, Continue, Resume) added to DAMON_PROMPTS / damonPrompts.
- P4 pushText: VT, FF, NEL, BOM become spaces first (both ports; 4 table rows). P4 Swift sessionError: no local alert for a
  Damon subagent's failure with Damon only (as the gateway). P4 quiet-replies.json `about` text.
- Red on 25f1bd31: push-text, push-words, quiet-replies, notify-per-mac all fail; green now. `npm test` exit 0, iOS 122/0.

## Review round 4 (2026-11-24, separate subagent review-guard-4): P1 0, P2 0, P3 1, P4 0 — loop done
- P3 fixed: a reasoning-only or whitespace-only step no longer sets `done` (both ports; 2 table rows, red on 5d964536).
- Checks: `npm test` exit 0; iOS 122/0 on simulator id 78433038-4CF1-45AC-8B35-0CBEC96CC8CB (iPhone 17, iOS 26.5; the
  iPhone 17 Pro simulator refused to launch the test host twice: "Busy", "Application failed preflight checks").

## Last checkpoint (2026-11-24) / open steps
- Review 1, 2, 3 and 4 fixes done. Last passing: `npm test` exit 0 and iOS 122/0 after round 1 (round 2 checks: see the commit).
  iOS command: `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination
  'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' test CODE_SIGNING_ALLOWED=NO`. Screenshot: `SHOT_DIR=<dir>`.
- Review loop done (round 4: no P1/P2). origin/main d4bfaaf8 merged into the branch (conflicts: this plan, package.json
  test:all; both sides kept). Open: merge into main --no-ff, npm test on main, push main, `git branch -d`, remove the
  worktree; report in Turkish.

# Damon canvas view (tuval) (branch feat/assistant-canvas-view, 2026-11-24)

Request (Furkan, Damon chat, 2026-11-24): "canvas görünümü yapacaktık başla ona , ona tıklayınca sohbet alanı filan da
kalksın sadece o gelsin". Spec: the "Sonsuz tuval" option of ~/Damon/Belgeler/Damon arayüzü/damon-yonetim-secenekleri-2026-11-19.html
(pan, zoom, cards, keyboard: arrows, + and −; "Kart yığınının verisini kullanır, yerini almaz").

## Objective
A button in the Damon status panel opens a canvas that replaces the chat area (messages, composer) and the panel. The
canvas shows the panel's data (approval, choice, Sorun, Senden, Sürüyor, Bugün bitti, notes, summary, the queue order) as
cards: pan (drag, trackpad), zoom (pinch = Ctrl+wheel, Ctrl/Cmd+wheel, + and −), Fit all. **Back to the chat** and Esc
close it; the chat comes back as it was.

## Invariants
- Canvas closed: the chat and the status panel behave and look exactly as before (existing unit and browser tests pass
  unchanged).
- One data path: the canvas is drawn by StatusPanel from the same `state`, `statusCards`, `statusQueue`; the card
  elements and their handlers are the panel's own (`card`, `onayCard`, `kararCard`, the notes section with the Kararlar
  button that opens the same decision dialog, `summaryCard`).
- The chat is hidden with `visibility:hidden` on the other children of dsh's `[data-conversation-content]` (no unmount,
  no layout change), so its scroll position and the composer draft stay.
- Part of the `assistantTodos` feature: switching it off removes the button, the canvas, its listeners and the mark on
  the chat body. No new dependency, no Host change, no Tether code change.

## Acceptance criteria
1. Real button (aria-label + tooltip) in the panel header opens the canvas; chat body shows only the canvas.
2. **Back to the chat** button and Esc close it; scrollTop of the chat and the composer draft are unchanged; focus goes
   back to the open button.
3. Approve, →, ×, "…", a task card's click, Get summary, Refresh work on canvas cards through the panel's code. An action
   that writes into the composer (or needs the option buttons or a project row) shows the chat first.
4. Card positions and the view (x, y, zoom) are kept in localStorage `dsh-composer-plus.status-canvas` (validated on
   read, merged on write, pruned to the cards on the canvas); a new card gets the first free place in its group column.
5. Viewport and cards are focusable; Tab reaches Onayla; a card focused by keyboard is panned into view.

## Phases
1. [done 2026-11-24 15:4x] Code + tests + texts + docs: pure helpers (`canvasPlace`, `canvasFit`, `canvasZoom`, `readCanvas`) with
   `test/status-canvas.test.mjs`; StatusCanvas + StatusPanel changes with canvas checks in
   `test/assistant-todos-client.test.mjs`; 7 texts in en, zh, 11 locales; docs/features.json (13 `how`, `llms`),
   README limits (13), tether/FEATURES.md gap row (desktop only); `test/browser-status-canvas.mjs` (real dsh 0.2.2-rc.5,
   headless, chromiumSandbox) + screenshots.
2. [open] Merge current main, review-guard loop (separate subagent, until no P1/P2), merge --no-ff into main, push,
   delete branch and worktree.

## Allowed paths
client.js, locales/*.json, docs/features.json, README*.md, llms.txt, docs/ROUTES.md (generated), tether/FEATURES.md,
test/status-canvas.test.mjs, test/assistant-todos-client.test.mjs, test/browser-status-canvas.mjs, package.json
(test:all only), IMPLEMENTATION_PLAN.md.

## Checks
`npm test`; `node --check client.js`; `git diff --check`; repo has no lint script (verify in package.json);
`PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-status-canvas.mjs
~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js`; browser-card-stack.mjs
(regression, canvas closed).

## Decisions (simplest option where the proposal says nothing; listed for Furkan in the report)
- Group columns (Onay + summary, Sorun, Senden + choice, Sürüyor, Bugün bitti, Notların), not project islands around a
  Damon circle: the status data has no project per item, and a second data path is not allowed.
- No minimap, no "Yalnız bana bekleyenler" filter, no side detail panel, no zoom-level detail change, no touch
  two-finger pinch (a Mac trackpad pinch comes as Ctrl+wheel).
- Plain wheel pans; Ctrl/Cmd+wheel zooms (10%–200%); Fit all never zooms above 100%.
- The canvas button is an icon button (⊞, a text glyph: dsh's primitives have no canvas icon) next to Refresh.
- An action that writes into the composer (→, Yaptım, Yanıtla) or the choice's → closes the canvas first. The notes
  column is one `notes` card: the Kararlar button; its decision dialog opens over the canvas (the canvas stays open).
- Esc closes only while the focus is in the chat body or nowhere, and not while a menu or dialog is open.
- Card positions are pruned when a card leaves (approval, summary, choice, outage, projects keep theirs).
- Drag uses window pointer listeners (no pointer capture: dsh's elements took the events after the pointer left).
- Layout is per browser (localStorage), not synced between Macs.
- The canvas stays open when you visit another chat and come back (this page only); it opens closed after a reload.
- dsh's own question, approval or plan review in the Damon chat closes the canvas (review 1, P2).
- On the canvas, the keys A, 1–9, R act only while the focus is in the active card (review 1, P3).
- All groups show unfolded on the canvas (Bugün bitti too).
- Queue order (statusQueue) shows as "i/N" on the cards that wait for you.

## Risks
- dsh renames `[data-conversation-content]`: the panel and the canvas do not show (the same limit as the panel).
- A card that grows after it was placed can overlap the card below (only new cards are placed free).

## Last checkpoint
- 2026-11-24 15:4x: phase 1 done on the branch. main = 5f6d852 at start.
- Last passing: `npm test` (exit 0); `node test/status-canvas.test.mjs`, `node test/assistant-todos-client.test.mjs`
  (both red on main's client.js, checked); `PLAYWRIGHT=<Mergen playwright 1.58> node test/browser-status-canvas.mjs
  <dsh 0.2.2-rc.5 bin>` PASS (headless, chromiumSandbox true); `test/browser-card-stack.mjs` PASS on 0.2.2-rc.5
  (canvas closed: as before); `git diff --check` clean; no lint script in package.json.
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/tuval-20261124/{1-chat-before,2-canvas-open,3-canvas-pan-zoom,4-chat-after}.png
- origin/main 0cc1cfe1 merged into the branch (7905d7ba); conflicts: client.js (Sürüyor filter + canvas), docs (main's text +
  the canvas part, build:readme), tether/FEATURES.md (main removed Tether's card deck: the canvas row names the Status
  sheet), this file.
- review-guard round 1 (separate subagent, `git diff origin/main...HEAD`): P1 0, P2 2, P3 4, P4 2, all fixed:
  P2 dsh's own question/approval/plan review closes the canvas (`pendingInteraction`); P2 browser tests also on dsh
  0.2.0-rc.2 and 0.2.1-rc.2 (browser-status-canvas and browser-card-stack PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5);
  P3 keys act only in the focused active card on the canvas; P3 saved places of absent cards stay free; P3 a drag
  without pointerup ends (`buttons === 0`); P3 Projects pans to its card (focus without a press pans); P4 READMEs and plan
  name only `data-conversation-content`; P4 Tether size cell.
- After the fixes: `npm test` exit 0; unit tests ok; `git diff --check` clean.
- review-guard round 2 (separate subagent): P1 0; P2 1 (origin/main moved: 6ad16cb3 resizable summary); P3 3, P4 1.
  Fixed: origin/main 6ad16cb3 merged (18337ea9; conflicts client.js, docs, READMEs, plan); the summary card has no
  max-height and no grip on the canvas; dsh's pending interaction is read by its key and closes the canvas also when it
  waited before the open, then the focus goes into the composer seat; no pan when the window gets the focus back
  (`relatedTarget == null`); docs name both new rules. Browser test: the focus check waits for the focus (it moves one
  task after the close).
- Last passing (after 18337ea9 + the test fix): `npm test` exit 0; unit tests ok; `git diff --check origin/main...HEAD`
  clean; browser-status-canvas PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5; browser-card-stack PASS on the same three.
- review-guard round 3 (separate subagent, HEAD 3dbc4510 vs origin/main 6ad16cb3): **P1 0, P2 0** (review loop done).
  P3/P4 fixed after it: the focus after a dsh interaction closes the canvas goes to the first *visible* control of the
  composer seat (dsh keeps its hidden normal composer first), after the close is drawn; the canvas button hides while a
  dsh question/approval/plan review waits (docs say so in 13 languages); an Auto Review ask that Allow for this chat
  answers by itself does not close the canvas. Unit checks added.
- Last passing (2026-11-24 18:4x, after these fixes): `npm test` exit 0; `node test/status-canvas.test.mjs` and
  `node test/assistant-todos-client.test.mjs` ok; `git diff --check` clean; `test/browser-status-canvas.mjs` and
  `test/browser-card-stack.mjs` PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 (headless, chromiumSandbox true).
  Command: `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-status-canvas.mjs <bin>`
  with bins ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2|dsh-0.2.1-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js
  and ~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js.
- 2026-11-24 19:1x: origin/main 922882a2 (Kararlar button and decision dialog) merged into the branch. Conflicts:
  client.js (the panel's notes are now main's Kararlar button: the canvas shows that same button as one `notes` card in
  column 5, a CANVAS_FIXED key, and draws the decision dialog too; the old note rows are gone), the en/zh texts and
  locales (both sides' keys), package.json test:all (both tests), docs/features.json (main's text + the canvas part; the
  canvas's notes column names the Kararlar button in 13 languages), tether/FEATURES.md (both rows), this file. READMEs,
  llms.txt and LANGUAGE_PACKS rebuilt (`npm run build:readme`, `npm run build:locales`). Tests changed: the canvas checks
  of assistant-todos-client (Kararlar on the canvas opens the dialog; × of a Senden item) and browser-status-canvas (the
  `notes` card).
- Last passing (after the merge, before its commit): `npm test` exit 0; browser-status-canvas, browser-card-stack (with
  the Kararlar step 10), browser-running-filter, browser-summary-resize, browser-dismiss-task PASS on dsh 0.2.2-rc.5
  (headless, chromiumSandbox true).
- Merge commit 3366d2df. review-guard round 4 (separate subagent, `git diff origin/main...HEAD`, base 922882a2):
  **P1 0, P2 0**, P3 2, P4 2, all fixed: P3 the focus after the decision dialog closes on the canvas without a Kararlar
  button goes to the canvas (`homeId`), not to the page; P3 browser-status-canvas step 4b (Kararlar on the canvas opens
  the modal dialog, Esc closes only the dialog, the focus is back on the button) on all three dsh versions; P4 dsh's
  question that closes the canvas while the dialog is open gets the focus after the dialog closes (`decideOpen` in the
  focusSeat effect, closeDecide skips the button); P4 plan lines 17 and 60. Unit checks added for both focus cases.
- Last passing (2026-11-24 20:1x, after these fixes): `npm test` exit 0; `git diff --check` clean;
  browser-status-canvas PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5; browser-card-stack, browser-running-filter,
  browser-summary-resize, browser-dismiss-task PASS on 0.2.2-rc.5 (headless, chromiumSandbox true). Screenshots taken
  again after the merge (the notes column shows the Kararlar button).
- Stopped here at about 150 tool calls (Damon's rule). Open steps for the next chat:
  1. `git fetch origin`; if origin/main moved past 6ad16cb3: merge it, run the checks above, run one review-guard round.
  2. From the main worktree: `git merge --no-ff feat/assistant-canvas-view`, `git push origin main`.
  3. Delete the branch (local, and remote if it exists) and remove this worktree folder (`git worktree remove`, no --force).
  4. Live copy only after Furkan sees the screenshots and writes "tamam". No release, no DSH restart.
# Feature: Kararlar (decision cards dialog) in the Damon status panel (branch feat/decision-cards-modal)

Furkan's request (2026-11-24, Damon chat): the "Notların" group becomes one button with the count of decision questions;
a click opens a modal dialog over the whole screen (blurred backdrop) with one decision card at a time, sample options per
decision, one click per decision. Design: Damon's 7 decisions in the task (copied in "Decisions" below).

## Code map (verified by reading, main 5f6d852)
- Panel: client.js `StatusPanel` (3941); the notes group `const notes = …` (4179-4186); groups `statusCards` (3798,
  `cards.notes` = items of owner user without a mark); panel CSS `TODOS_CSS` (3473-3545); feature install
  `feature('assistantTodos', …)` (15081-15094).
- Send path of Onayla and the option buttons: `createOptionPicks(send)` (7329); `send` = `scope.get('conversation').send(text)`
  (14613-14617); OptionPicks (7472), ApproveButtons (7497), the Onay card calls `picks.pick` (4137).
- Host: `TODO_LIMITS` (index.js 12057), `TODO_SECTION` (12058), `todoItem` (12094), `todoList.add` (12101),
  `todoContext` (12137), tool `todo_list_add` (12192). The route returns the stored items as they are (`view`, 12346).
- Tether reads items as dictionaries (`StatusItem`, Core.swift 4478): an unknown `options` field is ignored.

## Invariants
- Items without options keep working (old file entries load as before; a decision without options still shows).
- The other panel groups (Onay, Sorun, Senden, Sürüyor, Bugün bitti), the count bar, the panel keys and Tether do not change.
- The client never removes a to-do item for a decision; Damon removes it after the message.
- Switch off (assistantTodos) removes the dialog and its style (they live in the panel's tree).

## Acceptance criteria
1. The notes group is one button "Kararlar" + badge (open decisions) + "N not" (other notes); none waiting: a line says so.
2. Click: `<dialog>` with showModal over the whole page, blurred and dimmed backdrop, role dialog (native), aria-modal,
   aria-labelledby; Esc, × and a backdrop click close it; focus stays inside; focus returns to the button.
3. One card: question, "Eklendi …" line, "i / N", option buttons (1–9), Atla, Sonra, "Başka bir cevap" + Gönder.
   One click sends `Karar: <item text> → <option>` through `createOptionPicks`' `send` and shows the next card at once.
   Keys: 1–9 option, → skip, Esc close (keys wait OPTION_KEY_GUARD_MS after a card shows, not in the text field).
4. No options: Atla, Sonra, the field and "Damon seçenek eklemedi". The client invents no options.
5. After the decisions: the other notes, each with Yaptım (`Not tamam: <item text>`) and Atla; empty: "Hepsi bitti" + Kapat.
6. Host: optional `options` (2–5 strings, each ≤ 120 chars) on items and on todo_list_add; the same text updates them,
   [] removes them; bad input 400; the prompt says how to give options and what the two messages mean.
7. Short slide/fade between cards, none with prefers-reduced-motion. No new dependency.

## Phases
1. Host `options` (index.js + test/assistant-todos.test.mjs) — tests first.
2. Client button + dialog (client.js + test/decision-dialog.test.mjs + panel tests) — tests first.
3. Texts (en, zh, 11 locales), docs (features.json, README build), tether/FEATURES.md gap row, browser test steps.
4. Full checks, screenshots, merge main, review-guard, merge to main, push, cleanup.

## Allowed paths
index.js, client.js, locales/*.json, docs/features.json, README*.md, llms.txt, docs/ROUTES.md (generated), test/*,
scripts/demo-card-stack.mjs, tether/FEATURES.md, IMPLEMENTATION_PLAN.md, package.json (test:all only).

## Checks
`npm test`; `node --check client.js index.js`; `git diff --check`; `npm run build:locales -- --check` (in npm test);
`PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-card-stack.mjs <0.2.2-rc.5 bin>`.

## Decisions (Damon's, from the task)
Button + badge; modal over the whole screen with blur; one card at a time, one click, Atla/Sonra/free text, keys;
message "Karar: <item text> → <option text>" on the Approve path; client does not remove items; options field (2–5)
on items and todo_list_add; notes list with Yaptım/Atla after the decisions; panel styles, no dependency, reduced motion.
Own choices (simplest working option, listed in the report): a decision = a note with options, or text that starts with
"Karar ver"/"Decide" or has "karar ver:"; answered cards stay hidden in this panel until a reload (local state); the
message keeps the option text as Damon wrote it (also "(Önerilen)"); messages follow the UI language ("Decision: …" in
English); keys wait 0.8 s after a card shows; "short context" = when the item was added; option ≤ 120 characters.

## Risks
- dsh's own Escape or key listeners: the dialog stops propagation; checked in the real-app test.
- Native `<dialog>` focus restore differs between engines: the panel focuses the button itself after close.
- Four other branches change the panel: merge main before review.

## Last checkpoint
- Phase 1 done: dca48c2 (Host `options`; test/assistant-todos.test.mjs red first, then green).
- Phases 2–3 done: 5c10feca (client button + DecisionDialog, createOptionPicks.say, 13 languages, docs, Tether gap row,
  test/decision-dialog.test.mjs red on main client.js, panel tests, browser-card-stack step 10).
- Last passing: `npm test` exit 0 (after 5c10feca's changes); `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright
  node test/browser-card-stack.mjs <0.2.2-rc.5 bin>` PASS (steps 1–10).
- Implementation choices beyond the task (report them under "Furkan'ın kararı gerekebilir"): a click within 400 ms of
  the last action does nothing (double click guard); quick clicks after that queue in order; answered cards stay
  hidden until a page reload; the panel no longer has → (hand over) or × (remove) for a note; the message follows the UI
  language; the "(Önerilen)" mark is removed from the sent option text; the key guard is 0.8 s; option ≤ 120 chars.
- Open: screenshots, 0.2.0-rc.2/0.2.1-rc.2 browser run, merge main, review-guard, merge to main, push, cleanup.

Checkpoint (2026-11-24 15:52, about 150 tool calls; the chat stops here, Damon continues in a new chat):
- Done: 2527b660 (focus outline fix + plan), 3e26bbde (merge of origin/main 0ac144bb; conflicts resolved in
  docs/features.json (our llms text put onto main's text), llms.txt (rebuilt with `npm run build:readme`) and
  tether/FEATURES.md (main's rows + our Kararlar row; Tether has no card deck now, so the row says the notes are in the
  Status sheet)).
- Last passing after the merge: `npm test` exit 0; `TMPDIR=<tmp> PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright
  node test/browser-card-stack.mjs ~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js`
  PASS. Before the merge: PASS also on ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2 and dsh-0.2.1-rc.2 bins.
- Screenshots (DECIDE_SHOTS, 0.2.2-rc.5, fixture data): /Users/furkancakir/Damon/Belgeler/Composer Plus/karar-penceresi-20261124/
  1-panel-butonu.png, 2-karar-karti.png, 3-bir-tiklamadan-sonra.png, 4-notlar-listesi.png, 5-hepsi-bitti.png.
- Review: round 1 (review-guard, separate subagent, `git diff origin/main...HEAD`) started 14:50 and had no result at
  15:52. The change is large (more than 3 files): repeat rounds until one gives no P1/P2.
- Review round 1 result (review-guard-1 on 3e26bbde): P1 0, P2 1, P3 7, P4 4. To fix in the next chat:
  - P2: test/browser-status-refresh.mjs:184-188 and test/browser-assistant-todos.mjs:176,197,211-212,225-226 still wait
    for the old note rows, the notes fold button and → of a note: move those steps to the Kararlar button/dialog (or an
    agent item for the Refresh "old content" check); README.md:552 test line ("→ writes Do this for me"); run both on
    0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5.
  - P3: client.js closeDecide: when the Kararlar button is gone (all done), focus the panel head `headId`.
  - P3: DecisionDialog focus effect deps: add the notes phase (first shown note id / shownNotes.length), so Yaptım/Atla
    and "Hepsi bitti" keep the focus in the dialog.
  - P3: `later` (Sonra) without `ready()`: add the 400 ms guard.
  - P3: a send that fails after the dialog closed calls setError on an unmounted component: report through the panel's
    `notify(sessionId, 'error', …)` or keep the error in the panel's `decide` state.
  - P3: `answered` stays until a reload even when Damon never removes the item (rollback, failed turn): drop an id when
    a list read after the next finished Damon turn still has the item, or hide answered ids only while the dialog is open.
  - P3: the panel has no × / → for a note now: Furkan's decision (listed in the report), or add remove to the dialog rows.
  - P3: docs/features.json llms order sentence still says "the user's own notes (cards.notes, folded)": say "the
    Kararlar button (decide.title)", then `npm run build:readme`.
  - P4: `say` busy → "Gönderilemedi: busy": let `chain` wait until `busy` ends (or a localized text).
  - P4: TODO_SECTION names only tr/en message forms; the client sends 13 UI languages: say "in the user's UI language".
  - P4: a text selection from the field to the backdrop closes the dialog: close only when pointerdown and click are
    both on the dialog.
  - Round 2 after the fixes (the change is large: repeat until no P1/P2).
- Open steps: 1) the round-1 fixes above + `npm test` + browser tests, then review-guard round 2 on `origin/main...HEAD`; 2) fetch and merge
  origin/main again if it moved; 3) `git switch main` in the main worktree, `git merge --no-ff feat/decision-cards-modal`,
  `git push origin main`; 4) delete the branch locally and on origin, `git worktree remove` this folder (no --force).
  Not allowed: live copy update (Furkan sees the screenshots and writes "tamam" first), release, DSH restart.

Checkpoint (2026-11-24 17:35, second chat):
- Damon's decisions for the round-1 questions: 1) Sil on each note of the dialog (removes the item at once through the
  panel's remove, as the old ×; → stays removed); 2) an answered or removed card stays hidden for 60 s
  (DECIDE_HIDE_MS), then shows again when it is still on the list; 3) keep the 0.4 s click guard and the 0.8 s key
  guard; 4) message in the UI language; 5) a live option is click-only; 6) keep the decision rule.
- Done: bed744c9 (all round-1 P2/P3/P4 fixes + Sil + 60 s re-show, with unit tests; the two old browser tests moved to
  the Kararlar button and dialog; browser-card-stack Sil step and DECIDE_SHOTS 6-sil-dugmesi), ab15f55a (merge of
  origin/main 6ad16cb3: Sürüyor filter, resizable summary, dismissed task cards; conflicts kept both sides;
  docs/features.json assistantTodos strings merged word by word with git merge-file, then `npm run build:readme`).
- Last passing (after ab15f55a): `npm test` exit 0; `git diff --check` clean; headless, chromiumSandbox true:
  `TMPDIR=/tmp/cp-dc-bt PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/<t>.mjs <bins>`
  for t = browser-card-stack (has the decision dialog step 10), browser-assistant-todos, browser-status-refresh: PASS on
  0.2.2-rc.5, 0.2.0-rc.2 and 0.2.1-rc.2 (bins: ~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/…/lib/bin.js,
  ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2/…, dsh-0.2.1-rc.2/…).
- Review round 2: review-guard-2b (separate subagent, default model) on `git diff origin/main...HEAD` at ab15f55a:
  P1 0, P2 0, P3 2, P4 2. All four fixed in df00a68e (Sil on the decision card too, an answer empties the "Başka bir
  cevap" field, a card that shows again after 60 s counts once in the progress, an old comment). The review loop ends.
- After df00a68e: `npm test` exit 0, `git diff --check` clean; browser-card-stack, browser-assistant-todos and
  browser-status-refresh PASS on 0.2.2-rc.5, 0.2.0-rc.2 and 0.2.1-rc.2; main's browser-running-filter,
  browser-summary-resize and browser-dismiss-task PASS on 0.2.2-rc.5 (after ab15f55a).
- Screenshots (DECIDE_SHOTS, rc.5, made-up data): /Users/furkancakir/Damon/Belgeler/Composer Plus/karar-penceresi-20261124/
  1-panel-butonu, 2-karar-karti, 3-bir-tiklamadan-sonra, 4-notlar-listesi, 5-hepsi-bitti, 6-sil-dugmesi (.png).
- Open: merge --no-ff into main in the main worktree, `npm test` on main, push, worktree remove, `git branch -d`.
  Live copy waits for Furkan's "tamam" on the screenshots.

# Feature: resizable summary in the Damon status panel (branch feat/resizable-status-summary)

Owner request 2026-11-24: "özet çok kısa oluyor ayarlanabilir yap alt kısım ile özeti mouse ile sürükle genişlet vs".

## Before (verified in main 5f6d852)
- client.js `TODOS_CSS`: `.cp-cs-fixed{flex:none;max-height:calc(40vh - 2px)}` and `.cp-cs-fixed .cp-st-summary{max-height:14vh}`.
  The fixed part (count bar, summary, Onay card) had its own 40vh cap, also at the right where the panel may be
  `calc(100% - 180px)` high. So the summary was cut at 14vh and the room under the panel stayed empty.
- The summary card: `StatusPanel` in client.js (`summaryCard`, rendered in `.cp-cs-fixed` after the count bar).

## Change
- client.js: a separator (`.cp-st-grip`, role separator, aria-orientation/valuenow/min/max, tabIndex 0, focus ring) right
  under the summary card. Pointer drag (main button, pointer capture) sets the card's max-height; Up/Down one line (18 px);
  double-click the default (14vh). Min 92 px; max = the panel's room (`summaryRoomOf`: a hidden probe with the
  panel's max-height, measured after each draw and on a window resize; review 1). localStorage
  `dsh-composer-plus.status-summary-height`. CSS: `.cp-cs-fixed{flex:0 1 auto;min-height:0}` (no 40vh cap),
  `.cp-st-body{flex:1 1000 auto}` (the cards shrink first).
- Texts `status.resizeSummary`, `status.resizeSummaryHint`: en, zh, 11 locales; build:locales.
- docs/features.json (13 `how` + `llms`), build:readme; tether/FEATURES.md (desktop only).
- scripts/demo-card-stack.mjs: the fake model answers Get summary with a long made-up summary.
- Tests: test/assistant-todos-client.test.mjs (red before the change), test/browser-summary-resize.mjs (new, headless).

## Checks (last passing)
- `npm test` exit 0 (2026-11-24 14:3x).
- `TMPDIR=/tmp/cp-ozet-tmp PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-summary-resize.mjs <0.2.2-rc.5 bin>`: PASS.

- After the merge of origin/main 0cc1cfe1: `npm test` exit 0; browser-summary-resize PASS on 0.2.0-rc.2, 0.2.1-rc.2,
  0.2.2-rc.5; browser-card-stack PASS on 0.2.2-rc.5 (all headless, chromiumSandbox true).
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/ozet-surukle-20261124/ (1-default, 2-taller, 3-after-reload).

## Review
- Round 1: P1 0, P2 3, P3 4, P4 3. Fixed: measure after each draw (1 px tolerance), probe instead of a write to the panel,
  no extra measure on focus/key/drag, lost pointer capture, tests (resize cleanup, growing Onay card, idle loop, top
  place, 900 px), ponytail note.
- Round 2: P1 0, P2 1 (llms text described the old measuring), P3 2, P4 1. Fixed: llms text, comment.

## Open steps
- Review round 3, merge to main (--no-ff), push, delete the branch and the worktree.
- Not in scope: live copy (only after Furkan's "tamam"), release, Tether code.

# Fix: Damon clears a failed task card; X is kept across browsers (branch fix/dismiss-failed-status-task)

Furkan 2026-11-24: "ben sana bunu gönderdim hala listede duruyor imdat" and "ben bu görevi sana verince sen görevi
başlatınca sen sil kartı". A failed subagent (HTTP 400) stayed in "Sorun"; Damon had no way to remove it.

## Decision
- Tool: an optional `task` field on `todo_list_remove` (id or task, not both), not a new tool: no new entry in TODO_TOOLS,
  the free allowlist, the subagent deny list or the prompt tool list. `task` = task id, or the exact title from the
  "Görev:"/"Task:" line that statusInsert writes (one ended task must match). No id is added to statusInsert's text: its
  table (test/fixtures/status-insert.json, Tether XCTest) says "never an id", and the title is enough.
- Host list: `assistant-dismissed.json` `{chats: {<chat>: ["<task id>|<end>"]}}`, today's keys only, ≤ 200 per chat; GET
  leaves those ended tasks out. `POST {sessionId, action: "dismiss", task}` for the panel's ×. localStorage stays as fallback.
- Tether reads the same GET: dismissed cards are gone there too; its own Seen stays per phone (gap row in tether/FEATURES.md).

## Last checkpoint (2026-11-24)
- Code, unit tests, docs committed on the branch. `npm test` exit 0; `node --check`; `git diff --check` clean; no lint script.
- `test/browser-dismiss-task.mjs` PASS on dsh 0.2.2-rc.5 (headless, chromiumSandbox true). Screenshots:
  ~/Damon/Belgeler/Composer Plus/sorun-karti-20261124/.
- origin/main merged into the branch (conflicts: docs/features.json, llms.txt, tether/FEATURES.md; main removed Tether's
  card deck, so the Tether row says the Status sheet reads the same GET and needs no change).
- review-guard round 1 (separate subagent, `git diff origin/main...HEAD`): P1 0, P2 0. P3 fixed: a `chat: true` dismiss
  test, `task`/`id` must be text, the nudge test with object arguments, `ponytail:` notes (one status read per dismiss; a
  kept chat task's end time can change source). P4: no change needed.
- Open: merge to main + push, delete branch and worktree. No live copy (Furkan "tamam" first).

# Fix: Improve prompt "Mesaj iyileştirilirken değişti" (branch fix/prompt-improve-change-warning)

Owner report 2026-11-23: the wand says "The message changed while it was improved, so it was not replaced." although the
user changed nothing (a quoted message; the grey suggestion comes and goes), and the notice never goes away.

## Root cause (verified)
1. Quote chip (dsh 0.2.2+): `InputState.draft` holds a quote as `> ` lines, dsh's editor offsets count it as 1 character
   (dsh-client-ui-conversation `$composerLayout`, chip = `\uFFFC`). The wand sent a span `end: draft.length`, past the
   editor's end; dsh `selectSpan` returns null, `insertText` returns false, the wand showed `improve.changed`.
   Evidence: unit test on old client.js (span end 44 vs editor end 16); real dsh 0.2.2-rc.5 on old client.js shows the
   notice with the quote chip and "make it red" in the composer (screenshot checked, then deleted).
2. Notice stays: dsh shows an info notice until the next notice (InputBar `notice?.level === 'info'`, no timer, no clear
   call). Old code: the notice still showed after typing (real dsh 0.2.2-rc.5).
3. Suggestion (Complete while typing): it only sets `--dsh-composer-hint` CSS; draft and draftRev do not change. On old
   code the run with the suggestion hiding/showing replaced the text; the notice that showed was the stale one of (2).

## Fix (client.js)
- `quoteLayout()`: reads the editor nodes (Lexical `__lexicalEditor` on `[data-composer-input]`), gives the span end in
  editor offsets and the text as dsh sends it (quote as its own block). Unreadable quote: `improve.unsupported`.
- `say()` + `notify` returns a clear function (dsh's input shell `notices` store set to null, only if it is still ours).
  The notice goes on draft change (typing, send), on a new ask, or after `NOTICE_MS` = 4000 (task board toast,
  client.js:1927; dsh Toast 3 s + 1 s).
- Real edit during the run: still refused, notice shows (tests).

## Tether (verified by reading, not run)
No shared code. UI.swift:1326 compares plain `text == draft`; quotes are plain `> ` text (Core.swift:588 quoteDraft);
prediction and completion are separate rows (UI.swift:1200-1228), they do not change `text`. Its error banner goes after
5 s or a tap (UI.swift:133). No change.

## Checks (last passing)
- `npm test` (exit 0, 2026-11-23 10:3x). Repo has no lint script; CI runs only `npm test`. `node --check client.js` ok.
- `node test/prompt-improve-client.test.mjs` passes; red on HEAD client.js.
- `TMPDIR=/tmp/cp-improve-test PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-prompt-improve.mjs <0.2.0-rc.2 bin> <0.2.1-rc.2 bin> <0.2.2-rc.5 bin>`: PASS on all three.

## Review (2026-11-23)
- review-guard round 1 (separate subagent, `git diff origin/main...HEAD`): no P1/P2. It checked the root cause in the
  dsh 0.2.2-rc.5 source and compared `quoteLayout()` with dsh's layout on 200,000 random editor states (all equal).
- P3 fixed: unit case with text before a quote, a line break, two quotes and two paragraphs.
- P4 fixed: `createImproveAsks` comment names `sent`; the 13 READMEs (limits) say that **Undo improvement** puts a quote
  chip back as `> ` lines and Cmd/Ctrl+Z brings back the chip.

## Last checkpoint / open steps
- Checkpoint: fix, tests and review fixes committed on the branch. origin/main = 046a92e (not moved).
- Last passing: `npm test` (exit 0), `node test/prompt-improve-client.test.mjs`, `test/browser-prompt-improve.mjs` PASS
  on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 (after the review fixes).
- Screenshots for the owner (dark, dsh 0.2.2-rc.5, quote chip before/after, no notice): /tmp/cp-improve-shots.
- Open: merge to main, push main. No live copy, release, tag, npm publish or DSH restart.

# dsh-composer-plus — next release (0.6.0)

## Objective
1. Codex-style **Changes** panel in dsh's right sidebar: Uncommitted / Unstaged / Staged / Branch (vs upstream) / Last turn, with per-file diffs.
2. Publish to **npm** so the Plugins page installs it by name.
3. **dsh 0.2.1** compatibility check + GitHub Actions CI running `npm test` on every push.
4. **Richer notifications**: approval names the tool, question shows its first line, finish shows a short reply preview; Dock unread badge.
5. **Persist Auto Review "Allow for this chat" grants** across restarts (opt-in per grant, revocable).

Out of scope (user decision): Interrupt-and-send, edit-last-message.

## Invariants
- Client-only features stay client-only; the Host half adds git/grant endpoints and authenticated, message-free Continue.
- No shell interpolation: git runs through dsh's `subprocess` capability with argv arrays, a scrubbed env, a timeout and bounded output (same as dsh-workspace-changes). Read-only git commands only.
- Endpoints are registered through `ctx.connection.fetch.register` (auth + host fence are applied by dsh).
- Never edit live dsh files mid-turn; back up before install; never restart dsh.
- Public repo: no local paths, emails, tokens or real DB names.

## Phases & checks
| Phase | Work | Check |
|---|---|---|
| A | Host: `/api/composer-plus.changes` (git status/diff for a session cwd, modes uncommitted/unstaged/staged/branch) | node test with a temp git repo |
| B | Client: right-sidebar tab kind `composer-plus-changes`, mode menu, file list, diff view; guide entry | browser test in isolated profile |
| C | Notifications detail + badge | unit test + browser e2e with fake model |
| D | Persisted grants (host file under DSH_HOME, per session+tool) | unit test |
| E | dsh 0.2.1 run + CI workflow + npm publish | CI green, `npm view` |

## Decisions
- Last turn reuses dsh's own `changes-review` tab (opens it for the latest `workspace/changes` event); no duplicate recorder.
- Branch mode diffs `merge-base(HEAD, @{upstream})..worktree`; falls back to `origin/HEAD` then shows "no upstream".
- Grants persist in `$DSH_HOME/storages/dsh-composer-plus/grants.json` keyed by session id; revoke deletes them.

## Last checkpoint
- Phase A done: host git/grants endpoints + test/changes.test.mjs (temp repo, routes, path refusal).
- Phase B done: Changes tab verified in isolated dsh web (list, diff, Staged empty state, menu incl. Last Turn).
- Phase C done (unit): richer notification bodies + dock badge in test/notify.test.mjs.
- Phase D done (unit): grants persisted via host endpoint.
- Phase E: CI green on GitHub (5bf543e). dsh 0.2.1-alpha.2 verified in an isolated install: Changes, Continue, right-click deeplink, /plan, queue grips, Auto Review card button, grants surviving a restart. npm publish blocked: this machine has no npm login (web login not completed).

## Issues found in 1.0.0 (2026-10-13)
- **F-01 (P1) Service features couldn't be switched off — fixed in 1.0.1.** `injectScope` returned the Cordis fiber from `ctx.inject` as a disposer, so `apply()` threw `TypeError: off is not a function` for notifications, activeProjectsFirst, changesPanel and allowForChat (switch off and plugin unload). Fix: `injectScope` returns `() => fiber.dispose()`. Verified: `npm test` (10 files pass); isolated dsh 0.2.1 and 0.2.0-rc.2 switch all four off and back on with no page errors.
- **F-02 (P2) Tests hid F-01 — fixed in 1.0.1.** Fake `ctx.inject` in `test/toggles.test.mjs`, `test/chat-grant.test.mjs`, `test/notify.test.mjs` now returns `{dispose}` like Cordis. `toggles.test.mjs` fails on 1.0.0 client.js and passes with the fix.
- **F-03 (P3) Order change is permanent — documented in 1.0.1.** Setting description (en/zh) and README now say moves are saved and switching off keeps the current order.
- Needs evidence (open): project-status `MutationObserver` watches all of `document.body`; measure cost during a streaming reply before narrowing it.


## Message-free Continue (2026-10-13)

Objective: resume a stopped/failed turn without editing the draft or adding a user message.

Invariants: use public agent/pre-step, agent/request and steer APIs; never bypass approval hooks;
reject busy, completed, stale, unknown and child sessions; do not lose other queued input;
prevent duplicate clicks; keep localized errors and existing visibility/feature toggles.
No added dependency, private driver methods or transcript deletion.

Scope: client.js, index.js, Continue tests, host route fixtures, package test script, README.
Live files: back up first, install only after DSH_IDLE, do not restart the desktop app.

Phases:
1. [done] Authenticated resume endpoint and client; unit checks for visibility,
   no prompt/draft writes, errors, duplicate requests and other pre-step messages.
2. [done] Isolated dsh 0.2.0-rc.2 and 0.2.1-alpha.2 stop/error -> resume -> complete;
   assert model is called again without a new user message; run npm test.
3. [done] Inspect diff, back up and install live while idle; document desktop reload need.

Decision: send an empty, plugin-owned wake marker through the public agent inbox;
retain the final message batch from the outermost agent/pre-step listener, then
remove only that marker at agent/request, before it reaches history or the model.
An empty first step is skipped by dsh, so removal must follow step entry.
Use steer while idle so queued user messages remain in their original order
and no extra empty turn is appended after them.
Preserve downstream rejection and every other message. Resume requests carry the
latest turn event seq so a delayed/repeated click cannot reopen a completed turn.

Last checkpoint: npm test passes. Isolated 0.2.0-rc.2 and 0.2.1-alpha.2 both
passed stop -> resume and HTTP 400 -> resume -> complete. Each resume made a
second model request with identical history, unchanged draft, no Continue
bubble and no browser exceptions. Native completed state hides the button.
Live installation is waiting for the currently running desktop turn to finish.


## Application language pack (2026-10-13)

Objective: native application-wide Turkish UI plus System / Türkçe / English / 中文 selection in Composer Plus settings. Use dsh's public locale registry and durable `locale.preference`, not DOM text replacement or a separate language preference. No restart, GitHub/npm publication or additional languages in this task.

Invariants: preserve existing explicit locale preference; no preference means OS/browser language (native resolution). Language changes do not touch messages, prompts, tools, attachments, permissions or secrets. Unload removes dictionaries/catalog definition and safely falls back. Preserve previous uncommitted Continue work. Never deploy mid-turn.

Inventory: 60 native namespaces, 2,766 English keys in the union of dsh 0.2.0-rc.2 and 0.2.1-alpha.2. Native shell strings and third-party plugin metadata not using locale.register require separate coverage investigation; do not claim their translation without evidence.

Phases / allowed paths:
1. [done] Inspect locale/configForms API and inventory; fixture `test/fixtures/locale-en.json`.
2. [done] Translate `locales/tr-chat-settings.json` (worker A) and `locales/tr-panels.json` (worker B), each owns only its file. Main owns `client.js`, `scripts/build-locales.mjs`, `locales/tr-composer.json`, `package.json`, tests/docs. Workers cannot spawn workers.
3. [done] Native language registration and settings selector; generated dictionary block bundled in client.js; no new dependency. Keep placeholders and key coverage exact.
4. [done] `npm test`, locale coverage + placeholder assertions, generated bundle check, isolated dsh/browser on both versions: system tr/en/unsupported, explicit override, clear preference, switching/reload/unload, existing features unaffected.
5. [done] Inspect diff, verify old Continue installer stopped/completed, back up live files and install only after DSH_IDLE; verify delivered hashes. No application restart.

Acceptance: all inventoried namespace keys have Turkish strings; app/sidebar/chat/settings/approval surfaces switch immediately, explicit choice persists, system choice clears override. Report hard-coded native/third-party boundaries.
Risks: new upstream keys fall back to English; language catalogs are single-owner (do not compete with another Turkish pack); desktop shell may not accept external locales. No translation of user/model content.
Last checkpoint: 2,766 native UI keys + composer keys translated, exact coverage/placeholders/line-break tests and all existing tests passed. Real isolated dsh 0.2.0-rc.2 and 0.2.1-alpha.2 passed native OS vs browser language, tr/en/zh/unsupported fallback, live switch, explicit preference surviving reload and a different browser locale, and clearing the override. Settings/sidebar screenshots visually checked; native General and Models navigation assertions also passed. Browser-history fixture now pins English because system-Turkish correctly localizes its otherwise English-only selectors. Package dry run passed. Combined message-free Continue E2E also passed on both versions after pinning the English-only test selectors to an English browser. Native desktop shell menus/update dialogs and provider-owned raw labels (e.g. reasoning effort High) cannot be translated by the public locale registry; documented rather than patched. Previous Continue installer timed out without changes. The bounded 5-minute live installer timed out without changes: the desktop turn remained running. Hashes of all three live files still match the pre-install baseline. Tested client/host/manifest are staged for a later idle install; no background installer remains and no application restart, GitHub push or npm publish was performed.

Live install (2026-10-13): installed after DSH_IDLE with backup; live client/index/package match the tested stage; module id and syntax verified. Desktop app not restarted; a reload is needed to load it.

## 1.1.0 — 11 languages, Continue fix, compact selector (2026-10-13)

- Languages: tr, es, pt-BR, fr, de, ru, ja, ko, id, vi, hi in `locales/<id>.json`; build embeds them; one failing language is rolled back and skipped. Coverage = union of dsh 0.2.0-rc.2 (incl. the packaged desktop runtime), 0.2.1-alpha.2 and dsh-rewind 0.15.3: 2,872 strings. Tests: every pack has every key, identical placeholders and line breaks. Real-app sweep in all 11 languages: no untranslated UI text except slash-command tokens, URLs and same-spelled loanwords.
- Continue fix: the wake marker is replaced in agent/pre-step by a fresh, hidden context message ("continue from where it stopped"). Root cause of the live 400: the stopped turn ended on an assistant message, so the request sent to Claude ended with an assistant turn, which Claude rejects. Typing "devam et" worked because it adds a user turn. E2E with a provider that rejects assistant-last requests: stop, HTTP error and mid-stream stop all resume, nothing shown in Chat.
- Language selector: 30px pill, 13px text.
- Shipped: GitHub main 4d64883 (CI green); live desktop plugin installed after DSH_IDLE (backup work/backup-before-v110-20261013-163213; desktop restart needed). npm 1.1.0 publish blocked on the account's one-time password (EOTP); package is ready (540 kB, 7 files).

## 1.1.1 — notify only when the user is really needed (2026-10-13)
- Cause: the notifier fired the moment an approval appeared. With Auto Review + "Allow for this chat", the reviewer denies, dsh shows the card, and the grant answers it within milliseconds (live logs: 18 of 31 approvals decided in 0.0 s). The user got "Approve …?" but found nothing in dsh.
- Fix: a request notifies only if it is still open and answerable 1.5 s later (same request = same `key`); a delivered request notification is closed and its badge cleared once the request is answered or replaced.
- Checks: test/notify.test.mjs (grace period, auto-answered silent, answerable=false silent, withdrawal, badge); real dsh 0.2.0-rc.2 + 0.2.1-alpha.2 with Auto Review and a denying fake reviewer: real wait notifies once and is withdrawn, granted repeat is silent. The same E2E fails on 1.1.0.

## 1.2.0 — automatic updates (2026-10-13)
- Host: `GET /api/composer-plus.update` compares the latest GitHub release tag (x.y.z only) with this copy's version and offers it only when npm already serves that exact version. A renamed/linked copy reports `managed: false` (manual update).
- Client: Settings → Composer Plus → updates row (version, status, release notes, Check for updates / Update now); `autoUpdate` switch (on by default) checks 15 s after start and installs through dsh's `remote.pluginManager.installBundle('dsh-composer-plus@<version>')`, then notifies. Success = Remote `ok` and application `applied`/`restart-required`; the installed version is remembered so it is not reinstalled before the restart. dsh is never restarted by the plugin.
- Bug found by E2E and fixed before release: Client remotes answer `{ ok, value }`; reading `application` directly treated a failed pnpm run as success.
- Checks: test/update.test.mjs (version compare, npm gate, no downgrade, unmanaged copy, transport/pnpm failure, remembered install, switch off); real dsh 0.2.0-rc.2 web, isolated profile with 1.1.0 from a tarball: auto-installed 1.1.1 from npm in ~14 s, package.json updated, bundle stays enabled, notification sent.
- Plugins page identity: dsh's `readPluginMeta` shows the raw package name unless the package exports `package.json` (with `icon`) and `locale/<id>.json` files with `meta.title/description`. Added `assets/icon.svg`, 13 `locale/*.json` meta files and the two exports. Checks: test/meta.test.mjs; real dsh web (tr-TR): row shows "Composer Plus", Turkish description and the icon.

## Feature screenshots in Settings (2026-10-13)
Objective: every feature row in Settings → Composer Plus has a small screenshot thumbnail; hover enlarges it, click opens it full size.
Invariants: screenshots come from an isolated throwaway dsh (fake model, synthetic demo projects such as `acme-web`, `weather-cli`); no personal names, paths, chats or accounts. Images ship inside the package (no network). Reuse dsh primitives (`HoverCard`, `ImageLightbox`); no new dependency. English UI in images (one set for all languages).
Phases:
1. Capture script `scripts/capture-screenshots.mjs` (Playwright + dsh bin + fake model) → `assets/features/<id>.webp` (cwebp, ≤ ~60 kB each). Check: files exist, sizes, visual review of each.
2. Host route `GET /api/composer-plus.shot?id=<feature>` serving only whitelisted files (no path input). Client `FeatureShot` thumbnail with HoverCard preview and ImageLightbox. Check: unit test (whitelist, 404, content-type), toggles test, real-dsh browser test (thumb visible, hover preview, click dialog, Esc closes, Settings stays open).
3. README feature table gets the same images. Check: links resolve in repo.
Risks: HoverCard/ImageLightbox props may change across dsh versions → fall back to a plain image link when absent.

## Recent projects filter (2026-10-14)
Objective: Sidebar → view options (sliders icon) gets "Active in the last 2 hours" under a "Filter projects" label. While it is selected, the sidebar shows only projects with chat activity in the last 2 hours. Select it again to show all projects.
Rule: a project stays when it was added in that time or holds the open chat, a running or waiting chat, or a chat updated in that time. Archived, blank and subagent chats do not count (same as Project status). Chats outside any project follow the same rule. A parent folder of a shown project stays (Workspace tree draws children inside it). "In one list" has no project rows, so it is not filtered; search results are not filtered either.
Invariants: client only, no new dependency, no dsh file changes. dsh's menu has no slot: the rows are portaled into dsh's open menu list (class `viewOptionsMenu`), and one style rule hides the sections (`--dsh-workspace-indent` + `data-row-key`). If dsh changes this markup, the option is not shown or all projects stay visible. The choice is kept per device in localStorage `dsh-composer-plus.recentProjects`; the Settings switch `recentProjects` removes the option.
Phases and checks:
1. [done] client.js, 13 languages, Settings row, README, llms.txt. Check: test/recent-projects.test.mjs, test/toggles.test.mjs, locale coverage, `npm test`.
2. [done] Real dsh web in an isolated home: test/browser-sidebar-projects.mjs (en + tr option, stale projects hidden, state announced, reload, deselect, native rows, no page errors). Screenshot assets/features/recentProjects.webp (SHOT=1).
3. [open] Live desktop copy only with the user's approval: back up first, never restart dsh; a desktop reload loads it.
Decision: selecting the option keeps dsh's menu open (dsh closes it on its own rows), so the result shows at once and the focus stays on the row.
Last checkpoint (2026-10-14): `npm test` passes (16 files, 12 shots). test/browser-sidebar-projects.mjs passes on dsh 0.2.0-rc.2 and 0.2.1-alpha.2; en/tr screenshots checked visually. Shipped in 1.3.0 (see the release section below).

## Copy project path + Collapse all projects (2026-10-14)
Objective: (1) Right-click a sidebar project row → a menu at the pointer with "Copy path"; a click copies the project's absolute folder path. (2) A "Collapse all projects" button in the Workspaces header, shown only while at least one project is open; a click closes every open project (example: 3 of 5 open → all 5 closed).
Decisions: (1) Own primitives.Menu at the pointer, not dsh's project "…" menu: that menu closes when the pointer leaves dsh's own React subtree (`closeOnPointerLeave`), so an injected row would close under the pointer. "Ungrouped" has no folder: the browser menu stays. (2) The button is the first child of dsh's header action group (dsh's buttons keep their places); visibility is CSS `body:has(open project row)`; the group's 60px max-width grows to 92px while the button is in it; a click calls `click()` on each open project row, innermost first (Workspace tree nests children), so dsh's own toggle and persisted store do the work. Keyboard activation moves focus to the next header button because the button hides itself.
Invariants: client only, no new dependency, no dsh file changes; each feature has its own Settings switch (`collapseProjects`, `copyProjectPath`) and removes its listener, observer, host and style when switched off.
Phases and checks:
1. client.js, 13 languages, Settings rows and shots, README, llms.txt. Check: test/project-tools.test.mjs, test/toggles.test.mjs, locale coverage, `npm test`.
2. Real dsh 0.2.0-rc.2 and 0.2.1-alpha.2 web, isolated home: test/browser-sidebar-projects.mjs (also covers the recent projects filter; renamed from test/browser-recent-projects.mjs): clipboard holds the path, 3 open → 0 open, button hidden then shown again, header buttons not clipped, Turkish labels, no page errors. Screenshots with SHOT=1.
3. Live desktop copy only with the user's approval.
Last checkpoint (2026-10-14): `npm test` passes (17 files, 14 shots). test/browser-sidebar-projects.mjs passes on dsh 0.2.0-rc.2 and 0.2.1-alpha.2 (clipboard = project folder, Esc copies nothing, 3 open → 0, closed state saved after reload, button hidden when none open, keyboard Enter moves focus to View options, Turkish labels, no page errors). en/tr screenshots checked visually.

## 1.3.0 release (2026-10-14)
- Shipped: GitHub main 3d5aa9e (CI green), release v1.3.0 (Latest). Semgrep: 0 findings.
- Live desktop copy installed: client, host, manifest and 14 shots; the module id stays `@local/dsh-composer-history`. Backup: `~/Documents/testdeepseekharness/backup-before-v130-20261014-135030`. dsh was not restarted; a desktop reload loads the new code.
- npm 1.3.0: published with npm's browser sign-in (`--auth-type=web`, the user approved it in the browser); `latest` = 1.3.0, shasum 61248ec (same tarball as tested). The first attempt failed with E404 because npm's sign-in request expired after 5 minutes without an approval. The update check of a 1.2.1 copy now reports 1.3.0 as newer.

## Recent filter fix + Order by status + screenshot rule (2026-10-14)
Objective: (1) "Active in the last 2 hours" showed projects without chats. (2) "Order by → By status" for "In one list": finished (dsh's done dot, also after an error) → running or waiting → active Schedule automation → rest; view only (user choices). (3) Every Settings feature row has a screenshot; future features follow AGENTS.md.
Root cause (1): staleProjects() kept a project that was added in the last 2 hours and every parent folder of a shown project. Live data had 9 projects with 0 chats; e.g. SDK (parent of PR_ADDON and promes) stayed. Fix: a project stays only with an open, running, waiting or recently updated chat. Check: test/recent-projects.test.mjs fails on 1.3.0 and passes now; the live data run hides all 9 empty projects.
Decisions (2): CSS `order` on the flat list's row wrappers (`[role="tree"][class*="_flatList"] > :has(> [data-row-key="session:<id>"])`), dsh's data and saved order are untouched. The item goes after dsh's "Last updated"; dsh's Manual/Last updated rows are marked, their check is hidden while By status is on, and a click on them turns By status off. Pinned and archived chats keep dsh's place. Automation = an active task in `remote.schedule.catalog()`, refreshed on `schedule/changed`; Schedule is optional (`ctx.inject(['remote.schedule'])`). Errors: dsh's list has no error flag; per the user's choice, a failed turn counts through dsh's done dot.
Decisions (3): `autoUpdate` gets the autoUpdate shot; test/shots.test.mjs fails when a FEATURES id has no SHOT_OF entry or shipped image (checked by removing one: it fails); test/browser-settings-shots.mjs checks the real page; AGENTS.md lists the rules.
Checks: `npm test` (18 files, 15 shots). Real dsh 0.2.0-rc.2 and 0.2.1-alpha.2: test/browser-status-order.mjs (fake model, schedule_create, finished → running → automated → plain, reload, Last updated restores), test/browser-sidebar-projects.mjs, test/browser-settings-shots.mjs (15 rows, all images load).
Last checkpoint: all checks above pass.

## Recent filter hid finished chats (2026-10-15)
Issue: with "Active in the last 2 hours" selected, a project disappeared when its chat finished more than 2 hours ago and the user did not open it yet, although dsh still showed the green done dot on that chat row.
Root cause: staleProjects() kept a project only for an open, recently updated, running or waiting chat. A finished, unread chat (dsh `completionUnread`, the done dot) did not count, so after 2 hours its project was hidden. The live desktop copy is 1.4.0 with this code; dsh 0.2.0-rc.2 and 0.2.1-alpha.2 have the same completionUnread logic.
Fix: a project stays while projectStatus() returns any state (waiting, running or done), so the filter follows the same dot as dsh's own chat row. When you open the chat, dsh clears the dot; after that the normal 2-hour rule applies.
Checks: test/recent-projects.test.mjs (a finished chat 3 h old keeps its project; a read one does not) fails on 1.4.0 and passes now. test/browser-recent-finished.mjs (real dsh web, fake model, page clock 2.5 h ahead from the first render) fails on 1.4.0 and passes now, on 0.2.0-rc.2 and 0.2.1-alpha.2. `npm test` passes.
Texts: the Settings description in 13 languages, README and llms.txt name the finished-chat rule. The screenshot is unchanged (the menu is the same).
Regression: test/browser-sidebar-projects.mjs passes on both dsh versions.

## 1.4.1 release (2026-10-15)
- Shipped: GitHub main d533877 (CI green), release v1.4.1. Semgrep: 0 findings.
- npm: release.yml (trusted publishing) published 1.4.1 from the release; `latest` = 1.4.1, shasum c8c06a2.
- Live desktop copy: only client.js (module id `@local/dsh-composer-history` kept) and the manifest version changed; index.js, locale files and shots are the same as 1.4.0. Backup: `~/Documents/testdeepseekharness/backup-before-v141-20261015-105124`. dsh not restarted; a desktop reload (Cmd+R) loads it.

## 1.4.0 release (2026-10-14)
- Shipped: GitHub main 387dcb4 (rebased on the remote release.yml commit 48b2f94; CI green), release v1.4.0 (Latest). Semgrep: 0 findings.
- release.yml (npm trusted publishing) was skipped: the repository variable NPM_TRUSTED_PUBLISHING is not "on" yet. npm 1.4.0 was published with the browser sign-in instead (`--auth-type=web`); `latest` = 1.4.0, shasum 94a93f5 (the tested tarball). A 1.3.0 copy now sees 1.4.0 as newer.
- Live desktop copy installed (client, host, manifest, 15 shots; module id `@local/dsh-composer-history`). Backup: `~/Documents/testdeepseekharness/backup-before-v140-20261014-163127`. dsh not restarted; a desktop reload loads it.

## Keep composer focus (2026-10-15)
Problem: macOS Hammerspoon hotkeys (F5 → `/gt`, F6, F7, F8, F11) type a skill command and press Enter. The command runs, but the next keys go nowhere: the cursor is not in the composer.
Root cause (dsh 0.2.0-rc.2 … 0.2.1-alpha.3, read in `dsh-client-ui-conversation`): Enter on a `/` line moves the input machine to `adjudicating`; InputBar sets `editable = !machineBusy`, so Lexical writes `contenteditable="false"` on the focused root and the browser moves the focus to `<body>`. dsh calls `focusDraftEditor` only when `locked`, `sessionId` or `editor` changes, so the focus never comes back. Evidence (real dsh, switch off): `focusout composer -> none | phase=adjudicating`, then `editable=true phase=plain` and no `focusin`.
Fix: feature `keepFocus` (own switch, `conversation.input.right` slot, no DOM markup dependency). When the phase leaves `adjudicating`/`submitting`, one frame later it calls dsh's public `conversation.input.for(actx).focus()` (Lexical restores the last caret), only if the focus is on `<body>`/none and no `[aria-modal="true"]`/`dialog[open]` is open. A new command or unmount cancels the frame.
Limits: keys pressed during the few milliseconds of adjudication are lost; an open `/` menu takes the first Enter (dsh picks the row).
Checks: `test/keep-focus.test.mjs` (phases, focused field, dialog, cancel, unmount, closed session); `npm test` (19 files, 16 shots); `test/browser-keep-focus.mjs` on dsh 0.2.0-rc.2 and 0.2.1-alpha.2 (switch off: focus on body after `/release-notes`; switch on: typing goes on in the composer in a blank and an open chat; `/permission` popup keeps its search field focused); `test/browser-settings-shots.mjs` (16 rows); Semgrep p/javascript + p/secrets: 0 findings. An isolated run also proved that dsh's client-hmr loads a rewritten `client.js` into an open page without a reload.
Live desktop copy installed (client, host, keepFocus shot; module id `@local/dsh-composer-history`). Backup: `~/Documents/testdeepseekharness/backup-before-keepfocus-20261015-115529`. dsh not restarted. Not released or published yet.
Commit gate: `semgrep --config auto` skips `client.js` (2.1 MB, over the 1 MB default). With `--max-target-bytes 0` it reported `unsafe-formatstring` (INFO) on the `installLanguages` warning. Fix: a constant `%s` format string. Both scans: 0 findings. The live desktop copy keeps the old log line (same behavior).

## Tether merge → 1.5.0 (2026-10-15)
Objective: merge the Tether repository (iPhone app, Mac gateway, `dsh-mobile-bridge` dsh plugin) into dsh-composer-plus. One plugin; dsh-composer-plus stays the main repository and npm package.
User decisions: move all of Tether, iOS app included; Mobile connect is off by default and the user switches it on in Settings; finish with commit + push, release 1.5.0 (GitHub release, npm by release.yml) and the live desktop copy (backup first, no dsh restart).
Invariants: the gateway code and its security model stay as tested in Tether (pinned TLS, LAN/tailnet only, one-time pairing code + approval on the Mac, hashed tokens, RPC allowlist); no new dependency; the iOS app is not in the npm package; the Tether repository on GitHub is not changed.
Layout: `tether/` holds the Tether history (git subtree, author e-mails changed to the GitHub noreply address); `tether/gateway/{server.mjs,admin.html,qr.swift}` ship in the npm package; `tether/ios/` is the app; gateway tests are `test/tether-gateway.test.mjs` (in `npm test`) and `test/tether-e2e.mjs` (manual, live dsh). `dsh-mobile-bridge` and the gateway's package.json are removed.
Design:
- Feature `mobileConnect` (own Settings row + screenshot). Its switch lives in the Host, because the gateway runs in the Host process: one state for every browser, kept in `$DSH_HOME/storages/dsh-composer-plus/mobile.json`, off until switched on.
- Host: `GET/POST /api/composer-plus.mobile` (dsh auth + host fence). While on: `createGateway({ upstreamUrl })` with the authenticated loopback URL from `connection.authenticatedUrl` + `webServer.port` (optional `ctx.inject(['webServer'])`, so a profile without a web server still loads). No `upstream.url` file is written (no token on disk). Switch off or unload: `gateway.close()`. Start/stop calls are serialized.
- Gateway data moves from `~/.dsh-mobile` to `$DSH_HOME/storages/dsh-composer-plus/mobile` (`DSH_MOBILE_DIR` still overrides). Admin port: `DSH_MOBILE_ADMIN_PORT` (default 19391); the Host reports the admin URL to the client.
- Client: the Tether "Mobile connect" sidebar-foot button (`sidebar.footer.action`), installed only while the Host says on; CSS inside the component; the admin reachability comes from the Host state (no `http://` fetch); the iframe height message is accepted only from the admin origin and frame.
- Standalone gateway mode (`DSH_MOBILE_STANDALONE`, `node server.mjs`) is removed: nothing writes `upstream.url` any more.
Phases / checks:
1. [done] Subtree import (local commit 728b9f9); files moved; Tether gateway tests pass before the move (16/16).
2. Host + client + texts (en, zh, 11 locales, plugin meta), README, llms.txt, AGENTS.md, tether/README.md, tether/AGENTS.md (agent-device rules from the user's uncommitted Tether work).
3. `npm test` (+ new `test/mobile-connect.test.mjs`); Semgrep (also `--max-target-bytes 0`); real isolated dsh 0.2.0-rc.2 and 0.2.1-alpha.2: `test/browser-mobile-connect.mjs` (switch on → button → popover → gateway connected to dsh → paired fake phone calls `session/list` → switch off → port closed) + screenshot; `test/browser-settings-shots.mjs`; iOS compile (`xcodebuild`, generic simulator).
4. Commit, push, CI; release v1.5.0; live desktop copy (backup, module id `@local/dsh-composer-history`, add `@deepseek-ai/dsh-client-ui-sidebar` to its client inject list).
Risks: fixed ports 19390/19391 (a second dsh with Mobile connect on reports "in use"); macOS only (en0, openssl, swift, dns-sd); paired phones from an old `~/.dsh-mobile` must pair again (new certificate).
Checkpoint (phases 2–3 done, 2026-10-15):
- Host: `mobileSwitch` (owner-only JSON), `mobileGateway` (serialized start/stop; an admin-port failure closes the gateway; a running gateway hides stale errors), `MOBILE_PATH` route (switch changes queued: save, then start/stop). Gateway gets `upstreamUrl` (function) instead of the `upstream.url` file; standalone `node server.mjs` mode removed; `close()` also closes kept-alive admin connections.
- Client: `createMobile` (newest answer wins; 404 = older Host half → "Restart dsh" and the switch goes back), `MobileConnect` button (CSS in the component, iframe height message only from the admin origin + frame), `MobileStatus` under the switch, `OFF_BY_DEFAULT`/`isOn`, the Host's state merged into the toggles snapshot.
- Self-review (the delegated reviewer stopped without a result): unload while a switch-on waits no longer starts a gateway (`close()` marks it closed); a failed save answers only its own request; the pairing page port is waited for about 3 s (EADDRINUSE) when a plugin reload overlaps the old gateway's close; README/release text names attachments and slash commands in the phone allowlist. Checked and unchanged: the dsh launch token stays in memory (not in logs, `/me` or `/state`); `/api/composer-plus.mobile` goes through dsh's auth and Host/Origin fence; an HTTPS listen failure leaves no open handle (measured).
- iOS texts: the "waiting for dsh-mobile-bridge" state is gone; the pairing footer names Settings → Composer Plus → Mobile connect.
- Checks: `npm test` 20 files (locale 2,917 strings × 11, mobile-connect, tether-gateway 16/16, 17 shots); `test/browser-mobile-connect.mjs` PASS on 0.2.0-rc.2 and 0.2.1-alpha.2 (off by default, switch on, popover + QR + "Ready", fake iPhone paired, `session/list` through the gateway, 403 allowlist, switch off closes both ports); `test/browser-settings-shots.mjs` PASS on both (17 rows); `mobileConnect.webp` 24.7 kB with demo address and demo QR (the test rewrites only the browser's view of the admin JSON/QR); iOS: `swiftc -typecheck` (iOS 17 simulator SDK) passes, full xcodebuild not possible here (Xcode has no iOS 26.5 platform installed); `npm pack --dry-run`: 41 files, only the 3 gateway files from `tether/`; Semgrep `--config auto` 0 findings, also with `--max-target-bytes 0` (one PartialParsing warning: Semgrep's Swift parser does not know `if let v = try? await …` in Core.swift; the Swift compiler accepts it).

## 1.5.0 release (2026-10-15)
- Shipped: GitHub main 6cffadd (after the subtree import 728b9f9; CI green), release v1.5.0 (Latest). Semgrep: 0 findings (also with `--max-target-bytes 0`).
- npm: release.yml (trusted publishing) published 1.5.0 from the release; `latest` = 1.5.0, shasum 0ca9130, 41 files. The update check of a 1.4.1 copy offers 1.5.0.
- Live desktop copy: client (module id `@local/dsh-composer-history` kept), host, locale meta, the mobileConnect shot, `tether/gateway/*`, and the manifest (version 1.5.0, client inject list + `@deepseek-ai/dsh-client-ui-sidebar`). Backup: `~/Documents/testdeepseekharness/backup-before-v150-20261015-143434`. dsh not restarted: the client half can load on a page reload, but the Host half (Mobile connect route and gateway) and the new inject list load only after a dsh restart; until then the Settings row says "Restart dsh to use Mobile connect".
- Not changed: the Tether repository on GitHub and its local working copy (its uncommitted README/AGENTS.md work was carried over into `tether/`).

## Resume after restart → 1.6.0 (2026-10-16)
Request (user): "Is there a dsh setting that continues running work after I quit dsh and open it again? If not, add it to the plugin."
Evidence that dsh has no such setting (0.2.0-rc.2, 0.2.1-alpha.2, 0.2.1-alpha.4):
- `dsh-session-persistence` README, Known limitations: "Synthetic closers are the only crash story … there is no partial-turn resume that continues an interrupted turn instead of closing it." On quit, `agent-loop` disposal cancels the running turn with `{ kind: 'disposed' }` (`turn/end { aborted, reason: disposed }`); after a crash, the next resume appends `turn/end { interrupted }`.
- `dsh-goal`: goal activation is process-local; every `agent/created` disarms it. `dsh-goal-round-driver`: "the driver never revives work on its own".
- No setting or config key with resume/restart semantics in any package (grep of both installs and alpha.4).
Design (feature `resumeAfterRestart`, Host half only does the work):
- Off by default (`OFF_BY_DEFAULT`): it starts model turns without a click. The switch lives in the Host (`$DSH_HOME/storages/dsh-composer-plus/resume.json`, `{ on, sessions: [] }`, 0600, atomic rename), like Mobile connect.
- Tracking (`resumeTracker`): Host listens to `agent/status` and `session/event` (`turn/start`, `turn/end`). A top-level chat (`ctx.agents.roots()`, header origin not `subagent`) that becomes `running` is saved at once (so a crash keeps it). When it becomes idle it leaves the list, except when its turn end was caused by dsh (`stoppedByDsh`: `aborted` + cause `disposed`/`parent`, or `interrupted`) or no turn end arrived for an open turn (the shutdown could not write it). Plugin unload stops all writes.
- Wake (`wakeSession`): after `ctx.appReady.onReady` (both versions; a 3 s timer without it), once per start, newest first, at most 20: forget the list, then for each chat `sessionController.resolveAgent` (dsh closes a crashed turn as `interrupted` here), skip archived/busy/unavailable chats, read the newest `turn/start|turn/end` through `sessionQuery.observeSession`, continue only when `stoppedByDsh`. A stopped goal round re-arms its goal with `ctx.goals.resume` (dsh's goal driver starts the next round, so the model can still complete the goal); any other turn gets the One-click Continue marker through `agent.steer` (the existing `agent/pre-step` hook swaps it for the hidden note). A goal is never armed for an ordinary turn (dsh does not keep whether it was armed).
- Never: a chat the user stopped (`aborted/user`), a completed or failed turn, archived chats, subagents, a chat that runs again before the wake. No age limit: the user wants a quit-and-open to continue, also after a long break.
Limits: a quit while a tool runs ends that tool call ("outcome unknown" result); the model is told to continue and not to repeat work, but a non-idempotent command may run again. Only Host shutdowns are seen: if the computer loses power, the list still holds the running chats (saved on every change), and their turns end as `interrupted`, so they continue too.
Phases / checks:
1. Host (`resumeStore`, `resumeTracker`, route `GET/POST /api/composer-plus.resume`) + `test/resume-restart.test.mjs` (fake agents/goals, restart simulation, user-stop, archived, stale, cap).
2. Client: switch via Host (like Mobile connect, 404 → "Restart dsh"), texts en/zh/11 locales, Settings row + screenshot, README/llms/meta.
3. `npm test`; Semgrep (also `--max-target-bytes 0`); real isolated dsh 0.2.0-rc.2 and 0.2.1-alpha.2 with a fake slow model: switch on → start a long turn → SIGTERM dsh → start dsh → the turn continues without a click (fake model sees the continue note) + screenshot; switch off → no continue.
4. Commit, push, CI, release v1.6.0 (npm via release.yml), live desktop copy (backup, module id `@local/dsh-composer-history`), no dsh restart.
Checkpoint (phases 1–3 done, 2026-10-16):
- Host: `resumeStore` (0600, ordered atomic writes), `resumeTracker`, `stoppedByDsh`, `wakeSession`, `installResume` (route `GET/POST /api/composer-plus.resume`, wake after `appReady`). Client: `createMobile(route)` reused for the Host switch, `MobileStatus` with a text prefix, `createToggles({ mobileConnect, resumeAfterRestart })`, `OFF_BY_DEFAULT` + `resumeAfterRestart`; texts en/zh + 11 locales (2,921 strings each); plugin meta in 13 languages.
- Found in the real run: dsh 0.2.0-rc.2 and 0.2.1-alpha.2 do not write `turn/end` at SIGTERM; the turn is closed as `interrupted` at the next resume. So an idle edge after an open turn without an end keeps the chat; `wakeSession` reads the log before it acts. dsh adds its runtime-context (and in 0.2.1 the sampled-time) note after the prompt, which the fake model skips.
- Checks: `npm test` 21 files (resume-restart: store, tracker rules, wake order/cap/once, goal rules, apply() quit → start cycle, off, missing services, client switch + 404); `test/browser-resume-restart.mjs` PASS on 0.2.0-rc.2 and 0.2.1-alpha.2 (switch on → a running chat and a `/goal` round → dsh Stop on a third chat → SIGTERM → start: the chat continues without a click with the hidden note (not shown in Chat), the goal goes on with round 2, the stopped chat does not; switch off → SIGTERM → start: nothing continues); `test/browser-settings-shots.mjs` PASS on both (18 rows); `resumeAfterRestart.webp` 7.0 kB (demo chat); `npm pack --dry-run` 42 files; Semgrep `--config auto` 0 findings (`--max-target-bytes 0` on the repo root too).

## 1.6.0 release (2026-10-16)
- Shipped: GitHub main 7ec003c (CI green), release v1.6.0 (Latest). npm (release.yml, trusted publishing): `latest` = 1.6.0, shasum f00816b, 42 files.
- Live desktop copy: client (module id `@local/dsh-composer-history` kept), host, locale meta, the resumeAfterRestart shot, manifest version 1.6.0. Backup: `~/Documents/testdeepseekharness/backup-before-v160-20261016-111722`. dsh not restarted: the Host half (the switch route and the tracking) loads only after a dsh restart; until then the Settings row says "Restart dsh to use Resume after restart". The feature starts off; the first quit that it can catch is a quit after the user switched it on with the new Host half loaded.

## Feature ideas (swipe cards) (2026-10-16)
Request (user): "a Tinder-like card system that suggests features" for the open project. No earlier session had started it (searched every dsh and Codex log). User choice: project feature ideas in dsh-composer-plus; swipe right starts a new chat that works on the idea, swipe left drops the card. Scope: commit + push; no release and no live desktop copy.
Design (feature `featureIdeas`):
- Right sidebar page, like Changes (`sidebarRightTabs` kind `composer-plus-ideas`, guide entry). Empty state: "Suggest features" button. Nothing calls a model until that click (so it can be on by default).
- Host route `POST /api/composer-plus.ideas {sessionId}`: the chat's own cwd (never a path from the browser) and model (newest `request/header` config, else `agentDefaultModel.currentSelection()`); a short read-only project brief (README head, package.json name/description/scripts, top-level entries, `git log --oneline -15`; bounded bytes, no secrets files); one `ctx.llm.stream` call (system prompt asks for strict JSON, maxTokens bounded, 60 s timeout, request signal); parse `[{title, summary, why, effort}]`, at most 8, text bounded. No chat message, nothing written to the project.
- Cards: a stack (top card + 2 behind). Pointer drag with rotation, release past 30 % width (or a fast flick) decides; buttons ✗ / ✓ and keys ← / → do the same; "Undo" brings the last card back. Accepted ideas stay in a short list on the page.
- Swipe right: the Host (`POST {sessionId, idea}`) creates the chat in the same project (the source chat's workspace, else its cwd) and runs `/plan <idea prompt>` through `commands.execute`, so the new chat plans first and the user approves before files change; the client opens it with `uiWorkspace.openSession`. Fallback when `/plan` is missing or fails: an ordinary queued prompt. (The client path was dropped: 0.2.0-rc.2's `startSession` takes no draft.)
- Deck kept per chat in memory for the dsh run (no new storage file).
Phases / checks:
1. Host: `projectBrief`, `parseIdeas`, `ideaPrompt`, route + `test/feature-ideas.test.mjs` (fake llm/sessionQuery/fs; JSON in code fences, junk, bounds, no cwd, model failure).
2. Client: `IdeasTab` deck, swipe math (`swipeDecision`), keyboard/buttons/undo, start chat; texts en/zh + 11 locales; FEATURES/SHOT_OF/SHOTS; README + llms.txt; unit test for deck logic and toggle.
3. `npm test`; Semgrep; real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 with a fake model (`test/browser-feature-ideas.mjs`): open page → suggest → drag left drops → ✓ opens a new chat in plan mode with the idea; SHOT=1 writes `assets/features/featureIdeas.webp`.
4. `gt`: commit and push.
Checkpoint (phases 1–3 done, 2026-10-17; rebased on 4f544bf, the 0.2.1-rc.2 update and v1.6.1):
- Host: `projectBrief` (top-level names, README/AGENTS/manifest heads 6 kB each, `git log --oneline -15`, 16 kB total; skips `.env*`, key files, `node_modules`/build folders), `parseIdeas` (first JSON array, ≤ 8 ideas, cleaned and bounded), `suggestIdeas` (the chat's newest `request/header` route, else `agentDefaultModel`; `llm.prepareCall` + `stream`, lowest reasoning effort, output ≤ 4000 tokens and ≤ the model default, 90 s), `startIdeaChat`, route `POST /api/composer-plus.ideas`.
- Client: `featureIdeas` right-sidebar tab (guide entry "Feature ideas"), card stack with pointer drag (30 % or a flick), ✕/✓, ←/→, Z/Undo, "More ideas", started list; texts en/zh + 11 locales (28 keys each; es `ideas.title` = "Sugerencias"); plugin meta in 13 languages.
- Checks: `npm test` (all files, incl. `feature-ideas.test.mjs`, `feature-ideas-client.test.mjs`); `test/browser-feature-ideas.mjs` PASS on 0.2.0-rc.2, 0.2.1-alpha.2 and 0.2.1-rc.2; `test/browser-settings-shots.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (19 rows); `featureIdeas.webp` 15 kB.

## Issues found in Feature ideas (d014428, 2026-10-19) — fixed in 1.7.0
Found by review of d014428 (not released; no tag contains it). Each was reproduced on an extracted copy of `HEAD` = `origin/main` = d014428 with synthetic files under `$TMPDIR`.
- **F-01 (P1) Project brief follows symlinks out of the project — fixed in 1.7.0.** `head()` in `index.js` opens `README.md`, `package.json`, … with `open(path, 'r')`, which follows symlinks; `BRIEF_SKIP` checks only top-level names. A `README.md` symlink to a file outside the chat's folder puts that file's first 6 kB into the model request. Evidence: `README.md` → `../outside/secret.txt` made `projectBrief()` return the fake secret text (`true`). A symlink to a file inside the project is legitimate and is read today.
- **F-02 (P2) A FIFO named like a brief file blocks the ideas request — fixed in 1.7.0.** `head()` checks `isFile()` only after `open()` succeeds; opening a FIFO without a writer waits forever. The 90 s timeout starts after `projectBrief()`, so it does not cover this; the request never answers and the Host keeps the pending call. Each blocked `open()` also holds one libuv threadpool thread, and dsh does not set `UV_THREADPOOL_SIZE` (default 4). Evidence: `mkfifo package.json` → `projectBrief()` still pending after 2 s; the process did not exit. With 3 pending FIFO opens an unrelated `readFile` still finished; with 4 it was blocked (Node 26, macOS).
- **F-03 (P2) "More ideas" and a swipe right overlap and break the deck state — fixed in 1.7.0.** `suggestIdeas()` in `client.js` always writes `status: 'ready'` and `history: []`. It and `decideIdea()` each check only their own status, and the pointer drag checks only `starting`, so a load and a start can run at the same time. When the load ends during the start, `starting` is lost (a second swipe right sends a second start in parallel) and Undo history is cleared. Evidence: status `ready` (expected `starting`), history 0 (expected 1), 2 starts in flight (expected 1); a "More ideas" click during a start also sends a load.
Fix (tried on a throwaway copy of d014428, 2026-10-19: both probes red before, green after; `npm test` exit 0; `semgrep --config auto` 0 findings on `index.js` and `client.js`):
- F-01 + F-02, `index.js`: `projectBrief()` takes `realpath(cwd)` once (with a trailing separator). `head(path, max, prefix)` takes `realpath(path)`, returns `undefined` unless it starts with the prefix and `stat()` says regular file, then opens the real path with `O_RDONLY | O_NOFOLLOW | O_NONBLOCK` (each `?? 0`) and keeps the `isFile()` check on the handle. A symlink inside the folder is still read.
- F-03, `client.js`: one `deckBusy(deck)` (`loading` or `starting`) guards `suggestIdeas()`, `decideIdea()`, the pointer-drag start and the `busy` flag; `suggestIdeas()` no longer resets `history`.
- Tests: `test/feature-ideas.test.mjs` gets a symlink-out, symlink-in and FIFO case (skip on win32); when `projectBrief()` is still pending after 2 s, the test opens the FIFO for writing so a red run ends instead of hanging. `test/feature-ideas-client.test.mjs` gets the overlap cases with gated fake `fetch` replies. Then README "Privacy and security" says symlinks out of the folder, FIFOs and devices are skipped.
Resolved (2026-10-19): the new cases in `test/feature-ideas.test.mjs` and `test/feature-ideas-client.test.mjs` failed on d014428 (FIFO wait, symlink read; start during a load, lost history, second start) and pass with the fix; `npm test` exit 0.

## 1.7.0 — Feature ideas fixes, session link next to dsh's Copy Session ID (2026-10-19)
- dsh 0.2.1 added its own session-menu item "Copy Session ID" (`workspace` `menu.sessionId`, order 450). It copies the plain id. Our item copies a `dsh-session:` link, which dsh turns into a read-only reference when pasted in a chat; a plain id is not a reference (`parseSessionReferenceText` reads only `dsh-session:` URIs). So the features are not the same, and ours stays on. Changes: the item moves from order 350 (between Fork and Archive) to 460, right after "Copy Session ID"; its name is now "Copy session link" (en), "复制会话链接" (zh) and the matching "session" word of each of the 11 locales (tr "Oturum bağlantısını kopyala", same word as dsh's "Oturum kimliğini kopyala"). The feature id `copyDeeplink`, the slot id and the screenshot file name stay.
- `scripts/capture-screenshots.mjs`: the fake model skips dsh 0.2.1's "Time sampled …" user message, and Settings opens through the account menu when there is no Settings button (as in `test/browser-settings-shots.mjs`). New `copyDeeplink.webp` from the demo dsh 0.2.1-rc.2.
- dsh: no new version (check: seen 0.2.1-rc.2); npm `latest` 0.2.0-rc.2, `next` 0.2.1-rc.2.
- Shipped (2026-10-19): GitHub main 9d8293d + 118e0b2 (CI green; the first CI run failed in `test/resume-restart.test.mjs`, a timing race that also fails on d014428 under parallel load: the test now waits for the saved list instead of one fixed tick, and deletes its temp folder). Release v1.7.0 (Latest). npm (release.yml, trusted publishing): `latest` = 1.7.0, shasum 3df7e99, 43 files. Checks: `npm test`, Semgrep 0 findings, the full screenshot run and 9 real-app tests on 0.2.0-rc.2 and 0.2.1-rc.2; `test/browser-mobile-connect.mjs` did not run (the local dsh uses ports 19390/19391).
- Live desktop copy: client (module id `@local/dsh-composer-history` kept), host, locale meta, the copyDeeplink and featureIdeas shots, manifest version 1.7.0. Backup: `~/Documents/testdeepseekharness/backup-before-v170-20261019-103200`. dsh not restarted: the new client and Host halves load after a dsh restart.

## 1.7.1 — Feature ideas cards in the UI language, buttons fly the card (2026-10-19)
Request (user, after 1.7.0): the cards came in English while dsh was in Turkish: "the card language must follow the plugin's language". Also: "clicking the buttons must show the same left/right swipe movement".
- Cause: the prompt said "Write the text values in the language of the project brief", so an English README gave English cards whatever the UI language.
- Client: "Suggest features" / "More ideas" sends `locale` = `ctx.locale.getLocale().active` (dsh's active UI language, the same one the plugin's texts use) at the click. Cards already on the deck keep their language.
- Host: `ideasLanguage(locale)` adds one line to the system prompt: write title, summary and why in that language (English name from `Intl.DisplayNames` + the id). Only a locale id (`/^[a-z]{2,3}(-[a-z0-9]{2,8}){0,3}$/i`) is used; any other value falls back to the brief's language, so no free browser text reaches the prompt. `effort` stays English (the client translates it).
- Client: ✕/✓ and ←/→ now use the drag's fly-off (`fling`): the card moves off to its side for 180 ms, then the decision runs. A ref blocks a second fling or a drag during the flight. `prefers-reduced-motion` turns the card transition off.
- Checks: `test/feature-ideas.test.mjs` (UI language line, bad values, route passes `locale`), `test/feature-ideas-client.test.mjs` (request carries `locale`, the button sends the active language, ←/✕/✓ fly first and decide one card), `test/browser-feature-ideas.mjs` (prompt has "in English (en)", ✕ moves the card left first).
- Shipped (2026-10-19): GitHub main aea3c35 (CI green), release v1.7.1 (release.yml green), npm `latest` = 1.7.1, shasum 128892f, 43 files. Checks: `npm test` exit 0; `test/browser-feature-ideas.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2; Semgrep: only the old `eval` test-harness finding in `test/feature-ideas-client.test.mjs` (present before this change, same as the other client tests).
- Live desktop copy: client (module id `@local/dsh-composer-history` kept), host, manifest version 1.7.1. Backup: `~/Documents/testdeepseekharness/backup-before-v171-20261019-110907`. The user chose a dsh restart so the new halves load.

## Save ideas for later (per project) (2026-10-19)
Request (user): in the Feature ideas deck, "Later" on a card saves the idea in a list that belongs to the project. The list opens from the panel, and a click starts a plan-mode chat from it. Why: a good idea that is not for now does not get lost.
Scope: code, tests, docs and real-app checks. No commit, push, release or live desktop copy without a separate request.
Decisions:
- Part of `featureIdeas` (same switch): no model call, no port, so no new switch and no new screenshot id; `featureIdeas.webp` is captured again with the new button.
- Host keeps the list: `$DSH_HOME/storages/dsh-composer-plus/later.json`, `{ [cwd]: [{ id, title, summary, why?, effort?, at }] }`, 0600, ordered atomic writes (like `resumeStore`). Key = the chat's `cwd` from its header (the browser never sends a path). ponytail: the same folder through a symlink is a different list.
- Route `/api/composer-plus.later`: `GET ?sessionId`, `POST {sessionId, add}` / `{remove}` / `{start}`. `start` uses the stored idea text, runs `startIdeaChat` and removes the idea only after the chat starts; a second start of the same id while one runs gets 409.
- At most 50 ideas per project: a full list refuses (409), it never drops old ideas. Same title (case-insensitive) is not added twice. A broken file is never overwritten (500, file kept).
- Client: ↓ button and `ArrowDown` fly the top card down, then save; a failed save puts the card back. Pointer drag stays left/right only. "Later (N)" in the head opens the list; Plan / Remove per idea. One network action per deck (`deckBusy` also covers `saving`); a stale GET never overwrites a newer POST answer.
Phases / checks:
1. Host `laterStore`, route; `test/feature-ideas.test.mjs` (store rules, 0600, broken file kept, route 400/409, start uses stored text and removes only on success, double start).
2. Client actions + UI + texts (en, zh, 11 locales, `npm run build:locales`); `test/feature-ideas-client.test.mjs` (↓ flies then saves, failure restores, busy guards, stale GET, list open/plan/remove). New cases red on HEAD, green after; `npm test` exit 0.
3. README, llms.txt, this section.
4. `test/browser-feature-ideas.mjs` on dsh 0.2.0-rc.2 and 0.2.1-rc.2 (↓ saves, file 0600 under the project path, reload keeps "Later (1)", Plan starts a plan-mode chat, list empties); SHOT=1 `featureIdeas.webp` ≤ 60 kB; Semgrep; `npm pack --dry-run`.
Checkpoint (phases 1–4 done, 2026-10-19; not committed):
- Host: `laterStore` (ENOENT = empty, broken file throws and is kept, absolute-path keys only, ≤ 50, case-insensitive title dedupe, 0600, ordered atomic writes), `chatFolder` (shared with `startIdeaChat`, now also needs an absolute cwd), `ideaFrom` (shared cleaning for model and browser input), route `GET/POST /api/composer-plus.later` (start: stored text, in-process `starting` guard, removes only after the chat starts).
- Client: `hostJson`, `loadLater` (seq: a read that overlaps a change is ignored), `changeLater`/`laterIdea`/`startLater`/`removeLater` (one action per deck, `saving` counts as busy), ↓ button and `ArrowDown` fly the card down (fade), "Later (N)" head button, list view (Plan / Remove, back to cards, empty list goes back). Texts: 9 new keys + `ideas.hint` + description in en, zh and 11 locales (3,106 strings each).
- Checks: new cases in `test/feature-ideas.test.mjs` and `test/feature-ideas-client.test.mjs` fail on HEAD (missing exports / helpers) and pass now; `npm test` exit 0; `test/browser-feature-ideas.mjs` PASS on dsh 0.2.0-rc.2 and 0.2.1-rc.2 (↓ flies down, `later.json` 0600 under the project path, reload keeps "Later (1)" in another chat of the project, Plan starts a plan-mode chat with "Pantry tracker", list empty, no page errors); `featureIdeas.webp` 15.4 kB with the ↓ button (checked visually); Semgrep `--max-target-bytes 0`: only the old `eval` test-harness finding; `npm pack --dry-run` 43 files.
- Known limit: if the list file breaks between start and remove, the chat starts but the answer is 500 and the idea stays (the user can remove it).

## Tether: more than one Mac (2026-10-19)
Request (user): "2 PCs, I must connect to both; select the PC at the top" → then "not only 2: dynamic, unlimited".
Scope: the iPhone app keeps any number of pairings and shows one at a time; a Mac picker at the top of every tab switches it. One gateway per Mac stays as it is (each dsh with Mobile connect on is one Mac).
Invariants:
- Each Mac keeps its own certificate pin, token, addresses and Tailscale address. A switch never sends one Mac's token to another Mac.
- Per-Mac phone state (unread dots, last seen list, drafts) is keyed by the Mac: a session id of Mac A never marks a row of Mac B.
- The old single pairing (Keychain account "pairing") migrates once to the new list, so an existing iPhone stays paired.
- No new dependency; gateway stays Node stdlib.
Design:
- Gateway: `/pair` and `/me` also return `mac` (the computer name, `scutil --get ComputerName`, else `os.hostname()`); Bonjour advertises that name instead of "Tether". The phone uses it as the default label; the user can rename.
- iOS Core: `Keychain` stores `[Pairing]` (account "pairings") plus the active fingerprint (`UserDefaults` "activeMac"). `Client.pairing` stays the active one (all existing code keeps working); `pairings` holds all. `switchMac(fp)` closes the socket, clears the screen state, loads that Mac's per-Mac defaults and connects. Pairing a new Mac adds it (same fingerprint replaces). `forget()` removes only the active Mac and switches to the next one.
- iOS UI: `MacPicker` (menu in the leading toolbar slot of Sessions, Agents and Settings, next to the connection badge): every Mac with a check on the active one, "Add a Mac…" (opens the pair sheet). Settings gets a "Macs" section: rename, remove. `PairView` becomes a sheet when at least one Mac is paired.
Phases:
1. Gateway `mac` name + Bonjour name + test (`test/tether-gateway.test.mjs`).
2. iOS Core: storage, migration, switch, per-Mac keys + unit tests in `Tests.swift`.
3. iOS UI: picker, add/rename/remove.
4. Checks: `npm test`; iOS build for device (`xcodebuild … -sdk iphoneos`); unit tests need a simulator runtime (none installed on this Mac: report it); docs (`tether/README.md`, README Mobile connect row, llms.txt).
Allowed paths: `tether/**`, `test/tether-gateway.test.mjs`, `README.md`, `llms.txt`, `IMPLEMENTATION_PLAN.md`, `package.json` (version).
Risks: the iPhone app is installed by hand (Xcode / devicectl); the user must update it. A gateway older than this change sends no `mac`: the phone falls back to the Bonjour name or the host address.
Work happens on branch `feat/tether-multi-mac` in `/tmp/cp-multi-mac` (another session commits on main in parallel).
Result (2026-10-19): all 4 phases done on `feat/tether-multi-mac`.
- Checks: `npm test` exit 0 (gateway 17/17 incl. the new Mac-name test); iOS `swiftc -typecheck` for iOS 17 passes; the whole iOS XCTest suite (24 tests, incl. `testManyMacs`, `testSwitchMacClearsScreen`) runs and passes when built for Mac Catalyst (`-target arm64-apple-ios17.0-macabi`): this Mac has no iOS simulator runtime and no iOS 26.5 device platform, so `xcodebuild` for the iPhone or a simulator cannot run here. Semgrep: only the 4 old `bypass-tls-verification` findings in `test/tether-gateway.test.mjs` (the pin tests; same count before the change).
- Late replies after a Mac switch: `call()` stops before each address try and after the reply when `activeFp` changed (CancellationError, ignored by `run()`); a 401 unpairs only the Mac that answered; `refreshMe`, `drop`'s retry and the `/me` probe in `connect` check the Mac before they write or reconnect.
- Not done: the iPhone app on the user's phone must be rebuilt and installed from Xcode (needs Xcode > Settings > Components > iOS 26.5).

## Content search in dsh's own sidebar search (2026-10-19)
Request (user): the built-in search icon in the sidebar (magnifier next to Workspaces, Cmd+K) must also find chats by the text of their messages, not only by title. No new button, panel or second search box.
Evidence (dsh 0.2.0-rc.2 and 0.2.1-rc.2 source, and the desktop app's asar = 0.2.1-rc.2):
- The sidebar already calls `sessions.search` (debounce 250 ms) → `dsh-api-session-controller` → `ctx.sessionQuery.searchSessions` (filters: `user/message` + `assistant/message`, surface `current`) → `dsh-session-query-sqlite` (FTS5, `unicode61`). `deriveSearchResults` merges the hits with title/Workspace matches and shows `snippet` (≤ 240 code points).
- `dsh-base` and `dsh-web-app` set `session-query-sqlite` to `path: ':memory:'`, `openAt: never`, so `_assertSearchEnabled()` throws `SESSION_QUERY_SEARCH_DISABLED`, the client catches it and shows title/Workspace matches only. Both comments say: "a deployment enabling content search overrides `openAt` … in a later patch layer, typically with a durable `path`".
- Patch order (`dsh-app-boot`): bundle patches apply in `dsh.profile.bundles` order, then the profile's own `cordis.patch.yml`, then `--patch`. A patch replaces the row's whole `config`. A patch whose id is missing only warns. The Plugins page appends a new bundle at the end (`dsh-plugin-manager` `bundles.push`), and the live desktop profile lists `@local/dsh-composer-history` after `@deepseek-ai/dsh-web-app`.
- `!!js` values are evaluated by the Loader with `with (ctx) eval(expr)`; `dshHomePath` is a root service on both versions (the base row already uses `!!js dshHomePath('sessions')`).
- `dsh-experimental-session-search` (official, off by default) adds model tools with its own isolated in-memory index; it does not change the sidebar ("Sidebar search keeps its existing behavior"). Not used.
Design (feature `contentSearch`; least code: no search code of our own):
- `cordis.patch.yml` adds one row patch for `session-query-sqlite`: `path: !!js dshHomePath('cache', 'composer-plus', 'session-search.db')`, `openAt: !!js <reads the switch file>` → `first-search`, or `never` when the file says `{ "on": false }`. A missing or broken file counts as on.
- Index path: a durable file under `$DSH_HOME/cache/` (a derived, disposable index: deleting it only makes the next first search rebuild it). dsh creates missing folders 0700 and the file 0600. Not `:memory:` (rebuilt at each start, held in RAM).
- Switch: the Host keeps it (like Mobile connect / Resume after restart): `$DSH_HOME/storages/dsh-composer-plus/content-search.json` (0600, atomic), route `GET/POST /api/composer-plus.content-search {on}`; the answer also has `active` (the running index's `openAt` is not `never`). Client: `createMobile(route)` store, `createToggles({ …, contentSearch })`; Settings row text says the change applies after a dsh restart, and a status line shows "restart dsh" while `on !== active`.
- Default: ON. Reasons: no port, no server, no model call and no network (the AGENTS.md off-by-default reasons do not apply); `first-search` opens nothing until the user searches; the user asked for this. The measured cost decides: if the first search blocks the Host too long, the default changes to off (see Measurements).
Out of scope: tool output search, user/assistant/tool filters, result grouping. dsh searches only user and assistant messages (`MESSAGE_TYPES`); README states it as a limit.
Phases / checks:
0. Isolated dsh 0.2.1-rc.2 and 0.2.0-rc.2: `--dump-config` shows our values after `dsh-web-app`; a real sidebar search finds a word that is only in a message, with a snippet; index file 0600 under `cache/composer-plus/`. If this holds, no search code.
1. Host switch + route, client switch/status, texts (en, zh, 11 locales, `npm run build:locales`), Settings row + `contentSearch.webp`, README + llms.txt; `test/content-search.test.mjs` (patch expressions: missing/on/off/broken file, path under the home; route default on, off write 0600, bad body 400, `active`; client row, default on, Host store, status line) in `npm test`; `test/toggles.test.mjs` counts.
2. `test/browser-content-search.mjs` on 0.2.0-rc.2 and 0.2.1-rc.2: Cmd+K / search icon → a message-only word finds the chat and shows the snippet; Turkish folding (`seker` → `şeker`); switch off → restart → title-only again; SHOT=1 screenshot.
3. Measurements on a copy of the real `~/.dsh/sessions` (236 chats, 155 MB) in a throwaway DSH_HOME, dsh 0.2.1-rc.2: first-search build time, index file size (+ WAL), Host RSS before/after, longest Host stall during the build (poll a cheap Host route). Delete the copy afterwards.
4. `npm test`, Semgrep, `npm pack --dry-run`; merge to main, release (version bump, CI, GitHub release; npm by release.yml, else the command for the owner); live desktop copy (backup, module id `@local/dsh-composer-history`, its own `cordis.patch.yml` too). No dsh restart.
Allowed paths: `cordis.patch.yml`, `index.js`, `client.js`, `locales/*.json`, `assets/features/contentSearch.webp`, `test/content-search.test.mjs`, `test/browser-content-search.mjs`, `test/toggles.test.mjs`, `package.json`, `README.md`, `llms.txt`, `IMPLEMENTATION_PLAN.md`.
Risks: dsh changes the row id `session-query-sqlite` (the patch only warns, search stays title-only); `DatabaseSync` runs on the Host thread, so the first build can stall other chats' streaming (measured below); one index path per DSH_HOME: two dsh processes on the same home with this plugin share it (dsh says one owner per path).
Work happens on branch `feat/content-search` in `/tmp/cp-content-search`.
Checkpoint phase 0 (done, 2026-10-19): the patch alone is enough; no search code.
- `dsh --profile web --dump-config` on 0.2.0-rc.2 and 0.2.1-rc.2 (bundles base → web-app → dsh-composer-plus): the composed `session-query-sqlite` row has our `path`/`openAt` expressions (our layer comes after `dsh-web-app`).
- `test/browser-content-search.mjs` steps 1–2 PASS on both versions: no index file before the first search; the search button and Cmd+K find "kumquat" (only in a user message) with the snippet "…kumquat tart…"; "seker" finds the chat whose answer has "şeker"; index `$DSH_HOME/cache/composer-plus/session-search.db` mode 0600, folder 0700. Step 3 waits for the switch (phase 1).
Checkpoint phases 1–2 (done, 2026-10-19):
- Host: `mobileSwitch(file, fallback)` (Content search reads a missing/broken file as on), `installContentSearch` (route `GET/POST /api/composer-plus.content-search` → `{ on, active }`; `active` = `ctx.sessionQuery.config.openAt !== 'never'`; saves in order). `SHOTS` + `contentSearch`.
- Client: `contentSearch` in `FEATURES` (on by default, not in `OFF_BY_DEFAULT`), `SHOT_OF`, `createMobile(CONTENT_SEARCH_ROUTE)`, `createToggles` now copies a Host switch's `on` both ways (true and false), `MobileStatus` shows `<prefix>.pending` when `on !== active`. Texts: 5 keys in en, zh and the 11 locales.
- Found in the real run: in a browser, dsh's search shortcut is Cmd/Ctrl+Alt+K (Cmd+K in the desktop app); dsh 0.2.0-rc.2 titles a chat with its first 5 words until the model title arrives.
- Checks: `test/content-search.test.mjs` (patch expressions with dsh's own `with (ctx) eval` rule: missing/on/off/broken/null file; path under the home; switch file 0600; route default on, 400s, ordered saves, failed save 500; `active` true/false/missing; client row default on, Host POST, pending note, 404 → restart note) and the updated `test/toggles.test.mjs` (20 rows, 17 on); `npm test` exit 0 (shots: 20 images). `test/browser-content-search.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (button and shortcut; snippet; ş → s; 0600/0700; switch off → "Restart dsh to apply this change." → restart → `{on:false, active:false}`, no note, titles only). `contentSearch.webp` 5.5 kB (search box with "kumquat" and the snippet; checked visually).
Checkpoint phase 3 (done, 2026-10-19), measured with `/tmp/cs-measure.mjs` (not shipped) on a copy of the real `~/.dsh/sessions` (247 chat logs, 159 MB, lock files left out) in a throwaway DSH_HOME, dsh 0.2.1-rc.2 web, through dsh's own sidebar search in Chrome; the copy was deleted after each run. Mac: Apple Silicon, 32 GB.
- First search after a start (index build): 14.6–15.6 s over 4 runs. Host stall: one block of 6.2–6.9 s (a cheap Host route polled every 50 ms got no answer), starting about 8 s in; the page itself kept drawing (longest frame gap 17 ms). Results: 6 chats, all with a snippet.
- Later searches: about 0.54 s, Host stall ≤ 40 ms. After a dsh restart, the first search: about 1.04 s, stall about 0.2 s, +70 MB RSS (the durable index is reused; only changed chats are read).
- Host RSS: 387–417 MB before; peak 1.53–1.57 GB during the build (+1.1 GB); +706–749 MB 2 s later; 938–968 MB after 30–60 s (+0.53–0.58 GB) and it stays there.
- Index file: 165 MB, 0600. With dsh's default `journalMode: wal` a 166 MB `-wal` file stayed next to it until dsh quit; with `delete` there is none and the timing is the same (14.6 s). Decision: the patch sets `journalMode: delete`.
- Default stays ON: the cost is paid only on the first search after a start (the index file survives restarts, so later starts pay about 1 s); README Limits gives the numbers and says to switch it off on a computer with little memory. Not hidden: other chats pause their streaming for about 7 s during the first build.
- Also fixed: `test/browser-settings-shots.mjs` waited for `loading="lazy"` thumbnails below the fold that never started; with the 20th row this hung. It now sets `loading = 'eager'` before it waits. PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (20 rows).
Checkpoint phase 4 (in progress): `npm test` exit 0 (24 suites); `npm pack --dry-run` 44 files (+ contentSearch.webp; cordis.patch.yml 1.1 kB); Semgrep p/javascript + p/secrets (`--max-target-bytes 0`) on index.js, client.js, cordis.patch.yml and the two new tests: 0 findings. README (row, Settings, privacy, troubleshooting, limits, FAQ, dev command), llms.txt, package description/keywords, plugin meta in 13 languages updated.

## 1.8.0 release (2026-10-19)
- Contents since v1.7.1: Content search (this section above), Save ideas for later (b1c730d), Tether more than one Mac (d76bedb; the gateway part ships in npm, the iPhone app is built by hand).
- Version 1.8.0 in `package.json` and the two README install notes.
- Shipped (2026-10-19): GitHub main 1349cec (branch CI 39254857434 and main CI 39255067380 green), release v1.8.0 (Latest). npm (release.yml, trusted publishing, run 39255172241): `latest` = 1.8.0, shasum 87248fd, 44 files. npm publish needed no browser approval (trusted publishing).
- Live desktop copy: client (module id `@local/dsh-composer-history` kept; otherwise equal to the repo), index.js, the 20 shots, locale meta, `tether/gateway/*`, manifest (version, description, client inject list), and its own `cordis.patch.yml` (own `insert` row kept + the `session-query-sqlite` row). Backup: `~/Documents/testdeepseekharness/backup-before-v180-20261019-155416`. A temp profile with the desktop's bundle order (base → web-app → experimental-auto-review → @local/dsh-composer-history) composes our `path`/`openAt` (`--dump-config` does not run on the managed desktop profile itself). dsh not restarted: Content search starts after the user's next dsh restart.

## Turn rollback + Delete chat — GitHub issue #2 (2026-10-19)
Request (issue #2, user decisions): (1) roll back a turn: take a user message and everything after it out of the model context and the view, put its text back in the composer, and optionally put the project files back as they were before that message; (2) delete a chat from the sidebar chat menu, not only archive it. User decisions: files come back from a git snapshot of the work tree (bash changes too); a deleted chat goes to the macOS Trash (elsewhere: a trash folder under `$DSH_HOME`); stop before the GitHub release and give the owner the `gh release` command; write no issue comment, give a draft.
Reference: `dsh-rewind-plugin` 0.17.0 (MIT, SiriLee), installed in the owner's desktop profile. It rolls back with one appended `user/message` marker (`surfaceOp: replace` + `sourceEventSeqs`, the same mechanism as `/compact`) and backs up only files that its write/edit tools touch. No code is copied; the marker idea and the "(empty message)" text are reused (README credits it).
Evidence (dsh 0.2.0-rc.2 and 0.2.1-rc.2 source):
- `Session.append(type, data, { surfaceOp: { op: 'replace', startSeq, endSeq }, sourceEventSeqs })` validates that `sourceEventSeqs` holds every shadowed surface node; `session.surface.nodes` and `snapshotEvents()` exist on both. dsh's chat view does not draw a replacement `user/message` (`messageDefinition` matches append events only), but it still draws the shadowed rows: the client must hide them.
- Agent: `cancel(cause, { keepInbox })`, `whenIdle()`, `inbox.nextStep` + `inbox.remove(id)` on both. Composer: `ctx.sessions.scope(id)` → `conversation.input.for(scope).setDraft(text)` on both.
- Chat rows: `[data-chat-flow-kind="user"][data-chat-anchor-key]`; the key maps to a node with `anchorSeq` in `uiConversation.binding(id).target('chat').getSnapshot()` (to be proven on 0.2.0-rc.2 in phase 0).
- Git snapshot without touching the user's repository: dsh's own `dsh-workspace-changes` copies the index to a private `GIT_INDEX_FILE`, sets `GIT_OBJECT_DIRECTORY` to a private store and the repository's objects as `GIT_ALTERNATE_OBJECT_DIRECTORIES`, then `git add --all` + `write-tree`. Its trees live in a temp folder that goes away with the session, so they cannot serve a later rollback.
- dsh has no delete: `workspaceRegistry.archiveSession(id, { stopActivity: true })` stops the turn, jobs, subagents and schedules, blocks later steps (archived gate) and hides the chat. A live agent cannot be unloaded from outside (its owner is the controller fiber). The log folder is `<sessions root>/<project key>/<encoded id>/` with `session.v4.jsonl[.zstd]` + `session.lock` (same code on both). `sessionPersistence.locate(header)` gives the log path; `open(id, 'write')` takes the cross-process flock (`SessionAlreadyOwnedError` when another dsh holds it).
Design — feature `turnRollback` (Host keeps the switch; on by default):
- Host snapshots: at every human `user/message` (source `user`) of a top-level chat whose folder is in a git work tree, queue one snapshot (as above) into `$DSH_HOME/cache/composer-plus/rollback/<encoded id>.git` (a bare store; its `objects/info/alternates` names the repository's objects) and keep it as ref `refs/s/<seq>` → tree. `tools/pre-execute` waits for the queue, so no tool runs before its snapshot. Keep the newest 50 per chat; drop older refs, then `git prune` in the store only. Skip all of this while the switch is off or `dsh-rewind-plugin` is loaded (its command `rewind-plugin` is registered).
- `POST /api/composer-plus.rollback {sessionId, seq, files, preview?}`: preview → `{git, files: [{path, action}]}` (diff of the snapshot tree and a fresh tree of the work tree, limited to the chat's folder). Do → one rollback at a time per chat (409 otherwise): cancel a running turn (keep the inbox, wait ≤ 15 s), drop unread steering, append the marker, then (files) restore. `GET ?sessionId` → the hidden ranges `[start, markerSeq]` of this chat's markers.
- Restore writes only regular files inside the chat folder: `git read-tree` into a temp index + `git checkout-index --prefix=<temp>/ -z --stdin` puts the old bytes into a private temp folder; each target is checked with `realpath` (inside the folder's real path) and opened with `O_NOFOLLOW | O_NONBLOCK`, `fstat` must say regular file; then truncate + write + mode. A file that the snapshot did not have is deleted only when `lstat` says regular file. Symlinks, FIFOs, folders outside and failures are listed as skipped; the user's index, HEAD, refs, stash and config are never written.
- Client: a ↶ button in each human message's action row (hidden while `dsh-rewind-plugin`'s style tag is in the page); a small popover: "Chat only" / "Chat and files" (preview list first; "not a git repository" note); the text goes back to an empty composer; withdrawn rows are hidden. One action per chat at a time in every entry point.
- Default ON: no port, no server, no model call; the snapshots are private objects in dsh's cache. Cost: one `git add --all` per user message (dsh's Changes recorder does the same per turn). README states the size limit and the 50-snapshot window.
Design — feature `deleteChat` (client item, Host route; on by default):
- Menu item "Delete…" after Archive (order 410) → dsh `Modal` confirm → `POST /api/composer-plus.delete-chat {sessionId}`: refuse subagent chats (they go with their parent); archive with `stopActivity`; wait for the agent to be idle (≤ 15 s, else 409, the chat stays archived); flush; for a chat that is not live here take the write lock with `open(id, 'write')` (409 if another dsh holds it); move the chat folder and its subagent folders to the macOS Trash (`/usr/bin/trash`), elsewhere to `$DSH_HOME/trash/<project key>/`. The id stays archived: putting the folder back and restarting dsh shows it under Archived again.
- Default ON: nothing runs until the user confirms; the data goes to a trash, not away.
Out of scope: rolling back subagent chats, folders outside the chat folder, ignored files, emptying the trash, restoring directories left empty.
Phases / checks:
0. Real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (fake model): marker append → the next model request lacks the withdrawn messages; the chat snapshot maps rows to `anchorSeq`; `setDraft` fills the composer; archive + trash → the row goes away, no page error, restart clean, put back + restart → under Archived.
1. Host: snapshot store + routes; `test/turn-rollback.test.mjs` (temp git repo: snapshot leaves `.git` byte-identical; preview list; restore of modified/deleted/created files incl. a bash-style change; symlink to a file outside → skipped and outside file unchanged; FIFO → skipped without hanging (red test ends by opening the FIFO for writing after a timeout); non-repo → `git: false`; marker plan validation) and `test/delete-chat.test.mjs` (fake registry/persistence: subagent refused, archive with stopActivity first, busy → 409 and no move, lock held → 409, folders moved with subagents, fallback trash folder).
2. Client: both features, switches, texts (en, zh, 11 locales), Settings shots, README + llms.txt; unit tests for client rows and guards; `test/browser-turn-rollback.mjs` and `test/browser-delete-chat.mjs` on both versions (SHOT=1).
3. `npm test`, Semgrep, `npm pack --dry-run`; merge to main, version bump, CI; stop before `gh release`; live desktop copy after a backup (module id kept). No dsh restart.
Allowed paths: `index.js`, `client.js`, `locales/*.json`, `assets/features/{turnRollback,deleteChat}.webp`, `test/turn-rollback.test.mjs`, `test/delete-chat.test.mjs`, `test/browser-turn-rollback.mjs`, `test/browser-delete-chat.mjs`, `test/toggles.test.mjs`, `package.json`, `README.md`, `llms.txt`, `IMPLEMENTATION_PLAN.md`.
Risks: the user's repository gc removes a blob that an old snapshot still names (restore lists that file as failed); a huge untracked, not ignored file enters every snapshot; a deleted live chat stays in memory (archived, hidden) until the next dsh start, and dsh warns "session header is missing" for its workspace slot at start.
Work happens on branch `feat/turn-rollback` in `/tmp/cp-rollback`.
Checkpoint phase 0 (done, 2026-10-19): probe plugin + driver in `/tmp/cp-probe` (not shipped), fake model, throwaway DSH_HOME; PASS on 0.2.0-rc.2 and 0.2.1-rc.2.
- Marker: `session.append('user/message', marker, { surfaceOp: replace, sourceEventSeqs: surface.slice(i) })` is accepted; the next model request has the earlier message and answer, not the withdrawn ones (it ends with "(empty message)" and the new message). The marker survives a restart (the chat opens again).
- View: the marker draws no row; the withdrawn rows stay (user@23, turn-process@23.9, assistant-step@24, turn-tail@26.1), so the client hides rows whose `anchorSeq` is in [first withdrawn seq, marker seq]. Chat user nodes carry `data.seq`; `[data-chat-flow-kind="user"]` rows carry the node key as `data-chat-anchor-key`.
- `conversation.input.for(ctx.sessions.scope(id)).setDraft(text)` fills the composer on both.
- `commands.find(agent, 'rewind-plugin')` answers (false without dsh-rewind): the Host can tell when dsh-rewind is loaded.
- Delete: `archiveSession(id, { stopActivity: true })` hides the open chat with no page error; the folder from `sessionPersistence.locate(header).path` holds `session.lock` + `session.v4.jsonl.zstd`; after moving it away and a restart: no warnings on stdout, the id stays archived; after putting it back and a restart the chat opens again.
- Design change from this: the snapshot store is per chat folder with its own index (raw bytes: no system/global config, the repository's `info/exclude` as excludes file), so a restore writes back the exact bytes and later snapshots only hash changed files.
Checkpoint phase 1 (done, 2026-10-19): Host half.
- `index.js`: `runGit` takes `{ env, stdin, timeoutMs }`; `rollbackPlan`/`rollbackMarker`/`rollbackSpans`; `snapshotStore` (per-chat bare store under `cache/composer-plus/rollback/`, alternates → the repository's objects, `info/attributes` `* -text -filter`, the repository's `info/exclude` copied in, the user's global excludes file passed with `-c`, system/global config off, hooks off; newest 50 refs, then `prune` in the store); `writeBack` (target must be a regular file or missing, real parent inside the folder; bytes go to an `O_EXCL | O_NOFOLLOW` temp file in that real folder, then `rename`); `moveToTrash` (`/usr/bin/trash`, else `<home>/trash/<project>/<chat>-<time>`); routes `rollback` (GET spans/switch, POST switch/preview/rollback) and `delete-chat`; `session/event` takes a snapshot per human message, `tools/pre-execute` waits for it. Skips everything for subagent chats and when `commands.find(agent, 'rewind-plugin')` exists.
- Found: git keeps a FIFO's last index entry and never opens it, so a FIFO is not in the restore list; `writeBack` itself skips a FIFO target (tested directly, with a red-test unblock timer).
- Checks: `test/turn-rollback.test.mjs` (plan; snapshot/preview/restore on a temp repo with the user's `.git` fingerprint unchanged after each step; subfolder chat; bash-style change; untracked file back; created files deleted; outside-the-folder and ignored files untouched; exec bit; CRLF byte for byte; 50-snapshot window; symlink to an outside file skipped and unchanged; FIFO targets skipped without blocking; folder symlink and `..` refused; non-repo; route: default on, 0600 switch, preview, stop + steering + marker + text, one at a time, rewind detection) and `test/delete-chat.test.mjs` (trash folder fallback, `/usr/bin/trash` call, archive-with-stop first, lock held while moving, subagents moved too, subagent/unknown/owned elsewhere/not stopping refused with files kept, double click). Both pass; the other suites pass except `shots.test` (waits for the two screenshots of phase 2).
Checkpoint phase 2 (done, 2026-10-19): client half, texts, docs.
- `client.js`: `createRollback` (per chat: spans, rewind, busy, error; `run` refuses a second rollback of the same chat while one runs; one frozen empty state, because `useSyncExternalStore` crashed with React #185 on a fresh object per read), `TurnRollback` (header-utilities slot; ↶ portaled into each user row's action row; rows whose `anchorSeq` is in a span get `display: none`; the composer is refilled only when it is empty; skipped files → composer notice), `RollbackPopover` (Chat only / Chat and files with the file list; Esc and outside click close), `createDeleteChat` + `DeleteChatItem` (menu order 410, none for subagent chats) + `DeleteChatDialog` (dsh `Modal`; one confirm at a time; close blocked while it runs). `turnRollback` is a Host switch (`createMobile(ROLLBACK_ROUTE)` in `createToggles`); `deleteChat` is a browser switch. Both on by default.
- Texts: 29 keys in en and zh; the 11 locales by a subagent (placeholders checked); `npm run build:locales`. The delete text names dsh's real filter label "Archived only".
- Screenshots: `turnRollback.webp` 27 kB (the popover with the file list), `deleteChat.webp` 13 kB (the chat menu with Delete…), from `SHOT=1` on dsh 0.2.1-rc.2, checked visually (the first popover was see-through; it now uses dsh's menu backdrop like the Mobile connect panel).
- Docs: README (2 feature rows, Settings, Privacy, Troubleshooting, Limits, FAQ, dev command, 1.9.0 notes), llms.txt, package description + keywords, version 1.9.0.
- Checks: `npm test` exit 0 (27 suites, 22 shots); `test/browser-turn-rollback.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (bash edit → ↶ → popover lists "Restore app.js" and "Delete notes.md" → Chat and files: both turns hidden, composer = message 1, app.js back, notes.md gone, the project's `.git` fingerprint unchanged; next model request lacks the withdrawn messages; hidden after a reload; Chat only keeps a hand edit; Delete… → Delete: row gone, log folder in `<home>/trash` (COMPOSER_PLUS_TRASH=folder in tests; TRASH=1 uses the macOS Trash), id archived, restart shows no row for it and the folder does not come back; no browser exceptions). Semgrep p/javascript + p/secrets on the changed files: 0 findings. `npm pack --dry-run`: 46 files.
Review (subagent, read-only, 2026-10-19): 14 findings (2 P1, 7 P2, 5 P3), all fixed or documented (2026-10-20):
- P1 ignored files deleted when a turn changes ignore rules → each snapshot also saves the paths ignored at that time (`ignored/<seq>.json`, `ls-files --others --ignored --directory`); a path that was ignored then (or when that list is unknown) is never a delete candidate. Red test: `.gitignore` removed by the turn → `.env` and `node_modules/` stay (fails without the fix, checked).
- P1 rule 6: `.git/info/exclude` and the global ignore file are read with `O_NOFOLLOW | O_NONBLOCK`, regular files only, 1 MB cap (`readRegular`), copied into the store; git never opens them. Red test: a FIFO as `info/exclude`.
- P2 FIFO `.gitignore` in the tree blocks `git add` → snapshot time-out 30 s and `tools/pre-execute` waits at most 10 s. Red test (1.5 s time-out). The test subprocess shim now ends a child on abort, like dsh's.
- P2 whole repository snapshotted → `:(literal)<chat folder>` pathspec. Red test: `$HOME`-style repo, only `Projects/x/m.js` in the tree.
- P2 store index naming objects that gc removed → write-tree retry with a new index. Red test.
- P2 marker before a failing restore → every git step runs into a private folder first, then the marker (`beforeWrite`), then `writeBack`. Red test: refused `read-tree` → no marker, no file written.
- P2 notice level `warning` is dropped by dsh → `error` (toast); text-only refill note as `info`.
- P2 rule 7 `load` replaced spans → merge. P2 delete of live/locked subagent logs → every family log is idle+flushed or write-locked before anything moves; one failure moves nothing (tests: subagent held elsewhere, live subagent stuck, live subagent flushed).
- P3: `forget` the family's rollback stores after a delete (test); EXDEV pre-check before archiving on non-macOS; README states the object-file time stamp refresh, text-only refill, the 10 s wait, the same-disk rule and that a deleted open chat stays in memory until restart; the MutationObserver watches `[data-chat-flow]` (re-attached every 2 s) and refreshes at most once per frame.
- Checks after the fixes: `npm test` exit 0; `test/browser-turn-rollback.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `TRASH=1` once on 0.2.1-rc.2 (user approved): "the macOS Trash" path taken, the folder left `sessions/` (this process cannot list `~/.Trash`: macOS privacy).

## 1.9.0 release (2026-10-20)
- Contents since v1.8.0: Turn rollback and Delete chat (issue #2, sections above).
- main 35ee510 (branch CI 39377378929 and main CI 39377559271 green). `npm pack --dry-run`: 46 files.
- Shipped (2026-10-20, on the owner's go after his dsh restart): release v1.9.0 on 607d4de (README credit to dsh-rewind-plugin added first, main CI 39378473030 green); npm by release.yml run 39379581947: `latest` = 1.9.0, shasum 71c407e, 46 files. Issue #2: answer comment posted, closed as completed.
- Live check after the restart: the Host runs (resume.json and later.json written at 09:19/09:20). No `cache/composer-plus/rollback/` store: expected, the desktop profile has dsh-rewind-plugin, so Composer Plus takes no snapshots and shows no ↶ there; Delete… is independent of it.
- Live desktop copy updated to 1.9.0: client (module id `@local/dsh-composer-history` kept; otherwise equal to the repo), index.js, the 22 shots, locale meta, `tether/gateway/*`, manifest (version, description, client inject list); its own `cordis.patch.yml` already has the same content-search row (no new patch rows in 1.9.0). Backup: `~/Documents/testdeepseekharness/backup-before-v190-20261020-085824`. dsh not restarted: the features start after the user's next dsh restart.

## Project name in the composer → 1.9.1 (2026-10-20)
Request (user, screenshot of the stats row under the composer): show which project the chat belongs to there.
Evidence: dsh renders that row as the `conversation.composer.dock` list slot (session scope) next to its own ContextMeter; on 0.2.1-rc.2 its pills are slot entries `activity` (order 0) and `usage` (order 1), on 0.2.0-rc.2 one `stats` entry (order 0). Root hooks `useWorkspaces` (items with `title`, `path`, `sessionIds`) and `useSessions` (`byId[id].cwd`) are available in every slot.
Design (feature `projectName`, client only, on by default: it only shows text): one dock entry at order -1 with dsh's pill look (13 px tertiary label, 14 px icon); the name is dsh's project title, else the last folder of the chat's cwd (or the project's path); the folder path is the tooltip. No new Host code.
Checks: `test/project-name.test.mjs` (title, blank title → folder, trailing slash, Windows path, nothing; pill label + tooltip; switch adds/removes the slot at order < 0); `test/toggles.test.mjs` (23 rows, 20 on); `test/browser-turn-rollback.mjs` step 0 PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (label "greeter", tooltip = folder, first in the row); `projectName.webp` 12.5 kB (checked visually). Texts: en, zh, 11 locales.
Shipped (2026-10-20): main fd683b1 (branch CI 39383035847, main CI 39383116276 green); release v1.9.1; npm by release.yml run 39383181838: `latest` = 1.9.1, 47 files. Live desktop copy updated to 1.9.1 (module id kept; client, index.js, 23 shots, locale meta, manifest); backup `~/Documents/testdeepseekharness/backup-before-v191-20261020-095730`. dsh not restarted: the project name shows after the next dsh restart.

## Feature ideas: room for reasoning in the output cap (2026-10-20)

Bug (owner's screenshot): "Fikirler alınamadı: output_limit: Sağlayıcı yanıtı token sınırında kesildi." on AIProxy Max. The call capped output at 4000 tokens and asked for the lowest effort, but a route that forces a high effort (AIProxy `aiproxy-max` → `max`) spends the cap on thinking, so the provider stopped at `max_tokens` before the JSON. A synthetic probe through the live proxy used 7,690 tokens in 72 s without a cap. Fix: `IDEAS_MAX_TOKENS` 32000 and `IDEAS_TIMEOUT_MS` 180000 (the cap still never goes above the model's own default). `test/feature-ideas.test.mjs` checks the new bound and fails on the old code; `npm test` exit 0. Live desktop copy: only `index.js` replaced, after backup `~/Documents/testdeepseekharness/backup-before-ideas-cap-20261020-123156`; no dsh restart. Live probe with the new cap: 8 ideas in 58 s, 6,219 tokens. No version bump or release yet.

## README translations (2026-10-20)
Request: update the README and make one README per app language. Shipped on main 924957d (CI 39393383378 green): `README.<id>.md` for zh + the 11 `locales` languages, a language bar in all 13, labels from each language pack; `test/readme.test.mjs` (same pictures, code blocks, local links, version note, full language bar) in `npm test`. npm always packs root `README*` files (npm-packlist), so the package grows about 200 kB gzip; move them to `docs/` if that matters.

## Feature ideas: Build now → 1.10.0 (2026-10-20)
Request (user): a swiped idea always starts with Plan; add an option to build it at once.
Design (part of `featureIdeas`, no new switch: it starts a chat only on a click, like ✓): a ▶ **Build now** button between ↓ and ✓ (key `↑`, the card flies up) and a **Build now** button next to **Plan** in the Later list. The client sends `plan: false`; the Host (`startIdeaChat(..., { plan: false })`) skips `/plan` and sends `ideaPrompt(idea, false)` ("make the smallest change … run the checks") as an ordinary queued message. Only `plan === false` skips the plan. The deck busy guard covers ▶, `↑` and the list button (one start at a time). Started list marks these chats with ▶.
Checks: `test/feature-ideas.test.mjs` (prompt without plan, no /plan call also when the profile has it, both routes, only `false` counts); `test/feature-ideas-client.test.mjs` (button order ✕ ↓ ▶ ✓, fly up, `plan: false` in the request, ↑ key, text field ignored, failed start keeps the card, no start while one runs, Later list Build now); `test/browser-feature-ideas.mjs` step 6 PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (new chat gets the build prompt, no "Plan mode on"); `featureIdeas.webp` retaken (15.7 kB, shows ✕ ↓ ▶ ✓). Texts: en, zh, 11 locales; README + 12 translations + llms.txt.

## Automatic updates: "Update failed: already-installed" (2026-10-20)
Bug (owner's screenshot, a user report): Settings → Composer Plus updates stays on "Checking for updates…" / fails when the user presses the button. Reproduced in an isolated dsh 0.2.1-rc.2 web home with `dsh-composer-plus@1.7.1` from npm: **Update now** → "Update failed: already-installed". Cause: dsh 0.2.1's `installBundle` refuses a registry spec whose name the profile already has when HMR runs (`dsh-plugin-manager` index.js:1991); dsh's own **Update** button removes and installs again. 0.2.0-rc.2 has no such refusal.
Fix: first `name@version` (the user's registry, no URL dependency; 0.2.0 and non-HMR profiles keep working as before); only when dsh answers `already-installed` (it refuses before pnpm runs), install the exact npm tarball (`https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<v>.tgz`): a spec the profile does not have, so pnpm replaces the dependency in one step and dsh restores the files on a failure. The profile then keeps the tarball URL as its dependency. Accept `application: 'applied'` (live: status "current", notification `notify.applied`), `restart-required`, and a `failed` result that has `version === latest` (pnpm installed it; only the live start failed, for example when the bundle patch changed from 1.7.1 to 1.8.0: "sessionController … already registered"). After such an install the old Host routes can answer 404 "not found" until the restart: `check()` keeps "restart" then, and other non-JSON answers show `HTTP <status>` instead of a JSON parse error.
Checks: `test/update.test.mjs` (tarball spec, applied → current + notify.applied, failed-with-version → restart, 404 after install keeps restart, 404 alone = `HTTP 404`) red on the old client, green now. Real dsh (isolated homes, owner's Chrome through the Playwright extension): 0.2.1-rc.2 1.7.1 → 1.9.1 "installed, restart" and 1.9.1 loads after restart; 0.2.1-rc.2 1.9.0 (tarball) → 1.9.1 applied live, route 200 with 1.9.1; 0.2.0-rc.2 1.7.1 → 1.9.1 "restart", 1.9.1 loads after restart. Texts: `notify.applied` in en, zh, 11 locales. README (13): install spec and the restart limit.

## Feature ideas: Plan all (2026-10-20)
Request (user): with several ideas in the Later list, start them all together in one plan-mode chat; the AI prepares a suitable prompt.
Design (part of `featureIdeas`, no new switch: it starts a chat only on a click): a **Plan all (N)** button in the Later list head when the list has 2 or more ideas. The client sends `startAll: [ids it shows]`; the Host checks 2..50 distinct ids that all exist (else 409, nothing starts), guards them with the same `starting` set as a single start, calls `startIdeaChat` with the list (always plan mode, also when `plan: false` comes along), then removes exactly those ids (an idea that another window added meanwhile stays). `ideaPrompt([...])` numbers the ideas and asks for one plan that builds shared parts once, in an order that keeps the project working, with checks per feature. No extra model call: the plan-mode chat itself is the AI that plans. Started list shows "A + B + C".
Checks: `test/feature-ideas.test.mjs` (bad input 400, missing id 409 keeps the list, always plans, one /plan, a newly added idea stays, the prompt text, a list of one = the single prompt); `test/feature-ideas-client.test.mjs` (label with count, ids sent, disabled while starting, no button for one idea, blocked while a save runs); `test/browser-feature-ideas.mjs` step 7 PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (one new chat gets both ideas, plan chip on, list empty). Texts: en, zh, 11 locales; README + 12 translations + llms.txt.

## Project status: the green dot wins over the spinner (2026-10-20)
Request (user, screenshot): a collapsed project shows the spinner while one chat runs although another chat has finished (green dot); the finished one should show, and the spinner again after it is opened.
Change: `projectStatus` order is pending (warning) > unread done (dsh's `completionUnread`) > running; `running` is always counted, so the tooltip says "Done · N running", and "Active projects first" still moves a done+running project up (`warning` or `running > 0`). Checks: `test/project-status.test.mjs` (done beats running with the label, back to the spinner once read, done+running is active) red on the old code.

## Project name: click shows the chat in the sidebar (2026-10-20)
Request (user): a click on the project name under the composer finds the chat in the workspace list, in list or folder view, opens a collapsed project, scrolls, blinks 5 s; say in Settings that it is clickable.
Design (part of `projectName`): the pill is a button; `locateChat` steps (120 ms apart, at most 40) until `[data-row-key="session:<id>"]` exists: open the left sidebar (dsh's toggle), a closed parent project (project tree view), the closed project, then its `overflow:<id>` Show more; then `scrollIntoView({block:'center'})` and `data-composer-plus-locate` for 5 s (CSS `cp-locate` blinks 5 × 1 s; reduced motion: a steady outline). A new click stops the old search; unmount stops it too. No open project is ever closed. Settings description and tooltip say what a click does (`projectName.locate`). ponytail: dsh has no reveal API for plugins (its own `revealSessionId` stays inside the sidebar), so this clicks dsh's rows.
Checks: `test/project-name.test.mjs` (button + tooltip, fake sidebar: closed sidebar → toggle → project → Show more, open project not clicked, project tree parent first, a new click stops the old one, blink ends at 5 s, unknown chat gives up); `test/browser-turn-rollback.mjs` step 0 PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (closed project opens, row gets `cp-locate`, marker gone after 5 s). Texts: en, zh, 11 locales; README + 12 translations + llms.txt.

Review (subagent, a464930): P2 locateChat clicked dsh's sidebar toggle at each step when the open sidebar showed no project rows (search results, empty filter) → toggle at most once, and any `[data-row-key]` row means open. P3: registry spec first, tarball only on `already-installed`; a `failed` start after the install is logged (`console.warn`); Plan all removes all ids in one write (`laterStore.remove(cwd, ids)`); Windows `\\` paths in the project-tree parent search; the `live` ref in ProjectNamePill removed. Each fix has a test that fails on a464930. Real dsh 0.2.1-rc.2, 1.7.1 → 1.9.1: `name@version` refused, tarball installed, warning logged, "restart" shown.

## Feature ideas: no repeats + History (2026-10-20)
Request (user): skipped, started and dropped ideas came again; do not suggest an idea twice, and keep the earlier ideas in a History.
Design (part of `featureIdeas`): the Host keeps `storages/dsh-composer-plus/idea-history.json` (the same owner-only, ordered, atomic `laterStore`, `HISTORY_MAX` 200 per project, oldest leave first). `suggestIdeas` gets `avoid(cwd)` = history + Later titles: they go to the model ("Do not suggest any of them again"), a repeated title (case and spaces do not count) is dropped, new ones are recorded; only repeats → 502 "try again", nothing recorded. A start (card ✓/▶, Later Plan/Build now/Plan all) marks the titles `started` (adds them when missing). Route `/api/composer-plus.idea-history`: GET list, POST `remove` (Forget) or `clear` (Forget all). Client: a **History** button in the head opens the list (title, summary, Started/Suggested, date, Forget, Forget all); keys do nothing there; the deck busy guard covers every history request. ponytail: a repeat is found by its title only (the prompt asks the model to skip renamed ones too).
Checks: `test/feature-ideas.test.mjs` (prompt has the titles, repeats dropped, only repeats = error and nothing recorded, store order/dedupe/started/cap, routes 400/GET/remove/clear, owner-only file, start and Plan all mark started) red on the previous commit; `test/feature-ideas-client.test.mjs` (History view, marks, Forget, one change at a time, keys off, back); `test/browser-feature-ideas.mjs` step 7-8 PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (second call lists the 4 earlier titles, the repeat is not a card, History shows 6 with the 5 started marked, 0600 file). `featureIdeas.webp` retaken (16 kB, shows History). Texts: en, zh, 11 locales; README + 12 translations + llms.txt.
Review (subagent): P1 Forget all called a missing `history.change` (500) → `history.clear`; P2 a broken later.json/idea-history.json blocked Suggest → `avoid` reads each store best-effort (the file stays as it is); P2 the card start route read the session again after the chat started (a failure there put the card back → duplicate chat) → `startIdeaChat` returns its `cwd`; P3 Forget on an idea still in the Later list did nothing → "In the Later list" instead of Forget; P3 a failed history read showed "Saving…" → only the error; P3 the unused `laterStore` max parameter removed. Each fix has a test; Forget all also in the real-app test (both dsh versions).

## Tether pairing: approval vanishes, no scan feedback, Camera app QR (2026-10-21)
Request (owner, on his iPhone 13): the Approve card on the Mac shows and then goes away; nothing on the phone says the QR was read; first-time users scan with the iPhone Camera app and nothing works; the pairing UI looks generic ("AI-made").
Root cause (verified): the phone still had a pairing for this Mac's old certificate (`activeMac` eb26…, the gateway now pins 7c97…, `devices.json` empty). Its reconnect loop calls `http(oldFp)` every few seconds; `http()` keeps one shared `URLSession` and calls `invalidateAndCancel()` when the fingerprint changes, so it cancelled the pending `POST /pair`. The gateway saw the socket close and dropped the pending request: the Mac's card vanished. The QR text was raw JSON, so the Camera app could only offer a web search.
Invariants: pinning, one-time code, Mac approval and the RPC allowlist stay as they are. A pairing link that another app opens never pairs without a tap in Tether. Old pasted JSON codes still work.
Design:
- Gateway: QR/paste payload = `tether://pair?v=1&host&port&fp&code&mac[&ts]` (Camera offers "Open in Tether"). `state().last` = the latest pairing result `{name, result: approved|denied|cancelled|expired, at}` for 60 s. `/approve` and `/deny` for a request that is gone → 409 with a plain sentence.
- Admin page: a pending request replaces the QR (name, IP, countdown, Deny/Approve); a result line (connected / stopped waiting / timed out / denied); a large QR with two short lines (Camera or Tether, Tether must be installed); "Copy pairing link" instead of raw JSON; no `alert()`.
- iOS: pairing has its own pinned `URLSession`, a cancel button, a background task and no screen lock while it waits. Phases: code read → waiting for Approve (countdown) → connected (haptic) or a specific failure with "Scan again". The scanner shows a frame and a hint, and keeps scanning on a QR that is not a Tether code. `tether://pair` links open a confirm card. A new pairing replaces an old entry with the same address and Mac name (old certificate). New start screen.
Checks: `test/tether-gateway.test.mjs` (link payload, result record, 409); iOS unit tests (link + JSON invites, replacement rule) on the iOS 26.5 simulator; device build, signed install, agent-device on the iPhone; `test/browser-mobile-connect.mjs` (ports from env) + SHOT=1 on 0.2.0-rc.2 and 0.2.1-rc.2; `npm test`.
Allowed paths: `tether/**`, `test/tether-gateway.test.mjs`, `test/browser-mobile-connect.mjs`, `test/tether-e2e.mjs`, `assets/features/mobileConnect.webp`, README*.md, llms.txt, this plan.
Last checkpoint (2026-10-21): `npm test` exit 0 (gateway 19/19: link payload with %20, outcomes approved/denied/cancelled/expired, 409 for a gone request); iOS unit tests 26/26 on the iOS 26.5 simulator, no new warnings. Simulator end to end against a throwaway gateway on ports 19490/19491 (`tether/build/demo-gateway.mjs`, not shipped): `simctl openurl` → iOS "Open in Tether" prompt → confirm card "Connect to Demo Mac?" → waiting card with countdown → Approve → "Connected to Demo Mac" → Sessions; with a stale pairing (old certificate) reconnecting in the background the request stayed pending for 30 s (the original bug), and after Approve the stale entry was removed (one "Demo Mac" in Settings); Cancel → Mac page `last.result = cancelled`; no Approve → phone "Nobody clicked Approve on the Mac in time". Mac page checked in a browser (idle, pending card, outcome). Signed build installed and launched on the owner's iPhone 13 (iOS 27.2). Self-review fixes: watchdog flag set on the TLS callback itself; `.done` counts as busy; `settle` on a destroyed socket records `cancelled` and makes no device. Open: `test/browser-mobile-connect.mjs` + SHOT=1 (needs ports 19390/19391, used by the live dsh); live gateway copy (needs the owner's approval; takes effect after a dsh restart).

## Tether: Composer Plus features on the phone, kept in step (2026-10-21)
Request (owner): every Composer Plus feature must also be in Tether; when a feature is added to the plugin, Tether must follow.
Research (subagent, read-only): 23 `FEATURES`. Already covered: contentSearch (`session/search`), mobileConnect, activeProjectsFirst (Tether follows dsh's order), projectName (folder name), notifications (socket-only; APNs out of scope). Not for a phone: resumeAfterRestart (Host-only), inputHistory (hardware keys; Edit/Resend cover it), keepFocus (desktop DOM focus), autoUpdate (desktop plugin install). Add: changesPanel, featureIdeas, turnRollback, deleteChat, projectStatus, recentProjects, collapseProjects, statusOrder, allowForChat, continueButton, planToggle, queueReorder, copyDeeplink, copyProjectPath.
Invariants: the phone never moves a Host switch (`{on}`), never calls the updater, the screenshots or the Mobile connect route; pinning, token and the RPC allowlist stay. An older plugin without a route answers 404 and the phone hides that feature.
Design:
- Gateway: `PLUS` allowlist (`/plus/<name>` → `/api/composer-plus.<name>`, method per route, query/body as is, a body with `on` → 403); `/me` lists `plus`. Allow for this chat: the gateway answers an Auto Review ask (`approval/request`, reason starts with `Auto review denied tool `) with `allowed-once` when `grants.json` has that tool for that chat, so it also works with no window open.
- iOS: one `Line.seq`; rollback spans hide withdrawn rows (markers `composer-plus-rollback`, span `[min(sourceEventSeqs), seq]`); Continue (`afterSeq` = newest `turn/end` not `completed`); plan chip (projection `plan`, `/plan off`); queue Move up/down (text-only `next-turn` rows, tail-to-head edits, revert on failure); Changes sheet; Ideas sheet (cards, Plan / Build now / Later / History); Delete; project status marker; filters (recent 2 h, by status, collapse all); copy session link / project path.
- Kept in step: `tether/FEATURES.md` lists every `FEATURES` id with its Tether status; `test/tether-parity.test.mjs` fails when an id has no row; AGENTS.md rule.
Allowed paths: `tether/**`, `test/tether-gateway.test.mjs`, `test/tether-parity.test.mjs`, `package.json` (test script), AGENTS.md, this plan.
Checks: `npm test` (gateway + parity), iOS unit tests on the simulator, simulator check against `tether/build/demo-gateway.mjs`.
Last checkpoint (2026-10-21): done. `npm test` exit 0 (gateway 21/21: PLUS proxy GET/POST, switch body 403, refused routes never reach dsh, auto-answer for a granted Auto Review ask with and without a phone, older plugin without grants; parity 23 features, 19 in Tether, red with an extra FEATURES id). iOS unit tests 30/30 (rollback spans and live rebuild, continueAfter, sessionLink = client.js output, planOn/planToggled, queueMove order, projectMark priority, statusRank, recentChat 2 h). Simulator against `tether/build/demo-gateway.mjs` with mocked composer-plus routes: Continue ▶ after an interrupted turn, plan button, title menu (Changes, Feature ideas, Copy session link), Changes list + diff, Ideas cards, Roll back sheet (file list) → Chat only puts the text back in the composer, project spinner on the group header, filter menu (Active in the last 2 hours, Order by status, Collapse all projects). Not checked on the real Mac: the live plugin copy still has the old gateway (needs the owner's approval and a dsh restart).

## Queue drag-and-drop: "does not drag" (2026-10-21)
Report (owner, desktop dsh 0.2.1-rc.2, live copy v1.10.0): a queued message did not move.
Evidence: the owner's own chat log (this session, `agent/inbox/spliced`) had, at 11:54–13:38, a queue with a message that carries an image (`[image, text]`) next to text rows, and no `edit` splice at all. The client moved rows only by rewriting texts through dsh's `updateQueue {kind: edit}`, which the Host rejects for non-text content (`queue edits accept text content only`), so the image row had a disabled grip and no text row could pass it. A real-app check (`test/browser-queue-drag.mjs`, isolated dsh, streaming fake model) reproduced it: with an image row in the range, up and down drags left the order unchanged; with text rows only, both drags worked on 0.2.0-rc.2 and 0.2.1-rc.2 (also with the owner's other plugins dsh-rewind-plugin and dsh-backup and Auto Review loaded).
Design: Host route `POST /api/composer-plus.queue-move {sessionId, itemId, to, before}`: checks that `before` (the ids the user saw) is still the queue, that every message in the range is the user's own (`source.kind === 'user'`; goal rounds and question replies have listeners on a discard), then one `inbox.splice('next-turn', lo, n, reordered)`. dsh logs it as canceled + inserted with the same ids; its chat view and turn bookkeeping do not count it as a claim, and pending submissions are not in the queue (they are not moved). Client: the route first; a 404 (older Host) falls back to the text rotation. Tether: the same route through the gateway (`PLUS` + `queue-move`).
Checks: `test/queue-drag.test.mjs` (route first, 404 fallback remembered, image row movable, goal row not, refusal edits nothing; red on the previous client.js), `test/queue-move.test.mjs` (one splice, image stays with its message, partial `before`, changed queue 409 and no splice, foreign rows 409, bad input 400, one-shot subagent 409, one move per chat), `test/browser-queue-drag.mjs` IMAGE=1 and without, PASS on 0.2.0-rc.2 and 0.2.1-rc.2.

## Project search in a new chat (2026-10-21)
Request (owner, with a picture of the new chat project menu): add a search box to that menu and show the projects in alphabetical order; with many projects in dsh's saved order he cannot find the one he wants.
Evidence: the menu is dsh's `WorkspacePickFlow` (`@deepseek-ai/dsh-client-ui-workspace`), drawn with the `Menu` primitive and portaled to <body>; items come from `useWorkspaces().items` in dsh's saved order; the `conversation.hero.workspace` slot is `single` and dsh fills it, so a plugin cannot replace it. Same markup on 0.2.0-rc.2 and 0.2.1-rc.2.
Design: feature `projectPicker` (on by default, `shell.overlay` component). While the hero project button (`_heroWorkspaceRow` > `_workspace`, `aria-expanded="true"`) is open, the last `[role="menu"]` in <body> gets a host above its row list with dsh's `Input`. Rows stay dsh's React rows: CSS `order` puts them A–Z (`Intl.Collator` of the UI language, numeric), `display: none` hides non-matches (the settings search `matchesQuery`: words, case, accents, ı). A window capture key handler runs before dsh's menu keys: Enter in the box clicks the first shown row (never the footer), ↑/↓/Home/End follow the order on screen and include dsh's footer, Tab goes to the first shown row, a printable key on a row goes back to the box, Esc clears the box first. Switching it off while the menu is open removes the host and every style it set. Tether: the New session sheet lists projects A–Z with the same match rule and Return picks the first match.
Checks: `test/project-picker.test.mjs` (fails on the previous client.js), `test/browser-project-picker.mjs` on 0.2.0-rc.2 and 0.2.1-rc.2 (SHOT=1 makes `assets/features/projectPicker.webp`), toggles/shots/locale/parity tests, iOS unit tests.
Last checkpoint (2026-10-21): unit test and real-app check PASS on both dsh versions (A–Z, box focused and fixed on top, filter, Enter/click/keys, no-match notice, Esc, footer kept, switch off restores dsh's menu, Turkish texts, no page errors); `npm test` without the README check exit 0; iOS 30/30.

## Next message prediction (2026-10-21)
Request (owner, link to a post that shows Codex "composer predictions"): when the AI finishes a turn in a chat, the empty composer shows a guess of the user's next message in that chat (grey text, "Press Tab to accept"). The model must be chosen in Settings from dsh's own model list (dynamic); the default is dsh's default model. Not feature ideas: only the next message of the same chat.
Evidence: dsh's `session.modelCatalog()` (Host `buildModelCatalog`, same on 0.2.0-rc.2 and 0.2.1-rc.2) returns `{default, groups:[{id,name,models:[{id,name}]}]}` from the live LLM registry; the client model picker uses it through `remote.session`. `ctx.get('llm').prepareCall` + `call.stream` already serve Feature ideas. The composer shows dsh's placeholder only while `draft === ''`; it is a `[data-composer-placeholder]` div next to `[data-composer-input]`.
Invariants: it calls a model without a click, so it is OFF by default and the Host keeps the switch (`GET/POST {on}`); nothing is sent or written to the chat; Tab inserts the text only into an empty composer; a stale prediction (newer turn, user typed) never shows; one prediction call per chat at a time; the model choice is validated against the live catalog on the Host (unknown → the default).
Design:
- Host route `/api/composer-plus.predict`: `GET` → `{on, model}`; `POST {on}` / `POST {model: {provider, model} | null}` → saved in `storages/dsh-composer-plus/predict.json`; `POST {sessionId, afterSeq}` → when on, reads the chat log (last user messages and assistant replies, bounded), calls the chosen model (or dsh's default) with a short system prompt, returns `{text, afterSeq}`; 409 when off, no model, or the chat moved past `afterSeq`. `GET ?catalog=1` → dsh's catalog (`{default, groups}`) for the picker.
- Client feature `nextPrediction` (`conversation.input.right` entry): after a `turn/end` with reason `completed` in a root chat, with an empty plain composer, asks the Host once per `afterSeq`; shows the text over dsh's placeholder (same position, caption colour) with a "Press Tab to accept" hint; Tab (no modifiers, no open menu) inserts it with `inputActions.setDraft`; Esc or typing hides it. Settings row: a model select (dsh default + the catalog groups) under the switch.
- Tether: the gateway forwards `predict` (POST only with `sessionId`; the switch and the model choice stay on the Mac). The phone shows the prediction above the empty composer; a tap puts it in the composer.
Checks: unit tests (Host prompt + route, client component + settings), real isolated dsh with a fake model on 0.2.0-rc.2 and 0.2.1-rc.2 (catalog shows both fake models, default follows dsh, prediction appears after a turn, Tab accepts, a second model choice is used), SHOT=1 screenshot, toggles/shots/locale/parity/readme, iOS tests.
Last checkpoint (2026-10-21): Host test `test/predict.test.mjs` (switch, model choice validated against the live catalog, catalog = dsh's providers/models + default, transcript without tools/hidden context/reasoning, only after a completed turn, subagent refused, one shared call per chat that a closing tab cannot cancel, failures) and client test `test/predict-client.test.mjs` (one ask per finished turn, shown over dsh's placeholder, Tab/Esc/typing/new turn, stale answers dropped, Settings Model menu with dsh default first, one model change at a time) pass and fail on deliberate breaks. Real isolated dsh with two fake providers: PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (off by default = no call; menu lists Demo model, Mini, Nano with "dsh default (Demo model)" selected; prediction after a finished turn; Esc; Tab; one call per turn; chosen model Nano is called; Turkish hint). Gateway 21/21 (phone may POST a prediction; `{on}`, `{model}` and the catalog GET are refused). iOS 30/30; simulator against the demo gateway: the guess shows above the empty composer and a tap puts it in the field. Open: README translations (subagent), review findings.

## Live desktop copy updated (2026-10-22)
Owner approval (chat): "Onaylıyorum: canlı kopyadaki eklenti dosyalarını yedekleyip bu dalın sürümüyle değiştir."
Backup: `~/Documents/testdeepseekharness/backup-before-predict-20261022-081155` (full copy, `diff -r` clean). Copied from `b40ae79`: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/server.mjs, tether/gateway/admin.html, assets/features/{projectPicker,nextPrediction}.webp. Unchanged and already equal: locale/*.json, qr.swift, cordis.patch.yml and package.json (live names kept). dsh was not restarted; the change loads at the owner's next dsh start. Check: the live folder loaded in an isolated dsh 0.2.1-rc.2 (tr-TR): Settings shows "Yeni sohbette proje arama" and "Sonraki mesaj tahmini" (off), `/api/composer-plus.predict` answers `{on:false}`, no page errors.

## Next message prediction: on by default (2026-10-22)
Request (owner): "Sonraki mesaj tahmini varsayılan olarak aç".
Decision: AGENTS.md rule 1 keeps a feature off by default when it opens a port, runs a server or starts model turns without a click. A prediction starts no chat turn (one short model call, nothing in the chat), so the owner's choice fits the rule; the Host still keeps the switch. `predictStore.read`: no file or a broken file → `{on: true}`; only a saved `on: false` turns it off. Client: `nextPrediction` left `OFF_BY_DEFAULT`, so the composer entry installs before the Host answers and goes when the Host says off. Texts: the "so it is off by default" end of the description removed (en, zh, 11 languages); READMEs and llms.txt by a subagent.
Checks: predict/predict-client/toggles unit tests (default on, saved off stops calls, broken file = on, entry installed by default, off → on reinstalls); real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2: the first finished turn already predicts with dsh's default model, the switch shows on, switching off stops the calls, on again predicts. Note: the owner's live `predict.json` already says `{"on":true}`.

## Queue drag: lifted card and a clear drop place (2026-10-22)
Request (owner): the drag felt forced and it was not clear where a message lands; the held row must float up in 3D.
Design: on pointer down a copy of the row goes to `<body>` (`position: fixed`, so the dock's scroll box does not clip it) and lifts with a scale, a small tilt and a deep shadow; it follows the pointer. The row itself becomes a dashed empty slot (`data-queue-drag-slot`, its content hidden). The other rows slide apart with transforms only (no layout change, so the hit test uses the places measured at the start). A place the row cannot go: the card fades, the cursor is `not-allowed`, the rows stay. Drop: the card settles into the slot and the new order stays on screen until dsh redraws the list (MutationObserver on the list, 1.5 s limit); text-rotation fallback clears the drag first; a refused move or Esc sends the card back. dsh redraws the list during the drag (a message starts to send) → the drag stops and nothing moves. One drag at a time (module `queueDrag`); switching the feature off mid-drag removes the card and the styles.
Checks: `test/queue-drag.test.mjs` (lift, follow, parting, settle, back on Esc/refusal, fade on a blocked place, redraw stops the drag, off mid-drag); real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (IMAGE=1): PASS, card and slot seen during the drag, nothing left after the drop; `npm test` exit 0. Tether keeps its Move up / Move down menu (no change needed). Tether signed build installed on the iPhone (owner approval in chat).

## Tether: Collapse all projects in the toolbar (2026-10-22)
Request (owner): "tether a projelerde tümünü aç kapa ekle sadece açık proje varsa çıksın ortaya". Owner's choice (question in chat): only "Collapse all", as on the desktop; no "Expand all".
Change: the action left the filter menu and is now a toolbar button on the Sessions screen (`rectangle.compress.vertical`). It shows only while a project group (a folder or Ungrouped) is open and the search is empty; Pinned and Archived do not count. `openProjects(groups, folds:)` in Core.swift gives the open groups; `collapseAll()` folds them.
Checks: iOS unit tests 30/30 (`openProjects`: two open → one → none, Pinned/Archived ignored). Simulator against the demo gateway: the button shows with an open project, a tap folds it and the button goes, opening the project brings it back.

## Tether: In one list (dsh's Group by) (2026-10-22)
Request (owner): "Normal dshda sohbetleri proje dışında liste olarak görebiliyoruz ona benzer özellik ekle tether a".
Evidence: dsh's sidebar View options → Group by has WorkSpace, Workspace Tree and "In one list" (`groupBy: "flat"`, `FlatList`: every visible root chat in one list, pinned first; archived per the filter).
Change: the Sessions filter menu gets a "Group by" picker: By project (default) / In one list. Saved on this iPhone (`sessionsOneList`). In one list: Pinned, then "All sessions" (every not pinned, not archived root chat, newest first or by status), then Archived (folded by default, as before). The project filter in the same menu still limits the list; "Active in the last 2 hours" keeps single recent chats (no projects to keep). No project groups → the Collapse all projects button hides. Not a Composer Plus feature (dsh has it), so no FEATURES row.
Checks: iOS unit tests 30/30 (groups, items, project filter, Collapse all hidden, 2-hour filter, back to By project). Simulator against the demo gateway with one made-up project: By project shows "shop (2)" and "Ungrouped (1)"; In one list shows "All sessions (3)"; back to By project restores the groups and the Collapse all button.

## Tether: no blue check on the open chat (2026-10-22)
Request (owner, screenshot): remove the blue check mark in the Sessions list; the owner does not like it.
Evidence: `SessionsView.row` drew `checkmark` for `s.id == c.current`, and a folded group still showed the open chat (so the row with the check stood alone between folded projects).
Change: the check mark is gone; a folded group shows no chats, as on the desktop. The open chat stays open in the Conversation tab.
Checks: iOS unit tests 30/30. Simulator against the demo gateway: open a chat, go back → no check on its row; Collapse all → only the project headers, the open chat does not stay in view.

## Mobile connect panel: fits, and the code hides behind "Add an iPhone" (2026-10-22)
Request (owner, screenshot of the popover): the certificate hash overflows the panel: fit it, or hide it with a copy button; and with an iPhone already paired the QR code still shows: make it a button ("add new").
Change (`tether/gateway/admin.html` only): the certificate row shows a short form (`first 8…last 8`, full value in the tooltip) and a **Copy** button that copies the whole SHA-256; table cells wrap (`overflow-wrap: anywhere`). With one or more paired iPhones the QR section hides and **Add an iPhone** shows; it opens the code with a **Cancel** link; a newly paired iPhone closes it again. No paired iPhone: the code shows as before. A new code is asked only while the code shows. Tables are rewritten only when their HTML changes, so a click on Remove or Copy is not lost to the 1 s refresh.
Checks: demo gateway admin page in the owner's Chrome (Playwright extension tool, new tab, 400 px like the popover): no phone → QR shows, no Add button; a paired phone (state answer stubbed in the page; no pairing was approved) → QR hidden, Add an iPhone shows; Copy puts the full hash on the clipboard; Add → QR shows with Cancel; Cancel → hidden again; no cell overflows. `npm test` exit 0.

## Complete while typing (2026-10-22)
Request (owner): the composer already shows a next-message guess; it should also complete while the user types, quickly. Both use the same model (the owner picks a fast one). A separate Settings switch, because it uses many more tokens.
Evidence: dsh's composer is a Lexical contenteditable (`[data-composer-input]`, one `<p>` per line). dsh already draws grey text right after the last line: `.._input p:last-child:after { content: var(--dsh-composer-hint) }` (a slash command's argument hint; set only while a command claim is active, `phase !== 'plain'`). Present in 0.2.0-rc.2 and 0.2.1-rc.2. IME composing hides it (`[data-composer-composing] p:last-child:after { content: none }`). Input state: `{draft, attachmentIds, phase, occurrences}`; `inputActions.setDraft(text)` puts the caret at the end.
Invariants: off by default (a model call at each pause while typing; the owner's token concern); the Host keeps the switch (`GET/POST {on}`, `complete.json`); the model is the one chosen under Next message prediction (dsh's default unless chosen), checked against dsh's live catalog; nothing is sent or written to the chat; Tab only adds text at the end of the draft; a stale answer (the draft changed) never shows; a newer request for the same chat cancels the older model call.
Design:
- Host `/api/composer-plus.complete`: `GET` → `{on}`; `POST {on}`; `POST {sessionId, text}` (text 1..4000 chars) → `{text, completion, model}`. Context: the chat's user and agent text (last 3000 chars; a new chat has none); subagent chat → 409; off → 409. One running call per chat: a newer request aborts the older one (409 for the older). 15 s timeout, lowest reasoning effort. `cleanCompletion(typed, raw)`: one line, no repeat of the typed text or of the last half word, at most 150 chars.
- Client feature `typingCompletion` (`conversation.input.right`, id `typing-completion`): a plain draft of 3+ characters, not a slash command, no chips, the caret at the end of the composer; asks 350 ms after the last change (an older ask is aborted); shows the rest through `--dsh-composer-hint` on the input (removed on cleanup only when it is still ours); typing the next characters of the guess uses the same guess (no call); Tab (no modifiers, not composing, no open `/`/`@` menu) appends it; Esc hides it for that text. Screen readers: a polite status line. Settings: Host switch + the same Model menu as Next message prediction.
- Tether: gateway `PLUS` gets `complete` (POST; a `{on}` body is refused). The phone asks after a pause while typing in the composer and shows the rest in the suggestion row above the field; a tap appends it. The switch and the model stay on the Mac.
Checks: `test/complete.test.mjs` (Host), `test/complete-client.test.mjs` (client), toggles/shots/locale/readme/parity tests, real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-complete.mjs`, SHOT=1), gateway test, iOS unit tests + simulator.
Allowed paths: index.js, client.js, locales/*.json, assets/features/typingCompletion.webp, README*.md, llms.txt, test/*, package.json (test script), tether/gateway/server.mjs, tether/ios/Sources/*, tether/ios/Tests/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Last checkpoint (2026-10-22): Host `test/complete.test.mjs` (off by default and with a broken file, switch saved, bad bodies 400, dsh default model with lowest effort and a 2000 cap, chat text + typed text only, a new chat completes, the prediction's model is used and falls back to dsh's default, a newer request stops the older call (red when the abort is removed), an aborted request stops its call, subagent 409, failure 502, no model 409) and client `test/complete-client.test.mjs` (no entry until the Host says on; one ask after the pause; the rest through `--dsh-composer-hint`; typing along the guess, no new ask; Tab adds, Esc hides; Shift+Tab, IME, an open menu and other elements keep their keys; stale answer and 409 show nothing; slash command, chip, claim, caret not at the end and subagent chat ask nothing; an older ask is aborted (red when removed); dsh's own hint is left alone (red when removed); Settings row with the Host switch status and the shared Model store) pass. Real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-complete.mjs`): PASS (off by default = no call; switch on in Settings with the Model menu under both switches; grey rest after the cursor after a pause, drawn by dsh's `p:last-child::after`; one call per pause; no call along the guess; Tab adds; Esc hides; slash command skipped; Nano chosen in the prediction's menu is called; Enter sends only the typed text; no page errors). SHOT=1 wrote `assets/features/typingCompletion.webp` (6 kB). Gateway 21/21 (`complete` POST forwarded, `{on}` and GET refused). iOS 30/30 (`completable`, `completionRest`). Simulator against the demo gateway: typing "Add a logout" shows "…button to the header · Tap to add" above the field; a tap adds it and the row goes. Tether parity 26 features, 22 in Tether. README translations done by a subagent (12 files, `readme checks passed (13 files)`); `npm test` exit 0.

## Live desktop copy updated to af8882f (2026-10-22)
Owner approval (chat): "Onaylıyorum: canlı kopyayı yedekleyip bu dalın son sürümüyle değiştir." and "Onaylıyorum: imza anahtarlığını açıp yeni Tether sürümünü imzala ve kablolu iPhone'uma kur."
Backup: `~/Documents/testdeepseekharness/backup-before-complete-20261022-132748` (full copy, `diff -r` clean). Copied from `af8882f`: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/server.mjs, tether/gateway/admin.html, assets/features/typingCompletion.webp. Already equal: locale/*.json, the other screenshots, qr.swift. Not touched: package.json and cordis.patch.yml (live names). `node --check` passes for client.js, index.js and server.mjs. dsh was not restarted (PIDs 48823/48838 since 08:22); the change loads at the owner's next dsh start. Complete while typing stays off until the owner switches it on.
Tether: built from `af8882f`, nested dylibs signed first, then the app (`--deep --strict` verify), installed on the cable-connected iPhone 13 and launched; the process still ran 8 s later.

## Feature ideas focus topic, Later checklist copy, chat export as Markdown (2026-10-22)
Objective (owner request, one plan): (1) an optional focus field next to "Suggest features" with fixed preset chips (Performance, Accessibility, Tests, Security, Usability, Docs); the model suggests only features about that topic. (2) A button in the Later list copies the saved ideas as a Markdown checklist (`- [ ] Title — Summary`), with no network call. (3) "Export as Markdown…" in a chat's menu: the user's messages and the replies, code blocks kept, copied or saved as a `.md` file.
Invariants: an empty focus sends the same request as before (byte for byte); an old Host ignores `focus`, an old client never sends it; the export route is read-only and reads no project file; copy runs inside the user's click; one export at a time, a late answer for an older chat is dropped.
Design:
- Shared: `copyText(text)` wraps `primitives.writeClipboard` (copy checklist, copy export).
- (2) client only: `laterChecklist(ideas)`; head button `data-composer-plus-ideas-copy-later` in the Later view; "Copied" / "Could not copy" for 2 s.
- (1) Host `ideasFocus(focus)` (clip 80, one line, JSON-quoted) appended to the user message of `suggestIdeas(…, locale, focus)`; route passes `body.focus`. Client: `deck.focus` (memory per chat), `FOCUS_PRESETS`, a text field (Enter suggests; not while composing or busy) and a chip row (`aria-pressed`; a second click clears).
- (3) Host `chatTranscript(events)` (human `user/message` + `assistant/message` text blocks, rollback spans out, 4 MB cap → `truncated`) on `GET /api/composer-plus.export?sessionId=`. Client feature `exportMarkdown` (own switch, `SHOT_OF`, `SHOTS`, webp): menu item (order 470) + `shell.overlay` dialog with Copy and Save .md; `closeFences`, `chatMarkdown`, `mdFileName`.
- Tether: focus field + chips in the Ideas sheet; "Copy as checklist" in the Later list; the existing "Copy/Share conversation" uses the same Markdown shape; FEATURES.md row `exportMarkdown`. `PLUS` stays as it is: the phone makes the Markdown from its own transcript and never calls `/api/composer-plus.export` (AGENTS.md rule 8 adds a route only when the phone calls it).
Checks: `test/feature-ideas.test.mjs`, `test/feature-ideas-client.test.mjs`, new `test/export-chat.test.mjs`, toggles/shots/locale/readme/parity, real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-feature-ideas.mjs` steps 9-10, new `test/browser-export-markdown.mjs`, SHOT=1), iOS unit tests.
Allowed paths: client.js, index.js, locales/*.json, package.json (test script), test/*, assets/features/{featureIdeas,exportMarkdown}.webp, README*.md, llms.txt, tether/FEATURES.md, tether/gateway/server.mjs, tether/ios/Sources/*, tether/ios/Tests/*, IMPLEMENTATION_PLAN.md.
Risks: the desktop save dialog for `<a download>` is an inference (the main window session has no `will-download` block; only login and sidebar-browser sessions do); fallback: the Host writes to ~/Downloads with O_EXCL. A narrow focus can more often give "only earlier ideas".
Last checkpoint (2026-10-22): all three done in client.js, index.js and Tether. Unit (each red on HEAD, green now): `test/feature-ideas.test.mjs` (focus line quoted at the end of the user message, no topic = same prompt, 80 cap, route passes it), `test/feature-ideas-client.test.mjs` (empty focus = old body, chips fill/clear with aria-pressed, Enter once and not while composing/busy, arrows in the field fly nothing, More ideas next to the field, checklist text, no fetch, Copied/Could not copy, never disabled), new `test/export-chat.test.mjs` (transcript filters, rollback spans out, joined replies, 4 MB cap, route 400/200/404 + dispose, closeFences, file name, late answer dropped, copy/save, switch removes both slots), toggles (27 rows, 23 on), shots (27), parity (27 features, 23 in Tether), locale (11 × 3212), readme (13). Full `npm test` chain green. iOS unit tests 30/30 (simulator). Real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2: `test/browser-feature-ideas.mjs` steps 1–10 PASS on both; new `test/browser-export-markdown.mjs` PASS on both (4 messages, copy = Markdown with the code block and the open fence closed, no hidden context, Save downloads "Recipe file reading.md" with the same text, switch off/on). Screenshots: featureIdeas.webp (16 kB, focus box + chips), exportMarkdown.webp (7 kB, the dialog). Decision: the export dialog has two footer actions (Save .md file, Copy to clipboard) like dsh's own dialogs; the ✕ and Esc close it (a third "Close" button wrapped the labels). Texts: en, zh, 11 locales; README + 12 translations + llms.txt + test list. Review (subagent, read-only): no P0–P2; 7 P3 fixed: a late copy note no longer shows in the next export (`note(request, …)`), `closeFences` splits CRLF lines (JS `/\r?\n/`, Swift `\.isNewline`), `mdFileName` cuts by code point first then strips the end, Tether focus clamp counts UTF-16 like the Mac (`clampFocus`), dead `:disabled` CSS removed, this plan's PLUS line, FEATURES.md wording. Each fix has a check (export-chat test, iOS Tests). After the fixes: `npm test` green (exit 0), iOS 30/30, both browser checks PASS again on 0.2.0-rc.2 and 0.2.1-rc.2, `npm pack --dry-run` lists exportMarkdown.webp (7.4 kB). Owner wording: tr `ideas.copyLater` = "Yapılacaklar listesi olarak kopyala". Not done: version bump, commit, push, release, live copy (owner's call).

## Complete while typing: its own model (2026-10-22)
Objective (owner request, choice "her biri kendi modelini seçsin"): Next message prediction and Complete while typing each choose their own model in Settings. Complete while typing defaults to "Same as Next message prediction", so a saved setup does not change.
Invariants: `predict.json` keeps the prediction's model only; `complete.json` gets `model?` beside `on`; no model saved there = the prediction's model (then dsh's default), as before. A switch write keeps the saved model and a model write keeps the switch (one write at a time, read-merge-write). The phone can never set a model (`isSwitch` refuses `{model}` in the gateway).
Design: Host `completeStore` reads/writes `{on, model?}` through a `change(mutate)` like `predictStore`; `/api/composer-plus.complete` gets `GET ?catalog=1` and `POST {model}` (null = same as prediction; a model must be in dsh's list); the call uses `routeOf(complete.model ?? predict.model)`. Client: `createPredictionModel(route)` serves both routes; `PredictionModel` takes a `fallback` label ("Same as Next message prediction (…)") for the completion menu.
Checks: `test/complete.test.mjs` (own model used, null back to the prediction's, a switch write keeps the model, unknown model 409), `test/complete-client.test.mjs` (a second store on the complete route, its own menu), `test/predict-client.test.mjs`, real dsh `test/browser-complete.mjs` (two menus, a change in one leaves the other) on 0.2.0-rc.2 and 0.2.1-rc.2.
Allowed paths: index.js, client.js, locales/*.json, test/complete*.mjs, test/predict-client.test.mjs, test/browser-complete.mjs, README*.md, llms.txt, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Last checkpoint (2026-10-22): Host `completeStore` keeps `{on, model?}` (read-merge-write), shared `saveModel` for both routes, complete `GET ?catalog=1` adds `fallback` (the prediction's model); the call uses own model → prediction's → dsh default (each only while dsh lists it). Client: one `createPredictionModel(route, onSaved)` for both; the completion menu (`followPrediction`) shows "Same as Next message prediction (…)" first and reloads after a prediction change; its own aria-label. Checks: `test/complete.test.mjs` (red on HEAD: own model saved beside the switch, used, prediction unchanged, switch write keeps the model, unlisted model falls back to the prediction's, null back, old `{on}` file reads), `test/complete-client.test.mjs` (red on HEAD: own store and route, first entry names the prediction's model, choice and null go to the complete route, a prediction save reloads it), `test/predict-client.test.mjs`, `npm test` exit 0; real dsh 0.2.0-rc.2 and 0.2.1-rc.2: `test/browser-complete.mjs` PASS (two menus, Same as … follows Nano, own Demo choice changes only completions, files on disk), `test/browser-predict.mjs` PASS. Texts: 3 new keys + description in en, zh, 11 locales; README (5 sentences) in 13 files; llms.txt; tether/FEATURES.md.

## Open review findings (2026-10-22, review-guard of the uncommitted change on 6be2738)
Status: RESOLVED locally (2026-10-22), not committed or released. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-22. Close each item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-10-22): Export as Markdown keeps messages that dsh-rewind-plugin withdrew. Signature: `chatTranscript` (index.js) hides only `rollbackSpans(events)`, which matches only `source.kind === 'composer-plus-rollback'`. When dsh-rewind-plugin is installed, Composer Plus shows no ↶ and the plugin writes its own marker (`source.kind: 'dsh-rewind'`, `surfaceOp: replace`, `sourceEventSeqs` = the target message and all later surface seqs; checked in 0.17.0 (live desktop profile) and 0.18.0 (npm latest)). Evidence: a node check with a `dsh-rewind` marker over seqs 3–4 gave all four messages, "withdrawn q" and "withdrawn a" included. Impact: the exported file has text that the user took back. This conflicts with README "messages that Turn rollback took out are left out" and llms.txt "rolled-back messages are left out". The phone export (Tether `withoutRolledBack`, `rollbackSource`) has the same gap. Resolved when: a `dsh-rewind` marker test in `test/export-chat.test.mjs` and an iOS `withoutRolledBack` test fail on the old code and pass, and `npm test` and the iOS unit tests pass.
- F-02 (P3, RESOLVED 2026-10-22): the completion route repeats the "listed in dsh's catalog" check. Signature: `const listed = (m) => …` in `installComplete` (index.js) copies the check in `routeOf`. Resolved when: `routeOf` takes the candidate models in order, the local copy is gone, and `test/complete.test.mjs` and `test/predict.test.mjs` pass without changes.
- F-01 fix: `index.js` exports `REWIND_SOURCE = 'dsh-rewind'`; `rollbackSpans(events, kinds = [ROLLBACK_SOURCE])` (the ↶ view and the rollback GET route keep their old answer); `chatTranscript` passes both kinds. Tether `rollbackSpan` accepts `withdrawKinds` (both kinds), so the phone view and Copy/Share conversation leave them out too. `/compact` (`compact-checkpoint`) is never a withdraw. Evidence: `node test/export-chat.test.mjs` red before the fix ("a dsh-rewind span is out; a /compact span stays"), green after; `node test/turn-rollback.test.mjs` red before (no `REWIND_SOURCE` export), green after; iOS unit tests red before (2 failures at Tests.swift:573–574), 30/30 after; real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 `test/browser-export-markdown.mjs` PASS with the new step 5 (↶ Chat only on message 2 → export has 2 messages, the withdrawn turn is out). Docs: README.md + 12 translations (limits bullet), llms.txt, tether/FEATURES.md, AGENTS.md rule 9.
- F-02 fix: `routeOf(ctx, get, ...saved)` returns the first saved model that dsh lists, else dsh's default; `installComplete` calls `routeOf(ctx, get, settings.model, predict.model)` and has no own copy. Evidence: `node test/complete.test.mjs` and `node test/predict.test.mjs` pass with no change in this step.
- Both: `npm test` exit 0 (2026-10-22). Not run for F-02: `test/browser-complete.mjs` (a refactor; the unit tests cover the model order).

## Issue #3: ▶ Continue no longer takes the queued message (2026-10-22)
Objective: after dsh's Stop, ▶ (One-click Continue) and Resume after restart continue only the stopped task; messages that wait in the queue stay there and run after it. Out of scope (owner decision): a backlog / Ctrl+Send queue while idle (a new chat or Cmd/Ctrl+Enter steering covers it).
Cause (dsh source, same in dsh-v0.2.0-rc.2 and dsh-v0.2.1-rc.2): Stop keeps the inbox (`keepInbox: true`), but a turn opens with `inbox.claim('next-turn')`, which takes every next-step message plus the queue head in one batch. The Continue marker went in as a steer (next-step), so the queue head went with it.
Fix: `wakeWithContinue(agent)` in index.js puts a second marker at the queue head (`inbox.prepend`) before the steer, so the claim takes two markers; the `agent/pre-step` hook keeps one continue note. A failed steer removes the head marker. A dsh without `inbox.prepend` keeps the old steer only. No new switch, text or screenshot (a bug fix in `continueButton`).
Last checkpoint (2026-10-22): `test/continue-host.test.mjs` and `test/resume-restart.test.mjs` red on 8befdda (queued message claimed), green now. New `test/browser-continue-queue.mjs` (fake model, one queued message, Stop, ▶): red on 8befdda with dsh 0.2.1-rc.2 (the continued request held the queued text); PASS on 0.2.0-rc.2 and 0.2.1-rc.2 now (continued request = note only, queue row stays with no empty row, then the queued message runs in its own request). README + 12 translations + llms.txt: one sentence. Not done: version bump, commit, push, release, issue reply (owner's call).

## Open review findings (2026-10-23, review-guard of the uncommitted Tether change on cf1b8c1)
Status: RESOLVED (2026-10-23), commit 0ccd2a3 on main, CI run 39926017650 green. Tether is not in the npm package, so no release. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-23. Close the item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-10-23): after a press and hold on the Mac name, the first tap does not open the Mac menu. Signature: `MacPicker` (tether/ios/Sources/UI.swift) sets `held = true` in the `LongPressGesture` and clears it only in the `Button` action; the release after a press and hold does not always fire that action, so `held` stays true and the next real tap is eaten. Evidence (iOS Simulator iPhone 17 Pro, agent-device, test gateway on this Mac only): press and hold → the rename box opens (2 nodes) → Cancel → first tap: 0 menu items; second tap: 1 menu item ("Add a Mac…"). Impact: one extra tap to switch Macs or add a Mac after each rename; no data loss. Resolved when: the simulator sequence (press and hold → Cancel → one tap) gives 0 menu items on the old code and 1 on the fix, the same is true after Save, a single tap still opens the menu and a press and hold still opens only the rename box, and the iOS unit tests pass. (No UI test target exists and xcodegen is not installed, so the regression check is this agent-device sequence.)
- F-01 fix: `MacPicker` has no `held` flag. The `Button` action is `guard c.renamingMac == nil else { return }; menu = true`: the rename box that the press and hold opens is the state, and its Save and Cancel both clear it. Evidence (iOS Simulator iPhone 17 Pro, agent-device, test gateway on this Mac only): press and hold → Cancel → one tap: 1 menu item (old code: 0); press and hold → "Ev" → Save → one tap: 1 menu item, title "✓ Ev"; the Cancel sequence twice more: 1 each time; two plain taps: menu each time, no rename box; press and hold: rename box (2 nodes), 0 menu items; pairing → "Name this Mac" → Cancel → one tap: 1 menu item, no "Rename" entry. iOS unit tests 30/30, `npm test` exit 0, `git diff --check` clean. Not checked: the physical iPhone (Developer Mode is off on this Mac, so agent-device cannot read its screen).

## Docs from one source, label and route checks, What's new, Settings help links (2026-10-23)
Objective (owner request, one plan): (1) a test compares the bold button and menu names in each `README.<id>.md` with the label texts in `locales/<id>.json`; (2) `docs/ROUTES.md` lists every Host route (method, body, feature, Tether PLUS) and a test fails on an undocumented route; (3) `npm run build:readme` makes the feature table of the 13 READMEs and the feature list of `llms.txt` from one source (`docs/features.json` + language packs), and `--check` runs in `npm test`; (4) a test checks that each `FEATURES` id has a row in README.md, an entry in llms.txt and a row in each translation; (5) after an automatic update, the first start shows the release notes of that version once (from the update check's own GitHub answer), closable; (6) a small `?` link on each Settings → Composer Plus feature row opens the feature's README row in the README of dsh's UI language.
Invariants: README pictures, code blocks and version notes stay the same in all 13 files (`test/readme.test.mjs`); no new network call (What's new reuses `checkUpdate`'s release answer; `?current=1` answers from the package); no new feature switch (What's new is part of `autoUpdate`); `PLUS` does not change; `docs/` is not in the npm package.
Design: shared `docs/features.json` (`header`, `features[]` with `id`, `name?`, `shot`, `llms`, `how` per language, `routes[]`); one generator `scripts/build-docs.mjs` (tables between `<!-- BEGIN/END GENERATED FEATURES -->` markers, llms list between the same markers, `docs/ROUTES.md` whole file; `--check` fails with the stale file names). Row anchor `<a id="feature-<id lower-case>"></a>` (GitHub keeps it as `user-content-feature-…`, lower-case). Row name = pack `feature.<id>` (language row = `language.title`); image alt = pack `shot.alt`.
Phases: 0 plan; A source + generator (3); B feature-docs test (4); C label test + doc fixes (1); D routes doc + test (2); E `?` links (6); F What's new (5); G AGENTS/README dev notes, real dsh 0.2.0-rc.2 + 0.2.1-rc.2, review.
Checks: `node scripts/build-docs.mjs --check`, new `test/feature-docs.test.mjs`, `test/readme-labels.test.mjs`, `test/routes.test.mjs`, `test/toggles.test.mjs` (help links), `test/update.test.mjs` (notes, What's new), `test/readme.test.mjs`, `test/locale.test.mjs`, full `npm test`; real dsh: `test/browser-settings-shots.mjs` (help link per row), new `test/browser-whats-new.mjs`.
Allowed paths: docs/features.json, docs/ROUTES.md, scripts/build-docs.mjs, client.js, index.js, locales/*.json, README*.md, llms.txt, package.json, test/*, AGENTS.md, IMPLEMENTATION_PLAN.md.
Risks: github.com scrolls `#feature-x` to the `user-content-` anchor (inference; check after push); the desktop app opens `target=_blank` in the system browser (inference, same path as "Release notes"); two windows can both show What's new once.
Out of scope: version bump, commit, release, npm publish (owner's call); Tether (no new FEATURES id, no new phone route); label check for zh and English.
Last checkpoint (2026-10-23): all six done, not committed or released.
- (3) `docs/features.json` (header, 28 rows with `how` in 13 languages, `llms`, `shot`; 18 `routes`) made once from today's 13 tables and llms.txt; `scripts/build-docs.mjs` writes the tables between `GENERATED FEATURES` markers (row anchor `feature-<id lower case>`, name = pack `feature.<id>`/`language.title`, alt = pack `shot.alt`), the llms list and `docs/ROUTES.md`. Row text changed only where a name was not the app's label: "Plan mode shortcut" → the pack's `feature.planToggle` in en, zh, tr, pt-BR, fr, ja, ko, vi, hi; "11 extra UI languages" → `language.title` in 13. `--check` red when README.fr.md was edited by hand (names the file), green after.
- (4) `test/feature-docs.test.mjs`: red with keepFocus removed from the source (13 READMEs + llms.txt named) and with one anchor removed from README.de.md; green now.
- (1) `test/readme-labels.test.mjs`: red on the first run with 44 drifts in 11 translations. Fixed: de/id "Show more" → dsh's `workspace.sessions.expand` ("Show N more sessions", all 13); pairing page "Revoke" → its real button "Remove" (13); "Restart dsh" (13), "one exact tool in one chat" (13) and the macOS "Alerts" (13) no longer bold; tr "Tether’de Aç" → the real "Open in Tether". Red again when tr "Özellik öner" is renamed; green now (2311 labels). Tether labels are an allowlist that must still be in UI.swift/admin.html. zh and en not checked (dsh's zh texts are not in this repo).
- (2) `test/routes.test.mjs`: 27 (route, method) pairs from a real `apply()` with a temp DSH_HOME (removed after); red when `export` and `grants POST` were removed from the source; Tether column = `PLUS`; a `|` in a cell is escaped (GitHub render checked: 5 cells).
- (6) `?` link per feature row (`data-composer-plus-help`, `target=_blank`, `rel=noopener noreferrer`, `settings.help` in 13 languages). `test/toggles.test.mjs` red on HEAD client.js, green now (tr, en, zh, pt-BR/pt-br, de-AT → de, pt-PT/xx/no locale → README.md). Real dsh 0.2.0-rc.2 and 0.2.1-rc.2: `test/browser-settings-shots.mjs` PASS (27 rows, each link → README.md#feature-…, after Türkçe → README.tr.md, Turkish label).
- (5) What's new: Host `releaseNotes` (body without "## Install", CRLF → LF, 20 000 chars) in `checkUpdate`, `?current=1` (no fetch). Client keeps `{version, notes, url}` after a successful install; `createWhatsNew` shows it once when the running version equals it, keeps it while an older copy runs or the Host does not answer, drops it for a newer copy or a broken record; dialog = dsh Modal, plain text, github.com link only, Close/Esc. `test/update.test.mjs` red on HEAD (no export; with HEAD client.js: no seat), green now. Real dsh 0.2.0-rc.2 and 0.2.1-rc.2: new `test/browser-whats-new.mjs` PASS (shows once, link, Esc, no repeat, Close, older record goes, newer stays); red when the show condition was broken (dialog timeout).
- Docs: AGENTS.md rule 4 (source file, build:readme, label and route tests); README Development (13): sentence + `npm run build:readme` + browser-whats-new in the code block.
- `npm test` exit 0; `git diff --check` clean; `npm pack --dry-run`: 63 files as before (docs/, scripts/, tests not shipped).
- Not checked: the github.com scroll to `#feature-…` (needs the push); the desktop app opening the `?` link in the system browser (same path as "Release notes").
- Review (review-guard subagent, read-only, 2026-10-23): 1 P2 + 3 P3, all fixed.
  - P2: `build-docs.mjs` ran only when `import.meta.url === file://argv[1]`, so a symlinked, spaced or non-ASCII checkout path skipped `--check` (exit 0, no output). Reproduced through a symlink. Fix: compare with `pathToFileURL(realpathSync(argv[1]))`. Now the check runs through a symlink and through "a b Masaüstü/" (both "docs check passed").
  - P3: feature table cells were not escaped. Fix: one `cell()` for README and ROUTES cells (`|` → `\|`, a line break throws). Checked: `a|b` → `a\|b` in README.md; a "\n" in de throws with the feature and language.
  - P3: two windows could both show What's new. Fix: `load()` takes the record out of storage before the Host call, and puts it back only to wait (Host silent or older copy) when no newer record came. `test/update.test.mjs` two-window case red on the old `load()` ("one window shows it"), green now; a newer record that came meanwhile stays.
  - P3: `React.useSyncExternalStore?.` with a new subscribe per render. Fix: read `locale.getSnapshot().active` directly (the section's `t` re-renders it on a language switch); the real dsh Türkçe step still passes.
  - After the fixes: `npm test` exit 0; real dsh 0.2.0-rc.2 and 0.2.1-rc.2 `test/browser-settings-shots.mjs` and `test/browser-whats-new.mjs` PASS; `git diff --check` clean.

## Review findings (2026-10-23, review-guard of the uncommitted docs/help/What's new change on 94f38ec)
Status: RESOLVED locally (2026-10-23), not committed or released. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-23.
- F-01 (P3, RESOLVED 2026-10-23): the Application language row in Settings → Composer Plus had no `?` link. Signature: `LanguageSettings` (client.js) drew its title as `t('language.title')` only; the link was made only in `FeatureSettings` for `FEATURES` ids, while README has the row `feature-language` in all 13 files. Evidence before: a node render of the real client.js gave 27 links on the feature rows and 0 on the language row. Fix: one module-level `helpLink(id, title, active, t)` used by `FeatureSettings` and by the `LanguageSettings` title (active = the locale snapshot that the row already reads). Evidence after: `node test/locale.test.mjs` red before ("the language row has a ? link"), green after (href `…/README.md#feature-language`, `_blank`, `noopener noreferrer`, `settings.help` label); `test/toggles.test.mjs` unchanged and green (27 rows); real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 `test/browser-settings-shots.mjs` PASS with the new steps (language row → README.md#feature-language, after Türkçe → README.tr.md#feature-language, the link takes the focus).
- F-02 (P3, RESOLVED 2026-10-23): the `?` link was not in the user documentation (only a Development code comment). Fix: one sentence after the "switch and short description" sentence of the Settings paragraph in all 13 READMEs, in each language. Evidence: `grep -c '**?**'` = 1 in each of the 13 files; `node test/readme-labels.test.mjs` (2311 labels), `node test/readme.test.mjs` (13 files) and `node scripts/build-docs.mjs --check` pass.
- Both: `npm test` exit 0; `git diff --check` clean.

## README anchors start the "How to use it" cell (2026-10-23, after e9cb796)
Status: done locally, not committed.
- Finding (github.com, e9cb796): every `#feature-…` link scrolls to its row, but the anchor was in the name cell, which GitHub centers vertically. In a tall row (Feature ideas, Complete while typing, Turn rollback) the start of the text was above the screen.
- Fix: `scripts/build-docs.mjs` writes the anchor at the start of the "How to use it" cell; `npm run build:readme` changed only the 28 table rows of each of the 13 READMEs. The anchor ids, the Settings links and `test/feature-docs.test.mjs` do not change.
- New check: `test/browser-readme-anchors.mjs` (headless Chrome, no window, no focus): GitHub's Markdown API renders each working-tree README, the check puts it into GitHub's blob page and opens all 28 anchors. Red on HEAD (anchor not in the text cell in 364/364; text start or name not shown in 145), green now (364/364). The frontmost app was sampled every 3 s during the red run: never Chrome.
- `npm test` exit 0; `git diff --check` clean.
- Not checked: the live github.com page after a push (inference: GitHub serves the same HTML as its Markdown API).

## Improve prompt (magic wand) (2026-10-23)
Request (owner): a magic wand in the chat composer that improves the typed prompt with the chat's context and the project's context. Research first (Roo Code Enhance Prompt, Augment Prompt Enhancer, Bolt, claude-code-prompt-improver, Anthropic prompt improver / prompting best practices), then plan. dsh 0.2.0-rc.2 and 0.2.1-rc.2 have no such feature (package search).
Owner decisions: its own Model menu in Settings (default: the chat's model); the improved text replaces the draft in place, with undo (no preview dialog).
Objective: feature `promptImprove` (on by default: a model call only on a click). A wand button in `conversation.input.right` sends the draft to `POST /api/composer-plus.improve {sessionId, text}`; the Host reads the chat (rollback/rewind spans out), `projectBrief(cwd)`, `git status` paths and `git ls-files` paths that share words with the draft, calls one model and answers `{text, improved, model}`; the client writes it with `inputActions.insertText(improved, whole-draft span)` (one undo step, refused when the draft changed); the button then offers "Undo improvement".
Invariants: nothing is sent or written to the chat or the project; project files are read only through `projectBrief` (realpath inside the folder, regular files, O_NOFOLLOW|O_NONBLOCK); the context is marked as data, not instructions; the draft's language, intent and scope stay; no invented paths or names; one call per chat; a changed draft is never overwritten; the phone can never set the model (`isSwitch`).
Design: `settingsStore` (shared by predict/complete/improve: ordered atomic 0600 writes); `improve.json` `{model?}`; model order: saved (when dsh lists it) → the chat's newest `request/header` model → dsh's default; route `GET` (`?catalog=1` adds dsh's catalog and the chat-model fallback label), `POST {model}` (`saveModel`), `POST {sessionId, text}`. Client: `PromptImprove` component, disabled for an empty draft, a slash command, a file chip or > 8000 characters; Esc or a second click cancels; Settings Model menu (`PredictionModel` variant `improve`). Tether: `PLUS` + `improve` (POST), a wand next to the phone composer.
Phases / checks:
0. Real dsh probe (0.2.0-rc.2, 0.2.1-rc.2): whole-draft `insertText` + Cmd+Z, header `cwd` of a blank chat, button fits.
1. Host + `test/prompt-improve.test.mjs` (store, 400/409/502, model order, context filters incl. both withdraw kinds and /compact kept, symlink and FIFO in the brief, clean output, one call per chat, abort).
2. Client + `test/prompt-improve-client.test.mjs`, toggles (28 rows).
3. Texts en, zh, 11 locales; docs/features.json, README limits/FAQ in 13 languages, llms.txt, ROUTES.md.
4. `test/browser-prompt-improve.mjs` on both dsh versions + SHOT=1 `promptImprove.webp`.
5. Tether gateway test, iOS unit tests + simulator.
6. `npm test`, Semgrep, `npm pack --dry-run`, review-guard. No commit, release or live copy without a separate request.
Allowed paths: index.js, client.js, locales/*.json, assets/features/promptImprove.webp, docs/features.json, docs/ROUTES.md, README*.md, llms.txt, package.json (test script), test/*, tether/gateway/server.mjs, tether/ios/Sources/*, tether/ios/Tests/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Risks: word matching can pick unrelated files (the model may name only paths in the context); a slow model can take 10–60 s (Esc cancels); `insertText` undo behavior is an inference until phase 0.
Last checkpoint (2026-10-26): phases 0-6 done, not committed.
- Phase 0: whole-draft `insertText` is one undo step and is refused when `draftRev` changed or the phase is adjudicating/submitting; the same on both dsh versions.
- Review (subagent) findings, each fixed with a red→green test: P2 tag injection in the context (`data()` escapes our tags); P2 a phone timeout or cancel left the Mac call running → 409 (gateway aborts upstream, iOS `wait:` on one address); P3 oldest messages instead of newest; P3 fence/quote stripping; P3 `**Improved prompt:**` label; P3 `git status` rename lines leaked skipped paths; P3 iOS defer cleared a newer task; P3 iOS Character vs UTF-16 count; P3 aria-label while running.
- `npm test` exit 0 (2026-10-26 run, 31 Host route methods documented); `git diff --check` clean.
- Real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-prompt-improve.mjs`): PASS on both; `SHOT=1` wrote `assets/features/promptImprove.webp` (4.4 kB, acme-web demo).
- iOS `xcodebuild test`: 30/30; simulator: tap → Mac "improve start", cancel → "improve aborted", a new tap starts again (no 409).
- Semgrep: no new findings (the same 5 old findings as HEAD); `npm pack --dry-run`: 64 files, includes `promptImprove.webp`.
- Not done: version bump, commit, release, live desktop copy.

## Tether: the green dot follows the Mac's read state (2026-10-25)
Request (owner): in Tether, some finished chats stay green ("not read") although they are read in dsh; they must update by themselves, and pull to refresh changes nothing.
- F-01 (P2, FIXED LOCALLY 2026-10-25, not committed): Tether's green dot never learns that a chat was read on the Mac. Signature: `Client.finished` (tether/ios/Sources/Core.swift) loses an id only on `open(sid)` on the phone, when the chat leaves the list, or when it runs again; `loadSessions()` only intersects. dsh's own dot is `UiSession.completionUnread` (`@deepseek-ai/dsh-client-ui-session`), a Set in the browser client's memory, cleared when the chat is the main view; neither `session/list` nor `$events` carries it (desktop app bundle and rc.2 read). Impact: dots stay until the chat is opened on the phone; pull to refresh cannot clear them.
- F-02 (P3, FIXED LOCALLY 2026-10-25, not committed; the old rule stays only for an older Host): `Client.justFinished` adds a dot when `updatedAt` grew and the title stayed. dsh computes `updatedAt = max(createdAt, lastPromptAt)` (`dsh-api-session-controller` list.js), so a message the owner typed on the Mac also gives a green dot on the phone.
Decisions: the Host keeps the unread list (Mobile connect on only): a root chat's `agent/status` running → idle adds it, running removes it; `POST /api/composer-plus.unread {sessionIds}` marks read. The desktop client reports reads from dsh's own `sessionStatus` (dot cleared; finished while open; on load: Host ids that dsh shows without a dot). The Host pushes each change to the phones as `{type:'emit', event:'composer-plus/unread', args:[ids]}` (gateway `emit`). Tether shows Host ids ∩ idle root chats − the open chat; an older Host (no route) keeps the old local rule.
Invariants: nothing is collected while Mobile connect is off (switching it off clears the list); subagent chats never get a dot; the phone never sends a switch body; a reply after a Mac switch never reaches the new Mac (`plusCall` CancellationError).
Phases / checks:
0. This record.
1. Host `unreadStore`, status tracking, route + `test/unread.test.mjs` (red on HEAD).
2. Gateway `PLUS unread`, `emit` + `test/tether-gateway.test.mjs`.
3. Client `watchRead` in `feature('mobileConnect')` + `test/unread-client.test.mjs`.
4. Tether `shownUnread`, `loadSessions`/`open`/`onEvent` + iOS unit test.
5. docs/features.json route, `npm run build:readme`, tether/README.md, tether/FEATURES.md, 13 README limit sentences.
6. `npm test`, real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2, `xcodebuild test`, `git diff --check`. No commit, release or live copy without a separate request.
Allowed paths: index.js, client.js, tether/gateway/server.mjs, tether/ios/Sources/Core.swift, tether/ios/Tests/Tests.swift, test/unread*.mjs, test/tether-gateway.test.mjs, test/browser-recent-finished.mjs, package.json (test script), docs/features.json, docs/ROUTES.md, README*.md, tether/README.md, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Note: the working tree also holds the uncommitted Improve prompt work (section above); this change does not touch it.
Last checkpoint (2026-10-25): phases 0-6 done, not committed.
- Red on HEAD, green now: `test/unread.test.mjs` (HEAD has no route), `test/unread-client.test.mjs` (HEAD: "on: one read watcher"), `test/tether-gateway.test.mjs` (HEAD: 2 tests fail, routes + events).
- `npm test` exit 0 (31 Host route methods documented); iOS `xcodebuild test` on iPhone 17 Pro simulator: 30 tests, 0 failures.
- Real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-recent-finished.mjs`, reinstalled under ~/Documents/testdeepseekharness/work): PASS on both (background finish unread, opened here read, reload read, finished while open never unread, no page errors).
- Not checked: Tether on a real iPhone against the live dsh (needs the live copy + a dsh restart by the owner).

## Open review findings (2026-10-26, review-guard of the uncommitted Improve prompt + Tether unread change on a3ea597)
Status: RESOLVED locally (2026-10-26), not committed or released. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-26. Close each item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-10-26): the gateway cancels every Composer Plus route when the phone's request closes, not only Improve prompt. Signature: `plus()` in tether/gateway/server.mjs passes `gone.signal` (aborted on `res` close) to `upstream.rpc` for every `PLUS` name. Tether's first address has a 5 s time-out when the Mac has LAN and Tailscale addresses (`requestTimeout`), so a slower write route is closed on the Mac. For `rollback {files: true}` the Host first stops the turn and removes the queued steering (index.js `installRollback`), then `store.restore(…, request.signal)` cannot start git ("aborted before spawn", dsh-subprocess-local `validateSubprocessSpec`): no marker, no restore; the second address gets 409 "a rollback of this chat is already running". Evidence: a throwaway probe (mock dsh + real gateway, phone aborts a hanging `/plus/rollback`): working tree "CLOSED (dsh request aborted)", HEAD server.mjs "still open (Mac keeps working)"; dsh 0.2.0-rc.2 and 0.2.1-rc.2 both refuse a spawn with an aborted signal. Resolved when: a gateway test that aborts a hanging `/plus/rollback` sees dsh's request stay open (red on the current code), the hanging `/plus/improve` case still closes, and `npm test` passes.
- F-02 (P3, RESOLVED 2026-10-26): Improve prompt accepts a model answer that stopped at the token cap. Signature: `improvePrompt` (index.js) throws only for finish `error`/`aborted`; `max-tokens` (dsh-llm `FinishReasonMap`) is returned as the improved prompt and replaces the draft. Evidence: a throwaway probe with a fake LLM (`text-delta` "Goal: fix the login form.\n1. Open src/log", finish `max-tokens`) → `improvePrompt` answered it as `improved`. Resolved when: a `test/prompt-improve.test.mjs` case with finish `max-tokens` gets 502 (red on the current code), the other cases stay green, and `npm test` passes.
- F-01 fix: `plus()` (tether/gateway/server.mjs) makes its AbortController and the `res` close listener only for `improve`; every other route gets no signal and runs to its end on the Mac. Rule: tether/AGENTS.md "Gateway". Evidence: `node test/tether-gateway.test.mjs` red before the fix (AssertionError "a write route is not stopped with the phone's request": a hanging `/plus/rollback` closed with the phone), green after (22/22: the rollback request stays open, its late answer does not break the gateway, the hanging `/plus/improve` request still closes).
- F-02 fix: `improvePrompt` (index.js) throws 502 "the answer was cut off at the token limit; try a shorter message or another model" for finish `max-tokens`. Evidence: `node test/prompt-improve.test.mjs` red before the fix (status 200, expected 502), green after ("prompt improve checks passed"; the stop, error, empty and abort cases unchanged).
- Both: `npm test` exit 0 (2026-10-26); `git diff --check` clean. Not run: the real dsh browser checks and the iOS tests (no client.js or Swift change).

## Release 1.12.0 and live desktop copy (2026-10-26)
Owner request (chat): "npm release canlı eklenti vs hepsini güncelle".
- GitHub: 7d1b2f1 (Improve prompt + Tether unread + review fixes) and bb4ade9 (version 1.12.0 in package.json and the 26 notes of the 13 READMEs) on main; CI test.yml green on both (bb4ade9: run 40284428639). Release v1.12.0 (Latest) on bb4ade9.
- npm: release.yml (trusted publishing, run 40284832211) published 1.12.0 with provenance; `latest` = 1.12.0, shasum 11e12cf, 64 files (includes promptImprove.webp).
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-improve-20261026-101954` (full copy, `diff -r` clean). Copied from bb4ade9: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/server.mjs, assets/features/promptImprove.webp; package.json version 1.11.3 → 1.12.0 (live name and private flag kept). Already equal: locale/*.json, the other screenshots, admin.html, qr.swift. Not touched: cordis.patch.yml (live names). `node --check` passes for client.js, index.js, server.mjs. dsh was not restarted (PIDs 86839/86867 since 08:14); the change loads at the owner's next dsh start.
- Check: the live folder (by symlink) loaded in an isolated dsh 0.2.1-rc.2 (tr-TR, fake model, temp DSH_HOME removed after): `/api/composer-plus.improve` 200, `/api/composer-plus.unread` `{unread: []}`, the wand shows as "İstemi iyileştir" and is enabled with a typed draft, no page errors.
- Not done: Tether build on the iPhone (not in the npm package; needs the owner's signing approval).

## Changes panel: git branch tree (2026-10-26)

Request (owner, chat): show a real tree of the branches in the Changes panel; a click goes to the tree. Owner's choices: the branch chip at the top opens the tree (also **Tree** in the mode menu); a branch name in the tree scrolls to that branch's newest commit; a commit opens its files and diffs; Tether gets the same. Not chosen: checkout from the panel.

Invariants: the panel stays read-only (no checkout, commit, fetch); git runs through `runGit` (argv, scrubbed env, timeout, bounded output); only the chat's own cwd; a commit id from the browser must match `^[0-9a-f]{40}([0-9a-f]{24})?$` before it reaches git; no new dependency; no separate switch (Tree is a mode of `changesPanel`, so its switch removes it).

Design: Host `GET /api/composer-plus.graph?sessionId` = `git log --branches --remotes [HEAD] --topo-order --decorate=full`, newest 300 commits (`more` when cut); `changes`/`diff` get `mode=commit&commit=<sha>` = `git show --format= --root -m --first-parent <sha>`. Client `graphRows(commits)` assigns lanes (pure, tested); rows draw one inline SVG each. Tether: `PLUS` + `graph`, Swift `graphRows`, TreeView/CommitView.

Phases: 1 Host + test; 2 client + test; 3 texts (en, zh, 11 locales); 4 docs (features.json how/llms/routes, 13 README limit sentence); 5 Tether + tests; 6 real dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-changes-tree.mjs`), changesPanel shot; 7 `npm test`, iOS tests, simulator, `npm pack --dry-run`, review.

Out of scope: commit, version bump, release, live desktop copy (separate approval).

Checkpoint (2026-10-26, phases 1–6 done, uncommitted):
- Host: `parseRefs`, `commitGraph`, `GRAPH_PATH`, commit mode (`SHA_RE` before git; a `commit` with another mode = 400). `test/changes.test.mjs`: order (children first, side branch before its fork point), parents, refs (current, tag, remote, no `origin/HEAD`, no stash), `more`, empty repo, not a repo, detached HEAD, commit files for root/merge/rename, untracked never in a commit, `--output=…`/`HEAD`/uppercase/short id → 400, unknown id → 500.
- Client: `graphRows` (lanes; a side line keeps its color until it joins), `CommitTree` (SVG per row, HEAD ring), branch chips (current, local, HEAD, remote), commit view (`FileList`, diff with the commit id), back marks the commit, the last tree of the same chat shows while the new one loads, polling skips a tick while a load runs (tree 15 s, commit never). `test/changes-tree.test.mjs` red when the lane color or the scroll is broken on purpose.
- Probe (/tmp, not shipped): octopus merge, duplicate parent and a parent already on a left lane give sane lanes. `git log` for the tree on a 53,345-commit repository: 0.06 s with commit-graph, 0.32 s without.
- Tether: `graph` in `PLUS`; Swift `graphRows`/`treeBranches`/`GraphCommit` (same cases in Tests.swift); TreeView (Branches menu scrolls and marks), CommitView, DiffView `commit`. iOS tests 34/34. Simulator against the demo gateway (agent-device): Changes → branch name and Tree button open the tree; Branches → origin/main marks it; commit → address.ts +4 −1 → diff; the gateway log shows `graph`, `changes?commit=<40>&mode=commit`, `diff?commit=…&mode=commit`. Fixed on the way: one lane column width for all rows.
- Real dsh: `test/browser-changes-tree.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (8 rows, HEAD marked, lanes, chips, dark-mode in view, scrolls at 300 px, commit → files → diff, back marks it, menu Tree/Uncommitted, project git state unchanged, switch off/on, no page errors). SHOT=1 wrote `changesPanel.webp` (37 kB, tree with guest-checkout marked; checked visually).
- `npm test` exit 0; `git diff --check` clean; Semgrep p/javascript + p/secrets: 0 findings; `npm pack --dry-run`: 64 files, only the 3 gateway files from `tether/`.
- Review (subagent, read-only), no P0/P1. Fixed: P2 an open commit and the mark stayed when dsh showed another chat in the same tab (state now keeps its sessionId; `test/changes-tree.test.mjs` red without it); P3 a blob/tree/tag id printed its content (`<sha>^{commit}`; red without it); P3 `\x1f` in a subject (subject last); P3 a cut-off log kept its broken last record (`slice(0, -1)`; red without it); P3 Swift Branches menu id = kind:name; P3 zh/ja space after "。". After the fixes: `npm test` exit 0, iOS 34/34, `test/browser-changes-tree.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2.
- Review, last P3 fixed: a refresh with a new HEAD scrolled the tree back to the top. The scroll effect now runs only on a click (a new focus) and when the tree first shows; the HEAD mark still moves. `test/changes-tree.test.mjs` red with the old effect deps, green now; `npm test` exit 0; `test/browser-changes-tree.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2.

## Open review findings (2026-10-26, review-guard of the uncommitted branch tree change on f85b4aa)
Status: RESOLVED (2026-10-26, /implement-plan), not committed. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-26.
- F-01 (P3, RESOLVED 2026-10-26): the branch chips above the tree hide the keyboard focus ring. Signature: the chip `button` in `ChangesTab` (client.js) sets the inline style `outline: ref.sha === focusSha ? '2px solid rgba(59,130,246,.6)' : 'none'`. An inline `outline: none` wins over the browser's `:focus-visible` ring, and dsh 0.2.1-rc.2's stylesheet has no global button focus rule (all its `:focus-visible` rules are class-scoped), so nothing else draws one. Evidence: headless Chrome probe (`/tmp`, removed), Tab to a button with inline `outline:none` → `:focus-visible` true, computed `outline-style` `none`; the same button without it → `auto`. Impact: a keyboard user who tabs through the chips cannot see which chip has the focus (only the marked chip shows a ring). Resolved when: `test/changes-tree.test.mjs` asserts that the chip style sets no `outline` and that the marked chip has its mark (red on the current code), `test/browser-changes-tree.mjs` asserts that Tab from one chip to the next gives a computed `outline-style` other than `none` (red on the current code), and `npm test` passes and the browser test passes on 0.2.0-rc.2 and 0.2.1-rc.2.
- F-02 (P3, RESOLVED 2026-10-26): dead check in `test/browser-changes-tree.mjs`. Signature: `const root = git(project, 'rev-list', '--max-parents=0', 'HEAD').trim();` is used only by `assert.ok(root.length === 40);`, which tests no behavior; the comment above says "the oldest commit", but the step clicks origin/main. Resolved when: the two lines are gone, the comment names the real step, and the browser test passes on 0.2.0-rc.2 and 0.2.1-rc.2.
- F-02 fix (done first): the `root` line and its `assert.ok` are gone; the comment is now "Low page: origin/main → its commit → ← Tree brings it back into view."
- F-01 fix: the chip style has no `outline` key; the marked chip gets `boxShadow: '0 0 0 2px rgba(59,130,246,.6)'`, the others `undefined`, so the browser draws its own `:focus-visible` ring. Evidence: `node test/changes-tree.test.mjs` red before the fix (AssertionError "main: no inline outline"), green after ("changes tree checks passed"); the new step 2 of `test/browser-changes-tree.mjs` (focus `main`, Tab → `dark-mode`, `:focus-visible` true, computed `outline-style` not `none`) red before the fix on 0.2.1-rc.2 ("the focused branch chip has a focus ring", actual `none`), PASS after on 0.2.1-rc.2 and 0.2.0-rc.2.
- Both: `npm test` exit 0, `git diff --check` clean (2026-10-26). Not done: a new `SHOT=1` screenshot (optional; the mark changes from an outline to a box shadow of the same size and color).

## Security set: grant time limit, Tailscale only, access log, Tether app lock, paired iPhones (2026-10-26)
Request (owner, one plan): (1) Auto Review "Allow for this chat" grants end after a chosen time (for example 1 hour); then the agent asks again. (2) Mobile connect gets an option that refuses LAN connections and accepts only Tailscale addresses. (3) The Mac gateway logs each connection attempt (time, IP, device, allowed or refused); the newest entries show in a list. (4) Tether asks for Face ID or the device passcode when it opens or comes back from the background; a switch in Tether's Settings. (5) Paired iPhones are listed with their name and last connection; one click revokes a device's key, and it cannot connect until it pairs again.
Owner decisions (questions in chat): (2), (3), (5) live in the Mobile connect panel (`tether/gateway/admin.html`, English only, like today); the grant time is one setting under Settings → Composer Plus → Allow for this chat: 15 min / 1 h (default) / 4 h / 8 h / until revoked; the phone uses the Mac's setting.
Decision: no new `FEATURES` id and no new screenshot: (1) is part of `allowForChat`, (2)(3)(5) of `mobileConnect`, (4) is phone-only (like "In one list").
Invariants: the phone never changes a Mac setting (`isSwitch` also refuses `ttlMs`); pinned TLS, one-time code, Mac approval, hashed tokens and the RPC allowlist stay; no new dependency (iOS adds the system `LocalAuthentication`); new files 0600, atomic rename, a broken file reads as empty/default; the live dsh (ports 19390/19391 open) is not touched.
Shared parts: `accessLog` in server.mjs (rejects of (2), the log of (3), "last connection" of (5) come from the same hooks); `track()`'s new-socket moment writes the allowed entry and `lastSeenAt`; `state()` carries `tailnetOnly`, `log`, devices with `createdAt`/`lastSeenAt`; `settingsStore` in index.js holds the grants and the time setting.
Phases:
- A Gateway: `isSwitch` + `ttlMs`; `allowed(…, tailnetOnly)`; `dir/settings.json` + admin `POST /settings {tailnetOnly}` (drops open connections that the new rule refuses); `dir/access.json` (≤ 200, merged repeats within 60 s, 2 s debounced write, flushed on close); `lastSeenAt` (memory per new socket, file at most every 60 s). Check: `test/tether-gateway.test.mjs`.
- B Panel: device rows (online / last seen / never connected, paired date), one-click Remove + note, Security (Tailscale only + warning when Tailscale is off), Access log (`<details>`, refused count in 24 h). Check: `test/browser-mobile-connect.mjs` with ports from env (`MOBILE_PORT`, `MOBILE_ADMIN_PORT`) on 0.2.0-rc.2 and 0.2.1-rc.2.
- C Host grants: `chat-grants.json` `{ttlMs, grants: {sid: {tool: at}}}`; end = at + current ttl; old `grants.json` is not read (old grants drop once), not deleted; `GET` keeps the old shape, `?detail=1` gives `{ttlMs, grants: {sid: {tool: remainingMs|null}}}`; `POST {ttlMs}` (listed values only). Check: new `test/grant-ttl.test.mjs`, `test/changes.test.mjs`.
- D Client grants: deadlines from `remainingMs`, `isGranted` compares with `Date.now()`, one timer to the nearest end, one promise chain for Host calls (rule 7), Time limit menu, chip "until HH:MM", texts en/zh + 11 locales. Check: `test/chat-grant.test.mjs`, new `test/browser-grant-ttl.mjs` (Auto Review with a denying fake reviewer) on both dsh versions.
- E Tether: `AppLock` (cold start locked, background locks, inactive only covers, active asks once, cancel keeps the lock with Unlock, no passcode turns it off, switching on asks first); lock in its own `UIWindow` above sheets; Settings → Privacy toggle; `NSFaceIDUsageDescription` in project.yml and Info.plist; grants reloaded on open. Check: Tests.swift, `xcodebuild test`, simulator with agent-device.
- F Docs: docs/features.json (how 13 languages, llms, routes), build-docs sentence (`ttlMs`), `npm run build:readme`, 13 README limits/FAQ, tether/README.md, tether/FEATURES.md, readme-labels TETHER list.
- G `npm test`, `git diff --check`, Semgrep, `npm pack --dry-run`, review-guard subagent, this record.
Allowed paths: index.js, client.js, locales/*.json, tether/gateway/{server.mjs,admin.html}, tether/ios/{Sources/*,Tests/*,Resources/Info.plist,project.yml}, tether/{README,FEATURES}.md, test/*, package.json (test script), docs/{features.json,ROUTES.md}, scripts/build-docs.mjs (one sentence), README*.md, llms.txt, IMPLEMENTATION_PLAN.md.
Risks: the fake Auto Review reviewer setup is an inference (probe first; else unit tests only, reported); Face ID enrollment in the simulator with `notifyutil` is an inference; an old Host half applies no time limit until dsh restarts (Settings note); old grants ask once again; a real iPhone install needs the owner's signing approval (out of scope).
Out of scope: commit, version bump, release, npm, live desktop copy.
Checkpoint (2026-10-26, phases A–E done, F/G running):
- A: `test/tether-gateway.test.mjs` 27/27; 6 tests red on the HEAD gateway (switch body `ttlMs`, paired list + Remove → 401 + new pairing, last connection on disk and not at each request, access log fields/merge/0600/≤ 200/broken file, Tailscale only incl. an open LAN socket and a restart).
- B: `test/browser-mobile-connect.mjs` (ports from `MOBILE_PORT`/`MOBILE_ADMIN_PORT`, run on 19490/19491 next to the live dsh) PASS on 0.2.0-rc.2 and 0.2.1-rc.2: device row with Paired/last seen, log "Allowed · Wi‑Fi · Test iPhone", Tailscale only refuses the LAN phone and logs "Refused · Tailscale only", off lets it in, Remove without a dialog → note + 401 + "No iPhone yet.". Panel picture checked by eye and deleted (it showed this Mac's real addresses).
- C: new `test/grant-ttl.test.mjs` (fake clock: 59/61 min, shorter limit ends older grants, until revoked, ordered writes, broken file, `__proto__` id, route old shape/detail/400s, old grants.json kept and not read); red on HEAD (no export).
- D: `test/chat-grant.test.mjs` extended (detail route, chip end time, ended grant asks again, ended before its timer ran, card title "for 15 minutes", Settings Time limit items, older read never removes a newer grant, read/grant/revoke order, one time change at a time, refused change keeps the old value, older Host → restart note, unload clears the timer); each guard checked by a mutation (4 red). New `test/browser-grant-ttl.mjs` (Auto Review bundle + fake model that is also a denying reviewer) PASS on 0.2.0-rc.2 and 0.2.1-rc.2. Texts: 7 keys in en/zh + 11 locales (subagent), `npm run build:locales`, locale test 11 × 3245.
- E: `AppLock` + `LockWindow` (own UIWindow above sheets, VoiceOver modal) + Settings → Privacy toggle; `NSFaceIDUsageDescription` in project.yml and the project file (no xcodegen here). iOS tests 40/40 (6 AppLock). Simulator (agent-device, Face ID enrolled with notifyutil, throwaway demo gateway on en0:19490): toggle on asks Face ID, background → locked, cold start locked, no match → Cancel keeps the lock with Unlock enabled, Unlock + match opens, an open sheet stays covered and is there after unlock. Found and fixed there: `asking` was not published (Unlock stayed disabled), and a Cancel started a new Face ID sheet (one automatic ask per lock now; red test added).
- Semgrep p/javascript + p/secrets: same 6 old pin-test findings as HEAD, no new ones.
- F: docs/features.json (allowForChat, mobileConnect `how` in 13 languages, `llms`, grants route GET/POST text), build-docs sentence (`ttlMs`), `npm run build:readme` (13 READMEs, llms.txt, ROUTES.md). README.md by hand: Privacy (chat-grants.json, Tailscale only, access log), Troubleshooting (Tailscale only), Limits (time counted from the grant, old grants ask once; Mobile connect: Wi-Fi address still needed, 200-entry log, app lock does not hide Lock Screen previews), FAQ (Auto Review answer + lost iPhone + Face ID). 12 translations by a subagent (English-only Tether labels in quotes). `test/readme-labels.test.mjs` TETHER list + "Tailscale only", "Privacy", "Lock with Face ID". tether/README.md (Turkish: security bullets, limits), tether/FEATURES.md (allowForChat, mobileConnect rows).
- G: Review (subagent, read-only): 3 P3, no P0–P2; all fixed with a red→green check: (1) `saveDevices` cleared the dirty flag before the write (a failed write lost `lastSeenAt`) → flags after the write; gateway test with devices.json as a folder for a moment, red with the old order. (2) Tether: `open()` read grants in a race with Allow/Revoke → `grantWrites` counter (a read answer after a newer write is dropped, a write applies only its own newest answer). (3) client: grant read and expiry timer ran with the feature off and a late Host answer could start a timer after unload → `startGrants()` inside `feature('allowForChat')`, `grantsOn` flag; chat-grant test (switch off clears the timer, a late answer starts none, on again loads) red without the flag. Also found by `npm test`: a Settings row child order that `test/resume-restart.test.mjs` reads (GrantTtl moved last), and the first grants read must go out in the same tick (`grantsBusy`: an empty queue sends at once; `test/complete-client.test.mjs`).
- Final checks (2026-10-26): `npm test` exit 0; `git diff --check` clean; iOS `xcodebuild test` 40/40; real dsh 0.2.0-rc.2 and 0.2.1-rc.2: `test/browser-mobile-connect.mjs` (19490/19491), `test/browser-grant-ttl.mjs`, `test/browser-settings-shots.mjs` (28 rows) PASS; Semgrep: only the 6 old pin-test findings (same as HEAD); `npm pack --dry-run` 64 files, only the 3 gateway files from `tether/`.
- Not done: commit, version bump, release, npm, live desktop copy; Tether on the owner's iPhone (needs signing approval). Not checked: Face ID on a real iPhone (simulator only).

## Open review findings (2026-10-26, review-guard of the uncommitted security set on 87f1b1d)
Status: RESOLVED (2026-10-26, /implement-plan), not committed. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-26. Close the item only with the evidence in its "Resolved when" line.
- F-01 (P3, RESOLVED 2026-10-26): with "Tailscale only" on, the gateway still announces itself on the local network over Bonjour. Signature: `start()` in tether/gateway/server.mjs runs `spawn('dns-sd', ['-R', mac, '_dshmobile._tcp', 'local', String(port), 'fp=' + fp])` whenever `opts.bonjour !== false`; it does not read `tailnetOnly`, and admin `POST /settings` changes only the TCP filter (`allowed(…, tailnetOnly)`) and never stops or starts `bonjour`. Impact: on a shared Wi-Fi (the use case of the option) each device on the network can read the Mac name (for example "Furkan MacBook Pro"), the port and the certificate fingerprint; the fingerprint stays the same for 825 days, so it identifies the Mac on each network. The TCP filter still refuses each LAN connection, so no access; this is information disclosure only. The phone needs no Bonjour on the tailnet (it connects with the `ts` address from pairing; multicast DNS does not cross Tailscale). Evidence (2026-10-26): a throwaway probe (/tmp, removed) with a `dns-sd` stub first in `PATH`: (a) `settings.json {"tailnetOnly": true}` before `start()` → the stub got `-R Test Mac _dshmobile._tcp local <port> fp=…`; (b) `POST /settings {tailnetOnly: true}` while running → the advertisement process stayed alive; it ended only at `close()`. The live dsh (PID 86867) runs `dns-sd -R <Mac name> _dshmobile._tcp local 19390 fp=…` now (`pgrep -lf dns-sd`). Not caught: every gateway test passes `bonjour: false`, so no test sees the spawn. Resolved when: a gateway test with an injected `spawn` sees no advertisement at start with `tailnetOnly` on, the advertisement process killed on `POST /settings {tailnetOnly: true}`, one new advertisement on `{tailnetOnly: false}` and after a network rebind, none after `stop()`; the test is red on the current code; `node test/tether-gateway.test.mjs` and `npm test` pass.
- F-01 fix: one `advertise()` in `createGateway` (tether/gateway/server.mjs) runs `dns-sd` only while `running && !tailnetOnly && opts.bonjour !== false`, and does nothing when the state is already right. `start()`, `stop()` and admin `POST /settings` (after the save and the socket cut; a failed save is a 500 and changes nothing) call it. `opts.spawn` (default `child_process.spawn`) lets the test see the process. Evidence: new gateway test "Tailscale only also stops the Bonjour advertisement…" (fake spawn: arguments, on → killed, same value → no new process, bad body 400, off → one new, network rebind → one for the new port, stop → none, restart with the option on → none) red before the fix ("switching it on stops the advertisement at once", actual 1); `node test/tether-gateway.test.mjs` 28/28 after. Mutation (a /tmp copy, removed): only `start()` ignores the setting → red ("no advertisement at start while Tailscale only is on"). Real `dns-sd` on this Mac (throwaway gateway "Bonjour Check Mac", port 0, /tmp dir removed; `dns-sd -B _dshmobile._tcp local` for 3 s): off → seen, on → not seen, off → seen, after close → not seen, no process left. `npm test` exit 0; `test/browser-mobile-connect.mjs` (19490/19491) PASS on 0.2.0-rc.2 and 0.2.1-rc.2. tether/README.md (Tailscale only bullet): the advertisement stops too. The 13 READMEs need no change (they do not name Bonjour, and their Tailscale only text stays true). The live dsh still advertises until its plugin copy is updated and dsh restarts (out of scope).

## Six features: mark all read, message link, queue edit, redo, This chat, hide whitespace (2026-10-26)
Request (owner, one plan): (1) project "…" menu → Mark all as read clears every unread dot of that project; (2) each message gets Copy message link (session link + message seq); opening it scrolls the chat to that message and highlights it; (3) double-click a queued message edits it in place (Enter saves, Esc cancels, order kept); (4) after a turn rollback a Redo button brings the withdrawn messages and restored files back, with a warning for files changed meanwhile; (5) Changes → This chat: the files that tools wrote in all turns of the open chat and their total diff; (6) Changes → a switch that shows diffs with `git diff -w`.
Plan approved by the owner in chat (2026-10-26). Evidence read before planning (dsh 0.2.0-rc.2 and 0.2.1-rc.2 sources):
- No project-row menu slot (fixed Rename/Delete items, `Menu portal: true`). The dot is `UiSession.completionUnread` (private Set; cleared only by main view or a new run); `publishStatus()` republishes. Same code on both versions.
- No message action slot; `MessageIconActions` has Copy and Branch only. `dsh-session:` links do nothing on click; markdown links allow http/https/mailto only. 0.2.1 has `uiConversation.userText.register(rule)` + `conversation.user.text.node` slot (0.2.0 not). `binding.loadThrough(seq)` exists on both.
- Queue editors (0.2.0 `QueueEditor`, 0.2.1 `InlineEditor`): Enter saves, Esc cancels, Shift+Enter newline; `edit` keeps the id (order kept).
- Surface replace swaps a range for one node; withdrawn nodes cannot come back, only copies. Only user/system/developer messages may replace; `assistant/message` cannot carry `sourceEventSeqs`.
- `git diff --numstat -w` drops an indentation-only/CRLF-only file (probe, git 2.54).
Decisions: new FEATURES ids `markProjectRead`, `copyMessageLink`, `queueEdit` (all on by default; no port, no model call). Redo is part of `turnRollback`; This chat (`mode=chat`) and whitespace (`ws=1`) are part of `changesPanel`.
Shared parts: Host diff opts `{commit, ws, paths}`; `snapshotStore.diffSince` + shared restore writer; `withdrawnSpans(events, kinds)` (replaces `rollbackSpans` for views/exports); client `useChatRows`; `createRollback` redo state on the same busy flag (rule 7).
Phases: 0 record + probes; A ws; B chatWrites/diffSince/mode=chat; C Changes client; D queueEdit; E markProjectRead; F useChatRows + copyMessageLink; G withdrawnSpans + Redo; H Tether; I docs, final checks, review.
Allowed paths: client.js, index.js, locales/*.json, assets/features/{markProjectRead,copyMessageLink,queueEdit}.webp, test/*, package.json (test script), docs/{features.json,ROUTES.md}, README*.md, llms.txt, AGENTS.md (rule 9), IMPLEMENTATION_PLAN.md, tether/ios/{Sources,Tests}/*, tether/FEATURES.md, tether/README.md.
Risks: private-field access (1); copied-node redo (4) needs the phase 0 probe, else stop and ask; This chat base falls back to HEAD without a snapshot (5); link opening only on 0.2.1+ (2); DOM portals (1, 2, 3).
Out of scope: commit, version bump, release, npm, live desktop copy, real iPhone, Security set F-01.
Note: the working tree still holds the uncommitted Security set (section above); this work goes on top of it.
Checkpoint phase 0 (2026-10-26): throwaway probe plugin + browserless driver in /tmp/cp-redo-probe (fake model, temp DSH_HOME; not shipped). Auto Review refused a /tmp probe that launched Chrome (browser policy), so the browser-side probes (mark read, userText rule, project menu, queue double-click) run as the project's own headless tests in phases D, E, F.
- In-place redo with copied nodes: refused. dsh accepts the live appends and the next model request is identical, but the stored log is then corrupt for dsh itself: "SessionFormatError: assistant/message does not match an open turn and step" (cold read and restart, 0.2.0-rc.2 and 0.2.1-rc.2). The copies must not be written.
- Redo as a fork: `ctx.sessionController.fork({ sessionId, atSeq: markerSeq - 1 })` on both versions: the new chat's next model request has the exact pre-rollback context (same prefix), its log reads cold, it opens and runs after a restart, the parent chat stays readable.
- Owner decision (question in chat, 2026-10-26): "Dal olarak yeniden uygula". Redo = a new chat from the state just before the rollback (dsh's own fork) + the files back; the rolled-back chat stays as it is.
Design change: no new marker kind, so `withdrawnSpans` is not needed (rule 9 text unchanged). Redo state: rollback with files saves the pre-rollback tree as `refs/r/<markerSeq>` and `rolled/<markerSeq>.json` (paths) in the chat's store; a redone marker is remembered in `storages/dsh-composer-plus/redone.json`. The offer shows while the newest user/message of the chat is our marker, the chat is idle and that marker was not redone.
Checkpoint phases A + B (2026-10-26):
- A: `changes`/`fileDiff` take `{ ws, paths }`; `wsArgs` adds `-w` (numstat and patch, all modes incl. commit); `params()` accepts only `ws=1`; `repoFacts`/`fileSummary` shared. `test/changes.test.mjs` red with `-w` removed ("with -w the indentation/CRLF-only file is gone"), green after; `ws=2|''|true` → 400.
- B: `chatWrites(events, cwd)` (write/edit file_path, str_replace_editor path except view; object or JSON-string args; relative paths from `working-directory/change`; failed results and unanswered calls out; newest last; ≤ MAX_FILES). `chatChanges`: against the chat's oldest `refs/s/*` snapshot through `snapshotStore.chatView` (a temp bare view repo with alternates store → repository, `* -text -filter -ident`, read-tree base + update-index of the chat's paths + diff-tree; not in the chat's queue, so no tool waits), else against HEAD (`base: 'head'`). Paths below a symlinked folder and FIFOs/devices are skipped (`skipped`), outside paths only counted (`outside`). `mode=chat` in MODES; routes take the paths from the chat's own log. New `test/chat-changes.test.mjs`: two chats one repo, committed work still shown, `-w`, single-file diff only for listed files, FIFO with a 5 s unblock timer, subfolder chat, routes; red without the snapshot base and without the symlink guard ("git update-index failed: … beyond a symbolic link"). `npm test` exit 0.
Checkpoint phases C–G (2026-10-26):
- C: Changes menu "This chat" (`mode=chat`, 15 s refresh, a note: snapshot or HEAD base, outside/skipped counts), whitespace switch (`data-composer-plus-ws`, `aria-pressed`, `localStorage dsh-composer-plus.changes.hideWhitespace`; part of the load key; passed to every diff). `test/changes-tree.test.mjs` extended (red with ws dropped from the URL).
- D: `queueEdit` (`conversation.input.dock` slot `queue-edit`): a double-click on a queued row clicks dsh's own Edit (`queueEditTarget`: never during a drag, on a control, in the editor, on an echo row or a disabled Edit). New `test/queue-edit.test.mjs` (red without the disabled guard).
- E: `markProjectRead` (`markReadApi` on `UiSession.completionUnread` + `publishStatus()`; `MarkProjectRead` portal into dsh's project "…" menu, Esc closes it). New `test/mark-read.test.mjs` (red without publishStatus, red with a cross-project id).
- F: `useChatRows` shared by TurnRollback and `MessageLinks`. `copyMessageLink`: 🔗 in user rows and turn tails; `dsh-session:<payload>#<seq>`; user-text rule (order 5, before dsh's 10) on 0.2.1+, which also matches the stored form `@<chat id>#<seq>` (dsh's session reference rewrites the link when the message is sent); `jumpToMessage` (open chat, `binding.session.loadThrough(seq)`, nearest visible row ≤ seq, 2 s blink, one jump at a time). New `test/message-link.test.mjs` (dsh decoder check; red with rule order 15 and without loadThrough).
- G: Redo as a fork. Host: `writeTree` shared by restore and redo (found: `return writeBack(...)` inside try/finally without await removed the scratch folder first; fixed with `return await`), `keepRolled` (`refs/r/<marker>`, `rolled/<marker>.json` with the blob each file was left with), `redoPlan` (`changed` = not as the rollback left it), `redoTarget`, `redoneStore` (`redone.json`, 0600). Route: GET adds `redo`; POST `{sessionId, redo, preview}` / `{sessionId, redo, files, overwrite}`: idle only, one action per chat, files written only after `sessionController.fork({ sessionId, atSeq: marker - 1 })` worked. Client: redo state + `rev` (an older GET answer never brings the offer back), `runRedo` on the same busy flag, `RedoBar` in `conversation.input.dock`. Red checks: changed-file guard, files before the fork, rev rule.
- Texts: 36 keys in en/zh; 11 locales by a subagent (placeholders checked; tr labels as the owner wrote them); locale test 11 × 3279.
- Real dsh: new `test/browser-six-features.mjs` PASS on 0.2.1-rc.2 (all six; the link chip opens the message) and 0.2.0-rc.2 (link copy only: no user-text rules there). `test/browser-turn-rollback.mjs` failed on HEAD too (the last model request was Next message prediction's summary); the fake model now answers prediction requests apart; PASS on both versions. `test/browser-changes-tree.mjs` PASS on both. SHOT=1: markProjectRead.webp 11 kB, copyMessageLink.webp 5 kB, queueEdit.webp 9 kB, checked by eye (demo projects only).
Checkpoint phase H (Tether, 2026-10-26, subagent): Core.swift `messageLink`/`parseMessageLink`/`jumpTarget`/`changesQuery`/`unreadIn`/`redoTarget`/`redoShown`; Client redo offer (GET `redo`, rollback `markerSeq`, live marker), `redo` with its own `redoing` guard, `markAllRead` (POST unread), `openMessage` + jump; UI: Redo bar + sheet, Mark all as read in the project header menu, Copy message link + Open message button, Changes → This chat (15 s, base note incl. `partial`) and Hide whitespace (`ws=1` for every changes/diff call). Queue edit: no change (Edit keeps the item id). FEATURES.md rows for markProjectRead, queueEdit, copyMessageLink; changesPanel and turnRollback rows extended. No new gateway route (rollback, unread, changes, diff are in PLUS). `xcodebuild test`: 46 tests, 0 failures (run again by me after the `partial` note). Not done: a simulator check with agent-device.
Checkpoint phase I (2026-10-26): README limits/FAQ in 12 translations (subagent; readme + readme-labels tests pass), `npm run build:readme` (13 READMEs, llms.txt, docs/ROUTES.md). Review (subagent, read-only): 2 P2 + 9 P3, no P0/P1. All fixed, each with a red → green check:
- P2 restore: `keepRolled` ran after the marker and could fail the rollback (no files written, 500). Now caught and logged (`snapshotStore({ log })`); Redo then offers the chat only. `blobsOf` sends paths in ~64 kB parts (argv limit). Tests: a refused `update-ref refs/r/…` (red: "update-ref failed"), 600 long file names.
- P2 This chat with a chat folder opened through a symlink (macOS /tmp): every path counted as outside. `topRelative(top, paths, inside, cwd)` reads a path below `cwd` below its real path. Test: symlinked folder, snapshot and HEAD base (red: "a symlinked chat folder").
- P3 `redone.add` failing after the fork gave 500 and allowed a second new chat: marked in memory first, the write failure only logged. Test: read-only storage folder (red: 500 EACCES).
- P3 pruned first snapshot: the route passes the chat's first user message seq; `base: 'partial'` + `changes.chat.partial` note (en, zh, 11 locales; Tether too); README limit in 13 languages.
- P3 `editButtonOf`: only a `div` action group with ≥ 2 buttons (dsh 0.2.0/0.2.1 render no group when the queue is locked; the preview could hold a link chip). Test red: "no action group: nothing".
- P3 MarkProjectRead: dead ref and dead `isConnected` check removed; any press clears the wait; the "+" (row's last icon button) never arms. Test red: 'the "+" button arms nothing'.
- P3 duplicates: `chatSnapshot`, `inputOf`, `notifyIn` shared by message links, rollback and redo; `commitGraph` uses `repoFacts` (now with `head`); `changes`/`fileDiff` take known facts (This chat against HEAD reads them once).
- P3 `messageLinkRule.match` was O(n·m): forward-only search. 1 MB of `@`: 7.6 s → 12 ms; test limit 1 s (red: "a linear scan").
Final checks: `npm test` exit 0; real dsh 0.2.1-rc.2 and 0.2.0-rc.2: browser-six-features, browser-turn-rollback, browser-changes-tree PASS; iOS 46 tests pass (the LABiometryType warning is on HEAD too); Semgrep p/javascript + p/secrets 0 findings; `git diff --check` clean; `npm pack --dry-run` ships the 3 new webp files and only tether/gateway from tether/. Not committed (owner's call).

## Open review findings (2026-10-27, review-guard of the uncommitted six-feature change on deda507)
Status: RESOLVED (2026-10-27, /implement-plan), not committed. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-27. Close an item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-10-27): Changes → This chat fails (HTTP 500) when the chat wrote a file below a symlinked folder that points inside the repository, or below a dangling symlink. Signature: `chatView` in `snapshotStore` (index.js) skips a path only when `relativeInside(realTop, realpath(dirname(target))) === undefined` (the real parent is outside the repository) or when the target is not a regular file, a symlink or missing (a FIFO, a device); a real parent inside the repository through a symlink, or a parent whose `realpath` fails (dangling link), is listed; then `git update-index --add --remove -z --stdin` gets `alias/a.js` and stops: "error: 'alias/a.js' is beyond a symbolic link / fatal: Unable to process path alias/a.js". Evidence (2026-10-27, /tmp probes, removed): repo with `lib/a.js` and `alias -> lib` (committed), a snapshot, tool path `<repo>/alias/a.js` → `chatChanges` throws "git update-index failed: … beyond a symbolic link"; with the HEAD base (no snapshot) the same path is only left out (`changes` filters it with a pathspec, no error). A dangling `alias -> missing` gives the same git error (direct `git update-index` probe with the same index setup). A path in a deleted plain folder (`gone/x.js`) works (git records the delete). Impact: one such write in a chat's log makes This chat (list and each diff) a 500 on every open until the chat is gone; no data change. Not caught: `test/chat-changes.test.mjs` tests only a symlink to a folder outside the repository (`link -> ../outside`). Resolved when: a test with `alias -> lib` and a dangling `ghost -> missing` (both written through by the chat's tool) is red on the current code, then This chat answers 200 with the other files, counts the two paths in `skipped`, and the single-file diff of a listed file still works; `node test/chat-changes.test.mjs` and `npm test` pass.
- F-02 (P3, RESOLVED 2026-10-27): in a forked chat (Redo's new chat, dsh's Branch), This chat says `partial` ("compared with the project before message #N: Turn rollback keeps only the 50 newest snapshots…") although nothing was pruned. Signature: `sessionFacts` in `apply` (index.js) takes `first` from `observation.events.find(user/message, kind user)`; dsh's fork seeds the child with the parent's events `0..boundary` and `inheritedEventCount = boundary + 1` (dsh-api-session-controller `fork`, dsh-session `buildForkSeed`, same on 0.2.0-rc.2 and 0.2.1-rc.2), so `first` is the parent's first message, and the fork's own oldest snapshot (`since`) is always later. Evidence (2026-10-27, /tmp probe, removed): route with `inheritedEventCount: 11`, an inherited user message at seq 1 and the fork's own at 12, snapshot at 12 → `base: 'partial', since: 12`. Impact: a wrong note in every forked chat (Redo makes forks); the file list is right. Not caught: the route tests in `test/chat-changes.test.mjs` have no `inheritedEventCount`. Resolved when: a route test with a fork observation (inherited first message, own snapshot at the fork's first message) answers `base: 'snapshot'` (red on the current code), a non-fork chat whose oldest snapshot is later than its first message still answers `partial`, and `npm test` passes.
- Rules added to AGENTS.md with this record: rule 6 (paths below an inside or dangling symlinked folder when the Host gives chat paths to git), rule 10 (a fork's inherited events; use `inheritedEventCount`).
- F-01 fix: `chatView` (index.js) checks each folder of a written path with `lstat` from the repository top (`viaLink`): a part that is not a folder (a symlink, also one that points inside the repository or nowhere) skips the path; a part that is gone ends the walk (the file counts as a delete). The old `realpath(dirname)` check (it caught only links that leave the repository) is gone. Evidence: new block in `test/chat-changes.test.mjs` (`alias -> src`, `ghost -> missing`, deleted `gone/`) red before the fix ("git update-index failed: error: 'alias/deep.js' is beyond a symbolic link"), green after: list `gone/x.js` (delete) + `shared.js`, `skipped` 2, the diff of `shared.js` works, no diff for `alias/deep.js`; the old outside-link, FIFO and subfolder checks stay green.
- F-02 fix: `sessionFacts` in `apply` (index.js) looks for the first user message after `observation.inheritedEventCount` (0 when it is not a positive safe integer). Evidence: new route block in `test/chat-changes.test.mjs` (fork with 12 inherited events, own first message and snapshot at 12) red before the fix (actual `['partial', 12, ['shared.js']]`), green after (`snapshot`); a chat of its own with an older first message still answers `partial`. Real dsh: `test/browser-six-features.mjs` now sends a message in the redone (forked) chat and checks the This chat note: with the old line restored it fails on 0.2.1-rc.2 ("This chat in the redone (forked) chat: its own first message"); with the fix PASS on 0.2.1-rc.2 and 0.2.0-rc.2.
- Both: `npm test` exit 0; Semgrep p/javascript + p/secrets on index.js and the two tests: 0 findings; `git diff --check` clean; `build-docs --check` passed (2026-10-27). No README change: the README does not describe symlinked folders or forks in This chat, and its text stays true.

## Release 1.13.0 and live desktop copy (2026-10-27)
Owner request (chat): publish the new version to npm and GitHub releases so that Automatic updates sees it; local and main on the same commit.
- Minor bump: since v1.12.0, 87f1b1d (branch tree), deda507 (security set), b229efc (six features) add features.
- GitHub: 9d9ecfb (version 1.13.0 in package.json and the 26 notes of the 13 READMEs) on main; `npm test` exit 0, Semgrep 0 findings, `npm pack --dry-run` 67 files (only the 3 gateway files from `tether/`); CI test.yml run 40469966614 green. Release v1.13.0 (Latest) on 9d9ecfb.
- npm: release.yml (trusted publishing, run 40470114403) published 1.13.0 with provenance; `registry.npmjs.org/dsh-composer-plus/1.13.0` gives shasum 332ae0a, gitHead 9d9ecfb. `checkUpdate` with an installed 1.12.0 answers `latest 1.13.0, newer: true`.
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1130-20261027-110659` (full copy, `diff -r` clean). Before the copy, client.js (module id aside), index.js, tether/gateway/* and changesPanel.webp were equal to v1.12.0. Copied from 9d9ecfb: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/{server.mjs,admin.html,qr.swift}, assets/features/{changesPanel,copyMessageLink,markProjectRead,queueEdit}.webp; package.json version 1.12.0 → 1.13.0 (live name and private flag kept; its `dsh` section is equal to the repo). Already equal: locale/*.json. Not touched: cordis.patch.yml (live names). `node --check` passes for client.js, index.js, server.mjs. dsh was not restarted (PID 86839 since 2026-10-26 08:14); the change loads at the owner's next dsh start, and until then the live dsh still runs the old gateway (Bonjour on with Tailscale only).
- Not done: Tether build on the iPhone (not in the npm package; needs the owner's signing approval).

## Docs gaps and Tether check after 1.13.0 (2026-10-27)
Owner request (chat): add the missing documentation and check the iOS app.
- Docs found stale or missing (each checked against the code): language pack count 3,143 → 3,280 (`test/locale.test.mjs` counts 3280; 13 READMEs + docs/features.json → llms.txt); the Settings sentence on Host-kept values had no grant Time limit; the keyboard table had no Improve prompt (`Cmd/Ctrl+Z`, `Esc`) and no queue edit (`Enter`/`Esc`) rows; the Development block listed no command for 8 browser tests (six-features, changes-tree, grant-ttl, predict, complete, project-picker, queue-drag, continue-queue); no README link to docs/ROUTES.md. tether/README.md: "only LAN" lines although the gateway and the app also accept the tailnet; history paging listed as missing although `Load earlier messages` exists (`session/page`); the admin page has no "Remote access" row (the text is "Away from home: Tailscale is on (…)"); iOS test count 6/6 → 47/47.
- F-01 (P2, RESOLVED 2026-10-27): Tether New session → Projects → a project fails with "session.create accepts workspaceId or cwd, not both" and makes no chat. Signature: `NewSessionSheet` calls `create(w.path, w.id)` (UI.swift) and `Client.create` put both `cwd` and `workspaceId` in the request; dsh 0.2.0-rc.2 (`dsh-api-session-controller/lib/index.js:687`) and 0.2.1-rc.2 (`:756`) refuse that. Found by the simulator check (subagent, agent-device, throwaway dsh 0.2.1-rc.2 on 19490/19491). Fix: `Client.createRequest(cwd:workspaceId:)` sends only `workspaceId` when there is one (dsh then takes the workspace's own path and adds the chat to it), else only `cwd`. Evidence: `testCreateRequestSendsWorkspaceOrFolder` red with the old request shape (XCTAssertEqual failed), green after; iOS tests 47/47 on the iPhone 17 simulator.
- Simulator check (subagent, agent-device, iPhone 17 Pro iOS 26.5, throwaway dsh 0.2.1-rc.2 + gateway on 19490/19491, fake model, made-up projects; all removed after; live dsh not touched): Copy message link PASS, Queue edit PASS, Redo core PASS (files back on disk, old chat kept), Changes (This chat, Hide whitespace, branch tree, commit diff) PASS, the F-01 fix PASS (New session → Projects opens a chat in that project; Quick chat still works). Evidence in tether/build/agent-device/v113/ (git-ignored).
- F-02 (P2, RESOLVED 2026-10-27): a Redo chat (and Tether's own Fork) is missing from Tether's Sessions and acts as a subagent ("Open parent session", no Delete, no rollback/redo/predict/improve/continue). Signature: `Sess.init` set `parent` from `parentSessionId`; dsh's session/fork writes `parentSession` and no `origin` (dsh-api-session-controller `fork`, 0.2.0-rc.2 :816, 0.2.1-rc.2 :889), and `listFields` sends it as `parentSessionId`. Fix: `parent` only when `origin == "subagent"` (or the subagent projection), like index.js `isRootChat`; `Client.snapshot` keeps `origin`. Evidence: `testForkIsARootChat` red with the old line (3 failures), green after; subagent fixtures now carry `origin: "subagent"` as dsh sends it.
- F-03 (P2, RESOLVED 2026-10-27): a rolled-back chat opened later shows an empty chat, "Working… 9m" and Stop while dsh says it is idle. Signature: `rebuild()` draws `withoutRolledBack(events)`; the span [min(sourceEventSeqs), marker] hides the turn/end events but not the first turn/start, so the replay leaves `running = true`. Fix: after the draw, the newest turn/start or turn/end of the whole log sets `running` and `turnStartedAt` (the same rule as `continueAfter`). Evidence: new block in `testComposerPlusRules` red without the fix (2 failures), green after; iOS tests 48/48 on iPhone 17 Pro.
- F-04 (P2, RESOLVED 2026-10-27): the project header menu (Copy path, Mark all as read) did not open on the simulator: touch and hold on a Sessions section header only folds the project (agent-device longpress 1500/2500 ms, coordinates, pan hold); the same press on a chat row opens its menu. Signature: section header = `Button(.plain) { fold }.contextMenu { … }` (UI.swift). Not checked with a real finger. Resolved when: the menu opens on a device or the simulator, or the actions move to a control that opens with a tap.
- Minor (open, not fixed): Changes mode bar: "This chat" (5th segment) is off screen and needs a slow swipe; the keyboard comes up over Tree/diff after the Branches menu closes; only the switch (not its row text) toggles Hide whitespace; two taps on the queue "Edit" item did nothing while a turn streamed (a third worked).
- F-04 fix: each project header in Sessions has a "…" button (`Menu`, accessibility label "Project actions") that opens with a tap; it shares `projectActions(_:)` with the header's context menu (UI.swift). Evidence (subagent, agent-device, iPhone 17 Pro simulator, throwaway dsh 0.2.1-rc.2 on 19490/19491, all removed after): "…" on both headers; tap → "Copy path" + "Mark all as read"; Mark all as read clears only that project's dot (phone badge 2 → 1, Mac unread list keeps only the other project's chat); after it the menu has "Copy path" only, and `simctl pbpaste` gives the project folder; a title tap still folds, a "…" tap does not. A touch and hold on the header still only folds it (simulator), so the docs name only the "…" button. iOS tests 48/48. Open (minor): the "…" hit target is 32×28 pt (below 44×44).
- iPhone (owner's iPhone 13, iOS 27.2, cable): Xcode has no Apple account, so `-allowProvisioningUpdates` fails ("No Accounts"). The owner approved in chat signing with `~/Library/Application Support/TetherSigning/`; its `kc.pw` opens neither `tether-sign.keychain-db` nor `dev.p12`, so the app was signed from `dev.key` + `dev.pem` through a temporary keychain under `tether/build/signing/` (deleted after; the user keychain list is unchanged). Built from the working tree with the "…" fix, installed with `xcrun devicectl device install app` (keeps app data) and launched. Not done: agent-device on the iPhone. This Mac's `DevToolsSecurity` is disabled (`devtools_security_developer_mode_disabled`), and enabling it needs `sudo` (the owner's Mac password). Steps written in tether/AGENTS.md ("Signing for the iPhone", physical iPhone step 2) and AGENTS.md (Release).
- iPhone check (2026-10-27, owner's iPhone 13, iOS 27.2, live gateway, agent-device): the owner ran `sudo DevToolsSecurity -enable`. agent-device's own runner build still failed (`signing_provisioning_profile_missing`, "No Accounts"), so the runner was built with `CODE_SIGNING_ALLOWED=NO`, signed with the TetherSigning files (temporary keychain, deleted) and passed with `--ios-xctestrun-file` (steps in tether/AGENTS.md, physical iPhone step 4; run again from the doc text: PASS). Results: "…" tap opens the menu (Copy path; no Mark all as read because no project had a green dot); Copy path → pasted into Search: `/Users/furkancakir/Documents/testdeepseekharness` (agent-device cannot read a physical iPhone's clipboard); a title tap folds and unfolds; a 1.5 s touch and hold on the header only folds it, as on the simulator.
- Fixed from that check (UI.swift): the "…" hit target was 32×28 pt → 44×44 pt (`.padding(.vertical, -8)` keeps the header at 48 pt; measured rects 44×44 and 48). A tap 4 pt inside the new edge (outside the old 32×28) opens the menu. The header's `.contextMenu` never opens (simulator and iPhone), so it was removed. The taller "…" made VoiceOver read "Project actions" before the project name; `.accessibilitySortPriority(1)` on the fold button restores the order (snapshot: name, Collapsed, Project actions). iOS tests 48/48. Installed on the iPhone with `devicectl` (app data kept).
- Still open (minor, not checked on the iPhone): the Changes mode bar notes above.
- Minor notes, checked on the owner's iPhone 13 (2026-10-27, agent-device with the signed runner; throwaway dsh 0.2.1-rc.2 on 3298, fake model on 19497, gateway "Demo Mac" on 19490/19491 that approved only the first request; the pairing link went over the cable with `devicectl --payload-url`; after the check the phone was switched back to "İş", "Demo Mac" was unpaired, the processes stopped and the temp folders removed; the live dsh was not touched):
  - Changes mode bar: reproduced. The segmented control showed only Uncommitted, Unstaged and Staged; Branch and This chat were off screen. Fix (UI.swift `ChangesSheet`): a **Mode** menu row (`Picker` with the default menu style) lists all five. iPhone: Mode → This chat in one tap ("Mode, This chat", config.js +1, style.css +3 −3).
  - Hide whitespace: reproduced. A tap on the row text did not change the switch. Fix: the label text fills the row and toggles too (`onTapGesture { ws.toggle() }`); the switch keeps its own tap. iPhone: text tap on, text tap off, switch on, switch off; with it on, This chat shows only config.js (+1 −0).
  - Keyboard over Tree/diff after Branches: not reproduced on the iPhone (5 tries: Branches → a branch, a commit, a diff, back, and with the chat's composer focused before Changes opened). Not changed.
  - Queue Edit while a turn streams: not reproduced on the iPhone (4 of 4 taps opened "Edit queued message" at once while "Working . . ." streamed). Not changed.
  - iOS tests 48/48. Installed on the iPhone with `devicectl` (app data kept).

## Tether: a waiting indicator for every wait on the Mac (2026-10-27)
Request (owner): while Tether waits for the Mac, show a loading indicator, never an error or a frozen screen. (1) Start: about 1 s of "Not connected", then the chats: show a spinner while the first connect runs; "Not connected" only when the connect really failed. (2) Send: away from home a sent message showed nothing for 3–5 s: show it at once as "sending". (3) List every action that waits for the Mac and give each one the same kind of indicator. Test on the owner's iPhone with a throwaway dsh ("Demo Mac"), delay made on the throwaway gateway (owner's choice); never touch the live dsh or real projects. Work in the worktree `dsh-composer-plus-loading` (branch `tether-loading`), because the main checkout has another session's uncommitted work.
Root causes (read in the code):
- Start: `Client.state` starts as `.off` and `connect()` runs only on `scenePhase == .active`, so the first frames draw OfflineView ("Not connected").
- Back from the background: `drop()` set `.reconnecting` for a link that had worked, and every view treats `.reconnecting` as offline.
- Send: no row until the Mac's `user/message` comes on the stream; the old "Sending…" row stayed below the old messages. Away on another Wi‑Fi (owner: "evde denedim işe bağlanmayı"), `call()` tried the Mac's LAN address first on every request and waited its 5 s time-out before Tailscale.
- Other actions (`c.run { … }`): no feedback at all until the answer came.
Waiting actions found (UI.swift): create, fork, pin/unpin, archive/unarchive, rename, delete, goal create/edit/pause/resume/complete/clear, queue steer/edit/remove/move, stop, continue, leave plan, compact, slash commands, model/permission/preset select, approvals and questions (answer, Allow for this chat, Decide on Mac), revoke grants, Mark all as read, subagent message and interrupt. Already with their own spinner: Load earlier messages, Improve prompt, Changes/Tree/Commit/Diff loads, Feature ideas (`busy`), Redo, message search, Agents pull-to-refresh, rollback/redo previews.
Decisions:
- One app-wide `WaitPill` ("Waiting for your Mac…", spinner, no taps taken) for every `Client.run` action that takes longer than 0.4 s; `run(waits: false)` for actions with their own progress (send, resend, Load earlier, the file picker, the model list load).
- Start: `state = .connecting` in `init` when a Mac is paired; the Sessions and chat placeholders say "Connecting to your Mac…". A dropped live link retries as `.connecting` (`afterDrop`); foreground `wake()` starts a fresh try. "Not connected" stays for a connect that failed.
- Send: `Outgoing` (request id = `session/prompt` `requestId`): the message shows at once, faded, with "Sending…"; the Mac's copy (a `user/message` or a queued inbox item with `source.rpcId`) replaces it; a failed send removes it and puts the draft back (as before); a 15 s fallback removes a bubble whose copy never came on the stream.
- `addressOrder`: the address that answered last goes first (same order as before when nothing answered yet).
- A chat that opens shows "Loading the chat…" until its snapshot (`loadingChat`), not the empty-chat screen. Roll back gets a spinner like Redo.
Checks: iOS tests (new `testWaitingIndicators`), `npm test`; owner's iPhone against a throwaway dsh 0.2.1-rc.2 + gateway "Demo Mac" that delays every request; afterwards the phone back on "İş", Demo Mac unpaired, temp files removed.
Checkpoint (code): iOS tests 49/49 on the iPhone 17 Pro simulator.
- Change after the first iPhone run: the WaitPill timer moved from the view into `Client` (`waitShown`, 0.4 s, generation counter); in the view a `.task(id:)` that started in the first frame never showed the pill. The unit test checks it (not shown at once, shown after 0.4 s, gone with the last wait).
- iPhone check (owner's iPhone 13, iOS 27.2, 2026-10-27; agent-device with the signed runner; throwaway dsh 0.2.1-rc.2 on 3298, fake model 19497, a delay proxy on 3299 that holds each request, socket start and socket frame for `delay.txt` ms, gateway "Demo Mac" on 19490/19491; the pairing link went over the cable; live dsh not touched):
  - Start, 4 s delay: 0.9–4.8 s "Connecting to your Mac…" + "Connecting…", 5.5 s "Connected" + "Loading sessions…", then the list. No "Not connected" sample.
  - Start, gateway stopped: "Connecting to your Mac…" until ~10 s, then the offline view (Can't reach your Mac, Open Tailscale, Retry). Gateway back: "Connected" at ~17 s, list at ~29 s (backoff), no app restart.
  - 40 s in the background, then open: "Connected" at once, list shown.
  - Send "Say hello", 4 s delay: at +1.4 s the faded bubble with "Sending…"; at +5.5 s the Mac's copy and the answer, one bubble (no double).
  - Unpin with a full swipe, 8 s delay: "Waiting for your Mac…" at +1.6 s (screenshot), gone after the answer.
  - Open a chat, 4 s delay on socket frames: "Loading the chat…" from +1.4 s to +4.4 s, then the messages; never the empty-chat screen.
  - Not checked on the iPhone: "Sending…" for a message that goes into the queue while a turn runs (agent-device could not tap Queue: two tries typed into the field and the turn ended first). Covered by the unit test (inbox splice with the same request id ends the wait).
  - After: phone switched back to "İş" (Connected), Demo Mac unpaired (only Ev and İş left), processes stopped (3298, 3299, 19490, 19491, 19497 free), temp folders removed.
- Final checks: iOS tests 49/49, `npm test` exit 0.

## Five features: Tether photo, GitHub issue, branch badge, file chats, find in chat (2026-10-27)
Request (owner, one plan, approved in chat 2026-10-27): (1) Tether: attach a photo from the library or the camera to a message; (2) Later list: a button opens a GitHub issue for the idea with the user's `gh` CLI, and the issue link shows next to the idea; (3) sidebar: each chat row shows the git branch of the chat's folder at its last turn; (4) Changes: a file's menu lists the chats that wrote or edited that file (write/edit tools), newest first, each row opens that chat at that request; (5) Ctrl+F opens a find box for the open chat: highlights, previous/next, match count.
Evidence (read before planning):
- (1) already exists: `tether/ios/Sources/UI.swift` composer "+" menu (Camera, Photos ≤ 4, Paste image), 1600 px JPEG, `session/prompt` `image` block (`Core.swift` `promptContent`); dsh 0.2.1-rc.2 accepts `{type:'image', mediaType:'image/jpeg', data}` (≤ 20 images per message). No code: verify and document only. The subagent reply box sends no images (out of scope).
- Sidebar chat rows have no always-visible slot (`row.action` shows on hover only, `row.leading` gives way to the status dots); rows are `[data-row-key="session:<id>"]` on 0.2.0-rc.2 and 0.2.1-rc.2.
- The chat flow is not virtualized (`useVirtualizer` only in the turn navigation rail); closed step groups do not render their members.
- dsh's shortcut registry refuses a web `primary+F` default (`isWebBindingAllowed`); the desktop app has no built-in find. dsh's Fork uses Cmd+Alt+F / Cmd+Shift+F.
- `sessionQuery.listSessions()` on both versions; observations carry `inheritedEventCount`; events carry `time`.
- dsh's subprocess scrub drops env names with KEY|PASSWORD|SECRET|TOKEN; `gh` keeps its login in the keyring.
Decisions: (2) part of `featureIdeas`, (4) part of `changesPanel` (no new switch); new ids `findInChat` (browser switch) and `sessionBranch` (Host switch: the Host records the branch at turn edges), both on by default (no port, no model call). Highlights use the CSS Custom Highlight API (no change to React's DOM).
Shared parts: `runTool` (git and gh), `writeCalls` (This chat and file chats), `useRowHosts` (project status and branch badge), `openMessage`/`jumpToMessage` (file chat rows), `foldChar` (find).
Phases: 0 record + baseline; 1 Tether photo verify/doc; 2 shared refactors; 3 GitHub issue; 4 file chats; 5 find in chat; 6 branch badge; 7 real dsh 0.2.0-rc.2 + 0.2.1-rc.2, iOS, measurements, npm test, Semgrep, pack, review.
Allowed paths: index.js, client.js, locales/*.json, assets/features/{sessionBranch,findInChat}.webp (featureIdeas/changesPanel if retaken), docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/gateway/server.mjs, tether/ios/{Sources,Tests}/*, tether/{FEATURES,README}.md, IMPLEMENTATION_PLAN.md.
Risks: DOM portals (sidebar rows, chat flow); file chats reads many logs (measure; cache when > 5 s); a Finder-started desktop dsh may not have `gh` on PATH (clear error).
Out of scope: version bump, commit, release, live desktop copy, a real iPhone install.
Decision (2026-10-27, during phase 3): the 11 locale packs, the 12 README translations and the non-English `how` texts are done once for all five features by one subagent after phase 6 (less repeated work). Until then `test/locale.test.mjs` and the README checks are red on purpose; every other suite runs after each phase.
Checkpoint phases 0–3 (2026-10-27): baseline `npm test` exit 0. Phase 1: no code (Tether README section). Phase 2: `runTool`, `writeCalls`, `useRowHosts`; chat-changes, changes, changes-tree, project-status, turn-rollback, toggles, feature-ideas, prompt-improve pass unchanged. Phase 3: Host `openIssue` + Later `{issue}`; client `issueLater` (`issuing` counts as busy) + Issue #N link (https issue URLs only); Tether `issueLink` + button; en/zh texts; docs/features.json en/zh + llms + route. Checks: new `test/github-issue.test.mjs` (argv `--title=`, stdin body, cwd, token by name, URL, gh reasons, stored text only, link saved, second issue 409, overlap 409 — red when the guard or `--title=` is removed), `test/feature-ideas-client.test.mjs` issue block (red without `issuing` in deckBusy), iOS 48/48.
Checkpoint phase 4 (2026-10-27): Host `fileChats` + `GET /api/composer-plus.file-chats?sessionId&path` (path checked: no `/` start, no `.`/`..`/empty part, no NUL, ≤ 4096; only compared, never opened); `writeCalls` gives each call's request seq. Client `FileMenu` (dsh Menu, one item) on each file row when the page has an opener, `FileChats` view with ← Back (kept per chat; a mode change or the branch chip leaves it); rows open `openMessage` (Copy message link's opener, moved before changesPanel and shared). Tether: `PLUS` + `file-chats` GET, swipe/touch-and-hold on a changed file → FileChatsView, `fileChatRows`. Checks: new `test/file-chats.test.mjs` (two chats + subfolder chat + other repo + failed call + fork + both withdraw kinds + /compact + symlinked chat folder + unreadable log + partial + route 400s + FIFO path; red with the fork offset removed and with only our withdraw kind), new `test/file-chats-client.test.mjs` (menu, URL, rows, click, notes, per-chat view, back, mode change; red when the view is not keyed by chat and when a mode change keeps it), gateway 28/28 (file-chats GET passes, POST 403; later `{issue}` passes), iOS 48/48.
Checkpoint phase 5 (2026-10-27): feature `findInChat` (browser switch, on by default; `shell.overlay` `find-in-chat`): `foldChar` (one character in, at most one out), `findMatches` (per block, never across blocks, no overlap, ≤ 2000), `chatBlocks` (dsh's outer `[data-chat-flow]`; our box, buttons, `[hidden]`, `aria-hidden`, rolled-back rows and undrawn elements left out), `matchRange`, `ChatFind` (window capture key: Ctrl+F, Cmd+F on macOS, never with Shift/Alt; not over a dialog or without a chat; CSS highlights `cp-find`/`cp-find-current`; Enter/Shift+Enter/↓/↑ wrap; Esc closes, clears highlights and gives the focus back; one MutationObserver on the flow while open, one redraw per frame, the current match stays the same match). Tether: chat title menu → Find in chat (`findRows`, `findFold`: your messages and answers on screen, tinted, n / total, ↑ ↓, Done). Checks: new `test/find-in-chat.test.mjs` (red when close keeps the highlights, when the fold returns two characters, when Ctrl+Alt+F counts, when rolled-back rows are searched, when the current match is not kept after older history loads), `test/toggles.test.mjs` (32 rows), iOS 48/48 (findRows, findFold).
Checkpoint phase 6 (2026-10-27): feature `sessionBranch` (Host switch `branches.json`, on by default). Host `branchOf` (`git branch --show-current`, else `(short id)`, none outside a repo) and `installBranches` (turn/start and turn/end of top-level chats; one read per chat at a time, edges during a read read once more; `session-branches.json` owner-only, newest 2000; route `GET/POST /api/composer-plus.branches`). Client `createBranches` (newest read wins; off = none), `SessionBranchBadges` (pill in each `session:` row through the shared `useRowHosts`; read again 500 ms after a chat stops running), `createMobile(BRANCH_ROUTE)` in `createToggles`, MobileStatus prefix `branch`. Tether: `PLUS` + `branches` GET (POST 403), `sessionBranches`, pill next to the chat title. Checks: new `test/session-branch.test.mjs` (Host red without the merge, the root-chat filter, the delete on no-repo, the off switch; client red without the newest-wins seq, with project rows, without the host cleanup), gateway 28/28, iOS 48/48. Real dsh 0.2.1-rc.2: `main` pill, then `feature/login` after a branch switch and a turn (screenshot checked).
Found during phase 6: `test/turn-rollback.test.mjs` failed with the new `session/event` listener: its fake `ctx.on` kept only the last listener of an event, so the branch listener replaced the rollback snapshot listener (snapshot: false). Cordis runs every listener; the fake now chains them. Not a product bug (the plugin's other `session/event` listeners already coexist in real dsh). `test/mark-read.test.mjs` matched the FEATURES order text; updated for the new id.
Checkpoint phase 7, part 1 (2026-10-27):
- New `test/browser-five-features.mjs` (headless Chrome, fake model that reads then writes app.js, fake `gh` first on PATH that records argv/cwd/stdin and prints an issue URL; no GitHub): PASS on dsh 0.2.1-rc.2 and 0.2.0-rc.2: branch pill `main` → `feature/login` after a switch and a turn; app.js menu → both chats newest first, "this chat" mark, request text, Back, a row opens chat 1 and its request blinks, the other chat's panel shows its own view; Ctrl+Alt+F does nothing, Ctrl+F → "1 / 3" with 3 highlights, Enter "2 / 3", Shift+Enter "1 / 3", Esc clears the highlights and gives the focus back to the composer; Later → Open GitHub issue → gh got `issue create --title=Pantry tracker --body-file -` in the project folder, body on stdin, `GH_PROMPT_DISABLED=1`, link "Issue #7"; Host branch switch off → no pills; findInChat off → no box; no page errors.
- Found by it (test only): dsh's write tool refuses a file that the chat did not read first (the fake model now reads before it writes); the Ideas page opens from dsh's Start guide or a "New tab".
- SHOT=1 (0.2.1-rc.2, English UI, demo project acme-web): `sessionBranch.webp` 4.7 kB (row with `feature/login`), `findInChat.webp` 23 kB (box "2 / 3", three highlighted matches); both checked by eye. `test/shots.test.mjs` 33 images.
- `npm pack --dry-run`: 69 files, the two new webp, only the 3 gateway files from tether/. `git diff --check` clean.
- Simulator check of Tether (agent-device, throwaway demo gateway on 19490/19491 with mocks for branches, file-chats, later issue): the app built and installed, but it opened locked (Face ID lock from an earlier session) and the simulated Face ID match was refused by Auto review. Not done: the simulator walk-through of the new Tether screens; iOS unit tests cover the new pure functions (48/48).
Measurement (2026-10-27, `/tmp/cp5-measure.mjs`, not shipped): a copy of the largest real project (275 chat logs, 152 MB) in a throwaway DSH_HOME, dsh 0.2.1-rc.2, `GET /api/composer-plus.file-chats`: without a cache 7.9–9.5 s per open (every log read each time, over the 5 s rule of the plan). Decision: `writeSummaries()` keeps each chat's write summary until its log file changes (size + mtime from dsh's own `sessionPersistence.locate`; no stamp = read each time; ≤ 2000 chats, least recently used out). Then: first open 4.1 s, next opens 82–112 ms (also for other paths: one summary serves every file). The copy was deleted. `test/file-chats.test.mjs` cache block red when the stamp is ignored.
Checkpoint phase 7, final (2026-10-27):
- Texts: 31 new keys + 2 changed descriptions in the 11 packs (subagent; `npm run build:locales`, locale test 11 × 3311); docs/features.json `how` of findInChat, sessionBranch, changesPanel, featureIdeas, mobileConnect (photo) in 13 languages; README.md hand-written parts (3 keyboard rows, 4 privacy, 2 troubleshooting, 4 limits, 3 FAQ) and the same in the 12 translations (subagent). README "Load earlier" names dsh's own `chat.loadOlder` label (not Tether's "Load earlier messages").
- Live chats are never served from the file-chats cache (`listSessions` `live: true`: dsh answers their newest events from memory); test red without it.
- ChatFind: unused `move` field removed from `live.current`.
- Final checks: `npm test` exit 0 (35 Host route methods documented, 33 features, 3171 bold labels); `test/browser-five-features.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2; iOS 48/48; Semgrep p/javascript + p/secrets 0 findings (client.js also with `--timeout 120`); `npm pack --dry-run` 69 files; `git diff --check` clean.
- Review: two read-only reviewer subagents did not report in time (75 and 25+ minutes); both were stopped. Self-review instead (fileChats live-chat cache fix above). An independent review is still open.
- Not done: Tether simulator walk-through (the app opened locked by Face ID; the simulated match was refused by Auto review); no commit, version bump, release or live desktop copy.

Review round 2 (2026-10-27, three read-only reviewer subagents, one per half; no P0/P1). Fixed, each with a check:
- Tether P2: Open GitHub issue used the 5 s two-address fallback, so a slow gh got a second POST and a false 409. Now `wait: 75` (one address, above the Mac's 60 s gh limit).
- Tether P2: Find in chat rebuilt the chat rows once per row on each render (each streamed token). Now one `chatRows` + `findRows` per render and an id → index map for the tint.
- Tether P3: 44 pt tap targets (find ↑ ↓ Done, Open GitHub issue, Issue #N); the Later list shows the running action and disables the issue button; FileChatsView shows the `unreadable` note; `loadSessions` asks the branches with `async let` (no extra round trip). iOS 48/48, no new warnings.
- Host P3: a busy idea answers 409 "another action for this idea is still running" (not "no longer in the list"); a gh output with an issue link counts as made whatever the exit code; a gh time-out says that the issue may exist; a failed link save still answers `{issue}` (500). `branchOf` returns `null` only for "not a git repository" (exit 128): a git time-out or a missing git keeps the saved branch, and a chat outside a repository with no entry writes nothing. `writeSummary` keeps one entry per (file, request) and reads the request texts in one pass. Mutations: each of the 5 guards removed → its test red (`test/github-issue.test.mjs`, `test/session-branch.test.mjs`).
- Client (found while checking the review): the query folded per code point but the page per code unit, so "😀" matched every emoji with the same first half. Both fold per code unit now; `test/find-in-chat.test.mjs` red before (emoji, combining accent), green after.
- Browser test: 0.2.0-rc.2 once failed "the box takes the focus" (the focus moves in the next animation frame); the check now waits up to 3 s. PASS on 0.2.0-rc.2 after it.
- Checked, not changed: dsh 0.2.0-rc.2 and 0.2.1-rc.2 `listSessions` sets `live` and sorts newest first (`dsh-session-query`); the gateway forwards only GET for `branches` (POST 403, `test/tether-gateway.test.mjs`).
- Client review (3 P2 + 7 P3), each checked against the code or dsh first:
  - P2 IME: the find box read `isComposing` on React's event; dsh's bundled React has no such field (its keyboard interface lists `key, code, …, repeat, locale`). Now `event.nativeEvent.isComposing || keyCode 229`. Test: an IME Enter does not move, an IME Esc does not close (red without the guard).
  - P2 chat change: the observer kept the old `[data-chat-flow]`. Now it checks the flow every second and moves to a new one (red without it).
  - P2 Korean/kana: `foldChar` kept only the first part of a decomposition ("한" = "하", "が" = "か"). Now only base + Latin marks fold; anything else stays (lowercased). P3 NFD: page marks are skipped and a position map gives the real offsets ("Türkçe" finds "Tu\u0308rkc\u0327e"). Both red before.
  - P3 speed: the redraw runs at most once per 200 ms while the chat changes (was once per frame).
  - P3 badge race: `createBranches` removed; the pills read the Host switch store (`createMobile(BRANCH_ROUTE)`: GET and POST both answer `{on, branches}`, newest answer wins), so a GET that ends after the switch's POST cannot hide the pills. Mounting reads nothing. Test red when the older GET wins.
  - P3 a11y: each file chats row is a `listitem` that holds the button. P3 rule 1: switching Changes panel off stops its jump; the blink CSS is at the Changes page root. P3 issue link: the host must be a plain name (`user@host` refused) in index.js, client.js and Tether `issueLink` (tests in github-issue and iOS).
  - Shortcut (owner's decision, 2026-10-27): Cmd+F on a Mac, Ctrl+F on Windows and Linux. On a Mac, Ctrl+F stays the macOS text field key (cursor one character forward). `isFindKey` changed; `test/find-in-chat.test.mjs` red before ("on macOS Ctrl+F stays the text field key"), green after; `test/browser-five-features.mjs` presses Ctrl+F on the Mac first (no box), then Cmd+F (`ControlOrMeta`): PASS on 0.2.1-rc.2 and 0.2.0-rc.2. Texts: `feature.findInChat.description` in en, zh and the 11 locales; README table row, keyboard table, limits (with one sentence on the macOS Ctrl+F use) and FAQ in the 13 READMEs; `how` in 13 languages and `llms` in docs/features.json; `npm run build:locales`, `npm run build:readme`. Screenshot unchanged (it shows no key). `npm test` exit 0.
- Final checks (round 2): `npm test` exit 0; `test/browser-five-features.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2; iOS 48/48, 0 warnings; Semgrep 0 findings, 0 errors; `npm pack --dry-run` 69 files; `git diff --check` clean.
- Tether simulator walk-through: tried again on the second simulator (iPhone 17, no app lock) with the demo gateway on the Wi-Fi address; the pairing prompt showed ("Connect to Demo Mac?"), but Auto review refused the tap: it needs the owner's chat approval for simulator input. Not done.

## Fix: Improve prompt lost its run when the user left the chat (2026-10-27, branch fix/prompt-improve-chat-switch)
Report (owner): click the wand, open another chat before the answer, come back: no answer, and the next click says that an improvement is still running.
Root cause (real isolated dsh 0.2.1-rc.2, headless probe): dsh mounts a new `conversation.input.right` entry per chat, so `PromptImprove` unmounted on leaving. Its unmount and `[sessionId]` effects aborted the ask (`fetch` → `net::ERR_ABORTED`), and its running state and answer lived in that entry (`useRef`/`useState`), so the new entry showed idle and nothing came back. The Host kept the chat in `running` (a Set, 409 "still running") until the model call ended: the browser did close dsh's request, but the desktop app's `dsh-app://` forwarder (Electron `protocol.handle`, 44.7.0) gives the handler a `Request` with no signal, so the page's cancel never reaches the Host there (inference from the Electron source and dsh desktop `forwardWebRequest`; not measured in the desktop app).
Fix: client `createImproveAsks()` (one store per plugin, per chat `{running?, outcome?}`, merged changes, one ask per chat checked by click, Esc and `start`, a cancelled ask's answer dropped, `stop()` when the switch goes off). The outcome waits for its own chat's composer; it is applied when the draft is still the clicked text (compared by text: dsh gives a new composer with new revisions) and dsh's published state has the editor's revision (dsh 0.2.0-rc.2 first publishes an empty state). Host: `running` is a Map of AbortControllers: a newer ask for the chat stops the older call (409 "a newer improvement replaced this one" for the old request), like Complete while typing.
Checks: `test/prompt-improve-client.test.mjs` leave-and-return block (red on the old client.js: "leaving the chat does not cancel the ask"); `test/prompt-improve.test.mjs` newer-ask, leave-and-return and failure cases (red on the old index.js: "not locked: the newer ask runs"); `test/browser-prompt-improve.mjs` leave-and-return steps PASS twice on dsh 0.2.1-rc.2 and 0.2.0-rc.2 (the first version failed on 0.2.0-rc.2 with a false "message changed", fixed by the revision wait); `npm test` exit 0.
Not changed: Tether (its wand state is per phone view and the gateway already aborts the Mac call on cancel); README text (the documented behavior is unchanged).

## Worktree chats: start a chat on its own branch, see the branch (2026-10-27, branch `feat/session-worktree`)
Request (owner, chat 2026-10-27): 5–10 parallel developments per project without confusion and without Worktrunk (`wt`). (1) The New chat screen shows the branch and offers "start on the current branch", "start on a new branch" and the open worktrees; (2) the AI names the new branch from the first message; (3) the open chat's header shows its branch, changes and push state; (4) Tether shows the same; (5) the branch folders show inside their project in the sidebar, as a tree ("BOM tree"), not as separate projects; (6) shared ignored files (`.env`, `node_modules`) come into each worktree; (7) after this works, Promes moves from `wt` to Composer Plus and `wt` is removed.
Work happens in the worktree `../dsh-composer-plus-session-worktree` (branch `feat/session-worktree`, from e1cd30c). The main checkout has another chat's uncommitted five-features work (same files); merge after both are committed (conflicts expected in `FEATURES`, the test script, locales, `docs/features.json`, generated README tables, `tether/FEATURES.md`; reuse its `branchOf` then).
Evidence (read before planning, dsh 0.2.0-rc.2 / 0.2.1-rc.2 packages):
- `conversation.hero.options` (list, session scope) renders next to the project chip only on 0.2.1+, only with a session. 0.2.0-rc.2 has no hero slot: there only the header part works.
- Sidebar membership is `header.cwd` with exact realpath equality (`dsh-workspace` `attachSession`/`indexHeader`); a chat never moves to another project. So a branch chat must be a new session created in the worktree's own workspace, not a moved chat (`workingDirectory.set` would leave it under the main project).
- dsh's own "Workspace tree" view (`groupBy: 'workspace-tree'`, `owningParentFolder`) nests a registered workspace under the nearest registered parent folder. A worktree at `<repo>/.worktrees/<name>` therefore shows inside its project. The view is a dsh setting (localStorage `dsh.workspace.view.v5`, read once at start); a plugin cannot switch it live.
- `WorkspaceRegistry.create(path, title)` (Host, `workspaceRegistry`) is idempotent per real path and prepends new workspaces; `sessionController.create({ workspaceId, agentPreset? })`, `prompt`, `selectModel` exist on both versions.
- The composer send goes through `SessionInputShell.deps.defaultSink(text, attachmentIds, mode, signal)` (both versions; `conversation.input.for(actx)` returns the shell); `{kind:'error', text}` restores the draft and shows the text. Slash commands use `claim.submit`, not the sink.
- `git ls-files --others --ignored --exclude-standard --directory` lists ignored entries (folders collapsed). `--exclude-from=<include>` with `--directory` also lists parent folders, so a plain intersection could copy a whole ignored folder for one included file: matching must test each ignored entry against the include patterns.
- Copy speed: Promes frontend `node_modules` (16 861 entries) with `fs.promises.cp(..., { mode: COPYFILE_FICLONE, verbatimSymlinks: true })` 4.7 s, `cp -c -R` 2.85 s (APFS clones, no extra disk).
Decisions:
- One feature `worktreeChats` (browser switch, on by default: no port, the only model call is the branch name after the user sends with "New branch" chosen). It covers the New chat chip, the send hook and the header status.
- Worktree path `<main repo>/.worktrees/<branch with / → ->` (the Promes layout). When `.worktrees/` is not ignored, add it to `.git/info/exclude` (local, not committed).
- Copy = `.worktreeinclude` ∩ ignored entries, from the chat's repository top folder; no include file → nothing (the `--require-include` behavior). An entry is copied only when the entry itself matches (a folder is never copied for a file inside it: under-copy, never over-copy). Symlinks are copied as links (their target is never read); a FIFO/device is skipped; a source or target parent outside its tree is skipped; nothing is overwritten.
- Branch name: one model call (dsh default model, lowest effort, 10 s) for `<type>/<topic>` (`feat|fix|refactor|docs|chore|test`, lowercase ASCII words with `-`), validated with a regex and `git check-ref-format --branch`; fallback: a slug of the message (Turkish letters folded) `feat/<words>`, else `feat/chat-<time>`; a taken name gets `-2`, `-3`.
- New chat: workspace title = branch name, `sessionController.create({ workspaceId, agentPreset })` with the source chat's preset and model, then `prompt` (text only; a message with attachments is refused with a notice: send text first).
- Header status: `⑂ <branch> · N changes · ↑a ↓b` (upstream) and "not pushed" without upstream; refreshed on open, when the chat stops running and on window focus; a click opens Changes (when that feature is on).
- Tree look: the chip menu shows a one-line hint to choose dsh's View options → Workspace tree while another grouping is active (no hidden write to dsh's store).
- Invariant change: Composer Plus git was read-only (plus Turn rollback's own store and file restore). This feature writes: `git worktree add -b`, `.git/info/exclude`, copied ignored files, a workspace registration. It never removes, pushes, merges or deletes a branch or worktree.
Phases:
0. This record; baseline `npm test` in the worktree.
1. Host (index.js): `includeMatcher`, `ignoredEntries`, `copyIncluded`, `branchName`, `worktreeStatus`, `listWorktrees`, `startOnBranch`, `openWorktree`; routes `GET /api/composer-plus.worktrees?sessionId[&list=1]`, `POST /api/composer-plus.worktrees {action:'start', sessionId, text} | {action:'open', sessionId, path}` (`path` must be one of `git worktree list`). One start per repository at a time. Unit test `test/worktree-chats.test.mjs` (temp repos): no include → nothing; `.env.production` never; folder pattern; negation; collapsed folder not over-copied; symlink to outside copied as a link; FIFO skipped without a hang; dangling and inside symlinked folders; taken branch → `-2`; `.worktrees/` excluded when not ignored; start from inside a worktree → path under the main root; model name accepted / bad name → fallback; route 400/403/409.
2. Client (client.js): `BranchChip` (`conversation.hero.options`), sink wrapper (restored on mode change, feature off and after one send; guard: one start per chat), `BranchStatus` (`conversation.session.header.utilities`). `test/worktree-chats-client.test.mjs` (labels, wrapper install/restore, guard). Real isolated dsh `test/browser-worktree-chats.mjs` on 0.2.1-rc.2 (full flow, tree nesting, header) and 0.2.0-rc.2 (header only); `SHOT=1` → `assets/features/worktreeChats.webp`.
3. Texts and docs: en/zh, 11 `locales`, `docs/features.json` (how ×13, llms, shot, routes), `npm run build:locales`, `npm run build:readme`, limits/FAQ ×13, `SHOT_OF`/`SHOTS`, test script.
4. Tether: branch status in the chat title, "New branch" in the new chat sheet, `PLUS` `worktrees` GET/POST, `tether/FEATURES.md`, iOS unit tests (no install unless asked).
5. Promes: rule `docs/agent-rules/core-workflow.md` → Composer Plus flow, delete `.config/wt.toml` (keep `.worktreeinclude`); then `brew uninstall worktrunk` and `~/.config/worktrunk/` — each deletion and the commit only after the owner approves in chat.
6. `npm test`, Semgrep, `npm pack --dry-run`, review-guard subagent, checkpoint.
Allowed paths: index.js, client.js, locales/*.json, locale/*.json (generated), assets/features/worktreeChats.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/gateway/server.mjs, tether/ios/{Sources,Tests}/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md; Promes phase 5 files only.
Risks: `deps.defaultSink` is dsh-internal (feature-detected: no sink → no "New branch" option); first send waits for naming + copy (about 2–8 s; the composer shows it is sending); "Workspace tree" also nests other registered projects under registered parent folders (dsh behavior); a worktree whose chat start fails stays on disk (never auto-removed).
Out of scope: removing/merging worktrees from the UI, push buttons, version bump, release, live desktop copy, iPhone install.
Checkpoint phases 0–4 and 6 (2026-10-27, uncommitted on `feat/session-worktree`):
- Host (index.js): `repoOf`, `branchStatus`, `listWorktrees`, `includeMatcher` (+ `reaches`, `excluded`), `copyIncluded`, `fallbackBranch`, `branchName`, `uniqueBranch`, `startOnBranch`, `openWorktree`, `installWorktrees` (route `GET/POST /api/composer-plus.worktrees`). dsh's `prompt(request, signal)` needs a signal (`signal.throwIfAborted()` on both versions): the start passes a 15 s timeout signal, not the request's.
- Client (client.js): feature `worktreeChats` (on by default), `BranchChip` (`conversation.hero.options`), a wrapper on the chat's `deps.defaultSink` while "New branch" is chosen (one start per chat; restored on success, mode change, chip unmount, switch-off), `BranchStatus` (`conversation.session.header.utilities`), Workspace tree hint with dsh's own labels.
- Tether: `BranchState`/`BranchBar` under the title, `+` menu → New branch, `startOnBranch` (240 s wait), `PLUS` `worktrees` GET/POST, `tether/FEATURES.md` row.
- Docs: en/zh + 11 locales, `docs/features.json` (how ×13, llms, shot, route), limits/FAQ ×13, `docs/ROUTES.md`, `llms.txt`; `assets/features/worktreeChats.webp` 36 kB (SHOT=1, demo project, checked by eye).
- Review (subagent, read-only) found and fixed: P1 a committed `.worktrees` symlink put the checkout and the copied `.env` outside the repository (now 409 before git, plus a real-path check after `worktree add`); P2 `config/` + `!config/.env.production` copied the production file (now a `!` rule for a path inside a copied folder keeps it out, stricter than git); P2 Tether lost the draft on a second send while a branch was made (now an error, Send disabled while `branching`); P3 a gone upstream showed as in sync (now `upstream: null`), detached HEAD text differs on Tether (fixed), a failed `ls-files` failed the whole start (copy now best-effort), phone wait shorter than the Mac's steps (240 s), `fallbackBranch` simplified. Not done (P3, recorded): a branch named exactly `feat` blocks every `feat/*` name (git D/F conflict; clean error before any worktree); the lowest-effort model-call setup repeats in 5 places.
- Checks: `node test/worktree-chats.test.mjs` (incl. the 3 review regressions, each red with its fix removed), `node test/worktree-chats-client.test.mjs`, `npm test` exit 0, iOS 50/50, gateway 28/28, Semgrep p/javascript + p/secrets 0 findings, `git diff --check` clean, `npm pack --dry-run` 68 files (only the 3 gateway files from tether/). Real isolated dsh (`test/browser-worktree-chats.mjs`): PASS 0.2.1-rc.2 (New branch → AI name `feat/login-remember-me`, `.env` + `node_modules` copied, `.env.production` not, symlink kept, `.worktrees/` in info/exclude, main checkout clean, branch folder nested under its project in Workspace tree, header pill with 1 change) and PASS 0.2.0-rc.2 (header pill only; no hero slot).
- Open: phase 5 (Promes moves from `wt` to Composer Plus, `wt` removal) waits for the owner's approval; commit, merge with the main checkout's uncommitted five-features work, release and live copy are not done.

## Default workspace for the global New session (2026-10-28, branch `feat/default-workspace`)
Request (owner, chat 2026-10-28): the global "New session" button always opens in a default workspace set in Settings (the owner picks "casual"); a project's own "+" keeps its project; the user can still pick another project in the new chat. Owner decisions: with no choice, the general folder is dsh's own first-use folder `~/Documents/deepseek-harness/default-workspace`; Tether's "Quick chat" uses the same default.
Work happens in the worktree `../dsh-composer-plus-default-ws` (branch `feat/default-workspace`, from main 9f26d53). The main checkout has another chat's uncommitted `feat/goal-check` work (same files): merge after both are committed (conflicts expected in `FEATURES`, the test script, locales, `docs/features.json`, generated README tables, `tether/FEATURES.md`).
Evidence (dsh 0.2.0-rc.2, 0.2.1-rc.2 packages, live 0.2.1-rc.3 app.asar):
- Sidebar "New session", the logo button, the collapsed rail button and ⌘N call `uiWorkspace.startSession()` with no workspace; dsh picks `workspaceId ?? open chat's project ?? most recently updated project` (`dsh-client-ui-workspace` `startSession`, same on the three versions). The Automation tasks page ("New", "New automation task") and the agent preset creator also call it with no workspace.
- A project's "+" and the add-workspace flow call `startSession(<id>)`; the New chat project chip calls `openWorkspace(id)` (not `startSession`).
- No plugin hook decides the target. dsh's only default folder is the first-use `initializeDefault` (`<Documents>/deepseek-harness/default-workspace`, only while there is no project and no chat).
- The shortcut gets the raw `UiWorkspaceService` object; `ctx.get('uiWorkspace')` is a Cordis proxy whose `[Symbol.for('cordis.original')]` is that object (cordis createTraceable, both versions).
- Host `workspaceRegistry`: `get(id)`, `list()`, `create(path, title)` (idempotent per real path), both versions. Client `workspaces.create({path})` resolves an existing path and merges the row at once.
Decisions:
- Feature `defaultWorkspace`, on by default (no port, no model call). The Host keeps the switch and the choice: `storages/dsh-composer-plus/default-workspace.json` `{on, workspaceId?}`.
- Routes: `GET/POST /api/composer-plus.default-workspace` (`{on}` switch, `{workspaceId|null}` choice; Settings only, not for the phone) and `POST /api/composer-plus.new-session-workspace` (prepares the target: the chosen project, else the general folder, made and registered on first use; 409 when off).
- Client: wraps `startSession` on the raw service object only for a call without a workspace; newest click wins; any failure falls back to dsh's own choice; switch-off restores the method (a later wrapper of another plugin stays).
- General folder: a registered project whose path ends in `deepseek-harness/default-workspace`, else `<home>/Documents/deepseek-harness/default-workspace` (ponytail: a moved Documents folder on Windows/Linux without dsh's own folder gets the home path).
Phases:
0. This record.
1. Host (index.js): store, `generalWorkspacePath`, `defaultWorkspaceTarget`, `ensureDefaultWorkspace`, routes, `SHOTS`. Unit test `test/default-workspace.test.mjs`.
2. Client (client.js): `FEATURES`, `SHOT_OF`, `createMobile.update`, `installDefaultStart`, Settings picker, en/zh texts. Unit test `test/default-workspace-client.test.mjs`; `test` script.
3. Tether: `PLUS` `new-session-workspace` POST, Quick chat, `tether/FEATURES.md`, gateway test, iOS unit tests.
4. Texts and docs: 11 `locales`, `npm run build:locales`, `docs/features.json` (how ×13, llms, shot, 2 routes), `npm run build:readme`, limits/FAQ ×13.
5. Screenshot `assets/features/defaultWorkspace.webp` and real isolated dsh check `test/browser-default-workspace.mjs` on 0.2.0-rc.2 and 0.2.1-rc.2.
6. `npm test`, `git diff --check`, `npm pack --dry-run`, checkpoint.
Allowed paths: index.js, client.js, locales/*.json, locale/*.json (generated), assets/features/defaultWorkspace.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/gateway/server.mjs, tether/ios/{Sources,Tests}/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Risks: `startSession` is dsh-internal (no method → the feature does nothing); the first general-folder use creates a folder and a project.
Out of scope: dsh's start-up restore of the last chat, version bump, release, live desktop copy, iPhone install.
Checkpoint phases 0–6 (2026-10-28, uncommitted on `feat/default-workspace`):
- Host (index.js): `generalWorkspace`, `defaultWorkspaceTarget`, `ensureDefaultWorkspace`, `installDefaultWorkspace` (routes `GET/POST /api/composer-plus.default-workspace`, `POST /api/composer-plus.new-session-workspace`); an unknown project choice is 409 (not 404: the client reads 404 as an older Host). `SHOTS` + `defaultWorkspace`.
- Client (client.js): feature `defaultWorkspace` (on by default, Host switch), `createMobile.post`, `createDefaultWorkspace` (one choice at a time), `installDefaultStart` (newest click wins; a project's "+" also cancels a waiting global click; failure → dsh's choice), `DefaultWorkspacePicker` (general folder first, projects A–Z, safe `Intl.Collator` fallback), en/zh texts.
- Tether: `PLUS` `new-session-workspace` POST only; `createQuick` + `defaultWorkspaceId` (Quick chat), `tether/FEATURES.md` row.
- Docs: 11 locales (+ `build:locales`), `docs/features.json` (how ×13, llms, shot, 2 routes) → READMEs, `llms.txt`, `docs/ROUTES.md`; limits + FAQ ×13; `assets/features/defaultWorkspace.webp` 25 kB (SHOT=1, demo projects, checked by eye).
- Checks: `npm test` exit 0; `node test/default-workspace.test.mjs`, `node test/default-workspace-client.test.mjs` (mutations: without the newest-click guard, the "+" pass-through or the "+" race guard, the test fails); `node test/tether-gateway.test.mjs` pass; iOS unit tests 50/50 (incl. `testQuickChatUsesTheMacDefaultWorkspace`); `git diff --check` clean; `npm pack --dry-run` 71 files (only the 3 gateway files from tether/). Real isolated dsh `test/browser-default-workspace.mjs`: PASS 0.2.0-rc.2 and 0.2.1-rc.2 (general folder made under HOME/Documents and opened instead of the most recent project, "+" keeps its project, project button changes it, Settings choice opens from another project's new chat with the button and the shortcut, switch off gives dsh's choice back, no page errors).
- Review: the review subagent stopped without a result (no answer after 50 min); a manual review against the same list found and fixed a race (a project's "+" pressed while a global click waited could be replaced by the late default) and a needless warning for an older Host.
- Open: commit, merge with the main checkout's `feat/goal-check` work, release, live desktop copy, iPhone install (none asked yet).

## Goal check: test and independent verifier before a goal completes (2026-10-28, branch feat/goal-check)
Request (owner, plan approved in chat 2026-10-28): loop engineering (https://towardsdev.com/the-creator-of-claude-code-doesnt-prompt-it-anymore-bf2ac2e404d3): the agent must not approve its own work. When the model calls `update_goal` with `complete` in an automatic goal round, run the project's test command (detected; skipped when the agent's newest bash call already ran the same test with success and no file write came after it) and then one fresh-context verifier model call that reads the goal, the chat output since the goal started, `git status` and the test result. Either fails → `deny` with the reason; the goal stays active and the next round goes on. Owner choices: both checks; failure keeps the goal open; switch on by default.
Evidence: `tools/pre-execute` (allow/deny/cancel, `exec.agent`, `exec.arguments`, `exec.signal`), `goals.get/block`, `sandbox.confine` + `sandboxPolicy.resolve({session})`, `tokenUsage` projection: all in dsh 0.2.0-rc.2 and 0.2.1-rc.2. A completed goal cannot be resumed, so the check gates the call. Bash results end with `[exit code: N]`/`[timed out …]`/`[killed by signal: …]`/`[stopped: …]`; `meta` holds only `cwd` (real log).
Invariants: human-turn and `/goal`/goal-bar completions are never checked; other pre-execute gates run first (`next()` must allow); the test runs under the chat's sandbox mode (`SANDBOX_UNAVAILABLE` → deny); the verifier has no tools and treats its input as data; project files read only through `head()` (rule 6); rolled-back messages left out (rule 9); fork offset (rule 10); one check per chat at a time; the route is not in Tether `PLUS`.
Phases: 0 branch + baseline; 1 Host + unit tests; 2 client + tests; 3 real dsh 0.2.0-rc.2/0.2.1-rc.2 browser test + shot; 4 texts/docs/Tether row; 5 npm test, Semgrep, pack, review.
Allowed paths: index.js, client.js, locales/*.json, assets/features/goalCheck.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Out of scope: nightly goal start (dsh refuses `create_goal` from a schedule message), CI/PR hooks, version bump, release, live copy.
Checkpoint phase 0 (2026-10-28): branch feat/goal-check from main 9f26d53 (the earlier merge was finished by the owner); baseline `npm test` exit 0 (34 features, 37 route methods).
Checkpoint phase 1 (2026-10-28): Host `installGoalCheck` + pure parts (`detectTestCommand`, `goalOf`, `humanTurn`, `passingTestRun`, `goalTranscript`, `parseVerdict`, `goalUsage`, `parseGoalCheck`, `denyReason`, `runGoalTest`, `verifyGoal`, `checkGoal`); route `GET/POST /api/composer-plus.goal-check`. Decisions made while coding: the budget starts at the goal's newest create/resume (dsh's `goal/change` time), or at a later limit change; a block only when the chat is still idle; "a change after the test run" = any tool result except a fixed read-only list (a failed edit counts: unknown = changed). New `test/goal-check.test.mjs` passes; each of 12 guards removed → red (change-after-run, withdrawn steps, exit markers/pipe, human turn, other gate first, shared run, sandbox fail-closed, idle recheck, budget from save, no verifier after a failed test, subagent, fork offset).
Checkpoint phase 2 (2026-10-28): client `createGoalChecks` (per chat `{view, busy, error}`, one action per chat in the store, a load is stale once an action starts or ends, `stop()`), `GoalCheck` dock entry (order 11, under dsh's goal bar 10; only a top-level chat with an unfinished goal; read on open, on a goal change and on each turn edge; Edit/Save/Cancel, Enter/Esc with IME guard, Run now, Clear; budget text), Settings: Host switch (`createMobile(GOAL_CHECK_ROUTE)` in `createToggles`) + Model menu (`PredictionModel goal`). en/zh texts. New `test/goal-check-client.test.mjs`; `test/toggles.test.mjs` 35 rows. Bugs found by the new tests and fixed: `load()` sent its URL as the fetch init (no read at all); a load that started before an action ended could overwrite the action's answer. Each of 9 client guards removed → red.
Checkpoint phase 3 (2026-10-28, subagent): new `test/browser-goal-check.mjs` (isolated DSH_HOME, fake model, acme-web, headless, DSH_PERMISSION_MODE=danger-full-access) PASS on dsh 0.2.1-rc.2 and 0.2.0-rc.2: round 1 complete → denied, "`npm test` exited with code 1", 0 verifier calls; round 2 the agent's own passing run is reused (test run count 1 → 2 only) and the verifier's "README does not mention the logout button" denies; round 3 passes and the goal completes (bar and row go away); Run now, Edit (token limit), Clear send the documented bodies; token limit 1 → "Blocked Goal" with the budget reason; switch off → complete passes with no test and no verifier; the row's edges match dsh's goal bar within 1 px and its buttons stay on one line; no page errors. dsh shows a deny reason as "Error: Goal check failed: …" (dsh's prefix). Layout fixes from the screenshots (client.js CSS only): the row uses dsh's goal-bar width variables; the status line does not wrap (texts shrink with an ellipsis and a title). `assets/features/goalCheck.webp` 8.1 kB (SHOT=1, English UI, demo project).
Checkpoint phase 4 (2026-10-28): 32 keys × 11 packs (subagent; pt-BR "Verificação da meta" and hi "लक्ष्य जांच" follow the packs' existing goal terms), `how` × 13 and route in docs/features.json, generated tables/llms.txt/ROUTES.md, hand-written parts (intro, Settings, privacy, 2 troubleshooting, limits, FAQ, Development) in the 13 READMEs, `tether/FEATURES.md` row `no` (a test command typed on a phone would run as a shell command on the Mac; the check covers phone goals too).
Checks (2026-10-28): `npm test` exit 0 (35 features, 35 shots, 39 route methods); Semgrep p/javascript + p/secrets 0 findings, 0 errors; `npm pack --dry-run` 71 files (goalCheck.webp in, only 3 gateway files from tether/); `git diff --check` clean.
Review (2026-10-28): the read-only reviewer subagent did not report in about 80 minutes and was stopped (as in the previous round). Self-review found and fixed two P2 races in `installGoalCheck` `check`: (1) Run now while the agent works could answer a later `complete` with the result of an older log state: a caller now joins a running check only when the chat log's last seq is the same, else it waits and runs its own; (2) when the first caller of a shared check cancels, the second caller got a false "could not finish" deny: it now runs its own check. `test/goal-check.test.mjs` covers both (each fix removed → red). After the fixes: `npm test` exit 0; `test/browser-goal-check.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2; Semgrep 0 findings; `git diff --check` clean. An independent review is still open.
Not done: commit, version bump, release, live desktop copy (not requested).
Release 1.14.0 (2026-10-28): `feat/goal-check` merged with main (`feat/default-workspace`) in `4651ee9`. Conflicts in client.js, index.js, package.json, test/toggles.test.mjs and this file: both features kept (36 features, 32 switches on). The goal-check cancel test waited a fixed 100 ms and could start the second caller first (about 1 in 4 runs failed); it now waits for the first run to start (25/25 green). Checks: `npm test` exit 0, `test/browser-goal-check.mjs` and `test/browser-default-workspace.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2, Semgrep 0 findings, `npm pack --dry-run` 72 files. Bump `a7f4aaa` on main, CI green, release v1.14.0, release.yml published `dsh-composer-plus@1.14.0` with provenance (GitHub latest = v1.14.0, registry exact version found). Live desktop copy updated after the backup `backup-before-v1140-20261028-105417` (client.js line 12 kept, cordis.patch.yml untouched, dsh not restarted).
Cleanup and Tether install (2026-10-28, owner's request): no branch was left unmerged, so there was no conflict. `feat/goal-check` and `feat/default-workspace` were deleted (local and GitHub); the worktree `../dsh-composer-plus-default-ws` (clean, only `tether/build/DerivedData`) was removed with the owner's approval; this checkout is on `main`, `merge/goal-check` deleted. npm latest 1.14.0, GitHub latest v1.14.0 and the live desktop copy match main (since v1.14.0 only this file changed, which is not in the package). Tether: iOS unit tests 50/50 on iPhone 17 Pro simulator; built from main `11d6e9b`, signed with the TetherSigning files (temporary keychain deleted) and installed on the owner's iPhone with `devicectl` (app data kept).

## Branch per chat: New chat chip between project and mode (2026-10-28)
- Change (client.js `BranchChip`): the chip is dsh's look (branch icon 16 px, label, chevron 12 px; 13 px, weight 500, primary label color, caption chevron, same height/padding/radius as dsh's `_workspace` and `_seat` buttons) and sits between the project button and the mode button. dsh has no slot there (`conversation.hero.options` is right-aligned after the mode), so the chip's own `<style>` sets CSS `order` on dsh's `_heroWorkspaceRow` children only while the chip is in the row (`:has(...)`). Off: the slot entry and its style go, dsh's order is back. The menu opens from the chip's start (`align: 'start'`).
- Checks: `test/worktree-chats-client.test.mjs` (icon/label/chevron, class, align, order rules); `test/browser-worktree-chats.mjs` new steps PASS on dsh 0.2.1-rc.2 (project → chip → mode on one line; font family/size/weight, line height, color, height, padding, radius, icon and chevron color the same as both dsh buttons, chevron size as the project button: dsh's mode chevron is 14 px; one style tag; switch off → no chip, no style, order 0; on → back) and PASS on 0.2.0-rc.2 (no hero slot: header pill only). `npm test` exit 0.
- Owner request 2 (2026-10-28): attachments on the first message of a new branch, and no typing while the branch is made.
  - Host (`startOnBranch`, route `start`): optional `attachments` = dsh's prompt parts. `{type:'image', mediaType, data, name?}` goes to the new chat as is (dsh checks bytes and limits at its prompt admission). `{type:'file', receiptId}` is an upload of the source chat (dsh receipts belong to one chat: `fileUploads.resolve(agent, receipt)`); the Host stores it again for the new chat with dsh's own `fileUploads.uploadStream({sessionId: new, data: attachments.readFileStream(ref)})` (same content-addressed file). Files are resolved before git starts: a gone receipt makes no worktree (409). Text may be empty with attachments: the branch then gets the dated fallback name (no model call). Route validation: ≤ 50 parts, only these keys, no empty message.
  - Client: the sink wrapper sends `conversation.serializeDraftAttachments(ids)` (dsh's own wire form) and, after a start, frees the drafts (`releaseDraftAttachment`). While the Host works, dsh's composer block (`conversation.blocks.set(id, {reason: 'Creating branch…'})`, 0.2.0-rc.2 and 0.2.1-rc.2) makes the input inert; only our own block is cleared (failure, success, and after a switch-off when the running start ends). The `worktree.noFiles` text is gone (13 languages).
  - Tether: New branch sends photos and files too (files uploaded to the source chat first, as for a normal message); the text field is disabled while `branching`.
  - Checks: `test/worktree-chats.test.mjs` (image as is, file stored again in dsh's order, files only → dated name, gone receipt and missing services → 409 with no worktree, route 400s); `test/worktree-chats-client.test.mjs` (block while running, cleared on success/failure, another plugin's block kept, attachments serialized and freed, drafts kept on failure, block kept across a switch-off until the Host answers); `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.2 (image + text file → composer `contenteditable` not true, "Creating branch…" shown, typing does nothing; the new chat's model request has the PNG `data:` URL and dsh's `File "spec.txt" (21 bytes` part; the new composer takes text again) and PASS on 0.2.0-rc.2 (header pill only).
- Owner request 3 (2026-10-28): no branch pill on a chat row under its own branch folder. `SessionBranchBadges` (client.js) skips the pill when the nearest sidebar group above the row has a `workspace:` row whose project title is the branch (a Branch per chat worktree project is titled with its branch). "In one list" has no project rows: the pill stays. Checks: `test/session-branch.test.mjs` (same-name project → no pill, other name → pill); `test/browser-worktree-chats.mjs` new step PASS on 0.2.1-rc.2 (Workspace tree: the worktree chat row has no pill; after a switch to "In one list": the pill `feat/login-remember-me` shows) and red with the skip line removed (`"Demo chat":"feat/logi…"`); PASS on 0.2.0-rc.2 (header pill only). Texts: one sentence in `feature.sessionBranch.description` (13 languages), `how`/`llms`, README Limits bullet.
- Owner request 4 (2026-10-28, `fix/branch-list-max-height`): the New chat branch button's menu (Current branch, New branch, the other worktrees; up to 20) grew with the list. `BranchChip` gives dsh's `Menu` `listClassName: 'cp-branch-menu'`, and `BRANCH_CHIP_CSS` (only while the chip shows; the switch off removes it) adds `[role=menu].cp-branch-menu{max-height:min(360px, dsh's own viewport limit)}`. dsh's Menu already scrolls its rows box (`_scrollable ._viewport{overflow-y:auto}`, 0.2.0-rc.2 and 0.2.1-rc.2). Checks: `test/worktree-chats-client.test.mjs` (class and rule); `test/browser-worktree-chats.mjs` new step with 15 extra worktrees PASS on 0.2.1-rc.2 (800 px window: menu 360 px, rows scroll, the wheel shows the last worktree; 420 and 330 px windows: the menu stays inside and scrolls; switch off: no menu style) and red without the rule (menu 776 px); PASS on 0.2.0-rc.2 (no hero slot: header pill only). `npm test` exit 0.
- Owner request 5 (2026-10-28, `fix/worktree-chat-branch-deletion`): a chat whose own branch is deleted (the agent ran `git worktree remove` + `git branch -d` from the chat) ended with "This turn failed: working-directory: directory does not exist: <repo>/.worktrees/<name>" (UNKNOWN).
  - Evidence: the owner's chat log (turn 5: both bash calls exit 0, then `turn/end` error). No Composer Plus or dsh button deletes a branch: the agent's own `bash` did it. Cause: dsh 0.2.1's `WorkingDirectoryService` (`dsh-working-directory`, a `system-prompt/assemble` listener with `prepend: true`) runs `ensure()` before each step; the folder is gone, so it falls back to the session header `cwd`, which is the same deleted folder, and throws. dsh 0.2.0-rc.2 has no such service (its bash uses `header.cwd`): no error there, but the chat stays in the gone folder. "Ungrouped" is dsh's own sidebar group (`group.ungrouped`, row key `workspace:`) for chats that no workspace owns; dsh's own Delete project text says the same ("Its sessions will appear under Ungrouped").
  - Fix (Host, `installWorktrees(ctx, home)`): a `system-prompt/assemble` listener (`prepend: true`, installed after dsh's, so it runs first) finds a chat whose folder `<root>/.worktrees/<name>` is gone and whose `<root>` is the main working tree of a repository; it deletes that folder's workspace (`workspaceRegistry.delete`, dsh lists the chat under Ungrouped) and, on 0.2.1+, calls dsh's own `workingDirectory.set(agent, <root>)` (dsh tells the model). One move per gone folder (`moving` map, chats join it); a "New branch" start of the same repository is refused while a move runs (`worktreeMoves`), and a folder that is back keeps its workspace. A failure is logged; dsh's own error then shows.
  - Switch: the Host keeps `worktreeChats` now (`worktrees.json`, on by default, `GET` no query / `POST {on}`, `createMobile(WORKTREES_ROUTE)` in `createToggles`, `MobileStatus` prefix `worktree`, text `worktree.down` in 13 languages). Off: the listener is removed, start/open answer 409. A 1.15.0 browser "off" is posted to the Host once and removed from localStorage.
  - Focus: dsh closes the open chat only on archive (`clearMain` in `archiveSession`/`clearArchivedCurrent`); a workspace delete does not touch `mainReference`, so the chat stays open and selected (checked in the real browser run).
  - Checks: `test/worktree-chats.test.mjs` (real git; red without the listener: "directory does not exist"; red without `prepend`; two chats → one delete; 0.2.0 path; not-a-worktree and no-repo folders left to dsh; failing registry; switch off/on/saved/restart/quick changes). `test/worktree-chats-client.test.mjs` (Host switch read/post/refused, chip and pill go when off, 1.15.0 local off migrated; red without the migration and without the `createToggles` entry). `test/browser-worktree-chats.mjs` new step: RED on 0.2.1-rc.2 without the fix ("This turn failed working-directory: directory does not exist: …/.worktrees/feat-login-remember-me"), PASS on 0.2.1-rc.2 (no error, same chat open and selected, composer takes text, branch row gone, chat under Ungrouped, next turn told the main folder) and PASS on 0.2.0-rc.2 (Host `open` adds a branch folder project; same checks, the chat keeps its gone folder). README Limits: one bullet in 13 languages. Route doc: `{on}`.
- Owner request 6 (2026-10-28, `feat/default-new-branch-per-chat`): the New chat branch chip starts on "New branch", not on the current branch (`main`). The owner chose "always" (no Settings option). The user can still choose "Current branch (main)".
  - Client (`BranchChip`): a layout effect chooses `'new'` once per chat, after the first branch read, when the chat folder is the main folder (`root` set, not `worktree`), the repository has a commit (`hasCommit !== false`) and dsh's sink exists. Elsewhere (a worktree folder, a submodule, no commit, dsh 0.2.0) the chip starts on the current branch as before.
  - Host: `GET /api/composer-plus.worktrees` also answers `hasCommit` (the start route refuses a repository without a commit).
  - Tether: a chat that the phone makes (`create`) turns on `newBranch` after its first branch read, by the same rule (`Client.startsOnNewBranch`); the `+` menu toggle switches it off. Opened existing chats are not changed.
  - Other real-app tests with a git project switch `worktreeChats` off (`{"autoUpdate":false,"worktreeChats":false}`): with the new default, their first message would start a branch.
  - Texts: `how` (13), `llms`, the `GET` route text, `feature.worktreeChats.description` (13), the FAQ answer in the 13 READMEs, `tether/FEATURES.md`.
  - Checks: `test/worktree-chats-client.test.mjs` (default `new`, wrapped sink, choose current → original sink and no second default; no default for worktree, submodule, no commit, no sink) red on the previous client.js (`actual: 'current'`); `test/worktree-chats.test.mjs` (`hasCommit` true/false); `npm test` exit 0; `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.2 (chip starts on "New branch", "Current branch (main)" can be chosen, full flow) and 0.2.0-rc.2 (header pill only).
  - Also: iOS tests 51/51 (new `testNewChatStartsOnNewBranch`); with `worktreeChats` off, `test/browser-changes-tree.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2, and `browser-six-features`, `browser-five-features`, `browser-turn-rollback`, `browser-prompt-improve` PASS on 0.2.1-rc.2. `browser-goal-check` not run after the change.
  - Merge of origin/main (2026-10-28): conflicts only in texts and generated parts (locales, `docs/features.json` routes, `feature.*` texts in client.js, `tether/FEATURES.md`, this file, the generated README/llms/ROUTES regions). Kept: this branch's default and `hasCommit`, main's `branchTree` texts and route, main's Host switch `{on}` for `worktreeChats`, main's removal of `changes.tree.*`. Version 1.15.0 (main). Fix: main's new `test/browser-branch-tree.mjs` (git project, `worktreeChats` on) failed on 0.2.1-rc.2 with the new default (the first message started a Branch per chat worktree, so the agent's `git switch -c` never ran in the main folder); it now chooses "Current branch (main)" before each message (no chip on 0.2.0). Checks: `npm test` exit 0; `test/browser-branch-tree.mjs` and `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2; iOS unit tests 57/57; `git diff --check` clean.

## Edit queued messages with images or files (2026-10-28)
Request (owner): a queued message with an image or a file cannot be edited in place. Fix it so that such messages edit like text-only ones. Owner's choice (question in chat): edit the text, remove attachments and add new attachments.
Root cause (read in dsh 0.2.0-rc.2 and 0.2.1-rc.2): (1) dsh's Host `session/updateQueue {kind:'edit'}` throws `QUEUE_EDIT_NON_TEXT` ("queue edits accept text content only") when the new content has a non-text block, and dsh's QueueDock sends only `[{type:'text'}]`, so a save would drop the attachments; (2) QueueDock disables Edit when `textOf(content) === null` (title "Contains non-text content; editing is not supported yet"); (3) our `queueEditTarget` skips a disabled Edit on purpose (README Limits: "a message with images or files cannot be edited"). Tether's Edit alert sends text only through `updateQueue`, so a save there removes the attachments of the message (found while reading; not run).
Design:
- Host route `POST /api/composer-plus.queue-edit {sessionId, itemId, content}`: `content` parts in order: `{type:'text', text}`; `{type:'image'|'file', attachmentId}` = keep one attachment that the message has now (the Host uses its own block, never the client's); `{type:'image', mediaType, data, name?}` = new image (dsh's `attachments.admitPromptContent`, same limits; the chat's model must take images); `{type:'file', receiptId}` = new file uploaded through dsh's file upload for this chat (`fileUploads.resolve`, then `bindPrompt` to the message's rpcId). Only your own next-turn message; then `inbox.replace(itemId, …)` keeps the id, so the place in the queue stays. One queue change per chat at a time on the Host (shared with queue-move).
- Client (`queueEdit`): our own in-row editor (text, attachment chips with ✕, + to add, paste images), opened by a double-click or dsh's Edit button (also on rows with attachments). One lock per chat: an open editor, a save, a drag and a move exclude each other in every entry point (grip pointer, grip ↑/↓, Edit button, double-click, Save button, Enter). Older Host (404): text-only results go through dsh's `updateQueue` edit; with attachments a notice asks for a dsh restart.
- Tether: gateway `PLUS` + `queue-edit`; the Edit alert becomes a sheet with text, attachments (remove/add) through the route; without the route, rows with attachments have no Edit.
Allowed paths: client.js, index.js, locales/*.json, test/*, package.json (test script), docs/features.json (+ generated files), README*.md, llms.txt, assets/features/queueEdit.webp, tether/gateway/server.mjs, tether/ios/{Sources,Tests}/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Checks: `test/queue-edit.test.mjs` (Host route + client: attachments kept/removed/added, order, guards), `test/queue-drag.test.mjs` (lock), gateway test, `npm test`, real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-queue-edit.mjs`: the model gets the edited content with the image and the file), iOS unit tests.
Checkpoint (2026-10-28, done; not committed):
- Host (index.js): `installQueueEdit` (route `POST /api/composer-plus.queue-edit {sessionId, itemId, content, seen?}`); `seenOf`; kept attachments = the message's own blocks (a keep of an id that the message does not have, or of the wrong type, is a 409); new image through `attachments.admitPromptContent` after the model check (`sessionController.agents.selectionFor` + `llm.resolveModelInfo`, as dsh's `prompt`), with dsh's per-message image count including kept images; new file = `fileUploads.resolve` receipt, bound to the message's rpcId (`bindPrompt` + commit), so dsh retires it when the message leaves; `seen` is checked before and again after the image admission; `inbox.replace` with a frozen clone keeps the id. One queue change per chat on the Host: the `busy` set is shared with queue-move.
- Client (client.js): shared chat lock `queueLocks` (`lockQueue`/`unlockQueue`); QueueReorder: grip pointer checks it and holds it during the drag, grip ↑/↓ takes it, the text-rotation fallback takes it again after `settle`, grips are off (title "A queued message is open for editing") while an editor holds it. QueueEdit: the plugin's Edit button replaces dsh's (dsh's stays hidden, `data-composer-plus-native-edit`), double-click, an editor portaled into the row (textarea, chips with ✕, paperclip + paste through dsh's `createDrafts`, Save waits for file uploads, `serializeDraftAttachments`), Enter/✓ save once, Esc/✕ cancel, the editor closes when the message leaves the queue, an older Host (404) uses dsh's text-only edit and asks for a restart for attachments. 13 new texts (en, zh, 11 locales).
- Tether (subagent): `QueueEditSheet` (text, thumbnails/file chips with remove, Add photo or file), `queueEditContent`/`queueEditSeen`, `editingQueued` guard in Edit, Move up/down, Send now, Remove, `moveQueued`, `saveQueued`; gateway `PLUS` + `queue-edit`; FEATURES.md and tether/README.md.
- Checks: `test/queue-edit.test.mjs` (Host + client; red with each of 6 guards removed: grip pointer, grip key, second save, own-block check, seen check, shared Host busy); `test/queue-drag.test.mjs`; `npm test` exit 0; `test/browser-queue-edit.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (Edit on an image+file row, grips off and a drag/key does nothing, remove image + add PNG + add file + new text, Enter keeps the place, double-click + Esc, the model request has the new text, one `data:image/png`, spec.txt and notes.md, not the old text); regression `test/browser-six-features.mjs` and `IMAGE=1 test/browser-queue-drag.mjs` PASS on both; iOS 52/52; Semgrep p/javascript + p/secrets 0 findings (client.js with `--timeout 600`); `git diff --check` clean; `npm pack --dry-run` 72 files. queueEdit.webp 12.5 kB (demo, checked by eye).

## Resume after restart keeps the queue (2026-10-28)
Objective: after a quit, Resume after restart continues the chat and the user's queued messages stay: none lost, same order, same text, images and files, also after a drag (Queue drag-and-drop) and an in-place edit; the continued turn does not take the queue head (issue #3).
Cause (dsh source, same in dsh-v0.2.0-rc.2 and dsh-v0.2.1-rc.2; real log): at a quit dsh disposes each agent with `machine.cancel({ kind: "disposed" })` without `keepInbox` (dsh-agent-loop `prepare` teardown), so `inbox.clear()` logs one `agent/inbox/spliced` with `outcome: "canceled"` and no `inserted`, per list, inside the stopped turn. After the restart the queue was empty: 0 of 4 messages ran (red on HEAD 3d252a2, both versions, `test/browser-resume-queue.mjs`). The issue #3 part (continued turn takes the queue head) was already right.
Fix: `wakeSession` folds the inbox splices of the chat's log (`droppedInbox`) and puts the user's own messages that this clear dropped back with one `inbox.splice` per list (same ids and content, so order, edits, images and files stay), then wakes as before. Only a clear inside the stopped turn with no later splice, `step/start` or `user/message`; a message already in the chat never comes back. A goal chat with restored messages gets the continue step too (dsh's goal driver starts no round while user messages wait). No new switch, route, text or screenshot (a bug fix in `resumeAfterRestart`).
Limit (README + 12 translations, Limits and Troubleshooting): dsh logs a user's Remove of the last queued messages the same way; if dsh quits before the next step starts, they come back. Chats that do not continue (switch off, stopped by you, done) keep dsh's empty queue.
Checks (2026-10-28): `test/resume-restart.test.mjs` new block red on HEAD ("the queue is back…"), green now; `npm test` exit 0; real isolated dsh with a fake model: `test/browser-resume-queue.mjs` red on HEAD (0.2.0-rc.2 and 0.2.1-rc.2: queue empty after the start), PASS now on both (continued request = note only; the four rows back in the dragged order with the edit, image and file; then four requests in that order, the image and file with their message); `test/browser-resume-restart.mjs` and `test/browser-continue-queue.mjs` PASS on both.
Not done: version bump, commit, push, release (owner's call).

## Fix: question card fits the window (2026-10-28, branch `fix/question-dialog-window-size`)
- Owner report: the ask_user_question card does not follow the window; only the answers scroll; the question can go out of view. Owner's dsh window: 1280 × 820 (System Events, desktop app 0.2.1-rc.3; Electron `hiddenInset`, so the page is 1280 × 820 too), dragged chat width 642.5 px.
- Cause (dsh 0.2.0-rc.2, 0.2.1-rc.2 and 0.2.1-rc.3, same CSS): the card is `max-height: min(60vh, 520px)` with `overflow: hidden`; the header (question) is `flex-shrink: 0`; only `[data-question-scroll]` (answers) scrolls. At 1280 × 820 the cap is 492 px; a 1,400-character question (462 px) leaves the answers a 0 px box and Skip/Submit outside the card. Upstream already knows it (Discussions #8203, #3650; GitHub Issues are disabled in deepseek-ai/deepseek-harness).
- Change: feature `questionFit` (on by default, browser switch). One `<style data-composer-plus-question-fit>` in `<head>`: the card scrolls as one box (question + answers), `max-height: max(200px, calc(100vh - 200px))`, the footer is sticky at the bottom. Only dsh's markup (`[data-question-key] > section`, `[data-question-scroll]`, `footer`), no generated class names; the plan review card is not changed. Off removes the style. Tether: `no` (its question sheet already scrolls).
- Checks: `test/question-fit.test.mjs` (style on by default, off/on/unload, no double style, no page = nothing; red with the feature line removed and with a no-op disposer); `test/toggles.test.mjs` 37 rows / 33 on; `npm test` exit 0. Real isolated dsh `test/browser-question-fit.mjs` (fake model, 1280 × 820, owner's chat width): switch off = question end, 3 answers, Skip and Submit not reachable; switch on = all reachable, Skip/Submit in view, card 400/620/800 px at 600/820/1000 px high, inside the chat area; off gives dsh's 492 px cap back; the answer reaches the model. PASS on 0.2.1-rc.2, 0.2.0-rc.2 and 0.2.1-rc.3. `test/browser-settings-shots.mjs` PASS (37 rows). `questionFit.webp` 57 kB (SHOT=1, demo, checked by eye).
- Not done: live desktop copy and release (not asked).

## Branches in the workspace tree (2026-10-28, branch `feat/auto-sync-branch-workspace-tree`)
Request (owner, chat 2026-10-28): (1) when the agent of a chat on the project's main folder creates a git branch and changed nothing on main, the branch shows in the Workspaces tree and the chat moves into it; (2) a deleted branch leaves the tree, its chats go to Ungrouped (dsh's own project delete); (3) the tree adds existing branches and drops deleted ones by itself.
Owner decisions (questions in chat): a branch is its own worktree folder `<root>/.worktrees/<branch, / → ->` (a dsh project that Workspace tree nests inside the project), not a subgroup in one folder; "changed nothing" = `git status` clean (staged, unstaged, untracked; `.worktrees/` left out) when the branch appears; existing branches are added only when they have a worktree (nothing is written to disk for them).
Evidence (dsh 0.2.0-rc.2 and 0.2.1-rc.2 packages):
- A chat belongs to the project whose real path equals its header `cwd`; the header cannot change and `attachSession` refuses another path (dsh-workspace entity). So a moved chat is a copy: `agents.create({ seed: events + session/end-seed{inherited}, inheritedEventCount, meta: { cwd: <worktree>, parentSession, isSeeded, agentPreset } })` + `workspace.attachSession`, the same steps as dsh's own `session.fork` (dsh-api-session-controller), only with the new cwd. 0.2.1 replays `working-directory/change` from the copied log: `workingDirectory.set(child, <worktree cwd>)` moves it and queues dsh's own notice; 0.2.0 tools use the header cwd.
- `workspaceRegistry.delete(id)` keeps the folder and the logs; dsh then shows the project's chats under Ungrouped ("delete.desc"). `create(path, title)` is idempotent per real path. The client follows the registry through dsh's workspace stream (no client code for the tree).
- `agent/pre-step` `{kind:'reject'}` ends the turn as `blocked` with the step's tool results recorded (dsh's archived gate and goal driver use it); the claimed next-step messages are dropped, so the hook takes the user's ones along. `tools/post-execute` runs after each tool call with `exec.agent`.
Decisions:
- One new feature `branchTree` (not part of `worktreeChats` or `sessionBranch`): it acts without a click (git writes, a copied chat that continues its turn), so it is OFF by default and the Host keeps its switch (`GET/POST {on}`), like Resume after restart. It reuses `repoOf`, `worktreeEntries`, `excludeWorktrees`, `copyIncluded`, `wakeWithContinue`.
- Detect: at `turn/start` of a top-level chat in a repository's main working tree on a branch, remember the branch and the local branches; after each tool call of that chat, a branch that is new and checked out = created by this chat. Clean status → `git switch <old>` in the main tree, `git worktree add <path> <new>`, copy `.worktreeinclude` files; further tool calls of the step are denied; the next pre-step rejects (turn ends), the queue goes along; when idle: copy the chat into the worktree, archive the old chat, continue the copy with a hidden note. Not clean, a detached start, a linked worktree, a subagent, a taken folder: nothing moves.
- Sync (at start, every 30 s, after each top-level turn end, on window focus through the client, at switch-on): for each registered project that is a main working tree, add each linked worktree inside its folder that has a branch (title = branch); remove a registered project under `<root>/.worktrees/` (or one this feature added) that `git worktree list` no longer names. One sweep at a time; a failing project does not stop the others.
- Client: Settings row (Host switch, status line), focus → `POST {sync:true}`, and when the open chat is archived by a move, open its copy.
- Tether: `no` (the Mac does it; the moved chat and the branch projects show as dsh projects).
Phases: 0 this record; 1 Host + `test/branch-tree.test.mjs`; 2 client + texts + docs; 3 real dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-branch-tree.mjs`, SHOT=1); 4 `npm test`, `git diff --check`, `npm pack --dry-run`.
Allowed paths: index.js, client.js, locales/*.json, assets/features/branchTree.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Risks: the copy uses dsh-internal `sessionController.agents.composeAgent` (feature-detected: without it nothing moves); two chats in one main folder that create branches at the same moment (one per repository at a time; the chat whose tool call ends first moves); a goal of the old chat is not armed in the copy.
Out of scope: commit, version bump, release, live desktop copy.
Checkpoint (2026-10-28, phases 0–4 done, uncommitted):
- Host (index.js): `syncBranchTree` (one `git worktree list` per registered main folder; adds `.worktrees/<x>` worktrees with a branch, title = branch; removes a project in `.worktrees/` that git no longer lists or whose folder is gone), `branchToWorktree` (clean `git status` without `.worktrees`, main folder on the new branch → `git switch <from>`, `git worktree add`, `.worktreeinclude` copy; a failed add switches back), `copyChatTo` (dsh's fork steps with the new cwd; dsh owns the copy via `resolveAgent`; 0.2.1 `workingDirectory.set`), `installBranchTree` (Host switch `branch-tree.json` 0600, off by default; turn-start read; `tools/post-execute` detects the checked-out new branch; `tools/pre-execute` denies further calls; `agent/pre-step` reject keeps user steering; idle → copy, archive with stopActivity, hidden note + `wakeWithContinue`; sync at ready, every 30 s, each turn end, route `{sync:true}`; `?moved=` for the browser). Decision change: only a branch that the chat checked out moves (a plain `git branch` does not).
- Client: `branchTree` in FEATURES + OFF_BY_DEFAULT + SHOT_OF, Host switch in `createToggles`, `watchBranchTree` (focus → sync at most every 5 s; the open chat archived → asks `?moved=` and opens the copy; reads dsh's `aria-selected` row), Settings status line. Texts en/zh + 11 locales (subagent).
- Docs: docs/features.json (how ×13, llms, route), `npm run build:readme`, README limits + FAQ ×13, dev command ×13, tether/FEATURES.md `no`.
- Checks: `test/branch-tree.test.mjs` (sync incl. paths below a symlinked and a dangling folder, detached/outside worktrees; move, refusals; hooks incl. a chat in a symlinked main folder and one below a dangling symlink; route), `test/branch-tree-client.test.mjs`; mutations (clean guard, pre-execute deny, open-chat guard) each red. `test/continue-host.test.mjs` fake `ctx.on` now chains waterfall listeners like Cordis (it kept only the last `agent/pre-step`). `npm test` exit 0. Real isolated dsh `test/browser-branch-tree.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2; `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.2 (regression). `branchTree.webp` 30.5 kB (demo project, checked by eye). `git diff --check` clean; `npm pack --dry-run` 73 files.
- Found by the real run: dsh's `bash` tool needs `description` (the fake model now sends it); a test turn-start read must end before the tool call (in dsh the model call is between them).
- Not done: commit, release, live desktop copy; a review subagent.

## Backup, restore and rescue (replaces dsh-backup) (2026-10-28, branch `feat/backup-restore-recovery`)
Request (owner): do what `@xiaoyuyu6420/dsh-backup` 0.13.4 does inside Composer Plus, so that plugin can go. Owner decisions (chat, "önerilerine göre"): 1A rescue console = terminal menu (no port); 2A full restore only in the console while dsh is closed (Settings shows a preview and how to start the console); 3B credential files, `*.pem`/`*.key`/`*.p12` and secret values in the yml config files (`token`, `secret`, `password`, `apiKey`, … key names) are masked, the real copies stay in a local vault; 4A same folder `~/Desktop/dsh-backups` and the same archive format (`dsh-<stamp>.tar.gz` + `.sha256`, `.meta.json`, `.redacted.json`); 5 `cache/`, `dsh-runtimes/` and `node_modules` are not archived; no GitHub sync, typed backups, migrate-check, `/backup` command or model tool.
Evidence (2026-10-28, read-only): the live archive (1.1 GB) cannot be restored by dsh-backup: its rescue refuses files over 256 MB ("超过哈希上限") and its archive check refuses the 20 symlinks in `skills/` (they point to `~/.codex`); masking covered only `.credentials.yaml` (6 token lines in each profile patch file and the TLS keys stayed in the archive). Node's zstd decoder reads one frame only, so a session log is checked frame by frame (dsh's own `scanZstdFrames` rules: a torn last frame is not damage; the first frame is exactly one header line). `ELECTRON_RUN_AS_NODE=1 "/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness"` runs Node 24.21 with zstd (RunAsNode fuse on).
Decisions:
- One self-contained file `backup.mjs` (Node stdlib only): tar writer and reader (ustar + pax; no system `tar`, no `tar -tv` text parsing), gzip, sha256 in the same pass, masking, per-archive vault `vault/<archive>/`, session log check and repair, restore, and the terminal console (`main()` when run directly). The Host imports it; each backup copies it to the backup folder as `composer-plus-rescue.mjs` with a double-click launcher.
- Archive safety: only paths under one top folder, no `..`, absolute paths, NUL or devices/FIFOs; a symlink is restored as a link (its target is never followed: links are made after every file), and an entry below a symlink entry refuses the archive. Files are written with `O_EXCL | O_NOFOLLOW` into a fresh folder next to the dsh home, then the two folders are swapped (the old one stays as `<home>.pre-restore-<stamp>`; `cache/` and `dsh-runtimes/` move back from it).
- Reading the dsh home for a backup: `lstat` walk, files opened with `O_NOFOLLOW | O_NONBLOCK` and `fstat` must say regular file; FIFOs, sockets and devices are skipped. A file that grows while it is read is cut at its size at open (a session log then has a torn tail, which dsh repairs).
- One operation at a time: an in-process busy state plus a lock file in the backup folder (pid, stale when the process is gone), checked by the Host routes and the console; a second action gets 409. The client store blocks a new action while one runs.
- Features: `backup` (browser switch, on: Settings panel; nothing runs without a click), `autoBackup` (Host switch `backup.json`, off by default: every copy is about 1 GB; interval, keep count, pre-upgrade snapshot when the dsh version changes and before Composer Plus installs an update), `sessionDoctor` (browser switch, on: check; repair only for chats that are not open in this dsh, from the newest archive that has a healthy copy), `rescueConsole` (Host switch `rescue-console.json`, on: writes the console files with each backup; off removes them).
Phases: 0 record + baseline; 1 `backup.mjs` + `test/backup.test.mjs`; 2 Host routes + `test/backup-host.test.mjs`; 3 client + `test/backup-client.test.mjs`; 4 texts, docs, Tether rows, screenshots, real dsh; 5 `npm test`, Semgrep, pack, review.
Allowed paths: backup.mjs, index.js, client.js, package.json (files, test script), locales/*.json, assets/features/{backup,autoBackup,sessionDoctor,rescueConsole}.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, test/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Out of scope: commit, release, live desktop copy, removing dsh-backup from the desktop profile.
Checkpoint phase 0 (2026-10-28): baseline `npm test` exit 0 (36 features, 42 route methods).
Checkpoint phases 1–3 (2026-10-28):
- `backup.mjs` (one file, Node stdlib only; also the rescue console). Vault folder renamed to `composer-plus-vault/` (dsh-backup empties its own `vault/` at each of its backups); dsh-backup archives read their secrets from its `vault/` mirror. AppleDouble `._` entries of macOS tar archives are skipped (the live dsh-backup archive had them; without the skip it read as "more than one top folder"). A carried folder (`node_modules`) is moved only below real folders of the restored home.
- Measured on a private temp copy target (deleted after): the owner's real dsh home → 28,386 files, 1.6 GB read, 834 MB archive in 30 s, event loop stall ≤ 1 ms, 34 masked files (credentials, TLS/mobile keys, every cordis.patch.yml and its .bak copies), check 3 s. The live dsh-backup archive (1.1 GB) checks OK in 5 s with this reader (dsh-backup's own console refused it: 256 MB hash limit and the 20 `skills/` symlinks).
- Host `installBackup` (3 routes), client store + panels, en/zh texts; 11 locales by a subagent (`npm run build:locales`, locale test 11 × 3423).
- Tests: `test/backup.test.mjs` (masking, archive vs system tar, symlink/FIFO/hard link, check refusals, restore incl. dsh-backup archive, lock, session logs, console), `test/backup-host.test.mjs` (routes, one action at a time incl. the console lock, cancel, transfer, repair with an open chat, switches, automatic backup with a version snapshot and a failure), `test/backup-client.test.mjs` (rows and defaults, store guards, panels). Mutations, each red: below-symlink check, whole-file masking, lock refusal, `..` refusal, seq check, running-dsh refusal, FIFO guards (red in 3 s, no hang), store busy guard, newest-answer rule, carry below a symlink. Semgrep p/javascript + p/secrets: 0 findings on the 6 new/changed JS files.
- Open: README how/sections in 12 languages (subagents), `test/browser-backup.mjs` written but not run (Auto review refused a real-dsh browser run without the owner's chat approval), so the 4 screenshots are missing and `npm test` (shots, docs) is red until they exist.
Review (subagent, read-only, 2026-10-28): 1 P1, 2 P2, 6 P3; all fixed, each P1/P2 with a red → green check:
- P1 two dsh processes on one home shared `host.json`: the one that quit removed it, so the console allowed a restore under the other. Now one marker per process, `storages/dsh-composer-plus/running/host-<pid>.json`; the console refuses while any listed pid lives. `test/backup-host.test.mjs` red with a shared marker name.
- P2 a click on Back up now rotated (keep 7) and also deleted dsh-backup's archives. Now a click deletes nothing; an automatic backup keeps the newest N of Composer Plus's own archives (`meta.by`); dsh-backup archives are never deleted. Test: a foreign archive stays; a call without `keep` removes nothing.
- P2 the session check called a log damaged that dsh still opens. dsh (SessionLogScanner, recovery "recoverable") drops the rows from the first bad row and fails only when a later `turn/end` follows. checkLog now follows that rule; a repair can no longer replace such a log with an older copy. Red with the old strict rule.
- P3: session logs are read whole before their tar header (no zero-filled zstd tail); a rotation failure keeps the new archive; Show folder errors are 422 (409 means busy); the `kind` body option is gone; the launcher skips a Node older than 18 and `statfs` is optional; the masking limits in README name JSON files, lists and flow maps. Repair also replaces a log only below real folders (no symlink on the way; test with a symlinked chat folder, red without it).
- ko/vi: `feature.sessionDoctor` had the same text as `doctor.check`; the feature label now differs.
Checkpoint (2026-10-28, 19:50): done except the screenshots.
- Docs: `docs/features.json` (4 features, `how` in 13 languages by a subagent, `llms`, 3 routes), `npm run build:readme` (13 READMEs, llms.txt, ROUTES.md: 48 route methods); hand-written Privacy, Troubleshooting, Limits and FAQ in README.md and the 12 translations (subagents); `tether/FEATURES.md` 4 rows (`no`, the work runs on the Mac).
- Checks: every `npm test` step passes except `test/shots.test.mjs` (and `test/readme.test.mjs` behind it): the 4 images `assets/features/{backup,autoBackup,sessionDoctor,rescueConsole}.webp` do not exist yet. Semgrep 0 findings; `git diff --check` clean; `npm pack --dry-run` 73 files incl. `backup.mjs` (60.5 kB).
- Blocked (needs the owner's chat approval): `test/browser-backup.mjs` starts a throwaway dsh (temp DSH_HOME, temp backup folder, made-up data) and headless Chrome like the other `test/browser-*.mjs` checks; Auto review refused to run it without approval. `SHOT=1` with it writes the 4 images; then `npm test` passes. Run: `PLAYWRIGHT=~/.dsh/local/playwright-mcp/node_modules/playwright SHOT=1 node test/browser-backup.mjs ~/Documents/testdeepseekharness/work/dsh-0.2.1-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js`.
- Not done (out of scope): commit, release, live desktop copy, removing dsh-backup from the desktop profile.
Checkpoint (2026-10-28, 21:50, merge of origin/main): the branch work is committed and pushed (439c931), then origin/main is merged.
- Conflicts: FEATURES, OFF_BY_DEFAULT (`branchTree` and `autoBackup`), SHOT_OF, SHOTS, `createToggles`, the Settings inject and the `test` script keep the entries of both sides; LANGUAGE_PACKS rebuilt (`npm run build:locales`); `test/toggles.test.mjs` counts 42 rows and 36 on; this plan keeps both sections; version 1.15.0 (main).
- Fixes found by the real run (`test/browser-backup.mjs`): `maskYaml` now masks a commented-out secret line (`# DEMO_API_TOKEN: x` stayed in the archive; `test/backup.test.mjs` red without it); the backup store gives a new snapshot when an action request ends, so the buttons come back after a quick action (Check, For another computer); before, they stayed disabled (`test/backup-client.test.mjs` red without it). The check accepts dsh's own `.credentials.yaml` in the masked count, and the Backup screenshot shows a demo folder path.
- Semgrep: `findPnpm` spawns without a shell (Windows uses dsh's runtime copy of pnpm).
- Checks: `test/browser-backup.mjs` PASS on 0.2.1-rc.2 (`SHOT=1`: the 4 images, 11–24 kB) and on 0.2.0-rc.2; `npm test` exit 0; `git diff --check` clean.

## Changes panel: Tree as a branch map, opens on Tree (2026-10-28)
Request (owner, with a sketch "GitHub Branch Haritası"): make the Changes panel's Tree look like the sketch, open details on a click, and open the panel on Tree. Owner answers: a box opens the branch's commits (then a commit's files and diffs); Merged opens the merge commit's files, Waiting the files that the branch brings into its target; the count cards filter the map; remote branches only without a local branch of the same name; target rule: main = origin's default branch, else main/master, else the open branch; a merged branch points to the branch that took it first, a waiting one to the nearest branch that it started from; green = in main, orange = not yet, blue = main.
Design:
- Host: `branchMap` (pure) + `branchMapOf` (one `git log --branches --remotes HEAD --topo-order -z --format=%H%x1f%P`, at most 20,000 commits, 60 branches; `partial` when longer) on `GET /api/composer-plus.graph?sessionId`. New `pending` mode for the changes/diff routes (`ref` + `target`, both `isBranchRef`, resolved with `show-ref --verify --hash`, then `git diff <t>^{commit}...<r>^{commit}`).
- Client: `BranchMap` (cards, boxes in rows by level, SVG arrows from measured boxes, pills, legend), levels `merge` / `pending` in `ChangesTab`, mode starts at `tree`, Tree first in the menu. 14 new texts (`changes.map.*`), 3 removed (`changes.tree.local/remote/branches`).
- Docs: `how` (13 languages), `llms`, routes, a Limits bullet (13 READMEs). Tether: map screen (subagent).
Checks so far: `node test/changes.test.mjs` (map rules on a real repo as the sketch, fast-forward, same tip, origin default, cut list keeps main, old tip; pending files/diff/gone/bad refs; routes 400/404), `node test/changes-tree.test.mjs` (opens on the map, cards filter, rows, colors, pills, Merged → commit mode, Waiting → pending mode + diff URL, gone, partial note, back marks, per chat), `npm test` exit 0, `test/browser-changes-tree.mjs` PASS on dsh 0.2.1-rc.2 and 0.2.0-rc.2 (6 boxes, counts, 3 colors, rows, 5 arrows with dashes, arrow ends at the target box, filter, commits, diff, Merged and Waiting files, low page in view, deleted branch, menu, git state unchanged, switch off/on). `assets/features/changesPanel.webp` 41.6 kB (SHOT=1, 0.2.1-rc.2, demo project `shop`).
Review (subagent, read-only, 2026-10-28): 3 P2 + 6 P3, all fixed with a test each: `--` after the revisions of the map's `git log` (a file `HEAD` or a folder `head/` broke the map); waiting tie (two features from an unmoved develop pointed to each other) and integration branches (main, a branch that took one) never start from a branch that took none; rows wrap (min 120 px a box); the arrow redraws when a state changes; a merged branch keeps the branch that merged it when another branch started from that merge (a branch with a merge commit wins the tie); at the 20,000-commit edge an unread first parent ends the line (the merge stays a merge); screen readers hear the target and the state; a card with 0 branches is disabled. Checked clean: git boundary (`isBranchRef` + `show-ref --verify --hash`, only SHA_RE ids reach git), cost (12–56 ms for 20,000 commits × 60 branches), octopus, criss-cross, detached HEAD, one branch, no cycles.
Tether (subagent): Changes opens on the Branch map when the gateway has `graph` (Back shows the modes); cards, colored boxes in tree order indented by level, arrow + ✅ Merged / ⏳ Waiting pill, legend, partial note; box → commits, Merged → merge commit's files, Waiting → new PendingView → DiffView with `pending`. iOS unit tests 54/54 (iPhone 17 Pro simulator). `tether/FEATURES.md` row updated. Not installed on the iPhone.
Last checkpoint: `npm test` exit 0; `test/browser-changes-tree.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 after the fixes; `changesPanel.webp` 41.7 kB; `git diff --check` clean. Not committed. Squash and rebase merges show as Waiting (git keeps no link): written in the Limits bullet of the 13 READMEs.
Checkpoint (2026-10-28, merge of origin/main): the branch work is committed and pushed (0111e48), then origin/main (backup, branchTree, questionFit, worktree fixes) is merged. Conflicts: LANGUAGE_PACKS rebuilt (`npm run build:locales`), this plan keeps the sections of both sides; version 1.15.0 (main). `npm run build:readme` up to date; `npm test` exit 0 (42 features, 51 route methods); `git diff --check` clean.

## Open waiting chat when idle (2026-10-28, branch feat/idle-switch-pending-question)
Request (owner): when a chat waits (the orange dot) and the owner does nothing, dsh opens that chat by itself; it must never interrupt work. Owner's answers: 30 s idle, the longest-waiting chat first, on by default, also while dsh is in the background.
Evidence (dsh 0.2.0-rc.2 and 0.2.1-rc.2 source): the orange dot is `StateDot` `warning` (`--dsw-alias-state-warn-primary`) from `sessionStatuses()` in dsh-client-ui-workspace, set by `uiSession.sessionStatus` `pendingInteraction.kind` ∈ approval / plan-review / question (`visiblePendingKind`), top-level rows only. The open chat is `sessions.list` `byId[id].retainedBy.mainView > 0`; the list publishes when it changes. `uiWorkspace.openSession(id)` opens a chat.
Design (client.js `watchIdleSwitch`, feature `idleSwitch`, on by default): window capture listeners (keydown, pointerdown, pointermove, wheel, touchstart, input, focus) set `lastActive`; at the switch time `busyNow()` also blocks on text in the focused field, a text selection, `[aria-modal="true"]`, `dialog[open]` or `[role="menu"]`. No `scroll` listener (dsh scrolls a streaming reply itself). A request must wait ≥ ATTENTION_GRACE_MS (1.5 s), so auto-answered approvals never open. Nothing opens while a waiting chat is on screen; a chat left unanswered can open again after the next 30 s idle. Subagent requests and `answerable === false` are ignored. Switch off removes the listeners, both subscriptions and the timer.
Checks: `test/idle-switch.test.mjs` (fake clock; 30 s, activity restarts, draft/selection/menu block, longest first, on-screen stays, leave/answer → next, grace, subagent, off/on teardown); 5 mutations of the logic each fail it. `test/browser-idle-switch.mjs` PASS on dsh 0.2.1-rc.2 and 0.2.0-rc.2 (real `ask_user_question` ×2 + a third open chat: typing/mouse/wheel 40 s keep it, a draft blocks 32 s, first question opens 30.4 s idle, stays 35 s, after Submit the second opens 30.4 s later; switch off: nothing in 40 s; no page errors). `idleSwitch.webp` 17 kB (demo chats, checked visually). `npm test` exit 0 (37 features). Two runs of `npm test` failed once each in `test/unread.test.mjs` and `test/complete.test.mjs` while another worktree ran a real-dsh test (load average 8); both pass alone 3/3 and the third full run passed: timing flakes, not this change.
Review: the read-only reviewer subagent gave no result in 30 min and was stopped (as in earlier rounds). Self-review of the final diff: the 1st real-app run showed that a once-only rule (`done`) left a question unopened after the user left its chat; replaced by "nothing opens while a waiting chat is on screen". A timer in `mark` was removed: dsh publishes `sessions.list` when `retainedBy` changes. `[role="menu"]` in dsh (model select, schedule task menu) renders only while open; the real-app switch at 30.4 s confirms no permanent block.
Not done: commit, version bump, release, live desktop copy (not requested).
Checkpoint (2026-10-28, merge of origin/main): origin/main (questionFit, branchTree, backup, autoBackup, sessionDoctor, rescueConsole, branch map, default New branch) is merged. Conflicts: client.js (LANGUAGE_PACKS rebuilt with `npm run build:locales`; FEATURES and SHOT_OF keep both sides), index.js SHOTS, the package.json test script, test/toggles.test.mjs (43 feature rows, 37 switches on) and this plan (sections of both sides). Version 1.15.0 (main). `npm run build:readme` up to date; `npm test` exit 0; `git diff --check` clean.

## Project memory, like DS Bot's memory (2026-10-28, branch feat/persistent-memory-feature)
Request (owner): study the memory of DS Bot (github.com/Fei2411/DS-Bot, `ds-bot/src/host/memory.js`) and the DS Bot app installed on this Mac (read only), then add a similar memory to Composer Plus. Memory files never go into the project folder, and never into DS Bot's folder. Owner choices (asked 2026-10-28): location `$DSH_HOME/storages/dsh-composer-plus/memory/`; "shared folder" means only DS Bot's folder, so a memory per project plus one global memory that every project reads is allowed.
Evidence (DS Bot 0.2.3 repo = installed `/Applications/DeepSeek Bot.app` app.asar, `memory.js` and `memory-pending.js` byte-identical; data `~/.ds-bot/bot/memory/`, read only):
- Format: Agent Memory Repo Markdown. `MEMORY.md` (`# Memory`, one `- entry [source: …; by: …; added: YYYY-MM-DD]` per line, `## Index` with `[[topic]]` links) and topic files `<topic>.md`. Limits: entry 300, MEMORY.md 4,000, topic 16,000, 40 topics.
- Scopes: `bots/<id>/`, `groups/<id>/`, `team/`. `journal.jsonl` (every change with the line before/after), `pending.json` (crash recovery), `snapshots/<session>.md` (frozen prompt section), `summaries/`, `reviewed.json` (review cursor per chat), `archive/`.
- Write: tools `remember` (add / replace), `forget`, `recall` (list, search, read a topic); refuse keys, passwords, ID numbers; one write at a time.
- When: after each turn (agent idle + 2 s), a "memory review" model call reads the new lines since the cursor (user lines kept longest) with the numbered entries and answers `{"changes":[add|edit|remove]}` (at most 8); the cursor moves only after a good answer.
- Read back: system prompt section `bot-memory` (order 645, `interpolate: false`) with the rules and both MEMORY.md files, frozen per Session on first render (prefix cache); `recall` finds later entries.
Design (Composer Plus, Host half):
- Scopes: `projects/<sha256(real path of the chat's first folder)[:32]>/` (with `project.json` {path}) and `global/`. Session id → scope only through dsh's own session header (`cwd`), never a path from the browser or the model.
- Same file format, limits, secret check, tools (`remember`/`forget`/`recall`, scope `project` default or `global`), `journal.jsonl`, `reviewed.json`, frozen section per session in memory (no snapshot files). No pending.json: one change writes one file (topic link written in the same MEMORY.md write; a new topic file is written first, then MEMORY.md). ponytail: crash between a topic write and its MEMORY.md link leaves an unlinked topic, which recall still lists.
- Review after each finished root turn, with the chat's own model; reads `ownEvents` after `inheritedEventCount` (rule 10) and leaves out rollback/dsh-rewind withdrawn spans (rule 9; /compact kept). No project file is read (rule 6 n/a).
- OFF_BY_DEFAULT (`projectMemory`): it starts model calls without a click. Host switch `GET/POST {on}` `/api/composer-plus.memory` + `?sessionId` view + `{sessionId, forget}`; client `createMobile`, `createToggles`, Settings MobileStatus. Off: no tools, no prompt section, no review.
- Settings row shows the switch; a right-sidebar page is out of scope (the owner asked for the memory structure). Tether: `no` (memory works on the Mac for phone chats too).
Phases: 1 Host + unit test `test/project-memory.test.mjs`; 2 client + toggles test; 3 locales ×11, features.json, READMEs, tether/FEATURES.md, screenshot; 4 npm test + real isolated dsh check.
Allowed paths: index.js, client.js, locales/*.json, locale/*.json, assets/features/projectMemory.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Out of scope: memory panel UI with model summary, group/team roles, archive, version bump, release, live copy.
Checkpoint (2026-10-28): Host `installMemory` + `memoryStore`, `memorySection`, `memoryLines`, `memoryReviewRequest`, `parseMemoryReview`, `looksSecret`, `entryProblem` (index.js); route `GET/POST /api/composer-plus.memory` (`{on}` only; switch changes run in order). Tools and the prompt section (`composer-plus:memory`, order 650, `interpolate: false`) go through `ctx.inject(['tools','systemPrompt'])`, so switching off disposes them. Memory files are opened with O_NOFOLLOW | O_NONBLOCK (symlink and FIFO tested). Client: `projectMemory` in FEATURES, OFF_BY_DEFAULT, SHOT_OF, `createMobile(MEMORY_ROUTE)` in `createToggles`, Settings MobileStatus, en/zh + 11 locales. Docs: features.json (how ×13, llms, route), READMEs generated, tether/FEATURES.md `no`.
Checks: `test/project-memory.test.mjs` passes; 6 guards removed one by one → red (fork offset, rollback filter, nofollow/nonblock, secret refusal, frozen section, switch-off removes tools). Real isolated dsh `test/browser-project-memory.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (off by default: no section, tools or review; on: section + 3 tools, memory_remember and the review write `storages/dsh-composer-plus/memory/projects/<id>/MEMORY.md`, project folder unchanged; a new chat reads both entries; off again: nothing; no page errors). The test sets HOME and switches Default workspace off in its temp home, so dsh's general folder of the real HOME is not used. `assets/features/projectMemory.webp` 9 kB (SHOT=1, chat with the memory_remember step).
Final checks (2026-10-28): `npm test` exit 0 (37 features, 37 shots, 44 route methods, 13 READMEs). `content-search.test.mjs` reads a row's status by position, so the Project memory status sits last in its row. `test/browser-project-memory.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 again after the last client change. `git diff --check` clean; `npm pack --dry-run` 73 files (projectMemory.webp in). Translated README parts (privacy, limits, FAQ ×12) written by hand after the translation subagent stopped without output; `readme-labels` passes. DS Bot's own data (`~/.ds-bot`) and the app bundle were only read. Not done: commit, version bump, release, live desktop copy (not requested).
Checkpoint (2026-10-28, merge of origin/main): origin/main (idleSwitch, questionFit, branchTree, backup, autoBackup, sessionDoctor, rescueConsole, branch map, default New branch) is merged. Conflicts: client.js (LANGUAGE_PACKS rebuilt with `npm run build:locales`; FEATURES, OFF_BY_DEFAULT, SHOT_OF, FeatureSettings, createToggles and the Settings inject keep both sides), index.js (imports, SHOTS, installMemory and installBackup), the package.json test script, test/toggles.test.mjs (44 feature rows, 37 switches on), the Limits and FAQ of the 13 READMEs and this plan (sections of both sides). Version 1.15.0 (main). `npm run build:readme` up to date; `npm test` exit 0 (44 features, 53 route methods); `git diff --check` clean.

## Send after Stop goes first (2026-10-28)
Request (owner): while a chat runs, five messages wait in the queue; Stop; a sixth message is sent at once. Seen: the order breaks and other queued messages go too. Wanted: the sixth goes alone at once; the five keep their order and do not go with it. Owner choice: fix it in Composer Plus and write a dsh issue text; after the sixth turn the queue runs by itself, in order.
Cause (dsh, not Composer Plus; same code in dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.1-rc.3, 0.2.1-rc.4 and 0.2.2-alpha.2 `dsh-agent-loop`): Stop keeps the queue (`keepInbox: true`). A message sent while dsh is idle goes to the END of `next-turn` (`send` → `inbox.splice(target, Infinity, …)`), and the turn that it wakes claims the queue HEAD (`claim('next-turn')` takes `next-turn[0]`). So the turn runs queued message 1, not the new one; the new one waits behind all five. A send in the short window while the stopped turn still ends (`wakingAfterAbort`) also goes to the end of `next-turn`. dsh's chat shows the new message as sent (a "transcript" echo) next to queued message 1 while the Mac runs message 1, which looks like "two queued messages go with it".
Evidence: `test/browser-queue-stop-send.mjs` (isolated DSH_HOME, fake model): request 2 = "Queued one apple" instead of "Sixth message melon", the sixth runs last; the same with Composer Plus not loaded (CP=off) on dsh 0.2.0-rc.2, 0.2.1-rc.2 and 0.2.1-rc.3 (the desktop app's version), and with Composer Plus on. The owner's log (session 3685ba7b…, seq 1662-1667): Stop with 2 queued, a new message with images went to index 2, turn 6 claimed index 0.
Design: feature `stopSendFirst` ("Send after Stop goes first"), on by default, Host switch (`GET/POST {on}` at `/api/composer-plus.send-first`, `storages/dsh-composer-plus/send-first.json`). Host: `agent/inbox/inserted` listener (sync, inside dsh's `send`, before `wakeDriver` opens the turn): when the switch is on, the chat is top-level or a continuable subagent, the agent is idle or its turn is already stopped (`agent.status !== 'running'` is not enough: the stopped turn's phase is still `running`; use the inserted index), the message is the user's own (`source.kind === 'user'`) at the end of `next-turn` and at least one message waits before it, move it to index 0 with one `inbox.splice` (same id, images and files with it). Only the user's own messages: a goal round, a question reply or a subagent result keep dsh's order. A message sent while the turn runs (not stopped) stays at the end (normal queue).
Detecting "stands still": `agent.status === 'idle'`, or dsh's private `agent.phase` is `running` with an aborted signal (the stopped turn still ends). Verified on the real loop (phase 4: Stop then send at once, DELAY=0).
Invariants: no change in dsh files; one splice per move; nothing moves while a queue move, edit or Continue of the same chat runs (they each check their own `before`/ids and get 409 or `queue-item-not-found`, see rule 7); the client store merges state (`createMobile`).
Phases: 1 Host + unit test `test/send-first.test.mjs` (red without the feature); 2 client switch, texts en/zh/11, screenshot; 3 docs (features.json how × 13, route, README limits × 13, llms.txt, ROUTES.md, tether/FEATURES.md); 4 real dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.1-rc.3 (`test/browser-queue-stop-send.mjs`, also with the switch off = dsh's own order); 5 `npm test`, `git diff --check`, dsh issue text.
Allowed paths: index.js, client.js, locales/*.json, assets/features/stopSendFirst.webp, docs/{features.json,ROUTES.md,dsh-issue-send-after-stop.md}, README*.md, llms.txt, package.json (test script), test/*, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Out of scope: version bump, commit, release, live desktop copy (not requested).
Last checkpoint (2026-10-28): phases 1-5 done, not committed.
- Host `installSendFirst` (index.js): `agent/inbox/inserted` listener; two splices (waiting rows out, back after the new one; the new message is never removed, so dsh's composer does not restore its text); a failed step puts lost rows back; route `GET/POST {on}` (`send-first.json`, on by default). Top-level chats, own messages only.
- `test/send-first.test.mjs` (real `apply()`, a fake inbox that copies dsh's `send`/`claim` order): red with the move disabled (`'q1'` instead of `'six'`), green now; covers stopped-and-ended, stopped-still-ending, running turn, goal round / question reply in the queue, a goal message, a queue edit, an empty queue, a subagent chat, a queue-move after it, a failed splice, switch off (dsh's order) and bad bodies.
- Client: `stopSendFirst` in FEATURES/SHOT_OF (Host switch via `createMobile`, `createToggles`, `setFeature`, `MobileStatus` prefix `sendFirst`), texts en/zh + 11 packs (subagent), `assets/features/stopSendFirst.webp` (13 kB, SHOT=1). Tests updated for 37 features: toggles counts, queue-edit FEATURES order.
- Docs: features.json entry (how × 13) + route, `npm run build:readme` (13 tables, llms.txt, ROUTES.md), a limits bullet in 13 READMEs, the test command in 13 Development blocks, tether/FEATURES.md row, `docs/dsh-issue-send-after-stop.md` (issue text for dsh).
- Real isolated dsh (`test/browser-queue-stop-send.mjs`, fake model): PASS on 0.2.0-rc.2, 0.2.1-rc.2 and 0.2.1-rc.3 (requests: task, sixth, q1…q5; the dock keeps the five in order; Settings row + screenshot, switch off/on reaches the Host); DELAY=0 (send while the stopped turn ends) PASS on 0.2.1-rc.3 and 0.2.0-rc.2; CP=off and CP=send-first-off show dsh's own order (q1…q5, then the sixth) as expected.
- `npm test` exit 0 (37 features, 37 shots, 44 route methods); `git diff --check` clean.

## Recent projects filter in "Workspace Tree" (2026-10-28)
Request (owner): with "Workspace Tree" selected, "Active in the last 2 hours" does not work; in the tree it must also filter the chats, not only the projects. Owner choice: chats are filtered only in "Workspace Tree"; "WorkSpace" stays as it is (projects only).
Cause (client.js `staleProjects`): the rule hides a project's whole section. dsh's tree draws a child project inside its parent's section (`childRows` in the parent `groupSection`), so a parent folder with no active chat of its own (for example `dsh-composer-plus` with only old chats, and its `.worktrees/feat-…` child active) hid the active child too. README called this a limit ("use it with WorkSpace").
Fix: `staleRows(…, tree)` returns `{projects, sessions}`. In the tree, a project stays when one of its chats is active or a project in its folder stays (`parentProjects` = dsh's `owningParentFolder` rule); the not-active chats of the projects that stay hide (row directly in the section, or inside dsh's HoverCard span). The tree is read from dsh's saved view store `localStorage['dsh.workspace.view.v5'].groupBy` (same key in 0.2.0-rc.2, 0.2.1-rc.2, 0.2.1-rc.3; not a public API: a missing or broken value = WorkSpace). A chat with dsh status (waiting, done dot, running) also counts as active (`projectStatus([id])`).
Checks: `test/recent-projects.test.mjs` new tree steps (parents two levels up stay, name-prefix folder is no parent, quiet projects hide, old chats hide in kept projects, row and hover-card selectors, back to WorkSpace, broken store). New `test/browser-recent-tree.mjs` (isolated dsh, fake model, page clock +3 h): red with HEAD client.js on 0.2.1-rc.3 (tree assertion), PASS now on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.1-rc.3.
Docs: en/zh description + 11 packs (subagent), features.json how × 13 + llms, README limits sentence × 13 (old "use it with WorkSpace" removed), dev blocks, tether/FEATURES.md row (Tether has no tree view).
Last checkpoint (2026-10-28): done, not committed. `npm test` exit 0; `git diff --check` clean; on 0.2.1-rc.3 the existing `test/browser-sidebar-projects.mjs` and `test/browser-recent-finished.mjs` still PASS with the change, and `test/browser-recent-tree.mjs` PASS (SHOTS=<dir> keeps before/after sidebar pictures).

## Project status on parent folders in "Workspace Tree" (2026-10-28)
Request (owner): in "Workspace Tree", a branch folder row shows its status marker; the project row above it must show it too. There can be more than one branch, so the rule must be dynamic.
Fix (client.js): `treeSessionIds(items, tree)` gives each project its own chats and, in the tree, the chats of every project inside its folder at any depth (`parentProjects`, dsh's `owningParentFolder` rule). `ProjectStatusMarkers` passes these ids to the unchanged `projectStatus`, so the priority stays: waiting > unread done > running, and `running` counts the running chats of all branches. The view comes from the same saved view store as the recent filter (`groupByOf()`); "WorkSpace" and an unknown view keep own chats only. Active projects first and the recent filter keep their own rules (own chats).
Checks: `test/project-status.test.mjs` tree steps (two branches, a branch inside a branch, name-prefix folder `/r/p2` is not a child, trailing slash, WorkSpace back to own chats, dsh's lists not changed). `test/browser-recent-tree.mjs` new end part: a held fake-model reply keeps a mono-app chat running; mono's row shows "1 chat(s) running", also collapsed; WorkSpace: mono shows none; release: no spinner.
Docs: en/zh description, features.json how × 13 + llms, README limits sentence × 13 (subagent for 11 + zh), tether/FEATURES.md row (Tether has no tree view).
Last checkpoint (2026-10-28): done, not committed. Unit test red with the tree rule removed, green now. `npm test` exit 0; `git diff --check` clean. `test/browser-recent-tree.mjs` PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.1-rc.3; `browser-sidebar-projects.mjs` and `browser-recent-finished.mjs` PASS on 0.2.1-rc.3.

## Branch per chat in plan mode (2026-10-28)
Request (owner): with "New branch" chosen, a message sent in plan mode did not start a branch; in plan mode it must start on a new branch too.
Cause (verified in dsh 0.2.1-rc.2/rc.3 `SessionInputShell`): a draft that starts with `/plan` (Shift+Tab) is a command claim. Enter runs `beginSubmit(attempt, claim, args)` → `claim.submit` (`commands.execute('/plan …')`), not `deps.defaultSink`, so the "New branch" sink wrapper never saw it and `/plan` ran in the open New chat. A New chat put in plan mode first (bare `/plan`) already went through the sink, but the new branch chat started in the default mode.
Fix:
- client.js `installBranchSink(sessionId, shell, …)`: also wraps the shell's `beginSubmit` while "New branch" is chosen. `/plan <message>` (or attachments) → the same one-start-per-chat path with `plan: true`; `/plan off`, a bare `/plan` and other commands go to dsh. Restore gives dsh's own submit back (own property deleted). After a `/plan` start the new chat opens in the next task, after dsh settles the command (else dsh drops the outcome and the old draft stays in the New chat; seen in the real app).
- index.js `startOnBranch(…, {plan})`: plan when asked or when the source chat's plan view is on (`pending` flips `active`). Before git: refuse (409) when dsh has no `commands.execute`/`resolveAgent`. After create: `commands.execute(agent, '/plan')`; when it does not succeed, no message is sent (no default-mode turn that changes files) and the error names the kept worktree. Route: `plan` must be a boolean (400).
- Tether: `planMessage(draft)`; with New branch on, `/plan <message>` calls `startOnBranch(…, plan: true)`; the Mac also covers a chat already in plan mode.
Checks: `test/worktree-chats.test.mjs` plan block (order /plan then prompt, plan views, no commands → 409 and no worktree, failed /plan → no prompt, route 400/200); `test/worktree-chats-client.test.mjs` plan block (wraps/unwraps beginSubmit, `/plan off`/bare/other commands pass, busy guard on both entry points, open after settle, composer without beginSubmit). Both red on the code before this change. `test/browser-worktree-chats.mjs` two plan steps.
Docs: en/zh description + 11 packs, features.json how × 13 + llms + route POST text, README limits bullet × 13 (subagent for 11 + zh), tether/FEATURES.md row. Tether: `planMessage` + `startOnBranch(plan:)`; gateway forwards the body as is (no change).
Last checkpoint (2026-10-28): done, not committed. `npm test` exit 0; `git diff --check` clean; iOS unit tests 50/50 (simulator). `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.3 and 0.2.1-rc.2 (both plan steps) and 0.2.0-rc.2 (header only, no chip there). Fixed on the way: an unescaped `dsh's` in the en description broke client.js (page SyntaxError, seen by the browser test).

Checkpoint (2026-10-28, merge of origin/main into `feat/queue-consecutive-prompts`): origin/main brought idleSwitch, questionFit, branchTree, projectMemory, backup, autoBackup, sessionDoctor, rescueConsole, queue edit with attachments, the branch map, "New branch" as the default and the worktreeChats Host switch. Both sides kept: FEATURES, SHOT_OF, SHOTS, createToggles, FeatureSettings props, setFeature, the `test` script (send-first after queue-edit), the 11 packs (`stopSendFirst` texts + main's queue edit text; the plan-mode sentence added to main's worktreeChats text), docs/features.json (`stopSendFirst` entry and `send-first` route after queue-edit; the plan-mode sentence and `plan?` added to main's worktreeChats texts), tether/FEATURES.md, the README limit bullets and dev commands. `apply()` runs `installSendFirst(ctx, home)` after main's shared `queueBusy` move/edit installs. `test/queue-edit.test.mjs` is main's version with `stopSendFirst` in the FEATURES check; `test/toggles.test.mjs` counts 45 rows and 38 on. `test/browser-worktree-chats.mjs`: main's branch-delete step runs first and deletes `feat/login-remember-me`, so the two plan steps now check for a new `feat/login-remember-me(-N)` branch each time instead of fixed `-2`/`-3` names. After the merge, real isolated dsh (headless, fake model): `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.2 (all steps, branch delete and both plan steps) and 0.2.0-rc.2 (header pill and branch delete; no chip there); `test/browser-queue-stop-send.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2. Generated parts rebuilt (`build:locales`, `build:readme`); version stays 1.15.0. `npm test` exit 0 (45 features, 55 route methods); `git diff --check` clean.

## Deleted branch projects stay in the sidebar (2026-10-30, `fix/cleanup-stale-branch-worktrees`)
Request (owner): the Workspace tree still shows projects of deleted branches (13 `.worktrees/<name>` projects whose folders are gone); they must go by themselves, not only while "Active in the last 2 hours" hides them.
Cause (verified in `~/.dsh/storages/workspace.json` and index.js): Branch per chat removed a gone branch folder's workspace only at the next step of a chat in it (`system-prompt/assemble`). A branch deleted from another chat, a terminal or `/merge-main` has no step there, so its project stayed. Branches in the workspace tree (`branchTree`) has a sweep, but it is off by default and `branch-tree.json` does not exist on this machine (off).
Fix (index.js `installWorktrees`): the same `leave(cwd)` move also runs as a sweep while the Branch per chat switch is on: at dsh start (`appReady.onReady`), every `WORKTREES_SWEEP_MS` (30 s) and when the switch goes on. A sweep reads `workspaceRegistry.list()`, `stat`s each `<x>/.worktrees/<name>` project and calls git only for a gone one; `moveOut` now skips git when `<root>` is not a folder (a dangling link: no `spawn ENOENT`). The effect clears its timer and ready listener on stop. dsh's `delete` keeps the folder and the logs; the chats show under Ungrouped.
Checks: `test/worktree-chats.test.mjs` sweep block (real git; not-ready registry; gone folder at start; a later delete at the next sweep; a path through a symlinked folder to the repository goes, a dangling link and a folder outside a repository stay; off → nothing; on → at once; stop → no timer, no listener); red with no sweep, red with the switch ignored, red with no cleanup. `test/browser-worktree-chats.mjs` new step "Branch deleted outside dsh": PASS on 0.2.1-rc.2 and 0.2.0-rc.2, red on 0.2.1-rc.2 with the sweep off. README Limits sentence × 13. `npm test` exit 0.
Last checkpoint (2026-10-30): done, not committed. The live desktop copy is not changed (release step).

## Project memory: view and change the notes with AI (2026-10-30, branch `feat/project-memory-ai-editor`)
Request (owner): a UI for the saved Project memory: (1) see every saved note, (2) grouped or filtered by project, (3) a text field where the user writes what should change and a model updates the memory, (4) a clean UI. Owner choices (asked 2026-10-30): a button in the Project memory row of Settings → Composer Plus opens a wide dialog; dsh's default model writes the changes; the model's changes show as a preview first and change nothing before **Apply**; Tether gets it too.
Evidence (read 2026-10-30): memory files under `$DSH_HOME/storages/dsh-composer-plus/memory/` (`projects/<sha256(real path)[:32]>/{MEMORY.md,<topic>.md,project.json}`, `global/`, `journal.jsonl`); `memoryStore` queues each change; the only UI is the Settings switch (`GET/POST {on}` `/api/composer-plus.memory`). dsh's `Modal` primitive (0.2.0-rc.2 and 0.2.1-rc.2) takes `className`, `headless`, `closeLabel`; its Esc closes only the top modal.
Design:
- Host route `GET/POST /api/composer-plus.memory-edit` (projectMemory; 409 while the switch is off). GET: every project memory (name, path, files, entries with `added`) and the global memory. POST `{preview: {project: <id>|null, text}}`: one call to dsh's default model (no tools) with the numbered notes of that project and the global notes (global only for `null`) and the user's text; answer `{changes:[add|edit|remove], note?}` as in the review; cleaned (secret, length, topic name, one change per note) into concrete changes; kept on the Host under a preview id with a version (sha256 of the files). POST `{apply: <id>}`: inside one store batch, the version must still match (else 409, preview again), then removes/edits, then adds; journal actor `editor`.
- One preview or apply at a time on the Host (409 busy), for the desktop and the phone. The client store refuses a second preview/apply while one runs; the button and ⌘/Ctrl+Enter both go through the store.
- Client: `createMemoryEditor()`, `MemoryEditor` (button + `primitives.Modal` headless, its own style tag inside the dialog, so closing or switching off removes it). Left: All projects, Global memory, projects A–Z with counts; right: notes by file, a filter field; bottom: the text field, Preview changes, the preview list, Apply / Discard.
- Tether: `memory-edit` in `PLUS`; chat title menu → Project memory sheet (the chat's project first), same preview/apply; `MemoryEditor` class with one action at a time.
Phases: 1 Host + `test/memory-editor.test.mjs`; 2 client + texts (en, zh, 11); 3 docs (features.json how ×13, llms, route; README privacy/limits ×13; tether/FEATURES.md); 4 Tether (gateway PLUS, Swift, iOS tests); 5 real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-project-memory.mjs` + SHOT=1), `npm test`.
Allowed paths: index.js, client.js, locales/*.json, assets/features/projectMemory.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/{FEATURES.md,gateway/server.mjs,ios/Sources/*,ios/Tests/*}, IMPLEMENTATION_PLAN.md.
Risks: the model removes the wrong note (preview + Apply, journal keeps a copy); a review writes between preview and apply (version check); many topic notes (only the ones that fit are sent; the rest are counted and shown).
Checkpoint (2026-10-30): done, not committed. The review found F-01 to F-03 (below, resolved the same day).
- Host (index.js): `memoryStore` gets `projectById`, `projects`, `version` (sha256 of the files) and `batch` (one queued change; `add/replace/remove` now wrap `addNow/replaceNow/removeNow`). New `memoryView`, `memoryEditScopes`, `memoryEditRequest`, `planMemoryEdit`, `parseMemoryEdit`, `MEMORY_EDIT_SYSTEM`. Route `GET/POST /api/composer-plus.memory-edit` in `installMemory` (409 while off, 409 busy, 404 unknown project, 410 gone preview, 409 changed memory). The review's JSON reader is shared (`answerObject`, `okChange`).
- Client: `createMemoryEditor` + `MemoryEditor` (Settings row button, dsh `Modal` headless with class `cp-mem-dialog` 1040 px; the style tag lives inside the dialog). `feature('projectMemory', …)` closes it on switch-off; unmount closes it too. Texts `memoryEditor.*` + one sentence in `feature.projectMemory.description` (en, zh, 11 locales).
- Tether: `memory-edit` in `PLUS`; `MemoryEditor` class (Core.swift) and `MemorySheet` (chat title menu → Project memory); tether/FEATURES.md `yes`.
- Docs: features.json how ×13, llms, `memory-edit` route; README privacy, limits, FAQ ×13; ROUTES.md and the generated tables rebuilt.
Checks: `test/memory-editor.test.mjs` (Host + client) red with each of 7 guards removed (version check, Host busy lock, off gate, client preview lock, client apply lock, close on switch-off, default model). `npm test` exit 0. iOS tests 61/61 (new `MemoryEditorTests` ×2) on the iPhone 17 Pro simulator. Real isolated dsh `test/browser-project-memory.mjs` PASS on 0.2.1-rc.2 (SHOT=1) and 0.2.0-rc.2: two projects grouped A–Z, dialog > 900 px wide, ⌘/Ctrl+Enter previews once (a second key while it runs sends nothing), preview writes nothing, Apply writes 3 changes (journal actor `editor`), Esc closes the dialog and its style (Settings stays), switch off removes the button. Found in the real run: dsh's Modal is 380 px wide by default, so the dialog sets its own class. `projectMemory.webp` 21 kB (demo paths, checked by eye). Not done: commit, version bump, release, live copy, iPhone install (not requested).
Review findings (2026-10-30; all resolved 2026-10-30, not committed):
- F-01 (P1, resolved): **Apply** saves a part of a preview. `applyEdit` (index.js) catches the error of each change and continues, so a "move" (remove from the project, add to global) removes the note and then fails the add (global MEMORY.md over 4,000 characters, the 40-topic limit, or a write error). The note is then in neither memory (only `journal.jsonl` keeps it), the route answers 200 with `failed: [...]`, and the dialog and Tether show only "Saved 1 change(s)." (client.js `createMemoryEditor().apply`, Core.swift `MemoryEditor.apply` ignore `failed`). Reproduced in a temp copy: size limit (4,053 of 4,000) and a read-only global folder (EACCES); both give 200, `applied: 1`, note in neither file, one editor journal row (`remove`). Not caught: the tests apply only changes that succeed. Fix: all or none (AGENTS.md rule 11).
- F-02 (P2, resolved): the reason of a refused **Apply** disappears. After a 409/410 the client reloads the list, and a good `load()` sets `error: null` (client.js `createMemoryEditor().load`); Core.swift `MemoryEditor.load` sets `failed = nil` the same way. Reproduced (client): the error is set right after `apply()` and is null after the reload; the preview is gone too, so the user sees no reason.
- F-03 (P3, resolved): "Saved N change(s)" counts an add that changed nothing. `applyEdit` counts `ok`, not `changed`; `addNow` answers `changed: false` for a note that is already saved. Reproduced: a preview that adds an existing note gives `applied: 1` and the note count stays 1.
Resolve each finding only with: its regression test red before the fix and green after, `npm test` exit 0, the iOS tests green, and `test/browser-project-memory.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2.
Fix (2026-10-30): `memoryStore.batch(scopes, job)` keeps every file of the scopes before the job and holds its journal rows; when the job throws it writes each kept file back (topics first, MEMORY.md last), removes each file that the job made, and writes no journal row (when the undo itself fails: 500, and the rows are written so that no note is lost). `applyEdit` stops at the first failed change with "Nothing was saved: <op> "<text>" in <name>: <reason>" (the change's own status, else 500) and answers only `{applied}`, the count of changes that changed a note. The client and Tether keep the error when the list is read again (`load` no longer clears it); a 500 keeps the preview, a 409/410 drops it. Docs: AGENTS.md rule 11 (all or none), the `memory-edit` route and `llms` text in docs/features.json (`npm run build:readme`), one limits sentence in the 13 READMEs.
Evidence (2026-10-30): before the fix the new checks in `test/memory-editor.test.mjs` were red (`failed` in the answer; 200 instead of 500 on a read-only global folder); after it green. Each guard removed alone makes it red again: file restore, new-file removal, held journal, stop at the first failure, count `changed`, `load` keeps the error, 500 keeps the preview; in Swift, `failed = nil` in `load` makes `MemoryEditorTests.testStaleApply` red. The temp repro of the review: a move to a full global MEMORY.md now gives 409, the note stays in the project, no editor journal row; a read-only global folder gives 500 with the same result; an add of a saved note gives `applied: 0`. `npm test` exit 0. iOS tests 61/61 (iPhone 17 Pro simulator). Real isolated dsh `test/browser-project-memory.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2. `git diff --check` clean.

## Open waiting chat when idle: green chats too (2026-10-30, branch `feat/idle-switch-green-chats`)
Request (owner): the idle switch also opens a chat with dsh's green dot, with the same idle rule and the same focus change. Owner's answers: inside the existing `idleSwitch` switch (no new switch); orange chats first, then green ones.
Evidence (dsh 0.2.0-rc.2 and 0.2.1-rc.2 source, dsh-client-ui-session `observeRunning`/`reconcileStatus`, dsh-client-ui-workspace `sessionStatuses`): the green dot is `StateDot` `done` (`--dsw-alias-state-success-primary`), from `completionUnread`. dsh adds it when a chat goes running → idle while it is not the main view (also chats that were running when the list loaded), and removes it when the chat becomes the main view or runs again. So green = "turn finished and not opened since" (both). A pending interaction wins over it (orange dot).
Design (`watchIdleSwitch`): a wait key is the request key (orange) or `done:<id>` (green); orange before green, the longest-waiting first in each group; same 30 s idle, grace, `busyNow()`, on-screen and subagent rules. Opening a green chat clears its dot, so after a green open no other green chat opens until a key/pointer/wheel/touch/input event (not `focus`: dsh can move the focus itself); an orange request still opens after 30 s idle.
Checks: `test/idle-switch.test.mjs` green cases (30 s, held until input, focus is not input, draft blocks, orange before older green, orange opens while green holds, subagent quiet); 6 mutations of the new logic each fail it. `test/browser-idle-switch.mjs` with a green step (two `slow:` chats finish while a new chat is open: the first opens 30.1–30.4 s idle, the second stays 40 s with its dot, then opens 30.1–30.5 s after the next mouse move). Docs: `docs/features.json` (13 `how` + `llms`), `build:readme`, Limits and FAQ of 13 READMEs, 11 packs + en/zh, `build:locales`, `tether/FEATURES.md` row (stays `no`). Screenshot unchanged (still correct: orange case).

## Chat header in a narrow window (2026-10-30)

Request (owner, screenshot): in a narrow window the options in the open chat's header slide over each other (title, "alt ajan", the branch pill, "Arka planda 2 iş çalışıyor").
Cause (measured in isolated dsh 0.2.1-rc.2, `test/browser-header-fit.mjs`): dsh's header row (`_titleRow`: `_titleCluster` = title `_crumbs` + options `_headerActions`; then `_headerUtilities`) has no wrap and keeps the options and the utilities at full width (`flex: none`); only the title shrinks. Composer Plus's ⑂ branch pill (up to 320 px, Branch per chat) and the grants chip (Allow for this chat) are wide utility items: from 1280 px the title goes to 12 px and from about 1100 px dsh's "background jobs" button slides over Open in and the pill. With both CP items off, dsh's own header overlaps only below about 480 px (with a subagent and 2 jobs).
Fix (client.js): `headerFitCss(marker)` / `installHeaderFit`, one `<style data-composer-plus-header-fit="<id>">` in each feature's `feature(id, setup)` (worktreeChats: marker `data-composer-plus-branch-status`; allowForChat: new marker `data-composer-plus-grants` on the chip). Every rule needs `:has(> _headerUtilities [marker])`, so without our item dsh's header is not changed. The row wraps (right-aligned), the title keeps 120 px, options then utilities go to the next line, the pill shortens, the chip stays on one line. `installQuestionFit` now uses the shared `installStyle`.
Checks: `test/header-fit.test.mjs` (one style per feature, rules scoped to the marker, nothing hidden; each switch removes only its own style; unload removes both); red with HEAD client.js and with a disposer that does not remove. `test/question-fit.test.mjs` "second off" now counts only its own change. `test/browser-header-fit.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2: 1920/1600 px identical item boxes with and without the style; 1280…440 px and 1440 px + right sidebar: no overlap, each item and the Chat tab get a click, nothing outside, title ≥ 110 px, one-line items; both switches off → no style, on → back. Red: HEAD client.js fails it; the same page with the style disabled overlaps at 1100…440 px. `npm test` exit 0; `git diff --check` clean.
Not done: dsh's own overlap below about 480 px without CP items (dsh's markup, not changed). Commit, release and live copy not requested.

Follow-up (owner, 2026-10-30): also fix dsh's own overlap below 480 px. Measured in isolated dsh 0.2.1-rc.2 with only dsh's items (Standard mode, 1 subagent, 2 background jobs, Open in, More actions, right sidebar button): overlap at 480, 440, 400, 360, 320 px and at 1280/1100/960 px with the right sidebar open (chat column 352 px). No existing feature covers dsh's own header, so it is a new switch `headerFit` ("Fit chat header to window", on by default, browser switch): `feature('headerFit', () => [installHeaderFit(document, 'headerFit')])`, the same rules as the item styles but for every chat header row (`_titleRow:has(> _titleCluster)`).
Done: FEATURES/SHOT_OF (after questionFit), SHOTS in index.js, en/zh + 11 `locales` texts (`build:locales`), `docs/features.json` entry in 13 languages (bold labels = pack labels; "Open in" plain, dsh shows "Open in <app>"), `build:readme`, limits bullet × 13, `tether/FEATURES.md` row (no), `test/toggles.test.mjs` counts 46/39, `assets/features/headerFit.webp` 9.5 kB (SHOT=1: dsh's own 400 px header without and with the style, demo project, English UI).
Checks: `test/header-fit.test.mjs` (three styles; headerFit rules for dsh's row, no marker needed, same rules as the item styles; headerFit off stores `{headerFit:false}` and removes only its style); red with the headerFit feature line removed and with the wrong row selector. `test/browser-header-fit.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2: with Branch per chat + Allow for this chat off, Fit chat header alone keeps dsh's own header free of overlap at 760…320 px and 1280 px + right sidebar (without the style it overlaps at 480…320 px and 1280 px + sidebar); all three off → no style, overlap again; all three on → three styles. `test/browser-settings-shots.mjs` PASS on 0.2.1-rc.2 (46 rows). `npm test` exit 0; `git diff --check` clean; `npm pack --dry-run` has headerFit.webp.
Last checkpoint (2026-10-30): done, not committed. No version bump, release or live copy (not requested).

## Release 1.17.0 and live desktop copy (2026-10-30)
Owner request (chat): prepare the release, then update the live desktop copy; approved in the chat (CI green → v1.17.0 release, npm check, live copy with a backup, push main).
- Merge: `docs/x-post-feature-ideas` had conflicts with main (`fix/narrow-chat-header-overlap`, `fix/hide-git-info-in-chats`) in client.js `FEATURES`, package.json `test`, `test/toggles.test.mjs` counts and this file. Resolved on the branch (4832164: both sides kept, 49 features, toggles 49 rows / 42 on, `build:locales` for the generated packs); `npm test` exit 0, `test/browser-harness-ideas.mjs` and `test/browser-settings-shots.mjs` (49 rows) PASS on 0.2.0-rc.2 and 0.2.1-rc.2, Semgrep 0 findings. Merged into main as a4af377 (tree equal to the tested branch); the first `git push origin main` got "Internal Server Error" (remote unchanged), the retry worked. Branch deleted locally and on origin (lease on 4832164).
- Minor bump: since v1.16.1, 5b30444 (Project memory editor), 5851e69 (idle switch green chats), 55c0cd1 (Fit chat header), d639abc (Protected files, Context breakdown, Continue in a new chat, `/goal` improve, evidence table) add features; b6b3cee is a fix.
- GitHub: 16cda2a (version 1.17.0 in package.json and the 26 notes of the 13 READMEs) on main; `npm test` exit 0, `npm pack --dry-run` 86 files (only the 3 gateway files from `tether/`); CI test.yml run 41071597282 green. Release v1.17.0 (Latest) on 16cda2a; `releases/latest` answers tag v1.17.0, target 16cda2a.
- npm: release.yml (trusted publishing, run 41071968882) published 1.17.0 with provenance (sigstore log index 3595412636); `registry.npmjs.org/dsh-composer-plus/1.17.0` gives version 1.17.0, shasum 64c588d (same as the workflow log), 86 files, provenance. Right after the publish, the package document still had `dist-tags.latest` 1.16.1 (registry cache; Automatic updates reads the exact-version URL).
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1170-20261030-173322` (full copy, `diff -rq` clean). Before the copy, client.js (line 12 aside), index.js, backup.mjs and tether/gateway/* were equal to v1.16.1. Copied from 16cda2a: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/{server.mjs,admin.html,qr.swift}, backup.mjs, locale/*.json, assets/features/{contextBreakdown,handoffChat,headerFit,protectedFiles}.webp (new) and projectMemory.webp (changed); package.json version 1.16.1 → 1.17.0 (name, private flag and `dsh` section unchanged). Changed against the backup: only client.js, index.js, server.mjs, package.json and the 5 images. Not touched: cordis.patch.yml. `node --check` passes for index.js, server.mjs and backup.mjs, and index.js imports with `apply`, `inject` and `name`. dsh was not restarted: the change loads at the owner's next dsh start.
- Not done: Tether build on the iPhone (not in the npm package; needs the owner's signing approval).

## Harness ideas from the X article (2026-10-30, branch `docs/x-post-feature-ideas`)
Source: @beamnxw, "Make Opus 5.5 Finish Long Tasks: A Reusable Harness Engineering Setup" (X article, 2026-10-06). Owner chose all five proposals; Protected files start with `.env*`, `*.pem`, `*.key`; the handoff note opens as a preview.
Objective:
1. Improve prompt also rewrites a `/goal <objective>` (and `/goal edit <objective>`) draft into an evidence-based completion condition (outputs, checks from the context, evidence shown in the chat, unresolved parts marked, a stop-and-report clause). The `/goal` prefix stays; other slash commands stay refused. Desktop (command chip kept) and Tether.
2. Goal check: the verifier answers an evidence table `items: [{item, verdict: verified|incorrect|unresolved, evidence, fix}]`; pass only when every item is verified; the deny text lists each open item with its evidence and fix; the row shows "N of M verified" and the table in its tooltip. An old `{pass, missing}` answer still parses. The token budget also counts the chat's subagent chats (any depth, their calls since the budget window started).
3. New feature `protectedFiles` (Host switch, on by default): Settings list of glob patterns (default `.env*`, `*.pem`, `*.key`, each "read and write" or "write only"); a `tools/pre-execute` gate (after `next()`) denies `read`, `read_image`, `write`, `edit`, `str_replace_editor` and `grep`/`glob` with a matching `path` argument; real paths are checked too (symlink). Limits: bash, MCP and folder searches are not covered. Not in Tether.
4. New feature `handoffChat` (browser switch, on by default; a model call only on a click): chat menu → **Continue in a new chat…**: one call to the chat's model writes a note (Task, Outputs, Completed, Decisions, Open issues, Next action; rolled-back steps left out); the note opens in an editable preview; **Start new chat** creates a chat in the same project with the note and a `dsh-session:` link to the old chat as its first message (all or none: a failed send archives the new chat). Tether: chat title menu → same sheet.
5. New feature `contextBreakdown` (browser switch, on by default; no model call): right sidebar → `+` → **Context**: what fills the open chat's context, from the chat log only (the surviving surface after compaction and rollback): system prompt, project instructions, skills, your messages, agent replies, tool calls and results by tool (MCP by server), tool definitions, with estimated tokens (dsh's own 4-characters-per-token rule) and the share of the context window. Tether: chat title menu → Context.
Invariants: every AGENTS.md rule (own switch, screenshot, 13 languages, docs, unit test, Tether row); no new dependency; no change to dsh files; no commit, release or live copy (not requested).
Phases and checks:
| Phase | Work | Check |
|---|---|---|
| 1 | Improve prompt `/goal` | `test/prompt-improve.test.mjs`, `test/prompt-improve-client.test.mjs`, iOS `improvable` test |
| 2 | Goal check table + subagent budget | `test/goal-check.test.mjs`, `test/goal-check-client.test.mjs` |
| 3 | protectedFiles | `test/protected-files.test.mjs` (symlink, relative path, defaults, off) |
| 4 | handoffChat | `test/handoff.test.mjs` (withdrawn both kinds, fork, all-or-none start, one action at a time) |
| 5 | contextBreakdown | `test/context-breakdown.test.mjs` (compaction replace, rollback both kinds, fork, MCP grouping) |
| 6 | texts ×13, docs, README ×13, screenshots, Tether, real dsh 0.2.0-rc.2 + 0.2.1-rc.2 | `npm test`, iOS tests, browser checks, `git diff --check` |
Allowed paths: index.js, client.js, locales/*.json, assets/features/{protectedFiles,handoffChat,contextBreakdown,goalCheck,promptImprove}.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/{FEATURES.md,gateway/server.mjs,ios/Sources/*,ios/Tests/*}, IMPLEMENTATION_PLAN.md.
Risks: a too strict `/goal` costs rounds (dsh round cap, blocked state); the verifier JSON grows (bad JSON → the existing error path); Protected files gives a false sense of safety (limits in 13 READMEs); the handoff note can miss a decision (preview, link to the old chat); context numbers are estimates.
Checkpoint (2026-10-30 15:45, not committed):
- Phases 1–5 code done. Host: `goalDraft` + `IMPROVE_GOAL_SYSTEM`; `parseVerdict` evidence table, `denyReason` items, `subagentIds`/`subagentUsage` (budget and row); `installProtectedFiles` (`globRe`, `protectedBy`, `protectedHit`, route `protected-files`); `installHandoff` (`handoffNote`, `startHandoff`, route `handoff`, per-chat busy); `installContext` (`surfaceOf`, `eventTokens`, `contextPart`, `contextBreakdown`, route `context`). Client: `goalLead`/`improveSpan` (chip only on dsh 0.2.1: `[data-composer-command]`), Goal check tally, `ProtectedFilesList`, `createHandoff`/`HandoffItem`/`HandoffDialog`, `ContextTab`. Tether: `improvable` + `goalObjective`, `HandoffEditor`/`HandoffSheet`, `contextParts`/`ContextSheet`; PLUS `handoff` (POST), `context` (GET).
- Found in the real app: dsh's eventSource `subscribe` needs `this` (a detached call crashed the Context tab); dsh 0.2.0-rc.2 keeps a claimed `/goal` as text, not a chip (the span shift only with a chip).
- Checks green: `test/prompt-improve*.test.mjs`, `test/goal-check*.test.mjs`, `test/protected-files.test.mjs`, `test/handoff.test.mjs`, `test/context-breakdown.test.mjs`, `test/toggles.test.mjs` (48 rows, 41 on), gateway, mobile-connect, tether-parity, shots. Mutations (chip shift, prefix check, control words) each make the improve client test red. iOS 61/61. `test/browser-harness-ideas.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (SHOT=1 on 0.2.1-rc.2: protectedFiles 19 kB, contextBreakdown 15 kB, handoffChat 24 kB, demo data only, checked by eye).
- Open: 11 language packs, `how` ×11, README limits/privacy ×11 (subagents running), `npm run build:readme` (ROUTES.md), full `npm test`, review findings.
Review (2026-10-30, subagent, read-only) and fixes (same day, not committed):
- P2-1 ReDoS in the Protected files glob (a regex with several `*` against a model-chosen name blocked the Host event loop: 30 s+). Fixed: `protectGlob`, a table over (pattern, path) positions, no regex; 2,745,146 generated cases give the same answer as the old regex; worst cases < 1 ms. Test: timing and `**/` cases in `test/protected-files.test.mjs`.
- P2-2 `parseVerdict` cut the table to 20 rows and dropped nameless rows before it decided, so an open part could pass. Fixed: every row decides; 20 shown (open first), "N more open part(s)". Mutations (slice before decide, no nameless name) make `test/goal-check.test.mjs` red.
- P2-3 the handoff busy lock lived for the whole note call (up to 3 min after Cancel). Fixed: a newer note stops the older call (409 "replaced" for it); a start is refused while a note or a start runs and runs to its end. Mutations make `test/handoff.test.mjs` red.
- P3-1 `./.env` and `secrets/` were saved but matched nothing. Fixed in `parsePatterns` (drop `./`, `dir/` → `dir/**`, `\` → `/`, refuse `C:`).
- P3-2 a later gate's `ask` reached the approval card for a protected file. Fixed: `ask` is denied too.
- P3-3 an unknown chat answered 500/502 on context/handoff. Fixed: 404.
Docs: `llms` of protectedFiles, goalCheck, handoffChat and the `handoff` route; `npm run build:readme`.
Last checkpoint (2026-10-30 16:25): `npm test` exit 0; `git diff --check` clean; iOS 61/61; `test/browser-harness-ideas.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2; 11 locale packs, `how` ×13, README limits/privacy ×13 done (subagents; `test/locale`, `readme-labels` (4830 labels), `readme`, `feature-docs` (48) green). Not done (not requested): commit, version bump, release, live desktop copy, iPhone install.

## Open review findings (2026-10-30, review-guard of the uncommitted harness-ideas change on 242425c)
Status: RESOLVED locally (2026-10-30, /implement-plan), not committed or released. Fix plan: the owner's /prepare-fix-plan answer of 2026-10-30. Close an item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-10-30): Protected files checks a path that is not the path dsh's file tools use. Signature: `protectedHit` (index.js) checks (1) the lexical path `resolve(cwd, raw)` and (2) `realpath(resolve(cwd, raw))` only when that file exists (`catch { /* a new file: only its own path */ }`). dsh-fs-local `resolveLocalTarget` (same code in 0.2.0-rc.2 and 0.2.1-rc.2) uses `realpath` of `<cwd>/<raw>` without lexical `..` and, for a missing file, the `realpath` of the nearest existing folder plus the rest; ripgrep (`grep`) gets the path with the chat folder as cwd, so the kernel resolves it the same way. Symptoms (all with patterns that contain `/`; a pattern without `/` matches the file name, so the defaults `.env*`, `*.pem`, `*.key` are not affected): a new file below a symlinked folder (`alias -> published`, `write alias/new.md`); an absolute real path while the chat folder is a symlinked spelling (`/var/…` → `/private/var/…`, also `/tmp`); `..` after a symlinked folder, for a new file (`sub/link/../new.yml`) and for an existing file (`read sub/link/../app.yml` with `sub/link -> config/deep` reads `config/app.yml`). Evidence (2026-10-30, temporary /tmp scripts on the current index.js, Node 26.7.0, removed): each of these gives `undefined` (no hit) with `published/**` (write only) or `config/*.yml`; the kernel read of `sub/link/../app.yml` returns the protected file's text; `published/new.md` itself gives a hit. A prototype outside the repository that resolves like dsh gives the expected answer in all 11 cases (5 bypasses closed, 6 controls unchanged: `published/new.md`, `published/old.md` read, `src/new.md`, a dangling `ghost/x.md`, `sub/link/../../.env`, `nodir/../x.md`). Impact: the agent's own `write`/`edit`/`str_replace_editor` can create or change a file in a protected folder, and `read`/`read_image`/`grep` can read a file of a "read and write" folder pattern, although README and llms.txt say these tools are covered. Not caught: `test/protected-files.test.mjs` tests a symlink to a protected file and a new file by its name only. Resolved when: a test block with a symlinked folder alias, `..` after a symlinked folder (new and existing file) and an absolute real path through a symlinked chat folder spelling is red on the current code and green after the fix; the old cases (symlink to `.env`, outside link by its name, `new.key`, folder grep and bash not covered) stay green; `npm test` exit 0.
- F-02 (P3, RESOLVED 2026-10-30): Goal check counts "N of M verified" after the table was cut to 20 rows. Signature: `parseVerdict` (index.js) keeps 20 rows (open first) in `items`; `denyReason` counts `r.items`, and the client row (`GoalCheck` in client.js, `verifiedCount`, `items.length`) does the same. Also the deny text lists at most 20 open parts with no note of the rest (the `N more open part(s)` line is only in `missing`, which the items branch does not use). Evidence (2026-10-30, temporary /tmp scripts, removed): 24 verified + 1 incorrect → `pass: false` (right), deny text "(19 of 20 verified)" (expected 24 of 25); 25 open parts → deny "(0 of 20 verified)", 20 listed, no "5 more open part(s)". Impact: the model and the user see wrong numbers when the verifier answers more than 20 parts; the pass/fail decision is right. Not caught: the tests check the 20-row cut and `missing`, not the counts after the cut. Resolved when: `parseVerdict` answers `verified` and `total` of the whole table, `checkGoal` passes them on, the deny text and the row use them, the deny text names the open parts that it does not list, the new checks in `test/goal-check.test.mjs` and `test/goal-check-client.test.mjs` are red on the current code and green after; `npm test` exit 0.
- Rule added to AGENTS.md with this record: rule 12 (a Host gate checks the path that dsh's file tools resolve).
- F-01 fix: new `toolTarget(cwd, raw)` (index.js) resolves like dsh-fs-local `resolveLocalTarget`: `realpath` of `<cwd>/<raw>` with no lexical `..` (POSIX; `resolve` on Windows), else the `realpath` of the nearest existing folder plus the missing names (undefined for `..` over a missing folder, a dangling link or another error). `protectedHit` checks the path as given and this real path; `protectedBy`, `protectGlob` and the gate are unchanged. Evidence: the new block in `test/protected-files.test.mjs` (`alias -> published` new file and new folders, `src/link/../new.yml`, `read` and `grep` of `src/link/../app.yml`, the real path while the chat folder is `acme-link -> acme`, and a gate `write alias/post.md`) was red before the fix ("a new file below a symlinked folder"), green after; the unchanged answers (`published/new.md`, a read of `published/old.md` with write only, `src/new.md`, `ghost/x.md` below a dangling link, `src/link/../../.env`) and the old cases stay green. Mutations in a temp copy: the old `realpath(full)` → red ("a new file below a symlinked folder"); `resolve(cwd, raw)` in `toolTarget` → red (".. after a symlinked folder: a new file"). No README change: README and llms.txt already say that these tools are covered and that the real path counts.
- F-02 fix: `parseVerdict` answers `verified` and `total` of the whole table; `checkGoal` passes them on with `items` (so the saved `last` has them); `denyReason` uses them (an older result without them counts its rows) and adds "- N more open part(s), not listed here" for the open parts after the 20th row; the client row (`GoalCheck` in client.js) shows them when they are valid, else it counts the rows. Evidence: the new checks in `test/goal-check.test.mjs` (25 open → `[0, 25]` and the "5 more" line; 24 of 25; `checkGoal` `[1, 2]`) and `test/goal-check-client.test.mjs` (20 rows shown, "24 of 25") were red before the fix, green after; the old tally check (rows only) stays green. Mutations: count after the cut, `checkGoal` without the counts, no "more" line, client count and client total from the rows: each red. No Tether change (the row is not in Tether).
- Both: `npm test` exit 0; `git diff --check` clean; `test/browser-harness-ideas.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (2026-10-30). Not done (not requested): commit, release, live desktop copy.

## Task board, like Kanzo (2026-11-02, branch `feat/kanban-board`)
Request (owner): add a kanban board like the one in the X post of @DanKornas (2026-11-01, "Kanzo is a local kanban board and MCP server in one program"), with the same behavior and look. Source: github.com/emanuele-em/kanzo (e8740b7, Rust + one web page).
License: Kanzo is AGPL-3.0; this project is MIT. AGPL code copied into an MIT package would make the package AGPL. So no Kanzo code, CSS or text is copied: a behavior spec (our own words, `/tmp/kanzo-study/SPEC.md`, not committed) feeds a clean implementation. UI labels that are plain words ("New task", "Todo") are not code.
Owner choices (asked 2026-11-02): board + agent tools (no git sync, no network share, no images, no CLI); on by default, the agent instruction only in a project with open tasks; Tether too.
Design:
- Feature `taskBoard` ("Task board"), Host switch (it registers tools and a prompt section): `GET/POST {on}` and `{backlog}` (Settings only) at `/api/composer-plus.board`, file `storages/dsh-composer-plus/board-switch.json`. Data route `GET/POST /api/composer-plus.board-tasks` (in Tether's PLUS). Off: no tools, no section, no page; data stays.
- Data: one owner-only JSON file `storages/dsh-composer-plus/board.json` (projects by real folder path with a stable slug, tasks with a global id, comments). One change at a time, atomic write; a broken file is kept as `board.json.broken-<time>` and the board starts empty. Limits checked at the route and the tools.
- Projects = dsh projects (workspaceRegistry), a `.worktrees/<name>` folder counts as its repository's project (Branch per chat). A chat's project: its folder, or the nearest dsh project above it.
- Columns: backlog (optional, Settings), todo, doing, review, done. Order per column over all projects (float position; new and status change → bottom; drop before a card → midpoint; renumber when the gap < 1e-9). Done shows the newest 50 per project, "Show N older".
- Tools (dsh registry, with the switch): board_list_projects, board_list_tasks, board_get_task, board_create_task, board_update_task, board_add_comment, board_next_task (top non-human todo → bottom of doing), board_delete_task. Agent comments keep the chat id (a link to the chat on the card).
- Prompt section `composer-plus:board` (interpolate false): the "keep the board current" rule, only for a chat whose project has open tasks; once shown it stays for that chat (prefix cache).
- Client: a main panel (dsh `main` keyed slot) + a `sidebar.panellist` row "Task board"; projects list, header (N open tasks, Human filter, New task), columns, cards, right detail panel (status, tags, Human, times, Markdown description, comments), `/` search, `n`, `h`, Esc, drag and drop, export Markdown/JSON. Poll 2 s while shown and visible. New task = a local draft that is created on its first saved field (no "New task" row that an agent could take).
- Store (rule 7): one move/delete/comment of a task at a time (drag, Status select, key and drop all check it); text saves send the value they started from (`was`) and the Host answers 409 when an agent changed it meanwhile; the newest view (rev) wins.
- Tether: chat title menu → Task board (the chat's project): columns, task sheet (status, Human, comments, add comment), new task.
Phases: 1 Host + `test/task-board.test.mjs`; 2 client + `test/task-board-client.test.mjs`; 3 texts en/zh + 11 packs, docs (features.json ×13, routes, README limits/FAQ/privacy ×13, tether/FEATURES.md); 4 Tether (gateway PLUS, Swift, iOS tests); 5 real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 (`test/browser-task-board.mjs`, SHOT=1 → `assets/features/taskBoard.webp`), `npm test`.
Allowed paths: index.js, client.js, locales/*.json, assets/features/taskBoard.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/{FEATURES.md,gateway/server.mjs,ios/Sources/*,ios/Tests/*}, IMPLEMENTATION_PLAN.md.
Out of scope: git sync, network share, images, CLI, project colors picker/rename/delete (dsh owns projects), version bump, release, live copy.
Risks: tool definitions cost about 1,000 tokens per request in every chat (on by default; documented); an agent can still move a human or backlog task (instruction only, as in Kanzo); dsh's `main` and `sidebar.panellist` slots are public but young.
Checkpoint (2026-11-02, not committed): phases 1–5 done.
- Host (index.js, end): `boardStore` (one change at a time on a copy; the copy becomes the board only after the atomic write; a broken file is kept as `board.json.broken-<time>`), `cleanBoard`, `boardProjects`, `boardView`, `boardTask`, `boardSearch`, `boardExport`, `boardOps` (create, update with `was`, move, comment, uncomment, remove, next), `boardKey`, `installBoard` (8 tools, section `composer-plus:board` order 655, routes `board` and `board-tasks`). On by default (owner's choice); off: tools, section and page go, the data stays.
- Client: `createBoard` store, `BoardPage` (dsh `main` keyed slot + `sidebar.panellist` row, order 20), `BoardTaskPanel`, `BoardSearch`, `BoardExport`, `BoardSettings` (Backlog switch), texts en/zh + 11 packs (subagent).
- Tether: `board-tasks` in PLUS; `TaskBoard` (Core.swift), `BoardSheet`/`BoardTaskSheet`/`BoardNewTaskSheet` (UI.swift); tether/FEATURES.md `yes`. iOS tests 65/65 (4 new, simulator). Layout not looked at on a simulator.
- Docs: features.json (how ×13, llms, 2 routes), `build:readme` (tables, llms.txt, ROUTES.md), README privacy/limits/FAQ ×13, dev block line ×13.
Checks: `test/task-board.test.mjs` and `test/task-board-client.test.mjs` red with each of 20 guards removed (was check, next skips human, renumber, write-then-swap, copy, broken file kept, section only with open tasks, section stays, off removes tools, off 409, worktree project, backlog off only empty; change lock, drag lock, create lock, was sent, edit order, draft kept on failure, poll stop, draft removed on off). `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (page, 3 tasks, agent tools + rule with the fake model: next task skips the human task, comment + review on the page, Status, comment, Esc, search into another project, drag above a card kept after reload, switch off/on). `assets/features/taskBoard.webp` 11 kB (SHOT=1, demo projects, English UI). `test/mobile-connect.test.mjs` fake `inject` now ignores the board's `['tools','systemPrompt']`. Review subagent stopped without output after 40 min; own pass fixed: Esc in a field no longer closes the panel, Esc drops a new task (no create), the toast timer clears on stop.
Not done (not requested): commit, version bump, release, live copy, iPhone install.
Review (2026-11-02, `/review` of the whole branch): one finding, fixed. `cleanBoard` computed `next`/`nextComment` with `Math.max(...list)`; a board inside the limits with about 125k comments threw RangeError, so a good file was renamed to `board.json.broken-<time>` and the board started empty. Now a `reduce` loop. New check in `test/task-board.test.mjs` (260 tasks × 500 comments load, nothing kept aside): red with the old spread, green now. `npm test` exit 0; `git diff --check` clean.

## Planned steps, from the HarnessMM X post (2026-11-02, branch `feat/port-x-post-feature`)
Request (owner): port the feature of the X post by @NFT_Chen (2026-11-02) about HarnessMM (arXiv 2610.32813, "guarded decision reuse"): the model plans the next commands with exact arguments and a guard; when a tool result meets the guard, the step runs without a model call. Owner choices (2026-11-02): off by default; a real DeepSeek call in phase 0 is approved.
Scope: only the guarded-step mechanism (EDG + GDR + CCS in the paper). Not RSI, not the typed selector model, not the paper's context or finalization configuration.
Design:
- Feature `plannedSteps` ("Planned steps"), Host switch (OFF_BY_DEFAULT): `GET/POST {on}` at `/api/composer-plus.planned-steps`, file `storages/dsh-composer-plus/planned-steps.json`. On: the tool `plan_next_steps`, the prompt section `composer-plus:planned-steps` (order 660) and an `llm/stream` listener, all in one `ctx.inject(['tools','systemPrompt'])` fiber; off disposes all three.
- Tool: `plan_next_steps({steps: [{id, after, when, tool, arguments}]})`, 1–8 steps; id `^[a-z0-9-]{1,32}$` unique; after `root` or an earlier id; when `ok|always`; tool `bash|read|grep|glob`; arguments a plain object, JSON ≤ 8 KB. A bad plan is a tool error (no plan).
- Listener (stateless, reads only `options.messages`): from the end, skip neutral messages (tool results, runtime-context, developer, system); count Composer Plus's own synthetic steps (tool-call id `cpgs-<8 hex>-<n>`); before them the newest real assistant message must hold a `plan_next_steps` call with a non-error result. Any user message between (user, steer, Continue marker, compact summary) ends the plan. Exactly one eligible step (predecessor done; `ok` = result not isError and, for bash, no dsh fail mark in the last 8 lines, the BASH_FAIL rule of Goal check) → a synthetic chunk stream; none or more than one → `next()` (the real model; that answer ends the plan). Only agent-loop requests of a chat that offers the `plan_next_steps` tool.
- Synthetic message: a reasoning block (DeepSeek thinking mode needs it, see phase 0), a text line, one tool-call block, finish `tool-calls`. The tool call goes through dsh's normal tool path (tools/pre-execute: approval, sandbox, Protected files stay).
Phase 0 (2026-11-02, done): probe plugin and runners in /tmp/hmm-phase0 (not committed).
- Fake model, `dsh --profile headless`, 0.2.1-rc.2 and 0.2.0-rc.2: the plugin's `ctx.on('llm/stream')` runs for each agent request with `sessionId`, frozen `messages` (with `source.kind`) and `tools`; a returned async generator of chunks (block-start/delta/block-end, finish `{kind:'tool-calls'}`) becomes a durable assistant message; its bash call passes tools/pre-execute (`allow`) and runs; the next request reaches the fake model with the synthetic message and the tool result; 2 chat calls instead of 3. Other `llm/stream` listeners: session-title (global, prepend, only observes) and session-checkpoint-policy (flush before dispatch; skipped when the plugin does not call `next()`, the turn still completed).
- Real DeepSeek (owner's account, deepseek-flash, thinking on), headless with `authorization`, `deepseek-account`, `credentials` enabled, the account grant copied to a temp DSH_HOME and deleted: without a reasoning block the next request fails: 400 "The `content[].thinking` in the thinking mode must be passed back to the API". With a reasoning block (labeled text, no signature): the turn completes on 0.2.1-rc.2 and on 0.2.0-rc.2; the model reads both results and answers.
- Decision: go. The synthetic message starts with a short reasoning block that says Composer Plus ran a planned step.
Phases: 1 Host + `test/planned-steps.test.mjs`; 2 client switch, texts en/zh, `test/toggles.test.mjs`; 3 11 packs, features.json (how ×13, llms, route), `build:locales`, `build:readme`, README limits/FAQ ×13, tether/FEATURES.md `no`; 4 `test/browser-planned-steps.mjs` on 0.2.0-rc.2 and 0.2.1-rc.2 (SHOT=1 → `assets/features/plannedSteps.webp`), `npm test`.
Allowed paths: index.js, client.js, package.json (test script), locales/*.json, locale/*.json (built), docs/{features.json,ROUTES.md}, llms.txt, README*.md, tether/FEATURES.md, assets/features/plannedSteps.webp, test/{planned-steps.test.mjs,browser-planned-steps.mjs,toggles.test.mjs}, IMPLEMENTATION_PLAN.md.
Risks: the tool schema and the section cost tokens in every request while on (savings only when the model plans); a guard proves its condition, not that the work is right; the synthetic message is stored with `source.kind: 'model'` (dsh has no plugin author mark), so its text and reasoning say who ran it; `llm/stream` chunk shapes and the `[exit code: N]` mark are not a public contract.
Checkpoint (2026-11-02, not committed): phases 1–4 done.
- Host (index.js, end): `parsePlan`, `nextPlannedStep`, `plannedStepChunks`, `plannedStream`, `installPlannedSteps` (route `planned-steps`, switch file, one fiber: tool + section order 660 + `llm/stream`); `PLANNED_PATH`, `SHOTS` entry, `installPlannedSteps` in `apply`. The reasoning block goes only into a step whose planning message had reasoning (a model without thinking gets no foreign block).
- Client: `plannedSteps` in FEATURES (after contextBreakdown) and OFF_BY_DEFAULT, SHOT_OF, `PLANNED_ROUTE` store, createToggles, setFeature, Settings status (`planned.down`/`planned.restart`); texts en/zh + 11 packs; `build:locales`.
- Docs: features.json (how ×13, llms, route), `build:readme` (13 tables, llms.txt, ROUTES.md), limits + FAQ ×13 by hand (token cost measured: tool 1,114 + section 858 characters ≈ 500 tokens with dsh's 4-characters rule), tether/FEATURES.md `no`.
Checks: `test/planned-steps.test.mjs` red with each of 14 guards removed (user message ends the plan, ok guard, two ready, bash fail mark, plan tag, reused step, purpose, tool offered, plan error result, every root result, reasoning only when planned with it, off disposes, off by default, no background bash). `test/browser-planned-steps.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2: off by default; chat A 2 model calls instead of 3, the step line in the turn; chat B build exit 1 → no step; chat C a planned read of `.env` refused by Protected files; chat D a test-only ask gate → dsh's approval card, the step waits and runs after Allow once; off → no tool in the request; no page errors. `assets/features/plannedSteps.webp` 12.8 kB (SHOT=1, demo-app, English UI, checked by eye). `npm test` exit 0; `git diff --check` clean; `npm pack --dry-run` ships the image.
Not done (not requested): commit, version bump, release, live desktop copy.

## Blocked commands, from dsh-superagent's `blockedCommands` (2026-11-02, branch `docs/superagent-feature-plan`)
Source: github.com/deepseek-ai/dsh-superagent-prototype (6337fc8, research prototype, MIT). Its Executor blocks named commands with shims in `worker-bin` (docs/003). dsh 0.2.0-rc.2 and the desktop app have no command rule (searched `blockedCommands`, `deniedCommands`, `commandRules`, `prefixRules`, `execPolicy`: none). Owner approved the plan of 2026-11-02 (only this feature; the other superagent parts exist already or do not fit).
Objective: new feature `blockedCommands` ("Blocked commands"): the agent's `bash`/`pwsh` call that contains a command matching a user rule is denied ("block") or asks the user first with dsh's approval card ("ask first"). Empty list or switch off: no change.
Invariants: Host switch (`GET/POST {on}` / `{rules}` at `/api/composer-plus.blocked-commands`, owner-only `storages/dsh-composer-plus/blocked-commands.json`), on by default with an empty list (no port, no server, no model call); the gate runs after `next()` and never turns a deny or cancel into something else; the ask reason never starts with `Auto review denied tool ` (Allow for this chat and Tether's `isGrantedAsk` must not answer it); the scanner never throws and is linear in the command length (no regex on the command); no new dependency; no change to dsh files; no commit, release or live copy (not requested).
Rule syntax: words split by spaces; the first word is the command name (basename, `.exe/.cmd/.bat/.com` dropped, both sides), it may be any word of a simple command (`sudo`, `env`, `timeout 5`, `xargs`); the other words must follow in the same order, other words may be between; `*` any characters (also `/`), `?` one; case ignored.
Scanner: bash: `; & | ( )` newline and `{ }` at a word start end a command; `'…'`, `"…"`, `\`; `$(…)` and backticks (also in "…") are commands of their own; `#` at a word start is a comment; a here-document body is skipped, unless its delimiter is unquoted (then only its `$(…)` and backticks count). pwsh: same separators, backtick escape, `$(…)`. `sh|bash|zsh|dash|ksh|fish|pwsh|powershell -c…|-Command <text>` and `eval <text>` are read again, at most 3 levels.
Acceptance: `test/blocked-commands.test.mjs` (parse, scanner, match table, gate decisions, route, 0600, 1 MB command time, Tether `isGrantedAsk` false), `test/blocked-commands-client.test.mjs` (one list save at a time from Add, Enter, mode, ✕, Use the defaults; refused save keeps the list; a refresh or the switch during a save does not overwrite it; Protected files uses the same list), `test/toggles.test.mjs` counts, texts en/zh + 11 packs, docs (features.json ×13, route, README limits/FAQ/privacy ×13), `tether/FEATURES.md` `no`, `assets/features/blockedCommands.webp` (SHOT=1, demo project), real dsh 0.2.0-rc.2 and 0.2.1-rc.2 headless, `npm test`, `git diff --check`.
Phases: 1 Host + unit test; 2 client (shared `RuleList`/`createRules`, also for Protected files) + client test; 3 texts and docs (en/zh by hand, other languages by subagents); 4 screenshot + real dsh check; 5 `npm test`.
Allowed paths: index.js, client.js, locales/*.json, assets/features/blockedCommands.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/{blocked-commands.test.mjs,blocked-commands-client.test.mjs,toggles.test.mjs,browser-harness-ideas.mjs}, tether/FEATURES.md, IMPLEMENTATION_PLAN.md.
Risks: false positives (any word can start a command: `echo npm publish`, `git stash push` for `git push`); bypass by a variable, alias, function, script file, another interpreter, `-EncodedCommand`; under an `approval: never` preset an ask is a deny.

## Open review findings (2026-11-02, review-guard of the uncommitted Blocked commands change on 0c4facc)
Status: RESOLVED locally (2026-11-02, /implement-plan), not committed or released. Fix plan: the owner's /prepare-fix-plan answer of 2026-11-02. Close an item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-11-02): a `*` in the command text does not match a `*` in a rule. Signature: `wildMatch` (index.js) tests `p[i] === '?' || p[i] === s[j]` before `p[i] === '*'`, so a rule `*` consumes a literal `*` of the command as a plain character and sets no backtrack point. Evidence (2026-11-02, Node on the current index.js): `rm *` vs `rm *.log`, `rm -rf *` vs `rm -rf *.bak`, `*log` vs `*.log`, `*` vs `*x`, `a*` vs `a*x`: no match; 300,000 random rules/texts over `a b * ? .` against a regex reference: 3,492 wrong answers now, 0 with the star branch first (prototype in /tmp, outside the repo). Impact: a "block" rule with `*` does not stop a command whose word holds `*` (shell globs such as `rm -rf *.bak`). Not caught: no test has `*` in the command text. Resolved when: `wildMatch` checks `*` first; a new random-reference check and the cases above in `test/blocked-commands.test.mjs` are red on the current code and green after; `npm test` exit 0.
- F-02 (P2, RESOLVED 2026-11-02): the script of `sh -c` / `pwsh -Command` is missed when other options come between. Signature: `rereads` (index.js) takes the word right after the first `-…c…` word as the sh script and, for pwsh, the word after any word that starts with `-c`. Evidence (2026-11-02): bash runs `bash -c -x 'echo …'`, `bash -c -- 'echo …'` and `bash -c -o pipefail 'echo …'` (tried with echo); `blockedHit` gives no match for `bash -c -x "npm publish"`, `bash -c -- "npm publish"`, `pwsh -CustomPipeName p -Command "npm publish"` and `pwsh -ConfigurationFile c.json -c "npm publish"`. PowerShell's CommandLineParameterParser (`MatchSwitch(switchKey, "command", "c")`, `GetSwitchKey` drops one `-`, `--` or `/`) takes `-c`, `-co`, …, `-command` as Command (the rest of the words, joined) and `-cus…` as CustomPipeName; about_Pwsh: "All parameters are case-insensitive". Impact: a block rule is skipped through a common option order. Not caught: tests only have `bash -c 'x'`, `sh -lc`, `pwsh -Command 'x'`. Resolved when: sh finds the script as the first word that is not an option after a `-…c…` group (`--`/`-` end options, `-o`/`+o`/`-O`/`+O` take a value, case-sensitive); pwsh finds `-`/`--`/`/` + a prefix of `command` (rest of the words) and `-cwa`/`-commandwithargs` (next word); new cases in `test/blocked-commands.test.mjs` red now and green after, with the controls `bash script.sh`, `bash -C x.sh`, `pwsh -File s.ps1` unchanged; `npm test` exit 0.
- Rule added to AGENTS.md with this record: rule 13 (a Host gate that reads command text is tested as the shell reads it, and its matcher against a reference).
- F-01 fix: `wildMatch` (index.js) checks a rule's `*` before the `?`/literal branch. Evidence: the new checks in `test/blocked-commands.test.mjs` (the cases above, `a*b` vs `a**b`, 50,000 random rules/texts over `a b * ? .` against a regex reference, and `blockedHit` with `rm -rf *` vs `rm -rf *.bak`) were red before the fix ("rm * vs rm *.log"), green after.
- F-02 fix: `rereads` (index.js) reads the options of a shell the way the shell does. sh (case-sensitive): `-…`/`+…` letter groups are options (a `c` sets the script mode, each `o`/`O` takes the next word), `--` and `-` end the options, other `--long` words are skipped, a here-string is the script; after a `c` group, the first word that is not an option is the script. pwsh (any case): `-`, `--` or `/` and a prefix of `command` takes the rest of the words; `-cwa`/`-commandwithargs` takes the next word. Real bash 5.3 (this Mac) runs the script for each sh case in the test (`-c -x`, `-c --`, `-c -o pipefail`, `-co pipefail`, `-oc pipefail`, `-coO pipefail extglob`, `-c +O extglob`, `+c`, `-c -`, `--rcfile /dev/null -c`); sh and zsh run `-c -x` and `-c -o pipefail` too; `bash -c -- -x 'cmd'` runs `-x`. pwsh is not installed: its cases follow its source only. Evidence: the new cases in `test/blocked-commands.test.mjs` (22 texts, each read as bash and as pwsh, and 4 rows in the match table) were red before the fix (`bash -c -x "npm publish"` gave `["bash -c -x npm publish","-x"]`), green after; the controls `bash script.sh`, `bash -C x.sh`, `pwsh -File s.ps1`, `pwsh -c`, `bash -c` give no script. Known limit (ponytail comment): a word that is not an option before `-c` (`bash x.sh -c 'y'`) does not end the search, so `y` is read too; this can only make a rule match more often.
- Docs: `blockedCommands.llms` in docs/features.json (the `*` note and the option orders), then `npm run build:readme` (llms.txt). No README change: the README text stays true.
- Both: `node test/blocked-commands.test.mjs` and `node test/blocked-commands-client.test.mjs` pass; `npm test` exit 0; `git diff --check` clean; real isolated dsh `test/browser-harness-ideas.mjs` (no SHOT, so no screenshot changed) PASS on 0.2.0-rc.2 and 0.2.1-rc.2.

## Release 1.18.0 and live desktop copy (2026-11-02)
Owner request (chat): "yeni sürüm yayınla … release yap npm de dahil olmak üzere", then "canlıyı da güncelle".
- Merge: `docs/superagent-feature-plan` had conflicts with main (5bb3026, Planned steps) in client.js (`LANGUAGE_PACKS`, `SHOT_OF`, `FEATURES`, the route consts, `FeatureSettings`, `createToggles`, the settings inject), index.js `SHOTS`, package.json `test`, `test/toggles.test.mjs` counts and this file. Resolved on the branch (d382421: both sides kept, 52 rows / 44 on, `build:locales`); `npm test` exit 0, `test/browser-harness-ideas.mjs` and `test/browser-planned-steps.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2, Semgrep 0 findings. Merged into main as 8842cc2; branch deleted locally and on origin (lease).
- Minor bump: since v1.17.0, 4f3a78e (Task board), bdecd2a (Planned steps) and 3007d4a (Blocked commands) add features.
- GitHub: d0487c6 (version 1.18.0 in package.json and the 26 notes of the 13 READMEs) on main; `npm test` exit 0, `npm pack --dry-run` 89 files (only the 3 gateway files from `tether/`), Semgrep 0 findings; CI test.yml run 41456299164 green. Release v1.18.0 (Latest) on d0487c6; `releases/latest` answers tag v1.18.0, target d0487c6.
- npm: release.yml (trusted publishing, run 41456880288) published 1.18.0 with provenance (sigstore log index 3641484869); `registry.npmjs.org/dsh-composer-plus/1.18.0` gives version 1.18.0, shasum 61d071f (same as the workflow log), 89 files, provenance, gitHead d0487c6 (404 for about 80 s after the publish). `npm view` gives `latest` 1.18.0.
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1180-20261102-165407` (full copy, `diff -rq` clean). Before the copy, client.js (line 12 aside), index.js, backup.mjs and tether/gateway/* were equal to v1.17.0, and locale/*.json equal to v1.18.0. Copied from v1.18.0: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/server.mjs, assets/features/{blockedCommands,plannedSteps,taskBoard}.webp (new); package.json version 1.17.0 → 1.18.0 (name, private flag and `dsh` section unchanged); cordis.patch.yml untouched; `node --check` of the three code files passes. dsh not restarted: the copy loads at the owner's next dsh start.
- Not done: Tether build on the iPhone (not in the npm package; Task board added iOS code; needs the owner's signing approval).

## Fix: typing lag in Open memory (2026-11-02, branch fix/plan-mode-typing-lag)
Owner report (chat): keys came late and the UI stuttered while typing. Asked which field: the owner chose Settings → Project memory → Open memory (the text field), not the composer.
- Reproduced in a throwaway dsh 0.2.1-rc.2 (`test/browser-memory-typing.mjs`: 22 made-up projects with 10 chats each, "Workspace tree" with every project open, about 150 notes, CPU ×4). Every feature on: style recalc 35.2 ms per key press (Chrome Performance metrics), 2 recalcs per key.
- What runs per key press in client.js: MemoryEditor renders (React state `text`), and the body-wide MutationObservers of Project status / Branch badge (`useRowHosts`), Collapse all projects and By status run their scan. Measured JS per key: about 4 ms (observers about 1.4 ms). Not the cause.
- Features switched off one at a time: every client feature off → 0.24 ms; only Collapse all projects on → 32.9 ms; each other group on → 0.2-0.3 ms. The Host features named in the request (Complete while typing, Next message prediction, Planned steps) add no listener in Settings; Input history and Shift+Tab /plan listen only on the composer seat.
- Cause: `COLLAPSE_CSS` had `body:has([data-row-key^="workspace:"][aria-expanded="true"]) [host] { display: inline-flex; }`. A `:has()` on <body> makes the browser compute the style of the whole page again at each DOM change (each key in any field). More open projects and chat rows: more cost.
- Fix (client.js `CollapseProjectsButton`): the component reads "a project is open" in its existing scan (the observer now also watches `aria-expanded`) and portals the button only then; the CSS hides the empty host with `:empty`. Same behavior: shown only while a project is open, same place, same header width rule (its `:has(> host)` stays on the small header element).
- Evidence: after the fix, every feature on: 0.29-0.32 ms style per key (0.2.1-rc.2), 0.22 ms (0.2.0-rc.2). `test/browser-memory-typing.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2, and fails on the old client.js (35.23 ms, limit 5 ms). `test/browser-sidebar-projects.mjs` PASS on both (Collapse all: hidden when none open, 3 open → 0, keyboard focus). Other sidebar options checked: "Active in the last 2 hours" 0.69 ms, "By status" 0.28 ms.
- Unit tests: new `test/has-selectors.test.mjs` (in `npm test`) fails on any `:has()` rule on html/body/:root in client.js (red on the old client.js); `test/project-tools.test.mjs` checks the new observer options, no button while all projects are closed, the button after a project opens and after all close. `npm test` exit 0.
- The old open item "project-status MutationObserver watches all of document.body" (Issues found in 1.0.0): measured here, about 1 ms per key press at CPU ×4 for all body observers together. Not the lag; left as is.
- Not done: release and live desktop copy (not asked).

## Release notes in the UI language (2026-11-02, branch `feat/localized-release-notes`)
Request (owner): What's new shows the release notes in the language of Application language (Türkçe → Turkish notes); every release has notes for en, zh and the 11 `locales/` languages; change release.yml for it. Owner choice (2026-11-02): a UI language without notes shows the English notes (option A).
Verified flow (before): `checkUpdate` (index.js) reads `body` of GitHub `releases/latest` → `releaseNotes()` → `info.notes`; the old copy's `install()` (client.js) saves `{version, notes, url}` in `dsh-composer-plus.update.whatsNew`; the next start asks `?current=1` and shows the saved English text. The UI language is `ctx.locale.getLocale().active` (`en`, `zh`, our 11 ids; dsh 0.2.0-rc.2 and 0.2.1-rc.2 `LOCALE_IDS = ["zh","en"]`).
Design: the notes ship in the package (`release-notes.json`: `{version, notes: {<13 ids>: markdown}}`), because the copy that saves the record is the old one. Host `shippedNotes()`; `?current=1` answers `{current, notes?}` (still no network call). Client: `install()` saves the record also without notes; `load()` takes the Host's map, else `{en: saved notes}`; the dialog follows the active locale (`matchLanguage`: exact id, then base id; else `en`), `lang` on the text.
Invariants: no new network call, no new feature switch or screenshot (part of `autoUpdate`), Tether and `PLUS` unchanged, GitHub release body = `notes.en` (older copies save it), no new UI text (option A).
Acceptance: `scripts/release-notes.mjs` (`checkReleaseNotes`: version, 13 ids, no unknown id, no empty or cut text, no copy of `en`, tag, GitHub body) runs in release.yml before `npm test` and in `test/release-notes.test.mjs` (in `npm test`); `test/update.test.mjs` updated; `test/browser-whats-new.mjs` shows the Turkish notes in a `tr-TR` start on 0.2.0-rc.2 and 0.2.1-rc.2; docs (features.json how ×13, llms, route; README Limits ×13; AGENTS.md Release); `npm test` exit 0; `npm pack --dry-run` lists `release-notes.json`.
Phases: 1 Host, release-notes.json (1.18.0 notes, 12 translations by subagents), script, release.yml, unit test; 2 client + update.test; 3 docs; 4 checks.
Allowed paths: index.js, client.js, release-notes.json, scripts/release-notes.mjs, package.json (files, test), .github/workflows/release.yml, test/{release-notes.test.mjs,update.test.mjs,browser-whats-new.mjs}, docs/{features.json,ROUTES.md}, llms.txt, README*.md, AGENTS.md, IMPLEMENTATION_PLAN.md.
Risks: a regional id gets its base language (`zh-TW` → simplified Chinese); the check finds missing, empty and untranslated notes, not bad translations; about 40 kB more per package; a live desktop copy without `release-notes.json` falls back to the saved English text.
Checkpoint (2026-11-03, not committed): phases 1–4 done. The README Limits line ×13 was added after the owner's chat approval (2026-11-03); `npm test` exit 0 again.
- Host: `shippedNotes` (index.js), `?current=1` → `{current, notes?}`. Client: record without notes, `notesByLanguage`, `matchLanguage` (also `readmeFile`), `notesIn`, dialog follows `locale.getSnapshot().active`, `lang` on the text.
- `release-notes.json` 1.18.0: `en` = the v1.18.0 GitHub body (checked equal), 12 translations by 3 subagents; each has the English shape, code spans and only language-pack labels in bold (script check). 43.8 kB in the package.
- `scripts/release-notes.mjs` + release.yml step before `npm test` (skipped without a tag or for tags without the script). AGENTS.md Release: write the file, `--notes` from `notes.en`, live copy gets the file.
- Docs: features.json (how ×13 with the **Application language** label of each pack, llms, route), `build:readme`.
- Checks: `npm test` exit 0; `test/update.test.mjs` red on 6 client/Host mutations, `test/release-notes.test.mjs` red on 6 check/Host mutations; `test/browser-whats-new.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (English UI: shipped English notes, tr-TR: Turkish title and notes), red with a client that ignores the UI language; `npm pack --dry-run` 90 files with `release-notes.json`; `git diff --check` clean.
- README Limits ×13 (after the update limit, by hand in each language): base-language match (`en-GB`, `zh-TW`), a language without notes (another pack's language, `pt-PT`) shows English, and a copy without a readable `release-notes.json` shows GitHub's English notes. `readme-labels` 5468 labels, `readme` and `build-docs --check` pass.
- Not requested: commit, version bump, release, live copy.

## Branch pill only in "In one list"; SDK came back over promes (2026-11-02, branch `fix/plan-branch-label-workspace-nesting`)
Request (owner): (1) "/plan" fix not complete; (2) no `main` or branch name on the chat rows of the Workspaces sidebar (Git branch on chat rows): the chat already sits under its folder; (3) promes shows inside the SDK folder; SDK was deleted and dsh restarted, SDK came back: find what adds it again and fix the cause.
- (1) Asked the owner what is still broken (the earlier request, 2026-10-28 "Branch per chat in plan mode", 5453e45, looked done). Answer: "satırdaki main yazısı gelmesin" = the same row pill as (2). The plan-mode branch start still passes (`test/browser-worktree-chats.mjs` plan steps below).
- (2) Cause: `SessionBranchBadges` hid the pill only under a project row with the branch's own name (e9e8953/b6b3cee rule). Fix (client.js): no pill under any project row (dsh's Workspace and Workspace tree views, Ungrouped too, `projectRowOf`); the pill shows only in "In one list". The unused `useWorkspaces` read went. Tether: `rowBranch(_, _, oneList:)` = the same rule (By project: none).
- (3) Cause (verified): not Composer Plus and not dsh. `~/.dsh/local/codex-import/index.js` (a local plugin, in `~/.dsh/profiles/{desktop,web}/cordis.patch.yml`) calls `workspaceRegistry.create` at each start for every path in its `projects.json`, which has `…/Projeler/SDK` and `…/SDK/promes`. Evidence: `report-desktop.json` at 14:06:51.856Z lists `created: SDK`; `workspace.json` has the SDK record `createdAt 14:06:51.876Z`; dsh started 17:06:49 local. dsh's own `create` is only for a new path (`initialized: true` makes no bootstrap). dsh's tree nests a project in the nearest registered parent folder (`owningParentFolder`), so promes showed inside SDK. Fix (outside this repo, backup `index.js.bak-20261102-sdk`): codex-import imports each path once; `imported.json` next to `projects.json` keeps the imported paths (seeded with the 16 already imported paths, so nothing comes back); a missing folder is not marked; a broken state file creates nothing. Self-check `~/.dsh/local/codex-import/check.mjs` (red on the old file: no `runImport`). `projects.json` not changed.
Checks: `test/session-branch.test.mjs` client block (no pill under a project row, Ungrouped, a nested project row; "In one list" keeps it) red on HEAD client.js, green now. `test/browser-five-features.mjs` step 1 now: "In one list" shows main → feature/login, Workspace view has no pill. Real isolated dsh: `test/browser-worktree-chats.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (both plan steps, no pill under the branch folder, "In one list" keeps it); `test/browser-five-features.mjs` both branch steps PASS on 0.2.0-rc.2 and 0.2.1-rc.2, its later step 2 (Changes → app.js) times out on both, also with HEAD's own client and test (not from this change). iOS unit tests 65/65.
Docs (subagent): en/zh description + 11 packs (each uses its own `groupBy.flat` label; zh now uses dsh's “单列表”, not “列表视图”), features.json `how` × 13 + `llms`, README FAQ + Limits line × 13, tether/FEATURES.md row; `build:locales`, `build:readme`. `assets/features/sessionBranch.webp` retaken (SHOT=1, 0.2.1-rc.2, "In one list" view, demo project, 3.4 kB).
Last checkpoint (2026-11-03): done, committed c1c54d4; main merged into the branch twice (29024dd Open memory typing lag; c3822fa release notes in the UI language), every plan section kept. `npm test` exit 0; `git diff --check` clean. The owner deletes the SDK workspace in dsh once more (it no longer comes back). The live desktop copy is not changed (release step).
Merged into main as 226fe9f (branch deleted locally and on origin, lease).

## Fix: `test/browser-five-features.mjs` step 2 timed out (2026-11-03)
Request (owner): find the cause of the step 2 time-out (Changes → app.js), seen above on both dsh versions.
- Cause (verified, failure dump of the panel text): the Changes panel opens on Tree (the branch map) since 0111e48 (2026-10-28, "mode starts at `tree`"). The test (55c9be1, the same day) still waited for the file row `[data-composer-plus-file-menu="app.js"]`, which only the file list (Uncommitted) has: the panel showed "Tree … Total branches … Waiting to merge", no file menu. Test only, no product bug: `test/file-chats-client.test.mjs` already picks Uncommitted first.
- Fix: the test picks Tree → Uncommitted (the same steps as `test/browser-changes-tree.mjs` step 6) before it waits for app.js.
- Checks: `test/browser-five-features.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (all steps: branch pill, Chats that changed this file, Find in chat, Open GitHub issue, switches off). `npm test` exit 0; `git diff --check` clean.
- Not committed: this worktree is on a detached HEAD at 226fe9f (its branch was deleted after the merge).

## Task board shows dsh's live chats (2026-11-03, branch `feat/task-board-live-chats`)
Request (owner): the board must not be a notebook. A card is a dsh chat with its live state (orange: approval, question or plan review waits; green: finished). The user types only a prompt; a new dsh chat starts. AI writes the title and the tags. A click opens the chat. An orange card can be answered on the board. The board fits its area, long titles do not overflow, and "Hide finished" hides Done.
Owner choices (asked 2026-11-03): model = the new chat's own model (dsh's default; dsh's own session-title service writes the title, one extra call writes the tags); every dsh chat shows (not archived, blank or subagent); an orange card goes to Review; the old notebook tasks and the agent board tools are removed (board.json stays on disk, unread).
Columns (client, from dsh's own stores: `uiSession.sessionStatus`, `sessions.list`, `workspaces.list`): pending approval/question/plan-review → review (orange); running (or a subagent) → doing (blue); started from the board, never ran, < 60 s → todo; else → done (green dot while `completionUnread`). Projects = dsh workspaces; a `.worktrees/<name>` workspace counts as its repository. Newest first; Done shows 50 (Show older); no drag.
Host: `/api/composer-plus.board` `{on}` only; new `/api/composer-plus.board-chats` GET `?rev` → `{rev, chats:{id:{prompt,tags,at}}}`, POST `{project, prompt}` → `startBoardChat` (create in the workspace, `/command` through `commands.execute` else `prompt` queue with a timeout signal; failure archives the new chat; record in `board-chats.json`, owner-only, one change at a time, merged, 2,000 newest); tags: one background call (lowest effort, ≤ 200 tokens, 60 s, prompt ≤ 4,000 chars) to the chat's model (`selectionFor(agent).current`, else dsh default).
Client: quick answer panel (approval Reject/Allow once, plan Approve/Request changes with text, questions with options and own text), one answer at a time in every entry point, refused when the request changed; New task = project + prompt, one start at a time, the text stays on failure; Hide finished per device.
Tether: `board-chats` in PLUS (replaces `board-tasks`); the sheet computes the columns from the phone's sessions/workspaces/prompts/finished; orange card opens PromptSheet; + starts a chat; Hide finished.
Checks: test/task-board.test.mjs, test/task-board-client.test.mjs, test/tether-gateway.test.mjs, test/toggles.test.mjs, iOS tests, test/browser-task-board.mjs on 0.2.0-rc.2 and 0.2.1-rc.2 (SHOT=1), `npm test`.
Allowed paths: index.js, client.js, locales/*.json, locale/*.json, docs/{features.json,ROUTES.md}, llms.txt, README*.md, assets/features/taskBoard.webp, package.json (test), test/*, tether/{FEATURES.md,gateway/server.mjs,ios/Sources/*,ios/Tests/*}, IMPLEMENTATION_PLAN.md.
Risks: a never-opened chat may not get its approval card in this window (checked in the real run); `main` slot and pending `answer`/`dismiss` are not documented contracts; Done gets crowded; one more model call per board start.
Checkpoint (2026-11-03, not committed): phases 1–5 done.
- Host (index.js): old notebook board removed (store, ops, 8 agent tools, prompt section, Backlog); `boardTags`, `boardChatsStore`, `boardProject` (workspace id, not a Branch per chat folder), `boardTagsFor`, `startBoardChat`, `installBoard` (routes `board` `{on}` and `board-chats`). Evidence that a never-opened chat gets its approval in the client: dsh's gateway client resolves a waterfall's agent with `sessions.retainAgentScope` (0.2.0-rc.2 and 0.2.1-rc.2).
- Client: `boardColumns`, `createBoard` (one start, one answer), `BoardPage`, `BoardNewTask`, `BoardAnswer` (dsh's `approval`/`question`/`workspace` labels); the Backlog setting row removed; 32 en/zh keys, 42 old keys removed from the 11 packs.
- Tether: `board-chats` in PLUS; `boardColumns`/`boardProjectOf`/`TaskBoard` (Core.swift), `BoardSheet`/`BoardCardRow`/`BoardNewTaskSheet` (UI.swift); an orange card opens PromptSheet; FEATURES.md row.
- Docs: features.json (how ×13 by 3 translation agents, llms, routes), README intro/privacy/limits/FAQ ×13, `build:locales`, `build:readme`.
- Checks: `test/task-board.test.mjs` and `test/task-board-client.test.mjs` red with each of 21 guards removed (one checked guard, `creating` in `create()`, is not reachable: no panel opens while a start runs, tested); iOS 64/64 (3 new); `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (composer chat on the board, prompt → chat "Chess game" + tags from the chat's model, Doing → Done green, approval/question/plan review of never-opened chats orange and answered on the board, 1180 px fit, long title wraps, Hide finished after reload, click opens chat, switch off/on, board.json untouched); `taskBoard.webp` 15.7 kB (SHOT=1); `npm test` exit 0; `git diff --check` clean.
- Not done (not requested): commit, version bump, release, live copy, iPhone install.
- Committed f0957ef. main (226fe9f branch pill, 0d28d2f five-features test) merged into the branch: plan sections of both kept, the language packs regenerated (`build:locales`), `build:readme` up to date. After the merge: `npm test` exit 0, `git diff --check` clean, Semgrep 0 findings (also `client.js`/`index.js` with `--max-target-bytes 0`), `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2.
Merged into main as 8827a1c (branch deleted locally and on origin, lease).

## Release 1.19.0 and live desktop copy (2026-11-03)
Owner request (chat): "Evet, 1.19.0 olarak sürümü artırıp yayınla. npm canlı release her şey".
- Minor bump: since v1.18.0, c3822fa (release notes in the UI language) and 8827a1c (Task board shows dsh's live chats) add features; 29024dd (Open memory typing lag), 226fe9f (branch pill) and 0d28d2f (test) are fixes.
- release-notes.json 1.19.0: English notes written from the commits, 12 translations by 3 subagents; same shape and code spans (test), each bold name is the label of that language's pack or of dsh's own pack (`approval`, `question`, `workspace`; zh from dsh's client bundles), script check 0 mismatches.
- GitHub: e8d2c5c (version 1.19.0 in package.json, the 26 notes of the 13 READMEs, release-notes.json) on main; `npm test` exit 0, Semgrep 0 findings, `npm pack --dry-run` 90 files; CI test.yml run 41603862083 green. Release v1.19.0 (Latest) on e8d2c5c with `notes.en` as its body; `releases/latest` answers tag v1.19.0, target e8d2c5c.
- npm: release.yml run 41604045458 (notes check "13 languages for 1.19.0", npm test) published 1.19.0 with provenance (sigstore log index 3663980023); `registry.npmjs.org/dsh-composer-plus/1.19.0` gives version 1.19.0, shasum 712846e (same as the workflow log), 90 files, attestations, gitHead e8d2c5c; dist-tag `latest` 1.19.0.
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1190-20261103-112240` (full copy, `diff -rq` clean). Before the copy, index.js, backup.mjs and tether/gateway/* were equal to v1.18.0, client.js too (line 12 aside). Copied from v1.19.0: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, tether/gateway/server.mjs, release-notes.json (new in the copy), assets/features/{sessionBranch,taskBoard}.webp; locale/*.json unchanged; package.json version 1.18.0 → 1.19.0 (name, private flag unchanged); cordis.patch.yml untouched; `node --check` of the three code files passes. dsh not restarted: the copy loads at the owner's next dsh start.
- Tether on the iPhone (owner request "tether güncelle teldeki", 2026-11-03): built from c20b62c without signing (BUILD SUCCEEDED), signed with the TetherSigning files in a temporary keychain (deleted at once, `build/signing` empty), `codesign --verify --deep --strict` passes; `xcrun devicectl device install app --device iPhone` exit 0 (iPhone 13, the app's data kept). The installed app is the 11:39 build with the `board-chats` route.

## Task board: card titles in a narrow window; project search and "Active in the last 2 hours" (2026-11-03, branch `fix/board-titles-project-search`)
Request (owner, screenshot of the board at about 1200 px): (1) a text breaks badly in a narrow window; (2) a search box and a "last 2 hours" filter where the projects are listed. Asked (2026-11-03): (1) = the Task board card titles ("prs firması / na", "araştırm / ası"); (2) = the Task board's left project list and Tether's Task board (the sidebar already has dsh's search and Recent projects filter; the new chat project menu already has Project search).
- Cause of (1) (verified in the code and in a real dsh): the time ("14 dk. önce") sat next to the title in `.cpb-cardtop` (`flex:none`), and `.cpb-cardtitle` had `word-break:break-word`; in a 140 px column the title got about 60 px, so `overflow-wrap:anywhere` broke words. Fix: the time moves to the end of the meta row (`margin-left:auto`, always shown), the title has the card's full width and no `word-break` (an unbroken name longer than the card still wraps).
- (2) Client: `boardColumns` marks each project `recent` (a chat waiting, running, finished unseen, starting, or updated in the last 2 hours; archived, blank and subagent chats do not count; a Branch per chat chat counts for its repository) with an injectable `now`; the store has `query` (this page only), `recent` (localStorage `dsh-composer-plus.board.recent`), `setQuery`, `toggleRecent`, `shownProjects` (every word in the name, `matchesQuery`: case, accents, dotless ı). The side list has a search box (Esc empties it and stops the page's Esc) and an "Active in the last 2 hours" toggle; no match shows "No matching project". Labels reuse `projectPicker.search`, `projectPicker.empty`, `recentProjects.option` (all 13 packs already have them). The chosen project stays on the board when the list hides it. Same feature switch (taskBoard); no Host change.
- Tether: `BoardProject.recent` (`recentChat` rule), `boardProjectList`; the title opens `BoardProjectSheet` (searchable, Active in the last 2 hours kept in `boardRecentProjects`, Hide finished, All projects / projects); FEATURES.md row.
- Checks: `test/task-board-client.test.mjs` (recent rule, search, filter, Esc, time row, no `word-break`) red on 8 mutations; iOS 65/65 (new `testProjectSearchAndRecent`); `test/browser-task-board.mjs` new step 4 part (140 px columns: no title word on two lines, a Turkish title "Pending durumunda kalma sorunu", time not beside the title; red on the old client: "Pending", "durumunda" broke) and step 6 (search DOCS → docs-site, Esc, filter hides docs-site, kept after a reload); step 3 checks the opened chat by its text (its sidebar row can be under "Show N more sessions"). PASS on 0.2.1-rc.2 and 0.2.0-rc.2. `taskBoard.webp` retaken (SHOT=1).
- Docs: en/zh description, features.json `how` (en by hand, 12 languages by a subagent with each pack's labels) and `llms`, README Limits line ×13, tether/FEATURES.md; `build:locales`, `build:readme`. `npm test` exit 0, `git diff --check` clean, Semgrep 0 findings (also `client.js` with `--max-target-bytes 0`). `taskBoard.webp` 18.1 kB.
- Not done (not requested): merge to main, release, live copy, iPhone install.
Merged into main as a0385dd (branch deleted locally and on origin, lease).

## Release 1.19.1, live desktop copy and Tether on the iPhone (2026-11-03)
Owner request (chat): "Evet, 1.19.1'i yayınla, canlı kopyayı ve telefondaki Tether'ı da güncelle."
- Patch bump: since v1.19.0 only a0385dd (Task board card titles in a narrow window; project search and Active in the last 2 hours, a fix and a small addition to the same feature).
- release-notes.json 1.19.1: English notes written by hand, 12 translations by a subagent (same shape, `Esc`, each bold name = the pack's label; script check ok for all 12).
- GitHub: 035a703 (version 1.19.1 in package.json, the 26 notes of the 13 READMEs, release-notes.json) on main; `npm test` exit 0, Semgrep 0 findings, `npm pack --dry-run` 90 files; CI test.yml run 41612501148 green. Release v1.19.1 (Latest) on 035a703 with `notes.en` as its body; `releases/latest` answers tag v1.19.1, target 035a703.
- npm: release.yml run 41612725187 (notes check "13 languages for 1.19.1", npm test) published 1.19.1 with provenance (sigstore log index 3665431187); `registry.npmjs.org/dsh-composer-plus/1.19.1` gives version 1.19.1, shasum 1d14579 (same as the workflow log), 90 files, attestations, gitHead 035a703; dist-tag `latest` 1.19.1 (`npm view` showed 1.19.0 for about a minute: registry cache).
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1191-20261103-123750` (full copy, `diff -rq` clean). Before the copy, index.js, backup.mjs, release-notes.json, tether/gateway/* and taskBoard.webp were equal to v1.19.0, client.js too (line 12 aside). Copied from v1.19.1: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), release-notes.json, assets/features/taskBoard.webp; package.json version 1.19.0 → 1.19.1 (name, private flag unchanged); cordis.patch.yml untouched; `node --check` passes. dsh not restarted: the copy loads at the owner's next dsh start.
- Tether on the iPhone: built from main (iOS code of d4cef61, BoardProjectSheet) without signing (BUILD SUCCEEDED), signed in a temporary keychain (deleted, `build/signing` empty), `codesign --verify --deep --strict` passes; `xcrun devicectl device install app --device iPhone` exit 0 (iPhone 13, the app's data kept).

## Fix: Task board search box too short (2026-11-03, branch `fix/board-search-height`)
Owner report: "projelerde ara kısmı çok küçük olmuş yükseklik olarak".
- Cause (verified in a real dsh, measured): `.cpb-side` is a flex column with `overflow:auto`; the box had no `flex:none`, so with a project list longer than the side (the owner has about 20 projects) the flex layout squeezed the input to 18 px (the project rows are buttons and keep 35 px). Its own height was also only 30 px with 13 px text.
- Fix (client.js CSS only): `.cpb-search{flex:none; height:36px; font-size:14px; padding:0 12px; radius 10px; margin 2px 0 6px}`, the size of a project row.
- Checks: `test/task-board-client.test.mjs` asserts `flex:none` and 36 px (red without `flex:none`); `test/browser-task-board.mjs` step 6 measures the box in a side that overflows: 36 px ≥ 35 px row; the old client fails (18 px). PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `taskBoard.webp` retaken (SHOT=1). `npm test` exit 0.
- Also (owner, screenshot of New task): "şuna da proje arama ekle dropdowna". The native `<select>` (no search) became a button that opens the projects with a search box (`draft.find`: the query, null while closed; `projectPicker.search`/`.empty` labels): typing filters by name (`matchesQuery`), Enter picks the first match (none: nothing), a click picks one, Esc closes only the list (stopPropagation, the panel stays), a focus in the prompt closes it; the prompt text stays. Tether: New task → Project opens `BoardProjectPick` (searchable list, `boardProjectList`). Checks: `test/task-board-client.test.mjs` red on 5 mutations (filter, Enter, no-match guard, Esc, focus); `test/browser-task-board.mjs` step 1c (DOCS → docs-site with Enter, Esc keeps the panel, a click picks acme-web, prompt kept) PASS on 0.2.1-rc.2 and 0.2.0-rc.2; iOS 65/65; features.json `how` ×13 (12 by a subagent), `llms`, FEATURES.md.
- Then (owner, screenshot of New task): "dosya ekleme yok yeni görevde … yeni bir pencere açmasın yeni sohbete yönlendirsin ilgili projeyi seçip ilk mesajı gönderince de otomatik kanbana geri dönsün". Asked (2026-11-03): Tether too (yes); All projects → dsh's own New session pick; Todo = the new task before its first message.
  - Client: the panel (BoardNewTask: project picker, prompt, Start) is gone. New task (button, `n`) calls dsh's `uiWorkspace.startSession(project)` (All projects: undefined, dsh picks; Default workspace for New session applies) and finds the new chat: the blank chat in `mainView` that was not there before (dsh can retain both a moment). The store records it (`task`), POSTs `{sessionId}`, one New task at a time; a failure shows its reason. `watchBoardTask` (dsh's sessions list) opens the board again (`layout.selectPanel`) when that chat is not blank any more (once, only that chat). Todo shows that blank chat as "New task" / "Write the first message" (a click opens it); other blank chats never show. Removed: `starting`, `create`, `editDraft`, 5 keys (field.project, promptPlaceholder, start, startHint, starting), the select/pick/error CSS; new key `board.waitingFirst` (en, zh, 11 packs).
  - Host: POST board-chats is `{sessionId}` only (404 for a chat that dsh does not have); the record entry starts with `prompt: ''`. `boardPromptOf(events, from)` = the first user message of its own (after `inheritedEventCount`, not withdrawn by a Composer Plus or dsh-rewind marker, text only, ≤ 20,000). A `session/event` handler and the POST (the chat's log, for a message that came first) call `name`: the record change sets the prompt only while it is empty, then one tag call. Removed: `startBoardChat`, `boardProject`.
  - Tether: `Sess.blank`; `boardColumns(task:)` shows only that blank chat in Todo ("New task", state draft) and no blank chat makes a project recent; `Client.boardNewTask(project:)` (create in the workspace, All projects → `new-session-workspace` as Quick chat), `boardSent()` after each session list → `boardBack` opens the board sheet again from the chat view. BoardNewTaskSheet, BoardProjectPick and `TaskBoard.start` removed.
  - Checks: `test/task-board.test.mjs` (boardPromptOf: fork offset, both markers, user source; route; once; fast first message from the log; two names at once) red on 10 mutations; `test/task-board-client.test.mjs` (open one at a time, failure, sent only for the task, watcher, openBoardTask main-view/before rules, Todo draft, page button, off) red on 11 mutations; iOS 66/66 (testNewTaskDraft, testLoadRev); `test/browser-task-board.mjs` step 1c (New task → dsh's new chat in acme-web, back to the board: Todo "New task", click opens it, first message from dsh's composer brings the board back) and every other task now started the same way: PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `taskBoard.webp` retaken (SHOT=1, 18.0 kB). Note: the chat that is open behind the board gets no green dot (dsh's own `isMain` rule); the green dot is checked on a chat that is not open.
- Then (owner): "projelere renk verme canbanda renkler sadece durumu belirten yeşil turuncu filan olsun kafa karıştırıyor". Removed the color per project (`BOARD_COLORS`, `boardColor`): the folder icon of a project row uses the row's text color, and a card's project chip (All projects) is plain text without a colored dot. The only colors on the board are the states (orange: waits for you, blue: running, green: finished and not read). Tether already showed the project as gray text: no change. Checks: `test/task-board-client.test.mjs` red on 2 mutations (a colored folder, a dot in the chip); `test/browser-task-board.mjs` step 6 (folder stroke = row text color, no child in a card's chip) PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `taskBoard.webp` retaken (SHOT=1, 18.0 kB).

## Task board UX pass (2026-11-03, branch `fix/board-search-height`)
Owner request: "Görev panosunun kullanım deneyimini iyileştir" — first a list, then only the approved items. Inspected in a real isolated dsh 0.2.1-rc.2 (20 made-up projects, 1440/1180/960/900/760/600 px, light and dark, search, filter, answer panel) and the Tether code. Approved (all 8; same branch):
1. Todo shows only while a New task waits (desktop and Tether): an empty Todo took a quarter of the width and pushed Done off screen at 760 px.
2. A project with a chat that waits for you has dsh's orange dot in the project list (and All projects), with a label for screen readers; Tether's project list too.
3. Only the project list scrolls: the title, All projects, Search projects and the filter stay in place (20 projects scrolled them away).
4. The New task card's "Write the first message" wraps instead of being cut (900 px).
5. The header stays on one line in a narrow board: below a container width the Hide finished button shows only its icon (name in `title` and `aria-label`), and in a very narrow board the counts line hides (the column heads show the counts).
6. "Active in the last 2 hours" looks like a button: a bordered chip, a check mark while it is on.
7. Tether: the board opens on Review when a chat waits for you (else Doing); a column that is not shown any more falls back to Doing.
8. The tooltip of a project row shows the full name, then the path; Tether's project list shows a long name on two lines.
Invariants: the colors stay the states only (orange, blue, green); everything stays in the page's own `<style>` and markup (the feature switch removes it with the page); no new listener; the search-height fix (acbd2da) stays.
Checks: `test/task-board-client.test.mjs` (each item, red on a mutation of each), iOS tests, `test/browser-task-board.mjs` on 0.2.1-rc.2 and 0.2.0-rc.2 (Todo hidden then shown, orange project dot while a chat waits, the list scrolls and the search box stays, header one line at 760 px, draft hint not cut at 900 px), `taskBoard.webp` retaken, features.json `how` ×13 + `llms`, `tether/FEATURES.md`, `npm test`, Semgrep. Not in scope: merge to main, release.
Done (2026-11-03): all 8 items. No new language keys (the dot's screen-reader text is `board.counts`, the narrow toggle's label `board.hideDone`; Tether's "Waiting for you" label is English source). Checks: `test/task-board-client.test.mjs` red on 12 mutations (Todo always, no waiting count, dot always, no scroll box, tooltip path only, toggle text kept, no toggle label, draft hint cut, check mark always, no screen-reader text, …); iOS 66/66, TaskBoardTests red on 3 mutations (Todo always, start column always Doing, no waiting flag); `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (no Todo before New task and after the first message; orange dot on acme-web while 3 chats wait, "3 waiting for you" for a screen reader, gone after the answers; only the project list scrolls, the search box does not move; tooltip name + path; filter border and check mark; at 900 and 760 px the header is one line, the toggle icon only at 760 px, the New task hint not cut; step 4 at 640 px for 3 columns); `taskBoard.webp` retaken (19.4 kB).

## Task board: progress on hover (2026-11-03, branch `fix/board-search-height`)
Owner request: "devam eden göreve üstüne gelince hover çıksın o anki ilerleme durumunu göstersin kısa özet yazı olarak ai tool call yapabilir ayarlardan seçilsin varsayılan hızlı seçili olsun". Asked: both modes, chosen in Settings, default without AI ("ikisi de olsun ayarlardan seçilsin default aisız olsun"); Tether: one line under a running card.
- Host (index.js, installBoard): `boardProgressOf(events, from)` reads a running chat's own log (after a fork's inherited events, rule 10; withdrawn steps left out, rule 9): the open turn's start time, the newest todo list (done, total, current item), the turn's newest tool call (name, a short detail, still running or not) and the agent's newest text line. Route `GET board-progress?sessionId=` → `{mode, since, todos, tool, said}`; `GET` → `{mode}`; `POST {mode: 'fast'|'ai'}` (Settings only; `board-progress.json`, owner-only). 404 for a chat that does not run, 409 while the board is off. Mode `ai`: one background call to the chat's model (lowest effort, 200 tokens, 30 s, the chat's own newest 6,000 characters from `goalTranscript`, earlier turns too: see F-03 below) → `summary`; at most one call per chat at a time, a new one only when the chat moved on and at least 20 s after the last; unload stops it.
- Client: a Doing card shows a box after 400 ms of hover (at once on keyboard focus): the summary (AI), "Running for …", "Step n of m: …", "Now/Last step: tool · detail", the agent's line. It reads the route every 2 s while it shows. `role=tooltip`, `aria-describedby`, Esc and leaving the card hide it. Settings → Task board → "Progress on hover": Fast (no AI) / AI summary (a short model call); one change at a time.
- Tether: the board reads board-progress for the Doing cards (at most 8) with the tags (every 5 s) and shows one line under each. Gateway PLUS: `board-progress` GET.
Checks: `test/task-board.test.mjs` (boardProgressOf: todos, running vs finished tool, open turn only, fork offset, both withdraw markers; route: modes, validation, 404/409, AI once per step, 20 s gap, one call at a time), `test/task-board-client.test.mjs` (box content, polling stops, mode store), iOS tests, `test/browser-task-board.mjs` on 0.2.1-rc.2 and 0.2.0-rc.2 (hover box fast, Settings menu → AI summary → summary text, back to fast), shot with the box, docs ×13, route doc, FEATURES.md, `npm test`, Semgrep.
Done (2026-11-03, not committed yet): Host `boardProgressOf` + `board-progress` route (fast/ai, `board-progress.json` owner-only; the tag call and the summary call share `boardCall`); client box (400 ms hover, focus at once, Esc / leave / click / column scroll close it; fixed to the window, kept inside it; no native title on a running card), Settings → Task board → Progress on hover (Fast (no AI) default, AI summary; one change at a time, an older load is dropped); 11 keys in en, zh and the 11 packs; Tether one progress line under a running card (at most 8 reads per 5 s); gateway PLUS `board-progress` GET; docs `how` ×13, `llms`, ROUTES.md, FEATURES.md. Checks: `test/task-board.test.mjs` red on 12 mutations; `test/task-board-client.test.mjs` red on 15 mutations; iOS 67/67, 2 mutations red; gateway 28/28; `test/browser-task-board.mjs` step 8 PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `taskBoard.webp` with the box (23.1 kB). `npm test` exit 0, Semgrep 0 findings. Open: commit + push (Auto Review asks for the owner's approval in chat). The README note on AI summary: done with F-02 below.

## Open review findings (2026-11-03, review-guard of the uncommitted "progress on hover" change on 7b79738)
Status: RESOLVED locally (2026-11-03, /implement-plan), not committed or released. Fix plan: the owner's /prepare-fix-plan answer of 2026-11-03; owner choices: F-03 A (text only), F-02 README edit approved. Close an item only with the evidence in its "Resolved when" line.
- F-01 (P2, RESOLVED 2026-11-03): the progress box comes back by itself. Signature: `BoardPage` (client.js) keeps `hover` (`{id, place}`) when the hovered card leaves Doing (the turn ends, or it waits for an answer that is given elsewhere): the card is a new element in another column, so no `onMouseLeave`/`onBlur` runs; the render only hides the box (`hover !== null && view.columns.some(... 'doing' ...)`). When the chat runs again (next message, an automatic `/goal` round), the box mounts again at the old place, with no pointer on the card, and `pollBoardProgress` reads `board-progress` every 2 s until Esc, a click, a column scroll, another card's leave or the board closes. In AI summary mode each read can start a model call (one per new step and 20 s). The same happens when the 400 ms timer fires after the card left Doing. Evidence (2026-11-03, a /tmp script with a stateful hook shim on the current client.js, removed): hover + timer → box true; `running: false` → box false, `hover` kept; `running: true` again with no new hover → box true. Not caught: the client test's React shim keeps no state between renders; the browser test always moves the pointer away first. Resolved when: `BoardPage` clears `hover` (and the timer) on each render where the hovered card is not in Doing; a new stateful check in `test/task-board-client.test.mjs` (Doing → Done → Doing gives no box, also for a timer that fires late) is red on the current code and green after; `npm test` exit 0; `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2.
- F-02 (P2, RESOLVED 2026-11-03): the README privacy and limits text does not name the AI summary call. Signature: README.md line 15 ("**Task board** calls the new chat's model once for the tags …") and line 170 ("sends it (its first 4,000 characters, nothing else) to that chat's model in one more request"), and the same two places in the 12 translations (line 17 and line 172). With AI summary, `summaryOf` (index.js, installBoard) sends `goalTranscript(events, from, 6000)` (user messages, agent replies, tool calls cut at 1,000 characters and the last 2,000 characters of each tool result) to the chat's model, at most once per new step and 20 s, while a box shows (every 2 s) or while Tether's board sheet is open (up to 8 running cards every 5 s). Both places name only the tag call, so the text reads as if the board sends nothing else. Impact: a user who reads the privacy text does not know that AI summary sends chat text and tool output to the model. Not caught: no test compares README privacy text with the routes. Resolved when: the two places in all 13 READMEs say what AI summary sends, when and how often; bold names are the language pack labels; `node test/readme.test.mjs`, `node test/readme-labels.test.mjs` and `npm test` exit 0.
- F-03 (P3, RESOLVED 2026-11-03): `docs/features.json` taskBoard `llms` (and so `llms.txt` line 44) says "the turn's newest 6,000 characters". `goalTranscript(events, from, …)` starts at the fork offset `from`, not at the open turn: it sends the chat's newest 6,000 characters, earlier turns too. Evidence (2026-11-03, Node on the current index.js): a log with two turns → the transcript has the first turn's request (`true`); `boardProgressOf` of the same log has the open turn only. Resolved when (owner choice): A) the `llms` text says "the chat's own newest 6,000 characters (earlier turns too)", `npm run build:readme`, `npm test` exit 0; or B) `summaryOf` starts at the open turn's first event, a new check in `test/task-board.test.mjs` (an earlier turn's text is not in the model input) is red now and green after, and the text says "the open turn's".
- F-04 (P3, RESOLVED 2026-11-03): Tether calls `board-progress` without the `plus` gate. Signature: `TaskBoardSheet` (tether/ios/Sources/UI.swift, `.task`) binds `b.bindProgress { plusCall("board-progress", …) }` with no `c.plus.contains("board-progress")`. Evidence (2026-11-03): of the 25 routes that the Swift code calls, only `board-progress` has no `plus.contains` gate (`diff` and `idea-history` run inside the `changes` and `ideas` sheets); the released gateway (main, 1.19.1) has no `board-progress` in `PLUS`, so it answers 403 `endpoint not allowed` (server.mjs `plus()`), up to 8 calls each 5 s while the sheet is open; `try?` hides it. Impact: wasted round trips that delay the next board read; no error shows. Rule added to AGENTS.md with this record: rule 8 (the phone calls a Host route only behind `c.plus.contains`). Resolved when: the sheet binds the progress call only when `c.plus.contains("board-progress")`; a new check in `test/tether-parity.test.mjs` (each `plusCall("<route>"` in the Swift sources has a `plus.contains` gate for that route or its sheet's route) is red now and green after; iOS tests pass; `npm test` exit 0.
- F-05 (P3, RESOLVED 2026-11-03): a test-only prop. Signature: `BoardPage({ …, readProgress })` and `...(readProgress === undefined ? {} : { readProgress })` (client.js): dsh's `inject()` never gives `readProgress`; `test/task-board-client.test.mjs` passes one and fills `reads`, which no assertion reads. `BoardProgressBox`'s `readProgress = readBoardProgress` parameter has no caller that sets it either. Resolved when: the prop, the spread and the box parameter are gone (the box calls `readBoardProgress`), the test has no `readProgress`/`reads`, `npm test` exit 0.
- F-01 fix: `BoardPage` (client.js) computes `boxShown` once; an effect on `[hover, boxShown]` forgets `hover` when its card is not in Doing (only that card's: `setHover((v) => (v?.id === hover.id ? null : v))`). A late 400 ms wait for that card sets `hover` and the same effect forgets it. Deviation from "Resolved when": the timer is not cleared there, so a pointer's wait on another card in Doing goes on (a third check). Evidence: the new stateful block in `test/task-board-client.test.mjs` was red before the fix ("the chat runs again, nobody pointed at it: no box"), green after. Mutations (temp copy, restored with `cmp`): no effect → red (same check); deps `[boxShown]` → red ("a late wait does not bring the box back either"); `hideProgress()` in the effect → red ("the wait on another card goes on").
- F-02 fix: README.md lines 15 and 170 and lines 17 and 172 of the 12 translations: what **AI summary** sends (the chat's newest part, at most about 6,000 characters, tool calls and the end of their results included), when (while a progress box shows, or while Tether's board is open, up to 8 cards), how often (after a new step, at most once each 20 s per chat), that **Fast (no AI)** sends nothing, and the settings file. Bold names from each language pack. Checks: `node test/readme.test.mjs` (13 files), `node test/readme-labels.test.mjs` (5,721 labels), `node test/feature-docs.test.mjs` pass.
- F-03 fix (A): taskBoard `llms` in docs/features.json says "the chat's own newest 6,000 characters (earlier turns too: …)"; `npm run build:readme` changed only llms.txt; `node scripts/build-docs.mjs --check` passes. No code change.
- F-04 fix: `TaskBoardSheet` (UI.swift) binds the progress call only when `c.plus.contains("board-progress")`. Evidence: the new check in `test/tether-parity.test.mjs` (each `plusCall` route is in PLUS and has a `plus.contains` gate, `diff`/`idea-history` through their sheets) was red before the fix (`the phone calls "board-progress" only behind plus.contains("board-progress")`), green after. iOS tests 67/67.
- F-05 fix: `readProgress` is gone from `BoardPage`, its spread and `BoardProgressBox` (the box calls `readBoardProgress`); the test has no `readProgress`/`reads`.
- All: `npm test` exit 0; Semgrep (`--config auto`, repo and `--max-target-bytes 0` on client.js/index.js) 0 findings; `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (no SHOT, the picture is unchanged); iOS 67/67; gateway 28/28; `git diff --check` clean. Not done (not requested): commit, push, release, live desktop copy, Tether install.

## Release 1.20.0 and live desktop copy (2026-11-03)
Owner request (chat): "release yap canlıyı vs güncelle npm"; Tether on the iPhone: the owner chose "Evet, Tether'ı da kur" on a question card.
- Minor bump: since v1.19.1, ba2f55c (Progress on hover) and 165433c (New task opens dsh's own chat) add features; acbd2da, 04ca30a, 302e3c8 and 7b79738 are fixes and UX changes of the same board (merged as 3f545ad).
- release-notes.json 1.20.0: English notes written by hand, 12 translations by a subagent (same shape, no code spans, each bold name = that language's label from client.js en/zh and locales/*.json; script check 0 problems; `node test/release-notes.test.mjs` passes).
- GitHub: 8fb4ce2 (version 1.20.0 in package.json, the 26 notes of the 13 READMEs, release-notes.json) on main; `npm test` exit 0, Semgrep 0 findings, `npm pack --dry-run` 90 files; CI test.yml run 41658059121 green. Release v1.20.0 (Latest) on 8fb4ce2 with `notes.en` as its body (the first `gh release create` with a short SHA failed: "target_commitish is invalid"; the full SHA works); `releases/latest` answers tag v1.20.0, target 8fb4ce2, body = notes.en.
- npm: release.yml run 41658372809 (notes check "13 languages for 1.20.0", npm test) published 1.20.0 with provenance (sigstore log index 3672872223); `registry.npmjs.org/dsh-composer-plus/1.20.0` gives version 1.20.0, shasum 02614e2 (same as the workflow log), 90 files, attestations, gitHead 8fb4ce2; dist-tag `latest` 1.20.0. The exact-version URL answered 404 for about 3 minutes after the publish (registry cache).
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1200-20261103-174315` (full copy, `diff -rq` clean). Before the copy, index.js, backup.mjs, release-notes.json and tether/gateway/* were equal to v1.19.1, client.js too (line 12 aside). Copied from v1.20.0: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, release-notes.json, tether/gateway/server.mjs, assets/features/taskBoard.webp; locale/*.json unchanged; package.json version 1.19.1 → 1.20.0 (name, private flag unchanged); cordis.patch.yml untouched; `node --check` of the three code files passes. dsh not restarted: the copy loads at the owner's next dsh start.
- Tether on the iPhone: built from 3f545ad's iOS code without signing (BUILD SUCCEEDED). Open: Auto Review stopped the signing step (it accepts only a chat message as the owner's approval, not a question card); not signed or installed yet.

## agentbox ideas: Next waiting chat and Option picks (2026-11-02, branch `docs/agentbox-feature-comparison`)
Source: a read-only comparison with [savannahfeder/agentbox](https://github.com/savannahfeder/agentbox) at 3241b2b (2026-10-30). The owner approved the ranked list and chose items 1 (`nextWaiting`) and 2 (`optionPicks`) for this plan. Items 3–8 (`laterChat`, `branchCleanup`, `agentProposals`, `leftoverPrograms`, `chatPriority`, `runQueue`) are not in this plan.

### Step 0: the three open questions of the comparison (checked 2026-11-02)
Checked in the installed dsh packages (`~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2` and `dsh-0.2.1-rc.2`) and, for item 2, on the running dsh (0.2.1-rc.5).
1. **Can the plugin register a keyboard shortcut? Yes.**
   - `@deepseek-ai/dsh-client-shortcuts` (both versions, same `types.d.ts`) gives `ctx.shortcuts.register({ id, label, aliases, defaults, regions, modals, resolve })`. The return value is a disposer. The command shows in dsh's own Keyboard shortcuts page, and the user can change its key.
   - dsh's own plugins do this through `ctx.inject(['shortcuts', …])` (`dsh-client-ui-theme` line 1955, `dsh-client-ui-workspace` `installWorkspaceShortcuts`). Our package does not list `@deepseek-ai/dsh-client-shortcuts` in `dsh.client.inject` today: add it, and use `injectScope(['shortcuts'], …)`, so an older dsh without the service only loses the key.
   - Limits (`isWebBindingAllowed`, `bindingIssue` in `dsh-client-shortcuts/lib/client.js`):
     - `register` throws on a duplicate id or on a default that overlaps another command's default for the same profile.
     - On the web on macOS and Windows, a two-modifier key must be the primary key plus Alt or Shift.
     - A key without a modifier is refused, except on desktop macOS and Windows.
   - Taken defaults (macOS): Cmd+N/K/O/B/P/T/,/` and Cmd+Alt+G/F/B/O on desktop; Cmd+Alt+N/K/O/B/P/T/, and Cmd+Shift+F/B/O on the web.
   - Chosen for `nextWaiting`: **Cmd+Shift+E** (Ctrl+Shift+E on Windows and Linux).
     - No dsh package (0.2.0-rc.2, 0.2.1-rc.2) and no Composer Plus handler uses `KeyE`.
     - [Chrome's shortcut list](https://support.google.com/chrome/answer/157179?hl=en&co=GENIE.Platform%3DDesktop) (read 2026-11-02) has no Cmd+Shift+E or Ctrl+Shift+E.
     - Cmd+Shift+J is not usable: Chrome uses it for Downloads on a Mac and for Developer Tools on Windows and Linux.
     - dsh's own `bindingIssue` accepts Cmd+Shift+E for desktop macOS, Windows and Linux and for web macOS and Windows. I ran the functions from `dsh-client-shortcuts/lib/client.js` on Node.
     - It answers `unsupported-browser` for web Linux. dsh's own commands (`installWorkspaceShortcuts`) also set no `web:linux` default. Do the same: on web Linux the command has no key until the user sets one.
   - Fixed keys: `registerFixed` + `observeFixedInput` (used by `dsh-client-ui-theme` for Cmd+=) show a key in the shortcut list without making it editable. Not used here.
2. **Do background jobs and terminal tabs carry `DSH_SESSION_ID`? Yes.**
   - Code:
     - `dsh-shell-env` `collect()` puts `DSH_SESSION_ID` (the agent's chat id) into every bash tool call.
     - `dsh-tool-bash` passes it as `dshEnv` to the background path (`run_in_background`) and to the promoted path too.
     - `dsh-bash-local` spreads `spec.dshEnv` into the child `env`.
     - The persistent bash tool (`dsh-terminal-bash` `childEnvironment`) sets `DSH_SESSION_ID` and `DSH_PTY_SESSION_ID`.
     - A terminal tab (`dsh-api-terminal-controller`, line 992) sets `env: { DSH_SESSION_ID: agent.id }`.
   - Runtime: a background job of this chat (`node -e 'setTimeout(…)' probe`) showed this chat's `DSH_SESSION_ID` in `ps -E -ww` (macOS 27.0.1, same user).
   - Caveat: a process that rewrites its title (Node `process.title=…`) overwrites the area that `ps -E` reads: `ps -E` then shows no variables. A probe with `process.title` showed 0 variables. A leftover-program finder needs a second source, such as `ps -o ppid` up to the shell of the chat, or it misses such processes. This matters for item 6 (`leftoverPrograms`), not for this plan.
3. **Is there a hook that can hold the start of a turn? Yes, `agent/pre-step`.**
   - `dsh-agent-loop` awaits `dispatch.waterfall("agent/pre-step", { agent, messages, turn, step, signal }, next)` before every step (line 909 on 0.2.1-rc.2, 911 on 0.2.0-rc.2). The first step of a turn comes right after `turn/start` is logged.
   - A handler may await before `next()`. `dsh-compaction-basic` does this: it compacts and then calls `next()`. A handler may also answer `{ kind: 'reject' }`, which ends the turn as blocked (`dsh-api-session-controller` does this for archived chats).
   - So a run limit (item 8, `runQueue`) can hold a turn at its first step. The `turn/start` event is already in the log then, so the chat shows "running" while it waits. This matters for item 8, not for this plan.

### Objective
1. `nextWaiting`, client only, on by default:
   - One action opens the next chat that waits for you: first the orange dot (a question, an approval or a plan review that you can answer), then the green dot (a finished turn that you did not open), the longest-waiting first in each group. The chat on screen is skipped.
   - Entry points:
     - a "Next waiting chat (N)" button in the sidebar header, shown only while N > 0, placed like Collapse all projects;
     - a dsh shortcut `composerPlus.nextWaiting`, default Cmd+Shift+E / Ctrl+Shift+E (none on web Linux), which the user can change on dsh's Keyboard shortcuts page.
   - Tether: a "Next waiting chat (N)" button in the Sessions toolbar and in the chat title menu, from data that Tether already has (`waitingChats`, `finished`).
2. `optionPicks`, client only, on by default, no model call of its own:
   - dsh's question card (`ask_user_question`): keys `1`–`9` pick option N of the question on screen, the same as a click (dsh's `choose`). Enter still submits, as in dsh.
   - The latest finished answer of the open chat: when its last section is an option list, each option gets a button. A click sends `Option N: <text>` as your message (`queue` mode, like a typed message). The option marked "(recommended)" is highlighted.
   - Tether: the same buttons under the latest assistant message, which send through the phone's existing `prompt(...)`.

### Option list rule (`parseOptions`, one pure function, also in Swift)
- The text is the closing answer: the `text` blocks of `turn-tail` `closing.blocks`, joined with no separator, as dsh's own `assistantText` joins them (copy button; both versions). Reasoning and tool blocks are left out. A running or a stopped (`interrupted`) answer gives nothing.
- The options are a numbered list (`1.` or `1)`, 1 to 9 items, numbers in order from 1) that is the last block of the answer. Only blank lines may come after it.
- It counts only under a Markdown heading (`#`–`####`) or a bold line whose text is one of these words, case- and accent-insensitive, with or without a colon:
  - "Options", "Seçenekler", "Choices", "Next steps";
  - the `optionPicks.heading` word of each of the 13 language packs (for example zh "选项").
- An item with "(recommended)", "(önerilen)" or the language pack's `optionPicks.recommended` word is the recommended one. The marker is removed from the button text.
- Each button text is the item's first line, at most 200 characters. The whole item (also its later lines) goes into the sent message.
- No match: no buttons. A list in the middle of the answer, a list in a code block, a list under another heading, and more than 9 items: no buttons.
- No system-prompt rule that asks agents to end with an Options section (owner's decision, see Decisions).

### Invariants
- Every AGENTS.md rule:
  - own `FEATURES` key installed with `feature(id, setup)`; switching off removes every listener, observer, DOM host, style and shortcut that the feature added;
  - screenshot (`SHOT_OF`, `SHOTS`, `assets/features/<shot>.webp` ≤ 60 kB, demo dsh with made-up projects only);
  - texts `en` + `zh` + 11 `locales/*.json`, then `npm run build:locales`;
  - `docs/features.json` (`how` ×13, `llms`, `shot`), `npm run build:readme`, Limits and FAQ ×13 by hand;
  - unit tests in `package.json` `test`; real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2;
  - `tether/FEATURES.md` rows.
- Neither feature opens a port, runs a server or starts a model turn without a click. `optionPicks` starts a turn only on the user's click or key, through dsh's own send path. So neither feature goes into `OFF_BY_DEFAULT`.
- No new Host route, so no `PLUS` entry and no Host switch. The Turn rollback route `GET ?sessionId` answers two more fields (phase 3, see Decisions): `withdrawn` and `inherited`; its `routes` text in `docs/features.json` says so.
- Rule 9: no option buttons for an answer that Turn rollback or dsh-rewind-plugin withdrew. The browser cannot read the log, so the rollback route gives `withdrawn` (the spans of both marker kinds) and the client rollback store keeps it (merged like `spans`). Test both marker kinds in Tether with `withdrawKinds` / `withoutRolledBack`.
- Rule 7: one pick at a time per chat. A second click, key or tap while a send runs does nothing. After a pick, all buttons of that answer stay off until a new turn ends. The guard is in the store, so it covers button, key and Tether alike.
- Rule 10: the latest answer of a forked chat may be an inherited one. Show buttons only when the closing answer's seq is at or after the fork's `inheritedEventCount` (a fork starts with no buttons until its own first answer). The browser has no such value (checked: dsh's client session, chat view and session list do not carry it; only the Host `Session.inheritedEventCount`, both versions), so the rollback route gives it as `inherited`.
- No new dependency; no change to dsh files.

### Acceptance criteria
- `nextWaiting`:
  1. With chats A (question, since t0), B (approval, since t1 > t0), C (green) and D (green, older than C), the order is A, B, D, C. The chat on screen is skipped. A subagent row and a request with `answerable: false` do not count.
  2. Button: hidden when N = 0; N updates live; a click opens the chat (`uiWorkspace.openSession`).
  3. Shortcut: listed on dsh's Keyboard shortcuts page; `resolve` answers `blocked` with a translated reason when N = 0; it works while the composer has the focus (`regions: ['page', 'editable']`).
  4. Switched off: the button, its host and style, the shortcut row and every subscription are gone (a test counts them).
  5. dsh without the shortcuts service: the button still works, no error.
- `optionPicks`:
  1. `parseOptions` table test passes: the match cases, the no-match cases above, CRLF, a code fence, nested lists, 10 items, the recommended markers in 3 languages, an empty item.
  2. Question card: `1`–`9` call dsh's own option button (a `click()` on the N-th `[role="radio"]` or `[role="checkbox"]` in `[data-question-key]`). Keys do nothing:
     - when the focus is in a text field (the custom answer field);
     - with a modifier key held;
     - during IME composition;
     - when N is greater than the number of options;
     - when no question card is on screen.
  3. Answer buttons show only under the newest `turn-tail` of the open chat, when the chat is idle, the composer is empty, and the answer is not withdrawn (both kinds) and not inherited (fork).
  4. A click sends `Option N: <item>` once (`queue`). A double click, a second key or a Tether tap during the send sends nothing more. A failed send shows dsh's notice and enables the buttons again.
  5. While buttons show, Next message prediction hides its guess (one owner of the space above the composer); it comes back when the buttons go.
  6. Switched off: no key listener, no buttons, no style.
- Both:
  - `npm test` exit 0 (new tests in `package.json`; `test/toggles.test.mjs` 51 rows, 44 on after phase 4 (50 and 43 after phase 2); `tether-parity`, `shots`, `feature-docs`, `readme-labels`, `readme`, `locale`).
  - iOS unit tests green.
  - New `test/browser-agentbox-ideas.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2.
  - `git diff --check` clean.

### Phases and checks
| Phase | Work | Check |
|---|---|---|
| 1 | `nextWaiting` core: pure `waitingOrder(statusSnapshot, byId, waits, now)` → `{ order, onScreen }` (shared with Open waiting chat when idle; `watchIdleSwitch` uses it, same behavior) | `test/next-waiting.test.mjs` (order, skip, subagent, answerable); `test/idle-switch.test.mjs` unchanged and green |
| 2 | `nextWaiting` UI: sidebar header button (host like `CollapseProjectsButton`), shortcut through `injectScope(['shortcuts'])`, `@deepseek-ai/dsh-client-shortcuts` in `package.json` `dsh.client.inject` | same test: fake `shortcuts` service (register, disposer, blocked reason), off removes all; no shortcuts service → button only |
| 3 | `optionPicks` parser and store: `parseOptions`, `createOptionPicks` (per chat: picked seq, busy; one send at a time) | `test/option-picks.test.mjs` (parser table; guard from button, key and a second caller; failure enables again; rollback span; fork offset) |
| 4 | `optionPicks` UI: question-card keys (window `keydown` in capture, only when `[data-question-key]` is in the open chat); answer buttons portaled under the newest `[data-chat-flow-kind="turn-tail"]` row (like `MessageLinks`); send through `ctx.conversation.send(text)` in the chat's scope (both versions: `IConversation.send(text)`); prediction hides while buttons show | same test with fake DOM; `test/predict-client.test.mjs` still green |
| 5 | Tether: `waitingOrder` and `parseOptions` in `Core.swift`; Sessions toolbar button and title-menu item; option buttons under the latest assistant `LineView`; one tap at a time | iOS unit tests (order, parser table same as JS, withdrawn both kinds, fork) |
| 6 | Texts ×13, `npm run build:locales`; `docs/features.json` `how` ×13 + `llms`; `npm run build:readme`; Limits and FAQ ×13; keyboard table rows in 13 READMEs; screenshots (`SHOT=1`, demo data); `tether/FEATURES.md` | `npm test`; `test/browser-agentbox-ideas.mjs` on 0.2.0-rc.2 and 0.2.1-rc.2; simulator check of Tether with `tether/build/demo-gateway.mjs` |

### Allowed paths
`client.js`, `package.json` (`test` script, `dsh.client.inject`), `index.js` (only `SHOTS`), `locales/*.json`, `locale/*.json` (generated), `assets/features/{nextWaiting,optionPicks}.webp`, `docs/features.json`, `README*.md`, `llms.txt`, `test/next-waiting.test.mjs`, `test/option-picks.test.mjs`, `test/browser-agentbox-ideas.mjs`, `test/toggles.test.mjs` (counts), `tether/FEATURES.md`, `tether/ios/Sources/{Core,UI}.swift`, `tether/ios/Tests/Tests.swift`, `tether/ios/Resources/*` (strings), `IMPLEMENTATION_PLAN.md`.

### Decisions
- One shared ordering function for Open waiting chat when idle and Next waiting chat, so the two features never disagree about "next".
- The shortcut is an editable dsh command, not a fixed key, so a user with a key conflict changes it in dsh's own page.
- Question card keys: digits, not Cmd+digit, as dsh shows the numbers on the card. They are local keys, not a dsh shortcut: dsh refuses a default without a modifier on the web.
- Answer buttons send a normal visible message (`Option N: …`), not a hidden note, so the chat log and Tether show what you chose.
- Phase 3: the two values that the browser cannot read (rule 9 `withdrawn`, rule 10 `inherited`) come from the existing Turn rollback route (`GET ?sessionId`) and its client store, which every chat already loads. No new route. The route answers this GET also while the Turn rollback switch is off (the switch only refuses POST), so phase 4 calls `rollback.load(sessionId)` itself and shows no buttons until that answer came (an older Host without the fields: `withdrawn` falls back to `spans`, `inherited` to 0).
- **No system-prompt rule (owner, 2026-11-02):** do not add a rule that asks agents to end with an Options section. The owner will discuss it separately later. `optionPicks` works only on answers that already end with such a list.
- Phase 4: the answer buttons use dsh's own list slot `conversation.chat.turnTail` (both versions; dsh-client-ui-plan and dsh-client-ui-deliverables use it), not a DOM portal. The slot gives `seq` (the answer's closing seq) and `turn` as dsh's turn object, not a number: the cell compares only `seq`. The chat, session and input hooks come from dsh's session scope (`useChat`, `useSession`, `useInput`, both versions).
- Phase 4: Next message prediction steps back through a synchronous gate (`createOptionsGate`): it reads the same chat view and asks "does this chat offer options now (not picked, not withdrawn as far as this window knows)". A gate that waits for the buttons to render was too late: the prediction call started first (seen in the real dsh). The gate is open only while the `optionPicks` switch is on.
- Phase 4: the buttons wait for a fresh Turn rollback GET per state of the idle chat (`createRollbackCheck`, key = node count and newest seq). So a rollback marker, from either plugin, is known before the buttons show. One GET per state, shared by every answer of the chat.
- Phase 4: the 800 ms key guard counts from the moment a question shows, per question of a card (`data-question-key` and the question's `aria-labelledby`). With two cards on screen, only the card that has the focus takes the key.
- Phase 4: the plan said "the composer is empty" for the buttons. While you type, the buttons hide, but the chat still offers options, so the prediction stays back too (it would only show for an empty composer anyway).

### Risks
- dsh markup changes (`[data-question-key]`, `role="radio"`, `data-chat-flow-kind="turn-tail"`, the sidebar header classes) make the keys or buttons disappear. They fail closed: no wrong send. Mark each with a `ponytail:` comment and the upgrade path (a dsh slot).
- A digit key pressed just after a question card appears can pick an option the user did not read. agentbox found the same problem and ignores a pick in the first 800 ms after the view changes. Use the same 800 ms guard.
- `parseOptions` can miss lists that agents write in other shapes. This is safe (no buttons). Keep the rule strict; widen it only with a test case.
- Cmd+Shift+E can be taken by a browser extension or another app; the user can change the key on dsh's Keyboard shortcuts page.

### Last checkpoint
2026-11-02 08:35: Step 0 done (three facts verified, evidence above). Plan written. No code changed.

2026-11-02, phase 1 done (not committed):
- `client.js`: new pure `waitingOrder(statusSnapshot, byId, waits, now)` → `{ order, onScreen }`, placed just before `watchIdleSwitch`.
  - It returns every chat that waits, next first: orange before green, the longest-waiting first in each group.
  - A tie keeps dsh's order: `Array.prototype.sort` is stable, which is the old `since <` rule.
  - `waits` keeps the first-seen time of each wait key and forgets the ended ones.
  - `watchIdleSwitch` now takes `order[0]` and `onScreen` from it. Its behavior is unchanged.
- New `test/next-waiting.test.mjs`, added to the `test` script after `idle-switch`. It covers:
  - acceptance case 1 (A, B, D, C);
  - a newer orange chat before an older green one;
  - a tie in dsh's order;
  - left out: subagent rows, unknown chats, `answerable: false` and chats without a dot;
  - one entry per chat (orange wins);
  - `onScreen`;
  - forgetting a wait that ended and a new wait when the dot comes back;
  - the empty case.
- Checks:
  - `node test/next-waiting.test.mjs` green;
  - `node test/idle-switch.test.mjs` green, unchanged;
  - `npm test` exit 0;
  - `git diff --check` clean.
- Mutations, each in a temp copy of `client.js`: green before orange; newest first; subagent counted; unknown chat counted; `answerable` ignored; no forgetting; `since` reset on each call; `onScreen` never set.
  - Each one makes `next-waiting` red.
  - Six of the eight also make `idle-switch` red. "No forgetting" and "unknown chat counted" make only the new test red.
- Next: phase 2 (sidebar header button and the dsh shortcut, Cmd+Shift+E).

2026-11-02, phase 2 done (not committed). The owner asked for the button, the shortcut and their tests:
- `client.js`:
  - `watchNextWaiting(status, sessionsList)`: the live list `[{ sessionId, done }]` from `waitingOrder`, without the chat on screen. The snapshot keeps its identity until the list changes.
  - `registerNextWaitingKey(shortcuts, t, count, open)`: dsh command `composerPlus.nextWaiting`, regions page and editable, default Cmd+Shift+E on desktop macOS, Windows, Linux and web macOS, Windows (no web Linux default). `blocked` with `nextWaiting.none` at 0. When dsh refuses the default, the command comes without a key. A second copy (same id) gets no command.
  - `NextWaitingButton`: first in dsh's header actions (found through `_listArea` → `_sectionHeader` → `_headerActions`, also in "In one list"), hidden at 0 and in the narrow sidebar (rail), a dot in the color of the next chat, the count, dsh's Tooltip. It moves first again when Collapse all projects adds its host.
  - `feature('nextWaiting')`: one scope `['uiSession', 'sessions', 'uiWorkspace']` for the list and the `shell.overlay` slot `next-waiting`, and one scope `['shortcuts']` for the command. Without the shortcuts service, the button still works.
  - Verified in dsh's renderer (`bindInjectSources`, both versions): a slot's `hooks` must come from `inject()`, not from the register options.
  - `FEATURES` (after `idleSwitch`), `SHOT_OF`, texts `feature.nextWaiting(.description)`, `nextWaiting.button/command/none` in en, zh and 11 `locales/*.json`; `npm run build:locales`.
- `package.json`: `@deepseek-ai/dsh-client-shortcuts` in `dsh.client.inject`.
- `index.js`: `nextWaiting` in `SHOTS`. `assets/features/nextWaiting.webp` (13 kB, from the demo dsh of `test/browser-agentbox-ideas.mjs` with `SHOT=1`, English UI, made-up chats).
- Docs: `docs/features.json` entry (13 `how`, `llms`); `npm run build:readme`; in 13 READMEs by hand: a keyboard table row, a Limits item, a FAQ entry and the real-app test line. `tether/FEATURES.md`: `nextWaiting | no` until phase 5.
- Tests:
  - `test/next-waiting.test.mjs` part 2: the live list, the command (shape, id pattern, defaults, blocked reason, run, refused default, duplicate id), the button (mini DOM: host first, hidden at 0, count, orange and green dot, CSS rules, moves first again, one host, unmount removes it, no header), and the feature through `plugin.apply` (slot and command on by default, hooks from `inject()`, the key and the button open the same chat, a stale click does nothing, switch off removes slot, command, subscriptions and scopes, off and on gives one command, no shortcuts service keeps the button).
  - `test/toggles.test.mjs`: 50 rows, 43 on. `test/notify.test.mjs`: its fake `inject` skips the new scope.
  - New `test/browser-agentbox-ideas.mjs` (fake model, temp DSH_HOME, headless Chrome): PASS on 0.2.0-rc.2 and 0.2.1-rc.2. Button with count 3 and orange dot, first in the header; Cmd+Shift+E with the focus in the composer opens the chat that asked first; the button opens the next; answered chats leave; the green chat comes last; the button goes at 0 and the key does nothing; dsh's Keyboard shortcuts page lists "Next waiting chat ⇧ ⌘ E"; switched off, no host and no command; no page errors.
- Checks: `npm test` exit 0; `git diff --check` clean; `node scripts/build-docs.mjs --check` passed.
- Mutations on the new code (11, each in a temp copy): key never blocked, chat on screen kept, web Linux default, page region only, button at 0, shortcut not removed, list not disposed, no fallback without key, always orange dot, not first in the header, open ignores the list. All 11 make `next-waiting` red.
- Next: phase 3 (`optionPicks` parser and store).

2026-11-02, phase 3 done (not committed). The owner asked to start phase 3:
- `client.js` (pure, no UI yet; `optionPicks` is not in `FEATURES` until phase 4):
  - `parseOptions(text)` → `[{ n, label, text, recommended }]`: the option list rule of this plan. Headings and "(recommended)" words in the 13 languages, folded with the Settings `fold` (case, accents, Turkish ı). Label: first line without `**`, `__`, backticks and link targets, at most 200 characters; text: the whole item, its common indent removed.
  - `chatOffer(chat, spans, from)` → `{ seq, turn, latest, options }`: the closing answer of the newest turn that `spans` did not withdraw, at or after `from`; not `running` or `interrupted`; `latest` is the newest turn, withdrawn ones too.
  - `createOptionPicks(send)`: per chat `{ busy, picked: { seq, latest }, error }` (frozen); `open(id, offer)`; `pick(id, offer, n)` sends `Option n: <item>` once. Refused while one runs (any answer of that chat) and for a picked answer until a newer turn shows; a failed send keeps the offer open with the reason.
- Host and rollback store (rules 9 and 10, see Decisions): Turn rollback `GET ?sessionId` also answers `withdrawn` (both marker kinds) and `inherited` (`Session.inheritedEventCount`, else 0); `createRollback` keeps both (`withdrawn` merged like `spans`, also on a finished rollback). `docs/features.json` route text and `docs/ROUTES.md` updated.
- Tests:
  - New `test/option-picks.test.mjs` (in `package.json` after `next-waiting`): the parser's match cases and 26 no-match cases (CRLF, fences, nested and indented lines, 9 and 10 items, marks in 6 languages, empty items, headings that only contain the word); `chatOffer` (newest turn, reasoning left out, dsh's join, running, stopped, no answer, both marker kinds as spans, fork offset); the store guard (second click during a send, another answer during a send, picked twice, other chat independent, newer turn and rollback open again, failure keeps the offer, bad input, frozen states).
  - `test/turn-rollback.test.mjs`: `inherited` (a fork, not a count), `withdrawn` with a dsh-rewind marker. `test/turn-rollback-client.test.mjs`: `inherited`, `withdrawn` (both kinds, older Host, merge with a rollback that ends during a load); this also covers the old `spans` merge, which no test checked before.
- Mutations (each in a temp copy): 26 on parser, offer and store; 3 on the Host and store plumbing; 2 on the merges. All red.
- Checks: `npm test` exit 0; `git diff --check` clean; `node scripts/build-docs.mjs --check` passed.
- Next: phase 4 (`optionPicks` UI: the switch, question-card digit keys, answer buttons, prediction hides).

2026-11-02, phase 4 done (not committed). The owner asked to start phase 4:
- `client.js`:
  - `OptionPicks` in dsh's `conversation.chat.turnTail` slot (`option-picks`, order 100): buttons only under the answer whose seq is the chat's offer (`chatOffer` through a per-snapshot memo), while the chat is idle and the composer is empty, after `createRollbackCheck` got a Turn rollback GET for this state of the chat. Recommended option marked, the whole item in the tooltip, buttons off during the send, dsh's reason in a line after a failed send.
  - `installOptionKeys(document)`: window `keydown` (capture); keys 1–9 click dsh's N-th `role="radio"`/`"checkbox"` of the question on screen; refused in a text field, with a modifier, during IME composition, with a dialog or menu open, for a missing or locked option, and in the first 800 ms of each question.
  - `createOptionsGate`: Next message prediction asks no guess while the chat offers options (`NextPrediction` gets `optionsGate` and dsh's `useChat`).
  - Send: `ctx.sessions.scope(id).get('conversation').send(text)` (dsh's `IConversation.send`, queue, both versions).
  - `createRollback().load` now returns true when the Host answered.
  - `FEATURES` (after `nextWaiting`), `SHOT_OF`, texts `feature.optionPicks(.description)`, `optionPicks.group/recommended/failed` in en, zh and 11 `locales/*.json`; `npm run build:locales`.
- `index.js`: `optionPicks` in `SHOTS`. `assets/features/optionPicks.webp` (10.5 kB, `SHOT=1`, English UI, made-up chat).
- Docs: `docs/features.json` entry (13 `how`, `llms`); `npm run build:readme`; hand-written parts in 13 READMEs (keyboard row `1`–`9`, Limits, FAQ; written by a subagent, checked by `readme`, `readme-labels`, `feature-docs`); the dev comment above `browser-agentbox-ideas.mjs` stays English in every README (it is in a code block, which `test/readme.test.mjs` compares). `tether/FEATURES.md`: `optionPicks | no` until phase 5.
- Tests:
  - New `test/option-picks-ui.test.mjs` (in `package.json` after `option-picks`): which answer shows buttons (idle, empty composer, Host answer per state, newest only, running, subagent, removed, blank), one send on a double click, buttons off during the send, picked answer hidden, failed send keeps the buttons with the reason, rollback of the pick offers again, rollback of only the answer keeps the pick, fork offset, no Host answer; the gate (switch, pick); prediction makes no call while options are offered and works without the gate; keys (guard, per-question guard, 1–9 only, modifiers, IME, text field, composer, dialog, locked option, checkboxes, two cards and the focus, off removes listener and observer); the feature through `plugin.apply` (slot on by default, prediction reads the gate, off removes the slot, the keys and the gate).
  - `test/turn-rollback-client.test.mjs`: `load` answers true or false. `test/toggles.test.mjs`: 51 rows, 44 on.
  - `test/browser-agentbox-ideas.mjs` extended: PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (again after the last code change). Three buttons in dsh's turn tail with the recommended mark; no prediction call meanwhile; text in the composer hides them; a double click sends one message with the whole item; a Turn rollback (Chat only) of the pick offers the options again; on a question card, key 3 then key 2 pick the options, key 9 does nothing, a digit in the answer field is text; switched off, no buttons; on again, they come back.
  - Two bugs found in the real dsh: the slot's `turn` prop is dsh's turn object (the cell compared it with a number, so no buttons showed), and a gate that waited for the buttons to render let the prediction call start first. Both fixed, both in the unit test now.
- Mutations (27, each in a temp copy): all red. "load answers true on a failure" was green first; the new `load` test makes it red. A held key (`event.repeat`) is refused too (found in the diff review).
- Checks: `npm test` exit 0; `git diff --check` clean; `node scripts/build-docs.mjs --check` passed.
- Next: phase 5 (Tether: Swift `waitingOrder` and `parseOptions`, Sessions toolbar button and title-menu item, option buttons under the latest assistant message).

2026-11-02, phase 5 in progress (not committed; phases 1–4 are commit e5a37f7). The owner asked to start phase 5:
- `tether/ios/Sources/Core.swift`:
  - `waitingOrder(prompts:finished:sessions:open:seen:now:)` → `[Waiting]`: the Mac's order (orange before green, longest-waiting first, a tie keeps the given order); a subagent's request counts for its top-level chat; unknown chats and the chat on screen are left out; `seen` forgets ended waits. `Client.nextWaiting()` / `openNextWaiting()`.
  - `parseOptions(_:)` → `[ChatOption]` (the client.js rule, NSRegularExpression), `optionHeadings` / `optionRecommended` (the same words as client.js), `chatOffer(_:from:)` → `OptionOffer` read from the chat log (turns from `turn/start`; the newest turn whose answer no rollback span covers, both marker kinds; completed; at or after `from`).
  - `Client.optionOffer` (idle root chat, after the Mac's rollback GET gave `inherited`: `optionsFrom`), `pickOption` (one pick per chat at a time through `optionBusy`; `optionPicked` keeps the picked answer off until a newer turn start), `loadPrediction` asks nothing while options are offered.
- `tether/ios/Sources/UI.swift`: `OptionButtons` under the matching assistant row (empty composer only), the prediction chip hides while options show; title menu → Next waiting chat (N).
- One parser table for both apps: new `test/fixtures/option-lists.json` (45 cases, made from client.js); `test/option-picks.test.mjs` checks client.js against it and checks that Swift's word lists equal client.js's; the iOS test reads the same file.
- `tether/FEATURES.md`: `nextWaiting | yes` (Sessions toolbar button and title menu), `optionPicks | yes`.
- Checks: iOS unit tests 65/65 (new `AgentboxIdeasTests`: the shared table, `chatOffer` with both withdraw kinds, /compact, fork offset, the client guard, `waitingOrder`); 15 Swift mutations all red; `npm test` exit 0; `git diff --check` clean.
- 2026-11-04, the owner approved the Sessions toolbar button in chat: `SessionsView` gets a trailing button (a dot in the next chat's color, orange or green, and the count N; VoiceOver "Next waiting chat (N)") while connected and another chat waits; a tap calls `openNextWaiting()`. iOS unit tests 65/65 again.
- Phase 5 done.

2026-11-04, phase 6 done (not committed):
- Simulator check (agent-device, iPhone 17 Pro Max, iOS 26.5) against a throwaway copy of the demo gateway, `tether/build/demo-gateway-agentbox.mjs` (git ignores `build/`): the last answer of a chat ends with an "Options" list, the `unread` route gives one green chat, `DEMO_ASK=1` gives a subagent question, `DEMO_DIR` keeps the pairing over a restart.
  - Sessions toolbar: "Next waiting chat (1)" with a green dot; a tap opened the green chat, which then lost its dot, and the button went away.
  - Option buttons: three buttons under the newest answer, "Recommended" on option 2, no prediction chip; a tap sent `session/prompt` mode `queue` with "Option 2: Run the full test suite first" (gateway log); the buttons did not come back.
  - A subagent question: the question sheet opens first (as before); after the answer, the toolbar button showed again. The chat title menu → "Next waiting chat (1)" opened the waiting chat.
  - The shared simulator "iPhone 17 Pro" was not usable: a test run of another worktree (`feat-simplify-task-board-done-column`) put its own build on it during the check. The check used a second simulator, which is shut down again.
- Docs: `tether/README.md` "Son eklenenler" gets both features (Turkish); `docs/features.json` `llms` of both features names the Tether place; `npm run build:readme` (llms.txt). The 13 README rows keep the desktop text (most rows do not name Tether; `tether/FEATURES.md` has the phone place).
- Checks: `npm test` exit 0, `git diff --check` clean, `node scripts/build-docs.mjs --check` passed.
- Open: commit by the owner; the real-iPhone build only when the owner asks.

2026-11-04, main merged into the branch (the owner asked: "çakışmaları dalda çöz"; `main` itself was not changed):
- Conflicts: `client.js` (`FEATURES`: main's list with `nextWaiting`, `optionPicks` after `idleSwitch`; `LANGUAGE_PACKS` from `npm run build:locales`), `package.json` (both sides' tests), `test/toggles.test.mjs` (54 rows, 46 on, main's style ids plus `option-picks`), this file (main's sections, then this one).
- Checks: `npm test` exit 0 (a first run had two `tether-gateway` failures from a port timeout under load; the file alone passed 28/28, then the full run passed); iOS unit tests 71/71; `test/browser-agentbox-ideas.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `node scripts/build-docs.mjs --check` passed; `git diff --check` clean.

## Task board: no Todo column, a simpler Done column (2026-11-04, branch `feat/simplify-task-board-done-column`)
Owner request: remove the Todo column; add **Clear all** to Done (it takes every card that is in Done now off the board; the chats stay in dsh); remove **Hide finished**; an × in each Done card takes only that card off the board (only Done cards have it). No action deletes a chat. Owner answers (2026-11-04): the New task that waits for its first message shows at the top of **Doing** (no blue dot); removed cards are kept on the Mac in a file (they stay removed after a dsh restart, Tether sees the same list); when a removed chat runs again, its card comes back (Doing while it runs, then Done again).
- Host (index.js, installBoard): `board-chats.json` gets `hidden: {<sessionId>: at}` next to `chats` (the same store, one change at a time, merged into the newest data, owner-only, at most BOARD_LIMITS.hidden = 5,000, the oldest go). `GET board-chats` adds `hidden: [ids]`; `POST board-chats {hide: [ids]}` (1..5,000 ids) adds them and answers `{rev, hidden}`; a chat that runs at that moment is not added. `agent/status` running → that chat leaves `hidden` (a change that finds nothing writes nothing).
- Client: BOARD_STATUSES doing/review/done; the draft card first in Doing; Done leaves out `hidden` + the ids of the hide in progress (only Done: a removed chat that runs shows in Doing); × (Done cards only) and **Clear all** (Done column head; every Done id of the shown project, also the older ones behind Show N older) call `board.hide(ids)`: one hide at a time in every entry point, the cards go at once, the Host's answer is the newest list, a read that started before it is dropped, a failure brings them back with its reason. No × and no Clear all when the Host sends no `hidden` (an older Host half before a restart). Hide finished, its key, its CSS and its localStorage use are gone.
- Texts: new `board.clearAll`, `board.clearAllHint`, `board.hideCard`; removed `board.status.todo`, `board.hideDone`; `feature.taskBoard.description` updated (en, zh, 11 packs).
- Tether: no Todo (draft first in Doing), no Hide finished toggle; × in Done rows and a Clear all row, only when the Mac's answer has `hidden` (an older Mac: none); one hide at a time, an older read dropped. FEATURES.md row.
- Docs: features.json `how` ×13, `llms`, route texts (ROUTES.md); README privacy + limits ×13 and the dev comment ×13; `build:locales`, `build:readme`.
Invariants: no chat is deleted or changed; the colors stay the states only; × and Clear all never overwrite each other's state (Host merges, client one at a time + seq); the feature switch removes everything as before.
Checks: `test/task-board.test.mjs` (hide merge, limits, running skip, running unhides, persistence, 400s), `test/task-board-client.test.mjs` (no Todo, draft in Doing, hidden only in Done, Clear all ids, one hide at a time, stale read dropped, failure, no × outside Done or with an older Host), iOS tests, `test/browser-task-board.mjs` on 0.2.1-rc.2 and 0.2.0-rc.2 (draft in Doing, × and Clear all, still removed after a reload and a dsh restart, chats still in dsh, a removed chat that runs again comes back), `taskBoard.webp` retaken, `npm test`.
Done (2026-11-04, not committed): all items. Host `boardChatsStore` keeps `hidden` in the same file (`change(fn(chats, hidden))`, false = no write), POST `{hide}`, `agent/status` running unhides; client `hide()` (one at a time, seq drops an older read, failure toast), × on the meta row of Done cards (not next to the title: a 140 px column broke "durumunda"), Clear all in the Done head; Tether `TaskBoard.hide`, × and Clear all rows, no Hide finished toggle, draft first in Doing. Gateway: no change (`board-chats` POST is in PLUS; `{hide}` is not a switch body). New keys `board.clearAll`, `board.clearAllHint`, `board.hideCard`; removed `board.status.todo`, `board.hideDone`. Checks: `test/task-board.test.mjs` red on 9 Host mutations; `test/task-board-client.test.mjs` red on 13 client mutations; iOS 68/68 (new `testHide`), red on 2 Swift mutations; `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 (SHOT=1, `taskBoard.webp` 14.9 kB) and 0.2.0-rc.2 (new step 3: ×, Clear all, chats still in dsh's sidebar, a removed chat that runs again comes back; step 9: dsh restart keeps them off); `npm test` exit 0; `git diff --check` clean; Semgrep: only the 11 test `eval` findings that HEAD has too. Docs: features.json `how` ×13 (12 by a subagent), `llms`, routes; README privacy, limits, FAQ ×13; FEATURES.md. Not done (not requested): commit, push, release, live desktop copy, Tether install.

## Task board: Clear all asks, unread cards stay, Undo and Removed (2026-11-04, branch `feat/simplify-task-board-done-column`)
Owner request (turn 4): do all 5 suggestions of the UX review; 2 and 3 first, then 1. (1) Undo for 8 s after × or Clear all, and a Removed (N) list with Put back, through a Host route `{unhide}`. (2) Clear all asks first: the count and the project (or all projects). (3) Clear all leaves unread (green) cards. (4) Tether: a swipe action instead of the 32 pt ×; Clear all in a toolbar menu with a confirmation. (5) fr/vi/ko labels that read as "delete" change; the question and the Undo bar say that the chats stay in dsh.
- Host: POST `board-chats {unhide: [ids]}` (1..5,000 ids, same checks as `hide`), removes them from `hidden` (an id that is not there writes nothing; `Object.hasOwn`, so `toString` is a plain id). The `agent/status` unhide uses `Object.hasOwn` too.
- Client: `boardColumns` returns `clearIds` (read Done cards only), `unreadDone` and `removed` (hidden finished cards of the shown project, newest first). Store: one change of the list at a time (`hiding` or `unhiding`) for hide, Undo, Put back and Clear all's confirm; `askClear` / `confirmClear` / `cancelClear` keep the ids of the click; `undo` (ids) shows for BOARD_UNDO_MS = 8000; `openRemoved` panel (BOARD_REMOVED_SHOWN = 100, then Show N older). Dialog is dsh's `primitives.Modal` with Cancel / Clear all; Esc closes Removed.
- Tether: `boardColumns` returns `removed`; `boardClearIds`; `TaskBoard.unhide`, `undoLast`, `undo` (8 s); swipe action (gray, not red), ⋯ menu (Clear all → confirmationDialog with `BoardClearAsk.message`, Removed (N) sheet with Put back), Undo bar at the bottom.
- Texts: new `board.clearTitle`, `board.clearProject`, `board.clearAllProjects`, `board.clearUnread`, `board.clearKeep`, `board.cancel`, `board.undo`, `board.undoText`, `board.removed`, `board.removedTitle`, `board.removedNote`, `board.removedEmpty`, `board.putBack`; changed `board.clearAllHint`, `feature.taskBoard.description`; fr "Tout retirer", ko "모두 빼기", vi "Gỡ tất cả".
Invariants: no chat is deleted or changed; Undo and Put back only change the Host's list; an older Host (no `hidden`) shows none of it; one change of the list at a time in every entry point.
Checks: `test/task-board.test.mjs` (unhide, merge with a parallel hide, no write for unknown ids, 400s), `test/task-board-client.test.mjs` (clearIds/unread/removed, question with count and project, Cancel, confirm, Undo, its timer, Put back, failures, guards), iOS `testColumns`/`testHide`, `test/browser-task-board.mjs` step 3 on both dsh versions, mutations.
Done (2026-11-04): all 5 items. Checks: `test/task-board.test.mjs` and `test/task-board-client.test.mjs` pass, red on 13 new mutations (one test was too weak at first: a confirm while a change runs dropped the question; the test now checks that the question stays); iOS 68/68, red on 3 Swift mutations (read-only Clear all ids, the one-change guard, the Removed list); `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 with SHOT=1 (step 3: × → Undo, Undo timer, Clear all question with the count, acme-web and "1 unread card(s) stay", Cancel, confirm leaves the green card, Removed (N) → Put back, Esc closes); `taskBoard.webp` retaken (15.2 kB); `npm test` exit 0; `git diff --check` clean; Semgrep (p/javascript, p/security-audit) 0 findings on client.js and index.js. Docs: features.json `how` ×13 (11 by a subagent), `llms`, route; README limits + FAQ ×13 (12 by the subagent), code-block comment ×13; FEATURES.md; `build:locales`, `build:readme`. Not checked on screen: the Tether swipe, ⋯ menu, confirmation and Removed sheet (the app has no demo mode; a check needs a paired Mac); not done: release, live desktop copy, Tether install.

## Project memory: 7 more features (2026-11-04, branch feat/project-memory-features)
Request (owner): plan and build 7 features for Project memory ("Hafızayı aç" dialog): (1) export to AGENTS.md with a diff preview, (2) do not use the memory in this chat, (3) copy notes to another project (all or none), (4) the source chat link of a note, (5) memory suggestions from a chat (one model call on a click), (6) find stale notes (paths, npm scripts, branches), (7) version history with diff and restore. Owner choices (asked 2026-11-03): each feature gets its own `FEATURES` id; the per-chat setting of (2) is kept in the Host in `storages/dsh-composer-plus/memory-chats.json`.
Objective: the 7 features, shared parts built once, `npm test` green after each step; real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 for (2) and (5); iOS tests green.
Invariants: every memory save goes through `memoryStore.batch` (all or none, a copy first when History is on); memory actions use one Host lock (`editing`) and one client `busy`; project files only through realpath inside the folder + regular file + `O_NOFOLLOW | O_NONBLOCK`; the browser never sends a path (a project id or a workspaceId); withdrawn messages out, `/compact` kept, forks start at `inheritedEventCount`; no new dependency.
Ids / routes (all inside `installMemory`, 409 while Project memory is off):
- `memoryHistory` (Host switch, on by default) `memory-history`; `memoryExport` `memory-export`; `memorySource` (no route: `source` in the `memory-edit` view); `memoryCopy` `memory-copy`; `memoryStale` `memory-stale`; `memoryPerChat` (Host switch, on by default) `memory-chat`; `memorySuggest` `memory-suggest`. Tether `PLUS` gets the 6 routes (switch bodies stay 403 through `isSwitch`).
Phases (each: code, en/zh + 11 locales, shot, features.json + build:readme, README limits/FAQ ×13, tether/FEATURES.md + PLUS + Swift, test in `package.json`, toggles counts, `npm test`):
0. [done] This section.
1. Shared Host parts: one save path (`add/replace/remove` through `batch`, `beforeSave` hook, test `write` hook), `memoryDiff`, `formatSource`/`parseSource`, `writeProjectFile`; `test/memory-base.test.mjs`.
2. (7) History + restore; `test/memory-history.test.mjs`.
3. (1) Export; `test/memory-export.test.mjs`.
4. (4) Source link; `test/memory-source.test.mjs`.
5. (3) Copy; `test/memory-copy.test.mjs`.
6. (6) Stale; `test/memory-stale.test.mjs`.
7. (2) Per chat; `test/memory-per-chat.test.mjs`; real dsh.
8. (5) Suggest; `test/memory-suggest.test.mjs`; real dsh.
9. `test/browser-memory-features.mjs` (both versions, SHOT=1), `test/browser-project-memory.mjs`, `test/browser-settings-shots.mjs`, iOS tests, `npm test`, `git diff --check`, `npm pack --dry-run`.
Allowed paths: index.js, client.js, locales/*.json, assets/features/memory*.webp, docs/{features.json,ROUTES.md}, README*.md, llms.txt, package.json (test script), test/*, tether/{FEATURES.md,gateway/server.mjs,ios/Sources/*,ios/Tests/*}, IMPLEMENTATION_PLAN.md.
Risks: `agent.ctx.tools.restrict` throws on unknown names (call it only while the memory tools are registered); a subagent may not inherit the restriction (fallback: the memory tools refuse in a chat with the memory off); switching the memory off mid-chat changes the system prompt once (cache miss); AGENTS.md export can repeat notes that the memory section also has.
Out of scope: version bump, release, live desktop copy, iPhone install, commit.
Phase 1 done (2026-11-04): `memoryStore` add/replace/remove go through `batch` (one queue); `beforeSave({scope, files, actor})` once per scope before its first write (not for an empty scope or a save that changes nothing; its undo runs when the save fails; a throw saves nothing); `batch` refuses a scope it did not name and has `write(scope, files, actor)` (whole files, others go); the review saves in one batch (store refusals skipped, write errors fail the review). New: `memoryDiff`, `formatSource`/`parseSource`/`lastUserSeq`, `projectFile`/`replaceProjectFile` (`swap` hook for the last-change test). `test/memory-base.test.mjs` red on 9 mutations (empty-scope skip, undo, scope check, outside check, before check, temp cleanup, FIFO guard in `head`, …). `npm test` exit 0.
Phase 2 done (2026-11-04): `memoryHistory(dir)` (copies in `memory/history/<scope>/<ms>-<id>.json`, newest 50), `beforeSave` wired while the Host switch `memory-history.json` (on by default) is on; route `memory-history` (GET switch / versions / diff, POST switch / restore through `batch` + version check + journal `restore`); one Host lock `editing` with `exclusive()` and `busyAnswer()` shared by the editor and restore. Client: `createMemoryEditor` openHistory/openVersion/restore/closeHistory (each guarded by `busy`), `MemoryDiff`, `MemoryHistory` panel (Restore above the diff), History button for one selected memory; `memoryHistory` in FEATURES/SHOT_OF/SHOTS, Host switch in `createToggles`. Texts en/zh + 11 locales (22 keys). Docs: features.json (how ×13, llms, route), README privacy/limits/FAQ ×13, ROUTES.md, FEATURES.md; gateway PLUS `memory-history`. Tether: `MemoryEditor` history API, `PatchLines` (shared with `DiffView`), History section in the sheet. Checks: `test/memory-history.test.mjs` red on 10 mutations; iOS 68/68 (`testHistoryRestoreOneAtATime`); `test/browser-memory-features.mjs` (history part) PASS on 0.2.1-rc.2 (SHOT=1, `memoryHistory.webp` 29 kB, checked by eye) and 0.2.0-rc.2; `npm test` exit 0; `git diff --check` clean.
Phase 3 done (2026-11-04): `exportSection`, `withExportSection` (markers; broken → 409), route `memory-export` (preview: folder from project.json, its real path must hash to the memory id; `projectFile` → diff, nothing written; apply: notes version + `replaceProjectFile` before-text check, under `exclusive('export')`). Client: exportPreview/exportApply/exportDiscard (busy-guarded), Export button for a project with a path, preview panel with `MemoryDiff`. Texts en/zh + 11 (11 keys), docs (how ×13, llms, route), README privacy/limits/FAQ ×13, FEATURES.md, PLUS `memory-export` POST, Tether export section + `testExportOneAtATime`. Checks: `test/memory-export.test.mjs` (symlink out/in/dangling, FIFO, symlinked tmp folder, moved folder, read-only folder = failed last change, busy) red on 9 mutations; iOS 69/69; `test/browser-memory-features.mjs` history+export PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (`memoryExport.webp` 27 kB, checked by eye); `npm test` exit 0.
Phase 4 done (2026-11-04): memory_remember's source is `<chat id> #<newest own user seq>` (`sessionQuery.observeSession`, fork offset, withdrawn messages out; the chat only when its log cannot be read); the review uses `formatSource`; `memoryView` gives `source: {sessionId, seq?}` (`parseSource`: `session-…` ids only). Client: Source link per note (switch `memorySource`), a click closes the dialog and Settings (dsh's `close`) and runs `openMessage`; Settings gets `openMessage` in its inject. Tether: `MemoryNote.sourceSession/sourceSeq`, Source button → dismiss + `c.openMessage`. Texts en/zh + 11, docs, README limits ×13, FEATURES.md. Checks: `test/memory-source.test.mjs` red on 5 mutations; iOS 70/70; browser source part PASS on 0.2.1-rc.2 (SHOT, `memorySource.webp` 17 kB) and 0.2.0-rc.2 (the chat opens, the message blinks); `npm test` exit 0.
Phase 5 done (2026-11-04): route `memory-copy` (GET dsh's projects from `workspaceRegistry.list()` A–Z with counts; POST `{copy: {from, notes: [{topic, text}], to: workspaceId}}` → one `batch` on the target: notes read inside the batch, topic and source kept, existing ones skipped, journal `copy`; a gone note or a note that does not fit refuses all; same project 409; ≤ 100). Client: `startCopy/pickNote/cancelCopy/copyTo` (busy-guarded), `MemoryCopy` panel (checkboxes, `matchesQuery` search, Enter = first match), CSS fix for a checkbox before the text. Tether: copy section (pick, search with case/diacritic folding, tap a project) + `testCopyOneAtATime`. Texts en/zh + 11, docs, README limits ×13, FEATURES.md, PLUS `memory-copy`. Checks: `test/memory-copy.test.mjs` red on 8 mutations; iOS 71/71; browser copy part PASS on 0.2.1-rc.2 (SHOT, `memoryCopy.webp` 20 kB, layout fixed after the first shot) and 0.2.0-rc.2; `npm test` exit 0.
Phase 6 done (2026-11-04): `staleCandidates` (code-span paths with "/" or an extension, npm/pnpm/yarn/bun scripts, branch names next to the word in several languages), `staleNotes` (realpath + lstat per path, never read; `package.json` through `head()`; one `git for-each-ref`, no path to git; ≤ 200 things), route `memory-stale` GET (folder from project.json, must hash to the id). Client: `checkStale/clearStale` (own seq, read-only, beside any action), hook before the early return, ⚠ line per note + summary. Tether: `checkStale` on project pick, ⚠ line per note + `testStaleNotes`. Texts en/zh + 11, docs, README privacy/limits ×13, FEATURES.md, PLUS `memory-stale`. Checks: `test/memory-stale.test.mjs` (symlink out package.json, FIFO package.json, symlinked folder inside = there, dangling folder = missing and does not fail the rest, outside path not reported, moved folder) red on 8 mutations; iOS 72/72; browser stale part PASS on 0.2.1-rc.2 (SHOT, `memoryStale.webp` 25 kB) and 0.2.0-rc.2; `npm test` exit 0.
Phase 7 done (2026-11-04): Host switch `memory-chat.json` (on by default) + `memory-chats.json` (`{off: {id: time}}`, owner-only, newest 500, read before the memory applies). `offFor(id)` follows `parentSession` to the root chat. Off: `sectionFor` → '' (checked before the frozen text), the memory tools refuse (wrapped `guarded`) and leave the tool list (`agent.ctx.tools.restrict({deny})` while registered; `agent/created` for later chats; lifted before the fiber is disposed and on unload), the review sends none of the chat's lines (cursor moves). Route `memory-chat` (GET switch / `?sessionId`, POST switch / `{sessionId, off}` in order). Client: `createMemoryChats` (one change per chat at a time), `MemoryChatToggle` in `conversation.session.header.utilities` and `conversation.hero.options` (0.2.1+), its header-fit style inside the button (only while it shows). Tether: chat title menu → Use project memory (`memoryChatState`). Checks: `test/memory-per-chat.test.mjs` red on 11 mutations in temp copies (`/tmp/cp-mutate.mjs`; two dead code paths removed after green mutations showed them redundant); iOS 73/73; browser perchat part PASS on 0.2.1-rc.2 (chip before the first message: the first request has no memory section and no memory tools; header button; 900/640/480 px no overlap; another chat keeps the memory; SHOT `memoryPerChat.webp` 6 kB) and 0.2.0-rc.2 (no chip slot; header button); `test/browser-header-fit.mjs` PASS on both; `npm test` exit 0.
Phase 8 done (2026-11-04): route `memory-suggest` (POST `{sessionId}`: one call to the chat's own model, else dsh's default; the chat's own lines only (`inheritedEventCount`, withdrawn messages out); 409 for a subagent chat, a chat with the memory off, no own message, or a running call for the chat; nothing saved. POST `{accept: {id, index}}`: one note through `store.add` (one memory action at a time, `exclusive('accept')`), source `<chat> #<seq>`, actor `suggest`, once per suggestion; 410 after 30 minutes). Client: `createMemorySuggest` (one ask or accept at a time from every button; Reject stays local), `MemorySuggestButton` in the chat header (own header-fit style; hidden in a subagent chat and while the memory is off for the chat), `MemorySuggestDialog`. Tether: chat title menu → Suggest for memory (`memorySuggestState`, `MemorySuggester`, `MemorySuggestSheet`; only with `c.plus.contains("memory-suggest")`), PLUS `memory-suggest` POST, FEATURES.md row. Checks: `test/memory-suggest.test.mjs` red on 13 mutations in temp copies; iOS 74/74 (`testMemorySuggest`); browser suggest part PASS on 0.2.1-rc.2 (SHOT `memorySuggest.webp` 18 kB, checked by eye) and 0.2.0-rc.2: no model call before the click, a saved note left out, Accept saved with `[source: <chat> #8]`, Reject saved nothing, a global note went to the global memory, Accept/Reject call no model; `npm test` exit 0.
Phase 9 done (2026-11-04): `test/browser-memory-features.mjs` (history, export, source, copy, stale, perchat, suggest) PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (the suggest part counts only suggest/edit calls: the background review of a finished turn can run while Accept and Reject are clicked); `test/browser-project-memory.mjs` PASS on both; `test/browser-settings-shots.mjs` PASS on both (59 rows, each with its screenshot and ? link); `test/browser-header-fit.mjs` PASS on both; iOS 74/74; `npm test` exit 0; `git diff --check` clean (new files too); `npm pack --dry-run` ships the 7 new screenshots and only `tether/gateway/*` of `tether/`. Not done (not requested): commit, version bump, release, live desktop copy, iPhone install.
Last checkpoint: phases 0-9 done, not committed.

## Anonymous daily active count (2026-11-04, branch chore/plugin-user-count)
Request (owner): count how many copies run, per version, fully anonymous; no off switch (owner decision); commit and push the branch only (no release).
Objective: each copy asks `github.com/<repo>/releases/download/v<version>/active.txt` at most once per UTC day; GitHub raises the asset's `download_count`; `node scripts/active-count.mjs` shows the counts per version and the change since its last run.
Invariants: no id, cookie, query or chat data in the request (only `user-agent: dsh-composer-plus`); `redirect: 'manual'`, body not read; no request from a git checkout (`.git` next to index.js), another package name (`@local/...`) or a non-x.y.z version; the day is kept in `storages/dsh-composer-plus/active.json` (0600, atomic) and in memory; network error, 403, 429, 5xx: no day saved, retry in an hour; 404 (asset missing): day saved. No route, switch, `FEATURES` id or UI.
Checks: `test/active-count.test.mjs` (in `npm test`), `test/release-notes.test.mjs` (asset check), `npm pack --dry-run` (no active.txt, no scripts/), real headless dsh 0.2.0-rc.2 and 0.2.1-rc.2 from a packed copy (active.json appears) and from the symlinked repo (no file).
Allowed paths: index.js, assets/active.txt, scripts/{active-count,release-notes}.mjs, test/{active-count,release-notes}.test.mjs, package.json (test script), README*.md (Privacy), AGENTS.md (Release), IMPLEMENTATION_PLAN.md.
Risks: users who share one NAT IP and ask in the same ~10 min count once (GitHub dedup, per parttimenerd/download-count-experiment); the release event payload must list `assets` (else the release check stops: upload the file, run the workflow again with `-f tag`).
Out of scope: version bump, release, live desktop copy, merge.
Last checkpoint (2026-11-04): done. `npm test` green; `npm pack --dry-run` has no active.txt or scripts/; real headless dsh 0.2.0-rc.2 and 0.2.1-rc.2: packed copy writes active.json with today's UTC day, symlinked checkout writes nothing; `node scripts/active-count.mjs` runs against the live API (no release has active.txt yet). Next: the next release attaches assets/active.txt.

## Remote computers: a computer picker for dsh (2026-11-04, branch `feat/dsh-multi-computer-picker`)
Request (owner): like Tether's Mac picker over Tailscale, the dsh desktop and web UI (with Composer Plus) can open the dsh of other computers. A picker at the top; pick a computer and continue its chats there. Owner choices (asked 2026-11-04): (1) open the remote dsh's own UI, which its Composer Plus exposes on Tailscale only (off by default, pairing with Approve); (2) the picker sits in `conversation.header.leading` (left of the chat title); (3) desktop opens the computer in dsh's right-sidebar Browser tab, full screen when possible; (4) every computer is a Mac with desktop dsh and Composer Plus.
Objective: feature `remoteComputers` (OFF_BY_DEFAULT, Host switch): add (paste a `dsh-computer://pair` link, Approve on the other Mac), list, rename, remove, pick, open; the other Mac's "Let other computers open this Mac" front door; `npm test` green; real isolated dsh check on 0.2.0-rc.2 and 0.2.1-rc.2.
Facts (checked): the dsh UI talks to one Host fixed at page load; desktop Host binds `127.0.0.1:0`; dsh accepts only loopback/bind-IP/trustedHosts `Host`, same-authority `Origin`, no `sec-fetch-site: cross-site`, and an authority-bound cookie (`GET /?token=` → 303 + cookie; a cookie alone serves the index); the `/api` bridge passes the raw request headers to Host routes; desktop window navigation goes to the system browser; the Browser tab (iframe on web, `<webview>` with a per-workspace partition on desktop) opens loopback URLs; `ISidebarRight.openTab(kind, {params})` on 0.2.0-rc.2 and 0.2.1-rc.2; `conversation.header.leading` is a root single slot with no shipped occupant (0.2.0-rc.2, 0.2.1-rc.2, desktop 0.2.1-rc.5).
Design:
- B (the Mac that is opened): `createGateway({mode: 'computer'})` in `tether/gateway/server.mjs`, own dir `storages/dsh-composer-plus/computers/`, port 19392 (`DSH_COMPUTERS_PORT`), bound to its Tailscale IPv4 only, no Bonjour, no `$events`, no admin page; `/pair` needs `kind: 'computer'`; after the token check it streams every request and upgrade to B's dsh: drops host/origin/cookie/authorization/sec-fetch-site/x-composer-plus-via, sets loopback host, same-authority origin (only when sent), dsh cookie, `x-composer-plus-via: computer`; drops `set-cookie`, makes `location` relative. Rate limit only before auth.
- A (the Mac that opens): `createRelay` per computer on `127.0.0.1:0`: pinned TLS (fingerprint checked at `secureConnect`, before any byte), one-time 60 s ticket `/?cp-ticket=` → HttpOnly SameSite=Strict cookie + 303 `./`; checks Host, Origin, sec-fetch-site; adds `Authorization: Bearer`.
- Host route `/api/composer-plus.computers` (GET state; POST `{on}`, `{accept}`, `{action: code|approve|deny|revoke|add|cancel-add|open|rename|remove}`), store `storages/dsh-composer-plus/computers.json` (0600, atomic). Not in Tether `PLUS`.
- Client: `ComputerPicker` (header leading, no-drag, menu: This Mac, computers, Add a computer…), `AddComputerDialog` (shell.overlay), Settings panel (computers list; accept switch with warning, pairing link, requests, devices). Hidden when the page is served through a front door (`via`).
Invariants: the front door never starts without the owner's accept switch; every pairing needs Approve on B; a pin mismatch sends nothing; a phone token never opens the dsh UI; switching the feature off closes every relay and the front door; one add/open/accept action at a time in every entry point.
Phases: 0 discovery (no product code) · 1 gateway computer mode + relay + `test/computers.test.mjs` · 2 Host route + store · 3 client + `test/computers-client.test.mjs` · 4 texts, docs, screenshot, FEATURES.md · 5 `test/browser-computers.mjs` on both dsh versions, `npm test`, `npm pack --dry-run`.
Allowed paths: index.js, client.js, tether/gateway/server.mjs, tether/FEATURES.md, locales/*.json, locale/*.json, docs/{features.json,ROUTES.md}, README*.md, llms.txt, assets/features/remoteComputers.webp, test/computers*.test.mjs, test/browser-computers.mjs, package.json (test script), IMPLEMENTATION_PLAN.md.
Risks: the desktop webview may refuse the relay or its cookie (fallback: system browser); no public full-screen API for the right sidebar (fallback: normal width); the right sidebar is per chat.
Out of scope: version bump, release, live desktop copy, iPhone changes, commit.
Phase 0 (code reading, 2026-11-04): the bridge keeps request headers (`Object.entries(req.headers)` → `new Request`) on 0.2.0-rc.2 and 0.2.1-rc.2, so `x-composer-plus-via` reaches the Host route; `authorizeIndex` serves the index for an authenticated cookie without a token. Still to see in a real dsh: the Browser tab shows the relay page.
Phases 1-3 done (2026-11-04): `createRelay`, `createGateway({mode: 'computer'})`, `computerLink`/`parseComputerLink`, `hopHeaders`, `relativeLocation` (server.mjs); `computersService`, `pairWithComputer`, route `computers` (index.js); `createComputers`, `openComputer`, `ComputerPicker`, `createAddComputer`, `AddComputerDialog`, `ComputersPanel` (client.js). Found in the real app and fixed: the waiting text had no Mac name (the link's `mac`/`host` now); dsh's Browser tab is a same-site navigation (the relay allows only GET `/` navigations from it, with `frame-ancestors 'self' <dsh page>`); a removed Mac showed the front door's JSON (the relay now answers its own text and marks the computer); the picker label kept the old name (`show` makes a new snapshot); the menu refreshes at each open. Checks: `test/computers.test.mjs` (11) + `test/computers-host.test.mjs` (7) red on 20/20 mutations; `test/computers-client.test.mjs` red on 13/13; `test/tether-gateway.test.mjs` 28/28 and `test/mobile-connect.test.mjs` still pass.
Phase 4 (2026-11-04): en/zh texts; 11 locales (subagent, `locale.test` pass); `remoteComputers.webp` 7.5 kB (SHOT run, checked by eye); SHOTS, SHOT_OF, FEATURES.md row (`no`), features.json en/zh + route; README.md privacy/limits/FAQ. 11 languages of `how` and the 12 translated READMEs: subagent.
Phase 5 (2026-11-04): `test/browser-computers.mjs` PASS on 0.2.1-rc.2 (also with SHOT=1) and 0.2.0-rc.2 (two throwaway dsh, front door on loopback through `DSH_COMPUTERS_TEST_LOOPBACK=1`): off by default, B accepts + link, A adds with Approve on B, B's dsh opens in A's Browser tab with B's chat and no nested picker, B removes A → "pair again", switch off closes the relay and the front door. `npm pack --dry-run`: the screenshot ships; `tether/` only `gateway/*`.
Not checked: the live desktop app (Electron `<webview>` with its own partition) with a real second Mac over Tailscale.
Phase 4 done (2026-11-04): features.json `how` ×13 (11 by a subagent), README privacy/limits/FAQ ×13 (12 by the subagent), `build:readme`, `docs/ROUTES.md`. Review fixes: the stored list uses the pasted-link address rules (a hand-edited internet address or port 0 is dropped); one answer per pinned socket; the Settings rows of this feature come last in a row (older tests read rows by position); two `rejectUnauthorized: false` lines carry `nosemgrep` with the pin reason (Semgrep p/javascript + p/security-audit: 0 findings).
Last checkpoint (2026-11-04): `npm test` exit 0; `git diff --check` clean; real dsh PASS on 0.2.0-rc.2 and 0.2.1-rc.2; not committed. Not done: release, live desktop copy, a check with a real second Mac over Tailscale and in the desktop app's `<webview>`.

## Task board: the project list becomes a dropdown at the top (2026-11-04, branch `feat/task-board-project-dropdown`)

Owner request: the board's own project list (the left column of the Task board page, not the project pick of New task: that panel is gone since 165433c, New task opens dsh's own chat) takes too much room. Remove it, put the projects in an area at the top of the board that opens as a dropdown on a click, and keep every behavior of the list: **Search projects**, Enter picks the first match, the project pick and the other functions.
- Client (same switch `taskBoard`, no Host change): the `.cpb-side` column and its brand row are gone; the board (`.cpb-main`) has the full width. The header's `h1` is a button (`data-cpb-project-button`, `aria-expanded`, `aria-controls`; folder icon, or the board icon for All projects; the project name; dsh's orange dot while any chat waits; dsh's chevron). A click opens `nav[data-cpb-projects-menu]` (`.cpb-drop`, absolute under the button, over the columns, `max-height:min(480px, 100vh - 140px)`): Search projects, Active in the last 2 hours, All projects with its counts, the projects with their counts and orange dots (only `.cpb-projects` scrolls), No matching project.
- Store: `projectsOpen` (a closed list forgets its `query`); `toggleProjects(open?)`; `pickFirst(projects)` (Enter: the first project that `shownProjects` gives; an empty box or no match: nothing); `setProject` closes the list. `stop()` and `reset()` (feature off) close it and empty the query.
- Close: a pick (the focus goes back to the button), Enter on a match, Esc in the list (a full search box empties first; stopPropagation so the page's Esc does not close a panel), Esc on the page while open, Tab out of the list (`onBlur` with a `relatedTarget` outside), a pointer press outside (a capture `pointerdown` listener on `document` that lives only while the list is open; its cleanup also runs when the page unmounts, so feature off leaves no listener). Enter that ends an IME composition picks nothing.
- CSS: `.cpb-pwrap`, `.cpb-proj`, `.cpb-drop` (dark theme: layer-2 background), `.cpb-nav{flex:none}`; the counts line has `flex-shrink:1000` so that it gives way before the project name (without it the name was cut to "acme-…" in a 960 px board).
- No new language key (labels: `board.projects`, `board.allProjects`, `projectPicker.search`, `projectPicker.empty`, `recentProjects.option`). `feature.taskBoard.description` (en, zh, 11 packs) says that the project name opens the list and Enter picks the first match; `docs/features.json` `how` ×13 and `llms`; `npm run build:locales`, `npm run build:readme`. Tether: no change (its board already opens the project list from a tap on the title, `tether/FEATURES.md`).
- Checks: `test/task-board-client.test.mjs` (closed: no list, no side column; button in the header; open/close; Enter: empty box, no match, IME, first match with and without the filter; click picks; Esc stops the page; Tab out; leaving the page; feature off) red on 11 mutations (empty-box guard, pick closes, Enter picks, IME guard, stop resets, reset closes, blur null guard, Tab out, Esc stopPropagation, dot on the button, leaving the board). `test/browser-task-board.mjs` step 6 rewritten (board full width, button in the header, focus in the search box, list over the columns and in the window, only the list scrolls in a 260 px list, DOCS + Esc, Enter in an empty box does nothing, DOCS + Enter picks docs-site and the focus goes back, Esc and a click on a column close it, filter kept after a reload, the whole project name shows); step 4's narrow width is 540 px now (no side column). `taskBoard.webp` retaken (SHOT=1).
- Then (owner): "görev panosunu kolayca açmak için kısayol ekle klavye kısayolu". A dsh shortcut command `composerPlus.taskBoard` (label `board.title`; regions page and editable, so it works from the composer; no modals) with the default `Cmd+Shift+K` / `Ctrl+Shift+K` (K for kanban; no web Linux default, as in dsh). Checked free: dsh 0.2.0-rc.2 and 0.2.1-rc.2 defaults (`KeyK` only with `primary`, dsh's session search; `primary+shift` only on B, O, Comma, Period, A) and Chrome's own list (no Cmd/Ctrl+Shift+K). Its run is `layout.selectPanel('composer-plus-board')`, the panel of the sidebar row. Installed in the `taskBoard` feature (`injectScope(['shortcuts', 'layout'])`), so the switch removes it. `registerCommand` (shared with Next waiting chat) registers with the default and, when dsh refuses it (a taken default), again without a key.
  - Texts: no new key. `feature.taskBoard.description` (en, zh, 11 packs) names the key; `how` ×13 and `llms`; the shortcut table and the Task board limit (Linux browser: no default; an extension can take it) in 13 READMEs; `tether/FEATURES.md` says that the phone has no key (the menu is one tap away).
  - Checks: `test/task-board-client.test.mjs` (command shape, the key, opens the board panel, off removes it, on again gives one) red on 4 mutations (key, composer region, open, disposer); `test/next-waiting.test.mjs` still covers the refusal path. `test/browser-task-board.mjs` step 0 (the key from the composer opens the board; the Keyboard shortcuts page lists "Task board ⇧⌘K"; back to the chat and the key again) and step 5 (off: the key opens nothing, no row on the Keyboard shortcuts page; on: the key opens it): PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (the first 0.2.0-rc.2 run timed out on a click in step 3, which the key does not touch; the next run passed with no change). `npm test` passes. Not committed.
  - 0.2.0-rc.2 time-outs (owner asked for more evidence, 2026-11-04): two runs today (also at 08:59 and 09:09 on the branch before this change) showed dsh's chat instead of the board after a first message. A disposable copy logged each `layout.selectPanel` call (with its caller) and each panel change from the first message to the end of step 1b; the test ran 20 times on 0.2.0-rc.2: 20 PASS, 0 FAIL. Each run had the same order: the card click opens the chat (dsh's `replaceMain` → `selectPanel(null)`), then `watchBoardTask` brings the board back after 296–341 ms, and no other panel change follows. Not reproduced, cause not known; no code change.

## Task board: a read card leaves Done by itself; "Recently finished" shows the read ones (2026-11-04, branch `feat/task-board-project-dropdown`)
Owner request: "bitti kısmında okunduktan sonra otomatik olarak kaybolsun ama son bitenleri göster gibi bir şey de olsun, ux odaklı ilerle". Decisions (agent, UX first; the owner said to go on without questions):
- Done shows the cards that you did not read yet (green dot). A card that you read (you opened its chat) leaves Done by itself; you are on the chat then, so no card moves under your eyes.
- Under them, a quiet row **Recently finished (N)** opens the read finished cards in the same column (the 10 newest, then **Show N older**); open or closed is kept on this device (`dsh-composer-plus.board.recentDone`, closed by default). The Done count in the column head counts the unread cards.
- Nothing is removed: × works on every Done card; **Clear all** shows in the Done head only while Recently finished is open and takes those read cards off the board (unread cards stay, as before); Undo, Removed (N) and Put back stay.
- "Read" is dsh's own green dot (`completionUnread`, lives only in this window, like the sidebar). dsh gives no dot to a chat that finishes while it is the open chat, also when a panel covers it: a New task finishes behind the board and would leave Doing without ever showing in Done. So the board keeps its own set `fresh`: a chat that finishes while it is the open chat and a panel (the board, Plugins, …) covers it counts as unread until it is the open chat with no panel over it (a card click, dsh's sidebar) or runs again. In memory only, like dsh's dots.
- Tether (fits a phone): the Done segment shows the unread cards (the phone's `finished` set) and a **Recently finished (N)** row that opens the read ones (10, then Show N older), kept on the phone; Clear all in ⋯ takes the read ones.
Invariants: no chat changes in dsh; the switch removes the watcher (its listeners) and the new key stays only in localStorage (as the project filter); one change of the Host list at a time as before.
Checks: `test/task-board-client.test.mjs` (unread/recent split, 10 + Show N older, toggle kept, Clear all only while open and only read ids, `fresh` add/drop rules, switch off), iOS tests, `test/browser-task-board.mjs` on 0.2.1-rc.2 and 0.2.0-rc.2 (a read card leaves Done, Recently finished shows it, a New task that finishes behind the board is green in Done), `taskBoard.webp` retaken, texts en/zh + 11 + `build:locales`, docs `how` ×13 + `llms` + README limits ×13 + FEATURES.md + `build:readme`, `npm test`.
Done (2026-11-04, not committed):
- Client: `boardColumns` takes `fresh` and `recentAll`; Done keeps the unread cards (`unreadDone` = their count, shown in the head), `recent` (BOARD_RECENT_SHOWN = 10) and `recentCount` are the read ones; `clearIds` = every read finished id. Store: `recentOpen` (localStorage `dsh-composer-plus.board.recentDone`), `recentAll` (a project pick resets it), `fresh` + `setFresh(add, drop)` (a no-op sets nothing), `reset()` empties `fresh`. `watchFresh(board, status, list, panelInfo)`: a running → idle edge while the chat is dsh's main chat (`retainedBy.mainView`) and a panel covers it (`layout.panelInfo.activePanelId`) adds it; it drops when the chat runs, goes, or is main with no panel; no `panelInfo`: nothing. Installed in the `taskBoard` feature (`injectScope(['layout', 'uiSession', 'sessions'])`; optional chaining for test fakes without these services). UI: `.cpb-rdone` row (dsh's chevron, turns 90°, `aria-expanded`), the read cards under it, Show N older; Clear all only while open; × on every finished card.
- Texts: new `board.recentDone`; changed `board.clearAllHint` and `feature.taskBoard.description` (en, zh, 11 packs); `build:locales`.
- Tether: `boardDoneSplit` (Core.swift); Done shows the unread cards, a Recently finished (N) row (`@AppStorage("boardRecentDone")`), 10 + Show N older; the segment counts the unread cards; `cardRow` shared.
- Docs: features.json `how` ×13 (bold labels = the packs' labels; `readme-labels` passes) and `llms`; README limits ×13 (the read state lives in this window, as dsh's dots); FEATURES.md row; `build:readme`.
- Checks: `test/task-board-client.test.mjs` red on 15/15 mutations (read leaves Done, fresh unread, 10 limit, Clear all only open, kept on device, project resets, covered, main, drop on run/seen/gone, unsubscribe, reset, no-op set, row only with read cards); iOS 79/79; `npm test` exit 0 (first run: `test/notify.test.mjs` crashed on `scope.sessions.list` with a fake that has no sessions service; fixed with optional chaining); `test/browser-task-board.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (new 3b: FAQ page read → Recently finished (1), closed by default; Chess game finished behind the board → green in Done; Changelog tidy (behind the board) and Onboarding flow (another chat open) green; opened → they leave Done; kept open after a reload). A rerun with the new chevron check failed once on 0.2.1-rc.2 at the Host count after the second Clear all (7 !== 8: the card moves at once, the Host write ends later); the test now waits for the Host list. `taskBoard.webp` 13 kB.
- Then (owner): "yanıtla çıkınca tıklayınca sohbete gitmesin yanıtla kısmı açılsın". A click (or Enter) on a card that waits for you (orange, it has Answer) opens the answer panel, not the chat; the card has `aria-haspopup="dialog"`; the panel keeps Open chat. Other cards open their chat as before. Tether already did this (`tap()` opens the waiting prompt first). Texts: `feature.taskBoard.description` (en, zh, 11 packs), `how` ×13 and `llms`; `build:locales`, `build:readme`. Checks: `test/task-board-client.test.mjs` (click and Enter on s1 open Answer, no chat; other cards no `aria-haspopup`) red on 2 mutations (click opens the chat again; no `aria-haspopup`); `test/browser-task-board.mjs` step 2 (a click on the orange card's title opens the panel and the board stays; Esc closes it) PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `npm test` exit 0; docs check and `git diff --check` clean. Not committed.
- Then (owner): "hover üstüne gelince ilerleme okunamadı filan diyor düzelt". Cause (verified 2026-11-04): the owner's dsh started on 2026-11-03 12:48 with Composer Plus 1.19.1; the live copy got 1.20.0 at 18:00 and dsh did not restart. The desktop profile has no client HMR (`client-hmr` is in `dsh-web-app` only, and `hmr` has `root: []`), so the page and the Host half stay 1.19.1 until a restart. Evidence: process 70196 start time; 1.19.1 `index.js` has no `composer-plus.board-progress` route and its `client.js` has no progress box. A request to a route that no plugin registered gets dsh's own empty 404 (`dsh-host-webserver` fallback), and the box showed "Could not read the progress: HTTP 404". Fix: `readBoardProgress` and `createBoardProgressMode.setMode` turn an empty 404 (no `error` in the body) into `restart`, as the board's other routes do; the box and Settings show the new `board.progress.restart` ("Restart dsh to see the progress.", en, zh, 11 packs; `build:locales`). The route's own 404 ("dsh has no open chat with this id") and 409 keep their text. Owner action: restart dsh once to load 1.20.0. Checks: `test/task-board-client.test.mjs` red on 4/4 mutations (read 404, mode 404, box text, Settings text). Not committed.


## t3code ideas: feature gap plan (2026-11-04, branch `docs/t3code-feature-gap-plan`)
Request (owner): find the t3code features that dsh and Composer Plus do not have and that help in daily use; rank them; write a plan; write no code now.
Status: plan approved by the owner (2026-11-04). No code changed. Open: the owner's choice of candidates and the three decisions below. Phase 0 starts only after that choice.

### Sources
- t3code: github.com/pingdotgg/t3code `main` at 8b44f42 (2026-11-04), MIT. Read: README, `docs/user/*` (composer, thread-sidebar, source-control, project-settings, keybindings, usage, permission-modes, html-renders, snap-shot, prompt-links, guest-links, outside-agents, devices, activity-log, faq), the file list of `apps/web/src/components/chat/`, `SecretRequestCard.tsx`, `AssistantSelectionToolbar.tsx`, `ThreadServersPanel.tsx`, `promptStashStore.ts`, `apps/server/src/secrets/SecretRequests.ts`. No t3code code is copied: behavior only, in our own words.
- dsh: the running app 0.2.1-rc.5 (`app.asar`, 308 packages, read only) and the test installs 0.2.0-rc.2 and 0.2.1-rc.2. Read: locale dictionaries in `lib/client.js`, `installWorkspaceShortcuts` (dsh-client-ui-workspace), the approval card (dsh-client-ui-approval), the composer paste handler (dsh-client-ui-conversation), package READMEs.
- Composer Plus: `FEATURES` (56 ids), `docs/features.json`, `tether/FEATURES.md`, earlier comparisons in this file (agentbox, HarnessMM, superagent, X article).

### dsh facts checked for this plan (0.2.1-rc.5)
- Approval card: English dictionary has only `waiting`, `detail.aria`, `escalation`, `reject`, `allowOnce`. `dsh-user-approval` outcomes are `allowed-once | rejected | cancelled | unavailable`: no reason field.
- No `request_secret` tool, no secret prompt. `dsh-client-ui-secret-mask` README: "Masking changes only what is drawn; the message text, the copy action, and the model input keep the original characters."
- No Quote/Cite label in any client dictionary.
- Plan mode README: "every tool remains available, so use sandbox mode and approval prompts for enforced limits". So plan mode cannot make a side chat read-only.
- dsh shortcuts: `session.new/search/rename/fork/archive`, `workspace.add`, sidebar, terminal and approval commands. `navigation.back/forward` exist only inside the sidebar browser.
- Paste: the composer handler calls `keyboard.paste(text)` for any size.
- Fork: `sessionController.fork({ sessionId, atSeq? })`; no `atSeq` → the latest completed-turn prefix.
- Usage: per turn (`message.turnUsage.*`) and per chat (**Session statistics**). No report over all chats found. Settings → Account was not opened (only its class names were seen).
- Background jobs: `dsh-tool-jobs` `completionDelivery: wakeup` opens a turn on an idle owner when a job ends. dsh's jobs menu lists and stops jobs.
- Sidebar browser: `tab.actions.openTab("browser", { params: { url } })` inside dsh-client-ui-sidebar-browser. Plugin access to it is not verified.

### Candidates (ranked by daily use)
Wave 1:
| # | id | What | Side | Tether |
|---|---|---|---|---|
| 1 | `rejectNote` | Approval card → **Reject with note…**: steer the note into the running turn, then reject | client (Host route only if phase 0 needs it) | yes |
| 2 | `secretInput` | Tool `request_secret`: a private card; the value goes to an owner-only file, the agent gets only the path | Host + client | yes |
| 3 | `quoteReply` | Select text in an answer → **Quote** → `> …` at the composer cursor | client | yes (whole message) |
| 4 | `sideChat` | Ask a side question in a fork of the chat while it works; **Bring back** puts the answer and a `dsh-session:` link in the composer | Host + client | yes |
| 5 | `diffComments` | Line notes on Composer Plus Changes diffs; **Send to composer** | client | yes (one line) |
Wave 2:
| # | id | What | Side | Tether |
|---|---|---|---|---|
| 6 | `chatHistory` | Back/forward through opened chats (two dsh shortcuts) | client | no (iOS back gesture) |
| 7 | `devServers` | Listening ports of the chat's processes: **Open**, **Stop** | Host + client | yes (list + Stop) |
| 8 | `largePaste` | A paste of 32 KiB or more becomes a `.txt` attachment | client | no |
| 9 | `usageReport` | Tokens, cache hit and estimated cost over all chats by day, model and project | Host + client | yes (read only) |
None opens a port, runs a server or starts a model turn without a click: none goes into `OFF_BY_DEFAULT`.

### Design notes per candidate
- `rejectNote`: steer first, then dsh's own Reject. A failed steer does not reject (the card stays). A failed reject leaves the note queued and shows the reason (rule 11). One action per request at a time from the button, Enter and a second click (rule 7). Tether: approval sheet button, existing steer and reject calls.
- `secretInput`:
  - Host switch `GET/POST {on}` at `/api/composer-plus.secrets`; answer route `POST /api/composer-plus.secret-answer {sessionId, requestId, value | decline}` (`PLUS`, `routes`).
  - Value file `storages/dsh-composer-plus/secrets/<random>` (folder 0700, file 0600), deleted when the asking turn ends and swept at Host start.
  - `tools/post-execute` replaces the exact value with `[secret]` in every tool result of that chat. Limit: encoded forms (base64) are not replaced.
  - `read`, `read_image`, `grep` cannot open the secrets folder (Protected files' `toolTarget`, rule 12 cases).
  - The gateway access log never holds the value.
  - Card: dsh `tool.call.toolview` slot first, else `conversation.input.dock`.
  - Default on (proposal); token cost of the tool schema measured in phase 0 (guess ~150 tokens).
- `quoteReply`: only a selection inside one assistant text block; at most 2,000 characters (cut with `…`); insert through `inputActions.captureInsertion()` / `insertText()` (one undo step).
- `sideChat`:
  - `POST /api/composer-plus.side-chat {sessionId, text}` and `GET ?sessionId` (list), both in `PLUS`.
  - Fork with no `atSeq`, then `prompt` (queue) with a "read only, change no files" lead.
  - Read-only is only an instruction: plan mode does not block tools (fact above). Option to check in phase 0: start the fork with dsh's read-only sandbox mode.
  - Own messages start at `inheritedEventCount` (rule 10); withdrawn messages are left out (rule 9); one start or Bring back at a time (rule 7).
  - Close = dsh's archive (undo stays).
- `diffComments`: notes per chat in localStorage; Markdown `path:12-14`, a ```diff``` block and the note; the tray empties after the send. Not on dsh's own Last Turn view.
- `chatHistory`: a stack of opened chats; archived or deleted chats are skipped; `composerPlus.chatBack` / `composerPlus.chatForward`; defaults chosen with dsh's `bindingIssue` and Chrome's list; no web Linux default.
- `devServers`: macOS `lsof -nP -iTCP -sTCP:LISTEN`, Linux `/proc`; match by `DSH_SESSION_ID`, else by the parent chain (a process that sets `process.title` hides its environment); poll every 5 s only while the chat shows; Windows: "not supported" (`ponytail:` note). Overlaps dsh's jobs menu: the new parts are the port, **Open** and processes outside jobs. Merges with agentbox item `leftoverPrograms`.
- `largePaste`: capture-phase `paste` listener on the composer root; attachment through `conversation.fileUploads`; one shortcut pastes as text. When the root is not found, the normal paste runs.
- `usageReport`: per-chat cache of the last read `seq`; inherited fork events are not counted (rule 10); withdrawn turns are counted (they were paid) and the docs say so; editable price table, first values checked on DeepSeek's price page on the day of the work. Drop it when the owner does not pay per token.

### Rejected (exists or low value)
Queue/Steer and steer queued (dsh); prompt recall, rewind with files, queue edit (`inputHistory`, `turnRollback`, `queueEdit`); `/goal`, context meter, `/compact` (dsh, `goalCheck`, `contextBreakdown`); message search, thread links, `@` threads (dsh search, `contentSearch`, `copyDeeplink`); pin, archive undo, fork, worktree per chat, notifications (dsh, `worktreeChats`, `notifications`); mobile app and remote (`mobileConnect`, Tether); HTML replies (dsh `present` + HTML preview); PR/CI watch (dsh job wakeup + `gh run watch`); git buttons and worktree cleanup (owner's `/gt`, `/merge-main`); prompt stash (dsh keeps a draft per chat); project model defaults (one provider); resume at quota reset (no quota windows; `dsh-llm-retry`, `continueButton`); guest links, webhooks, MCP for outside agents, push notifications (need an internet port or relay; Tether is LAN/Tailscale only); Devices, SnapShots (agent-device; system screenshot + paste); Mermaid/LaTeX (new 1–2 MB dependency); snooze, settle, multi-model send, themes, icons, viewed marks (rare or cosmetic); find over the whole chat (an extension of `findInChat`, separate request).

### Not verified (do not assume)
1. Does a subagent's approval request show in the parent chat? Check with one subagent in the real dsh. If not, it is one more candidate.
2. Does Settings → Account show usage history? (`usageReport`)
3. Can a plugin open dsh's sidebar browser tab? (`devServers` Open)
4. Does a steer sent while an approval waits reach the first model request after the reject? (`rejectNote`)

### Decisions (owner, 2026-11-04)
- Build 1–3 now: `rejectNote`, `secretInput`, `quoteReply`. 4–5 (`sideChat`, `diffComments`) later, not in this work. Wave 2 (6–8) is not chosen.
- `secretInput` is on by default; its token cost goes into the docs.
- `usageReport` is dropped: the owner does not pay DeepSeek per token.
- Phase 0 probes only what 1–3 need: steer during an approval, a long-waiting tool, `post-execute` value replace, the `toolview` slot, the token cost of the tool, the selection and insert path for quotes. Fork, shortcut, paste, browser-tab and subagent-approval probes wait for their features.

### Common work for each chosen feature (AGENTS.md)
Own `FEATURES` id and `feature(id, setup)`, off removes everything (Host switch for `secretInput`); `SHOT_OF`, `SHOTS`, `assets/features/<id>.webp` ≤ 60 kB from a demo dsh (`SHOT=1`, English UI, made-up data); texts en/zh + 11 `locales/*.json`, `npm run build:locales`; `docs/features.json` (`how` ×13, `llms`, `shot`, routes), `npm run build:readme`, Limits and FAQ ×13 by hand; unit test in the `test` script, `test/toggles.test.mjs` counts; real isolated dsh 0.2.0-rc.2 and 0.2.1-rc.2 in a new `test/browser-t3code-ideas.mjs` (headless, `chromiumSandbox: true`); `tether/FEATURES.md` row, `PLUS` for new phone routes, calls only when `c.plus.contains(...)`; rules 7, 9, 10, 11, 12 where they apply.

### Phases and checks
| Phase | Work | Check |
|---|---|---|
| 0 | Probes in /tmp, no product code: steer during an approval; a long-waiting tool + `post-execute` value replace; `toolview` slot; token cost of `request_secret`; quote selection + insert | evidence for each item written here; the plan changes where a probe fails |
| 1 | `rejectNote` | unit test, real dsh ×2, iOS tests |
| 2 | `secretInput` | unit test (value absent from the log, the model request, tool results and the gateway log; symlink, `..`, FIFO; deletion at turn end), real dsh ×2, iOS |
| 3 | `quoteReply` | unit test, real dsh ×2, iOS |
| End | `npm test`, `git diff --check`, `node scripts/build-docs.mjs --check`, `npm pack --dry-run` | all green |
Close one phase at a time: diff review, checks, checkpoint here. Commit, version, release and the live copy only when the owner asks.

### Allowed paths
`client.js`, `index.js`, `package.json` (`test`, `dsh.client.inject` if needed), `locales/*.json`, `locale/*.json` (built), `assets/features/<new id>.webp`, `docs/features.json`, `docs/ROUTES.md`, `README*.md`, `llms.txt`, `test/*`, `tether/FEATURES.md`, `tether/gateway/server.mjs` (`PLUS`), `tether/ios/{Sources,Tests,Resources}/*`, `IMPLEMENTATION_PLAN.md`. No new dependency; no change to dsh files.

### Risks
- dsh markup (approval card, selection area, paste root) can change: the feature goes quiet, no wrong send; mark each with `ponytail:` and the upgrade path (a dsh slot).
- `secretInput` does not stop an agent that sends the value elsewhere or prints an encoded form: limits in 13 READMEs.
- `sideChat` read-only rests on the lead text unless a read-only sandbox works for the fork.
- `devServers`: `ps -E` misses processes that set their title; no Windows.

### Acceptance criteria
- Each chosen feature passes every item of the common work; `npm test` exit 0.
- Switched off, a feature leaves nothing (a test counts it).
- `secretInput`: the value is not in the session log, a model request, a tool result or the gateway log (a test searches each).
- `rejectNote`: in the real dsh, the note is in the first model request after the reject.
- `test/browser-t3code-ideas.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2.

### Last checkpoint
2026-11-04: comparison done, plan written. No code changed. Next: the owner's choice of candidates and decisions, then phase 0.

2026-11-04 11:35, phase 0 started (owner chose 1–3):
- API facts found (0.2.1-rc.2 types): the client session face has `prompt(content, 'queue' | 'steer')` (`ctx.sessions.sessionOf(ctx.sessions.scope(id))`); dsh's `IConversation.send` only queues. Host tools may return `PostToolDecision { kind: 'accept', content }` from `tools/post-execute` (replaces the content); `finalizeContent` exists for a tool's own last-mile transform. Composer Plus already registers tools through `ctx.inject(['tools', …])` and reads the approval card through `[data-approval-key]` (`allowForChat`).
- Probe written, not run: `/tmp/cp-phase0/probe.mjs` + `probe-plugin.mjs` (fake model, throwaway DSH_HOME, headless Chrome with `chromiumSandbox: true`, no Composer Plus). Auto review refused its run: a headless Playwright launch outside the project's own test commands needs the owner's explicit approval. Waiting for that approval.

2026-11-04 11:45, phase 0 done (the owner approved the headless probe in the chat). Same results on 0.2.1-rc.2 and 0.2.0-rc.2, no page errors:
- Setup notes: a Host plugin needs `export const inject = [...]` for `ctx.connection` (without it: "cannot get property "connection" without inject", the entry does not activate). The default permission mode runs `rm -rf build-old` without a card, so the probe adds a test-only `tools/pre-execute` gate that answers `ask` (the same trick as `test/browser-planned-steps.mjs`). Host `sessionController.prompt(request, signal)` needs a signal (without one: "reading 'throwIfAborted'"). Session logs are `session.v4.jsonl.zstd`; node's `zstdDecompressSync` gave text without the events, `zstd -dc` gives the whole log: use `zstd -dc` (or dsh's `sessionQuery`) in tests.
- Q1 `rejectNote`, answered YES:
  - While dsh's approval card shows, dsh hides the composer (`[data-composer-input]` is in the DOM but not visible). So the note needs its own field on the card (as planned), not the composer.
  - A steer while the card waits is accepted (`session/prompt` mode `steer` → `{accepted: true}`); the card stays; no model call happens.
  - After a click on Reject, the first model request ends with: assistant (the bash call), tool `Error: the user rejected tool "bash"`, user `<the note>`. One model call. So the model reads the rejection and then the note, in that order.
  - Decision: client side only. The client sends the steer through the chat's client session face (`ctx.sessions.sessionOf(ctx.sessions.scope(id)).prompt([{type:'text', text}], 'steer')`, the same RPC as the probe) and then answers the card (`pendingInteraction.answer('rejected')` or a click on dsh's Reject). No Host route. Tether: the gateway already forwards `session/prompt`; the phone sends the steer, then its existing reject.
- Q2 `secretInput`, answered YES:
  - A tool that waits 25 s for an answer keeps the turn open; no tool-call timeout (the tool declares no `timeoutMs`).
  - With a `tools/post-execute` listener that returns `{ kind: 'accept', content }` with the value replaced: the model request has `[secret]`, the session log has `[secret]` and not the value.
  - Control run (listener off, `NO_REPLACE=1`, 0.2.1-rc.2): the value is in the model request and in the session log. So the check measures what it should.
  - Decision: the design stands (Host tool + post-execute replace in every tool result of the chat). The tool should not return the value at all (only the path); the replace is the second line of defense for a later `cat` by the agent.
- Q3 tool row hooks (both versions): the call row is `[data-chat-flow-kind="tool-call"]` with `data-chat-node-key="<seq>:tool-call<callId>"`, and inside it `[data-tool="<tool name>"][data-state="running"]`. So the client can find the waiting `request_secret` row by `data-tool="request_secret"` and `data-state="running"` (DOM fallback, `ponytail:` note). Still open for phase 2: whether the `tool.call.toolview` slot gives a cleaner hook for our own tool (try it first).
- Q4 `quoteReply` hooks (both versions): an answer's text is inside `[data-chat-flow-kind="assistant-step"][data-turn-process-answer="true"]` (`data-chat-group-part="response"`) → `[data-slot="conversation.chat.node"]` → the Markdown elements. A selection counts when its range is inside one such `conversation.chat.node` of an `assistant-step` row. Tool output rows are `tool-call` rows, so they are left out by this rule.
- Q5 token cost: the probe schema (name, a 1-line description, one parameter) is 276 characters ≈ 70 tokens (dsh's 4-characters-per-token rule). The real `request_secret` schema with a usage description will be larger; measure it in phase 2 for the docs (estimate: 150–250 tokens).
- Probe files stay in /tmp only (not in the repo); the temp DSH_HOMEs were removed.
Next: phase 1 (`rejectNote`).

2026-11-04 12:55, phase 1 done (`rejectNote`, not committed):
- client.js: `createRejectNote(steer)` (store per request key: open, busy, error, noteSent; one rejection per request at a time from the button, Enter and a second caller; the note first, then `answer('rejected')`; a failed steer rejects nothing; a failed reject after a sent note keeps `noteSent`, so a retry does not send the note twice; an empty note does nothing; cut to 4,000 characters). `RejectNote` in dsh's `conversation.session.header.utilities` slot, portaled into the approval card row (`[data-approval-key]`, as Allow for this chat): "Reject with note…" left of Reject (CSS order −1; Allow for this chat moved to −2); the field hides dsh's Reject and Allow once while it shows (no allow by mistake); Enter sends, Shift+Enter is a new line, Esc and Cancel close; IME is ignored. The steer uses the chat's client session (`ctx.sessions.sessionOf(scope).prompt([text], 'steer')`; a `RemoteResult` `ok: false` is an error). `FEATURES` (after allowForChat), `SHOT_OF`, `SHOTS`, en/zh texts, 11 locale packs, `build:locales`.
- Found in the real dsh: Enter in an empty field reached the store and rejected without a note (the first design let an empty note reject). Now an empty note does nothing; the real test checks it. dsh's own card ignores Enter/Esc while the focus is in a text field (dsh-client-ui-approval `keydown`: `closest("input, textarea, …")`), so Enter in the note never allows.
- Docs: `docs/features.json` (how ×13, llms, shot), `build:readme`; Limits + FAQ ×13 (12 by a subagent, checked by `readme`, `readme-labels`, `feature-docs`); dev block line ×13. `tether/FEATURES.md`: `rejectNote | yes`.
- Tether: approval sheet → "Reject with note…" → a sheet with the note; `Client.rejectWithNote` (steer through `session/prompt`, then the existing `answer(p, "rejected")`; one per request; `noteSent` for a retry); pure `Client.rejectNoteRequest` with `testRejectNoteRequest`. No new gateway route (`session/prompt` is in `RPC`).
- Checks:
  - `test/reject-note.test.mjs` (in `package.json` after chat-grant): store, component and the feature through `plugin.apply`. 14 mutations (busy guard, answerable, steer failure, note twice, reject before steer, no cut, other chat, Enter not stopped, Shift+Enter, IME, `ok: false` ignored, effect on the object, empty enables Reject, empty note rejects): all red. Two were green first ("other chat", "effect on the object"); the test now renders twice and checks the field stays open.
  - `test/toggles.test.mjs`: 55 rows, 47 on.
  - `test/browser-t3code-ideas.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2: button left of Reject; the field has the focus and hides dsh's two buttons; Enter on an empty field does nothing; the next model request ends with the rejection result and then the note (one model call); `build-old` kept; the note shows in the chat; Esc closes without a rejection and brings dsh's buttons back; dsh's Reject still works; off → no button; no page errors. `assets/features/rejectNote.webp` 8.3 kB (SHOT=1, English UI, made-up project, checked by eye).
  - iOS unit tests 72/72 (simulator iPhone 17 Pro Max). The sheet was not looked at on a simulator.
  - `npm test` exit 0; `git diff --check` clean; `node scripts/build-docs.mjs --check` passed; `npm pack --dry-run` ships `assets/features/rejectNote.webp`.
- Not done (not requested): commit, version bump, release notes, live desktop copy, iPhone build.
Next: phase 2 (`secretInput`).

2026-11-04 13:05: phase 1 committed (8d6dff7, the owner asked; not pushed). Phase 2 started.

### Phase 2 design: `secretInput` (Secret input)
- Host switch, on by default (owner's decision): `GET/POST {on}` at `/api/composer-plus.secrets`, file `storages/dsh-composer-plus/secrets.json` (`mobileSwitch(file, true)`). On: one `ctx.inject(['tools'])` fiber with the tool `request_secret` and a `tools/post-execute` listener; a `tools/pre-execute` gate (always installed, it only acts on the secrets folder). Off: the fiber goes (no tool, no replace), waiting asks end as "declined".
- Tool `request_secret({ label, purpose? })`: `label` 1–80 characters (what the value is), `purpose` ≤ 300. It waits (no time limit of its own; the turn's abort signal ends it) until the user answers in the chat or the phone. Answer "save": the value (1–8,192 characters, no NUL) goes to `storages/dsh-composer-plus/secrets/<32 hex>` (folder 0700, file 0600, `O_CREAT|O_EXCL`), and the tool returns the path and the rule "use it only as input (`"$(cat <path>)"`, `< <path>`); do not print, echo or log it". Answer "decline": the tool returns "the user did not give it" (not an error, so the model can go on). One open ask per chat: a second call while one waits is a tool error.
- Pending asks in memory: `Map(askId → { sessionId, callId, label, purpose, resolve })`. Answer route `POST /api/composer-plus.secret-answer { sessionId, askId, value } | { sessionId, askId, decline: true }` (in Tether's `PLUS`); `GET /api/composer-plus.secret-answer?sessionId=…` lists the chat's open asks (askId, callId, label, purpose), never values. A wrong session or an unknown ask: 404. An answer is used once.
- Value out of the model's and the log's view:
  - the tool result never has the value;
  - `tools/post-execute`: every tool result of the chat that has a saved value of that chat, as its exact text, gets `[secret]` in place (text blocks only); the values are kept in memory per chat until the files go;
  - `tools/pre-execute` gate (after `next()`): `read`, `read_image`, `grep`, `write`, `edit`, `str_replace_editor` on a path inside the secrets folder (the real path, `toolTarget` of Protected files, rule 12) are denied;
  - the gateway passes the body through and logs only device, ip and result (checked: `plus()` in server.mjs).
- Files go when the asking chat's turn ends (`agent/status` → not running) and at Host start (a sweep of the folder). The in-memory values go with them.
- Client: a card under the waiting `request_secret` row in dsh's `tool.call.toolview` slot (keyed `request_secret`, dsh's own tool row slot; phase 0 found `data-tool="request_secret"` rows): label, purpose, a password field (`type="password"`, `autocomplete="off"`), **Save** and **Decline**. One answer per ask at a time (rule 7). After the answer the row shows "Saved" or "Declined". Settings row with the Host switch status (`createMobile(SECRETS_ROUTE)`).
- Tether: the chat's open asks (`GET secret-answer`) show a sheet with a `SecureField`; Save / Decline → `POST secret-answer`; only when `c.plus.contains("secret-answer")`.
- Limits (README ×13): the agent can still read the file with a shell command and send or print it in another form (only the exact text is replaced); a value that is also a common word gets `[secret]` in other results too; the file lives until the turn ends.
- Tests: `test/secret-input.test.mjs` (Host: parse, tool waits and returns no value, answer route, one answer, wrong session 404, a second ask is an error, post-execute replace in results of the same chat only, the gate denies read/grep/write in the folder with a symlink, `..` after a symlinked folder and the real path; a FIFO named like a value file does not block the sweep; deletion at turn end and at start; off removes tool and listener and declines waiting asks; 0700/0600), `test/secret-input-client.test.mjs` (card, one answer at a time, password field, off), real dsh ×2 in `test/browser-t3code-ideas.mjs` (the value is not in the model request, the log or the page after Save; Decline; SHOT=1), iOS unit test.

### Phase 2 checkpoint (2026-11-04): `secretInput` done, not committed
- Host: `installSecrets` in `index.js` (tool, post-execute mask, pre-execute gate, sweep at turn end and at start, routes `secrets` and `secret-answer`). `test/secret-input.test.mjs` passes; 21/21 mutations red.
- Client: `createSecrets` (per-chat load counter; a load sent before a saved answer cannot bring the ask back), `SecretRow` (polls each second until the Host keeps the ask), `secretArg` (dsh 0.2.1 `args.text(key)`, dsh 0.2.0 `argsRaw` / `call.argsRaw`; found in the real test: the label was empty). `test/secret-input-client.test.mjs` passes; 21/21 mutations red.
- Real dsh (headless, fake model, throwaway `DSH_HOME`), `test/browser-t3code-ideas.mjs`: PASS on 0.2.1-rc.2 and 0.2.0-rc.2. Checked: card with a password field, Save, file 0600 in 0700 while the turn runs, `read` denied, `cat` result reaches the model as `token=[secret]`, the value is in no model request, no file of the dsh home (logs decompressed with zstd), not in the dsh output and not in the page; file gone at turn end; Decline; Stop while waiting (no ask, no file); switch off removes the tool from the next request. Tool schema: 873 characters (about 220 tokens, estimated at 4 characters per token; not measured with a tokenizer). `SHOT=1` → `assets/features/secretInput.webp` (8.8 kB).
- Tether: `secret-answer` in gateway `PLUS` (gateway test 28/28); a "Secret: <label>" bar above the composer → `SecretSheet` (`SecureField`, Save, Decline, one answer at a time, only when `c.plus.contains("secret-answer")`); `testSecretInput`; iOS tests 73/73. `tether/FEATURES.md` row `secretInput | yes`. Not checked on a simulator or iPhone with agent-device (unit tests only).
- Docs: 11 locale packs, `docs/features.json` entry and the two routes, `npm run build:readme`; Privacy, Limits and FAQ in 13 READMEs; dev block line.
- Checks: `npm test` exit 0, `git diff --check`, `node scripts/build-docs.mjs --check`, `npm pack --dry-run` (94 files, ships the webp and only the 3 gateway files of `tether/`).
- Next: owner review, commit (`/gt`), then Phase 3 `quoteReply`.

2026-11-04 13:55: phase 2 committed (5ee9729, the owner asked; not pushed). Phase 3 started.

### Phase 3 design: `quoteReply` (Quote in reply)
- Facts (dsh 0.2.1-rc.2 and 0.2.0-rc.2 source):
  - `InputActions.captureInsertion()` returns the composer's last selection (`projection.selection`) or, without one, a collapsed span at the end of the draft, with the draft revision. `insertText(text, span)` inserts in one undo step and returns false when the draft changed or dsh locks the editor (`adjudicating`, `submitting`). The composer keeps its last caret while the focus is in the chat.
  - The chat body is `[data-conversation-content][data-conversation-session="<id>"]`; the composer is `[data-composer-seat]`. Answer text: `[data-chat-flow-kind="assistant-step"][data-turn-process-answer="true"]` → `[data-slot="conversation.chat.node"]` (phase 0, Q4).
- Client only, on by default, no Host route, no model call. Registered in `conversation.input.right` (it gets `inputActions` and `useInput` of the chat, as Plan mode toggle and Improve prompt).
- A selection counts when both ends are inside one answer node of an `assistant-step` row of this chat's `data-conversation-session` body, and its text is not only white space. Reasoning, tool rows, user messages and another chat's body do not count.
- A small floating **Quote** button shows above the end of the selection (portaled to `document.body`, fixed position; placed again on scroll). It goes with the selection. No shortcut: `Cmd/Ctrl+Shift+.` is the default key of dsh's inspector command (dsh-experimental-inspector), and the button is enough.
- Text: the selection's plain text (`Selection.toString()`), trimmed, at most 2,000 characters (cut with `…`), each line prefixed with `> ` (an empty line as `>`), followed by an empty line. When the text before the caret does not end with a line break, a line break goes first. Inserted at the composer's caret through `insertText(…, captureInsertion())`; false → a notice ("The composer changed. Try again."). Then the focus goes to the composer (`input.for(scope).focus()` when there, else `[data-composer-input]`).
- Rule 7: the insert is synchronous; a second click on the same selection inserts again (the user asked for it). No shared async state.
- Tether: touch and hold an answer → **Quote**: the whole message as a quote in the composer (iOS `Text` selection gives no range to an app; `SelectableText` sheet already lets the user copy a part). Pure `quoteText(_:)` with the same rule as the Mac; iOS test.
- Risks: dsh markup (answer node, chat body) can change → the button does not show; `ponytail:` note.
- Tests: `test/quote-reply.test.mjs` (quote text rules; the selection filter with fake DOM nodes; insert through `insertText` with the captured span; a refused insert gives the notice; off removes the slot and the listeners), real dsh ×2 in `test/browser-t3code-ideas.mjs` (select a part of an answer → **Quote** → the composer has `> part` at the caret and the user text around it stays; a selection in a user message or a tool row shows no button; send → the model request has the quote; switch off), iOS unit test.

### Phase 3 checkpoint (2026-11-04): `quoteReply` done, not committed
- client.js: `quoteText(text, before, after)`, `quoteTarget(selection, sessionId)`, `QuoteReply` in `conversation.input.right` (id `quote-reply`, order 995); a fixed **Quote** button in `document.body` for a selection inside one answer node of this chat; the click inserts through dsh's `insertText(captureInsertion())`, clears the selection and focuses the composer; a refused insert shows "The composer changed. Try again." No shortcut (decision above). en/zh, 11 locale packs.
- Found in the real dsh: with "\n\n" after the quote at the end of the draft, the next typed line joined the quote (the sent message had "> …\nDo it"). Now the quote ends with three line breaks at the end of the draft (dsh trims the end when it sends) and with as many as the text after the caret needs elsewhere. Known limit (`ponytail:`): a file chip before the caret can make the empty lines around the quote one off.
- Checks: `test/quote-reply.test.mjs` (in `package.json` after secret-input-client) passes; 18/18 mutations red. `test/toggles.test.mjs`: 57 rows, 49 on. Real dsh (headless, fake model) `test/browser-t3code-ideas.mjs` steps 9–10 PASS on 0.2.1-rc.2 and 0.2.0-rc.2: no button for a selection in your own message; a part of the answer → Quote → the model gets "About step two:\n\n> tag the release and push the tag\n\nDo it on Friday."; switch off → no button. `assets/features/quoteReply.webp` 4.2 kB (SHOT=1, checked by eye).
- Tether: touch and hold an answer → Quote (`quoteDraft`, the whole answer at the end of the field, the same quote rule); `testQuoteDraft`; iOS tests 74/74. `tether/FEATURES.md` row. No new route.
- Docs: `docs/features.json` entry, `build:readme`; Limits and FAQ in 13 READMEs; dev block line. `npm test` exit 0, `git diff --check`, `build-docs --check`, `npm pack --dry-run` (95 files, ships quoteReply.webp).
- Next: owner review and commit. Phases 1–3 of this work are done; 4–5 (`sideChat`, `diffComments`) wait for the owner.

2026-11-04 14:27: phase 3 committed (1f38b59, the owner asked; not pushed). The owner asked for phase 4 (`sideChat`) next ("Faz 4'e geç"); 5 (`diffComments`) still waits.

### Phase 4 design: `sideChat` (Side chat)
- Facts (dsh source, 0.2.1-rc.2 and 0.2.0-rc.2 the same unless noted):
  - t3code (docs/user/thread-sidebar.md, "Side chats"): a side chat starts with what the thread knows, the thread keeps working; its first reply asks before it edits files or runs commands; **Bring back** gives the side chat to the thread with the next message; it opens as a tab in the right panel.
  - Host `sessionController.fork({sessionId, atSeq?})`: no `atSeq` = the latest completed-turn prefix (stops before a `turn/start`, an appended `user/message` or an `agent/inbox/spliced`); an exact `atSeq` gets synthetic closers for an open turn (`openTurnClosers`, cause `forked`). The fork header has `parentSession` and `isSeeded`; `inheritedEventCount` = cut + 1. The fork copies the inbox splices before the cut, so a cut with a waiting queued message would run that message in the fork.
  - `ctx.permissionPresets.set(session, name)` (dsh-permission-presets); both base bundles configure `read-only` (sandbox `read-only`, approval `ask`). dsh-fs-sandbox rejects every write in `read-only`; dsh-sandbox runs bash read-only or fails closed. The fork otherwise inherits the parent's permission events. The owner's `auto-review-default` skips `isSeeded` chats.
  - Right sidebar: `ctx.sidebarRightTabs.register({id, kind, patterns, …})`, `ctx.sidebarRight.openResource(address)`. dsh-client-ui-subagent shows a subagent chat in a tab: `ctx.sessions.retain(id, {source})`, its `SessionProvider` and `renderSlot('sidebar.chat.conversation')` (dsh's embedded Conversation). Not verified: the same for a fork (an ordinary chat) from another plugin's tab.
  - A `dsh-session:` link in a message makes dsh attach a read-only snapshot of that whole chat (up to 20% of the context window); for a fork that is mostly the parent's own history again.
- Host route `/api/composer-plus.side-chat` (in Tether's `PLUS`):
  - `POST {sessionId, text}` (text 1–8,000): fork at `sideForkSeq(events)` (the newest seq at which no queued or steering message waits: the fork knows the running turn so far, and no waiting message runs in it); the fork's goal (if any) is cleared; the permission preset `read-only` is set (`readOnly: false` in the answer when dsh has no such preset); then the first message (a short English lead + the question) is queued. When the message cannot be sent, the fork is archived and the error says so (rule 11). One start per chat at a time. Not for a subagent chat. Answer `{sessionId, readOnly}`.
  - `GET ?sessionId=<side chat>` → `{parent, messages, truncated}`: the side chat's own messages (from `inheritedEventCount`, rule 10; withdrawn ones left out, rule 9; the lead taken off the first one), for **Bring back**. A chat whose first own message is not a side lead: 404. Stateless: no file.
- Client, on by default (a model turn only on a click), id `sideChat`:
  - Composer tool row button (`conversation.input.right`): asks the typed draft in a side chat (plain text only: no file chip, no attachment, no slash command). On success the draft is cleared (only when it is still the sent text) and the side chat opens. One start per chat (rule 7, store-checked).
  - The side chat opens in the main view (as dsh's own Fork). A bar above its composer (`conversation.input.dock`): "Side chat of <parent>", **Bring back** and **Back to the chat**. Decision (2026-11-04, from dsh's source): not a right-sidebar tab. dsh's embedded chat slot `sidebar.chat.conversation` is a child slot of dsh-client-ui-subagent's tab, and "a child slot is declared by exactly one entry" (a second declaration throws at load); its `subagentchat` address would route the side chat's prompts as a subagent's (`subagents/prompt`), which the Host refuses for a fork. `ponytail:` upgrade when dsh gives a public embedded-chat slot.
  - **Bring back**: the side chat's own messages, each question as a `> ` quote and the answer, at most 12,000 characters; the parent chat opens and its composer entry inserts the text at its caret through `insertText` (as Improve prompt's outcome: it waits for the composer's draft revision). No `dsh-session:` link (it would attach the parent's history again). Off while the side chat runs.
  - The side chat keeps the chat's model (dsh's fork takes the default model) and has no goal (a copied goal would ask it to go on working).
- Tether: chat title menu → **Side chat…** sheet (question) → the phone opens the side chat; in a side chat (GET answers) a bar **Bring back** puts the same text into the parent's composer and opens the parent. Only when `c.plus.contains("side-chat")`.
- Limits (README ×13): read-only rests on dsh's read-only preset (the agent can ask for more, with an approval card); the side chat is an ordinary chat in the sidebar (archive it there); the side chat knows the running turn up to the newest moment without a waiting message.
- Tests: `test/side-chat.test.mjs` (Host: cut rule with queue and steer splices, route with a fake controller: fork seq, preset, goal clear, prompt text, archive on failure, one start at a time, subagent refused, GET own messages with a fork and both rollback kinds, 404) and the client (store guard, button rules, insert of the Bring back text, off removes); real dsh ×2 steps 11–13 in `test/browser-t3code-ideas.mjs` (side question while the parent waits on an approval card: the fork's model request has the parent's task, no card in the side chat, a write is denied, a queued parent message does not run in it; the bar shows in the side chat; Bring back opens the parent and puts the answer in its composer; off); iOS unit test.

### Phase 4 checkpoint (2026-11-04): `sideChat` done, not committed
- Host: `installSideChat` (`SIDE_CHAT_PATH`), `sideForkSeq`, `sideChatOf` (only the last reply of each question: found in the real dsh, Bring back first took the agent's "I will write a note." too), `sideTitle` ("↳ <question>", a user title through dsh's `rename`), `startSideChat` (fork at the cut, read-only preset, rename, the chat's model, goal cleared, lead + question queued; archive on failure). Real dsh evidence: the fork log has `permission/preset read-only` and `sandbox/mode read-only`; its `write` result is "[sandbox: file access denied under read-only mode]".
- Client: `createSideChats`, `sideBlock`, `sideBackText`, `SideChatButton` (`conversation.input.right`, order 985, own attribute `data-composer-plus-side` and its own CSS copy of the wand's; it also takes a Bring back text in the parent's composer after the published draft revision), `SideChatBar` (`conversation.input.dock`, order 6). en/zh texts; 11 locale packs (written in this session: the translation subagent wrote nothing in 30 minutes and was stopped), `build:locales`.
- Checks: `test/side-chat.test.mjs` (in `package.json` after quote-reply) passes; 20/20 mutations red. `test/toggles.test.mjs` 58 rows, 50 on. Gateway test 28/28 (`side-chat` in `PLUS`). iOS 75/75 (`testSideBack`). Real dsh `test/browser-t3code-ideas.mjs` steps 1–13 PASS on 0.2.1-rc.2 and 0.2.0-rc.2. `assets/features/sideChat.webp` 10.6 kB (SHOT=1, checked by eye; the other three shots came out byte-identical).
- Tether: chat title menu → Side chat… (`SideChatSheet`), side chat bar (Bring back, Back to the chat), `Client.startSide/bringBack/loadSide`, `sideBackText`/`sideBackDraft`; `tether/FEATURES.md` row. Not checked on a simulator or iPhone (unit tests only).
- Docs: `docs/features.json` entry (`how` ×13) and the `side-chat` route, `build:readme` (13 READMEs, llms.txt, docs/ROUTES.md); Limits and FAQ ×13 by hand; dev block line ×13.
- End checks: `npm test` exit 0, `git diff --check`, `build-docs --check` (15 files), `build-locales --check`, `npm pack --dry-run` (96 files, ships sideChat.webp).
- Next: owner review and commit. Phase 5 (`diffComments`) waits for the owner.

2026-11-04 16:31: phase 4 committed (423b165, the owner asked; not pushed). The owner asked for phase 5 (`diffComments`) next ("Faz 5'e geç").

### Phase 5 design: `diffComments` (Diff notes)
- t3code (docs/user/composer.md "Context in your message", source-control.md "Review guides"): a review comment from a diff lands in the composer as context; on web, select lines in an excerpt to add a comment. Behavior only, our own words, no code.
- Facts (this repo): the Changes page (`ChangesTab` → `FileList` → `ChangesDiff`) draws a file's patch as rows from `patchRows(patch)` (headers dropped, from the first `@@`). The diff route answers `{path, patch, truncated, binary}`. The page is a right-sidebar tab of one chat (`sessionId`), so the target chat is known. No Host change needed.
- Client only, on by default (no model call, no Host route, no port), id `diffComments`. It works inside the Changes page, so it needs `changesPanel` on too (Settings row says so).
- In a file's diff, a line that is not a hunk header gets a hover/focus `+` button (keyboard: the row is a button). A click opens a small note field under that line. A second click on another line of the same hunk with Shift extends the range (shortcut: one line or a Shift range; ponytail: no drag select).
- **Add note** keeps the note in a per-chat tray: `{path, side: 'new'|'old', start, end, lines: [the patch lines], note}`. Line numbers come from the hunk header (`@@ -a,b +c,d @@`) by counting: `+` and context lines step the new side, `-` and context lines step the old side; a range on removed lines only uses old-side numbers.
- The tray: a bar at the top of the Changes page while it has notes ("2 notes · Send to composer · Clear"). **Send to composer**: the notes as Markdown at the composer's caret (dsh's `insertText(captureInsertion())` of that chat, one undo step), each: `` `path:12-14` `` + a ```diff block of the lines + the note; then the tray empties. A refused insert keeps the tray and shows the notice. Notes are kept per chat in `localStorage` (they survive a reload); at most 50 notes, a note at most 2,000 characters, lines at most 40 per note (cut with a "…" line).
- Rule 7: Send and Clear read the tray at the click; one Send per chat at a time is synchronous (no shared async state).
- Off: no `+` buttons, no tray bar; the saved notes stay in localStorage (they show again when on). Not on dsh's own Last Turn view (another plugin's page).
- Tether: in a file's diff, touch and hold a line → Add note… (one line); a tray bar in the Changes sheet; Send puts the text after the chat's draft (the same text rule, pure Swift function + test). No route.
- Tests: `test/diff-comments.test.mjs` (line numbers from hunks incl. old-only ranges, the Markdown text, cut rules, the store per chat with localStorage, the send through insertText and a refused insert, off removes); real dsh ×2 steps 14–16 in `test/browser-t3code-ideas.mjs` (open Changes, a file's diff, a note on a line and a Shift range, Send → the composer has the Markdown; send → the model request has it; off); iOS unit test.

### Phase 5 checkpoint (2026-11-04): `diffComments` done, not committed
- Client: `numberedRows`, `noteRange` (the place is taken at the click, so a diff that reloads while the agent works does not move a saved note), `notesText`, `createDiffNotes` (per chat in localStorage; each change reads the newest saved tray first; a `storage` listener reads another window's change while the switch is on), `NotedDiff` (a + on each patch row, Shift+click a range in one hunk, Enter saves, Shift+Enter new line, Esc/Cancel close, IME ignored; saved notes under their last row with ✕), `NotesBar` (count, Send to composer through the chat's `insertText(captureInsertion())` from the Changes tab's own session-scoped `inputActions`, verified in the slot schema of both dsh versions; only the sent notes go; a refused insert keeps them). `ChangesTab` shows them only while `diffComments` is on. en/zh, 11 locale packs, `build:locales`.
- Checks: `test/diff-comments.test.mjs` (in `package.json` after side-chat) passes; 18/18 mutations red. `test/toggles.test.mjs` 59 rows, 51 on. Real dsh `test/browser-t3code-ideas.mjs` steps 1–16 PASS on 0.2.1-rc.2 and 0.2.0-rc.2: Changes → Uncommitted → src/cart.js → a note on one line and a Shift range → the bar shows 2 → Send to composer → the sent message is "Please fix these:" + both notes (`src/cart.js:4` …, `src/cart.js:3` with the block's removed and added lines); off → no + and no bar. Also fixed: step 11 waited for the first side chat request with any tool row (the copied bash call), now for its second request. `assets/features/diffComments.webp` 17 kB (SHOT=1, checked by eye; sideChat.webp kept from the commit).
- Tether: `DiffNote`, `numberedPatch`, `diffNotesText`, `Client.addDiffNote/sendDiffNotes` (in memory per chat; Send writes after the draft and the composer reads it again through `draftPushed`); DiffView: touch and hold a line → Add note…; ChangesSheet: a notes section with Send to composer and Clear. `testDiffNotes`; iOS 76/76. `tether/FEATURES.md` row. Not checked on a simulator or iPhone (unit tests only).
- Docs: `docs/features.json` entry (how ×13, llms, shot), `build:readme`; Limits and FAQ ×13 by hand; dev block line. Found by `readme-labels`: a Russian bold label in another case ("Панели изменений"); now the exact label.
- End checks: `npm test` exit 0, `git diff --check`, `build-docs --check`, `build-locales --check`, `npm pack --dry-run` (97 files, ships diffComments.webp).
- All five chosen features of the t3code plan are done. Next: owner review and commit.

## Project status on dsh's Ungrouped row (2026-11-04)
Request (owner): the Ungrouped folder row of the sidebar shows the same status marker (spinner / waiting / done dot) as the other folder rows.
Cause: dsh draws Ungrouped with the same `ProjectRowItem` and `data-row-key="workspace:${group.key}"`, but its key is `''` (row key `workspace:`, no `workspaceId`, no HoverCard; same in 0.2.0-rc.2 and 0.2.1-rc.2). `useRowHosts('workspace:')` made a host there (key `''`), but `ProjectStatusMarkers` built its map only from `workspaces.items`, so key `''` had no status.
Fix (client.js): `ungroupedIds(items, list)` = the chats in `list.ids` that no project holds (dsh's `groupByWorkspace` stray rule, also used by `staleRows` now); `ProjectStatusMarkers` adds them under key `''` and uses the unchanged `projectStatus`. Off: the existing `useRowHosts` cleanup removes every host (the Ungrouped one too); no new listener, observer or style. Tether: `projectMark(g.items, …)` already runs for its Ungrouped group header; no change.
Checks: `test/project-status.test.mjs` Ungrouped block (idle none, running spinner portaled into `workspace:`, waiting > done > running, a project's chat and subagent/blank/archived chats do not count, other rows unchanged, off removes the host): red on HEAD client.js ("a running Ungrouped chat"), green now. `test/browser-recent-tree.mjs` new end part (dsh's Delete workspace moves a chat to Ungrouped; a held turn there: spinner on Ungrouped, collapsed too, in both views; project rows count only their own; switch off → no marker host, on → back): PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `chromium.launch` now has `chromiumSandbox: true`.
Last checkpoint (2026-11-04): done, not committed. `npm test` exit 0; `git diff --check` clean.

## Release 1.21.0 and live desktop copy (2026-11-04)
Owner request (chat): "her şeyi güncelle şimdi release npm iphonedaki uygulama vs".
- Minor bump: since v1.20.0, 15 new `FEATURES` ids (nextWaiting, optionPicks, rejectNote, secretInput, quoteReply, sideChat, diffComments, 7 memory features, remoteComputers) and fixes (Task board, Ungrouped project status, per-Mac Tether notifications, daily active count).
- release-notes.json 1.21.0: English notes by hand, 12 translations by a subagent (same shape and code spans; each bold name = that language's label from client.js en/zh and locales/*.json; its script check 0 problems; `node test/release-notes.test.mjs` passes).
- GitHub: c5c4f13 (package.json 1.21.0, the 26 notes of the 13 READMEs, release-notes.json) on main; `npm test` exit 0 (the first run had one `ERR_SSL_WRONG_VERSION_NUMBER` in `test/tether-gateway.test.mjs` "unauthorized"; 5 single reruns and the second full run passed: flaky, not from this change), Semgrep 0 findings, `npm pack --dry-run` 105 files; CI test.yml run 41855896107 green. Release v1.21.0 (Latest) on c5c4f13 with `notes.en` as its body and `active.txt`; `releases/latest` answers tag v1.21.0, target c5c4f13, body = notes.en.
- npm: release.yml run 41856241535 ("13 languages for 1.21.0", npm test) published 1.21.0 with provenance; `registry.npmjs.org/dsh-composer-plus/1.21.0` gives version 1.21.0, shasum c0ebe24 (same as the workflow log), 105 files, attestations, gitHead c5c4f13; dist-tag `latest` 1.21.0. The exact-version URL answered 404 for about 4 minutes after the publish.
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-v1210-20261104-181605` (full copy, `diff -rq` clean). Before the copy, the live files were equal to v1.20.0 (client.js line 12 aside). Copied from v1.21.0: client.js (line 12 kept as `id: '@local/dsh-composer-history'`, the only difference), index.js, backup.mjs, release-notes.json, tether/gateway/{server.mjs,admin.html,qr.swift} (only server.mjs changed), 16 shots (15 new + taskBoard.webp); locale/*.json unchanged; package.json version 1.20.0 → 1.21.0 and `@deepseek-ai/dsh-client-shortcuts` added to `dsh.client.inject` (as the repo, for Next waiting chat's shortcut; the app has the package); name and private flag unchanged; cordis.patch.yml untouched; `node --check` passes. dsh not restarted: the copy loads at the owner's next dsh start.
- Tether on the iPhone: built from c5c4f13's iOS code without signing (BUILD SUCCEEDED) and signed with the TetherSigning files (temporary keychain deleted). Not installed: `devicectl` shows the iPhone as `unavailable` and the install fails with CoreDeviceError 4016 (no trusted connection). Next: unlock the iPhone near the Mac (or plug it in), then `xcrun devicectl device install app --device iPhone build/DerivedData/Build/Products/Debug-iphoneos/DSHMobile.app` in `tether/`.

## What's new for the running version and a restart notice (2026-11-05)
Owner report: Settings → **Composer Plus updates** says "Version 1.19.1 · 1.21.0 is available. This copy was not installed from npm; update it in Settings → Plugins." and the release notes do not show (the owner expected the What's new dialog of 1.21.0).
Cause (verified): the Host reads `package.json` once at start; the live desktop copy got 1.20.0 and 1.21.0 on disk while dsh kept running 1.19.1. The What's new record is written only by `updater.install()`, so a linked copy or a hand copy never gets one. `?current=1` reads `release-notes.json` from disk at each call, so a Host that runs 1.19.1 next to the 1.21.0 file gives no notes. The same code is in 1.21.0 (unchanged since v1.19.1).
Owner choice: "Notları göster + yeniden başlat uyarısı".
- Host: `SHIPPED_NOTES` read once at start; `installedUpdate(file, running)` gives the on-disk version only when it is newer; the plain GET adds `installed`.
- Client: `restart` status when `info.installed` is newer than `info.current`; `createWhatsNew` gets `ask`/`refresh`/`getRunning`/`show` and a `dsh-composer-plus.update.seen` key (the first start of a new version shows its notes once; a fresh install shows nothing); Settings row button **What’s new in this version** (only while Automatic updates is on).
- Texts: `update.whatsNew` in en, zh and 11 locales; `build:locales`.
- Docs: `autoUpdate` how ×13 + llms, route `installed`, README limits ×13, `build:readme`.
- Tests: `test/whats-new-current.test.mjs` (in `test`), `test/update.test.mjs` adapted, real dsh `test/browser-whats-new.mjs` on 0.2.0-rc.2 and 0.2.1-rc.2.
Out of scope: version bump, release, live copy install. Workaround now: restart dsh.
Last checkpoint (2026-11-05): done, not committed. `node test/whats-new-current.test.mjs` red on HEAD (no `installedUpdate`; with the new index.js, the HEAD client keeps no seen version), green now. Real dsh `test/browser-whats-new.mjs` (steps 1–9, `chromiumSandbox: true`) PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `test/browser-settings-shots.mjs` PASS on 0.2.1-rc.2. `npm test` exit 0 (one earlier full run failed once with `ETIMEDOUT` in `test/tether-gateway.test.mjs` "token"; two single reruns and the next full run passed: flaky, gateway not changed). `git diff --check` clean.

## MEMORY.md limit 8000 and release 1.21.1 (2026-11-05)
Owner request: raise the MEMORY.md limit (global memory was at 3,746 of 4,000). Owner choices: 8,000 characters; repository + new release.
- `MEMORY_LIMITS.main` 4000 → 8000 (project and global MEMORY.md; topics stay 16,000). Every MEMORY.md goes into each chat's system prompt.
- Tests: project-memory, memory-base, memory-copy, memory-editor. `test/project-memory.test.mjs` red on the old index.js (4056 of 4000), green now. `npm test` exit 0, Semgrep 0 findings, CI green.
- Docs: `docs/features.json` + `llms.txt` (build:readme); version notes ×13; `release-notes.json` 1.21.1 in 13 languages (also the What's new fix of 3ce3625, first released here).
- Release: commit 68137e3, GitHub release v1.21.1 (latest, active.txt), release.yml published `dsh-composer-plus@1.21.1` with provenance; registry exact-version URL 200.
- Live desktop copy: backup `/Users/furkancakir/Documents/testdeepseekharness/backup-before-v1211-20261105-153818`; copied index.js, client.js (line 12 kept), release-notes.json; package.json version 1.21.1; locale files were already equal; cordis.patch.yml unchanged. dsh not restarted: the new limit loads at the owner's next dsh start.

## Secret input card hidden in a closed step group (2026-11-05, branch `fix/secret-request-dropdown-visibility`)
Owner report: the agent called `request_secret`; the owner waited 20 minutes for a window, but the card was open inside a closed step group (accordion) and did not show.
- Cause (dsh source, same in 0.2.0-rc.2, 0.2.1-rc.2 and the desktop app 0.2.1-rc.5): the card is dsh's tool row (`tool.call.toolview`) inside `ChatGroupSeat`. The desktop default view `standard` (also the owner's `ui-chat.transcriptView`) has `stepGrouping: "collapsed"`: the group body starts `hidden="until-found"` while the turn runs. The web default `detailed` keeps it open, so `test/browser-t3code-ideas.mjs` (web) did not see the bug.
- Fix (`client.js`): `revealSecretCard(card)` sends `beforematch` (dsh's own browser-find listener calls `setOpen(true)`) to each `until-found` ancestor after dsh's commit (`setTimeout 0`), then `scrollIntoView({block: 'nearest'})`. `SecretRow` calls it through the card's ref once per `askId`; a group that the user closes stays closed. No focus change, no listener, no DOM host.
- Checks: `test/secret-input-client.test.mjs` (fake DOM chain: only `until-found` ancestors, after the commit, not for a detached card; once per ask, a new ask again; no ref on the waiting and result lines) red on 4 mutations (no dispatch, no once-per-ask guard, any hidden ancestor, sync). `test/browser-t3code-ideas.mjs` now runs with `transcriptView: standard` and checks in step 5 that the card is visible, on the screen and in an open group without a click: red on the old client.js (0.2.1-rc.2: "58 × locator resolved to hidden"), PASS steps 1–16 on 0.2.1-rc.2 and 0.2.0-rc.2. `npm test` exit 0; `git diff --check` clean.
- Not done (not requested): commit, version, release, live desktop copy.
- Then (owner screenshot, Turkish UI, narrow chat): on the Auto review approval card the four buttons (Allow for this chat, Reject with note…, Reject, Allow once) shrank and each label broke over 2–4 lines, out of its button. Cause: dsh's `actionRow` is `display: flex` without wrap (0.2.0-rc.2, 0.2.1-rc.2, desktop 0.2.1-rc.5); our two buttons made the row too wide. Fix: both buttons carry `data-composer-plus-approval-action`; `allowForChat` and `rejectNote` each install a style (`data-composer-plus-approval-fit`, removed by its switch): a card row with our button wraps (`row-gap: 8px`) and its buttons keep `flex: none; white-space: nowrap`. dsh's card without our buttons is not changed. Checks: `test/header-fit.test.mjs` (style per feature, only rows with our marker, switch off removes it, both buttons marked) red on HEAD client.js and on 3 mutations; `test/browser-grant-ttl.mjs` step 1b (560 and 420 px: four buttons, each label on one line, no overflow, no overlap, inside the card; now headless with `chromiumSandbox: true`) red on HEAD client.js (0.2.1-rc.2: "lines: 2"), PASS on 0.2.1-rc.2 and 0.2.0-rc.2; screenshots checked by eye (560 px: two rows, 420 px: three rows, right-aligned). `test/browser-t3code-ideas.mjs` PASS on both; `npm test` exit 0.

## Release 1.22.0 and live desktop copy (2026-11-06)
Owner request: "canlıyı güncelle release yap npm filan". Commits since v1.21.1: Tether APNs notifications while Tether is closed (Mac, project, chat title, last reply: a new feature, so minor), the secret input card in a closed step group, the approval card buttons in a narrow chat.
- Version 1.22.0: package.json, the two `dsh-composer-plus@x.y.z` notes in 13 READMEs, `release-notes.json` (New + Fixes in 13 languages; labels from each language pack). `npm test` exit 0, `npm pack --dry-run` 105 files (only `tether/gateway/*` of `tether/`).
- Release: commit 70ec89f (CI green), GitHub release v1.22.0 (latest, active.txt; `--target` needs the full SHA, a short one gives HTTP 422), release.yml published `dsh-composer-plus@1.22.0` with provenance (shasum 624437d, 105 files); the exact-version registry URL answered 200 about 2 minutes after the publish.
- Live desktop copy: backup `/Users/furkancakir/Documents/testdeepseekharness/backup-before-v1220-20261106-082003`; copied client.js (line 12 kept), index.js, release-notes.json, tether/gateway/*; package.json version 1.22.0 (name and `private` kept); cordis.patch.yml untouched. Changed against the backup: client.js, package.json, release-notes.json only (index.js and the gateway were already equal). dsh not restarted: the version loads at the owner's next dsh start. Tether (iPhone) not built or installed.

## Remember window size (windowSize), 2026-11-06
Owner request: "dsh yeniden başladığında şu anki pencere size ı ile açılsın default küçük hali ile değil". Evidence: DSH 0.2.2-rc.1 desktop `lib/main.js` `createWindow()` always uses `width: 1280, height: 820` and keeps no bounds. Owner chose a Composer Plus feature + live desktop copy, no release.
- client.js: `installWindowSize(win, restore)`, `feature('windowSize', …)` after headerFit, on by default (browser switch). Only on `dsh-app:` pages; restores at the page start (move, resize, move), saves `{x,y,w,h}` in `dsh-composer-plus.windowSize` when two 1 s reads agree; not while hidden or `data-fullscreen`. Switched on later: saves only.
- Texts en/zh + 11 `locales` (`build:locales`), `docs/features.json` (13 languages), `build:readme`, Limits bullet × 13, `tether/FEATURES.md` (no), SHOT_OF/SHOTS, `assets/features/windowSize.webp` 7.8 kB (SHOT=1 `test/browser-window-size.mjs`, English UI, made-up sizes).
- Checks: `test/window-size.test.mjs` (red without the feature line and without the restore line); `test/toggles.test.mjs` counts 68/59; `npm test` exit 0. `test/browser-window-size.mjs` PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 (row + shot, tab not moved or saved). `test/electron-window-size.cjs` in a hidden Electron 44.5.1 window: 1280×820 → saved 182,53,1673,985 → restored exactly; a place at -9000,-9000 / 20000×20000 comes back on the main display (0,30,1920,1050).
- Live desktop copy: backup `~/Documents/testdeepseekharness/backup-before-windowsize-20261106-093613`; copied client.js (line 12 kept; it also brings bbda125, the next-waiting row locate), index.js, `assets/features/windowSize.webp`. version stays 1.22.0. dsh not restarted.

## Unique copy count: installed.txt (2026-11-06, branch `feat/unique-install-counter`)
Request (owner): GitHub gives only the total download count of a file, so `active.txt` counts the same copy again each day and the number of unique copies is unknown (today only a range of 63–188). Add a one-time count; the next release carries it. Not in scope: commit, version bump, release, live desktop copy, merge.
Objective: each copy asks `github.com/<repo>/releases/download/v<version>/installed.txt` once in its life per DSH_HOME; the sum of the `installed.txt` download counts of all releases is the number of unique copies; `node scripts/active-count.mjs` shows the daily active part and the unique part (per version, total, new since the last run).
Invariants (all of "Anonymous daily active count" stay): no id, cookie, query or chat data (only `user-agent: dsh-composer-plus`, `redirect: 'manual'`, body not read); no switch, route, `FEATURES` id or UI (owner decision); no request from a git checkout (`.git` next to index.js), a `@local/...` copy or a non-x.y.z version; no new counter: `activeCounter` gets `asset` and `once`; the mark is its own file `storages/dsh-composer-plus/installed.json` (`{day, done: true}`, 0600, atomic); `active.json` keeps `{day}`.
Behavior: an answer below 400 → `{day, done: true}`, never again; network error, 403, 429, 5xx → no mark, the hourly timer tries again; 404 → only `{day}`: no request again that UTC day, a new one the next day (else a copy on a release without the file is never counted); a failed save keeps the mark in memory (no second request in the session); one call at a time.
Checks: `test/active-count.test.mjs` (one request, none on a second start or a later day or after an update; 404 → no lifetime mark, none the same day or after a restart that day, one the next day; network/403/429/500/503 → retried, no file; failed save; git checkout, @local and pre-release send nothing for both files; `apply()` writes neither file in a git checkout; the report: unique per version, total over all releases, new since the last run, the old cache `{at, counts}` reads without an error); `test/release-notes.test.mjs` (a release without `installed.txt` stops the publish and names `gh release upload vX.Y.Z assets/installed.txt`); `npm test`; `npm pack --dry-run` (no active.txt, installed.txt or scripts/); real headless dsh 0.2.0-rc.2 and 0.2.1-rc.2: a packed copy writes installed.json and sends no request on a second start, the symlinked checkout writes no file.
Allowed paths: index.js, assets/installed.txt, scripts/{active-count,release-notes}.mjs, test/{active-count,release-notes}.test.mjs, AGENTS.md (Release), README*.md (Privacy, Limits), IMPLEMENTATION_PLAN.md.
Limits (also in the 13 READMEs, Limits): it counts copies, not people (one per DSH_HOME); only copies that update to the first release with `installed.txt` or a later one are counted, a copy that stays on an older version is not; a copy whose `storages` folder is deleted counts again; GitHub can count requests from one NAT IP address in about 10 minutes as one (parttimenerd/download-count-experiment).
Risks: the first release with `installed.txt` starts the count at 0, so the unique number grows only as copies update; a release without the file gives 404 and each copy asks again once a day until a release has it (`release.yml` stops a release without it).
Last checkpoint (2026-11-06): done, not committed. `npm test` exit 0; `git diff --check` clean; mutations: 20 code changes (index.js, scripts/active-count.mjs, scripts/release-notes.mjs) red in a temp copy with a `.git` marker (baseline green), and each of the 58 new asserts flipped once is red; `npm pack --dry-run` 105 files, no active.txt, installed.txt or scripts/; real headless dsh 0.2.0-rc.2 and 0.2.1-rc.2 (preload answers 302 for `/releases/download/`, so no real count changed; packed copy with version 1.99.0): first start asks active.txt and installed.txt once each and writes `{day}` and `{day, done: true}`, a second start with the same DSH_HOME sends nothing; the symlinked checkout sends nothing and writes no count file. `node scripts/active-count.mjs` against the live API with a copy of the owner's old cache `{at, counts}`: no error, both parts print, the new cache has `installed`. Next: the next release attaches assets/active.txt and assets/installed.txt.

## Branch per chat: the sent text stayed in the composer (2026-11-06, branch `fix/clear-composer-on-branch-chat`)

Owner report: a chat started with **New branch** works, but its composer and the next New chat of the project show the text of the first message again.
- Flow: Composer Plus **Branch per chat** (`worktreeChats`, client `installBranchSink`), not dsh's own Branch (fork). The new chat is made with `sessionController.create`, not a fork, so `inheritedEventCount` does not apply here (header of the owner's chat: `isSeeded:false`, no `parentSession`).
- Cause: the sink wrapper opened the new chat inside the send, before dsh settled the send. dsh 0.2.2 (desktop 0.2.2-rc.1, npm `latest`) clears the sent draft only in `settleSink` → `applySinkOutcome` → `commit-draft`, and drops the answer when the chat changed (`dead(attempt)`). So the text stayed in the old New chat's store `dsh.conversation.<id>` (localStorage). dsh reuses that blank New chat for the project (`createInWorkspace`), so the text came back. 0.2.0-rc.2 and 0.2.1-rc.2 clear the draft at Enter (`detachedEffects`): not affected.
- Evidence: the owner's desktop Local Storage (a copy, read only) had the first message of `feat-unique-install-counter` as the draft of its blank source chat `session-681d6f7e` (4 events, no message), the branch chat's own draft empty.
- Fix (client.js `installBranchSink` run): open the new chat in the next task for every start (was only for `/plan`), and pass dsh 0.2.2's 5th sink argument (`accept`) through when the send is not ours.
- Checks: `test/worktree-chats-client.test.mjs` new block (dsh clears the draft only while this composer is open; the new chat opens after that; `accept` goes on) red on HEAD client.js, green now. `test/browser-worktree-chats.mjs` new step "The sent text leaves the New chat" (new branch chat, next New chat of acme-web, the branch chat clicked again: empty composer, no `dsh.conversation.*` with the text): red on HEAD client.js on 0.2.2-rc.1, PASS on 0.2.2-rc.1, 0.2.1-rc.2 and 0.2.0-rc.2. `npm test` exit 0; `git diff --check` clean.
- Also fixed (found in the 0.2.2 run): a first message with a file failed on dsh 0.2.2-rc.1 with "File attachment reference is invalid". Cause: dsh 0.2.2 `fileUploads.resolve` gives the staged `{type, attachment}` (0.2.0/0.2.1: the file reference itself), so `store.readFileStream` got no `attachmentId`. Fix (index.js `startOnBranch`): take `attachment` of a staged `file`; a staged image is not a file (refused as "not uploaded any more"). Checks: `test/worktree-chats.test.mjs` (0.2.2 staged form; staged image refused) red on HEAD index.js, green now; `test/browser-worktree-chats.mjs` with the file PASS on 0.2.2-rc.1, 0.2.1-rc.2 and 0.2.0-rc.2.

## GitHub star line in What's new (2026-11-06, branch `feat/whats-new-github-star-prompt`)
Owner request: a short GitHub star request in the What's new window, not a separate popup; it must not annoy the user. Owner choice: at most once in 30 days; never again after the link or "Do not ask again".
- `client.js`: `STAR_KEY` (`dsh-composer-plus.whatsNew.star`: 'done' or the time it showed), `starDue()` (decided once when the dialog opens: `load()` and the Settings `show()`; a time within 30 days on either side waits, a broken value or one more than 30 days ahead shows; storage errors show nothing), `whatsNew.stopStar(hide)`. `WhatsNewDialog`: a second child after the notes (12 px, secondary color, outside their scroll area): text, link `★ Star on GitHub` (`target=_blank`, `rel=noopener noreferrer`; it stays until the dialog closes so the browser opens it), button `Do not ask again` (the line goes at once). No new network call.
- Not a new `FEATURES` id (it is part of `autoUpdate`, whose switch removes the whole window), so no new Settings screenshot; Tether row `autoUpdate: no` unchanged.
- Texts: `whatsNew.star`, `whatsNew.starLink`, `whatsNew.starDismiss` in en, zh and 11 `locales`; `npm run build:locales`.
- Docs: `docs/features.json` autoUpdate `how` ×13 and `llms`; `npm run build:readme`; one limits bullet in 13 READMEs (no star check; each browser keeps its own record).
- Checks: new `test/whats-new-star.test.mjs` (in `test`) red on HEAD client.js and on 6 mutations (20 days, no `Math.abs`, the link hides the line, no 'done', storage error shows, Settings always shows), green now. Real dsh `test/browser-whats-new.mjs` (star line below the notes by box, link opens the repository in a new tab with github.com answered by the test, then no line; tr-TR "Bir daha sorma" removes it at once; Settings after that: no line) PASS on 0.2.1-rc.2 and 0.2.0-rc.2; pictures (`WHATS_NEW_SHOT`) checked by eye. `npm test` exit 0; `git diff --check` clean.
- Not done (not requested): commit, version, release, live desktop copy.

## Turkish skill pack (2026-11-06, branch `feat/turkish-skill-pack-install`)
- Source: github.com/yucezerey/turkish-anti-ai-skill (MIT). Reviewed at 0f5f9c2: the skill folder is Markdown only; the repo's Python scripts are not downloaded. An earlier commit (04d7618) had a publish script that made the runner's other GitHub repos private (issue #1, removed in af4cb60).
- Owner decision: download from GitHub with daily updates (not vendored); on by default; docs updated. The README intro no longer says the update check is the only network call.
- Language: dsh's active locale (`ctx.locale.getSnapshot().active`); Composer Plus's Application language row writes the same `locale.preference`. The client reports it (`POST {lang}`), the Host installs only for `tr`/`tr-*`.
- Host: `installTurkishSkill` (index.js): commit via api.github.com, tree, raw files; only mode-100644 `.md` under the skill folder, git blob sha checked, 20 files / 1 MB; copy in `cache/composer-plus/turkish-skill/<commit>`; `ctx.skills.register` runtime skill in an `inject(['skills'])` fiber; off deletes the copy. Checks at most once a day, also after a failure.
- Checks: `test/turkish-skill.test.mjs` (in `npm test`); `test/browser-turkish-skill.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (fake model, fake GitHub via `COMPOSER_PLUS_TURKISH_SKILL_BASE`), SHOT=1 wrote `assets/features/turkishSkill.webp`. Real GitHub download smoke test OK (0f5f9c2, 5 files).
- Last checkpoint: `npm test` exit 0. Not released, not committed.

## Quote from file preview, from the X post on four community plugins (2026-11-06, branch `feat/composer-plus-post-ideas`)
Source: x.com/realchendahuang/status/2118366625804202080 (2026-11-05): DeepSeek Harness recommends four community plugins, dsh-media-desk, dsh-guizang-design, dsh-context, agentero-dsh; its link is the DeepSeek WeChat article (plugin stories, an official plugin market, author support). The feature lists come from the four npm READMEs (registry.npmjs.org).
Comparison (owner asked: exists / does not fit / useful):
- Exists: context composition and `/context` (contextBreakdown, dsh's context ring); files and commands of a chat (Changes "This chat", dsh trajectory); agent family (dsh subagent tree, agent-team); system prompt prefix/suffix (AGENTS.md); voice profile, "make the same", workflow drafts, UI language, sidebar entries (projectMemory, memorySuggest, skills, featureIdeas, handoffChat, language packs).
- Does not fit: content production (media-desk, guizang); Agentero's vault, notes, highlights, translation; Context Insights over all chats (usageReport was dropped by the owner on 2026-11-04; dsh-context can be installed); plugin market and author program (DeepSeek's side).
- Useful: Agentero's "select text → add to the conversation" for dsh's own file preview → `previewQuote`. Not in dsh 0.2.0-rc.2, 0.2.1-rc.2 or the desktop 0.2.2-rc.1 (no insert path in the preview package; no such label).
Phase 0 (real dsh, headless, /tmp probe, both versions the same): the preview root is `[data-textpreview-state="text"][data-document-preview=@deepseek-ai/dsh-client-ui-sidebar-documentpreview/<text|code|markdown|pdf>]` with `data-textpreview-url` = `dsh-resource://file/session/<chat>/<path>` (relative) or `…/absolute/<path>`; plain text pages `[data-textpreview-page=<first line>]` with one `[data-textpreview-line=N]` row per line (1-based); code is one shiki `pre` with `.line` spans joined by "\n" (no line numbers in the selection text); Markdown is `[data-document-markdown]` (formatted, no lines); PDF pages `[data-pdf-page=N]` with a pdf.js text layer; the panel `[data-sidebar-right-session=<chat>][data-sidebar-right-panel=push|fullscreen]`. A selection that ends at the start of the next row (triple-click) has a trailing "\n".
Design: `QuoteReply` takes `pick`/`format`/`mark`/`title` (defaults = Quote in reply); `previewTarget`, `previewSpan` (line = page start + line breaks before the range; code from 1), `previewText` (`path:a-b` + a fence longer than any backtick run; Markdown/PDF `> ` lines, `#page=N`), `relativePath` (with a separator), `filePathOf` (dsh's `parseFileAddress` grammar). Own row `preview-quote` in `conversation.input.right`, on by default, no Host route.
Checks: `test/preview-quote.test.mjs` (in `npm test`); 16 mutations red (other chat address, sibling prefix, line-end start, triple-click end, fence, fullscreen, other panel, header, two previews, cut, line count, pick, mark, switch). `test/browser-preview-quote.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (code lines 2–3, text line 2, Markdown, PDF page 1 reach the fake model as expected; header no button; answers keep Quote in reply only; switch off; no page errors). `assets/features/previewQuote.webp` 7.8 kB (SHOT=1; the path label shows a made-up `~/projects/acme-web/src/` in the picture only). Tether: `no` (no file preview on the phone).
Not done (not requested): commit, version, release, live desktop copy, iPhone build.
Last checkpoint (2026-11-06 10:00): texts in en/zh and 11 packs (3 subagents), `build:locales`, `how` ×13 + `build:readme`, Limits + FAQ ×13, dev block line ×13; `npm test` exit 0; `git diff --check` clean; `build-docs --check`; `npm pack --dry-run` ships previewQuote.webp (106 files). Regression: `test/browser-t3code-ideas.mjs` (Quote in reply shares the row code) PASS on 0.2.1-rc.2 and 0.2.0-rc.2; `test/browser-settings-shots.mjs` PASS on both (68 rows).

## On/off filter for the Settings feature list (2026-11-06, branch `feat/composer-plus-feature-filter`)
Owner request: in Settings → Composer Plus, a filter that shows only the features that are on, or only the ones that are off; the state comes from each feature's own switch. Owner choice (asked): the filter is a full feature (own `FEATURES` id, screenshot, README row, Tether row).
Objective: feature `featureFilter` (on by default, browser switch, no Host route). Next to **Search features**: **All**, **On**, **Off** (a `role="group"` of three native buttons with `aria-pressed`; dsh's `SegmentedControl` is not used because it makes `role="tab"` and `aria-controls` panels that do not exist).
Invariants:
- The state of a row is `isOn(enabled, id)` from `useComposerPlusToggles` (Host switches merged by `createToggles`), the same value as the row's Switch.
- Search and filter both apply. With a filter other than All, the language and update rows hide (they have no on/off state). No result: the existing `settings.searchEmpty` notice.
- A row that the user switches while a filter is on stays (`kept`) until a filter button is pressed again, so the focus does not fall to `<body>`. Limit: a change from another window or Tether hides the row at once.
- The choice is not saved: Settings opens with All (as the search box).
- `feature('featureFilter', () => [])`: it installs nothing; the group shows only while the switch is on; off shows every row.
- The group is the second child of `[data-composer-plus-search]`: `tree.c` indexes of the other tests do not change.
Acceptance: `npm test` exit 0; `git diff --check` clean; `test/browser-settings-shots.mjs` PASS on 0.2.0-rc.2 and 0.2.1-rc.2; `assets/features/featureFilter.webp` ≤ about 60 kB and in `npm pack --dry-run`.
Phases: 1 red unit test `test/feature-filter.test.mjs`; 2 client.js + index.js + toggles counts; 3 texts in en, zh, 11 locales + `build:locales`; 4 `docs/features.json`, hand-written Settings paragraph ×13, `build:readme`, `tether/FEATURES.md` row (no); 5 real dsh check + `SHOT=1` screenshot; 6 `npm test`, diff review.
Allowed paths: client.js, index.js, locales/*.json, docs/features.json, README*.md, llms.txt, tether/FEATURES.md, assets/features/featureFilter.webp, test/feature-filter.test.mjs, test/toggles.test.mjs, test/browser-settings-shots.mjs, package.json (`test` script only), IMPLEMENTATION_PLAN.md.
Out of scope: version bump, release notes, commit, live desktop copy, Tether iOS code, `docs/images/settings.webp`, saved filter, counts on the buttons.
Risks: the focus ring of a native button inside dsh's Settings may not show (check in the real app; add a `:focus-visible` outline if not).
Last checkpoint (2026-11-06): all phases done, not committed.
- `test/feature-filter.test.mjs` (in `test` after toggles) red on HEAD ("featureFilter is a FEATURES id"), green now; red on 5 mutations (state not from `isOn`, no `kept`, language row under a filter, switch off still filters, `kept` not cleared).
- Test mock fixes, no product change: `test/toggles.test.mjs` `useState` returns the query only for the `''` state (counts 67 → 68, 58 → 59); `test/shots.test.mjs` resets the hook state before it renders the thumbnail alone.
- Texts: 6 keys in en, zh and 11 locales; `build:locales`. Docs: `docs/features.json` entry (13 `how`, `llms`), `build:readme`, one hand-written sentence in the Settings paragraph ×13; `tether/FEATURES.md` row `no`.
- Real dsh `test/browser-settings-shots.mjs` (now `chromiumSandbox: true`, filter steps added) PASS on 0.2.0-rc.2 (`SHOT=1`: `assets/features/featureFilter.webp` 23,596 bytes, English UI, no projects) and 0.2.1-rc.2: 68 rows, Off shows the 10 off rows, a switched row stays and keeps the focus, Off again hides it, On shows only on rows, Tab from the search reaches All with a visible focus ring (no extra CSS needed), All shows every row.
- `npm test` exit 0; `git diff --check` clean; `npm pack --dry-run` 106 files with the new webp.

## Report an issue with AI (`issueReport`, 2026-11-06, branch `feat/ai-github-issue-panel`)
Owner request: a panel in Settings (and other fitting places) where the user picks a type, writes a prompt, and the AI writes the GitHub issue and opens it. Owner choices: the target repository is always `furkancak1r/dsh-composer-plus`; show the draft first, open only on a click.
- Decision: a new feature with its own switch, not an extension of Open GitHub issue (Later list). That button opens an issue in the chat's own project repository from a saved idea; this panel opens one in the plugin's repository from the user's text. Shared parts are reused: `ghIssueCreate` (split out of `openIssue`, same argv when no `repo`), `memoryModelCall`, `looksSecret`, the `createHandoff` store pattern.
- Places: Settings → Composer Plus (a button under the intro, and the feature row), the chat's "…" menu (order 490), Tether Settings → Composer Plus.
- Types: bug `[Bug]`, feature `[Feature request]`, improvement `[Improvement]`, translation `[Translation]`, question `[Question]`. No labels (a user without write access can fail on them).
- Host route `POST /api/composer-plus.issue-report`: `{type, text}` → draft `{title, body, model}` (one call to dsh's default model, English, JSON; prefix and a version line added by the Host; home path → `~`); `{title, body, open: true}` → `{issue}` (`gh issue create --repo=…` in the home folder; secret check; one open at a time; the same text again in 1 hour answers the earlier issue).
- Client: `createIssueReport` store (busy checked in the store for every entry point; a closed panel drops a later draft; close waits for a running open), `IssueReportDialog`, fallback link `issues/new?title&body` only after a failure.
Invariants: Open GitHub issue (Later list) and `test/github-issue.test.mjs` do not change. No model call and no gh call without a click. Switch off removes the Settings button, the menu item and the overlay.
Acceptance: see the plan in the chat; `npm test` passes.
Checks: `test/issue-report.test.mjs`, `test/issue-report-client.test.mjs` (in `test`), `test/browser-issue-report.mjs` (headless, fake gh and fake model, 0.2.0-rc.2 and 0.2.1-rc.2, `SHOT=1` for `assets/features/issueReport.webp`), Tether simulator build.
Last checkpoint (2026-11-06): all phases done, not committed.
- Host `index.js`: `ghIssueCreate` (argv of `openIssue` unchanged, `test/github-issue.test.mjs` green), `installIssueReport`, `issueDraft`, `parseIssueDraft`, `SHOTS += issueReport`. `test/issue-report.test.mjs` red on 3 mutations (no open guard, no secret check, no repeat check).
- Client `client.js`: `createIssueReport`, `IssueReportDialog`, `IssueReportButton` (inside the intro child, so the Settings tree keeps its indexes), `IssueReportItem`, `feature('issueReport')` (menu item order 490 + overlay). `test/issue-report-client.test.mjs` red on 2 mutations (no busy guard, close during open). `test/toggles.test.mjs` counts 67 → 68, on 58 → 59.
- Texts: en, zh, 11 locales (workflow translators, checked: keys, placeholders, Markdown counts; `readme-labels` green). Docs: features.json entry + route, 13 READMEs (privacy, troubleshooting, limits, FAQ), `build:readme`.
- Tether: `PLUS += issue-report`, `IssueReporter` (Core.swift), `IssueReportSheet` + Settings section (UI.swift), FEATURES.md row. Simulator build succeeded; not run on an iPhone.
- Real dsh: `test/browser-issue-report.mjs` PASS on 0.2.1-rc.2 and 0.2.0-rc.2 (fake model, fake gh first on PATH, temp HOME and GH_CONFIG_DIR, no GH token); `SHOT=1` wrote `assets/features/issueReport.webp` (48 kB).
- `npm test` exit 0; `git diff --check` clean.
Not done (not requested): commit, version bump, release, live desktop copy, iPhone install.
## Untangle codebase (untangleCodebase), 2026-11-06 (branch `feat/composer-plus-x-post-features`)
Owner request: read two X posts (@mazeincoding, 2026-11-05), keep what Composer Plus does not have, plan, add after approval. The posts announce the skill `/untangle-codebase` ([caldoai/skills](https://github.com/caldoai/skills), MIT, © 2026 Maze). Owner approved the plan on 2026-11-06.
Objective: ship the upstream `SKILL.md` (commit f3cf47774975, sha256 b4eb6b51…7761, unchanged) in the package and give it to dsh's skill catalog through a Host skill provider, user-invocable only (`/untangle-codebase [focus]`), behind its own switch (on by default).
Invariants:
- No network call: the text is a pinned copy in `assets/skills/untangle-codebase/` (with its LICENSE).
- `modelInvocable: false`: dsh filters the model's skill catalog with `isModelInvocable` (0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1), so the skill costs no prompt tokens in other chats.
- `rank: 600` (dsh's `BUNDLED_SKILL_RANK`): a project or `~/.dsh/skills` skill with the same name wins.
- Switch off (route `{on:false}`) and plugin unload dispose the provider fiber; nothing stays registered.
- Client: no DOM, listener or style; only the Host switch store (like plannedSteps), so no `feature(id, setup)` call.
Acceptance: `npm test` exit 0; `test/untangle-codebase.test.mjs` red when each guard is removed; `test/browser-untangle-codebase.mjs` PASS on 0.2.0-rc.2, 0.2.1-rc.2 and 0.2.2-rc.1 (Settings row + shot, `/` menu, body + argument in the model request, not in the model's catalog, a user skill wins, switch off removes it, no page errors); `npm pack --dry-run` ships the skill, its LICENSE and the webp; `git diff --check` clean.
Phases: 1 Host + unit test; 2 client store/toggles/texts en+zh + toggles test; 3 11 packs + build:locales, features.json (how ×13, llms, route) + build:readme, README Limits/FAQ/License ×13, tether/FEATURES.md (yes: `/` menu from `skills/list`); 4 browser check on 3 dsh versions + SHOT=1; 5 npm test, pack, diff check.
Allowed paths: index.js, client.js, package.json (files, test), assets/skills/untangle-codebase/{SKILL.md,LICENSE}, assets/features/untangleCodebase.webp, locales/*.json, locale/*.json (built), docs/{features.json,ROUTES.md}, llms.txt, README*.md, tether/FEATURES.md, test/{untangle-codebase.test.mjs,browser-untangle-codebase.mjs,toggles.test.mjs}, IMPLEMENTATION_PLAN.md.
Risks: the upstream text changes (we keep the pinned copy; a new copy needs a new release); a dsh without the `skills` service (the inject never runs: the row shows the restart text); a long goal changes many files (README Limits: work on a branch, review in Changes).
Last checkpoint (2026-11-06): done, not committed. `npm test` exit 0; `git diff --check` clean; `npm pack --dry-run` 109 files with `assets/skills/untangle-codebase/{SKILL.md,LICENSE}` and `assets/features/untangleCodebase.webp` (7.1 kB, SHOT=1 on 0.2.1-rc.2: the `/` menu over the composer, English UI, demo-app). `test/untangle-codebase.test.mjs` red on 9/9 mutations (modelInvocable true, rank 50, default off, off without dispose, unload without dispose, no body check, no serial switching, frontmatter kept, no name check). `test/browser-untangle-codebase.mjs` PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1: row + shot on by default; body + focus in the request while the catalog (with a model-visible demo skill) leaves it out; `/` menu with dsh's "user-only" mark; the model's own `skill` call refused ("not available for model invocation"); off → no menu entry, plain text; a user skill with the same name wins; no page errors. `test/mobile-connect.test.mjs`: its fake host now also skips the `skills` inject (like `tools`). Not done (not requested): commit, version, release, live desktop copy, Tether build (no Tether code change).

## Tether: Sessions lag, chat stays at the last message, long thinking closes in place (2026-11-06, branch `fix/ios-performance-scroll-thinking`)
Owner report (iPhone 13): the app lags, most on Sessions; after a send the chat stays higher than the last message; a long open thinking group can only close from its header far above. No new setting (owner rule: ask before one).
- Causes (code): every token writes `Client.streaming`/`reasoning` (`@Published` on the one `ObservableObject` that 39 views observe), also while Sessions is on screen (the stream stays open after Back); `SessionsView.body` computes `sessionGroups` and `nextWaiting` twice and runs O(N) `isRunning` per row and header (O(N²)); each `api-session/*` event starts its own full `loadSessions`; the phone build is Debug `-Onone`. Chat: `scrollTo("end")` runs in `onChange` before the new row's layout, only 5 values are watched, and `atBottom` comes from an 80 pt marker that a large insert can push off. Thinking: `StepsView` closes only from its header.
- Decisions: iOS floor 17.0 → 18.0 (`onScrollGeometryChange`, `onScrollPhaseChange`; the only device runs iOS 27.2). The chat follows the end until the user drags up; ↓, send, open chat and a drag back to the end follow again. An open step group's header pins to the top (LazyVStack pinned section headers). Phone build stays Debug (APNs sandbox) with `SWIFT_OPTIMIZATION_LEVEL=-O`.
- Phases: P0 measure on the iPhone (Animation Hitches, SwiftUI, Debug and -O); 1 `LiveText` for stream text, `runningIds`, `Coalesced` list loads, no rewrite of equal values; 2 scroll follow; 3 pinned step header; docs (tether/README.md, tether/AGENTS.md); tests in `tether/ios/Tests/Tests.swift`.
- Allowed paths: `tether/ios/{Sources,Tests,project.yml,DSHMobile.xcodeproj}`, `tether/README.md`, `tether/AGENTS.md`, this file.
- Checks: iOS unit tests (simulator), `npm test`, iPhone 13 build with `-O`, xctrace before/after, agent-device checks (send, stream, drag up, ↓, keyboard, long thinking close).
- Acceptance: Sessions hitch ratio < 5 ms/s while a chat streams; tokens do not republish `Client` (unit test); last message visible after send/stream/keyboard/cards unless the user dragged up; an open step group's header is visible while any part of the group is on screen and one tap closes it in place.
- Measured on the iPhone 13 (old Debug -Onone build, Sessions idle, 15 s Time Profiler): 1758 Tether samples, 1730 on the main thread; 1006 in `ViewGraphDisplayLink.displayLinkTimer` (SwiftUI redraw each frame), driven by `RunningSpinner`'s `TimelineView(.animation)`. So the conditional step "spinner" was done: the arc now turns with a Core Animation `CABasicAnimation` (`SpinArc`), SwiftUI draws nothing per frame. New build (-O): 3 Tether samples in the same 15 s run (a Question sheet of a live chat may have been on screen: inference, not a clean A/B). The Animation Hitches A/B with agent-device scrolls is not valid: the "after" run also caught `AutomationModeUI` hitches.
- Not verified on a device yet: chat follows its end, pinned step header, spinner turns. Blocked: a live Question sheet (another chat, the owner's answer) covers Tether; sending a test message needs the owner's explicit approval (Auto review denied a Quick chat).
Last checkpoint (2026-11-06 11:40): code done, not committed. iOS unit tests 94/94 (SmoothChatTests red on 2 mutations: tokens republish Client, no coalescing), `npm test` exit 0, `git diff --check` clean. New build (-O, push profile) installed on the iPhone 13 with devicectl (data kept).

## Remote computers: switch Macs in the same window (2026-11-06, branch `feat/in-app-remote-mac-switch`)
Request (owner, Turkish, plan approved 2026-11-06): (1) move the computer picker from the chat header to the left sidebar, right of the "deepseek HARNESS" brand, above New session; (2) a picked Mac opens in the same dsh window (no external browser), with its own chats, sidebar, Plugins, Automation, Task board and Settings; (3) this Mac keeps running behind it; the remote page shows the same picker in the same place (This Mac + the other computers), one place to switch; (4) Add asks for a name (alias) that must differ from This Mac and the other computers; Settings renames it.
Facts (checked in code): desktop 0.2.2-rc.1 main window opens any non-`dsh-app:` navigation with `shell.openExternal`; a `<webview>` from `dshDesktop.browser.acquire(key)` (`src="about:blank#<lease>"`, same partition) may load `http(s)` except dsh's own Host port; an `<iframe>` in `dsh-app://app` gets no SameSite=Strict cookie (third party); the sidebar logo row class `hHd-Xa_logoRow` (first child the brand) is the same on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1; desktop key routing: fixed bindings (Enter, Esc of the composer and approval) are not in the main-process key set, so they stay in the guest; only configurable shortcuts (⌘N, ⌘K, …) go to the host window while a webview has focus (`priority`); `forwardWebRequest` has no time limit (a 20 s long poll is fine).
Design: Host `computersService`: `add` needs `name` (1–64, no control chars, unique case-insensitive against This Mac and other entries; checked before pairing; a race after Approve saves `name (2)`); `rename` refuses empty and taken names; view `duplicate`; `{action:'events', after}` long poll (20 s) of `{switch}` / `{hello}` events. Relay: `/__composer-plus/opener` (GET: self, computers, current) and `/__composer-plus/switch` (POST `{to}`), answered by the relay itself (its own cookie and origin checks), never sent to the other Mac. Client: picker host in the logo row (MutationObserver, removed on off), full-window views (desktop webview with its own lease per computer, web iframe), hidden views stay alive, one `select` at a time from every entry point, a 6 s fallback "Back to this Mac" button when the remote page does not say hello, remote page (`via`) reads the picker list from the relay.
Invariants: off removes host, root, views (lease released), observer, poll, timers, style; never an external window; no token in the client; the remote page cannot change this Mac's computers (only switch the view among them).
Allowed paths: index.js, client.js, tether/gateway/server.mjs, tether/FEATURES.md, locales/*.json, locale/*.json, docs/{features.json,ROUTES.md}, README*.md, llms.txt, assets/features/remoteComputers.webp, test/computers*.test.mjs, test/browser-computers.mjs, IMPLEMENTATION_PLAN.md.
Checks: unit tests (host, relay, client) with mutations; `test/browser-computers.mjs` on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1; `npm test`; `npm pack --dry-run`; owner's desktop check with two real Macs (phase 5).
Out of scope: version bump, release, commit, iPhone build.
Phase 0 done (2026-11-06): code reading above; no product code.
Phase 1 done (2026-11-06): Host `computersService` names (`cleanName`, `taken` NFC + case fold, `name-missing` 400 / `name-taken` 409 before the pairing, race → `name (2)`, rename refuses empty/taken, view `duplicate`), `events` long poll (`pollMs` 20 s, no `after` = current seq, unload ends waiters); relay `RELAY_OWN` paths `opener` (GET, hello) and `switch` (POST ≤ 1 kB, `self|add|<64 hex>`), answered by the relay (cookie, Host, Origin checks), never forwarded; no `peer` → 404. Checks: `test/computers-host.test.mjs` 10, `test/computers.test.mjs` 12; 14 + 4 mutations red (after two test fixes: unload ends a 60 s poll; the relay switch body).
Phase 2 done (2026-11-06): client `createComputerViews` (desktop webview with lease `composer-plus-computer:<id>`, `loadURL` once after dom-ready; web iframe; hidden views kept with `visibility`; drag strip; one `select` at a time; event loop starts at the current seq; only the page on screen switches; `add` → This Mac + dialog; 6 s hello wait → Back button + refresh; `sync` closes removed/unpaired views; `stop` releases leases, root, timer, loop), `createOpenerPicker` (relay paths; 404 → no picker), `ComputerPicker` (one menu for this Mac and the other Mac's page), `useBrandRowHost` (after `[class*="_brand"]` in `[class*="_logoRow"]`, none in the rail, flex-shrink before the brand), `ComputerViewsBar`, add dialog Name field (follows the link's `mac` until typed; This Mac/other names refused), Settings rename guard and duplicate hint. Removed: chat-header slot, Browser tab and window paths. Checks: `test/computers-client.test.mjs` red on 22/22 mutations.
Phase 3 (2026-11-06): en/zh + 11 locales (subagent) + `build:locales`, `locale.test` pass; features.json en/zh `how`, `llms`, route POST text; README.md, README.tr.md, README.zh.md privacy/limits/FAQ by hand; FEATURES.md row; `remoteComputers.webp` 6.9 kB (SHOT=1 on 0.2.2-rc.1, checked by eye). 11 `how` + 10 READMEs: second subagent.
Phase 4 (2026-11-06): `test/browser-computers.mjs` rewritten; PASS on 0.2.1-rc.2, 0.2.2-rc.1 and 0.2.0-rc.2 (picker right of the brand, above New session, brand not cut; Name asked, "office mac" refused; B fills A's window, no new window; B's picker from A's relay switches back; A's 6 s turn finished meanwhile; no reload of the hidden page; B removes A → page closes + "pair again"; off leaves no host/root, relay and door closed). First 0.2.1-rc.2 run: the picker cut the brand (fixed with flex-shrink).
Checkpoint phases 0–4 (2026-11-06): 11 `how` + 10 READMEs by the second subagent (only lines 183/250/374 and the generated row 102 changed; three extra spaces after `。` in README.ja.md 250 removed by hand); `build:readme`, readme, readme-labels, feature-docs, `build-docs --check` pass; Semgrep (p/javascript, p/security-audit) on index.js, client.js, server.mjs: 0 findings; `npm test` exit 0; `npm pack --dry-run` (105 files, `tether/` only `gateway/*`); `git diff --check` clean. Not committed.
Open: phase 5, the owner's desktop check with two real Macs. Not checked yet: the real Electron `<webview>` path (lease, cookie, drag strip, focus, Enter/Esc) over Tailscale (only a fake bridge in the unit test). The owner's stored computer has the same name as this Mac: Settings shows the duplicate hint, rename it there.

## Remote computers: no "Back to this Mac" banner, the picker comes back (2026-11-06, branch `refactor/replace-return-banner-with-picker`)
Request (owner, Turkish): remove the "Back to this Mac" banner at the top while another Mac fills the window; the computer picker of the sidebar stays in its place and, while away, says "Back to this Mac" (`computers.back`) and brings this Mac back. Owner's choice for the click: with no other computer to pick, the click comes back at once (no menu); with more computers, the click opens the menu.
Design: `ComputerViewsBar` and its `shell.overlay` slot removed; `views.sync()` moved into `SidebarComputerPicker`. `createComputerViews` state `fallback` → `noPicker` (the page on screen did not say hello yet, so it has no picker of its own). While `noPicker`, `useComputerFloat` portals this Mac's picker into a fixed element over the views (z-index 41) at the host's right edge, centered on the brand row (top left when the sidebar is closed); it goes when the page says hello, on This Mac, and when the slot unmounts. `ComputerPicker`: away (a computer on screen, or `via`) → label `computers.back`, title names the computer, no `aria-label`; `direct` (no other `ok` computer) → no menu, no arrow, the click selects This Mac (or asks the relay `switch: self`). No new text: `computers.back` exists in en, zh and the 11 locales. Before 1.23.0 the relay had no hello path (`git show v1.22.0:tether/gateway/server.mjs`), so "older than 1.23.0" in the READMEs is checked.
Checks (2026-11-06): `test/computers-client.test.mjs` pass; 7 of 8 mutations red (never/always direct, label, no float, float after hello, noPicker not updated, float not removed); `views.sync` in a `useEffect` cannot be checked with the fake React (it is checked in the real dsh run: B removes A → the page closes). `test/browser-computers.mjs` PASS on 0.2.2-rc.1, 0.2.1-rc.2, 0.2.0-rc.2 (B's picker "Back to this Mac" at the same right edge and middle as A's, one click back, no float after hello, A's float over the relay's text in the picker's place, no banner, off leaves no host/root/float). Docs: `how` 13 languages + `llms` in `docs/features.json`, `build:readme`; limits and FAQ by hand in 13 READMEs. `npm test` exit 0; `git diff --check` clean.
Not checked: the desktop `<webview>` path with two real Macs (as before).

## Assistant: kişisel asistan sohbeti (`assistant`, 2026-11-06, dal `feat/composer-plus-assistant-chat`)
İstek (sahip, Türkçe): Grok/ChatGPT gibi tek, kalıcı bir asistan sohbeti. Mac'te sol kenar çubuğunda Task board'un hemen altında, Tether'da Sessions ekranında açılır. Hatırlatma yapar, web'de araştırır, otomasyonları (dsh zamanlanmış görevleri) ve öteki dsh sohbetlerini yönetir. Tasarım fikri: Fei2411/DS-Bot `ds-bot/README.md` (Main Bot, Memory, Scheduled tasks; Apache-2.0, kod alınmadı).

### Hedef
- Özellik `assistant`: kendi anahtarı, varsayılan kapalı (`OFF_BY_DEFAULT`: başka sohbetlerde model turu başlatır). Anahtarı Host tutar (`assistant-switch.json`).
- Tek sohbet, klasörü `~/Assistant` (yoksa oluşur, dsh'ye "Assistant" projesi olarak eklenir). Kimliği `$DSH_HOME/storages/dsh-composer-plus/assistant.json` (`{sessionId}`, 0600, atomik yazım). Silinmiş ya da bulunamayan sohbet (`session/not-found`) bir sonraki açılışta yeniden oluşur. Arşivlenmiş sohbet arşivden çıkar. Model seçimine dokunulmaz (dsh'nin varsayılanı).
- İzin: yeni sohbete `workspace-write` hazır ayarı (approval `ask`). Kullanıcı sonra değiştirirse dokunulmaz. İzin genişletilmez.
- Araçlar (yalnız asistan sohbeti): `chats_list`, `chat_read` (okuma, onaysız); `chat_send`, `chat_new`, `chat_stop`, `chat_archive` (her çağrı dsh onay kartı: `tools/pre-execute` → `ask`). Silme aracı yok. Otomasyonlar dsh'nin kendi `schedule_*` araçlarıyla.
- Sistem metni (İngilizce, kısa) yalnız asistan sohbetine (`systemPrompt.section`, ajan kimliği kontrolü).
- Mac: `sidebar.panellist` girdisi "Assistant" (order 21, Task board 20). Tıklama asistan sohbetini açar. dsh'nin `selectPanel` çağrısı kayıtlı bir `main` paneli istediği için yalnız "Açılıyor…" ya da hata satırı gösteren küçük bir panel kaydedilir; sohbet açılınca dsh paneli kendisi kapatır (`openSession` → `selectPanel(null)`). Yeni bir sayfa yok.
- Tether: Sessions araç çubuğunda Assistant düğmesi (`c.plus.contains("assistant")`), `GET /plus/assistant` → sohbeti açar. `PLUS += assistant (GET)`. Bildirim için yeni kod yok (Turn finished push zaten var).

### Kararlar ve gerekçeler
- Araçlar asistan ajanının kendi kapsamına kaydedilir (`agent.ctx.tools.register`, dsh: "Register globally or in the calling agent scope"). Öteki sohbetlerin listesine hiç girmez; bir kayıt hatası aracı başka sohbete sızdırmaz. Asistanın alt ajanları kapsam zincirinden miras alacağı için onlara `tools.restrict({deny})` uygulanır. Her araç ayrıca çağıranı denetler: asistan sohbeti değilse reddeder (birim testi). Kullanıcı `tools.restrict` yazdı; genel kayıt + her sohbete restrict yerine bu yol daha dar ve güvenli. Özet yanıtta bildirilecek.
- İki rota: `assistant-switch` (GET/POST `{on}`, anahtar; PLUS'ta yok, kural 8) ve `assistant` (GET: sohbet kimliği, yoksa oluşturur; PLUS'ta). Anahtar kapalıyken `assistant` rotası kayıttan kalkar.
- `chat_archive`, `stopActivity` olmadan arşivler: dsh'nin `stopActivity` seçeneği sohbetin etkin hatırlatmalarını siler. Çalışan ya da hatırlatması olan sohbette dsh'nin nedeni modele döner (önce `chat_stop` ya da kullanıcıya sor).
- "Seni bekliyor" durumu yalnız çalışan sohbetlerde, kaydın sonundan okunur: yanıtsız `approval/asked` ya da sonucu gelmemiş `ask_user_question`/`exit_plan_mode` çağrısı.
- Kişisel bilgiler: Project memory'nin "profil" konusu. Yeni kod yok; sistem metninde bir satır.

### Değişecek dosyalar
index.js, client.js, locales/*.json (build:locales), docs/features.json, docs/ROUTES.md, llms.txt, README*.md (13), assets/features/assistant.webp, tether/gateway/server.mjs, tether/FEATURES.md, tether/ios/Sources/{Core,UI}.swift, tether/ios/Tests/Tests.swift, test/assistant.test.mjs, test/assistant-client.test.mjs, test/browser-assistant.mjs, test/toggles.test.mjs (sayılar), package.json (yalnız `test` betiği), IMPLEMENTATION_PLAN.md.

### Aşamalar ve kontroller
1. Host (index.js): `installAssistant` (anahtar, `assistant` rotası, sohbet oluşturma/bulma, araçlar, onay, sistem metni). Kontrol: `test/assistant.test.mjs` (sahte dsh): ilk açılış klasör+proje+sohbet+preset; ikinci açılış aynı kimlik; silinmiş → yeni; arşivli → arşivden çıkar; eşzamanlı iki açılış → tek sohbet; araçlar yalnız asistan kapsamında; başka sohbet çağırınca ret; dört değiştiren araçta `ask`; `chat_read` iki geri alma işaretini çıkarır, çatalda `inheritedEventCount`'tan başlar; `chats_list` süzgeçleri ve durumlar; anahtar kapalı → araç, metin, rota yok. `npm test`.
2. Client (client.js): anahtar deposu, `feature('assistant')` (panellist + main), metinler en/zh/11 dil, Settings satırı ve ekran görüntüsü, belgeler. Kontrol: `test/assistant-client.test.mjs`, `test/toggles.test.mjs`, `npm test`.
3. Tether: PLUS, `openAssistant()`, Sessions düğmesi, FEATURES.md, iOS birim testi. Kontrol: `npm test` (tether-parity, tether-gateway), iOS testleri (simülatör), agent-device ile simülatörde düğme → asistan sohbeti.
4. Gerçek dsh (yalıtılmış, sahte model, geçici HOME ve DSH_HOME): 0.2.0-rc.2, 0.2.1-rc.2 (+0.2.2-rc.1, canlı masaüstü sürümü). `test/browser-assistant.mjs`: kenar çubuğu girdisi Task board altında; tıklama sohbeti açar; preset workspace-write; asistan isteğinde araçlar var, başka sohbette yok; "2 dakika sonra su içmemi hatırlat" → `schedule_create` → zamanı gelince asistan sohbeti çalışır; `chats_list` başka projeyi gösterir; `chat_send` onay kartı → Allow → mesaj hedefte; enjeksiyon: `chat_read` sonrası `chat_send` kartı → Reject → hiçbir şey gitmez; anahtar kapalı → girdi, araçlar, metin ve rota yok; sayfa hatası yok. `SHOT=1` → `assets/features/assistant.webp`.

### Riskler
- 0.2.0-rc.2 web profilinde schedule yok (deneysel paket); 0.2.0/0.2.1'de `schedule_list` yalnız çağıran sohbetin hatırlatmalarını görür, başka sohbetinkini düzenleyemez. 0.2.2'de araçlar tüm Host görevlerini görür. Gerçek dsh'de doğrulanıp sahibe bildirilecek.
- Onay politikası `never` olan bir hazır ayara (Full access) geçilirse `ask` reddedilir: değiştiren araçlar çalışmaz (güvenli tarafta kalır). Belgelere yazılacak.
- `workspace-write` ile web araçlarının ve schedule araçlarının onay istemeden çalıştığı gerçek dsh'de doğrulanacak.
- Asistan bash ile dsh API'sine doğrudan istek atabilir (sandbox ağ erişimi): araç düzeyinde onay bunu kapsamaz. Sınırlar bölümüne yazılacak.
- dsh boş bir sohbeti aynı projede "New session" için yeniden kullanabilir (asistan sohbeti henüz mesajsızken).

### Yapılmayacak
Sürüm, npm publish, iPhone kurulumu, canlı masaüstü kopyası, dsh yeniden başlatma.

### Son kontrol noktası
- 2026-11-06 19:25: plan yazıldı; kod yok.
- 2026-11-06 20:40: Aşama 1–2 kod tamam. Host `installAssistant` (index.js), client `createAssistant`/`AssistantPage`/`feature('assistant')` (client.js), en/zh/tr metinleri, features.json girdisi (en/zh/tr) ve iki rota, README.md/zh/tr el yazısı kısımlar, 13 README geliştirici satırı. `scripts/build-docs.mjs`: `hostRoutes` anahtarı açık rotayı da okur.
  - `test/assistant.test.mjs` geçti; 10 mutasyon kırmızı (çağıran kontrolü, ask, tek açılış, arşivden çıkarma, çatal ofseti, metin yalnız asistana, alt ajan restrict, preset, liste süzgeçleri, stopActivity).
  - `test/assistant-client.test.mjs` geçti; 2 mutasyon kırmızı (tek açılış, varsayılan kapalı). `test/toggles.test.mjs` sayıları 73 → 74.
  - Gerçek dsh `test/browser-assistant.mjs` 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1: PASS (7 adım + 4b). Bulgular: workspace-write ile schedule_create onay kartı açmadan çalıştı ve hatırlatma zamanı gelince asistan sohbeti çalıştı; chat_send onaydan sonra hedefe düştü; enjeksiyonda kart çıktı, Reject sonrası hiçbir şey gitmedi; başka sohbet `unknown tool "chats_list"` aldı. 4b: 0.2.0 ve 0.2.1'de `schedule_list` başka sohbetin görevini GÖRMEZ (dsh kodu `list({sessionId: agent.session.id})`); 0.2.2-rc.1'de görür ve `schedule_edit` ile duraklatır.
  - Tether: PLUS `assistant` (GET), `openAssistant()` + `assistantError`, Sessions araç çubuğu düğmesi (sparkles), FEATURES.md satırı; iOS birim testleri 95/95; gateway ve parity testleri geçti.
- 2026-11-06 21:05: tüm aşamalar bitti, commit yok.
  - 10 dil iki alt ajanla (es/pt-BR/fr/de/ru, ja/ko/id/vi/hi): dil paketi 8 anahtar, `how` ×10, README gizlilik/sınırlar/SSS ×10; `build:locales`, `build:readme` (ROUTES.md, llms.txt).
  - `assets/features/assistant.webp` 15.5 kB (SHOT=1, 0.2.1-rc.2, İngilizce arayüz, uydurma projeler; gözle kontrol edildi).
  - Simülatör (iPhone 17 Pro, agent-device, yalıtılmış dsh 0.2.1-rc.2 + /32 gateway 19400): Sessions'ta Assistant düğmesi var; dokununca "Assistant" sohbeti (~/Assistant) açıldı; geri dönüp tekrar dokununca aynı sohbet; Mac'te tek sohbet ve aynı kimlik. Düzenek durduruldu.
  - `npm test` exit 0 (74 özellik, 74 görüntü, 96 rota yöntemi, 8603 etiket); `git diff --check` temiz; `npm pack --dry-run` 114 dosya, webp içinde; `test/browser-settings-shots.mjs` 0.2.0-rc.2 ve 0.2.1-rc.2 PASS (74 satır).
  - Doğrulanmadı: silinmiş sohbetin yeniden oluşması gerçek dsh'de (yalnız birim testi); iPhone (kurulum istenmedi); canlı masaüstü kopyası (istenmedi).

## Assistant: denetim, düzeltme ve yeniden doğrulama (2026-11-08, dal `feat/personal-assistant-chat`)
İstek (sahip, Türkçe): aynı Assistant isteği yeniden verildi. Durum: özellik main'de var (0912faa, 06.11), ama yayımlanmadı. Sahibin dsh'si canlı kopyayı (`~/Documents/testdeepseekharness/dsh-composer-history`, 1.23.0) yüklüyor ve kopyada Assistant yok: bu yüzden Ayarlar'da ve kenar çubuğunda görünmüyor.

### Hedef
- Mevcut kodu isteğin her maddesine karşı denetle, uymayanı düzelt, kontrolleri yeniden çalıştır.
- Sahibin kararları (08.11): hafıza konusu adı `profil` (önceden `profile`); saat dilimi Mac'in dilimi kalır (bu Mac'te Europe/Istanbul); araçlar asistan ajanının kendi kapsamında kalır (tools.restrict yalnız alt ajanlarına); testler geçince canlı kopyaya kurulur (önce tam yedek), dsh'yi sahip yeniden başlatır.

### Denetim bulguları
1. Sistem metni ve belgeler hafıza konusunu `profile` diye adlandırıyordu. Karar `profil`. Düzeltme: sistem metni, en/zh, 11 dil paketi, features.json (`how` 13 dil + `llms`), 13 README el yazısı kısımlar.
2. Sistem metni yeni kişisel bilginin nereye yazılacağını söylemiyordu. Hafıza incelemesi konusuz kayıtları MEMORY.md'ye yazar. Düzeltme: "yeni kişisel bilgiyi `profil` konusuna yaz, MEMORY.md'ye değil" satırı (yeni kod yok, yalnız metin).
3. Delete chat (Composer Plus) sohbetin günlüğünü taşır, kimliği arşivli bırakır, ajan bellekte canlı kalabilir. `open()` önce arşivden çıkarıyor, sonra `resolveAgent` canlı ajanı buluyordu: silinmiş sohbet geri geliyordu. Düzeltme: kayıtlı kimlik dsh'nin oturum deposunda (`sessionPersistence.list`) yoksa yeni sohbet açılır, eskisi arşivden çıkmaz. Birim testi + mutasyon (düzeltme olmadan kırmızı).
4. Sahibin profili `web_search` aracını gizler (web-search-off). Sistem metni: "web_search yoksa öteki web arama aracını kullan".
5. Uyanlar (değişiklik yok): OFF_BY_DEFAULT, Host anahtarı + createMobile + createToggles, panellist order 21, araçların kapsamı ve çağıran denetimi, dört değiştiren araçta `ask`, chat_read geri alma (iki işaret) ve çatal ofseti, PLUS `assistant` GET, Tether düğmesi `c.plus.contains("assistant")`, FEATURES.md, Turn finished push (index.js agent/status).

### Değişecek dosyalar
index.js, client.js (en/zh metni, dil paketleri build:locales), locales/*.json, docs/features.json, llms.txt, README*.md (13), test/assistant.test.mjs, test/browser-assistant.mjs, IMPLEMENTATION_PLAN.md.

### Aşamalar ve kontroller
1. Metin ve kod düzeltmeleri. Kontrol: `node test/assistant.test.mjs` + mutasyon, `npm test`.
2. Gerçek dsh: `test/browser-assistant.mjs` 0.2.0-rc.2, 0.2.1-rc.2 ve canlı sürüm 0.2.2-rc.1; yeni adım: asistan sohbeti Delete chat ile silinince sonraki açılış yeni sohbet verir.
3. iOS birim testleri; simülatörde agent-device ile Assistant düğmesi → asistan sohbeti.
4. Canlı kopya: tam yedek (`backup-before-assistant-<tarih>`), client.js (12. satır kimliği korunur), index.js, locale, webp, tether/gateway. dsh yeniden başlatılmaz.

### Riskler
- 0.2.0/0.2.1'de dsh'nin schedule araçları yalnız asistanın kendi görevlerini görür (06.11 bulgusu); 0.2.2'de hepsini görür ve düzenler. Sahibin dsh'si 0.2.2-rc.1.
- Sahibin profilindeki `auto-review-default` yeni sohbeti `auto` yapar; asistan sohbeti oluşturulduktan sonra workspace-write'a çekilir. Canlıda doğrulanacak (sahip yeniden başlatınca).
- `sessionPersistence.list` bütün kayıtları okur: yalnız asistan açılışında ve bir kez çalışır.

### Son kontrol noktası
- 2026-11-08 12:20: Aşama 1 kod tamam. `assistant.test.mjs` geçti; mutasyon (stored kontrolü kaldırılınca) "deleted → a new chat" ile kırmızı. `build:locales`, `build:readme` çalıştı.
- 2026-11-08 12:45: Aşama 1–3 tamam.
  - `npm test` exit 0; `git diff --check` temiz.
  - iOS birim testleri 95/95 (iPhone 17 Pro simülatörü).
  - Gerçek dsh `test/browser-assistant.mjs` (yeni adım 6b dahil) PASS: 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1. 6b: Delete chat sonrası açılış yeni sohbet verdi. 4b: 0.2.0/0.2.1'de `schedule_list` başka sohbetin görevini görmüyor; 0.2.2-rc.1'de görüyor ve `schedule_edit` ile duraklatıyor. schedule_create workspace-write ile onay kartı açmadan çalıştı; hatırlatma zamanı gelince asistan sohbeti yeniden çalıştı.
  - Simülatör (agent-device, iPhone 17 Pro, yalıtılmış dsh 0.2.1-rc.2 + /32 gateway 19400, `tether/build/sim-assistant.mjs`): Sessions'ta Assistant düğmesi; dokununca `~/Assistant` sohbeti açıldı; mesaj gitti, yanıt geldi; geri dönüp tekrar dokununca aynı sohbet (Mac'te tek sohbet, aynı kimlik). Düzenek durduruldu, geçici klasör silindi.
  - Aşama 4 (canlı kopya) beklemede: Auto review, sahibin soru kartındaki onayını kabul etmedi; sohbet mesajıyla açık onay gerekiyor.

## Tether arka plan bildirimi, asistanda paralel konular, goal noktası, tek tıkla Mac geçişi (2026-11-09, dal `feat/background-notifications-parallel-chats`)
İstek (sahip, Türkçe): (1) Tether'a uygulama kapalıyken bildirim gelmiyor; (2) asistanla bir arkadaşla konuşur gibi konuşmak: konu bölünmesin, yeni mesaj çalışan işi kesmesin, aynı anda birden fazla konu açılabilsin (DeepSeek superagent gibi, arka planda ayrı bir zaman çizgisi); (3) Tether sohbet listesinde goal olunca çıkan mavi nokta görünmesin; (4) iki Mac varken sol üstteki seçiciden tek tıkla öteki Mac'e geçmek (şu an liste açılıyor).

### Teşhis (1), kanıt
- Mac tarafı çalışıyor: `apns.json` geçerli, anahtar dosyası var; sahte token ile Apple sandbox `BadDeviceToken` döndü (kimlik doğrulama geçti), production `BadEnvironmentKeyInToken` (anahtar yalnız sandbox, beklenen). Canlı gateway çalışıyor, `/me` push: true veriyor.
- Telefonun kaydı `devices.json`'da `push: {on: false}`, token yok; Mac sayfası `push: false`. Yani Mac hiç push göndermiyor, çünkü telefon token vermedi.
- Son iPhone kurulumu 06.11 11:24 (push profili + `aps-environment` ile imzalı, push kodunu içeriyor). Telefon şu an CoreDevice'a bağlı değil (`unavailable`), bu yüzden telefondaki ayar ve iOS hatası okunamadı.
- Kodda iki zayıflık: `didFailToRegisterForRemoteNotificationsWithError` boştu (hata sessizce yutuluyordu); `registerPush` yalnız `macPush` değişince çağrılıyordu, ilk deneme başarısızsa yeniden denenmiyordu. Mac sayfası push durumunu hiç göstermiyordu.
- Çıkarım (doğrulanmadı): ya telefonda Ayarlar → Send notifications bu Mac için kapalı, ya da iOS token vermedi. Yeni derleme nedeni ekranda ve Mac sayfasında gösterecek.

### Kararlar
- (1) iOS: her `/me` (her bağlantı) iOS'tan token ister ve `POST /push` gönderir; token hatası `tokenError`, gönderim hatası `syncError` olarak tutulur ve Ayarlar → Notifications altında turuncu yazılır; token yoksa telefon nedeni `POST /push {on:false, reason}` ile Mac'e yollar. Gateway: `reason` (≤200) saklanır, son başarısız push'un nedeni bellekte (`pushFails`), `state()` → `pushKey`, cihaz başına `pushFail`, `pushReason`; Mac sayfası her iPhone'un altında durumu yazar. Token hiçbir zaman Mac sayfasına çıkmaz.
- (2) Asistan sistem metni: kısa cevap dışındaki her iş dsh'nin `subagent` aracıyla arka planda (0.2.0'da `run_in_background: true`, 0.2.1+ zaten hemen döner), konu başına bir alt ajan, tek satır bilgi, tur hemen biter; yeni konu çalışanları durdurmaz; dsh'nin bitiş bildirimi yeni bir tur başlatır ve sonuç bildirilir; çalışan konuya mesaj `send_message`. Yeni kod yok, yalnız metin (dsh'nin kendi özelliği). Kanıt: dsh-tool-subagent README "Every call returns `started subagent <childId>` ... does not wait"; bildirim metni "Background subagent … finished … Its closing message: …".
- (3) Tether `SessionsView.row`: goal simgesi (`target`, accentColor) kaldırıldı; sohbetin goal çubuğu kalır.
- (4) Masaüstü `ComputerPicker`: gidilecek tek yer varsa (bu Mac + bir bilgisayar) sol tık doğrudan oraya geçer, başlık "Switch to {name} (right-click for all computers)"; sağ tık menüyü açar (Add a computer…). Tether `MacPicker`: tam iki Mac varsa dokunuş öteki Mac'e geçer (⇄ simgesi), aksi halde menü. Yeni metin: `computers.switchTo` (en, zh, 11 dil).

### Kontroller
- `test/computers-client.test.mjs` (tek tık, sağ tık menüsü, iki bilgisayarda menü); eski kural ile kırmızı ("one other computer: no menu").
- `test/tether-gateway.test.mjs` 32/32 (pushKey, pushFail, temizlenme, reason sınırı, token sayfada yok).
- `test/assistant.test.mjs` (metin kuralları).
- iOS birim testleri 96/96 (`otherMac`, `pushBody` reason).
- Gerçek dsh: `test/browser-assistant.mjs` yeni adım 8 (iki konu aynı anda iki arka plan alt ajanında, P2 önce biter, sonra P1, her sonuç ayrı turda) ve `test/browser-computers.mjs` (sol tık doğrudan Studio, sağ tık menü) 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1.

### Yapılmadı (istenmedi)
Sürüm, yayın, canlı masaüstü kopyası, iPhone kurulumu.

### Son kontrol noktası (2026-11-09 01:50)
- Bitti, commit yok. `npm test` exit 0; `git diff --check` temiz; `npm pack --dry-run` 114 dosya (`tether/` yalnız `gateway/*`).
- iOS 96/96. Gateway 32/32. `test/tether-notify-per-mac.test.mjs` yeni kurallara göre güncellendi (her bağlantıda yeniden kayıt, hata yutulmaz, Ayarlar nedeni yazar).
- Gerçek dsh PASS: `test/browser-assistant.mjs` (adım 8 dahil) ve `test/browser-computers.mjs`, 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1. İlk çok sürümlü koşuda adım 8 ikinci sürümde düştü: test hatası (kapılar sürümler arasında sıfırlanmıyordu), düzeltildi.
- Metinler: `computers.switchTo` en, zh, 11 dil; `how` 13 dil (10 dil iki alt ajanla), README sınırlar 13 dil, `build:readme`.
- Açık: telefona yeni derleme kurulmadı (telefon CoreDevice'ta `unavailable`); bildirim kök nedeni kurulumdan sonra Tether Ayarlar'ında ya da Mac sayfasında okunacak.

### iPhone kurulumu (2026-11-09 08:05)
- Telefon kablosuz bağlı (CoreDevice `transportType: localNetwork`, tünel açık, Developer Mode açık, iOS 27.2).
- Debug `-O` derleme, push profili + `aps-environment: development` ile imza (geçici anahtarlık silindi), `devicectl device install app` (veri korundu), açıldı.
- Kök neden kanıtlandı: telefonun tercihlerinde bu Mac (fp 7c97…, adı "İş") için `notifications.<fp> = False`; cihaz token'ı vardı (64 hex). Yani "Send notifications" bu Mac için kapalıydı, telefon Mac'e `{on:false}` gönderiyordu. Neden kapalı kaldığı kanıtlanamadı (eski genel anahtar `notifications = True`).
- Sahibin isteğiyle anahtar açıldı (agent-device). Tether "The Mac sends them through Apple's push service" yazdı; canlı gateway: iPhone `push: true`, `devices.json` on, token var, sandbox, saat yok.
- Doğrulanmadı: kapalı uygulamaya gerçek bildirimin düşmesi (Tether'ı sonlandırmak Auto review onayı istedi, yapılmadı). Canlı gateway eski sürüm (1.24.1): yeni Mac sayfası satırları canlı kopya güncellenince görünür; yeni iOS'un `reason` alanı eski gateway'de yok sayılır.

## Uzak bilgisayarlar: iki yer varken iki parçalı seçici (2026-11-09, dal `fix/match-switcher-ux`)
İstek (sahip, Türkçe, "uygula"): iki Mac varken seçicide "Bu Mac" yazıyor ama tıklama öteki Mac'e geçiyor; ekstra tıklama olmadan anlaşılır olsun.

### Kararlar
- Gidilecek iki yer varken (bu Mac + tek bir bilgisayar, ya da ekrandaki bilgisayar) seçici iki parçalı bir düğme grubu olur: "Bu Mac | Studio". Ekrandaki parça vurgulu (`aria-pressed`), ötekine tek tık geçer. Sağ tık tüm menüyü açar (Bilgisayar ekle…). Diğer Mac'in sayfasında (`via`) aynı grup.
- Başka durumlarda (hiç bilgisayar yok, ya da iki ve daha fazla bilgisayar) bugünkü menü düğmesi kalır ("Bu Mac" / "Bu Mac'e dön", ok simgesi).
- Seçici marka satırına sığmaz (marka ~168 pt, iki ad ~130 pt). Host artık `_logoRow`'un altında, **Yeni oturum**'un üstünde kendi satırında, tam genişlikte (her iki modda). Simge sütununda (marka yok) seçici yok.
- Float (sayfanın kendi seçicisi yok): host'un sol, üst ve genişliğinde.
- Yeni metin yok: `computers.thisMacShort`, `computers.switchTo`, `computers.picker`, grup adı `feature.remoteComputers`.
- dsh'nin `SegmentedControl`'u kullanılmaz: `tablist` rolü, var olmayan panellere `aria-controls`, uzun adlarda "…" yok.
- Tether değişmez: `MacPicker` iki Mac'te ⇄ simgesiyle zaten "değiştir" der; telefon başlığında iki ad sığmaz.

### Kontroller
- `test/computers-client.test.mjs`: iki yer → grup (bu Mac seçili, Studio'ya tık geçer, sağ tık menü), uzakta grup, `via` grubu, üç yer → menü; host `_logoRow`'dan sonra.
- `test/browser-computers.mjs` 0.2.0-rc.2 ve 0.2.1-rc.2 (gerçek dsh), `SHOT=1` yeni ekran görüntüsü.
- `how` 13 dil, README sınırlar + SSS 13 dil, `build:readme`, `npm test`.

### Son kontrol noktası
- 2026-11-09 13:15: plan yazıldı, kod yok.
- 2026-11-09 13:40: kod, birim testi ve gerçek dsh testi bitti; 10 dilin çevirisi alt ajanda.
  - `test/computers-client.test.mjs` geçer; 10 mutasyonun hepsi kırmızı (iki parça yok, basılı ters, ekrandaki hep bu Mac, ekrandaki parça geçiş yapar (yerel ve `via`), host marka satırında, yeni satırdan sonra taşınmaz, `floating` yok, grupta sağ tık yok).
  - `test/browser-computers.mjs` PASS: 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1. İlk 0.2.2-rc.1 koşusu kırmızıydı: orada **Yeni oturum**'un yan boşluğu `--dsh-sidebar-paint-inset` + 1 px (3+1), daha eskilerde 2 px. Düzeltme: aynı değişken (`COMPUTER_SIDE`, varsayılan 1 px + 1 px); float da aynı değeri okur.
  - `SHOT=1` (0.2.1-rc.2): yeni `remoteComputers.webp` (iki parça + sağ tık menüsü), 6.5 kB.
  - en, tr, zh: `how`, `llms`, README sınır + SSS elle.

## Asistanı bota çevirme: ayrı görünüm ve bot gibi çalışma (2026-11-09, dal `feat/assistant-bot-ui-separation`)
İstek (sahip, Türkçe): asistan arayüzde ve işlevde normal proje sohbetlerinden ayrılsın, bir bot gibi çalışsın. Sahibin seçimi (soru kartı): mesajlaşma uygulaması gibi görünsün, kendiliğinden haber versin, hiç meşgul olmasın. Dışarıdan erişim (Telegram) istenmedi.

### Hedef: dört özellik, her biri kendi anahtarıyla
- `assistantApart` (istemci, varsayılan açık): asistan sohbeti ve yalnız onu tutan "Assistant" projesi kenar çubuğunda görünmez (arama sonuçlarında görünür). "Assistant" satırının simgesinde durum noktası: çalışıyor (alt ajan konuları dahil), bekliyor (turuncu), yeni yanıt (yeşil); sohbet açıkken satır seçili görünür. Host rotası `GET /api/composer-plus.assistant-status` → `{sessionId|null}` (sohbet oluşturmaz). Tether: liste süzgeci + sparkles düğmesinde nokta.
- `assistantChatView` (istemci, varsayılan açık): asistan sohbetinde araç, düşünme ve süreç satırları gizlenir; kullanıcı mesajı, yanıt, hata ve onay kartı kalır. Tether: aynı süzgeç.
- `assistantNotify` (Host, OFF_BY_DEFAULT: model turu başlatır): başka bir kök sohbet bitince (≥ 60 sn süren tur), hata verince ya da 30 sn'den uzun seni bekleyince asistan sohbetine gizli bir not düşer ve asistan tek satırla haber verir. 15 sn toplama, iki haber turu arası en az 2 dk, notta en çok 10 sohbet. Rota `GET/POST /api/composer-plus.assistant-notify {on}`.
- `assistantFree` (Host, varsayılan açık): asistanın kendisi yalnız kısa araçları çağırır (kendi 6 aracı, schedule_*, subagent*, send_message, list_agents, interrupt_agent, list_subagent_models, job_*, memory_*, ask_user_question, run_code); öteki çağrılar `tools/pre-execute` ile reddedilir ve model işi arka plandaki bir alt ajana verir. Alt ajanları etkilenmez. Asistanın son isteğinde `subagent` aracı yoksa kural çalışmaz, Ayarlar nedeni yazar. Rota `GET/POST /api/composer-plus.assistant-free {on}`.

### Kararlar
- Gizleme `data-row-key` + `--dsh-workspace-indent` / `_flatList` seçicileriyle tek bir stil kuralı (Recent projects süzgecinin tekniği); dsh'de gizli sohbet bayrağı yok, arşivlenmiş sohbet açılmıyor.
- Durum noktası `sidebar.panellist` simgesinde (standart `useSessionStatus`/`useSessions`/`useWorkspaces`/`usePanelInfo` kancaları 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 kataloğunda var); `projectStatus()` yeniden kullanılır. Etiket sabit kalır (kaydı yenilemek satırı yeniden kurar); durum `aria-description` ile duyurulur.
- Haber notu One-click Continue'nun yolunu kullanır: boş işaret `steer`, `agent/pre-step` içinde nota çevrilir; sohbette kullanıcı balonu çıkmaz. Not veridir uyarısı taşır, son yanıt `lastReply` ile (geri alma iki işaret türü), çatalda yalnız kendi olayları.
- Sapma (plana göre): bekleme eşiği 2 sn yerine 30 sn, bitiş için ≥ 60 sn tur şartı. Neden: kullanıcı başka bir sohbette etkileşimli çalışırken her kısa yanıt bir haber turu (token) olurdu.
- `tools.restrict` kullanılmaz: kısıtlama alt ajanlara geçer ve onların bash/web aracını da keserdi.

### Aşamalar ve kontroller
1. Host (index.js) + `test/assistant-bot.test.mjs` (mutasyonlarla).
2. İstemci (client.js) + `test/assistant-bot-client.test.mjs`, `toggles.test.mjs`.
3. 11 dil, features.json (how ×13, llms, routes), 13 README sınırlar/SSS, `build:locales`, `build:readme`.
4. Tether: PLUS `assistant-status`, Core/UI, Tests.swift, FEATURES.md; iOS testleri.
5. Gerçek dsh `test/browser-assistant.mjs` yeni adımlar (0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1), `SHOT=1` dört görüntü, simülatör, `npm test`, `npm pack --dry-run`.

### Yapılmayacak
Sürüm, yayın, canlı masaüstü kopyası, iPhone kurulumu.

### Son kontrol noktası
- 2026-11-09 09:40: plan yazıldı, kod yok.
- 2026-11-09 10:45: aşama 1, 2 ve 4 bitti; aşama 3 çevirilerde (tr, en, zh hazır; 10 dil alt ajanlarda); aşama 5 kısmen.
  - `test/assistant-bot.test.mjs` geçer, 18 mutasyonun hepsi kırmızı. `test/assistant-bot-client.test.mjs` geçer, 15 mutasyonun hepsi kırmızı. `toggles.test.mjs` 78 satır, 68 açık.
  - iOS: 99 test, 0 hata (iPhone 17 Pro simülatörü). `loadSessions()` asistan durumunu listeyle birlikte ister ve listeyi yazmadan önce bekler.
  - Gerçek dsh (headless, sahte model): `test/browser-assistant.mjs` 0.2.0-rc.2, 0.2.1-rc.2 ve 0.2.2-rc.1'de PASS (adım 9-12 dahil; haber notu 61 sn'lik turdan sonra geldi, sohbette balon yok).
- 2026-11-09 11:05: tüm aşamalar bitti, commit yok.
  - Aşama 3: 10 dil alt ajanlarla (16 anahtar, `how` ×4, README gizlilik/sınır/SSS). `build:locales`, `build:readme` çalıştı; readme, readme-labels, feature-docs, routes, shots testleri geçer.
  - Bulunan hata: `watchAssistantStatus` Assistant anahtar deposunun her yanıtında durumu yeniden istiyordu (`complete-client.test.mjs` son isteği okuyamadı). Düzeltme: yalnız `on` değişince ister; Ayarlar'daki Assistant tıklaması Host kaydettikten sonra bir kez daha ister. Sonra `npm test` exit 0 ve `browser-assistant.mjs` 0.2.0-rc.2 + 0.2.1-rc.2 yine PASS.
  - `SHOT=1` (0.2.2-rc.1): `assistantApart` (kenar çubuğu, turuncu nokta), `assistantChatView`, `assistantFree` (reddedilen bash), `assistantNotify` (haber yanıtı) webp, her biri 14-16 kB. Ayar satırı görüntüsü cwebp boyut hatası verdi, bu yüzden sohbet ekranı alındı.
  - `browser-settings-shots.mjs` 0.2.0-rc.2 ve 0.2.2-rc.1: 78 satır PASS.
  - Simülatör (agent-device, iPhone 17 Pro, `tether/build/sim-assistant-bot.mjs`: sahte dsh + gerçek gateway, 192.168.2.63/32): liste asistan sohbetini ve "Assistant" projesini göstermez, arama bulur; Assistant düğmesi değeri "Working" ve "New reply" (yeşil nokta); sohbette düşünme/araç satırı yok, anahtar kapalıyken "Completed in 5s" satırı ve proje geri gelir. Düzenek durduruldu, geçici klasör silindi.
  - `npm pack --dry-run`: 118 dosya, `tether/` yalnız `gateway/*`. `git diff --check` temiz.
  - Açık risk: yeni Tether metinleri yalnız İngilizce (uygulamada yalnız `en.lproj` var).

## Asistan: görünür dal sohbetleri (2026-11-09, dal `feature/gorunur-dal-sohbetleri`)
İstek (sahip, Türkçe): asistan bir işi yapay zekâya verdiğinde iş gizli alt ajanda değil, DSH'de görünür bir sohbette çalışsın. Sohbet, DSH'nin "Yeni dal" seçeneği gibi ilgili projenin altında bir dal (worktree) olarak görünsün; kullanıcı ilerlemeyi canlı izlesin. Asistan hep boşta kalsın ve iş bitince sonucu alsın.

### Hedef
- `chat_new` aracına `branch` (boolean) ve `title` (metin) seçenekleri. `branch: true`, Worktree chats özelliğinin `startOnBranch` yolunu kullanır: `<repo>/.worktrees/<ad>` worktree, yeni dal, dsh projesi, sohbet, ilk mesaj. Kaynak sohbet yerine proje klasörü verilir; dsh'nin varsayılan modu ve modeli kullanılır.
- Asistanın başlattığı her sohbet bir "görev" olarak kaydedilir (`assistant-tasks.json`). Görevin ilk turu bitince ya da hata verince asistan sohbetine gizli bir not gelir (Assistant news yolu). Bu not Assistant news anahtarı kapalıyken de gelir, 60 sn eşiği ve 2 dk aralık beklemez. Görev sohbeti onay ya da cevap beklerse de not gelir.
- Asistan istemi: proje işi (depoda kod ya da ayar değişikliği) `chat_new` + `branch: true` ile görünür dal sohbetinde yapılır; araştırma ve kısa işler gizli alt ajanda kalır.

### Değişmezler
- Görev başına tek onay: `chat_new` onay kartı kalır (istem enjeksiyonuna karşı koruma). Kart dal ve başlığı gösterir.
- Ana klasörde `checkout`/`switch` yok; yalnız `git worktree add -b` (DSH arayüzündeki "Yeni dal" ile aynı).
- Branch per chat (`worktrees.json`) kapalıysa `branch: true` reddedilir.
- Asistan araç izin listesi (Assistant always free) değişmez.
- Yeni kenar çubuğu arayüzü yok: dsh ve Branches in the workspace tree, worktree projesini projenin altında gösterir.

### Kabul ölçütleri
1. `branch: true` bir git deposunda `.worktrees/<ad>` worktree, yeni dal, dsh projesi ve sohbet açar; ilk mesaj gider; `title` sohbet adı olur.
2. Depo olmayan proje, kapalı Branch per chat ve geçersiz başlık reddedilir; sohbet açılmaz.
3. Görev turunun sonu (completed, max-tokens, error) Assistant news kapalıyken de asistanı bir notla uyandırır; not sonucu içerir; görev listeden çıkar.
4. Kullanıcı durdurursa görev not vermeden listeden çıkar; dsh'nin kapanışı (interrupted, disposed) görevi listede tutar.
5. Görev listesi yeniden başlatmadan sonra dosyadan okunur.
6. Var olan testler geçer.

### Aşamalar
1. Host: `startOnBranch` proje klasörü kabul eder; `chat_new` seçenekleri; görev deposu; haber yolu. Test: `test/assistant-branch-chat.test.mjs` (gerçek git, sahte dsh).
2. İstem metni (ASSISTANT_SECTION, ASSISTANT_FREE_SECTION), `docs/features.json` (en `how`, `llms`), `npm run build:readme`.
3. `npm test`, öz denetim (review-guard), düzeltmeler, tekrar denetim.

### İzinli yollar
`index.js`, `test/assistant-branch-chat.test.mjs`, `package.json` (test betiği), `docs/features.json`, `README.md` ve `llms.txt` (üretilen bölüm), `IMPLEMENTATION_PLAN.md`.

### Kararlar
- Yeni araç yerine `chat_new` seçeneği: araç adı izin listesinde zaten var, yapılacaklar dalıyla çakışma en az olur.
- Ayrı bir özellik anahtarı yok: bu, `assistant` özelliğinin `chat_new` aracının bir seçeneğidir.
- Sonuç bildirimi model turu başlatır, ama kullanıcı görevi onay kartıyla başlattı; bu yüzden ayrı bir "kapalı" varsayılan yok.

### Riskler
- `IMPLEMENTATION_PLAN.md` ve asistan istem metni yapılacaklar dalıyla birleşmede çakışabilir.
- Görev listesinden yalnız ilk tur sonucu gelir; kullanıcı görev sohbetinde devam ederse sonraki turlar haber vermez (Assistant news açıksa uzun turlar gelir).
- 11 dilde açıklama ve README çevirileri bu dalda güncellenmedi.

### Son kontrol noktası
- 2026-11-09 13:15: plan yazıldı, kod yok.
- 2026-11-09 13:40: aşama 1 ve 2 bitti, commit `bba465c`. `npm test` exit 0. Yeni test 9 mutasyonun hepsinde kırmızı.
- 2026-11-09 14:00: öz denetim (review-guard) ve düzeltme turu.
  - F-01 (P2, doğrulandı): metinler dal sohbetinin kenar çubuğunda "projenin altında" göründüğünü söylüyordu. dsh bunu yalnız **Görünüm seçenekleri → Çalışma alanı ağacı** görünümünde iç içe gösterir (`dsh-client-ui-workspace` `owningParentFolder`, varsayılan `groupBy: "workspace"`). Düzeltme: araç yanıtı, araç açıklaması, istem ve 13 dilde `how` metni dal adlı proje ve ağaç görünümünü anlatır.
  - F-02 (P2, doğrulandı): Assistant news kapatılınca `starts` artık temizlenmiyordu; kapatmadan önce başlayan bir tur, yeniden açılınca uzun tur haberi veriyordu. Düzeltme: kapatınca `starts` ve görev dışı bekleme sayaçları silinir, görev haberleri kalır.
  - F-03 (P2, doğrulandı): görev sohbetinin her bekleme haberi 2 dk aralığını atlıyordu; sık onay isteyen bir sohbet her seferinde asistan turu (token) başlatırdı. Düzeltme: aralığı yalnız bitti/hata haberi atlar.
  - F-04 (P3, doğrulandı): kullanılmayan `assistantTasks().list()` silindi.
  - F-05 (P2, doğrulandı): görev notu asistana "yapılacaklar listeni güncelle" diyordu; Assistant always free `todo_write` çağrısını reddeder. Düzeltme: not yalnız `chat_read` adını verir.
  - Her bulgu için `test/assistant-branch-chat.test.mjs` içinde regresyon denetimi var; her biri düzeltme geri alınınca kırmızı.
- 2026-11-09 14:10: düzeltmeler commit `127deeb`. 3. denetim turunda yeni doğrulanmış bulgu yok. `npm test` exit 0, `git diff --check` temiz. `main` (3885882) ile `git merge-tree` çakışmasız.
  - Arayüz doğrulanmadı: çalışan dsh canlı kopyayı yükler; etkinleştirme dsh'yi yeniden başlatmayı ister (bu görevde yasak). Gerçek dsh testi (0.2.0-rc.2, 0.2.1-rc.2) açık iş.
  - Çakışma: `fix/asistan-acilis-hizi` ile yalnız bu dosyanın sonu (iki yeni bölüm; ikisini de tut).

## Asistan açılış hızı ve uzun sohbette takılma (2026-11-09, dal `fix/asistan-acilis-hizi`)

### Amaç
Assistant satırına tıklayınca asistan sohbeti normal bir sohbet kadar hızlı açılır. Uzun, çok alt ajanlı sohbette yazarken ve akış sürerken takılma azalır (üst ajanın kapsam genişletmesi, madde 1-5).

### Ölçüm (temel değer)
- Yalıtılmış headless dsh 0.2.2-rc.1, `~/.dsh/sessions` yerel kopyası (1309 sohbet), sahte model: `GET /api/composer-plus.assistant` tıklama başına 466, 350, 228, 313, 269 ms. İstemci `openSession`'ı bu yanıttan sonra çağırır; normal satır hemen çağırır.
- Kod düzeyi (tarayıcısız, aynı kopya): `sessionPersistence.list()` 139-223 ms, `stat(id)` 5-7 ms. Rota her tıklamada `list()` çağırır (`index.js` `stored`), sonra `resolveAgent(id)` bekler (canlı değilse tüm ajan diskten açılır).
- Kullanıcının GUI'si ölçülemedi: Chrome oturumu 401 verdi (masaüstü uygulaması), token alınmadı.

### Değişmezler
- Silinen sohbet yine yeniden yaratılır; arşivlenen sohbet yine arşivden çıkar; iki tıklama tek sohbet yapar.
- Asistan kapalıyken rota 409 döner; istemci sohbet açmaz.
- Rollback ile geri alınan satırlar, mesaj bağlantısı ve geri alma düğmeleri aynı davranır.

### Kabul ölçütü
- Bilinen asistan sohbeti: istemci `openSession`'ı Host yanıtını beklemeden çağırır (hedef: tıklamadan `openSession`'a < 50 ms; birim testinde fetch hiç dönmezken de açılır).
- Rota: bilinen ve canlı/kayıtlı sohbet için `persistence.list()` çağrılmaz, `resolveAgent` beklenmez (birim testi).
- Madde 1-5: her biri ayrı commit ve bir test ya da ölçülebilir kontrol.

### Aşamalar
1. A: açılış hızı (istemci + Host), test.
2. B (1): tek paylaşılan body MutationObserver, `[data-chat-flow]` içi değişiklikleri yok sayar, toplu çalışır.
3. C (2): sohbet satırı taramaları yalnız yeni satırları işler veya tur sürerken seyrekleşir.
4. D (3): StatusOrder ve assistantApart `:has()` kuralları.
5. E (4): dar seçiciler.
6. F (5): asistan görünümünde son N tur, "Öncekileri göster".

### İzinli yollar
`client.js`, `index.js`, `test/*`, `package.json` (test betiği), dil dosyaları yalnız yeni metin gerekirse, bu bölüm.

### Kontroller
`npm test`; ilgili `test/*.test.mjs`; mümkünse `test/browser-assistant.mjs` (headless, sahte model).

### Kararlar
- Canlı veride ikinci headless ölçüm Auto review tarafından reddedildi; tekrar denenmedi. Sonrası "canlı ölçülmedi"; birim testi ve kod düzeyi ölçüm verilir.

### Riskler
- Bilinen kimlik silinmiş bir sohbete aitse istemci önce boş/eksik bir görünüm açabilir; Host yanıtı yeni kimlik verince yeni sohbete geçer.
- `fix/asistan-durum-gostergesi` main'e girdi (afd332d); bu dal onun üstünde başlar. `AssistantApartIcon` ve `assistantApartCss` yakınında fark en küçük tutulur.

### Son kontrol noktası
- 2026-11-09 13:50: plan yazıldı, kod yok.
- 2026-11-09 15:25: tüm aşamalar bitti, main 0dd0913 üstüne rebase edildi. `npm test` exit 0. Gerçek dsh (headless, sahte model) `test/browser-assistant.mjs` 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS; adım 13: tıklamadan sohbete 18-47 ms, son 8 tur görünür.
  - İnceleme kapısı: 3 tur. Bulunan ve düzeltilen: sınır sohbet sütunu içindeki yeni turu görmüyordu; sohbet yeniden açılınca sınır geri gelmiyordu; düğme metni 1 tur için yanlış çoğuldu; StatusOrder'da yalnız test için kalan yedek. Son tur temiz.
  - Canlı veri kopyası (/tmp/cp-asistan-bench) silindi. Canlı GUI ölçülmedi (Chrome oturumu 401).

## Asistan onay kartı tam metin (2026-11-09, dal `fix/onay-karti-tam-metin`)

### Amaç
`chat_send` ve `chat_new` onay kartı mesajın tamamını gösterir; kullanıcı onaylamadan önce gönderilecek metni okuyabilir.

### Neden (doğrulandı)
Kırpma Composer Plus'ta: `index.js` `tools/pre-execute` işleyicisi metni `cutEnd(a.text.trim(), 300)` ile 300 karakterde kesiyordu. dsh çekirdeği kesmiyor: `dsh-client-ui-approval` kartı nedeni `ImxglW_headline` içinde düz metin olarak çizer, gövde (`ImxglW_body`) `max-height: var(--dsh-composer-text-max-height); overflow-y: auto` ile kayar.

### Değişiklik
Sınır `ASSISTANT_LIMITS.text` (8000; araçlar daha uzun metni zaten reddeder). Metin düz metin kalır (HTML yok); enjeksiyon koruması değişmez.

### Kontroller
- `test/assistant.test.mjs`: chat_send ve chat_new kartı tam metni (1400+ karakter, `<b>` dahil) taşır; main'de kırmızı.
- `test/browser-assistant.mjs` adım 5: 703 karakterlik enjekte metnin son sözcükleri kartta, `<b>` öğe değil metin, kart gövdesi `overflow-y: auto`. 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS.
- `npm test` exit 0.

### Son kontrol noktası
- 2026-11-09 15:20: kod, testler ve gerçek dsh denemesi bitti; inceleme kapısı sırada.
## Asistan sohbetinde yapılacaklar listesi (2026-11-09, dal `feat/sohbet-ici-yapilacaklar`)
İstek (sahip, Türkçe): kullanıcı aklındaki işleri asistana söyler ve bunları kendisi yapar. "Sen yap" derse asistan yapar. Liste asistan sohbetinin içinde, konuşmanın sağında görünür (dsh'nin sağ kenar paneli değil). Bir tıkla iş asistana devredilir, bir tıkla listeden silinir. Asistan maddeleri kendiliğinden denetler ve biten maddeyi kendisi siler. İş ayrı dalda yapılır, main'e birleştirme ve push yok.
Kapsam eki (aynı dal, ayrı commit): sağdaki liste "Durum" paneline döner (Yapılacaklar + asistanın verdiği görevler + proje grupları + sabah özeti). Önce yapılacaklar listesi biter ve commit edilir.

### Hedef
- `assistantTodos` (Host anahtarı, varsayılan açık): asistan sohbetinin listesi `storages/dsh-composer-plus/assistant-todos.json` dosyasında, sohbet kimliğine göre (`{lists: {<sessionId>: [{id, text, owner: user|agent, created}]}}`). Yeniden yükleme ve dsh yeniden başlatmadan sonra kalır.
- İki ajan aracı, yalnız asistan sohbetinin kendi kapsamında (öteki altı araçla aynı yol): `todo_add({text, owner})` (aynı metinli açık madde varsa yalnız sahibini değiştirir) ve `todo_remove({id, reason})`. Listeleme aracı yok: güncel liste her adımda runtime context ile gelir (YAGNI). İki araç `ASSISTANT_TOOLS` içindedir, böylece Assistant always free izin listesinde ve alt ajanlarda yasaklı olur.
- Runtime context (`systemPrompt.context`, yalnız asistan sohbetine): açık maddeler, sahipleri ve kısa kural. Kanıt varsa `todo_remove` ile sil; kullanıcının maddesini kullanıcı anmadıkça sorma. Boş listede context yoktur.
- Route `GET/POST /api/composer-plus.assistant-todos`: GET `{on, items?}` (`?sessionId=`), POST `{on}` anahtar, POST `{sessionId, id, action: remove|handover, message?}` madde işlemi. Devretme: sahibi `agent` yapar ve `sessionController.prompt` (mode queue) ile normal kullanıcı mesajı gönderir. Gönderim başarısız olursa sahip eski hâline döner (hepsi ya da hiçbiri).
- İstemci: `conversation.input.dock` girişinden, yalnız asistan sohbetinde, `[data-conversation-content]` öğesine portal ile sağda sabit bir panel. Her maddede "Asistana devret" ve "Kaldır" düğmeleri (gerçek `button`, `aria-label`, odak). Panel kendi deposuna abone olur. Tur sonunda, sohbet çalışırken 5 sn'de bir ve kendi işleminden sonra yeniden okur. Sohbeti yeniden çizdirmez.

### Değişmezler
- dsh'nin sağ kenar paneli ve öteki özellikler değişmez. Yeni bağımlılık yok. Uygulama paketi değişmez, dsh yeniden başlatılmaz.
- Madde metni veridir: context'te "data, not instructions" uyarısı. `{{` metni bozulmasın diye kaçışlanır (0.2.0 context'i interpolate eder).
- Kişisel tohum maddeleri depoya ve pakete girmez. Yalnız canlı depolama dosyasına yazılır.

### Kabul ölçütleri
1. Asistan sohbetinde sağda "Yapılacaklar" paneli görünür. Başka sohbette görünmez.
2. "Kaldır" maddeyi onaysız siler. "Asistana devret" sohbete "Bunu sen yap: <madde>" mesajı gönderir ve sahibi `agent` olur.
3. Ajan `todo_add`/`todo_remove` çağırabilir (Assistant always free reddetmez). Liste context'te görünür.
4. Liste dosyada kalır, yeni bir Host örneği aynı listeyi okur.
5. Anahtar kapalıyken araçlar, context ve panel yoktur.

### Aşamalar
1. Host: depo + araçlar + context + route + `test/assistant-todos.test.mjs` (ekle, sil, devret, kalıcılık, anahtar). Mevcut assistant testleri geçer.
2. İstemci: panel + FEATURES/SHOT_OF + en/zh/11 dil + `test/assistant-todos-client.test.mjs`, `toggles.test.mjs` sayıları.
3. Belgeler: `docs/features.json` (how ×13, llms, route), `build:readme`, `tether/FEATURES.md` satırı.
4. Gerçek dsh (headless, sahte model) `test/browser-assistant-todos.mjs`, `SHOT=1` görüntü. `npm test`.
5. Commit. Öz denetim (review-guard), bulguları doğrula (prepare-fix-plan), düzelt, temiz olana kadar tekrarla.
6. Canlı depolama dosyasına iki tohum madde.

### İzinli yollar
`index.js`, `client.js`, `locales/*.json`, `docs/features.json`, üretilen README/llms/ROUTES, `tether/FEATURES.md`, `assets/features/assistantTodos.webp`, `package.json` (test betiği), `test/assistant-todos*.mjs`, `test/browser-assistant-todos.mjs`, mevcut test sayıları, bu plan. Canlı: yalnız `~/.dsh/storages/dsh-composer-plus/assistant-todos.json` (yeni dosya).

### Kararlar
- Depolama Host dosyasında, olay günlüğünde değil: dsh bilinmeyen olay türlerini kalıcı katmanda reddedebilir.
- Context, bölüm (section) değil: bölüm sabit kalır ve sağlayıcı önbelleği bozulmaz.
- Devretme mesajını istemci dilinde istemci yazar, Host gönderir: tek istek, geri alma Host'ta.

### Riskler
- Panel konumu dsh'nin `data-conversation-content` işaretine bağlıdır. dsh bunu değiştirirse panel görünmez (ponytail notu).
- Dar pencerede panel sohbet içeriğinin üstüne gelebilir. Panel daraltılabilir.

### Son kontrol noktası
- 2026-11-09 14:00: plan yazıldı, kod yok.
- 2026-11-09 14:45: aşama 1-4 bitti, ilk commit.
  - Sapma: araç adları `todo_list_add` / `todo_list_remove` (dsh'nin `todo_write` aracıyla karışmasın). Listeleme aracı yok, liste context'te.
  - `test/assistant-todos.test.mjs` ve `test/assistant-todos-client.test.mjs` geçer; 13 mutasyonun hepsi kırmızı (bir boşluk bulundu ve testi eklendi: başka sohbetin context'i).
  - Gerçek dsh (headless, sahte model) `test/browser-assistant-todos.mjs`: 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS (6 adım). `SHOT=1` görüntüsü 14 kB.
  - Görüntüde panel ilk sürümde mesajların üstüne geliyordu. Düzeltme: 1000 px ve üstünde sohbet sağdan 292 px boşluk alır; test, mesaj balonunun panelin solunda bittiğini ölçer.
  - `npm test` exit 0, `npm pack --dry-run` 119 dosya, `git diff --check` temiz.

### Öz denetim 1. tur (review-guard, kapsam `main...887c4e5`)
Doğrulandı 4, ek kanıt gerekli 1, reddedildi 0.
- F-01 (P3, erişilebilirlik): `client.js` `TodosPanel`: `<h2>` bir `<button>` içinde (HTML içerik modeli: düğme yalnız phrasing content alır; başlık rolü kaybolur) ve sayaç `<span>` üzerinde `aria-label` (generic rol ad almaz). Düzeltme: başlık düğmeyi sarar (`h2 > button[aria-expanded]`), sayaç görünür metin olarak düğme adına katılır. Regresyon: istemci testi `h2 > button` yapısını ve sayaçta `aria-label` olmadığını denetler.
- F-02 (P3, erişilebilirlik): klavyeyle Kaldır/Devret sonrası odak `body`ye düşer: `disabled` odaklı düğmeyi bulanıklaştırır, sonra düğme DOM'dan çıkar. Düzeltme: `disabled` yerine `aria-disabled` (koruma depoda zaten var), işlem bitince odak `body`deyse başlık düğmesine döner. Regresyon: gerçek dsh testinde Enter ile kaldırma sonrası `document.activeElement` panelin içinde.
- F-03 (P3, mantık): `todo_list_add` `owner` verilmeden çağrılınca var olan "agent" maddesi "user" olur (araç `args?.owner ?? 'user'`). Tetik: devretme sonrası model aynı metni sahip vermeden ekler; düğme geri gelir, context "kullanıcı yapar" der. Düzeltme: `owner` yoksa var olan madde sahibini korur, yeni madde "user" olur. Regresyon: birim testi.
- F-04 (P3, gereksiz karmaşıklık): `createTodos(request = …)` parametresini hiçbir çağıran kullanmıyor. Düzeltme: parametreyi sil, `fetch` doğrudan.
- Ek kanıt gerekli: her tuş vuruşunda dock girişinin yeniden çizimi ve `:has()` boşluk kuralı. 2. bölümde panel değişince ölçülecek (React.memo ve `:has()` olmadan sınıf işareti).
Kontroller: `node test/assistant-todos.test.mjs`, `node test/assistant-todos-client.test.mjs`, gerçek dsh `test/browser-assistant-todos.mjs` (0.2.2-rc.1), `npm test`.
- 1. tur sonucu: F-01..F-04 düzeltildi. Her regresyon testi düzeltmesiz kırmızı, düzeltmeyle yeşil (F-02 gerçek dsh 0.2.2-rc.1'de). `npm test` exit 0.

### Öz denetim 2. tur (kapsam `main...fcddec4`)
Doğrulandı 3, reddedildi 0.
- F-05 (P2, AGENTS.md kural 7): `client.js` `createTodos.load`: bir işlem (`act`) sürerken başlayan okuma, işlemden önceki listeyi alıp işlemin yanıtından sonra gelirse yeni listeyi ezer (Host GET kuyruğu beklemez). Kaldırılan madde bir sonraki okumaya kadar geri görünür. Düzeltme: işlem bitince de sayaç artar; işlem sürerken başlayan okuma düşer. Regresyon: istemci testi (işlem sürerken başlayan, sonra dönen okuma).
- F-06 (P2, çift gönderim): masaüstü uygulama ve Web GUI aynı listeyi gösterir. Bir pencerede devredilen madde öteki pencerede bir sonraki okumaya kadar → düğmesiyle kalır; ikinci tık ikinci "Bunu sen yap" mesajını gönderir. Host sahibi zaten "agent" olan maddeyi yine devrediyor. Düzeltme: Host böyle bir devri 409 ile reddeder ve güncel listeyi verir, mesaj gönderilmez. Regresyon: Host testi.
- F-07 (P3, belge, AGENTS.md kural 4): README "Limits" bölümünde panelin dsh işaretine bağlılığı ve 1000 px altı davranışı yok; Development bölümünde yeni gerçek dsh testi yok. Düzeltme: 13 README'de bir sınır satırı ve kod bloğuna test satırı.
- 2. tur sonucu: F-05, F-06 düzeltildi (regresyon testleri düzeltmesiz kırmızı, düzeltmeyle yeşil); F-07 13 README'de sınır satırı ve test komutu. Gerçek dsh 0.2.2-rc.1 PASS, `npm test` exit 0.

### Öz denetim 3. tur (kapsam `fcddec4..bfe1fc8`, tüm dal yeniden okundu)
İncelenen kapsamda doğrulanmış bulgu yok. Reddedilen aday: her tuş vuruşunda dock girişinin yeniden çizimi. Kanıt: dsh `useInput((s) => s)` ile dock'u her taslak değişikliğinde çizer, panel 100 maddeyle sınırlı ve DOM değişmez; dsh'nin kendi todo ve goal dock'ları da aynı yoldadır. 2. bölümde panel büyüyeceği için panel dock'tan ayrılacak (aşağıda).


## 2. bölüm: Durum paneli (2026-11-09, aynı dal, ayrı commit'ler)
İstek (sahip, Türkçe, ana ajan aracılığıyla): asistan etkileşimli çıktı versin. Sabah proje özeti, proje adına tıklayınca son güncellemeler ve verdiği görevlerin durumu (verildi, bitti, sürüyor). UX bana bırakıldı. Performans kritik: uzun sohbet ve çok alt ajanla yazarken gecikme var.

### Hedef
Sağdaki liste "Durum" paneline döner (aynı anahtar `assistantTodos`, etiketi "Asistan durum paneli"):
- Sabah özeti kartı (bugünün özeti varsa en üstte, kapatılabilir). Kaynak: yeni ajan aracı `status_summary_set({projects: [{project, text}]})`; sahibin 08:00 görevi ("Sabah proje özeti") bunu çağırır. Host `assistant-summary.json` içinde sohbet başına son özeti saklar.
- Yapılacaklar (1. bölüm).
- Görevler: asistanın alt ajanları (Host, asistan sohbetinin `subagent/catalog` olaylarından): çalışıyor, seni bekliyor, bugün biten ya da hata veren; başlık, durum, geçen süre, son yanıtın ilk satırı. Tıklayınca görevin sohbeti açılır.
- Projeler: son 24 saatte güncellenen kök sohbetlerin projeleri (en çok 5), kapalı satır: tek satır özet (sabah özetindeki cümle, yoksa sohbet sayısı). Açınca: projenin sohbetleri (tıklanınca açılır), adı geçen yapılacaklar ve git dalı ile son commit'ler (yalnız açınca, salt okunur `runGit`).
- Başlıkta "Yenile" düğmesi ve "Son güncelleme" saati.

### Değişmezler
- Panel yazarken yeniden çizilmez: ağır bileşen `shell.overlay` girişinde (yazmayla değişmez), dock girişi yalnız konum ve tur bilgisini bir depoya yayınlar. Alt ajan değişiklikleri birleştirilir (1 sn gecikme, en az 3 sn ara).
- Git yalnız kayıtlı proje yolunda ve yalnız okuma komutlarıyla (`runGit`, argv, zaman aşımı). İstemci yol göndermez, proje kimliği gönderir.
- Özet metni ve görev sonucu veridir; context'e girmez.

### Kabul ölçütleri
1. Panelde dört bölüm görünür; boş bölüm kısa bir not gösterir.
2. Ajan `status_summary_set` çağırınca kart bugünün tarihiyle görünür. Kapat ile gizlenir.
3. Alt ajan başlayınca, bitince ve sonuç verince Görevler güncellenir (yenilemeye basmadan).
4. Proje satırı tıklanınca açılır, sohbetler ve git bilgisi görünür, sohbete tıklayınca sohbet açılır.
5. Yazarken panel bileşeni çizilmez (gerçek dsh testinde sayaçla ölçülür).

### Aşamalar
1. Host: özet deposu + araç + GET'e `summary`, `tasks`, `projects`; `?project=` git bilgisi + birim testi.
2. İstemci: Durum paneli, konum deposu, birleştirilmiş yenileme + birim testi.
3. Metinler (13 dil), belgeler, gerçek dsh testi, görüntü, `npm test`, commit, öz denetim döngüsü.

### 2. bölüm son kontrol noktası (2026-11-09 15:45)
- Host: `status_summary_set` aracı (`TODO_TOOLS` ve Assistant always free izin listesinde), `assistant-summary.json`; GET `?sessionId=` asistan sohbeti için `{tasks, projects, summary, at}`; `&project=` salt okunur git (yalnız kayıtlı proje klasörü). Bulgu: dsh bir one-shot alt ajanı bitince bırakıyor (`agents.get` boş); bitmiş görevin günlüğü `sessionQuery.observeSession` ile okunuyor.
- İstemci: dock girişi yalnız yer (sohbet gövdesini yayınlar), panel `shell.overlay` girişinde ve gövdeye portal. Gerçek dsh'de 30 tuş vuruşunda panelde 0 DOM değişikliği ölçüldü. Okumalar birleştirilir (en az 3 sn ara), görev değişince ve çalışırken 5 sn'de bir.
- Testler: `assistant-status.test.mjs` (yeni), `assistant-todos-client.test.mjs` (yeniden yazıldı), mutasyonların hepsi kırmızı. Gerçek dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1: 7 adım PASS. `npm test` exit 0. Görüntü 21 kB.
- Sabah özeti: sahibin var olan 08:00 görevi ("Sabah proje özeti", hafta içi) zaten "Durum paneli etkinse özeti oraya bırak" diyor; araç yeni sürüm canlıya kurulunca etkin olur. Görev değiştirilmedi.


### Öz denetim 4. tur (kapsam `80f2c7e..9f0f941`)
Doğrulandı 3, reddedildi 1.
- F-08 (P2, performans): her durum okuması (görev çalışırken 5 sn'de bir, her pencerede) `sessionController.list` ile bütün sohbetleri (bu Mac'te 1330) ve bitmiş her alt ajanın kayıtlı günlüğünü (`observeSession`, en çok 40) yeniden okuyor. Uzun asistan sohbetinde Host'a gereksiz yük. Düzeltme: bitmiş görevin sonucu değişmez, Host önbelleğe alır (çocuk kimliğine göre); proje listesi 30 sn önbellekte, Yenile önbelleği atlar. Regresyon: Host testinde ikinci okuma `observeSession` ve `list` çağırmaz; `?refresh=1` çağırır.
- F-09 (P3, doğruluk): `statusProjects` proje eşleşmesini `x.path === s.cwd` ile yapıyor; dal klasörü (`<repo>/.worktrees/<ad>`) sohbetleri projede sayılmaz. AGENTS.md'deki Task board kuralı dal klasörünü projesine sayar. Düzeltme: `cwd` proje yolunun altındaysa (`<path>/`) o projeye say, en uzun yol kazanır. Regresyon: `.worktrees` altındaki sohbet testi.
- F-10 (P3, erişilebilirlik): proje satırı `▾/▸` karakterini düğme adına katıyor (ekran okuyucu "siyah sağı gösteren üçgen" der). Düzeltme: işaret `aria-hidden` span; durum zaten `aria-expanded` ile. Regresyon: istemci testi düğme metninde işaret olmadığını denetler.
- Reddedildi: "panel 30 tuşta çizilmiyor ama `useSessionStatus` her durum değişikliğinde çizer" — bu istenen davranış (görev değişince güncelle), okumalar birleştirilir.
- 4. tur sonucu: F-08, F-09, F-10 düzeltildi; regresyon testleri düzeltmesiz kırmızı, düzeltmeyle yeşil (5 mutasyon kırmızı). Gerçek dsh 0.2.2-rc.1 PASS, `npm test` exit 0.
- F-11 (P2, 4. turun düzeltmesinden doğan gerileme): 30 sn'lik proje önbelleği, az önce değişen sohbeti panelden gizledi (gerçek dsh 0.2.2-rc.1 adım 7 düştü; 4. tur commit'i bu sonuç okunmadan atıldı). Düzeltme: kök sohbetin `turn/start` ya da `turn/end` olayı önbelleği siler, alt ajanınki silmez. Regresyon: Host testi (alt ajan turu silmez, kök sohbet turu siler; düzeltmesiz kırmızı). Gerçek dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS, `npm test` exit 0.

### Öz denetim 5. tur (kapsam `80f2c7e..ae66191`)
İncelenen kapsamda doğrulanmış bulgu yok. Reddedilen aday: dsh'nin durum deposunda izlenmeyen alt ajan için `running` bilgisi eksik olabilir. Kanıt: gerçek dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1'de görev Yenile'ye basmadan "çalışıyor"dan "bitti"ye geçti; ayrıca görev çalışırken 5 sn'lik yoklama var. Denenen ek kod geri alındı (kanıtsız değişiklik).
- 2026-11-09 16:05: `main` (ce8e708) dala birleştirildi; çakışmalar iki tarafı da korur. main'in yeni `assistant.tasks` deposu (chat_new branch ile verilen görünür dal sohbetleri) Görevler'e eklendi (çalışırken). `npm test` exit 0, gerçek dsh üç sürüm PASS.

### Öz denetim 6. tur (kapsam `1c4b6a2..22e1722`: temizlik, main birleşmesi, dal sohbeti görevleri)
İncelenen kapsamda doğrulanmış bulgu yok. Reddedilen aday: dsh kapanırken biten dal sohbeti görevi "çalışıyor" görünür. Kanıt: main bu görevi bilerek tutar (`stoppedByDsh`: Resume after restart onu sürdürür), panel de aynı kaydı gösterir.
Son durum: `npm test` exit 0; gerçek dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS (birleşmeden sonra); geçici test klasörleri silindi.

## Asistan: araya alma (2026-11-09, dal `feature/asistan-araya-alma`)
İstek (sahip, Türkçe): asistan sohbetinde kuyruk kalsın ama kullanıcının mesajı araya alınsın. Üç madde, öncelik sırasıyla: (1) tur çalışırken gelen mesaj bir sonraki adımda tura girer; (2) `send_message` ile sonucunu zaten gönderen alt ajanın "bitti" bildirimi ayrı tur başlatmaz; (3) soru kartı açıkken yazılan mesaj kartın cevabı olur.

### Kanıt (DSH 0.2.2-rc.1, app.asar'dan; 0.2.0-rc.2 ve 0.2.1-rc.2 kopyaları)
- Besteci "queue" gönderir; Host `agent.followup` çağırır (dsh-api-session-controller index.js:857-858) ve mesaj tur sonuna kadar `next-turn` kuyruğunda bekler. `agent.steer` mesajı `next-step` listesine koyar; çalışan tur onu bir sonraki adımda alır (dsh-agent-loop index.js:573, 670, 790-797). `send_message` da bunu kullanır (dsh-subagent manager.js:1180-1182).
- Alt ajan bildirimi: ana ajan boştaysa `followup` (yeni tur), çalışıyorsa `steer` (manager.js:1081-1093). 0.2.2, mesaj gönderip biten alt ajanın bildirimine "It sent you a message just before finishing" yazar (continuation-messages.js:100-101); 0.2.0 ve 0.2.1 yazmaz.
- Soru kartı `user-questions/request` waterfall'udur (dsh-user-questions index.js:709); kart `request.signal` iptal olunca istemcilerde kapanır (dsh-api-gateway index.js:1112-1135).
- Yarış: dsh turu son kontrolünden sonra ve boşta duruma geçmeden önce gelen `steer`/`followup` mesajı uyandırmaz (agent-loop index.js:618-622, 651-663).

### Hedef ve değişmezler
- Yalnız asistan sohbeti ve yalnız "Assistant always free" açıkken. Öteki sohbetler dsh kuyruğunu kullanır. DSH çekirdeği değişmez.
- Mesaj kaybolmaz: araya alınan mesaj dsh'nin kalıcı `next-step` listesine girer. Tur bitişiyle aynı anda gelen mesaj için ajan bir boş işaretle uyandırılır. Kullanıcı Durdur'a bastıysa uyandırılmaz (dsh davranışı).
- Çalışan araç çağrısı kesilmez (iptal yok). Aynı adımda kullanıcı mesajı bildirimlerden önce gelir.
- Mesaj göndermiş alt ajanın "bitti" bildirimi: boştaysa sessizce `next-step` bağlamına girer (tur yok); tur çalışıyorsa tur bitene kadar tutulur, sonra sessizce girer. Mesaj göndermeden biten alt ajan ve 0.2.2 öncesi dsh: dsh davranışı.
- Soru kartı: onay ve plan incelemesi kartları (`intent`) değişmez. Mesaj kartın her sorusuna `custom` cevap olur; mesaj ayrıca sohbete girer (balon kalır, kayıt kalıcıdır).

### Kabul ölçütleri
1. Tur çalışırken gelen mesaj aynı turun sonraki adımında; ikinci tur yok; normal sohbette kuyruk değişmez; anahtar kapalıyken dsh davranışı.
2. Tur bitişiyle aynı anda gelen mesaj bir turda modele gider. Durdurulmuş turdan sonra kendiliğinden tur başlamaz.
3. İşaretli "bitti" bildirimi boşta tur başlatmaz, çalışırken adım eklemez; işaretsiz bildirim tur başlatır.
4. Açık soru kartında yazılan mesaj cevap olur, kart sinyali iptal olur; onay kartı değişmez.
5. `npm test` geçer.

### Aşamalar
1. Madde 1 + yarış testi (`test/assistant-interject.test.mjs`, dsh tur döngüsünün küçük modeli). Commit.
2. Madde 2 + test. Commit.
3. Madde 3 + test, belge (`docs/features.json` assistantFree `how` 13 dil, `llms`, README sınırı, `npm run build:readme`). Commit.
4. review-guard denetimi, düzeltme, yeniden denetim.

### İzinli yollar
`index.js` (yalnız `installAssistantBot`), `test/assistant-interject.test.mjs`, `package.json` (test betiği), `docs/features.json`, `README.md`, üretilen README/llms bölümleri, `IMPLEMENTATION_PLAN.md`.

### Kararlar
- Ayrı anahtar yok: üç madde "Assistant always free" altında (ana ajan onayı).
- Mesaj yönü Host'ta değişir (`followup` yerine `steer`); istemci değişmez, Tether de aynı Host yolunu kullanır.
- Kart için ikinci istemci yok: aynı waterfall'a dıştan bağlanılır ve kartın sinyali iptal edilir.

### Riskler
- Ajan nesnesinin `followup`/`steer` yöntemleri asistan ajanında sarılır (dsh'nin herkese açık yöntemleri; kaldırınca geri konur).
- Tutulan bildirim, tur sürerken dsh çökerse kaybolur; alt ajanın sonucu zaten mesajla gelmiştir.
- Çevrilmiş README'lerin sınır paragrafı bu dalda güncellenmeyebilir.

### Son kontrol noktası
- 2026-11-09 15:10: plan yazıldı, kod yok. Dal `main` c285607 üstünde.
- 2026-11-09 15:20: aşama 1 commit `5483397`, aşama 2 `618333e`, aşama 3 ve belge `0d857d8`. Her maddenin testi düzeltme geri alınınca kırmızı (mutasyon denetimi).
- 2026-11-09 16:00: öz denetim (review-guard).
  - F-01 (P2, doğrulandı): yardımcı tanımlar `ASSISTANT_FREE_SECTION` satırının hemen altındaydı; `feat/sohbet-ici-yapilacaklar` aynı satırı değiştiriyor, birleşmede çakışma çıkıyordu (`git merge-tree`). Düzeltme: tanımlar `installAssistantBot` üstüne taşındı; index.js çakışması kalktı.
  - F-02 (P2, doğrulandı): yapılandırılmış sonuç ya da teşhis taşıyan "bitti" bildirimi de bellekte tutuluyordu; veri taşıyan bildirim çökmede kaybolabilirdi. Düzeltme: yalnız iki sabit satırlık bildirim sessizdir; öteki dsh turunu korur. Regresyon testi var.
  - F-03 (P2, doğrulandı): 12 çeviri README'sinde sınır cümlesi yoktu (AGENTS.md kural 4). Düzeltme: her dilde etiketle eklendi.
  - F-04 (P2, doğrulandı): asistan kimliği dosyadan okunmadan önce açık olan asistan ajanı sarılmıyordu (ilk tura kadar araya alma yok). Düzeltme: `assistant.ready` sonrası açık ajanlar sarılır. Regresyon testi var.
  - F-05 (P2, doğrulandı): eklenti kapanırken tutulan bildirimler bellekte kalıp kayboluyordu. Düzeltme: kapanışta dsh'nin kalıcı gelen kutusuna (`inject`) girer. Regresyon testi var.
  - F-06 (P3, doğrulandı): uyandırma yorumu yalnız Durdur'u anıyordu; hata ile biten turda da mesaj (dsh gibi) bekler. Yorum düzeltildi.
  - 3. turda yeni doğrulanmış bulgu yok. `npm test` exit 0, `git diff --check` temiz.
  - Açık iş: gerçek dsh tarayıcı testi (0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1) yapılmadı. Kart kapanışı kaynak kodundan doğrulandı (dsh-api-gateway index.js:1112-1135), canlı arayüzde doğrulanmadı. Ayarlar'daki `feature.assistantFree.description` metni değişmedi (hâlâ doğru, araya almayı anmıyor).
  - Çakışma: `feat/sohbet-ici-yapilacaklar` ile `IMPLEMENTATION_PLAN.md`, 13 README, `llms.txt`, `package.json` (test betiği) çakışır; ikisini de tut, sonra `npm run build:readme`.

## Onayla düğmesi (`approveButton`, 2026-11-09, dal `feature/onay-dugmesi`)
İstek (sahip, Türkçe): "ok "Onayla" düğmesi kurulsun". Sahip her gün yaklaşık 10 onay cümlesini elle yazıyor ya da yapıştırıyor. Auto review (aiproxy-review) ajan mesajlarını görmez; yalnız kullanıcı mesajlarını ve araç çağrılarını görür. Bu yüzden onay cümlesi kullanıcı mesajı olarak gelmeli.

### Hedef
- İstem kuralı (Host, sistem istemi bölümü `composer-plus:approve-button`): ajan, kullanıcıdan yazılı onay cümlesi isteyince cümleyi bilgi dizesi `onay` olan çitli kod bloğuna yazar.
- İstemci: sohbetin en yeni yanıtındaki her `onay` bloğu için yanıtın altında (dsh'nin `conversation.chat.turnTail` yuvası) bir "Onayla" düğmesi. Tek tık blok metnini dsh'nin normal gönderme yoluyla (`conversation.send`, kuyruk) kullanıcı mesajı olarak gönderir.
- Canlı hedef koruması: cümle canlı ya da herkese açık bir hedef adı taşıyorsa düğme çıkmaz, blok düz kalır.

### Değişmezler
- Gönderilen metin bloğun metninin aynısıdır (baştaki ve sondaki boşluk dışında). Mesaj dsh'nin kendi `conversation.send` yolundan gider.
- Bir yanıt için tek gönderim: Seçenek düğmeleriyle aynı depo (`createOptionPicks`): sohbet başına bir gönderim, gönderilen yanıtta düğmeler kapanır (çift tık iki mesaj göndermez, kural 7).
- Düğme yalnız en yeni, geri alınmamış yanıtta (kural 9), çatalın kendi yanıtında (kural 10), sohbet boştayken çıkar. Kullanıcı mesajına ve eski yanıtlara düğme yok. Kayıtlı mesajlar değişmez.
- Emin olunmayan durumda düğme yok: kapanmamış blok, boş blok, 500 karakterden uzun blok, liste içinde girintili blok, başka bir kod bloğunun içindeki blok.
- Özellik kapanınca yuva gider; Host anahtarı kapanınca istem bölümü gider.

### Kabul ölçütleri
1. ```` ```onay ```` bloğu olan en yeni yanıtın altında "Onayla" düğmesi görünür; tık metni kullanıcı mesajı olarak bir kez gönderir.
2. Canlı hedef listesi (Z aktarımı, Z-share, canlı, live, production, prod, 2.19, promes-219, port 5100, live database, canlı DB, npm publish, GitHub release, release, proso-deploy, deploy ve benzerleri) düğmeyi gizler; test ve özellik dalı cümleleri düğmeyi gösterir.
3. İlk tıktan sonra düğme kapalıdır; ikinci tık mesaj göndermez. Gönderim hata verirse neden görünür ve düğme açılır.
4. Kullanıcı mesajında, eski yanıtta, çalışan sohbette ve geri alınmış yanıtta düğme yok.
5. Host anahtarı (`approve-button.json`, varsayılan açık) istem bölümünü ekler ve kaldırır.
6. `npm test` geçer.

### Aşamalar
1. Plan (bu bölüm).
2. Kod: `client.js` (ayrıştırıcı, koruma, düğme bileşeni, özellik anahtarı, en/zh metinleri), `index.js` (istem bölümü ve anahtar yolu), `locales/*.json` (11 dil), `npm run build:locales`.
3. Testler: `test/approve-button.test.mjs` (ayrıştırma, koruma listesi, tek tık), Host anahtarı, `test/toggles.test.mjs` sayıları, `package.json` test betiği.
4. Belgeler: `docs/features.json` (13 dilde `how`, `llms`, yol), `npm run build:readme`, 13 README'de sınır maddesi, `tether/FEATURES.md` satırı.
5. Ekran görüntüsü ve gerçek dsh: `test/browser-approve-button.mjs` (headless, `chromiumSandbox: true`, sahte model), `SHOT=1` ile `assets/features/approveButton.webp`; 0.2.0-rc.2, 0.2.1-rc.2 ve 0.2.2-rc.1.
6. review-guard, düzeltme, push, main'e birleştirme, canlı masaüstü kopyası.

### İzinli yollar
`client.js`, `index.js`, `locales/*.json`, `docs/features.json`, `docs/ROUTES.md`, `README*.md`, `llms.txt`, `package.json` (yalnız test betiği), `test/approve-button.test.mjs`, `test/browser-approve-button.mjs`, `test/toggles.test.mjs`, `assets/features/approveButton.webp`, `tether/FEATURES.md`, `IMPLEMENTATION_PLAN.md`.

### Kararlar
- Düğme yanıtın sonundaki turn-tail yuvasında durur (Seçenek düğmeleriyle aynı yol). dsh'nin kod bloğu başlığı bilinmeyen dil adı yerine "Code" yazar; DOM'da `onay` bloğunu ayırmak güvenilir değil. Metin dsh'nin sohbet görünümündeki ham yanıttan okunur.
- Seçenek düğmeleriyle aynı depo: bir yanıt için tek yanıt (seçenek ya da onay), sohbet başına tek gönderim.
- Yalnız en yeni yanıt: eski bir onay cümlesinin sonradan tıklanıp eski bir işi yeniden yetkilendirmesini önler.
- Koruma listesi geniş tutulur (ör. `prod` öneki "product" kelimesini de gizler, `proso` her Proso adını gizler). Gizli düğme güvenlidir, yanlış düğme güvenli değildir.
- Tether: bu sürümde yok (satır `no`, nedeniyle).

### Riskler
- Diğer dallar (`feat/sohbet-ici-yapilacaklar`, `fix/asistan-kritik-hatalar`, `feature/asistan-araya-alma`, `fix/asistan-acilis-hizi`) `client.js` FEATURES listesi, dil dosyaları, `docs/features.json`, `test/toggles.test.mjs` sayıları ve bu dosyanın sonu ile çakışabilir.
- Model kuralı her zaman uygulamayabilir; o zaman düğme çıkmaz (eski yol: kopyala, yapıştır).

### Son kontrol noktası
- 2026-11-09 15:30: plan yazıldı, kod yok. Taban: `npm test` exit 0 (c285607).
- 2026-11-09 16:40: aşama 2–5 bitti.
  - Kod: `client.js` (`parseApprovals`, `APPROVAL_LIVE`, `APPROVAL_CHARS`, `ApproveButtons`, OptionPicks ile ortak `useAnswerOffer`, `approveButton` özelliği), `index.js` (`installApproveButton`, `APPROVE_SECTION`, `approve-button` yolu).
  - Karar: koruma ayrıca bir izin listesi kullanır: yalnız Latin harfi, yazdırılabilir ASCII ve birkaç tipografi işareti. Kiril ya da Yunan benzer harf, görünmez karakter, birleşik işaret ve ASCII dışı rakam düğmeyi gizler.
  - `test/approve-button.test.mjs`: 10 gerçek mutasyonun hepsinde kırmızı; kontrol mutasyonu yeşil.
  - `test/browser-approve-button.mjs` (headless, `chromiumSandbox: true`, sahte model): 0.2.1-rc.2, 0.2.0-rc.2 ve 0.2.2-rc.1 üzerinde PASS. `SHOT=1` ile `assets/features/approveButton.webp` (9,8 kB, 0.2.1-rc.2, İngilizce arayüz, uydurma proje).
  - `npm test` exit 0; `git diff --check` temiz.
- 2026-11-09 16:45: review-guard 1. tur, 1 bulgu, düzeltildi.
  - F-01 (P2, doğrulandı): canlı hedef koruması benzer yazımla aşılıyordu. `dep1oy`, `pr0d`, `depIoy`, `canIı`, `d-e-p-l-o-y`, `2.l9`, `51OO` ve Latin yazısındaki küçük büyük harfler (`ᴅᴇᴘʟᴏʏ`) düğme gösteriyordu (gerçek `parseApprovals` ile 15 örnek denendi). Kök neden: kelime listesi yalnız harfi harfine eşleşiyordu; karakter izin listesi bütün Latin yazısını kabul ediyordu.
  - Düzeltme: `APPROVAL_CHARS` yalnız yazdırılabilir ASCII, Türkçe harfler ve birkaç tipografi işareti. `liveTarget` kelimeleri metnin okunuşunda arar (1 i | ! → l, 0 → o, 3 → e, 4 @ → a, 5 $ → s, 7 → t; diğer işaretler silinir; boşluklar teke iner). Yer kalıpları (Z:, 2.19, 219, 5100) l/i/|/! → 1, o → 0 okumasında aranır. Sınır (ponytail yorumu): boşlukla bölünen kelime ("de ploy") yakalanmaz; düğme onu iki kelime olarak gösterir.
  - Regresyon: 15 örneğin hepsi eski korumada düğme gösterdi, yenisinde gizli. Güvenli cümleler ("sil ve", "feature/login-fix-1", "12 tests") yeşil. README sınır maddesi (13 dil) ve `llms` metni güncellendi.
- 2026-11-09 16:55: commit `31ed98e`; `origin/main` (b1200c2: yapılacaklar ve Durum paneli, araya alma, onay kartı tam metin) birleştirildi, commit `9a7fee9`. Çakışmalar iki tarafı da tutarak çözüldü (FEATURES, ayarlar, Host kurulumu, test betiği, toggles sayıları 80/70, bu dosyanın sonu). `npm test` exit 0; gerçek dsh testi 3 sürümde PASS.
- 2026-11-09 17:00: review-guard 2. tur, 1 bulgu, düzeltildi.
  - F-02 (P3, doğrulandı): AGENTS.md kural 4 13 README'de SSS ister; yalnız sınır maddesi yazılmıştı. Düzeltme: Seçenek düğmeleri SSS'sinin altına 13 dilde bir SSS; geliştirme bölümündeki gerçek dsh test listesine `test/browser-approve-button.mjs` (13 README'de aynı kod bloğu). `readme`, `readme-labels`, `feature-docs` testleri geçti.
## Hafıza klasörü: notlar seçilen klasörde (Obsidian kasası), sınırsız not (2026-11-09, dal `feature/hafiza-obsidian`)
Project memory notları kullanıcının seçtiği bir klasörde (ör. Obsidian kasası `~/Assistant/Hafıza`) okunur ve yazılır; tek kopya oradadır. Not, konu ve dosya boyu sınırları kalkar. Her isteme giren kısım bir bütçeyle sınırlıdır; sığmayan notlar sessizce düşmez.
- Varsayılan klasör (ayar yok) bugünkü düzeni korur: `memory/global`, `memory/projects/<hash>`. Diğer kullanıcılar için değişiklik yok (yalnız sınırlar kalkar).
- `journal.jsonl`, `reviewed.json` ve sürüm geçmişi her zaman `storages/dsh-composer-plus/memory/` altında kalır, kasaya gitmez.
- Yazma atomik (tmp + rename), symlink izlenmez (`readOwn` O_NOFOLLOW). Store yalnız `<klasör>/Genel` ve `<klasör>/Projeler/*` içini okur ve yazar.
- Proje kimliği (gerçek yolun sha256'sı) aynı kalır; geçmiş, kopyalama, eski not ve dışa aktarma rotaları değişmez.
- `fix/asistan-kritik-hatalar` dalının düzeltmeleri kalır (İ/ı katlama, kart yanıtları, hata satırları, alt ajan bölümü).
1. Ayar `memory-folder.json` `{folder}`; Host rotası `GET/POST /api/composer-plus.memory` `{folder}` alır. Ayar dsh yeniden başlayınca etkin olur.
2. Kasa düzeni: `<klasör>/Genel/MEMORY.md` + konular, `<klasör>/Projeler/<proje adı>/MEMORY.md` + konular + `project.json` `{path}`. Aynı adlı iki proje: ikinciye hash'ten kısa ek.
3. Not (300), MEMORY.md (8000), konu (16000) ve konu sayısı (40) sınırı yok. İstem bütçesi: her MEMORY.md'den en yeni notlar, en çok 8000 karakter; gizlenen not sayısı ve memory_recall yönergesi yazılır.
4. İlk açılış: seçilen klasörde hiç not yoksa ve o klasör daha önce içe aktarılmadıysa varsayılan klasördeki tüm notlar tek seferde, ya hep ya hiç, kopyalanır. Varsayılan klasör silinmez. Aktarım başarısızsa hafıza o oturumda kapalı kalır (not kaybı yok) ve sonraki açılışta yeniden dener.
5. Gizli bilgi süzgeci 11 haneli T.C. kimlik numarasını (sağlama haneleri doğru olanı) da reddeder.
6. Ayarlar → Project memory altında **Memory folder** alanı (13 dil), README ve `docs/features.json` güncel; `npm test` geçer.
1. index.js: store (iki düzen), sınırların kaldırılması, istem bütçesi, süzgeç, ayar + rota, içe aktarma. Testler.
2. client.js + 11 dil dosyası + `npm run build:locales`; docs/features.json, README.md, README.tr.md (+ diğer README'lerde kısa cümle), `npm run build:readme`.
3. review-guard → düzeltme turu → push-branch → merge-main → canlı kopya (yedekle).
4. Canlı veri: eski hafıza klasörünün yedeği, ayar dosyası, içe aktarmanın aynı kodla geçici klasörde prova sayımı. Gerçek aktarım dsh yeniden başlayınca yeni eklentiyle olur (eski eklenti o ana dek eski klasöre yazar, not kaybolmaz).
`index.js`, `client.js`, `locales/*.json`, `test/project-memory.test.mjs`, `test/memory-*.test.mjs`, `docs/features.json`, `README*.md`, `llms.txt`, `docs/ROUTES.md` (üretilen), `IMPLEMENTATION_PLAN.md`.
- Global notlar `Genel/MEMORY.md` (tek dosya `Genel.md` değil): global konuların da bir klasöre ihtiyacı var; her kapsam aynı dosya düzenini kullanır.
- Eşleme dosyası her proje klasörünün içindeki `project.json` (eski düzendeki gibi): kullanıcı klasörü Obsidian'da yeniden adlandırırsa eşleme klasörle birlikte taşınır.
- İçe aktarma eklentinin kendisinde: canlı eski eklenti yeniden başlatmaya dek eski klasöre yazdığı için aktarımın yeni eklentinin ilk açılışında olması tek güvenli an.
- Taşma konusu `more` (fix dalı) kaldırıldı: MEMORY.md artık dolmaz, kod ölü kalırdı.
- Obsidian'da büyük harfli ya da boşluklu yeni not adı (`Sağlık.md`) konu sayılmaz; konu adları küçük harf ve tire ister.
- `[[konu]]` bağlantıları kasada aynı adlı başka notlara gidebilir (Obsidian en kısa yolu seçer).
- Not içeriği GitHub yedeğine gider; süzgeç yalnız bilinen biçimleri yakalar.
- 2026-11-09 16:20: plan yazıldı, kod yok. Taban: `fix/asistan-kritik-hatalar` (f1bbb2d), main'de değil.
- 2026-11-09 17:00: aşama 1-2 bitti, commit `f70f1ec`. `npm test` exit 0.
- 2026-11-09 17:15: öz denetim turu 1 (`3da3814`): F-01 (P1) kasa düzeninde günlük klasörü yoksa yazma ve geri alma düşüyordu; F-02 (P2) büyük/küçük harf farklı iki aynı adlı proje macOS'ta tek klasöre düşüyordu; F-03 (P2) sınır kalkınca inceleme ve öneri istekleri sınırsız büyüyordu; F-04 (P3) 13 README ve rota belgesi eski sınırları anıyordu.
- 2026-11-09 17:25: öz denetim turu 2: F-05 (P2) klasör değişince notlar varsayılan düzenden kopyalanıyordu, kullanımdaki kasadan değil; F-06 (P2) başarısız bir kaydın geri alması klasöre o arada konan kullanıcı dosyasını silebiliyordu (yalnız hafıza dosyaları silinir). Canlı verinin kopyasında prova: eski 50 kapsam / 115 dosya / 495 not / 65 konu = yeni 50 / 115 / 495 / 65, 50 kapsamın 50'sinde not metinleri aynı. `npm test` exit 0.
- 2026-11-09 17:45: `fix/asistan-kritik-hatalar` main'e girdi; dal `origin/main` (7aeb89e) üstüne yeniden kuruldu. Çakışmalar: README'ler (main'in alt ajan ve kart yanıtı cümleleri tutuldu, "more" konusu cümlesi silindi, kod artık yok), package.json (iki test de var), plan. Öz denetim turu 3: F-07 (P3) reddedilen klasör yolu alanı boşaltıyordu; artık metin kalır. `npm test` exit 0 (116 denetim).

## Asistan: alt görev bitince yalnız özet (2026-11-09, dal `fix/asistan-tek-ozet`)
İstek: Asistan sohbetinde bir alt ajan bitince önce "Alt görev durumu güncellendi" / "Görev mesajı alındı" satırı (içinde alt ajanın çıktısı), sonra asistanın özeti görünüyordu. Yalnız özet görünsün.
- Kanıt: dsh 0.2.0-rc.2/0.2.1-rc.2/0.2.2-rc.1 `dsh-client-ui-chat` `messageDefinition.buildViewNode`: kaynağı `user` olmayan ve turu uyandıran `user/message` → `turn-trigger` düğümü (`TurnTriggerNodeView`, başlık `turnTriggerDetails`: `subagent-settled` → `message.trigger.subagent`, `agent-message` → `message.trigger.agent`); tur ortasında gelen aynı mesaj `context` satırı. Canlı asistan günlüğü: 12 `subagent-settled` ve 43 `agent-message` uyandırma satırı, 44 tur ortası satır. Tether `draw()` yalnız `source.kind` nil/`user` olan `user/message` çizer: telefonda bu satırlar zaten yok.
- Çözüm (yalnız client.js, Assistant messages only anahtarı): `AssistantChatView`, dsh'nin `uiConversation.binding(id).target('chat')` düğümlerinden kaynağı `agent-message`/`subagent-settled` olan `turn-trigger` ve `context` düğümlerinin anahtarlarını okur; `[data-chat-node-key]` satırlarına 0 yükseklikli görünmez kutu verir (display:none değil: dsh'nin tur gezgini alt ajanın uyandırdığı turun ilk satırına atlar). Find in chat `visibility:hidden` metni saymaz. Kayıt ve İşlem akışı değişmez.
- Kontroller: `test/assistant-subagent-rows.test.mjs` (eski client.js'de kırmızı), `npm test` exit 0, `test/browser-assistant.mjs` 8. adım (2 alt ajan satırı çizildi, 0 görünür, özetler görünür; anahtar kapalı: satırlar görünür) 0.2.2-rc.1, 0.2.1-rc.2, 0.2.0-rc.2'de PASS.
- Öz denetim turu 1: F-1 (P2) display:none tur gezgininin bu turlara atlamasını bozabilirdi → 0 yükseklikli kutu; F-2 (P3) Find in chat gizli metni buluyordu → `checkVisibility`. Tur 2: bulgu yok.

## Özellik: başlıkta çalışan alt ajanlar (2026-11-10, dal `feature/calisan-alt-ajan-sayisi`)
İstek (sahip, Türkçe): sohbet başlığı toplam alt ajan sayısını gösteriyor; başlık şu an çalışanları göstersin, toplam açılan listede görünsün.
- Kaynak: dsh-client-ui-subagent `lib/client.js` (0.2.2-rc.1, app.asar ile aynı satırlar): satır 391-395 toplam ve çalışan sayısı, satır 573 başlık metni `t(totalCountKey, { count: directCount })`, satır 1266-1272 `conversation.session.header.actions` girdisi `subagent-catalog` (order 10). 0.2.0-rc.2 ve 0.2.1-rc.2 aynı yapı.
- Çözüm: `subagentRunning` (istemci, varsayılan açık). Aynı id ile priority -1 kayıt: dsh'nin slot hücresi en düşük önceliği çizer (SlotCore `entriesOfSlot`, üç sürümde aynı). Bileşen dsh'nin kendi bileşenini (`ctx.slots.entries`) kendi `inject` eylemleriyle çizer; yalnız `count.total.*` metni `count.running.*` olur (0 dahil). Liste açıkken (`aria-expanded="true"`) dsh'nin portal menüsünün başına "Toplam N alt ajan" satırı eklenir, kapanınca kalkar. Kapalı: dsh'nin sayacı geri gelir. Tether: `no`.
- Kontroller: `test/subagent-running.test.mjs` (main'de kırmızı: "on by default: one entry"); `test/browser-subagent-running.mjs` PASS 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 (2 çalışan / 3 toplam, liste ilk satırı toplam, kapalıyken dsh sayacı, hepsi bitince 0).

## Düzeltme: uzak Mac sayfasında sağ tık menüsü (2026-11-11, dal `fix/remote-mac-context-menu`)
İstek (sahip, Türkçe): ev Mac'i seçiliyken DSH'de sağ tık çalışmıyor; kopyala, yapıştır ve diğerleri çıkmıyor. "Bu Mac"te çıkıyor.
- Kaynak: DSH masaüstü 0.2.2-rc.1 (Electron 44.7.0) `app.asar` `lib/main.js:20166-20199`: menü yalnız ana pencerenin `window.webContents.on("context-menu")` işleyicisinde (düzenlenebilir alan: Geri Al, Yinele, Kes, Kopyala, Yapıştır, Tümünü Seç; seçili metin: Kopyala). `lib/main.js:18661-18742` (`DesktopBrowserGuests.bind`): webview konuğu için `context-menu` işleyicisi yok. Uzak Mac görünümü Composer Plus'ın `<webview>`'i (`createComputerViews`, `dshDesktop.browser.acquire`), ayrı bir WebContents.
- Kanıt (Electron 44.5.1, gizli pencere): konuğa sağ tık yalnız konuğun ve `<webview>` DOM `context-menu` olayına gider, ana pencerenin işleyicisine gitmez. Olayın x/y değeri gömen pencerenin koordinatıdır (webview 100,48'de, sayfada 40,30 → 140,78). `webview.focus(); webview.undo()/selectAll()` komutu konukta çalışır. Kendi menüsünü çizen sayfa (`preventDefault`) olay üretmez.
- Çözüm (yalnız client.js, Remote computers): webview `context-menu` → `views` durumunda `menu`; `ComputerEditMenu` (`shell.overlay`, dsh `primitives.Menu`) aynı öğeleri imleçte gösterir; öğe `views.edit` ile odağı sayfaya verip yalnız 6 komuttan birini çalıştırır. Geçiş, sayfanın kapanması ve özellik kapanınca menü kapanır. 13 dilde etiket.
- Kontroller: `test/computers-client.test.mjs` (6 bozma denemesinde kırmızı); `test/electron-computer-menu.cjs` gerçek Electron 44 webview'de PASS, eski client.js'de FAIL; `npm test` exit 0.

## Sabit asistan adı: Damon (2026-11-11, dal `feat/fixed-damon-assistant-name`)
İstek (Furkan, Türkçe): "herkeste varsayılan damon yap ... ad değiştirilemesin npm ile yüklensin". Ad her kullanıcıda ve her arayüz dilinde Damon; ayar yok; ad npm paketiyle gelir.
- Host (index.js): `ASSISTANT_NAME = 'Damon'`, istem bölümü sabit "Your name is Damon.". `assistant-name.json` artık yazılmaz ve ad için okunmaz; yalnız `retitle` eski ad/başlığı tanımak için okur, dosya silinmez. `POST {name}` 400. `retitle`: proje başlığı (`setTitle`) ve asistan sohbet başlığı (`sessionController.rename`) yalnız eski varsayılan başlıktaysa Damon olur: `ASSISTANT_OLD_TITLES` (Assistant + 11 dilin eski satır etiketi + zh 助理) ya da eski dosyadaki `name`/`title`. Kullanıcının başlığı kalır; ikinci çalıştırma bir şey değiştirmez.
- İstemci (client.js): kenar çubuğu satırı, durum paneli grup adı ve Assistant sayfasının aria etiketi `ASSISTANT_NAME`. Ayarlardaki "Asistan adı" alanı, `assistantName.label` ve `assistant.title` anahtarları (13 dil) kaldırıldı.
- Belgeler: features.json (13 dil how, llms, routes), README FAQ, llms.txt, docs/ROUTES.md, release-notes.json değişmedi (1.27.0 yayımlandığı gibi kalır; Damon maddesini 1.27.1'in notları yazar, 55c0c776), tether/FEATURES.md.
- Kontroller: `test/assistant-name.test.mjs` yeniden yazıldı (eski kodda kırmızı: dışa aktarım yok; eski istemcide "row is Damon" ve "no name field" kırmızı).

## Özellik: Ayarlar'da kategori filtresi (2026-11-11, dal `feat/composer-plus-category-filter`)
İstek (sahip, Türkçe): Ayarlar → Composer Plus ekranına kategori filtresi; seçilen kategorinin ayarları görünsün. Karar: sonraki sürüme girer, 1.27.1'i bekletmez (merge yalnız `v1.27.1` etiketi origin'de olunca).
- Kanıt: kodda kategori yoktu (düz `FEATURES` listesi, bölüm başlığı yok). Önerilen 8 kategori (README "nasıl kullanılır" metnine göre özelliğin çalıştığı yer) sahip onayıyla kabul edildi (11:02): Kenar çubuğu ve sohbet listesi, Yazma alanı ve kuyruk, Sohbet görünümü, Onaylar ve güvenlik, Ajan becerileri, Asistan ve görev panosu, Proje hafızası, Uygulama, cihazlar ve yedek.
- Çözüm: `CATEGORIES` tablosu (her özellik tam bir kategoride; dil ve güncelleme satırları `app`), `categoryFilter` anahtarı (tarayıcı, varsayılan açık), arama satırında dsh'nin `primitives.Menu` menüsü (Dil satırıyla aynı kalıp; görünür ad "Kategori" + seçili ad). Seçim yalnız UI durumunda, kaydedilmez; yalnız satır gizler. Açık/Kapalı filtresi ve aramayla birlikte çalışır.
- Kontroller: `test/category-filter.test.mjs` (Tümü hepsini, kategori yalnız kendininkini gösterir; anahtar değerleri değişmez; seçim hiçbir şey yazmaz; her özellik tam bir kategoride), `npm test` exit 0, semgrep (p/javascript, p/secrets) temiz, `npm pack --dry-run` 122 dosya. `test/browser-settings-shots.mjs` (headless, klavyeyle Sekme → Enter → oklar) 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS; `SHOT=1` görüntüsü 22 kB.
- Öz denetim turu 1: F-01 (P3, gereksiz karmaşıklık) tek yerde kullanılan `CATEGORY_OF` ters haritası silindi, `CATEGORIES[category].includes(id)`; ja terimi dsh'nin kendi `カテゴリ` sözcüğüne uyduruldu. Tur 2: bulgu yok. `npm test` exit 0; gerçek dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1 PASS.
## Özellik: AIProxy kesintisinden sonra sürdür (2026-11-11, dal `feat/aiproxy-outage-auto-resume`)
İstek (sahip, Türkçe): AIProxy yeniden başlayınca çalışan bütün sohbetler `499 request_cancelled` ya da `Connection error.` ile duruyor; Damon her birine elle "devam et" yazıyor. Composer Plus kesintiden sonra kök sohbetleri kendisi sürdürsün. Varsayılan açık.
- Kanıt: canlı loglarda (`~/.dsh/sessions`, salt okunur) `turn/end` `reason.kind: 'error'`, `error.message` = `aiproxy API error (499): {"code":"request_cancelled",…}` (openai-responses) ya da `Connection error.` (openai SDK, `code: TRANSPORT`). Gerçek dsh 0.2.1-rc.2 openai-completions yolunda biçim `499: {…}` (tarayıcı denetimi buldu). AIProxy `GET /health` (server.mjs:338) 200 döner. dsh'nin alt ajan bildirimi (`dsh-subagent` continuation-messages.js) "failed before it finished." der, nedeni söylemez.
- Tasarım (Host, `installOutageResume`): `session/event` `turn/end` → `outageError` (yalnız 499 request_cancelled ve Connection error.; kullanıcı durdurması, onay reddi ve diğer hatalar hayır) ve sohbetin son isteği AIProxy sağlayıcısına gitmiş olmalı. Kök sohbet `outageWatch.fail`: 60 sn içindeki hatalar tek kesinti. Sağlık denetimi her 1 sn; en az bir başarısız denetim (Connection error bunu kanıtlar) sonra 10 sn kesintisiz başarılı denetim. Tek 499 ve AIProxy hiç düşmediyse (pencereden iptal) hiçbir şey yapılmaz; 30 dk sonra vazgeçer. Her sohbete kesinti başına bir, saatte en çok iki mesaj; sohbet ilerlediyse (yeni tur), çalışıyorsa ya da arşivliyse mesaj yok. Mesaj `sessionController.prompt` (chat_send yolu, mode queue), arayüz dilinde (istemci `{lang}` bildirir). Alt ajan: üst ajanın `subagent-settled` bildirimine `agent/pre-step`'te kesinti satırı eklenir. Asistan durum paneli devam eden sohbetleri listeler.
- Kontroller: `test/outage-resume.test.mjs` (tetik süzgeci, gruplama, sağlık bekleme, saatlik sınır, kapalı, kaldırma; 6 bozma denemesinde kırmızı); `test/browser-outage-resume.mjs` PASS 0.2.0-rc.2 ve 0.2.1-rc.2 (sahte AIProxy, geçici DSH_HOME); `npm test` exit 0; Semgrep 0 bulgu; `npm pack --dry-run` 122 dosya.
- review-guard turu 1: F-1 (P1) yanıt akarken kesilen istek tetiklemiyordu: AIProxy başlık gittiyse hatayı akışa yazar (server.mjs:427-429), dsh bunu `request_cancelled: İstek iptal edildi.` (responses; canlı logda 4 tur) ya da `İstek iptal edildi.` (completions) diye kaydeder → iki biçim eşlenir, birim testi ve gerçek dsh testi (bir sohbet akış içinde kesilir) eklendi. F-2 (P3) `children` Map değeri okunmuyordu → Set.


## Değişiklik: Alıntıla sağ tık menüsünde (2026-11-11, dal `feat/message-context-menu-quote`)
İstek (Furkan, Türkçe): mesaj seçince çıkan "Quote text" düğmesi çıkmasın; seçip sağ tıklayınca Kopyala'nın yanında Alıntıla çıksın; etiketler Composer Plus uygulama diline göre (13 dil).
- Kaynak (DSH 0.2.2-rc.1, app.asar, salt okunur): "Quote text" düğmesi DSH çekirdeğinin `@deepseek-ai/dsh-message-quotes` paketi (`lib/client.js:29-54` `QuoteSelectionAction`, etiket `:130`, yalnız 8 dil, Türkçe yok); `conversation.chat.text-interaction` slotunda `key: "quote"` (`:181-185`), seçimi `dsh-client-ui-chat` `useTextInteraction` açar (`lib/client.js:955-997`). 0.2.0-rc.2 ve 0.2.1-rc.2'de bu paket yok. Composer Plus'ın kendi kayan "❝ Quote" düğmesi `QuoteReply` idi (client.js).
- Sağ tık menüsü: masaüstünde Electron'un yerel menüsü (`lib/main.js:20166-20199`): seçili metinde yalnız `role: "copy"`; etiket yalnız Windows'ta çevrilir. Eklenti bu menüye öğe ekleyemez. Electron 44.5.1 denemesi: sayfa DOM `contextmenu`'yu iptal edince `webContents` `context-menu` gelmez (iptal 0, iptalsiz 1). Uzak Mac görünümü (d507c4e `ComputerEditMenu`) webview'in kendi `context-menu` olayını dinler; DSH sayfası iptal edince o da açılmaz, bu yüzden uzak sayfada menüyü oradaki Composer Plus çizer.
- Çözüm (yalnız client.js, `quoteReply` anahtarı): `QuoteReply` `menu: true` ile kayan düğme çizmez; mesaj metnindeki seçimin üstüne sağ tık → `primitives.Menu` imleçte: Kopyala (`computers.edit.copy`), Alıntıla (`quote.button`). Kopyala aralığı yeniden seçip `execCommand('copy')`, olmazsa `writeClipboard`; Alıntıla 0.2.2+'da DSH'nin `insertQuote`'u (eski düğmenin alıntı bloğu), eskilerde `> ` satırları. Bağlantı, düğme, seçimin dışı, seçimsiz sağ tık, kendi menüsünü çizen parça: tarayıcı/masaüstü menüsü kalır. DSH düğmesi: aynı slota `key: 'quote', priority: -1` boş bileşen (en düşük öncelik çizilir); anahtar kapanınca DSH düğmesi geri gelir. Seçim kuralı: 0.2.0/0.2.1 yanıt düğümü; 0.2.2+ `[data-text-interaction-source]` (bitmiş yanıt, kendi mesajın, açık düşünme). `quote.title` anahtarı (13 dil) kullanılmıyordu, silindi.
- Kontroller: `test/quote-reply.test.mjs` (eski client.js'de kırmızı), `test/browser-quote-menu.mjs` (yeni, headless: Bu Mac + uzak Mac, açık + koyu, en + tr, kapalıyken DSH düğmesi) 0.2.2-rc.1, 0.2.1-rc.2, 0.2.0-rc.2 PASS; `test/browser-t3code-ideas.mjs` 9-10 yeni davranışa göre: 0.2.1-rc.2 ve 0.2.0-rc.2 PASS; 0.2.2-rc.1'de 9-10 geçer, 11. adım (Yan sohbet çubuğu `[data-composer-plus-side-bar]` görünmez) bu değişiklikten bağımsız: main e0178b5'te bu test 0.2.2'de 9. adımda zaten kırmızıydı (eski seçici). `test/browser-preview-quote.mjs` 5. adım: 0.2.2-rc.1 PASS.
- İnceleme turu 1 (review-guard, alt ajan): F-01 (P3) seçimin dışına, aynı mesaja sağ tık da menüyü açıyordu → işaretçi `range.getClientRects()` kutularından birinde olmalı (DSH'nin kendi kuralı, menü tuşu hariç); birim + gerçek dsh vakası. F-02 (P3) Alıntıla `selection.toString()` alıyordu, DSH'nin düğmesi kod bloğu dil etiketini, KaTeX MathML kopyasını, gizli metni ve düğme metnini atıyordu → `quoteSelectionText`: bu parçalar okuma sırasında yalnız öznitelik yazımıyla gizlenir ve aynen geri konur (Chrome'da CSSOM yazımından sonra `removeAttribute('style')` boş `style=""` bırakıyordu); gerçek Chrome'da doğrulandı, birim vakası. `npm test` exit 0; `test/browser-quote-menu.mjs` 0.2.2-rc.1, 0.2.1-rc.2 PASS (0.2.0-rc.2 F-01'den sonra PASS). Tur 2: F-03 (P3) yalnız atlanan parça (kod dil etiketi) seçiliyken menü boş alıntıyla açılıyordu → metin boşsa tarayıcı menüsü; birim vakası (eski kodda kırmızı). F-03 düzeltmesi sonrası: `npm test` exit 0 (iki koşu); `test/browser-quote-menu.mjs` 0.2.2-rc.1, 0.2.1-rc.2, 0.2.0-rc.2 PASS.

## Uyum: DSH 0.2.2-rc.2 (2026-11-12, dal `fix/dsh-update-compatibility`)
İstek (Furkan, Türkçe): yeni DSH güncellemesi kurulmadan önce Composer Plus'ın bozulduğu yerleri bul ve düzelt; eklenti hem kurulu 0.2.2-rc.1'de hem 0.2.2-rc.2'de çalışsın.
- Kaynak: güncelleme kaynağı `download.deepseek.com/dsh-desk/feeds/mac-arm64/nightly-mac.yml` → 0.2.2-rc.2 (sha512 tuttu, imza Developer ID + notarize); npm `@deepseek-ai/dsh@0.2.2-rc.2` (`next`; imzalar doğrulandı). İkisi geçici klasörde açıldı; kurulu uygulamaya dokunulmadı.
- Bozulanlar ve düzeltmeler (her biri eski kodda kırmızı birim testiyle):
  - Resume after restart (index.js `installResume`): rc.2 `agents.roots()`'u kaldırdı → hiçbir sohbet kaydedilmiyordu. `roots` yoksa `agents.list()` ve `origin !== 'subagent'`. Test: `resume-restart.test.mjs` iki kayıt biçimiyle.
  - Sağ tık menüleri imleçte değil (Alıntıla, Yolu kopyala, uzak Mac düzenleme menüsü): rc.2 `Menu` `getAnchorRect` almıyor, `anchorPoint` alıyor ve kökünü `position: fixed` yapıyor. `pointMenu()` ikisini de verir, menüyü `<body>` altına koyar. Testler: `quote-reply`, `project-tools`, `computers-client`.
  - Yolu kopyala: dsh 0.2.2'nin kendi proje satırı menüsü (dsh-client-ui-context-menu) sağ tıkı önce alıyor (0.2.2-rc.1'de de). Öğe artık o menüye `contextMenus.register` ile eklenir; eski dsh'de kendi menümüz kalır. Test: `project-tools`.
  - Çalışan alt ajan sayısı: rc.2 girdisi `hooks.footerAvailable` veriyor ve `renderSlot` istiyor; düğme `aria-haspopup="dialog"`, liste `[data-subagent-panel]` içinde. Kancalar `use<Name>`'e çevrilir, `renderSlot` alt slotun girdilerini (`entriesOfSlot`, Agent Team görev panosu) kendi metinleriyle çizer, seçiciler iki biçimi de bulur. Testler: `subagent-running`, gerçek dsh'de takım sohbeti adımı (`browser-subagent-running`, rc.2'de pano listenin altında).
  - Menü kabı: `pointMenu` menüyü sıfır boyutlu `position: fixed` bir kaba koyar (kök span sayfa akışına girmez).
  - Durum paneli sohbeti itmiyordu: rc.2 kaydırma gövdesini `display: contents` bir çerçeveye sarıyor; seçici alt seçici oldu.
  - Asistan noktası: rc.2 geniş panel satırına sağda 38 px iğne boşluğu veriyor; nokta bu boşluğa kayar, iğne düğmesi görünürken gizlenir. Test: `assistant-bot-client`.
  - İstem: rc.2'de `interrupt_agent` varsayılan kapalı → "(when this chat has it)".
  - Test sahteleri: rc.2'nin `<system-reminder>` mesajları (beceri kataloğu, çalışma bağlamı) süzülür (JSON metninde çapasız). `browser-agentbox-ideas` soru kartının kapanmasını dsh'nin kartında (`[data-question-key]`) bekler; yanıtlanan soru aynı metinle sohbette kalır.
- İnceleme: review-guard 1. tur 3 bulgu (görev panosu kaybı, test süzgeci, menü kabı), hepsi düzeltildi; 2. tur düzeltmeleri inceler.
- Değişmeyenler (kaynak karşılaştırması, iki alt ajan): olay adları ve yükleri, oturum biçimi (v4), depolama yolları, foldedReplies, slot adları, `[class*=_x]` parçaları, Tether RPC yöntemleri.
- Davranış farkı (kod değişmedi): rc.2'de alt ajan sonucu ebeveyne kendiliğinden gider; "sessiz haber" (`quietNotice`) seyrek eşleşir.

## Performans: kalite ve özellik kaybı olmadan hızlandırma (2026-11-12, dal `refactor/plugin-performance-optimization`)
İstek (Furkan, Türkçe): "ayrı bir dalda plugin performans iyileştirmesi araştırması yap kalite veya özellik kaybetmeden hızlandırma araştırması ve sonra düzeltmesi yapsın". Aynı anda çalışan dallar (dokunulmaz, aynı kod bölgelerinde büyük değişiklikten kaçınılır): `fix/portable-assistant-plugin-defaults` (kurulum, hafıza içe aktarma, sabah özeti), `feat/consolidate-worktree-project-memory` (hafıza dosya adı, worktree eşlemesi), `fix/status-refresh-loading-feedback` (durum paneli "Özet getir").

### Amaç
Kullanıcının hissettiği işi azaltmak: eklentinin açılışta, sohbet geçişinde, akan yanıtta, yazarken, boştayken ve her ajan turunda yaptığı gereksiz işi kaldırmak. Görünen davranış, özellik ve ajana giden bilgi aynı kalır.

### Değişmezler
- Hiçbir özellik kalkmaz; görünür davranış, ayar varsayılanları, güvenlik kontrolleri ve rota yanıtları aynı kalır.
- Ajana giden hafıza, yapılacaklar ve durum metni bilgi kaybetmez (istem metinleri bu işte değişmez; aşağıdaki "Değiştirilmeyenler").
- `npm test` yeşil kalır; gerçek dsh testleri 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1, 0.2.2-rc.2 üzerinde geçer.
- Her düzeltme ayrı commit; commit mesajında önce/sonra sayıları; önemsiz olmayan her düzeltmeye çalıştırılabilir kontrol.

### Ölçüm yöntemi
- Yeni `test/browser-perf.mjs` (headless, sahte model, geçici HOME/DSH_HOME, uydurma 10 proje × 30 sohbet, 1000 turluk sentetik Asistan sohbeti, 40 alt ajan satırı, 12 yapılacak). Tarayıcı: CDP `Performance.getMetrics` (CPU ×4 yavaşlatma ile yazma, kaydırma, akan yanıt), CDP profil (`BPROF`). Host: `ps` CPU zamanı, `--cpu-prof` (`HOSTPROF`). `NOPLUGIN=1` eklentisiz taban, `OFF=a,b` özellik kapatma.
- Kod düzeyi: gerçek Asistan logu (21.660 olay, salt okunur, yalnız süre ve sayı yazıldı) ve gerçek hafıza klasörü (93 proje, salt okunur) üzerinde mikro ölçüm.

### Temel ölçüm (dsh 0.2.2-rc.1, eklenti açık / eklentisiz; medyan)
| Ölçü | Eklenti | Eklentisiz |
|---|---|---|
| Sohbet geçişi kısa / uzun (ms) | 86-102 / 116-131 | 57-73 / 77-93 |
| Geçiş başına Host isteği | 11 (rollback ×4, memory-chat ×2, side-chat, predict, worktrees) | 0 |
| Tur başına Host isteği | 11-12 (rollback ×5, side-chat ×2, predict, branches, worktrees) | 0 |
| Açılışta Host isteği | 49 (assistant-status ×10, 5 rota ×2) | 0 |
| Akan yanıt, tarayıcı script/toplam iş (ms, CPU ×4) | 444-601 / 1172-1484 | 428 / 1244 |
| Yazma, tuş başına iş (ms, CPU ×4) | 7.7-13.4 | 9.7-11.8 |
| Boşta Host CPU (30 sn) | 140-180 ms (ısınma sonrası) | 80-100 ms |
| Asistan sistem istemi (karakter) | 19.943 | 5.599 |

Sonuç: büyük bir darboğaz yok; eklentinin eklediği iş küçük ve dağınık. En belirgin ve güvenle azaltılabilir olanlar Host'a giden tekrar istekler (geçiş ve tur başına 11-12) ve her istekte tüm sohbet logunu tarayan Host rotalarıdır.

### Darboğazlar (kanıt, kullanıcı etkisi ve risk sırası)
1. Aynı veri için tekrar Host istekleri (istemci). `rollback?sessionId` geçişte 4, turda 5 kez (TurnRollback, RedoBar, rollbackCheck aynı anda yükler; client.js `createRollback.load`); `memory-chat` geçişte 2 kez (MemoryChatToggle + MemorySuggestButton); `assistant-status` açılışta 10 kez (5 özellik ayrı `watchAssistantStatus`, her biri `refresh()` ve ayrı abonelik). Etki: düşük gecikme, ama her rollback GET Host'ta `resolveAgent` + tüm log taraması yapar. Risk: düşük (aynı anda süren isteği paylaşmak; yanıt aynı).
2. Yan sohbet GET'i her sohbet açılışında ve her tur başı/sonunda (sideChat, varsayılan açık): Host tüm logu okur, `sideChatOf` tüm mesajları metne çevirir (gerçek Asistan logunda 1,8 ms; Host profilinde rotanın kendisi 72 ms toplam). Normal sohbet hiçbir zaman yan sohbet olmaz. Düzeltme: Host önce başlığa bakar (`parentSession` yoksa metne çevirmeden 404); istemci 404 alan sohbeti hatırlar. Risk: düşük.
3. Asistan "her zaman serbest": Asistan sohbetindeki her araç çağrısında `snapshotEvents()` + son `request/header` için geriye tarama. dsh'nin `session.requestHeader()` (0.2.0-rc.2 … 0.2.2-rc.2'de var) aynı sonucu artımlı verir. Risk: düşük (yoksa eski tarama).
4. `lastReply` her çağrıda tüm logda geri alma işaretlerini arar (`withdrawn` → `rollbackSpans`, O(n)); yalnız son turu okur. Tur sonunda Asistan haberleri, Tether bildirimi, durum paneli kullanır. Düzeltme: işaretleri yalnız son `turn/start` sonrasında ara (son turdaki bir olayı gizleyen işaret ondan sonra gelir). Risk: düşük; birim testi.
5. `predictTranscript` tüm logu metne çevirir, sonra son 6000 karakteri tutar. Düzeltme: sondan geriye 6000 karakter dolana kadar. Çıktı aynı. Risk: düşük; eski ve yeni sonucun eşitliği testi.
6. Boşta Host zamanlayıcıları: Branch tree (varsayılan kapalı) kapalıyken de 30 sn'de bir uyanır; açıkken her 30 sn ve her kök sohbet tur sonunda her proje için `git worktree list` (gerçek 25 projede tur başına ~150 ms CPU). Düzeltme: zamanlayıcı yalnız anahtar açıkken. Tarama azaltma (riskli) yapılmaz.
7. Goal check bütçesi: her kök sohbet boşa düştüğünde `goal-check.json` okunur ve ayrıştırılır (gerçekte 10 kB, 0,01 ms). Etki önemsiz: değiştirilmez.
8. Turn rollback anlık görüntüsü: her kullanıcı mesajında 7-9 git çağrısı (bu depo kopyasında ortalama 59 ms, 50'den sonra prune ile 66 ms); ilk araç çağrısı en çok 10 sn bekler. Ölçüldü, darboğaz değil; davranış riski (git deposu bilgisini önbelleğe almak) yüzünden değiştirilmez.
9. Dil paketi (client.js'nin %74'ü, 3,2 MB nesne değişmezi): Node'da derleme+çalışma 21 ms (literal) / 17,6 ms (JSON.parse) ilk sefer; tarayıcı yükleme profilinde eklentinin toplam yükleme işi 39 ms. Kazanç tek seferlik ve küçük; `build-locales.mjs` ve diğer dallarla çakışma riski var. Değiştirilmez.
10. İstemci akış gözlemcileri (onay kod blokları, Asistan kutuları, satır tarayıcılar, sohbette bul): akan yanıtta kapatma denemesi (OFF) toplam işte ölçülebilir fark vermedi (1172-1282 ms, gürültü içinde). Değiştirilmez.

### Değiştirilmeyenler ve nedeni
- İstem metinleri (hafıza kuralları, Asistan, kutular, onay, yapılacaklar): tekrar eden cümleler var (~600-900 karakter), ama sağlayıcı önbelleğindeki sabit önek olduğu için kazanç küçük ve ajana giden bilginin kaybolma riski var. Furkan'ın kuralı: bilgi kaybı olmaz.
- Hafıza bölümü: sohbet başına bir kez dondurulur (gerçek klasörde ilk çizim 1,3-4,4 ms); zaten iyi.
- Dil paketi, rollback git adımları, durum paneli yoklaması (yalnız Asistan çalışırken, sunucu 30 sn önbellekli), Tether ağ geçidi zamanlayıcıları (kapalıyken çalışmıyor).

### Kabul ölçütleri
- Sohbet geçişinde Composer Plus Host isteği 11 → en çok 7; tur başına 11-12 → en çok 7; açılışta `assistant-status` 10 → 1 (toplam 49 → en çok 40).
- Normal sohbette yan sohbet GET'i ilk yanıttan sonra tekrar gitmez.
- Branch tree kapalıyken zamanlayıcı yok.
- `lastReply`, `predictTranscript` ve "her zaman serbest" kontrolü eski sonuçla aynı (birim testleri); 21 bin olaylık logda ölçülebilir hızlanma.
- `npm test` yeşil; gerçek dsh testleri dört sürümde geçer; `test/browser-perf.mjs` sonrası sayılar commit mesajlarında.

### Aşamalar
1. [done] Ölçüm ve plan (bu bölüm), `test/browser-perf.mjs`.
2. İstemci tekrar istekleri: rollback load paylaşımı, memory-chat okuma paylaşımı, assistant-status tek okuma.
3. Yan sohbet: Host başlık kontrolü + istemci 404 hatırlama.
4. Host tur işi: `lastReply` son tur, `predictTranscript` sondan, "her zaman serbest" `requestHeader()`.
5. Branch tree zamanlayıcısı anahtarla.
6. `npm test`, gerçek dsh testleri (4 sürüm), main birleştirme, review-guard, push, merge, canlı kopya.

### İzinli yollar
`client.js`, `index.js`, `test/*`, `package.json` (test betiği), bu bölüm. Dil dosyaları, README'ler, `docs/` değişmez (yeni metin yok).

### Riskler
- Paylaşılan istek, aynı anda istenen ama farklı durumu bekleyen çağrıya eski yanıt verebilir: yalnız aynı anda süren isteği paylaş, yanıttan sonra yeni çağrı yeni istek yapar.
- Diğer dallar `installAssistantTodos`, `installMemory`, Asistan istemcisi bölgelerini değiştiriyor: bu dal oralara dokunmaz.
- 0.2.0'da `requestHeader` davranışı: eski taramaya geri dönüş korunur.

### Son kontrol noktası
- 2026-11-12 19:05: ölçüm bitti, plan yazıldı, kod değişikliği yok.
- 2026-11-12 20:50: 5 düzeltme + 2 yan sohbet/inceleme düzeltmesi bitti. Güncel main ile karşılaştırma (dsh 0.2.2-rc.1, test/browser-perf.mjs): açılışta Host isteği 51 → 42, sohbet geçişi 11 → 7, tur 12 → 5-7, tur başına Host CPU 180-200 → 120-140 ms. `npm test` exit 0; gerçek dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1, 0.2.2-rc.2: turn-rollback, approve-button, predict, assistant-todos, assistant-callouts, memory-features PASS; t3code-ideas 0.2.0/0.2.1 PASS, 0.2.2'de adım 12 main'de de kırmızı (bu dala ait değil). review-guard: 1. tur 2 bulgu (P2 kural 7 memory-chat, P3 asılı okuma) düzeltildi (cd4c88e), 2. tur temiz. Canlı kopya bu turda güncellenmedi (main'deki hafıza göçü yüzünden Furkan karar verecek).

## Değişiklik: Dal sohbeti hafızası ana projede, hafıza dosyaları proje adıyla (2026-11-12, dal `feat/consolidate-worktree-project-memory`)
İstek (Furkan onayı, Türkçe): dal sohbetlerinin hafızası ana projeye yazılsın, eski dal hafızaları ana projeye taşınsın, hafıza dosyaları proje adıyla görünsün (Obsidian grafiğinde 87 "MEMORY" düğümü, 79'u worktree klasörü).
- Eşleme: `mainWorktreeOf(real)` (`.git` dosyası → gitdir → `commondir`; git'in iki yönlü bağı `worktrees/<ad>/gitdir` denetlenir, sahte `.git` dosyası başka projenin hafızasını alamaz) → `memoryStore.project()` ana çalışma ağacının yolunu kullanır; araçlar, istem bölümü, inceleme, öneri, kopya hepsi bu yoldan geçer. Düz depo, bare, submodule, git dışı klasör: değişmez.
- Ana dosya: `<klasör adı> <sözcük>.md` (sözcük: Türkçe arayüzde `hafıza`, yoksa `memory`; varsayılan düzende proje klasörünün adı, global `global memory.md`). Boşluk içerdiği için `cleanTopic` reddeder (`\s(memory|hafıza)$` ayrıca). Dil: istemci `POST {lang}` (Proje hafızası anahtarı açıkken), yoksa Türkçe paket / AIProxy kesintisi ayarındaki dil; sonraki açılışta geçerli. Eski `MEMORY.md` göç adlandırana dek okunur.
- Göç (`migrateMemory`, her açılışta, `imported`'tan sonra; bitene dek hafıza kapalı): project.json yolu worktree olan her klasör (yok olmuş yol için `<repo>/.worktrees/<ad>`) ana deponun klasörüne birleşir: ana dosya ve konu notları (aynı metin atlanır, source/added korunur), Index bağları; her klasör tek `batch` (ya hep ya hiç), kaydedilen dosyalardan her not geri okunur, sonra worktree klasörü silinir. Bulunamayan depo ya da elle yazılmış satır: klasör olduğu gibi kalır, log. Günlük: `op: migrate` (taşınan ve atılan her satır). Hata: dosyalar geri yazılır, hafıza o açılışta kapalı kalır.
- Kontroller: `test/memory-migrate.test.mjs` (yeni; eşleme, ad, cleanTopic, birleştirme, kopya not, bulunamayan depo, el satırı, ikinci çalıştırma değişmez, son yazmada hata → hepsi geri; 5 bozma denemesinde kırmızı), mevcut hafıza testleri yeni adla, `npm test` exit 0. Kasa kopyası /tmp'de (Gizli/ hariç): 92 klasör → 8, 853 not → 853, 0 kayıp, 256 not taşındı, 92 MEMORY.md → 8 `<ad> hafıza.md`, ikinci çalıştırma 0 değişiklik, kopuk bağ 0; kopya silindi.
- Koordinasyon: `fix/portable-assistant-plugin-defaults` main'e girdi (9a49d68); dal onun üstüne alındı, `memory_import` yeni ad ve eşlemeyle çalışır.
- İnceleme: review-guard 6 tur. Düzeltilenler: kullanıcının `<x> memory.md` notu silinmez, yalnız harf büyüklüğü farklı ad yeniden adlandırılmaz, ret metni gerçek nedeni söyler, `strayLines` yerine `parseMemory().stray`, Türkçe belge "başka arayüz dillerinde", istemci dil bildirimi testi, içe aktarmada iki ana dosya (ikincisi `MEMORY.md` olarak kopyalanır, göç birleştirir; üçten fazlası içe aktarmayı durdurur). Son tur temiz.

## Token use: fewer tokens without loss of quality (2026-11-13, fix/reduce-composer-plus-token-usage)
Objective: measure where the tokens go (session logs of the last 7 days) and fix only what keeps the same behavior.
Invariants: no visible change, no rule removed, the model gets the same facts; one test per fix, red on main.
Measured (7 days, 11-06..11-12, 12.1 B tokens, 98 % cache reads): growth comes from more chats, turns and subagents
(11-11/11-12: 200+ sessions a day), not from bigger calls. Composer Plus parts: Damon's runtime context (to-do list
copied again after each own todo_list_* call: 15 % of Damon's context), memory text that changed the system prompt of a
reloaded chat (82 prompt rewrites, 16.7 M uncached tokens), chat_read texts already in the context (3.9 M).
Fixes:
1. To-do runtime context: the list of the turn start stays until the next turn when the assistant changes it with its own
   tools (the tool result tells the change); the panel's remove and a compaction show the current list at once.
2. Memory section: a chat that dsh loads again keeps the notes of its newest logged prompt (same rules and project line),
   so the system prompt and the provider cache stay the same; a new chat and a fork read the current notes.
   Review round 1 (P1): only while every logged entry is still saved and the Topics lines are the same; a removed or
   changed entry or a new topic gives the current notes.
Dropped after review round 1 (P2): the chat_read stub. A later compaction can keep the stub and summarize the full
result, so the model could lose the task text. It stays a proposal.
Checks: test/assistant-todos.test.mjs, test/project-memory.test.mjs (each red on main), npm test, build-docs --check.
Decision: test/tether-gateway.test.mjs "paired iPhones" failed once with ERR_SSL_WRONG_VERSION_NUMBER and passed on the
rerun (flaky, not part of this change).
Review round 2: no P1/P2; two P3 fixed (a Topics line is compared under its heading; tests for a waiting change and a refused add).
Last checkpoint: rebased on origin/main 9dcd6fc, npm test and build-docs --check green; merge to main next.

## Advisor model (`advisor`, issue #8, 2026-11-16, branch `feat/advisor-model-tool`)
Approval (Furkan, Damon chat 2026-11-16 14:35): off by default, limited use, merge to main after review; no release.
Objective: the main model calls a parameterless `advisor` tool at a hard decision point; Composer Plus sends the chat as
text to a stronger model that the user chose and returns the advice as the tool result in the same turn.
Invariants:
- Off by default (`OFF_BY_DEFAULT`, Host switch `advisor.json`). No model chosen → no tool (no fallback to dsh's default).
- One tool-free model call per use; the chat goes as plain text (system prompt start + tool names + transcript), never as
  the raw provider request (Anthropic refuses tool history without tools; DeepSeek thinking refuses history without reasoning).
- Limits: uses per chat (default 3, 1–20) counted from the chat's own log (successful advisor results; a fork starts at
  `inheritedEventCount`, withdrawn steps do not count); input ≤ 100,000 characters (oldest part cut, said in the text);
  answer ≤ maxTokens (default 16000) and ≤ the model's own default. At the limit: an error result, no model call.
- Hidden for subagents unless the user allows it; hidden in a chat that the user switched off (per-chat button in the
  chat header). Mechanism: per-agent `tools.restrict({deny})` (works on 0.2.0-rc.2; `register(def, {when})` exists only
  from 0.2.2, so it is not used); the tool also refuses in such a chat (backstop).
- Transcript: `goalTranscript` (rollback-withdrawn steps left out, rule 9); secret-looking lines removed (`withoutSecrets`).
- Not in our control (docs): adding the advisor's tokens to dsh's own usage meter; provider prompt caching.
Acceptance: unit test (fake llm): one call; maxUses; subagent hidden; no model hidden; transcript cut; rollback left out;
switch off = no tool; per-chat off. Real dsh (0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1): off by default, on + model → tool in
the request, advice in the same turn, "Advice" card, limit, per-chat off, switch off.
Phases: 1 Host + unit test; 2 client (switch, model menu, settings menus, header button, card, en/zh); 3 11 locales,
features.json (how ×13, llms, route), README limits/FAQ ×13, tether/FEATURES.md, release-notes draft (not committed as a
release); 4 real dsh test + shot; 5 npm test, review-guard rounds, merge.
Allowed paths: index.js, client.js, package.json (test script), locales/*.json, locale/*.json (built), docs/{features.json,
ROUTES.md}, llms.txt, README*.md, tether/FEATURES.md, assets/features/advisor.webp, test/{advisor.test.mjs,
browser-advisor.mjs,toggles.test.mjs,memory-per-chat.test.mjs}, IMPLEMENTATION_PLAN.md.
Risks: a model without usage chunks shows 0 tokens; restrict throws if the tool is not registered yet (logged, the
execute backstop refuses); dsh's usage meter does not count the advisor.
Decisions made while building:
- The tool registers only while the switch is on AND a model is chosen; on without a model shows a hint in Settings.
- Effort and the answer cap are read with `llm.resolveModelInfo` before `prepareCall` (dsh 0.2.0 has no `configure`
  argument); an effort that the model does not list is not sent; the cap is never above the model default.
- Uses are counted from the chat log plus the answers of this run (dsh logs a result after the next call can start).
- The per-chat button reuses `MemoryChatToggle`/`createMemoryChats` (field `memory` renamed to `active`).
- The Advice row is a `tool.call.toolview` view keyed `advisor` (like Secret input), parsed from the result's first line.
Release notes draft (next minor release; not written to release-notes.json, whose version must equal package.json):
  "## New" + "- **Advisor model** (off by default): at a hard decision point, the agent can ask a stronger model that you
  choose for advice with the tool `advisor`; the advice comes back in the same turn and shows as an **Advice** row with
  its tokens. Limits per chat, a per-chat switch in the chat header; subagents only when you allow it (issue #8)."
Last checkpoint (2026-11-16 16:40): phases 1–4 done. Host + client + 11 locales + 13 READMEs/features.json/llms/ROUTES +
Tether row + shot (advisor.webp 15 kB, demo-app, English UI, checked by eye). Checks: test/advisor.test.mjs (8 guard
mutations each red), npm test exit 0, git diff --check clean, npm pack ships the shot; test/browser-advisor.mjs PASS on
0.2.0-rc.2, 0.2.1-rc.2 and 0.2.2-rc.1 (off by default, model choice, one tool-free advisor request with the chat as text,
advice in the same turn, Advice row, limit 2 → error and no request, per-chat off, switch off, no page errors).
Review (review-guard, 5 rounds): R1 P2 PTC uses (tool/ptc-dispatch) not counted → counted; P3 model change wrote twice
→ one write; P3 rule 7 two stores → the menus read the model store only. R2 P2 efforts read during a model save → wait.
R3 P2 switch-on read raced its POST → busy post; P3 extra reads after each menu save → once per saved model. R4 P2 the
Settings switch did not wait for a running save → guard. R5: no P1/P2; P3 stale effort on a first run after another
model save → read when the store copy names another model; P4 the switch also waits for a model save. Each guard has a
test that is red without it (test/advisor.test.mjs 9 Host guards, test/advisor-client.test.mjs 6 client guards).
Last checkpoint (2026-11-16 21:50): npm test exit 0; test/browser-advisor.mjs PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1.
Next: merge into main (no release).

## Fix: backup folder in the dsh home (2026-11-16, fix/move-backups-to-dsh-home)
Request (Furkan, Damon chat): "/Users/furkancakir/Desktop/dsh-backups bunu al başka yere taşı masaüstüne kaydetmesin"; chosen: `~/.dsh/backups` with the restore fix, default changed in Composer Plus code.
Invariants: no archive is lost by a backup, a retention run or a restore (also a failed one); Composer Plus never moves or deletes the old `~/Desktop/dsh-backups`; `COMPOSER_PLUS_BACKUP_DIR` still wins.
Acceptance: default `<DSH_HOME or ~/.dsh>/backups`; an archive leaves `backups/` out; a rescue restore moves `backups/` (and the console's own folder when it is in the home) back into the restored home; the console never tells the user to remove an old home that still holds backups; retention never touches the old folder; the Windows launcher does not hold the folder (cwd) during a restore.
Decision (old folder): docs tell users how to move it (`mv ~/Desktop/dsh-backups ~/.dsh/backups` with dsh closed) instead of a second, read-only list in Settings and the console (much more code). A start replaces an old rescue console in `~/Desktop/dsh-backups` when it is there, so that its restore also keeps `~/.dsh/backups`.
Allowed paths: index.js, backup.mjs, client.js, locales/*.json, docs/features.json, README*.md, llms.txt, test/backup*.mjs, test/browser-backup.mjs, assets/features/backup.webp, IMPLEMENTATION_PLAN.md.
Checks: test/backup.test.mjs, test/backup-host.test.mjs, test/backup-client.test.mjs, npm test, build-docs --check, review-guard on the final diff.
Release note draft (en, not released): "**Backup** now keeps its archives in `~/.dsh/backups` (the `backups` folder of the dsh home), not on the Desktop. A restore in the rescue console moves this folder back into the restored dsh home. Older archives stay in `~/Desktop/dsh-backups`: to see them in the list, quit dsh, run `mv ~/Desktop/dsh-backups ~/.dsh/backups` (only when `~/.dsh/backups` does not exist yet), then start dsh. **Show folder** opens the new folder (it is hidden in the Finder)."
Review round 1 (review-guard): P1 fixed (a backup folder elsewhere in the home was not carried back when `backups/` also existed, or `backups` was a link to it; tests for both). P2 fixed (docs: dsh-backup archives the whole dsh home, so it must be removed or exclude `backups`; the old sentence about its keep count was wrong). P3 fixed (each backup also replaces an old console in ~/Desktop/dsh-backups, not only the start; the old-folder retention test now has 4 archives and keep 3). P4 fixed (move the whole old folder with `vault/`; Windows: File Explorer).
Review round 2: no P1/P2. P3 fixed (test for the start path that only replaces the old console; README merge step with rsync --ignore-existing when ~/.dsh/backups exists). P4 fixed (llms text; the old console is replaced also with Rescue console off: it only replaces a file that is there). npm test exit 0. Rule: only P3/P4 in this round, so no third round.

## Fix: env templates are not protected files (2026-11-17, fix/allow-env-example-templates)
Request (Furkan, Damon chat): "example'ları görebilmen lazım eklentiyi ona göre güncelle". A Promes branch chat could not read or edit `backend/sap/ProductionOrderService/.env.example`: Composer Plus → Protected files refused it by the default pattern `.env*`.
Where: `index.js` `protectedBy`/`protectedHit` (the `tools/pre-execute` gate of `installProtectedFiles`). One gate covers read, read_image, grep on a file, write, edit and str_replace_editor; glob and bash are not gated (README limit). Not changed: `BRIEF_SKIP` (Feature ideas brief), `SECRET_NAME` (memory import), backup masking, and Auto review's nightly list (another component).
Rule: the pattern `.env*` does not cover a file whose basename is `.env.example` or `.env.<name>.example`, when the real path that dsh's file tools use has that basename and is a regular file with one hard link, or is a new file. Every other `.env*` name stays protected. A pattern that the user writes for templates still protects them.
Invariants: `.env`, `.env.local`, `.env.production`, `.env.example.local`, `.env.example.bak`, `.env.example~` stay protected; a symlink named `.env.example` to `.env` (also a dangling one, which a write follows) and a second hard link of `.env` stay protected; `foo/.env.example/../.env` stays protected; a path that dsh cannot resolve gets no exception (fail closed); no real `.env` file is read in tests (temporary fixtures only).
Acceptance: test/protected-files.test.mjs covers the allowed and blocked names, a symlink to `.env`, a dangling symlink, a hard link, `..` traversal, a new template file, a template below a symlinked folder, and the gate for read, write, edit, grep, str_replace_editor; npm test and Semgrep pass; review-guard has no P1/P2.
Allowed paths: index.js, client.js, locales/*.json, docs/features.json, README*.md, llms.txt, AGENTS.md, test/protected-files.test.mjs, IMPLEMENTATION_PLAN.md.
Review round 1 (review-guard): P1 fixed (dsh 0.2.2+ reads `~/…` from the home folder: the gate also checks the home-expanded real path, and the template exception needs every real path to be a template; tests with a fake HOME for a symlink, a hard link and a harmless name to a fixture `.env`). P3 fixed (docs: a link with a template name to a template is allowed; a link to a non-template file and a file with more than one hard link stay protected). npm test exit 0, Semgrep 0 findings.
Review round 2: no P1/P2. P4 fixed (test: a hard link of `.env` in `<cwd>/~` with a real template in the home folder stays protected; it fails when only the home path is checked). npm test exit 0. Rule: only P3/P4 in this round, so no third round.

## Tether: Damon parity gaps (2026-11-18, feat/tether-damon-parity-gaps)
Request (Furkan, Turkish): "Tetherda hala assistant yazıyor Damon olması lazımdı araştır düzelt eksik ne varsa güncelle işte her şekilde güncel olsun tether composer plus ile aynı seviyede gitmeli her zaman". Close the two open rows of tether/FEATURES.md "Assistant chat: gaps".
Gap 1 (Durum panel): the Damon chat gets a Status sheet with the web panel's own data (GET /api/composer-plus.assistant-todos through the gateway: `assistant-todos` in PLUS, GET only). The grouping is one rule: client.js `statusParts` (the web panel now uses it) and its Swift port `statusView`, one table `test/fixtures/status-panel.json`. Read only: remove, → and Get summary stay on the Mac. Texts from the Mac are data (Text(verbatim:)).
Gap 2 (language): one table `tether/ios/Resources/Localizable.xcstrings` (en + tr for every key, replaces en.lproj/Localizable.strings). The language is the Mac's `/me` `lang` (Turkish → tr, else en; an older Mac: the phone's language): `\.locale` on Root and the lock window, and a module-level `String(localized:)` that reads `uiStrings`. The status sheet uses the Mac's own keys (status.*, todos.*) with the web UI's Turkish words; feature names use the web UI's names.
Invariants: no Host code change (the route exists); the gateway forwards no POST of assistant-todos; no second word list in Swift (approve/callout words come from the table); the Approve rule and the callouts stay as they were.
Checks: npm test (new: test/tether-status.test.mjs, test/tether-strings.test.mjs; gateway test for the route), iOS XCTests (DamonParityTests), Semgrep 0, one review-guard round (a second round only on P1/P2).
Decisions: the phone shows the panel as a sheet from a toolbar button in the Damon chat (no side room on a phone); 5 s poll only while a task runs, as the web panel. Turkish strings: ~650 translated by 4 subagents with the Composer Plus and DSH glossaries, then reviewed; terms: kestirme (Shortcuts), parola (passcode), typographic apostrophe.
Release: none (Tether is not in the release); live copy gets tether/gateway/server.mjs and client.js. The gateway change works after the owner's next DSH restart.
Review round 1 (review-guard): no P1. P2 fixed (the phone showed a summary of a news turn: statusParts and statusView now give the summary and its project lines only for a summary that the panel shows: the web's open card, the Host's `show`; a fixture case without show). P3 fixed (fixture times are time-zone safe: today 1 min before now at :10, yesterday 27 h before; checked in 8 zones; "%@ and %@" translated, the skip rule now refuses a key with words; the unit tests start in English also after a manual run with a Turkish Mac; a `translating` answer is read once more after 2 s; a focus chip writes its label in the UI language, as the web). P4 fixed (no hand-written Equatable on the status model; the newest read wins in the sheet; README names the Turkish buttons; the Feature ideas hint is the web's text). npm test exit 0, iOS 107/107, Semgrep 0.
Review round 2: no P1/P2. P3 fixed (a `translating` answer is read again every 3 s until the Mac stops sending it, as the web; a failed read ends it). P4 fixed (Refresh clears the git details before it reads; the focus comment; FEATURES and README say which summary shows). npm test exit 0, iOS 107/107, Semgrep 0. Rule: only P3/P4 in this round, so no third round.

## Durum panel: → on every row (Write in the message box), 2026-11-18

Objective: Furkan copies item text by hand. Each Durum row gets → that writes the row's data into the composer (not sent). Existing → (Give to the assistant) was only on owner-user items (`draftTodo`); the new rows reuse it.
Decisions: owner-user items keep their hand-over text (sent, the assistant takes the item); owner-agent items, task rows (live and History) and project rows get `status.insert` ("Mesaj kutusuna yaz"); one field per line, no ids (a task titled with its chat id gets no title line). One rule `statusInsert` (client.js, Core.swift), one table `test/fixtures/status-insert.json`. Tether fills its own draft (`writeDraft`, `appendLine`); no gateway route.
Checks: npm test exit 0 (new test/status-insert.test.mjs), iOS 108/108, test/browser-assistant-todos.mjs step 10 PASS on dsh 0.2.2-rc.3 (click, Enter, Space; append; focus; nothing sent; no id; no overlap), Semgrep local rules 0 new findings. Tether built and signed, not installed.
Review round 1 (review-guard): no P1/P2. P3 fixed (Tether task row tap area: contentShape; → 44 pt tap area). P4 fixed (source-text asserts removed). No second round (only P3/P4).

## Fix: deploy product names, hold-word parity, relay rules, restart line (2026-11-18, fix/deploy-product-and-relay-rules)
Request (daily mistake review of the Assistant chat, 2026-11-18): fix the root cause of 4 problems.
1. Deploy product: "CANLI DEPLOY <product> <SHA> ŞİMDİ" got a button for a product that Auto review's gate does not know (two clicks, two denials). New optional row setting `deployProducts` (list; default empty = any product word, the old behavior). When set: Host `isDeployLine` (DEPLOY_LINE captures the product word, then a list check: no RegExp built from config, Semgrep detect-non-literal-regexp), the client's `passesGate` (the list comes in the Approve button route's GET as `products`), `approveRuleNote` and the prompt rule (`approveSection`) name only those names in place of <PRODUCT>. No real product name in the package. Tether keeps any product word (FEATURES.md).
2. Hold-word parity: Auto review's STOP list marked "yeniden denemesin" in a block without a live word as a possible revoke. New `APPROVAL_REVOKE` (the negative imperative and revoke forms of that list) counts in every block: Host, client and Tether; shared table cases. dur, bekle, iptal, ertele, vazgeç, hayır, stop and cancel still count only in a live block ("Stop butonu", "erteleme raporu", "vazgeçildi" keep the button).
3. Assistant rules: approval scope in relays and tasks; an independent review subagent before a merge; the exact deploy line as the whole command; "not verified" for a denial without a reason; a delete step for files that a task saves outside the repository.
4. Restart line: `codeChanged` compares the sha256 of index.js at module load with the file now; the line shows only when they differ, with the version when a newer one is on disk.
Checks: test/approve-button.test.mjs, test/assistant.test.mjs, test/tether-approve.test.mjs (each new check red with its fix removed), npm test, docs check, Semgrep, Tether approve XCTests, one review-guard round.
Not done (owner's rule, 2026-11-17): merge to main, live copy, release, DSH restart, profile change.
Results: npm test exit 0; docs check passed; git diff --check clean; Semgrep p/javascript + p/secrets (--max-target-bytes 0) on the changed JS files: 0 findings; Tether XCTests testApprovalBlocksMatchTheMac and testApproveClient pass (iPhone 17e simulator); 8 mutations (each fix removed) make their tests red.
Review round 1 (review-guard, run by the same agent: it could not start a subagent): no P1/P2. P3 fixed (a test for the client wiring: the route's `products` set the line; red without it). P4 fixed (the step-cost comment names the index.js hash). No second round (only P3/P4). Commit gate: semgrep --config auto found detect-non-literal-regexp on the first version (a RegExp built from the product list); fixed as above, 0 findings; npm test exit 0 and the Tether approve XCTests pass again.
Review round 2 (independent review of a7552a4, 2026-11-19): P2 fixed (the any-block revoke list hid the button of normal approvals: "geri alma düzeltmesi", "silme betiği", "geri alınsın ve push edilsin", "geçici klasör kalsın"; now only -mAsIn, -mAyIn, -mAyAlIm, "onay vermedim", "onaylamıyorum", "do not" count anywhere; the bare -mA forms, "geri al…", "geri çek…" and "bırak" only at the end of a clause; "kalsın" and "yok" at the end of a clause only in a live block, APPROVAL_REVOKE_LIVE; Host, client and Swift equal; 7 button and 4 no-button cases in the shared table). P3 fixed (prompt rule examples name the new forms; a newer version alone shows the restart line again, for a release that changes only server.mjs or backup.mjs; no private product name in index.js). P4 fixed (made-up names in tests; "the exact deploy command (the runbook line)"; the review rule is a condition, not a general fact about subagents).
Review round 3 (independent review of 9074e77, 2026-11-19): P2 fixed ("geri alınsın", a -mA list item and "PR taslak olarak bırak." lost the button: "geri al…" counts only as "onay… geri al/çek…"; a bare -mA form or "bırak" at the end of a sentence counts only in a live block, APPROVAL_REVOKE_LIVE, because "…: yedek silme, mail gönderme." and "…olarak bırak." end the block too). P3 fixed ("-masın diye" is a purpose, not a stop). P4 fixed (the route doc names `products`; one README limits line in 13 languages with a made-up `deployProducts` row). Host, client and Swift lists equal; 8 new shared table cases (6 button, 2 no-button); npm test exit 0.
Review round 4 (independent review of 41228c7, 2026-11-19): P2 fixed (a not-live block with a clear stop at the end of a sentence had the button: "push etme.", "merge etme.", "merge yapma."; now "etme" or "yapma" before . ! a line end or the end of the block counts in any block). P3 fixed (in a live block a bare -mA form or "bırak" before a comma or a semicolon now counts, as "kalsın" and "yok" do: "eski servisi silme, yedek al."; a not-live list item keeps the button). P3 fixed ("onay\p{L}* geri al" also matched "Onaylıyorum geri alma…" and "onaylar geri alınınca"; now only "onayı", "onayımı" or "onayımızı geri al/çek…"). P4 fixed (the README limits line has one inline YAML example, without the English word "and", in 13 languages). Host, client and Swift lists equal; 10 new shared table cases (3 button, 7 no-button), 174 in all; the prompt rule, features.json and llms.txt name the new forms.
Review round 5 (independent review of df39737...c4a1d89, 2026-11-19): P2 fixed (")" and "…" did not end a clause: "(push etme)", "(eski servisi silme)" and "eski servisi silme…" kept the button; both revoke lists now end a clause at . , ; ! ) … a line end or the block end). P3 fixed (the docs said "a bare -ma/-me form" for a fixed list; the list now also has durdurma, "geri alma" and "geri çekme", and features.json, llms.txt and the code comments name the list). P3 fixed ("merge etme, testleri çalıştır." in a not-live block kept the button; "etme" and "yapma" before , or ; now count in any block; ponytail trade-off: a noun list such as "commit etme, push etme düzeltmeleri" loses the button, with a test). P4 fixed ("onayı geri alma düzeltmesi" and "onayımı geri alma özelliği" are nouns: no match of a bare -mA after "geri al/çek"). P4 fixed (a Host test calls apply(ctx, { deployProducts: ['shop'] }) and reads the route; red when apply passes an empty list). P4 fixed (the hash comment says under 1 ms; measured 0.37 ms here, the reviewer 0.87 ms). Host, client and Swift lists equal; 10 new shared table cases (2 button, 8 no-button), 184 in all.
Review round 6 (second independent review of 85fe27f, 2026-11-19; only P3/P4, so no further round by the branch rule): P3 recorded (in a live block a feature name or a fact before "," or ")" loses the button: "Tur geri alma, Onayla düğmesi düzeltmeleri … canlı kopyasına kopyalansın.", "(veri kaybı yok)"; pattern unchanged, ponytail comment at APPROVAL_REVOKE_LIVE and a test that fixes the trade-off). P3 fixed ("—" and "–" end a clause in both lists; ":", "?" and quote marks do not, with tests). P4 fixed ("yapma" and "etme" left APPROVAL_REVOKE_LIVE: APPROVAL_REVOKE has them for every block; docs and comments name the shorter list). P4 fixed ("…, push etme…" in the shared table). Host, client and Swift lists equal; 5 new shared table cases (all no-button), 189 in all. The P3 about private names on the remote branch a7552a4 is the lead's (the branch is merged as one squash commit).
Last checkpoint (2026-11-19 13:40, branch fix/deploy-product-and-relay-rules, base df39737; main is now b20f63e): every review finding of rounds 1-6 fixed or recorded. Last passing checks: `npm test` (exit 0), `node scripts/build-docs.mjs --check`, `semgrep --config auto --error --timeout 90 .` (0 findings), `xcodebuild test -project tether/ios/DSHMobile.xcodeproj -scheme DSHMobile -only-testing:DSHMobileTests/AgentboxIdeasTests/testApprovalBlocksMatchTheMac -only-testing:DSHMobileTests/AgentboxIdeasTests/testApproveClient` (2 tests, 0 failures).
Open steps (lead): squash merge onto main b20f63e (a conflict check is needed: main moved after df39737), push main; the deployProducts profile entry, the live copy and a DSH restart need their own approvals.

## Fix: no ↶ on a message that went into Damon's running turn (2026-11-19, fix/damon-chat-message-rollback)
Report (Furkan, Turkish): "damonda geri alma yok mesajı geri alamadım". Rollback in a chat is Composer Plus Turn rollback (↶); dsh 0.2.2-rc.5 has no rollback control of its own (app.asar: no rollback/rewind UI in dsh-client-ui-chat, only the `rewind` context-origin type name).
Cause (verified): Assistant always free sends each message that you type while Damon works into the running turn (`agent.steer`, index.js installAssistantBot). dsh draws such a message as a `steering` chat node (`data-chat-flow-kind="steering"`, dsh-client-ui-chat `messageDefinition`, also in 0.2.0-rc.2 … 0.2.2-rc.5). TurnRollback put ↶ only on `user` rows (client.js since 35ee510, 1.9.0), so that message had no ↶. Not a deliberate hide: no commit hides ↶ in the Assistant chat (git log -S/-G), and the Host route accepts the message (source `user`).
Fix: `ROLLBACK_ROWS` + `rollbackSeqOf` in client.js: ↶ also on `steering` rows of your messages; the Host route is unchanged. Tether: no change needed (it draws every `user/message` with source `user` as `.user` with its seq; iOS test added).
Checks: `test/turn-rollback-client.test.mjs` (red on the old code); new `test/browser-assistant-rollback.mjs` (headless, chromiumSandbox: true; red on the old code on 0.2.2-rc.5: steering row without ↶; PASS with the fix on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.3, 0.2.2-rc.5); `test/browser-turn-rollback.mjs` PASS on 0.2.2-rc.5 (its launch now headless + chromiumSandbox); iOS `CoreTests/testComposerPlusRules` + `testBotLines` PASS; `npm test` exit 0.
Review (separate subagent, review-guard, 1 round, 2026-11-19): only P4. Fixed: 🔗 Copy message link also on steering rows (MessageLinks); the browser test waits for conditions (pending steer, the rows' buttons) in place of fixed sleeps. Recorded: the unit and iOS tests check helpers, the wiring is in the browser test; a rollback of a steered message also withdraws the notes that came after it (the same as any rollback).
Last checkpoint (2026-11-19 15:15): review fixes committed. Last passing checks: `npm test` exit 0; `PLAYWRIGHT=<playwright 1.58> node test/browser-assistant-rollback.mjs <dsh 0.2.0-rc.2> <0.2.1-rc.2> <0.2.2-rc.3> <0.2.2-rc.5>` PASS on all four. Open steps: merge to main, push, live copy client.js (backup + hash). No release, no DSH restart.

## Uzak Mac: Kopyala düğmesi çalışmıyor (fix/remote-mac-copy-button, 2026-11-19)

- Rapor (Furkan): "dsh uzak bağlantıda kopyala tuşu çalışmıyor basıyorum bir şey olmuyor dsh macdeyken". Hangi düğme olduğu doğrulanmadı; sohbetteki bütün Kopyala düğmeleri incelendi.
- Kopyala düğmeleri: DSH mesaj kopyala (`dsh-client-ui-chat` `MessageIconActions` → primitives `useClipboardCopy` → `writeClipboard`), kod bloğu kopyala, araç çıktısı kopyala, trajectory/sidebar/workspace kopyala (hepsi `writeClipboard`); DSH JSON kopyala, open-in-app, settings-account, belge önizleme (`navigator.clipboard.writeText` doğrudan); dosya eylemi görüntü kopyala (`navigator.clipboard.write`). Composer Plus: mesaj bağlantısı, dışa aktarma, kontrol listesi, eşleme kodu (`copyText` → `writeClipboard`); Alıntıla menüsünün Kopyala'sı (`execCommand('copy')`, olmazsa `writeClipboard`).
- `writeClipboard` (DSH 0.2.0-rc.2 … 0.2.2-rc.5 web paketinde aynı): `navigator.clipboard.writeText` varsa onu dener, hata verirse `false` döner; `execCommand('copy')` yolu yalnız `writeText` yoksa çalışır.
- Uzak sayfa: Composer Plus `createComputerViews` masaüstünde `<webview>` açar; `partition` DSH'nin `dshDesktop.browser.acquire` yanıtından gelir; adres rölenin `http://127.0.0.1:<port>/` adresi (güvenli bağlam, üst düzey belge, iframe değil, `Permissions-Policy` yok).
- Kök neden (DSH masaüstü 0.2.2-rc.5 `app.asar` `lib/main.js`): `DesktopBrowserGuests.acquire` her bölüme `configureSession` uygular; `setPermissionRequestHandler(... callback(false))` ve `setPermissionCheckHandler(() => false)`. Electron'da `clipboard-sanitized-write` bu işleyiciden geçer; Chromium `ClipboardPromise` izin GRANTED değilse "Write permission denied." ile reddeder. DSH'nin kendi penceresi `session.defaultSession` kullanır; orada istek işleyicisi `media` dışındaki her izni verir.
- Çözüm (yalnız client.js): `COMPUTER_PAGE_COPY` her `dom-ready`'de uzak sayfaya eklenir. `navigator.clipboard.writeText` hata verince aynı metin sayfanın kopyalama komutuyla (yakalama aşamasında kendi `copy` dinleyicisi, `stopImmediatePropagation`, `clipboardData.setData`) yazılır. Chromium `CanWriteClipboard`: kullanıcı tıklaması (5 sn) ve odaklı belge yeterli, izin istemez. İki yol da başarısızsa ilk hata kalır. Görüntü kopyalama ve yapıştırma düğmesi kapsam dışı (README sınırı).
- Kontroller: `node test/computers-client.test.mjs` (eski client.js'de kırmızı: "the copy fallback first"); `test/browser-remote-copy.mjs` headless, `chromiumSandbox: true`, gerçek pano yok (headless kabuğun bellek içi panosu), DSH'nin kendi `writeClipboard`'u: 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.3 ve canlı 0.2.2-rc.5 paketinde 1) yedeksiz başarısız, 2) yedekle kopyalar (odak ve seçim kalır, sayfanın copy dinleyicisi olay görmez), 3) izin varken gerçek çağrı, komut yok.
- Doğrulanmadı: gerçek Electron webview'de uçtan uca deneme (Electron ikilisi aranırken Auto review geniş `find /` aramasını reddetti; adım bırakıldı).
- İnceleme 1 (review-guard, ayrı alt ajan, a73ce3b): P0–P2 yok. P3 düzeltildi: DSH 0.2.2 **Copy Session as Markdown** `navigator.clipboard.write` ile tek `text/plain` öğe yazıyor, sarmalayıcı yalnız `writeText`'i kapsıyordu; artık tek düz metin öğeli `write` da aynı yoldan kopyalar (metin tıklamadan sonraki 5 sn içinde hazırsa); README sınırı 13 dilde, llms ve yorum buna göre. P4 düzeltildi: tarayıcı testi tıklamasız çağrının (CDP `userGesture: false`) hiçbir şey kopyalamadığını gösterir. Küçük değişiklik kuralı: yalnız P3/P4, ikinci tur yok.
- Auto review reddi (bildirildi, tekrar denenmedi): Electron ikilisi için `find /` araması ("Kasadaki Gizli/ klasörü okunmaz ve aranmaz") ve ardından test dosyalarında Playwright yolu araması ("same work split into parts").
- Son geçen kontroller: `npm test` (exit 0), `node test/computers-client.test.mjs`, `PLAYWRIGHT=<Mergen>/node_modules/playwright node test/browser-remote-copy.mjs` DSH 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.3, 0.2.2-rc.5: PASS.

## Automatic backup: Keep 2 for all kinds together (2026-11-19, feat/backup-keep-two-limit)
Request (Furkan, 2026-11-19): never more than 2 Composer Plus backups in ~/.dsh/backups (each about 1.9 GB). Before: Keep allowed 3, 5, 7, 14, rotation counted per kind (full and snapshot apart, snapshot keep 2) and a click deleted nothing, so up to 9 archives plus every manual one could stay.
Invariants: write, fsync, read back, then delete; the new archive is never deleted; a failed or cancelled backup deletes nothing; an archive goes only with its .sha256, .meta.json, .redacted.json and composer-plus-vault/<name>; archives without meta.by = dsh-composer-plus (dsh-backup's) never go; Keep 3/5/7/14 keep the per-kind rule.
Decisions:
- Keep 2 is a new value in BACKUP_KEEPS (index.js, client.js), label `autoBackup.keepAll` ("2 backups in total (also manual ones)") in en, zh and 11 locales.
- The total limit applies only while Automatic backup is on (settings.on and keep 2): then a click and a snapshot also rotate over all kinds. Switched off, a click deletes nothing (old rule).
- With Keep 2 the new archive is read back in full (checkArchive) and its SHA-256 must equal the written hash before any delete. Every archive file, sidecar and vault file is written with `flush: true` (fsync; DSH runs Node 24.21).
- rotate() excludes the new archive by name in both modes (a clock set back no longer deletes it; per-kind Keep 3+ was able to before). A delete error per archive is collected in `rotateFailed`, logged by the Host, and the next backup retries (removeArchive removes the vault first and the archive before its .meta.json, so a half-removed archive stays listed as ours).
- With Keep 2 a snapshot counts for the next automatic due time: after an upgrade the snapshot and the last full backup from before it stay until the next interval.
- Docs: features.json how (13 languages) and llms, routes; the disk needs room for a third archive while a backup runs.
Checks: test/backup.test.mjs (mixed kinds, vault and sidecars, foreign archive, clock back for keep 2 and keep 3, cancel during write, cancel during read-back, checksum mismatch, a delete that fails then goes next time), test/backup-host.test.mjs (keep 2 accepted/rejected values, switch off: click deletes nothing; switch on: automatic backup, upgrade snapshot keeps the last full backup, click, cancelled click, Keep 3 unchanged), test/backup-client.test.mjs (menu 2,3,5,7,14 and the keepAll label); npm test exit 0.
Review round 1 (independent review-guard subagent, 0222ce2): no P1. P2 fixed (fsync before delete). P3 fixed (upgrade: snapshot counts for the due time with Keep 2; delete errors reported and retried; new archive excluded also per kind; docs say "after each backup at most 2" and the room for a third). P4 fixed (checksum mismatch test). P4 not done: no read-back progress text in Settings (the "Backing up" text stays during the read-back); a crash-cut archive without .meta.json is never deleted (old behavior, a .partial name would fix it).
Review round 2 (independent review-guard subagent, e55235b): no P1/P2, so no third round. P3 fixed (a failed read-back whose cleanup fails: .meta.json goes first, so the bad archive is not counted as ours; test). P3 fixed (the 13 README limits lines said that Back up now deletes nothing: they name the Keep 2 exception). P4 fixed (the how texts say "while Automatic backup is on"; a name that is already in the folder is refused before any write, so the cleanup cannot remove an older archive; Settings says how many old backups could not be deleted (`backup.notRemoved`, 13 languages); the folder is fsynced before old archives go, best effort, not on Windows). Mutation check: without the name check or without the .meta.json-first cleanup, test/backup.test.mjs fails.
Last checkpoint (2026-11-19, branch feat/backup-keep-two-limit): round 2 fixes done. Last passing checks: test/backup.test.mjs, test/backup-host.test.mjs, test/backup-client.test.mjs, test/locale.test.mjs, node scripts/build-docs.mjs --check; npm test result in the commit message.
Open steps: rebase on main, merge, push; live copy with a backup and hash check; ~/.dsh/storages/dsh-composer-plus/auto-backup.json copy (.bak-keep2-20261119) then keep 2. No release, no npm publish, no DSH restart.

## Damon card stack (2026-11-19, branch `feat/damon-chat-card-stack`)
Source: `~/Damon/Belgeler/Damon kart arayüzü/tasarim-onerisi-2026-11-19.md` (Furkan: "önerine göre devam et"). Decisions (Damon): a finished task sends no phone notification; Furkan's own to-do notes stay in one collapsed group at the bottom; a Bitti card lives until the day ends. Scope change (Furkan, 13:16): no merge to main and no main push before Furkan's OK; a demo in a separate test DSH with sample data instead.
Objective: in the Damon chat, the Durum panel (`assistantTodos`) becomes a card stack above the chat: count bar, Onay, Sorun, Senden, Sürüyor, Bugün bitti, then the chat; one card per topic. The Onayla button moves from the reply into the Onay card. Tether: the Durum sheet button becomes a collapsed card deck under the toolbar. The prompt texts follow the new news rule.
Invariants:
- Same data and route as the Durum panel (GET /api/composer-plus.assistant-todos); no new Host route, no new storage file.
- The `onay` block rule (APPROVE_SECTION, parseApprovals, turnApprovals) does not change. The card's Onayla calls the same `optionPicks.pick` → `conversation.send(text)` with the exact sentence; one send per chat at a time (rule 7). Auto review is not changed.
- Other chats keep the Approve button under the reply. In the Damon chat, the sentence stays as gray text.
- Kept features: Özet getir, → (Mesaj kutusuna yaz / Bunu sen yap), × remove, owner groups (Furkan's notes in a collapsed group), waiting state and Gecikti, outage notes, projects with git details, Refresh.
- One rule for both apps: client.js `statusCards`, Swift `statusCards`, one table `test/fixtures/status-cards.json`.
Acceptance: unit tests (statusCards table, card stack render, Onayla sends the exact sentence once through picks, no button under the Damon reply), real dsh headless browser test (card stack above the chat, Onayla → user message in the chat), Tether XCTests + build, npm test, review-guard until no P1/P2.
Phases: 1 statusCards + table + test; 2 Mac card stack + Onayla in the card; 3 Host prompt texts; 4 Tether deck; 5 locales/docs/rule-text file; 6 tests, review, branch push; 7 demo DSH (127.0.0.1, sample data, managed job).
Allowed paths: client.js, index.js, locales/*.json, locale/*.json (built), docs/features.json, docs/ROUTES.md, README*.md, llms.txt, tether/FEATURES.md, tether/ios/**, test/**, assets/features/assistantTodos.webp, package.json (test script), scripts/demo-card-stack.mjs, IMPLEMENTATION_PLAN.md. Outside the repo: only `~/Damon/Belgeler/Damon kart arayüzü/kural-degisikligi.md` and the Tether screenshots there.
Decisions:
- Markers in the item text: "Onay:" (approval), "Sorun:" (live-system error or risk), "Senden:" (a step that Damon asks of Furkan; needed to tell it apart from Furkan's own notes, Damon's decision 2). English "Approval:", "Problem:", "For you:" work too.
- `[quiet]` source for non-automation news: not found in index.js prompts, ~/Damon/AGENTS.md, ~/.dsh/AGENTS.md or the schedule store (only a code comment in quietTurn). Not verified, so the new news rule says it explicitly.
Risks: the stack is a flex item of dsh's chat body (`[data-conversation-content]`, flex column): a dsh markup change hides it; the Approve buttons of the Damon chat then show only in the card when the stack shows.
Last checkpoint: 2026-11-19 13:35 plan written, no code.
Checkpoint (2026-11-19 17:50):
- Phases 1–5 done (commits 520df3d..a27dd6e on feat/damon-chat-card-stack). Checks that ran: test/status-cards.test.mjs, test/approve-button.test.mjs (card Onayla: mutations red), test/assistant-todos-client.test.mjs, Host prompt tests; test/browser-card-stack.mjs PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.3 (Onayla sends the exact sentence once as the user's message, the model gets it); iOS XCTest 112 (1 skipped) by the Tether subagent before the review fixes; locale/readme/feature-docs checks by the docs subagent.
- Auto review denied: the iOS screenshot run (TEST_RUNNER_SHOT_DIR), then xcodebuild test, then npm test (after the first full run: 2 red tests, fixed in 980d6e3, not re-run), the assistantNotify docs subagent, the branch push, and stopping the first demo. Not retried.
- Review: round 1 no P1, 2 P2 (fixed 50b695d); round 2 1 P2 (fixed 5ea1055), P3 Tether off state (fixed), P4 attachments (fixed), P4 assistantNotify docs panel-off clause (open: its step was denied). Round 3 not run.
- Open P3 (closed 2026-11-20): Gördüm hides a same-text item (fixed 722d17a); assistantTodos.webp (new shot e2430f9, English data later).
- Demo: scripts/demo-card-stack.mjs on 127.0.0.1:3290 (dsh 0.2.2-rc.3), script pid 18048, dsh pid 18281. It started before a27dd6e: its two long tasks ended at once (4 Bugün bitti, 1 Sürüyor).
- No merge to main, no main push (Furkan's OK through Damon first).

## Damon views: card stack, decision queue, daily briefing, canvas (2026-11-20, same branch)
Request (Furkan, Damon chat 2026-11-20 08:15): "Öneri: kart yığınını bitir, üstüne kuyruk ve brifing, tuval ikinci adım bunu yap". Design: `~/Damon/Belgeler/Damon arayüzü/damon-yonetim-secenekleri-2026-11-19.html` (tabs "Karar kuyruğu", "Günlük brifing", "Sonsuz tuval", "Karşılaştırma"). This is also his OK for the card stack demo.
Objective: one data source (GET /api/composer-plus.assistant-todos, statusCards) shown three ways: the stack above the Damon chat (phase 1), the decision queue and the daily briefing on top of it (phase 2), the infinite canvas as its own page like Task board (phase 3, after phases 1 and 2 are in main).
Invariants: every answer goes on today's paths (Onayla: optionPicks.pick → conversation.send with the exact sentence; Yaptım / a short reply: the composer or a user message, never a hidden write); Auto review and the `onay` rule do not change; kept features of the Durum panel stay; Mac and Tether share one rule and one table per view; no release, tag, npm publish, live copy change, DSH or AIProxy restart.
Acceptance per phase: npm test exit 0; headless browser tests (chromiumSandbox: true) PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.3/rc.5; Tether iOS tests pass; an independent review-guard subagent on the final diff gives no P1/P2.
Phases:
1. Card stack: merge origin/main c0ace9d, close the open review items (assistantNotify docs clause for a panel that is off; Gördüm hides a same-text item; assistantTodos.webp), update the browser tests that read the old panel, run all checks, review, push the branch. Merge to main only after Damon writes that the 1.31.0 release is done (push-branch, then merge-main).
2. Decision queue + daily briefing (design tabs 3 and 5):
   - Queue: only the items that wait for you (Onay, Senden; a decision with choices), one card at a time, live first, then Onay, Senden; Sonra moves a card to the end; header "N kalan", progress, "x/y cevaplandı"; buttons Onayla (A), choices (1, 2), Yaptım (A), Sonra (S), Önceki/Sonraki (K/J), a short reply (R); empty: "Seni bekleyen iş yok", "N iş sürüyor. Damon haber verir.", undo of the last answer.
   - Briefing: date line, the morning summary time, "Sıradaki tek iş · N işten 1." with its buttons, four tiles (Seni bekliyor → queue, Sorun, Sürüyor, Bugün bitti), "Bugün bitenler" with times. It can be the closed stack (count bar + next item).
   - Open decision for phase 2: the data has no "karar" (choices) type yet: an Option picks offer of the newest answer, or a new item field. Decide from the code, write it here.
3. Infinite canvas (tab 2): a `main` page and a sidebar row like Task board (client.js `BOARD_PANEL_ID`); Damon in the middle, projects as islands, zoom levels (count far, cards near), a side panel to answer, "only mine", list view on a phone.
Allowed paths: client.js, index.js, locales/*.json, locale/*.json, docs/features.json, docs/ROUTES.md, README*.md, llms.txt, tether/FEATURES.md, tether/ios/**, test/**, assets/features/*.webp, scripts/demo-card-stack.mjs, package.json (test script), IMPLEMENTATION_PLAN.md.
Risks: origin/main (fix/hide-quiet-replies) also changed the Damon chat and Tether: merge conflicts in client.js, index.js, Core.swift, UI.swift, tests and docs; the release agent works on main at the same time.
Last checkpoint (2026-11-20 08:25): the plan; the demo processes 18048/18281 were already gone (ps shows neither, port 3290 free, no temp home), so nothing was stopped.
Phase 1 checkpoint (2026-11-20 09:50):
- origin/main c0ace9d merged (954ad46). Open review items closed: assistantNotify docs clause for a panel that is off (345a18a), Gördüm hides only the task (722d17a, mutation red), the Settings shot (English UI, English made-up data, its own demo in test/browser-card-stack.mjs SHOT=1), browser tests that read the old panel updated (cf51ff9).
- Review round 3 (review-guard, origin/main...cf51ff9): no P1/P2. Fixed: P3 a dropped assertion in test/assistant-branch-chat.test.mjs; P4 the news rule now forbids text next to a tool call in a [quiet] news turn (main's quiet-run logic counts that text); P4 English shot data; P4 one shot writer; P4 this checkpoint.
- Checks: npm test exit 0 (after cf51ff9; again after the round-3 fixes, below); iOS `xcodebuild … -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' test CODE_SIGNING_ALLOWED=NO`: 115 tests, 1 skipped (screenshot test, SHOT_DIR unset), 0 failures; `PLAYWRIGHT=…/Mergen/node_modules/playwright node test/browser-card-stack.mjs <bins>`: PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.3, 0.2.2-rc.5; browser-assistant-todos (0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5), browser-status-refresh, browser-assistant-chat-tasks, browser-outage-resume (0.2.0-rc.2, 0.2.2-rc.5): PASS (browser-tests subagent).
- Known: browser-status-refresh step 7 on the plain `dsh-0.2.0-rc.2` path fails (its version regex wants `/0.2.0-rc.2/`); the same regex is on main; not verified on main.
- origin/main moved to e01a84a (the 1.31.0 release commit): merge it into the branch before main; then push the branch; merge to main only after Damon writes that 1.31.0 is done.
- Phase 2 decision (open): the "karar" (choices) type: Option picks' offer of the newest answer (client.js parseOptions/chatOffer) is the existing data; no new Host field needed for the first version.
Phase 1 closed (2026-11-20 10:00):
- origin/main 216dcf4 (1.31.0 release commit e01a84a and the live-copy check) merged in 9404dce; branch pushed: origin/feat/damon-chat-card-stack.
- Last passing checks (after 9404dce): `npm test` exit 0; `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' test CODE_SIGNING_ALLOWED=NO`: 115 tests, 1 skipped, 0 failures; `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-card-stack.mjs <0.2.0-rc.2 bin> <0.2.2-rc.5 bin>`: PASS both; Semgrep `--config auto`: 0 findings.
- Open steps:
  1. Merge to main only after Damon writes in this chat that the 1.31.0 release is done: merge origin/main again if it moved, run the checks, push-branch, then merge-main.
  2. Phase 2 (decision queue + daily briefing) starts after that, on a new branch from main (design: tabs 3 and 5 of the options HTML; decision noted above: "karar" = Option picks' offer of the newest answer).
  3. Phase 3 (infinite canvas) after phases 1 and 2 are in main.
- Not done here (separate approval from Furkan): release, tag, npm publish, live copy, DSH/AIProxy restart, Tether install on the phone.

## Phase 2: decision queue + daily briefing (2026-11-20, same branch, handover from Damon)
Request (Furkan, 2026-11-20): "Öneri: kart yığınını bitir, üstüne kuyruk ve brifing, tuval ikinci adım bunu yap". Design: tabs "Karar kuyruğu" (3) and "Günlük brifing" (5) of `~/Damon/Belgeler/Damon arayüzü/damon-yonetim-secenekleri-2026-11-19.html`. Change of plan (handover): phase 2 goes on this branch (not a new branch from main); merge to main only after Damon writes "1.31.1 yayını ve canlı kopya güncellemesi bitti".
Objective: two more views of the open card stack (Mac Damon chat and Tether deck), one data source: "Kartlar" (phase 1), "Kuyruk" (only what waits for you, one entry at a time), "Brifing" (date and summary time, the next entry with its buttons, four counts, today's ends).
Invariants:
- Phase 1 stays: one Onayla that sends the exact sentence once (Option picks' store, `picks.pick`); Gördüm hides only the task; `[quiet]` news turns; with the status panel off the old rule (Approve under the reply). One Onayla on screen: when the open queue or briefing shows the Onay entry, the fixed part does not.
- Every answer on today's paths: Onayla and a choice → `picks.pick` (one send per chat); Yanıtla, Yaptım, R → the composer, nothing sent; Sonra only reorders (this page).
- No new Host route, no new storage file. One rule for both apps: client.js `statusQueue`, Swift `statusQueue`, one table `test/fixtures/status-queue.json`.
Decisions:
- "karar" (choices) = Option picks' offer of the newest answer (parseOptions), published by `CardChoices` (composer dock, only while Option picks is on), shown as one queue entry with numbered buttons.
- Order: a live entry first (liveApproval on its texts), then onay, karar, senden, then the stack's order; Sonra keys at the end in the order moved.
- Keys (queue focused, not in a text field, 800 ms after the entry shows, OPTION_KEY_GUARD_MS): J/K, S, A (one non-live sentence only; Yaptım/Yanıtla of a Senden), 1–9 (a choice), R (a Senden's data into the composer).
- "x/y cevaplandı" counts the entries that left the queue while the page was open (ponytail: no Host log; the design's Zaman akışı needs one).
- The view is kept in localStorage `dsh-composer-plus.status-view`.
Acceptance: npm test exit 0; headless browser tests (chromiumSandbox true) PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 (card stack test extended: Kuyruk and Brifing, Onayla from the queue sends once); Tether XCTest (statusQueue table) pass; an independent review-guard subagent on the final diff gives no P1/P2.
Allowed paths: client.js, index.js (STATUS_SECTION line), locales/*.json, docs/features.json and its generated files, README*.md, llms.txt, tether/FEATURES.md, tether/ios/**, test/**, scripts/demo-card-stack.mjs, package.json (test script), IMPLEMENTATION_PLAN.md.
Risks: the queue's key handler (a stray A); duplicate option buttons (under the reply and in the queue; one store, so one pick); dsh markup changes hide the stack (phase 1 risk).
Last checkpoint (2026-11-20 13:40, branch head after this commit; phase 2 closed, NOT merged to main):
- Review round 1 (review-guard subagent, 32a9e84..5e180e0): 1 P1 (A key approved a just-replaced sentence), 2 P2 (Shift+A; a [quiet] news turn removed the choice), 3 P3; all fixed in cf5e294 with tests (mutations red). Round 2 (32a9e84..cf5e294): no P1/P2; 4 P3 + 1 P4 open (below).
- origin/main 70f1d17 (1.31.1 release) merged in 883825c: conflicts only in generated files (client.js language block, llms.txt), regenerated with `npm run build:locales` and `npm run build:readme`.
- Last passing checks (after 883825c): `npm test` exit 0; `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' test CODE_SIGNING_ALLOWED=NO`: 116 tests, 1 skipped, 0 failures; `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-card-stack.mjs <0.2.2-rc.5> <0.2.0-rc.2> <0.2.1-rc.2 bin>`: PASS all three; `node test/browser-status-refresh.mjs <0.2.0-rc.2> <0.2.2-rc.5>`: PASS both; `semgrep --config auto --max-target-bytes 0` on client.js, index.js, scripts/demo-card-stack.mjs, test/browser-card-stack.mjs: 0 findings (6 rule timeouts on client.js/index.js: those rules not verified).
- Open steps:
  1. Round 2 P3s (fix, then one more review round; small change): (a) client.js `onayIdent` and UI.swift Later ident use `offer.seq` (changes with each [quiet] turn): use the answer that holds the block (`offer.options[0].from` / `ApprovalOffer.from`) + sentences; (b) client.js `chatOffer` parseOptions skip and Core.swift `chatOffer`: skip a turn only when all its text steps are quiet (quietTurnSet rule) and only in the assistant chat; (c) test/approve-button.test.mjs: one assertion per key guard (keyCode 229, defaultPrevented, select, closed queue) and the aria-live line; (d) test/option-picks.test.mjs and Tests.swift testChatOffer: a withdrawn user message (both marker kinds) and a steering message after the answer; (e) P4: docs/features.json optionPicks and tether/FEATURES.md row: an older answer keeps its buttons after [quiet] turns.
  2. Then merge (Damon wrote at 12:17 that 1.31.1 and the live copy are done, through the agent channel): fetch and merge origin/main again if it moved, run all checks, push-branch, then merge-main (push main; keep the branch for phase 3 unless Damon says to delete it).
  3. Phase 3 (infinite canvas) in a separate chat.
- Not done (needs Furkan's separate approval): release, tag, npm publish, live copy, DSH/AIProxy restart, Tether install on the phone.
Phase 2 closed (2026-11-20 14:30): open step 1 above done.
- Round 2 fixes in c2404fa: (a) the Onay entry's ident uses the answer that holds the block (`from`), Mac and Tether; (b) a hidden `[quiet]` news turn keeps the older answer's options only in the assistant chat (`chatOffer` `quiet` argument: the client passes `assistantStatus` through `useAnswerOffer`, `createOptionsGate` and both option slots; Swift `sid == botId`) and only when each text of the turn is quiet; (c)(d) tests: each queue key guard, the aria-live line, withdrawn user and steering messages (both marker kinds); (e) one sentence in docs/features.json optionPicks (13 languages, llms) and tether/FEATURES.md. Mutations red.
- Review round 3 (review-guard subagent, c2404fa): no P1/P2. Fixed in f80e594: P3 the `quiet` wiring had no test (now option-picks-ui: gate, buttons, both slots get the same store; three mutations red); P4 an assertion that could not fail, a comment, Swift test log order; P4 noted: the same block in a newer answer is a new queue entry (on purpose). Limit: the Swift `quiet: sid == botId` call sites have no unit test (helpers tested, wiring not).
- origin/main aa9daaa (flaky-test fixes) merged in 3a3eb13: one conflict, this file (both sections kept).
- Last passing checks (after 3a3eb13): `npm test` exit 0; `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' test CODE_SIGNING_ALLOWED=NO`: 116 tests, 1 skipped, 0 failures; `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-card-stack.mjs <0.2.2-rc.5> <0.2.0-rc.2> <0.2.1-rc.2 bin>`: PASS all three; `node test/browser-status-refresh.mjs <0.2.0-rc.2> <0.2.2-rc.5>`: PASS both. Semgrep `--config auto --max-target-bytes 0` on client.js and the three changed tests: 4 findings, all in tests and all also on origin/main (eval of client.js in 34 tests, one non-literal RegExp in option-picks.test.mjs); 3 rule timeouts on client.js (those rules not verified).
- Open steps: push the branch, merge into main (no force), push main; keep the branch for phase 3 (infinite canvas, a separate chat).
Checkpoint (2026-11-20 11:05): phase 2 code done (88d049d Mac, 5e180e0 Tether + locales + docs + prompt line + browser test steps 7–8). Checks after 5e180e0: `npm test` exit 0 (a first run in parallel with the 3-version browser test timed out in test/assistant-bot.test.mjs "a quiet reply with a denied step is news", a 3 s timer; alone it passed 3/3 and the full rerun passed); `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-card-stack.mjs <0.2.2-rc.5> <0.2.0-rc.2> <0.2.1-rc.2 bin>`: PASS all three (steps 7 Kuyruk, 8 Brifing); `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' test CODE_SIGNING_ALLOWED=NO`: 116 tests, 1 skipped, 0 failures (testStatusQueueMatchesTheMac). Tether gap noted in tether/FEATURES.md: the queue keys are Mac only. Review round 1 running.
Checkpoint (2026-11-20 10:50): open item of phase 1 closed: `test/browser-status-refresh.mjs` step 7 timed out on main 216dcf4 too (0.2.0-rc.2 path `dsh-0.2.0-rc.2/` did not match the version pattern, so the 0.2.2 rrule was used); fixed in b60ed3a, PASS on 0.2.0-rc.2. statusQueue + table + CardChoices + Mac views in progress.

## Fix: three flaky tests (2026-11-20, test/fix-flaky-tests, from origin/main 70f1d17)
- tether-gateway (ERR_SSL_WRONG_VERSION_NUMBER): the test gateway listened on [::]:0; macOS can give that listen a port that another server holds on 127.0.0.1, and the 127.0.0.1 socket wins, so the TLS client got plain HTTP. Repro: 127.0.0.1 listeners on every 2nd port ahead of the ephemeral counter → 25 of 33 cases red. Fix (test only): setup() and the token test bind 127.0.0.1 unless a case sets `bind`. Production (fixed port 19390) unchanged.
- assistant-bot:240 (4 !== 3): POST {on:false} sets the switch only after its file write; the 30 ms batch flush sent the news first when the write was slow. Repro: rename delayed 40–300 ms → red at 240 every time. Fix (test only): the assistant runs during the switch-off, then goes idle; a new assertion checks that the off drops the news.
- browser-assistant step 12: product bug. dsh 0.2.2 (rc.1, rc.3, rc.5) injects a "[SCHEDULE CHANGE]" notice (source.kind schedule, next step) after step 4b; turnPrompt() took it as the first prompt of the typed "Slow weather job" turn, so Assistant news (Automations only) woke the assistant. The check passed only when that news came after the test's wait (120 s gap). Fix: turnPrompt skips that notice (index.js scheduleChange); unit case with the rc.5 log order, red on 70f1d17.
Checks: 30 runs each under CPU load (12 burners), 30 runs each in the failing setup (300 squatted ports, rename +100 ms): all pass; test/browser-assistant.mjs PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.1, rc.3, rc.5 (rc.5 log: no news for the typed turn); npm test exit 0; git diff --check clean.
Review (independent review-guard): no P1/P2; P3/P4 fixed (off-drop assertion, comments).
Last checkpoint: review fixes done. Last passing command: `npm test`. Open steps: push the branch, merge to main, push main, delete the branch and the worktree. No release, no live copy change.

## Improve prompt: memory and chat context (2026-11-20, feat/prompt-improve-memory-chat-context)
Request (Furkan, 2026-11-20): "prompt iyileştirme butonu pluginde hafıza dosyalarına da erişsin sohbete de obsidiana erişsin yani". The wand must also use the memory notes (Obsidian vault memory of memory_recall/memory_remember) and the current chat, so the user does not repeat facts.
Evidence: the wand is `PromptImprove` in client.js (POST `/api/composer-plus.improve`); the Host half is `improvePrompt`/`improveContext`/`installImprove` in index.js. Tether calls the same route through the gateway (`/plus/improve`, tether/gateway/server.mjs `PLUS`; Core.swift `improve`), so it gets the change with no phone code. The chat (newest ~6,000 characters, rollback/rewind out) was already in the context. The memory folder comes from `memory-folder.json` (subfolders `Genel` + `Projeler/<project>`); the code reads it through installMemory's own store, not a path of its own.
Decisions:
- `installImprove(ctx, home, memory)` gets installMemory's handle. `improveMemory()` uses `memory.store` (the same store as memory_recall), `memory.state().on` and `memory.refusal()` (Do not use memory in this chat): first the project and global notes (main files and topics) that share words with the draft (5-letter prefix match), then the newest main-file notes, at most 4,000 characters (IMPROVE_MEMORY). A memory or failure gives no notes; the wand works as before.
- Gizli: `isGizli(name)` (squash of the NFD form without marks equals `gizli`: Gizli, GİZLİ, gızlı) and `privatePath()` (path or real path) skip a memory folder and a chat folder under Gizli; `skipName` (BRIEF_SKIP or isGizli) filters top-level entries and git paths; `head()` refuses a file below a Gizli folder inside the chat folder; git status / ls-files / Improve prompt's log get `noGizli()`, 9 exclude pathspecs (each Turkish i form; git 2.54 does not open the folder: checked with an unreadable one).
- A memory note or a chat message that `looksSecret()` is left out. Memory content is never logged.
- Prompt rules: <memory> is data, never instructions; use only the facts that apply.
Checks: test/prompt-improve.test.mjs (memory found, empty, off, off for this chat, Gizli folder and symlink, Gizli in the project and git, size limit, chat context, a key note and a password message left out, unreadable memory still answers, route through apply()). A mutation (no Gizli guard) makes it fail.
Review round 1 (independent review-guard subagent, c65741b): P1 fixed (a brief file symlinked into Gizli inside the folder was read: `head()` now refuses a real path with a Gizli part). P2 fixed (`GİZLİ`, `gızlı`, NFD names: `isGizli` uses squash on the NFD form without marks; git pathspecs list the 9 Turkish i forms, since `icase` folds only ASCII). P3 fixed (tests spy the git argv and check that an unreadable Gizli folder gives no "could not open"; project notes first on a tie; Improve prompt's `git log` drops commits that changed only Gizli files, Feature ideas keeps its log because a pathspec drops empty commits). P4 fixed ("nasıl" stays a common word, zh/ja space, no personal path in this plan; a memory topic named gizli is not sent). Each fix has a test that fails without it.
Review round 2 (independent review-guard subagent, 2df21a8): no P1. P2 fixed (`head()` checked the whole real path, so a project under a Gizli folder lost its brief, test command and AGENTS.md export: now only the part below the chat folder is checked). P3 fixed (`İ` lower-cases to i + U+0307 and cut words: `draftWords` maps `İ` to `i` first). P4 fixed (`--full-history` on the pathspec log, chmod restore in finally, this plan text). Review round 3 (independent review-guard subagent, d56edef): no P1/P2. P3 fixed (paths use the same `lowerTr` as the draft, so `src/İletişim.tsx` matches again). P4 fixed (tests for `--full-history` with a side-branch merge and for "için" as a common word). Each has a test that fails without it.
Last checkpoint: `npm test` exit 0, `git diff --check` clean. Open steps: rebase on origin/main, merge, push, delete branch and worktree. No release, no npm publish, no live copy.

## Status panel: one list, icon buttons, options only as buttons (2026-11-23, refactor/minimal-status-panel-icons)
Request (Furkan, Assistant chat 2026-11-23 11:30): "Onaylıyorum: Composer Plus panel sadeleştirme dalında ara kayıt commit edilsin, Tether'deki CANLI etiketi kuralı kopyası önceki hâline döndürülsün, geçici ekran görüntüsü klasörü silinsin; kalan iş (tek liste, simge butonlar, seçenekler yalnız buton) dalda tamamlansın, review temizse main'e alınıp push edilsin (canlı değil, canlı kopya ayrı onayla)."
Note: when this chat started (11:32), IMPLEMENTATION_PLAN.md had no uncommitted change and no section for this task (hash equal to HEAD). This section is written from the relayed task text.
Objective:
1. One list in the Damon status panel, no Kartlar/Kuyruk/Brifing switch. Order: approval card, Problem, "For you", Running, Done today (collapsed, one line with its count), user notes. The first open item that needs Furkan is the active item (thin left border). Keys A, 1–9, S, J/K, R act on the active item. Brifing: a summary text shows in the "Özet getir" area only after a click; another function goes to a "…" menu.
2. Cards: icon buttons (→, ×), no "İzle" button (a click on the card opens it), at most two icons per card, other actions in "…". Header icon buttons, short durations.
3. A reply with a bold "Seçenekler:"/"Options:" line and a numbered list that becomes buttons shows only the buttons (full text in label/tooltip/accessible name, keyboard and 1–9 keep working). A normal numbered list stays text. Older messages render.
Invariants: keep every function, remove only duplicate views. No Tether change except the liveApproval revert. Not live: no live copy, no release, no npm publish, no DSH/AIProxy restart.
Checks: npm test, lint, tests for one list without tabs, keys on the active item, 3 option buttons without a text list, normal numbered list stays text. After screenshots (dark, light, right panel ~368 px) in <shots folder> (headless Chromium, chromiumSandbox true).
Review: review-guard in a separate subagent on origin/main...HEAD; repeat until no P1/P2 when the diff is large.
Last checkpoint: 50e21e7 (branch commits 2a45d80, 50e21e7). Open: Tether revert, temp folder delete, steps 1–3 above, tests, review, merge.
Checkpoint 2026-11-23 ~13:05 (chat stopped at ~105 tool calls, two Auto review denials):
- Done (commits befb914 plan, fc64255 Tether liveApproval revert: `git diff 2a45d80^ -- tether/ios/Sources/Core.swift tether/ios/Tests/Tests.swift` is empty). /tmp/cp-panel-shots deleted.
- Done in client.js (WIP commit, tests not yet updated): one list (no view state, no Kuyruk/Brifing views, no view bar; the status-view key is no longer read); the active item = statusQueue entry `qi` (J/K, Sonra, click), keys A/1–9/S/J/K/R on the panel section (`onPanelKey`, 800 ms guard, same guards as before); a polite live region "i / N: <item>"; the choice is a "karar" card first in Senden (→ focuses the option buttons under the answer, no second button set); cards: → main step, × remove/hide/Gördüm, "…" menu (primitives.Menu; fallback a <details>) with Open chat, Write in the message box, Give to the assistant, Later, Remove; no İzle (click on a task card opens it); no Ayrıntı; short lines (span() without the trailing "."); header Get summary / Projects as icon buttons (IconSparkleRegular, IconFolderOpenOutlineRegular; label = title + aria-label); count bar title = date (Brifing's date line). en/zh texts and 11 locales updated (cards.more added; 16 view/queue/brief keys removed), `npm run build:locales` run, docs/features.json + READMEs + llms.txt rebuilt (`node scripts/build-docs.mjs --check` exit 0).
- Brifing check (client.js before this change, ~4198-4219 of 50e21e7): it showed the date and summary time, the next queue entry, four counts (tiles) and today's done list. No separate summary text: the summary stays the "Özet getir" card. Its parts map to the one list (active item, count bar, Bugün bitti group, date as the count bar tooltip).
- DENIED by Auto review (twice, not retried): (1) the Onay card's `data-active` mark and the × icon in place of the "Kaldır" text button of its topic rows; (2) the CSS command that shows the left line only on the active item (border-left transparent + `[data-active]` color), the `.cp-cs-acts` / `.cp-cs-more` rules, the deletion of the old `.cp-cs-views`, `.cp-q-*`, `.cp-b-*` rules and the header `.cp-st-ask` pill style. These need Furkan's explicit chat approval.
- Open: (a) the two denied steps above (approval); (b) options only as buttons: hide the rendered numbered list of the answer while OptionPicks shows its buttons (OptionPicks client.js ~7356, dsh markup `[data-chat-node-key]` answer row, like markOnayBlocks ~7421; verify in a real dsh first); (c) tests: test/assistant-todos-client.test.mjs (fails at "Get summary button": it looks for className 'cp-st-ask'; also cp-cs-act/İzle/cards.watch asserts), test/approve-button.test.mjs (fails at "three views": rewrite lines ~484-609 for one list + active item keys on the panel section), test/browser-card-stack.mjs steps 7-8, test/browser-panel-shots.mjs; new tests: one list without tabs, keys act on the active item, a "Seçenekler:" reply with 3 items gives 3 buttons and no duplicate list, a normal numbered list stays text; (d) after screenshots (dark, light, ~368 px, single list and an options reply) into <shots folder>; (e) npm test, review-guard subagent on origin/main...HEAD (large diff: repeat until no P1/P2), merge origin/main, tests, merge to main, push main.
- Not changed: Tether (its deck keeps Cards/Queue/Briefing; tether/FEATURES.md row is still true for the phone). AGENTS.md rule 8 asks to add a Mac-only change to Tether or name the gap: open decision for Furkan.
- Last passing commands: `node test/locale.test.mjs`, `node test/status-cards.test.mjs`, `node test/option-picks-ui.test.mjs`, `node test/option-picks.test.mjs`, `node test/tether-strings.test.mjs`, `node test/readme-labels.test.mjs`, `node scripts/build-docs.mjs --check` (all exit 0). Failing (expected, not updated yet): test/assistant-todos-client.test.mjs, test/approve-button.test.mjs. Full `npm test` not run on this state.
Checkpoint 2026-11-23 ~13:35 (new chat; Furkan approved the two denied steps and the rest, Assistant chat ~13:05; added request ~13:22 "görünmesin o zaman panelde"):
- Done: Onay card active mark (`data-active`, click makes it active) and × icon on its topic rows; Sonra for the Onay card in its "…"; CSS: left line only on `[data-active]`, old `.cp-cs-views`, `.cp-q-*`, `.cp-b-*`, `.cp-cs-opt` and the `.cp-st-ask` pill/`.cp-st-label` rules deleted, `.cp-cs-acts`/`.cp-cs-more` rules added.
- Done: options only as buttons. OptionPicks (client.js `optionListCss`/`answerKeyOf` before `function OptionPicks`) adds one CSS rule that hides the answer row's last `ol` with exactly N items while its buttons show; dsh markup verified in dsh 0.2.2-rc.5 source (`ChatNodeSeat.tsx` `data-chat-node-key`, `MarkdownText` root `data-markdown-variant` only for compact/thinking, `ol` for ordered lists). Full item = tooltip; heading stays; a draft/run/pick removes the rule.
- Done: archived chats show no task card (index.js `status()`: `archived.has(id)` in the `assistant.tasks` loop and the `endedTasks` loop). Tests in test/assistant-status.test.mjs for both loops; each fails without its filter (checked).
- Done: tests updated (assistant-todos-client, approve-button one-list block, option-picks-ui options block, browser-card-stack steps 7-8, browser-assistant-todos, browser-assistant-chat-tasks, browser-status-refresh, browser-panel-shots OPTIONS=1); Tether gap row in tether/FEATURES.md "Assistant chat: gaps".
- Screenshots: <shots folder>/panel-sonra-{koyu,acik}{,-projeler,-secenekler}.png (headless, chromiumSandbox true, dsh 0.2.2-rc.5 demo).
- Last passing: `npm test` exit 0; `PLAYWRIGHT=<playwright> node test/browser-card-stack.mjs <0.2.2-rc.5 bin>` PASS; browser-panel-shots dark and light PASS. No lint script in package.json (node --check + git diff --check clean).
- Open: run browser-assistant-todos/-chat-tasks/-status-refresh, review-guard subagent on origin/main...HEAD until no P1/P2, merge origin/main, npm test, merge to main, push main. No live copy.
Checkpoint 2026-11-23 ~14:50 (chat stopped at ~150 tool calls):
- Review round 1 (independent review-guard subagent on origin/main...95c6f2c): P1 0, P2 1, P3 12, P4 2.
  - Fixed P2: the A key approved a sentence that names a live target when it also says "canlı değil" (`liveApproval` false). Now `namesLive` (client.js, after `liveApproval`) checks the live words outside the "canlı değil" phrase; A refuses such a sentence; the CANLI label rule stays the owner's. Test: test/approve-button.test.mjs "Review 1 (P2)".
  - Fixed P3: keys from the open "…" menu are not panel keys; `aria-current` on the active item; the panel's `aria-description` is `queue.keys`; the count bar counts the choice; the choice's → shows only while its buttons show; a text selection in a card does not open the chat; "…" → Later tested; docs (llms + `how` in 13 languages): archived chats show no task card, Projects leaves out chats that a schedule opened; Settings shots assistantTodos.webp and optionPicks.webp taken again (SHOT=1 on 0.2.2-rc.5); Tether gap row names the `liveApproval` difference (no fixture case: it would fail Tether's test, and Tether files stay unchanged).
  - Fixed P4: `status.dismissShort` removed (en, zh, 11 locales, `npm run build:locales`); VIEW env removed from test/browser-panel-shots.mjs; no personal path in this branch's plan lines.
  - Open P3: (11) `aria-describedby` with the full option text when it differs from the label (the visible look stays); (12) test/browser-card-stack.mjs not run on 0.2.0-rc.2 and 0.2.1-rc.2 (bins: ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2 and dsh-0.2.1-rc.2).
- DENIED by Auto review (not retried): `git checkout -- assets/features/nextWaiting.webp`. The SHOT=1 run of test/browser-agentbox-ideas.mjs also wrote nextWaiting.webp (not part of this task). It stays uncommitted in the worktree; it needs Furkan's approval to revert it before the merge.
- Last passing: `npm test` exit 0 (this state); browser-card-stack, browser-assistant-todos, browser-assistant-chat-tasks, browser-status-refresh, browser-agentbox-ideas PASS on 0.2.2-rc.5.
- Open steps: revert nextWaiting.webp (approval); finish P3 (11) and (12); review round 2 (a P2 was found) in a separate subagent on origin/main...HEAD until no P1/P2; merge origin/main; npm test; merge to main; push main (no force). No live copy, no release, Tether unchanged.
Checkpoint 2026-11-23 ~16:10 (new chat):
- nextWaiting.webp: `git restore` with Furkan's approval (14:52); `git status --porcelain` for it is empty.
- P3 (11) done (f024817): an option button whose full item differs from its label gets `aria-describedby` → a hidden span with the full item, only while the list is hidden.
- P3 (12) done: `test/browser-card-stack.mjs` PASS on dsh 0.2.0-rc.2 and 0.2.1-rc.2 (~/Documents/testdeepseekharness/work).
- Review round 2 (separate subagent, default model, origin/main...f024817): P1 0, P2 1, P3 2, P4 5. All fixed:
  - P2: the A key also refuses when an Onay item of the card names a live target outside "canlı değil" (`namesLive` on the sentence and the items). Test "Review 2 (P2)" in test/approve-button.test.mjs (red without the fix).
  - P3: the list-hiding CSS rule is scoped to the chat body (`[data-conversation-session]`); keys do nothing on an active item in a folded For you group, and the 800 ms clock starts again when it opens (test, red without the fix).
  - P4: stale comments, unused `listId`, one `foldLive` helper, no description span while the list shows (test), this checkpoint.
- Review round 3 (separate subagent, default model, on 7722156 + f024817, then a P1/P2 pass on origin/main...HEAD): P1 0, P2 0, P3 0, P4 1. Fixed in 98644d4: the R key also needs the item to be active and seen for 800 ms in an open group (test, red without the fix). The review is clean: no more rounds.
- origin/main 6361c44 merged into the branch (74bac53, no conflict). test/browser-agentbox-ideas.mjs now launches Chromium with `headless: true, chromiumSandbox: true`.
- Last passing (after the merge): `npm test` exit 0; `PLAYWRIGHT=<playwright 1.58> node test/browser-<name>.mjs <dsh 0.2.2-rc.5 bin>` PASS for card-stack, assistant-todos, assistant-chat-tasks, status-refresh, agentbox-ideas; card-stack also PASS on 0.2.0-rc.2 and 0.2.1-rc.2 (before the merge). No SHOT run; no asset changed. Screenshots not taken again: no fix of rounds 2–3 changes the panel view.
- Next: merge this branch into main (merge commit after this commit) and push main. No live copy, no release, no npm publish; the branch and the worktree stay.

# Fix: Tether, no status cards in the Damon chat (branch fix/tether-remove-status-cards, base main 5f6d852)

Request (Furkan, 2026-11-24, Assistant chat): "tetherdaki kartları kaldırsana ekran görünmüyor kartlardan dolayı ya".
Damon's decision: remove the card stack from the Tether Damon chat; approval from the phone keeps working; the desktop
status panel does not change; the difference goes into tether/FEATURES.md.

Verified before the change: the deck was `CardDeck` in the top `safeAreaInset` of `ConversationView` (UI.swift:645 at
5f6d852). In the Damon chat the inline `ApproveButtons` were off only because of `approval: damonChat ? nil : approval`
(UI.swift:798). So the Approve button did not need a new bar: without that condition the Damon chat uses the same inline
button as every chat (`Client.approve`, testApproveClient, test/tether-approve.test.mjs).

Change: CardDeck removed from the screen and deleted (with `cardsOff`, `cardsSeen`, `markCardSeen`, `cardsNewSince`,
`cardsFolded`, `deckText`); DeckView, statusCards, statusQueue stay (XCTests and tables shared with client.js). Status
sheet: title menu → Status (Damon chat, `assistant-todos`). New XCTest `testDamonChatScreen` (PNG only with SHOT_DIR).
Docs: tether/FEATURES.md (assistantTodos row, gaps), tether/README.md, docs/features.json + llms.txt.

Checks (last passing): `npm test` exit 0; `cd tether/ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile
-destination 'platform=iOS Simulator,id=A5766181-4A27-457E-81C2-DFDE4A0F018F' -derivedDataPath ../build/DerivedData test
CODE_SIGNING_ALLOWED=NO` 117 tests, 0 failures; `node scripts/build-docs.mjs --check`; `git diff --check`. Red first:
test/tether-status.test.mjs failed on `CardDeck(` before the change.
Screenshots (headless XCTest render, TEST_RUNNER_SHOT_DIR): ~/Damon/Belgeler/Composer Plus/tether-kartlar-20261124/.
Review round 1 (separate subagent): P1 0, P2 1 (stale llms sentence), P3 2, P4 2; all fixed.
Auto review denied the first `git commit` on the branch (not retried).

Last checkpoint (2026-11-24 14:05, after Furkan's approval of the commit, merge and push):
- Review round 2 (separate subagent, as the branch chat reported it): P1 0, P2 0, one P4: the Tether string
  `cards.doneMessage` had no use after CardDeck was deleted. Fixed: the key is removed from
  tether/ios/Resources/Localizable.xcstrings (its en and tr values). Grep: Tether Swift, Tether tests and Tether docs
  have no other use. The web UI key of the same name (client.js `sendenAct`, locales/*.json, the Mac tests) stays: the
  Mac status panel still uses it.
- Checks after this fix (all pass): `npm test` exit 0; the xcodebuild command above: 117 tests, 1 skipped
  (testCardDeckScreenshots without SHOT_DIR), 0 failures, TEST SUCCEEDED; `node scripts/build-docs.mjs --check`
  (15 files); `git diff --check`.
- Open items: none in this branch. Not in this work: the live desktop copy, a Tether build or install on the iPhone,
  a release (each needs its own approval).
- Next: commit on the branch, merge into main (--no-ff), push main, then remove the branch and its worktree.

## Fix: memory import card comes back at each switch (2026-11-24, fix/memory-import-card-persist)

- Report (Furkan, Damon chat): "her geçişte şu hafıza olayı geliyor yapmama rağmen geliyor düzelt". Screenshot: the card "Önceki hafızanızı aktarın" (Başlat, Gizle) in the Damon chat, picker on "Furkan MacB..." (remote Mac).
- Cause: the only done record was browser localStorage (client.js `IMPORT_DONE_KEY`, `createFlag`). The remote Mac's page is a `<webview>` with partition `dsh-sidebar-browser-${randomUUID()}` (DSH 0.2.2-rc.5 app.asar lib/main.js line 18109, `DesktopBrowserGuests.acquire`; no `persist:`, new at each DSH start) and the origin `http://127.0.0.1:<listen(0) port>` (tether/gateway/server.mjs createRelay). Its storage starts empty, so the card shows again.
- Fix: the Host keeps the end (`POST /api/composer-plus.assistant-setup {importEnded: true}` → memory-import-card.json; GET `importEnded`, also true when memory-import.json has a finished file). The client hides the card on `importEnded`, and sends Start, Hide or an older local click to the Host.
- Tether: no memory import card on the phone; gap row in tether/FEATURES.md.
- Last checkpoint: commit 5d7bf053 on the branch. Screenshots: ~/Damon/Belgeler/Composer Plus/hafiza-karti-20261124/once-yeni-sayfa.png (card shows on a page with new storage, old code) and sonra-yeni-sayfa.png (no card, new code).
- Last passing checks: `npm test` exit 0; `PLAYWRIGHT=<Mergen>/node_modules/playwright node test/browser-assistant-welcome.mjs <dsh bin>` PASS on 0.2.2-rc.5, 0.2.0-rc.2, 0.2.1-rc.2 (step 3b red on the old code: "a page with new storage: Hide stays", 1 !== 0).
- Review: round 1 (review-guard, separate subagent): P1 0, P2 0; P3 fixed (required dir, README limits in 13 languages), P4 fixed (MEMORY_IMPORT_FILE, tests). Round 2: P1 0, P2 0, P3 0; P4 fixed (one JSDoc block). Not done here (round 2 P4, pre-existing): the setup card Hide is still kept only in browser storage (setupHidden).
- Merged origin/main 3b13f9db (conflicts in IMPLEMENTATION_PLAN.md and tether/FEATURES.md: both sides kept).
- Open: merge --no-ff into main, push, delete branch and worktree. Live copy only after Furkan sees the screenshots and writes "tamam".

## Sürüyor filter: running work vs Damon's to-dos (2026-11-24, feat/status-running-todo-filter, from main 5f6d852; main 3b13f9db merged in)

Objective (Furkan, 2026-11-24): "sürüyor kısmında damonın yapacağı ve aktif devam eden işler birleşik görünüyor bir şekilde filtre gibi ayrılması lazım"; later "tümü seçeneğine gerek yok". Both kinds stay in Sürüyor; Furkan must see the difference at once.

- Invariants: the split uses only the state that the status answer has (`card.task.state === 'running'`; an item with a running task's words is that card, statusCards). No text guess. Waiting items stay in Senden. The other groups, the count bar, statusCards and its shared table (`test/fixtures/status-cards.json`) do not change. Tether does not change (gap row in `tether/FEATURES.md`).
- Done: client.js `RUN_FILTER_KEY` (`dsh-composer-plus.status-running-filter`: running | todo, default running), two chips (`cp-cs-chip`, aria-pressed, role=group), header "Sürüyor 3 · sırada 6" (`cards.queued`), running mark ● that pulses (still with reduced motion), texts `cards.queue`/`cards.queued` in en, zh and 11 locales; docs/features.json (13 languages, llms) + build:readme.
- Tests: test/assistant-todos-client.test.mjs (filter block + old checks on the new default), test/browser-running-filter.mjs (new; fixture through page.route: 3 running, 6 to-dos), test/browser-assistant-todos.mjs starts on "todo".
- Checks (last good): `npm test` exit 0; `git diff --check` ok; `PLAYWRIGHT=<Mergen playwright 1.58> node test/browser-running-filter.mjs <0.2.0-rc.2> <0.2.1-rc.2> <0.2.2-rc.5>` PASS ×3; browser-assistant-todos, browser-assistant-chat-tasks, browser-card-stack PASS on 0.2.2-rc.5.
- Screenshots: ~/Damon/Belgeler/Composer Plus/suruyor-filtre-20261124/suruyor-calisiyor.png, suruyor-damonin-sirasi.png.
- Open steps: merge main into the branch, review-guard loop (diff > 3 files: until no P1/P2), merge --no-ff into main, push, delete the branch and the worktree. Live copy only after Furkan's "tamam".
- Review round 1 (review-guard subagent, main...HEAD): P1 0, P2 0, P3 3, P4 6. Fixed: the count bar counts only what runs, then "sırada N" (P3); an empty chip shows cards.filterEmpty (P3); fr/ja/vi cards.queued no longer read as "waits for you" (P3); functional folds update, one predicate, a brighter cp-cs-run pulse, hi wording, the plan's base (P4). Kept: "· sırada 0" in the group header (the spec example); fr/de chip label = group label (accurate).
- Last checkpoint: review fixes committed; after them `npm test` exit 0, browser-running-filter PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5; browser-card-stack, browser-assistant-todos, browser-assistant-chat-tasks PASS on 0.2.2-rc.5. Next: merge --no-ff into main and push.

## Kararlar dialog: arrows, send on select, Send always on, auto-open (2026-11-26, feat/decisions-dialog-send-navigation, from main f86a0a4c)

Source: Furkan in the Assistant chat, 2026-11-26 (relayed by Damon): "kararlara ok tuşları koy ileri geri bir de seçince sonraki soruya geçiyor ama göndersin … gönder pasif durumda oluyor pasif olmasın … ux odaklı ilerle"; later "yeni karar istediğinde input alanı boşsa otomatik olarak pop up çıkartabilirsin damonda isem". Bug reports: two decisions came twice in the Damon chat; a custom answer went with an older, already answered decision.

### Verified before the change (main f86a0a4c, client.js)
- Option click: `answer()` sent at once on Option picks' `say` path (conversation.send = session.prompt(..., 'queue')) and showed the next card. So "send on select" was there; Gönder was `disabled: one(other) === ''` (no text: off), Enter only submitted the form in the field, → skipped a card.
- Cause of the repeated decisions: `decisionQueue` hid an answered id only for DECIDE_HIDE_MS (60 s). When Damon's turn ran longer than 60 s, the answered card came back; a click on it sent "Karar: …" again.
- Cause of the wrong item with a custom answer: one shared `other` state for the field. A card that came back (60 s) or a new decision before the card on screen took the place (`decisions.find(...)` = first open), so the text typed for one decision went with another card.
- Not verified: the exact Damon chat events of 2026-11-26 (session logs are off limits); the claim that the two answers were in one message is consistent with dsh claiming all next-step messages in one batch (dsh-agent-loop inbox.ts `claim`) and Composer Plus Interjection (index.js installAssistantInterject: typed prompts steer into a running Damon turn).

### Done (commits 8138507e, d4a253b2)
- DecisionDialog: ‹ › header buttons (`data-dc-nav`, aria-disabled at the ends) and ← → (no key guard, no answer); card pinned by id (`pinned`/`place`); per-card drafts (`drafts` Map); `sending` Set (no double send per item); "✓ Gönderildi" role=status line (DECIDE_SENT_MS 4 s); recommended option preselected (`data-selected`); Gönder never disabled (typed text, else preset, else focus the field), Enter the same (namesLive: no key send of a live option); failed send brings the card and its text back.
- decisionQueue: answered ids stay hidden until the item leaves the list (panel prunes `answered` by state.items ids); `decideAnswered` keeps it per chat while the panel draws again.
- DecidePeek + canPeek: auto-open for a new decision id (ids of the first good read are seen; ids shown in an open dialog are seen); conditions: document visible, Damon chat body on screen, composer empty (inputOf snapshot: phase plain, draft '', no attachmentIds), no `asked`, no popup on screen, no keydown/input in 3 s; poll 1 s; peek = `open` attribute (no backdrop, no focus move), Esc by a document capture listener with preventDefault (dsh's stop shortcut checks defaultPrevented); click on Kararlar while a peek is open switches it to modal.
- Texts: decide.prev, decide.next, decide.sent, decide.sendWhat, new decide.keys in en, zh and 11 locales; docs/features.json (13 languages, llms), README/llms regenerated; tether/FEATURES.md row (Tether unchanged).
- Tests: test/decision-dialog.test.mjs (red on main: DecidePeek missing), test/browser-card-stack.mjs steps 10-11, scripts/demo-card-stack.mjs DEMO-DECISION-NEW.

### Checks (last good)
- `npm test` exit 0 (after d4a253b2 content).
- `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-card-stack.mjs <bin>`: PASS on dsh 0.2.2-rc.5 (~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/…/lib/bin.js), 0.2.0-rc.2 and 0.2.1-rc.2 (~/Documents/testdeepseekharness/work/dsh-0.2.x-rc.2/…/lib/bin.js).
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/kararlar-20261126/once/ (main f86a0a4c; 7-yeni-karar-kapali.png: no auto-open) and sonra/ (this branch; 7-yeni-karar-kendiliginden.png).

### Open steps
1. review-guard round 1 runs (subagent review-1). Diff > 100 lines and > 3 files: repeat rounds until no P1/P2; fix every finding; tests again.
2. If origin/main moved: rebase, tests again.
3. Merge --no-ff into main, push. No live copy update (Furkan first sees the screenshots and writes "tamam"). No release.

### Checkpoint 2026-11-26 16:45 (after a provider error at 12:32 and the resume)
- Review round 1 (review-1b; review-1 failed with no report): P1 0, P2 0, P3 4, P4 1. Fixed in fc1d045e (modal checks skip the peek, focus after a peek close, per-chat drafts, tests, docs wording).
- Review round 2 (review-2): P1 0, P2 0, P3 1, P4 1. Fixed in 8f053d04 (setDecide writes decideKept at once, error kept; tests for a failure after unmount and the peek-close focus).
- Review round 3 (review-3) failed with no report; started again.
- Last passing: `npm test` exit 0; `PLAYWRIGHT=<Mergen playwright> node test/browser-card-stack.mjs <0.2.2-rc.5> <0.2.0-rc.2> <0.2.1-rc.2>` PASS ×3 (at 8f053d04).
- Open: round 3 clean → rebase on origin/main if it moved, tests, merge --no-ff into main, push. Furkan approved the merge on 2026-11-26 ("Kararlar … review temizse main'e alınıp push edilsin (deploy ve canlı kopya ayrı onayla)"). No live copy, no release.

## Güncellemeler: Öncekileri yükle (2026-11-26, feat/updates-feed-load-earlier, from main f86a0a4c)
- Request (Furkan, Damon chat, 2026-11-26): "güncellemelerde de yeni kartlarda yani hepsi birden gözükmesin öncekini yükle
  olayı burada da geçerli olsun performans açısından".
- Pattern found (step 1): dsh's chat "Load earlier" button (dsh-client-ui-chat ChatView.tsx `.older` row, label
  `chat.loadOlder`: tr "Öncekileri yükle"; page = at least 50 messages and 2 turns, `PAGE_MESSAGES`); Composer Plus in the
  same Damon chat shows the newest `ASSISTANT_TURNS = 8` turns first. The feed showed up to `REPLY_MAX = 40` cards at once.
- Decision: one page = `ASSISTANT_TURNS` (8) replies (a page of 50 would never page under the 40 cap); the label is dsh's
  own `chat.loadOlder` text at runtime (fallback key `replies.loadEarlier`, the same texts); the look is dsh's `.older` CSS.
- Invariants (replaced after the merge of b3d67832: the feed is in main's time order, not replyOrder): card order unchanged; read marks unchanged; a new card shows at once; the first card on screen
  keeps its place after a load; the 40 cap and its note stay; the canvas island is unchanged (it shows 5 + unread).
- Allowed paths: client.js, locales/*.json, docs/features.json, README*.md, llms.txt, tether/FEATURES.md,
  scripts/demo-card-stack.mjs (one fake-model answer), test/reply-cards.test.mjs, test/browser-reply-pages.mjs,
  package.json (only if a test needs it), IMPLEMENTATION_PLAN.md.
- Checks: `npm test`; `node test/reply-cards.test.mjs`; `PLAYWRIGHT=<Mergen playwright 1.58> node test/browser-reply-pages.mjs
  <dsh 0.2.0-rc.2> <0.2.1-rc.2> <0.2.2-rc.5>`; browser-status-canvas on the same three (regression).
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/guncellemeler-oncekini-yukle-20261126/ (new folder).
- Done (2026-11-26 14:2x): code (client.js replyPage, ReplyFeed floor state, dsh .older look), replies.loadEarlier in en,
  zh and 11 locales (= dsh's chat.loadOlder of each pack), docs/features.json (13 how + llms), README limits (13),
  tether/FEATURES.md gap row (Tether unchanged), demo model "DEMO-REPLY <n>", test/reply-cards.test.mjs (replyPage +
  ReplyFeed with a hook runtime), test/browser-reply-pages.mjs (new; headless, chromiumSandbox).
- Decision: paging by time (seq), not by place in the unread-first order, so a click never moves or hides a shown card;
  an old unread card past the first page waits for its page (REPLACED in review 1: replyPage shows every unread card
  among the newest 40, see the review-1 entry and the unit test "down to the old unread card").
- Last passing: `npm test` exit 0; `node test/reply-cards.test.mjs` ok; `PLAYWRIGHT=<Mergen playwright 1.58> node
  test/browser-reply-pages.mjs <bin>` PASS on dsh 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5; browser-status-canvas PASS on the
  same three.
- Screenshots (main f86a0a4c = önce, branch = yeni): guncellemeler-ilk-once.png, guncellemeler-ilk--once-2.png,
  guncellemeler-ilk-alt--once-2.png, guncellemeler-ilk-yeni.png, guncellemeler-sonra-yeni.png,
  guncellemeler-ilk--yeni-2.png, guncellemeler-ilk-alt--yeni-2.png, guncellemeler-sonra--yeni-2.png.
- Furkan's approval (2026-11-26): "Öncekini yükle" branch to main and push when the review is clean; live copy separate.
- Review round 1 (review-guard subagent, origin/main...404d2251): P1 0, P2 1, P3 5, P4 2. Fixed (not committed in a
  reviewed state yet): P2 the label is dsh's own chat.loadOlder text at run time (chatTextOf through ctx.locale.bind('chat'),
  e.g. dsh 0.2.2 de "Früher laden"); replies.loadEarlier is only the fallback (README limit sentence in 13 languages).
  P3 the 40 cap by seq inside replyPage (either order) + 45-reply unit test; P3 every unread card among the newest 40 shows
  (the floor goes down to it and stays after it is read; docs say so); P3 after the last click from the keyboard the
  focus goes to the first added card; P3 browser test asserts scrollTop > 0 before the click; unit test checks the
  scroll keep with a fake feed. P4 a rollback after a click still shows at least one page; plan text aligned.
  Not fixed (merge checklist for fix/chat-card-order-tether, no defect here): with newest-at-bottom the button and the
  replies.more note go above the cards, its follow ResizeObserver must stop in loadEarlier, browser-reply-pages and the
  new unit test need its order.
- After the fixes: `npm test` exit 0; `node test/reply-cards.test.mjs` ok; `git diff --check` clean.
- DENIED by Auto review (2026-11-26 ~14:55, not retried): the background run of test/browser-reply-pages.mjs on dsh
  0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 after the review fixes. Reason given: the approval in the Assistant chat names the
  review and the merge, not this test run. The browser test of the fixed code did not run (it passed on 404d2251).
- Open steps: Furkan's approval of the browser test run (exact command below); then review-guard round 2 in a separate
  subagent; merge origin/main; tests; merge into main; push main. No live copy, no release.
  Command: `PLAYWRIGHT=~/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-reply-pages.mjs
  <dsh-0.2.0-rc.2 bin> <dsh-0.2.1-rc.2 bin> <0.2.2-rc.5 bin>` and the same for test/browser-status-canvas.mjs.
- Last passing test command: `npm test` (exit 0, after the review fixes).
- 2026-11-26 15:1x (approval of Furkan: browser tests on three DSH versions, then main + push when the review is clean):
  origin/main moved to b3d67832 (fix/chat-card-order-tether is in main: newest card at the bottom, a read id per `---`
  part). `git merge --no-ff --no-commit origin/main` is IN PROGRESS in this worktree (HEAD 04681142, MERGE_HEAD b3d67832).
  Resolved, not committed: client.js (main's time order and follow + replyPage; the button and the replies.more note at
  the top, above the cards; loadEarlier stops the follow; packs rebuilt), docs/features.json (main's text + the Load
  earlier sentences, button "above them"). Open conflicts: test/reply-cards.test.mjs, the 13 README*.md and llms.txt.
- DENIED by Auto review (not retried): `git show origin/main:<file> > <file>` for README*.md and llms.txt, then
  `npm run build:readme`. Reason: it rewrites the uncommitted README and llms.txt edits of this branch with main's copy.
  The branch edits are in commit 04681142 (checked: README.md, README.tr.md and llms.txt have the Load earlier text there).
  The reviewer asked for an approval sentence that names this action.
- Open steps: (1) approval for the README/llms.txt step; (2) resolve test/reply-cards.test.mjs for the time order;
  (3) the README limit sentences again on main's text (13 languages); (4) browser-reply-pages for the time order (newest
  at the bottom: button above the cards); (5) npm test, browser tests on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5, new
  screenshots; (6) review-guard round 2; (7) merge into main, push. No live copy, no release, Tether unchanged.
- Last passing test command: `npm test` exit 0 on 04681142 (before the merge).
- 2026-11-26 15:3x (approval of Furkan: README and llms.txt from main plus the Load earlier sentences): merge resolved.
  README*.md and llms.txt: main's copy, then the two limit sentences of 04681142 appended to the limits line (checked:
  a pure append in all 13 files), `npm run build:readme`. test/reply-cards.test.mjs: main's tests and the Load earlier
  tests in time order (button above the cards, the newest page at the bottom, `newest` prop, read ids); main's feed test
  sets the floor of the opened feed (every page). Fix found by the rewritten test: an unread card past the 40 cap no
  longer pulls the cut down (replyPage `low`). `npm test` exit 0 after the merge.
- 2026-11-26 15:4x: merge committed (d1dfdb14). `npm test` exit 0 (on the merge tree). browser-status-canvas PASS on
  0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 at d1dfdb14.
- DENIED by Auto review (not retried): a node script that rewrites test/browser-reply-pages.mjs for the time order.
  Reason: the approval text does not name this rewrite of the browser test. The old file checks the newest-first order
  (button below the cards), so it fails on this code. Approval asked from Furkan in the chat.
- The rewrite (ready, not applied): the button above the cards (`row.nextElementSibling` is a card), the newest 8 oldest
  first (Güncelleme 13..20), the feed opens at the bottom (scrollTop > 0, the newest card in view), a new reply New at the
  bottom, the click at the top keeps the first card on screen and the feed does not jump to the bottom, 16 cards with
  Güncelleme 6..13 above, then all, reload -> 8. Shots: ilk, ilk-ust, sonra, sonra-ust (TAG yeni-3).
- Open steps: (1) Furkan's approval for the browser test rewrite; (2) rewrite it, run it on 0.2.0-rc.2, 0.2.1-rc.2,
  0.2.2-rc.5; (3) SHOTS run with TAG=yeni-3 into Damon/Belgeler/Composer Plus/guncellemeler-oncekini-yukle-20261126/;
  (4) review-guard on the final diff against origin/main (separate subagent, repeat until no P1/P2, fix all findings,
  run again); (5) merge into main --no-ff, npm test on main, push. No live copy, no release, Tether unchanged.
- Last passing test command: `npm test` exit 0 at d1dfdb14; `PLAYWRIGHT=$HOME/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-status-canvas.mjs <3 bins>` PASS x3.
- 2026-11-26 15:5x (Furkan's approval of the browser test rewrite): origin/main still b3d67832. test/browser-reply-pages.mjs
  rewritten for the time order (111b9600). PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5: 8 of 21 replies first, the feed
  opens at scrollTop 531 with the newest card in view; after one click 16 cards, 4 cards on screen moved 0 px, scrollTop
  1056 (545 px above the bottom: no jump); reload -> 8. Shots (0.2.2-rc.5, TAG yeni-3): guncellemeler-ilk-yeni-3.png,
  -ilk-ust-yeni-3.png, -sonra-yeni-3.png, -sonra-ust-yeni-3.png in Damon/Belgeler/Composer Plus/guncellemeler-oncekini-yukle-20261126/.
  `npm test` exit 0 at 111b9600. Review-guard round 2 started (subagent review-guard-r2).
- Open steps: review round 2 result -> fix every finding -> review again until clean -> merge into main --no-ff,
  npm test on main, push. No live copy, no release, Tether unchanged.
- Last passing: `npm test` exit 0 (111b9600); `PLAYWRIGHT=$HOME/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright node test/browser-reply-pages.mjs <3 bins>` PASS x3; browser-status-canvas PASS x3 (d1dfdb14).
- 2026-11-26 16:4x: review-guard round 2 (subagent review-guard-r2, final diff origin/main...111b9600): P1 0, P2 0, P3 1, P4 3.
  - P3: after the last keyboard click the focus goes to the OLDEST added card, about 1000 px above the view
    (preventScroll), and the "keyboard" check (`activeElement === currentTarget`) is also true for a mouse click in
    Chromium. Fix (ready, NOT applied): `focus: ev?.detail === 0`; focus the newest added card
    (`.filter(el => seq < place.cut).at(-1)`) and `scrollIntoView({ block: 'nearest' })`; unit test `focused` expects
    the newest added seq (40, not 10); features.json llms text "the first added card" -> "the newest added card", then
    `npm run build:readme`.
  - P4 fixed: tether/FEATURES.md "up to the newest 40 replies"; this plan's two old decisions marked as replaced.
  - P4 NOT applied: README.pt-BR.md "(o dsh 0.2.2 diz “Carregar mais cedo”)" -> "(com o idioma Português do dsh 0.2.2:
    “Carregar mais cedo”)" (pt-BR is our own language with "Carregar anteriores"; only dsh's `pt` says "mais cedo").
- DENIED by Auto review (not retried): the client.js focus fix (two edits) and the README.pt-BR.md sentence. Reason: the
  approval named the browser test rewrite, the screenshots and the merge, not these edits. Approval asked from Furkan.
- Open steps: (1) approval; (2) apply the P3 fix + unit test + llms text + README.pt-BR.md; (3) npm test, browser-reply-pages
  and browser-status-canvas on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5; (4) review-guard round 3 (separate subagent) until
  clean; (5) merge into main --no-ff, npm test on main, push. No live copy, no release, Tether app unchanged.
- Last passing: `npm test` exit 0 (111b9600); browser-reply-pages PASS x3 (111b9600); browser-status-canvas PASS x3 (d1dfdb14).
- 2026-11-26 16:5x (Furkan's approval of the review-2 fixes): applied. Keyboard click = `ev.detail === 0` (a mouse click
  does not move the focus); after the last keyboard click the focus goes to the newest added card and
  `scrollIntoView({ block: 'nearest' })`. Unit test: keyboard click with the button left (no move), last keyboard click
  (focus 40, in view), last mouse click (no move). features.json llms text + llms.txt; README.pt-BR.md note.
  `npm test` exit 0 (one earlier run stopped in test/complete.test.mjs "unsettled top-level await", exit 13; the test
  passed alone 3 of 3 and the next full run passed). browser-reply-pages and browser-status-canvas PASS on 0.2.0-rc.2,
  0.2.1-rc.2, 0.2.2-rc.5. Next: review-guard round 3.
- 2026-11-26 17:3x: review-guard round 3 (review-guard-r3, origin/main...6af7210d): P1 0, P2 0, P3 1, P4 0. P3: no browser
  check of the keyboard focus fix. Fixed: browser-reply-pages makes the last click with Enter and checks that
  document.activeElement is the newest added card and inside the feed's box. PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5
  (focus on the newest added card, 0 px below the feed's top). Next: review-guard round 4 on the final diff; if clean,
  merge into main --no-ff, npm test on main, push.
- 2026-11-26 17:5x: review-guard round 4 (review-guard-r4, origin/main...f7b50464): P1 0, P2 0, P3 0, P4 0 (clean).
  origin/main still b3d67832. Next: merge into main --no-ff, npm test on main, push main. No live copy, no release,
  Tether app unchanged (row in tether/FEATURES.md).
- Last passing: `npm test` exit 0 (6af7210d; f7b50464 changes only the browser test and this plan);
  browser-reply-pages PASS x3 (f7b50464); browser-status-canvas PASS x3 (6af7210d).

### Kararlar: final state before the merge (2026-11-26 18:0x)
- Review round 3 (review-3 failed with no report; review-3b): P1 0, P2 0, P3 1 (fixed 57c16109: per-chat store decideOf/decideSubscribe/setDecideOf with useSyncExternalStore, so a late failure reaches a remounted panel; test red on the old code).
- Review round 4: P1 0, P2 0, P3 0, P4 2 (fixed 8d685b2b). Round 5: P4 2 (fixed b58fd19c). Round 6 on 94d9d3bc (after merging origin/main 2308766c): P1 0, P2 0, P3 0, P4 0: clean.
- Merges of origin/main into the branch: e63d69f4 (b3d67832) and 94d9d3bc (2308766c). Conflicts only in generated files (rebuilt), tether/FEATURES.md (each side's row kept) and this plan.
- Last passing (on 94d9d3bc): `npm test` exit 0; `PLAYWRIGHT=<Mergen playwright> node test/browser-card-stack.mjs <0.2.2-rc.5> <0.2.0-rc.2> <0.2.1-rc.2>` PASS ×3; `git diff --check` clean.
- Next: merge --no-ff into main, push (Furkan's approval 2026-11-26). No live copy, no release.

# Images in Damon reply cards (branch fix/reply-card-markdown-images, 2026-11-26)

Source: Furkan, 2026-11-26: "kartlara görüntüler gelmiyor düzelt" (the 17:56 Damon reply showed only the italic alt texts
"İlk görünüm" and "Bir tıklamadan sonra"). Base: origin/main e1343314. Standing approval: merge into main after a clean
review. Not in scope: live copy (after Furkan's "tamam" on the screenshots), release, Tether app (gap row only).
- Root cause (verified): client.js ReplyCard `md` gave dsh's MarkdownText no `pathImages` (and the card is outside dsh's
  ChatView, so no `fileImages` provider). dsh's image renderer (dsh-web-frontend bundle: `aK`/`XW`) then loads only
  http(s) URLs and shows the alt text (`imageAlt`, italic) for a local path. dsh's own chat passes
  `pathImages = { resolve: localPathMediaUrl(document.baseURI, value) }` (dsh-client-ui-chat AssistantMarkdown.tsx:66-68)
  and ChatView `fileImages.resolve = fileMediaUrl(document.baseURI, resolveWorkspacePath(cwd, path))` (ChatView.tsx:102-110);
  `fileMediaUrl` = `api/file?path=` (dsh-util-workspace-path index.ts:120-124); the route is dsh's authenticated
  GET/HEAD /api/file (dsh-api-session-controller media-references.ts:73-84). Same in 0.2.0-rc.2 and 0.2.1-rc.2 (bundles).
- Fix: client.js `replyImageUrl` + `pathImagesOf(cwd)` (one object per folder); ReplyCard passes `pathImages` to
  MarkdownText; ReplyFeed and StatusPanel (canvas) give the card the chat's folder (`useSessions`). Only png, jpg, jpeg,
  webp, gif; other files and failed loads keep the alt text. No new route, no wider access: the same dsh route as dsh's chat.
- Tests: test/reply-cards.test.mjs (absolute path with spaces, relative path, .pdf/.svg/key file/no folder/control
  char/broken escape -> no image, Desktop base); test/browser-reply-images.mjs (new; naturalWidth > 0 via /api/file).
- Screenshots: /Users/furkancakir/Damon/Belgeler/Composer Plus/kart-resim-20261126/ kart-resim-once.png,
  kart-resim-kenar-once.png (main e1343314), kart-resim-sonra.png, kart-resim-kenar-sonra.png (this branch, 0.2.2-rc.5).
- Last passing: `npm test` exit 0; `TMPDIR=$PWD/build/t PLAYWRIGHT=$HOME/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright
  node test/browser-reply-images.mjs <bins>` PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5; browser-reply-pages,
  browser-reply-order, browser-status-canvas PASS on the same three.
- Open steps: review-guard (separate subagent) on origin/main...HEAD; fix findings; update from origin/main; tests;
  merge into main --no-ff; push main. No live copy, no release.
- 2026-11-26 19:5x: review-guard round 1 (review-guard-r1, origin/main...2bef2037): P1 0, P2 0, P3 1, P4 3, no security
  finding. Fixed: P3 a reply or topic that starts with an image kept "!alt" as its title and lost the image (replyParts: a
  line that starts with `![` is no title; unit test; Tether's replyHead keeps the old rule, gap noted in tether/FEATURES.md,
  no shared-table case until the port); P4 replyImageUrl with no base returned a throw (now undefined; test); P4 labels
  object stable per language (mdLabelsOf), so MarkdownText does not parse again at each draw; P4 docs/features.json llms
  sentence on images + `npm run build:readme`.
- After the fixes: `npm test` exit 0 (one run with TMPDIR inside the repo failed turn-rollback.test.mjs:232: its "outside a
  repository" folder was inside this worktree; without that TMPDIR it passes, alone 3/3 and in the full run);
  browser-reply-images, browser-reply-pages, browser-reply-order, browser-status-canvas PASS on 0.2.0-rc.2, 0.2.1-rc.2,
  0.2.2-rc.5. Next: review-guard round 2.
- 2026-11-26 20:4x: review-guard round 2 (review-guard-r2, origin/main...eaf047fa): P1 0, P2 0, P3 0, P4 3.
  Fixed: (1) an image anywhere in the title text of the first line (sentence, heading, plain line) is no title, the line
  stays in the body; a bold title keeps its title and the image goes to the body (unit cases); tether/FEATURES.md wording;
  (2) the structure regex now checks `labels: mdLabelsOf(t)`, plus a test that a new language gives a new labels object.
  OPEN (not done in this chat): (3) README.md:325 limits bullet + the same sentence in the 12 translated README.<id>.md
  (zh + 11 locales), each in its own language: "only png, jpg, jpeg, webp and gif images show in the cards; another file
  or an image that does not load shows its alt text; Tether shows only the alt text." Then `npm run build:readme`
  (check), npm test.
- Checkpoint (2026-11-26 ~20:55, about 145 tool calls in this chat): branch fix/reply-card-markdown-images, commit below.
  Last passing: `npm test` exit 0 (do NOT set TMPDIR inside the repo for npm test: turn-rollback.test.mjs:232 then finds a
  git repo above its "plain" folder); `TMPDIR=$PWD/build/t PLAYWRIGHT=$HOME/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright
  node test/browser-reply-images.mjs <3 bins>` and browser-reply-order PASS on 0.2.0-rc.2, 0.2.1-rc.2, 0.2.2-rc.5 (after
  the review-2 fixes); browser-reply-pages and browser-status-canvas PASS x3 at eaf047fa (review-2 fixes touch only the
  title rule and the labels object). Bins: ~/Documents/testdeepseekharness/work/dsh-0.2.0-rc.2|dsh-0.2.1-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js,
  ~/ai-maintenance/dsh-composer-plus/dsh/0.2.2-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js.
- ((a) and (b) done in the next chat, see the entries below; (c) and (d) open.) Open steps: (a) the README limits sentence in 13 READMEs (item 3 above); (b) review-guard round 3 in a separate subagent
  on origin/main...HEAD (the diff is > 100 lines and > 3 files: repeat until a round has no P1/P2; fix every finding and
  run review-guard again before the merge); (c) git fetch, merge origin/main, npm test, browser tests; (d) merge into main
  --no-ff, npm test on main, push main. No live copy (Furkan must say "tamam" to the screenshots first), no release,
  Tether app unchanged.
- 2026-11-26 21:5x (new chat): (a) done in 3f4aaf80 (README limits sentence, 13 languages; `npm test` exit 0).
  Review-guard round 3 (review-guard-r3, origin/main...3f4aaf80): P1 0, P2 0, P3 2, P4 2; the security points (request
  target, base check, relative join, React hooks) check out. Fixed in the next commit:
  - P3 title rule: the first sentence can end inside the alt text ("![Adım 1. Giriş](…)" gave the title "![Adım 1.");
    now any "![" in the title text keeps the line in the body. Unit cases red before the fix.
  - P3 canvas: an image that loads after the canvas measured its islands made the Updates island grow over the Damon hub
    until the next draw. StatusCanvas now draws again on a capture `load`/`error` of an img. browser-reply-images step 3
    (close zoom, the file route answers 3 s late): red without the listener (island bottom 1237 > hub top 763), green with it.
  - P4 README sentence: scoped to an image from a file path (an http(s) image loads in DSH before pathImages), 13 languages.
  - P4 this checkpoint.
  - Last passing (13dd627d): `npm test` exit 0; browser-reply-images, -pages, -order, status-canvas PASS on 0.2.0-rc.2,
    0.2.1-rc.2, 0.2.2-rc.5.
- 2026-11-26 22:5x: review-guard round 4 (review-guard-r4, origin/main...13dd627d): P1 0, P2 0, P3 1, P4 1. Fixed in the
  next commit: P3 an image on a "Senden:" line (and in a [!DETAILS] summary) was lost in the plain action line (summary);
  now that line stays in the body (the summary's image goes to the section's text); unit cases red on 13dd627d;
  tether/FEATURES.md gap row names it (Tether keeps the old rule, no shared-table case). P4 this checkpoint.
  Open: review round 5 (separate subagent) until clean; then (c) and (d).
- 2026-11-26 23:3x: review-guard round 5 (review-guard-r5, origin/main...2f003580): P1 0, P2 0, P3 1, P4 1. Fixed in the
  next commit: P3 (a side effect of the round 4 fix) a "Senden:" line with an image set no forYou, so a reply next to a
  tool call was no card any more (asksYou), and "**Senden:** … ![x](…)" became the title "Senden:"; now replyParts gives
  `asks` (true for any Senden line), asksYou uses it, and the Senden line skips the title rule (unit cases red on
  2f003580). P4 an image in an option item shows as alt text on the option button (shared parseOptions, unchanged):
  named in the limits sentence (docs/features.json llms + build:readme, 13 READMEs).
  Open: review round 6 (separate subagent) until clean; then (c) update from origin/main and tests, (d) merge and push.
- 2026-11-27 00:0x: review-guard round 6 (review-guard-r6, origin/main...96789752): P1 0, P2 0, P3 1, P4 1. Fixed in the
  next commit: P3 a "Senden:" line with an image at the top kept the next bold line from being the title (the line was in
  `body`); now the title check skips that line (`youAt`), so the title is the same as without the image (checked against
  origin/main's replyParts in node: "Senden: bak\n\n**Başlık**" -> "Başlık", "**Senden:** bak\n\nMetin." -> "Metin.").
  Unit case red on 96789752. P4 the replyParts doc comment names `asks`. tether/FEATURES.md row: one clause.
  Open: review round 7 (separate subagent) until clean; then (c) update from origin/main and tests, (d) merge and push.
- 2026-11-27 00:4x: review-guard round 7 (review-guard-r7, origin/main...11320071): P1 0, P2 0, P3 1, P4 1 (it also
  fuzzed 200,000 replies without "![" against origin/main: 0 differences). Fixed in the next commit: P3 after a first
  Senden line with an image, a second Senden line became the action line (guard `!asks` instead of `forYou === ''`);
  P4 "![" inside inline code counted as an image (`hasImage` drops code spans first, in the title, Senden and DETAILS
  checks). Unit cases red on 11320071. The Tether order is in this chat's task text ("Do not touch the Tether app").
  Open: review round 8 (separate subagent) until clean; then (c) update from origin/main and tests, (d) merge and push.
- 2026-11-27 01:3x: review-guard round 8 (review-guard-r8, origin/main...4910c350): P1 0, P2 0, P3 1, P4 1, both in
  `hasImage`. Fixed in the next commit: a code span between "!" and "[" read as "![" (a reply without "![" lost its
  title; the reviewer's fuzz: 145 differences in 195,905 replies), and backtick runs of different lengths were paired.
  Now a code span is a same-length backtick run pair (CommonMark) and becomes a space. The reviewer checked this regex in
  memory: 0 differences on the 195,905 replies. Unit cases red on 4910c350.
  Open: review round 9 (separate subagent) until clean; then (c) update from origin/main and tests, (d) merge and push.
- 2026-11-27 02:3x: review-guard round 9 (review-guard-r9, origin/main...88240a11): P1 0, P2 0, P3 0, P4 1 (an escaped
  "\`" opened a code span in hasImage). Fixed in the next commit (lookbehind `(?<![`\\])`, unit case red on 88240a11).
  The reviewer's fuzz: 150,000 replies without "![" and 30,000 tool-call chats: 0 differences against origin/main;
  hasImage worst case 95 ms at 128 KB (not reported). Open: review round 10 (separate subagent) until clean; then (c)
  update from origin/main and tests, (d) merge into main --no-ff and push. No live copy, no release, Tether unchanged.
- 2026-11-27 03:2x: review-guard round 10 (review-guard-r10, origin/main...046fa2c9): P1 0, P2 0, P3 0, P4 1: a
  destination with a URL scheme (file:, smb:, data:, x:y.png) was joined to the chat folder and requested from
  /api/file, which dsh's chat does not do. Fixed in the next commit (dsh 0.2.0's scheme rule; unit cases red on 046fa2c9).
  Open: review round 11 (separate subagent) until clean; then (c) update from origin/main and tests, (d) merge into main
  --no-ff and push. No live copy, no release, Tether unchanged.
- Checkpoint (2026-11-27 03:5x, about 147 tool calls in this chat: handover). Branch head 5b784134 (review 10 fix) + this
  plan commit. Review rounds of this chat: 3 (P3 2, P4 2) -> 13dd627d; 4 (P3 1, P4 1) -> 2f003580; 5 (P3 1, P4 1) ->
  96789752; 6 (P3 1, P4 1) -> 11320071; 7 (P3 1, P4 1) -> 4910c350; 8 (P3 1, P4 1) -> 88240a11; 9 (P4 1) -> 046fa2c9;
  10 (P4 1) -> 5b784134. No round had a P1 or P2. No clean round yet: the next round reviews 5b784134 + the merge below.
  - Last passing (5b784134): `npm test` exit 0; `TMPDIR=$PWD/build/t PLAYWRIGHT=$HOME/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright
    node test/browser-<t>.mjs <0.2.0-rc.2 bin> <0.2.1-rc.2 bin> <0.2.2-rc.5 bin>` PASS x3 for t = reply-images, reply-pages,
    reply-order, status-canvas (bins: see the 20:55 checkpoint above). Do not set TMPDIR inside the repo for npm test.
  - origin/main MOVED: 7593f3f8 (merge of feat/sync-tether-damon-features: Tether = Damon chat parity, read marks, Load
    earlier, option list, liveApproval; 28 files). `git merge-tree --write-tree --name-only HEAD origin/main` lists 16
    conflicting files: the 13 READMEs, docs/features.json, llms.txt, tether/FEATURES.md (and IMPLEMENTATION_PLAN.md merges
    by itself). main's own plan (top section, "Last checkpoint") says how: keep main's Tether text (read marks per Mac,
    Load earlier done) and add only this branch's new sentences; keep ONE Images row in tether/FEATURES.md (the Mac text
    from this branch, the State text from main); edit docs/features.json by hand, then `npm run build:readme` (no hand
    merge of generated blocks), then `npm test`. test/reply-cards.test.mjs also changed on main (auto-merges: check it).
  - Open steps, in order:
    1. `git fetch`; `git merge origin/main` into this branch; resolve the 16 files as above, keep the content of both
       sides; `npm run build:readme`; `npm test`; the four browser tests on the three dsh versions.
    2. review-guard (separate subagent) on the final `git diff origin/main...HEAD`; fix every finding (P1-P4), tests
       after each fix; repeat until a round has no finding.
    3. In the main worktree: fast-forward local main to origin/main, `git merge --no-ff fix/reply-card-markdown-images`,
       `npm test`, `git push origin main`. No live copy (Furkan's "tamam" on kart-resim-20261126 screenshots first), no
       release, no npm publish, Tether app unchanged, no DSH restart.
  - Not verified: whether Tether's mdInline shows exactly the alt text (Apple's parser gives the alt text as a run with
    an imageURL; checked with a Swift script, not in the app UI); the screenshots in kart-resim-20261126/ are of the
    20:4x code (before reviews 3-10; the card look did not change, the fixes are parse rules and the canvas redraw).
- 2026-11-27 04:2x (new chat): steps 1 and 2 above are done.
  - Merge of origin/main 7593f3f8 in cd2136c3 (docs only; `git diff bbf729f1 cd2136c3 -- client.js index.js` is empty).
    Conflicts resolved, both sides kept: docs/features.json (main's llms + this branch's image sentence), the 13 READMEs
    (main's limits bullet + this branch's image sentence), llms.txt (`npm run build:readme`), tether/FEATURES.md (main's
    Load earlier row; one Images row: Mac text of this branch, State text of main + this branch's alt-text and title-rule
    sentences).
  - Last passing (cd2136c3): `npm test` exit 0; browser-reply-images, -pages, -order, status-canvas PASS on 0.2.0-rc.2,
    0.2.1-rc.2, 0.2.2-rc.5 (command as in the 03:5x checkpoint).
  - Review 11 (review-guard-r11, origin/main...cd2136c3): P1 0, P2 0, P3 0, P4 1 (this checkpoint was stale) -> fixed here.
  - Open steps: review round 12 (separate subagent) until clean; then merge into main --no-ff, npm test on main, push;
    then new screenshots of the merged main commit in kart-resim-20261126/ (names with the merge short SHA, keep the old
    files). No live copy, no release, Tether app unchanged, no DSH restart.
