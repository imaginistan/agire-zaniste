/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The lesson loom: every lesson is woven into its own kilim while the teacher builds it.
 * Each card becomes one band of three mirrored motifs; the motif and its colour come from a
 * hash of the card's words, so the same lesson always weaves the same kilim and no two
 * lessons look alike. Recorded cards are woven in full colour, unrecorded ones in dim
 * yarn, so the cloth fills with light as the teacher records. Pure and deterministic;
 * components/studio/lesson-loom.tsx draws the grid with WovenGrid.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import { GLYPHS } from "@/engine/sanctuary-field";

export const LOOM_WIDTH = 21;

/** Yarn letters: lower case = full colour, upper case = the same colour unrecorded (dim). */
export const LOOM_YARN: Record<string, string> = {
  a: "#3dffa0", A: "#1f6b4c",
  b: "#ff8a3d", B: "#7a4422",
  c: "#6fd8ff", C: "#2e5f75",
  d: "#ffc93c", D: "#7a6125",
  e: "#ff7ad9", E: "#7a3a68",
  w: "#1f3550", // warp threads
  r: "#ff8a3d", // border: ember
  g: "#3dffa0", // border: signal
};

const COLOURS = ["a", "b", "c", "d", "e"] as const;

/** FNV-1a, 32 bit. */
export function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function cardText(card: Lesson["items"][number]): string {
  return [card.prompt.text, card.prompt.emoji, card.match?.text, ...(card.storyPages ?? []).map((p) => p.text), ...(card.options ?? []).map((o) => o.text ?? o.emoji)]
    .filter(Boolean)
    .join("|");
}

function isRecorded(card: Lesson["items"][number]): boolean {
  return [card.prompt, ...(card.storyPages ?? [])].some((m) => !!(m.audioData || m.audioUrl));
}

/** Kilim "running water" border: two rows of stepped zigzag. */
function border(colour: "r" | "g"): string[] {
  const top = Array.from({ length: LOOM_WIDTH }, (_, x) => (x % 4 < 2 ? colour : ".")).join("");
  const bottom = Array.from({ length: LOOM_WIDTH }, (_, x) => (x % 4 >= 1 && x % 4 <= 2 ? colour : ".")).join("");
  return [top, bottom];
}

function warpRow(): string {
  return Array.from({ length: LOOM_WIDTH }, (_, x) => (x % 2 === 0 ? "w" : ".")).join("");
}

export interface LoomResult {
  rows: string[];
  woven: number;
  recorded: number;
}

/** Weaves the lesson. With no cards it returns the bare warp, ready to be woven. */
export function weaveLesson(lesson: Pick<Lesson, "items" | "type"> | null): LoomResult {
  const items = lesson?.items ?? [];
  const rows: string[] = [...border("r")];
  let recorded = 0;
  if (items.length === 0) {
    for (let i = 0; i < 12; i++) rows.push(warpRow());
  }
  items.forEach((card, index) => {
    const h = hashText(cardText(card) || card.id);
    const glyph = GLYPHS[h % GLYPHS.length];
    const centreGlyph = GLYPHS[(h >>> 8) % GLYPHS.length];
    const lit = isRecorded(card);
    if (lit) recorded++;
    const side = COLOURS[(h >>> 16) % COLOURS.length];
    const centre = COLOURS[(index + (h >>> 20)) % COLOURS.length];
    const yarn = (c: string) => (lit ? c : c.toUpperCase());
    for (let r = 0; r < 5; r++) {
      // 1 gap, motif, 2 gap, centre motif, 2 gap, mirrored motif, 1 gap.
      const left = glyph[r].replace(/#/g, yarn(side));
      const mid = centreGlyph[r].replace(/#/g, yarn(centre));
      const right = left.split("").reverse().join("");
      rows.push(`.${left}..${mid}..${right}.`);
    }
    rows.push(index % 2 === 0 ? warpRow() : ".".repeat(LOOM_WIDTH));
  });
  rows.push(...border("g"));
  return { rows, woven: items.length, recorded };
}
