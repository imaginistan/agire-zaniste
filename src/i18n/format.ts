/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Locale-aware dates and numbers. The BCP 47 tag of an interface locale comes
 * from LOCALE_META (it matches the `bcp47` of the same code in content/languages.json,
 * which src/i18n/__tests__/format.test.ts checks). When the browser's Intl does
 * not know the tag (Zazaki on most engines), dates fall back to a numeric
 * YYYY-MM-DD form written with the locale's own digits, never to English month names.
 */
import { LOCALE_META, type UiLocale } from "@/i18n/config";
import { formatDigits } from "@/i18n/script/transliterate";

/** BCP 47 tag of the interface locale (kmr, ckb, zza, tr, ar, fa, en). */
export function bcp47Of(locale: UiLocale): string {
  return LOCALE_META[locale].htmlLang;
}

/** The tag to hand to Intl, or null when this engine has no data for it. */
export function intlTagFor(locale: UiLocale): string | null {
  const tag = bcp47Of(locale);
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([tag]).length > 0 ? tag : null;
  } catch {
    return null;
  }
}

/** A calendar date in the interface language; numeric (locale digits) when Intl lacks the language. */
export function formatDate(value: string | number | Date, locale: UiLocale): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const tag = intlTagFor(locale);
  if (tag) return new Intl.DateTimeFormat(tag, { dateStyle: "long", numberingSystem: LOCALE_META[locale].numerals }).format(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  const numeric = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return formatDigits(numeric, LOCALE_META[locale].numerals);
}

/** A number written with the locale's digits and grouping; plain locale digits when Intl lacks the language. */
export function formatNumber(value: number, locale: UiLocale, options?: Intl.NumberFormatOptions): string {
  const tag = intlTagFor(locale);
  if (tag) return new Intl.NumberFormat(tag, { numberingSystem: LOCALE_META[locale].numerals, ...options }).format(value);
  const text = new Intl.NumberFormat("en", { ...options, useGrouping: false }).format(value);
  return formatDigits(text, LOCALE_META[locale].numerals);
}
