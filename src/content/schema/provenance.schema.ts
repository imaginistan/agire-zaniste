/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Provenance: where a work, or a part of a work, comes from, who made it, under which licence,
 * what was changed, and the notices its source asks to keep word for word. One model for:
 *
 *  - a whole book or lesson that is a translation or adaptation of another work
 *    (`provenance.work` in book and lesson files, which replaces the workbench's shorter
 *    `adaptedFrom`; an old `adaptedFrom` is still read and mapped by `provenanceFromAdaptedFrom`);
 *  - an embedded part that is not a file (a quoted passage, a data table): `provenance.parts`;
 *  - a bundled file (a picture, a sound, a typeface): one entry of CREDITS.json, keyed by path
 *    (src/lib/credits/validate.ts). In the repository a file is credited there only; when a lesson
 *    or book leaves the app, the credits of the files it uses are copied into its `parts`
 *    (src/content/attribution.ts, `withFileCredits`), so an export is complete on its own.
 *
 * The licence must be in the shared list (source-licences.ts). The rules a licence or a source
 * imposes are checked by `provenanceProblems` (pure, tested) and by the schemas below, so every
 * path that parses a book or lesson (validate-content, packages, contributions, the studio, the
 * workbench) refuses a record that fails them, with a plain sentence.
 *
 * The software records and shows what a person declared. It cannot verify that a licence claim is
 * true; a person must read the source's own page (docs/ADDING_OPEN_CONTENT.md).
 */
import { z } from "zod";
import { withoutAgeGroup } from "@/content/schema/levels";
import { LICENCE_FACTS, PROVENANCE_LICENCES, isFileOnlyLicence, refusalOf, type ProvenanceLicence } from "@/content/schema/source-licences";

export const CREATOR_ROLES = ["author", "illustrator", "translator", "adapter", "editor", "designer", "photographer", "narrator", "compiler", "publisher", "contributors"] as const;
export type CreatorRole = (typeof CREATOR_ROLES)[number];

export const CHANGES = ["unchanged", "translated", "adapted", "cropped", "excerpted"] as const;
export type Change = (typeof CHANGES)[number];

export const PART_KINDS = ["image", "audio", "video", "data", "text", "font"] as const;
export type PartKind = (typeof PART_KINDS)[number];

/** Works whose author died in or before this many years ago are free in Belgium and the EU (life + 70, free from 1 January). */
export const EU_TERM_YEARS = 70;

const httpUrl = z
  .string()
  .max(500)
  .regex(/^https?:\/\/[^\s<>"]+$/, "a web address starting with https://");

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a date written YYYY-MM-DD");

export const creatorSchema = z.strictObject({
  /** As the source credits them; a pen name is fine (and `penName: true` says so). */
  name: z.string().trim().min(1).max(200),
  role: z.enum(CREATOR_ROLES),
  penName: z.boolean().optional(),
});
export type Creator = z.infer<typeof creatorSchema>;

/** Plain reason for a licence that is not accepted, written for validate-content and import errors. */
export function licenceRefusal(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  const reason = text ? refusalOf(text) : null;
  if (reason === "non-commercial") return `licence ${text} is refused: it forbids commercial use, which the school's CC BY-SA licence allows`;
  if (reason === "no-derivatives") return `licence ${text} is refused: it forbids changed versions, and a translation or adaptation is one`;
  if (reason === "reserved") return `licence ${text} is refused: the rights are reserved, so the work cannot be shared here`;
  if (reason === "unknown" || !text) return "the licence is unknown: find the source's licence before adding it";
  return `licence ${text} is not on the accepted list (public domain, CC0, CC BY, CC BY-SA; OFL and permissive licences for typefaces only)`;
}

const licenceSchema = z.enum(PROVENANCE_LICENCES, { error: (issue) => licenceRefusal(issue.input) });

/**
 * Why a work is in the public domain. In the EU (the school is published from Belgium) copyright
 * lasts 70 years after the author's death and ends on 1 January of the next year; an anonymous work
 * is protected 70 years from publication. A CC0 dedication or a Public Domain Mark on the source's
 * page is recorded by its address.
 */
export const publicDomainSchema = z.discriminatedUnion("basis", [
  z.strictObject({ basis: z.literal("author-died"), jurisdiction: z.literal("EU"), deathYear: z.number().int().min(0).max(3000) }),
  z.strictObject({ basis: z.literal("anonymous-published"), jurisdiction: z.literal("EU"), publishedYear: z.number().int().min(0).max(3000) }),
  z.strictObject({ basis: z.literal("statement"), statementUrl: httpUrl }),
]);
export type PublicDomainBasis = z.infer<typeof publicDomainSchema>;

/** A work inside this school (a library book or lesson translated into another language). */
export const internalSourceSchema = z.preprocess(
  withoutAgeGroup,
  z.strictObject({
    kind: z.enum(["book", "lesson"]),
    language: z.string().min(2).max(32),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(64),
  }),
);

export const sourceSchema = z.strictObject({
  /** The publisher, site or collection ("Book Dash", "Wikipedia", "The Met"). */
  name: z.string().trim().min(1).max(200),
  /** The work's own page at the source. */
  url: httpUrl.optional(),
  /** Where the list of authors lives (Wikipedia: the article's history page). */
  historyUrl: httpUrl.optional(),
  /** Set when the source is a book or lesson of this school, so its credits come along. */
  internal: internalSourceSchema.optional(),
});

/** The fields every record has; CREDITS.json entries reuse them (src/lib/credits/validate.ts). */
export const provenanceFields = {
  title: z.string().trim().min(1).max(300),
  creators: z.array(creatorSchema).max(50),
  source: sourceSchema,
  licence: licenceSchema,
  /** When the work was taken from the source and its licence read there. */
  retrieved: dateSchema,
  changes: z.array(z.enum(CHANGES)).min(1).max(CHANGES.length),
  /** In a few words, what was changed ("cropped to the bird", "chapters 1–3"). */
  changeNote: z.string().trim().min(1).max(300).optional(),
  /** The source's language: a code, or the name for a language the school does not have. */
  language: z.string().min(1).max(60).optional(),
  /** Notices the licence or the source asks to keep, word for word (a publisher's credit line, a logo credit). */
  notices: z.array(z.string().trim().min(1).max(1000)).max(10).optional(),
  /** The source's own trademarks and boilerplate were removed (Project Gutenberg asks for this). */
  sourceMarksRemoved: z.boolean().optional(),
  publicDomain: publicDomainSchema.optional(),
};

const partFields = {
  kind: z.enum(PART_KINDS),
  /** What the part is attached to: a file path (/content/assets/…) or a place in the work ("items.c1", "pages.3"). */
  ref: z.string().trim().min(1).max(300),
  ...provenanceFields,
};

export const PROBLEM_CODES = [
  "file-only-licence",
  "creators-required",
  "source-url-required",
  "share-alike",
  "pd-basis-required",
  "pd-too-recent",
  "pd-creator-required",
  "basis-without-pd",
  "unchanged-alone",
  "history-required",
  "marks-removed-required",
  "us-only-public-domain",
  "notice-required",
  "duplicate-part",
] as const;
export type ProblemCode = (typeof PROBLEM_CODES)[number];

export interface ProvenanceProblem {
  path: (string | number)[];
  code: ProblemCode;
  message: string;
}

/**
 * Sources whose own terms add to the licence. Matched on the host of `source.url` (the host or a
 * subdomain of it). Checked 2026-11-21/22 in the research reports; the founders' lawyer questions
 * about them are listed in docs/ADDING_OPEN_CONTENT.md.
 */
export const SOURCE_RULES: { host: string; name: string; needs: ("history" | "marks-removed" | "eu-basis" | "notice")[]; why: string }[] = [
  { host: "wikipedia.org", name: "Wikipedia", needs: ["history"], why: "Wikipedia texts are credited by the article's address and its list of authors (the history page)" },
  { host: "wikivoyage.org", name: "Wikivoyage", needs: ["history"], why: "Wikimedia texts are credited by the page's address and its list of authors (the history page)" },
  { host: "wikisource.org", name: "Wikisource", needs: ["history", "eu-basis"], why: "Wikisource follows US law; a public-domain text needs the EU basis" },
  { host: "gutenberg.org", name: "Project Gutenberg", needs: ["marks-removed", "eu-basis"], why: "Project Gutenberg's public-domain claim is for the US only, and its name and licence text must be removed from a copy" },
  { host: "standardebooks.org", name: "Standard Ebooks", needs: ["eu-basis"], why: "Standard Ebooks' texts are public domain in the US; the EU basis must be recorded" },
  { host: "bookdash.org", name: "Book Dash", needs: ["notice"], why: "Book Dash asks for its credit line (with the logo credit and the note that the book was translated)" },
  { host: "storyweaver.org.in", name: "StoryWeaver", needs: ["notice"], why: "StoryWeaver asks for its attribution text naming Pratham Books, the funder, the author, the illustrator and the translator" },
];

function hostOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function sourceRulesFor(url: string | undefined): (typeof SOURCE_RULES)[number][] {
  const host = hostOf(url);
  if (!host) return [];
  return SOURCE_RULES.filter((r) => host === r.host || host.endsWith(`.${r.host}`));
}

type ProvenanceLike = {
  title: string;
  creators: Creator[];
  source: z.infer<typeof sourceSchema>;
  licence: ProvenanceLicence;
  changes: Change[];
  notices?: string[];
  sourceMarksRemoved?: boolean;
  publicDomain?: PublicDomainBasis;
};

export interface RuleContext {
  /** The current year (the EU term is counted from it). */
  year: number;
  /** For a part: its kind (typefaces may carry file-only licences). Absent for a whole work. */
  kind?: PartKind;
  /** The licence the result is shared under (books and lessons: CC BY-SA 4.0). */
  resultLicence?: string;
}

const SHARE_ALIKE_RESULTS: Partial<Record<ProvenanceLicence, string[]>> = {
  "CC-BY-SA-4.0": ["CC-BY-SA-4.0"],
  "CC-BY-SA-3.0": ["CC-BY-SA-3.0", "CC-BY-SA-4.0"],
};

/** Every rule the licence and the source impose. An empty list means the record is complete. */
export function provenanceProblems(p: ProvenanceLike, ctx: RuleContext): ProvenanceProblem[] {
  const out: ProvenanceProblem[] = [];
  const add = (path: (string | number)[], code: ProblemCode, message: string) => out.push({ path, code, message });
  const facts = LICENCE_FACTS[p.licence];

  if (isFileOnlyLicence(p.licence) && ctx.kind !== "font") {
    add(["licence"], "file-only-licence", `licence ${p.licence} is for typefaces and code files only, not for content`);
  }
  if (facts.attribution && p.creators.length === 0) add(["creators"], "creators-required", `licence ${p.licence} requires the creators to be named`);
  if (facts.attribution && !p.source.url && !p.source.internal) add(["source", "url"], "source-url-required", `licence ${p.licence} requires the address of the source`);
  if (facts.shareAlike && ctx.resultLicence && p.changes.some((c) => c !== "unchanged")) {
    const allowed = SHARE_ALIKE_RESULTS[p.licence] ?? [];
    if (!allowed.includes(ctx.resultLicence)) add(["licence"], "share-alike", `a changed ${p.licence} work must be shared under ${allowed.join(" or ")}, not ${ctx.resultLicence}`);
  }
  if (p.changes.includes("unchanged") && p.changes.length > 1) add(["changes"], "unchanged-alone", `"unchanged" cannot be combined with other changes`);

  if (p.licence === "public-domain") {
    const basis = p.publicDomain;
    if (!basis) add(["publicDomain"], "pd-basis-required", "a public-domain work needs its basis: the author's death year, the year an anonymous work was published, or the address of a CC0 or Public Domain Mark statement");
    else if (basis.basis === "author-died") {
      if (basis.deathYear > ctx.year - EU_TERM_YEARS - 1)
        add(["publicDomain", "deathYear"], "pd-too-recent", `an author who died in ${basis.deathYear} is still protected in the EU; only authors who died in ${ctx.year - EU_TERM_YEARS - 1} or earlier are free today`);
      if (!p.creators.some((c) => c.role === "author")) add(["creators"], "pd-creator-required", "name the author whose death year makes the work free");
    } else if (basis.basis === "anonymous-published" && basis.publishedYear > ctx.year - EU_TERM_YEARS - 1) {
      add(["publicDomain", "publishedYear"], "pd-too-recent", `an anonymous work published in ${basis.publishedYear} is still protected in the EU; only works published in ${ctx.year - EU_TERM_YEARS - 1} or earlier are free today`);
    }
  } else if (p.publicDomain) {
    add(["publicDomain"], "basis-without-pd", `a public-domain basis was given but the licence is ${p.licence}`);
  }

  for (const rule of sourceRulesFor(p.source.url)) {
    for (const need of rule.needs) {
      if (need === "history" && !p.source.historyUrl) add(["source", "historyUrl"], "history-required", `${rule.name}: add the address of the list of authors (${rule.why})`);
      if (need === "marks-removed" && p.sourceMarksRemoved !== true) add(["sourceMarksRemoved"], "marks-removed-required", `${rule.name}: remove its name and licence text from the copy and record it (${rule.why})`);
      if (need === "eu-basis" && p.licence === "public-domain" && p.publicDomain?.basis === "statement")
        add(["publicDomain"], "us-only-public-domain", `${rule.name}: its public-domain statement is for the US; record the author's death year instead (${rule.why})`);
      if (need === "notice" && !(p.notices?.length)) add(["notices"], "notice-required", `${rule.name}: copy its credit line word for word into notices (${rule.why})`);
    }
  }
  return out;
}

const currentYear = () => new Date().getUTCFullYear();

const report = (ctx: z.core.$RefinementCtx, problems: ProvenanceProblem[], prefix: (string | number)[] = []) => {
  for (const p of problems) ctx.addIssue({ code: "custom", path: [...prefix, ...p.path], message: p.message, params: { provenance: p.code } });
};

/** An embedded part: a picture, a sound, a passage, a data table, a typeface. */
export const partProvenanceSchema = z.strictObject(partFields).superRefine((part, ctx) => report(ctx, provenanceProblems(part, { year: currentYear(), kind: part.kind })));

/** Adds every rule's problem to a Zod refinement (for schemas built from `provenanceFields` elsewhere). */
export function reportProvenance(ctx: z.core.$RefinementCtx, record: ProvenanceLike, rules: RuleContext): void {
  report(ctx, provenanceProblems(record, rules));
}


export type PartProvenance = z.infer<typeof partProvenanceSchema>;

/** A whole work that comes from elsewhere (a translated storybook, an adapted article). */
export const workProvenanceSchema = z.strictObject(provenanceFields).superRefine((work, ctx) => report(ctx, provenanceProblems(work, { year: currentYear() })));
export type WorkProvenance = z.infer<typeof workProvenanceSchema>;

/**
 * The record a book or lesson carries: `work` when the item as a whole is a translation or
 * adaptation of another work, `parts` for what inside it comes from elsewhere. Either may be
 * missing; an item of the school's own with one CC0 picture has `parts` only.
 */
export const itemProvenanceSchema = z
  .strictObject({ work: workProvenanceSchema.optional(), parts: z.array(partProvenanceSchema).max(200).optional() })
  .superRefine((record, ctx) => {
    if (!record.work && !record.parts?.length) ctx.addIssue({ code: "custom", path: [], message: "provenance needs the work it comes from, its parts, or both" });
    const seen = new Set<string>();
    record.parts?.forEach((part, i) => {
      if (seen.has(part.ref)) ctx.addIssue({ code: "custom", path: ["parts", i, "ref"], message: `"${part.ref}" is credited twice`, params: { provenance: "duplicate-part" } });
      seen.add(part.ref);
    });
  });
export type ItemProvenance = z.infer<typeof itemProvenanceSchema>;

/** The share-alike rule against the licence of the book or lesson that carries the record. */
function checkShareAlike(record: ItemProvenance, resultLicence: string, ctx: z.core.$RefinementCtx, prefix: (string | number)[]): void {
  const year = currentYear();
  const shareAlike = (problems: ProvenanceProblem[]) => problems.filter((p) => p.code === "share-alike");
  if (record.work) report(ctx, shareAlike(provenanceProblems(record.work, { year, resultLicence })), [...prefix, "work"]);
  record.parts?.forEach((part, i) => report(ctx, shareAlike(provenanceProblems(part, { year, kind: part.kind, resultLicence })), [...prefix, "parts", i]));
}

/** The older, shorter record the translator's workbench wrote before this model (books and lessons, `adaptedFrom`). */
export interface LegacyAdaptedFrom {
  how: "translated" | "adapted";
  title: string;
  author?: string;
  url?: string;
  language: string;
  licence: ProvenanceLicence;
}

/** Maps an old `adaptedFrom` onto the one model; `retrieved` is the item's own date (the old record had none). */
export function provenanceFromAdaptedFrom(a: LegacyAdaptedFrom, retrieved: string): WorkProvenance {
  return {
    title: a.title,
    creators: a.author ? [{ name: a.author, role: "author" }] : [],
    source: { name: hostOf(a.url)?.replace(/^www\./, "") ?? a.title, ...(a.url ? { url: a.url } : {}) },
    licence: a.licence,
    retrieved: retrieved.slice(0, 10),
    changes: [a.how],
    language: a.language,
  };
}

/** Whether a record names a work from outside this school (internal sources are the school's own). */
export const isThirdParty = (p: { source: { internal?: unknown } }): boolean => !p.source.internal;

/** A book, lesson or other item that may carry a record (or the older `adaptedFrom`). */
export interface WithProvenance {
  provenance?: ItemProvenance;
  adaptedFrom?: LegacyAdaptedFrom;
  createdAt: string;
}

/** The item's record in the one model, whichever field it is written in. */
export function provenanceOf(item: WithProvenance): ItemProvenance | undefined {
  if (item.provenance) return item.provenance;
  return item.adaptedFrom ? { work: provenanceFromAdaptedFrom(item.adaptedFrom, item.createdAt) } : undefined;
}

/** Used by the book and lesson schemas: one record only, and every rule against the item's own licence. */
export function checkItemProvenance(item: WithProvenance & { license: string }, ctx: z.core.$RefinementCtx): void {
  if (item.provenance && item.adaptedFrom) {
    ctx.addIssue({ code: "custom", path: ["adaptedFrom"], message: "give provenance only; adaptedFrom is the older form of the same record" });
    return;
  }
  if (item.provenance) checkShareAlike(item.provenance, item.license, ctx, ["provenance"]);
  else if (item.adaptedFrom) report(ctx, provenanceProblems(provenanceFromAdaptedFrom(item.adaptedFrom, item.createdAt), { year: currentYear(), resultLicence: item.license }), ["adaptedFrom"]);
}

/** What an import screen can say about a refused record: a rule's code, a refused licence, or unreadable. */
export type RefusalCode = ProblemCode | "licence" | "other";

/**
 * Why the record of a received book or lesson (or of any item with `provenance` / `adaptedFrom`)
 * is refused, as codes an import screen turns into plain sentences (`attribution.problem.<code>`).
 * Empty when the record is sound or there is none. Untrusted input: never throws.
 */
export function provenanceRefusal(item: unknown): RefusalCode[] {
  if (!item || typeof item !== "object") return [];
  const { provenance, adaptedFrom, license, createdAt } = item as Record<string, unknown>;
  const codes = new Set<RefusalCode>();
  const collect = (issues: readonly z.core.$ZodIssue[]) => {
    for (const issue of issues) {
      const code = (issue as { params?: { provenance?: ProblemCode } }).params?.provenance;
      codes.add(code ?? (issue.path.at(-1) === "licence" ? "licence" : "other"));
    }
  };
  const resultLicence = typeof license === "string" ? license : undefined;
  if (provenance !== undefined) {
    const parsed = itemProvenanceSchema.safeParse(provenance);
    if (!parsed.success) collect(parsed.error.issues);
    else if (resultLicence) {
      const year = currentYear();
      const records = [...(parsed.data.work ? [{ r: parsed.data.work, kind: undefined }] : []), ...(parsed.data.parts ?? []).map((p) => ({ r: p, kind: p.kind }))];
      for (const { r, kind } of records) for (const p of provenanceProblems(r, { year, kind, resultLicence })) codes.add(p.code);
    }
  }
  if (adaptedFrom !== undefined) {
    const a = adaptedFrom as Partial<LegacyAdaptedFrom> | null;
    if (!a || typeof a !== "object" || typeof a.title !== "string" || typeof a.language !== "string" || (a.how !== "translated" && a.how !== "adapted")) codes.add("other");
    else if (!PROVENANCE_LICENCES.includes(a.licence as ProvenanceLicence)) codes.add("licence");
    else {
      const record = provenanceFromAdaptedFrom(a as LegacyAdaptedFrom, typeof createdAt === "string" ? createdAt : "");
      for (const p of provenanceProblems(record, { year: currentYear(), resultLicence })) codes.add(p.code);
    }
  }
  return [...codes];
}
