// AGENTS.md rule 4, enforced: every id in FEATURES (client.js), and `language` (the Application language row), has
// - a row in the feature page docs/features/<lang>.md of each language: the anchor `feature-<id>` starts the "how" cell
//   (the Settings "?" link opens it), with the feature's Settings screenshot; a feature whose text says "see Limits"
//   links the Limits page docs/limits/<lang>.md of that language;
// - a list item in README.md and in each translated README.<id>.md that keeps the same anchor (the "?" link of an older
//   Composer Plus opens README.<id>.md#feature-<id>) and links the page row with an absolute URL (REPO_BLOB);
// - an entry in llms.txt.
// Each README's Limits section links its hand-written Limits page once, with an absolute URL; the page starts with its
// title and a link back to the README (limitsProblems).
// Cross-file links hold in the 13 READMEs, the 13 feature pages, the 13 Limits pages and llms.txt: a README links
// docs/features/ only with an absolute URL (DSH's plugin page shows README.md and renders a relative link as plain text),
// and each link to a file or an anchor of this repository names one that exists (anchorsOf: GitHub's anchor rule). Each
// README, feature page and Limits page stays within GitHub's render limit. Add the feature to docs/features.json, then
// run `npm run build:readme`.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { DOC_LANGUAGES, LIMITS_FEATURES, REPO_BLOB, RENDER_LIMIT, anchorOf, anchorsOf, featureTexts, featuresOf, limitsOf, limitsProblems, pluginTexts, readmeOf, sizeCheck, source } from '../scripts/build-docs.mjs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const src = read('client.js');
const features = [...src.match(/const FEATURES = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const shotOf = Object.fromEntries([...src.match(/const SHOT_OF = \{([^}]*)\}/)[1].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
shotOf.language = source().features.find((f) => f.id === 'language').shot;
const ids = [...features, 'language'];
const en = pluginTexts().en;
assert.ok(features.length > 20, 'FEATURES was read');
// The Settings "?" links open the feature pages on main (client.js helpUrl): the same absolute folder as the READMEs.
assert.ok(src.includes(`const FEATURES_URL = '${REPO_BLOB}docs/features/';`), 'client.js FEATURES_URL is the absolute feature-page folder (REPO_BLOB)');

/** The repository file and the anchor (undefined if none) that a link of the file `from` points to; null for another site. */
function pointsTo(from, link) {
  const abs = link.startsWith(REPO_BLOB);
  if (!abs && /^[a-z][\w+.-]*:/i.test(link)) return null;
  const [path, hash] = (abs ? link.slice(REPO_BLOB.length) : link).split('#');
  if (abs) return { file: path, hash };
  return { file: path === '' ? from : posix.normalize(posix.join(posix.dirname(from), path)), hash };
}

/** The links in `text` (the file `from`) that point into this repository and miss: a file that does not exist, or an
 *  anchor that the file does not have. `load(file)` reads a repository file, so that a test can give it a broken copy. */
function linkProblems(from, text, load = read) {
  const out = []; const anchors = new Map();
  const have = (file) => {
    if (!anchors.has(file)) anchors.set(file, anchorsOf(file === from ? text : load(file)));
    return anchors.get(file);
  };
  for (const m of text.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').matchAll(/\]\(([^)\s]+)\)|(?:href|src)="([^"]+)"/g)) {
    const link = m[1] ?? m[2]; const to = pointsTo(from, link);
    if (to === null) continue;
    if (!existsSync(new URL(`../${to.file}`, import.meta.url))) out.push(`${from}: the link ${link} goes to ${to.file}, which does not exist`);
    else if (to.hash && !have(to.file).has(decodeURIComponent(to.hash))) out.push(`${from}: the link ${link} has no anchor "${decodeURIComponent(to.hash)}" in ${to.file}`);
  }
  return out;
}

/** The problems of one language's README, feature page and Limits page. A function, so that the checks below can give
 *  it broken copies. */
function problemsOf(lang, readme, page, limitsPage, load = read) {
  const out = []; const pageFile = featuresOf(lang); const readmeFile = readmeOf(lang);
  const rows = page.split('\n<tr>\n').slice(1);
  const items = readme.split('\n');
  const limits = `${REPO_BLOB}${limitsOf(lang)}`;
  for (const id of ids) {
    const anchor = anchorOf(id);
    const row = rows.find((r) => r.includes(`<td valign="top">\n\n<a id="${anchor}"></a>`));
    if (row === undefined) out.push(`${pageFile}: no row for "${id}" (the anchor must start the "how" cell)`);
    else {
      if (!row.includes(`src="../../assets/features/${shotOf[id]}.webp"`)) out.push(`${pageFile}: the row of "${id}" does not show ${shotOf[id]}.webp`);
      if (LIMITS_FEATURES.includes(id) && !row.includes(`](${limits})`)) out.push(`${pageFile}: the row of "${id}" does not link the Limits page (${limits})`);
    }
    const item = items.find((l) => l.startsWith(`- <a id="${anchor}"></a>[`));
    if (!item?.endsWith(`](${REPO_BLOB}${pageFile}#${anchor})`)) out.push(`${readmeFile}: no list item with the anchor of "${id}" that links ${REPO_BLOB}${pageFile}#${anchor}`);
  }
  if (/\]\(docs\/features\//.test(readme)) out.push(`${readmeFile}: a link to docs/features/ is relative; use ${REPO_BLOB}docs/features/ (DSH's plugin page shows a relative link as plain text)`);
  if (readme.split(`](${REPO_BLOB}${pageFile})`).length !== 2) out.push(`${readmeFile}: the Settings sentence must link ${REPO_BLOB}${pageFile} once`);
  for (const [file, text] of [[readmeFile, readme], [pageFile, page]]) {
    try { sizeCheck(file, text); } catch (e) { out.push(e.message); }
  }
  return [...out, ...limitsProblems(lang, readme, limitsPage), ...linkProblems(readmeFile, readme, load), ...linkProblems(pageFile, page, load),
    ...(limitsPage === null ? [] : linkProblems(limitsOf(lang), limitsPage, load))];
}

/** A repository file, or null when it does not exist. */
const readOrNull = (p) => (existsSync(new URL(`../${p}`, import.meta.url)) ? read(p) : null);
const missing = [];
for (const lang of DOC_LANGUAGES) missing.push(...problemsOf(lang, read(readmeOf(lang)), read(featuresOf(lang)), readOrNull(limitsOf(lang))));
const llms = read('llms.txt'); const llmsLines = llms.split('\n');
for (const id of features) if (!llmsLines.some((line) => line.startsWith(`- ${en[`feature.${id}`]}: `))) missing.push(`llms.txt: no entry "- ${en[`feature.${id}`]}: …" for "${id}"`);
missing.push(...linkProblems('llms.txt', llms));
assert.deepEqual(missing, [], `undocumented features or broken links (add the feature to docs/features.json, then run npm run build:readme):\n${missing.join('\n')}`);

// Each check catches its break (broken copies in memory; no file changes).
const [readme, page, limitsPage] = [read(readmeOf('en')), read(featuresOf('en')), read(limitsOf('en'))];
const caught = (r, p, load, l = limitsPage) => problemsOf('en', r, p, l, load).join('\n');
assert.match(caught(readme, page.replace('<a id="feature-language"></a>', '')), /docs\/features\/en\.md: no row for "language"/);
assert.match(caught(readme, page.replace('src="../../assets/features/changesPanel.webp"', 'src="../../assets/features/x.webp"')), /does not show changesPanel\.webp/);
assert.match(caught(readme.replace('<a id="feature-changespanel"></a>', ''), page), /README\.md: no list item with the anchor of "changesPanel"/);
assert.match(caught(readme.replace(`](${REPO_BLOB}docs/features/en.md#feature-language)`, '](README.md#feature-language)'), page), /README\.md: no list item with the anchor of "language"/);
assert.match(caught(readme + 'x'.repeat(RENDER_LIMIT), page), /README\.md: \d+ bytes, but GitHub renders at most 409600 bytes/);
// Cross-file links: a dead anchor in the README, a dead Limits page link in the feature page, a target copy without
// the anchor, a dead file, a Limits link that is not absolute, and a relative docs/features link in the README.
assert.match(caught(readme.replace(`](${REPO_BLOB}docs/features/en.md#feature-language)`, `](${REPO_BLOB}docs/features/en.md#feature-langage)`), page), /README\.md: the link \S+ has no anchor "feature-langage" in docs\/features\/en\.md/);
assert.match(caught(readme, page.replace(`](${REPO_BLOB}docs/limits/en.md)`, `](${REPO_BLOB}docs/limits/nope.md)`)), /docs\/features\/en\.md: the link \S+ goes to docs\/limits\/nope\.md, which does not exist/);
assert.match(caught(readme, page, (f) => (f === 'docs/features/en.md' ? page.replace('<a id="feature-language"></a>', '') : read(f))), /README\.md: the link \S+ has no anchor "feature-language" in docs\/features\/en\.md/);
assert.match(caught(readme, page.replace('](../../docs/INTENT_ENGINE.md)', '](../../docs/NOPE.md)')), /the link \.\.\/\.\.\/docs\/NOPE\.md goes to docs\/NOPE\.md, which does not exist/);
assert.match(caught(readme, page.replace(`](${REPO_BLOB}docs/limits/en.md)`, '](../../docs/limits/en.md)')), /the row of "contentSearch" does not link the Limits page/);
assert.match(caught(readme.replace(`](${REPO_BLOB}docs/features/en.md)`, '](docs/features/en.md)'), page), /a link to docs\/features\/ is relative/);
// The Limits page: a missing page, a wrong title, no link back, a dead back link, too large, and a README Limits
// section that links it relatively (DSH's plugin page would show plain text) or not at all, that is missing (its link
// moved to the FAQ), or that has a limit written back into it.
assert.match(caught(readme, page, read, null), /docs\/limits\/en\.md: missing/);
assert.equal(readOrNull('docs/limits/nope.md'), null, 'a missing page reads as null, not as an error');
assert.match(caught(readme, page, read, limitsPage.replace('# Composer Plus: Limits', '# Limits')), /docs\/limits\/en\.md: must start with the title/);
assert.match(caught(readme, page, read, limitsPage.replace('[← README](../../README.md)\n', '')), /docs\/limits\/en\.md: must start with the title/);
assert.match(caught(readme, page, read, limitsPage.replace('](../../README.md)', '](../../READ.md)')), /docs\/limits\/en\.md: the link \.\.\/\.\.\/READ\.md goes to READ\.md, which does not exist/);
assert.match(caught(readme, page, read, limitsPage + 'x'.repeat(RENDER_LIMIT)), /docs\/limits\/en\.md: \d+ bytes, but GitHub renders at most 409600 bytes/);
const limitsLine = readme.match(/\n## Limits\n\n(.+)\n/)[1];
const section = `\n## Limits\n\n${limitsLine}\n`;
const oneLine = /README\.md: the "## Limits" section must be one line that links \S+docs\/limits\/en\.md once/;
assert.match(caught(readme.replace(limitsLine, limitsLine.replace(REPO_BLOB, '')), page), oneLine);
assert.match(caught(readme.replace(limitsLine, 'The limits are on another page.'), page), oneLine);
assert.match(caught(readme.replace(section, `${section}\n- **Backup** runs only while dsh runs.\n`), page), oneLine);
assert.match(caught(readme.replace(section, '\n').replace('\n## FAQ\n\n', `\n## FAQ\n\n${limitsLine}\n\n`), page), /README\.md: no "## Limits" section/);
// The feature name goes into bold text and into link texts: a markup character in a label is refused.
const label = (name) => featureTexts({ id: 'x', how: { en: 'Text.' } }, { en: { 'feature.x': name } }, 'en');
assert.throws(() => label('A*B'), /the feature name cannot have/);
assert.throws(() => label('A_B'), /the feature name cannot have/);
assert.throws(() => label('A&B'), /the feature name cannot have/);
assert.doesNotThrow(() => label('Plain name (1)'));
// The limit counts UTF-8 bytes, not characters (a Hindi letter is 3 bytes).
assert.doesNotThrow(() => sizeCheck('x.md', 'é'.repeat(RENDER_LIMIT / 2)));
assert.throws(() => sizeCheck('x.md', `${'é'.repeat(RENDER_LIMIT / 2)}a`), /x\.md: 409601 bytes/);
console.log(`feature docs: ${ids.length} rows in ${DOC_LANGUAGES.length} feature pages and README lists, ${DOC_LANGUAGES.length} Limits pages, llms.txt; cross-file links and anchors checked in all of them; each file within GitHub's render limit`);
