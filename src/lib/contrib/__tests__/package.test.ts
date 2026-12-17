/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { utf8 } from "@/credentials/encoding";
import { refFor } from "@/engine/contrib/apply";
import { cardFromConcept } from "@/engine/contrib/build";
import { parseContribution, type Contribution } from "@/engine/contrib/schema";
import { lessonsIn } from "@/lib/agir/lessons";
import { AGIR_ENVELOPE_FILE, agirManifestSchema, buildManifest, type AgirEnvelope } from "@/lib/agir/manifest";
import { isSound, openAgir, packAgir } from "@/lib/agir/pack";
import { generateAgirKey, signManifest, verifySignature } from "@/lib/agir/sign";
import { CONTRIBUTIONS_PATH, contributionsFile, openContributionPackage, packContributions, readContributionsFile } from "@/lib/contrib/package";

const reng = lessonSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json"), "utf8")));
const meta = (id: string) => ({ v: 1, id, createdAt: "2026-11-13", author: { penName: "Mamoste Stêrk", teacherId: "t-abcdefghij" }, needsReview: false, madeWith: "hand" });
const must = (x: unknown): Contribution => {
  const r = parseContribution(x);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.contribution;
};
const two = [
  must({ ...meta("c-pkgadd000001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "add-card", after: "c3", card: cardFromConcept(reng, "orange") }] }),
  must({ ...meta("c-pkgwish00001"), kind: "wish", wish: { what: "Bigger buttons", forWhom: "teachers", why: "", howToKnow: "I can tap", area: "phone", locale: "en" } }),
];

describe("contribution packages", () => {
  it("round-trip two contributions through a signed package", async () => {
    const key = await generateAgirKey();
    const { zip } = await packContributions(two, { title: { en: "2 changes" }, author: { penName: "Mamoste Stêrk" }, privateKey: key.privateKey });
    const opened = await openContributionPackage(zip);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.signature).toBe("valid");
    expect(opened.contributions).toEqual(two);
    expect(opened.penName).toBe("Mamoste Stêrk");
  });

  it("are ignored safely by an app that knows only lessons and media (the old reader)", async () => {
    const key = await generateAgirKey();
    const { zip } = await packContributions(two, { title: { en: "x" }, author: { penName: "T" }, privateKey: key.privateKey });
    const result = await openAgir(zip);
    // The manifest has no new key, so the old schema (which drops unknown keys) keeps the signature intact.
    expect(result.ok && isSound(result)).toBe(true);
    if (!result.ok) return;
    expect(agirManifestSchema.parse(result.envelope.manifest)).toEqual(result.envelope.manifest);
    expect(await verifySignature(result.envelope)).toBe("valid");
    expect(lessonsIn(result.files)).toEqual([]);
  });

  it("open an old-format package (lessons only) with no contributions and no error", async () => {
    const files = new Map([["content/lessons/ku-kurmanji/reng.json", new Uint8Array(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json")))]]);
    const envelope: AgirEnvelope = { manifest: await buildManifest({ title: { tr: "Renkler" }, author: { penName: "Mamoste" }, files }), hops: 2 };
    const zip = await packAgir(envelope, files);
    const result = await openAgir(zip);
    expect(result.ok && readContributionsFile(result.files)).toEqual({ status: "none" });
    expect(await openContributionPackage(zip)).toEqual({ ok: false, reason: "no-contributions" });
  });

  it("ignore a section written by a newer app, and refuse a malformed one", async () => {
    const newer = utf8(JSON.stringify({ format: "agir-contributions", version: 2, contributions: [{ kind: "teleport" }] }));
    expect(readContributionsFile(new Map([[CONTRIBUTIONS_PATH, newer]]))).toEqual({ status: "newer", version: 2 });
    expect(readContributionsFile(new Map([[CONTRIBUTIONS_PATH, utf8("not json")]]))).toEqual({ status: "bad" });
    const mixed = utf8(JSON.stringify({ format: "agir-contributions", version: 1, contributions: [two[1], { ...two[1], id: "c-evil00000001", wish: { ...(two[1] as { wish: object }).wish, script: "x" } }] }));
    const read = readContributionsFile(new Map([[CONTRIBUTIONS_PATH, mixed]]));
    expect(read.status === "ok" && read.contributions.length).toBe(1);
    expect(read.status === "ok" && read.rejected.length).toBe(1);
  });

  it("are refused when changed on the way", async () => {
    const key = await generateAgirKey();
    const { zip } = await packContributions(two, { title: { en: "x" }, author: { penName: "T" }, privateKey: key.privateKey });
    const z = await JSZip.loadAsync(zip);
    z.file(CONTRIBUTIONS_PATH, contributionsFile([two[1]]));
    expect(await openContributionPackage(await z.generateAsync({ type: "uint8array" }))).toEqual({ ok: false, reason: "damaged" });
    const env = JSON.parse(await z.file(AGIR_ENVELOPE_FILE)!.async("string")) as AgirEnvelope;
    expect(env.manifest.files.map((f) => f.path)).toEqual([CONTRIBUTIONS_PATH]);
    const signed = await signManifest(env.manifest, key.privateKey);
    expect(await verifySignature(signed)).toBe("valid");
  });
});
