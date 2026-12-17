/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The doubt flags of a whole project: one check context per change of the work (the project's
 * own length band once it has one, the index of identical translations, the glossary), the flags
 * a segment still shows (dismissed ones left out), and "next doubtful". Pure.
 */
import { activeFlags, checkSegment, learnedBand, sameTargetIndex, type CheckContext, type DoubtFlag } from "@/engine/translation/checks";
import type { TranslationProject } from "@/engine/translation/project";
import type { Segment } from "@/engine/translation/segment";
import { approvedWordIndex } from "@/engine/translation/spelling";
import type { LexiconLookup, WordChecker } from "@/engine/translation/words";

export interface CheckDeps {
  lexicon?: LexiconLookup;
  words?: WordChecker;
}

export function checkContextFor(project: TranslationProject, deps: CheckDeps): CheckContext {
  return {
    sourceLanguage: project.sourceLanguage,
    targetLanguage: project.targetLanguage,
    glossary: project.glossary,
    band: learnedBand(project.segments, project.work),
    sameTargets: sameTargetIndex(project.segments, project.work, project.sourceLanguage, project.targetLanguage),
    usedWords: new Set(project.words ?? []),
    approvedWords: approvedWordIndex(project.segments, project.work, project.targetLanguage),
    ...deps,
  };
}

/** The flags a segment shows now: not dismissed by the translator. */
export function flagsOf(project: TranslationProject, segment: Segment, ctx: CheckContext): DoubtFlag[] {
  const work = project.work[segment.id];
  return activeFlags(checkSegment(segment, work, ctx), work);
}

/** The index of the next segment after `from` (wrapping) that still shows a flag; -1 when none does. */
export function nextDoubtful(project: TranslationProject, from: number, ctx: CheckContext): number {
  const n = project.segments.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (flagsOf(project, project.segments[i], ctx).length > 0) return i;
  }
  return -1;
}

/** How many segments still show a flag (a count for the screen; never a score). */
export function doubtfulCount(project: TranslationProject, ctx: CheckContext): number {
  let count = 0;
  for (const s of project.segments) if (flagsOf(project, s, ctx).length > 0) count++;
  return count;
}
