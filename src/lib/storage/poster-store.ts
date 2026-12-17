/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { get, set } from "idb-keyval";
import { sha256Hex } from "@/credentials/encoding";
import { canonicalPoster, parsePoster, type Poster } from "@/engine/poster";

/** Posters made on this device, oldest first. They never leave the device unless downloaded. */
const KEY = "posters";
export const MAX_SAVED_POSTERS = 100;

export interface SavedPoster {
  id: string;
  poster: Poster;
  /** SHA-256 of the canonical poster: the seal is woven from it. */
  digest: string;
}

async function readAll(): Promise<{ id: string; poster: Poster }[]> {
  const stored = await get(KEY);
  if (!Array.isArray(stored)) return [];
  const out: { id: string; poster: Poster }[] = [];
  for (const raw of stored) {
    if (!raw || typeof raw !== "object") continue;
    const { id, poster } = raw as Record<string, unknown>;
    const parsed = parsePoster(poster);
    if (typeof id === "string" && /^[a-z0-9]{6,32}$/.test(id) && parsed) out.push({ id, poster: parsed });
  }
  return out;
}

/** Every saved poster with its digest worked out again, so a seal always matches what is shown. */
export async function listPosters(): Promise<SavedPoster[]> {
  return Promise.all((await readAll()).map(async (p) => ({ ...p, digest: await sha256Hex(canonicalPoster(p.poster)) })));
}

function newId(): string {
  return [...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join("");
}

/** Saves a new poster, or replaces the one with this id. Null when the exhibit is full. */
export async function savePoster(id: string | null, poster: Poster): Promise<SavedPoster | null> {
  const all = await readAll();
  const existing = id ? all.findIndex((p) => p.id === id) : -1;
  if (existing < 0 && all.length >= MAX_SAVED_POSTERS) return null;
  const record = { id: existing >= 0 && id ? id : newId(), poster };
  if (existing >= 0) all[existing] = record;
  else all.push(record);
  await set(KEY, all);
  return { ...record, digest: await sha256Hex(canonicalPoster(poster)) };
}
