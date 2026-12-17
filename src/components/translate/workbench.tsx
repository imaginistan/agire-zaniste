/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The workbench: one chapter part at a time (never the whole book on one screen), source and
 * translation side by side on a wide screen and as stacked cards on a phone, the current sentence
 * large with its flags, the memory and the glossary. Progress is a count of approved sentences:
 * no scores, streaks or timers. "Next unfinished" and "Next doubtful" walk through the whole work.
 * A second reader's copy opens in the same place, read only, with "I agree" and comments.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/art/icon";
import { FinishPanel } from "@/components/translate/finish-panel";
import { GlossaryPanel } from "@/components/translate/glossary-panel";
import { HelperPanel, useHelper, useHelperRunner } from "@/components/translate/helper-panel";
import { sourceAttrs, sourceName, targetName } from "@/components/translate/lang";
import { ReaderView } from "@/components/translate/reader-view";
import { SegmentEditor, type EditorAction } from "@/components/translate/segment-editor";
import { useProject } from "@/components/translate/use-project";
import { useSpelling } from "@/components/translate/use-spelling";
import { Button, Spinner } from "@/components/ui/primitives";
import type { Book } from "@/content/schema/book.schema";
import { checkContextFor, flagsOf, nextDoubtful } from "@/engine/translation/doubts";
import { buildMemory, lookupMemory } from "@/engine/translation/memory";
import { applyEvent, chapterSegments, isUnfinished, nextIndex, workOf, type TranslationProject } from "@/engine/translation/project";
import { addUsedWords } from "@/engine/translation/spelling";
import { countWork, isDone, type SegmentEvent } from "@/engine/translation/state";
import { lexiconWordChecker } from "@/engine/translation/words";
import { useSettings } from "@/hooks/use-settings";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";
import { LEXICON_LANGUAGES, findWord } from "@/lib/lexicon/lexicon";
import { getHelperOn, setHelperOn } from "@/lib/storage/translation-store";

const LEXICON = { find: findWord, languages: LEXICON_LANGUAGES };
const LEXICON_WORDS = lexiconWordChecker(LEXICON);

type Tab = "translate" | "read" | "glossary" | "helper" | "finish";
const TABS: Tab[] = ["translate", "read", "glossary", "helper", "finish"];

export function Workbench({ id, books, onClose }: { id: string; books: Book[]; onClose: () => void }) {
  const t = useT();
  const { project, missing, change, flush } = useProject(id);
  const { settings } = useSettings();
  const complete = useHelper(settings?.localAi);
  const [helperOn, setHelperOnState] = useState(false);
  const [tab, setTab] = useState<Tab>("translate");
  const [current, setCurrent] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getHelperOn().then((on) => active && setHelperOnState(on));
    return () => {
      active = false;
    };
  }, []);
  const switchHelper = (on: boolean) => {
    setHelperOnState(on);
    void setHelperOn(on);
  };
  useHelperRunner(project, helperOn, complete, change);

  const latest = useRef<TranslationProject | null>(null);
  useEffect(() => {
    latest.current = project;
  }, [project]);
  const spelling = useSpelling(project?.targetLanguage, LEXICON_WORDS, () => Object.values(latest.current?.work ?? {}).map((w) => w.target));
  const ctx = useMemo(() => (project ? checkContextFor(project, { lexicon: LEXICON, words: spelling.checker }) : null), [project, spelling.checker]);
  const memory = useMemo(() => (project ? buildMemory(project.segments, project.work) : []), [project]);

  const segments = project?.segments ?? [];
  const currentIndex = Math.max(0, current ? segments.findIndex((s) => s.id === current) : project ? Math.max(0, segments.findIndex(isUnfinished(project))) : 0);
  const currentSegment = segments[currentIndex];
  const chapter = currentSegment?.chapter ?? 0;

  // Keep the current sentence in view when it changes.
  useEffect(() => {
    if (!currentSegment) return;
    document.querySelector(`[data-row="${currentSegment.id}"]`)?.scrollIntoView({ block: "nearest" });
  }, [currentSegment]);

  const events = useCallback(
    (segmentId: string, chapterOf: number) => (list: SegmentEvent[]) => {
      const now = new Date().toISOString();
      change((p) => list.reduce((acc, e) => applyEvent(acc, segmentId, e, now), p), [chapterOf]);
    },
    [change],
  );

  const useWords = (words: string[]) => change((p) => ({ ...p, words: addUsedWords(p.words, words, p.targetLanguage), updatedAt: new Date().toISOString() }), []);

  if (missing) {
    return (
      <div className="space-y-3">
        <p>{t("translate.missing")}</p>
        <Button onClick={onClose}>{t("translate.back")}</Button>
      </div>
    );
  }
  if (!project || !ctx || !currentSegment) return <Spinner label={t("translate.loading")} />;

  const counts = countWork(
    segments.map((s) => s.id),
    project.work,
  );
  const reading = !!project.reader;
  const go = (index: number) => {
    if (index >= 0 && index < segments.length) setCurrent(segments[index].id);
  };
  const goChapter = (n: number) => {
    const first = segments.findIndex((s) => s.chapter === n);
    if (first >= 0) go(first);
  };
  const nextUnfinished = (skipCurrent: boolean) => {
    const i = nextIndex(segments, currentIndex, (s) => (skipCurrent && s.id === currentSegment.id ? false : !isDone(workOf(project, s.id).status)));
    if (i < 0) setNotice(t("translate.nav.allDone"));
    else {
      setNotice(null);
      go(i);
    }
  };
  const nextDoubt = () => {
    const i = nextDoubtful(project, currentIndex, ctx);
    if (i < 0) setNotice(t("translate.nav.noDoubts"));
    else {
      setNotice(null);
      go(i);
    }
  };
  const action = (a: EditorAction) => {
    if (a === "approve-next") nextUnfinished(true);
    else if (a === "next") go(currentIndex + 1);
    else if (a === "previous") go(currentIndex - 1);
    else nextDoubt();
  };

  const rows = chapterSegments(project, chapter);
  const part = project.chapters[chapter];
  const matches = reading ? [] : lookupMemory(memory, currentSegment.source, project.sourceLanguage, { exclude: currentSegment.id });

  return (
    <div className="space-y-4" data-workbench={project.id} data-reading={reading ? "" : undefined}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold" dir="auto">
            {project.title || t("translate.untitled")}
          </h2>
          <p className="text-sm text-muted">
            {t("translate.start.languages", { from: sourceName(project), to: targetName(project) })} · {t("translate.licence.name." + project.licence)}
            {reading ? ` · ${t("translate.reader.mode", { name: project.reader?.penName || t("translate.reader.anonymous") })}` : ""}
          </p>
          <p className="font-bold" data-progress>
            {t("translate.progress.approved", { done: counts.approved + counts.reviewed, total: counts.total })}
            {counts.reviewed ? ` · ${t("translate.progress.reviewed", { count: counts.reviewed })}` : ""}
          </p>
        </div>
        <Button variant="ghost" onClick={() => void flush().then(onClose)}>
          <Icon name="back" size={18} /> {t("translate.back")}
        </Button>
      </header>

      <nav role="tablist" aria-label={t("translate.tabs.label")} className="flex flex-wrap gap-2">
        {TABS.map((k) => (
          <Button key={k} role="tab" aria-selected={tab === k} variant={tab === k ? "primary" : "ghost"} onClick={() => setTab(k)} data-tab={k} className="px-4 py-2">
            {t(`translate.tabs.${k}`)}
          </Button>
        ))}
      </nav>

      {tab === "translate" || tab === "read" ? (
        <div className="flex flex-wrap items-center gap-2" data-chapter-nav>
          <Button variant="ghost" className="px-3 py-2" onClick={() => goChapter(chapter - 1)} disabled={chapter === 0} aria-label={t("translate.nav.previousPart")}>
            <Icon name="arrowLeft" size={18} className="rtl:rotate-180" />
          </Button>
          <select className="rounded-xl border border-border bg-surface px-3 py-2" value={chapter} onChange={(e) => goChapter(Number(e.target.value))} aria-label={t("translate.nav.part")} data-part-select>
            {project.chapters.map((c, n) => (
              <option key={n} value={n}>
                {c.title ? (c.part > 1 ? t("translate.nav.partOfTitled", { title: c.title, part: c.part }) : c.title) : t("translate.nav.partN", { n: n + 1 })}
              </option>
            ))}
          </select>
          <Button variant="ghost" className="px-3 py-2" onClick={() => goChapter(chapter + 1)} disabled={chapter >= project.chapters.length - 1} aria-label={t("translate.nav.nextPart")} data-next-part>
            <Icon name="arrowRight" size={18} className="rtl:rotate-180" />
          </Button>
          <span className="text-sm text-muted">{t("translate.nav.partOf", { n: chapter + 1, total: project.chapters.length })}</span>
          {tab === "translate" ? (
            <>
              <Button variant="secondary" className="px-4 py-2" onClick={() => nextUnfinished(false)} data-next-unfinished>
                {t("translate.nav.nextUnfinished")}
              </Button>
              <Button variant="secondary" className="px-4 py-2" onClick={nextDoubt} data-next-doubtful>
                {t("translate.nav.nextDoubtful")}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm">
          {notice}
        </p>
      ) : null}

      {tab === "translate" ? (
        <div className="space-y-3">
          <SegmentEditor
            key={currentSegment.id}
            project={project}
            segment={currentSegment}
            index={currentIndex}
            work={workOf(project, currentSegment.id)}
            ctx={ctx}
            memory={matches}
            onEvents={events(currentSegment.id, chapter)}
            onUseWords={useWords}
            onAction={action}
          />
          <p className="hidden text-xs text-muted md:block">{t(reading ? "translate.keys.reader" : "translate.keys.hint")}</p>
          {spelling.credit ? (
            <p className="text-xs text-muted" data-spelling-credit>
              {t("translate.spelling.credit", spelling.credit)}
            </p>
          ) : null}
          {spelling.status === "failed" ? (
            <p role="status" className="text-xs text-muted" data-spelling-failed>
              {t("translate.spelling.failed")}
            </p>
          ) : null}
          <h3 className="font-bold">{part?.title || t("translate.nav.partN", { n: chapter + 1 })}</h3>
          <ol className="space-y-2" data-segment-list>
            {rows.map((s) => {
              const w = workOf(project, s.id);
              const doubts = s.id === currentSegment.id ? 0 : flagsOf(project, s, ctx).length;
              const index = segments.indexOf(s);
              return (
                <li key={s.id} data-row={s.id} data-row-status={w.status}>
                  <button
                    type="button"
                    onClick={() => setCurrent(s.id)}
                    aria-current={s.id === currentSegment.id ? "true" : undefined}
                    className={`grid w-full gap-2 rounded-card border p-3 text-start md:grid-cols-2 ${s.id === currentSegment.id ? "border-ember" : "border-border"}`}
                  >
                    <span className="whitespace-pre-wrap text-start" {...sourceAttrs(project)}>
                      <span className="me-2 text-xs text-muted" dir="ltr">
                        {index + 1}
                      </span>
                      {s.source}
                    </span>
                    <span className="flex flex-col gap-1">
                      <span className="whitespace-pre-wrap text-start" {...langAttrs(project.targetLanguage)}>
                        {w.target || <span className="text-muted">{t("translate.segment.empty")}</span>}
                      </span>
                      <span className="flex gap-2 text-xs text-muted">
                        <span>{t(`translate.status.${w.status}`)}</span>
                        {doubts ? <span data-row-doubts={doubts}>{t("translate.segment.doubts", { count: doubts })}</span> : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {tab === "read" ? <ReaderView project={project} chapter={chapter} /> : null}
      {tab === "glossary" ? <GlossaryPanel project={project} change={change} /> : null}
      {tab === "helper" ? <HelperPanel project={project} on={helperOn} setOn={switchHelper} complete={complete} change={change} /> : null}
      {tab === "finish" ? <FinishPanel project={project} change={change} flush={flush} books={books} /> : null}
    </div>
  );
}
