/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Memory (pairs) game: every card becomes two face-down tiles — its prompt and
 * its match. The child turns two tiles; a pair stays open. Pure reducer.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import type { LessonResult } from "@/engine/progress";

export interface MemoryTile {
  key: string;
  cardId: string;
  side: "prompt" | "match";
}

export interface MemoryState {
  tiles: MemoryTile[];
  /** keys currently face up and not yet matched (0–2) */
  open: string[];
  matched: Record<string, true>;
  moves: number;
  /** true while two non-matching tiles are shown and must be closed */
  mismatch: boolean;
}

export type MemoryAction = { type: "flip"; key: string } | { type: "hide" } | { type: "restart"; seed?: number };

/** Deterministic shuffle (mulberry32) so tests and server renders are stable. */
export function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createMemory(lesson: Lesson, seed = 1): MemoryState {
  const tiles: MemoryTile[] = lesson.items.flatMap((card) => [
    { key: `${card.id}:p`, cardId: card.id, side: "prompt" as const },
    { key: `${card.id}:m`, cardId: card.id, side: "match" as const },
  ]);
  return { tiles: shuffle(tiles, seed), open: [], matched: {}, moves: 0, mismatch: false };
}

export function memoryReducer(lesson: Lesson) {
  return (state: MemoryState, action: MemoryAction): MemoryState => {
    switch (action.type) {
      case "restart":
        return createMemory(lesson, action.seed ?? state.moves + 7);
      case "hide":
        return state.mismatch ? { ...state, open: [], mismatch: false } : state;
      case "flip": {
        const tile = state.tiles.find((t) => t.key === action.key);
        if (!tile || state.matched[tile.cardId] || state.open.includes(tile.key) || state.mismatch) return state;
        if (state.open.length === 0) return { ...state, open: [tile.key] };
        const first = state.tiles.find((t) => t.key === state.open[0])!;
        const moves = state.moves + 1;
        if (first.cardId === tile.cardId) {
          return { ...state, open: [], matched: { ...state.matched, [tile.cardId]: true }, moves };
        }
        return { ...state, open: [first.key, tile.key], moves, mismatch: true };
      }
      default:
        return state;
    }
  };
}

export function memoryDone(lesson: Lesson, state: MemoryState): boolean {
  return lesson.items.every((c) => state.matched[c.id]);
}

/** Perfect play needs one move per pair; stars fall off gently. */
export function memoryResult(lesson: Lesson, state: MemoryState): LessonResult {
  const pairs = lesson.items.length;
  const stars = state.moves <= Math.ceil(pairs * 1.5) ? 3 : state.moves <= Math.ceil(pairs * 2.5) ? 2 : 1;
  const maxScore = pairs * 2;
  const score = Math.max(0, maxScore - Math.max(0, state.moves - pairs));
  return { lessonId: lesson.id, score, maxScore, stars };
}
