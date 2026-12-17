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
import type { Book } from "@/content/schema/book.schema";
import { apply, emptyState } from "@/engine/contrib/apply";
import { describe as describeContribution } from "@/engine/contrib/describe";
import { parseContribution } from "@/engine/contrib/schema";
import { creditFor, exportBook } from "@/engine/translation/export";
import { applyEvent, createProject } from "@/engine/translation/project";
import { translationContribution } from "@/engine/translation/publish";
import { segmentBook } from "@/engine/translation/segment";
import { contributionPullRequest } from "@/lib/contrib/pull-request";

const NOW = "2026-11-21T10:00:00.000Z";
const book = JSON.parse(readFileSync(join(process.cwd(), "content/library/ku-kurmanji/pisika-bicuk-u-sterk.json"), "utf8")) as Book;

function finishedBookContribution(helper = false) {
  let p = createProject({ id: "t-abcdefghijkl", title: book.title, sourceLanguage: "ku-kurmanji", targetLanguage: "tr", sourceFormat: "book", sourceRef: { kind: "book", id: book.id }, licence: "CC-BY-SA-4.0", sourceCredit: book.contributor.name, penName: "Berfin", now: NOW, segmented: segmentBook(book), original: book });
  for (const [i, s] of p.segments.entries()) {
    p = helper && i === 0 ? applyEvent(p, s.id, { type: "draft", text: `TR ${s.source}`, origin: "helper" }, NOW) : applyEvent(p, s.id, { type: "type", text: `TR ${s.source}` }, NOW);
    p = applyEvent(p, s.id, { type: "approve" }, NOW);
  }
  const exported = exportBook(p, { id: "kucuk-kedi-ve-yildiz", schoolName: "School", credit: creditFor(p, "Teacher collective"), today: "2026-11-21" });
  if (!exported.ok) throw new Error("export failed");
  return translationContribution(p, exported.value as Book, { id: "c-translate0001", createdAt: "2026-11-21", author: { penName: "Berfin" } });
}

describe("finished translations go through the contribution path", () => {
  it("becomes a book-new contribution that applies, is described and becomes one book file in a pull request", () => {
    const parsed = finishedBookContribution();
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const c = parsed.contribution;
    expect(c).toMatchObject({ kind: "book-new", madeWith: "hand", needsReview: true });
    expect(apply(emptyState(), c).ok).toBe(true);
    expect(describeContribution(c, "en").headline).toContain(`TR ${book.title}`);
    const pr = contributionPullRequest({ contributions: [c], loadLesson: () => null, loadCurriculum: () => null, shippedBooks: () => [] });
    expect(pr.problems).toEqual([]);
    expect(Object.keys(pr.files).sort()).toEqual(["content/library/tr/kucuk-kedi-ve-yildiz.json", "contributions/2026-11-21-c-translate0001.json"]);
    const record = JSON.parse(Buffer.from(pr.files["contributions/2026-11-21-c-translate0001.json"], "base64").toString());
    expect(record.book.pages).toBeUndefined();
    expect(pr.body).toContain("Library books added (content/library/):** 1");
  });

  it("is described in the interface's own words where they are translated, and with no English around the title where they are not", () => {
    const parsed = finishedBookContribution();
    if (!parsed.ok || parsed.contribution.kind !== "book-new") throw new Error("fixture");
    const c = parsed.contribution;
    const en = describeContribution(c, "en");
    const tr = describeContribution(c, "tr");
    expect(en.headline).toMatch(/^A new library book/);
    expect(tr.headline).not.toMatch(/^A new library book/);
    // Kurmanji is one of the three complete languages: its own words, with the title in them.
    const ku = describeContribution(c, "ku-kurmanji");
    expect(ku.headline).toMatch(/^Pirtûkeke nû ya pirtûkxaneyê/);
    expect(ku.headline).toContain(c.book.title);
    for (const locale of ["ku-sorani", "ku-zazaki", "ar", "fa"] as const) {
      const d = describeContribution(c, locale);
      // Until the words are translated: the book's own title, and the lines the interface already had.
      expect([locale, d.headline]).toEqual([locale, c.book.title]);
      expect(d.lines.join(" ")).not.toContain("Where it comes from");
    }
  });

  it("says when the helper drafted part of it", () => {
    const parsed = finishedBookContribution(true);
    expect(parsed.ok && parsed.contribution.madeWith).toBe("local-ai");
  });

  it("never replaces a book the library already has, and refuses pictures named by an address", () => {
    const parsed = finishedBookContribution();
    if (!parsed.ok) throw new Error("fixture");
    const c = parsed.contribution;
    const pr = contributionPullRequest({ contributions: [c], loadLesson: () => null, loadCurriculum: () => null, shippedBooks: () => ["kucuk-kedi-ve-yildiz"] });
    expect(pr.problems.length).toBe(1);
    if (c.kind !== "book-new") throw new Error("kind");
    const hostile = { ...c, book: { ...c.book, cover: "http://x" } };
    const reparsed = parseContribution(hostile);
    expect(reparsed.ok && apply(emptyState(), reparsed.contribution).ok).toBe(false);
    expect(parseContribution({ ...c, book: { ...c.book, extra: 1 } }).ok).toBe(false);
  });
});
