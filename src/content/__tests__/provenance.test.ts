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
import { bookSchema, type Book } from "@/content/schema/book.schema";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import {
  itemProvenanceSchema,
  partProvenanceSchema,
  provenanceFromAdaptedFrom,
  provenanceOf,
  provenanceProblems,
  provenanceRefusal,
  workProvenanceSchema,
  type PartProvenance,
  type WorkProvenance,
} from "@/content/schema/provenance.schema";
import { videoProvenance, videoSchema } from "@/content/schema/video.schema";
import { creditCounts, creditLines, groupCredits, itemCreditLines, lessonMediaUrls, thirdPartyRecords, uncreditedFiles, withFileCredits } from "@/content/attribution";
import { createTranslator } from "@/i18n/messages";
import { refusedLessonsIn, withPackageMedia } from "@/lib/agir/lessons";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

const fixture = (path: string) => JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/library", path), "utf8")) as Book;
const storybook = fixture("ku-kurmanji/fixture-ewra-picuk.json");
const poemBook = fixture("ku-sorani/fixture-helbest.json");
const codes = (record: WorkProvenance | PartProvenance, year = 2026, resultLicence?: string) => provenanceProblems(record, { year, kind: "kind" in record ? record.kind : undefined, resultLicence }).map((p) => p.code);

// A CC BY-SA encyclopedia article, credited by its address and the link to its list of authors.
const article: WorkProvenance = {
  title: "Hespê (invented article)",
  creators: [{ name: "Wikipedia contributors", role: "contributors" }],
  source: { name: "Wikipedia", url: "https://ku.wikipedia.org/wiki/Hesp", historyUrl: "https://ku.wikipedia.org/w/index.php?title=Hesp&action=history" },
  licence: "CC-BY-SA-4.0",
  retrieved: "2026-11-21",
  changes: ["adapted", "excerpted"],
  changeNote: "simplified for offline reading",
  language: "ku-kurmanji",
};

// A CC0 museum picture used unchanged inside a lesson.
const museumImage: PartProvenance = {
  kind: "image",
  ref: "/content/assets/ku-kurmanji/kilim-1890.jpg",
  title: "Woven bag face (invented record)",
  creators: [{ name: "Unknown weaver", role: "author" }],
  source: { name: "Example Museum", url: "https://example.org/museum/objects/1" },
  licence: "CC0-1.0",
  retrieved: "2026-11-21",
  changes: ["cropped"],
};

// A public-domain poem: free in the EU because its author died more than 70 years ago.
const poem: WorkProvenance = {
  title: "An old poem (invented)",
  creators: [{ name: "A. Poet", role: "author" }],
  source: { name: "Example Archive", url: "https://example.org/poem" },
  licence: "public-domain",
  retrieved: "2026-11-21",
  changes: ["unchanged"],
  publicDomain: { basis: "author-died", jurisdiction: "EU", deathYear: 1955 },
};

const lesson = (extra: Partial<Lesson> = {}): unknown => ({
  schemaVersion: "1.0",
  id: "pirtuk",
  language: "ku-kurmanji",
  level: 2,
  type: "vocabulary",
  title: "Peyv",
  description: "",
  contributor: { name: "Berfin", attribution: "pseudonym" },
  license: "CC-BY-SA-4.0",
  version: 1,
  createdAt: "2026-11-22",
  needsReview: true,
  rewards: { starsPerCorrect: 1, bonusForPerfect: 0 },
  items: ["a", "b", "c"].map((id) => ({ id, prompt: { text: id, ...(id === "a" ? { imageUrl: museumImage.ref } : {}) }, options: [{ id: "x", text: "x" }, { id: "y", text: "y" }], correctOptionId: "x" })),
  ...extra,
});

describe("the provenance model accepts complete records", () => {
  it("a CC BY storybook translated into Kurmancî, with a public-domain passage inside", () => {
    const parsed = bookSchema.safeParse(storybook);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    expect(provenanceOf(parsed.data!)?.work?.licence).toBe("CC-BY-4.0");
    expect(provenanceOf(parsed.data!)?.parts?.[0].publicDomain).toEqual({ basis: "author-died", jurisdiction: "EU", deathYear: 1920 });
    expect(bookSchema.safeParse(poemBook).success).toBe(true);
  });

  it("a CC BY-SA encyclopedia article with the link to its authors", () => {
    expect(workProvenanceSchema.safeParse(article).success).toBe(true);
    expect(codes(article, 2026, "CC-BY-SA-4.0")).toEqual([]);
    const { historyUrl: _h, ...noHistory } = article.source;
    void _h;
    expect(codes({ ...article, source: noHistory })).toEqual(["history-required"]);
  });

  it("a CC0 museum picture inside a lesson, credited once and carried along", () => {
    expect(partProvenanceSchema.safeParse(museumImage).success).toBe(true);
    const parsed = parseLesson(lesson());
    if (!parsed.ok) throw new Error(parsed.errors.join("; "));
    const used = lessonMediaUrls(parsed.lesson);
    expect(used).toEqual([museumImage.ref]);
    const credits = new Map([[museumImage.ref, museumImage]]);
    // No record anywhere: validate-content fails on it.
    expect(uncreditedFiles(used, undefined, new Map(), () => false)).toEqual([museumImage.ref]);
    expect(uncreditedFiles(used, undefined, credits, () => false)).toEqual([]);
    // The studio's own recordings are not from elsewhere.
    expect(uncreditedFiles(["/content/audio/ku-kurmanji/pirtuk/a.webm"], undefined, new Map(), (u) => u.startsWith("/content/audio/ku-kurmanji/pirtuk/"))).toEqual([]);
    // Shown and exported with the lesson: the file's credit becomes a part.
    expect(withFileCredits(provenanceOf(parsed.lesson), used, credits)).toEqual({ parts: [museumImage] });
    // A lesson that left the app carries it and is accepted back.
    expect(parseLesson(lesson({ provenance: { parts: [museumImage] } })).ok).toBe(true);
  });

  it("a public-domain poem with its EU basis: an author who died in 1955 is free in 2026, one who died in 1956 is not", () => {
    expect(codes(poem, 2026)).toEqual([]);
    expect(codes({ ...poem, publicDomain: { basis: "author-died", jurisdiction: "EU", deathYear: 1956 } }, 2026)).toEqual(["pd-too-recent"]);
    expect(codes({ ...poem, publicDomain: { basis: "author-died", jurisdiction: "EU", deathYear: 1956 } }, 2027)).toEqual([]);
    expect(codes({ ...poem, publicDomain: { basis: "anonymous-published", jurisdiction: "EU", publishedYear: 1950 } })).toEqual([]);
    expect(codes({ ...poem, publicDomain: { basis: "statement", statementUrl: "https://example.org/pdm" } })).toEqual([]);
  });

  it("typefaces may carry OFL; content may not", () => {
    const font: PartProvenance = { ...museumImage, kind: "font", ref: "/fonts/x.woff2", licence: "OFL-1.1", changes: ["unchanged"] };
    expect(codes(font)).toEqual([]);
    expect(codes({ ...font, kind: "image" })).toEqual(["file-only-licence"]);
  });
});

describe("the provenance model refuses, with a plain reason", () => {
  const book = (work: unknown) => ({ ...storybook, provenance: { work } });
  const refusal = (work: unknown) => provenanceRefusal(book(work));
  const message = (work: unknown) => {
    const parsed = bookSchema.safeParse(book(work));
    return parsed.success ? "" : parsed.error.issues.map((i) => i.message).join(" | ");
  };
  const work = storybook.provenance!.work!;

  it("non-commercial, no-derivatives and unknown licences", () => {
    expect(message({ ...work, licence: "CC-BY-NC-4.0" })).toMatch(/refused: it forbids commercial use/);
    expect(message({ ...work, licence: "CC-BY-NC-SA" })).toMatch(/forbids commercial use/);
    expect(message({ ...work, licence: "CC-BY-ND-4.0" })).toMatch(/forbids changed versions/);
    expect(message({ ...work, licence: "unknown" })).toMatch(/the licence is unknown/);
    expect(message({ ...work, licence: "all-rights-reserved" })).toMatch(/rights are reserved/);
    for (const licence of ["CC-BY-NC-4.0", "CC-BY-ND-4.0", "unknown"]) expect(refusal({ ...work, licence })).toEqual(["licence"]);
  });

  it("missing creators or address for CC BY", () => {
    expect(message({ ...work, creators: [] })).toMatch(/requires the creators to be named/);
    expect(refusal({ ...work, creators: [] })).toEqual(["creators-required"]);
    expect(refusal({ ...work, source: { name: "Somewhere" } })).toEqual(["source-url-required"]);
  });

  it("public domain without a basis, or with an author still protected in the EU", () => {
    expect(refusal({ ...poem })).toEqual([]);
    const { publicDomain: _pd, ...noBasis } = poem;
    void _pd;
    expect(refusal(noBasis)).toEqual(["pd-basis-required"]);
    expect(message(noBasis)).toMatch(/needs its basis/);
    expect(refusal({ ...poem, publicDomain: { basis: "author-died", jurisdiction: "EU", deathYear: 1990 } })).toEqual(["pd-too-recent"]);
    expect(refusal({ ...poem, creators: [] })).toEqual(["pd-creator-required"]);
    expect(refusal({ ...work, publicDomain: poem.publicDomain })).toEqual(["basis-without-pd"]);
  });

  it("a changed share-alike work under any licence but CC BY-SA", () => {
    expect(codes(article, 2026, "CC-BY-4.0")).toEqual(["share-alike"]);
    expect(codes({ ...article, licence: "CC-BY-SA-3.0" }, 2026, "CC-BY-SA-4.0")).toEqual([]);
    expect(codes({ ...article, changes: ["unchanged"] }, 2026, "CC-BY-4.0")).toEqual([]);
    expect(codes({ ...article, changes: ["unchanged", "adapted"] })).toEqual(["unchanged-alone"]);
  });

  it("the demands of particular sources", () => {
    const gutenberg: WorkProvenance = { ...poem, source: { name: "Project Gutenberg", url: "https://www.gutenberg.org/ebooks/1" } };
    expect(codes(gutenberg)).toEqual(["marks-removed-required"]);
    expect(codes({ ...gutenberg, sourceMarksRemoved: true })).toEqual([]);
    expect(codes({ ...gutenberg, sourceMarksRemoved: true, publicDomain: { basis: "statement", statementUrl: "https://www.gutenberg.org/license" } })).toEqual(["us-only-public-domain"]);
    const bookDash: WorkProvenance = { ...work, source: { name: "Book Dash", url: "https://bookdash.org/books/example" }, notices: undefined };
    expect(codes(bookDash)).toEqual(["notice-required"]);
    expect(codes({ ...bookDash, notices: ["Credit line copied word for word"] })).toEqual([]);
    expect(codes({ ...work, source: { name: "StoryWeaver", url: "https://storyweaver.org.in/stories/1" }, notices: undefined })).toEqual(["notice-required"]);
  });

  it("an empty record, a part credited twice, and an unreadable record", () => {
    expect(itemProvenanceSchema.safeParse({}).success).toBe(false);
    expect(provenanceRefusal({ provenance: { parts: [museumImage, museumImage] }, license: "CC-BY-SA-4.0" })).toEqual(["duplicate-part"]);
    expect(provenanceRefusal({ provenance: "nonsense" })).toEqual(["other"]);
    expect(provenanceRefusal(null)).toEqual([]);
    expect(provenanceRefusal({ title: "no record" })).toEqual([]);
  });
});

describe("the older adaptedFrom is mapped onto the one model and held to the same rules", () => {
  it("maps and validates", () => {
    const legacy = { how: "translated" as const, title: "Kedi", author: "Esat", url: "https://www.example.org/kedi", language: "tr", licence: "CC-BY-4.0" as const };
    expect(provenanceFromAdaptedFrom(legacy, "2026-11-20T10:00:00Z")).toEqual({
      title: "Kedi",
      creators: [{ name: "Esat", role: "author" }],
      source: { name: "example.org", url: "https://www.example.org/kedi" },
      licence: "CC-BY-4.0",
      retrieved: "2026-11-20",
      changes: ["translated"],
      language: "tr",
    });
    const { provenance: _p, ...plain } = storybook;
    void _p;
    expect(bookSchema.safeParse({ ...plain, adaptedFrom: legacy }).success).toBe(true);
    expect(bookSchema.safeParse({ ...plain, adaptedFrom: { ...legacy, url: undefined } }).success).toBe(false);
    expect(provenanceRefusal({ ...plain, adaptedFrom: { ...legacy, licence: "public-domain" } })).toEqual(["pd-basis-required"]);
    // Not both.
    expect(bookSchema.safeParse({ ...storybook, adaptedFrom: legacy }).success).toBe(false);
  });
});

describe("credits as lines, on the credits page and in packages", () => {
  const t = createTranslator(en as Record<string, string>);
  const tTr = createTranslator(tr as Record<string, string>);

  it("writes every element of a record in the interface language, notices word for word", () => {
    const lines = itemCreditLines(provenanceOf(storybook), t);
    expect(lines).toContain("Work: The Little Cloud (invented test fixture)");
    expect(lines).toContain("Author: Example Author");
    expect(lines).toContain("Illustrator: Example Illustrator");
    expect(lines).toContain("Source: Example Storybooks · https://example.org/storybooks/little-cloud");
    expect(lines).toContain("Licence: Creative Commons Attribution 4.0 (CC BY 4.0) · https://creativecommons.org/licenses/by/4.0/");
    expect(lines).toContain("This story was first published by Example Storybooks (test fixture credit line, kept word for word).");
    expect(lines).toContain("Public domain in the EU: the author died in 1920, more than 70 years ago.");
    expect(creditLines(article, t)).toContain("List of authors: https://ku.wikipedia.org/w/index.php?title=Hesp&action=history");
    expect(creditLines(museumImage, tTr)[0]).toBe("Resim: Woven bag face (invented record)");
    expect(creditLines({ ...poem, sourceMarksRemoved: true }, tTr)).toContain("Kaynağın kendi adı ve lisans metni, kaynağın istediği gibi bu kopyadan çıkarıldı.");
  });

  it("groups third-party credits by source and licence with counts; the school's own sources are left out", () => {
    const internal: WorkProvenance = { ...work(), source: { name: "School", internal: { kind: "book", language: "tr", id: "kedi" } } };
    expect(thirdPartyRecords({ work: internal, parts: [museumImage] })).toEqual([museumImage]);
    const groups = groupCredits([
      { record: museumImage, use: { kind: "lesson", title: "Peyv", href: "/learn/ku-kurmanji/pirtuk" } },
      { record: article, use: { kind: "book", title: "Hesp", href: "/library/ku-kurmanji/hesp" } },
      { record: { ...museumImage, ref: "/content/assets/x.jpg" }, use: { kind: "lesson", title: "Other", href: null } },
    ]);
    expect(groups.map((g) => [g.source, g.licence, g.entries.length])).toEqual([
      ["Example Museum", "CC0-1.0", 2],
      ["Wikipedia", "CC-BY-SA-4.0", 1],
    ]);
    expect(creditCounts(groups)).toEqual({ works: 3, sources: 2, licences: 2 });
  });

  it("a package moves a part's address with its file, and says why a lesson was refused", () => {
    const parsed = parseLesson(lesson({ provenance: { parts: [museumImage] } }));
    if (!parsed.ok) throw new Error("fixture");
    const digest = "a".repeat(64);
    const moved = withPackageMedia(parsed.lesson, digest, new Set([museumImage.ref.slice(1)]));
    expect(moved.items[0].prompt.imageUrl).toBe(`/content/agir/${digest}${museumImage.ref}`);
    expect(moved.provenance?.parts?.[0].ref).toBe(moved.items[0].prompt.imageUrl);
    const enc = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
    const files = new Map([
      ["content/lessons/ku-kurmanji/pirtuk.json", enc(lesson({ provenance: { parts: [{ ...museumImage, licence: "CC-BY-NC-4.0" as never }] } }))],
      ["content/lessons/ku-kurmanji/baş.json", enc({ broken: true })],
    ]);
    expect(refusedLessonsIn(files)).toEqual([{ path: "content/lessons/ku-kurmanji/pirtuk.json", codes: ["licence"] }]);
  });

  it("a video from elsewhere is credited from its source fields", () => {
    const video = videoSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "content/tv/rengen-kilime.json"), "utf8")));
    expect(videoProvenance(video)).toBeUndefined();
    const archive = { ...video, license: "CC-BY-4.0" as const, source: { kind: "archive" as const, pageUrl: "https://archive.org/details/x", credit: "Example Studio" } };
    expect(videoProvenance(archive)?.work).toMatchObject({ creators: [{ name: "Example Studio", role: "author" }], source: { name: "Internet Archive", url: "https://archive.org/details/x" }, changes: ["unchanged"] });
  });
});

function work(): WorkProvenance {
  return storybook.provenance!.work!;
}
