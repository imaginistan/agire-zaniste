/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Language } from "@/content/schema/lesson.schema";
import { pickText, type Track, type TrackText, type TrackUnit } from "@/content/schema/track.schema";
import type { LessonProgress } from "@/engine/progress";
import { Icon } from "@/components/art/icon";
import { LanguageTag } from "@/components/ui/language-tag";
import { langAttrs } from "@/i18n/language-display";
import { Card, Stars } from "@/components/ui/primitives";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { EmptyLanguage } from "@/components/ui/empty-language";
import { getAllProgress } from "@/lib/storage/progress-store";

const STAGE_TONE: Record<string, string> = {
  understand: "[--btn-neon:var(--ember)]",
  apply: "[--btn-neon:var(--saffron)]",
  create: "[--btn-neon:var(--signal)]",
};

/** Shows a track text in the UI locale, else the learned language, else the English original; marks the language when it fell back. */
function Txt({ text, locale, learned, as: Tag = "span", className }: { text: TrackText; locale: string; learned?: string; as?: "span" | "p"; className?: string }) {
  const picked = pickText(text, locale, learned);
  const own = picked.lang === locale;
  return (
    <>
      <Tag className={className} {...(own ? {} : langAttrs(picked.lang))}>
        {picked.text}
      </Tag>
      {own ? null : <LanguageTag code={picked.lang} />}
    </>
  );
}

const ACTIVITY_PATH: Record<string, string> = { game: "game-maker", lab: "lab", media: "media-studio", workshop: "teacher" };

/** A learning track (e.g. AI education): levels, unit cards with lessons and activities, on-device progress and the teacher guide. */
export function TrackView({
  track,
  locale,
  languages,
  titles,
}: {
  track: Track;
  locale: UiLocale;
  languages: Pick<Language, "code" | "name" | "bcp47" | "dir">[];
  /** Lesson titles keyed by "<language>/<lesson id>". */
  titles: Record<string, string>;
}) {
  const t = useT();
  // The learned language comes from the device, never from the interface locale.
  const { ready, language: lang, choose } = useLearnLanguage();
  const [progress, setProgress] = useState<Record<string, LessonProgress>>({});

  useEffect(() => {
    getAllProgress()
      .then((records) => setProgress(Object.fromEntries(records.map((r) => [`${r.language}/${r.lessonId}`, r]))))
      .catch(() => undefined);
  }, []);

  const language = languages.find((l) => l.code === lang);
  const hasLessons = !!lang && track.levels.some((level) => level.units.some((u) => (u.lessons[lang] ?? []).length > 0));

  function unitLessons(unit: TrackUnit) {
    const ids = lang ? (unit.lessons[lang] ?? []) : [];
    return ids.map((id) => ({ id, href: `/${locale}/learn/${lang}/${id}`, stars: progress[`${lang}/${id}`]?.stars ?? 0 }));
  }

  return (
    <div className="space-y-8">
      <Txt locale={locale} learned={lang} as="p" text={track.intro} className="max-w-3xl text-lg opacity-90" />
      {track.needsReview ? <p className="rounded-card border border-border bg-surface p-3 text-sm text-muted">{t("ai.draft")}</p> : null}

      <label className="flex flex-wrap items-center gap-3">
        <span className="font-bold">{t("ai.contentLanguage")}</span>
        <select className="min-h-12 rounded-card border border-border bg-surface px-3 py-2" value={lang ?? ""} disabled={!ready} onChange={(e) => void choose(e.target.value)}>
          {lang ? null : <option value="">{t("home.chooseLanguage")}</option>}
          {languages.map((l) => (
            <option key={l.code} value={l.code} lang={l.bcp47}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      {lang && !hasLessons ? <EmptyLanguage language={lang} kind="track" /> : null}

      {track.levels.map((level, levelIndex) => {
        const all = level.units.flatMap((u) => unitLessons(u));
        const done = all.filter((l) => l.stars > 0).length;
        return (
          <section key={level.level} aria-labelledby={`level-${level.level}`} className="space-y-4">
            <div className={`cira-btn flex flex-wrap items-center gap-4 rounded-card p-4 ${STAGE_TONE[level.stage]}`}>
              <span className="picture-plate shrink-0">
                <Icon name={levelIndex === 0 ? "robot" : levelIndex === 1 ? "chart" : "brain"} className="h-12 w-12" />
              </span>
              <span className="flex flex-col">
                <span className="text-sm uppercase tracking-wide opacity-80">
                  {t("ai.level", { n: levelIndex + 1 })} · {t(`ai.stage.${level.stage}`)}
                </span>
                <h2 id={`level-${level.level}`} className="font-display text-2xl font-extrabold">
                  <Txt locale={locale} learned={lang} text={level.title} />
                </h2>
                <span className="text-sm opacity-85">
                  {t("ai.schedule", { weeks: level.weeks, sessions: level.sessionsPerWeek })} · {t("ai.progress", { done, total: all.length })}
                </span>
              </span>
            </div>
            <Txt locale={locale} learned={lang} as="p" text={level.summary} className="opacity-90" />
            <ol className="grid gap-4 md:grid-cols-2">
              {level.units.map((unit, unitIndex) => {
                const lessons = unitLessons(unit);
                const activity = unit.activity;
                const activityHref = activity
                  ? `/${locale}/${ACTIVITY_PATH[activity.kind]}${activity.template ? `?template=${activity.template}` : ""}`
                  : null;
                return (
                  <li key={unit.id} data-unit={unit.id}>
                    <Card className="h-full space-y-3">
                      <h3 className="font-display text-xl font-extrabold">
                        {levelIndex + 1}.{unitIndex + 1} <Txt locale={locale} learned={lang} text={unit.title} />
                      </h3>
                      <p className="text-sm opacity-75">
                        {t("ai.minutes", { minutes: unit.minutes })} · {unit.dimensions.map((d) => t(`ai.dimension.${d}`)).join(" · ")}
                      </p>
                      <p>
                        <span className="font-bold">{t("ai.goal")}: </span>
                        <Txt locale={locale} learned={lang} text={unit.goal} />
                      </p>
                      {lessons.length > 0 ? (
                        <div>
                          <span className="font-bold">{t("ai.lessons")}:</span>
                          <ul className="mt-1 space-y-1">
                            {lessons.map((l) => (
                              <li key={l.id} className="flex items-center gap-2">
                                <Link href={l.href} className="underline" lang={language?.bcp47} dir={language?.dir}>
                                  {titles[`${lang}/${l.id}`] ?? l.id}
                                </Link>
                                <Stars stars={l.stars} size="text-sm" />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : !activity ? (
                        <p className="text-sm text-muted">{t("ai.noLesson")}</p>
                      ) : null}
                      {activity && activityHref ? (
                        <p>
                          <span className="font-bold">{t("ai.activity")}: </span>
                          <Txt locale={locale} learned={lang} text={activity.text} />{" "}
                          <Link href={activityHref} className="font-bold underline">
                            {t("ai.openActivity")}
                          </Link>
                        </p>
                      ) : null}
                      <p>
                        <span className="font-bold">{t("ai.unplugged")}: </span>
                        <Txt locale={locale} learned={lang} text={unit.unplugged} />
                      </p>
                      <p className="text-sm opacity-85">
                        <span className="font-bold">{t("ai.check")}: </span>
                        <Txt locale={locale} learned={lang} text={unit.check} />
                      </p>
                    </Card>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      <section aria-labelledby="track-guide" className="space-y-4">
        <h2 id="track-guide" className="font-display text-2xl font-extrabold">
          {t("ai.guide")}
        </h2>
        {track.guide.map((section) => (
          <details key={section.id} className="rounded-card border border-border bg-surface p-4">
            <summary className="cursor-pointer font-bold">
              <Txt locale={locale} learned={lang} text={section.title} />
            </summary>
            <div className="mt-2 space-y-2">
              {section.body.map((paragraph, i) => (
                <Txt locale={locale} learned={lang} key={i} as="p" text={paragraph} />
              ))}
            </div>
          </details>
        ))}
        <p className="text-sm opacity-80">
          {t("ai.framework")}:{" "}
          <a href={track.framework.url} className="underline" rel="noopener noreferrer">
            {track.framework.name}
          </a>{" "}
          — <Txt locale={locale} learned={lang} text={track.framework.note} />
        </p>
      </section>
    </div>
  );
}
