/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Handing finished work to the school: the exported book or lesson becomes a contribution
 * (src/engine/contrib/schema.ts) and goes the same way as every other change a teacher keeps —
 * the device's contribution log, "my changes", and "send to the school" (one pull request a person
 * reviews) or a package to another teacher. There is no other path to the repository.
 * Pure.
 */
import type { Book } from "@/content/schema/book.schema";
import type { Lesson } from "@/content/schema/lesson.schema";
import { parseContribution, type ContributionAuthor, type ParseResult } from "@/engine/contrib/schema";
import type { TranslationProject } from "@/engine/translation/project";

/** Whether the helper drafted any of the approved text (then the contribution says so). */
export function helperDrafted(project: TranslationProject): boolean {
  return project.segments.some((s) => project.work[s.id]?.origin === "helper");
}

/** A contribution for an exported book or lesson, validated like every other contribution. */
export function translationContribution(project: TranslationProject, value: Book | Lesson, meta: { id: string; createdAt: string; author: ContributionAuthor }): ParseResult {
  const helper = helperDrafted(project);
  const base = { v: 1, id: meta.id, createdAt: meta.createdAt, author: meta.author, needsReview: value.needsReview || helper, madeWith: helper ? "local-ai" : "hand" };
  return project.sourceFormat === "book" ? parseContribution({ ...base, kind: "book-new", book: value }) : parseContribution({ ...base, kind: "lesson-new", lesson: value });
}
