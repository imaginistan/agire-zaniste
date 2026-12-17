/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Re-importing a source that changed a little (a corrected typo, a new paragraph, a removed
 * sentence) must keep the work already done. New segments are matched to old ones:
 *
 *  1. exact: the same text (same hash), the n-th repeat to the n-th repeat;
 *  2. fuzzy: an unmatched old segment near the same place whose text is at least
 *     FUZZY_THRESHOLD similar (character trigrams). Its translation is kept, its approval is
 *     taken back and it is marked "the source changed" so the translator looks again.
 *
 * Old segments that match nothing are reported as removed; their translations stay in the
 * translation memory if they were approved. Pure.
 */
import type { Segment } from "@/engine/translation/segment";
import { emptyWork, MAX_HISTORY, type SegmentWork } from "@/engine/translation/state";
import { similarity } from "@/engine/translation/text";

export const FUZZY_THRESHOLD = 0.72;
/** How far (in segments) a fuzzy partner may have moved. */
const NEAR = 25;

export interface Alignment {
  /** New segment id → old segment id and how it was matched. */
  matches: Map<string, { from: string; kind: "exact" | "fuzzy"; score: number }>;
  /** Old ids that match nothing new. */
  removed: string[];
}

export function align(previous: readonly Segment[], next: readonly Segment[]): Alignment {
  const matches = new Map<string, { from: string; kind: "exact" | "fuzzy"; score: number }>();
  const used = new Set<string>();
  // 1. Exact, in order of occurrence: ids already carry the repeat number, but a repeat that moved
  // still pairs first-with-first.
  const byHash = new Map<string, Segment[]>();
  for (const s of previous) byHash.set(s.hash, [...(byHash.get(s.hash) ?? []), s]);
  for (const s of next) {
    const candidates = byHash.get(s.hash);
    const partner = candidates?.find((c) => !used.has(c.id));
    if (partner) {
      used.add(partner.id);
      matches.set(s.id, { from: partner.id, kind: "exact", score: 1 });
    }
  }
  // 2. Fuzzy, near the same position.
  const oldIndex = new Map(previous.map((s, i) => [s.id, i]));
  next.forEach((s, i) => {
    if (matches.has(s.id)) return;
    // Where this segment would sit in the old list: after the old partner of the nearest matched neighbour.
    let anchor = i;
    for (let k = i - 1; k >= 0; k--) {
      const m = matches.get(next[k].id);
      if (m) {
        anchor = (oldIndex.get(m.from) ?? k) + (i - k);
        break;
      }
    }
    let best: { id: string; score: number } | null = null;
    for (let j = Math.max(0, anchor - NEAR); j < Math.min(previous.length, anchor + NEAR + 1); j++) {
      const old = previous[j];
      if (used.has(old.id)) continue;
      const score = similarity(old.source, s.source);
      if (score >= FUZZY_THRESHOLD && (!best || score > best.score)) best = { id: old.id, score };
    }
    if (best) {
      used.add(best.id);
      matches.set(s.id, { from: best.id, kind: "fuzzy", score: best.score });
    }
  });
  return { matches, removed: previous.filter((s) => !used.has(s.id)).map((s) => s.id) };
}

export interface CarriedWork {
  work: Record<string, SegmentWork>;
  report: { kept: number; changed: number; added: number; removed: number };
}

/**
 * The work for the new segments: exact matches keep everything; fuzzy matches keep the text, lose
 * the approval and are marked sourceChanged; new segments start empty.
 */
export function carryWork(previous: readonly Segment[], next: readonly Segment[], work: Readonly<Record<string, SegmentWork | undefined>>): CarriedWork {
  const { matches, removed } = align(previous, next);
  const out: Record<string, SegmentWork> = {};
  let kept = 0;
  let changed = 0;
  let added = 0;
  for (const s of next) {
    const m = matches.get(s.id);
    const old = m ? work[m.from] : undefined;
    if (!m || !old) {
      if (!m) added++;
      else kept++;
      out[s.id] = emptyWork();
      continue;
    }
    if (m.kind === "exact") {
      kept++;
      out[s.id] = old;
      continue;
    }
    changed++;
    const hasText = old.target.trim().length > 0;
    const carried: SegmentWork = {
      ...old,
      status: hasText ? "edited" : "empty",
      history: [...old.history, { target: old.target, status: old.status, ...(old.origin ? { origin: old.origin } : {}) }].slice(-MAX_HISTORY),
    };
    delete carried.helperDoubts;
    delete carried.backTranslation;
    if (hasText) carried.sourceChanged = true;
    out[s.id] = carried;
  }
  return { work: out, report: { kept, changed, added, removed: removed.length } };
}
