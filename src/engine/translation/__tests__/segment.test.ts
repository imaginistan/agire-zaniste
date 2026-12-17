/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { align, carryWork } from "@/engine/translation/align";
import { rebuildText, segmentBook, segmentLesson, segmentMessages, segmentText, splitSentences, unitTexts, MAX_SEGMENTS_PER_CHAPTER } from "@/engine/translation/segment";
import { emptyWork, reduceSegment } from "@/engine/translation/state";
import type { Book } from "@/content/schema/book.schema";
import { parseLesson } from "@/content/schema/lesson.schema";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const texts = (s: string) => splitSentences(s).map((x) => x.text);

describe("sentence splitting", () => {
  it("splits Turkish, English and Sorani prose at sentence ends", () => {
    expect(texts("Ahmet okula gitti. Hava çok soğuktu! Neden?")).toEqual(["Ahmet okula gitti.", "Hava çok soğuktu!", "Neden?"]);
    expect(texts("The cat sat. It was 1938. Then it rained.")).toEqual(["The cat sat.", "It was 1938.", "Then it rained."]);
    expect(texts("پشیلەکە خەوت. ئێمە چووینە قوتابخانە؟ بەڵێ.")).toEqual(["پشیلەکە خەوت.", "ئێمە چووینە قوتابخانە؟", "بەڵێ."]);
  });

  it("does not split after abbreviations, initials, Turkish ordinals or before a lower-case word", () => {
    expect(texts("Dr. Kaya geldi. Sonra gitti.")).toEqual(["Dr. Kaya geldi.", "Sonra gitti."]);
    expect(texts("A. Argiş wrote it. We read it.")).toEqual(["A. Argiş wrote it.", "We read it."]);
    expect(texts("Ali 3. sınıfta okuyor. Çok sever.")).toEqual(["Ali 3. sınıfta okuyor.", "Çok sever."]);
    expect(texts("He said \"stop.\" Then left.")).toEqual(["He said \"stop.\"", "Then left."]);
  });

  it("keeps the whitespace between sentences so a unit can be joined back", () => {
    const parts = splitSentences("One.  Two.\tThree.");
    expect(parts.map((p) => p.text + p.joiner).join("")).toBe("One.  Two.\tThree.");
  });
});

const BOOK_MD = `# Pisîka biçûk

Pisîk li malê bû. Ew birçî bû.

- Sêv
- Nan

\`\`\`
code stays
\`\`\`

## Beşa duyem

Paşê ew çû baxçeyê.
`;

describe("segmentation", () => {
  it("keeps the Markdown shape and rebuilds it exactly from the source", () => {
    const seg = segmentText(BOOK_MD, true);
    expect(seg.segments.map((s) => s.source)).toEqual(["Pisîka biçûk", "Pisîk li malê bû.", "Ew birçî bû.", "Sêv", "Nan", "Beşa duyem", "Paşê ew çû baxçeyê."]);
    expect(seg.chapters.map((c) => c.title)).toEqual(["Pisîka biçûk", "Beşa duyem"]);
    expect(seg.segments.find((s) => s.source === "Paşê ew çû baxçeyê.")?.chapter).toBe(1);
    expect(rebuildText(seg.skeleton, unitTexts(seg.segments, (s) => s.source))).toBe(BOOK_MD);
  });

  it("rebuilds plain text with leading blank lines and no final newline", () => {
    const text = "\n\nBir. İki.\n\nÜç.";
    const seg = segmentText(text, false);
    expect(rebuildText(seg.skeleton, unitTexts(seg.segments, (s) => s.source))).toBe(text);
  });

  it("gives every segment a stable id from its own text, repeats numbered", () => {
    const a = segmentText("Evet. Hayır. Evet.", false);
    expect(a.segments.map((s) => s.id)).toEqual([a.segments[0].id, a.segments[1].id, `${a.segments[0].id}-1`]);
    const b = segmentText("Yeni bir cümle. Evet. Hayır. Evet.", false);
    expect(b.segments.slice(1).map((s) => s.id)).toEqual(a.segments.map((s) => s.id));
  });

  it("cuts long chapters into parts so one screen never holds more than the limit", () => {
    const text = Array.from({ length: 130 }, (_, i) => `Sentence number ${i + 1} is here.`).join("\n\n");
    const seg = segmentText(text, false);
    expect(seg.chapters.length).toBe(Math.ceil(130 / MAX_SEGMENTS_PER_CHAPTER));
    for (let c = 0; c < seg.chapters.length; c++) expect(seg.segments.filter((s) => s.chapter === c).length).toBeLessThanOrEqual(MAX_SEGMENTS_PER_CHAPTER);
    expect(seg.chapters.map((c) => c.part)).toEqual([1, 2, 3, 4]);
  });

  it("segments a library book, a lesson and a message file by field", () => {
    const book = JSON.parse(readFileSync(join(process.cwd(), "content/library/ku-kurmanji/pisika-bicuk-u-sterk.json"), "utf8")) as Book;
    const seg = segmentBook(book);
    expect(seg.segments[0].unit).toBe("title");
    expect(seg.segments.some((s) => s.unit === "pages.0.panels.0.text")).toBe(true);
    const lessonFile = readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/hejmar.json"), "utf8");
    const lesson = parseLesson(JSON.parse(lessonFile));
    expect(lesson.ok).toBe(true);
    if (lesson.ok) expect(segmentLesson(lesson.lesson).segments[0].unit).toBe("title");
    const msgs = segmentMessages({ "home.title": "Welcome, {name}.", "home.sub": "Learn. Play.", "studio.title": "Workshop" });
    expect(msgs.segments.map((s) => s.unit)).toEqual(["home.title", "home.sub", "home.sub", "studio.title"]);
    expect(msgs.chapters.map((c) => c.title)).toEqual(["home", "studio"]);
  });
});

describe("alignment after the source changed", () => {
  const typed = (id: string, text: string) => ({ [id]: reduceSegment(reduceSegment(emptyWork(), { type: "type", text }), { type: "approve" }) });

  it("keeps exact matches, re-opens fuzzy matches and starts new ones empty", () => {
    const before = segmentText("Ahmet okula gitti. Hava çok soğuktu. Kar yağıyordu.", false);
    const work = { ...typed(before.segments[0].id, "Ehmed çû dibistanê."), ...typed(before.segments[1].id, "Hewa pir sar bû."), ...typed(before.segments[2].id, "Berf dibariya.") };
    // A typo fixed in sentence 2, a new sentence added, sentence 3 removed.
    const after = segmentText("Ahmet okula gitti. Hava pek soğuktu. Annesi bekliyordu.", false);
    const { matches, removed } = align(before.segments, after.segments);
    expect(matches.get(after.segments[0].id)?.kind).toBe("exact");
    expect(matches.get(after.segments[1].id)?.kind).toBe("fuzzy");
    expect(matches.has(after.segments[2].id)).toBe(false);
    expect(removed).toEqual([before.segments[2].id]);

    const carried = carryWork(before.segments, after.segments, work);
    expect(carried.report).toEqual({ kept: 1, changed: 1, added: 1, removed: 1 });
    expect(carried.work[after.segments[0].id].status).toBe("approved");
    expect(carried.work[after.segments[1].id]).toMatchObject({ target: "Hewa pir sar bû.", status: "edited", sourceChanged: true });
    expect(carried.work[after.segments[2].id].status).toBe("empty");
    // The re-opened segment can be undone to its approved state.
    expect(reduceSegment(carried.work[after.segments[1].id], { type: "undo" }).status).toBe("approved");
  });

  it("pairs repeated sentences in order even when one copy moved", () => {
    const before = segmentText("Erê. Na. Erê.", false);
    const after = segmentText("Na. Erê. Erê.", false);
    const { matches } = align(before.segments, after.segments);
    expect([...matches.values()].every((m) => m.kind === "exact")).toBe(true);
    expect(matches.size).toBe(3);
  });
});
