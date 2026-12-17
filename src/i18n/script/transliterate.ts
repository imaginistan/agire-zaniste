/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Rule-based script conversion for Kurdish.
 *
 * - Kurmanji: Hawar Latin → Kurdish Arabic script (the Sorani-style alphabet
 *   used for Kurmanji in Badinan). The short vowel "i" is not written in that
 *   orthography and is dropped, as is customary.
 * - Sorani: Kurdish Arabic script → Hawar-style Latin. Sorani writes every vowel
 *   except the short "i" (bizroke), which therefore cannot be restored by rules.
 *
 * Both directions are approximations that must be checked by native speakers;
 * lessons can override any string through `lesson.scriptOverrides`.
 */

const LATIN_CONSONANTS: Record<string, string> = {
  b: "ب", c: "ج", ç: "چ", d: "د", f: "ف", g: "گ", h: "ه", ḧ: "ح", j: "ژ", k: "ک", l: "ل", m: "م", n: "ن",
  p: "پ", q: "ق", r: "ر", s: "س", ş: "ش", t: "ت", v: "ڤ", w: "و", x: "خ", y: "ی", z: "ز",
};
const LATIN_VOWELS: Record<string, string> = { a: "ا", e: "ە", ê: "ێ", î: "ی", o: "ۆ", u: "و", û: "وو", i: "" };
const LATIN_PUNCT: Record<string, string> = { "?": "؟", ",": "،", ";": "؛", "%": "٪" };

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

export type NumeralSystem = "latn" | "arab" | "arabext";

/** Converts ASCII digits to the numeral system used by a script/language. */
export function formatDigits(text: string, system: NumeralSystem): string {
  if (system === "latn") return text;
  const digits = system === "arab" ? ARABIC_INDIC : PERSIAN;
  return text.replace(/[0-9]/g, (d) => digits[Number(d)]);
}

/** Converts Arabic-Indic / Persian digits back to ASCII (for parsing). */
export function toAsciiDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d))).replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)));
}

function kurmanjiWordToArabic(word: string): string {
  const lower = word.toLocaleLowerCase("ku");
  let out = "";
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    const atStart = i === 0;
    // "rr" and word-initial "r" are the trilled r (ڕ).
    if (ch === "r" && (lower[i + 1] === "r" || atStart)) {
      out += "ڕ";
      if (lower[i + 1] === "r") i++;
      continue;
    }
    if (ch in LATIN_VOWELS) {
      const letter = LATIN_VOWELS[ch];
      if (atStart) {
        // A word never starts with a bare vowel letter: it carries a hamza seat (ئ).
        out += "ئ" + letter;
      } else {
        out += letter;
      }
      continue;
    }
    if (ch in LATIN_CONSONANTS) {
      out += LATIN_CONSONANTS[ch];
      continue;
    }
    if (ch === "'" || ch === "’") continue;
    out += ch;
  }
  return out;
}

/** Kurmanji Latin → Kurdish Arabic script. Keeps spaces, emoji and punctuation (mapped to Arabic forms). */
export function kurmanjiLatinToArabic(text: string): string {
  return text
    .replace(/[A-Za-zÇçŞşÊêÎîÛûḦḧ'’]+/g, (word) => kurmanjiWordToArabic(word))
    .replace(/[?,;%]/g, (p) => LATIN_PUNCT[p] ?? p)
    .replace(/[“”"]/g, (() => {
      // Straight quotes alternate open/close; curly quotes say which they are.
      let open = false;
      return (q: string) => {
        open = q === "“" ? true : q === "”" ? false : !open;
        return open ? "«" : "»";
      };
    })());
}

const ARABIC_TO_LATIN: Record<string, string> = {
  ا: "a", ب: "b", پ: "p", ت: "t", ج: "c", چ: "ç", ح: "ḧ", خ: "x", د: "d", ر: "r", ڕ: "rr", ز: "z", ژ: "j",
  س: "s", ش: "ş", ع: "'", غ: "x", ف: "f", ڤ: "v", ق: "q", ک: "k", ك: "k", گ: "g", ل: "l", ڵ: "ll", م: "m",
  ن: "n", ه: "h", ھ: "h", ە: "e", ۆ: "o", ێ: "ê", ة: "e", آ: "a", أ: "a", إ: "î",
};
const ARABIC_PUNCT: Record<string, string> = { "؟": "?", "،": ",", "؛": ";", "٪": "%", "«": "“", "»": "”" };
const ARABIC_LETTER = /[ؠ-يٱ-ە]/;

function isArabicLetter(ch: string | undefined): boolean {
  return !!ch && ARABIC_LETTER.test(ch);
}

const SORANI_VOWEL_LETTERS = /[اەۆێ]/;

function soraniWordToLatin(word: string): string {
  const chars = Array.from(word.replace(/\u200C/g, ""));
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const prev = chars[i - 1];
    const next = chars[i + 1];
    if (ch === "ئ") continue; // hamza seat: no sound of its own
    if (ch === "ڕ" && i === 0) {
      out += "r"; // word-initial r is always trilled; Latin writes a single r
      continue;
    }
    if (ch === "و") {
      if (next === "و") {
        out += "û";
        i++;
      } else if (prev === "ئ") out += "u";
      else if (prev === undefined || SORANI_VOWEL_LETTERS.test(prev) || (next !== undefined && SORANI_VOWEL_LETTERS.test(next))) out += "w";
      else out += "u";
      continue;
    }
    if (ch === "ی" || ch === "ي" || ch === "ى") {
      if (prev === "ئ") out += "î";
      else if (prev === undefined || SORANI_VOWEL_LETTERS.test(prev) || (next !== undefined && /[اەۆێو]/.test(next))) out += "y";
      else out += "î";
      continue;
    }
    out += ARABIC_TO_LATIN[ch] ?? ch;
  }
  return out;
}

/** Sorani Kurdish Arabic script → Latin. */
export function soraniArabicToLatin(text: string): string {
  const words = text.replace(/[ؠ-ۿ‌]+/g, (word) => (isArabicLetter(Array.from(word)[0]) ? soraniWordToLatin(word) : word));
  return toAsciiDigits(words).replace(/[؟،؛٪«»]/g, (p) => ARABIC_PUNCT[p] ?? p);
}

export type Transliterator = "kmr-latn-arab" | "ckb-arab-latn";

export function transliterate(text: string, transliterator: Transliterator): string {
  return transliterator === "kmr-latn-arab" ? kurmanjiLatinToArabic(text) : soraniArabicToLatin(text);
}
