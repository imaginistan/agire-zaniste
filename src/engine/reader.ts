/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Pure logic of the book reader: splitting running text into tappable words and turning
 * pages in the reading direction of the book's language (right-to-left books turn the other way).
 */

export interface Token {
  text: string;
  /** True for a word the child can tap; false for spaces, punctuation and numbers. */
  word: boolean;
}

/** Letters with their combining marks, joined by apostrophes, hyphens or the Persian zero-width non-joiner. */
const WORD = /[\p{L}\p{M}]+(?:[‌'’-][\p{L}\p{M}]+)*/gu;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const match of text.matchAll(WORD)) {
    if (match.index > last) tokens.push({ text: text.slice(last, match.index), word: false });
    tokens.push({ text: match[0], word: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last), word: false });
  return tokens;
}

export type Direction = "ltr" | "rtl";
export type PageMove = "next" | "previous";

export function turn(page: number, total: number, move: PageMove): number {
  return move === "next" ? Math.min(total - 1, page + 1) : Math.max(0, page - 1);
}

/** A horizontal swipe of at least `threshold` pixels; the finger pulls the next page in from the reading end. */
export function swipeMove(dx: number, dy: number, dir: Direction, threshold = 50): PageMove | null {
  if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy)) return null;
  const towardsStart = dir === "ltr" ? dx > 0 : dx < 0;
  return towardsStart ? "previous" : "next";
}

/** Arrow keys follow the page: in a right-to-left book the left arrow goes forward. */
export function keyMove(key: string, dir: Direction): PageMove | null {
  if (key === "PageDown" || key === " ") return "next";
  if (key === "PageUp") return "previous";
  if (key === "ArrowRight") return dir === "ltr" ? "next" : "previous";
  if (key === "ArrowLeft") return dir === "ltr" ? "previous" : "next";
  return null;
}
