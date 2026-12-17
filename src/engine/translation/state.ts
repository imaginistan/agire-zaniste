/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The life of one segment, and of the whole work. The translator is the author: a helper or the
 * translation memory may *draft* into an empty segment, but never over a person's text; only a
 * person approves; editing an approved segment takes the approval back. A second reader may
 * approve an approved segment again ("reviewed") or leave a comment.
 *
 *   empty ──draft/type──▶ drafted ──type──▶ edited ──approve──▶ approved ──review──▶ reviewed
 *     ▲                      │                 │                  │ type / unapprove   │ type
 *     └──── clear ───────────┴─────────────────┴──────────────────┴────────────────────┘
 *
 * Every change of text or status pushes the previous state on the segment's own undo history.
 * Pure: a reducer, nothing else.
 */

export const SEGMENT_STATUSES = ["empty", "drafted", "edited", "approved", "reviewed"] as const;
export type SegmentStatus = (typeof SEGMENT_STATUSES)[number];
export const DRAFT_ORIGINS = ["hand", "helper", "memory"] as const;
export type DraftOrigin = (typeof DRAFT_ORIGINS)[number];

/** How many steps back one segment remembers. */
export const MAX_HISTORY = 30;

export interface Snapshot {
  target: string;
  status: SegmentStatus;
  origin?: DraftOrigin;
}

export interface ReaderComment {
  /** The second reader's pen name, or "" when they gave none. */
  by: string;
  text: string;
  at: string;
}

/** A doubt the helper listed for a segment, after validation (helper.ts). Advice, never fact. */
export interface HelperDoubt {
  words: string[];
  reason: string;
}

export interface SegmentWork {
  target: string;
  status: SegmentStatus;
  origin?: DraftOrigin;
  history: Snapshot[];
  /** Keys of doubt flags the translator said are fine (checks.ts flag keys). */
  dismissed: string[];
  comments: ReaderComment[];
  /** The helper's doubts for the current target (cleared when the text changes). */
  helperDoubts?: HelperDoubt[];
  /** The helper's back-translation of the current target (cleared when the text changes). */
  backTranslation?: string;
  /** The source sentence changed after this text was written (set when a new source is aligned). */
  sourceChanged?: boolean;
}

export const emptyWork = (): SegmentWork => ({ target: "", status: "empty", history: [], dismissed: [], comments: [] });

export type SegmentEvent =
  /** The translator's own text (typing is committed in steps; each commit is one undo step). */
  | { type: "type"; text: string }
  /** A draft from the helper or the memory: only ever fills an empty segment. */
  | { type: "draft"; text: string; origin: Exclude<DraftOrigin, "hand"> }
  | { type: "approve" }
  | { type: "unapprove" }
  /** The second reader agrees with an approved segment. */
  | { type: "review" }
  | { type: "comment"; by: string; text: string; at: string }
  | { type: "undo" }
  | { type: "dismiss"; key: string }
  | { type: "restore"; key: string }
  | { type: "helper-check"; doubts: HelperDoubt[]; backTranslation?: string };

function snapshot(work: SegmentWork): Snapshot {
  return { target: work.target, status: work.status, ...(work.origin ? { origin: work.origin } : {}) };
}

function remember(work: SegmentWork): Snapshot[] {
  return [...work.history, snapshot(work)].slice(-MAX_HISTORY);
}

/** Text changed: the helper's notes about the old text no longer apply. */
function withText(work: SegmentWork, target: string, status: SegmentStatus, origin: DraftOrigin | undefined): SegmentWork {
  const next: SegmentWork = { ...work, history: remember(work), target, status, origin };
  delete next.helperDoubts;
  delete next.backTranslation;
  if (!origin) delete next.origin;
  return next;
}

/** Applies one event to one segment. Events that do not fit the current state change nothing. */
export function reduceSegment(work: SegmentWork, event: SegmentEvent): SegmentWork {
  switch (event.type) {
    case "type": {
      if (event.text === work.target) return work;
      if (!event.text.trim()) return withText(work, event.text, "empty", undefined);
      if (work.status === "empty") return withText(work, event.text, "drafted", "hand");
      return withText(work, event.text, "edited", work.origin);
    }
    case "draft":
      if (work.status !== "empty" || !event.text.trim()) return work;
      return withText(work, event.text, "drafted", event.origin);
    case "approve": {
      if ((work.status !== "drafted" && work.status !== "edited") || !work.target.trim()) return work;
      const next: SegmentWork = { ...work, history: remember(work), status: "approved" };
      delete next.sourceChanged;
      return next;
    }
    case "unapprove":
      if (work.status !== "approved" && work.status !== "reviewed") return work;
      return { ...work, history: remember(work), status: "edited" };
    case "review":
      if (work.status !== "approved") return work;
      return { ...work, history: remember(work), status: "reviewed" };
    case "comment":
      if (!event.text.trim()) return work;
      return { ...work, comments: [...work.comments, { by: event.by, text: event.text, at: event.at }] };
    case "undo": {
      const previous = work.history[work.history.length - 1];
      if (!previous) return work;
      const next: SegmentWork = { ...work, history: work.history.slice(0, -1), target: previous.target, status: previous.status, origin: previous.origin };
      if (!previous.origin) delete next.origin;
      if (next.target !== work.target) {
        delete next.helperDoubts;
        delete next.backTranslation;
      }
      return next;
    }
    case "dismiss":
      return work.dismissed.includes(event.key) ? work : { ...work, dismissed: [...work.dismissed, event.key] };
    case "restore":
      return { ...work, dismissed: work.dismissed.filter((k) => k !== event.key) };
    case "helper-check":
      return { ...work, helperDoubts: event.doubts, ...(event.backTranslation !== undefined ? { backTranslation: event.backTranslation } : {}) };
  }
}

export const isDone = (status: SegmentStatus) => status === "approved" || status === "reviewed";

export interface WorkCounts {
  total: number;
  empty: number;
  drafted: number;
  edited: number;
  approved: number;
  reviewed: number;
}

export type WorkStatus = "not-started" | "in-progress" | "translated" | "reviewed";

/** Counts by status. Segments with no work yet count as empty. */
export function countWork(ids: readonly string[], work: Readonly<Record<string, SegmentWork | undefined>>): WorkCounts {
  const counts: WorkCounts = { total: ids.length, empty: 0, drafted: 0, edited: 0, approved: 0, reviewed: 0 };
  for (const id of ids) counts[work[id]?.status ?? "empty"]++;
  return counts;
}

/** The whole work's status, derived from its segments: nothing is stored about the whole. */
export function workStatus(counts: WorkCounts): WorkStatus {
  if (counts.total > 0 && counts.reviewed === counts.total) return "reviewed";
  if (counts.total > 0 && counts.approved + counts.reviewed === counts.total) return "translated";
  if (counts.empty === counts.total) return "not-started";
  return "in-progress";
}
