/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Export of finished work: back into the school's own formats (a library book, a lesson, an
 * interface message file) and as plain text or Markdown.
 *
 * Two gates, both before anything is written:
 *  1. every segment is approved by the translator (nothing leaves as a draft);
 *  2. the licence of the source allows a translation to be shared under CC BY-SA 4.0 (licence.ts,
 *     the one list in src/content/schema/source-licences.ts); an interface message file of this app
 *     is AGPL-3.0-or-later like the rest of the code and may be exported as a message file only.
 *
 * Every export carries the translator's credit (their pen name, or the teacher collective when they
 * gave none) and the source's full record in the one provenance model
 * (src/content/schema/provenance.schema.ts): `provenance` in books and lessons, credit lines in
 * text and Markdown. A book or lesson that was itself translated passes its whole record on (every
 * earlier author and translator stays credited); a work of this school is recorded as an internal
 * source; a pasted or opened text is recorded from what the translator entered at the start. Pure.
 */
import { bookSchema, type Book } from "@/content/schema/book.schema";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import { CHANGES, provenanceOf, provenanceProblems, type Change, type ItemProvenance, type ProvenanceProblem, type PublicDomainBasis, type WorkProvenance } from "@/content/schema/provenance.schema";
import { isSourceLicence, type SourceLicence } from "@/content/schema/source-licences";
import { sourceLicenceGate } from "@/engine/translation/licence";
import type { TranslationProject } from "@/engine/translation/project";
import { rebuildText, unitTexts } from "@/engine/translation/segment";
import { countWork, isDone, workStatus } from "@/engine/translation/state";

export const EXPORT_FORMATS = ["text", "markdown", "book", "lesson", "messages"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export type Gate =
  | { ok: true }
  | { ok: false; reason: "unfinished"; count: number }
  | { ok: false; reason: "licence"; licence: string }
  | { ok: false; reason: "format"; format: ExportFormat };

/** Which formats this project can be exported to at all. */
export function formatsFor(project: TranslationProject): ExportFormat[] {
  if (project.sourceFormat === "book") return ["book", "text", "markdown"];
  if (project.sourceFormat === "lesson") return ["lesson", "text", "markdown"];
  if (project.sourceFormat === "messages") return ["messages"];
  return ["text", "markdown"];
}

export function exportGate(project: TranslationProject, format: ExportFormat): Gate {
  if (!formatsFor(project).includes(format)) return { ok: false, reason: "format", format };
  const licence = sourceLicenceGate(project.licence, project.sourceFormat);
  if (!licence.ok) return { ok: false, reason: "licence", licence: project.licence };
  const unfinished = project.segments.filter((s) => !isDone(project.work[s.id]?.status ?? "empty")).length;
  if (unfinished > 0) return { ok: false, reason: "unfinished", count: unfinished };
  return { ok: true };
}

/** Who is credited for the translation. */
export interface Credit {
  /** The translator's pen name, or the teacher collective's name when they gave none. */
  name: string;
  attribution: "pseudonym" | "collective";
  teacherId?: string;
}

export function creditFor(project: TranslationProject, collectiveName: string, teacherId?: string): Credit {
  const pen = project.translator.penName.trim();
  return pen ? { name: pen, attribution: "pseudonym", ...(teacherId ? { teacherId } : {}) } : { name: collectiveName, attribution: "collective" };
}

/** The English provenance line kept in content metadata (contributor.role, at most 120 characters). */
export function provenance(project: TranslationProject): string {
  const by = project.sourceCredit.trim() ? ` by ${project.sourceCredit.trim()}` : "";
  return `Translation from ${project.sourceLabel.trim() || project.sourceLanguage} of "${project.title}"${by}, ${project.licence}`.slice(0, 120);
}

/** What the translator says about a pasted or opened text at the start (the source is outside the school). */
export interface ExternalSource {
  title: string;
  /** The author as the source credits them ("" when none). */
  credit: string;
  url: string;
  licence: SourceLicence;
  /** A code or the name of the source language. */
  language: string;
  publicDomain?: PublicDomainBasis;
  notices?: string[];
  /** YYYY-MM-DD: the day the translation was started from the source. */
  retrieved: string;
}

const hostName = (url: string): string | null => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

/** A pasted or opened text as a provenance record. */
export function externalRecord(source: ExternalSource): WorkProvenance {
  const credit = source.credit.trim();
  const notices = (source.notices ?? []).map((n) => n.trim()).filter(Boolean);
  return {
    title: source.title.trim() || "—",
    creators: credit ? [{ name: credit, role: "author" }] : [],
    source: { name: (source.url && hostName(source.url)) || source.title.trim() || "—", ...(source.url ? { url: source.url } : {}) },
    licence: source.licence,
    retrieved: source.retrieved.slice(0, 10),
    changes: ["translated"],
    language: source.language.slice(0, 60),
    ...(notices.length ? { notices } : {}),
    ...(source.publicDomain ? { publicDomain: source.publicDomain } : {}),
  };
}

/** What still keeps a pasted or opened text from being translated here (the start screen lists them). */
export function externalProblems(source: ExternalSource, year: number): ProvenanceProblem[] {
  return provenanceProblems(externalRecord(source), { year, resultLicence: "CC-BY-SA-4.0" });
}

const withChange = (changes: readonly Change[], change: Change): Change[] => CHANGES.filter((c) => c !== "unchanged" && (changes.includes(c) || c === change));

/** The source book or lesson of the project, when it is one. */
function originalItem(project: TranslationProject): { type: "book"; item: Book } | { type: "lesson"; item: Lesson } | null {
  if (project.sourceFormat === "book") {
    const book = bookSchema.safeParse(project.original);
    return book.success ? { type: "book", item: book.data } : null;
  }
  if (project.sourceFormat === "lesson") {
    const lesson = parseLesson(project.original);
    return lesson.ok ? { type: "lesson", item: lesson.lesson } : null;
  }
  return null;
}

/**
 * The record an exported book or lesson (or a text export's credit lines) carries:
 *  - the source was itself from elsewhere (it has a record): that record, with the source's
 *    translator or adapter added and "translated" among the changes, and its parts kept;
 *  - the source is a work of this school: an internal record (title, author, language, licence);
 *  - a pasted or opened text: the record the translator entered at the start.
 * Undefined for an interface message file.
 */
export function projectProvenance(project: TranslationProject, schoolName: string, today: string): ItemProvenance | undefined {
  if (project.sourceFormat === "messages") return undefined;
  const found = originalItem(project);
  if (found) {
    const original = found.item;
    const carried = provenanceOf(original);
    const contributor = { name: original.contributor.name, ...(original.contributor.attribution === "pseudonym" ? { penName: true } : {}) };
    const parts = carried?.parts?.length ? { parts: carried.parts } : {};
    if (carried?.work) {
      const w = carried.work;
      const known = w.creators.some((c) => c.name === contributor.name);
      const role = w.changes.includes("translated") ? "translator" : "adapter";
      return { work: { ...w, creators: known ? w.creators : [...w.creators, { ...contributor, role }], changes: withChange(w.changes, "translated") }, ...parts };
    }
    return {
      work: {
        title: original.title,
        creators: [{ ...contributor, role: "author" }],
        source: { name: schoolName, internal: { kind: found.type, language: original.language, id: original.id } },
        licence: original.license,
        retrieved: today,
        changes: ["translated"],
        language: original.language,
      },
      ...parts,
    };
  }
  if (!isSourceLicence(project.licence)) return undefined;
  return {
    work: externalRecord({
      title: project.title,
      credit: project.sourceCredit,
      url: project.sourceUrl,
      licence: project.licence,
      language: project.sourceLabel.trim() || project.sourceLanguage,
      publicDomain: project.publicDomain,
      notices: project.notices,
      retrieved: project.createdAt,
    }),
  };
}

/** The translated text of every unit (paragraph or field). */
function translatedUnits(project: TranslationProject): Map<string, string> {
  const units = unitTexts(project.segments, (s) => project.work[s.id]?.target.trim() ?? "");
  for (const [k, v] of units) units.set(k, v.trimEnd());
  return units;
}

export type Exported = { ok: true; fileName: string; mime: string; text: string; value?: Book | Lesson | Record<string, string> } | { ok: false; gate?: Gate; errors?: string[] };

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "translation";

/**
 * Plain text or Markdown, in the shape of the source, followed by the credit lines the screen
 * wrote in the interface language (translator, source and its author, licence).
 */
export function exportPlain(project: TranslationProject, format: "text" | "markdown", creditLines: readonly string[]): Exported {
  const gate = exportGate(project, format);
  if (!gate.ok) return { ok: false, gate };
  const units = translatedUnits(project);
  const structured = project.sourceFormat === "book" || project.sourceFormat === "lesson";
  const body = structured ? project.skeleton.map((b) => units.get(b.unit ?? "") ?? "").filter(Boolean).join("\n\n") + "\n" : rebuildText(project.skeleton, units);
  const footer = format === "markdown" ? `\n---\n\n${creditLines.map((l) => `_${l.replace(/[_*]/g, "\\$&")}_`).join("  \n")}\n` : `\n\n${creditLines.join("\n")}\n`;
  const name = `${slug(project.title)}.${project.targetLanguage}.${format === "markdown" ? "md" : "txt"}`;
  return { ok: true, fileName: name, mime: format === "markdown" ? "text/markdown" : "text/plain", text: body.trimEnd() + "\n" + footer };
}

export interface ContentExportOptions {
  /** The id the new book or lesson gets (free in the target language: the caller checks). */
  id: string;
  /** The school's name (config/project.ts), for a source that is one of its own works. */
  schoolName: string;
  credit: Credit;
  /** YYYY-MM-DD */
  today: string;
}

/** The record for an exported item; the source's own `provenance` / `adaptedFrom` never pass through unmapped. */
function withRecord(project: TranslationProject, options: ContentExportOptions): { provenance?: ItemProvenance } {
  const record = projectProvenance(project, options.schoolName, options.today);
  return record ? { provenance: record } : {};
}

/** The translation as a library book in the target language. */
export function exportBook(project: TranslationProject, options: ContentExportOptions): Exported {
  const gate = exportGate(project, "book");
  if (!gate.ok) return { ok: false, gate };
  const source = bookSchema.safeParse(project.original);
  if (!source.success) return { ok: false, errors: ["original: the source book is missing or damaged"] };
  const units = translatedUnits(project);
  const at = (unit: string, fallback: string) => units.get(unit) ?? fallback;
  const status = workStatus(countWork(project.segments.map((s) => s.id), project.work));
  const { adaptedFrom: _oldBook, provenance: _ownBook, ...sourceBook } = source.data;
  void _oldBook;
  void _ownBook;
  const book: Book = {
    ...sourceBook,
    id: options.id,
    language: project.targetLanguage,
    title: at("title", source.data.title),
    description: at("description", source.data.description),
    contributor: { name: options.credit.name, attribution: options.credit.attribution, role: provenance(project), ...(options.credit.teacherId ? { teacherId: options.credit.teacherId } : {}) },
    ...withRecord(project, options),
    license: "CC-BY-SA-4.0",
    version: 1,
    createdAt: options.today,
    needsReview: status !== "reviewed",
    pages: source.data.pages.map((page, p) => {
      const { audioUrl: _audio, ...rest } = page;
      void _audio;
      return {
        ...rest,
        panels: page.panels.map((panel, q) => ({
          ...panel,
          text: at(`pages.${p}.panels.${q}.text`, panel.text),
          ...(panel.speaker !== undefined ? { speaker: at(`pages.${p}.panels.${q}.speaker`, panel.speaker) } : {}),
        })),
      };
    }),
  };
  const checked = bookSchema.safeParse(book);
  if (!checked.success) return { ok: false, errors: checked.error.issues.slice(0, 8).map((i) => `${i.path.join(".")}: ${i.message}`) };
  return { ok: true, fileName: `${options.id}.json`, mime: "application/json", text: JSON.stringify(checked.data, null, 2) + "\n", value: checked.data };
}

/** The translation as a lesson in the target language. Recordings and the source's translation layer are left out. */
export function exportLesson(project: TranslationProject, options: ContentExportOptions): Exported {
  const gate = exportGate(project, "lesson");
  if (!gate.ok) return { ok: false, gate };
  const source = parseLesson(project.original);
  if (!source.ok) return { ok: false, errors: ["original: the source lesson is missing or damaged"] };
  const lesson = source.lesson;
  const units = translatedUnits(project);
  const at = (unit: string, fallback: string | undefined) => (fallback?.trim() ? (units.get(unit) ?? fallback) : fallback);
  const silent = <T extends { audioUrl?: string | null; audioData?: string | null }>(m: T): T => {
    const { audioData: _data, ...rest } = m;
    void _data;
    return { ...rest, audioUrl: null } as T;
  };
  const status = workStatus(countWork(project.segments.map((s) => s.id), project.work));
  const { translations: _layer, scriptOverrides: _overrides, adaptedFrom: _oldLesson, provenance: _ownLesson, ...base } = lesson;
  void _layer;
  void _overrides;
  void _oldLesson;
  void _ownLesson;
  const next: Lesson = {
    ...base,
    id: options.id,
    language: project.targetLanguage,
    title: at("title", lesson.title) ?? lesson.title,
    description: at("description", lesson.description) ?? lesson.description,
    contributor: { name: options.credit.name, attribution: options.credit.attribution, role: provenance(project), ...(options.credit.teacherId ? { teacherId: options.credit.teacherId } : {}) },
    ...withRecord(project, options),
    license: "CC-BY-SA-4.0",
    version: 1,
    createdAt: options.today,
    needsReview: status !== "reviewed",
    groups: lesson.groups?.map((g) => ({ ...g, label: at(`groups.${g.id}.label`, g.label) ?? g.label })),
    items: lesson.items.map((card) => {
      const c = `items.${card.id}`;
      return {
        ...card,
        prompt: silent({ ...card.prompt, text: at(`${c}.prompt`, card.prompt.text) }),
        ...(card.match ? { match: silent({ ...card.match, text: at(`${c}.match`, card.match.text) }) } : {}),
        ...(card.options ? { options: card.options.map((o) => silent({ ...o, text: at(`${c}.options.${o.id}`, o.text) })) } : {}),
        ...(card.storyPages ? { storyPages: card.storyPages.map((page, k) => silent({ ...page, text: at(`${c}.storyPages.${k}`, page.text) ?? page.text })) } : {}),
        ...(card.hint !== undefined ? { hint: at(`${c}.hint`, card.hint) } : {}),
        ...(card.explanation !== undefined ? { explanation: at(`${c}.explanation`, card.explanation) } : {}),
      };
    }),
  };
  const checked = parseLesson(next);
  if (!checked.ok) return { ok: false, errors: checked.errors.slice(0, 8) };
  return { ok: true, fileName: `${options.id}.json`, mime: "application/json", text: JSON.stringify(checked.lesson, null, 2) + "\n", value: checked.lesson };
}

/** An interface message file in the target language (same keys, the translated texts). */
export function exportMessages(project: TranslationProject): Exported {
  const gate = exportGate(project, "messages");
  if (!gate.ok) return { ok: false, gate };
  const units = translatedUnits(project);
  const value: Record<string, string> = {};
  for (const b of project.skeleton) if (b.unit !== undefined) value[b.unit] = units.get(b.unit) ?? "";
  return { ok: true, fileName: `${project.targetLanguage}.json`, mime: "application/json", text: JSON.stringify(value, null, 2) + "\n", value };
}
