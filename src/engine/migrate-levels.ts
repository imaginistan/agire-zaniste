/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Bringing a device's own data forward from age groups to levels (docs/DECISIONS.md #69).
 *
 * What an earlier version kept on the device named a lesson's folder ("3-6", "7-10", "11-15") in
 * every progress record. The record's key (`progress:<language>:<lesson>`) never held it, so the
 * key stays and the value is rewritten: `ageGroup` becomes the `level` the folder stood for.
 *
 * The rules, in the order they matter:
 *  - nothing is lost: the level is a one-to-one image of the folder, and every other field is copied;
 *  - nothing is deleted before the new form is written and read back equal; a record that cannot be
 *    brought forward is left exactly as it was and counted;
 *  - reading never waits for the migration: `readProgress` understands both forms, so a device that
 *    has not migrated yet (or stopped halfway) works the same;
 *  - running again changes nothing (a flag is kept once every record is in the new form).
 *
 * Pure over a small key-value interface, so it is tested without a browser. The browser's store is
 * src/lib/storage/migrate-levels.ts.
 */
import { levelFromLegacy, isLevel } from "@/content/schema/levels";
import type { LessonProgress } from "@/engine/progress";

export const PROGRESS_PREFIX = "progress:";
/** Kept once every progress record is in the new form. */
export const MIGRATION_FLAG = "migrated:levels-v1";
/** The lessons saved for offline use, by "<language>/<lesson>" (src/lib/storage/offline-store.ts). */
export const SAVED_LESSONS_KEY = "offline:lessons";

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

/**
 * A stored progress record in either form, as the current form; undefined when it is neither.
 * A record that already has a level is returned as it is (an old `ageGroup` next to it is dropped).
 */
export function readProgress(value: unknown): LessonProgress | undefined {
  if (!isRecord(value)) return undefined;
  const { ageGroup, level, ...rest } = value;
  const known = isLevel(level) ? level : levelFromLegacy(ageGroup);
  if (known === undefined) return undefined;
  if (typeof rest.lessonId !== "string" || typeof rest.language !== "string") return undefined;
  return { ...rest, level: known } as unknown as LessonProgress;
}

/** What the migration needs from the device's store. */
export interface DeviceKv {
  entries(): Promise<[string, unknown][]>;
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  /** One read-write step: a lesson finished at the same moment is never overwritten by an older copy. */
  update(key: string, change: (current: unknown) => unknown): Promise<void>;
}

export interface LevelMigrationReport {
  /** The flag was already there: nothing was read or written. */
  alreadyDone: boolean;
  /** Records rewritten and read back equal. */
  migrated: number;
  /** Records that were already in the new form. */
  current: number;
  /** Records left exactly as they were: unreadable, or the rewrite did not read back equal. */
  untouched: string[];
  /** The flag was written (only when no record was left untouched by a failed write). */
  complete: boolean;
}

/** A record in the current form: a level, and no age group left beside it. */
const isCurrentForm = (value: unknown): boolean => isRecord(value) && isLevel(value.level) && !("ageGroup" in value);

export async function migrateLevels(kv: DeviceKv): Promise<LevelMigrationReport> {
  if ((await kv.get(MIGRATION_FLAG)) === true) return { alreadyDone: true, migrated: 0, current: 0, untouched: [], complete: true };
  const report: LevelMigrationReport = { alreadyDone: false, migrated: 0, current: 0, untouched: [], complete: false };
  let failedWrite = false;
  for (const [key, value] of await kv.entries()) {
    if (typeof key !== "string" || !key.startsWith(PROGRESS_PREFIX)) continue;
    const next = readProgress(value);
    if (!next) {
      report.untouched.push(key);
      continue;
    }
    if (isCurrentForm(value)) {
      report.current++;
      continue;
    }
    try {
      await kv.update(key, (current) => readProgress(current) ?? current);
      const back = await kv.get(key);
      if (!isCurrentForm(back) || !readProgress(back)) throw new Error("not in the new form after the write");
      report.migrated++;
    } catch {
      // The earlier value is only ever replaced by a readable new form, so there is nothing to put back.
      failedWrite = true;
      report.untouched.push(key);
    }
  }
  // Lessons saved for offline use are remembered by language and lesson, but the page that was
  // saved sits at the old address (it named the folder). Forget the marks, so the list offers to
  // save each lesson again at its new address; the pages already in the cache are not touched.
  if (!failedWrite) {
    const saved = await kv.get(SAVED_LESSONS_KEY);
    if (Array.isArray(saved) && saved.length > 0) await kv.set(SAVED_LESSONS_KEY, []);
    await kv.set(MIGRATION_FLAG, true);
    report.complete = true;
  }
  return report;
}
