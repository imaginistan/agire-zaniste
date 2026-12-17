/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Artefacts: what a learner made for an evidence item, as canonical JSON text. The text is what
 * is hashed into the signed entry and what travels to reviewers, so the same work always gives
 * the same hash. Pure: the caller reads the studio draft or the form and passes it in.
 *
 * Artefacts built from the studio draft are checked with the lesson schema first (a draft can
 * hold anything a model produced), and nothing that is not part of the work is copied in.
 */
import { z } from "zod";
import { canonicalize } from "@/credentials/encoding";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import type { AcademyEvidence } from "@/content/schema/academy.schema";

export type ArtefactProblem =
  | "no-draft"
  | "invalid-lesson"
  | "no-translation"
  | "too-few-recordings"
  | "too-short"
  | "too-few-lessons"
  | "not-confirmed";

export type ArtefactResult =
  | { ok: true; text: string; artefact: Artefact }
  | { ok: false; problem: ArtefactProblem; have?: number; need?: number };

const lessonRefSchema = z.strictObject({
  language: z.string().min(2).max(32),
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
});
export type LessonRef = z.infer<typeof lessonRefSchema>;

const MAX_TEXT = 20_000;

export const artefactSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("read-confirmation"),
    moduleSha256: z.string().regex(/^[0-9a-f]{64}$/),
    readingSha256: z.string().regex(/^[0-9a-f]{64}$/),
    language: z.string().min(2).max(32),
  }),
  z.strictObject({ type: z.literal("studio-lesson"), lesson: z.unknown() }),
  z.strictObject({
    type: z.literal("translation"),
    lessonId: z.string().min(1).max(80),
    lessonLanguage: z.string().min(2).max(32),
    locale: z.string().min(2).max(32),
    layer: z.record(z.string(), z.unknown()),
  }),
  z.strictObject({
    type: z.literal("recording"),
    lessonId: z.string().min(1).max(80),
    language: z.string().min(2).max(32),
    recordings: z
      .array(
        z.strictObject({
          slot: z.string().min(1).max(200),
          label: z.string().max(400),
          audioData: z.string().regex(/^data:audio\/[a-z0-9.+-]+(;[a-z0-9=.+-]+)*;base64,[A-Za-z0-9+/=]+$/),
        }),
      )
      .min(1)
      .max(240),
  }),
  z.strictObject({ type: z.literal("lesson-review"), lesson: lessonRefSchema, text: z.string().min(1).max(MAX_TEXT) }),
  z.strictObject({
    type: z.literal("sequence"),
    lessons: z.array(lessonRefSchema).min(1).max(40),
    rationale: z.string().min(1).max(MAX_TEXT),
  }),
  z.strictObject({ type: z.literal("reflection"), text: z.string().min(1).max(MAX_TEXT) }),
]);
export type Artefact = z.infer<typeof artefactSchema>;

function done(artefact: Artefact): ArtefactResult {
  return { ok: true, artefact, text: canonicalize(artefact) };
}

/** Parses an artefact text that arrived from another device; null when it is not one. */
export function parseArtefact(text: string): Artefact | null {
  try {
    const parsed = artefactSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function minimumOf(item: AcademyEvidence, fallback: number): number {
  return item.minimum ?? fallback;
}

export function readConfirmation(input: {
  moduleSha256: string;
  readingSha256: string;
  language: string;
  confirmed: boolean;
}): ArtefactResult {
  if (!input.confirmed) return { ok: false, problem: "not-confirmed" };
  return done({
    type: "read-confirmation",
    moduleSha256: input.moduleSha256,
    readingSha256: input.readingSha256,
    language: input.language,
  });
}

function checkedDraft(draft: unknown): { ok: true; lesson: Lesson } | { ok: false; problem: ArtefactProblem } {
  if (draft === null || draft === undefined) return { ok: false, problem: "no-draft" };
  const parsed = parseLesson(draft);
  return parsed.ok ? { ok: true, lesson: parsed.lesson } : { ok: false, problem: "invalid-lesson" };
}

/** The studio draft lesson itself. */
export function studioLesson(draft: unknown): ArtefactResult {
  const checked = checkedDraft(draft);
  if (!checked.ok) return checked;
  return done({ type: "studio-lesson", lesson: checked.lesson });
}

/**
 * One translation layer of the studio draft: the one for `preferredLocale` when it exists,
 * otherwise the fullest one. The lesson's own language never counts as a translation.
 */
export function translationLayer(draft: unknown, preferredLocale: string): ArtefactResult {
  const checked = checkedDraft(draft);
  if (!checked.ok) return checked;
  const { lesson } = checked;
  const layers = Object.entries(lesson.translations ?? {}).filter(
    ([locale, layer]) => locale !== lesson.language && Object.keys(layer).length > 0,
  );
  if (layers.length === 0) return { ok: false, problem: "no-translation" };
  const size = (layer: unknown) => canonicalize(layer).length;
  const [locale, layer] =
    layers.find(([l]) => l === preferredLocale) ?? [...layers].sort((a, b) => size(b[1]) - size(a[1]))[0];
  return done({
    type: "translation",
    lessonId: lesson.id,
    lessonLanguage: lesson.language,
    locale,
    layer: layer as Record<string, unknown>,
  });
}

/** Every recording in the studio draft, by slot, in card order. */
export function recordings(draft: unknown, item: AcademyEvidence): ArtefactResult {
  const checked = checkedDraft(draft);
  if (!checked.ok) return checked;
  const { lesson } = checked;
  const found: { slot: string; label: string; audioData: string }[] = [];
  const add = (slot: string, label: string | undefined, audioData: string | null | undefined) => {
    if (typeof audioData === "string" && audioData.startsWith("data:audio/"))
      found.push({ slot, label: (label ?? "").slice(0, 400), audioData });
  };
  for (const card of lesson.items) {
    add(`${card.id}/prompt`, card.prompt.text ?? card.id, card.prompt.audioData);
    card.options?.forEach((o) => add(`${card.id}/option/${o.id}`, o.text ?? o.id, o.audioData));
    card.storyPages?.forEach((p, j) => add(`${card.id}/page/${j}`, p.text, p.audioData));
  }
  const need = minimumOf(item, 1);
  if (found.length < need) return { ok: false, problem: "too-few-recordings", have: found.length, need };
  return done({ type: "recording", lessonId: lesson.id, language: lesson.language, recordings: found });
}

/** Characters of text, counted as a reader sees them (grapheme-agnostic code points, trimmed). */
export function textLength(text: string): number {
  return [...text.trim()].length;
}

export function lessonReview(input: { lesson: LessonRef | null; text: string }, item: AcademyEvidence): ArtefactResult {
  const need = minimumOf(item, 200);
  const have = textLength(input.text);
  if (!input.lesson) return { ok: false, problem: "too-few-lessons", have: 0, need: 1 };
  if (have < need) return { ok: false, problem: "too-short", have, need };
  return done({ type: "lesson-review", lesson: lessonRefSchema.parse(input.lesson), text: input.text.trim() });
}

export function sequence(input: { lessons: LessonRef[]; rationale: string }, item: AcademyEvidence): ArtefactResult {
  const need = minimumOf(item, 3);
  const unique = input.lessons.filter(
    (l, i, all) => all.findIndex((o) => o.language === l.language && o.id === l.id) === i,
  );
  if (unique.length < need) return { ok: false, problem: "too-few-lessons", have: unique.length, need };
  if (textLength(input.rationale) < 40)
    return { ok: false, problem: "too-short", have: textLength(input.rationale), need: 40 };
  return done({
    type: "sequence",
    lessons: unique.map((l) => lessonRefSchema.parse(l)),
    rationale: input.rationale.trim(),
  });
}

export function reflection(text: string, item: AcademyEvidence): ArtefactResult {
  const need = minimumOf(item, 300);
  const have = textLength(text);
  if (have < need) return { ok: false, problem: "too-short", have, need };
  return done({ type: "reflection", text: text.trim() });
}
