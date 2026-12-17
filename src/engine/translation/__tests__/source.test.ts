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
import { checkContextFor, doubtfulCount, flagsOf, nextDoubtful } from "@/engine/translation/doubts";
import { applyEvent, createProject, projectFile } from "@/engine/translation/project";
import { fromFile, fromText, MAX_SOURCE_FILE } from "@/engine/translation/source";
import { segmentText } from "@/engine/translation/segment";

const NOW = "2026-11-21T10:00:00.000Z";

describe("reading a source", () => {
  it("reads text, Markdown, a library book, a lesson and a message file by name and shape", () => {
    expect(fromFile("story.txt", "Bir. İki.")).toMatchObject({ ok: true, format: "text", title: "story" });
    expect(fromFile("story.md", "# Başlık\n\nBir.")).toMatchObject({ ok: true, format: "markdown" });
    const book = readFileSync(join(process.cwd(), "content/library/ku-kurmanji/pisika-bicuk-u-sterk.json"), "utf8");
    expect(fromFile("book.json", book)).toMatchObject({ ok: true, format: "book", language: "ku-kurmanji" });
    const lesson = readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/hejmar.json"), "utf8");
    expect(fromFile("lesson.json", lesson)).toMatchObject({ ok: true, format: "lesson", language: "ku-kurmanji" });
    const messages = fromFile("en.json", JSON.stringify({ "_meta.note": "x", "home.title": "Welcome" }));
    expect(messages.ok && messages.segmented.segments.map((s) => s.unit)).toEqual(["home.title"]);
  });

  it("refuses what it cannot read, and points a project file to the right door", () => {
    expect(fromFile("a.pdf", "%PDF")).toEqual({ ok: false, problem: "not-a-source" });
    expect(fromFile("a.json", "{nope")).toEqual({ ok: false, problem: "not-a-source" });
    expect(fromFile("a.json", JSON.stringify({ a: 1 }))).toEqual({ ok: false, problem: "not-a-source" });
    expect(fromText("   ", false)).toEqual({ ok: false, problem: "empty" });
    expect(fromText("x".repeat(MAX_SOURCE_FILE + 1), false)).toEqual({ ok: false, problem: "too-large" });
    expect(fromText("a\u0007b.", false)).toEqual({ ok: false, problem: "control-characters" });
    const p = createProject({ id: "t-abcdefghijkl", title: "x", sourceLanguage: "tr", targetLanguage: "ku-kurmanji", sourceFormat: "text", sourceRef: { kind: "paste" }, licence: "CC0-1.0", sourceCredit: "", penName: "", now: NOW, segmented: segmentText("Bir.", false) });
    expect(fromFile("p.json", projectFile(p))).toMatchObject({ ok: false, problem: "project-file" });
  });
});

describe("doubts across a project", () => {
  it("finds the next doubtful sentence and forgets dismissed flags", () => {
    let p = createProject({ id: "t-abcdefghijkl", title: "x", sourceLanguage: "tr", targetLanguage: "ku-kurmanji", sourceFormat: "text", sourceRef: { kind: "paste" }, licence: "CC0-1.0", sourceCredit: "", penName: "", now: NOW, segmented: segmentText("Kuş uçtu. Ahmet 1938 yılında doğdu. Kedi uyudu.", false) });
    const [a, b, c] = p.segments;
    p = applyEvent(p, a.id, { type: "type", text: "Çivîk firiya." }, NOW);
    p = applyEvent(p, b.id, { type: "type", text: "Ahmet di wê salê de ji dayik bû." }, NOW);
    p = applyEvent(p, c.id, { type: "type", text: "Pisîk raza." }, NOW);
    let ctx = checkContextFor(p, {});
    expect(nextDoubtful(p, 0, ctx)).toBe(1);
    expect(doubtfulCount(p, ctx)).toBe(1);
    for (const f of flagsOf(p, b, ctx)) p = applyEvent(p, b.id, { type: "dismiss", key: f.key }, NOW);
    ctx = checkContextFor(p, {});
    expect(nextDoubtful(p, 0, ctx)).toBe(-1);
  });
});
