/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { programmeSchema } from "@/content/schema/academy.schema";
import {
  recordings,
  sequence,
  studioLesson,
  translationLayer,
  lessonReview,
  parseArtefact,
  reflection,
} from "@/engine/academy/artefacts";
import {
  checkClaim,
  entriesDigest,
  judgeReviews,
  makeReview,
  mergeReviews,
  moduleDigest,
  moduleStatus,
  verifyEntry,
} from "@/engine/academy/record";
import { keyFingerprint, shortFingerprint } from "@/engine/academy/signing";
import { gateOfPath } from "@/engine/kok/gates";
import { approve, completeEvidence, keys, practice, programme, REFLECTION } from "./fixture";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const lesson = JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json"), "utf8"));

describe("the first programme", () => {
  it("is valid, level 1, with placeholder readings and a two-reviewer rule", () => {
    expect(programme.level).toBe(1);
    expect(programme.modules.length).toBe(6);
    for (const m of programme.modules) {
      expect(m.reading.placeholder).toBe(true);
      expect(m.review.requiredSignatures).toBe(2);
      expect(m.evidence.filter((e) => e.kind === "assessment")).toHaveLength(1);
    }
  });
  it("rejects a programme id that is an Academy route, and a proof that does not fit its kind", () => {
    expect(programmeSchema.safeParse({ ...programme, id: "record" }).success).toBe(false);
    const broken = structuredClone(programme);
    broken.modules[0].evidence[0].proof = "studio-lesson";
    expect(programmeSchema.safeParse(broken).success).toBe(false);
  });
  it("never uses words the Academy must not use for what it awards", () => {
    const text = readFileSync(join(process.cwd(), "content/academy/programmes/mother-tongue-teaching.json"), "utf8");
    expect(text).not.toMatch(/universit|degree|diploma|üniversite|diploma/i);
  });
});

describe("artefacts", () => {
  it("takes the studio draft only when it is a valid lesson", () => {
    expect(studioLesson(null)).toEqual({ ok: false, problem: "no-draft" });
    expect(studioLesson({ id: "x" })).toMatchObject({ ok: false, problem: "invalid-lesson" });
    const ok = studioLesson(lesson);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(parseArtefact(ok.text)?.type).toBe("studio-lesson");
  });
  it("finds a translation layer, preferring the interface locale", () => {
    expect(translationLayer({ ...lesson, translations: undefined }, "tr")).toMatchObject({
      ok: false,
      problem: "no-translation",
    });
    const withLayer = {
      ...lesson,
      translations: { tr: { title: "Renkler" }, en: { title: "Colours", description: "Learn the colours" } },
    };
    const tr = translationLayer(withLayer, "tr");
    expect(tr.ok && tr.artefact.type === "translation" && tr.artefact.locale).toBe("tr");
    const fullest = translationLayer(withLayer, "fa");
    expect(fullest.ok && fullest.artefact.type === "translation" && fullest.artefact.locale).toBe("en");
  });
  it("counts recordings in the draft against the module's minimum", () => {
    const item = programme.modules
      .find((m) => m.id === "recording-words")!
      .evidence.find((e) => e.proof === "recording")!;
    expect(recordings(lesson, item)).toMatchObject({ ok: false, problem: "too-few-recordings", need: 3 });
    const audio = "data:audio/webm;codecs=opus;base64,AAAA";
    const recorded = {
      ...lesson,
      items: lesson.items.map((c: { prompt: object }) => ({ ...c, prompt: { ...c.prompt, audioData: audio } })),
    };
    const ok = recordings(recorded, item);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(parseArtefact(ok.text)?.type).toBe("recording");
  });
  it("checks written work against its minimum length", () => {
    const item = practice.evidence.find((e) => e.proof === "reflection")!;
    expect(reflection("too short", item)).toMatchObject({ ok: false, problem: "too-short" });
    expect(reflection(REFLECTION, item).ok).toBe(true);
    const reviewItem = programme.modules.find((m) => m.id === "peer-review")!.evidence[1];
    expect(lessonReview({ lesson: null, text: REFLECTION }, reviewItem).ok).toBe(false);
    const seqItem = programme.modules.find((m) => m.id === "curriculum-sequence")!.evidence[1];
    const ref = (id: string) => ({ language: "ku-kurmanji", id, title: id });
    expect(
      sequence({ lessons: [ref("a"), ref("a"), ref("b"), ref("c")], rationale: "x".repeat(50) }, seqItem),
    ).toMatchObject({ ok: false, have: 3 });
    expect(
      sequence(
        { lessons: [ref("a"), ref("b"), ref("c"), ref("d")], rationale: "Colours before numbers, then the stories." },
        seqItem,
      ).ok,
    ).toBe(true);
  });
});

describe("the learning record", () => {
  it("signs entries with the learner's key and notices a changed entry", async () => {
    const k = await keys();
    const { entries } = await completeEvidence(k.learner);
    expect(await verifyEntry(entries[0])).toBe(true);
    expect(await verifyEntry({ ...entries[0], artefactSha256: "0".repeat(64) })).toBe(false);
  });

  it("is complete only with the required number of distinct reviewers who are not the learner", async () => {
    const k = await keys();
    const { entries, claim } = await completeEvidence(k.learner);
    const status0 = await moduleStatus(programme, practice, k.learner.publicKey, entries, []);
    expect(status0).toMatchObject({ readyForReview: true, complete: false, approvals: 0, missing: [] });

    const a = await approve(claim, k.reviewerA);
    const aAgain = await approve(claim, k.reviewerA, "Another name");
    const status1 = await moduleStatus(programme, practice, k.learner.publicKey, entries, [a, aAgain]);
    expect(status1.approvals).toBe(1);
    expect(status1.complete).toBe(false);

    const b = await approve(claim, k.reviewerB);
    expect((await moduleStatus(programme, practice, k.learner.publicKey, entries, [a, aAgain, b])).complete).toBe(true);
  });

  it("refuses to make a self-review and never counts one that was forged", async () => {
    const k = await keys();
    const { claim, entries } = await completeEvidence(k.learner);
    await expect(makeReview(claim, { approve: true }, k.learner)).rejects.toThrow();
    const target = {
      learner: k.learner.publicKey,
      programme: programme.id,
      edition: programme.edition,
      module: practice.id,
      moduleSha256: claim.moduleSha256,
      entriesSha256: await entriesDigest(entries),
    };
    // A forged self-review: the learner's other device signs a review body naming the same key.
    const other = await approve(claim, k.reviewerA);
    const { signReview } = await import("@/engine/academy/record");
    const { sig: _s, ...body } = other;
    void _s;
    const self = await signReview({ ...body, reviewer: k.learner.publicKey }, k.learner.privateKey);
    const judged = await judgeReviews([self], target);
    expect(judged[0].verdict).toBe("self-review");
  });

  it("does not count a review of other evidence, a declined review or a broken signature", async () => {
    const k = await keys();
    const { claim, entries } = await completeEvidence(k.learner);
    const declined = await makeReview(
      claim,
      { approve: false, reason: "The reflection names no change for next time." },
      k.reviewerA,
    );
    const other = await makeReview({ ...claim, entries: [entries[0]] }, { approve: true }, k.reviewerB);
    const broken = { ...(await approve(claim, k.reviewerC)), day: "2020-01-01" };
    const target = {
      learner: k.learner.publicKey,
      programme: programme.id,
      edition: programme.edition,
      module: practice.id,
      moduleSha256: claim.moduleSha256,
      entriesSha256: await entriesDigest(entries),
    };
    expect((await judgeReviews([declined, other, broken], target)).map((j) => j.verdict)).toEqual([
      "declined",
      "other-evidence",
      "bad-signature",
    ]);
  });

  it("checks a claim on the reviewer's device: artefacts, signatures and the module text", async () => {
    const k = await keys();
    const { claim, artefacts } = await completeEvidence(k.learner);
    const local = { programme, module: practice };
    expect(await checkClaim(claim, artefacts, local)).toEqual([]);
    const changed = new Map(artefacts);
    changed.set(claim.entries[1].artefactSha256, "something else");
    expect(await checkClaim(claim, changed, local)).toContain("artefact-changed");
    expect(await checkClaim(claim, artefacts, null)).toContain("module-unknown");
    const edited = { ...practice, outcomes: [{ en: "A different outcome" }] };
    expect(await checkClaim(claim, artefacts, { programme, module: edited })).toContain("module-changed");
    expect(await moduleDigest(programme, edited)).not.toBe(claim.moduleSha256);
  });

  it("merges reviews without repeats", async () => {
    const k = await keys();
    const { claim } = await completeEvidence(k.learner);
    const a = await approve(claim, k.reviewerA);
    expect(mergeReviews([a], [a, a])).toHaveLength(1);
  });

  it("draws a stable fingerprint for a key", async () => {
    const k = await keys();
    const f = await keyFingerprint(k.learner.publicKey);
    expect(f).toMatch(/^[0-9a-f]{64}$/);
    expect(await keyFingerprint(k.learner.publicKey)).toBe(f);
    expect(shortFingerprint(f)).toMatch(/^[0-9a-f]{4}( [0-9a-f]{4}){3}$/);
  });
});

describe("the Academy in the one interface", () => {
  it("stands behind the Learn gate at every Academy address, with no interface of its own", () => {
    expect(gateOfPath("/tr/academy")).toBe("learn");
    expect(gateOfPath("/ku-sorani/academy/mother-tongue-teaching/write-a-lesson")).toBe("learn");
    expect(gateOfPath("/tr/academy/record")).toBe("learn");
  });
});
