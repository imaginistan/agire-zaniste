/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The spelling dictionaries the school ships (docs/DECISIONS.md #66): one Hunspell dictionary
 * (an affix file and a word list) per language, made by volunteers (KurdishHunspell) and kept
 * unchanged in content/third-party/kurdish-hunspell, with their licence and NOTICE. They are read
 * lazily, and only when a translation project's target language is listed here and the workbench
 * is open. A language that is not listed has no dictionary and keeps the small offline lexicon.
 *
 * Zazaki is not listed on purpose: with the same reader it accepted only 76 % of the words of the
 * school's own Zazaki texts (below the 80 % bar; numbers in DECISIONS.md #66), so its flag would
 * mostly be noise. Adding a language is one entry here, its files, and a CREDITS.json entry.
 */

export interface SpellingDictionary {
  /** The school's language code the dictionary is for. */
  language: string;
  /** The affix file and the word list, on this school's own address (the same cache as other content files). */
  aff: string;
  dic: string;
  /** The upstream project, its authors and licence, for the credit line the licence asks for. */
  credit: { name: string; author: string; licence: string; url: string };
}

/** The upstream commit the files were copied from; part of the address so a new version is fetched once and kept. */
const VERSION = "88131d6";
const BASE = "/content/third-party/kurdish-hunspell";
const CREDIT = { name: "KurdishHunspell", author: "Sina Ahmadi", licence: "CC BY-SA 4.0", url: "https://github.com/sinaahmadi/KurdishHunspell" } as const;

export const SPELLING_DICTIONARIES: readonly SpellingDictionary[] = [
  { language: "ku-sorani", aff: `${BASE}/ckb/ckb-Arab.aff?v=${VERSION}`, dic: `${BASE}/ckb/ckb-Arab.dic?v=${VERSION}`, credit: CREDIT },
  { language: "ku-kurmanji", aff: `${BASE}/kmr/kmr-Latn.aff?v=${VERSION}`, dic: `${BASE}/kmr/kmr-Latn.dic?v=${VERSION}`, credit: CREDIT },
];

/** The dictionary for a target language, or undefined when the school has none for it. */
export function spellingDictionaryFor(language: string): SpellingDictionary | undefined {
  return SPELLING_DICTIONARIES.find((d) => d.language === language);
}
