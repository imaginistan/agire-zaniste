/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The translation read as a text, one chapter part at a time (a 100-page book stays light):
 * paragraphs in the shape of the source, sentences not translated yet shown as the source in a
 * quieter colour, so the reader sees what is missing without leaving the page.
 */
import { Fragment } from "react";
import { sourceAttrs } from "@/components/translate/lang";
import { chapterSegments, type TranslationProject } from "@/engine/translation/project";
import { isDone } from "@/engine/translation/state";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";

export function ReaderView({ project, chapter }: { project: TranslationProject; chapter: number }) {
  const t = useT();
  const segments = chapterSegments(project, chapter);
  const units: { unit: string; segments: typeof segments }[] = [];
  for (const s of segments) {
    const last = units[units.length - 1];
    if (last && last.unit === s.unit) last.segments.push(s);
    else units.push({ unit: s.unit, segments: [s] });
  }
  return (
    <article className="cira-card space-y-4 rounded-card p-5 text-lg leading-relaxed" {...langAttrs(project.targetLanguage)} data-reader-view>
      {units.map((u) => (
        <p key={u.unit} className="text-start">
          {u.segments.map((s) => {
            const w = project.work[s.id];
            const text = w?.target.trim();
            return (
              <Fragment key={s.id}>
                {text ? (
                  <span data-done={isDone(w!.status) ? "" : undefined} className={isDone(w!.status) ? "" : "underline decoration-dotted"}>
                    {text}
                  </span>
                ) : (
                  <span className="text-muted" {...sourceAttrs(project)} title={t("translate.reader.missing")}>
                    {s.source}
                  </span>
                )}
                {s.joiner || " "}
              </Fragment>
            );
          })}
        </p>
      ))}
      <p className="text-sm text-muted">{t("translate.reader.legend")}</p>
    </article>
  );
}
