/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { checkSegment, type CheckContext } from "@/engine/translation/checks";
import { checkContextFor, flagsOf } from "@/engine/translation/doubts";
import { addUsedWords, approvedWordIndex, dictionaryWordChecker, formsOf, isExempt, removeUsedWord, spellingForm, SpellVerdicts, usedWordKey, wordCheckerFor } from "@/engine/translation/spelling";
import { applyEvent, createProject, parseProjectFile, projectFile, type TranslationProject } from "@/engine/translation/project";
import { segmentText } from "@/engine/translation/segment";
import { emptyWork, reduceSegment } from "@/engine/translation/state";
import { lexiconWordChecker, type WordChecker } from "@/engine/translation/words";

// A tiny fixture "dictionary": the verdicts a worker would have given. Not the real word lists.
const KNOWN = ["zarok", "çû", "dibistanê", "li", "ber", "kitêb", "baş", "e"];
const written = (text: string) => reduceSegment(emptyWork(), { type: "type", text });
const lexicon = lexiconWordChecker({ find: () => undefined, languages: ["ku-kurmanji"] });
function full(extra: string[] = [], ask?: (f: string) => void): WordChecker {
  const v = new SpellVerdicts();
  for (const f of [...KNOWN, ...extra, "çûnn", "dibistaneê", "xwendinn"]) v.set(f, !["çûnn", "dibistaneê", "xwendinn"].includes(f));
  return dictionaryWordChecker({ language: "ku-kurmanji", verdicts: v, lexicon, ask });
}
function ctx(words: WordChecker, over: Partial<CheckContext> = {}): CheckContext {
  return { sourceLanguage: "en", targetLanguage: "ku-kurmanji", glossary: [], words, ...over };
}
const seg = (source: string) => segmentText(source, false).segments[0];
const unknownOf = (source: string, target: string, c: CheckContext) => checkSegment(seg(source), written(target), c).find((f) => f.code === "unknown-words");

describe("spelling forms", () => {
  it("unifies apostrophes and Arabic-script keyboard variants, drops joiners", () => {
    expect(spellingForm("ya’ni")).toBe("ya'ni");
    expect(spellingForm("كتێب")).toBe("کتێب");
    expect(spellingForm("دەچ\u200cم")).toBe("دەچم");
    expect(spellingForm("Êvar")).toBe("Êvar");
  });
});

describe("the dictionary word checker", () => {
  it("answers from the verdicts, case as typed, and counts a word nobody has answered about as known while asking for it", () => {
    const asked: string[] = [];
    const checker = full([], (f) => asked.push(f));
    expect(checker.coverage).toBe("full");
    expect(checker.covers("ku-kurmanji")).toBe(true);
    expect(checker.covers("ku-sorani")).toBe(false);
    expect(checker.known("zarok", "ku-kurmanji")).toBe(true);
    expect(checker.known("çûnn", "ku-kurmanji")).toBe(false);
    expect(asked).toEqual([]);
    expect(checker.known("nezanîn", "ku-kurmanji")).toBe(true);
    expect(asked).toEqual(["nezanîn"]);
    expect(checker.known("12", "ku-kurmanji")).toBe(true);
    expect(checker.known("a1b", "ku-kurmanji")).toBe(true);
  });

  it("trusts the offline lexicon over the dictionary", () => {
    const v = new SpellVerdicts();
    v.set("sor", false);
    const lex: WordChecker = { coverage: "partial", covers: () => true, known: (w) => w === "sor" };
    expect(dictionaryWordChecker({ language: "ku-kurmanji", verdicts: v, lexicon: lex }).known("sor", "ku-kurmanji")).toBe(true);
  });

  it("falls back to the lexicon checker where no dictionary is loaded or it is for another language", () => {
    expect(wordCheckerFor("ku-kurmanji", undefined, lexicon)).toBe(lexicon);
    expect(wordCheckerFor("ku-sorani", full(), lexicon)).toBe(lexicon);
    const f = full();
    expect(wordCheckerFor("ku-kurmanji", f, lexicon)).toBe(f);
  });

  it("lists the words of texts once each, ignoring numbers", () => {
    expect(formsOf(["Zarok çû 12 dibistanê.", "zarok çû"]).sort()).toEqual(["zarok", "Zarok", "çû", "dibistanê"].sort());
  });
});

describe("the unknown-words flag with a dictionary", () => {
  it("flags a misspelt word, with the words it could be added for", () => {
    const f = unknownOf("The children went to school.", "Zarok çûnn dibistanê.", ctx(full()));
    expect(f?.words).toEqual(["çûnn"]);
    expect(f?.vars.count).toBe(1);
    expect(unknownOf("The children went to school.", "Zarok çû dibistanê.", ctx(full()))).toBeUndefined();
  });

  it("never flags names, numbers, words copied from the source or glossary words", () => {
    const c = ctx(full(), { glossary: [{ source: "river", target: "xwendinn" }] });
    expect(unknownOf("Zelal went to school with Ahmet in 1938.", "Zarok çû dibistanê bi Ahmet re di 1938an de, Zelal.", ctx(full()))).toBeUndefined();
    expect(unknownOf("Zelal went.", "Zarok çû Zelal re.", ctx(full()))).toBeUndefined();
    expect(unknownOf("Read the river.", "Zarok çû xwendinn.", c)).toBeUndefined();
    expect(unknownOf("The children went to dibistaneê.", "Zarok çû dibistaneê.", ctx(full()))).toBeUndefined();
  });

  it("never flags a word in the translator's own list, however it is cased", () => {
    const c = ctx(full(), { usedWords: new Set([usedWordKey("Çûnn", "ku-kurmanji")]) });
    expect(unknownOf("The children went to school.", "Zarok çûnn dibistanê.", c)).toBeUndefined();
  });

  it("never flags a word already approved in another sentence, but still flags it in the sentence that is its only use", () => {
    const segs = [{ id: "s1" }, { id: "s2" }];
    const work = { s1: { target: "Zarok çûnn dibistanê.", status: "approved" }, s2: { target: "Çûnn.", status: "edited" } };
    const approved = approvedWordIndex(segs, work, "ku-kurmanji");
    const base = ctx(full(), { approvedWords: approved });
    const mk = (id: string) => ({ ...seg("The children went to school."), id });
    expect(checkSegment(mk("s2"), written("Çûnn."), base).some((f) => f.code === "unknown-words")).toBe(false);
    expect(checkSegment(mk("s1"), written("Zarok çûnn dibistanê."), base).some((f) => f.code === "unknown-words")).toBe(true);
    expect(isExempt("çûnn", { language: "ku-kurmanji", segmentId: "s2", approved, glossary: [] })).toBe(true);
    expect(isExempt("çûnn", { language: "ku-kurmanji", segmentId: "s1", approved, glossary: [] })).toBe(false);
  });
});

describe("words I use", () => {
  it("adds folded, once, in order, within limits, and removes", () => {
    const one = addUsedWords(undefined, ["Çûnn", "çûnn", "12", "x"], "ku-kurmanji");
    expect(one).toEqual(["çûnn"]);
    expect(addUsedWords(one, ["Bêhn"], "ku-kurmanji")).toEqual(["çûnn", "bêhn"]);
    expect(removeUsedWord(["çûnn", "bêhn"], "Çûnn", "ku-kurmanji")).toEqual(["bêhn"]);
  });

  function sample(): TranslationProject {
    return createProject({ id: "t-abcdefghijkl", title: "T", sourceLanguage: "en", targetLanguage: "ku-kurmanji", sourceFormat: "text", sourceRef: { kind: "paste" }, licence: "CC-BY-SA-4.0", sourceCredit: "x", penName: "", now: "2026-11-22T10:00:00.000Z", segmented: segmentText("The children went to school.", false) });
  }

  it("is saved in the project file and read back; a file without it still opens", () => {
    const p = { ...sample(), words: ["çûnn"] };
    const back = parseProjectFile(projectFile(p));
    expect(back.ok && back.project.words).toEqual(["çûnn"]);
    expect(parseProjectFile(projectFile(sample())).ok).toBe(true);
    const bad = JSON.parse(projectFile(p));
    bad.words = [1];
    expect(parseProjectFile(JSON.stringify(bad)).ok).toBe(false);
  });

  it("removes the flag in the project's own context", () => {
    let p = sample();
    const id = p.segments[0].id;
    p = applyEvent(p, id, { type: "type", text: "Zarok çûnn dibistanê." }, "2026-11-22T10:00:00.000Z");
    const words = full();
    expect(flagsOf(p, p.segments[0], checkContextFor(p, { words })).map((f) => f.code)).toContain("unknown-words");
    p = { ...p, words: addUsedWords(p.words, ["çûnn"], p.targetLanguage) };
    expect(flagsOf(p, p.segments[0], checkContextFor(p, { words })).map((f) => f.code)).not.toContain("unknown-words");
  });
});
