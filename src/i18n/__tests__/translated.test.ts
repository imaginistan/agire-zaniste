/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SAME_AS_ENGLISH_KEY, isTranslated, isTranslatedIn, type Messages } from "@/i18n/messages";
import { UI_LOCALES } from "@/i18n/config";

const english: Messages = {
  "feature.title": "My feature",
  "feature.hint": "Open it",
  "feature.kind.film": "Film",
  "other.title": "Other",
};

describe("isTranslatedIn", () => {
  it("English itself is always translated, for a key and for a prefix", () => {
    expect(isTranslatedIn(english, english, "feature.")).toBe(true);
    expect(isTranslatedIn(english, english, "feature.title")).toBe(true);
  });

  it("a feature is translated only when every key under its prefix differs from English", () => {
    const own: Messages = { "feature.title": "Taybetiya min", "feature.hint": "Veke", "feature.kind.film": "Fîlm", "other.title": "Other" };
    expect(isTranslatedIn(own, english, "feature.")).toBe(true);
    expect(isTranslatedIn(own, english, "other.")).toBe(false);
    expect(isTranslatedIn(own, english, "other.title")).toBe(false);
    expect(isTranslatedIn({ ...own, "feature.hint": "Open it" }, english, "feature.")).toBe(false);
  });

  it("a missing key counts as untranslated", () => {
    const own: Messages = { "feature.title": "Taybetiya min", "feature.kind.film": "Fîlm" };
    expect(isTranslatedIn(own, english, "feature.")).toBe(false);
    expect(isTranslatedIn(own, english, "feature.title")).toBe(true);
  });

  it("a key listed as the same as English counts as translated, and only that key", () => {
    const own: Messages = {
      [SAME_AS_ENGLISH_KEY]: "feature.kind.film, other.nothing",
      "feature.title": "Benim özelliğim",
      "feature.hint": "Aç",
      "feature.kind.film": "Film",
    };
    expect(isTranslatedIn(own, english, "feature.")).toBe(true);
    expect(isTranslatedIn({ ...own, "feature.hint": "Open it" }, english, "feature.")).toBe(false);
  });

  it("a key or prefix that English does not have is not translated anywhere", () => {
    expect(isTranslatedIn(english, english, "missing.")).toBe(false);
    expect(isTranslatedIn(english, english, "missing.key")).toBe(false);
    // "feature" without the dot is a key, not a prefix.
    expect(isTranslatedIn(english, english, "feature")).toBe(false);
  });
});

describe("isTranslated on the real message files", () => {
  const dir = join(process.cwd(), "messages");
  const load = (file: string) => JSON.parse(readFileSync(join(dir, file), "utf8")) as Messages;
  const en = load("en.json");

  it("the three complete languages have the living record; the growing ones have it once their native text is there", () => {
    for (const locale of ["en", "tr", "ku-kurmanji"] as const) expect([locale, isTranslated(locale, "record.")]).toEqual([locale, true]);
    for (const locale of UI_LOCALES.filter((l) => l !== "en" && l !== "tr" && l !== "ku-kurmanji")) {
      // Becomes true by itself once messages/<locale>.json carries the native "record.*" text.
      expect([locale, isTranslated(locale, "record.")]).toEqual([locale, isTranslatedIn(load(`${locale}.json`), en, "record.")]);
    }
  });

  it("Kurmanji has no interface text left in English except names, numbers and symbols it lists", () => {
    const own = load("ku-kurmanji.json");
    const same = (own[SAME_AS_ENGLISH_KEY] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
    const untranslated = Object.keys(en).filter((k) => !k.startsWith("_") && (!(k in own) || own[k] === en[k]) && !same.includes(k));
    expect(untranslated).toEqual([]);
    // What is listed carries no word a speaker would translate: names, units, licence codes, placeholders.
    const names = new Set(["Agirê", "TV", "Çira", "CC", "BY", "SA", "kg"]);
    for (const key of same) {
      const words = en[key].replace(/\{[^}]+\}/g, "").split(/[\s\p{P}\p{S}\d]+/u).filter(Boolean);
      expect([key, words.filter((w) => !names.has(w))]).toEqual([key, []]);
    }
  });

  it("every key a locale lists as the same as English exists and really is the English text", () => {
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const own = load(file);
      const listed = (own[SAME_AS_ENGLISH_KEY] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
      for (const key of listed) expect([file, key, own[key]]).toEqual([file, key, en[key]]);
    }
  });
});
