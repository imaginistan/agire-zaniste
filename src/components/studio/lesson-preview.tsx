/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { Lesson } from "@/content/schema/lesson.schema";
import { getLanguage } from "@/content/registry";
import { GamePlayer } from "@/components/games/game-player";
import { useT } from "@/i18n/provider";

/** Live, playable preview of the draft, using the real game components. */
export function LessonPreview({ lesson }: { lesson: Lesson | null }) {
  const t = useT();
  if (!lesson) return <p className="rounded-card border-[1.5px] border-dashed border-border p-6 text-center text-muted">{t("studio.noDraft")}</p>;
  const language = getLanguage(lesson.language) ?? {
    code: lesson.language,
    bcp47: lesson.language,
    name: lesson.language,
    englishName: lesson.language,
    script: "Latn" as const,
    dir: "ltr" as const,
    stewards: [],
    numerals: "latn" as const,
  };
  // Keyed on content so the engine restarts when the teacher changes the lesson.
  return (
    <div dir={language.dir} data-content-dir={language.dir} className="rounded-card border-[1.5px] border-[rgb(111_216_255/0.35)] bg-background/80 p-3 shadow-[0_0_24px_-12px_var(--cyan)]">
      <GamePlayer key={JSON.stringify(lesson.items.map((c) => c.id)) + lesson.id} lesson={lesson} language={language} previewMode />
    </div>
  );
}
