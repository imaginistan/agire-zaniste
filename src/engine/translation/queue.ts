/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The helper's work queue. Segments are sent in small batches so a 100-page book never becomes one
 * huge request, every batch has its own state, a failure stops only that batch, and the queue can
 * be paused, and resumed after the page was closed (a batch that was running when the page went
 * away is simply pending again). Segments the translation memory can fill exactly are filled
 * before the queue is planned and never sent to a helper. Pure.
 */

export const QUEUE_JOBS = ["draft", "check"] as const;
/** draft: write a first draft for empty segments; check: back-translate and list doubts for written ones. */
export type QueueJob = (typeof QUEUE_JOBS)[number];
export const BATCH_STATES = ["pending", "running", "done", "failed"] as const;
export type BatchState = (typeof BATCH_STATES)[number];

export interface Batch {
  id: string;
  job: QueueJob;
  segmentIds: string[];
  state: BatchState;
  /** An error code (src/lib/errors) when failed. */
  error?: string;
  attempts: number;
  /** Items of the helper's reply that were dropped as malformed. */
  dropped?: number;
}

export interface HelperQueue {
  batches: Batch[];
  paused: boolean;
}

export const emptyQueue = (): HelperQueue => ({ batches: [], paused: false });

export const MAX_BATCH_SEGMENTS = 8;
export const MAX_BATCH_CHARS = 1800;

/** Cuts segments (in reading order) into batches of at most MAX_BATCH_SEGMENTS and MAX_BATCH_CHARS. */
export function planBatches(job: QueueJob, segments: readonly { id: string; length: number }[], startId = 1): Batch[] {
  const batches: Batch[] = [];
  let current: string[] = [];
  let chars = 0;
  const close = () => {
    if (current.length) batches.push({ id: `${job}-${startId + batches.length}`, job, segmentIds: current, state: "pending", attempts: 0 });
    current = [];
    chars = 0;
  };
  for (const s of segments) {
    if (current.length >= MAX_BATCH_SEGMENTS || (current.length > 0 && chars + s.length > MAX_BATCH_CHARS)) close();
    current.push(s.id);
    chars += s.length;
  }
  close();
  return batches;
}

/** Adds batches for segments that are not already waiting in an unfinished batch of the same job. */
export function enqueue(queue: HelperQueue, job: QueueJob, segments: readonly { id: string; length: number }[]): HelperQueue {
  const waiting = new Set(queue.batches.filter((b) => b.job === job && (b.state === "pending" || b.state === "running")).flatMap((b) => b.segmentIds));
  const fresh = segments.filter((s) => !waiting.has(s.id));
  const used = queue.batches.reduce((n, b) => Math.max(n, Number(b.id.split("-").pop()) || 0), 0);
  return { ...queue, batches: [...queue.batches, ...planBatches(job, fresh, used + 1)] };
}

/** The next batch to send, or null when paused, busy or finished. */
export function nextBatch(queue: HelperQueue): Batch | null {
  if (queue.paused || queue.batches.some((b) => b.state === "running")) return null;
  return queue.batches.find((b) => b.state === "pending") ?? null;
}

const update = (queue: HelperQueue, id: string, patch: (b: Batch) => Batch): HelperQueue => ({ ...queue, batches: queue.batches.map((b) => (b.id === id ? patch(b) : b)) });

export const startBatch = (q: HelperQueue, id: string) => update(q, id, (b) => ({ ...b, state: "running", attempts: b.attempts + 1, error: undefined }));
export const finishBatch = (q: HelperQueue, id: string, dropped = 0) => update(q, id, (b) => ({ ...b, state: "done", dropped }));
export const failBatch = (q: HelperQueue, id: string, error: string) => update(q, id, (b) => ({ ...b, state: "failed", error }));
export const retryBatch = (q: HelperQueue, id: string) => update(q, id, (b) => (b.state === "failed" ? { ...b, state: "pending", error: undefined } : b));
export const retryFailed = (q: HelperQueue): HelperQueue => ({ ...q, batches: q.batches.map((b) => (b.state === "failed" ? { ...b, state: "pending", error: undefined } : b)) });
export const pauseQueue = (q: HelperQueue): HelperQueue => ({ ...q, paused: true });
export const resumeQueue = (q: HelperQueue): HelperQueue => ({ ...q, paused: false });
/** Forgets finished batches and stops waiting ones (the translator switched the helper off or cleared the list). */
export const clearQueue = (): HelperQueue => emptyQueue();

/**
 * After a reload: a batch that was running when the page closed never answered; it is pending again
 * (its attempt still counts). Paused stays paused.
 */
export function restoreQueue(q: HelperQueue): HelperQueue {
  return { ...q, batches: q.batches.map((b) => (b.state === "running" ? { ...b, state: "pending" } : b)) };
}

export interface QueueProgress {
  total: number;
  done: number;
  failed: number;
  pending: number;
  running: number;
}

export function queueProgress(q: HelperQueue): QueueProgress {
  const p: QueueProgress = { total: q.batches.length, done: 0, failed: 0, pending: 0, running: 0 };
  for (const b of q.batches) p[b.state]++;
  return p;
}
