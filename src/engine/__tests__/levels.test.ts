/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { groupBySubject, isLevel, lessonSequence, levelFromKey, levelKey, nextInSequence, pathWithoutFolder, type Level } from "@/engine/levels";
import { LEGACY_FOLDERS, legacyOfLevel, levelFromLegacy, upgradeAgeGroup, withoutAgeGroup } from "@/content/schema/levels";

const lesson = (id: string, level: Level, subject: "language" | "math" = "language") => ({ id, level, subject });

describe("levels instead of ages", () => {
  it("knows exactly the levels 1, 2 and 3, and writes them as keys", () => {
    expect([1, 2, 3].every(isLevel)).toBe(true);
    expect([0, 4, 1.5, "1", null].some(isLevel)).toBe(false);
    expect(levelKey(2)).toBe("2");
    expect(levelFromKey("3")).toBe(3);
    expect(levelFromKey("7-10")).toBeUndefined();
  });

  it("numbers the old folders 1, 2 and 3 and back", () => {
    expect(LEGACY_FOLDERS.map((folder) => levelFromLegacy(folder))).toEqual([1, 2, 3]);
    expect(([1, 2, 3] as const).map(legacyOfLevel)).toEqual(["3-6", "7-10", "11-15"]);
    expect(levelFromLegacy("18+")).toBeUndefined();
  });

  it("turns an old ageGroup into a level, lets an explicit level win, and drops the age either way", () => {
    expect(upgradeAgeGroup({ id: "x", ageGroup: "7-10" })).toEqual({ id: "x", level: 2 });
    expect(upgradeAgeGroup({ id: "x", ageGroup: "3-6", level: 3 })).toEqual({ id: "x", level: 3 });
    expect(upgradeAgeGroup({ id: "x", level: 1 })).toEqual({ id: "x", level: 1 });
    expect(withoutAgeGroup({ kind: "lesson", ageGroup: "11-15" })).toEqual({ kind: "lesson" });
    expect(upgradeAgeGroup("not an object")).toBe("not an object");
  });

  it("puts all lessons of a language in one sequence, level by level, keeping the given order inside a level", () => {
    const entries = [lesson("c", 3), lesson("a2", 1), lesson("b", 2), lesson("a1", 1)];
    expect(lessonSequence(entries).map((e) => e.id)).toEqual(["a2", "a1", "b", "c"]);
  });

  it("leads from the last lesson of one level to the first of the next", () => {
    const entries = [lesson("a", 1), lesson("b", 2), lesson("c", 2)];
    expect(nextInSequence(entries, "a")?.id).toBe("b");
    expect(nextInSequence(entries, "b")?.id).toBe("c");
    expect(nextInSequence(entries, "c")).toBeUndefined();
    expect(nextInSequence(entries, "missing")).toBeUndefined();
  });

  it("groups the one list by subject without empty groups", () => {
    const entries = [lesson("m", 2, "math"), lesson("l2", 2), lesson("l1", 1)];
    expect(groupBySubject(entries)).toEqual([
      { subject: "language", lessons: [lesson("l1", 1), lesson("l2", 2)] },
      { subject: "math", lessons: [lesson("m", 2, "math")] },
    ]);
    expect(groupBySubject([])).toEqual([]);
  });
});

describe("addresses that still carry an age folder", () => {
  it("sends an old lesson address to the lesson, and an old folder address to the language's list", () => {
    expect(pathWithoutFolder("/ku/learn/kurmanji/7-10/animals-1")).toBe("/ku/learn/kurmanji/animals-1");
    expect(pathWithoutFolder("/en/learn/zazaki/3-6")).toBe("/en/learn/zazaki");
    expect(pathWithoutFolder("/en/learn/zazaki/11-15/")).toBe("/en/learn/zazaki");
  });

  it("sends an old lesson file to the moved file", () => {
    expect(pathWithoutFolder("/content/lessons/kurmanji/3-6/animals-1.json")).toBe("/content/lessons/kurmanji/animals-1.json");
  });

  it("leaves every address of the new shape alone", () => {
    for (const path of [
      "/en/learn/kurmanji",
      "/en/learn/kurmanji/animals-1",
      "/en/learn/kurmanji/animals-1/",
      "/content/lessons/kurmanji/animals-1.json",
      "/en/learn/kurmanji/3-6x",
      "/en/learn/kurmanji/7-10/a/b",
      "/en/library/kurmanji/7-10",
      "/",
    ]) {
      expect(pathWithoutFolder(path)).toBeNull();
    }
  });
});
