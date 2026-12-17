/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { DEFAULT_LOCALE, type UiLocale } from "@/i18n/config";

/** Browser language tags and the interface language each one asks for. Kurmanji ("ku") is checked last. */
export const BROWSER_TAGS: [RegExp, UiLocale][] = [
  [/^tr/i, "tr"],
  [/^en/i, "en"],
  [/^ar/i, "ar"],
  [/^(fa|prs)/i, "fa"],
  [/^(ckb|ku-arab)/i, "ku-sorani"],
  [/^(zza|diq|kiu)/i, "ku-zazaki"],
  [/^(kmr|ku)/i, "ku-kurmanji"],
];

/** The first of the given language tags (most preferred first) that the school speaks, if any. */
export function localeFromTags(tags: readonly string[]): UiLocale | undefined {
  for (const tag of tags) {
    const hit = BROWSER_TAGS.find(([re]) => re.test(tag.trim()));
    if (hit) return hit[1];
  }
  return undefined;
}

/**
 * The interface language for an `Accept-Language` header: the most preferred language the school
 * speaks, in the order of the q-values, else the default. Nothing is stored; the header is read and
 * forgotten.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): UiLocale {
  const tags = (header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { tag: tag.trim(), weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((entry) => entry.tag && entry.tag !== "*" && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map((entry) => entry.tag);
  return localeFromTags(tags) ?? DEFAULT_LOCALE;
}
