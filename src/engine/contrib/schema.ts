/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Contributions: what a teacher makes by talking to the workshop. Each one is a small, typed change
 * to the school's content (or, for a wish, a written request to the people who build the app),
 * validated here before it is shown, kept, packed or sent. Everything a model proposes passes the
 * same schemas; nothing outside them survives (objects are strict, lessons and games are checked
 * for stripped keys, pictures are named, never addressed by URL).
 *
 * Pure: Zod only, no I/O.
 */
import { z } from "zod";
import { bookSchema } from "@/content/schema/book.schema";
import { LANGUAGE_CODE_PATTERN, MAX_AUDIO_DATA_CHARS, lessonLevelSchema, lessonSchema } from "@/content/schema/lesson.schema";
import { upgradeAgeGroup, withoutAgeGroup } from "@/content/schema/levels";
import { gameSchema } from "@/engine/blocks/game";
import { parseRefPath } from "@/engine/translation";
import { UI_LOCALES } from "@/i18n/config";
import { TEACHER_ID_PATTERN } from "@/lib/teacher-id";

export const CONTRIBUTION_VERSION = 1 as const;
export const CONTRIBUTION_KINDS = ["lesson-new", "lesson-edit", "translation", "lexicon", "recording", "curriculum", "game", "wish", "book-new"] as const;
export type ContributionKind = (typeof CONTRIBUTION_KINDS)[number];

/** A contribution without recordings or a whole lesson inside stays below this (JSON characters). */
export const MAX_CONTRIBUTION_CHARS = 64 * 1024;
/** Recordings and new lessons carry audio as data URIs; their ceiling. */
export const MAX_MEDIA_CONTRIBUTION_CHARS = 4 * 1024 * 1024;

const ID = /^[a-z0-9][a-z0-9-]*$/;
export const idSchema = z.string().min(1).max(64).regex(ID, "ids are lowercase kebab-case");
export const contributionIdSchema = z.string().regex(/^c-[a-z0-9]{8,40}$/, "contribution ids look like c-k7qa2m3x");
export const contentHashSchema = z.string().regex(/^[0-9a-f]{16}$/, "a content hash is 16 hex digits");
const languageSchema = z.string().regex(LANGUAGE_CODE_PATTERN, "language codes are lowercase letters, digits and hyphens");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/, "an ISO 8601 date");

/** No control characters except line breaks and tabs: text is shown and written, never run. */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
export const plainText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !CONTROL.test(s), "text must not contain control characters");
const requiredText = (max: number) => plainText(max).refine((s) => s.trim().length > 0, "must not be empty");

/**
 * A picture is named by the emoji key teachers already use (docs/design/CIRA.md): never a URL, a
 * path or markup. Letters, slashes, colons, dots, angle brackets and quotes are refused outright; a
 * keycap digit (1️⃣) is the only place a digit may appear. Whether the picture is one the school
 * knows is checked when the contribution is applied (pictures.ts).
 */
export const pictureKeySchema = z
  .string()
  .min(1)
  .max(16)
  .refine((s) => !/[A-Za-z:/\\.<>"'`\s=&%(){}[\];]/.test(s), "a picture is named by its emoji, never by an address")
  .refine((s) => !/\d/.test(s.replace(/\d\ufe0f?\u20e3/g, "")), "digits only inside a keycap picture")
  .refine((s) => /\p{Extended_Pictographic}|\u20e3/u.test(s), "a picture is an emoji key");

export const authorSchema = z.strictObject({
  /** A pen name or the teacher collective's name; never required to be a legal name. */
  penName: requiredText(80),
  /** The anonymous teacher id (src/lib/teacher-id.ts); left out when the teacher signs as the collective. */
  teacherId: z.string().regex(TEACHER_ID_PATTERN).optional(),
});
export type ContributionAuthor = z.infer<typeof authorSchema>;

/** The lesson a change points at, as it was when the change was made. */
export const lessonRefSchema = z.strictObject({
  language: languageSchema,
  lessonId: idSchema,
  /** The lesson's title then, so a summary reads well even where the lesson is missing. */
  title: plainText(120),
  /** contentHash of the lesson then: a different hash now means it changed since (conflicts). */
  hash: contentHashSchema,
});
export type LessonRef = z.infer<typeof lessonRefSchema>;

/** Card media in a contribution: text and a named picture. No URLs at all; audio only through a recording. */
const mediaStrict = {
  text: plainText(1000).optional(),
  emoji: pictureKeySchema.optional(),
  audioUrl: z.null().optional(),
};
const promptStrict = z.strictObject(mediaStrict);
const optionStrict = z.strictObject({ id: idSchema, ...mediaStrict, text: plainText(200).optional() });
const pageStrict = z.strictObject({ ...mediaStrict, text: requiredText(1000) });

/** A card added by a contribution (the whole lesson is validated again after the change). */
export const newCardSchema = z.strictObject({
  id: idSchema,
  prompt: promptStrict,
  match: promptStrict.optional(),
  group: idSchema.optional(),
  options: z.array(optionStrict).min(2).max(6).optional(),
  correctOptionId: idSchema.optional(),
  storyPages: z.array(pageStrict).min(1).max(20).optional(),
  hint: plainText(300).optional(),
  explanation: plainText(500).optional(),
});
export type NewCard = z.infer<typeof newCardSchema>;

/** Which text of a card a change touches. */
export const textPartSchema = z.discriminatedUnion("part", [
  z.strictObject({ part: z.literal("prompt") }),
  z.strictObject({ part: z.literal("match") }),
  z.strictObject({ part: z.literal("option"), optionId: idSchema }),
  z.strictObject({ part: z.literal("page"), page: z.number().int().min(0).max(19) }),
  z.strictObject({ part: z.literal("hint") }),
  z.strictObject({ part: z.literal("explanation") }),
]);
export type TextPart = z.infer<typeof textPartSchema>;

/** Which picture of a card a change touches. */
export const picturePartSchema = z.discriminatedUnion("part", [
  z.strictObject({ part: z.literal("prompt") }),
  z.strictObject({ part: z.literal("match") }),
  z.strictObject({ part: z.literal("option"), optionId: idSchema }),
  z.strictObject({ part: z.literal("page"), page: z.number().int().min(0).max(19) }),
]);
export type PicturePart = z.infer<typeof picturePartSchema>;

export const lessonOpSchema = z.discriminatedUnion("op", [
  /** Fix a word: `before` is the text that was there, for the summary and for conflicts. */
  z.strictObject({ op: z.literal("set-text"), cardId: idSchema, at: textPartSchema, text: plainText(1000), before: plainText(1000) }),
  /** Add a card after another one (null: at the start). */
  z.strictObject({ op: z.literal("add-card"), after: idSchema.nullable(), card: newCardSchema }),
  z.strictObject({ op: z.literal("remove-card"), cardId: idSchema }),
  /** Change the order: put the card after another one (null: first). */
  z.strictObject({ op: z.literal("move-card"), cardId: idSchema, after: idSchema.nullable() }),
  /** Change a picture by naming what it shows. */
  z.strictObject({ op: z.literal("set-picture"), cardId: idSchema, at: picturePartSchema, emoji: pictureKeySchema }),
]);
export type LessonOp = z.infer<typeof lessonOpSchema>;

/** One helper text for the translation layer, addressed like src/engine/translation.ts refPath. */
export const translatedTextSchema = z.strictObject({
  path: z
    .string()
    .max(160)
    .refine((p) => parseRefPath(p) !== undefined, "not a helper text of a lesson"),
  text: requiredText(1000),
});

export const LEXICON_ACTIONS = ["add-word", "correct-word", "new-concept"] as const;

export const lexiconBody = z.discriminatedUnion("action", [
  /** A word the lexicon is missing in one language. */
  z.strictObject({ action: z.literal("add-word"), conceptId: idSchema, language: languageSchema, word: requiredText(60), reason: requiredText(500) }),
  /** A better word for one the lexicon already has. */
  z.strictObject({ action: z.literal("correct-word"), conceptId: idSchema, language: languageSchema, word: requiredText(60), before: requiredText(60), reason: requiredText(500) }),
  /** A concept the lexicon does not have yet, with its words. */
  z.strictObject({
    action: z.literal("new-concept"),
    conceptId: idSchema,
    category: idSchema,
    emoji: pictureKeySchema.optional(),
    words: z
      .record(languageSchema, requiredText(60))
      .refine((w) => Object.keys(w).length >= 1 && Object.keys(w).length <= 12, "one to twelve words"),
    language: languageSchema,
    reason: requiredText(500),
  }),
]);

/** A take is addressed like the workshop recorder's slots: <card>/prompt, <card>/option/<id>, <card>/page/<n>. */
export const recordingSlotSchema = z.string().max(140).regex(/^[a-z0-9][a-z0-9-]*\/(prompt|option\/[a-z0-9][a-z0-9-]*|page\/\d{1,2})$/, "not a recordable place of a card");
export const takeSchema = z.strictObject({
  slot: recordingSlotSchema,
  audioData: z
    .string()
    .max(MAX_AUDIO_DATA_CHARS)
    .regex(/^data:audio\/[a-z0-9.+-]+(;codecs=[^;,]+)?;base64,[A-Za-z0-9+/]+={0,2}$/, "a recording is a base64 audio data URI"),
});

export const WISH_FOR = ["level-1", "level-2", "level-3", "teachers", "families", "everyone"] as const;
/** What a wish said before levels, for whom it is, by the folder name it used. */
const LEGACY_WISH_FOR: Record<string, (typeof WISH_FOR)[number]> = { "children-3-6": "level-1", "children-7-10": "level-2", "children-11-15": "level-3" };
export const WISH_AREAS = ["lessons", "playing", "workshop", "phone", "sound", "language", "other"] as const;

export const wishBodySchema = z.strictObject({
  /** What the teacher wants, in their words. */
  what: requiredText(1000),
  forWhom: z.enum(WISH_FOR),
  why: plainText(1000),
  /** How the teacher would know it works. */
  howToKnow: requiredText(1000),
  area: z.enum(WISH_AREAS),
  /** The interface language the wish is written in, so a developer knows what to read it as. */
  locale: z.enum(UI_LOCALES),
});
export type WishBody = z.infer<typeof wishBodySchema>;

const meta = {
  v: z.literal(CONTRIBUTION_VERSION),
  id: contributionIdSchema,
  createdAt: isoDate,
  author: authorSchema,
  /** True when a model proposed it (like generated lessons): a person must check it before it counts. */
  needsReview: z.boolean(),
  madeWith: z.enum(["hand", "local-ai", "server-ai"]),
};

const contributionObjectSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...meta, kind: z.literal("lesson-new"), lesson: lessonSchema }),
  z.strictObject({ ...meta, kind: z.literal("lesson-edit"), target: lessonRefSchema, ops: z.array(lessonOpSchema).min(1).max(20) }),
  z.strictObject({ ...meta, kind: z.literal("translation"), target: lessonRefSchema, locale: z.enum(UI_LOCALES), texts: z.array(translatedTextSchema).min(1).max(200) }),
  z.strictObject({ ...meta, kind: z.literal("lexicon"), proposal: lexiconBody }),
  z.strictObject({ ...meta, kind: z.literal("recording"), target: lessonRefSchema, takes: z.array(takeSchema).min(1).max(240) }),
  z.strictObject({
    ...meta,
    kind: z.literal("curriculum"),
    language: languageSchema,
    level: lessonLevelSchema,
    lessonIds: z
      .array(idSchema)
      .min(1)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, "a lesson appears once in an order"),
    /** contentHash of the order it replaced. */
    base: contentHashSchema,
  }),
  z.strictObject({ ...meta, kind: z.literal("game"), game: gameSchema }),
  z.strictObject({ ...meta, kind: z.literal("wish"), wish: wishBodySchema }),
  /** A library book made on the device, e.g. a translation finished in the translator's workbench. */
  z.strictObject({ ...meta, kind: z.literal("book-new"), book: bookSchema }),
]);

/**
 * Contributions made before levels (still on a device, in a backup, in a package or in flight) carry
 * an `ageGroup`: on a lesson reference it is accepted and ignored (a lesson is found by language and
 * id), on a new lesson, a new book or a lesson order it is read as the level it stood for.
 */
export function upgradeLegacyContribution(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const c = input as Record<string, unknown>;
  switch (c.kind) {
    case "curriculum":
      return upgradeAgeGroup(c);
    case "lesson-new":
      return { ...c, lesson: upgradeAgeGroup(c.lesson) };
    case "book-new":
      return { ...c, book: upgradeAgeGroup(c.book) };
    case "wish": {
      const wish = c.wish as Record<string, unknown> | null;
      const forWhom = typeof wish?.forWhom === "string" ? LEGACY_WISH_FOR[wish.forWhom] : undefined;
      return forWhom ? { ...c, wish: { ...wish, forWhom } } : input;
    }
    case "lesson-edit":
    case "translation":
    case "recording":
      return { ...c, target: withoutAgeGroup(c.target) };
    default:
      return input;
  }
}

export const contributionSchema = z.preprocess(upgradeLegacyContribution, contributionObjectSchema);

export type Contribution = z.infer<typeof contributionObjectSchema>;
export type ContributionOf<K extends ContributionKind> = Extract<Contribution, { kind: K }>;
export type LexiconProposal = ContributionOf<"lexicon">["proposal"];

/**
 * Keys in `input` that the parsed value no longer has: what a non-strict nested schema (the lesson,
 * the game) silently dropped. A contribution with any of them is refused, so "extra fields" never
 * pass by being stripped.
 */
export function droppedKeys(input: unknown, parsed: unknown, path = ""): string[] {
  if (Array.isArray(input) && Array.isArray(parsed)) return input.flatMap((v, i) => droppedKeys(v, parsed[i], `${path}[${i}]`));
  if (input && typeof input === "object" && parsed && typeof parsed === "object" && !Array.isArray(input)) {
    const out: string[] = [];
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      const at = path ? `${path}.${key}` : key;
      if (value === undefined) continue;
      if (!(key in (parsed as Record<string, unknown>))) out.push(at);
      else out.push(...droppedKeys(value, (parsed as Record<string, unknown>)[key], at));
    }
    return out;
  }
  return [];
}

export type ParseResult = { ok: true; contribution: Contribution } | { ok: false; errors: string[] };

/** The size ceiling of a contribution of this kind. */
export function sizeLimit(kind: unknown): number {
  return kind === "recording" || kind === "lesson-new" || kind === "book-new" ? MAX_MEDIA_CONTRIBUTION_CHARS : MAX_CONTRIBUTION_CHARS;
}

/** Parses unknown input (a model, a package, the device's own storage) into a contribution, or says why not. */
export function parseContribution(input: unknown): ParseResult {
  let size: number;
  try {
    size = JSON.stringify(input)?.length ?? 0;
  } catch {
    return { ok: false, errors: ["(root): not JSON"] };
  }
  const kind = input && typeof input === "object" ? (input as { kind?: unknown }).kind : undefined;
  if (size > sizeLimit(kind)) return { ok: false, errors: [`(root): too large (${size} characters)`] };
  const upgraded = upgradeLegacyContribution(input);
  const result = contributionSchema.safeParse(upgraded);
  if (!result.success) return { ok: false, errors: result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  const dropped = droppedKeys(upgraded, result.data);
  if (dropped.length > 0) return { ok: false, errors: dropped.map((p) => `${p}: unknown field`) };
  return { ok: true, contribution: result.data };
}
