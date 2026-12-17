/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { languages } from "@/content/registry";
import { chosenLearnLanguage, learnHref, learnLanguageFromPath, pathForLearnLanguage, pathForLocale } from "@/engine/learn-language";
import { UI_LOCALES } from "@/i18n/config";

const codes = languages.map((l) => l.code);

describe("the learned language is a device choice, never the interface language", () => {
  it("every interface language can also be learned", () => {
    for (const locale of UI_LOCALES) expect(codes, locale).toContain(locale);
  });

  it("uses the stored choice when it is still offered, and otherwise asks (no default from the locale)", () => {
    expect(chosenLearnLanguage("ku-zazaki", codes)).toBe("ku-zazaki");
    expect(chosenLearnLanguage(undefined, codes)).toBeUndefined();
    expect(chosenLearnLanguage("xx-gone", codes)).toBeUndefined();
  });

  it("the Learn tab opens the chosen language, or the chooser before the first choice", () => {
    expect(learnHref("tr", "ku-kurmanji")).toBe("/tr/learn/ku-kurmanji");
    expect(learnHref("ku-kurmanji", undefined)).toBe("/ku-kurmanji/learn");
  });

  it("reads the learned language from learning routes only", () => {
    expect(learnLanguageFromPath("/tr/learn/ku-kurmanji/3-6/reng", codes)).toBe("ku-kurmanji");
    expect(learnLanguageFromPath("/ku-kurmanji/garden/tr", codes)).toBe("tr");
    expect(learnLanguageFromPath("/ku-sorani/library/ku-sorani/robot-u-tow", codes)).toBe("ku-sorani");
    expect(learnLanguageFromPath("/tr/settings", codes)).toBeUndefined();
    expect(learnLanguageFromPath("/tr/learn/nope", codes)).toBeUndefined();
  });
});

describe("switching languages keeps the child's place", () => {
  it("the interface switch keeps the path, the query and the fragment", () => {
    expect(pathForLocale("/tr/learn/ku-kurmanji/3-6/reng", "", "", "ku-sorani")).toBe("/ku-sorani/learn/ku-kurmanji/3-6/reng");
    expect(pathForLocale("/tr/diploma", "?language=ku-sorani&ageGroup=7-10", "#top", "ar")).toBe("/ar/diploma?language=ku-sorani&ageGroup=7-10#top");
    expect(pathForLocale("/tr", "", "", "en")).toBe("/en");
  });

  it("the learned-language switch moves to the same place in the new language", () => {
    expect(pathForLearnLanguage("/tr/learn/ku-kurmanji/3-6/reng", "ku-zazaki")).toBe("/tr/learn/ku-zazaki");
    expect(pathForLearnLanguage("/tr/learn/ku-kurmanji/7-10", "en")).toBe("/tr/learn/en");
    expect(pathForLearnLanguage("/tr/learn/ku-kurmanji", "ar")).toBe("/tr/learn/ar");
    expect(pathForLearnLanguage("/tr/garden/ku-kurmanji", "tr")).toBe("/tr/garden/tr");
    expect(pathForLearnLanguage("/tr/poster/ku-kurmanji", "fa")).toBe("/tr/poster/fa");
    expect(pathForLearnLanguage("/tr/library/ku-sorani/robot-u-tow", "fa")).toBe("/tr/library");
    expect(pathForLearnLanguage("/tr/settings", "fa")).toBeUndefined();
    expect(pathForLearnLanguage("/tr/learn/fa", "fa")).toBeUndefined();
  });
});
