/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { MAXIMUM_INTERVAL, MEMORY_VERSION, memoryOf, migrateMemory, parseMemory, scheduleReview, type Memory, type Scheduled } from "@/engine/garden-schedule";
import { dayNumber, parseGarden, water, type Plant } from "@/engine/garden";

const day0 = dayNumber(new Date(2026, 10, 10));

/** Answers a word on the day it is due, `answers` in order; returns every step. */
function run(answers: ("remembered" | "forgot")[], start = day0): Scheduled[] {
  const steps: Scheduled[] = [];
  let state: Scheduled | undefined;
  let day = start;
  for (const answer of answers) {
    state = scheduleReview(state?.memory, answer, day);
    steps.push(state);
    day = state.due;
  }
  return steps;
}

describe("garden schedule (FSRS)", () => {
  it("is deterministic: the same answers on the same days give the same result", () => {
    expect(run(["remembered", "remembered", "forgot", "remembered"])).toEqual(run(["remembered", "remembered", "forgot", "remembered"]));
  });

  it("rests longer after each remembered answer, and always at least a day", () => {
    const steps = run(Array(5).fill("remembered"));
    let previous = 0;
    steps.forEach((step, i) => {
      const rest = step.due - (i === 0 ? day0 : steps[i - 1].due);
      expect(rest).toBeGreaterThanOrEqual(1);
      expect(rest).toBeGreaterThan(previous);
      previous = rest;
    });
  });

  it("never rests longer than the maximum", () => {
    const steps = run(Array(30).fill("remembered"));
    steps.forEach((step, i) => expect(step.due - (i === 0 ? day0 : steps[i - 1].due)).toBeLessThanOrEqual(MAXIMUM_INTERVAL));
    expect(steps[29].due - steps[28].due).toBe(MAXIMUM_INTERVAL);
  });

  it("a lapse shortens the rest and raises the difficulty", () => {
    const known = run(["remembered", "remembered", "remembered", "remembered"]);
    const before = known[3];
    const restBefore = before.due - known[2].due;
    const lapse = scheduleReview(before.memory, "forgot", before.due);
    const restAfter = lapse.due - before.due;
    expect(restAfter).toBeGreaterThanOrEqual(1);
    expect(restAfter).toBeLessThan(restBefore);
    expect(lapse.memory.lapses).toBe(1);
    expect(lapse.memory.stability).toBeLessThan(before.memory.stability);
    expect(lapse.memory.difficulty).toBeGreaterThan(before.memory.difficulty);
  });

  it("a forgotten word comes back before the same word remembered", () => {
    const remembered = scheduleReview(undefined, "remembered", day0);
    const forgot = scheduleReview(undefined, "forgot", day0);
    expect(forgot.due).toBeGreaterThanOrEqual(day0 + 1);
    expect(forgot.due).toBeLessThanOrEqual(remembered.due);
    const memory = run(["remembered", "remembered"])[1].memory;
    const day = day0 + 30;
    expect(scheduleReview(memory, "forgot", day).due).toBeLessThan(scheduleReview(memory, "remembered", day).due);
  });

  it("is not due again on the same day, whatever the answer", () => {
    for (const answer of ["remembered", "forgot"] as const) {
      expect(scheduleReview(undefined, answer, day0).due).toBeGreaterThan(day0);
      const memory = scheduleReview(undefined, "remembered", day0).memory;
      expect(scheduleReview(memory, answer, day0).due).toBeGreaterThan(day0);
    }
  });

  it("copes with a clock set back, a very late answer and odd days without NaN or Infinity", () => {
    const memory = run(["remembered", "remembered"])[1].memory;
    for (const today of [memory.last - 400, memory.last, memory.last + 10_000, 0, -5, 3.7, Number.NaN, Number.POSITIVE_INFINITY]) {
      for (const answer of ["remembered", "forgot"] as const) {
        const next = scheduleReview(memory, answer, today);
        expect(Number.isFinite(next.due)).toBe(true);
        expect(Number.isInteger(next.due)).toBe(true);
        expect(next.due).toBeGreaterThan(Number.isFinite(today) ? Math.min(Math.max(today, memory.last), 1_000_000) - 1 : -1);
        for (const n of [next.memory.stability, next.memory.difficulty, next.memory.last, next.memory.reps, next.memory.lapses]) expect(Number.isFinite(n)).toBe(true);
        expect(parseMemory(next.memory)).toEqual(next.memory);
      }
    }
  });

  it("a long absence lowers nothing it should not: a word left for a year is still scheduled", () => {
    const memory = run(["remembered", "remembered", "remembered"])[2].memory;
    const next = scheduleReview(memory, "remembered", memory.last + 365);
    expect(next.due - (memory.last + 365)).toBeGreaterThanOrEqual(1);
  });

  it("survives being stored as JSON and read back", () => {
    const steps = run(["remembered", "forgot", "remembered"]);
    for (const step of steps) {
      const back = JSON.parse(JSON.stringify(step.memory)) as unknown;
      expect(parseMemory(back)).toEqual(step.memory);
    }
    const plant = water(water(undefined, true, day0), true, day0 + 2);
    expect(parseGarden(JSON.parse(JSON.stringify({ red: plant }))).red).toEqual(plant);
  });

  it("rejects a memory that is damaged or from another version", () => {
    const good: Memory = { v: MEMORY_VERSION, stability: 3, difficulty: 5, last: 20_000, reps: 2, lapses: 0 };
    expect(parseMemory(good)).toEqual(good);
    for (const bad of [null, "x", {}, { ...good, v: 2 }, { ...good, stability: 0 }, { ...good, stability: Number.NaN }, { ...good, difficulty: 11 }, { ...good, last: 1.5 }, { ...good, reps: -1 }, { ...good, lapses: Number.POSITIVE_INFINITY }]) {
      expect(parseMemory(bad)).toBeUndefined();
    }
  });
});

describe("migration of plants saved before FSRS", () => {
  const old = (stage: number, due: number, asleep = false): Plant => ({ stage, due, planted: day0 - 20, asleep });

  it("derives a versioned memory from the stored record only", () => {
    expect(migrateMemory(old(3, day0))).toEqual({ v: 1, stability: 7, difficulty: 5, last: day0 - 7, reps: 3, lapses: 0 });
    expect(migrateMemory(old(2, day0 + 1, true))).toEqual({ v: 1, stability: 1, difficulty: 7, last: day0, reps: 2, lapses: 1 });
    expect(migrateMemory(old(4, day0 + 10))).toEqual({ v: 1, stability: 21, difficulty: 5, last: day0 - 11, reps: 4, lapses: 0 });
  });

  it("is deterministic and idempotent", () => {
    const plant = old(3, day0);
    expect(migrateMemory(plant)).toEqual(migrateMemory({ ...plant }));
    const once = memoryOf(plant);
    // A plant that already carries the derived memory yields exactly it again.
    expect(memoryOf({ ...plant, memory: once })).toEqual(once);
    expect(migrateMemory({ ...plant, memory: once } as Plant)).toEqual(once);
  });

  it("keeps old records working: they stay thirsty on the day they were due and then follow FSRS", () => {
    const plant = old(2, day0);
    expect(parseGarden({ red: plant }).red.memory).toBeUndefined();
    const watered = water(plant, true, day0);
    expect(watered.stage).toBe(3);
    expect(watered.memory?.v).toBe(MEMORY_VERSION);
    expect(watered.memory?.last).toBe(day0);
    expect(watered.due).toBeGreaterThan(day0);
    // The old state's rest was three days; FSRS continues from there, not from zero.
    expect(watered.due - day0).toBeGreaterThanOrEqual(3);
  });

  it("handles damaged old records without NaN", () => {
    for (const plant of [{ stage: -3, due: 5, planted: 1, asleep: false }, { stage: 99, due: Number.NaN, planted: Number.NaN, asleep: true }, { stage: 1.5, due: 1e12, planted: 0, asleep: false }] as Plant[]) {
      const memory = migrateMemory(plant);
      expect(parseMemory(memory)).toEqual(memory);
      expect(Number.isFinite(water(plant, true, day0).due)).toBe(true);
    }
  });
});
