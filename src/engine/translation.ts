/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Which language a lesson's helper text is shown in. Two languages meet in every lesson: the one
 * the child learns (the lesson's `language`) and the one the interface speaks (the route locale).
 * Taught text always stays in the learned language. Helper text (title, description, hint,
 * explanation, the meaning of a prompt) is shown in the interface language when the lesson's
 * translation layer has it; otherwise the original is shown and marked with its own language.
 * There is no third language: nothing ever falls back to English, Turkish or Kurmanji.
 * Pure functions, no React, no I/O.
 */
import type { Lesson, LessonIndexEntry } from "@/content/schema/lesson.schema";

/** A helper field of a lesson or of one of its cards. */
export type HelperRef =
  | { field: "title" | "description" }
  | { field: "group"; groupId: string }
  | { field: "prompt" | "match" | "hint" | "explanation"; cardId: string }
  | { field: "option"; cardId: string; optionId: string }
  | { field: "storyPage"; cardId: string; page: number };

export interface ResolvedText {
  text: string;
  /** Language code the text is written in: the interface locale or the lesson language, nothing else. */
  language: string;
  /** True when the text is the original shown in place of a missing translation (the UI labels it). */
  fallback: boolean;
}

type Layer = NonNullable<Lesson["translations"]>[string];

/** The translation of one helper field into `locale`, or undefined when nobody has written it. */
export function translationOf(layer: Layer | undefined, ref: HelperRef): string | undefined {
  if (!layer) return undefined;
  switch (ref.field) {
    case "title":
    case "description":
      return layer[ref.field];
    case "group":
      return layer.groups?.[ref.groupId];
    case "option":
      return layer.items?.[ref.cardId]?.options?.[ref.optionId];
    case "storyPage":
      return layer.items?.[ref.cardId]?.storyPages?.[String(ref.page)];
    default:
      return layer.items?.[ref.cardId]?.[ref.field];
  }
}

/** The original text of a helper field in the lesson's own language. */
export function originalOf(lesson: Pick<Lesson, "title" | "description" | "items" | "groups">, ref: HelperRef): string | undefined {
  if (ref.field === "group") return lesson.groups?.find((g) => g.id === ref.groupId)?.label;
  if (!("cardId" in ref)) return lesson[ref.field];
  const cardId = ref.cardId;
  const card = lesson.items.find((c) => c.id === cardId);
  if (!card) return undefined;
  switch (ref.field) {
    case "prompt":
      return card.prompt.text;
    case "match":
      return card.match?.text;
    case "option":
      return card.options?.find((o) => o.id === ref.optionId)?.text;
    case "storyPage":
      return card.storyPages?.[ref.page]?.text;
    default:
      return card[ref.field];
  }
}

/**
 * Helper text for the interface locale: the translation when it exists, otherwise the original
 * marked as a fallback (when the interface speaks another language), or null when there is no text.
 * `original` lets the caller pass the text as displayed (e.g. converted to the child's script).
 */
export function resolveHelper(
  lesson: Pick<Lesson, "language" | "title" | "description" | "items" | "groups" | "translations">,
  locale: string,
  ref: HelperRef,
  original: string | undefined = originalOf(lesson, ref),
): ResolvedText | null {
  if (locale !== lesson.language) {
    const translated = translationOf(lesson.translations?.[locale], ref);
    if (translated) return { text: translated, language: locale, fallback: false };
  }
  if (!original) return null;
  return { text: original, language: lesson.language, fallback: locale !== lesson.language };
}

/**
 * The meaning of TAUGHT text (a prompt, an option, a story page) in the interface language, shown
 * next to the original on request. Only a real translation: the original is already on screen.
 */
export function meaningOf(lesson: Pick<Lesson, "language" | "translations">, locale: string, ref: HelperRef): string | undefined {
  if (locale === lesson.language) return undefined;
  return translationOf(lesson.translations?.[locale], ref);
}

/** True when the card has any meaning in `locale` that the child can reveal (prompt, options, pages, match). */
export function cardHasMeanings(lesson: Pick<Lesson, "language" | "translations">, locale: string, cardId: string): boolean {
  if (locale === lesson.language) return false;
  const t = lesson.translations?.[locale]?.items?.[cardId];
  return !!t && !!(t.prompt || t.match || Object.keys(t.options ?? {}).length || Object.keys(t.storyPages ?? {}).length);
}

/** Lesson-list title/description for the interface locale, with the same rule as resolveHelper. */
export function resolveEntryText(entry: Pick<LessonIndexEntry, "language" | "title" | "description" | "translations">, locale: string, field: "title" | "description"): ResolvedText {
  const translated = locale === entry.language ? undefined : entry.translations?.[locale]?.[field];
  if (translated) return { text: translated, language: locale, fallback: false };
  return { text: entry[field], language: entry.language, fallback: locale !== entry.language };
}

/** Every helper field of a lesson that has original text, in reading order. */
export function helperRefs(lesson: Pick<Lesson, "title" | "description" | "items" | "groups">): HelperRef[] {
  const refs: HelperRef[] = [{ field: "title" }];
  if (lesson.description) refs.push({ field: "description" });
  for (const card of lesson.items) {
    if (card.hint) refs.push({ field: "hint", cardId: card.id });
    if (card.explanation) refs.push({ field: "explanation", cardId: card.id });
  }
  return refs;
}

/** Helper fields still missing in `locale`, as dotted paths into the translation layer. */
export function missingHelpers(lesson: Pick<Lesson, "language" | "title" | "description" | "items" | "groups" | "translations">, locale: string): HelperRef[] {
  if (locale === lesson.language) return [];
  return helperRefs(lesson).filter((ref) => !translationOf(lesson.translations?.[locale], ref));
}

/** "items.c1.hint" style path of a helper field inside one locale's translation layer. */
export function refPath(ref: HelperRef): string {
  switch (ref.field) {
    case "title":
    case "description":
      return ref.field;
    case "group":
      return `groups.${ref.groupId}`;
    case "option":
      return `items.${ref.cardId}.options.${ref.optionId}`;
    case "storyPage":
      return `items.${ref.cardId}.storyPages.${ref.page}`;
    default:
      return `items.${ref.cardId}.${ref.field}`;
  }
}

/** Inverse of refPath; undefined for a path that names no helper field. */
export function parseRefPath(path: string): HelperRef | undefined {
  const parts = path.split(".");
  if (parts.length === 1 && (parts[0] === "title" || parts[0] === "description")) return { field: parts[0] };
  if (parts.length === 2 && parts[0] === "groups") return { field: "group", groupId: parts[1] };
  if (parts[0] !== "items" || parts.length < 3) return undefined;
  const cardId = parts[1];
  if (parts.length === 3 && ["prompt", "match", "hint", "explanation"].includes(parts[2])) return { field: parts[2] as "prompt", cardId };
  if (parts.length === 4 && parts[2] === "options") return { field: "option", cardId, optionId: parts[3] };
  if (parts.length === 4 && parts[2] === "storyPages" && /^\d+$/.test(parts[3])) return { field: "storyPage", cardId, page: Number(parts[3]) };
  return undefined;
}

/** Writes one translation into a lesson's layer (returns a new lesson; the input is not changed). */
export function withTranslation<T extends Pick<Lesson, "translations">>(lesson: T, locale: string, ref: HelperRef, text: string): T {
  const layers = structuredClone(lesson.translations ?? {});
  const layer = (layers[locale] ??= {});
  const card = (id: string) => ((layer.items ??= {})[id] ??= {});
  switch (ref.field) {
    case "title":
    case "description":
      layer[ref.field] = text;
      break;
    case "group":
      (layer.groups ??= {})[ref.groupId] = text;
      break;
    case "option":
      (card(ref.cardId).options ??= {})[ref.optionId] = text;
      break;
    case "storyPage":
      (card(ref.cardId).storyPages ??= {})[String(ref.page)] = text;
      break;
    default:
      card(ref.cardId)[ref.field] = text;
  }
  return { ...lesson, translations: layers };
}
