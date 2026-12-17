/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import { Icon } from "@/components/art/icon";
import { HelperText } from "@/components/games/helper-text";
import type { ScriptView } from "@/i18n/script/lesson-script";
import { useT } from "@/i18n/provider";

/**
 * Shared header + progress for every player (quiz and creative activities): the way back, the
 * lesson title and a thin ember progress line. One interface for everyone.
 */
export function PlayerHeader({
  lesson,
  view,
  ratio,
  right,
  backHref,
  previewMode,
}: {
  lesson: Lesson;
  view: ScriptView;
  ratio: number;
  right?: ReactNode;
  backHref?: string;
  previewMode?: boolean;
}) {
  const t = useT();
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        {backHref && !previewMode ? (
          <Link
            href={backHref}
            className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-line bg-panel text-foreground h-12 w-12`}
            aria-label={t("common.back")}
          >
            <Icon name="back" size={22} className="flip-rtl" />
          </Link>
        ) : null}
        <h1 className="min-w-0 truncate text-xl font-bold">
          <HelperText lesson={lesson} helper={{ field: "title" }} original={lesson.title} view={view} />
        </h1>
        <div className="ms-auto flex shrink-0 items-center gap-2 text-sm text-muted">
          {right}
        </div>
      </div>
      <div className="progress-track mb-4" aria-label={lesson.title} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
        <div className="progress-fill" style={{ width: `${Math.max(ratio * 100, 4)}%` }} />
      </div>
    </>
  );
}
