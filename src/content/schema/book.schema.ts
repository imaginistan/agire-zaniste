/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Picture books and comics for the living library (Pirtûkxaneya Zindî):
 * `content/library/<language>/<id>.json`. Pictures are drawn from emoji (shown as woven art when
 * the woven library has them), so a book is a few kilobytes and works offline.
 */
import { z } from "zod";
import { adaptedFromSchema, contributorSchema, lessonLevelSchema } from "@/content/schema/lesson.schema";
import { upgradeAgeGroup } from "@/content/schema/levels";
import { checkItemProvenance, itemProvenanceSchema } from "@/content/schema/provenance.schema";

const idSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ids are lowercase kebab-case").max(64);

export const BOOK_KINDS = ["tale", "comic"] as const;

export const panelSchema = z.object({
  /** One to four pictures that make up the scene, left to right in reading order. */
  scene: z.array(z.string().min(1).max(16)).min(1).max(4),
  /** Who speaks (shown as a speech bubble); omitted for narration. */
  speaker: z.string().max(40).optional(),
  text: z.string().min(1).max(400),
});

const bookObjectSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    id: idSchema,
    language: z.string().min(2).max(32),
    level: lessonLevelSchema,
    kind: z.enum(BOOK_KINDS),
    title: z.string().min(1).max(120),
    description: z.string().max(300),
    /** Picture for the cover. */
    cover: z.string().min(1).max(16),
    contributor: contributorSchema,
    /** Set when the book, or something in it, comes from another work (src/content/schema/provenance.schema.ts). */
    provenance: itemProvenanceSchema.optional(),
    /** The older form of `provenance` (lesson.schema.ts, adaptedFromSchema). */
    adaptedFrom: adaptedFromSchema.optional(),
    license: z.literal("CC-BY-SA-4.0"),
    version: z.number().int().min(1),
    createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    needsReview: z.boolean(),
    pages: z
      .array(
        z.object({
          panels: z.array(panelSchema).min(1).max(4),
          /** A published narration of the whole page (/content/library/audio/…); teachers can also record one on their device. */
          audioUrl: z.string().regex(/^\/content\/library\/audio\/[a-z0-9/._-]+\.(webm|m4a|ogg|mp3)$/).optional(),
        }),
      )
      .min(1)
      .max(40),
  })
  .superRefine((book, ctx) => {
    checkItemProvenance(book, ctx);
    if (book.kind === "tale") {
      book.pages.forEach((page, i) => {
        if (page.panels.length !== 1) ctx.addIssue({ code: "custom", path: ["pages", i, "panels"], message: "tale pages have exactly one picture and text" });
      });
    }
  });

/** A book as the school reads it: one written before levels (with an `ageGroup`) is read as the level it stood for. */
export const bookSchema = z.preprocess(upgradeAgeGroup, bookObjectSchema);

export type Book = z.infer<typeof bookSchema>;
export type BookPanel = z.infer<typeof panelSchema>;

/** What the library list needs, without the pages. */
export type BookSummary = Pick<Book, "id" | "language" | "level" | "kind" | "title" | "description" | "cover" | "needsReview"> & { pageCount: number };

export function summarise(book: Book): BookSummary {
  const { id, language, level, kind, title, description, cover, needsReview } = book;
  return { id, language, level, kind, title, description, cover, needsReview, pageCount: book.pages.length };
}
