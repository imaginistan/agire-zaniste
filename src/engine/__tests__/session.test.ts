/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import type { Lesson } from "@/content/schema/lesson.schema";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { createSession, gameReducer, sessionStars } from "@/engine/session";
import { maxScore, starsForScore } from "@/engine/scoring";
import { mergeProgress, moduleCompletion } from "@/engine/progress";

const lesson: Lesson = lessonSchema.parse({
  schemaVersion: "1.0",
  id: "test-lesson",
  language: "ku-kurmanji",
  level: 1,
  type: "vocabulary",
  title: "Test",
  description: "",
  contributor: { name: "Tester" },
  license: "CC-BY-SA-4.0",
  version: 1,
  createdAt: "2026-01-01",
  needsReview: true,
  rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
  items: [
    { id: "a", prompt: { text: "A" }, options: [{ id: "x" }, { id: "y" }], correctOptionId: "x" },
    { id: "b", prompt: { text: "B" }, options: [{ id: "x" }, { id: "y" }], correctOptionId: "y" },
    { id: "c", prompt: { text: "C" }, options: [{ id: "x" }, { id: "y" }], correctOptionId: "x" },
  ],
});

describe("scoring", () => {
  it("computes the maximum score with bonus", () => {
    expect(maxScore(lesson)).toBe(3 * 2 + 3);
  });
  it("maps ratios to stars", () => {
    expect(starsForScore(9, 9)).toBe(3);
    expect(starsForScore(6, 9)).toBe(2);
    expect(starsForScore(1, 9)).toBe(1);
    expect(starsForScore(0, 9)).toBe(0);
    expect(starsForScore(0, 0)).toBe(3);
  });
});

describe("game session", () => {
  const reduce = gameReducer(lesson);

  it("awards full points and the perfect bonus for first-try answers", () => {
    let s = reduce(createSession(lesson), { type: "start", now: 1 });
    expect(s.state).toBe("awaiting");
    s = reduce(s, { type: "answer", optionId: "x" });
    expect(s.state).toBe("feedback");
    expect(s.lastAnswer?.correct).toBe(true);
    s = reduce(s, { type: "next" });
    s = reduce(s, { type: "answer", optionId: "y" });
    s = reduce(s, { type: "next" });
    s = reduce(s, { type: "answer", optionId: "x" });
    expect(s.score).toBe(9);
    s = reduce(s, { type: "next", now: 5 });
    expect(s.state).toBe("completed");
    expect(s.finishedAt).toBe(5);
    expect(sessionStars(s)).toBe(3);
  });

  it("halves points on the second attempt and gives none afterwards", () => {
    let s = reduce(createSession(lesson), { type: "start" });
    s = reduce(s, { type: "answer", optionId: "y" }); // wrong
    expect(s.state).toBe("awaiting");
    expect(s.lastAnswer?.correct).toBe(false);
    s = reduce(s, { type: "answer", optionId: "x" }); // right, 2nd attempt
    expect(s.lastAnswer?.pointsAwarded).toBe(1);
    s = reduce(s, { type: "next" });
    s = reduce(s, { type: "answer", optionId: "x" });
    s = reduce(s, { type: "answer", optionId: "x" });
    s = reduce(s, { type: "answer", optionId: "y" }); // 3rd attempt
    expect(s.lastAnswer?.pointsAwarded).toBe(0);
    s = reduce(s, { type: "next" });
    s = reduce(s, { type: "answer", optionId: "x" });
    expect(s.score).toBe(1 + 0 + 2);
    s = reduce(s, { type: "next" });
    expect(s.state).toBe("completed");
    expect(sessionStars(s)).toBe(1);
  });

  it("ignores next while a question is unanswered and allows skipping", () => {
    let s = reduce(createSession(lesson), { type: "start" });
    const before = s;
    s = reduce(s, { type: "next" });
    expect(s).toBe(before);
    s = reduce(s, { type: "skip" });
    expect(s.index).toBe(1);
    expect(s.completed.a).toBe(true);
  });
});

describe("progress", () => {
  const reduce = gameReducer(lesson);
  it("keeps the best result across attempts", () => {
    let s = reduce(createSession(lesson), { type: "start" });
    s = reduce(s, { type: "skip" });
    s = reduce(s, { type: "skip" });
    s = reduce(s, { type: "answer", optionId: "x" });
    s = reduce(s, { type: "next" });
    const first = mergeProgress(undefined, s, { language: "ku-kurmanji", level: 1, now: new Date(0) });
    expect(first.stars).toBe(1);
    let perfect = reduce(createSession(lesson), { type: "start" });
    for (const o of ["x", "y", "x"]) {
      perfect = reduce(perfect, { type: "answer", optionId: o });
      perfect = reduce(perfect, { type: "next" });
    }
    const second = mergeProgress(first, perfect, { language: "ku-kurmanji", level: 1 });
    expect(second.stars).toBe(3);
    expect(second.attempts).toBe(2);
    const worse = mergeProgress(second, s, { language: "ku-kurmanji", level: 1 });
    expect(worse.stars).toBe(3);
    expect(worse.bestScore).toBe(9);
  });

  it("carries on from a record kept before levels: the attempts and the best result stay, the age is gone", () => {
    let s = reduce(createSession(lesson), { type: "start" });
    for (const o of ["x", "y", "x"]) {
      s = reduce(s, { type: "answer", optionId: o });
      s = reduce(s, { type: "next" });
    }
    const before = { lessonId: lesson.id, language: "ku-kurmanji", ageGroup: "7-10", stars: 2, bestScore: 5, maxScore: 9, attempts: 4, completedAt: "2026-01-01T00:00:00.000Z" };
    const after = mergeProgress(before as never, s, { language: "ku-kurmanji", level: 2, now: new Date(0) });
    expect(after.level).toBe(2);
    expect(after.attempts).toBe(5);
    expect(after.stars).toBe(3);
    expect("ageGroup" in after).toBe(false);
  });

  it("reports module completion from the curriculum", () => {
    const modules = moduleCompletion(
      {
        language: "ku-kurmanji",
        levels: {
          "1": { title: "x", lessonIds: ["test-lesson", "other"], cefr: { targetCode: "pre-A1", provisional: true } },
        },
      },
      [
        {
          lessonId: "test-lesson",
          language: "ku-kurmanji",
          level: 1,
          stars: 2,
          bestScore: 6,
          maxScore: 9,
          attempts: 1,
          completedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    );
    expect(modules).toHaveLength(1);
    expect(modules[0].completed).toBe(1);
    expect(modules[0].complete).toBe(false);
    expect(modules[0].stars).toBe(2);
  });
});
