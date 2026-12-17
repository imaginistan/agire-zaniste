/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The learning path (docs/DECISIONS.md #70): an adult prepares an ordered list of steps for one
 * learner out of content that already exists, and the learner follows it on a very simple screen.
 *
 * A step points at a lesson, a library book or a film by its id, or is a task the adult wrote
 * (something to do away from the screen). Everything here is pure data and pure functions: no
 * storage, no clock (the caller passes `now`), no scores. Progress is a plain count of finished
 * steps; nothing is graded and nothing is counted in a row.
 */
import { z } from "zod";

export const PATH_LIMITS = { steps: 30, title: 80, learner: 40, task: 200, paths: 50 } as const;

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(64);
const languageCode = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).min(2).max(32);
const identifier = z.string().regex(/^[a-z0-9][a-z0-9-]{3,39}$/);
const time = z.number().int().nonnegative();
const title = z.string().trim().min(1).max(PATH_LIMITS.title);
const task = z.string().trim().min(1).max(PATH_LIMITS.task);

export const STEP_KINDS = ["lesson", "book", "video", "task"] as const;
export type StepKind = (typeof STEP_KINDS)[number];

const lessonStep = z.object({ id: identifier, kind: z.literal("lesson"), language: languageCode, ref: slug, doneAt: time.optional() });
const bookStep = z.object({ id: identifier, kind: z.literal("book"), language: languageCode, ref: slug, doneAt: time.optional() });
const videoStep = z.object({ id: identifier, kind: z.literal("video"), ref: slug, doneAt: time.optional() });
const taskStep = z.object({ id: identifier, kind: z.literal("task"), text: task, doneAt: time.optional() });

export const stepSchema = z.discriminatedUnion("kind", [lessonStep, bookStep, videoStep, taskStep]);
export type PathStep = z.infer<typeof stepSchema>;

export const guidedPathSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: identifier,
    title,
    /** Free text naming who the path is for. It stays on this device and is never exported. */
    learner: z.string().trim().min(1).max(PATH_LIMITS.learner).optional(),
    language: languageCode,
    createdAt: time,
    updatedAt: time,
    steps: z.array(stepSchema).max(PATH_LIMITS.steps),
  })
  .refine((p) => new Set(p.steps.map((s) => s.id)).size === p.steps.length, "step ids are unique");
export type GuidedPath = z.infer<typeof guidedPathSchema>;

/** What an adult chooses when adding a step; the id and the done mark are made here. */
export type StepInput =
  | { kind: "lesson"; language: string; ref: string }
  | { kind: "book"; language: string; ref: string }
  | { kind: "video"; ref: string }
  | { kind: "task"; text: string };

export type PathProblem = "empty" | "too-long" | "full" | "unknown-step" | "invalid";
export type PathResult = { ok: true; path: GuidedPath } | { ok: false; reason: PathProblem };

/** A fresh identifier for a path or a step; random, made on the device, carrying no information. */
export function newPathId(prefix: "p" | "s" = "p"): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Text as typed, tidied: runs of white space become one space, ends trimmed. */
export function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export interface PathDraft {
  title: string;
  learner?: string;
  language: string;
}

/** Makes an empty path. A blank name is refused; a blank learner label is simply left out. */
export function createPath(draft: PathDraft, now: number, id: string = newPathId("p")): PathResult {
  const name = tidy(draft.title);
  const learner = tidy(draft.learner ?? "");
  if (!name) return { ok: false, reason: "empty" };
  if (name.length > PATH_LIMITS.title || learner.length > PATH_LIMITS.learner) return { ok: false, reason: "too-long" };
  const parsed = guidedPathSchema.safeParse({
    schemaVersion: 1,
    id,
    title: name,
    ...(learner ? { learner } : {}),
    language: draft.language,
    createdAt: now,
    updatedAt: now,
    steps: [],
  });
  return parsed.success ? { ok: true, path: parsed.data } : { ok: false, reason: "invalid" };
}

/** Changes the name, the learner label (blank removes it) or the language. Steps are untouched. */
export function updatePath(path: GuidedPath, patch: Partial<PathDraft>, now: number): PathResult {
  const name = patch.title === undefined ? path.title : tidy(patch.title);
  const learner = patch.learner === undefined ? (path.learner ?? "") : tidy(patch.learner);
  if (!name) return { ok: false, reason: "empty" };
  if (name.length > PATH_LIMITS.title || learner.length > PATH_LIMITS.learner) return { ok: false, reason: "too-long" };
  const next: GuidedPath = {
    schemaVersion: 1,
    id: path.id,
    title: name,
    ...(learner ? { learner } : {}),
    language: patch.language ?? path.language,
    createdAt: path.createdAt,
    updatedAt: now,
    steps: path.steps,
  };
  return { ok: true, path: next };
}

/** Adds a step at the end. A task needs text; a full path takes nothing more. */
export function addStep(path: GuidedPath, input: StepInput, now: number, id: string = newPathId("s")): PathResult {
  if (path.steps.length >= PATH_LIMITS.steps) return { ok: false, reason: "full" };
  let candidate: unknown;
  if (input.kind === "task") {
    const text = tidy(input.text);
    if (!text) return { ok: false, reason: "empty" };
    if (text.length > PATH_LIMITS.task) return { ok: false, reason: "too-long" };
    candidate = { id, kind: "task", text };
  } else {
    candidate = { id, ...input };
  }
  const step = stepSchema.safeParse(candidate);
  if (!step.success) return { ok: false, reason: "invalid" };
  return { ok: true, path: { ...path, steps: [...path.steps, step.data], updatedAt: now } };
}

export function removeStep(path: GuidedPath, stepId: string, now: number): PathResult {
  if (!path.steps.some((s) => s.id === stepId)) return { ok: false, reason: "unknown-step" };
  return { ok: true, path: { ...path, steps: path.steps.filter((s) => s.id !== stepId), updatedAt: now } };
}

/** Moves a step to a position (0 is first); a position past either end is held at the end. */
export function moveStep(path: GuidedPath, stepId: string, to: number, now: number): PathResult {
  const from = path.steps.findIndex((s) => s.id === stepId);
  if (from < 0) return { ok: false, reason: "unknown-step" };
  const target = Math.max(0, Math.min(path.steps.length - 1, Math.trunc(to)));
  const steps = [...path.steps];
  const [step] = steps.splice(from, 1);
  steps.splice(target, 0, step);
  return { ok: true, path: { ...path, steps, updatedAt: now } };
}

/** One place up (-1) or down (+1); the first step cannot go up and the last cannot go down. */
export function shiftStep(path: GuidedPath, stepId: string, by: -1 | 1, now: number): PathResult {
  const from = path.steps.findIndex((s) => s.id === stepId);
  if (from < 0) return { ok: false, reason: "unknown-step" };
  return moveStep(path, stepId, from + by, now);
}

/** Marks a step done (with the time) or not done. Marking twice keeps the first time. */
export function markStep(path: GuidedPath, stepId: string, done: boolean, now: number): PathResult {
  const step = path.steps.find((s) => s.id === stepId);
  if (!step) return { ok: false, reason: "unknown-step" };
  const steps = path.steps.map((s): PathStep => {
    if (s.id !== stepId) return s;
    if (done) return { ...s, doneAt: s.doneAt ?? now };
    return stripDone(s);
  });
  return { ok: true, path: { ...path, steps, updatedAt: now } };
}

/** Forgets every done mark, so the path can be walked again. */
export function resetPath(path: GuidedPath, now: number): GuidedPath {
  return { ...path, steps: path.steps.map(stripDone), updatedAt: now };
}

function stripDone(step: PathStep): PathStep {
  switch (step.kind) {
    case "lesson":
      return { id: step.id, kind: "lesson", language: step.language, ref: step.ref };
    case "book":
      return { id: step.id, kind: "book", language: step.language, ref: step.ref };
    case "video":
      return { id: step.id, kind: "video", ref: step.ref };
    case "task":
      return { id: step.id, kind: "task", text: step.text };
  }
}

/** The first step that is not done yet, in the order of the path; undefined when none is left. */
export function nextOpenStep(path: GuidedPath): PathStep | undefined {
  return path.steps.find((s) => s.doneAt === undefined);
}

export interface PathProgress {
  done: number;
  total: number;
  /** True when the path has steps and every one is done. */
  complete: boolean;
}

/** A plain count of finished steps. There is no percentage, score or streak. */
export function pathProgress(path: GuidedPath): PathProgress {
  const done = path.steps.filter((s) => s.doneAt !== undefined).length;
  return { done, total: path.steps.length, complete: path.steps.length > 0 && done === path.steps.length };
}

/** The path to continue from the home screen: the most recently touched one that is not finished. */
export function pathToContinue(paths: readonly GuidedPath[]): GuidedPath | undefined {
  return [...paths]
    .filter((p) => p.steps.length > 0 && !pathProgress(p).complete)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

/** Reads one stored value; anything that does not fit the model is dropped, never repaired. */
export function parsePath(value: unknown): GuidedPath | undefined {
  const parsed = guidedPathSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** Reads a stored list: valid paths only, no duplicates by id, at most PATH_LIMITS.paths. */
export function parsePathList(value: unknown): GuidedPath[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const paths: GuidedPath[] = [];
  for (const item of value) {
    const path = parsePath(item);
    if (path && !seen.has(path.id)) {
      seen.add(path.id);
      paths.push(path);
    }
  }
  return paths.slice(0, PATH_LIMITS.paths);
}

/** Puts a path in a list: replaces the one with the same id, or adds it at the front. */
export function upsertPath(list: readonly GuidedPath[], path: GuidedPath): GuidedPath[] {
  const exists = list.some((p) => p.id === path.id);
  return exists ? list.map((p) => (p.id === path.id ? path : p)) : [path, ...list].slice(0, PATH_LIMITS.paths);
}

/* ------------------------------------------------------------------ files */

export const PATH_FILE_FORMAT = "agir-path";

const fileStep = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("lesson"), language: languageCode, ref: slug }),
  z.object({ kind: z.literal("book"), language: languageCode, ref: slug }),
  z.object({ kind: z.literal("video"), ref: slug }),
  z.object({ kind: z.literal("task"), text: task }),
]);

export const pathFileSchema = z.object({
  format: z.literal(PATH_FILE_FORMAT),
  version: z.literal(1),
  title,
  language: languageCode,
  steps: z.array(fileStep).max(PATH_LIMITS.steps),
});
export type PathFile = z.infer<typeof pathFileSchema>;

/** The shareable form of a path: its name, language and steps. No learner label, no done marks, no ids. */
export function toPathFile(path: GuidedPath): PathFile {
  return {
    format: PATH_FILE_FORMAT,
    version: 1,
    title: path.title,
    language: path.language,
    steps: path.steps.map((s): PathFile["steps"][number] => {
      switch (s.kind) {
        case "lesson":
        case "book":
          return { kind: s.kind, language: s.language, ref: s.ref };
        case "video":
          return { kind: "video", ref: s.ref };
        case "task":
          return { kind: "task", text: s.text };
      }
    }),
  };
}

/** Opens a path file as a new path on this device (new ids, nothing done). Anything else gives undefined. */
export function pathFromFile(value: unknown, now: number, makeId: (prefix: "p" | "s") => string = newPathId): GuidedPath | undefined {
  const file = pathFileSchema.safeParse(value);
  if (!file.success) return undefined;
  return parsePath({
    schemaVersion: 1,
    id: makeId("p"),
    title: file.data.title,
    language: file.data.language,
    createdAt: now,
    updatedAt: now,
    steps: file.data.steps.map((s) => ({ ...s, id: makeId("s") })),
  });
}

/* ------------------------------------------------------ content and places */

/** What the pages know about existing content, so a step can be shown by its title and picture. */
export interface PathCatalogue {
  lessons: { language: string; id: string; title: string }[];
  books: { language: string; id: string; title: string; cover: string }[];
  videos: { id: string; title: string; poster: string }[];
}

export interface StepView {
  /** False when the lesson, book or film is not in this copy of the school. */
  found: boolean;
  title: string;
  /** A picture (emoji) when the content has one. */
  emoji?: string;
}

/** A function that finds the title and picture of a step; built once per catalogue. */
export function stepResolver(catalogue: PathCatalogue): (step: PathStep) => StepView {
  const lessons = new Map(catalogue.lessons.map((l) => [`${l.language}/${l.id}`, l]));
  const books = new Map(catalogue.books.map((b) => [`${b.language}/${b.id}`, b]));
  const videos = new Map(catalogue.videos.map((v) => [v.id, v]));
  return (step) => {
    switch (step.kind) {
      case "task":
        return { found: true, title: step.text };
      case "lesson": {
        const hit = lessons.get(`${step.language}/${step.ref}`);
        return { found: Boolean(hit), title: hit?.title ?? step.ref };
      }
      case "book": {
        const hit = books.get(`${step.language}/${step.ref}`);
        return { found: Boolean(hit), title: hit?.title ?? step.ref, emoji: hit?.cover };
      }
      case "video": {
        const hit = videos.get(step.ref);
        return { found: Boolean(hit), title: hit?.title ?? step.ref, emoji: hit?.poster };
      }
    }
  };
}

/** The existing page that opens a step; a task has none. */
export function stepHref(step: PathStep, locale: string): string | undefined {
  switch (step.kind) {
    case "lesson":
      return `/${locale}/learn/${step.language}/${step.ref}`;
    case "book":
      return `/${locale}/library/${step.language}/${step.ref}`;
    case "video":
      return `/${locale}/tv/${step.ref}`;
    case "task":
      return undefined;
  }
}
