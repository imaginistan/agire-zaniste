/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { Card, Lesson } from "@/content/schema/lesson.schema";
import { HelperText } from "@/components/games/helper-text";
import type { GameSession } from "@/engine/session";
import { Button } from "@/components/ui/primitives";
import { useLocale, useT } from "@/i18n/provider";
import { resolveHelper } from "@/engine/translation";
import { Icon } from "@/components/art/icon";

/**
 * Shows "well done / try again", the hint after a miss, the explanation after a right answer
 * (both in the interface language when translated, otherwise in the lesson language, labelled),
 * and the Next / Skip controls.
 */
export function FeedbackBar({
  lesson,
  card,
  session,
  onNext,
  onSkip,
  dir,
  lang,
}: {
  lesson: Lesson;
  card: Card;
  session: GameSession;
  onNext: () => void;
  onSkip: () => void;
  dir: "ltr" | "rtl";
  lang: string;
}) {
  const t = useT();
  const last = session.lastAnswer?.cardId === card.id ? session.lastAnswer : null;
  const attempts = session.attempts[card.id] ?? 0;
  const locale = useLocale();
  const hasHint = !!resolveHelper(lesson, locale, { field: "hint", cardId: card.id }, card.hint);
  const hasExplanation = !!resolveHelper(lesson, locale, { field: "explanation", cardId: card.id }, card.explanation);
  const showHint = hasHint && attempts > 0 && !(last?.correct ?? false);

  return (
    <div
      className={`mt-5 flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-card border px-4 py-3 transition-colors ${
        last?.correct ? "animate-pop border-leaf bg-panel" : last ? "animate-shake border-dashed border-rose bg-panel" : "border-transparent"
      }`}
      data-feedback={last ? (last.correct ? "correct" : "wrong") : "none"}
    >
      <div className="font-display flex min-w-0 flex-1 flex-wrap items-center gap-2 text-xl font-extrabold" aria-live="polite">
        {last?.correct ? (
          <span className="inline-flex items-center gap-2 text-success-ink">
            <span className={`inline-flex items-center justify-center rounded-full border-2 border-leaf h-9 w-9`}>
              <Icon name="check" size={20} />
            </span>
            <span>
              {t("game.correct")} {last.pointsAwarded > 0 ? t("game.points", { points: last.pointsAwarded }) : ""}
            </span>
          </span>
        ) : last ? (
          <span className="inline-flex items-center gap-2 text-danger-ink">
            <span className={`inline-flex items-center justify-center rounded-full border-2 border-dashed border-rose h-9 w-9`}>
              <Icon name="again" size={20} />
            </span>
            <span>{t("game.tryAgain")}</span>
          </span>
        ) : null}
        {showHint ? (
          <span className="inline-flex items-center gap-1 rounded-xl bg-accent/15 px-3 py-1 text-base font-normal">
            <Icon name="bulb" size={22} className="shrink-0 text-sun" />
            <HelperText lesson={lesson} helper={{ field: "hint", cardId: card.id }} original={card.hint} view={{ dir, lang }} />
          </span>
        ) : null}
        {last?.correct && hasExplanation ? (
          <span className="block w-full text-base font-normal text-muted">
            <HelperText lesson={lesson} helper={{ field: "explanation", cardId: card.id }} original={card.explanation} view={{ dir, lang }} />
          </span>
        ) : null}
      </div>
      <div className="flex gap-2">
        {session.state === "feedback" ? (
          <Button variant={last?.correct ? "primary" : "secondary"} onClick={onNext} className="text-lg">
            {t("game.next")}
            <Icon name="forward" size={20} className="flip-rtl" />
          </Button>
        ) : attempts >= 2 ? (
          <Button variant="ghost" onClick={onSkip}>
            {t("game.skip")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
