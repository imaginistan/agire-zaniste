/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The order of a language's lessons, as pure data: the curriculum's order first, then the rest.
 */
/**
 * The curriculum's order first (only lessons that exist), then every other lesson of the level
 * in the order given, so lessons the curriculum does not name yet still appear in the list.
 */
export function orderLessons(lessonIds: readonly string[], curriculumIds: readonly string[]): string[] {
  const exists = new Set(lessonIds);
  const first = curriculumIds.filter((id, i) => exists.has(id) && curriculumIds.indexOf(id) === i);
  const named = new Set(first);
  return [...first, ...lessonIds.filter((id) => !named.has(id))];
}
