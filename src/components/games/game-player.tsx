/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { Language, Lesson } from "@/content/schema/lesson.schema";
import { isActivityType } from "@/content/schema/lesson.schema";
import { ActivityPlayer } from "@/components/games/activity-player";
import { QuizPlayer } from "@/components/games/quiz-player";

/**
 * Picks the right player: quiz-style lessons or creative activities (song, memory, sort). The
 * player looks the same wherever it is opened (a lesson route, Çira, the studio preview).
 */
export function GamePlayer(props: {
  lesson: Lesson;
  language: Language;
  backHref?: string;
  nextHref?: string;
  previewMode?: boolean;
}) {
  return isActivityType(props.lesson.type) ? <ActivityPlayer key={props.lesson.id} {...props} /> : <QuizPlayer key={props.lesson.id} {...props} />;
}
