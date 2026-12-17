/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Language, Lesson, QUIZ_TYPES } from "@/content/schema/lesson.schema";
import { resultFromSession } from "@/engine/progress";
import { createSession, currentCard, gameReducer, progressRatio } from "@/engine/session";
import { CompletionScreen } from "@/components/games/completion-screen";
import { LogicGame } from "@/components/games/logic-game";
import { StoryGame } from "@/components/games/story-game";
import type { GameRendererProps } from "@/components/games/types";
import { VocabularyCardGame } from "@/components/games/vocabulary-card-game";
import { PlayerHeader } from "@/components/games/activity-shell";
import { Icon } from "@/components/art/icon";
import { useScriptChoice } from "@/hooks/use-script-choice";
import { formatDigits } from "@/i18n/script/transliterate";
import { lessonInScript, scriptView } from "@/i18n/script/lesson-script";
import { preloadAudio, releaseAudio } from "@/lib/audio/player";
import { recordSession } from "@/lib/storage/progress-store";

const RENDERERS: Record<(typeof QUIZ_TYPES)[number], (props: GameRendererProps) => React.JSX.Element> = {
  vocabulary: VocabularyCardGame,
  story: StoryGame,
  steps: StoryGame,
  logic: LogicGame,
};

/**
 * Drives one quiz-style lesson (vocabulary, story, steps, logic) with the pure engine reducer, renders the right game
 * component, and stores the result on the device when the lesson completes.
 * With `previewMode` (teacher studio) nothing is persisted.
 */
export function QuizPlayer({
  lesson,
  language,
  backHref,
  nextHref,
  previewMode = false,
}: {
  lesson: Lesson;
  language: Language;
  backHref?: string;
  nextHref?: string;
  previewMode?: boolean;
}) {
  const reducer = useMemo(() => gameReducer(lesson), [lesson]);
  // Start immediately (no "idle" render) so the first tap always counts, even on slow devices.
  const [session, dispatch] = useReducer(reducer, lesson, (l) => reducer(createSession(l), { type: "start" }));
  const recorded = useRef(false);
  // True once the finished lesson is in IndexedDB: the completion screen says so as data-saved.
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    preloadAudio(lesson.items.flatMap((c) => [c.prompt, ...(c.options ?? []), ...(c.storyPages ?? [])]));
    return () => releaseAudio();
  }, [lesson]);

  useEffect(() => {
    if (session.state !== "completed" || previewMode || recorded.current) return;
    recorded.current = true;
    recordSession(session, { language: lesson.language, level: lesson.level }).then(
      () => setSaved(true),
      () => undefined,
    );
  }, [session, lesson, previewMode]);

  const onAnswer = useCallback((optionId: string) => dispatch({ type: "answer", optionId }), []);
  const onNext = useCallback(() => dispatch({ type: "next" }), []);
  const onSkip = useCallback(() => dispatch({ type: "skip" }), []);
  const onRestart = useCallback(() => {
    recorded.current = false;
    setSaved(false);
    dispatch({ type: "restart" });
  }, []);

  // The engine always runs on the lesson as stored; only what the child sees is converted,
  // so switching script mid-lesson keeps the score and the current card.
  const [choice] = useScriptChoice(language.code);
  const view = scriptView(language, choice);
  const shown = useMemo(() => lessonInScript(lesson, language, choice), [lesson, language, choice]);
  const card = currentCard(shown, session);
  const Renderer = RENDERERS[lesson.type as (typeof QUIZ_TYPES)[number]];
  const ratio = progressRatio(lesson, session);

  return (
    <div className={previewMode ? "" : "mx-auto max-w-2xl"}>
      <PlayerHeader
        lesson={shown}
        view={view}
        ratio={session.state === "completed" ? 1 : ratio}
        backHref={backHref}
        previewMode={previewMode}
        right={
          <>
            <Icon name="star" size={16} className="text-sun" />
            <span>{formatDigits(String(session.score), view.numerals)}</span>
          </>
        }
      />
      {session.state === "completed" ? (
        <CompletionScreen result={resultFromSession(session)} saved={saved} onRestart={onRestart} backHref={backHref} nextHref={nextHref} compact={previewMode} />
      ) : card ? (
        <Renderer
          key={card.id}
          lesson={shown}
          card={card}
          session={session}
          onAnswer={onAnswer}
          onNext={onNext}
          onSkip={onSkip}
          speechLang={language.speechLang ?? language.bcp47}
          dir={view.dir}
          lang={view.lang}
          previewMode={previewMode}
          language={language}
          tappable={choice === "primary"}
        />
      ) : null}
    </div>
  );
}
