/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { isGrowingLocale } from "./gates";

/**
 * The language entrance under the ground (docs/design/KOK.md): the seven interface languages as
 * roots of one seed. Pure; the drawing is tree.js's root scene, the choice is kept on the device.
 */

/** The order the roots take: the school's own languages first, then the neighbours', as in the study. */
export const ENTRANCE_ORDER = ["ku-kurmanji", "ku-sorani", "ku-zazaki", "tr", "en", "ar", "fa"] as const;
export type EntranceLocale = (typeof ENTRANCE_ORDER)[number];

/** Where the choice is kept on this device (localStorage, beside the tree's seed and the list view). */
export const LOCALE_CHOICE_KEY = "kok-locale";

export interface EntranceLanguage {
  code: EntranceLocale;
  /** "full": the interface is complete; "grow": a growing language, drawn as a thinner root with a sprout. */
  state: "full" | "grow";
}

export function entranceLanguages(): EntranceLanguage[] {
  return ENTRANCE_ORDER.map((code) => ({ code, state: isGrowingLocale(code) ? "grow" : "full" }));
}

export function isEntranceLocale(value: unknown): value is EntranceLocale {
  return typeof value === "string" && (ENTRANCE_ORDER as readonly string[]).includes(value);
}

/**
 * What the bare address does on this device. The address "/" is the only door that asks: a page
 * opened by its own address (a shared link, the mark, the language control) already names its
 * language and never shows the entrance.
 *  - "/" with no choice kept: the entrance, the browser's language highlighted;
 *  - "/" with a choice kept: straight to that language's tree;
 *  - any other address: nothing to do.
 */
export type EntranceDecision = { kind: "entrance"; highlighted: EntranceLocale } | { kind: "go"; href: string } | { kind: "none" };

export function entranceDecision(pathname: string, kept: string | null, negotiated: string): EntranceDecision {
  if (pathname !== "/") return { kind: "none" };
  if (isEntranceLocale(kept)) return { kind: "go", href: `/${kept}` };
  return { kind: "entrance", highlighted: isEntranceLocale(negotiated) ? negotiated : "ku-kurmanji" };
}

/** Arrow keys walk the roots in reading order and wrap around; other keys are left alone. */
export function nextRoot(current: number, key: string, count: number): number | null {
  const step = key === "ArrowDown" || key === "ArrowRight" ? 1 : key === "ArrowUp" || key === "ArrowLeft" ? -1 : 0;
  if (!step || count <= 0) return null;
  if (current < 0) return step > 0 ? 0 : count - 1;
  return (current + step + count) % count;
}
