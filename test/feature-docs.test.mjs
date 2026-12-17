// AGENTS.md rule 4, enforced: every id in FEATURES (client.js), and `language` (the Application language row), has
// - a row in the feature page docs/features/<lang>.md of each language: the anchor `feature-<id>` starts the "how" cell
//   (the Settings "?" link opens it), with the feature's Settings screenshot;
// - a list item in README.md and in each translated README.<id>.md that keeps the same anchor (the "?" link of an older
//   Composer Plus opens README.<id>.md#feature-<id>) and links the page row;
// - an entry in llms.txt.
// Each README and feature page stays within GitHub's render limit, and each relative link of a feature page opens a file.
// Add the feature to docs/features.json, then run `npm run build:readme`.
import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { DOC_LANGUAGES, RENDER_LIMIT, anchorOf, featuresOf, pluginTexts, readmeOf, sizeCheck, source } from '../scripts/build-docs.mjs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const src = read('client.js');
const features = [...src.match(/const FEATURES = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const shotOf = Object.fromEntries([...src.match(/const SHOT_OF = \{([^}]*)\}/)[1].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
shotOf.language = source().features.find((f) => f.id === 'language').shot;
const ids = [...features, 'language'];
const en = pluginTexts().en;
assert.ok(features.length > 20, 'FEATURES was read');

/** The problems of one language's README and feature page. A function, so that the checks below can give it broken copies. */
function problemsOf(lang, readme, page) {
  const out = []; const pageFile = featuresOf(lang); const readmeFile = readmeOf(lang);
  const rows = page.split('\n<tr>\n').slice(1);
  const items = readme.split('\n');
  for (const id of ids) {
    const anchor = anchorOf(id);
    const row = rows.find((r) => r.includes(`<td valign="top">\n\n<a id="${anchor}"></a>`));
    if (row === undefined) out.push(`${pageFile}: no row for "${id}" (the anchor must start the "how" cell)`);
    else if (!row.includes(`src="../../assets/features/${shotOf[id]}.webp"`)) out.push(`${pageFile}: the row of "${id}" does not show ${shotOf[id]}.webp`);
    const item = items.find((l) => l.startsWith(`- <a id="${anchor}"></a>[`));
    if (!item?.endsWith(`](${pageFile}#${anchor})`)) out.push(`${readmeFile}: no list item with the anchor of "${id}" that links ${pageFile}#${anchor}`);
  }
  for (const [file, text] of [[readmeFile, readme], [pageFile, page]]) {
    try { sizeCheck(file, text); } catch (e) { out.push(e.message); }
  }
  const base = new URL(`../${pageFile}`, import.meta.url);
  for (const m of page.matchAll(/\]\(([^)\s]+)\)|(?:href|src)="([^"]+)"/g)) {
    const link = m[1] ?? m[2];
    if (/^[a-z][\w+.-]*:/i.test(link) || link.startsWith('#')) continue;
    if (!existsSync(new URL(link.split('#')[0], base))) out.push(`${pageFile}: dead link ${link}`);
  }
  return out;
}

const missing = [];
for (const lang of DOC_LANGUAGES) missing.push(...problemsOf(lang, read(readmeOf(lang)), read(featuresOf(lang))));
const llms = read('llms.txt').split('\n');
for (const id of features) if (!llms.some((line) => line.startsWith(`- ${en[`feature.${id}`]}: `))) missing.push(`llms.txt: no entry "- ${en[`feature.${id}`]}: …" for "${id}"`);
assert.deepEqual(missing, [], `undocumented features (add them to docs/features.json, then run npm run build:readme):\n${missing.join('\n')}`);

// Each check catches its break (broken copies in memory; the files do not change).
const [readme, page] = [read(readmeOf('en')), read(featuresOf('en'))];
const caught = (r, p) => problemsOf('en', r, p).join('\n');
assert.match(caught(readme, page.replace('<a id="feature-language"></a>', '')), /docs\/features\/en\.md: no row for "language"/);
assert.match(caught(readme, page.replace('src="../../assets/features/changesPanel.webp"', 'src="../../assets/features/x.webp"')), /does not show changesPanel\.webp/);
assert.match(caught(readme.replace('<a id="feature-changespanel"></a>', ''), page), /README\.md: no list item with the anchor of "changesPanel"/);
assert.match(caught(readme.replace('](docs/features/en.md#feature-language)', '](README.md#feature-language)'), page), /README\.md: no list item with the anchor of "language"/);
assert.match(caught(readme + 'x'.repeat(RENDER_LIMIT), page), /README\.md: \d+ bytes, but GitHub renders at most 409600 bytes/);
assert.match(caught(readme, page.replace('](../../tether/)', '](../tether/)')), /dead link \.\.\/tether\//);
// The limit counts UTF-8 bytes, not characters (a Hindi letter is 3 bytes).
assert.doesNotThrow(() => sizeCheck('x.md', 'é'.repeat(RENDER_LIMIT / 2)));
assert.throws(() => sizeCheck('x.md', `${'é'.repeat(RENDER_LIMIT / 2)}a`), /x\.md: 409601 bytes/);
console.log(`feature docs: ${ids.length} rows in ${DOC_LANGUAGES.length} feature pages and README lists, llms.txt, each file within GitHub's render limit`);
