/*
 * latinname.mjs - a readable Latin-script name for an OSM object (28/11/2026, Rick: "le salite in lingue
 * con alfabeto diverso da quello latino devi tradurle in inglese altrimenti non si capiscono").
 *
 * OSM "name" is the local name (kanji, Cyrillic, Georgian...). Most of those objects also carry an
 * English or romanised name (name:en, int_name, name:ja-Latn, name:sr-Latn, "<Cyrillic> / Lisina"). Order:
 *   1. name already Latin (Common/Inherited chars such as the Hawaiian okina are fine) -> unchanged;
 *   2. name:en;
 *   3. the Latin part of a bilingual name ("<Cyrillic> / Bezimeni vrh", "Oukaimeden <tifinagh> <arabic>");
 *   4. int_name, name:<lang>-Latn / name:<lang>_rm / name:<lang>-Latn-pinyin, name:latin;
 *   5. name:it, name:fr, name:de, name:es;
 *   6. transliteration of Cyrillic, Greek, Georgian, Armenian, Hangul and pure kana;
 *   7. null: the caller decides (kanji/hanzi, Arabic, Tifinagh... cannot be read without a dictionary).
 * Pure functions, no dependency. 100% ASCII source: non-ASCII letters are written as \u escapes.
 */

const NONLATIN = /(?=\p{L})[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;
export function hasNonLatin(s) { return NONLATIN.test(String(s || "")); }
const hasLetter = (s) => /\p{L}/u.test(s);

/* the Latin parts of "A / B", "A;B", "A (B)", "Latin <other script>" */
export function latinPart(s) {
  const parts = String(s || "").split(/\s*[\/;|]\s*|\s+-\s+|[()]/).map((x) => x.trim()).filter(Boolean);
  for (const p of parts) if (hasLetter(p) && !hasNonLatin(p)) return p;
  // "Oukaimeden <tifinagh> <arabic>": drop the non-Latin words, keep the rest if it is a name
  const words = String(s || "").split(/\s+/).filter((w) => w && !hasNonLatin(w));
  const rest = words.join(" ").trim();
  return rest && /\p{L}{3,}/u.test(rest) && words.length >= 1 && rest.length >= 3 ? rest : null;
}

/* ---- transliteration tables ---- */
const CYR = {
  "\u0430": "a", "\u0431": "b", "\u0432": "v", "\u0433": "g", "\u0434": "d", "\u0435": "e", "\u0451": "yo", "\u0436": "zh",
  "\u0437": "z", "\u0438": "i", "\u0439": "y", "\u043a": "k", "\u043b": "l", "\u043c": "m", "\u043d": "n", "\u043e": "o",
  "\u043f": "p", "\u0440": "r", "\u0441": "s", "\u0442": "t", "\u0443": "u", "\u0444": "f", "\u0445": "kh", "\u0446": "ts",
  "\u0447": "ch", "\u0448": "sh", "\u0449": "shch", "\u044a": "", "\u044b": "y", "\u044c": "", "\u044d": "e", "\u044e": "yu",
  "\u044f": "ya", "\u0456": "i", "\u0457": "yi", "\u0454": "ye", "\u0491": "g", "\u045e": "u",
};
// Serbian / Macedonian Latin alphabets (official, letter by letter)
const CYR_SR = {
  "\u0430": "a", "\u0431": "b", "\u0432": "v", "\u0433": "g", "\u0434": "d", "\u0452": "\u0111", "\u0435": "e", "\u0436": "\u017e",
  "\u0437": "z", "\u0438": "i", "\u0458": "j", "\u043a": "k", "\u043b": "l", "\u0459": "lj", "\u043c": "m", "\u043d": "n",
  "\u045a": "nj", "\u043e": "o", "\u043f": "p", "\u0440": "r", "\u0441": "s", "\u0442": "t", "\u045b": "\u0107", "\u0443": "u",
  "\u0444": "f", "\u0445": "h", "\u0446": "c", "\u0447": "\u010d", "\u045f": "d\u017e", "\u0448": "\u0161",
  "\u0453": "gj", "\u045c": "kj", "\u0455": "dz",
};
const isSerbian = (s) => /[\u0452\u0458\u0459\u045a\u045b\u045f\u0453\u045c\u0455]/i.test(s);
const isUkrainian = (s) => /[\u0456\u0457\u0454\u0491]/i.test(s);
const isBulgarian = (s) => /\u044a(?=\p{L})/iu.test(s);   // hard sign inside a word: Bulgarian vowel "a"

function cyr(s) {
  const lower = s.toLowerCase();
  const sr = isSerbian(lower), uk = isUkrainian(lower), bg = !sr && !uk && isBulgarian(lower);
  let out = "";
  for (const ch of s) {
    const lo = ch.toLowerCase();
    let t;
    if (sr && CYR_SR[lo] != null) t = CYR_SR[lo];
    else if (bg && lo === "\u044a") t = "a";
    else if (bg && lo === "\u0449") t = "sht";
    else if (bg && lo === "\u0445") t = "h";
    else if (uk && lo === "\u0433") t = "h";
    else if (uk && lo === "\u0438") t = "y";
    else if (uk && lo === "\u0445") t = "kh";
    else t = CYR[lo];
    if (t == null) { out += ch; continue; }
    out += ch !== lo && t ? t[0].toUpperCase() + t.slice(1) : t;
  }
  return out;
}

const GR = {
  "\u03b1": "a", "\u03b2": "v", "\u03b3": "g", "\u03b4": "d", "\u03b5": "e", "\u03b6": "z", "\u03b7": "i", "\u03b8": "th",
  "\u03b9": "i", "\u03ba": "k", "\u03bb": "l", "\u03bc": "m", "\u03bd": "n", "\u03be": "x", "\u03bf": "o", "\u03c0": "p",
  "\u03c1": "r", "\u03c3": "s", "\u03c2": "s", "\u03c4": "t", "\u03c5": "y", "\u03c6": "f", "\u03c7": "ch", "\u03c8": "ps",
  "\u03c9": "o",
};
const GR2 = { "\u03bf\u03c5": "ou", "\u03b1\u03b9": "ai", "\u03b5\u03b9": "ei", "\u03bf\u03b9": "oi", "\u03b3\u03b3": "ng",
  "\u03b3\u03ba": "gk", "\u03bc\u03c0": "mp", "\u03bd\u03c4": "nt", "\u03b1\u03c5": "av", "\u03b5\u03c5": "ev" };
function greek(s) {
  const src = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let out = "";
  for (let i = 0; i < src.length; i++) {
    const ch = src[i], lo = ch.toLowerCase(), up = ch !== lo;
    const pair = (lo + (src[i + 1] || "").toLowerCase());
    let t;
    if (GR2[pair]) {
      t = GR2[pair];
      const wordStart = i === 0 || !/\p{L}/u.test(src[i - 1]);
      if (wordStart && (pair === "\u03bc\u03c0" || pair === "\u03bd\u03c4" || pair === "\u03b3\u03ba")) t = { "\u03bc\u03c0": "b", "\u03bd\u03c4": "d", "\u03b3\u03ba": "g" }[pair];
      i++;
    } else t = GR[lo];
    if (t == null) { out += ch; continue; }
    out += up ? t[0].toUpperCase() + t.slice(1) : t;
  }
  return out;
}

// Georgian: national romanisation (2002), no apostrophes
const KA = ["a", "b", "g", "d", "e", "v", "z", "t", "i", "k", "l", "m", "n", "o", "p", "zh", "r", "s", "t", "u", "p", "k",
  "gh", "q", "sh", "ch", "ts", "dz", "ts", "ch", "kh", "j", "h"];   // U+10D0 .. U+10F0
function georgian(s) {
  let out = "", first = true;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c >= 0x10d0 && c <= 0x10f0) { const t = KA[c - 0x10d0]; out += first ? t[0].toUpperCase() + t.slice(1) : t; first = false; }
    else { out += ch; first = !/\p{L}/u.test(ch); }
  }
  return out;
}

// Armenian (BGN/PCGN, simplified)
const HY = { "\u0561": "a", "\u0562": "b", "\u0563": "g", "\u0564": "d", "\u0565": "e", "\u0566": "z", "\u0567": "e", "\u0568": "y",
  "\u0569": "t", "\u056a": "zh", "\u056b": "i", "\u056c": "l", "\u056d": "kh", "\u056e": "ts", "\u056f": "k", "\u0570": "h",
  "\u0571": "dz", "\u0572": "gh", "\u0573": "ch", "\u0574": "m", "\u0575": "y", "\u0576": "n", "\u0577": "sh", "\u0578": "o",
  "\u0579": "ch", "\u057a": "p", "\u057b": "j", "\u057c": "r", "\u057d": "s", "\u057e": "v", "\u057f": "t", "\u0580": "r",
  "\u0581": "ts", "\u0582": "", "\u0583": "p", "\u0584": "k", "\u0587": "ev", "\u0585": "o", "\u0586": "f" };
function armenian(s) {
  const src = s;
  let out = "";
  for (let i = 0; i < src.length; i++) {
    const ch = src[i], lo = ch.toLowerCase(), up = ch !== lo;
    const wordStart = i === 0 || !/\p{L}/u.test(src[i - 1]);
    let t;
    if (lo === "\u0578" && (src[i + 1] || "") === "\u0582") { t = "u"; i++; }
    else if (lo === "\u0565" && wordStart) t = "ye";
    else if (lo === "\u0578" && wordStart) t = "vo";
    else t = HY[lo];
    if (t == null) { out += ch; continue; }
    out += up && t ? t[0].toUpperCase() + t.slice(1) : t;
  }
  return out;
}

// Hangul: Revised Romanization, syllable by syllable (no sound-change rules)
const HI = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const HV = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const HF = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
function hangul(s) {
  let out = "", first = true;
  for (const ch of s) {
    const c = ch.codePointAt(0) - 0xac00;
    if (c >= 0 && c < 11172) {
      const t = HI[Math.floor(c / 588)] + HV[Math.floor((c % 588) / 28)] + HF[c % 28];
      out += first ? t[0].toUpperCase() + t.slice(1) : t; first = false;
    } else { out += ch; first = !/\p{L}/u.test(ch); }
  }
  return out;
}

// Kana (hiragana is folded to katakana): modified Hepburn
const KANA = {
  "\u30a2": "a", "\u30a4": "i", "\u30a6": "u", "\u30a8": "e", "\u30aa": "o", "\u30ab": "ka", "\u30ad": "ki", "\u30af": "ku", "\u30b1": "ke", "\u30b3": "ko",
  "\u30ac": "ga", "\u30ae": "gi", "\u30b0": "gu", "\u30b2": "ge", "\u30b4": "go", "\u30b5": "sa", "\u30b7": "shi", "\u30b9": "su", "\u30bb": "se", "\u30bd": "so",
  "\u30b6": "za", "\u30b8": "ji", "\u30ba": "zu", "\u30bc": "ze", "\u30be": "zo", "\u30bf": "ta", "\u30c1": "chi", "\u30c4": "tsu", "\u30c6": "te", "\u30c8": "to",
  "\u30c0": "da", "\u30c2": "ji", "\u30c5": "zu", "\u30c7": "de", "\u30c9": "do", "\u30ca": "na", "\u30cb": "ni", "\u30cc": "nu", "\u30cd": "ne", "\u30ce": "no",
  "\u30cf": "ha", "\u30d2": "hi", "\u30d5": "fu", "\u30d8": "he", "\u30db": "ho", "\u30d0": "ba", "\u30d3": "bi", "\u30d6": "bu", "\u30d9": "be", "\u30dc": "bo",
  "\u30d1": "pa", "\u30d4": "pi", "\u30d7": "pu", "\u30da": "pe", "\u30dd": "po", "\u30de": "ma", "\u30df": "mi", "\u30e0": "mu", "\u30e1": "me", "\u30e2": "mo",
  "\u30e4": "ya", "\u30e6": "yu", "\u30e8": "yo", "\u30e9": "ra", "\u30ea": "ri", "\u30eb": "ru", "\u30ec": "re", "\u30ed": "ro", "\u30ef": "wa", "\u30f2": "o",
  "\u30f3": "n", "\u30f4": "vu", "\u30a1": "a", "\u30a3": "i", "\u30a5": "u", "\u30a7": "e", "\u30a9": "o",
};
const SMALL_Y = { "\u30e3": "a", "\u30e5": "u", "\u30e7": "o" };
const isKanaOnly = (s) => /^[\u3041-\u3096\u30a1-\u30fa\u30fc\u30fb\s\-]+$/.test(s);
function kana(s) {
  const k = [...s].map((ch) => { const c = ch.codePointAt(0); return c >= 0x3041 && c <= 0x3096 ? String.fromCodePoint(c + 0x60) : ch; });
  let out = "", dbl = false;
  for (let i = 0; i < k.length; i++) {
    const ch = k[i];
    if (ch === "\u30c3") { dbl = true; continue; }                       // small tsu: double the next consonant
    if (ch === "\u30fc") { out += out.slice(-1); continue; }            // long vowel mark
    if (ch === "\u30fb") { out += " "; continue; }
    let t = KANA[ch];
    if (t == null) { out += ch; continue; }
    if (SMALL_Y[k[i + 1]]) { const y = SMALL_Y[k[++i]]; t = /^(shi|chi|ji)$/.test(t) ? t.slice(0, -1) + y : t.slice(0, -1) + "y" + y; }
    if (dbl) { t = (t.startsWith("ch") ? "t" : t[0]) + t; dbl = false; }
    out += t;
  }
  return out.replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase());
}

/* the generic "pass" word of the transliterated name, in English: "Pereval Dzhogul" -> "Dzhogul Pass",
   "Jvris Ugheltekhili" -> "Jvris Pass". Only words that always mean a road pass. */
const PASS_WORDS = /^(pereval|perevel|ugheltekhili|lerrnants|lernants)$/i;
function englishWords(t) {
  const w = t.split(" ");
  if (w.length < 2) return t;
  if (PASS_WORDS.test(w[0])) return w.slice(1).join(" ") + " Pass";
  if (PASS_WORDS.test(w[w.length - 1])) return w.slice(0, -1).join(" ") + " Pass";
  return t;
}

/* transliterate a whole string, script by script; null when a letter is left that we cannot read */
export function transliterate(s) {
  let t = String(s || "");
  if (/[\u0400-\u04ff]/.test(t)) t = cyr(t);
  if (/[\u0370-\u03ff\u1f00-\u1fff]/.test(t)) t = greek(t);
  if (/[\u10d0-\u10f0]/.test(t)) t = georgian(t);
  if (/[\u0531-\u0587]/.test(t)) t = armenian(t);
  if (/[\uac00-\ud7a3]/.test(t)) t = hangul(t);
  if (isKanaOnly(t) && hasNonLatin(t)) t = kana(t);
  t = englishWords(t.replace(/\s+/g, " ").trim());
  return t && !hasNonLatin(t) ? t : null;
}

const ROMAN_KEY = /^name:[a-z]{2,3}(-latn(-[a-z]+)?|_rm|_pinyin|-latn-pinyin)$/i;

/* tags -> Latin name (or null). Latin names come back untouched. */
export function latinName(tags) {
  const t = tags || {}, n = t.name;
  if (!n) return null;
  if (!hasNonLatin(n)) return n;
  const ok = (v) => v && hasLetter(v) && !hasNonLatin(v) ? String(v).trim() : null;
  let r = ok(t["name:en"]) || latinPart(n) || ok(t.int_name);
  if (r) return r;
  for (const k of Object.keys(t)) if (ROMAN_KEY.test(k) && ok(t[k])) return ok(t[k]);
  r = ok(t["name:latin"]) || ok(t["name:it"]) || ok(t["name:fr"]) || ok(t["name:de"]) || ok(t["name:es"]);
  return r || transliterate(n);
}
