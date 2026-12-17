/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The start screen: the translations on this device, a new translation (paste a text, pick a book
 * or lesson from the library, or open a file; choose the languages and the source's licence; a pen
 * name if wanted), and opening a project file (a copy to read as the second reader, or a copy of
 * one's own work from another device).
 */
import { externalProblems } from "@/engine/translation/export";
import type { PublicDomainBasis } from "@/content/schema/provenance.schema";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/art/icon";
import { shippedLesson } from "@/components/studio/contrib/use-school";
import { UNDETERMINED, sourceName, targetName } from "@/components/translate/lang";
import { Button, Card } from "@/components/ui/primitives";
import { languages, listLessons } from "@/content/registry";
import type { Book } from "@/content/schema/book.schema";
import { LANGUAGE_CODE_PATTERN } from "@/content/schema/lesson.schema";
import { INTERFACE_LICENCE, REFUSED_SOURCE_LICENCES, SOURCE_LICENCES, isSourceLicence } from "@/content/schema/source-licences";
import { sourceLicenceGate } from "@/engine/translation/licence";
import { createProject, fillFromMemory, newProjectId, parseProjectFile, SOURCE_URL, type SourceDirection, type SourceRef, type TranslationProject } from "@/engine/translation/project";
import { fromBook, fromFile, fromLesson, fromText, type SourceResult } from "@/engine/translation/source";
import { useT } from "@/i18n/provider";
import { deleteProject, listProjects, saveProject, type ProjectSummary } from "@/lib/storage/translation-store";

type SourceKind = "paste" | "library" | "file";
const OTHER = "other";
const LICENCE_CHOICES = [...SOURCE_LICENCES, ...Object.keys(REFUSED_SOURCE_LICENCES)];

const inputClass = "w-full rounded-xl border border-border bg-surface px-3 py-2";
const labelClass = "block space-y-1 text-sm font-bold";

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className={labelClass}>
      <span>{label}</span>
      {children}
      {hint ? <span className="block font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

/** The list of translations on this device. */
function ProjectList({ projects, onOpen, onDelete }: { projects: ProjectSummary[]; onOpen: (id: string) => void; onDelete: (id: string) => void }) {
  const t = useT();
  const [confirm, setConfirm] = useState<string | null>(null);
  if (projects.length === 0) return <p className="text-muted">{t("translate.start.none")}</p>;
  return (
    <ul className="space-y-2" data-project-list>
      {projects.map((p) => (
        <li key={p.id} className="cira-card flex flex-wrap items-center justify-between gap-3 rounded-card p-3" data-project={p.id}>
          <div className="min-w-0">
            <p className="font-bold">{p.title || t("translate.untitled")}</p>
            <p className="text-sm text-muted">
              {t("translate.start.languages", { from: sourceName({ sourceLanguage: p.sourceLanguage, sourceLabel: p.sourceLabel ?? "" }), to: targetName(p) })} · {t("translate.progress.approved", { done: p.done, total: p.total })}
              {p.reading ? ` · ${t("translate.reader.badge")}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => onOpen(p.id)}>
              <Icon name="edit" size={18} /> {t("translate.start.open")}
            </Button>
            {confirm === p.id ? (
              <Button variant="danger" onClick={() => onDelete(p.id)}>
                <Icon name="trash" size={18} /> {t("translate.start.deleteConfirm")}
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setConfirm(p.id)} aria-label={t("translate.start.delete")}>
                <Icon name="trash" size={18} />
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A project file someone handed over: read it as the second reader, or keep a copy as one's own. */
function OpenProjectFile({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useT();
  const [file, setFile] = useState<TranslationProject | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [reader, setReader] = useState("");

  async function read(input: File | undefined) {
    if (!input) return;
    const parsed = parseProjectFile(await input.text());
    if (!parsed.ok) {
      setFile(null);
      setErrors(parsed.errors);
      return;
    }
    setErrors(null);
    setFile(parsed.project);
  }

  async function keep(asReader: boolean) {
    if (!file) return;
    const now = new Date().toISOString();
    const copy: TranslationProject = { ...file, id: newProjectId(), updatedAt: now, ...(asReader ? { reader: { penName: reader.trim().slice(0, 80) } } : {}) };
    if (!asReader) delete copy.reader;
    await saveProject(copy);
    onOpen(copy.id);
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t("translate.file.title")}</h2>
      <p className="text-sm text-muted">{t("translate.file.hint")}</p>
      <input type="file" accept=".json,application/json" data-open-project onChange={(e) => void read(e.target.files?.[0])} className="text-sm" aria-label={t("translate.file.title")} />
      {errors ? <p className="text-sm text-danger-ink">{t("translate.file.broken", { detail: errors.slice(0, 2).join(" · ") })}</p> : null}
      {file ? (
        <div className="space-y-3" data-project-file>
          <p>
            <strong>{file.title || t("translate.untitled")}</strong> · {t("translate.start.languages", { from: sourceName(file), to: targetName(file) })} ·{" "}
            {t("translate.file.by", { name: file.translator.penName || t("translate.credit.collective") })}
          </p>
          <Field label={t("translate.reader.penName")} hint={t("translate.penNameHint")}>
            <input className={inputClass} value={reader} maxLength={80} onChange={(e) => setReader(e.target.value)} data-reader-name />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void keep(true)} data-read-as-reader>
              <Icon name="check" size={18} /> {t("translate.file.asReader")}
            </Button>
            <Button variant="ghost" onClick={() => void keep(false)}>
              <Icon name="download" size={18} /> {t("translate.file.asMine")}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** A new translation. */
function NewTranslation({ books, onOpen }: { books: Book[]; onOpen: (id: string) => void }) {
  const t = useT();
  const [kind, setKind] = useState<SourceKind>("paste");
  const [text, setText] = useState("");
  const [markdown, setMarkdown] = useState(false);
  const [pick, setPick] = useState("");
  const [picked, setPicked] = useState<SourceResult | null>(null);
  const [fileResult, setFileResult] = useState<{ name: string; result: SourceResult } | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [url, setUrl] = useState("");
  const [from, setFrom] = useState("tr");
  const [otherLabel, setOtherLabel] = useState("");
  const [otherCode, setOtherCode] = useState("");
  const [otherDir, setOtherDir] = useState<SourceDirection>("ltr");
  const [to, setTo] = useState("ku-kurmanji");
  const [licence, setLicence] = useState("");
  const [penName, setPenName] = useState("");
  const [pdBasis, setPdBasis] = useState<"author-died" | "statement">("author-died");
  const [deathYear, setDeathYear] = useState("");
  const [statementUrl, setStatementUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lessonEntries = languages.flatMap((l) => listLessons(l.code).map((e) => ({ ...e, languageName: l.name })));

  async function choose(value: string) {
    setPick(value);
    setPicked(null);
    const [type, language, a] = value.split("|");
    let result: SourceResult | null = null;
    if (type === "book") {
      const book = books.find((x) => x.language === language && x.id === a);
      if (book) result = fromBook(book);
    } else if (type === "lesson") {
      const lesson = await shippedLesson(language, a);
      result = lesson ? fromLesson(lesson) : { ok: false, problem: "not-a-source" };
    }
    if (!result) return;
    setPicked(result);
    if (result.ok) {
      setTitle(result.title);
      setAuthor(result.author ?? "");
      if (result.language) setFrom(result.language);
      setLicence("CC-BY-SA-4.0");
    }
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    const result = fromFile(file.name, await file.text());
    setFileResult({ name: file.name, result });
    if (result.ok) {
      setTitle(result.title);
      if (result.author) setAuthor(result.author);
      if (result.language) setFrom(result.language);
      if (result.format === "book" || result.format === "lesson") setLicence("CC-BY-SA-4.0");
    }
  }

  const source: SourceResult | null = kind === "paste" ? (text.trim() ? fromText(text, markdown, title) : null) : kind === "library" ? picked : (fileResult?.result ?? null);
  const format = source?.ok ? source.format : "text";
  const gate = licence ? sourceLicenceGate(licence, format) : null;
  const sourceCode = from === OTHER ? (LANGUAGE_CODE_PATTERN.test(otherCode.trim().toLowerCase()) ? otherCode.trim().toLowerCase() : UNDETERMINED) : from;
  const sameLanguage = sourceCode === to;
  const urlOk = url.trim() === "" || SOURCE_URL.test(url.trim());
  // A pasted or opened text comes from outside the school: its record must meet its licence's and its
  // source's rules before work starts (a library book or lesson brings its own record along).
  const external = kind !== "library" && (format === "text" || format === "markdown");
  const publicDomain: PublicDomainBasis | undefined =
    licence !== "public-domain"
      ? undefined
      : pdBasis === "author-died"
        ? /^\d{3,4}$/.test(deathYear.trim())
          ? { basis: "author-died", jurisdiction: "EU", deathYear: Number(deathYear.trim()) }
          : undefined
        : SOURCE_URL.test(statementUrl.trim())
          ? { basis: "statement", statementUrl: statementUrl.trim() }
          : undefined;
  const notices = notice.trim() ? [notice.trim()] : [];
  const recordProblems =
    external && gate?.ok && isSourceLicence(gate.licence)
      ? externalProblems({ title: title || (source?.ok ? source.title : ""), credit: author, url: urlOk ? url.trim() : "", licence: gate.licence, language: from, publicDomain, notices, retrieved: new Date().toISOString() }, new Date().getUTCFullYear())
      : [];
  const ready = !!source?.ok && !!gate?.ok && !sameLanguage && urlOk && recordProblems.length === 0 && (from !== OTHER || otherLabel.trim().length > 0) && !busy;
  const licences = format === "messages" ? [...LICENCE_CHOICES, INTERFACE_LICENCE] : LICENCE_CHOICES;

  async function start() {
    if (!source?.ok || !gate?.ok) return;
    setBusy(true);
    setProblem(null);
    try {
      const now = new Date().toISOString();
      const [, , a] = pick.split("|");
      const sourceRef: SourceRef =
        kind === "paste" ? { kind: "paste" } : kind === "file" ? { kind: "file", fileName: fileResult?.name.slice(0, 200) } : source.format === "book" ? { kind: "book", id: a } : { kind: "lesson", id: a };
      const created = createProject({
        id: newProjectId(),
        title: title.trim() || source.title || t("translate.untitled"),
        sourceLanguage: sourceCode,
        sourceLabel: from === OTHER ? otherLabel : "",
        sourceDir: from === OTHER ? otherDir : undefined,
        targetLanguage: to,
        sourceFormat: source.format,
        sourceRef,
        licence: gate.licence,
        sourceCredit: author,
        sourceUrl: url,
        ...(external && publicDomain ? { publicDomain } : {}),
        ...(external && notices.length ? { notices } : {}),
        penName,
        now,
        segmented: source.segmented,
        original: source.original,
      });
      const project = fillFromMemory(created, now).project;
      await saveProject(project);
      onOpen(project.id);
    } catch {
      setProblem(t("translate.start.saveFailed"));
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-xl font-bold">{t("translate.start.new")}</h2>
      <div role="tablist" className="flex flex-wrap gap-2">
        {(["paste", "library", "file"] as const).map((k) => (
          <Button key={k} role="tab" aria-selected={kind === k} variant={kind === k ? "primary" : "ghost"} onClick={() => setKind(k)} data-source-kind={k}>
            {t(`translate.source.${k}`)}
          </Button>
        ))}
      </div>

      {kind === "paste" ? (
        <div className="space-y-2">
          <Field label={t("translate.source.pasteLabel")}>
            <textarea className={`${inputClass} min-h-40`} value={text} onChange={(e) => setText(e.target.value)} data-source-text dir="auto" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={markdown} onChange={(e) => setMarkdown(e.target.checked)} data-source-markdown /> {t("translate.source.markdown")}
          </label>
        </div>
      ) : null}

      {kind === "library" ? (
        <Field label={t("translate.source.libraryLabel")}>
          <select className={inputClass} value={pick} onChange={(e) => void choose(e.target.value)} data-source-pick>
            <option value="">{t("translate.source.choose")}</option>
            <optgroup label={t("translate.source.books")}>
              {books.map((b) => (
                <option key={`${b.language}/${b.id}`} value={`book|${b.language}|${b.id}`}>
                  {b.title} ({languages.find((l) => l.code === b.language)?.name ?? b.language})
                </option>
              ))}
            </optgroup>
            <optgroup label={t("translate.source.lessons")}>
              {lessonEntries.map((e) => (
                <option key={`${e.language}/${e.id}`} value={`lesson|${e.language}|${e.id}`}>
                  {e.title} ({e.languageName}, {t(`level.${e.level}`)})
                </option>
              ))}
            </optgroup>
          </select>
        </Field>
      ) : null}

      {kind === "file" ? (
        <Field label={t("translate.source.fileLabel")} hint={t("translate.source.fileHint")}>
          <input type="file" accept=".txt,.md,.markdown,.json,text/plain,text/markdown,application/json" onChange={(e) => void openFile(e.target.files?.[0])} data-source-file className="text-sm" />
        </Field>
      ) : null}

      {source && !source.ok ? <p className="text-sm text-danger-ink" data-source-problem>{t(`translate.source.problem.${source.problem}`)}</p> : null}
      {source?.ok ? <p className="text-sm text-muted">{t("translate.source.segments", { count: source.segmented.segments.length, parts: source.segmented.chapters.length })}</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={t("translate.meta.title")}>
          <input className={inputClass} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} data-meta-title dir="auto" />
        </Field>
        <Field label={t("translate.meta.author")}>
          <input className={inputClass} value={author} maxLength={120} onChange={(e) => setAuthor(e.target.value)} dir="auto" data-meta-author />
        </Field>
        <Field label={t("translate.meta.url")} hint={urlOk ? undefined : t("translate.meta.urlBad")}>
          <input className={inputClass} value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} inputMode="url" dir="ltr" data-meta-url />
        </Field>
        <Field label={t("translate.penName")} hint={t("translate.penNameHint")}>
          <input className={inputClass} value={penName} maxLength={80} onChange={(e) => setPenName(e.target.value)} data-pen-name dir="auto" />
        </Field>
        <Field label={t("translate.meta.from")}>
          <select className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} data-from>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
            <option value={OTHER}>{t("translate.meta.otherLanguage")}</option>
          </select>
        </Field>
        <Field label={t("translate.meta.to")}>
          <select className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} data-to>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {from === OTHER ? (
        <div className="grid gap-3 rounded-card border border-border p-3 md:grid-cols-3" data-other-language>
          <Field label={t("translate.meta.otherName")}>
            <input className={inputClass} value={otherLabel} maxLength={60} onChange={(e) => setOtherLabel(e.target.value)} dir="auto" data-other-name />
          </Field>
          <Field label={t("translate.meta.otherCode")} hint={t("translate.meta.otherCodeHint")}>
            <input className={inputClass} value={otherCode} maxLength={32} onChange={(e) => setOtherCode(e.target.value)} dir="ltr" />
          </Field>
          <fieldset className="space-y-1 text-sm">
            <legend className="font-bold">{t("translate.meta.direction")}</legend>
            {(["ltr", "rtl"] as const).map((d) => (
              <label key={d} className="flex items-center gap-2">
                <input type="radio" name="source-dir" checked={otherDir === d} onChange={() => setOtherDir(d)} /> {t(`translate.meta.dir.${d}`)}
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}
      {sameLanguage ? <p className="text-sm text-danger-ink">{t("translate.meta.sameLanguage")}</p> : null}

      <Field label={t("translate.licence.label")} hint={t("translate.licence.hint")}>
        <select className={inputClass} value={licence} onChange={(e) => setLicence(e.target.value)} data-licence>
          <option value="">{t("translate.licence.choose")}</option>
          {licences.map((l) => (
            <option key={l} value={l}>
              {t(`translate.licence.name.${l}`)}
            </option>
          ))}
        </select>
      </Field>
      {gate && !gate.ok ? (
        <p role="alert" className="rounded-card border border-danger-ink p-3 text-sm" data-licence-refused={gate.reason}>
          {t(`translate.licence.refused.${gate.reason}`)}
        </p>
      ) : null}
      {gate?.ok ? <p className="text-sm text-muted">{t("translate.licence.result")}</p> : null}

      {external && licence === "public-domain" ? (
        <fieldset className="space-y-2 rounded-card border border-border p-3 text-sm" data-public-domain>
          <legend className="font-bold">{t("translate.meta.pd.legend")}</legend>
          <label className="flex flex-wrap items-center gap-2">
            <input type="radio" name="pd-basis" checked={pdBasis === "author-died"} onChange={() => setPdBasis("author-died")} /> {t("translate.meta.pd.died")}
            <input className={`${inputClass} w-28`} value={deathYear} inputMode="numeric" maxLength={4} onChange={(e) => setDeathYear(e.target.value)} disabled={pdBasis !== "author-died"} aria-label={t("translate.meta.pd.died")} data-death-year dir="ltr" />
          </label>
          <label className="flex flex-wrap items-center gap-2">
            <input type="radio" name="pd-basis" checked={pdBasis === "statement"} onChange={() => setPdBasis("statement")} /> {t("translate.meta.pd.statement")}
            <input className={inputClass} value={statementUrl} maxLength={500} inputMode="url" onChange={(e) => setStatementUrl(e.target.value)} disabled={pdBasis !== "statement"} aria-label={t("translate.meta.pd.statement")} dir="ltr" />
          </label>
          <span className="block text-muted">{t("translate.meta.pd.hint")}</span>
        </fieldset>
      ) : null}
      {external && gate?.ok ? (
        <Field label={t("translate.meta.notice")} hint={t("translate.meta.noticeHint")}>
          <textarea className={`${inputClass} min-h-16`} value={notice} maxLength={1000} onChange={(e) => setNotice(e.target.value)} dir="auto" data-notice />
        </Field>
      ) : null}
      {recordProblems.length > 0 ? (
        <div className="rounded-card border border-danger-ink p-3 text-sm" data-record-problems>
          <p className="font-bold">{t("translate.meta.needs")}</p>
          <ul className="list-disc ps-5">
            {[...new Set(recordProblems.map((p) => p.code))].map((code) => (
              <li key={code}>{t(`attribution.problem.${code}`)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <Button onClick={() => void start()} disabled={!ready} data-start>
        <Icon name="forward" size={20} /> {t("translate.start.begin")}
      </Button>
      {problem ? <p className="text-sm text-danger-ink">{problem}</p> : null}
    </Card>
  );
}

export function StartScreen({ books, onOpen }: { books: Book[]; onOpen: (id: string | null) => void }) {
  const t = useT();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);

  useEffect(() => {
    let active = true;
    listProjects()
      .then((p) => active && setProjects(p))
      .catch(() => active && setProjects([]));
    return () => {
      active = false;
    };
  }, []);

  async function remove(id: string) {
    await deleteProject(id);
    setProjects(await listProjects());
  }

  return (
    <div className="space-y-6" data-translate-start>
      <p className="max-w-prose">{t("translate.intro")}</p>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">{t("translate.start.mine")}</h2>
        {projects ? <ProjectList projects={projects} onOpen={onOpen} onDelete={(id) => void remove(id)} /> : null}
      </section>
      <NewTranslation books={books} onOpen={onOpen} />
      <OpenProjectFile onOpen={onOpen} />
    </div>
  );
}
