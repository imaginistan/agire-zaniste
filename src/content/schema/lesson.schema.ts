/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Lesson content schema. This is the contract between the content folder
 * (`content/lessons/<language>/<id>.json`), the game engine and the
 * teacher studio. The JSON Schema export in `content/schema/lesson.schema.json`
 * is generated from this file by `npm run content:schema`.
 */
import { z } from "zod";
import { UI_LOCALES } from "@/i18n/config";
import { SOURCE_LICENCES } from "@/content/schema/source-licences";
import { checkItemProvenance, itemProvenanceSchema } from "@/content/schema/provenance.schema";
import { LEVELS, upgradeAgeGroup, type Level } from "@/content/schema/levels";

export { LEVELS, type Level };

export const SCHEMA_VERSION = "1.0" as const;
/** A difficulty step, 1 to 3 (src/content/schema/levels.ts). The school asks nobody's age. */
export const lessonLevelSchema = z.literal([...LEVELS]);
export const LESSON_TYPES = ["vocabulary", "story", "logic", "steps", "song", "memory", "sort"] as const;
/** Types played with tap-to-answer cards and the scoring engine in src/engine/session.ts. */
export const QUIZ_TYPES = ["vocabulary", "story", "logic", "steps"] as const;
/** Creative activities with their own small engines (src/engine/activities). */
export const ACTIVITY_TYPES = ["song", "memory", "sort"] as const;
export const SUBJECTS = [
  "language",
  "math",
  "physics",
  "chemistry",
  "biology",
  "ai",
  "nature",
  "music",
  "art",
  "history",
  "life-skills",
  "other",
] as const;
export const ATTRIBUTIONS = ["name", "pseudonym", "collective"] as const;
export const CEFR_LEVELS = ["pre-A1", "A1", "A2", "B1"] as const;

/** 200 KB of base64 audio per card keeps draft lessons small enough for IndexedDB and PR payloads. */
export const MAX_AUDIO_DATA_CHARS = 280_000;

const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9-]*$/, "ids are lowercase kebab-case");

const audioDataSchema = z
  .string()
  .max(MAX_AUDIO_DATA_CHARS)
  .regex(/^data:audio\/[a-z0-9.+-]+(;codecs=[^;]+)?;base64,/, "audioData must be a base64 audio data URI")
  .nullable()
  .optional();

/**
 * Lesson media live on this school's own address, under /content/. Absolute URLs are refused so
 * a lesson (from a package, a model or the studio) cannot make a child's device call another host.
 */
export const CONTENT_URL_PATTERN = /^\/content(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+$/;
const contentUrlSchema = z.string().max(512).regex(CONTENT_URL_PATTERN, "media URLs must be paths under /content/");

/** Language codes as used in folder names, branch names and URLs. */
export const LANGUAGE_CODE_PATTERN = /^[a-z][a-z0-9-]{1,31}$/;

const mediaFields = {
  /** Path under /content/ (for example /content/assets/<language>/sun.png). */
  imageUrl: contentUrlSchema.optional(),
  /** Emoji shown as the picture when no image file exists. */
  emoji: z.string().max(16).optional(),
  /** Path under /content/audio/... ; null means "no recording yet". */
  audioUrl: contentUrlSchema.nullable().optional(),
  /** Only used while a lesson is a draft in the studio; stripped on publish. */
  audioData: audioDataSchema,
};

export const promptSchema = z.object({
  text: z.string().max(500).optional(),
  ...mediaFields,
});

export const optionSchema = z.object({
  id: idSchema,
  text: z.string().max(200).optional(),
  ...mediaFields,
});

export const storyPageSchema = z.object({
  text: z.string().min(1).max(1000),
  ...mediaFields,
});

export const sortGroupSchema = z.object({
  id: idSchema,
  label: z.string().min(1).max(60),
  emoji: z.string().max(16).optional(),
});

export const cardSchema = z.object({
  id: idSchema,
  prompt: promptSchema,
  /** memory: the other half of the pair (word ↔ picture, question ↔ answer). */
  match: promptSchema.optional(),
  /** sort: the id of the group this item belongs to. */
  group: idSchema.optional(),
  options: z.array(optionSchema).min(2).max(6).optional(),
  correctOptionId: idSchema.optional(),
  storyPages: z.array(storyPageSchema).min(1).max(20).optional(),
  hint: z.string().max(300).optional(),
  explanation: z.string().max(500).optional(),
});

/** A translated helper string: never empty, never only spaces. */
const translatedText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => s.trim().length > 0, "a translation must not be empty (leave the field out instead)");

/**
 * Helper text for one card in one interface language. Keys are the card's own fields; options and
 * story pages are keyed by option id and by page number (0-based), so a translation always points
 * at one exact original. Unknown fields are rejected so a typo ("hnit") never disappears silently.
 */
export const cardTranslationSchema = z
  .object({
    /** Meaning of the prompt: shown on request, under the learned-language text (needs the original). */
    prompt: translatedText(500).optional(),
    /** Meaning of the memory pair's second half. */
    match: translatedText(500).optional(),
    /** May exist without a hint in the lesson language: help written only in this interface language. */
    hint: translatedText(300).optional(),
    explanation: translatedText(500).optional(),
    options: z.record(idSchema, translatedText(200)).optional(),
    storyPages: z.record(z.string().regex(/^\d{1,2}$/, "story pages are numbered 0, 1, 2 …"), translatedText(1000)).optional(),
  })
  .strict();

/**
 * One interface language's helper text for a lesson. Sparse: whatever is missing is shown in the
 * lesson's own language, labelled with that language (src/engine/translation.ts).
 */
export const lessonTranslationSchema = z
  .object({
    title: translatedText(120).optional(),
    description: translatedText(500).optional(),
    /** sort: basket labels by group id. */
    groups: z.record(idSchema, translatedText(60)).optional(),
    items: z.record(idSchema, cardTranslationSchema).optional(),
  })
  .strict();

export const contributorSchema = z.object({
  /** The name shown publicly and written into permanent archives (a pseudonym when attribution is "pseudonym"). */
  name: z.string().min(1).max(120),
  /**
   * How the teacher chose to appear in permanent records (Zenodo DOI, git history):
   * their real name, a pseudonym, or the anonymous teacher collective.
   */
  attribution: z.enum(ATTRIBUTIONS).default("name"),
  /** Optional ORCID iD (0000-0000-0000-0000), only with attribution "name". */
  orcid: z
    .string()
    .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "ORCID iD looks like 0000-0002-1825-0097")
    .optional(),
  /**
   * Anonymous, stable teacher id ("t-" + 10 base32 chars) derived from a secret key kept on the
   * teacher's device (src/lib/teacher-id.ts). Links lessons by the same person without revealing who.
   */
  teacherId: z.string().regex(/^t-[a-z2-7]{10}$/, "teacherId looks like t-k7qa2m3xpe").optional(),
  githubHandle: z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/, "GitHub user names are letters, digits and hyphens").optional(),
  role: z.string().max(120).optional(),
});

/**
 * The older, shorter form of a lesson's or book's provenance (title, author, address, language,
 * licence), written by the translator's workbench before the one provenance model existed
 * (src/content/schema/provenance.schema.ts). Still read, mapped onto that model and held to the
 * same rules, so a file exported earlier keeps its credit instead of losing it silently. New files
 * use `provenance`.
 */
export const adaptedFromSchema = z.strictObject({
  how: z.enum(["translated", "adapted"]),
  title: z.string().min(1).max(200),
  author: z.string().max(120).optional(),
  url: z
    .string()
    .max(500)
    .regex(/^https?:\/\/[^\s<>"]+$/, "a web address starting with https://")
    .optional(),
  /** The source language: a code, or the name the translator typed for a language the school does not have. */
  language: z.string().min(1).max(60),
  licence: z.enum(SOURCE_LICENCES),
});
export type AdaptedFrom = z.infer<typeof adaptedFromSchema>;

export const rewardsSchema = z.object({
  starsPerCorrect: z.number().int().min(1).max(10),
  bonusForPerfect: z.number().int().min(0).max(20),
});

const lessonObjectSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    id: idSchema,
    language: z.string().regex(LANGUAGE_CODE_PATTERN, "language codes are lowercase letters, digits and hyphens"),
    /** How far along the school's order the lesson stands: 1, 2 or 3. */
    level: lessonLevelSchema,
    type: z.enum(LESSON_TYPES),
    subject: z.enum(SUBJECTS).default("language"),
    title: z.string().min(1).max(120),
    description: z.string().max(500),
    cefrLevel: z.enum(CEFR_LEVELS).optional(),
    contributor: contributorSchema,
    /** Set when the lesson, or something in it, comes from another work (src/content/schema/provenance.schema.ts). */
    provenance: itemProvenanceSchema.optional(),
    /** The older form of `provenance`; see adaptedFromSchema. */
    adaptedFrom: adaptedFromSchema.optional(),
    license: z.literal("CC-BY-SA-4.0"),
    version: z.number().int().min(1),
    createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/, "createdAt must be an ISO 8601 date"),
    needsReview: z.boolean(),
    rewards: rewardsSchema,
    /**
     * Hand-checked spellings that override the automatic script conversion,
     * keyed by target script, then by the original text. Example:
     * { "Arab": { "min": "مِن" } }
     */
    scriptOverrides: z.record(z.enum(["Latn", "Arab"]), z.record(z.string(), z.string())).optional(),
    /** sort: the 2–4 baskets items are sorted into. */
    groups: z.array(sortGroupSchema).min(2).max(4).optional(),
    items: z.array(cardSchema).min(3).max(60),
    /**
     * Optional translation layer, keyed by interface locale: meanings, hints, explanations, titles
     * in the language the child reads the interface in. The taught text itself never moves here.
     */
    translations: z.record(z.string(), lessonTranslationSchema).optional(),
  })
  .superRefine((lesson, ctx) => {
    checkTranslations(lesson, ctx);
    checkItemProvenance(lesson, ctx);
    if (lesson.type === "sort" && !lesson.groups?.length) {
      ctx.addIssue({ code: "custom", path: ["groups"], message: "sort lessons need 2–4 groups" });
    }
    const seen = new Set<string>();
    lesson.items.forEach((card, index) => {
      if (seen.has(card.id)) {
        ctx.addIssue({ code: "custom", path: ["items", index, "id"], message: `duplicate card id "${card.id}"` });
      }
      seen.add(card.id);

      const hasOptions = Array.isArray(card.options) && card.options.length > 0;
      if (hasOptions) {
        const optionIds = new Set(card.options!.map((o) => o.id));
        if (optionIds.size !== card.options!.length) {
          ctx.addIssue({ code: "custom", path: ["items", index, "options"], message: "option ids must be unique" });
        }
        if (!card.correctOptionId || !optionIds.has(card.correctOptionId)) {
          ctx.addIssue({
            code: "custom",
            path: ["items", index, "correctOptionId"],
            message: "correctOptionId must reference one of the options",
          });
        }
      }

      switch (lesson.type) {
        case "story":
        case "steps":
          if (!hasOptions && !card.storyPages?.length) {
            ctx.addIssue({ code: "custom", path: ["items", index], message: `${lesson.type} cards need storyPages or options` });
          }
          break;
        case "song":
          if (!card.prompt.text) ctx.addIssue({ code: "custom", path: ["items", index, "prompt", "text"], message: "each song line needs its text" });
          break;
        case "memory":
          if (!card.match || (!card.match.text && !card.match.emoji && !card.match.imageUrl)) {
            ctx.addIssue({ code: "custom", path: ["items", index, "match"], message: "memory cards need a match (text, emoji or image)" });
          }
          if (!card.prompt.text && !card.prompt.emoji && !card.prompt.imageUrl) {
            ctx.addIssue({ code: "custom", path: ["items", index, "prompt"], message: "memory cards need something to show" });
          }
          break;
        case "sort":
          if (!card.group || !lesson.groups?.some((g) => g.id === card.group)) {
            ctx.addIssue({ code: "custom", path: ["items", index, "group"], message: "sort items need a group that exists in lesson.groups" });
          }
          break;
        default:
          if (!hasOptions) {
            ctx.addIssue({
              code: "custom",
              path: ["items", index, "options"],
              message: `${lesson.type} cards need options and a correctOptionId`,
            });
          }
      }
    });
  });

/**
 * The lesson as the school reads it. A lesson written before levels (with an `ageGroup` folder name
 * instead of a `level`) is read as the level that folder stood for; the old field is never kept.
 * `lessonObjectSchema` is the shape that is written (and exported as JSON Schema).
 */
export const lessonSchema = z.preprocess(upgradeAgeGroup, lessonObjectSchema);
export { lessonObjectSchema };

/** Every translation must point at an existing original in a known interface locale. */
function checkTranslations(
  lesson: { language: string; items: z.infer<typeof cardSchema>[]; groups?: { id: string }[]; translations?: Record<string, z.infer<typeof lessonTranslationSchema>> },
  ctx: z.RefinementCtx,
) {
  if (!lesson.translations) return;
  const cards = new Map(lesson.items.map((c) => [c.id, c]));
  const groups = new Set((lesson.groups ?? []).map((g) => g.id));
  for (const [locale, layer] of Object.entries(lesson.translations)) {
    const at = (...path: (string | number)[]) => ["translations", locale, ...path];
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    if (!(UI_LOCALES as readonly string[]).includes(locale)) issue(at(), `"${locale}" is not an interface locale (${UI_LOCALES.join(", ")})`);
    if (locale === lesson.language) issue(at(), "the lesson's own language needs no translation");
    if (Object.keys(layer).length === 0) issue(at(), "empty translation: leave the locale out instead");
    for (const id of Object.keys(layer.groups ?? {})) if (!groups.has(id)) issue(at("groups", id), `unknown group id "${id}"`);
    for (const [cardId, t] of Object.entries(layer.items ?? {})) {
      const card = cards.get(cardId);
      if (!card) {
        issue(at("items", cardId), `unknown card id "${cardId}"`);
        continue;
      }
      if (Object.keys(t).length === 0) issue(at("items", cardId), "empty card translation: leave the card out instead");
      if (t.prompt && !card.prompt.text) issue(at("items", cardId, "prompt"), "the card has no prompt text to translate");
      if (t.match && !card.match?.text) issue(at("items", cardId, "match"), "the card has no match text to translate");
      // A hint or explanation may exist only in the interface language a teacher wrote it in
      // (help for those children); children in other interfaces then simply see none.
      for (const id of Object.keys(t.options ?? {})) {
        const option = card.options?.find((o) => o.id === id);
        if (!option) issue(at("items", cardId, "options", id), `unknown option id "${id}"`);
        else if (!option.text) issue(at("items", cardId, "options", id), `option "${id}" has no text to translate`);
      }
      for (const page of Object.keys(t.storyPages ?? {}))
        if (Number(page) >= (card.storyPages?.length ?? 0)) issue(at("items", cardId, "storyPages", page), `the card has no story page ${page}`);
    }
  }
}

export type Lesson = z.infer<typeof lessonSchema>;
export type LessonTranslation = z.infer<typeof lessonTranslationSchema>;
export type CardTranslation = z.infer<typeof cardTranslationSchema>;
export type LessonInput = z.input<typeof lessonObjectSchema>;
export type SortGroup = z.infer<typeof sortGroupSchema>;
export type Subject = (typeof SUBJECTS)[number];
export type Attribution = (typeof ATTRIBUTIONS)[number];

export function isActivityType(type: LessonType): type is (typeof ACTIVITY_TYPES)[number] {
  return (ACTIVITY_TYPES as readonly string[]).includes(type);
}
export type Card = z.infer<typeof cardSchema>;
export type CardOption = z.infer<typeof optionSchema>;
export type StoryPage = z.infer<typeof storyPageSchema>;
export type LessonType = (typeof LESSON_TYPES)[number];
export type CefrLevel = (typeof CEFR_LEVELS)[number];

/** Parses unknown input into a Lesson or returns a readable list of problems. */
export function parseLesson(input: unknown): { ok: true; lesson: Lesson } | { ok: false; errors: string[] } {
  const result = lessonSchema.safeParse(input);
  if (result.success) return { ok: true, lesson: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`),
  };
}

/** The language registry entry shape (content/languages.json). */
export const languageSchema = z.object({
  code: z.string().regex(/^[a-z][a-z0-9-]*$/),
  bcp47: z.string().min(2).max(12),
  name: z.string().min(1),
  englishName: z.string().min(1),
  script: z.enum(["Latn", "Arab", "Cyrl", "Other"]),
  dir: z.enum(["ltr", "rtl"]),
  stewards: z.array(z.string()).default([]),
  /** Voice hint for the Web Speech API fallback, e.g. "ku". */
  speechLang: z.string().optional(),
  /** Digits used when this language is shown in its own script. */
  numerals: z.enum(["latn", "arab", "arabext"]).default("latn"),
  /** Second script the learner can switch to, converted by rules (see src/i18n/script). */
  altScript: z
    .object({
      script: z.enum(["Latn", "Arab"]),
      transliterator: z.enum(["kmr-latn-arab", "ckb-arab-latn"]),
      numerals: z.enum(["latn", "arab", "arabext"]),
    })
    .optional(),
});
export const languageRegistrySchema = z.array(languageSchema).min(1);
export type Language = z.infer<typeof languageSchema>;

/** Curriculum per language: which lessons make up each level's module, keyed "1", "2", "3". */
export const curriculumSchema = z.object({
  language: z.string(),
  levels: z.partialRecord(
    z.enum(["1", "2", "3"]),
    z.object({
      title: z.string(),
      lessonIds: z.array(idSchema).min(1),
      cefr: z.object({ targetCode: z.enum(CEFR_LEVELS), provisional: z.boolean() }),
    }),
  ),
});
export type Curriculum = z.infer<typeof curriculumSchema>;

/** Entry in the generated content/index.json. */
export const lessonIndexEntrySchema = z.object({
  id: idSchema,
  language: z.string(),
  level: lessonLevelSchema,
  type: z.enum(LESSON_TYPES),
  subject: z.enum(SUBJECTS).default("language"),
  title: z.string(),
  description: z.string(),
  cefrLevel: z.enum(CEFR_LEVELS).optional(),
  cardCount: z.number().int(),
  hasAudio: z.boolean(),
  needsReview: z.boolean(),
  path: z.string(),
  mediaUrls: z.array(z.string()),
  /** Concept DOI from content/zenodo-records.json once the lesson is archived on Zenodo. */
  doi: z.string().optional(),
  /** Title and description from the lesson's translation layer, by interface locale. */
  translations: z.record(z.string(), z.object({ title: z.string().optional(), description: z.string().optional() })).optional(),
});
export const contentIndexSchema = z.object({
  generatedAt: z.string(),
  lessons: z.array(lessonIndexEntrySchema),
});
export type LessonIndexEntry = z.infer<typeof lessonIndexEntrySchema>;
export type ContentIndex = z.infer<typeof contentIndexSchema>;
