/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The device overlay at the content-loading boundary: the teacher's kept contributions applied on
 * top of the shipped content, for this device only. The loaders (lesson lists, the lesson player,
 * the game maker, the workshop's lexicon) call these functions with what they loaded and get back
 * the teacher's school, with every overlaid thing marked `mine`.
 *
 * Never used for signed or verifiable things: diplomas are built from the shipped curriculum on
 * the server and in src/components/diploma, which do not import this module (a test checks it).
 * Pure: the device's log is read by src/content/use-overlay.ts.
 */
import type { Lesson, LessonIndexEntry } from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";
import { applyAll, curriculumKey, emptyState, lessonKey, targetOf, type SchoolState } from "@/engine/contrib/apply";
import type { Contribution } from "@/engine/contrib/schema";
import type { Game } from "@/engine/blocks/game";
import { parseRefPath } from "@/engine/translation";

/** A lesson-list entry as the overlay returns it. */
export type OverlaidEntry = LessonIndexEntry & {
  /** Changed or made by this device's teacher (shown with the "my changes" mark). */
  mine?: boolean;
  /** Where to play it, when it is not a shipped lesson (the workshop's player). */
  href?: string;
};

const touches = (c: Contribution, language: string, id: string) => {
  const target = targetOf(c);
  return !!target && target.language === language && target.lessonId === id;
};

/** Where a lesson made on this device is played (no static page exists for it). */
export function myLessonHref(locale: string, lesson: Pick<Lesson, "language" | "id">): string {
  return `/${locale}/studio/play?language=${encodeURIComponent(lesson.language)}&id=${encodeURIComponent(lesson.id)}`;
}

/** The lessons made on this device, with their own later changes applied. */
export function myLessons(contributions: readonly Contribution[]): Lesson[] {
  const made = contributions.filter((c): c is Extract<Contribution, { kind: "lesson-new" }> => c.kind === "lesson-new");
  if (made.length === 0) return [];
  const ids = new Set(made.map((c) => lessonKey(c.lesson.language, c.lesson.id)));
  const relevant = contributions.filter((c) => {
    const t = targetOf(c);
    return t && ids.has(lessonKey(t.language, t.lessonId));
  });
  const { state } = applyAll(emptyState(), relevant);
  return Object.values(state.lessons);
}

function entryFromLesson(lesson: Lesson, locale: string): OverlaidEntry {
  const translations: OverlaidEntry["translations"] = {};
  for (const [l, layer] of Object.entries(lesson.translations ?? {})) translations[l] = { title: layer.title, description: layer.description };
  return {
    id: lesson.id,
    language: lesson.language,
    level: lesson.level,
    type: lesson.type,
    subject: lesson.subject,
    title: lesson.title,
    description: lesson.description,
    cefrLevel: lesson.cefrLevel,
    cardCount: lesson.items.length,
    hasAudio: false,
    needsReview: lesson.needsReview,
    path: "",
    mediaUrls: [],
    translations,
    mine: true,
    href: myLessonHref(locale, lesson),
  };
}

/**
 * A level's lesson list with this device's changes: shipped entries that a kept contribution
 * changes are marked and show their new card count and titles; lessons made here are added.
 */
export function overlayEntries(entries: readonly LessonIndexEntry[], language: string, level: Level, contributions: readonly Contribution[], locale: string): OverlaidEntry[] {
  const out: OverlaidEntry[] = entries.map((entry) => {
    const mine = contributions.filter((c) => touches(c, language, entry.id));
    if (mine.length === 0) return entry;
    let cardCount = entry.cardCount;
    const translations = structuredClone(entry.translations ?? {});
    for (const c of mine) {
      if (c.kind === "lesson-edit") for (const op of c.ops) cardCount += op.op === "add-card" ? 1 : op.op === "remove-card" ? -1 : 0;
      if (c.kind === "translation") {
        for (const { path, text } of c.texts) {
          const ref = parseRefPath(path);
          if (ref?.field === "title" || ref?.field === "description") (translations[c.locale] ??= {})[ref.field] = text;
        }
      }
    }
    return { ...entry, cardCount, translations, mine: true };
  });
  for (const lesson of myLessons(contributions)) if (lesson.language === language && lesson.level === level && !out.some((e) => e.id === lesson.id)) out.push(entryFromLesson(lesson, locale));
  return out;
}

/** A level's lesson order: the newest kept order for it (lessons it does not name follow), else the shipped one. */
export function overlayOrder(shipped: readonly string[], language: string, level: Level, contributions: readonly Contribution[]): { order: string[]; mine: boolean } {
  const latest = [...contributions].reverse().find((c) => c.kind === "curriculum" && c.language === language && c.level === level);
  if (!latest || latest.kind !== "curriculum") return { order: [...shipped], mine: false };
  return { order: latest.lessonIds, mine: true };
}

/** One lesson with every kept change to it applied; contributions that no longer apply are reported. */
export function overlayLesson(lesson: Lesson, contributions: readonly Contribution[]): { lesson: Lesson; mine: boolean; failed: string[] } {
  const relevant = contributions.filter((c) => c.kind !== "lesson-new" && touches(c, lesson.language, lesson.id));
  if (relevant.length === 0) return { lesson, mine: false, failed: [] };
  const state: SchoolState = { ...emptyState(), lessons: { [lessonKey(lesson.language, lesson.id)]: lesson } };
  const result = applyAll(state, relevant);
  return { lesson: result.state.lessons[lessonKey(lesson.language, lesson.id)] ?? lesson, mine: result.applied.length > 0, failed: result.failed.map((f) => f.id) };
}

/** The games the teacher kept, newest last. */
export function overlayGames(contributions: readonly Contribution[]): Game[] {
  return applyAll(emptyState(), contributions.filter((c) => c.kind === "game")).state.games as Game[];
}

/** The teacher's own lexicon proposals: "mine, not yet reviewed". The shared lexicon never changes. */
export function overlayLexicon(contributions: readonly Contribution[]): SchoolState["lexicon"] {
  return applyAll(emptyState(), contributions.filter((c) => c.kind === "lexicon")).state.lexicon;
}

export { curriculumKey };

/** What a level's home screen needs, with this device's overlay applied (stops, lesson list). */
export function overlayLevel<S extends { id: string; title: string; emoji?: string; href: string }>(
  input: { stops: readonly S[]; lessons: readonly LessonIndexEntry[] },
  language: string,
  level: Level,
  contributions: readonly Contribution[],
  locale: string,
): { stops: (S | { id: string; title: string; emoji?: string; href: string })[]; lessons: OverlaidEntry[]; mine: boolean } {
  const lessons = overlayEntries(input.lessons, language, level, contributions, locale);
  const made = myLessons(contributions).filter((l) => l.language === language && l.level === level && !input.stops.some((s) => s.id === l.id));
  let stops: (S | { id: string; title: string; emoji?: string; href: string })[] = [
    ...input.stops,
    ...made.map((l) => ({ id: l.id, title: l.title, emoji: l.items.map((c) => c.prompt.emoji ?? c.options?.find((o) => o.emoji)?.emoji ?? c.storyPages?.find((p) => p.emoji)?.emoji).find(Boolean), href: myLessonHref(locale, l) })),
  ];
  const order = overlayOrder(stops.map((s) => s.id), language, level, contributions);
  if (order.mine) {
    const rank = new Map(order.order.map((id, i) => [id, i]));
    stops = [...stops].sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
  }
  return { stops, lessons, mine: order.mine || lessons.some((l) => l.mine) };
}
