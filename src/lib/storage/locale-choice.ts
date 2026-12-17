/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { LOCALE_CHOICE_KEY, isEntranceLocale, type EntranceLocale } from "@/engine/kok/entrance";

/**
 * The interface language a person chose at the entrance or in the language control. Kept on this
 * device only, in localStorage beside the tree's seed and the list view; no cookie, nothing sent.
 */
export function keptLocale(): EntranceLocale | null {
  try {
    const value = window.localStorage.getItem(LOCALE_CHOICE_KEY);
    return isEntranceLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function keepLocale(locale: string): void {
  if (!isEntranceLocale(locale)) return;
  try {
    window.localStorage.setItem(LOCALE_CHOICE_KEY, locale);
  } catch {
    // Private windows may refuse storage: the entrance then simply asks again next time.
  }
}
