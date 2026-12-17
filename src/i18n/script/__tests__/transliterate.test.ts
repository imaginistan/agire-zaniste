/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { formatDigits, kurmanjiLatinToArabic, soraniArabicToLatin, toAsciiDigits } from "@/i18n/script/transliterate";

describe("Kurmanji Latin → Arabic script", () => {
  it.each([
    ["sor", "سۆر"],
    ["kesk", "کەسک"],
    ["şîn", "شین"],
    ["reş", "ڕەش"],
    ["yek", "یەک"],
    ["pênc", "پێنج"],
    ["Azad", "ئازاد"],
    ["xweş", "خوەش"],
    ["Hejmar", "هەژمار"],
    ["çar", "چار"],
  ])("%s → %s", (latin, arabic) => {
    expect(kurmanjiLatinToArabic(latin)).toBe(arabic);
  });

  it("converts sentences, punctuation and quotes", () => {
    expect(kurmanjiLatinToArabic("Ev sêv e. Sêv sor e.")).toBe("ئەڤ سێڤ ئە. سێڤ سۆر ئە.");
    expect(kurmanjiLatinToArabic("Sêv çi reng e?")).toBe("سێڤ چ ڕەنگ ئە؟");
    expect(kurmanjiLatinToArabic('Ew dibêje: "Ez sêvê dixwazim."')).toBe("ئەو دبێژە: «ئەز سێڤێ دخوازم.»");
  });

  it("leaves emoji and digits for the numeral formatter", () => {
    expect(kurmanjiLatinToArabic("🍎 2")).toBe("🍎 2");
  });
});

describe("Sorani Arabic script → Latin", () => {
  it.each([
    ["سوور", "sûr"],
    ["سەوز", "sewz"],
    ["شین", "şîn"],
    ["زەرد", "zerd"],
    ["ڕەش", "reş"],
    ["یەک", "yek"],
    ["دوو", "dû"],
    ["سێ", "sê"],
    ["چوار", "çwar"],
    ["پێنج", "pênc"],
    ["ئازاد", "azad"],
    ["سێو", "sêw"],
    ["دەخوات", "dexwat"],
  ])("%s → %s", (arabic, latin) => {
    expect(soraniArabicToLatin(arabic)).toBe(latin);
  });

  it("maps punctuation and digits", () => {
    expect(soraniArabicToLatin("سێوەکە چ ڕەنگێکە؟")).toBe("sêweke ç rengêke?");
    expect(soraniArabicToLatin("ژمارە ١–٥")).toBe("jmare 1–5");
  });
});

describe("numerals", () => {
  it("formats and parses Arabic-Indic and Persian digits", () => {
    expect(formatDigits("2, 4, 6, ?", "arab")).toBe("٢, ٤, ٦, ?");
    expect(formatDigits("10", "arabext")).toBe("۱۰");
    expect(formatDigits("10", "latn")).toBe("10");
    expect(toAsciiDigits("٣ و ۴")).toBe("3 و 4");
  });
});
