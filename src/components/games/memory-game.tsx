/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import type { MemoryAction, MemoryState } from "@/engine/activities/memory";
import { Picture } from "@/components/ui/primitives";
import { Icon } from "@/components/art/icon";
import { useT } from "@/i18n/provider";
import { playCardAudio } from "@/lib/audio/player";
import { useInterfaceSound } from "@/components/sound/sound";

/** Face-down tiles; turn two at a time to find word ↔ picture pairs. */
export function MemoryGame({
  lesson,
  state,
  dispatch,
  dir,
  lang,
  speechLang,
}: {
  lesson: Lesson;
  state: MemoryState;
  dispatch: (a: MemoryAction) => void;
  dir: "ltr" | "rtl";
  lang: string;
  speechLang?: string;
}) {
  const t = useT();
  const sound = useInterfaceSound();
  const cards = new Map(lesson.items.map((c) => [c.id, c]));
  const cols = state.tiles.length <= 6 ? "grid-cols-3" : state.tiles.length <= 12 ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-4";

  useEffect(() => {
    if (!state.mismatch) return;
    const timer = window.setTimeout(() => dispatch({ type: "hide" }), 900);
    return () => window.clearTimeout(timer);
  }, [state.mismatch, dispatch]);

  return (
    <div>
      <p className="mb-3 text-sm text-muted">{t("activity.memory.howto")}</p>
      <div className={`grid gap-3 ${cols}`}>
        {state.tiles.map((tile) => {
          const card = cards.get(tile.cardId)!;
          const face = tile.side === "prompt" ? card.prompt : card.match!;
          const isOpen = state.open.includes(tile.key) || !!state.matched[tile.cardId];
          const matched = !!state.matched[tile.cardId];
          return (
            <button
              key={tile.key}
              type="button"
              data-tile={tile.key}
              aria-label={isOpen ? (face.text ?? face.emoji ?? "") : t("activity.memory.hidden")}
              onClick={() => {
                if (isOpen) return;
                sound("tap");
                if (face.audioUrl || face.audioData) void playCardAudio({ ...face }, { speechLang });
                dispatch({ type: "flip", key: tile.key });
              }}
              className={`touch-xl flex aspect-square min-w-0 flex-col items-center justify-center gap-1 overflow-hidden cira-tile rounded-lg p-2 ${
                isOpen ? (matched ? "is-correct border-success bg-success/15" : "is-selected border-secondary bg-surface") : "[--tile-shadow:var(--ember)] hover:brightness-125"
              } ${state.mismatch && state.open.includes(tile.key) ? "animate-shake" : ""} ${matched ? "animate-pop" : ""}`}
            >
              {isOpen ? (
                <>
                  <Picture emoji={face.emoji} imageUrl={face.imageUrl} alt={face.text ?? ""} className="text-5xl" />
                  {face.text ? (
                    <span className="text-lg font-extrabold" dir={dir} lang={lang}>
                      {face.text}
                    </span>
                  ) : null}
                </>
              ) : (
                <Icon name="flame" className="glow-e h-1/2 w-1/2 text-ember" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
