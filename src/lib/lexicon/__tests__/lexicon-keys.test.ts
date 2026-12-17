/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { findWord, lexicon, lexiconKey, lookupWord } from "@/lib/lexicon/lexicon";

/** What an Arabic keyboard types for the Persian/Kurdish yeh and kaf. */
const toArabicKeyboard = (word: string) => word.replace(/ی/g, "ي").replace(/ک/g, "ك");
/** What a Persian or Kurdish keyboard types for the Arabic yeh and kaf. */
const toPersianKeyboard = (word: string) => word.replace(/ي/g, "ی").replace(/ك/g, "ک");

describe("lexicon keys: keyboards and case", () => {
  it("finds every Sorani and Persian word when it is typed on an Arabic keyboard", () => {
    let checked = 0;
    for (const language of ["ku-sorani", "fa"]) {
      for (const concept of lexicon.concepts) {
        const word = concept.words[language];
        if (!word || toArabicKeyboard(word) === word) continue;
        checked++;
        expect(lookupWord(toArabicKeyboard(word), language)?.id, `${language} ${word}`).toBe(concept.id);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("finds every Arabic word when it is typed on a Persian or Kurdish keyboard", () => {
    let checked = 0;
    for (const concept of lexicon.concepts) {
      const word = concept.words.ar;
      if (!word || toPersianKeyboard(word) === word) continue;
      checked++;
      expect(lookupWord(toPersianKeyboard(word), "ar")?.id, word).toBe(concept.id);
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("ignores kashida and vowel marks inside Arabic-script words", () => {
    const cat = lookupWord("پشیلە", "ku-sorani");
    expect(cat).toBeDefined();
    expect(lookupWord("پشـیلە", "ku-sorani")?.id).toBe(cat!.id);
    expect(lookupWord("پَشیلە", "ku-sorani")?.id).toBe(cat!.id);
  });

  it("keeps Sorani he (ه) and e (ە) apart, so no wrong word is taught", () => {
    expect(lookupWord("پشیلە", "ku-sorani")).toBeDefined();
    expect(lookupWord("پشیله", "ku-sorani")).toBeUndefined();
    expect(lexiconKey("ه", "ku-sorani")).not.toBe(lexiconKey("ە", "ku-sorani"));
  });

  it("finds words with endings when typed on an Arabic keyboard", () => {
    expect(findWord(toArabicKeyboard("پشیلەکە"), "ku-sorani")?.id).toBe(lookupWord("پشیلە", "ku-sorani")?.id);
  });

  it("lowercases by the language, not by the phone's language", () => {
    // Kurmanji has no dotless ı: capital I is a plain i.
    expect(lexiconKey("PISIK", "ku-kurmanji")).toBe("pisik");
    expect(lookupWord("PISÎK", "ku-kurmanji")?.id).toBe(lookupWord("pisîk", "ku-kurmanji")?.id);
    // Zazaki uses the Turkish pairs I/ı and İ/i.
    expect(lexiconKey("ÇIM", "ku-zazaki")).toBe("çım");
    expect(lexiconKey("İSOT", "ku-zazaki")).toBe("isot");
  });

  it("is stable when applied twice", () => {
    for (const language of ["ku-kurmanji", "ku-sorani", "ku-zazaki", "ar", "fa"]) {
      for (const concept of lexicon.concepts) {
        const word = concept.words[language];
        if (word) expect(lexiconKey(lexiconKey(word, language), language)).toBe(lexiconKey(word, language));
      }
    }
  });
});
