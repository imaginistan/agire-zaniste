/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The Academy micro-credential: an Open Badges 3.0 / W3C VC 2.0 credential built on the learner's
 * own device when a module is complete. It is self-issued, and it says so.
 *
 * Trust model. The credential is signed by the learner's key (issuer = credentialSubject =
 * did:key of that key). Inside it are the learner's signed entries and the reviewers' signed
 * approvals of exactly those entries and exactly this module text (each reviewer signs with
 * their own key on their own device). Verification checks all of these signatures, recomputes
 * the module's hash from the module definition the credential carries, rebuilds every displayed
 * field from that definition, and counts distinct reviewers who are not the learner. It proves
 * who signed and that nothing changed since; it does not prove what the record is worth, and it
 * is never shown as a school's diploma. No server signs it (the deployment's issuer key signs
 * children's module diplomas only).
 *
 * The fields follow the standard elements of the Council Recommendation of 16 June 2022 on a
 * European approach to micro-credentials (Annex I): learner, title, issuer, date of issue,
 * learning outcomes, notional workload, level, type of assessment, form of participation and
 * type of quality assurance.
 */
import * as ed from "@noble/ed25519";
import { z } from "zod";
import { project } from "@config/project";
import { OB3_CONTEXT, subjectIdFor } from "@/credentials/credential";
import {
  canonicalize,
  compressToBase64Url,
  decompressFromBase64Url,
  fromBase64Url,
  toBase64Url,
  utf8,
} from "@/credentials/encoding";
import { didKeyFor } from "@/credentials/sign";
import { pickText } from "@/content/schema/track.schema";
import { moduleSchema, type AcademyModule, type AcademyProgramme } from "@/content/schema/academy.schema";
import {
  entriesDigest,
  judgeReviews,
  moduleDigest,
  signedEntrySchema,
  signedReviewSchema,
  verifyEntry,
  type ReviewVerdict,
  type SignedEntry,
  type SignedReview,
} from "@/engine/academy/record";
import { PUBLIC_KEY, SHA256_HEX, SIGNATURE } from "@/engine/academy/signing";

/** The issuer name when the learner gave no pen name (credential data, not interface text). */
export const SELF_ISSUED_NAME = "Self-issued learning record";
export const ACADEMY_CREDENTIAL_FORMAT = "academy-1";
export const EU_RECOMMENDATION =
  "Council Recommendation of 16 June 2022 on a European approach to micro-credentials for lifelong learning and employability (2022/C 243/02), Annex I";

/* ---------- did:key for the learner's key ---------- */

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function fromBase58(text: string): Uint8Array | null {
  let value = 0n;
  for (const char of text) {
    const digit = BASE58.indexOf(char);
    if (digit < 0) return null;
    value = value * 58n + BigInt(digit);
  }
  const bytes: number[] = [];
  while (value > 0n) {
    bytes.unshift(Number(value % 256n));
    value /= 256n;
  }
  for (const char of text) {
    if (char !== "1") break;
    bytes.unshift(0);
  }
  return new Uint8Array(bytes);
}

export function didKeyOf(publicKey: string): string {
  return didKeyFor(fromBase64Url(publicKey));
}

/** The base64url Ed25519 key inside a did:key, or null when it is not one. */
export function publicKeyOfDid(did: string): string | null {
  if (!did.startsWith("did:key:z")) return null;
  const bytes = fromBase58(did.slice("did:key:z".length));
  if (!bytes || bytes.length !== 34 || bytes[0] !== 0xed || bytes[1] !== 0x01) return null;
  return toBase64Url(bytes.slice(2));
}

/* ---------- shape ---------- */

const textOf = z.string().max(5000);
const programmeRefSchema = z.strictObject({
  id: z.string().max(64),
  edition: z.string().max(16),
  title: z.record(z.string(), z.string()),
  level: z.number().int(),
  participation: z.record(z.string(), z.string()),
  qualityAssurance: z.record(z.string(), z.string()),
});

const microCredentialSchema = z.strictObject({
  standard: z.string(),
  learner: z.strictObject({ id: z.string(), identityHash: z.string().optional() }),
  title: textOf,
  issuer: z.strictObject({ id: z.string(), type: z.literal("self-issued"), statement: textOf }),
  issuerCountry: z.null(),
  dateOfIssue: z.string(),
  learningOutcomes: z.array(textOf),
  notionalWorkloadHours: z.number(),
  indicativeCredits: z
    .strictObject({ value: z.number(), system: z.literal("ECTS-style"), awarded: z.literal(false) })
    .nullable(),
  level: z.strictObject({ academyLevel: z.number().int(), externalFramework: z.null(), statement: textOf }),
  assessment: textOf,
  participation: textOf,
  qualityAssurance: textOf,
});

export const academyCredentialSchema = z.strictObject({
  "@context": z.array(z.string()),
  id: z.string().regex(/^urn:uuid:[0-9a-f-]{36}$/),
  type: z.tuple([z.literal("VerifiableCredential"), z.literal("OpenBadgeCredential")]),
  issuer: z.strictObject({
    id: z.string().max(80),
    type: z.tuple([z.literal("Profile")]),
    name: z.string().max(120),
    "ext:selfIssued": z.literal(true),
  }),
  validFrom: z.string().max(40),
  name: textOf,
  description: textOf,
  credentialSubject: z.strictObject({
    id: z.string().max(80),
    type: z.tuple([z.literal("AchievementSubject")]),
    identifier: z
      .array(
        z.strictObject({
          type: z.literal("IdentityObject"),
          identityHash: z.string().max(80),
          identityType: z.literal("name"),
          hashed: z.literal(true),
        }),
      )
      .max(1)
      .optional(),
    achievement: z.strictObject({
      id: z.string().max(200),
      type: z.tuple([z.literal("Achievement")]),
      achievementType: z.literal("MicroCredential"),
      name: textOf,
      description: textOf,
      criteria: z.strictObject({ narrative: textOf }),
      "ext:learningOutcomes": z.array(textOf),
    }),
  }),
  evidence: z
    .array(
      z.strictObject({
        type: z.tuple([z.literal("Evidence")]),
        id: z.string().max(80),
        name: textOf,
        genre: z.string().max(40),
        description: textOf,
      }),
    )
    .max(12),
  "ext:format": z.literal(ACADEMY_CREDENTIAL_FORMAT),
  "ext:textLanguage": z.string().max(32),
  "ext:programme": programmeRefSchema,
  "ext:module": moduleSchema,
  "ext:moduleSha256": z.string().regex(SHA256_HEX),
  "ext:entries": z.array(signedEntrySchema).min(1).max(12),
  "ext:reviews": z.array(signedReviewSchema).max(20),
  "ext:microCredential": microCredentialSchema,
  proof: z
    .strictObject({
      type: z.literal("Ed25519Signature2020"),
      created: z.string().max(40),
      verificationMethod: z.string().max(200),
      proofPurpose: z.literal("assertionMethod"),
      proofValue: z.string().regex(SIGNATURE),
    })
    .optional(),
});
export type AcademyCredential = z.infer<typeof academyCredentialSchema>;

/** What a learner hands over: the credential and, optionally, the name it was issued to. */
export const academyPayloadSchema = z.strictObject({
  v: z.literal(1),
  kind: z.literal("academy"),
  credential: z.unknown(),
  learnerName: z.string().max(200).optional(),
  salt: z.string().max(64).optional(),
});
export type AcademyPayload = {
  v: 1;
  kind: "academy";
  credential: AcademyCredential;
  learnerName?: string;
  salt?: string;
};

/* ---------- building ---------- */

export interface BuildAcademyInput {
  programme: AcademyProgramme;
  module: AcademyModule;
  entries: SignedEntry[];
  reviews: SignedReview[];
  learner: { publicKey: string; privateKey: string; penName?: string };
  /** Salted fingerprint of the learner's name (subjectIdFor), when the learner chose to add a name. */
  identityHash?: string;
  /** Language of the human-readable fields (the original of every text stays in ext:module). */
  language: string;
  now?: Date;
}

type Body = Omit<AcademyCredential, "proof" | "id" | "validFrom">;

/** Every field a person reads, rebuilt from the module definition: the verifier calls this too. */
function bodyFor(input: {
  programme: z.infer<typeof programmeRefSchema>;
  module: AcademyModule;
  moduleSha256: string;
  entries: SignedEntry[];
  reviews: SignedReview[];
  learnerDid: string;
  penName?: string;
  identityHash?: string;
  language: string;
  dateOfIssue: string;
}): Body {
  const { module: mod, language } = input;
  const text = (t: Record<string, string>) => pickText(t as { en: string }, language).text;
  const title = text(mod.title);
  const outcomes = mod.outcomes.map((o) => text(o));
  const required = mod.review.requiredSignatures;
  const statement = `Self-issued by the learner and signed by the learner's own key, with the signed approval of ${required} reviewer(s). Not issued by a school or any institution.`;
  const evidenceItems = mod.evidence.filter((e) => e.kind !== "assessment");
  return {
    "@context": OB3_CONTEXT,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    issuer: {
      id: input.learnerDid,
      type: ["Profile"],
      name: input.penName ?? SELF_ISSUED_NAME,
      "ext:selfIssued": true,
    },
    name: `${title} — micro-credential (self-issued)`,
    description: `A record of learning kept by the learner, from the Academy of ${project.name}. A signature proves who issued this record and that it was not changed; it does not decide what the record is worth.`,
    credentialSubject: {
      id: input.learnerDid,
      type: ["AchievementSubject"],
      ...(input.identityHash
        ? {
            identifier: [
              {
                type: "IdentityObject" as const,
                identityHash: input.identityHash,
                identityType: "name" as const,
                hashed: true as const,
              },
            ],
          }
        : {}),
      achievement: {
        id: `urn:${project.slug}:academy:${input.programme.id}:${input.programme.edition}:${mod.id}`,
        type: ["Achievement"],
        achievementType: "MicroCredential",
        name: title,
        description: text(mod.description),
        criteria: {
          narrative: `Every evidence item of the module (${evidenceItems.map((e) => text(e.title)).join("; ")}) was completed and signed by the learner, and ${required} distinct reviewers other than the learner signed their approval of that evidence.`,
        },
        "ext:learningOutcomes": outcomes,
      },
    },
    evidence: input.entries.map((entry) => {
      const item = mod.evidence.find((e) => e.id === entry.evidence);
      return {
        type: ["Evidence"],
        id: `urn:sha256:${entry.artefactSha256}`,
        name: item ? text(item.title) : entry.evidence,
        genre: entry.proof,
        description: item ? text(item.task) : "",
      };
    }),
    "ext:format": ACADEMY_CREDENTIAL_FORMAT,
    "ext:textLanguage": language,
    "ext:programme": input.programme,
    "ext:module": mod,
    "ext:moduleSha256": input.moduleSha256,
    "ext:entries": input.entries,
    "ext:reviews": input.reviews,
    "ext:microCredential": {
      standard: EU_RECOMMENDATION,
      learner: { id: input.learnerDid, ...(input.identityHash ? { identityHash: input.identityHash } : {}) },
      title,
      issuer: { id: input.learnerDid, type: "self-issued", statement },
      issuerCountry: null,
      dateOfIssue: input.dateOfIssue,
      learningOutcomes: outcomes,
      notionalWorkloadHours: mod.workloadHours,
      indicativeCredits: mod.indicativeCredits
        ? { value: mod.indicativeCredits, system: "ECTS-style", awarded: false }
        : null,
      level: {
        academyLevel: mod.level,
        externalFramework: null,
        statement: `Academy level ${mod.level}. No level of a national or European qualifications framework is claimed.`,
      },
      assessment: `Peer review: the learner's evidence was read and approved by ${required} distinct reviewers, each signing with their own key.`,
      participation: text(input.programme.participation),
      qualityAssurance: text(input.programme.qualityAssurance),
    },
  };
}

function programmeRef(programme: AcademyProgramme): z.infer<typeof programmeRefSchema> {
  return {
    id: programme.id,
    edition: programme.edition,
    title: programme.title,
    level: programme.level,
    participation: programme.participation,
    qualityAssurance: programme.qualityAssurance,
  };
}

function proofText(credential: Omit<AcademyCredential, "proof">): Uint8Array {
  return utf8(canonicalize(credential));
}

/** Builds and signs the credential with the learner's key. Only the reviews that count are kept. */
export async function buildAcademyCredential(input: BuildAcademyInput): Promise<AcademyCredential> {
  const now = input.now ?? new Date();
  const moduleSha256 = await moduleDigest(input.programme, input.module);
  const entriesSha256 = await entriesDigest(input.entries);
  const judged = await judgeReviews(input.reviews, {
    learner: input.learner.publicKey,
    programme: input.programme.id,
    edition: input.programme.edition,
    module: input.module.id,
    moduleSha256,
    entriesSha256,
  });
  const reviews = judged.filter((j) => j.verdict === "counted").map((j) => j.review);
  if (reviews.length < input.module.review.requiredSignatures)
    throw new Error("academy: not enough reviewer signatures");
  const learnerDid = didKeyOf(input.learner.publicKey);
  const penName = input.learner.penName?.trim() || undefined;
  const unsigned = {
    id: `urn:uuid:${crypto.randomUUID()}`,
    validFrom: now.toISOString(),
    ...bodyFor({
      programme: programmeRef(input.programme),
      module: input.module,
      moduleSha256,
      entries: input.entries,
      reviews,
      learnerDid,
      penName,
      identityHash: input.identityHash,
      language: input.language,
      dateOfIssue: now.toISOString().slice(0, 10),
    }),
  };
  const signature = await ed.signAsync(proofText(unsigned), fromBase64Url(input.learner.privateKey));
  return {
    ...unsigned,
    proof: {
      type: "Ed25519Signature2020",
      created: now.toISOString(),
      verificationMethod: `${learnerDid}#${learnerDid.slice("did:key:".length)}`,
      proofPurpose: "assertionMethod",
      proofValue: toBase64Url(signature),
    },
  };
}

/* ---------- verifying ---------- */

/**
 * - self-issued: the learner's signature holds, every field matches the module, and at least the
 *   required number of distinct reviewers (not the learner) approved this very evidence.
 * - incomplete: signed and intact, but fewer reviewers count than the module requires.
 * - tampered: signed, but a field does not match what the module definition and the evidence
 *   say (a changed outcome, title, count or entry).
 * - invalid-signature: the learner's signature does not hold, or the record is not one.
 */
export type AcademyStatus = "self-issued" | "incomplete" | "tampered" | "invalid-signature";

export interface AcademyReviewer {
  publicKey: string;
  penName?: string;
  verdict: ReviewVerdict;
}

export interface AcademyVerification {
  status: AcademyStatus;
  credential: AcademyCredential | null;
  learnerKey: string | null;
  reviewers: AcademyReviewer[];
  counted: number;
  required: number;
  /** The learner's name, only when the payload carries one that matches the credential's fingerprint. */
  learnerName: string | null;
}

const failed = (status: AcademyStatus, credential: AcademyCredential | null = null): AcademyVerification => ({
  status,
  credential,
  learnerKey: null,
  reviewers: [],
  counted: 0,
  required: 0,
  learnerName: null,
});

export async function verifyAcademyCredential(
  raw: unknown,
  holder: { learnerName?: string; salt?: string } = {},
): Promise<AcademyVerification> {
  const parsed = academyCredentialSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.proof) return failed("invalid-signature");
  const credential = parsed.data;
  const proof = credential.proof!;
  const learnerKey = publicKeyOfDid(credential.issuer.id);
  if (
    !learnerKey ||
    !PUBLIC_KEY.test(learnerKey) ||
    credential.credentialSubject.id !== credential.issuer.id ||
    proof.verificationMethod.split("#")[0] !== credential.issuer.id
  )
    return failed("invalid-signature", credential);

  const { proof: _proof, ...unsigned } = credential;
  void _proof;
  let signed = false;
  try {
    signed = await ed.verifyAsync(fromBase64Url(proof.proofValue), proofText(unsigned), fromBase64Url(learnerKey));
  } catch {
    signed = false;
  }
  if (!signed) return failed("invalid-signature", credential);

  const mod = credential["ext:module"];
  const programme = credential["ext:programme"];
  const required = mod.review.requiredSignatures;
  const entries = credential["ext:entries"];
  const moduleSha256 = await moduleDigest(programme, mod);
  const entriesSha256 = await entriesDigest(entries);
  const judged = await judgeReviews(credential["ext:reviews"], {
    learner: learnerKey,
    programme: programme.id,
    edition: programme.edition,
    module: mod.id,
    moduleSha256,
    entriesSha256,
  });
  const reviewers = judged.map(({ review, verdict }) => ({
    publicKey: review.reviewer,
    penName: review.penName,
    verdict,
  }));
  const counted = reviewers.filter((r) => r.verdict === "counted").length;

  let learnerName: string | null = null;
  const identityHash = credential.credentialSubject.identifier?.[0]?.identityHash;
  if (
    identityHash &&
    holder.learnerName &&
    holder.salt &&
    (await subjectIdFor(holder.learnerName, holder.salt)) === identityHash
  )
    learnerName = holder.learnerName;
  const result = { credential, learnerKey, reviewers, counted, required, learnerName };

  // Every entry signed by the learner, about this module text, covering every evidence item once.
  const needed = mod.evidence.filter((e) => e.kind !== "assessment");
  const entriesHold =
    entries.length === needed.length &&
    needed.every((item) => entries.filter((e) => e.evidence === item.id && e.proof === item.proof).length === 1) &&
    entries.every(
      (e) =>
        e.learner === learnerKey &&
        e.programme === programme.id &&
        e.edition === programme.edition &&
        e.module === mod.id &&
        e.moduleSha256 === moduleSha256,
    );
  let entriesSigned = entriesHold;
  for (const entry of entries) if (entriesSigned && !(await verifyEntry(entry))) entriesSigned = false;

  const expected = bodyFor({
    programme,
    module: mod,
    moduleSha256,
    entries,
    reviews: credential["ext:reviews"],
    learnerDid: credential.issuer.id,
    penName: credential.issuer.name,
    identityHash,
    language: credential["ext:textLanguage"],
    dateOfIssue: credential["ext:microCredential"].dateOfIssue,
  });
  const { id: _id, validFrom: _validFrom, ...actual } = unsigned;
  void _id;
  void _validFrom;
  const fieldsHold =
    canonicalize(actual) === canonicalize(expected) &&
    credential["ext:moduleSha256"] === moduleSha256 &&
    credential.validFrom.slice(0, 10) === credential["ext:microCredential"].dateOfIssue;
  if (!fieldsHold || !entriesSigned) return { ...result, status: "tampered" };
  return { ...result, status: counted >= required ? "self-issued" : "incomplete" };
}

/* ---------- carrying ---------- */

/** Longest encoded Academy payload accepted from a link (it carries the module definition). */
export const MAX_ACADEMY_ENCODED = 256 * 1024;

export async function encodeAcademyPayload(payload: AcademyPayload): Promise<string> {
  return compressToBase64Url(JSON.stringify(payload));
}

export function parseAcademyPayload(raw: unknown): AcademyPayload {
  const parsed = academyPayloadSchema.parse(raw);
  return parsed as AcademyPayload;
}

export async function decodeAcademyPayload(encoded: string): Promise<AcademyPayload> {
  if (encoded.length > MAX_ACADEMY_ENCODED) throw new Error("not an academy payload");
  return parseAcademyPayload(JSON.parse(await decompressFromBase64Url(encoded, 1024 * 1024)));
}

export function academyVerificationUrl(origin: string, encoded: string): string {
  return `${origin.replace(/\/$/, "")}/verify#a=${encoded}`;
}
