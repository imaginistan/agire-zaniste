/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Progress records are the only durable learner data and they never leave the
 * device. These are the pure shapes and merge rules; persistence lives in
 * src/lib/storage.
 */
import type { Curriculum } from "@/content/schema/lesson.schema";
import { levelFromKey, type Level } from "@/content/schema/levels";
import { readProgress } from "@/engine/migrate-levels";
import type { GameSession } from "@/engine/session";
import { sessionStars } from "@/engine/session";

export interface LessonProgress {
  lessonId: string;
  language: string;
  /** The lesson's level when it was played (records made before levels are brought forward by src/engine/migrate-levels.ts). */
  level: Level;
  stars: 0 | 1 | 2 | 3;
  bestScore: number;
  maxScore: number;
  attempts: number;
  completedAt: string;
}

export function progressKey(language: string, lessonId: string): string {
  return `progress:${language}:${lessonId}`;
}

/** Outcome of any finished lesson or activity, whatever engine played it. */
export interface LessonResult {
  lessonId: string;
  score: number;
  maxScore: number;
  stars: 0 | 1 | 2 | 3;
}

export function resultFromSession(session: GameSession): LessonResult {
  return { lessonId: session.lessonId, score: session.score, maxScore: session.maxScore, stars: sessionStars(session) };
}

/** Folds a finished lesson into the existing record, keeping the best result. */
export function mergeResult(
  previous: LessonProgress | undefined,
  result: LessonResult,
  meta: { language: string; level: Level; now?: Date },
): LessonProgress {
  const completedAt = (meta.now ?? new Date()).toISOString();
  // A record kept before levels is read as the level it stood for; the old field is not carried on.
  previous = readProgress(previous);
  if (!previous) {
    return {
      lessonId: result.lessonId,
      language: meta.language,
      level: meta.level,
      stars: result.stars,
      bestScore: result.score,
      maxScore: result.maxScore,
      attempts: 1,
      completedAt,
    };
  }
  return {
    ...previous,
    level: meta.level,
    stars: Math.max(previous.stars, result.stars) as 0 | 1 | 2 | 3,
    bestScore: Math.max(previous.bestScore, result.score),
    maxScore: result.maxScore,
    attempts: previous.attempts + 1,
    completedAt,
  };
}

/** Folds a finished quiz session into the existing record. */
export function mergeProgress(
  previous: LessonProgress | undefined,
  session: GameSession,
  meta: { language: string; level: Level; now?: Date },
): LessonProgress {
  return mergeResult(previous, resultFromSession(session), meta);
}

export interface ModuleCompletion {
  level: Level;
  total: number;
  completed: number;
  stars: number;
  maxStars: number;
  complete: boolean;
  lessonIds: string[];
}

/** Which curriculum modules are finished, used by the diploma module. */
export function moduleCompletion(curriculum: Curriculum, records: LessonProgress[]): ModuleCompletion[] {
  const byId = new Map(records.filter((r) => r.language === curriculum.language).map((r) => [r.lessonId, r]));
  return (Object.entries(curriculum.levels) as [string, Curriculum["levels"]["1"]][])
    .filter(([key, group]) => !!group && levelFromKey(key) !== undefined)
    .map(([key, group]) => {
      const done = group!.lessonIds.filter((id) => (byId.get(id)?.stars ?? 0) > 0);
      const stars = group!.lessonIds.reduce((sum, id) => sum + (byId.get(id)?.stars ?? 0), 0);
      return {
        level: levelFromKey(key)!,
        total: group!.lessonIds.length,
        completed: done.length,
        stars,
        maxStars: group!.lessonIds.length * 3,
        complete: done.length === group!.lessonIds.length,
        lessonIds: group!.lessonIds,
      };
    });
}
