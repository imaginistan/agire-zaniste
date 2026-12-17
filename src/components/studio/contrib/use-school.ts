/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * What the workshop's conversation needs to know about the school on this device: the languages,
 * the lessons of a level (shipped plus the teacher's own), a lesson with the device's changes
 * applied, a level's current order, and who signs a contribution. Lessons are fetched from the
 * school's own /content/ address (kept by the service worker for offline use).
 */
import { curriculumSchema, lessonSchema, type Lesson } from "@/content/schema/lesson.schema";
import { levelKey, type Level } from "@/content/schema/levels";
import { findLessonEntry, languages, lessonUrl, listLessons } from "@/content/registry";
import { myLessons, overlayLesson, overlayOrder } from "@/content/overlay";
import { orderLessons } from "@/engine/learning-path";
import type { Contribution, ContributionAuthor } from "@/engine/contrib/schema";
import { ensureTeacherIdentity, getSettings } from "@/lib/storage/progress-store";

export const LANGUAGES = languages.map((l) => ({ code: l.code, name: l.name }));

/** The lessons of a language, or of one of its levels when `level` is given. */
export function lessonsFor(language: string, level: Level | undefined, contributions: readonly Contribution[]): { id: string; title: string }[] {
  const shipped = listLessons(language, level).map((e) => ({ id: e.id, title: e.title }));
  const mine = myLessons(contributions)
    .filter((l) => l.language === language && (!level || l.level === level) && !shipped.some((s) => s.id === l.id))
    .map((l) => ({ id: l.id, title: l.title }));
  return [...shipped, ...mine];
}

/** The shipped lesson as published (no device changes), or null when it cannot be read here. */
export async function shippedLesson(language: string, id: string): Promise<Lesson | null> {
  const entry = findLessonEntry(language, id);
  if (!entry) return null;
  try {
    const response = await fetch(lessonUrl(entry));
    if (!response.ok) return null;
    const parsed = lessonSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** A lesson as this device sees it: the teacher's own lesson, or the shipped one with the kept changes. */
export async function deviceLesson(language: string, id: string, contributions: readonly Contribution[]): Promise<Lesson | null> {
  const mine = myLessons(contributions).find((l) => l.language === language && l.id === id);
  if (mine) return mine;
  const shipped = await shippedLesson(language, id);
  return shipped ? overlayLesson(shipped, contributions).lesson : null;
}

export async function shippedCurriculum(language: string) {
  try {
    const response = await fetch(`/content/curriculum/${encodeURIComponent(language)}.json`);
    if (!response.ok) return null;
    const parsed = curriculumSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** A level's order as the device shows it: the newest kept order, else the shipped curriculum, then the rest. */
export async function deviceOrder(language: string, level: Level, contributions: readonly Contribution[]): Promise<string[]> {
  const curriculum = await shippedCurriculum(language);
  const all = lessonsFor(language, level, contributions).map((l) => l.id);
  const shipped = orderLessons(all, curriculum?.levels[levelKey(level) as "1" | "2" | "3"]?.lessonIds ?? []);
  const overlaid = overlayOrder(shipped, language, level, contributions);
  return overlaid.mine ? orderLessons(all, overlaid.order) : shipped;
}

/** Who a contribution is from: the pen name and the anonymous teacher id, or the teacher collective alone. */
export async function contributionAuthor(fallbackName: string, collectiveName: string): Promise<ContributionAuthor> {
  const settings = await getSettings();
  if (settings.contribCollective) return { penName: collectiveName };
  const { teacherId } = await ensureTeacherIdentity();
  return { penName: settings.contributorName?.trim().slice(0, 80) || fallbackName, teacherId };
}
