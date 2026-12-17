/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { VOICE, notePlan, planLength } from "@/lib/audio/voices";
import { primarySubtag, voiceSpeaks } from "@/lib/audio/player";

describe("interface voice", () => {
  it("gives the whole school one voice, the same for every learner", () => {
    expect(VOICE).toMatchObject({ wave: "triangle", length: 0.28 });
    expect(VOICE.gain).toBeLessThanOrEqual(0.25);
  });

  it("plays a rising melody for 'correct'", () => {
    const plan = notePlan("correct");
    expect(plan.map((n) => n.frequency)).toEqual([660, 880, 1320]);
    expect(plan.every((n, i) => i === 0 || n.frequency > plan[i - 1].frequency)).toBe(true);
    expect(plan.map((n) => n.at)).toEqual([0, 0.28 * 0.55, 0.28 * 1.1].map((v) => expect.closeTo(v, 6)));
  });

  it("makes a tap one note and keeps every sound short", () => {
    expect(notePlan("tap")).toHaveLength(1);
    for (const kind of ["tap", "correct", "wrong", "complete"] as const) {
      const plan = notePlan(kind);
      expect(plan.length).toBeGreaterThan(0);
      expect(planLength(plan)).toBeLessThan(2.5);
      for (const note of plan) expect(note.gain).toBeLessThanOrEqual(0.25);
    }
    expect(planLength([])).toBe(0);
  });
});

describe("a word is never read by a voice of another language", () => {
  it("compares primary subtags exactly", () => {
    expect(primarySubtag("ku-Latn-TR")).toBe("ku");
    expect(voiceSpeaks("ku-TR", "ku")).toBe(true);
    expect(voiceSpeaks("tr-TR", "ku")).toBe(false);
    expect(voiceSpeaks("ckb", "ku")).toBe(false);
    expect(voiceSpeaks("fa-IR", "ckb")).toBe(false);
    expect(voiceSpeaks("ar_SA", "ar")).toBe(true);
    expect(voiceSpeaks("en-US", "")).toBe(false);
  });
});
