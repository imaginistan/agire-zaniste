/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useRef, useState } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import type { SongAction, SongState } from "@/engine/activities/song";
import { Button, Picture } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import { playCardAudio } from "@/lib/audio/player";

/**
 * Sing-along: lines light up one by one while the teacher's recording plays.
 * "Sing it all" plays every line in order; tapping a line plays just that line.
 */
export function SongGame({
  lesson,
  state,
  dispatch,
  dir,
  lang,
  speechLang,
}: {
  lesson: Lesson;
  state: SongState;
  dispatch: (a: SongAction) => void;
  dir: "ltr" | "rtl";
  lang: string;
  speechLang?: string;
}) {
  const t = useT();
  const [playing, setPlaying] = useState(false);
  const stop = useRef(false);

  async function playLine(index: number) {
    const card = lesson.items[index];
    dispatch({ type: "go", index });
    await playCardAudio({ ...card.prompt }, { speechLang });
    dispatch({ type: "heard", cardId: card.id });
  }

  async function playAll() {
    stop.current = false;
    setPlaying(true);
    for (let i = 0; i < lesson.items.length; i++) {
      if (stop.current) break;
      await playLine(i);
    }
    setPlaying(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {playing ? (
          <Button
            variant="ghost"
            onClick={() => {
              stop.current = true;
            }}
          >
            ■ {t("activity.song.stop")}
          </Button>
        ) : (
          <Button onClick={() => void playAll()} className="touch-xl text-lg">
            ♪ {t("activity.song.singAll")}
          </Button>
        )}
        <span className="text-sm text-muted">{t("activity.song.howto")}</span>
      </div>
      <ol className="space-y-2" dir={dir} lang={lang}>
        {lesson.items.map((card, i) => {
          const active = state.current === i;
          const heard = !!state.heard[card.id];
          return (
            <li key={card.id}>
              <button
                type="button"
                disabled={playing}
                onClick={() => void playLine(i)}
                className={`cira-tile flex w-full items-center gap-3 rounded-card px-4 py-3 text-start ${
                  active ? "is-selected border-secondary bg-secondary/15 text-2xl font-extrabold" : "border-border bg-surface text-xl font-semibold"
                }`}
              >
                <span aria-hidden="true" className={heard ? "text-success-ink" : "text-muted"}>
                  {heard ? "♫" : "♪"}
                </span>
                {card.prompt.emoji || card.prompt.imageUrl ? (
                  <Picture emoji={card.prompt.emoji} imageUrl={card.prompt.imageUrl} alt="" className="text-3xl" />
                ) : null}
                <span className="min-w-0 flex-1">{card.prompt.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
