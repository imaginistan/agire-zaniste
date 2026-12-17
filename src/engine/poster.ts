/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The poster poem (pure): the fruit of the word garden. A child lays out words they grew
 * themselves on an upright canvas, moves, sizes, turns and colours them, and seals the result
 * with a light signature drawn from the poster's own canonical form. The form is the "poster poem"
 * that Şêrko Bêkes brought into Kurdish poetry; the words are the child's.
 *
 * Only words the child grew to a flower or beyond can be used; nothing is typed. There are no
 * scores and no names: the seal is the signature.
 */
import { STAGES, type Garden } from "@/engine/garden";

export const POSTER_WIDTH = 360;
export const POSTER_HEIGHT = 480;
export const MAX_ITEMS = 12;
/** A word becomes poster material once it has flowered. */
export const FLOWER_STAGE = STAGES.indexOf("flower");
/** Flowering words needed before the first poster. */
export const MIN_FLOWERS = 3;

/** Font sizes (canvas units) a word can take; a picture is a square 1.25 times as large. */
export const SIZES = [20, 28, 40, 56, 76, 100] as const;
export const DEFAULT_SIZE = 2;
export const ROTATION_STEP = 15;
/** One arrow press moves an item this far. */
export const MOVE_STEP = 12;

/** The loom's five yarns (LOOM_YARN letters). */
export const INKS = ["a", "b", "c", "d", "e"] as const;
export type Ink = (typeof INKS)[number];

/** Five grounds: four dark, one undyed wool. */
export const GROUNDS = ["night", "indigo", "plum", "walnut", "wool"] as const;
export type Ground = (typeof GROUNDS)[number];

export const GROUND_COLOUR: Record<Ground, string> = {
  night: "#060a12",
  indigo: "#14234a",
  plum: "#3a1838",
  walnut: "#3b2414",
  wool: "#f3e6cc",
};

/** Ink is the bright yarn on a dark ground and its deep shade on wool, so words stay legible. */
export function inkLetter(ink: Ink, ground: Ground): string {
  return ground === "wool" ? ink.toUpperCase() : ink;
}

export interface PosterItem {
  id: string;
  kind: "word" | "picture";
  wordId: string;
  /** Centre on the canvas. */
  x: number;
  y: number;
  /** Index into SIZES. */
  size: number;
  /** Degrees, a multiple of ROTATION_STEP in (-180, 180]. */
  rotation: number;
  ink: Ink;
}

export interface Poster {
  language: string;
  ground: Ground;
  /** Back to front. */
  items: PosterItem[];
}

export function emptyPoster(language: string): Poster {
  return { language, ground: "night", items: [] };
}

/** Words that have flowered, in the order given. */
export function posterWords(garden: Garden, wordIds: string[]): string[] {
  return wordIds.filter((id) => (garden[id]?.stage ?? -1) >= FLOWER_STAGE);
}

export function canMakePoster(garden: Garden): boolean {
  return Object.values(garden).filter((p) => p.stage >= FLOWER_STAGE).length >= MIN_FLOWERS;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function normaliseRotation(degrees: number): number {
  const stepped = Math.round(degrees / ROTATION_STEP) * ROTATION_STEP;
  const wrapped = ((((stepped + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

function nextId(poster: Poster): string {
  const used = poster.items.map((i) => Number(i.id.slice(1))).filter(Number.isInteger);
  return `i${(used.length ? Math.max(...used) : 0) + 1}`;
}

/** Drops a word or its picture onto the canvas, a little below the last one. A full canvas stays as it is. */
export function addItem(poster: Poster, kind: PosterItem["kind"], wordId: string): Poster {
  if (poster.items.length >= MAX_ITEMS) return poster;
  const n = poster.items.length;
  const item: PosterItem = { id: nextId(poster), kind, wordId, x: POSTER_WIDTH / 2, y: 72 + (n % 7) * 52, size: DEFAULT_SIZE, rotation: 0, ink: INKS[n % INKS.length] };
  return { ...poster, items: [...poster.items, item] };
}

/** The same word again, beside the original: repetition is a poet's tool. */
export function repeatItem(poster: Poster, id: string): Poster {
  const source = poster.items.find((i) => i.id === id);
  if (!source || poster.items.length >= MAX_ITEMS) return poster;
  const copy = { ...source, id: nextId(poster), x: clamp(source.x + 24, 0, POSTER_WIDTH), y: clamp(source.y + 24, 0, POSTER_HEIGHT) };
  return { ...poster, items: [...poster.items, copy] };
}

function change(poster: Poster, id: string, edit: (item: PosterItem) => PosterItem): Poster {
  return { ...poster, items: poster.items.map((i) => (i.id === id ? edit(i) : i)) };
}

/** Places an item's centre, kept on the canvas and on whole units. */
export function moveTo(poster: Poster, id: string, x: number, y: number): Poster {
  return change(poster, id, (i) => ({ ...i, x: Math.round(clamp(x, 0, POSTER_WIDTH)), y: Math.round(clamp(y, 0, POSTER_HEIGHT)) }));
}

export function moveBy(poster: Poster, id: string, dx: number, dy: number): Poster {
  const item = poster.items.find((i) => i.id === id);
  return item ? moveTo(poster, id, item.x + dx, item.y + dy) : poster;
}

export function resize(poster: Poster, id: string, steps: number): Poster {
  return change(poster, id, (i) => ({ ...i, size: clamp(i.size + steps, 0, SIZES.length - 1) }));
}

export function rotate(poster: Poster, id: string, steps: number): Poster {
  return change(poster, id, (i) => ({ ...i, rotation: normaliseRotation(i.rotation + steps * ROTATION_STEP) }));
}

export function setInk(poster: Poster, id: string, ink: Ink): Poster {
  return change(poster, id, (i) => ({ ...i, ink }));
}

export function setGround(poster: Poster, ground: Ground): Poster {
  return { ...poster, ground };
}

/** Takes an item off the canvas (the word stays in the garden). */
export function takeOff(poster: Poster, id: string): Poster {
  return { ...poster, items: poster.items.filter((i) => i.id !== id) };
}

/** Brings an item to the front. */
export function toFront(poster: Poster, id: string): Poster {
  const item = poster.items.find((i) => i.id === id);
  return item ? { ...poster, items: [...poster.items.filter((i) => i.id !== id), item] } : poster;
}

/** Side of an item's square on the canvas: a word's font size, a picture 1.25 times that. */
export function itemSize(item: PosterItem): number {
  return item.kind === "picture" ? Math.round(SIZES[item.size] * 1.25) : SIZES[item.size];
}

/**
 * The poster as a canonical string: what the light signature is drawn from. Item ids are left out (they
 * are bookkeeping); order is kept, because what lies on top is part of the picture.
 */
export function canonicalPoster(poster: Poster): string {
  return JSON.stringify({
    v: 1,
    l: poster.language,
    g: poster.ground,
    i: poster.items.map((i) => [i.kind === "word" ? "w" : "p", i.wordId, Math.round(i.x), Math.round(i.y), i.size, i.rotation, i.ink]),
  });
}

/** Reads a stored poster defensively; invalid items are left out, an invalid poster is null. */
export function parsePoster(value: unknown): Poster | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.language !== "string" || !/^[a-z]{2,3}(-[a-z]+)?$/.test(raw.language)) return null;
  const ground = (GROUNDS as readonly string[]).includes(raw.ground as string) ? (raw.ground as Ground) : "night";
  const items: PosterItem[] = [];
  const seen = new Set<string>();
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    if (items.length >= MAX_ITEMS || !entry || typeof entry !== "object") continue;
    const i = entry as Record<string, unknown>;
    if (typeof i.id !== "string" || !/^i\d{1,4}$/.test(i.id) || seen.has(i.id)) continue;
    if (i.kind !== "word" && i.kind !== "picture") continue;
    if (typeof i.wordId !== "string" || !/^[a-z0-9-]{1,40}$/.test(i.wordId)) continue;
    if (![i.x, i.y, i.size, i.rotation].every((n) => typeof n === "number" && Number.isFinite(n))) continue;
    if (!(INKS as readonly string[]).includes(i.ink as string)) continue;
    seen.add(i.id);
    items.push({
      id: i.id,
      kind: i.kind,
      wordId: i.wordId,
      x: Math.round(clamp(i.x as number, 0, POSTER_WIDTH)),
      y: Math.round(clamp(i.y as number, 0, POSTER_HEIGHT)),
      size: clamp(Math.round(i.size as number), 0, SIZES.length - 1),
      rotation: normaliseRotation(i.rotation as number),
      ink: i.ink as Ink,
    });
  }
  return { language: raw.language, ground, items };
}
