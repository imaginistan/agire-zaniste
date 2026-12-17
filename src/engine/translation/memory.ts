/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Translation memory: every approved sentence of the project is remembered, and a new sentence
 * is first compared with them. An exact match (same text up to spaces, case and digit forms) can
 * fill an empty segment as a draft without asking any helper; a close match is offered with its
 * score. The memory is the project's own work and stays with the project. Pure.
 */
import type { Segment } from "@/engine/translation/segment";
import { isDone, type SegmentWork } from "@/engine/translation/state";
import { normalizeSentence, similarity } from "@/engine/translation/text";

export interface MemoryEntry {
  source: string;
  target: string;
  /** The segment the pair came from. */
  segmentId: string;
}

export interface MemoryMatch {
  entry: MemoryEntry;
  /** 0–100. 100 means the same sentence. */
  score: number;
  exact: boolean;
}

/** Close matches below this similarity are not offered. */
export const FUZZY_MEMORY = 0.7;

/** The memory of a project: its approved and reviewed segments. */
export function buildMemory(segments: readonly Segment[], work: Readonly<Record<string, SegmentWork | undefined>>): MemoryEntry[] {
  const out: MemoryEntry[] = [];
  for (const s of segments) {
    const w = work[s.id];
    if (w && isDone(w.status) && w.target.trim()) out.push({ source: s.source, target: w.target, segmentId: s.id });
  }
  return out;
}

/**
 * The best matches for a sentence, best first. Entries from the segment itself are skipped. Only
 * entries of a similar length are compared (a sentence twice as long cannot be a close match),
 * which keeps a lookup over a whole book fast.
 */
export function lookupMemory(memory: readonly MemoryEntry[], source: string, language: string, options: { exclude?: string; limit?: number } = {}): MemoryMatch[] {
  const key = normalizeSentence(source, language);
  if (!key) return [];
  const matches: MemoryMatch[] = [];
  for (const entry of memory) {
    if (entry.segmentId === options.exclude) continue;
    const other = normalizeSentence(entry.source, language);
    if (other === key) {
      matches.push({ entry, score: 100, exact: true });
      continue;
    }
    const ratio = other.length / key.length;
    if (ratio < 0.6 || ratio > 1.67) continue;
    const score = similarity(key, other);
    if (score >= FUZZY_MEMORY) matches.push({ entry, score: Math.round(score * 100), exact: false });
  }
  const seen = new Set<string>();
  const unique: MemoryMatch[] = [];
  for (const m of matches.sort((a, b) => b.score - a.score)) {
    if (seen.has(m.entry.target)) continue;
    seen.add(m.entry.target);
    unique.push(m);
  }
  return unique.slice(0, options.limit ?? 3);
}

/** The memory's exact draft for a sentence, if there is one. */
export function exactDraft(memory: readonly MemoryEntry[], source: string, language: string, exclude?: string): string | undefined {
  return lookupMemory(memory, source, language, { exclude, limit: 1 }).find((m) => m.exact)?.entry.target;
}
