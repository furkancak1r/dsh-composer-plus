/* A frozen copy of the approval parser of the removal guard, as index.js had it on main 16af43c8 (2026-12-29), before the
 * parser moved to src/approval-kinds.mjs. test/approval-parser.test.mjs compares both. Do not change this file: a change
 * of the parser that accepts more must fail that test. CI has a shallow checkout, so the test cannot read the old commit. */
const trFold = (s) => String(s ?? '').replace(/\p{Cf}/gu, '').toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
const WORD = String.raw`(?<![\p{L}\p{N}])`;
const END = String.raw`(?![\p{L}\p{N}])`;
const SCOPE_NOTE = /\(\s*canli\s+degil\s*\)/g;
const NOT_VERB = new RegExp(String.raw`${WORD}prosogutma${END}`, 'gu');
const HANDS_OFF = /(?<![\p{L}\p{N}])(\p{Lu}[\p{L}\p{N}.-]{0,40}(?: \p{Lu}[\p{L}\p{N}.-]{0,40}){0,2})['’]\p{Ll}{1,5} +dokun(?:ul)?ma(?:s[ıi]n(?:lar)?|y[ıi]n(?:[ıi]z)?)?(?![\p{L}\p{N}])/gu;
const TR_CLAUSE = new RegExp(String.raw`[,;.:]|${WORD}(?:ama|fakat|ancak|yalniz|sadece)${END}`, 'u');
const SIN_END = new RegExp(String.raw`(?<=\p{L}s[iu]n(?:l[ae]r)?)${END}`, 'u');
const NEGATIVE = new RegExp(String.raw`${WORD}(?:degil|hayir|yok|kalsin|kalacak|dokunma|bekle|sonra|iptal|vazgec|emin|geri +al|istem|redd|onaylam(?:iyor|ay|am|az|ad)|asla|karsi|yasak|itiraz|haric|disinda|(?:dur(?:sun|dur\p{L}*)?|not|(?<!-)no|never|don['’]?t|cancel|stop|hold|wait)${END}|m[iu](?:s[iu]n(?:[iu]z)?|y[iu]z|d[iu]r)?${END})|\p{L}m[ae](?:s[iu]n|y[iu]n|y[iu]n[iu]z|s[iu]nl[ae]r|z|m)?${END}|\p{L}m(?:[ae]y[ae]c[ae][kg]|[ae]z|[iu]yor|[ae]d[iu]|[ae]m[iu]s|[ae]m[ae]|[ae]y[ae]l[iu]m|[ae]y[iu]z|[ae]s[iu]n|[ae]y[iu]n)`, 'u');
const TR_DELETE = new RegExp(String.raw`${WORD}(?:sil|kaldir)\p{L}*`, 'gu');
const TR_DELETE_ANY = new RegExp(String.raw`${WORD}(?:sil|kaldir)`, 'u');
const APPROVE_FORMS = new Set(['silinsin', 'silinebilir', 'silin', 'sil', 'silebilirsin', 'silinecek', 'kaldirilsin', 'kaldirilabilir', 'kaldir']);
const TR_ANY_BRANCH = new RegExp(String.raw`${WORD}(?:dal|branch)`, 'u');
const TR_ANY_WORKTREE = new RegExp(String.raw`${WORD}(?:worktree|klasor)`, 'u');
const TR_BRANCH = new RegExp(String.raw`${WORD}(?:dal(?:i|in|ini|lar|lari|larin|larini)?|branch(?:es|['’]\p{L}{1,8})?)${END}`, 'u');
const TR_WORKTREE = new RegExp(String.raw`${WORD}(?:gecici\s+klasor|worktree)`, 'u');
const TR_KLASOR = new RegExp(String.raw`${WORD}klasor`, 'u');
export const approvalKinds = (quote) => {
  const none = { branch: false, worktree: false };
  const q = trFold(quote.replace(HANDS_OFF, (phrase, name) => ([TR_ANY_BRANCH, TR_ANY_WORKTREE, TR_DELETE_ANY].some((re) => re.test(trFold(name))) ? phrase : ', ')));
  if (q.includes('?')) return none; // also the full-width ？ (NFKD)
  const named = { branch: false, worktree: false }; const denied = { branch: false, worktree: false };
  for (const clause of q.replace(SCOPE_NOTE, ' ').replace(NOT_VERB, ' ').split(TR_CLAUSE)) {
    const forms = [...clause.matchAll(TR_DELETE)];
    const other = forms.find(([word]) => !APPROVE_FORMS.has(word));
    const negative = Math.min(...[NEGATIVE.exec(clause)?.index, other?.index].filter((i) => i !== undefined));
    if (negative !== Infinity) {
      const thing = Math.min(...[TR_ANY_BRANCH, TR_ANY_WORKTREE].map((re) => clause.search(re)).filter((i) => i >= 0));
      if (!(thing < negative)) return none;
      denied.branch ||= TR_ANY_BRANCH.test(clause); denied.worktree ||= TR_ANY_WORKTREE.test(clause);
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
  return { branch: named.branch && !denied.branch, worktree: named.worktree && !denied.worktree };
};
