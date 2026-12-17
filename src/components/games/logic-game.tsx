/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import { AudioButton } from "@/components/games/audio-button";
import { Icon } from "@/components/art/icon";
import { FeedbackBar } from "@/components/games/feedback-bar";
import { OptionGrid } from "@/components/games/option-grid";
import type { GameRendererProps } from "@/components/games/types";
import { Picture } from "@/components/ui/primitives";
import { RichText } from "@/components/ui/rich-text";
import { Meaning, MeaningToggle } from "@/components/games/helper-text";
import { WordText, useWordCard } from "@/components/library/word-text";
import { cardHasMeanings } from "@/engine/translation";
import { useLocale } from "@/i18n/provider";

/**
 * Puzzle card (sequences, odd-one-out, matching). For 11–15 an optional
 * per-card timer shows how long the child took; it never blocks answering.
 */
export function LogicGame(props: GameRendererProps) {
  const { card, session, lesson, onAnswer, onNext, onSkip, speechLang, dir, lang, previewMode, language, tappable } = props;
  const locale = useLocale();
  const [meanings, setMeanings] = useState(false);
  const words = useWordCard(language);
  const showTimer = lesson.level === 3 && !previewMode;
  const [seconds, setSeconds] = useState(0);

  // The renderer is keyed by card id, so a new card remounts this component and resets the timer.
  useEffect(() => {
    if (!showTimer || session.state !== "awaiting") return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [showTimer, session.state]);

  const playable = { audioUrl: card.prompt.audioUrl, audioData: card.prompt.audioData, text: card.prompt.text };
  const looksNumeric = /^[\d\s,.?…+\-×÷=]+$/.test(card.prompt.text ?? "");

  return (
    <div>
      <div className="cira-card flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-4" dir={looksNumeric ? "ltr" : dir} lang={lang}>
          <Picture emoji={card.prompt.emoji} imageUrl={card.prompt.imageUrl} alt="" className="text-5xl" />
          <p className="min-w-0 text-2xl font-extrabold leading-snug sm:text-3xl">
            {card.prompt.text && tappable && !looksNumeric ? <WordText text={card.prompt.text} language={language} onWord={words.onWord} /> : card.prompt.text ? <RichText text={card.prompt.text} /> : null}
            <Meaning lesson={lesson} helper={{ field: "prompt", cardId: card.id }} show={meanings} />
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {showTimer ? (
            <span className="ltr-only inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 font-mono text-sm text-muted" aria-live="off">
              <Icon name="clock" size={16} /> {seconds}s
            </span>
          ) : null}
          <AudioButton item={playable} speechLang={speechLang} />
        </div>
      </div>
      {cardHasMeanings(lesson, locale, card.id) ? (
        <div className="mt-3">
          <MeaningToggle on={meanings} onChange={setMeanings} />
        </div>
      ) : null}
      <div className="mt-4">
        <OptionGrid lesson={lesson} showMeanings={meanings} card={card} session={session} onAnswer={onAnswer} dir={dir} lang={lang} large={false} />
      </div>
      <FeedbackBar lesson={lesson} card={card} session={session} onNext={onNext} onSkip={onSkip} dir={dir} lang={lang} />
      {words.card}
    </div>
  );
}
