/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * How much of the content a child can understand for each pair (learned language × interface
 * locale). Pure: the lexicon lookup is passed in, so the engine stays free of content imports.
 * Gaps are work for native speakers, never something to fill automatically.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import { helperRefs, missingHelpers, originalOf, refPath, translationOf } from "@/engine/translation";

/** True when some word of `text` (written in `language`) has a lexicon word in `locale`. */
export type LexiconMeaning = (text: string, language: string, locale: string) => boolean;

export interface UnclearItem {
  lessonId: string;
  cardId: string;
  /** The learned-language text the child sees with nothing to explain it. */
  text: string;
}

export interface CoverageCell {
  language: string;
  locale: string;
  lessons: number;
  /** Lessons whose every helper field (title, description, hints, explanations) is translated. */
  full: number;
  partial: number;
  none: number;
  helperFields: number;
  translatedFields: number;
  items: number;
  /** Items with no picture, no lexicon meaning and no translated prompt in this locale. */
  unclear: UnclearItem[];
}

/** The text a child must understand on a card (prompt, else the story page). */
function cardText(card: Lesson["items"][number]): string | undefined {
  return card.prompt.text ?? card.storyPages?.map((p) => p.text).join(" ");
}

function hasPicture(card: Lesson["items"][number]): boolean {
  const pictured = (m?: { emoji?: string; imageUrl?: string }) => !!(m?.emoji || m?.imageUrl);
  return pictured(card.prompt) || pictured(card.match) || (card.storyPages ?? []).some(pictured);
}

/** One cell per (learned language, interface locale) pair where the two differ. */
export function translationCoverage(lessons: Lesson[], locales: readonly string[], lexiconMeaning: LexiconMeaning): CoverageCell[] {
  const languages = [...new Set(lessons.map((l) => l.language))].sort();
  const cells: CoverageCell[] = [];
  for (const language of languages) {
    const own = lessons.filter((l) => l.language === language);
    for (const locale of locales) {
      if (locale === language) continue;
      const cell: CoverageCell = { language, locale, lessons: own.length, full: 0, partial: 0, none: 0, helperFields: 0, translatedFields: 0, items: 0, unclear: [] };
      for (const lesson of own) {
        const total = helperRefs(lesson).length;
        const missing = missingHelpers(lesson, locale).length;
        cell.helperFields += total;
        cell.translatedFields += total - missing;
        if (missing === 0) cell.full++;
        else if (missing === total) cell.none++;
        else cell.partial++;
        const layer = lesson.translations?.[locale];
        for (const card of lesson.items) {
          cell.items++;
          const text = cardText(card);
          if (!text || hasPicture(card)) continue;
          const translated = translationOf(layer, { field: "prompt", cardId: card.id }) ?? translationOf(layer, { field: "storyPage", cardId: card.id, page: 0 });
          if (translated || lexiconMeaning(text, language, locale)) continue;
          cell.unclear.push({ lessonId: lesson.id, cardId: card.id, text });
        }
      }
      cells.push(cell);
    }
  }
  return cells;
}

/** Fill-in entries for one locale: every missing helper field with its original text. */
export function fillInList(lessons: Lesson[], locale: string, pathOf: (lesson: Lesson) => string) {
  const out: Record<string, { language: string; file: string; fields: Record<string, { original: string; translation: string }> }> = {};
  for (const lesson of lessons) {
    if (lesson.language === locale) continue;
    const fields: Record<string, { original: string; translation: string }> = {};
    for (const ref of missingHelpers(lesson, locale)) {
      const original = originalOf(lesson, ref);
      if (original) fields[refPath(ref)] = { original, translation: "" };
    }
    if (Object.keys(fields).length > 0) out[`${lesson.language}/${lesson.id}`] = { language: lesson.language, file: pathOf(lesson), fields };
  }
  return out;
}
