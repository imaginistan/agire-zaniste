/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import { Meaning, MeaningToggle } from "@/components/games/helper-text";
import { WordText, useWordCard } from "@/components/library/word-text";
import { cardHasMeanings } from "@/engine/translation";
import { useLocale } from "@/i18n/provider";
import { AudioButton } from "@/components/games/audio-button";
import { FeedbackBar } from "@/components/games/feedback-bar";
import { OptionGrid } from "@/components/games/option-grid";
import type { GameRendererProps } from "@/components/games/types";
import { Picture } from "@/components/ui/primitives";
import { RichText } from "@/components/ui/rich-text";
import { playCardAudio } from "@/lib/audio/player";

/**
 * Picture/word card: the child hears (or reads) the prompt and taps the
 * matching picture. The prompt audio plays once automatically when the card
 * appears, and again whenever the card is tapped.
 */
export function VocabularyCardGame(props: GameRendererProps) {
  const { card, session, lesson, onAnswer, onNext, onSkip, speechLang, dir, lang, previewMode, language, tappable } = props;
  const locale = useLocale();
  const [meanings, setMeanings] = useState(false);
  const words = useWordCard(language);
  const large = lesson.level === 1;
  const playable = { audioUrl: card.prompt.audioUrl, audioData: card.prompt.audioData, text: card.prompt.text };

  useEffect(() => {
    if (previewMode) return;
    const timer = window.setTimeout(() => {
      if (playable.audioUrl || playable.audioData) void playCardAudio(playable, { speechLang });
    }, 250);
    return () => window.clearTimeout(timer);
    // Re-run when the card changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  return (
    <div>
      {/* A div, not a button: the AudioButton inside is the real control (nested buttons are invalid HTML). */}
      <div
        onClick={() => void playCardAudio(playable, { speechLang })}
        className={`flex w-full cursor-pointer flex-col items-center justify-center gap-3 cira-card ${large ? "min-h-56 p-8" : "min-h-40 p-6"}`}
        dir={dir}
        lang={lang}
      >
        <Picture emoji={card.prompt.emoji} imageUrl={card.prompt.imageUrl} alt={card.prompt.text ?? ""} className="text-8xl" />
        {card.prompt.text ? (
          <span className={`font-extrabold ${large ? "text-5xl" : "text-3xl"}`}>
            {tappable ? <WordText text={card.prompt.text} language={language} onWord={words.onWord} /> : <RichText text={card.prompt.text} />}
          </span>
        ) : null}
        <Meaning lesson={lesson} helper={{ field: "prompt", cardId: card.id }} show={meanings} />
        <AudioButton item={playable} speechLang={speechLang} size={large ? "lg" : "md"} />
      </div>
      {cardHasMeanings(lesson, locale, card.id) ? (
        <div className="mt-3">
          <MeaningToggle on={meanings} onChange={setMeanings} />
        </div>
      ) : null}
      <div className="mt-4">
        <OptionGrid lesson={lesson} showMeanings={meanings} card={card} session={session} onAnswer={onAnswer} dir={dir} lang={lang} large={large} />
      </div>
      <FeedbackBar lesson={lesson} card={card} session={session} onNext={onNext} onSkip={onSkip} dir={dir} lang={lang} />
      {words.card}
    </div>
  );
}
