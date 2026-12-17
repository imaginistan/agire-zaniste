/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * UI locales are the languages the interface can be shown in. They are
 * independent from the content languages a child learns (content/languages.json):
 * a Turkish interface can teach Kurmanji lessons, a Kurmanji interface can teach
 * Turkish. Nothing derives one from the other (src/engine/learn-language.ts).
 *
 * Adding a UI locale: add it here and messages/<locale>.json, and add it to
 * content/languages.json (with lexicon words) so it can also be learned.
 */
export const UI_LOCALES = ["ku-kurmanji", "ku-sorani", "ku-zazaki", "tr", "ar", "fa", "en"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export const DEFAULT_LOCALE: UiLocale = "ku-kurmanji";
/** Missing keys fall back to this locale. */
export const FALLBACK_LOCALE: UiLocale = "en";

/** `numerals`: digits used for numbers inserted into interface messages. */
export const LOCALE_META: Record<UiLocale, { name: string; dir: "ltr" | "rtl"; htmlLang: string; numerals: "latn" | "arab" | "arabext" }> = {
  "ku-kurmanji": { name: "Kurmancî", dir: "ltr", htmlLang: "kmr", numerals: "latn" },
  "ku-sorani": { name: "سۆرانی", dir: "rtl", htmlLang: "ckb", numerals: "arab" },
  "ku-zazaki": { name: "Zazakî", dir: "ltr", htmlLang: "zza", numerals: "latn" },
  tr: { name: "Türkçe", dir: "ltr", htmlLang: "tr", numerals: "latn" },
  ar: { name: "العربية", dir: "rtl", htmlLang: "ar", numerals: "arab" },
  fa: { name: "فارسی", dir: "rtl", htmlLang: "fa", numerals: "arabext" },
  en: { name: "English", dir: "ltr", htmlLang: "en", numerals: "latn" },
};

export function isUiLocale(value: string): value is UiLocale {
  return (UI_LOCALES as readonly string[]).includes(value);
}

export function localeDir(locale: UiLocale): "ltr" | "rtl" {
  return LOCALE_META[locale].dir;
}
