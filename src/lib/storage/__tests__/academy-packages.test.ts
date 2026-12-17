/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { evidencePackage, openAcademyPackage, recordPackage, reviewPackage } from "@/lib/storage/academy-packages";
import { approve, completeEvidence, keys } from "@/engine/academy/__tests__/fixture";
import { sha256Hex } from "@/credentials/encoding";
import { appendDrafts, checkLog, planEntries } from "@/engine/record/log";
import { emptyLog } from "@/engine/record/schema";

describe("Academy files travel as signed Agir packages", () => {
  it("opens an evidence package with its artefacts, signed by the learner", async () => {
    const k = await keys();
    const { claim, artefacts } = await completeEvidence(k.learner);
    const zip = await evidencePackage(claim, artefacts, k.learner, { en: "Practice" }, "Hêvî");
    const opened = await openAcademyPackage(zip);
    expect(opened.kind).toBe("claim");
    if (opened.kind === "claim") {
      expect(opened.claim.entries).toHaveLength(2);
      expect([...opened.artefacts.keys()].sort()).toEqual([...artefacts.keys()].sort());
    }
  });

  it("refuses evidence signed by another key than the learner's, and a changed file", async () => {
    const k = await keys();
    const { claim, artefacts } = await completeEvidence(k.learner);
    expect(await openAcademyPackage(await evidencePackage(claim, artefacts, k.reviewerA, { en: "x" }, "x"))).toEqual({ kind: "invalid", reason: "wrong-signer" });
    const zip = await JSZip.loadAsync(await evidencePackage(claim, artefacts, k.learner, { en: "x" }, "x"));
    const path = Object.keys(zip.files).find((p) => p.startsWith("academy/artefacts/"))!;
    zip.file(path, "changed");
    expect(await openAcademyPackage(await zip.generateAsync({ type: "uint8array" }))).toEqual({ kind: "invalid", reason: "damaged" });
  });

  it("carries a review signed by its reviewer and a whole record signed by its learner", async () => {
    const k = await keys();
    const { claim, entries, artefacts } = await completeEvidence(k.learner);
    const review = await approve(claim, k.reviewerA, "Rojda");
    const opened = await openAcademyPackage(await reviewPackage(review, k.reviewerA, { en: "x" }, "Rojda"));
    expect(opened.kind === "review" && opened.review.sig).toBe(review.sig);
    const record = await openAcademyPackage(await recordPackage({ v: 1, learner: k.learner.publicKey, entries, reviews: [review], credentials: [] }, artefacts, k.learner, { en: "x" }, "x"));
    expect(record.kind === "record" && record.record.entries.length).toBe(2);
    expect(await openAcademyPackage(new TextEncoder().encode("not a zip"))).toEqual({ kind: "invalid", reason: "not-package" });
  });

  it("carries the living record in the same backup, even when the Academy record is empty", async () => {
    const k = await keys();
    const text = '{"type":"lesson-finished"}';
    const sha256 = await sha256Hex(text);
    const log = await appendDrafts(
      emptyLog(),
      await planEntries(emptyLog(), [
        {
          source: { app: "lesson", ref: "ku-kurmanji/reng" },
          kind: "learned",
          title: { text: "Reng" },
          outcomes: [],
          evidence: { sha256, media: "json", bytes: text.length },
          day: "2026-03-01",
        },
      ]),
      k.learner,
    );
    const zip = await recordPackage({ v: 1, learner: null, entries: [], reviews: [], credentials: [] }, new Map(), k.learner, { en: "x" }, "x", {
      log,
      evidence: new Map([[sha256, text]]),
    });
    const opened = await openAcademyPackage(zip);
    expect(opened.kind).toBe("record");
    if (opened.kind !== "record" || !opened.living) throw new Error("no living record");
    expect(opened.living.log).toEqual(log);
    expect(await checkLog(opened.living.log)).toEqual([]);
    expect(opened.living.evidence.get(sha256)).toBe(text);
    // A living record of another key is refused when packing.
    await expect(
      recordPackage({ v: 1, learner: null, entries: [], reviews: [], credentials: [] }, new Map(), k.reviewerA, { en: "x" }, "x", { log, evidence: new Map() }),
    ).rejects.toThrow();
    // A changed living-record file breaks the package.
    const z = await JSZip.loadAsync(zip);
    z.file("academy/living-record.json", JSON.stringify({ type: "living-record", v: 1, log: { ...log, entries: [] }, evidence: {} }));
    expect(await openAcademyPackage(await z.generateAsync({ type: "uint8array" }))).toEqual({ kind: "invalid", reason: "damaged" });
  });
});
