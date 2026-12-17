/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The Academy's files travel phone to phone as Agir packages (src/lib/agir): a zip whose manifest
 * lists every file with its SHA-256 and is signed with the sender's key. Three kinds:
 *  - evidence: academy/claim.json (the learner's signed entries for one module) and the artefacts;
 *  - review:   academy/review.json (one reviewer's signed approval or decline);
 *  - record:   academy/record.json (the whole learning record) and every artefact, and since the
 *              living record (src/engine/record) also academy/living-record.json: the person's
 *              whole hash-linked log and its kept evidence texts. Older apps check that file's
 *              hash with the others and ignore it; nothing in the manifest changed.
 * Opening treats the file as hostile: the package must be sound, signed, and signed by the very
 * key its content names (the learner for evidence and records, the reviewer for a review), and
 * every JSON file must pass its schema.
 */
import { z } from "zod";
import { parseAcademyPayload, type AcademyPayload } from "@/credentials/academy";
import { utf8 } from "@/credentials/encoding";
import {
  claimSchema,
  signedEntrySchema,
  signedReviewSchema,
  type EvidenceClaim,
  type SignedReview,
} from "@/engine/academy/record";
import { PUBLIC_KEY, SHA256_HEX } from "@/engine/academy/signing";
import { LIMITS, recordLogSchema, type RecordLog } from "@/engine/record/schema";
import { buildManifest } from "@/lib/agir/manifest";
import { isSound, openAgir, packAgir } from "@/lib/agir/pack";
import { signManifest, type AgirKeyPair } from "@/lib/agir/sign";
import type { LearningRecord } from "@/lib/storage/academy-store";

const CLAIM = "academy/claim.json";
const REVIEW = "academy/review.json";
const RECORD = "academy/record.json";
const LIVING = "academy/living-record.json";
const artefactPath = (sha256: string) => `academy/artefacts/${sha256}.json`;
const ARTEFACT_PATH = /^academy\/artefacts\/([0-9a-f]{64})\.json$/;

const recordFileSchema = z.strictObject({
  type: z.literal("academy-record"),
  v: z.literal(1),
  learner: z.string().regex(PUBLIC_KEY),
  entries: z.array(signedEntrySchema).max(500),
  reviews: z.array(signedReviewSchema).max(2000),
  credentials: z.array(z.unknown()).max(200),
});

const livingFileSchema = z.strictObject({
  type: z.literal("living-record"),
  v: z.literal(1),
  log: recordLogSchema,
  evidence: z.record(z.string().regex(SHA256_HEX), z.string().max(LIMITS.attachment)),
});

export interface LivingBackup {
  log: RecordLog;
  evidence: Map<string, string>;
}

async function pack(
  files: Map<string, Uint8Array>,
  title: Record<string, string>,
  penName: string,
  key: AgirKeyPair,
): Promise<Uint8Array> {
  const manifest = await buildManifest({ title, author: { penName: penName.slice(0, 80) || "-" }, files });
  return packAgir(await signManifest(manifest, key.privateKey), files);
}

const json = (value: unknown) => utf8(JSON.stringify(value));

function withArtefacts(files: Map<string, Uint8Array>, artefacts: ReadonlyMap<string, string>) {
  for (const [sha256, text] of artefacts) files.set(artefactPath(sha256), utf8(text));
  return files;
}

export async function evidencePackage(
  claim: EvidenceClaim,
  artefacts: ReadonlyMap<string, string>,
  key: AgirKeyPair,
  title: Record<string, string>,
  penName: string,
): Promise<Uint8Array> {
  return pack(withArtefacts(new Map([[CLAIM, json(claimSchema.parse(claim))]]), artefacts), title, penName, key);
}

export async function reviewPackage(
  review: SignedReview,
  key: AgirKeyPair,
  title: Record<string, string>,
  penName: string,
): Promise<Uint8Array> {
  return pack(new Map([[REVIEW, json(signedReviewSchema.parse(review))]]), title, penName, key);
}

export async function recordPackage(
  record: LearningRecord,
  artefacts: ReadonlyMap<string, string>,
  key: AgirKeyPair,
  title: Record<string, string>,
  penName: string,
  living?: LivingBackup,
): Promise<Uint8Array> {
  const hasLiving = !!living && living.log.entries.length > 0;
  if (!record.learner && !hasLiving) throw new Error("academy: an empty record has nothing to export");
  if ((record.learner && record.learner !== key.publicKey) || (hasLiving && living!.log.learner !== key.publicKey))
    throw new Error("academy: the record belongs to another key");
  const file = recordFileSchema.parse({
    type: "academy-record",
    v: 1,
    learner: record.learner ?? key.publicKey,
    entries: record.entries,
    reviews: record.reviews,
    credentials: record.credentials,
  });
  const files = withArtefacts(new Map([[RECORD, json(file)]]), artefacts);
  if (hasLiving)
    files.set(
      LIVING,
      json(livingFileSchema.parse({ type: "living-record", v: 1, log: living!.log, evidence: Object.fromEntries(living!.evidence) })),
    );
  return pack(files, title, penName, key);
}

export type OpenedAcademy =
  | { kind: "claim"; claim: EvidenceClaim; artefacts: Map<string, string>; digest: string }
  | { kind: "review"; review: SignedReview; digest: string }
  | {
      kind: "record";
      record: {
        learner: string;
        entries: LearningRecord["entries"];
        reviews: SignedReview[];
        credentials: AcademyPayload[];
      };
      artefacts: Map<string, string>;
      /** The living record, when the package carries one signed by the same key. */
      living: LivingBackup | null;
      digest: string;
    }
  | { kind: "invalid"; reason: "not-package" | "damaged" | "unsigned" | "wrong-signer" | "not-academy" };

function textOf(bytes: Uint8Array | undefined): string | null {
  if (!bytes) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function parseJson(bytes: Uint8Array | undefined): unknown {
  const text = textOf(bytes);
  if (text === null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function openAcademyPackage(zipBytes: Uint8Array): Promise<OpenedAcademy> {
  const opened = await openAgir(zipBytes);
  if (!opened.ok) return { kind: "invalid", reason: "not-package" };
  if (!isSound(opened)) return { kind: "invalid", reason: "damaged" };
  if (opened.signature !== "valid" || !opened.envelope.signature) return { kind: "invalid", reason: "unsigned" };
  const signer = opened.envelope.signature.publicKey;
  const { files, digest } = opened;
  const artefacts = new Map<string, string>();
  for (const [path, bytes] of files) {
    const match = ARTEFACT_PATH.exec(path);
    const text = match ? textOf(bytes) : null;
    if (match && text !== null) artefacts.set(match[1], text);
  }

  if (files.has(CLAIM)) {
    const claim = claimSchema.safeParse(parseJson(files.get(CLAIM)));
    if (!claim.success) return { kind: "invalid", reason: "not-academy" };
    if (claim.data.learner !== signer) return { kind: "invalid", reason: "wrong-signer" };
    return { kind: "claim", claim: claim.data, artefacts, digest };
  }
  if (files.has(REVIEW)) {
    const review = signedReviewSchema.safeParse(parseJson(files.get(REVIEW)));
    if (!review.success) return { kind: "invalid", reason: "not-academy" };
    if (review.data.reviewer !== signer) return { kind: "invalid", reason: "wrong-signer" };
    return { kind: "review", review: review.data, digest };
  }
  if (files.has(RECORD)) {
    const record = recordFileSchema.safeParse(parseJson(files.get(RECORD)));
    if (!record.success) return { kind: "invalid", reason: "not-academy" };
    if (record.data.learner !== signer) return { kind: "invalid", reason: "wrong-signer" };
    const credentials: AcademyPayload[] = [];
    for (const raw of record.data.credentials) {
      try {
        credentials.push(parseAcademyPayload(raw));
      } catch {
        // A credential that is not even shaped like one is left out; the rest of the record stands.
      }
    }
    const livingFile = files.has(LIVING) ? livingFileSchema.safeParse(parseJson(files.get(LIVING))) : null;
    if (livingFile && !livingFile.success) return { kind: "invalid", reason: "not-academy" };
    if (livingFile?.success && livingFile.data.log.learner !== null && livingFile.data.log.learner !== signer)
      return { kind: "invalid", reason: "wrong-signer" };
    return {
      kind: "record",
      record: { learner: record.data.learner, entries: record.data.entries, reviews: record.data.reviews, credentials },
      artefacts,
      living: livingFile?.success
        ? { log: livingFile.data.log, evidence: new Map(Object.entries(livingFile.data.evidence)) }
        : null,
      digest,
    };
  }
  return { kind: "invalid", reason: "not-academy" };
}
