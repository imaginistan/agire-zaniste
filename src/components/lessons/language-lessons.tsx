/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Language, LessonIndexEntry } from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";
import { Icon } from "@/components/art/icon";
import { TYPE_ART } from "@/components/lessons/type-art";
import { MineMark, OverlayBar } from "@/components/studio/overlay-mark";
import { Stars } from "@/components/ui/primitives";
import { LanguageTag } from "@/components/ui/language-tag";
import { overlayLevel, type OverlaidEntry } from "@/content/overlay";
import { useOverlay } from "@/content/use-overlay";
import { INK } from "@/engine/kok/ink";
import { groupBySubject } from "@/engine/levels";
import { levelSaveState } from "@/engine/menu-choices";
import type { LessonProgress } from "@/engine/progress";
import { resolveEntryText } from "@/engine/translation";
import { useOnline } from "@/hooks/use-online";
import { useScriptChoice } from "@/hooks/use-script-choice";
import type { UiLocale } from "@/i18n/config";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";
import { convertText, scriptView } from "@/i18n/script/lesson-script";
import { isCacheSupported, saveLessonOffline, savedLessonKeys } from "@/lib/storage/offline-store";
import { getAllProgress } from "@/lib/storage/progress-store";

/** One level of a language, as the server read it: its lessons and their curriculum order. */
export interface LessonFolder {
  level: Level;
  /** Lesson ids in curriculum order, with the address of each shipped lesson. */
  stops: { id: string; title: string; href: string }[];
  lessons: LessonIndexEntry[];
  /** The lessons a level certificate asks for (the curriculum's module), else all of them. */
  moduleLessonIds: string[];
}

function Ink({ svg }: { svg: string }) {
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** A lesson's title in the interface language when its translation layer has one (the original under it), else the original. */
function Title({ entry, locale, view, show }: { entry: OverlaidEntry; locale: UiLocale; view: { lang: string; dir: "ltr" | "rtl" }; show: (text: string) => string }) {
  const resolved = resolveEntryText(entry, locale, "title");
  if (!resolved.fallback && resolved.language === locale && locale !== entry.language) {
    return (
      <>
        <span {...langAttrs(locale)}>{resolved.text}</span>
        <span className="et-orig" lang={view.lang} dir={view.dir}>
          {show(entry.title)}
        </span>
      </>
    );
  }
  return (
    <>
      <span lang={view.lang} dir={view.dir}>
        {show(resolved.text)}
      </span>
      {resolved.fallback ? <LanguageTag code={entry.language} /> : null}
    </>
  );
}


const noSubscription = () => () => undefined;

/**
 * The lessons of one language as ONE list for everyone (docs/DECISIONS.md #68): no age question and no
 * age cards. The list is grouped by subject; the folder a lesson is stored in shows only as a quiet level
 * number. This device's own lessons and changes (src/content/overlay.ts) appear in place, marked.
 */
export function LanguageLessons({ locale, language, folders }: { locale: UiLocale; language: Language; folders: LessonFolder[] }) {
  const t = useT();
  const online = useOnline();
  const overlay = useOverlay();
  const [progress, setProgress] = useState<Record<string, LessonProgress>>({});
  const [saved, setSaved] = useState<Set<string>>(new Set());
  // The level being saved and how far it is (lessons are saved one after the other, never in a burst).
  const [saving, setSaving] = useState<{ level: Level; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice] = useScriptChoice(language.code);
  const view = scriptView(language, choice);
  const show = (text: string) => convertText(text, language, choice);
  // Known only in the browser; the server and the first render say no, so hydration matches.
  const cacheable = useSyncExternalStore(noSubscription, isCacheSupported, () => false);

  useEffect(() => {
    getAllProgress()
      .then((records) => setProgress(Object.fromEntries(records.filter((r) => r.language === language.code).map((r) => [r.lessonId, r]))))
      .catch(() => undefined);
    savedLessonKeys().then(setSaved).catch(() => undefined);
  }, [language.code]);

  const { entries, mine } = useMemo(() => {
    const all: OverlaidEntry[] = [];
    let touched = false;
    for (const folder of folders) {
      const overlaid = overlayLevel(folder, language.code, folder.level, overlay.contributions, locale);
      const kept = overlay.view === "shipped" ? overlayLevel(folder, language.code, folder.level, overlay.kept, locale).mine : overlaid.mine;
      touched ||= kept;
      const rank = new Map(overlaid.stops.map((stop, index) => [stop.id, index]));
      all.push(...[...overlaid.lessons].sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6)));
    }
    return { entries: all, mine: touched };
  }, [folders, language.code, locale, overlay.contributions, overlay.kept, overlay.view]);

  const groups = groupBySubject(entries);
  // A folder whose module is finished offers its diploma, named by its level.
  const diplomas = folders.filter((folder) => folder.moduleLessonIds.length > 0 && folder.moduleLessonIds.every((id) => (progress[id]?.stars ?? 0) > 0));
  const done = entries.filter((entry) => (progress[entry.id]?.stars ?? 0) > 0).length;
  const hrefOf = (entry: OverlaidEntry) => entry.href ?? `/${locale}/learn/${language.code}/${entry.id}`;

  const keyOf = (entry: OverlaidEntry) => `${entry.language}/${entry.id}`;
  // Only the lessons that ship with the school can be saved here; this device's own lessons have no address of their own.
  const savable = (level: Level) => entries.filter((entry) => entry.level === level && !entry.href);
  // One row per level that has lessons to save; nothing where the browser cannot keep files.
  const offlineLevels = cacheable ? folders.map((folder) => ({ level: folder.level, keys: savable(folder.level).map(keyOf) })).filter((l) => l.keys.length > 0) : [];

  /** Saves every lesson of one level that is not saved yet, one after the other, with the same function as before. */
  async function saveLevel(level: Level) {
    const todo = savable(level).filter((entry) => !saved.has(keyOf(entry)));
    setError(null);
    setSaving({ level, done: 0, total: todo.length });
    let failed = 0;
    for (const [index, entry] of todo.entries()) {
      try {
        await saveLessonOffline(entry, hrefOf(entry));
        setSaved((before) => new Set([...before, keyOf(entry)]));
      } catch {
        failed += 1;
      }
      setSaving({ level, done: index + 1, total: todo.length });
    }
    setSaving(null);
    if (failed > 0) setError(t("lessons.levelFailed", { failed }));
  }

  return (
    <div className="kok kok-lessons" data-language-lessons={language.code} data-ready={overlay.ready ? "true" : "false"}>
      {mine ? <OverlayBar overlay={overlay} mine={mine} /> : null}
      <header className="sec-head" data-v="ogren">
        <Ink svg={INK.twig("ogren")} />
        <div className="sh-t">
          <p className="eyebrow">{t("lessons.title")}</p>
          <h1 lang={language.bcp47} dir={language.dir}>
            {language.name}
          </h1>
          {entries.length > 0 ? <p className="lead">{t("lessons.lead")}</p> : null}
        </div>
      </header>

      {entries.length === 0 ? (
        <section className="empty" data-empty-language="lessons">
          <h2>{t("empty.lessons")}</h2>
          <p>{t("empty.howto")}</p>
          <div className="btn-row">
            <Link className="btn btn-primary" href={`/${locale}/studio`}>
              {t("empty.openWorkshop")}
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="lessons-bar">
            <p className="small" data-lessons-done={done}>
              {t("lessons.finished", { done, total: entries.length })}
            </p>
          </div>
          {diplomas.map((folder) => (
            <p key={folder.level} className="btn-row" data-diploma-ready={folder.level}>
              <Link className="btn btn-primary" href={`/${locale}/diploma?language=${language.code}&level=${folder.level}`}>
                {t("lessons.diplomaReady")} · {t(`level.${folder.level}`)}
              </Link>
            </p>
          ))}
          {error ? (
            <p role="alert" className="note">
              {error}
            </p>
          ) : null}
          {groups.map((group) => (
            <section key={group.subject} aria-labelledby={`subject-${group.subject}`} data-subject={group.subject}>
              <h2 id={`subject-${group.subject}`} className="sec-h">
                {t(`subject.${group.subject}`)}
              </h2>
              <ul className="entries">
                {group.lessons.map((entry) => {
                  const isSaved = saved.has(keyOf(entry));
                  return (
                    <li key={entry.id} data-lesson-id={entry.id} data-level={entry.level} data-mine={entry.mine ? "true" : undefined}>
                      <div className="entry lesson-row">
                        <Icon name={TYPE_ART[entry.type]} className="en-g" />
                        <Link className="en-t" href={hrefOf(entry)}>
                          <span className="et">
                            <Title entry={entry} locale={locale} view={view} show={show} />
                          </span>
                          <span className="en-s">
                            <span>{t(`lessons.type.${entry.type}`)}</span>
                            <span>{t("lessons.cards", { count: entry.cardCount })}</span>
                            <span className="lvl" data-level-label="">
                              {t(`level.${entry.level}`)}
                            </span>
                            {entry.needsReview ? <span>{t("lessons.needsReview")}</span> : null}
                          </span>
                        </Link>
                        <span className="row-end">
                          <Stars stars={progress[entry.id]?.stars ?? 0} size="text-base" />
                          {cacheable && !entry.href ? (
                            isSaved ? (
                              <span className="saved" title={t("lessons.downloaded")} data-saved-mark="saved">
                                <Icon name="check" size={18} />
                                <span className="vh">{t("lessons.downloaded")}</span>
                              </span>
                            ) : (
                              <span className="unsaved" aria-hidden="true" data-saved-mark="unsaved" />
                            )
                          ) : null}
                        </span>
                      </div>
                      {entry.mine ? <MineMark /> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {offlineLevels.length > 0 ? (
            <section aria-labelledby="offline-levels-h" data-offline-levels="">
              <h2 id="offline-levels-h" className="sec-h">
                {t("lessons.offlineTitle")}
              </h2>
              <ul className="entries">
                {offlineLevels.map(({ level, keys }) => {
                  const now = levelSaveState(keys, saved);
                  const working = saving?.level === level ? saving : null;
                  return (
                    <li key={level} data-offline-level={level} data-offline-state={working ? "saving" : now.state}>
                      <div className="level-save">
                        <div>
                          <h3 className="ls-h">{t(`level.${level}`)}</h3>
                          <span className="ls-s" role="status">
                            {working
                              ? t("lessons.levelSaving", { done: working.done, total: working.total })
                              : now.state === "done"
                                ? t("lessons.levelSaved")
                                : now.state === "partly"
                                  ? t("lessons.levelPartly", { saved: now.saved, total: now.total })
                                  : t("lessons.count", { count: now.total })}
                          </span>
                        </div>
                        {now.state === "done" && !working ? (
                          <span className="saved" data-saved-mark="saved">
                            <Icon name="check" size={18} />
                          </span>
                        ) : (
                          <button type="button" className="btn" disabled={!online || saving !== null} onClick={() => void saveLevel(level)} data-save-level={level}>
                            {working ? t("lessons.downloading") : now.state === "partly" ? t("lessons.saveLevelRest") : t("lessons.saveLevel")}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
