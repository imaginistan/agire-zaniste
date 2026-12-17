/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * Finishing: the project file (for a second reader, another device, or safe keeping), a second
 * reader's file brought back in, and the export of approved work — as text or Markdown with the
 * credit lines, or into the school's own formats. A book or a lesson can be kept as a proposal:
 * it goes into the workshop's "My changes" like every other change a teacher keeps, and from there
 * to the school by the same reviewed path. Nothing here publishes anything by itself.
 */
import { resultLicence } from "@/engine/translation/licence";
import { project as school } from "@config/project";
import { itemCreditLines } from "@/content/attribution";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/art/icon";
import { contributionAuthor } from "@/components/studio/contrib/use-school";
import { sourceName } from "@/components/translate/lang";
import type { Change } from "@/components/translate/use-project";
import { Button } from "@/components/ui/primitives";
import { findLessonEntry } from "@/content/registry";
import type { Book } from "@/content/schema/book.schema";
import type { Lesson } from "@/content/schema/lesson.schema";
import { newContributionId } from "@/engine/contrib/build";
import { creditFor, projectProvenance, exportBook, exportGate, exportLesson, exportMessages, exportPlain, formatsFor, type ExportFormat, type Exported, type Gate } from "@/engine/translation/export";
import { mergeReview, parseProjectFile, projectFile, type TranslationProject } from "@/engine/translation/project";
import { translationContribution } from "@/engine/translation/publish";
import { teacherCollectiveName } from "@/i18n/project-text";
import { useLocale, useT } from "@/i18n/provider";
import { describeErrorLine } from "@/lib/errors";
import { keepContribution } from "@/lib/storage/contrib-store";
import { ensureTeacherIdentity, getSettings } from "@/lib/storage/progress-store";
import { asciiFileName, saveBlob } from "@/lib/storage/save-blob";

type ChangeFn = (fn: Change, chapters: number[] | "all") => void;

const slug = (s: string) =>
  s
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);

export function FinishPanel({ project, change, flush, books }: { project: TranslationProject; change: ChangeFn; flush: () => Promise<void>; books: Book[] }) {
  const t = useT();
  const locale = useLocale();
  const collective = teacherCollectiveName(t);
  const reading = !!project.reader;
  const translatedTitle = project.segments.filter((s) => s.unit === "title").map((s) => project.work[s.id]?.target ?? "").join(" ");
  const [id, setId] = useState(() => slug(translatedTitle) || slug(project.title) || "translation");
  const [result, setResult] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [kept, setKept] = useState(false);

  const taken = (candidate: string) =>
    project.sourceFormat === "book" ? books.some((b) => b.language === project.targetLanguage && b.id === candidate) : project.sourceFormat === "lesson" ? !!findLessonEntry(project.targetLanguage, candidate) : false;
  const idOk = /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) && !taken(id);

  const gateText = (gate: Gate) =>
    gate.ok ? "" : gate.reason === "unfinished" ? t("translate.finish.unfinished", { count: gate.count }) : gate.reason === "licence" ? t("translate.finish.licence") : t("translate.finish.format");

  // The translator, then the source's full record (every author, the source, the licence and its
  // address, the changes and the notices kept word for word), then the licence of this version.
  const schoolName = school.name;
  const today = () => new Date().toISOString().slice(0, 10);
  const creditLines = () => {
    const credit = creditFor(project, collective);
    const record = projectProvenance(project, schoolName, today());
    return [
      t("translate.credit.translatedBy", { name: credit.name }),
      ...(record
        ? ["", ...itemCreditLines(record, t), ""]
        : [t("translate.credit.from", { title: project.title, author: project.sourceCredit.trim() || t("translate.credit.unknownAuthor"), language: sourceName(project) })]),
      t("attribution.thisVersion", { licence: t(`attribution.licence.${resultLicence(project.sourceFormat)}`), name: credit.name }),
    ];
  };

  async function teacherId(): Promise<string | undefined> {
    const settings = await getSettings();
    if (settings.contribCollective || !project.translator.penName.trim()) return undefined;
    return (await ensureTeacherIdentity()).teacherId;
  }

  async function build(format: ExportFormat): Promise<Exported> {
    if (format === "text" || format === "markdown") return exportPlain(project, format, creditLines());
    if (format === "messages") return exportMessages(project);
    const options = { id, schoolName, credit: creditFor(project, collective, await teacherId()), today: today() };
    return format === "book" ? exportBook(project, options) : exportLesson(project, options);
  }

  async function download(format: ExportFormat) {
    const out = await build(format);
    if (!out.ok) return setResult({ kind: "error", text: out.gate ? gateText(out.gate) : (out.errors ?? []).slice(0, 3).map((e) => describeErrorLine(e, t)).join(" · ") });
    saveBlob(new Blob([out.text], { type: out.mime }), out.fileName);
    setResult({ kind: "ok", text: t("translate.finish.saved", { file: out.fileName }) });
  }

  async function keep() {
    const out = await build(project.sourceFormat === "book" ? "book" : "lesson");
    if (!out.ok || !out.value) return setResult({ kind: "error", text: out.ok ? t("translate.finish.format") : out.gate ? gateText(out.gate) : (out.errors ?? []).slice(0, 3).join(" · ") });
    const author = await contributionAuthor(t("studio.defaultTeacher"), collective);
    const pen = project.translator.penName.trim();
    const parsed = translationContribution(project, out.value as Book | Lesson, { id: newContributionId(), createdAt: new Date().toISOString().slice(0, 10), author: author.teacherId && pen ? { ...author, penName: pen } : author });
    if (!parsed.ok) return setResult({ kind: "error", text: parsed.errors.slice(0, 3).map((e) => describeErrorLine(e, t)).join(" · ") });
    await keepContribution(parsed.contribution);
    setKept(true);
    setResult(null);
  }

  async function saveFile() {
    await flush();
    saveBlob(new Blob([projectFile(project)], { type: "application/json" }), `${asciiFileName(project.title, "translation")}${reading ? ".read" : ""}.agir-translation.json`);
    setResult({ kind: "ok", text: t(reading ? "translate.finish.savedForTranslator" : "translate.finish.savedProject") });
  }

  async function mergeFile(file: File | undefined) {
    if (!file) return;
    const parsed = parseProjectFile(await file.text());
    if (!parsed.ok) return setResult({ kind: "error", text: t("translate.file.broken", { detail: parsed.errors.slice(0, 2).join(" · ") }) });
    const merged = mergeReview(project, parsed.project, new Date().toISOString());
    change(() => merged.project, "all");
    setResult({ kind: "ok", text: t("translate.finish.merged", { reviewed: merged.reviewed, comments: merged.comments }) });
  }

  const formats = formatsFor(project);
  return (
    <section className="cira-card space-y-4 rounded-card p-4" data-finish-panel>
      <h2 className="text-xl font-bold">{t("translate.finish.title")}</h2>

      <div className="space-y-2">
        <h3 className="font-bold">{t("translate.finish.fileTitle")}</h3>
        <p className="text-sm text-muted">{t(reading ? "translate.finish.fileHintReader" : "translate.finish.fileHint")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void saveFile()} data-save-project>
            <Icon name="download" size={18} /> {t(reading ? "translate.finish.saveForTranslator" : "translate.finish.saveProject")}
          </Button>
          {reading ? null : (
            <label className="cira-tile inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-4 py-2 font-bold">
              <Icon name="upload" size={18} /> {t("translate.finish.merge")}
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void mergeFile(e.target.files?.[0])} data-merge-file />
            </label>
          )}
        </div>
      </div>

      {reading ? null : (
        <div className="space-y-2">
          <h3 className="font-bold">{t("translate.finish.exportTitle")}</h3>
          <p className="text-sm text-muted">{t("translate.finish.exportHint")}</p>
          {(() => {
            const gate = exportGate(project, formats[0]);
            return gate.ok ? null : <p className="text-sm font-bold" data-export-gate={gate.reason}>{gateText(gate)}</p>;
          })()}
          {formats.includes("book") || formats.includes("lesson") ? (
            <label className="block max-w-md space-y-1 text-sm font-bold">
              <span>{t("translate.finish.id")}</span>
              <input className="w-full rounded-xl border border-border bg-surface px-3 py-2" value={id} maxLength={64} onChange={(e) => setId(e.target.value.toLowerCase())} dir="ltr" />
              {idOk ? null : <span className="block font-normal text-danger-ink">{t("translate.finish.idBad")}</span>}
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {formats.map((f) => (
              <Button key={f} variant="ghost" onClick={() => void download(f)} disabled={!exportGate(project, f).ok || ((f === "book" || f === "lesson") && !idOk)} data-export={f}>
                <Icon name="download" size={18} /> {t(`translate.finish.as.${f}`)}
              </Button>
            ))}
          </div>
          {formats.includes("book") || formats.includes("lesson") ? (
            <div className="space-y-2 rounded-xl border border-border p-3">
              <p className="text-sm">{t("translate.finish.proposeHint")}</p>
              {kept ? (
                <p className="text-sm" role="status" data-kept>
                  <Icon name="check" size={18} /> {t("translate.finish.kept")}{" "}
                  <Link href={`/${locale}/studio`} className="font-bold underline">
                    {t("translate.finish.toMyChanges")}
                  </Link>
                </p>
              ) : (
                <Button onClick={() => void keep()} disabled={!exportGate(project, formats[0]).ok || !idOk} data-propose>
                  <Icon name="bookmark" size={18} /> {t("translate.finish.propose")}
                </Button>
              )}
            </div>
          ) : null}
        </div>
      )}
      {result ? (
        <p role="status" className={`text-sm ${result.kind === "error" ? "text-danger-ink" : ""}`}>
          {result.text}
        </p>
      ) : null}
    </section>
  );
}
