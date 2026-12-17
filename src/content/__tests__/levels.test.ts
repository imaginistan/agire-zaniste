/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bookSchema } from "@/content/schema/book.schema";
import { lessonObjectSchema, lessonSchema, parseLesson } from "@/content/schema/lesson.schema";
import { contentIndex } from "@/content/registry";

const without = <T extends Record<string, unknown>>(value: T, key: string): Record<string, unknown> => Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));
const json = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), "utf8")) as Record<string, unknown>;

describe("lessons and books carry a level, not an age", () => {
  const lesson = json("content/lessons/ku-kurmanji/reng.json");
  const book = json("content/library/ku-kurmanji/pisika-bicuk-u-sterk.json");

  it("ships no age anywhere in the content files or the index", () => {
    expect("ageGroup" in lesson).toBe(false);
    expect([1, 2, 3]).toContain(lesson.level);
    expect("ageGroup" in book).toBe(false);
    expect(contentIndex.lessons.every((l) => !("ageGroup" in l) && [1, 2, 3].includes(l.level))).toBe(true);
  });

  it("reads a lesson written before levels: the folder becomes the level, and the age is gone from the result", () => {
    const rest = without(lesson, "level");
    for (const [folder, level] of [["3-6", 1], ["7-10", 2], ["11-15", 3]] as const) {
      const parsed = parseLesson({ ...rest, ageGroup: folder });
      expect(parsed.ok && parsed.lesson.level).toBe(level);
      expect(JSON.stringify(parsed.ok && parsed.lesson)).not.toContain("ageGroup");
    }
  });

  it("lets an explicit level win over an age beside it, and refuses an age that is none of the folders", () => {
    expect(lessonSchema.parse({ ...lesson, level: 3, ageGroup: "3-6" }).level).toBe(3);
    const rest = without(lesson, "level");
    expect(lessonSchema.safeParse({ ...rest, ageGroup: "18+" }).success).toBe(false);
    expect(lessonSchema.safeParse({ ...rest }).success).toBe(false);
    expect(lessonSchema.safeParse({ ...lesson, level: 4 }).success).toBe(false);
  });

  it("writes lessons with a level only: the schema that is exported has no age field", () => {
    expect(Object.keys(lessonObjectSchema.shape)).toContain("level");
    expect(Object.keys(lessonObjectSchema.shape)).not.toContain("ageGroup");
  });

  it("reads a book written before levels the same way", () => {
    const rest = without(book, "level");
    const parsed = bookSchema.parse({ ...rest, ageGroup: "7-10" });
    expect(parsed.level).toBe(2);
    expect("ageGroup" in parsed).toBe(false);
    expect(bookSchema.parse(book).level).toBe(book.level);
  });
});
