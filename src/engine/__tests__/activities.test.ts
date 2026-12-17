/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { lessonSchema, type Lesson } from "@/content/schema/lesson.schema";
import { createMemory, memoryDone, memoryReducer, memoryResult } from "@/engine/activities/memory";
import { createSort, sortDone, sortReducer, sortResult } from "@/engine/activities/sort";
import { createSong, songDone, songReducer } from "@/engine/activities/song";

const base = {
  schemaVersion: "1.0",
  language: "ku-kurmanji",
  level: 1,
  title: "T",
  description: "",
  contributor: { name: "Tester" },
  license: "CC-BY-SA-4.0",
  version: 1,
  createdAt: "2026-01-01",
  needsReview: true,
  rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
};

const memory: Lesson = lessonSchema.parse({
  ...base,
  id: "mem",
  type: "memory",
  items: [
    { id: "a", prompt: { text: "pisîk" }, match: { emoji: "🐱" } },
    { id: "b", prompt: { text: "kûçik" }, match: { emoji: "🐶" } },
    { id: "c", prompt: { text: "hesp" }, match: { emoji: "🐴" } },
  ],
});

const sort: Lesson = lessonSchema.parse({
  ...base,
  id: "srt",
  type: "sort",
  subject: "nature",
  groups: [
    { id: "fruit", label: "Fêkî" },
    { id: "animal", label: "Heywan" },
  ],
  items: [
    { id: "s1", prompt: { emoji: "🍎" }, group: "fruit" },
    { id: "s2", prompt: { emoji: "🐱" }, group: "animal" },
    { id: "s3", prompt: { emoji: "🍇" }, group: "fruit" },
  ],
});

describe("schema", () => {
  it("defaults subject and attribution", () => {
    expect(memory.subject).toBe("language");
    expect(memory.contributor.attribution).toBe("name");
    expect(sort.subject).toBe("nature");
  });
  it("rejects a sort item whose group does not exist", () => {
    const bad = lessonSchema.safeParse({ ...sort, items: [...sort.items.slice(0, 2), { id: "x", prompt: { emoji: "🚗" }, group: "car" }] });
    expect(bad.success).toBe(false);
  });
  it("rejects a memory card without a match", () => {
    const bad = lessonSchema.safeParse({ ...memory, items: [...memory.items.slice(0, 2), { id: "z", prompt: { text: "mî" } }] });
    expect(bad.success).toBe(false);
  });
});

describe("memory game", () => {
  it("matches pairs, closes mismatches and scores by moves", () => {
    const reduce = memoryReducer(memory);
    let s = createMemory(memory, 5);
    expect(s.tiles).toHaveLength(6);
    // A mismatch first.
    s = reduce(s, { type: "flip", key: "a:p" });
    s = reduce(s, { type: "flip", key: "b:m" });
    expect(s.mismatch).toBe(true);
    s = reduce(s, { type: "flip", key: "c:p" }); // ignored while two are open
    expect(s.open).toEqual(["a:p", "b:m"]);
    s = reduce(s, { type: "hide" });
    for (const id of ["a", "b", "c"]) {
      s = reduce(s, { type: "flip", key: `${id}:p` });
      s = reduce(s, { type: "flip", key: `${id}:m` });
    }
    expect(memoryDone(memory, s)).toBe(true);
    expect(s.moves).toBe(4);
    expect(memoryResult(memory, s).stars).toBe(3);
  });
});

describe("sort game", () => {
  it("counts wrong baskets and completes when every item is placed", () => {
    const reduce = sortReducer(sort);
    let s = createSort(sort);
    s = reduce(s, { type: "select", cardId: "s1" });
    s = reduce(s, { type: "drop", groupId: "animal" });
    expect(s.mistakes).toBe(1);
    expect(s.lastWrong).toEqual({ cardId: "s1", groupId: "animal" });
    s = reduce(s, { type: "drop", groupId: "fruit" });
    s = reduce(s, { type: "select", cardId: "s2" });
    s = reduce(s, { type: "drop", groupId: "animal" });
    s = reduce(s, { type: "select", cardId: "s3" });
    s = reduce(s, { type: "drop", groupId: "fruit" });
    expect(sortDone(sort, s)).toBe(true);
    expect(sortResult(sort, s).stars).toBe(2);
  });
});

describe("song", () => {
  it("completes when every line was heard", () => {
    const song = lessonSchema.parse({
      ...base,
      id: "song",
      type: "song",
      subject: "music",
      items: [
        { id: "l1", prompt: { text: "Sêv sor e" } },
        { id: "l2", prompt: { text: "Dar kesk e" } },
        { id: "l3", prompt: { text: "Ezman şîn e" } },
      ],
    });
    const reduce = songReducer(song);
    let s = createSong();
    for (const id of ["l1", "l2"]) s = reduce(s, { type: "heard", cardId: id });
    expect(songDone(song, s)).toBe(false);
    s = reduce(s, { type: "heard", cardId: "l3" });
    expect(songDone(song, s)).toBe(true);
  });
});

describe("structured input for creative types", () => {
  const common = { language: "ku-kurmanji", level: 1 as const, today: "2026-11-01" };
  it("builds a sort lesson from basket lines", async () => {
    const { parseStructuredLesson } = await import("@/lib/llm/structured-parser");
    const r = parseStructuredLesson({ ...common, type: "sort", subject: "nature", text: "Fêkî an heywan?\nFêkî = 🍎: sêv = 🍎, 🍇\nHeywan = 🐾: pisîk = 🐱, 🐶" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.groups?.map((g) => g.label)).toEqual(["Fêkî", "Heywan"]);
    expect(r.lesson.items).toHaveLength(4);
    expect(r.lesson.items[1].prompt.emoji).toBe("🍇");
    expect(r.lesson.subject).toBe("nature");
  });
  it("builds memory pairs and song lines", async () => {
    const { parseStructuredLesson } = await import("@/lib/llm/structured-parser");
    const mem = parseStructuredLesson({ ...common, type: "memory", text: "Heywan\npisîk = 🐱\nkûçik = 🐶\nhesp = 🐴" });
    expect(mem.ok && mem.lesson.items[0].match?.emoji).toBe("🐱");
    const song = parseStructuredLesson({ ...common, type: "song", text: "Rengan\nSêv sor e = 🍎\nDar kesk e = 🌳\nEzman şîn e = 🌌" });
    expect(song.ok && song.lesson.items.map((c) => c.prompt.text)).toEqual(["Sêv sor e", "Dar kesk e", "Ezman şîn e"]);
  });
});
