/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { get, set } from "idb-keyval";
import { parseBox, type BoxEntry } from "@/engine/radio";
import { narrationKeys } from "@/lib/storage/narration-store";

/** The elders' box: the names of the recordings kept for the radio. Lives on this device only. */
const BOX_KEY = "radio:box";

export async function readBox(): Promise<BoxEntry[]> {
  return parseBox(await get(BOX_KEY));
}

export async function writeBox(box: BoxEntry[]): Promise<void> {
  await set(BOX_KEY, box);
}

/** Every recording the radio can play: the elders' box and narrated book pages. */
export async function recordedKeys(): Promise<string[]> {
  return [...(await narrationKeys("radio:")), ...(await narrationKeys("book:"))];
}

/** A short random id for a new box entry (letters and digits only). */
export function newEntryId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => (b % 36).toString(36)).join("");
}
