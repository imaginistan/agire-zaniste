/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { Lesson } from "@/content/schema/lesson.schema";
import { WovenGrid } from "@/components/art/woven";
import { LOOM_YARN, weaveLesson } from "@/engine/lesson-loom";
import { useT } from "@/i18n/provider";

/** The teacher's lesson, woven into its own kilim as it grows; recorded cards glow. */
export function LessonLoom({ lesson, className = "" }: { lesson: Lesson | null; className?: string }) {
  const t = useT();
  const { rows, woven, recorded } = weaveLesson(lesson);
  return (
    <figure className={`cira-card overflow-hidden rounded-card p-3 ${className}`}>
      <div className="flex justify-center">
        <WovenGrid rows={rows} yarn={(ch) => LOOM_YARN[ch]} className="h-auto max-h-80 w-full max-w-64 drop-shadow-[0_0_10px_rgba(61,255,160,0.25)]" label={t("studio.loom.label")} />
      </div>
      <figcaption className="mt-2 text-center font-mono text-xs text-muted">
        {woven === 0 ? t("studio.loom.empty") : t("studio.loom.progress", { woven, recorded })}
      </figcaption>
    </figure>
  );
}
