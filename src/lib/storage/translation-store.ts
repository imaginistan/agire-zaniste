/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Translation projects on this device (IndexedDB via idb-keyval, browser only). Nothing here talks
 * to a server: a source text and its translation leave the device only through the helper the
 * translator switched on, a file they save, or the contribution they keep and send.
 *
 * A 100-page book is not one value: the project's description is one key, and each chapter part's
 * segments and work are a key of their own, so typing in one chapter writes one small value. A
 * project is read in one transaction (getMany) and rendered chapter by chapter.
 *
 *   translate:index          the list the start screen shows (title, languages, counts)
 *   translate:p:<id>         the project without its segments and work
 *   translate:p:<id>:c:<n>   chapter part n: { segments, work }
 *   translate:helper         whether the helper is switched on for the workbench
 */
import { del, delMany, get, getMany, set, setMany } from "idb-keyval";
import type { Segment } from "@/engine/translation/segment";
import { countWork, isDone, type SegmentWork } from "@/engine/translation/state";
import type { TranslationProject } from "@/engine/translation/project";

const INDEX = "translate:index";
const HELPER = "translate:helper";
const metaKey = (id: string) => `translate:p:${id}`;
const chapterKey = (id: string, n: number) => `translate:p:${id}:c:${n}`;

export interface ProjectSummary {
  id: string;
  title: string;
  sourceLanguage: string;
  /** The name typed for a source language the school does not have. */
  sourceLabel?: string;
  targetLanguage: string;
  updatedAt: string;
  total: number;
  done: number;
  /** This copy is a second reader's. */
  reading: boolean;
}

type Meta = Omit<TranslationProject, "segments" | "work"> & { chapterCount: number };
interface ChapterValue {
  segments: Segment[];
  work: Record<string, SegmentWork>;
}

function summary(p: TranslationProject): ProjectSummary {
  const counts = countWork(
    p.segments.map((s) => s.id),
    p.work,
  );
  return { id: p.id, title: p.title, sourceLanguage: p.sourceLanguage, sourceLabel: p.sourceLabel, targetLanguage: p.targetLanguage, updatedAt: p.updatedAt, total: counts.total, done: counts.approved + counts.reviewed, reading: !!p.reader };
}

function chapterValue(p: TranslationProject, n: number): ChapterValue {
  const segments = p.segments.filter((s) => s.chapter === n);
  return { segments, work: Object.fromEntries(segments.map((s) => [s.id, p.work[s.id]]).filter(([, w]) => w)) };
}

function metaOf(p: TranslationProject): Meta {
  const { segments: _s, work: _w, ...rest } = p;
  void _s;
  void _w;
  return { ...rest, chapterCount: p.chapters.length };
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const index = (await get<ProjectSummary[]>(INDEX)) ?? [];
  return Array.isArray(index) ? [...index].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
}

async function writeIndex(p: TranslationProject) {
  const index = (await get<ProjectSummary[]>(INDEX)) ?? [];
  await set(INDEX, [...index.filter((x) => x.id !== p.id), summary(p)]);
}

export async function loadProject(id: string): Promise<TranslationProject | null> {
  const meta = await get<Meta>(metaKey(id));
  if (!meta) return null;
  const chapters = await getMany<ChapterValue | undefined>(Array.from({ length: meta.chapterCount }, (_, n) => chapterKey(id, n)));
  const { chapterCount: _c, ...rest } = meta;
  void _c;
  const segments = chapters.flatMap((c) => c?.segments ?? []);
  const work = Object.assign({}, ...chapters.map((c) => c?.work ?? {})) as Record<string, SegmentWork>;
  return { ...rest, segments, work };
}

/** Writes the whole project (new, imported, or a new source). Old chapter keys beyond the new count are removed. */
export async function saveProject(p: TranslationProject): Promise<void> {
  const before = await get<Meta>(metaKey(p.id));
  await setMany([[metaKey(p.id), metaOf(p)], ...p.chapters.map((_, n) => [chapterKey(p.id, n), chapterValue(p, n)] as [string, ChapterValue])]);
  if (before && before.chapterCount > p.chapters.length) await delMany(Array.from({ length: before.chapterCount - p.chapters.length }, (_, k) => chapterKey(p.id, p.chapters.length + k)));
  await writeIndex(p);
}

/** Writes the description and only the chapter parts that changed. */
export async function saveChapters(p: TranslationProject, chapters: Iterable<number>): Promise<void> {
  const entries: [string, unknown][] = [[metaKey(p.id), metaOf(p)]];
  for (const n of new Set(chapters)) if (n >= 0 && n < p.chapters.length) entries.push([chapterKey(p.id, n), chapterValue(p, n)]);
  await setMany(entries);
  await writeIndex(p);
}

export async function deleteProject(id: string): Promise<void> {
  const meta = await get<Meta>(metaKey(id));
  await delMany([metaKey(id), ...Array.from({ length: meta?.chapterCount ?? 0 }, (_, n) => chapterKey(id, n))]);
  const index = (await get<ProjectSummary[]>(INDEX)) ?? [];
  await set(INDEX, index.filter((x) => x.id !== id));
}

export async function getHelperOn(): Promise<boolean> {
  return (await get<boolean>(HELPER)) === true;
}

export async function setHelperOn(on: boolean): Promise<void> {
  if (on) await set(HELPER, true);
  else await del(HELPER);
}

/** How many segments of a project are approved (for a short line on the start screen). */
export const doneCount = (p: TranslationProject) => p.segments.filter((s) => isDone(p.work[s.id]?.status ?? "empty")).length;
