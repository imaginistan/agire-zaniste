/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getBook, libraryLanguages, listBooks } from "@/content/library";
import { tokenize } from "@/engine/reader";
import { cleanToken, findWord } from "@/lib/lexicon/lexicon";

describe("finding words in running text", () => {
  it("finds inflected words in every dictionary language", () => {
    const cases: [string, string, string][] = [
      ["pisîkê", "ku-kurmanji", "cat"],
      ["stêrkekê", "ku-kurmanji", "star"],
      ["«Stêrk", "ku-kurmanji", "star"],
      ["تۆوەکە", "ku-sorani", "seed"],
      ["نەمامەکە", "ku-sorani", "sprout"],
      ["pisîngî", "ku-zazaki", "cat"],
      ["القطة", "ar", "cat"],
      ["والشمس", "ar", "sun"],
      ["گربه‌ها", "fa", "cat"],
    ];
    for (const [word, language, id] of cases) expect(findWord(word, language)?.id, `${language} ${word}`).toBe(id);
  });
  it("says 'not known' rather than guessing", () => {
    expect(findWord("dibiriqin", "ku-kurmanji")).toBeUndefined();
    expect(findWord("a", "ku-kurmanji")).toBeUndefined();
    expect(findWord("...", "ku-kurmanji")).toBeUndefined();
    expect(cleanToken("«hesp»,")).toBe("hesp");
  });
});

describe("the living library", () => {
  it("has a valid book for every file, with right-to-left and left-to-right languages", () => {
    const languages = libraryLanguages();
    expect(languages).toEqual(expect.arrayContaining(["ku-kurmanji", "ku-sorani", "ar"]));
    for (const language of languages) {
      const files = readdirSync(path.join(process.cwd(), "content", "library", language)).filter((f) => f.endsWith(".json"));
      expect(listBooks(language)).toHaveLength(files.length);
    }
    expect(getBook("ku-kurmanji", "../lexicon")).toBeNull();
    expect(getBook("ku-kurmanji", "missing-book")).toBeNull();
  });
  it("seed books give the child dictionary words on every page", () => {
    for (const language of libraryLanguages()) {
      for (const summary of listBooks(language)) {
        const book = getBook(language, summary.id)!;
        for (const [i, page] of book.pages.entries()) {
          const words = page.panels.flatMap((p) => tokenize(p.text).filter((t) => t.word));
          const known = words.filter((t) => findWord(t.text, language));
          expect(known.length, `${language}/${book.id} page ${i + 1}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
