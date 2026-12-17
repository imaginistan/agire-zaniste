/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The third-party credits guard. Every font, picture or sound that did not originate in this
 * project is listed in CREDITS.json with its author, source and licence; this module checks
 * that list. It is pure (no file access) so it can be unit-tested; scripts/check-credits.ts
 * feeds it the real files.
 *
 * Why a guard at all: "free to download" is not "free to redistribute inside an open
 * repository". In November 2026 several well-known sources turned out to forbid exactly that
 * (see FORBIDDEN_SOURCES), and others changed licence this year, so a quiet copy-paste of one
 * file could put the whole project's licence promise at risk.
 */
import { z } from "zod";
import { PART_KINDS, provenanceFields, reportProvenance, type PartProvenance } from "@/content/schema/provenance.schema";
import { PROVENANCE_LICENCES } from "@/content/schema/source-licences";

/**
 * Licences that may be recorded for bundled third-party files: the one shared list
 * (src/content/schema/source-licences.ts). Typefaces may also carry OFL and permissive software
 * licences; the provenance rules refuse those for pictures, sounds and texts.
 */
export const ALLOWED_LICENSES = PROVENANCE_LICENCES;

/**
 * Sources whose own licence forbids bundling their files in an open repository, or that cannot
 * be relicensed under CC BY-SA 4.0. Checked on 2026-11-09 against each site's licence text;
 * licences change, so re-check before relaxing any entry. Matched as a substring of sourceUrl.
 */
export const FORBIDDEN_SOURCES: { match: string; reason: string }[] = [
  { match: "pixabay.com", reason: "its licence bans distributing content on a standalone basis (unchanged files)" },
  { match: "pexels.com", reason: "a site-specific licence that cannot be relicensed as CC BY-SA" },
  { match: "undraw.co", reason: "bans redistribution in packs, automated download and AI use" },
  { match: "freepik.com", reason: "bans inclusion in any database, archive, collection or library" },
  { match: "flaticon.com", reason: "same restrictions as Freepik: no collections or libraries" },
  { match: "magnific.com", reason: "Freepik's successor domain; bans inclusion in collections or libraries" },
  { match: "lottiefiles.com", reason: "requires the same terms on every copy, which conflicts with CC BY-SA" },
  { match: "mixkit.co", reason: "per-type licence texts could not be verified, so excluded as a precaution" },
  { match: "quaternius.com", reason: "its 2026 licence forbids redistributing the assets themselves" },
  { match: "remixicon.com", reason: "its 2026 licence forbids standalone icon collections and may conflict with share-alike" },
  { match: "Remix-Design/RemixIcon", reason: "its 2026 licence forbids standalone icon collections and may conflict with share-alike" },
];

/**
 * One bundled file: the provenance record (src/content/schema/provenance.schema.ts) plus where the
 * file is, the licence text that came with it and its SHA-256. CREDITS.json is the only place a
 * file is credited; lessons and books that use the file get its credit from here.
 */
export const creditSchema = z
  .strictObject({
    /** Repo-relative path of the bundled file, with forward slashes. */
    path: z.string().min(1),
    kind: z.enum(PART_KINDS),
    ...provenanceFields,
    /** Repo path of the licence text that came with the file, when there is one. */
    licenceFile: z.string().min(1).optional(),
    /** Hex SHA-256 of the file as committed; if present it must match. */
    sha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional(),
    /** For the people who maintain the file (why it is here, how it was checked). Not shown in the app. */
    note: z.string().optional(),
  })
  .superRefine((credit, ctx) => reportProvenance(ctx, credit, { year: new Date().getUTCFullYear(), kind: credit.kind }));
export type Credit = z.infer<typeof creditSchema>;

export const CREDITS_SCHEMA_VERSION = "2.0" as const;

export const creditsFileSchema = z.strictObject({
  schemaVersion: z.literal(CREDITS_SCHEMA_VERSION, { error: "CREDITS.json is schemaVersion 2.0 (the provenance model; see docs/ADDING_ASSETS.md)" }),
  credits: z.array(creditSchema),
});

/** The address a bundled file is served at: public/x → /x, content/x → /content/x. */
export function servedPath(path: string): string {
  if (path.startsWith("public/")) return path.slice("public".length);
  return `/${path}`;
}

/** A credit as an embedded part of whatever uses the file, for the attribution panel and exports. */
export function creditAsPart(credit: Credit): PartProvenance {
  const { path, licenceFile: _file, sha256: _sha, note: _note, ...record } = credit;
  void _file;
  void _sha;
  void _note;
  return { ...record, ref: servedPath(path) };
}

export interface CreditCheckInput {
  /** The parsed CREDITS.json. */
  file: unknown;
  /** Every repo-relative file that must have a credit entry. */
  required: string[];
  /** Every repo-relative file that exists (used to find stale entries and read licence files). */
  existing: string[];
  /** SHA-256 of a file's current bytes. */
  sha256Of: (path: string) => string;
}

/** Returns a list of human-readable problems; an empty list means the credits are in order. */
export function checkCredits(input: CreditCheckInput): string[] {
  const envelope = z.strictObject({ schemaVersion: creditsFileSchema.shape.schemaVersion, credits: z.array(z.unknown()) }).safeParse(input.file);
  if (!envelope.success) {
    return envelope.error.issues.map((i) => `CREDITS.json: ${i.path.join(".") || "(root)"}: ${i.message}`);
  }
  const problems: string[] = [];
  const existing = new Set(input.existing);
  const listed = new Set<string>();

  for (const [index, entry] of envelope.data.credits.entries()) {
    const parsed = creditSchema.safeParse(entry);
    if (!parsed.success) {
      const path = (entry as { path?: unknown } | null)?.path;
      const name = typeof path === "string" ? path : `entry ${index + 1}`;
      if (typeof path === "string") listed.add(path);
      for (const i of parsed.error.issues) problems.push(`CREDITS.json: ${name}: ${i.path.join(".") || "(entry)"}: ${i.message}`);
      continue;
    }
    const credit = parsed.data;
    const where = `CREDITS.json: ${credit.path}`;
    if (listed.has(credit.path)) problems.push(`${where}: listed twice`);
    listed.add(credit.path);
    if (!existing.has(credit.path)) problems.push(`${where}: the file does not exist (stale entry)`);
    for (const source of FORBIDDEN_SOURCES) {
      if ((credit.source.url ?? "").includes(source.match)) problems.push(`${where}: source ${source.match} is not allowed: ${source.reason}`);
    }
    if (credit.licenceFile && !existing.has(credit.licenceFile)) problems.push(`${where}: licenceFile ${credit.licenceFile} does not exist`);
    if (credit.sha256 && existing.has(credit.path) && input.sha256Of(credit.path) !== credit.sha256) {
      problems.push(`${where}: the file changed since it was credited (sha256 differs); re-check its licence and update the entry`);
    }
  }
  for (const path of input.required) {
    if (!listed.has(path)) problems.push(`${path}: bundled third-party file with no entry in CREDITS.json`);
  }
  return problems;
}

/**
 * A recording the teachers' studio published for a lesson (content/audio/<language>/<lessonId>/…,
 * src/lib/github/package-lesson.ts): the lesson's own work under its CC BY-SA licence, credited to
 * the lesson's contributor, so it needs no entry. `lessons` holds "<language>/<lessonId>" keys.
 */
export function isOwnRecording(path: string, lessons: ReadonlySet<string>): boolean {
  const match = /^content\/audio\/([^/]+)\/([^/]+)\/[^/]+$/.exec(path);
  return match !== null && lessons.has(`${match[1]}/${match[2]}`);
}
