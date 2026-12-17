/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Archives reviewed lessons on Zenodo (CERN) so every lesson gets its own DOI under
 * the teacher's chosen attribution, inside the project's Zenodo community and linked
 * to the core software DOI. Uses Zenodo's REST deposit API:
 * https://developers.zenodo.org/#depositions
 *
 * Everything here is pure or takes an injected `fetch`, so it is unit-tested without
 * network access. The CLI wrapper is scripts/zenodo-deposit.ts; the GitHub Action
 * .github/workflows/zenodo.yml runs it after a lesson is merged.
 */
import { project } from "@config/project";
import type { Language, Lesson } from "@/content/schema/lesson.schema";

/** Mapping kept in content/zenodo-records.json: "<language>/<lessonId>" → record. */
export interface ZenodoRecord {
  /** Deposition id of the latest published version. */
  recordId: number;
  /** DOI of this exact version. */
  doi: string;
  /** Concept DOI: always resolves to the newest version. Shown on lesson cards. */
  conceptDoi: string;
  /** Lesson `version` that was archived. */
  version: number;
  archivedAt: string;
}
export type ZenodoRecords = Record<string, ZenodoRecord>;

export interface DepositOptions {
  baseUrl: string;
  token: string;
  /** DOI of the archived core software release, if one exists yet. */
  coreDoi?: string;
  fetch?: typeof fetch;
  /** Files to upload besides the lesson JSON (audio), as [name, bytes]. */
  extraFiles?: [string, Uint8Array][];
  today?: string;
}

const ISO_639_3: Record<string, string> = { ar: "ara", fa: "fas", tr: "tur", en: "eng", ku: "kur" };

export function recordKey(lesson: Pick<Lesson, "language" | "id">): string {
  return `${lesson.language}/${lesson.id}`;
}

/** Only reviewed lessons get a DOI; a new DOI version only when the lesson version grew. */
export function needsDeposit(lesson: Lesson, records: ZenodoRecords): boolean {
  if (lesson.needsReview) return false;
  const existing = records[recordKey(lesson)];
  return !existing || lesson.version > existing.version;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/** Zenodo metadata for one lesson. Pure. */
export function buildZenodoMetadata(lesson: Lesson, language: Language | undefined, options: { coreDoi?: string; repoUrl?: string } = {}) {
  const c = lesson.contributor;
  const creator =
    c.attribution === "collective"
      ? { name: project.teacherCollective }
      : { name: c.name, ...(c.attribution === "name" && c.orcid ? { orcid: c.orcid } : {}) };
  const lang3 = language ? (language.bcp47.length === 3 ? language.bcp47 : ISO_639_3[language.bcp47.split("-")[0]]) : undefined;
  const repoUrl = options.repoUrl ?? project.repoUrl;
  const languageName = language ? `${language.name} (${language.englishName})` : lesson.language;

  const related: { identifier: string; relation: string; resource_type?: string; scheme?: string }[] = [
    { identifier: `${repoUrl}/blob/main/content/lessons/${lesson.language}/${lesson.id}.json`, relation: "isIdenticalTo", scheme: "url" },
  ];
  if (options.coreDoi) related.push({ identifier: options.coreDoi, relation: "isPartOf", resource_type: "software", scheme: "doi" });

  return {
    upload_type: "lesson",
    title: `${lesson.title} — ${languageName}, level ${lesson.level}`,
    creators: [creator],
    description: [
      `<p>${escapeHtml(lesson.description)}</p>`,
      `<p>A ${lesson.type} lesson (${lesson.subject}) at level ${lesson.level}, with ${lesson.items.length} cards, in ${escapeHtml(languageName)}.</p>`,
      `<p>Part of ${escapeHtml(project.name)}, an open digital school for stateless and endangered languages founded by ${escapeHtml(project.founderName)}. Playable in the ${escapeHtml(project.name)} app; the archived file is the lesson JSON (schema 1.0) with its recordings.</p>`,
      c.attribution === "pseudonym" ? "<p>The author published under a pen name.</p>" : "",
      c.teacherId ? `<p>Teacher id: ${escapeHtml(c.teacherId)} (an anonymous id that links lessons by the same author).</p>` : "",
      c.attribution === "collective" ? `<p>Published anonymously by the ${escapeHtml(project.teacherCollective)}.</p>` : "",
    ].join(""),
    access_right: "open",
    license: "cc-by-sa-4.0",
    publication_date: lesson.createdAt.slice(0, 10),
    version: `${lesson.version}`,
    ...(lang3 ? { language: lang3 } : {}),
    keywords: [project.name, lesson.language, lesson.subject, lesson.type, `level ${lesson.level}`, "open educational resources", "endangered languages"],
    communities: [{ identifier: project.zenodoCommunity }],
    related_identifiers: related,
  };
}

interface Deposition {
  id: number;
  doi?: string;
  conceptdoi?: string;
  metadata?: { prereserve_doi?: { doi: string } };
  links: { bucket: string; latest_draft?: string; self?: string };
  files?: { id: string; filename: string; links: { self: string } }[];
}

async function call<T>(f: typeof fetch, url: string, token: string, init: RequestInit = {}): Promise<T> {
  const response = await f(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.body && !(init.body instanceof Uint8Array) ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  if (!response.ok) throw new Error(`Zenodo ${init.method ?? "GET"} ${url} → ${response.status} ${await response.text().catch(() => "")}`.trim());
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/**
 * Publishes a lesson (first version) or a new version of an existing record.
 * Returns the updated record for content/zenodo-records.json.
 */
export async function depositLesson(lesson: Lesson, language: Language | undefined, existing: ZenodoRecord | undefined, options: DepositOptions): Promise<ZenodoRecord> {
  const f = options.fetch ?? fetch;
  const api = `${options.baseUrl.replace(/\/$/, "")}/api/deposit/depositions`;

  let draft: Deposition;
  if (existing) {
    const created = await call<Deposition>(f, `${api}/${existing.recordId}/actions/newversion`, options.token, { method: "POST" });
    draft = await call<Deposition>(f, created.links.latest_draft!, options.token);
    // A new version starts with the previous files; replace them all.
    for (const file of draft.files ?? []) await call<void>(f, file.links.self, options.token, { method: "DELETE" });
  } else {
    draft = await call<Deposition>(f, api, options.token, { method: "POST", body: "{}" });
  }

  const files: [string, Uint8Array][] = [[`${lesson.id}.json`, new TextEncoder().encode(JSON.stringify(lesson, null, 2) + "\n")], ...(options.extraFiles ?? [])];
  for (const [name, bytes] of files) {
    await call<unknown>(f, `${draft.links.bucket}/${encodeURIComponent(name)}`, options.token, {
      method: "PUT",
      body: bytes as Uint8Array<ArrayBuffer>,
      headers: { "Content-Type": "application/octet-stream" },
    });
  }

  await call<unknown>(f, `${api}/${draft.id}`, options.token, {
    method: "PUT",
    body: JSON.stringify({ metadata: buildZenodoMetadata(lesson, language, { coreDoi: options.coreDoi }) }),
  });
  const published = await call<Deposition>(f, `${api}/${draft.id}/actions/publish`, options.token, { method: "POST" });

  return {
    recordId: published.id,
    doi: published.doi!,
    conceptDoi: published.conceptdoi ?? existing?.conceptDoi ?? published.doi!,
    version: lesson.version,
    archivedAt: options.today ?? new Date().toISOString().slice(0, 10),
  };
}
