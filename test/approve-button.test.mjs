// Approve button: the real client.js parser and buttons, and the Host's prompt rule and switch.
// - parseApprovals: only closed, top-level ```onay blocks; the exact sentence; nothing for anything unsure.
// - A live or public target (production, a deploy, a release, npm publish, a public PR) gets its button too (owner, 2026-11-11).
// - ApproveButtons (dsh's turn-tail slot): only under the newest answer, while the chat is idle and the composer is empty;
//   one click sends the exact sentence once (a second click sends nothing, the button is off); a failed send shows the
//   reason and keeps the button; a sent answer shows none; never for a user message.
// - The Assistant chat (owner, 2026-11-11: "onay butonu çıkmıyor kod bloğu çıkıyor"): the answer that asks for the approval
//   is in the middle of its turn when a subagent's result or Assistant news continues the turn; its sentence still gets
//   the button under the turn's end. An answer of an earlier turn gets it too, also after another message of yours and
//   beside a newer block (Furkan, 2026-12-29; decision 3 of that plan). A sent approval, a replaced one, one that you took
//   back and a withdrawn answer get none (test/pending-approvals.test.mjs).
// - The feature through plugin.apply: on by default; switched off, its slot goes.
// - Host: the prompt section with the `onay` rule, on by default; the switch route removes and adds it.
// - Host: the block stays at most APPROVAL_MAX characters (the same value as the client's); a too long block gets one note
//   in the chat's next step (the owner, 2026-11-13: blocks of 1092 to 1439 characters showed no button).
// - A block that asks to remove a branch or a worktree has the button only when the removal guard's own parser
//   (approvalKinds) accepts it (owner, 2026-12-29); else it shows as code and the agent gets the reason.
//   While that guard is off (Assistant is off, or there is no Damon chat), it refuses nothing, so the block keeps its button.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { APPROVE_PATH, APPROVE_SECTION, apply as hostApply, APPROVAL_HOLD as HOST_HOLD, APPROVAL_LIVE_WORD as HOST_LIVE, APPROVAL_MAX as HOST_MAX, APPROVAL_STOP as HOST_STOP, APPROVAL_SCOPE_OFF as HOST_SCOPE, DEPLOY_ASK as HOST_ASK, DEPLOY_LINE as HOST_LINE, approvalKinds, approveLongNote, approveRuleNote, approveSection, deployProductsOf, installApproveButton, installRemovalGuard, isDeployLine, removalGuardOn } from '../index.js';
const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
let mod; globalThis.window = { __ModuleLoader__: { load: (m) => { mod = m; } } };
const ANCHOR = '/** Feature switches, in Settings order.';
assert.ok(src.includes(ANCHOR));
eval(src.replace(ANCHOR, `globalThis.__ap = { parseApprovals, parseOptions, ApproveButtons, OptionPicks, createOptionPicks, createRollbackCheck, chatOffer, APPROVAL_MAX, onayMarks, markOnayBlocks, ONAY_CSS, OnayCodeBlocks, createCardOffers, CardChoices, StatusPanel, createTodos, APPROVAL_CHARS, APPROVAL_HOLD, APPROVAL_STOP, APPROVAL_SCOPE_OFF, APPROVAL_LIVE_WORD, DEPLOY_ASK, DEPLOY_LINE, setDeployProducts, setRemovalGuard };\n    ${ANCHOR}`));
let cur;
const React = { Fragment: 'F', createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  useState: (v) => { const i = cur.si++; const s = cur.state; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v; // React's lazy initial state
    return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }]; },
  useMemo: (factory) => factory(),
  useRef: (v) => { const i = cur.ri++; return cur.refs[i] ??= { current: v }; },
  useSyncExternalStore: (sub, get) => get(), useLayoutEffect: () => {},
  useEffect: (f, deps) => {
    const i = cur.ei++; const old = cur.deps[i];
    if (old !== undefined && deps !== undefined && deps.length === old.length && deps.every((d, k) => Object.is(d, old[k]))) return;
    cur.cleanups[i]?.(); cur.deps[i] = deps ?? []; cur.cleanups[i] = f();
  } };
const mount = (C, props) => {
  const inst = { state: [], refs: [], cleanups: [], deps: [] };
  return { render: () => { cur = inst; inst.si = 0; inst.ri = 0; inst.ei = 0; return C(props); }, unmount: () => { for (const c of inst.cleanups) c?.(); } };
};
const plugin = mod.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (el, host) => ({ portal: el, host }) } : {}));
const { parseApprovals, parseOptions, ApproveButtons, OptionPicks, createOptionPicks, createRollbackCheck, chatOffer, APPROVAL_MAX, onayMarks, markOnayBlocks, ONAY_CSS, OnayCodeBlocks, createCardOffers, StatusPanel, createTodos } = globalThis.__ap;

// --- parseApprovals ---
const sentences = (text) => parseApprovals(text).map((a) => a.message);
const block = (body, info = 'onay') => `Ready.\n\n\`\`\`${info}\n${body}\n\`\`\`\n`;
const PUSH = "Onaylıyorum: feature/x dalını origin'e push et.";
assert.deepEqual(parseApprovals(block(PUSH)), [{ n: 1, label: PUSH, text: PUSH, message: PUSH }], 'one block: the exact sentence');
assert.deepEqual(sentences(block(PUSH, 'ONAY ')), [PUSH], 'the info string: case and spaces do not matter');
assert.deepEqual(sentences(`~~~onay\n${PUSH}\n~~~`), [PUSH], 'a tilde fence');
assert.deepEqual(sentences(`\`\`\`\`onay\n${PUSH}\n\`\`\`\`\``), [PUSH], 'a longer closing fence');
assert.deepEqual(sentences(`\`\`\`onay\r\n  ${PUSH}  \r\n\r\n\`\`\``), [PUSH], 'CRLF; spaces and blank lines around the sentence go');
assert.deepEqual(sentences(`${block('Onaylıyorum: testleri çalıştır.')}\nAnd:\n${block('Onaylıyorum: feature/y dalını sil.')}`),
  ['Onaylıyorum: testleri çalıştır.', 'Onaylıyorum: feature/y dalını sil.'], 'two blocks: two buttons, in order');
assert.deepEqual(parseApprovals(`${block('A b c.')}${block('D e f.')}`).map((a) => a.n), [1, 2]);
assert.deepEqual(sentences('Satır 1\nsatır 2'), [], 'no block: nothing');
for (const [text, why] of [
  [block(PUSH, ''), 'a block without an info string'],
  [block(PUSH, 'text'), 'another info string'],
  [block(PUSH, 'onay2'), 'a longer info string'],
  [block(PUSH, 'onay x'), 'an info string with more words'],
  [`\`\`\`onay\n${PUSH}\n`, 'an unclosed block'],
  [`\`\`\`onay\n${PUSH}\n~~~\n`, 'closed with the other fence character'],
  [`\`\`\`\`onay\n${PUSH}\n\`\`\`\n`, 'closed with a shorter fence'],
  [`\`\`\`onay\n${PUSH}\n\`\`\` x\n`, 'a closing line with text is no close'],
  [block('   '), 'an empty block'],
  [`1. Step\n   \`\`\`onay\n   ${PUSH}\n   \`\`\``, 'an indented block (in a list)'],
  [`\`\`\`md\n\`\`\`onay\n${PUSH}\n\`\`\`\n\`\`\``, 'a block inside another fence: the inner line is code'],
  [block('a'.repeat(501)), 'longer than 500 characters'],
  [block(`Onaylıyorum: feature/x\u202E dalını sil.`), 'a bidi control character'],
  [block(`Onaylıyorum: feature/x\u200B dalını sil.`), 'a zero-width space'],
  [block('Onaylıyorum: feature/x dalını push et.\u0007'), 'a control character'],
  [block('Onaylıyorum: feature/x dalını push et\u0301.'), 'a combining mark (it could stack over a letter)'],
  [block('Onaylıyorum: рrod dalını push et.'), 'a Cyrillic look-alike letter (р)'],
  [block('Onaylıyorum: dεploy et.'), 'a Greek look-alike letter (ε)'],
  [block('Onaylıyorum: 2٫19 sunucusuna kopyala.'), 'a separator that is not ASCII (Arabic decimal mark)'],
  [block('Onaylıyorum: 2·19 sunucusuna kopyala.'), 'a middle dot between digits'],
  [block('Onaylıyorum: ２.19 sunucusuna kopyala.'.replace('２', '٢')), 'a digit that is not 0–9'],
  [block('Onaylıyorum: dosyayı sil.\uE000'), 'a private-use character'],
  [block('Onaylıyorum: dalı sil ß.'), 'a letter outside the English and Turkish alphabets'],
  [block('Approve: run ᴅᴇᴘʟᴏʏ now.'), 'small capital letters'],
  [block('Approve: switch to pʀoduction.'), 'a small capital letter in a word'],
  [block('Approve: ｄｅｐｌｏｙ now.'), 'full-width letters'],
]) assert.deepEqual(sentences(text), [], `no button: ${why}`);
assert.deepEqual(sentences(block('a'.repeat(500))), ['a'.repeat(500)], '500 characters is the limit');
{ const long = `Onaylıyorum: ${'x '.repeat(240)}sil.`; assert.equal(long.length, 497);
  assert.equal(parseApprovals(block(long))[0].label, long, 'a long sentence: the button shows all of it, never cut (the user approves only what they read)'); }
assert.equal(parseApprovals(block('Onaylıyorum:\n  iki   satır.'))[0].label, 'Onaylıyorum: iki satır.', 'the label: white space as one space');
assert.deepEqual(sentences(block('Onaylıyorum:\nçok satırlı onay.')), ['Onaylıyorum:\nçok satırlı onay.'], 'a sentence over two lines is sent as it is');
assert.deepEqual(sentences(`\`\`\`js\nx()\n\`\`\`\n${block(PUSH)}`), [PUSH], 'a code block before it is skipped');
assert.deepEqual(parseOptions(block(PUSH)), [], 'an approval block is no option list');

// --- Live or public targets: the button shows too (owner, 2026-11-11: "onay mesajlarını bana sorarken her zaman onay butonu çıkmasını sağla") ---
const LIVE = [
  'Onaylıyorum: 2.19 sunucusuna Z aktarımı yap.', 'Onaylıyorum: Z-share klasörüne kopyala.', 'Onaylıyorum: Z: sürücüsüne yaz.',
  'Onaylıyorum: dosyaları paylaşıma kopyala.', 'Onaylıyorum: canlı sunucuyu yeniden başlat.', 'Onaylıyorum: CANLI ortama al.',
  'Approve: restart the live server.', 'Onaylıyorum: production ayarını değiştir.', 'Onaylıyorum: prod ortamına geç.',
  'Onaylıyorum: üretim veritabanına bağlan.', 'Onaylıyorum: 2,19 sunucusunu güncelle.',
  'Onaylıyorum: ssh promes-219 ile betiği çalıştır.', 'Onaylıyorum: promes 219 sunucusunu yeniden başlat.',
  'Onaylıyorum: :5100 portunu aç.', 'Onaylıyorum: live database kaydını sil.', 'Onaylıyorum: canlı DB tablosunu güncelle.',
  'Onaylıyorum: inkool_live tablosunu oku.', 'Onaylıyorum: PRS veritabanına yaz.', 'Onaylıyorum: npm publish çalıştır.',
  'Onaylıyorum: GitHub release v1.26.0 oluştur.', 'Onaylıyorum: release notlarını yayımla.', 'Onaylıyorum: yeni sürümü yayınla.',
  'Onaylıyorum: sürüm 1.26.0 etiketini at.', 'Onaylıyorum: ssh proso-deploy deploy abc çalıştır.', 'Onaylıyorum: deploy et.',
  'Onaylıyorum: Proso sunucusuna dağıt.', 'Onaylıyorum: bu sayfayı herkese açık yap.', 'Onaylıyorum: repoyu public yap.',
  'Onaylıyorum: dosyayı paylaş.', 'Onaylıyorum: DEPLOY et.', 'Onaylıyorum: deploy’u başlat.', 'Onaylıyorum: Ürün kodunu ürün ortamına al: prodüksiyon.',
  'Onaylıyorum: herkese\naçık yap.', 'Onaylıyorum: feature/x için public PR aç.',
  'Approve: deploy demo-app to production.', 'Onaylıyorum: canlı veritabanında (inkool_live) UPDATE çalıştır.',
];
for (const s of LIVE) assert.deepEqual(sentences(block(s)), [s], `a live or public target shows the button: ${s}`);
const SAFE = [
  PUSH, 'Onaylıyorum: feature/onay-dugmesi dalını main ile birleştir.', 'Onaylıyorum: test veritabanında (inkool) sorguyu çalıştır.',
  'Onaylıyorum: npm test çalıştır.', 'Onaylıyorum: .worktrees/feature-x klasörünü sil.', 'Onaylıyorum: test/fixtures dosyasını güncelle.',
  'Approve: run the headless browser test on port 3198.', 'Onaylıyorum: fix/asistan-acilis-hizi dalını origin\'e push et.',
  'Onaylıyorum: ~/Documents/testdeepseekharness/dsh-composer-history kopyasını güncelle.', 'Onaylıyorum: 12 dosyayı biçimlendir.',
];
// "ardından", not "sonra": the removal guard reads "sonra" after the branch as a doubt (REFUSED below).
SAFE.push('Onaylıyorum: “feature/x” dalını sil – ardından main → origin’e push et…', 'Onaylıyorum: ÇĞİÖŞÜ çğıöşü dalını sil.', 'Onaylıyorum: sil ve yeniden oluştur.',
  'Approve: delete the files in test/fixtures and run the 12 tests.', 'Onaylıyorum: feature/login-fix-1 dalını sil.');
{ const nfd = 'Onaylıyorum: üç şube dalını sil.'.normalize('NFD'); assert.notEqual(nfd, nfd.normalize('NFC'));
  assert.deepEqual(sentences(block(nfd)), [nfd], 'decomposed Turkish letters: checked as NFC, sent as written'); }
for (const s of SAFE) assert.deepEqual(sentences(block(s)), [s], `test or branch work shows the button: ${s}`);

// --- Auto review's deploy gate (2026-11-16): a hold or stop word, or a loose "CANLI DEPLOY" line, gets no button ---
// The scope note stands alone in its parentheses: the removal guard takes out only "(canlı değil)" (REFUSED below).
const GOOD = ["Onaylıyorum: main'e alınan PR Addon S01 dalı ve geçici klasörü silinsin (canlı değil).", 'CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ',
  'Onaylıyorum: CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ.', 'canli deploy promes 54e0a07e saat 21.10', 'CANLI DEPLOY PROSO 0123456789abcdef0123456789abcdef01234567 SAAT 09:30',
  'Onaylıyorum: deploy ayrı onayla, yalnız yerel.', 'Onaylıyorum: canlı sunucuyu yeniden başlat.',
  "Onaylıyorum: Canlı deploy ayrı onayla; Promes main'e alınsın.", 'Onaylıyorum: canlı deploy Promes için ayrı onayla, şimdi yalnız main.',
  // Any product word in the strict line: the gate refuses a product that it does not know with its own message.
  'CANLI DEPLOY ProsoCockpit 15c101d7 ŞİMDİ', 'CANLI DEPLOY demo-app 15c101d7 SAAT 18:00',
  // Review 3: a deploy without "canlı" or a later live deploy is no deploy approval.
  "Onaylıyorum: abc1234 commit'ini test sunucusuna deploy et (canlı değil).", "Onaylıyorum: feature/x dalı (abc1234) staging'e deploy edilsin.",
  "Onaylıyorum: Promes main'e alınsın; canlı deploy yarın saat 22:00'de ayrı onaylanacak.", 'Onaylıyorum: prosolocal 15c101d7 deploy edilsin.'];
for (const s of GOOD) assert.deepEqual(sentences(block(s)), [s], `the gate accepts it: ${s}`);
const HELD = [
  ["Onaylıyorum: 2.19 deploy ayarı değişsin (CANLI sunucu ayarı, kod deploy'u yok).", "deploy'u yok"], ['Onaylıyorum: kurulum yapılsın, hata varsa dur.', 'dur'], ['Onaylıyorum: kurulum yapılsın, gerekirse dur ve bildir.', 'dur'],
  ['Onaylıyorum: canlı servisi kur, sorun çıkarsa durdur.', 'durdur'], ['Onaylıyorum: canlı işler bitene kadar bekle.', 'bekle'], ['Onaylıyorum: canlı görevi iptal et.', 'iptal'],
  ['Onaylıyorum: canlıya dokunma, yalnız test.', 'canlıya dokunma'], ['Onaylıyorum: deploy şimdi olmaz, dalı push et.', 'deploy şimdi olmaz'], ['Approve: stop the deploy runner.', 'stop'],
  ['Onaylıyorum: servisi kur, hata çıkarsa hemen durdur.', 'durdur'], ['Onaylıyorum: hata görürsen durdur.', 'durdur'],
  ['Onaylıyorum: sayfa açılmazsa durdur.', 'durdur'], ['Onaylıyorum: kur, gerekiyorsa dur.', 'dur'],
  ["Onaylıyorum: ayar değişsin (canlı değil, kod deploy'u yok).", "deploy'u yok"],
  ['Onaylıyorum: kur, hata açıksa dur.', 'dur'], ['Onaylıyorum: kur, dosya eksikse dur.', 'dur'], ['Onaylıyorum: test bozuksa dur.', 'dur'],
  ['Onaylıyorum: sorun çıkmışsa durdur.', 'durdur'], ['Onaylıyorum: sağlık kontrolü başarısızsa durdur.', 'durdur'],
  // 2026-11-11 to 2026-11-30: the deploy gate's HOLD list in a live block ("onay… kaldır…" since 2026-11-30).
  ['Onaylıyorum: canlı deploy için onayımı kaldırıyorum.', 'onayımı kaldırıyorum'], ['Onaylıyorum: canlı sunucu için testleri bekleyin.', 'bekleyin'],
  // 2026-11-18 12:15: Auto review's STOP list read "denemesin" in a clicked block without a live word as a possible revoke
  // and denied a push. Since 2026-11-28 each word of that list counts in every block, at any place.
  ['Onaylıyorum: acme-sync dalı push edilsin, reddedilen adımları yeniden denemesin.', 'denemesin'],
  ['Onaylıyorum: testler çalışsın, ajan merge yapmasın.', 'yapmasın'], ['Onaylıyorum: canlı ayar değişsin, mail gönderme.', 'gönderme'],
  ['Onaylıyorum: testler çalışsın, önceki onayımı geri alıyorum.', 'geri alıyorum'], ['Onaylıyorum: canlı ayar değişsin, veri kaybı yok.', 'yok'],
  ['Onaylıyorum: canlı sunucu ayarı eski haliyle kalsın.', 'kalsın'], ['Onaylıyorum: canlı ayar değişsin, eski servisi bırak.', 'bırak'],
  // Review of 41228c7: a stop at the end of a sentence, before a comma or a semicolon, and the revoke forms of "onay".
  ["Onaylıyorum (canlı değil): main'e alınsın, push etme.", 'etme'], ['Onaylıyorum: PR açılsın, merge etme.', 'etme'],
  ['Onaylıyorum (canlı değil): testler çalışsın, merge yapma.', 'yapma'],
  ['Onaylıyorum: canlı servis güncellensin, eski servisi silme, yedek al.', 'silme'], ['Onaylıyorum: canlı ayar değişsin; eski servisi silme; yedek al.', 'silme'],
  ['Onaylıyorum: testler çalışsın, onayımı geri çektim.', 'geri çektim'], ['Onaylıyorum: testler çalışsın, onayı geri al.', 'geri al'],
  // Review of c4a1d89: ")" and "…" after the word; "etme" or "yapma" before "," or ";"; durdurma, "geri alma" and
  // "geri çekme".
  ["Onaylıyorum (canlı değil): main'e alınsın (push etme).", 'etme'], ['Onaylıyorum: canlı servis güncellensin (eski servisi silme).', 'silme'],
  ['Onaylıyorum: canlı servis güncellensin, eski servisi silme…', 'silme'], ['Onaylıyorum: PR açılsın, merge etme, testleri çalıştır.', 'etme'],
  ['Onaylıyorum (canlı değil): testler çalışsın; merge yapma; rapor yazılsın.', 'yapma'],
  ['Onaylıyorum: canlı servis güncellensin, eski servisi durdurma.', 'durdurma'], ['Onaylıyorum: canlı servis güncellensin, sorun çıkarsa geri alma.', 'geri alma'],
  ['Onaylıyorum: canlı servis güncellensin, eski sürümü geri çekme.', 'geri çekme'],
  // Review of 85fe27f: a stop before "—" or "…".
  ["Onaylıyorum (canlı değil): main'e alınsın, push etme — yalnız yerel test.", 'etme'], ['Onaylıyorum: canlı servis güncellensin, eski servisi silme — yedek al.', 'silme'],
  ["Onaylıyorum (canlı değil): main'e alınsın, push etme…", 'etme'],
];
// 2026-11-28 12:49: "silme koruması" in a clicked block denied the next task. Auto review's approval ledger marks every
// typed message with a word of its STOP list "NOT VERIFIED, POSSIBLE REVOKE", in any block and at any place (a noun, a
// feature name, a task, a list item, before ":" or "?" or in quote marks). So each block with such a word gets no button
// and one note that names a word (these blocks had the button before APPROVAL_STOP).
const STOPPED = ['Onaylıyorum: 192.168.2.19 üzerinde servisi durdur.', 'Onaylıyorum: port 5100 servisini durdur.', 'Onaylıyorum: durdurulan servis yeniden açılsın.',
  'Onaylıyorum: GYP/EKS/SRV dalı silinsin (genişletmeden vazgeçildi).', "Onaylıyorum: erteleme raporu düzeltmesi main'e alınsın.",
  'Onaylıyorum: zamanlanmış görevi durdur (yalnız test sunucusu).', "Onaylıyorum: Stop butonu düzeltmesi main'e alınsın.", 'Onaylıyorum: "Hayır" seçeneği eklensin.',
  'Onaylıyorum: dur kontrolü eklensin.', "Onaylıyorum: Promes iptal ekranı main'e alınsın.",
  "Onaylıyorum: sipariş iptal ekranı main'e alınsın (canlı değil).", "Onaylıyorum: erteleme raporu düzeltmesi main'e alınsın (canlı değil).",
  "Onaylıyorum: Stop butonu düzeltmesi main'e alınsın, canlı değil.", 'Onaylıyorum: GYP/EKS/SRV dalı silinsin (genişletmeden vazgeçildi, canlı değil).',
  'Onaylıyorum: test sunucusunda servisi durdur (canlı değil).', "Onaylıyorum: iptal ekranı main'e alınsın, deploy ayrı onayla.",
  'Onaylıyorum: zamanlanmış görevi yarın sabaha kadar durdur.', "Onaylıyorum: runner'ı iş bitene kadar durdur.", 'Onaylıyorum: servisleri birer birer durdur.',
  'Onaylıyorum: tüm runnerlar durdur', 'Onaylıyorum: arka plandaki işler durdur.',
  "Onaylıyorum: sipariş iptal ekranı main'e alınsın, canlı deploy ayrı onayla.", "Onaylıyorum: fatura iptali düzeltmesi main'e alınsın; canlı deploy ayrı onay ister.",
  'Onaylıyorum: Bursa sayımını durdur.', 'Onaylıyorum: arsa satışını durdur.', 'Onaylıyorum: kursa kaydı durdur.',
  "Onaylıyorum (canlı değil): Tur geri alma düzeltmesi main'e alınsın.", "Onaylıyorum (canlı değil): yeniden başlatma uyarısı düzeltmesi main'e alınsın.",
  "Onaylıyorum (canlı değil): eski yedek silme betiği main'e alınsın.", "Onaylıyorum (canlı değil): mail gönderme düzeltmesi main'e alınsın.",
  'Onaylıyorum (canlı değil): sürüm etiketi atma adımı eklensin.', 'Onaylıyorum (canlı değil): hatalı commit geri alınsın ve push edilsin.',
  'Onaylıyorum (canlı değil): dal silinsin, geçici klasör kalsın.', 'Onaylıyorum: dal push edilsin, açık iş yok.',
  'Onaylıyorum (canlı değil): hatalı commit geri alınsın.', 'Onaylıyorum (canlı değil): son commit geri alınsın, dal push edilsin.',
  "Onaylıyorum (canlı değil): Tur geri alma, yeniden başlatma uyarısı ve mail gönderme düzeltmeleri main'e alınsın.",
  "Onaylıyorum (canlı değil): şu düzeltmeler main'e alınsın: yedek silme, mail gönderme.", 'Onaylıyorum (canlı değil): PR taslak olarak bırak.',
  'Onaylıyorum (canlı değil): veri kaybı olmasın diye önce yedek alınsın.',
  "Onaylıyorum geri alma düzeltmesi main'e alınsın.", "Onaylıyorum (canlı değil): onay geri alma düzeltmesi main'e alınsın.",
  'Onaylıyorum (canlı değil): onaylar geri alınınca liste yenilensin.',
  "Onaylıyorum (canlı değil): onayı geri alma düzeltmesi main'e alınsın.", 'Onaylıyorum (canlı değil): onayımı geri alma özelliği eklensin.',
  'Onaylıyorum: canlı ayar değişsin, merge etme: ayrı onayla.', 'Onaylıyorum: canlı ayar değişsin, merge etme?', 'Onaylıyorum: canlı ayarda "silme" adımı eklensin.',
  'Onaylıyorum: “silme” koruması main\'e alınsın.', 'Onaylıyorum: STOP butonu düzeltmesi main\'e alınsın.', 'Onaylıyorum: dalı main\'e al,\n  iptal  ekranı da.'];
for (const s of STOPPED) {
  assert.deepEqual(sentences(block(s)), [], `a word of Auto review's STOP list gets no button: ${s}`);
  const word = /has "([^"]+)", which Auto review reads as a hold or stop word/.exec(approveRuleNote(s) ?? '')?.[1];
  assert.ok(word !== undefined && s.toLocaleLowerCase('tr').replace(/\s+/g, ' ').includes(word.toLocaleLowerCase('tr').replace(/\s+/g, ' ')), `the note names a word of the block: ${s}`);
}
// The gate is not wider than the STOP list: a block without one of its words keeps the button, also a plain merge and
// push. A word that only starts with a STOP word does not count ("durum", "bekleme", "etmek", "stopwatch", "kurmaca").
const NO_STOP = ["Onaylıyorum (canlı değil): fix/x dalı main'e merge edilsin ve origin'e push edilsin.", "Approve: merge feature/x into main and push main.",
  "Onaylıyorum (canlı değil): durum raporu düzeltmesi main'e alınsın.", "Onaylıyorum (canlı değil): bekleme listesi ekranı main'e alınsın.",
  'Onaylıyorum (canlı değil): test etmek için yeni dal açılsın.', "Approve: the stopwatch fix goes into main (not live).", "Onaylıyorum (canlı değil): kurmaca veri testi main'e alınsın."];
for (const s of NO_STOP) {
  assert.deepEqual(sentences(block(s)), [s], `no STOP word: the button shows: ${s}`);
  assert.equal(approveRuleNote(s), undefined, `no note: ${s}`);
}
// A HOLD word that is not in the STOP list: no button in a live block, the button in a block without a live word (after
// the not-live phrases are taken out). The ponytail note at approveRuleNote names this limit.
assert.deepEqual(sentences(block('Onaylıyorum: canlı deploy için testleri bekleyin.')), [], 'the HOLD list in a live block');
assert.match(approveRuleNote('Onaylıyorum: canlı deploy için testleri bekleyin.'), /has "bekleyin"/);
for (const s of ["Onaylıyorum (canlı değil): dal push edilsin, testleri bekleyin.", "Onaylıyorum: dal main'e alınsın, deploy ayrı onayla, testleri bekleyin."]) {
  assert.deepEqual(sentences(block(s)), [s], `a HOLD word without a live word keeps the button: ${s}`);
  assert.equal(approveRuleNote(s), undefined, `no note: ${s}`);
}
assert.equal(sentences(block("Onaylıyorum (canlı değil): commit etme, push etme düzeltmeleri main'e alınsın.")).length, 0, 'a noun list with "etme"');
for (const s of ['Onaylıyorum: Tur geri alma, Onayla düğmesi düzeltmeleri Composer Plus canlı kopyasına kopyalansın.', 'Onaylıyorum: canlı servis güncellensin (veri kaybı yok).'])
  assert.equal(sentences(block(s)).length, 0, `a live block with a STOP word: ${s}`);
for (const [s, word] of HELD) {
  assert.deepEqual(sentences(block(s)), [], `a hold word gets no button: ${s}`);
  assert.match(approveRuleNote(s), new RegExp(`has "${word}", which Auto review reads as a hold or stop word.*keep its scope \\(for example "canlı değil"\\) and remove or replace the hold word \\(name a feature with other words\\), or write the scope with positive words, for example "canlı değil", "yalnız yerel", "yalnız main", "deploy ayrı onayla"\\.$`), `the note names the word: ${s}`);
  assert.doesNotMatch(approveRuleNote(s), /remove the live or deploy words/, 'the note keeps the scope words');
}
for (const s of ["CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ: 2.19'a betikle yedekli deploy, CalVer etiketi ve rapor kontrolü.", 'CANLI DEPLOY PROSOLOCAL 1234567 ŞİMDİ',
  'Onaylıyorum: PROMES canlı deploy abc1234 şimdi.',
  'CANLI DEPLOY PROSOLOCAL 15c101d7', 'Onaylıyorum: CANLI DEPLOY PROMES 15c101d7 SAAT 25:00', 'CANLI DEPLOY PROMES 15c101d7 ŞİMDİ ve etiket at.', 'CANLI DEPLOY PROMES ŞİMDİ']) {
  assert.deepEqual(sentences(block(s)), [], `a loose deploy line gets no button: ${s}`);
  assert.match(approveRuleNote(s), /looks like a live deploy approval .* but is not the strict deploy line.*"CANLI DEPLOY <PRODUCT> <commit SHA> ŞİMDİ".*When the block is not a deploy approval, leave out the commit SHA\.$/, `its note: ${s}`);
}
for (const s of GOOD) assert.equal(approveRuleNote(s), undefined, `no note: ${s}`);
// The client's expressions are the Host's (one source: the Auto review plugin).
// The prompt rule and the notes name no product or person of the owner (a public package).
for (const text of [APPROVE_SECTION, approveRuleNote('Onaylıyorum: canlı görevi iptal et.'), approveRuleNote('CANLI DEPLOY X 15c101d7')]) assert.doesNotMatch(text, /Furkan|\/Users\/|aiproxy|review-guard|Promes|Proso/i);
for (const [name, host] of Object.entries({ APPROVAL_HOLD: HOST_HOLD, APPROVAL_STOP: HOST_STOP, APPROVAL_SCOPE_OFF: HOST_SCOPE, APPROVAL_LIVE_WORD: HOST_LIVE, DEPLOY_ASK: HOST_ASK, DEPLOY_LINE: HOST_LINE })) assert.equal(String(globalThis.__ap[name]), String(host), `${name}: the client and the Host agree`);

// The gate is not wider than Auto review's lists (2026-11-30). 1. The Host, client and Tether copies of STOP and HOLD are
// the plugin's. 2. Over random blocks, the button shows exactly when the block has no word of the STOP list, no HOLD word
// in a live block and no loose deploy line, and the Host's note says the same. AUTO_REVIEW_PLUGIN=<the Auto review
// plugin's index.js> reads the plugin's own lists (read only); npm test has an empty HOME, so it uses the Host's copies.
{
  let plugin = { STOP: HOST_STOP, HOLD: HOST_HOLD };
  if (process.env.AUTO_REVIEW_PLUGIN) {
    const text = readFileSync(process.env.AUTO_REVIEW_PLUGIN, 'utf8');
    const raw = (name) => { const m = new RegExp('^const ' + name + ' = String\\.raw`([^`]*)`;$', 'm').exec(text); assert.ok(m, `the plugin has ${name}`); return m[1]; };
    const stop = /^const STOP = \/(.*)\/u;$/m.exec(text), hold = /^const HOLD = new RegExp\(String\.raw`(.*)`, 'u'\);$/m.exec(text);
    assert.ok(stop && hold, 'the plugin has STOP and HOLD');
    const holdSource = hold[1].replaceAll('${NEGATED}', raw('NEGATED')).replaceAll('${DEPLOY_NOUN}', raw('DEPLOY_NOUN'));
    assert.ok(!holdSource.includes('${'), 'HOLD has no other part');
    plugin = { STOP: new RegExp(stop[1], 'u'), HOLD: new RegExp(holdSource, 'u') };
    console.log(`approve-button: STOP and HOLD compared with ${process.env.AUTO_REVIEW_PLUGIN}`);
  }
  const core = readFileSync(new URL('../tether/ios/Sources/Core.swift', import.meta.url), 'utf8');
  const swift = (name) => new RegExp(`let ${name} = try! NSRegularExpression\\(pattern: #"(.*)"#\\)`).exec(core)?.[1];
  for (const [list, copies] of Object.entries({ STOP: [HOST_STOP, globalThis.__ap.APPROVAL_STOP, swift('approvalStop')], HOLD: [HOST_HOLD, globalThis.__ap.APPROVAL_HOLD, swift('approvalHold')] })) {
    const [host, client, tether] = copies;
    assert.equal(String(host), String(plugin[list]), `index.js: the plugin's ${list}`);
    assert.equal(String(client), String(plugin[list]), `client.js: the plugin's ${list}`);
    assert.equal(tether, plugin[list].source, `Core.swift: the plugin's ${list}`);
  }
  const fold = (s) => s.normalize('NFC').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/[^\S\n]/g, ' ').trim();
  const lower = (s) => [s.toLocaleLowerCase('tr'), s.toLowerCase()];
  const button = (body) => {
    if (lower(body.normalize('NFC').trim().replace(/\s+/g, ' ')).some((t) => plugin.STOP.test(t))) return false;
    const scope = fold(body).replace(HOST_SCOPE, ' ');
    if (HOST_LIVE.test(scope) && lower(body).some((t) => plugin.HOLD.test(t))) return false;
    return !HOST_ASK.test(scope) || isDeployLine(fold(body));
  };
  const WORDS = ['Onaylıyorum:', 'Approve:', 'dal', "main'e", 'alınsın', 'push', 'merge', 'edilsin', 'test', 'fix/x', 'ekranı', 'raporu', '(', ')', ',', '.', ':', '?', '"',
    // STOP words and forms, also in upper case
    'dur', 'Durdur', 'DURUN', 'durduruldu', 'bekle', 'bekleyelim', 'iptali', 'İPTAL', 'yapma', 'etme', 'kurma', 'yayınlama', 'gönderme', 'silme', 'atma', 'başlatma',
    'denemesin', 'olmasın', 'gitmeyin', 'ertelendi', 'vazgeçildi', 'geri alınsın', 'geri çek', 'bırak', 'hayır', 'kalsın', 'yok', 'gerek yok', 'onay vermedim',
    'onaylamıyorum', 'Stop', 'cancel', 'do not', "don't",
    // the plugin's text form: a phrase split by white space or a line end, NFD letters, upper case that only the plain
    // lower case reads (the Turkish lower case of "IPTAL" is "ıptal")
    'geri', 'al', 'alınsın', 'çek', 'gerek', 'do', 'not', 'onay', 'vermedim', 'gönderme'.normalize('NFD'), 'vazgeçildi'.normalize('NFD'), 'IPTAL', 'SILME', 'GERI AL',
    // near misses: the button stays
    'durum', 'duru', 'bekleme', 'etmek', 'stopwatch', 'kurmaca', 'yoklama', 'bırakıldı', 'silmek', 'onaylıyorum', 'onay verdim',
    // HOLD words that are not in STOP, live words, scope phrases, deploy line parts
    'bekleyin', 'beklesin', 'onayımı kaldırıyorum', 'onaylamadım', 'şimdi olmaz', 'deploy şimdi olmaz', 'canlıya dokunma', 'askıya al',
    'canlı', 'CANLI', 'deploy', 'yayın', 'canlı değil', 'deploy ayrı onayla', 'yalnız yerel', 'CANLI DEPLOY PROMES', 'abc1234', '15c101d7', 'ŞİMDİ', 'SAAT 21:10'];
  const GAPS = [' ', ' ', ' ', '  ', '\n', ' \t'];
  let seed = 20261130; // mulberry32: the same blocks in each run
  const rand = (n) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
  const seen = { button: 0, stop: 0, liveHold: 0, quietHold: 0 };
  for (let i = 0; i < 4000; i++) {
    let body = WORDS[rand(WORDS.length)];
    for (let k = rand(10); k > 0; k--) body += GAPS[rand(GAPS.length)] + WORDS[rand(WORDS.length)];
    const want = button(body);
    assert.deepEqual(sentences(block(body)), want ? [body] : [], `the button follows the plugin's lists: ${JSON.stringify(body)}`);
    assert.equal(approveRuleNote(body) === undefined, want, `the Host's note agrees: ${JSON.stringify(body)}`);
    const flat = body.trim().replace(/\s+/g, ' ');
    if (want) seen.button++;
    if (lower(flat).some((t) => plugin.STOP.test(t))) seen.stop++;
    else if (lower(body).some((t) => plugin.HOLD.test(t))) seen[HOST_LIVE.test(fold(body).replace(HOST_SCOPE, ' ')) ? 'liveHold' : 'quietHold']++;
  }
  for (const [kind, n] of Object.entries(seen)) assert.ok(n >= 50, `the random blocks cover ${kind}: ${n}`);
  // The text form, also in fixed blocks (each has a STOP word only after NFC, white space as one space or plain lower case).
  for (const body of ['Onaylıyorum: hatalı commit geri\nalınsın.', 'Onaylıyorum: hatalı commit geri  alınsın.', `Onaylıyorum: mail ${'gönderme'.normalize('NFD')} adımı eklensin.`,
    "Onaylıyorum: IPTAL ekranı main'e alınsın.", "Onaylıyorum: SILME koruması main'e alınsın.", 'Approve: do\nnot merge.']) {
    assert.equal(button(body), false, `the plugin reads a STOP word: ${JSON.stringify(body)}`);
    assert.deepEqual(sentences(block(body)), [], `no button: ${JSON.stringify(body)}`);
    assert.notEqual(approveRuleNote(body), undefined, `a note: ${JSON.stringify(body)}`);
  }
}


// --- A branch or worktree removal: the button follows the removal guard (owner, 2026-12-29). Before, a click on such a
// block sent a sentence that the guard then refused. ---
// 1. The guard itself did not change: the accepted and refused approvals of test/assistant-guards.test.mjs (item 7) and
// the ones of this file, with the result of main 16af43c8 (B: branch, W: worktree).
const guardOf = (s) => { const k = approvalKinds(s.normalize('NFC').replace(/\s+/g, ' ').trim()); return `${k.branch ? 'B' : ''}${k.worktree ? 'W' : ''}`; };
const GUARD = {
  BW: ['dal ve geçici klasörü silinsin (canlı değil).', 'DAL VE GEÇİCİ KLASÖR SİLİNSİN (canlı değil).', 'dal ve geçici klasör silinecek (canlı değil).', 'dal ve geçici klasör kaldırılsın (canlı değil).',
    'dal ve geçici klasör silinebilir (canlı değil).', 'passkey dalını ve klasörünü sil (canlı değil).', "fix/x branch'i ve geçici klasörü silinsin (canlı değil).", 'geçici klasörler ve dallar silinsin (canlı değil).',
    "Promes'te main'e girmiş üç gece dalı ve geçici klasörleri silinsin (canlı değil)", "prosogutma dalı main'e --no-ff alınıp push edilsin, dal ve geçici klasörü silinsin (canlı değil)",
    "dal ve geçici klasörü silinsin, Tether'e dokunulmasın (canlı değil)"],
  B: ['dalı silebilirsin (canlı değil).', 'dal silinsin (canlı değil).', "dal main'e alınsın ve silinsin (canlı değil).", 'dalı ve klasörünü silebilirsin ama klasörü silme (canlı değil)', 'feature/y dalını sil.'],
  W: ['dal kalsın, geçici klasör silinsin (canlı değil).', "dal main'e alınsın ve geçici klasör silinsin (canlı değil).", 'dal, geçici klasörü ve uzak kopyası silinsin (canlı değil).'],
  '': ['dal ve geçici klasörün silinmesini onaylıyorum (canlı değil).', 'dalı ve geçici klasörü silmeyin (canlı değil).', "dalı silmiyoruz, main'e alınsın (canlı değil).", "dal silinmeyecektir, main'e alınsın (canlı değil).",
    "dalı silmeden main'e al (canlı değil).", 'dal ve geçici klasör silinmeli (canlı değil).', 'dal ve geçici klasör silinebilir mi?', "dal main'e alınsın, push edilsin ve silinsin (canlı değil).",
    "dal main'e alınsın ve push edilsin, sonra silinsin (canlı değil).", "dalın silinmesini istemiyorum, main'e alınsın (canlı değil).", 'dal silinecek değil, kalsın (canlı değil).', 'dalı silebilirsin ama silme, kalsın (canlı değil).',
    'dalı silebilirsin fakat silme (kalsın) (canlı değil).', 'dal silinecek ama şimdi değil (canlı değil).', 'dal silinsin ama şimdi olmaz (canlı değil).', 'dal silinsin, hayır silinmesin (canlı değil).', 'dal silinsin, emin değilim (canlı değil)',
    'dalı silebilirsin ama yapma (canlı değil)', 'dal silinsin, şimdilik gerek yok (canlı değil)', 'dal silinsin onayımı geri alıyorum (canlı değil)', 'dal silinsin mi? (canlı değil)',
    "dal main'e alınsın, iş listesi kayıtları silinsin (canlı değil).", 'dal ve geçici klasörü silinsin (canlı değil, deploy ayrı onayla)', "dal silinsin (main'e alındı, canlı değil).",
    'merge fix/x into main, push main, then delete the branch and its worktree (not live).'],
};
for (const [want, list] of Object.entries(GUARD)) assert.deepEqual(list.filter((s) => guardOf(`Onaylıyorum: ${s}`) !== want), [], `the guard names "${want}" as before`);
// 2. [block, what the guard would refuse, the word that the note quotes]: no button, and one note with the reason.
const REFUSED = [
  // The three blocks that this file expected to have a button (or no note) until 2026-12-29.
  ["Onaylıyorum: PR Addon S01 dalı ve geçici klasörü silinsin (main'e alındı, canlı değil).", 'a branch and a worktree', 'değil'],
  ['Onaylıyorum: “feature/x” dalını sil – sonra main → origin’e push et…', 'a branch', 'sonra'],
  ["Onaylıyorum: dal silinsin (main'e alındı, canlı değil).", 'a branch', 'değil'],
  // Another scope note in the same parentheses, a doubt, a question, a verb form that the guard does not read.
  ["Onaylıyorum: main'e girmiş 7 dal ve geçici klasörleri silinsin (canlı değil, deploy ayrı onayla).", 'a branch and a worktree', 'değil'],
  ['Onaylıyorum: dal silinsin, emin değilim (canlı değil).', 'a branch', 'emin'], ["Onaylıyorum: dal main'e alınsın, sonra silinsin (canlı değil).", 'a branch', 'sonra'],
  ['Onaylıyorum: dal silinsin mi?', 'a branch', '?'], ['Onaylıyorum: feature/x dalının silinmesini onaylıyorum.', 'a branch', 'silinmesini'],
  ['Onaylıyorum: dal ve geçici klasör silinmeli (canlı değil).', 'a branch and a worktree', 'silinmeli'], ["Onaylıyorum: fix/x worktree'si kaldırılmalı.", 'a worktree', 'kaldırılmalı'],
  // The branch is not next to the verb: a comma list, a chain of verbs, a list after the verb.
  ['Onaylıyorum: dal, geçici klasörü ve uzak kopyası silinsin (canlı değil).', 'a branch'], ["Onaylıyorum: dal main'e alınsın, push edilsin ve silinsin (canlı değil).", 'a branch'],
  ['Onaylıyorum: şunlar silinsin: fix/x dalı ve geçici klasörü.', 'a branch and a worktree'],
  // The guard reads Turkish only.
  ['Approve: delete the branch fix/x and its worktree.', 'a branch and a worktree'], ['Approve: merge fix/x into main, push main, then delete the branch (not live).', 'a branch'], ['Approve: remove the old worktree.', 'a worktree'],
  // The text form: NFD letters, upper case and line ends read as the guard reads them.
  [`Onaylıyorum: ${"dal silinsin (main'e alındı, canlı değil)".normalize('NFD')}.`, 'a branch', 'değil'], ["Onaylıyorum: DAL SİLİNSİN\n(MAIN'E ALINDI, CANLI DEĞİL).", 'a branch', 'DEĞİL'],
  ["Onaylıyorum: dal silinsin (main'e alındı, canlı değil).\nonay-jetonu: 2026-12-29-dal-1", 'a branch', 'değil'],
  // Review of 2026-12-29 (P2-1): the noun of the verb with "I approve" or "I permit".
  ['Onaylıyorum: feature/x dalını silmeni onaylıyorum.', 'a branch', 'silmeni'], ['Onaylıyorum: feature/x dalını silmenizi onaylıyorum.', 'a branch', 'silmenizi'],
  ['Onaylıyorum: feature/x dalını silmeyi onaylıyorum.', 'a branch', 'silmeyi'], ['Onaylıyorum: feature/x dalını silmene izin veriyorum.', 'a branch', 'silmene'],
  ['Onaylıyorum: feature/x dalını silmen için onay veriyorum.', 'a branch', 'silmen'], ['Onaylıyorum: feature/x dalını silmeni.', 'a branch', 'silmeni'],
  ["Onaylıyorum: fix/x worktree'sini kaldırmanı onaylıyorum.", 'a worktree', 'kaldırmanı'], ['Onaylıyorum: dal ve geçici klasörü kaldırmanıza izin veriyorum.', 'a branch and a worktree', 'kaldırmanıza'],
  // P3-1: words that the guard does not read, and the folder of a branch in its own part.
  ['Onaylıyorum: fix/x branchini sil.', 'a branch'], ['Onaylıyorum: fix/x branchi silinsin (canlı değil).', 'a branch'], ['Onaylıyorum: fix/x çalışma ağacı silinsin (canlı değil).', 'a worktree', 'çalışma'],
  ['Onaylıyorum: dal silinsin ve klasörü de kaldırılsın (canlı değil).', 'a worktree'], ['Onaylıyorum: dalı sil, klasörünü de sil.', 'a worktree'],
  ["Onaylıyorum: fix/x dalını main'e al ve klasörünü sil (yedek alındı, canlı değil).", 'a worktree', 'değil'], ["Onaylıyorum: fix/x dalını main'e al ve sil (yedek alındı, canlı değil).", 'a branch', 'değil'],
  ["Onaylıyorum: dal main'e alınsın, sonra silinebilir mi?", 'a branch', '?'], ['Approve: delete the old branch and then the worktree.', 'a branch and a worktree'],
  ["Onaylıyorum: fix/x dalı güncellensin, main'e al ve sil (canlı değil).", 'a branch'], ["Onaylıyorum: dal main'e alınsın, ardından silinmesini onaylıyorum.", 'a branch', 'silinmesini'],
  ["Onaylıyorum: fix/x dalını sil ve main'e al ve eski notu sil (yedek alındı, canlı değil).", 'a branch', 'değil'],
  // A word between them that ends as "notu" does, but is no other thing.
  ['Onaylıyorum: dal kalıcı silinsin (yedek alındı, canlı değil).', 'a branch', 'değil'], ["Onaylıyorum: fix/x worktree'si hızlı silinsin (yedek alındı, canlı değil).", 'a worktree', 'değil'],
  ['Approve: delete the stale worktree and keep the branch.', 'a worktree'],
];
assert.deepEqual(REFUSED.filter(([s]) => sentences(block(s)).length > 0).map(([s]) => s), [], 'a removal that the guard refuses gets no button');
assert.deepEqual(REFUSED.filter(([s, what, word]) => {
  const note = approveRuleNote(s) ?? '';
  return !note.includes(`asks to remove ${what}, but Branch and worktree removal would refuse it`) || (word === undefined ? /reads "/.test(note) : !note.includes(`reads "${word}" as`)) || !note.includes('"dal ve geçici klasörü silinsin (canlı değil)"');
}).map(([s]) => `${s} → ${approveRuleNote(s)}`), [], 'the note says what the guard refuses, why, and a form that works');
assert.doesNotMatch(REFUSED.map(([s]) => approveRuleNote(s)).join('\n'), /Furkan|\/Users\/|aiproxy|review-guard|Promes|Proso/i, 'the note names no product or person');
// 3. The button stays: the guard accepts the removal, or the block asks for no branch or worktree removal.
const KEPT = ['Onaylıyorum: dal ve geçici klasörü silinsin (canlı değil).', 'Onaylıyorum: feature/y dalını sil.', "Onaylıyorum: dal main'e alınsın, push edilsin, dal ve geçici klasörü silinsin (canlı değil).",
  'Onaylıyorum: dal ve geçici\n  klasörü silinsin (canlı\n değil).\nonay-jetonu: 2026-12-29-dal-1', "Onaylıyorum: dal main'e alınsın ve silinsin (canlı değil).", 'Onaylıyorum: .worktrees/feature-x klasörünü sil.',
  'Onaylıyorum: dosyayı sil.', 'Onaylıyorum: test klasöründeki geçici dosyalar silinsin.', "Onaylıyorum: dal main'e alınsın; yorum kaldırılsın.", "Onaylıyorum: dal main'e alınsın, iş listesi kayıtları silinsin (canlı değil).",
  'Onaylıyorum: sil ve yeniden oluştur.', "Onaylıyorum: dalı silmeden main'e al (canlı değil).", 'Onaylıyorum: feature/x dalındaki eski dosya silinsin (yedek alındı, canlı değil).',
  'Onaylıyorum: silinen dalların listesi plana yazılsın.', "Onaylıyorum: dal silindi, plan notu main'e alınsın.", "Onaylıyorum: dal push edilsin; geçici dosya oluşturulsun ve silinsin (yedek alındı, canlı değil).",
  "Onaylıyorum: silindir dalı main'e alınsın, canlı değil.", 'Approve: delete the files in test/fixtures and run the 12 tests.', 'Approve: remove the extra branch check from index.js.', 'Approve: merge the branch, then delete the old log files.'];
// The token line is an id: a "dal" in it is no request.
KEPT.push('Onaylıyorum: eski notu sil\nonay-jetonu: 2026-12-29-dal-1');
KEPT.push(
  // Review of 2026-12-29 (P2-2): the delete form belongs to the noun after it, so it does not take the branch before it.
  "Onaylıyorum: dal main'e alınsın, silinecek dosyalar listelensin (canlı değil).", "Onaylıyorum: fix/x dalı main'e alınsın, Sil düğmesi eklensin (canlı değil).",
  'Onaylıyorum: fix/x dalı push edilsin, kaldır butonu düzeltilsin (canlı değil).', "Onaylıyorum: dal main'e alınsın, dal silmeyi anlatan belge yazılsın (canlı değil).",
  // P3-2: another object: after "and merge", after "al ve", and a note or a list of branches.
  'Approve: remove the stale worktree check and merge the branch fix/x.', "Onaylıyorum: fix/x dalını main'e al ve eski log dosyasını sil (yedek alındı, canlı değil).",
  "Onaylıyorum: fix/x dalı main'e alınıp eski log dosyası silinsin (yedek alındı, canlı değil).", 'Onaylıyorum: dal notu silinsin (yedek alındı, canlı değil).',
  'Onaylıyorum: worktree listesi silinsin (yedek alındı, canlı değil).', 'Onaylıyorum: çalışma ağacındaki eski dosya silinsin (yedek alındı, canlı değil).');
assert.deepEqual(KEPT.filter((s) => sentences(block(s))[0] !== s), [], 'no branch or worktree removal that the guard refuses: the button stays');
assert.deepEqual(KEPT.filter((s) => approveRuleNote(s) !== undefined), [], 'and no note');
// 4. The guard is off without the Assistant or without a Damon chat: it refuses nothing, so the button must not go.
{
  const git = { name: 'bash', arguments: { command: 'git branch -D fix/x' }, agent: { id: 'c', session: { id: 'c', header: { cwd: '/w' } } } };
  for (const [state, on, id] of [['a Damon chat', true, 'd'], ['Assistant is off', false, 'd'], ['no Damon chat', true, undefined]]) {
    let gate; const assistant = { isOn: () => on, id: () => id, rootOf: (x) => x };
    installRemovalGuard({ on: (_, fn) => { gate = fn; }, get: () => undefined, sessionQuery: { observeSession: async () => ({ events: [] }) } }, assistant);
    const denied = (await gate(git, async () => 'next'))?.kind === 'deny';
    assert.equal(denied, state === 'a Damon chat', `the guard with ${state}`);
    assert.equal(removalGuardOn(assistant), denied, `the button reads the same state: ${state}`);
  }
  assert.deepEqual(REFUSED.filter(([s]) => approveRuleNote(s, [], false) !== undefined).map(([s]) => s), [], 'guard off: no note');
  const node = { kind: 'assistant-step', key: 'k', data: { status: 'settled', finalNode: { seq: 1 }, blocks: [{ kind: 'text', text: block(REFUSED[0][0]) }] } }; const chat = { nodes: new Map([['k', node]]) };
  assert.deepEqual(onayMarks(chat), [], 'guard on: the block stays code');
  globalThis.__ap.setRemovalGuard(false);
  assert.deepEqual(REFUSED.filter(([s]) => sentences(block(s))[0] !== s).map(([s]) => s), [], 'guard off: the button stays');
  assert.deepEqual(onayMarks(chat), [['k', REFUSED[0][0], 'text']], 'a switch change reads the drawn answers again');
  // The other checks do not depend on the guard.
  for (const s of ['Onaylıyorum: dalı silmeyin.', 'a'.repeat(APPROVAL_MAX + 1), "CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ: dal silinsin."]) assert.deepEqual(sentences(block(s)), [], `guard off: still no button: ${s.slice(0, 60)}`);
  globalThis.__ap.setRemovalGuard(true);
  assert.deepEqual(REFUSED.filter(([s]) => sentences(block(s)).length > 0).map(([s]) => s), [], 'guard on again: no button');
  assert.deepEqual(onayMarks(chat), [], 'and the block is code again');
}

// --- Advice for a block that keeps its button (error review of 2026-11-27). Both blocks pass the gate's checks, so the
// button stays; the Host's note asks for a better block. ---
// An SQL step that is not read-only (10:25: Auto review denied the agent's database write after the approval).
const SQL_NOTE = 'Composer Plus → Approve button: your last `onay` block names an SQL step that is not read-only. Auto review always denies an agent\'s database write, also with the user\'s approval. Remove the step from the block and give it to the user as a "Senden" step, with the reason in one sentence.';
for (const s of ["Onaylıyorum: E2E Operatör hesabı promes-test'te tek satır SQL ile aktif edilip testler çalışsın (canlı değil).", 'Onaylıyorum: test veritabanında sql ile iki satır silinsin.',
  "Onaylıyorum: test kaydı SQL'le düzeltilsin.", 'Onaylıyorum: stok SQL üzerinden güncellensin (canlı değil).',
  // Review 4 (P2): only a write verb near SQL counts, also a word that starts like a read ("okul").
  'Onaylıyorum: SQL ile okul kaydı silinsin.', 'Onaylıyorum: SQL ile yeni satır INSERT edilsin.', 'Onaylıyorum: SQL ile kullanıcı pasife alınsın.',
  // Review 5 (P4): grup, ekip and kayıp are nouns, not converbs; a participle before the last word does not hide its verb.
  'Onaylıyorum: SQL ile grup kodu güncellensin.', 'Onaylıyorum: SQL ile ekip kaydı silinsin.', 'Onaylıyorum: SQL ile silinen satırlar geri eklensin.',
  // Review 6 (P3): an active participle and -ken write; (P4) more -Ip/-Up nouns.
  'Onaylıyorum: SQL ile stok güncelleyen sorgu çalıştırılsın.', 'Onaylıyorum: SQL ile kayıtları silen sorgu çalışsın.',
  'Onaylıyorum: SQL ile eksik kayıtları ekleyen betik çalıştırılsın.', 'Onaylıyorum: SQL ile hesabı aktifleştiren sorgu çalıştırılsın.',
  'Onaylıyorum: SQL ile kayıtlar güncellenirken log tutulsun.', 'Onaylıyorum: SQL ile backup tablosu silinsin.',
  'Onaylıyorum: SQL ile lookup tablosuna kayıt eklensin.', 'Onaylıyorum: SQL ile sahip alanı güncellensin.',
  // Review 7 (P3): "aktif eden/ederek"; (P4) more write verbs, "takip", a finite verb before "ve".
  'Onaylıyorum: SQL ile hesabı aktif eden sorgu çalıştırılsın.', 'Onaylıyorum: SQL ile hesap aktif ederek test başlatılsın.',
  'Onaylıyorum: SQL ile log tablosu temizlensin.', 'Onaylıyorum: SQL ile eski kayıtlar kaldırılsın.', 'Onaylıyorum: SQL ile sayaç sıfırlansın.',
  'Onaylıyorum: SQL ile geçici tablo truncate edilsin.', 'Onaylıyorum: SQL ile eski tablo drop edilsin.',
  'Onaylıyorum: SQL ile takip numarası güncellensin.', 'Onaylıyorum: SQL ile kayıtlar silinecek ve rapor yazılacak.',
  // Review 8 (P4): -mAdAn before "önce" is "before"; a suffix with no apostrophe after a write word.
  'Onaylıyorum: SQL ile kaydı silmeden önce yedek alınsın.', 'Onaylıyorum: SQL ile kayıtlar updatelensin.', 'Onaylıyorum: SQL ile INSERTler çalıştırılsın.']) {
  assert.deepEqual(sentences(block(s)), [s], `the button stays: ${s}`);
  assert.equal(approveRuleNote(s), SQL_NOTE, `an SQL write: ${s}`);
}
for (const s of ["Onaylıyorum: promes-test'te salt okunur SQL ile hesap durumu okunsun.", 'Onaylıyorum: SQL SELECT ile sayım alınsın.', "Onaylıyorum: tablo SQL ile okunarak rapor yazılsın.",
  'Onaylıyorum: SQL ile yalnız okuma yapılsın.', "Onaylıyorum: MySQL sürücüsü güncellensin (canlı değil).", "Onaylıyorum: SQLite dosyası yedeklensin.",
  // Review 1 (P2): a code change that only names SQL is no step done with SQL.
  "Onaylıyorum: perf/sap-okuma-sql-yazma-akisi dalı push edilsin (canlı değil).", "Onaylıyorum: yeni SQL dosyasına iki sütun eklensin (canlı değil).",
  "Onaylıyorum: doğrudan SQL ile okuyan hotfix main'e alınsın (canlı değil).", "Onaylıyorum: SQL sorgusu düzeltmesi main'e alınsın (canlı değil).",
  "Onaylıyorum: fix/sql-timeout dalı main'e alınsın (canlı değil).",
  // Review 2 (P3): a code target in the block.
  "Onaylıyorum: doğrudan SQL ile yazan hotfix main'e alınsın (canlı değil).", "Onaylıyorum: SQL ile çalışan stok raporu düzeltmesi main'e alınsın.",
  // Review 3 (P2): read-only verbs; (P4) a code target in Turkish upper case ("MAIN" → "maın", "COMMIT" → "commıt").
  'Onaylıyorum: SQL ile sipariş sayısı sorgulansın.', 'Onaylıyorum: SQL ile hesap durumu kontrol edilsin.', 'Onaylıyorum: SQL ile son 10 kayıt listelensin.',
  'Onaylıyorum: SQL ile iki tablo karşılaştırılsın.', "Onaylıyorum: SQL ile yazan hotfix MAIN'e alınsın.", 'Onaylıyorum: SQL ile yazan düzeltme COMMIT edilsin.',
  // Review 4 (P2): a read in other words; a write verb only after a read converb or away from SQL.
  'Onaylıyorum: SQL ile hesap durumu doğrulansın.', 'Onaylıyorum: SQL ile stok farkı incelensin.', 'Onaylıyorum: SQL ile veri çekilsin.',
  'Onaylıyorum: SQL ile aktif kayıtlar sayılsın.', 'Onaylıyorum: SQL ile mail ekleri sayılsın, rapor dosyaya yazılsın.',
  // Review 4 (P3): more code target forms.
  "Onaylıyorum: SQL ile kayıt güncelleyen fix/x dalını main'e al.", "Onaylıyorum: SQL ile stok yazan düzeltme main'e birleştirilsin (canlı değil).",
  'Onaylıyorum: SQL ile stok güncelleyen fix/stok dalını test et (canlı değil).',
  // Review 5 (P3): a participle (-An, -mIş) before another word names the rows of a read.
  'Onaylıyorum: SQL ile dün eklenen kayıtlar sayılsın.', 'Onaylıyorum: SQL ile silinmiş kayıtlar listelensin.',
  'Onaylıyorum: SQL ile güncellenen satırlar kontrol edilsin.', 'Onaylıyorum: SQL ile yazılmış rapor sorgusu çalıştırılsın.',
  // Review 7 (P3): "without" (-mAdAn); (P4) more row-naming forms, nouns and column names.
  'Onaylıyorum: SQL ile hiçbir kaydı değiştirmeden stok sayımı okunsun.', 'Onaylıyorum: SQL ile silinecek kayıtlar listelensin.',
  'Onaylıyorum: SQL ile güncellenmeyen kayıtlar sayılsın.', 'Onaylıyorum: SQL ile kaydın silindiği tarih bulunsun.',
  'Onaylıyorum: SQL ile dün eklenenler sayılsın.', 'Onaylıyorum: SQL ile son güncelleme tarihi okunsun.',
  'Onaylıyorum: SQL ile eklenti ayarları okunsun.', 'Onaylıyorum: SQL ile yazışma kayıtları sayılsın.',
  'Onaylıyorum: SQL ile updated_at alanı okunsun.', 'Onaylıyorum: SQL ile deleted_at dolu kayıtlar sayılsın.',
  'Onaylıyorum: SQL ile eklentiden gelen kayıtlar sayılsın.', 'Onaylıyorum: SQL ile yazıcıdan gelen kayıtlar sayılsın.',
  // Review 8 (P3): a participle before "ve" names the rows too.
  'Onaylıyorum: SQL ile dün eklenen ve silinen kayıtlar sayılsın.', 'Onaylıyorum: SQL ile güncellenen ve silinen satırlar listelensin.',
  // Review 9 (P4): a name that starts with a write word (SAP's UpdateDate, dropdown); "son/ilk …-mAdAn önce" is a time.
  'Onaylıyorum: SQL ile OITM UpdateDate alanı okunsun.', 'Onaylıyorum: SQL ile dropdown seçenekleri okunsun.',
  'Onaylıyorum: SQL ile son güncellemeden önce eklenen kayıtlar sayılsın.'])
  assert.equal(approveRuleNote(s), undefined, `read only or not SQL: ${s}`);
// A Composer Plus live copy without a release (the owner's rule, 2026-11-27 10:49).
const COPY_NOTE = 'Composer Plus → Approve button: your last `onay` block names the Composer Plus live copy but no release. The owner\'s rule (2026-11-27): each Composer Plus live copy update also gets a release (GitHub release and npm publish). Add the release to the same block, or write in one sentence why it is not possible.';
for (const s of ['Onaylıyorum: Composer Plus canlı kopyası main ee06f990 ile güncellensin.', "Onaylıyorum: ComposerPlus dalı main'e alınsın ve canlı kopyaya kopyalansın.",
  // Review 2 (P3): "sonra" is no exclusion.
  'Onaylıyorum: Composer Plus canlı kopyası sonra güncellensin.',
  // Review 4: a commit-like number with two dots only is no version.
  'Onaylıyorum: Composer Plus canlı kopyası 1.34 ile güncellensin.',
  // Review 6 (P4): "npm test" is no release.
  'Onaylıyorum: Composer Plus canlı kopyası main 2c2056c9 ile güncellensin (npm test geçti).',
  // Review 7 (P4): other npm commands are no release either.
  'Onaylıyorum: Composer Plus canlı kopyası main 2c2056c9 ile güncellensin (npm run test:all geçti).',
  'Onaylıyorum: Composer Plus canlı kopyası npm ci sonrası güncellensin.', 'Onaylıyorum: Composer Plus canlı kopyası npm pack --dry-run sonrası güncellensin.']) {
  assert.deepEqual(sentences(block(s)), [s], `the button stays: ${s}`);
  assert.equal(approveRuleNote(s), COPY_NOTE, `a live copy without a release: ${s}`);
}
for (const s of ['Onaylıyorum: Composer Plus canlı kopyası güncellensin ve 1.34.0 release yapılsın.', 'Onaylıyorum: Composer Plus canlı kopyası ve sürüm 1.34.0 (GitHub, npm) yayınlansın.',
  "Onaylıyorum: Composer Plus dalı main'e alınsın (canlı kopya değil).", "Onaylıyorum: Composer Plus dalı main'e alınsın, canlı kopya ayrı onayla.",
  'Onaylıyorum: Tether canlı kopyası güncellensin.', "Onaylıyorum: Composer Plus dalı main'e alınsın (canlı değil).",
  // Review 1 (P3): the block keeps the live copy out.
  "Onaylıyorum: Composer Plus dalı main'e alınsın, canlı kopya hariç.", "Onaylıyorum: Composer Plus düzeltmesi canlı kopyaya dokunmadan main'e alınsın.",
  "Onaylıyorum: Composer Plus dalı main'e alınsın (canlı kopya sonra ayrı onayla).", "Onaylıyorum: Composer Plus dalı main'e alınsın (canlı değil, canlı kopya ayrı).",
  // Review 2 (P3): "yayımla…/yayınla…" is the release.
  'Onaylıyorum: Composer Plus 1.34.0 yayımlansın ve canlı kopyası güncellensin.', 'Onaylıyorum: Composer Plus yayınlansın, canlı kopya güncellensin.',
  // Review 3 (P4): a backup or a check of the live copy is no update.
  'Onaylıyorum: Composer Plus canlı kopyasının yedeği alınsın.', 'Onaylıyorum: Composer Plus canlı kopyası live-copy-check ile denetlensin.',
  'Onaylıyorum: Composer Plus canlı kopyalarının yedeği alınsın.',
  // Review 4 (P3): a version number is the release.
  "Onaylıyorum: Composer Plus canlı kopyası 1.34.0'a güncellensin.", 'Onaylıyorum: Composer Plus canlı kopyası v1.34.0 ile güncellensin.',
  // Review 8 (P4): "npm package" names the release.
  'Onaylıyorum: Composer Plus npm package ve canlı kopya güncellensin.'])
  assert.equal(approveRuleNote(s), undefined, `a release, not live, or not Composer Plus: ${s}`);
// Review 5 (P4): a date, an IP address, a commit SHA or a thousands number is no version number; a real version still is.
// All wrong rows at once.
assert.deepEqual(['Onaylıyorum: Composer Plus canlı kopyası 30.11.2026 tarihinde güncellensin.',
  'Onaylıyorum: Composer Plus canlı kopyası 1.000.000 satırlık log ile güncellensin.',
  'Onaylıyorum: Composer Plus canlı kopyası 1.12.2026 günü güncellensin.', 'Onaylıyorum: Composer Plus canlı kopyası 2026-11-30 günü güncellensin.',
  'Onaylıyorum: Composer Plus canlı kopyası 192.168.2.245 makinesinde güncellensin.', 'Onaylıyorum: Composer Plus canlı kopyası 10.0.0.1 üzerinde güncellensin.',
  "Onaylıyorum: 30.11.2026'da Composer Plus canlı kopyası 192.168.2.19 üzerinde main 8ca1ed48 ile güncellensin."].filter((s) => approveRuleNote(s) !== COPY_NOTE), [],
  'a date, an IP or a SHA is no release');
assert.deepEqual(['Onaylıyorum: Composer Plus canlı kopyası 30.11.2026 tarihinde v0.2.3-alpha.1 ile güncellensin.',
  'Onaylıyorum: Composer Plus canlı kopyası 192.168.2.245 üzerinde 1.35.0 ile güncellensin.',
  'Onaylıyorum: Composer Plus canlı kopyası 2026-11-30 günü güncellensin: 1.35.0.', 'Onaylıyorum: Composer Plus canlı kopyası 0.2.2-rc.5 ile güncellensin.'
].filter((s) => approveRuleNote(s) !== undefined), [], 'a version next to a date or an IP is the release');
// Error review of 2026-12-07: "bütün dillerde" in an approval; Auto review denied the German and the Vietnamese edits,
// because it checks each language by name. A block that names each language, or that is not about Composer Plus, gets no note.
const LANG_NOTE = /^Composer Plus → Approve button: your last `onay` block has "[^"]+" but does not name each language\. .*its name and code, for example "Almanca \(de\)": en, zh, tr, es, pt-BR, fr, de, ru, ja, ko, id, vi, hi\.$/;
for (const s of ['Onaylıyorum: Composer Plus docs/features.json metni bütün dillerde güncellensin (canlı değil).', 'Onaylıyorum: Composer Plus TÜM DILLERDE çeviri düzeltilsin.', 'Onaylıyorum: Composer Plus README her dilde düzeltilsin.', 'Approve: fix the Composer Plus text in All Languages.',
  'Onaylıyorum: Composer Plus tüm dillerdeki README düzeltilsin.', 'Onaylıyorum: ComposerPlus her dildeki metin düzeltilsin.',
  // Review round 2 (P4-C): more than one space between the words, and "dillere".
  'Onaylıyorum: Composer Plus metni tüm  dillerde güncellensin.', 'Onaylıyorum: Composer Plus metni tüm dillere çevrilsin.', 'Onaylıyorum: Composer Plus metni bütün dillere çevrilsin.',
  'Approve: fix the Composer Plus text in all  languages.',
  // Review round 3 (P4-2): "tüm/bütün diller için" and "her dile".
  'Onaylıyorum: Composer Plus metni tüm diller için güncellensin.', 'Onaylıyorum: Composer Plus metni bütün  diller için güncellensin.', 'Onaylıyorum: Composer Plus metni her dile çevrilsin.',
  'Onaylıyorum: Composer Plus TÜM DILLER IÇIN güncellensin.']) assert.match(approveRuleNote(s) ?? '', LANG_NOTE, `all languages: ${s}`);
assert.match(approveRuleNote('Onaylıyorum: Composer Plus metni tüm dillere çevrilsin.'), /has "tüm dillere"/, 'the note quotes the words');
assert.match(approveRuleNote('Onaylıyorum: Composer Plus metni tüm diller için güncellensin.'), /has "tüm diller için"/, 'the note quotes "için"');
assert.equal(approveRuleNote('Onaylıyorum: Composer Plus metni her dilekçe için güncellensin.'), undefined, '"her dilekçe" is no language word');
// Review round 4 (P3-d): "13 dilde", "on üç dile", "tüm dillerin", "bütün diller ve"; (P4-b) "her dile getirdiği" is no language word.
for (const s of ['Onaylıyorum: Composer Plus dalın değişiklikleri 13 dilde ve llms metninde elle eklensin (canlı değil).', 'Onaylıyorum: Composer Plus tüm dillerin README dosyalarında düzeltilsin.',
  'Onaylıyorum: Composer Plus bütün diller ve llms için güncellensin.', 'Onaylıyorum: Composer Plus metni 13 dile çevrilsin.', 'Onaylıyorum: Composer Plus metni on üç dilde güncellensin.',
  'Onaylıyorum: Composer Plus metni ON ÜÇ DILE çevrilsin.']) assert.match(approveRuleNote(s) ?? '', LANG_NOTE, `all languages: ${s}`);
for (const s of ['Onaylıyorum: Composer Plus metni, Furkan\'ın her dile getirdiği istekle güncellensin.', 'Onaylıyorum: Composer Plus 113 dilde değil, yalnız tr metni güncellensin.',
  'Onaylıyorum: Composer Plus metni 2.13 dilde güncellensin.']) assert.equal(approveRuleNote(s), undefined, `no language note: ${s}`);
for (const s of ['Onaylıyorum: Composer Plus docs/features.json metni güncellensin (canlı değil).', 'Onaylıyorum: Composer Plus bütün dillerde (en, zh, tr, es, pt-BR, fr, de, ru, ja, ko, id, vi, hi) güncellensin.', 'Onaylıyorum: Composer Plus BÜTÜN DILLERDE (EN, ZH, TR, ES, PT-BR, FR, DE, RU, JA, KO, ID, VI, HI) güncellensin.',
  'Onaylıyorum: Prosogutma sitesi bütün dillerde güncellensin (canlı değil).']) assert.equal(approveRuleNote(s), undefined, `no language note: ${s}`);
assert.deepEqual(Object.keys((await import('../index.js')).OUTAGE_NOTES), (await import('../scripts/build-docs.mjs')).DOC_LANGUAGES, 'the note names the languages of the docs');
// A hold word still wins: its note comes first.
assert.match(approveRuleNote('Onaylıyorum: Composer Plus canlı kopyası güncellensin, SQL ile kayıt iptal edilsin.'), /has "iptal/, 'the hold word note first');

// --- onay-jetonu format advice (2026-12-31): Auto review rejects malformed ids (e.g. MMDD without 4-digit year) as BAD FORMAT ---
assert.match(APPROVE_SECTION, /YYYY-MM-DD-<lowercase-words>.*4-digit year/, 'prompt rule specifies the YYYY-MM-DD-<lowercase-words> token format');
for (const good of [
  'Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-task-1',
  'Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-a.',
  `Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-${'a'.repeat(53)}`,
]) assert.equal(approveRuleNote(good), undefined, `valid onay-jetonu gets no note: ${good}`);
for (const bad of [
  'Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 1231-demo-219-4',
  'Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-Demo-1',
  'Onaylıyorum: demo işi yapılsın.\nonay-jetonu: bilinmeyen-1',
  'Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-',
  `Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-${'a'.repeat(54)}`,
  'Onaylıyorum: demo işi yapılsın. onay-jetonu: 2026-12-31-task-1',
  'onay-jetonu: 2026-12-31-task-1',
]) {
  const note = approveRuleNote(bad);
  assert.match(note ?? '', /invalid `onay-jetonu` line.*YYYY-MM-DD-<lowercase-words>/, `invalid onay-jetonu gets advice: ${bad}`);
  assert.doesNotMatch(note ?? '', /Furkan|\/Users\/|aiproxy|review-guard|Promes|Proso/i, 'token note stays public-safe');
}
assert.match(approveRuleNote('Onaylıyorum: demo işi yapılsın.\nonay-jetonu: 2026-12-31-a-1\nonay-jetonu: 2026-12-31-b-2') ?? '', /more than one `onay-jetonu` line/, 'duplicate onay-jetonu gets advice');

// --- deployProducts (2026-11-18: a strict line with a product that the gate does not know got a button twice; the gate
// knows only its own products). Empty: any product word. Set: only those names, in the note and in the prompt rule. Made-up names only. ---
assert.deepEqual(deployProductsOf(undefined), []); assert.deepEqual(deployProductsOf({ deployProducts: 'shop' }), [], 'not a list: empty');
assert.deepEqual(deployProductsOf({ deployProducts: ['Acme-Web', 'SHOP', 'shop', 'two words', 7, 'a'] }), ['acme-web', 'shop'], 'folded, once, only names that the line can hold');
const PRODUCTS = ['acme-web', 'shop'];
assert.equal(isDeployLine('canli deploy anything 15c101d7 simdi'), true, 'empty: any product word');
assert.equal(isDeployLine('canli deploy anything 15c101d7 simdi', PRODUCTS), false);
assert.equal(isDeployLine('canli deploy shop 15c101d7 simdi', PRODUCTS), true);
assert.equal(isDeployLine('canli deploy shop-x 15c101d7 simdi', PRODUCTS), false, 'the whole word, not a prefix');
for (const s of ['CANLI DEPLOY SHOP 15c101d7 ŞİMDİ', 'Onaylıyorum: canli deploy Acme-Web 15c101d7 saat 21.10']) {
  assert.equal(approveRuleNote(s, PRODUCTS), undefined, `a known product: ${s}`);
}
const other = 'CANLI DEPLOY OTHERAPP 15c101d7 ŞİMDİ';
assert.equal(approveRuleNote(other), undefined, 'no list: any product word');
assert.match(approveRuleNote(other, PRODUCTS), /not the strict deploy line.*"CANLI DEPLOY <ACME-WEB\|SHOP> <commit SHA> ŞİMDİ" or "CANLI DEPLOY <ACME-WEB\|SHOP> <commit SHA> SAAT HH:MM"/, 'a product that the gate does not know: the note names the valid names');
assert.equal(approveSection(), APPROVE_SECTION);
assert.match(approveSection(PRODUCTS), /strict line "CANLI DEPLOY <ACME-WEB\|SHOP> <commit SHA> ŞİMDİ" or "CANLI DEPLOY <ACME-WEB\|SHOP> <commit SHA> SAAT HH:MM"/, 'the prompt rule names the valid names');
assert.doesNotMatch(approveSection(PRODUCTS), /<PRODUCT>/);
// The client: the route's `products` set the same line; an empty list gives any product word back.
globalThis.__ap.setDeployProducts(PRODUCTS);
assert.deepEqual(sentences(block(other)), [], 'client: a product that the gate does not know gets no button');
assert.deepEqual(sentences(block('CANLI DEPLOY SHOP 15c101d7 ŞİMDİ')), ['CANLI DEPLOY SHOP 15c101d7 ŞİMDİ'], 'client: a known product');
globalThis.__ap.setDeployProducts(['bad name']);
assert.deepEqual(sentences(block(other)), [other], 'client: no valid name, any product word');
globalThis.__ap.setDeployProducts([]);

// --- ApproveButtons in dsh's turn-tail slot ---
const flush = () => new Promise((r) => setTimeout(r, 0));
const t = (k, p) => (p === undefined ? k : `${k}:${JSON.stringify(p)}`);
const texts = (node) => (Array.isArray(node) ? node.flatMap(texts) : node === null || node === undefined || node === false ? [] : typeof node !== 'object' ? [String(node)] : (node.c ?? []).flatMap(texts));
const buttonsOf = (view) => (view === null ? [] : view.c.flat().filter((c) => c?.t === 'button'));
const tail = (turn, seq, text, status = 'settled') => ({ kind: 'turn-tail', anchorSeq: seq, data: { turn, seq: seq + 1, closing: { status, turn, blocks: [{ kind: 'text', text }], finalNode: { seq } } } });
const user = (seq, text) => ({ kind: 'user', anchorSeq: seq, data: { seq, text } });
const chat = (...nodes) => ({ nodes: new Map(nodes.map((n, i) => [`k${i}`, n])) });
let session = { blank: false, running: false, subagent: null, removed: false };
let input = { phase: 'plain', draft: '', attachmentIds: [] };
const OLD_ASK = 'Onaylıyorum: feature/eski dalını sil.'; const OLD = block(OLD_ASK);
const NEW = `Done.\n\n${block(PUSH)}`;
let view = chat(tail(1, 10, OLD), user(15, block('Onaylıyorum: kullanıcı mesajı.')), tail(2, 20, NEW));
const rbState = { spans: [], withdrawn: [], rewind: false, busy: false, error: null, redo: null, inherited: 0 };
const rollback = { of: () => rbState, subscribe: () => () => {} };
const check = createRollbackCheck(async () => true);
const sent = []; let gate; let failNext = false;
// No pause after a send (0): these checks click again at once. test/pending-approvals.test.mjs checks the pause.
const picks = createOptionPicks(async (id, text) => { sent.push([id, text]); if (gate) await gate; if (failNext) { failNext = false; throw new Error('conversation.send failed: busy'); } }, 0);
const hooks = { useSession: (sel) => sel(session), useInput: (sel) => sel(input), useChat: (sel) => sel(view) };
const cell = (seq, C = ApproveButtons) => mount(C, { sessionId: 'A', turn: {}, seq, ...hooks, picks, check, rollback, t });
const newest = cell(20); const older = cell(10);
assert.equal(newest.render(), null, 'nothing before the Host answered (withdrawn answers)');
await flush();
let out = newest.render();
assert.equal(out.p.role, 'group'); assert.equal(out.p['aria-label'], 'approve.group'); assert.equal(out.p['data-composer-plus-approve'], '20');
let buttons = buttonsOf(out);
// Until 2026-12-29 only the newest block had a button. Now the older approval, which you did not send, stays after it.
assert.deepEqual(buttons.map((b) => b.p.title), [PUSH, OLD_ASK]); assert.deepEqual(texts(buttons[0]), ['approve.button', PUSH], 'the button: "Approve" and the sentence that it sends');
assert.equal(buttons[0].p.title, PUSH); assert.equal(buttons[0].p.type, 'button');
assert.equal(older.render(), null, 'the older answer itself shows no button: all are under the newest one');
assert.equal(cell(15).render(), null, 'a user message shows no button');
assert.equal(cell(20, OptionPicks).render(), null, 'an approval block gives no option buttons');
// Composer text: hidden. A running chat used to hide it too (2026-12-10: the button vanished while the chat
// worked again, so the owner had to copy-paste the sentence); approvals now stay clickable while running.
input = { ...input, draft: 'hm' }; assert.equal(newest.render(), null, 'a draft hides the button'); input = { ...input, draft: '' };
session = { ...session, running: true }; assert.equal(buttonsOf(newest.render()).length, 2, 'while the chat runs again: the buttons stay (2026-12-10)');
// 2026-12-15 (the Onay card was not there while the chat had the block): each event of the running turn is a new state
// of the chat; the button stays while the Host is asked again, also when the next event comes before its answer.
{ const before = view;
  for (const seq of [24, 26, 28]) {
    view = chat(...before.nodes.values(), { kind: 'context', anchorSeq: seq, data: { seq } });
    assert.equal(buttonsOf(newest.render()).length, 2, `a new event (${seq}) of the running turn: the buttons stay before the Host answers`);
  }
  await flush(); view = before; }
session = { ...session, running: false };
// createRollbackCheck: `stale` (approvals) is ready after any answer of the chat; without it, only the answer for that key.
{ const pending = []; const rc = createRollbackCheck(() => new Promise((resolve) => pending.push(resolve)));
  rc.ask('X', '1:1'); rc.ask('X', '2:2');
  assert.equal(rc.ready('X', '2:2', true), false, 'stale: nothing before the first answer');
  pending[0](true); await flush();
  assert.equal(rc.ready('X', '2:2', true), true, 'stale: an answer for an older key is enough (the key changed faster than the GET)');
  assert.equal(rc.ready('X', '2:2'), false, 'option picks: only the answer for this key');
  pending[1](true); await flush(); assert.equal(rc.ready('X', '2:2'), true, 'the answer for this key');
  rc.ask('Y', '1:1'); pending[2](false); await flush(); assert.equal(rc.ready('Y', '1:1', true), false, 'a failed read is no answer');
  // Review 2: after a good answer, a failed read of a newer state (for example after a rollback in another window) hides
  // the button until the Host answers again; the old spans can miss that rollback.
  let heard = 0; rc.subscribe(() => { heard += 1; });
  rc.ask('X', '3:3'); pending[3](false); await flush();
  assert.equal(rc.ready('X', '3:3', true), false, 'stale: a failed newest read hides the button'); assert.ok(heard > 0, 'the failed read notifies');
  rc.ask('X', '5:5'); pending[4](true); await flush(); assert.equal(rc.ready('X', '5:5', true), true, 'a good answer shows it again');
  rc.ask('X', '6:6'); rc.ask('X', '7:7'); pending[5](false); await flush();
  assert.equal(rc.ready('X', '7:7', true), true, 'a failed read of an older state changes nothing while a newer one waits'); pending[6](true); await flush();
  let n = 0; const rj = createRollbackCheck(() => (n++ === 0 ? Promise.resolve(true) : Promise.reject(new Error('GET failed'))));
  rj.ask('Z', '1:1'); await flush(); assert.equal(rj.ready('Z', '1:1', true), true);
  rj.ask('Z', '2:2'); await flush(); assert.equal(rj.ready('Z', '2:2', true), false, 'a rejected newest read hides it too'); }
// One click sends the exact sentence once; a second click sends nothing; the button is off meanwhile.
let release; gate = new Promise((r) => { release = r; });
buttons = buttonsOf(newest.render()); buttons[0].p.onClick(); buttons[0].p.onClick();
assert.ok(buttonsOf(newest.render()).every((b) => b.p.disabled === true), 'off while the sentence is sent');
assert.deepEqual(sent, [['A', PUSH]], 'one message: the exact sentence');
release(); await flush(); gate = undefined;
assert.deepEqual(buttonsOf(newest.render()).map((b) => b.p.title), [OLD_ASK], 'a sent approval shows no button, the other one stays');
assert.equal(await picks.pick('A', chatOffer(view, [], 0, parseApprovals), 1), false, 'a direct second send of the same answer: refused');
assert.equal(sent.length, 1, 'still one message');
// A new answer with a new block: the button comes back for it; a failed send shows the reason and keeps the button.
view = chat(...view.nodes.values(), user(22, PUSH), tail(3, 30, block('Onaylıyorum: feature/z dalını sil.')));
const third = cell(30); third.render(); await flush();
failNext = true; buttonsOf(third.render())[0].p.onClick(); await flush();
out = third.render(); assert.equal(buttonsOf(out).length, 2, 'the button stays after a failed send');
assert.equal(out.c.at(-1).p.role, 'alert'); assert.equal(texts(out.c.at(-1)).join(''), 'approve.failed:{"error":"conversation.send failed: busy"}');
buttonsOf(third.render())[0].p.onClick(); await flush();
assert.deepEqual(sent.at(-1), ['A', 'Onaylıyorum: feature/z dalını sil.'], 'the retry sends');
// A live sentence in the newest answer: its button shows too, and a click sends it.
const PUBLISH = 'Onaylıyorum: npm publish çalıştır.';
view = chat(...view.nodes.values(), user(32, 'x'), tail(4, 40, block(PUBLISH)));
const live = cell(40); live.render(); await flush();
buttons = buttonsOf(live.render()); assert.deepEqual(buttons.map((b) => b.p.title), [PUBLISH, OLD_ASK], 'a live sentence: its own button, beside the one that still waits');
assert.deepEqual(texts(buttons[0]), ['approve.button', PUBLISH]);
buttons[0].p.onClick(); await flush(); assert.deepEqual(sent.at(-1), ['A', PUBLISH], 'a click sends the live sentence');
newest.unmount(); older.unmount(); third.unmount(); live.unmount();

// --- An approval in the middle of a turn (the Assistant chat: a subagent's result continues the turn) ---
{
  const CAT = 'Onaylıyorum: Composer Plus kategori filtresi önerilen 8 kategoriyle yapılsın, sonraki sürüme girsin.';
  const step = (turn, stepNo, seq, text) => ({ kind: 'assistant-step', anchorSeq: seq, data: { status: 'settled', turn, step: stepNo, blocks: [{ kind: 'text', text }], finalNode: { seq } } });
  const ctx = (seq) => ({ kind: 'turn-trigger', anchorSeq: seq, data: { seq, source: { kind: 'subagent-settled' } } });
  const ASK = `The category filter is ready to plan. It needs your approval:\n\n${block(CAT)}`;
  const mid = chat(user(100, 'kategori filtresi yap'), step(9, 3, 110, ASK), ctx(112), step(9, 4, 115, 'Subagent done: the review passed.'), tail(9, 115, 'Subagent done: the review passed.'));
  const offer = chatOffer(mid, [], 0, parseApprovals);
  assert.deepEqual(offer?.options.map((o) => o.message), [CAT], 'a sentence in an earlier answer of the turn gets the button');
  assert.equal(offer.seq, 115, 'the button sits under the turn\'s end (its closing answer)');
  assert.deepEqual(chatOffer(mid, [], 0, parseOptions), undefined, 'Option buttons still read only the closing answer');
  const answered = chat(user(100, 'x'), step(9, 3, 110, ASK), user(113, CAT), step(9, 4, 115, 'Done.'), tail(9, 115, 'Done.'));
  assert.equal(chatOffer(answered, [], 0, parseApprovals), undefined, 'an answer before your newest message: you answered it');
  const later = chat(user(100, 'x'), step(9, 3, 110, ASK), ctx(112), step(9, 4, 115, 'Done.'), tail(9, 115, 'Done.'), user(116, 'y'), step(10, 1, 120, 'Ok.'), tail(10, 120, 'Ok.'));
  // Until 2026-12-29 your next message ended the approval.
  assert.deepEqual(chatOffer(later, [], 0, parseApprovals)?.options.map((o) => o.message), [CAT], 'another message of yours and a newer turn: the approval stays');
  assert.deepEqual(chatOffer(later, [[116, 130]], 0, parseApprovals)?.options.map((o) => o.message), [CAT], 'your later message withdrawn (rollback): the button stays');
  const twice = chat(user(100, 'x'), step(9, 3, 110, ASK), ctx(112), step(9, 4, 115, `Still waiting:\n\n${block(CAT)}`), tail(9, 115, `Still waiting:\n\n${block(CAT)}`));
  assert.deepEqual(chatOffer(twice, [], 0, parseApprovals)?.options.map((o) => [o.n, o.message]), [[1, CAT]], 'the same sentence twice: one button');
  assert.equal(chatOffer(mid, [[105, 111]], 0, parseApprovals), undefined, 'a withdrawn answer gives none');
  assert.equal(chatOffer(mid, [], 112, parseApprovals), undefined, 'a fork\'s inherited answer gives none');
  // An answer of an earlier turn, then a new turn that a subagent's result or Assistant news started (owner, 2026-11-11:
  // "onay butonu çıkmıyor"): you did not answer it yet, so the button shows under the newest turn's end.
  const older = chat(user(90, 'x'), step(8, 1, 95, ASK), tail(8, 95, ASK), ctx(99), step(9, 1, 115, 'Done.'), tail(9, 115, 'Done.'));
  const olderOffer = chatOffer(older, [], 0, parseApprovals);
  assert.deepEqual(olderOffer?.options.map((o) => o.message), [CAT], 'an answer of an earlier turn, then a subagent turn: the button shows');
  assert.equal(olderOffer.seq, 115, 'under the newest turn\'s end');
  // dsh draws a message whose source is not "user" (Assistant news, a subagent's result) as a context row, not as your message.
  const news = (seq) => ({ kind: 'context', anchorSeq: seq, data: { kind: 'context', seq, source: { kind: 'composer-plus-assistant-news', form: 'snapshot' } } });
  const newsTurn = chat(user(90, 'x'), step(8, 1, 95, ASK), tail(8, 95, ASK), news(99), step(9, 1, 115, 'X finished.'), tail(9, 115, 'X finished.'));
  assert.deepEqual(chatOffer(newsTurn, [], 0, parseApprovals)?.options.map((o) => o.message), [CAT], 'an Assistant news steer between them: the button still shows');
  // 2026-12-10: a newer turn that is still running must not take the button away (the owner had to copy-paste
  // the sentence); option picks still wait for idle.
  const runningTurn = chat(user(90, 'x'), step(8, 1, 95, ASK), tail(8, 95, ASK), ctx(99), step(9, 1, 115, 'Working.'), tail(9, 115, 'Working.', 'running'));
  const runningOffer = chatOffer(runningTurn, [], 0, parseApprovals);
  assert.deepEqual(runningOffer?.options.map((o) => o.message), [CAT], 'a running newer turn: the older approval still offers (2026-12-10)');
  assert.equal(runningOffer?.seq, 95, 'running turn offer: seq is the block answer');
  assert.equal(chatOffer(runningTurn, [], 0, parseOptions), undefined, 'running turn: option picks still wait for idle');
  const runningAnswered = chat(user(90, 'x'), step(8, 1, 95, ASK), tail(8, 95, ASK), user(97, 'Bekle.'), step(9, 1, 115, 'Ok.'), tail(9, 115, 'Ok.', 'running'));
  assert.equal(chatOffer(runningAnswered, [], 0, parseApprovals), undefined, 'running turn after your message: none');
  const humanAfter = chat(user(90, 'x'), step(8, 1, 95, ASK), tail(8, 95, ASK), user(97, 'Bekle.'), step(9, 1, 100, 'Ok.'), tail(9, 100, 'Ok.'),
    news(105), step(10, 1, 115, 'X finished.'), tail(10, 115, 'X finished.'));
  assert.equal(chatOffer(humanAfter, [], 0, parseApprovals), undefined, 'your message after the answer (you answered or skipped it): none');
  assert.equal(chatOffer(older, [], 96, parseApprovals), undefined, 'a fork\'s inherited earlier answer gives none');
  // The rendered button under the turn's end, and a click sends the sentence.
  view = mid; const cellMid = cell(115); cellMid.render(); await flush();
  const midButtons = buttonsOf(cellMid.render());
  assert.equal(midButtons.length, 1, 'one button under the turn end'); assert.deepEqual(texts(midButtons[0]), ['approve.button', CAT]);
  assert.equal(cell(110).render(), null, 'not twice: the earlier answer itself shows none');
  midButtons[0].p.onClick(); await flush(); assert.deepEqual(sent.at(-1), ['A', CAT], 'a click sends the sentence');
  cellMid.unmount();
  // The rule of 2026-11-12 ("tek seferde tek onay butonu gösterilsin ve hepsi tek butonda yer alsın") gave only the newest
  // block. Since 2026-12-29 each approval has its own state: two answers with blocks give both, the newest first.
  const X = 'Onaylıyorum: X dalını push et.'; const XY = 'Onaylıyorum: X dalını push et ve Y dalını main ile birleştir.';
  const both = chat(user(100, 'x'), step(9, 1, 105, block(X)), ctx(107), step(9, 2, 110, block(XY)), tail(9, 110, block(XY)));
  assert.deepEqual(chatOffer(both, [], 0, parseApprovals)?.options.map((o) => o.message), [XY, X], 'two answers with blocks: both, the newest first');
  const quiet = chat(...both.nodes.values(), ctx(112), step(10, 1, 120, 'Subagent done.'), tail(10, 120, 'Subagent done.'));
  const quietOffer = chatOffer(quiet, [], 0, parseApprovals);
  assert.deepEqual(quietOffer?.options.map((o) => o.message), [XY, X], 'a later answer without a block keeps the buttons');
  assert.equal(quietOffer.seq, 120, 'under the newest turn\'s end');
  assert.deepEqual(chatOffer(quiet, [[108, 111]], 0, parseApprovals)?.options.map((o) => o.message), [X], 'the newest block withdrawn (rollback): the older block stays');
  const tooLong = chat(user(100, 'x'), step(9, 1, 105, block(X)), ctx(107), step(9, 2, 110, block(`Onaylıyorum: ${'y '.repeat(250)}`)), tail(9, 110, block(`Onaylıyorum: ${'y '.repeat(250)}`)));
  assert.deepEqual(chatOffer(tooLong, [], 0, parseApprovals)?.options.map((o) => o.message), [X], 'the newest block gets no button (too long): the older one, another approval, stays');
  view = quiet; const cellQuiet = cell(120); cellQuiet.render(); await flush();
  assert.deepEqual(buttonsOf(cellQuiet.render()).map((b) => b.p.title), [XY, X], 'rendered: one button for each approval');
  cellQuiet.unmount();
}

// --- The sentence shows once (the owner, 2026-11-12: "kod bloğu içinde onay metni çıkıyor bir de onay butonu çıkıyor
// ikisinde de aynı metin yazıyor sadece onay butonunun çıkması yeterli") ---
{
  const A = 'Onaylıyorum: A dalını push et.'; const B = 'Onaylıyorum: B dalını push et.';
  const step = (key, seq, text, status = 'settled') => ({ key, kind: 'assistant-step', anchorSeq: seq, data: { status, turn: 1, step: 1, blocks: [{ kind: 'text', text }], finalNode: status === 'settled' ? { seq } : undefined } });
  const stepTail = (key, turn, seq, text) => ({ ...tail(turn, seq, text), key });
  const LONG_ONAY = `Onaylıyorum: ${'z '.repeat(260)}`;
  const two = { nodes: new Map([
    ['s1', step('s1', 50, `Old.\n\n${block(A)}`)], ['t1', stepTail('t1', 1, 50, `Old.\n\n${block(A)}`)], ['u1', { ...user(55, A), key: 'u1' }],
    ['s2', step('s2', 60, `New.\n\n${block(B)}\n${block(LONG_ONAY)}\n\`\`\`js\n${B}\n\`\`\``)], ['t2', stepTail('t2', 2, 60, `New.\n\n${block(B)}`)],
  ]) };
  const offer = chatOffer(two, [], 0, parseApprovals);
  assert.deepEqual(offer.options.map((o) => [o.text, o.from]), [[B, 60]], 'the offer names the answer that holds the block');
  assert.deepEqual(onayMarks(two, offer), [['s1', A, 'text'], ['s2', B, 'button']], 'the button sentence is hidden, an old one is plain text, a too long one stays code');
  assert.deepEqual(onayMarks(two, undefined), [['s1', A, 'text'], ['s2', B, 'text']], 'no button on screen (sent, chat runs, composer text): each sentence is plain text');
  const running = { nodes: new Map([['s3', step('s3', 70, block(B), 'running')]]) };
  assert.deepEqual(onayMarks(running, undefined), [], 'a streaming answer is not touched');
  // A turn that still runs wrote the block in a middle step (the one review of 2026-12-30, F6): the button shows above it,
  // under the finished turn, so the sentence stays as text in its own answer.
  const below = { nodes: new Map([['s1', step('s1', 50, 'Old.')], ['t1', stepTail('t1', 1, 50, 'Old.')], ['s2', step('s2', 60, block(B))], ['t2', { ...tail(2, 65, 'Working.', 'running'), key: 't2' }]]) };
  const belowOffer = chatOffer(below, [], 0, parseApprovals);
  assert.deepEqual([belowOffer.seq, belowOffer.options.map((o) => [o.text, o.from])], [50, [[B, 60]]], 'the button is under the finished turn');
  assert.deepEqual(onayMarks(below, belowOffer), [['s2', B, 'text']], 'an answer below the buttons keeps its sentence');
  assert.match(ONAY_CSS, /\.md-code-block\[data-composer-plus-onay="button"\]\{display:none\}/, 'the button sentence: dsh\'s code block is hidden');
  assert.match(ONAY_CSS, /\[data-composer-plus-onay="text"\]>:not\(\[data-code-block-content\]\)\{display:none\}/, 'plain text: no code header, no copy button');
  for (const rule of ONAY_CSS.split('}').map((r) => r.trim()).filter(Boolean)) assert.match(rule.split('{')[0], /data-composer-plus-onay/, `only marked blocks: ${rule}`);
  // markOnayBlocks on a fake DOM: a code block whose text is the sentence gets the mark; another one does not; the
  // disposer takes the marks off.
  const el = (attrs = {}, kids = [], text = '') => {
    const node = { attrs: { ...attrs }, kids, text, parent: null,
      getAttribute: (n) => node.attrs[n] ?? null, setAttribute: (n, v) => { node.attrs[n] = String(v); }, removeAttribute: (n) => { delete node.attrs[n]; },
      closest: (sel) => { const name = /^\[([a-z-]+)\]$/.exec(sel)[1]; for (let at = node; at; at = at.parent) if (name in at.attrs) return at; return null; },
      get textContent() { return node.text + node.kids.map((k) => k.textContent).join(''); },
      all: () => node.kids.flatMap((k) => [k, ...k.all()]),
      querySelector: (sel) => node.querySelectorAll(sel)[0] ?? null,
      querySelectorAll: (sel) => {
        if (sel === '[data-chat-node-key] .md-code-block') return node.all().filter((b) => b.attrs.class === 'md-code-block' && b.parent?.closest('[data-chat-node-key]'));
        if (sel === '[data-code-block-content]') return node.all().filter((k) => 'data-code-block-content' in k.attrs);
        throw new Error(`selector ${sel}`);
      } };
    for (const k of kids) k.parent = node;
    return node;
  };
  const code = (text) => el({ class: 'md-code-block' }, [el({ 'data-code-block-banner': '' }, [], 'onay Copy'), el({ 'data-code-block-content': '' }, [], `${text}\n`)]);
  const live = code(B); const old = code(A); const other = code('npm test'); const thinking = code(B); const elsewhere = code(B);
  const root = el({}, [el({ 'data-chat-node-key': 's1' }, [old]), el({ 'data-chat-node-key': 's2' }, [live, other, el({ 'data-markdown-variant': 'compact' }, [thinking])]),
    el({ 'data-chat-node-key': 's9' }, [elsewhere])]);
  const off = markOnayBlocks(root, onayMarks(two, offer));
  assert.equal(live.getAttribute('data-composer-plus-onay'), 'button', 'the code block of the button sentence: hidden');
  assert.equal(old.getAttribute('data-composer-plus-onay'), 'text', 'the old sentence: plain text');
  for (const [b, why] of [[other, 'another code block'], [thinking, 'the same text in thinking'], [elsewhere, 'the same text in another row (a tool result)']]) assert.equal(b.getAttribute('data-composer-plus-onay'), null, `${why} stays`);
  off();
  assert.deepEqual([live, old].map((b) => b.getAttribute('data-composer-plus-onay')), [null, null], 'off: dsh\'s blocks come back');
  // OnayCodeBlocks: one per chat; the newest offer decides; no hide before the Host answered (no button yet).
  view = two; input = { ...input, draft: '' };
  const layout = []; const keep = React.useLayoutEffect; React.useLayoutEffect = (f, deps) => { layout.push(JSON.parse(deps[0])); };
  try {
    const dock = mount(OnayCodeBlocks, { sessionId: 'A', ...hooks, picks: createOptionPicks(async () => {}), check: createRollbackCheck(async () => true), rollback, t });
    const first = dock.render();
    assert.equal(first.c[0].t, 'style'); assert.equal(first.c[0].c[0], ONAY_CSS);
    assert.deepEqual(layout.at(-1).map((m) => m[2]), ['text', 'text'], 'before the button shows: the sentences as plain text');
    await flush(); dock.render();
    assert.deepEqual(layout.at(-1), [['s1', A, 'text'], ['s2', B, 'button']], 'the button shows: its code block is hidden');
    input = { ...input, draft: 'x' }; dock.render();
    assert.deepEqual(layout.at(-1).map((m) => m[2]), ['text', 'text'], 'composer text hides the button: the sentence comes back as plain text');
    input = { ...input, draft: '' }; dock.unmount();
  } finally { React.useLayoutEffect = keep; }
}

// --- Damon card stack (2026-11-19): the Onayla button moves from the reply into the Onay card ---
// The card's Onayla calls the same store (Option picks: one send per chat at a time, never the same answer twice) with
// the same send function as the button under a reply: the exact sentence goes as your message once. While a card stack
// shows in the chat, no Approve button is under the reply and the sentence stays as gray text.
{
  const CARD = "Onaylıyorum (canlı değil): montaj testi dalı main'e alınsın.";
  const LIVE = 'Onaylıyorum: canlı sunucuya deploy et.';
  view = chat(user(200, 'x'), tail(20, 210, `Ready.\n\n${block(CARD)}`)); input = { phase: 'plain', draft: '', attachmentIds: [] }; session = { blank: false, running: false, subagent: null, removed: false };
  const cardSent = [];
  const cardPicks = createOptionPicks(async (id, text) => { cardSent.push([id, text]); }, 0); // no pause after a send, as above
  const offers = createCardOffers();
  const props = { sessionId: 'D', ...hooks, picks: cardPicks, check: createRollbackCheck(async () => true), rollback, t, offers };
  // OnayCodeBlocks publishes the chat's offer (also while the composer has text) for the Onay card.
  const dock = mount(OnayCodeBlocks, props); dock.render(); await flush(); dock.render();
  assert.deepEqual(offers.of('D').offer.options.map((o) => o.message), [CARD], 'the offer is published for the card');
  assert.equal(offers.of('D').empty, true);
  // Without a card stack (another chat): the button stays under the reply.
  const tailCell = mount(ApproveButtons, { ...props, turn: {}, seq: 210 });
  assert.equal(buttonsOf(tailCell.render()).length, 1, 'no stack: the button under the reply');
  // The stack in this chat: no button under the reply, the sentence is gray text (no 'button' mark).
  const unstack = offers.stack('D');
  assert.equal(tailCell.render(), null, 'a stack: no Approve button under the reply');
  const layout = []; const keep = React.useLayoutEffect; React.useLayoutEffect = (f, deps) => { if (deps?.length === 1 && typeof deps[0] === 'string' && deps[0].startsWith('[')) layout.push(JSON.parse(deps[0])); };
  try { dock.render(); } finally { React.useLayoutEffect = keep; }
  assert.ok(layout.at(-1).every((m) => m[2] === 'text'), 'a stack: the sentence stays in the reply as gray text');
  // The card: a fake store with one "Onay:" item; the card shows the sentence in full and one Onayla.
  const store = { of: () => Object.freeze({ items: [{ id: 'a1', text: 'Onay: montaj testi main', owner: 'user', created: Date.now() - 14 * 60000 }], tasks: [], projects: [], summary: null, outage: null, at: Date.now(), busy: false, error: null, errorKind: null, refreshing: false, ask: null, shown: false }),
    subscribe: () => () => {}, load() {}, schedule() {}, away() {} };
  const cardProps = { projectsNative: [], knownNative: new Set(), projectId: '', sessionId: 'D', host: {}, store, openSession: () => {}, locale: () => 'en', t, composer: () => true, notify: () => {}, offers, picks: cardPicks };
  const stack = mount(StatusPanel, cardProps);
  const onayCard = (tree) => { const all = []; const walk = (n) => { if (Array.isArray(n)) return n.forEach(walk); if (n === null || typeof n !== 'object') return; if (n.p?.['data-card'] === 'onay' && n.p.role === 'region') all.push(n); (n.c ?? []).forEach(walk); }; walk(tree); return all[0]; };
  const btns = (n) => { const out = []; const walk = (x) => { if (Array.isArray(x)) return x.forEach(walk); if (x === null || typeof x !== 'object') return; if (x.t === 'button') out.push(x); (x.c ?? []).forEach(walk); }; walk(n); return out; };
  let card = onayCard(stack.render());
  assert.ok(card, 'the Onay card shows');
  assert.ok(texts(card).includes(CARD), 'the whole sentence, not cut');
  assert.ok(texts(card).some((x) => /cards\.onay/.test(x)) && !texts(card).includes('cards.live'), 'Onay bekliyor, no CANLI label for a not-live sentence');
  const approve = btns(card).filter((b) => b.p['data-composer-plus-approve'] === 'card');
  assert.equal(approve.length, 1, 'one Onayla in the card'); assert.deepEqual(texts(approve[0]), ['approve.button']);
  approve[0].p.onClick(); approve[0].p.onClick(); await flush();
  assert.deepEqual(cardSent, [['D', CARD]], 'one click sends the exact sentence once, on the same path as the reply button');
  assert.equal(await cardPicks.pick('D', offers.of('D').offer, 1), false, 'the same answer again: refused');
  // Sent: the sentence has no Onayla now, so the card goes (Furkan, 2026-11-25); its "Onay:" item stays in the data.
  dock.render(); await flush(); dock.render(); await flush();
  assert.equal(onayCard(stack.render()), undefined, 'sent: no Onayla, no Onay card');
  // Typing hides the card's Onayla (today's rule); the card and the sentence stay while the block is active.
  view = chat(user(250, 'q'), tail(25, 260, `Ready.\n\n${block(CARD)}`)); dock.render(); await flush(); dock.render(); await flush();
  input = { ...input, draft: 'hm' }; dock.render(); await flush();
  card = onayCard(stack.render()); assert.ok(card, 'the card stays while you type');
  assert.ok(texts(card).includes(CARD), 'with its sentence');
  // While the chat runs again the card stays (2026-12-10: the button vanished while the chat worked, so the
  // owner had to copy-paste the sentence); a draft still hides the button itself.
  session = { ...session, running: true }; dock.render(); await flush(); dock.render(); await flush();
  const runningCard = onayCard(stack.render());
  assert.ok(runningCard, 'the chat runs again: the Onay card stays (2026-12-10)');
  assert.equal(btns(runningCard).filter((b) => b.p['data-composer-plus-approve'] === 'card').length, 0, 'no Onayla while the composer has text');
  session = { ...session, running: false }; dock.render(); await flush(); dock.render(); await flush();
  assert.ok(onayCard(stack.render()), 'idle again: the card comes back');
  assert.equal(btns(card).filter((b) => b.p['data-composer-plus-approve'] === 'card').length, 0, 'no Onayla while the composer has text');
  input = { ...input, draft: '' };
  // A live sentence gets the CANLI label.
  view = chat(user(300, 'y'), tail(30, 310, block(LIVE))); dock.render(); await flush(); dock.render(); await flush();
  assert.ok(texts(onayCard(stack.render())).includes('cards.live'), 'a live sentence: CANLI');
  // Every waiting approval shows its whole text (Furkan, 2026-12-23): the longest sentence with a button (APPROVAL_MAX)
  // is one plain text, without a Full text link, and the "Onay:" items are in an open list.
  {
    const LONG = `Onaylıyorum (canlı değil): ${'uzun iş kalemi, '.repeat(29)}montaj`;
    assert.ok(LONG.length > 480 && LONG.length <= 500, `a long sentence with a button: ${LONG.length}`);
    view = chat(user(320, 'u'), tail(32, 330, block(LONG))); dock.render(); await flush(); dock.render(); await flush();
    const longCard = onayCard(stack.render()); const nodes = [];
    const walk = (n) => { if (Array.isArray(n)) return n.forEach(walk); if (n === null || typeof n !== 'object') return; nodes.push(n); (n.c ?? []).forEach(walk); }; walk(longCard);
    const sentence = nodes.filter((n) => /\bcp-cs-sentence\b/.test(n.p?.className ?? ''));
    assert.deepEqual(sentence.map((n) => [n.t, texts(n)]), [['p', [LONG]]], 'the whole sentence in one paragraph');
    assert.equal(btns(longCard).filter((b) => /cp-cs-fold/.test(b.p.className ?? '')).length, 0, 'no Full text / Show less link');
    assert.equal(btns(longCard).filter((b) => b.p['data-composer-plus-approve'] === 'card').length, 1, 'with its Onayla');
    assert.deepEqual(nodes.filter((n) => n.t === 'details').map((n) => n.p?.open), [true], 'the list of "Onay:" items is open');
    const rules = src.match(/\.cp-cs-sentence[^{}]*\{[^}]*\}/g);
    assert.ok(rules?.length > 0 && rules.every((r) => !/line-clamp|overflow:hidden|text-overflow/.test(r)), 'the CSS does not cut the sentence');
  }
  // Without a block there is no Onayla (Furkan, 2026-11-25: "onay butonu gelince görüyorum zaten"): no Onay card, no
  // note, no count and no queue entry. The "Onay:" item stays in the data (Damon reads it).
  view = chat(user(400, 'z'), tail(40, 410, 'Ok.')); dock.render(); await flush(); dock.render(); await flush();
  {
    const tree0 = stack.render();
    assert.equal(onayCard(tree0), undefined, 'no block: no Onay card');
    assert.ok(!texts(tree0).some((x) => /cards\.approveAgain|cards\.count\.onay/.test(x)), 'no block: no note, no "1 onay" in the count bar');
    const said0 = []; const walk0 = (n) => { if (Array.isArray(n)) return n.forEach(walk0); if (n === null || typeof n !== 'object') return; if (n.p?.['data-composer-plus-active'] === '') said0.push(...texts(n)); (n.c ?? []).forEach(walk0); }; walk0(tree0);
    assert.ok(!said0.some((x) => /cards\.onay/.test(x)), 'no block: the Onay item is not in the queue');
    assert.deepEqual(store.of().items.map((i) => i.text), ['Onay: montaj testi main'], 'the "Onay:" item stays in the data');
  }
  // The block again: the card with its Onayla comes back.
  view = chat(user(420, 'z2'), tail(42, 430, `Ready.\n\n${block(CARD)}`)); dock.render(); await flush(); dock.render(); await flush();
  card = onayCard(stack.render()); assert.ok(card, 'a block: the Onay card');
  assert.equal(btns(card).filter((b) => b.p['data-composer-plus-approve'] === 'card').length, 1, 'a block: one Onayla');
  // --- One list (Furkan, 2026-11-23): no Kartlar/Kuyruk/Brifing switch; the first item that waits for you is active ---
  // The Onay card is the active item (a thin line at its left): one Onayla on screen; the keys act on the active item in
  // the panel; A sends the exact sentence once through the same store, only after the item was active for 800 ms.
  view = chat(user(500, 'w'), tail(50, 510, `Ready.\n\n${block(CARD)}`)); dock.render(); await flush(); dock.render(); await flush();
  const qPicks = cardPicks; const before = cardSent.length;
  const find = (tree, pred) => { const all = []; const walk = (n) => { if (Array.isArray(n)) return n.forEach(walk); if (n === null || typeof n !== 'object') return; if (pred(n)) all.push(n); (n.c ?? []).forEach(walk); }; walk(tree); return all; };
  const panelOf = (tree) => find(tree, (n) => n.t === 'section' && n.p['data-composer-plus-todos'] === '')[0];
  const active = (tree) => find(tree, (n) => n.p?.['data-active'] === '').map((n) => n.p['data-card'] + (n.p['data-key'] ? `|${n.p['data-key']}` : ''));
  let tree = stack.render();
  assert.equal(find(tree, (n) => n.p?.['data-view-button'] !== undefined || n.p?.['data-view'] !== undefined).length, 0, 'one list: no view buttons, no view sections');
  assert.equal(mem.get('dsh-composer-plus.status-view'), undefined, 'no view is kept');
  assert.equal(find(tree, (n) => n.p?.['data-composer-plus-approve'] === 'card').length, 1, 'one Onayla on screen');
  assert.deepEqual(active(tree), ['onay'], 'the Onay card is the active item');
  assert.equal(typeof panelOf(tree).p.onKeyDown, 'function', 'the keys are on the panel');
  // A key at once does nothing (the 800 ms guard); later it sends the sentence once.
  panelOf(tree).p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } }); await flush();
  assert.equal(cardSent.length, before, 'A right after the item is active: nothing');
  const realNow = Date.now; Date.now = () => realNow() + 1000;
  try {
    tree = stack.render(); const sec2 = panelOf(tree);
    sec2.p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } }); sec2.p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } }); await flush();
    assert.deepEqual(cardSent.slice(before), [['D', CARD]], 'A sends the exact sentence once (the same store as the button)');
    // Each key guard on its own (after the 800 ms): S (Sonra) is not taken, so no preventDefault.
    const sent2 = cardSent.length;
    const guarded = (why, extra) => {
      let prevented = false;
      panelOf(stack.render()).p.onKeyDown({ key: 's', preventDefault: () => { prevented = true; }, target: { closest: () => null }, ...extra });
      assert.equal(prevented, false, `${why}: not taken`);
    };
    guarded('a text field', { target: { closest: (sel) => (/input/.test(sel) ? {} : null) } });
    guarded('a select', { target: { closest: (sel) => (/\bselect\b/.test(sel) ? {} : null) } });
    guarded('IME (keyCode 229)', { keyCode: 229 });
    guarded('IME (isComposing)', { isComposing: true });
    guarded('a handled key (defaultPrevented)', { defaultPrevented: true });
    guarded('a repeated key', { repeat: true });
    guarded('Ctrl', { ctrlKey: true });
    assert.equal(cardSent.length, sent2, 'no guarded key sends');
  } finally { Date.now = realNow; }
  assert.equal(await qPicks.pick('D', offers.of('D').offer, 1), false, 'the same answer again: refused');
  // Review 1 (P2): a sentence with a live word outside its "canlı değil" phrase gets no CANLI label (the owner's rule), but
  // A does not approve it: a click does.
  {
    const MIXED = 'Onaylıyorum: canlı sunucuda servis yeniden başlatılsın (test sunucusu canlı değil).';
    const realNow5 = Date.now; let clock = realNow5() + 20000; Date.now = () => clock;
    try {
      view = chat(user(512, 'm'), tail(51, 514, `Ready.\n\n${block(MIXED)}`)); dock.render(); await flush(); dock.render(); await flush();
      const mixedFrom = cardSent.length;
      assert.ok(!texts(onayCard(stack.render())).includes('cards.live'), 'no CANLI label ("canlı değil")');
      stack.render(); clock += 1000;
      panelOf(stack.render()).p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } }); await flush();
      assert.equal(cardSent.length, mixedFrom, 'A does not approve a sentence that names a live target');
    } finally { Date.now = realNow5; }
  }
  // Review 2 (P2): the same for an Onay item of the card: a plain sentence, but the item names a live target outside its
  // "canlı değil" phrase. On main the entry was live; A does not approve it.
  {
    const ITEM = 'Onay: canlı sunucuda servis yeniden başlatılsın (test sunucusu canlı değil)';
    const PLAIN = 'Onaylıyorum: servis yeniden başlatılsın.';
    const storeLive = { ...store, of: () => Object.freeze({ ...store.of(), items: [{ id: 'a9', text: ITEM, owner: 'user', created: Date.now() - 60000 }] }) };
    const stack9 = mount(StatusPanel, { ...cardProps, store: storeLive });
    const realNow9 = Date.now; let clock = realNow9() + 40000; Date.now = () => clock;
    try {
      view = chat(user(516, 'n'), tail(51, 518, `Ready.\n\n${block(PLAIN)}`)); dock.render(); await flush(); dock.render(); await flush();
      const from9 = cardSent.length;
      assert.deepEqual(active(stack9.render()), ['onay'], 'the Onay card is active');
      clock += 1000; panelOf(stack9.render()).p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } }); await flush();
      assert.equal(cardSent.length, from9, 'A does not approve when an Onay item names a live target');
    } finally { Date.now = realNow9; stack9.unmount(); }
  }
  // The screen reader hears only the active item ("1 / 1: <item>"), in one polite status region.
  {
    const said = find(stack.render(), (n) => n.p?.['data-composer-plus-active'] === '');
    assert.equal(said.length, 1, 'one region for the active item'); assert.equal(said[0].p.role, 'status'); assert.equal(said[0].p['aria-live'], 'polite');
    assert.deepEqual(texts(said[0]), ['1 / 1: cards.onay'], 'it says the position and the item, no age text');
  }
  // A new sentence starts the 800 ms clock again; Shift+A does nothing; the clock starts only in the open panel.
  {
    const NEW = "Onaylıyorum (canlı değil): rapor dalı main'e alınsın.";
    const realNow2 = Date.now; let clock = realNow2() + 5000; Date.now = () => clock;
    try {
      view = chat(user(520, 'w2'), tail(52, 530, `Ready.\n\n${block(NEW)}`)); dock.render(); await flush(); dock.render(); await flush();
      const fresh = cardSent.length;
      const press = (k, extra = {}) => panelOf(stack.render()).p.onKeyDown({ key: k, preventDefault() {}, target: { closest: () => null }, ...extra });
      stack.render(); clock += 10; press('a'); await flush();
      assert.equal(cardSent.length, fresh, 'A 10 ms after a new sentence: nothing (the clock starts again)');
      clock += 1000; press('a', { shiftKey: true }); await flush();
      assert.equal(cardSent.length, fresh, 'Shift+A: nothing');
      // Folded, then open again: the clock starts when the panel opens.
      const head = () => find(stack.render(), (n) => n.t === 'button' && n.p.className === 'cp-td-head')[0];
      head().p.onClick(); stack.render(); clock += 5000;
      head().p.onClick(); clock += 10; press('a'); await flush();
      assert.equal(cardSent.length, fresh, 'A at once after the panel opens: nothing');
      clock += 1000; press('a'); await flush();
      assert.deepEqual(cardSent.slice(fresh), [['D', NEW]], 'A after 800 ms in the open panel: the new sentence once');
    } finally { Date.now = realNow2; }
  }
  // Sonra (S, or "…" → Sonra) moves the active item to the end; J/K move the active item; a key acts only on the active
  // item (A on a For you card writes "Done: …" into the composer, never the approval); a new sentence is a new item and
  // goes back to its rank.
  {
    const store2 = { ...store, of: () => Object.freeze({ ...store.of(), items: [...store.of().items, { id: 's1', critical: true, text: 'Senden: test sunucusunu aç', owner: 'user', created: Date.now() - 60000 }] }) };
    const written = [];
    const stack2 = mount(StatusPanel, { ...cardProps, store: store2, composer: (id, text) => { written.push(text); return true; } });
    view = chat(user(540, 'w3'), tail(54, 550, `Ready.\n\n${block(CARD)}`)); dock.render(); await flush(); dock.render(); await flush();
    let tree2 = stack2.render();
    assert.deepEqual(active(tree2), ['onay'], 'the approval first');
    assert.equal(find(tree2, (n) => n.p?.['data-active'] === '')[0].p['aria-current'], 'true', 'the active item has aria-current');
    assert.equal(find(tree2, (n) => n.p?.['aria-current'] !== undefined).length, 1, 'only the active item');
    assert.equal(panelOf(tree2).p['aria-description'], 'queue.keys', 'the keys are named for a screen reader');
    // This test has no dsh Menu (an older dsh): "…" is a disclosure with text buttons.
    const more = find(onayCard(tree2), (n) => n.p?.className === 'cp-cs-more')[0];
    const later = { p: { onSelect: () => find(more, (n) => n.t === 'button')[0].p.onClick() } };
    assert.deepEqual(find(more, (n) => n.t === 'button').map((n) => texts(n).join('')), ['queue.later'], 'the Onay card has Sonra in its "…"');
    // A key from the open "…" menu (a portal, still a React child of the panel) is not a panel key.
    let fromMenu = false;
    panelOf(tree2).p.onKeyDown({ key: 's', preventDefault: () => { fromMenu = true; }, target: { closest: (sel) => (/role="menu"/.test(sel) ? {} : null) } });
    assert.equal(fromMenu, false, 'a key in the menu: not taken'); assert.deepEqual(active(stack2.render()), ['onay']);
    later.p.onSelect('later');
    tree2 = stack2.render();
    assert.deepEqual(active(tree2), ['senden|s1'], '"…" → Sonra: the For you card is active');
    const sentNow = cardSent.length; const realNow3 = Date.now; Date.now = () => realNow3() + 2000;
    try {
      stack2.render(); Date.now = () => realNow3() + 4000;
      panelOf(stack2.render()).p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } }); await flush();
      assert.equal(cardSent.length, sentNow, 'A on the active For you card does not approve');
      assert.deepEqual(written, ['cards.doneMessage:{"item":"test sunucusunu aç"}'], 'A acts on the active item: "Done: <step>" into the composer, nothing sent');
    } finally { Date.now = realNow3; }
    panelOf(stack2.render()).p.onKeyDown({ key: 'k', preventDefault() {}, target: { closest: () => null } });
    assert.deepEqual(active(stack2.render()), ['senden|s1'], 'K at the first item stays');
    panelOf(stack2.render()).p.onKeyDown({ key: 'j', preventDefault() {}, target: { closest: () => null } });
    assert.deepEqual(active(stack2.render()), ['onay'], 'J: the next item (the approval, moved to the end)');
    panelOf(stack2.render()).p.onKeyDown({ key: 'k', preventDefault() {}, target: { closest: () => null } });
    // A [quiet] news turn moves the offer's seq, not its sentence: Sonra holds.
    const seqBefore = offers.of('D').offer.seq;
    const aStep = (turn, seq, text) => ({ kind: 'assistant-step', anchorSeq: seq, data: { status: 'settled', turn, step: 1, blocks: [{ kind: 'text', text }], finalNode: { seq } } });
    view = chat(user(540, 'w3'), aStep(54, 550, `Ready.\n\n${block(CARD)}`), tail(54, 550, `Ready.\n\n${block(CARD)}`), aStep(55, 558, '[quiet]'), tail(55, 558, '[quiet]'));
    dock.render(); await flush(); dock.render(); await flush();
    assert.notEqual(offers.of('D').offer.seq, seqBefore, 'the news turn moved the offer');
    assert.deepEqual(active(stack2.render()), ['senden|s1'], 'a [quiet] turn: Sonra holds');
    view = chat(user(560, 'w4'), tail(56, 570, `Ready.\n\n${block("Onaylıyorum (canlı değil): yeni dal main'e alınsın.")}`)); dock.render(); await flush(); dock.render(); await flush();
    assert.deepEqual(active(stack2.render()), ['onay'], 'a new sentence: the approval goes back first');
    panelOf(stack2.render()).p.onKeyDown({ key: 's', preventDefault() {}, target: { closest: () => null } });
    assert.deepEqual(active(stack2.render()), ['senden|s1'], 'S (Sonra): the For you card is active');
    // Review 2 (P3): you open another tab: the active For you card is out of view, so A does nothing; back on the For you
    // tab, the clock starts again.
    {
      const realNow6 = Date.now; let clock = realNow6() + 60000; Date.now = () => clock;
      try {
        const tabBtn = (g) => find(stack2.render(), (n) => n.t === 'button' && n.p.role === 'tab' && n.p['data-tab'] === g)[0];
        const pressA = () => panelOf(stack2.render()).p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } });
        const wrote = written.length;
        tabBtn('notes').p.onClick(); stack2.render(); clock += 1000; pressA(); await flush();
        assert.equal(tabBtn('notes').p['aria-selected'], true, 'the Notes tab shows');
        assert.equal(written.length, wrote, 'another tab: A does nothing on the hidden For you card');
        panelOf(stack2.render()).p.onKeyDown({ key: 'r', preventDefault() {}, target: { closest: () => null } }); await flush();
        assert.equal(written.length, wrote, 'another tab: R does nothing on the hidden card (review 3, P4)');
        tabBtn('senden').p.onClick(); stack2.render(); clock += 10; pressA(); await flush();
        assert.equal(tabBtn('senden').p['aria-selected'], true, 'the For you tab shows again');
        assert.equal(written.length, wrote, 'back on For you: A at once does nothing');
        clock += 1000; pressA(); await flush();
        assert.equal(written.length, wrote + 1, 'back on For you, after 800 ms: A acts');
      } finally { Date.now = realNow6; }
    }
    stack2.unmount();
  }
  // Live options belong to Decisions. The panel keys cannot send an unseen choice.
  const choiceFrom = cardSent.length; // one store for the buttons, the card and the keys (as in the app)
  // The answer has a block too: the approval (with its Onayla) is the active item first.
  view = chat(user(600, 'v'), tail(60, 610, `${block(CARD)}\n\nWhich one?\n\n**Seçenekler:**\n1. Kendisi alsın\n2. Bana sorsun`));
  const choices = mount(globalThis.__ap.CardChoices, props); choices.render(); await flush(); choices.render();
  assert.deepEqual(offers.choiceOf('D').offer.options.map((o) => o.label), ['Kendisi alsın', 'Bana sorsun'], 'the choice is published');
  dock.render(); await flush(); dock.render(); await flush();
  tree = stack.render();
  assert.deepEqual(active(tree), ['onay'], 'the approval waits: it stays active');
  assert.equal(find(tree, (n) => n.p?.['data-card'] === 'karar').length, 0);
  const sendenTab = find(tree, (n) => n.t === 'button' && n.p.role === 'tab' && n.p['data-tab'] === 'senden')[0];
  assert.equal(texts(find(sendenTab, (n) => n.p?.className === 'cp-td-count')[0]).join(''), '0');
  assert.equal(texts(find(tree, (n) => n.p?.['data-decide-count'] !== undefined)[0]).join(''), '1');
  panelOf(tree).p.onKeyDown({ key: '2', preventDefault() {}, target: { closest: () => null } });
  await flush(); assert.equal(cardSent.length, choiceFrom);
  let projectId = '';
  const scoped = mount(StatusPanel, { ...cardProps, get projectId() { return projectId; }, setProjectId: (id) => { projectId = id; }, store: { ...store, of: () => ({ ...store.of(), projects: [{ id: 'web', title: 'Web', chats: [] }] }) } });
  find(scoped.render(), (n) => n.t === 'button' && n.p['data-cp-status-project-filter'] !== undefined)[0].p.onClick();
  find(scoped.render(), (n) => n.t === 'button' && n.p['data-cp-status-project'] === 'web')[0].p.onClick();
  assert.equal(projectId, 'web', 'the project dropdown filters the panel');
  assert.equal(onayCard(scoped.render()), undefined, 'a filter cannot authorize chat-wide work');
  find(scoped.render(), (n) => n.p?.['data-global-approval'] !== undefined)[0].p.onClick();
  assert.ok(texts(onayCard(scoped.render())).includes(CARD), 'All restores the original offer');
  assert.equal(cardSent.length, choiceFrom, 'switching projects never approves');
  scoped.unmount();
  choices.unmount(); assert.equal(offers.choiceOf('D'), undefined, 'unmount: the choice goes');
  view = chat(user(700, 'u'), tail(70, 710, `Ready.\n\n${block(CARD)}`)); dock.render(); await flush(); dock.render(); await flush();
  tree = stack.render();
  // Today's date is the tooltip of the panel's head button (there is no count bar).
  assert.equal(find(tree, (n) => n.t === 'button' && n.p?.className === 'cp-td-head' && typeof n.p.title === 'string' && n.p.title !== '').length, 1, 'the head button has the date as its tooltip');
  assert.equal(find(tree, (n) => n.p?.['data-composer-plus-counts'] !== undefined).length, 0, 'no count bar');
  unstack(); assert.equal(offers.hasStack('D'), false);
  dock.unmount(); tailCell.unmount(); stack.unmount();
}

// --- Excluded projects ("does not report to Damon"): the panel shows no approval, option list or project of them. Their
// buttons stay under the reply, so an approval that you asked for always has one button on screen. ---
{
  const names = [['garden ios', true], ['garden', false]]; // the Host's list: garden-ios is excluded, garden is not
  const OUT = "Onaylıyorum (canlı değil): garden-ios dalı main'e alınsın."; const IN = "Onaylıyorum (canlı değil): garden dalı main'e alınsın.";
  input = { phase: 'plain', draft: '', attachmentIds: [] }; session = { blank: false, running: false, subagent: null, removed: false };
  const sent = []; const picks = createOptionPicks(async (id, text) => { sent.push(text); }, 0); const offers = createCardOffers(); // no pause, as above
  const props = { sessionId: 'E', ...hooks, picks, check: createRollbackCheck(async () => true), rollback, t, offers }; // its own chat: no tab of 'D' is chosen
  let excluded = { names, projects: ['a'] }; const at = Date.now();
  const store = { of: () => Object.freeze({ items: [], tasks: [], projects: [{ id: 'a', title: 'garden-ios', chats: [] }, { id: 'b', title: 'garden', chats: [] }], excluded, summary: null, outage: null, at, busy: false, error: null, errorKind: null, refreshing: false, ask: null, shown: false }),
    subscribe: () => () => {}, load() {}, schedule() {}, away() {} };
  const dock = mount(OnayCodeBlocks, props); const choices = mount(globalThis.__ap.CardChoices, props);
  const panel = mount(StatusPanel, { projectsNative: [], knownNative: new Set(), projectId: '', sessionId: 'E', host: {}, store, openSession: () => {}, locale: () => 'en', t, composer: () => true, notify: () => {}, offers, picks });
  const find = (tree, pred) => { const all = []; const walk = (n) => { if (Array.isArray(n)) return n.forEach(walk); if (n === null || typeof n !== 'object') return; if (pred(n)) all.push(n); (n.c ?? []).forEach(walk); }; walk(tree); return all; };
  // The panel tells the card stack which projects it leaves out (its layout effect, which this fake React does not run).
  let unstack; const keep = React.useLayoutEffect;
  const drawPanel = () => { let fx; React.useLayoutEffect = (f, deps) => { if (deps?.length === 3 && deps[0] === 'E' && deps[1] === true) fx = f; }; let tree; try { tree = panel.render(); } finally { React.useLayoutEffect = keep; } assert.ok(fx, 'the stack effect'); unstack?.(); unstack = fx(); return tree; };
  const show = async (seq, text) => { view = chat(user(seq, 'q'), tail(seq, seq + 1, text)); for (let i = 0; i < 2; i++) { dock.render(); choices.render(); await flush(); } return drawPanel(); };
  const inPanel = (tree) => [OUT, IN].filter((s) => texts(find(tree, (n) => n.p?.['data-card'] === 'onay' && n.p.role === 'region')).includes(s));
  const cell = (C, seq) => mount(C, { ...props, turn: {}, seq: seq + 1 }).render();
  const under = (seq) => buttonsOf(cell(ApproveButtons, seq)).map((b) => b.p.title);

  let tree = await show(800, block(OUT));
  assert.deepEqual([inPanel(tree), under(800)], [[], [OUT]], 'an excluded project: not in the panel, its button is under the reply');
  buttonsOf(cell(ApproveButtons, 800))[0].p.onClick(); await flush(); assert.deepEqual(sent, [OUT], 'the button sends the exact sentence');
  tree = await show(810, block(IN));
  assert.deepEqual([inPanel(tree), under(810)], [[IN], []], 'an included project: as before, only in the panel');
  // Two sentences of one answer that go in one message (the tick boxes): a send ends the whole offer, so they stay together
  // under the reply when one of them is about an excluded project, and one click sends both.
  tree = await show(820, `${block(OUT)}\n${block(IN)}`);
  assert.deepEqual([inPanel(tree), find(tree, (n) => n.t?.name === 'ApprovalGroup').length], [[], 0], 'a mixed tick-box answer: nothing in the panel');
  const boxes = find(cell(ApproveButtons, 820), (n) => n.t?.name === 'ApprovalGroup')[0];
  assert.deepEqual(boxes.p.offer.options.map((o) => o.text), [OUT, IN], 'both are tick boxes under the reply');
  assert.equal(await picks.approve('E', boxes.p.offer, [1, 2]), true);
  assert.ok(sent.length === 2 && sent[1].includes(OUT) && sent[1].includes(IN), 'one message with both sentences'); sent.length = 1;
  // A sentence that is never joined (a release) keeps its own button: each sentence has its button at one place, and the A
  // key sends the sentence that the panel shows.
  const REL = 'Onaylıyorum (canlı değil): garden-ios sürümü hazırlansın.';
  tree = await show(825, `${block(REL)}\n${block(IN)}`);
  assert.deepEqual([inPanel(tree), under(825)], [[IN], [REL]], 'a mixed answer of single sentences: each sentence at one place');
  const realNow = Date.now; let clock = realNow() + 20000; Date.now = () => clock;
  try {
    const key = () => find(panel.render(), (n) => n.t === 'section' && n.p['data-composer-plus-todos'] === '')[0].p.onKeyDown({ key: 'a', preventDefault() {}, target: { closest: () => null } });
    panel.render(); clock += 1000; key(); await flush();
  } finally { Date.now = realNow; }
  assert.deepEqual(sent, [OUT, IN], 'A sends the sentence of the panel, not the first one of the answer');
  // An option list is one question: about an excluded project it is under the reply and not in the panel.
  const count = (t0) => texts(find(t0, (n) => n.p?.['data-decide-count'] !== undefined)).join('');
  tree = await show(830, 'garden-ios: which one?\n\n**Seçenekler:**\n1. garden-ios first\n2. Later');
  assert.equal(offers.choiceOf('E').offer.options.length, 2, 'the choice is published');
  assert.deepEqual([count(tree), buttonsOf(cell(OptionPicks, 830)).length], ['', 2], 'an excluded project: the option buttons are under the reply');
  tree = await show(840, 'garden: which one?\n\n**Seçenekler:**\n1. garden first\n2. Later');
  assert.deepEqual([count(tree), cell(OptionPicks, 840)], ['1', null], 'an included project: the panel has the choice');
  // Get suggestions: an excluded project cannot be chosen.
  const suggestIds = (t0) => find(t0, (n) => Array.isArray(n.p?.projects) && Array.isArray(n.p.picked) && /-suggest-projects$/.test(n.p.id ?? ''))[0].p.projects.map((p) => p.id);
  assert.deepEqual(suggestIds(tree), ['b'], 'Get suggestions: only the included project');
  // Included again: the panel has everything as before.
  excluded = null; tree = await show(850, `${block(OUT)}\n${block(IN)}`);
  assert.deepEqual([cell(ApproveButtons, 850), suggestIds(tree)], [null, ['a', 'b']], 'no exclusion: nothing under the reply');
  // The first read of the panel failed: it does not know the excluded projects, so it takes no approval and no option list.
  excluded = { names, projects: ['a'] }; const good = store.of; const readable = await show(860, block(OUT));
  assert.deepEqual(inPanel(readable), []); unstack();
  store.of = () => ({ ...good(), items: null, projects: [], excluded: null, error: 'HTTP 500', errorKind: 'read' });
  { const fx = []; React.useLayoutEffect = (f, deps) => { if (deps?.length === 3 && deps[0] === 'E') fx.push([f, deps]); };
    let failed; try { failed = panel.render(); } finally { React.useLayoutEffect = keep; }
    const stack = fx.find(([, deps]) => typeof deps[1] === 'boolean'); const off = stack[0]();
    assert.ok(find(failed, (n) => n.p?.role === 'alert').length > 0, 'the panel shows the reason');
    assert.deepEqual([inPanel(failed), under(860), offers.hasStack('E')], [[], [OUT], false], 'the approval is under the reply, not in the panel');
    view = chat(user(870, 'q'), tail(870, 871, 'garden-ios: which one?\n\n**Seçenekler:**\n1. garden-ios first\n2. Later')); for (let i = 0; i < 2; i++) { dock.render(); choices.render(); await flush(); }
    assert.deepEqual([count(panel.render()), buttonsOf(cell(OptionPicks, 870)).length], ['', 2], 'the option list too'); off?.(); }
  store.of = good; tree = await show(880, block(IN)); assert.deepEqual([inPanel(tree), under(880)], [[IN], []], 'after a good read: as before');
  unstack(); dock.unmount(); choices.unmount(); panel.unmount();
}

// --- The feature through plugin.apply ---
{
  const slots = new Map(); let setFeature;
  // The Approve button route gives the `deployProducts` list: the client's strict deploy line takes it.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => (String(url) === APPROVE_PATH ? Response.json({ on: true, products: ['shop'] }) : new Response('', { status: 404 }));
  try {
    plugin.apply({
      slots: { inject: (n, f) => f(), register: (o, C) => { if (o.id === 'composer-plus') setFeature = o.inject().setFeature; const key = Symbol(o.id); slots.set(key, [o, C]); return () => slots.delete(key); } },
      configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k }, effect: (f) => f(),
    });
    for (let i = 0; i < 5; i++) await flush();
  } finally { globalThis.fetch = realFetch; }
  assert.deepEqual(sentences(block(other)), [], 'the route\'s products: a product that the gate does not know gets no button');
  assert.deepEqual(sentences(block('CANLI DEPLOY SHOP 15c101d7 ŞİMDİ')), ['CANLI DEPLOY SHOP 15c101d7 ŞİMDİ'], 'the route\'s products: a known product');
  globalThis.__ap.setDeployProducts([]);
  const slot = () => [...slots.values()].find(([o]) => o.id === 'approve-button');
  const found = slot(); assert.ok(found, 'on by default: the turn-tail slot');
  assert.equal(found[0].name, 'conversation.chat.turnTail'); assert.equal(found[0].locale, 'dsh-composer-plus'); assert.equal(found[1], ApproveButtons);
  const face = found[0].inject('A'); assert.equal(typeof face.picks.pick, 'function'); assert.equal(typeof face.check.ask, 'function');
  const options = [...slots.values()].find(([o]) => o.id === 'option-picks');
  assert.equal(options[0].inject('A').picks, face.picks, 'one store with Option picks: one send per answer');
  const dockSlot = () => [...slots.values()].find(([o]) => o.id === 'onay-code-blocks');
  assert.equal(dockSlot()?.[0].name, 'conversation.composer.dock', 'one entry per open chat for the code blocks');
  assert.equal(dockSlot()[1], OnayCodeBlocks); assert.equal(dockSlot()[0].inject('A').picks, face.picks, 'the same store as the buttons');
  setFeature('approveButton', false); assert.equal(slot(), undefined, 'off: no slot'); assert.equal(dockSlot(), undefined, 'off: dsh\'s code blocks as they are');
  setFeature('approveButton', true); assert.ok(slot(), 'on again'); assert.ok(dockSlot());
}
// The removal guard's state through plugin.apply: the assistant-status route gives no chat while the guard is off. The
// client follows it when Settings switches Assistant and when the first Damon chat starts, also for a drawn answer.
{
  let setFeature; let on = true; let chat; let broken = false; const gap = REFUSED[0][0]; const shown = () => sentences(block(gap)).length > 0;
  const realFetch = globalThis.fetch; let openAssistant;
  globalThis.fetch = async (url, init) => {
    const path = String(url);
    if (path === '/api/composer-plus.assistant-switch') { if (init?.method === 'POST') { await flush(); on = JSON.parse(init.body).on; } return Response.json({ on }); }
    if (path === '/api/composer-plus.assistant-status') return broken ? new Response('', { status: 500 }) : Response.json({ sessionId: on ? chat ?? null : null });
    if (path === '/api/composer-plus.assistant') { chat = 'damon'; return Response.json({ sessionId: chat }); }
    return new Response('', { status: 404 });
  };
  const settle = async () => { for (let i = 0; i < 12; i++) await flush(); };
  try {
    assert.equal(shown(), false, 'strict before the first answer');
    plugin.apply({
      slots: { inject: (n, f) => f(), register: (o) => { if (o.id === 'composer-plus') setFeature = o.inject().setFeature; if (o.key === 'composer-plus-assistant') openAssistant = o.inject().assistant; return () => {}; } },
      configForms: { get: () => ({}) }, locale: { register: () => () => {}, bind: () => (k) => k }, effect: (f) => f(),
    });
    await settle();
    assert.equal(shown(), true, 'no Damon chat: the guard refuses nothing, so the button stays');
    openAssistant.open(() => {}); await settle();
    assert.equal(chat, 'damon'); assert.equal(shown(), false, 'the first Damon chat: the guard is on');
    await setFeature('assistant', false); await settle();
    assert.equal(shown(), true, 'Assistant off: the guard is off');
    broken = true; await setFeature('assistant', true); await settle();
    assert.equal(shown(), true, 'an error answer keeps the last state');
    broken = false; await setFeature('assistant', false); await setFeature('assistant', true); await settle();
    assert.equal(shown(), false, 'Assistant on: the guard is on');
    broken = true; await setFeature('assistant', false); await settle();
    assert.equal(shown(), false, 'an error answer keeps the strict state too');
  } finally { globalThis.fetch = realFetch; globalThis.__ap.setRemovalGuard(true); }
}

// --- Host: the prompt rule and its switch ---
const root = await mkdtemp(join(tmpdir(), 'cp-approve-'));
try {
  const routes = new Map(); const effects = []; const sections = new Map(); let disposed = 0; const listeners = new Map();
  const ctx = {
    connection: { fetch: { register: (r) => routes.set(r.path, r) } }, effect: (f) => effects.push(f()),
    on: (name, fn) => { if (!listeners.has(name)) listeners.set(name, fn); },
    inject(names, setup) {
      assert.deepEqual(names, ['systemPrompt']);
      const offs = [];
      setup({ systemPrompt: { section: (s) => { sections.set(s.name, s); offs.push(() => sections.delete(s.name)); } } });
      return { dispose: () => { disposed++; offs.forEach((f) => f()); } };
    },
  };
  const home = join(root, 'home');
  const host = installApproveButton(ctx, home); await host.ready;
  const req = async (body) => { const r = await routes.get(APPROVE_PATH).fetch(new Request(`http://h${APPROVE_PATH}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  assert.deepEqual((await req()).body, { on: true }, 'on by default');
  const section = sections.get('composer-plus:approve-button');
  assert.ok(section, 'the prompt section'); assert.equal(section.interpolate, false); assert.equal(section.text(), APPROVE_SECTION);
  assert.match(APPROVE_SECTION, /info string `onay`/); assert.match(APPROVE_SECTION, /```onay\nOnaylıyorum: feature\/x dalını origin'e push et\.\n```/);
  assert.deepEqual(sentences(APPROVE_SECTION), ["Onaylıyorum: feature/x dalını origin'e push et."], 'the example in the rule is a block that the client reads');
  assert.match(APPROVE_SECTION, /Each approval sentence gets the block, also one that names a live or public target/, 'the rule: a block for each approval sentence');
  assert.doesNotMatch(APPROVE_SECTION, /no button|user types it/, 'no exception for live or public targets');
  assert.match(APPROVE_SECTION, /Write at most five `onay` blocks per answer\./, 'up to five approval sentences per answer');
  assert.match(APPROVE_SECTION, /When two or more safe approvals are pending, write each sentence in its own block: the user sees a tick box for each sentence, all ticked first, and one button sends only the ticked sentences, one per line, each with its own `onay-jetonu` line\./, 'one tick box for each safe sentence');
  assert.match(APPROVE_SECTION, /A live deploy, a live database or SAP write, a release or publish, a removal, or a message to a person stays in its own `onay` block with its own button; the app never joins such a block with another approval\./, 'sensitive approvals keep their own button');
  assert.match(APPROVE_SECTION, /Never repeat an unchanged request because of news, a reminder, an agent result or another user message/);
  assert.match(APPROVE_SECTION, /Reissue only for changed scope, expired consent, a new guard requirement or an explicit request to show it again/);
  // "yap" / an already-given scope is the authorization: no new `onay` block and no prettier approval card for the same
  // work; only a new/unapproved action, changed scope, expired/revoked consent or a live deploy needs a block.
  assert.match(APPROVE_SECTION, /already tells you to do the task \("yap", "yapabilirsin", "tamam yap", "do it", "go ahead", "onaylıyorum", in any language\) or has approved that scope[^\n]*without writing a new `onay` block for the same task or scope[^\n]*do not re-ask the same work in another prettier approval card/);
  assert.match(APPROVE_SECTION, /Write an `onay` block only for a new or unapproved action, a changed scope, an expired or revoked consent, or a live deploy\./);
  assert.match(APPROVE_SECTION, /Never infer a live deploy approval from "yap" or another task approval: every live deploy still needs its exact explicit confirmation\./);
  assert.match(APPROVE_SECTION, /Never bundle a live deploy with any other approval/);
  // The rule's limit is the client's limit (approvable: a longer block gets no button), one value on both halves.
  assert.equal(HOST_MAX, APPROVAL_MAX, 'the Host and the client use the same limit');
  assert.match(APPROVE_SECTION, new RegExp(`Keep the block at most ${APPROVAL_MAX} characters, always: a longer block shows only as code, without the button\\.`), 'the length limit');
  // 2026-11-13: the old rule "all pending approvals in one block" made blocks of 1092 to 1439 characters, with no button.
  // The limit wins: the most urgent approvals that fit, and one line that says how many still wait.
  assert.match(APPROVE_SECTION, new RegExp(`When the pending approvals do not fit in ${APPROVAL_MAX} characters together with their .onay-jetonu. lines, put the most urgent ones that fit in separate .onay. blocks and write one short line outside the blocks that says how many approvals still wait\\. They come in your next replies\\.`), 'the limit wins over "all approvals in one block"');
  assert.match(APPROVE_SECTION, new RegExp(`The joined message of the ticked sentences and their .onay-jetonu. lines must also stay at most ${APPROVAL_MAX} characters:`), 'the joined length is explained');
  assert.doesNotMatch(APPROVE_SECTION, /put all of them in one sentence/, 'no rule that makes the block longer than the limit');
  assert.doesNotMatch(APPROVE_SECTION, /Show the `onay` block once|do not repeat the block/, 'no rule that hides a pending approval');
  assert.match(APPROVE_SECTION, /name the targets and the live or not-live scope, without file lines or script names/, 'a short sentence');
  assert.match(APPROVE_SECTION, /Do not put a word in the block that Auto review reads as a hold or stop, at any place in the block, also in a name or a list item \(for example dur, durdur, bekle, iptal, ertele, vazgeç, hayır, stop, cancel, etme, yapma, silme, gönderme, atma, kurma, başlatma, bırak, kalsın, yok, "geri al", "geri çek", a -masın\/-mesin or -mayın\/-meyin form such as "denemesin" or "olmasın", "deploy yok"; so also "Stop butonu", "iptal ekranı" or "silme koruması"\): such a block shows only as code, so name the scope with positive words \("canlı değil", "yalnız yerel", "deploy ayrı onayla"\) and a feature with other words\./, 'the hold-word rule');
  // Each example word of the rule is a word of the STOP list (2026-11-28: the rule names the whole list, at any place).
  for (const w of ['dur', 'durdur', 'bekle', 'iptal', 'ertele', 'vazgeç', 'hayır', 'stop', 'cancel', 'etme', 'yapma', 'silme', 'gönderme', 'atma', 'kurma', 'başlatma', 'bırak', 'kalsın', 'yok', 'geri al', 'geri çek', 'denemesin', 'olmasın', 'Stop butonu', 'iptal ekranı', 'silme koruması'])
    assert.deepEqual(sentences(block(`Onaylıyorum (canlı değil): ${w} main'e alınsın.`)), [], `the rule's example "${w}" gets no button`);
  // The positive scope words of the rule keep the button.
  assert.deepEqual(sentences(block("Onaylıyorum (canlı değil, yalnız yerel): dal main'e alınsın, deploy ayrı onayla.")), ["Onaylıyorum (canlı değil, yalnız yerel): dal main'e alınsın, deploy ayrı onayla."], 'the scope words keep the button');
  assert.match(APPROVE_SECTION, /A block that starts with "CANLI DEPLOY" holds only the strict line "CANLI DEPLOY <PRODUCT> <commit SHA> ŞİMDİ" or "CANLI DEPLOY <PRODUCT> <commit SHA> SAAT HH:MM", optionally after "Onaylıyorum: ", and nothing after it: another form shows only as code\./, 'the strict deploy line rule');
  // The form of a removal approval (2026-12-29): the rule's own example gets a button, and the guard accepts it.
  const removalForm = /Write a branch or worktree removal as a Turkish clause, for any user's language, for example "([^"]+)", with no doubt word and nothing else in the parentheses: Branch and worktree removal refuses another form, so it shows only as code\./.exec(APPROVE_SECTION)?.[1];
  assert.ok(removalForm, 'the removal form rule');
  assert.equal(guardOf(`Onaylıyorum: ${removalForm}.`), 'BW', 'the guard accepts the example of the rule');
  assert.deepEqual(sentences(block(`Onaylıyorum: ${removalForm}.`)), [`Onaylıyorum: ${removalForm}.`], 'the example of the rule gets a button');
  assert.ok(approveRuleNote(REFUSED[0][0]).includes(`"${removalForm}"`), 'the note gives the same form');
  // A too long block: one note in the chat's next step that has a message (the owner, 2026-11-13: no button, the owner
  // typed a 1439-character sentence by hand). The note never starts a step itself.
  const on = (name) => listeners.get(name);
  const say = (sessionId, seq, text, extra = {}) => on('session/event')({ id: sessionId, ...extra }, { type: 'assistant/message', seq, data: { message: { content: [{ type: 'text', text }] } } });
  const step = async (sessionId, messages) => on('agent/pre-step')({ agent: { id: sessionId, session: { id: sessionId } }, messages }, async () => ({ kind: 'enter', messages }));
  const typed = { id: 'u1', role: 'user', content: [{ type: 'text', text: 'ok' }], source: { kind: 'user' } };
  const noteOf = (d) => d.messages.filter((m) => m.source?.kind === 'composer-plus-approve-long').map((m) => m.content[0].text);
  const LONG_BLOCK = 'a'.repeat(APPROVAL_MAX + 1);
  say('c1', 10, block(LONG_BLOCK));
  assert.deepEqual(noteOf(await step('c1', [])), [], 'no message in the step: no note, no step of its own');
  assert.deepEqual(noteOf(await step('c1', [{ id: 'w', role: 'user', content: [], source: { kind: 'composer-plus-continue' } }])), [], 'an empty wake marker does not count');
  assert.deepEqual(noteOf(await step('c1', [{ id: 'r', role: 'user', content: [{ type: 'text', text: 'ctx' }], source: { kind: 'runtime-context' } }])), [], 'dsh\'s runtime context does not count');
  const first = await step('c1', [typed]);
  assert.deepEqual(noteOf(first), [approveLongNote(APPROVAL_MAX + 1)], 'one note with the length');
  assert.equal(first.messages[0], typed, 'your message stays first');
  assert.match(approveLongNote(1439), /1439 characters, more than 500/);
  assert.deepEqual(noteOf(await step('c1', [typed])), [], 'once: no loop');
  say('c2', 5, block('a'.repeat(APPROVAL_MAX)));
  assert.deepEqual(noteOf(await step('c2', [typed])), [], 'a block of the limit gets no note');
  say('c3', 5, block(LONG_BLOCK)); say('c3', 6, 'Done.');
  assert.equal(noteOf(await step('c3', [typed])).length, 1, 'an answer without a block keeps the long block');
  // Each approval waits on its own (2026-12-29): a good block for another approval does not take the note away. A newer
  // block for the same approval does: the same token, the same sentence or the same live deploy product.
  say('c4', 5, block(LONG_BLOCK)); say('c4', 7, block(PUSH));
  assert.deepEqual(noteOf(await step('c4', [typed])), [approveLongNote(APPROVAL_MAX + 1)], 'a newer block for another approval keeps the note');
  say('c11', 5, block(`${LONG_BLOCK}\nonay-jetonu: 2026-12-29-a-1`)); say('c11', 7, block(`${PUSH}\nonay-jetonu: 2026-12-29-a-1`));
  assert.deepEqual(noteOf(await step('c11', [typed])), [], 'the same token: the note goes');
  { const same = `Onaylıyorum: ${'a'.repeat(APPROVAL_MAX - 20)}.`;
    say('c12', 5, block(`${same}\nonay-jetonu: 2026-12-29-a-1`)); say('c12', 7, block(same));
    assert.deepEqual(noteOf(await step('c12', [typed])), [], 'the same sentence without its token line: the note goes'); }
  for (const [id, line, notes] of [['c13', 'CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ', 0], ['c14', 'CANLI DEPLOY PROSO 15c101d7 ŞİMDİ', 1]]) {
    say(id, 5, block("CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ: 2.19'a betikle yedekli deploy.")); say(id, 7, block(line));
    assert.equal(noteOf(await step(id, [typed])).length, notes, `the strict line of ${notes === 0 ? 'the same product: the note goes' : 'another product: the note stays'}`);
  }
  // A block that Auto review's deploy gate refuses (2026-11-16): one note with the reason, once.
  say('c8', 5, block("Onaylıyorum: 2.19 ayarı değişsin (CANLI sunucu ayarı, kod deploy'u yok)."));
  assert.deepEqual(noteOf(await step('c8', [typed])), [approveRuleNote("Onaylıyorum: 2.19 ayarı değişsin (CANLI sunucu ayarı, kod deploy'u yok).")], 'a hold word: one note');
  assert.deepEqual(noteOf(await step('c8', [typed])), [], 'once');
  say('c9', 5, block("CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ: 2.19'a betikle yedekli deploy."));
  assert.match(noteOf(await step('c9', [typed]))[0], /not the strict deploy line/, 'a loose deploy line: one note');
  // Review 2 (P3): a message with the same text block twice, the block's closing fence at its end without a line break,
  // reads as one text (the client's answerText, Tether dropRepeatedText): one block of 300 characters, no note. Joined,
  // the closing fence's line would hold the second copy's first words, so one block of more than 500 characters.
  { const body = `Onaylıyorum: ${'dal main\'e alınsın, '.repeat(14)}canlı değil.`; assert.ok(body.length > 260 && body.length <= APPROVAL_MAX, `body ${body.length}`);
    const text = `Hazır.\n\n\`\`\`onay\n${body}\n\`\`\``;
    on('session/event')({ id: 'c10' }, { type: 'assistant/message', seq: 5, data: { message: { content: [{ type: 'text', text }, { type: 'text', text }] } } });
    assert.deepEqual(noteOf(await step('c10', [typed])), [], 'two identical text blocks: one block of the right length, no note'); }
  say('c9', 6, block('CANLI DEPLOY PROSOLOCAL 15c101d7 ŞİMDİ')); say('c9', 7, block('Onaylıyorum: dal silinsin (canlı değil).'));
  assert.deepEqual(noteOf(await step('c9', [typed])), [], 'a block that the gate accepts: no note');
  say('c9', 8, block("Onaylıyorum: dal silinsin (main'e alındı, canlı değil)."));
  assert.match(noteOf(await step('c9', [typed]))[0] ?? '', /asks to remove a branch, but Branch and worktree removal would refuse it/, 'a removal that the guard refuses: one note');
  assert.deepEqual(noteOf(await step('c9', [typed])), [], 'once');
  say('c5', 5, block(LONG_BLOCK), { inheritedEventCount: 6 });
  assert.deepEqual(noteOf(await step('c5', [typed])), [], 'a fork\'s copied answer is not its own (rule 10)');
  for (const kind of ['composer-plus-rollback', 'dsh-rewind']) {
    say('c6', 5, block(LONG_BLOCK));
    on('session/event')({ id: 'c6' }, { type: 'user/message', seq: 8, sourceEventSeqs: [4, 5, 6], data: { source: { kind } } });
    assert.deepEqual(noteOf(await step('c6', [typed])), [], `a withdrawn block gets no note (${kind})`);
  }
  for (const bad of [{ on: 'yes' }, { on: true, x: 1 }, {}, []]) assert.equal((await req(bad)).status, 400, JSON.stringify(bad));
  say('c7', 5, block(LONG_BLOCK));
  assert.deepEqual((await req({ on: false })).body, { on: false });
  assert.equal(sections.size, 0, 'off: no section'); assert.ok(disposed >= 1);
  assert.deepEqual(noteOf(await step('c7', [typed])), [], 'off: no note');
  say('c7', 6, block(LONG_BLOCK)); await req({ on: true });
  assert.deepEqual(noteOf(await step('c7', [typed])), [], 'a block written while off gets no note later'); await req({ on: false });
  await Promise.all([req({ on: true }), req({ on: false }), req({ on: true })]);
  assert.deepEqual((await req()).body, { on: true }, 'the newest click wins'); assert.ok(sections.has('composer-plus:approve-button'));
  await req({ on: false });
  const again = installApproveButton({ ...ctx, connection: { fetch: { register: () => {} } } }, home); await again.ready;
  assert.equal(sections.size, 0, 'a saved "off" stays off after a restart');
  // deployProducts: the route gives the list to the client; the section and the note name it.
  { const r2 = new Map(); const s2 = new Map(); const l2 = new Map();
    const withList = installApproveButton({ ...ctx, connection: { fetch: { register: (r) => r2.set(r.path, r) } }, on: (n, fn) => l2.set(n, fn),
      inject: (names, setup) => { setup({ systemPrompt: { section: (s) => s2.set(s.name, s) } }); return { dispose() {} }; } }, join(root, 'home2'), undefined, ['acme-web']);
    await withList.ready;
    assert.deepEqual(await (await r2.get(APPROVE_PATH).fetch(new Request(`http://h${APPROVE_PATH}`))).json(), { on: true, products: ['acme-web'] }, 'the route gives the list');
    assert.equal(s2.get('composer-plus:approve-button').text(), approveSection(['acme-web']), 'the section names the products');
    l2.get('session/event')({ id: 'p1' }, { type: 'assistant/message', seq: 5, data: { message: { content: [{ type: 'text', text: block('CANLI DEPLOY SHOP 15c101d7 ŞİMDİ') }] } } });
    const d = await l2.get('agent/pre-step')({ agent: { id: 'p1', session: { id: 'p1' } }, messages: [typed] }, async () => ({ kind: 'enter', messages: [typed] }));
    assert.match(noteOf(d)[0], /"CANLI DEPLOY <ACME-WEB> <commit SHA> ŞİMDİ"/, 'the note names the products'); }
  // The removal guard's state: the note follows it for each answer.
  { const l4 = new Map(); let guard = true;
    const h = installApproveButton({ ...ctx, connection: { fetch: { register: () => {} } }, on: (n, fn) => l4.set(n, fn), inject: () => ({ dispose() {} }) }, join(root, 'home4'), undefined, [], () => guard);
    await h.ready;
    const answer = async (seq) => { l4.get('session/event')({ id: 'g' }, { type: 'assistant/message', seq, data: { message: { content: [{ type: 'text', text: block(REFUSED[0][0]) }] } } });
      return noteOf(await l4.get('agent/pre-step')({ agent: { id: 'g', session: { id: 'g' } }, messages: [typed] }, async () => ({ kind: 'enter', messages: [typed] }))); };
    assert.match((await answer(5))[0] ?? '', /would refuse it/, 'guard on: the note');
    guard = false; assert.deepEqual(await answer(6), [], 'guard off: no note');
    guard = true; assert.equal((await answer(7)).length, 1, 'guard on again: the note'); }
  // The Host's apply gives the row's `config` (deployProducts) to the route (review of c4a1d89).
  { const saved = process.env.DSH_HOME; process.env.DSH_HOME = join(root, 'home3'); const r3 = new Map();
    try {
      hostApply({ on() {}, sessionQuery: {}, sessionController: {}, subprocess: undefined, connection: { fetch: { register: (r) => r3.set(r.path, r) } }, get: () => undefined }, { deployProducts: ['shop'] });
      assert.deepEqual(await (await r3.get(APPROVE_PATH).fetch(new Request(`http://h${APPROVE_PATH}`))).json(), { on: true, products: ['shop'] }, 'apply gives deployProducts to the route');
    } finally { if (saved === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = saved; } }
  await req({ on: true }); const before = disposed; effects.forEach((f) => typeof f === 'function' && f()); assert.ok(disposed > before, 'unload disposes');
} finally { await rm(root, { recursive: true, force: true }); }
console.log('approve-button checks passed');
