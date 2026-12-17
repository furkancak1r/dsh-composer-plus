// Real-browser check of the README lists and the feature pages (the Settings "?" links open the pages). For each of the
// 13 languages:
// - the README (README.md, README.<id>.md) renders, each link of its generated contents list opens its heading, and each
//   #feature-<id> anchor (the "?" link of an older Composer Plus) scrolls its list item, with the link to the page row,
//   into view;
// - the feature page (docs/features/<id>.md) renders, and each #feature-<id> link scrolls the start of that feature's
//   "How to use it" text into view, with the feature name.
// Default: GitHub's Markdown API renders the working-tree files (it takes at most 400 KB), and the check puts the result
// into GitHub's own blob page of README.md on main. REF=<branch or commit> (pushed) checks GitHub's own pages of that
// ref instead: the rendered text that github.com shows (it shows a file larger than 400 KB without its text).
// Headless Chrome: no window and no focus change, so it does not disturb the desktop. Needs github.com and
// api.github.com (26 Markdown API calls; set GITHUB_TOKEN when the 60 calls/hour anonymous limit is reached).
// PLAYWRIGHT=/path/to/playwright node test/browser-readme-anchors.mjs
// SHOTS=<folder> also saves the top and the feature list of the English and Turkish README and the top of their feature page.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOC_LANGUAGES, anchorOf, featuresOf, readmeOf } from '../scripts/build-docs.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT) throw Error('Set PLAYWRIGHT');
const { chromium } = require(process.env.PLAYWRIGHT);
const REPO = 'furkancak1r/dsh-composer-plus';
const REF = process.env.REF;
const SHOT_LANGS = ['en', 'tr'];
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const anchors = JSON.parse(read('docs/features.json')).features.map((f) => anchorOf(f.id));
const render = async (file) => {
  // `markdown` mode renders like GitHub's README page; `gfm` is the comment mode and turns each line break into <br>.
  const res = await fetch('https://api.github.com/markdown', { method: 'POST', body: JSON.stringify({ text: read(file), mode: 'markdown', context: REPO }),
    headers: { accept: 'text/html', 'content-type': 'application/json', 'user-agent': 'dsh-composer-plus-check',
      ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) } });
  assert.ok(res.ok, `GitHub Markdown API answered ${res.status} for ${file}`);
  // Relative image paths resolve against the host page; point them at the files of main, so the rows get their real height.
  return (await res.text()).replace(/src="(?:\.\.\/\.\.\/)?(assets|docs)\//g, `src="/${REPO}/raw/main/$1/`);
};
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
const failed = [];
try {
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 841 } });
  const loaded = () => page.waitForFunction(() => [...document.querySelectorAll('article.markdown-body img')].every((img) => img.complete), null, { timeout: 30000 });
  /** Open the rendered file: GitHub's own page of REF, or the API render in the blob page of README.md on main. */
  const open = async (file) => {
    if (REF) {
      await page.goto(`https://github.com/${REPO}/blob/${REF}/${file}`);
      try { await page.locator('article.markdown-body').waitFor({ timeout: 20000 }); } catch { throw Error(`github.com shows ${file} at ${REF} without its rendered text`); }
    } else {
      const html = await render(file);
      await page.goto(`https://github.com/${REPO}/blob/main/README.md`);
      await page.locator('article.markdown-body').waitFor();
      await page.evaluate((html) => { document.querySelector('article.markdown-body').innerHTML = html; }, html);
    }
    await loaded();
  };
  /** A picture of the article from `from` (a CSS selector inside it, else its top) down `height` px. */
  const shot = async (name, from, height) => {
    const clip = await page.evaluate(([from, height]) => {
      const box = document.querySelector('article.markdown-body').getBoundingClientRect();
      const top = from ? document.querySelector(from).getBoundingClientRect().top - 16 : box.top;
      return { x: Math.floor(box.left), y: Math.floor(top + scrollY), width: Math.ceil(box.width), height };
    }, [from, height]);
    await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`), fullPage: true, clip });
  };
  const shoot = (lang) => process.env.SHOTS && SHOT_LANGS.includes(lang);
  /** Set #anchor as the Settings link does, then measure where GitHub scrolled. */
  const goTo = async (anchor) => {
    await page.evaluate((anchor) => { history.replaceState(null, '', location.pathname); scrollTo(0, 0); location.hash = anchor; }, anchor);
    await page.waitForFunction((anchor) => { const top = document.getElementById(`user-content-${anchor}`)?.getBoundingClientRect().top;
      return top >= 0 && top < innerHeight / 2; }, anchor, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(150);
  };
  for (const lang of DOC_LANGUAGES) {
    const file = readmeOf(lang); const pageFile = featuresOf(lang);
    // A file that GitHub cannot render (larger than 400 KB) fails the check, but the other files are still checked.
    try { await open(file); } catch (e) { failed.push(`${file}: ${e.message}`); continue; }
    if (shoot(lang)) {
      await shot(`${lang}-readme-top`, null, await page.evaluate(() => Math.ceil(document.querySelector('article.markdown-body img[src*="damon.webp"]').getBoundingClientRect().bottom
        - document.querySelector('article.markdown-body').getBoundingClientRect().top) + 700));
      await shot(`${lang}-readme-features`, `article.markdown-body li:has(> a[id="user-content-${anchors[0]}"])`, 900);
    }
    // Each link of the generated contents list must have the heading anchor that GitHub makes for that heading.
    const contents = await page.evaluate(() => {
      const list = [...document.querySelectorAll('article.markdown-body ul')].find((ul) => [...ul.querySelectorAll('a')].every((a) => a.getAttribute('href')?.startsWith('#')));
      return [...(list?.querySelectorAll('a') ?? [])].map((a) => ({ text: a.textContent, href: a.getAttribute('href'),
        heading: document.getElementById(`user-content-${decodeURIComponent(a.getAttribute('href').slice(1))}`)?.closest('.markdown-heading')?.textContent.trim() }));
    });
    if (contents.length === 0) failed.push(`${file}: no contents list`);
    for (const c of contents) if (c.heading !== c.text) failed.push(`${file}${c.href}: the link "${c.text}" goes to ${JSON.stringify(c.heading)}`);
    for (const anchor of anchors) {
      await goTo(anchor);
      const r = await page.evaluate(([anchor, target]) => {
        const el = document.getElementById(`user-content-${anchor}`);
        if (!el) return { error: 'no anchor' };
        const item = el.closest('li')?.getBoundingClientRect();
        const link = el.closest('li')?.querySelector('a[href]')?.getAttribute('href') ?? '';
        return { shown: !!item && item.top >= 0 && item.bottom <= innerHeight, top: item && Math.round(item.top), linksRow: link.endsWith(target) };
      }, [anchor, `${pageFile}#${anchor}`]);
      if (r.error || !r.shown || !r.linksRow) failed.push(`${file}#${anchor}: ${JSON.stringify(r)}`);
    }
    try { await open(pageFile); } catch (e) { failed.push(`${pageFile}: ${e.message}`); continue; }
    if (shoot(lang)) await shot(`${lang}-features-top`, null, 1500);
    for (const anchor of anchors) {
      await goTo(anchor);
      const r = await page.evaluate((anchor) => {
        const el = document.getElementById(`user-content-${anchor}`);
        if (!el) return { error: 'no anchor' };
        const row = el.closest('tr');
        const how = row.cells[1];
        // The first line of the text: the rects of its first text node (the cell's <p> box is as tall as the whole text).
        const walker = document.createTreeWalker(how, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
        const range = document.createRange(); range.selectNodeContents(walker.nextNode());
        const first = [...range.getClientRects()].find((rect) => rect.height > 0);
        const name = row.cells[0].querySelector('strong').getBoundingClientRect();
        const hit = document.elementFromPoint(first.left + 2, first.top + first.height / 2);
        // A row near the end of the page cannot scroll to the top: less than one window of page is left below its text.
        const below = Math.round(document.scrollingElement.scrollHeight - (scrollY + first.top));
        return { inHow: how.contains(el), howTop: Math.round(first.top), howShown: how.contains(hit), nameShown: name.top >= 0 && name.bottom <= innerHeight, below, atEnd: below < innerHeight };
      }, anchor);
      if (r.error || !r.inHow || !r.howShown || !r.nameShown || (r.howTop >= 300 && !r.atEnd)) failed.push(`${pageFile}#${anchor}: ${JSON.stringify(r)}`);
    }
  }
} finally { await browser.close(); }
assert.deepEqual(failed, [], `README lists, feature pages and contents links that fail:\n${failed.join('\n')}`);
console.log(`PASS${REF ? ` (github.com pages of ${REF})` : ' (Markdown API render of the working tree)'}: ${DOC_LANGUAGES.length} READMEs and ${DOC_LANGUAGES.length} feature pages render; ${anchors.length} feature anchors in each README show their list item, and in each feature page the start of the "How to use it" text and the name; each contents link opens its heading`);
