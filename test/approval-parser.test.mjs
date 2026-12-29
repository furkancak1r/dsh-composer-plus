// The approval parser of the removal guard moved from index.js to src/approval-kinds.mjs (owner, 2026-12-29: the Approve
// button uses it too). The guard must accept nothing more than before. This test compares the parser with a frozen copy of
// the old one (test/fixtures/approval-kinds-16af43c8.mjs) on many random sentences:
// - no sentence that the old parser refused passes now, for a branch and for a worktree;
// - no sentence that the old parser accepted is refused now.
// It also checks the button's side: approvalGap reports a kind only when the parser refuses it.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { approvalKinds } from '../index.js';
import { approvalGap, approvalKinds as moved } from '../src/approval-kinds.mjs';
import { approvalKinds as old } from './fixtures/approval-kinds-16af43c8.mjs';

assert.equal(approvalKinds, moved, 'the guard and the button use one parser');
let seed = 20261229; // mulberry32: the same sentences in each run
const rand = (n) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
const pick = (list) => list[rand(list.length)];
const THINGS = ['dal', 'dalı', 'dalını', 'dalın', 'dalının', 'dallar', 'dalları', 'dalda', 'dalga', 'daldaki', 'branch', "branch'i", 'branches', 'worktree', "worktree'si", 'geçici klasör', 'geçici klasörü', 'geçici klasörleri', 'klasör', 'klasörünü', 'klasörü', 'geçici', 'dosya', 'uzak kopyası', 'fix/sil-x', '.worktrees/x'];
const VERBS = ['sil', 'silin', 'silinsin', 'silinsinler', 'silinebilir', 'silebilirsin', 'silinecek', 'kaldır', 'kaldırılsın', 'kaldırılabilir', 'silinmesin', 'silme', 'silmeyin', 'silinmeli', 'silinmesini', 'silmeden', 'silinip', 'silindi', 'silinmeyecek', 'silmiyoruz', 'kaldırma', 'kaldırılmasın', 'silindir', "main'e alınsın", 'push edilsin', 'delete', 'remove', 'yapma'];
const DOUBTS = ['değil', 'hayır', 'yok', 'kalsın', 'kalacak', 'dokunma', 'bekle', 'sonra', 'iptal', 'vazgeçtim', 'emin değilim', 'geri al', 'istemiyorum', 'reddediyorum', 'onaylamıyorum', 'asla', 'karşıyım', 'yasak', 'hariç', 'dışında', 'dur', 'durdur', 'not', 'no', '--no-ff', "don't", 'stop', 'mi', 'mı', 'misin', '?', '？', 'tamam', 'koruma'];
const GLUE = ['ve', 'ama', 'fakat', 'ancak', 'yalnız', 'sadece', 'şimdi', 'eski', 'fix/x', 'onaylıyorum', 'Onaylıyorum:', 'prosogutma', 'Prosoğutma', "Tether'e dokunulmasın", "Dal'a dokunulmasın", "Silme'ye dokunma", "Uzak Mac Ekranı'na dokunulmasın"];
const SCOPES = ['(canlı değil)', '( canlı  değil )', '(canlı değil, deploy ayrı onayla)', "(main'e alındı, canlı değil)", 'canlı değil', '(kalsın)', '(not live)'];
const MARKS = [' ', ' ', ' ', ' ', ' ', ', ', '; ', '. ', ': ', '  ', '\n', ' (', ') ', '', '\u00ad', '\u200b', '\u00a0', ' “', '” '];
// Whole approvals (accepted and refused): random changes near them reach the parser's edges.
const WHOLE = ['dal ve geçici klasörü silinsin (canlı değil).', "dal main'e alınsın ve silinsin (canlı değil).", 'dalı ve klasörünü silebilirsin ama klasörü silme (canlı değil)', 'dal kalsın, geçici klasör silinsin (canlı değil).',
  "dal ve geçici klasörü silinsin, Tether'e dokunulmasın (canlı değil)", 'dal silinsin, emin değilim (canlı değil)', "prosogutma dalı main'e --no-ff alınıp push edilsin, dal ve geçici klasörü silinsin (canlı değil)", 'passkey dalını ve klasörünü sil (canlı değil).'];
const LISTS = [THINGS, THINGS, VERBS, VERBS, DOUBTS, GLUE, SCOPES];
const words = () => { let s = ''; for (let k = 1 + rand(9); k > 0; k--) s += pick(LISTS[rand(rand(3) === 0 ? 7 : 4)]) + pick(MARKS); return s; };
const change = (s) => {
  const at = rand(s.length + 1); const len = rand(8);
  return [
    () => s.slice(0, at) + s.slice(at + len),
    () => `${s.slice(0, at)}${pick(MARKS)}${pick(LISTS[1 + rand(6)])}${pick(MARKS)}${s.slice(at)}`,
    () => s.slice(0, at) + pick(MARKS) + s.slice(at),
    () => { const w = s.split(' '); const i = rand(w.length); [w[i], w[0]] = [w[0], w[i]]; return w.join(' '); },
    () => s.slice(0, at) + s.slice(at, at + 1).toLocaleUpperCase('tr') + s.slice(at + 1),
  ][rand(5)]();
};
const FORMS = [(s) => s, (s) => s, (s) => s, (s) => s.toLocaleUpperCase('tr'), (s) => s.toUpperCase(), (s) => s.normalize('NFD'),
  (s) => s.replace(/[a-z]/g, (c) => (rand(12) === 0 ? String.fromCharCode(c.charCodeAt(0) + 0xFEE0) : c))]; // some full-width letters
const show = (k) => `${k.branch ? 'B' : ''}${k.worktree ? 'W' : ''}`;
/** The sentences for which `parser` names a kind that the old parser refused. */
const widened = (parser, list) => list.filter((s) => { const was = old(s); const now = parser(s); return (now.branch && !was.branch) || (now.worktree && !was.worktree); });
const all = Array.from({ length: 60000 }, () => {
  let s = rand(2) === 0 ? words() : pick(WHOLE);
  for (let k = rand(4); k > 0; k--) s = change(s);
  return pick(FORMS)(s);
});
const more = widened(approvalKinds, all);
assert.deepEqual(more.slice(0, 5), [], `${more.length} sentences that the old parser refused pass now`);
const other = all.filter((s) => show(approvalKinds(s)) !== show(old(s)));
assert.deepEqual(other.slice(0, 5), [], `${other.length} sentences have another result than before`);
// The button: a kind is missing only when the guard refuses it for the typed message (NFC, white space folded).
const gaps = all.filter((s) => approvalGap(s) !== undefined);
const wrong = gaps.filter((s) => { const typed = old(s.normalize('NFC').replace(/\s+/g, ' ').trim()); return approvalGap(s).missing.some((kind) => typed[kind]); });
assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} sentences lose their button for a removal that the guard accepts`);
// The sentences reach each result, and they find a parser that accepts more (here: it does not read "emin").
const seen = { '': 0, B: 0, W: 0, BW: 0 }; for (const s of all) seen[show(old(s))]++;
for (const [kinds, n] of Object.entries(seen)) assert.ok(n >= 1000, `the random sentences cover "${kinds}": ${n}`);
assert.ok(gaps.length >= 1000, `the random sentences cover the button's gap: ${gaps.length}`);
const loose = widened((s) => old(s.replace(/emin değilim/gu, '')), all).length;
assert.ok(loose >= 10, `the comparison finds a parser that accepts more: ${loose}`);
console.log(`approval-parser checks passed: ${all.length} sentences, ${JSON.stringify(seen)}, gaps ${gaps.length}, control ${loose}`);
