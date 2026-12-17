/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Which of this branch's features may be shown on the existing screens of a locale. The rule
 * (docs/DECISIONS.md, "Not advertised until translated"): nothing on screen may be English or
 * Turkish when a Kurdish, Arabic or Persian interface is chosen, so a feature whose strings are
 * not yet translated into a locale is not advertised there; its own page still opens by direct
 * address. Each answer turns true by itself when messages/<locale>.json carries the native text.
 */
import { isTranslated } from "@/i18n/messages";
import type { UiLocale } from "@/i18n/config";

const all = (locale: UiLocale, keys: string[]) => keys.every((key) => isTranslated(locale, key));

/** A link or teaser to the translator's workbench on an existing screen. */
export function workbenchAdvertised(locale: UiLocale): boolean {
  return isTranslated(locale, "translate.");
}

/**
 * The own-account choices are built and unit-tested but not offered yet. Their journey through the
 * browser (sign-in, return, key exchange) is proven in Chromium only; the change that proves it in
 * Firefox and WebKit as well sets this to true and brings the browser tests with it. Until then the
 * helper card is the plain one in every language and nothing leads to the connection.
 */
export const OWN_ACCOUNT_OFFERED = false;

/**
 * The "OpenRouter (my own account)" and "Another address" choices in the helper settings, with
 * their notice, buttons, status and error words. Without them the card is the one it was.
 */
export function ownAccountAdvertised(locale: UiLocale): boolean {
  return OWN_ACCOUNT_OFFERED && all(locale, ["settings.ai.preset.", "settings.ai.or.", "error.connectExchange", "error.connectReturn", "error.connectTeacherOnly"]);
}

/** The words for a library book made in the workbench, in "My changes" and in a received package. */
export function bookContributionTranslated(locale: UiLocale): boolean {
  return all(locale, ["contrib.kind.book-new", "contrib.describe.bookNew", "contrib.describe.bookFrom", "contrib.preview.bookPages"]);
}

/** The purpose written next to openrouter.ai on the transparent wall. */
export function wallPurposeTranslated(locale: UiLocale): boolean {
  return isTranslated(locale, "wall.outside.openrouter");
}

/** Links to the credits page (/[locale]/credits) on About and under the library. */
export function creditsAdvertised(locale: UiLocale): boolean {
  return all(locale, ["credits.", "attribution."]);
}

/** The plain sentences that say why a received book or lesson's credits were not accepted. */
export function creditRefusalTranslated(locale: UiLocale): boolean {
  return isTranslated(locale, "attribution.problem.");
}
