import fs from 'node:fs';
import path from 'node:path';

export const HARD_CONSONANTS = new Set('fstkçşhp');
export const VOWELS = new Set('aeıioöuü');
export const SOFT_TO_HARD = { b: 'p', c: 'ç', d: 't', ğ: 'k' };

export function trLower(text) {
  if (!text) return '';
  return String(text).replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
}

export function trUpper(text) {
  if (!text) return '';
  return String(text).replace(/ı/g, 'I').replace(/i/g, 'İ').toUpperCase();
}

export function trTitleWord(word) {
  if (!word) return word;
  return trUpper(word[0]) + trLower(word.slice(1));
}

const RE_LETTER = /[A-Za-zÇĞİÖŞÜçğıöşü]/;
const RE_ALL_ALPHA = /^[A-Za-zÇĞİÖŞÜçğıöşü]+$/;

function isUpperCh(ch) {
  return RE_LETTER.test(ch) && ch === trUpper(ch) && ch !== trLower(ch);
}

function isLowerCh(ch) {
  return RE_LETTER.test(ch) && ch === trLower(ch) && ch !== trUpper(ch);
}

export function matchCase(source, target) {
  if (!source || !target) return target;
  const letters = [...source].filter((ch) => RE_LETTER.test(ch));
  if (!letters.length) return target;
  if (letters.every(isUpperCh)) return trUpper(target);
  if (letters.every(isLowerCh)) return trLower(target);
  const sParts = source.split(' ');
  const tParts = target.split(' ');
  if (sParts.length > 1 && sParts.length === tParts.length) {
    if (sParts.every((p) => RE_ALL_ALPHA.test(p)) && tParts.every((p) => RE_ALL_ALPHA.test(p))) {
      return sParts.map((sp, i) => matchCase(sp, tParts[i])).join(' ');
    }
  }
  if (!source.includes(' ') && !target.includes(' ') && isUpperCh(source[0])) {
    const tLetters = [...target].filter((ch) => RE_LETTER.test(ch));
    if (tLetters.length && tLetters.every(isLowerCh)) return trTitleWord(target);
  }
  return target;
}

function vowelGroup(vowel) {
  if (vowel === 'a' || vowel === 'ı') return 'ai';
  if (vowel === 'e' || vowel === 'i') return 'ei';
  if (vowel === 'o' || vowel === 'u') return 'ou';
  return 'ou_front';
}

export function soundClass(word, observedSuffix = '') {
  const clean = trLower(String(word || '').replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, ''));
  if (!clean) return 'ei:soft';
  const lastChar = clean[clean.length - 1];
  let ending = VOWELS.has(lastChar) ? 'vowel' : HARD_CONSONANTS.has(lastChar) ? 'hard' : 'soft';
  let lastVowel = 'e';
  for (let i = clean.length - 1; i >= 0; i--) {
    if (VOWELS.has(clean[i])) {
      lastVowel = clean[i];
      break;
    }
  }
  let vgroup = vowelGroup(lastVowel);
  if (observedSuffix) {
    const suf = trLower(String(observedSuffix).replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, ''));
    if (suf) {
      const firstV = [...suf].find((c) => VOWELS.has(c)) || '';
      if ((firstV === 'e' || firstV === 'i') && vgroup === 'ai') vgroup = 'ei';
      else if ((firstV === 'e' || firstV === 'i' || firstV === 'ö' || firstV === 'ü') && vgroup === 'ou') vgroup = 'ou_front';
      if ((suf[0] === 't' || suf[0] === 'ç' || suf[0] === 'k') && ending === 'soft') ending = 'hard';
    }
  }
  return `${vgroup}:${ending}`;
}

export const FAKE_FIRST_NAMES = {
  'ai:vowel': ['Tolga', 'Sema', 'Büşra', 'Tuna', 'Sıla', 'Derya', 'Damla', 'Berna', 'Aslı', 'Arda', 'Leyla', 'Kübra'],
  'ai:hard': ['Fırat', 'Burak', 'Tarık', 'Irmak', 'Sertaç', 'Başak', 'Şafak', 'Toprak', 'Alp', 'Yamaç', 'Kıvanç', 'Boraç'],
  'ai:soft': ['Hakan', 'Sinan', 'Baran', 'Kenan', 'Cihan', 'Orhan', 'Volkan', 'Kaan', 'Koray', 'Canan', 'Pınar', 'Nihan', 'Turan', 'Altan'],
  'ei:vowel': ['Merve', 'Defne', 'Emre', 'Veli', 'Sude', 'Ece', 'Hande', 'Tuğçe', 'Neşe', 'Mine', 'Buse', 'Mete', 'Fethi'],
  'ei:hard': ['Mehmet', 'Levent', 'Fikret', 'Berk', 'Servet', 'Mert', 'Elif', 'Yiğit', 'Ümit', 'Refik', 'Cevdet', 'Melis', 'Nergis'],
  'ei:soft': ['Kerem', 'Selin', 'Deniz', 'Eren', 'Demir', 'Alper', 'Cem', 'Gizem', 'İrem', 'Sibel', 'Ceren', 'Emir', 'Engin', 'Sezer'],
  'ou:vowel': ['Duygu', 'Cansu', 'Banu', 'Arzu', 'Ebru', 'Ahu', 'Tuğru', 'Batu', 'Aysu', 'Duru', 'Bolu', 'Kuğu'],
  'ou:hard': ['Umut', 'Doruk', 'Ufuk', 'Yakup', 'Turgut', 'Yusuf', 'Kutluk', 'Mahmut', 'Mesut', 'Davut', 'Korkut', 'Haluk', 'Aykut', 'Yunus'],
  'ou:soft': ['Onur', 'Uğur', 'Harun', 'Oğuz', 'Yavuz', 'Tuğrul', 'Coşkun', 'Olgun', 'Torun', 'Sorgun', 'Durgun', 'Okur'],
  'ou_front:vowel': ['Öykü', 'Ülkü', 'Bengü', 'Hüsnü', 'Şükrü', 'Özgü', 'Süngü', 'Büyü', 'Güllü', 'Köylü'],
  'ou_front:hard': ['Göktürk', 'Öztürk', 'Söğüt', 'Gülüş', 'Dönüş', 'Görüş', 'Bölük', 'Yürük', 'Köprüç'],
  'ou_front:soft': ['Özgür', 'Betül', 'Eylül', 'Gönül', 'Gül', 'Bülbül', 'Ergün', 'Aygün', 'Songül', 'Birgül', 'Gürbüz'],
};

export const FAKE_SURNAMES = {
  'ai:vowel': ['Kara', 'Sarı', 'Tuna', 'Bora', 'Kıra', 'Dara', 'Ova', 'Kola', 'Yava', 'Saka'],
  'ai:hard': ['Koçak', 'Aydınlık', 'Çolak', 'Kısaç', 'Başak', 'Bıçak', 'Ocak', 'Budak', 'Uçak', 'Konak', 'Kılıç', 'Polat'],
  'ai:soft': ['Aydın', 'Arslan', 'Yalçın', 'Doğan', 'Kaplan', 'Turan', 'Korkmaz', 'Yaman', 'Duman', 'Kalkan', 'Balkan', 'Saran'],
  'ei:vowel': ['Ekinci', 'Dereli', 'Teke', 'Dede', 'Bileci', 'Keleci', 'Sevgi', 'Bilgi', 'Telli', 'Gençli'],
  'ei:hard': ['Çelik', 'Şimşek', 'Yiğit', 'Çiçek', 'Tüfek', 'Bilek', 'Dilek', 'Gezik', 'Seçik', 'Tetik'],
  'ei:soft': ['Demir', 'Özer', 'Ergin', 'Güler', 'Şenel', 'Yücel', 'Keskin', 'Sezer', 'Gezer', 'Bilgin', 'Engin', 'Tekin', 'Şahin'],
  'ou:vowel': ['Toku', 'Korucu', 'Duru', 'Soylu', 'Doğru', 'Koyu', 'Boru', 'Soru', 'Kuzu', 'Yolu'],
  'ou:hard': ['Bulut', 'Kurt', 'Bozkurt', 'Umut', 'Doruk', 'Çubuk', 'Tuzluk', 'Kulluk', 'Soğuk', 'Turgut'],
  'ou:soft': ['Uğur', 'Oğuz', 'Tuğrul', 'Sorgun', 'Durgun', 'Coşkun', 'Olgun', 'Yorgun', 'Samsun', 'Torun'],
  'ou_front:vowel': ['Ünlü', 'Köylü', 'Süslü', 'Öykü', 'Güllü', 'Tüllü', 'Bölü', 'Sütçü', 'Gözlü', 'Sözlü'],
  'ou_front:hard': ['Öztürk', 'Akgülüş', 'Bölük', 'Gök', 'Söğüt', 'Körük', 'Düdük', 'Yüzük', 'Çökük', 'Küçük', 'Büyük'],
  'ou_front:soft': ['Özgür', 'Gönül', 'Akgül', 'Bülbül', 'Ergün', 'Aygün', 'Gürbüz', 'Özgün', 'Düzgün', 'Süzgün'],
};

export const FAKE_DISTRICTS = {
  'ai:vowel': ['Çankaya', 'Karşıyaka', 'Bornova', 'Yalova', 'Antalya'],
  'ai:hard': ['Konak', 'Uşak', 'Mamak', 'Şırnak', 'Zonguldak', 'Ayvalık'],
  'ai:soft': ['Seyhan', 'Ceyhan', 'Kartal', 'Aydın', 'Üsküdar'],
  'ei:vowel': ['Çeşme', 'Ümraniye', 'Maltepe', 'Edirne', 'Rize'],
  'ei:hard': ['İzmit', 'Edremit', 'Pendik', 'Bilecik', 'Gaziantep'],
  'ei:soft': ['Sarıyer', 'Nilüfer', 'Kemer', 'İzmir', 'Eskişehir', 'Mersin'],
  'ou:vowel': ['Bolu', 'Ordu', 'Çorlu', 'Kumru', 'Kumlu'],
  'ou:hard': ['Tarsus', 'Çubuk', 'Susurluk', 'Korkut', 'Bayburt'],
  'ou:soft': ['Erzurum', 'Çorum', 'Samsun', 'Bodrum', 'Trabzon'],
  'ou_front:vowel': ['İnönü', 'Köylü', 'Öykü', 'Ürgü'],
  'ou_front:hard': ['Gölcük', 'Söğüt', 'Ürgüp', 'Karabük', 'Bölük'],
  'ou_front:soft': ['Bakırköy', 'Erenköy', 'Ataköy', 'Gümüldür', 'Düzgün'],
};

export const COMPOUND_PREFIXES = ['Can', 'Efe', 'Alp', 'Nur', 'Gül', 'Ege', 'Ata', 'Su', 'Ay', 'Öz'];

const ORG_PREFIXES = [
  'Atlas', 'Vega', 'Poyraz', 'Lodos', 'Bora', 'Karayel', 'Yelken', 'Sancak',
  'Doruk', 'Pusulalı', 'Ufuk', 'Mavi', 'Kızıl', 'Akarsu', 'Rota', 'Meridyen',
];
const ORG_SECTORS = [
  'Teknoloji', 'Sistem', 'Endüstri', 'Tedarik', 'Mühendislik', 'Sanayi', 'Çözüm', 'Bilişim',
];

// ── Validators & Fake Generators ─────────────────────────────────────────────

export function isValidTckn(digits) {
  const s = String(digits || '');
  if (!/^\d{11}$/.test(s) || s[0] === '0') return false;
  const d = [...s].map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const d10 = (((odd * 7) - even) % 10 + 10) % 10;
  const d11 = (d.slice(0, 10).reduce((a, b) => a + b, 0)) % 10;
  return d[9] === d10 && d[10] === d11;
}

export function generateFakeTckn(index) {
  const base = 900000100 + ((index * 7919) % 89999999);
  const first9 = [...String(base).padStart(9, '0')].map(Number);
  const odd = first9[0] + first9[2] + first9[4] + first9[6] + first9[8];
  const even = first9[1] + first9[3] + first9[5] + first9[7];
  const d10 = (((odd * 7) - even) % 10 + 10) % 10;
  const d11 = (first9.reduce((a, b) => a + b, 0) + d10) % 10;
  return `${first9.join('')}${d10}${d11}`;
}

export function isValidVkn(digits) {
  const s = String(digits || '');
  if (!/^\d{10}$/.test(s)) return false;
  const d = [...s].map(Number);
  let total = 0;
  for (let i = 0; i < 9; i++) {
    const v1 = (d[i] + 10 - (i + 1)) % 10;
    let v2 = (v1 * (2 ** (10 - (i + 1)))) % 9;
    if (v1 !== 0 && v2 === 0) v2 = 9;
    total += v2;
  }
  const check = (10 - (total % 10)) % 10;
  return d[9] === check;
}

export function generateFakeVkn(index) {
  const base = 910000100 + ((index * 6151) % 89999999);
  const first9 = [...String(base).padStart(9, '0')].map(Number);
  let total = 0;
  for (let i = 0; i < 9; i++) {
    const v1 = (first9[i] + 10 - (i + 1)) % 10;
    let v2 = (v1 * (2 ** (10 - (i + 1)))) % 9;
    if (v1 !== 0 && v2 === 0) v2 = 9;
    total += v2;
  }
  const check = (10 - (total % 10)) % 10;
  return `${first9.join('')}${check}`;
}

export const IBAN_LENGTHS = {
  TR: 26, DE: 22, NL: 18, GB: 22, FR: 27, IT: 27,
  ES: 24, AT: 20, CH: 21, BE: 16, PL: 28, BG: 22,
  RO: 24, GR: 27, CZ: 24, HU: 28, SE: 24, DK: 18,
};

function ibanToNumeric(str) {
  let out = '';
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) out += String(code - 55);
    else out += ch;
  }
  return out;
}

export function isValidIban(raw) {
  const clean = String(raw || '').replace(/\s+/g, '').toUpperCase();
  if (clean.length < 15 || !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(clean)) return false;
  const cc = clean.slice(0, 2);
  if (cc in IBAN_LENGTHS && clean.length !== IBAN_LENGTHS[cc]) return false;
  const rearranged = clean.slice(4) + clean.slice(0, 4);
  const numeric = ibanToNumeric(rearranged);
  return BigInt(numeric) % 97n === 1n;
}

export function generateFakeIban(index, country = 'TR', spaced = true) {
  const cc = String(country || 'TR').toUpperCase();
  const code = cc in IBAN_LENGTHS ? cc : 'TR';
  const bbanLen = IBAN_LENGTHS[code] - 4;
  let bban;
  if (code === 'TR') {
    const tail = String(1000000000000000n + BigInt(index) * 104729n).padStart(16, '0');
    bban = (`000990${tail}`).slice(0, 22);
  } else {
    const width = Math.max(4, bbanLen - 4);
    const num = (10n ** BigInt(width - 1)) + BigInt(index) * 104729n;
    bban = (`9990${String(num).padStart(width, '0')}`).slice(0, bbanLen);
  }
  const rearranged = bban + ibanToNumeric(code) + '00';
  const check = Number(98n - (BigInt(ibanToNumeric(rearranged)) % 97n));
  const iban = `${code}${String(check).padStart(2, '0')}${bban}`;
  if (!spaced) return iban;
  return iban.replace(/(.{4})/g, '$1 ').trim();
}

export function isValidLuhn(digits) {
  const clean = String(digits || '').replace(/[\s-]+/g, '');
  if (clean.length < 13 || clean.length > 19 || !/^\d+$/.test(clean)) return false;
  let total = 0;
  for (let i = 0; i < clean.length; i++) {
    let n = Number(clean[clean.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    total += n;
  }
  return total % 10 === 0;
}

export function generateFakeCard(index, sep = ' ') {
  const suffix = String(100000000 + index * 7919).padStart(9, '0');
  const prefix = (`400000${suffix}`).slice(0, 15);
  let total = 0;
  for (let i = 0; i < prefix.length; i++) {
    let n = Number(prefix[prefix.length - 1 - i]);
    if (i % 2 === 0) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    total += n;
  }
  const check = (10 - (total % 10)) % 10;
  const card = `${prefix}${check}`;
  if (!sep) return card;
  return [card.slice(0, 4), card.slice(4, 8), card.slice(8, 12), card.slice(12, 16)].join(sep);
}

// ── Single Unified Smart Profile Detectors ───────────────────────────────────

const TR_CAP = '[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+';
const APOS = "['’]";
const L_BEFORE = '(?<![A-Za-zÇĞİÖŞÜçğıöşü])';
const L_AFTER = '(?![A-Za-zÇĞİÖŞÜçğıöşü])';

export const COMMON_NON_PII = new Set([
  'sayın', 'merhaba', 'iyi', 'günler', 'selamlar', 'toplam', 'fatura', 'sipariş',
  'tarih', 'tutar', 'adet', 'kdv', 'tl', 'usd', 'eur', 'try', 'iban', 'tckn',
  'vkn', 'tc', 'tel', 'telefon', 'adres', 'mail', 'not', 'notları', 'ek', 'konu',
  'müşteri', 'firma', 'yetkili', 'yetkilisi', 'vergi', 'no', 'kod', 'kodu', 'durum',
  'ödeme', 'teslimat', 'sap', 'excel', 'pdf', 'bey', 'hanım', 'adı', 'soyadı', 'ünvanı',
  'ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül',
  'ekim', 'kasım', 'aralık', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma',
  'cumartesi', 'pazar', 'genel', 'müdür', 'müdürü', 'direktör', 'uzman', 'banka',
  'şube', 'hesap', 'aracımız', 'plaka', 'acil', 'tahsilat', 'sevkiyat', 'kriz',
  'krizi', 'özet', 'özeti', 'dün', 'yarın', 'bugün', 'birincil', 'yedek', 'malzeme',
  'satır', 'operasyon', 'değerlendirme', 'depo', 'depodan', 'finans', 'portal', 'kayıt',
  'kaydı', 'kurumsal', 'kart', 'akşamüstü', 'sabah', 'öğleden', 'whatsapp', 'detaylı',
  'aylık', 'iletişim', 'ancak', 'bunun', 'aşağıdaki', 'sistemden', 'tıbbi',
  'docker', 'github', 'chrome', 'playwright', 'python', 'mysql', 'mssql', 'outlook',
  'windows', 'macos', 'linux', 'mac', 'apple', 'google', 'openai', 'anthropic',
  'claude', 'chatgpt', 'gemini', 'ollama', 'codex', 'powershell', 'nginx', 'redis',
  'html', 'json', 'yaml', 'http', 'https', 'localhost', 'commit', 'branch', 'merge',
  'review', 'deploy', 'build', 'test', 'main', 'slack', 'zoom', 'teams', 'drive',
]);

const RE_IBAN = /\b(?:TR|DE|NL|GB|FR|IT|ES|AT|CH|BE|PL|BG|RO|GR|CZ|HU|SE|DK)\d{2}(?:[ ]?[A-Z0-9]){12,28}\b/g;
// Bounded parts (RFC 5321 sizes): an unbounded local part made long dotted text (minified code, logs) quadratic.
const RE_EMAIL = /\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}\b/g;
const RE_PHONE = /(?<!\d)(?:\+90|0090|0)[\s.-]*\(?[2-5]\d{2}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/g;
const RE_PHONE_LABELED = /\b(?:Tel|Telefon|Cep|GSM|Mob|Phone)\s*[:.]?\s*([2-5]\d{2}[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2})(?!\d)/gi;
const RE_CARD = /(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)/g;
const RE_DIGITS_11 = /(?<!\d)\d{11}(?!\d)/g;
const RE_VKN_CTX = /(?:VKN|Vergi\s*(?:Kimlik\s*)?No|VN)\s*[:.#-]?\s*(\d{10})(?!\d)/gi;
const RE_MERSIS_CTX = /(?:Mersis\s*No|MERS[İI]S)\s*[:.#-]?\s*(\d{16})(?!\d)/gi;
const RE_IP = /(?<!\d)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\d)/g;
const RE_PLATE = /\b(?:0[1-9]|[1-7]\d|8[01])\s+[A-Z]{1,3}\s+\d{2,4}\b/g;
const RE_BIRTHDATE = /(?:\b(\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2})\s+doğum(?:lu|u)?\b|\b(?:Doğum\s*Tarihi|D\.T\.)\s*[:.]?\s*(\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2})\b)/gi;

const RE_ADDRESS = new RegExp(
  '(?:[A-ZÇĞİÖŞÜ0-9][A-Za-zÇĞİÖŞÜçğıöşü0-9.\\-]+\\s+){1,4}' +
  '(?:Mah(?:\\.|allesi)|Mh\\.|Cad(?:\\.|desi)|Cd\\.|Sok(?:\\.|ak|ağı)|Sk\\.|Bulvarı|Blv\\.|OSB)' +
  '(?:(?!(?:\\s+adres|\\s+üzerinden|\\s+teslim|[;\\n])).){0,120}?' +
  '(?:(?:\\bNo\\s*[:.]?\\s*\\d+(?:/[A-Za-z0-9]+)?(?:\\s+(?:Kat|D(?:aire)?)\\s*[:.]?\\s*\\d+){0,2}(?:\\s+\\d{5})?\\s+)?' +
  '[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+\\s*/\\s*[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+(?:\\s*/\\s*[A-ZÇĞİÖŞÜ]+)?|' +
  '\\bNo\\s*[:.]?\\s*\\d+(?:/[A-Za-z0-9]+)?)',
  'g',
);

const RE_ORG = new RegExp(
  `${L_BEFORE}(?:[A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü0-9.&-]+\\s+){1,5}` +
  '(?:A\\.[ŞS]\\.|Ltd\\.\\s*[ŞS]ti\\.|LTD\\.\\s*[ŞS]T[İI]\\.|San\\.\\s*(?:[Vv][Ee]\\s*)?Tic\\.\\s*(?:A\\.[ŞS]\\.|Ltd\\.\\s*[ŞS]ti\\.)?|' +
  'SAN\\.\\s*(?:[Vv][Ee]\\s*)?T[İI]C\\.\\s*(?:A\\.[ŞS]\\.|LTD\\.\\s*[ŞS]T[İI]\\.)?|Tic\\.\\s*A\\.[ŞS]\\.|Holding|GmbH|AG|Corp\\.|Inc\\.|LLC)' +
  `(?:${APOS}([a-zçğıöşüA-ZÇĞİÖŞÜ]+))?`,
  'g',
);

const RE_SALUTATION_PERSON = new RegExp(
  `${L_BEFORE}(?:Sayın|Sn\\.)\\s+(${TR_CAP}(?:\\s+${TR_CAP}){0,2})(?:${APOS}([a-zçğıöşüA-ZÇĞİÖŞÜ]+))?`,
  'g',
);
const RE_HONORIFIC_PERSON = new RegExp(
  `${L_BEFORE}(${TR_CAP}(?:\\s+${TR_CAP}){0,1})\\s+(?:Bey|Hanım)(?:${APOS}([a-zçğıöşüA-ZÇĞİÖŞÜ]+))?${L_AFTER}`,
  'g',
);
const RE_LABELED_PERSON = new RegExp(
  `${L_BEFORE}(?:Ad\\s*Soyad|Yetkili|İlgili\\s*Kişi|Alıcı|Gönderen|Müşteri\\s*Adı|Cari\\s*Yetkili)\\s*:\\s*(${TR_CAP}(?:\\s+${TR_CAP}){1,2})`,
  'gi',
);

const RE_SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{20,}?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
  /\bBearer\s+([A-Za-z0-9._~+/=-]{24,})\b/g,
];

const RE_DB_NAME = /(?:Veritaban[ıiI]|Initial\s+Catalog|Database)\s*[:=]\s*([A-Za-z0-9_-]{3,40})/gi;
const SAFE_DB_NAMES = new Set(['master', 'tempdb', 'model', 'msdb', 'test', 'demo', 'db-ornek', 'postgres', 'sqlite']);

// ── Tier B: Context-Activated ERP / SAP / Commercial Detectors ───────────────

const RE_ERP_TRIGGER = new RegExp(
  '(?:' +
  '\\b(?:SAP|ERP|MES|MRP|OITM|ORDR|OWOR|OCRD|OINV|OPOR|RDR1|WOR1|INV1|ItemCode|ItemName|CardCode|CardName|DocNum|DocEntry|LicTradNum|TaxIdNum|Dscription)\\b' +
  '|\\bSELECT\\b[\\s\\S]{0,120}\\bFROM\\b' +
  '|(?:İş\\s*Emri|Üretim\\s*Emri|Sipariş\\s*No|Stok\\s*Kodu|Ürün\\s*Kodu|Ürün\\s*Tanımı|Malzeme\\s*Kodu|Malzeme\\s*Adı|Cari\\s*Kod|Cari\\s*Ad|Montaj\\s*Rota|Proje\\s*No|Proje\\s*Kodu)' +
  ')',
  'i',
);

const RE_ERP_TABLE_ROW = /\|[^|\n]*\|[^|\n]*\|/;
const RE_ERP_TABLE_HEADER = /(?:iş\s*emri|rota|ürün|proje|sipariş|müşteri|cari|malzeme|itemcode|itemname|cardname|cardcode|docnum|vkn|tckn)/i;

export function hasErpContext(text) {
  if (!text) return false;
  if (RE_ERP_TRIGGER.test(text)) return true;
  if (RE_ERP_TABLE_ROW.test(text) && RE_ERP_TABLE_HEADER.test(text)) return true;
  return false;
}

const RE_LABELED_PRODUCT_CODE = /(?:Ürün\s*Kodu|Malzeme\s*Kodu|Stok\s*Kodu|ItemCode|MaterialCode)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9._/-]{3,32})/gi;
const RE_LABELED_PRODUCT_DESC = /(?:Ürün\s*Tanımı|Ürün\s*Adı|Malzeme\s*Adı|Malzeme\s*Tanımı|ItemName|Dscription)\s*[:=]\s*([^\n|;,]{3,80})/gi;
const RE_LABELED_ORDER_NO = /(?:Sipariş\s*No|Sipariş\s*Numarası|Belge\s*No|Fatura\s*No|DocNum|OrderNo)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9._/-]{3,24})/gi;
const RE_LABELED_WORK_ORDER = /(?:İş\s*Emri\s*No|İş\s*Emri|Üretim\s*Emri|WorkOrder)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9._/-]{3,24})/gi;
const RE_LABELED_PROJECT = /(?:Proje\s*No|Proje\s*Kodu|Proje|ProjectCode)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9._/-]{3,24})/gi;
const RE_LABELED_ROUTE = /(?:Rota|İstasyon|Operasyon)\s*[:=]\s*([^\n|;,]{3,48})/gi;
const RE_LABELED_CUSTOMER_CODE = /(?:Cari\s*Kodu|Müşteri\s*Kodu|CardCode)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9._/-]{2,24})/gi;

const RE_ERP_ITEM_CODE = /\b[A-Z]{2,4}\d{2,4}\.[A-Z0-9]{4,14}\b/g;
const RE_ERP_ORDER_CODE = /\b(?:SS\d{5,10}|(?:SO|PO|WO|IE|MO)-\d{4,10})\b/g;

// Structured JSON key -> privacy label (covers SAP B1 / ERP / MSSQL MCP outputs)
const JSON_FIELD_LABELS = {
  itemcode: 'PRODUCT_CODE',
  urunkodu: 'PRODUCT_CODE',
  stokkodu: 'PRODUCT_CODE',
  malzemekodu: 'PRODUCT_CODE',
  itemname: 'PRODUCT_DESC',
  dscription: 'PRODUCT_DESC',
  uruntanimi: 'PRODUCT_DESC',
  urunadi: 'PRODUCT_DESC',
  malzemeadi: 'PRODUCT_DESC',
  cardname: 'ORG',
  firmaadi: 'ORG',
  firmaunvani: 'ORG',
  sirketunvani: 'ORG',
  musteriadi: 'ORG',
  cardcode: 'CUSTOMER_CODE',
  carikodu: 'CUSTOMER_CODE',
  musterikodu: 'CUSTOMER_CODE',
  cntctprsn: 'PERSON',
  yetkili: 'PERSON',
  adsoyad: 'PERSON',
  lictradnum: 'VKN',
  taxidnum: 'VKN',
  vkn: 'VKN',
  tckn: 'TCKN',
  phone1: 'PHONE',
  phone2: 'PHONE',
  cellular: 'PHONE',
  telefon: 'PHONE',
  e_mail: 'EMAIL',
  email: 'EMAIL',
  eposta: 'EMAIL',
  address: 'ADDRESS',
  mailaddres: 'ADDRESS',
  adres: 'ADDRESS',
  docnum: 'ORDER_NO',
  siparisno: 'ORDER_NO',
  belgeno: 'ORDER_NO',
  isemrino: 'WORK_ORDER',
  workorder: 'WORK_ORDER',
  project: 'PROJECT',
  projekodu: 'PROJECT',
  projeno: 'PROJECT',
  proje: 'PROJECT',
  rota: 'ROUTE',
  istasyon: 'ROUTE',
  iban: 'IBAN',
};

const RE_JSON_FIELD = /"([A-Za-z_][A-Za-z0-9_]{1,32})"\s*:\s*(?:"([^"\\]{2,140})"|(\d{4,16}))/g;

function asciiFold(s) {
  return String(s || '')
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[ıİ]/g, 'i')
    .replace(/[öÖ]/g, 'o')
    .replace(/[şŞ]/g, 's')
    .replace(/[üÜ]/g, 'u')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const TABLE_COL_MAP = [
  { aliases: ['is emri no', 'is emri', 'uretim emri', 'workorder'], label: 'WORK_ORDER' },
  { aliases: ['rota', 'istasyon'], label: 'ROUTE' },
  { aliases: ['urun', 'urun kodu', 'itemcode', 'stok kodu', 'malzeme kodu'], label: 'PRODUCT_CODE' },
  { aliases: ['urun tanimi', 'urun adi', 'itemname', 'dscription', 'malzeme adi', 'aciklama', 'tanim'], label: 'PRODUCT_DESC' },
  { aliases: ['proje', 'proje no', 'proje kodu', 'project'], label: 'PROJECT' },
  { aliases: ['siparis no', 'siparis', 'belge no', 'fatura no', 'docnum'], label: 'ORDER_NO' },
  { aliases: ['musteri', 'musteri adi', 'cari', 'cari ad', 'firma', 'cardname'], label: 'ORG' },
  { aliases: ['cari kodu', 'musteri kodu', 'cardcode'], label: 'CUSTOMER_CODE' },
  { aliases: ['yetkili', 'ad soyad', 'cntctprsn'], label: 'PERSON' },
  { aliases: ['vkn', 'vergi no', 'lictradnum'], label: 'VKN' },
  { aliases: ['tckn'], label: 'TCKN' },
  { aliases: ['iban'], label: 'IBAN' },
  { aliases: ['telefon', 'phone1', 'tel'], label: 'PHONE' },
  { aliases: ['e posta', 'eposta', 'email', 'e mail'], label: 'EMAIL' },
  { aliases: ['adres', 'address'], label: 'ADDRESS' },
];

const UI_SKIP_CELLS = new Set(['detay', 'birak', 'ac', 'kapat', 'sil', 'duzenle', 'null', 'none', 'n a', '-']);

function matchTableCol(headerText) {
  const norm = asciiFold(headerText);
  if (!norm) return null;
  for (const spec of TABLE_COL_MAP) {
    if (spec.aliases.includes(norm)) return spec.label;
  }
  return null;
}

function detectMarkdownTableSpans(text) {
  const spans = [];
  const lines = text.split('\n');
  let offset = 0;
  let activeCols = null; // Array<string|null>

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isPipe = /^\s*\|.*\|\s*$/.test(line);
    if (!isPipe) {
      activeCols = null;
      offset += line.length + 1;
      continue;
    }
    const isSep = /^\s*\|(?:\s*:?-{2,}:?\s*\|)+\s*$/.test(line);
    if (isSep) {
      offset += line.length + 1;
      continue;
    }
    // Parse pipe cells with exact offsets
    const cells = [];
    let pos = line.indexOf('|');
    while (pos !== -1) {
      const next = line.indexOf('|', pos + 1);
      if (next === -1) break;
      const raw = line.slice(pos + 1, next);
      const lead = raw.length - raw.trimStart().length;
      const trimmed = raw.trim();
      cells.push({
        start: offset + pos + 1 + lead,
        end: offset + pos + 1 + lead + trimmed.length,
        text: trimmed,
      });
      pos = next;
    }
    if (!activeCols) {
      const mapped = cells.map((c) => matchTableCol(c.text));
      if (mapped.filter(Boolean).length >= 2) {
        activeCols = mapped;
      }
    } else {
      for (let c = 0; c < Math.min(cells.length, activeCols.length); c++) {
        const lbl = activeCols[c];
        const cell = cells[c];
        if (!lbl || !cell.text || cell.text.length < 2) continue;
        if (UI_SKIP_CELLS.has(asciiFold(cell.text))) continue;
        // Differentiate product code vs description inside generic "ÜRÜN" column
        let effLabel = lbl;
        if (lbl === 'PRODUCT_CODE' && cell.text.includes(' ') && cell.text.length > 14) {
          effLabel = 'PRODUCT_DESC';
        }
        spans.push({
          start: cell.start,
          end: cell.end,
          label: effLabel,
          text: cell.text,
          source: 'table',
          suffix: '',
        });
      }
    }
    offset += line.length + 1;
  }
  return spans;
}

function isFakeLikeValue(label, raw) {
  const s = String(raw || '').trim();
  const low = trLower(s);
  if (label === 'EMAIL' && (low.endsWith('.test') || low.endsWith('.example') || low.endsWith('@example.com'))) return true;
  if (label === 'IP' && (/^(?:127\.|0\.0\.0\.0$|198\.51\.100\.|255\.255\.255\.)/.test(s))) return true;
  if (label === 'PRODUCT_CODE' && /^PRD-\d{4,}$/.test(s)) return true;
  if (label === 'ORDER_NO' && /^SIP-\d{4,}$/.test(s)) return true;
  if (label === 'PROJECT' && /^PRJ-\d{4,}$/.test(s)) return true;
  if (label === 'CUSTOMER_CODE' && /^CRI-\d{4,}$/.test(s)) return true;
  if (label === 'ROUTE' && /^ROTA-\d+$/.test(s)) return true;
  if (label === 'SECRET' && /^REDACTED-KEY-\d+$/.test(s)) return true;
  if (label === 'DB_NAME' && (SAFE_DB_NAMES.has(low) || /^db-ornek(?:-\d+)?$/.test(low))) return true;
  return false;
}

function trCiRegex(lowText) {
  let out = '';
  for (const ch of lowText) {
    if (ch === 'i') out += '[iİ]';
    else if (ch === 'ı') out += '[ıI]';
    else if (RE_LETTER.test(ch)) {
      const up = trUpper(ch);
      out += `[${escapeRegex(ch)}${escapeRegex(up)}]`;
    } else {
      out += escapeRegex(ch);
    }
  }
  return out;
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findPreserveRanges(text, preserveStrings = []) {
  const ranges = [];
  for (const p of preserveStrings) {
    if (!p || p.length < 3) continue;
    let idx = text.indexOf(p);
    while (idx !== -1) {
      ranges.push([idx, idx + p.length]);
      idx = text.indexOf(p, idx + p.length);
    }
  }
  return ranges;
}

function overlapsAny(start, end, ranges) {
  for (const [rs, re] of ranges) {
    if (start < re && end > rs) return true;
  }
  return false;
}

const LABEL_PRIORITY = {
  SECRET: 12,
  IBAN: 11,
  EMAIL: 10,
  CARD: 10,
  TCKN: 10,
  VKN: 10,
  MERSIS: 10,
  PHONE: 9,
  ADDRESS: 8,
  ORG: 7,
  PERSON: 6,
  PRODUCT_CODE: 6,
  ORDER_NO: 6,
  WORK_ORDER: 6,
  PROJECT: 6,
  CUSTOMER_CODE: 6,
  PRODUCT_DESC: 5,
  ROUTE: 5,
  DB_NAME: 5,
  CUSTOM: 9,
  PLATE: 7,
  IP: 6,
  BIRTHDATE: 7,
};

export function resolveOverlaps(spans) {
  const ordered = [...spans].sort((a, b) => {
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    const prioDiff = (LABEL_PRIORITY[b.label] || 1) - (LABEL_PRIORITY[a.label] || 1);
    if (prioDiff !== 0) return prioDiff;
    return a.start - b.start;
  });
  const chosen = [];
  for (const sp of ordered) {
    if (sp.start >= sp.end) continue;
    if (chosen.some((c) => !(sp.end <= c.start || sp.start >= c.end))) continue;
    chosen.push(sp);
  }
  return chosen.sort((a, b) => a.start - b.start);
}

export function detectPii(text, opts = {}) {
  const input = String(text || '');
  if (!input) return { spans: [], usedBusiness: false };
  const spans = [];

  const push = (start, end, label, raw, source = 'rule', suffix = '') => {
    const val = raw ?? input.slice(start, end);
    if (!val || start >= end) return;
    if (isFakeLikeValue(label, val)) return;
    spans.push({ start, end, label, text: val, source, suffix });
  };

  // Tier A: Always-on PII, Company & Secrets
  for (const rx of RE_SECRETS) {
    rx.lastIndex = 0;
    for (const m of input.matchAll(rx)) {
      const grp = m[1] || m[0];
      const st = m[1] ? m.index + m[0].indexOf(m[1]) : m.index;
      push(st, st + grp.length, 'SECRET', grp, 'rule');
    }
  }

  for (const m of input.matchAll(RE_IBAN)) {
    const raw = m[0].replace(/ +$/, '');
    if (isValidIban(raw)) push(m.index, m.index + raw.length, 'IBAN', raw);
  }

  if (input.includes('@')) {
    for (const m of input.matchAll(RE_EMAIL)) push(m.index, m.index + m[0].length, 'EMAIL', m[0]);
  }

  for (const m of input.matchAll(RE_PHONE)) {
    push(m.index, m.index + m[0].length, 'PHONE', m[0]);
  }

  for (const m of input.matchAll(RE_PHONE_LABELED)) {
    const st = m.index + m[0].indexOf(m[1]);
    push(st, st + m[1].length, 'PHONE', m[1]);
  }

  for (const m of input.matchAll(RE_CARD)) {
    if (isValidLuhn(m[0])) push(m.index, m.index + m[0].length, 'CARD', m[0]);
  }

  for (const m of input.matchAll(RE_DIGITS_11)) {
    if (isValidTckn(m[0])) push(m.index, m.index + m[0].length, 'TCKN', m[0]);
  }

  for (const m of input.matchAll(RE_VKN_CTX)) {
    if (isValidVkn(m[1])) {
      const st = m.index + m[0].lastIndexOf(m[1]);
      push(st, st + m[1].length, 'VKN', m[1]);
    }
  }

  for (const m of input.matchAll(RE_MERSIS_CTX)) {
    const st = m.index + m[0].lastIndexOf(m[1]);
    push(st, st + m[1].length, 'MERSIS', m[1]);
  }

  for (const m of input.matchAll(RE_IP)) {
    push(m.index, m.index + m[0].length, 'IP', m[0]);
  }

  for (const m of input.matchAll(RE_PLATE)) {
    push(m.index, m.index + m[0].length, 'PLATE', m[0]);
  }

  for (const m of input.matchAll(RE_BIRTHDATE)) {
    const val = m[1] || m[2];
    if (val) {
      const st = m.index + m[0].indexOf(val);
      push(st, st + val.length, 'BIRTHDATE', val);
    }
  }

  for (const m of input.matchAll(RE_ADDRESS)) {
    const raw = m[0].replace(/[.,;: ]+$/, '');
    if (raw.length >= 12) push(m.index, m.index + raw.length, 'ADDRESS', raw);
  }

  for (const m of input.matchAll(RE_ORG)) {
    const suffix = m[1] || '';
    const end = m.index + m[0].length - (suffix ? suffix.length + 1 : 0);
    push(m.index, end, 'ORG', input.slice(m.index, end), 'rule', suffix);
  }

  for (const rx of [RE_SALUTATION_PERSON, RE_HONORIFIC_PERSON]) {
    for (const m of input.matchAll(rx)) {
      const name = m[1];
      if (!name) continue;
      if (COMMON_NON_PII.has(trLower(name.split(/\s+/)[0]))) continue;
      const st = m.index + m[0].indexOf(name);
      push(st, st + name.length, 'PERSON', name, 'rule', m[2] || '');
    }
  }

  for (const m of input.matchAll(RE_LABELED_PERSON)) {
    const rawName = m[1];
    if (!rawName) continue;
    // Take only leading capitalized words that aren't common non-PII words (guards against `'i'` swallowing lowercase prose).
    const allWords = rawName.trim().split(/\s+/);
    const kept = [];
    for (const w of allWords) {
      if (!w || !isUpperCh(w[0]) || COMMON_NON_PII.has(trLower(w))) break;
      kept.push(w);
    }
    if (kept.length < 2) continue;
    const name = kept.join(' ');
    const st = m.index + m[0].indexOf(rawName);
    push(st, st + name.length, 'PERSON', name, 'rule');
  }

  for (const m of input.matchAll(RE_DB_NAME)) {
    const db = m[1];
    if (!db) continue;
    const st = m.index + m[0].lastIndexOf(db);
    push(st, st + db.length, 'DB_NAME', db, 'rule');
  }

  // Tier B: Context-activated ERP / SAP / Commercial / MCP
  const usedBusiness = Boolean(opts.forceBusiness || hasErpContext(input));
  if (usedBusiness) {
    const labeledRules = [
      [RE_LABELED_PRODUCT_CODE, 'PRODUCT_CODE'],
      [RE_LABELED_PRODUCT_DESC, 'PRODUCT_DESC'],
      [RE_LABELED_ORDER_NO, 'ORDER_NO'],
      [RE_LABELED_WORK_ORDER, 'WORK_ORDER'],
      [RE_LABELED_PROJECT, 'PROJECT'],
      [RE_LABELED_ROUTE, 'ROUTE'],
      [RE_LABELED_CUSTOMER_CODE, 'CUSTOMER_CODE'],
    ];
    for (const [rx, lbl] of labeledRules) {
      for (const m of input.matchAll(rx)) {
        const val = (m[1] || '').trim();
        if (!val || val.length < 2) continue;
        const st = m.index + m[0].lastIndexOf(val);
        push(st, st + val.length, lbl, val, 'erp');
      }
    }

    for (const m of input.matchAll(RE_ERP_ITEM_CODE)) {
      push(m.index, m.index + m[0].length, 'PRODUCT_CODE', m[0], 'erp');
    }
    for (const m of input.matchAll(RE_ERP_ORDER_CODE)) {
      push(m.index, m.index + m[0].length, 'ORDER_NO', m[0], 'erp');
    }

    // Structured JSON / MCP payload extraction
    for (const m of input.matchAll(RE_JSON_FIELD)) {
      const key = m[1].toLowerCase();
      const lbl = JSON_FIELD_LABELS[key];
      if (!lbl) continue;
      const val = (m[2] ?? m[3] ?? '').trim();
      if (!val || val.length < 2) continue;
      if (UI_SKIP_CELLS.has(asciiFold(val))) continue;
      const st = m.index + m[0].lastIndexOf(val);
      push(st, st + val.length, lbl, val, 'json');
    }

    // Markdown pipe tables
    for (const sp of detectMarkdownTableSpans(input)) {
      push(sp.start, sp.end, sp.label, sp.text, sp.source, sp.suffix);
    }
  }

  // Extra spans from Katman 2 (sidecar ModernBERT-TR NER)
  if (Array.isArray(opts.extraSpans)) {
    for (const sp of opts.extraSpans) {
      if (!sp || typeof sp.start !== 'number' || typeof sp.end !== 'number') continue;
      if (sp.start < 0 || sp.end > input.length || sp.start >= sp.end) continue;
      push(sp.start, sp.end, sp.label || 'PERSON', input.slice(sp.start, sp.end), sp.source || 'sidecar', sp.suffix || '');
    }
  }

  // Explicit user includes (always mask these terms in this chat)
  if (Array.isArray(opts.includes)) {
    for (const rawTerm of opts.includes) {
      const term = String(rawTerm || '').trim();
      if (term.length < 2) continue;
      const ci = trCiRegex(trLower(term));
      // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- ci is a fully escaped literal from trCiRegex (single-char classes, no quantifiers), so no ReDoS backtracking is possible.
      const rx = new RegExp(`(?<![A-Za-z0-9ÇĞİÖŞÜçğıöşü])(${ci})(?![A-Za-z0-9ÇĞİÖŞÜçğıöşü])`, 'g');
      for (const m of input.matchAll(rx)) {
        push(m.index, m.index + m[1].length, 'CUSTOM', m[1], 'include');
      }
    }
  }

  // Filter out preserved ranges (e.g. active workspace cwd paths) & user excludes
  const preserveRanges = [
    ...(Array.isArray(opts.preserveRanges) ? opts.preserveRanges : []),
    ...findPreserveRanges(input, opts.preserveStrings),
  ];
  const excludeSet = new Set((opts.excludes || []).map((e) => trLower(String(e || '').trim())).filter(Boolean));
  const knownFakes = opts.knownFakes instanceof Set ? opts.knownFakes : new Set();

  const filtered = spans.filter((sp) => {
    if (preserveRanges.length && overlapsAny(sp.start, sp.end, preserveRanges)) return false;
    const low = trLower(sp.text.trim());
    if (excludeSet.has(low)) return false;
    if (knownFakes.has(low)) return false;
    return true;
  });

  return { spans: resolveOverlaps(filtered), usedBusiness };
}

// ── Atomic Single-Pass Unmask (works in both Host & Client) ──────────────────

const UNMASK_SUFFIX_TAIL =
  '(?=$|[^A-Za-zÇĞİÖŞÜçğıöşü]|' +
  '(?:(?:ler|lar|LER|LAR)?(?:ten|tan|den|dan|te|ta|de|da|nin|nın|nun|nün|' +
  'in|ın|un|ün|ye|ya|yi|yı|yu|yü|le|la|e|a|i|ı|u|ü|ci|cı|cu|cü|li|lı|lu|lü|' +
  'TEN|TAN|DEN|DAN|TE|TA|DE|DA|NİN|NIN|NUN|NÜN|İN|IN|UN|ÜN|YE|YA|Yİ|YI|YU|YÜ|LE|LA|E|A|İ|I|U|Ü))' +
  '(?![A-Za-zÇĞİÖŞÜçğıöşü])|(?:ler|lar|LER|LAR)(?![A-Za-zÇĞİÖŞÜçğıöşü]))';

function compileUnmaskPairs(pairs) {
  if (!Array.isArray(pairs) || !pairs.length) return null;
  const dedup = new Map();
  for (const [fake, orig] of pairs) {
    if (!fake || !orig) continue;
    const key = trLower(String(fake));
    if (!key) continue;
    if (!dedup.has(key)) dedup.set(key, String(orig));
  }
  const items = [...dedup.entries()].sort((a, b) => b[0].length - a[0].length);
  if (!items.length) return null;

  const branches = [];
  const lookup = new Map();
  for (const [fakeLow, orig] of items) {
    const isAlphaWord = /^[a-zçğıöşü]+$/.test(fakeLow);
    const isAlphaPhrase = /^[a-zçğıöşü ]+$/.test(fakeLow);
    // A name fake is also a word ("kara", "merve"): only a capital first letter is the name, so "kara liste" stays.
    const ci = isAlphaWord || isAlphaPhrase ? escapeRegex(trUpper(fakeLow[0])) + trCiRegex(fakeLow.slice(1)) : trCiRegex(fakeLow);
    lookup.set(fakeLow, { orig, applyCase: isAlphaWord || isAlphaPhrase });
    if (isAlphaWord) {
      branches.push(`${L_BEFORE}${ci}${UNMASK_SUFFIX_TAIL}`);
    } else {
      branches.push(`(?<![A-Za-z0-9ÇĞİÖŞÜçğıöşü])${ci}(?![A-Za-z0-9ÇĞİÖŞÜçğıöşü])`);
    }
  }
  const master = new RegExp(branches.join('|'), 'g');
  return (text) => {
    if (!text) return text;
    master.lastIndex = 0;
    return String(text).replace(master, (matched) => {
      const entry = lookup.get(trLower(matched));
      if (!entry) return matched;
      return entry.applyCase ? matchCase(matched, entry.orig) : entry.orig;
    });
  };
}

export function unmaskWithPairs(text, pairs) {
  if (!text || !Array.isArray(pairs) || !pairs.length) return text;
  const fn = compileUnmaskPairs(pairs);
  return fn ? fn(text) : text;
}

// ── Fast Last-Line Leak Guard (for llm/stream fail-closed kill-switch) ──────

const RE_SECRETS_HINT = /-----BEGIN |sk-|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|Bearer\s/;
const RE_IBAN_HINT = /\b[A-Z]{2}\d{2}/;
const RE_DIGITS4_HINT = /\d{4}/;

export function hasHardPiiLeak(text, { knownFakes = new Set(), excludes = [] } = {}) {
  const input = String(text || '');
  if (!input) return null;
  let ex = null;
  const ok = (val) => {
    const low = trLower(String(val).trim());
    if (knownFakes.has(low)) return false;
    if (excludes.length) {
      if (ex === null) ex = new Set(excludes.map((e) => trLower(String(e || '').trim())).filter(Boolean));
      if (ex.has(low)) return false;
    }
    return true;
  };
  if (RE_SECRETS_HINT.test(input)) {
    for (const rx of RE_SECRETS) {
      rx.lastIndex = 0;
      for (const m of input.matchAll(rx)) {
        const v = m[1] || m[0];
        if (!isFakeLikeValue('SECRET', v) && ok(v)) return { label: 'SECRET', sample: `${v.slice(0, 6)}...` };
      }
    }
  }
  const safeIbanRanges = [];
  if (RE_IBAN_HINT.test(input)) {
    for (const m of input.matchAll(RE_IBAN)) {
      const raw = m[0].replace(/ +$/, '');
      if (isValidIban(raw)) {
        if (ok(raw) && ok(raw.replace(/\s+/g, ''))) return { label: 'IBAN', sample: `${raw.slice(0, 6)}...` };
        safeIbanRanges.push([m.index, m.index + raw.length]);
      }
    }
  }
  const inSafeIban = (start, end) => safeIbanRanges.some(([s, e]) => start >= s && end <= e);
  if (RE_DIGITS4_HINT.test(input)) {
    for (const m of input.matchAll(RE_CARD)) {
      if (inSafeIban(m.index, m.index + m[0].length)) continue;
      if (isValidLuhn(m[0]) && ok(m[0]) && ok(m[0].replace(/[\s-]+/g, ''))) return { label: 'CARD', sample: `${m[0].slice(0, 4)}...` };
    }
    for (const m of input.matchAll(RE_DIGITS_11)) {
      if (inSafeIban(m.index, m.index + m[0].length)) continue;
      if (isValidTckn(m[0]) && ok(m[0])) return { label: 'TCKN', sample: `${m[0].slice(0, 3)}...` };
    }
  }
  if (input.includes('@')) {
    for (const m of input.matchAll(RE_EMAIL)) {
      if (!isFakeLikeValue('EMAIL', m[0]) && ok(m[0])) return { label: 'EMAIL', sample: '***@***' };
    }
  }
  return null;
}

// ── Persistent Per-Chat Privacy Vault ────────────────────────────────────────

export function safeSessionKey(sessionId) {
  const clean = String(sessionId || 'default').replace(/[^A-Za-z0-9._-]/g, '_');
  return clean.slice(0, 120) || 'default';
}

export class PrivacyVault {
  constructor(filePath = null, sessionId = 'default') {
    this.filePath = filePath;
    this.sessionId = sessionId;
    this._forward = new Map(); // normKey -> { label, original, fake }
    this._reverse = new Map(); // trLower(fake) -> original
    this._usedFakes = new Set();
    this._counters = Object.create(null);
    this._excludes = new Set();
    this._includes = new Set();
    this._seals = new Set(); // keys of images that the shield masked (kept over a dsh restart)
    this._mtimeMs = 0;
    this._size = 0;
    this._rev = 0;
    this._repeatCache = null;
    this._unmaskCache = null;
    if (this.filePath) this.load();
  }

  _bump() {
    this._rev += 1;
    this._repeatCache = null;
    this._unmaskCache = null;
  }

  static fromState(state) {
    const v = new PrivacyVault(null, state.sessionId || 'default');
    v._applyState(state);
    return v;
  }

  _applyState(data) {
    this._forward.clear();
    this._reverse.clear();
    this._usedFakes.clear();
    this._counters = Object.assign(Object.create(null), data.counters || {});
    this._excludes = new Set((data.excludes || []).map((e) => trLower(e)));
    this._includes = new Set(data.includes || []);
    this._seals = new Set(Array.isArray(data.seals) ? data.seals.filter((s) => typeof s === 'string') : []);
    for (const [k, entry] of Object.entries(data.forward || {})) {
      if (entry && entry.original && entry.fake) {
        this._forward.set(k, { label: entry.label || 'CUSTOM', original: entry.original, fake: entry.fake });
      }
    }
    for (const [k, orig] of Object.entries(data.reverse || {})) {
      if (k && orig) this._reverse.set(k, orig);
    }
    for (const f of data.usedFakes || []) {
      if (f) this._usedFakes.add(f);
    }
    this._bump();
  }

  toJSON() {
    return {
      version: 1,
      sessionId: this.sessionId,
      updatedAt: new Date().toISOString(),
      forward: Object.fromEntries(this._forward),
      reverse: Object.fromEntries(this._reverse),
      usedFakes: [...this._usedFakes],
      counters: { ...this._counters },
      excludes: [...this._excludes],
      includes: [...this._includes],
      seals: [...this._seals].slice(-4000),
    };
  }

  clone() {
    return PrivacyVault.fromState(this.toJSON());
  }

  load() {
    if (!this.filePath) return false;
    try {
      const st = fs.statSync(this.filePath);
      if (st.mtimeMs === this._mtimeMs && st.size === this._size && this._forward.size + this._reverse.size > 0) return false;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      this._applyState(parsed);
      this._mtimeMs = st.mtimeMs;
      this._size = st.size;
      return true;
    } catch {
      return false;
    }
  }

  _mergeDiskState(disk) {
    if (!disk || typeof disk !== 'object') return;
    for (const ex of disk.excludes || []) {
      const low = trLower(ex);
      if (low) this._excludes.add(low);
    }
    for (const [k, entry] of Object.entries(disk.forward || {})) {
      if (!entry?.original || !entry?.fake || this._forward.has(k)) continue;
      if (this._excludes.has(trLower(entry.original.trim()))) continue;
      this._forward.set(k, { label: entry.label || 'CUSTOM', original: entry.original, fake: entry.fake });
      this._usedFakes.add(trLower(entry.fake));
    }
    for (const [k, orig] of Object.entries(disk.reverse || {})) {
      if (!k || !orig || this._reverse.has(k)) continue;
      if (this._excludes.has(trLower(orig.trim()))) continue;
      this._reverse.set(k, orig);
    }
    for (const f of disk.usedFakes || []) {
      if (f) this._usedFakes.add(f);
    }
    for (const s of Array.isArray(disk.seals) ? disk.seals : []) {
      if (typeof s === 'string') this._seals.add(s);
    }
    for (const [k, val] of Object.entries(disk.counters || {})) {
      if (Number.isSafeInteger(val) && val > (this._counters[k] || 0)) this._counters[k] = val;
    }
    this._bump();
  }

  save({ merge = true } = {}) {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    try { fs.chmodSync(dir, 0o700); } catch {}
    if (merge) {
      try {
        const st = fs.statSync(this.filePath);
        if (st.mtimeMs !== this._mtimeMs || st.size !== this._size) {
          this._mergeDiskState(JSON.parse(fs.readFileSync(this.filePath, 'utf8')));
        }
      } catch {}
    }
    const tmp = `${this.filePath}.tmp.${process.pid}.${Math.random().toString(36).slice(2, 8)}`;
    const body = JSON.stringify(this.toJSON(), null, 2);
    fs.writeFileSync(tmp, body, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
    try { fs.chmodSync(this.filePath, 0o600); } catch {}
    try {
      const st = fs.statSync(this.filePath);
      this._mtimeMs = st.mtimeMs;
      this._size = st.size;
    } catch {}
  }

  addSeal(key) {
    if (typeof key !== 'string' || key === '' || this._seals.has(key)) return;
    this._seals.add(key);
    this._bump();
    this.save();
  }

  hasSeal(key) {
    return typeof key === 'string' && this._seals.has(key);
  }

  clear() {
    this._forward.clear();
    this._reverse.clear();
    this._usedFakes.clear();
    this._counters = Object.create(null);
    this._excludes.clear();
    this._includes.clear();
    this._seals.clear();
    this._bump();
    if (this.filePath) this.save({ merge: false });
  }

  deleteFile() {
    this._forward.clear();
    this._reverse.clear();
    this._usedFakes.clear();
    this._counters = Object.create(null);
    this._excludes.clear();
    this._includes.clear();
    this._seals.clear();
    this._bump();
    if (!this.filePath) return;
    try { fs.rmSync(this.filePath, { force: true }); } catch {}
  }

  addExclude(term) {
    const norm = trLower(String(term || '').trim());
    if (!norm) return false;
    this._excludes.add(norm);
    // Case-insensitive removal from _includes
    for (const item of [...this._includes]) {
      if (trLower(item) === norm) this._includes.delete(item);
    }
    const normParts = new Set(norm.split(/\s+/).filter((p) => p.length >= 2));
    const normDigits = norm.replace(/\D/g, '');
    const removedFakes = new Set();
    // Remove exact match AND derivative PERSON_PART / ORG / normalized entries
    for (const [k, entry] of [...this._forward.entries()]) {
      const origLow = trLower(entry.original.trim());
      const origDigits = origLow.replace(/\D/g, '');
      const isDirect = origLow === norm || (normDigits.length >= 7 && origDigits === normDigits);
      const isPersonPart = k.startsWith('PERSON_PART:') && normParts.has(origLow);
      if (isDirect || isPersonPart) {
        this._forward.delete(k);
        removedFakes.add(trLower(entry.fake));
        this._reverse.delete(trLower(entry.fake));
      }
    }
    // Remove derivative reverse entries (initials like "K. Aydın", ORG short names, compact IBAN/card/phone)
    for (const [fakeLow, orig] of [...this._reverse.entries()]) {
      const origLow = trLower(orig.trim());
      const origDigits = origLow.replace(/\D/g, '');
      const isDirect = origLow === norm || (normDigits.length >= 7 && origDigits === normDigits);
      const isDerivedPart = normParts.has(origLow) || removedFakes.has(fakeLow);
      const isInitial = /^[a-zçğıöşü]\.\s+(.+)$/.exec(origLow);
      if (isDirect || isDerivedPart || (isInitial && normParts.has(isInitial[1]))) {
        this._reverse.delete(fakeLow);
      }
    }
    this._bump();
    this.save({ merge: false });
    return true;
  }

  removeExclude(term) {
    const norm = trLower(String(term || '').trim());
    if (!norm) return false;
    const removed = this._excludes.delete(norm);
    if (removed) { this._bump(); this.save({ merge: false }); }
    return removed;
  }

  addInclude(term) {
    const raw = String(term || '').trim();
    if (raw.length < 2) return false;
    this._excludes.delete(trLower(raw));
    this._includes.add(raw);
    this._bump();
    this.save({ merge: false });
    return true;
  }

  removeInclude(term) {
    const raw = String(term || '').trim();
    let removed = this._includes.delete(raw);
    if (!removed) {
      const low = trLower(raw);
      for (const item of [...this._includes]) {
        if (trLower(item) === low) {
          this._includes.delete(item);
          removed = true;
        }
      }
    }
    if (removed) { this._bump(); this.save({ merge: false }); }
    return removed;
  }

  _nextCount(key) {
    const cur = Object.hasOwn(this._counters, key) ? this._counters[key] : 0;
    this._counters[key] = cur + 1;
    return this._counters[key];
  }

  _registerReverse(fake, original) {
    const key = trLower(String(fake || ''));
    if (!key || !original) return;
    if (!this._reverse.has(key)) {
      this._reverse.set(key, original);
      return;
    }
    const prev = this._reverse.get(key);
    const prevLetters = [...prev].filter((ch) => RE_LETTER.test(ch));
    const origLetters = [...original].filter((ch) => RE_LETTER.test(ch));
    if (
      prevLetters.length &&
      prevLetters.every(isLowerCh) &&
      origLetters.some(isUpperCh) &&
      !origLetters.every(isUpperCh)
    ) {
      this._reverse.set(key, original);
    }
  }

  registerExternalMapping(label, original, fake) {
    if (!original || !fake) return;
    const normKey = `${label}:${trLower(original).replace(/\s+/g, '')}`;
    if (!this._forward.has(normKey)) {
      this._forward.set(normKey, { label, original, fake });
    }
    this._registerReverse(fake, original);
    this._usedFakes.add(trLower(fake));
    if (label === 'PERSON') {
      const oParts = original.trim().split(/\s+/);
      const fParts = fake.trim().split(/\s+/);
      if (oParts.length === fParts.length) {
        for (let i = 0; i < oParts.length; i++) {
          const pk = `PERSON_PART:${trLower(oParts[i])}`;
          if (!this._forward.has(pk)) {
            this._forward.set(pk, { label: 'PERSON', original: oParts[i], fake: fParts[i] });
          }
          this._registerReverse(fParts[i], oParts[i]);
          this._usedFakes.add(trLower(fParts[i]));
        }
      }
    }
    this._bump();
  }

  _collides(candLow, forbidden) {
    if (forbidden.has(candLow)) return true;
    for (const w of forbidden) {
      if (w.length >= 3 && (candLow.includes(w) || w.includes(candLow))) return true;
    }
    return false;
  }

  _pickFromPool(poolMap, sclass, forbidden, fallbackPrefix) {
    const candidates = poolMap[sclass] || [];
    for (const cand of candidates) {
      const low = trLower(cand);
      if (!this._usedFakes.has(low) && !this._collides(low, forbidden)) {
        this._usedFakes.add(low);
        return cand;
      }
    }
    for (const pfx of COMPOUND_PREFIXES) {
      for (const base of candidates.length ? candidates : [fallbackPrefix]) {
        const comp = pfx + trLower(base);
        const low = trLower(comp);
        if (!this._usedFakes.has(low) && !this._collides(low, forbidden)) {
          this._usedFakes.add(low);
          return comp;
        }
      }
    }
    const idx = this._nextCount(fallbackPrefix);
    return `${fallbackPrefix}${idx}`;
  }

  _fakePerson(original, suffix, forbidden, docSuffixes) {
    const parts = original.trim().split(/\s+/);
    const fakeParts = [];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const low = trLower(part);
      let normPart = `PERSON_PART:${low}`;
      let softenedHit = false;
      if (!this._forward.has(normPart) && low.length >= 4 && low[low.length - 1] in SOFT_TO_HARD) {
        const hardLow = low.slice(0, -1) + SOFT_TO_HARD[low[low.length - 1]];
        if (this._forward.has(`PERSON_PART:${hardLow}`)) {
          normPart = `PERSON_PART:${hardLow}`;
          softenedHit = true;
        }
      }
      if (this._forward.has(normPart)) {
        const fakeWord = this._forward.get(normPart).fake;
        if (!softenedHit) this._registerReverse(fakeWord, part);
        else if (suffix) this._registerReverse(fakeWord + suffix, part + suffix);
        fakeParts.push(matchCase(part, fakeWord));
        continue;
      }
      let partSuffix = i === parts.length - 1 ? suffix : '';
      if (!partSuffix && docSuffixes) partSuffix = docSuffixes.get(low) || '';
      const sc = soundClass(part, partSuffix);
      const pool = i === 0 ? FAKE_FIRST_NAMES : FAKE_SURNAMES;
      const fakeWord = this._pickFromPool(pool, sc, forbidden, 'Kisi');
      this._forward.set(normPart, { label: 'PERSON', original: part, fake: fakeWord });
      this._registerReverse(fakeWord, part);
      fakeParts.push(matchCase(part, fakeWord));
    }
    return fakeParts.join(' ');
  }

  _fakeOrg(original, suffix, forbidden) {
    const m = original.match(/(A\.[ŞS]\.|Ltd\.\s*[ŞS]ti\.|LTD\.\s*[ŞS]T[İI]\.|Holding|GmbH|AG|Corp\.|Inc\.|LLC)\s*$/);
    const tail = m ? m[1] : '';
    let chosenStem = '';
    for (const pfx of ORG_PREFIXES) {
      for (const sec of ORG_SECTORS) {
        const stem = `${pfx} ${sec}`;
        const lowStem = trLower(stem);
        if (this._usedFakes.has(lowStem)) continue;
        if (this._collides(trLower(pfx), forbidden) || this._collides(trLower(sec), forbidden)) continue;
        chosenStem = stem;
        this._usedFakes.add(lowStem);
        break;
      }
      if (chosenStem) break;
    }
    if (!chosenStem) {
      chosenStem = `Kurum ${this._nextCount('ORG')}`;
    }
    if (tail) {
      const origShort = original
        .replace(/\s*(?:San\.\s*(?:ve\s*)?Tic\.|SAN\.\s*(?:VE\s*)?T[İI]C\.|Tic\.|A\.[ŞS]\.|Ltd\.\s*[ŞS]ti\.|LTD\.\s*[ŞS]T[İI]\.|Holding|GmbH|AG|Corp\.|Inc\.|LLC)+\s*$/g, '')
        .trim();
      if (origShort.length >= 3) this._registerReverse(chosenStem, origShort);
      return `${chosenStem} ${tail}`;
    }
    const words = original.trim().split(/\s+/);
    const sc = soundClass(words[words.length - 1], suffix);
    const tailWord = this._pickFromPool(FAKE_DISTRICTS, sc, forbidden, 'Kurum');
    return `${chosenStem.split(' ')[0]} ${tailWord}`;
  }

  _fakeAddress(original, forbidden) {
    const idx = this._nextCount('ADDRESS');
    const m = original.match(/([A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+)\s*\/\s*([A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+)\s*$/);
    if (m) {
      const d1 = this._pickFromPool(FAKE_DISTRICTS, soundClass(m[1]), forbidden, 'İlçe');
      const d2 = this._pickFromPool(FAKE_DISTRICTS, soundClass(m[2]), forbidden, 'İl');
      return `Örnek Mah. ${idx}. Sok. No:${10 + idx} ${d1}/${d2}`;
    }
    return `Örnek Mah. ${idx}. Cad. No:${10 + idx} Örnek/Merkez`;
  }

  _makeFake(span, forbidden, docSuffixes) {
    const normKey = `${span.label}:${trLower(span.text).replace(/\s+/g, '')}`;
    if (this._forward.has(normKey)) {
      const cached = this._forward.get(normKey).fake;
      return (span.label === 'PERSON' || span.label === 'ORG') ? matchCase(span.text, cached) : cached;
    }

    let fake;
    if (span.label === 'PERSON') {
      fake = this._fakePerson(span.text, span.suffix, forbidden, docSuffixes);
      const oParts = span.text.trim().split(/\s+/);
      const fParts = fake.trim().split(/\s+/);
      if (oParts.length >= 2 && fParts.length === oParts.length) {
        this._registerReverse(`${fParts[0][0]}. ${fParts[fParts.length - 1]}`, `${oParts[0][0]}. ${oParts[oParts.length - 1]}`);
        this._registerReverse(`${fParts[0]} ${fParts[fParts.length - 1][0]}.`, `${oParts[0]} ${oParts[oParts.length - 1][0]}.`);
      }
    } else if (span.label === 'ORG') {
      fake = this._fakeOrg(span.text, span.suffix, forbidden);
    } else if (span.label === 'IBAN') {
      const idx = this._nextCount('IBAN');
      const cc = span.text.replace(/\s+/g, '').toUpperCase().slice(0, 2);
      fake = generateFakeIban(idx, cc, span.text.includes(' '));
      this._registerReverse(fake.replace(/\s+/g, ''), span.text.replace(/\s+/g, ''));
    } else if (span.label === 'TCKN') {
      fake = generateFakeTckn(this._nextCount('TCKN'));
    } else if (span.label === 'VKN') {
      fake = generateFakeVkn(this._nextCount('VKN'));
    } else if (span.label === 'MERSIS') {
      const idx = this._nextCount('MERSIS');
      fake = `099000010000${String(idx).padStart(4, '0')}`;
    } else if (span.label === 'CARD') {
      const sep = span.text.includes('-') ? '-' : span.text.includes(' ') ? ' ' : '';
      fake = generateFakeCard(this._nextCount('CARD'), sep);
      this._registerReverse(fake.replace(/[\s-]+/g, ''), span.text.replace(/[\s-]+/g, ''));
    } else if (span.label === 'PHONE') {
      const idx = this._nextCount('PHONE');
      const stripped = span.text.trim();
      const p1 = String(10 + (idx % 89)).padStart(2, '0');
      const p2 = String(20 + (idx % 79)).padStart(2, '0');
      if (stripped.startsWith('+90')) fake = `+90 555 010 ${p1} ${p2}`;
      else if (stripped.startsWith('0')) fake = `0555 010 ${p1} ${p2}`;
      else fake = `555 010 ${p1} ${p2}`;
      const fakeDigits = fake.replace(/[\s().-]+/g, '');
      const origDigits = span.text.replace(/[\s().-]+/g, '');
      if (fakeDigits !== fake) this._registerReverse(fakeDigits, origDigits);
    } else if (span.label === 'EMAIL') {
      const idx = this._nextCount('EMAIL');
      fake = `kullanici${idx}@ornek${idx}.test`;
    } else if (span.label === 'PLATE') {
      fake = `99 TST ${100 + this._nextCount('PLATE')}`;
    } else if (span.label === 'IP') {
      fake = `198.51.100.${10 + (this._nextCount('IP') % 230)}`;
    } else if (span.label === 'ADDRESS') {
      fake = this._fakeAddress(span.text, forbidden);
    } else if (span.label === 'BIRTHDATE') {
      const idx = this._nextCount('BIRTHDATE');
      fake = `${String(10 + (idx % 18)).padStart(2, '0')}.0${(idx % 9) + 1}.${1975 + (idx % 20)}`;
    } else if (span.label === 'PRODUCT_CODE') {
      fake = `PRD-${1000 + this._nextCount('PRODUCT_CODE')}`;
    } else if (span.label === 'PRODUCT_DESC') {
      const idx = this._nextCount('PRODUCT_DESC');
      const letter = String.fromCharCode(65 + ((idx - 1) % 26));
      fake = matchCase(span.text, `ÜRÜN MODELİ ${letter} (${100 + idx})`);
    } else if (span.label === 'ORDER_NO') {
      fake = `SIP-${1000 + this._nextCount('ORDER_NO')}`;
    } else if (span.label === 'WORK_ORDER') {
      fake = String(900100 + this._nextCount('WORK_ORDER'));
    } else if (span.label === 'PROJECT') {
      fake = `PRJ-${1000 + this._nextCount('PROJECT')}`;
    } else if (span.label === 'ROUTE') {
      fake = `ROTA-${this._nextCount('ROUTE')}`;
    } else if (span.label === 'CUSTOMER_CODE') {
      fake = `CRI-${1000 + this._nextCount('CUSTOMER_CODE')}`;
    } else if (span.label === 'DB_NAME') {
      const idx = this._nextCount('DB_NAME');
      fake = idx === 1 ? 'DB-ORNEK' : `DB-ORNEK-${idx}`;
    } else if (span.label === 'SECRET') {
      fake = `REDACTED-KEY-${1000 + this._nextCount('SECRET')}`;
    } else if (span.label === 'CUSTOM') {
      fake = `TERIM-${100 + this._nextCount('CUSTOM')}`;
    } else {
      fake = `[${span.label}_${this._nextCount(span.label)}]`;
    }

    this._forward.set(normKey, { label: span.label, original: span.text, fake });
    this._registerReverse(fake, span.text);
    this._usedFakes.add(trLower(fake));
    this._bump();
    return fake;
  }

  _knownRepeatSpans(text, excludeSet) {
    if (!this._forward.size || !text) return [];
    const exKey = excludeSet.size ? [...excludeSet].sort().join('\0') : '';
    let cache = this._repeatCache;
    if (!cache || cache.rev !== this._rev || cache.exKey !== exKey) {
      const suffixPat =
        "(?:['’]([a-zçğıöşüA-ZÇĞİÖŞÜ]+)|((?:ten|tan|den|dan|te|ta|de|da|nin|nın|nun|nün|in|ın|un|ün|ye|ya|yi|yı|yu|yü|le|la)(?![A-Za-zÇĞİÖŞÜçğıöşü])))";
      const items = [];
      const metaByLow = new Map();
      for (const [key, entry] of this._forward.entries()) {
        const isPersonPart = key.startsWith('PERSON_PART:');
        const isBusinessRepeat =
          entry.label === 'PRODUCT_CODE' ||
          entry.label === 'PRODUCT_DESC' ||
          entry.label === 'ORDER_NO' ||
          entry.label === 'WORK_ORDER' ||
          entry.label === 'PROJECT' ||
          entry.label === 'CUSTOMER_CODE' ||
          entry.label === 'ORG';
        if (!isPersonPart && !isBusinessRepeat) continue;
        const low = trLower(entry.original);
        if (low.length < (entry.label === 'PRODUCT_DESC' ? 5 : 3) || excludeSet.has(low)) continue;
        if (metaByLow.has(low)) continue;
        metaByLow.set(low, { isPersonPart, label: isPersonPart ? 'PERSON' : entry.label });
        items.push({ low, isPersonPart });
      }
      if (!items.length) {
        cache = { rev: this._rev, exKey, rx: null, metaByLow: null };
      } else {
        items.sort((a, b) => b.low.length - a.low.length);
        const branches = items.map(({ low, isPersonPart }) => {
          const ci = trCiRegex(low);
          return isPersonPart
            ? `${L_BEFORE}${ci}(?=${suffixPat}|$|[^A-Za-zÇĞİÖŞÜçğıöşü])`
            : `(?<![A-Za-z0-9ÇĞİÖŞÜçğıöşü])${ci}(?![A-Za-z0-9ÇĞİÖŞÜçğıöşü])`;
        });
        cache = { rev: this._rev, exKey, rx: new RegExp(branches.join('|'), 'g'), metaByLow };
      }
      this._repeatCache = cache;
    }
    if (!cache.rx) return [];
    const spans = [];
    cache.rx.lastIndex = 0;
    for (const m of text.matchAll(cache.rx)) {
      const matched = m[0];
      const meta = cache.metaByLow.get(trLower(matched));
      if (!meta) continue;
      const tail = text.slice(m.index + matched.length, m.index + matched.length + 8);
      const mSuf = tail.match(/^['’]([a-zçğıöşüA-ZÇĞİÖŞÜ]+)/);
      spans.push({
        start: m.index,
        end: m.index + matched.length,
        label: meta.label,
        text: matched,
        source: 'session',
        suffix: mSuf ? mSuf[1] : '',
      });
    }
    return spans;
  }

  mask(text, opts = {}) {
    const input = String(text ?? '');
    if (!input) return { maskedText: input, mappings: [], usedBusiness: false };
    if (this.filePath && !opts.noSave && !opts.skipReload) this.load();
    const excludeList = [...this._excludes, ...(opts.excludes || [])];
    const includeList = [...this._includes, ...(opts.includes || [])];
    const knownFakes = new Set([...this._usedFakes, ...this._reverse.keys()]);

    const { spans: initialSpans, usedBusiness } = detectPii(input, {
      ...opts,
      excludes: excludeList,
      includes: includeList,
      knownFakes,
    });

    const forbidden = new Set((input.match(/[A-Za-zÇĞİÖŞÜçğıöşü]+/g) || []).map((w) => trLower(w)));
    const docSuffixes = new Map();
    for (const sp of initialSpans) {
      if (sp.label === 'PERSON' && sp.suffix) {
        const parts = sp.text.trim().split(/\s+/);
        const lastP = trLower(parts[parts.length - 1]);
        if (!docSuffixes.has(lastP)) docSuffixes.set(lastP, sp.suffix);
      }
    }

    // First register initial detections into vault so repeats in the same text are caught
    for (const sp of initialSpans) {
      this._makeFake(sp, forbidden, docSuffixes);
    }

    const excludeSet = new Set(excludeList.map((e) => trLower(String(e || '').trim())).filter(Boolean));
    const preserveRanges = [
      ...(Array.isArray(opts.preserveRanges) ? opts.preserveRanges : []),
      ...findPreserveRanges(input, opts.preserveStrings),
    ];
    const propagated = this._knownRepeatSpans(input, excludeSet).filter(
      (sp) => !preserveRanges.length || !overlapsAny(sp.start, sp.end, preserveRanges),
    );
    const finalSpans = propagated.length ? resolveOverlaps([...initialSpans, ...propagated]) : initialSpans;

    const replacements = finalSpans.map((sp) => ({
      span: sp,
      fake: this._makeFake(sp, forbidden, docSuffixes),
    }));

    let masked = input;
    const mappings = [];
    for (let i = replacements.length - 1; i >= 0; i--) {
      const { span, fake } = replacements[i];
      masked = masked.slice(0, span.start) + fake + masked.slice(span.end);
      mappings.push({ label: span.label, original: span.text, fake, source: span.source });
    }
    mappings.reverse();
    if (mappings.length && !opts.noSave) this.save();
    return { maskedText: masked, mappings, usedBusiness };
  }

  preview(text, opts = {}) {
    const temp = this.clone();
    return temp.mask(text, { ...opts, noSave: true });
  }

  unmask(text) {
    if (!text || !this._reverse.size) return text;
    if (!this._unmaskCache || this._unmaskCache.rev !== this._rev) {
      this._unmaskCache = { rev: this._rev, fn: compileUnmaskPairs([...this._reverse.entries()]) };
    }
    return this._unmaskCache.fn ? this._unmaskCache.fn(text) : text;
  }

  hasHardLeak(text) {
    const known = new Set([...this._usedFakes, ...this._reverse.keys()]);
    return hasHardPiiLeak(text, { knownFakes: known, excludes: [...this._excludes] });
  }

  snapshot() {
    const seen = new Set();
    const entries = [];
    for (const [k, entry] of this._forward.entries()) {
      if (k.startsWith('PERSON_PART:')) continue;
      const sig = `${entry.label}:${trLower(entry.original)}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      entries.push({ label: entry.label, original: entry.original, fake: entry.fake });
    }
    return {
      sessionId: this.sessionId,
      count: entries.length,
      entries,
      excludes: [...this._excludes],
      includes: [...this._includes],
      reverse: [...this._reverse.entries()],
    };
  }
}

export class VaultManager {
  constructor(vaultDir, maxCache = 200) {
    this.vaultDir = vaultDir;
    this.maxCache = maxCache;
    this._cache = new Map(); // rootSessionId -> PrivacyVault (LRU order)
    this._parentMap = new Map(); // childSessionId -> rootSessionId
  }

  linkChild(childSessionId, parentSessionId) {
    if (!childSessionId || !parentSessionId || childSessionId === parentSessionId) return;
    const root = this.resolveRoot(parentSessionId);
    this._parentMap.set(childSessionId, root);
    if (this._parentMap.size > this.maxCache * 4) {
      const oldest = this._parentMap.keys().next().value;
      if (oldest !== undefined) this._parentMap.delete(oldest);
    }
  }

  resolveRoot(sessionId) {
    let cur = sessionId || 'default';
    const seen = new Set();
    while (this._parentMap.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = this._parentMap.get(cur);
    }
    return cur;
  }

  vaultPath(sessionId) {
    const root = this.resolveRoot(sessionId);
    return path.join(this.vaultDir, `${safeSessionKey(root)}.json`);
  }

  get(sessionId, { reload = false } = {}) {
    const root = this.resolveRoot(sessionId);
    let v = this._cache.get(root);
    if (!v) {
      v = new PrivacyVault(this.vaultPath(root), root);
      this._cache.set(root, v);
      if (this._cache.size > this.maxCache) {
        const oldest = this._cache.keys().next().value;
        if (oldest !== undefined) this._cache.delete(oldest);
      }
    } else {
      this._cache.delete(root);
      this._cache.set(root, v);
      if (reload) v.load();
    }
    return v;
  }

  delete(sessionId) {
    const root = this.resolveRoot(sessionId);
    const v = this._cache.get(root) || new PrivacyVault(this.vaultPath(root), root);
    v.deleteFile();
    this._cache.delete(root);
    for (const [child, r] of [...this._parentMap.entries()]) {
      if (r === root) this._parentMap.delete(child);
    }
  }
}
