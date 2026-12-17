/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * What the deterministic checks know about each language: its script, letters that do not belong
 * to it (often a sign of the wrong keyboard or of another language left in), letters a longer
 * text is expected to have, and a few short function words that show a sentence was not translated.
 *
 * Kept deliberately short and certain. A language that is not listed here is simply not checked
 * for that rule: no flag is better than a wrong one. Zazaki's alphabet is not listed because its
 * spelling conventions differ between writers; native speakers should add it.
 */

export interface LanguageRules {
  script: "Latn" | "Arab";
  /** Letters that are not letters of this language, with the language they usually come from. */
  foreign?: { letters: string; from: string };
  /** A text of at least `minLetters` letters is expected to contain one of these. */
  expected?: { letters: string; minLetters: number };
  /** Short words that are almost never part of a translation into another language. */
  stopwords?: string[];
}

export const LANGUAGE_RULES: Record<string, LanguageRules> = {
  // Kurmanji (Hawar alphabet): no ğ, ı, ö, ü; long texts nearly always have ê, î or û.
  "ku-kurmanji": { script: "Latn", foreign: { letters: "ğıöüâĞÖÜİ", from: "tr" }, expected: { letters: "êîûÊÎÛ", minLetters: 40 } },
  "ku-sorani": { script: "Arab", foreign: { letters: "كيىةأإ", from: "ar" } },
  "ku-zazaki": { script: "Latn" },
  tr: { script: "Latn", foreign: { letters: "êqwxÊQWX", from: "ku-kurmanji" }, stopwords: ["ve", "bir", "bu", "için", "ile", "çok", "ama", "değil", "gibi", "daha", "olan", "şu", "da", "de", "mi", "ki"] },
  en: { script: "Latn", foreign: { letters: "ğışêîûĞŞÊÎÛ", from: "tr" }, stopwords: ["the", "and", "of", "is", "are", "with", "for", "this", "that", "was", "were", "have", "has", "from", "they", "she", "he", "it"] },
  ar: { script: "Arab", foreign: { letters: "ڕڵۆێەڤ", from: "ku-sorani" } },
  fa: { script: "Arab", foreign: { letters: "ڕڵۆێەڤكي", from: "ku-sorani" } },
};

export const rulesFor = (language: string): LanguageRules | undefined => LANGUAGE_RULES[language];

/** Words that look the same in two languages and are real words in both (never "left untranslated"). */
const SHARED_WORDS: Record<string, string[]> = {
  "ku-kurmanji": ["de", "ki", "da", "ne", "bi", "an", "ji"],
  "ku-zazaki": ["de", "ki", "da", "ne", "bi", "ve"],
};
export const sharedWords = (language: string): string[] => SHARED_WORDS[language] ?? [];

/**
 * The normal band of target length ÷ source length (characters) for a language pair, used until the
 * project has enough approved segments to learn its own band (checks.ts). Rough starting values:
 * a sentence far outside the band is often a dropped or doubled part, never proof of one.
 */
const LENGTH_BANDS: Record<string, [number, number]> = {
  "en>ku-kurmanji": [0.75, 1.8],
  "tr>ku-kurmanji": [0.7, 1.7],
  "tr>ku-sorani": [0.6, 1.6],
  "en>ku-sorani": [0.6, 1.6],
  "en>tr": [0.75, 1.6],
};
export const DEFAULT_LENGTH_BAND: [number, number] = [0.5, 2.0];

export function lengthBand(source: string, target: string): [number, number] {
  return LENGTH_BANDS[`${source}>${target}`] ?? DEFAULT_LENGTH_BAND;
}
