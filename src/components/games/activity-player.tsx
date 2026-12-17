/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Language, Lesson } from "@/content/schema/lesson.schema";
import { createMemory, memoryDone, memoryReducer, memoryResult } from "@/engine/activities/memory";
import { createSong, songDone, songReducer, songResult } from "@/engine/activities/song";
import { createSort, sortDone, sortReducer, sortResult } from "@/engine/activities/sort";
import type { LessonResult } from "@/engine/progress";
import { CompletionScreen } from "@/components/games/completion-screen";
import { PlayerHeader } from "@/components/games/activity-shell";
import { MemoryGame } from "@/components/games/memory-game";
import { SongGame } from "@/components/games/song-game";
import { SortGame } from "@/components/games/sort-game";
import { useScriptChoice } from "@/hooks/use-script-choice";
import { lessonInScript, scriptView } from "@/i18n/script/lesson-script";
import { formatDigits } from "@/i18n/script/transliterate";
import { preloadAudio, releaseAudio } from "@/lib/audio/player";
import { recordResult } from "@/lib/storage/progress-store";

interface Props {
  lesson: Lesson;
  language: Language;
  backHref?: string;
  nextHref?: string;
  previewMode?: boolean;
}

/**
 * Saves a finished activity once (never in studio preview). Returns true once this result is in
 * IndexedDB, so the completion screen can say so (data-saved).
 */
function useRecordOnce(result: LessonResult | null, lesson: Lesson, previewMode: boolean): boolean {
  const recorded = useRef(false);
  const [savedFor, setSavedFor] = useState<LessonResult | null>(null);
  useEffect(() => {
    if (!result) {
      recorded.current = false;
      return;
    }
    if (previewMode || recorded.current) return;
    recorded.current = true;
    recordResult(result, { language: lesson.language, level: lesson.level }).then(
      () => setSavedFor(result),
      () => undefined,
    );
  }, [result, lesson, previewMode]);
  return result !== null && savedFor === result;
}

function useShown(lesson: Lesson, language: Language) {
  const [choice] = useScriptChoice(language.code);
  const view = scriptView(language, choice);
  const shown = useMemo(() => lessonInScript(lesson, language, choice), [lesson, language, choice]);
  useEffect(() => {
    preloadAudio(lesson.items.flatMap((c) => [c.prompt, ...(c.match ? [c.match] : [])]));
    return () => releaseAudio();
  }, [lesson]);
  return { view, shown };
}

function MemoryPlayer(props: Props) {
  const { lesson, language, previewMode = false } = props;
  const s = useShown(lesson, language);
  const reducer = useMemo(() => memoryReducer(lesson), [lesson]);
  const [state, dispatch] = useReducer(reducer, lesson, (l) => createMemory(l, l.id.length * 7 + l.items.length));
  const done = memoryDone(lesson, state);
  const result = useMemo(() => (done ? memoryResult(lesson, state) : null), [done, lesson, state]);
  const saved = useRecordOnce(result, lesson, previewMode);
  const pairs = Object.keys(state.matched).length;
  return (
    <Frame {...props} {...s} ratio={pairs / lesson.items.length} counter={formatDigits(String(state.moves), s.view.numerals)} result={result} saved={saved}
      onRestart={() => dispatch({ type: "restart", seed: Date.now() % 9973 })}>
      <MemoryGame lesson={s.shown} state={state} dispatch={dispatch} dir={s.view.dir} lang={s.view.lang} speechLang={language.speechLang ?? language.bcp47} />
    </Frame>
  );
}

function SortPlayer(props: Props) {
  const { lesson, language, previewMode = false } = props;
  const s = useShown(lesson, language);
  const reducer = useMemo(() => sortReducer(lesson), [lesson]);
  const [state, dispatch] = useReducer(reducer, lesson, (l) => createSort(l));
  const done = sortDone(lesson, state);
  const result = useMemo(() => (done ? sortResult(lesson, state) : null), [done, lesson, state]);
  const saved = useRecordOnce(result, lesson, previewMode);
  const placed = Object.keys(state.placed).length;
  return (
    <Frame {...props} {...s} ratio={placed / lesson.items.length} result={result} saved={saved} onRestart={() => dispatch({ type: "restart", seed: Date.now() % 9973 })}>
      <SortGame lesson={s.shown} state={state} dispatch={dispatch} dir={s.view.dir} lang={s.view.lang} speechLang={language.speechLang ?? language.bcp47} />
    </Frame>
  );
}

function SongPlayer(props: Props) {
  const { lesson, language, previewMode = false } = props;
  const s = useShown(lesson, language);
  const reducer = useMemo(() => songReducer(lesson), [lesson]);
  const [state, dispatch] = useReducer(reducer, undefined, createSong);
  const done = songDone(lesson, state);
  const result = useMemo(() => (done ? songResult(lesson) : null), [done, lesson]);
  const saved = useRecordOnce(result, lesson, previewMode);
  const heard = Object.keys(state.heard).length;
  return (
    <Frame {...props} {...s} ratio={heard / lesson.items.length} result={result} saved={saved} onRestart={() => dispatch({ type: "restart" })}>
      <SongGame lesson={s.shown} state={state} dispatch={dispatch} dir={s.view.dir} lang={s.view.lang} speechLang={language.speechLang ?? language.bcp47} />
    </Frame>
  );
}

function Frame({
  lesson,
  backHref,
  nextHref,
  previewMode,
  shown,
  view,
  ratio,
  counter,
  result,
  saved,
  onRestart,
  children,
}: Props & ReturnType<typeof useShown> & {
  ratio: number;
  counter?: string;
  result: LessonResult | null;
  saved: boolean;
  onRestart: () => void;
  children: React.ReactNode;
}) {
  void lesson;
  return (
    <div className={previewMode ? "" : "mx-auto max-w-2xl"}>
      <PlayerHeader
        lesson={shown}
        view={view}
        ratio={result ? 1 : ratio}
        backHref={backHref}
        previewMode={previewMode}
        right={counter ? <span aria-hidden="true">↻ {counter}</span> : null}
      />
      {result ? (
        <CompletionScreen result={result} saved={saved} onRestart={onRestart} backHref={backHref} nextHref={nextHref} compact={previewMode} />
      ) : (
        children
      )}
    </div>
  );
}

/** Creative activities: sing-along, memory pairs and sorting. */
export function ActivityPlayer(props: Props) {
  switch (props.lesson.type) {
    case "memory":
      return <MemoryPlayer {...props} />;
    case "sort":
      return <SortPlayer {...props} />;
    default:
      return <SongPlayer {...props} />;
  }
}
