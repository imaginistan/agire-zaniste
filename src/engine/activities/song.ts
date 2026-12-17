/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Sing-along: each card is one line, sung by the teacher. The child listens
 * line by line (or the whole song); hearing every line completes the song.
 * Songs are for joy, not grading: completion always earns three stars.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import type { LessonResult } from "@/engine/progress";

export interface SongState {
  current: number;
  heard: Record<string, true>;
}

export type SongAction = { type: "go"; index: number } | { type: "heard"; cardId: string } | { type: "restart" };

export function createSong(): SongState {
  return { current: 0, heard: {} };
}

export function songReducer(lesson: Lesson) {
  return (state: SongState, action: SongAction): SongState => {
    switch (action.type) {
      case "restart":
        return createSong();
      case "go":
        return { ...state, current: Math.max(0, Math.min(lesson.items.length - 1, action.index)) };
      case "heard":
        return { ...state, heard: { ...state.heard, [action.cardId]: true } };
      default:
        return state;
    }
  };
}

export function songDone(lesson: Lesson, state: SongState): boolean {
  return lesson.items.every((c) => state.heard[c.id]);
}

export function songResult(lesson: Lesson): LessonResult {
  return { lessonId: lesson.id, score: lesson.items.length, maxScore: lesson.items.length, stars: 3 };
}
