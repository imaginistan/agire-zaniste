/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { LEXICON_LANGUAGES, findWord } from "@/lib/lexicon/lexicon";
import { activeFlags, checkSegment, learnedBand, numbersOf, sameTargetIndex, type CheckContext, type FlagCode } from "@/engine/translation/checks";
import type { GlossaryEntry } from "@/engine/translation/glossary";
import { segmentText } from "@/engine/translation/segment";
import { emptyWork, reduceSegment, type SegmentWork } from "@/engine/translation/state";
import { lexiconWordChecker, type WordChecker } from "@/engine/translation/words";

const lexicon = { find: findWord, languages: LEXICON_LANGUAGES };
const words = lexiconWordChecker(lexicon);
type Pair = "tr>ku-kurmanji" | "en>ku-kurmanji" | "tr>ku-sorani";

function context(pair: Pair, glossary: GlossaryEntry[] = []): CheckContext {
  const [sourceLanguage, targetLanguage] = pair.split(">");
  return { sourceLanguage, targetLanguage, glossary, lexicon, words };
}

const written = (text: string): SegmentWork => reduceSegment(emptyWork(), { type: "type", text });

function codes(pair: Pair, source: string, target: string, glossary: GlossaryEntry[] = []): FlagCode[] {
  const seg = segmentText(source, false).segments;
  expect(seg).toHaveLength(1);
  return checkSegment(seg[0], written(target), context(pair, glossary)).map((f) => f.code);
}

interface Case {
  code: FlagCode;
  pair: Pair;
  source: string;
  flagged: string;
  fine: string;
  glossary?: GlossaryEntry[];
}

/**
 * Every deterministic flag in the three pairs the workbench is first used for: one translation
 * that should raise it and one that should not. Checks that do not apply to a pair (names between
 * Latin and Arabic script, the Kurmanji letters ê î û) are tested as silent further down.
 */
const CASES: Case[] = [
  { code: "number-missing", pair: "tr>ku-kurmanji", source: "Ahmet 1938 yılında doğdu.", flagged: "Ahmet di wê salê de ji dayik bû.", fine: "Ahmet di sala 1938an de ji dayik bû." },
  { code: "number-missing", pair: "tr>ku-sorani", source: "Okulda 25 öğrenci var.", flagged: "لە قوتابخانەکەدا قوتابی هەیە.", fine: "لە قوتابخانەکەدا ٢٥ قوتابی هەیە." },
  { code: "number-missing", pair: "en>ku-kurmanji", source: "School starts on 21.11.2026.", flagged: "Dibistan di 21ê meha 11an de dest pê dike.", fine: "Dibistan di 21/11/2026an de dest pê dike." },
  { code: "number-extra", pair: "en>ku-kurmanji", source: "The cat ate the bread.", flagged: "Pisîkê 3 nan xwar.", fine: "Pisîkê nan xwar." },
  { code: "number-extra", pair: "tr>ku-kurmanji", source: "Kedi ekmeği yedi.", flagged: "Pisîkê 3 nan xwar.", fine: "Pisîkê nan xwar." },
  { code: "number-extra", pair: "tr>ku-sorani", source: "Kedi ekmeği yedi.", flagged: "پشیلەکە ٣ نانی خوارد.", fine: "پشیلەکە نانی خوارد." },
  { code: "unit-missing", pair: "en>ku-kurmanji", source: "The bread is 30% cheaper.", flagged: "Nan 30 erzantir e.", fine: "Nan 30% erzantir e." },
  { code: "unit-missing", pair: "tr>ku-kurmanji", source: "Fiyat %20 düştü.", flagged: "Biha 20 kêm bû.", fine: "Biha %20 kêm bû." },
  { code: "unit-missing", pair: "tr>ku-sorani", source: "Fiyat %20 düştü.", flagged: "نرخ ٢٠ دابەزی.", fine: "نرخ ٢٠٪ دابەزی." },
  { code: "name-missing", pair: "en>ku-kurmanji", source: "Then Zelal went home.", flagged: "Paşê ew çû malê.", fine: "Paşê Zelalê çû malê." },
  { code: "name-missing", pair: "tr>ku-kurmanji", source: "Sonra Ahmet'in annesi geldi.", flagged: "Paşê diya wî hat.", fine: "Paşê diya Ahmet hat." },
  { code: "term-missing", pair: "tr>ku-kurmanji", source: "Okul uzaktı.", flagged: "Xwendingeh dûr bû.", fine: "Dibistan dûr bû.", glossary: [{ source: "okul", target: "dibistan" }] },
  { code: "term-missing", pair: "en>ku-kurmanji", source: "The school was far.", flagged: "Xwendingeh dûr bû.", fine: "Dibistan dûr bû.", glossary: [{ source: "school", target: "dibistan" }] },
  { code: "term-missing", pair: "tr>ku-sorani", source: "Okul uzaktı.", flagged: "خوێندنگە دوور بوو.", fine: "قوتابخانەکە دوور بوو.", glossary: [{ source: "okul", target: "قوتابخانە" }] },
  { code: "lexicon-word", pair: "en>ku-kurmanji", source: "The apple is red.", flagged: "Ew tişt mezin e.", fine: "Sêv sor e." },
  { code: "lexicon-word", pair: "tr>ku-kurmanji", source: "Elma kırmızı.", flagged: "Ew tişt mezin e.", fine: "Sêv sor e." },
  { code: "lexicon-word", pair: "tr>ku-sorani", source: "Kedi uyudu.", flagged: "گیانلەبەرەکە خەوت.", fine: "پشیلەکە خەوت." },
  { code: "unknown-words", pair: "en>ku-kurmanji", source: "red", flagged: "sorrx", fine: "sor" },
  { code: "unknown-words", pair: "tr>ku-kurmanji", source: "elma", flagged: "sêvvq", fine: "sêv" },
  { code: "unknown-words", pair: "tr>ku-sorani", source: "elma", flagged: "سێوووژ", fine: "سێو" },
  { code: "length-short", pair: "en>ku-kurmanji", source: "The children walked slowly to the old school by the river.", flagged: "Zarok çûn.", fine: "Zarok hêdî hêdî çûn dibistana kevn a li ber çem." },
  { code: "length-short", pair: "tr>ku-kurmanji", source: "Çocuklar yavaşça nehrin yanındaki eski okula yürüdüler.", flagged: "Zarok çûn.", fine: "Zarok hêdî hêdî çûn dibistana kevn a li ber çem." },
  { code: "length-short", pair: "tr>ku-sorani", source: "Çocuklar yavaşça nehrin yanındaki eski okula yürüdüler.", flagged: "منداڵ چوون.", fine: "منداڵەکان بە هێواشی چوون بۆ قوتابخانە کۆنەکەی تەنیشت ڕووبار." },
  { code: "length-long", pair: "tr>ku-kurmanji", source: "Çocuklar okula yürüdü, çok yorgundular.", flagged: "Zarok hêdî hêdî û bi westandineke mezin ber bi dibistana kevn a li ber çemê mezin ve meşiyan, ji ber ku ew pir westiyabûn û birçî bûn.", fine: "Zarok ber bi dibistanê ve meşiyan, ew pir westiyabûn." },
  { code: "length-long", pair: "en>ku-kurmanji", source: "The children were very tired.", flagged: "Zarok pir pir westiyayî bûn ji ber ku wan tevahiya rojê li çiyayên bilind ên dûr meşiyabûn û tiştek nexwaribûn.", fine: "Zarok pir westiyayî bûn." },
  { code: "length-long", pair: "tr>ku-sorani", source: "Çocuklar çok yorgundu.", flagged: "منداڵەکان زۆر زۆر ماندوو بوون چونکە بە درێژایی ڕۆژ بە چیاکاندا ڕۆیشتبوون و هیچیان نەخواردبوو.", fine: "منداڵەکان زۆر ماندوو بوون." },
  { code: "same-as-source", pair: "tr>ku-kurmanji", source: "Merhaba güzel dünya.", flagged: "Merhaba güzel dünya.", fine: "Silav dinyaya xweş." },
  { code: "same-as-source", pair: "en>ku-kurmanji", source: "Hello my dear friend.", flagged: "Hello my dear friend.", fine: "Silav hevalê min ê delal." },
  { code: "same-as-source", pair: "tr>ku-sorani", source: "Merhaba güzel dünya.", flagged: "Merhaba güzel dünya.", fine: "سڵاو جیهانی جوان." },
  { code: "untranslated", pair: "tr>ku-kurmanji", source: "Kedi ve köpek oynadı.", flagged: "Pisîk ve kûçik lîstin.", fine: "Pisîk û kûçik lîstin." },
  { code: "untranslated", pair: "en>ku-kurmanji", source: "The dog and the cat.", flagged: "Kûçik and pisîk.", fine: "Kûçik û pisîk." },
  { code: "untranslated", pair: "tr>ku-sorani", source: "Kedi ve köpek oynadı.", flagged: "پشیلە ve سەگ یارییان کرد.", fine: "پشیلە و سەگ یارییان کرد." },
  { code: "sentence-count", pair: "en>ku-kurmanji", source: "It rained all day.", flagged: "Baran barî. Em li malê man.", fine: "Tevahiya rojê baran barî." },
  { code: "sentence-count", pair: "tr>ku-kurmanji", source: "Bütün gün yağmur yağdı.", flagged: "Baran barî. Em li malê man.", fine: "Tevahiya rojê baran barî." },
  { code: "sentence-count", pair: "tr>ku-sorani", source: "Bütün gün yağmur yağdı.", flagged: "باران باری. ئێمە لە ماڵەوە ماینەوە.", fine: "هەموو ڕۆژەکە باران باری." },
  { code: "repeated", pair: "tr>ku-kurmanji", source: "Kuş uçtu.", flagged: "Çivîk çivîk firiya.", fine: "Çivîk firiya." },
  { code: "repeated", pair: "en>ku-kurmanji", source: "The bird flew.", flagged: "Çivîk çivîk firiya.", fine: "Çivîk firiya." },
  { code: "repeated", pair: "tr>ku-sorani", source: "Kuş uçtu.", flagged: "باڵندە باڵندە فڕی.", fine: "باڵندەکە فڕی." },
  { code: "end-mark", pair: "tr>ku-sorani", source: "Nereye gidiyorsun?", flagged: "بۆ کوێ دەچیت.", fine: "بۆ کوێ دەچیت؟" },
  { code: "end-mark", pair: "en>ku-kurmanji", source: "Run!", flagged: "Bireve.", fine: "Bireve!" },
  { code: "end-mark", pair: "tr>ku-kurmanji", source: "Nereye gidiyorsun?", flagged: "Tu diçî kuderê.", fine: "Tu diçî kuderê?" },
  { code: "brackets", pair: "en>ku-kurmanji", source: "The river (Firat) is long.", flagged: "Çemê Firatê dirêj e.", fine: "Çem (Firat) dirêj e." },
  { code: "brackets", pair: "tr>ku-kurmanji", source: "Nehir (Fırat) uzundur.", flagged: "Çemê Firatê dirêj e.", fine: "Çem (Firat) dirêj e." },
  { code: "brackets", pair: "tr>ku-sorani", source: "Nehir (Fırat) uzundur.", flagged: "ڕووباری فورات درێژە.", fine: "ڕووبار (فورات) درێژە." },
  { code: "quotes", pair: "tr>ku-kurmanji", source: "Ali \"gel\" dedi.", flagged: "Elî got were.", fine: "Elî got \"were\"." },
  { code: "quotes", pair: "en>ku-kurmanji", source: "Ali said \"come\".", flagged: "Elî got were.", fine: "Elî got \"were\"." },
  { code: "quotes", pair: "tr>ku-sorani", source: "Ali \"gel\" dedi.", flagged: "عەلی گوتی وەرە.", fine: "عەلی گوتی \"وەرە\"." },
  { code: "foreign-letters", pair: "tr>ku-kurmanji", source: "Güzel bir gün.", flagged: "Rojeke xöş.", fine: "Rojeke xweş." },
  { code: "foreign-letters", pair: "en>ku-kurmanji", source: "A nice day.", flagged: "Rojeke xöş.", fine: "Rojeke xweş." },
  { code: "foreign-letters", pair: "tr>ku-sorani", source: "Kitap masada.", flagged: "كتێبەكە لەسەر مێزەكەیە.", fine: "کتێبەکە لەسەر مێزەکەیە." },
  { code: "missing-letters", pair: "en>ku-kurmanji", source: "The children walked slowly to the old school by the big river.", flagged: "Zarok hedi hedi cun dibistana kevn a li ber cem mezin.", fine: "Zarok hêdî hêdî çûn dibistana kevn a li ber çemê mezin." },
  { code: "missing-letters", pair: "tr>ku-kurmanji", source: "Çocuklar yavaşça büyük nehrin yanındaki eski okula yürüdüler.", flagged: "Zarok hedi hedi cun dibistana kevn a li ber cem mezin.", fine: "Zarok hêdî hêdî çûn dibistana kevn a li ber çemê mezin." },
  { code: "markup-missing", pair: "en>ku-kurmanji", source: "Hello {name}, see <b>this</b>.", flagged: "Silav, li vê binêre.", fine: "Silav {name}, li <b>vê</b> binêre." },
  { code: "markup-missing", pair: "tr>ku-kurmanji", source: "Merhaba {name}, <b>buna</b> bak.", flagged: "Silav, li vê binêre.", fine: "Silav {name}, li <b>vê</b> binêre." },
  { code: "markup-missing", pair: "tr>ku-sorani", source: "Merhaba {name}, <b>buna</b> bak.", flagged: "سڵاو، سەیری ئەمە بکە.", fine: "سڵاو {name}، سەیری <b>ئەمە</b> بکە." },
  { code: "markup-extra", pair: "en>ku-kurmanji", source: "Hello friend.", flagged: "Silav {name} heval.", fine: "Silav heval." },
  { code: "markup-extra", pair: "tr>ku-kurmanji", source: "Merhaba arkadaş.", flagged: "Silav {name} heval.", fine: "Silav heval." },
  { code: "markup-extra", pair: "tr>ku-sorani", source: "Merhaba arkadaş.", flagged: "سڵاو {name} هاوڕێ.", fine: "سڵاو هاوڕێ." },
];

describe("deterministic doubt flags", () => {
  for (const c of CASES) {
    it(`${c.code} (${c.pair}): raised for "${c.flagged}", not for "${c.fine}"`, () => {
      expect(codes(c.pair, c.source, c.flagged, c.glossary)).toContain(c.code);
      expect(codes(c.pair, c.source, c.fine, c.glossary)).not.toContain(c.code);
    });
  }

  it("raises nothing for an empty segment", () => {
    const seg = segmentText("Ahmet 1938 yılında doğdu.", false).segments[0];
    expect(checkSegment(seg, emptyWork(), context("tr>ku-kurmanji"))).toEqual([]);
  });

  it("reads numbers in every digit form and with thousands separators", () => {
    expect(numbersOf("١٩٣٨ and ۱۹۳۸ and 1.938 and 1,938")).toEqual(["1938", "1938", "1938", "1938"]);
    expect(numbersOf("3.5 km, 21/11/2026")).toEqual(["3", "5", "21", "11", "2026"]);
  });

  it("finds the same translation for a different source across the work", () => {
    const seg = segmentText("The cat slept. The dog slept.", false).segments;
    const work = { [seg[0].id]: written("Pisîk razê."), [seg[1].id]: written("Pisîk razê.") };
    const ctx = { ...context("en>ku-kurmanji"), sameTargets: sameTargetIndex(seg, work, "en", "ku-kurmanji") };
    expect(checkSegment(seg[1], work[seg[1].id], ctx).find((f) => f.code === "same-translation")?.vars).toEqual({ n: 1 });
    const fixed = { ...work, [seg[1].id]: written("Kûçik razê.") };
    const ctx2 = { ...ctx, sameTargets: sameTargetIndex(seg, fixed, "en", "ku-kurmanji") };
    expect(checkSegment(seg[1], fixed[seg[1].id], ctx2).map((f) => f.code)).not.toContain("same-translation");
  });

  it("says when the source changed after the text was written", () => {
    const seg = segmentText("Kuş uçtu.", false).segments[0];
    expect(checkSegment(seg, { ...written("Çivîk firiya."), sourceChanged: true }, context("tr>ku-kurmanji")).map((f) => f.code)).toContain("source-changed");
    expect(checkSegment(seg, written("Çivîk firiya."), context("tr>ku-kurmanji")).map((f) => f.code)).not.toContain("source-changed");
  });

  it("offers the missing number, term or placeholder as the fix", () => {
    const seg = segmentText("Okul 1938'de açıldı.", false).segments[0];
    const flags = checkSegment(seg, written("Xwendingeh vebû."), context("tr>ku-kurmanji", [{ source: "okul", target: "dibistan" }]));
    expect(flags.find((f) => f.code === "number-missing")?.suggest).toBe("1938");
    expect(flags.find((f) => f.code === "term-missing")?.suggest).toBe("dibistan");
  });

  it("remembers a dismissal by the flag's key", () => {
    const seg = segmentText("Ahmet 1938 yılında doğdu.", false).segments[0];
    const work = written("Ahmet di wê salê de ji dayik bû.");
    const flags = checkSegment(seg, work, context("tr>ku-kurmanji"));
    const number = flags.find((f) => f.code === "number-missing")!;
    const dismissed = reduceSegment(work, { type: "dismiss", key: number.key });
    expect(activeFlags(flags, dismissed).map((f) => f.key)).not.toContain(number.key);
    // Still dismissed after another edit of the same sentence.
    const edited = reduceSegment(dismissed, { type: "type", text: "Ahmet di wê salê de hat dinyayê." });
    expect(activeFlags(checkSegment(seg, edited, context("tr>ku-kurmanji")), edited).map((f) => f.key)).not.toContain(number.key);
    expect(activeFlags(flags, reduceSegment(dismissed, { type: "restore", key: number.key })).map((f) => f.key)).toContain(number.key);
  });

  it("adds the helper's back-translation and doubts, marked as the helper's", () => {
    const seg = segmentText("The cat slept under the tree.", false).segments[0];
    const work: SegmentWork = { ...written("Pisîk di bin darê de raza."), backTranslation: "The dog ran to the house.", helperDoubts: [{ words: ["raza"], reason: "Maybe razaye?" }] };
    const flags = checkSegment(seg, work, context("en>ku-kurmanji"));
    expect(flags.filter((f) => f.by === "helper").map((f) => f.code).sort()).toEqual(["back-translation", "helper-doubt"]);
    const close: SegmentWork = { ...work, backTranslation: "The cat slept under the tree.", helperDoubts: [] };
    expect(checkSegment(seg, close, context("en>ku-kurmanji")).filter((f) => f.by === "helper")).toEqual([]);
  });

  it("learns the project's own length band once enough sentences are approved", () => {
    const seg = segmentText(Array.from({ length: 25 }, (_, i) => `This is sentence number ${i} of the book.`).join(" "), false).segments;
    const work = Object.fromEntries(seg.map((s) => [s.id, reduceSegment(written(s.source + s.source), { type: "approve" })]));
    const band = learnedBand(seg, work)!;
    expect(band[0]).toBeCloseTo(1.2, 1);
    expect(band[1]).toBeCloseTo(3.2, 1);
    expect(learnedBand(seg.slice(0, 5), work)).toBeUndefined();
  });

  it("stays silent where a check does not apply to the pair", () => {
    // Names are not compared across scripts; the Kurmanji letters ê î û are not expected in Sorani.
    expect(codes("tr>ku-sorani", "Sonra Zelal eve gitti.", "پاشان چوو بۆ ماڵەوە.")).not.toContain("name-missing");
    expect(codes("tr>ku-sorani", "Çocuklar yavaşça büyük nehrin yanındaki eski okula yürüdüler.", "منداڵەکان بە هێواشی چوون بۆ قوتابخانە کۆنەکەی تەنیشت ڕووباری گەورە.")).not.toContain("missing-letters");
    // Short sentences are not length-checked; a shared word ("de") is not "left untranslated".
    expect(codes("tr>ku-kurmanji", "Evet.", "Erê, erê, bi rastî jî erê.")).not.toContain("length-long");
    expect(codes("tr>ku-kurmanji", "Ben de geldim.", "Ez jî hatim de.")).not.toContain("untranslated");
  });

  for (const [pair, a, b, same, other] of [
    ["en>ku-kurmanji", "The cat slept.", "The dog slept.", "Pisîk razê.", "Kûçik razê."],
    ["tr>ku-kurmanji", "Kedi uyudu.", "Köpek uyudu.", "Pisîk razê.", "Kûçik razê."],
    ["tr>ku-sorani", "Kedi uyudu.", "Köpek uyudu.", "پشیلەکە خەوت.", "سەگەکە خەوت."],
  ] as const) {
    it(`same-translation (${pair}): the same text for two different sources`, () => {
      const seg = segmentText(`${a} ${b}`, false).segments;
      const ctxFor = (work: Record<string, SegmentWork>) => ({ ...context(pair), sameTargets: sameTargetIndex(seg, work, pair.split(">")[0], pair.split(">")[1]) });
      const work = { [seg[0].id]: written(same), [seg[1].id]: written(same) };
      expect(checkSegment(seg[1], work[seg[1].id], ctxFor(work)).find((f) => f.code === "same-translation")?.vars).toEqual({ n: 1 });
      const fixed = { ...work, [seg[1].id]: written(other) };
      expect(checkSegment(seg[1], fixed[seg[1].id], ctxFor(fixed)).map((f) => f.code)).not.toContain("same-translation");
    });
  }

  it("asks a full word checker (a spelling dictionary) about every sentence, names and copied words excepted", () => {
    const known = new Set(["zarok", "çûn", "dibistanê", "li", "ber", "çem"]);
    const full: WordChecker = { coverage: "full", covers: (l) => l === "ku-kurmanji", known: (w) => known.has(w.toLowerCase()) };
    const seg = segmentText("The children went to school with Zelal.", false).segments[0];
    const ctx = { ...context("en>ku-kurmanji"), words: full };
    const flagged = checkSegment(seg, written("Zarok çûnn dibistanê bi Zelal."), ctx).find((f) => f.code === "unknown-words");
    expect(flagged?.vars.words).toBe("çûnn, bi");
    expect(checkSegment(seg, written("Zarok çûn dibistanê li ber Zelal."), ctx).map((f) => f.code)).not.toContain("unknown-words");
    // A language the checker has no words for is never checked.
    expect(checkSegment(seg, written("Zarok çûnn."), { ...ctx, targetLanguage: "ku-zazaki" }).map((f) => f.code)).not.toContain("unknown-words");
  });

  it("lets the partial (lexicon) checker speak only about short items it fully covers", () => {
    const seg = segmentText("The children went to the old school.", false).segments[0];
    expect(checkSegment(seg, written("Zzzz qqqq xxxx wwww."), context("en>ku-kurmanji")).map((f) => f.code)).not.toContain("unknown-words");
  });
});

