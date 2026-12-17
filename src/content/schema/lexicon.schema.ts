/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Schema of content/lexicon.json: the offline seed vocabulary shared by every deployment. */
import { z } from "zod";
import { SUBJECTS } from "@/content/schema/lesson.schema";

const idSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);

export const lexiconSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    license: z.literal("CC-BY-SA-4.0"),
    needsReview: z.boolean(),
    note: z.string().optional(),
    categories: z.array(
      z.object({
        id: idSchema,
        emoji: z.string().min(1),
        labels: z.record(z.string(), z.string().min(1)),
        /** School subject a lesson built from this category belongs to (default: language). */
        subject: z.enum(SUBJECTS).optional(),
      }),
    ),
    concepts: z.array(
      z.object({
        id: idSchema,
        category: idSchema,
        emoji: z.string().min(1),
        /**
         * language code → word in that language; a missing language means "not yet known". The same
         * table gives the taught word (learned language) and its meaning (interface language).
         */
        words: z.record(z.string(), z.string().min(1).max(60)),
        /**
         * Languages whose word here is a draft technical term that a native speaker AND a subject
         * expert must confirm (newer science or computing vocabulary is often not settled yet).
         */
        needsExpert: z.array(z.string()).optional(),
      })
      // Strict: the old `gloss` field (tr/en meanings) moved into `words`; a stale copy must not linger.
      .strict(),
    ),
  })
  .superRefine((lex, ctx) => {
    const cats = new Set(lex.categories.map((c) => c.id));
    const seen = new Set<string>();
    lex.concepts.forEach((c, i) => {
      if (!cats.has(c.category)) ctx.addIssue({ code: "custom", path: ["concepts", i, "category"], message: `unknown category "${c.category}"` });
      for (const lang of c.needsExpert ?? []) {
        if (!c.words[lang]) ctx.addIssue({ code: "custom", path: ["concepts", i, "needsExpert"], message: `"${lang}" is flagged but has no word` });
      }
      if (seen.has(c.id)) ctx.addIssue({ code: "custom", path: ["concepts", i, "id"], message: `duplicate concept "${c.id}"` });
      seen.add(c.id);
    });
  });

export type Lexicon = z.infer<typeof lexiconSchema>;
export type LexiconConcept = Lexicon["concepts"][number];
