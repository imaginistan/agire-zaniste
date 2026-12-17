/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/art/icon";
import { MineMark } from "@/components/studio/overlay-mark";
import { LessonPreview } from "@/components/studio/lesson-preview";
import { Button, Picture } from "@/components/ui/primitives";
import { getLanguage } from "@/content/registry";
import type { Lesson } from "@/content/schema/lesson.schema";
import { COLS, ROWS, pressKey, startGame, tick, type Game, type Key, type PlayState } from "@/engine/blocks/game";
import { apply, emptyState, lessonKey } from "@/engine/contrib/apply";
import type { Contribution, ContributionOf } from "@/engine/contrib/schema";
import { bookContributionTranslated } from "@/i18n/advertised";
import { langAttrs } from "@/i18n/language-display";
import { useLocale, useT } from "@/i18n/provider";
import { playTone } from "@/lib/audio/player";
import { describeErrorLine } from "@/lib/errors";
import { lexicon } from "@/lib/lexicon/lexicon";

/** The contribution applied to its lesson; null when it does not change a lesson. */
export function changedLesson(c: Contribution, base: Lesson | undefined): { lesson: Lesson } | { errors: string[] } | null {
  if (c.kind === "lesson-new") return { lesson: c.lesson };
  if (c.kind !== "lesson-edit" && c.kind !== "translation" && c.kind !== "recording") return null;
  if (!base) return { errors: ["target: the lesson is not on this device"] };
  const result = apply({ ...emptyState(), lessons: { [lessonKey(base.language, base.id)]: base } }, c);
  return result.ok ? { lesson: result.value.lessons[lessonKey(base.language, base.id)] } : { errors: result.errors };
}

/** The game maker's board and engine, sandboxed to this preview: arrows to try the game. */
export function GamePreview({ game }: { game: Game }) {
  const t = useT();
  const [play, setPlay] = useState<PlayState | null>(null);
  useEffect(() => {
    if (!play || play.status !== "playing") return;
    const id = window.setInterval(() => setPlay((s) => (s ? tick(game, s, 0.25) : s)), 250);
    return () => window.clearInterval(id);
  }, [play, game]);
  useEffect(() => {
    play?.sounds.forEach((tone) => void playTone(tone));
  }, [play?.sounds]);
  const view = play ?? { player: game.player, things: game.things, score: 0, said: "", status: "playing" as const };
  const press = (k: Key) => setPlay((s) => (s ? pressKey(game, s, k) : pressKey(game, startGame(game, 11), k)));
  const ARROWS: [Key, "up" | "down" | "back" | "forward"][] = [
    ["up", "up"],
    ["left", "back"],
    ["down", "down"],
    ["right", "forward"],
  ];
  return (
    <div data-preview="game" className="space-y-2">
      <p className="font-bold" dir="auto">
        {game.title}
      </p>
      <div className="grid gap-1 rounded-card border border-border bg-[#14223f] p-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }} role="img" aria-label={t("contrib.preview.board")} dir="ltr">
        {Array.from({ length: ROWS }, (_, y) =>
          Array.from({ length: COLS }, (_, x) => {
            const isPlayer = view.player.x === x && view.player.y === y;
            const thing = view.things.find((th) => th.x === x && th.y === y);
            const art = isPlayer ? game.player.art : thing?.art;
            return (
              <span key={`${x}-${y}`} className={`flex aspect-square items-center justify-center overflow-hidden rounded-md ${isPlayer ? "bg-[var(--panel-2)] ring-2 ring-[var(--signal)]" : "bg-white/5"}`}>
                {art ? <Picture emoji={art} className="text-2xl" /> : null}
              </span>
            );
          }),
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        <span className="text-sm">{t("game.score")}: {view.score}</span>
        {view.said ? <span className="rounded-lg bg-surface px-2 text-sm" dir="auto">{view.said}</span> : null}
        {view.status === "won" ? <span className="text-success-ink">{t("game.won")}</span> : null}
        {view.status === "lost" ? <span className="text-danger-ink">{t("game.lost")}</span> : null}
      </div>
      <div className="flex flex-wrap gap-2" dir="ltr">
        {ARROWS.map(([k, icon]) => (
          <Button key={k} variant="ghost" className="!px-3 !py-2" onClick={() => press(k)} aria-label={t(`game.keyName.${k}`)}>
            <Icon name={icon} size={20} />
          </Button>
        ))}
        <Button variant="ghost" className="!px-3 !py-2" onClick={() => setPlay(startGame(game, 11))} aria-label={t("game.again")}>
          <Icon name="again" size={20} />
        </Button>
      </div>
    </div>
  );
}

function LexiconCard({ c }: { c: ContributionOf<"lexicon"> }) {
  const t = useT();
  const p = c.proposal;
  const concept = lexicon.concepts.find((x) => x.id === p.conceptId);
  const picture = p.action === "new-concept" ? p.emoji : concept?.emoji;
  const word = p.action === "new-concept" ? p.words[p.language] : p.word;
  return (
    <div data-preview="lexicon" className="flex items-start gap-3 rounded-card border border-border p-3">
      {picture ? <Picture emoji={picture} className="text-4xl" /> : <Icon name="book" size={40} />}
      <div className="min-w-0 space-y-1">
        <p className="text-2xl font-bold" {...langAttrs(p.language)}>
          {word}
        </p>
        {p.action === "correct-word" ? (
          <p className="text-sm text-muted">
            {t("contrib.preview.instead")} <s {...langAttrs(p.language)}>{p.before}</s>
          </p>
        ) : null}
        <p className="text-sm text-muted">{getLanguage(p.language)?.name ?? p.language}</p>
        <div className="flex flex-wrap gap-2">
          <MineMark />
          <span className="rounded-md border border-dashed border-border px-2 py-0.5 text-xs text-muted">{t("contrib.preview.notReviewed")}</span>
        </div>
      </div>
    </div>
  );
}

function WishCard({ c }: { c: ContributionOf<"wish"> }) {
  const t = useT();
  const w = c.wish;
  const row = (label: string, value: string) =>
    value.trim() ? (
      <div>
        <dt className="text-xs font-bold text-muted">{label}</dt>
        <dd className="whitespace-pre-wrap" {...langAttrs(w.locale)}>
          {value}
        </dd>
      </div>
    ) : null;
  return (
    <dl data-preview="wish" className="space-y-2 rounded-card border border-border p-3">
      {row(t("contrib.preview.wishWhat"), w.what)}
      {row(t("contrib.preview.wishFor"), t(`contrib.wish.for.${w.forWhom}`))}
      {row(t("contrib.preview.wishWhy"), w.why)}
      {row(t("contrib.preview.wishCheck"), w.howToKnow)}
      <p className="flex items-start gap-2 text-sm text-muted">
        <Icon name="info" size={18} className="shrink-0" /> {t("contrib.wish.honest")}
      </p>
    </dl>
  );
}

/** A library book made on the device: its cover, title, how many pages and its first page. */
function BookCard({ c }: { c: ContributionOf<"book-new"> }) {
  const t = useT();
  const locale = useLocale();
  const b = c.book;
  const first = b.pages[0]?.panels[0];
  return (
    <div data-preview="book" className="flex items-start gap-3 rounded-card border border-border p-3" {...langAttrs(b.language)}>
      <Picture emoji={b.cover} className="text-4xl" />
      <div className="min-w-0 space-y-1">
        <p className="text-xl font-bold">{b.title}</p>
        {bookContributionTranslated(locale) ? <p className="text-sm text-muted">{t("contrib.preview.bookPages", { count: b.pages.length })}</p> : null}
        {first ? <p className="whitespace-pre-wrap">{first.text}</p> : null}
        <div className="flex flex-wrap gap-2">
          <MineMark />
          <span className="rounded-md border border-dashed border-border px-2 py-0.5 text-xs text-muted">{t("contrib.preview.notReviewed")}</span>
        </div>
      </div>
    </div>
  );
}

function OrderList({ c, titles }: { c: ContributionOf<"curriculum">; titles: Record<string, string> }) {
  return (
    <ol data-preview="order" className="list-inside list-decimal space-y-1 rounded-card border border-border p-3" {...langAttrs(c.language)}>
      {c.lessonIds.map((id) => (
        <li key={id}>{titles[id] ?? id}</li>
      ))}
    </ol>
  );
}

/** A live preview of what keeping the contribution would change: the real player, board or card. */
export function ContributionPreview({ contribution, base, titles = {} }: { contribution: Contribution; base?: Lesson; titles?: Record<string, string> }) {
  const t = useT();
  const changed = changedLesson(contribution, base);
  if (changed && "errors" in changed) {
    return (
      <div data-preview="problem" className="rounded-xl bg-danger/10 p-3 text-sm text-danger-ink">
        <p className="font-bold">{t("contrib.preview.doesNotApply")}</p>
        <ul className="mt-1 list-inside list-disc">
          {changed.errors.slice(0, 5).map((e, i) => (
            <li key={i}>{describeErrorLine(e, t)}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (changed) {
    return (
      <div data-preview="lesson">
        <LessonPreview lesson={changed.lesson} />
      </div>
    );
  }
  switch (contribution.kind) {
    case "game":
      return <GamePreview game={contribution.game} />;
    case "lexicon":
      return <LexiconCard c={contribution} />;
    case "wish":
      return <WishCard c={contribution} />;
    case "curriculum":
      return <OrderList c={contribution} titles={titles} />;
    case "book-new":
      return <BookCard c={contribution} />;
    default:
      return null;
  }
}
