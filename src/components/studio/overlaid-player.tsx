/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { GamePlayer } from "@/components/games/game-player";
import { OverlayBar } from "@/components/studio/overlay-mark";
import { overlayLesson } from "@/content/overlay";
import type { Language, Lesson } from "@/content/schema/lesson.schema";
import { useOverlay } from "@/content/use-overlay";
import { targetOf } from "@/engine/contrib/apply";

/**
 * The lesson player behind the device overlay: the shipped lesson with the teacher's kept changes
 * applied (marked, with a switch back to the shipped version). Until the device's log is read the
 * shipped lesson plays; the player restarts once if the overlay changes the lesson.
 */
export function OverlaidPlayer({ lesson, language, backHref, nextHref }: { lesson: Lesson; language: Language; backHref?: string; nextHref?: string }) {
  const overlay = useOverlay();
  const resolved = overlayLesson(lesson, overlay.contributions);
  const touched = overlay.kept.some((c) => {
    const t = targetOf(c);
    return !!t && t.language === lesson.language && t.lessonId === lesson.id;
  });
  return (
    <>
      {touched ? <OverlayBar overlay={overlay} mine={resolved.mine} /> : null}
      <GamePlayer key={resolved.mine ? "mine" : "shipped"} lesson={resolved.lesson} language={language} backHref={backHref} nextHref={nextHref} />
    </>
  );
}
