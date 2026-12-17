/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Levels (docs/DECISIONS.md #68 and #69). A level is a difficulty step, 1, 2 or 3: it says how far
 * along the school's own order a lesson, a book or a video stands, and nothing about a person. The
 * school asks nobody's age and stores none.
 *
 * Earlier versions called the same three steps "age groups" and wrote them as folder names
 * ("3-6", "7-10", "11-15") in lesson files, addresses, contributions, saved drafts and progress
 * records. Whatever still carries such a name is read here and turned into the level it always
 * stood for (first folder = level 1, and so on); the name itself is never written again. Pure: no I/O.
 */

export const LEVELS = [1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];

export function isLevel(value: unknown): value is Level {
  return typeof value === "number" && (LEVELS as readonly number[]).includes(value);
}

/**
 * The names the three steps had before levels, in level order. Kept for reading old data and for
 * the diploma's module key, whose wire format the Charter check pins (src/credentials/sign-request.ts).
 */
export const LEGACY_FOLDERS = ["3-6", "7-10", "11-15"] as const;
export type LegacyFolder = (typeof LEGACY_FOLDERS)[number];

export function isLegacyFolder(value: unknown): value is LegacyFolder {
  return typeof value === "string" && (LEGACY_FOLDERS as readonly string[]).includes(value);
}

/** The level an old folder name stood for, or undefined when the text is not one of them. */
export function levelFromLegacy(value: unknown): Level | undefined {
  const at = (LEGACY_FOLDERS as readonly unknown[]).indexOf(value);
  return at < 0 ? undefined : LEVELS[at];
}

/** The old folder name of a level: only for the diploma's module key and for writing nothing else. */
export function legacyOfLevel(level: Level): LegacyFolder {
  return LEGACY_FOLDERS[level - 1];
}

/** "1" | "2" | "3" as used for a level in object keys (the curriculum) and in addresses. */
export function levelKey(level: Level): string {
  return String(level);
}

/** The level a key such as "2" names, or undefined. */
export function levelFromKey(key: string): Level | undefined {
  const n = Number(key);
  return Number.isInteger(n) && isLevel(n) && String(n) === key ? n : undefined;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

/**
 * An object read from older storage with its `ageGroup` taken out: the field is accepted and
 * ignored. Anything that is not an object, or has no such field, comes back unchanged.
 */
export function withoutAgeGroup<T>(input: T): T {
  if (!isRecord(input) || !("ageGroup" in input)) return input;
  const { ageGroup: _forgotten, ...rest } = input;
  void _forgotten;
  return rest as T;
}

/**
 * Like withoutAgeGroup, but where the object needs a level (a lesson, a book, a video, a curriculum
 * order) the old folder name is turned into it first, unless a level is already there.
 */
export function upgradeAgeGroup<T>(input: T): T {
  if (!isRecord(input) || !("ageGroup" in input)) return input;
  const legacy = levelFromLegacy(input.ageGroup);
  const rest = withoutAgeGroup(input) as Record<string, unknown>;
  return (legacy !== undefined && !("level" in rest) ? { ...rest, level: legacy } : rest) as T;
}
