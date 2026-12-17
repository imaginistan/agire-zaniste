/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A learning track: a sequenced programme that spans age groups (levels), each made of units.
 * A unit ties together a goal, lessons in each content language, an optional hands-on activity
 * in one of the app's studios, an unplugged (screen-free) activity and a short check for the teacher.
 *
 * Text fields are maps from language code to text. English is the authoring language of the track
 * texts, so "en" is required: it is the original a missing translation falls back to, always
 * labelled with its language. Every other language is optional. Texts flagged needsReview are drafts.
 */
import { z } from "zod";
import { lessonLevelSchema } from "@/content/schema/lesson.schema";

const SLUG = /^[a-z0-9][a-z0-9-]*$/;

export const textSchema = z.record(z.string().min(2), z.string().min(1)).refine((t) => typeof t.en === "string", { message: "every text needs an English fallback" });
export type TrackText = z.infer<typeof textSchema>;

export const STAGES = ["understand", "apply", "create"] as const;
export const DIMENSIONS = ["human", "ethics", "techniques", "design"] as const;
export const ACTIVITY_KINDS = ["game", "lab", "media", "workshop"] as const;

export const activitySchema = z.object({
  kind: z.enum(ACTIVITY_KINDS),
  /** For kind "game": the id of a built-in game template, opened with ?template=<id>. */
  template: z.string().regex(SLUG).optional(),
  text: textSchema,
});

export const unitSchema = z.object({
  id: z.string().regex(SLUG),
  title: textSchema,
  goal: textSchema,
  dimensions: z.array(z.enum(DIMENSIONS)).min(1),
  minutes: z.number().int().min(5).max(120),
  /** Lesson ids per content language; every id must exist in that language and at the level's number. */
  lessons: z.record(z.string(), z.array(z.string().regex(SLUG))).default({}),
  activity: activitySchema.optional(),
  unplugged: textSchema,
  check: textSchema,
});
export type TrackUnit = z.infer<typeof unitSchema>;

export const levelSchema = z.object({
  level: lessonLevelSchema,
  stage: z.enum(STAGES),
  title: textSchema,
  summary: textSchema,
  weeks: z.number().int().min(1).max(52),
  sessionsPerWeek: z.number().int().min(1).max(7),
  units: z.array(unitSchema).min(1),
});
export type TrackLevel = z.infer<typeof levelSchema>;

export const guideSectionSchema = z.object({ id: z.string().regex(SLUG), title: textSchema, body: z.array(textSchema).min(1) });

export const trackSchema = z
  .object({
    version: z.literal(1),
    id: z.string().regex(SLUG),
    subject: z.string(),
    title: textSchema,
    intro: textSchema,
    framework: z.object({ name: z.string(), url: z.string().url(), note: textSchema }),
    contentLanguages: z.array(z.string()).min(1),
    levels: z.array(levelSchema).min(1),
    guide: z.array(guideSectionSchema).default([]),
    needsReview: z.boolean().default(true),
  })
  .superRefine((track, ctx) => {
    const ids = new Set<string>();
    for (const level of track.levels)
      for (const unit of level.units) {
        if (ids.has(unit.id)) ctx.addIssue({ code: "custom", message: `duplicate unit id ${unit.id}` });
        ids.add(unit.id);
      }
  });
export type Track = z.infer<typeof trackSchema>;

/**
 * The text for a UI locale: the locale itself; else the language the child is learning (one of
 * the pair, never a third language); else the English original. The caller labels any text whose
 * `lang` is not the locale. No variety stands in for another (Kurmanji is not Sorani).
 */
export function pickText(text: TrackText, locale: string, learned?: string): { text: string; lang: string } {
  for (const lang of [locale, learned]) if (lang && text[lang]) return { text: text[lang], lang };
  return { text: text.en, lang: "en" };
}

/** Every unit of a track with the level it belongs to, in teaching order. */
export function unitsInOrder(track: Track): { level: TrackLevel; unit: TrackUnit; index: number }[] {
  let index = 0;
  return track.levels.flatMap((level) => level.units.map((unit) => ({ level, unit, index: index++ })));
}
