/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
/**
 * Levels instead of ages (docs/DECISIONS.md #68, #69). A lesson carries a level, 1, 2 or 3: a step of
 * difficulty in the school's own order. The school asks nobody's age and never names one on screen;
 * the address of a lesson holds no level either.
 */
import { SUBJECTS, type Subject } from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";

export { LEVELS, isLevel, levelKey, levelFromKey, type Level } from "@/content/schema/levels";

interface Sequenced {
  id: string;
  level: Level;
}

/**
 * All the lessons of a language as one sequence: level by level, and inside a level in the order they
 * were given (the curriculum order). A lesson's "next" is the one after it here, so finishing the last
 * lesson of one level leads on to the first of the next.
 */
export function lessonSequence<T extends Sequenced>(entries: readonly T[]): T[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.level - b.entry.level || a.index - b.index)
    .map(({ entry }) => entry);
}

/** The lesson that follows `id` in the sequence, if any. */
export function nextInSequence<T extends Sequenced>(entries: readonly T[], id: string): T | undefined {
  const sequence = lessonSequence(entries);
  const at = sequence.findIndex((entry) => entry.id === id);
  return at >= 0 ? sequence[at + 1] : undefined;
}

/**
 * One list, grouped by subject in the school's subject order; inside a subject the sequence order holds.
 * Subjects without lessons are left out, so an empty heading never shows.
 */
export function groupBySubject<T extends Sequenced & { subject: Subject }>(entries: readonly T[]): { subject: Subject; lessons: T[] }[] {
  const sequence = lessonSequence(entries);
  return SUBJECTS.map((subject) => ({ subject, lessons: sequence.filter((entry) => entry.subject === subject) })).filter((group) => group.lessons.length > 0);
}

/**
 * Where an address of the school that still carries an old folder name ("3-6", "7-10", "11-15") now
 * lives, or null when the address is not of that shape. Lesson pages used to read
 * /<locale>/learn/<language>/<folder>/<lesson>; they are now /<locale>/learn/<language>/<lesson>, and
 * the folder's own address is the language's list. A lesson's file moved the same way
 * (/content/lessons/<language>/<folder>/<id>.json, now /content/lessons/<language>/<id>.json).
 * Query and fragment are the caller's to keep.
 */
export function pathWithoutFolder(pathname: string): string | null {
  const page = /^\/([^/]+)\/learn\/([^/]+)\/(?:3-6|7-10|11-15)(?:\/([^/]+))?\/?$/.exec(pathname);
  if (page) return `/${page[1]}/learn/${page[2]}${page[3] ? `/${page[3]}` : ""}`;
  const file = /^\/content\/lessons\/([^/]+)\/(?:3-6|7-10|11-15)\/([^/]+\.json)$/.exec(pathname);
  return file ? `/content/lessons/${file[1]}/${file[2]}` : null;
}
