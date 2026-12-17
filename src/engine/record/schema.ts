/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The living record ("öğrenim kaydım"): the shapes, as Zod schemas. A record is an append-only,
 * hash-linked log of *work entries*, each signed by the person's own device key. An entry says
 * what was done, of which kind, on which day, what it is evidence of (outcomes copied from the
 * lesson, module or activity definition that names them, with that source), and the evidence by
 * its SHA-256, with at most one small excerpt. Witnesses co-sign an entry's hash on their own
 * devices.
 *
 * What an entry can never hold: scores, grades, stars, percentages, ranks or time spent. Every
 * object is strict (an unknown key is refused, never stripped), every free value is text, and
 * the only numbers are the entry's position in the log (`seq`) and the evidence's size in bytes
 * (`bytes`). A test walks the JSON Schema of every shape to keep it so.
 */
import { z } from "zod";
import { PUBLIC_KEY, SHA256_HEX, SIGNATURE } from "@/engine/academy/signing";

export const RECORD_VERSION = 1;

/** The five kinds of work. Every activity source maps to exactly one (src/engine/record/adapters.ts). */
export const RECORD_KINDS = ["learned", "made", "shared", "taught", "developed"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** Where an entry came from on the device: the store an adapter read. */
export const SOURCE_APPS = [
  "lesson",
  "module",
  "diploma",
  "garden",
  "poster",
  "film",
  "game",
  "studio-lesson",
  "contribution",
  "narration",
  "academy-entry",
  "academy-credential",
] as const;
export type SourceApp = (typeof SOURCE_APPS)[number];

/** What an outcome was taken from. An outcome without one of these cannot be written. */
export const OUTCOME_SOURCES = ["lesson", "module", "diploma", "activity", "academy-module", "contribution"] as const;

export const RELATIONS = ["revises", "withdraws"] as const;
export type Relation = (typeof RELATIONS)[number];

export const WITNESS_ROLES = ["teacher", "peer", "reviewer"] as const;
export type WitnessRole = (typeof WITNESS_ROLES)[number];

export const EVIDENCE_MEDIA = ["json", "text", "audio", "image", "video"] as const;

/* ---------- limits ---------- */

export const LIMITS = {
  title: 160,
  outcome: 300,
  outcomes: 12,
  ref: 200,
  excerptText: 600,
  /** A data: URL of a thumbnail (PNG, JPEG or WebP), characters. */
  imageDataUrl: 24 * 1024,
  tableColumns: 8,
  tableRows: 20,
  cell: 40,
  penName: 60,
  holderName: 120,
  witnessesPerEntry: 32,
  /** Entries in one shared selection. */
  selection: 500,
  /** One attached evidence text in a shared file, characters. */
  attachment: 64 * 1024,
  /** All attached evidence in one shared file, characters. */
  attachments: 1024 * 1024,
  /** A shared file, characters. */
  file: 4 * 1024 * 1024,
  /** The encoded selection in a /verify#r=… link, characters. Larger selections travel as a file. */
  link: 8000,
  /**
   * A verify link this short also goes into a printed QR code (about version 25, still read by a
   * phone from a 45 mm square); a longer one prints the file's fingerprint instead.
   */
  qrUrl: 1000,
  /** The longest encoded fragment /verify accepts (links made elsewhere may be longer than ours). */
  decodeEncoded: 64 * 1024,
  /** Inflated size ceiling for a fragment: a short link must not expand into a memory bomb. */
  inflated: 1024 * 1024,
} as const;

/* ---------- small pieces ---------- */

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/;
// No control characters and no line or paragraph separators in one-line text.
const ONE_LINE = /^[^\u0000-\u001f\u007f\u2028\u2029]*$/;
const MULTI_LINE = /^[^\u0000-\u0009\u000b-\u001f\u007f]*$/;

export const daySchema = z.string().regex(DAY);
export const sha256Schema = z.string().regex(SHA256_HEX);
export const publicKeySchema = z.string().regex(PUBLIC_KEY);
export const signatureSchema = z.string().regex(SIGNATURE);
const lineOf = (max: number) => z.string().trim().min(1).max(max).regex(ONE_LINE);

/** A text and, when known, the language it is written in. */
export const textSchema = z.strictObject({
  text: lineOf(LIMITS.title),
  lang: z.string().regex(LANG).max(35).optional(),
});

export const sourceSchema = z.strictObject({
  app: z.enum(SOURCE_APPS),
  /** Stable id inside that store, e.g. "ku-kurmanji/reng" or a poster id. */
  ref: lineOf(LIMITS.ref),
});
export type RecordSource = z.infer<typeof sourceSchema>;

export const outcomeSchema = z.strictObject({
  text: lineOf(LIMITS.outcome),
  lang: z.string().regex(LANG).max(35).optional(),
  /** The definition the outcome was copied from: never a free claim. */
  from: z.strictObject({ type: z.enum(OUTCOME_SOURCES), ref: lineOf(LIMITS.ref) }),
});
export type Outcome = z.infer<typeof outcomeSchema>;

const cell = z.string().max(LIMITS.cell).regex(ONE_LINE);

export const excerptSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("text"),
    text: z.string().trim().min(1).max(LIMITS.excerptText).regex(MULTI_LINE),
    lang: z.string().regex(LANG).max(35).optional(),
  }),
  z.strictObject({
    type: z.literal("image"),
    dataUrl: z
      .string()
      .max(LIMITS.imageDataUrl)
      .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/),
    alt: lineOf(LIMITS.title),
  }),
  z
    .strictObject({
      type: z.literal("table"),
      columns: z.array(cell).min(1).max(LIMITS.tableColumns),
      rows: z.array(z.array(cell).min(1).max(LIMITS.tableColumns)).min(1).max(LIMITS.tableRows),
    })
    .refine((t) => t.rows.every((r) => r.length === t.columns.length), "every row has one cell per column"),
]);
export type Excerpt = z.infer<typeof excerptSchema>;

export const evidenceSchema = z.strictObject({
  sha256: sha256Schema,
  media: z.enum(EVIDENCE_MEDIA),
  /** Size of the evidence itself, which stays on the device when it is large. */
  bytes: z
    .number()
    .int()
    .min(0)
    .max(2 ** 31 - 1),
  excerpt: excerptSchema.optional(),
});
export type Evidence = z.infer<typeof evidenceSchema>;

/* ---------- entries ---------- */

const entryFields = {
  v: z.literal(RECORD_VERSION),
  learner: publicKeySchema,
  /** Position in this person's log, from 1. */
  seq: z.number().int().min(1).max(10_000_000),
  /** SHA-256 of the previous entry (signature included); null for the first. */
  prev: sha256Schema.nullable(),
  day: daySchema,
  kind: z.enum(RECORD_KINDS),
  source: sourceSchema,
  title: textSchema,
  outcomes: z.array(outcomeSchema).max(LIMITS.outcomes),
  /** Null only in a withdrawal. */
  evidence: evidenceSchema.nullable(),
  refers: z.strictObject({ entry: sha256Schema, as: z.enum(RELATIONS) }).optional(),
};

const entryRules = (e: { seq: number; prev: string | null; evidence: unknown; refers?: { as: Relation } }) =>
  (e.seq === 1) === (e.prev === null) && (e.refers?.as === "withdraws") === (e.evidence === null);
const entryRuleMessage = {
  message: "the first entry has no previous hash, every later one has; only a withdrawal has no evidence",
};

export const entryBodySchema = z.strictObject(entryFields).refine(entryRules, entryRuleMessage);
export type EntryBody = z.infer<typeof entryBodySchema>;
export const signedEntrySchema = z
  .strictObject({ ...entryFields, sig: signatureSchema })
  .refine(entryRules, entryRuleMessage);
export type SignedEntry = z.infer<typeof signedEntrySchema>;

/* ---------- witnesses ---------- */

const witnessFields = {
  v: z.literal(RECORD_VERSION),
  /** SHA-256 of exactly the entry that was seen. */
  entry: sha256Schema,
  learner: publicKeySchema,
  witness: publicKeySchema,
  role: z.enum(WITNESS_ROLES),
  penName: lineOf(LIMITS.penName).optional(),
  day: daySchema,
};
export const witnessBodySchema = z.strictObject(witnessFields);
export type WitnessBody = z.infer<typeof witnessBodySchema>;
export const signedWitnessSchema = z.strictObject({ ...witnessFields, sig: signatureSchema });
export type SignedWitness = z.infer<typeof signedWitnessSchema>;

/* ---------- the log on the device ---------- */

export const recordLogSchema = z.strictObject({
  v: z.literal(RECORD_VERSION),
  learner: publicKeySchema.nullable(),
  entries: z.array(signedEntrySchema).max(100_000),
  witnesses: z.array(signedWitnessSchema).max(100_000),
});
export type RecordLog = z.infer<typeof recordLogSchema>;

export const emptyLog = (): RecordLog => ({ v: RECORD_VERSION, learner: null, entries: [], witnesses: [] });

/* ---------- a shared selection ---------- */

const indexFields = {
  v: z.literal(RECORD_VERSION),
  type: z.literal("record-selection"),
  learner: publicKeySchema,
  /** The name or pen-name the person chose to show, if any. */
  holder: lineOf(LIMITS.holderName).optional(),
  day: daySchema,
  /** The chosen entries in log order, each with exactly the witness signatures that travel with it. */
  items: z
    .array(
      z.strictObject({
        entry: sha256Schema,
        witnesses: z.array(sha256Schema).max(LIMITS.witnessesPerEntry),
      }),
    )
    .min(1)
    .max(LIMITS.selection),
};
export const indexBodySchema = z.strictObject(indexFields);
export type IndexBody = z.infer<typeof indexBodySchema>;
export const signedIndexSchema = z.strictObject({ ...indexFields, sig: signatureSchema });
export type SignedIndex = z.infer<typeof signedIndexSchema>;

export const SHARED_FORMAT = "agire-record";

export const sharedRecordSchema = z.strictObject({
  type: z.literal(SHARED_FORMAT),
  v: z.literal(RECORD_VERSION),
  index: signedIndexSchema,
  entries: z.array(signedEntrySchema).min(1).max(LIMITS.selection),
  witnesses: z.array(signedWitnessSchema).max(LIMITS.selection * LIMITS.witnessesPerEntry),
  /** Evidence texts by SHA-256, only in files (never in links), each checked against its hash. */
  attachments: z.record(sha256Schema, z.string().max(LIMITS.attachment)).optional(),
});
export type SharedRecord = z.infer<typeof sharedRecordSchema>;

/** A request a learner hands to a witness: one entry and, when small, its evidence. */
export const witnessRequestSchema = z.strictObject({
  type: z.literal("record-witness-request"),
  v: z.literal(RECORD_VERSION),
  entry: signedEntrySchema,
  evidence: z.string().max(LIMITS.attachment).optional(),
});
export type WitnessRequest = z.infer<typeof witnessRequestSchema>;

/** What a witness hands back. */
export const witnessFileSchema = z.strictObject({
  type: z.literal("record-witness"),
  v: z.literal(RECORD_VERSION),
  witness: signedWitnessSchema,
});
