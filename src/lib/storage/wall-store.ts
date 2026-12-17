/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { delMany, getMany, keys } from "idb-keyval";
import { WALL_PREFIX, mergeDays, parseDay, recentKeys, type WallDay } from "@/engine/wall";

/** Days of the ledger that are kept on the device. */
export const WALL_DAYS_KEPT = 30;

/** Today's counts and the total of the last `days` days, as the service worker recorded them. */
export async function readWall(days = 7, now = new Date()): Promise<{ today: WallDay; recent: WallDay }> {
  const stored = (await getMany(recentKeys(now, days))).map(parseDay);
  return { today: stored[0], recent: mergeDays(stored) };
}

/** Forgets days older than the kept window. */
export async function pruneWall(now = new Date()): Promise<void> {
  const keep = new Set(recentKeys(now, WALL_DAYS_KEPT));
  const old = (await keys()).filter((k): k is string => typeof k === "string" && k.startsWith(WALL_PREFIX) && !keep.has(k));
  if (old.length > 0) await delMany(old);
}
