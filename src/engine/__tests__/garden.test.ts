/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { TOP_STAGE, choicesFor, constellations, dayNumber, isThirsty, parseGarden, todaysRound, water, type Garden, type WordRef } from "@/engine/garden";

const today = dayNumber(new Date(2026, 10, 10));
const words: WordRef[] = [
  ...["red", "blue", "green", "yellow"].map((id) => ({ id, category: "colours" })),
  ...["one", "two", "three"].map((id) => ({ id, category: "numbers" })),
];
const ids = words.map((w) => w.id);

describe("word garden", () => {
  it("counts days by the device's calendar", () => {
    expect(dayNumber(new Date(2026, 10, 10, 0, 1))).toBe(dayNumber(new Date(2026, 10, 10, 23, 59)));
    expect(dayNumber(new Date(2026, 10, 11, 0, 1)) - dayNumber(new Date(2026, 10, 10, 23, 59))).toBe(1);
  });

  it("plants a remembered word as a sprout and a missed one as a sleeping seed, due on a later day", () => {
    const sprout = water(undefined, true, today);
    expect(sprout).toMatchObject({ stage: 1, planted: today, asleep: false });
    expect(sprout.due).toBeGreaterThan(today);
    expect(sprout.memory?.v).toBe(1);
    const seed = water(undefined, false, today);
    expect(seed).toMatchObject({ stage: 0, planted: today, asleep: true });
    expect(seed.due).toBeGreaterThan(today);
    expect(seed.due).toBeLessThanOrEqual(sprout.due);
  });

  it("grows one stage each time it is remembered, up to a star, resting longer each time", () => {
    let plant = water(undefined, true, today);
    const rests = [plant.due - today];
    let day = today;
    for (let i = 0; i < 5; i++) {
      day = plant.due;
      plant = water(plant, true, day);
      rests.push(plant.due - day);
    }
    expect(plant.stage).toBe(TOP_STAGE);
    for (let i = 1; i < rests.length; i++) expect(rests[i]).toBeGreaterThanOrEqual(rests[i - 1]);
    expect(rests[3]).toBeGreaterThan(rests[0]);
  });

  it("never shrinks: a missed word sleeps, keeps its stage, and wakes when remembered", () => {
    const tree = { stage: 3, due: today, planted: today - 30, asleep: false };
    const asleep = water(tree, false, today);
    expect(asleep).toMatchObject({ stage: 3, planted: today - 30, asleep: true });
    expect(asleep.due).toBeGreaterThan(today);
    const stillAsleep = water(asleep, false, today + 1);
    expect(stillAsleep.stage).toBe(3);
    const awake = water(stillAsleep, true, today + 2);
    expect(awake).toMatchObject({ stage: 3, planted: today - 30, asleep: false });
    expect(awake.due).toBeGreaterThan(today + 2);
    expect(water(awake, true, awake.due).stage).toBe(4);
  });

  it("starts with a few seeds, and plants no more than that on one day", () => {
    expect(todaysRound({}, ids, today)).toEqual(["red", "blue", "green"]);
    const garden: Garden = { red: water(undefined, true, today), blue: water(undefined, true, today) };
    expect(todaysRound(garden, ids, today)).toEqual(["green"]);
    garden.green = water(undefined, false, today);
    expect(todaysRound(garden, ids, today)).toEqual([]);
  });

  it("asks for the thirstiest plants first, then seeds, and keeps the round small", () => {
    const garden: Garden = {
      red: { stage: 2, due: today - 1, planted: today - 9, asleep: false },
      blue: { stage: 1, due: today - 5, planted: today - 9, asleep: true },
      green: { stage: 3, due: today + 4, planted: today - 9, asleep: false },
    };
    expect(todaysRound(garden, ids, today)).toEqual(["blue", "red", "yellow", "one", "two"]);
    expect(todaysRound(garden, ids, today, { size: 2 })).toEqual(["blue", "red"]);
    expect(isThirsty(garden.green, today)).toBe(false);
  });

  it("costs nothing to stay away: after a month the round is still small and nothing was lost", () => {
    const garden: Garden = Object.fromEntries(ids.map((id) => [id, { stage: 2, due: today, planted: today - 3, asleep: false }]));
    const later = today + 30;
    expect(todaysRound(garden, ids, later).length).toBe(6);
    expect(Object.values(garden).every((p) => p.stage === 2)).toBe(true);
  });

  it("ignores plants of words the language no longer has", () => {
    expect(todaysRound({ gone: { stage: 1, due: today - 1, planted: today - 2, asleep: false } }, ["red"], today)).toEqual(["red"]);
  });

  it("offers the answer among words of the same kind, the same way all day", () => {
    const a = choicesFor("red", words, today);
    expect(a).toHaveLength(3);
    expect(a).toContain("red");
    expect(new Set(a).size).toBe(3);
    expect(a.every((id) => ["red", "blue", "green", "yellow"].includes(id))).toBe(true);
    expect(choicesFor("red", words, today)).toEqual(a);
    const two = choicesFor("two", words, today);
    expect(two.sort()).toEqual(["one", "three", "two"]);
    expect(choicesFor("red", [{ id: "red", category: "colours" }, { id: "one", category: "numbers" }], today).sort()).toEqual(["one", "red"]);
  });

  it("lights a constellation only when every word of it is a star", () => {
    const star = { stage: TOP_STAGE, due: today + 9, planted: today - 60, asleep: false };
    const sky = constellations({ one: star, two: star, three: star, red: star, blue: { ...star, stage: 2 } }, words);
    expect(sky).toEqual([
      { category: "colours", total: 4, planted: 2, stars: 1, complete: false },
      { category: "numbers", total: 3, planted: 3, stars: 3, complete: true },
    ]);
  });

  it("reads a stored garden defensively", () => {
    expect(parseGarden(null)).toEqual({});
    expect(parseGarden({ red: { stage: 2, due: 5, planted: 1, asleep: false }, bad: { stage: 9, due: 5, planted: 1 }, worse: "x", half: { stage: 1 } })).toEqual({ red: { stage: 2, due: 5, planted: 1, asleep: false } });
  });

  it("keeps a stored FSRS memory and drops a damaged one", () => {
    const memory = { v: 1, stability: 4.5, difficulty: 5.5, last: 10, reps: 2, lapses: 0 };
    expect(parseGarden({ red: { stage: 2, due: 15, planted: 1, asleep: false, memory } }).red.memory).toEqual(memory);
    expect(parseGarden({ red: { stage: 2, due: 15, planted: 1, asleep: false, memory: { ...memory, stability: Number.NaN } } }).red).toEqual({ stage: 2, due: 15, planted: 1, asleep: false });
    expect(parseGarden({ red: { stage: 2, due: 15, planted: 1, asleep: false, memory: { ...memory, v: 9 } } }).red.memory).toBeUndefined();
  });
});
