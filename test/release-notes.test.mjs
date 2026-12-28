// Release notes in every UI language (release-notes.json): the check that npm test and release.yml run, the repository's
// own file, and the Host's reading of it (shippedNotes). The dialog side is in test/update.test.mjs.
import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { checkReleaseNotes, NOTES_LANGUAGES } from '../scripts/release-notes.mjs';
import { shippedNotes, NOTES_MAX } from '../index.js';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const version = JSON.parse(read('package.json')).version;

assert.deepEqual(NOTES_LANGUAGES, ['en', 'zh', 'tr', 'es', 'pt-BR', 'fr', 'de', 'ru', 'ja', 'ko', 'id', 'vi', 'hi'], 'en, zh and the 11 languages of locales/');
// The repository's file: this version, all 13 languages, translated.
const file = JSON.parse(read('release-notes.json'));
assert.deepEqual(checkReleaseNotes(file, { version, tag: `v${version}` }), [], 'release-notes.json is complete for this version');
// Each translation keeps the Markdown shape and the code of the English notes.
const shape = (text) => text.split('\n').map((line) => (line.startsWith('## ') ? '#' : line.startsWith('- ') ? '-' : line.trim() === '' ? '' : 'p')).join('');
const code = (text) => [...text.matchAll(/`[^`\n]+`/g)].map((m) => m[0]).sort();
for (const id of NOTES_LANGUAGES) {
  assert.equal(shape(file.notes[id]), shape(file.notes.en), `${id}: the same headings, bullets and paragraphs as the English notes`);
  assert.deepEqual(code(file.notes[id]), code(file.notes.en), `${id}: the same code spans as the English notes`);
}

// The check: a complete file passes; each problem is named.
const notes = Object.fromEntries(NOTES_LANGUAGES.map((id) => [id, `## New\n\n- ${id} note.`]));
const ok = { version: '1.2.3', notes };
const check = (data, extra = {}) => checkReleaseNotes(data, { version: '1.2.3', ...extra });
assert.deepEqual(check(ok, { tag: 'v1.2.3', body: '## New\r\n\r\n- en note.\r\n' }), [], 'complete; a CRLF body is the same text');
const without = (id) => ({ ...ok, notes: Object.fromEntries(Object.entries(notes).filter(([x]) => x !== id)) });
assert.deepEqual(check(without('tr')), ['release-notes.json: no notes for tr'], 'a missing language is named');
assert.match(check({ ...ok, notes: { en: 'x' } })[0], /no notes for zh, tr, es, pt-BR, fr, de, ru, ja, ko, id, vi, hi$/);
assert.deepEqual(check({ ...ok, notes: { ...notes, it: 'Note.' } }), ['release-notes.json: unknown languages it (use en, zh, tr, es, pt-BR, fr, de, ru, ja, ko, id, vi, hi)']);
assert.deepEqual(check({ ...ok, notes: { ...notes, de: ' \n' } }), ['release-notes.json: the de notes are empty']);
assert.deepEqual(check({ ...ok, notes: { ...notes, de: 5 } }), ['release-notes.json: the de notes are empty'], 'not text');
assert.deepEqual(check({ ...ok, notes: { ...notes, ja: 'a'.repeat(NOTES_MAX + 1) } }), [`release-notes.json: the ja notes are longer than ${NOTES_MAX} characters`], 'never cut in silence');
assert.deepEqual(check({ ...ok, notes: { ...notes, ko: notes.en } }), ['release-notes.json: the ko notes are the English text (not translated)']);
assert.deepEqual(check({ ...ok, version: '1.2.2' }), ['release-notes.json: version "1.2.2" is not package.json\'s 1.2.3']);
assert.deepEqual(check(ok, { tag: 'v1.2.4' }), ['tag v1.2.4 does not match package.json version 1.2.3']);
assert.deepEqual(check(ok, { body: '' }), ['the GitHub release body is not the English notes of release-notes.json (use notes.en as the body)'], 'an empty body: older copies would show nothing');
assert.equal(check(ok, { body: '## New\n\n- other.' }).length, 1, 'another body');
assert.equal(check(undefined).length, 2, 'no file: wrong version and every language missing');
assert.equal(check({ version: '1.2.3', notes: null }).length, 1);
// Usage count: each release carries active.txt (daily active count) and installed.txt (unique count).
assert.deepEqual(check(ok, { tag: 'v1.2.3', assets: ['active.txt', 'installed.txt', 'x.tgz'] }), [], 'the release has both files');
assert.deepEqual(check(ok, { tag: 'v1.2.3', assets: ['installed.txt'] }), ['the GitHub release has no active.txt (daily active count): gh release upload v1.2.3 assets/active.txt']);
assert.deepEqual(check(ok, { tag: 'v1.2.3', assets: ['active.txt'] }), ['the GitHub release has no installed.txt (unique count): gh release upload v1.2.3 assets/installed.txt']);
assert.equal(check(ok, { tag: 'v1.2.3', assets: [] }).length, 2, 'no file: both are named');
for (const name of ['active.txt', 'installed.txt']) assert.ok(readFileSync(new URL(`../assets/${name}`, import.meta.url), 'utf8').length > 0, `assets/${name} exists`);

// The script as release.yml runs it: TAG, and in a release event the body from GITHUB_EVENT_PATH.
const dir = mkdtempSync(join(tmpdir(), 'cp-release-notes-'));
try {
  const run = (env) => { try { return { code: 0, out: execFileSync(process.execPath, ['scripts/release-notes.mjs'], { cwd: new URL('..', import.meta.url), env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' }) }; } catch (e) { return { code: e.status, out: e.stdout }; } };
  const event = join(dir, 'event.json');
  const both = [{ name: 'active.txt' }, { name: 'installed.txt' }];
  writeFileSync(event, JSON.stringify({ release: { tag_name: `v${version}`, body: file.notes.en, assets: both } }));
  assert.equal(run({ TAG: `v${version}`, GITHUB_EVENT_NAME: 'release', GITHUB_EVENT_PATH: event }).code, 0, 'the release event passes with the English body, active.txt and installed.txt');
  writeFileSync(event, JSON.stringify({ release: { tag_name: `v${version}`, body: file.notes.en, assets: [{ name: 'installed.txt' }] } }));
  const noAsset = run({ TAG: `v${version}`, GITHUB_EVENT_NAME: 'release', GITHUB_EVENT_PATH: event });
  assert.equal(noAsset.code, 1); assert.match(noAsset.out, /has no active\.txt/, 'a release without active.txt stops the publish');
  writeFileSync(event, JSON.stringify({ release: { tag_name: `v${version}`, body: file.notes.en, assets: [{ name: 'active.txt' }] } }));
  const noInstalled = run({ TAG: `v${version}`, GITHUB_EVENT_NAME: 'release', GITHUB_EVENT_PATH: event });
  assert.equal(noInstalled.code, 1, 'a release without installed.txt stops the publish');
  assert.match(noInstalled.out, new RegExp(`has no installed\\.txt \\(unique count\\): gh release upload v${version.replaceAll('.', '\\.')} assets/installed\\.txt`), 'the error names the upload command');
  writeFileSync(event, JSON.stringify({ release: { tag_name: `v${version}`, body: 'Other text.', assets: both } }));
  const bad = run({ TAG: `v${version}`, GITHUB_EVENT_NAME: 'release', GITHUB_EVENT_PATH: event, GITHUB_ACTIONS: 'true' });
  assert.equal(bad.code, 1); assert.match(bad.out, /^::error::the GitHub release body is not the English notes/m, 'an Actions error line');
  assert.equal(run({ TAG: 'v0.0.1' }).code, 1, 'a wrong tag fails');
  assert.equal(run({ TAG: `v${version}`, GITHUB_EVENT_NAME: 'workflow_dispatch' }).code, 0, 'a manual run checks no body');
} finally { rmSync(dir, { recursive: true, force: true }); }
// release.yml runs the check before it tests and publishes.
const workflow = read('.github/workflows/release.yml');
assert.ok(workflow.indexOf('run: node scripts/release-notes.mjs') > 0 && workflow.indexOf('run: node scripts/release-notes.mjs') < workflow.indexOf('npm publish'), 'release.yml checks the notes before npm publish');
assert.ok(workflow.includes('\nconcurrency:\n  group: release-${{ github.event.release.tag_name || inputs.tag || github.ref_name }}\n  cancel-in-progress: false\n'), '#29: one release workflow run per tag; a newer run waits, and no one is cancelled');
assert.ok(JSON.parse(read('package.json')).files.includes('release-notes.json'), 'the npm package ships release-notes.json');

// The Host reads only its own version's notes, only language ids with a text.
const text = (data) => JSON.stringify(data);
assert.deepEqual(shippedNotes(text({ version: '1.2.3', notes: { en: '## New\r\n\r\n- a.\r\n\r\n## Install\n\nx', tr: 'Yeni.' } }), '1.2.3'), { en: '## New\n\n- a.', tr: 'Yeni.' }, 'the install section goes, CRLF becomes LF');
assert.equal(shippedNotes(text(ok), '1.2.4'), undefined, 'notes of another version');
assert.equal(shippedNotes('{broken', '1.2.3'), undefined); assert.equal(shippedNotes(text({ version: '1.2.3', notes: 'x' }), '1.2.3'), undefined);
assert.equal(shippedNotes(text({ version: '1.2.3', notes: { en: '  ', tr: 7 } }), '1.2.3'), undefined, 'no text at all');
const odd = shippedNotes('{"version":"1.2.3","notes":{"__proto__":"P.","EN_us":"B.","x":"C.","pt-BR":"Ok."}}', '1.2.3');
assert.deepEqual(Object.keys(odd), ['pt-BR'], 'only language ids'); assert.equal(Object.getPrototypeOf(odd), Object.prototype);
assert.equal(shippedNotes(text({ version: '1.2.3', notes: { en: 'a'.repeat(NOTES_MAX + 9) } }), '1.2.3').en.length, NOTES_MAX);
// The 1.56.0 release: the English notes name each changed feature: Instruction file check, Lost rule warning, Review lock,
// DSH 0.4 startup stability (Content search + Damon virtual memory), and Damon replies/tasks/chat reliability fixes.
// Behavior is tested elsewhere: test/instruction-check, review-lock, content-search, corvid-memory, reply-cards and assistant (.test.mjs).
const en = file.notes.en;
for (const name of ['Instruction file check:**', 'Lost rule warning:**', 'Review lock:**', 'DSH 0.4 startup stability:**', 'Content search**', 'Damon virtual memory**', 'Damon replies, tasks and chat reliability:**']) {
  assert.ok(en.includes(`**${name}`), `the English notes name ${name.replace(/:?\*\*$/, '')}`);
}
assert.match(en, /`AGENTS\.md`, `CLAUDE\.md`, `AGENTS\.local\.md` and `CLAUDE\.local\.md`[^\n]*65,536-byte limit[^\n]*`@path`/, 'the English notes describe Instruction file check');
assert.match(en, /`HEAD`[^\n]*`AGENTS\.md` or `CLAUDE\.md`[^\n]*`\.claude`/, 'the English notes describe Lost rule warning');
assert.match(en, /`after_review`[^\n]*`main`[^\n]*no file edits and a clear verdict/, 'the English notes describe Review lock');
assert.match(en, /`warmup: false` and `journalMode: delete`[^\n]*`session-search-sqlite`[^\n]*`preparedSessionCacheSize: 1`[^\n]*`content-search\.json`/, 'the English notes describe the DSH 0.4 Content search fix');
assert.match(en, /waits for the live Damon session instead of cold-decoding its full log at startup/, 'the English notes describe the Damon virtual memory startup fix');
// Each translation names the new features with the app's own labels for that language (bold).
const labels = {
  en: ['Instruction file check', 'Lost rule warning', 'Review lock', 'Content search', 'Damon virtual memory'],
  zh: ['指令文件检查', '规则丢失警告', '审查锁', '内容搜索', 'Damon 虚拟记忆'],
  tr: ['Talimat dosyası denetimi', 'Kayıp kural uyarısı', 'İnceleme kilidi', 'İçerik araması', 'Damon sanal hafızası'],
  es: ['Revisión de archivos de instrucciones', 'Aviso de reglas perdidas', 'Bloqueo de revisión', 'Búsqueda en el contenido', 'Memoria virtual de Damon'],
  'pt-BR': ['Verificação de arquivos de instruções', 'Aviso de regras perdidas', 'Trava de revisão', 'Pesquisa no conteúdo', 'Memória virtual do Damon'],
  fr: ['Vérification des fichiers d’instructions', 'Alerte de règle perdue', 'Verrou de revue', 'Recherche dans le contenu', 'Mémoire virtuelle de Damon'],
  de: ['Prüfung der Anweisungsdateien', 'Warnung bei verlorenen Regeln', 'Review-Sperre', 'Inhaltssuche', 'Virtuelles Damon-Gedächtnis'],
  ru: ['Проверка файлов инструкций', 'Предупреждение о потерянных правилах', 'Блокировка ревью', 'Поиск по содержимому', 'Виртуальная память Damon'],
  ja: ['指示ファイルのチェック', '失われたルールの警告', 'レビューロック', '内容検索', 'Damon 仮想メモリ'],
  ko: ['지침 파일 검사', '잃어버린 규칙 경고', '리뷰 잠금', '내용 검색', 'Damon 가상 메모리'],
  id: ['Pemeriksaan berkas instruksi', 'Peringatan aturan hilang', 'Kunci tinjauan', 'Pencarian isi', 'Memori virtual Damon'],
  vi: ['Kiểm tra tệp hướng dẫn', 'Cảnh báo quy tắc bị mất', 'Khóa rà soát', 'Tìm trong nội dung', 'Bộ nhớ ảo Damon'],
  hi: ['निर्देश फ़ाइल जाँच', 'खोए नियम की चेतावनी', 'समीक्षा लॉक', 'कंटेंट में खोज', 'Damon वर्चुअल मेमोरी'],
};
for (const id of NOTES_LANGUAGES) {
  for (const label of labels[id]) {
    assert.ok(file.notes[id].includes(`**${label}`), `${id}: the notes name ${label} with its app label`);
  }
  assert.ok(file.notes[id].length > 80, `${id}: the release notes are translated`);
}
console.log(`release notes checks passed (${NOTES_LANGUAGES.length} languages)`);
