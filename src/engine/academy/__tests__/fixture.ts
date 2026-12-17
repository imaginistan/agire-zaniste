/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Shared test fixture: the first programme, keys, and a module whose evidence is complete. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { programmeSchema, type AcademyModule, type AcademyProgramme } from "@/content/schema/academy.schema";
import { readConfirmation, reflection } from "@/engine/academy/artefacts";
import {
  makeEntry,
  makeReview,
  moduleDigest,
  readingDigest,
  type EvidenceClaim,
  type SignedEntry,
} from "@/engine/academy/record";
import { generateAgirKey } from "@/lib/agir/sign";

export const programme: AcademyProgramme = programmeSchema.parse(
  JSON.parse(
    readFileSync(join(process.cwd(), "content", "academy", "programmes", "mother-tongue-teaching.json"), "utf8"),
  ),
);
export const practice: AcademyModule = programme.modules.find((m) => m.id === "classroom-practice")!;

export const REFLECTION = "We played the colours lesson with a small group. ".repeat(20);

export async function keys() {
  return {
    learner: await generateAgirKey(),
    reviewerA: await generateAgirKey(),
    reviewerB: await generateAgirKey(),
    reviewerC: await generateAgirKey(),
  };
}

/** Signed entries for every evidence item of the practice module, and the artefacts by hash. */
export async function completeEvidence(learner: { publicKey: string; privateKey: string }) {
  const moduleSha256 = await moduleDigest(programme, practice);
  const read = readConfirmation({
    moduleSha256,
    readingSha256: await readingDigest(practice.reading.text.en),
    language: "en",
    confirmed: true,
  });
  const item = practice.evidence.find((e) => e.proof === "reflection")!;
  const written = reflection(REFLECTION, item);
  if (!read.ok || !written.ok) throw new Error("fixture artefacts");
  const entries: SignedEntry[] = [
    await makeEntry({
      programme,
      module: practice,
      evidence: "reading",
      proof: "read-confirmation",
      artefactText: read.text,
      learner: learner.publicKey,
      privateKey: learner.privateKey,
    }),
    await makeEntry({
      programme,
      module: practice,
      evidence: "reflection",
      proof: "reflection",
      artefactText: written.text,
      learner: learner.publicKey,
      privateKey: learner.privateKey,
    }),
  ];
  const claim: EvidenceClaim = {
    type: "academy-claim",
    v: 1,
    programme: programme.id,
    edition: programme.edition,
    module: practice.id,
    moduleSha256,
    learner: learner.publicKey,
    entries,
  };
  const artefacts = new Map<string, string>([
    [entries[0].artefactSha256, read.text],
    [entries[1].artefactSha256, written.text],
  ]);
  return { entries, claim, artefacts, moduleSha256 };
}

export function approve(claim: EvidenceClaim, reviewer: { publicKey: string; privateKey: string }, penName?: string) {
  return makeReview(claim, { approve: true }, { ...reviewer, penName });
}
