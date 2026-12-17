/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Message loading and interpolation. Message files are flat JSON maps of
 * dot-separated keys to strings; `{name}` placeholders are replaced from the
 * `vars` argument. Keys missing from a locale fall back to English so a
 * partially translated interface still works.
 */
import en from "@messages/en.json";
import tr from "@messages/tr.json";
import kuKurmanji from "@messages/ku-kurmanji.json";
import kuSorani from "@messages/ku-sorani.json";
import kuZazaki from "@messages/ku-zazaki.json";
import ar from "@messages/ar.json";
import fa from "@messages/fa.json";
import { FALLBACK_LOCALE, LOCALE_META, type UiLocale } from "@/i18n/config";
import { formatDigits, type NumeralSystem } from "@/i18n/script/transliterate";

export type Messages = Record<string, string>;

const files: Record<UiLocale, Messages> = {
  en: en as Messages,
  tr: tr as Messages,
  "ku-kurmanji": kuKurmanji as Messages,
  "ku-sorani": kuSorani as Messages,
  "ku-zazaki": kuZazaki as Messages,
  ar: ar as Messages,
  fa: fa as Messages,
};

const cache = new Map<UiLocale, Messages>();

export function getMessages(locale: UiLocale): Messages {
  const cached = cache.get(locale);
  if (cached) return cached;
  const merged: Messages = { ...files[FALLBACK_LOCALE], ...stripMeta(files[locale]) };
  cache.set(locale, merged);
  return merged;
}

function stripMeta(messages: Messages): Messages {
  const out: Messages = {};
  for (const [key, value] of Object.entries(messages)) {
    if (!key.startsWith("_")) out[key] = value;
  }
  return out;
}

/**
 * The message key that lists, comma-separated, the keys whose correct translation in that locale
 * is the English text itself (a Turkish "Film" is "Film"). Every other key counts as untranslated
 * while it is missing or equal to English.
 */
export const SAME_AS_ENGLISH_KEY = "_meta.sameAsEnglish";

/**
 * Whether `own` (a locale's message file as written) translates `keyOrPrefix` away from
 * `english`: one key, or every key that starts with a prefix ending in "." ("record."). A key
 * or prefix English does not have is not translated anywhere. Pure, for tests and tooling.
 */
export function isTranslatedIn(own: Messages, english: Messages, keyOrPrefix: string): boolean {
  const keys = keyOrPrefix.endsWith(".")
    ? Object.keys(english).filter((key) => key.startsWith(keyOrPrefix))
    : keyOrPrefix in english
      ? [keyOrPrefix]
      : [];
  if (keys.length === 0) return false;
  if (own === english) return true;
  const same = new Set((own[SAME_AS_ENGLISH_KEY] ?? "").split(",").map((key) => key.trim()).filter(Boolean));
  return keys.every((key) => key in own && (own[key] !== english[key] || same.has(key)));
}

/**
 * Whether the interface in `locale` has its own text for a key or a whole feature's keys.
 * Rule (docs/DECISIONS.md, living record): a feature whose strings are not yet translated into
 * a locale is not advertised on that locale's existing screens, so the screen never shows
 * English through the fallback; its own page still opens by direct address. The native
 * translation, once in messages/<locale>.json, switches it on with no code change.
 */
export function isTranslated(locale: UiLocale, keyOrPrefix: string): boolean {
  return isTranslatedIn(files[locale], files[FALLBACK_LOCALE], keyOrPrefix);
}

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Numbers passed as variables are written with the locale's digits (٣ in Arabic, ۳ in Persian). */
export function createTranslator(messages: Messages, numerals: NumeralSystem = "latn"): Translate {
  return (key, vars) => {
    const template = messages[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = vars[name];
      if (value === undefined) return `{${name}}`;
      return typeof value === "number" ? formatDigits(String(value), numerals) : String(value);
    });
  };
}

export function translatorFor(locale: UiLocale): Translate {
  return createTranslator(getMessages(locale), LOCALE_META[locale].numerals);
}
