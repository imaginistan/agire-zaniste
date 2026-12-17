/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Small text helpers shared by the translator's workbench engine: digits, case folding per
 * language, words, a fast similarity score and the segment hash. Pure, no I/O.
 */
import { fnv1a64 } from "@/engine/contrib/hash";
import { tokenize } from "@/engine/reader";

const ARABIC_INDIC = /[٠-٩]/g;
const EXTENDED_ARABIC_INDIC = /[۰-۹]/g;

/** Arabic-Indic (٠–٩) and Persian (۰–۹) digits become 0–9, so "١٩٣٨" and "1938" are the same number. */
export function asciiDigits(text: string): string {
  return text.replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660)).replace(EXTENDED_ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Lower case by the rules of the language. Turkish and Zazaki use the pair I/ı and İ/i; every other
 * language here uses the plain mapping. The device language never decides (same rule as the lexicon).
 */
export function lower(text: string, language: string): string {
  return language === "tr" || language === "ku-zazaki" ? text.toLocaleLowerCase("tr") : text.toLowerCase();
}

/** Arabic-script letters typed on different keyboards for the same letter (as in the lexicon). */
const ARABIC_FOLD: Record<string, string> = { "ي": "ی", "ى": "ی", "ك": "ک", "ھ": "ه" };
const ARABIC_DECORATION = /[ـً-ٰٟ]/g;

/** A key for comparing words: NFC, lower case, keyboard variants of Arabic letters unified, decorations removed. */
export function fold(text: string, language: string): string {
  return lower(text.normalize("NFC"), language)
    .replace(ARABIC_DECORATION, "")
    .replace(/[يىكھ]/g, (ch) => ARABIC_FOLD[ch] ?? ch)
    .normalize("NFC");
}

/** Whitespace collapsed, digits in one form, folded: two sentences that are "the same text". */
export function normalizeSentence(text: string, language: string): string {
  return fold(asciiDigits(text), language).replace(/\s+/g, " ").trim();
}

/** The words of a text (letters with their marks; apostrophes and hyphens inside a word kept). */
export function wordsOf(text: string): string[] {
  return tokenize(text)
    .filter((t) => t.word)
    .map((t) => t.text);
}

/** The hash a segment's source text is known by: whitespace and digit forms do not change it. */
export function textHash(text: string): string {
  return fnv1a64(text.replace(/\s+/g, " ").trim().normalize("NFC"));
}

function trigrams(text: string): Map<string, number> {
  const padded = `  ${text} `;
  const grams = new Map<string, number>();
  for (let i = 0; i < padded.length - 2; i++) {
    const g = padded.slice(i, i + 3);
    grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  return grams;
}

/**
 * Character-trigram Dice coefficient, 0 (nothing shared) to 1 (same text). Cheap enough to compare
 * one sentence with a thousand others on a phone, and tolerant of small edits and word endings.
 */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const ga = trigrams(a);
  const gb = trigrams(b);
  let shared = 0;
  let total = 0;
  for (const [g, n] of ga) {
    total += n;
    const m = gb.get(g);
    if (m) shared += Math.min(n, m);
  }
  for (const n of gb.values()) total += n;
  return total === 0 ? 0 : (2 * shared) / total;
}

/** Dice overlap of two word sets (folded), 0 to 1. */
export function wordOverlap(a: string, b: string, language: string): number {
  const wa = new Set(wordsOf(a).map((w) => fold(w, language)));
  const wb = new Set(wordsOf(b).map((w) => fold(w, language)));
  if (wa.size === 0 && wb.size === 0) return 1;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return (2 * shared) / (wa.size + wb.size);
}

/** No control characters except line breaks and tabs, and no bidi overrides (same rule as contributions). */
export const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮⁦-⁩]/;

/** A short hash for flag keys (10 hex digits). */
export const fnv1a = (text: string): string => fnv1a64(text).slice(0, 10);
