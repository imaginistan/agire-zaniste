/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Server-side, build-time access to every credit: CREDITS.json (bundled files) and the records in
 * books, lessons and videos. Pages that show a book or lesson resolve its full record here, so the
 * panel is part of the static page and works offline; the credits page lists everything.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { contentIndex } from "@/content/registry";
import { getBook, libraryLanguages, listBooks } from "@/content/library";
import { listVideos } from "@/content/tv";
import { lessonMediaUrls, thirdPartyRecords, withFileCredits, type CreditEntry } from "@/content/attribution";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import { provenanceOf, type ItemProvenance, type PartProvenance } from "@/content/schema/provenance.schema";
import { videoProvenance } from "@/content/schema/video.schema";
import { creditAsPart, creditsFileSchema } from "@/lib/credits/validate";

let cached: { parts: Map<string, PartProvenance>; titles: Map<string, string> } | null = null;

/** Bundled files' credits by the address they are served at (/fonts/…, /content/assets/…). */
export function fileCredits(): Map<string, PartProvenance> {
  if (!cached) {
    const file = creditsFileSchema.parse(JSON.parse(readFileSync(path.join(process.cwd(), "CREDITS.json"), "utf8")));
    const parts = new Map<string, PartProvenance>();
    const titles = new Map<string, string>();
    for (const credit of file.credits) {
      const part = creditAsPart(credit);
      parts.set(part.ref, part);
      titles.set(part.ref, credit.title);
    }
    cached = { parts, titles };
  }
  return cached.parts;
}

/** A lesson's full record: its own, plus the credits of the files it uses. */
export function lessonCredits(lesson: Lesson): ItemProvenance | undefined {
  return withFileCredits(provenanceOf(lesson), lessonMediaUrls(lesson), fileCredits());
}

function readLesson(relPath: string): Lesson | null {
  const parsed = parseLesson(JSON.parse(readFileSync(path.join(process.cwd(), "content", relPath), "utf8")));
  return parsed.ok ? parsed.lesson : null;
}

/** Every third-party work and part the school ships, with where it is used. */
export function allCreditEntries(): CreditEntry[] {
  const entries: CreditEntry[] = [];
  for (const language of libraryLanguages()) {
    for (const summary of listBooks(language)) {
      const book = getBook(language, summary.id);
      if (!book) continue;
      for (const record of thirdPartyRecords(provenanceOf(book))) entries.push({ record, use: { kind: "book", title: book.title, href: `/library/${language}/${book.id}` } });
    }
  }
  for (const entry of contentIndex.lessons) {
    const lesson = readLesson(entry.path);
    if (!lesson) continue;
    const href = `/learn/${lesson.language}/${lesson.id}`;
    for (const record of thirdPartyRecords(lessonCredits(lesson))) entries.push({ record, use: { kind: "lesson", title: lesson.title, href } });
  }
  for (const video of listVideos()) {
    const title = Object.values(video.title)[0] ?? video.id;
    for (const record of thirdPartyRecords(videoProvenance(video))) entries.push({ record, use: { kind: "video", title, href: `/tv/${video.id}` } });
  }
  const used = new Set(entries.map((e) => ("ref" in e.record ? e.record.ref : "")));
  for (const part of fileCredits().values()) {
    // Files used inside a lesson are listed there; the rest (typefaces) belong to the app itself.
    if (!used.has(part.ref)) entries.push({ record: part, use: { kind: "file", title: part.title, href: null } });
  }
  return entries;
}
