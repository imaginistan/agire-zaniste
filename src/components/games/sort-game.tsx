/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { Lesson } from "@/content/schema/lesson.schema";
import type { SortAction, SortState } from "@/engine/activities/sort";
import { Picture } from "@/components/ui/primitives";
import { Meaning } from "@/components/games/helper-text";
import { useT } from "@/i18n/provider";
import { playCardAudio } from "@/lib/audio/player";
import { useInterfaceSound } from "@/components/sound/sound";

/** Tap an item, then the basket it belongs in. Works with touch only, no dragging needed. */
export function SortGame({
  lesson,
  state,
  dispatch,
  dir,
  lang,
  speechLang,
}: {
  lesson: Lesson;
  state: SortState;
  dispatch: (a: SortAction) => void;
  dir: "ltr" | "rtl";
  lang: string;
  speechLang?: string;
}) {
  const t = useT();
  const sound = useInterfaceSound();
  const cards = new Map(lesson.items.map((c) => [c.id, c]));
  const groups = lesson.groups ?? [];
  const waiting = state.order.filter((id) => !state.placed[id]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">{t("activity.sort.howto")}</p>
      <div className="flex min-h-28 flex-wrap justify-center gap-3" role="group" aria-label={t("activity.sort.items")}>
        {waiting.map((id) => {
          const card = cards.get(id)!;
          const selected = state.selected === id;
          const wrong = state.lastWrong?.cardId === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              aria-label={card.prompt.text ?? card.prompt.emoji}
              onClick={() => {
                sound("tap");
                if (card.prompt.audioUrl || card.prompt.audioData) void playCardAudio({ ...card.prompt }, { speechLang });
                dispatch({ type: "select", cardId: id });
              }}
              className={`cira-tile touch-xl flex min-h-24 min-w-24 flex-col items-center justify-center gap-1 rounded-card bg-surface p-3 ${
                selected ? "is-selected border-secondary" : "border-border"
              } ${wrong ? "is-wrong animate-shake" : ""}`}
            >
              <Picture emoji={card.prompt.emoji} imageUrl={card.prompt.imageUrl} alt={card.prompt.text ?? ""} className="text-5xl" />
              {card.prompt.text ? (
                <span className="font-bold" dir={dir} lang={lang}>
                  {card.prompt.text}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className={`grid gap-3 ${groups.length === 3 ? "grid-cols-3" : "grid-cols-2"} ${groups.length === 4 ? "sm:grid-cols-4" : ""}`}>
        {groups.map((group) => {
          const inside = lesson.items.filter((c) => state.placed[c.id] === group.id);
          const wrong = state.lastWrong?.groupId === group.id;
          return (
            <button
              key={group.id}
              type="button"
              disabled={!state.selected}
              onClick={() => {
                const correct = cards.get(state.selected!)?.group === group.id;
                sound(correct ? "correct" : "wrong");
                dispatch({ type: "drop", groupId: group.id });
              }}
              className={`flex min-h-36 flex-col items-center gap-2 rounded-card border-2 border-dashed bg-surface/70 p-3 transition ${
                state.selected ? "border-cyan bg-cyan/5 shadow-[0_0_22px_-8px_var(--cyan)]" : "border-border"
              } ${wrong ? "animate-shake border-[var(--neon-red)]" : ""}`}
            >
              <span className="flex items-center gap-2 text-lg font-extrabold" dir={dir} lang={lang}>
                {group.emoji ? <Picture emoji={group.emoji} className="text-3xl" /> : null}
                {group.label}
              </span>
              <Meaning lesson={lesson} helper={{ field: "group", groupId: group.id }} show />
              <span className="flex flex-wrap justify-center gap-1 text-3xl">
                {inside.map((c) => (
                  <span key={c.id} className="animate-pop">
                    <Picture emoji={c.prompt.emoji ?? "•"} imageUrl={c.prompt.imageUrl} alt={c.prompt.text ?? ""} className="text-3xl" />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
