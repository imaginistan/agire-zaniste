/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import * as ed from "@noble/ed25519";
import { describe, expect, it } from "vitest";
import { prepareSubject } from "@/credentials/credential";
import { canonicalize, fromBase64Url, toBase64Url, utf8 } from "@/credentials/encoding";
import {
  buildAcademyCredential,
  decodeAcademyPayload,
  didKeyOf,
  encodeAcademyPayload,
  publicKeyOfDid,
  verifyAcademyCredential,
  type AcademyCredential,
} from "@/credentials/academy";
import { moduleDigest, signEntry } from "@/engine/academy/record";
import { approve, completeEvidence, keys, practice, programme } from "@/engine/academy/__tests__/fixture";

async function issued() {
  const k = await keys();
  const { entries, claim } = await completeEvidence(k.learner);
  const reviews = [await approve(claim, k.reviewerA, "Rojda"), await approve(claim, k.reviewerB)];
  const credential = await buildAcademyCredential({
    programme,
    module: practice,
    entries,
    reviews,
    learner: { ...k.learner, penName: "Hêvî" },
    language: "tr",
  });
  return { k, entries, claim, reviews, credential };
}

/** Signs a changed credential again with the learner's key, as a forger who holds that key would. */
async function resign(credential: AcademyCredential, privateKey: string): Promise<AcademyCredential> {
  const { proof, ...unsigned } = credential;
  const value = await ed.signAsync(utf8(canonicalize(unsigned)), fromBase64Url(privateKey));
  return { ...unsigned, proof: { ...proof!, proofValue: toBase64Url(value) } };
}

describe("Academy micro-credentials", () => {
  it("round-trips a key through did:key", async () => {
    const { k } = await issued();
    expect(publicKeyOfDid(didKeyOf(k.learner.publicKey))).toBe(k.learner.publicKey);
    expect(publicKeyOfDid("did:key:zNotAKey")).toBeNull();
  });

  it("is self-issued, carries the standard elements and is never a school's credential", async () => {
    const { credential, k } = await issued();
    const result = await verifyAcademyCredential(credential);
    expect(result.status).toBe("self-issued");
    expect(result.counted).toBe(2);
    expect(result.learnerKey).toBe(k.learner.publicKey);
    const mc = credential["ext:microCredential"];
    expect(mc.learningOutcomes).toEqual(practice.outcomes.map((o) => o.tr));
    expect(mc.notionalWorkloadHours).toBe(12);
    expect(mc.indicativeCredits).toEqual({ value: 0.5, system: "ECTS-style", awarded: false });
    expect(mc.issuer.type).toBe("self-issued");
    expect(mc.level.externalFramework).toBeNull();
    expect(mc.assessment).toMatch(/2 distinct reviewers/);
    expect(credential.issuer.id).toBe(credential.credentialSubject.id);
    expect(credential.credentialSubject.achievement.achievementType).toBe("MicroCredential");
    expect(JSON.stringify(credential)).not.toMatch(/universit|degree|diploma/i);
  });

  it("refuses to build without enough reviewers", async () => {
    const k = await keys();
    const { entries, claim } = await completeEvidence(k.learner);
    await expect(
      buildAcademyCredential({
        programme,
        module: practice,
        entries,
        reviews: [await approve(claim, k.reviewerA)],
        learner: k.learner,
        language: "en",
      }),
    ).rejects.toThrow();
  });

  it("forgery: a removed reviewer signature breaks the learner's signature, and re-signing leaves it incomplete", async () => {
    const { credential, k } = await issued();
    const removed = { ...credential, "ext:reviews": credential["ext:reviews"].slice(0, 1) };
    expect((await verifyAcademyCredential(removed)).status).toBe("invalid-signature");
    const resigned = await verifyAcademyCredential(await resign(removed, k.learner.privateKey));
    expect(resigned.status).toBe("incomplete");
    expect(resigned.counted).toBe(1);
  });

  it("forgery: a changed outcome text is caught, whether or not the learner signs again", async () => {
    const { credential, k } = await issued();
    const shown = structuredClone(credential);
    shown["ext:microCredential"].learningOutcomes[0] = "Runs a whole school alone.";
    expect((await verifyAcademyCredential(shown)).status).toBe("invalid-signature");
    expect((await verifyAcademyCredential(await resign(shown, k.learner.privateKey))).status).toBe("tampered");

    const defined = structuredClone(credential);
    defined["ext:module"].outcomes[0] = { en: "Runs a whole school alone.", tr: "Tek başına bütün bir okulu yönetir." };
    defined["ext:moduleSha256"] = await moduleDigest(programme, defined["ext:module"]);
    const result = await verifyAcademyCredential(await resign(defined, k.learner.privateKey));
    expect(result.status).toBe("tampered");
    expect(result.counted).toBe(0);
  });

  it("forgery: a reviewer signing their own work does not count", async () => {
    const k = await keys();
    const { entries, claim } = await completeEvidence(k.learner);
    const { signReview } = await import("@/engine/academy/record");
    const a = await approve(claim, k.reviewerA);
    const { sig: _s, ...body } = a;
    void _s;
    const self = await signReview({ ...body, reviewer: k.learner.publicKey }, k.learner.privateKey);
    await expect(
      buildAcademyCredential({
        programme,
        module: practice,
        entries,
        reviews: [a, self],
        learner: k.learner,
        language: "en",
      }),
    ).rejects.toThrow();
    const real = await buildAcademyCredential({
      programme,
      module: practice,
      entries,
      reviews: [a, await approve(claim, k.reviewerB)],
      learner: k.learner,
      language: "en",
    });
    const forged = await resign({ ...real, "ext:reviews": [a, self] }, k.learner.privateKey);
    const result = await verifyAcademyCredential(forged);
    expect(result.status).toBe("incomplete");
    expect(result.reviewers.map((r) => r.verdict)).toEqual(["counted", "self-review"]);
  });

  it("forgery: the same reviewer twice counts once", async () => {
    const k = await keys();
    const { entries, claim } = await completeEvidence(k.learner);
    const a1 = await approve(claim, k.reviewerA, "One");
    const a2 = await approve(claim, k.reviewerA, "Two");
    await expect(
      buildAcademyCredential({
        programme,
        module: practice,
        entries,
        reviews: [a1, a2],
        learner: k.learner,
        language: "en",
      }),
    ).rejects.toThrow();
    const real = await buildAcademyCredential({
      programme,
      module: practice,
      entries,
      reviews: [a1, await approve(claim, k.reviewerB)],
      learner: k.learner,
      language: "en",
    });
    const result = await verifyAcademyCredential(
      await resign({ ...real, "ext:reviews": [a1, a2] }, k.learner.privateKey),
    );
    expect(result.status).toBe("incomplete");
    expect(result.counted).toBe(1);
    expect(result.reviewers.map((r) => r.verdict)).toEqual(["counted", "duplicate"]);
  });

  it("forgery: an entry that is not the learner's, or a swapped issuer key, is rejected", async () => {
    const { credential, k } = await issued();
    const stranger = await keys();
    const foreign = await signEntry(
      { ...credential["ext:entries"][1], learner: stranger.learner.publicKey, sig: undefined } as never,
      stranger.learner.privateKey,
    ).catch(() => null);
    expect(foreign).toBeNull();
    const swapped = { ...credential, issuer: { ...credential.issuer, id: didKeyOf(stranger.learner.publicKey) } };
    expect((await verifyAcademyCredential(swapped)).status).toBe("invalid-signature");
    void k;
  });

  it("travels in a link and shows the name only when it matches the fingerprint", async () => {
    const k = await keys();
    const { entries, claim } = await completeEvidence(k.learner);
    const { salt, subjectId } = await prepareSubject("Rêzan Azad");
    const credential = await buildAcademyCredential({
      programme,
      module: practice,
      entries,
      reviews: [await approve(claim, k.reviewerA), await approve(claim, k.reviewerB)],
      learner: k.learner,
      identityHash: subjectId,
      language: "en",
    });
    const decoded = await decodeAcademyPayload(
      await encodeAcademyPayload({ v: 1, kind: "academy", credential, learnerName: "Rêzan Azad", salt }),
    );
    expect((await verifyAcademyCredential(decoded.credential, decoded)).learnerName).toBe("Rêzan Azad");
    expect(
      (await verifyAcademyCredential(decoded.credential, { learnerName: "Someone Else", salt })).learnerName,
    ).toBeNull();
    expect((await verifyAcademyCredential({ hello: "world" })).status).toBe("invalid-signature");
  });
});
