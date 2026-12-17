/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A translation project: the source cut into segments, the translator's work per segment, the
 * glossary, the helper's queue and who is translating. One shape on the device, in the file a
 * translator hands to a second reader, and in the file that comes back.
 *
 * A project file from someone else is untrusted: `parseProjectFile` validates every field with
 * strict schemas and size limits and checks that the work points at real segments.
 * Pure.
 */
import { z } from "zod";
import { LANGUAGE_CODE_PATTERN } from "@/content/schema/lesson.schema";
import { withoutAgeGroup } from "@/content/schema/levels";
import { carryWork } from "@/engine/translation/align";
import type { HelperReply } from "@/engine/translation/helper";
import { buildMemory, exactDraft } from "@/engine/translation/memory";
import { MAX_USED_WORD, MAX_USED_WORDS } from "@/engine/translation/spelling";
import { MAX_GLOSSARY, MAX_NOTE, MAX_TERM, type GlossaryEntry } from "@/engine/translation/glossary";
import { BATCH_STATES, QUEUE_JOBS, emptyQueue, enqueue, failBatch, finishBatch, restoreQueue, type Batch, type HelperQueue, type QueueJob } from "@/engine/translation/queue";
import { SOURCE_FORMATS, type Block, type Chapter, type Segment, type Segmented, type SourceFormat } from "@/engine/translation/segment";
import { DRAFT_ORIGINS, MAX_HISTORY, SEGMENT_STATUSES, emptyWork, isDone, reduceSegment, type HelperDoubt, type SegmentEvent, type SegmentWork } from "@/engine/translation/state";
import { CONTROL_CHARACTERS } from "@/engine/translation/text";
import { INTERFACE_LICENCE, SOURCE_LICENCES } from "@/content/schema/source-licences";
import type { ProjectLicence } from "@/engine/translation/licence";
import { publicDomainSchema, type PublicDomainBasis } from "@/content/schema/provenance.schema";

export const PROJECT_FORMAT = "agir-translation" as const;
export const PROJECT_VERSION = 1 as const;
/** A project of more segments than this is refused (about 300 pages of prose). */
export const MAX_SEGMENTS = 6000;
export const MAX_SEGMENT_CHARS = 4000;

export const SOURCE_KINDS = ["paste", "file", "book", "lesson", "messages"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

/** Licences a project may carry: the free source licences, and the code's licence for a message file (licence.ts). */
export const PROJECT_LICENCES = [...SOURCE_LICENCES, INTERFACE_LICENCE] as const;

/** How a source language the school does not have is written (a label the translator typed, and its direction). */
export const SOURCE_DIRECTIONS = ["ltr", "rtl"] as const;
export type SourceDirection = (typeof SOURCE_DIRECTIONS)[number];

export interface SourceRef {
  kind: SourceKind;
  /** For a library book or a lesson: where it lives. */
  id?: string;
  fileName?: string;
}

export interface TranslationProject {
  format: typeof PROJECT_FORMAT;
  version: typeof PROJECT_VERSION;
  id: string;
  title: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceFormat: SourceFormat;
  sourceRef: SourceRef;
  licence: ProjectLicence;
  /** The author of the source as credited there (may be empty for the translator's own text). */
  sourceCredit: string;
  /** Where the source can be found (http or https), or "". */
  sourceUrl: string;
  /** For a source language the school does not have: the name the translator typed ("" otherwise). */
  sourceLabel: string;
  /** Writing direction of the source column. */
  sourceDir: SourceDirection;
  /** For a public-domain source: why it is free in the EU (provenance.schema.ts). */
  publicDomain?: PublicDomainBasis;
  /** Credit lines the source asks to keep word for word (a publisher's line, a logo credit). */
  notices?: string[];
  /** The translator's pen name; empty means "no name", and the work is credited to the collective. */
  translator: { penName: string };
  /** Set when this copy is being read by a second reader. */
  reader?: { penName: string };
  createdAt: string;
  updatedAt: string;
  chapters: Chapter[];
  segments: Segment[];
  skeleton: Block[];
  work: Record<string, SegmentWork>;
  glossary: GlossaryEntry[];
  /** "Words I use": words the translator said are right, kept folded (spelling.ts). Optional: older files have none. */
  words?: string[];
  queue: HelperQueue;
  /** The source book or lesson as JSON, for exporting into the same format (validated again on export). */
  original?: unknown;
}

/** A source address: http or https, no spaces or angle brackets. */
export const SOURCE_URL = /^https?:\/\/[^\s<>"]{1,490}$/;

const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
export function newProjectId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return `t-${[...random(12)].map((b) => ALPHABET[b & 31]).join("")}`;
}

export interface NewProject {
  id: string;
  title: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceFormat: SourceFormat;
  sourceRef: SourceRef;
  licence: ProjectLicence;
  sourceCredit: string;
  sourceUrl?: string;
  sourceLabel?: string;
  sourceDir?: SourceDirection;
  publicDomain?: PublicDomainBasis;
  notices?: string[];
  penName: string;
  now: string;
  segmented: Segmented;
  original?: unknown;
}

export function createProject(p: NewProject): TranslationProject {
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    id: p.id,
    title: p.title.slice(0, 120),
    sourceLanguage: p.sourceLanguage,
    targetLanguage: p.targetLanguage,
    sourceFormat: p.sourceFormat,
    sourceRef: p.sourceRef,
    licence: p.licence,
    sourceCredit: p.sourceCredit.slice(0, 120),
    sourceUrl: SOURCE_URL.test(p.sourceUrl?.trim() ?? "") ? p.sourceUrl!.trim().slice(0, 500) : "",
    sourceLabel: (p.sourceLabel ?? "").trim().slice(0, 60),
    sourceDir: p.sourceDir ?? "ltr",
    ...(p.publicDomain ? { publicDomain: p.publicDomain } : {}),
    ...(p.notices?.length ? { notices: p.notices.map((n) => n.trim().slice(0, 1000)).filter(Boolean).slice(0, 10) } : {}),
    translator: { penName: p.penName.trim().slice(0, 80) },
    createdAt: p.now,
    updatedAt: p.now,
    chapters: p.segmented.chapters,
    segments: p.segmented.segments,
    skeleton: p.segmented.skeleton,
    work: Object.fromEntries(p.segmented.segments.map((s) => [s.id, emptyWork()])),
    glossary: [],
    queue: emptyQueue(),
    ...(p.original !== undefined ? { original: p.original } : {}),
  };
}

export const workOf = (project: TranslationProject, id: string): SegmentWork => project.work[id] ?? emptyWork();

/** Applies one event to one segment of the project. */
export function applyEvent(project: TranslationProject, id: string, event: SegmentEvent, now: string): TranslationProject {
  if (!project.segments.some((s) => s.id === id)) return project;
  const before = workOf(project, id);
  const after = reduceSegment(before, event);
  if (after === before) return project;
  return { ...project, updatedAt: now, work: { ...project.work, [id]: after } };
}

/**
 * Fills empty segments whose sentence the project already translated (an exact memory match) as
 * drafts from the memory. No helper is asked for them. Returns how many were filled.
 */
export function fillFromMemory(project: TranslationProject, now: string): { project: TranslationProject; filled: number } {
  const memory = buildMemory(project.segments, project.work);
  if (memory.length === 0) return { project, filled: 0 };
  let next = project;
  let filled = 0;
  for (const s of project.segments) {
    if (workOf(next, s.id).status !== "empty") continue;
    const draft = exactDraft(memory, s.source, project.sourceLanguage, s.id);
    if (!draft) continue;
    next = applyEvent(next, s.id, { type: "draft", text: draft, origin: "memory" }, now);
    filled++;
  }
  return { project: next, filled };
}

/**
 * Plans helper work: "draft" for segments still empty (after the memory filled what it could),
 * "check" for segments with text that are not approved yet. Segments already waiting are not
 * planned twice.
 */
export function planHelper(project: TranslationProject, job: QueueJob, now: string): TranslationProject {
  const base = job === "draft" ? fillFromMemory(project, now).project : project;
  const wanted = base.segments.filter((s) => {
    const w = workOf(base, s.id);
    return job === "draft" ? w.status === "empty" : (w.status === "drafted" || w.status === "edited") && w.target.trim().length > 0;
  });
  return { ...base, updatedAt: now, queue: enqueue(base.queue, job, wanted.map((s) => ({ id: s.id, length: s.source.length + (job === "check" ? workOf(base, s.id).target.length : 0) }))) };
}

/**
 * The helper's validated answer to one batch. Drafts fill only segments that are still empty
 * (a translator who typed meanwhile keeps their text, and the helper's doubts about its own
 * draft are then dropped too). Doubts and back-translations are stored as the helper's notes on
 * the text they are about.
 */
export function applyHelperReply(project: TranslationProject, batch: Batch, reply: HelperReply, now: string, sent?: ReadonlyMap<string, string>): TranslationProject {
  let next = project;
  const drafted = new Set<string>();
  if (batch.job === "draft") {
    for (const d of reply.drafts) {
      const before = workOf(next, d.id);
      next = applyEvent(next, d.id, { type: "draft", text: d.text, origin: "helper" }, now);
      if (before.status === "empty" && workOf(next, d.id).target === d.text) drafted.add(d.id);
    }
  }
  const doubts = new Map<string, HelperDoubt[]>();
  for (const d of reply.doubts) doubts.set(d.id, [...(doubts.get(d.id) ?? []), d.doubt].slice(0, 10));
  for (const id of batch.segmentIds) {
    // Notes only about the text they were written for: the helper's own draft, or the text that was sent.
    if (batch.job === "draft" && !drafted.has(id)) continue;
    if (batch.job === "check" && sent && sent.get(id) !== workOf(next, id).target) continue;
    const back = batch.job === "check" ? reply.back.find((b) => b.id === id)?.text : undefined;
    next = applyEvent(next, id, { type: "helper-check", doubts: doubts.get(id) ?? [], ...(back !== undefined ? { backTranslation: back } : {}) }, now);
  }
  return { ...next, queue: finishBatch(next.queue, batch.id, reply.dropped), updatedAt: now };
}

/** A batch that failed: the queue keeps it with the error code; nothing else changes. */
export function failHelperBatch(project: TranslationProject, batch: Batch, code: string, now: string): TranslationProject {
  return { ...project, queue: failBatch(project.queue, batch.id, code), updatedAt: now };
}

/** A new version of the source: work moves to the matching new segments (align.ts). */
export function replaceSource(project: TranslationProject, segmented: Segmented, now: string, original?: unknown) {
  const carried = carryWork(project.segments, segmented.segments, project.work);
  const next: TranslationProject = {
    ...project,
    updatedAt: now,
    chapters: segmented.chapters,
    segments: segmented.segments,
    skeleton: segmented.skeleton,
    work: carried.work,
    // Batches name old segment ids; they are planned again from the new source.
    queue: emptyQueue(),
    ...(original !== undefined ? { original } : {}),
  };
  return { project: next, report: carried.report };
}

/** Segments of one chapter part, in order. */
export function chapterSegments(project: TranslationProject, chapter: number): Segment[] {
  return project.segments.filter((s) => s.chapter === chapter);
}

/**
 * The index of the next segment after `from` (wrapping around) that matches; -1 when none does.
 * Used for "Next unfinished" and "Next doubtful".
 */
export function nextIndex(segments: readonly Segment[], from: number, matches: (s: Segment) => boolean): number {
  for (let k = 1; k <= segments.length; k++) {
    const i = (from + k) % segments.length;
    if (matches(segments[i])) return i;
  }
  return -1;
}

export const isUnfinished = (project: TranslationProject) => (s: Segment) => !isDone(workOf(project, s.id).status);

/**
 * A second reader's copy coming back: for every segment whose text is still the same here, their
 * "reviewed" counts and their comments are added. A segment the translator changed meanwhile keeps
 * the translator's text; the reader's comments still come in, so nothing they wrote is lost.
 */
export function mergeReview(mine: TranslationProject, theirs: TranslationProject, now: string): { project: TranslationProject; reviewed: number; comments: number } {
  let reviewed = 0;
  let comments = 0;
  const work = { ...mine.work };
  for (const s of mine.segments) {
    const other = theirs.work[s.id];
    if (!other) continue;
    const here = workOf(mine, s.id);
    let next = here;
    if (other.status === "reviewed" && here.status === "approved" && other.target === here.target) {
      next = reduceSegment(next, { type: "review" });
      reviewed++;
    }
    const known = new Set(here.comments.map((c) => `${c.by}|${c.at}|${c.text}`));
    const fresh = other.comments.filter((c) => !known.has(`${c.by}|${c.at}|${c.text}`));
    if (fresh.length) {
      next = { ...next, comments: [...next.comments, ...fresh] };
      comments += fresh.length;
    }
    work[s.id] = next;
  }
  return { project: { ...mine, work, updatedAt: now }, reviewed, comments };
}

// ── the project file ───────────────────────────────────────────────────────────────────────────

const plain = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !CONTROL_CHARACTERS.test(s), "no control characters");
const language = z.string().regex(LANGUAGE_CODE_PATTERN);
const segmentId = z.string().regex(/^s[0-9a-f]{12}(-\d{1,5})?$/, "not a segment id");
const date = z.string().max(40);

const snapshotSchema = z.strictObject({ target: plain(MAX_SEGMENT_CHARS), status: z.enum(SEGMENT_STATUSES), origin: z.enum(DRAFT_ORIGINS).optional() });
const workSchema = z.strictObject({
  target: plain(MAX_SEGMENT_CHARS),
  status: z.enum(SEGMENT_STATUSES),
  origin: z.enum(DRAFT_ORIGINS).optional(),
  history: z.array(snapshotSchema).max(MAX_HISTORY),
  dismissed: z.array(z.string().max(200)).max(100),
  comments: z.array(z.strictObject({ by: plain(80), text: plain(1000), at: date })).max(50),
  helperDoubts: z.array(z.strictObject({ words: z.array(plain(80)).max(6), reason: plain(300) })).max(10).optional(),
  backTranslation: plain(MAX_SEGMENT_CHARS).optional(),
  sourceChanged: z.boolean().optional(),
});

export const projectFileSchema = z.strictObject({
  format: z.literal(PROJECT_FORMAT),
  version: z.literal(PROJECT_VERSION),
  id: z.string().regex(/^t-[a-z2-7]{12}$/),
  title: plain(120),
  sourceLanguage: language,
  targetLanguage: language,
  sourceFormat: z.enum(SOURCE_FORMATS),
  // A project kept before levels names the lesson's age group too: accepted and ignored.
  sourceRef: z.preprocess(
    withoutAgeGroup,
    z.strictObject({
      kind: z.enum(SOURCE_KINDS),
      id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(64).optional(),
      fileName: plain(200).optional(),
    }),
  ),
  licence: z.enum(PROJECT_LICENCES),
  sourceCredit: plain(120),
  sourceUrl: z.string().max(500).refine((u) => u === "" || SOURCE_URL.test(u), "not a web address"),
  publicDomain: publicDomainSchema.optional(),
  notices: z.array(plain(1000)).max(10).optional(),
  sourceLabel: plain(60),
  sourceDir: z.enum(SOURCE_DIRECTIONS),
  translator: z.strictObject({ penName: plain(80) }),
  reader: z.strictObject({ penName: plain(80) }).optional(),
  createdAt: date,
  updatedAt: date,
  chapters: z.array(z.strictObject({ title: plain(300), part: z.number().int().min(1).max(1000) })).min(1).max(MAX_SEGMENTS),
  segments: z
    .array(
      z.strictObject({
        id: segmentId,
        hash: z.string().regex(/^[0-9a-f]{16}$/),
        unit: z.string().max(200).regex(/^[\w.-]+$/, "not a unit address"),
        chapter: z.number().int().min(0),
        source: plain(MAX_SEGMENT_CHARS),
        joiner: z.string().max(20).regex(/^\s*$/, "a joiner is whitespace"),
      }),
    )
    .min(1)
    .max(MAX_SEGMENTS),
  skeleton: z.array(z.strictObject({ unit: z.string().max(200).optional(), fixed: plain(20_000).optional(), lead: plain(40), after: z.string().max(200).regex(/^\s*$/) })).max(MAX_SEGMENTS * 2),
  work: z.record(segmentId, workSchema),
  glossary: z.array(z.strictObject({ source: plain(MAX_TERM), target: plain(MAX_TERM), note: plain(MAX_NOTE).optional() })).max(MAX_GLOSSARY),
  words: z.array(plain(MAX_USED_WORD)).max(MAX_USED_WORDS).optional(),
  queue: z.strictObject({
    paused: z.boolean(),
    batches: z
      .array(
        z.strictObject({
          id: z.string().max(40),
          job: z.enum(QUEUE_JOBS),
          segmentIds: z.array(segmentId).max(64),
          state: z.enum(BATCH_STATES),
          error: z.string().max(60).optional(),
          attempts: z.number().int().min(0).max(1000),
          dropped: z.number().int().min(0).max(10_000).optional(),
        }),
      )
      .max(5000),
  }),
  original: z.unknown().optional(),
});

/** A project file larger than this is refused unread. */
export const MAX_PROJECT_FILE = 12 * 1024 * 1024;

export type ParsedProject = { ok: true; project: TranslationProject } | { ok: false; errors: string[] };

/** Reads a project file (from this device or from someone else) and checks that it holds together. */
export function parseProjectFile(text: string): ParsedProject {
  if (text.length > MAX_PROJECT_FILE) return { ok: false, errors: ["(root): too large"] };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["(root): not JSON"] };
  }
  const parsed = projectFileSchema.safeParse(json);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.slice(0, 12).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  const p = parsed.data;
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const s of p.segments) {
    if (ids.has(s.id)) errors.push(`segments: "${s.id}" appears twice`);
    ids.add(s.id);
    if (s.chapter >= p.chapters.length) errors.push(`segments: "${s.id}" is in a chapter that does not exist`);
  }
  for (const id of Object.keys(p.work)) if (!ids.has(id)) errors.push(`work: "${id}" is not a segment`);
  if (p.licence === INTERFACE_LICENCE && p.sourceFormat !== "messages") errors.push("licence: the interface licence is for message files only");
  for (const b of p.queue.batches) if (b.segmentIds.some((id) => !ids.has(id))) errors.push(`queue: batch "${b.id}" names a segment that does not exist`);
  if (errors.length) return { ok: false, errors: errors.slice(0, 12) };
  const work: Record<string, SegmentWork> = {};
  for (const s of p.segments) work[s.id] = (p.work[s.id] as SegmentWork | undefined) ?? emptyWork();
  return { ok: true, project: { ...(p as TranslationProject), work, queue: restoreQueue(p.queue as HelperQueue) } };
}

/** The project as a file (JSON). */
export function projectFile(project: TranslationProject): string {
  return JSON.stringify(project);
}
