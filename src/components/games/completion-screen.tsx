/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect } from "react";
import type { LessonResult } from "@/engine/progress";
import { Icon } from "@/components/art/icon";
import { useInterfaceSound } from "@/components/sound/sound";
import { KokMark } from "@/components/kok/kok-mark";
import { Button, LinkButton, Stars } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";

/**
 * The end of a lesson: the school's mark, the stars and the "complete" melody, then the ways on.
 */
export function CompletionScreen({
  result,
  saved = false,
  onRestart,
  backHref,
  nextHref,
  compact,
}: {
  result: LessonResult;
  /** The result is stored on this device (false in studio preview, where nothing is stored). */
  saved?: boolean;
  onRestart: () => void;
  backHref?: string;
  nextHref?: string;
  compact?: boolean;
}) {
  const t = useT();
  const sound = useInterfaceSound();

  useEffect(() => {
    if (!compact) sound("complete");
  }, [compact, sound]);

  return (
    <div className="text-center" data-completed="" data-saved={saved ? "" : undefined}>
      <div className="cira-card mx-auto max-w-md overflow-hidden">
        <div className="flex flex-col items-center px-8 pb-6 pt-8">
          <KokMark className="h-24 w-16" />
          <h2 className="mt-3 text-3xl font-extrabold">{t("game.finished")}</h2>
          <div className="my-3">
            <Stars stars={result.stars} size="text-5xl" />
          </div>
          <p className="text-muted">{t("game.score", { score: result.score, max: result.maxScore })}</p>
        </div>
        <div className="flex flex-col gap-3 border-t border-line p-6">
          {nextHref ? (
            <LinkButton href={nextHref} className="text-lg">
              {t("game.nextLesson")}
              <Icon name="forward" size={20} className="flip-rtl" />
            </LinkButton>
          ) : null}
          <Button variant="secondary" onClick={onRestart}>
            <Icon name="again" size={20} /> {t("game.playAgain")}
          </Button>
          {backHref ? (
            <LinkButton href={backHref} variant="ghost">
              {t("game.backToLessons")}
            </LinkButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
