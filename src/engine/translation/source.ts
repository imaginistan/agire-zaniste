/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * What a source becomes before any work starts: a pasted text, a file the translator opened
 * (.txt, .md, or one of the school's JSON formats: a library book, a lesson, an interface message
 * file), or a book or lesson picked from the library. A file is untrusted: its size is limited, a
 * JSON file must pass the book or lesson schema or be a flat list of messages, and a project file
 * (agir-translation) is recognised so the start screen can open it instead. Pure.
 */
import { bookSchema, type Book } from "@/content/schema/book.schema";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import { MAX_SEGMENTS, MAX_SEGMENT_CHARS, PROJECT_FORMAT } from "@/engine/translation/project";
import { segmentBook, segmentLesson, segmentMessages, segmentText, type Segmented, type SourceFormat } from "@/engine/translation/segment";
import { CONTROL_CHARACTERS } from "@/engine/translation/text";

/** A source file larger than this is refused unread (about 600 pages of plain text). */
export const MAX_SOURCE_FILE = 2 * 1024 * 1024;
const MAX_MESSAGES = 5000;

export type SourceProblem = "empty" | "too-large" | "too-many-segments" | "segment-too-long" | "not-a-source" | "control-characters";

export interface ReadSource {
  ok: true;
  format: SourceFormat;
  segmented: Segmented;
  /** The book or lesson itself, kept for export into the same format. */
  original?: Book | Lesson;
  /** A title the source carries (a book's or lesson's title, else the file name without extension). */
  title: string;
  /** The language the source says it is in (books and lessons), when it says so. */
  language?: string;
  /** The author the source credits (books and lessons). */
  author?: string;
}

export type SourceResult = ReadSource | { ok: false; problem: SourceProblem } | { ok: false; problem: "project-file"; text: string };

function checked(result: Omit<ReadSource, "ok">): SourceResult {
  const { segments } = result.segmented;
  if (segments.length === 0) return { ok: false, problem: "empty" };
  if (segments.length > MAX_SEGMENTS) return { ok: false, problem: "too-many-segments" };
  if (segments.some((s) => s.source.length > MAX_SEGMENT_CHARS)) return { ok: false, problem: "segment-too-long" };
  if (segments.some((s) => CONTROL_CHARACTERS.test(s.source))) return { ok: false, problem: "control-characters" };
  return { ok: true, ...result };
}

/** A pasted text, plain or Markdown. */
export function fromText(text: string, markdown: boolean, title = ""): SourceResult {
  if (text.length > MAX_SOURCE_FILE) return { ok: false, problem: "too-large" };
  if (!text.trim()) return { ok: false, problem: "empty" };
  return checked({ format: markdown ? "markdown" : "text", segmented: segmentText(text, markdown), title });
}

export function fromBook(book: Book): SourceResult {
  return checked({ format: "book", segmented: segmentBook(book), original: book, title: book.title, language: book.language, author: book.contributor.name });
}

export function fromLesson(lesson: Lesson): SourceResult {
  return checked({ format: "lesson", segmented: segmentLesson(lesson), original: lesson, title: lesson.title, language: lesson.language, author: lesson.contributor.name });
}

const baseName = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 120);

/** A file the translator opened. The extension chooses how it is read; JSON is recognised by its shape. */
export function fromFile(name: string, text: string): SourceResult {
  if (text.length > MAX_SOURCE_FILE) return { ok: false, problem: "too-large" };
  const lower = name.toLowerCase();
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return fromText(text, true, baseName(name));
  if (lower.endsWith(".txt")) return fromText(text, false, baseName(name));
  if (!lower.endsWith(".json")) return { ok: false, problem: "not-a-source" };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, problem: "not-a-source" };
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) return { ok: false, problem: "not-a-source" };
  if ((json as { format?: unknown }).format === PROJECT_FORMAT) return { ok: false, problem: "project-file", text };
  const book = bookSchema.safeParse(json);
  if (book.success) return fromBook(book.data);
  const lesson = parseLesson(json);
  if (lesson.ok) return fromLesson(lesson.lesson);
  const entries = Object.entries(json as Record<string, unknown>);
  if (entries.length > 0 && entries.length <= MAX_MESSAGES && entries.every(([k, v]) => typeof v === "string" && /^[\w.-]{1,200}$/.test(k))) {
    // A message file: "_meta…" keys are notes for translators, not interface text.
    const messages = Object.fromEntries(entries.filter(([k]) => !k.startsWith("_"))) as Record<string, string>;
    return checked({ format: "messages", segmented: segmentMessages(messages), title: baseName(name) });
  }
  return { ok: false, problem: "not-a-source" };
}
