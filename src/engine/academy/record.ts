/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The learning record ("öğrenme dosyası") of the Academy: what a person completed and the
 * evidence for it. It lives on the person's device only. Pure logic: digests, signed entries,
 * reviewer signatures, and the rules that decide when a module is complete.
 *
 *  - An entry says "the holder of this key completed evidence item E of module M with the
 *    artefact whose SHA-256 is H, on day D", signed by the learner's key.
 *  - A review says "the holder of this key read the evidence whose entries hash to X for module M
 *    (whose definition hashes to Y) of the learner with key L, and approves it" (or declines it,
 *    with a reason), signed by the reviewer's key.
 *  - A module is complete when every reading and assignment item has a valid entry and the
 *    module's required number of distinct reviewers approved exactly those entries. A reviewer
 *    whose key is the learner's never counts, and one key counts once however often it signs.
 *
 * Everything that arrives from another device is parsed with the Zod schemas below first.
 */
import { z } from "zod";
import { canonicalize, sha256Hex } from "@/credentials/encoding";
import type { AcademyModule, AcademyProgramme, ProofType } from "@/content/schema/academy.schema";
import { PROOF_TYPES } from "@/content/schema/academy.schema";
import { PUBLIC_KEY, SHA256_HEX, SIGNATURE, dayOf, signBody, verifyBody } from "@/engine/academy/signing";

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const EDITION = /^[0-9]{4}-[0-9]+$/;

export const PEN_NAME_MAX = 60;
export const REASON_MIN = 10;
export const REASON_MAX = 2000;

/* ---------- module identity ---------- */

/** The SHA-256 of a module as published: programme id and edition plus the whole module definition. */
export function moduleDigest(
  programme: Pick<AcademyProgramme, "id" | "edition">,
  module: AcademyModule,
): Promise<string> {
  return sha256Hex(canonicalize({ programme: programme.id, edition: programme.edition, module }));
}

/** The SHA-256 of a reading text as shown in one language. */
export function readingDigest(text: string): Promise<string> {
  return sha256Hex(text);
}

/* ---------- entries ---------- */

export const entryBodySchema = z.strictObject({
  v: z.literal(1),
  programme: z.string().regex(SLUG).max(64),
  edition: z.string().regex(EDITION),
  module: z.string().regex(SLUG).max(64),
  moduleSha256: z.string().regex(SHA256_HEX),
  evidence: z.string().regex(SLUG).max(64),
  proof: z.enum(PROOF_TYPES),
  artefactSha256: z.string().regex(SHA256_HEX),
  learner: z.string().regex(PUBLIC_KEY),
  day: z.string().regex(DAY),
});
export type EntryBody = z.infer<typeof entryBodySchema>;
export const signedEntrySchema = entryBodySchema.extend({ sig: z.string().regex(SIGNATURE) });
export type SignedEntry = z.infer<typeof signedEntrySchema>;

function entryBody(entry: SignedEntry): EntryBody {
  const { sig: _sig, ...body } = entry;
  void _sig;
  return body;
}

export async function signEntry(body: EntryBody, privateKey: string): Promise<SignedEntry> {
  const checked = entryBodySchema.parse(body);
  return { ...checked, sig: await signBody("entry", checked, privateKey) };
}

export function verifyEntry(entry: SignedEntry): Promise<boolean> {
  return verifyBody("entry", entryBody(entry), entry.sig, entry.learner);
}

/** The newest entry per evidence item of one module, sorted by evidence id (the order that is hashed). */
export function moduleEntries(entries: readonly SignedEntry[], programme: string, module: string): SignedEntry[] {
  const latest = new Map<string, SignedEntry>();
  for (const entry of entries) {
    if (entry.programme !== programme || entry.module !== module) continue;
    const seen = latest.get(entry.evidence);
    if (!seen || seen.day <= entry.day) latest.set(entry.evidence, entry);
  }
  return [...latest.values()].sort((a, b) => (a.evidence < b.evidence ? -1 : a.evidence > b.evidence ? 1 : 0));
}

/** What reviewers sign: the hash of exactly these entries, signatures included. */
export function entriesDigest(entries: readonly SignedEntry[]): Promise<string> {
  const sorted = [...entries].sort((a, b) => (a.evidence < b.evidence ? -1 : a.evidence > b.evidence ? 1 : 0));
  return sha256Hex(canonicalize(sorted));
}

/* ---------- reviews ---------- */

const reviewFields = z.strictObject({
  v: z.literal(1),
  decision: z.enum(["approve", "decline"]),
  reason: z.string().min(REASON_MIN).max(REASON_MAX).optional(),
  programme: z.string().regex(SLUG).max(64),
  edition: z.string().regex(EDITION),
  module: z.string().regex(SLUG).max(64),
  moduleSha256: z.string().regex(SHA256_HEX),
  entriesSha256: z.string().regex(SHA256_HEX),
  learner: z.string().regex(PUBLIC_KEY),
  reviewer: z.string().regex(PUBLIC_KEY),
  penName: z.string().trim().min(1).max(PEN_NAME_MAX).optional(),
  day: z.string().regex(DAY),
});
const declineNeedsReason = (r: { decision: string; reason?: string }) => r.decision === "approve" || !!r.reason;
export const reviewBodySchema = reviewFields.refine(declineNeedsReason, {
  message: "a declined review needs a reason",
  path: ["reason"],
});
export type ReviewBody = z.infer<typeof reviewBodySchema>;
export const signedReviewSchema = reviewFields
  .extend({ sig: z.string().regex(SIGNATURE) })
  .refine(declineNeedsReason, { message: "a declined review needs a reason", path: ["reason"] });
export type SignedReview = z.infer<typeof signedReviewSchema>;

function reviewBody(review: SignedReview): ReviewBody {
  const { sig: _sig, ...body } = review;
  void _sig;
  return body;
}

export async function signReview(body: ReviewBody, privateKey: string): Promise<SignedReview> {
  const checked = reviewBodySchema.parse(body);
  return { ...checked, sig: await signBody("review", checked, privateKey) };
}

export function verifyReview(review: SignedReview): Promise<boolean> {
  return verifyBody("review", reviewBody(review), review.sig, review.reviewer);
}

export interface ReviewTarget {
  learner: string;
  programme: string;
  edition: string;
  module: string;
  moduleSha256: string;
  entriesSha256: string;
}

export type ReviewVerdict = "counted" | "duplicate" | "self-review" | "declined" | "other-evidence" | "bad-signature";

/**
 * Judges every review against one target. A review counts when its signature is valid, it
 * approves, its reviewer is not the learner, it names exactly this module text and these
 * entries, and its reviewer has not already been counted.
 */
export async function judgeReviews(
  reviews: readonly SignedReview[],
  target: ReviewTarget,
): Promise<{ review: SignedReview; verdict: ReviewVerdict }[]> {
  const counted = new Set<string>();
  const out: { review: SignedReview; verdict: ReviewVerdict }[] = [];
  for (const review of reviews) {
    let verdict: ReviewVerdict;
    if (!(await verifyReview(review))) verdict = "bad-signature";
    else if (review.reviewer === target.learner) verdict = "self-review";
    else if (
      review.learner !== target.learner ||
      review.programme !== target.programme ||
      review.edition !== target.edition ||
      review.module !== target.module ||
      review.moduleSha256 !== target.moduleSha256 ||
      review.entriesSha256 !== target.entriesSha256
    )
      verdict = "other-evidence";
    else if (review.decision !== "approve") verdict = "declined";
    else if (counted.has(review.reviewer)) verdict = "duplicate";
    else {
      verdict = "counted";
      counted.add(review.reviewer);
    }
    out.push({ review, verdict });
  }
  return out;
}

export async function countApprovals(reviews: readonly SignedReview[], target: ReviewTarget): Promise<number> {
  return (await judgeReviews(reviews, target)).filter((j) => j.verdict === "counted").length;
}

/* ---------- module status ---------- */

export interface ModuleStatus {
  moduleSha256: string;
  /** Evidence ids (reading and assignment) with a valid entry for this module text. */
  done: string[];
  /** Evidence ids still missing. */
  missing: string[];
  entries: SignedEntry[];
  entriesSha256: string;
  approvals: number;
  required: number;
  /** All evidence present and enough distinct reviewers approved it. */
  complete: boolean;
  /** All evidence present: ready to hand to reviewers. */
  readyForReview: boolean;
}

export async function moduleStatus(
  programme: Pick<AcademyProgramme, "id" | "edition">,
  module: AcademyModule,
  learner: string | null,
  entries: readonly SignedEntry[],
  reviews: readonly SignedReview[],
): Promise<ModuleStatus> {
  const moduleSha256 = await moduleDigest(programme, module);
  const valid: SignedEntry[] = [];
  for (const entry of moduleEntries(entries, programme.id, module.id)) {
    const item = module.evidence.find((e) => e.id === entry.evidence);
    if (
      !item ||
      item.proof !== entry.proof ||
      entry.moduleSha256 !== moduleSha256 ||
      entry.edition !== programme.edition
    )
      continue;
    if (learner && entry.learner !== learner) continue;
    if (await verifyEntry(entry)) valid.push(entry);
  }
  const needed = module.evidence.filter((e) => e.kind !== "assessment").map((e) => e.id);
  const done = needed.filter((id) => valid.some((e) => e.evidence === id));
  const missing = needed.filter((id) => !done.includes(id));
  const entriesSha256 = await entriesDigest(valid);
  const approvals =
    learner && missing.length === 0
      ? await countApprovals(reviews, {
          learner,
          programme: programme.id,
          edition: programme.edition,
          module: module.id,
          moduleSha256,
          entriesSha256,
        })
      : 0;
  const required = module.review.requiredSignatures;
  return {
    moduleSha256,
    done,
    missing,
    entries: valid,
    entriesSha256,
    approvals,
    required,
    complete: missing.length === 0 && approvals >= required,
    readyForReview: missing.length === 0 && valid.length > 0,
  };
}

/* ---------- the evidence claim a learner hands to a reviewer ---------- */

export const claimSchema = z.strictObject({
  type: z.literal("academy-claim"),
  v: z.literal(1),
  programme: z.string().regex(SLUG).max(64),
  edition: z.string().regex(EDITION),
  module: z.string().regex(SLUG).max(64),
  moduleSha256: z.string().regex(SHA256_HEX),
  learner: z.string().regex(PUBLIC_KEY),
  penName: z.string().trim().min(1).max(PEN_NAME_MAX).optional(),
  entries: z.array(signedEntrySchema).min(1).max(12),
});
export type EvidenceClaim = z.infer<typeof claimSchema>;

export type ClaimProblem =
  | "entry-signature"
  | "entry-mismatch"
  | "artefact-missing"
  | "artefact-changed"
  | "module-unknown"
  | "module-changed"
  | "evidence-missing";

/**
 * Checks a claim on the reviewer's device: every entry signed by the learner and about this
 * module, every artefact present with the hash its entry names, and the module text the same as
 * the one this device publishes. An empty list means the reviewer may sign.
 */
export async function checkClaim(
  claim: EvidenceClaim,
  artefacts: ReadonlyMap<string, string>,
  local: { programme: Pick<AcademyProgramme, "id" | "edition">; module: AcademyModule } | null,
): Promise<ClaimProblem[]> {
  const problems = new Set<ClaimProblem>();
  if (!local) problems.add("module-unknown");
  else if (
    local.programme.edition !== claim.edition ||
    (await moduleDigest(local.programme, local.module)) !== claim.moduleSha256
  )
    problems.add("module-changed");
  for (const entry of claim.entries) {
    if (
      entry.learner !== claim.learner ||
      entry.programme !== claim.programme ||
      entry.module !== claim.module ||
      entry.moduleSha256 !== claim.moduleSha256 ||
      entry.edition !== claim.edition
    )
      problems.add("entry-mismatch");
    if (!(await verifyEntry(entry))) problems.add("entry-signature");
    const text = artefacts.get(entry.artefactSha256);
    if (text === undefined) problems.add("artefact-missing");
    else if ((await sha256Hex(text)) !== entry.artefactSha256) problems.add("artefact-changed");
  }
  if (local) {
    const needed = local.module.evidence.filter((e) => e.kind !== "assessment").map((e) => e.id);
    if (needed.some((id) => !claim.entries.some((e) => e.evidence === id))) problems.add("evidence-missing");
  }
  return [...problems];
}

/* ---------- making entries and reviews ---------- */

export interface NewEntryInput {
  programme: Pick<AcademyProgramme, "id" | "edition">;
  module: AcademyModule;
  evidence: string;
  proof: ProofType;
  artefactText: string;
  learner: string;
  privateKey: string;
  now?: Date;
}

export async function makeEntry(input: NewEntryInput): Promise<SignedEntry> {
  return signEntry(
    {
      v: 1,
      programme: input.programme.id,
      edition: input.programme.edition,
      module: input.module.id,
      moduleSha256: await moduleDigest(input.programme, input.module),
      evidence: input.evidence,
      proof: input.proof,
      artefactSha256: await sha256Hex(input.artefactText),
      learner: input.learner,
      day: dayOf(input.now ?? new Date()),
    },
    input.privateKey,
  );
}

export async function makeReview(
  claim: EvidenceClaim,
  decision: { approve: true } | { approve: false; reason: string },
  reviewer: { publicKey: string; privateKey: string; penName?: string },
  now: Date = new Date(),
): Promise<SignedReview> {
  if (reviewer.publicKey === claim.learner) throw new Error("academy: a learner cannot review their own evidence");
  const penName = reviewer.penName?.trim() || undefined;
  return signReview(
    {
      v: 1,
      decision: decision.approve ? "approve" : "decline",
      ...(decision.approve ? {} : { reason: decision.reason.trim() }),
      programme: claim.programme,
      edition: claim.edition,
      module: claim.module,
      moduleSha256: claim.moduleSha256,
      entriesSha256: await entriesDigest(claim.entries),
      learner: claim.learner,
      reviewer: reviewer.publicKey,
      ...(penName ? { penName } : {}),
      day: dayOf(now),
    },
    reviewer.privateKey,
  );
}

/** Adds reviews to a list, dropping exact repeats (same reviewer, same evidence, same decision). */
export function mergeReviews(existing: readonly SignedReview[], incoming: readonly SignedReview[]): SignedReview[] {
  const key = (r: SignedReview) => `${r.reviewer}|${r.module}|${r.entriesSha256}|${r.decision}`;
  const map = new Map(existing.map((r) => [key(r), r]));
  for (const r of incoming) map.set(key(r), r);
  return [...map.values()];
}
