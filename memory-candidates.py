#!/usr/bin/env python3
"""Memory review candidate extractor: one-shot candidate-line extraction.

Standalone extractor with the corvid-bridge.py wire shape: one JSON request on
stdin, one JSON response on stdout. Request: {"lines": [<fresh user line texts>],
"known"?: [<saved note texts>]}. Reply: {"ok": true, "candidates": [<line indexes>],
"suspects": [<line indexes>]} or {"error": "..."} on a bad request. Pure stdlib,
no model and no state.

Host wiring (spawning through dsh's subprocess service, the python3-unavailable
shape and fail-open to today's review) lives in index.js; this script only owns
the extraction contract.

Two groups, both deliberately broad (high recall):
- candidates: strong preference / decision / fact patterns (TR+EN), minus a
  candidate whose folded text already equals a saved note verbatim (dedupe;
  the model still decides everything else);
- suspects: weak signals (hedges like "bence/belki" or "should", a bare imperative
  like "cevap ver" / "iki boşluk kullan", a comparison, a link, a quoted phrase, a
  proper name mid-sentence or a sentence-initial name in a statement) that may
  hide a lasting fact. The Host sends suspects to the review model too; only
  lines in neither group are dropped.
Ordinary turn sentences (requests, questions, acknowledgements) match nothing.
The review model still makes the final call on every line it receives.
"""
import json
import re
import sys

PATTERNS = [
    # Preference (TR): seviyorum / istemiyorum / istiyorum / tercih ederim / Tercihim ...
    re.compile(r"\b(seviyorum|sevmiyorum|hoşlanıyorum|hoşlanmıyorum|istemiyorum|istiyorum|istiyoruz|isterim|tercih\w*|yeğliyorum|rahatsız)\b"),
    # Preference (EN), including wants and past forms: I want/wanted to use pnpm, prefers ...
    re.compile(r"\b(prefer\w*|want\w*|need\w*|i like|i love|i hate|don't want|do not want|always use|never use)\b"),
    # A referential choice (the line refers to the agent's proposal): Onu seçiyorum / Bunu onaylıyorum ...
    re.compile(r"\b(onu|bunu|şunu|ona|buna|şuna)\s+(seçiyorum|seçtim|seçtik|onaylıyorum|onayladım|tercih|istiyorum|kullanacağım|kullanıyorum|alıyorum)\b"),
    re.compile(r"\b(go with (that|this|it)|choose (that|this|it)|that one please)\b"),
    # Imperative decision: "Use bun for scripts" at the line start
    re.compile(r"^\s*use\s+[a-z0-9]"),
    # Negated or corrected usage: we no longer use pnpm / pnpm'i artık kullanmıyoruz
    re.compile(r"\b(no longer|not anymore|stopped using|don't use|do not use)\b"),
    re.compile(r"\b(artık kullanmıyoruz|artık kullanılmıyor|kullanmıyoruz|kullanılmıyor|bıraktık|vazgeçtik)\b"),
    # Decision and present usage (TR): kullanıyoruz / karar verdik / geçiyoruz ...
    re.compile(r"\b(kullanıyoruz|kullanıyorum|kullanacağız|kullanmayacağız|karar verdik|karar verdim|kararlaştırdık|seçtik|geçiyoruz|geçtik|taşıdık|taşıyoruz|devreye aldık)\b"),
    # Decision and present usage (EN)
    re.compile(r"\b(we use|we decided|decided to|we switched|switched to|we run|runs on|we always|we never|deploys? (with|on|every))\b"),
    # Standing facts (TR+EN): her zaman / asla / always / never ...
    re.compile(r"\b(her zaman|asla|genelde|genellikle|always|never|usually)\b"),
    # A rule for later work (TR+EN): bundan sonra / from now on ...
    re.compile(r"\b(bundan sonra|bundan böyle|from now on|going forward)\b"),
    # A port number: "portu 5200", "port: 8080", an internal :5200
    re.compile(r"port\w*\s*(?:is|:)?\s*\d{2,5}\b|:\d{4,5}\b"),
    # A file name or a path with an extension (a plain "ve/veya" is not one)
    re.compile(r"[\w.-]+\.(md|json|js|jsx|ts|tsx|py|yml|yaml|toml|sh|txt|env)\b|[\w.-]+/[\w.-]+\.[\w]{1,5}\b"),
    # A calendar date (a bare month name counts too: "teslimi mart ayına taşıdı"), a weekday routine, or a version / address fact
    re.compile(r"\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\w*|\b(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|january|february|march|april|june|july|august|september|october|november|december)\b|\b(her|every)\s+(pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar|monday|tuesday|wednesday|thursday|friday|saturday|sunday|night|morning|week|day)\b|\bv?\d+\.\d+\.\d+\b"),
]

SUSPECT_PATTERNS = [
    re.compile(r"\b(bence|sanırım|galiba|belki|muhtemelen|herhalde)\b"),  # TR hedges: often a preference in disguise
    re.compile(r"\b(i think|maybe|probably|seems|actually|note that|by the way|should)\b"),  # EN hedges ("answers should stay short")
    re.compile(r"\b[a-z]+(er|est)\s+than\b|\bmore\s+[a-z]+\s+than\b"),  # a comparison ("pnpm is faster than npm for us")
    re.compile(r"\b(ver|kullan|yap|yaz)\b"),  # a bare TR imperative ("Türkçe cevap ver", "iki boşluk kullan"): a standing instruction may hide here
    re.compile(r"https?://\S+"),  # a link is a fact to keep, weak on its own
    re.compile(r"['\"«][^'\"»\n]{3,}['\"»]"),  # a quoted phrase
]
NAME_RE = re.compile(r"(?<=[a-zçğıöşü0-9]\s)[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}")  # a proper name mid-sentence (raw text)
INITIAL_NAME_RE = re.compile(r"^\s*[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}\s+\S+\s+(?![^\n]*\b(bak|bakıver|incele|koş|düzelt|yap|ver|kullan|yaz|göster|ekle|dene|oku|al|getir)\s*[.!]?\s*$)[^?\n]*$")  # a sentence-initial name in a statement (raw text): "Murat sunucudan sorumlu", "John handles deploys"; a question, fewer than three words, or an imperative ending keeps ordinary requests out


def fold(text, turkish=True):
    # Turkish dotted/dotless I fold before lower-casing (İ -> i, I -> ı), as elsewhere in the Host.
    # English "I like/love/hate" needs the other fold (I -> i): both folds are tried (reviewer finding).
    return text.replace("İ", "i").replace("I", "ı" if turkish else "i").lower()


def dedupe_key(text):
    # One key for both folds (I and ı read as i): verbatim equality across Turkish/English casing.
    return text.replace("İ", "i").replace("I", "i").replace("ı", "i").lower()


def _matches(line, patterns):
    return any(p.search(fold(line)) or p.search(fold(line, turkish=False)) for p in patterns)


def candidates(lines, known=()):
    # Dedupe (verbatim only, folded): a candidate whose text already is a saved note goes nowhere;
    # suspects are never deduped (a weak match that repeats a note still goes to the model).
    known_keys = {dedupe_key(k) for k in known}
    strong_all = [i for i, line in enumerate(lines) if _matches(line, PATTERNS)]
    strong = [i for i in strong_all if dedupe_key(lines[i]) not in known_keys]
    taken = set(strong_all)
    suspects = [i for i, line in enumerate(lines)
                if i not in taken and (_matches(line, SUSPECT_PATTERNS) or NAME_RE.search(line) or INITIAL_NAME_RE.search(line))]
    return strong, suspects


def main():
    try:
        req = json.load(sys.stdin)
    except Exception as exc:  # noqa: BLE001 - the Host gets one JSON line either way
        print(json.dumps({"error": f"bad request: {exc}"}))
        return
    lines = req.get("lines") if isinstance(req, dict) else None
    known = req.get("known", []) if isinstance(req, dict) else None
    if not isinstance(lines, list) or not all(isinstance(x, str) for x in lines) \
            or not isinstance(known, list) or not all(isinstance(x, str) for x in known):
        print(json.dumps({"error": "bad request: lines and known must be arrays of strings"}))
        return
    strong, suspects = candidates(lines, known)
    print(json.dumps({"ok": True, "candidates": strong, "suspects": suspects}, ensure_ascii=False))


if __name__ == "__main__":
    main()
