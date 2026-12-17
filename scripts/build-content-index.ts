/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Generates content/index.json from the lesson files so the app never scans
 * the file system at runtime. Run after adding or editing lessons:
 *
 *   npm run content:index
 */
import { existsSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { CONTENT_DIR, readJson, walkLessonFiles } from "./lib/content-files";
import type { ZenodoRecords } from "../src/lib/zenodo/deposit";
import { contentIndexSchema, parseLesson, type Lesson, type LessonIndexEntry } from "../src/content/schema/lesson.schema";

const zenodoPath = join(CONTENT_DIR, "zenodo-records.json");
const zenodo: ZenodoRecords = existsSync(zenodoPath) ? (readJson(zenodoPath) as ZenodoRecords) : {};
const lessons: LessonIndexEntry[] = [];

for (const file of walkLessonFiles()) {
  const parsed = parseLesson(readJson(file));
  if (!parsed.ok) {
    console.error(`build-content-index: skipping invalid lesson ${file}; run validate:content for details`);
    process.exitCode = 1;
    continue;
  }
  const lesson = parsed.lesson;
  const mediaUrls = new Set<string>();
  let hasAudio = false;
  const collect = (m: { imageUrl?: string; audioUrl?: string | null }) => {
    if (m.imageUrl) mediaUrls.add(m.imageUrl);
    if (m.audioUrl) {
      mediaUrls.add(m.audioUrl);
      hasAudio = true;
    }
  };
  for (const card of lesson.items) {
    collect(card.prompt);
    card.options?.forEach(collect);
    card.storyPages?.forEach(collect);
    if (card.match) collect(card.match);
  }
  lessons.push({
    id: lesson.id,
    language: lesson.language,
    level: lesson.level,
    type: lesson.type,
    subject: lesson.subject,
    title: lesson.title,
    description: lesson.description,
    cefrLevel: lesson.cefrLevel,
    cardCount: lesson.items.length,
    hasAudio,
    needsReview: lesson.needsReview,
    doi: zenodo[`${lesson.language}/${lesson.id}`]?.conceptDoi,
    path: relative(CONTENT_DIR, file).split("\\").join("/"),
    mediaUrls: [...mediaUrls].sort(),
    translations: indexTranslations(lesson.translations),
  });
}

/** Title and description per interface locale, so lesson lists can show them without loading lessons. */
function indexTranslations(layers: Lesson["translations"]): LessonIndexEntry["translations"] {
  const out: NonNullable<LessonIndexEntry["translations"]> = {};
  for (const [locale, layer] of Object.entries(layers ?? {})) {
    if (layer.title || layer.description) out[locale] = { ...(layer.title ? { title: layer.title } : {}), ...(layer.description ? { description: layer.description } : {}) };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

const index = contentIndexSchema.parse({ generatedAt: new Date().toISOString(), lessons });
writeFileSync(join(CONTENT_DIR, "index.json"), JSON.stringify(index, null, 2) + "\n");
console.log(`build-content-index: wrote ${lessons.length} lessons to content/index.json`);
