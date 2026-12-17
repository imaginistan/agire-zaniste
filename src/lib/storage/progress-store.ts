/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * On-device persistence (IndexedDB via idb-keyval). This is the only place
 * learner data is stored; nothing here talks to a server. All functions are
 * safe to call only in the browser.
 */
import { createTeacherKey, teacherIdFromKey } from "@/lib/teacher-id";
import type { LocalAiConfig } from "@/lib/llm/local-ai";
import { clear, del, entries, get, set, update } from "idb-keyval";
import type { LessonProgress } from "@/engine/progress";
import { mergeResult, progressKey, resultFromSession, type LessonResult } from "@/engine/progress";
import type { GameSession } from "@/engine/session";
import type { Level } from "@/content/schema/levels";
import { PROGRESS_PREFIX, readProgress } from "@/engine/migrate-levels";

const SETTINGS_KEY = "settings";

export interface DeviceSettings {
  teacherMode: boolean;
  contributorName: string;
  learnerName: string;
  /** Chosen script per content language ("primary" = the language's own script). */
  scripts: Record<string, "primary" | "alt">;
  /** Secret key behind the public teacher id; never leaves the device unless the teacher copies it. */
  teacherKey?: string;
  /** Switches off the animations (the sky stands still), in addition to the system setting. */
  reduceMotion?: boolean;
  /** The teacher's own AI (local endpoint or in-browser model); never required. */
  localAi?: LocalAiConfig;
  teacherId?: string;
  /**
   * The language the child chose to learn (a code from content/languages.json). A device
   * preference like the script choice: it stays in IndexedDB and opens the Learn tab, the garden,
   * the library and the tracks in that language. Unset until the child picks one.
   */
  learnLanguage?: string;
  /** The deployment's studio code, typed once by the teacher; only ever sent to this school's own server. */
  studioCode?: string;
  /** The interface sounds (taps, right and wrong answers). On unless switched off. */
  sound?: boolean;
  /** Workshop contributions are signed as the anonymous teacher collective instead of the pen name. */
  contribCollective?: boolean;
}

const defaultSettings: DeviceSettings = { teacherMode: false, contributorName: "", learnerName: "", scripts: {} };

/** Creates the teacher's secret key and public id on first use and keeps them on this device. */
export async function ensureTeacherIdentity(): Promise<{ teacherId: string; teacherKey: string }> {
  const current = await getSettings();
  if (current.teacherKey && current.teacherId) return { teacherId: current.teacherId, teacherKey: current.teacherKey };
  const teacherKey = createTeacherKey();
  const teacherId = await teacherIdFromKey(teacherKey);
  await updateSettings({ teacherKey, teacherId });
  return { teacherId, teacherKey };
}

export async function getProgress(language: string, lessonId: string): Promise<LessonProgress | undefined> {
  return readProgress(await get<unknown>(progressKey(language, lessonId)));
}

export async function getAllProgress(): Promise<LessonProgress[]> {
  // Records from before levels are read as the level they stood for, whether or not they were migrated yet.
  const all = await entries<string, unknown>();
  return all.flatMap(([key, value]) => (typeof key === "string" && key.startsWith(PROGRESS_PREFIX) ? readProgress(value) ?? [] : []));
}

export async function recordResult(result: LessonResult, meta: { language: string; level: Level }): Promise<LessonProgress> {
  const key = progressKey(meta.language, result.lessonId);
  // One read-write transaction: a child who leaves the page the moment a lesson ends must not
  // lose it between a read and a later write.
  let next: LessonProgress | undefined;
  await update<LessonProgress>(key, (previous) => (next = mergeResult(previous, result, meta)));
  return next ?? mergeResult(undefined, result, meta);
}

export async function recordSession(session: GameSession, meta: { language: string; level: Level }): Promise<LessonProgress> {
  return recordResult(resultFromSession(session), meta);
}

export async function eraseAllProgress(): Promise<void> {
  const all = await entries<string>();
  await Promise.all(all.filter(([key]) => typeof key === "string" && key.startsWith(PROGRESS_PREFIX)).map(([key]) => del(key)));
}

export async function getSettings(): Promise<DeviceSettings> {
  // Earlier versions asked the learner's age and kept it here; the school no longer asks, so an
  // answer left on a device is dropped when the settings are read and gone at the next save.
  const { ageGroup: _forgotten, ...stored } = (await get<Partial<DeviceSettings> & { ageGroup?: unknown }>(SETTINGS_KEY)) ?? {};
  void _forgotten;
  return { ...defaultSettings, ...stored };
}

export async function updateSettings(patch: Partial<DeviceSettings>): Promise<DeviceSettings> {
  const next = { ...(await getSettings()), ...patch };
  await set(SETTINGS_KEY, next);
  return next;
}

/** Wipes everything, including studio drafts. Used by tests and the settings screen. */
export async function eraseDevice(): Promise<void> {
  await clear();
}
