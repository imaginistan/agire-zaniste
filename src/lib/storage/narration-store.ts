/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Narration recorded on this device: a teacher's voice for a book page, a video's language
 * track, or a character's line in the media studio. Stored as blobs in IndexedDB (never
 * uploaded); the teacher can download each file to publish it through a pull request.
 *
 * Keys: `book:<language>/<bookId>/p<page>`, `video:<videoId>/<language>`, `anim:<projectId>/<clipId>`,
 * `radio:<entryId>` (the elders' box of the radio tower).
 */
import { del, get, keys, set } from "idb-keyval";

export interface Narration {
  blob: Blob;
  mimeType: string;
  durationMs: number;
  recordedAt: string;
}

const PREFIX = "narration:";

export const narrationKey = {
  bookPage: (language: string, bookId: string, page: number) => `book:${language}/${bookId}/p${page + 1}`,
  videoTrack: (videoId: string, language: string) => `video:${videoId}/${language}`,
  animClip: (projectId: string, clipId: string) => `anim:${projectId}/${clipId}`,
};

export async function saveNarration(key: string, narration: Narration): Promise<void> {
  await set(PREFIX + key, narration);
}

export async function getNarration(key: string): Promise<Narration | undefined> {
  return get<Narration>(PREFIX + key);
}

export async function deleteNarration(key: string): Promise<void> {
  await del(PREFIX + key);
}

/** Keys (without the internal prefix) that start with `prefix`, e.g. every page of one book. */
export async function narrationKeys(prefix: string): Promise<string[]> {
  return (await keys())
    .map(String)
    .filter((k) => k.startsWith(PREFIX + prefix))
    .map((k) => k.slice(PREFIX.length));
}

/** File name a maintainer can drop into the content folder: book-…-p1.webm, audio-ku-sorani.webm, … */
export function narrationFileName(key: string, extension: string): string {
  return `${key.replace(/[:/]+/g, "-")}.${extension}`;
}
