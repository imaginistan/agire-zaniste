/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contentIndex } from "@/content/registry";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import {
  cardHasMeanings,
  helperRefs,
  meaningOf,
  missingHelpers,
  originalOf,
  parseRefPath,
  refPath,
  resolveEntryText,
  resolveHelper,
  withTranslation,
  type HelperRef,
} from "@/engine/translation";
import { fillInList, translationCoverage } from "@/engine/translation-coverage";
import { UI_LOCALES } from "@/i18n/config";
import { textHasMeaning } from "@/lib/lexicon/lexicon";

const base = {
  schemaVersion: "1.0",
  id: "demo",
  language: "ku-kurmanji",
  level: 1,
  type: "logic",
  title: "Reng",
  description: "Rengên bingehîn",
  contributor: { name: "T" },
  license: "CC-BY-SA-4.0",
  version: 1,
  createdAt: "2026-11-13",
  needsReview: true,
  rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
  items: [
    { id: "c1", prompt: { text: "sor" }, options: [{ id: "o1", text: "erê" }, { id: "o2", emoji: "🔴" }], correctOptionId: "o1", hint: "🔴 sor", explanation: "Sêv sor e." },
    { id: "c2", prompt: { text: "kesk", emoji: "🟢" }, options: [{ id: "o1", emoji: "🟢" }, { id: "o2", emoji: "🔴" }], correctOptionId: "o1" },
    { id: "c3", prompt: { text: "Kîjan?" }, options: [{ id: "o1", emoji: "🟢" }, { id: "o2", emoji: "🔴" }], correctOptionId: "o2", hint: "Li rengê binêre." },
  ],
};

function lesson(translations?: unknown): Lesson {
  const parsed = parseLesson({ ...base, ...(translations ? { translations } : {}) });
  if (!parsed.ok) throw new Error(parsed.errors.join("; "));
  return parsed.lesson;
}

const withTr = () => lesson({ tr: { title: "Renkler", items: { c1: { hint: "🔴 kırmızı", prompt: "kırmızı", options: { o1: "evet" } } } } });

describe("the translation layer in the lesson schema", () => {
  it("round-trips through the Zod parse unchanged", () => {
    const input = { tr: { title: "Renkler", items: { c1: { hint: "🔴 kırmızı", options: { o1: "evet" } } } } };
    const parsed = lesson(input);
    expect(parsed.translations).toEqual(input);
    expect(parseLesson(JSON.parse(JSON.stringify(parsed)))).toEqual({ ok: true, lesson: parsed });
  });

  it("rejects unknown locales, unknown ids, empty strings, the lesson's own language and missing originals", () => {
    const bad = (translations: unknown) => {
      const r = parseLesson({ ...base, translations });
      return r.ok ? [] : r.errors;
    };
    expect(bad({ de: { title: "Farben" } }).join()).toMatch(/not an interface locale/);
    expect(bad({ "ku-kurmanji": { title: "Reng" } }).join()).toMatch(/own language/);
    expect(bad({ tr: { items: { c9: { hint: "x" } } } }).join()).toMatch(/unknown card id "c9"/);
    expect(bad({ tr: { items: { c1: { options: { o9: "x" } } } } }).join()).toMatch(/unknown option id "o9"/);
    expect(bad({ tr: { items: { c1: { options: { o2: "x" } } } } }).join()).toMatch(/no text to translate/);
    expect(bad({ tr: { items: { c2: { prompt: "x", match: "y" } } } }).join()).toMatch(/no match text to translate/);
    // Help written only in the teacher's interface language is allowed (other interfaces see none).
    expect(bad({ tr: { items: { c2: { hint: "Renge bak." } } } })).toEqual([]);
    expect(bad({ tr: { title: "  " } }).join()).toMatch(/must not be empty/);
    expect(bad({ tr: {} }).join()).toMatch(/empty translation/);
    expect(bad({ tr: { items: { c1: { hnit: "x" } } } }).length).toBeGreaterThan(0);
    expect(bad({ tr: { groups: { g1: "x" } } }).join()).toMatch(/unknown group id/);
  });

  it("is optional: every shipped lesson still validates", () => {
    for (const entry of contentIndex.lessons) {
      const raw = JSON.parse(readFileSync(join(process.cwd(), "content", entry.path), "utf8"));
      expect(parseLesson(raw).ok, entry.path).toBe(true);
    }
  });
});

describe("resolveHelper: interface language, else the labelled original, never a third language", () => {
  it("uses the translation when the interface locale has one", () => {
    expect(resolveHelper(withTr(), "tr", { field: "hint", cardId: "c1" })).toEqual({ text: "🔴 kırmızı", language: "tr", fallback: false });
    expect(resolveHelper(withTr(), "tr", { field: "title" })).toEqual({ text: "Renkler", language: "tr", fallback: false });
  });

  it("falls back to the original, marked as a fallback, when the translation is missing", () => {
    expect(resolveHelper(withTr(), "tr", { field: "description" })).toEqual({ text: "Rengên bingehîn", language: "ku-kurmanji", fallback: true });
    expect(resolveHelper(withTr(), "tr", { field: "hint", cardId: "c3" })).toEqual({ text: "Li rengê binêre.", language: "ku-kurmanji", fallback: true });
    // Another locale's translation is never borrowed: Turkish exists, Arabic does not.
    expect(resolveHelper(withTr(), "ar", { field: "hint", cardId: "c1" })).toEqual({ text: "🔴 sor", language: "ku-kurmanji", fallback: true });
    expect(resolveHelper(withTr(), "en", { field: "title" })?.language).toBe("ku-kurmanji");
  });

  it("shows the original unlabelled when the interface speaks the lesson's language", () => {
    expect(resolveHelper(withTr(), "ku-kurmanji", { field: "hint", cardId: "c1" })).toEqual({ text: "🔴 sor", language: "ku-kurmanji", fallback: false });
  });

  it("returns null when there is no text at all, and uses the displayed original when given", () => {
    expect(resolveHelper(withTr(), "tr", { field: "explanation", cardId: "c2" })).toBeNull();
    const onlyTurkish = lesson({ tr: { items: { c2: { hint: "Renge bak." } } } });
    expect(resolveHelper(onlyTurkish, "tr", { field: "hint", cardId: "c2" })?.text).toBe("Renge bak.");
    expect(resolveHelper(onlyTurkish, "ar", { field: "hint", cardId: "c2" })).toBeNull();
    expect(resolveHelper(withTr(), "ar", { field: "hint", cardId: "c3" }, "لی ڕەنگێ")?.text).toBe("لی ڕەنگێ");
  });

  it("never yields a language outside {interface locale, lesson language} for any locale and any shipped lesson", () => {
    for (const entry of contentIndex.lessons) {
      const parsed = parseLesson(JSON.parse(readFileSync(join(process.cwd(), "content", entry.path), "utf8")));
      if (!parsed.ok) throw new Error(entry.path);
      const l = parsed.lesson;
      const refs: HelperRef[] = [...helperRefs(l), ...l.items.map((c) => ({ field: "prompt" as const, cardId: c.id }))];
      for (const locale of UI_LOCALES)
        for (const ref of refs) {
          const r = resolveHelper(l, locale, ref);
          if (r) expect([locale, l.language], `${entry.path} ${refPath(ref)} ${locale}`).toContain(r.language);
          const m = meaningOf(l, locale, ref);
          if (m) expect(locale).not.toBe(l.language);
        }
    }
  });

  it("meanings of taught text are only real translations", () => {
    expect(meaningOf(withTr(), "tr", { field: "prompt", cardId: "c1" })).toBe("kırmızı");
    expect(meaningOf(withTr(), "tr", { field: "option", cardId: "c1", optionId: "o1" })).toBe("evet");
    expect(meaningOf(withTr(), "ar", { field: "prompt", cardId: "c1" })).toBeUndefined();
    expect(meaningOf(withTr(), "ku-kurmanji", { field: "prompt", cardId: "c1" })).toBeUndefined();
    expect(cardHasMeanings(withTr(), "tr", "c1")).toBe(true);
    expect(cardHasMeanings(withTr(), "tr", "c3")).toBe(false);
    expect(cardHasMeanings(withTr(), "ar", "c1")).toBe(false);
  });

  it("lesson list entries follow the same rule", () => {
    const entry = { language: "ku-kurmanji", title: "Reng", description: "D", translations: { tr: { title: "Renkler" } } };
    expect(resolveEntryText(entry, "tr", "title")).toEqual({ text: "Renkler", language: "tr", fallback: false });
    expect(resolveEntryText(entry, "tr", "description")).toEqual({ text: "D", language: "ku-kurmanji", fallback: true });
    expect(resolveEntryText(entry, "fa", "title")).toEqual({ text: "Reng", language: "ku-kurmanji", fallback: true });
    expect(resolveEntryText(entry, "ku-kurmanji", "title").fallback).toBe(false);
  });
});

describe("paths into the layer", () => {
  it("refPath and parseRefPath are inverse, and withTranslation writes what originalOf reads beside", () => {
    const refs: HelperRef[] = [
      { field: "title" },
      { field: "group", groupId: "g1" },
      { field: "hint", cardId: "c1" },
      { field: "option", cardId: "c1", optionId: "o1" },
      { field: "storyPage", cardId: "c1", page: 2 },
    ];
    for (const ref of refs) expect(parseRefPath(refPath(ref))).toEqual(ref);
    expect(parseRefPath("items.c1.nonsense")).toBeUndefined();
    const l = withTranslation(lesson(), "fa", { field: "hint", cardId: "c1" }, "🔴 قرمز");
    expect(parseLesson(l).ok).toBe(true);
    expect(resolveHelper(l, "fa", { field: "hint", cardId: "c1" })?.text).toBe("🔴 قرمز");
    expect(originalOf(l, { field: "hint", cardId: "c1" })).toBe("🔴 sor");
    expect(lesson().translations).toBeUndefined();
  });
});

describe("translation coverage", () => {
  it("counts full, partial and missing helper text per pair and finds unclear items", () => {
    const none = lesson();
    const full = withTranslation(
      withTranslation(withTranslation(withTranslation(withTranslation(lesson(), "tr", { field: "title" }, "a"), "tr", { field: "description" }, "b"), "tr", { field: "hint", cardId: "c1" }, "c"), "tr", { field: "explanation", cardId: "c1" }, "d"),
      "tr",
      { field: "hint", cardId: "c3" },
      "e",
    );
    const partial = { ...withTr(), id: "p" };
    const cells = translationCoverage([none, { ...full, id: "f" }, partial], ["tr", "ku-kurmanji"], () => false);
    expect(cells.map((c) => c.locale)).toEqual(["tr"]);
    expect(cells[0]).toMatchObject({ lessons: 3, full: 1, partial: 1, none: 1, helperFields: 15, translatedFields: 7 });
    // c1 and c3 have no picture; c1 is explained in "partial" by its translated prompt.
    expect(cells[0].unclear.map((u) => `${u.lessonId}/${u.cardId}`)).toEqual(["demo/c1", "demo/c3", "f/c1", "f/c3", "p/c3"]);
    expect(missingHelpers(none, "ku-kurmanji")).toEqual([]);
  });

  it("uses the lexicon as meaning, per interface language", () => {
    const cells = translationCoverage([lesson()], ["tr", "ku-zazaki"], textHasMeaning);
    // "sor" is in the lexicon for Turkish and Zazaki; "Kîjan?" is not.
    expect(cells.find((c) => c.locale === "tr")!.unclear.map((u) => u.cardId)).toEqual(["c3"]);
  });

  it("lists every missing helper text with its original for native speakers", () => {
    const list = fillInList([withTr()], "tr", () => "content/lessons/x.json");
    expect(Object.keys(list["ku-kurmanji/demo"].fields)).toEqual(["description", "items.c1.explanation", "items.c3.hint"]);
    expect(list["ku-kurmanji/demo"].fields["items.c3.hint"]).toEqual({ original: "Li rengê binêre.", translation: "" });
    expect(fillInList([withTr()], "ku-kurmanji", () => "")).toEqual({});
  });
});
