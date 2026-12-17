/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The radio tower (pure): a programme made of the voices recorded on this device. Two kinds of
 * voice exist today: the elders' box (a grandmother's tale, a word, a lullaby, recorded here
 * by her own wish) and the pages of library books that someone has read aloud. The radio plays
 * them one after another so a child can listen without looking at the screen.
 */

/** One recording in the elders' box: its id and the name its keeper gave it. */
export interface BoxEntry {
  id: string;
  title: string;
}

export const MAX_BOX_ENTRIES = 60;
export const MAX_TITLE_LENGTH = 80;

/** Reads the stored box defensively; anything malformed is left out. */
export function parseBox(value: unknown): BoxEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: BoxEntry[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const { id, title } = raw as Record<string, unknown>;
    if (typeof id !== "string" || !/^[a-z0-9]{6,32}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, title: typeof title === "string" ? title.slice(0, MAX_TITLE_LENGTH) : "" });
  }
  return out.slice(0, MAX_BOX_ENTRIES);
}

/** Adds an empty entry at the end; a full box stays as it is. */
export function addToBox(box: BoxEntry[], id: string, title: string): BoxEntry[] {
  if (box.length >= MAX_BOX_ENTRIES || box.some((e) => e.id === id)) return box;
  return [...box, { id, title: title.slice(0, MAX_TITLE_LENGTH) }];
}

export function renameInBox(box: BoxEntry[], id: string, title: string): BoxEntry[] {
  return box.map((e) => (e.id === id ? { ...e, title: title.slice(0, MAX_TITLE_LENGTH) } : e));
}

export function removeFromBox(box: BoxEntry[], id: string): BoxEntry[] {
  return box.filter((e) => e.id !== id);
}

export const boxKey = (id: string) => `radio:${id}`;

/** A book page narration key: `book:<language>/<bookId>/p<page>`. */
export function parseBookKey(key: string): { language: string; bookId: string; page: number } | null {
  const match = /^book:([^/]+)\/([^/]+)\/p(\d+)$/.exec(key);
  return match ? { language: match[1], bookId: match[2], page: Number(match[3]) } : null;
}

export interface Track {
  /** Narration store key of the sound. */
  key: string;
  kind: "elder" | "book";
  /** Elder: the name its keeper gave it. Book: the book's id (the screen shows its title). */
  title: string;
  /** Book only. */
  language?: string;
  page?: number;
}

/**
 * Today's programme: the elders' box first, in the order it was filled, then each narrated
 * book page by page. Only entries that actually have a recording are played.
 */
export function buildProgramme(box: BoxEntry[], recordedKeys: string[]): Track[] {
  const recorded = new Set(recordedKeys);
  const elders: Track[] = box.filter((e) => recorded.has(boxKey(e.id))).map((e) => ({ key: boxKey(e.id), kind: "elder", title: e.title }));
  const pages = recordedKeys
    .map((key) => ({ key, parsed: parseBookKey(key) }))
    .filter((p): p is { key: string; parsed: NonNullable<ReturnType<typeof parseBookKey>> } => p.parsed !== null)
    .sort((a, b) => a.parsed.language.localeCompare(b.parsed.language) || a.parsed.bookId.localeCompare(b.parsed.bookId) || a.parsed.page - b.parsed.page)
    .map<Track>(({ key, parsed }) => ({ key, kind: "book", title: parsed.bookId, language: parsed.language, page: parsed.page }));
  return [...elders, ...pages];
}

/** The track after this one, or null when the programme is over (the radio does not loop). */
export function nextTrack(index: number, length: number): number | null {
  return index + 1 < length ? index + 1 : null;
}

export function previousTrack(index: number): number {
  return Math.max(0, index - 1);
}
