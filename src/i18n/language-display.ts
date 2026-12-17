/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { getLanguage } from "@/content/registry";
import { LOCALE_META, isUiLocale } from "@/i18n/config";

/** Name (in the language's own script), BCP 47 tag and direction of an interface locale or content language. */
export function languageDisplay(code: string): { name: string; lang: string; dir: "ltr" | "rtl" | "auto" } {
  if (isUiLocale(code)) {
    const meta = LOCALE_META[code];
    return { name: meta.name, lang: meta.htmlLang, dir: meta.dir };
  }
  const language = getLanguage(code);
  if (language) return { name: language.name, lang: language.bcp47, dir: language.dir };
  return { name: code, lang: code, dir: "auto" };
}

/** Attributes for an element holding text in the given language. */
export function langAttrs(code: string): { lang: string; dir: "ltr" | "rtl" | "auto" } {
  const { lang, dir } = languageDisplay(code);
  return { lang, dir };
}
