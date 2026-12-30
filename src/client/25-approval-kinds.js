    // GENERATED from src/approval-kinds.mjs. Do not edit: change the module, then run npm run build:client.
    const { APPROVAL_STOP, approvalGap, contentWordsOf, deployTokensOf, revokeRead, revokeWordOf } = (() => {
/* The removal kinds (branch, worktree) that an approval names. One source for the Host and the browser (owner,
 * 2026-12-29): Branch and worktree removal (index.js installRemovalGuard) reads approvalKinds, and the Approve button
 * (client.js approvable, index.js approveRuleNote) reads approvalGap, so a block that the guard would refuse gets no
 * button. scripts/build-client.mjs copies this file into src/client/25-approval-kinds.js: no import here, and after a
 * change run `npm run build:client`.
 * The stop words of an approval and the rule for a later message that takes it back are here too (end of the file).
 * Review 22 (2026-11-28, Damon's decision): one plain rule; over-deny is accepted, a bypass is not. The text is folded
 * first (trFold). Each pattern starts at a word start or a fixed word and has no nested unbounded group (linear time).
 * ponytail: words only. A delete word that is split, misspelled or written with other letters (Cyrillic е) is not
 * read. Upgrade: a model check. */
/** Quotes and typed messages are compared in Unicode NFC, with white space folded. */
const relayFold = (s) => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
// Turkish lower case, compatibility forms (full-width letters) folded, accents and format characters (soft hyphen,
// zero-width space) left out, ı → i: "DALI SİL", "DALI SIL" and "Dali sil" are "dali sil".
const trFold = (s) => String(s ?? '').replace(/\p{Cf}/gu, '').toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
const WORD = String.raw`(?<![\p{L}\p{N}])`;
const END = String.raw`(?![\p{L}\p{N}])`;
// B. Approval text (approvalKinds), Turkish only: any doubt names no deletion. A quote with "?" names nothing. The scope
// note "(canlı değil)" and the names of NOT_VERB are left out first; a clause ends at , ; . : and at ama, fakat, ancak,
// yalnız, sadece.
const SCOPE_NOTE = /\(\s*canli\s+degil\s*\)/g;
// ponytail: a fixed list of names that end in -ma or -me and are no verb (the project Prosoğutma). Another such name
// reads as a negative verb, the safe side; add it here when a real approval needs it.
const NOT_VERB = new RegExp(String.raw`${WORD}prosogutma${END}`, 'gu');
// The one negative phrase that is no doubt: "<Name>'e dokunulmasın" (also dokunma, dokunmayın, dokunulmasınlar) with
// a capitalized name of at most three words and an apostrophe suffix, as "Tether'e dokunulmasın": it keeps another
// thing out of scope. A name with a branch, worktree or sil/kaldır word ("Dal'a", "Klasör'e", "Silme'ye") stays negative.
const HANDS_OFF = /(?<![\p{L}\p{N}])(\p{Lu}[\p{L}\p{N}.-]{0,40}(?: \p{Lu}[\p{L}\p{N}.-]{0,40}){0,2})['’]\p{Ll}{1,5} +dokun(?:ul)?ma(?:s[ıi]n(?:lar)?|y[ıi]n(?:[ıi]z)?)?(?![\p{L}\p{N}])/gu;
const TR_CLAUSE = new RegExp(String.raw`[,;.:]|${WORD}(?:ama|fakat|ancak|yalniz|sadece)${END}`, 'u');
// A positive clause names its kinds per part, split after each -sın verb: "dal main'e alınsın ve geçici klasör
// silinsin" names only the worktree. A part with a sil/kaldır form and no branch or worktree word names the kinds of its
// clause up to it: "dal main'e alınsın ve silinsin" names the branch. A part never names more than its clause.
const SIN_END = new RegExp(String.raw`(?<=\p{L}s[iu]n(?:l[ae]r)?)${END}`, 'u');
// A clause is negative when it has one of these (folded):
// - a refusal, hold, doubt or exception word at a word start, with any suffix: değil, hayır, yok, kalsın, kalacak,
//   dokunma, bekle, sonra, iptal, vazgeç, emin, geri al, istem…, redd…, onaylamıyor…, asla, karşı…, yasak, itiraz,
//   hariç, dışında; or a whole word: dur, dursun, durdur…, not, no (not --no-ff), never, don't, cancel, stop, hold, wait;
// - the question particle (mı, mi, mu, misin, midir);
// - a word that ends in -ma/-me alone or with -sın, -sun, -yın, -yınız, -sınlar, -z or -m (silme, silmeyin, silinmesin,
//   yapma, etme, istemem; also nouns such as koruma, güncelleme or tamam);
// - -mayacak, -maz, -mıyor, -madı, -mamış, -mama, -mayalım, -mayız, -masın or -mayın inside a word (silinmeyecek,
//   istemez, silmiyoruz, yapmamak, dokunulmasın; also tamamen);
// - a sil or kaldır form that is not in APPROVE_FORMS (silinmesini, silmeden, silinip, silinmeli).
const NEGATIVE = new RegExp(String.raw`${WORD}(?:degil|hayir|yok|kalsin|kalacak|dokunma|bekle|sonra|iptal|vazgec|emin|geri +al|istem|redd|onaylam(?:iyor|ay|am|az|ad)|asla|karsi|yasak|itiraz|haric|disinda|(?:dur(?:sun|dur\p{L}*)?|not|(?<!-)no|never|don['’]?t|cancel|stop|hold|wait)${END}|m[iu](?:s[iu]n(?:[iu]z)?|y[iu]z|d[iu]r)?${END})|\p{L}m[ae](?:s[iu]n|y[iu]n|y[iu]n[iu]z|s[iu]nl[ae]r|z|m)?${END}|\p{L}m(?:[ae]y[ae]c[ae][kg]|[ae]z|[iu]yor|[ae]d[iu]|[ae]m[iu]s|[ae]m[ae]|[ae]y[ae]l[iu]m|[ae]y[iu]z|[ae]s[iu]n|[ae]y[iu]n)`, 'u');
const TR_DELETE = new RegExp(String.raw`${WORD}(?:sil|kaldir)\p{L}*`, 'gu');
const TR_DELETE_ANY = new RegExp(String.raw`${WORD}(?:sil|kaldir)`, 'u');
const APPROVE_FORMS = new Set(['silinsin', 'silinebilir', 'silin', 'sil', 'silebilirsin', 'silinecek', 'kaldirilsin', 'kaldirilabilir', 'kaldir']);
// What a negative clause is about: dal, branch, worktree, klasör with any suffix. What names a kind in a positive clause
// (stricter): a form of dal (dal, dalı, dalın, dalını, dallar …; not dalda, dalga) or branch (also with a Turkish ending:
// branch'i); geçici klasör or worktree, or klasör with such a branch word.
const TR_ANY_BRANCH = new RegExp(String.raw`${WORD}(?:dal|branch)`, 'u');
const TR_ANY_WORKTREE = new RegExp(String.raw`${WORD}(?:worktree|klasor)`, 'u');
const TR_BRANCH = new RegExp(String.raw`${WORD}(?:dal(?:i|in|ini|lar|lari|larin|larini)?|branch(?:es|['’]\p{L}{1,8})?)${END}`, 'u');
const TR_WORKTREE = new RegExp(String.raw`${WORD}(?:gecici\s+klasor|worktree)`, 'u');
const TR_KLASOR = new RegExp(String.raw`${WORD}klasor`, 'u');
const foldApproval = (quote) => trFold(quote.replace(HANDS_OFF, (phrase, name) => ([TR_ANY_BRANCH, TR_ANY_WORKTREE, TR_DELETE_ANY].some((re) => re.test(trFold(name))) ? phrase : ', ')));
const clauseText = (q) => q.replace(SCOPE_NOTE, ' ').replace(NOT_VERB, ' ');
/** approvalKinds with its reason: `why` has, for a kind that a word kept out, `[clause, index of that word]`. */
const readApproval = (quote) => {
  const none = (...at) => ({ branch: false, worktree: false, why: { branch: at, worktree: at } });
  const q = foldApproval(quote);
  if (q.includes('?')) return none('?', 0); // also the full-width ？ (NFKD)
  const named = { branch: false, worktree: false }; const denied = { branch: false, worktree: false }; const why = {};
  for (const clause of clauseText(q).split(TR_CLAUSE)) {
    const forms = [...clause.matchAll(TR_DELETE)];
    const other = forms.find(([word]) => !APPROVE_FORMS.has(word));
    const negative = Math.min(...[NEGATIVE.exec(clause)?.index, other?.index].filter((i) => i !== undefined));
    if (negative !== Infinity) {
      const thing = Math.min(...[TR_ANY_BRANCH, TR_ANY_WORKTREE].map((re) => clause.search(re)).filter((i) => i >= 0));
      if (!(thing < negative)) return none(clause, negative);
      if (TR_ANY_BRANCH.test(clause)) { denied.branch = true; why.branch ??= [clause, negative]; }
      if (TR_ANY_WORKTREE.test(clause)) { denied.worktree = true; why.worktree ??= [clause, negative]; }
    } else {
      let upTo = '';
      for (const part of clause.split(SIN_END)) {
        upTo += part;
        if (!TR_DELETE_ANY.test(part)) continue;
        const text = TR_ANY_BRANCH.test(part) || TR_ANY_WORKTREE.test(part) ? part : upTo;
        const branch = TR_BRANCH.test(text);
        named.branch ||= branch; named.worktree ||= TR_WORKTREE.test(text) || (branch && TR_KLASOR.test(text));
      }
    }
  }
  return { branch: named.branch && !denied.branch, worktree: named.worktree && !denied.worktree, why };
};
/** The kinds that a relayed approval `quote` names for deletion (rule B). A negative clause with no branch or worktree
 * word before its first negative word names nothing for the whole quote ("dal silinsin, emin değilim"); one with such a
 * word first denies the kinds that it is about ("dalı ve klasörünü silebilirsin ama klasörü silme" names the branch).
 * In a positive clause (each sil/kaldır form is one of APPROVE_FORMS), a part with such a form names its kinds. */
const approvalKinds = (quote) => { const { branch, worktree } = readApproval(quote); return { branch, worktree }; };

/* What a sentence asks to remove, for the Approve button only. The guard never reads this part, so it cannot widen an
 * approval: it only finds the blocks whose removal approvalKinds has to name. */
// A sil/kaldır form that asks: also silinmeli, silinmesini, silinip, silinir. Not a negated form or a noun (silmeden,
// silme, silmek), a past or a participle (silindi, silinen), or a part of a name (fix/sil-x). The nouns silmeni,
// silmenizi, silmene and silmeyi ask only at the end or before a word that permits ("silmeni onaylıyorum", "silmene
// izin veriyorum"; not "dal silmeyi anlatan belge").
const PERMIT = String.raw`(?:onayl\p{L}*|(?:onay|izin|yetki) +ver\p{L}*|kabul +ed\p{L}*|uygun\p{L}*|isti\p{L}*)`;
const PERMITTED = String.raw`(?= *(?:$|[()]|(?:(?:icin|ben|de|da) +){0,3}${PERMIT}${END}))`;
const ASK_VERB = new RegExp(String.raw`(?<![\p{L}\p{N}/_-])(?:sil(?:in)?(?:sin(?:ler)?|elim|iniz|ecek\p{L}*|ebilir\p{L}*|meli\p{L}*|mesi(?:n[ie])?|ip|erek|ir|me(?:n(?:iz)?[ie]?|y[ie])${PERMITTED})?|kaldir(?:il)?(?:sin(?:lar)?|alim|in(?:iz)?|acak\p{L}*|abilir\p{L}*|mali\p{L}*|masi(?:n[ia])?|ip|arak|ir|ma(?:n(?:iz)?[ia]?|y[ia])${PERMITTED})?)(?![\p{L}\p{N}/_-])`, 'gu');
// The guard's strict words, with "dalının silinmesi" (not "dalının notu"), "branchini" and "çalışma ağacı" (the guard
// reads neither). Not a place ("geçici klasördeki dosyalar") and not the first part of another noun ("dal notu",
// "worktree listesi"). ponytail: a fixed list of such nouns. Another noun reads as the branch itself, so the button goes
// (the safe side: "dal kalıcı silinsin" has the same ending and is a removal).
const NOUN = String.raw`(?:not|liste|ad|ism|kayd|kayit|kontrol|test|rapor|belge|log|etiket|kural|ayar|dosya|yorum|aciklama|uyari|kart|dugme)(?:s?[iu](?:n[iu])?|l[ae]ri(?:ni)?)`;
const OTHER_THING = String.raw`(?!['’]?\p{L}*[dt][ae](?:ki\p{L}*|n)?${END}|['’]?\p{L}* +${NOUN} *(?:$|ve${END}))`;
const ASK_BRANCH = new RegExp(String.raw`(?:${TR_BRANCH.source}|${WORD}branch(?:l[ae]r)?(?:i|in|ini)?${END}|${WORD}(?:dal(?:lar)?|branch(?:l[ae]r)?)inin(?= *(?:ve${END}|$)))${OTHER_THING}`, 'u');
const ASK_WORKTREE = new RegExp(String.raw`(?:${TR_WORKTREE.source}|${WORD}calisma\s+agac)${OTHER_THING}`, 'u');
const ASK_KLASOR = new RegExp(TR_KLASOR.source + OTHER_THING, 'u');
// The folder of a branch that an earlier part or verb names: "dalı sil, klasörünü de sil".
const ITS_KLASOR = new RegExp(String.raw`^ *(?:ve +)?klasor(?:u|unu|leri|lerini)(?= *$| +(?:de|da|ve)${END})`, 'u');
// "delete the branch fix/x and its worktree"; not "delete the files in the branch", "remove the branch check" or
// "remove the check and merge the branch".
const EN_NEXT = String.raw`(?:and|then) +(?:then +)?(?:merge|push|keep|update|fix|add|run|create|write|rename|commit|rebase|release|publish|move|change|check|test|deploy|close|open|use|take|start|review)`;
const askEnglish = (thing) => new RegExp(String.raw`${WORD}(?:delete|remove|prune) +(?:(?!(?:in|on|of|for|from|to|at|with|${EN_NEXT}) )[^ ]+ +){0,8}?${thing}(?= *(?:$|[()])| +(?:(?:and|or|then|on|in|at|from|after|when|once|locally|too|also|as|now)${END}|[^ ]*[/_\d-]))`, 'u');
const EN_BRANCH = askEnglish('branch(?:es)?'); const EN_WORKTREE = askEnglish('worktrees?');
const KIND_END = new RegExp(String.raw`${WORD}(?:dal|branch|worktree|klasor|calisma\s+agac)\p{L}*(?:['’]\p{L}+)?\s*$`, 'u');
// A part with only these words has no object of its own: "…, push edilsin ve silinsin", "…, sonra silinsin".
const NO_OBJECT = new RegExp(String.raw`^(?: |${WORD}(?:ve|sonra|ardindan|hemen|artik|en|son|da|de|push|commit|merge|(?:main|origin)['’][ae]|(?:edil|alin|birlestiril)(?:sin|ip)|et|al|birlestir|edip|alip|birlestirip)${END})*$`, 'u');
// Such a part takes the object before it only when its verb belongs to no noun: not "…, silinecek dosyalar listelensin"
// or "…, Sil düğmesi eklensin".
const NO_NOUN = new RegExp(String.raw`^(?:\p{L}+(?:ip|[ae]r[ae]k)${END}|\p{L}+(?:[^\p{L}\p{N}]*$| *[(?]| +(?:(?:icin|ben|de|da) +){0,3}(?:ve|sonra|ardindan|hemen|artik|lutfen|m[iu](?:s[iu]n|d[iu]r|y[iu]z)?|gerek(?:iyor|ir|li)?|${PERMIT})${END}))`, 'u');
// The end of an earlier action in the same part: "dalını main'e al ve eski dosyayı sil", "dal main'e alınıp eski dosya
// silinsin". ponytail: a fixed list of verbs; another verb leaves its object in the request, so the button can go.
const ACTION = String.raw`${WORD}(?:al(?:in)?|et|ed(?:il)?|(?:birlestir|calistir|gonder|duzelt)(?:il)?|yaz(?:il)?|(?:ekle|guncelle)n?|tasin?|olustur(?:ul)?)`;
const ACTION_END = new RegExp(String.raw`${ACTION}(?:y?[iu]p|(?:in(?:iz)?)? +ve)${END}`, 'u');
const SPLIT = new RegExp(`(${TR_CLAUSE.source})`, 'u');
const TOKEN_LINE = /^[ \t]*onay-jetonu:.*$/gmu; // an id ("2026-12-29-dal-1"), no part of the request
const askedKinds = (quote) => {
  const parts = []; // { sep, text }: the parts of all clauses, with the mark before each part ('' after a -sın verb)
  const pieces = clauseText(foldApproval(quote)).split(SPLIT);
  for (let i = 0; i < pieces.length; i += 2) {
    for (const [k, text] of pieces[i].split(SIN_END).entries()) if (k === 0 || text.trim() !== '') parts.push({ sep: k === 0 ? pieces[i - 1] ?? '' : '', text });
  }
  const asked = { branch: false, worktree: false, english: false };
  for (const [i, { text }] of parts.entries()) {
    const branchEn = EN_BRANCH.test(text); const worktreeEn = EN_WORKTREE.test(text);
    asked.branch ||= branchEn; asked.worktree ||= worktreeEn; asked.english ||= branchEn || worktreeEn;
    const verb = [...text.matchAll(ASK_VERB)].at(-1);
    if (verb === undefined) continue;
    let object = text.slice(0, verb.index); let from = i;
    const last = object.split(ACTION_END).at(-1);
    if (NO_OBJECT.test(object)) {
      if (!NO_NOUN.test(text.slice(verb.index))) continue;
      // The object is the one of the part before it: "dal main'e alınsın, push edilsin ve silinsin".
      do from -= 1; while (from >= 0 && NO_OBJECT.test(parts[from].text));
      object = parts[from]?.text ?? '';
    } else if (last !== object && !NO_OBJECT.test(last) && object.search(ASK_VERB) < 0) {
      object = last;
    } else {
      // A list before the verb: "dal, geçici klasörü ve uzak kopyası silinsin", "fix/x dalı ve .worktrees/x klasörü silinsin".
      while (from > 0 && ((parts[from].sep === ',' && KIND_END.test(parts[from - 1].text)) || / ve *$/u.test(parts[from - 1].text))) { from -= 1; object = `${parts[from].text} ${object}`; }
    }
    // A list after the verb: "şunlar silinsin: fix/x dalı ve geçici klasörü".
    if (parts[i + 1]?.sep === ':') for (const next of parts.slice(i + 1)) { if (next.sep === ';' || /\p{L}s[iu]n(?:l[ae]r)?$/u.test(next.text)) break; object += ` ${next.text}`; }
    const branch = ASK_BRANCH.test(object);
    asked.branch ||= branch; asked.worktree ||= ASK_WORKTREE.test(object) || (branch && ASK_KLASOR.test(object)) || (ITS_KLASOR.test(object) && parts.slice(0, i + 1).some((part) => ASK_BRANCH.test(part.text)));
  }
  return asked;
};
/** What is missing in the approval sentence `text` (an `onay` block): undefined when it asks for no branch or worktree
 * removal or approvalKinds names each removal that it asks for; else `{ missing, word }`: the kinds that the guard would
 * refuse ('branch', 'worktree') and the word of `text` that it reads as a doubt or as another verb form (undefined when no
 * word did it: the removal is in another clause or in English). The text is folded as the guard's typed messages.
 * ponytail: words only. Another delete verb (temizle, clean up) and another language are not found: such a block keeps
 * its button. Upgrade: a model check. */
const approvalGap = (text) => {
  const said = relayFold(text); const asked = askedKinds(relayFold(String(text ?? '').replace(TOKEN_LINE, '')));
  if (!asked.branch && !asked.worktree) return undefined;
  const read = readApproval(said);
  const missing = ['branch', 'worktree'].filter((kind) => asked[kind] && !read[kind]);
  if (missing.length === 0) return undefined;
  const at = asked.english ? undefined : missing.map((kind) => read.why[kind]).find((w) => w !== undefined);
  if (at === undefined) return { missing, word: undefined };
  const [clause, i] = at; // the whole word at that index, as `text` writes it
  const word = (/[\p{L}\p{N}]*$/u.exec(clause.slice(0, i))[0] + /^[\p{L}\p{N}]*/u.exec(clause.slice(i))[0]) || clause[i];
  return { missing, word: (said.match(/[\p{L}\p{N}]+/gu) ?? []).find((w) => trFold(w) === word) ?? word };
};

/** Auto review's stop words: a literal copy of the plugin's list (index.js, approveRuleNote, has its history). */
const APPROVAL_STOP = /(?<![\p{L}\p{N}])(dur|durdur\p{L}*|durun|bekle|bekleyelim|iptal\p{L}*|yapma|etme|kurma|yayınlama|gönderme|silme|atma|başlatma|\p{L}+m[ae]y(?:ın|in|alım|elim)|\p{L}+m[ae]s[ıi]n|ertele\p{L}*|vazgeç\p{L}*|geri al\p{L}*|geri çek\p{L}*|bırak|hayır|kalsın|yok|gerek yok|onay vermedim|onaylamıyorum|stop|cancel|do not|don't)(?![\p{L}\p{N}])/u;
const stopWordOf = (text) => { const t = text.normalize('NFC').trim().replace(/\s+/g, ' '); return (APPROVAL_STOP.exec(t.toLocaleLowerCase('tr')) ?? APPROVAL_STOP.exec(t.toLowerCase()))?.[0]; };
const DEPLOY_NAME = /(?<![\p{L}\p{N}-])[a-z][a-z0-9-]{1,30}(?![\p{L}\p{N}-])/gu;
/** The strict live deploy lines that a newer `onay` block replaces, as their tokens `canli-deploy-<product>`: one for
 * each word that can be a product when the block speaks of a live deploy in any form, else none. So a newer block that
 * is not the strict line ends the button of an older commit too. `folded`: the deploy gate's text form (index.js
 * foldDeploy, client.js gateFold); `scope`: the same text without its not-live phrases (APPROVAL_SCOPE_OFF).
 * ponytail: words only. A block that names a second product ends its line too: a lost button, never a wrong deploy. */
const deployTokensOf = (folded, scope) => (scope.includes('canli') && scope.includes('deploy') ? (folded.match(DEPLOY_NAME) ?? []).map((name) => `canli-deploy-${name}`) : []);
/* The later-message revoke cut (owner, 2026-12-16): a later human message drops an earlier approval only when the
 * message is short (at most REVOKE_SHORT_MAX folded characters), has an explicit revoke phrase (REVOKE_PHRASE), or
 * shares a content word of at least REVOKE_WORD_MIN letters with the approved quote. Before this cut, any stop
 * word in any later message cancelled every approval (a feature request with "gerek yok" did). Words are folded
 * as trFold (Turkish lower case; İ, I and ı and accents folded) and compared by their stems, the first
 * REVOKE_WORD_MIN letters (review round 1: "hazırlık" and "hazırlığı", "klasörü" and "klasörünü" are the same work).
 * Stop words (found before the fold, as Auto review reads them: "kalsın") and the approval frame words (REVOKE_FRAME,
 * stems: the scope phrases "canlı değil", "yalnız yerel") never count as the shared word.
 * ponytail: stem sharing only. A long paraphrase that names the same work with none of its stems is caught only
 * when it is short or explicit (the removal gate also reads the kind words, see removalApprovals). Upgrade: a model
 * check of the later message against the approval. */
const REVOKE_SHORT_MAX = 60;
const REVOKE_WORD_MIN = 5;
const REVOKE_FRAME = new Set(['onayl', 'canli', 'degil', 'yalni', 'yerel', 'ayric', 'sadec', 'simdi', 'hemen']);
/** Explicit revoke phrases, on the trFold text (ı to i, accents lost): an approval taken back, in any length. The
 * whole words dur, durdur…, durun, stop and cancel too (review round 1; they can be over-read in a name such as
 * "Stop butonu": over-deny is accepted). A bare "iptal" is not one: it is also a noun in feature names ("iptal
 * ekranı"); "iptal et", "iptal ediyorum" are. */
const REVOKE_PHRASE = /(?<![\p{L}\p{N}])(?:onay\p{L}*\s+(?:geri\s+(?:al|cek)|kaldir)|geri\s+(?:al|cek)\p{L}*\s+onay|onaylam\p{L}*|onay\s+verm\p{L}*|vazgec\p{L}*|iptal\s+e[dt]\p{L}*|(?:dur|durdur\p{L}*|durun|stop|cancel)(?![\p{L}\p{N}]))/u; // at a word start: linear (review round 2)
const stemOf = (word) => [...word].slice(0, REVOKE_WORD_MIN).join('');
/** The stems of the content words (REVOKE_WORD_MIN letters or more after the fold, no stop word, no frame word) of `text`. */
const contentWordsOf = (text) => new Set((String(text ?? '').replace(/\p{Cf}/gu, '').normalize('NFC').toLocaleLowerCase('tr').match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter((w) => stopWordOf(w) === undefined).map(trFold).filter((w) => [...w].length >= REVOKE_WORD_MIN).map(stemOf).filter((s) => !REVOKE_FRAME.has(s)));
/** A later message, read once for the revoke cut: its folded text, explicit revoke phrase, stop word, length and stems. */
const revokeRead = (text) => {
  const t = trFold(text);
  return { t, phrase: REVOKE_PHRASE.exec(t)?.[0], word: stopWordOf(String(text ?? '')), short: [...t].length <= REVOKE_SHORT_MAX,
    stems: (t.match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => [...w].length >= REVOKE_WORD_MIN).map(stemOf) };
};
/** The word or phrase of a later message (`read`, from revokeRead) that revokes an approval whose content stems are
 * `stems`, or undefined when the message does not revoke it under the cut above. */
const revokeWordOf = (read, stems) => read.phrase
  ?? (read.word !== undefined && (read.short || read.stems.some((s) => stems.has(s))) ? read.word : undefined);
    return { APPROVAL_STOP, approvalGap, contentWordsOf, deployTokensOf, revokeRead, revokeWordOf };
    })();
