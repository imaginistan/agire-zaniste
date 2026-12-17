/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { IconName } from "@/components/art/icon";
import type { LessonType } from "@/content/schema/lesson.schema";

/** The icon of each kind of lesson, in the lessons list and the teacher's studio. */
export const TYPE_ART: Record<LessonType, IconName> = {
  vocabulary: "chat",
  story: "book",
  logic: "grid",
  steps: "path",
  song: "music",
  memory: "star",
  sort: "basket",
};
