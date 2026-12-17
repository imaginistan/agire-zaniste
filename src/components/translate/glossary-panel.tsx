/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The project's glossary: term pairs the translator fixed. They are offered in every sentence
 * that has the source term and checked in the translation ("the glossary says …"). Import and
 * export as TSV, so a glossary can be kept in any spreadsheet and shared between translators.
 */
import { useState } from "react";
import { Icon } from "@/components/art/icon";
import { sourceAttrs } from "@/components/translate/lang";
import type { Change } from "@/components/translate/use-project";
import { Button } from "@/components/ui/primitives";
import { removeUsedWord } from "@/engine/translation/spelling";
import { glossaryFromTsv, glossaryToTsv, removeTerm, setTerm } from "@/engine/translation/glossary";
import type { TranslationProject } from "@/engine/translation/project";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";
import { asciiFileName, saveBlob } from "@/lib/storage/save-blob";

const input = "w-full rounded-xl border border-border bg-surface px-3 py-2";

export function GlossaryPanel({ project, change }: { project: TranslationProject; change: (fn: Change, chapters: number[] | "all") => void }) {
  const t = useT();
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [report, setReport] = useState<string | null>(null);
  const readOnly = !!project.reader;

  const add = () => {
    change((p) => ({ ...p, glossary: setTerm(p.glossary, { source, target, note }, p.sourceLanguage), updatedAt: new Date().toISOString() }), []);
    setSource("");
    setTarget("");
    setNote("");
  };

  async function importTsv(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const result = glossaryFromTsv(text, project.sourceLanguage, project.glossary);
    change((p) => ({ ...p, glossary: glossaryFromTsv(text, p.sourceLanguage, p.glossary).glossary, updatedAt: new Date().toISOString() }), []);
    setReport(t("translate.glossary.imported", { added: result.added, skipped: result.skipped }));
  }

  return (
    <section className="cira-card space-y-3 rounded-card p-4" data-glossary-panel>
      <h2 className="text-xl font-bold">{t("translate.glossary.title")}</h2>
      <p className="text-sm text-muted">{t("translate.glossary.hint")}</p>
      {project.glossary.length === 0 ? <p className="text-sm text-muted">{t("translate.glossary.empty")}</p> : null}
      <ul className="space-y-1" data-glossary-list>
        {project.glossary.map((e) => (
          <li key={e.source} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface px-3 py-2">
            <span className="font-bold" {...sourceAttrs(project)}>
              {e.source}
            </span>
            <span aria-hidden="true">→</span>
            <span {...langAttrs(project.targetLanguage)}>{e.target}</span>
            {e.note ? <span className="text-sm text-muted">({e.note})</span> : null}
            {readOnly ? null : (
              <Button variant="ghost" className="ms-auto px-3 py-1 text-sm" onClick={() => change((p) => ({ ...p, glossary: removeTerm(p.glossary, e.source, p.sourceLanguage) }), [])} aria-label={t("translate.glossary.remove", { term: e.source })}>
                <Icon name="trash" size={16} />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {readOnly ? null : (
        <div className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
          <input className={input} value={source} maxLength={120} onChange={(e) => setSource(e.target.value)} placeholder={t("translate.glossary.source")} aria-label={t("translate.glossary.source")} {...sourceAttrs(project)} data-term-source />
          <input className={input} value={target} maxLength={120} onChange={(e) => setTarget(e.target.value)} placeholder={t("translate.glossary.target")} aria-label={t("translate.glossary.target")} {...langAttrs(project.targetLanguage)} data-term-target />
          <input className={input} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={t("translate.glossary.note")} aria-label={t("translate.glossary.note")} dir="auto" />
          <Button onClick={add} disabled={!source.trim() || !target.trim()} data-term-add>
            <Icon name="plus" size={18} /> {t("translate.glossary.add")}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => saveBlob(new Blob([glossaryToTsv(project.glossary)], { type: "text/tab-separated-values" }), `${asciiFileName(project.title, "glossary")}.glossary.tsv`)} disabled={project.glossary.length === 0}>
          <Icon name="download" size={18} /> {t("translate.glossary.export")}
        </Button>
        {readOnly ? null : (
          <label className="cira-tile inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-4 py-2 font-bold">
            <Icon name="upload" size={18} /> {t("translate.glossary.import")}
            <input type="file" accept=".tsv,.txt,text/tab-separated-values,text/plain" className="sr-only" onChange={(e) => void importTsv(e.target.files?.[0])} />
          </label>
        )}
      </div>
      {report ? <p className="text-sm" role="status">{report}</p> : null}
      {project.words?.length ? (
        <div className="space-y-2" data-used-words>
          <h3 className="font-bold">{t("translate.words.title")}</h3>
          <p className="text-sm text-muted">{t("translate.words.hint")}</p>
          <ul className="flex flex-wrap gap-2">
            {project.words.map((w) => (
              <li key={w} className="flex items-center gap-1 rounded-xl bg-surface px-3 py-1">
                <span {...langAttrs(project.targetLanguage)}>{w}</span>
                {readOnly ? null : (
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => change((p) => ({ ...p, words: removeUsedWord(p.words, w, p.targetLanguage), updatedAt: new Date().toISOString() }), [])} aria-label={t("translate.words.remove", { word: w })}>
                    <Icon name="trash" size={14} />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
