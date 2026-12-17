/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * "Words the checker does not know", behind a small interface so the source of knowledge can
 * change without touching the checks:
 *
 *  - today the offline lexicon (src/lib/lexicon) answers. It knows a few thousand words, so it is a
 *    *partial* checker: it only speaks about short items whose every source word it knows (a
 *    vocabulary card, a title), never about running prose, where nearly every word would be
 *    "unknown" and the flag would be noise;
 *  - a spelling dictionary (a Hunspell dictionary, see spelling.ts) is a *full* checker: it knows the
 *    whole language and may speak about every sentence. Sorani and Kurmanji have one (docs/DECISIONS.md
 *    #66); a language without one, or one that has not loaded yet, keeps the lexicon checker.
 *
 * Pure: the lookup is given from outside.
 */
import type { LexiconConcept } from "@/content/schema/lexicon.schema";

export interface WordChecker {
  /** "full" knows the language's whole vocabulary (a spelling dictionary); "partial" knows some words. */
  coverage: "full" | "partial";
  /** Whether the checker has words for this language at all. */
  covers: (language: string) => boolean;
  /** Whether the word is a word of the language (any ending, any case). */
  known: (word: string, language: string) => boolean;
}

/** A partial checker flags a short item when at least this share of its words are unknown. */
export const PARTIAL_UNKNOWN_SHARE = 0.5;
/** A partial checker only speaks about items of at most this many words. */
export const PARTIAL_MAX_WORDS = 4;
/** A full checker flags a sentence with at least this many unknown words. */
export const FULL_MIN_UNKNOWN = 1;

/** What the offline lexicon offers: a lookup by word and the languages it has words for. */
export interface LexiconLookup {
  find: (word: string, language: string) => LexiconConcept | undefined;
  languages: readonly string[];
}

/** The offline lexicon as a (partial) word checker. */
export function lexiconWordChecker(lookup: LexiconLookup): WordChecker {
  return {
    coverage: "partial",
    covers: (language) => lookup.languages.includes(language),
    known: (word, language) => lookup.find(word, language) !== undefined,
  };
}
