/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * What an opened Agir package may contribute to this device (pure). A package is written by
 * someone else, so nothing in it is trusted: lessons must pass the lesson schema and sit at the
 * path their own language and id call for (a package made before levels may still name an old folder); media must be of a known, inert type
 * and live under a media folder. HTML, SVG, scripts and anything else are never stored, because
 * a file kept in the app's cache is served from the app's own address.
 */
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";
import { provenanceRefusal, type RefusalCode } from "@/content/schema/provenance.schema";
import { isSafePackagePath } from "@/lib/agir/manifest";

/** content/lessons/<language>/<id>.json; the older content/lessons/<language>/<folder>/<id>.json is read the same. */
const LESSON_PATH = /^content\/lessons\/([^/]+)(?:\/(?:3-6|7-10|11-15))?\/([^/]+)\.json$/;

/** Inert media types a package may add to the offline cache, by file extension. */
const MEDIA_TYPES: Record<string, string> = {
  webm: "audio/webm",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};
const MEDIA_FOLDERS = ["content/audio/", "content/assets/"];

/**
 * Where a received package's media live on this device: a folder of their own, named after the
 * package digest. Official content never lives under /content/agir/, so a package can neither
 * replace nor pre-empt a file of the school (a planted recording in an official lesson).
 */
export const PACKAGE_MEDIA_ROOT = "/content/agir";

export function packageMediaUrl(digest: string, path: string): string | null {
  if (!/^[0-9a-f]{64}$/.test(digest) || !isSafePackagePath(path)) return null;
  const url = `${PACKAGE_MEDIA_ROOT}/${digest}/${path}`;
  // Belt and braces: the URL must survive normalisation unchanged.
  return new URL(url, "https://agir.invalid").pathname === url ? url : null;
}

type MediaHolder = { imageUrl?: string; audioUrl?: string | null };

/**
 * A lesson read from a package, with every media URL that names a file of the package pointed
 * at that package's own folder. URLs to files the package does not carry are left alone (they
 * can only name this school's own /content/ files, see the lesson schema).
 */
export function withPackageMedia(lesson: Lesson, digest: string, packageFiles: ReadonlySet<string>): Lesson {
  const move = <T extends MediaHolder>(media: T): T => {
    const out = { ...media };
    for (const key of ["imageUrl", "audioUrl"] as const) {
      const url = media[key];
      if (typeof url !== "string") continue;
      const path = url.slice(1);
      const target = packageFiles.has(path) && storableMediaType(path) ? packageMediaUrl(digest, path) : null;
      if (target) out[key] = target;
    }
    return out;
  };
  // Credits travel with the files: a part credited by its file's address follows the file to its new address.
  const provenance = lesson.provenance?.parts
    ? { ...lesson.provenance, parts: lesson.provenance.parts.map((part) => ({ ...part, ref: move({ imageUrl: part.ref }).imageUrl ?? part.ref })) }
    : lesson.provenance;
  return {
    ...lesson,
    ...(provenance ? { provenance } : {}),
    items: lesson.items.map((card) => ({
      ...card,
      prompt: move(card.prompt),
      match: card.match ? move(card.match) : card.match,
      options: card.options?.map(move),
      storyPages: card.storyPages?.map(move),
    })),
  };
}

/** The content type to store a package file under, or null when it must not be stored. */
export function storableMediaType(path: string): string | null {
  if (!MEDIA_FOLDERS.some((folder) => path.startsWith(folder))) return null;
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return MEDIA_TYPES[extension] ?? null;
}

export interface PackagedLesson {
  path: string;
  id: string;
  language: string;
  level: Level;
  title: string;
}

/** Reads one lesson out of a package, or null when it is not a valid lesson at its proper path. */
export function lessonAt(path: string, bytes: Uint8Array): Lesson | null {
  const match = LESSON_PATH.exec(path);
  if (!match) return null;
  let parsed: ReturnType<typeof parseLesson>;
  try {
    parsed = parseLesson(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  } catch {
    return null;
  }
  if (!parsed.ok) return null;
  const [, language, id] = match;
  const lesson = parsed.lesson;
  return lesson.language === language && lesson.id === id ? lesson : null;
}

export interface RefusedLesson {
  path: string;
  /** Why its credits were not accepted (`attribution.problem.<code>`). */
  codes: RefusalCode[];
}

/**
 * Lessons of a package refused because their credits are incomplete or their licence is not
 * allowed (a lesson refused for any other reason is not listed here: it is simply not a lesson).
 */
export function refusedLessonsIn(files: Map<string, Uint8Array>): RefusedLesson[] {
  const refused: RefusedLesson[] = [];
  for (const path of [...files.keys()].sort()) {
    if (!LESSON_PATH.test(path) || lessonAt(path, files.get(path)!)) continue;
    let json: unknown;
    try {
      json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(files.get(path)!));
    } catch {
      continue;
    }
    const codes = provenanceRefusal(json);
    if (codes.length > 0) refused.push({ path, codes });
  }
  return refused;
}

/** The playable lessons in a package's files, in path order. */
export function lessonsIn(files: Map<string, Uint8Array>): PackagedLesson[] {
  const found: PackagedLesson[] = [];
  for (const path of [...files.keys()].sort()) {
    const lesson = lessonAt(path, files.get(path)!);
    if (lesson) found.push({ path, id: lesson.id, language: lesson.language, level: lesson.level, title: lesson.title });
  }
  return found;
}
