/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { LEXICON_LANGUAGES, categoriesFor, emojiForWord, findWord, lessonFromLexicon, lexicon, lookupWord, meaningIn, needsExpert, textHasMeaning } from "@/lib/lexicon/lexicon";
import { languages } from "@/content/registry";
import { parseStructuredLesson } from "@/lib/llm/structured-parser";

const base = { level: 1 as const, today: "2026-11-01" };

describe("offline lexicon", () => {
  it("finds words in all three varieties, tolerant of case and spaces", () => {
    expect(emojiForWord(" Sor ", "ku-kurmanji")).toBe("🔴");
    expect(lookupWord("سوور", "ku-sorani")?.id).toBe("red");
    expect(lookupWord("pisîng", "ku-zazaki")?.id).toBe("cat");
    expect(emojiForWord("sor", "ku-sorani")).toBeUndefined();
  });
  it("offers categories per language", () => {
    const kmr = categoriesFor("ku-kurmanji").map((c) => c.id);
    expect(kmr).toEqual(expect.arrayContaining(["colours", "numbers", "animals", "food", "nature"]));
    expect(categoriesFor("ku-sorani").find((c) => c.id === "colours")?.label).toBe("ڕەنگەکان");
  });
  it("builds valid vocabulary, memory, sort and song lessons with no network", () => {
    for (const language of ["ku-kurmanji", "ku-sorani", "ku-zazaki"]) {
      for (const type of ["vocabulary", "memory", "song"] as const) {
        const r = lessonFromLexicon({ ...base, language, type, categories: ["colours"] });
        expect(r.ok, `${language} ${type}`).toBe(true);
      }
      const sort = lessonFromLexicon({ ...base, language, type: "sort", categories: ["animals", "food"] });
      expect(sort.ok).toBe(true);
      if (sort.ok) expect(sort.lesson.groups).toHaveLength(2);
    }
    const a = lessonFromLexicon({ ...base, language: "ku-kurmanji", type: "vocabulary", categories: ["numbers"] });
    const b = lessonFromLexicon({ ...base, language: "ku-kurmanji", type: "vocabulary", categories: ["numbers"] });
    expect(a).toEqual(b);
  });
  it("adds pictures to structured input the teacher typed without emoji", () => {
    const r = parseStructuredLesson({ ...base, language: "ku-kurmanji", type: "memory", text: "Heywan\npisîk = 🐱\nkûçik =\nhesp" });
    expect(r.ok).toBe(true);
    const song = parseStructuredLesson({ ...base, language: "ku-kurmanji", type: "song", text: "Reng\nsor\nkesk\nşîn" });
    expect(song.ok && song.lesson.items.map((c) => c.prompt.emoji)).toEqual(["🔴", "🟢", "🔵"]);
  });
  it("offers science and AI vocabulary in all three varieties, tied to their subjects", () => {
    for (const language of ["ku-kurmanji", "ku-sorani", "ku-zazaki"]) {
      const ids = categoriesFor(language).map((c) => c.id);
      expect(ids, language).toEqual(expect.arrayContaining(["matter", "energy", "life", "ai"]));
    }
    const subjects = { matter: "chemistry", energy: "physics", life: "biology", ai: "ai" } as const;
    for (const [category, subject] of Object.entries(subjects)) {
      const r = lessonFromLexicon({ ...base, language: "ku-kurmanji", type: "memory", categories: [category] });
      expect(r.ok && r.lesson.subject, category).toBe(subject);
    }
    const sort = lessonFromLexicon({ ...base, language: "ku-sorani", type: "sort", categories: ["life", "ai"] });
    expect(sort.ok).toBe(true);
  });
  it("flags draft technical terms instead of presenting them as settled", () => {
    const flagged = lexicon.concepts.filter((c) => c.needsExpert?.length);
    expect(flagged.length).toBeGreaterThan(0);
    for (const c of flagged) for (const lang of c.needsExpert!) expect(c.words[lang], `${c.id} ${lang}`).toBeTruthy();
    expect(needsExpert(lookupWord("dane", "ku-kurmanji")!, "ku-kurmanji")).toBe(true);
    expect(needsExpert(lookupWord("robot", "ku-kurmanji")!, "ku-kurmanji")).toBe(false);
  });
});

describe("Turkish and English are learnable words, and meanings never use a third language", () => {
  it("every learnable language has words in the lexicon, Turkish and English included", () => {
    for (const l of languages) expect(LEXICON_LANGUAGES, l.code).toContain(l.code);
    expect(lookupWord("Kırmızı", "tr")?.id).toBe("red");
    expect(lookupWord("IŞIK", "tr")?.id).toBe("light");
    expect(findWord("kediler", "tr")?.id).toBe("cat");
    expect(findWord("cats", "en")?.id).toBe("cat");
    expect(lookupWord("red", "en")?.id).toBe("red");
  });

  it("the meaning is the word in the interface language, or nothing", () => {
    const red = lookupWord("sor", "ku-kurmanji")!;
    expect(meaningIn(red, "tr", "ku-kurmanji")).toBe("kırmızı");
    expect(meaningIn(red, "ku-kurmanji", "tr")).toBe("sor");
    expect(meaningIn(red, "ku-kurmanji", "ku-kurmanji")).toBeUndefined();
    // Zazaki has no word for "orange" yet: no English stands in for it.
    const orange = lexicon.concepts.find((c) => c.id === "orange")!;
    expect(orange.words["ku-zazaki"]).toBeUndefined();
    expect(meaningIn(orange, "ku-zazaki", "ku-kurmanji")).toBeUndefined();
    expect(textHasMeaning("Sêv sor e", "ku-kurmanji", "ar")).toBe(true);
    expect(textHasMeaning("Kîjan?", "ku-kurmanji", "ar")).toBe(false);
  });

  it("category names are never borrowed from another language", () => {
    expect(categoriesFor("tr").find((c) => c.id === "colours")?.label).toBeUndefined();
    const r = lessonFromLexicon({ ...base, language: "tr", type: "vocabulary", categories: ["colours"] });
    expect(r.ok).toBe(true);
    // Without a Turkish category name, the title is made of the lesson's own Turkish words.
    if (r.ok) expect(r.lesson.items.some((c) => r.lesson.title.includes(c.prompt.text!))).toBe(true);
  });

  it("puts the category name in the teacher's interface language into the translation layer", () => {
    const r = lessonFromLexicon({ ...base, language: "ku-kurmanji", type: "sort", categories: ["animals", "food"], uiLocale: "ku-sorani" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.title).toBe("Heywan · Xwarin û fêkî");
    expect(r.lesson.translations?.["ku-sorani"]?.title).toBe("ئاژەڵەکان · خواردن و میوە");
    expect(r.lesson.translations?.["ku-sorani"]?.groups).toEqual({ animals: "ئاژەڵەکان", food: "خواردن و میوە" });
    const tr = lessonFromLexicon({ ...base, language: "ku-kurmanji", type: "vocabulary", categories: ["animals"], uiLocale: "tr" });
    expect(tr.ok && tr.lesson.translations).toBeUndefined();
  });
});
