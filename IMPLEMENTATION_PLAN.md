# Composer Plus README: centered top, contents (branch docs/center-composer-plus-readme, base main 3fb2946d, 16.12.2026)

Task (Furkan's words, typed by Furkan in the Assistant chat):
"composer plus readme daha da güzelleştir ortala yazıları vs"

Goal: the README looks better on GitHub. Presentation and layout only. The feature texts keep their meaning.
No merge in this task: main comes after Furkan sees the screenshots and writes "tamam". Finish with a local commit on this branch. No push, no fetch.
Tether is out of scope: do not touch tether/.

## Evidence (verified in this worktree)

- Branch `docs/center-composer-plus-readme`, working tree clean, HEAD 3fb2946d (local main).
- 13 READMEs: README.md (607 lines) and README.<id>.md for zh, tr, es, pt-BR, fr, de, ru, ja, ko, id, vi, hi.
- `scripts/build-docs.mjs` (npm run build:readme) generates only: the feature table between the GENERATED FEATURES markers in each README, the feature list in llms.txt, and docs/ROUTES.md. Everything else in the READMEs is hand-written in each language and must stay in step by hand.
- docs/features.json holds the table headers (`header`) and the `how` texts in all 13 languages. The generated table is `| Feature | How to use it | Screenshot |` with separator `|---|---|---|` (left-aligned).
- Hand-written top (current): H1 title, three badge lines, the language bar, a translation note (non-EN files), two long paragraphs (description and "In one line"), two centered hero images. The images already use `<p align="center">`, so GitHub renders them centered today.
- Section headings are the same in all 13 files (verified with grep): Install, Features, Settings, Keyboard shortcuts, Compatibility, Privacy and security, Troubleshooting, Limits, FAQ, Development, License. headingLevels in test/readme.test.mjs must stay the same in every file.
- Headings have no anchors: no `#install` / `#features` links exist anywhere in the READMEs (verified by grep on README.md).
- test/readme.test.mjs checks per file: same pictures as README.md (src= attributes, in order), same code blocks, same heading levels, language bar links every other README and not itself, every dsh-composer-plus@x.y.z note equals package.json version (1.43.0), and local link targets exist.
- test/browser-readme-anchors.mjs renders the working-tree README with the GitHub Markdown API and puts it into GitHub's blob page headless (chromiumSandbox: true). It needs github.com and PLAYWRIGHT. It does not save screenshots.
- scripts/capture-screenshots.mjs shoots the dsh app itself, not a README.
- No markdown-to-HTML tool is installed: no pandoc (`which pandoc` empty), no node_modules in this worktree.
- Playwright package exists at ~/.dsh/local/playwright-mcp/node_modules/playwright; Google Chrome is installed at /Applications/Google Chrome.app. Node v26.14.0.

## Invariants (the change must not break these)

1. Feature texts keep their meaning. A changed sentence changes in all 13 READMEs and is listed in the report.
2. The generated region (between the markers) is changed only through scripts/build-docs.mjs + docs/features.json and `npm run build:readme`. Never by hand.
3. test/readme.test.mjs constraints: images stay the same files in the same order; code blocks unchanged; heading levels unchanged per file; the language bar stays one line with ` · ` separators and links every other README; version notes stay 1.43.0.
4. The feature anchors `#feature-<id>` keep working: the anchor stays at the start of the "How to use it" cell (browser-readme-anchors check).
5. npm test passes (scripts/test.mjs, which runs build-locales --check, build-docs --check, readme checks and the unit tests).
6. tether/ untouched.

## Change plan (presentation only)

Hand-written part of all 13 READMEs (same edits in each language; keep the language bar, the translation note and every sentence as they are, only wrap them):

1. Center the top: wrap badges, language bar, translation note, the two intro paragraphs and the hero images in `<div align="center"> ... </div>`. The hero images keep their current `<p align="center">` tags inside the div (they already render centered; no visual change there).
   - The H1 stays outside the div as a Markdown heading. Reason: GitHub heading anchors, the repository `#readme` anchor and the auto table of contents belong to Markdown headings; an H1 inside raw HTML is not verified to keep them (see Not verified). The title text stays identical, so every existing link to the title anchor keeps working. Badges are images (`<p align="center">` centers them today), so the div centers the text paragraphs and the bar; the badges and images are centered by the same align convention.
2. Add a contents list right after the hero images, before Install: a `## Contents` heading (translated) and a list of the 11 section headings as `#anchor` links (GitHub heading anchors: lower case, spaces to hyphens, punctuation removed).
   - This adds one heading: headingLevels must then match in all 13 files (same position, level 2). The test compares levels across files, not with a fixed list, so all 13 get the same heading.
   - Contents structure: in `docs/features.json`, add a `contents` key per language ("h" = the heading text, "items" = the 11 link texts; the anchors are generated by a slug function in the generator). In `scripts/build-docs.mjs`, add `contentsBlock(data, lang)` and extend the `build()` regions: each README gets a second generated region between `<!-- BEGIN GENERATED CONTENTS -->` and `<!-- END GENERATED CONTENTS -->` markers (human-written in each README once, like the features markers); `npm run build:readme` fills it; `--check` covers it through `npm test`. This keeps the contents in step with the headings: a heading change in docs/features.json updates all 13 files at once. The slug function follows the GitHub rules verified in the fetched docs (lower case; spaces to hyphens; punctuation removed; markup removed). Duplicate slugs get the `-1`, `-2` suffixes (GitHub rule from the same fetch). The generator throws if two headings in one file produce the same slug without a suffix need, or if a contents anchor does not match a heading slug.
   - The contents heading and its link texts are new text in all 13 languages: list each one in the report under "Changed sentences".
3. Generated table: center the Screenshot column and the feature name column in the separator row (`|:---:|:---|:---:|`). The name is short; centering it matches centered screenshots. The anchor stays in the second cell; the browser-readme-anchors check reads cell contents, not alignment. Change in featureTable() in scripts/build-docs.mjs, regenerate with npm run build:readme.
   - Verified 2026-12-16: GitHub Docs "Organizing information with tables" (docs.github.com) says: "You can align text to the left, right, or center of a column by including colons : to the left, right, or on both sides of the hyphens within the header row" with the example `| :--- | :---: | ---: |`. GitHub supports table alignment. Whether alignment is centered visually in the rendered page is still checked by the screenshot evidence below; if screenshots are not verified, this rests on the GitHub Docs statement.
   - npm: the registry record of dsh-composer-plus@1.43.0 has no `readme` field (checked with curl on registry.npmjs.org, 2026-12-16). npm shows the README.md from the tarball (the `files` list includes /README.md). docs.npmjs.com package.json page fetched; no text on HTML alignment was found in the fetched part. npm's table-alignment rendering stays "not verified".

## Contents texts (new sentences, all 13 languages)

Heading word and link texts (Install, Features, Settings, Keyboard shortcuts, Compatibility, Privacy and security, Troubleshooting, Limits, FAQ, Development, License). The link text is the section's own heading text in that language (already in each README, verified by grep on all 13 files), so the generator reads the heading text from each README instead of a second copy in docs/features.json: a heading edit in one README then fails the `--check` unless the contents block is regenerated. Only the "Contents" heading word (13 new short translations, in the `contents` key of docs/features.json) and the anchor slugs are new data. The anchors are generated, not sentences.

Implemented in scripts/build-docs.mjs: `CBEGIN`/`CEND` markers, `headingAnchor()` (GitHub slug rules, duplicate suffixes `-1`, `-2`), `contentsBlock()` (reads the `##` headings of the file itself, outside code blocks), and a second generated region in `build()`. `npm run build:readme` fills the region; `npm test` covers it with `--check`.

Not in this change: reordering sections, editing feature sentences, new badges, dark/light picture element, collapsing limits/FAQ. Those are content or structure changes Furkan did not ask for.

## Verification

- `node scripts/build-docs.mjs --check` (part of npm test): generated files match the generator.
- `node test/readme.test.mjs`: all 13 files.
- `npm test`: full suite.
- test/browser-readme-anchors.mjs: needs network to github.com and api.github.com and PLAYWRIGHT set. Run it if the network answers; otherwise write "not verified" with the reason.
- Screenshots (before and after, English and Turkish, into ~/Library/Caches/cp-readme/): only with a method the repo already has, headless, chromiumSandbox: true, no new browser script outside the repo tests, no network render.
  - browser-readme-anchors.mjs renders the working-tree README into GitHub's blob page and does not save pictures. A screenshot of that page needs a network page load (github.com), which the task forbids for screenshots ("do not use the network to render").
  - No other repo script renders a README. So screenshots may end as "not verified" with that reason. Decide after the change; do not write a new script.
- Dark/light GitHub render and a narrow (phone) width: same method as above; without a repo method, "not verified".
- npm page and HTML: check docs.npmjs.com (allowed). The npm page renders the README of the published package; the local README only ships in the next publish. Whether npm keeps `align` attributes is not verified from docs yet.

## Checks (run in order)

1. `npm run build:readme` (after the generator change), then `git diff --stat` (expect: scripts/build-docs.mjs, 13 READMEs, llms.txt and docs/ROUTES.md only if they change; ROUTES.md should not change).
2. `npm test`.
3. git diff review by hand: only the top block, the contents list and the table separator lines change.
4. review-guard subagent on the final diff (the diff will be larger than 100 lines / 3 files, so repeat until a round has no P1/P2; the last clean round's P3/P4 findings get fixed, tests rerun, commit without another round).
5. Commit with an explicit file list on branch docs/center-composer-plus-readme. No merge, no push.

## Risks

- An H1 inside `<div align="center">` may lose its anchor or the auto contents entry on GitHub. Evidence needed: docs.github.com on heading anchors in raw HTML, or the rendered page. If it breaks, put the H1 outside the div and center only badges, bar, paragraphs and images.
- GitHub may ignore `align` in table separator rows. Then the generated change does nothing visually; keep or revert based on the docs evidence.
- npm may strip `align` or the whole div. The README still reads fine uncentered there (badges on their own lines). Not verified from docs yet.
- The language bar inside a div must stay one line (the test looks for a line with `README.` and ` · `).

## Results (2026-12-16)

Implemented: `<div align="center">` around badges, language bar, translation note, intro paragraphs and hero images (H1 outside the div, unchanged); contents list generated from the file's own `##` headings (new region in scripts/build-docs.mjs, `contents` heading words in docs/features.json); feature table separator centered (`|:---:|:---|:---:|`). Regenerated with `npm run build:readme`. No existing sentence changed; only new text is the "Contents" heading word in 13 languages (docs/features.json `contents` key: en Contents, zh 目录, tr İçindekiler, es Contenido, pt-BR Índice, fr Sommaire, de Inhalt, ru Содержание, ja 目次, ko 목차, id Daftar isi, vi Mục lục, hi विषय-सूची) and the generated contents links (link texts are the existing section headings; anchors are generated slugs).

Tests: `npm run build:readme` exit 0; `node scripts/build-docs.mjs --check && node test/readme.test.mjs && node test/readme-labels.test.mjs && node test/feature-docs.test.mjs && node test/shots.test.mjs` all passed; `npm test` 195/195 passed (80s). All 13 READMEs: 14 headings, no slug collisions.

## Not verified

- Screenshots before/after (EN+TR, ~/Library/Caches/cp-readme/): the only repo method that renders a README, `test/browser-readme-anchors.mjs`, uses the GitHub Markdown API and github.com (network) and never calls `page.screenshot`. `scripts/capture-screenshots.mjs` screenshots the dsh UI, not a README. No offline markdown renderer exists in the repo (no pandoc, no marked/markdown-it, no node_modules). Writing a new browser script outside repo tests is forbidden by the task, and network render is forbidden for screenshots. So no pictures: the before/after README texts are in ~/Library/Caches/cp-readme/{before,after}/ for Furkan to open.
- Dark/light GitHub render and narrow (phone) width of the new top block: not verified, same reason (needs a rendered GitHub page).
- npm page rendering of `<div align="center">` and table alignment: docs.npmjs.com fetched, no statement on HTML align found; npm registry record has no `readme` field. If npm strips the div, the README reads uncentered but unchanged.
- Rendered GitHub anchors for the new contents links and the H1 (H1 stayed a Markdown heading, text unchanged): slugs follow the documented algorithm and collisions were checked locally; the rendered page was not opened.

## Last checkpoint

- 2026-12-16: implementation done, npm test 195/195 green. Screenshots not verified (no offline repo method; see above). Next: review-guard rounds, then local commit on this branch. No merge, no push; main waits for Furkan's screenshots view and "tamam".
