/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { buildCredential, credentialLevel, moduleDefinition, normalizeName, prepareSubject, subjectIdFor, type ModuleDefinition } from "@/credentials/credential";
import { canonicalize, compressToBase64Url, randomSalt, sha256Hex, toBase64Url } from "@/credentials/encoding";
import { publicKeyFromPrivate, signCredential, verifyCredentialSignature } from "@/credentials/sign";
import { signRequestSchema } from "@/credentials/sign-request";
import type { OpenBadgeCredential } from "@/credentials/types";
import { decodeDiplomaPayload, encodeDiplomaPayload, verifyDiploma, type VerifyDeps } from "@/credentials/verify";
import { parseStructuredLesson } from "@/lib/llm/structured-parser";

const destpek: ModuleDefinition = {
  language: { code: "ku-kurmanji", name: "Kurmancî" },
  level: 1,
  title: "Destpêk",
  cefr: { targetCode: "pre-A1", provisional: true },
  lessons: [
    { id: "reng", title: "Reng" },
    { id: "hejmar", title: "Hejmar" },
  ],
};
const OWN = { url: "https://school.example", name: "Agirê Zanistê" };
const OWN_ID = `${OWN.url}/.well-known/issuer.json`;

const newKey = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

function deps(ownKey: string | null, extra: Partial<VerifyDeps> = {}): VerifyDeps {
  return {
    ownIssuerId: OWN_ID,
    ownIssuerName: OWN.name,
    ownPublicKey: async () => ownKey,
    trusted: [],
    foreignPublicKey: async () => null,
    ...extra,
  };
}

async function signedDiploma(privateKey: string, issuer = OWN, learnerName = "Rojîn Demir") {
  const { salt, subjectId } = await prepareSubject(learnerName);
  const credential = await signCredential(buildCredential({ subjectId, module: destpek, issuer }), privateKey);
  return { credential, learnerName, salt, v: 2 };
}

describe("credentials", () => {
  it("builds an OB3 credential with neither the learner's name nor the salt", async () => {
    const { salt, subjectId } = await prepareSubject("  Rojîn  Demir ");
    const credential = buildCredential({ subjectId, module: destpek, issuer: OWN });
    const json = JSON.stringify(credential);
    expect(json).not.toContain("Rojîn");
    expect(json).not.toContain(salt);
    expect(credential["ext:subjectSalt"]).toBeUndefined();
    expect(credential["ext:format"]).toBe(2);
    expect(credential.credentialSubject.id).toMatch(/^urn:sha256:[0-9a-f]{64}$/);
    expect(credential.issuer.name).toBe(OWN.name);
    // No progress data in what is signed: lesson ids and titles only.
    expect(credential.credentialSubject.achievement["ext:lessons"]).toEqual([
      { id: "reng", title: "Reng" },
      { id: "hejmar", title: "Hejmar" },
    ]);
  });

  it("names the level of a module and no age, and still reads the level of a credential issued before levels", async () => {
    const { subjectId } = await prepareSubject("Rojîn");
    const credential = buildCredential({ subjectId, module: destpek, issuer: OWN });
    expect(credential["ext:level"]).toBe(1);
    expect("ext:ageGroup" in credential).toBe(false);
    expect(JSON.stringify(credential)).not.toMatch(/3-6|7-10|11-15|ageGroup/i);
    expect(credentialLevel(credential)).toBe(1);
    // A diploma issued earlier carried the folder name; it is the same module and verifies as it did.
    const rest = Object.fromEntries(Object.entries(credential).filter(([key]) => key !== "ext:level")) as typeof credential;
    expect(credentialLevel({ ...rest, "ext:ageGroup": "7-10" })).toBe(2);
    expect(credentialLevel({ ...rest, "ext:ageGroup": "18+" })).toBeUndefined();
    expect(credentialLevel(rest)).toBeUndefined();
  });

  it("builds the module from the curriculum, or nothing for a module that does not exist", () => {
    const curriculum = { language: "ku-kurmanji", levels: { "1": { title: "Destpêk", lessonIds: ["reng"], cefr: { targetCode: "pre-A1" as const, provisional: true } } } };
    const language = { code: "ku-kurmanji", name: "Kurmancî" };
    expect(moduleDefinition(curriculum, language, 1, (id) => (id === "reng" ? "Reng" : undefined))?.lessons).toEqual([{ id: "reng", title: "Reng" }]);
    expect(moduleDefinition(curriculum, language, 2, () => undefined)).toBeNull();
    expect(moduleDefinition(curriculum, { code: "fa", name: "x" }, 1, () => undefined)).toBeNull();
    expect(moduleDefinition(undefined, language, 1, () => undefined)).toBeNull();
  });

  it("signs, round-trips through the QR payload and verifies as valid for its own issuer", async () => {
    const privateKey = newKey();
    const publicKey = await publicKeyFromPrivate(privateKey);
    const payload = await signedDiploma(privateKey);
    expect(await verifyCredentialSignature(payload.credential, publicKey)).toBe(true);

    const decoded = await decodeDiplomaPayload(await encodeDiplomaPayload(payload));
    const result = await verifyDiploma(decoded, deps(publicKey));
    expect(result.status).toBe("valid");
    expect(result.issuerName).toBe(OWN.name);

    expect((await verifyDiploma({ ...decoded, learnerName: "Someone Else" }, deps(publicKey))).status).toBe("hash-mismatch");
    expect((await verifyDiploma({ ...decoded, salt: randomSalt() }, deps(publicKey))).status).toBe("hash-mismatch");
    const tampered = { ...decoded, credential: { ...decoded.credential, validFrom: "2000-01-01T00:00:00.000Z" } };
    expect((await verifyDiploma(tampered, deps(publicKey))).status).toBe("invalid-signature");
    const unsigned = await verifyDiploma({ ...decoded, credential: { ...decoded.credential, proof: undefined } }, deps(publicKey));
    expect(unsigned.status).toBe("unsigned");
    expect(unsigned.issuerName).toBeNull();
    expect((await verifyDiploma(decoded, deps(null))).status).toBe("key-unavailable");
  });

  it("never shows a forged diploma from an unknown issuer as valid, nor its claimed name", async () => {
    const attackerKey = newKey();
    const attackerPublic = await publicKeyFromPrivate(attackerKey);
    const forged = await signedDiploma(attackerKey, { url: "https://evil.example", name: OWN.name });
    let asked = "";
    const result = await verifyDiploma(forged, deps(await publicKeyFromPrivate(newKey()), { foreignPublicKey: async (id) => ((asked = id), attackerPublic) }));
    expect(asked).toBe("https://evil.example/.well-known/issuer.json");
    expect(result.status).toBe("foreign-issuer");
    expect(result.issuerName).toBeNull();

    // Claiming this school's own issuer id with another key fails the signature check.
    const impostor = await signedDiploma(attackerKey);
    const own = await verifyDiploma(impostor, deps(await publicKeyFromPrivate(newKey()), { foreignPublicKey: async () => attackerPublic }));
    expect(own.status).toBe("invalid-signature");
  });

  it("trusts another school only through the allow-list, with the listed name", async () => {
    const otherKey = newKey();
    const otherPublic = await publicKeyFromPrivate(otherKey);
    const other = { url: "https://other-school.example", name: "Claimed Name" };
    const diploma = await signedDiploma(otherKey, other);
    const trusted = [{ id: `${other.url}/.well-known/issuer.json`, name: "Dibistana Din", publicKey: otherPublic }];
    const listed = await verifyDiploma(diploma, deps(null, { trusted }));
    expect(listed.status).toBe("valid");
    expect(listed.issuerName).toBe("Dibistana Din");
    const wrongKey = [{ ...trusted[0], publicKey: await publicKeyFromPrivate(newKey()) }];
    expect((await verifyDiploma(diploma, deps(null, { trusted: wrongKey, foreignPublicKey: async () => otherPublic }))).status).toBe("invalid-signature");
  });

  it("keeps format 1 diplomas (salt inside the credential) verifiable", async () => {
    const privateKey = newKey();
    const salt = randomSalt();
    const v2 = buildCredential({ subjectId: await subjectIdFor("Rojîn Demir", salt), module: destpek, issuer: OWN });
    const { "ext:format": _format, ...withoutFormat } = v2;
    void _format;
    const v1: OpenBadgeCredential = { ...withoutFormat, "ext:subjectSalt": salt };
    const signed = await signCredential(v1, privateKey);
    const result = await verifyDiploma({ credential: signed, learnerName: "Rojîn Demir" }, deps(await publicKeyFromPrivate(privateKey)));
    expect(result.status).toBe("valid");
  });

  it("refuses payloads that inflate beyond the limit", async () => {
    const bomb = await compressToBase64Url(JSON.stringify({ learnerName: "x", pad: "0".repeat(2_000_000) }));
    expect(bomb.length).toBeLessThan(16 * 1024);
    await expect(decodeDiplomaPayload(bomb)).rejects.toThrow("payload too large");
    await expect(decodeDiplomaPayload(await compressToBase64Url(JSON.stringify({ learnerName: "x" })))).rejects.toThrow();
  });

  it("canonicalizes deterministically", () => {
    expect(canonicalize({ b: 1, a: [3, { d: 1, c: 2 }], e: undefined })).toBe('{"a":[3,{"c":2,"d":1}],"b":1}');
    expect(randomSalt()).not.toBe(randomSalt());
  });
});

describe("what the signing server receives", () => {
  it("accepts only the module and the fingerprint (strict schema)", () => {
    const subjectId = `urn:sha256:${"a".repeat(64)}`;
    expect(signRequestSchema.safeParse({ language: "ku-kurmanji", ageGroup: "3-6", subjectId }).success).toBe(true);
    for (const extra of [
      { salt: "abc" },
      { learnerName: "Rojîn" },
      { issuer: { name: "Evil" } },
      { achievement: { name: "CEFR B1" } },
      { credential: {} },
      { lessons: [{ id: "reng", stars: 3 }] },
    ]) {
      expect(signRequestSchema.safeParse({ language: "ku-kurmanji", ageGroup: "3-6", subjectId, ...extra }).success, JSON.stringify(extra)).toBe(false);
    }
    expect(signRequestSchema.safeParse({ language: "ku-kurmanji", ageGroup: "3-6", subjectId: "urn:sha256:xyz" }).success).toBe(false);
    expect(signRequestSchema.safeParse({ language: "ku-kurmanji", ageGroup: "18+", subjectId }).success).toBe(false);
  });

  it("does not let the server recover the name with a dictionary", async () => {
    const { subjectId } = await prepareSubject("Rojîn Demir");
    const request = signRequestSchema.parse({ language: "ku-kurmanji", ageGroup: "3-6", subjectId });
    const sent = JSON.stringify(request);
    expect(sent).not.toMatch(/rojîn|demir/i);
    // Everything the server could try without the salt (which never leaves the device) misses.
    const dictionary = ["Rojîn Demir", "rojîn demir", "Rojîn", "Demir"];
    for (const guess of dictionary) {
      for (const candidate of [await sha256Hex(normalizeName(guess)), await sha256Hex(`\n${normalizeName(guess)}`), await sha256Hex(guess)]) {
        expect(request.subjectId).not.toBe(`urn:sha256:${candidate}`);
      }
    }
    expect(Object.keys(request).sort()).toEqual(["ageGroup", "language", "subjectId"]);
  });
});

describe("structured lesson parser", () => {
  it("builds a vocabulary lesson from word = meaning = emoji lines", () => {
    const parsed = parseStructuredLesson({
      text: "Reng\nsor = red = 🔴\nkesk = green = 🟢\nşîn = blue = 🔵",
      language: "ku-kurmanji",
      level: 1,
      type: "vocabulary",
      today: "2026-11-01",
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.lesson.id).toBe("reng");
    expect(parsed.lesson.items).toHaveLength(3);
    const card = parsed.lesson.items[0];
    const correct = card.options!.find((o) => o.id === card.correctOptionId);
    expect(correct?.emoji).toBe("🔴");
  });

  it("rejects input without cards", () => {
    const parsed = parseStructuredLesson({ text: "Only a title", language: "x", level: 1, type: "vocabulary", today: "2026-11-01" });
    expect(parsed.ok).toBe(false);
  });
});
