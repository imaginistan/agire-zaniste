/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Teacher studio drafts, kept in IndexedDB so a closed tab does not lose work. */
import { del, get, set } from "idb-keyval";
import type { Lesson } from "@/content/schema/lesson.schema";
import { upgradeAgeGroup } from "@/content/schema/levels";

const DRAFT_KEY = "studio:draft";
const CHAT_KEY = "studio:chat";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  at: string;
  /** Shown with an icon: a finished lesson, or a problem. */
  mark?: "done" | "problem";
}

export interface StudioDraft {
  lesson: Lesson | null;
  /** The teacher's running description, so the assistant keeps context across turns. */
  messages: ChatMessage[];
  updatedAt: string;
}

export async function loadDraft(): Promise<StudioDraft | undefined> {
  const draft = await get<StudioDraft>(DRAFT_KEY);
  // A draft kept before levels names an age group in its lesson: read it as the level it stood for.
  return draft ? { ...draft, lesson: draft.lesson ? upgradeAgeGroup(draft.lesson) : null } : undefined;
}

export async function saveDraft(draft: Omit<StudioDraft, "updatedAt">): Promise<StudioDraft> {
  const next: StudioDraft = { ...draft, updatedAt: new Date().toISOString() };
  await set(DRAFT_KEY, next);
  return next;
}

export async function clearDraft(): Promise<void> {
  await del(DRAFT_KEY);
  await del(CHAT_KEY);
}
