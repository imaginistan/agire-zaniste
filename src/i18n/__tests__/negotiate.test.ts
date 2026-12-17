/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { localeFromAcceptLanguage, localeFromTags } from "@/i18n/negotiate";

describe("the interface language for a first visit", () => {
  it("follows the browser's most preferred language the school speaks", () => {
    expect(localeFromAcceptLanguage("tr-TR,tr;q=0.9,en;q=0.8")).toBe("tr");
    expect(localeFromAcceptLanguage("de-DE,de;q=0.9,en;q=0.5")).toBe("en");
    expect(localeFromAcceptLanguage("en;q=0.4, fa-IR")).toBe("fa");
    expect(localeFromAcceptLanguage("ckb-IQ")).toBe("ku-sorani");
    expect(localeFromAcceptLanguage("ku-TR")).toBe("ku-kurmanji");
    expect(localeFromAcceptLanguage("diq")).toBe("ku-zazaki");
    expect(localeFromAcceptLanguage("ar-SY,ar;q=0.9")).toBe("ar");
  });

  it("falls back to Kurmanji when nothing matches or nothing is said", () => {
    expect(localeFromAcceptLanguage("de-DE,fr;q=0.5")).toBe("ku-kurmanji");
    expect(localeFromAcceptLanguage("")).toBe("ku-kurmanji");
    expect(localeFromAcceptLanguage(null)).toBe("ku-kurmanji");
    expect(localeFromAcceptLanguage("tr;q=0, *")).toBe("ku-kurmanji");
  });

  it("reads plain tag lists too (navigator.languages)", () => {
    expect(localeFromTags(["de", "tr-TR"])).toBe("tr");
    expect(localeFromTags(["de"])).toBeUndefined();
  });
});
