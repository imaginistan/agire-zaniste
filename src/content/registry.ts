/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Typed, validated access to the static content registry files that ship with
 * the build: the language list and the generated lesson index. Both are plain
 * JSON imports, so they work in server components, client components and the
 * service worker alike without touching the file system.
 */
import languagesJson from "@content/languages.json";
import indexJson from "@content/index.json";
import {
  contentIndexSchema,
  languageRegistrySchema,
  type ContentIndex,
  type Language,
  type LessonIndexEntry,
} from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";

export const languages: Language[] = languageRegistrySchema.parse(languagesJson);
export const contentIndex: ContentIndex = contentIndexSchema.parse(indexJson);

export function getLanguage(code: string): Language | undefined {
  return languages.find((l) => l.code === code);
}

export function listLessons(language: string, level?: Level): LessonIndexEntry[] {
  return contentIndex.lessons.filter((l) => l.language === language && (level ? l.level === level : true));
}

export function findLessonEntry(language: string, lessonId: string): LessonIndexEntry | undefined {
  return contentIndex.lessons.find((l) => l.language === language && l.id === lessonId);
}

/** Public URL (served by app/content/[...path]) of a lesson JSON file. */
export function lessonUrl(entry: Pick<LessonIndexEntry, "path">): string {
  return `/content/${entry.path}`;
}
