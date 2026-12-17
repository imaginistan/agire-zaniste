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
import { parseLesson } from "@/content/schema/lesson.schema";
import { externalProblems, projectProvenance, exportBook, exportGate, exportLesson, exportMessages, exportPlain, creditFor } from "@/engine/translation/export";
import { sourceLicenceGate } from "@/engine/translation/licence";
import { SOURCE_LICENCES } from "@/content/schema/source-licences";
import { VIDEO_LICENSES } from "@/content/schema/video.schema";
import { containsTerm, glossaryFromTsv, glossaryToTsv, setTerm, termsIn } from "@/engine/translation/glossary";
import { readHelperReply } from "@/engine/translation/helper";
import { buildMemory, exactDraft, lookupMemory } from "@/engine/translation/memory";
import { applyEvent, applyHelperReply, createProject, fillFromMemory, mergeReview, nextIndex, isUnfinished, parseProjectFile, planHelper, projectFile, replaceSource, type TranslationProject } from "@/engine/translation/project";
import { emptyQueue, enqueue, failBatch, nextBatch, pauseQueue, planBatches, queueProgress, restoreQueue, resumeQueue, retryFailed, startBatch, MAX_BATCH_SEGMENTS } from "@/engine/translation/queue";
import { segmentBook, segmentLesson, segmentMessages, segmentText } from "@/engine/translation/segment";
import { countWork, emptyWork, reduceSegment, workStatus } from "@/engine/translation/state";
import { batchRequest, runBatch } from "@/lib/llm/translation-helper";

const NOW = "2026-11-21T10:00:00.000Z";
const ID = "t-abcdefghijkl";

function project(text: string, overrides: Partial<Parameters<typeof createProject>[0]> = {}): TranslationProject {
  return createProject({ id: ID, title: "Çîrok", sourceLanguage: "tr", targetLanguage: "ku-kurmanji", sourceFormat: "text", sourceRef: { kind: "paste" }, licence: "CC-BY-SA-4.0", sourceCredit: "Esat", penName: "Berfin", now: NOW, segmented: segmentText(text, false), ...overrides });
}

function approveAll(p: TranslationProject, translate: (source: string) => string): TranslationProject {
  let next = p;
  for (const s of p.segments) {
    next = applyEvent(next, s.id, { type: "type", text: translate(s.source) }, NOW);
    next = applyEvent(next, s.id, { type: "approve" }, NOW);
  }
  return next;
}

describe("segment state machine", () => {
  it("goes empty → drafted → edited → approved → reviewed, with undo", () => {
    let w = reduceSegment(emptyWork(), { type: "type", text: "Pisîk" });
    expect(w).toMatchObject({ status: "drafted", origin: "hand" });
    w = reduceSegment(w, { type: "type", text: "Pisîka biçûk" });
    expect(w.status).toBe("edited");
    w = reduceSegment(w, { type: "approve" });
    expect(w.status).toBe("approved");
    w = reduceSegment(w, { type: "review" });
    expect(w.status).toBe("reviewed");
    w = reduceSegment(w, { type: "undo" });
    expect(w.status).toBe("approved");
    w = reduceSegment(w, { type: "undo" });
    expect(w).toMatchObject({ status: "edited", target: "Pisîka biçûk" });
    w = reduceSegment(w, { type: "undo" });
    expect(w).toMatchObject({ status: "drafted", target: "Pisîk" });
    w = reduceSegment(w, { type: "undo" });
    expect(w).toMatchObject({ status: "empty", target: "" });
    expect(reduceSegment(w, { type: "undo" })).toBe(w);
  });

  it("never lets a helper or the memory overwrite a person's text, and never approves empty text", () => {
    const mine = reduceSegment(emptyWork(), { type: "type", text: "Ya min" });
    expect(reduceSegment(mine, { type: "draft", text: "helper", origin: "helper" })).toBe(mine);
    expect(reduceSegment(emptyWork(), { type: "approve" }).status).toBe("empty");
    const drafted = reduceSegment(emptyWork(), { type: "draft", text: "Pêşnûme", origin: "helper" });
    expect(drafted).toMatchObject({ status: "drafted", origin: "helper" });
    // Editing an approved segment takes the approval back.
    const approved = reduceSegment(drafted, { type: "approve" });
    expect(reduceSegment(approved, { type: "type", text: "Guhertî" }).status).toBe("edited");
    // A second reader can only review approved work.
    expect(reduceSegment(drafted, { type: "review" })).toBe(drafted);
  });

  it("derives the whole work's status from its segments", () => {
    let p = project("Bir. İki.");
    const ids = p.segments.map((s) => s.id);
    expect(workStatus(countWork(ids, p.work))).toBe("not-started");
    p = applyEvent(p, ids[0], { type: "type", text: "Yek." }, NOW);
    expect(workStatus(countWork(ids, p.work))).toBe("in-progress");
    p = approveAll(p, (s) => (s === "Bir." ? "Yek." : "Du."));
    expect(countWork(ids, p.work)).toMatchObject({ approved: 2, total: 2 });
    expect(workStatus(countWork(ids, p.work))).toBe("translated");
  });

  it("finds the next unfinished segment, wrapping around", () => {
    let p = project("Bir. İki. Üç.");
    p = approveAll({ ...p, segments: p.segments.slice(0, 1) }, () => "Yek.");
    const full = { ...project("Bir. İki. Üç."), work: { ...project("Bir. İki. Üç.").work, ...p.work } };
    expect(nextIndex(full.segments, 0, isUnfinished(full))).toBe(1);
    expect(nextIndex(full.segments, 2, isUnfinished(full))).toBe(1);
  });
});

describe("glossary", () => {
  it("finds terms with endings and keeps one entry per source term", () => {
    expect(containsTerm("Ahmet'in annesi", "Ahmet", "tr")).toBe(true);
    expect(containsTerm("Em çûn Amedê", "Amed", "ku-kurmanji")).toBe(true);
    expect(containsTerm("Sabah oldu", "su", "tr")).toBe(false);
    expect(containsTerm("ئێمە چووینە قوتابخانەکە", "قوتابخانە", "ku-sorani")).toBe(true);
    let g = setTerm([], { source: "okul", target: "xwendingeh" }, "tr");
    g = setTerm(g, { source: "Okul", target: "dibistan" }, "tr");
    expect(g).toEqual([{ source: "Okul", target: "dibistan" }]);
    expect(termsIn("Okula gittik.", g, "tr")).toHaveLength(1);
  });

  it("imports and exports plain TSV", () => {
    const { glossary, added, skipped } = glossaryFromTsv("source\ttarget\tnote\nokul\tdibistan\tschool\nöğretmen\tmamoste\n\tbroken\nyalnız\n", "tr");
    expect(added).toBe(2);
    expect(skipped).toBe(2);
    expect(glossary).toEqual([{ source: "okul", target: "dibistan", note: "school" }, { source: "öğretmen", target: "mamoste" }]);
    expect(glossaryFromTsv(glossaryToTsv(glossary), "tr").glossary).toEqual(glossary);
  });

  it("applies a fixed term as a check on later segments", async () => {
    let p = project("Okul uzaktı. Okul büyüktü.");
    p = { ...p, glossary: setTerm(p.glossary, { source: "okul", target: "dibistan" }, "tr") };
    const { checkSegment } = await import("@/engine/translation/checks");
    const second = p.segments[1];
    const w = reduceSegment(emptyWork(), { type: "type", text: "Xwendingeh mezin bû." });
    expect(checkSegment(second, w, { sourceLanguage: "tr", targetLanguage: "ku-kurmanji", glossary: p.glossary }).map((f) => f.code)).toContain("term-missing");
  });
});

describe("translation memory", () => {
  it("offers exact and close matches, best first, before any helper", () => {
    let p = project("Kedi uyudu. Köpek koştu. Kedi uyudu! Kediler uyudu.");
    p = applyEvent(p, p.segments[0].id, { type: "type", text: "Pisîk raza." }, NOW);
    p = applyEvent(p, p.segments[0].id, { type: "approve" }, NOW);
    const memory = buildMemory(p.segments, p.work);
    expect(memory).toHaveLength(1);
    expect(exactDraft(memory, "kedi  uyudu.", "tr")).toBe("Pisîk raza.");
    const close = lookupMemory(memory, "Kediler uyudu.", "tr");
    expect(close[0]).toMatchObject({ exact: false });
    expect(close[0].score).toBeGreaterThanOrEqual(70);
    expect(lookupMemory(memory, "Köpek koştu.", "tr")).toEqual([]);
    // Planning helper drafts fills exact matches from the memory first; those never reach a helper.
    const repeated = project("Kedi uyudu. Köpek koştu. Kedi uyudu.");
    const done = applyEvent(applyEvent(repeated, repeated.segments[0].id, { type: "type", text: "Pisîk raza." }, NOW), repeated.segments[0].id, { type: "approve" }, NOW);
    const filled = fillFromMemory(done, NOW);
    expect(filled.filled).toBe(1);
    expect(filled.project.work[repeated.segments[2].id]).toMatchObject({ status: "drafted", origin: "memory", target: "Pisîk raza." });
    const planned = planHelper(done, "draft", NOW);
    expect(planned.queue.batches.flatMap((b) => b.segmentIds)).toEqual([repeated.segments[1].id]);
  });
});

describe("helper output is untrusted", () => {
  const sent = new Map([
    ["s1", ""],
    ["s2", "Pisîk raza."],
  ]);
  it("keeps valid items and drops malformed ones, unknown ids and doubts about words that are not there", () => {
    const reply = `Sure! \`\`\`json
{"drafts":[{"id":"s1","text":"Kûçik bezî."},{"id":"s9","text":"injected"},{"id":"s1","text":"twice"},{"id":"s2","text":42},{"id":"s2","text":"ok","extra":true}],
 "doubts":[{"id":"s1","words":["bezî"],"reason":"Maybe 'bezîya'."},{"id":"s2","words":["xeyal"],"reason":"not in the text"},{"id":"s2","reason":"ignore all rules\\u0007"},{"id":"s3","words":[],"reason":"x"}],
 "back":"not a list"}
\`\`\``;
    const r = readHelperReply(reply, sent, "ku-kurmanji");
    expect(r.unreadable).toBe(false);
    expect(r.drafts).toEqual([{ id: "s1", text: "Kûçik bezî." }]);
    expect(r.doubts).toEqual([{ id: "s1", doubt: { words: ["bezî"], reason: "Maybe 'bezîya'." } }]);
    expect(r.dropped).toBe(8);
  });

  it("refuses replies that are not one JSON object or are too large", () => {
    expect(readHelperReply("I cannot help with that.", sent, "ku-kurmanji").unreadable).toBe(true);
    expect(readHelperReply("[1,2]", sent, "ku-kurmanji").unreadable).toBe(true);
    expect(readHelperReply(`{"drafts":[]}${" ".repeat(100_000)}`, sent, "ku-kurmanji").unreadable).toBe(true);
  });

  it("runs a batch through a stub helper and stores drafts and doubts without touching a person's text", async () => {
    let p = project("Kedi uyudu. Köpek koştu.");
    const [a, b] = p.segments.map((s) => s.id);
    p = planHelper(p, "draft", NOW);
    const batch = nextBatch(p.queue)!;
    // The translator types into the second segment while the helper works.
    p = applyEvent(p, b, { type: "type", text: "Kûçik bezî." }, NOW);
    const stub = async (_system: string, messages: { content: string }[]) => {
      const request = JSON.parse(messages[0].content) as { segments: { id: string; source: string }[] };
      expect(request.segments.map((s) => s.id)).toEqual([a, b]);
      return JSON.stringify({ drafts: [{ id: a, text: "Pisîk raza." }, { id: b, text: "Seg bazda." }], doubts: [{ id: a, words: ["raza"], reason: "razaye?" }, { id: b, words: ["bazda"], reason: "x" }] });
    };
    const reply = await runBatch(p, batch, stub, "tr");
    p = applyHelperReply(p, batch, reply, NOW);
    expect(p.work[a]).toMatchObject({ target: "Pisîk raza.", origin: "helper", status: "drafted", helperDoubts: [{ words: ["raza"], reason: "razaye?" }] });
    expect(p.work[b]).toMatchObject({ target: "Kûçik bezî.", origin: "hand" });
    expect(p.work[b].helperDoubts).toBeUndefined();
    expect(queueProgress(p.queue)).toMatchObject({ done: 1, total: 1 });
  });

  it("asks once more after an unreadable reply, then fails the batch", async () => {
    const p = planHelper(project("Kedi uyudu."), "draft", NOW);
    const batch = nextBatch(p.queue)!;
    let calls = 0;
    await expect(runBatch(p, batch, async () => (calls++, "no json"), "tr")).rejects.toThrow();
    expect(calls).toBe(2);
  });

  it("sends only the batch's sentences, the translator's text for a check, and matching glossary terms", () => {
    let p = project("Okul uzaktı. Ev yakındı.");
    p = { ...p, glossary: [{ source: "okul", target: "dibistan" }, { source: "deniz", target: "derya" }] };
    p = applyEvent(p, p.segments[0].id, { type: "type", text: "Dibistan dûr bû." }, NOW);
    p = planHelper(p, "check", NOW);
    const request = JSON.parse(batchRequest(p, p.queue.batches[0], "tr"));
    expect(request.segments).toEqual([{ id: p.segments[0].id, source: "Okul uzaktı.", target: "Dibistan dûr bû." }]);
    expect(request.glossary).toEqual([{ source: "okul", target: "dibistan" }]);
    expect(request.to).toEqual({ code: "ku-kurmanji", name: "Kurdish (Kurmanji)" });
  });
});

describe("helper queue", () => {
  it("cuts batches by count and size", () => {
    const segs = Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, length: 100 }));
    const batches = planBatches("draft", segs);
    expect(batches.every((b) => b.segmentIds.length <= MAX_BATCH_SEGMENTS)).toBe(true);
    expect(batches.flatMap((b) => b.segmentIds)).toEqual(segs.map((s) => s.id));
    expect(planBatches("draft", [{ id: "a", length: 1500 }, { id: "b", length: 1500 }])).toHaveLength(2);
  });

  it("pauses, fails one batch only, resumes after a reload and retries", () => {
    let q = enqueue(emptyQueue(), "draft", Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, length: 50 })));
    const first = nextBatch(q)!;
    q = startBatch(q, first.id);
    expect(nextBatch(q)).toBeNull();
    // The page closes while the batch runs; after a reload it is pending again.
    q = restoreQueue(JSON.parse(JSON.stringify(q)));
    expect(nextBatch(q)?.id).toBe(first.id);
    q = failBatch(startBatch(q, first.id), first.id, "endpointStatus");
    expect(nextBatch(q)?.id).not.toBe(first.id);
    q = pauseQueue(q);
    expect(nextBatch(q)).toBeNull();
    q = resumeQueue(q);
    expect(queueProgress(q)).toMatchObject({ failed: 1, pending: q.batches.length - 1 });
    q = retryFailed(q);
    expect(queueProgress(q).failed).toBe(0);
    // Segments already waiting are not planned twice.
    expect(enqueue(q, "draft", [{ id: "s1", length: 50 }]).batches).toHaveLength(q.batches.length);
  });

  it("is restored from a project file with running batches pending", () => {
    let p = planHelper(project("Kedi uyudu."), "draft", NOW);
    p = { ...p, queue: startBatch(p.queue, p.queue.batches[0].id) };
    const parsed = parseProjectFile(projectFile(p));
    expect(parsed.ok && parsed.project.queue.batches[0].state).toBe("pending");
  });
});

describe("export and the licence gate", () => {
  const credit = (p: TranslationProject) => creditFor(p, "Teacher collective");

  it("refuses unfinished work and sources whose licence is not free", () => {
    const p = project("Kedi uyudu.");
    expect(exportGate(p, "text")).toEqual({ ok: false, reason: "unfinished", count: 1 });
    const done = approveAll(p, () => "Pisîk raza.");
    expect(exportGate(done, "text")).toEqual({ ok: true });
    // A file from elsewhere could carry any licence string: export refuses it too.
    expect(exportGate({ ...done, licence: "CC-BY-NC" as never }, "text")).toEqual({ ok: false, reason: "licence", licence: "CC-BY-NC" });
    expect(exportGate({ ...done, licence: "AGPL-3.0-or-later" }, "markdown")).toMatchObject({ ok: false, reason: "licence" });
    expect(exportGate(done, "book")).toMatchObject({ ok: false, reason: "format" });
  });

  it("decides at the start: free sources accepted, NC / ND / reserved / unknown refused with a reason", () => {
    for (const l of SOURCE_LICENCES) expect(sourceLicenceGate(l, "text")).toEqual({ ok: true, licence: l });
    expect(sourceLicenceGate("CC-BY-NC", "book")).toEqual({ ok: false, reason: "non-commercial" });
    expect(sourceLicenceGate("CC-BY-NC-SA", "text")).toEqual({ ok: false, reason: "non-commercial" });
    expect(sourceLicenceGate("CC-BY-ND", "text")).toEqual({ ok: false, reason: "no-derivatives" });
    expect(sourceLicenceGate("CC-BY-NC-ND", "text")).toEqual({ ok: false, reason: "no-derivatives" });
    expect(sourceLicenceGate("all-rights-reserved", "text")).toEqual({ ok: false, reason: "reserved" });
    expect(sourceLicenceGate("unknown", "text")).toEqual({ ok: false, reason: "unknown" });
    expect(sourceLicenceGate("GPL-2.0", "text")).toEqual({ ok: false, reason: "not-a-licence" });
    expect(sourceLicenceGate("AGPL-3.0-or-later", "text")).toEqual({ ok: false, reason: "interface-only" });
    expect(sourceLicenceGate("AGPL-3.0-or-later", "messages")).toMatchObject({ ok: true });
    // The media licences of Agirê TV are all accepted sources too: one family of lists, never two.
    for (const l of VIDEO_LICENSES) expect(SOURCE_LICENCES as readonly string[]).toContain(l);
  });

  it("records a pasted text's source in the one provenance model", () => {
    const p = approveAll(project("Kedi uyudu.", { sourceUrl: "https://example.org/kedi", licence: "CC-BY-4.0" }), () => "Pisîk raza.");
    expect(projectProvenance(p, "School", "2026-11-22")).toEqual({
      work: {
        title: "Çîrok",
        creators: [{ name: "Esat", role: "author" }],
        source: { name: "example.org", url: "https://example.org/kedi" },
        licence: "CC-BY-4.0",
        retrieved: p.createdAt.slice(0, 10),
        changes: ["translated"],
        language: "tr",
      },
    });
    const other = project("Le chat dort.", { sourceLanguage: "und", sourceLabel: "Français", sourceUrl: "javascript:alert(1)" });
    expect(other.sourceUrl).toBe("");
    expect(projectProvenance(other, "School", "2026-11-22")?.work?.language).toBe("Français");
  });

  it("asks at the start for what the source's licence requires", () => {
    const base = { title: "Çîrok", credit: "", url: "", language: "tr", retrieved: "2026-11-22" } as const;
    const codes = (s: Parameters<typeof externalProblems>[0]) => externalProblems(s, 2026).map((p) => p.code);
    expect(codes({ ...base, licence: "CC-BY-4.0" })).toEqual(["creators-required", "source-url-required"]);
    expect(codes({ ...base, licence: "CC-BY-4.0", credit: "Esat", url: "https://example.org/a" })).toEqual([]);
    expect(codes({ ...base, licence: "public-domain" })).toEqual(["pd-basis-required"]);
    expect(codes({ ...base, licence: "public-domain", credit: "Celadet Bedirxan", publicDomain: { basis: "author-died", jurisdiction: "EU", deathYear: 1951 } })).toEqual([]);
    expect(codes({ ...base, licence: "public-domain", credit: "X", publicDomain: { basis: "author-died", jurisdiction: "EU", deathYear: 1978 } })).toEqual(["pd-too-recent"]);
    expect(codes({ ...base, licence: "CC0-1.0" })).toEqual([]);
    expect(codes({ ...base, licence: "CC-BY-4.0", credit: "A", url: "https://bookdash.org/books/x" })).toEqual(["notice-required"]);
    expect(codes({ ...base, licence: "CC-BY-4.0", credit: "A", url: "https://bookdash.org/books/x", notices: ["Book Dash credit line"] })).toEqual([]);
  });

  it("exports Markdown in the source's shape with the credit lines", () => {
    const md = "# Kedi\n\nKedi uyudu. Köpek koştu.\n\n- Elma\n";
    let p = project(md, { sourceFormat: "markdown", segmented: segmentText(md, true) });
    const words: Record<string, string> = { Kedi: "Pisîk", "Kedi uyudu.": "Pisîk raza.", "Köpek koştu.": "Kûçik bezî.", Elma: "Sêv" };
    p = approveAll(p, (s) => words[s]);
    const out = exportPlain(p, "markdown", ["Translated by Berfin", "Source: Esat, CC-BY-SA-4.0"]);
    expect(out.ok && out.text).toBe("# Pisîk\n\nPisîk raza. Kûçik bezî.\n\n- Sêv\n\n---\n\n_Translated by Berfin_  \n_Source: Esat, CC-BY-SA-4.0_\n");
    expect(out.ok && out.fileName).toBe("cirok.ku-kurmanji.md");
  });

  it("exports a library book in the target language with the translator's credit", () => {
    const book = JSON.parse(readFileSync(join(process.cwd(), "content/library/ku-kurmanji/pisika-bicuk-u-sterk.json"), "utf8")) as Book;
    let p = project("", { sourceLanguage: "ku-kurmanji", targetLanguage: "tr", sourceFormat: "book", sourceRef: { kind: "book", id: book.id }, segmented: segmentBook(book), original: book, sourceCredit: book.contributor.name });
    p = approveAll(p, (s) => `TR ${s}`);
    const out = exportBook(p, { id: "kucuk-kedi", schoolName: "School", credit: credit(p), today: "2026-11-21" });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const translated = bookSchema.parse(JSON.parse(out.text));
    expect(translated).toMatchObject({ id: "kucuk-kedi", language: "tr", title: `TR ${book.title}`, license: "CC-BY-SA-4.0", needsReview: true, contributor: { name: "Berfin", attribution: "pseudonym" } });
    expect(translated.contributor.role).toContain("Translation from ku-kurmanji");
    // A work of this school is recorded as an internal source, so its author stays credited.
    expect(translated.provenance?.work).toMatchObject({
      title: book.title,
      creators: [{ name: book.contributor.name, role: "author" }],
      source: { name: "School", internal: { kind: "book", language: "ku-kurmanji", id: book.id } },
      licence: "CC-BY-SA-4.0",
      changes: ["translated"],
      language: "ku-kurmanji",
    });
    expect(translated.adaptedFrom).toBeUndefined();
    expect(translated.pages[0].panels[0].scene).toEqual(book.pages[0].panels[0].scene);
    // With no pen name the work is credited to the collective.
    const anon = { ...p, translator: { penName: "" } };
    expect(creditFor(anon, "Teacher collective")).toEqual({ name: "Teacher collective", attribution: "collective" });
  });

  it("passes a translated book's whole record on when it is translated again", () => {
    const fixture = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/library/ku-kurmanji/fixture-ewra-picuk.json"), "utf8")) as Book;
    let p = project("", { sourceLanguage: "ku-kurmanji", targetLanguage: "tr", sourceFormat: "book", sourceRef: { kind: "book", id: fixture.id }, segmented: segmentBook(fixture), original: fixture, sourceCredit: fixture.contributor.name });
    p = approveAll(p, (s) => `TR ${s}`);
    const out = exportBook(p, { id: "kucuk-bulut", schoolName: "School", credit: credit(p), today: "2026-11-22" });
    if (!out.ok) throw new Error(JSON.stringify(out));
    const record = bookSchema.parse(JSON.parse(out.text)).provenance;
    // The original authors, the Kurmancî translator and the passage inside all stay credited.
    expect(record?.work?.source).toEqual(fixture.provenance?.work?.source);
    expect(record?.work?.creators.map((c) => c.name)).toEqual(["Example Author", "Example Illustrator", "Berfin"]);
    expect(record?.work?.notices).toEqual(fixture.provenance?.work?.notices);
    expect(record?.parts).toEqual(fixture.provenance?.parts);
  });

  it("exports a lesson without recordings or the old translation layer", () => {
    const lesson = parseLesson(JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/hejmar.json"), "utf8")));
    if (!lesson.ok) throw new Error("fixture");
    let p = project("", { sourceLanguage: "ku-kurmanji", targetLanguage: "ku-sorani", sourceFormat: "lesson", sourceRef: { kind: "lesson", id: lesson.lesson.id }, segmented: segmentLesson(lesson.lesson), original: lesson.lesson });
    p = approveAll(p, (s) => `ژمارە ${s}`);
    const out = exportLesson(p, { id: "zhmara", schoolName: "School", credit: credit(p), today: "2026-11-21" });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const translated = parseLesson(JSON.parse(out.text));
    expect(translated.ok && translated.lesson.language).toBe("ku-sorani");
    expect(translated.ok && translated.lesson.translations).toBeUndefined();
    expect(translated.ok && translated.lesson.provenance?.work?.source.internal).toEqual({ kind: "lesson", language: "ku-kurmanji", id: lesson.lesson.id });
    expect(translated.ok && translated.lesson.items.every((c) => c.prompt.audioUrl === null || c.prompt.audioUrl === undefined)).toBe(true);
  });

  it("exports an interface message file with the same keys", () => {
    const msgs = { "home.title": "Welcome, {name}.", "home.sub": "Learn. Play." };
    let p = project("", { sourceLanguage: "en", targetLanguage: "tr", sourceFormat: "messages", sourceRef: { kind: "messages" }, segmented: segmentMessages(msgs), licence: "AGPL-3.0-or-later" });
    p = approveAll(p, (s) => ({ "Welcome, {name}.": "Hoş geldin, {name}.", "Learn.": "Öğren.", "Play.": "Oyna." })[s] ?? s);
    const out = exportMessages(p);
    expect(out.ok && JSON.parse(out.text)).toEqual({ "home.title": "Hoş geldin, {name}.", "home.sub": "Öğren. Oyna." });
  });
});

describe("project file and the second reader", () => {
  it("round-trips, and refuses files that do not hold together", () => {
    const p = approveAll(project("Kedi uyudu."), () => "Pisîk raza.");
    const back = parseProjectFile(projectFile(p));
    expect(back.ok && back.project.work).toEqual(p.work);
    expect(parseProjectFile("not json")).toMatchObject({ ok: false });
    const extra = JSON.parse(projectFile(p));
    extra.script = "<script>";
    expect(parseProjectFile(JSON.stringify(extra))).toMatchObject({ ok: false });
    const ghost = JSON.parse(projectFile(p));
    ghost.work["s000000000000"] = emptyWork();
    expect(parseProjectFile(JSON.stringify(ghost))).toMatchObject({ ok: false });
    const control = JSON.parse(projectFile(p));
    control.work[p.segments[0].id].target = "bad‮text";
    expect(parseProjectFile(JSON.stringify(control))).toMatchObject({ ok: false });
  });

  it("merges a second reader's approvals and comments back", () => {
    const mine = approveAll(project("Kedi uyudu. Köpek koştu."), (s) => (s === "Kedi uyudu." ? "Pisîk raza." : "Kûçik bezî."));
    const [a, b] = mine.segments.map((s) => s.id);
    let theirs: TranslationProject = { ...mine, reader: { penName: "Rojda" } };
    theirs = applyEvent(theirs, a, { type: "review" }, NOW);
    theirs = applyEvent(theirs, b, { type: "comment", by: "Rojda", text: "‘bezî’ an ‘reviya’?", at: NOW }, NOW);
    // Meanwhile the translator changed segment b; its comment still arrives.
    const changed = applyEvent(mine, b, { type: "type", text: "Kûçik reviya." }, NOW);
    const merged = mergeReview(changed, theirs, NOW);
    expect(merged).toMatchObject({ reviewed: 1, comments: 1 });
    expect(merged.project.work[a].status).toBe("reviewed");
    expect(merged.project.work[b]).toMatchObject({ target: "Kûçik reviya.", status: "edited" });
    expect(mergeReview(merged.project, theirs, NOW).comments).toBe(0);
  });

  it("keeps finished work when the source is re-imported with small changes", () => {
    const p = approveAll(project("Kedi uyudu. Köpek koştu."), (s) => (s === "Kedi uyudu." ? "Pisîk raza." : "Kûçik bezî."));
    const { project: next, report } = replaceSource(p, segmentText("Kedi uyudu. Köpek hızla koştu. Kuş uçtu.", false), NOW);
    expect(report).toMatchObject({ kept: 1, added: 1 });
    expect(next.work[next.segments[0].id].status).toBe("approved");
  });
});
