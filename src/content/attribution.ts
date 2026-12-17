/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Credits put together for showing and for leaving the app (pure, tested):
 *
 *  - `withFileCredits`: a lesson or book's own record plus the CREDITS.json entries of the files it
 *    uses, so the attribution panel and every export carry all of them;
 *  - `uncreditedFiles`: bundled files a lesson uses that have no record anywhere (validate-content
 *    fails on them);
 *  - `creditLines`: the credits as plain lines in the interface language, for text and Markdown
 *    exports and for print;
 *  - `groupCredits`: the credits page's grouping by source and licence, with counts.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import { CREATOR_ROLES, isThirdParty, type Creator, type CreatorRole, type ItemProvenance, type PartProvenance, type WorkProvenance } from "@/content/schema/provenance.schema";
import { LICENCE_FACTS } from "@/content/schema/source-licences";

/** Folders whose files did not originate in this project unless the studio put them there. */
export const BUNDLED_MEDIA_PREFIXES = ["/content/assets/", "/content/audio/"] as const;

/** Every media address a lesson uses (prompts, memory pairs, options, story pages). */
export function lessonMediaUrls(lesson: Pick<Lesson, "items">): string[] {
  const urls = new Set<string>();
  const push = (m: { imageUrl?: string; audioUrl?: string | null } | undefined) => {
    if (m?.imageUrl) urls.add(m.imageUrl);
    if (m?.audioUrl) urls.add(m.audioUrl);
  };
  for (const card of lesson.items) {
    push(card.prompt);
    push(card.match);
    card.options?.forEach(push);
    card.storyPages?.forEach(push);
  }
  return [...urls].sort();
}

/**
 * The record with the credits of every bundled file the item uses added as parts (files already
 * listed in `parts`, for example by a package that carried them, are left as they are). Undefined
 * when there is nothing to credit.
 */
export function withFileCredits(record: ItemProvenance | undefined, usedUrls: readonly string[], fileCredits: ReadonlyMap<string, PartProvenance>): ItemProvenance | undefined {
  const parts = [...(record?.parts ?? [])];
  const listed = new Set(parts.map((p) => p.ref));
  for (const url of usedUrls) {
    const credit = fileCredits.get(url);
    if (credit && !listed.has(url)) {
      parts.push(credit);
      listed.add(url);
    }
  }
  if (!record?.work && parts.length === 0) return undefined;
  return { ...(record?.work ? { work: record.work } : {}), ...(parts.length ? { parts } : {}) };
}

/**
 * Bundled files (under /content/assets or /content/audio) the item uses that are credited neither in
 * CREDITS.json nor in its own parts. `isOwn` says which files are the school's own (studio recordings).
 */
export function uncreditedFiles(usedUrls: readonly string[], record: ItemProvenance | undefined, fileCredits: ReadonlyMap<string, unknown>, isOwn: (url: string) => boolean): string[] {
  const inParts = new Set(record?.parts?.map((p) => p.ref) ?? []);
  return usedUrls.filter((url) => BUNDLED_MEDIA_PREFIXES.some((p) => url.startsWith(p)) && !fileCredits.has(url) && !inParts.has(url) && !isOwn(url));
}

/** Creators grouped by role, in the order of CREATOR_ROLES. */
export function creatorsByRole(creators: readonly Creator[]): { role: CreatorRole; names: string[] }[] {
  return CREATOR_ROLES.map((role) => ({ role, names: creators.filter((c) => c.role === role).map((c) => c.name) })).filter((g) => g.names.length > 0);
}

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** The licence's name in the interface language and its address (null for the public domain without a statement). */
export function licenceLink(record: Pick<WorkProvenance, "licence" | "publicDomain">, t: Translate): { name: string; url: string | null } {
  const statement = record.publicDomain?.basis === "statement" ? record.publicDomain.statementUrl : null;
  return { name: t(`attribution.licence.${record.licence}`), url: statement ?? LICENCE_FACTS[record.licence].url };
}

/** The public-domain basis as a sentence ("Public domain in the EU: the author died in 1951"), or null. */
export function publicDomainLine(record: Pick<WorkProvenance, "publicDomain">, t: Translate): string | null {
  const basis = record.publicDomain;
  if (!basis) return null;
  if (basis.basis === "author-died") return t("attribution.pd.authorDied", { year: basis.deathYear });
  if (basis.basis === "anonymous-published") return t("attribution.pd.anonymous", { year: basis.publishedYear });
  return t("attribution.pd.statement");
}

/**
 * One work or part as plain lines in the interface language (used by text and Markdown exports and
 * by tests; the panel renders the same parts with links). Notices are kept word for word.
 */
export function creditLines(record: WorkProvenance | PartProvenance, t: Translate): string[] {
  const lines: string[] = [];
  const kind = "kind" in record ? t(`attribution.kind.${record.kind}`) : t("attribution.work");
  lines.push(`${kind}: ${record.title}`);
  for (const group of creatorsByRole(record.creators)) lines.push(`${t(`attribution.role.${group.role}`)}: ${group.names.join(", ")}`);
  const source = [record.source.name, record.source.url].filter(Boolean).join(" · ");
  lines.push(`${t("attribution.source")}: ${source}`);
  if (record.source.historyUrl) lines.push(`${t("attribution.authorsList")}: ${record.source.historyUrl}`);
  const licence = licenceLink(record, t);
  lines.push(`${t("attribution.licenceLabel")}: ${licence.name}${licence.url ? ` · ${licence.url}` : ""}`);
  const pd = publicDomainLine(record, t);
  if (pd) lines.push(pd);
  lines.push(`${t("attribution.changesLabel")}: ${record.changes.map((c) => t(`attribution.change.${c}`)).join(", ")}${record.changeNote ? ` (${record.changeNote})` : ""}`);
  if (record.sourceMarksRemoved) lines.push(t("attribution.marksRemoved"));
  lines.push(`${t("attribution.retrieved")}: ${record.retrieved}`);
  for (const notice of record.notices ?? []) lines.push(notice);
  return lines;
}

/** Every record of an item, work first, as plain lines separated by an empty line. */
export function itemCreditLines(record: ItemProvenance | undefined, t: Translate): string[] {
  if (!record) return [];
  const blocks = [...(record.work ? [record.work] : []), ...(record.parts ?? [])].map((r) => creditLines(r, t));
  return blocks.flatMap((b, i) => (i === 0 ? b : ["", ...b]));
}

/** Where a credited record is used. */
export interface CreditUse {
  kind: "book" | "lesson" | "video" | "file";
  title: string;
  /** A path inside the app (without the locale), or null for files that are not pages. */
  href: string | null;
}

export interface CreditEntry {
  record: WorkProvenance | PartProvenance;
  use: CreditUse;
}

export interface CreditGroup {
  source: string;
  licence: WorkProvenance["licence"];
  entries: CreditEntry[];
}

/** Every third-party record of an item (internal sources are the school's own and are not listed). */
export function thirdPartyRecords(record: ItemProvenance | undefined): (WorkProvenance | PartProvenance)[] {
  if (!record) return [];
  return [...(record.work && isThirdParty(record.work) ? [record.work] : []), ...(record.parts ?? []).filter(isThirdParty)];
}

/** The credits page: grouped by source, then licence, sorted by name; entries keep their order. */
export function groupCredits(entries: readonly CreditEntry[]): CreditGroup[] {
  const groups = new Map<string, CreditGroup>();
  for (const entry of entries) {
    const key = `${entry.record.source.name}\u0000${entry.record.licence}`;
    const group = groups.get(key) ?? { source: entry.record.source.name, licence: entry.record.licence, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.source.localeCompare(b.source, "en") || a.licence.localeCompare(b.licence, "en"));
}

/** Counts for the top of the credits page. */
export function creditCounts(groups: readonly CreditGroup[]): { works: number; sources: number; licences: number } {
  return {
    works: groups.reduce((n, g) => n + g.entries.length, 0),
    sources: new Set(groups.map((g) => g.source)).size,
    licences: new Set(groups.map((g) => g.licence)).size,
  };
}
