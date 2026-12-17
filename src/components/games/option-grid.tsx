/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { Card, CardOption, Lesson } from "@/content/schema/lesson.schema";
import { Meaning } from "@/components/games/helper-text";
import type { GameSession } from "@/engine/session";
import { Picture } from "@/components/ui/primitives";
import { RichText } from "@/components/ui/rich-text";
import { plainText } from "@/engine/formula";
import { useInterfaceSound } from "@/components/sound/sound";

/**
 * The answer tiles shared by every game type. Big targets; emoji or text;
 * wrong tiles shake and stay dimmed, the right one pops.
 */
export function OptionGrid({
  lesson,
  showMeanings = false,
  card,
  session,
  onAnswer,
  dir,
  lang,
  large,
}: {
  lesson: Lesson;
  /** Show each option's meaning in the interface language (after "In my language"). */
  showMeanings?: boolean;
  card: Card;
  session: GameSession;
  onAnswer: (optionId: string) => void;
  dir: "ltr" | "rtl";
  lang: string;
  large: boolean;
}) {
  const options = card.options ?? [];
  const sound = useInterfaceSound();
  const answered = session.state === "feedback";
  const last = session.lastAnswer?.cardId === card.id ? session.lastAnswer : null;
  const columns = options.length <= 2 ? "grid-cols-2" : options.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4";

  function pick(option: CardOption) {
    if (answered) return;
    const correct = option.id === card.correctOptionId;
    sound(correct ? "correct" : "wrong");
    onAnswer(option.id);
  }

  return (
    <div className={`grid gap-3 ${columns}`} role="group">
      {options.map((option) => {
        const isCorrect = option.id === card.correctOptionId;
        const wasPicked = last?.optionId === option.id;
        const state = answered && isCorrect ? "correct" : wasPicked && !last?.correct ? "wrong" : "idle";
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => pick(option)}
            disabled={answered}
            dir={dir}
            lang={lang}
            aria-label={option.text ? plainText(option.text) : (option.emoji ?? option.id)}
            data-state={state}
            className={`touch-xl cira-tile flex min-w-0 flex-col items-center justify-center gap-2 overflow-hidden p-3 ${
              large ? "min-h-36 text-3xl" : "min-h-24 text-xl"
            } ${state === "correct" ? "is-correct animate-pop" : state === "wrong" ? "is-wrong animate-shake opacity-80" : ""}`}
          >
            <Picture emoji={option.emoji} imageUrl={option.imageUrl} alt={option.text ? plainText(option.text) : ""} className={large ? "text-7xl" : "text-5xl"} />
            {option.text ? <span className="font-bold">
                <RichText text={option.text} flow="inline" />
              </span> : null}
            <Meaning lesson={lesson} helper={{ field: "option", cardId: card.id, optionId: option.id }} show={showMeanings} />
          </button>
        );
      })}
    </div>
  );
}
