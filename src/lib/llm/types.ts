/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ErrorCode } from "@/lib/errors";
import type { Level } from "@/content/schema/levels";
import type { Lesson, LessonType, Subject } from "@/content/schema/lesson.schema";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateLessonInput {
  /** Full chat so far; the last entry is the teacher's newest message. */
  messages: ChatTurn[];
  language: string;
  level: Level;
  type: LessonType;
  subject: Subject;
  contributorName?: string;
  /** The current draft, when the teacher is refining an existing lesson. */
  currentLesson?: Lesson | null;
  today: string;
  /**
   * The teacher's interface language (a UI locale). Helper text in this language goes into the
   * lesson's translation layer; taught text stays in `language`. Optional for older clients.
   */
  uiLocale?: string;
}

export type GenerateLessonResult =
  | { kind: "lesson"; lesson: Lesson; provider: string }
  | { kind: "question"; question: string; provider: string }
  | { kind: "error"; message: string; code?: ErrorCode; vars?: Record<string, string | number>; errors?: string[]; provider: string };

export interface LlmProvider {
  readonly name: string;
  complete(system: string, messages: ChatTurn[]): Promise<string>;
}
