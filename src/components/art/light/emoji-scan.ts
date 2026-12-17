/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Finds the pictures in content. A "picture string" is a string made only of emoji (a lesson
 * card's `emoji`, a lexicon concept's `emoji`, "🍎🍎🍎"); emoji inside running prose are not
 * pictures. Used by `npm run validate:content` to report emoji that have no light art, and by
 * the tests to build the inventory.
 */

const GRAPHEMES = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** Copyright, registered and trade-mark signs are text, not pictures. */
const TEXT_SIGNS = new Set(["©", "®", "™"]);

function isEmojiGrapheme(g: string): boolean {
  if (/^[0-9#*]️?⃣$/u.test(g)) return true;
  const first = String.fromCodePoint(g.codePointAt(0) ?? 0);
  return !TEXT_SIGNS.has(first) && /^\p{Extended_Pictographic}/u.test(g);
}

/** The emoji (one grapheme each) of a string that consists only of emoji; empty when it has any other text. */
export function pictureEmoji(text: string): string[] {
  const trimmed = text.trim();
  if (trimmed === "") return [];
  const graphemes = GRAPHEMES ? Array.from(GRAPHEMES.segment(trimmed), (s) => s.segment) : Array.from(trimmed);
  const parts = graphemes.filter((g) => g.trim() !== "");
  return parts.every(isEmojiGrapheme) ? parts : [];
}

/** Every picture emoji found in the string values of a parsed JSON document, with where it was found. */
export function picturesIn(value: unknown, path = "$"): { path: string; emoji: string }[] {
  if (typeof value === "string") return pictureEmoji(value).map((emoji) => ({ path, emoji }));
  if (Array.isArray(value)) return value.flatMap((v, i) => picturesIn(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => picturesIn(v, `${path}.${k}`));
  return [];
}
