/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { AudioButton } from "@/components/games/audio-button";
import { Icon } from "@/components/art/icon";
import { FeedbackBar } from "@/components/games/feedback-bar";
import { OptionGrid } from "@/components/games/option-grid";
import type { GameRendererProps } from "@/components/games/types";
import { Button, Picture } from "@/components/ui/primitives";
import { RichText } from "@/components/ui/rich-text";
import { useLocale, useT } from "@/i18n/provider";
import { useState } from "react";
import { Meaning, MeaningToggle } from "@/components/games/helper-text";
import { WordText, useWordCard } from "@/components/library/word-text";
import { cardHasMeanings } from "@/engine/translation";

/**
 * Page-by-page story. Reading cards show the page with a listen button and a
 * Next button; question cards reuse the option grid.
 */
export function StoryGame(props: GameRendererProps) {
  const { card, session, lesson, onAnswer, onNext, onSkip, speechLang, dir, lang, language, tappable } = props;
  const t = useT();
  const locale = useLocale();
  const [meanings, setMeanings] = useState(false);
  const words = useWordCard(language);
  const toggle = cardHasMeanings(lesson, locale, card.id) ? <MeaningToggle on={meanings} onChange={setMeanings} /> : null;
  const pages = lesson.items.filter((c) => c.storyPages?.length);
  const pageIndex = pages.findIndex((c) => c.id === card.id);

  if (card.storyPages?.length) {
    const page = card.storyPages[0];
    const playable = { audioUrl: page.audioUrl, audioData: page.audioData, text: page.text };
    return (
      <div>
        <p className="mb-2 text-sm text-muted">{t(lesson.type === "steps" ? "game.stepOf" : "game.pageOf", { page: pageIndex + 1, total: pages.length })}</p>
        <article className="cira-card flex min-h-64 flex-col items-center justify-center gap-5 p-8 text-center" dir={dir} lang={lang}>
          <Picture emoji={page.emoji} imageUrl={page.imageUrl} alt="" className="text-8xl" />
          <p className="text-2xl font-semibold leading-relaxed sm:text-3xl">{tappable ? <WordText text={page.text} language={language} onWord={words.onWord} /> : <RichText text={page.text} />}</p>
          <Meaning lesson={lesson} helper={{ field: "storyPage", cardId: card.id, page: 0 }} show={meanings} />
          <AudioButton item={playable} speechLang={speechLang} size="lg" />
        </article>
        {words.card}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {toggle ?? <span />}
          <Button onClick={onNext} className="touch-xl text-lg">
            {t("game.next")}
            <Icon name="forward" size={20} className="flip-rtl" />
          </Button>
        </div>
      </div>
    );
  }

  const playable = { audioUrl: card.prompt.audioUrl, audioData: card.prompt.audioData, text: card.prompt.text };
  return (
    <div>
      <p className="mb-2 text-sm text-muted">{t("game.question")}</p>
      <div className="cira-card flex items-center justify-between gap-3 p-6" dir={dir} lang={lang}>
        <p className="text-2xl font-bold">
          {card.prompt.text && tappable ? <WordText text={card.prompt.text} language={language} onWord={words.onWord} /> : card.prompt.text ? <RichText text={card.prompt.text} /> : null}
          <Meaning lesson={lesson} helper={{ field: "prompt", cardId: card.id }} show={meanings} />
        </p>
        <AudioButton item={playable} speechLang={speechLang} />
      </div>
      {toggle ? <div className="mt-3">{toggle}</div> : null}
      <div className="mt-4">
        <OptionGrid lesson={lesson} showMeanings={meanings} card={card} session={session} onAnswer={onAnswer} dir={dir} lang={lang} large={false} />
      </div>
      <FeedbackBar lesson={lesson} card={card} session={session} onNext={onNext} onSkip={onSkip} dir={dir} lang={lang} />
      {words.card}
    </div>
  );
}
