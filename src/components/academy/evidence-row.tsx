/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/art/icon";
import { AcademyText } from "@/components/academy/academy-text";
import { Button, LinkButton } from "@/components/ui/primitives";
import type { AcademyEvidence } from "@/content/schema/academy.schema";
import * as build from "@/engine/academy/artefacts";
import type { ArtefactResult, LessonRef } from "@/engine/academy/artefacts";
import type { SignedEntry } from "@/engine/academy/record";
import { formatDate } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { loadDraft } from "@/lib/storage/draft-store";

export interface LessonChoice extends LessonRef {
  level: number;
}

const KIND_KEY: Record<AcademyEvidence["kind"], string> = {
  reading: "academy.kind.reading",
  assignment: "academy.kind.assignment",
  assessment: "academy.kind.assessment",
};
const STUDIO_PROOFS = new Set(["studio-lesson", "translation", "recording"]);

/** The message for an artefact that could not be made. */
export function problemKey(result: Extract<ArtefactResult, { ok: false }>): string {
  return `academy.problem.${result.problem}`;
}

/**
 * One evidence row of a module page (after the prototype's three rows): what to do, a link to the
 * real tool, and the action that turns the work into a signed entry. Components only render:
 * the artefacts are made by src/engine/academy/artefacts.ts and signed by the caller.
 */
export function EvidenceRow({
  item,
  entry,
  approvals,
  required,
  lessons,
  reading,
  onSave,
}: {
  item: AcademyEvidence;
  entry: SignedEntry | undefined;
  approvals: number;
  required: number;
  lessons: LessonChoice[];
  /** Builds the read confirmation (the module page knows the text's hashes). */
  reading: () => Promise<ArtefactResult>;
  onSave: (item: AcademyEvidence, result: ArtefactResult) => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState("");
  const [sequence, setSequence] = useState<LessonChoice[]>([]);
  const done = item.kind === "assessment" ? approvals >= required : !!entry;
  const lessonByKey = (key: string) => lessons.find((l) => `${l.language}/${l.id}` === key) ?? null;

  async function save(make: () => Promise<ArtefactResult> | ArtefactResult) {
    setBusy(true);
    setProblem(null);
    try {
      const result = await make();
      if (!result.ok) setProblem(t(problemKey(result), { have: result.have ?? 0, need: result.need ?? 0 }));
      else await onSave(item, result);
    } catch (error) {
      setProblem(
        error instanceof Error && error.message === "key-missing" ? t("academy.keyMissing") : t("common.error"),
      );
    } finally {
      setBusy(false);
    }
  }

  const fromDraft = async (pick: (draft: unknown) => ArtefactResult) => pick((await loadDraft())?.lesson ?? null);
  const written = build.textLength(text);
  const chosenLesson = lessonByKey(chosen);

  return (
    <li
      className="border-b border-line py-4 last:border-b-0"
      data-evidence={item.id}
      data-evidence-done={done ? "yes" : "no"}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${done ? "border-leaf bg-leaf text-ink" : "border-line"}`}
          role="img"
          aria-label={t(done ? "academy.evidence.done" : "academy.evidence.open")}
        >
          {done ? <Icon name="check" size={16} /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">{t(KIND_KEY[item.kind])}</p>
          <AcademyText as="h3" text={item.title} className="font-bold" />
          <AcademyText as="p" text={item.task} className="font-read mt-1 text-[0.95rem] leading-relaxed" />
          {entry ? (
            <p className="mt-2 text-sm text-muted">
              {t("academy.evidence.doneOn", { date: formatDate(entry.day, locale) })}{" "}
              <code className="font-mono text-xs" dir="ltr">
                {entry.artefactSha256.slice(0, 12)}
              </code>
            </p>
          ) : null}
          {item.kind === "assessment" ? (
            <p className="mt-2 text-sm font-bold">{t("academy.reviews.count", { count: approvals, required })}</p>
          ) : null}

          {item.proof === "read-confirmation" ? (
            <Button variant="ghost" className="mt-3 min-h-11" disabled={busy} onClick={() => void save(reading)}>
              <Icon name="check" size={18} /> {t(entry ? "academy.read.again" : "academy.read.confirm")}
            </Button>
          ) : null}

          {STUDIO_PROOFS.has(item.proof) ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <LinkButton href={`/${locale}/studio`} variant="ghost" className="min-h-11">
                <Icon
                  name={item.proof === "recording" ? "mic" : item.proof === "translation" ? "globe" : "flame"}
                  size={18}
                />{" "}
                {t("academy.tool.studio")}
              </LinkButton>
              <Button
                variant="secondary"
                className="min-h-11"
                disabled={busy}
                onClick={() =>
                  void save(() =>
                    fromDraft((draft) =>
                      item.proof === "studio-lesson"
                        ? build.studioLesson(draft)
                        : item.proof === "translation"
                          ? build.translationLayer(draft, locale)
                          : build.recordings(draft, item),
                    ),
                  )
                }
              >
                <Icon name="download" size={18} /> {t("academy.tool.attachDraft")}
              </Button>
            </div>
          ) : null}

          {item.proof === "lesson-review" || item.proof === "sequence" ? (
            <div className="mt-3 grid grid-cols-1 gap-2">
              <label className="grid min-w-0 grid-cols-1 gap-1 text-sm">
                <span className="font-bold">{t("academy.tool.chooseLesson")}</span>
                <select
                  value={chosen}
                  onChange={(e) => setChosen(e.target.value)}
                  className="min-h-11 w-full min-w-0 max-w-full rounded-xl border border-line bg-panel px-3"
                >
                  <option value="">—</option>
                  {lessons.map((l) => (
                    <option key={`${l.language}/${l.id}`} value={`${l.language}/${l.id}`}>
                      {l.title} · {l.language} · {t(`level.${l.level}`)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                {chosenLesson ? (
                  <Link
                    href={`/${locale}/learn/${chosenLesson.language}/${chosenLesson.id}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 font-bold text-signal underline"
                  >
                    <Icon name="play" size={18} /> {t("academy.tool.playLesson")}
                  </Link>
                ) : null}
                {item.proof === "sequence" ? (
                  <Button
                    variant="ghost"
                    className="min-h-11"
                    disabled={!chosenLesson}
                    onClick={() =>
                      chosenLesson && setSequence((s) => [...s.filter((l) => l !== chosenLesson), chosenLesson])
                    }
                  >
                    <Icon name="plus" size={18} /> {t("academy.tool.addLesson")}
                  </Button>
                ) : null}
              </div>
              {item.proof === "sequence" && sequence.length > 0 ? (
                <ol className="grid gap-1" aria-label={t("academy.tool.sequence")}>
                  {sequence.map((l, i) => (
                    <li
                      key={`${l.language}/${l.id}`}
                      className="flex items-center gap-2 rounded-lg border border-line px-2 py-1"
                    >
                      <span className="w-6 text-center font-mono text-sm">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate" dir="auto">
                        {l.title}
                      </span>
                      <button
                        type="button"
                        className="min-h-11 min-w-11 rounded-lg"
                        aria-label={t("academy.tool.moveUp")}
                        disabled={i === 0}
                        onClick={() =>
                          setSequence((s) => s.map((x, j) => (j === i - 1 ? s[i] : j === i ? s[i - 1] : x)))
                        }
                      >
                        <Icon name="back" size={18} className="rotate-90" />
                      </button>
                      <button
                        type="button"
                        className="min-h-11 min-w-11 rounded-lg"
                        aria-label={t("academy.tool.remove")}
                        onClick={() => setSequence((s) => s.filter((_, j) => j !== i))}
                      >
                        <Icon name="close" size={18} />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : null}

          {item.proof === "lesson-review" || item.proof === "sequence" || item.proof === "reflection" ? (
            <div className="mt-3 grid grid-cols-1 gap-2">
              {item.proof === "reflection" ? (
                <p className="rounded-lg border border-dashed border-line p-2 text-sm">
                  {t("academy.tool.noChildData")}
                </p>
              ) : null}
              <label className="grid min-w-0 grid-cols-1 gap-1 text-sm">
                <span className="font-bold">
                  {t(
                    item.proof === "sequence"
                      ? "academy.tool.rationale"
                      : item.proof === "reflection"
                        ? "academy.tool.reflection"
                        : "academy.tool.review",
                  )}
                </span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={6}
                  dir="auto"
                  className="font-read rounded-xl border border-line bg-panel p-3 text-base"
                />
              </label>
              <p className="text-xs text-muted" aria-live="polite">
                {t("academy.tool.characters", { count: written, need: item.minimum ?? 0 })}
              </p>
              <Button
                variant="secondary"
                className="min-h-11 justify-self-start"
                disabled={busy}
                onClick={() =>
                  void save(() =>
                    item.proof === "reflection"
                      ? build.reflection(text, item)
                      : item.proof === "sequence"
                        ? build.sequence(
                            {
                              lessons: sequence.map(({ language, id, title }) => ({ language, id, title })),
                              rationale: text,
                            },
                            item,
                          )
                        : build.lessonReview(
                            {
                              lesson: chosenLesson
                                ? { language: chosenLesson.language, id: chosenLesson.id, title: chosenLesson.title }
                                : null,
                              text,
                            },
                            item,
                          ),
                  )
                }
              >
                <Icon name="check" size={18} /> {t("academy.tool.save")}
              </Button>
            </div>
          ) : null}

          {problem ? (
            <p className="mt-2 text-sm font-bold text-danger-ink" role="alert">
              {problem}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  );
}
