/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/art/icon";
import { Button } from "@/components/ui/primitives";
import { LanguageTag } from "@/components/ui/language-tag";
import { getLanguage } from "@/content/registry";
import { STAGES, TOP_STAGE, choicesFor, constellations, dayNumber, isThirsty, todaysRound, type Garden } from "@/engine/garden";
import { canMakePoster } from "@/engine/poster";
import { useI18n } from "@/i18n/provider";
import { LEXICON_LANGUAGES, lexicon, meaningIn } from "@/lib/lexicon/lexicon";
import { langAttrs } from "@/i18n/language-display";
import { readGarden, waterWord } from "@/lib/storage/garden-store";

/**
 * The word garden: remembered words grow from seed to star, forgotten ones sleep and wake
 * again. One small round a day; when it is done the garden says so and asks for nothing more.
 */

/**
 * A constellation's name: in the interface language when written, otherwise in the learned
 * language with its language marked, otherwise nothing (the picture stands alone).
 */
function SkyLabel({ labels, locale, language }: { labels: Record<string, string>; locale: string; language: string }) {
  const code = labels[locale] ? locale : labels[language] ? language : undefined;
  if (!code) return <span className="min-w-0 flex-1" />;
  return (
    <span className="min-w-0 flex-1 truncate">
      <span {...langAttrs(code)}>{labels[code]}</span>
      {code === locale ? null : <LanguageTag code={code} />}
    </span>
  );
}

/** The light of each stage; a seed is a small, pale leaf. */
const STAGE_PICTURE = ["leaf", "leaf", "flower", "tree", "star"] as const satisfies readonly IconName[];

type Answer = { picked: string; remembered: boolean; wasAsleep: boolean };

export function WordGarden({ language }: { language: string }) {
  const { t, locale } = useI18n();
  const words = useMemo(() => lexicon.concepts.filter((c) => c.words[language]), [language]);
  const refs = useMemo(() => words.map((w) => ({ id: w.id, category: w.category })), [words]);
  const byId = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const [today] = useState(() => dayNumber(new Date()));
  const [garden, setGarden] = useState<Garden | null>(null);
  const [round, setRound] = useState<string[] | null>(null);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    void readGarden(language).then(setGarden);
  }, [language]);

  /** The meaning shown under a picture: the word in the interface language, when there is one. */
  const meaning = (id: string): string | undefined => {
    const concept = byId.get(id);
    return concept ? meaningIn(concept, locale, language) : undefined;
  };

  if (!garden) return <p className="text-muted" aria-busy="true">{t("garden.title")}</p>;

  if (round) {
    if (step >= round.length) {
      return (
        <div className="mx-auto max-w-md text-center" data-garden="done">
          <Icon name="flower" className="mx-auto h-28 w-28" />
          <p className="mt-4 text-2xl font-extrabold font-display">{t("garden.done")}</p>
          <Button className="mt-6 min-h-16 text-lg" onClick={() => setRound(null)}>
            {t("garden.back")}
          </Button>
        </div>
      );
    }
    const id = round[step];
    const concept = byId.get(id)!;
    const options = choicesFor(id, refs, today);
    const pick = async (picked: string) => {
      if (answer) return;
      const remembered = picked === id;
      setAnswer({ picked, remembered, wasAsleep: garden[id]?.asleep ?? false });
      setGarden(await waterWord(language, id, remembered, today));
    };
    return (
      <div className="mx-auto max-w-md" data-garden="round">
        <p className="text-sm text-muted">
          {step + 1} / {round.length}
        </p>
        <p className="mt-1 text-muted">{t("garden.which")}</p>
        <p className="my-4 text-center text-5xl font-extrabold font-display" {...langAttrs(language)} data-garden-word={id}>
          {concept.words[language]}
        </p>
        <div className="grid grid-cols-3 gap-3">
          {options.map((option) => {
            const shown = answer && (option === id || option === answer.picked);
            const tone = !shown ? "border-border" : option === id ? "border-[var(--signal)]" : "border-border opacity-50";
            return (
              <button key={option} type="button" disabled={!!answer} data-choice={option} onClick={() => void pick(option)} className={`cira-tile flex min-h-28 flex-col items-center justify-center gap-1 rounded-card border-2 bg-surface p-2 ${tone}`} aria-label={meaning(option) ?? byId.get(option)?.emoji}>
                <span className="text-5xl" aria-hidden="true">
                  {byId.get(option)?.emoji}
                </span>
                {meaning(option) ? (
                  <span className="text-sm font-bold" {...langAttrs(locale)}>
                    {meaning(option)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="mt-5 min-h-24 text-center" aria-live="polite">
          {answer ? (
            <>
              <p className="text-lg font-bold">{t(answer.remembered ? (answer.wasAsleep ? "garden.woke" : "garden.grew") : "garden.sleeps")}</p>
              <Button
                className="mt-3 min-h-14"
                onClick={() => {
                  setAnswer(null);
                  setStep(step + 1);
                }}
              >
                {t("garden.next")}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  const next = todaysRound(garden, refs.map((r) => r.id), today);
  const planted = words.filter((w) => garden[w.id]).sort((a, b) => garden[b.id].stage - garden[a.id].stage);
  const sky = constellations(garden, refs);
  const labels = new Map(lexicon.categories.map((c) => [c.id, c]));
  return (
    <div className="mx-auto max-w-md" data-garden="garden">
      <h1 className="text-3xl font-extrabold font-display">{t("garden.title")}</h1>
      <p className="mt-1 text-muted">{t("garden.intro")}</p>

      <nav aria-label={t("garden.language")} className="mt-3 flex flex-wrap gap-2">
        {LEXICON_LANGUAGES.map((code) => (
          <Link key={code} href={`/${locale}/garden/${code}`} aria-current={code === language ? "page" : undefined} {...langAttrs(code)} className={`min-h-12 rounded-card border px-3 py-3 text-sm font-bold ${code === language ? "border-accent text-accent" : "border-border text-muted"}`}>
            {getLanguage(code)?.name ?? code}
          </Link>
        ))}
      </nav>

      <div className="my-5">
        {next.length > 0 ? (
          <Button
            className="min-h-16 w-full text-lg"
            onClick={() => {
              setStep(0);
              setAnswer(null);
              setRound(next);
            }}
          >
            {t(planted.length === 0 ? "garden.plant" : "garden.water")}
          </Button>
        ) : (
          <p className="rounded-card border border-border p-4 text-center font-bold" data-garden-rested>
            {t("garden.rested")}
          </p>
        )}
      </div>

      {canMakePoster(garden) ? (
        <div className="mb-5 rounded-card border border-[var(--saffron)] p-4" data-poster-invite>
          {sky.some((c) => c.complete) ? <p className="mb-2 font-bold">{t("poster.invite")}</p> : null}
          <Link href={`/${locale}/poster/${language}`} className="inline-flex min-h-12 items-center rounded-card border border-border px-4 font-bold">
            {t("poster.make")}
          </Link>
        </div>
      ) : null}

      {planted.length > 0 ? <p className="mb-2 text-sm text-muted">{t("garden.count", { count: planted.length })}</p> : null}
      <ul className="grid grid-cols-3 gap-3">
        {planted.map((word) => {
          const plant = garden[word.id];
          const stage = STAGES[plant.stage];
          const state = plant.asleep ? t("garden.asleep") : isThirsty(plant, today) ? t("garden.thirsty") : "";
          return (
            <li key={word.id} role="img" aria-label={`${word.words[language]}: ${t(`garden.stage.${stage}`)}${state ? `, ${state}` : ""}`} data-plant={word.id} data-stage={stage} className="relative flex flex-col items-center rounded-card border border-border bg-surface p-2">
              <Icon name={STAGE_PICTURE[plant.stage]} className={`${plant.stage === 0 ? "h-8 w-8 opacity-60" : plant.stage === TOP_STAGE ? "h-14 w-14" : "h-12 w-12"} ${plant.asleep ? "opacity-40 grayscale" : ""}`} />
              {plant.asleep ? <Icon name="moon" className="absolute end-1 top-1 h-5 w-5" /> : isThirsty(plant, today) ? <Icon name="drop" className="absolute end-1 top-1 h-5 w-5" /> : null}
              <span className="mt-1 max-w-full truncate text-sm font-bold" {...langAttrs(language)} aria-hidden="true">
                {word.words[language]}
              </span>
            </li>
          );
        })}
      </ul>

      <h2 className="mb-2 mt-8 text-sm font-bold uppercase tracking-widest text-muted">{t("garden.sky")}</h2>
      <ul className="grid grid-cols-2 gap-2">
        {sky.map((c) => (
          <li key={c.category} className={`flex items-center gap-2 rounded-card border p-2 text-sm ${c.complete ? "border-[var(--saffron)] font-bold" : "border-border text-muted"}`}>
            <span aria-hidden="true">{labels.get(c.category)?.emoji ?? "✦"}</span>
            <SkyLabel labels={labels.get(c.category)?.labels ?? {}} locale={locale} language={language} />
            <span dir="ltr">
              {c.stars}/{c.total}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
