/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { hasLightArt, lightArtFor } from "@/components/art/light-art";
import { keycapOf } from "@/components/art/light/keycap-of";
import { getLanguage } from "@/content/registry";
import { LOCALE_META, type UiLocale } from "@/i18n/config";
import { formatDigits } from "@/i18n/script/transliterate";
import { lexicon } from "@/lib/lexicon/lexicon";

/** What the poster needs to know about one word: its text, its light picture (if any) and its emoji key. */
export interface PosterWord {
  text: string;
  /** Name of the light picture of the word (null when the word has none, or is a number keycap). */
  art: string | null;
  /** The digit of a number keycap, written in the numerals of the poster's language (null otherwise). */
  digit: string | null;
  /** The emoji the lexicon keys the picture by; never drawn, only a key. */
  emoji: string;
}

/** Digits follow the poster language's numerals when it is also an interface language. */
function numeralsOf(language: string): "latn" | "arab" | "arabext" {
  return (LOCALE_META as Record<string, { numerals: "latn" | "arab" | "arabext" }>)[language as UiLocale]?.numerals ?? "latn";
}

/** The words of one language, by concept id, ready for drawing a poster. */
export function posterWordsFor(language: string): Map<string, PosterWord> {
  const out = new Map<string, PosterWord>();
  for (const concept of lexicon.concepts) {
    const text = concept.words[language];
    if (!text) continue;
    const digit = keycapOf(concept.emoji);
    out.set(concept.id, {
      text,
      art: digit === null && hasLightArt(concept.emoji) ? (lightArtFor(concept.emoji)?.name ?? null) : null,
      digit: digit === null ? null : formatDigits(digit, numeralsOf(language)),
      emoji: concept.emoji,
    });
  }
  return out;
}

export function directionOf(language: string): "ltr" | "rtl" {
  return getLanguage(language)?.dir ?? "ltr";
}
