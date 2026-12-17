/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Doubt flags: places where a translation may be wrong, each with a reason code the screen turns
 * into a plain sentence ("The number 1938 is in the source but not in your text.").
 *
 * Deterministic checks come first and run with no helper at all: numbers, units, names, glossary
 * terms, words the offline lexicon knows, length, words left in the source language, sentence
 * count and repeats, end marks, brackets and quotes, letters from another alphabet, the same
 * translation for different sources, markup and placeholders, and a source that changed. Only
 * then, when a helper was switched on, its back-translation and its own list of doubts (already
 * validated in helper.ts) are added, marked as the helper's.
 *
 * A flag is advice, never a verdict: the translator can say "it is right" with one tap and the
 * dismissal is remembered (state.ts, `dismissed`, by the flag's key). A missing flag does not mean
 * the sentence is right. Pure.
 */
import { containsTerm, termsIn, type GlossaryEntry } from "@/engine/translation/glossary";
import { lengthBand, rulesFor, sharedWords } from "@/engine/translation/languages";
import { splitSentences, type Segment } from "@/engine/translation/segment";
import { isDone, type SegmentWork } from "@/engine/translation/state";
import { asciiDigits, fnv1a, fold, normalizeSentence, wordOverlap, wordsOf } from "@/engine/translation/text";
import { isCheckable, isExempt, type ApprovedWords } from "@/engine/translation/spelling";
import { FULL_MIN_UNKNOWN, PARTIAL_MAX_WORDS, PARTIAL_UNKNOWN_SHARE, type LexiconLookup, type WordChecker } from "@/engine/translation/words";

export type { LexiconLookup } from "@/engine/translation/words";

export const FLAG_CODES = [
  "number-missing",
  "number-extra",
  "unit-missing",
  "name-missing",
  "term-missing",
  "lexicon-word",
  "unknown-words",
  "length-short",
  "length-long",
  "same-as-source",
  "untranslated",
  "sentence-count",
  "repeated",
  "end-mark",
  "brackets",
  "quotes",
  "foreign-letters",
  "missing-letters",
  "same-translation",
  "markup-missing",
  "markup-extra",
  "source-changed",
  "back-translation",
  "helper-doubt",
] as const;
export type FlagCode = (typeof FLAG_CODES)[number];

export interface DoubtFlag {
  /** Stable key (code + detail) used to remember a dismissal. */
  key: string;
  code: FlagCode;
  /** Values for the sentence (numbers, words, letters); never interpreted. */
  vars: Record<string, string | number>;
  /** "check" for the deterministic checks, "helper" for what the helper said. */
  by: "check" | "helper";
  /** Text "Fix" can put into the translation at the cursor (a missing number, term, name or placeholder). */
  suggest?: string;
  /** For "unknown-words": the unknown words as the translator wrote them, for "This word is right". */
  words?: string[];
}

export interface CheckContext {
  sourceLanguage: string;
  targetLanguage: string;
  glossary: readonly GlossaryEntry[];
  /** Normal band of target ÷ source length; the pair's default when not given. */
  band?: readonly [number, number];
  /** Translations of the other segments, for "the same translation, different source". */
  sameTargets?: ReadonlyMap<string, readonly { id: string; sourceKey: string; n: number }[]>;
  /** The offline lexicon, for "the lexicon's word for … is missing". */
  lexicon?: LexiconLookup;
  /** Words the checker does not know (words.ts); today backed by the lexicon. */
  words?: WordChecker;
  /** The project's own list of words the translator said are right (spelling.ts); never reported as unknown. */
  usedWords?: ReadonlySet<string>;
  /** Words of the sentences approved so far, for "approved elsewhere in the project". */
  approvedWords?: ApprovedWords;
}

/** Sentences shorter than this (characters) are not length-checked: a ratio of short texts says little. */
const MIN_LENGTH_CHECKED = 20;
/** Back-translations sharing fewer words than this with the source are flagged. */
export const BACK_TRANSLATION_MIN_OVERLAP = 0.3;

const flag = (code: FlagCode, detail: string | number, vars: DoubtFlag["vars"] = {}, extra: Partial<DoubtFlag> = {}): DoubtFlag => ({ key: `${code}:${detail}`, code, vars, by: "check", ...extra });

// ── numbers and units ──────────────────────────────────────────────────────────────────────────

/** Digit runs of every number, with thousands separators removed ("1.938" = "1,938" = "1938"; "21.11.2026" = "21/11/2026"). */
export function numbersOf(text: string): string[] {
  const out: string[] = [];
  for (const m of asciiDigits(text).matchAll(/\d+(?:[.,:/٫٬]\d+)*/g)) {
    const raw = m[0];
    if (/^\d{1,3}([.,٬]\d{3})+$/.test(raw)) out.push(raw.replace(/[.,٬]/g, ""));
    else out.push(...raw.split(/[.,:/٫٬]/));
  }
  return out.map((n) => n.replace(/^0+(?=\d)/, ""));
}

function multisetMinus(a: readonly string[], b: readonly string[]): string[] {
  const left = new Map<string, number>();
  for (const x of b) left.set(x, (left.get(x) ?? 0) + 1);
  const out: string[] = [];
  for (const x of a) {
    const n = left.get(x) ?? 0;
    if (n > 0) left.set(x, n - 1);
    else out.push(x);
  }
  return out;
}

/** A unit after a number ("30 %", "5 km"), or a percent sign before it as Turkish writes it ("%20"). */
const UNIT = /\d\s?(%|٪|°C?|km|kg|cm|mm|ml|mg)(?![\p{L}])|(%|٪)\s?\d/gu;
function unitsOf(text: string): string[] {
  return [...asciiDigits(text).matchAll(UNIT)].map((m) => {
    const unit = m[1] ?? m[2];
    return unit === "٪" ? "%" : unit;
  });
}

// ── names ──────────────────────────────────────────────────────────────────────────────────────

const NOT_NAMES = new Set(["i", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "english", "turkish", "kurdish"]);

/** Capitalised words that do not start a sentence, and acronyms: probably names. Latin script only. */
export function namesOf(text: string, language: string): string[] {
  const names: string[] = [];
  for (const sentence of splitSentences(text)) {
    const words = wordsOf(sentence.text);
    words.forEach((w, i) => {
      if (w.length < 2 || !/^\p{Lu}/u.test(w) || NOT_NAMES.has(fold(w, language))) return;
      const acronym = /^\p{Lu}{2,}$/u.test(w);
      if (i === 0 && !acronym) return;
      // Only the stem: "Ahmet'in" → "Ahmet".
      names.push(w.split(/['’]/)[0]);
    });
  }
  return [...new Set(names)];
}

const isLatin = (language: string) => rulesFor(language)?.script !== "Arab" && !["ar", "fa"].includes(language);

// ── punctuation ────────────────────────────────────────────────────────────────────────────────

const CLOSERS = /["'”’»)\]\s]+$/u;
export function endMark(text: string): string {
  const t = text.replace(CLOSERS, "");
  if (/[?؟]$/.test(t)) return "?";
  if (/!$/.test(t)) return "!";
  if (/(…|\.\.\.)$/.test(t)) return "…";
  if (/[.۔]$/.test(t)) return ".";
  if (/[:：]$/.test(t)) return ":";
  return "";
}

const count = (text: string, ch: string) => text.split(ch).length - 1;
const QUOTES = ["\"", "“", "”", "«", "»", "„"];

// ── markup ─────────────────────────────────────────────────────────────────────────────────────

const MARKUP = [/\{[\w.]+\}/g, /%(?:\d\$)?[sd]/g, /<\/?[a-zA-Z][^>]*>/g, /`[^`]+`/g, /\]\(([^)\s]+)\)/g, /(?<!\()https?:\/\/[^\s)]+/g, /\*\*/g];
export function markupOf(text: string): string[] {
  const out: string[] = [];
  for (const re of MARKUP) for (const m of text.matchAll(re)) out.push(m[1] ?? m[0]);
  return out;
}

// ── letters ────────────────────────────────────────────────────────────────────────────────────

const ARABIC_LETTER = /[؀-ۿ]/;
const LATIN_LETTER = /[A-Za-zÀ-ɏ]/;

function foreignLetters(source: string, target: string, language: string): { letters: string[]; from: string } | null {
  const rules = rulesFor(language);
  const sourceWords = new Set(wordsOf(source).map((w) => fold(w, language)));
  const letters = new Set<string>();
  let from = rules?.foreign?.from ?? "";
  for (const word of wordsOf(target)) {
    if (sourceWords.has(fold(word, language))) continue;
    for (const ch of word) {
      if (rules?.foreign?.letters.includes(ch)) letters.add(ch);
      else if (rules?.script === "Arab" && LATIN_LETTER.test(ch)) {
        letters.add(ch);
        from = "Latn";
      } else if (rules?.script === "Latn" && ARABIC_LETTER.test(ch)) {
        letters.add(ch);
        from = "Arab";
      }
    }
  }
  return letters.size ? { letters: [...letters].slice(0, 6), from } : null;
}

// ── the checks ─────────────────────────────────────────────────────────────────────────────────

/** Every deterministic flag for one segment, dismissed ones included (see `activeFlags`). */
export function checkSegment(segment: Segment, work: SegmentWork | undefined, ctx: CheckContext): DoubtFlag[] {
  const target = work?.target ?? "";
  if (!target.trim()) return [];
  const source = segment.source;
  const { sourceLanguage: sl, targetLanguage: tl } = ctx;
  const flags: DoubtFlag[] = [];
  const bothLatin = isLatin(sl) && isLatin(tl);

  if (work?.sourceChanged) flags.push(flag("source-changed", 0));

  // Numbers, dates and units.
  const sn = numbersOf(source);
  const tn = numbersOf(target);
  for (const n of [...new Set(multisetMinus(sn, tn))]) flags.push(flag("number-missing", n, { number: n }, { suggest: n }));
  for (const n of [...new Set(multisetMinus(tn, sn))]) flags.push(flag("number-extra", n, { number: n }));
  const targetUnits = unitsOf(target);
  for (const u of new Set(unitsOf(source))) {
    if ((u === "%" || u.startsWith("°") || bothLatin) && !targetUnits.includes(u)) flags.push(flag("unit-missing", u, { unit: u }, { suggest: u }));
  }

  // Glossary terms, then names the glossary does not already cover.
  const terms = termsIn(source, ctx.glossary, sl);
  for (const e of terms) if (!containsTerm(target, e.target, tl)) flags.push(flag("term-missing", fold(e.source, sl), { source: e.source, target: e.target }, { suggest: e.target }));
  if (bothLatin) {
    for (const name of namesOf(source, sl)) {
      if (terms.some((e) => containsTerm(name, e.source, sl))) continue;
      if (!containsTerm(target, name, tl)) flags.push(flag("name-missing", name, { name }, { suggest: name }));
    }
  }

  // The offline lexicon.
  const lex = ctx.lexicon;
  if (lex) {
    let found = 0;
    const targetConcepts = new Set(wordsOf(target).map((w) => lex.find(w, tl)?.id).filter((x): x is string => !!x));
    for (const word of wordsOf(source).slice(0, 40)) {
      if (found >= 3) break;
      const concept = lex.find(word, sl);
      const wanted = concept?.words[tl];
      if (!concept || !wanted || targetConcepts.has(concept.id) || terms.some((e) => containsTerm(word, e.source, sl))) continue;
      flags.push(flag("lexicon-word", concept.id, { word: wanted, source: word }, { suggest: wanted }));
      found++;
    }
  }

  // Unknown words (words.ts). A partial checker (the lexicon) only speaks about a short item whose
  // every source word it knows; a full checker (a spelling dictionary) about every sentence.
  const checker = ctx.words;
  if (checker?.covers(tl)) {
    const sourceWords = wordsOf(source).filter((w) => w.length >= 2);
    const targetWords = wordsOf(target).filter((w) => w.length >= 2);
    if (checker.coverage === "partial") {
      const covered = checker.covers(sl) && sourceWords.length >= 1 && sourceWords.length <= PARTIAL_MAX_WORDS && sourceWords.every((w) => checker.known(w, sl));
      const unknown = covered ? targetWords.filter((w) => !checker.known(w, tl)) : [];
      if (targetWords.length && unknown.length / targetWords.length >= PARTIAL_UNKNOWN_SHARE) flags.push(flag("unknown-words", unknown.map((w) => fold(w, tl)).join(","), { words: unknown.join(", "), count: unknown.length, total: targetWords.length }));
    } else {
      // Not spelling mistakes: words copied from the source, names (the name logic above), numbers, glossary
      // words, the translator's own list and words of sentences approved elsewhere in the project.
      const fromSource = new Set(sourceWords.map((w) => fold(w, tl)));
      const names = new Set([...namesOf(source, sl), ...namesOf(target, tl)].map((n) => fold(n, tl)));
      const inputs = { language: tl, segmentId: segment.id, used: ctx.usedWords, approved: ctx.approvedWords, glossary: ctx.glossary };
      const unknown = targetWords.filter(
        (w, i) => isCheckable(w) && !(i > 0 && /^\p{Lu}/u.test(w)) && !fromSource.has(fold(w, tl)) && !names.has(fold(w.split(/['’]/)[0], tl)) && !isExempt(w, inputs) && !checker.known(w, tl),
      );
      if (unknown.length >= FULL_MIN_UNKNOWN) {
        const f = flag("unknown-words", unknown.map((w) => fold(w, tl)).join(","), { words: unknown.slice(0, 6).join(", "), count: unknown.length, total: targetWords.length });
        flags.push({ ...f, words: [...new Set(unknown)].slice(0, 12) });
      }
    }
  }

  // Length.
  if (source.trim().length >= MIN_LENGTH_CHECKED) {
    const [low, high] = ctx.band ?? lengthBand(sl, tl);
    const ratio = target.trim().length / source.trim().length;
    if (ratio < low) flags.push(flag("length-short", 0, { percent: Math.round(ratio * 100) }));
    else if (ratio > high) flags.push(flag("length-long", 0, { percent: Math.round(ratio * 100) }));
  }

  // Left in the source language.
  const sourceKey = normalizeSentence(source, sl);
  const targetKey = normalizeSentence(target, sl);
  if (sourceKey === targetKey && wordsOf(source).length >= 2) flags.push(flag("same-as-source", 0));
  else {
    const shared = new Set(sharedWords(tl));
    const targetWords = wordsOf(target).map((w) => fold(w, sl));
    const stop = (rulesFor(sl)?.stopwords ?? []).filter((w) => !shared.has(w));
    const left = targetWords.filter((w) => stop.includes(w));
    const sourceWords = new Set(wordsOf(source).map((w) => fold(w, sl)));
    const glossaryTargets = ctx.glossary.map((e) => fold(e.target, tl));
    const names = new Set(namesOf(source, sl).map((n) => fold(n, sl)));
    const copied = bothLatin ? targetWords.filter((w) => w.length >= 5 && sourceWords.has(w) && !names.has(w) && !glossaryTargets.some((g) => w.startsWith(g))) : [];
    const words = [...new Set([...left, ...(copied.length >= 2 && copied.length / Math.max(1, targetWords.length) >= 0.4 ? copied : [])])];
    if (words.length) flags.push(flag("untranslated", words.join(","), { words: words.slice(0, 5).join(", "), language: sl }));
  }

  // Sentences dropped, added or repeated.
  const sourceSentences = splitSentences(source.trim()).filter((s) => s.text.trim());
  const targetSentences = splitSentences(target.trim()).filter((s) => s.text.trim());
  if (sourceSentences.length !== targetSentences.length) flags.push(flag("sentence-count", `${sourceSentences.length}-${targetSentences.length}`, { source: sourceSentences.length, target: targetSentences.length }));
  const normalized = targetSentences.map((s) => normalizeSentence(s.text, tl));
  const repeatedSentence = normalized.find((s, i) => normalized.indexOf(s) !== i);
  const tw = wordsOf(target).map((w) => fold(w, tl));
  const sw = wordsOf(source).map((w) => fold(w, sl));
  const doubled = tw.find((w, i) => i > 0 && w === tw[i - 1] && w.length >= 2 && !sw.some((x, j) => j > 0 && x === sw[j - 1]));
  if (repeatedSentence) flags.push(flag("repeated", repeatedSentence, { text: repeatedSentence }));
  else if (doubled) flags.push(flag("repeated", doubled, { text: `${doubled} ${doubled}` }));

  // Punctuation.
  const se = endMark(source);
  const te = endMark(target);
  if (se !== te) flags.push(flag("end-mark", `${se}|${te}`, { source: se || "—", target: te || "—" }));
  const brackets = ["(", ")", "[", "]"].some((b) => count(source, b) !== count(target, b));
  if (brackets) flags.push(flag("brackets", 0));
  const sq = QUOTES.reduce((n, q) => n + count(source, q), 0);
  const tq = QUOTES.reduce((n, q) => n + count(target, q), 0);
  if ((sq > 0) !== (tq > 0) || tq % 2 === 1) flags.push(flag("quotes", 0));

  // Letters of another alphabet, or letters a long text should have.
  const foreign = foreignLetters(source, target, tl);
  if (foreign) flags.push(flag("foreign-letters", foreign.letters.join(""), { letters: foreign.letters.join(" "), language: foreign.from }));
  const expected = rulesFor(tl)?.expected;
  if (expected) {
    const letters = [...target].filter((ch) => /\p{L}/u.test(ch)).length;
    if (letters >= expected.minLetters && ![...target].some((ch) => expected.letters.includes(ch))) flags.push(flag("missing-letters", 0, { letters: [...new Set(expected.letters.toLowerCase())].join(" ") }));
  }

  // The same translation for a different source.
  const twin = ctx.sameTargets?.get(normalizeSentence(target, tl))?.find((x) => x.id !== segment.id && x.sourceKey !== sourceKey);
  if (twin && target.trim().length >= 4) flags.push(flag("same-translation", twin.id, { n: twin.n }));

  // Markup and placeholders.
  const sm = markupOf(source);
  const tm = markupOf(target);
  for (const m of [...new Set(multisetMinus(sm, tm))]) flags.push(flag("markup-missing", m, { token: m }, { suggest: m }));
  for (const m of [...new Set(multisetMinus(tm, sm))]) flags.push(flag("markup-extra", m, { token: m }));

  // What the helper said (only when the translator switched it on and it answered).
  if (work?.backTranslation !== undefined) {
    const overlap = wordOverlap(work.backTranslation, source, sl);
    if (overlap < BACK_TRANSLATION_MIN_OVERLAP) flags.push({ ...flag("back-translation", fnv1a(work.backTranslation)), vars: { back: work.backTranslation, percent: Math.round(overlap * 100) }, by: "helper" });
  }
  for (const doubt of work?.helperDoubts ?? []) {
    flags.push({ ...flag("helper-doubt", fnv1a(doubt.reason + doubt.words.join(","))), vars: { reason: doubt.reason, words: doubt.words.join(", ") }, by: "helper" });
  }
  return flags;
}

/** The flags the translator has not dismissed. */
export function activeFlags(flags: readonly DoubtFlag[], work: SegmentWork | undefined): DoubtFlag[] {
  const dismissed = new Set(work?.dismissed ?? []);
  return flags.filter((f) => !dismissed.has(f.key));
}

/** The index the "same translation, different source" check needs, built once per change. */
export function sameTargetIndex(segments: readonly Segment[], work: Readonly<Record<string, SegmentWork | undefined>>, sourceLanguage: string, targetLanguage: string) {
  const index = new Map<string, { id: string; sourceKey: string; n: number }[]>();
  segments.forEach((s, i) => {
    const t = work[s.id]?.target;
    if (!t?.trim()) return;
    const key = normalizeSentence(t, targetLanguage);
    index.set(key, [...(index.get(key) ?? []), { id: s.id, sourceKey: normalizeSentence(s.source, sourceLanguage), n: i + 1 }]);
  });
  return index;
}

/**
 * The project's own length band, once it has enough approved sentences: the median ratio of
 * approved segments, widened to 60–160 % of it. Until then the pair's default is used.
 */
export function learnedBand(segments: readonly Segment[], work: Readonly<Record<string, SegmentWork | undefined>>, minimum = 20): [number, number] | undefined {
  const ratios: number[] = [];
  for (const s of segments) {
    const w = work[s.id];
    if (!w || !isDone(w.status) || s.source.trim().length < MIN_LENGTH_CHECKED) continue;
    ratios.push(w.target.trim().length / s.source.trim().length);
  }
  if (ratios.length < minimum) return undefined;
  ratios.sort((a, b) => a - b);
  const median = ratios[Math.floor(ratios.length / 2)];
  return [median * 0.6, median * 1.6];
}
