/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A failure that only means "this part of the page could not be fetched without a network": a
 * script chunk, a stylesheet or the page data. Such a page shows the friendly offline words, not
 * the crash screen. `online` is navigator.onLine where known (false is decisive on its own).
 */
export function isOfflineFailure(error: unknown, online?: boolean): boolean {
  if (online === false) return true;
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  return name === "ChunkLoadError" || /Loading (CSS )?chunk|Failed to load chunk|Failed to fetch|NetworkError|Load failed|Importing a module script failed|error loading dynamically imported module/i.test(message);
}
