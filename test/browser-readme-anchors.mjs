// Real-browser check of the README feature anchors (the Settings "?" links open them). For each of the 13 READMEs,
// GitHub's Markdown API renders the working-tree file, the check puts the result into GitHub's own blob page, and every
// #feature-<id> link must scroll the start of that feature's "How to use it" text into view, with the feature name.
// Headless Chrome: no window and no focus change, so it does not disturb the desktop. Needs github.com and
// api.github.com (13 Markdown API calls; set GITHUB_TOKEN when the 60 calls/hour anonymous limit is reached).
// PLAYWRIGHT=/path/to/playwright node test/browser-readme-anchors.mjs
// SHOTS=<folder> also saves the top of the English and Turkish README: before (GitHub's own page of main) and after (the working tree).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOC_LANGUAGES, anchorOf, readmeOf } from '../scripts/build-docs.mjs';
const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT) throw Error('Set PLAYWRIGHT');
const { chromium } = require(process.env.PLAYWRIGHT);
const REPO = 'furkancak1r/dsh-composer-plus';
const SHOT_LANGS = ['en', 'tr'];
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const anchors = JSON.parse(read('docs/features.json')).features.map((f) => anchorOf(f.id));
const render = async (file) => {
  // `markdown` mode renders like GitHub's README page; `gfm` is the comment mode and turns each line break into <br>.
  const res = await fetch('https://api.github.com/markdown', { method: 'POST', body: JSON.stringify({ text: read(file), mode: 'markdown', context: REPO }),
    headers: { accept: 'text/html', 'content-type': 'application/json', 'user-agent': 'dsh-composer-plus-check',
      ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) } });
  assert.ok(res.ok, `GitHub Markdown API answered ${res.status} for ${file}`);
  // Relative image paths resolve against the blob page; point them at the files, so the rows get their real height.
  return (await res.text()).replace(/src="(assets|docs)\//g, `src="/${REPO}/raw/main/$1/`);
};
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
const failed = [];
try {
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 841 } });
  const loaded = () => page.waitForFunction(() => [...document.querySelectorAll('article.markdown-body img')].every((img) => img.complete), null, { timeout: 20000 });
  // The top of the README down to 700 px below the second hero picture: the centered block and the contents list.
  const shot = async (lang, when) => {
    await loaded();
    const clip = await page.evaluate(() => {
      const box = document.querySelector('article.markdown-body').getBoundingClientRect();
      const hero = document.querySelector('article.markdown-body img[src*="damon.webp"]').getBoundingClientRect();
      return { x: Math.floor(box.left), y: Math.floor(box.top + scrollY), width: Math.ceil(box.width), height: Math.ceil(hero.bottom - box.top) + 700 };
    });
    await page.screenshot({ path: join(process.env.SHOTS, `${lang}-${when}.png`), fullPage: true, clip });
  };
  const shoot = (lang) => process.env.SHOTS && SHOT_LANGS.includes(lang);
  for (const lang of DOC_LANGUAGES) {
    const file = readmeOf(lang);
    // One README that the API cannot render (it takes at most 400 KB) fails the check, but the other READMEs are still checked.
    let html;
    try { html = await render(file); } catch (e) { failed.push(`${file}: ${e.message}`); continue; }
    await page.goto(`https://github.com/${REPO}/blob/main/${file}`);
    await page.locator('article.markdown-body').waitFor();
    if (shoot(lang)) await shot(lang, 'before-main');
    await page.evaluate((html) => { document.querySelector('article.markdown-body').innerHTML = html; }, html);
    await loaded();
    if (shoot(lang)) await shot(lang, 'after');
    // Each link of the generated contents list must have the heading anchor that GitHub makes for that heading.
    const contents = await page.evaluate(() => {
      const list = [...document.querySelectorAll('article.markdown-body ul')].find((ul) => [...ul.querySelectorAll('a')].every((a) => a.getAttribute('href')?.startsWith('#')));
      return [...(list?.querySelectorAll('a') ?? [])].map((a) => ({ text: a.textContent, href: a.getAttribute('href'),
        heading: document.getElementById(`user-content-${decodeURIComponent(a.getAttribute('href').slice(1))}`)?.closest('.markdown-heading')?.textContent.trim() }));
    });
    if (contents.length === 0) failed.push(`${file}: no contents list`);
    for (const c of contents) if (c.heading !== c.text) failed.push(`${file}${c.href}: the link "${c.text}" goes to ${JSON.stringify(c.heading)}`);
    for (const anchor of anchors) {
      await page.evaluate((anchor) => { history.replaceState(null, '', location.pathname); scrollTo(0, 0); location.hash = anchor; }, anchor);
      await page.waitForFunction((anchor) => { const top = document.getElementById(`user-content-${anchor}`)?.getBoundingClientRect().top;
        return top >= 0 && top < innerHeight / 2; }, anchor, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(150);
      const r = await page.evaluate((anchor) => {
        const el = document.getElementById(`user-content-${anchor}`);
        if (!el) return { error: 'no anchor' };
        const row = el.closest('tr');
        const how = row.cells[1];
        const range = document.createRange(); range.selectNodeContents(how);
        const first = [...range.getClientRects()].find((rect) => rect.height > 0);
        const name = row.cells[0].querySelector('strong').getBoundingClientRect();
        const hit = document.elementFromPoint(how.getBoundingClientRect().left + 20, first.top + first.height / 2);
        return { inHow: how.contains(el), howTop: Math.round(first.top), howShown: how.contains(hit), nameShown: name.top >= 0 && name.bottom <= innerHeight };
      }, anchor);
      if (r.error || !r.inHow || !r.howShown || !r.nameShown || r.howTop >= 300) failed.push(`${file}#${anchor}: ${JSON.stringify(r)}`);
    }
  }
} finally { await browser.close(); }
assert.deepEqual(failed, [], `README anchors and contents links that fail:\n${failed.join('\n')}`);
console.log(`PASS: ${anchors.length} feature anchors in ${DOC_LANGUAGES.length} READMEs show the start of their "How to use it" text and the name; each contents link opens its heading`);
