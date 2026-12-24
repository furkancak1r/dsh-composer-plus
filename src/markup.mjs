/** `text` without its HTML tags: one left-to-right pass. A tag runs to the next `>`; a tag that has none runs to the end.
 * A literal `<` (`a < b`) stays. It never joins a later letter into a tag when a tag between them was removed
 * (`<<script>script>` gives `script>`): the kept `<` before such a letter goes. */
export function stripHtmlTags(text) {
  const s = String(text); let out = ''; let at = 0; let pending = 0;
  const startsTag = (c) => c !== undefined && ('/!?'.includes(c) || /[A-Za-z]/.test(c));
  while (at < s.length) {
    const c = s[at];
    if (c === '<' && startsTag(s[at + 1])) { const end = s.indexOf('>', at + 2); at = end < 0 ? s.length : end + 1; continue; }
    if (c === '<') { pending += 1; at += 1; continue; }
    if (pending > 0) {
      // The kept `<` would join this letter (or tag mark) after a removed tag: drop it, keep the text.
      if (!startsTag(c)) out += '<'.repeat(pending);
      pending = 0;
    }
    out += c; at += 1;
  }
  return out + '<'.repeat(pending);
}
