/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/art/icon";
import { AcademyText } from "@/components/academy/academy-text";
import { useAcademy } from "@/components/academy/use-academy";
import type { AcademyProgramme } from "@/content/schema/academy.schema";
import { moduleStatus } from "@/engine/academy/record";
import { useI18n } from "@/i18n/provider";

type Progress = "new" | "started" | "ready" | "complete";

/** The modules of a programme in order, each with its progress from the learning record. */
export function ProgrammeModules({ programme }: { programme: AcademyProgramme }) {
  const { t, locale } = useI18n();
  const academy = useAcademy();
  const [progress, setProgress] = useState<Record<string, Progress>>({});

  useEffect(() => {
    if (!academy) return;
    let active = true;
    void (async () => {
      const learner = academy.key?.publicKey ?? academy.record.learner;
      const next: Record<string, Progress> = {};
      for (const mod of programme.modules) {
        const s = await moduleStatus(programme, mod, learner, academy.record.entries, academy.record.reviews);
        next[mod.id] = s.complete ? "complete" : s.readyForReview ? "ready" : s.done.length > 0 ? "started" : "new";
      }
      if (active) setProgress(next);
    })();
    return () => {
      active = false;
    };
  }, [academy, programme]);

  return (
    <ol className="grid gap-3">
      {programme.modules.map((mod, i) => {
        const state = progress[mod.id] ?? "new";
        return (
          <li key={mod.id}>
            <Link
              href={`/${locale}/academy/${programme.id}/${mod.id}`}
              className="cira-link flex items-start gap-4 p-4"
              data-module-progress={state}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 font-bold ${state === "complete" ? "border-leaf bg-leaf text-ink" : state === "new" ? "border-line" : "border-ember text-ember"}`}
                aria-hidden="true"
              >
                {state === "complete" ? <Icon name="check" size={20} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <AcademyText as="span" text={mod.title} className="font-read block text-lg font-semibold" />
                <AcademyText as="span" text={mod.description} className="block text-sm text-muted" />
                <span className="mt-1 block text-sm">
                  {t("academy.hours", { hours: mod.workloadHours })} ·{" "}
                  <span className="font-bold">{t(`academy.progress.${state}`)}</span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
