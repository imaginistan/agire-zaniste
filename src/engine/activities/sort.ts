/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Sorting game: the child picks an item, then the basket it belongs in.
 * Wrong baskets count as mistakes; the item stays until it is placed right.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import type { LessonResult } from "@/engine/progress";
import { shuffle } from "@/engine/activities/memory";

export interface SortState {
  order: string[];
  selected: string | null;
  placed: Record<string, string>;
  mistakes: number;
  lastWrong: { cardId: string; groupId: string } | null;
}

export type SortAction = { type: "select"; cardId: string } | { type: "drop"; groupId: string } | { type: "restart"; seed?: number };

export function createSort(lesson: Lesson, seed = 3): SortState {
  return { order: shuffle(lesson.items.map((c) => c.id), seed), selected: null, placed: {}, mistakes: 0, lastWrong: null };
}

export function sortReducer(lesson: Lesson) {
  const groupOf = new Map(lesson.items.map((c) => [c.id, c.group]));
  return (state: SortState, action: SortAction): SortState => {
    switch (action.type) {
      case "restart":
        return createSort(lesson, action.seed ?? state.mistakes + 11);
      case "select":
        if (state.placed[action.cardId]) return state;
        return { ...state, selected: action.cardId, lastWrong: null };
      case "drop": {
        if (!state.selected) return state;
        if (groupOf.get(state.selected) === action.groupId) {
          return { ...state, placed: { ...state.placed, [state.selected]: action.groupId }, selected: null, lastWrong: null };
        }
        return { ...state, mistakes: state.mistakes + 1, lastWrong: { cardId: state.selected, groupId: action.groupId } };
      }
      default:
        return state;
    }
  };
}

export function sortDone(lesson: Lesson, state: SortState): boolean {
  return lesson.items.every((c) => state.placed[c.id]);
}

export function sortResult(lesson: Lesson, state: SortState): LessonResult {
  const n = lesson.items.length;
  const stars = state.mistakes === 0 ? 3 : state.mistakes <= Math.ceil(n / 3) ? 2 : 1;
  return { lessonId: lesson.id, score: Math.max(0, n - state.mistakes), maxScore: n, stars };
}
