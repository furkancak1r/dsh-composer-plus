// The generated README contents list: headingAnchor() makes the anchor that GitHub makes, and contentsBlock() counts
// repeated anchors over every heading (h1-h6, its own heading too) as GitHub does. The expected anchors are GitHub's own:
// GitHub's Markdown API (mode `markdown`, the README mode) rendered these headings on 2026-12-16.
import assert from 'node:assert/strict';
import { contentsBlock, headingAnchor } from '../scripts/build-docs.mjs';
const github = {
  'Ölçüm & Test': 'ölçüm--test', 'Install / update': 'install--update', 'Émojis 🚀 ok': 'émojis--ok', 'snake_case': 'snake_case',
  'x² y': 'x-y', '-lead': '-lead', '_emph_ word': 'emph-word', 'Privacy & security': 'privacy--security',
  'İçindekiler': 'i̇çindekiler', 'Gizlilik ve güvenlik': 'gizlilik-ve-güvenlik', 'विषय-सूची': 'विषय-सूची', 'Mục lục': 'mục-lục',
  'Содержание': 'содержание', '目次': '目次', 'Ⅳ roman': 'ⅳ-roman',
};
for (const [heading, anchor] of Object.entries(github)) assert.equal(headingAnchor(heading), anchor, `anchor of "${heading}"`);

const data = { contents: { en: 'Contents' } };
// GitHub: `### Install` then `## Install` gives #install and #install-1; a closing `##` is not part of the heading.
assert.equal(contentsBlock(data, 'en', '# T\n\n### Install\n', '\n## Install ##\n\n## Contents\n', 'x.md'),
  '## Contents\n\n- [Install](#install-1)\n- [Contents](#contents-1)', 'suffixes count every heading level and the block heading');
// A `~~~` line inside a ``` block does not end the block.
assert.equal(contentsBlock(data, 'en', '', '\n```\n~~~\n## Not a heading\n```\n\n## Limits\n', 'x.md'),
  '## Contents\n\n- [Limits](#limits)', 'headings inside a code block are not listed');
assert.throws(() => contentsBlock({ contents: {} }, 'en', '', '## Limits\n', 'x.md'), /no contents heading text/);
console.log(`readme contents: ${Object.keys(github).length} GitHub anchors and the suffix rules match`);
