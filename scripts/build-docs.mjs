// Documentation from one source: docs/features.json + the language packs make
// - the feature page of each language, docs/features/<lang>.md: an HTML table (name, how to use it, screenshot),
// - the feature list of README.md and of each translated README.<id>.md: one absolute link per feature to its row in that page,
// - the contents list of each README (headings read from the file itself),
// - the feature list of llms.txt,
// - docs/ROUTES.md (the Host routes of index.js).
// The table is not in the READMEs: GitHub renders at most 400 KB of Markdown (RENDER_LIMIT), and the Russian and Hindi
// READMEs with the table were larger, so github.com showed them without their text. build() refuses a larger file.
// The limits are hand-written in docs/limits/<lang>.md for the same reason (the Hindi README was at 90 % of the limit
// with them). build() checks each page (limitsProblems): its title, its link back to the README, its size, and the one
// absolute link from the README's Limits section.
// `npm run build:readme` writes them; `--check` (in `npm test`) fails when a file differs from what this script makes.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LANGUAGES } from './build-locales.mjs';
import { stripHtmlTags } from '../src/markup.mjs';

const url = (p) => new URL(`../${p}`, import.meta.url);
export const DOC_LANGUAGES = ['en', 'zh', ...LANGUAGES.map(([id]) => id)];
export const readmeOf = (lang) => (lang === 'en' ? 'README.md' : `README.${lang}.md`);
/** The feature page of a language: the table that the Settings "?" links open (client.js helpUrl). */
export const featuresOf = (lang) => `docs/features/${lang}.md`;
/** The hand-written Limits page of a language (the README's Limits section links it). */
export const limitsOf = (lang) => `docs/limits/${lang}.md`;
/** The anchor of a feature, in its table row and in the README list. GitHub keeps the id as `user-content-feature-…`, in lower case. */
export const anchorOf = (id) => `feature-${id.toLowerCase()}`;
/** The files of this repository on main. A link in README.md is absolute: DSH shows README.md on its plugin page, which
 *  renders a relative link as plain text. */
export const REPO_BLOB = 'https://github.com/furkancak1r/dsh-composer-plus/blob/main/';
/** The heading of each README's Limits section (its own `##` text, in its language), also the title of its Limits page. */
export const LIMITS = { en: 'Limits', zh: '限制', tr: 'Sınırlar', es: 'Límites', 'pt-BR': 'Limites', fr: 'Limites', de: 'Grenzen', ru: 'Ограничения', ja: '制限事項', ko: '제한 사항', id: 'Batasan', vi: 'Giới hạn', hi: 'सीमाएं' };
/** The features whose "how" text says "see Limits": that word links to the Limits page (linkLimits). */
export const LIMITS_FEATURES = ['contentSearch', 'protectedFiles', 'blockedCommands'];
export const source = () => JSON.parse(readFileSync(url('docs/features.json'), 'utf8'));
/** GitHub's Markdown API answers 403 too_large above 409,600 bytes ("up to 400 KB"), and github.com then shows the
 *  file without its rendered text (both measured on 2026-12-17). */
export const RENDER_LIMIT = 409600;
export function sizeCheck(file, text) {
  const bytes = Buffer.byteLength(text);
  if (bytes > RENDER_LIMIT) throw new Error(`${file}: ${bytes} bytes, but GitHub renders at most ${RENDER_LIMIT} bytes (400 KB); move text to another file`);
  return text;
}

/** The problems of one language's Limits page (`page`: its text, null when the file is missing) and of the README's
 *  link to it. The README's Limits section is one line that links the page with an absolute URL (DSH's plugin page
 *  renders a relative link as plain text): a limit written back into the README (for example in a merge) fails, so the
 *  README does not grow again toward RENDER_LIMIT. */
export function limitsProblems(lang, readme, page) {
  const file = limitsOf(lang); const readmeFile = readmeOf(lang); const out = [];
  if (page === null) out.push(`${file}: missing; it has the Limits text of ${readmeFile}`);
  else {
    if (!page.startsWith(`# Composer Plus: ${LIMITS[lang]}\n\n[← README](../../${readmeFile})\n\n`)) out.push(`${file}: must start with the title "# Composer Plus: ${LIMITS[lang]}" and the link [← README](../../${readmeFile})`);
    try { sizeCheck(file, page); } catch (e) { out.push(e.message); }
  }
  const heading = `\n## ${LIMITS[lang]}\n`; const at = readme.indexOf(heading);
  if (at < 0) out.push(`${readmeFile}: no "## ${LIMITS[lang]}" section`);
  else {
    const rest = readme.slice(at + heading.length); const end = rest.indexOf('\n## ');
    const lines = (end < 0 ? rest : rest.slice(0, end)).split('\n').filter((l) => l.trim() !== '');
    if (lines.length !== 1 || lines[0].split(`](${REPO_BLOB}${file})`).length !== 2) out.push(`${readmeFile}: the "## ${LIMITS[lang]}" section must be one line that links ${REPO_BLOB}${file} once; write the limits in ${file}`);
  }
  return out;
}

/** en and zh texts live in client.js (dsh's own namespaces are not in this repository); the other 11 in locales/<id>.json. */
export function pluginTexts() {
  const src = readFileSync(url('client.js'), 'utf8');
  const start = 'ctx.locale.register(LOCALE_NS, ';
  const from = src.indexOf(start) + start.length;
  const to = src.indexOf("}), 'dsh-composer-plus: dictionaries');");
  if (from < start.length || to < from) throw new Error('client.js: the dictionary block was not found');
  const texts = new Function(`return (${src.slice(from, to + 1)});`)();
  for (const [id] of LANGUAGES) texts[id] = JSON.parse(readFileSync(url(`locales/${id}.json`), 'utf8'))['dsh-composer-plus'];
  return texts;
}

const BEGIN = '<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->';
const END = '<!-- END GENERATED FEATURES -->';
const CBEGIN = '<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->';
const CEND = '<!-- END GENERATED CONTENTS -->';
const region = (text, file, begin = BEGIN, end = END, what = 'generated feature') => {
  const from = text.indexOf(begin); const to = text.indexOf(end);
  if (from < 0 || to < from) throw new Error(`${file}: the ${what} markers are missing`);
  return [text.slice(0, from + begin.length), text.slice(to)];
};
/** An HTML text or attribute value from a language pack: refuse markup characters instead of escaping them (no label needs them). */
const attr = (s, where) => {
  if (/[&"<>]/.test(s)) throw new Error(`${where}: an HTML text cannot have &, ", < or >`);
  return s;
};
/** A pipe-table cell (docs/ROUTES.md): one line, and GitHub splits a cell at every "|", also inside a code span, unless it is escaped. */
const cell = (s, where) => {
  if (/[\r\n]/.test(s)) throw new Error(`${where}: a table cell cannot have a line break`);
  return s.replaceAll('|', '\\|');
};

/** The name (the `feature.<id>` label of the language pack) and the "how" text of a feature in one language. */
export function featureTexts(f, texts, lang) {
  const key = f.name ?? `feature.${f.id}`;
  const name = texts[lang][key]; const how = f.how?.[lang];
  if (typeof name !== 'string' || name === '') throw new Error(`${lang}: no label "${key}" for feature ${f.id}`);
  // The name goes into bold text, a link text and an alt text: a markup character in it would break them.
  if (/[&"<>*_`]/.test(name)) throw new Error(`${lang} label "${key}": the feature name cannot have &, ", <, >, *, _ or a backtick`);
  if (typeof how !== 'string' || how.trim() === '') throw new Error(`docs/features.json: feature ${f.id} has no "${lang}" text`);
  const where = `docs/features.json: ${f.id} (${lang})`;
  // A blank line would end the Markdown paragraph inside the HTML cell.
  if (/[\r\n]/.test(how)) throw new Error(`${where}: the text cannot have a line break`);
  return { name, how, where };
}

/** A relative link of a "how" text starts at the repository root; the feature page is two folders down. */
const fromPage = (md) => md.replace(/\]\((?![a-z][\w+.-]*:|[#/])/gi, '](../../');
/** The Limits word of a "how" text (LIMITS_FEATURES) links to the Limits page in its language. The text must name the
 *  word once: a text that loses it fails the build instead of losing the link. */
function linkLimits(how, lang, where) {
  const word = LIMITS[lang];
  if (!word || how.split(word).length !== 2) throw new Error(`${where}: the text must name "${word}" (the Limits page) once`);
  return how.replace(word, `[${word}](${REPO_BLOB}${limitsOf(lang)})`);
}
const GENERATED_PAGE = '<!-- Generated by npm run build:readme from docs/features.json and the language packs: edit those, not this file. -->';

function featurePage(data, texts, lang, title) {
  const rows = data.features.map((f) => {
    const { name, how: text, where } = featureTexts(f, texts, lang);
    const how = LIMITS_FEATURES.includes(f.id) ? linkLimits(text, lang, where) : text;
    const alt = attr(texts[lang]['shot.alt'].replace('{feature}', name), where);
    const pic = `../../assets/features/${f.shot}.webp`;
    // An HTML table, not a pipe table: GitHub centers a pipe-table cell vertically, so in a tall row the name was out of
    // view at the #feature- link; valign="top" keeps it at the top. Markdown inside a cell needs the blank lines around it.
    // The anchor starts the "how" cell, so the link shows the start of the text.
    return ['<tr>', '<td align="center" valign="top">', '', `**${name}**`, '', '</td>', '<td valign="top">', '',
      `<a id="${anchorOf(f.id)}"></a>${fromPage(how)}`, '', '</td>',
      `<td align="center" valign="top"><a href="${pic}"><img src="${pic}" width="160" alt="${alt}"></a></td>`, '</tr>'].join('\n');
  });
  const head = data.header[lang].map((h) => `<th>${attr(h, `docs/features.json: header (${lang})`)}</th>`).join('');
  return [GENERATED_PAGE, '', `# Composer Plus: ${title}`, '', `[← README](../../${readmeOf(lang)})`, '',
    '<table>', `<tr>${head}</tr>`, ...rows, '</table>', ''].join('\n');
}

export function featureList(data, texts, lang) {
  return data.features.map((f) => {
    const { name } = featureTexts(f, texts, lang);
    // The README keeps each anchor: the Settings "?" link of an older Composer Plus opens README.<id>.md#feature-<id>.
    return `- <a id="${anchorOf(f.id)}"></a>[${name.replace(/[\\[\]]/g, '\\$&')}](${REPO_BLOB}${featuresOf(lang)}#${anchorOf(f.id)})`;
  }).join('\n');
}

/** The GitHub anchor of a heading: markup removed, lower case, punctuation removed, then each space to one hyphen
 *  (docs.github.com, "Section links"; checked against GitHub's Markdown API in test/readme-contents.test.mjs).
 *  A repeated anchor gets a `-1`, `-2`, ... suffix (contentsBlock). */
export function headingAnchor(text) {
  return stripHtmlTags(text)
    .replace(/[*`~]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, '')
    .trim().toLowerCase()
    .replace(/[^\p{L}\p{M}\p{Nd}\p{Nl}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

/** The headings of a Markdown text, fenced code excluded: each with its `#` marks and its text. */
function headingsOf(s) {
  return [...s.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').matchAll(/^(#{1,6}) (.+)$/gm)]
    .map(([, marks, title]) => ({ marks, title: title.replace(/\s+#+\s*$/, '').trim() }));
}

/** The anchors that GitHub gives a Markdown text: each heading (`-1`, `-2`, … after a repeated one) and each `id` of an
 *  HTML tag. A link to a part of a file must name one of them (test/feature-docs.test.mjs). */
export function anchorsOf(text) {
  const seen = new Map(); const out = new Set();
  for (const { title } of headingsOf(text)) {
    const base = headingAnchor(title); const n = seen.get(base) ?? 0; seen.set(base, n + 1);
    out.add(n === 0 ? base : `${base}-${n}`);
  }
  for (const [, id] of text.matchAll(/(?<![\w-])id="([^"]+)"/g)) out.add(id);
  return out;
}

/** The contents block of one README: a heading and one link per `##` section of the file, in file order.
 *  The link text is the heading text itself, so the block cannot drift from the headings. `head` and `tail` are the
 *  file before and after the block. The anchor suffixes count every heading (h1-h6) in file order, the block's own
 *  heading too, as GitHub does. */
export function contentsBlock(data, lang, head, tail, file) {
  const word = data.contents?.[lang];
  if (typeof word !== 'string' || word.trim() === '') throw new Error(`docs/features.json: no contents heading text for "${lang}"`);
  const headings = [...headingsOf(head), { marks: '##', title: word, own: true }, ...headingsOf(tail)];
  const seen = new Map(); const used = new Set(); const items = [];
  for (const { marks, title, own } of headings) {
    const base = headingAnchor(title);
    if (base === '') throw new Error(`${file}: the heading "${title}" has no anchor`);
    const n = seen.get(base) ?? 0; seen.set(base, n + 1);
    const anchor = n === 0 ? base : `${base}-${n}`;
    if (used.has(anchor)) throw new Error(`${file}: the headings make the same anchor "#${anchor}"; rename one heading`);
    used.add(anchor);
    if (marks === '##' && !own) items.push(`- [${title.replaceAll(']', '\\]')}](#${anchor})`);
  }
  if (items.length === 0) throw new Error(`${file}: no ## headings found for the contents list`);
  return `## ${word}\n\n${items.join('\n')}`;
}

function llmsList(data, texts) {
  return data.features.map((f) => {
    if (typeof f.llms !== 'string' || f.llms.trim() === '') throw new Error(`docs/features.json: feature ${f.id} has no llms text`);
    return `- ${texts.en[f.name ?? `feature.${f.id}`]}: ${f.llms}`;
  }).join('\n');
}

/** The routes that index.js registers, read from a real apply() with a fake dsh (a temporary DSH_HOME, removed after). */
export async function hostRoutes() {
  const home = mkdtempSync(join(tmpdir(), 'composer-plus-routes-'));
  const before = process.env.DSH_HOME; process.env.DSH_HOME = home;
  try {
    // A route that exists only while its switch is on (Assistant) is read with that switch on.
    mkdirSync(join(home, 'storages', 'dsh-composer-plus'), { recursive: true });
    writeFileSync(join(home, 'storages', 'dsh-composer-plus', 'assistant-switch.json'), JSON.stringify({ on: true }));
    const { apply, ASSISTANT_SWITCH_PATH } = await import('../index.js');
    const routes = [];
    let readSwitch;
    apply({ on() {}, effect() {}, connection: { fetch: { register(r) {
      routes.push({ path: r.path, methods: [...r.methods] });
      if (r.path === ASSISTANT_SWITCH_PATH) readSwitch = r.fetch;
    } } }, sessionController: {}, sessionQuery: {}, subprocess: {} });
    if (!readSwitch) throw new Error('Assistant switch route is missing');
    // The real read-only handler awaits switch initialization, including registration.
    const state = await readSwitch(new Request('http://127.0.0.1' + ASSISTANT_SWITCH_PATH));
    if (!state.ok || (await state.json()).on !== true) throw new Error('Assistant route fixture did not enable the switch');
    return routes;
  } finally {
    if (before === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = before;
    rmSync(home, { recursive: true, force: true });
  }
}

async function routesDoc(data) {
  const { PLUS } = await import('../tether/gateway/server.mjs');
  const lines = [
    '# Host routes',
    '',
    'Generated by `npm run build:readme` from `docs/features.json` (`routes`) and the routes that `index.js` registers. Do not edit this file.',
    '',
    'Every route is on dsh\'s authenticated `/api` channel. "Tether" tells whether the iPhone gateway forwards that method (`PLUS` in `tether/gateway/server.mjs`, as `/plus/<name>`). The gateway always refuses a body with `on`, `model` or `ttlMs`, so a phone never changes a switch, a model or the grant time limit, also on a route that it can call.',
    '',
    '| Route | Method | Request | Feature | Tether |',
    '|---|---|---|---|---|',
  ];
  for (const r of data.routes) for (const [method, request] of Object.entries(r.request)) {
    const tether = PLUS.get(r.name)?.includes(method) ? 'yes' : 'no';
    lines.push(`| \`/api/composer-plus.${r.name}\` | ${method} | ${cell(request, `docs/features.json: route ${r.name} ${method}`)} | ${r.feature} | ${tether} |`);
  }
  return `${lines.join('\n')}\n`;
}

/** Every generated file and the text it must have. */
export async function build() {
  const data = source(); const texts = pluginTexts();
  const out = new Map();
  for (const lang of DOC_LANGUAGES) {
    const file = readmeOf(lang); const text = readFileSync(url(file), 'utf8');
    const [chead, ctail] = region(text, file, CBEGIN, CEND, 'generated contents');
    const block = contentsBlock(data, lang, chead, ctail, file);
    const [head, tail] = region(`${chead}\n\n${block}\n\n${ctail}`, file);
    // The page title is the README's own heading of the feature section (the last ## heading before the markers).
    const title = [...head.matchAll(/^## (.+)$/gm)].at(-1)?.[1].trim();
    if (!title) throw new Error(`${file}: no ## heading before the generated features`);
    out.set(file, sizeCheck(file, `${head}\n\n${featureList(data, texts, lang)}\n\n${tail}`));
    out.set(featuresOf(lang), sizeCheck(featuresOf(lang), featurePage(data, texts, lang, title)));
    const limits = url(limitsOf(lang));
    const problems = limitsProblems(lang, out.get(file), existsSync(limits) ? readFileSync(limits, 'utf8') : null);
    if (problems.length > 0) throw new Error(problems.join('\n'));
  }
  const llms = readFileSync(url('llms.txt'), 'utf8'); const [head, tail] = region(llms, 'llms.txt');
  out.set('llms.txt', `${head}\n${llmsList(data, texts)}\n${tail}`);
  out.set('docs/ROUTES.md', await routesDoc(data));
  return out;
}

// Run only as a script (tests import this file). Compare real file URLs: a path with a space, a non-ASCII letter or a
// symlink (macOS /tmp) must still run the check, or `npm test` would pass on stale docs.
const isMain = (() => { try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } })();
if (isMain) {
  const out = await build();
  const read = (file) => { try { return readFileSync(url(file), 'utf8'); } catch { return null; } };
  const stale = [...out].filter(([file, text]) => read(file) !== text).map(([file]) => file);
  if (process.argv.includes('--check')) {
    if (stale.length > 0) throw new Error(`Generated docs are stale: ${stale.join(', ')}. Edit docs/features.json, then run npm run build:readme`);
    console.log(`docs check passed (${out.size} files)`);
  } else {
    for (const file of stale) { mkdirSync(new URL('.', url(file)), { recursive: true }); writeFileSync(url(file), out.get(file)); }
    console.log(stale.length === 0 ? 'docs are up to date' : `wrote ${stale.join(', ')}`);
  }
}
