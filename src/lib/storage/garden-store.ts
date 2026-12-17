/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { get, update } from "idb-keyval";
import { parseGarden, water, type Garden } from "@/engine/garden";

/** The word garden of one language; like all progress it lives on this device only. */
const gardenKey = (language: string) => `garden:${language}`;

export async function readGarden(language: string): Promise<Garden> {
  return parseGarden(await get(gardenKey(language)));
}

/** Waters one word and returns the garden as it now stands. */
export async function waterWord(language: string, wordId: string, remembered: boolean, today: number): Promise<Garden> {
  let next: Garden = {};
  await update(gardenKey(language), (stored) => {
    const garden = parseGarden(stored);
    next = { ...garden, [wordId]: water(garden[wordId], remembered, today) };
    return next;
  });
  return next;
}
