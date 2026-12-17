/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import type { LessonProgress } from "@/engine/progress";
import { getAllProgress } from "@/lib/storage/progress-store";

/** The lessons of one language finished on this device (at least one star). Null until read. */
export function useFinishedLessons(language: string): ReadonlySet<string> | null {
  const [done, setDone] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    let active = true;
    getAllProgress()
      .then((records: LessonProgress[]) => {
        if (active) setDone(new Set(records.filter((r) => r.language === language && r.stars > 0).map((r) => r.lessonId)));
      })
      .catch(() => active && setDone(new Set()));
    return () => {
      active = false;
    };
  }, [language]);
  return done;
}
