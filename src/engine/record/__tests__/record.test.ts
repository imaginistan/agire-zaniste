/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { canonicalize, sha256Hex, utf8 } from "@/credentials/encoding";
import { signBody, verifyBody } from "@/engine/academy/signing";
import { templates } from "@/engine/blocks/game";
import {
  lessonCandidates,
  gameCandidates,
  moduleCandidates,
  posterCandidates,
  type AdapterContext,
  type LessonInfo,
} from "@/engine/record/adapters";
import {
  addWitness,
  appendDrafts,
  checkLog,
  currentEntries,
  entryHash,
  makeWitness,
  mergeLogs,
  planEntries,
  signEntry,
  verifyEntrySignature,
  withdrawalDraft,
  type Candidate,
} from "@/engine/record/log";
import {
  LIMITS,
  emptyLog,
  entryBodySchema,
  sharedRecordSchema,
  signedEntrySchema,
  signedIndexSchema,
  signedWitnessSchema,
  type RecordLog,
  type SharedRecord,
} from "@/engine/record/schema";
import { buildSelection, decodeFromLink, encodeForLink, forLink, verifyShared } from "@/engine/record/selection";
import { generateAgirKey } from "@/lib/agir/sign";
import type { LessonProgress } from "@/engine/progress";

const ctx: AdapterContext = {
  uiLang: "en",
  t: (key, vars) => `${key}${vars ? JSON.stringify(vars) : ""}`,
  today: "2026-11-21",
};

async function candidate(
  ref: string,
  day: string,
  content: string,
  kind: Candidate["kind"] = "made",
): Promise<Candidate> {
  return {
    source: { app: "poster", ref },
    kind,
    title: { text: `Work ${ref}` },
    outcomes: [{ text: "Arranges words into a poem", from: { type: "activity", ref: "poster" } }],
    evidence: {
      sha256: await sha256Hex(content),
      media: "json",
      bytes: content.length,
      excerpt: { type: "text", text: content },
    },
    evidenceText: content,
    day,
  };
}

async function logWith(n: number) {
  const key = await generateAgirKey();
  const cands = await Promise.all(
    Array.from({ length: n }, (_, i) => candidate(`p${i + 1}`, `2025-0${(i % 9) + 1}-1${i % 9}`, `content ${i + 1}`)),
  );
  const log = await appendDrafts(emptyLog(), await planEntries(emptyLog(), cands), key);
  return { key, log, cands };
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe("schema", () => {
  it("accepts a well-formed entry body and refuses unknown keys, scores and broken chain rules", async () => {
    const key = await generateAgirKey();
    const body = {
      v: 1 as const,
      learner: key.publicKey,
      seq: 1,
      prev: null,
      day: "2026-01-02",
      kind: "learned" as const,
      source: { app: "lesson" as const, ref: "ku-kurmanji/reng" },
      title: { text: "Reng", lang: "ku" },
      outcomes: [],
      evidence: { sha256: "a".repeat(64), media: "json" as const, bytes: 10 },
    };
    expect(entryBodySchema.safeParse(body).success).toBe(true);
    expect(entryBodySchema.safeParse({ ...body, score: 10 }).success).toBe(false);
    expect(entryBodySchema.safeParse({ ...body, stars: 3 }).success).toBe(false);
    expect(entryBodySchema.safeParse({ ...body, evidence: { ...body.evidence, percent: 90 } }).success).toBe(false);
    expect(
      entryBodySchema.safeParse({
        ...body,
        outcomes: [{ text: "x", from: { type: "activity", ref: "a" }, grade: "A" }],
      }).success,
    ).toBe(false);
    expect(entryBodySchema.safeParse({ ...body, seq: 2 }).success).toBe(false); // seq 2 needs a prev
    expect(entryBodySchema.safeParse({ ...body, evidence: null }).success).toBe(false); // only a withdrawal has no evidence
    expect(entryBodySchema.safeParse({ ...body, outcomes: [{ text: "claim without source" }] }).success).toBe(false);
    expect(entryBodySchema.safeParse({ ...body, title: { text: "a\nb" } }).success).toBe(false);
    expect(entryBodySchema.safeParse({ ...body, v: 2 }).success).toBe(false);
    expect(
      entryBodySchema.safeParse({
        ...body,
        evidence: { ...body.evidence, excerpt: { type: "image", dataUrl: "data:image/svg+xml;base64,AAAA", alt: "x" } },
      }).success,
    ).toBe(false);
    expect(
      entryBodySchema.safeParse({
        ...body,
        evidence: { ...body.evidence, excerpt: { type: "table", columns: ["cm", "s"], rows: [["10", "1.2"], ["20"]] } },
      }).success,
    ).toBe(false);
    expect(
      entryBodySchema.safeParse({
        ...body,
        evidence: { ...body.evidence, excerpt: { type: "table", columns: ["cm", "s"], rows: [["10", "1.2"]] } },
      }).success,
    ).toBe(true);
  });

  it("no-score invariant: no shape has a field about scores, grades, stars, percentages, ranks or time, and only seq and bytes are numbers", () => {
    const forbidden = /score|grade|star|percent|rank|time|duration|minute|second|point|attempt|level|mark/i;
    const numbers: string[] = [];
    const names: string[] = [];
    const walk = (node: unknown, path: string) => {
      if (!node || typeof node !== "object") return;
      const n = node as Record<string, unknown>;
      if (n.type === "number" || n.type === "integer") numbers.push(path);
      if (n.properties && typeof n.properties === "object")
        for (const [k, v] of Object.entries(n.properties)) {
          names.push(k);
          walk(v, `${path}.${k}`);
        }
      for (const k of ["items", "anyOf", "oneOf", "allOf", "additionalProperties"]) {
        const v = n[k];
        if (Array.isArray(v)) v.forEach((x) => walk(x, path));
        else walk(v, path);
      }
    };
    for (const schema of [signedEntrySchema, signedWitnessSchema, signedIndexSchema, sharedRecordSchema])
      walk(z.toJSONSchema(schema, { unrepresentable: "any", io: "input" }), "");
    expect(names.filter((n) => forbidden.test(n))).toEqual([]);
    expect([...new Set(numbers.map((p) => p.split(".").at(-1)))].sort()).toEqual(["bytes", "seq", "v"]);
  });
});

describe("hash chain", () => {
  it("links every entry to the one before and verifies end to end", async () => {
    const { log } = await logWith(4);
    expect(log.entries.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
    expect(log.entries[0].prev).toBeNull();
    expect(log.entries[1].prev).toBe(await entryHash(log.entries[0]));
    expect(await checkLog(log)).toEqual([]);
  });

  it("finds a changed, reordered or foreign entry", async () => {
    const { log } = await logWith(3);
    const changed = clone(log);
    changed.entries[1].title.text = "Something else";
    expect((await checkLog(changed)).map((p) => p.problem)).toContain("signature");
    const swapped = clone(log);
    [swapped.entries[1], swapped.entries[2]] = [swapped.entries[2], swapped.entries[1]];
    expect((await checkLog(swapped)).map((p) => p.problem)).toEqual(expect.arrayContaining(["order", "chain"]));
    const other = await logWith(1);
    const mixed = { ...clone(log), entries: [...clone(log).entries, ...other.log.entries] };
    expect((await checkLog(mixed)).map((p) => p.problem)).toContain("learner");
  });

  it("record signatures are domain-separated from Academy signatures", async () => {
    const { log, key } = await logWith(1);
    const { sig, ...body } = log.entries[0];
    expect(await verifyBody("entry", body, sig, key.publicKey)).toBe(false);
    const academySig = await signBody("entry", body, key.privateKey);
    expect(await verifyEntrySignature({ ...log.entries[0], sig: academySig })).toBe(false);
  });

  it("never rewrites: a revision and a withdrawal are new entries that refer to the old one", async () => {
    const { log, key, cands } = await logWith(2);
    const revisedCand = { ...cands[0], evidence: { ...cands[0].evidence, sha256: await sha256Hex("new content") } };
    const drafts = await planEntries(log, [revisedCand, cands[1]]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].refers).toEqual({ entry: await entryHash(log.entries[0]), as: "revises" });
    const revised = await appendDrafts(log, drafts, key);
    expect(revised.entries.slice(0, 2)).toEqual(log.entries);
    const current = await currentEntries(revised);
    expect(current).toHaveLength(2);
    expect(current.find((c) => c.entry.source.ref === "p1")!.history).toHaveLength(1);

    const withdrawn = await appendDrafts(revised, [await withdrawalDraft(revised.entries[2], "2026-11-21")], key);
    expect(await checkLog(withdrawn)).toEqual([]);
    const after = await currentEntries(withdrawn);
    expect(after.find((c) => c.entry.source.ref === "p1")!.withdrawn).toBe(true);
    // A withdrawn source is never collected again, even when its evidence changes.
    expect(
      await planEntries(withdrawn, [{ ...revisedCand, evidence: { ...revisedCand.evidence, sha256: "b".repeat(64) } }]),
    ).toEqual([]);
  });

  it("merges a restored backup that shares its beginning, and refuses one from another chain", async () => {
    const { log, key, cands } = await logWith(2);
    const longer = await appendDrafts(log, await planEntries(log, [await candidate("p9", "2026-01-01", "later")]), key);
    expect((await mergeLogs(log, longer))!.entries).toHaveLength(3);
    expect((await mergeLogs(longer, log))!.entries).toHaveLength(3);
    const other = await appendDrafts(emptyLog(), await planEntries(emptyLog(), cands), key);
    const forked = await appendDrafts(
      other,
      await planEntries(other, [await candidate("p8", "2026-01-01", "fork")]),
      key,
    );
    expect(await mergeLogs(longer, forked)).toBeNull(); // same beginning, then a different third entry: a fork is refused
    const broken = clone(longer);
    broken.entries[0].day = "2020-01-01";
    expect(await mergeLogs(log, broken)).toBeNull();
  });
});

async function witnessed(log: RecordLog, index: number, role: "teacher" | "peer" = "teacher") {
  const w = await generateAgirKey();
  const witness = await makeWitness({
    entry: log.entries[index],
    witness: { ...w, penName: "Mamoste" },
    role,
    day: "2026-11-21",
  });
  const added = await addWitness(log, witness);
  expect(added.result).toBe("added");
  return { log: added.log, witness, key: w };
}

describe("witnesses", () => {
  it("a witness signs one entry's hash; nobody witnesses their own work", async () => {
    const { log, key } = await logWith(2);
    const { log: withW } = await witnessed(log, 0);
    const current = await currentEntries(withW);
    expect(current.find((c) => c.entry.seq === 1)!.witnesses).toHaveLength(1);
    await expect(
      makeWitness({ entry: log.entries[0], witness: key, role: "peer", day: "2026-11-21" }),
    ).rejects.toThrow();
    const tampered = clone(log.entries[0]);
    tampered.title.text = "Changed";
    const w = await generateAgirKey();
    await expect(makeWitness({ entry: tampered, witness: w, role: "peer", day: "2026-11-21" })).rejects.toThrow();
  });

  it("refuses forged, foreign and duplicate witness signatures", async () => {
    const { log } = await logWith(1);
    const { log: withW, witness } = await witnessed(log, 0);
    expect((await addWitness(withW, witness)).result).toBe("same");
    expect((await addWitness(withW, { ...witness, role: "peer" })).result).toBe("invalid");
    const other = await logWith(1);
    const foreign = await makeWitness({
      entry: other.log.entries[0],
      witness: await generateAgirKey(),
      role: "peer",
      day: "2026-11-21",
    });
    expect((await addWitness(withW, foreign)).result).toBe("not-ours");
  });
});

async function shared(n = 4, chosenSeqs = [1, 3, 4]) {
  const base = await logWith(n);
  const { log, witness } = await witnessed(base.log, 2);
  const current = await currentEntries(log);
  const chosen = current.filter((c) => chosenSeqs.includes(c.entry.seq));
  const evidence = new Map(base.cands.map((c) => [c.evidence.sha256, c.evidenceText!]));
  const selection = await buildSelection({ chosen, key: base.key, holder: "Rojîn", day: "2026-11-21", evidence });
  return { ...base, log, witness, selection };
}

describe("selective export", () => {
  it("a selection with gaps verifies, counts distinct witnesses and attaches evidence", async () => {
    const { selection } = await shared();
    expect(selection.entries.map((e) => e.seq)).toEqual([1, 3, 4]);
    expect(Object.keys(selection.attachments ?? {})).toHaveLength(3);
    const result = await verifyShared(selection);
    expect(result.problems).toEqual([]);
    expect(result.status).toBe("witnessed");
    expect(result.witnessKeys).toBe(1);
    expect(result.holder).toBe("Rojîn");
    expect(result.entries.find((e) => e.entry.seq === 3)!.witnesses).toHaveLength(1);
    expect(result.entries.every((e) => e.attachment === "matches")).toBe(true);
  });

  it("without witnesses it is self-signed, never anything more", async () => {
    const base = await logWith(2);
    const selection = await buildSelection({
      chosen: await currentEntries(base.log),
      key: base.key,
      day: "2026-11-21",
    });
    expect((await verifyShared(selection)).status).toBe("self-signed");
  });

  it("refuses withdrawn entries and other people's entries", async () => {
    const base = await logWith(1);
    const withdrawn = await appendDrafts(
      base.log,
      [await withdrawalDraft(base.log.entries[0], "2026-11-21")],
      base.key,
    );
    await expect(
      buildSelection({ chosen: await currentEntries(withdrawn), key: base.key, day: "2026-11-21" }),
    ).rejects.toThrow();
    const other = await generateAgirKey();
    await expect(
      buildSelection({ chosen: await currentEntries(base.log), key: other, day: "2026-11-21" }),
    ).rejects.toThrow();
  });

  const tamper = async (change: (s: SharedRecord) => void) => {
    const { selection } = await shared();
    const copy = clone(selection);
    change(copy);
    return verifyShared(copy);
  };

  it("tamper: a changed entry", async () => {
    const r = await tamper((s) => (s.entries[0].title.text = "A greater work"));
    expect(r.status).toBe("tampered");
    // The changed entry is still shown, marked as not holding.
    const changed = r.entries.find((e) => e.entry.title.text === "A greater work")!;
    expect(changed.problems).toEqual(["entry-extra", "entry-signature"]);
  });

  it("tamper: a changed entry re-signed by another key", async () => {
    const other = await generateAgirKey();
    const { selection } = await shared();
    const copy = clone(selection);
    const { sig: _s, ...body } = copy.entries[0];
    void _s;
    copy.entries[0] = await signEntry({ ...body, title: { text: "Forged" } }, other.privateKey);
    expect((await verifyShared(copy)).status).toBe("tampered");
  });

  it("tamper: a removed witness signature", async () => {
    expect((await tamper((s) => (s.witnesses = []))).status).toBe("tampered");
  });

  it("tamper: a removed entry signature makes it no record at all", async () => {
    expect((await tamper((s) => delete (s.entries[0] as { sig?: string }).sig)).status).toBe("invalid");
  });

  it("tamper: a reordered index", async () => {
    const r = await tamper((s) => s.index.items.reverse());
    expect(r.status).toBe("tampered");
    expect(r.problems).toContain("index-signature");
  });

  it("tamper: an entry left out of the file, or one added that the index does not list", async () => {
    expect((await tamper((s) => s.entries.pop())).problems).toContain("entry-missing");
    const { log } = await logWith(1);
    expect((await tamper((s) => s.entries.push(log.entries[0]))).problems).toContain("entry-extra");
  });

  it("tamper: a forged witness", async () => {
    const forger = await generateAgirKey();
    const forged = (s: SharedRecord) => {
      s.witnesses[0] = { ...s.witnesses[0], witness: forger.publicKey };
    };
    expect((await tamper(forged)).status).toBe("tampered");
    // A real signature by a key that was never listed in the index is also refused.
    const { selection } = await shared();
    const extra = await makeWitness({ entry: selection.entries[0], witness: forger, role: "peer", day: "2026-11-21" });
    const copy = clone(selection);
    copy.witnesses.push(extra);
    expect((await verifyShared(copy)).problems).toContain("witness-extra");
  });

  it("tamper: swapped evidence", async () => {
    const swapExcerpt = await tamper((s) => {
      s.entries[0].evidence!.excerpt = { type: "text", text: "a better poem" };
    });
    expect(swapExcerpt.status).toBe("tampered");
    const swapAttachment = await tamper((s) => {
      const sha = s.entries[0].evidence!.sha256;
      s.attachments![sha] = "someone else's work";
    });
    expect(swapAttachment.status).toBe("tampered");
    expect(swapAttachment.problems).toContain("attachment");
    const swapHash = await tamper((s) => {
      s.entries[0].evidence!.sha256 = "c".repeat(64);
    });
    expect(swapHash.status).toBe("tampered");
  });

  it("a link carries the selection without attachments and verifies after the round trip", async () => {
    const { selection } = await shared();
    const encoded = await encodeForLink(selection);
    expect(encoded).not.toBeNull();
    const back = await decodeFromLink(encoded!);
    expect(back).toEqual(forLink(selection));
    expect((await verifyShared(back)).status).toBe("witnessed");
    await expect(decodeFromLink("not base64!")).rejects.toThrow();
    await expect(decodeFromLink("A".repeat(LIMITS.decodeEncoded + 1))).rejects.toThrow();
  });

  it("a selection too large for a link gives null, so the page offers the file", async () => {
    const key = await generateAgirKey();
    const noise = (i: number) =>
      Array.from({ length: 40 }, (_, j) => ((i * 7919 + j * 104729) % 1_000_003).toString(36)).join(" ");
    const cands = await Promise.all(Array.from({ length: 60 }, (_, i) => candidate(`n${i}`, "2026-01-01", noise(i))));
    const log = await appendDrafts(emptyLog(), await planEntries(emptyLog(), cands), key);
    const selection = await buildSelection({ chosen: await currentEntries(log), key, day: "2026-11-21" });
    expect(await encodeForLink(selection)).toBeNull();
    expect((await verifyShared(selection)).status).toBe("self-signed");
  });

  it("anything that is not a record is invalid", async () => {
    expect((await verifyShared(null)).status).toBe("invalid");
    expect((await verifyShared({ type: "agire-record", v: 1 })).status).toBe("invalid");
  });
});

describe("adapters", () => {
  const lessons: LessonInfo[] = [
    {
      language: "ku-kurmanji",
      id: "reng",
      level: 1,
      title: "Reng",
      titleLang: "ku",
      description: "Colours: tap the right picture.",
      descriptionLang: "en",
    },
    {
      language: "ku-kurmanji",
      id: "hejmar",
      level: 1,
      title: "Hejmar",
      titleLang: "ku",
      description: "Count to five.",
      descriptionLang: "en",
    },
  ];
  const progress: LessonProgress[] = [
    {
      lessonId: "reng",
      language: "ku-kurmanji",
      level: 1,
      stars: 3,
      bestScore: 8,
      maxScore: 8,
      attempts: 4,
      completedAt: "2026-03-01T10:00:00.000Z",
    },
    {
      lessonId: "hejmar",
      language: "ku-kurmanji",
      level: 1,
      stars: 1,
      bestScore: 2,
      maxScore: 5,
      attempts: 1,
      completedAt: "2026-03-02T10:00:00.000Z",
    },
  ];
  const curriculum = {
    language: "ku-kurmanji",
    levels: { "1": { title: "Destpêk", lessonIds: ["reng", "hejmar"] } },
  } as never;

  it("never copy stars, scores or attempts, and take outcomes from the lesson definition", async () => {
    const cands = [
      ...(await lessonCandidates(progress, lessons, ctx)),
      ...(await moduleCandidates([curriculum], progress, lessons, () => "ku", ctx)),
    ];
    expect(cands).toHaveLength(3);
    const text = JSON.stringify(cands);
    for (const word of ["stars", "bestScore", "maxScore", "attempts", '"8"', "completedAt"])
      expect(text).not.toContain(word);
    expect(cands[0].outcomes[0]).toEqual({
      text: "Colours: tap the right picture.",
      lang: "en",
      from: { type: "lesson", ref: "ku-kurmanji/reng" },
    });
    expect(cands.find((c) => c.source.app === "module")!.outcomes).toHaveLength(2);
    // The day comes from the progress record; a better score later changes nothing in the record.
    expect(cands[0].day).toBe("2026-03-01");
  });

  it("are idempotent: collecting twice appends nothing the second time", async () => {
    const key = await generateAgirKey();
    const collect = async (log: RecordLog, p: LessonProgress[]) =>
      appendDrafts(
        log,
        await planEntries(log, [
          ...(await lessonCandidates(p, lessons, ctx)),
          ...(await moduleCandidates([curriculum], p, lessons, () => "ku", ctx)),
        ]),
        key,
      );
    const once = await collect(emptyLog(), progress);
    const twice = await collect(once, progress);
    expect(twice.entries).toHaveLength(once.entries.length);
    // Playing again (more stars, a later day) is not new work.
    const replayed = progress.map((p) => ({
      ...p,
      stars: 3 as const,
      attempts: p.attempts + 1,
      completedAt: "2026-05-05T00:00:00.000Z",
    }));
    expect((await collect(twice, replayed)).entries).toHaveLength(once.entries.length);
    expect(await checkLog(twice)).toEqual([]);
  });

  it("count a lesson and a module already in the record under the age folder as the same work", async () => {
    const key = await generateAgirKey();
    const evidenceOf = async (value: unknown) => {
      const text = canonicalize(value);
      return { evidence: { sha256: await sha256Hex(text), media: "json" as const, bytes: utf8(text).length }, evidenceText: text };
    };
    const current = [
      ...(await lessonCandidates(progress, lessons, ctx)),
      ...(await moduleCandidates([curriculum], progress, lessons, () => "ku", ctx)),
    ];
    // What an earlier version wrote: the folder in the evidence, and in a module's source.
    const asBefore = await Promise.all(
      current.map(async (c) => {
        const rest = Object.fromEntries(Object.entries(c).filter(([key]) => key !== "earlier")) as Omit<typeof c, "earlier">;
        if (c.source.app === "lesson") {
          const [, id] = c.source.ref.split("/");
          return { ...rest, ...(await evidenceOf({ type: "lesson-finished", language: "ku-kurmanji", ageGroup: "3-6", lesson: id })) };
        }
        return {
          ...rest,
          source: { app: "module" as const, ref: "ku-kurmanji/3-6" },
          ...(await evidenceOf({ type: "module-finished", language: "ku-kurmanji", ageGroup: "3-6", lessons: ["reng", "hejmar"] })),
        };
      }),
    );
    const before = appendDrafts(emptyLog(), await planEntries(emptyLog(), asBefore), key);
    const log = await before;
    expect(log.entries).toHaveLength(3);
    const now = await planEntries(log, current);
    expect(now).toEqual([]);
    // Without the alias the same data would be written twice: the alias is what keeps the record still.
    const withoutAlias = await planEntries(log, current.map((c) => Object.fromEntries(Object.entries(c).filter(([key]) => key !== "earlier")) as Omit<typeof c, "earlier">));
    expect(withoutAlias.length).toBeGreaterThan(0);
    expect(await checkLog(log)).toEqual([]);
  });

  it("skip untouched game templates and empty posters, and record the words of a poster", async () => {
    const tpl = templates({ collectTitle: "Collect", mazeTitle: "Maze", catchTitle: "Catch" } as never);
    expect(await gameCandidates({ ...tpl[0], title: "Renamed" }, tpl, ctx)).toEqual([]);
    expect(await gameCandidates({ ...tpl[0], rules: tpl[0].rules.slice(1) }, tpl, ctx)).toHaveLength(1);
    const poster = { language: "ku-kurmanji", ground: "night" as const, items: [] };
    expect(
      await posterCandidates(
        [{ id: "abcdef", poster }],
        () => "x",
        () => "ku",
        ctx,
      ),
    ).toEqual([]);
    const full = {
      ...poster,
      items: [
        { id: "i1", kind: "word" as const, wordId: "sun", x: 10, y: 10, size: 2, rotation: 0, ink: "a" as const },
      ],
    };
    const [c] = await posterCandidates(
      [{ id: "abcdef", poster: full }],
      () => "roj",
      () => "ku",
      ctx,
    );
    expect(c.evidence.excerpt).toEqual({ type: "text", text: "roj", lang: "ku" });
    expect(c.evidence.bytes).toBe(utf8(canonicalize(JSON.parse(c.evidenceText!))).length);
  });
});

describe("printing", () => {
  it("puts a short link into the code and falls back to the fingerprint", async () => {
    const { printCode, yearSpan } = await import("@/engine/record/selection");
    expect(printCode("https://x.example/verify#r=abc", "f".repeat(64))).toEqual({
      kind: "link",
      text: "https://x.example/verify#r=abc",
    });
    expect(printCode(`https://x.example/verify#r=${"a".repeat(LIMITS.qrUrl)}`, "f".repeat(64))).toEqual({
      kind: "fingerprint",
      text: `sha256:${"f".repeat(64)}`,
    });
    expect(printCode(null, "e".repeat(64)).kind).toBe("fingerprint");
    expect(yearSpan([{ day: "2033-01-01" }, { day: "2026-05-01" }])).toEqual({ from: "2026", to: "2033" });
    expect(yearSpan([])).toBeNull();
  });
});
