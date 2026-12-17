/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { MIGRATION_FLAG, SAVED_LESSONS_KEY, migrateLevels, readProgress, type DeviceKv } from "@/engine/migrate-levels";

/** An in-memory stand-in for the device's store; `failOn` makes the write of one key fail. */
function memoryKv(initial: Record<string, unknown>, failOn?: string): DeviceKv & { data: Map<string, unknown>; writes: string[] } {
  const data = new Map<string, unknown>(Object.entries(structuredClone(initial)));
  const writes: string[] = [];
  return {
    data,
    writes,
    entries: async () => [...data.entries()].map(([k, v]) => [k, structuredClone(v)] as [string, unknown]),
    get: async (key) => structuredClone(data.get(key)),
    set: async (key, value) => {
      writes.push(key);
      data.set(key, structuredClone(value));
    },
    update: async (key, change) => {
      if (key === failOn) throw new Error("disk full");
      writes.push(key);
      data.set(key, structuredClone(change(structuredClone(data.get(key)))));
    },
  };
}

const old = (lessonId: string, ageGroup: string, extra: Record<string, unknown> = {}) => ({
  lessonId,
  language: "ku-kurmanji",
  ageGroup,
  stars: 2,
  bestScore: 6,
  maxScore: 9,
  attempts: 3,
  completedAt: "2026-11-01T10:00:00.000Z",
  ...extra,
});

describe("reading progress in either form", () => {
  it("reads the old form as the level its folder stood for, keeping every other field", () => {
    const read = readProgress(old("reng", "7-10", { note: "kept" }));
    expect(read).toMatchObject({ lessonId: "reng", level: 2, stars: 2, bestScore: 6, attempts: 3, note: "kept" });
    expect(read && "ageGroup" in read).toBe(false);
  });

  it("returns the new form as it is, and lets its level win over an age beside it", () => {
    const current = { lessonId: "reng", language: "ku-kurmanji", level: 3, stars: 1 };
    expect(readProgress(current)).toEqual(current);
    expect(readProgress({ ...current, ageGroup: "3-6" })).toEqual(current);
  });

  it("reads nothing out of what is neither form", () => {
    expect(readProgress(null)).toBeUndefined();
    expect(readProgress("x")).toBeUndefined();
    expect(readProgress([])).toBeUndefined();
    expect(readProgress({ lessonId: "a", language: "ku-kurmanji", ageGroup: "18+" })).toBeUndefined();
    expect(readProgress({ language: "ku-kurmanji", level: 1 })).toBeUndefined();
  });
});

describe("migrating a device from age groups to levels", () => {
  const device = () => ({
    "progress:ku-kurmanji:reng": old("reng", "3-6"),
    "progress:ku-kurmanji:hejmar": old("hejmar", "7-10"),
    "progress:ku-kurmanji:madde": old("madde", "11-15"),
    "progress:ku-kurmanji:already": { lessonId: "already", language: "ku-kurmanji", level: 2, stars: 3 },
    [SAVED_LESSONS_KEY]: ["ku-kurmanji/reng"],
    "draft:something": { text: "not progress" },
  });

  it("writes every record in the new form, loses nothing, and leaves what is not progress alone", async () => {
    const kv = memoryKv(device());
    const report = await migrateLevels(kv);
    expect(report).toMatchObject({ alreadyDone: false, migrated: 3, current: 1, untouched: [], complete: true });
    for (const [key, level, stars] of [["reng", 1, 2], ["hejmar", 2, 2], ["madde", 3, 2]] as const) {
      const now = kv.data.get(`progress:ku-kurmanji:${key}`) as Record<string, unknown>;
      expect(now).toMatchObject({ lessonId: key, level, stars, bestScore: 6, maxScore: 9, attempts: 3, completedAt: "2026-11-01T10:00:00.000Z" });
      expect("ageGroup" in now).toBe(false);
    }
    expect(kv.data.get("progress:ku-kurmanji:already")).toEqual(device()["progress:ku-kurmanji:already"]);
    expect(kv.data.get("draft:something")).toEqual({ text: "not progress" });
    expect(kv.data.get(MIGRATION_FLAG)).toBe(true);
  });

  it("forgets the offline marks, which named pages at the old address", async () => {
    const kv = memoryKv(device());
    await migrateLevels(kv);
    expect(kv.data.get(SAVED_LESSONS_KEY)).toEqual([]);
  });

  it("is idempotent: a second run reads and writes nothing", async () => {
    const kv = memoryKv(device());
    await migrateLevels(kv);
    const snapshot = structuredClone([...kv.data.entries()]);
    kv.writes.length = 0;
    const again = await migrateLevels(kv);
    expect(again).toMatchObject({ alreadyDone: true, migrated: 0, complete: true });
    expect(kv.writes).toEqual([]);
    expect([...kv.data.entries()]).toEqual(snapshot);
  });

  it("is also safe when the flag is missing but the records are already new: nothing is rewritten", async () => {
    const kv = memoryKv(device());
    await migrateLevels(kv);
    kv.data.delete(MIGRATION_FLAG);
    kv.writes.length = 0;
    const again = await migrateLevels(kv);
    expect(again).toMatchObject({ migrated: 0, current: 4, complete: true });
    expect(kv.writes).toEqual([MIGRATION_FLAG]);
  });

  it("leaves a record it cannot write exactly as it was, keeps the rest moving, and does not set the flag", async () => {
    const before = device();
    const kv = memoryKv(before, "progress:ku-kurmanji:hejmar");
    const report = await migrateLevels(kv);
    expect(report.complete).toBe(false);
    expect(report.untouched).toEqual(["progress:ku-kurmanji:hejmar"]);
    expect(report.migrated).toBe(2);
    expect(kv.data.get("progress:ku-kurmanji:hejmar")).toEqual(before["progress:ku-kurmanji:hejmar"]);
    expect(kv.data.has(MIGRATION_FLAG)).toBe(false);
    // The offline marks are only forgotten once every record is across.
    expect(kv.data.get(SAVED_LESSONS_KEY)).toEqual(["ku-kurmanji/reng"]);
    // The old form is still read the same while it waits, and the next run finishes the job.
    expect(readProgress(kv.data.get("progress:ku-kurmanji:hejmar"))?.level).toBe(2);
    const healed = memoryKv(Object.fromEntries(kv.data));
    expect(await migrateLevels(healed)).toMatchObject({ migrated: 1, complete: true });
  });

  it("does not touch a record it cannot read, and says which", async () => {
    const kv = memoryKv({ "progress:ku-kurmanji:odd": { lessonId: "odd", language: "ku-kurmanji", ageGroup: "18+" }, "progress:ku-kurmanji:reng": old("reng", "3-6") });
    const report = await migrateLevels(kv);
    expect(report.untouched).toEqual(["progress:ku-kurmanji:odd"]);
    expect(kv.data.get("progress:ku-kurmanji:odd")).toEqual({ lessonId: "odd", language: "ku-kurmanji", ageGroup: "18+" });
    expect(report.complete).toBe(true);
  });

  it("works on an empty device", async () => {
    const kv = memoryKv({});
    expect(await migrateLevels(kv)).toMatchObject({ migrated: 0, current: 0, complete: true });
    expect(kv.data.get(MIGRATION_FLAG)).toBe(true);
  });

  it("does not overwrite a lesson finished a moment ago with the old copy it read earlier", async () => {
    const kv = memoryKv({ "progress:ku-kurmanji:reng": old("reng", "3-6") });
    const update = kv.update.bind(kv);
    // A lesson is finished between the migration's read and its write: the write sees the newer value.
    kv.update = async (key, change) => {
      kv.data.set(key, { lessonId: "reng", language: "ku-kurmanji", level: 1, stars: 3, bestScore: 9, maxScore: 9, attempts: 4 });
      await update(key, change);
    };
    await migrateLevels(kv);
    expect(kv.data.get("progress:ku-kurmanji:reng")).toMatchObject({ stars: 3, attempts: 4, level: 1 });
  });
});
